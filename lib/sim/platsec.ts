import { lookup, readContent } from "./fs";
import type { MachineState, PlatSecState, PsAccount } from "./types";

// Platform security changes on two domain controllers: LDAP interface event logging and LDAP server signing (set in the registry
// of each controller, as Group Policy would), the clients that still bind without signing, and Kerberos tickets that still use RC4.
// The learner works from HQ-DC01 and reaches HQ-DC02 with Invoke-Command. Only machines with state.platsec use it.
// Simplifications: the "Require signing" setting is written straight to each controller's registry instead of through a Group
// Policy object, and the application owners' own client settings are changed with Set-LdapClient.

export type PlatSecResult = { state: MachineState; lines: string[] };

export const NTDS_DIAG = "HKLM\\SYSTEM\\CurrentControlSet\\Services\\NTDS\\Diagnostics";
export const NTDS_PARAMS = "HKLM\\SYSTEM\\CurrentControlSet\\Services\\NTDS\\Parameters";
export const LDAP_LOG_VALUE = "16 LDAP Interface Events";
export const SIGNING_VALUE = "LDAPServerIntegrity";
export const PS_REGISTER = "C:\\Reports\\enforcement-register.txt";

// What each unsigned client looks like in the Directory Service log.
const EVENT_INFO: Record<string, { ip: string; time: string }> = {
  "svc-hrportal": { ip: "192.0.2.41:50211", time: "12/14/2026 8:12:04 AM" },
  "svc-wiki": { ip: "192.0.2.77:38822", time: "12/14/2026 9:03:41 AM" },
  "scan-mfp3": { ip: "192.0.2.90:1033", time: "12/14/2026 10:40:12 AM" },
  "svc-payroll": { ip: "192.0.2.58:49871", time: "11/30/2026 6:05:20 PM" },
};

export function defaultPlatSec(): PlatSecState {
  return {
    dcs: [
      { name: "HQ-DC01", logging: 0, integrity: 1, logRead: false },
      { name: "HQ-DC02", logging: 0, integrity: 1, logRead: false },
    ],
    clients: [
      { account: "svc-hrportal", what: "HR web portal", mode: "Unsigned", dcs: ["HQ-DC01"], allowed: ["LDAPS"] },
      { account: "svc-wiki", what: "Linux wiki server", mode: "Unsigned", dcs: ["HQ-DC01"], allowed: ["Signing"] },
      { account: "scan-mfp3", what: "Old multifunction scanner", mode: "Unsigned", dcs: ["HQ-DC01"], allowed: ["Replace"] },
      { account: "svc-payroll", what: "Payroll export job (runs on the 30th)", mode: "Unsigned", dcs: ["HQ-DC02"], allowed: ["LDAPS", "Signing"] },
    ],
    accounts: [
      { sam: "svc-javaapp", what: "Java order app", types: ["RC4"] },
      { sam: "svc-fileapp", what: "Label printing app", types: [] },
      { sam: "svc-sql", what: "SQL Server service", types: ["AES256"] },
      { sam: "dchen", what: "Dana Chen (admin)", types: ["AES128", "AES256"] },
    ],
    outage: [],
  };
}

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function ticketType(account: PsAccount) {
  if (account.types.includes("AES256")) return "0x12";
  if (account.types.includes("AES128")) return "0x11";
  return "0x17";
}

export function unsignedClients(ps: PlatSecState) {
  return ps.clients.filter((client) => client.mode === "Unsigned");
}

export function rc4Accounts(ps: PlatSecState) {
  return ps.accounts.filter((account) => ticketType(account) === "0x17");
}

export function loggingOn(state: MachineState) {
  return !!state.platsec && state.platsec.dcs.every((dc) => dc.logging >= 2);
}

export function logsRead(state: MachineState) {
  return !!state.platsec && state.platsec.dcs.every((dc) => dc.logRead);
}

export function clientsFixed(state: MachineState) {
  return !!state.platsec && unsignedClients(state.platsec).length === 0;
}

