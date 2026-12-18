import { missingParam, padRight, psTermError } from "./format";
import { lookup, normalizePath } from "./fs";
import { parseCommand, tokenize } from "./parse";
import type { Action, FileServicesState, FsrmThreshold, FsrmValue, MachineState } from "./types";

// DFS Namespaces (the Dfsn cmdlets) and File Server Resource Manager (the Fsrm cmdlets). Only machines with
// state.fileServices use it. DFS Replication is not simulated, and there are no DFS Management or FSRM consoles.

export type FileServicesResult = { state: MachineState; lines: string[]; confirm?: { prompt: string; action: Action } };

const GIB = 1024 ** 3;

const LABELS: Record<string, string> = {
  "new-dfsnroot": "New-DfsnRoot",
  "get-dfsnroot": "Get-DfsnRoot",
  "set-dfsnroot": "Set-DfsnRoot",
  "new-dfsnfolder": "New-DfsnFolder",
  "get-dfsnfolder": "Get-DfsnFolder",
  "remove-dfsnfolder": "Remove-DfsnFolder",
  "get-dfsnfoldertarget": "Get-DfsnFolderTarget",
  "new-dfsnfoldertarget": "New-DfsnFolderTarget",
  "new-fsrmaction": "New-FsrmAction",
  "new-fsrmquotathreshold": "New-FsrmQuotaThreshold",
  "new-fsrmquotatemplate": "New-FsrmQuotaTemplate",
  "get-fsrmquotatemplate": "Get-FsrmQuotaTemplate",
  "new-fsrmquota": "New-FsrmQuota",
  "get-fsrmquota": "Get-FsrmQuota",
  "remove-fsrmquota": "Remove-FsrmQuota",
  "get-fsrmfilegroup": "Get-FsrmFileGroup",
  "new-fsrmfilescreen": "New-FsrmFileScreen",
  "get-fsrmfilescreen": "Get-FsrmFileScreen",
  "remove-fsrmfilescreen": "Remove-FsrmFileScreen",
};

// FSRM's built-in file groups, with the patterns the simulation shows for them.
export const FILE_GROUPS: Array<{ name: string; patterns: string[] }> = [
  { name: "Audio and Video Files", patterns: ["*.mp3", "*.mp4", "*.wav", "*.wma", "*.avi", "*.mkv"] },
  { name: "Backup Files", patterns: ["*.bak", "*.bck", "*.bkf"] },
  { name: "Compressed Files", patterns: ["*.zip", "*.7z", "*.rar", "*.cab"] },
  { name: "Executable Files", patterns: ["*.bat", "*.cmd", "*.com", "*.cpl", "*.exe", "*.msi", "*.scr", "*.vbs"] },
  { name: "Image Files", patterns: ["*.bmp", "*.gif", "*.jpg", "*.jpeg", "*.png", "*.tif"] },
  { name: "Office Files", patterns: ["*.doc", "*.docx", "*.xls", "*.xlsx", "*.ppt", "*.pptx"] },
  { name: "Text Files", patterns: ["*.txt", "*.asc", "*.text"] },
];

const FSRM_FEATURE = "FS-Resource-Manager";
const DFSN_FEATURE = "FS-DFS-Namespace";
const FORMAT_STAGE = /^\s*(format-table|ft|format-list|fl|out-host|out-string)\b/i;
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

type Parsed = NonNullable<ReturnType<typeof parseCommand>>;

function isFeatureInstalled(state: MachineState, name: string) {
  return state.features.some((feature) => eq(feature.name, name) && feature.installed);
}

export function defaultFileServices(): FileServicesState {
  return { roots: [], folders: [], templates: [], quotas: [], screens: [], values: {} };
}

const ASSIGN = /^\s*\$([A-Za-z_]\w*)\s*=\s*(.+)$/;

function firstToken(statement: string) {
  return (tokenize(statement.trim())[0] ?? "").toLowerCase();
}

export function isFileServicesStatement(state: MachineState, statement: string) {
  if (!state.fileServices) return false;
  const assigned = statement.match(ASSIGN);
  if (assigned) return ["new-fsrmaction", "new-fsrmquotathreshold"].includes(firstToken(assigned[2]));
  return firstToken(statement) in LABELS;
}

