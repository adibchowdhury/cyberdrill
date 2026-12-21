import { fail, ok } from "./commands";
import type { Result } from "./commands";
import { disksOf, guid, partName, syncDev } from "./disks";
import { BOOT, CLOCK } from "./fs";
import type { Disk, MachineState, Part, RaidMember, RaidState } from "./types";

/**
 * Software RAID: mdadm for one RAID 1 array, /proc/mdstat, the array's block device, sgdisk (print, replicate and
 * randomize GUIDs) and the kernel messages about the array. State is plain data (`state.raid`). The members are
 * partitions of the simulated disks. A rebuild starts when a member is added and finishes after a few more commands:
 * the simulator has no clock, so each command the learner runs counts as time passing.
 */

export const RAID_COMMANDS = ["mdadm", "sgdisk"];

const isRoot = (state: MachineState) => state.user === "root";
/** Commands (log entries) a rebuild takes: each one is a quarter of the work. */
const REBUILD_STEPS = 6;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const stamp = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
};
const human = (iso: string) => {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const d = new Date(iso);
  return `${days[d.getUTCDay()]} ${stamp(iso)} ${d.getUTCFullYear()}`;
};

// ---- state ---------------------------------------------------------------------------------

const shortName = (dev: string) => dev.replace(/^\/dev\//, "");
const active = (raid: RaidState) => raid.members.filter((m) => m.state === "active");
const faulty = (raid: RaidState) => raid.members.filter((m) => m.state === "faulty");
const rebuilding = (raid: RaidState) => raid.members.find((m) => m.state === "rebuilding");
const roles = 2;

function note(state: MachineState, text: string) {
  const raid = state.raid!;
  raid.log.push({ at: new Date(CLOCK.getTime() + state.log.length * 20_000).toISOString(), text });
}

/** Rebuild progress in percent, from the commands that ran since the member was added. */
function progress(state: MachineState) {
  const raid = state.raid!;
  if (raid.rebuildFrom === undefined) return 100;
  const steps = Math.max(0, state.log.length - raid.rebuildFrom);
  return Math.min(100, steps * (100 / REBUILD_STEPS));
}

const sectorsOf = (state: MachineState, dev: string) => {
  const name = shortName(dev);
  for (const disk of disksOf(state)) {
    if (disk.name === name) return { disk, sectors: disk.sectors };
    const part = disk.parts.find((p) => partName(disk, p) === name);
    if (part) return { disk, part, sectors: part.end - part.start + 1 };
  }
  return null;
};

/** Brings the array up to date with the commands that have run: finishes a rebuild, drops members whose partition is gone, rewrites /proc/mdstat. */
export function refreshRaid(state: MachineState) {
  const raid = state.raid;
  if (!raid) return;
  for (const m of raid.members) {
    if (m.state !== "faulty" && !sectorsOf(state, m.dev)?.part && m.dev.match(/\d$/)) {
      m.state = "faulty";
      note(state, `md/raid1:${raid.name}: Disk failure on ${shortName(m.dev)}, disabling device.`);
    }
  }
  const target = rebuilding(raid);
  if (target && raid.rebuildFrom !== undefined && progress(state) >= 100) {
    target.state = "active";
    raid.rebuildFrom = undefined;
    raid.doneAt = state.log.length;
    raid.events += 1;
    note(state, `md: ${raid.name}: recovery done.`);
    note(state, `md/raid1:${raid.name}: redundancy restored.`);
  }
  const now = CLOCK.toISOString();
  state.nodes["/dev/md0"] = { type: "file", owner: "root", group: "disk", mode: 0o660, mtime: now, content: "", dev: "9:0" };
  state.nodes["/proc/mdstat"] = { type: "file", owner: "root", group: "root", mode: 0o444, mtime: now, content: mdstat(state) };
}

function mdstat(state: MachineState) {
  const raid = state.raid!;
  const list = [...raid.members].sort((a, b) => a.number - b.number);
  const names = list.map((m) => `${shortName(m.dev)}[${m.number}]${m.state === "faulty" ? "(F)" : m.state === "spare" ? "(S)" : ""}`).reverse();
  const ups = active(raid).length;
  let slots = "";
  for (let r = 0; r < roles; r += 1) slots += active(raid).some((m) => m.role === r) ? "U" : "_";
  const body: string[] = [];
  const mine = rebuilding(raid);
  const head = ups === 0 ? "inactive" : "active raid1";
  body.push(`${raid.name} : ${head} ${names.join(" ")}`);
  body.push(`      ${raid.sizeKiB} blocks super 1.2 [${roles}/${ups}] [${slots}]`);
  if (mine) {
    const pct = Math.max(2.4, progress(state));
    const done = Math.floor((raid.sizeKiB * pct) / 100);
    const bar = "=".repeat(Math.floor(pct / 5)) + ">" + ".".repeat(Math.max(0, 19 - Math.floor(pct / 5)));
    const left = ((100 - pct) / 100) * 3.3;
    body.push(`      [${bar.slice(0, 20)}]  recovery = ${pct.toFixed(1)}% (${done}/${raid.sizeKiB}) finish=${left.toFixed(1)}min speed=221184K/sec`);
  }
  body.push("      bitmap: 1/1 pages [4KB], 65536KB chunk");
  return `Personalities : [raid1]\n${body.join("\n")}\n\nunused devices: <none>\n`;
}

// ---- lsblk -----------------------------------------------------------------------------------

/** The md device a partition belongs to, for lsblk to draw under it. Failed members are no longer attached. */
export function raidHolder(state: MachineState, dev: string) {
  const raid = state.raid;
  if (!raid) return null;
  const member = raid.members.find((m) => m.dev === dev);
  if (!member || member.state === "faulty") return null;
  const bytes = raid.sizeKiB * 1024;
  return { name: raid.name, bytes, mount: raid.mount, uuid: raid.uuid, level: "raid1" };
}

// ---- kernel log -------------------------------------------------------------------------------

const baseLog = (state: MachineState) => [
  { at: BOOT.toISOString(), text: "md/raid1:md0: active with 2 out of 2 mirrors" },
  { at: BOOT.toISOString(), text: "md0: detected capacity change from 0 to 107292688384" },
  ...(state.raid?.log ?? []),
];

export function raidJournal(state: MachineState): Result {
  if (!isRoot(state)) return ok("Hint: You are currently not seeing messages from other users and the system.\n      Users in groups 'adm', 'systemd-journal' can see all messages.\n      Pass -q to turn off this notice.\n-- No entries --\n");
  return ok(baseLog(state).map((l) => `${stamp(l.at)} ${state.hostname} kernel: ${l.text}`).join("\n") + "\n");
}

export function raidDmesg(state: MachineState, args: string[]): Result {
  const showDates = args.some((a) => a === "-T" || a === "--ctime" || (/^-[A-Za-z]+$/.test(a) && a.includes("T")));
  const bad = args.find((a) => a.startsWith("-") && !/^-[A-Za-z]+$/.test(a) && !["--ctime", "--human", "--nopager"].includes(a));
  if (bad) return fail(`dmesg: unrecognized option '${bad}'\nTry 'dmesg --help' for more information.\n`);
  const lines = baseLog(state).map((l) => {
    if (showDates) return `[${human(l.at)}] ${l.text}`;
    const secs = (new Date(l.at).getTime() - BOOT.getTime()) / 1000;
    return `[${secs.toFixed(6).padStart(12)}] ${l.text}`;
  });
  return ok(lines.join("\n") + "\n");
}

// ---- mdadm ------------------------------------------------------------------------------------

const GIB = (kib: number) => (kib / 1024 / 1024).toFixed(2);
const GB = (kib: number) => ((kib * 1024) / 1e9).toFixed(2);

function arrayState(state: MachineState) {
  const raid = state.raid!;
  const ups = active(raid).length;
  if (ups === 0) return "failed";
  const parts: string[] = ["clean"];
  if (ups < roles) parts.push("degraded");
  if (rebuilding(raid)) parts.push("recovering");
  return `${parts.join(", ")} `;
}

function detail(state: MachineState): Result {
  const raid = state.raid!;
  const mine = rebuilding(raid);
  const spare = raid.members.filter((m) => m.state === "spare").length + (mine ? 1 : 0);
  const rows: string[] = [];
  const sorted = [...raid.members].sort((a, b) => a.number - b.number);
  const line = (n: string, major: number, minor: number, role: string, st: string, dev: string) =>
    `${n.padStart(8)}${String(major).padStart(8)}${String(minor).padStart(9)}${role.padStart(9)}      ${st}${dev ? `   ${dev}` : ""}`;
  const minorOf = (dev: string) => {
    const found = sectorsOf(state, dev);
    return found ? found.disk.minor + (found.part?.n ?? 0) : 0;
  };
  for (const role of [0, 1]) {
    const m = sorted.find((x) => x.role === role && x.state !== "faulty");
    if (m) rows.push(line(String(m.number), 8, minorOf(m.dev), String(role), m.state === "rebuilding" ? "spare rebuilding" : "active sync", m.dev));
    else rows.push(line("-", 0, 0, String(role), "removed", ""));
  }
  for (const m of sorted.filter((x) => x.state === "faulty")) rows.push(line(String(m.number), 8, minorOf(m.dev), "-", "faulty", m.dev));
  for (const m of sorted.filter((x) => x.state === "spare")) rows.push(line(String(m.number), 8, minorOf(m.dev), "-", "spare", m.dev));
  const out = [
    `/dev/${raid.name}:`,
    "           Version : 1.2",
    "     Creation Time : Mon Dec  7 10:14:22 2026",
    "        Raid Level : raid1",
    `        Array Size : ${raid.sizeKiB} (${GIB(raid.sizeKiB)} GiB ${GB(raid.sizeKiB)} GB)`,
    `     Used Dev Size : ${raid.sizeKiB} (${GIB(raid.sizeKiB)} GiB ${GB(raid.sizeKiB)} GB)`,
    "      Raid Devices : 2",
    `     Total Devices : ${raid.members.length}`,
    "       Persistence : Superblock is persistent",
    "",
    "     Intent Bitmap : Internal",
    "",
    `       Update Time : ${human(raid.log.length ? raid.log[raid.log.length - 1].at : CLOCK.toISOString())}`,
    `             State : ${arrayState(state)}`,
    `    Active Devices : ${active(raid).length}`,
    `   Working Devices : ${active(raid).length + spare}`,
    `    Failed Devices : ${faulty(raid).length}`,
    `     Spare Devices : ${spare}`,
    "",
    "Consistency Policy : bitmap",
    "",
    ...(mine ? [`    Rebuild Status : ${Math.floor(progress(state))}% complete`, ""] : []),
    `              Name : ${raid.label}  (local to host ${state.hostname})`,
    `              UUID : ${raid.uuid}`,
    `            Events : ${raid.events}`,
    "",
    "    Number   Major   Minor   RaidDevice State",
    ...rows,
  ];
  return ok(out.join("\n") + "\n");
}

const MD_USAGE = "Usage: mdadm --help\n  for help\n";

export function runMdadm(state: MachineState, args: string[]): Result {
  const raid = state.raid;
  if (!raid) return fail("mdadm: No arrays found in /proc/mdstat\n", 1);
  refreshRaid(state);
  if (!args.length) return fail(`mdadm: No command given.\n${MD_USAGE}`, 2);
  let mode = "";
  let scan = false;
  let test = false;
  let oneshot = false;
  let array = "";
  const ops: { op: string; dev: string }[] = [];
  let current = "";
  const modeOf = (a: string) => ({ "--detail": "detail", "-D": "detail", "--monitor": "monitor", "--follow": "monitor", "-F": "monitor", "--examine": "examine", "-E": "examine", "--create": "create", "-C": "create", "--assemble": "assemble", "-A": "assemble", "--grow": "grow", "-G": "grow", "--stop": "stop", "-S": "stop", "--manage": "manage", "--version": "version", "-V": "version" } as Record<string, string>)[a] ?? "";
  for (const arg of args) {
    if (arg.startsWith("-")) {
      const name = arg.split("=")[0];
      const kind = modeOf(name);
      if (kind) {
        mode ||= kind;
        current = "";
      } else if (name === "--scan" || name === "-s") scan = true;
      else if (name === "--test" || name === "-t") test = true;
      else if (name === "--oneshot" || name === "-1") oneshot = true;
      else if (["--fail", "-f", "--set-faulty"].includes(name)) current = "fail";
      else if (["--remove", "-r"].includes(name)) current = "remove";
      else if (["--add", "-a"].includes(name)) current = "add";
      else if (/^-[a-zA-Z]{2,}$/.test(arg) && !arg.startsWith("--")) {
        // Combined short options such as -Fs1t or -Ds.
        for (const ch of arg.slice(1)) {
          if (ch === "F") mode ||= "monitor";
          else if (ch === "D") mode ||= "detail";
          else if (ch === "s") scan = true;
          else if (ch === "t") test = true;
          else if (ch === "1") oneshot = true;
        }
      } else return fail(`mdadm: unrecognized option '${arg}'\n${MD_USAGE}`, 2);
      continue;
    }
    if (/^\/dev\/md\d+$/.test(arg) && !array) array = arg;
    else if (current) ops.push({ op: current, dev: arg });
    else if (!array && arg.startsWith("/dev/")) array = arg;
  }
  const needsRoot = (what: string) => (isRoot(state) ? null : fail(`mdadm: ${what}: Permission denied\n`, 1));
  if (mode === "version") return ok("mdadm - v4.3 - 2024-02-15 - Ubuntu 4.3-1ubuntu2\n");
  if (mode === "monitor") {
    const denied = needsRoot("must be super-user to perform this action");
    if (denied) return fail("mdadm: must be super-user to perform this action\n", 1);
    if (!scan && !array) return fail("mdadm: Monitor mode requires --scan or a device\n", 1);
    const conf = state.nodes["/etc/mdadm/mdadm.conf"];
    const text = conf && conf.type === "file" ? conf.content : "";
    const mail = text.split("\n").map((l) => l.trim()).filter((l) => /^MAILADDR\s+\S+/.test(l)).pop();
    const program = text.split("\n").map((l) => l.trim()).find((l) => /^PROGRAM\s+\S+/.test(l));
    if (!mail && !program) return fail("mdadm: No mail address or alert command - not monitoring.\n", 1);
    if (!test) return fail("mdadm: monitoring in the background is not available in this simulator; run it with --oneshot --test to send a test alert\n", 1);
    if (!oneshot) return fail("mdadm: use --oneshot with --test in this simulator, so the command can finish\n", 1);
    raid.alertTest = mail ? mail.split(/\s+/)[1] : "program";
    return ok("");
  }
  if (mode === "detail") {
    if (scan && !array) return ok(isRoot(state) ? `ARRAY /dev/${raid.name} metadata=1.2 name=${raid.label} UUID=${raid.uuid}\n` : "");
    if (!array) return fail("mdadm: No devices given.\n", 1);
    const denied = needsRoot(`cannot open ${array}`);
    if (denied) return denied;
    if (array !== `/dev/${raid.name}`) return fail(`mdadm: cannot open ${array}: No such file or directory\n`, 1);
    if (scan) return ok(`ARRAY /dev/${raid.name} metadata=1.2 name=${raid.label} UUID=${raid.uuid}\n`);
    return detail(state);
  }
  if (mode === "examine" || mode === "create" || mode === "assemble" || mode === "grow" || mode === "stop") {
    return fail(`mdadm: --${mode} is not available in this simulator. This project is about replacing a failed member: use --detail, --fail, --remove and --add\n`, 1);
  }
  if (!array && !ops.length) return fail(`mdadm: No command given.\n${MD_USAGE}`, 2);
  if (!ops.length) return fail(`mdadm: ${array}: nothing to do. Give --fail, --remove or --add, or use --detail to look\n`, 2);
  if (array !== `/dev/${raid.name}`) return fail(`mdadm: error opening ${array || "(no array)"}: No such file or directory\n`, 1);
  const denied = needsRoot(`error opening ${array}`);
  if (denied) return denied;
  let out = "";
  let err = "";
  let code = 0;
  for (const { op, dev } of ops) {
    const targets = dev === "failed" && op === "remove" ? faulty(raid).map((m) => m.dev) : [dev];
    if (dev === "failed" && !targets.length) continue;
    for (const target of targets) {
      const member = raid.members.find((m) => m.dev === target);
      if (op === "fail") {
        if (!member) {
          err += `mdadm: set device faulty failed for ${target}:  No such device\n`;
          code = 1;
        } else if (member.state === "active" && active(raid).length === 1) {
          err += `mdadm: set device faulty failed for ${target}:  Device or resource busy\n`;
          code = 1;
        } else {
          if (member.state !== "faulty") {
            member.state = "faulty";
            raid.events += 1;
            note(state, `md/raid1:${raid.name}: Disk failure on ${shortName(target)}, disabling device.`);
          }
          out += `mdadm: set ${target} faulty in /dev/${raid.name}\n`;
        }
      } else if (op === "remove") {
        if (!member) {
          err += `mdadm: hot remove failed for ${target}: No such file or directory\n`;
          code = 1;
        } else if (member.state === "active" || member.state === "rebuilding") {
          err += `mdadm: hot remove failed for ${target}: Device or resource busy\n`;
          code = 1;
        } else {
          raid.members = raid.members.filter((m) => m !== member);
          raid.events += 1;
          out += `mdadm: hot removed ${target} from /dev/${raid.name}\n`;
        }
      } else if (op === "add") {
        const found = sectorsOf(state, target);
        if (!found) {
          err += `mdadm: Cannot open ${target}: No such file or directory\n`;
          code = 1;
        } else if (member) {
          err += `mdadm: Cannot open ${target}: Device or resource busy\n`;
          code = 1;
        } else if (found.part?.mount || (!found.part && found.disk.parts.some((p) => p.mount))) {
          err += `mdadm: Cannot open ${target}: Device or resource busy\n`;
          code = 1;
        } else if (found.sectors < raid.sizeKiB * 2) {
          err += `mdadm: ${target} not large enough to join array\n`;
          code = 1;
        } else {
          const free = [0, 1].find((r) => !raid.members.some((m) => m.role === r && m.state !== "faulty"));
          const number = raid.next;
          raid.next += 1;
          raid.events += 1;
          if (free !== undefined && !rebuilding(raid)) {
            raid.members.push({ dev: target, number, role: free, state: "rebuilding" });
            raid.rebuildFrom = state.log.length + 1;
            note(state, `md: recovery of RAID array ${raid.name}`);
          } else raid.members.push({ dev: target, number, role: -1, state: "spare" });
          out += `mdadm: added ${target}\n`;
        }
      }
    }
  }
  refreshRaid(state);
  return { out, err, code };
}

// ---- sgdisk -----------------------------------------------------------------------------------

const iec = (sectors: number) => `${(sectors / 2097152).toFixed(1)} GiB`;

function sgdiskPrint(disk: Disk): Result {
  if (disk.table !== "gpt") return fail(`Creating new GPT entries in memory.\nDisk /dev/${disk.name}: ${disk.sectors} sectors, ${iec(disk.sectors)}\n`, 0);
  const last = disk.sectors - 34;
  const lines = [
    `Disk /dev/${disk.name}: ${disk.sectors} sectors, ${iec(disk.sectors)}`,
    `Model: ${disk.model.padEnd(16)}`,
    "Sector size (logical/physical): 512/512 bytes",
    `Disk identifier (GUID): ${disk.guid}`,
    "Partition table holds up to 128 entries",
    "Main partition table begins at sector 2 and ends at sector 33",
    `First usable sector is 34, last usable sector is ${last}`,
    "Partitions will be aligned on 2048-sector boundaries",
    `Total free space is ${last - 33 - disk.parts.reduce((n, p) => n + p.end - p.start + 1, 0)} sectors`,
    "",
    "Number  Start (sector)    End (sector)  Size       Code  Name",
    ...disk.parts.map((p) => `${String(p.n).padStart(4)}${String(p.start).padStart(15)}${String(p.end).padStart(15)}   ${iec(p.end - p.start + 1).padEnd(10)} ${p.kind === "efi" ? "EF00" : p.fstype === "linux_raid_member" ? "FD00" : "8300"}  ${p.name ?? ""}`),
  ];
  return ok(lines.join("\n") + "\n");
}

export function runSgdisk(state: MachineState, args: string[]): Result {
  if (!args.length) return fail("Usage: sgdisk [OPTION...] <device>\n  Type sgdisk -h or --help for more information\n", 1);
  const disks = disksOf(state);
  const find = (dev: string) => disks.find((d) => `/dev/${d.name}` === dev);
  let replicate: string | null = null;
  let randomize = false;
  let printIt = false;
  const rest: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-R" || arg === "--replicate") replicate = args[++i] ?? "";
    else if (arg.startsWith("-R=") || arg.startsWith("--replicate=")) replicate = arg.split("=")[1];
    else if (arg === "-G" || arg === "--randomize-guids") randomize = true;
    else if (arg === "-p" || arg === "--print") printIt = true;
    else if (arg.startsWith("-")) return fail(`sgdisk: ${arg} is not available in this simulator. Use -p to print, -R to replicate a table and -G to randomize the GUIDs\n`, 1);
    else rest.push(arg);
  }
  if (replicate !== null && randomize) return fail("sgdisk: run the replicate (-R) and the GUID change (-G) as two commands in this simulator\n", 1);
  const device = rest[rest.length - 1];
  if (!device) return fail("Error: No device specified\n", 1);
  const subject = find(device);
  const unreadable = (dev: string) => `Problem opening ${dev} for reading! Are you root?\n`;
  if (!isRoot(state)) return fail(unreadable(replicate ?? device) + "Problem opening '' for writing! Program will now terminate.\nWarning! MBR not overwritten! Are you root?\n", 4);
  if (replicate !== null) {
    const target = find(replicate);
    if (!target) return fail(`Problem opening ${replicate} for reading! Are you root?\n`, 4);
    if (!subject) return fail(`Problem opening ${device} for reading! Are you root?\n`, 4);
    if (target === subject) return fail("Error: source and target disks are the same\n", 1);
    if (target.sectors < subject.sectors) return fail(`Error: the target disk (${replicate}) is smaller than the source (${device})\n`, 1);
    target.table = subject.table;
    target.guid = subject.guid;
    target.parts = subject.parts.map((p) => ({ n: p.n, start: p.start, end: p.end, kind: p.kind, name: p.name, partuuid: p.partuuid }));
    target.writes += 1;
    syncDev(state);
    refreshRaid(state);
    return ok("The operation has completed successfully.\n");
  }
  if (!subject) return fail(`Problem opening ${device} for reading! Are you root?\n`, 4);
  if (randomize) {
    if (subject.table !== "gpt") return fail("Creating new GPT entries in memory.\nThe operation has completed successfully.\n", 0);
    subject.writes += 1;
    subject.guid = guid(`${subject.name}:${subject.serial}:${subject.writes}`);
    for (const p of subject.parts) p.partuuid = guid(`${subject.name}:${p.n}:${subject.writes}`);
    syncDev(state);
    return ok("The operation has completed successfully.\n");
  }
  if (printIt) return sgdiskPrint(subject);
  return fail("sgdisk: nothing to do. Use -p, -R or -G\n", 1);
}

// ---- helpers for projects ------------------------------------------------------------------------

export const raidMembers = (state: MachineState): RaidMember[] => state.raid?.members ?? [];
export const raidProgress = progress;
export type { Part };