export function rc4Fixed(state: MachineState) {
  return !!state.platsec && rc4Accounts(state.platsec).length === 0;
}

// Both controllers require signing, the logs were read on both first, and nothing was left to fail when it was switched on.
export function enforcedSafely(state: MachineState) {
  const ps = state.platsec;
  return !!ps && ps.dcs.every((dc) => dc.integrity === 2) && logsRead(state) && ps.outage.length === 0;
}

// A saved register in C:\Reports that covers the four changes in the module, each with an owner, and the evidence that finds them.
export function registerSaved(state: MachineState) {
  const node = lookup(state.fs, PS_REGISTER).node;
  if (!node || node.type !== "file") return false;
  const text = (readContent(node) ?? []).join("\n");
  const rows = text.split(/\r?\n/).filter((line) => /owner/i.test(line) || /\|/.test(line));
  const topics = [/ldap/i, /rc4|kerberos/i, /smb/i, /secure\s*boot/i];
  const evidence = /2889/.test(text) && /4769/.test(text);
  return topics.every((topic) => topic.test(text)) && evidence && rows.length >= 4 && (text.match(/owner/gi) ?? []).length >= 4;
}

function table(columns: string[], rows: string[][]) {
  const widths = columns.map((name, index) => Math.max(name.length, ...rows.map((row) => row[index].length)));
  const line = (cells: string[]) => cells.map((cell, index) => cell.padEnd(widths[index])).join(" ").trimEnd();
  return [line(columns), line(widths.map((width) => "-".repeat(width))), ...rows.map(line)];
}

const OPERATION_OK = "The operation completed successfully.";

