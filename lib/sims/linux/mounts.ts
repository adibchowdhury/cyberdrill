import { fail, ok } from "./commands";
import type { Result } from "./commands";
import { disksOf, partName, syncDev } from "./disks";
import { CLOCK, lookup, normalize, resolve } from "./fs";
import type { Disk, MachineState, Part } from "./types";

/**
 * Filesystems and mounting: mkfs, mount, findmnt and reboot, plus the part of umount that concerns partitions.
 * A filesystem is plain data on its partition (`fstype`, `uuid`, `label`). Mounting sets `part.mount` and puts the
 * filesystem's top directory and files at the mount point; unmounting takes them off again, so a learner sees what a
 * real server shows. /etc/fstab is an ordinary file: `mount -a` and `reboot` read it the way the real tools do.
 * The server restarts instantly in this simulation.
 */

export const MOUNT_COMMANDS = ["mount", "findmnt", "mkfs", "mkfs.ext4", "mkfs.xfs", "reboot"];

const FSTAB = "/etc/fstab";
const SYSTEM_MOUNTS = ["/", "/boot/efi"];
const isRoot = (state: MachineState) => state.user === "root";

const hex = (seed: string, length: number) => {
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
const uuidFor = (seed: string) => {
  const h = hex(seed, 32);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

type Found = { disk: Disk; part: Part };
const partitions = (state: MachineState): Found[] => disksOf(state).flatMap((disk) => disk.parts.map((part) => ({ disk, part })));

/** The partition a device argument names: /dev/sdc1, UUID=..., LABEL=... or PARTUUID=... */
function findDevice(state: MachineState, spec: string): Found | null {
  const lower = spec.toLowerCase();
  return (
    partitions(state).find(({ disk, part }) => {
      if (spec.startsWith("/dev/")) return spec === `/dev/${partName(disk, part)}`;
      if (spec.startsWith("UUID=")) return !!part.uuid && part.uuid.toLowerCase() === lower.slice(5).replace(/^"|"$/g, "");
      if (spec.startsWith("LABEL=")) return !!part.label && part.label === spec.slice(6).replace(/^"|"$/g, "");
      if (spec.startsWith("PARTUUID=")) return part.partuuid.toLowerCase() === lower.slice(9);
      return false;
    }) ?? null
  );
}

// ---- /etc/fstab ------------------------------------------------------------------------------

export type FstabEntry = { line: number; fields: string[]; device: string; mount: string; type: string; options: string[]; dump: string; pass: string };

export function fstabText(state: MachineState) {
  const node = state.nodes[FSTAB];
  return node?.type === "file" ? node.content : "";
}

/** The lines of /etc/fstab that are not comments or blank. Lines with more than six fields keep every field. */
export function readFstab(state: MachineState): FstabEntry[] {
  const entries: FstabEntry[] = [];
  fstabText(state)
    .split("\n")
    .forEach((raw, index) => {
      const text = raw.trim();
      if (!text || text.startsWith("#")) return;
      const fields = text.split(/\s+/);
      entries.push({ line: index + 1, fields, device: fields[0], mount: fields[1] ?? "", type: fields[2] ?? "", options: (fields[3] ?? "defaults").split(","), dump: fields[4] ?? "0", pass: fields[5] ?? "0" });
    });
  return entries;
}

const badShape = (entry: FstabEntry) => entry.fields.length < 3 || entry.fields.length > 6;

// ---- mount options ---------------------------------------------------------------------------

/** The options the kernel reports for a mount: userspace-only words (defaults, nofail, noauto) are not shown. */
function kernelOptions(options: string[], base = "rw,relatime") {
  const set = base.split(",");
  for (const option of options) {
    if (option === "ro" && set.includes("rw")) set[set.indexOf("rw")] = "ro";
    else if (option === "rw" && set.includes("ro")) set[set.indexOf("ro")] = "rw";
    else if (["noexec", "nosuid", "nodev", "noatime", "sync"].includes(option) && !set.includes(option)) set.push(option);
  }
  return set.join(",");
}

// ---- mounting --------------------------------------------------------------------------------

const dirAt = (state: MachineState, path: string) => {
  const found = lookup(state, path);
  return found?.node.type === "dir" ? found : null;
};

function attach(state: MachineState, found: Found, mountpoint: string, options: string[]) {
  const { part } = found;
  part.mount = mountpoint;
  part.opts = kernelOptions(options);
  const top = state.nodes[mountpoint];
  if (top?.type === "dir") {
    const root = part.root ?? { owner: "root", group: "root", mode: 0o755 };
    top.owner = root.owner;
    top.group = root.group;
    top.mode = root.mode;
  }
  for (const [relative, node] of Object.entries(part.tree ?? {})) state.nodes[`${mountpoint}/${relative}`] = JSON.parse(JSON.stringify(node));
  const free = freeSpace(found);
  part.avail = free;
  part.usePct = "0%";
}

function detach(state: MachineState, found: Found) {
  const { part } = found;
  const mountpoint = part.mount!;
  const top = state.nodes[mountpoint];
  const tree: Record<string, (typeof state.nodes)[string]> = {};
  for (const path of Object.keys(state.nodes)) {
    if (path.startsWith(`${mountpoint}/`)) {
      tree[path.slice(mountpoint.length + 1)] = state.nodes[path];
      delete state.nodes[path];
    }
  }
  if (part.tree) part.tree = tree;
  if (top?.type === "dir") {
    part.root = { owner: top.owner, group: top.group, mode: top.mode };
    top.owner = "root";
    top.group = "root";
    top.mode = 0o755;
  }
  part.mount = undefined;
  part.opts = undefined;
  part.avail = undefined;
  part.usePct = undefined;
}

const sizeKb = ({ part }: Found) => Math.floor((part.end - part.start + 1) / 2);
/** Usable space on a fresh ext4 or XFS filesystem, as df counts it (1K blocks). */
const fsKb = (found: Found) => Math.floor(sizeKb(found) * 0.978);
function freeSpace(found: Found) {
  const kb = fsKb(found) - 24;
  const units = ["K", "M", "G", "T"];
  let value = kb;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(1).replace(/\.0$/, "")}${units[unit]}`;
}

/** Mounted data partitions that df lists. System disks keep their fixed rows. */
export function partitionMounts(state: MachineState) {
  return partitions(state)
    .filter(({ part }) => part.mount && part.tree)
    .map((found) => ({ device: `/dev/${partName(found.disk, found.part)}`, kb: fsKb(found), used: 24, mount: found.part.mount! }));
}

// ---- mkfs ------------------------------------------------------------------------------------

const BACKUPS = [32768, 98304, 163840, 229376, 294912, 819200, 884736, 1605632, 2654208, 4096000, 7962624, 11239424];

function runMkfs(state: MachineState, name: string, args: string[]): Result {
  let type = name === "mkfs.xfs" ? "xfs" : name === "mkfs.ext4" ? "ext4" : "";
  let label: string | undefined;
  let force = false;
  const operands: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-L") label = args[++i];
    else if (arg === "-t") type = args[++i] ?? "";
    else if (arg === "-F" || arg === "-f") force = true;
    else if (arg.startsWith("-")) return fail(`${name}: invalid option -- '${arg.replace(/^-+/, "")}'\n`, 1);
    else operands.push(arg);
  }
  if (name === "mkfs" && !type) type = "ext2";
  if (!["ext4", "xfs"].includes(type)) return fail(`${name}: unsupported filesystem type '${type}' in this simulator (use ext4 or xfs)\n`, 1);
  const tool = type === "ext4" ? "mke2fs" : "mkfs.xfs";
  if (!operands.length) return fail(type === "ext4" ? "Usage: mke2fs [-c|-l filename] [-b block-size] [-C cluster-size]\n\t[-i bytes-per-inode] [-I inode-size] [-L volume-label] [-N number-of-inodes]\n\t[-T fs-type] device [blocks-count]\n" : "Usage: mkfs.xfs [options] device\n", 1);
  const device = operands[0];
  if (!isRoot(state)) return fail(type === "ext4" ? `mke2fs: Permission denied while trying to determine filesystem size\n` : `mkfs.xfs: cannot open ${device}: Permission denied\n`, 1);
  const found = findDevice(state, device);
  const whole = !found && disksOf(state).find((disk) => device === `/dev/${disk.name}`);
  if (!found && !whole) return fail(type === "ext4" ? `The file ${device} does not exist and no size was specified.\n` : `mkfs.xfs: cannot open ${device}: No such file or directory\n`, 1);
  if (found?.part.mount) return fail(`${tool}: ${device} is mounted; will not make a filesystem here!\n`, 1);
  if (whole && whole.parts.some((part) => part.mount)) return fail(`${tool}: ${device} is apparently in use by the system; will not make a filesystem here!\n`, 1);
  const existing = found?.part.fstype ?? (whole && whole.table !== "none" ? `${whole.table === "gpt" ? "GPT" : "DOS/MBR"} partition table` : undefined);
  if (existing && !force) {
    // The real tool stops and asks "Proceed anyway? (y,N)". Nothing answers in this simulation, so it stops.
    const what = found ? `a ${found.part.fstype} file system` : `${existing}`;
    return type === "ext4"
      ? { out: `${device} contains ${what}\nProceed anyway? (y,N) `, err: "", code: 1 }
      : fail(`mkfs.xfs: ${device} appears to contain ${what}.\nmkfs.xfs: Use the -f option to force overwrite.\n`, 1);
  }
  if (whole) return fail(`${tool}: this simulation makes filesystems on partitions, not on a whole disk with a table\n`, 1);
  const { disk, part } = found!;
  const bytes = (part.end - part.start + 1) * 512;
  const blocks = Math.floor(bytes / 4096);
  part.fstype = type;
  part.fsver = type === "ext4" ? "1.0" : undefined;
  part.uuid = uuidFor(`${partName(disk, part)}:${disk.writes}:${label ?? ""}:${CLOCK.toISOString()}:${state.log.length}`);
  part.label = label;
  part.tree = type === "ext4" ? { "lost+found": { type: "dir", owner: "root", group: "root", mode: 0o700, mtime: CLOCK.toISOString() } } : {};
  part.root = { owner: "root", group: "root", mode: 0o755 };
  part.mount = undefined;
  part.avail = undefined;
  part.usePct = undefined;
  syncDev(state);
  if (type === "xfs") {
    return ok(
      `meta-data=${device}${" ".repeat(Math.max(1, 22 - device.length))}isize=512    agcount=4, agsize=${Math.floor(blocks / 4)} blks\n         =                       sectsz=512   attr=2, projid32bit=1\ndata     =                       bsize=4096   blocks=${blocks}, imaxpct=25\nnaming   =version 2              bsize=4096   ascii-ci=0, ftype=1\nlog      =internal log           bsize=4096   blocks=16384, version=2\nrealtime =none                   extsz=4096   blocks=0, rtextents=0\n`,
    );
  }
  const backups = BACKUPS.filter((block) => block < blocks).join(", ");
  return ok(
    `mke2fs 1.47.0 (5-Feb-2023)\nCreating filesystem with ${blocks} 4k blocks and ${Math.floor(blocks / 4)} inodes\nFilesystem UUID: ${part.uuid}\nSuperblock backups stored on blocks: \n\t${backups}\n\nAllocating group tables: done                            \nWriting inode tables: done                            \nCreating journal (${blocks >= 262144 ? 16384 * Math.min(4, Math.floor(blocks / 262144)) : 4096} blocks): done\nWriting superblocks and filesystem accounting information: done   \n\n`,
  );
}

// ---- mount ---------------------------------------------------------------------------------

const MOUNT_LIST = (state: MachineState) => {
  const rows = [
    "/dev/sda2 on / type ext4 (rw,relatime,errors=remount-ro)",
    "tmpfs on /run type tmpfs (rw,nosuid,nodev,noexec,relatime,size=405216k,mode=755)",
    "tmpfs on /dev/shm type tmpfs (rw,nosuid,nodev)",
    "/dev/sda1 on /boot/efi type vfat (rw,relatime,fmask=0077,dmask=0077)",
  ];
  for (const { disk, part } of partitions(state)) {
    if (part.mount && !SYSTEM_MOUNTS.includes(part.mount)) rows.push(`/dev/${partName(disk, part)} on ${part.mount} type ${part.fstype ?? "ext4"} (${part.opts ?? "rw,relatime"})`);
  }
  return rows.join("\n") + "\n";
};

type MountTry = { ok: true } | { ok: false; err: string; code: number };

function mountOne(state: MachineState, device: string, mountpoint: string, type: string | undefined, options: string[]): MountTry {
  const target = normalize(resolve(state, mountpoint));
  const found = findDevice(state, device);
  if (!found) return { ok: false, err: `mount: ${mountpoint}: ${device.includes("=") ? `can't find ${device}` : `special device ${device} does not exist`}.\n`, code: 32 };
  if (!dirAt(state, target)) return { ok: false, err: `mount: ${mountpoint}: mount point does not exist.\n`, code: 32 };
  if (found.part.mount) return { ok: false, err: `mount: ${mountpoint}: ${device} already mounted on ${found.part.mount}.\n`, code: 32 };
  if (!found.part.fstype || (type && type !== "auto" && type !== found.part.fstype)) {
    return { ok: false, err: `mount: ${mountpoint}: wrong fs type, bad option, bad superblock on /dev/${partName(found.disk, found.part)}, missing codepage or helper program, or other error.\n`, code: 32 };
  }
  if (partitions(state).some((other) => other.part.mount === target)) return { ok: false, err: `mount: ${mountpoint}: mount point is already in use.\n`, code: 32 };
  attach(state, found, target, options);
  return { ok: true };
}

function runMountAll(state: MachineState): Result {
  if (!isRoot(state)) return fail("mount: /etc/fstab: must be superuser to use mount.\n", 1);
  let err = "";
  let code = 0;
  for (const entry of readFstab(state)) {
    if (badShape(entry)) {
      err += `mount: ${FSTAB}: parse error at line ${entry.line} -- ignored\n`;
      continue;
    }
    if (entry.options.includes("noauto") || entry.type === "swap") continue;
    const found = findDevice(state, entry.device);
    if (found?.part.mount) continue;
    if (!found && entry.options.includes("nofail")) continue;
    const tried = mountOne(state, entry.device, entry.mount, entry.type, entry.options);
    if (!tried.ok) {
      err += tried.err;
      code = code ? 64 : tried.code;
    }
  }
  return { out: "", err, code };
}

function runMount(state: MachineState, args: string[]): Result {
  const operands: string[] = [];
  let all = false;
  let type: string | undefined;
  let options: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-a" || arg === "--all") all = true;
    else if (arg === "-t") type = args[++i];
    else if (arg === "-o") options = (args[++i] ?? "").split(",").filter(Boolean);
    else if (arg.startsWith("-")) return fail(`mount: invalid option -- '${arg.replace(/^-+/, "")}'\nTry 'mount --help' for more information.\n`, 1);
    else operands.push(arg);
  }
  if (all) return runMountAll(state);
  if (!operands.length) return ok(MOUNT_LIST(state));
  if (!isRoot(state)) return fail(`mount: ${operands[operands.length - 1]}: must be superuser to use mount.\n`, 1);
  if (options.includes("remount")) {
    const target = normalize(resolve(state, operands[operands.length - 1]));
    const found = partitions(state).find((item) => item.part.mount === target);
    if (!found) return fail(`mount: ${operands[operands.length - 1]}: mount point not mounted or bad option.\n`, 32);
    found.part.opts = kernelOptions(options.filter((option) => option !== "remount"), found.part.opts);
    return ok();
  }
  // mount DIR or mount DEVICE: look the other half up in /etc/fstab.
  if (operands.length === 1) {
    const entry = readFstab(state).find((item) => !badShape(item) && (item.mount === operands[0] || item.device === operands[0]));
    if (!entry) return fail(`mount: ${operands[0]}: can't find in /etc/fstab.\n`, 1);
    const tried = mountOne(state, entry.device, entry.mount, entry.type, entry.options);
    return tried.ok ? ok() : fail(tried.err, tried.code);
  }
  const tried = mountOne(state, operands[0], operands[1], type, options);
  return tried.ok ? ok() : fail(tried.err, tried.code);
}

