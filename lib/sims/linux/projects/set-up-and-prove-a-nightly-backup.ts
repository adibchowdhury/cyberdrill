import { createUser } from "../accounts";
import { readArchive, remoteNodes } from "../backup";
import { CLOCK, lookup } from "../fs";
import type { FsNode, MachineState } from "../types";
import type { LinuxProject } from "./types";

const FORMS = "/home/hana/forms/onboarding-checklist.odt";
const FORMS_TEXT = "Onboarding checklist (HR)\n1. Sign the contract\n2. Collect the laptop\n3. Meet your buddy\n4. Complete the security training\n";
const BASE = "/srv/backups/web01";
const CRON = "/var/spool/cron/crontabs/root";

const DRAFT = `# m h dom mon dow command
30 1 * * * rsync -a --delete /home backup@backup01:/srv/backups/web01/home/
`;

const dated = /^\d{4}-\d{2}-\d{2}/;

/** Simple commands that succeeded, as the learner typed them without a leading sudo. */
const commands = (state: MachineState) =>
  state.log.filter((entry) => entry.code === 0).map((entry) => entry.line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/));

const remote = (state: MachineState) => remoteNodes(state);

const file = (nodes: Record<string, FsNode>, path: string) => {
  const node = nodes[path];
  return node?.type === "file" ? node : undefined;
};

/** The dated snapshot folders on backup01, oldest first. */
const snapshots = (state: MachineState) =>
  Object.keys(remote(state))
    .filter((path) => path.startsWith(`${BASE}/`) && !path.slice(BASE.length + 1).includes("/") && dated.test(path.slice(BASE.length + 1)) && remote(state)[path].type === "dir")
    .sort();

/** The learner's key pair for the job: a private key with mode 600 and its public half, both in root's .ssh folder. */
const keyPair = (state: MachineState) => {
  for (const path of Object.keys(state.nodes)) {
    if (!path.startsWith("/root/.ssh/") || !path.endsWith(".pub")) continue;
    const priv = file(state.nodes, path.slice(0, -4));
    const pub = file(state.nodes, path);
    if (priv && pub && (priv.mode & 0o777) === 0o600 && pub.content.startsWith("ssh-ed25519 ")) return { priv: path.slice(0, -4), pub: pub.content.trim().split(/\s+/).slice(0, 2).join(" ") };
  }
  return null;
};

const authorised = (state: MachineState) => file(remote(state), "/home/backup/.ssh/authorized_keys")?.content ?? "";

const keyInstalled = (state: MachineState, key: string) => authorised(state).split("\n").some((line) => line.trim().split(/\s+/).slice(0, 2).join(" ") === key);

const isDry = (words: string[]) => words.slice(1).some((w) => w === "--dry-run" || (/^-[a-zA-Z]+$/.test(w) && w.includes("n")));
const toBackup = (words: string[]) => words[0] === "rsync" && words.some((w) => w.startsWith("backup@backup01:") || w.startsWith("backup01:"));

