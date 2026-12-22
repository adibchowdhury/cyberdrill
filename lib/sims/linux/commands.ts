import { BOOT, CLOCK, baseName, blockedAt, canRead, canWriteDir, children, inodeOf, linkCount, lookup, hasExtendedAcl, modeString, newEntry, normalize, parentOf, permits, readFile, resolve, size, stickyBlocks } from "./fs";
import { cp, diff, mv, rmdir } from "./files";
import { runDu, runJournalctl, runLogger, runLogrotate, runTruncate } from "./logs";
import { cut, grep, sort, tee, uniq, wc } from "./text";
import { PROC_COMMANDS, loadAverage, runProcCommand } from "./procs";
import { runChage, runGetent, runGpasswd, runGroupadd, runGroupdel, runGroups, runId, runPasswd, runUseradd, runUserdel, runUsermod, unreadable } from "./accounts";
import { leaveShell, runSu, runSudo, runVisudo } from "./admin";
import { openEditor } from "./editor";
import { runSystemctl, runSystemdAnalyze } from "./systemd";
import { runApropos, runMan, runWhatis } from "./manual";
import { LVM_COMMANDS, runLvmCommand } from "./lvm";
import { HW_COMMANDS, hwJournal, runHardwareCommand } from "./hardware";
import { runKernelBoot } from "./kernelboot";
import { runDiskFull } from "./diskfull";
import { NET_COMMANDS, runNetCommand } from "./net";
import { BACKUP_COMMANDS, runBackupCommand } from "./backup";
import { FW_COMMANDS, runFwCommand, runLabSsh } from "./fw";
import { afterSystemctlHarden, afterVerifyCommand, runSshd } from "./harden";
import { SHARE_COMMANDS, afterSystemctl, runShareCommand, runShareSsh } from "./shares";
import { afterSystemctlSshLab, runSshLab, runSshdLab } from "./sshlab";
import { DNS_COMMANDS, runDnsCommand, runDnsGetent } from "./dns";
import { TIME_COMMANDS, runLocalDate, runTimeCommand, runTimeGetent, runTimeSsh } from "./time";
import { RAID_COMMANDS, raidJournal, runMdadm, runSgdisk } from "./raid";
import { NFS_COMMANDS, nfsMountLines, runNfsCommand } from "./nfs";
import { MOUNT_COMMANDS, runMountCommand } from "./mounts";
import { LAB_COMMANDS, runLabCommand, runSetHostname } from "./lab";
import { runBlkid, runDmesg, runFdisk, runLsblk, runParted, runPartprobe, runUdevadm, runWipefs } from "./disks";
import { RPM_KERNEL, RPM_KERNEL_VERSION, runDnf, runRpm } from "./desktop/rocky";
import { runApt, runAptCache, runAptMark, runDpkg, runDpkgQuery } from "./packages";
import { runGetfacl, runSetfacl } from "./acl";
import { idOf, runChgrp, runChmod, runChown, runNamei, runStat, runUmask } from "./perms";
import { runAt, runAtq, runAtrm, runCrontab, runDf } from "./schedule";
import type { FsNode, MachineState } from "./types";

export type Result = { out: string; err: string; code: number };
export type Ctx = { state: MachineState; stdin: string | null; /** True when stdout is a pipe or file, not the terminal. */ piped?: boolean; runChild: (state: MachineState, line: string, stdin?: string | null) => Result };

export const ok = (out = ""): Result => ({ out, err: "", code: 0 });
export const fail = (err: string, code = 1): Result => ({ out: "", err, code });

export const KERNEL = "6.8.0-45-generic";
const KERNEL_VERSION = "#45-Ubuntu SMP PREEMPT_DYNAMIC Fri Aug 30 12:02:04 UTC 2024";
const SEARCH_DIR = "/usr/bin";

export const BUILTINS = ["umask", "cd", "pwd", "echo", "type", "export", "alias", "history", "command", "true", "false", "exit", "unalias", "source", "clear", "kill", "jobs", "fg", "bg", "disown"];
export const PROGRAMS = [
  "ls", "cat", "whoami", "id", "hostname", "hostnamectl", "date", "uname", "uptime", "who", "nproc", "which", "printenv", "env",
  "mkdir", "touch", "head", "tail", "wc", "grep", "egrep", "fgrep", "tr", "bash", "sh", "cp", "rm", "ssh", "man", "whatis", "apropos", "less", "tty", "ln", "mv", "rmdir", "diff", "find", "tree", "realpath", "readlink", "whereis", "nano", "vim", "vi", "view", "sort", "uniq", "cut", "tee",
  "sudo", "su", "systemctl", "systemd-analyze", "systemd-detect-virt", "journalctl", "groups", "getent", "passwd", "chage", "gpasswd", "chmod", "chown", "chgrp", "stat", "namei", "getfacl", "setfacl",
  "apt", "apt-get", "apt-cache", "apt-mark", "dpkg", "dpkg-query",
  "ps", "top", "pgrep", "pkill", "killall", "kill", "nice", "renice", "sleep", "nohup", "ionice",
  "logger", "du", "truncate",
  "crontab", "at", "atq", "atrm", "df",
  "lsblk", "udevadm", "dmesg", "umount", "mount", "findmnt", "fuser",
  "ping", "awk", "nfsstat", "rpcinfo", "showmount",
  "sha256sum", "ip", "lsinitramfs", "lsof",
  "lspci", "lsusb", "lscpu", "lsmod", "modinfo", "resolvectl",
  "tar", "rsync", "ssh-keygen", "ssh-copy-id", "flock",
  "ss", "nc", "dig", "host",
  "timedatectl", "chronyc", "testparm", "smbpasswd", "printf",
];
/** Administration commands that live in /usr/sbin. */
const APT_FAMILY = ["apt", "apt-get", "apt-cache", "apt-mark", "dpkg", "dpkg-query"];
const SBIN_PROGRAMS = ["useradd", "usermod", "userdel", "groupadd", "groupdel", "visudo", "logrotate", "blkid", "wipefs", "fdisk", "parted", "partprobe", "pvs", "vgs", "lvs", "vgdisplay", "lvdisplay", "pvcreate", "vgextend", "lvextend", "resize2fs", "xfs_growfs", "mkfs", "mkfs.ext4", "mke2fs", "mkfs.xfs", "e2fsck", "fsck", "fsck.ext4", "tune2fs", "reboot", "adduser", "dpkg-reconfigure", "nfsstat", "rpcinfo", "showmount", "modprobe", "insmod", "rmmod", "update-initramfs", "dracut", "netplan", "mdadm", "sgdisk", "ufw", "sysctl", "kdump-config", "exportfs", "sshd"];

export function findProgram(state: MachineState, name: string) {
  // A Red Hat family machine has dnf and rpm, and none of the Debian tools.
  if (state.distro === "rocky" && APT_FAMILY.includes(name)) return null;
  if (name === "dnf" || name === "yum" || name === "rpm") return state.distro === "rocky" && (state.vars.PATH?.value ?? "/usr/bin").split(":").some((dir) => dir === "/usr/bin" || dir === "/bin") ? `/usr/bin/${name}` : null;
  // With no PATH set, programs are found in the places cron looks.
  const dirs = (state.vars.PATH?.value ?? "/usr/bin:/bin").split(":");
  if (SBIN_PROGRAMS.includes(name)) return dirs.includes("/usr/sbin") ? `/usr/sbin/${name}` : null;
  if (!PROGRAMS.includes(name)) return null;
  for (const dir of dirs) {
    if (dir === SEARCH_DIR) return `${SEARCH_DIR}/${name}`;
    if (dir === "/bin") return `/bin/${name}`;
  }
  return null;
}

function pad(value: string, width: number) {
  return value.padStart(width);
}

function uptimeParts() {
  const minutes = Math.floor((CLOCK.getTime() - BOOT.getTime()) / 60_000);
  return { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), mins: minutes % 60 };
}

