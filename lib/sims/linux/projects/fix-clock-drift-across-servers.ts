import { CLOCK, readFile } from "../fs";
import { fwOf, outVerdict } from "../fw";
import type { MachineState } from "../types";
import { enablement } from "../systemd";
import { NTP_IP, clockSynced, seedClock, timeOf } from "../time";
import type { LinuxProject } from "./types";

const NOTE = `Subject: INC-3031 clocks

Hi,
During last night's incident the web and database logs seemed to describe
different hours. Our internal time server is ntp1.example.com (${NTP_IP}).
The servers are Ubuntu, and web02 is a virtual machine that was restored from
a snapshot on Friday. You are on web02. web01 and db01 are the other two.

I need to know why, and I need proof that it is fixed everywhere, not just on
one box. To look at another server, give ssh one command, for example:
  ssh web01 date -u +%T

Write what you found and what you changed in ~/INC-3031-notes.txt.
Rosa
`;

const NOTES_FILE = "INC-3031-notes.txt";

function seed(state: MachineState) {
  const now = CLOCK.toISOString();
  state.hostname = "web02";
  state.nodes[`/home/${state.user}/rosa-note.txt`] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: now, content: NOTE };
  seedClock(state);
  const fw = fwOf(state);
  // web02's firewall denies outgoing traffic except SSH and DNS: nothing lets UDP 123 out.
  fw.active = true;
  fw.defaultIn = "deny";
  fw.defaultOut = "deny";
  fw.rules = [
    { action: "allow", port: 22, proto: "tcp", from: "192.168.10.0/24", v6: false },
    { action: "allow", port: 22, proto: "tcp", v6: false, out: true },
    { action: "allow", port: 22, proto: "tcp", v6: true, out: true },
    { action: "allow", port: 53, proto: "any", v6: false, out: true },
    { action: "allow", port: 53, proto: "any", v6: true, out: true },
  ];
  timeOf(state);
}

const words = (line: string) => line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/);
const ran = (state: MachineState, match: (w: string[]) => boolean) => state.log.map((e, i) => ({ i, e })).filter(({ e }) => e.code === 0 && match(words(e.line)));
const first = (state: MachineState, match: (w: string[]) => boolean) => ran(state, match)[0]?.i ?? Infinity;

/** A command run on web02 itself, or over ssh on one of the servers (for example `ssh web01 chronyc tracking`). */
const on = (host: string | null, tools: string[]) => (w: string[]) => {
  if (host === null) return tools.includes(w[0]);
  return w[0] === "ssh" && w.includes(host) && tools.some((t) => w.includes(t));
};
const onWeb02 = (tools: string[]) => (w: string[]) => tools.includes(w[0]) || (w[0] === "ssh" && w.includes("web02") && tools.some((t) => w.includes(t)));
const looksAtClock = onWeb02(["timedatectl", "date"]);
const looksAtChrony = (w: string[]) => w[0] === "chronyc" && (w[1] === "tracking" || w[1] === "sources");
const changes = (w: string[]) =>
  (w[0] === "ufw" && ["allow", "deny", "reject", "limit", "default", "delete", "disable"].includes(w[1])) ||
  (w[0] === "systemctl" && ["stop", "disable", "mask", "restart", "start", "enable"].includes(w[1])) ||
  (w[0] === "chronyc" && w[1] === "makestep");
const checksPeer = (host: string) => (w: string[]) => on(host, ["date", "chronyc", "timedatectl"])(w);
const looksAtFirewall = (w: string[]) => w[0] === "ufw" && w[1] === "status";
const looksAtResolver = (w: string[]) => w[0] === "getent" && w[1] === "hosts";
const looksAtServices = (w: string[]) => (w[0] === "systemctl" && ["status", "is-active", "list-units"].includes(w[1])) || (w[0] === "journalctl" && w.includes("-u"));

const lastStep = (state: MachineState) => timeOf(state).steps.filter((s) => s.ok).pop();

