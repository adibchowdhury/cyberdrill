import { padRight, wildMatch } from "./format";
import { registryValue } from "./workstation";
import type { DriverDevice, DriverPackage, DriverState, MachineState, PsObject } from "./types";

// Device drivers: Device Manager's problem codes, PnPUtil, driverquery and the PnP cmdlets. The simulator
// keeps a driver store (packages) and a list of devices, each bound to one package. It never loads real drivers.

export const POLICY_KEY = "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate";
export const DRIVER_SEARCH_KEY = "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\DriverSearching";

const CLASS_SHORT: Record<string, string> = {
  "Network adapters": "Net",
  "Display adapters": "Display",
  "Sound, video and game controllers": "MEDIA",
};

export function shortClass(className: string) {
  return CLASS_SHORT[className] ?? className;
}

export function driversOf(state: MachineState): DriverState | undefined {
  return state.drivers;
}

export function packageOf(state: MachineState, published: string | null) {
  if (!published) return undefined;
  return state.drivers?.packages.find((item) => item.published.toLowerCase() === published.toLowerCase());
}

// Device Manager problem codes. 0 means the device works.
export function problemCode(state: MachineState, device: DriverDevice) {
  if (!device.driver) return 28;
  const pack = packageOf(state, device.driver);
  return pack?.faulty ? 10 : 0;
}

export function networkDevice(state: MachineState) {
  return state.drivers?.devices.find((item) => item.className === "Network adapters");
}

// A network card whose driver cannot start has no adapter in Windows: no IP address, no traffic.
export function networkDown(state: MachineState) {
  const device = state.drivers ? networkDevice(state) : undefined;
  return Boolean(device && problemCode(state, device) !== 0);
}

function bestPackage(state: MachineState, device: DriverDevice, exclude?: string) {
  const candidates = (state.drivers?.packages ?? []).filter((item) => item.className === device.className && item.published !== exclude && item.signed && !item.faulty);
  candidates.sort((left, right) => right.date.localeCompare(left.date) || right.version.localeCompare(left.version, undefined, { numeric: true }));
  return candidates[0] ?? null;
}

export function windowsUpdateDriversExcluded(state: MachineState) {
  if (Number(registryValue(state, POLICY_KEY, "ExcludeWUDriversInQualityUpdate")) === 1) return true;
  const search = registryValue(state, DRIVER_SEARCH_KEY, "SearchOrderConfig");
  return search !== undefined && Number(search) === 0;
}

// ---------------------------------------------------------------- what the learner looked at

export function noteLookup(state: MachineState, statement: string): MachineState {
  if (!state.drivers) return state;
  const text = statement.toLowerCase();
  const looked = { ...state.drivers.looked };
  let signing = state.drivers.signingChecked;
  const pnputil = /^pnputil(\.exe)?\s/.test(text);
  if (/get-pnpdevice|win32_pnpentity|get-pnpdeviceproperty/.test(text) || (pnputil && /[/-]enum-devices/.test(text)) || /get-netadapter/.test(text)) looked.devices = true;
  if (/win32_pnpsigneddriver|get-windowsdriver|get-pnpdeviceproperty|^driverquery/.test(text) || (pnputil && /[/-]enum-drivers/.test(text))) looked.versions = true;
  if (/get-windowsdriver/.test(text) || (pnputil && /[/-]enum-drivers/.test(text))) looked.store = true;
  const net = networkDevice(state);
  const healthy = net ? problemCode(state, net) === 0 : false;
  if (healthy && (/win32_pnpsigneddriver/.test(text) || /^driverquery(\.exe)?\s.*[/-]si\b/.test(text) || /get-authenticodesignature/.test(text))) signing = true;
  const same = looked.devices === state.drivers.looked.devices && looked.versions === state.drivers.looked.versions && looked.store === state.drivers.looked.store && signing === state.drivers.signingChecked;
  if (same) return state;
  const next = structuredClone(state);
  next.drivers!.looked = looked;
  next.drivers!.signingChecked = signing;
  return next;
}

// ---------------------------------------------------------------- PowerShell rows

function status(state: MachineState, device: DriverDevice) {
  return problemCode(state, device) === 0 ? "OK" : "Error";
}

export function pnpDeviceRows(state: MachineState, filters: { classes?: string[]; names?: string[]; status?: string[] }): PsObject[] {
  return (state.drivers?.devices ?? [])
    .map((device): PsObject => ({ Status: status(state, device), Class: shortClass(device.className), FriendlyName: device.name, InstanceId: device.instanceId }))
    .filter((row) => !filters.classes || filters.classes.some((item) => item.toLowerCase() === String(row.Class).toLowerCase()))
    .filter((row) => !filters.names || filters.names.some((item) => wildMatch(item, String(row.FriendlyName))))
    .filter((row) => !filters.status || filters.status.some((item) => item.toLowerCase() === String(row.Status).toLowerCase()));
}