function dateString(utc: boolean) {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const two = (n: number) => String(n).padStart(2, "0");
  void utc;
  return `${days[CLOCK.getUTCDay()]} ${months[CLOCK.getUTCMonth()]} ${pad(String(CLOCK.getUTCDate()), 2)} ${two(CLOCK.getUTCHours())}:${two(CLOCK.getUTCMinutes())}:${two(CLOCK.getUTCSeconds())} UTC ${CLOCK.getUTCFullYear()}`;
}

/** The `date +FORMAT` conversions that scripts use most. */
function dateFormat(format: string) {
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const two = (n: number) => String(n).padStart(2, "0");
  const y = CLOCK.getUTCFullYear();
  const mo = two(CLOCK.getUTCMonth() + 1);
  const d = two(CLOCK.getUTCDate());
  const time = `${two(CLOCK.getUTCHours())}:${two(CLOCK.getUTCMinutes())}:${two(CLOCK.getUTCSeconds())}`;
  const table: Record<string, string> = { F: `${y}-${mo}-${d}`, Y: String(y), y: String(y).slice(2), m: mo, d, e: String(CLOCK.getUTCDate()).padStart(2, " "), H: two(CLOCK.getUTCHours()), M: two(CLOCK.getUTCMinutes()), S: two(CLOCK.getUTCSeconds()), T: time, A: days[CLOCK.getUTCDay()], a: days[CLOCK.getUTCDay()].slice(0, 3), B: months[CLOCK.getUTCMonth()], b: months[CLOCK.getUTCMonth()].slice(0, 3), s: String(Math.floor(CLOCK.getTime() / 1000)), Z: "UTC", "%": "%", n: "\n", j: String(Math.floor((CLOCK.getTime() - Date.UTC(y, 0, 0)) / 86_400_000)).padStart(3, "0"), u: String(CLOCK.getUTCDay() || 7), w: String(CLOCK.getUTCDay()) };
  return format.replace(/%([A-Za-z%])/g, (whole, key: string) => table[key] ?? whole);
}

/** Splits arguments into short flags, long flags and operands. Everything after `--` is an operand. */
export function parse(args: string[], shortWithValue = "") {
  const flags = new Set<string>();
  const values: Record<string, string> = {};
  const operands: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--") {
      operands.push(...args.slice(i + 1));
      break;
    }
    if (arg.startsWith("--") && arg.length > 2) flags.add(arg.slice(2).split("=")[0]);
    else if (arg.startsWith("-") && arg.length > 1 && !/^-\d+$/.test(arg)) {
      for (let j = 1; j < arg.length; j += 1) {
        const letter = arg[j];
        if (shortWithValue.includes(letter)) {
          values[letter] = arg.slice(j + 1) || args[++i] || "";
          break;
        }
        flags.add(letter);
      }
    } else operands.push(arg);
  }
  return { flags, values, operands };
}

function invalid(cmd: string, flag: string): Result {
  const text = flag.length === 1 ? `invalid option -- '${flag}'` : `unrecognized option '--${flag}'`;
  return fail(`${cmd}: ${text}\nTry '${cmd} --help' for more information.\n`, 1);
}

export function badFlag(cmd: string, flags: Set<string>, allowed: string[]): Result | null {
  for (const flag of flags) if (!allowed.includes(flag)) return invalid(cmd, flag);
  return null;
}

export function runUname(state: MachineState, args: string[]): Result {
  const { flags } = parse(args);
  const bad = badFlag("uname", flags, ["a", "all", "s", "kernel-name", "n", "nodename", "r", "kernel-release", "v", "kernel-version", "m", "machine", "p", "processor", "i", "hardware-platform", "o", "operating-system"]);
  if (bad) return bad;
  const dots = flags.has("a") || flags.has("all");
  const all = dots || flags.has("A");
  const parts: string[] = [];
  const pick = (short: string, long: string, value: string) => {
    if (all || flags.has(short) || flags.has(long)) parts.push(value);
  };
  pick("s", "kernel-name", "Linux");
  pick("n", "nodename", state.hostname);
  pick("r", "kernel-release", state.distro === "rocky" ? RPM_KERNEL : KERNEL);
  pick("v", "kernel-version", state.distro === "rocky" ? RPM_KERNEL_VERSION : KERNEL_VERSION);
  pick("m", "machine", "x86_64");
  if (all) parts.push("x86_64", "x86_64");
  else {
    pick("p", "processor", "x86_64");
    pick("i", "hardware-platform", "x86_64");
  }
  pick("o", "operating-system", "GNU/Linux");
  return ok(`${parts.length ? parts.join(" ") : "Linux"}\n`);
}

function uptime(state: MachineState, args: string[]): Result {
  const { flags } = parse(args);
  const bad = badFlag("uptime", flags, ["p", "pretty", "s", "since"]);
  if (bad) return bad;
  const { days, hours, mins } = uptimeParts();
  if (flags.has("s") || flags.has("since")) return ok("2026-12-13 04:18:00\n");
  if (flags.has("p") || flags.has("pretty")) {
    const bits = [];
    if (days) bits.push(`${days} day${days === 1 ? "" : "s"}`);
    if (hours) bits.push(`${hours} hour${hours === 1 ? "" : "s"}`);
    bits.push(`${mins} minute${mins === 1 ? "" : "s"}`);
    return ok(`up ${bits.join(", ")}\n`);
  }
  const clock = " 08:30:00";
  const up = `${days} day${days === 1 ? "" : "s"}, ${pad(String(hours), 2)}:${String(mins).padStart(2, "0")}`;
  return ok(`${clock} up ${up},  1 user,  ${loadAverage(state)}\n`);
}

function hostnamectl(state: MachineState): Result {
  const rows: [string, string][] = [
    [" Static hostname", state.hostname],
    ["       Icon name", "computer-vm"],
    ["         Chassis", "vm"],
    ["      Machine ID", "4f2c6d1e9a7b4c0e8d3f5a1b2c9e7d60"],
    ["         Boot ID", "b81d5c7a3e2f49a6a0c4d7e19f3b6a52"],
    ["  Virtualization", "kvm"],
    ["Operating System", state.distro === "rocky" ? "Rocky Linux 9.5 (Blue Onyx)" : "Ubuntu 24.04.1 LTS"],
    ["     CPE OS Name", "cpe:/o:rocky:rocky:9::baseos"],
    ["          Kernel", `Linux ${state.distro === "rocky" ? RPM_KERNEL : KERNEL}`],
    ["    Architecture", "x86-64"],
    [" Hardware Vendor", "QEMU"],
    ["  Hardware Model", "Standard PC _Q35 + ICH9, 2009_"],
  ];
  return ok(rows.filter(([k]) => state.distro === "rocky" || !k.includes("CPE")).map(([k, v]) => `${k}: ${v}`).join("\n") + "\n");
}

