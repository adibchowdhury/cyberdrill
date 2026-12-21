import { umountPartition } from "./mounts";
import { fail, ok } from "./commands";
import type { Result } from "./commands";
import { disksOf } from "./disks";
import { CLOCK, lookup, resolve } from "./fs";
import type { LvmState, MachineState } from "./types";

/**
 * LVM on the simulated server: pvs, vgs, lvs, vgdisplay, lvdisplay, pvcreate, vgextend and lvextend, plus the
 * filesystem tools that go with them (resize2fs, xfs_growfs, umount). The layout is plain data in `state.lvm`.
 * Sizes are counted in 4 MiB physical extents, as LVM does by default. The first MiB of every physical volume holds
 * the label and metadata, so a device offers floor((size - 1 MiB) / 4 MiB) extents.
 */

export const LVM_COMMANDS = ["pvs", "vgs", "lvs", "vgdisplay", "lvdisplay", "pvcreate", "vgextend", "lvextend", "resize2fs", "xfs_growfs", "umount"];

const PE_MIB = 4;
const E2FSPROGS = "resize2fs 1.47.0 (5-Feb-2023)";
const NOT_ROOT = "  WARNING: Running as a non-root user. Functionality may be unavailable.\n  /run/lock/lvm/P_global:aux: open failed: Permission denied\n";

const isRoot = (state: MachineState) => state.user === "root";

// ---- sizes ---------------------------------------------------------------------------------

/** A size as pvs, vgs and lvs print it: "<" marks a value that was rounded up. */
function lvmSize(mib: number, unit: "g" | " GiB" = "g") {
  if (mib === 0) return "0 ";
  const gib = mib / 1024;
  const shown = Number(gib.toFixed(2));
  return `${shown > gib + 1e-9 ? "<" : ""}${shown.toFixed(2)}${unit}`;
}

const mibOf = (extents: number) => extents * PE_MIB;

function totalPe(lvm: LvmState, vg: string) {
  return lvm.pvs.filter((pv) => pv.vg === vg).reduce((sum, pv) => sum + pv.pe, 0);
}
function usedPe(lvm: LvmState, vg: string) {
  return lvm.lvs.filter((lv) => lv.vg === vg).reduce((sum, lv) => sum + lv.extents, 0);
}
const freePe = (lvm: LvmState, vg: string) => totalPe(lvm, vg) - usedPe(lvm, vg);

