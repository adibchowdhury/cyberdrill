import { reduce } from "./engine";
import { isIpv4, missingParam, padRight, psTermError } from "./format";
import { adAdminStatement, dsaclsStatement, isAdAdminStatement, isDsacls, strongPassword } from "./adadmin";
import { hasSwitch, parseCommand, tokenize, take, takeOne } from "./parse";
import type { Action, DirectoryClient, DirectoryState, MachineState } from "./types";

// Active Directory on the first domain controller: promoting it with Install-ADDSForest, asking it
// about the domain, and managing other machines from it (joining them, restarting them, pointing
// their DNS at the domain controller).

export type DirectoryResult = {
  state: MachineState;
  lines: string[];
  restart?: boolean;
  confirm?: { prompt: string; action: Action };
};

export function defaultDirectory(address: string, adminPassword: string, clients: Array<{ name: string; address: string; dns: string[] }>): DirectoryState {
  return {
    address,
    adminPassword,
    forest: null,
    zones: [],
    clients: clients.map((client) => ({ ...client, workgroup: "WORKGROUP", joined: false, restartPending: false })),
    secrets: {},
    credentials: {},
  };
}

const DIRECTORY_CMDLETS = new Set([
  "install-addsforest",
  "get-addomain",
  "get-adforest",
  "get-addomaincontroller",
  "get-adcomputer",
  "get-dnsserverzone",
  "add-computer",
  "restart-computer",
  "set-dnsclientserveraddress",
  "get-dnsclientserveraddress",
]);

const AD_MODULE = new Set(["install-addsforest", "get-addomain", "get-adforest", "get-addomaincontroller", "get-adcomputer"]);

const SECURE = /^\$(\w+)\s*=\s*ConvertTo-SecureString\s+(?:"([^"]*)"|'([^']*)')\s+-AsPlainText\s+-Force\s*$/i;
const CREDENTIAL = /^\$(\w+)\s*=\s*New-Object\s+(?:System\.Management\.Automation\.)?PSCredential\s*\(?\s*(?:"([^"]*)"|'([^']*)')\s*,\s*\$(\w+)\s*\)?\s*$/i;

const LABELS: Record<string, string> = {
  "install-addsforest": "Install-ADDSForest",
  "get-addomain": "Get-ADDomain",
  "get-adforest": "Get-ADForest",
  "get-addomaincontroller": "Get-ADDomainController",
  "get-adcomputer": "Get-ADComputer",
  "get-dnsserverzone": "Get-DnsServerZone",
  "add-computer": "Add-Computer",
  "restart-computer": "Restart-Computer",
  "set-dnsclientserveraddress": "Set-DnsClientServerAddress",
  "get-dnsclientserveraddress": "Get-DnsClientServerAddress",
};

function eq(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase();
}

function names(parsed: NonNullable<ReturnType<typeof parseCommand>>, keys: string[]) {
  return (take(parsed, keys) ?? []).flatMap((value) => value.split(",")).map((value) => value.trim()).filter(Boolean);
}

export function isDirectoryStatement(state: MachineState, statement: string) {
  if (!state.directory) return false;
  const trimmed = statement.trim();
  if (state.directory.forest && (isAdAdminStatement(trimmed) || isDsacls(trimmed))) return true;
  if (SECURE.test(trimmed) || CREDENTIAL.test(trimmed)) return true;
  const first = (tokenize(trimmed)[0] ?? "").toLowerCase();
  if (!DIRECTORY_CMDLETS.has(first)) return false;
  const parsed = parseCommand(trimmed);
  if (!parsed) return false;
  // These cmdlets also work on the local machine. Only take them over when they name another machine.
  if (first === "restart-computer" || first === "add-computer") return Boolean(parsed.named["computername"]) && !names(parsed, ["computername"]).some((name) => eq(name, state.hostname));
  if (first === "set-dnsclientserveraddress" || first === "get-dnsclientserveraddress") return Boolean(parsed.named["cimsession"]);
  return true;
}

