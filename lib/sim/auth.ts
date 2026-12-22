import { strongPassword } from "./adadmin";
import { isIpv4, padRight } from "./format";
import { lookup } from "./fs";
import { tokenize } from "./parse";
import type { AuthAccount, AuthEvent, AuthState, MachineState, PsObject } from "./types";

// Windows authentication on one computer of a small domain: Kerberos and NTLM logons simulated from the accounts, the
// SPNs they hold, the clock and the saved password of the Nightly-Backup scheduled task, with the Security log events a
// real domain controller, file server and client would write (4768, 4769, 4771, 4776, 4624, 4625). Reads: Get-WinEvent
// (Security log, local or -ComputerName), Get-ADUser, klist, setspn, nltest, w32tm /stripchart, Resolve-DnsName. Changes:
// setspn -S/-A/-D, Set-ADAccountPassword, Unlock-ADAccount, Enable-ADAccount, schtasks /change, Set-ScheduledTask.
// There is no Event Viewer console, no real Active Directory and no lockout counter. Only machines with state.auth use it.

export type AuthResult = { state: MachineState; lines: string[] };
export type AuthRows = { type: string; rows: PsObject[]; state: MachineState };

export const TASK_NAME = "Nightly-Backup";
export const SKEW_LIMIT = 300;
const DC = "HQ-DC01";
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const upper = (domain: string) => domain.toUpperCase();
const netbios = (domain: string) => upper(domain.split(".")[0]);
const rootDn = (domain: string) => domain.split(".").map((part) => `DC=${part}`).join(",");

// ---- lookups ----

export function shortName(name: string) {
  return name.replace(/^\\\\/, "").replace(/\\.*$/, "").replace(/\..*$/, "");
}

function findHost(auth: AuthState, name: string) {
  const text = name.trim();
  return auth.hosts.find((host) => eq(host.name, shortName(text)) || host.ip === text);
}

export function findAccount(auth: AuthState, name: string) {
  const bare = name.includes("\\") ? name.slice(name.lastIndexOf("\\") + 1) : name.replace(/@.*$/, "");
  return auth.accounts.find((account) => eq(account.sam, bare) || (account.kind === "computer" && eq(account.sam, `${bare}$`)));
}

function fqdn(auth: AuthState, host: { name: string }) {
  return `${host.name}.${auth.domain}`;
}

// The accounts that hold the SPN a client would ask for: the service class itself, or HOST, which covers it.
function spnOwners(auth: AuthState, service: string, host: string) {
  const names = [host, `${shortName(host)}.${auth.domain}`];
  const has = (account: AuthAccount, prefix: string) => account.spns.some((spn) => names.some((name) => eq(spn, `${prefix}/${name}`)));
  const direct = auth.accounts.filter((account) => has(account, service));
  return direct.length > 0 ? direct : auth.accounts.filter((account) => has(account, "HOST"));
}

export function duplicateSpns(auth: AuthState) {
  const groups = new Map<string, AuthAccount[]>();
  for (const account of auth.accounts) {
    for (const spn of account.spns) {
      const key = spn.toLowerCase();
      groups.set(key, [...(groups.get(key) ?? []), account]);
    }
  }
  return [...groups.entries()].filter(([, owners]) => owners.length > 1).map(([key, owners]) => ({ spn: auth.accounts.flatMap((account) => account.spns).find((spn) => spn.toLowerCase() === key)!, owners }));
}

// ---- events ----

function add(state: MachineState, now: string, computer: string, id: number, level: AuthEvent["level"], message: string) {
  state.auth!.events.push({ time: now, computer, id, level, message });
}

const REASONS = {
  nouser: { dcId: 4768, dcCode: "0x6", sub: "0xC0000064", win32: 1326, text: "Unknown user name or bad password.", message: "The user name or password is incorrect." },
  password: { dcId: 4771, dcCode: "0x18", sub: "0xC000006A", win32: 1326, text: "Unknown user name or bad password.", message: "The user name or password is incorrect." },
  disabled: { dcId: 4768, dcCode: "0x12", sub: "0xC0000072", win32: 1331, text: "Account currently disabled.", message: "This user can't sign in because this account is currently disabled." },
  locked: { dcId: 4768, dcCode: "0x12", sub: "0xC0000234", win32: 1909, text: "Account locked out.", message: "The referenced account is currently locked out and may not be logged on to." },
  expired: { dcId: 4771, dcCode: "0x17", sub: "0xC0000071", win32: 1330, text: "The specified account's password has expired.", message: "The specified account's password has expired." },
  skew: { dcId: 4768, dcCode: "0x25", sub: "0xC0000133", win32: 1398, text: "There is a time and/or date difference between the client and server.", message: "There is a time and/or date difference between the client and server." },
} as const;
type Reason = keyof typeof REASONS;

function badReason(account: AuthAccount | undefined, password: string): Reason | null {
  if (!account) return "nouser";
  if (!account.enabled) return "disabled";
  if (account.lockedOut) return "locked";
  if (account.password !== password) return "password";
  if (account.passwordExpired) return "expired";
  return null;
}

type Outcome = { ok: boolean; protocol: "Kerberos" | "NTLM" | "none"; message: string; win32: number };
const FAILED = (message: string, win32: number, protocol: Outcome["protocol"] = "none"): Outcome => ({ ok: false, protocol, message, win32 });
const hasTgt = (auth: AuthState, user: string) => auth.tickets.some((ticket) => ticket.server.toLowerCase().startsWith("krbtgt/") && eq(ticket.client, user));

