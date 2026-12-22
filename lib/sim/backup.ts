import { child, createNode } from "./machines/file-server";
import { missingParam } from "./format";
import { lookup } from "./fs";
import { parseCommand, tokenize } from "./parse";
import type { BackupItem, BackupSet, BackupState, BackupVar, FsNode, MachineState } from "./types";

// Backup and recovery on one server: wbadmin, the Windows Server Backup cmdlets (policy, file recovery, backup sets)
// and vssadmin / shadow copies. The backups already on the backup volume are a catalogue of what each one held. There
// is no Windows Server Backup console, no Previous Versions tab and no system state or bare metal recovery. Only
// machines with state.backup use it.

export type BackupResult = { state: MachineState; lines: string[] };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const BACKUP_FEATURE = "Windows-Server-Backup";
const BANNER = ["wbadmin 1.0 - Backup command-line tool", "(C) Copyright Microsoft Corporation. All rights reserved.", ""];
const NOT_FOUND_ITEMS = "ERROR - The item(s) specified for recovery are not found in the backup.";

const PS_LABELS: Record<string, string> = {
  "get-wbsummary": "Get-WBSummary",
  "get-wbbackupset": "Get-WBBackupSet",
  "get-wbpolicy": "Get-WBPolicy",
  "new-wbpolicy": "New-WBPolicy",
  "new-wbfilespec": "New-WBFileSpec",
  "add-wbfilespec": "Add-WBFileSpec",
  "new-wbbackuptarget": "New-WBBackupTarget",
  "add-wbbackuptarget": "Add-WBBackupTarget",
  "set-wbschedule": "Set-WBSchedule",
  "set-wbpolicy": "Set-WBPolicy",
  "start-wbfilerecovery": "Start-WBFileRecovery",
};

export function backupInstalled(state: MachineState) {
  return state.features.some((feature) => eq(feature.name, BACKUP_FEATURE) && feature.installed);
}

const pad2 = (value: number) => String(value).padStart(2, "0");
export function versionOf(iso: string) {
  const date = new Date(iso);
  return `${pad2(date.getUTCMonth() + 1)}/${pad2(date.getUTCDate())}/${date.getUTCFullYear()}-${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}`;
}
function stamp(iso: string) {
  const date = new Date(iso);
  const hours = date.getUTCHours();
  return `${pad2(date.getUTCMonth() + 1)}/${pad2(date.getUTCDate())}/${date.getUTCFullYear()} ${hours % 12 === 0 ? 12 : hours % 12}:${pad2(date.getUTCMinutes())} ${hours < 12 ? "AM" : "PM"}`;
}
const volumeLetter = (text: string) => /^([a-z]):/i.exec(text.trim())?.[1].toUpperCase() ?? null;
const clean = (path: string) => path.replace(/[\\/]+$/, "");
const under = (path: string, root: string) => eq(path, root) || path.toLowerCase().startsWith(root.toLowerCase() + "\\");

// ---- the catalogue ----

// Copy every file and folder under a path into a backup item list (the volume root itself is not stored).
export function snapshotTree(state: MachineState, root: string): BackupItem[] {
  const items: BackupItem[] = [];
  const walk = (node: FsNode, path: string) => {
    for (const next of Object.values(state.fs.nodes).filter((item) => item.parentId === node.id)) {
      const full = path.endsWith("\\") ? path + next.name : `${path}\\${next.name}`;
      items.push({ path: full, type: next.type === "file" ? "file" : "directory", content: next.content ?? "", modified: next.modified, acl: structuredClone(next.acl), inherit: next.inherit });
      if (next.type !== "file") walk(next, full);
    }
  };
  const start = lookup(state.fs, root).node;
  if (start) walk(start, root);
  return items.sort((a, b) => a.path.localeCompare(b.path));
}

function findSet(backup: BackupState, version: string) {
  return backup.sets.find((set) => eq(set.version, version));
}

// ---- restoring ----

type RestoreOptions = { source: string; target: string | null; recursive: boolean; permissions: boolean; overwrite: "overwrite" | "copy" | "skip" };