export function directoryStatement(state: MachineState, statement: string, now: string, cwd = "C:\\"): DirectoryResult | null {
  if (!isDirectoryStatement(state, statement)) return null;
  const trimmed = statement.trim();
  const secure = trimmed.match(SECURE);
  if (secure) {
    const next = structuredClone(state);
    next.directory!.secrets[secure[1].toLowerCase()] = secure[2] ?? secure[3] ?? "";
    return { state: next, lines: [] };
  }
  const credential = trimmed.match(CREDENTIAL);
  if (credential) {
    const secret = state.directory!.secrets[credential[4].toLowerCase()];
    if (secret === undefined) return { state, lines: [`New-Object : Cannot convert argument "1", with value: "", for "PSCredential" to type "System.Security.SecureString".`] };
    const next = structuredClone(state);
    next.directory!.credentials[credential[1].toLowerCase()] = { user: credential[2] ?? credential[3] ?? "", password: secret };
    return { state: next, lines: [] };
  }
  if (isDsacls(trimmed)) return dsaclsStatement(state, trimmed);
  if (isAdAdminStatement(trimmed)) return adAdminStatement(state, trimmed, cwd);
  const parsed = parseCommand(trimmed);
  if (!parsed) return null;
  const label = LABELS[parsed.command];
  if (AD_MODULE.has(parsed.command) && !state.features.find((feature) => feature.name === "AD-Domain-Services")?.installed) {
    return { state, lines: [psTermError(label)] };
  }
  switch (parsed.command) {
    case "install-addsforest":
      return installForest(state, parsed, trimmed, now);
    case "get-addomain":
      return needsDomain(state, label) ?? { state, lines: domainLinesFor(state) };
    case "get-adforest":
      return needsDomain(state, label) ?? { state, lines: forestLines(state) };
    case "get-addomaincontroller":
      return needsDomain(state, label) ?? { state, lines: controllerLines(state) };
    case "get-adcomputer":
      return getComputer(state, parsed, label);
    case "get-dnsserverzone":
      return zones(state);
    case "add-computer":
      return addComputer(state, parsed);
    case "restart-computer":
      return restartComputers(state, parsed);
    default:
      return dnsClient(state, parsed, label);
  }
}

function needsDomain(state: MachineState, label: string): DirectoryResult | null {
  if (state.directory!.forest) return null;
  return { state, lines: [`${label} : Unable to find a default server with Active Directory Web Services running.`] };
}

function dn(domain: string) {
  return domain.split(".").map((part) => `DC=${part}`).join(",");
}

function upper(value: string) {
  return value.toUpperCase();
}

function list(rows: Array<[string, string]>) {
  const width = Math.max(...rows.map(([key]) => key.length));
  return rows.map(([key, value]) => `${padRight(key, width)} : ${value}`);
}

function hostFqdn(state: MachineState) {
  return `${state.hostname}.${state.directory!.forest!.name}`.toLowerCase();
}

function domainLinesFor(state: MachineState) {
  const forest = state.directory!.forest!;
  const root = dn(forest.name);
  const host = hostFqdn(state);
  return [
    ...list([
      ["AllowedDNSSuffixes", "{}"],
      ["ChildDomains", "{}"],
      ["ComputersContainer", `CN=Computers,${root}`],
      ["DeletedObjectsContainer", `CN=Deleted Objects,${root}`],
      ["DistinguishedName", root],
      ["DNSRoot", forest.name],
      ["DomainControllersContainer", `OU=Domain Controllers,${root}`],
      ["DomainMode", forest.mode],
      ["Forest", forest.name],
      ["InfrastructureMaster", host],
      ["LastLogonReplicationInterval", ""],
      ["ManagedBy", ""],
      ["Name", forest.name.split(".")[0]],
      ["NetBIOSName", forest.netbios],
      ["ObjectClass", "domainDNS"],
      ["PDCEmulator", host],
      ["ParentDomain", ""],
      ["ReadOnlyReplicaDirectoryServers", "{}"],
      ["ReplicaDirectoryServers", `{${host}}`],
      ["RIDMaster", host],
      ["SubordinateReferences", `{DC=ForestDnsZones,${root}, DC=DomainDnsZones,${root}, CN=Configuration,${root}}`],
      ["SystemsContainer", `CN=System,${root}`],
      ["UsersContainer", `CN=Users,${root}`],
    ]),
    "",
  ];
}

