import { CLOCK, readFile } from "../fs";
import { netOf, readNetplan } from "../net";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const NOTE = `Subject: CHG-3026 app01

Subnet 192.168.10.0/24, gateway 192.168.10.1, DNS 192.168.10.2. The DHCP scope is
.50 to .200, so .20 is outside it and reserved for app01. The change is on a
Saturday and the console is available, but you will be on SSH, so plan it.

Please put the old and new settings in the ticket notes (~/app01-change.txt),
and prove the new address is still there after a reboot: app01 restarts for
patching on its own.

Priya started a file for the change (~/draft-static.yaml). I have not checked it.
Luis
`;

const DRAFT = `network:
  version: 2
  ethernets:
    ens33:
      dhcp4: true
      addresses:
        - 192.168.10.20
      gateway4: 192.168.20.1
      nameservers:
        addresses: [192.168.10.2]
`;

const INSTALLER = `# This is the network config written by 'subiquity'
network:
  version: 2
  ethernets:
    ens33:
      dhcp4: true
`;

const NOTES_FILE = "app01-change.txt";

function seed(state: MachineState) {
  const now = CLOCK.toISOString();
  state.hostname = "app01";
  state.nodes["/etc/netplan"] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now };
  state.nodes["/etc/netplan/00-installer-config.yaml"] = { type: "file", owner: "root", group: "root", mode: 0o600, mtime: now, content: INSTALLER };
  const file = (content: string): FileNodeLike => ({ type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: now, content });
  state.nodes[`/home/${state.user}/luis-notes.txt`] = file(NOTE);
  state.nodes[`/home/${state.user}/draft-static.yaml`] = file(DRAFT);
  netOf(state);
}
type FileNodeLike = { type: "file"; owner: string; group: string; mode: number; mtime: string; content: string };

const words = (line: string) => line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/);
/** Commands that ran and succeeded, with their position in the log. A sudo prefix is logged as its own entry, so the command itself is matched. */
const ran = (state: MachineState, match: (w: string[]) => boolean) => state.log.map((e, i) => ({ i, e })).filter(({ e }) => e.code === 0 && match(words(e.line)));
const first = (state: MachineState, match: (w: string[]) => boolean) => ran(state, match)[0]?.i ?? Infinity;
const last = (state: MachineState, match: (w: string[]) => boolean) => ran(state, match).pop()?.i ?? -1;

const seesAddress = (w: string[]) => w[0] === "ip" && w.slice(1).some((a) => ["a", "addr", "address"].includes(a));
const seesRoute = (w: string[]) => w[0] === "ip" && w.slice(1).some((a) => ["r", "route"].includes(a)) && !w.includes("add") && !w.includes("del");
const looksAtNetplan = (w: string[]) => ["ls", "cat", "less", "head", "tree"].includes(w[0]) && w.some((a) => a.startsWith("/etc/netplan") || a === "netplan");
/** A command that changes the machine for this ticket. */
const changes = (w: string[]) => ["cp", "mv", "tee", "rm", "sed", "nano", "vim", "vi", "chmod", "chown", "netplan", "reboot"].includes(w[0]) || (w[0] === "ip" && (w.includes("add") || w.includes("del") || w.includes("delete"))) || w.some((a) => a === ">" || a === ">>");

const pingTo = (target: (host: string) => boolean) => (w: string[]) => w[0] === "ping" && w.slice(1).some((a) => !a.startsWith("-") && !/^\d+$/.test(a) && target(a));
const isGateway = (h: string) => h === "192.168.10.1";
const isOutsideIp = (h: string) => /^\d+(\.\d+){3}$/.test(h) && !/^(10\.|192\.168\.|127\.)/.test(h);
const isName = (h: string) => /[a-z]/i.test(h);

/** What the finished server should look like, live: one static address, one default route through the gateway, DNS from the file. */
function liveIsRight(state: MachineState) {
  const net = netOf(state);
  const defaults = net.routes.filter((r) => r.dst === "default");
  return net.addrs.length === 1 && net.addrs[0].cidr === "192.168.10.20/24" && !net.addrs[0].dynamic && defaults.length === 1 && defaults[0].via === "192.168.10.1" && net.dns[0] === "192.168.10.2";
}

function savedIsRight(state: MachineState) {
  const read = readNetplan(state, "ens33");
  if (!read.ok) return false;
  const s = read.settings;
  const defaults = s.routes.filter((r) => r.to === "default" || r.to === "0.0.0.0/0");
  return !s.dhcp4 && s.addresses.length === 1 && s.addresses[0] === "192.168.10.20/24" && defaults.length === 1 && defaults[0].via === "192.168.10.1" && !s.gateway4 && s.dns.includes("192.168.10.2");
}

