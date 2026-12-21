import { badFlag, fail, ok, parse } from "./commands";
import type { Result } from "./commands";
import { CLOCK } from "./fs";
import type { FsNode, HwState, MachineState } from "./types";

/**
 * Kernel modules and hardware: lspci, lsusb, lscpu, lsmod, modinfo, modprobe, insmod, rmmod, ip link, the kernel
 * lines dmesg shows for them, and what a boot loads. The machine has a few PCI devices; a driver is bound to a device
 * when a loaded module lists the device's id. State is plain data (`state.hw`): the loaded modules and the kernel log
 * lines the learner's actions added. What loads at boot is worked out from the files in /etc/modules-load.d and
 * /etc/modprobe.d, so it follows what the learner wrote.
 */

export const HW_COMMANDS = ["lspci", "lsusb", "lscpu", "lsmod", "modinfo", "modprobe", "insmod", "rmmod", "ip", "update-initramfs", "dracut"];

const KERNEL = "6.8.0-45-generic";
const MODULE_DIR = `/lib/modules/${KERNEL}/kernel/drivers`;
const isRoot = (state: MachineState) => state.user === "root";
const norm = (name: string) => name.replace(/-/g, "_");

type Mod = {
  name: string;
  file: string;
  size: number;
  deps: string[];
  desc: string;
  author: string;
  license: string;
  ids: string[];
  parms: [string, string][];
  /** Users that are not modules (a mounted filesystem, say), counted in "Used by". */
  held?: number;
};

const MODS: Mod[] = [
  { name: "igc", file: `${MODULE_DIR}/net/ethernet/intel/igc/igc.ko.zst`, size: 311296, deps: ["ptp"], desc: "Intel(R) 2.5G Ethernet Linux Driver", author: "Intel Corporation, <linux.nics@intel.com>", license: "GPL v2", ids: ["8086:125c", "8086:125b", "8086:15f3", "8086:15f2"], parms: [] },
  { name: "e1000e", file: `${MODULE_DIR}/net/ethernet/intel/e1000e/e1000e.ko.zst`, size: 311296, deps: ["ptp"], desc: "Intel(R) PRO/1000 Network Driver", author: "Intel Corporation, <linux.nics@intel.com>", license: "GPL v2", ids: ["8086:15bb", "8086:15bc", "8086:10d3"], parms: [["debug", "Debug level (0=none,...,16=all) (int)"], ["InterruptThrottleRate", "Interrupt Throttling Rate (array of int)"]] },
  { name: "ptp", file: `${MODULE_DIR}/ptp/ptp.ko.zst`, size: 45056, deps: [], desc: "PTP clocks support", author: "Richard Cochran <richardcochran@gmail.com>", license: "GPL", ids: [], parms: [] },
  { name: "r8169", file: `${MODULE_DIR}/net/ethernet/realtek/r8169.ko.zst`, size: 102400, deps: ["realtek"], desc: "Realtek RTL-8169 Gigabit Ethernet driver", author: "Realtek and the Linux r8169 crew <netdev@vger.kernel.org>", license: "GPL", ids: ["10ec:8168", "10ec:8161", "10ec:8125"], parms: [["debug", "Debug verbosity level (0=none, ..., 16=all) (int)"], ["use_dac", "Enable PCI DAC. Unsafe on 32 bit PCI slot. (int)"]] },
  { name: "realtek", file: `${MODULE_DIR}/net/phy/realtek.ko.zst`, size: 45056, deps: ["libphy"], desc: "Realtek PHY driver", author: "Johnson Leung", license: "GPL", ids: [], parms: [] },
  { name: "libphy", file: `${MODULE_DIR}/net/phy/libphy.ko.zst`, size: 192512, deps: [], desc: "PHY library", author: "Andy Fleming", license: "GPL", ids: [], parms: [] },
  { name: "nvme", file: `${MODULE_DIR}/nvme/host/nvme.ko.zst`, size: 57344, deps: ["nvme_core"], desc: "NVMe host driver", author: "Matthew Wilcox <willy@linux.intel.com>", license: "GPL", ids: ["144d:a808"], parms: [], held: 2 },
  { name: "nvme_core", file: `${MODULE_DIR}/nvme/host/nvme-core.ko.zst`, size: 217088, deps: [], desc: "NVMe core", author: "Matthew Wilcox <willy@linux.intel.com>", license: "GPL", ids: [], parms: [] },
];