/** umount for a partition. Returns null when the argument is not a mounted partition, so the caller can try other kinds of mount. */
export function umountPartition(state: MachineState, arg: string): Result | null {
  const target = normalize(resolve(state, arg));
  const found = partitions(state).find((item) => item.part.mount && (item.part.mount === target || arg === `/dev/${partName(item.disk, item.part)}`));
  if (!found) return null;
  const mountpoint = found.part.mount!;
  if (!isRoot(state)) return fail(`umount: ${mountpoint}: must be superuser to unmount.\n`, 1);
  if (SYSTEM_MOUNTS.includes(mountpoint) || !found.part.tree) return fail(`umount: ${mountpoint}: target is busy.\n`, 32);
  if (state.cwd === mountpoint || state.cwd.startsWith(`${mountpoint}/`)) return fail(`umount: ${mountpoint}: target is busy.\n`, 32);
  detach(state, found);
  return ok();
}

// ---- findmnt -------------------------------------------------------------------------------

type Row = { target: string; source: string; fstype: string; options: string; label: string; uuid: string };

function mountRows(state: MachineState): Row[] {
  const rows: Row[] = [
    { target: "/", source: "/dev/sda2", fstype: "ext4", options: "rw,relatime,errors=remount-ro", label: "", uuid: "e6b1d4f8-2c7a-4b39-9d05-8f3a6c1e5b70" },
    { target: "/run", source: "tmpfs", fstype: "tmpfs", options: "rw,nosuid,nodev,noexec,relatime,size=405216k,mode=755", label: "", uuid: "" },
    { target: "/dev/shm", source: "tmpfs", fstype: "tmpfs", options: "rw,nosuid,nodev", label: "", uuid: "" },
    { target: "/boot/efi", source: "/dev/sda1", fstype: "vfat", options: "rw,relatime,fmask=0077,dmask=0077", label: "", uuid: "1A2B-3C4D" },
  ];
  for (const { disk, part } of partitions(state)) {
    if (part.mount && !SYSTEM_MOUNTS.includes(part.mount)) rows.push({ target: part.mount, source: `/dev/${partName(disk, part)}`, fstype: part.fstype ?? "ext4", options: part.opts ?? "rw,relatime", label: part.label ?? "", uuid: part.uuid ?? "" });
  }
  return rows.sort((a, b) => a.target.localeCompare(b.target));
}

