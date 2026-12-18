import { CLOCK, readFile } from "../fs";
import { procsOf, psView, spawn } from "../procs";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

/** The script that is eating the CPU, and the other things running on the server. */
export const RUNAWAY = { pid: 3142, owner: "www-data", parent: 3141 };
export const BATCH = { pid: 3151 };
/** Services that must still be running when the incident is closed. */
const SERVICES = [905, 702, 612, 640];

const SCRIPT = `#!/usr/bin/env python3
# Nightly sales report export. Run from cron as www-data.
import signal
import time

# Finish the current row before stopping.
signal.signal(signal.SIGTERM, lambda *args: None)

while True:
    pass  # waiting for the export queue (busy loop)
`;

const ARCHIVE = `#!/bin/bash
# Compress last month's logs into /srv/archive. Heavy on the CPU; safe to slow down, not to stop.
for f in /var/log/archive/*.log; do
  gzip -9 "$f"
done
`;

function seed(state: MachineState) {
  const now = CLOCK.toISOString();
  const dir = (path: string, owner: string, mode = 0o755) => {
    if (!state.nodes[path]) state.nodes[path] = { type: "dir", owner, group: owner, mode, mtime: now };
  };
  dir("/var/www", "root");
  dir("/var/www/reports", "www-data");
  state.nodes["/var/www/reports/export_report.py"] = { type: "file", owner: "www-data", group: "www-data", mode: 0o644, mtime: now, content: SCRIPT };
  dir("/home/student/bin", state.user);
  state.nodes["/home/student/bin/archive-logs.sh"] = { type: "file", owner: state.user, group: state.user, mode: 0o755, mtime: now, content: ARCHIVE };

  procsOf(state);
  const table = state.procs!;
  const add = (pid: number, ppid: number, user: string, cmd: string, rest: Parameters<typeof spawn>[1] extends infer T ? Partial<NonNullable<T>> : never) => {
    table.push({ pid, ppid, user, cmd, nice: 0, state: "S", flags: "", cpu: 0, rss: 4096, vsz: 12000, tty: "?", start: "08:25", secs: 0, ...rest });
  };
  add(3140, 612, "root", "/usr/sbin/CRON -f -P", { rss: 2816, vsz: 9400 });
  add(3141, 3140, "www-data", "/bin/sh -c /usr/bin/python3 /var/www/reports/export_report.py", { flags: "s", rss: 1024, vsz: 2892 });
  add(RUNAWAY.pid, RUNAWAY.parent, "www-data", "/usr/bin/python3 /var/www/reports/export_report.py", { state: "R", cpu: 97.8, rss: 24576, vsz: 31456, secs: 305, ignores: ["TERM"] });
  add(BATCH.pid, 1, "student", "/bin/bash /home/student/bin/archive-logs.sh", { state: "R", flags: "s", cpu: 41.3, rss: 3584, vsz: 8212, start: "08:12", secs: 1130 });
  add(3160, BATCH.pid, "student", "[gzip] <defunct>", { state: "Z", rss: 0, vsz: 0, start: "08:12" });
  state.nextPid = 3400;
}

const alive = (state: MachineState, pid: number) => procsOf(state).some((p) => p.pid === pid);

/** What the learner looked at, from the commands in the log. */
function seen(state: MachineState, column: string) {
  const runaway = { pid: RUNAWAY.pid, user: RUNAWAY.owner };
  return state.log.some((entry) => {
    if (entry.code !== 0) return false;
    const [name, ...args] = entry.line.split(" ");
    if (name === "top") return column === "%cpu" || column === "user";
    if (name !== "ps") return false;
    const view = psView(state, args);
    return !!view && view.cols.includes(column) && view.covers(runaway);
  });
}

function signalsTo(state: MachineState, pid: number) {
  return (state.signals ?? []).filter((s) => s.pid === pid).map((s) => s.sig);
}

function noteText(state: MachineState) {
  return Object.entries(state.nodes)
    .filter(([path, node]) => node.type === "file" && path.startsWith(`/home/${state.user}/`) && !path.includes("/.") && !path.startsWith(`/home/${state.user}/bin/`))
    .map(([path]) => readFile(state, path) ?? "")
    .join("\n");
}

export const stopARunawayProcess: LinuxProject = {
  path: "linux-administration",
  module: "processes-and-job-control",
  slug: "stop-a-runaway-process",
  ticket: {
    id: "INC-3014",
    title: "Stop a Runaway Process",
    priority: "High",
    from: "Jo Alvarez, Support Lead",
    request: "The server is crawling. Find what is using the CPU and stop it without rebooting.",
    requirements: [
      "Identify the process by PID and owner",
      "Try a graceful stop first (SIGTERM), then SIGKILL only if it is still running",
      "Leave the web server and the log archive job running; slow the archive job down instead of stopping it (nice value of 10 or more)",
      "Record what you did in a note in your home directory, for example incident.txt",
    ],
  },
  seed,
  tasks: [
    {
      id: "find",
      title: "Find the top CPU consumer",
      lesson: 2,
      check: (state) => seen(state, "%cpu"),
    },
    {
      id: "owner",
      title: "Identify its owner and its parent process",
      lesson: 1,
      check: (state) => seen(state, "user") && seen(state, "ppid"),
    },
    {
      id: "stop",
      title: "Send SIGTERM, then SIGKILL if needed, without harming other services",
      lesson: 3,
      check: (state) => {
        const sent = signalsTo(state, RUNAWAY.pid);
        const term = sent.indexOf("TERM");
        const kill = sent.indexOf("KILL");
        return term !== -1 && kill > term && !alive(state, RUNAWAY.pid) && SERVICES.every((pid) => alive(state, pid)) && alive(state, BATCH.pid);
      },
    },
    {
      id: "renice",
      title: "Lower the priority of the heavy batch job",
      lesson: 5,
      check: (state) => {
        const job = procsOf(state).find((p) => p.pid === BATCH.pid);
        return !!job && job.nice >= 10;
      },
    },
    {
      id: "note",
      title: "Record what you did in an incident note",
      lesson: 3,
      check: (state) => {
        const text = noteText(state);
        return text.includes(String(RUNAWAY.pid)) && text.includes(RUNAWAY.owner) && /TERM/i.test(text) && /KILL|-9/i.test(text);
      },
    },
  ],
};