function humanSize(bytes: number) {
  if (bytes < 1024) return String(bytes);
  const units = ["K", "M", "G"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = Math.ceil(value * 10) / 10;
  return `${rounded >= 10 ? Math.ceil(value) : rounded.toFixed(1)}${units[unit]}`;
}

type LsOptions = { long: boolean; classify: boolean; human: boolean; inode: boolean; numeric: boolean; /** Some line in this listing has an ACL, so every line leaves room for the + column. */ aclColumn?: boolean };

function lsLine(state: MachineState, path: string, node: FsNode, name: string, opts: LsOptions) {
  let label = name;
  if (opts.classify) {
    if (node.type === "dir") label += "/";
    else if (node.type === "link") label += "@";
    else if (node.mode & 0o111) label += "*";
  }
  const prefix = opts.inode ? `${inodeOf(path, node)} ` : "";
  if (!opts.long) return `${prefix}${label}`;
  const d = new Date(node.mtime);
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
  const when = `${month} ${pad(String(d.getUTCDate()), 2)} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  const arrow = node.type === "link" ? ` -> ${node.target}` : "";
  const bytes = size(node);
  const shown = node.type === "file" && node.dev ? node.dev.replace(":", ", ") : opts.human ? humanSize(bytes) : String(bytes);
  const owner = opts.numeric ? String(idOf(state, "user", node.owner)) : node.owner;
  const group = opts.numeric ? String(idOf(state, "group", node.group)) : node.group;
  return `${prefix}${modeString(node)}${hasExtendedAcl(node) ? "+" : opts.aclColumn ? " " : ""} ${linkCount(state, path, node)} ${owner.padEnd(7)} ${group.padEnd(7)} ${pad(shown, 5)} ${when} ${label}${arrow}`;
}

function ls(state: MachineState, args: string[], piped = false): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("ls", flags, ["l", "a", "all", "F", "C", "1", "h", "human-readable", "color", "d", "A", "R", "recursive", "i", "inode", "t", "n", "numeric-uid-gid", "S"]);
  if (bad) return bad;
  const numeric = flags.has("n") || flags.has("numeric-uid-gid");
  const long = flags.has("l") || numeric;
  const dots = flags.has("a") || flags.has("all");
  const all = dots || flags.has("A");
  const baseOpts: LsOptions = { long, classify: flags.has("F"), human: flags.has("h") || flags.has("human-readable"), inode: flags.has("i") || flags.has("inode"), numeric };
  const recursive = flags.has("R") || flags.has("recursive");
  const oneLine = long || flags.has("1") || piped;
  // ls sorts its operands too, in the same order it sorts names.
  const targets = operands.length ? [...operands].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)) : ["."];
  const fileOpts: LsOptions = { ...baseOpts, aclColumn: operands.some((name) => { const node = state.nodes[resolve(state, name)]; return !!node && hasExtendedAcl(node); }) };
  let out = "";
  let err = "";
  let code = 0;

  const listDir = (display: string, dirPath: string, dirNode: FsNode, header: boolean) => {
    if (!canRead(state, dirNode)) {
      err += `ls: cannot open directory '${display}': Permission denied\n`;
      code = 2;
      return;
    }
    if (header) out += `${display}:\n`;
    const names = children(state, dirPath).map((p) => ({ path: p, name: baseName(p) }));
    const shown = names.filter((entry) => all || !entry.name.startsWith("."));
    if (flags.has("S")) shown.sort((a, b) => size(state.nodes[b.path]) - size(state.nodes[a.path]));
    const opts: LsOptions = { ...baseOpts, aclColumn: shown.some((entry) => hasExtendedAcl(state.nodes[entry.path])) || (dots && (hasExtendedAcl(dirNode) || hasExtendedAcl(state.nodes[parentOf(dirPath)] ?? dirNode))) };
    // Without execute permission on the directory, ls can list the names but cannot read each entry's details.
    const noDetails = long && !permits(state, dirNode, 1);
    const rows = shown.map((entry) => {
      if (!noDetails) return lsLine(state, entry.path, state.nodes[entry.path], entry.name, opts);
      err += `ls: cannot access '${display === "/" ? "" : display}/${entry.name}': Permission denied\n`;
      code = 2;
      return `-????????? ? ?       ?           ? ?            ? ${entry.name}`;
    });
    if (dots) {
      rows.unshift(...[".", ".."].map((n) => lsLine(state, dirPath, dirNode, n, opts)));
    }
    if (long) out += `total ${noDetails ? 0 : Math.max(0, Math.ceil(rows.length * 4))}\n`;
    out += rows.length ? (oneLine ? rows.join("\n") : rows.join("  ")) + "\n" : "";
    if (recursive) {
      for (const entry of shown) {
        const node = state.nodes[entry.path];
        if (node.type === "dir") {
          out += "\n";
          listDir(display === "/" ? `/${entry.name}` : `${display}/${entry.name}`, entry.path, node, true);
        }
      }
    }
  };

  const files: string[] = [];
  const dirs: { target: string; path: string; node: FsNode }[] = [];
  for (const target of targets) {
    const path = resolve(state, target);
    const raw = state.nodes[path];
    const found = lookup(state, path);
    if (blockedAt(state, path)) {
      err += `ls: cannot access '${target}': Permission denied\n`;
      code = 2;
      continue;
    }
    if (!raw || !found) {
      err += `ls: cannot access '${target}': No such file or directory\n`;
      code = 2;
      continue;
    }
    // A symbolic link to a directory is listed as a link in long format, unless the name ends in a slash.
    const followLink = raw.type === "link" && found.node.type === "dir" && (!long || target.endsWith("/"));
    if (flags.has("d") || (raw.type !== "dir" && !followLink && found.node.type !== "dir") || (raw.type === "link" && found.node.type === "dir" && !followLink)) {
      files.push(lsLine(state, path, raw, target, fileOpts));
    } else if (found.node.type === "dir") dirs.push({ target, path: found.path, node: found.node });
    else files.push(lsLine(state, path, raw, target, fileOpts));
  }
  if (files.length) out += files.join(oneLine ? "\n" : "  ") + "\n";
  dirs.forEach((dir, index) => {
    if (index > 0 || files.length) out += "\n";
    listDir(dir.target, dir.path, dir.node, targets.length > 1 || recursive);
  });
  return { out, err, code };
}

function cat(state: MachineState, args: string[], stdin: string | null): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("cat", flags, ["n"]);
  if (bad) return bad;
  if (!operands.length) return ok(stdin ?? "");
  let out = "";
  let err = "";
  let code = 0;
  for (const name of operands) {
    const found = lookup(state, resolve(state, name));
    if (blockedAt(state, resolve(state, name))) {
      err += `cat: ${name}: Permission denied\n`;
      code = 1;
    } else if (!found) {
      err += `cat: ${name}: No such file or directory\n`;
      code = 1;
    } else if (found.node.type === "dir") {
      err += `cat: ${name}: Is a directory\n`;
      code = 1;
    } else if (found.node.type === "file" && unreadable(state, found.path)) {
      err += `cat: ${name}: Permission denied\n`;
      code = 1;
    } else if (found.node.type === "file") out += found.node.content;
  }
  return { out, err, code };
}

function lines(text: string) {
  return text === "" ? [] : text.replace(/\n$/, "").split("\n");
}

function headTail(state: MachineState, cmd: "head" | "tail", args: string[], stdin: string | null): Result {
  const { values, operands, flags } = parse(args.map((a) => (/^-\d+$/.test(a) ? `-n${a.slice(1)}` : a)), "n");
  void flags;
  const count = Number.parseInt(values.n ?? "10", 10);
  if (Number.isNaN(count)) return fail(`${cmd}: invalid number of lines: '${values.n}'\n`);
  const text = operands.length ? readFile(state, resolve(state, operands[0])) : stdin ?? "";
  if (text === null) return fail(`${cmd}: cannot open '${operands[0]}' for reading: No such file or directory\n`);
  const rows = lines(text);
  const picked = cmd === "head" ? rows.slice(0, count) : rows.slice(Math.max(0, rows.length - count));
  return ok(picked.length ? `${picked.join("\n")}\n` : "");
}

function tr(args: string[], stdin: string | null): Result {
  const { operands } = parse(args);
  if (operands.length < 2) return fail("tr: missing operand\nTry 'tr --help' for more information.\n");
  const unescape = (s: string) => s.replace(/\\n/g, "\n").replace(/\\t/g, "\t");
  const from = unescape(operands[0]);
  const to = unescape(operands[1]);
  let out = "";
  for (const ch of stdin ?? "") {
    const index = from.indexOf(ch);
    out += index === -1 ? ch : to[Math.min(index, to.length - 1)] ?? "";
  }
  return ok(out);
}

function make(state: MachineState, cmd: "mkdir" | "touch", args: string[]): Result {
  const { flags, operands } = parse(args);
  if (!operands.length) return fail(`${cmd}: missing operand\nTry '${cmd} --help' for more information.\n`);
  let err = "";
  let out = "";
  for (const name of operands) {
    const path = resolve(state, name);
    const existing = state.nodes[path];
    const now = CLOCK.toISOString();
    if (cmd === "touch") {
      if (blockedAt(state, path)) {
        err += `touch: cannot touch '${name}': Permission denied\n`;
        continue;
      }
      if (existing) {
        if (existing.type === "file" && !permits(state, existing, 2) && state.user !== existing.owner) {
          err += `touch: cannot touch '${name}': Permission denied\n`;
          continue;
        }
        if (existing.type === "file") existing.mtime = now;
        continue;
      }
      if (state.nodes[parentOf(path)]?.type !== "dir") {
        err += `touch: cannot touch '${name}': No such file or directory\n`;
        continue;
      }
      if (!canWriteDir(state, state.nodes[parentOf(path)])) {
        err += `touch: cannot touch '${name}': Permission denied\n`;
        continue;
      }
      {
        const entry = newEntry(state, state.nodes[parentOf(path)], "other");
        state.nodes[path] = { type: "file", owner: entry.owner, group: entry.group, mode: entry.mode, mtime: now, content: "", ...(entry.acl ? { acl: entry.acl } : {}) };
      }
      continue;
    }
    if (existing && !flags.has("p")) {
      err += `mkdir: cannot create directory '${name}': File exists\n`;
      continue;
    }
    const chain: string[] = [];
    let walk = path;
    while (walk !== "/" && !state.nodes[walk]) {
      chain.unshift(walk);
      walk = parentOf(walk);
    }
    if (chain.length > 1 && !flags.has("p")) {
      err += `mkdir: cannot create directory '${name}': No such file or directory\n`;
      continue;
    }
    if (blockedAt(state, path) || !canWriteDir(state, state.nodes[parentOf(chain[0])] ?? state.nodes["/"])) {
      err += `mkdir: cannot create directory '${name}': Permission denied\n`;
      continue;
    }
    let shown = name.replace(/(.)\/+$/, "$1");
    const shownNames: string[] = [];
    for (let i = 0; i < chain.length; i += 1) {
      shownNames.unshift(shown);
      shown = shown.includes("/") ? shown.slice(0, shown.lastIndexOf("/")) : shown;
    }
    chain.forEach((dir, index) => {
      const entry = newEntry(state, state.nodes[parentOf(dir)], "dir");
      state.nodes[dir] = { type: "dir", owner: entry.owner, group: entry.group, mode: entry.mode, mtime: now, ...(entry.acl ? { acl: entry.acl } : {}) };
      if (flags.has("v") || flags.has("verbose")) out += `mkdir: created directory '${shownNames[index]}'\n`;
    });
  }
  return { out, err, code: err ? 1 : 0 };
}

/** Writes `text` to a file the way `>` and `>>` do. Returns an error message when it cannot. */
export function writeFile(state: MachineState, name: string, text: string, append: boolean): string | null {
  const path = resolve(state, name);
  if (path === "/dev/null") return null;
  const found = lookup(state, path);
  if (found?.node.type === "dir") return `bash: ${name}: Is a directory\n`;
  if (!found && state.nodes[parentOf(path)]?.type !== "dir") return `bash: ${name}: No such file or directory\n`;
  const target = found?.path ?? path;
  const node = state.nodes[target];
  if (blockedAt(state, target)) return `bash: ${name}: Permission denied\n`;
  if (node && node.type === "file") {
    if (!permits(state, node, 2)) return `bash: ${name}: Permission denied\n`;
    node.content = append ? node.content + text : text;
    if (!append) delete node.bulk;
    node.mtime = CLOCK.toISOString();
    // Hard links are names for one file: every name sees the new data.
    if (node.inode !== undefined) {
      for (const other of Object.values(state.nodes)) {
        if (other.type === "file" && other.inode === node.inode) {
          other.content = node.content;
          other.mtime = node.mtime;
        }
      }
    }
  } else {
    const dir = state.nodes[parentOf(target)];
    if (!dir || !canWriteDir(state, dir)) return `bash: ${name}: Permission denied\n`;
    const entry = newEntry(state, dir, "other");
    state.nodes[target] = { type: "file", owner: entry.owner, group: entry.group, mode: entry.mode, mtime: CLOCK.toISOString(), content: text, ...(entry.acl ? { acl: entry.acl } : {}) };
  }
  return null;
}

function describe(state: MachineState, name: string): { text: string; code: number } {
  if (state.aliases[name] !== undefined) return { text: `${name} is aliased to \`${state.aliases[name]}'`, code: 0 };
  if (BUILTINS.includes(name)) return { text: `${name} is a shell builtin`, code: 0 };
  const path = findProgram(state, name);
  if (path) return { text: `${name} is ${path}`, code: 0 };
  return { text: `bash: type: ${name}: not found`, code: 1 };
}

