import { runHwDmesg } from "./hardware";
import { raidDmesg, raidHolder } from "./raid";
import { fail, ok } from "./commands";
import type { Result } from "./commands";
import { CLOCK } from "./fs";
import type { Disk, DiskSession, MachineState, Part } from "./types";

/**
 * Disks and partitions on the simulated server: lsblk, blkid, wipefs, fdisk, parted, partprobe, udevadm settle and dmesg.
 * The disks are plain data on the machine state. After every change the block device files in /dev, the persistent
 * links in /dev/disk/by-id and /proc/partitions are rewritten from that data, so `ls -l /dev/sdc` and
 * `cat /proc/partitions` show what the kernel would show. The tools write the table straight to the disk and the
 * kernel rereads it at once, as current fdisk and parted do on a disk nothing is using.
 * fdisk and parted can run interactively: the terminal then sends each line to the open session (`state.session`).
 */

const SECTOR = 512;
const MIB = 2048;
const GIB = 2097152;
/** Sectors after the last usable one on a GPT disk: the backup entries and the backup header. */
const GPT_RESERVED = 33;

export const hex = (seed: string, length: number) => {
  let h = 2166136261;
  let out = "";
  let i = 0;
  while (out.length < length) {
    for (const ch of `${seed}:${i}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    out += h.toString(16).padStart(8, "0");
    i += 1;
  }
  return out.slice(0, length);
};
export const guid = (seed: string) => {
  const h = hex(seed, 32).toUpperCase();
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-A${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const mbrId = (seed: string) => `0x${hex(seed, 8)}`;

export function createDisks(): Disk[] {
  const sda: Disk = {
    name: "sda",
    minor: 0,
    sectors: 40 * GIB,
    model: "QEMU HARDDISK",
    serial: "CD-SYS-0001",
    table: "gpt",
    guid: "9C1E6A52-3F0B-4B8D-9A57-2E8D1F6B7C10",
    writes: 1,
    parts: [
      { n: 1, start: MIB, end: MIB + GIB - 1, kind: "efi", partuuid: "4A1D2C7E-0B31-4E8A-8C2F-5D6E7F809A11", fstype: "vfat", fsver: "FAT32", uuid: "1A2B-3C4D", mount: "/boot/efi", avail: "1.1G", usePct: "2%" },
      { n: 2, start: MIB + GIB, end: 40 * GIB - GPT_RESERVED - 1, kind: "linux", partuuid: "7B3E9F10-5C42-4D6A-B1E8-0A9C2D4F6E22", fstype: "ext4", fsver: "1.0", uuid: "e6b1d4f8-2c7a-4b39-9d05-8f3a6c1e5b70", mount: "/", avail: "31.2G", usePct: "17%" },
    ],
  };
  const sdb: Disk = {
    name: "sdb",
    minor: 16,
    sectors: 50 * GIB,
    model: "QEMU HARDDISK",
    serial: "CD-ARCH-0002",
    table: "gpt",
    guid: "D3F8B6A1-7E24-4C95-8B0D-61A2F4E9C733",
    writes: 1,
    parts: [
      { n: 1, start: MIB, end: 50 * GIB - GPT_RESERVED - 1, kind: "linux", name: "archive", partuuid: "B8C4E2D6-1A93-4F07-A5B2-3E6D8C0F1A44", fstype: "ext4", fsver: "1.0", label: "archive", uuid: "3c9a7f52-8d1e-4a6b-b2c4-91e0d5a8f367", mount: "/srv/archive", avail: "21.4G", usePct: "50%" },
    ],
  };
  const sdc: Disk = { name: "sdc", minor: 32, sectors: 50 * GIB, model: "QEMU HARDDISK", serial: "CD-DATA-0003", table: "none", guid: "", parts: [], writes: 0 };
  return [sda, sdb, sdc];
}

/** The disks of this machine, created the first time they are needed. */
export function disksOf(state: MachineState): Disk[] {
  if (!state.disks) {
    state.disks = createDisks();
    syncDev(state);
  }
  return state.disks;
}

export const partName = (disk: Disk, part: Part) => `${disk.name}${part.n}`;
const lastUsable = (disk: Disk) => (disk.table === "gpt" ? disk.sectors - GPT_RESERVED - 1 : disk.sectors - 1);
const findDisk = (state: MachineState, name: string) => disksOf(state).find((d) => d.name === name);

/** Rewrites /dev, /dev/disk/by-id and /proc/partitions from the disk data. */
export function syncDev(state: MachineState) {
  const now = CLOCK.toISOString();
  for (const path of Object.keys(state.nodes)) {
    if (/^\/dev\/(sd[a-z]+\d*)$/.test(path) || path.startsWith("/dev/disk/")) delete state.nodes[path];
  }
  const dir = (path: string) => (state.nodes[path] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now });
  dir("/dev/disk");
  dir("/dev/disk/by-id");
  let table = "major minor  #blocks  name\n\n";
  for (const disk of state.disks ?? []) {
    const node = (path: string, minor: number) => (state.nodes[path] = { type: "file", owner: "root", group: "disk", mode: 0o660, mtime: now, content: "", dev: `8:${minor}` });
    node(`/dev/${disk.name}`, disk.minor);
    const id = `scsi-0QEMU_QEMU_HARDDISK_${disk.serial}`;
    state.nodes[`/dev/disk/by-id/${id}`] = { type: "link", owner: "root", group: "root", mode: 0o777, mtime: now, target: `../../${disk.name}` };
    table += `${String(8).padStart(4)} ${String(disk.minor).padStart(7)} ${String(disk.sectors / 2).padStart(10)} ${disk.name}\n`;
    for (const part of disk.parts) {
      node(`/dev/${partName(disk, part)}`, disk.minor + part.n);
      state.nodes[`/dev/disk/by-id/${id}-part${part.n}`] = { type: "link", owner: "root", group: "root", mode: 0o777, mtime: now, target: `../../${partName(disk, part)}` };
      table += `${String(8).padStart(4)} ${String(disk.minor + part.n).padStart(7)} ${String(Math.floor((part.end - part.start + 1) / 2)).padStart(10)} ${partName(disk, part)}\n`;
    }
  }
  state.nodes["/proc/partitions"] = { type: "file", owner: "root", group: "root", mode: 0o444, mtime: now, content: table };
}

// ---- formatting ----------------------------------------------------------------------------

/** Sizes as lsblk and fdisk print them: binary units, one decimal, no trailing ".0". */
function iec(bytes: number) {
  const units = ["B", "K", "M", "G", "T", "P"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const text = unit === 0 ? String(Math.round(value)) : value.toFixed(1).replace(/\.0$/, "");
  return `${text}${units[unit]}`;
}

/** Sizes as parted prints them: decimal units (kB, MB, GB). */
function si(bytes: number) {
  if (bytes < 1000) return `${bytes}B`;
  const units = ["kB", "MB", "GB", "TB", "PB"];
  let value = bytes / 1000;
  let unit = 0;
  // parted moves to the next unit once the value reaches 10 of it.
  while (value >= 10000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)}${units[unit]}`;
}

function titleSize(sectors: number) {
  const bytes = sectors * SECTOR;
  const gib = bytes / 1024 ** 3;
  return gib >= 1 ? `${gib.toFixed(1).replace(/\.0$/, "")} GiB` : `${Math.round(bytes / 1024 ** 2)} MiB`;
}

type Align = "left" | "right";
function grid(header: string[], rows: string[][], align: Align[]) {
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  const line = (cells: string[]) =>
    cells
      .map((cell, i) => (i === cells.length - 1 ? cell : align[i] === "right" ? cell.padStart(widths[i]) : cell.padEnd(widths[i])))
      .join(" ")
      .trimEnd();
  return [line(header), ...rows.map(line)].join("\n") + "\n";
}

// ---- lsblk ---------------------------------------------------------------------------------

const COLUMNS: Record<string, Align> = {
  NAME: "left", "MAJ:MIN": "left", RM: "right", SIZE: "right", RO: "right", TYPE: "left", MOUNTPOINTS: "left", MOUNTPOINT: "left",
  FSTYPE: "left", FSVER: "left", LABEL: "left", UUID: "left", PARTUUID: "left", PTTYPE: "left", SERIAL: "left", MODEL: "left",
  FSAVAIL: "right", "FSUSE%": "right", PARTLABEL: "left", PATH: "left", PTUUID: "left",
};

type Row = { prefix: string; disk: Disk; part?: Part; lv?: { vg: string; name: string; index: number }; raid?: NonNullable<ReturnType<typeof raidHolder>> };

/** Block-device size of a logical volume, in bytes. */
function lvBytes(state: MachineState, row: Row) {
  return (state.lvm!.lvs[row.lv!.index].extents * 4 * 1024 * 1024);
}

function lvCell(state: MachineState, column: string, row: Row) {
  const lv = state.lvm!.lvs[row.lv!.index];
  const free = lv.mount ? lv.fsMiB * 1024 * 0.97 - lv.usedMiB * 1024 : 0;
  switch (column) {
    case "NAME": return `${row.prefix}${lv.vg}-${lv.name}`;
    case "PATH": return `/dev/mapper/${lv.vg}-${lv.name}`;
    case "MAJ:MIN": return `252:${row.lv!.index}`;
    case "RM": return "0";
    case "RO": return "0";
    case "SIZE": return iec(lvBytes(state, row));
    case "TYPE": return "lvm";
    case "MOUNTPOINTS":
    case "MOUNTPOINT": return lv.mount;
    case "FSTYPE": return lv.fstype;
    case "FSVER": return "1.0";
    case "UUID": return lv.uuid.toLowerCase();
    case "FSAVAIL": return lv.mount ? iec(free * 1024) : "";
    case "FSUSE%": return lv.mount ? `${Math.round((lv.usedMiB / (lv.fsMiB * 0.97)) * 100)}%` : "";
    default: return "";
  }
}

function raidCell(column: string, row: Row) {
  const md = row.raid!;
  switch (column) {
    case "NAME": return `${row.prefix}${md.name}`;
    case "PATH": return `/dev/${md.name}`;
    case "MAJ:MIN": return "  9:0  ";
    case "RM": return "0";
    case "RO": return "0";
    case "SIZE": return iec(md.bytes);
    case "TYPE": return md.level;
    case "MOUNTPOINTS":
    case "MOUNTPOINT": return md.mount;
    case "FSTYPE": return "ext4";
    case "FSVER": return "1.0";
    case "UUID": return md.uuid;
    default: return "";
  }
}

function cell(column: string, row: Row, state?: MachineState) {
  if (row.raid) return raidCell(column, row);
  if (row.lv && state) return lvCell(state, column, row);
  const { disk, part, prefix } = row;
  const minor = part ? disk.minor + part.n : disk.minor;
  switch (column) {
    case "NAME": return `${prefix}${part ? partName(disk, part) : disk.name}`;
    case "PATH": return `/dev/${part ? partName(disk, part) : disk.name}`;
    case "MAJ:MIN": return `${String(8).padStart(3)}:${String(minor).padEnd(3)}`;
    case "RM": return "0";
    case "RO": return "0";
    case "SIZE": return iec((part ? part.end - part.start + 1 : disk.sectors) * SECTOR);
    case "TYPE": return part ? "part" : "disk";
    case "MOUNTPOINTS":
    case "MOUNTPOINT": return part?.mount ?? "";
    case "FSTYPE": return part?.fstype ?? (!part && state?.lvm?.pvs.some((pv) => pv.dev === `/dev/${disk.name}`) ? "LVM2_member" : "");
    case "FSVER": return part?.fsver ?? (!part && state?.lvm?.pvs.some((pv) => pv.dev === `/dev/${disk.name}`) ? "LVM2 001" : "");
    case "LABEL": return part?.label ?? "";
    case "UUID": return part?.uuid ?? (!part ? state?.lvm?.pvs.find((pv) => pv.dev === `/dev/${disk.name}`)?.uuid ?? "" : "");
    case "PARTUUID": return part?.partuuid ?? "";
    case "PARTLABEL": return part?.name ?? "";
    case "PTTYPE": return disk.table === "none" ? "" : disk.table;
    case "PTUUID": return disk.table === "none" ? "" : disk.table === "dos" ? disk.guid.replace(/^0x/, "") : disk.guid.toLowerCase();
    case "SERIAL": return part ? "" : disk.serial;
    case "MODEL": return part ? "" : disk.model.replace(" ", "_");
    case "FSAVAIL": return part?.avail ?? "";
    case "FSUSE%": return part?.usePct ?? "";
    default: return "";
  }
}

export function runLsblk(state: MachineState, args: string[]): Result {
  const disks = disksOf(state);
  let columns: string[] | null = null;
  let only = false;
  let filesystems = false;
  let noHeadings = false;
  const targets: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-o" || arg === "--output") columns = (args[++i] ?? "").split(",").filter(Boolean);
    else if (arg.startsWith("--output=")) columns = arg.slice(9).split(",");
    else if (arg.startsWith("-o") && arg.length > 2) columns = arg.slice(2).split(",");
    else if (arg === "-d" || arg === "--nodeps") only = true;
    else if (arg === "-f" || arg === "--fs") filesystems = true;
    else if (arg === "-n" || arg === "--noheadings") noHeadings = true;
    else if (arg === "-df" || arg === "-fd") {
      only = true;
      filesystems = true;
    } else if (arg.startsWith("-")) return fail(`lsblk: invalid option -- '${arg.replace(/^-+/, "")}'\nTry 'lsblk --help' for more information.\n`, 1);
    else targets.push(arg);
  }
  const cols = (columns ?? (filesystems ? ["NAME", "FSTYPE", "FSVER", "LABEL", "UUID", "FSAVAIL", "FSUSE%", "MOUNTPOINTS"] : ["NAME", "MAJ:MIN", "RM", "SIZE", "RO", "TYPE", "MOUNTPOINTS"])).map((c) => c.toUpperCase());
  const unknown = cols.find((c) => !(c in COLUMNS));
  if (unknown) return fail(`lsblk: unknown column: ${unknown}\n`, 1);
  const wanted = targets.length ? targets : null;
  const rows: Row[] = [];
  let err = "";
  let code = 0;
  const addDisk = (disk: Disk, only: Part | null) => {
    if (only) {
      rows.push({ prefix: "", disk, part: only });
      return;
    }
    rows.push({ prefix: "", disk });
  };
  /** Logical volumes that have extents on a device, drawn under it. */
  const lvRows = (dev: string, indent: string, disk: Disk, part?: Part) => {
    const lvs = (state.lvm?.lvs ?? []).map((lv, index) => ({ lv, index })).filter((item) => item.lv.pvs.includes(dev));
    lvs.forEach(({ lv, index }, at) => rows.push({ prefix: `${indent}${at === lvs.length - 1 ? "└─" : "├─"}`, disk, part, lv: { vg: lv.vg, name: lv.name, index } }));
  };
  const treeOf = (disk: Disk) => {
    disk.parts.forEach((part, index) => {
      const last = index === disk.parts.length - 1;
      rows.push({ prefix: last ? "└─" : "├─", disk, part });
      const holder = raidHolder(state, `/dev/${partName(disk, part)}`);
      if (holder) rows.push({ prefix: `${last ? "  " : "│ "}└─`, disk, part, raid: holder });
      lvRows(`/dev/${partName(disk, part)}`, last ? "  " : "│ ", disk, part);
    });
    if (!disk.parts.length) lvRows(`/dev/${disk.name}`, "", disk);
  };
  if (!wanted) {
    for (const disk of disks) {
      addDisk(disk, null);
      if (!only) treeOf(disk);
    }
  } else {
    for (const target of targets) {
      const name = target.replace(/^\/dev\//, "");
      const disk = disks.find((d) => d.name === name);
      const owner = disks.find((d) => d.parts.some((p) => partName(d, p) === name));
      if (disk) {
        addDisk(disk, null);
        if (!only) treeOf(disk);
      } else if (owner) addDisk(owner, owner.parts.find((p) => partName(owner, p) === name)!);
      else {
        err += `lsblk: ${target}: not a block device\n`;
        code = 32;
      }
    }
  }
  if (!rows.length) return { out: "", err, code };
  const body = rows.map((row) => cols.map((c) => cell(c, row, state)));
  const aligns = cols.map((c) => COLUMNS[c]);
  let text = grid(cols, body, aligns);
  if (noHeadings) text = text.split("\n").slice(1).join("\n");
  return { out: text, err, code };
}

// ---- blkid and wipefs ----------------------------------------------------------------------

const isRoot = (state: MachineState) => state.user === "root";

export function runBlkid(state: MachineState, args: string[]): Result {
  const disks = disksOf(state);
  const operands = args.filter((a) => !a.startsWith("-"));
  if (!isRoot(state)) return { out: "", err: "", code: 2 };
  let out = "";
  const entries: [string, string][] = [];
  for (const disk of disks) {
    if (disk.table !== "none") entries.push([`/dev/${disk.name}`, `PTUUID="${cell("PTUUID", { prefix: "", disk })}" PTTYPE="${disk.table}"`]);
    for (const part of disk.parts) {
      const fields: string[] = [];
      if (part.label) fields.push(`LABEL="${part.label}"`);
      if (part.uuid) fields.push(`UUID="${part.uuid}"`);
      if (part.fstype) fields.push(`BLOCK_SIZE="${part.fstype === "vfat" ? 512 : 4096}"`, `TYPE="${part.fstype}"`);
      if (disk.table === "gpt") {
        if (part.name) fields.push(`PARTLABEL="${part.name}"`);
        fields.push(`PARTUUID="${part.partuuid.toLowerCase()}"`);
      } else fields.push(`PARTUUID="${disk.guid.replace(/^0x/, "")}-0${part.n}"`);
      entries.push([`/dev/${partName(disk, part)}`, fields.join(" ")]);
    }
  }
  const shown = operands.length ? entries.filter(([dev]) => operands.includes(dev)) : entries;
  for (const [dev, fields] of shown) out += `${dev}: ${fields}\n`;
  return { out, err: "", code: out ? 0 : 2 };
}

const deviceArg = (state: MachineState, tool: string, arg: string): { disk: Disk; part?: Part } | { err: string } => {
  const name = arg.replace(/^\/dev\//, "");
  const disk = findDisk(state, name);
  if (disk) return { disk };
  for (const owner of disksOf(state)) {
    const part = owner.parts.find((p) => partName(owner, p) === name);
    if (part) return { disk: owner, part };
  }
  return { err: `${tool}: error: ${arg}: probing initialization failed: No such file or directory\n` };
};

export function runWipefs(state: MachineState, args: string[]): Result {
  const all = args.some((a) => a === "-a" || a === "--all");
  const operands = args.filter((a) => !a.startsWith("-"));
  if (!operands.length) return fail("Usage:\n wipefs [options] <device>...\n\nTry 'wipefs --help' for more information.\n", 1);
  let out = "";
  let err = "";
  let code = 0;
  for (const arg of operands) {
    const found = deviceArg(state, "wipefs", arg);
    if ("err" in found) {
      err += found.err;
      code = 1;
      continue;
    }
    if (!isRoot(state)) {
      err += `wipefs: error: ${arg}: probing initialization failed: Permission denied\n`;
      code = 1;
      continue;
    }
    const { disk, part: only } = found;
    const rows: string[][] = [];
    if (only) {
      if (only.fstype) rows.push([partName(disk, only), only.fstype === "vfat" ? "0x52" : "0x438", only.fstype, only.uuid ?? "", only.label ?? ""]);
      if (all) {
        if (only.mount) {
          err += `wipefs: error: ${arg}: probing initialization failed: Device or resource busy\n`;
          code = 1;
          continue;
        }
        for (const row of rows) out += `${arg}: 2 bytes were erased at offset ${row[1]} (${row[2]}): 53 ef\n`;
        only.fstype = only.fsver = only.uuid = only.label = undefined;
      } else if (rows.length) out += grid(["DEVICE", "OFFSET", "TYPE", "UUID", "LABEL"], rows, ["left", "left", "left", "left", "left"]);
      continue;
    }
    if (disk.table === "gpt") {
      rows.push([disk.name, "0x200", "gpt", "", ""], [disk.name, `0x${(disk.sectors * SECTOR - SECTOR).toString(16)}`, "gpt", "", ""], [disk.name, "0x1fe", "PMBR", "", ""]);
    } else if (disk.table === "dos") rows.push([disk.name, "0x1fe", "dos", "", ""]);
    for (const part of disk.parts) if (part.fstype) rows.push([partName(disk, part), part.fstype === "vfat" ? "0x52" : "0x438", part.fstype, part.uuid ?? "", part.label ?? ""]);
    if (all) {
      if (disk.parts.some((p) => p.mount)) {
        err += `wipefs: error: ${arg}: probing initialization failed: Device or resource busy\n`;
        code = 1;
        continue;
      }
      for (const row of rows.filter((r) => r[0] === disk.name)) out += `${arg}: ${row[1] === "0x1fe" && row[2] === "PMBR" ? "2 bytes were erased at offset 0x000001fe (PMBR)" : `8 bytes were erased at offset ${row[1]} (${row[2]})`}: ${row[2] === "PMBR" ? "55 aa" : "45 46 49 20 50 41 52 54"}\n`;
      disk.table = "none";
      disk.guid = "";
      disk.parts = [];
      disk.writes += 1;
    } else if (rows.length) out += grid(["DEVICE", "OFFSET", "TYPE", "UUID", "LABEL"], rows, ["left", "left", "left", "left", "left"]);
  }
  syncDev(state);
  return { out, err, code };
}

// ---- partprobe, udevadm, dmesg -------------------------------------------------------------

export function runPartprobe(state: MachineState, args: string[]): Result {
  const operands = args.filter((a) => !a.startsWith("-"));
  const names = operands.length ? operands : disksOf(state).map((d) => `/dev/${d.name}`);
  for (const arg of names) {
    if (!findDisk(state, arg.replace(/^\/dev\//, ""))) return fail(`Error: Could not stat device ${arg} - No such file or directory.\n`, 1);
  }
  if (!isRoot(state)) return fail(`Error: Could not open ${names[0]} - Permission denied\n`, 1);
  return ok();
}

export function runUdevadm(state: MachineState, args: string[]): Result {
  void state;
  if (args[0] === "settle") return ok();
  if (!args.length) return fail("udevadm: missing command\nTry 'udevadm --help' for more information.\n", 1);
  return fail(`udevadm: unsupported command '${args[0]}' in this simulator\n`, 1);
}

export function runDmesg(state: MachineState, args: string[] = []): Result {
  if (!isRoot(state)) return fail("dmesg: read kernel buffer failed: Operation not permitted\n", 1);
  if (state.raid) return raidDmesg(state, args);
  if (state.hw) return runHwDmesg(state, args);
  const lines: string[] = [];
  let t = 1.2;
  const stamp = () => `[${(t += 0.0421).toFixed(6).padStart(11)}]`;
  lines.push(`${stamp()} Linux version 6.8.0-45-generic (buildd@lcy02-amd64-103) #45-Ubuntu SMP PREEMPT_DYNAMIC Fri Aug 30 12:02:04 UTC 2024`);
  disksOf(state).forEach((disk, index) => {
    const bytes = disk.sectors * SECTOR;
    const dev = `sd 0:0:${index}:0: [${disk.name}]`;
    lines.push(`${stamp()} scsi 0:0:${index}:0: Direct-Access     QEMU     QEMU HARDDISK    2.5+ PQ: 0 ANSI: 5`);
    lines.push(`${stamp()} ${dev} ${disk.sectors} 512-byte logical blocks: (${(bytes / 1e9).toFixed(1)} GB/${(bytes / 1024 ** 3).toFixed(1)} GiB)`);
    lines.push(`${stamp()} ${dev} Write Protect is off`);
    lines.push(`${stamp()} ${dev} Attached SCSI disk`);
    if (disk.parts.length) lines.push(`${stamp()}  ${disk.name}: ${disk.parts.map((p) => partName(disk, p)).join(" ")}`);
  });
  return ok(lines.join("\n") + "\n");
}

// ---- fdisk ---------------------------------------------------------------------------------

const typeName = (table: Disk["table"], part: Part) => (table === "gpt" ? (part.kind === "efi" ? "EFI System" : "Linux filesystem") : part.kind === "efi" ? "EFI (FAT-12/16/32)" : "Linux");

function fdiskHeader(disk: Disk, table: Disk["table"], guidValue: string) {
  let out = `Disk /dev/${disk.name}: ${titleSize(disk.sectors)}, ${disk.sectors * SECTOR} bytes, ${disk.sectors} sectors\n`;
  out += `Disk model: ${disk.model.padEnd(16)}\nUnits: sectors of 1 * 512 = 512 bytes\nSector size (logical/physical): 512 bytes / 512 bytes\nI/O size (minimum/optimal): 512 bytes / 512 bytes\n`;
  if (table !== "none") out += `Disklabel type: ${table}\nDisk identifier: ${guidValue}\n`;
  return out;
}

function fdiskTable(disk: Disk, table: Disk["table"], parts: Part[]) {
  if (!parts.length) return "";
  const rows = parts.map((p) => {
    const base = [`/dev/${partName(disk, p)}`, String(p.start), String(p.end), String(p.end - p.start + 1), iec((p.end - p.start + 1) * SECTOR)];
    return table === "dos" ? [base[0], "", ...base.slice(1), p.kind === "efi" ? "ef" : "83", typeName(table, p)] : [...base, typeName(table, p)];
  });
  const header = table === "dos" ? ["Device", "Boot", "Start", "End", "Sectors", "Size", "Id", "Type"] : ["Device", "Start", "End", "Sectors", "Size", "Type"];
  const align: Align[] = table === "dos" ? ["left", "left", "right", "right", "right", "right", "left", "left"] : ["left", "right", "right", "right", "right", "left"];
  return "\n" + grid(header, rows, align);
}

export function runFdisk(state: MachineState, args: string[], stdin: string | null): Result {
  const disks = disksOf(state);
  const list = args.includes("-l") || args.includes("--list");
  const operands = args.filter((a) => !a.startsWith("-"));
  const bad = args.find((a) => a.startsWith("-") && !["-l", "--list"].includes(a));
  if (bad) return fail(`fdisk: invalid option -- '${bad.replace(/^-+/, "")}'\nTry 'fdisk --help' for more information.\n`, 1);
  if (list) {
    const targets = operands.length ? operands : disks.map((d) => `/dev/${d.name}`);
    let out = "";
    let err = "";
    let code = 0;
    for (const arg of targets) {
      const disk = findDisk(state, arg.replace(/^\/dev\//, ""));
      if (!disk) {
        err += `fdisk: cannot open ${arg}: No such file or directory\n`;
        code = 1;
      } else if (!isRoot(state)) {
        err += `fdisk: cannot open ${arg}: Permission denied\n`;
        code = 1;
      } else out += (out ? "\n\n" : "") + (fdiskHeader(disk, disk.table, disk.guid) + fdiskTable(disk, disk.table, disk.parts)).replace(/\n$/, "");
    }
    return { out: out ? out + "\n" : "", err, code };
  }
  if (stdin !== null) return fail("fdisk: reading answers from a pipe is not available in this simulator; run fdisk on its own and type at its prompt\n", 1);
  if (operands.length !== 1) return fail("Usage:\n fdisk [options] <disk>    change partition table\n fdisk [options] -l [<disk>] list partition table(s)\n\nFor more details see fdisk(8).\n", 1);
  const disk = findDisk(state, operands[0].replace(/^\/dev\//, ""));
  if (!disk) return fail(`fdisk: cannot open ${operands[0]}: No such file or directory\n`, 1);
  if (!isRoot(state)) return fail(`fdisk: cannot open ${operands[0]}: Permission denied\n`, 1);
  let out = "Welcome to fdisk (util-linux 2.39.3).\nChanges will remain in memory only, until you decide to write them.\nBe careful before using the write command.\n\n";
  const work = { table: disk.table, guid: disk.guid, parts: disk.parts.map((p) => ({ ...p })) };
  if (disk.table === "none") {
    work.table = "dos";
    work.guid = mbrId(`${disk.name}:${disk.writes}`);
    out += `Device does not contain a recognized partition table.\nCreated a new DOS (MBR) disklabel with disk identifier ${work.guid}.\n\n`;
  }
  state.session = { tool: "fdisk", disk: disk.name, work, step: "command" };
  return ok(out);
}

function fdiskDefaults(disk: Disk, work: NonNullable<DiskSession["work"]>) {
  const last = work.table === "gpt" ? disk.sectors - GPT_RESERVED - 1 : disk.sectors - 1;
  const used = work.parts.map((p) => p.end).sort((a, b) => b - a)[0];
  const first = used === undefined ? MIB : Math.ceil((used + 1) / MIB) * MIB;
  return { first, last };
}

const maxParts = (table: Disk["table"]) => (table === "gpt" ? 128 : 4);

export function sessionPrompt(state: MachineState): string {
  const s = state.session;
  if (!s) return "";
  if (s.tool === "parted") return s.step === "confirm" ? "Yes/No? " : "(parted) ";
  const disk = findDisk(state, s.disk)!;
  const work = s.work!;
  const { first, last } = fdiskDefaults(disk, work);
  const free = (from: number) => Array.from({ length: maxParts(work.table) }, (_, i) => i + 1).filter((n) => !work.parts.some((p) => p.n === n)).slice(0, 1)[0] ?? from;
  switch (s.step) {
    case "command": return "Command (m for help): ";
    case "ptype": return "Select (default p): ";
    case "number": return `Partition number (1-${maxParts(work.table)}, default ${free(1)}): `;
    case "first": return `First sector (${MIB}-${last}, default ${first}): `;
    case "last": return `Last sector, +/-sectors or +/-size{K,M,G,T,P} (${s.ask?.first}-${last}, default ${last}): `;
    case "delete": return `Partition number (${work.parts.map((p) => p.n).join(",")}, default ${work.parts[work.parts.length - 1].n}): `;
    default: return "";
  }
}

const FDISK_HELP = `
Help:

  GPT
   M   enter protective/hybrid MBR

  Generic
   d   delete a partition
   F   list free unpartitioned space
   l   list known partition types
   n   add a new partition
   p   print the partition table
   t   change a partition type
   v   verify the partition table
   i   print information about a partition

  Misc
   m   print this menu
   x   extra functionality (experts only)

  Script
   I   load disk layout from sfdisk script file
   O   dump disk layout to sfdisk script file

  Save & Exit
   w   write table to disk and exit
   q   quit without saving changes

  Create a new label
   g   create a new empty GPT partition table
   G   create a new empty SGI (IRIX) partition table
   o   create a new empty MBR (DOS) partition table
   s   create a new empty Sun partition table

`;

function fdiskLine(state: MachineState, s: DiskSession, raw: string): Result {
  const disk = findDisk(state, s.disk)!;
  const work = s.work!;
  const input = raw.trim();
  const { first, last } = fdiskDefaults(disk, work);
  switch (s.step) {
    case "command": {
      const c = input.charAt(0);
      if (!input) return ok();
      if (c === "m") return ok(FDISK_HELP);
      if (c === "p") return ok("\n" + fdiskHeader(disk, work.table, work.guid) + fdiskTable(disk, work.table, work.parts) + "\n");
      if (c === "g") {
        work.table = "gpt";
        work.parts = [];
        work.guid = guid(`${disk.name}:${disk.writes + 1}`);
        return ok(`Created a new GPT disklabel (GUID: ${work.guid}).\n`);
      }
      if (c === "o") {
        work.table = "dos";
        work.parts = [];
        work.guid = mbrId(`${disk.name}:${disk.writes + 1}`);
        return ok(`Created a new DOS (MBR) disklabel with disk identifier ${work.guid}.\n`);
      }
      if (c === "n") {
        if (work.parts.length >= maxParts(work.table) || first > last) return ok(work.parts.length >= maxParts(work.table) ? `All primary partitions are in use.\nAdd a logical partition? ` : "No free sectors available.\n");
        s.step = work.table === "dos" ? "ptype" : "number";
        s.ask = {};
        return ok(work.table === "dos" ? `\nPartition type\n   p   primary (${work.parts.length} primary, 0 extended, ${4 - work.parts.length} free)\n   e   extended (container for logical partitions)\n` : "");
      }
      if (c === "d") {
        if (!work.parts.length) return ok("No partition is defined yet!\n");
        if (work.parts.length === 1) {
          const gone = work.parts.pop()!;
          return ok(`Partition ${gone.n} has been deleted.\n`);
        }
        s.step = "delete";
        return ok();
      }
      if (c === "w") {
        disk.table = work.table;
        disk.guid = work.guid;
        disk.parts = work.parts;
        disk.writes += 1;
        state.session = undefined;
        syncDev(state);
        return ok("The partition table has been altered.\nCalling ioctl() to re-read partition table.\nSyncing disks.\n");
      }
      if (c === "q") {
        state.session = undefined;
        return ok();
      }
      if ("tilvFIOxMGs".includes(c)) return ok(`The '${c}' command is not available in this simulator.\n`);
      return ok(`${c}: unknown command\n`);
    }
    case "ptype": {
      if (input && input !== "p") return ok(input === "e" ? "Extended partitions are not available in this simulator.\n" : `Invalid value ${input}.\n`);
      s.step = "number";
      return ok();
    }
    case "number": {
      const free = Array.from({ length: maxParts(work.table) }, (_, i) => i + 1).filter((n) => !work.parts.some((p) => p.n === n));
      const n = input ? Number(input) : free[0];
      if (!Number.isInteger(n) || n < 1 || n > maxParts(work.table)) return ok(`Value out of range.\n`);
      if (work.parts.some((p) => p.n === n)) return ok(`Partition ${n} is already defined.  Delete it before re-adding it.\n`);
      s.ask = { number: n };
      s.step = "first";
      return ok();
    }
    case "first": {
      const value = input ? Number(input) : first;
      if (!Number.isInteger(value) || value < MIB || value > last || work.parts.some((p) => value >= p.start && value <= p.end)) return ok("Value out of range.\n");
      s.ask = { ...s.ask, first: value };
      s.step = "last";
      return ok();
    }
    case "last": {
      const start = s.ask!.first!;
      let end = last;
      if (input) {
        const m = /^([+-]?)(\d+)([KMGTPkmgtp]?)(?:i?B)?$/.exec(input);
        if (!m) return ok("Value out of range.\n");
        const amount = Number(m[2]);
        const scale = { "": 1, K: 2, M: 2048, G: GIB, T: GIB * 1024, P: GIB * 1048576 }[m[3].toUpperCase() as "" | "K" | "M" | "G" | "T" | "P"];
        end = m[1] === "+" ? start + (m[3] ? amount * scale : amount) - 1 : Number(m[2]);
        // A size such as +20G ends one sector short of a whole multiple, as fdisk does.
      }
      const clash = work.parts.some((p) => start <= p.end && end >= p.start);
      if (end < start || end > last || clash) return ok("Value out of range.\n");
      const part: Part = { n: s.ask!.number!, start, end, kind: "linux", partuuid: work.table === "gpt" ? guid(`${disk.name}:${disk.writes + 1}:${s.ask!.number}`) : "" };
      work.parts.push(part);
      work.parts.sort((a, b) => a.n - b.n);
      s.step = "command";
      s.ask = undefined;
      return ok(`\nCreated a new partition ${part.n} of type '${typeName(work.table, part)}' and of size ${titleSize(end - start + 1)}.\n`);
    }
    case "delete": {
      const n = input ? Number(input) : work.parts[work.parts.length - 1].n;
      const at = work.parts.findIndex((p) => p.n === n);
      if (at < 0) return ok(`Selected partition ${input} does not exist.\n`);
      work.parts.splice(at, 1);
      s.step = "command";
      return ok(`Partition ${n} has been deleted.\n`);
    }
    default:
      return ok();
  }
}

// ---- parted --------------------------------------------------------------------------------

function partedInfo(disk: Disk) {
  return `Model: QEMU ${disk.model} (scsi)\nDisk /dev/${disk.name}: ${si(disk.sectors * SECTOR)}\nSector size (logical/physical): 512B/512B\nPartition Table: ${disk.table === "none" ? "unknown" : disk.table === "dos" ? "msdos" : "gpt"}\nDisk Flags: \n`;
}

function partedPrint(disk: Disk): Result {
  const out = partedInfo(disk);
  if (disk.table === "none") return { out, err: `Error: /dev/${disk.name}: unrecognised disk label\n`, code: 1 };
  if (!disk.parts.length) return ok(out + "\n");
  const rows = disk.parts.map((p) => {
    const flags = p.kind === "efi" ? "boot, esp" : "";
    const fs = p.fstype === "vfat" ? "fat32" : (p.fstype ?? "");
    const base = [String(p.n).padStart(2), si(p.start * SECTOR), si((p.end + 1) * SECTOR), si((p.end - p.start + 1) * SECTOR)];
    return disk.table === "gpt" ? [...base, fs, p.name ?? "", flags] : [...base, "primary", fs, flags];
  });
  const header = disk.table === "gpt" ? ["Number", "Start", "End", "Size", "File system", "Name", "Flags"] : ["Number", "Start", "End", "Size", "Type", "File system", "Flags"];
  const align = header.map(() => "left" as Align);
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  const line = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i])).join("  ").trimEnd();
  void align;
  return ok(out + `\n${line(header)}\n${rows.map(line).join("\n")}\n\n`);
}

/** A parted position such as 1MiB, 100%, 2048s or 20GB, as a sector number. */
function position(text: string, disk: Disk, end: boolean): number | null {
  const m = /^(\d+(?:\.\d+)?)(%|s|B|kB|MB|GB|TB|KiB|MiB|GiB|TiB)?$/.exec(text);
  if (!m) return null;
  const value = Number(m[1]);
  const usable = lastUsable(disk);
  if (m[2] === "%") return value >= 100 ? usable : Math.max(MIB, Math.floor((disk.sectors * value) / 100 / MIB) * MIB);
  const unit = { s: SECTOR, B: 1, kB: 1000, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4 }[(m[2] ?? "MB") as "s"];
  const bytes = m[2] === "s" ? value * SECTOR : value * unit;
  const sector = Math.round(bytes / SECTOR);
  return end ? sector - 1 : sector;
}

type Step = { out: string; err: string; code: number; ask?: boolean };

function partedStep(state: MachineState, disk: Disk, words: string[], confirmed: boolean): Step {
  const [cmd, ...rest] = words;
  const done = (r: Result): Step => ({ out: r.out, err: r.err, code: r.code });
  const busy = disk.parts.find((p) => p.mount);
  if (cmd === "print" || cmd === "p") return done(partedPrint(disk));
  if (cmd === "mklabel" || cmd === "mktable") {
    const kind = rest[0];
    if (!kind) return { out: "", err: "Error: Expecting a disk label type.\n", code: 1 };
    if (kind !== "gpt" && kind !== "msdos") return { out: "", err: `Error: Invalid disk label type: ${kind}.\n`, code: 1 };
    if (busy) return { out: "", err: `Error: Partition /dev/${partName(disk, busy)} is being used.  You must unmount it before you modify it with Parted.\n`, code: 1 };
    if (disk.table !== "none" && !confirmed) return { out: `Warning: The existing disk label on /dev/${disk.name} will be destroyed and all data on this disk will be lost. Do you want to continue?\n`, err: "", code: 0, ask: true };
    disk.table = kind === "gpt" ? "gpt" : "dos";
    disk.parts = [];
    disk.writes += 1;
    disk.guid = kind === "gpt" ? guid(`${disk.name}:${disk.writes}`) : mbrId(`${disk.name}:${disk.writes}`);
    syncDev(state);
    return { out: "", err: "", code: 0 };
  }
  if (cmd === "mkpart") {
    if (disk.table === "none") return { out: "", err: "Error: /dev/" + disk.name + ": unrecognised disk label\n", code: 1 };
    if (rest.length < 2) return { out: "", err: "Error: Expecting a start and an end for the new partition.\n", code: 1 };
    const [endText, startText] = [rest[rest.length - 1], rest[rest.length - 2]];
    const before = rest.slice(0, -2);
    let name = "";
    if (disk.table === "gpt") name = before[0] ?? "";
    else if (before[0] && !["primary", "logical", "extended"].includes(before[0])) return { out: "", err: "Error: Expecting a partition type.\n", code: 1 };
    if (busy) return { out: "", err: `Error: Partition /dev/${partName(disk, busy)} is being used.  You must unmount it before you modify it with Parted.\n`, code: 1 };
    const start = position(startText, disk, false);
    const end = position(endText, disk, true);
    if (start === null || end === null) return { out: "", err: "Error: Invalid number.\n", code: 1 };
    if (end > lastUsable(disk) || start < 34) return { out: "", err: `Error: The location ${endText} is outside of the device /dev/${disk.name}.\n`, code: 1 };
    if (end < start) return { out: "", err: `Error: Can't have the end before the start! (start sector=${start} length=${end - start + 1})\n`, code: 1 };
    if (disk.parts.some((p) => start <= p.end && end >= p.start)) return { out: "", err: "Error: Can't have overlapping partitions.\n", code: 1 };
    const n = Array.from({ length: 128 }, (_, i) => i + 1).find((i) => !disk.parts.some((p) => p.n === i))!;
    disk.parts.push({ n, start, end, kind: "linux", name: name || undefined, partuuid: disk.table === "gpt" ? guid(`${disk.name}:${disk.writes + 1}:${n}`) : "" });
    disk.parts.sort((a, b) => a.n - b.n);
    disk.writes += 1;
    syncDev(state);
    return { out: "Information: You may need to update /etc/fstab.\n\n", err: "", code: 0 };
  }
  if (cmd === "rm") {
    const n = Number(rest[0]);
    if (!rest[0]) return { out: "", err: "Error: Expecting a partition number.\n", code: 1 };
    const part = disk.parts.find((p) => p.n === n);
    if (!part) return { out: "", err: "Error: Partition doesn't exist.\n", code: 1 };
    if (part.mount) return { out: "", err: `Error: Partition /dev/${partName(disk, part)} is being used.  You must unmount it before you modify it with Parted.\n`, code: 1 };
    disk.parts = disk.parts.filter((p) => p !== part);
    disk.writes += 1;
    syncDev(state);
    return { out: "Information: You may need to update /etc/fstab.\n\n", err: "", code: 0 };
  }
  return { out: "", err: `Error: Unknown command: ${cmd}\n`, code: 1 };
}

/** Splits parted's command line words into commands. Only one command may follow the device, as in the lessons. */
function splitCommands(words: string[]): string[][] {
  const verbs = new Set(["print", "p", "mklabel", "mktable", "mkpart", "rm", "quit", "q"]);
  const commands: string[][] = [];
  for (const word of words) {
    if (verbs.has(word) && (!commands.length || !["mklabel", "mktable", "rm"].includes(commands[commands.length - 1][0]) || commands[commands.length - 1].length > 1)) commands.push([word]);
    else if (commands.length) commands[commands.length - 1].push(word);
    else commands.push([word]);
  }
  return commands;
}

function runQueue(state: MachineState, disk: Disk, session: DiskSession | null, queue: string[][], confirmedFirst: boolean): Result {
  let out = "";
  let err = "";
  let code = 0;
  for (let i = 0; i < queue.length; i += 1) {
    const words = queue[i];
    if (words[0] === "quit" || words[0] === "q") {
      state.session = undefined;
      return { out, err, code };
    }
    const step = partedStep(state, disk, words, confirmedFirst && i === 0);
    out += step.out;
    err += step.err;
    code = step.code;
    if (step.ask) {
      state.session = { tool: "parted", disk: disk.name, step: "confirm", queue: queue.slice(i), interactive: session?.interactive ?? false };
      return { out, err, code: 0 };
    }
    if (step.code !== 0) break;
  }
  if (session && session.interactive) state.session = { ...session, step: "command", queue: undefined };
  else if (!(state.session && state.session.step === "confirm")) state.session = undefined;
  return { out, err, code };
}

export function runParted(state: MachineState, args: string[], stdin: string | null): Result {
  const disks = disksOf(state);
  const script = args.some((a) => a === "-s" || a === "--script");
  const list = args.some((a) => a === "-l" || a === "--list");
  const bad = args.find((a) => a.startsWith("-") && !["-s", "--script", "-l", "--list", "-a", "optimal"].includes(a) && !a.startsWith("--align"));
  if (bad) return fail(`parted: invalid option -- '${bad.replace(/^-+/, "")}'\n`, 1);
  const operands = args.filter((a) => !a.startsWith("-") && a !== "optimal");
  if (list) {
    let out = "";
    let err = "";
    for (const disk of disks) {
      if (!isRoot(state)) {
        err += `Error: Permission denied during read on /dev/${disk.name}\n`;
        continue;
      }
      const r = partedPrint(disk);
      out += (out ? "\n\n" : "") + r.out.replace(/\n\n$/, "");
      err += r.err;
    }
    return { out: out ? out + "\n" : "", err, code: 0 };
  }
  if (!operands.length) return fail("Error: No device found\n", 1);
  const [device, ...words] = operands;
  const disk = findDisk(state, device.replace(/^\/dev\//, ""));
  if (!disk) return fail(`Error: Could not stat device ${device} - No such file or directory.\n`, 1);
  if (!isRoot(state)) return fail(`Error: Permission denied during ${words[0] === "print" || words[0] === "p" ? "read" : "write"} on /dev/${disk.name}\n`, 1);
  if (!words.length) {
    state.session = { tool: "parted", disk: disk.name, step: "command", interactive: true };
    return ok(`GNU Parted 3.6\nUsing /dev/${disk.name}\nWelcome to GNU Parted! Type 'help' to view a list of commands.\n`);
  }
  const queue = splitCommands(words);
  const session: DiskSession = { tool: "parted", disk: disk.name, step: "command", interactive: false };
  if (script) return runQueue(state, disk, null, queue, true);
  void stdin;
  return runQueue(state, disk, session, queue, false);
}

function partedLine(state: MachineState, s: DiskSession, raw: string): Result {
  const disk = findDisk(state, s.disk)!;
  const input = raw.trim();
  if (s.step === "confirm") {
    const queue = s.queue ?? [];
    const answer = input.toLowerCase();
    if (answer === "yes" || answer === "y") {
      state.session = undefined;
      return runQueue(state, disk, { ...s, step: "command" }, queue, true);
    }
    if (answer === "no" || answer === "n") {
      state.session = s.interactive ? { ...s, step: "command", queue: undefined } : undefined;
      return fail("Error: Command cancelled.\n", 1);
    }
    return ok();
  }
  if (!input) return ok();
  const words = input.split(/\s+/);
  if (words[0] === "help") return ok("  mklabel,mktable LABEL-TYPE               create a new disklabel (partition table)\n  mkpart [PART-TYPE NAME FS-TYPE] START END  make a partition\n  print                                    display the partition table\n  quit                                     exit program\n  rm NUMBER                                delete partition NUMBER\n");
  return runQueue(state, disk, s, splitCommands(words), false);
}

// ---- terminal lines ------------------------------------------------------------------------

/** Handles one terminal line typed inside an open fdisk or parted session. */
export function sessionLine(state: MachineState, line: string): Result {
  const s = state.session;
  if (!s) return ok();
  return s.tool === "fdisk" ? fdiskLine(state, s, line) : partedLine(state, s, line);
}