const modOf = (name: string) => MODS.find((m) => m.name === norm(name));

type Dev = { slot: string; cls: string; clsId: string; vendor: string; name: string; id: string; rev?: string; subsys: string; fixed?: string; fixedModule?: string };

const DEVICES: Dev[] = [
  { slot: "00:00.0", cls: "Host bridge", clsId: "0600", vendor: "Intel Corporation", name: "12th Gen Core Processor Host Bridge/DRAM Registers", id: "8086:4660", rev: "02", subsys: "Dell Device [1028:0a6b]" },
  { slot: "00:14.0", cls: "USB controller", clsId: "0c03", vendor: "Intel Corporation", name: "Alder Lake-S PCH USB 3.2 Gen 2x2 XHCI Host Controller", id: "8086:7ae0", rev: "11", subsys: "Dell Device [1028:0a6b]", fixed: "xhci_hcd", fixedModule: "xhci_pci" },
  { slot: "00:17.0", cls: "SATA controller", clsId: "0106", vendor: "Intel Corporation", name: "Alder Lake-S PCH SATA Controller [AHCI Mode]", id: "8086:7ae2", rev: "11", subsys: "Dell Device [1028:0a6b]", fixed: "ahci", fixedModule: "ahci" },
  { slot: "00:1f.0", cls: "ISA bridge", clsId: "0601", vendor: "Intel Corporation", name: "Alder Lake-S PCH LPC/eSPI Controller", id: "8086:7a84", rev: "11", subsys: "Dell Device [1028:0a6b]" },
  { slot: "01:00.0", cls: "Non-Volatile memory controller", clsId: "0108", vendor: "Samsung Electronics Co Ltd", name: "NVMe SSD Controller SM981/PM981/PM983", id: "144d:a808", subsys: "Samsung Electronics Co Ltd Device [144d:a801]" },
  { slot: "02:00.0", cls: "Ethernet controller", clsId: "0200", vendor: "Realtek Semiconductor Co., Ltd.", name: "RTL8111/8168/8411 PCI Express Gigabit Ethernet Controller", id: "10ec:8168", rev: "15", subsys: "Dell Device [1028:0a6b]" },
  { slot: "03:00.0", cls: "Ethernet controller", clsId: "0200", vendor: "Intel Corporation", name: "Ethernet Controller I226-V", id: "8086:125c", rev: "04", subsys: "Intel Corporation Device [8086:0000]" },
];

/** Network interfaces the machine's cards create once their driver is bound. */
const NICS: Record<string, { slot: string; mac: string; name: string; speed: string }> = {
  "02:00.0": { slot: "02:00.0", mac: "3c:ec:ef:11:22:33", name: "enp2s0", speed: "1000" },
  "03:00.0": { slot: "03:00.0", mac: "3c:ec:ef:44:55:66", name: "enp3s0", speed: "1000" },
};

const LOADED_AT_BOOT = ["nvme", "r8169"];

// ---- state --------------------------------------------------------------------------------------

export function hwOf(state: MachineState): HwState {
  if (!state.hw) {
    state.hw = { loaded: [], log: [], boot: 0 };
    bootModules(state);
  }
  return state.hw;
}

const loadedSet = (state: MachineState) => new Set(hwOf(state).loaded);

/** The loaded module that is bound to a device, if any. */
function driverOf(state: MachineState, dev: Dev): string | undefined {
  if (dev.fixed) return dev.fixed;
  const loaded = loadedSet(state);
  return MODS.find((m) => loaded.has(m.name) && m.ids.includes(dev.id))?.name;
}

/** Everything a module needs to load, dependencies first. */
function withDeps(name: string, seen: string[] = []): string[] {
  const mod = modOf(name);
  if (!mod) return seen;
  for (const dep of mod.deps) withDeps(dep, seen);
  if (!seen.includes(mod.name)) seen.push(mod.name);
  return seen;
}

