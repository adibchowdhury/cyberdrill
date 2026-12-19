import { createUser } from "../accounts";
import { CLOCK } from "../fs";
import { dropIns, enablement, mergedText, parseUnit, seedSystemd, setting, settings } from "../systemd";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const NAME = "payroll-api.service";
const VENDOR = `/usr/lib/systemd/system/${NAME}`;
const WRONG = "/opt/payroll/payroll-api";
const RIGHT = "/opt/payroll/bin/payroll-api";
const COMMAND = `${RIGHT} --config /etc/payroll/api.conf`;
const NETWORK = "network-online.target";

/** The unit file as the payroll package ships it. It has the wrong path to the program. */
export const VENDOR_UNIT = `[Unit]
Description=Payroll API
Documentation=file:///opt/payroll/README.txt

[Service]
User=payroll
WorkingDirectory=/opt/payroll
ExecStart=${WRONG} --config /etc/payroll/api.conf
Restart=always
RestartSec=30

[Install]
WantedBy=multi-user.target
`;

const README = `Payroll API, version 5.2

Program:   ${RIGHT} --config /etc/payroll/api.conf
Runs as:   the payroll account, from /opt/payroll
Needs:     a working network address at start-up. The first thing it does is open a connection to the
           payroll database on db1 (10.20.0.15), and it exits at once if the connection is refused.
`;

function seed(state: MachineState) {
  const now = CLOCK.toISOString();
  const sys = seedSystemd(state);
  createUser(state, { system: true, name: "payroll", shell: "/usr/sbin/nologin", home: "/opt/payroll" });
  const dir = (path: string) => {
    state.nodes[path] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now };
  };
  dir("/opt/payroll");
  dir("/opt/payroll/bin");
  dir("/etc/payroll");
  state.nodes[RIGHT] = { type: "file", owner: "root", group: "root", mode: 0o755, mtime: now, content: "#!/bin/sh\n# Payroll API server. Reads its settings from the file given with --config.\n" };
  state.nodes["/opt/payroll/README.txt"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: now, content: README };
  state.nodes["/etc/payroll/api.conf"] = { type: "file", owner: "root", group: "payroll", mode: 0o640, mtime: now, content: "listen = 0.0.0.0:9300\ndatabase = db1:5432\n" };
  state.nodes[VENDOR] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: now, content: VENDOR_UNIT };
  state.nodes[`/etc/systemd/system/multi-user.target.wants/${NAME}`] = { type: "link", owner: "root", group: "root", mode: 0o777, mtime: now, target: VENDOR };
  // The service has been failing and restarting itself since the server booted.
  sys.loaded[NAME] = VENDOR_UNIT;
  sys.active[NAME] = "activating";
  sys.restarts = { ...(sys.restarts ?? {}), [NAME]: 214 };
  sys.failure[NAME] = { status: "203/EXEC", exec: WRONG, pid: 2398 };
  sys.journal[NAME] = [
    "Started payroll-api.service - Payroll API.",
    `@2398:${NAME}: Unable to locate executable '${WRONG}': No such file or directory`,
    `@2398:${NAME}: Failed at step EXEC spawning ${WRONG}: No such file or directory`,
    `${NAME}: Main process exited, code=exited, status=203/EXEC`,
    `${NAME}: Failed with result 'exit-code'.`,
    `${NAME}: Scheduled restart job, restart counter is at 214.`,
  ];
}

const ran = (state: MachineState, pattern: RegExp) => state.log.some((entry) => entry.code === 0 && pattern.test(entry.line.replace(/^sudo\s+/, "")));

/** The unit as systemd would read it from disk right now: the unit file plus its drop-ins. */
function effective(state: MachineState) {
  const node = state.nodes[VENDOR];
  return node?.type === "file" ? parseUnit(mergedText(state, NAME, node.content)) : null;
}

const values = (unit: ReturnType<typeof parseUnit>, key: string) => settings(unit, "Unit", key).flatMap((l) => l.value.split(/\s+/)).filter(Boolean);

