import { padLeft, padRight, wildMatch } from "./format";
import type { MachineState, Process } from "./types";

// Process commands: Get-Process and its pipeline, Stop-Process, tasklist and taskkill.
// Every function returns the lines to print and the pids to stop. The shell applies the stop actions.

export type ProcResult = { lines: string[]; stop: number[] };

const none = (...lines: string[]): ProcResult => ({ lines, stop: [] });

export function hasProcesses(state: MachineState) {
  return Array.isArray(state.processes) && state.processes.length > 0;
}

function stripExe(name: string) {
  return name.replace(/\.exe$/i, "");
}

function byName(list: Process[], pattern: string) {
  return list.filter((item) => wildMatch(stripExe(pattern), item.name) || item.name.toLowerCase() === stripExe(pattern).toLowerCase());
}

// Split a PowerShell line on pipes that are outside quotes and braces.
export function splitPipeline(statement: string): string[] {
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
    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;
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

type Args = { positional: string[]; named: Record<string, string>; flags: Set<string> };

const VALUE_PARAMS = new Set(["name", "id", "first", "last", "property", "inputobject"]);

function parseArgs(words: string[]): Args {
  const result: Args = { positional: [], named: {}, flags: new Set() };
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (word.startsWith("-") && word.length > 1 && !/^-\d/.test(word)) {
      const key = word.slice(1).toLowerCase();
      if (VALUE_PARAMS.has(key) && words[index + 1] !== undefined) {
        result.named[key] = words[index + 1];
        index += 1;
      } else result.flags.add(key);
    } else result.positional.push(word);
  }
  return result;
}

function words(statement: string) {
  const out: string[] = [];
  const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g;
  for (const match of statement.matchAll(pattern)) out.push(match[1] ?? match[2] ?? match[3]);
  return out;
}

const PROPERTIES: Record<string, (item: Process) => number | string> = {
  cpu: (item) => item.cpuSeconds,
  id: (item) => item.pid,
  pid: (item) => item.pid,
  ws: (item) => item.ws,
  workingset: (item) => item.ws * 1024,
  pm: (item) => item.pm,
  handles: (item) => item.handles,
  name: (item) => item.name.toLowerCase(),
  processname: (item) => item.name.toLowerCase(),
};

function listLines(list: Process[], user: boolean) {
  if (user) {
    const lines = ["", `${padLeft("Handles", 7)}  ${padLeft("WS(K)", 9)} ${padLeft("CPU(s)", 8)} ${padLeft("Id", 6)} ${padRight("UserName", 24)}ProcessName`, `${padLeft("-------", 7)}  ${padLeft("-----", 9)} ${padLeft("------", 8)} ${padLeft("--", 6)} ${padRight("--------", 24)}-----------`];
    for (const item of list) lines.push(`${padLeft(String(item.handles), 7)}  ${padLeft(String(item.ws), 9)} ${padLeft(item.cpuSeconds.toFixed(2), 8)} ${padLeft(String(item.pid), 6)} ${padRight(item.user, 24)}${item.name}`);
    return lines;
  }
  const lines = ["", "Handles  NPM(K)    PM(K)      WS(K) CPU(s)     Id SI ProcessName", "-------  ------    -----      ----- ------     -- -- -----------"];
  for (const item of list) {
    lines.push(`${padLeft(String(item.handles), 7)}  ${padLeft(String(item.npm), 6)}  ${padLeft(String(item.pm), 7)}  ${padLeft(String(item.ws), 9)} ${padLeft(item.cpuSeconds.toFixed(2), 6)} ${padLeft(String(item.pid), 6)} ${padLeft(String(item.session), 2)} ${item.name}`);
  }
  return lines;
}

const NAME_MISSING = (name: string) => `Get-Process : Cannot find a process with the name "${name}". Verify the process name and call the cmdlet again.`;

