import { applyFs, lookup, normalizePath } from "./fs";
import { tokenize } from "./parse";
import type { Action, AuditRule, AuditSetting, AuditState, MachineState, SecurityEvent } from "./types";

// Security auditing: auditpol (the advanced audit policy), audit rules on folders (Get-Acl -Audit, FileSystemAuditRule,
// Set-Acl), the Security log (Get-WinEvent, wevtutil) and the events a file change writes. Only machines with
// state.audit use it. There is no Event Viewer view of this log and no Group Policy audit settings: the learner works
// from PowerShell and cmd. Event times are shown in UTC.

export type AuditResult = { state: MachineState; lines: string[] };

export const AUDIT_FILE_SERVER_USER = "Administrator";
const OK = "The command was successfully executed.";
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const pad2 = (value: number) => String(value).padStart(2, "0");
const trimSlash = (path: string) => (/^[a-z]:\\$/i.test(path) ? path : path.replace(/\\+$/, ""));

// The advanced audit policy subcategories, by category, as auditpol lists them.
export const AUDIT_CATEGORIES: [string, string[]][] = [
  ["System", ["Security System Extension", "System Integrity", "IPsec Driver", "Other System Events", "Security State Change"]],
  ["Logon/Logoff", ["Logon", "Logoff", "Account Lockout", "IPsec Main Mode", "IPsec Quick Mode", "IPsec Extended Mode", "Special Logon", "Other Logon/Logoff Events", "Network Policy Server", "User / Device Claims", "Group Membership"]],
  ["Object Access", ["File System", "Registry", "Kernel Object", "SAM", "Certification Services", "Application Generated", "Handle Manipulation", "File Share", "Filtering Platform Packet Drop", "Filtering Platform Connection", "Other Object Access Events", "Detailed File Share", "Removable Storage", "Central Policy Staging"]],
  ["Privilege Use", ["Sensitive Privilege Use", "Non Sensitive Privilege Use", "Other Privilege Use Events"]],
  ["Detailed Tracking", ["Process Creation", "Process Termination", "DPAPI Activity", "RPC Events", "Plug and Play Events", "Token Right Adjusted Events"]],
  ["Policy Change", ["Audit Policy Change", "Authentication Policy Change", "Authorization Policy Change", "MPSSVC Rule-Level Policy Change", "Filtering Platform Policy Change", "Other Policy Change Events"]],
  ["Account Management", ["User Account Management", "Computer Account Management", "Security Group Management", "Distribution Group Management", "Application Group Management", "Other Account Management Events"]],
  ["DS Access", ["Directory Service Access", "Directory Service Changes", "Directory Service Replication", "Detailed Directory Service Replication"]],
  ["Account Logon", ["Kerberos Service Ticket Operations", "Other Account Logon Events", "Kerberos Authentication Service", "Credential Validation"]],
];
const SUBCATEGORIES = AUDIT_CATEGORIES.flatMap(([, list]) => list);
const canonicalSub = (name: string) => SUBCATEGORIES.find((item) => eq(item, name)) ?? null;

export function defaultAuditPolicy(): Record<string, AuditSetting> {
  const policy: Record<string, AuditSetting> = {};
  for (const name of SUBCATEGORIES) policy[name] = { success: false, failure: false };
  for (const name of ["Logon", "Logoff", "Special Logon", "User Account Management", "Security Group Management", "Audit Policy Change", "Security State Change", "Security System Extension", "System Integrity", "Credential Validation", "Process Creation"]) {
    if (name === "Process Creation") continue;
    policy[name] = { success: true, failure: false };
  }
  policy.Logon.failure = true;
  policy["Credential Validation"].failure = true;
  return policy;
}

function settingText(setting: AuditSetting | undefined) {
  if (!setting || (!setting.success && !setting.failure)) return "No Auditing";
  if (setting.success && setting.failure) return "Success and Failure";
  return setting.success ? "Success" : "Failure";
}

// ---------------------------------------------------------------- events

