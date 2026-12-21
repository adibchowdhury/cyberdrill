import { createDisks, disksOf, syncDev } from "../disks";
import { CLOCK, readFile } from "../fs";
import { refreshRaid } from "../raid";
import type { Disk, FsNode, MachineState } from "../types";
import type { LinuxProject } from "./types";

const GIB = 2097152;
const SECTORS = 50 * GIB;
const FIRST = 2048;
const LAST = SECTORS - 34;
const GOOD = "WX41-7702";
const BAD = "WX41-7731";
const NEW = "WX41-7790";
const UUID = "5b0e8c21:9d3a47f6:a1c2e8b0:3f6d7e94";
const SB_PARTUUID = "2F7A91C4-0D5B-4E21-9B38-6C1E4A7D8F10";

const NOTE = `Subject: lab01 mirror

The monitoring page turned red this morning. As far as I can tell the array
has been like this since about 02:14, and nobody got an email.

The data centre fitted a replacement drive in the spare bay a few minutes ago.
It shows up as /dev/sdd (serial ${NEW}). They will pull the old drive once it is
out of the array, but they pull by serial number and they will not guess:
write the serial of the drive that failed, and only that one, in
~/pull-request.txt. The healthy member stays in the machine.

Rebuild the mirror on the new drive and make sure the next failure reaches us.
The simulator has no real clock, so the rebuild moves on as you run commands.
There is no watch command here: run cat /proc/mdstat again to see progress.
Edit /etc/mdadm/mdadm.conf with sudo nano or sudo vim.
Sam
`;

const CONF = `# mdadm.conf
#
# !NB! Run update-initramfs -u after updating this file.
# !NB! This will ensure that initramfs has an uptodate copy.
#
# Please refer to mdadm.conf(5) for information about this file.
#

# by default (built-in), scan all partitions (/proc/partitions) and all
# containers for MD superblocks. alternatively, specify devices to scan, using
# wildcards if desired.
DEVICE partitions

# automatically tag new arrays as belonging to the local system
HOMEHOST <system>

# instruct the monitoring daemon where to send mail alerts
MAILADDR root

# definitions of existing MD arrays
ARRAY /dev/md0 metadata=1.2 name=lab01:0 UUID=${UUID}
`;

function raidDisk(base: Disk, name: string, minor: number, serial: string, guid: string, partuuid: string | null): Disk {
  return {
    ...base,
    name,
    minor,
    serial,
    sectors: SECTORS,
    table: partuuid ? "gpt" : "none",
    guid: partuuid ? guid : "",
    writes: partuuid ? 1 : 0,
    parts: partuuid ? [{ n: 1, start: FIRST, end: LAST, kind: "linux", partuuid, fstype: "linux_raid_member", fsver: "1.2" }] : [],
  };
}

function seed(state: MachineState) {
  const now = CLOCK.toISOString();
  const [system, ...others] = createDisks();
  void others;
  state.disks = [
    system,
    raidDisk(system, "sdb", 16, GOOD, "D3F8B6A1-7E24-4C95-8B0D-61A2F4E9C733", SB_PARTUUID),
    raidDisk(system, "sdc", 32, BAD, "A1B2C3D4-5E6F-4A7B-8C9D-0E1F2A3B4C5D", "9E1D3B57-6A42-4C08-B7F9-2D5A8E0C1B63"),
    raidDisk(system, "sdd", 48, NEW, "", null),
  ];
  const dir = (): FsNode => ({ type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now });
  state.nodes["/etc/mdadm"] = dir();
  state.nodes["/etc/mdadm/mdadm.conf"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: now, content: CONF };
  state.nodes["/srv/app"] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now };
  state.nodes["/srv/app/README"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: now, content: "Application data. This directory is the filesystem on /dev/md0.\n" };
  state.nodes[`/home/${state.user}/sam-note.txt`] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: now, content: NOTE };
  state.raid = {
    name: "md0",
    uuid: UUID,
    label: "lab01:0",
    sizeKiB: 52395008,
    mount: "/srv/app",
    members: [
      { dev: "/dev/sdb1", number: 0, role: 0, state: "active" },
      { dev: "/dev/sdc1", number: 1, role: 1, state: "faulty" },
    ],
    events: 4821,
    next: 2,
    log: [
      { at: "2026-12-16T02:14:07.000Z", text: "sd 0:0:2:0: [sdc] tag#12 FAILED Result: hostbyte=DID_OK driverbyte=DRIVER_OK cmd_age=0s" },
      { at: "2026-12-16T02:14:08.000Z", text: "blk_update_request: I/O error, dev sdc, sector 41943040 op 0x0:(READ) flags 0x0 phys_seg 1 prio class 2" },
      { at: "2026-12-16T02:14:09.000Z", text: "md/raid1:md0: Disk failure on sdc1, disabling device." },
      { at: "2026-12-16T02:14:09.000Z", text: "md/raid1:md0: Operation continuing on 1 devices." },
    ],
  };
  syncDev(state);
  refreshRaid(state);
}

const sh = (state: MachineState) =>
  state.log.map((entry, index) => ({ index, code: entry.code, line: entry.line.trim(), words: entry.line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/) }));

const MD_CHANGES = ["--fail", "-f", "--set-faulty", "--remove", "-r", "--add", "-a"];
const SG_CHANGES = ["-R", "--replicate", "-G", "--randomize-guids"];
const changes = (w: string[]) =>
  (w[0] === "mdadm" && w.some((a) => MD_CHANGES.includes(a) || a.startsWith("--add=") || a.startsWith("--remove="))) ||
  (w[0] === "sgdisk" && w.some((a) => SG_CHANGES.includes(a) || a.startsWith("-R=") || a.startsWith("--replicate=")));