// The first stage of a pipeline: Get-Process [-Name x] [-Id n] [-IncludeUserName].
function getProcess(state: MachineState, statement: string): { list: Process[]; error?: string; user: boolean } {
  const args = parseArgs(words(statement).slice(1));
  const all = state.processes ?? [];
  const user = args.flags.has("includeusername");
  const name = args.named.name ?? (args.positional[0] && !/^\d+$/.test(args.positional[0]) ? args.positional[0] : undefined);
  const id = args.named.id;
  if (id !== undefined) {
    const found = all.filter((item) => String(item.pid) === id);
    if (found.length === 0) return { list: [], user, error: `Get-Process : Cannot find a process with the process identifier ${id}.` };
    return { list: found, user };
  }
  if (name !== undefined) {
    const found = byName(all, name);
    if (found.length === 0) return { list: [], user, error: NAME_MISSING(name) };
    return { list: found, user };
  }
  return { list: [...all].sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.pid - b.pid), user };
}

function whereStage(list: Process[], stage: string): Process[] | string {
  const body = stage.replace(/^(where-object|where|\?)\s*/i, "").trim();
  const match = body.match(/^\{?\s*\$_\.(\w+)\s+-(gt|ge|lt|le|eq|ne|like|notlike)\s+(?:"([^"]*)"|'([^']*)'|(\S+?))\s*\}?$/i) ?? body.match(/^(\w+)\s+-(gt|ge|lt|le|eq|ne|like|notlike)\s+(?:"([^"]*)"|'([^']*)'|(\S+))$/i);
  if (!match) return "Where-Object : The filter is not supported here. Use { $_.CPU -gt 100 } or Where-Object CPU -gt 100.";
  const property = PROPERTIES[match[1].toLowerCase()];
  if (!property) return `Where-Object : The property '${match[1]}' cannot be found on this object.`;
  const operator = match[2].toLowerCase();
  const raw = match[3] ?? match[4] ?? match[5];
  return list.filter((item) => {
    const left = property(item);
    if (operator === "like" || operator === "notlike") {
      const hit = wildMatch(raw, String(left));
      return operator === "like" ? hit : !hit;
    }
    const right = typeof left === "number" ? Number(raw) : raw.toLowerCase();
    if (operator === "eq") return left === right;
    if (operator === "ne") return left !== right;
    if (typeof left !== "number" || Number.isNaN(right as number)) return false;
    if (operator === "gt") return left > (right as number);
    if (operator === "ge") return left >= (right as number);
    if (operator === "lt") return left < (right as number);
    return left <= (right as number);
  });
}

function sortStage(list: Process[], stage: string): Process[] | string {
  const args = parseArgs(words(stage).slice(1));
  const key = (args.named.property ?? args.positional[0] ?? "").toLowerCase();
  const property = PROPERTIES[key];
  if (!property) return key ? `Sort-Object : The property "${args.named.property ?? args.positional[0]}" cannot be found.` : "Sort-Object : Provide a property to sort by, for example CPU.";
  const direction = args.flags.has("descending") || args.flags.has("desc") ? -1 : 1;
  return [...list].sort((a, b) => {
    const left = property(a);
    const right = property(b);
    const order = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right));
    return order * direction;
  });
}

function selectStage(list: Process[], stage: string): Process[] {
  const args = parseArgs(words(stage).slice(1));
  const first = Number(args.named.first);
  const last = Number(args.named.last);
  if (Number.isInteger(first) && first >= 0) return list.slice(0, first);
  if (Number.isInteger(last) && last >= 0) return last === 0 ? [] : list.slice(-last);
  return list;
}

function stopFailure(item: Process): string | null {
  if (item.protected) return `Stop-Process : Cannot stop process "${item.name} (${item.pid})" because of the following error: Access is denied`;
  return null;
}

function stopStage(list: Process[]): ProcResult {
  if (list.length === 0) return none();
  const lines: string[] = [];
  const stop: number[] = [];
  for (const item of list) {
    const problem = stopFailure(item);
    if (problem) lines.push(problem);
    else stop.push(item.pid);
  }
  return { lines, stop };
}

