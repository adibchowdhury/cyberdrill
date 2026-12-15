import { padRight, psTermError, wildMatch } from "./format";
import { applyFs, lookup, normalizePath } from "./fs";
import type { InstalledProgram, MachineState, PsObject, RemotePc, SoftwareState } from "./types";

// Software management: msiexec, WinGet, Get-Package, Start-Process for installers, copying installers to
// other PCs, and Invoke-Command to run a script block on them. The simulator keeps a list of installed
// programs per PC and decides what each install returns. It never runs real installers.

export const DEPLOY_SHARE = "\\\\FIN-PC01\\Deploy";
export const REMOTE_CWD = "C:\\Users\\Administrator\\Documents";

type Result = { state: MachineState; lines: string[] };

// What is inside each MSI package: the Product table the installer reads.
export const MSI_PACKAGES: Record<string, { name: string; version: string; publisher: string; code: string }> = {
  "expensetrack-3.2.msi": { name: "ExpenseTrack", version: "3.2.0", publisher: "Northwind Software", code: "{3A9D51E4-0C7B-4F68-B2D3-6E8F9A0B1C27}" },
  "expensetrack-2.4.1.msi": { name: "ExpenseTrack", version: "2.4.1", publisher: "Northwind Software", code: "{7F3C2A10-5B6D-4E21-9A8C-1D2E3F405162}" },
};

export const OLD_EXPENSETRACK: InstalledProgram = {
  name: "ExpenseTrack",
  version: "2.4.1",
  publisher: "Northwind Software",
  code: "{7F3C2A10-5B6D-4E21-9A8C-1D2E3F405162}",
  provider: "msi",
  wingetId: null,
  interactive: false,
};

type WingetPackage = { name: string; id: string; version: string; publisher: string };
const WINGET_CATALOG: WingetPackage[] = [
  { name: "SumatraPDF", id: "SumatraPDF.SumatraPDF", version: "3.5.2", publisher: "Krzysztof Kowalczyk" },
  { name: "7-Zip", id: "7zip.7zip", version: "24.09", publisher: "Igor Pavlov" },
  { name: "Notepad++", id: "Notepad++.Notepad++", version: "8.7.5", publisher: "Notepad++ Team" },
];

const ERROR_PACKAGE_OPEN = 1619;
const ERROR_UNKNOWN_PRODUCT = 1605;

// ---------------------------------------------------------------- state

export function softwareOf(state: MachineState): SoftwareState | undefined {
  return state.software;
}

export function activePrograms(state: MachineState): InstalledProgram[] {
  const software = state.software!;
  if (software.remote === null) return software.programs;
  return software.pcs.find((pc) => pc.name === software.remote)?.programs ?? [];
}

export function programsOn(state: MachineState, host: string): InstalledProgram[] {
  const software = state.software;
  if (!software) return [];
  if (host.toLowerCase() === state.hostname.toLowerCase() && software.remote === null) return software.programs;
  return software.pcs.find((pc) => pc.name.toLowerCase() === host.toLowerCase())?.programs ?? [];
}

function hostName(state: MachineState) {
  return state.software?.remote ?? state.hostname;
}

function clearVerified(software: SoftwareState, host: string) {
  software.verified = software.verified.filter((item) => item.toLowerCase() !== host.toLowerCase());
}

// Listing the installed software marks the PC as checked, until the next install or removal there.
export function markVerified(state: MachineState): MachineState {
  if (!state.software) return state;
  const host = hostName(state);
  if (state.software.verified.some((item) => item.toLowerCase() === host.toLowerCase())) return state;
  const next = structuredClone(state);
  next.software!.verified.push(host);
  return next;
}

export function isVerified(state: MachineState, host: string) {
  return Boolean(state.software?.verified.some((item) => item.toLowerCase() === host.toLowerCase()));
}

// ---------------------------------------------------------------- listing