// ---- kernel log ---------------------------------------------------------------------------------

/** The line a driver writes when it binds to one of the cards. Other modules say nothing. */
function bindLines(mod: string): { level: "info" | "warn"; text: string }[] {
  if (mod === "igc") {
    return [
      { level: "info", text: "igc: Intel(R) 2.5G Ethernet Linux Driver" },
      { level: "info", text: "igc: Copyright(c) 2018 Intel Corporation." },
      { level: "info", text: "igc 0000:03:00.0: PHC added" },
      { level: "info", text: "igc 0000:03:00.0 enp3s0: renamed from eth1" },
      { level: "info", text: "igc 0000:03:00.0 enp3s0: NIC Link is Up 1000 Mbps Full Duplex, Flow Control: RX/TX" },
    ];
  }
  return [];
}

type Line = { level: "info" | "warn" | "err"; text: string };

/** The boot messages, then what the learner's module changes added. */
export function hwKernelLines(state: MachineState): Line[] {
  const hw = hwOf(state);
  const lines: Line[] = [
    { level: "info", text: `Linux version ${KERNEL} (buildd@lcy02-amd64-103) #45-Ubuntu SMP PREEMPT_DYNAMIC Fri Aug 30 12:02:04 UTC 2024` },
    { level: "warn", text: "x86/cpu: SGX disabled by BIOS." },
    { level: "info", text: "pci 0000:00:00.0: [8086:4660] type 00 class 0x060000" },
    { level: "info", text: "pci 0000:00:14.0: [8086:7ae0] type 00 class 0x0c0330" },
    { level: "info", text: "pci 0000:01:00.0: [144d:a808] type 00 class 0x010802" },
    { level: "info", text: "pci 0000:02:00.0: [10ec:8168] type 00 class 0x020000" },
    { level: "info", text: "pci 0000:03:00.0: [8086:125c] type 00 class 0x020000" },
    { level: "info", text: "pci 0000:03:00.0: reg 0x10: [mem 0xfc400000-0xfc4fffff]" },
    { level: "info", text: "pci 0000:03:00.0: PME# supported from D0 D3hot D3cold" },
    { level: "info", text: "nvme nvme0: pci function 0000:01:00.0" },
    { level: "info", text: "r8169 0000:02:00.0 eth0: RTL8168h/8111h, 3c:ec:ef:11:22:33, XID 541, IRQ 130" },
    { level: "info", text: "r8169 0000:02:00.0 enp2s0: renamed from eth0" },
    { level: "info", text: "r8169 0000:02:00.0 enp2s0: Link is Up - 1Gbps/Full - flow control rx/tx" },
    { level: "warn", text: "ACPI: PCI: Interrupt link LNKB disabled" },
    ...hw.log.map((text) => ({ level: /failed|Unknown symbol|error/i.test(text) ? ("err" as const) : ("info" as const), text })),
  ];
  return lines;
}

// ---- loading and unloading ----------------------------------------------------------------------

function attach(state: MachineState, name: string) {
  const hw = hwOf(state);
  if (hw.loaded.includes(name)) return;
  hw.loaded.push(name);
  const mod = modOf(name);
  if (!mod) return;
  const bound = DEVICES.some((d) => !d.fixed && mod.ids.includes(d.id));
  if (bound) for (const line of bindLines(name)) hw.log.push(line.text);
}

function loadWithDeps(state: MachineState, name: string) {
  for (const need of withDeps(name)) attach(state, need);
}

const usersOf = (state: MachineState, name: string) => hwOf(state).loaded.filter((m) => modOf(m)?.deps.includes(name));

// ---- boot ---------------------------------------------------------------------------------------

function readConf(state: MachineState, dir: string): string[] {
  const lines: string[] = [];
  for (const [path, node] of Object.entries(state.nodes).sort(([a], [b]) => a.localeCompare(b))) {
    if (!path.startsWith(`${dir}/`) || path.slice(dir.length + 1).includes("/") || !path.endsWith(".conf") || node.type !== "file") continue;
    for (const raw of node.content.split("\n")) {
      const line = raw.trim();
      if (line && !line.startsWith("#")) lines.push(line);
    }
  }
  return lines;
}

