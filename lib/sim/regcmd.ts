import { MACHINE_ENV_KEY, registryKeyOf, registryValue, USER_ENV_KEY } from "./workstation";
import type { Action, MachineState } from "./types";

export type RegResult = { lines: string[]; actions: Action[] };

const HIVES: Array<[RegExp, string]> = [
  [/^(?:hklm|hkey_local_machine)(?::)?(?=\\|$)/i, "HKLM:"],
  [/^(?:hkcu|hkey_current_user)(?::)?(?=\\|$)/i, "HKCU:"],
];

// reg.exe writes HKLM\SOFTWARE\...; the PowerShell provider writes HKLM:\SOFTWARE\.... Both name the same key.
export function registryKeyName(input: string) {
  const text = input.trim().replace(/^registry::/i, "").replace(/\//g, "\\").replace(/\\+$/, "");
  for (const [pattern, hive] of HIVES) if (pattern.test(text)) return text.replace(pattern, hive);
  return null;
}

function expandPercent(state: MachineState, value: string) {
  return value.replace(/%([^%]+)%/g, (whole, name: string) => {
    const key = Object.keys(state.env).find((item) => item.toLowerCase() === name.toLowerCase());
    return key ? state.env[key] : whole;
  });
}

const SETX_SYNTAX = ["", "ERROR: Invalid syntax.", "Type \"SETX /?\" for usage."];

// setx NAME value [/M]: saves a variable for the user, or for the machine with /M. It does not change the running session.
export function setxCommand(state: MachineState, tokens: string[]): RegResult {
  const machine = tokens.some((token) => token.toLowerCase() === "/m");
  const rest = tokens.filter((token) => token.toLowerCase() !== "/m");
  if (rest.length !== 2 || rest.some((token) => token.startsWith("/"))) return { lines: SETX_SYNTAX, actions: [] };
  const [name, value] = rest;
  const key = machine ? MACHINE_ENV_KEY : USER_ENV_KEY;
  const entry = Object.keys(state.registry[key] ?? {}).find((item) => item.toLowerCase() === name.toLowerCase()) ?? name;
  return { lines: ["", "SUCCESS: Specified value was saved."], actions: [{ type: "reg.set", path: key, name: entry, value: expandPercent(state, value), create: true }] };
}

function flagValue(tokens: string[], flag: string) {
  const at = tokens.findIndex((token) => token.toLowerCase() === flag);
  return at >= 0 ? tokens[at + 1] : undefined;
}

const ENV_TARGETS: Record<string, string> = { machine: MACHINE_ENV_KEY, user: USER_ENV_KEY };

// [Environment]::SetEnvironmentVariable("Name","value","Machine") and [Environment]::GetEnvironmentVariable("Name","Machine")
export function dotNetEnvironment(state: MachineState, statement: string): RegResult | null {
  const call = statement.trim().match(/^\[(?:System\.)?Environment\]::(GetEnvironmentVariable|SetEnvironmentVariable)\s*\((.*)\)\s*$/i);
  if (!call) return null;
  const parts = [...call[2].matchAll(/"([^"]*)"|'([^']*)'|\$null|([^,\s][^,]*)/gi)].map((match) => match[1] ?? match[2] ?? (match[0].toLowerCase() === "$null" ? null : (match[3] ?? "").trim()));
  const setter = call[1].toLowerCase() === "setenvironmentvariable";
  const name = parts[0];
  const scope = (parts[setter ? 2 : 1] ?? "Process").toString().toLowerCase();
  if (!name) return { lines: ["Exception calling \"" + call[1] + "\" with \"" + parts.length + "\" argument(s): \"Value cannot be null.\""], actions: [] };
  const key = ENV_TARGETS[scope];
  if (!setter) {
    if (!key) return { lines: [expandKnown(state, name)], actions: [] };
    const value = registryValue(state, key, name);
    return { lines: value === undefined ? [] : [String(value)], actions: [] };
  }
  if (!key) return { lines: [], actions: [] };
  const value = parts[1] ?? "";
  const entry = Object.keys(state.registry[key] ?? {}).find((item) => item.toLowerCase() === name.toLowerCase()) ?? name;
  return { lines: [], actions: [{ type: "reg.set", path: key, name: entry, value, create: true }] };
}

function expandKnown(state: MachineState, name: string) {
  const key = Object.keys(state.env).find((item) => item.toLowerCase() === name.toLowerCase());
  return key ? state.env[key] : "";
}