const COLUMNS: Record<string, (row: Row) => string> = {
  TARGET: (row) => row.target,
  SOURCE: (row) => row.source,
  FSTYPE: (row) => row.fstype,
  OPTIONS: (row) => row.options,
  LABEL: (row) => row.label,
  UUID: (row) => row.uuid,
};

function runFindmnt(state: MachineState, args: string[]): Result {
  let columns = ["TARGET", "SOURCE", "FSTYPE", "OPTIONS"];
  let verify = false;
  let noHeadings = false;
  const operands: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-o" || arg === "--output") columns = (args[++i] ?? "").split(",").map((c) => c.toUpperCase());
    else if (arg === "--verify") verify = true;
    else if (arg === "-n" || arg === "--noheadings") noHeadings = true;
    else if (arg === "-l" || arg === "--list" || arg === "-r" || arg === "--raw") continue;
    else if (arg.startsWith("-")) return fail(`findmnt: invalid option -- '${arg.replace(/^-+/, "")}'\nTry 'findmnt --help' for more information.\n`, 1);
    else operands.push(arg);
  }
  if (verify) return verifyFstab(state);
  const unknown = columns.find((column) => !(column in COLUMNS));
  if (unknown) return fail(`findmnt: unknown column: ${unknown}\n`, 1);
  let rows = mountRows(state);
  if (operands.length) {
    const wanted = operands[0];
    const target = normalize(resolve(state, wanted));
    rows = rows.filter((row) => row.target === target || row.source === wanted || (wanted.startsWith("UUID=") && row.uuid === wanted.slice(5)) || (wanted.startsWith("LABEL=") && row.label === wanted.slice(6)));
    if (!rows.length) return { out: "", err: "", code: 1 };
  }
  const body = rows.map((row) => columns.map((column) => COLUMNS[column](row)));
  const widths = columns.map((column, index) => Math.max(column.length, ...body.map((cells) => cells[index].length)));
  const line = (cells: string[]) => cells.map((cell, index) => (index === cells.length - 1 ? cell : cell.padEnd(widths[index]))).join(" ").trimEnd();
  const lines = [...(noHeadings ? [] : [line(columns)]), ...body.map(line)];
  return ok(lines.join("\n") + "\n");
}