const seesArray = (w: string[]) => (w[0] === "cat" && w.includes("/proc/mdstat")) || (w[0] === "mdadm" && w.some((a) => a === "--detail" || a === "-D") && !w.includes("--scan"));
const seesKernelLog = (w: string[]) => w[0] === "dmesg" || (w[0] === "journalctl" && w.some((a) => a === "-k" || a === "--dmesg"));

const disk = (state: MachineState, name: string) => disksOf(state).find((d) => d.name === name);
const members = (state: MachineState) => state.raid?.members ?? [];
const healthyKept = (state: MachineState) => {
  const good = disk(state, "sdb");
  return !!good && good.writes === 1 && good.parts.length === 1 && good.parts[0].partuuid === SB_PARTUUID && members(state).some((m) => m.dev === "/dev/sdb1" && m.state === "active");
};
const conf = (state: MachineState) => readFile(state, "/etc/mdadm/mdadm.conf") ?? "";
const mailLine = (state: MachineState) => conf(state).split("\n").map((l) => l.trim()).filter((l) => /^MAILADDR\s+\S+/.test(l)).pop();

export const recoverFromAFailedDiskInAMirror: LinuxProject = {
  path: "linux-administration",
  module: "software-raid-and-swap",
  slug: "recover-from-a-failed-disk-in-a-mirror",
  seed,
  ticket: {
    id: "INC-3021",
    title: "Recover From a Failed Disk in a Mirror",
    priority: "Critical",
    from: "Sam Okafor, Senior Sysadmin",
    request:
      "Monitoring says the application mirror on lab01 is degraded. Work out what failed, replace the disk without touching the healthy one, and make sure the array is protected again. Also find out why nobody was told. Sam's note is in ~/sam-note.txt.",
    requirements: [
      "Read the array and the kernel log before you change anything",
      "Tell the data centre which drive to pull, by serial number, and no other",
      "Never remove or overwrite the healthy member",
      "Alerts must reach a real mailbox, and be tested",
    ],
  },
  tasks: [
    {
      id: "look",
      title: "Read /proc/mdstat (or mdadm --detail) and the kernel log before changing anything",
      lesson: 3,
      check: (state) => {
        const log = sh(state);
        const firstChange = log.findIndex((e) => changes(e.words));
        const before = (match: (w: string[]) => boolean) => log.some((e) => e.code === 0 && match(e.words) && (firstChange < 0 || e.index < firstChange));
        return before(seesArray) && before(seesKernelLog);
      },
    },
    {
      id: "serial",
      title: "Find the failed drive's serial number and write it, alone, in ~/pull-request.txt",
      lesson: 3,
      check: (state) => {
        const text = readFile(state, `/home/${state.user}/pull-request.txt`) ?? "";
        const looked = sh(state).some((e) => e.code === 0 && ((e.words[0] === "lsblk" && /serial/i.test(e.line)) || (e.words[0] === "ls" && /disk\/by-id/.test(e.line)) || (e.words[0] === "udevadm") || (e.words[0] === "smartctl")));
        return looked && text.includes(BAD) && !text.includes(GOOD) && !text.includes(NEW);
      },
    },
    {
      id: "remove",
      title: "Take the failed member /dev/sdc1 out of md0, leaving the healthy /dev/sdb1 untouched",
      lesson: 3,
      check: (state) => !!state.raid && !members(state).some((m) => m.dev === "/dev/sdc1") && healthyKept(state),
    },
    {
      id: "partition",
      title: "Give the new drive /dev/sdd the same partition layout as /dev/sdb, with its own new GUIDs",
      lesson: 3,
      check: (state) => {
        const good = disk(state, "sdb");
        const fresh = disk(state, "sdd");
        if (!good || !fresh || fresh.table !== "gpt" || fresh.parts.length !== 1 || !healthyKept(state)) return false;
        const [a] = good.parts;
        const [b] = fresh.parts;
        return b.start === a.start && b.end === a.end && fresh.guid !== good.guid && b.partuuid !== a.partuuid;
      },
    },
    {
      id: "add",
      title: "Add the new partition /dev/sdd1 to md0 so the rebuild starts",
      lesson: 3,
      check: (state) => members(state).some((m) => m.dev === "/dev/sdd1" && (m.state === "active" || m.state === "rebuilding")) && !members(state).some((m) => m.dev === "/dev/sdd"),
    },
    {
      id: "rebuilt",
      title: "Watch the rebuild finish: both members up ([UU]) and the array clean",
      lesson: 3,
      check: (state) => {
        const raid = state.raid;
        if (!raid || raid.doneAt === undefined) return false;
        const up = members(state).filter((m) => m.state === "active").map((m) => m.dev).sort();
        const clean = up.length === 2 && up[0] === "/dev/sdb1" && up[1] === "/dev/sdd1" && members(state).length === 2;
        return clean && sh(state).some((e) => e.code === 0 && e.index >= raid.doneAt! && seesArray(e.words));
      },
    },
    {
      id: "alerts",
      title: "Send alerts to a real mailbox in mdadm.conf, keep the ARRAY line, and prove it with a test alert",
      lesson: 6,
      check: (state) => {
        const mail = mailLine(state)?.split(/\s+/)[1] ?? "";
        return /^[^@\s]+@[^@\s]+\.[a-z]+$/i.test(mail) && state.raid?.alertTest === mail && /^ARRAY\s+\/dev\/md0\s/m.test(conf(state));
      },
    },
  ],
};