function forestLines(state: MachineState) {
  const forest = state.directory!.forest!;
  const host = hostFqdn(state);
  return [
    ...list([
      ["ApplicationPartitions", `{DC=DomainDnsZones,${dn(forest.name)}, DC=ForestDnsZones,${dn(forest.name)}}`],
      ["CrossForestReferences", "{}"],
      ["DomainNamingMaster", host],
      ["Domains", `{${forest.name}}`],
      ["ForestMode", forest.mode],
      ["GlobalCatalogs", `{${host}}`],
      ["Name", forest.name],
      ["PartitionsContainer", `CN=Partitions,CN=Configuration,${dn(forest.name)}`],
      ["RootDomain", forest.name],
      ["SchemaMaster", host],
      ["Sites", "{Default-First-Site-Name}"],
      ["SPNSuffixes", "{}"],
      ["UPNSuffixes", "{}"],
    ]),
    "",
  ];
}

function controllerLines(state: MachineState) {
  const directory = state.directory!;
  const forest = directory.forest!;
  const root = dn(forest.name);
  const host = hostFqdn(state);
  return [
    ...list([
      ["ComputerObjectDN", `CN=${upper(state.hostname)},OU=Domain Controllers,${root}`],
      ["DefaultPartition", root],
      ["DNSHostName", host],
      ["Domain", forest.name],
      ["Enabled", "True"],
      ["Forest", forest.name],
      ["HostName", host],
      ["InvocationId", "5b9a3e44-7c1d-4a0e-9d52-2f6c8b1a7e03"],
      ["IPv4Address", directory.address],
      ["IsGlobalCatalog", "True"],
      ["IsReadOnly", "False"],
      ["Name", upper(state.hostname)],
      ["NTDSSettingsObjectDN", `CN=NTDS Settings,CN=${upper(state.hostname)},CN=Servers,CN=Default-First-Site-Name,CN=Sites,CN=Configuration,${root}`],
      ["OperatingSystem", state.osEdition],
      ["OperationMasterRoles", "{SchemaMaster, DomainNamingMaster, PDCEmulator, RIDMaster, InfrastructureMaster}"],
      ["Partitions", `{DC=ForestDnsZones,${root}, DC=DomainDnsZones,${root}, CN=Schema,CN=Configuration,${root}, CN=Configuration,${root}...}`],
      ["Site", "Default-First-Site-Name"],
    ]),
    "",
  ];
}

function computerRecord(state: MachineState, name: string, container: string) {
  const forest = state.directory!.forest!;
  const root = dn(forest.name);
  return [
    ...list([
      ["DistinguishedName", `CN=${upper(name)},${container},${root}`],
      ["DNSHostName", `${name}.${forest.name}`.toLowerCase()],
      ["Enabled", "True"],
      ["Name", upper(name)],
      ["ObjectClass", "computer"],
      ["SamAccountName", `${upper(name)}$`],
    ]),
    "",
  ];
}