/** Extents a device offers, or null when the device is not a disk or partition of this server. */
function deviceExtents(state: MachineState, dev: string): { pe: number; partitioned: boolean; mounted: boolean; fstype?: string } | null {
  const name = dev.replace(/^\/dev\//, "");
  for (const disk of disksOf(state)) {
    if (disk.name === name) return { pe: Math.floor((disk.sectors / 2048 - 1) / PE_MIB), partitioned: disk.parts.length > 0, mounted: false };
    for (const part of disk.parts) {
      if (`${disk.name}${part.n}` === name) return { pe: Math.floor(((part.end - part.start + 1) / 2048 - 1) / PE_MIB), partitioned: false, mounted: !!part.mount, fstype: part.fstype };
    }
  }
  return null;
}

// ---- table output --------------------------------------------------------------------------

type Field = { head: string; left?: boolean };

function table(fields: Field[], rows: string[][], headings: boolean) {
  // LVM pads every column to its widest cell, the device name column to at least ten, and sets headings flush left.
  const width = fields.map((f, col) => Math.max(f.head === "PV" ? 10 : 0, headings ? f.head.length : 0, ...rows.map((row) => row[col].length)));
  const lastLeft = !!fields[fields.length - 1].left;
  const line = (row: string[], heading: boolean) => {
    const text = `  ${row.map((cell, col) => (heading || fields[col].left ? cell.padEnd(width[col]) : cell.padStart(width[col]))).join(" ")}`;
    return heading || lastLeft ? text.trimEnd() : text;
  };
  const lines = rows.map((row) => line(row, false));
  if (headings) lines.unshift(line(fields.map((f) => f.head), true));
  return lines.join("\n") + "\n";
}

type Reporter = { fields: Record<string, { head: string; left?: boolean; value: (lvm: LvmState, row: never) => string }>; defaults: string[]; rows: (lvm: LvmState) => unknown[] };

type Pv = LvmState["pvs"][number];
type Lv = LvmState["lvs"][number];
type Vg = LvmState["vgs"][number];

const field = <T,>(head: string, value: (lvm: LvmState, row: T) => string, left = false) => ({ head, left, value: value as (lvm: LvmState, row: never) => string });

const PV_REPORT: Reporter = {
  defaults: ["pv_name", "vg_name", "pv_fmt", "pv_attr", "pv_size", "pv_free"],
  rows: (lvm) => [...lvm.pvs].sort((a, b) => a.dev.localeCompare(b.dev)),
  fields: {
    pv_name: field<Pv>("PV", (_, pv) => pv.dev, true),
    vg_name: field<Pv>("VG", (_, pv) => pv.vg ?? "", true),
    pv_fmt: field<Pv>("Fmt", () => "lvm2", true),
    pv_attr: field<Pv>("Attr", (_, pv) => (pv.vg ? "a--" : "---"), true),
    pv_size: field<Pv>("PSize", (_, pv) => lvmSize(mibOf(pv.pe))),
    pv_free: field<Pv>("PFree", (lvm, pv) => lvmSize(mibOf(pv.vg ? pvFree(lvm, pv) : pv.pe))),
    pv_uuid: field<Pv>("PV UUID", (_, pv) => pv.uuid, true),
  },
};

/** Free extents on one PV. A group's volumes fill its devices in the order they were added. */
function pvFree(lvm: LvmState, pv: Pv) {
  if (!pv.vg) return pv.pe;
  let before = 0;
  for (const other of lvm.pvs.filter((item) => item.vg === pv.vg)) {
    if (other === pv) break;
    before += other.pe;
  }
  const used = usedPe(lvm, pv.vg);
  return pv.pe - Math.min(pv.pe, Math.max(0, used - before));
}

const VG_REPORT: Reporter = {
  defaults: ["vg_name", "pv_count", "lv_count", "snap_count", "vg_attr", "vg_size", "vg_free"],
  rows: (lvm) => [...lvm.vgs].sort((a, b) => a.name.localeCompare(b.name)),
  fields: {
    vg_name: field<Vg>("VG", (_, vg) => vg.name, true),
    pv_count: field<Vg>("#PV", (lvm, vg) => String(lvm.pvs.filter((pv) => pv.vg === vg.name).length)),
    lv_count: field<Vg>("#LV", (lvm, vg) => String(lvm.lvs.filter((lv) => lv.vg === vg.name).length)),
    snap_count: field<Vg>("#SN", () => "0"),
    vg_attr: field<Vg>("Attr", () => "wz--n-", true),
    vg_size: field<Vg>("VSize", (lvm, vg) => lvmSize(mibOf(totalPe(lvm, vg.name)))),
    vg_free: field<Vg>("VFree", (lvm, vg) => lvmSize(mibOf(freePe(lvm, vg.name)))),
    vg_extent_size: field<Vg>("Ext", () => "4.00m"),
    vg_free_count: field<Vg>("#VFree", (lvm, vg) => String(freePe(lvm, vg.name))),
    vg_uuid: field<Vg>("VG UUID", (_, vg) => vg.uuid, true),
  },
};

const LV_REPORT: Reporter = {
  defaults: ["lv_name", "vg_name", "lv_attr", "lv_size"],
  rows: (lvm) => [...lvm.lvs].sort((a, b) => a.vg.localeCompare(b.vg) || a.name.localeCompare(b.name)),
  fields: {
    lv_name: field<Lv>("LV", (_, lv) => lv.name, true),
    vg_name: field<Lv>("VG", (_, lv) => lv.vg, true),
    lv_attr: field<Lv>("Attr", (_, lv) => (lv.mount ? "-wi-ao----" : "-wi-a-----"), true),
    lv_size: field<Lv>("LSize", (_, lv) => lvmSize(mibOf(lv.extents))),
    lv_path: field<Lv>("Path", (_, lv) => `/dev/${lv.vg}/${lv.name}`, true),
    lv_dm_path: field<Lv>("DMPath", (_, lv) => `/dev/mapper/${lv.vg}-${lv.name}`, true),
    lv_uuid: field<Lv>("LV UUID", (_, lv) => lv.uuid, true),
  },
};

function report(state: MachineState, name: "pvs" | "vgs" | "lvs", args: string[]): Result {
  let output: string[] | null = null;
  let headings = true;
  const wanted: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-o" || arg === "--options") output = (args[++i] ?? "").split(",").filter(Boolean);
    else if (arg.startsWith("--options=")) output = arg.slice(10).split(",");
    else if (arg.startsWith("-o") && arg.length > 2) output = arg.slice(2).split(",");
    else if (arg === "--noheadings") headings = false;
    else if (arg.startsWith("-")) return fail(`  Unrecognised option ${arg.startsWith("--") ? `'${arg}'` : `'${arg.slice(1, 2)}'`}.\n  Error during parsing of command line.\n`, 3);
    else wanted.push(arg);
  }
  if (!isRoot(state)) return { out: "", err: NOT_ROOT, code: 5 };
  const lvm = state.lvm;
  const reporter = name === "pvs" ? PV_REPORT : name === "vgs" ? VG_REPORT : LV_REPORT;
  const names = (output ?? reporter.defaults).map((item) => item.replace(/^\+/, "").toLowerCase());
  const unknown = names.find((item) => !reporter.fields[item]);
  if (unknown) return fail(`  Unrecognised field: ${unknown}\n`, 3);
  let rows = lvm ? reporter.rows(lvm) : [];
  let err = "";
  if (wanted.length && lvm) {
    // Names that pick rows: a volume group name (vgs, lvs), a vg/lv pair (lvs) or a device (pvs).
    rows = rows.filter((row) => {
      const r = row as Pv & Vg & Lv;
      return wanted.some((w) => (name === "pvs" ? r.dev === w : name === "vgs" ? r.name === w : `${r.vg}/${r.name}` === w || r.vg === w));
    });
    for (const w of wanted) {
      const found = (lvm.vgs.some((vg) => vg.name === w) && name !== "pvs") || lvm.pvs.some((pv) => pv.dev === w) || lvm.lvs.some((lv) => `${lv.vg}/${lv.name}` === w);
      if (!found) err += name === "pvs" ? `  Failed to find physical volume "${w}".\n` : name === "vgs" ? `  Volume group "${w}" not found\n  Cannot process volume group ${w}\n` : w.includes("/") ? `  Failed to find logical volume "${w}"\n` : `  Volume group "${w}" not found\n  Cannot process volume group ${w}\n`;
    }
  }
  if (!rows.length) return { out: "", err, code: err ? 5 : 0 };
  const fields = names.map((item) => reporter.fields[item]);
  const body = rows.map((row) => fields.map((f) => f.value(lvm!, row as never)));
  return { out: table(fields, body, headings), err, code: err ? 5 : 0 };
}