const netplanFile = (state: MachineState) => Object.entries(state.nodes).find(([path, node]) => /^\/etc\/netplan\/(?!00-)[^/]+\.yaml$/.test(path) && node.type === "file");

export const giveAServerAStaticAddress: LinuxProject = {
  path: "linux-administration",
  module: "network-configuration",
  slug: "give-a-server-a-static-address",
  ticket: {
    id: "CHG-3026",
    title: "Give a Server a Static Address",
    priority: "Normal",
    from: "Luis Ortega, Network Engineer",
    request:
      "Set server app01 to 192.168.10.20/24 with the correct gateway (192.168.10.1) and DNS (192.168.10.2), and keep it after a reboot. app01 runs Ubuntu Server and you will be on SSH, so use the distribution's standard tool and apply it safely. Luis's notes and Priya's draft file are in your home folder.",
    requirements: [
      "Look at the current state before you change anything, and record the old settings in ~/app01-change.txt",
      "Write the configuration with Ubuntu's standard tool, with DHCP off and a default route through the gateway",
      "Protect the file, then apply it with the safety net the lessons describe",
      "Prove it layer by layer: address, gateway, an outside address, then a name",
      "Reboot and show the address and default route are still there",
    ],
  },
  seed,
  tasks: [
    {
      id: "review",
      title: "Before changing anything, read the current state: the addresses (ip -br address), the routes (ip route) and the files in /etc/netplan",
      lesson: 1,
      check: (state) => {
        const change = first(state, changes);
        return first(state, seesAddress) < change && first(state, seesRoute) < change && first(state, looksAtNetplan) < change;
      },
    },
    {
      id: "notes",
      title: "Record the old settings (the DHCP address and gateway) and the new ones in ~/app01-change.txt for the ticket",
      lesson: 5,
      check: (state) => {
        const text = readFile(state, `/home/${state.user}/${NOTES_FILE}`) ?? "";
        return text.includes("192.168.10.57") && text.includes("192.168.10.20") && text.includes("192.168.10.1") && text.includes("192.168.10.2");
      },
    },
    {
      id: "config",
      title: "Write the netplan file (a new .yaml in /etc/netplan): DHCP off, 192.168.10.20/24, a default route via 192.168.10.1 (not gateway4) and DNS 192.168.10.2",
      lesson: 3,
      check: (state) => savedIsRight(state),
    },
    {
      id: "protect",
      title: "Keep the file private: netplan warns when other users can read it, so set it to mode 600",
      lesson: 3,
      check: (state) => {
        const found = netplanFile(state);
        return !!found && savedIsRight(state) && (found[1].mode & 0o077) === 0;
      },
    },
    {
      id: "apply",
      title: "Apply it with netplan try, which rolls back unless you confirm, rather than going straight to netplan apply",
      lesson: 3,
      check: (state) => savedIsRight(state) && liveIsRight(state) && netOf(state).tries > 0 && last(state, (w) => w[0] === "netplan" && w[1] === "try") >= 0,
    },
    {
      id: "verify",
      title: "Test from the bottom up: ip -br address, ping the gateway, ping an outside IP address, then ping a name (example.com)",
      lesson: 5,
      check: (state) => {
        if (!liveIsRight(state)) return false;
        const applied = last(state, (w) => w[0] === "netplan" && (w[1] === "try" || w[1] === "apply"));
        const a = ran(state, seesAddress).find(({ i }) => i > applied)?.i ?? Infinity;
        const g = ran(state, pingTo(isGateway)).find(({ i }) => i > a)?.i ?? Infinity;
        const o = ran(state, pingTo(isOutsideIp)).find(({ i }) => i > g)?.i ?? Infinity;
        const n = ran(state, pingTo(isName)).find(({ i }) => i > o)?.i ?? Infinity;
        return Number.isFinite(n);
      },
    },
    {
      id: "reboot",
      title: "Reboot test: restart app01, then show the address (ip -br address) and the default route (ip route) are still there",
      lesson: 5,
      check: (state) => {
        const net = netOf(state);
        if (net.boots < 1 || !liveIsRight(state)) return false;
        const rebooted = last(state, (w) => w[0] === "reboot");
        return rebooted >= 0 && rebooted > last(state, (w) => w[0] === "netplan") && ran(state, seesAddress).some(({ i }) => i > rebooted) && ran(state, seesRoute).some(({ i }) => i > rebooted);
      },
    },
  ],
};