function getComputer(state: MachineState, parsed: NonNullable<ReturnType<typeof parseCommand>>, label: string): DirectoryResult {
  const missing = needsDomain(state, label);
  if (missing) return missing;
  const directory = state.directory!;
  const root = dn(directory.forest!.name);
  const all = [
    { name: state.hostname, container: "OU=Domain Controllers" },
    ...directory.clients.filter((client) => client.joined).map((client) => ({ name: client.name, container: "CN=Computers" })),
  ];
  const identity = takeOne(parsed, ["identity"], 0);
  const filter = takeOne(parsed, ["filter"]);
  if (identity) {
    const found = all.find((item) => eq(item.name, identity));
    if (!found) return { state, lines: [`${label} : Cannot find an object with identity: '${identity}' under: '${root}'.`] };
    return { state, lines: computerRecord(state, found.name, found.container) };
  }
  if (!filter) return { state, lines: [`${label} : Missing an argument for parameter 'Filter'. Specify a parameter of type 'System.String' and try again.`] };
  const named = filter.match(/^name\s+-(?:eq|like)\s+['"]?([^'"]+)['"]?$/i);
  const rows = filter === "*" ? all : named ? all.filter((item) => eq(item.name, named[1].replace(/\*/g, "")) || (named[1].includes("*") && item.name.toLowerCase().startsWith(named[1].replace(/\*/g, "").toLowerCase()))) : null;
  if (!rows) return { state, lines: [`${label} : Error parsing query: '${filter}' Error Message: 'syntax error' at position: '1'.`] };
  return { state, lines: rows.flatMap((item) => computerRecord(state, item.name, item.container)) };
}

function zones(state: MachineState): DirectoryResult {
  if (!state.features.find((feature) => feature.name === "DNS")?.installed) return { state, lines: [psTermError("Get-DnsServerZone")] };
  const directory = state.directory!;
  const forest = directory.forest;
  const rows: Array<[string, string, string, string, string]> = [];
  // Server 2025 creates these reverse zones when DNS starts, and the AD zones once the forest exists.
  for (const zone of ["0.in-addr.arpa", "127.in-addr.arpa", "255.in-addr.arpa"]) rows.push([zone, "Primary", "True", "False", "True"]);
  if (forest) {
    rows.push([`_msdcs.${forest.name}`, "Primary", "False", "True", "False"]);
    rows.push([forest.name, "Primary", "False", "True", "False"]);
    rows.push(["TrustAnchors", "Primary", "False", "True", "False"]);
  }
  rows.sort((a, b) => a[0].localeCompare(b[0], "en", { sensitivity: "base" }));
  const row = (zone: string, type: string, auto: string, ds: string, reverse: string, signed: string) =>
    `${padRight(zone, 36)}${padRight(type, 16)}${padRight(auto, 16)}${padRight(ds, 16)}${padRight(reverse, 21)}${signed}`;
  return {
    state,
    lines: ["", row("ZoneName", "ZoneType", "IsAutoCreated", "IsDsIntegrated", "IsReverseLookupZone", "IsSigned"), row("--------", "--------", "-------------", "--------------", "-------------------", "--------"), ...rows.map((item) => row(item[0], item[1], item[2], item[3], item[4], "False")), ""],
  };
}

const PREREQ = "Install-ADDSForest : Verification of prerequisites for Domain Controller promotion failed.";

