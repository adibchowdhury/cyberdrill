import { CLOCK, readFile } from "../fs";
import { MACHINES, SERVER_IP, fwOf } from "../fw";
import type { FwState, MachineState } from "../types";
import type { LinuxProject } from "./types";

const NOTE = `Subject: CHG-3030 web02 firewall

web02 is an Ubuntu server at ${SERVER_IP}. Admins connect over SSH from 192.168.10.0/24
only. The public site is on 80 and 443. Please make the change, but remember that
you are working over SSH from the admin PC (192.168.10.5). If you lock yourself out,
the data centre needs an hour to get to the console.

Two lab machines are set up for tests: "laptop" (198.51.100.17, outside the company)
and "admin-pc" (192.168.10.5, the admin network). Run a test from one with, for
example: ssh laptop nc -zv -w 3 ${SERVER_IP} 22

When you are done, list what you opened and why in ~/CHG-3030-notes.txt.
Rosa
`;

const NOTES_FILE = "CHG-3030-notes.txt";

function seed(state: MachineState) {
  const now = CLOCK.toISOString();
  state.hostname = "web02";
  state.nodes[`/home/${state.user}/rosa-note.txt`] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: now, content: NOTE };
  fwOf(state);
}

const words = (line: string) => line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/);
const ran = (state: MachineState, match: (w: string[]) => boolean) => state.log.map((e, i) => ({ i, e })).filter(({ e }) => e.code === 0 && match(words(e.line)));
const first = (state: MachineState, match: (w: string[]) => boolean) => ran(state, match)[0]?.i ?? Infinity;
const last = (state: MachineState, match: (w: string[]) => boolean) => ran(state, match).pop()?.i ?? -1;

const looksAtListeners = (w: string[]) => w[0] === "ss" && w.some((a) => /^-[a-z]*l/.test(a));
const looksAtFirewall = (w: string[]) => w[0] === "ufw" && w[1] === "status";
const changesFirewall = (w: string[]) => w[0] === "ufw" && ["allow", "deny", "reject", "limit", "default", "enable", "delete"].includes(w.find((a, i) => i > 0 && !a.startsWith("-")) ?? "");
const isEnable = (w: string[]) => w[0] === "ufw" && w.includes("enable");
const isAtJob = (w: string[]) => w[0] === "at";

const ADMIN = "192.168.10.0/24";
const rules = (fw: FwState) => fw.rules.filter((r) => !r.v6);
const allowsTcp = (fw: FwState, port: number, from: string | undefined) => rules(fw).filter((r) => r.action === "allow" && r.port === port && r.proto === "tcp" && r.from === from);
const onlyPorts = (fw: FwState) => rules(fw).every((r) => r.action === "allow" && [22, 80, 443].includes(r.port ?? 0));

/** The port tests that ran after the last `ufw enable`, from one machine to one port. */
function testedAfterEnable(state: MachineState, from: string, port: number, result: "succeeded" | "timeout") {
  const fw = fwOf(state);
  const enabled = last(state, isEnable);
  return enabled >= 0 && fw.tests.some((t) => t.from === from && t.port === port && t.result === result && t.at > enabled);
}