// The AS exchange: the client asks the domain controller for a ticket granting ticket.
function asExchange(state: MachineState, now: string, sam: string, password: string): Reason | null {
  const auth = state.auth!;
  const account = auth.accounts.find((item) => eq(item.sam, sam) && item.kind === "user");
  const address = state.adapters[0]?.ipv4 ?? "";
  const skewed = Math.abs(auth.clockOffset) > SKEW_LIMIT;
  const reason: Reason | null = skewed ? "skew" : badReason(account, password);
  if (!reason) {
    add(state, now, DC, 4768, "Audit Success", `A Kerberos authentication ticket (TGT) was requested. Account Name: ${sam}  Client Address: ${address}  Result Code: 0x0`);
    return null;
  }
  const detail = REASONS[reason];
  const label = detail.dcId === 4771 ? "Kerberos pre-authentication failed." : "A Kerberos authentication ticket (TGT) was requested.";
  const code = detail.dcId === 4771 ? `Failure Code: ${detail.dcCode}` : `Result Code: ${detail.dcCode}`;
  add(state, now, DC, detail.dcId, "Audit Failure", `${label} Account Name: ${sam}  Client Address: ${address}  ${code}`);
  return reason;
}

function failureEvent(state: MachineState, now: string, computer: string, sam: string, type: number, reason: Reason, packageName: string) {
  const auth = state.auth!;
  const detail = REASONS[reason];
  const address = state.adapters[0]?.ipv4 ?? "";
  add(state, now, computer, 4625, "Audit Failure", `An account failed to log on. Account Name: ${sam}  Account Domain: ${netbios(auth.domain)}  Logon Type: ${type}  Failure Reason: ${detail.text}  Status: 0xC000006D  Sub Status: ${detail.sub}  Authentication Package: ${packageName}  Source Network Address: ${address}`);
}

function successEvent(state: MachineState, now: string, computer: string, sam: string, type: number, packageName: "Kerberos" | "NTLM") {
  const auth = state.auth!;
  const address = state.adapters[0]?.ipv4 ?? "";
  const extra = packageName === "NTLM" ? "  Logon Process: NtLmSsp  Package Name (NTLM only): NTLM V2" : "  Logon Process: Kerberos";
  add(state, now, computer, 4624, "Audit Success", `An account was successfully logged on. Account Name: ${sam}  Account Domain: ${netbios(auth.domain)}  Logon Type: ${type}  Authentication Package: ${packageName}${extra}  Source Network Address: ${address}`);
}

// A batch logon (a scheduled task starting under an account) on this computer: always a Kerberos AS exchange.
function batchLogon(state: MachineState, now: string, sam: string, password: string): Outcome {
  const reason = asExchange(state, now, sam, password);
  if (reason) {
    failureEvent(state, now, state.hostname, sam, 4, reason, "Kerberos");
    return FAILED(REASONS[reason].message, REASONS[reason].win32);
  }
  successEvent(state, now, state.hostname, sam, 4, "Kerberos");
  return { ok: true, protocol: "Kerberos", message: "", win32: 0 };
}

// Reach a file server share as an account. Kerberos when the name is not an IP address and has an SPN, NTLM otherwise.
function connect(state: MachineState, now: string, sam: string, password: string, target: string, tgt: boolean, session: boolean): Outcome {
  const auth = state.auth!;
  const host = findHost(auth, target);
  if (!host) return FAILED("The network path was not found.", 53);
  const address = state.adapters[0]?.ipv4 ?? "";
  const byIp = isIpv4(target.trim());
  const owners = byIp ? [] : spnOwners(auth, "cifs", target.trim());
  const spnName = `cifs/${fqdn(auth, host)}`;
  const server = host.name;

  if (!byIp && !tgt) {
    const reason = asExchange(state, now, sam, password);
    if (reason) return FAILED(REASONS[reason].message, REASONS[reason].win32, "Kerberos");
    if (session) auth.tickets.push({ client: sam, server: `krbtgt/${upper(auth.domain)}`, start: now });
  }

  if (!byIp && owners.length > 0) {
    if (owners.length > 1) {
      add(state, now, DC, 4769, "Audit Success", `A Kerberos service ticket was requested. Account Name: ${sam}@${upper(auth.domain)}  Service Name: ${spnName}  Client Address: ${address}  Failure Code: 0x0`);
      add(state, now, server, 4625, "Audit Failure", `An account failed to log on. Account Name: ${sam}  Account Domain: ${netbios(auth.domain)}  Logon Type: 3  Failure Reason: KRB_AP_ERR_MODIFIED: the service ticket could not be decrypted with the service's key.  Status: 0xC000006D  Authentication Package: Kerberos  Source Network Address: ${address}`);
      return FAILED("Logon Failure: The target account name is incorrect.", 1396, "Kerberos");
    }
    add(state, now, DC, 4769, "Audit Success", `A Kerberos service ticket was requested. Account Name: ${sam}@${upper(auth.domain)}  Service Name: ${spnName}  Client Address: ${address}  Failure Code: 0x0`);
    successEvent(state, now, server, sam, 3, "Kerberos");
    if (session) auth.tickets.push({ client: sam, server: `${spnName} @ ${upper(auth.domain)}`, start: now });
    return { ok: true, protocol: "Kerberos", message: "", win32: 0 };
  }

  // NTLM: the client had a ticket for the domain but no SPN to ask for, or connected by IP address.
  if (!byIp) add(state, now, DC, 4769, "Audit Failure", `A Kerberos service ticket was requested. Account Name: ${sam}@${upper(auth.domain)}  Service Name: ${spnName}  Client Address: ${address}  Failure Code: 0x7`);
  const reason = badReason(auth.accounts.find((item) => eq(item.sam, sam) && item.kind === "user"), password);
  const errorCode = !reason ? "0x0" : reason === "password" || reason === "nouser" ? (reason === "nouser" ? "0xC0000064" : "0xC000006A") : REASONS[reason].sub;
  add(state, now, DC, 4776, reason ? "Audit Failure" : "Audit Success", `The computer attempted to validate the credentials for an account. Logon Account: ${sam}  Source Workstation: ${state.hostname}  Error Code: ${errorCode}`);
  if (reason) {
    failureEvent(state, now, server, sam, 3, reason, "NTLM");
    return FAILED(REASONS[reason].message, REASONS[reason].win32, "NTLM");
  }
  successEvent(state, now, server, sam, 3, "NTLM");
  return { ok: true, protocol: "NTLM", message: "", win32: 0 };
}