export function packageRows(state: MachineState, wanted: string[] | undefined): PsObject[] {
  if (!state.software) return [];
  return activePrograms(state)
    .filter((item) => !wanted || wanted.some((pattern) => wildMatch(pattern, item.name)))
    .map((item): PsObject => ({ Name: item.name, Version: item.version, Source: "", ProviderName: item.provider }))
    .sort((left, right) => String(left.Name).localeCompare(String(right.Name)));
}

export function productRows(state: MachineState): PsObject[] {
  if (!state.software) return [];
  return activePrograms(state)
    .filter((item) => item.provider === "msi")
    .map((item): PsObject => ({ Name: item.name, Version: item.version, Vendor: item.publisher, IdentifyingNumber: item.code }));
}

function words(input: string) {
  const out: string[] = [];
  let current = "";
  let quote: string | null = null;
  let started = false;
  for (const char of input) {
    if (quote) {
      if (char === quote) quote = null;
      else current += char;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      started = true;
      continue;
    }
    if (char === " " || char === "\t") {
      if (started || current) out.push(current);
      current = "";
      started = false;
      continue;
    }
    current += char;
  }
  if (started || current) out.push(current);
  return out;
}

// ---------------------------------------------------------------- msiexec

type Msi = { name: string; version: string; publisher: string; code: string };

// Reads an installer path. In a remote session only files staged on that PC exist; a share path fails
// because the second hop does not carry the learner's credentials.
function findPackage(state: MachineState, path: string, cwd: string): Msi | null {
  const software = state.software!;
  const key = path.replace(/^.*[\\/]/, "").toLowerCase();
  const msi = MSI_PACKAGES[key];
  if (!msi) return null;
  if (software.remote !== null) {
    if (path.startsWith("\\\\")) return null;
    const full = normalizePath(path, cwd).toLowerCase();
    const pc = software.pcs.find((item) => item.name === software.remote);
    return pc?.staged.includes(full) ? msi : null;
  }
  if (path.startsWith("\\\\")) {
    const share = path.toLowerCase().startsWith(`${DEPLOY_SHARE.toLowerCase()}\\`) ? `C:\\Deploy\\${path.slice(DEPLOY_SHARE.length + 1)}` : null;
    if (!share) return null;
    return lookup(state.fs, share).node?.type === "file" ? msi : null;
  }
  return lookup(state.fs, normalizePath(path, cwd)).node?.type === "file" ? msi : null;
}

function installProgram(state: MachineState, msi: Msi, interactive: boolean): MachineState {
  const next = structuredClone(state);
  const programs = activePrograms(next);
  clearVerified(next.software!, hostName(next));
  const same = programs.find((item) => item.code === msi.code);
  if (same) return next;
  programs.push({ name: msi.name, version: msi.version, publisher: msi.publisher, code: msi.code, provider: "msi", wingetId: null, interactive });
  return next;
}

function removeProgram(state: MachineState, match: (item: InstalledProgram) => boolean): MachineState {
  const next = structuredClone(state);
  const software = next.software!;
  clearVerified(software, hostName(next));
  const list = activePrograms(next);
  const kept = list.filter((item) => !match(item));
  list.splice(0, list.length, ...kept);
  return next;
}

export type MsiOutcome = { state: MachineState; code: number };

