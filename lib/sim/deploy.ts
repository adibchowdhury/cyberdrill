import { child } from "./machines/file-server";
import { lookup, normalizePath } from "./fs";
import { tokenize } from "./parse";
import type { DeployState, FsNode, MachineState, WimImage } from "./types";

// Windows deployment for one server: Windows Deployment Services (wdsutil and the WDS cmdlets), DISM and the matching
// Windows PowerShell cmdlets for WIM files, Sysprep on the reference computer's disk, and one test laptop that boots
// over the network (Start-VM). There is no WDS console, no Windows Configuration Designer and no real network boot:
// the simulation checks the server's set-up and the image, not the hardware. Only machines with state.deploy use it.

export type DeployResult = { state: MachineState; lines: string[] };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const REFERENCE_DRIVE = "R:\\";
export const TEST_LAPTOP = "TEST-LT01";
const DISM_HEADER = ["", "Deployment Image Servicing and Management tool", "Version: 10.0.26100.1150", ""];
const WDS_HEADER = ["", "Windows Deployment Services Management Utility [Version 10.0.26100.1]", "(c) Microsoft Corporation. All rights reserved.", ""];
const PS_NAMES = new Set([
  "import-wdsbootimage", "get-wdsbootimage", "import-wdsinstallimage", "get-wdsinstallimage", "new-wdsinstallimagegroup",
  "get-wdsinstallimagegroup", "mount-windowsimage", "dismount-windowsimage", "get-windowsimage", "add-windowspackage",
  "add-windowsdriver", "start-vm", "get-vm", "stop-vm",
]);

export function featureInstalled(state: MachineState, name: string) {
  return state.features.some((feature) => eq(feature.name, name) && feature.installed);
}

export function wdsRunning(state: MachineState) {
  return state.services.some((service) => eq(service.name, "WDSServer") && service.status === "Running");
}

export function isDeployNative(statement: string) {
  const first = (tokenize(statement.trim())[0] ?? "").toLowerCase();
  const name = first.replace(/^.*\\/, "").replace(/\.exe$/, "");
  return name === "wdsutil" || name === "dism" || name === "sysprep";
}

export function isDeployStatement(state: MachineState, statement: string) {
  if (!state.deploy) return false;
  const first = (tokenize(statement.trim())[0] ?? "").toLowerCase();
  return PS_NAMES.has(first) || isDeployNative(statement);
}

// DISM and wdsutil take /Name:Value switches, where a value may be quoted: /Name:"HQ Standard".
function switches(statement: string) {
  const options: Record<string, string> = {};
  const flags = new Set<string>();
  for (const match of statement.matchAll(/(?:^|\s)\/([A-Za-z0-9-]+)(?::("[^"]*"|\S*))?/g)) {
    const key = match[1].toLowerCase();
    flags.add(key);
    if (match[2] !== undefined) options[key] = match[2].replace(/^"|"$/g, "");
  }
  return { options, flags };
}

// PowerShell parameters: -Name value, with -Save style switches left without a value.
function params(statement: string) {
  const tokens = tokenize(statement.trim()).slice(1);
  const named: Record<string, string> = {};
  const flags = new Set<string>();
  const positional: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token.startsWith("-") && token.length > 1) {
      const key = token.slice(1).toLowerCase();
      flags.add(key);
      const next = tokens[index + 1];
      if (next !== undefined && !next.startsWith("-")) {
        named[key] = next;
        index += 1;
      }
    } else positional.push(token);
  }
  return { named, flags, positional };
}

const bytes = (image: WimImage) => 11_400_000_000 + image.apps.length * 600_000_000 + image.updates.length * 450_000_000;
const fmt = (value: number) => value.toLocaleString("en-US");

function image(index: number, name: string, extra: Partial<WimImage> = {}): WimImage {
  return { index, name, generalized: true, source: "Media", apps: [], updates: [], drivers: [], ...extra };
}

