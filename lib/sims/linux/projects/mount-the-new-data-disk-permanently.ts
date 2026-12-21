import { disksOf } from "../disks";
import { CLOCK } from "../fs";
import { fstabText, readFstab } from "../mounts";
import type { Disk, MachineState, Part } from "../types";
import type { LinuxProject } from "./types";

const MOUNT = "/data";
const ACCOUNT = "appuser";
const ORIGINAL_FSTAB = `# /etc/fstab: static file system information.
# <file system>                           <mount point>  <type>  <options>          <dump>  <pass>
UUID=e6b1d4f8-2c7a-4b39-9d05-8f3a6c1e5b70  /              ext4    errors=remount-ro  0       1
UUID=1A2B-3C4D                             /boot/efi      vfat    umask=0077         0       1
UUID=3c9a7f52-8d1e-4a6b-b2c4-91e0d5a8f367  /srv/archive   ext4    defaults           0       2
`;
const NOTE = `Hi,

The vendor wants the application's files on a separate volume mounted at /data,
and it must come back by itself after a reboot, because lab01 patches itself on
Sundays. The app runs as appuser and must be able to write there.

The archive disk must not be touched, and if the new disk is ever missing I
would rather the server still came up than sat at an emergency prompt.

The new disk (sdc) is already partitioned. Thanks, Dana
`;

const GIB = 2097152;

function seed(state: MachineState) {
  const now = CLOCK.toISOString();
  const disks = disksOf(state);
  const sdc = disks.find((disk) => disk.name === "sdc")!;
  sdc.table = "gpt";
  sdc.guid = "5E8A2C41-7B3D-4F96-A0C2-9D1E6B4F3A07";
  sdc.writes = 2;
  sdc.parts = [{ n: 1, start: 2048, end: 50 * GIB - 34, kind: "linux", partuuid: "7f2c9a41-d3b5-4e08-9a16-c4e8b2f5a073" }];
  const dir = (path: string) => (state.nodes[path] ??= { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now });
  dir("/boot/efi");
  dir("/srv");
  dir("/srv/archive");
  state.nodes["/etc/fstab"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: now, content: ORIGINAL_FSTAB };
  const append = (path: string, line: string) => {
    const node = state.nodes[path];
    if (node?.type === "file") node.content += line;
  };
  append("/etc/passwd", `${ACCOUNT}:x:996:996:Application service account:/nonexistent:/usr/sbin/nologin\n`);
  append("/etc/group", `${ACCOUNT}:x:996:\n`);
  append("/etc/shadow", `${ACCOUNT}:!:20800:0:99999:7:::\n`);
  state.nodes[`/home/${state.user}/note-from-dana.txt`] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: now, content: NOTE };
}

const sdc1 = (state: MachineState): { disk: Disk; part: Part } | null => {
  const disk = disksOf(state).find((item) => item.name === "sdc");
  const part = disk?.parts[0];
  return disk && part ? { disk, part } : null;
};

/** Every successful use of a command, in order, with any leading sudo removed. */
const history = (state: MachineState) => state.log.filter((entry) => entry.code === 0).map((entry) => entry.line.replace(/^sudo\s+/, "").trim());
const first = (lines: string[], pattern: RegExp) => lines.findIndex((line) => pattern.test(line));

/** The other disks are as the server shipped them. */
const othersUntouched = (state: MachineState) => {
  const disks = disksOf(state);
  const sda = disks.find((disk) => disk.name === "sda");
  const sdb = disks.find((disk) => disk.name === "sdb")?.parts[0];
  return !!sda && !!sdb && sda.writes === 1 && sdb.uuid === "3c9a7f52-8d1e-4a6b-b2c4-91e0d5a8f367" && sdb.label === "archive" && sdb.mount === "/srv/archive";
};

/** The /etc/fstab entry for /data, when it is a well-formed line for the new filesystem. */
function dataEntry(state: MachineState) {
  const found = sdc1(state);
  if (!found?.part.uuid) return null;
  return (
    readFstab(state).find(
      (entry) =>
        entry.mount === MOUNT &&
        entry.fields.length === 6 &&
        entry.device === `UUID=${found.part.uuid}` &&
        entry.type === found.part.fstype &&
        entry.options.includes("nofail") &&
        entry.options.every((option) => option !== "") &&
        entry.dump === "0" &&
        entry.pass === "2",
    ) ?? null
  );
}