export function msiexec(state: MachineState, args: string[], cwd: string, nowIso: string): MsiOutcome {
  const lower = args.map((item) => item.toLowerCase());
  const mode = lower.findIndex((item) => /^\/(i|x|uninstall|package)$/.test(item) || /^\/[ix]/.test(item));
  if (mode < 0) return { state, code: 1639 };
  const flag = lower[mode];
  const inline = flag.length > 2 && !/^\/(uninstall|package)$/.test(flag) ? args[mode].slice(2) : null;
  const target = inline ?? args[mode + 1];
  const uninstall = flag.startsWith("/x") || flag === "/uninstall";
  if (!target) return { state, code: 1639 };
  // /qn, /q and /quiet show nothing. /passive, /qb and /qr show progress but need no answers. Anything else opens the wizard.
  const silent = lower.some((item) => /^\/(qn|q|quiet)[+-]?$/.test(item));
  const noWizard = silent || lower.some((item) => /^\/(passive|qb|qr)[+-]?$/.test(item));
  const logIndex = lower.findIndex((item) => /^\/l[a-z*+!]*$/.test(item));
  const logPath = logIndex >= 0 ? args[logIndex + 1] : undefined;
  const remote = state.software!.remote !== null;
  let code = 0;
  let next = state;
  let message = "";
  if (uninstall) {
    const byCode = /^\{[0-9a-f-]+\}$/i.test(target);
    const msi = byCode ? null : findPackage(state, target, cwd);
    const productCode = byCode ? target.toUpperCase() : msi?.code;
    if (!byCode && !msi) code = ERROR_PACKAGE_OPEN;
    else if (!activePrograms(state).some((item) => item.code === productCode)) code = ERROR_UNKNOWN_PRODUCT;
    else {
      next = removeProgram(state, (item) => item.code === productCode);
      message = `Product: ${activePrograms(state).find((item) => item.code === productCode)?.name} -- Removal completed successfully.`;
    }
  } else {
    const msi = findPackage(state, target, cwd);
    if (!msi) code = ERROR_PACKAGE_OPEN;
    // A wizard cannot be shown in a remote session, so the install never completes there.
    else if (remote && !noWizard) code = 1602;
    else {
      next = installProgram(state, msi, !silent);
      message = `Product: ${msi.name} -- Installation completed successfully.`;
    }
  }
  if (logPath && message) {
    const path = normalizePath(logPath, cwd);
    const content = [`=== Verbose logging started: ${nowIso} ===`, message, `=== Verbose logging stopped: ${nowIso} ===`, ""].join("\r\n");
    if (!remote) {
      const written = applyFs(next, { type: "fs.create", path, cwd, item: "file", content, force: true }, nowIso);
      if (!written.error) next = written.state;
    }
  }
  return { state: next, code };
}

// ---------------------------------------------------------------- WinGet

function table(headers: string[], rows: string[][]) {
  const widths = headers.map((header, column) => Math.max(header.length, ...rows.map((row) => row[column].length)) + 1);
  const render = (cells: string[]) => cells.map((cell, column) => padRight(cell, widths[column])).join("").trimEnd();
  return [render(headers), "-".repeat(widths.reduce((sum, width) => sum + width, 0) - 1), ...rows.map(render)];
}

function matchesQuery(item: WingetPackage, query: string, byId: boolean, exact: boolean) {
  const q = query.toLowerCase();
  if (byId) return exact ? item.id.toLowerCase() === q : item.id.toLowerCase().includes(q);
  if (exact) return item.name.toLowerCase() === q || item.id.toLowerCase() === q;
  return item.name.toLowerCase().includes(q) || item.id.toLowerCase().includes(q);
}