/** Modules that automatic loading by alias will not touch: `blacklist` and `install <name> /bin/false`. */
export function blacklisted(state: MachineState): Set<string> {
  const set = new Set<string>();
  for (const line of readConf(state, "/etc/modprobe.d")) {
    const w = line.split(/\s+/);
    if (w[0] === "blacklist" && w[1]) set.add(norm(w[1]));
    if (w[0] === "install" && w[1] && /\/bin\/(false|true)$/.test(line)) set.add(norm(w[1]));
  }
  return set;
}

/** Modules listed in /etc/modules-load.d, which systemd loads by name at every boot. */
export function loadedAtBootByName(state: MachineState): string[] {
  return readConf(state, "/etc/modules-load.d").flatMap((line) => line.split(/\s+/)).map(norm);
}

/** The modules a boot would load right now: those named in modules-load.d, and those udev loads for a card that has no blacklist. */
export function modulesAtBoot(state: MachineState): string[] {
  const black = blacklisted(state);
  const names = new Set<string>(loadedAtBootByName(state).filter((n) => modOf(n)));
  for (const dev of DEVICES) {
    if (dev.fixed) continue;
    const mod = MODS.find((m) => m.ids.includes(dev.id));
    if (mod && !black.has(mod.name)) names.add(mod.name);
  }
  return [...names];
}

function bootModules(state: MachineState) {
  const hw = state.hw!;
  hw.loaded = [];
  hw.log = [];
  const black = blacklisted(state);
  for (const name of LOADED_AT_BOOT) if (!black.has(name)) loadWithDeps(state, name);
  // Boot-time messages for the cards that came up are already in the base text, so only new ones are kept.
  hw.log = [];
  for (const name of modulesAtBoot(state)) if (!hw.loaded.includes(name)) loadWithDeps(state, name);
}

/** A reboot: nothing a learner loaded by hand stays; what the configuration files ask for comes back. */
export function rebootHardware(state: MachineState) {
  if (!state.hw) return;
  state.hw.boot += 1;
  bootModules(state);
}

// ---- commands -----------------------------------------------------------------------------------

export function runHardwareCommand(state: MachineState, name: string, args: string[]): Result | null {
  switch (name) {
    case "lspci":
      return runLspci(state, args);
    case "lsusb":
      return runLsusb(args);
    case "lscpu":
      return runLscpu(args);
    case "lsmod":
      return runLsmod(state);
    case "modinfo":
      return runModinfo(args);
    case "modprobe":
      return runModprobe(state, args);
    case "insmod":
      return runInsmod(state, args);
    case "rmmod":
      return runRmmod(state, args);
    case "ip":
      // The training-lab project has its own ip; this one answers only on the hardware machine.
      return state.hw ? runIp(state, args) : null;
    case "update-initramfs":
    case "dracut":
      return runInitramfs(state, name, args);
    default:
      return null;
  }
}

function runLspci(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("lspci", flags, ["n", "nn", "k", "v", "vv", "m", "mm", "t", "D"]);
  if (bad) return { ...bad, err: bad.err.replace("Try 'lspci --help' for more information.\n", "Usage: lspci [<switches>]\n") };
  if (operands.length) return fail(`lspci: Unknown argument '${operands[0]}'\n`);
  const ids = flags.has("n");
  const kernel = flags.has("k");
  const lines: string[] = [];
  for (const dev of DEVICES) {
    const rev = dev.rev ? ` (rev ${dev.rev})` : "";
    lines.push(ids ? `${dev.slot} ${dev.cls} [${dev.clsId}]: ${dev.vendor} ${dev.name} [${dev.id}]${rev}` : `${dev.slot} ${dev.cls}: ${dev.vendor} ${dev.name}${rev}`);
    if (!kernel) continue;
    lines.push(`\tSubsystem: ${dev.subsys}`);
    const driver = driverOf(state, dev);
    if (driver) lines.push(`\tKernel driver in use: ${driver}`);
    const candidates = dev.fixedModule ? [dev.fixedModule] : MODS.filter((m) => m.ids.includes(dev.id)).map((m) => m.name);
    if (candidates.length) lines.push(`\tKernel modules: ${candidates.join(", ")}`);
  }
  return ok(lines.join("\n") + "\n");
}