const fstabKept = (state: MachineState) => ORIGINAL_FSTAB.split("\n").filter((line) => line && !line.startsWith("#")).every((line) => fstabText(state).includes(line));

export const mountTheNewDataDiskPermanently: LinuxProject = {
  path: "linux-administration",
  module: "filesystems-and-mounting",
  slug: "mount-the-new-data-disk-permanently",
  seed,
  ticket: {
    id: "REQ-3019",
    title: "Mount the New Data Disk Permanently",
    priority: "Normal",
    from: "Dana Fisher, Application Owner",
    request:
      "The new 50 GB disk on lab01 is partitioned, but the application cannot use it yet. Format the new partition and mount it at /data so it is still there after a reboot. The application runs as appuser. Dana's note is in your home directory. The archive disk must not be touched.",
    requirements: [
      "Create an ext4 filesystem labelled appdata on the new partition, after checking it is the empty one",
      "Mount it at /data using a UUID in /etc/fstab, so a missing disk does not stop the server booting",
      "Test the line with mount -a before any reboot",
      "Let appuser own /data, then reboot and show the disk comes back by itself",
    ],
  },
  tasks: [
    {
      id: "look",
      title: "Check which partition is the new, empty one (lsblk -f) before formatting anything",
      lesson: 2,
      check: (state) => {
        const lines = history(state);
        const look = first(lines, /^(lsblk|blkid)\b/);
        const make = first(lines, /^mkfs/);
        return look >= 0 && (make < 0 || look < make);
      },
    },
    {
      id: "mkfs",
      title: "Create an ext4 filesystem labelled appdata on the new partition, leaving the other disks alone",
      lesson: 2,
      check: (state) => {
        const found = sdc1(state);
        return !!found && found.part.fstype === "ext4" && found.part.label === "appdata" && othersUntouched(state);
      },
    },
    {
      id: "mountpoint",
      title: "Create the mount point /data",
      lesson: 3,
      check: (state) => state.nodes[MOUNT]?.type === "dir",
    },
    {
      id: "backup",
      title: "Back up /etc/fstab before changing it",
      lesson: 4,
      check: (state) => {
        const copy = state.nodes["/etc/fstab.bak"];
        return copy?.type === "file" && copy.content === ORIGINAL_FSTAB;
      },
    },
    {
      id: "fstab",
      title: "Add a correct line for /data to /etc/fstab: the UUID, ext4, nofail, no spaces in the options, dump 0, pass 2",
      lesson: 4,
      check: (state) => !!dataEntry(state) && fstabKept(state),
    },
    {
      id: "test",
      title: "Test the line with mount -a so /data is mounted without a reboot",
      lesson: 4,
      check: (state) => {
        const found = sdc1(state);
        const lines = history(state);
        return !!found && found.part.mount === MOUNT && !!dataEntry(state) && first(lines, /^mount -a$/) >= 0;
      },
    },
    {
      id: "owner",
      title: "Make appuser the owner of /data, now that the filesystem is mounted",
      lesson: 3,
      check: (state) => {
        const top = state.nodes[MOUNT];
        const found = sdc1(state);
        return top?.type === "dir" && !!found?.part.mount && top.owner === ACCOUNT && top.group === ACCOUNT && (top.mode & 0o200) !== 0;
      },
    },
    {
      id: "reboot",
      title: "Reboot and show /data comes back by itself, still owned by appuser",
      lesson: 4,
      check: (state) => {
        const top = state.nodes[MOUNT];
        const found = sdc1(state);
        return !!state.boot && state.boot.count > 0 && state.boot.mounted.includes(MOUNT) && state.boot.failed.length === 0 && found?.part.mount === MOUNT && top?.type === "dir" && top.owner === ACCOUNT && othersUntouched(state);
      },
    },
  ],
};
