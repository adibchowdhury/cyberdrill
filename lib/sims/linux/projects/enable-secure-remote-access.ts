import { fwOf, verdict } from "../fw";
import { effectiveSettings, sshValid } from "../harden";
import { installedVersion } from "../packages";
import { HOST_PUB, KNOWN_HOSTS, LAPTOP_IP, DASH_HOST, DASH_PORT, loadedPort, remoteOf, seedRemote } from "../remote";
import { readFile } from "../fs";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const words = (line: string) => line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/);
const ran = (state: MachineState, match: (w: string[], line: string) => boolean) =>
  state.log.map((e, i) => ({ i, e })).filter(({ e }) => e.code === 0 && match(words(e.line), e.line)).map(({ i }) => i);
const first = (state: MachineState, match: (w: string[], line: string) => boolean) => ran(state, match)[0] ?? Infinity;
const last = (state: MachineState, match: (w: string[], line: string) => boolean) => Math.max(-1, ...ran(state, match));

const SSH_UNIT = /^ssh(d)?(\.service)?$/;
const aptInstall = (w: string[]) => ["apt", "apt-get"].includes(w[0]) && w.includes("install") && w.includes("openssh-server");
const ufwChange = (w: string[]) => w[0] === "ufw" && ["allow", "limit", "delete", "default", "enable", "disable", "deny", "reject"].includes(w.find((a, i) => i > 0 && !a.startsWith("-")) ?? "");
const svcChange = (w: string[]) => w[0] === "systemctl" && ["enable", "start", "restart", "reload"].includes(w[1]) && w.slice(2).some((u) => SSH_UNIT.test(u));
const editsSsh = (_w: string[], line: string) => /\/etc\/ssh\//.test(line) && /\b(tee|nano|vim?|vi|rm|sed|mv|cp|truncate)\b|>>?\s*\/etc\/ssh\//.test(line);
const anyChange = (w: string[], line: string) => aptInstall(w) || ufwChange(w) || svcChange(w) || editsSsh(w, line);
const sshdT = (w: string[]) => w[0] === "sshd" && w.includes("-t");
const hostKeyLook = (w: string[]) => w[0] === "ssh-keygen" && w.some((a) => /^-[a-z]*l/.test(a)) && w.some((a) => a.includes("ssh_host_ed25519_key.pub"));
const listens = (w: string[]) => w[0] === "ss" && w.some((a) => /^-[a-z]*l/.test(a));
const disablesChecking = (_w: string[], line: string) => /stricthostkeychecking[= ]+(no|off)/i.test(line);
const usesDelete = (w: string[]) => w[0] === "rsync" && w.some((a) => a === "--delete" || a.startsWith("--delete-"));

const enabled = (state: MachineState) => !!state.nodes["/etc/systemd/system/multi-user.target.wants/ssh.service"];
const running = (state: MachineState) => state.systemd?.active["ssh.service"] === "active";
const knownLines = (state: MachineState) => (readFile(state, `/home/${state.user}/${KNOWN_HOSTS}`) ?? "").split("\n").filter((l) => l.trim());
const serverBody = (state: MachineState) => /^ssh-ed25519\s+(\S+)/.exec(readFile(state, HOST_PUB) ?? "")?.[1] ?? null;
const sameAs = (state: MachineState, from: string, to: string) => {
  const a = state.nodes[from];
  const b = state.nodes[to];
  return a?.type === "file" && b?.type === "file" && a.content === b.content;
};

const portIs22 = (state: MachineState) => effectiveSettings(state).port === "22" && sshValid(state);
/** The running sshd has loaded the files as they are now, and they say port 22. */
const serving = (state: MachineState) => running(state) && portIs22(state) && loadedPort(state) === 22;
const lastStart = (state: MachineState) => last(state, (w) => svcChange(w) && (w[1] !== "enable" || w.includes("--now")));