function regAdd(state: MachineState, dcName: string, text: string): PlatSecResult | null {
  const match = /^reg(?:\.exe)?\s+add\s+"?([^"/]+?)"?\s+\/v\s+"?([^"/]+?)"?\s+\/t\s+(\w+)\s+\/d\s+(\S+)/i.exec(text);
  if (!match) return null;
  const [, key, name, type, data] = match;
  const normalKey = key.replace(/^HKEY_LOCAL_MACHINE/i, "HKLM");
  const isLogging = eq(normalKey, NTDS_DIAG) && eq(name, LDAP_LOG_VALUE);
  const isSigning = eq(normalKey, NTDS_PARAMS) && eq(name, SIGNING_VALUE);
  if (!isLogging && !isSigning) return null;
  if (!eq(type, "REG_DWORD")) return { state, lines: ["ERROR: Invalid syntax. The value type for this setting must be REG_DWORD."] };
  const value = Number(data);
  if (!Number.isInteger(value) || value < 0 || (isSigning ? value > 2 : value > 5)) return { state, lines: [`ERROR: Invalid data. ${isSigning ? "LDAPServerIntegrity" : LDAP_LOG_VALUE} accepts ${isSigning ? "0, 1 or 2" : "0 to 5"}.`] };
  const next = structuredClone(state);
  const dc = next.platsec!.dcs.find((item) => eq(item.name, dcName))!;
  if (isLogging) dc.logging = value;
  else {
    dc.integrity = value;
    if (value === 2) {
      // Clients that still bind without signing now fail against this controller.
      for (const client of next.platsec!.clients) {
        if (client.mode === "Unsigned" && client.dcs.some((name) => eq(name, dc.name)) && !next.platsec!.outage.includes(client.account)) next.platsec!.outage.push(client.account);
      }
    }
  }
  return { state: next, lines: [OPERATION_OK] };
}

function regQuery(state: MachineState, dcName: string, text: string): PlatSecResult | null {
  const match = /^reg(?:\.exe)?\s+query\s+"?([^"/]+?)"?\s+\/v\s+"?([^"/]+?)"?\s*$/i.exec(text);
  if (!match) return null;
  const key = match[1].replace(/^HKEY_LOCAL_MACHINE/i, "HKLM");
  const name = match[2];
  const dc = state.platsec!.dcs.find((item) => eq(item.name, dcName))!;
  const isLogging = eq(key, NTDS_DIAG) && eq(name, LDAP_LOG_VALUE);
  const isSigning = eq(key, NTDS_PARAMS) && eq(name, SIGNING_VALUE);
  if (!isLogging && !isSigning) return null;
  const value = isLogging ? dc.logging : dc.integrity;
  return { state, lines: ["", key.replace(/^HKLM/i, "HKEY_LOCAL_MACHINE"), `    ${isLogging ? LDAP_LOG_VALUE : SIGNING_VALUE}    REG_DWORD    0x${value.toString(16)}`, ""] };
}

function directoryServiceEvents(state: MachineState, dcName: string, id: number, text: string): PlatSecResult {
  const next = structuredClone(state);
  const ps = next.platsec!;
  const dc = ps.dcs.find((item) => eq(item.name, dcName))!;
  if (dc.logging < 2) return { state, lines: ["Get-WinEvent : No events were found that match the specified selection criteria."] };
  dc.logRead = true;
  const mine = ps.clients.filter((client) => client.mode === "Unsigned" && client.dcs.some((name) => eq(name, dc.name)));
  if (id === 2887) {
    const last24 = mine.filter((client) => !/^11\//.test(EVENT_INFO[client.account].time));
    return {
      state: next,
      lines: table(["TimeCreated", "Id", "LevelDisplayName", "Message"], [["12/15/2026 12:00:00 AM", "2887", "Information", `During the previous 24 hour period, ${last24.length} clients performed unsigned LDAP binds or simple binds over clear text.`]]),
    };
  }
  if (mine.length === 0) return { state: next, lines: ["Get-WinEvent : No events were found that match the specified selection criteria."] };
  const max = /-MaxEvents\s+(\d+)/i.exec(text);
  const shown = max ? mine.slice(0, Number(max[1])) : mine;
  if (/Properties\[0\]/.test(text)) return { state: next, lines: table(["TimeCreated", "Client", "Account"], shown.map((client) => [EVENT_INFO[client.account].time, EVENT_INFO[client.account].ip, `HARBORLINE\\${client.account}`])) };
  return {
    state: next,
    lines: table(["TimeCreated", "Id", "LevelDisplayName", "Message"], shown.map((client) => [EVENT_INFO[client.account].time, "2889", "Warning", `A client bound without signing or over clear text. Client IP address: ${EVENT_INFO[client.account].ip} Identity: HARBORLINE\\${client.account}`])),
  };
}

function kerberosEvents(state: MachineState, text: string): PlatSecResult {
  const ps = state.platsec!;
  let accounts = ps.accounts;
  const wanted = /0x(11|12|17)/.exec(text);
  if (wanted) accounts = accounts.filter((account) => ticketType(account) === `0x${wanted[1]}`);
  if (accounts.length === 0) return { state, lines: ["Get-WinEvent : No events were found that match the specified selection criteria."] };
  return {
    state,
    lines: table(["TimeCreated", "Id", "Account", "Ticket Encryption Type"], accounts.map((account, index) => [`12/15/2026 8:${String(10 + index).padStart(2, "0")}:00 AM`, "4769", `${account.sam}@HARBORLINE.LOCAL`, ticketType(account)])),
  };
}

function winEvent(state: MachineState, dcName: string, text: string): PlatSecResult | null {
  const log = /LogName\s*=\s*'([^']+)'|LogName\s*=\s*"([^"]+)"|-LogName\s+'?"?([^'"\s;]+)/i.exec(text);
  const name = log ? (log[1] ?? log[2] ?? log[3]) : "";
  const id = Number(/\bId\s*=\s*(\d+)/i.exec(text)?.[1] ?? 0);
  if (/^directory service$/i.test(name)) return directoryServiceEvents(state, dcName, id, text);
  if (/^security$/i.test(name) && id === 4769) return kerberosEvents(state, text);
  return null;
}

function parseNamed(text: string, name: string) {
  const match = new RegExp(`-${name}\\s+("([^"]*)"|'([^']*)'|\\S+)`, "i").exec(text);
  return match ? (match[2] ?? match[3] ?? match[1]) : null;
}