export function winget(state: MachineState, args: string[]): Result {
  const sub = (args[0] ?? "").toLowerCase();
  if (state.software!.remote !== null) return { state, lines: [psTermError("winget")] };
  const valued = new Set(["--id", "--name", "--source", "-s", "--version", "-v", "--query", "-q", "--installer-type", "--override", "--location", "-l", "-o", "--output", "-i", "--moniker"]);
  const flags = new Set<string>();
  const values: Record<string, string> = {};
  const free: string[] = [];
  for (let index = 1; index < args.length; index += 1) {
    const arg = args[index];
    const key = arg.toLowerCase();
    if (key.startsWith("-")) {
      if (valued.has(key)) {
        values[key] = args[index + 1] ?? "";
        index += 1;
      } else flags.add(key);
    } else free.push(arg);
  }
  const id = values["--id"];
  const query = values["--name"] ?? values["--query"] ?? values["-q"] ?? free[0];
  const exact = flags.has("--exact") || flags.has("-e");
  const search = (): WingetPackage[] => WINGET_CATALOG.filter((item) => (id ? matchesQuery(item, id, true, exact) : query ? matchesQuery(item, query, false, exact) : true));

  if (sub === "--version" || sub === "-v") return { state, lines: ["v1.9.25200"] };
  if (sub === "source") {
    if ((args[1] ?? "").toLowerCase() !== "list") return { state, lines: ["Usage: winget source list"] };
    return { state, lines: ["Name    Argument", "-----------------------------------------------", "msstore https://storeedgefd.dsx.mp.microsoft.com/v9.0", "winget  https://cdn.winget.microsoft.com/cache"] };
  }
  if (sub === "search" || sub === "find") {
    const found = search();
    if (found.length === 0) return { state, lines: ["No package found matching input criteria."] };
    return { state, lines: table(["Name", "Id", "Version", "Source"], found.map((item) => [item.name, item.id, item.version, "winget"])) };
  }
  if (sub === "show" || sub === "view") {
    const found = search();
    if (found.length === 0) return { state, lines: ["No package found matching input criteria."] };
    if (found.length > 1) return { state, lines: ["Multiple packages found matching input criteria. Please refine the input.", ...table(["Name", "Id", "Source"], found.map((item) => [item.name, item.id, "winget"]))] };
    const item = found[0];
    return { state, lines: [`Found ${item.name} [${item.id}]`, `Version: ${item.version}`, `Publisher: ${item.publisher}`] };
  }
  if (sub === "list" || sub === "ls") {
    const installed = activePrograms(state).filter((item) => (id ? item.wingetId?.toLowerCase().includes(id.toLowerCase()) : query ? item.name.toLowerCase().includes(query.toLowerCase()) : true));
    if (installed.length === 0) return { state, lines: ["No installed package found matching input criteria."] };
    return { state, lines: table(["Name", "Id", "Version", "Source"], installed.map((item) => [item.name, item.wingetId ?? "", item.version, item.wingetId ? "winget" : ""])) };
  }
  if (sub === "install" || sub === "add") {
    if (!id && !query) return { state, lines: ["No package selected."] };
    const found = search();
    if (found.length === 0) return { state, lines: ["No package found matching input criteria."] };
    if (found.length > 1) return { state, lines: ["Multiple packages found matching input criteria. Please refine the input.", ...table(["Name", "Id", "Source"], found.map((item) => [item.name, item.id, "winget"]))] };
    const item = found[0];
    const head = [`Found ${item.name} [${item.id}] Version ${item.version}`, "This application is licensed to you by its owner.", "Microsoft is not responsible for, nor does it grant any licenses to, third-party packages."];
    if (activePrograms(state).some((existing) => existing.wingetId === item.id)) {
      return { state, lines: [`Found an existing package already installed. Trying to upgrade the installed package...`, "No available upgrade found.", "No newer package versions are available from the configured sources."] };
    }
    const next = structuredClone(state);
    clearVerified(next.software!, hostName(next));
    activePrograms(next).push({ name: item.name, version: item.version, publisher: item.publisher, code: null, provider: "Programs", wingetId: item.id, interactive: !(flags.has("--silent") || flags.has("-h")) });
    const silent = flags.has("--silent") || flags.has("-h");
    return { state: next, lines: [...head, "Successfully verified installer hash", "Starting package install...", ...(silent ? [] : ["(installer window shown)"]), "Successfully installed"] };
  }
  if (sub === "uninstall" || sub === "remove" || sub === "rm") {
    const installed = activePrograms(state).filter((item) => (id ? item.wingetId?.toLowerCase().includes(id.toLowerCase()) : query ? item.name.toLowerCase().includes(query.toLowerCase()) : false));
    if (installed.length === 0) return { state, lines: ["No installed package found matching input criteria."] };
    if (installed.length > 1) return { state, lines: ["Multiple packages found matching input criteria. Please refine the input.", ...table(["Name", "Id", "Version"], installed.map((item) => [item.name, item.wingetId ?? "", item.version]))] };
    const target = installed[0];
    const next = removeProgram(state, (item) => item === target || (item.name === target.name && item.version === target.version));
    return { state: next, lines: [`Found ${target.name}${target.wingetId ? ` [${target.wingetId}]` : ""}`, "Starting package uninstall...", "Successfully uninstalled"] };
  }
  return { state, lines: ["The winget command line utility enables installing applications and other packages from the command line.", "", "usage: winget [<command>] [<options>]"] };
}

