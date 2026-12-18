import { readDb } from "../accounts";
import { CLOCK } from "../fs";
import { enablement, parseUnit, setting, settings } from "../systemd";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const APP = "/opt/inventory/bin/inventory";
const UNIT = "/etc/systemd/system/inventory.service";
const ACCOUNT = "inventory";

function seed(state: MachineState) {
  const now = CLOCK.toISOString();
  state.nodes["/opt/inventory"] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now };
  state.nodes["/opt/inventory/bin"] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now };
  state.nodes[APP] = { type: "file", owner: "root", group: "root", mode: 0o755, mtime: now, content: "#!/bin/sh\n# Inventory web app: serves the stock list on the port given with --port.\n" };
  state.nodes["/opt/inventory/README.txt"] = {
    type: "file",
    owner: "root",
    group: "root",
    mode: 0o644,
    mtime: now,
    content: "Inventory app, version 3.1\n\nStart it with:  /opt/inventory/bin/inventory --port 8080\nIt stays in the foreground, writes its log to the terminal and needs no special privileges.\nAt the moment someone logs in after every reboot and starts it by hand, as root.\n",
  };
}

const unitFile = (state: MachineState) => {
  const node = state.nodes[UNIT];
  return node?.type === "file" ? node : null;
};

const ran = (state: MachineState, pattern: RegExp) => state.log.some((entry) => entry.code === 0 && pattern.test(entry.line.replace(/^sudo\s+/, "")));

export const runAnInternalAppAsAService: LinuxProject = {
  path: "linux-administration",
  module: "services-with-systemd",
  slug: "run-an-internal-app-as-a-service",
  seed,
  ticket: {
    id: "INC-3150",
    title: "Run an Internal App as a Service",
    priority: "Normal",
    from: "Dana Ruiz, Operations Lead",
    request: `The inventory app in /opt/inventory is started by hand after every reboot, as root. Turn it into a proper systemd service called inventory: it must run as its own unprivileged account (${ACCOUNT}), restart itself if it crashes, and come back on its own after a reboot. Start it with ${APP} --port 8080. Before you start, look at how the existing ssh service is set up, and when you are done prove the new service works. Leave the other services as they are.`,
    requirements: [
      `A system account named ${ACCOUNT} that cannot log in`,
      `A unit file ${UNIT} that runs the app as that account`,
      "The service restarts itself after a failure",
      "The unit file passes systemd-analyze verify",
      "The service is running now and enabled for boot",
      "Nothing else is failed or switched off",
    ],
  },
  tasks: [
    {
      id: "look",
      title: "Read the unit file of the ssh service to see how a real service is written",
      lesson: 1,
      check: (state) => ran(state, /^systemctl cat (ssh|sshd)(\.service)?$/) || ran(state, /^systemctl show\b.*\b(ssh|sshd)(\.service)?\b/),
    },
    {
      id: "account",
      title: `Create a system account named ${ACCOUNT} with a shell that cannot log in`,
      lesson: 4,
      check: (state) => {
        const user = readDb(state).passwd.find((u) => u.name === ACCOUNT);
        return !!user && user.uid < 1000 && /\/(nologin|false)$/.test(user.shell);
      },
    },
    {
      id: "unit",
      title: `Write ${UNIT} so it runs ${APP} --port 8080 as ${ACCOUNT}`,
      lesson: 4,
      check: (state) => {
        const node = unitFile(state);
        if (!node || node.owner !== "root" || (node.mode & 0o022) !== 0) return false;
        const unit = parseUnit(node.content);
        const exec = setting(unit, "Service", "ExecStart") ?? "";
        return unit.problems.length === 0 && /^\/opt\/inventory\/bin\/inventory\s+--port\s+8080$/.test(exec) && setting(unit, "Service", "User") === ACCOUNT;
      },
    },
    {
      id: "restart",
      title: "Make the service restart itself when it fails, and start at a normal boot",
      lesson: 4,
      check: (state) => {
        const node = unitFile(state);
        if (!node) return false;
        const unit = parseUnit(node.content);
        const policy = setting(unit, "Service", "Restart");
        const wanted = settings(unit, "Install", "WantedBy").flatMap((l) => l.value.split(/\s+/));
        return (policy === "on-failure" || policy === "always") && wanted.includes("multi-user.target");
      },
    },
    {
      id: "verify",
      title: "Check the unit file with systemd-analyze verify before starting it",
      lesson: 4,
      check: (state) => !!unitFile(state) && ran(state, /^systemd-analyze verify (\/etc\/systemd\/system\/)?inventory\.service$/) && (unitFile(state)?.content.length ?? 0) > 0,
    },
    {
      id: "running",
      title: "Make systemd read the new file and start the service as the inventory account",
      lesson: 2,
      check: (state) => {
        const node = unitFile(state);
        const sys = state.systemd;
        return !!node && sys?.active["inventory.service"] === "active" && sys.loaded["inventory.service"] === node.content && setting(parseUnit(node.content), "Service", "User") === ACCOUNT;
      },
    },
    {
      id: "enabled",
      title: "Enable the service so it starts at boot",
      lesson: 3,
      check: (state) => enablement(state, "inventory") === "enabled",
    },
    {
      id: "prove",
      title: "Prove it: check the status, and make sure nothing else is failed or switched off",
      lesson: 2,
      check: (state) => {
        const sys = state.systemd;
        if (!sys || sys.active["inventory.service"] !== "active") return false;
        const others = ["ssh", "cron", "rsyslog"].every((name) => sys.active[`${name}.service`] === "active" && enablement(state, name) === "enabled");
        const failed = Object.values(sys.active).some((value) => value === "failed");
        return !failed && others && ran(state, /^systemctl status inventory(\.service)?$/);
      },
    },
  ],
};