function setClient(state: MachineState, text: string): PlatSecResult {
  const account = parseNamed(text, "Account");
  const mode = parseNamed(text, "Mode");
  if (!account || !mode) return { state, lines: ["Set-LdapClient : Specify the client and what it changes to, for example Set-LdapClient -Account svc-app -Mode LDAPS. Mode is Signing, LDAPS or Replace."] };
  const ps = state.platsec!;
  const client = ps.clients.find((item) => eq(item.account, account));
  if (!client) return { state, lines: [`Set-LdapClient : No client named '${account}' is in the register. Run Get-LdapClient to see them.`] };
  const wanted = (["Signing", "LDAPS", "Replace"] as const).find((item) => eq(item, mode));
  if (!wanted) return { state, lines: [`Set-LdapClient : Mode '${mode}' is not valid. Use Signing, LDAPS or Replace.`] };
  if (!client.allowed.includes(wanted)) {
    const reasons: Record<string, string> = {
      "svc-hrportal": "the portal has a setting for LDAPS on port 636 only; it cannot sign a plain port 389 session",
      "svc-wiki": "the wiki's client library can sign binds, but the LDAPS option is not configured on that server",
      "scan-mfp3": "the scanner's 2014 firmware only does simple binds on port 389. It cannot sign and has no LDAPS, so it can only be replaced",
    };
    return { state, lines: [`Set-LdapClient : ${client.account} cannot be set to ${wanted}: ${reasons[client.account] ?? "that is not an option for this application"}.`] };
  }
  const next = structuredClone(state);
  const target = next.platsec!.clients.find((item) => eq(item.account, account))!;
  target.mode = wanted === "Signing" ? "Signed" : wanted === "LDAPS" ? "LDAPS" : "Replaced";
  const message = wanted === "Signing" ? `${client.account}: LDAP signing is now on in the client's settings.` : wanted === "LDAPS" ? `${client.account}: the application now connects with LDAPS on port 636.` : `${client.account}: replaced by a new scanner that binds over LDAPS. The old device is retired.`;
  return { state: next, lines: [message] };
}

function clientRegister(state: MachineState): PlatSecResult {
  const rows = state.platsec!.clients.map((client) => [client.account, client.what, client.mode, client.dcs.join(", ")]);
  return { state, lines: table(["Account", "What it is", "Binds as", "Domain controller"], rows) };
}

function testClients(state: MachineState): PlatSecResult {
  const next = structuredClone(state);
  const ps = next.platsec!;
  const lines: string[] = [];
  for (const client of ps.clients) {
    for (const dcName of client.dcs) {
      const dc = ps.dcs.find((item) => eq(item.name, dcName))!;
      if (client.mode === "Unsigned" && dc.integrity === 2) {
        lines.push(`FAILED  ${client.account} -> ${dc.name}: strong authentication required (the controller requires signing)`);
        if (!ps.outage.includes(client.account)) ps.outage.push(client.account);
      } else {
        lines.push(`OK      ${client.account} -> ${dc.name}: ${client.mode === "Unsigned" ? "unsigned bind accepted (signing is not required here)" : `${client.mode === "LDAPS" ? "LDAPS" : "signed"} bind accepted`}`);
      }
    }
  }
  return { state: next, lines };
}

const ENC_FLAGS: Record<string, "RC4" | "AES128" | "AES256"> = { rc4: "RC4", aes128: "AES128", aes256: "AES256" };