export const fixClockDriftAcrossServers: LinuxProject = {
  path: "linux-administration",
  module: "dhcp-and-time-synchronisation",
  slug: "fix-clock-drift-across-servers",
  ticket: {
    id: "INC-3031",
    title: "Fix Clock Drift Across Servers",
    priority: "Normal",
    from: "Rosa Delgado, Security Analyst",
    request:
      "Logs from web01, web02 and db01 do not line up and some HTTPS checks report certificates as expired that are not. You are on web02. Find out which clock is wrong and why chrony is not holding it in step, fix the cause (not just the symptom), bring it back to our time source and prove every server is in step. Rosa's note is in your home folder.",
    requirements: [
      "Compare the clocks of web01, web02 and db01 before you change anything, then read web02's timedatectl and chrony state",
      "Find the cause on web02: the time services that run, the firewall and the name of the time server",
      "Run only one time service, and let chrony's requests out through the firewall without opening everything",
      "Correct the large offset once, then prove it on every server, not only on web02",
      "Record the cause and the fix in ~/INC-3031-notes.txt",
    ],
  },
  seed,
  tasks: [
    {
      id: "compare",
      title: "Compare the three clocks before changing anything: date -u +%T on web02, and ssh web01 date -u +%T and ssh db01 date -u +%T",
      lesson: 5,
      check: (state) => {
        const change = first(state, changes);
        return first(state, onWeb02(["date"])) < change && first(state, checksPeer("web01")) < change && first(state, checksPeer("db01")) < change;
      },
    },
    {
      id: "diagnose",
      title: "Read web02's symptom: timedatectl, then chronyc tracking and chronyc sources -v (Reach 0 and a Reference ID of 00000000 mean no source)",
      lesson: 5,
      check: (state) => {
        const change = first(state, changes);
        return first(state, looksAtClock) < change && ran(state, looksAtChrony).some(({ i }) => i < change) && ran(state, (w) => w[0] === "chronyc" && w[1] === "sources").some(({ i }) => i < change);
      },
    },
    {
      id: "cause",
      title: "Look for the cause: which time services run (systemctl status chrony systemd-timesyncd), the host firewall (sudo ufw status verbose) and whether the name resolves (getent hosts ntp1.example.com)",
      lesson: 5,
      check: (state) => {
        const change = first(state, changes);
        return first(state, looksAtServices) < change && first(state, looksAtFirewall) < change && first(state, looksAtResolver) < change;
      },
    },
    {
      id: "one",
      title: "Run one time service: stop and disable systemd-timesyncd so chrony is the only one, and leave chrony running and enabled",
      lesson: 4,
      check: (state) => {
        const systemd = state.systemd;
        if (!systemd) return false;
        const off = systemd.active["systemd-timesyncd.service"] !== "active";
        return off && enablement(state, "systemd-timesyncd") === "disabled" && systemd.active["chrony.service"] === "active" && enablement(state, "chrony") === "enabled";
      },
    },
    {
      id: "firewall",
      title: "Let chrony's NTP requests out: allow outgoing UDP 123 to 192.168.10.2 only, keep the default outgoing policy deny and keep the firewall on (sudo ufw allow out to 192.168.10.2 port 123 proto udp)",
      lesson: 5,
      check: (state) => {
        const fw = fwOf(state);
        const outRules = fw.rules.filter((r) => r.out && !r.v6 && r.action === "allow");
        return (
          fw.active &&
          fw.defaultOut === "deny" &&
          outVerdict(fw, NTP_IP, 123, "udp") === "allow" &&
          outVerdict(fw, "203.0.113.9", 123, "udp") === "drop" &&
          outVerdict(fw, NTP_IP, 8080, "udp") === "drop" &&
          outRules.some((r) => r.port === 123 && r.proto === "udp" && r.to === NTP_IP)
        );
      },
    },
    {
      id: "step",
      title: "Correct the large offset once, with chrony able to reach its source: sudo chronyc makestep (not date -s, and not before the firewall is fixed)",
      lesson: 4,
      check: (state) => !!lastStep(state) && Math.abs(timeOf(state).offset) < 1,
    },
    {
      id: "web02",
      title: "Prove web02: chronyc tracking shows a selected Reference ID and Leap status Normal, and timedatectl says System clock synchronized: yes",
      lesson: 5,
      check: (state) => {
        const step = lastStep(state);
        if (!step || !clockSynced(state)) return false;
        return ran(state, (w) => w[0] === "chronyc" && w[1] === "tracking").some(({ i }) => i > step.at) && ran(state, (w) => w[0] === "timedatectl").some(({ i }) => i > step.at);
      },
    },
    {
      id: "all",
      title: "Prove every server, after the fix: ssh web01 and ssh db01 each with chronyc tracking, and the three clocks side by side (date -u +%T on web02, ssh web01 date -u +%T, ssh db01 date -u +%T)",
      lesson: 5,
      check: (state) => {
        const step = lastStep(state);
        if (!step || !clockSynced(state)) return false;
        const after = (match: (w: string[]) => boolean) => ran(state, match).some(({ i }) => i > step.at);
        const tracking = (host: string) => after((w) => w[0] === "ssh" && w.includes(host) && w.includes("chronyc") && w.includes("tracking"));
        const clock = (host: string | null) => after((w) => (host === null ? w[0] === "date" : w[0] === "ssh" && w.includes(host) && w.includes("date")));
        return tracking("web01") && tracking("db01") && clock("web01") && clock("db01") && (clock("web02") || clock(null));
      },
    },
    {
      id: "notes",
      title: "Record it in ~/INC-3031-notes.txt: web02 was ahead because the firewall blocked UDP 123, so chrony never synced after the snapshot restore",
      lesson: 5,
      check: (state) => {
        const text = (readFile(state, `/home/${state.user}/${NOTES_FILE}`) ?? "").toLowerCase();
        return text.includes("123") && text.includes("firewall") && text.includes("snapshot") && text.includes("web02");
      },
    },
  ],
};