// ---- output ----------------------------------------------------------------------------------------

function table(headers: string[], rows: string[][]) {
  const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => row[index].length)));
  const line = (cells: string[]) => cells.map((cell, index) => (index === cells.length - 1 ? cell : padRight(cell, widths[index] + 1))).join("").trimEnd();
  return ["", line(headers), line(widths.map((width) => "-".repeat(width))), ...rows.map(line), ""];
}

function list(blocks: Array<Array<[string, string]>>) {
  const out: string[] = [];
  for (const fields of blocks) {
    const width = Math.max(...fields.map(([key]) => key.length));
    out.push("", ...fields.map(([key, value]) => `${key.padEnd(width)} : ${value}`));
  }
  return [...out, ""];
}

function confirmed(state: MachineState, next: MachineState, label: string, target: string): FileServicesResult {
  return {
    state,
    lines: ["", "Confirm", "Are you sure you want to perform this action?", `Performing the operation "${label}" on target "${target}".`, '[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"):'],
    confirm: { prompt: "confirm", action: { type: "replace", state: next } },
  };
}

function one(parsed: Parsed, names: string[], position?: number) {
  for (const name of names) {
    const value = parsed.named[name];
    if (value?.length) return value[0];
  }
  return position === undefined ? undefined : parsed.positional[position];
}

function many(parsed: Parsed, names: string[]) {
  for (const name of names) {
    const value = parsed.named[name];
    if (value?.length) return value;
  }
  return [];
}

function stripFormatting(statement: string) {
  const parts = statement.split("|");
  if (parts.length === 1) return { plain: statement, list: false, piped: false };
  if (!parts.slice(1).every((part) => FORMAT_STAGE.test(part))) return { plain: parts[0].trim(), list: false, piped: true };
  return { plain: parts[0].trim(), list: parts.slice(1).some((part) => /^\s*(format-list|fl)\b/i.test(part)), piped: false };
}

// 10GB, 500MB, 1TB or a plain number of bytes.
export function parseSize(raw: string) {
  const match = raw.trim().match(/^(\d+(?:\.\d+)?)\s*(b|kb|mb|gb|tb)?$/i);
  if (!match) return null;
  const unit = (match[2] ?? "b").toLowerCase();
  const factor = { b: 1, kb: 1024, mb: 1024 ** 2, gb: GIB, tb: 1024 ** 4 }[unit as "b"];
  const bytes = Math.round(Number(match[1]) * factor);
  return bytes > 0 ? bytes : null;
}

function sizeText(bytes: number) {
  return String(bytes);
}

function bool(value: string | undefined) {
  if (value === undefined) return null;
  if (/^\$?true$|^1$/i.test(value)) return true;
  if (/^\$?false$|^0$/i.test(value)) return false;
  return null;
}

// ---- DFS paths -------------------------------------------------------------------------------------

function splitUnc(path: string) {
  const match = path.match(/^\\\\([^\\]+)\\([^\\]+)((?:\\[^\\]+)*)\\?$/);
  return match ? { server: match[1], share: match[2], rest: match[3] } : null;
}

function isLocalServer(state: MachineState, name: string) {
  return eq(name, state.hostname) || eq(name, `${state.hostname}.${state.domain}`);
}

function sameDomain(state: MachineState, name: string) {
  return eq(name, state.domain) || eq(name, state.domain.split(".")[0]);
}

function canonical(path: string) {
  return path.replace(/\\+$/, "");
}

function rootOf(fileServices: FileServicesState, path: string) {
  return fileServices.roots.find((root) => eq(root.path, path)) ?? null;
}

function folderOf(fileServices: FileServicesState, path: string) {
  return fileServices.folders.find((folder) => eq(folder.path, path)) ?? null;
}

// A target is \\server\share on this machine: the share must exist. Other servers are not reachable in the simulation.
function targetProblem(state: MachineState, target: string) {
  const unc = splitUnc(target);
  if (!unc || unc.rest) return `The target path "${target}" is not valid. Use the form \\\\server\\share.`;
  if (!isLocalServer(state, unc.server)) return `Cannot reach the target server "${unc.server}". The network path was not found.`;
  const shares = state.sharing?.shares ?? [];
  if (!shares.some((share) => eq(share.name, unc.share))) return `The folder target "${target}" does not exist. Share the folder first with New-SmbShare.`;
  return null;
}