// ---- the Nightly-Backup task ----

function scriptTarget(state: MachineState) {
  const task = state.tasks?.find((item) => eq(item.name, TASK_NAME));
  if (!task) return null;
  const file = lookup(state.fs, task.execute.replace(/^"|"$/g, "")).node;
  if (!file || file.type !== "file") return null;
  return /\\\\([^\\\s]+)\\/.exec(file.content ?? "")?.[1] ?? null;
}

export function taskTarget(state: MachineState) {
  return scriptTarget(state);
}

export function runNightlyBackup(state: MachineState, now: string): MachineState {
  const next = structuredClone(state);
  const auth = next.auth!;
  const task = next.tasks?.find((item) => eq(item.name, TASK_NAME));
  if (!task) return next;
  task.lastRun = now;
  const target = scriptTarget(next);
  if (!target) {
    task.lastResult = 0x80070002;
    auth.lastRun = { time: now, ok: false, protocol: "none", target: "" };
    return next;
  }
  const sam = task.user.includes("\\") ? task.user.slice(task.user.lastIndexOf("\\") + 1) : task.user;
  const logon = batchLogon(next, now, sam, auth.taskPassword);
  if (!logon.ok) {
    task.lastResult = (0x80070000 | logon.win32) >>> 0;
    auth.lastRun = { time: now, ok: false, protocol: "none", target };
    return next;
  }
  const copied = connect(next, now, sam, auth.taskPassword, target, true, false);
  task.lastResult = copied.ok ? 0 : 16;
  auth.lastRun = { time: now, ok: copied.ok, protocol: copied.ok ? copied.protocol : "none", target };
  return next;
}

// ---- Get-WinEvent and Get-ADUser as pipeline sources ----

