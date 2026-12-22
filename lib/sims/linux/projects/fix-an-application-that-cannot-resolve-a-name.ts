import { DB_IP, DB_PORT, NSSWITCH, STALE_IP, STUB_RESOLV, dnsOf, hostsLines, resolveHost, seedDns } from "../dns";
import { CLOCK, readFile } from "../fs";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const NOTES_FILE = "INC-3027-notes.txt";
const APP_LOG = "/var/log/orders/app.log";

const NOTE = `Subject: orders app cannot reach db01

Hi,
Since last week the orders app on app01 times out when it connects to db01.
Other servers connect fine. The database team moved db01 to a new server last
month and updated DNS. I do not want anyone changing DNS or the database.

Please fix app01 and show me it works. The app connects to db01 on port ${DB_PORT}.
Put what was wrong and what you changed in ~/${NOTES_FILE}.
Thanks, Dana
`;

const LOG = `2026-12-16 08:12:41 INFO  orders-app starting, db_host=db01 db_port=${DB_PORT}
2026-12-16 08:12:41 INFO  resolving db01
2026-12-16 08:12:41 INFO  connecting to ${STALE_IP}:${DB_PORT}
2026-12-16 08:13:11 ERROR connect to db01 (${STALE_IP}) timed out after 30s
2026-12-16 08:13:11 WARN  retrying in 30s
2026-12-16 08:13:41 ERROR connect to db01 (${STALE_IP}) timed out after 30s
`;

function seed(state: MachineState) {
  const stamp = CLOCK.toISOString();
  state.hostname = "app01";
  seedDns(state);
  state.nodes[`/home/${state.user}/dana-note.txt`] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: stamp, content: NOTE };
  state.nodes["/var/log/orders"] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: stamp };
  state.nodes[APP_LOG] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: stamp, content: LOG };
}

const words = (line: string) => line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/);
const ran = (state: MachineState, match: (w: string[], line: string) => boolean) =>
  state.log.map((e, i) => ({ i, e })).filter(({ e }) => e.code === 0 && match(words(e.line), e.line)).map(({ i }) => i);
const first = (state: MachineState, match: (w: string[], line: string) => boolean) => ran(state, match)[0] ?? Infinity;

/** The first command that changed /etc/hosts (or the other resolver files): the proof of the fault has to come before it. */
const FILES = /\/etc\/(hosts|nsswitch\.conf|resolv\.conf)/;
const changesFiles = (_w: string[], line: string) => {
  if (!FILES.test(line)) return false;
  // An editor, tee, rm, truncate or a redirect aimed at one of the files; cp and mv only when the file is the destination.
  if (/\b(tee|nano|vim?|vi|rm|truncate|ed|ln)\b/.test(line) || />>?\s*\/etc\/(hosts|nsswitch\.conf|resolv\.conf)/.test(line) || /\bsed\s+(-\S+\s+)*-\S*i/.test(line)) return true;
  return /\b(cp|mv)\b/.test(line) && FILES.test(line.trim().split(/\s+/).pop() ?? "");
};
const firstChange = (state: MachineState) => first(state, changesFiles);

const reads = (file: RegExp) => (w: string[], line: string) => !changesFiles(w, line) && ["cat", "less", "more", "head", "tail", "grep", "egrep", "ls", "stat", "readlink", "awk"].includes(w[0]) && file.test(line);
const getentDb = (w: string[]) => w[0] === "getent" && w[1] === "hosts" && w.slice(2).some((n) => /^db01(\.corp\.example\.com)?$/.test(n));
const digDb = (w: string[]) => (w[0] === "dig" || w[0] === "host") && w.some((n) => /^db01\.corp\.example\.com\.?$/.test(n));
const querySource = (w: string[]) => w[0] === "resolvectl" && w[1] === "query";

const hostsDb = (state: MachineState) => hostsLines(state).filter((r) => r.names.some((n) => /^db01(\.corp\.example\.com)?$/i.test(n)));
const nsswitchOk = (state: MachineState) => readFile(state, "/etc/nsswitch.conf") === NSSWITCH;
const resolvOk = (state: MachineState) => {
  const link = state.nodes["/etc/resolv.conf"];
  return link?.type === "link" && link.target.endsWith("stub-resolv.conf") && readFile(state, "/run/systemd/resolve/stub-resolv.conf") === STUB_RESOLV;
};
/** db01 now resolves, through DNS, to the new server, with the managed files as they were. */
const fixed = (state: MachineState) => {
  const found = resolveHost(state, "db01");
  return !!found && found.ip === DB_IP && found.source === "dns" && hostsDb(state).length === 0 && nsswitchOk(state) && resolvOk(state);
};
/** The learner's last edit of the resolver files. */
const lastChange = (state: MachineState) => Math.max(-1, ...ran(state, changesFiles));

