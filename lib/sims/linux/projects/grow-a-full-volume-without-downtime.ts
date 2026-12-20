import { createDisks, syncDev } from "../disks";
import { CLOCK, readFile } from "../fs";
import { syncLvmNodes } from "../lvm";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const VG = "vg_data";
const LV = "lv_finance";
const PE_MIB = 4;
/** Extents the volume starts with: all of the 50 GiB partition after the 1 MiB label area. */
const START_EXTENTS = 12799;
/** The request: 20 GiB more, in 4 MiB extents. */
const ADDED = 5120;
const NEW_DISK = "/dev/sdc";
const RECORD = "change-record.txt";

function seed(state: MachineState) {
  const now = CLOCK.toISOString();
  const disks = createDisks();
  // sdb becomes the LVM disk (one partition, all of it a physical volume); sdc is the new, empty 25 GiB disk.
  const sdb = disks[1];
  const part = sdb.parts[0];
  delete part.label;
  delete part.name;
  delete part.avail;
  delete part.usePct;
  delete part.mount;
  part.fstype = "LVM2_member";
  part.fsver = "LVM2 001";
  part.uuid = "Qm3tNw-8dKz-1cPx-RfVa-0YhB-uE7s-Lo2JgA";
  disks[2].sectors = 25 * 2097152;
  state.disks = disks;
  syncDev(state);
  state.lvm = {
    pvs: [{ dev: "/dev/sdb1", pe: START_EXTENTS, vg: VG, uuid: part.uuid }],
    vgs: [{ name: VG, uuid: "p7Qd2L-4wXc-9sKe-TnBa-5HmY-Rj0v-ZcU1fE" }],
    lvs: [{ name: LV, vg: VG, extents: START_EXTENTS, uuid: "bA9kXe-3rTz-7uNw-QpLd-2sVc-Yh8m-Gf4J0o", fstype: "ext4", mount: "/srv/finance", fsMiB: START_EXTENTS * PE_MIB, usedMiB: 47000, pvs: ["/dev/sdb1"] }],
  };
  syncLvmNodes(state);
  const dir = (path: string) => (state.nodes[path] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now });
  dir("/srv/finance");
  state.nodes["/srv/finance/ledger.db"] = { type: "file", owner: "root", group: "root", mode: 0o640, mtime: now, content: "", bulk: 46_000 * 1024 * 1024 };
  state.nodes["/srv/finance/README.txt"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: now, content: "Finance database volume. Mounted from /dev/vg_data/lv_finance. The database is open all day: do not unmount it.\n" };
}

/** The command words of a logged line, with a leading sudo removed. */
const words = (line: string) => line.trim().replace(/^sudo\s+/, "").split(/\s+/);
const command = (line: string) => words(line)[0];

const CHANGES = ["pvcreate", "vgextend", "lvextend", "resize2fs", "xfs_growfs"];

const lvOf = (state: MachineState) => state.lvm?.lvs.find((lv) => lv.name === LV && lv.vg === VG);

/** Index of the first successful command that changes LVM, or the end of the log. */
function firstChange(state: MachineState) {
  const at = state.log.findIndex((entry) => entry.code === 0 && CHANGES.includes(command(entry.line)));
  return at < 0 ? state.log.length : at;
}

function lastChange(state: MachineState) {
  let at = -1;
  state.log.forEach((entry, index) => {
    if (entry.code === 0 && CHANGES.includes(command(entry.line))) at = index;
  });
  return at;
}

const ran = (state: MachineState, names: string[], from: number, to: number) => state.log.some((entry, index) => index >= from && index < to && entry.code === 0 && names.includes(command(entry.line)));

export const growAFullVolumeWithoutDowntime: LinuxProject = {
  path: "linux-administration",
  module: "logical-volume-management",
  slug: "grow-a-full-volume-without-downtime",
  seed,
  ticket: {
    id: "INC-3020",
    title: "Grow a Full Volume Without Downtime",
    priority: "High",
    from: "Rob Singh, Finance Manager",
    request:
      "The finance database volume (/srv/finance) is 95 percent full. A new 25 GB disk, serial CD-DATA-0003, has been attached to lab01 as /dev/sdc for this. Grow the finance volume by 20 GB without taking the system down: the database is open all day, so do not unmount it. When you finish, write a change record to ~/change-record.txt with who asked, which volume, and the old and new size.",
    requirements: ["Add a physical volume to the volume group", "Extend the logical volume by 20 GB", "Grow the filesystem online", "Confirm the new size", "Write the change record"],
  },
  tasks: [
    {
      id: "review",
      title: "Review the LVM layout before changing anything: the volume group's free space and the logical volume",
      lesson: 1,
      check: (state) => {
        const end = firstChange(state);
        return ran(state, ["vgs", "vgdisplay"], 0, end) && ran(state, ["lvs", "lvdisplay", "lsblk"], 0, end);
      },
    },
    {
      id: "add-pv",
      title: "Add the new disk to the volume group",
      lesson: 3,
      check: (state) => {
        const pv = state.lvm?.pvs.find((item) => item.dev === NEW_DISK);
        const old = state.lvm?.pvs.find((item) => item.dev === "/dev/sdb1");
        return !!pv && pv.vg === VG && !!old && old.vg === VG && state.lvm!.pvs.length === 2;
      },
    },
    {
      id: "extend-lv",
      title: "Extend the logical volume by 20 GB",
      lesson: 3,
      check: (state) => {
        const lv = lvOf(state);
        return !!lv && lv.extents - START_EXTENTS >= ADDED && lv.extents - START_EXTENTS <= ADDED + 1;
      },
    },
    {
      id: "grow-fs",
      title: "Grow the filesystem to fill the volume, with /srv/finance still mounted",
      lesson: 3,
      check: (state) => {
        const lv = lvOf(state);
        return !!lv && lv.extents > START_EXTENTS && lv.fsMiB === lv.extents * PE_MIB && lv.mount === "/srv/finance" && !!state.nodes["/srv/finance/ledger.db"];
      },
    },
    {
      id: "confirm",
      title: "Confirm the new size with the tools, after the last change",
      lesson: 3,
      check: (state) => {
        const lv = lvOf(state);
        const last = lastChange(state);
        return !!lv && lv.fsMiB === lv.extents * PE_MIB && lv.extents > START_EXTENTS && last >= 0 && ran(state, ["df"], last + 1, state.log.length) && ran(state, ["lvs", "lvdisplay", "lsblk"], last + 1, state.log.length);
      },
    },
    {
      id: "record",
      title: "Write the change record: who asked, which volume, the old and new size",
      lesson: 3,
      check: (state) => {
        const text = readFile(state, `/home/${state.user}/${RECORD}`) ?? "";
        const lv = lvOf(state);
        return !!lv && lv.extents > START_EXTENTS && /lv_finance/.test(text) && /rob/i.test(text) && /\b50\b|<50|49\.9/.test(text) && /\b70\b|<70|69\.9/.test(text);
      },
    },
  ],
};