const LEVEL = { "Audit Success": "Information", "Audit Failure": "Information", Information: "Information" } as const;
const first = (text: string) => (/^\s*([^\s|(]+)/.exec(text)?.[1] ?? "").toLowerCase();

export function isAuthSource(state: MachineState, statement: string) {
  if (!state.auth) return false;
  const head = statement.trim().split("|")[0].trim();
  const word = first(head);
  if (word === "get-aduser") return true;
  return word === "get-winevent" && /\bsecurity\b/i.test(head);
}

function startTime(text: string | undefined, nowMs: number) {
  if (!text) return null;
  const relative = /\(\s*get-date\s*\)\s*\.\s*add(hours|days|minutes)\(\s*(-?\d+(?:\.\d+)?)\s*\)/i.exec(text);
  if (relative) {
    const unit = relative[1].toLowerCase() === "days" ? 86400000 : relative[1].toLowerCase() === "hours" ? 3600000 : 60000;
    return nowMs + Number(relative[2]) * unit;
  }
  const parsed = Date.parse(text.replace(/^['"]|['"]$/g, ""));
  return Number.isNaN(parsed) ? null : parsed;
}

function hashtable(text: string) {
  const body = /-FilterHashtable\s+@\{([\s\S]*?)\}\s*(?:\||$)/i.exec(text)?.[1] ?? /-FilterHashtable\s+@\{([\s\S]*?)\}/i.exec(text)?.[1];
  const entries: Record<string, string> = {};
  if (!body) return entries;
  for (const part of body.split(/;|\n/)) {
    const at = part.indexOf("=");
    if (at > 0) entries[part.slice(0, at).trim().toLowerCase()] = part.slice(at + 1).trim();
  }
  return entries;
}

function winEventRows(state: MachineState, statement: string, now: string): AuthRows | string {
  const auth = state.auth!;
  const head = statement.trim().split("|")[0].trim();
  const filter = hashtable(head);
  const computerArg = /-ComputerName\s+("[^"]+"|'[^']+'|[^\s]+)/i.exec(head)?.[1]?.replace(/^['"]|['"]$/g, "");
  const computer = computerArg ? findHost(auth, computerArg) : { name: state.hostname, ip: state.adapters[0]?.ipv4 ?? "" };
  if (!computer) return `Get-WinEvent : The RPC server is unavailable.`;
  const ids = (filter.id ?? "").split(",").map((item) => Number(item.replace(/[^\d]/g, ""))).filter((item) => item > 0);
  const since = startTime(filter.starttime, Date.parse(now));
  const until = startTime(filter.endtime, Date.parse(now));
  const max = Number(/-MaxEvents\s+(\d+)/i.exec(head)?.[1] ?? 0);
  let events = auth.events.filter((event) => eq(event.computer, computer.name));
  if (ids.length > 0) events = events.filter((event) => ids.includes(event.id));
  if (since !== null) events = events.filter((event) => Date.parse(event.time) >= since);
  if (until !== null) events = events.filter((event) => Date.parse(event.time) <= until);
  events = [...events].reverse();
  if (max > 0) events = events.slice(0, max);
  if (events.length === 0) return "Get-WinEvent : No events were found that match the specified selection criteria.";
  const next = structuredClone(state);
  const seen = next.auth!.seen;
  if (eq(computer.name, DC) && events.some((event) => event.id === 4771 && /svc-backup/i.test(event.message))) seen.dcFailures = true;
  if (eq(computer.name, "HQ-FS01") && events.some((event) => event.id === 4624 && /svc-backup/i.test(event.message))) seen.fsLogons = true;
  return {
    type: "System.Diagnostics.Eventing.Reader.EventLogRecord",
    state: next,
    rows: events.map((event, index): PsObject => ({
      TimeCreated: event.time,
      Id: event.id,
      LevelDisplayName: LEVEL[event.level],
      Message: event.message,
      ProviderName: "Microsoft-Windows-Security-Auditing",
      LogName: "Security",
      MachineName: `${computer.name}.${auth.domain}`,
      RecordId: 100000 - index,
    })),
  };
}

const AD_PROPERTIES = ["LockedOut", "Enabled", "PasswordExpired", "PasswordLastSet", "MemberOf", "ServicePrincipalNames", "Description", "BadLogonCount"];

function adUserRows(state: MachineState, statement: string): AuthRows | string {
  const auth = state.auth!;
  const head = statement.trim().split("|")[0].trim();
  const words = tokenize(head).slice(1);
  let identity: string | undefined;
  let filter: string | undefined;
  let properties: string[] = [];
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (/^-identity$/i.test(word)) identity = words[++index];
    else if (/^-filter$/i.test(word)) filter = words[++index];
    else if (/^-properties$/i.test(word)) {
      properties = [];
      while (words[index + 1] !== undefined && !/^-/.test(words[index + 1])) properties.push(...words[++index].split(",").map((item) => item.trim()).filter(Boolean));
    } else if (/^-(server|searchbase|resultsetsize)$/i.test(word)) index += 1;
    else if (!/^-/.test(word) && identity === undefined) identity = word;
  }
  let users = auth.accounts.filter((account) => account.kind === "user");
  if (identity !== undefined) {
    const found = users.filter((account) => eq(account.sam, identity!.replace(/^.*\\/, "")) || eq(account.dn, identity!));
    if (found.length === 0) return `Get-ADUser : Cannot find an object with identity: '${identity}' under: '${rootDn(auth.domain)}'.`;
    users = found;
  } else if (filter !== undefined) {
    const match = /^\s*(samaccountname|name)\s+-(eq|like)\s+['"]?([^'"]+?)['"]?\s*$/i.exec(filter);
    if (filter.trim() !== "*" && !match) return `Get-ADUser : Error parsing query: '${filter}' Error Message: 'syntax error' at position: '1'.`;
    if (match) {
      const pattern = new RegExp(`^${match[3].replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`, "i");
      users = users.filter((account) => pattern.test(account.sam) || pattern.test(account.dn.replace(/^CN=([^,]+),.*$/, "$1")));
    }
  } else return "Get-ADUser : Cannot process command because of one or more missing mandatory parameters: Filter.";
  const wanted = properties.includes("*") ? AD_PROPERTIES : AD_PROPERTIES.filter((name) => properties.some((item) => eq(item, name)));
  const rows = users.map((account): PsObject => {
    const row: PsObject = { DistinguishedName: account.dn, Enabled: account.enabled, GivenName: null, Name: account.dn.replace(/^CN=([^,]+),.*$/, "$1"), ObjectClass: "user", SamAccountName: account.sam, UserPrincipalName: `${account.sam}@${auth.domain}` };
    const extra: PsObject = {
      LockedOut: account.lockedOut,
      PasswordExpired: account.passwordExpired,
      PasswordLastSet: account.passwordLastSet,
      MemberOf: account.memberOf,
      ServicePrincipalNames: account.spns.join(", "),
      Description: null,
      BadLogonCount: 0,
    };
    for (const name of wanted) if (!(name in row)) row[name] = extra[name];
    return row;
  });
  const next = structuredClone(state);
  if (users.some((account) => account.sam === "svc-backup") && wanted.some((name) => ["LockedOut", "PasswordExpired", "PasswordLastSet"].includes(name))) next.auth!.seen.account = true;
  return { type: "Microsoft.ActiveDirectory.Management.ADUser", rows, state: next };
}

export function authSource(state: MachineState, statement: string, now: string): AuthRows | string | null {
  if (!isAuthSource(state, statement)) return null;
  const word = first(statement.trim().split("|")[0]);
  return word === "get-aduser" ? adUserRows(state, statement) : winEventRows(state, statement, now);
}

// ---- formatting ----

function ticketTime(iso: string) {
  const date = new Date(iso);
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear()} ${date.getUTCHours()}:${String(date.getUTCMinutes()).padStart(2, "0")}:${String(date.getUTCSeconds()).padStart(2, "0")} (local)`;
}

function klist(state: MachineState, args: string[], now: string): string[] {
  const auth = state.auth!;
  const logon = "Current LogonId is 0:0x4b2c1";
  const sub = (args[0] ?? "").toLowerCase();
  if (sub === "purge") {
    auth.tickets = [];
    return [logon, "\tDeleting all tickets:", "\tTicket(s) purged!"];
  }
  if (sub !== "" && sub !== "tickets") return ["Usage: klist [tickets | purge]", "(Only klist and klist purge are available in this simulator.)"];
  const lines = [logon, "", `Cached Tickets: (${auth.tickets.length})`, ""];
  auth.tickets.forEach((ticket, index) => {
    const tgt = ticket.server.toLowerCase().startsWith("krbtgt/");
    const start = new Date(ticket.start).getTime();
    const end = new Date(start + (tgt ? 10 * 3600000 : 10 * 3600000)).toISOString();
    const renew = new Date(start + 7 * 86400000).toISOString();
    lines.push(
      `#${index}>\tClient: ${ticket.client} @ ${upper(auth.domain)}`,
      `\tServer: ${ticket.server.includes("@") ? ticket.server : `${ticket.server} @ ${upper(auth.domain)}`}`,
      "\tKerbTicket Encryption Type: AES-256-CTS-HMAC-SHA1-96",
      tgt ? "\tTicket Flags 0x40e10000 -> forwardable renewable initial pre_authent name_canonicalize" : "\tTicket Flags 0x40a50000 -> forwardable renewable pre_authent ok_as_delegate name_canonicalize",
      `\tStart Time: ${ticketTime(ticket.start)}`,
      `\tEnd Time:   ${ticketTime(end)}`,
      `\tRenew Time: ${ticketTime(renew)}`,
      "\tSession Key Type: AES-256-CTS-HMAC-SHA1-96",
      `\tCache Flags: ${tgt ? "0x1 -> PRIMARY" : "0"}`,
      `\tKdc Called: ${DC}.${auth.domain}`,
      "",
    );
  });
  void now;
  return lines;
}