// ---------------------------------------------------------------- statements

const START_PROCESS = /^start-process\b/i;
const INVOKE = /^(?:\$[A-Za-z_]\w*\s*=\s*)?(?:invoke-command|icm)\b/i;

export function isSoftwareStatement(state: MachineState, statement: string) {
  if (!state.software) return false;
  const text = statement.trim();
  if (/^(msiexec(\.exe)?|winget(\.exe)?)(\s|$)/i.test(text)) return true;
  if (START_PROCESS.test(text) || /^(?:\$[A-Za-z_]\w*\s*=\s*)?start-process\b/i.test(text)) return true;
  if (/^get-package\b[^|]*\|\s*uninstall-package\b/i.test(text) || /^uninstall-package\b/i.test(text)) return true;
  if (/^\$[A-Za-z_]\w*\s*=\s*get-content\b/i.test(text)) return true;
  if (/^(copy-item|copy|cp)\b/i.test(text) && /\\\\[^\\]+\\c\$/i.test(text)) return true;
  return false;
}

export function isInvokeCommand(state: MachineState, statement: string) {
  return Boolean(state.software) && INVOKE.test(statement.trim());
}

function setVariable(state: MachineState, name: string, type: string, items: PsObject[] | (string | number | boolean | null)[]) {
  const next = structuredClone(state);
  next.psVars = { ...(next.psVars ?? {}) };
  for (const key of Object.keys(next.psVars)) if (key.toLowerCase() === name.toLowerCase()) delete next.psVars[key];
  next.psVars[name] = { type, items } as never;
  return next;
}

function switchValue(args: string[], names: string[]) {
  const lower = args.map((item) => item.toLowerCase());
  for (const name of names) {
    const index = lower.indexOf(name);
    if (index >= 0) return args[index + 1];
  }
  return undefined;
}

function runStartProcess(state: MachineState, assign: string | null, rest: string, cwd: string, nowIso: string): Result {
  const args = words(rest);
  const lower = args.map((item) => item.toLowerCase());
  const argumentIndex = lower.findIndex((item) => item === "-argumentlist" || item === "-args");
  let file = switchValue(args, ["-filepath", "-file"]);
  if (!file) {
    file = args.find((item, index) => !item.startsWith("-") && (index === 0 || !["-argumentlist", "-args", "-workingdirectory", "-filepath"].includes(lower[index - 1])));
  }
  if (!file) return { state, lines: ["Start-Process : Cannot validate argument on parameter 'FilePath'. The argument is null or empty."] };
  const argumentList = argumentIndex >= 0 ? words(args[argumentIndex + 1] ?? "") : [];
  const program = file.replace(/^.*[\\/]/, "").toLowerCase();
  const passThru = lower.includes("-passthru");
  let outcome: MsiOutcome;
  if (program === "msiexec" || program === "msiexec.exe") outcome = msiexec(state, argumentList, cwd, nowIso);
  else return { state, lines: [`Start-Process : This command cannot be run due to the error: The system cannot find the file specified.`] };
  if (!assign || !passThru) return { state: outcome.state, lines: [] };
  const holder = setVariable(outcome.state, assign, "System.Diagnostics.Process", [{ ProcessName: "msiexec", ExitCode: outcome.code, HasExited: true }]);
  return { state: holder, lines: [] };
}