export const DEPLOY_UPDATE_FILE = "D:\\Updates\\windows11-kb5050009-x64.msu";
export const DEPLOY_UPDATE_NAME = "Package_for_KB5050009";
export const DEPLOY_APPS = ["7-Zip 24.08", "Adobe Acrobat Reader", "Google Chrome", "Microsoft 365 Apps"];

export function defaultDeploy(): DeployState {
  return {
    wds: { initialized: false, remInst: "", answerClients: "None", bootImages: [], installImages: [], groups: [] },
    wims: {
      "e:\\sources\\boot.wim": { path: "E:\\sources\\boot.wim", kind: "boot", images: [image(1, "Microsoft Windows PE (x64)"), image(2, "Microsoft Windows Setup (x64)")] },
      "e:\\sources\\install.wim": { path: "E:\\sources\\install.wim", kind: "install", images: [image(1, "Windows 11 Pro"), image(2, "Windows 11 Enterprise")] },
    },
    mounts: [],
    reference: { name: "HQ-REF01", generalized: false, bootedSinceSysprep: false, apps: [...DEPLOY_APPS], updates: [] },
    laptop: null,
  };
}

function ensureFile(state: MachineState, path: string, size: number, content: string) {
  const split = path.lastIndexOf("\\");
  const parent = lookup(state.fs, path.slice(0, split) || "\\").node;
  if (!parent || parent.type !== "directory") return false;
  const existing = lookup(state.fs, path).node;
  if (existing) return false;
  const node: FsNode = child(state, parent, path, "file", { content });
  node.size = size;
  return true;
}

function ensureFolder(state: MachineState, path: string) {
  if (lookup(state.fs, path).node) return;
  const split = path.lastIndexOf("\\");
  const parentPath = path.slice(0, split);
  const parent = lookup(state.fs, /^[A-Za-z]:$/.test(parentPath) ? `${parentPath}\\` : parentPath).node;
  if (parent?.type === "directory") child(state, parent, path, "directory");
}

function wimOf(deploy: DeployState, path: string) {
  return deploy.wims[path.toLowerCase()];
}

function pathIn(state: MachineState, value: string, cwd = "C:\\") {
  return normalizePath(value, cwd);
}

// ---- wdsutil -----------------------------------------------------------------------------------------

function wdsutil(state: MachineState, statement: string): DeployResult {
  const deploy = state.deploy!;
  if (!featureInstalled(state, "WDS")) return { state, lines: ["'wdsutil' is not recognized as an internal or external command,", "operable program or batch file."] };
  const { options, flags } = switches(statement);
  const done = (next: MachineState, extra: string[] = []): DeployResult => ({ state: next, lines: [...WDS_HEADER, ...extra, "Command completed successfully.", ""] });
  if (flags.has("initialize-server")) {
    const remInst = options["reminst"];
    if (!remInst) return { state, lines: [...WDS_HEADER, "Error: The /RemInst parameter is required. Use /Initialize-Server /RemInst:<path>.", ""] };
    const path = pathIn(state, remInst);
    if (deploy.wds.initialized) return { state, lines: [...WDS_HEADER, "Error Code: 0x5B4", "The server has already been initialized.", ""] };
    const volume = path.slice(0, 1).toUpperCase();
    if (!state.fs.volumes.some((item) => eq(item.letter, volume))) return { state, lines: [...WDS_HEADER, "Error Code: 0x3", `The path ${path} could not be found. The volume does not exist.`, ""] };
    if (volume === "C") {
      return { state, lines: [...WDS_HEADER, "Error Code: 0xC1030105", `The remote installation folder ${path} is on the system volume. Choose a folder on a different NTFS volume.`, ""] };
    }
    const next = structuredClone(state);
    ensureFolder(next, path);
    next.deploy!.wds.initialized = true;
    next.deploy!.wds.remInst = path;
    return done(next, ["Initializing server...", ""]);
  }
  if (flags.has("set-server")) {
    if (!deploy.wds.initialized) return { state, lines: [...WDS_HEADER, "Error Code: 0xC1030104", "The Windows Deployment Services server has not been configured. Run wdsutil /Initialize-Server first.", ""] };
    const answer = options["answerclients"];
    if (!answer) return { state, lines: [...WDS_HEADER, "Error: Specify what to change, for example /AnswerClients:All.", ""] };
    const value = ({ all: "All", known: "Known", none: "None" } as const)[answer.toLowerCase() as "all"];
    if (!value) return { state, lines: [...WDS_HEADER, `Error: ${answer} is not a valid value for /AnswerClients. Use All, Known or None.`, ""] };
    const next = structuredClone(state);
    next.deploy!.wds.answerClients = value;
    return done(next);
  }
  if (flags.has("get-server")) {
    const wds = deploy.wds;
    const answer = wds.answerClients === "All" ? "Respond to all client computers (known and unknown)" : wds.answerClients === "Known" ? "Respond only to known client computers" : "Do not respond to any client computers";
    return done(state, ["Server Name: " + state.hostname, `Status: ${wds.initialized ? "Initialized" : "Not configured"}`, ...(wds.initialized ? [`Remote Installation Folder: ${wds.remInst}`, `PXE answer policy: ${answer}`] : [])]);
  }
  return { state, lines: [...WDS_HEADER, "This simulation supports wdsutil /Initialize-Server, /Set-Server /AnswerClients and /Get-Server. Use the WDS PowerShell cmdlets for images.", ""] };
}