function runLsusb(args: string[]): Result {
  const { flags } = parse(args);
  const bad = badFlag("lsusb", flags, ["t", "v"]);
  if (bad) return bad;
  if (flags.has("t")) return ok("/:  Bus 02.Port 1: Dev 1, Class=root_hub, Driver=xhci_hcd/4p, 10000M\n/:  Bus 01.Port 1: Dev 1, Class=root_hub, Driver=xhci_hcd/16p, 480M\n    |__ Port 3: Dev 2, If 0, Class=Human Interface Device, Driver=usbhid, 1.5M\n    |__ Port 4: Dev 3, If 0, Class=Human Interface Device, Driver=usbhid, 1.5M\n");
  return ok("Bus 001 Device 001: ID 1d6b:0002 Linux Foundation 2.0 root hub\nBus 001 Device 002: ID 413c:2113 Dell Computer Corp. KB216 Wired Keyboard\nBus 001 Device 003: ID 046d:c077 Logitech, Inc. M105 Optical Mouse\nBus 002 Device 001: ID 1d6b:0003 Linux Foundation 3.0 root hub\n");
}

function runLscpu(args: string[]): Result {
  const { flags } = parse(args);
  const bad = badFlag("lscpu", flags, ["e", "p", "J", "x", "a", "b", "c", "extended", "parse", "json"]);
  if (bad) return bad;
  const rows: [string, string][] = [
    ["Architecture:", "x86_64"],
    ["  CPU op-mode(s):", "32-bit, 64-bit"],
    ["  Address sizes:", "46 bits physical, 48 bits virtual"],
    ["  Byte Order:", "Little Endian"],
    ["CPU(s):", "2"],
    ["  On-line CPU(s) list:", "0,1"],
    ["Vendor ID:", "GenuineIntel"],
    ["  Model name:", "12th Gen Intel(R) Core(TM) i5-12400"],
    ["    CPU family:", "6"],
    ["    Thread(s) per core:", "1"],
    ["    Core(s) per socket:", "2"],
    ["    Socket(s):", "1"],
    ["Virtualization features:", ""],
    ["  Virtualization:", "VT-x"],
    ["  Hypervisor vendor:", "KVM"],
  ];
  return ok(rows.map(([k, v]) => (v ? `${k.padEnd(30)}${v}` : k)).join("\n") + "\n");
}

function runLsmod(state: MachineState): Result {
  const rows = [...hwOf(state).loaded].reverse().map((name) => {
    const mod = modOf(name)!;
    const users = usersOf(state, name);
    const count = users.length + (mod.held ?? 0);
    return `${name.padEnd(19)} ${String(mod.size).padStart(8)}  ${count}${users.length ? " " + users.join(",") : ""}`;
  });
  return ok(`Module                  Size  Used by\n${rows.join("\n")}\n`);
}

function runModinfo(args: string[]): Result {
  const { flags, values, operands } = parse(args, "F");
  const bad = badFlag("modinfo", flags, ["p", "0", "a", "d", "l", "n", "F"]);
  if (bad) return bad;
  if (!operands.length) return fail("Usage:\n\tmodinfo [options] filename [args]\n");
  const mod = modOf(operands[0]);
  if (!mod) return fail(`modinfo: ERROR: Module ${operands[0]} not found.\n`);
  const fields: [string, string][] = [
    ["filename", mod.file],
    ["license", mod.license],
    ["description", mod.desc],
    ["author", mod.author],
    ...mod.ids.map((id): [string, string] => ["alias", `pci:v0000${id.slice(0, 4).toUpperCase()}d0000${id.slice(5).toUpperCase()}sv*sd*bc*sc*i*`]),
    ["depends", mod.deps.join(",")],
    ["retpoline", "Y"],
    ["intree", "Y"],
    ["name", mod.name],
    ["vermagic", `${KERNEL} SMP preempt mod_unload modversions`],
    ...mod.parms.map(([n, d]): [string, string] => ["parm", `${n}:${d}`]),
  ];
  if (flags.has("p")) return ok(mod.parms.map(([n, d]) => `${n}:${d}\n`).join(""));
  if (values.F) return ok(fields.filter(([k]) => k === values.F).map(([, v]) => `${v}\n`).join(""));
  if (flags.has("n")) return ok(`${mod.file}\n`);
  if (flags.has("d")) return ok(`${mod.desc}\n`);
  return ok(fields.map(([k, v]) => `${`${k}:`.padEnd(16)}${v}`).join("\n") + "\n");
}

