import type { MachineState } from "./types";

// Where Windows keeps the settings the "Configure a Workstation to Standard" project touches.
export const MACHINE_ENV_KEY = "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment";
export const USER_ENV_KEY = "HKCU:\\Environment";
export const MEMORY_KEY = "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management";
export const CRASH_KEY = "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\CrashControl";
export const VISUAL_KEY = "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects";
export const ADVANCED_KEY = "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced";
export const DESKTOP_KEY = "HKCU:\\Control Panel\\Desktop";
export const METRICS_KEY = "HKCU:\\Control Panel\\Desktop\\WindowMetrics";

export const MANAGED_PAGEFILE = "?:\\pagefile.sys";

// CrashDumpEnabled values as documented for CrashControl.
export const DUMP_TYPES: Array<{ value: number; label: string }> = [
  { value: 0, label: "(none)" },
  { value: 3, label: "Small memory dump (256 KB)" },
  { value: 2, label: "Kernel memory dump" },
  { value: 1, label: "Complete memory dump" },
  { value: 7, label: "Automatic memory dump" },
];

export function registryKeyOf(state: MachineState, path: string) {
  return Object.keys(state.registry).find((key) => key.toLowerCase() === path.toLowerCase()) ?? null;
}

export function registryValue(state: MachineState, path: string, name: string): string | number | undefined {
  const key = registryKeyOf(state, path);
  if (!key) return undefined;
  const values = state.registry[key];
  const entry = Object.keys(values).find((item) => item.toLowerCase() === name.toLowerCase());
  return entry === undefined ? undefined : values[entry];
}

export function machinePath(state: MachineState) {
  return String(registryValue(state, MACHINE_ENV_KEY, "Path") ?? "");
}

export function pathEntries(value: string) {
  return value.split(";").map((item) => item.trim()).filter(Boolean);
}

export function pathHas(value: string, folder: string) {
  const wanted = folder.replace(/\\+$/, "").toLowerCase();
  return pathEntries(value).some((item) => item.replace(/\\+$/, "").toLowerCase() === wanted);
}

export function pageFileManaged(state: MachineState) {
  const value = registryValue(state, MEMORY_KEY, "PagingFiles");
  const text = Array.isArray(value) ? value.join("") : String(value ?? "");
  return text.trim().toLowerCase() === MANAGED_PAGEFILE;
}

export type VisualEffect = { id: string; label: string; key: string; name: string; on: string | number; off: string | number };

// Each effect is stored the way Windows stores it for the current user.
export const VISUAL_EFFECTS: VisualEffect[] = [
  { id: "animate-windows", label: "Animate windows when minimizing and maximizing", key: METRICS_KEY, name: "MinAnimate", on: "1", off: "0" },
  { id: "taskbar-animations", label: "Animations in the taskbar", key: ADVANCED_KEY, name: "TaskbarAnimations", on: 1, off: 0 },
  { id: "listview-shadow", label: "Use drop shadows for icon labels on the desktop", key: ADVANCED_KEY, name: "ListviewShadow", on: 1, off: 0 },
  { id: "smooth-fonts", label: "Smooth edges of screen fonts", key: DESKTOP_KEY, name: "FontSmoothing", on: "2", off: "0" },
];

export function effectOn(state: MachineState, effect: VisualEffect) {
  return String(registryValue(state, effect.key, effect.name)) === String(effect.on);
}

export function visualSetting(state: MachineState) {
  return Number(registryValue(state, VISUAL_KEY, "VisualFXSetting") ?? 0);
}

export function dumpType(state: MachineState) {
  return Number(registryValue(state, CRASH_KEY, "CrashDumpEnabled") ?? 7);
}

export const MMC_SNAPINS = ["Computer Management", "Device Manager", "Disk Management", "Event Viewer", "Services", "Task Scheduler", "Local Users and Groups"];

export function consoleContent(snapins: string[]) {
  return `<?xml version="1.0"?>\n<MMC_ConsoleFile ConsoleVersion="3.0">\n  <StringTables />\n  <SnapIns>\n${snapins.map((name) => `    <SnapIn Name="${name}" />`).join("\n")}\n  </SnapIns>\n</MMC_ConsoleFile>`;
}

export function snapinsOf(content: string | null) {
  return [...(content ?? "").matchAll(/<SnapIn Name="([^"]+)"/g)].map((match) => match[1]);
}