function runUninstallPackage(state: MachineState, statement: string): Result {
  const piped = statement.split("|");
  const getArgs = words(piped[0]);
  const lowerArgs = getArgs.map((item) => item.toLowerCase());
  const nameIndex = lowerArgs.indexOf("-name");
  const name = nameIndex >= 0 ? getArgs[nameIndex + 1] : getArgs[1] && !getArgs[1].startsWith("-") ? getArgs[1] : undefined;
  const found = packageRows(state, name ? [name] : undefined).map((row) => String(row.Name));
  if (name && found.length === 0) return { state, lines: [`Get-Package : No package found for '${name}'.`] };
  const targets = activePrograms(state).filter((item) => item.provider === "msi" && found.includes(item.name));
  if (targets.length === 0) return { state, lines: [] };
  const removed = targets.map((item) => item.code);
  const next = removeProgram(state, (item) => item.provider === "msi" && removed.includes(item.code));
  return { state: next, lines: ["", "Name                           Version          Source           ProviderName", "----                           -------          ------           ------------", ...targets.map((item) => `${padRight(item.name, 31)}${padRight(item.version, 17)}${padRight("", 17)}msi`)] };
}

function resolveComputers(state: MachineState, raw: string): string[] {
  const out: string[] = [];
  for (const part of raw.split(",").map((item) => item.trim()).filter(Boolean)) {
    const quoted = part.replace(/^['"]|['"]$/g, "");
    if (quoted.startsWith("$")) {
      const key = Object.keys(state.psVars ?? {}).find((item) => item.toLowerCase() === quoted.slice(1).toLowerCase());
      if (key) for (const item of state.psVars![key].items) out.push(String(item));
    } else out.push(quoted);
  }
  return out;
}

function runCopy(state: MachineState, rest: string, cwd: string): Result {
  const args = words(rest);
  const lower = args.map((item) => item.toLowerCase());
  const destination = switchValue(args, ["-destination"]) ?? args.filter((item, index) => !item.startsWith("-") && !["-destination", "-path", "-filter", "-include", "-exclude"].includes(lower[index - 1] ?? ""))[1];
  const source = switchValue(args, ["-path", "-literalpath"]) ?? args.find((item, index) => !item.startsWith("-") && !["-destination", "-path", "-filter", "-include", "-exclude"].includes(lower[index - 1] ?? ""));
  if (!source || !destination) return { state, lines: ["Copy-Item : Cannot bind argument to parameter 'Path' because it is null."] };
  const found = lookup(state.fs, normalizePath(source, cwd));
  if (!found.node) return { state, lines: [`Copy-Item : Cannot find path '${normalizePath(source, cwd)}' because it does not exist.`] };
  const match = destination.match(/^\\\\([^\\]+)\\c\$\\?(.*)$/i);
  if (!match) return { state, lines: ["Copy-Item : The destination is not a supported path in this simulator."] };
  const pc = state.software!.pcs.find((item) => item.name.toLowerCase() === match[1].toLowerCase());
  if (!pc) return { state, lines: ["Copy-Item : The network path was not found."] };
  const tail = match[2];
  const base = `C:\\${tail}`.replace(/\\+$/, "");
  const file = found.node.name;
  const target = (/\.[A-Za-z0-9]+$/.test(tail) ? base : `${base}\\${file}`).toLowerCase();
  const next = structuredClone(state);
  const copy = next.software!.pcs.find((item) => item.name === pc.name)!;
  if (!copy.staged.includes(target)) copy.staged.push(target);
  return { state: next, lines: [] };
}

export function runSoftwareStatement(state: MachineState, statement: string, cwd: string, nowIso: string): Result {
  const text = statement.trim();
  const assignment = text.match(/^\$([A-Za-z_]\w*)\s*=\s*([\s\S]*)$/);
  const body = assignment ? assignment[2].trim() : text;
  const head = body.split(/\s+/)[0].toLowerCase().replace(/\.exe$/, "");
  const rest = body.slice(body.split(/\s+/)[0].length).trim();
  if (head === "msiexec") return { state: msiexec(state, words(rest), cwd, nowIso).state, lines: [] };
  if (head === "winget") return winget(state, words(rest));
  if (head === "start-process") return runStartProcess(state, assignment ? assignment[1] : null, rest, cwd, nowIso);
  if (head === "get-package" || head === "uninstall-package") return runUninstallPackage(state, body);
  if (head === "get-content" && assignment) {
    const path = normalizePath(words(rest)[0] ?? "", cwd);
    const found = lookup(state.fs, path);
    if (!found.node || found.node.type !== "file") return { state, lines: [`Get-Content : Cannot find path '${path}' because it does not exist.`] };
    const lines = String((found.node as { content?: string }).content ?? "").split(/\r?\n/).filter((line) => line.length > 0);
    return { state: setVariable(state, assignment![1], "scalar", lines), lines: [] };
  }
  if (head === "copy-item" || head === "copy" || head === "cp") return runCopy(state, rest, cwd);
  return { state, lines: [] };
}

// ---------------------------------------------------------------- remoting

export type InvokeRequest = { computers: string[]; block: string; assign: string | null };

export function parseInvoke(state: MachineState, statement: string): InvokeRequest | string {
  const text = statement.trim();
  const assignment = text.match(/^\$([A-Za-z_]\w*)\s*=\s*([\s\S]*)$/);
  const body = assignment ? assignment[2].trim() : text;
  const open = body.indexOf("{");
  if (open < 0) return "Invoke-Command : Parameter set cannot be resolved using the specified named parameters. One or more parameters issued cannot be used together or an insufficient number of parameters were provided.";
  let depth = 0;
  let close = -1;
  let quote: string | null = null;
  for (let index = open; index < body.length; index += 1) {
    const char = body[index];
    if (quote) {
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        close = index;
        break;
      }
    }
  }
  if (close < 0) return "Invoke-Command : Missing closing '}' in statement block or type definition.";
  const before = body.slice(0, open);
  const computerMatch = before.match(/-(?:ComputerName|cn)\s+((?:'[^']*'|"[^"]*"|\$[A-Za-z_]\w*|[^\s,-][^\s,]*)(?:\s*,\s*(?:'[^']*'|"[^"]*"|\$[A-Za-z_]\w*|[^\s,-][^\s,]*))*)/i);
  if (!computerMatch) return "Invoke-Command : Parameter set cannot be resolved using the specified named parameters. One or more parameters issued cannot be used together or an insufficient number of parameters were provided.";
  const computers = resolveComputers(state, computerMatch[1]);
  return { computers, block: body.slice(open + 1, close).trim(), assign: assignment ? assignment[1] : null };
}

export function findRemote(state: MachineState, name: string): RemotePc | null {
  return state.software?.pcs.find((pc) => pc.name.toLowerCase() === name.toLowerCase()) ?? null;
}

export function unreachable(name: string) {
  return [
    `[${name}] Connecting to remote server ${name} failed with the following error message : WinRM cannot process the request. The following error occurred while using Kerberos authentication: Cannot find the computer ${name}. Verify that the computer exists on the network and that the name provided is spelled correctly. For more information, see the about_Remote_Troubleshooting Help topic.`,
  ];
}

// The state a script block sees: the target PC's name and programs.
export function enterRemote(state: MachineState, pc: RemotePc): MachineState {
  const next = structuredClone(state);
  next.software!.remote = pc.name;
  next.hostname = pc.name;
  next.env.COMPUTERNAME = pc.name;
  return next;
}

// Keeps what the block changed on the remote PC, and puts the local machine back as it was.
export function leaveRemote(local: MachineState, remote: MachineState): MachineState {
  const next = structuredClone(local);
  next.software = { ...remote.software!, remote: null };
  return next;
}