function runModprobe(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("modprobe", flags, ["r", "remove", "v", "verbose", "n", "dry-run", "q", "quiet", "f", "force"]);
  if (bad) return { ...bad, err: bad.err.replace("Try 'modprobe --help' for more information.\n", "") };
  if (!operands.length) return fail("Usage: modprobe [-v] [-q] [-r] module [parameter=value ...]\n", 1);
  const remove = flags.has("r") || flags.has("remove");
  const verbose = flags.has("v") || flags.has("verbose");
  const name = operands[0];
  const mod = modOf(name);
  if (!mod) return fail(`modprobe: FATAL: Module ${name} not found in directory /lib/modules/${KERNEL}\n`);
  if (!isRoot(state)) return fail(`modprobe: ERROR: could not ${remove ? "remove" : "insert"} '${name}': Operation not permitted\n`);
  if (flags.has("n") || flags.has("dry-run")) return ok(withDeps(mod.name).map((m) => `insmod ${modOf(m)!.file}\n`).join(""));
  const hw = hwOf(state);
  if (remove) {
    if (!hw.loaded.includes(mod.name)) return ok();
    const users = usersOf(state, mod.name);
    if (users.length || mod.held) return fail(`modprobe: FATAL: Module ${mod.name} is in use${users.length ? ` by: ${users.join(" ")}` : ""}.\n`);
    hw.loaded = hw.loaded.filter((m) => m !== mod.name);
    return ok(verbose ? `rmmod ${mod.name}\n` : "");
  }
  const need = withDeps(mod.name).filter((m) => !hw.loaded.includes(m));
  for (const m of need) attach(state, m);
  return ok(verbose ? need.map((m) => `insmod ${modOf(m)!.file}\n`).join("") : "");
}

function runInsmod(state: MachineState, args: string[]): Result {
  if (!args.length) return fail("Usage: insmod filename [args]\n");
  if (!isRoot(state)) return fail(`insmod: ERROR: could not insert module ${args[0]}: Operation not permitted\n`);
  const mod = MODS.find((m) => m.file === args[0]);
  if (!mod) return fail(`insmod: ERROR: could not load module ${args[0]}: No such file or directory\n`);
  const hw = hwOf(state);
  if (hw.loaded.includes(mod.name)) return fail(`insmod: ERROR: could not insert module ${args[0]}: File exists\n`);
  const missing = mod.deps.filter((d) => !hw.loaded.includes(d));
  if (missing.length) {
    hw.log.push(`${mod.name}: Unknown symbol ${missing[0] === "ptp" ? "ptp_clock_register" : `${missing[0]}_init`} (err -2)`);
    return fail(`insmod: ERROR: could not insert module ${args[0]}: Unknown symbol in module\n`);
  }
  attach(state, mod.name);
  return ok();
}

function runRmmod(state: MachineState, args: string[]): Result {
  if (!args.length) return fail("Usage: rmmod [-fsvw] modulename ...\n");
  if (!isRoot(state)) return fail(`rmmod: ERROR: could not remove '${args[0]}': Operation not permitted\nrmmod: ERROR: could not remove module ${args[0]}: Operation not permitted\n`);
  const mod = modOf(args[0]);
  const hw = hwOf(state);
  if (!mod || !hw.loaded.includes(mod.name)) return fail(`rmmod: ERROR: Module ${args[0]} is not currently loaded\n`);
  const users = usersOf(state, mod.name);
  if (users.length || mod.held) return fail(`rmmod: ERROR: Module ${mod.name} is in use${users.length ? ` by: ${users.join(" ")}` : ""}\n`);
  hw.loaded = hw.loaded.filter((m) => m !== mod.name);
  return ok();
}