function ensureFolder(state: MachineState, path: string): FsNode | null {
  const parts = path.split("\\").filter(Boolean);
  let current = `${parts[0]}\\`;
  let node = lookup(state.fs, current).node;
  if (!node) return null;
  for (const part of parts.slice(1)) {
    current = current.endsWith("\\") ? current + part : `${current}\\${part}`;
    const found = lookup(state.fs, current).node;
    node = found ?? child(state, node!, current, "directory");
  }
  return node;
}

function restoreInto(state: MachineState, set: BackupSet, options: RestoreOptions): { restored: number; error?: string } {
  const source = clean(options.source);
  const root = set.items.find((item) => eq(item.path, source));
  if (!root || !set.volumes.some((volume) => eq(volume, source.slice(0, 2)))) return { restored: 0, error: NOT_FOUND_ITEMS };
  const parentOfSource = source.slice(0, source.lastIndexOf("\\"));
  const targetBase = options.target ? clean(options.target) : parentOfSource.length > 2 ? parentOfSource : `${parentOfSource}\\`;
  const wanted = set.items.filter((item) => under(item.path, source) && (options.recursive || eq(item.path, source) || (item.type === "file" && eq(item.path.slice(0, item.path.lastIndexOf("\\")), source))));
  let restored = 0;
  for (const item of wanted) {
    const relative = item.path.slice(parentOfSource.length).replace(/^\\/, "");
    const destination = targetBase.endsWith("\\") ? targetBase + relative : `${targetBase}\\${relative}`;
    const parentPath = destination.slice(0, destination.lastIndexOf("\\"));
    const parent = ensureFolder(state, parentPath.length === 2 ? `${parentPath}\\` : parentPath);
    if (!parent) return { restored, error: `ERROR - The recovery location ${options.target ?? parentOfSource} cannot be used. Check the drive letter and the path.` };
    const existing = lookup(state.fs, destination).node;
    if (item.type === "directory") {
      if (existing) continue;
      if (options.permissions) createNode(state, parent, destination, "directory", { acl: structuredClone(item.acl), inherit: item.inherit, modified: item.modified });
      else child(state, parent, destination, "directory", { modified: item.modified });
      restored += 1;
      continue;
    }
    if (existing && options.overwrite === "skip") continue;
    let finalPath = destination;
    if (existing && options.overwrite === "copy") {
      const dot = destination.lastIndexOf(".");
      finalPath = dot > destination.lastIndexOf("\\") ? `${destination.slice(0, dot)} - Copy${destination.slice(dot)}` : `${destination} - Copy`;
    } else if (existing) {
      delete state.fs.nodes[existing.id];
      delete state.fs.index[destination.toLowerCase()];
    }
    if (lookup(state.fs, finalPath).node) continue;
    if (options.permissions) createNode(state, parent, finalPath, "file", { content: item.content, acl: structuredClone(item.acl), inherit: item.inherit, modified: item.modified });
    else child(state, parent, finalPath, "file", { content: item.content, modified: item.modified });
    restored += 1;
  }
  const resolvedTarget = options.target ? clean(options.target) : parentOfSource;
  state.backup!.restores.push({ version: set.version, source, target: resolvedTarget, permissions: options.permissions });
  return { restored };
}

// ---- shadow copies ----

const GUID = (index: number) => `{3c2b1a0${index}-5d4e-4f60-8a71-b2c3d4e5f60${index}}`;
const volumeGuid = (letter: string) => `\\\\?\\Volume{9a1f2c3d-0000-4000-8000-0000000000${letter.charCodeAt(0).toString(16)}}\\`;

