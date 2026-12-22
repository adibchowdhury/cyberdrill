import { padRight } from "./format";
import { tokenize } from "./parse";
import type { ForestDomain, ForestRoleName, ForestState, MachineState } from "./types";

// Forest recovery from one restore host: system state restores with wbadmin, the restored domain controller of each
// domain, seizing the five FSMO roles, cleaning up the records of domain controllers that no longer exist, and
// resetting krbtgt twice with the wait in between. The simulation has no DSRM boot and no real replication: a restore
// simply makes the directory answer on that host. Start-Sleep fast-forwards the clock so the ticket-lifetime wait does
// not take ten real hours. Only machines with state.forest use it.

export type ForestResult = { state: MachineState; lines: string[] };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const TICKET_LIFETIME_SECONDS = 36000;
export const KRBTGT_ORIGINAL = "3/14/2024 9:12:08 AM";

const ROLE_NUMBERS: ForestRoleName[] = ["PDCEmulator", "RIDMaster", "InfrastructureMaster", "SchemaMaster", "DomainNamingMaster"];
const FOREST_ROLES = new Set<ForestRoleName>(["SchemaMaster", "DomainNamingMaster"]);
const NATIVE = new Set(["wbadmin", "netdom", "repadmin", "dcdiag", "nltest"]);
const CMDLETS = new Set([
  "get-netadapter",
  "disable-netadapter",
  "enable-netadapter",
  "get-addomaincontroller",
  "move-addirectoryserveroperationmasterrole",
  "remove-adobject",
  "get-aduser",
  "set-adaccountpassword",
  "start-sleep",
]);

function firstWord(statement: string) {
  return (tokenize(statement.trim())[0] ?? "").toLowerCase().replace(/\.exe$/, "");
}

export function isForestNative(state: MachineState, statement: string) {
  return Boolean(state.forest) && NATIVE.has(firstWord(statement));
}

export function isForestStatement(state: MachineState, statement: string) {
  if (!state.forest) return false;
  const word = firstWord(statement);
  return CMDLETS.has(word) || NATIVE.has(word);
}

export function domainOf(forest: ForestState, name: string | undefined) {
  const wanted = (name ?? "").toLowerCase();
  return forest.domains.find((domain) => domain.name === wanted || domain.host.toLowerCase() === wanted || domain.dcs.some((dc) => dc.name.toLowerCase() === wanted));
}

export function restored(domain: ForestDomain) {
  return domain.restoredFrom !== null;
}

export function cleanRestore(forest: ForestState, domain: ForestDomain) {
  const backup = forest.backups.find((item) => item.id === domain.restoredFrom);
  return Boolean(backup && backup.clean && domain.restoredIsolated);
}

const NO_ADWS = "Unable to find a default server with Active Directory Web Services running.";

function table(rows: Record<string, string>[], columns: string[]) {
  if (rows.length === 0) return [];
  const widths = columns.map((column) => Math.max(column.length, ...rows.map((row) => (row[column] ?? "").length)) + 1);
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join("").trimEnd();
  return ["", line(columns), line(columns.map((column) => "-".repeat(column.length))), ...rows.map((row) => line(columns.map((column) => row[column] ?? ""))), ""];
}

function pick(columns: string[], pipe: string | undefined, all: string[]) {
  if (!pipe) return columns;
  const parts = tokenize(pipe.trim());
  if (!/^(select-object|select|format-table|ft)$/i.test(parts[0] ?? "")) return columns;
  const wanted = parts.slice(1).filter((part) => part !== "," && !part.startsWith("-")).join(",").split(",").map((item) => item.trim()).filter(Boolean);
  if (wanted.length === 0 || wanted.includes("*")) return all;
  return wanted.map((name) => all.find((column) => eq(column, name)) ?? name);
}