// ---- display commands ----------------------------------------------------------------------

function findVg(lvm: LvmState | undefined, name: string) {
  return lvm?.vgs.find((vg) => vg.name === name);
}

/** Finds a logical volume from /dev/vg/lv, /dev/mapper/vg-lv or vg/lv. */
function findLv(lvm: LvmState | undefined, arg: string): { lv?: Lv; vg?: string; lvName?: string } {
  if (!lvm) return {};
  let vg = "";
  let name = "";
  const mapper = arg.match(/^\/dev\/mapper\/(.+?)-([^-].*)$/);
  const dev = arg.match(/^\/dev\/([^/]+)\/([^/]+)$/);
  const short = arg.match(/^([^/]+)\/([^/]+)$/);
  if (mapper) [, vg, name] = mapper;
  else if (dev) [, vg, name] = dev;
  else if (short) [, vg, name] = short;
  else return {};
  return { lv: lvm.lvs.find((lv) => lv.vg === vg && lv.name === name), vg, lvName: name };
}

function runVgdisplay(state: MachineState, args: string[]): Result {
  if (!isRoot(state)) return { out: "", err: NOT_ROOT, code: 5 };
  const lvm = state.lvm;
  const names = args.filter((arg) => !arg.startsWith("-"));
  let err = "";
  const list = (lvm?.vgs ?? []).filter((vg) => !names.length || names.includes(vg.name));
  for (const name of names) if (!findVg(lvm, name)) err += `  Volume group "${name}" not found\n  Cannot process volume group ${name}\n`;
  const out = list
    .map((vg) => {
      const total = totalPe(lvm!, vg.name);
      const used = usedPe(lvm!, vg.name);
      const pvCount = lvm!.pvs.filter((pv) => pv.vg === vg.name).length;
      const lvCount = lvm!.lvs.filter((lv) => lv.vg === vg.name).length;
      const open = lvm!.lvs.filter((lv) => lv.vg === vg.name && lv.mount).length;
      const gib = (extents: number) => (extents ? lvmSize(mibOf(extents), " GiB") : "0   ");
      return [
        "  --- Volume group ---",
        `  VG Name               ${vg.name}`,
        "  System ID             ",
        "  Format                lvm2",
        `  Metadata Areas        ${pvCount}`,
        `  Metadata Sequence No  ${2 + pvCount + lvm!.lvs.length}`,
        "  VG Access             read/write",
        "  VG Status             resizable",
        "  MAX LV                0",
        `  Cur LV                ${lvCount}`,
        `  Open LV               ${open}`,
        "  Max PV                0",
        `  Cur PV                ${pvCount}`,
        `  Act PV                ${pvCount}`,
        `  VG Size               ${lvmSize(mibOf(total), " GiB")}`,
        "  PE Size               4.00 MiB",
        `  Total PE              ${total}`,
        `  Alloc PE / Size       ${used} / ${gib(used)}`,
        `  Free  PE / Size       ${total - used} / ${gib(total - used)}`,
        `  VG UUID               ${vg.uuid}`,
        "   ",
      ].join("\n");
    })
    .join("\n");
  return { out: out ? out + "\n" : "", err, code: err ? 5 : 0 };
}