export const fixAnApplicationThatCannotResolveAName: LinuxProject = {
  path: "linux-administration",
  module: "name-resolution-and-hostnames",
  slug: "fix-an-application-that-cannot-resolve-a-name",
  ticket: {
    id: "INC-3027",
    title: "Fix an Application That Cannot Resolve a Name",
    priority: "High",
    from: "Dana Fisher, Application Owner",
    request:
      "The orders app on app01 times out when it connects to its database host db01. The database team says db01 is up and was moved to a new address last month, and DNS was updated. Find out whether DNS or app01's own configuration is at fault, fix it at the right layer (do not change DNS, and do not hard-code an address), and prove the app can connect. Dana's note is in your home folder.",
    requirements: [
      "Reproduce the failure first: resolve db01 the way the application does, and read the app's error in /var/log/orders/app.log",
      "Ask DNS directly and compare it with what the application gets",
      "Read the files that decide the answer: /etc/hosts, /etc/nsswitch.conf and /etc/resolv.conf",
      "Fix it at the right layer, without editing the managed resolver files and without pinning an address",
      "Prove it with getent and dig, then with a connection test to the database port",
      "Record the cause and the fix in ~/INC-3027-notes.txt",
    ],
  },
  seed,
  tasks: [
    {
      id: "reproduce",
      title: "Reproduce the fault as the app sees it: getent hosts db01, and read the error in /var/log/orders/app.log (cat or tail)",
      lesson: 1,
      check: (state) => {
        const change = firstChange(state);
        return first(state, getentDb) < change && first(state, reads(/\/var\/log\/orders\/app\.log/)) < change;
      },
    },
    {
      id: "dns",
      title: "Ask DNS directly, which ignores /etc/hosts: dig +short db01.corp.example.com (or host), and see how the answer differs from getent",
      lesson: 4,
      check: (state) => {
        const change = firstChange(state);
        return first(state, digDb) < change && first(state, getentDb) < change;
      },
    },
    {
      id: "files",
      title: "Read the resolver files: cat /etc/hosts, grep ^hosts /etc/nsswitch.conf, and ls -l /etc/resolv.conf (or resolvectl status)",
      lesson: 2,
      check: (state) => {
        const change = firstChange(state);
        const status = (w: string[]) => w[0] === "resolvectl" && w[1] === "status";
        return (
          first(state, reads(/\/etc\/hosts/)) < change &&
          first(state, reads(/\/etc\/nsswitch\.conf/)) < change &&
          (first(state, reads(/\/etc\/resolv\.conf/)) < change || first(state, status) < change)
        );
      },
    },
    {
      id: "source",
      title: "Find which source answered: the stale db01 line in /etc/hosts comes before DNS in nsswitch (files dns). resolvectl query db01 shows it too",
      lesson: 3,
      check: (state) => {
        const change = firstChange(state);
        return first(state, querySource) < change && first(state, digDb) < change && first(state, getentDb) < change;
      },
    },
    {
      id: "fix",
      title: `Fix it at the right layer: remove the stale ${STALE_IP} line for db01 from /etc/hosts and keep the other lines (do not add ${DB_IP} there, and leave nsswitch.conf and resolv.conf alone)`,
      lesson: 2,
      check: (state) => {
        const keeps = hostsLines(state).some((r) => r.ip === "127.0.0.1" && r.names.includes("localhost")) && hostsLines(state).some((r) => r.names.includes("app01"));
        return fixed(state) && keeps;
      },
    },
    {
      id: "flush",
      title: "Clear any cached answer for db01: sudo resolvectl flush-caches, after the fix",
      lesson: 3,
      check: (state) => fixed(state) && dnsOf(state).flushes.some((at) => at > lastChange(state)),
    },
    {
      id: "agree",
      title: "Prove the layers agree after the fix: getent hosts db01 and dig +short db01.corp.example.com both give 192.168.10.40",
      lesson: 4,
      check: (state) => {
        const done = lastChange(state);
        return fixed(state) && first(state, (w) => getentDb(w)) !== Infinity && ran(state, getentDb).some((i) => i > done) && ran(state, digDb).some((i) => i > done);
      },
    },
    {
      id: "connect",
      title: `Prove the app can connect: nc -zv db01 ${DB_PORT} succeeds after the fix`,
      lesson: 4,
      check: (state) => fixed(state) && dnsOf(state).probes.some((p) => p.ok && p.host.startsWith("db01") && p.at > lastChange(state)),
    },
    {
      id: "notes",
      title: `Record it in ~/${NOTES_FILE}: the stale /etc/hosts entry for db01 (${STALE_IP}) overrode DNS, and you removed it`,
      lesson: 2,
      check: (state) => {
        const text = (readFile(state, `/home/${state.user}/${NOTES_FILE}`) ?? "").toLowerCase();
        return text.includes("/etc/hosts") && text.includes(STALE_IP) && text.includes("dns") && text.includes("db01");
      },
    },
  ],
};
