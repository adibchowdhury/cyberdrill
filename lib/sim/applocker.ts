import { child } from "./machines/file-server";
import { padRight } from "./format";
import { lookup } from "./fs";
import { tokenize } from "./parse";
import type { AlCollection, AlFile, AlMode, AlRule, AppLockerState, FsNode, MachineState } from "./types";

// AppLocker on a client PC, driven from PowerShell: file information, rule generation, the local policy as XML, policy
// tests and the AppLocker event logs. What the PC does with a program is worked out from the rules, the enforcement mode
// of the collection and the Application Identity service, so the audit log always matches the policy the learner built.
// Only machines with state.applocker use it.

export type AlResult = { state: MachineState; lines: string[] };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const COLLECTIONS: AlCollection[] = ["Exe", "Msi", "Script", "Dll"];
const EXE_LOG = "Microsoft-Windows-AppLocker/EXE and DLL";
const MSI_LOG = "Microsoft-Windows-AppLocker/MSI and Script";
const SID: Record<string, string> = { Everyone: "S-1-1-0", "BUILTIN\\Administrators": "S-1-5-32-544" };

const CMDLETS = new Set([
  "get-applockerfileinformation",
  "new-applockerpolicy",
  "set-applockerpolicy",
  "get-applockerpolicy",
  "test-applockerpolicy",
]);

const firstWord = (statement: string) => (tokenize(statement.trim())[0] ?? "").toLowerCase();

export function isAppLockerStatement(state: MachineState, statement: string) {
  if (!state.applocker) return false;
  const text = statement.trim();
  const body = text.replace(/^\$\w+\s*=\s*/, "");
  if (CMDLETS.has(firstWord(body))) return true;
  if (/^get-childitem\b.*\|\s*get-applockerfileinformation\b/i.test(body)) return true;
  if (/^\(get-content\s+.+\)\s+-replace\s/i.test(text)) return true;
  if (/^get-winevent\b/i.test(text) && /applocker/i.test(text)) return true;
  return false;
}

function option(text: string, name: string) {
  const match = text.match(new RegExp(`(?:^|\\s)-${name}[:\\s]+("[^"]*"|'[^']*'|\\([^)]*\\)|[^\\s]+)`, "i"));
  return match ? match[1].replace(/^["']|["']$/g, "") : undefined;
}

// A comma-separated list value such as -Path "a","b" (the values may be quoted).
function listOption(text: string, name: string) {
  const match = text.match(new RegExp(`(?:^|\\s)-${name}[:\\s]+(.+?)(?=\\s+-[A-Za-z]+\\b|$)`, "i"));
  if (!match) return [];
  return match[1].split(",").map((part) => unquote(part)).filter(Boolean);
}

function splitPipe(text: string) {
  const parts: string[] = [];
  let quote = "";
  let current = "";
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = "";
      current += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      current += char;
    } else if (char === "|") {
      parts.push(current.trim());
      current = "";
    } else current += char;
  }
  parts.push(current.trim());
  return parts;
}

// ---------------------------------------------------------------- paths and matching

const expand = (path: string) =>
  path.replace(/%OSDRIVE%/gi, "C:").replace(/%PROGRAMFILES%/gi, "C:\\Program Files").replace(/%WINDIR%/gi, "C:\\Windows");