function runInitramfs(state: MachineState, name: string, args: string[]): Result {
  if (!isRoot(state)) return fail(name === "dracut" ? "dracut: Cannot write to /boot/initramfs: Permission denied\n" : `${name}: You need to be root to run this program.\n`);
  const { flags } = parse(args);
  if (name === "update-initramfs") {
    if (!flags.has("u") && !flags.has("c")) return fail("update-initramfs: Missing mode: use -u, -c or -d\n", 1);
    hwOf(state).initramfs = (hwOf(state).initramfs ?? 0) + 1;
    return ok(`update-initramfs: Generating /boot/initrd.img-${KERNEL}\n`);
  }
  hwOf(state).initramfs = (hwOf(state).initramfs ?? 0) + 1;
  return ok();
}

// ---- ip -----------------------------------------------------------------------------------------

type Nic = { index: number; name: string; mac: string; up: boolean; addr?: string };

function nicsOf(state: MachineState): Nic[] {
  const list: Nic[] = [{ index: 1, name: "lo", mac: "00:00:00:00:00:00", up: true, addr: "127.0.0.1/8" }];
  for (const dev of DEVICES) {
    const nic = NICS[dev.slot];
    if (!nic || !driverOf(state, dev)) continue;
    list.push({ index: list.length + 1, name: nic.name, mac: nic.mac, up: true, addr: nic.slot === "02:00.0" ? "192.0.2.21/24" : undefined });
  }
  return list;
}

function runIp(state: MachineState, args: string[]): Result {
  const flags = args.filter((a) => a.startsWith("-"));
  const words = args.filter((a) => !a.startsWith("-"));
  const brief = flags.some((f) => f === "-br" || f === "-brief" || f === "-b");
  const object = words[0] ?? "link";
  const nics = nicsOf(state);
  if (["link", "l"].includes(object) || object === "addr" || object === "address" || object === "a") {
    const showAddr = object !== "link" && object !== "l";
    let shown = nics;
    const sub = words[1] === "show" || words[1] === "list" ? words[2] : words[1];
    if (sub) {
      shown = nics.filter((n) => n.name === sub);
      if (!shown.length) return fail(`Device "${sub}" does not exist.\n`);
    }
    if (brief) {
      return ok(shown.map((n) => (showAddr ? `${n.name.padEnd(16)} ${(n.name === "lo" ? "UNKNOWN" : "UP").padEnd(14)} ${n.addr ?? ""}`.trimEnd() : `${n.name.padEnd(16)} ${(n.name === "lo" ? "UNKNOWN" : "UP").padEnd(14)} ${n.mac} <${n.name === "lo" ? "LOOPBACK,UP,LOWER_UP" : "BROADCAST,MULTICAST,UP,LOWER_UP"}>`)).join("\n") + "\n");
    }
    const text = shown
      .map((n) => {
        const lo = n.name === "lo";
        const head = `${n.index}: ${n.name}: <${lo ? "LOOPBACK,UP,LOWER_UP" : "BROADCAST,MULTICAST,UP,LOWER_UP"}> mtu ${lo ? 65536 : 1500} qdisc ${lo ? "noqueue" : "fq_codel"} state ${lo ? "UNKNOWN" : "UP"} mode DEFAULT group default qlen 1000\n`;
        const link = `    link/${lo ? "loopback" : "ether"} ${n.mac} brd ${lo ? "00:00:00:00:00:00" : "ff:ff:ff:ff:ff:ff"}\n`;
        return head + link + (showAddr && n.addr ? `    inet ${n.addr} scope ${lo ? "host" : "global"} ${lo ? "lo" : n.name}\n` : "");
      })
      .join("");
    return ok(text);
  }
  if (!words.length) return fail("Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }\n", 255);
  return fail(`Object "${object}" is unknown, try "ip help".\n`, 1);
}

