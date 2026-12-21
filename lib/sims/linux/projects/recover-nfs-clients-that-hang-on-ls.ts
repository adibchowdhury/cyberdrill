import { CLOCK } from "../fs";
import { NFS_SERVER, seedNfs } from "../nfs";
import { procsOf } from "../procs";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const TARGET = "/mnt/reports";
const SOURCE = `${NFS_SERVER}:/export/reports`;

const NOTE = `Subject: ls hangs on /mnt/reports

Hi,
On fin-app1 any command that touches /mnt/reports never returns. Ctrl+C does
nothing. Someone suggested we just remount everything with soft so this never
freezes again, but the month-end export job writes its totals to that share,
so I want to be sure that is safe.

Storage says nfs1 will not finish its export check while the clients keep
retrying. They will bring it up the moment the clients let go of it.
Thanks, Tomasz
`;

/** The processes stuck on the share when the ticket opens. */
const WAITERS = [
  { pid: 4120, user: "student", cmd: `ls --color=auto ${TARGET}`, start: "08:14" },
  { pid: 4388, user: "root", cmd: "/opt/finance/bin/export-totals", start: "08:00" },
  { pid: 4391, user: "student", cmd: `ls ${TARGET}/2026`, start: "08:15" },
];

function seed(state: MachineState) {
  seedNfs(state, TARGET, WAITERS);
  state.nodes["/home/student/tomasz-note.txt"] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: CLOCK.toISOString(), content: NOTE };
}

const words = (line: string) => line.trim().split(/\s+/);
/** The simple commands that ran and succeeded (a sudo prefix is logged as its own entry, so the command itself is matched). */
const ran = (state: MachineState, match: (w: string[]) => boolean) => state.log.map((e, i) => ({ i, e })).filter(({ e }) => match(words(e.line)));

/** A command that changes something on this ticket: killing, unmounting, mounting. */
const mounts = (w: string[]) => w[0] === "mount" && w.some((a) => a.includes(":"));
const changes = (w: string[]) => ["kill", "pkill", "killall", "umount"].includes(w[0]) || mounts(w);

const sawServer = (w: string[]) => w[0] === "rpcinfo" || w[0] === "showmount";
const sawMount = (w: string[]) => (w[0] === "nfsstat" && w.includes("-m")) || (w[0] === "mount" && !mounts(w));
const sawStuck = (w: string[]) => w[0] === "ps" && w.some((a) => /stat|aux|ax|-e/.test(a));

const stuckCount = (state: MachineState) => procsOf(state).filter((p) => p.state === "D").length;
const current = (state: MachineState) => state.nfs?.mounts.find((m) => m.target === TARGET);

export const recoverNfsClientsThatHangOnLs: LinuxProject = {
  path: "linux-administration",
  module: "network-storage-iscsi-multipath-nfs",
  slug: "recover-nfs-clients-that-hang-on-ls",
  ticket: {
    id: "INC-3030",
    title: "NFS Clients Hang on ls",
    priority: "High",
    from: "Tomasz Kowal, Finance Systems",
    request:
      `Since this morning, anyone who runs ls on ${TARGET} on fin-app1 freezes, and so does the nightly export job. The NFS server ${NFS_SERVER} was rebooted for a disk swap and has not answered since. Find out why the clients hang, free them without a reboot, and mount the share again so that the month-end export job is safe. Tomasz's note is in ~/tomasz-note.txt. Do not use soft: the job writes its totals there.`,
    requirements: [
      "Find out what is wrong before you change anything: the mount options, the server and the stuck processes",
      "Free the stuck processes and detach the dead mount without a reboot",
      "Mount the share again with hard retries once the server answers",
      "Prove the share works: the mount options and its files",
    ],
  },
  seed,
  tasks: [
    {
      id: "diagnose",
      title: "Before changing anything, look at the mount options, ask the server (rpcinfo or showmount) and list the processes stuck in state D",
      lesson: 3,
      check: (state) => {
        const first = ran(state, changes)[0]?.i ?? Infinity;
        const before = (match: (w: string[]) => boolean) => ran(state, match).some(({ i }) => i < first);
        return before(sawMount) && before(sawServer) && before(sawStuck);
      },
    },
    {
      id: "release",
      title: "Free the stuck processes and detach the dead mount (kill the waiters, then umount; -f or -l only if it will not go)",
      lesson: 3,
      check: (state) => {
        const unmounted = ran(state, (w) => w[0] === "umount").some(({ e }) => e.code === 0);
        return unmounted && stuckCount(state) === 0 && !!state.nfs?.released;
      },
    },
    {
      id: "remount",
      title: "Mount the share again as NFS version 4 with hard retries, not soft",
      lesson: 3,
      check: (state) => {
        const mount = current(state);
        return ran(state, mounts).some(({ e }) => e.code === 0) && !!mount && mount.source === SOURCE && mount.opts.includes("hard") && !mount.opts.includes("soft") && mount.opts.some((o) => o.startsWith("vers=4"));
      },
    },
    {
      id: "verify",
      title: "Check the options in effect with nfsstat -m and list the share to see that its files answer",
      lesson: 3,
      check: (state) => {
        const lastMount = ran(state, mounts).filter(({ e }) => e.code === 0).pop()?.i ?? -1;
        if (lastMount < 0 || !current(state)?.opts.includes("hard")) return false;
        const after = (match: (w: string[]) => boolean) => ran(state, match).some(({ i, e }) => i > lastMount && e.code === 0);
        return after((w) => w[0] === "nfsstat" && w.includes("-m")) && after((w) => w[0] === "ls" && w.some((a) => a.replace(/\/$/, "") === TARGET));
      },
    },
  ],
};