// ---- images --------------------------------------------------------------------------------------------

function rows(entries: Array<Array<[string, string]>>) {
  const lines: string[] = [];
  for (const entry of entries) {
    const width = Math.max(...entry.map(([name]) => name.length));
    lines.push("", ...entry.map(([name, value]) => `${name.padEnd(width)} : ${value}`));
  }
  return [...lines, ""];
}

function needServer(state: MachineState, label: string): string | null {
  const deploy = state.deploy!;
  if (!featureInstalled(state, "WDS")) return `${label} : The Windows Deployment Services role is not installed on this server. Install it with Install-WindowsFeature WDS -IncludeManagementTools.`;
  if (!deploy.wds.initialized) return `${label} : The Windows Deployment Services server has not been configured. Initialize it with wdsutil /Initialize-Server /RemInst:<folder> first.`;
  if (!wdsRunning(state)) return `${label} : The Windows Deployment Services server service (WDSServer) is not running. Start it with Start-Service WDSServer.`;
  return null;
}

function importWds(state: MachineState, statement: string, boot: boolean): DeployResult {
  const label = boot ? "Import-WdsBootImage" : "Import-WdsInstallImage";
  const blocked = needServer(state, label);
  if (blocked) return { state, lines: [blocked] };
  const { named, positional } = params(statement);
  const raw = named["path"] ?? positional[0];
  if (!raw) return { state, lines: [`${label} : Cannot process command because of one or more missing mandatory parameters: Path.`] };
  const path = pathIn(state, raw);
  const file = lookup(state.fs, path).node;
  const wim = wimOf(state.deploy!, path);
  if (!file || !wim) return { state, lines: [`${label} : The file '${path}' could not be found or is not a Windows image (.wim).`] };
  if (boot && wim.kind !== "boot") return { state, lines: [`${label} : '${path}' is an install image, not a boot image. Boot images are Windows PE (boot.wim); use Import-WdsInstallImage for this file.`] };
  if (!boot && wim.kind !== "install") return { state, lines: [`${label} : '${path}' is a boot image (Windows PE). Use Import-WdsBootImage for this file.`] };
  const next = structuredClone(state);
  const wds = next.deploy!.wds;
  if (boot) {
    for (const item of wim.images) {
      if (wds.bootImages.some((existing) => eq(existing.file, path) && existing.name === item.name)) continue;
      wds.bootImages.push({ name: item.name, file: path, architecture: "x64" });
    }
    return { state: next, lines: rows(wim.images.map((item) => [["Name", item.name], ["Architecture", "x64"], ["FileName", path.split("\\").pop()!]])) };
  }
  const group = named["imagegroup"] ?? "ImageGroup1";
  if (!wds.groups.some((item) => eq(item, group))) wds.groups.push(group);
  for (const item of wim.images) {
    if (wds.installImages.some((existing) => eq(existing.file, path) && existing.image.index === item.index)) continue;
    wds.installImages.push({ name: item.name, group, file: path, image: structuredClone(item) });
  }
  return { state: next, lines: rows(wim.images.map((item) => [["ImageName", item.name], ["ImageGroup", group], ["FileName", path.split("\\").pop()!], ["Index", String(item.index)]])) };
}