const stampOf = (iso: string) => {
  const date = new Date(iso);
  const hours = date.getUTCHours();
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear()} ${hours % 12 === 0 ? 12 : hours % 12}:${pad2(date.getUTCMinutes())}:${pad2(date.getUTCSeconds())} ${hours < 12 ? "AM" : "PM"}`;
};

const HEAD: Record<number, string> = {
  4624: "An account was successfully logged on.",
  4625: "An account failed to log on.",
  4634: "An account was logged off.",
  4660: "An object was deleted.",
  4663: "An attempt was made to access an object.",
  4672: "Special privileges assigned to new logon.",
  4719: "System audit policy was changed.",
  1102: "The audit log was cleared.",
};

export function eventMessage(event: SecurityEvent): string {
  const f = event.fields;
  const get = (key: string) => f[key] ?? "-";
  const subject = (account: string, logon: string, domain = get("Domain")) => `Subject:\n\tSecurity ID:\t\t${domain}\\${account}\n\tAccount Name:\t\t${account}\n\tAccount Domain:\t\t${domain}\n\tLogon ID:\t\t${logon}`;
  const head = HEAD[event.id] ?? "An event was recorded.";
  switch (event.id) {
    case 4624:
      return `${head}\n\n${subject("FS01$", "0x3E7", "WORKGROUP")}\n\nLogon Information:\n\tLogon Type:\t\t${get("LogonType")}\n\nNew Logon:\n\tSecurity ID:\t\t${get("Domain")}\\${get("Account")}\n\tAccount Name:\t\t${get("Account")}\n\tAccount Domain:\t\t${get("Domain")}\n\tLogon ID:\t\t${get("LogonId")}\n\nNetwork Information:\n\tWorkstation Name:\t${get("Workstation")}\n\tSource Network Address:\t${get("Address")}\n\tSource Port:\t\t${get("Port")}`;
    case 4625:
      return `${head}\n\n${subject("FS01$", "0x3E7", "WORKGROUP")}\n\nLogon Type:\t\t\t${get("LogonType")}\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\t${get("Account")}\n\tAccount Domain:\t\t${get("Domain")}\n\nFailure Information:\n\tFailure Reason:\t\tUnknown user name or bad password.\n\tStatus:\t\t\t0xC000006D\n\tSub Status:\t\t0xC000006A\n\nNetwork Information:\n\tWorkstation Name:\t${get("Workstation")}\n\tSource Network Address:\t${get("Address")}`;
    case 4634:
      return `${head}\n\nSubject:\n\tAccount Name:\t\t${get("Account")}\n\tAccount Domain:\t\t${get("Domain")}\n\tLogon ID:\t\t${get("LogonId")}\n\nLogon Type:\t\t\t${get("LogonType")}`;
    case 4672:
      return `${head}\n\n${subject(get("Account"), get("LogonId"))}\n\nPrivileges:\t\tSeSecurityPrivilege\n\t\t\tSeBackupPrivilege\n\t\t\tSeRestorePrivilege`;
    case 4663:
      return `${head}\n\n${subject(get("Account"), get("LogonId"))}\n\nObject:\n\tObject Server:\t\tSecurity\n\tObject Type:\t\tFile\n\tObject Name:\t\t${get("ObjectName")}\n\tHandle ID:\t\t${get("Handle")}\n\nProcess Information:\n\tProcess ID:\t\t0x4\n\tProcess Name:\t\t\n\nAccess Request Information:\n\tAccesses:\t\t${get("Accesses")}\n\tAccess Mask:\t\t${get("Mask")}`;
    case 4660:
      return `${head}\n\n${subject(get("Account"), get("LogonId"))}\n\nObject:\n\tObject Server:\t\tSecurity\n\tHandle ID:\t\t${get("Handle")}\n\nProcess Information:\n\tProcess ID:\t\t0x4\n\tProcess Name:\t\t`;
    case 4719:
      return `${head}\n\n${subject(get("Account"), get("LogonId"))}\n\nAudit Policy Change:\n\tCategory:\t\t${get("Category")}\n\tSubcategory:\t\t${get("Subcategory")}\n\tChanges:\t\t${get("Changes")}`;
    case 1102:
      return `${head}\n\nSubject:\n\tSecurity ID:\t\t${get("Domain")}\\${get("Account")}\n\tAccount Name:\t\t${get("Account")}\n\tDomain Name:\t\t${get("Domain")}\n\tLogon ID:\t\t${get("LogonId")}`;
    default:
      return head;
  }
}

function eventRow(event: SecurityEvent, record: number, host: string) {
  const message = eventMessage(event);
  return {
    TimeCreated: stampOf(event.time),
    Id: event.id,
    ProviderName: event.id === 1102 ? "Microsoft-Windows-Eventlog" : "Microsoft-Windows-Security-Auditing",
    LevelDisplayName: event.id === 4625 ? "Information" : "Information",
    LogName: "Security",
    MachineName: `${host}.local`,
    RecordId: record,
    Message: message,
  } as Record<string, string | number>;
}

export const sortedEvents = (audit: AuditState) => audit.events.map((event, index) => ({ event, index })).sort((a, b) => Date.parse(b.event.time) - Date.parse(a.event.time) || b.index - a.index).map((item) => item.event);

// ---------------------------------------------------------------- audit rules

const RIGHT_ALIASES: Record<string, string[]> = {
  write: ["write", "writedata", "createfiles", "appenddata", "modify", "fullcontrol"],
  delete: ["delete", "modify", "fullcontrol", "deletesubdirectoriesandfiles"],
};
const covers = (rule: AuditRule, kind: "write" | "delete") => rule.rights.some((right) => RIGHT_ALIASES[kind].includes(right.toLowerCase()));
const everyone = (principal: string) => /^(everyone|authenticated users|builtin\\users|users|domain users)$/i.test(principal.trim());

// Every audit rule that applies to a path: rules on the folder itself, and inheritable rules on parent folders.
export function effectiveRules(audit: AuditState, path: string) {
  const full = trimSlash(path).toLowerCase();
  const rules: AuditRule[] = [];
  for (const entry of audit.sacl) {
    const base = trimSlash(entry.path).toLowerCase();
    if (full === base) rules.push(...entry.rules);
    else if (full.startsWith(`${base}\\`) || /^[a-z]:\\$/i.test(base) && full.startsWith(base)) {
      rules.push(...entry.rules.filter((rule) => rule.inheritance.some((flag) => /^(containerinherit|objectinherit)$/i.test(flag))));
    }
  }
  return rules;
}

export function recordsAccess(audit: AuditState, path: string, kind: "write" | "delete", type: "Success" | "Failure") {
  return effectiveRules(audit, path).some((rule) => rule.type === type && everyone(rule.principal) && covers(rule, kind));
}

// What the learner's own change to a file writes to the Security log. Machines with state.audit call this after every
// file system action: an event exists only when the File System subcategory and an audit rule both ask for it.
export function auditFsHook(state: MachineState, action: Action, now: string): MachineState {
  const audit = state.audit;
  if (!audit || !action.type.startsWith("fs.")) return state;
  if (!audit.policy["File System"]?.success) return state;
  const cwd = (action as { cwd?: string }).cwd ?? "C:\\";
  const touched: { path: string; kind: "write" | "delete" }[] = [];
  const at = (value: string | undefined) => (value ? normalizePath(value, cwd) : null);
  if (action.type === "fs.write" || action.type === "fs.create") touched.push({ path: at(action.path)!, kind: "write" });
  else if (action.type === "fs.remove" || action.type === "fs.recycle") touched.push({ path: at(action.path)!, kind: "delete" });
  else if (action.type === "fs.rename") touched.push({ path: at(action.path)!, kind: "delete" });
  else if (action.type === "fs.copy") touched.push({ path: at(action.to)!, kind: "write" });
  else if (action.type === "fs.move") touched.push({ path: at(action.from)!, kind: "delete" }, { path: at(action.to)!, kind: "write" });
  const added: SecurityEvent[] = [];
  const account = state.currentUser.split("\\").pop() || AUDIT_FILE_SERVER_USER;
  for (const item of touched) {
    if (!recordsAccess(audit, item.path, item.kind, "Success")) continue;
    const handle = `0x${(0x2c0 + audit.events.length + added.length * 4).toString(16)}`;
    const base = { Account: account, Domain: state.hostname, LogonId: "0x7E5C01", ObjectName: item.path, Handle: handle };
    added.push({ id: 4663, time: now, live: true, fields: { ...base, Accesses: item.kind === "delete" ? "DELETE" : "WriteData (or AddFile)", Mask: item.kind === "delete" ? "0x10000" : "0x2" } });
    if (item.kind === "delete") added.push({ id: 4660, time: now, live: true, fields: base });
  }
  if (added.length === 0) return state;
  return { ...state, audit: { ...audit, events: [...audit.events, ...added] } };
}

// ---------------------------------------------------------------- auditpol

function auditpol(state: MachineState, statement: string, now: string): AuditResult {
  const audit = state.audit!;
  const text = statement.replace(/^\s*auditpol(\.exe)?\s*/i, "");
  const verb = (/^\/(\w+)/.exec(text)?.[1] ?? "").toLowerCase();
  const sub = /\/subcategory:\s*("([^"]*)"|'([^']*)'|[^\s]+)/i.exec(text);
  const subName = sub ? (sub[2] ?? sub[3] ?? sub[1]) : null;
  const category = /\/category:\s*("([^"]*)"|[^\s]+)/i.exec(text);
  const categoryName = category ? (category[2] ?? category[1]) : null;
  const invalid = ["Error 0x00000057 occurred:", "The parameter is incorrect."];
  if (verb === "get") {
    const rows = (categories: [string, string[]][]) => {
      const out = ["System audit policy", "Category/Subcategory                      Setting"];
      for (const [name, list] of categories) {
        out.push(name);
        for (const item of list) out.push(`  ${item.padEnd(38)}${settingText(audit.policy[item])}`);
      }
      return out;
    };
    if (subName) {
      const names = subName.split(",").map((item) => canonicalSub(item.trim().replace(/^"|"$/g, "")));
      if (names.some((item) => !item)) return { state, lines: invalid };
      const wanted = names as string[];
      const picked = AUDIT_CATEGORIES.map(([name, list]) => [name, list.filter((item) => wanted.includes(item))] as [string, string[]]).filter(([, list]) => list.length);
      return { state, lines: rows(picked) };
    }
    if (categoryName) {
      if (categoryName === "*") return { state, lines: rows(AUDIT_CATEGORIES) };
      const found = AUDIT_CATEGORIES.filter(([name]) => eq(name, categoryName.replace(/^"|"$/g, "")));
      if (found.length === 0) return { state, lines: invalid };
      return { state, lines: rows(found) };
    }
    return { state, lines: invalid };
  }
  if (verb === "set") {
    if (!subName) return { state, lines: invalid };
    const name = canonicalSub(subName.replace(/^"|"$/g, ""));
    if (!name) return { state, lines: invalid };
    const flag = (key: string) => {
      const match = new RegExp(`/${key}:\\s*(enable|disable)`, "i").exec(text);
      return match ? eq(match[1], "enable") : null;
    };
    const success = flag("success");
    const failure = flag("failure");
    if (success === null && failure === null) return { state, lines: invalid };
    const current = audit.policy[name] ?? { success: false, failure: false };
    const next = { success: success ?? current.success, failure: failure ?? current.failure };
    const category = AUDIT_CATEGORIES.find(([, list]) => list.includes(name))![0];
    const event: SecurityEvent = {
      id: 4719,
      time: now,
      live: true,
      fields: { Account: state.currentUser.split("\\").pop() || AUDIT_FILE_SERVER_USER, Domain: state.hostname, LogonId: "0x7E5C01", Category: category, Subcategory: name, Changes: `${settingText(current)} -> ${settingText(next)}` },
    };
    return { state: { ...state, audit: { ...audit, policy: { ...audit.policy, [name]: next }, events: [...audit.events, event] } }, lines: [OK] };
  }
  if (verb === "backup") {
    const file = /\/file:\s*("([^"]*)"|[^\s]+)/i.exec(text);
    const path = file ? (file[2] ?? file[1]) : "";
    if (!path) return { state, lines: invalid };
    const rows = SUBCATEGORIES.map((item) => `${state.hostname},System,${item},${settingText(audit.policy[item])}`);
    const written = writeFile(state, path, ["Machine Name,Policy Target,Subcategory,Setting", ...rows].join("\r\n"), now);
    return { state: written.state, lines: written.error ? [written.error] : [OK] };
  }
  if (verb === "list" || verb === "?") return { state, lines: ["Usage: AuditPol command [<sub-command><options>]", "", "Commands (only one command permitted per execution)", "  /?               Help (context-sensitive)", "  /get             Displays the current audit policy.", "  /set             Sets the audit policy.", "  /backup          Saves the audit policy to a file."] };
  return { state, lines: invalid };
}

function writeFile(state: MachineState, path: string, content: string, now: string) {
  const full = normalizePath(path, "C:\\");
  const dir = full.slice(0, full.lastIndexOf("\\"));
  if (dir.length > 2 && !lookup(state.fs, dir).node) return { state, error: "The system cannot find the path specified." };
  const result = applyFs(state, { type: "fs.write", path: full, cwd: "C:\\", content }, now);
  return { state: result.state, error: result.error ? "Access is denied." : null };
}

// ---------------------------------------------------------------- wevtutil

function wevtutil(state: MachineState, statement: string, now: string): AuditResult | null {
  const audit = state.audit!;
  const words = tokenize(statement).slice(1);
  const verb = (words[0] ?? "").toLowerCase();
  const log = words[1] ?? "";
  if (!["gl", "get-log", "sl", "set-log", "epl", "export-log", "cl", "clear-log", "qe", "query-events"].includes(verb) || !eq(log, "Security")) return null;
  if (verb === "gl" || verb === "get-log") {
    return { state, lines: ["name: Security", "enabled: true", "type: Admin", "owningPublisher: ", "isolation: Custom", "channelAccess: O:BAG:SYD:(A;;0xf0005;;;SY)(A;;0x5;;;BA)(A;;0x1;;;S-1-5-32-573)", "logging:", "  logFileName: %SystemRoot%\\System32\\Winevt\\Logs\\Security.evtx", "  retention: false", "  autoBackup: false", `  maxSize: ${audit.logMaxBytes}`, "publishing:", "  fileMax: 1"] };
  }
  if (verb === "sl" || verb === "set-log") {
    const size = /\/(?:ms|maxsize):\s*(\d+)/i.exec(statement);
    if (!size) return { state, lines: ["The parameter is incorrect."] };
    const bytes = Number(size[1]);
    if (bytes < 1048576) return { state, lines: ["The specified log size is not valid. The minimum is 1048576 bytes (1 MB)."] };
    return { state: { ...state, audit: { ...audit, logMaxBytes: bytes } }, lines: [] };
  }
  if (verb === "epl" || verb === "export-log") {
    const target = words.slice(2).find((item) => !item.startsWith("/"));
    if (!target) return { state, lines: ["The parameter is incorrect."] };
    const full = normalizePath(target, "C:\\");
    const written = writeFile(state, full, `HackLynx simulation: exported Security log, ${audit.events.length} events${audit.cleared ? " (the log had been cleared)" : ""}`, now);
    if (written.error) return { state, lines: [`Failed to export log Security. ${written.error}`] };
    const next = written.state;
    return { state: { ...next, audit: { ...next.audit!, exports: [...next.audit!.exports, full] } }, lines: [] };
  }
  if (verb === "cl" || verb === "clear-log") {
    const cleared: SecurityEvent = { id: 1102, time: now, live: true, fields: { Account: state.currentUser.split("\\").pop() || AUDIT_FILE_SERVER_USER, Domain: state.hostname, LogonId: "0x7E5C01" } };
    return { state: { ...state, audit: { ...audit, events: [cleared], cleared: true } }, lines: [] };
  }
  const count = Number(/\/c:\s*(\d+)/i.exec(statement)?.[1] ?? 0);
  const newestFirst = /\/rd:\s*true/i.test(statement);
  let list = newestFirst ? sortedEvents(audit) : [...sortedEvents(audit)].reverse();
  if (count) list = list.slice(0, count);
  const lines: string[] = [];
  list.forEach((event, index) => {
    lines.push(`Event[${index}]:`, "  Log Name: Security", "  Source: Microsoft-Windows-Security-Auditing", `  Date: ${new Date(event.time).toISOString().slice(0, 19)}.000`, `  Event ID: ${event.id}`, "  Description:", ...eventMessage(event).split("\n").map((line) => `  ${line}`), "");
  });
  return { state: markQueried(state, list.map((event) => event.id)), lines };
}

function markQueried(state: MachineState, ids: number[]) {
  const audit = state.audit!;
  const merged = [...new Set([...audit.queried, ...ids])];
  if (merged.length === audit.queried.length) return state;
  return { ...state, audit: { ...audit, queried: merged } };
}

// ---------------------------------------------------------------- Get-WinEvent

type Row = Record<string, string | number>;

function likeRegex(pattern: string) {
  const escaped = pattern.replace(/[.+^${}()|\\]/g, "\\$&").replace(/\*/g, "[\\s\\S]*").replace(/\?/g, "[\\s\\S]").replace(/\[(?!\\s)/g, "\\[");
  return new RegExp(`^${escaped}$`, "i");
}

function hashtable(text: string) {
  const inner = /@\{([\s\S]*)\}/.exec(text)?.[1] ?? "";
  const out: Record<string, string> = {};
  for (const part of inner.split(/;|\n/)) {
    const match = /^\s*([A-Za-z]+)\s*=\s*([\s\S]+?)\s*$/.exec(part);
    if (match) out[match[1].toLowerCase()] = match[2];
  }
  return out;
}

const unquote = (value: string) => value.trim().replace(/^(["'])([\s\S]*)\1$/, "$2");

function splitPipes(statement: string) {
  const parts: string[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  for (const char of statement) {
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    if ("({[".includes(char)) depth += 1;
    if (")}]".includes(char)) depth -= 1;
    if (char === "|" && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  parts.push(current.trim());
  return parts;
}

function clause(row: Row, text: string): boolean | string {
  const match = /^\$_\.(\w+)\s+-(eq|ne|like|notlike|match|notmatch|gt|lt|ge|le|contains|ceq|cne|clike)\s+([\s\S]+)$/i.exec(text.trim());
  if (!match) return `Where-Object : Cannot understand the filter '${text.trim()}'. This simulation supports comparisons such as { $_.Message -like '*Payroll*' } and { $_.Id -eq 4663 }.`;
  const key = Object.keys(row).find((name) => eq(name, match[1]));
  if (!key) return false;
  const left = row[key];
  const op = match[2].toLowerCase();
  const right = unquote(match[3]);
  const asNumber = Number(right);
  switch (op) {
    case "eq": case "ceq": return typeof left === "number" && right !== "" && !Number.isNaN(asNumber) ? left === asNumber : eq(String(left), right);
    case "ne": case "cne": return typeof left === "number" && !Number.isNaN(asNumber) ? left !== asNumber : !eq(String(left), right);
    case "like": case "clike": return likeRegex(right).test(String(left));
    case "notlike": return !likeRegex(right).test(String(left));
    case "match": return new RegExp(right, "i").test(String(left));
    case "notmatch": return !new RegExp(right, "i").test(String(left));
    case "contains": return String(left).toLowerCase().includes(right.toLowerCase());
    case "gt": return Number(left) > asNumber;
    case "lt": return Number(left) < asNumber;
    case "ge": return Number(left) >= asNumber;
    default: return Number(left) <= asNumber;
  }
}

function whereRows(rows: Row[], stage: string): Row[] | string {
  const body = /\{([\s\S]*)\}/.exec(stage)?.[1];
  if (!body) return "Where-Object : Missing the filter script block, for example Where-Object { $_.Id -eq 4663 }.";
  const parts = body.split(/\s+-(and|or)\s+/i);
  const keep: Row[] = [];
  for (const row of rows) {
    let result: boolean | null = null;
    let joiner = "and";
    for (let index = 0; index < parts.length; index += 1) {
      if (index % 2 === 1) {
        joiner = parts[index].toLowerCase();
        continue;
      }
      const value = clause(row, parts[index]);
      if (typeof value === "string") return value;
      result = result === null ? value : joiner === "and" ? result && value : result || value;
    }
    if (result) keep.push(row);
  }
  return keep;
}

function render(rows: Row[], columns: string[], mode: "table" | "list"): string[] {
  if (rows.length === 0) return [];
  const names = columns.map((name) => Object.keys(rows[0]).find((key) => eq(key, name)) ?? name);
  if (mode === "list") {
    const width = Math.max(...names.map((name) => name.length));
    const out: string[] = [];
    for (const row of rows) {
      for (const name of names) {
        const value = row[name] === undefined ? "" : String(row[name]);
        const [first, ...rest] = value.replace(/\t/g, "    ").split("\n");
        out.push(`${name.padEnd(width)} : ${first}`);
        for (const line of rest) out.push(`${" ".repeat(width + 3)}${line}`);
      }
      out.push("");
    }
    return out;
  }
  const cells = rows.map((row) => names.map((name) => (row[name] === undefined ? "" : String(row[name]).split("\n")[0].replace(/\t/g, " "))));
  const widths = names.map((name, index) => Math.min(Math.max(name.length, ...cells.map((line) => line[index].length)), name === "Message" ? 64 : 40));
  const line = (values: string[]) => values.map((value, index) => (typeof rows[0][names[index]] === "number" ? value.padStart(widths[index]) : value.slice(0, widths[index]).padEnd(widths[index]))).join(" ").trimEnd();
  return ["", line(names), line(widths.map((width) => "-".repeat(width))), ...cells.map(line), ""];
}

function winEvent(state: MachineState, statement: string): AuditResult | null {
  const audit = state.audit!;
  const parts = splitPipes(statement.replace(/^\s*\$\w+\s*=\s*/, ""));
  const assignment = /^\s*\$(\w+)\s*=/.exec(statement)?.[1] ?? null;
  const head = parts[0];
  if (!/^get-winevent\b/i.test(head)) return null;
  const table = hashtable(head);
  const logParam = /-LogName\s+("([^"]*)"|'([^']*)'|[^\s]+)/i.exec(head);
  const logName = unquote(table.logname ?? (logParam ? (logParam[2] ?? logParam[3] ?? logParam[1]) : ""));
  if (!eq(logName, "Security")) return null;
  const ids = table.id ? table.id.replace(/[@()]/g, "").split(",").map((item) => Number(item.trim())).filter((item) => !Number.isNaN(item)) : [];
  const max = Number(/-MaxEvents\s+(\d+)/i.exec(head)?.[1] ?? 0);
  let events = sortedEvents(audit).filter((event) => ids.length === 0 || ids.includes(event.id));
  if (max) events = events.slice(0, max);
  if (events.length === 0) return { state, lines: ["Get-WinEvent : No events were found that match the specified selection criteria."] };
  const indexOf = new Map(audit.events.map((event, index) => [event, index + 1]));
  let rows: Row[] = events.map((event) => eventRow(event, indexOf.get(event) ?? 0, state.hostname));
  const next = markQueried(state, events.map((event) => event.id));
  if (assignment) {
    const withVar = { ...next, audit: { ...next.audit!, vars: { ...next.audit!.vars, [assignment.toLowerCase()]: { kind: "events" as const, events } } } };
    return { state: withVar, lines: [] };
  }
  let columns = ["TimeCreated", "Id", "LevelDisplayName", "Message"];
  let mode: "table" | "list" = "table";
  let count = false;
  let group: string | null = null;
  for (const stage of parts.slice(1)) {
    const word = (stage.split(/\s+/)[0] ?? "").toLowerCase();
    if (word === "where-object" || word === "where" || word === "?") {
      const kept = whereRows(rows, stage);
      if (typeof kept === "string") return { state: next, lines: [kept] };
      rows = kept;
    } else if (word === "select-object" || word === "select") {
      const first = /-First\s+(\d+)/i.exec(stage);
      if (first) rows = rows.slice(0, Number(first[1]));
      const names = stage.replace(/^\S+\s*/, "").replace(/-First\s+\d+/i, "").split(",").map((item) => unquote(item.trim())).filter(Boolean);
      if (names.length) columns = names;
    } else if (word === "format-list" || word === "fl") {
      mode = "list";
      const names = stage.replace(/^\S+\s*/, "").split(",").map((item) => unquote(item.trim())).filter((item) => item && !item.startsWith("-"));
      if (names.length && names[0] !== "*") columns = names;
      if (names[0] === "*") columns = Object.keys(rows[0] ?? {});
    } else if (word === "format-table" || word === "ft") mode = "table";
    else if (word === "sort-object" || word === "sort") {
      const key = /^\S+\s+(\w+)/.exec(stage)?.[1];
      if (key) rows = [...rows].sort((a, b) => String(a[key] ?? "").localeCompare(String(b[key] ?? ""), undefined, { numeric: true }) * (/-Descending/i.test(stage) ? -1 : 1));
    } else if (word === "measure-object" || word === "measure") count = true;
    else if (word === "group-object" || word === "group") group = /^\S+\s+(\w+)/.exec(stage)?.[1] ?? "Id";
    else return { state: next, lines: [`${stage.split(/\s+/)[0]} : The term '${stage.split(/\s+/)[0]}' is not recognized as a name of a cmdlet, function, script file, or executable program.`] };
  }
  if (rows.length === 0) return { state: next, lines: [] };
  if (count) return { state: next, lines: ["", `Count    : ${rows.length}`, "Average  :", "Sum      :", "Maximum  :", "Minimum  :", "Property :", ""] };
  if (group) {
    const key = Object.keys(rows[0]).find((name) => eq(name, group!)) ?? "Id";
    const buckets = new Map<string, number>();
    for (const row of rows) buckets.set(String(row[key]), (buckets.get(String(row[key])) ?? 0) + 1);
    const list = [...buckets].map(([name, total]) => ({ Count: total, Name: name } as Row));
    if (columns.includes("TimeCreated")) columns = ["Count", "Name"];
    return { state: next, lines: render(list, columns.filter((name) => ["Count", "Name"].includes(name)).length ? columns : ["Count", "Name"], mode) };
  }
  const header = mode === "table" && columns.includes("Message") && !(parts.some((part) => /^select/i.test(part))) ? ["", "   ProviderName: Microsoft-Windows-Security-Auditing"] : [];
  return { state: next, lines: [...header, ...render(rows, columns, mode)] };
}

// $e.Message, $e.Id and ([xml]$e.ToXml()).Event.EventData.Data for an event held in a variable.
function eventVariable(state: MachineState, statement: string): AuditResult | null {
  const audit = state.audit!;
  const xml = /^\(\s*\[xml\]\s*\$(\w+)\.ToXml\(\)\s*\)\.Event\.EventData\.Data(?:\s*\|\s*Select(?:-Object)?\s+Name\s*,\s*['"]?#text['"]?)?\s*$/i.exec(statement.trim());
  const prop = /^\$(\w+)\.(\w+)\s*$/.exec(statement.trim());
  const name = (xml?.[1] ?? prop?.[1] ?? "").toLowerCase();
  const held = audit.vars[name];
  if (!held || held.kind !== "events") return null;
  const first = held.events[0];
  if (xml) {
    const rows: [string, string][] = Object.entries(first.fields).map(([key, value]) => [key, value]);
    return { state, lines: ["", "Name              #text", "----              -----", ...rows.map(([key, value]) => `${key.padEnd(17)} ${value}`), ""] };
  }
  const row = eventRow(first, 1, state.hostname);
  const key = Object.keys(row).find((item) => eq(item, prop![2]));
  if (!key) return { state, lines: [] };
  return { state, lines: String(row[key]).split("\n") };
}

// ---------------------------------------------------------------- Get-Acl -Audit, FileSystemAuditRule, Set-Acl

const splitFlags = (value: string) => unquote(value).split(",").map((item) => item.trim()).filter(Boolean);

function resolvePath(state: MachineState, raw: string) {
  const text = raw.trim();
  const variable = /^\$(\w+)$/.exec(text);
  if (variable) {
    const found = Object.entries(state.psVars ?? {}).find(([key]) => eq(key, variable[1]));
    const value = found?.[1].items[0];
    return typeof value === "string" ? value : null;
  }
  return unquote(text);
}

function aclPath(state: MachineState, statement: string) {
  const match = /-Path\s+("[^"]*"|'[^']*'|\$\w+|\S+)/i.exec(statement) ?? /Get-Acl\s+(?!-)("[^"]*"|'[^']*'|\$\w+|\S+)/i.exec(statement);
  return match ? resolvePath(state, match[1]) : null;
}

function ruleLines(rules: AuditRule[]) {
  const out: string[] = [];
  for (const rule of rules) {
    out.push(`FileSystemRights  : ${rule.rights.join(", ")}`, `AuditFlags        : ${rule.type}`, `IdentityReference : ${rule.principal}`, "IsInherited       : False", `InheritanceFlags  : ${rule.inheritance.join(", ") || "None"}`, "PropagationFlags  : None", "");
  }
  return out;
}

const NOT_FOUND = (path: string) => `Get-Acl : Cannot find path '${path}' because it does not exist.`;

function aclStatement(state: MachineState, statement: string, now: string): AuditResult | null {
  const audit = state.audit!;
  const text = statement.trim().replace(/\s*\|\s*(Format-List|fl)\b.*$/i, "");
  const getAcl = /^(?:\$(\w+)\s*=\s*)?Get-Acl\b([\s\S]*)$/i.exec(text);
  if (getAcl && !/\|/.test(text)) {
    const path = aclPath(state, text);
    if (!path) return { state, lines: ["Get-Acl : Cannot bind argument to parameter 'Path' because it is null."] };
    const full = normalizePath(path, "C:\\");
    if (!lookup(state.fs, full).node) return { state, lines: [NOT_FOUND(full)] };
    const rules = audit.sacl.find((entry) => eq(trimSlash(entry.path), trimSlash(full)))?.rules ?? [];
    if (getAcl[1]) return { state: { ...state, audit: { ...audit, vars: { ...audit.vars, [getAcl[1].toLowerCase()]: { kind: "acl", path: full, rules: rules.map((rule) => ({ ...rule })) } } } }, lines: [] };
    return { state, lines: ["", `Path   : Microsoft.PowerShell.Core\\FileSystem::${full}`, "Owner  : BUILTIN\\Administrators", "Group  : BUILTIN\\Administrators", "Access :", `Audit  : ${rules.length ? rules.map((rule) => `${rule.principal} ${rule.type}: ${rule.rights.join(", ")}`).join("; ") : ""}`, ""] };
  }
  const whole = /^\(\s*Get-Acl\b([\s\S]*?)\)\s*\.\s*Audit\s*$/i.exec(text);
  if (whole) {
    const path = aclPath(state, `Get-Acl ${whole[1]}`);
    if (!path) return { state, lines: ["Get-Acl : Cannot bind argument to parameter 'Path' because it is null."] };
    const full = normalizePath(path, "C:\\");
    if (!lookup(state.fs, full).node) return { state, lines: [NOT_FOUND(full)] };
    if (!/-Audit\b/i.test(whole[1])) return { state, lines: [] };
    return { state, lines: ["", ...ruleLines(audit.sacl.find((entry) => eq(trimSlash(entry.path), trimSlash(full)))?.rules ?? [])] };
  }
  const held = /^\$(\w+)\.Audit\s*$/i.exec(text);
  if (held) {
    const found = audit.vars[held[1].toLowerCase()];
    if (found?.kind === "acl") return { state, lines: ["", ...ruleLines(found.rules)] };
  }
  const rule = /^\$(\w+)\s*=\s*New-Object\s+(?:-TypeName\s+)?(?:System\.Security\.AccessControl\.)?FileSystemAuditRule\s*(?:-ArgumentList\s+)?\(?([\s\S]*?)\)?\s*$/i.exec(text);
  if (rule) {
    const args = rule[2].replace(/\s*\n\s*/g, " ").split(/,(?=(?:[^'"]*['"][^'"]*['"])*[^'"]*$)/).map((item) => unquote(item));
    if (args.length !== 5) return { state, lines: [`New-Object : Cannot find an overload for "FileSystemAuditRule" and the argument count: "${args.length}".`] };
    const [principal, rights, inheritance, propagation, type] = args;
    if (!/^(success|failure)$/i.test(type)) return { state, lines: [`New-Object : Cannot convert argument "4", with value: "${type}", for "FileSystemAuditRule" to type "System.Security.AccessControl.AuditFlags": the audit type must be Success or Failure.`] };
    void propagation;
    const built: AuditRule = { principal, rights: splitFlags(rights), inheritance: splitFlags(inheritance).filter((flag) => !/^none$/i.test(flag)), type: /^success$/i.test(type) ? "Success" : "Failure" };
    return { state: { ...state, audit: { ...audit, vars: { ...audit.vars, [rule[1].toLowerCase()]: { kind: "rule", rule: built } } } }, lines: [] };
  }
  const add = /^\$(\w+)\.(AddAuditRule|RemoveAuditRuleAll|SetAuditRule)\s*\(\s*(?:\$(\w+))?\s*\)\s*$/i.exec(text);
  if (add) {
    const target = audit.vars[add[1].toLowerCase()];
    if (!target || target.kind !== "acl") return { state, lines: [`You cannot call a method on a null-valued expression.`] };
    if (/^RemoveAuditRuleAll$/i.test(add[2])) return { state: { ...state, audit: { ...audit, vars: { ...audit.vars, [add[1].toLowerCase()]: { ...target, rules: [] } } } }, lines: [] };
    const ruleVar = add[3] ? audit.vars[add[3].toLowerCase()] : null;
    if (!ruleVar || ruleVar.kind !== "rule") return { state, lines: [`Cannot find an overload for "${add[2]}" and the argument count: "1".`] };
    const rules = [...target.rules, ruleVar.rule];
    return { state: { ...state, audit: { ...audit, vars: { ...audit.vars, [add[1].toLowerCase()]: { ...target, rules } } } }, lines: [] };
  }
  const set = /^Set-Acl\b([\s\S]*)$/i.exec(text);
  if (set) {
    const object = /-AclObject\s+\$(\w+)/i.exec(set[1]) ?? /\$(\w+)\s*$/.exec(set[1]);
    const variable = object ? audit.vars[object[1].toLowerCase()] : null;
    if (!variable || variable.kind !== "acl") return { state, lines: ["Set-Acl : Cannot bind argument to parameter 'AclObject' because it is null."] };
    const given = aclPath(state, `Get-Acl ${set[1]}`);
    const full = normalizePath(given ?? variable.path, "C:\\");
    if (!lookup(state.fs, full).node) return { state, lines: [`Set-Acl : Cannot find path '${full}' because it does not exist.`] };
    const sacl = audit.sacl.filter((entry) => !eq(trimSlash(entry.path), trimSlash(full)));
    if (variable.rules.length) sacl.push({ path: full, rules: variable.rules.map((rule) => ({ ...rule })) });
    void now;
    return { state: { ...state, audit: { ...audit, sacl } }, lines: [] };
  }
  return null;
}

// ---------------------------------------------------------------- entry point

export function isAuditStatement(state: MachineState, statement: string) {
  if (!state.audit) return false;
  const text = statement.trim();
  if (/^auditpol(\.exe)?(\s|$)/i.test(text)) return true;
  if (/^wevtutil(\.exe)?\s+(gl|get-log|sl|set-log|epl|export-log|cl|clear-log|qe|query-events)\s+security\b/i.test(text)) return true;
  if (/get-winevent\b/i.test(text) && /\bsecurity\b/i.test(text)) return true;
  if (/^\$\w+\s*=\s*Get-Acl\b/i.test(text) || /^\(\s*Get-Acl\b/i.test(text) || (/^Get-Acl\b/i.test(text) && /-Audit\b/i.test(text)) || /^Set-Acl\b/i.test(text)) return true;
  if (/FileSystemAuditRule/i.test(text) || /^\$\w+\.(AddAuditRule|RemoveAuditRuleAll|SetAuditRule|Audit)\b/i.test(text)) return true;
  if (/^\(\s*\[xml\]\s*\$\w+\.ToXml\(\)/i.test(text)) return true;
  const variable = /^\$(\w+)\.\w+\s*$/.exec(text);
  return Boolean(variable && state.audit.vars[variable[1].toLowerCase()]?.kind === "events");
}

export function auditStatement(state: MachineState, statement: string, now: string): AuditResult | null {
  if (!state.audit || !isAuditStatement(state, statement)) return null;
  const text = statement.trim();
  if (/^auditpol(\.exe)?(\s|$)/i.test(text)) return auditpol(state, text, now);
  if (/^wevtutil/i.test(text)) return wevtutil(state, text, now);
  if (/get-winevent\b/i.test(text)) return winEvent(state, text);
  const variable = eventVariable(state, text);
  if (variable) return variable;
  return aclStatement(state, text, now);
}
