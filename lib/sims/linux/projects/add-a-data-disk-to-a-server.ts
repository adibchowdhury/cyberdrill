import { disksOf } from "../disks";
import type { Disk, MachineState } from "../types";
import type { LinuxProject } from "./types";

const NEW_DISK = "sdc";
const SECTORS = 104857600;
/** The table starts at 1 MiB and, on GPT, the backup table takes the last 33 sectors. */
const FIRST = 2048;
const LAST = SECTORS - 34;

const disk = (state: MachineState, name: string): Disk | undefined => disksOf(state).find((d) => d.name === name);

/** Commands that only look at a disk. A learner must run one before changing anything. */
function looksAtNewDisk(line: string) {
  const words = line.trim().split(/\s+/);
  const [cmd, ...rest] = words;
  const devices = rest.filter((w) => w.startsWith("/dev/"));
  const reachesNew = !devices.length || devices.some((d) => d === `/dev/${NEW_DISK}` || d === `/dev/${NEW_DISK}1`);
  if (cmd === "lsblk" || cmd === "blkid") return reachesNew;
  if (cmd === "fdisk") return (rest.includes("-l") || rest.includes("--list")) && reachesNew;
  if (cmd === "parted") return (rest.includes("-l") || rest.includes("print") || rest.includes("p")) && reachesNew;
  if (cmd === "cat") return rest.includes("/proc/partitions");
  if (cmd === "wipefs") return !rest.some((w) => w === "-a" || w === "--all") && devices.includes(`/dev/${NEW_DISK}`);
  return false;
}

/** Commands that start changing a disk: editing sessions, a new label or partition, erasing signatures. */
function changesADisk(line: string) {
  const words = line.trim().split(/\s+/);
  const [cmd, ...rest] = words;
  if (cmd === "fdisk") return !(rest.includes("-l") || rest.includes("--list"));
  if (cmd === "parted") return rest.some((w) => ["mklabel", "mktable", "mkpart", "rm"].includes(w)) || (rest.some((w) => w.startsWith("/dev/")) && !rest.some((w) => ["print", "p", "-l", "--list"].includes(w)));
  if (cmd === "wipefs") return rest.some((w) => w === "-a" || w === "--all");
  return false;
}

function inspectedFirst(state: MachineState) {
  const ok = state.log.filter((entry) => entry.code === 0);
  const firstLook = state.log.findIndex((entry) => entry.code === 0 && looksAtNewDisk(entry.line));
  void ok;
  if (firstLook < 0) return false;
  const firstChange = state.log.findIndex((entry) => changesADisk(entry.line));
  return firstChange < 0 || firstLook < firstChange;
}

const untouched = (state: MachineState) => {
  const system = disk(state, "sda");
  const archive = disk(state, "sdb");
  return !!system && !!archive && system.writes === 1 && archive.writes === 1 && archive.parts.length === 1 && archive.parts[0].mount === "/srv/archive";
};

export const addADataDiskToAServer: LinuxProject = {
  path: "linux-administration",
  module: "disks-and-partitions",
  slug: "add-a-data-disk-to-a-server",
  ticket: {
    id: "REQ-3018",
    title: "Add a Data Disk to a Server",
    priority: "Normal",
    from: "Dana Fisher, Application Owner",
    request:
      "A new 50 GB disk was added to lab01 for application data. The hypervisor console shows its serial number as CD-DATA-0003. Partition it so we can use it: a GPT partition table and one partition that uses all of the space. Do not format or mount it yet, and leave the other disks alone. When you finish, check that the system sees the new partition.",
    requirements: ["Use a GPT partition table", "Create one partition using all space", "Confirm the kernel sees the new partition"],
  },
  tasks: [
    {
      id: "identify",
      title: "Look at the disks and find the new one (by size and serial number) before changing anything",
      lesson: 2,
      check: (state) => inspectedFirst(state),
    },
    {
      id: "gpt",
      title: "Create a GPT partition table on the new disk",
      lesson: 3,
      check: (state) => disk(state, NEW_DISK)?.table === "gpt" && untouched(state),
    },
    {
      id: "partition",
      title: "Create one partition that uses all the space, starting at 1 MiB",
      lesson: 4,
      check: (state) => {
        const target = disk(state, NEW_DISK);
        if (!target || target.table !== "gpt" || target.parts.length !== 1) return false;
        const [part] = target.parts;
        return part.start === FIRST && part.end === LAST && !part.fstype && !part.mount && untouched(state);
      },
    },
    {
      id: "verify",
      title: "Confirm the kernel sees the new partition",
      lesson: 5,
      check: (state) => {
        const target = disk(state, NEW_DISK);
        if (!target || target.parts.length !== 1 || !(state.nodes[`/dev/${NEW_DISK}1`] && /\bsdc1\n/.test((state.nodes["/proc/partitions"] as { content?: string })?.content ?? ""))) return false;
        let lastChange = -1;
        state.log.forEach((entry, index) => {
          if (entry.code === 0 && changesADisk(entry.line)) lastChange = index;
        });
        return state.log.some((entry, index) => index > lastChange && entry.code === 0 && looksAtNewDisk(entry.line));
      },
    },
  ],
};
