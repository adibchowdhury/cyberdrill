import { createUser } from "../accounts";
import { disksOf, syncDev } from "../disks";
import { CLOCK, lookup } from "../fs";
import { parseFstab } from "../mounts";
import type { Disk, MachineState, Part } from "../types";
import type { LinuxProject } from "./types";

const ARCHIVE_UUID = "3c9a7f52-8d1e-4a6b-b2c4-91e0d5a8f367";
const ROOT_UUID = "e6b1d4f8-2c7a-4b39-9d05-8f3a6c1e5b70";
const SECTORS = 50 * 2097152;

const FSTAB = `# /etc/fstab: static file system information.
#
# <file system>                            <mount point>  <type>  <options>          <dump>  <pass>
UUID=${ROOT_UUID} /              ext4    errors=remount-ro  0       1
UUID=1A2B-3C4D                             /boot/efi      vfat    umask=0077         0       1
UUID=${ARCHIVE_UUID} /srv/archive   ext4    defaults,nofail    0       2
`;

const DRAFT = `Sam's draft line for /etc/fstab (not tested):

/dev/sdc1  /data  ext4  defaults, nofail  0  2
`;

const disk = (state: MachineState, name: string): Disk | undefined => disksOf(state).find((d) => d.name === name);
const newPart = (state: MachineState): Part | undefined => disk(state, "sdc")?.parts[0];

/** The command as the learner typed it, without a leading sudo. */
const commands = (state: MachineState) =>
  state.log.filter((entry) => entry.code === 0).map((entry) => entry.line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/));

const lookedAtFilesystems = (words: string[]) => {
  const [cmd, ...rest] = words;
  const devices = rest.filter((w) => w.startsWith("/dev/"));
  const reaches = !devices.length || devices.some((d) => d === "/dev/sdc" || d === "/dev/sdc1");
  if (cmd === "blkid") return reaches;
  if (cmd !== "lsblk") return false;
  const shows = rest.some((w) => w === "-f" || w === "--fs" || /^-[a-zA-Z]*f/.test(w) || (/^-o/.test(w) && /FSTYPE|UUID|LABEL/i.test(rest.join(" "))));
  return shows && reaches;
};

const isMkfs = (words: string[]) => /^(mkfs|mkfs\.\w+|mke2fs)$/.test(words[0]);

const text = (state: MachineState, path: string) => {
  const found = lookup(state, path);
  return found?.node.type === "file" ? found.node.content : "";
};

const archiveIntact = (state: MachineState) => {
  const archive = disk(state, "sdb")?.parts[0];
  const system = disk(state, "sda");
  return !!archive && archive.uuid === ARCHIVE_UUID && archive.label === "archive" && archive.fsGen === undefined && !!system && system.parts.every((p) => p.fsGen === undefined);
};

/** The fstab line for /data, when there is exactly one. */
const dataEntry = (state: MachineState) => {
  const { entries } = parseFstab(state);
  const mine = entries.filter((entry) => entry.target === "/data");
  return mine.length === 1 ? mine[0] : null;
};

const firstGoodBoot = (state: MachineState) => (state.boots ?? []).findIndex((boot) => boot.mounted.includes("/data") && !boot.emergency);