function shellQuote(value: string) {
  return `'${value}'`;
}

function ln(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("ln", flags, ["s", "symbolic", "f", "force", "v", "verbose"]);
  if (bad) return bad;
  const symbolic = flags.has("s") || flags.has("symbolic");
  const force = flags.has("f") || flags.has("force");
  if (!operands.length) return fail("ln: missing file operand\nTry 'ln --help' for more information.\n");
  if (operands.length === 1) return fail(`ln: missing destination file operand after '${operands[0]}'\nTry 'ln --help' for more information.\n`);
  if (operands.length > 2) {
    const last = lookup(state, resolve(state, operands[operands.length - 1]));
    if (!last || last.node.type !== "dir") return fail(`ln: target '${operands[operands.length - 1]}': No such file or directory\n`);
  }
  const dest = operands[operands.length - 1];
  const sources = operands.slice(0, -1);
  let err = "";
  for (const source of sources) {
    let linkName = dest;
    let linkPath = resolve(state, dest);
    const existing = lookup(state, linkPath);
    if (existing?.node.type === "dir") {
      linkName = `${dest.replace(/\/$/, "")}/${baseName(source.replace(/\/$/, ""))}`;
      linkPath = resolve(state, linkName);
    }
    const parent = state.nodes[parentOf(linkPath)];
    if (!parent || parent.type !== "dir") {
      err += `ln: failed to create ${symbolic ? "symbolic" : "hard"} link '${linkName}': No such file or directory\n`;
      continue;
    }
    if (!canWriteDir(state, parent)) {
      err += `ln: failed to create ${symbolic ? "symbolic" : "hard"} link '${linkName}': Permission denied\n`;
      continue;
    }
    if (state.nodes[linkPath]) {
      if (!force) {
        err += `ln: failed to create ${symbolic ? "symbolic" : "hard"} link '${linkName}': File exists\n`;
        continue;
      }
      delete state.nodes[linkPath];
    }
    if (symbolic) {
      state.nodes[linkPath] = { type: "link", owner: newEntry(state, parent, "other").owner, group: newEntry(state, parent, "other").group, mode: 0o777, mtime: CLOCK.toISOString(), target: source };
      continue;
    }
    const sourcePath = resolve(state, source);
    const raw = state.nodes[sourcePath];
    const found = lookup(state, sourcePath);
    if (!raw || !found) {
      err += `ln: failed to access '${source}': No such file or directory\n`;
      continue;
    }
    if (found.node.type === "dir") {
      err += `ln: ${source}: hard link not allowed for directory\n`;
      continue;
    }
    if (found.node.type === "file") {
      if (found.node.inode === undefined) found.node.inode = inodeOf(found.path, found.node);
      state.nodes[linkPath] = { ...found.node };
    }
  }
  return { out: "", err, code: err ? 1 : 0 };
}