function runLvdisplay(state: MachineState, args: string[]): Result {
  if (!isRoot(state)) return { out: "", err: NOT_ROOT, code: 5 };
  const lvm = state.lvm;
  const names = args.filter((arg) => !arg.startsWith("-"));
  let err = "";
  const picked: Lv[] = [];
  if (!names.length) picked.push(...(lvm?.lvs ?? []));
  for (const name of names) {
    const hit = findLv(lvm, name);
    if (hit.lv) picked.push(hit.lv);
    else err += hit.vg && !findVg(lvm, hit.vg) ? `  Volume group "${hit.vg}" not found\n  Cannot process volume group ${hit.vg}\n` : `  Failed to find logical volume "${hit.vg ? `${hit.vg}/${hit.lvName}` : name}"\n`;
  }
  const out = picked
    .map((lv) => {
      const index = lvm!.lvs.indexOf(lv);
      return [
        "  --- Logical volume ---",
        `  LV Path                /dev/${lv.vg}/${lv.name}`,
        `  LV Name                ${lv.name}`,
        `  VG Name                ${lv.vg}`,
        `  LV UUID                ${lv.uuid}`,
        "  LV Write Access        read/write",
        `  LV Creation host, time ${state.hostname}, ${CLOCK.toISOString().slice(0, 19).replace("T", " ")} +0000`,
        "  LV Status              available",
        `  # open                 ${lv.mount ? 1 : 0}`,
        `  LV Size                ${lvmSize(mibOf(lv.extents), " GiB")}`,
        `  Current LE             ${lv.extents}`,
        "  Segments               " + lv.pvs.length,
        "  Allocation             inherit",
        "  Read ahead sectors     auto",
        "  - currently set to     256",
        `  Block device           252:${index}`,
        "   ",
      ].join("\n");
    })
    .join("\n");
  return { out: out ? out + "\n" : "", err, code: err ? 5 : 0 };
}

// ---- pvcreate and vgextend -----------------------------------------------------------------

