import { disksOf, syncDev } from "../disks";
import { BOOT, CLOCK, lookup } from "../fs";
import { JOURNAL_PATH, journalLine, type JournalEntry } from "../logs";
import { parseFstab } from "../mounts";
import type { Disk, MachineState, Part } from "../types";
import type { LinuxProject } from "./types";

const ROOT_UUID = "e6b1d4f8-2c7a-4b39-9d05-8f3a6c1e5b70";
const EFI_UUID = "1A2B-3C4D";
/** The real UUID of the new data filesystem on /dev/sdc1. */
const DATA_UUID = "3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c90";
/** The line in /etc/fstab lost its last character. */
const BAD_UUID = "3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c9";
const SECTORS = 50 * 2097152;

const FSTAB = `# /etc/fstab: static file system information.
#
# <file system>                            <mount point>  <type>  <options>          <dump>  <pass>
UUID=${ROOT_UUID} /              ext4    errors=remount-ro  0       1
UUID=${EFI_UUID}                             /boot/efi      vfat    umask=0077         0       1
UUID=${BAD_UUID}  /data          ext4    defaults           0       2
`;

const NOTE = `Subject: lab01 down

lab01 did not come back after the Friday patch window. The console shows text,
not a login screen, and the application team cannot reach anything.

The change record from Thursday says: "Alex added a line for the new data disk
to /etc/fstab and let the patch reboot pick it up. No test, no backup copy of
the file."

Please get it back, and fix the cause rather than bypassing it. The new data
disk is not needed for the server itself to run, but the application wants it
at /data. When it is back, write what went wrong and what you changed in
~/root-cause.txt so the next person can use it.

You are in the emergency shell. sudo works as usual. Edit files with sudo nano
or sudo vim.
Jo
`;

const at = (seconds: number): Date => new Date(BOOT.getTime() + seconds * 1000);
const entry = (seconds: number, unit: string, priority: number, ident: string, pid: number, message: string): JournalEntry => ({ time: at(seconds), unit, priority, ident, pid, message });

const JOURNAL: JournalEntry[] = [
  entry(1, "", 6, "kernel", 0, "Linux version 6.8.0-49-generic (buildd@lcy02-amd64-044) #49-Ubuntu SMP PREEMPT_DYNAMIC"),
  entry(4, "", 6, "kernel", 0, "EXT4-fs (sda2): mounted filesystem with ordered data mode. Quota mode: none."),
  entry(5, "", 6, "systemd", 1, "Reached target initrd-root-fs.target - Initrd Root File System."),
  entry(7, "", 6, "systemd", 1, "Mounting boot-efi.mount - /boot/efi..."),
  entry(7, "", 6, "systemd", 1, "Mounted boot-efi.mount - /boot/efi."),
  entry(9, "", 6, "systemd", 1, `Expecting device dev-disk-by\\x2duuid-${BAD_UUID}.device - /dev/disk/by-uuid/${BAD_UUID}...`),
  entry(99, "", 3, "systemd", 1, `dev-disk-by\\x2duuid-${BAD_UUID}.device: Job dev-disk-by\\x2duuid-${BAD_UUID}.device/start timed out.`),
  entry(99, "", 3, "systemd", 1, `Timed out waiting for device dev-disk-by\\x2duuid-${BAD_UUID}.device - /dev/disk/by-uuid/${BAD_UUID}.`),
  entry(99, "", 3, "systemd", 1, "Dependency failed for data.mount - /data."),
  entry(99, "", 3, "systemd", 1, "Dependency failed for local-fs.target - Local File Systems."),
  entry(99, "", 4, "systemd", 1, "local-fs.target: Job local-fs.target/start failed with result 'dependency'."),
  entry(99, "", 4, "systemd", 1, "Triggering OnFailure= dependencies of local-fs.target."),
  entry(100, "", 6, "systemd", 1, "Started emergency.service - Emergency Shell."),
  entry(100, "", 6, "systemd", 1, "Reached target emergency.target - Emergency Mode."),
];

const disk = (state: MachineState, name: string): Disk | undefined => disksOf(state).find((d) => d.name === name);
const data = (state: MachineState): Part | undefined => disk(state, "sdc")?.parts[0];
const rootPart = (state: MachineState): Part | undefined => disk(state, "sda")?.parts[1];

/** Commands that ran without error, as typed, without a leading sudo. */
const commands = (state: MachineState) =>
  state.log.filter((item) => item.code === 0).map((item) => item.line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/));

const text = (state: MachineState, path: string) => {
  const found = lookup(state, path);
  return found?.node.type === "file" ? found.node.content : "";
};

/** The data filesystem and the system disk were not reformatted: the cause was in the file, not the disk. */
const disksIntact = (state: MachineState) => {
  const part = data(state);
  const system = disk(state, "sda");
  return !!part && part.uuid === DATA_UUID && part.label === "appdata" && part.fsGen === undefined && !!system && system.parts.every((p) => p.fsGen === undefined);
};

const dataEntry = (state: MachineState) => {
  const found = parseFstab(state).entries.filter((item) => item.target === "/data");
  return found.length === 1 ? found[0] : null;
};

const firstGoodBoot = (state: MachineState) => (state.boots ?? []).findIndex((boot, index) => index > 0 && boot.mounted.includes("/data") && !boot.emergency);