export function pnpEntityRows(state: MachineState): PsObject[] {
  return (state.drivers?.devices ?? []).map((device): PsObject => ({
    Name: device.name,
    DeviceID: device.instanceId,
    Manufacturer: device.manufacturer,
    PNPClass: shortClass(device.className),
    Status: status(state, device),
    ConfigManagerErrorCode: problemCode(state, device),
  }));
}

export function signedDriverRows(state: MachineState): PsObject[] {
  const rows: PsObject[] = [];
  for (const device of state.drivers?.devices ?? []) {
    const pack = packageOf(state, device.driver);
    if (!pack) continue;
    rows.push({
      DeviceName: device.name,
      DriverVersion: pack.version,
      DriverDate: `${pack.date}T00:00:00`,
      Manufacturer: device.manufacturer,
      InfName: pack.published,
      IsSigned: pack.signed,
      Signer: pack.signer,
      DeviceClass: shortClass(device.className).toUpperCase(),
    });
  }
  return rows;
}

function driverFolder(pack: DriverPackage) {
  return `C:\\Windows\\System32\\DriverStore\\FileRepository\\${pack.original.toLowerCase()}_amd64_${pack.published.replace(/\D/g, "").padStart(4, "0")}a1c9e2d7\\${pack.original}`;
}

export function windowsDriverRows(state: MachineState): PsObject[] {
  return (state.drivers?.packages ?? []).map((pack): PsObject => ({
    Driver: pack.published,
    OriginalFileName: driverFolder(pack),
    Inbox: false,
    ClassName: shortClass(pack.className),
    BootCritical: false,
    ProviderName: pack.provider,
    Date: `${pack.date}T00:00:00`,
    Version: pack.version,
  }));
}

// ---------------------------------------------------------------- PnPUtil

type Result = { state: MachineState; lines: string[] };

const BANNER = ["Microsoft PnP Utility", ""];

function dateText(date: string) {
  const [year, month, day] = date.split("-");
  return `${month}/${day}/${year}`;
}

function fail(state: MachineState, message: string): Result {
  return { state, lines: [...BANNER, message, ""] };
}

function classGuid(pack: DriverPackage) {
  return pack.classGuid;
}

function enumDrivers(state: MachineState, wanted: string | null): string[] {
  const lines = [...BANNER];
  const packages = (state.drivers?.packages ?? []).filter((item) => !wanted || item.className.toLowerCase() === wanted.toLowerCase() || shortClass(item.className).toLowerCase() === wanted.toLowerCase());
  for (const pack of packages) {
    lines.push(
      `Published Name:     ${pack.published}`,
      `Original Name:      ${pack.original}`,
      `Provider Name:      ${pack.provider}`,
      `Class Name:         ${pack.className}`,
      `Class GUID:         ${classGuid(pack)}`,
      `Driver Version:     ${dateText(pack.date)} ${pack.version}`,
      `Signer Name:        ${pack.signer}`,
      "",
    );
  }
  return lines;
}

function enumDevices(state: MachineState, options: { problem: boolean; connected: boolean; cls: string | null }): string[] {
  const lines = [...BANNER];
  for (const device of state.drivers?.devices ?? []) {
    const code = problemCode(state, device);
    if (options.problem && code === 0) continue;
    if (options.cls && ![device.className.toLowerCase(), shortClass(device.className).toLowerCase()].includes(options.cls.toLowerCase())) continue;
    const pack = packageOf(state, device.driver);
    lines.push(
      `Instance ID:                ${device.instanceId}`,
      `Device Description:         ${device.name}`,
      `Class Name:                 ${device.className}`,
      `Class GUID:                 ${pack ? classGuid(pack) : "{4d36e972-e325-11ce-bfc1-08002be10318}"}`,
      `Manufacturer Name:          ${device.manufacturer}`,
      `Status:                     ${code === 0 ? "Started" : "Problem"}`,
    );
    if (code !== 0) lines.push(`Problem Code:               ${code} (0x${code.toString(16).toUpperCase()})`);
    if (device.driver) lines.push(`Driver Name:                ${device.driver}`);
    lines.push("");
  }
  return lines;
}