// ---- journalctl -k and the project's files -------------------------------------------------------

/** `journalctl -k`: the kernel messages in journal format. */
export function hwJournal(state: MachineState): Result {
  if (!isRoot(state)) return ok("Hint: You are currently not seeing messages from other users and the system.\n      Users in groups 'adm', 'systemd-journal' can see all messages.\n      Pass -q to turn off this notice.\n-- No entries --\n");
  const stamp = "Dec 16 08:00:12";
  const lines = hwKernelLines(state).map((l) => `${stamp} ${state.hostname} kernel: ${l.text}`);
  return ok(`${lines.join("\n")}\n`);
}

const dirNode = (): FsNode => ({ type: "dir", owner: "root", group: "root", mode: 0o755, mtime: CLOCK.toISOString() });

/** The directories and module files a machine with these modules has. */
export function seedModuleFiles(state: MachineState) {
  for (const dir of ["/etc/modprobe.d", "/etc/modules-load.d"]) state.nodes[dir] ??= dirNode();
  for (const mod of MODS) {
    // /lib is a link to /usr/lib, so the files live under /usr/lib.
    const real = `/usr${mod.file}`;
    const parts = real.split("/");
    for (let i = 2; i < parts.length; i += 1) {
      const dir = parts.slice(0, i).join("/");
      state.nodes[dir] ??= dirNode();
    }
    state.nodes[real] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: CLOCK.toISOString(), content: "\u007fELF" };
  }
  state.hw = { loaded: [], log: [], boot: 0 };
  bootModules(state);
}

/** Works out the loaded modules again from the configuration files, once a project has written its own. */
export function settleHardware(state: MachineState) {
  bootModules(hwOf(state) && state);
}

export const MODULE_NAMES = MODS.map((m) => m.name);

// ---- dmesg ----------------------------------------------------------------------------------------

const LEVELS = ["emerg", "alert", "crit", "err", "warn", "notice", "info", "debug"];

/** dmesg for a machine with kernel modules: -T for dates, --level to filter, -H and -x accepted. */
export function runHwDmesg(state: MachineState, args: string[]): Result {
  let human = false;
  let levels: string[] | null = null;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-w" || arg === "--follow") return fail("dmesg: following the kernel log is not supported in this simulator; run dmesg again after the change\n");
    if (arg === "--level" || arg === "-l") {
      const value = args[++i];
      if (!value) return fail("dmesg: option '--level' requires an argument\n");
      levels = value.split(",");
    } else if (arg.startsWith("--level=")) levels = arg.slice(8).split(",");
    else if (arg === "-T" || arg === "--ctime") human = true;
    else if (/^-[HxkuLR]+$/.test(arg) || ["--human", "--decode", "--kernel", "--nopager", "--color"].includes(arg)) continue;
    else if (/^-[A-Za-z]+$/.test(arg) && arg.includes("T")) human = true;
    else return fail(`dmesg: unrecognized option '${arg}'\nTry 'dmesg --help' for more information.\n`);
  }
  if (levels) {
    const bad = levels.find((l) => !LEVELS.includes(l));
    if (bad) return fail(`dmesg: unknown level '${bad}'\n`);
  }
  let t = 0.4;
  const lines = hwKernelLines(state)
    .filter((l) => !levels || levels.includes(l.level))
    .map((l, i) => {
      t += 0.0421 + (i % 5) * 0.31;
      if (human) {
        const at = new Date(CLOCK.getTime() - 3.5 * 24 * 3600 * 1000 + t * 1000);
        const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const two = (n: number) => String(n).padStart(2, "0");
        return `[${days[at.getUTCDay()]} ${months[at.getUTCMonth()]} ${two(at.getUTCDate())} ${two(at.getUTCHours())}:${two(at.getUTCMinutes())}:${two(at.getUTCSeconds())} ${at.getUTCFullYear()}] ${l.text}`;
      }
      return `[${t.toFixed(6).padStart(11)}] ${l.text}`;
    });
  return ok(lines.length ? lines.join("\n") + "\n" : "");
}