let counter = 0;
function newUuid(seed: string) {
  counter += 1;
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let h = 2166136261;
  for (const ch of `${seed}${counter}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const group = (n: number) => Array.from({ length: n }, () => chars[(h = Math.imul(h, 1103515245) + 12345 >>> 0) % chars.length]).join("");
  return `${group(6)}-${group(4)}-${group(4)}-${group(4)}-${group(4)}-${group(4)}-${group(6)}`;
}

/** Prepares a device as a physical volume. Returns an error text, or null when it worked. */
function makePv(state: MachineState, dev: string): { err: string } | { ok: true; pv: Pv } {
  const lvm = (state.lvm ??= { pvs: [], vgs: [], lvs: [] });
  const found = deviceExtents(state, dev);
  if (!found) return { err: `  Device ${dev} not found.\n` };
  const existing = lvm.pvs.find((pv) => pv.dev === dev);
  if (existing?.vg) return { err: `  Can't initialize physical volume "${dev}" of volume group "${existing.vg}" without -ff\n  ${dev}: physical volume not initialized.\n` };
  if (found.partitioned) return { err: `  Cannot use ${dev}: device is partitioned\n` };
  if (found.mounted) return { err: `  Can't open ${dev} exclusively.  Mounted filesystem?\n` };
  if (existing) return { ok: true, pv: existing };
  const pv: Pv = { dev, pe: found.pe, uuid: newUuid(dev) };
  lvm.pvs.push(pv);
  return { ok: true, pv };
}

/** Marks the partition or disk in the disk table so lsblk shows it as an LVM member. */
function labelDisk(state: MachineState, dev: string) {
  const name = dev.replace(/^\/dev\//, "");
  const pv = state.lvm?.pvs.find((item) => item.dev === dev);
  for (const disk of disksOf(state)) {
    for (const part of disk.parts) {
      if (`${disk.name}${part.n}` === name && pv) {
        part.fstype = "LVM2_member";
        part.fsver = "LVM2 001";
        part.uuid = pv.uuid;
      }
    }
  }
}

function runPvcreate(state: MachineState, args: string[]): Result {
  const devices = args.filter((arg) => !arg.startsWith("-"));
  if (!devices.length) return fail("  Please enter a physical volume path.\n  Run `pvcreate --help' for more information.\n", 3);
  if (!isRoot(state)) return { out: "", err: "  pvcreate: Permission denied. Run as root.\n  Cannot use " + devices[0] + ": device is not in devices file\n", code: 5 };
  let out = "";
  let err = "";
  for (const dev of devices) {
    const made = makePv(state, dev);
    if ("err" in made) err += made.err;
    else {
      labelDisk(state, dev);
      out += `  Physical volume "${dev}" successfully created.\n`;
    }
  }
  return { out, err, code: err ? 5 : 0 };
}

function runVgextend(state: MachineState, args: string[]): Result {
  const operands = args.filter((arg) => !arg.startsWith("-"));
  if (!operands.length) return fail("  Please enter volume group name and physical volume paths.\n  Run `vgextend --help' for more information.\n", 3);
  if (operands.length < 2) return fail("  Please enter physical volume path.\n  Run `vgextend --help' for more information.\n", 3);
  if (!isRoot(state)) return { out: "", err: NOT_ROOT, code: 5 };
  const [name, ...devices] = operands;
  const lvm = state.lvm;
  if (!findVg(lvm, name)) return fail(`  Volume group "${name}" not found\n  Cannot process volume group ${name}\n`, 5);
  let out = "";
  for (const dev of devices) {
    const pv = lvm!.pvs.find((item) => item.dev === dev);
    if (pv?.vg === name) return { out, err: `  Physical volume '${dev}' is already in volume group '${name}'\n  Unable to add physical volume '${dev}' to volume group '${name}'\n`, code: 5 };
    if (pv?.vg) return { out, err: `  Physical volume '${dev}' is already in volume group '${pv.vg}'\n  Unable to add physical volume '${dev}' to volume group '${name}'\n`, code: 5 };
    // vgextend prepares a device that is not a physical volume yet, with the pvcreate defaults.
    if (!pv) {
      const made = makePv(state, dev);
      if ("err" in made) return { out, err: made.err, code: 5 };
      labelDisk(state, dev);
      out += `  Physical volume "${dev}" successfully created.\n`;
    }
    lvm!.pvs.find((item) => item.dev === dev)!.vg = name;
    out += `  Volume group "${name}" successfully extended\n`;
  }
  return ok(out);
}

// ---- lvextend and the filesystem tools -----------------------------------------------------

const mountDev = (lv: Lv) => `/dev/mapper/${lv.vg}-${lv.name}`;

/** Parses 20G, 20480M, +1.5T. Returns MiB. */
function parseSizeMib(text: string): number | null {
  const m = text.match(/^(\d+(?:\.\d+)?)([kKmMgGtT]?)(?:i?[bB])?$/);
  if (!m) return null;
  const unit = (m[2] || "m").toLowerCase();
  const factor = unit === "k" ? 1 / 1024 : unit === "m" ? 1 : unit === "g" ? 1024 : 1024 * 1024;
  return Number(m[1]) * factor;
}

function growExt4(state: MachineState, lv: Lv, shownAs: string): string {
  const targetMib = mibOf(lv.extents);
  const blocks = (mib: number) => mib * 256;
  const descBlocks = (mib: number) => Math.ceil(Math.ceil(blocks(mib) / 32768) / 64);
  const text = [
    E2FSPROGS,
    `Filesystem at ${shownAs} is mounted on ${lv.mount}; on-line resizing required`,
    `old_desc_blocks = ${descBlocks(lv.fsMiB)}, new_desc_blocks = ${descBlocks(targetMib)}`,
    `The filesystem on ${shownAs} is now ${blocks(targetMib)} (4k) blocks long.`,
    "",
    "",
  ].join("\n");
  lv.fsMiB = targetMib;
  void state;
  return text;
}

function runLvextend(state: MachineState, args: string[]): Result {
  let sizeText: string | null = null;
  let extentText: string | null = null;
  let resizefs = false;
  const operands: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-L" || arg === "--size") sizeText = args[++i] ?? "";
    else if (arg.startsWith("--size=")) sizeText = arg.slice(7);
    else if (arg.startsWith("-L") && arg.length > 2) sizeText = arg.slice(2);
    else if (arg === "-l" || arg === "--extents") extentText = args[++i] ?? "";
    else if (arg.startsWith("--extents=")) extentText = arg.slice(10);
    else if (arg.startsWith("-l") && arg.length > 2) extentText = arg.slice(2);
    else if (arg === "-r" || arg === "--resizefs") resizefs = true;
    else if (arg === "-rL" || arg === "-Lr") resizefs = true;
    else if (arg.startsWith("-")) return fail(`  Unrecognised option '${arg}'.\n`, 3);
    else operands.push(arg);
  }
  if (sizeText === null && extentText === null) return fail("  Please specify either size or extents.\n  Run `lvextend --help' for more information.\n", 3);
  if (sizeText !== null && extentText !== null) return fail("  Option -l is not allowed with option -L.\n  Run `lvextend --help' for more information.\n", 3);
  if (!operands.length) return fail("  Please provide logical volume path.\n  Run `lvextend --help' for more information.\n", 3);
  if (!isRoot(state)) return { out: "", err: NOT_ROOT, code: 5 };
  const lvm = state.lvm;
  const hit = findLv(lvm, operands[0]);
  if (!hit.lv) {
    if (hit.vg && !findVg(lvm, hit.vg)) return fail(`  Volume group "${hit.vg}" not found\n  Cannot process volume group ${hit.vg}\n`, 5);
    return fail(`  Failed to find logical volume "${hit.vg ? `${hit.vg}/${hit.lvName}` : operands[0]}"\n`, 5);
  }
  const lv = hit.lv;
  const free = freePe(lvm!, lv.vg);
  const text = (sizeText ?? extentText)!;
  const relative = text.startsWith("+");
  const body = relative ? text.slice(1) : text;
  let wanted: number | null = null;
  if (sizeText !== null) {
    const mib = parseSizeMib(body);
    if (mib === null || mib <= 0 && body !== "0") return fail(`  Invalid argument for --size: ${text}\n  Error during parsing of command line.\n`, 3);
    const extents = Math.ceil(mib / PE_MIB - 1e-9);
    wanted = relative ? lv.extents + extents : extents;
  } else {
    const pct = body.match(/^(\d+(?:\.\d+)?)%(FREE|VG|PVS)$/i);
    if (pct) {
      const base = pct[2].toUpperCase() === "FREE" ? free : totalPe(lvm!, lv.vg);
      const n = Math.floor((Number(pct[1]) / 100) * base + 1e-9);
      wanted = pct[2].toUpperCase() === "FREE" ? lv.extents + n : relative ? lv.extents + n : n;
    } else if (/^\d+$/.test(body)) wanted = relative ? lv.extents + Number(body) : Number(body);
    else return fail(`  Invalid argument for --extents: ${text}\n  Error during parsing of command line.\n`, 3);
  }
  if (wanted! < lv.extents) return fail(`  New size given (${wanted} extents) not larger than existing size (${lv.extents} extents)\n`, 5);
  if (wanted === lv.extents) {
    const note = `  Size of logical volume ${lv.vg}/${lv.name} unchanged from ${lvmSize(mibOf(lv.extents), " GiB")} (${lv.extents} extents).\n`;
    return ok(note + `  Logical volume ${lv.vg}/${lv.name} successfully resized.\n`);
  }
  const need = wanted! - lv.extents;
  if (need > free) return fail(`  Insufficient free space: ${need} extents needed, but only ${free} available\n`, 5);
  // The new extents come from the devices that still have free space.
  const before = lv.extents;
  let left = need;
  for (const pv of lvm!.pvs.filter((item) => item.vg === lv.vg)) {
    const room = pvFree(lvm!, pv);
    if (room > 0 && left > 0) {
      if (!lv.pvs.includes(pv.dev)) lv.pvs.push(pv.dev);
      left -= Math.min(room, left);
    }
  }
  lv.extents = wanted!;
  let out = `  Size of logical volume ${lv.vg}/${lv.name} changed from ${lvmSize(mibOf(before), " GiB")} (${before} extents) to ${lvmSize(mibOf(lv.extents), " GiB")} (${lv.extents} extents).\n`;
  if (resizefs) out += growExt4(state, lv, mountDev(lv));
  out += `  Logical volume ${lv.vg}/${lv.name} successfully resized.\n`;
  return ok(out);
}

/** The logical volume a resize2fs argument names, as a device path (not a mount point). */
function lvOfDevice(state: MachineState, arg: string) {
  return findLv(state.lvm, arg).lv;
}

function runResize2fs(state: MachineState, args: string[]): Result {
  const operands = args.filter((arg) => !arg.startsWith("-"));
  if (!operands.length) return fail("Usage: resize2fs [-d debug_flags] [-f] [-F] [-M] [-P] [-p] device [-b|-s|new_size] [-S RAID-stride] [-z undo_file]\n\n", 1);
  const arg = operands[0];
  const header = E2FSPROGS + "\n";
  const lv = lvOfDevice(state, arg);
  const path = resolve(state, arg);
  const node = lookup(state, path)?.node;
  if (!lv) {
    if (!node) return { out: header, err: `resize2fs: No such file or directory while trying to open ${arg}\nCouldn't find valid filesystem superblock.\n`, code: 1 };
    if (node.type === "dir") return { out: header, err: `resize2fs: Is a directory while trying to open ${arg}\nCouldn't find valid filesystem superblock.\n`, code: 1 };
    if (!isRoot(state)) return { out: header, err: `resize2fs: Permission denied while trying to open ${arg}\nCouldn't find valid filesystem superblock.\n`, code: 1 };
    return { out: header, err: `resize2fs: Bad magic number in super-block while trying to open ${arg}\nCouldn't find valid filesystem superblock.\n`, code: 1 };
  }
  if (!isRoot(state)) return { out: header, err: `resize2fs: Permission denied while trying to open ${arg}\nCouldn't find valid filesystem superblock.\n`, code: 1 };
  const target = mibOf(lv.extents);
  if (target === lv.fsMiB) return { out: `${header}The filesystem is already ${target * 256} (4k) blocks long.  Nothing to do!\n\n`, err: "", code: 0 };
  return { out: growExt4(state, lv, arg), err: "", code: 0 };
}

function runXfsGrowfs(state: MachineState, args: string[]): Result {
  const operands = args.filter((arg) => !arg.startsWith("-"));
  if (!operands.length) return fail("Usage: xfs_growfs [options] mountpoint\n\n\tOptions:\n\t-d          grow data/metadata section\n\t-l          grow log section\n\t-r          grow realtime section\n\t-n          don't change anything, just show geometry\n\t-i          convert log from external to internal format\n\t-t          alternate location for mount table (/etc/mtab)\n\t-V          output version information and exit\n", 1);
  return fail(`xfs_growfs: ${operands[0]} is not a mounted XFS filesystem\n`, 1);
}

function runUmount(state: MachineState, args: string[]): Result {
  const operands = args.filter((arg) => !arg.startsWith("-"));
  if (!operands.length) return fail("Usage:\n umount [-hV]\n umount -a [options]\n umount [options] <source> | <directory>\n\nFor more details see umount(8).\n", 1);
  const arg = operands[0];
  const partition = umountPartition(state, arg);
  if (partition) return partition;
  const lvm = state.lvm;
  const lv = lvm?.lvs.find((item) => item.mount === arg.replace(/\/$/, "") || mountDev(item) === arg || `/dev/${item.vg}/${item.name}` === arg);
  if (!lv) return fail(`umount: ${arg}: not mounted.\n`, 32);
  if (!isRoot(state)) return fail(`umount: ${lv.mount}: must be superuser to unmount.\n`, 1);
  // The finance database keeps the volume open, so it can never be taken offline from here.
  return fail(`umount: ${lv.mount}: target is busy.\n`, 32);
}

/** Runs one LVM command, or returns null when `name` is not one of them. */
export function runLvmCommand(state: MachineState, name: string, args: string[]): Result | null {
  switch (name) {
    case "pvs":
    case "vgs":
    case "lvs":
      return report(state, name, args);
    case "vgdisplay":
      return runVgdisplay(state, args);
    case "lvdisplay":
      return runLvdisplay(state, args);
    case "pvcreate":
      return runPvcreate(state, args);
    case "vgextend":
      return runVgextend(state, args);
    case "lvextend":
      return runLvextend(state, args);
    case "resize2fs":
      return runResize2fs(state, args);
    case "xfs_growfs":
      return runXfsGrowfs(state, args);
    case "umount":
      return runUmount(state, args);
    default:
      return null;
  }
}

/** Mounted LVM filesystems as df lists them. Sizes in 1K blocks; ext4 keeps about 3 percent for its own structures. */
export function lvmMounts(state: MachineState) {
  return (state.lvm?.lvs ?? [])
    .filter((lv) => lv.mount)
    .map((lv) => ({ device: mountDev(lv), kb: Math.floor(lv.fsMiB * 1024 * 0.97), used: lv.usedMiB * 1024, mount: lv.mount }));
}

/** Block device files for the logical volumes: /dev/<vg>/<lv>, /dev/mapper/<vg>-<lv> and /dev/dm-N. */
export function syncLvmNodes(state: MachineState) {
  const now = CLOCK.toISOString();
  const dir = (path: string) => (state.nodes[path] ??= { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now });
  dir("/dev/mapper");
  state.nodes["/dev/mapper/control"] = { type: "file", owner: "root", group: "root", mode: 0o600, mtime: now, content: "", dev: "10:236" };
  (state.lvm?.lvs ?? []).forEach((lv, index) => {
    dir(`/dev/${lv.vg}`);
    state.nodes[`/dev/dm-${index}`] = { type: "file", owner: "root", group: "disk", mode: 0o660, mtime: now, content: "", dev: `252:${index}` };
    state.nodes[`/dev/mapper/${lv.vg}-${lv.name}`] = { type: "link", owner: "root", group: "root", mode: 0o777, mtime: now, target: `../dm-${index}` };
    state.nodes[`/dev/${lv.vg}/${lv.name}`] = { type: "link", owner: "root", group: "root", mode: 0o777, mtime: now, target: `../dm-${index}` };
  });
}