export const recoverAServerThatWillNotBootToMultiUser: LinuxProject = {
  path: "linux-administration",
  module: "the-boot-process-and-grub",
  slug: "recover-a-server-that-will-not-boot-to-multi-user",
  ticket: {
    id: "INC-3022",
    title: "Recover a Server That Will Not Boot to Multi-User",
    priority: "Critical",
    from: "Jo Alvarez, Support Lead",
    request:
      "After last night's change, lab01 stops at an emergency prompt instead of reaching the login screen. You are in the emergency shell now. Work out which stage of the boot failed, fix the cause (do not just comment the line out), prove the fix, reboot to the normal target and leave a root cause note in ~/root-cause.txt. Jo's note is in ~/ticket-note.txt.",
    requirements: [
      "Read the boot messages to find the cause",
      "Fix the cause, not just bypass it: the data disk must come back mounted at /data",
      "Do not format or change either disk",
      "Record the root cause in ~/root-cause.txt",
    ],
  },
  tasks: [
    {
      id: "logs",
      title: "Read the messages from this boot with journalctl -b (or -xb) to see which stage failed",
      lesson: 1,
      check: (state) =>
        commands(state).some(([cmd, ...rest]) => cmd === "journalctl" && rest.some((w) => w === "--boot" || w === "-b" || /^-[a-zA-Z]*b/.test(w) || w === "-xb")),
    },
    {
      id: "devices",
      title: "Look at the real UUIDs of the disks with lsblk -f or blkid, and compare them with /etc/fstab",
      lesson: 2,
      check: (state) =>
        commands(state).some(([cmd, ...rest]) => cmd === "blkid" || (cmd === "lsblk" && rest.some((w) => w === "--fs" || /^-[a-zA-Z]*f/.test(w)))) &&
        commands(state).some(([cmd, ...rest]) => ["cat", "less", "more", "grep", "head", "tail", "nano", "vim", "vi", "sed", "findmnt"].includes(cmd) && rest.some((w) => w === "/etc/fstab" || w === "--verify")),
    },
    {
      id: "remount",
      title: "Remount the root filesystem read-write (mount -o remount,rw /) before editing anything",
      lesson: 5,
      check: (state) => !!rootPart(state)?.opts?.split(",").includes("rw") && !rootPart(state)?.opts?.split(",").includes("ro"),
    },
    {
      id: "fstab",
      title: "Correct the /data line in /etc/fstab so it uses the filesystem's real UUID, keeping the line and the other entries",
      lesson: 5,
      check: (state) => {
        const found = dataEntry(state);
        if (!found) return false;
        const { entries, errors } = parseFstab(state);
        const kept = [`UUID=${ROOT_UUID}`, `UUID=${EFI_UUID}`].every((source) => entries.some((item) => item.source === source));
        const options = found.options.split(",");
        return !errors.length && kept && found.source === `UUID=${DATA_UUID}` && found.type === "ext4" && options.includes("defaults") && disksIntact(state);
      },
    },
    {
      id: "test",
      title: "Test the file with findmnt --verify and mount -a before rebooting (no errors, the /data line is used)",
      lesson: 4,
      check: (state) => {
        const good = firstGoodBoot(state);
        const runs = (state.mountRuns ?? []).filter((run) => run.ok && run.targets.includes("/data") && (good < 0 || run.at <= good));
        const verified = commands(state).some(([cmd, ...rest]) => cmd === "findmnt" && rest.includes("--verify"));
        return runs.length > 0 && verified && !!dataEntry(state);
      },
    },
    {
      id: "reboot",
      title: "Reboot and confirm the server reaches the normal target, with /data mounted by itself",
      lesson: 4,
      check: (state) => firstGoodBoot(state) >= 0 && data(state)?.mount === "/data" && disksIntact(state),
    },
    {
      id: "note",
      title: "Write ~/root-cause.txt: what went wrong (the fstab line, its UUID) and what you changed",
      lesson: 5,
      check: (state) => {
        const note = text(state, `/home/${state.user}/root-cause.txt`).toLowerCase();
        return note.length >= 40 && note.includes("fstab") && note.includes("uuid") && note.includes("/data") && /(typo|missing|truncat|wrong|short|one character|last (character|digit))/.test(note);
      },
    },
  ],
  seed(state) {
    const now = CLOCK.toISOString();
    const file = (content: string, owner = "root", group = "root", mode = 0o644) => ({ type: "file" as const, owner, group, mode, mtime: now, content });
    const dir = (owner = "root", group = "root", mode = 0o755) => ({ type: "dir" as const, owner, group, mode, mtime: now });
    state.nodes["/etc/fstab"] = file(FSTAB);
    state.nodes[`/home/${state.user}/ticket-note.txt`] = file(NOTE, state.user, state.user);
    for (const path of ["/boot", "/boot/efi", "/data"]) state.nodes[path] ??= dir();
    state.nodes["/var/log/journal"] = dir("root", "systemd-journal", 0o2755);
    const machine = JOURNAL_PATH.split("/")[4];
    state.nodes[`/var/log/journal/${machine}`] = dir("root", "systemd-journal", 0o2755);
    state.nodes[JOURNAL_PATH] = file(JOURNAL.map(journalLine).join(""), "root", "systemd-journal", 0o640);
    // The new disk has an ext4 filesystem named appdata: its real UUID ends in 0.
    const sdc = disk(state, "sdc")!;
    sdc.table = "gpt";
    sdc.guid = "5E2A9C14-7D3B-4F68-A1C0-9B84D2E6F357";
    sdc.writes = 2;
    sdc.parts = [{ n: 1, start: 2048, end: SECTORS - 34, kind: "linux", partuuid: "7f2c9a41-0000-4b13-9a68-0d7e3b5c8f21", fstype: "ext4", fsver: "1.0", label: "appdata", uuid: DATA_UUID, avail: "47G", usePct: "1%" }];
    // Emergency mode mounts the root filesystem read-only.
    const root = rootPart(state);
    if (root) root.opts = "ro,relatime,errors=remount-ro";
    // The server has booted once since the change and stopped in emergency mode.
    state.boots = [{ mounted: ["/boot/efi"], emergency: true }];
    syncDev(state);
  },
};