function listWds(state: MachineState, boot: boolean): DeployResult {
  const label = boot ? "Get-WdsBootImage" : "Get-WdsInstallImage";
  const blocked = needServer(state, label);
  if (blocked) return { state, lines: [blocked] };
  const wds = state.deploy!.wds;
  if (boot) return { state, lines: rows(wds.bootImages.map((item) => [["Name", item.name], ["Architecture", item.architecture], ["FileName", item.file.split("\\").pop()!]])) };
  return { state, lines: rows(wds.installImages.map((item) => [["ImageName", item.name], ["ImageGroup", item.group], ["FileName", item.file.split("\\").pop()!], ["Index", String(item.image.index)]])) };
}

// ---- DISM -----------------------------------------------------------------------------------------------

function imageInfo(state: MachineState, path: string): DeployResult {
  const wim = wimOf(state.deploy!, path);
  if (!wim || !lookup(state.fs, path).node) return { state, lines: [...DISM_HEADER, "Error: 2", "", "The system cannot find the file specified.", "", "The DISM log file can be found at C:\\Windows\\Logs\\DISM\\dism.log"] };
  const lines = [...DISM_HEADER, `Details for image : ${path}`, ""];
  for (const item of wim.images) lines.push(`Index : ${item.index}`, `Name : ${item.name}`, `Description : ${item.name}`, `Size : ${fmt(bytes(item))} bytes`, "");
  return { state, lines: [...lines, "The operation completed successfully."] };
}

function capture(state: MachineState, path: string, dir: string, name: string | undefined): DeployResult {
  const deploy = state.deploy!;
  const failure = (code: string, text: string): DeployResult => ({ state, lines: [...DISM_HEADER, `Error: ${code}`, "", text, "", "The DISM log file can be found at C:\\Windows\\Logs\\DISM\\dism.log"] });
  if (!name) return failure("87", "The /Name option is required with /Capture-Image.");
  const source = pathIn(state, dir);
  const onReference = /^r:\\?$/i.test(source);
  if (!onReference && !/^c:\\?$/i.test(source)) return failure("3", "The system cannot find the path specified.");
  if (lookup(state.fs, path).node) return failure("80", "The file exists.");
  const parent = lookup(state.fs, path.slice(0, path.lastIndexOf("\\"))).node;
  if (!parent) return failure("3", "The system cannot find the path specified.");
  const next = structuredClone(state);
  const reference = next.deploy!.reference;
  const captured: WimImage = onReference
    ? image(1, name, { generalized: reference.generalized && !reference.bootedSinceSysprep, source: reference.name, apps: [...reference.apps], updates: [...reference.updates] })
    : image(1, name, { generalized: false, source: next.hostname, apps: [], updates: [] });
  next.deploy!.wims[path.toLowerCase()] = { path, kind: "install", images: [captured] };
  ensureFile(next, path, bytes(captured), `WIM image: ${name}`);
  void deploy;
  return { state: next, lines: [...DISM_HEADER, "Capturing image", "[==========================100.0%==========================]", "Saving image", "[==========================100.0%==========================]", "", "The operation completed successfully."] };
}