export const enableSecureRemoteAccess: LinuxProject = {
  path: "linux-administration",
  module: "remote-administration-with-ssh",
  slug: "enable-secure-remote-access",
  ticket: {
    id: "REQ-3028",
    title: "Enable Secure Remote Access",
    priority: "Normal",
    from: "Sam Okafor, Senior Sysadmin",
    request:
      "app01 is a new Ubuntu server and Priya will manage it from her laptop. Make SSH work on the standard port with only that opened in the firewall, make sure she is talking to the real server, copy files for her, and give her the internal dashboard that only app01 can see. Sam's note is in your home folder. Here, ssh, scp, rsync and curl play Priya's laptop.",
    requirements: [
      "Try the connection first and read the failure: refused and timed out mean different things",
      "Install, check, start and enable the server, and make it listen on port 22 (the template left something behind)",
      "Open only SSH in the firewall and leave the firewall on",
      "Check the server's real fingerprint before Priya trusts it, and remove only the stale entry for app01 from known_hosts",
      "Push the release folder (preview first, no deleting) and notes.txt, pull the logs down, and reach the dashboard through a tunnel only her laptop can use",
    ],
  },
  seed: seedRemote,
  tasks: [
    {
      id: "fails",
      title: "Reproduce the problem first: ssh priya@192.168.10.20 and read how it fails, before changing anything",
      lesson: 5,
      check: (state) => remoteOf(state).tests.some((t) => (t.result === "timeout" || t.result === "refused") && t.at < first(state, anyChange)),
    },
    {
      id: "install",
      title: "Install the SSH server: sudo apt install openssh-server (run sudo apt update first)",
      lesson: 1,
      check: (state) => !!installedVersion(state, "openssh-server"),
    },
    {
      id: "port",
      title: "Find out why sshd would not listen on the standard port (sudo sshd -T | grep -i port) and fix it so the files say port 22, then check the syntax with sudo sshd -t",
      lesson: 5,
      check: (state) => portIs22(state) && ran(state, sshdT).some((i) => i > last(state, editsSsh)) && first(state, (w) => w[0] === "sshd" && w.includes("-T")) < Infinity,
    },
    {
      id: "service",
      title: "Start it now and at every boot: sudo systemctl enable --now ssh, so sshd runs with the settings that say port 22",
      lesson: 1,
      check: (state) => serving(state) && enabled(state) && lastStart(state) > last(state, editsSsh),
    },
    {
      id: "firewall",
      title: "Let SSH through the firewall and nothing else: the firewall stays on and blocks everything else, and Priya's laptop can reach port 22",
      lesson: 1,
      check: (state) => {
        const fw = fwOf(state);
        return fw.active && fw.defaultIn !== "allow" && verdict(fw, LAPTOP_IP, 22) === "allow" && fw.rules.every((r) => r.action === "allow" && r.port === 22);
      },
    },
    {
      id: "listening",
      title: "Prove something listens on 22: sudo ss -tlnp shows sshd on port 22, after the service started",
      lesson: 5,
      check: (state) => serving(state) && ran(state, listens).some((i) => i > lastStart(state)),
    },
    {
      id: "stale",
      title: "Priya's laptop refuses app01 with REMOTE HOST IDENTIFICATION HAS CHANGED. Remove only the stale 192.168.10.20 line (ssh-keygen -R 192.168.10.20); her other servers' entries stay",
      lesson: 2,
      check: (state) => {
        const lines = knownLines(state);
        const others = lines.filter((l) => /^192\.168\.10\.(31|40)\s/.test(l)).length === 2;
        return remoteOf(state).tests.some((t) => t.result === "changed") && others && !lines.some((l) => l.includes("AAAAC3NzaC1lZDI1NTE5AAAAIB9wZc3Xr6TmLq1Vf8KsDn0GhUeJy4PaOt2AiYx7RbMk"));
      },
    },
    {
      id: "fingerprint",
      title: "Check the fingerprint on the server before trusting it (ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub), then connect and accept only a key that matches",
      lesson: 2,
      check: (state) => {
        const trust = remoteOf(state).trusts.filter((t) => t.how !== "option")[0];
        const body = serverBody(state);
        const known = knownLines(state).some((l) => l.startsWith("192.168.10.20 ") && body !== null && l.includes(body));
        return !!trust && known && first(state, hostKeyLook) < trust.at && ran(state, disablesChecking).length === 0;
      },
    },
    {
      id: "login",
      title: "Show Priya can log in with her key: ssh priya@192.168.10.20 connects",
      lesson: 2,
      check: (state) => serving(state) && remoteOf(state).tests.some((t) => t.user === "priya" && t.port === 22 && t.result === "ok"),
    },
    {
      id: "pull",
      title: "Copy the application logs down to ~/app-logs: scp -r priya@192.168.10.20:/var/log/app ~/app-logs",
      lesson: 3,
      check: (state) => sameAs(state, "/var/log/app/app.log", `/home/${state.user}/app-logs/app.log`) && sameAs(state, "/var/log/app/error.log", `/home/${state.user}/app-logs/error.log`),
    },
    {
      id: "notes",
      title: "Copy ~/notes.txt to /tmp on app01 with scp (the colon is what makes the path remote)",
      lesson: 3,
      check: (state) => sameAs(state, `/home/${state.user}/notes.txt`, "/tmp/notes.txt") && state.nodes["/tmp/notes.txt"]?.owner === "priya",
    },
    {
      id: "preview",
      title: "Preview the release push without changing anything: rsync -avzn release/ priya@192.168.10.20:/srv/app/",
      lesson: 3,
      check: (state) => {
        const copies = remoteOf(state).copies.filter((c) => c.kind === "rsync");
        const real = copies.findIndex((c) => !c.dry);
        const dry = copies.findIndex((c) => c.dry);
        return dry >= 0 && (real === -1 || real > dry);
      },
    },
    {
      id: "push",
      title: "Push the release into /srv/app without deleting what is already there (config.local must survive)",
      lesson: 3,
      check: (state) => {
        const home = `/home/${state.user}/release`;
        const copied = ["index.html", "app.js", "static/style.css"].every((f) => sameAs(state, `${home}/${f}`, `/srv/app/${f}`));
        return copied && !!state.nodes["/srv/app/config.local"] && ran(state, usesDelete).length === 0 && !remoteOf(state).copies.some((c) => c.delete && !c.dry);
      },
    },
    {
      id: "tunnel",
      title: `Open a tunnel to the dashboard (ssh -N -L 8080:${DASH_HOST}:${DASH_PORT} priya@192.168.10.20, local port first) that only her laptop can use, then curl http://localhost:8080`,
      lesson: 4,
      check: (state) => {
        const lab = remoteOf(state);
        const forward = lab.forwards.find((f) => f.host === DASH_HOST && f.hostPort === DASH_PORT);
        const local = !!forward && ["localhost", "127.0.0.1"].includes(forward.bind);
        return local && !lab.forwards.some((f) => !["localhost", "127.0.0.1"].includes(f.bind)) && lab.curls.some((c) => c.ok && c.at > forward.at);
      },
    },
  ],
};