export const mountTheNewDataDiskPermanently: LinuxProject = {
  path: "linux-administration",
  module: "filesystems-and-mounting",
  slug: "mount-the-new-data-disk-permanently",
  ticket: {
    id: "REQ-3019",
    title: "Mount the New Data Disk Permanently",
    priority: "Normal",
    from: "Dana Fisher, Application Owner",
    request:
      "The new 50 GB disk on lab01 is partitioned (/dev/sdc1) but the application cannot use it yet. Format the partition as ext4 with the label appdata and mount it at /data so it is still there after a reboot. The application runs as appuser and must be able to write to /data. If the disk is ever missing I would rather the server still came up. Sam left a draft /etc/fstab line in your home folder; check it before anything goes in the file. Leave the archive disk alone. Prove it works by rebooting.",
    requirements: ["Identify the device by UUID in /etc/fstab", "Test with mount -a before rebooting", "Set correct ownership of /data"],
  },
  tasks: [
    {
      id: "look",
      title: "Read lsblk -f or blkid for the new partition before formatting anything",
      lesson: 2,
      check: (state) => {
        const lines = commands(state);
        const look = lines.findIndex(lookedAtFilesystems);
        if (look < 0) return false;
        const first = lines.findIndex(isMkfs);
        return first < 0 || look < first;
      },
    },
    {
      id: "mkfs",
      title: "Create an ext4 filesystem labelled appdata on /dev/sdc1, without touching the other disks",
      lesson: 2,
      check: (state) => {
        const part = newPart(state);
        const target = disk(state, "sdc");
        return !!part && target?.parts.length === 1 && part.fstype === "ext4" && part.label === "appdata" && !!part.uuid && archiveIntact(state);
      },
    },
    {
      id: "mount",
      title: "Create /data and mount the new filesystem on it",
      lesson: 3,
      check: (state) => {
        const part = newPart(state);
        const node = lookup(state, "/data")?.node;
        return !!part && part.mount === "/data" && part.fstype === "ext4" && node?.type === "dir";
      },
    },
    {
      id: "owner",
      title: "Make appuser the owner of the mounted /data (the filesystem's own top directory, not the folder under it)",
      lesson: 3,
      check: (state) => {
        const part = newPart(state);
        const node = lookup(state, "/data")?.node;
        return !!part && part.mount === "/data" && node?.type === "dir" && node.owner === "appuser" && node.group === "appuser";
      },
    },
    {
      id: "backup",
      title: "Keep a copy of the original /etc/fstab before editing it",
      lesson: 4,
      check: (state) => {
        const copy = text(state, "/etc/fstab.bak");
        return copy.includes(ROOT_UUID) && copy.includes(ARCHIVE_UUID) && !copy.includes("/data");
      },
    },
    {
      id: "fstab",
      title: "Add one /etc/fstab line for /data: the filesystem's UUID, type ext4, defaults,nofail, dump 0, pass 2",
      lesson: 4,
      check: (state) => {
        const part = newPart(state);
        const entry = dataEntry(state);
        if (!part?.uuid || !entry) return false;
        const { entries, errors } = parseFstab(state);
        const kept = [ROOT_UUID, ARCHIVE_UUID].every((uuid) => entries.some((item) => item.source === `UUID=${uuid}`));
        const options = entry.options.split(",");
        return !errors.length && kept && entry.source === `UUID=${part.uuid}` && entry.type === "ext4" && options.includes("defaults") && options.includes("nofail") && entry.dump === "0" && entry.pass === "2";
      },
    },
    {
      id: "test",
      title: "Run mount -a to test the file while still logged in (no errors, and the /data line is used)",
      lesson: 4,
      check: (state) => {
        const good = firstGoodBoot(state);
        const runs = state.mountRuns ?? [];
        return runs.some((run) => run.ok && run.targets.includes("/data") && (good < 0 || run.at <= good));
      },
    },
    {
      id: "reboot",
      title: "Reboot and confirm /data came back by itself, owned by appuser",
      lesson: 4,
      check: (state) => {
        const part = newPart(state);
        const node = lookup(state, "/data")?.node;
        return firstGoodBoot(state) >= 0 && !!part && part.mount === "/data" && node?.type === "dir" && node.owner === "appuser" && archiveIntact(state);
      },
    },
    {
      id: "verify",
      title: "After the reboot, check the mount with findmnt, df or lsblk -f",
      lesson: 4,
      check: (state) => {
        const lines = commands(state);
        let reboot = -1;
        lines.forEach((words, index) => {
          if (words[0] === "reboot") reboot = index;
        });
        if (reboot < 0 || newPart(state)?.mount !== "/data") return false;
        return lines.slice(reboot + 1).some((words) => {
          const [cmd, ...rest] = words;
          const operands = rest.filter((w) => !w.startsWith("-"));
          if (cmd === "findmnt") return !operands.length || operands.includes("/data");
          if (cmd === "df") return !operands.length || operands.includes("/data");
          if (cmd === "lsblk") return rest.some((w) => w.startsWith("-") && w.includes("f"));
          return false;
        });
      },
    },
  ],
  seed(state) {
    const now = CLOCK.toISOString();
    state.nodes["/etc/fstab"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: now, content: FSTAB };
    state.nodes["/home/student/sam-fstab-draft.txt"] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: now, content: DRAFT };
    for (const path of ["/boot", "/boot/efi", "/srv/archive"]) state.nodes[path] ??= { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now };
    createUser(state, { name: "appuser", comment: "Application service account", shell: "/usr/sbin/nologin" });
    // The disks exist already: sdc was partitioned in the earlier project (GPT, one partition, no filesystem yet).
    const sdc = disk(state, "sdc")!;
    sdc.table = "gpt";
    sdc.guid = "5E2A9C14-7D3B-4F68-A1C0-9B84D2E6F357";
    sdc.writes = 2;
    sdc.parts = [{ n: 1, start: 2048, end: SECTORS - 34, kind: "linux", partuuid: "C41F7A09-2E5D-4B13-9A68-0D7E3B5C8F21" }];
    syncDev(state);
  },
};