function mount(state: MachineState, wimPath: string, index: number, dir: string, label: string, dism: boolean): DeployResult {
  const deploy = state.deploy!;
  const failure = (code: string, text: string): DeployResult => ({
    state,
    lines: dism ? [...DISM_HEADER, `Error: ${code}`, "", text, "", "The DISM log file can be found at C:\\Windows\\Logs\\DISM\\dism.log"] : [`${label} : ${text}`],
  });
  const wim = wimOf(deploy, wimPath);
  if (!wim || !lookup(state.fs, wimPath).node) return failure("2", "The system cannot find the file specified.");
  const folder = lookup(state.fs, dir).node;
  if (!folder || folder.type !== "directory") return failure("3", "The system cannot find the path specified. The mount directory must exist.");
  if (state.fs.nodes && Object.values(state.fs.nodes).some((node) => node.parentId === folder.id)) return failure("0xc1420117", "The directory is not empty. Mount into an empty folder.");
  if (!wim.images.some((item) => item.index === index)) return failure("0xc1420128", `The image index ${index} does not exist in ${wimPath}.`);
  if (deploy.mounts.some((item) => eq(item.dir, dir) || (eq(item.wim, wimPath) && item.index === index))) return failure("0xc1420127", "The specified image in the specified wim is already mounted for read/write access.");
  const next = structuredClone(state);
  next.deploy!.mounts.push({ wim: wim.path, index, dir, pending: { updates: [], drivers: [], features: [] } });
  const lines = dism ? [...DISM_HEADER, `Mounting image`, "[==========================100.0%==========================]", "The operation completed successfully."] : [`Path             : ${wim.path}`, `ImagePath        : ${wim.path}`, `ImageIndex       : ${index}`, `MountPath        : ${dir}`, `MountMode        : ReadWrite`, `Online           : False`, `RestartNeeded    : False`, ""];
  return { state: next, lines };
}

function unmount(state: MachineState, dir: string, commit: boolean | null, dism: boolean): DeployResult {
  const label = "Dismount-WindowsImage";
  const failure = (code: string, text: string): DeployResult => ({
    state,
    lines: dism ? [...DISM_HEADER, `Error: ${code}`, "", text, "", "The DISM log file can be found at C:\\Windows\\Logs\\DISM\\dism.log"] : [`${label} : ${text}`],
  });
  if (commit === null) return failure("87", dism ? "The /Commit or /Discard option is required with /Unmount-Image." : "Specify -Save to keep the changes or -Discard to throw them away.");
  const mounted = state.deploy!.mounts.find((item) => eq(item.dir, dir));
  if (!mounted) return failure("0xc1420104", "The specified mount directory does not contain a mounted image.");
  const next = structuredClone(state);
  const deploy = next.deploy!;
  deploy.mounts = deploy.mounts.filter((item) => !eq(item.dir, dir));
  if (commit) {
    const target = wimOf(deploy, mounted.wim)!.images.find((item) => item.index === mounted.index)!;
    target.updates = [...target.updates, ...mounted.pending.updates.filter((item) => !target.updates.includes(item))];
    target.drivers = [...target.drivers, ...mounted.pending.drivers.filter((item) => !target.drivers.includes(item))];
  }
  const lines = dism ? [...DISM_HEADER, "Saving image", "[==========================100.0%==========================]", `Unmounting image`, "[==========================100.0%==========================]", "The operation completed successfully."] : [];
  return { state: next, lines };
}

