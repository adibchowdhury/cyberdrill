import { lookup } from "./fs";
import { parseCommand, tokenize } from "./parse";
import type { DefenderState, DefenderThreat, MachineState } from "./types";

// Microsoft Defender Antivirus on one server: the Defender cmdlets (status, preferences, signatures, scans, threats), real-time
// detection of files written to disk, the scan schedule and exclusions, and tamper protection. Tamper protection is a
// Windows Security setting: Set-MpPreference cannot change it and, while it is on, cannot switch the key protections off.
// There is no Defender for Endpoint portal, no Group Policy and no cloud: signatures update from a simulated source.
// Only machines with state.defender use it.

export type DefenderResult = { state: MachineState; lines: string[] };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// The harmless industry-standard antivirus test string, and a simulated threat marker (never real malware).
export const EICAR = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";
export const SIM_THREAT_MARKER = "HACKLYNX-SIMULATED-THREAT";
export const EICAR_NAME = "Virus:DOS/EICAR_Test_File";
export const SIM_THREAT_NAME = "Trojan:Win32/Wacatac.B!ml";

const SIGNATURES = [
  { marker: EICAR, name: EICAR_NAME, threatId: 2147519003, severity: 5, remediates: true },
  { marker: SIM_THREAT_MARKER, name: SIM_THREAT_NAME, threatId: 2147726914, severity: 5, remediates: false },
];

export const STALE_SIGNATURES = "2026-12-12T16:40:00.000Z";

export function defaultDefender(): DefenderState {
  return {
    realTime: true,
    behavior: true,
    ioav: true,
    cloud: 2,
    tamper: false,
    scanDay: 0,
    scanTime: "02:00:00",
    scanParameters: 1,
    signatureInterval: 0,
    signatureUpdated: STALE_SIGNATURES,
    signatureVersion: "1.427.118.0",
    signatureCurrent: false,
    exclusionPath: [],
    exclusionExtension: [],
    exclusionProcess: [],
    threats: [],
    known: [],
    lastQuickScan: null,
    lastFullScan: null,
    nextThreatId: 1,
  };
}

// ---- helpers ----