function setUser(state: MachineState, text: string): PlatSecResult | null {
  const kerberos = parseNamed(text, "KerberosEncryptionType");
  if (!kerberos) return null;
  const identity = parseNamed(text, "Identity") ?? /^set-aduser\s+([^\s-]\S*)/i.exec(text)?.[1] ?? null;
  const user = identity ? state.platsec!.accounts.find((item) => eq(item.sam, identity.replace(/^"|"$/g, ""))) : null;
  if (!user) return { state, lines: [`Set-ADUser : Cannot find an object with identity: '${identity ?? ""}' under: 'DC=harborline,DC=local'.`] };
  const names = kerberos.split(",").map((item) => item.trim().toLowerCase());
  const bad = names.find((item) => item !== "none" && item !== "des" && !ENC_FLAGS[item]);
  if (bad) return { state, lines: [`Set-ADUser : Cannot bind parameter 'KerberosEncryptionType'. Cannot convert value "${bad}" to type "Microsoft.ActiveDirectory.Management.ADKerberosEncryptionType". Use None, DES, RC4, AES128 or AES256.`] };
  const next = structuredClone(state);
  next.platsec!.accounts.find((item) => item.sam === user.sam)!.types = names.map((item) => ENC_FLAGS[item]).filter(Boolean);
  return { state: next, lines: [] };
}

function getUser(state: MachineState, text: string): PlatSecResult | null {
  if (!/msDS-SupportedEncryptionTypes/i.test(text)) return null;
  const identity = parseNamed(text, "Identity") ?? /^get-aduser\s+([^\s-]\S*)/i.exec(text)?.[1] ?? null;
  const user = identity ? state.platsec!.accounts.find((item) => eq(item.sam, identity.replace(/^"|"$/g, ""))) : null;
  if (!user) return null;
  const mask = (user.types.includes("RC4") ? 4 : 0) + (user.types.includes("AES128") ? 8 : 0) + (user.types.includes("AES256") ? 16 : 0);
  return { state, lines: [`SamAccountName                 : ${user.sam}`, `msDS-SupportedEncryptionTypes : ${mask}`] };
}

function runOnDc(state: MachineState, dcName: string, text: string): PlatSecResult | null {
  if (/^reg(\.exe)?\s+add\b/i.test(text)) return regAdd(state, dcName, text);
  if (/^reg(\.exe)?\s+query\b/i.test(text)) return regQuery(state, dcName, text);
  if (/^get-winevent\b/i.test(text)) return winEvent(state, dcName, text);
  return null;
}

export function isPlatSecNative(state: MachineState, statement: string) {
  if (!state.platsec) return false;
  const text = statement.trim();
  return /^reg(\.exe)?\s+(add|query)\s+"?HK(LM|EY_LOCAL_MACHINE)\\SYSTEM\\CurrentControlSet\\Services\\NTDS\\/i.test(text);
}

export function platSecStatement(state: MachineState, statement: string): PlatSecResult | null {
  if (!state.platsec) return null;
  const text = statement.trim().replace(/^\(\s*/, "");
  if (/^set-ldapclient\b/i.test(text)) return setClient(state, text);
  if (/^get-ldapclient\b/i.test(text)) return clientRegister(state);
  if (/^test-ldapclients?\b/i.test(text)) return testClients(state);
  if (/^set-aduser\b/i.test(text)) return setUser(state, text);
  if (/^get-aduser\b/i.test(text)) return getUser(state, text);
  const remote = /^(?:invoke-command|icm)\s+(?:-ComputerName|-cn)\s+(\S+)\s+-ScriptBlock\s*\{([\s\S]*)\}\s*$/i.exec(text);
  if (remote) {
    const names = remote[1].split(",").map((item) => item.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
    const targets: string[] = [];
    for (const name of names) {
      const dc = state.platsec.dcs.find((item) => eq(item.name, name));
      if (!dc) return { state, lines: [`[${name}] Connecting to remote server ${name} failed with the following error message : WinRM cannot process the request. The domain controllers here are ${state.platsec.dcs.map((item) => item.name).join(" and ")}.`] };
      targets.push(dc.name);
    }
    let current = state;
    const lines: string[] = [];
    for (const target of targets) {
      const result = runOnDc(current, target, remote[2].trim());
      if (!result) return null;
      current = result.state;
      lines.push(...(targets.length > 1 ? result.lines.map((line) => (line ? `[${target}] ${line}` : line)) : result.lines));
    }
    return { state: current, lines };
  }
  return runOnDc(state, state.hostname, text);
}