export const openOnlyWhatTheWebServerNeeds: LinuxProject = {
  path: "linux-administration",
  module: "linux-firewalls",
  slug: "open-only-what-the-web-server-needs",
  ticket: {
    id: "CHG-3030",
    title: "Open Only What the Web Server Needs",
    priority: "High",
    from: "Rosa Delgado, Security Analyst",
    request:
      "web02 has no firewall and answers on more ports than it should. Allow only SSH from the admin network (192.168.10.0/24) and HTTP and HTTPS from anywhere, block the rest, keep the rules after a reboot, and prove it from outside. You are working over SSH, so do not lock yourself out. Rosa's note is in your home folder.",
    requirements: [
      "See what listens and what the firewall does now, before you change anything",
      "Default deny incoming, allow outgoing; SSH only from the admin network; web traffic (TCP only) from anywhere",
      "Schedule a rollback before you enable the firewall, and cancel it once everything is proven",
      "Prove it from the lab machines, not from the server: allowed ports work, blocked ports do not",
      "Reboot and show the firewall is still active, then record what you opened in ~/CHG-3030-notes.txt",
    ],
  },
  seed,
  tasks: [
    {
      id: "review",
      title: "Before changing anything, see what listens (sudo ss -tlnp) and what the firewall is doing (sudo ufw status)",
      lesson: 1,
      check: (state) => {
        const change = first(state, changesFirewall);
        return first(state, looksAtListeners) < change && first(state, looksAtFirewall) < change;
      },
    },
    {
      id: "policy",
      title: "Set the default policy: deny incoming, allow outgoing",
      lesson: 2,
      check: (state) => {
        const fw = fwOf(state);
        return fw.defaultIn === "deny" && fw.defaultOut === "allow";
      },
    },
    {
      id: "ssh",
      title: "Allow SSH only from the admin network: from 192.168.10.0/24 to any port 22 proto tcp, with no rule that opens 22 to everyone",
      lesson: 2,
      check: (state) => {
        const fw = fwOf(state);
        return allowsTcp(fw, 22, ADMIN).length === 1 && rules(fw).every((r) => r.port !== 22 || r.from === ADMIN);
      },
    },
    {
      id: "web",
      title: "Allow web traffic from anywhere on TCP only: 80/tcp and 443/tcp (a bare port number opens UDP too)",
      lesson: 2,
      check: (state) => {
        const fw = fwOf(state);
        return allowsTcp(fw, 80, undefined).length === 1 && allowsTcp(fw, 443, undefined).length === 1 && onlyPorts(fw);
      },
    },
    {
      id: "net",
      title: "Schedule a rollback before you enable the firewall: echo 'ufw disable' | sudo at now + 5 minutes",
      lesson: 5,
      check: (state) => {
        const fw = fwOf(state);
        const at = first(state, isAtJob);
        return fw.enables.length > 0 && fw.enables.every((e) => e.net) && at < first(state, isEnable);
      },
    },
    {
      id: "enable",
      title: "Enable the firewall with the SSH rule already in place, so your session survives (ufw asks to confirm: answer y or use --force)",
      lesson: 2,
      check: (state) => {
        const fw = fwOf(state);
        return fw.active && fw.enables.length > 0 && fw.enables[fw.enables.length - 1].safe;
      },
    },
    {
      id: "outside",
      title: "Prove it from outside: from laptop, 80 and 443 succeed and 22 and 3306 time out (ssh laptop nc -zv -w 3 192.168.10.30 PORT)",
      lesson: 5,
      check: (state) => testedAfterEnable(state, MACHINES.laptop.ip, 80, "succeeded") && testedAfterEnable(state, MACHINES.laptop.ip, 443, "succeeded") && testedAfterEnable(state, MACHINES.laptop.ip, 22, "timeout") && testedAfterEnable(state, MACHINES.laptop.ip, 3306, "timeout"),
    },
    {
      id: "admin",
      title: "Prove the admin network still gets in: from admin-pc, port 22 succeeds",
      lesson: 5,
      check: (state) => testedAfterEnable(state, MACHINES["admin-pc"].ip, 22, "succeeded"),
    },
    {
      id: "cancel",
      title: "Everything is proven, so cancel the rollback job (atq, then atrm) before it switches the firewall off",
      lesson: 5,
      check: (state) => {
        const fw = fwOf(state);
        const proven = Math.max(...fw.tests.filter((t) => t.from !== "local").map((t) => t.at), -1);
        return fw.active && (state.schedule?.at.length ?? 0) === 0 && last(state, (w) => w[0] === "atrm") > proven && proven >= 0;
      },
    },
    {
      id: "reboot",
      title: "Reboot test: restart web02, then show the firewall is still active (sudo ufw status verbose)",
      lesson: 5,
      check: (state) => {
        const fw = fwOf(state);
        const rebooted = last(state, (w) => w[0] === "reboot");
        return fw.boots > 0 && fw.active && rebooted >= 0 && ran(state, (w) => w[0] === "ufw" && w[1] === "status").some(({ i }) => i > rebooted);
      },
    },
    {
      id: "notes",
      title: "Record the change in ~/CHG-3030-notes.txt: SSH (22) from 192.168.10.0/24, and 80 and 443 from anywhere",
      lesson: 5,
      check: (state) => {
        const text = readFile(state, `/home/${state.user}/${NOTES_FILE}`) ?? "";
        return text.includes("22") && text.includes("80") && text.includes("443") && text.includes(ADMIN);
      },
    },
  ],
};