function vssadmin(state: MachineState, args: string[], nowIso: string): BackupResult {
  const backup = state.backup!;
  const header = ["vssadmin 1.1 - Volume Shadow Copy Service administrative command-line tool", "(C) Copyright 2001-2013 Microsoft Corp.", ""];
  const flags: Record<string, string> = {};
  for (const arg of args) {
    const match = /^[/-]([a-z]+)=(.*)$/i.exec(arg);
    if (match) flags[match[1].toLowerCase()] = match[2];
  }
  const verb = args.filter((arg) => !/^[/-]/.test(arg)).slice(0, 2).join(" ").toLowerCase();
  if (verb === "list shadowstorage") {
    const storage = backup.shadow.storage;
    if (!storage) return { state, lines: [...header, "No items found that satisfy the query."] };
    const volume = state.fs.volumes.find((item) => eq(item.letter, storage.volume));
    const total = volume?.total ?? 0;
    const max = Math.round((total * storage.maxPercent) / 100 / 1024 ** 3);
    return { state, lines: [...header, "Shadow Copy Storage association", `   For volume: (${storage.volume}:)${volumeGuid(storage.volume)}`, `   Shadow Copy Storage volume: (${storage.volume}:)${volumeGuid(storage.volume)}`, "   Used Shadow Copy Storage space: 0 B (0%)", "   Allocated Shadow Copy Storage space: 0 B (0%)", `   Maximum Shadow Copy Storage space: ${max} GB (${storage.maxPercent}%)`, ""] };
  }
  if (verb === "list shadows") {
    if (backup.shadow.copies.length === 0) return { state, lines: [...header, "No items found that satisfy the query."] };
    const lines = [...header, `Contents of shadow copy set ID: {7a8b9c0d-1111-4222-8333-444455556666}`];
    backup.shadow.copies.forEach((copy) => lines.push(`   Contained 1 shadow copies at creation time: ${stamp(copy.time)}`, `      Shadow Copy ID: ${copy.id}`, `         Original Volume: (${copy.volume}:)${volumeGuid(copy.volume)}`, `         Attributes: Persistent, Client-accessible, No auto release, No writers, Differential`, ""));
    return { state, lines };
  }
  if (verb === "list writers") {
    const writers = ["Task Scheduler Writer", "VSS Metadata Store Writer", "Performance Counters Writer", "System Writer", "Registry Writer", "Shadow Copy Optimization Writer", "WMI Writer"];
    const lines = [...header];
    writers.forEach((name, index) => lines.push(`Writer name: '${name}'`, `   Writer Id: {0bada1de-01a9-4625-8278-69e735f39${String(index).padStart(3, "0")}}`, "   State: [1] Stable", "   Last error: No error", ""));
    return { state, lines };
  }
  if (verb === "resize shadowstorage" || verb === "add shadowstorage") {
    const forVolume = volumeLetter(flags.for ?? "");
    const onVolume = volumeLetter(flags.on ?? flags.for ?? "");
    if (!forVolume) return { state, lines: [...header, "Error: Invalid command line: the /For option is required."] };
    if (!state.fs.volumes.some((item) => eq(item.letter, forVolume))) return { state, lines: [...header, `Error: Volume not found: ${forVolume}:`] };
    if (onVolume !== forVolume) return { state, lines: [...header, "Error: This simulation keeps the shadow storage on the volume it protects (/On must be the same as /For)."] };
    const size = (flags.maxsize ?? "").toUpperCase();
    const percent = /^(\d+)%$/.exec(size);
    const volume = state.fs.volumes.find((item) => eq(item.letter, forVolume))!;
    let maxPercent: number | null = null;
    if (size === "UNBOUNDED") maxPercent = 100;
    else if (percent) maxPercent = Number(percent[1]);
    else {
      const bytes = /^(\d+)\s*(MB|GB|TB)$/.exec(size);
      if (bytes) maxPercent = Math.max(1, Math.min(100, Math.round((Number(bytes[1]) * { MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 }[bytes[2] as "MB"] * 100) / volume.total)));
    }
    if (maxPercent === null || maxPercent < 1 || maxPercent > 100) return { state, lines: [...header, "Error: Invalid command line: /MaxSize must be a size such as 20%, 10GB or UNBOUNDED."] };
    const next = structuredClone(state);
    next.backup!.shadow.storage = { volume: forVolume, maxPercent };
    return { state: next, lines: [...header, `Successfully ${verb.startsWith("add") ? "added" : "resized"} the shadow copy storage association`] };
  }
  if (verb === "create shadow") {
    const forVolume = volumeLetter(flags.for ?? "");
    if (!forVolume) return { state, lines: [...header, "Error: Invalid command line: the /For option is required."] };
    if (!state.fs.volumes.some((item) => eq(item.letter, forVolume))) return { state, lines: [...header, `Error: Volume not found: ${forVolume}:`] };
    const created = addShadowCopy(state, forVolume, nowIso);
    const count = created.backup!.shadow.copies.length;
    return { state: created, lines: [...header, `Successfully created shadow copy for '${forVolume}:\\'`, `    Shadow Copy ID: ${GUID(count)}`, `    Shadow Copy Volume Name: \\\\?\\GLOBALROOT\\Device\\HarddiskVolumeShadowCopy${count}`] };
  }
  return { state, lines: [...header, "Error: Invalid command. This simulation supports: list shadows, list shadowstorage, list writers, resize shadowstorage, create shadow."] };
}