function verifyFstab(state: MachineState): Result {
  if (!isRoot(state)) return fail("findmnt: only root can do that\n", 1);
  let out = "";
  let errors = 0;
  for (const entry of readFstab(state)) {
    const notes: string[] = [];
    if (badShape(entry)) {
      notes.push(`   [E] ${entry.fields.length > 6 ? "too many fields" : "too few fields"}`);
    } else {
      if (!findDevice(state, entry.device) && !entry.device.startsWith("tmpfs")) notes.push(`   [E] unreachable on boot required source: ${entry.device}`);
      else if (!dirAt(state, entry.mount) && !SYSTEM_MOUNTS.includes(entry.mount)) notes.push(`   [E] target does not exist`);
      const found = findDevice(state, entry.device);
      if (found?.part.fstype && entry.type !== found.part.fstype && entry.type !== "auto") notes.push(`   [E] FS type is ${found.part.fstype} not ${entry.type}`);
    }
    if (notes.length) {
      out += `${entry.mount}\n${notes.join("\n")}\n`;
      errors += notes.length;
    }
  }
  out += errors ? `\n${errors} error${errors === 1 ? "" : "s"}, 0 warnings\n` : "Success, no errors or warnings detected\n";
  return { out, err: "", code: errors ? 1 : 0 };
}