function option(text: string, name: string) {
  const match = text.match(new RegExp(`(?:^|\\s)[-/]${name}[:\\s]+("[^"]*"|'[^']*'|[^\\s]+)`, "i"));
  return match ? match[1].replace(/^["']|["']$/g, "") : undefined;
}

function lastSetText(domain: ForestDomain) {
  return domain.passwordLastSet;
}

function serverOf(forest: ForestState, text: string) {
  const name = option(text, "server");
  if (!name) return forest.domains[0];
  return domainOf(forest, name);
}

export function forestStatement(state: MachineState, statement: string, now: string): ForestResult | null {
  if (!isForestStatement(state, statement)) return null;
  const text = statement.trim();
  const [headText, ...stages] = text.split(/\s*\|\s*/);
  const pipe = stages[0];
  const word = firstWord(headText);
  const rest = headText.replace(/^\S+\s*/, "");
  const forest = state.forest!;
  const next = structuredClone(state);
  const nf = next.forest!;
  const fail = (message: string): ForestResult => ({ state, lines: [message] });
  const ok = (lines: string[] = []): ForestResult => ({ state: next, lines });

  switch (word) {
    case "get-netadapter": {
      const status = forest.nicEnabled ? "Up" : "Disabled";
      return { state, lines: table([{ Name: "Ethernet", InterfaceDescription: "Microsoft Hyper-V Network Adapter", ifIndex: "5", Status: status, MacAddress: "00-15-5D-0A-14-02", LinkSpeed: forest.nicEnabled ? "10 Gbps" : "0 bps" }], ["Name", "InterfaceDescription", "ifIndex", "Status", "MacAddress", "LinkSpeed"]) };
    }
    case "disable-netadapter":
    case "enable-netadapter": {
      const target = option(rest, "name") ?? tokenize(rest).find((token) => !token.startsWith("-"));
      if (!target) return fail(`${word === "disable-netadapter" ? "Disable-NetAdapter" : "Enable-NetAdapter"} : You must provide a value expression following the '-Name' parameter.`);
      if (!eq(target.replace(/\*/g, ""), "Ethernet") && target !== "*") return fail(`No MSFT_NetAdapter objects found with property 'Name' equal to '${target}'.  Verify the value of the property and retry.`);
      nf.nicEnabled = word === "enable-netadapter";
      return ok();
    }

    case "wbadmin": {
      const words = rest.split(/\s+/).filter(Boolean);
      const verb = `${words[0] ?? ""} ${words[1] ?? ""}`.toLowerCase();
      if (verb === "get versions") {
        const lines = ["wbadmin 1.0 - Backup command-line tool", "(C) Copyright Microsoft Corporation. All rights reserved.", ""];
        for (const backup of forest.backups) {
          lines.push(`Backup time: ${backup.id.replace("-", " ")}`, "Backup target: Network Share labeled \\\\vault01\\adbackups", `Version identifier: ${backup.id}`, "Can recover: System State", "Snapshot ID: " + snapshotId(backup.id), "");
        }
        return { state, lines };
      }
      if (verb === "start systemstaterecovery") {
        const version = option(rest, "version");
        if (!version) return fail("ERROR - A required parameter '-version' is missing. Run 'wbadmin get versions' to list the versions you can recover.");
        const backup = forest.backups.find((item) => eq(item.id, version));
        if (!backup) return fail(`ERROR - The version identifier '${version}' is not valid. Run 'wbadmin get versions' to list the versions you can recover.`);
        const machine = option(rest, "machine") ?? forest.domains[0].host;
        const domain = domainOf(nf, machine);
        if (!domain || !eq(domain.host, machine)) return fail(`ERROR - There is no backup of '${machine}' in the backup location.`);
        const target = domainOf(nf, domain.name)!;
        target.restoredFrom = backup.id;
        target.restoredIsolated = !forest.nicEnabled;
        return ok([
          "wbadmin 1.0 - Backup command-line tool",
          "(C) Copyright Microsoft Corporation. All rights reserved.",
          "",
          `Starting the system state recovery of ${target.host} from version ${backup.id}.`,
          "Recovering the Active Directory database (ntds.dit), SYSVOL and the registry.",
          "The system state recovery completed successfully.",
          "The directory database was restored. Active Directory Domain Services is running on this domain controller.",
        ]);
      }
      return fail("ERROR - Run 'wbadmin get versions' or 'wbadmin start systemstaterecovery -version:<version> -machine:<name> -quiet'.");
    }

    case "get-addomaincontroller": {
      const domain = serverOf(forest, headText);
      if (!domain) return fail(`Get-ADDomainController : Unable to contact the server '${option(headText, "server")}'. This may be because this server does not exist, it is currently down, or it does not have the Active Directory Web Services running.`);
      if (!restored(domain)) return fail(`Get-ADDomainController : ${NO_ADWS}`);
      const all = ["Name", "Domain", "Site", "IPv4Address", "OperatingSystem"];
      const rows = domain.dcs.map((dc) => ({ Name: dc.name, Domain: domain.name, Site: "Default-First-Site-Name", IPv4Address: dc.ip, OperatingSystem: "Windows Server 2025 Datacenter" }));
      return { state, lines: table(rows, pick(all, pipe, all)) };
    }

    case "netdom": {
      if (!/^query\s+fsmo\b/i.test(rest)) return fail("netdom: run 'netdom query fsmo' to list the operations master roles.");
      const domain = option(rest, "domain") ? domainOf(forest, option(rest, "domain")) : forest.domains[0];
      if (!domain) return fail("The specified domain either does not exist or could not be contacted.");
      if (!restored(domain)) return fail("The specified domain either does not exist or could not be contacted.");
      const hold = (role: ForestRoleName) => `${domain.roles[role] ?? ""}.${domain.name}`;
      const lines = [];
      if (domain.root) lines.push(`Schema master               ${hold("SchemaMaster")}`, `Domain naming master        ${hold("DomainNamingMaster")}`);
      lines.push(`PDC                         ${hold("PDCEmulator")}`, `RID pool manager            ${hold("RIDMaster")}`, `Infrastructure master       ${hold("InfrastructureMaster")}`, "The command completed successfully.");
      return { state, lines };
    }

    case "move-addirectoryserveroperationmasterrole": {
      const identity = option(rest, "identity") ?? tokenize(rest).find((token) => !token.startsWith("-") && !/^[0-4,]+$/.test(token) && !/master|emulator/i.test(token));
      const rolesText = option(rest, "operationmasterrole") ?? "";
      if (!identity) return fail("Move-ADDirectoryServerOperationMasterRole : Cannot process command because of one or more missing mandatory parameters: Identity.");
      const domain = domainOf(forest, identity);
      const dc = domain?.dcs.find((item) => eq(item.name, identity));
      if (!domain || !dc) return fail(`Move-ADDirectoryServerOperationMasterRole : Cannot find an object with identity: '${identity}' under: 'CN=Configuration'.`);
      if (!restored(domain)) return fail(`Move-ADDirectoryServerOperationMasterRole : ${NO_ADWS}`);
      if (!eq(domain.host, identity)) return fail(`Move-ADDirectoryServerOperationMasterRole : The server '${identity}' is not available. It is not a working domain controller in this recovery.`);
      const roles: ForestRoleName[] = [];
      for (const item of rolesText.split(",").map((value) => value.trim()).filter(Boolean)) {
        const role = /^[0-4]$/.test(item) ? ROLE_NUMBERS[Number(item)] : ROLE_NUMBERS.find((name) => eq(name, item));
        if (!role) return fail(`Move-ADDirectoryServerOperationMasterRole : Cannot bind parameter 'OperationMasterRole'. Cannot convert value "${item}" to type "Microsoft.ActiveDirectory.Management.ADOperationMasterRole".`);
        roles.push(role);
      }
      if (roles.length === 0) return fail("Move-ADDirectoryServerOperationMasterRole : Cannot process command because of one or more missing mandatory parameters: OperationMasterRole.");
      const wrongDomain = roles.find((role) => FOREST_ROLES.has(role) && !domain.root);
      if (wrongDomain) return fail(`Move-ADDirectoryServerOperationMasterRole : The role ${wrongDomain} exists only in the forest root domain contoso.com, not in ${domain.name}.`);
      const target = domainOf(nf, domain.name)!;
      for (const role of roles) {
        const holder = domain.roles[role] ?? "";
        if (eq(holder, identity)) continue;
        if (!/(^|\s)-force\b/i.test(rest)) return fail(`Move-ADDirectoryServerOperationMasterRole : The role ${role} is held by ${holder}, which cannot be reached, so it cannot be transferred. Seize it with -Force once you are sure ${holder} will never come back.`);
        target.roles[role] = identity.toUpperCase();
      }
      return ok();
    }

    case "remove-adobject": {
      const identity = option(rest, "identity") ?? "";
      const match = identity.match(/^CN=([^,]+),CN=Servers,CN=[^,]+,CN=Sites,CN=Configuration,DC=contoso,DC=com$/i);
      if (!match) return fail(`Remove-ADObject : Cannot find an object with identity: '${identity}' under: 'DC=contoso,DC=com'.`);
      const name = match[1];
      const domain = domainOf(forest, name);
      const dc = domain?.dcs.find((item) => eq(item.name, name));
      if (!domain || !dc) return fail(`Remove-ADObject : Cannot find an object with identity: '${identity}' under: 'DC=contoso,DC=com'.`);
      if (!forest.domains.some(restored)) return fail(`Remove-ADObject : ${NO_ADWS}`);
      if (eq(domain.host, name)) return fail(`Remove-ADObject : The domain controller ${name} is the one you restored and is still in use. Remove only the records of domain controllers that are gone.`);
      if (!/(^|\s)-recursive\b/i.test(rest)) return fail("Remove-ADObject : The directory service can perform the requested operation only on a leaf object. The server object has child objects, so add -Recursive.");
      const target = domainOf(nf, domain.name)!;
      target.dcs = target.dcs.filter((item) => !eq(item.name, name));
      return ok();
    }

    case "get-aduser":
    case "set-adaccountpassword": {
      const identity = option(rest, "identity") ?? tokenize(rest).find((token) => !token.startsWith("-") && token !== "(");
      const label = word === "get-aduser" ? "Get-ADUser" : "Set-ADAccountPassword";
      const domain = serverOf(forest, rest);
      if (!domain) return fail(`${label} : Unable to contact the server '${option(rest, "server")}'. This may be because this server does not exist, it is currently down, or it does not have the Active Directory Web Services running.`);
      if (!restored(domain)) return fail(`${label} : ${NO_ADWS}`);
      if (!identity || !eq(identity, "krbtgt")) return fail(`${label} : Cannot find an object with identity: '${identity ?? ""}' under: 'DC=${domain.name.split(".").join(",DC=")}'.`);
      if (word === "get-aduser") {
        const all = ["DistinguishedName", "Enabled", "GivenName", "Name", "ObjectClass", "ObjectGUID", "PasswordLastSet", "SamAccountName", "SID", "Surname", "UserPrincipalName"];
        const row = { DistinguishedName: `CN=krbtgt,CN=Users,DC=${domain.name.split(".").join(",DC=")}`, Enabled: "False", Name: "krbtgt", ObjectClass: "user", PasswordLastSet: lastSetText(domain), SamAccountName: "krbtgt" };
        const columns = pick(["DistinguishedName", "Enabled", "Name", "ObjectClass", "SamAccountName"], pipe, all);
        return { state, lines: table([row], columns) };
      }
      if (!/(^|\s)-reset\b/i.test(rest)) return fail("Set-ADAccountPassword : Use -Reset to set a new password without knowing the old one.");
      if (!/-NewPassword\b/i.test(rest)) return fail("Set-ADAccountPassword : Cannot process command because of one or more missing mandatory parameters: NewPassword.");
      const target = domainOf(nf, domain.name)!;
      if (target.krbtgtResets >= 1 && target.waited < TICKET_LIFETIME_SECONDS) target.rushed = true;
      target.krbtgtResets += 1;
      target.waited = 0;
      target.passwordLastSet = formatNow(now);
      return ok();
    }

    case "start-sleep": {
      const seconds = Number(option(rest, "seconds") ?? tokenize(rest).find((token) => /^\d+$/.test(token)) ?? 0);
      const millis = Number(option(rest, "milliseconds") ?? 0);
      const total = (Number.isFinite(seconds) ? seconds : 0) + (Number.isFinite(millis) ? millis / 1000 : 0);
      for (const domain of nf.domains) domain.waited += total;
      return ok();
    }

    case "repadmin":
    case "dcdiag":
    case "nltest": {
      if (!forest.domains.some(restored)) return fail(word === "repadmin" ? "Replication summary could not be read: no domain controller on this host is running Active Directory yet." : "Could not contact a domain controller: restore one first.");
      if (word === "repadmin" && /\/replsummary/i.test(rest)) {
        const lines = ["Replication Summary Start Time: " + formatNow(now), "", "Beginning data collection for replication summary, this may take awhile:", "  ......", "", "Source DSA          largest delta    fails/total %%   error", ...forest.domains.map((domain) => `  ${padRight(domain.host, 20)}${padRight("N/A", 17)}0 /   0    0`), ""];
        return { state, lines };
      }
      return { state, lines: ["The only domain controllers on this isolated recovery network are the restored ones, so there are no partners to replicate with yet. Promote fresh domain controllers later."] };
    }
  }
  return null;
}

function snapshotId(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return String(hash).padStart(10, "0");
}

function formatNow(iso: string) {
  const date = new Date(iso);
  let hour = date.getUTCHours();
  const suffix = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear()} ${hour}:${String(date.getUTCMinutes()).padStart(2, "0")}:${String(date.getUTCSeconds()).padStart(2, "0")} ${suffix}`;
}