function service(state: MachineState, dir: string, kind: "package" | "driver", value: string, dism: boolean, extra: { recurse?: boolean } = {}): DeployResult {
  const label = kind === "package" ? "Add-WindowsPackage" : "Add-WindowsDriver";
  const failure = (code: string, text: string): DeployResult => ({
    state,
    lines: dism ? [...DISM_HEADER, `Image Version: 10.0.26100.1150`, "", `Error: ${code}`, "", text, "", "The DISM log file can be found at C:\\Windows\\Logs\\DISM\\dism.log"] : [`${label} : ${text}`],
  });
  const mounted = state.deploy!.mounts.find((item) => eq(item.dir, dir));
  if (!mounted) return failure("0xc1420117", "The specified image is not mounted. Mount it first with /Mount-Image.");
  const source = lookup(state.fs, value).node;
  if (!source) return failure("3", "The system cannot find the path specified.");
  const next = structuredClone(state);
  const pending = next.deploy!.mounts.find((item) => eq(item.dir, dir))!.pending;
  if (kind === "package") {
    if (!/\.(msu|cab)$/i.test(value)) return failure("87", "The package must be an .msu or .cab file.");
    pending.updates.push(DEPLOY_UPDATE_NAME);
    return { state: next, lines: dism ? [...DISM_HEADER, "Image Version: 10.0.26100.1150", "", "Processing 1 of 1 - Adding package " + DEPLOY_UPDATE_NAME, "[==========================100.0%==========================]", "The operation completed successfully."] : [`Path    : ${dir}`, "Online  : False", "RestartNeeded : False", ""] };
  }
  if (source.type !== "directory") return failure("87", "The driver must be a folder of .inf files (use /Driver:<folder>).");
  void extra;
  pending.drivers.push(value);
  return { state: next, lines: dism ? [...DISM_HEADER, "Image Version: 10.0.26100.1150", "", "Searching for driver packages to install...", "Found 1 driver package(s) to install.", "Installing 1 of 1 - " + value + ": The driver package was successfully installed.", "The operation completed successfully."] : ["Driver  : oem1.inf", ""] };
}

function dism(state: MachineState, statement: string): DeployResult {
  const { options, flags } = switches(statement);
  const bad = (code: string, text: string): DeployResult => ({ state, lines: [...DISM_HEADER, `Error: ${code}`, "", text, "", "The DISM log file can be found at C:\\Windows\\Logs\\DISM\\dism.log"] });
  if (flags.has("get-imageinfo")) return options["imagefile"] ? imageInfo(state, pathIn(state, options["imagefile"])) : bad("87", "The /ImageFile option is required.");
  if (flags.has("capture-image")) {
    if (!options["imagefile"] || !options["capturedir"]) return bad("87", "The /ImageFile and /CaptureDir options are required with /Capture-Image.");
    return capture(state, pathIn(state, options["imagefile"]), options["capturedir"], options["name"]);
  }
  if (flags.has("mount-image")) {
    if (!options["imagefile"] || !options["mountdir"] || !options["index"]) return bad("87", "The /ImageFile, /Index and /MountDir options are required with /Mount-Image.");
    return mount(state, pathIn(state, options["imagefile"]), Number(options["index"]), pathIn(state, options["mountdir"]), "Mount-Image", true);
  }
  if (flags.has("unmount-image")) {
    if (!options["mountdir"]) return bad("87", "The /MountDir option is required with /Unmount-Image.");
    return unmount(state, pathIn(state, options["mountdir"]), flags.has("commit") ? true : flags.has("discard") ? false : null, true);
  }
  if (flags.has("cleanup-wim")) return { state, lines: [...DISM_HEADER, "The operation completed successfully."] };
  if (options["image"]) {
    const dir = pathIn(state, options["image"]);
    if (flags.has("add-package")) return options["packagepath"] ? service(state, dir, "package", pathIn(state, options["packagepath"]), true) : bad("87", "The /PackagePath option is required with /Add-Package.");
    if (flags.has("add-driver")) return options["driver"] ? service(state, dir, "driver", pathIn(state, options["driver"]), true, { recurse: flags.has("recurse") }) : bad("87", "The /Driver option is required with /Add-Driver.");
  }
  return bad("50", "This simulation supports /Get-ImageInfo, /Capture-Image, /Mount-Image, /Unmount-Image, /Add-Package and /Add-Driver.");
}

// ---- Sysprep ---------------------------------------------------------------------------------------------