function deleteDriver(state: MachineState, rest: string[]): Result {
  const name = rest.find((item) => !item.startsWith("/") && !item.startsWith("-"));
  if (!name) return fail(state, "Missing or invalid driver package name.");
  const pack = packageOf(state, name);
  if (!pack || !/^oem\d+\.inf$/i.test(name)) return fail(state, "Failed to delete driver package: The system cannot find the file specified.");
  const flags = rest.map((item) => item.toLowerCase().replace(/^-/, "/"));
  const uninstall = flags.includes("/uninstall");
  const force = flags.includes("/force");
  const users = state.drivers!.devices.filter((device) => device.driver?.toLowerCase() === pack.published.toLowerCase());
  if (users.length > 0 && !force && !uninstall) return fail(state, "Failed to delete driver package: One or more devices are presently installed using the named INF.");
  const next = structuredClone(state);
  next.drivers!.packages = next.drivers!.packages.filter((item) => item.published !== pack.published);
  for (const device of next.drivers!.devices) {
    if (device.driver?.toLowerCase() !== pack.published.toLowerCase()) continue;
    // /uninstall removes the driver from the device, which then takes the best driver left in the store.
    device.driver = uninstall ? (bestPackage(next, device)?.published ?? null) : null;
  }
  return { state: next, lines: [...BANNER, "Driver package deleted successfully.", ""] };
}

function scanDevices(state: MachineState): Result {
  const next = structuredClone(state);
  for (const device of next.drivers!.devices) {
    if (device.driver === null) device.driver = bestPackage(next, device)?.published ?? null;
  }
  return { state: next, lines: [...BANNER, "Scanning for device hardware changes...", "Scan complete.", ""] };
}

const USAGE = [
  ...BANNER,
  "Usage:",
  "------",
  "pnputil /<command> [<arguments>]",
  "",
  "Driver package commands:",
  "  /delete-driver   - delete driver package",
  "  /enum-drivers    - enumerate driver packages",
  "",
  "Device commands:",
  "  /enum-devices    - enumerate devices",
  "  /scan-devices    - scan for device hardware changes",
  "",
];

export function pnputil(state: MachineState, args: string[]): Result {
  if (!state.drivers) return { state, lines: ["'pnputil' is not recognized as an internal or external command,", "operable program or batch file."] };
  const command = args[0]?.toLowerCase().replace(/^-/, "/");
  const rest = args.slice(1);
  const flag = (name: string) => rest.some((item) => item.toLowerCase().replace(/^-/, "/") === name);
  const valueOf = (name: string) => {
    const index = rest.findIndex((item) => item.toLowerCase().replace(/^-/, "/") === name);
    return index >= 0 ? (rest[index + 1] ?? null) : null;
  };
  if (!command) return { state, lines: USAGE };
  if (command === "/enum-drivers" || command === "/e") return { state, lines: enumDrivers(state, valueOf("/class")) };
  if (command === "/enum-devices" || command === "/enum-device") return { state, lines: enumDevices(state, { problem: flag("/problem"), connected: flag("/connected"), cls: valueOf("/class") }) };
  if (command === "/delete-driver" || command === "/d") return deleteDriver(state, rest);
  if (command === "/scan-devices") return scanDevices(state);
  return { state, lines: [...BANNER, `Unknown command: ${args[0]}`, ""] };
}

// ---------------------------------------------------------------- driverquery

export function driverquery(state: MachineState, args: string[]): Result {
  if (!state.drivers) return { state, lines: ["'driverquery' is not recognized as an internal or external command,", "operable program or batch file."] };
  const lower = args.map((item) => item.toLowerCase().replace(/^-/, "/"));
  if (lower.includes("/si")) {
    const rows = state.drivers.devices.flatMap((device) => {
      const pack = packageOf(state, device.driver);
      return pack ? [[device.name, pack.published, pack.signed ? "TRUE" : "FALSE", device.manufacturer]] : [];
    });
    const header = ["DeviceName", "InfName", "IsSigned", "Manufacturer"];
    const widths = header.map((name, index) => Math.max(name.length, ...rows.map((row) => row[index].length)));
    const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join(" ").trimEnd();
    return { state, lines: ["", "Signed Drivers....", "", line(header), widths.map((width) => "=".repeat(width)).join(" "), ...rows.map(line), ""] };
  }
  const header = ["Module Name", "Display Name", "Driver Type", "Link Date"];
  const rows = state.drivers.packages.map((pack) => [pack.original.replace(/\.inf$/i, ""), pack.provider, "Kernel", `${dateText(pack.date)} 12:00:00 AM`]);
  const widths = header.map((name, index) => Math.max(name.length, ...rows.map((row) => row[index].length)));
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join(" ").trimEnd();
  return { state, lines: [line(header), widths.map((width) => "=".repeat(width)).join(" "), ...rows.map(line)] };
}