// ---- cmdlets ---------------------------------------------------------------------------------------

export function fileServicesStatement(state: MachineState, statement: string): FileServicesResult | null {
  if (!isFileServicesStatement(state, statement)) return null;
  const assigned = statement.match(ASSIGN);
  if (assigned) return assign(state, assigned[1], assigned[2]);
  const stripped = stripFormatting(statement);
  const parsed = parseCommand(stripped.plain);
  if (!parsed) return null;
  const label = LABELS[parsed.command];
  const needed = parsed.command.includes("dfsn") ? DFSN_FEATURE : FSRM_FEATURE;
  if (!isFeatureInstalled(state, needed)) return { state, lines: [psTermError(label)] };
  const result = cmdlet(state, parsed, stripped.list, /-confirm:\s*\$false/i.test(statement));
  if (stripped.piped && result.state === state && result.lines.length > 0 && !result.lines[0].startsWith(`${label} :`)) {
    return { state, lines: ["The simulation shows these cmdlets' output as the cmdlet prints it. Run the cmdlet on its own, without the pipeline."] };
  }
  return result;
}

function describeValue(value: FsrmValue) {
  return value.kind === "action" ? value.text : `Threshold ${value.percentage}%`;
}

function resolveValues(state: MachineState, tokens: string[]): { values: FsrmValue[] } | { error: string } {
  const values: FsrmValue[] = [];
  for (const token of tokens) {
    if (token === ",") continue;
    const name = token.replace(/^\$/, "");
    const found = token.startsWith("$") ? Object.entries(state.fileServices!.values).find(([key]) => eq(key, name)) : undefined;
    if (!found) return { error: `Cannot bind argument to the parameter because the value "${token}" is not a variable that holds an FSRM object. Create it first, for example $warn = New-FsrmAction ...` };
    values.push(found[1]);
  }
  return { values };
}

function assign(state: MachineState, name: string, inner: string): FileServicesResult {
  const parsed = parseCommand(inner.trim());
  if (!parsed) return { state, lines: [] };
  const label = LABELS[parsed.command];
  if (!isFeatureInstalled(state, FSRM_FEATURE)) return { state, lines: [psTermError(label)] };
  const fail = (text: string): FileServicesResult => ({ state, lines: [`${label} : ${text}`] });
  let value: FsrmValue;
  if (parsed.command === "new-fsrmaction") {
    const type = one(parsed, ["type"]);
    if (!type) return { state, lines: [missingParam(label, "Type")] };
    const found = ["Email", "Event", "Command", "Report"].find((item) => eq(item, type));
    if (!found) return fail(`Cannot validate argument on parameter 'Type'. The argument "${type}" does not belong to the set "Email,Event,Command,Report" specified by the ValidateSet attribute.`);
    if (found === "Event") {
      const eventType = one(parsed, ["eventtype"]);
      if (!eventType) return fail("The EventType parameter is required for an Event action. Use Information, Warning or Error.");
      const kind = ["Information", "Warning", "Error"].find((item) => eq(item, eventType));
      if (!kind) return fail(`Cannot validate argument on parameter 'EventType'. The argument "${eventType}" does not belong to the set "None,Information,Warning,Error" specified by the ValidateSet attribute.`);
      value = { kind: "action", text: `Event ${kind}` };
    } else value = { kind: "action", text: found };
  } else {
    const percentage = one(parsed, ["percentage"]);
    if (!percentage) return { state, lines: [missingParam(label, "Percentage")] };
    if (!/^\d+$/.test(percentage) || Number(percentage) < 0 || Number(percentage) > 250) return fail(`Cannot validate argument on parameter 'Percentage'. The percentage must be a whole number from 0 to 250, but "${percentage}" was given.`);
    const tokens = tokenize(inner);
    const at = tokens.findIndex((token) => /^-action$/i.test(token));
    const resolved = at === -1 ? { values: [] as FsrmValue[] } : resolveValues(state, tokens.slice(at + 1).filter((token, index, all) => (index === 0 || all[index - 1] === ",") && token !== ","));
    if ("error" in resolved) return fail(resolved.error);
    value = { kind: "threshold", percentage: Number(percentage), actions: resolved.values.filter((item) => item.kind === "action").map(describeValue) };
  }
  const next = structuredClone(state);
  const values = next.fileServices!.values;
  for (const key of Object.keys(values)) if (eq(key, name)) delete values[key];
  values[name] = value;
  return { state: next, lines: [] };
}