function sysprep(state: MachineState, statement: string): DeployResult {
  const first = tokenize(statement.trim())[0] ?? "";
  const { flags } = switches(statement);
  const onReference = /^r:\\/i.test(first);
  const local = /^([a-z]:\\|sysprep)/i.test(first) && !onReference;
  if (local) {
    return { state, lines: [`Sysprep was not run: ${state.hostname} is a production server. Sysprep removes a computer's identity, so only run it on the reference computer's own disk (${REFERENCE_DRIVE}Windows\\System32\\Sysprep\\sysprep.exe).`] };
  }
  const end = flags.has("shutdown") || flags.has("reboot") || flags.has("quit");
  if (!(flags.has("oobe") || flags.has("audit")) || !end) {
    return { state, lines: ["Sysprep needs a mode and an exit action: for example /generalize /oobe /shutdown."] };
  }
  const next = structuredClone(state);
  const reference = next.deploy!.reference;
  if (flags.has("generalize")) {
    reference.generalized = true;
    reference.bootedSinceSysprep = false;
  }
  // A restart boots the generalized Windows once more, which specializes it again and so ends its generalized state.
  if (flags.has("reboot") && flags.has("generalize")) reference.bootedSinceSysprep = true;
  const result = flags.has("generalize") ? `${reference.name} was generalized and ${flags.has("shutdown") ? "shut down" : flags.has("reboot") ? "restarted" : "left running"}.` : `${reference.name} was prepared without /generalize, so it keeps its computer identity.`;
  return { state: next, lines: [result] };
}

// ---- the test laptop --------------------------------------------------------------------------------------

function startLaptop(state: MachineState, name: string): DeployResult {
  if (!eq(name, TEST_LAPTOP)) return { state, lines: [`Start-VM : Hyper-V was unable to find a virtual machine with name "${name}".`] };
  const deploy = state.deploy!;
  const wds = deploy.wds;
  const next = structuredClone(state);
  const laptop: NonNullable<DeployState["laptop"]> = { name: TEST_LAPTOP, deployed: null, lastError: null };
  next.deploy!.laptop = laptop;
  const stop = (message: string): DeployResult => {
    laptop.lastError = message;
    return { state: next, lines: [`${TEST_LAPTOP}: network boot (PXE)`, message] };
  };
  if (!featureInstalled(state, "WDS") || !wds.initialized || !wdsRunning(state)) return stop("PXE-E53: No boot filename received. PXE-M0F: Exiting PXE ROM. (Nothing answered the PXE request: WDS is not installed, set up and running.)");
  if (wds.answerClients === "None") return stop("PXE-E53: No boot filename received. (WDS is set to not respond to any client computers.)");
  if (wds.bootImages.length === 0) return stop("Windows Deployment Services: no boot image is available for this architecture. Add a boot image (boot.wim).");
  const lines = [`${TEST_LAPTOP}: network boot (PXE)`, "Contacting the Windows Deployment Services server " + state.hostname + "...", "Loading Windows PE from " + wds.bootImages[0].name + "..."];
  if (wds.installImages.length === 0) {
    laptop.lastError = "No install images.";
    return { state: next, lines: [...lines, "Windows Setup: there are no install images on the server. Add an install image (install.wim or a captured image)."] };
  }
  // Setup picks the most recently added install image in the group.
  const chosen = wds.installImages[wds.installImages.length - 1];
  const image = chosen.image;
  laptop.deployed = { image: chosen.name, source: image.source, generalized: image.generalized, updates: [...image.updates], apps: [...image.apps] };
  lines.push(`Installing "${chosen.name}" (${chosen.group}) on ${TEST_LAPTOP}...`);
  if (!image.generalized) lines.push(`WARNING: ${chosen.name} was not generalized with Sysprep. ${TEST_LAPTOP} now shares the computer identity (SID) of ${image.source}, which breaks domain joins and updates.`);
  else lines.push(`${TEST_LAPTOP}: Windows installed. First start: specialize, then out-of-box experience.`);
  return { state: next, lines };
}

function getVm(state: MachineState): DeployResult {
  const laptop = state.deploy!.laptop;
  const running = Boolean(laptop);
  return { state, lines: ["", "Name       State   CPUUsage(%) MemoryAssigned(M) Uptime   Status             Version", "----       -----   ----------- ----------------- ------   ------             -------", `${TEST_LAPTOP}  ${running ? "Running" : "Off    "} ${running ? "0" : "0"}           ${running ? "4096" : "0   "}              ${running ? "00:01:12" : "00:00:00"} Operating normally 12.0`, ""] };
}