const pad2 = (value: number) => String(value).padStart(2, "0");
function stamp(iso: string) {
  const date = new Date(iso);
  const hours = date.getUTCHours();
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear()} ${hours % 12 === 0 ? 12 : hours % 12}:${pad2(date.getUTCMinutes())}:${pad2(date.getUTCSeconds())} ${hours < 12 ? "AM" : "PM"}`;
}
function stampShort(iso: string) {
  return stamp(iso).replace(/:\d\d (AM|PM)$/, " $1");
}
const trimSlash = (path: string) => (/^[a-z]:\\$/i.test(path) ? path : path.replace(/\\+$/, ""));
const under = (path: string, root: string) => {
  const base = trimSlash(root).toLowerCase();
  const full = path.toLowerCase();
  return full === base || full.startsWith(base.endsWith("\\") ? base : `${base}\\`);
};
const extensionOf = (path: string) => {
  const name = path.slice(path.lastIndexOf("\\") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
};

export function isExcluded(defender: DefenderState, path: string) {
  if (defender.exclusionPath.some((root) => under(path, root))) return true;
  return defender.exclusionExtension.some((ext) => ext.replace(/^\./, "").toLowerCase() === extensionOf(path));
}

// Every file in the simulated file system that holds a threat marker, with its path.
function infectedFiles(state: MachineState) {
  const found: { path: string; id: string; signature: (typeof SIGNATURES)[number] }[] = [];
  for (const [key, id] of Object.entries(state.fs.index)) {
    const node = state.fs.nodes[id];
    if (!node || node.type !== "file" || !node.content) continue;
    const signature = SIGNATURES.find((item) => node.content!.includes(item.marker));
    if (!signature) continue;
    found.push({ path: pathOfKey(state, key, id), id, signature });
  }
  return found;
}
function pathOfKey(state: MachineState, key: string, id: string) {
  // Rebuild the path with its original capitals from the node names.
  const parts: string[] = [];
  let node = state.fs.nodes[id];
  while (node && node.parentId) {
    parts.unshift(node.name);
    node = state.fs.nodes[node.parentId];
  }
  return parts.length > 0 ? `${key.slice(0, 2).toUpperCase()}\\${parts.join("\\")}` : key;
}

function removeFile(state: MachineState, id: string, key: string) {
  delete state.fs.nodes[id];
  for (const [index, value] of Object.entries(state.fs.index)) if (value === id || index === key.toLowerCase()) delete state.fs.index[index];
}

function record(defender: DefenderState, signature: (typeof SIGNATURES)[number], path: string, nowIso: string, source: "realtime" | "scan", remediated: boolean) {
  defender.threats.push({
    id: defender.nextThreatId,
    name: signature.name,
    path,
    active: !remediated,
    action: remediated ? "Quarantined" : "None",
    time: nowIso,
    source,
    severity: signature.severity,
  });
  defender.nextThreatId += 1;
}

// Real-time protection: run after every file change. A file with a threat marker is quarantined at once when protection
// is on and the file is not excluded. Otherwise it stays (and is remembered as unseen), so only a scan can find it.
export function defenderSweep(state: MachineState, nowIso: string): MachineState {
  const defender = state.defender;
  if (!defender) return state;
  const pending = infectedFiles(state).filter((file) => !defender.known.includes(file.path.toLowerCase()));
  if (pending.length === 0) return state;
  const next = structuredClone(state);
  const target = next.defender!;
  for (const file of pending) {
    if (target.realTime && !isExcluded(target, file.path)) {
      record(target, file.signature, file.path, nowIso, "realtime", true);
      removeFile(next, file.id, file.path);
    } else target.known.push(file.path.toLowerCase());
  }
  return next;
}

// The line a shell shows when real-time protection blocked what a command just wrote.
export function defenderBlockedMessage(before: MachineState, after: MachineState, statement: string) {
  const was = before.defender?.threats.length ?? 0;
  const now = after.defender?.threats.length ?? 0;
  if (now <= was || after.defender!.threats[now - 1].source !== "realtime") return null;
  const word = tokenize(statement)[0] ?? "";
  const label = /^[a-z]+-[a-z]+$/i.test(word) ? word.replace(/(^|-)([a-z])/g, (_, dash: string, letter: string) => dash + letter.toUpperCase()) : word;
  return `${label} : Operation did not complete successfully because the file contains a virus or potentially unwanted software.`;
}

// ---- scans ----

const QUICK_SCAN_PLACES = /^c:\\(users|programdata|windows\\temp)(\\|$)/i;

function scan(state: MachineState, type: "quick" | "full" | "custom", scanPath: string | null, nowIso: string): MachineState {
  const next = structuredClone(state);
  const defender = next.defender!;
  const files = infectedFiles(next).filter((file) => {
    if (isExcluded(defender, file.path)) return false;
    if (defender.threats.some((threat) => threat.active && eq(threat.path, file.path))) return false;
    if (type === "quick") return QUICK_SCAN_PLACES.test(file.path);
    if (type === "custom") return Boolean(scanPath && under(file.path, scanPath));
    return true;
  });
  for (const file of files) {
    record(defender, file.signature, file.path, nowIso, "scan", file.signature.remediates);
    if (file.signature.remediates) removeFile(next, file.id, file.path);
    else defender.known.push(file.path.toLowerCase());
  }
  if (type === "quick") defender.lastQuickScan = nowIso;
  if (type === "full") defender.lastFullScan = nowIso;
  return next;
}

// ---- objects and formatting ----

type Value = string | number | boolean | null | string[];
type Row = [string, Value];
type Obj = Row[];

const DAY_NAMES = ["Everyday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Never"];

function statusObject(state: MachineState, nowIso: string): Obj {
  const d = state.defender!;
  const ageDays = (iso: string | null) => (iso ? Math.max(0, Math.floor((Date.parse(nowIso) - Date.parse(iso)) / 86_400_000)) : 4294967295);
  const updated = d.signatureUpdated;
  return [
    ["AMEngineVersion", "1.1.25080.5"],
    ["AMProductVersion", "4.18.25080.5"],
    ["AMRunningMode", "Normal"],
    ["AMServiceEnabled", true],
    ["AntispywareEnabled", true],
    ["AntispywareSignatureLastUpdated", stamp(updated)],
    ["AntispywareSignatureVersion", d.signatureVersion],
    ["AntivirusEnabled", true],
    ["AntivirusSignatureAge", d.signatureCurrent ? 0 : ageDays(d.signatureUpdated)],
    ["AntivirusSignatureLastUpdated", stamp(updated)],
    ["AntivirusSignatureVersion", d.signatureVersion],
    ["BehaviorMonitorEnabled", d.behavior],
    ["ComputerState", 0],
    ["FullScanAge", ageDays(d.lastFullScan)],
    ["IoavProtectionEnabled", d.ioav],
    ["IsTamperProtected", d.tamper],
    ["NISEnabled", true],
    ["OnAccessProtectionEnabled", d.realTime],
    ["QuickScanAge", ageDays(d.lastQuickScan)],
    ["RealTimeProtectionEnabled", d.realTime],
  ];
}

function preferenceObject(state: MachineState): Obj {
  const d = state.defender!;
  return [
    ["DisableBehaviorMonitoring", !d.behavior],
    ["DisableIOAVProtection", !d.ioav],
    ["DisableRealtimeMonitoring", !d.realTime],
    ["ExclusionExtension", d.exclusionExtension.length ? [...d.exclusionExtension] : null],
    ["ExclusionPath", d.exclusionPath.length ? [...d.exclusionPath] : null],
    ["ExclusionProcess", d.exclusionProcess.length ? [...d.exclusionProcess] : null],
    ["MAPSReporting", d.cloud],
    ["ScanParameters", d.scanParameters],
    ["ScanScheduleDay", d.scanDay],
    ["ScanScheduleTime", d.scanTime],
    ["SignatureUpdateInterval", d.signatureInterval],
  ];
}

function threatId(name: string) {
  return SIGNATURES.find((item) => item.name === name)?.threatId ?? 0;
}
function threatObject(threat: DefenderThreat): Obj {
  return [
    ["CidsIds", ["0x00000000"]],
    ["DidThreatExecute", false],
    ["IsActive", threat.active],
    ["Resources", [`file:_${threat.path}`]],
    ["RollupStatus", threat.active ? 1 : 3],
    ["SchemaVersion", "1.0.0.0"],
    ["SeverityID", threat.severity],
    ["ThreatID", threatId(threat.name)],
    ["ThreatName", threat.name],
    ["TypeID", 0],
  ];
}
function detectionObject(threat: DefenderThreat): Obj {
  return [
    ["ActionSuccess", !threat.active],
    ["CurrentThreatExecutionStatusID", 0],
    ["DetectionID", `{7B2C${String(threat.id).padStart(4, "0")}-5E1A-4C0B-9D3F-0A1B2C3D4E5F}`],
    ["DomainUser", "SQL01\\Administrator"],
    ["InitialDetectionTime", stamp(threat.time)],
    ["ProcessName", threat.source === "realtime" ? "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" : "Unknown"],
    ["Resources", [`file:_${threat.path}`]],
    ["ThreatID", threatId(threat.name)],
  ];
}

function show(value: Value) {
  if (value === null) return "";
  if (Array.isArray(value)) return `{${value.join(", ")}}`;
  if (typeof value === "boolean") return value ? "True" : "False";
  return String(value);
}
const keyOf = (obj: Obj, name: string) => obj.find(([key]) => eq(key, name));

function formatList(objs: Obj[], names: string[] | null) {
  const lines: string[] = [];
  objs.forEach((obj) => {
    const rows = names ? names.flatMap((name) => (name === "*" ? obj : [keyOf(obj, name) ?? ([name, null] as Row)])) : obj;
    const width = Math.max(...rows.map(([key]) => key.length));
    lines.push("");
    for (const [key, value] of rows) lines.push(`${key.padEnd(width)} : ${show(value)}`);
  });
  if (lines.length) lines.push("");
  return lines;
}

function formatTable(objs: Obj[], names: string[]) {
  const columns = names.flatMap((name) => (name === "*" ? objs[0].map(([key]) => key) : [keyOf(objs[0], name)?.[0] ?? name]));
  const cells = objs.map((obj) => columns.map((column) => keyOf(obj, column)?.[1] ?? null));
  const width = columns.map((column, index) => Math.max(column.length, ...cells.map((row) => show(row[index]).length)));
  const numeric = columns.map((_, index) => cells.every((row) => typeof row[index] === "number"));
  const pad = (text: string, index: number) => (numeric[index] ? text.padStart(width[index]) : text.padEnd(width[index]));
  return [
    "",
    columns.map((column, index) => pad(column, index)).join(" ").trimEnd(),
    columns.map((column, index) => pad("-".repeat(column.length), index)).join(" ").trimEnd(),
    ...cells.map((row) => row.map((cell, index) => pad(show(cell), index)).join(" ").trimEnd()),
    "",
  ];
}

// PowerShell shows an object with four properties or fewer as a table and any more as a list.
function render(objs: Obj[], names: string[] | null, mode: "auto" | "list" | "table") {
  if (objs.length === 0) return [];
  const count = names ? (names.includes("*") ? objs[0].length : names.length) : objs[0].length;
  const asTable = mode === "table" || (mode === "auto" && names !== null && count <= 4);
  return asTable ? formatTable(objs, names ?? ["*"]) : formatList(objs, names);
}

// ---- Windows Security (tamper protection) ----

export function setTamperProtection(state: MachineState, on: boolean): MachineState {
  if (!state.defender) return state;
  const next = structuredClone(state);
  next.defender!.tamper = on;
  return next;
}
export function setRealTimeProtection(state: MachineState, on: boolean): MachineState {
  if (!state.defender) return state;
  const next = structuredClone(state);
  next.defender!.realTime = on;
  return next;
}
export function setCloudProtection(state: MachineState, on: boolean): MachineState {
  if (!state.defender) return state;
  const next = structuredClone(state);
  next.defender!.cloud = on ? 2 : 0;
  return next;
}

// ---- the cmdlets ----

const CMDLETS: Record<string, string> = {
  "get-mpcomputerstatus": "Get-MpComputerStatus",
  "get-mppreference": "Get-MpPreference",
  "set-mppreference": "Set-MpPreference",
  "add-mppreference": "Add-MpPreference",
  "remove-mppreference": "Remove-MpPreference",
  "update-mpsignature": "Update-MpSignature",
  "start-mpscan": "Start-MpScan",
  "get-mpthreat": "Get-MpThreat",
  "get-mpthreatdetection": "Get-MpThreatDetection",
  "remove-mpthreat": "Remove-MpThreat",
};

// Parameters that exist but that this simulation does not model: accepted and ignored.
const IGNORED = new Set([
  "disablescriptscanning", "disableemailscanning", "disablearchivescanning", "disableremovabledrivescanning", "disableblockatfirstseen",
  "puaprotection", "scanavgcpuloadfactor", "randomizescheduletasktimes", "submitsamplesconsent", "cloudblocklevel", "cloudextendedtimeout",
  "checkforsignaturesbeforerunningscan", "disablecatchupfullscan", "disablecatchupquickscan", "remediationscheduleday", "remediationscheduletime",
  "disablerestorepoint", "disablescanningmappednetworkdrivesforfullscan", "disablescanningnetworkfiles", "scanonlyifidleenabled", "quickscanbeginstarttime",
  "signaturescheduleday", "signaturescheduletime", "signaturefirstauupdate", "threatidDefaultaction_ids", "unknownthreatdefaultaction", "lowthreatdefaultaction",
  "moderatethreatdefaultaction", "highthreatdefaultaction", "severethreatdefaultaction", "enablenetworkprotection", "enablecontrolledfolderaccess",
]);

export function isDefenderStatement(state: MachineState, statement: string) {
  if (!state.defender) return false;
  const text = statement.trim().replace(/^\(\s*/, "");
  const head = (tokenize(text.replace(/[()|]/g, " "))[0] ?? "").toLowerCase();
  if (head in CMDLETS) return true;
  return /^get-winevent\b/i.test(text) && /windows defender/i.test(text);
}

const asBool = (value: string | undefined) => {
  const text = (value ?? "").toLowerCase();
  if (text === "$true" || text === "true" || text === "1") return true;
  if (text === "$false" || text === "false" || text === "0") return false;
  return null;
};

function setTime(text: string) {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text.trim());
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  return `${pad2(Number(match[1]))}:${match[2]}:${match[3] ?? "00"}`;
}

function parseDay(text: string) {
  if (/^\d+$/.test(text)) return Number(text) <= 8 ? Number(text) : null;
  const index = DAY_NAMES.findIndex((name) => eq(name, text));
  return index < 0 ? null : index;
}

function preferenceCommand(state: MachineState, command: string, label: string, args: string): DefenderResult {
  // -Parameter:$value is the same as -Parameter $value.
  const parsed = parseCommand("x " + args.replace(/(\s-\w+):(\$\w+|\w+)/g, "$1 $2"));
  if (!parsed) return { state, lines: [] };
  const next = structuredClone(state);
  const d = next.defender!;
  const fail = (message: string): DefenderResult => ({ state, lines: [`${label} : ${message}`] });
  const exclusions = command !== "set-mppreference";
  const list = (name: string) => parsed.named[name] ?? [];
  const names = [...Object.keys(parsed.named), ...parsed.switches];
  for (const name of names) {
    const known = exclusions
      ? ["exclusionpath", "exclusionextension", "exclusionprocess"]
      : ["disablerealtimemonitoring", "disablebehaviormonitoring", "disableioavprotection", "mapsreporting", "scanparameters", "scanscheduleday", "scheduletime", "scanscheduletime", "signatureupdateinterval", "exclusionpath", "exclusionextension", "exclusionprocess", "force", "confirm", "whatif"];
    if (!known.includes(name) && !(command === "set-mppreference" && IGNORED.has(name))) return fail(`A parameter cannot be found that matches parameter name '${name}'.`);
  }
  if (parsed.positional.length > 0) return fail(`A positional parameter cannot be found that accepts argument '${parsed.positional[0]}'.`);
  for (const switchName of parsed.switches) {
    if (switchName !== "force" && switchName !== "confirm" && switchName !== "whatif") return fail(`Missing an argument for parameter '${switchName}'. Specify a parameter of type 'System.String' and try again.`);
  }

  const protectionOff = (name: string, key: "realTime" | "behavior" | "ioav") => {
    const value = asBool(list(name)[0]);
    if (value === null) return `Cannot process argument transformation on parameter '${name}'. Cannot convert value "${list(name)[0]}" to type "System.Boolean". Boolean parameters accept only Boolean values and numbers, such as $True, $False, 1 or 0.`;
    // Tamper protection silently keeps the protection on: the cmdlet reports success and the setting does not change.
    if (value && d.tamper) return null;
    d[key] = !value;
    return null;
  };
  if (list("disablerealtimemonitoring").length) {
    const error = protectionOff("disablerealtimemonitoring", "realTime");
    if (error) return fail(error);
  }
  if (list("disablebehaviormonitoring").length) {
    const error = protectionOff("disablebehaviormonitoring", "behavior");
    if (error) return fail(error);
  }
  if (list("disableioavprotection").length) {
    const error = protectionOff("disableioavprotection", "ioav");
    if (error) return fail(error);
  }
  if (list("mapsreporting").length) {
    const text = list("mapsreporting")[0];
    const index = ["disabled", "basic", "advanced"].indexOf(text.toLowerCase());
    const value = /^[0-2]$/.test(text) ? Number(text) : index;
    if (value < 0) return fail(`Cannot process argument transformation on parameter 'MAPSReporting'. Cannot convert value "${text}" to type "Microsoft.PowerShell.Cmdletization.GeneratedTypes.MpPreference.MAPSReportingType". Error: "Unable to match the identifier name ${text} to a valid enumerator name. Specify one of the following enumerator names and try again: Disabled, Basic, Advanced"`);
    if (!(value === 0 && d.tamper)) d.cloud = value;
  }
  if (list("scanparameters").length) {
    const text = list("scanparameters")[0];
    const value = /^(quickscan|1)$/i.test(text) ? 1 : /^(fullscan|2)$/i.test(text) ? 2 : null;
    if (value === null) return fail(`Cannot process argument transformation on parameter 'ScanParameters'. Cannot convert value "${text}" to type "Microsoft.PowerShell.Cmdletization.GeneratedTypes.MpPreference.ScanParameters". Error: "Unable to match the identifier name ${text} to a valid enumerator name. Specify one of the following enumerator names and try again: QuickScan, FullScan"`);
    d.scanParameters = value;
  }
  if (list("scanscheduleday").length) {
    const text = list("scanscheduleday")[0];
    const value = parseDay(text);
    if (value === null) return fail(`Cannot process argument transformation on parameter 'ScanScheduleDay'. Cannot convert value "${text}" to type "Microsoft.PowerShell.Cmdletization.GeneratedTypes.MpPreference.Day". Error: "Unable to match the identifier name ${text} to a valid enumerator name. Specify one of the following enumerator names and try again: Everyday, Sunday, Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Never"`);
    d.scanDay = value;
  }
  const timeText = list("scanscheduletime")[0] ?? list("scheduletime")[0];
  if (timeText !== undefined) {
    const value = setTime(timeText);
    if (!value) return fail(`Cannot process argument transformation on parameter 'ScanScheduleTime'. Cannot convert value "${timeText}" to type "System.DateTime". Error: "The string was not recognized as a valid DateTime. There is an unknown word starting at index 0."`);
    d.scanTime = value;
  }
  if (list("signatureupdateinterval").length) {
    const text = list("signatureupdateinterval")[0];
    if (!/^\d+$/.test(text)) return fail(`Cannot process argument transformation on parameter 'SignatureUpdateInterval'. Cannot convert value "${text}" to type "System.UInt32". Error: "Input string was not in a correct format."`);
    d.signatureInterval = Number(text);
  }
  const lists: [string, "exclusionPath" | "exclusionExtension" | "exclusionProcess"][] = [
    ["exclusionpath", "exclusionPath"],
    ["exclusionextension", "exclusionExtension"],
    ["exclusionprocess", "exclusionProcess"],
  ];
  for (const [name, key] of lists) {
    const values = list(name);
    if (values.length === 0) continue;
    if (command === "set-mppreference") d[key] = [...values];
    else if (command === "add-mppreference") {
      for (const value of values) if (!d[key].some((item) => eq(trimSlash(item), trimSlash(value)))) d[key].push(value);
    } else d[key] = d[key].filter((item) => !values.some((value) => eq(trimSlash(item), trimSlash(value))));
  }
  return { state: next, lines: [] };
}

function threatPath(threat: DefenderThreat) {
  return threat.path;
}

export function defenderStatement(state: MachineState, statement: string, nowIso: string): DefenderResult | null {
  if (!isDefenderStatement(state, statement)) return null;
  const text = statement.trim();
  const defender = state.defender!;

  if (/^get-winevent\b/i.test(text)) {
    const wants = /id\s*=\s*([\d,\s]+)/i.exec(text)?.[1].split(",").map((item) => Number(item.trim())) ?? [1116, 1117];
    const events = [...defender.threats].reverse().flatMap((threat) => {
      const rows = [] as { time: string; id: number; message: string }[];
      if (!threat.active) rows.push({ time: threat.time, id: 1117, message: `Microsoft Defender Antivirus has taken action to protect this machine from malware or other potentially unwanted software.\n Name: ${threat.name}\n Path: file:_${threatPath(threat)}\n Action: ${threat.action === "Removed" ? "Remove" : "Quarantine"}` });
      rows.push({ time: threat.time, id: 1116, message: `Microsoft Defender Antivirus has detected malware or other potentially unwanted software.\n Name: ${threat.name}\n Path: file:_${threatPath(threat)}\n Detection origin: Local machine` });
      return rows;
    }).filter((event) => wants.includes(event.id));
    const max = Number(/-MaxEvents\s+(\d+)/i.exec(text)?.[1] ?? events.length);
    const shown = events.slice(0, max);
    if (shown.length === 0) return { state, lines: ["Get-WinEvent : No events were found that match the specified selection criteria."] };
    const lines = ["", "   ProviderName: Microsoft-Windows-Windows Defender", "", "TimeCreated                     Id LevelDisplayName Message", "-----------                     -- ---------------- -------"];
    for (const event of shown) lines.push(`${stamp(event.time).padEnd(31)} ${String(event.id).padStart(4)} ${(event.id === 1116 ? "Warning" : "Information").padEnd(16)} ${event.message.split("\n")[0]}`);
    return { state, lines: [...lines, ""] };
  }

  // (Get-Mp...).Property
  const property = /^\(\s*([\w-]+)([^)]*)\)\s*\.\s*(\w+)\s*$/.exec(text);
  const pipe = property ? null : text.split(/\s*\|\s*/);
  const headText = property ? `${property[1]}${property[2]}` : pipe![0];
  const stages = pipe ? pipe.slice(1) : [];
  const word = (tokenize(headText)[0] ?? "").toLowerCase();
  const label = CMDLETS[word];
  if (!label) return null;
  const args = headText.slice(headText.toLowerCase().indexOf(word) + word.length);

  let objects: Obj[] | null = null;
  switch (word) {
    case "get-mpcomputerstatus":
      objects = [statusObject(state, nowIso)];
      break;
    case "get-mppreference":
      objects = [preferenceObject(state)];
      break;
    case "get-mpthreat":
      objects = defender.threats.map(threatObject);
      break;
    case "get-mpthreatdetection":
      objects = defender.threats.map(detectionObject);
      break;
    case "set-mppreference":
    case "add-mppreference":
    case "remove-mppreference": {
      if (!args.trim()) return { state, lines: [`${label} : Cannot validate argument: specify at least one parameter to change.`] };
      return preferenceCommand(state, word, label, args);
    }
    case "update-mpsignature": {
      const next = structuredClone(state);
      next.defender!.signatureUpdated = nowIso;
      next.defender!.signatureCurrent = true;
      next.defender!.signatureVersion = "1.431.55.0";
      return { state: next, lines: [] };
    }
    case "start-mpscan": {
      const parsed = parseCommand("x " + args);
      const type = (parsed?.named["scantype"]?.[0] ?? "QuickScan").toLowerCase();
      const scanPath = parsed?.named["scanpath"]?.[0] ?? null;
      if (!["quickscan", "fullscan", "customscan"].includes(type)) return { state, lines: [`${label} : Cannot process argument transformation on parameter 'ScanType'. Cannot convert value "${parsed?.named["scantype"]?.[0]}" to type "Microsoft.PowerShell.Cmdletization.GeneratedTypes.MpScan.ScanType". Error: "Unable to match the identifier name ${parsed?.named["scantype"]?.[0]} to a valid enumerator name. Specify one of the following enumerator names and try again: QuickScan, FullScan, CustomScan"`] };
      if (type === "customscan" && !scanPath) return { state, lines: [`${label} : A custom scan needs a path. Specify the folder or file with -ScanPath.`] };
      if (type === "customscan" && !lookup(state.fs, scanPath!).node) return { state, lines: [`${label} : The path '${scanPath}' does not exist.`] };
      return { state: scan(state, type === "quickscan" ? "quick" : type === "fullscan" ? "full" : "custom", scanPath, nowIso), lines: [] };
    }
    case "remove-mpthreat": {
      if (!defender.threats.some((threat) => threat.active)) return { state, lines: [] };
      const next = structuredClone(state);
      for (const threat of next.defender!.threats) {
        if (!threat.active) continue;
        const found = lookup(next.fs, threat.path).node;
        if (found) removeFile(next, found.id, threat.path);
        threat.active = false;
        threat.action = "Removed";
      }
      return { state: next, lines: [] };
    }
    default:
      return null;
  }

  if (property) {
    const row = keyOf(objects[0] ?? [], property[3]);
    if (!row) return { state, lines: [] };
    const value = row[1];
    return { state, lines: value === null ? [] : Array.isArray(value) ? value : [show(value)] };
  }

  // Output stages: Select-Object, Format-List, Format-Table.
  let names: string[] | null = null;
  let mode: "auto" | "list" | "table" = "auto";
  let expand: string | null = null;
  for (const stage of stages) {
    const parts = tokenize(stage.replace(/,/g, " , "));
    const verb = (parts[0] ?? "").toLowerCase();
    const rest = parseCommand(stage.replace(/,/g, " , "));
    const given = [...(rest?.positional ?? []), ...(rest?.named["property"] ?? [])];
    if (verb === "select-object" || verb === "select") {
      const wanted = rest?.named["expandproperty"]?.[0];
      if (wanted) expand = wanted;
      else names = given.length ? given : names;
    } else if (verb === "format-list" || verb === "fl") {
      mode = "list";
      names = given.length ? given : names;
    } else if (verb === "format-table" || verb === "ft") {
      mode = "table";
      names = given.length ? given : names;
    } else return null;
  }
  if (expand) {
    const out: string[] = [];
    for (const obj of objects) {
      const value = keyOf(obj, expand)?.[1];
      if (value === null || value === undefined) continue;
      out.push(...(Array.isArray(value) ? value : [show(value)]));
    }
    return { state, lines: out };
  }
  if (objects.length === 0) return { state, lines: [] };
  return { state, lines: render(objects, names, mode) };
}

export { stampShort, stamp as defenderStamp };