function installForest(state: MachineState, parsed: NonNullable<ReturnType<typeof parseCommand>>, statement: string, now: string): DirectoryResult {
  const directory = state.directory!;
  const fail = (text: string): DirectoryResult => ({ state, lines: [`${PREREQ} ${text}`] });
  const domain = takeOne(parsed, ["domainname"]);
  if (!domain) return { state, lines: [missingParam("Install-ADDSForest", "DomainName")] };
  if (directory.forest) return fail("This computer is already a domain controller.");
  if (!/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(domain)) {
    return fail(`The new forest root domain name "${domain}" is not a valid fully qualified DNS name. Use a name with at least two labels, such as corp.contoso.com.`);
  }
  const netbios = (takeOne(parsed, ["domainnetbiosname"]) ?? domain.split(".")[0]).toUpperCase();
  if (netbios.length > 15 || !/^[A-Z0-9-]+$/.test(netbios)) return fail(`The NetBIOS domain name "${netbios}" is not valid. It must be 15 characters or fewer.`);
  const inline = statement.match(/-SafeModeAdministratorPassword\s+\(\s*ConvertTo-SecureString\s+(?:"([^"]*)"|'([^']*)')/i);
  const variable = takeOne(parsed, ["safemodeadministratorpassword"])?.match(/^\$(\w+)$/);
  const password = inline ? (inline[1] ?? inline[2] ?? "") : variable ? directory.secrets[variable[1].toLowerCase()] : undefined;
  if (password === undefined) return { state, lines: [missingParam("Install-ADDSForest", "SafeModeAdministratorPassword").replace("System.String", "System.Security.SecureString")] };
  if (!strongPassword(password)) return fail("The Directory Services Restore Mode password does not meet the complexity requirements. Use at least 8 characters from three of: lowercase, uppercase, digits and symbols.");
  const installDns = !/-InstallDns\s*:?\s*\$false/i.test(statement);
  const lines = state.adapters.some((adapter) => adapter.dhcp)
    ? ["WARNING: This computer has at least one physical network adapter that does not have static IP address(es) assigned to its IP Properties. If both IPv4 and IPv6 are enabled for a network adapter, both IPv4 and IPv6 static IP addresses should be assigned to both IPv4 and IPv6 Properties of the physical network adapter. Such static IP address(es) assignment should be done to all the physical network adapters for reliable Domain Name System (DNS) operation."]
    : [];
  lines.push(
    `WARNING: A delegation for this DNS server cannot be created because the authoritative parent zone cannot be found or it does not run Windows DNS server. If you are integrating with an existing DNS infrastructure, you should manually create a delegation to this DNS server in the parent zone to ensure reliable name resolution from outside the domain "${domain}". Otherwise, no action is required.`,
  );
  let next = structuredClone(state);
  next.directory!.forest = { name: domain.toLowerCase(), netbios, mode: "Windows2025Forest" };
  if (installDns) {
    next.directory!.zones = [domain.toLowerCase(), `_msdcs.${domain.toLowerCase()}`];
    next = reduce(next, { type: "feature.install", name: "DNS" }, now);
  }
  next.domain = domain.toLowerCase();
  next = reduce(next, { type: "computer.restart" }, now);
  const force = hasSwitch(parsed, ["force"]) || /-Force\s*:?\s*\$true/i.test(statement);
  if (!force) {
    return {
      state,
      lines: [],
      confirm: {
        prompt: 'The target server will be configured as a domain controller and restarted when this operation is complete.\nDo you want to continue with this operation?\n[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"): ',
        action: { type: "replace", state: next },
      },
    };
  }
  return { state: next, lines, restart: true };
}

function resolveUser(directory: DirectoryState, value: string | undefined) {
  if (!value) return null;
  if (value.startsWith("$")) {
    const found = directory.credentials[value.slice(1).toLowerCase()];
    return found ?? null;
  }
  return { user: value, password: null as string | null };
}

function isDomainAdmin(directory: DirectoryState, user: string) {
  const forest = directory.forest!;
  const lower = user.toLowerCase();
  return [`${forest.netbios.toLowerCase()}\\administrator`, `${forest.name}\\administrator`, `administrator@${forest.name}`].includes(lower);
}

function addComputer(state: MachineState, parsed: NonNullable<ReturnType<typeof parseCommand>>): DirectoryResult {
  const directory = state.directory!;
  const targets = names(parsed, ["computername"]);
  const domain = takeOne(parsed, ["domainname"]);
  if (!domain) return { state, lines: [missingParam("Add-Computer", "DomainName")] };
  const credential = takeOne(parsed, ["credential"]);
  if (!credential) return { state, lines: [missingParam("Add-Computer", "Credential").replace("System.String", "System.Management.Automation.PSCredential")] };
  const resolved = resolveUser(directory, credential);
  if (!resolved) return { state, lines: [`Add-Computer : Cannot process argument transformation on parameter 'Credential'. ${credential} is not a PSCredential object.`] };
  const restart = hasSwitch(parsed, ["restart"]);
  const next = structuredClone(state);
  const lines: string[] = [];
  const fail = (name: string, message: string) => lines.push(`Add-Computer : Computer '${name}' failed to join domain '${domain}' from its current workgroup 'WORKGROUP' with following error message: ${message}`);
  for (const target of targets) {
    const client = next.directory!.clients.find((item) => eq(item.name, target));
    if (!client) {
      fail(target, "The RPC server is unavailable.");
      continue;
    }
    if (client.joined) {
      lines.push(`Add-Computer : Cannot add computer '${client.name}' to domain '${domain}' because it is already in that domain.`);
      continue;
    }
    const forest = next.directory!.forest;
    // Joining needs a domain controller the client can find, and clients find one through DNS.
    if (!forest || !eq(forest.name, domain) || !next.directory!.zones.some((zone) => eq(zone, forest.name)) || !eq(client.dns[0] ?? "", next.directory!.address)) {
      fail(client.name, "The specified domain either does not exist or could not be contacted.");
      continue;
    }
    if (!isDomainAdmin(next.directory!, resolved.user) || (resolved.password !== null && resolved.password !== directory.adminPassword)) {
      fail(client.name, "The user name or password is incorrect.");
      continue;
    }
    client.joined = true;
    client.restartPending = !restart;
    if (!restart) lines.push(`WARNING: The changes will take effect after you restart the computer ${client.name}.`);
  }
  return { state: next, lines };
}

function restartComputers(state: MachineState, parsed: NonNullable<ReturnType<typeof parseCommand>>): DirectoryResult {
  const targets = names(parsed, ["computername"]);
  const next = structuredClone(state);
  const lines: string[] = [];
  for (const target of targets) {
    const client = next.directory!.clients.find((item) => eq(item.name, target));
    if (!client) {
      lines.push(`Restart-Computer : Failed to restart the computer ${target} with the following error message: The RPC server is unavailable.`);
      continue;
    }
    client.restartPending = false;
  }
  return { state: next, lines };
}

function dnsClient(state: MachineState, parsed: NonNullable<ReturnType<typeof parseCommand>>, label: string): DirectoryResult {
  const sessions = names(parsed, ["cimsession"]);
  const alias = takeOne(parsed, ["interfacealias"], 0);
  const setting = parsed.command === "set-dnsclientserveraddress";
  const servers = names(parsed, ["serveraddresses"]);
  if (setting) {
    if (!alias) return { state, lines: [missingParam(label, "InterfaceAlias")] };
    if (!servers.length) return { state, lines: [missingParam(label, "ServerAddresses")] };
    if (servers.some((server) => !isIpv4(server))) return { state, lines: [`${label} : '${servers.join(",")}' is not a valid IPv4 address.`] };
  }
  const next = structuredClone(state);
  const lines: string[] = [];
  const rows: DirectoryClient[] = [];
  for (const session of sessions) {
    const client = next.directory!.clients.find((item) => eq(item.name, session));
    if (!client) {
      lines.push(`${label} : The WinRM client cannot process the request because the computer '${session}' cannot be found. Verify the computer name and try again.`);
      continue;
    }
    if (alias && !eq(alias, "Ethernet")) {
      lines.push(`${label} : No MSFT_NetIPInterface objects found with property 'InterfaceAlias' equal to '${alias}'.  Verify the value of the property and retry.`);
      continue;
    }
    if (setting) client.dns = [...servers];
    else rows.push(client);
  }
  if (!setting && rows.length) {
    lines.push("");
    for (const client of rows) {
      lines.push(
        `${padRight("InterfaceAlias", 29)}${padRight("Interface", 10)}${padRight("Address", 8)}ServerAddresses`,
        `${padRight("", 29)}${padRight("Index", 10)}Family`,
        `${padRight("--------------", 29)}${padRight("---------", 10)}${padRight("-------", 8)}---------------`,
        `${padRight("Ethernet", 29)}${padRight("4", 10)}${padRight("IPv4", 8)}{${client.dns.join(", ")}}`,
        `PSComputerName: ${client.name}`,
        "",
      );
    }
  }
  return { state: next, lines };
}