// ---- entry point ------------------------------------------------------------------------------------------

export function deployStatement(state: MachineState, statement: string): DeployResult | null {
  if (!isDeployStatement(state, statement)) return null;
  const text = statement.trim();
  const first = (tokenize(text)[0] ?? "").toLowerCase();
  const name = first.replace(/^.*\\/, "").replace(/\.exe$/, "");
  if (name === "wdsutil") return wdsutil(state, text);
  if (name === "dism") return dism(state, text);
  if (name === "sysprep") return sysprep(state, text);
  const { named, flags, positional } = params(text);
  switch (first) {
    case "import-wdsbootimage": return importWds(state, text, true);
    case "import-wdsinstallimage": return importWds(state, text, false);
    case "get-wdsbootimage": return listWds(state, true);
    case "get-wdsinstallimage": return listWds(state, false);
    case "new-wdsinstallimagegroup": {
      const blocked = needServer(state, "New-WdsInstallImageGroup");
      if (blocked) return { state, lines: [blocked] };
      const group = named["name"] ?? positional[0];
      if (!group) return { state, lines: ["New-WdsInstallImageGroup : Cannot process command because of one or more missing mandatory parameters: Name."] };
      if (state.deploy!.wds.groups.some((item) => eq(item, group))) return { state, lines: [`New-WdsInstallImageGroup : The image group "${group}" already exists.`] };
      const next = structuredClone(state);
      next.deploy!.wds.groups.push(group);
      return { state: next, lines: rows([[["Name", group]]]) };
    }
    case "get-wdsinstallimagegroup": {
      const blocked = needServer(state, "Get-WdsInstallImageGroup");
      return blocked ? { state, lines: [blocked] } : { state, lines: rows(state.deploy!.wds.groups.map((item) => [["Name", item]])) };
    }
    case "mount-windowsimage": {
      const wim = named["imagepath"], dir = named["path"];
      if (!wim || !dir || !named["index"]) return { state, lines: ["Mount-WindowsImage : Cannot process command because of one or more missing mandatory parameters: ImagePath, Index, Path."] };
      return mount(state, pathIn(state, wim), Number(named["index"]), pathIn(state, dir), "Mount-WindowsImage", false);
    }
    case "dismount-windowsimage": {
      if (!named["path"]) return { state, lines: ["Dismount-WindowsImage : Cannot process command because of one or more missing mandatory parameters: Path."] };
      return unmount(state, pathIn(state, named["path"]), flags.has("save") ? true : flags.has("discard") ? false : null, false);
    }
    case "get-windowsimage": {
      const path = named["imagepath"] ? pathIn(state, named["imagepath"]) : "";
      const wim = path ? wimOf(state.deploy!, path) : null;
      if (!wim) return { state, lines: ["Get-WindowsImage : The system cannot find the file specified."] };
      return { state, lines: rows(wim.images.map((item) => [["ImageIndex", String(item.index)], ["ImageName", item.name], ["ImageSize", `${fmt(bytes(item))} bytes`]])) };
    }
    case "add-windowspackage":
      if (!named["path"] || !named["packagepath"]) return { state, lines: ["Add-WindowsPackage : Cannot process command because of one or more missing mandatory parameters: Path, PackagePath."] };
      return service(state, pathIn(state, named["path"]), "package", pathIn(state, named["packagepath"]), false);
    case "add-windowsdriver":
      if (!named["path"] || !named["driver"]) return { state, lines: ["Add-WindowsDriver : Cannot process command because of one or more missing mandatory parameters: Path, Driver."] };
      return service(state, pathIn(state, named["path"]), "driver", pathIn(state, named["driver"]), false, { recurse: flags.has("recurse") });
    case "start-vm": return startLaptop(state, named["name"] ?? positional[0] ?? "");
    case "get-vm": return getVm(state);
    case "stop-vm": return { state, lines: [] };
  }
  return null;
}