function addShadowCopy(state: MachineState, volume: string, nowIso: string): MachineState {
  const next = structuredClone(state);
  const shadow = next.backup!.shadow;
  shadow.copies.push({ id: GUID(shadow.copies.length + 1), time: nowIso, volume });
  if (!shadow.storage) shadow.storage = { volume, maxPercent: 10 };
  return next;
}

// ---- wbadmin ----

function switches(args: string[]) {
  const named: Record<string, string> = {};
  const flags = new Set<string>();
  for (const arg of args) {
    const match = /^[-/]([a-z]+)(?::(.*))?$/i.exec(arg);
    if (!match) continue;
    if (match[2] === undefined) flags.add(match[1].toLowerCase());
    else named[match[1].toLowerCase()] = match[2];
  }
  return { named, flags };
}

function backupSetLines(sets: BackupSet[]) {
  const lines: string[] = [];
  for (const set of sets) lines.push(`Backup time: ${stamp(set.time)}`, `Backup target: Fixed Disk labeled ${set.target}`, `Version identifier: ${set.version}`, "Can recover: Volume(s), File(s)", "");
  return lines;
}

function nextRun(schedule: string[], nowIso: string) {
  if (schedule.length === 0) return "";
  const now = new Date(nowIso);
  const times = schedule.map((time) => {
    const [h, m] = time.split(":").map(Number);
    const run = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), h, m));
    if (run.getTime() <= now.getTime()) run.setUTCDate(run.getUTCDate() + 1);
    return run;
  });
  return stamp(new Date(Math.min(...times.map((time) => time.getTime()))).toISOString());
}

function newSet(state: MachineState, target: string, volumes: string[], nowIso: string): BackupSet {
  return { version: versionOf(nowIso), time: nowIso, target, volumes, items: volumes.flatMap((volume) => snapshotTree(state, `${volume}\\`)) };
}