function wildcardTest(pattern: string, value: string) {
  const escaped = expand(pattern).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`, "i").test(value);
}

// A folder a standard user can write to is a folder they can run anything from.
export function userWritable(pattern: string) {
  const path = expand(pattern).toLowerCase().trim();
  if (path === "*" || path === "c:\\*" || path === "c:*") return true;
  return /^c:\\(users|programdata|temp|windows\\temp)\b/.test(path) || /\\downloads\b/.test(path);
}

function ruleMatches(rule: AlRule, file: AlFile) {
  if (rule.kind === "Publisher") {
    if (!file.publisher) return false;
    if (rule.publisher !== "*" && !eq(rule.publisher ?? "", file.publisher)) return false;
    return !rule.product || rule.product === "*" || eq(rule.product, file.product);
  }
  if (rule.kind === "Hash") return Boolean(rule.hash) && rule.hash === file.hash;
  return Boolean(rule.path) && wildcardTest(rule.path!, file.path);
}

export type AlDecision = { decision: "Allowed" | "Denied" | "DeniedByDefault"; rule: string };

// Decide as AppLocker does for a standard user (admin = false) or an administrator: a deny rule wins, then an allow rule,
// and in a collection that has rules, anything not allowed is denied.
export function decide(al: AppLockerState, file: AlFile, admin = false): AlDecision {
  const rules = al.rules.filter((rule) => rule.collection === file.collection && (admin || rule.user !== "BUILTIN\\Administrators"));
  const hit = (action: "Allow" | "Deny") => rules.find((rule) => rule.action === action && ruleMatches(rule, file));
  const deny = hit("Deny");
  if (deny) return { decision: "Denied", rule: deny.name };
  const allow = hit("Allow");
  if (allow) return { decision: "Allowed", rule: allow.name };
  if (al.rules.some((rule) => rule.collection === file.collection)) return { decision: "DeniedByDefault", rule: "" };
  return { decision: "Allowed", rule: "" };
}

export const fileAt = (al: AppLockerState, path: string) => al.files.find((file) => eq(file.path, path));
export const allowedFile = (al: AppLockerState, path: string, nextVersion = false) => {
  const file = fileAt(al, path);
  if (!file) return false;
  return decide(al, nextVersion ? { ...file, hash: file.nextHash } : file).decision === "Allowed";
};

// ---------------------------------------------------------------- events

function shown(path: string) {
  const upper = path.toUpperCase();
  if (upper.startsWith("C:\\PROGRAM FILES\\")) return `%PROGRAMFILES%\\${upper.slice(17)}`;
  if (upper.startsWith("C:\\WINDOWS\\")) return `%WINDIR%\\${upper.slice(11)}`;
  if (upper.startsWith("C:\\")) return `%OSDRIVE%\\${upper.slice(3)}`;
  return upper;
}

export type AlEvent = { time: string; id: number; log: string; collection: AlCollection; path: string; message: string };

export function appIdRunning(state: MachineState) {
  return state.services.some((service) => eq(service.name, "AppIDSvc") && service.status === "Running");
}

export function alEvents(state: MachineState): AlEvent[] {
  const al = state.applocker!;
  if (!appIdRunning(state)) return [];
  const out: AlEvent[] = [];
  for (const use of al.uses) {
    const file = fileAt(al, use.path);
    if (!file) continue;
    const mode = al.modes[file.collection];
    if (mode === "NotConfigured") continue;
    const allowed = decide(al, file).decision === "Allowed";
    const id = allowed ? 8002 : mode === "AuditOnly" ? 8003 : 8004;
    const tail = allowed
      ? "was allowed to run."
      : mode === "AuditOnly"
        ? "was allowed to run but would have been prevented from running if the AppLocker policy were enforced."
        : "was prevented from running.";
    out.push({
      time: use.time,
      id,
      log: file.collection === "Exe" || file.collection === "Dll" ? EXE_LOG : MSI_LOG,
      collection: file.collection,
      path: file.path,
      message: `${shown(file.path)} ${tail}`,
    });
  }
  return out.sort((a, b) => b.time.localeCompare(a.time));
}

// ---------------------------------------------------------------- policy XML

const guid = (n: number) => `a9e18c90-b397-42e7-8f6d-${String(n).padStart(12, "0")}`;

function ruleXml(rule: AlRule) {
  const head = `<${rule.kind === "Publisher" ? "FilePublisherRule" : rule.kind === "Hash" ? "FileHashRule" : "FilePathRule"} Id="${rule.id}" Name="${rule.name}" Description="" UserOrGroupSid="${SID[rule.user] ?? SID.Everyone}" Action="${rule.action}">`;
  let condition = "";
  if (rule.kind === "Publisher") {
    condition = `<FilePublisherCondition PublisherName="${rule.publisher}" ProductName="${rule.product ?? "*"}" BinaryName="*"><BinaryVersionRange LowSection="*" HighSection="*" /></FilePublisherCondition>`;
  } else if (rule.kind === "Hash") {
    condition = `<FileHashCondition><FileHash Type="SHA256" Data="0x${rule.hash}" SourceFileName="${rule.source ?? ""}" SourceFileLength="1024" /></FileHashCondition>`;
  } else condition = `<FilePathCondition Path="${rule.path}" />`;
  const tag = rule.kind === "Publisher" ? "FilePublisherRule" : rule.kind === "Hash" ? "FileHashRule" : "FilePathRule";
  return `    ${head}<Conditions>${condition}</Conditions></${tag}>`;
}

export function policyXml(al: AppLockerState) {
  const lines = ['<AppLockerPolicy Version="1">'];
  for (const collection of COLLECTIONS) {
    const rules = al.rules.filter((rule) => rule.collection === collection);
    if (rules.length === 0) {
      lines.push(`  <RuleCollection Type="${collection}" EnforcementMode="${al.modes[collection]}" />`);
      continue;
    }
    lines.push(`  <RuleCollection Type="${collection}" EnforcementMode="${al.modes[collection]}">`);
    for (const rule of rules) lines.push(ruleXml(rule));
    lines.push("  </RuleCollection>");
  }
  lines.push("</AppLockerPolicy>");
  return lines;
}

const attr = (text: string, name: string) => text.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];

function parsePolicy(xml: string): { modes: Partial<Record<AlCollection, AlMode>>; rules: AlRule[] } | null {
  if (!/<AppLockerPolicy\b/i.test(xml) || !/<\/AppLockerPolicy>/i.test(xml)) return null;
  const modes: Partial<Record<AlCollection, AlMode>> = {};
  const rules: AlRule[] = [];
  const blocks = xml.match(/<RuleCollection\b[^>]*?(?:\/>|>[\s\S]*?<\/RuleCollection>)/gi) ?? [];
  for (const block of blocks) {
    const type = attr(block, "Type") as AlCollection | undefined;
    if (!type || !COLLECTIONS.includes(type)) return null;
    const mode = attr(block, "EnforcementMode");
    if (mode !== "NotConfigured" && mode !== "AuditOnly" && mode !== "Enabled") return null;
    modes[type] = mode;
    const found = block.match(/<File(?:Publisher|Hash|Path)Rule\b[\s\S]*?<\/File(?:Publisher|Hash|Path)Rule>/gi) ?? [];
    for (const item of found) {
      const kind: AlRule["kind"] = /^<FilePublisherRule/i.test(item) ? "Publisher" : /^<FileHashRule/i.test(item) ? "Hash" : "Path";
      const sid = attr(item, "UserOrGroupSid");
      rules.push({
        id: attr(item, "Id") ?? "",
        name: attr(item, "Name") ?? "",
        collection: type,
        kind,
        action: attr(item, "Action") === "Deny" ? "Deny" : "Allow",
        user: sid === SID["BUILTIN\\Administrators"] ? "BUILTIN\\Administrators" : "Everyone",
        publisher: kind === "Publisher" ? attr(item, "PublisherName") : undefined,
        product: kind === "Publisher" ? attr(item, "ProductName") : undefined,
        hash: kind === "Hash" ? attr(item, "Data")?.replace(/^0x/i, "") : undefined,
        source: kind === "Hash" ? attr(item, "SourceFileName") : undefined,
        path: kind === "Path" ? attr(item, "Path") : undefined,
      });
    }
  }
  return { modes, rules };
}

// ---------------------------------------------------------------- output helpers

function table(rows: Record<string, string>[], columns: string[]) {
  if (rows.length === 0) return [];
  const widths = columns.map((column) => Math.max(column.length, ...rows.map((row) => (row[column] ?? "").length)) + 2);
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join("").trimEnd();
  return ["", line(columns), line(columns.map((column) => "-".repeat(column.length))), ...rows.map((row) => line(columns.map((column) => row[column] ?? ""))), ""];
}

function list(rows: Record<string, string>[], columns: string[]) {
  const width = Math.max(...columns.map((column) => column.length));
  const out: string[] = [""];
  for (const row of rows) {
    for (const column of columns) out.push(`${padRight(column, width)} : ${row[column] ?? ""}`);
    out.push("");
  }
  return out;
}

function pickColumns(stage: string | undefined, all: string[]) {
  if (!stage) return null;
  const parts = tokenize(stage.trim());
  if (!/^(select-object|select|format-table|ft|format-list|fl)$/i.test(parts[0] ?? "")) return null;
  const wanted = parts.slice(1).filter((part) => !part.startsWith("-")).join(" ").split(",").map((item) => item.trim()).filter(Boolean);
  const asList = /^(format-list|fl)$/i.test(parts[0]);
  if (wanted.length === 0 || wanted.includes("*")) return { columns: all, asList };
  return { columns: wanted.map((name) => all.find((column) => eq(column, name)) ?? name), asList };
}

function ensureFolder(state: MachineState, path: string): FsNode | null {
  const parts = path.split("\\").filter(Boolean);
  let current = `${parts[0]}\\`;
  let node = lookup(state.fs, current).node;
  if (!node) return null;
  for (const part of parts.slice(1)) {
    current = current.endsWith("\\") ? current + part : `${current}\\${part}`;
    const found = lookup(state.fs, current).node;
    if (!found) return null;
    node = found;
  }
  return node;
}

function writeFile(state: MachineState, path: string, content: string) {
  const slash = path.lastIndexOf("\\");
  const parent = ensureFolder(state, slash > 2 ? path.slice(0, slash) : path.slice(0, 3));
  if (!parent) return false;
  const existing = lookup(state.fs, path).node;
  if (existing) {
    existing.content = content;
    existing.size = content.length;
  } else child(state, parent, path, "file", { content });
  return true;
}

const unquote = (value: string) => value.trim().replace(/^["']|["']$/g, "");

// ---------------------------------------------------------------- statements

function newRule(al: AppLockerState, rule: Omit<AlRule, "id">): AlRule {
  al.nextRule += 1;
  return { ...rule, id: guid(al.nextRule) };
}

function shortPublisher(publisher: string) {
  return publisher.replace(/^O=/, "").split(",")[0];
}

function sameRule(a: AlRule, b: AlRule) {
  return a.collection === b.collection && a.kind === b.kind && a.action === b.action && a.user === b.user && a.publisher === b.publisher && a.product === b.product && a.hash === b.hash && a.path === b.path;
}

export function alStatement(state: MachineState, statement: string): AlResult | null {
  if (!isAppLockerStatement(state, statement)) return null;
  const text = statement.trim();
  const next = structuredClone(state);
  const al = next.applocker!;
  const fail = (message: string): AlResult => ({ state, lines: [message] });
  const ok = (lines: string[] = []): AlResult => ({ state: next, lines });

  // (Get-Content file) -replace 'a','b' | Set-Content file: the edit that turns an exported policy into an audit policy.
  const replace = text.match(/^\(get-content\s+("[^"]+"|'[^']+'|\S+?)\)\s+-replace\s+(['"])(.*?)\2\s*,\s*(['"])(.*?)\4\s*\|\s*(?:set-content|out-file)\s+("[^"]+"|'[^']+'|\S+)\s*$/i);
  if (replace) {
    const source = unquote(replace[1]);
    const node = lookup(next.fs, source).node;
    if (!node || node.type !== "file") return fail(`Get-Content : Cannot find path '${source}' because it does not exist.`);
    const updated = (node.content ?? "").split("\n").map((line) => line.replace(new RegExp(replace[3], "g"), replace[5])).join("\n");
    if (!writeFile(next, unquote(replace[6]), updated)) return fail("Set-Content : Could not find a part of the path.");
    return ok();
  }
  if (/^\(get-content\b/i.test(text)) return null;

  if (/^get-winevent\b/i.test(text)) {
    const [head, ...stages] = splitPipe(text);
    const logName = head.match(/LogName\s*=\s*['"]([^'"]+)['"]/i)?.[1] ?? option(head, "LogName");
    if (!logName) return fail("Get-WinEvent : Name a log with -LogName, for example Get-WinEvent -LogName 'Microsoft-Windows-AppLocker/EXE and DLL'.");
    if (!eq(logName, EXE_LOG) && !eq(logName, MSI_LOG) && !/^microsoft-windows-applocker\//i.test(logName)) return null;
    const idText = head.match(/\bId\s*=\s*([\d,\s]+)/i)?.[1];
    const ids = idText ? idText.split(",").map((part) => Number(part.trim())).filter(Boolean) : [];
    const max = Number(option(head, "MaxEvents")) || 0;
    let events = alEvents(next).filter((event) => eq(event.log, logName) && (ids.length === 0 || ids.includes(event.id)));
    if (max > 0) events = events.slice(0, max);
    if (events.length === 0) return fail("Get-WinEvent : No events were found that match the specified selection criteria.");
    // Reading the audit log while every collection is in audit mode and nothing approved would be blocked is the review lesson 4 asks for.
    const approved = al.approved.every((path) => allowedFile(al, path));
    const auditing = (["Exe", "Msi", "Script"] as AlCollection[]).every((name) => al.modes[name] === "AuditOnly");
    if (auditing && approved && appIdRunning(next) && events.some((event) => event.id === 8003 || event.id === 8002)) al.auditReviewed = true;
    if (events.some((event) => event.id === 8004 && eq(event.path, al.blockedExample))) al.blockedSeen = true;
    const rows = events.map((event) => ({ TimeCreated: event.time, Id: String(event.id), Message: event.message }));
    const shaped = pickColumns(stages[0], ["TimeCreated", "Id", "Message"]);
    if (shaped && !shaped.asList) return ok(table(rows, shaped.columns));
    return ok(list(rows, shaped?.columns ?? ["TimeCreated", "Id", "Message"]));
  }

  // $info = Get-ChildItem <folder> -Recurse -Include *.exe | Get-AppLockerFileInformation   /   Get-AppLockerFileInformation -Path <file>
  const assign = text.match(/^\$(\w+)\s*=\s*(.+)$/);
  const body = assign ? assign[2].trim() : text;
  const [head, ...stages] = splitPipe(body);
  const word = firstWord(head);
  const rest = head.replace(/^\S+\s*/, "");

  const gatherFiles = (): { paths: string[] } | string => {
    let paths: string[] = [];
    if (word === "get-childitem") {
      const folder = unquote(tokenize(rest).find((part) => !part.startsWith("-")) ?? "");
      const include = option(rest, "Include");
      const wanted = include ? include.split(",").map((part) => part.trim()) : ["*"];
      const base = lookup(next.fs, folder).node;
      if (!base || base.type !== "directory") return `Get-ChildItem : Cannot find path '${folder}' because it does not exist.`;
      paths = al.files.filter((file) => file.path.toLowerCase().startsWith(`${folder.replace(/\\$/, "").toLowerCase()}\\`) && wanted.some((pattern) => wildcardTest(pattern, file.path.slice(file.path.lastIndexOf("\\") + 1)))).map((file) => file.path);
    } else {
      const given = listOption(rest, "Path");
      if (given.length === 0) return "Get-AppLockerFileInformation : Cannot process command because of one or more missing mandatory parameters: Path.";
      for (const item of given) {
        if (!fileAt(al, item)) return `Get-AppLockerFileInformation : Cannot find path '${item}' because it does not exist.`;
        paths.push(fileAt(al, item)!.path);
      }
    }
    return { paths };
  };

  if (word === "get-childitem" || word === "get-applockerfileinformation") {
    const gathered = gatherFiles();
    if (typeof gathered === "string") return fail(gathered);
    if (gathered.paths.length === 0) return fail("Get-AppLockerFileInformation : No files were found that AppLocker can evaluate.");
    if (assign) {
      al.vars[assign[1].toLowerCase()] = { kind: "info", paths: gathered.paths };
      return ok();
    }
    const rows = gathered.paths.map((path) => {
      const file = fileAt(al, path)!;
      return { Path: shown(path), Publisher: file.publisher ? `${file.publisher}\\${file.product}` : "", Hash: `SHA256 0x${file.hash.slice(0, 12)}...` };
    });
    return ok(table(rows, ["Path", "Publisher", "Hash"]));
  }

  if (word === "new-applockerpolicy") {
    const varName = option(rest, "FileInformation")?.replace(/^\$/, "").toLowerCase();
    const info = varName ? al.vars[varName] : undefined;
    if (!info || info.kind !== "info") return fail("New-AppLockerPolicy : Cannot process command because of one or more missing mandatory parameters: FileInformation.");
    const typeText = rest.match(/-RuleType[:\s]+([A-Za-z]+(?:\s*,\s*[A-Za-z]+)*)/i)?.[1] ?? "Publisher";
    const types = typeText.split(",").map((part) => part.trim().toLowerCase());
    const user = option(rest, "User") ?? "Everyone";
    const optimize = /(^|\s)-Optimize\b/i.test(rest);
    const made: AlRule[] = [];
    for (const path of info.paths) {
      const file = fileAt(al, path)!;
      let rule: Omit<AlRule, "id"> | null = null;
      if (file.publisher && types.includes("publisher")) {
        rule = { name: `${file.product}, from ${shortPublisher(file.publisher)}`, collection: file.collection, kind: "Publisher", action: "Allow", user: user === "Everyone" ? "Everyone" : user, publisher: file.publisher, product: file.product };
      } else if (types.includes("hash")) {
        const name = path.slice(path.lastIndexOf("\\") + 1).toUpperCase();
        rule = { name: `${name} (Hash)`, collection: file.collection, kind: "Hash", action: "Allow", user, hash: file.hash, source: name };
      } else if (types.includes("path")) {
        rule = { name: `${shown(path)} (Path)`, collection: file.collection, kind: "Path", action: "Allow", user, path };
      }
      if (!rule) continue;
      const candidate = newRule(al, rule);
      if (optimize && made.some((item) => sameRule(item, candidate))) continue;
      made.push(candidate);
    }
    if (made.length === 0) return fail("New-AppLockerPolicy : None of the files could be turned into a rule of the type requested. Unsigned files need a Hash or Path rule type.");
    if (assign) {
      al.vars[assign[1].toLowerCase()] = { kind: "policy", rules: made };
      return ok();
    }
    return ok(table(made.map((rule) => ({ Collection: rule.collection, Type: rule.kind, Action: rule.action, Rule: rule.name })), ["Collection", "Type", "Action", "Rule"]));
  }

  if (word === "set-applockerpolicy") {
    const xmlPath = option(rest, "XmlPolicy");
    if (xmlPath) {
      const node = lookup(next.fs, xmlPath).node;
      if (!node || node.type !== "file") return fail(`Set-AppLockerPolicy : Cannot find path '${xmlPath}' because it does not exist.`);
      const parsed = parsePolicy(node.content ?? "");
      if (!parsed) return fail("Set-AppLockerPolicy : The policy file is not a valid AppLocker policy. Check the XML, and that EnforcementMode is NotConfigured, AuditOnly or Enabled.");
      al.rules = parsed.rules;
      for (const collection of COLLECTIONS) al.modes[collection] = parsed.modes[collection] ?? "NotConfigured";
      return ok();
    }
    const varName = option(rest, "PolicyObject")?.replace(/^\$/, "").toLowerCase();
    const policy = varName ? al.vars[varName] : undefined;
    if (!policy || policy.kind !== "policy") return fail("Set-AppLockerPolicy : Cannot process command because of one or more missing mandatory parameters: PolicyObject or XmlPolicy.");
    if (/(^|\s)-Merge\b/i.test(rest)) {
      for (const rule of policy.rules) if (!al.rules.some((existing) => sameRule(existing, rule))) al.rules.push(rule);
    } else {
      al.rules = policy.rules.map((rule) => ({ ...rule }));
    }
    return ok();
  }

  if (word === "get-applockerpolicy") {
    if (!/(^|\s)-(Local|Effective|Domain)\b/i.test(rest)) return fail("Get-AppLockerPolicy : Cannot process command because of one or more missing mandatory parameters: Local, Effective or Domain.");
    if (/(^|\s)-Xml\b/i.test(rest)) {
      const xml = policyXml(al);
      const target = stages[0]?.match(/^(?:set-content|out-file)\s+(?:-(?:path|filepath)\s+)?("[^"]+"|'[^']+'|\S+)/i);
      if (target) {
        if (!writeFile(next, unquote(target[1]), xml.join("\n"))) return fail("Set-Content : Could not find a part of the path.");
        return ok();
      }
      return ok(xml);
    }
    const rows = al.rules.map((rule) => ({
      Collection: rule.collection,
      Action: rule.action,
      Type: rule.kind,
      User: rule.user,
      Rule: rule.name,
    }));
    if (rows.length === 0) return ok(["", "No AppLocker rules are configured."]);
    const modes = COLLECTIONS.map((collection) => `${padRight(collection, 8)}${al.modes[collection]}`);
    return ok([...table(rows, ["Collection", "Action", "Type", "User", "Rule"]), "Enforcement mode:", ...modes, ""]);
  }

  if (word === "test-applockerpolicy") {
    const paths = listOption(rest, "Path");
    if (paths.length === 0) return fail("Test-AppLockerPolicy : Cannot process command because of one or more missing mandatory parameters: Path.");
    const user = option(rest, "User") ?? "Everyone";
    const rows: Record<string, string>[] = [];
    for (const path of paths) {
      const file = fileAt(al, path);
      if (!file) return fail(`Test-AppLockerPolicy : Cannot find path '${path}' because it does not exist.`);
      const verdict = decide(al, file, /administrators/i.test(user));
      al.tested.push(file.path.toLowerCase());
      rows.push({ FilePath: file.path, PolicyDecision: verdict.decision, MatchingRule: verdict.rule });
    }
    return ok(table(rows, ["FilePath", "PolicyDecision", "MatchingRule"]));
  }

  return null;
}