// ---- setspn ----

function setspn(state: MachineState, args: string[]): AuthResult {
  const auth = state.auth!;
  const flags = args.filter((arg) => /^[-/][a-z]$/i.test(arg)).map((arg) => arg[1].toLowerCase());
  const rest = args.filter((arg) => !/^[-/][a-z]$/i.test(arg));
  const usage = ["Usage: setspn [modifiers switch] [accountname]", "  -L  list the SPNs registered to an account", "  -Q  query for an SPN", "  -S  add an SPN after checking for duplicates", "  -A  add an SPN without checking", "  -D  delete an SPN", "  -X  search for duplicate SPNs (add -F for the whole forest)"];
  const mode = (["l", "q", "s", "a", "d", "x"] as const).find((letter) => flags.includes(letter));
  if (!mode) return { state, lines: usage };
  const checking = `${flags.includes("f") ? "Checking forest" : "Checking domain"} ${rootDn(auth.domain)}`;
  const next = structuredClone(state);
  const authNext = next.auth!;

  if (mode === "x") {
    authNext.seen.spn = true;
    const groups = duplicateSpns(authNext);
    const lines = [checking, ""];
    for (const group of groups) {
      lines.push(group.spn);
      for (const owner of group.owners) lines.push(`        ${owner.dn}`);
      lines.push("");
    }
    lines.push(`found ${groups.length} groups of duplicate SPNs.`);
    return { state: next, lines };
  }
  if (mode === "l") {
    const account = findAccount(authNext, rest[0] ?? next.hostname);
    if (!account) return { state, lines: [`Cannot find account ${rest[0]}`] };
    authNext.seen.spn = true;
    return { state: next, lines: [`Registered ServicePrincipalNames for ${account.dn}:`, ...account.spns.map((spn) => `        ${spn}`)] };
  }
  if (mode === "q") {
    authNext.seen.spn = true;
    const wanted = rest[0];
    if (!wanted) return { state, lines: usage };
    const owners = authNext.accounts.filter((account) => account.spns.some((spn) => eq(spn, wanted)));
    if (owners.length === 0) return { state, lines: [checking, "", "No such SPN found."] };
    const lines = [checking];
    for (const owner of owners) lines.push(owner.dn, `        ${wanted}`, "");
    lines.push("Existing SPN found!");
    return { state: next, lines };
  }
  const spn = rest[0];
  if (!spn || !spn.includes("/")) return { state, lines: usage };
  const account = findAccount(authNext, rest[1] ?? next.hostname);
  if (!account) return { state, lines: [`Cannot find account ${rest[1] ?? next.hostname}`] };
  const holders = authNext.accounts.filter((item) => item.spns.some((value) => eq(value, spn)));
  if (mode === "d") {
    const mine = account.spns.findIndex((value) => eq(value, spn));
    const lines = [`Unregistering ServicePrincipalNames for ${account.dn}`, `        ${spn}`];
    if (mine < 0) return { state, lines: [...lines, "SPN not found on this account."] };
    account.spns.splice(mine, 1);
    return { state: next, lines: [...lines, "Updated object"] };
  }
  if (mode === "s" && holders.length > 0) {
    const lines = [checking];
    for (const holder of holders) lines.push(holder.dn, `        ${spn}`);
    lines.push("", "Duplicate SPN found, aborting operation!");
    return { state, lines };
  }
  const lines = [...(mode === "s" ? [checking, ""] : []), `Registering ServicePrincipalNames for ${account.dn}`, `        ${spn}`];
  if (account.spns.some((value) => eq(value, spn))) return { state, lines: [...lines, "Updated object"] };
  account.spns.push(spn);
  return { state: next, lines: [...lines, "Updated object"] };
}