function wbadmin(state: MachineState, args: string[], nowIso: string): BackupResult {
  const backup = state.backup!;
  const [first, second] = args.filter((arg) => !/^[-/]/.test(arg)).map((arg) => arg.toLowerCase());
  const { named, flags } = switches(args);
  const fail = (message: string): BackupResult => ({ state, lines: [...BANNER, message] });
  if (first === "get" && second === "versions") {
    if (backup.sets.length === 0) return { state, lines: [...BANNER, "ERROR - No backup found on the specified location."] };
    return { state, lines: [...BANNER, ...backupSetLines(backup.sets)] };
  }
  if (first === "get" && second === "status") return { state, lines: [...BANNER, "ERROR - A backup or recovery operation is not currently running."] };
  if (first === "get" && second === "disks") return { state, lines: [...BANNER, "Disk name: Msft Virtual Disk", "Disk number: 1", "Total space: 500.00 GB", "Used space: 40.00 GB", ""] };
  if (first === "get" && second === "items") {
    const set = named.version ? findSet(backup, named.version) : undefined;
    if (!set) return fail("ERROR - The version identifier specified is not valid. Run 'wbadmin get versions' to see the backups.");
    return { state, lines: [...BANNER, ...set.volumes.map((volume) => `Volume ${volume}`), ""] };
  }
  if (first === "start" && second === "backup") {
    const target = volumeLetter(named.backuptarget ?? "");
    const include = (named.include ?? "").split(",").map((item) => volumeLetter(item)).filter((item): item is string => Boolean(item));
    if (!target) return fail("ERROR - A backup target is required: use -backupTarget:E:");
    if (!state.fs.volumes.some((volume) => eq(volume.letter, target))) return fail(`ERROR - The backup target ${target}: was not found.`);
    if (include.length === 0) return fail("ERROR - Specify what to back up with -include:D:");
    if (include.includes(target)) return fail("ERROR - The backup target cannot be one of the volumes being backed up.");
    if (!flags.has("quiet")) return fail("This simulation runs backups without the confirmation prompt: add -quiet.");
    const next = structuredClone(state);
    const set = newSet(next, `${target}:`, include.map((volume) => `${volume}:`), nowIso);
    next.backup!.sets = next.backup!.sets.filter((existing) => existing.version !== set.version).concat(set);
    return { state: next, lines: [...BANNER, `Creating a shadow copy of the volumes specified for backup...`, `The backup operation successfully completed. Version identifier: ${set.version}`] };
  }
  if (first === "enable" && second === "backup") {
    const target = volumeLetter(named.addtarget ?? "");
    const include = (named.include ?? "").split(",").map((item) => volumeLetter(item)).filter((item): item is string => Boolean(item));
    const times = (named.schedule ?? "").split(",").map((item) => item.trim()).filter(Boolean);
    if (!target || include.length === 0 || times.length === 0) return fail("ERROR - Use -addtarget:E: -include:D: -schedule:21:00 to define the scheduled backup.");
    const invalid = validatePolicy(state, include, target, times);
    if (invalid) return fail(invalid);
    if (!flags.has("quiet")) return fail("This simulation sets up the schedule without the confirmation prompt: add -quiet.");
    const next = structuredClone(state);
    next.backup!.policy = { files: include.map((volume) => `${volume}:`), target: `${target}:`, schedule: times.map(normalizeTime) };
    return { state: next, lines: [...BANNER, "The scheduled backup is enabled.", ""] };
  }
  if (first === "start" && second === "recovery") {
    const version = named.version;
    if (!version) return fail("ERROR - Specify the backup to recover from with -version:<version identifier>.");
    const set = findSet(backup, version);
    if (!set) return fail("ERROR - The version identifier specified is not valid. Run 'wbadmin get versions' to see the backups.");
    if ((named.itemtype ?? "").toLowerCase() !== "file") return fail("This simulation recovers files and folders only: use -itemType:File.");
    if (!named.items) return fail("ERROR - Specify what to recover with -items:D:\\Finance\\Budgets.");
    if (!flags.has("quiet")) return fail("This simulation runs recoveries without the confirmation prompt: add -quiet.");
    const next = structuredClone(state);
    const overwrite = (named.overwrite ?? "createcopy").toLowerCase();
    let total = 0;
    for (const item of named.items.split(",")) {
      const result = restoreInto(next, findSet(next.backup!, version)!, {
        source: item,
        target: named.recoverytarget ?? null,
        recursive: flags.has("recursive"),
        permissions: flags.has("restoreallpermissions"),
        overwrite: overwrite === "overwrite" ? "overwrite" : overwrite === "skip" ? "skip" : "copy",
      });
      if (result.error) return fail(result.error);
      total += result.restored;
    }
    return { state: next, lines: [...BANNER, `Summary of the recovery: ${total} item(s) recovered.`, "The recovery operation completed.", ""] };
  }
  return fail("This simulation supports: wbadmin get versions, get items, start backup, enable backup, start recovery.");
}

function normalizeTime(text: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  return match ? `${pad2(Number(match[1]))}:${match[2]}` : text.trim();
}

