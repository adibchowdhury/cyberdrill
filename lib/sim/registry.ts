import { applyFs, lookup, normalizePath } from "./fs";
import type { MachineState } from "./types";

// The simulated registry only has the HKEY_LOCAL_MACHINE hive. Keys are stored as "HKLM:\Path".
// A number is a REG_DWORD value; a string is a REG_SZ value.

const HIVES = [
  ["HKEY_LOCAL_MACHINE", "HKLM:"],
  ["HKLM:", "HKLM:"],
  ["HKLM", "HKLM:"],
] as const;

export function normalizeKey(input: string): string | null {
  const text = input.trim().replace(/\//g, "\\").replace(/\\+$/, "");
  for (const [prefix, canonical] of HIVES) {
    if (text.toLowerCase() === prefix.toLowerCase()) return canonical;
    if (text.toLowerCase().startsWith(`${prefix.toLowerCase()}\\`)) return `${canonical}${text.slice(prefix.length)}`;
  }
  return null;
}

export function keyOf(state: MachineState, input: string): string | null {
  const normalized = normalizeKey(input);
  if (!normalized) return null;
  return Object.keys(state.registry).find((key) => key.toLowerCase() === normalized.toLowerCase()) ?? null;
}

// A key exists when it is stored, or when it is a parent of a stored key.
export function keyExists(state: MachineState, input: string): boolean {
  const normalized = normalizeKey(input);
  if (!normalized) return false;
  const lower = normalized.toLowerCase();
  if (lower === "hklm:") return true;
  return Object.keys(state.registry).some((key) => key.toLowerCase() === lower || key.toLowerCase().startsWith(`${lower}\\`));
}

export function subkeysOf(state: MachineState, input: string): string[] {
  const normalized = normalizeKey(input);
  if (!normalized) return [];
  const prefix = `${normalized}\\`.toLowerCase();
  const found = new Map<string, string>();
  for (const key of Object.keys(state.registry)) {
    if (!key.toLowerCase().startsWith(prefix)) continue;
    const name = key.slice(prefix.length).split("\\")[0];
    if (name && !found.has(name.toLowerCase())) found.set(name.toLowerCase(), name);
  }
  return [...found.values()].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
}

export function fullKeyName(key: string) {
  return key.toLowerCase().startsWith("hklm:") ? `HKEY_LOCAL_MACHINE${key.slice(5)}` : key;
}

export function valueName(values: Record<string, string | number>, name: string) {
  return Object.keys(values).find((item) => item.toLowerCase() === name.toLowerCase()) ?? null;
}

export function setRegistryValue(state: MachineState, key: string, name: string, value: string | number): MachineState {
  const next = structuredClone(state);
  const stored = Object.keys(next.registry).find((item) => item.toLowerCase() === key.toLowerCase()) ?? key;
  const values = (next.registry[stored] ??= {});
  const existing = valueName(values, name) ?? name;
  values[existing] = value;
  return next;
}

export function dword(value: number) {
  return `dword:${(value >>> 0).toString(16).padStart(8, "0")}`;
}

function typeName(value: string | number) {
  return typeof value === "number" ? "REG_DWORD" : "REG_SZ";
}

function escapeReg(text: string) {
  return text.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export function exportText(state: MachineState, key: string): string {
  const prefix = key.toLowerCase();
  const keys = Object.keys(state.registry)
    .filter((item) => item.toLowerCase() === prefix || item.toLowerCase().startsWith(`${prefix}\\`))
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const lines = ["Windows Registry Editor Version 5.00", ""];
  for (const item of keys) {
    lines.push(`[${fullKeyName(item)}]`);
    for (const [name, value] of Object.entries(state.registry[item])) {
      lines.push(`"${escapeReg(name)}"=${typeof value === "number" ? dword(value) : `"${escapeReg(value)}"`}`);
    }
    lines.push("");
  }
  return lines.join("\r\n");
}

function unescapeReg(text: string) {
  return text.replace(/\\(["\\])/g, "$1");
}

type Imported = { key: string; values: Record<string, string | number> };

export function parseRegFile(text: string): Imported[] | null {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (lines[0]?.trim() !== "Windows Registry Editor Version 5.00") return null;
  const keys: Imported[] = [];
  let current: Imported | null = null;
  for (const raw of lines.slice(1)) {
    const line = raw.trim();
    if (!line) continue;
    const header = line.match(/^\[(.+)\]$/);
    if (header) {
      const key = normalizeKey(header[1]);
      if (!key) return null;
      current = { key, values: {} };
      keys.push(current);
      continue;
    }
    if (!current) return null;
    const dwordValue = line.match(/^"((?:[^"\\]|\\.)*)"=dword:([0-9a-fA-F]{8})$/);
    if (dwordValue) {
      current.values[unescapeReg(dwordValue[1])] = parseInt(dwordValue[2], 16);
      continue;
    }
    const stringValue = line.match(/^"((?:[^"\\]|\\.)*)"="((?:[^"\\]|\\.)*)"$/);
    if (stringValue) {
      current.values[unescapeReg(stringValue[1])] = unescapeReg(stringValue[2]);
      continue;
    }
    return null;
  }
  return keys;
}

export type RegResult = { state: MachineState; lines: string[] };

const OK = "The operation completed successfully.";
const SYNTAX = ["ERROR: Invalid syntax.", "Type \"REG /?\" for usage."];
const MISSING_KEY = "ERROR: The system was unable to find the specified registry key or value.";

function option(args: string[], names: string[]) {
  const index = args.findIndex((item) => names.includes(item.toLowerCase()));
  return index < 0 ? undefined : (args[index + 1] ?? "");
}

function hasFlag(args: string[], names: string[]) {
  return args.some((item) => names.includes(item.toLowerCase()));
}

function queryLines(state: MachineState, keyName: string, only?: string): string[] {
  const values = state.registry[keyName] ?? {};
  const lines = ["", fullKeyName(keyName)];
  for (const [name, value] of Object.entries(values)) {
    if (only !== undefined && name.toLowerCase() !== only.toLowerCase()) continue;
    const shown = typeof value === "number" ? `0x${(value >>> 0).toString(16)}` : value;
    lines.push(`    ${name || "(Default)"}    ${typeName(value)}    ${shown}`);
  }
  return lines;
}

// reg.exe: query, add, export and import. `args` are the tokens after "reg".
export function regCommand(state: MachineState, args: string[], cwd: string, now: string): RegResult {
  const fail = (...lines: string[]): RegResult => ({ state, lines });
  const verb = (args[0] ?? "").toLowerCase();
  const rest = args.slice(1);
  if (verb === "query") {
    const target = rest[0];
    if (!target) return fail(...SYNTAX);
    const keyName = keyOf(state, target);
    if (!keyName) return fail(...(keyExists(state, target) ? [] : [MISSING_KEY]));
    const only = option(rest, ["/v"]);
    if (only !== undefined && !valueName(state.registry[keyName], only)) return fail(MISSING_KEY);
    const lines = queryLines(state, keyName, only);
    if (only === undefined) for (const sub of subkeysOf(state, keyName)) lines.push(fullKeyName(`${keyName}\\${sub}`));
    return fail(...lines, "");
  }
  if (verb === "add") {
    const target = rest[0];
    const name = option(rest, ["/v"]);
    if (!target || !normalizeKey(target)) return fail(...SYNTAX);
    if (name === undefined) return fail("ERROR: Invalid syntax.", "Type \"REG ADD /?\" for usage.");
    const kind = (option(rest, ["/t"]) ?? "REG_SZ").toUpperCase();
    const data = option(rest, ["/d"]) ?? "";
    let value: string | number;
    if (kind === "REG_SZ") value = data;
    else if (kind === "REG_DWORD") {
      const number = /^0x[0-9a-f]+$/i.test(data) ? parseInt(data, 16) : /^\d+$/.test(data) ? Number(data) : Number.NaN;
      if (!Number.isFinite(number) || number > 0xffffffff) return fail("ERROR: Invalid syntax.", "Type \"REG ADD /?\" for usage.");
      value = number;
    } else return fail("ERROR: Invalid syntax.", "Type \"REG ADD /?\" for usage.");
    const keyName = keyOf(state, target) ?? normalizeKey(target)!;
    const values = state.registry[keyName];
    const existing = values ? valueName(values, name) : null;
    // Without /f, reg add asks before replacing a value. The simulator cannot answer, so it refuses.
    if (existing && !hasFlag(rest, ["/f"])) return fail(`Value ${name} exists, overwrite(Yes/No)? No`, "The operation was canceled by the user.");
    return { state: setRegistryValue(state, keyName, name, value), lines: [OK] };
  }
  if (verb === "export") {
    const target = rest[0];
    const file = rest[1];
    if (!target || !file) return fail(...SYNTAX);
    if (!normalizeKey(target)) return fail(...SYNTAX);
    if (!keyExists(state, target) || !Object.keys(state.registry).some((key) => key.toLowerCase().startsWith(normalizeKey(target)!.toLowerCase()))) return fail(MISSING_KEY);
    const path = normalizePath(file, cwd);
    const existing = lookup(state.fs, path).node;
    if (existing && !hasFlag(rest, ["/y"])) return fail(`Overwrite ${path} (Yes/No)? No`, "The operation was canceled by the user.");
    const normalized = normalizeKey(target)!;
    const text = exportText(state, normalized);
    const result = applyFs(state, existing ? { type: "fs.write", path, cwd, content: text } : { type: "fs.create", path, cwd, item: "file", content: text }, now);
    if (result.error) return fail(result.error.code === "not-found" ? "ERROR: The system cannot find the path specified." : "ERROR: Access is denied.");
    return { state: result.state, lines: [OK] };
  }
  if (verb === "import") {
    const file = rest[0];
    if (!file) return fail(...SYNTAX);
    const found = lookup(state.fs, normalizePath(file, cwd));
    if (!found.node || found.node.type !== "file") return fail("ERROR: The system cannot find the file specified.");
    const keys = parseRegFile(found.node.content ?? "");
    if (!keys) return fail("ERROR: Error accessing the registry.");
    let next = state;
    for (const item of keys) {
      const keyName = keyOf(next, item.key) ?? item.key;
      if (!next.registry[keyName] || Object.keys(item.values).length === 0) {
        next = structuredClone(next);
        next.registry[keyName] ??= {};
      }
      for (const [name, value] of Object.entries(item.values)) next = setRegistryValue(next, keyName, name, value);
    }
    return { state: next, lines: [OK] };
  }
  return fail(...SYNTAX);
}