function thresholdsFrom(state: MachineState, parsed: Parsed, statement: string): { thresholds: FsrmThreshold[] } | { error: string } {
  const tokens = tokenize(statement);
  const at = tokens.findIndex((token) => /^-threshold$/i.test(token));
  if (at === -1) return { thresholds: [] };
  const named = tokens.slice(at + 1).filter((token, index, all) => (index === 0 || all[index - 1] === ",") && token !== ",");
  const resolved = resolveValues(state, named);
  if ("error" in resolved) return { error: resolved.error };
  const thresholds: FsrmThreshold[] = [];
  for (const value of resolved.values) {
    if (value.kind !== "threshold") return { error: "Cannot bind parameter 'Threshold'. The value is an action, not a threshold. Make one with New-FsrmQuotaThreshold." };
    thresholds.push({ percentage: value.percentage, actions: value.actions });
  }
  return { thresholds };
}

function thresholdText(items: FsrmThreshold[]) {
  return items.length ? `{${items.map((item) => `MSFT_FSRMQuotaThreshold (Percentage = ${item.percentage})`).join(", ")}}` : "{}";
}

function rootRow(root: FileServicesState["roots"][number]) {
  const properties = root.abe ? "{Site Costing, Insite Referrals, AccessBased Enumeration}" : "{Site Costing, Insite Referrals}";
  return [root.path, root.type, properties, "300", "Online"];
}