/** Whether a cron line is a sound snapshot job. */
function cronLineOk(state: MachineState, command: string) {
  const words = command.split(/\s+/);
  const flock = words.findIndex((w) => w.endsWith("flock"));
  const rsync = words.findIndex((w) => w.endsWith("rsync"));
  if (flock < 0 || rsync < 0 || flock > rsync) return false;
  const lock = words.slice(flock + 1, rsync).filter((w) => w.startsWith("-"));
  if (!lock.some((w) => w === "--nonblock" || /^-[a-zA-Z]*n/.test(w))) return false;
  const rest = command.slice(command.indexOf("rsync"));
  if (!/--link-dest[= ]\S+/.test(rest)) return false;
  const target = words.find((w) => /^backup@backup01:\/srv\/backups\/web01\//.test(w));
  if (!target) return false;
  if (!words.includes("/home/")) return false;
  const identity = /-i\s+['"]?([^\s'"]+)/.exec(rest)?.[1]?.replace(/^~/, "/root");
  const pub = identity ? file(state.nodes, `${identity}.pub`) : undefined;
  if (!identity || !file(state.nodes, identity) || !pub || !keyInstalled(state, pub.content.trim().split(/\s+/).slice(0, 2).join(" "))) return false;
  return />>\s*\S+/.test(command) && /2>&1/.test(command);
}

function cronOk(state: MachineState) {
  const text = file(state.nodes, CRON)?.content ?? "";
  const jobs = text.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && !/^[A-Za-z_][A-Za-z0-9_]*\s*=/.test(l));
  const rsyncJobs = jobs.filter((line) => line.includes("rsync"));
  if (!rsyncJobs.length) return false;
  return rsyncJobs.every((line) => cronLineOk(state, line.split(/\s+/).slice(5).join(" ")));
}

export const setUpAndProveANightlyBackup: LinuxProject = {
  path: "linux-administration",
  module: "backups-and-archives",
  slug: "set-up-and-prove-a-nightly-backup",
  ticket: {
    id: "REQ-3024",
    title: "Set Up and Prove a Nightly Backup",
    priority: "High",
    from: "Hana Cho, HR Coordinator",
    request:
      "Back up /home every night to the backup server and show me a file can be restored. Dan started a job on this server last week (see root's crontab and the draft on backup01); please finish it before we trust it with the HR files. I can lose a day of work but not more, I want a week of history so I can get back a file from last Tuesday, and I want to see a restore before you call it done. Last month someone deleted a folder of onboarding forms; /home/hana/forms/onboarding-checklist.odt is the file I care about most.",
    requirements: [
      "Use rsync over SSH to backup@backup01 with a key made for the job, not a password",
      "Keep dated snapshots under /srv/backups/web01/ that share unchanged files",
      "Restore into a separate folder and compare, never over live data",
    ],
  },
  tasks: [
    {
      id: "key",
      title: "Create a dedicated ed25519 key for the job in root's .ssh folder (private key mode 600)",
      lesson: 4,
      check: (state) => keyPair(state) !== null,
    },
    {
      id: "install",
      title: "Install the key's public half for backup@backup01 so the job needs no password",
      lesson: 4,
      check: (state) => {
        const pair = keyPair(state);
        return !!pair && keyInstalled(state, pair.pub);
      },
    },
    {
      id: "dry",
      title: "Run an rsync dry run (-n) of /home/ to backup01 and read it before any real copy",
      lesson: 3,
      check: (state) => {
        const lines = commands(state);
        const dry = lines.findIndex((w) => toBackup(w) && isDry(w));
        if (dry < 0) return false;
        const real = lines.findIndex((w) => toBackup(w) && !isDry(w));
        return real < 0 || dry < real;
      },
    },
    {
      id: "first",
      title: "Take the first dated snapshot on backup01 with the home folders directly inside it, with no extra home folder",
      lesson: 3,
      check: (state) => {
        const [first] = snapshots(state);
        if (!first) return false;
        const nodes = remote(state);
        const has = (name: string) => nodes[`${first}/${name}`]?.type === "dir";
        return has("hana") && has("dan") && has("priya") && !nodes[`${first}/home`] && file(nodes, `${first}/hana/forms/onboarding-checklist.odt`)?.content === FORMS_TEXT;
      },
    },
    {
      id: "checksum",
      title: "Record the checksum of the onboarding checklist before anything is deleted",
      lesson: 5,
      check: (state) => commands(state).some((w) => w[0] === "sha256sum" && w.includes(FORMS)),
    },
    {
      id: "second",
      title: "Lose the checklist, then take a second snapshot with --link-dest so unchanged files are hard links",
      lesson: 3,
      check: (state) => {
        const found = snapshots(state);
        if (found.length < 2 || lookup(state, FORMS)) return false;
        const nodes = remote(state);
        const first = found[0];
        const last = found[found.length - 1];
        const a = file(nodes, `${first}/priya/notes.txt`);
        const b = file(nodes, `${last}/priya/notes.txt`);
        const gone = !nodes[`${last}/hana/forms/onboarding-checklist.odt`];
        return !!a && !!b && a.inode !== undefined && a.inode === b.inode && !nodes[`${last}/home`] && gone && !!file(nodes, `${first}/hana/forms/onboarding-checklist.odt`);
      },
    },
    {
      id: "restore",
      title: "Restore the checklist from the first snapshot into /tmp/restore (not over /home)",
      lesson: 5,
      check: (state) => {
        const pulled = commands(state).some((w) => w[0] === "rsync" && w.some((x) => x.startsWith("backup@backup01:")) && !w[w.length - 1].startsWith("backup@backup01:") && w[w.length - 1].startsWith("/tmp"));
        const copy = Object.keys(state.nodes).find((path) => path.startsWith("/tmp/restore") && path.endsWith("onboarding-checklist.odt"));
        return pulled && !!copy && file(state.nodes, copy)?.content === FORMS_TEXT;
      },
    },
    {
      id: "compare",
      title: "Prove the restored file is intact with sha256sum or diff against what you recorded",
      lesson: 5,
      check: (state) => {
        const lines = commands(state);
        const restored = lines.findIndex((w) => w[0] === "rsync" && !w[w.length - 1].startsWith("backup@backup01:") && w[w.length - 1].startsWith("/tmp"));
        if (restored < 0) return false;
        return lines.slice(restored + 1).some((w) => ["sha256sum", "diff", "cmp"].includes(w[0]) && w.some((x) => x.startsWith("/tmp/restore")));
      },
    },
    {
      id: "cron",
      title: "Replace Dan's crontab line with one that runs as root at 01:30: flock -n, the key, --link-dest, /home/ to a dated folder on backup01, output appended to a log with 2>&1",
      lesson: 4,
      check: cronOk,
    },
    {
      id: "etc",
      title: "Make a monthly xz archive of /etc as root in /var/backups (so unreadable files such as /etc/shadow are included)",
      lesson: 2,
      check: (state) => {
        for (const path of Object.keys(state.nodes)) {
          if (!path.startsWith("/var/backups/") || !path.endsWith(".tar.xz")) continue;
          const archive = readArchive(state.nodes[path]);
          if (!archive || archive.comp !== "xz") continue;
          const names = archive.members.map((m) => m.name);
          if (names.includes("etc/passwd") && names.includes("etc/shadow") && names.every((n) => !n.startsWith("/"))) return true;
        }
        return false;
      },
    },
    {
      id: "listing",
      title: "Check the /etc archive can be read back with tar -t",
      lesson: 5,
      check: (state) => commands(state).some((w) => w[0] === "tar" && w.slice(1).some((x) => /^-?[a-zA-Z]*t[a-zA-Z]*$/.test(x) && !x.startsWith("--")) && w.some((x) => x.startsWith("/var/backups/") && x.endsWith(".tar.xz"))),
    },
  ],
  seed(state) {
    const now = CLOCK.toISOString();
    const dir = (owner: string, mode = 0o755): FsNode => ({ type: "dir", owner, group: owner, mode, mtime: now });
    const text = (owner: string, content: string, mode = 0o644): FsNode => ({ type: "file", owner, group: owner, mode, mtime: now, content });
    for (const name of ["hana", "dan", "priya"]) createUser(state, { name, comment: name[0].toUpperCase() + name.slice(1), shell: "/bin/bash" });
    state.nodes["/home/hana"] = dir("hana", 0o750);
    state.nodes["/home/hana/forms"] = dir("hana");
    state.nodes[FORMS] = text("hana", FORMS_TEXT);
    state.nodes["/home/hana/payroll-contacts.txt"] = text("hana", "Payroll: ext 4410\nBenefits: ext 4412\n");
    state.nodes["/home/dan"] = dir("dan", 0o750);
    state.nodes["/home/dan/runbook.md"] = text("dan", "# Web server runbook\n- restart: systemctl restart nginx\n");
    state.nodes["/home/dan/private-notes.txt"] = text("dan", "Passwords to rotate this quarter.\n", 0o600);
    state.nodes["/home/priya"] = dir("priya", 0o750);
    state.nodes["/home/priya/notes.txt"] = text("priya", "Interview notes for the Q1 hires.\n");
    state.nodes["/home/priya/report.odt"] = text("priya", "Quarterly staffing report (draft)\n");
    state.nodes["/var/backups"] ??= dir("root");
    state.nodes["/var/spool/cron"] ??= dir("root");
    state.nodes["/var/spool/cron/crontabs"] ??= dir("root", 0o1730);
    state.nodes[CRON] = text("root", DRAFT, 0o600);
    state.nodes["/home/student/dans-draft.txt"] = text(state.user, "Dan's note: I ran the job once by hand. The folder on backup01 looked odd (/srv/backups/web01/home/home/...). Not sure what is wrong. Also I never set up a key.\n");
    // backup01 already holds what Dan's draft copied: a single mirror with an extra home folder.
    const nodes = remoteNodes(state);
    const copy = (path: string, node: FsNode) => {
      nodes[`${BASE}/home/${path}`] = { ...node, owner: "backup", group: "backup" } as FsNode;
    };
    nodes[`${BASE}/home`] = dir("backup");
    copy("home", dir("backup"));
    for (const [path, node] of Object.entries(state.nodes)) if (path.startsWith("/home/") && node.type !== "link" && !path.includes("private-notes") && !path.startsWith("/home/student")) copy(path.slice(1), node);
  },
};
