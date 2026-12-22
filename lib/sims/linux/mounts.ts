import { fail, ok, parse } from "./commands";
import type { Result } from "./commands";
import { disksOf, partName } from "./disks";
import { CLOCK, lookup, resolve } from "./fs";
import { rebootHardware } from "./hardware";
import { rebootNet } from "./net";
import { rebootFw } from "./fw";
import type { Disk, FsNode, MachineState, Part } from "./types";

/**
 * Filesystems and mounting: mkfs.ext4, mkfs.xfs, mount, umount, findmnt, e2fsck, fsck, tune2fs, fuser and reboot.
 * A filesystem lives on a partition of `state.disks`. Mounting puts the filesystem's own top directory (and what it
 * holds) at the mount point and hides what was there; unmounting puts it back, so both survive. Rebooting unmounts
 * everything except the system partitions and then mounts what /etc/fstab asks for, the way a boot does.
 */

export const MOUNT_COMMANDS = ["mkfs", "mkfs.ext4", "mke2fs", "mkfs.xfs", "mount", "umount", "findmnt", "e2fsck", "fsck", "fsck.ext4", "tune2fs", "fuser", "reboot"];

const E2FSPROGS = "mke2fs 1.47.0 (5-Feb-2023)";
const SYSTEM = new Set(["/", "/boot", "/boot/efi"]);
const isRoot = (state: MachineState) => state.user === "root";