// ---- the rest of the commands ----

function table(rows: string[][], widths: number[]) {
  return rows.map((row) => row.map((cell, index) => (index === row.length - 1 ? cell : padRight(cell, widths[index]))).join("").trimEnd());
}

function uncOf(text: string) {
  const match = /^\\\\([^\\\s]+)(?:\\([^\\\s]+))?/.exec(text.trim());
  return match ? { host: match[1], share: match[2] ?? "" } : null;
}

function listShare(state: MachineState, now: string, unc: { host: string; share: string }, shell: "ps" | "cmd"): AuthResult {
  const next = structuredClone(state);
  const auth = next.auth!;
  const path = `\\\\${unc.host}\\${unc.share}`;
  const user = next.currentUser;
  const account = auth.accounts.find((item) => eq(item.sam, user) && item.kind === "user");
  const outcome = connect(next, now, user, account?.password ?? "", unc.host, hasTgt(auth, user), true);
  if (!outcome.ok) {
    return { state: next, lines: shell === "ps" ? [`Get-ChildItem : Cannot find path '${path}' because it does not exist.`] : [outcome.win32 === 53 ? "The network path was not found." : `Logon failure: ${outcome.message}`] };
  }
  if (!eq(unc.share, "Backups")) return { state: next, lines: shell === "ps" ? [`Get-ChildItem : Cannot find path '${path}' because it does not exist.`] : ["The network name cannot be found."] };
  const stamp = new Date(now);
  const day = `${stamp.getUTCMonth() + 1}/${stamp.getUTCDate()}/${stamp.getUTCFullYear()}`;
  const names = ["HQ-BK01", "HQ-DC01"];
  if (shell === "ps") {
    return { state: next, lines: ["", `    Directory: ${path}`, "", ...table([["Mode", "LastWriteTime", "Length", "Name"], ["----", "-------------", "------", "----"], ...names.map((name) => ["d-----", `${day} 2:00 AM`, "", name])], [14, 24, 8]), ""] };
  }
  return { state: next, lines: [` Volume in drive \\\\${unc.host}\\${unc.share} is ${unc.share}`, "", ` Directory of ${path}`, "", ...names.map((name) => `${day}  02:00 AM    <DIR>          ${name}`), "               0 File(s)              0 bytes", `               ${names.length} Dir(s)`] };
}

function netUse(state: MachineState, now: string, args: string[]): AuthResult | null {
  const unc = args[0] ? uncOf(args[0]) : null;
  if (!unc) return args.length === 0 ? { state, lines: ["New connections will not be remembered.", "", "There are no entries in the list."] } : null;
  if (args.some((arg) => /^\/(d|delete)$/i.test(arg))) return { state, lines: [`${args[0]} was deleted successfully.`] };
  const next = structuredClone(state);
  const userArg = args.find((arg) => /^\/user:/i.test(arg));
  const sam = userArg ? userArg.slice(6).replace(/^.*\\/, "").replace(/@.*$/, "") : next.currentUser;
  const given = args.slice(1).find((arg) => !arg.startsWith("/"));
  const stored = next.auth!.accounts.find((item) => eq(item.sam, sam) && item.kind === "user");
  const password = userArg ? (given ?? "") : (stored?.password ?? "");
  const outcome = connect(next, now, sam, password, unc.host, !userArg && hasTgt(next.auth!, sam), !userArg);
  if (!outcome.ok) return { state: next, lines: [`System error ${outcome.win32} has occurred.`, "", outcome.message] };
  return { state: next, lines: ["The command completed successfully.", ""] };
}

function w32tm(state: MachineState, args: string[], now: string): AuthResult {
  const auth = state.auth!;
  const flag = (name: string) => args.find((arg) => arg.toLowerCase().startsWith(`/${name}`));
  const next = structuredClone(state);
  if (flag("resync")) {
    next.auth!.seen.clock = true;
    next.auth!.clockOffset = 0;
    return { state: next, lines: ["Sending resync command to local computer", "The command completed successfully."] };
  }
  if (flag("stripchart")) {
    const computer = flag("computer")?.split(":")[1];
    const host = computer ? findHost(auth, computer) : undefined;
    if (!host) return { state, lines: [`Tracking ${computer ?? ""} [unknown].`, "error: 0x80072AF9 (host not found)"] };
    next.auth!.seen.clock = true;
    const samples = Math.max(1, Math.min(Number(flag("samples")?.split(":")[1]) || 3, 10));
    const offset = auth.clockOffset;
    const sign = offset < 0 ? "-" : "+";
    const value = Math.abs(offset === 0 ? 0.0021 : offset).toFixed(7);
    const [whole, fraction] = value.split(".");
    const text = `${sign}${whole.padStart(2, "0")}.${fraction}s`;
    const lines = [`Tracking ${host.name}.${auth.domain} [${host.ip}:123].`, `The current time is ${new Date(now).toLocaleString("en-US", { timeZone: "UTC" })}.`];
    for (let index = 0; index < samples; index += 1) lines.push(`${new Date(Date.parse(now) + index * 2000).toISOString().slice(11, 19)}, ${text}`);
    return { state: next, lines };
  }
  if (flag("monitor") || flag("query")) {
    next.auth!.seen.clock = true;
    const lines = [`${DC}.${auth.domain}[10.10.20.10:123]:`, "    ICMP: 1ms delay", `    NTP: ${auth.clockOffset >= 0 ? "+" : "-"}${Math.abs(auth.clockOffset === 0 ? 0.0021 : auth.clockOffset).toFixed(7).padStart(10, "0")}s offset from ${state.hostname}.${auth.domain}`];
    return { state: next, lines };
  }
  return { state, lines: ["w32tm /stripchart /computer:<target> [/samples:<count>] [/dataonly]", "w32tm /resync", "w32tm /monitor"] };
}