// Stop-Process -Id n | -Name x | n, used on its own.
function stopProcess(state: MachineState, statement: string): ProcResult {
  const args = parseArgs(words(statement).slice(1));
  const all = state.processes ?? [];
  const id = args.named.id ?? (args.positional[0] && /^\d+$/.test(args.positional[0]) ? args.positional[0] : undefined);
  const name = args.named.name ?? (args.positional[0] && !/^\d+$/.test(args.positional[0]) ? args.positional[0] : undefined);
  if (id === undefined && name === undefined) return none("Stop-Process : Cannot process command because of one or more missing mandatory parameters: Id.");
  if (id !== undefined) {
    const found = all.find((item) => String(item.pid) === id);
    if (!found) return none(`Stop-Process : Cannot find a process with the process identifier ${id}.`);
    return stopStage([found]);
  }
  const found = byName(all, name as string);
  if (found.length === 0) return none(`Stop-Process : Cannot find a process with the name "${name}". Verify the process name and call the cmdlet again.`);
  return stopStage(found);
}

function isProcessPipeline(stages: string[]) {
  return /^(get-process|gps|ps)$/i.test(words(stages[0])[0] ?? "");
}

// Handles `Get-Process ...`, `... | Sort-Object ...`, `... | Select-Object -First n`, `... | Where-Object ...` and `... | Stop-Process`.
// Returns null when the statement is not about processes, so the shell can handle it another way.
export function powershellProcess(state: MachineState, statement: string): ProcResult | null {
  if (!hasProcesses(state)) return null;
  const stages = splitPipeline(statement);
  const head = (words(stages[0])[0] ?? "").toLowerCase();
  if (stages.length === 1 && head === "stop-process") return stopProcess(state, statement);
  if (!isProcessPipeline(stages)) return null;
  const first = getProcess(state, stages[0]);
  if (first.error) return none(first.error);
  let list = first.list;
  const user = first.user;
  for (const stage of stages.slice(1)) {
    const verb = (words(stage)[0] ?? "").toLowerCase();
    if (verb === "sort-object" || verb === "sort") {
      const sorted = sortStage(list, stage);
      if (typeof sorted === "string") return none(sorted);
      list = sorted;
    } else if (verb === "select-object" || verb === "select") list = selectStage(list, stage);
    else if (verb === "where-object" || verb === "where" || verb === "?") {
      const filtered = whereStage(list, stage);
      if (typeof filtered === "string") return none(filtered);
      list = filtered;
    } else if (verb === "stop-process" || verb === "kill") return stopStage(list);
    else if (verb === "format-table" || verb === "ft" || verb === "format-list" || verb === "out-host") continue;
    else return none(`${words(stage)[0]} : The term '${words(stage)[0]}' is not supported after Get-Process in this simulator.`);
  }
  return none(...(list.length ? listLines(list, user) : []));
}

// ---- cmd ----

function imageName(item: Process) {
  return /\.exe$/i.test(item.name) ? item.name : `${item.name}.exe`;
}

function sessionName(item: Process) {
  return item.session === 0 ? "Services" : "Console";
}

function filterMatches(list: Process[], filters: string[]) {
  return list.filter((item) =>
    filters.every((filter) => {
      const match = filter.match(/^\s*(\w+)\s+(eq|ne)\s+(.+?)\s*$/i);
      if (!match) return true;
      const field = match[1].toLowerCase();
      const value = match[3].replace(/^["']|["']$/g, "");
      const hit = field === "imagename" ? imageName(item).toLowerCase() === value.toLowerCase() : field === "pid" ? String(item.pid) === value : field === "username" ? item.user.toLowerCase() === value.toLowerCase() : true;
      return match[2].toLowerCase() === "eq" ? hit : !hit;
    }),
  );
}

function cmdArgs(args: string[]) {
  const flags = new Set<string>();
  const values: Record<string, string[]> = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith("/")) continue;
    const key = arg.slice(1).toLowerCase();
    if (["fi", "pid", "im", "s", "u", "p"].includes(key)) {
      (values[key] ??= []).push(args[index + 1] ?? "");
      index += 1;
    } else flags.add(key);
  }
  return { flags, values };
}