// ---- reboot ----------------------------------------------------------------------------------

function runReboot(state: MachineState): Result {
  if (!isRoot(state)) return fail("Failed to reboot system via logind: Interactive authentication required.\nFailed to reboot system via logind: Interactive authentication required.\nFailed to open initctl fifo: Permission denied\nFailed to talk to init daemon.\n", 1);
  const data = partitions(state).filter(({ part }) => part.mount && !SYSTEM_MOUNTS.includes(part.mount) && part.tree);
  for (const found of data) detach(state, found);
  const boot = state.boot ?? { count: 0, mounted: [], failed: [] };
  boot.count += 1;
  boot.mounted = [];
  boot.failed = [];
  let out = "The system is going down for reboot NOW.\n(HackLynx simulation: the server restarts at once.)\n\n";
  for (const entry of readFstab(state)) {
    if (badShape(entry) || entry.options.includes("noauto") || entry.type === "swap") continue;
    const found = findDevice(state, entry.device);
    if (found && SYSTEM_MOUNTS.includes(found.part.mount ?? "")) continue;
    if (!found || !dirAt(state, entry.mount) || (entry.type !== "auto" && entry.type !== found.part.fstype)) {
      if (entry.options.includes("nofail")) continue;
      boot.failed.push(entry.mount);
      out += `[FAILED] Failed to mount ${entry.mount}.\n[DEPEND] Dependency failed for Local File Systems.\n`;
      continue;
    }
    attach(state, found, normalize(entry.mount), entry.options);
    boot.mounted.push(normalize(entry.mount));
  }
  state.boot = boot;
  out += boot.failed.length ? "You are in emergency mode. After logging in, type \"journalctl -xb\" to view system logs.\n" : "Welcome back to lab01.\n";
  return ok(out);
}

export function runMountCommand(state: MachineState, name: string, args: string[]): Result | null {
  switch (name) {
    case "mount":
      return runMount(state, args);
    case "findmnt":
      return runFindmnt(state, args);
    case "mkfs":
    case "mkfs.ext4":
    case "mkfs.xfs":
      return runMkfs(state, name, args);
    case "reboot":
      return runReboot(state);
    default:
      return null;
  }
}