export const stopThePayrollApiFromRestartingEvery30Seconds: LinuxProject = {
  path: "linux-administration",
  module: "systemd-in-depth",
  slug: "stop-the-payroll-api-from-restarting-every-30-seconds",
  seed,
  ticket: {
    id: "INC-3342",
    title: "Payroll API Restarts Every 30 Seconds",
    priority: "High",
    from: "Dana Ruiz, Operations Lead",
    request: `payroll-api.service has been restarting every 30 seconds since the server was rebuilt, and the payroll team cannot reach the API. It is a package unit, so do not edit the vendor file under /usr/lib/systemd/system: that change would be lost at the next package update. Find out why it keeps failing, then fix it with a drop-in. The README in /opt/payroll says the program needs a working network address when it starts, so it must also start after the network is online. Check your change before you restart anything, and when you are done show that the service stays up.`,
    requirements: [
      "The reason for the failures is found in the unit file and the log",
      `The drop-in runs ${COMMAND} (and replaces, not adds to, the old ExecStart)`,
      `The unit starts after ${NETWORK} and asks for it with Wants=`,
      "The vendor unit file is left as the package shipped it",
      "The unit passes systemd-analyze verify",
      "systemd has reloaded the change and the service is running",
      "The boot order is shown, and the service is still running and enabled for boot",
    ],
  },
  tasks: [
    {
      id: "cat",
      title: "Read the whole unit, vendor file and any overrides, with systemctl cat",
      lesson: 3,
      check: (state) => ran(state, /^systemctl cat payroll-api(\.service)?$/),
    },
    {
      id: "cause",
      title: "Find out why it fails: read the service's log with journalctl or systemctl status",
      lesson: 5,
      check: (state) => ran(state, /^journalctl\b.*(-u|--unit)[ =]?payroll-api(\.service)?\b/) || state.log.some((entry) => entry.code === 3 && /^(sudo\s+)?systemctl status payroll-api(\.service)?$/.test(entry.line)),
    },
    {
      id: "execstart",
      title: `Fix the program path in a drop-in: clear ExecStart= first, then set ${COMMAND}`,
      lesson: 3,
      check: (state) => {
        const unit = effective(state);
        if (!unit || !dropIns(state, NAME).length) return false;
        const exec = settings(unit, "Service", "ExecStart");
        return exec.length === 1 && exec[0].value === COMMAND;
      },
    },
    {
      id: "ordering",
      title: `Order the service after ${NETWORK} and ask for it with Wants=`,
      lesson: 2,
      check: (state) => {
        const unit = effective(state);
        if (!unit || !dropIns(state, NAME).some((d) => /\bnetwork-online\.target\b/.test(d.content))) return false;
        return values(unit, "After").includes(NETWORK) && values(unit, "Wants").includes(NETWORK);
      },
    },
    {
      id: "vendor",
      title: "Leave the vendor unit file alone",
      lesson: 3,
      check: (state) => {
        const node = state.nodes[VENDOR];
        return node?.type === "file" && node.content === VENDOR_UNIT && !state.nodes[`/etc/systemd/system/${NAME}`];
      },
    },
    {
      id: "verify",
      title: "Check the unit with systemd-analyze verify",
      lesson: 2,
      check: (state) => !!effective(state) && ran(state, /^systemd-analyze verify (\/usr\/lib\/systemd\/system\/)?payroll-api\.service$/),
    },
    {
      id: "running",
      title: "Make systemd read the change and restart the service",
      lesson: 3,
      check: (state) => {
        const sys = state.systemd;
        const node = state.nodes[VENDOR];
        if (!sys || node?.type !== "file") return false;
        return sys.active[NAME] === "active" && sys.loaded[NAME] === mergedText(state, NAME, node.content) && !(sys.restarts?.[NAME] ?? 0);
      },
    },
    {
      id: "prove",
      title: "Prove it: show the boot order with systemd-analyze critical-chain, and check the status",
      lesson: 5,
      check: (state) => {
        const sys = state.systemd;
        if (!sys || sys.active[NAME] !== "active" || enablement(state, "payroll-api") !== "enabled") return false;
        const others = ["ssh", "cron", "rsyslog"].every((name) => sys.active[`${name}.service`] === "active");
        const failed = Object.values(sys.active).some((value) => value === "failed");
        const unit = effective(state);
        return !failed && others && !!unit && setting(unit, "Service", "User") === "payroll" && ran(state, /^systemd-analyze critical-chain payroll-api(\.service)?$/) && ran(state, /^systemctl status payroll-api(\.service)?$/);
      },
    },
  ],
};