function nltest(state: MachineState, args: string[]): AuthResult {
  const auth = state.auth!;
  const option = args.find((arg) => arg.startsWith("/")) ?? "";
  const [name, value] = option.slice(1).split(":");
  const domain = value || auth.domain;
  if (!eq(domain.replace(/\..*$/, ""), auth.domain.replace(/\..*$/, "")) && !eq(domain, netbios(auth.domain))) return { state, lines: ["Getting DC name failed: Status = 1355 0x54b ERROR_NO_SUCH_DOMAIN", "The command failed"] };
  const dc = `\\\\${DC}.${auth.domain}`;
  if (/^dsgetdc$/i.test(name)) {
    return { state, lines: [`           DC: ${dc}`, "      Address: \\\\10.10.20.10", "     Dom Guid: 7c1a6e0f-3b52-4d1c-9a0e-5b6f2d1c8a34", `     Dom Name: ${auth.domain}`, `  Forest Name: ${auth.domain}`, " Dc Site Name: HQ", "Our Site Name: HQ", "        Flags: PDC GC DS LDAP KDC TIMESERV GTIMESERV WRITABLE DNS_DC DNS_DOMAIN DNS_FOREST CLOSE_SITE FULL_SECRET WS DS_8 DS_9 DS_10", "The command completed successfully"] };
  }
  if (/^sc_verify$/i.test(name)) {
    return { state, lines: ["Flags: b0 HAS_IP  HAS_TIMESERV", `Trusted DC Name ${dc}`, "Trusted DC Connection Status Status = 0 0x0 NERR_Success", "Trust Verification Status = 0 0x0 NERR_Success", "The command completed successfully"] };
  }
  if (/^sc_query$/i.test(name)) {
    return { state, lines: ["Flags: 30 HAS_IP  HAS_TIMESERV", `Trusted DC Name ${dc}`, "Trusted DC Connection Status Status = 0 0x0 NERR_Success", "The command completed successfully"] };
  }
  return { state, lines: ["Usage: nltest [/OPTIONS]", "  /DSGETDC:<domain> - find a domain controller", "  /SC_QUERY:<domain> - query the secure channel", "  /SC_VERIFY:<domain> - verify the secure channel"] };
}

function changeTask(state: MachineState, user: string | undefined, password: string | undefined): MachineState {
  const next = structuredClone(state);
  const task = next.tasks?.find((item) => eq(item.name, TASK_NAME));
  if (!task) return state;
  if (user) {
    task.user = user.includes("\\") || user.includes("@") ? user : `${netbios(next.auth!.domain)}\\${user}`;
    task.logon = "Password";
  }
  if (password !== undefined) next.auth!.taskPassword = password;
  return next;
}

function isNightly(name: string | undefined) {
  return Boolean(name) && eq(name!.replace(/^\\/, ""), TASK_NAME);
}

function schtasks(state: MachineState, args: string[], now: string): AuthResult | null {
  const verb = (args[0] ?? "").replace(/^[/-]/, "").toLowerCase();
  if (verb !== "run" && verb !== "change") return null;
  const option = (key: string) => {
    const at = args.findIndex((arg, index) => index > 0 && arg.toLowerCase() === `/${key}`);
    return at > 0 ? args[at + 1] : undefined;
  };
  const name = option("tn");
  if (!isNightly(name)) return null;
  if (verb === "run") return { state: runNightlyBackup(state, now), lines: [`SUCCESS: Attempted to run the scheduled task "${name}".`] };
  const user = option("ru");
  const password = option("rp");
  if (user === undefined && password === undefined) return { state, lines: ["ERROR: Invalid syntax. Specify at least one option to change.", "", 'Type "SCHTASKS /CHANGE /?" for usage.'] };
  if (password !== undefined && user === undefined && !state.tasks?.find((item) => eq(item.name, TASK_NAME))?.user) return { state, lines: ["ERROR: Invalid syntax. /RP requires /RU.", ""] };
  return { state: changeTask(state, user, password), lines: [`SUCCESS: The parameters of scheduled task "${name}" have been changed.`] };
}