export function tasklistCommand(state: MachineState, args: string[]): ProcResult {
  if (!hasProcesses(state)) return none("ERROR: Unable to read the process list.");
  const { flags, values } = cmdArgs(args);
  const list = filterMatches([...(state.processes ?? [])].sort((a, b) => a.pid - b.pid), values.fi ?? []);
  if (list.length === 0) return none("INFO: No tasks are running which match the specified criteria.");
  if (flags.has("svc")) {
    const lines = ["", `${padRight("Image Name", 25)} ${padLeft("PID", 8)} Services`, `${"=".repeat(25)} ${"=".repeat(8)} ${"=".repeat(28)}`];
    for (const item of list) lines.push(`${padRight(imageName(item), 25)} ${padLeft(String(item.pid), 8)} ${item.services.length ? item.services.join(",") : "N/A"}`);
    return none(...lines);
  }
  const lines = ["", `${padRight("Image Name", 25)} ${padLeft("PID", 8)} ${padRight("Session Name", 16)} ${padLeft("Session#", 11)} ${padLeft("Mem Usage", 12)}`, `${"=".repeat(25)} ${"=".repeat(8)} ${"=".repeat(16)} ${"=".repeat(11)} ${"=".repeat(12)}`];
  for (const item of list) lines.push(`${padRight(imageName(item), 25)} ${padLeft(String(item.pid), 8)} ${padRight(sessionName(item), 16)} ${padLeft(String(item.session), 11)} ${padLeft(`${item.ws.toLocaleString("en-US")} K`, 12)}`);
  return none(...lines);
}

export function taskkillCommand(state: MachineState, args: string[]): ProcResult {
  if (!hasProcesses(state)) return none("ERROR: Unable to terminate processes here.");
  const { flags, values } = cmdArgs(args);
  const force = flags.has("f");
  const targets = [...(values.pid ?? []), ...(values.im ?? [])];
  if (targets.length === 0) return none("ERROR: Invalid syntax. Neither /FI nor /PID nor /IM is specified.", 'Type "TASKKILL /?" for usage.');
  const lines: string[] = [];
  const stop: number[] = [];
  const all = state.processes ?? [];
  const finish = (item: Process, label: string) => {
    if (item.protected) {
      lines.push(`ERROR: The process "${imageName(item)}" with PID ${item.pid} could not be terminated.`, "Reason: Access is denied.");
      return;
    }
    if (item.forceOnly && !force) {
      lines.push(`ERROR: The process "${imageName(item)}" with PID ${item.pid} could not be terminated.`, "Reason: This process can only be terminated forcefully (with /F option).");
      return;
    }
    stop.push(item.pid);
    lines.push(force ? `SUCCESS: The process ${label} has been terminated.` : `SUCCESS: Sent termination signal to the process ${label}.`);
  };
  for (const pid of values.pid ?? []) {
    if (!/^\d+$/.test(pid)) {
      lines.push(`ERROR: Invalid argument/option - '${pid}'.`, 'Type "TASKKILL /?" for usage.');
      continue;
    }
    const item = all.find((entry) => String(entry.pid) === pid);
    if (!item) lines.push(`ERROR: The process "${pid}" not found.`);
    else finish(item, `with PID ${item.pid}`);
  }
  for (const name of values.im ?? []) {
    const found = all.filter((entry) => imageName(entry).toLowerCase() === (/\.exe$/i.test(name) ? name : `${name}.exe`).toLowerCase());
    if (found.length === 0) lines.push(`ERROR: The process "${name}" not found.`);
    for (const item of found) finish(item, `"${imageName(item)}" with PID ${item.pid}`);
  }
  return { lines, stop };
}