function rm(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("rm", flags, ["r", "R", "recursive", "f", "force", "v", "verbose", "i", "I"]);
  if (bad) return bad;
  const force = flags.has("f") || flags.has("force");
  const recursive = flags.has("r") || flags.has("R") || flags.has("recursive");
  const verbose = flags.has("v") || flags.has("verbose");
  if (!operands.length) return force ? ok() : fail("rm: missing operand\nTry 'rm --help' for more information.\n");
  // The terminal cannot answer a question, so -i and -I show the prompt and take it as "no", like an empty stdin.
  if (flags.has("I") && !force && (operands.length > 3 || recursive)) {
    const count = operands.length === 1 ? "1 argument" : `${operands.length} arguments`;
    return { out: "", err: `rm: remove ${count}${recursive ? " recursively" : ""}? \n`, code: 0 };
  }
  let err = "";
  let out = "";
  for (const name of operands) {
    const path = resolve(state, name.replace(/(.)\/+$/, "$1"));
    const node = state.nodes[path];
    if (!node) {
      if (!force) err += `rm: cannot remove '${name}': No such file or directory\n`;
      continue;
    }
    if (node.type === "dir" && name.endsWith("/") === false && !recursive) {
      err += `rm: cannot remove '${name}': Is a directory\n`;
      continue;
    }
    if (node.type === "link" && name.endsWith("/")) {
      err += `rm: cannot remove '${name}': Is a directory\n`;
      continue;
    }
    if (node.type === "dir" && !recursive) {
      err += `rm: cannot remove '${name}': Is a directory\n`;
      continue;
    }
    const parent = state.nodes[parentOf(path)];
    if (path === "/" || blockedAt(state, path) || (parent && !canWriteDir(state, parent))) {
      err += `rm: cannot remove '${name}': Permission denied\n`;
      continue;
    }
    if (stickyBlocks(state, parent, node)) {
      err += `rm: cannot remove '${name}': Operation not permitted\n`;
      continue;
    }
    if (flags.has("i") && !force) {
      const what = node.type === "dir" ? "descend into directory" : node.type === "link" ? "remove symbolic link" : node.content === "" ? "remove regular empty file" : "remove regular file";
      err += `rm: ${what} '${name}'? \n`;
      continue;
    }
    const doomed = Object.keys(state.nodes).filter((key) => key === path || key.startsWith(`${path}/`));
    if (verbose) {
      // Contents are listed before the directory that held them, as rm -rv does.
      for (const key of doomed.sort().reverse()) {
        const shown = key === path ? name.replace(/(.)\/+$/, "$1") : `${name.replace(/\/+$/, "")}${key.slice(path.length)}`;
        out += `removed ${state.nodes[key].type === "dir" ? "directory " : ""}'${shown}'\n`;
      }
    }
    for (const key of doomed) delete state.nodes[key];
  }
  return { out, err, code: err.split("\n").some((line) => line && !line.endsWith("? ")) ? 1 : 0 };
}

function realpathCmd(state: MachineState, args: string[]): Result {
  const { operands } = parse(args);
  if (!operands.length) return fail("realpath: missing operand\nTry 'realpath --help' for more information.\n");
  let out = "";
  let err = "";
  for (const name of operands) {
    const found = lookup(state, resolve(state, name));
    if (!found) err += `realpath: ${name}: No such file or directory\n`;
    else out += `${found.path}\n`;
  }
  return { out, err, code: err ? 1 : 0 };
}

function readlink(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("readlink", flags, ["f", "canonicalize", "e", "n"]);
  if (bad) return bad;
  if (!operands.length) return { out: "", err: "", code: 1 };
  const name = operands[0];
  const path = resolve(state, name);
  const node = state.nodes[path];
  if (flags.has("f") || flags.has("canonicalize") || flags.has("e")) {
    let current = path;
    for (let hops = 0; hops < 8; hops += 1) {
      const step = state.nodes[current];
      if (step?.type !== "link") break;
      current = resolve({ ...state, cwd: parentOf(current) }, step.target);
    }
    if (!state.nodes[current] && (flags.has("e") || !state.nodes[parentOf(current)])) return { out: "", err: "", code: 1 };
    return ok(`${current}\n`);
  }
  if (!node || node.type !== "link") return { out: "", err: "", code: 1 };
  return ok(`${node.target}\n`);
}

function whereis(state: MachineState, args: string[]): Result {
  let out = "";
  for (const name of args.filter((a) => !a.startsWith("-"))) {
    const bits = [findProgram(state, name) ? `/usr/bin/${name}` : ""].filter(Boolean);
    if (state.nodes[`/usr/share/man/man1/${name}.1.gz`]) bits.push(`/usr/share/man/man1/${name}.1.gz`);
    out += `${name}:${bits.map((b) => ` ${b}`).join("")}\n`;
  }
  return ok(out);
}

// ---- find ----------------------------------------------------------------------------------