function validatePolicy(state: MachineState, files: string[], target: string, schedule: string[]): string | null {
  if (!state.fs.volumes.some((volume) => eq(volume.letter, target.slice(0, 1)))) return `ERROR - The backup target ${target.slice(0, 1)}: was not found.`;
  if (files.some((file) => eq(file.slice(0, 1), target.slice(0, 1)))) return "ERROR - The backup target cannot be one of the volumes being backed up.";
  if (schedule.some((time) => !/^([01]?\d|2[0-3]):[0-5]\d$/.test(time.trim()))) return "ERROR - The schedule must be a time of day such as 21:00.";
  return null;
}

// ---- the PowerShell cmdlets ----

function psTable(rows: Record<string, string>[], columns: string[]): string[] {
  if (rows.length === 0) return [];
  const width = Math.max(...columns.map((column) => column.length));
  return rows.flatMap((row) => ["", ...columns.map((column) => `${column.padEnd(width)} : ${row[column] ?? ""}`)]).concat("");
}

function chooseSet(backup: BackupState, text: string): BackupSet | null {
  const sorted = [...backup.sets].sort((a, b) => a.time.localeCompare(b.time));
  const version = /\d{2}\/\d{2}\/\d{4}-\d{2}:\d{2}/.exec(text);
  if (version) return findSet(backup, version[0]) ?? null;
  const index = /\[(-?\d+)\]/.exec(text);
  if (index) return sorted.at(Number(index[1])) ?? null;
  if (/-first\s+1/i.test(text)) return /-descending/i.test(text) ? (sorted.at(-1) ?? null) : (sorted[0] ?? null);
  return sorted.at(-1) ?? null;
}

function setVar(state: MachineState, name: string, value: BackupVar): BackupResult {
  const next = structuredClone(state);
  next.backup!.vars[name.toLowerCase()] = value;
  return { state: next, lines: [] };
}

function varOf(state: MachineState, token: string | undefined): BackupVar | undefined {
  const match = /^\$(\w+)$/.exec((token ?? "").trim());
  return match ? state.backup!.vars[match[1].toLowerCase()] : undefined;
}