const hash = (seed: string, length: number) => {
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
const uuidOf = (seed: string) => {
  const h = hash(seed, 32);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

type Found = { disk: Disk; part: Part };

/** Every partition with a name such as sdc1. */
function allParts(state: MachineState): Found[] {
  return disksOf(state).flatMap((disk) => disk.parts.map((part) => ({ disk, part })));
}

const byDevice = (state: MachineState, dev: string) => allParts(state).find(({ disk, part }) => `/dev/${partName(disk, part)}` === dev);

/** The partition a source such as /dev/sdc1, UUID=..., LABEL=... or PARTUUID=... names. */
function bySource(state: MachineState, source: string): Found | undefined {
  const equals = source.indexOf("=");
  if (equals > 0 && !source.startsWith("/")) {
    const key = source.slice(0, equals).toUpperCase();
    const value = source.slice(equals + 1).replace(/^"|"$/g, "");
    return allParts(state).find(({ part }) => {
      if (key === "UUID") return part.uuid?.toLowerCase() === value.toLowerCase();
      if (key === "LABEL") return part.label === value;
      if (key === "PARTUUID") return part.partuuid.toLowerCase() === value.toLowerCase();
      return false;
    });
  }
  return byDevice(state, source);
}

const mountedAt = (state: MachineState, target: string) => allParts(state).find(({ part }) => part.mount === target);
const sectors = (part: Part) => part.end - part.start + 1;
const blocksOf = (part: Part) => Math.floor((sectors(part) * 512) / 4096);
const inodesOf = (part: Part) => Math.floor(blocksOf(part) / 4 / 16) * 16;

// ---- /etc/fstab ----------------------------------------------------------------------------

export type FstabEntry = { source: string; target: string; type: string; options: string; dump: string; pass: string; line: number };

export function parseFstab(state: MachineState): { entries: FstabEntry[]; errors: number[] } {
  const text = lookup(state, "/etc/fstab")?.node;
  const entries: FstabEntry[] = [];
  const errors: number[] = [];
  if (!text || text.type !== "file") return { entries, errors };
  text.content.split("\n").forEach((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const fields = line.split(/\s+/);
    if (fields.length < 4 || fields.length > 6) {
      errors.push(index + 1);
      return;
    }
    entries.push({ source: fields[0], target: fields[1], type: fields[2], options: fields[3], dump: fields[4] ?? "0", pass: fields[5] ?? "0", line: index + 1 });
  });
  return { entries, errors };
}

/** The options as the kernel reports them: defaults and userspace-only words drop out. */
function effective(options: string) {
  const words = options.split(",").filter(Boolean);
  const has = (word: string) => words.includes(word);
  const out = [has("ro") ? "ro" : "rw"];
  for (const word of ["nosuid", "nodev", "noexec", "sync"]) if (has(word)) out.push(word);
  out.push(has("noatime") ? "noatime" : "relatime");
  return out.join(",");
}

// ---- moving a filesystem in and out of the tree --------------------------------------------

const now = () => CLOCK.toISOString();

function take(state: MachineState, prefix: string) {
  const taken: Record<string, FsNode> = {};
  for (const path of Object.keys(state.nodes)) {
    if (path.startsWith(`${prefix}/`)) {
      taken[path] = state.nodes[path];
      delete state.nodes[path];
    }
  }
  return taken;
}

function mountPart(state: MachineState, part: Part, target: string, options: string) {
  part.under = state.nodes[target];
  part.hidden = take(state, target);
  state.nodes[target] = part.top ?? { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now() };
  if (part.files) Object.assign(state.nodes, part.files);
  else state.nodes[`${target}/lost+found`] = { type: "dir", owner: "root", group: "root", mode: 0o700, mtime: now() };
  part.files = undefined;
  part.top = undefined;
  part.mount = target;
  part.opts = effective(options);
  if (part.idle) {
    part.avail = part.idle.avail;
    part.usePct = part.idle.usePct;
    part.idle = undefined;
  } else if (!part.avail) {
    part.avail = `${Math.floor((sectors(part) * 512 * 0.94) / 2 ** 30)}G`;
    part.usePct = "1%";
  }
}

function unmountPart(state: MachineState, part: Part) {
  const target = part.mount;
  if (!target) return;
  part.files = take(state, target);
  part.top = state.nodes[target];
  if (part.under) state.nodes[target] = part.under;
  else state.nodes[target] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now() };
  if (part.hidden) Object.assign(state.nodes, part.hidden);
  part.under = undefined;
  part.hidden = undefined;
  part.idle = { avail: part.avail, usePct: part.usePct };
  part.avail = undefined;
  part.usePct = undefined;
  part.mount = undefined;
  part.opts = undefined;
}

const inside = (cwd: string, target: string) => cwd === target || cwd.startsWith(`${target}/`);

// ---- mkfs ----------------------------------------------------------------------------------

const BACKUPS = [32768, 98304, 163840, 229376, 294912, 819200, 884736, 1605632, 2654208, 4096000, 7962624, 11239424, 20480000, 23887872];

function formatPart(part: Part, type: "ext4" | "xfs", label: string | undefined, state: MachineState, disk: Disk) {
  part.fsGen = (part.fsGen ?? 0) + 1;
  part.fstype = type;
  part.fsver = type === "xfs" ? "5" : "1.0";
  part.label = label;
  part.uuid = uuidOf(`${disk.guid}:${part.partuuid}:${part.fsGen}`);
  part.files = undefined;
  part.top = undefined;
  part.idle = undefined;
  part.avail = undefined;
  part.usePct = undefined;
  void state;
}

function runMkfs(state: MachineState, tool: "ext4" | "xfs", args: string[]): Result {
  const label = (() => {
    const at = args.indexOf("-L");
    return at >= 0 ? args[at + 1] : undefined;
  })();
  const force = args.includes("-F") || args.includes("-f");
  const skip = new Set<number>();
  args.forEach((arg, index) => {
    if (["-L", "-t", "-m", "-b", "-i", "-N", "-O", "-E", "-U", "-d", "-l", "-s"].includes(arg)) skip.add(index + 1);
  });
  const operands = args.filter((arg, index) => !arg.startsWith("-") && !skip.has(index));
  const name = tool === "ext4" ? "mkfs.ext4" : "mkfs.xfs";
  const header = tool === "ext4" ? `${E2FSPROGS}\n` : "";
  if (!operands.length) {
    return tool === "ext4"
      ? fail("Usage: mkfs.ext4 [-c|-l filename] [-b block-size] [-C cluster-size]\n\t[-i bytes-per-inode] [-I inode-size] [-J journal-options]\n\t[-L volume-label] [-m reserved-blocks-percentage] [-N number-of-inodes]\n\t[-O feature[,...]] [-t fs-type] [-T usage-type] [-U UUID] device [blocks-count]\n")
      : fail("Usage: mkfs.xfs\n/* blocksize */\t\t[-b size=num]\n/* metadata */\t\t[-m crc=0|1,finobt=0|1,uuid=xxx]\n/* data subvol */\t[-d agcount=n,agsize=n,size=num]\n/* inode size */\t[-i size=num,maxpct=n]\n/* force overwrite */\t[-f]\n/* label */\t\t[-L label]\n/* no discard */\t[-K]\n<devicename>\n");
  }
  const dev = operands[0];
  const found = byDevice(state, dev);
  if (!found) {
    const disk = disksOf(state).find((d) => `/dev/${d.name}` === dev);
    if (disk) {
      if (!isRoot(state)) return { out: header, err: `${name}: Permission denied while trying to determine filesystem size\n`, code: 1 };
      if (disk.table !== "none") {
        return { out: header, err: `${dev} contains a ${disk.table} partition table (type ${disk.table === "gpt" ? "gpt" : "dos"}).\nProceed anyway? (y,N) \n`, code: 1 };
      }
      return { out: header, err: `${name}: this simulation formats partitions, not blank whole disks. Create a partition first.\n`, code: 1 };
    }
    return tool === "ext4" ? { out: header, err: `The file ${dev} does not exist and no size was specified.\n`, code: 1 } : { out: "", err: `${name}: cannot open ${dev}: No such file or directory\n`, code: 1 };
  }
  const { disk, part } = found;
  if (!isRoot(state)) return { out: header, err: tool === "ext4" ? `${name}: Permission denied while trying to determine filesystem size\n` : `${name}: cannot open ${dev}: Permission denied\n`, code: 1 };
  if (part.mount) return { out: header, err: tool === "ext4" ? `${dev} is mounted; will not make a filesystem here!\n` : `${name}: ${dev} contains a mounted filesystem\n`, code: 1 };
  if (part.fstype && !force) {
    if (tool === "xfs") return { out: "", err: `${name}: ${dev} appears to contain an existing filesystem (${part.fstype}).\n${name}: Use the -f option to force overwrite.\n`, code: 1 };
    return { out: header, err: `${dev} contains a ${part.fstype} file system${part.label ? ` labelled '${part.label}'` : ""}\nProceed anyway? (y,N) \n`, code: 1 };
  }
  formatPart(part, tool, label, state, disk);
  const blocks = blocksOf(part);
  if (tool === "xfs") {
    const agsize = Math.floor(blocks / 4);
    return ok(
      `meta-data=${dev.padEnd(22)} isize=512    agcount=4, agsize=${agsize} blks\n` +
        `         =                       sectsz=512   attr=2, projid32bit=1\n` +
        `         =                       crc=1        finobt=1, sparse=1, rmapbt=0\n` +
        `         =                       reflink=1    bigtime=1 inobtcount=1 nrext64=0\n` +
        `data     =                       bsize=4096   blocks=${blocks}, imaxpct=25\n` +
        `         =                       sunit=0      swidth=0 blks\n` +
        `naming   =version 2              bsize=4096   ascii-ci=0, ftype=1\n` +
        `log      =internal log           bsize=4096   blocks=16384, version=2\n` +
        `         =                       sectsz=512   sunit=0 blks, lazy-count=1\n` +
        `realtime =none                   extsz=4096   blocks=0, rtextents=0\n`,
    );
  }
  const backups = BACKUPS.filter((b) => b < blocks);
  const wrapped: string[] = [];
  for (let i = 0; i < backups.length; i += 9) wrapped.push(`\t${backups.slice(i, i + 9).join(", ")}`);
  return ok(
    `${E2FSPROGS}\nCreating filesystem with ${blocks} 4k blocks and ${inodesOf(part)} inodes\nFilesystem UUID: ${part.uuid}\nSuperblock backups stored on blocks: \n${wrapped.join(", \n")}\n\n` +
      `Allocating group tables: done                            \nWriting inode tables: done                            \nCreating journal (65536 blocks): done\nWriting superblocks and filesystem accounting information: done   \n\n`,
  );
}

function runMkfsFront(state: MachineState, args: string[]): Result {
  const at = args.indexOf("-t");
  const type = at >= 0 ? args[at + 1] : "ext2";
  const rest = args.filter((_, index) => index !== at && index !== at + 1);
  if (type === "ext4") return runMkfs(state, "ext4", rest);
  if (type === "xfs") return runMkfs(state, "xfs", rest);
  return fail(`mkfs: this simulation creates ext4 and xfs filesystems (mkfs -t ext4 or mkfs -t xfs).\n`, 1);
}

// ---- mount and umount ----------------------------------------------------------------------

const CANT_MOUNT = (target: string, dev: string) => `mount: ${target}: wrong fs type, bad option, bad superblock on ${dev}, missing codepage or helper program, or other error.\n       dmesg(1) may have more information after failed mount system call.\n`;

/** Mounts one partition, or says why not. `type` is the filesystem type the caller asked for, if any. */
function attach(state: MachineState, found: Found, target: string, type: string | undefined, options: string): { err: string; code: number } | null {
  const { disk, part } = found;
  const dev = `/dev/${partName(disk, part)}`;
  const node = lookup(state, target)?.node;
  if (!node || node.type !== "dir") return { err: `mount: ${target}: mount point does not exist.\n`, code: 32 };
  if (!part.fstype || (type && type !== "auto" && type !== part.fstype)) return { err: CANT_MOUNT(target, dev), code: 32 };
  if (part.mount === target) return { err: `mount: ${target}: ${dev} already mounted on ${target}.\n`, code: 32 };
  if (part.mount) return { err: `mount: ${target}: ${dev} already mounted on ${part.mount}.\n`, code: 32 };
  const other = mountedAt(state, target);
  if (other) void other; // a second filesystem on the same directory stacks in real life; the simulation refuses it plainly
  if (other) return { err: `mount: ${target}: ${partName(other.disk, other.part)} is already mounted there; unmount it first.\n`, code: 32 };
  mountPart(state, part, target, options);
  return null;
}

function runMount(state: MachineState, args: string[]): Result {
  const { flags, values, operands } = parse(args, "tolLU");
  if (!args.length) return ok(mountListing(state));
  if (flags.has("V") || flags.has("version")) return ok("mount from util-linux 2.39.3 (libmount 2.39.3: selinux, smack, btrfs, verity, namespaces, assert, debug)\n");
  const options = values.o ?? "defaults";
  if (flags.has("a")) {
    if (!isRoot(state)) return fail("mount: only root can do that\n", 1);
    const { entries, errors } = parseFstab(state);
    let err = "";
    const targets: string[] = [];
    let mounted = 0;
    let failed = 0;
    for (const line of errors) {
      err += `mount: /etc/fstab: parse error at line ${line} -- ignored\n`;
    }
    for (const entry of entries) {
      if (entry.options.split(",").includes("noauto") || entry.type === "swap" || SYSTEM.has(entry.target) || entry.target === "none") continue;
      const found = bySource(state, entry.source);
      if (!found) {
        err += entry.source.includes("=") ? `mount: ${entry.target}: can't find ${entry.source}.\n` : `mount: ${entry.target}: special device ${entry.source} does not exist.\n`;
        failed += 1;
        continue;
      }
      if (found.part.mount === entry.target) {
        targets.push(entry.target);
        continue;
      }
      const problem = attach(state, found, entry.target, entry.type, entry.options);
      if (problem) {
        err += problem.err;
        failed += 1;
      } else {
        mounted += 1;
        targets.push(entry.target);
      }
    }
    (state.mountRuns ??= []).push({ at: (state.boots ?? []).length, ok: failed === 0 && errors.length === 0, targets });
    return { out: "", err, code: failed ? (mounted ? 64 : 32) : 0 };
  }
  if (flags.has("t") && values.t === undefined) return fail("mount: option requires an argument -- 't'\n", 1);
  // Remounting changes the options of a mount that exists.
  if (options.split(",").includes("remount") && operands.length) {
    const where = resolve(state, operands[operands.length - 1]);
    if (!isRoot(state)) return fail(`mount: ${where}: must be superuser to use mount.\n`, 1);
    const current = mountedAt(state, where);
    if (!current) return fail(`mount: ${where}: not mounted or bad option.\n`, 32);
    const kept = (current.part.opts ?? "rw").split(",").filter((w) => w !== "rw" && w !== "ro" && w !== "relatime" && w !== "noatime");
    const asked = options.split(",").filter((w) => w !== "remount");
    const atime = (current.part.opts ?? "").includes("noatime") ? "noatime" : "relatime";
    current.part.opts = effective([...kept, ...asked, atime].join(","));
    return ok();
  }
  let source: string | undefined;
  let target: string | undefined;
  if (values.L) source = `LABEL=${values.L}`;
  if (values.U) source = `UUID=${values.U}`;
  if (operands.length === 2) [source, target] = operands;
  else if (operands.length === 1 && (values.L || values.U)) target = operands[0];
  else if (operands.length === 1) {
    const one = operands[0];
    if (!isRoot(state)) return fail(`mount: ${one}: must be superuser to use mount.\n`, 1);
    const path = one.startsWith("/dev/") || one.includes("=") ? one : resolve(state, one);
    const entry = parseFstab(state).entries.find((item) => item.target === path || item.source === path);
    if (!entry) return fail(`mount: ${one}: can't find in /etc/fstab.\n`, 32);
    const found = bySource(state, entry.source);
    if (!found) return fail(entry.source.includes("=") ? `mount: ${entry.target}: can't find ${entry.source}.\n` : `mount: ${entry.target}: special device ${entry.source} does not exist.\n`, 32);
    const problem = attach(state, found, entry.target, entry.type, entry.options);
    return problem ? fail(problem.err, problem.code) : ok();
  }
  if (!source || !target) return fail("mount: bad usage\nTry 'mount --help' for more information.\n", 64);
  const where = resolve(state, target);
  if (!isRoot(state)) return fail(`mount: ${where}: must be superuser to use mount.\n`, 1);
  const found = bySource(state, source);
  if (!found) {
    return fail(source.includes("=") && !source.startsWith("/") ? `mount: ${where}: can't find ${source}.\n` : `mount: ${where}: special device ${source} does not exist.\n`, 32);
  }
  const problem = attach(state, found, where, values.t, options);
  return problem ? fail(problem.err, problem.code) : ok();
}

/** The filesystems mounted now, as mount lists them. */
function mountRows(state: MachineState) {
  const rows: { source: string; target: string; type: string; options: string }[] = [
    { source: "proc", target: "/proc", type: "proc", options: "rw,nosuid,nodev,noexec,relatime" },
    { source: "sysfs", target: "/sys", type: "sysfs", options: "rw,nosuid,nodev,noexec,relatime" },
    { source: "tmpfs", target: "/run", type: "tmpfs", options: "rw,nosuid,nodev,noexec,relatime,size=405216k,mode=755" },
    { source: "tmpfs", target: "/dev/shm", type: "tmpfs", options: "rw,nosuid,nodev" },
  ];
  for (const { disk, part } of allParts(state)) {
    if (!part.mount) continue;
    rows.push({ source: `/dev/${partName(disk, part)}`, target: part.mount, type: part.fstype ?? "auto", options: part.opts ?? (part.fstype === "vfat" ? "rw,relatime,fmask=0077,dmask=0077,codepage=437,iocharset=iso8859-1,shortname=mixed,errors=remount-ro" : "rw,relatime") });
  }
  return rows;
}

function mountListing(state: MachineState) {
  return mountRows(state)
    .map((row) => `${row.source} on ${row.target} type ${row.type} (${row.options})\n`)
    .join("");
}

function runUmount(state: MachineState, args: string[]): Result | null {
  const { operands } = parse(args);
  if (!operands.length) return null;
  const arg = operands[0];
  const path = arg.startsWith("/dev/") ? arg : resolve(state, arg);
  const found = arg.startsWith("/dev/") ? byDevice(state, arg) : mountedAt(state, path);
  // Not a partition mount: the logical volumes are handled elsewhere.
  if (!found) return null;
  if (!found.part.mount) return fail(`umount: ${arg}: not mounted.\n`, 32);
  const target = found.part.mount;
  if (!isRoot(state)) return fail(`umount: ${target}: must be superuser to unmount.\n`, 1);
  if (SYSTEM.has(target) || inside(state.cwd, target)) return fail(`umount: ${target}: target is busy.\n`, 32);
  unmountPart(state, found.part);
  return ok();
}

// ---- findmnt -------------------------------------------------------------------------------

function runFindmnt(state: MachineState, args: string[]): Result {
  const { flags, values, operands } = parse(args, "osT");
  if (flags.has("verify")) {
    const { entries, errors } = parseFstab(state);
    let out = "";
    let bad = 0;
    for (const line of errors) {
      out += `\n   [E] parse error at line ${line}\n`;
      bad += 1;
    }
    for (const entry of entries) {
      if (entry.type === "swap" || entry.target === "none") continue;
      const lines: string[] = [];
      if (!bySource(state, entry.source)) lines.push(`   [E] unreachable on boot required source: ${entry.source}`);
      else if (!lookup(state, entry.target)) lines.push(`   [W] target does not exist`);
      else {
        const found = bySource(state, entry.source)!;
        if (found.part.fstype && found.part.fstype !== entry.type && entry.type !== "auto") lines.push(`   [W] ${entry.source} does not match with on-disk ${found.part.fstype} superblock`);
      }
      if (lines.length) {
        out += `${entry.target}\n${lines.join("\n")}\n`;
        bad += lines.filter((l) => l.includes("[E]")).length;
      }
    }
    if (!out) return ok("Success, no errors or warnings detected\n");
    const warnings = (out.match(/\[W\]/g) ?? []).length;
    return { out: `${out}\n${errors.length} parse errors, ${bad - errors.length} errors, ${warnings} warnings\n`, err: "", code: bad ? 1 : 32 };
  }
  const columns = (values.o ?? "TARGET,SOURCE,FSTYPE,OPTIONS").split(",").map((c) => c.toUpperCase());
  const rows = mountRows(state);
  const cellOf = (row: (typeof rows)[number], column: string) => {
    switch (column) {
      case "TARGET": return row.target;
      case "SOURCE": return row.source;
      case "FSTYPE": return row.type;
      case "OPTIONS": return row.options;
      case "LABEL": return byDevice(state, row.source)?.part.label ?? "";
      case "UUID": return byDevice(state, row.source)?.part.uuid ?? "";
      default: return "";
    }
  };
  let shown = rows;
  if (operands.length) {
    const wanted = operands[0];
    const path = wanted.startsWith("/dev/") || wanted.includes("=") ? wanted : resolve(state, wanted);
    shown = rows.filter((row) => row.target === path || row.source === path);
    if (!shown.length) {
      const found = wanted.includes("=") ? bySource(state, wanted) : null;
      const match = found ? rows.filter((row) => row.source === `/dev/${partName(found.disk, found.part)}`) : [];
      if (!match.length) return { out: "", err: "", code: 1 };
      shown = match;
    }
  } else {
    shown = [rows.find((row) => row.target === "/") ?? { source: "/dev/sda2", target: "/", type: "ext4", options: "rw,relatime" }, ...rows.filter((row) => row.target !== "/")];
    shown = [...shown].sort((a, b) => (a.target === "/" ? -1 : b.target === "/" ? 1 : a.target.localeCompare(b.target)));
  }
  const table = shown.map((row, index) => {
    const tree = !operands.length && !flags.has("l") ? (row.target === "/" ? "" : index === shown.length - 1 ? "└─" : "├─") : "";
    return columns.map((column, c) => (c === 0 && columns[0] === "TARGET" ? `${tree}${cellOf(row, column)}` : cellOf(row, column)));
  });
  const all = [columns, ...table];
  const widths = columns.map((_, c) => Math.max(...all.map((row) => row[c].length)));
  const lines = all.map((row) => row.map((cell, c) => (c === columns.length - 1 ? cell : cell.padEnd(widths[c]))).join(" "));
  return ok(lines.join("\n") + "\n");
}

// ---- checking ------------------------------------------------------------------------------

function runE2fsck(state: MachineState, args: string[], via?: string): Result {
  const operands = args.filter((arg) => !arg.startsWith("-"));
  const readOnly = args.includes("-n");
  const forced = args.includes("-f");
  const title = via ? `${via}\n` : "";
  if (!operands.length) return { out: "", err: "Usage: e2fsck [-panyrcdfktvDFV] [-b superblock] [-B blocksize]\n\t\t[-l|-L bad_blocks_file] [-C fd] [-j external_journal]\n\t\t[-E extended-options] [-z undo_file] device\n", code: 16 };
  const dev = operands[0];
  const found = byDevice(state, dev);
  if (!found) return { out: `${title}e2fsck 1.47.0 (5-Feb-2023)\n`, err: `e2fsck: No such file or directory while trying to open ${dev}\nPossibly non-existent device?\n`, code: 8 };
  const { part } = found;
  if (!isRoot(state)) return { out: `${title}e2fsck 1.47.0 (5-Feb-2023)\n`, err: `e2fsck: Permission denied while trying to open ${dev}\nYou must have r/w access to the filesystem or be root\n`, code: 8 };
  const head = `${title}e2fsck 1.47.0 (5-Feb-2023)\n`;
  if (part.fstype !== "ext4") return { out: head, err: `ext2fs_open2: Bad magic number in super-block\ne2fsck: Superblock invalid, trying backup blocks...\ne2fsck: Bad magic number in super-block while trying to open ${dev}\n\nThe superblock could not be read or does not describe a valid ext2/ext3/ext4\nfilesystem.\n`, code: 8 };
  const name = part.label ?? dev;
  const total = blocksOf(part);
  const summary = `${inodesOf(part) > 0 ? 11 : 0}/${inodesOf(part)} files${forced ? " (0.0% non-contiguous)" : ""}, ${Math.floor(total * 0.0165)}/${total} blocks`;
  let warn = "";
  if (part.mount) {
    if (!readOnly) return { out: head, err: `${dev} is mounted.\ne2fsck: Cannot continue, aborting.\n\n\n`, code: 8 };
    warn = `Warning!  ${dev} is mounted.\n`;
  }
  if (forced || part.mount) {
    return ok(`${head}${warn}Pass 1: Checking inodes, blocks, and sizes\nPass 2: Checking directory structure\nPass 3: Checking directory connectivity\nPass 4: Checking reference counts\nPass 5: Checking group summary information\n${name}: ${summary}\n`);
  }
  return ok(`${head}${name}: clean, ${summary}\n`);
}

function runFsck(state: MachineState, args: string[]): Result {
  const operands = args.filter((arg) => !arg.startsWith("-"));
  const found = operands.length ? byDevice(state, operands[0]) : undefined;
  if (found && found.part.fstype === "xfs") return ok("fsck from util-linux 2.39.3\nIf you wish to check the consistency of an XFS filesystem or\nrepair a damaged filesystem, see xfs_repair(8).\n");
  return runE2fsck(state, args, "fsck from util-linux 2.39.3");
}

function runTune2fs(state: MachineState, args: string[]): Result {
  const operands = args.filter((arg) => !arg.startsWith("-"));
  if (!args.includes("-l") || !operands.length) return fail("Usage: tune2fs [-c max_mounts_count] [-e errors_behavior] [-f] [-g group]\n\t[-i interval[d|m|w]] [-j] [-J journal_options] [-l]\n\t[-m reserved_blocks_percent] [-o [^]mount_options[,...]]\n\t[-r reserved_blocks_count] [-u user] [-C mount_count]\n\t[-L volume_label] [-M last_mounted_dir]\n\t[-O [^]feature[,...]] [-Q quota_options]\n\t[-E extended-option[,...]] [-T last_check_time] [-U UUID]\n\t[-I new_inode_size] [-z undo_file] device\n", 1);
  const dev = operands[0];
  const found = byDevice(state, dev);
  const header = "tune2fs 1.47.0 (5-Feb-2023)\n";
  if (!found) return { out: header, err: `tune2fs: No such file or directory while trying to open ${dev}\nCouldn't find valid filesystem superblock.\n`, code: 1 };
  if (!isRoot(state)) return { out: header, err: `tune2fs: Permission denied while trying to open ${dev}\nCouldn't find valid filesystem superblock.\n`, code: 1 };
  const { part } = found;
  if (part.fstype !== "ext4") return { out: header, err: `tune2fs: Bad magic number in super-block while trying to open ${dev}\nCouldn't find valid filesystem superblock.\n`, code: 1 };
  const total = blocksOf(part);
  return ok(
    `${header}Filesystem volume name:   ${part.label ?? "<none>"}\nLast mounted on:          ${part.mount ?? "<not available>"}\nFilesystem UUID:          ${part.uuid}\nFilesystem magic number:  0xEF53\nFilesystem revision #:    1 (dynamic)\nFilesystem features:      has_journal ext_attr resize_inode dir_index filetype extent 64bit flex_bg sparse_super large_file huge_file dir_nlink extra_isize metadata_csum\nFilesystem flags:         signed_directory_hash \nDefault mount options:    user_xattr acl\nFilesystem state:         clean\nErrors behavior:          Continue\nFilesystem OS type:       Linux\nInode count:              ${inodesOf(part)}\nBlock count:              ${total}\nReserved block count:     ${Math.floor(total * 0.05)}\nBlock size:               4096\n`,
  );
}

// ---- fuser and reboot ----------------------------------------------------------------------

function runFuser(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  if (!operands.length) return fail("Usage: fuser [-fIMuvw] [-a|-s] [-4|-6] [-c|-m|-n SPACE]\n             [-k [-i] [-SIGNAL]] NAME...\n", 1);
  const target = resolve(state, operands[0]);
  const mount = [...allParts(state)].map(({ part }) => part.mount).filter((m): m is string => !!m).sort((a, b) => b.length - a.length).find((m) => target === m || target.startsWith(`${m}/`));
  if (!mount && !flags.has("m")) return { out: "", err: "", code: 1 };
  if (inside(state.cwd, mount ?? target)) {
    const out = flags.has("v") ? `                     USER        PID ACCESS COMMAND\n${`${target}:`.padEnd(20)} ${(state.shells?.[0]?.user ?? "student").padEnd(8)} ${String(state.nextPid ?? 1204).padStart(6)} ..c.. bash\n` : `${target}: ${state.nextPid ?? 1204}c\n`;
    return { out, err: "", code: 0 };
  }
  return { out: "", err: "", code: 1 };
}

function runReboot(state: MachineState): Result {
  if (!isRoot(state)) return fail("Call to Reboot failed: Interactive authentication required.\n", 1);
  for (const { part } of allParts(state)) if (part.mount && !SYSTEM.has(part.mount)) unmountPart(state, part);
  const { entries } = parseFstab(state);
  const mounted: string[] = [];
  let emergency = false;
  let report = "";
  for (const entry of entries) {
    if (entry.type === "swap" || SYSTEM.has(entry.target) || entry.options.split(",").includes("noauto")) continue;
    const found = bySource(state, entry.source);
    const problem = found ? attach(state, found, entry.target, entry.type, entry.options) : { err: `Dependency failed for ${entry.target}.\n`, code: 1 };
    if (!problem) {
      mounted.push(entry.target);
      continue;
    }
    if (entry.options.split(",").includes("nofail")) report += `[  ***  ] ${entry.target} could not be mounted; boot continues because the entry has nofail.\n`;
    else {
      emergency = true;
      report += `[FAILED] Failed to mount ${entry.target}.\n[DEPEND] Dependency failed for Local File Systems.\n`;
    }
  }
  (state.boots ??= []).push({ mounted, emergency });
  // A reboot applies what a kernel or library update was waiting for.
  delete state.nodes["/run/reboot-required"];
  delete state.nodes["/run/reboot-required.pkgs"];
  state.cwd = state.vars.HOME?.value ?? `/home/${state.user}`;
  rebootHardware(state);
  rebootNet(state);
  rebootFw(state);
  return ok(
    `Broadcast message from root@${state.hostname}: The system will reboot now!\n\n${report}${emergency ? "You are in emergency mode. After logging in, type \"journalctl -xb\" to view\nsystem logs, \"systemctl reboot\" to reboot, or \"exit\"\nto continue bootup.\n" : `${state.hostname} is back up after the reboot.\n`}`,
  );
}

// ---- dispatch ------------------------------------------------------------------------------

/** Runs one of the filesystem commands, or returns null when the call is for another module (umount of a logical volume). */
export function runMountCommand(state: MachineState, name: string, args: string[]): Result | null {
  switch (name) {
    case "mkfs.ext4":
    case "mke2fs":
      return runMkfs(state, "ext4", args);
    case "mkfs.xfs":
      return runMkfs(state, "xfs", args);
    case "mkfs":
      return runMkfsFront(state, args);
    case "mount":
      return runMount(state, args);
    case "umount":
      return runUmount(state, args);
    case "findmnt":
      return runFindmnt(state, args);
    case "e2fsck":
    case "fsck.ext4":
      return runE2fsck(state, args);
    case "fsck":
      return runFsck(state, args);
    case "tune2fs":
      return runTune2fs(state, args);
    case "fuser":
      return runFuser(state, args);
    case "reboot":
      return runReboot(state);
    default:
      return null;
  }
}

/** Mounted partitions as df lists them. The system partitions are listed by df itself. */
export function partitionMounts(state: MachineState) {
  if (!state.disks) return [];
  return allParts(state)
    .filter(({ part }) => part.mount && !SYSTEM.has(part.mount))
    .map(({ disk, part }) => {
      const kb = Math.floor((sectors(part) / 2) * 0.97);
      const pct = parseInt(part.usePct ?? "1", 10) || 1;
      const fresh = part.fsGen !== undefined && pct === 1;
      return { device: `/dev/${partName(disk, part)}`, kb, used: fresh ? 24 : Math.floor((kb * pct) / 100), mount: part.mount!, reserved: fresh ? Math.floor(kb * 0.05) : 0 };
    });
}