function globToRegExp(pattern: string, insensitive: boolean) {
  let source = "";
  for (const ch of pattern) {
    if (ch === "*") source += ".*";
    else if (ch === "?") source += ".";
    else source += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${source}$`, insensitive ? "i" : "");
}

/** Runs `find` against the machine. Exported so project checks can replay what the learner searched for. */
/** find without -exec, for project checks that replay a command. */
export function runFind(state: MachineState, args: string[]): Result {
  return findWith({ state, stdin: null, runChild: () => fail("find: -exec is not available here\n") }, args);
}

/** One line of find -ls: inode, size in 1K blocks, mode, links, owner, group, size, date and name. */
function findLs(state: MachineState, path: string, node: FsNode, display: string) {
  const when = new Date(node.mtime);
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][when.getUTCMonth()];
  const stamp = `${month} ${pad(String(when.getUTCDate()), 2)} ${String(when.getUTCHours()).padStart(2, "0")}:${String(when.getUTCMinutes()).padStart(2, "0")}`;
  const blocks = node.type === "link" ? 0 : Math.ceil(size(node) / 4096) * 4;
  const arrow = node.type === "link" ? ` -> ${node.target}` : "";
  return `${pad(String(inodeOf(path, node)), 8)} ${pad(String(blocks), 6)} ${modeString(node)}${hasExtendedAcl(node) ? "+" : " "}${pad(String(linkCount(state, path, node)), 2)} ${node.owner.padEnd(8)} ${node.group.padEnd(8)} ${pad(String(size(node)), 8)} ${stamp} ${display}${arrow}`;
}

function findWith(ctx: Ctx, args: string[]): Result {
  const { state } = ctx;
  const execs: { words: string[]; batch: boolean }[] = [];
  const starts: string[] = [];
  let index = 0;
  while (index < args.length && !args[index].startsWith("-") && args[index] !== "!" && args[index] !== "(") starts.push(args[index++]);
  if (!starts.length) starts.push(".");
  const tests: ((path: string, node: FsNode, depth: number) => boolean)[] = [];
  let maxDepth = Number.POSITIVE_INFINITY;
  let minDepth = 0;
  let lister = false;
  const needs = (name: string): string | null => (args[index + 1] === undefined ? `find: missing argument to \`${name}'\n` : null);
  let negate = false;
  let deleting = false;
  while (index < args.length) {
    const arg = args[index];
    const missing = needs(arg);
    const testsBefore = tests.length;
    switch (arg) {
      case "!":
      case "-not":
        negate = !negate;
        index += 1;
        continue;
      case "-group": {
        if (missing) return fail(missing);
        const group = args[index + 1];
        tests.push((_path, node) => node.group === group);
        index += 2;
        break;
      }
      case "-perm": {
        if (missing) return fail(missing);
        const match = /^([-/]?)([0-7]{1,4})$/.exec(args[index + 1]);
        if (!match) return fail(`find: Invalid mode '${args[index + 1]}'\n`);
        const wanted = Number.parseInt(match[2], 8);
        tests.push((_path, node) => {
          const mode = node.mode & 0o7777;
          return match[1] === "-" ? (mode & wanted) === wanted : match[1] === "/" ? (mode & wanted) !== 0 : mode === wanted;
        });
        index += 2;
        break;
      }
      case "-name":
      case "-iname": {
        if (missing) return fail(missing);
        const re = globToRegExp(args[index + 1], arg === "-iname");
        tests.push((path) => re.test(baseName(path)));
        index += 2;
        break;
      }
      case "-type": {
        if (missing) return fail(missing);
        const kind = args[index + 1];
        if (!["f", "d", "l"].includes(kind)) return fail(`find: Unknown argument to -type: ${kind}\n`);
        tests.push((_path, node) => (kind === "f" ? node.type === "file" : kind === "d" ? node.type === "dir" : node.type === "link"));
        index += 2;
        break;
      }
      case "-xtype": {
        if (missing) return fail(missing);
        const kind = args[index + 1];
        tests.push((path, node) => {
          const found = node.type === "link" ? lookup(state, path) : { node };
          if (kind === "l") return node.type === "link" && !found;
          if (!found) return false;
          return kind === "f" ? found.node.type === "file" : kind === "d" && found.node.type === "dir";
        });
        index += 2;
        break;
      }
      case "-size": {
        if (missing) return fail(missing);
        const match = /^([+-]?)(\d+)([cwbkMG]?)$/.exec(args[index + 1]);
        if (!match) return fail(`find: Invalid argument \`${args[index + 1]}' to -size\n`);
        const unit = { c: 1, w: 2, b: 512, k: 1024, M: 1024 ** 2, G: 1024 ** 3, "": 512 }[match[3] as "c"];
        const limit = Number(match[2]);
        tests.push((_path, node) => {
          const units = Math.ceil(size(node) / unit);
          return match[1] === "+" ? units > limit : match[1] === "-" ? units < limit : units === limit;
        });
        index += 2;
        break;
      }
      case "-mtime": {
        if (missing) return fail(missing);
        const match = /^([+-]?)(\d+)$/.exec(args[index + 1]);
        if (!match) return fail(`find: invalid argument \`${args[index + 1]}' to \`-mtime'\n`);
        const n = Number(match[2]);
        tests.push((_path, node) => {
          const days = Math.floor((CLOCK.getTime() - new Date(node.mtime).getTime()) / 86_400_000);
          return match[1] === "+" ? days > n : match[1] === "-" ? days < n : days === n;
        });
        index += 2;
        break;
      }
      case "-user": {
        if (missing) return fail(missing);
        const user = args[index + 1];
        tests.push((_path, node) => node.owner === user);
        index += 2;
        break;
      }
      case "-maxdepth":
      case "-mindepth": {
        if (missing) return fail(missing);
        const n = Number(args[index + 1]);
        if (!Number.isInteger(n) || n < 0) return fail(`find: Expected a positive decimal integer argument to ${arg}, but got \`${args[index + 1]}'\n`);
        if (arg === "-maxdepth") maxDepth = n;
        else minDepth = n;
        index += 2;
        break;
      }
      case "-print":
      case "-xdev":
      case "-mount":
        index += 1;
        break;
      case "-ls":
        lister = true;
        index += 1;
        break;
      case "-exec": {
        const words: string[] = [];
        let at = index + 1;
        while (at < args.length && args[at] !== ";" && !(args[at] === "+" && words[words.length - 1] === "{}")) words.push(args[at++]);
        if (at >= args.length) return fail("find: missing argument to `-exec'\n");
        if (!words.length) return fail("find: missing argument to `-exec'\n");
        execs.push({ words, batch: args[at] === "+" });
        index = at + 1;
        break;
      }
      case "-delete":
        deleting = true;
        index += 1;
        break;
      case "-ok":
        return fail(`find: the ${arg} action is not available in this simulator\n`);
      default:
        return fail(arg.startsWith("-") ? `find: unknown predicate \`${arg}'\n` : `find: paths must precede expression: \`${arg}'\n`);
    }
    if (negate && tests.length > testsBefore) {
      const last = tests.pop()!;
      tests.push((path, node, depth) => !last(path, node, depth));
      negate = false;
    }
  }
  let out = "";
  let err = "";
  const matched: string[] = [];
  const doomed: [string, string][] = [];
  const walk = (display: string, path: string, depth: number) => {
    const node = state.nodes[path];
    if (!node) return;
    if (depth >= minDepth && tests.every((test) => test(path, node, depth))) {
      if (deleting) doomed.push([display, path]);
      else if (execs.length) matched.push(display);
      else if (lister) out += `${findLs(state, path, node, display)}\n`;
      else out += `${display}\n`;
    }
    if (node.type !== "dir" || depth >= maxDepth) return;
    if (!canRead(state, node)) {
      err += `find: ‘${display}’: Permission denied\n`;
      return;
    }
    for (const child of children(state, path)) walk(display.endsWith("/") ? `${display}${baseName(child)}` : `${display}/${baseName(child)}`, child, depth + 1);
  };
  for (const start of starts) {
    const path = resolve(state, start);
    if (!state.nodes[path]) err += `find: ‘${start}’: No such file or directory\n`;
    else walk(start, path, 0);
  }
  let code = err ? 1 : 0;
  // -delete works from the deepest entry up, so a directory goes after what it holds.
  for (const [display, path] of doomed.reverse()) {
    const node = state.nodes[path];
    const parent = state.nodes[parentOf(path)];
    if (!node) continue;
    if (node.type === "dir" && children(state, path).length) err += `find: cannot delete ‘${display}’: Directory not empty\n`;
    else if (blockedAt(state, path) || (parent && !canWriteDir(state, parent))) err += `find: cannot delete ‘${display}’: Permission denied\n`;
    else if (stickyBlocks(state, parent, node)) err += `find: cannot delete ‘${display}’: Operation not permitted\n`;
    else {
      delete state.nodes[path];
      continue;
    }
    code = 1;
  }
  const quote = (word: string) => (/^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replace(/'/g, "'\\''")}'`);
  for (const exec of execs) {
    const runs = exec.batch ? (matched.length ? [matched] : []) : matched.map((one) => [one]);
    for (const names of runs) {
      const words = exec.words.flatMap((word) => (word === "{}" ? names : [word]));
      const result = ctx.runChild(state, words.map(quote).join(" "));
      out += result.out;
      err += result.err;
      if (result.code !== 0 && exec.batch) code = 1;
    }
  }
  return { out, err, code };
}

function tree(state: MachineState, args: string[]): Result {
  const { flags, values, operands } = parse(args, "L");
  const bad = badFlag("tree", flags, ["d", "a"]);
  if (bad) return bad;
  const levelText = values.L;
  const depthLimit = levelText === undefined ? Number.POSITIVE_INFINITY : Number.parseInt(levelText, 10);
  if (levelText !== undefined && (!Number.isInteger(depthLimit) || depthLimit < 1)) return fail("tree: Invalid level, must be greater than 0.\n", 1);
  const showFiles = !flags.has("d");
  const showHidden = flags.has("a");
  let out = "";
  let dirs = 0;
  let files = 0;
  let err = "";
  for (const target of operands.length ? operands : ["."]) {
    const path = resolve(state, target);
    const found = lookup(state, path);
    if (!found) {
      err += `${target} [error opening dir]\n`;
      continue;
    }
    out += `${target}\n`;
    const walk = (dir: string, prefix: string, depth: number) => {
      if (depth > depthLimit) return;
      const node = state.nodes[dir];
      if (node?.type !== "dir" || !canRead(state, node)) return;
      const entries = children(state, dir).filter((p) => (showHidden || !baseName(p).startsWith(".")) && (showFiles || state.nodes[p].type === "dir"));
      entries.forEach((entry, i) => {
        const last = i === entries.length - 1;
        const entryNode = state.nodes[entry];
        const arrow = entryNode.type === "link" ? ` -> ${entryNode.target}` : "";
        out += `${prefix}${last ? "└── " : "├── "}${baseName(entry)}${arrow}\n`;
        if (entryNode.type === "dir") {
          dirs += 1;
          walk(entry, `${prefix}${last ? "    " : "│   "}`, depth + 1);
        } else files += 1;
      });
    };
    if (found.node.type === "dir") walk(found.path, "", 1);
  }
  const summary = showFiles ? `${dirs} director${dirs === 1 ? "y" : "ies"}, ${files} file${files === 1 ? "" : "s"}` : `${dirs} director${dirs === 1 ? "y" : "ies"}`;
  return { out: `${out}\n${summary}\n`, err, code: err ? 2 : 0 };
}

/** env [-i] [NAME=value ...] [command]: runs a command in a changed environment, or prints the environment. */
function runEnv(ctx: Ctx, args: string[]): Result {
  const { state } = ctx;
  let clean = false;
  let index = 0;
  for (; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "-i" || arg === "--ignore-environment" || arg === "-") clean = true;
    else if (arg === "--") {
      index += 1;
      break;
    } else if (arg.startsWith("-") && arg.length > 1) return fail(`env: invalid option -- '${arg.replace(/^-+/, "")}'\nTry 'env --help' for more information.\n`, 125);
    else break;
  }
  const vars: Record<string, { value: string; exported: boolean }> = clean ? {} : Object.fromEntries(Object.entries(state.vars).filter(([, v]) => v.exported));
  for (; index < args.length; index += 1) {
    const at = args[index].indexOf("=");
    if (at <= 0) break;
    vars[args[index].slice(0, at)] = { value: args[index].slice(at + 1), exported: true };
  }
  const rest = args.slice(index);
  if (!rest.length) return ok(Object.entries(vars).map(([k, v]) => `${k}=${v.value}`).join("\n") + (Object.keys(vars).length ? "\n" : ""));
  const quote = (word: string) => (/^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replace(/'/g, "'\\''")}'`);
  const child: MachineState = JSON.parse(JSON.stringify(state));
  child.vars = vars;
  child.aliases = {};
  const result = ctx.runChild(child, rest.map(quote).join(" "));
  return result.code === 127 && result.err.includes("command not found") ? { ...result, err: `env: '${rest[0]}': No such file or directory\n`, code: 127 } : result;
}

/** printf FORMAT [ARGUMENT...]: the escapes \\n \\t \\\\ and the conversions %s and %d, reusing the format while arguments remain, as printf does. */
function runPrintf(args: string[]): Result {
  if (!args.length) return fail("printf: usage: printf format [arguments]\n", 2);
  const [format, ...values] = args;
  const unescape = (t: string) => t.replace(/\\([nt\\"'])/g, (_, c: string) => ({ n: "\n", t: "\t", "\\": "\\", '"': '"', "'": "'" })[c] ?? c);
  const uses = (format.match(/%[sd]/g) ?? []).length;
  let out = "";
  let at = 0;
  do {
    out += unescape(format).replace(/%([sd%])/g, (_, c: string) => {
      if (c === "%") return "%";
      const v = values[at++] ?? "";
      return c === "d" ? String(Number.parseInt(v, 10) || 0) : v;
    });
  } while (uses > 0 && at < values.length);
  return ok(out);
}

export function runBuiltinOrProgram(ctx: Ctx, name: string, args: string[]): Result | null {
  const { state, stdin } = ctx;
  if (state.kb) {
    const kernel = runKernelBoot(state, name, args);
    if (kernel) return kernel;
  }
  if (state.dk) {
    const full = runDiskFull(state, name, args);
    if (full) return full;
  }
  switch (name) {
    case "man":
      return runMan(args);
    case "whatis":
      return runWhatis(args);
    case "apropos":
      return runApropos(args);
    case "printf":
      return runPrintf(args);
    case "whoami":
      return ok(`${state.user}\n`);
    case "id":
      return runId(state, args);
    case "groups":
      return runGroups(state, args);
    case "getent":
      return runDnsGetent(state, args) ?? runTimeGetent(state, args) ?? runGetent(state, args);
    case "useradd":
      return runUseradd(state, args);
    case "usermod":
      return runUsermod(state, args);
    case "userdel":
      return runUserdel(state, args);
    case "groupadd":
      return runGroupadd(state, args);
    case "groupdel":
      return runGroupdel(state, args);
    case "gpasswd":
      return runGpasswd(state, args);
    case "passwd":
      return runPasswd(state, args);
    case "chage":
      return runChage(state, args);
    case "chmod":
      return runChmod(state, args);
    case "chown":
      return runChown(state, args);
    case "chgrp":
      return runChgrp(state, args);
    case "stat":
      return runStat(state, args);
    case "namei":
      return runNamei(state, args);
    case "getfacl":
      return runGetfacl(state, args);
    case "setfacl":
      return runSetfacl(state, args);
    case "umask":
      return runUmask(state, args);
    case "systemctl": {
      const result = runSystemctl(state, args);
      afterSystemctl(state, args, result);
      afterSystemctlHarden(state, args, result);
      afterSystemctlSshLab(state, args, result);
      return result;
    }
    case "systemd-analyze":
      return runSystemdAnalyze(state, args);
    case "systemd-detect-virt":
      return args.length ? fail(`systemd-detect-virt: unrecognized option '${args[0]}'\n`) : ok("kvm\n");
    case "sudo":
      return runSudo(ctx, args);
    case "dnf":
    case "yum":
      return runDnf(state, args, name);
    case "rpm":
      return runRpm(state, args);
    case "apt":
    case "apt-get":
      return runApt(state, args, name);
    case "apt-cache":
      return runAptCache(state, args);
    case "apt-mark":
      return runAptMark(state, args);
    case "dpkg":
      return runDpkg(state, args);
    case "dpkg-query":
      return runDpkgQuery(state, args);
    case "lsblk":
      return runLsblk(state, args);
    case "blkid":
      return runBlkid(state, args);
    case "wipefs":
      return runWipefs(state, args);
    case "fdisk":
      return runFdisk(state, args, stdin);
    case "parted":
      return runParted(state, args, stdin);
    case "partprobe":
      return runPartprobe(state, args);
    case "udevadm":
      return runUdevadm(state, args);
    case "dmesg":
      return runDmesg(state, args);
    case "journalctl":
      if (state.raid && args.some((a) => a === "-k" || a === "--dmesg")) return raidJournal(state);
      if (state.hw && args.some((a) => a === "-k" || a === "--dmesg")) return hwJournal(state);
      return runJournalctl(state, args);
    case "logger":
      return runLogger(state, args);
    case "du":
      return runDu(state, args);
    case "truncate":
      return runTruncate(state, args);
    case "logrotate":
      return runLogrotate(state, args);
    case "su":
      return runSu(ctx, args);
    case "visudo":
      return runVisudo(ctx, args, openEditor);
    case "hostname":
      return ok(`${state.hostname}\n`);
    case "hostnamectl":
      if (args[0] === "set-hostname") return runSetHostname(state, args.slice(1));
      return args.length && args[0] !== "status" ? fail(`Unknown command verb '${args[0]}'.\n`) : hostnamectl(state);
    case "pwd":
      return ok(`${state.cwd}\n`);
    case "date": {
      const shifted = runLocalDate(state, args);
      if (shifted) return shifted;
      const { flags, operands } = parse(args);
      if (operands.length === 1 && operands[0].startsWith("+")) return ok(`${dateFormat(operands[0].slice(1))}\n`);
      if (operands.length) return fail(`date: invalid date '${operands[0].replace(/^\+/, "")}'\n`);
      return ok(`${dateString(flags.has("u"))}\n`);
    }
    case "uname":
      return runUname(state, args);
    case "uptime":
      return uptime(state, args);
    case "who":
      return ok("student  pts/0        2026-12-16 08:02 (192.0.2.50)\n");
    case "nproc":
      return ok("2\n");
    case "tty":
      return ok("/dev/pts/0\n");
    case "cat":
      return cat(state, args, stdin);
    case "ls":
      return ls(state, args, ctx.piped);
    case "head":
    case "tail":
      return headTail(state, name, args, stdin);
    case "wc":
      return wc(state, args, stdin);
    case "grep":
    case "egrep":
    case "fgrep":
      return grep(state, args, stdin, name);
    case "cut":
      return cut(state, args, stdin);
    case "sort":
      return sort(state, args, stdin);
    case "uniq":
      return uniq(state, args, stdin);
    case "tee":
      return tee(state, args, stdin);
    case "tr":
      return tr(args, stdin);
    case "ln":
      return ln(state, args);
    case "cp":
      return cp(state, args);
    case "mv":
      return mv(state, args);
    case "rmdir":
      return rmdir(state, args);
    case "diff":
      return diff(state, args);
    case "rm":
      return rm(state, args);
    case "find":
      return findWith(ctx, args);
    case "tree":
      return tree(state, args);
    case "realpath":
      return realpathCmd(state, args);
    case "readlink":
      return readlink(state, args);
    case "whereis":
      return whereis(state, args);
    case "mkdir":
    case "touch":
      return make(state, name, args);
    case "echo": {
      let newline = true;
      const words = [...args];
      while (words[0] === "-n") {
        newline = false;
        words.shift();
      }
      return ok(words.join(" ") + (newline ? "\n" : ""));
    }
    case "cd": {
      const target = args[0] ?? "~";
      const path = target === "-" ? state.vars.OLDPWD?.value ?? state.cwd : resolve(state, target);
      const found = lookup(state, path);
      if (blockedAt(state, path)) return fail(`bash: cd: ${target}: Permission denied\n`);
      if (!found) return fail(`bash: cd: ${target}: No such file or directory\n`);
      if (found.node.type !== "dir") return fail(`bash: cd: ${target}: Not a directory\n`);
      if (!permits(state, found.node, 1)) return fail(`bash: cd: ${target}: Permission denied\n`);
      state.vars.OLDPWD = { value: state.cwd, exported: true };
      // Like bash, keep the path the learner used (a symbolic link's name) as the working directory.
      const logical = target === "-" ? path : normalize(target.startsWith("/") ? target : target === "~" || target.startsWith("~/") ? path : `${state.cwd}/${target}`);
      const shown = state.nodes[logical] ? logical : found.path;
      state.cwd = shown;
      state.vars.PWD = { value: shown, exported: true };
      return ok();
    }
    case "export": {
      for (const arg of args) {
        const eq = arg.indexOf("=");
        const key = eq === -1 ? arg : arg.slice(0, eq);
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return fail(`bash: export: \`${arg}': not a valid identifier\n`);
        const previous = state.vars[key];
        state.vars[key] = { value: eq === -1 ? previous?.value ?? "" : arg.slice(eq + 1), exported: true };
      }
      return ok();
    }
    case "printenv": {
      const exported = Object.entries(state.vars).filter(([, v]) => v.exported);
      if (!args.length) return ok(exported.map(([k, v]) => `${k}=${v.value}`).join("\n") + "\n");
      const hit = state.vars[args[0]];
      return hit?.exported ? ok(`${hit.value}\n`) : { out: "", err: "", code: 1 };
    }
    case "env":
      return runEnv(ctx, args);
    case "crontab":
      return runCrontab(state, args);
    case "at":
      return runAt(state, args, stdin);
    case "atq":
      return runAtq(state, args);
    case "atrm":
      return runAtrm(state, args);
    case "df":
      return runDf(state, args);
    case "type": {
      let out = "";
      let code = 0;
      let err = "";
      const { flags, operands } = parse(args);
      for (const arg of operands) {
        if (flags.has("a")) {
          const rows: string[] = [];
          if (state.aliases[arg] !== undefined) rows.push(`${arg} is aliased to \`${state.aliases[arg]}'`);
          if (BUILTINS.includes(arg)) rows.push(`${arg} is a shell builtin`);
          for (const dir of (state.vars.PATH?.value ?? "").split(":")) {
            if ((dir === SEARCH_DIR || dir === "/bin") && PROGRAMS.includes(arg)) rows.push(`${arg} is ${dir}/${arg}`);
          }
          if (!rows.length) {
            err += `bash: type: ${arg}: not found\n`;
            code = 1;
          } else out += rows.join("\n") + "\n";
          continue;
        }
        const d = describe(state, arg);
        if (d.code) {
          err += `${d.text}\n`;
          code = 1;
        } else out += `${d.text}\n`;
      }
      return { out, err, code };
    }
    case "which": {
      let out = "";
      let code = 0;
      for (const arg of args) {
        const path = findProgram(state, arg);
        if (path) out += `${path}\n`;
        else code = 1;
      }
      return { out, err: "", code };
    }
    case "command": {
      if (args[0] === "-v") {
        const name2 = args[1] ?? "";
        if (state.aliases[name2] !== undefined) return ok(`alias ${name2}=${shellQuote(state.aliases[name2])}\n`);
        if (BUILTINS.includes(name2)) return ok(`${name2}\n`);
        const path = findProgram(state, name2);
        return path ? ok(`${path}\n`) : { out: "", err: "", code: 1 };
      }
      return ctx.runChild(state, args.join(" "));
    }
    case "alias": {
      if (!args.length) {
        return ok(Object.entries(state.aliases).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `alias ${k}=${shellQuote(v)}`).join("\n") + "\n");
      }
      let err = "";
      for (const arg of args) {
        const eq = arg.indexOf("=");
        if (eq === -1) {
          if (state.aliases[arg] === undefined) err += `bash: alias: ${arg}: not found\n`;
        } else state.aliases[arg.slice(0, eq)] = arg.slice(eq + 1);
      }
      return { out: "", err, code: err ? 1 : 0 };
    }
    case "unalias":
      for (const arg of args) delete state.aliases[arg];
      return ok();
    case "history": {
      const count = args[0] ? Number.parseInt(args[0], 10) : state.history.length;
      if (Number.isNaN(count)) return fail(`bash: history: ${args[0]}: numeric argument required\n`);
      const start = Math.max(0, state.history.length - count);
      return ok(state.history.slice(start).map((line, i) => `${pad(String(start + i + 1), 5)}  ${line}`).join("\n") + "\n");
    }
    case "true":
      return ok();
    case "false":
      return { out: "", err: "", code: 1 };
    case "clear":
      return ok("\u001bc");
    case "source":
      return args[0] ? ok() : fail("bash: source: filename argument required\n", 2);
    case "exit":
      leaveShell(state);
      return ok("logout\n");
    case "bash":
    case "sh": {
      const at = args.indexOf("-c");
      if (at === -1 || !args[at + 1]) return ok();
      const child: MachineState = JSON.parse(JSON.stringify(state));
      child.vars = Object.fromEntries(Object.entries(state.vars).filter(([, v]) => v.exported));
      child.aliases = {};
      if (name === "sh") child.shellName = "sh";
      return ctx.runChild(child, args[at + 1]);
    }
    default:
      if (state.dns && DNS_COMMANDS.includes(name)) {
        const dns = runDnsCommand(state, name, args);
        if (dns) return dns;
      }
      if (state.net && NET_COMMANDS.includes(name)) {
        const net = runNetCommand(state, name, args);
        if (net) return net;
      }
      if (RAID_COMMANDS.includes(name)) return name === "mdadm" ? runMdadm(state, args) : runSgdisk(state, args);
      if (HW_COMMANDS.includes(name)) {
        const hw = runHardwareCommand(state, name, args);
        if (hw) return hw;
      }
      if (TIME_COMMANDS.includes(name)) {
        const clock = runTimeCommand(state, name, args);
        if (clock) return clock;
      }
      if (state.sshlab && name === "sshd") {
        const sshd = runSshdLab(state, args);
        if (sshd) return sshd;
      }
      if (state.sshlab && name === "ssh") {
        const client = runSshLab(state, args);
        if (client) return client;
      }
      if (state.harden && name === "sshd") {
        const sshd = runSshd(state, args);
        if (sshd) return sshd;
      }
      if (state.share && SHARE_COMMANDS.includes(name)) {
        const shared = runShareCommand(state, name, args, stdin);
        if (shared) return shared;
      }
      if (state.share && name === "ssh") {
        const client = runShareSsh(state, args, stdin);
        if (client) return client;
      }
      if (state.time && name === "ssh") {
        const peer = runTimeSsh(state, args);
        if (peer) return peer;
      }
      if (state.fw && FW_COMMANDS.includes(name)) {
        const fwResult = runFwCommand(ctx, name, args);
        if (fwResult) {
          afterVerifyCommand(state, name, args, fwResult);
          return fwResult;
        }
      }
      if (state.fw && name === "ssh") {
        const lab = runLabSsh(state, args);
        if (lab) return lab;
      }
      if (BACKUP_COMMANDS.includes(name)) {
        const backup = runBackupCommand(ctx, name, args);
        if (backup) return backup;
      }
      if (NFS_COMMANDS.includes(name)) {
        const nfs = runNfsCommand(ctx, name, args);
        if (nfs) return nfs;
      }
      if (MOUNT_COMMANDS.includes(name)) {
        const mounted = runMountCommand(state, name, args);
        if (mounted && name === "mount" && !args.length && state.nfs?.mounts.length) return { ...mounted, out: mounted.out + nfsMountLines(state) };
        if (mounted) return mounted;
      }
      if (LVM_COMMANDS.includes(name)) return runLvmCommand(state, name, args);
      if (LAB_COMMANDS.includes(name)) return runLabCommand(state, name, args, stdin);
      return PROC_COMMANDS.includes(name) ? runProcCommand(ctx, name, args) : null;
  }
}