function cmdlet(state: MachineState, parsed: Parsed, asList: boolean, noConfirm: boolean): FileServicesResult {
  const command = parsed.command;
  const label = LABELS[command];
  const services = state.fileServices!;
  const fail = (text: string): FileServicesResult => ({ state, lines: [`${label} : ${text}`] });
  const missing = (name: string) => ({ state, lines: [missingParam(label, name)] });
  const force = parsed.switches.has("force") || noConfirm;
  const statementText = parsed.args.join(" ");

  // ---- DFS Namespaces ----
  if (command === "new-dfsnroot") {
    const path = one(parsed, ["path"], 0);
    const target = one(parsed, ["targetpath"]);
    const type = one(parsed, ["type"]);
    if (!path) return missing("Path");
    if (!target) return missing("TargetPath");
    if (!type) return missing("Type");
    const kind = ["DomainV2", "Standalone"].find((item) => eq(item, type));
    if (!kind) return fail(`Cannot validate argument on parameter 'Type'. The argument "${type}" does not belong to the set "Standalone,DomainV2" specified by the ValidateSet attribute.`);
    const unc = splitUnc(path);
    if (!unc || unc.rest) return fail(`The namespace path "${path}" is not valid. Use the form \\\\domain\\namespace or \\\\server\\namespace.`);
    if (kind === "DomainV2" && !sameDomain(state, unc.server)) return fail(`The domain "${unc.server}" could not be found. A domain-based namespace path starts with \\\\${state.domain}\\.`);
    if (kind === "Standalone" && !isLocalServer(state, unc.server)) return fail(`A stand-alone namespace path must start with this server's name, \\\\${state.hostname}\\.`);
    const problem = targetProblem(state, target);
    if (problem) return fail(problem);
    if (rootOf(services, canonical(path))) return fail(`The namespace "${path}" already exists.`);
    const abe = bool(one(parsed, ["enableaccessbasedenumeration"])) ?? false;
    const next = structuredClone(state);
    const root = { path: canonical(path), type: kind as "DomainV2" | "Standalone", targets: [canonical(target)], abe };
    next.fileServices!.roots.push(root);
    return { state: next, lines: table(["Path", "Type", "Properties", "TimeToLiveSec", "State"], [rootRow(root)]) };
  }

  if (command === "get-dfsnroot") {
    const path = one(parsed, ["path"], 0);
    const rows = path ? services.roots.filter((root) => eq(root.path, canonical(path))) : services.roots;
    if (path && rows.length === 0) return fail(`Cannot find the namespace "${path}". Check the path and try again.`);
    if (asList) return { state, lines: list(rows.map((root) => [["Path", root.path], ["Type", root.type], ["EnableAccessBasedEnumeration", root.abe ? "True" : "False"], ["TimeToLiveSec", "300"], ["State", "Online"]])) };
    return { state, lines: rows.length ? table(["Path", "Type", "Properties", "TimeToLiveSec", "State"], rows.map(rootRow)) : [] };
  }

  if (command === "set-dfsnroot") {
    const path = one(parsed, ["path"], 0);
    if (!path) return missing("Path");
    const root = rootOf(services, canonical(path));
    if (!root) return fail(`Cannot find the namespace "${path}". Check the path and try again.`);
    const raw = one(parsed, ["enableaccessbasedenumeration"]);
    const abe = bool(raw);
    if (raw !== undefined && abe === null) return fail(`Cannot process argument transformation on parameter 'EnableAccessBasedEnumeration'. Cannot convert value "${raw}" to type "System.Boolean". Use $true or $false.`);
    const next = structuredClone(state);
    if (abe !== null) rootOf(next.fileServices!, canonical(path))!.abe = abe;
    return { state: next, lines: table(["Path", "Type", "Properties", "TimeToLiveSec", "State"], [rootRow(rootOf(next.fileServices!, canonical(path))!)]) };
  }

  if (command === "new-dfsnfolder" || command === "new-dfsnfoldertarget") {
    const path = one(parsed, ["path"], 0);
    const target = one(parsed, ["targetpath"]);
    if (!path) return missing("Path");
    if (!target) return missing("TargetPath");
    const unc = splitUnc(path);
    if (!unc || !unc.rest) return fail(`The folder path "${path}" is not valid. Use the form \\\\${state.domain}\\Namespace\\Folder.`);
    const rootPath = `\\\\${unc.server}\\${unc.share}`;
    if (!rootOf(services, rootPath)) return fail(`The namespace "${rootPath}" does not exist. Create it with New-DfsnRoot first.`);
    const problem = targetProblem(state, target);
    if (problem) return fail(problem);
    const existing = folderOf(services, canonical(path));
    const next = structuredClone(state);
    if (command === "new-dfsnfolder") {
      if (existing) return fail(`The folder "${path}" already exists in the namespace.`);
      next.fileServices!.folders.push({ path: canonical(path), targets: [canonical(target)] });
      return { state: next, lines: table(["Path", "TimeToLiveSec", "State", "Properties", "Description"], [[canonical(path), "300", "Online", "{Target Failback}", ""]]).map((line) => line.trimEnd()) };
    }
    if (!existing) return fail(`The folder "${path}" does not exist in the namespace.`);
    if (existing.targets.some((item) => eq(item, canonical(target)))) return fail(`The folder target "${target}" already exists.`);
    folderOf(next.fileServices!, canonical(path))!.targets.push(canonical(target));
    return { state: next, lines: table(["Path", "TargetPath", "State", "ReferralPriorityClass", "ReferralPriorityRank"], [[canonical(path), canonical(target), "Online", "sitecost-normal", "0"]]) };
  }

  if (command === "get-dfsnfolder") {
    const path = one(parsed, ["path"], 0);
    let rows = services.folders;
    if (path) {
      const wildcard = path.match(/^(.*)\\\*$/);
      rows = wildcard ? rows.filter((folder) => folder.path.toLowerCase().startsWith(`${canonical(wildcard[1]).toLowerCase()}\\`)) : rows.filter((folder) => eq(folder.path, canonical(path)));
      if (!wildcard && rows.length === 0) return fail(`Cannot find the folder "${path}" in any namespace. Check the path and try again.`);
    }
    if (asList) return { state, lines: list(rows.map((folder) => [["Path", folder.path], ["State", "Online"], ["TimeToLiveSec", "300"]])) };
    return { state, lines: rows.length ? table(["Path", "TimeToLiveSec", "State", "Properties", "Description"], rows.map((folder) => [folder.path, "300", "Online", "{Target Failback}", ""])).map((line) => line.trimEnd()) : [] };
  }

  if (command === "remove-dfsnfolder") {
    const path = one(parsed, ["path"], 0);
    if (!path) return missing("Path");
    if (!folderOf(services, canonical(path))) return fail(`Cannot find the folder "${path}" in any namespace. Check the path and try again.`);
    const next = structuredClone(state);
    next.fileServices!.folders = next.fileServices!.folders.filter((folder) => !eq(folder.path, canonical(path)));
    return force ? { state: next, lines: [] } : confirmed(state, next, label, canonical(path));
  }

  if (command === "get-dfsnfoldertarget") {
    const path = one(parsed, ["path"], 0);
    if (!path) return missing("Path");
    const folder = folderOf(services, canonical(path));
    if (!folder) return fail(`Cannot find the folder "${path}" in any namespace. Check the path and try again.`);
    return { state, lines: table(["Path", "TargetPath", "State", "ReferralPriorityClass", "ReferralPriorityRank"], folder.targets.map((target) => [folder.path, target, "Online", "sitecost-normal", "0"])) };
  }

  // ---- FSRM ----
  if (command === "new-fsrmaction" || command === "new-fsrmquotathreshold") {
    return fail(`The object this cmdlet creates is only useful in a variable. Write it as $name = ${label} ... and pass the variable to the cmdlet that uses it.`);
  }

  if (command === "get-fsrmfilegroup") {
    const name = one(parsed, ["name"], 0);
    const rows = name ? FILE_GROUPS.filter((group) => eq(group.name, name)) : FILE_GROUPS;
    if (name && rows.length === 0) return fail(`The file group "${name}" was not found.`);
    return { state, lines: table(["Name", "IncludePattern"], rows.map((group) => [group.name, `{${group.patterns.join(", ")}}`])) };
  }

  if (command === "new-fsrmquotatemplate") {
    const name = one(parsed, ["name"], 0);
    const sizeRaw = one(parsed, ["size"]);
    if (!name) return missing("Name");
    if (services.templates.some((item) => eq(item.name, name))) return fail(`A quota template named "${name}" already exists.`);
    let size = 0;
    if (sizeRaw !== undefined) {
      const parsedSize = parseSize(sizeRaw);
      if (!parsedSize) return fail(`Cannot bind parameter 'Size'. Cannot convert value "${sizeRaw}" to a size. Use a number of bytes or a value such as 10GB.`);
      size = parsedSize;
    } else return missing("Size");
    const found = thresholdsFrom(state, parsed, statementText);
    if ("error" in found) return fail(found.error);
    const next = structuredClone(state);
    const template = { name, size, softLimit: parsed.switches.has("softlimit"), thresholds: found.thresholds, description: one(parsed, ["description"]) ?? "" };
    next.fileServices!.templates.push(template);
    return { state: next, lines: templateLines([template]) };
  }

  if (command === "get-fsrmquotatemplate") {
    const name = one(parsed, ["name"], 0);
    const rows = name ? services.templates.filter((item) => eq(item.name, name)) : services.templates;
    if (name && rows.length === 0) return fail(`No quota template named "${name}" exists.`);
    return { state, lines: rows.length ? templateLines(rows) : [] };
  }

  if (command === "new-fsrmquota") {
    const path = one(parsed, ["path"], 0);
    if (!path) return missing("Path");
    const full = normalizePath(path, "C:\\");
    const found = lookup(state.fs, full);
    if (!found.node || found.node.type !== "directory") return fail(`The path "${path}" does not exist or is not a folder.`);
    if (services.quotas.some((item) => eq(item.path, found.path))) return fail(`A quota already exists on "${found.path}".`);
    const templateName = one(parsed, ["template"]);
    const sizeRaw = one(parsed, ["size"]);
    let quota: FileServicesState["quotas"][number];
    if (templateName) {
      const template = services.templates.find((item) => eq(item.name, templateName));
      if (!template) return fail(`The quota template "${templateName}" does not exist.`);
      quota = { path: found.path, template: template.name, size: sizeRaw ? (parseSize(sizeRaw) ?? template.size) : template.size, softLimit: template.softLimit, thresholds: template.thresholds.map((item) => ({ ...item })) };
    } else {
      if (!sizeRaw) return fail("Give the quota a size with -Size, or apply a template with -Template.");
      const bytes = parseSize(sizeRaw);
      if (!bytes) return fail(`Cannot bind parameter 'Size'. Cannot convert value "${sizeRaw}" to a size. Use a number of bytes or a value such as 10GB.`);
      const thresholds = thresholdsFrom(state, parsed, statementText);
      if ("error" in thresholds) return fail(thresholds.error);
      quota = { path: found.path, template: "", size: bytes, softLimit: parsed.switches.has("softlimit"), thresholds: thresholds.thresholds };
    }
    const next = structuredClone(state);
    next.fileServices!.quotas.push(quota);
    return { state: next, lines: quotaLines([quota]) };
  }

  if (command === "get-fsrmquota") {
    const path = one(parsed, ["path"], 0);
    const rows = path ? services.quotas.filter((item) => eq(item.path, normalizePath(path, "C:\\"))) : services.quotas;
    if (path && rows.length === 0) return fail(`No quota exists on "${path}".`);
    return { state, lines: rows.length ? quotaLines(rows) : [] };
  }

  if (command === "remove-fsrmquota") {
    const path = one(parsed, ["path"], 0);
    if (!path) return missing("Path");
    const full = normalizePath(path, "C:\\");
    if (!services.quotas.some((item) => eq(item.path, full))) return fail(`No quota exists on "${path}".`);
    const next = structuredClone(state);
    next.fileServices!.quotas = next.fileServices!.quotas.filter((item) => !eq(item.path, full));
    return force ? { state: next, lines: [] } : confirmed(state, next, label, full);
  }

  if (command === "new-fsrmfilescreen") {
    const path = one(parsed, ["path"], 0);
    if (!path) return missing("Path");
    const groups = many(parsed, ["includegroup"]);
    if (groups.length === 0) return missing("IncludeGroup");
    const full = normalizePath(path, "C:\\");
    const found = lookup(state.fs, full);
    if (!found.node || found.node.type !== "directory") return fail(`The path "${path}" does not exist or is not a folder.`);
    if (services.screens.some((item) => eq(item.path, found.path))) return fail(`A file screen already exists on "${found.path}".`);
    const resolved: string[] = [];
    for (const group of groups) {
      const known = FILE_GROUPS.find((item) => eq(item.name, group));
      if (!known) return fail(`The file group "${group}" does not exist. Run Get-FsrmFileGroup to see the names.`);
      resolved.push(known.name);
    }
    const next = structuredClone(state);
    const screen = { path: found.path, includeGroups: resolved, active: parsed.switches.has("active") };
    next.fileServices!.screens.push(screen);
    return { state: next, lines: screenLines([screen]) };
  }

  if (command === "get-fsrmfilescreen") {
    const path = one(parsed, ["path"], 0);
    const rows = path ? services.screens.filter((item) => eq(item.path, normalizePath(path, "C:\\"))) : services.screens;
    if (path && rows.length === 0) return fail(`No file screen exists on "${path}".`);
    return { state, lines: rows.length ? screenLines(rows) : [] };
  }

  // remove-fsrmfilescreen
  const path = one(parsed, ["path"], 0);
  if (!path) return missing("Path");
  const full = normalizePath(path, "C:\\");
  if (!services.screens.some((item) => eq(item.path, full))) return fail(`No file screen exists on "${path}".`);
  const next = structuredClone(state);
  next.fileServices!.screens = next.fileServices!.screens.filter((item) => !eq(item.path, full));
  return force ? { state: next, lines: [] } : confirmed(state, next, label, full);
}

function templateLines(rows: FileServicesState["templates"]) {
  return list(rows.map((item) => [["Description", item.description], ["Name", item.name], ["Size", sizeText(item.size)], ["SoftLimit", item.softLimit ? "True" : "False"], ["Threshold", thresholdText(item.thresholds)]]));
}

function quotaLines(rows: FileServicesState["quotas"]) {
  return list(rows.map((item) => [["Disabled", "False"], ["MatchesTemplate", item.template ? "True" : "False"], ["Path", item.path], ["Size", sizeText(item.size)], ["SoftLimit", item.softLimit ? "True" : "False"], ["Template", item.template], ["Threshold", thresholdText(item.thresholds)], ["Usage", "0"]]));
}

function screenLines(rows: FileServicesState["screens"]) {
  return list(rows.map((item) => [["Active", item.active ? "True" : "False"], ["IncludeGroup", `{${item.includeGroups.join(", ")}}`], ["Path", item.path], ["Template", ""]]));
}