export function isBackupStatement(state: MachineState, statement: string) {
  if (!state.backup) return false;
  const text = statement.trim();
  const word = (tokenize(text)[0] ?? "").toLowerCase();
  if (["wbadmin", "wbadmin.exe", "vssadmin", "vssadmin.exe"].includes(word) || word in PS_LABELS) return true;
  if (/^\$\w+\s*=\s*(new-wbpolicy|new-wbfilespec|new-wbbackuptarget|get-wbbackupset|get-wbpolicy|\(get-wbbackupset\))/i.test(text)) return true;
  return /^\(get-wmiobject\s+-list\s+win32_shadowcopy\)\.create\(/i.test(text);
}

export function backupStatement(state: MachineState, statement: string, nowIso: string): BackupResult | null {
  if (!isBackupStatement(state, statement)) return null;
  const text = statement.trim();
  const backup = state.backup!;
  const word = (tokenize(text)[0] ?? "").toLowerCase().replace(/\.exe$/, "");

  if (word === "vssadmin") return vssadmin(state, tokenize(text).slice(1), nowIso);
  if (/^\(get-wmiobject\s+-list\s+win32_shadowcopy\)\.create\(/i.test(text)) {
    const volume = volumeLetter(/create\(\s*["']([^"']+)["']/i.exec(text)?.[1] ?? "");
    if (!volume || !state.fs.volumes.some((item) => eq(item.letter, volume))) return { state, lines: ["Exception calling \"Create\" : \"Invalid parameter \""] };
    const next = addShadowCopy(state, volume, nowIso);
    return { state: next, lines: ["", "__GENUS          : 2", "ReturnValue      : 0", `ShadowID         : ${next.backup!.shadow.copies.at(-1)!.id}`, ""] };
  }

  const requireFeature = (label: string): BackupResult | null =>
    backupInstalled(state) ? null : { state, lines: word === "wbadmin" ? [`'wbadmin' is not recognized as an internal or external command, operable program or batch file. (Install the feature first: Install-WindowsFeature Windows-Server-Backup.)`] : [`${label} : The term '${label}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again. (Install the feature first: Install-WindowsFeature Windows-Server-Backup.)`] };

  if (word === "wbadmin") return requireFeature("wbadmin") ?? wbadmin(state, tokenize(text).slice(1), nowIso);

  // $name = <cmdlet> ...
  const assign = /^\$(\w+)\s*=\s*([\s\S]+)$/.exec(text);
  const expression = assign ? assign[2].trim() : text;
  const stages = expression.split(/\s*\|\s*/);
  const head = parseCommand(stages[0].replace(/^\(\s*/, "").replace(/\s*\)(\[.*\])?$/, ""));
  if (!head) return null;
  const command = head.command;
  const label = PS_LABELS[command] ?? (assign ? PS_LABELS[(tokenize(expression)[0] ?? "").toLowerCase()] : undefined) ?? command;
  if (!(command in PS_LABELS)) return null;
  const missing = requireFeature(label);
  if (missing) return missing;
  const fail = (message: string): BackupResult => ({ state, lines: [`${label} : ${message}`] });
  const one = (names: string[], position?: number) => {
    for (const name of names) {
      const value = head.named[name]?.[0];
      if (value !== undefined) return value;
    }
    return position === undefined ? undefined : head.positional[position];
  };

  switch (command) {
    case "new-wbpolicy":
      return assign ? setVar(state, assign[1], { kind: "policy", files: [], target: null, schedule: [] }) : { state, lines: [] };

    case "new-wbfilespec": {
      const path = one(["filespec"], 0);
      if (!path) return { state, lines: [missingParam(label, "FileSpec")] };
      if (!volumeLetter(path)) return fail(`The file specification '${path}' is not a valid path.`);
      return assign ? setVar(state, assign[1], { kind: "filespec", path: clean(path) }) : { state, lines: [] };
    }

    case "new-wbbackuptarget": {
      const volume = one(["volumepath"], 0);
      if (!volume) return { state, lines: [missingParam(label, "VolumePath")] };
      const letter = volumeLetter(volume);
      if (!letter || !state.fs.volumes.some((item) => eq(item.letter, letter))) return fail(`The volume '${volume}' was not found.`);
      return assign ? setVar(state, assign[1], { kind: "target", volume: `${letter}:` }) : { state, lines: [] };
    }

    case "add-wbfilespec":
    case "add-wbbackuptarget":
    case "set-wbschedule": {
      const policyVar = varOf(state, one(["policy"], 0));
      if (!policyVar || policyVar.kind !== "policy") return fail("Cannot bind argument to parameter 'Policy' because it is null. Create one with $policy = New-WBPolicy first.");
      const next = structuredClone(state);
      const draft = varOf(next, one(["policy"], 0)) as Extract<BackupVar, { kind: "policy" }>;
      if (command === "add-wbfilespec") {
        const spec = varOf(next, one(["filespec"], 1));
        if (!spec || spec.kind !== "filespec") return fail("Cannot bind argument to parameter 'FileSpec' because it is null. Create one with New-WBFileSpec first.");
        if (!draft.files.some((file) => eq(file, spec.path))) draft.files.push(spec.path);
      } else if (command === "add-wbbackuptarget") {
        const target = varOf(next, one(["target"], 1));
        if (!target || target.kind !== "target") return fail("Cannot bind argument to parameter 'Target' because it is null. Create one with New-WBBackupTarget first.");
        draft.target = target.volume;
      } else {
        const raw = /-schedule\s+(.*)$/i.exec(stages[0])?.[1] ?? "";
        const time = /(\d{1,2}):(\d{2})/.exec(raw);
        if (!time) return { state, lines: [missingParam(label, "Schedule")] };
        const pm = /pm/i.test(raw) && Number(time[1]) < 12 ? 12 : 0;
        draft.schedule = [normalizeTime(`${Number(time[1]) + pm}:${time[2]}`)];
      }
      return { state: next, lines: [] };
    }

    case "set-wbpolicy": {
      const policyVar = varOf(state, one(["policy"], 0));
      if (!policyVar || policyVar.kind !== "policy") return fail("Cannot bind argument to parameter 'Policy' because it is null.");
      if (policyVar.files.length === 0) return fail("The policy has nothing to back up. Add a file specification with Add-WBFileSpec.");
      if (!policyVar.target) return fail("The policy has no backup target. Add one with Add-WBBackupTarget.");
      const invalid = validatePolicy(state, policyVar.files, policyVar.target, policyVar.schedule);
      if (invalid) return fail(invalid.replace(/^ERROR - /, ""));
      if (policyVar.schedule.length === 0) return fail("The policy has no schedule. Set one with Set-WBSchedule.");
      const next = structuredClone(state);
      next.backup!.policy = { files: [...policyVar.files], target: policyVar.target, schedule: [...policyVar.schedule] };
      return { state: next, lines: [] };
    }

    case "get-wbpolicy": {
      const policy = backup.policy;
      if (assign) {
        return setVar(state, assign[1], policy ? { kind: "policy", files: [...policy.files], target: policy.target, schedule: [...policy.schedule] } : { kind: "policy", files: [], target: null, schedule: [] });
      }
      if (!policy) return { state, lines: [] };
      return { state, lines: ["", `Schedule         : ${policy.schedule.join(", ")}`, `FilesSpecsToBackup : ${policy.files.join(", ")}`, `BackupTargets    : ${policy.target}`, ""] };
    }

    case "get-wbbackupset": {
      const sorted = [...backup.sets].sort((a, b) => a.time.localeCompare(b.time));
      if (assign) {
        const set = chooseSet(backup, expression);
        return set ? setVar(state, assign[1], { kind: "set", version: set.version }) : fail("No backup set matches. Run Get-WBBackupSet to list them.");
      }
      return { state, lines: psTable(sorted.map((set) => ({ VersionId: set.version, BackupTime: stamp(set.time), BackupTarget: set.target, RecoverableItems: "Volumes, Files" })), ["VersionId", "BackupTime", "BackupTarget", "RecoverableItems"]) };
    }

    case "get-wbsummary": {
      const last = [...backup.sets].sort((a, b) => a.time.localeCompare(b.time)).at(-1);
      return {
        state,
        lines: psTable([{ NumberOfVersions: String(backup.sets.length), LastSuccessfulBackupTime: last ? stamp(last.time) : "", LastBackupTarget: last?.target ?? "", LastBackupResultHR: last ? "0" : "", NextBackupTime: backup.policy ? nextRun(backup.policy.schedule, nowIso) : "" }], ["NumberOfVersions", "LastSuccessfulBackupTime", "LastBackupTarget", "LastBackupResultHR", "NextBackupTime"]),
      };
    }

    case "start-wbfilerecovery": {
      const setVarValue = varOf(state, one(["backupset"]));
      if (!setVarValue || setVarValue.kind !== "set") return { state, lines: [missingParam(label, "BackupSet")] };
      const source = one(["sourcepath"]);
      if (!source) return { state, lines: [missingParam(label, "SourcePath")] };
      const next = structuredClone(state);
      const option = (one(["option"]) ?? "CreateCopyIfExists").toLowerCase();
      const result = restoreInto(next, findSet(next.backup!, setVarValue.version)!, {
        source,
        target: one(["targetpath"]) ?? null,
        recursive: head.switches.has("recursive"),
        permissions: head.switches.has("restoreallpermissions"),
        overwrite: option.startsWith("overwrite") ? "overwrite" : option.startsWith("skip") ? "skip" : "copy",
      });
      if (result.error) return fail(result.error.replace(/^ERROR - /, ""));
      return { state: next, lines: [] };
    }

    default:
      return null;
  }
}

export function defaultBackup(): BackupState {
  return { sets: [], policy: null, vars: {}, shadow: { storage: null, copies: [] }, restores: [] };
}