function psValue(text: string | undefined) {
  return text?.replace(/^['"]|['"]$/g, "");
}

function psTaskCmdlet(state: MachineState, statement: string, now: string): AuthResult | null {
  const head = statement.trim();
  const word = first(head);
  if (word !== "start-scheduledtask" && word !== "set-scheduledtask") return null;
  const tokens = tokenize(head).slice(1);
  const value = (key: string, positional?: number) => {
    const at = tokens.findIndex((token) => token.toLowerCase() === `-${key}`);
    if (at >= 0) return tokens[at + 1];
    return positional === undefined ? undefined : tokens.filter((token, index) => !token.startsWith("-") && !/^-/.test(tokens[index - 1] ?? ""))[positional];
  };
  const name = psValue(value("taskname", 0));
  if (!isNightly(name)) return null;
  if (word === "start-scheduledtask") return { state: runNightlyBackup(state, now), lines: [] };
  const user = psValue(value("user"));
  const password = psValue(value("password"));
  if (user === undefined && password === undefined) return { state, lines: ["Set-ScheduledTask : Specify -User and -Password to change the account the task runs as."] };
  if (password !== undefined && user === undefined) return { state, lines: ["Set-ScheduledTask : The -Password parameter needs -User in this simulator."] };
  const changed = changeTask(state, user, password);
  return { state: changed, lines: ["", "TaskPath                                       TaskName                          State", "--------                                       --------                          -----", `${padRight("\\", 47)}${padRight(TASK_NAME, 34)}Ready`, ""] };
}

function adCmdlet(state: MachineState, statement: string, now: string): AuthResult | null {
  const word = first(statement);
  if (!["set-adaccountpassword", "unlock-adaccount", "enable-adaccount"].includes(word)) return null;
  const label = { "set-adaccountpassword": "Set-ADAccountPassword", "unlock-adaccount": "Unlock-ADAccount", "enable-adaccount": "Enable-ADAccount" }[word]!;
  const tokens = tokenize(statement).slice(1);
  const at = tokens.findIndex((token) => /^-identity$/i.test(token));
  const identity = at >= 0 ? tokens[at + 1] : tokens.find((token) => !token.startsWith("-"));
  if (!identity) return { state, lines: [`${label} : Cannot process command because of one or more missing mandatory parameters: Identity.`] };
  const found = findAccount(state.auth!, identity);
  if (!found || found.kind !== "user") return { state, lines: [`${label} : Cannot find an object with identity: '${identity}' under: '${rootDn(state.auth!.domain)}'.`] };
  const next = structuredClone(state);
  const account = findAccount(next.auth!, identity)!;
  if (word === "unlock-adaccount") account.lockedOut = false;
  else if (word === "enable-adaccount") account.enabled = true;
  else {
    if (!/-reset\b/i.test(statement)) return { state, lines: [`${label} : Use -Reset with -NewPassword to set a new password in this simulator.`] };
    const plain = /convertto-securestring\s+(?:-string\s+)?["']([^"']+)["']/i.exec(statement)?.[1];
    if (!plain) return { state, lines: [`${label} : Cannot process command because of one or more missing mandatory parameters: NewPassword.`] };
    if (!strongPassword(plain)) return { state, lines: [`${label} : The password does not meet the length, complexity, or history requirement of the domain.`] };
    account.password = plain;
    account.passwordLastSet = now;
    account.passwordExpired = false;
  }
  return { state: next, lines: [] };
}

function resolveDns(state: MachineState, statement: string): AuthResult | null {
  if (first(statement) !== "resolve-dnsname") return null;
  const tokens = tokenize(statement).slice(1);
  const at = tokens.findIndex((token) => /^-name$/i.test(token));
  const name = at >= 0 ? tokens[at + 1] : tokens.find((token) => !token.startsWith("-"));
  if (!name) return { state, lines: ["Resolve-DnsName : Cannot process command because of one or more missing mandatory parameters: Name."] };
  const auth = state.auth!;
  const host = findHost(auth, name);
  if (!host || (name.includes(".") && !eq(name, `${host.name}.${auth.domain}`) && !isIpv4(name))) return { state, lines: [`Resolve-DnsName : ${name} : DNS name does not exist`] };
  const full = `${host.name}.${auth.domain}`;
  return { state, lines: ["", "Name                                           Type   TTL   Section    IPAddress", "----                                           ----   ---   -------    ---------", `${padRight(full, 47)}${padRight("A", 7)}${padRight("1200", 6)}${padRight("Answer", 11)}${host.ip}`, ""] };
}

const DIR_WORDS = new Set(["dir", "ls", "gci", "get-childitem"]);

// Everything this module answers by itself. Get-WinEvent and Get-ADUser are pipeline sources (see authSource).
export function authStatement(state: MachineState, statement: string, now: string, shell: "ps" | "cmd"): AuthResult | null {
  if (!state.auth) return null;
  const tokens = tokenize(statement.trim());
  const word = (tokens[0] ?? "").toLowerCase().replace(/\.exe$/, "");
  const args = tokens.slice(1);
  if (word === "setspn") return setspn(state, args);
  if (word === "klist") return klistResult(state, args, now);
  if (word === "nltest") return nltest(state, args);
  if (word === "w32tm") return w32tm(state, args, now);
  if (word === "schtasks") return schtasks(state, args, now);
  if (word === "net" && (args[0] ?? "").toLowerCase() === "use") return netUse(state, now, args.slice(1));
  if (DIR_WORDS.has(word) && args[0] && uncOf(args[0])) return listShare(state, now, uncOf(args[0])!, shell);
  if (shell !== "ps") return null;
  if (word === "test-computersecurechannel") return { state, lines: /-verbose/i.test(statement) ? [`VERBOSE: The secure channel between the local computer and the domain ${state.auth.domain} is in good condition.`, "True"] : ["True"] };
  return psTaskCmdlet(state, statement, now) ?? adCmdlet(state, statement, now) ?? resolveDns(state, statement);
}

function klistResult(state: MachineState, args: string[], now: string): AuthResult {
  const next = structuredClone(state);
  const lines = klist(next, args, now);
  return { state: next, lines };
}

// What the project's checks read.
export function eventsOf(state: MachineState, computer: string, id?: number) {
  return (state.auth?.events ?? []).filter((event) => eq(event.computer, computer) && (id === undefined || event.id === id));
}
