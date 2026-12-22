import { fail, ok } from "./commands";
import type { Ctx, Result } from "./commands";
import { createUser, readDb, writeDb } from "./accounts";
import { CLOCK, baseName, parentOf, readFile, resolve } from "./fs";
import { fwOf, verdict } from "./fw";
import { SSH_DIR, SSH_MAIN, effectiveText, readSsh, sshValid } from "./harden";
import { installedVersion } from "./packages";
import { seedSystemd } from "./systemd";
import type { FsNode, MachineState, RemoteState } from "./types";

/**
 * app01 and its SSH access. The console is app01. `ssh`, `scp`, `rsync` and `curl` play Priya's laptop at 192.168.10.55: the
 * learner's home folder is the laptop's, with its known_hosts, and the laptop's only key is Priya's. Whether a connection works
 * follows from the machine: the firewall, whether sshd is running and on which port, the host key against known_hosts, and the
 * key in Priya's authorized_keys. Nothing records that a step was "done".
 */

export const SERVER_IP = "192.168.10.20";
export const SERVER_NAME = "app01";
export const LAPTOP_IP = "192.168.10.55";
export const DASH_HOST = "10.0.1.20";
export const DASH_PORT = 3000;
const STAMP = CLOCK.toISOString();
export const KNOWN_HOSTS = ".ssh/known_hosts";

const HOST_BODY = "AAAAC3NzaC1lZDI1NTE5AAAAIN4tR8vQe2LkXz0YpWc7HbUa3SgJf1oMd5EiVx9TnKq6";
const STALE_BODY = "AAAAC3NzaC1lZDI1NTE5AAAAIB9wZc3Xr6TmLq1Vf8KsDn0GhUeJy4PaOt2AiYx7RbMk";
const DB01_BODY = "AAAAC3NzaC1lZDI1NTE5AAAAIQ2fHd7LwUo5NcVz1YbXa8TgR0mEpKs4JiBv6ZtCx3Wn";
const WEB01_BODY = "AAAAC3NzaC1lZDI1NTE5AAAAIT5sPk0AeG9YrNwJq2UdLf7VbHoXc1ZmMi3RtEy8Szo4";
export const PRIYA_BODY = "AAAAC3NzaC1lZDI1NTE5AAAAIPriya0Laptop7Qd2uXk9WmZb4nVhT1sJcRfEo8LaGyP";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
/** A stable stand-in for a key's SHA256 fingerprint: 43 characters that depend on the key text. */
export function fingerprint(body: string) {
  let h = 2166136261;
  let out = "";
  for (let i = 0; i < 43; i += 1) {
    for (const c of `${body}:${i}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    out += ALPHABET[h % 64];
  }
  return out;
}
export const HOST_FP = fingerprint(HOST_BODY);
export const STALE_FP = fingerprint(STALE_BODY);

export const HOST_PUB = `${SSH_DIR.replace("/sshd_config.d", "")}/ssh_host_ed25519_key.pub`;

const MAIN = `# This is the sshd server system-wide configuration file.  See
# sshd_config(5) for more information.

Include /etc/ssh/sshd_config.d/*.conf

#Port 22
#PermitRootLogin prohibit-password
#PubkeyAuthentication yes
KbdInteractiveAuthentication no
UsePAM yes
X11Forwarding yes
PrintMotd no
AcceptEnv LANG LC_*
Subsystem sftp /usr/lib/openssh/sftp-server
`;

const UNIT = `[Unit]
Description=OpenBSD Secure Shell server
Documentation=man:sshd(8) man:sshd_config(5)
After=network.target auditd.service
ConditionPathExists=!/etc/ssh/sshd_not_to_be_run

[Service]
EnvironmentFile=-/etc/default/ssh
ExecStartPre=/usr/sbin/sshd -t
ExecStart=/usr/sbin/sshd -D $SSHD_OPTS
ExecReload=/usr/sbin/sshd -t
ExecReload=/bin/kill -HUP $MAINPID
KillMode=process
Restart=on-failure
RestartPreventExitStatus=255
Type=notify
RuntimeDirectory=sshd
RuntimeDirectoryMode=0755

[Install]
WantedBy=multi-user.target
Alias=sshd.service
`;

const NOTE = `Subject: REQ-3028 SSH to app01

app01 (192.168.10.20) is a new Ubuntu server built from our minimal template. I never
installed an SSH server on it, and the template turns off automatic service starts, so
anything you install has to be started by hand. The firewall on it is already on and
blocks everything incoming.

Priya will manage app01 from her laptop (192.168.10.55); her key is already in her
authorized_keys on app01. This terminal is app01's console. When you run ssh, scp, rsync
or curl here, they play her laptop: your home folder is the laptop's, and ~/.ssh/known_hosts
is its list of trusted servers. Run with echo yes | ssh ... to answer a prompt.

What she needs:
 - SSH to app01 working on the standard port, with only that opened in the firewall.
 - She must be talking to the real app01: she checks its fingerprint, not just "yes".
   Her known_hosts has an old entry for 192.168.10.20 from the template, before the rebuild.
   Keep her other servers' entries.
 - Push the release folder (~/release) to /srv/app on app01 without deleting anything that
   is already there, and copy ~/notes.txt to /tmp. Preview the push first.
 - Pull the application logs (/var/log/app) down to ~/app-logs.
 - Reach the monitoring dashboard on 10.0.1.20 port 3000, which only app01 can see. Her
   laptop must be the only one that can use the tunnel.

Sam
`;

const RELEASE_INDEX = "<html><body><h1>Orders portal 4.8.2</h1></body></html>\n";
const RELEASE_JS = "console.log('orders portal 4.8.2');\n";
const RELEASE_CSS = "body { font-family: sans-serif; }\n";

export const remoteOf = (state: MachineState): RemoteState => (state.remote ??= { loaded: "", tests: [], trusts: [], copies: [], forwards: [], curls: [] });

const node = (state: MachineState, path: string, n: FsNode) => {
  state.nodes[path] = n;
};
const dir = (state: MachineState, path: string, owner = "root", group = "root", mode = 0o755) => node(state, path, { type: "dir", owner, group, mode, mtime: STAMP });
const file = (state: MachineState, path: string, content: string, owner = "root", group = "root", mode = 0o644) => node(state, path, { type: "file", owner, group, mode, mtime: STAMP, content });

export function seedRemote(state: MachineState) {
  state.hostname = SERVER_NAME;
  const home = `/home/${state.user}`;
  seedSystemd(state);
  createUser(state, { name: "priya", uid: 1001, createHome: true, shell: "/bin/bash", comment: "Priya Nair" });
  const db = readDb(state);
  db.group.find((g) => g.name === "sudo")?.members.push("priya");
  writeDb(state, db);
  dir(state, "/home/priya/.ssh", "priya", "priya", 0o700);
  file(state, "/home/priya/.ssh/authorized_keys", `ssh-ed25519 ${PRIYA_BODY} priya@laptop\n`, "priya", "priya", 0o600);
  // The template left a drop-in behind that moves sshd to port 2222 once the server is installed.
  for (const path of ["/etc/ssh", SSH_DIR]) dir(state, path);
  file(state, `${SSH_DIR}/10-template.conf`, "# Left by the template build.\nPort 2222\n");
  dir(state, "/usr/sbin");
  file(state, "/usr/sbin/policy-rc.d", "#!/bin/sh\nexit 101\n", "root", "root", 0o755);
  // What is already on app01.
  dir(state, "/srv");
  dir(state, "/srv/app", "priya", "priya", 0o755);
  file(state, "/srv/app/index.html", "<html><body><h1>Orders portal 4.8.1</h1></body></html>\n", "priya", "priya");
  file(state, "/srv/app/config.local", "DB_HOST=10.0.1.5\nDB_USER=orders\n", "priya", "priya", 0o640);
  dir(state, "/var/log/app");
  file(state, "/var/log/app/app.log", "2026-12-15T08:00:01Z orders-portal started\n2026-12-15T08:00:02Z listening on 8080\n");
  file(state, "/var/log/app/error.log", "2026-12-15T08:41:17Z WARN slow query (1.2s)\n");
  // The laptop's side: Priya's files and her known_hosts, with the stale entry from before the rebuild.
  file(state, `${home}/sam-note.txt`, NOTE, state.user, state.user);
  file(state, `${home}/notes.txt`, "Release 4.8.2 notes: new order search, fixed the export bug.\n", state.user, state.user);
  dir(state, `${home}/release`, state.user, state.user);
  file(state, `${home}/release/index.html`, RELEASE_INDEX, state.user, state.user);
  file(state, `${home}/release/app.js`, RELEASE_JS, state.user, state.user);
  dir(state, `${home}/release/static`, state.user, state.user);
  file(state, `${home}/release/static/style.css`, RELEASE_CSS, state.user, state.user);
  dir(state, `${home}/.ssh`, state.user, state.user, 0o700);
  file(state, `${home}/.ssh/known_hosts`, `192.168.10.31 ssh-ed25519 ${DB01_BODY}\n${SERVER_IP} ssh-ed25519 ${STALE_BODY}\n192.168.10.40 ssh-ed25519 ${WEB01_BODY}\n`, state.user, state.user, 0o600);
  const fw = fwOf(state);
  fw.active = true;
  fw.defaultIn = "deny";
  fw.defaultOut = "allow";
  fw.rules = [];
  fw.listeners = [{ proto: "udp", addr: "127.0.0.53%lo", port: 53, proc: "systemd-resolve", pid: 655 }];
  // The minimal template has no SSH server: take the base image's openssh-server out of the package database.
  installedVersion(state, "openssh-server");
  const status = state.nodes["/var/lib/dpkg/status"];
  if (status?.type === "file") status.content = status.content.split(/\n\n+/).filter((block) => !/^Package: openssh-server$/m.test(block)).join("\n\n").replace(/\n*$/, "\n");
  for (const path of ["/usr/sbin/sshd", "/etc/ssh/sshd_config", "/usr/lib/systemd/system/ssh.service", "/etc/systemd/system/multi-user.target.wants/ssh.service", "/etc/systemd/system/sshd.service"]) delete state.nodes[path];
  const systemd = seedSystemd(state);
  for (const table of [systemd.loaded, systemd.active, systemd.pids, systemd.journal] as Record<string, unknown>[]) delete table["ssh.service"];
  remoteOf(state);
}

// ---- installing the server ---------------------------------------------------------------------------------

/** After apt: a newly installed openssh-server brings its main config, host keys and unit file. The template's policy-rc.d keeps the service from starting. */
export function afterAptRemote(state: MachineState, result: Result) {
  if (!state.remote || result.code !== 0 || !installedVersion(state, "openssh-server")) return;
  if (!state.nodes[SSH_MAIN]) file(state, SSH_MAIN, MAIN);
  if (!state.nodes[HOST_PUB]) {
    file(state, "/etc/ssh/ssh_host_ed25519_key", "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW\n-----END OPENSSH PRIVATE KEY-----\n", "root", "root", 0o600);
    file(state, HOST_PUB, `ssh-ed25519 ${HOST_BODY} root@${SERVER_NAME}\n`);
  }
  const unit = "/usr/lib/systemd/system/ssh.service";
  if (!state.nodes[unit]) file(state, unit, UNIT);
}

const serverKey = (state: MachineState) => {
  const text = readFile(state, HOST_PUB);
  const m = text ? /^ssh-ed25519\s+(\S+)/.exec(text) : null;
  return m ? m[1] : null;
};

const sshActive = (state: MachineState) => state.systemd?.active["ssh.service"] === "active";
/** The port the running sshd listens on, from the settings it loaded. */
export const loadedPort = (state: MachineState) => {
  const m = /^port (\d+)$/m.exec(state.remote?.loaded ?? "");
  return m ? Number(m[1]) : 22;
};

/** After systemctl: a start, restart or reload of ssh makes sshd load the files as they are now. */
export function afterSystemctlRemote(state: MachineState, args: string[], result: Result) {
  if (!state.remote || result.code !== 0) return;
  const words = args.filter((a) => !a.startsWith("-"));
  const verb = words[0];
  const units = words.slice(1).map((u) => u.replace(/\.service$/, ""));
  if (!units.some((u) => u === "ssh" || u === "sshd")) return;
  const starts = ["start", "restart", "reload", "reload-or-restart", "try-restart"].includes(verb) || (verb === "enable" && args.includes("--now"));
  if (!starts || !sshActive(state) || !sshValid(state)) return;
  state.remote.loaded = effectiveText(state);
  state.systemd?.journal["ssh.service"]?.push(`sshd[812]: Server listening on 0.0.0.0 port ${loadedPort(state)}.`);
}

/** Keeps the listening sockets in step with the service: sshd listens on the port it loaded while ssh.service is active. */
export function syncRemote(state: MachineState) {
  if (!state.remote) return;
  const fw = fwOf(state);
  fw.listeners = fw.listeners.filter((l) => l.proc !== "sshd");
  if (sshActive(state) && state.remote.loaded) {
    const port = loadedPort(state);
    fw.listeners.unshift({ proto: "tcp", addr: "0.0.0.0", port, proc: "sshd", pid: 812 }, { proto: "tcp", addr: "[::]", port, proc: "sshd", pid: 812 });
  }
}

// ---- sshd -t and -T ----------------------------------------------------------------------------------------

function runSshdRemote(state: MachineState, args: string[]): Result {
  const flags = args.filter((a) => a.startsWith("-"));
  const test = flags.includes("-t");
  const extended = flags.includes("-T");
  if (!installedVersion(state, "openssh-server")) return fail("sudo: sshd: command not found\n", 1);
  if (!test && !extended) return fail("usage: sshd [-46DdeGiqTtV] [-C connection_spec] [-c host_cert_file]\n            [-E log_file] [-f config_file] [-g login_grace_time]\n            [-h host_key_file] [-o option] [-p port] [-u len]\n", 1);
  if (state.user !== "root") return fail("sshd: no hostkeys available -- exiting.\n", 1);
  const { errors } = readSsh(state);
  if (errors.length) return fail(`${errors.join("\n")}\n${errors[0].split(" line ")[0]}: terminating, ${errors.length} bad configuration options\n`, 255);
  return test ? ok("") : ok(effectiveText(state));
}

// ---- the laptop's known_hosts ------------------------------------------------------------------------------

const homeOf = (state: MachineState) => state.vars.HOME?.value ?? `/home/${state.user}`;
const knownPath = (state: MachineState) => `${homeOf(state)}/${KNOWN_HOSTS}`;
type Known = { host: string; body: string; line: number };

/** The known_hosts entries that name this server, by address or by name. */
function knownFor(state: MachineState): Known[] {
  const text = readFile(state, knownPath(state)) ?? "";
  return text.split("\n").flatMap((raw, i) => {
    const parts = raw.trim().split(/\s+/);
    if (parts.length < 3 || raw.startsWith("#")) return [];
    const names = parts[0].split(",");
    return names.includes(SERVER_IP) || names.includes(SERVER_NAME) ? [{ host: parts[0], body: parts[2], line: i + 1 }] : [];
  });
}

function addKnown(state: MachineState, host: string) {
  const path = knownPath(state);
  const existing = state.nodes[path];
  const line = `${host} ssh-ed25519 ${serverKey(state)}\n`;
  if (existing?.type === "file") {
    existing.content += (existing.content.endsWith("\n") || !existing.content ? "" : "\n") + line;
    existing.mtime = STAMP;
  } else {
    const parent = parentOf(path);
    if (!state.nodes[parent]) dir(state, parent, state.user, state.user, 0o700);
    file(state, path, line, state.user, state.user, 0o600);
  }
}

// ---- ssh ---------------------------------------------------------------------------------------------------

const isServer = (host: string) => host === SERVER_IP || host === SERVER_NAME;
const FAIL_PERMISSION = (user: string, host: string, methods: string) => `${user}@${host}: Permission denied (${methods}).\n`;

/** What the firewall and sshd do with a connection from the laptop to a port: nothing answers (timeout), a reset (refused) or open. */
function reach(state: MachineState, port: number): "timeout" | "refused" | "open" {
  const v = verdict(fwOf(state), LAPTOP_IP, port);
  if (v === "drop") return "timeout";
  if (v === "reject") return "refused";
  return sshActive(state) && !!state.remote?.loaded && loadedPort(state) === port ? "open" : "refused";
}

type Opts = Record<string, string>;
const strictOf = (o: Opts) => (o.stricthostkeychecking ?? "ask").toLowerCase();

const journal = (state: MachineState, line: string) => state.systemd?.journal["ssh.service"]?.push(line);

/** Connects as `user` from the laptop. Returns an error result, or null when the session is open. */
function connect(state: MachineState, user: string, host: string, port: number, o: Opts, stdin: string | null, prompt: boolean): { error: Result | null; strictNo: boolean; warn?: string } {
  const lab = remoteOf(state);
  const at = state.log.length;
  const strict = strictOf(o);
  const note = (result: RemoteState["tests"][number]["result"], strictNo = false) => lab.tests.push({ user, port, result, at, strictNo: strictNo || undefined });
  const r = reach(state, port);
  if (r !== "open") {
    note(r);
    return { error: fail(`ssh: connect to host ${host} port ${port}: Connection ${r === "timeout" ? "timed out" : "refused"}\n`, 255), strictNo: false };
  }
  const body = serverKey(state) ?? HOST_BODY;
  const known = knownFor(state);
  const path = knownPath(state);
  const shown = `${baseName(parentOf(path)) === ".ssh" ? parentOf(parentOf(path)) : parentOf(path)}/${KNOWN_HOSTS}`;
  let strictNo = false;
  if (known.length && known.every((k) => k.body !== body)) {
    const banner = `@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\n@    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\nIT IS POSSIBLE THAT SOMEONE IS DOING SOMETHING NASTY!\nSomeone could be eavesdropping on you right now (man-in-the-middle attack)!\nIt is also possible that a host key has just been changed.\nThe fingerprint for the ED25519 key sent by the remote host is\nSHA256:${fingerprint(body)}.\nPlease contact your system administrator.\nAdd correct host key in ${shown} to get rid of this message.\nOffending ED25519 key in ${shown}:${known[0].line}\n`;
    if (strict !== "no" && strict !== "off") {
      note("changed");
      return { error: fail(`${banner}Host key for ${host} has changed and you have requested strict checking.\nHost key verification failed.\n`, 255), strictNo: false };
    }
    strictNo = true;
  } else if (!known.length) {
    const fpText = `SHA256:${fingerprint(body)}`;
    if (strict === "no" || strict === "off" || strict === "accept-new") {
      addKnown(state, host);
      lab.trusts.push({ how: "option", at });
      strictNo = strict !== "accept-new";
    } else {
      const answer = (stdin ?? "").split("\n")[0].trim();
      const question = `The authenticity of host '${host} (${SERVER_IP})' can't be established.\nED25519 key fingerprint is ${fpText}.\nThis key is not known by any other names.\nAre you sure you want to continue connecting (yes/no/[fingerprint])? `;
      if (!prompt || answer === "" || (answer !== "yes" && answer !== fpText)) {
        note("unverified");
        const wrong = answer && answer !== "no" ? "Please type 'yes', 'no' or the fingerprint: " : "";
        const hint = stdin === null ? "[HackLynx simulation] This terminal cannot type at the prompt. Answer it on the command line, for example: echo yes | ssh ...\n" : "";
        return { error: { out: "", err: `${question}${wrong}\nHost key verification failed.\n${hint}`, code: 255 }, strictNo: false };
      }
      addKnown(state, host);
      lab.trusts.push({ how: answer === "yes" ? "yes" : "fingerprint", at });
    }
  }
  const loaded = Object.fromEntries((lab.loaded || "").split("\n").filter(Boolean).map((l) => [l.slice(0, l.indexOf(" ")), l.slice(l.indexOf(" ") + 1)])) as Record<string, string>;
  const keyOk = user === "priya" && (readFile(state, "/home/priya/.ssh/authorized_keys") ?? "").split("\n").some((l) => l.split(/\s+/).includes(PRIYA_BODY));
  if (!keyOk) {
    note("denied", strictNo);
    journal(state, `sshd[2803]: Connection closed by authenticating user ${user} ${LAPTOP_IP} port 49822 [preauth]`);
    return { error: fail(FAIL_PERMISSION(user, host, loaded.passwordauthentication === "no" ? "publickey" : "publickey,password"), 255), strictNo };
  }
  note("ok", strictNo);
  const warn = lab.trusts.length && lab.trusts[lab.trusts.length - 1].at === at ? `Warning: Permanently added '${host}' (ED25519) to the list of known hosts.\n` : undefined;
  journal(state, `sshd[2802]: Accepted publickey for ${user} from ${LAPTOP_IP} port 49822 ssh2: ED25519 SHA256:${fingerprint(PRIYA_BODY)}`);
  return { error: null, strictNo, warn };
}

function parseForward(spec: string): { bind: string; port: number; host: string; hostPort: number } | null {
  const parts = spec.split(":");
  const num = (t: string) => /^\d+$/.test(t) && Number(t) > 0 && Number(t) < 65536;
  if (parts.length === 3 && num(parts[0]) && num(parts[2])) return { bind: "localhost", port: Number(parts[0]), host: parts[1], hostPort: Number(parts[2]) };
  if (parts.length === 4 && num(parts[1]) && num(parts[3])) return { bind: parts[0] || "*", port: Number(parts[1]), host: parts[2], hostPort: Number(parts[3]) };
  return null;
}

function runSsh(ctx: Ctx, args: string[]): Result | null {
  const { state } = ctx;
  const o: Opts = {};
  let port = 22;
  let login = "";
  let noShell = false;
  const forwards: string[] = [];
  const rest: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === "-o" && args[i + 1]) {
      const [k, ...v] = args[(i += 1)].split(/[=\s]+/);
      o[k.toLowerCase()] = v.join("=");
    } else if (a === "-p" && args[i + 1]) port = Number(args[(i += 1)]);
    else if (a === "-l" && args[i + 1]) login = args[(i += 1)];
    else if (a === "-L" && args[i + 1]) forwards.push(args[(i += 1)]);
    else if ((a === "-i" || a === "-F") && args[i + 1]) i += 1;
    else if (rest.length === 0 && /^-[vqTNfn46AaXxC]+$/.test(a)) noShell ||= a.includes("N");
    else if (rest.length === 0 && a.startsWith("-")) return fail(`ssh: unknown option ${a}\n`, 255);
    else rest.push(a);
  }
  if (!rest.length) return fail("usage: ssh [-46AaCfGgKkMNnqsTtVvXxYy] [-B bind_interface] [-b bind_address] [-c cipher_spec]\n           [-D [bind_address:]port] [-E log_file] [-e escape_char] [-F configfile]\n           [-i identity_file] [-J destination] [-L address] [-l login_name] [-o option] [-p port]\n           destination [command [argument ...]]\n", 255);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return fail(`Bad port '${args[args.indexOf("-p") + 1]}'\n`, 255);
  const target = rest[0];
  const at = target.indexOf("@");
  const host = at >= 0 ? target.slice(at + 1) : target;
  if (!isServer(host)) return fail(`ssh: Could not resolve hostname ${host}: Name or service not known\n`, 255);
  const user = at >= 0 ? target.slice(0, at) : login || state.user;
  const specs: NonNullable<ReturnType<typeof parseForward>>[] = [];
  for (const text of forwards) {
    const f = parseForward(text);
    if (!f) return fail(`Bad local forwarding specification '${text}'\n`, 255);
    specs.push(f);
  }
  const { error, warn } = connect(state, user, host, port, o, ctx.stdin, true);
  if (error) return error;
  const tell = (r: Result): Result => (warn ? { ...r, err: warn + r.err } : r);
  const lab = remoteOf(state);
  for (const f of specs) lab.forwards.push({ ...f, at: state.log.length });
  if (specs.length || noShell) return tell(ok(noShell ? "[HackLynx simulation] The tunnel stays open in the background of this simulation.\n" : `Connected to ${SERVER_NAME} as ${user} with a key. The forward stays open in the background of this simulation.\n`));
  const command = rest.slice(1).join(" ");
  if (command === "hostname") return tell(ok(`${SERVER_NAME}\n`));
  if (command === "whoami") return tell(ok(`${user}\n`));
  return tell(ok(`Connected to ${SERVER_NAME} as ${user} with a key. (This simulation closes the session here.)\n`));
}

// ---- scp and rsync -----------------------------------------------------------------------------------------

type Remote = { user: string; host: string; path: string };
function parseRemote(text: string): Remote | null {
  const m = /^(?:([^@/:\s]+)@)?([^:/\s]+):(.*)$/.exec(text);
  return m && isServer(m[2]) ? { user: m[1] ?? "", host: m[2], path: m[3] } : null;
}
/** The remote path as the server sees it: relative paths start in the user's home. */
const remotePath = (state: MachineState, r: Remote, user: string) => resolve({ ...state, cwd: `/home/${user}`, vars: { HOME: { value: `/home/${user}`, exported: true } } }, r.path || ".");

const under = (state: MachineState, path: string) => Object.keys(state.nodes).filter((p) => p.startsWith(`${path}/`)).sort();
const rel = (base: string, path: string) => path.slice(base.length + 1);

/** Whether `user` may write in a directory of app01: the owner (or the group) with the bit set, or others. */
function canWriteIn(state: MachineState, path: string, user: string) {
  const n = state.nodes[path];
  if (!n || n.type !== "dir") return false;
  if (user === "root") return true;
  if (n.owner === user) return (n.mode & 0o200) !== 0;
  if (n.group === user) return (n.mode & 0o020) !== 0;
  return (n.mode & 0o002) !== 0;
}
function canRead(state: MachineState, path: string, user: string) {
  const n = state.nodes[path];
  if (!n) return false;
  if (n.owner === user) return (n.mode & 0o400) !== 0;
  if (n.group === user) return (n.mode & 0o040) !== 0;
  return (n.mode & 0o004) !== 0;
}

/** The connection scp and rsync make: they need a trusted host key and Priya's key, and cannot answer the first-contact prompt. */
function copyGate(state: MachineState, user: string, host: string, port: number, o: Opts, stdin: string | null): Result | null {
  const { error } = connect(state, user, host, port, o, stdin, false);
  return error;
}

function runScp(ctx: Ctx, args: string[]): Result | null {
  const { state } = ctx;
  const o: Opts = {};
  let port = 22;
  let recursive = false;
  let quiet = false;
  const operands: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === "-P" && args[i + 1]) port = Number(args[(i += 1)]);
    else if (a === "-o" && args[i + 1]) {
      const [k, ...v] = args[(i += 1)].split(/[=\s]+/);
      o[k.toLowerCase()] = v.join("=");
    } else if ((a === "-i" || a === "-F") && args[i + 1]) i += 1;
    else if (/^-[rqpvCB346]+$/.test(a)) {
      recursive ||= a.includes("r");
      quiet ||= a.includes("q");
    } else if (a.startsWith("-")) return fail(`scp: unknown option -- ${a.replace(/^-+/, "")}\nusage: scp [-346ABCOpqRrsTv] [-c cipher] [-D sftp_server_path] [-F ssh_config]\n           [-i identity_file] [-J destination] [-l limit] [-o ssh_option]\n           [-P port] [-S program] [-X sftp_option] source ... target\n`, 1);
    else operands.push(a);
  }
  if (operands.length < 2) return fail("usage: scp [-346ABCOpqRrsTv] [-c cipher] [-D sftp_server_path] [-F ssh_config]\n           [-i identity_file] [-J destination] [-l limit] [-o ssh_option]\n           [-P port] [-S program] [-X sftp_option] source ... target\n", 1);
  const dest = operands[operands.length - 1];
  const sources = operands.slice(0, -1);
  const remoteDest = parseRemote(dest);
  const remoteSources = sources.map(parseRemote);
  if (!remoteDest && !remoteSources.some(Boolean)) {
    // No colon: scp treats both as local paths and copies on this machine, as cp would.
    if (sources.length !== 1) return fail(`scp: ambiguous target\n`, 1);
    const from = resolve(state, sources[0]);
    const n = state.nodes[from];
    if (!n) return fail(`scp: ${sources[0]}: No such file or directory\n`, 1);
    if (n.type !== "file") return fail(`scp: ${sources[0]}: not a regular file\n`, 1);
    const target = resolve(state, dest);
    const to = state.nodes[target]?.type === "dir" ? `${target}/${baseName(from)}` : target;
    if (!state.nodes[parentOf(to)]) return fail(`scp: ${dest}: No such file or directory\n`, 1);
    state.nodes[to] = { type: "file", owner: state.user, group: state.user, mode: n.mode, mtime: STAMP, content: n.content };
    return ok(quiet ? "" : `${baseName(from).padEnd(40)}100% ${String(n.content.length).padStart(5)}     ${(n.content.length / 1024).toFixed(1)}KB/s   00:00\n`);
  }
  const lab = remoteOf(state);
  const copied: string[] = [];
  const progress = (name: string, size: number) => (quiet ? "" : `${name.padEnd(40)}100% ${String(size).padStart(5)}     ${(size / 1024).toFixed(1)}KB/s   00:00\n`);
  let out = "";
  if (remoteDest) {
    if (remoteSources.some(Boolean)) return fail("scp: remote to remote copies are not supported in this simulation\n", 1);
    const user = remoteDest.user || state.user;
    const gate = copyGate(state, user, remoteDest.host, port, o, ctx.stdin);
    if (gate) return gate;
    const target = remotePath(state, remoteDest, user);
    for (const src of sources) {
      const from = resolve(state, src);
      const n = state.nodes[from];
      if (!n) return fail(`scp: ${src}: No such file or directory\n`, 1);
      const intoDir = state.nodes[target]?.type === "dir" || dest.endsWith("/") || sources.length > 1;
      if (intoDir && state.nodes[target]?.type !== "dir") return fail(`scp: dest open "${target}": No such file or directory\nscp: failed to upload file ${src} to ${remoteDest.path}\n`, 1);
      const to = intoDir ? `${target}/${baseName(from)}` : target;
      if (!canWriteIn(state, intoDir ? target : parentOf(target), user)) return fail(`scp: dest open "${to}": Permission denied\nscp: failed to upload file ${src} to ${remoteDest.path}\n`, 1);
      if (n.type === "dir") {
        if (!recursive) return fail(`scp: ${src}: not a regular file\n`, 1);
        copyTree(state, from, to, user);
        for (const p of under(state, from)) if (state.nodes[p].type === "file") out += progress(rel(from, p), (state.nodes[p] as { content: string }).content.length);
      } else if (n.type === "file") {
        state.nodes[to] = { type: "file", owner: user, group: user, mode: n.mode, mtime: STAMP, content: n.content };
        out += progress(baseName(from), n.content.length);
      }
      copied.push(to);
    }
    lab.copies.push({ kind: "scp", dry: false, delete: false, to: copied.join(","), at: state.log.length });
    return ok(out);
  }
  const remote = remoteSources.find(Boolean) as Remote;
  if (!remoteSources.every(Boolean)) return fail("scp: all sources must be on the same machine in this simulation\n", 1);
  const user = remote.user || state.user;
  const gate = copyGate(state, user, remote.host, port, o, ctx.stdin);
  if (gate) return gate;
  const localTarget = resolve(state, dest);
  for (let k = 0; k < sources.length; k += 1) {
    const r = remoteSources[k] as Remote;
    const from = remotePath(state, r, user);
    const n = state.nodes[from];
    if (!n) return fail(`scp: ${from}: No such file or directory\n`, 1);
    if (!canRead(state, from, user)) return fail(`scp: ${from}: Permission denied\n`, 1);
    const intoDir = state.nodes[localTarget]?.type === "dir";
    const to = intoDir ? `${localTarget}/${baseName(from)}` : localTarget;
    if (n.type === "dir") {
      if (!recursive) return fail(`scp: ${from}: not a regular file\n`, 1);
      copyTree(state, from, to, state.user);
      for (const p of under(state, from)) if (state.nodes[p].type === "file") out += progress(rel(from, p), (state.nodes[p] as { content: string }).content.length);
    } else if (n.type === "file") {
      if (!state.nodes[parentOf(to)]) return fail(`scp: local "${to}": No such file or directory\n`, 1);
      state.nodes[to] = { type: "file", owner: state.user, group: state.user, mode: n.mode, mtime: STAMP, content: n.content };
      out += progress(baseName(from), n.content.length);
    }
    copied.push(from);
  }
  lab.copies.push({ kind: "scp", dry: false, delete: false, to: copied.join(","), at: state.log.length });
  return ok(out);
}

function copyTree(state: MachineState, from: string, to: string, owner: string) {
  dir(state, to, owner, owner);
  for (const p of under(state, from)) {
    const n = state.nodes[p];
    const dest = `${to}/${rel(from, p)}`;
    if (n.type === "dir") dir(state, dest, owner, owner, n.mode);
    else if (n.type === "file") node(state, dest, { type: "file", owner, group: owner, mode: n.mode, mtime: STAMP, content: n.content });
  }
}

function runRsync(ctx: Ctx, args: string[]): Result | null {
  const { state } = ctx;
  const o: Opts = {};
  const f = { a: false, v: false, n: false, z: false, r: false, del: false };
  const operands: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === "--dry-run") f.n = true;
    else if (a === "--delete" || a.startsWith("--delete-")) f.del = true;
    else if (a === "--archive") f.a = true;
    else if (a === "--verbose") f.v = true;
    else if (a === "--compress") f.z = true;
    else if (a === "--recursive") f.r = true;
    else if (a === "-e" && args[i + 1]) i += 1;
    else if (a.startsWith("--")) continue;
    else if (/^-[a-zA-Z]+$/.test(a)) {
      for (const c of a.slice(1)) {
        if (c === "a") f.a = true;
        else if (c === "v") f.v = true;
        else if (c === "n") f.n = true;
        else if (c === "z") f.z = true;
        else if (c === "r") f.r = true;
      }
    } else operands.push(a);
  }
  if (operands.length < 2) return null;
  const dest = parseRemote(operands[operands.length - 1]);
  const sources = operands.slice(0, -1);
  if (!dest && !sources.some((s) => parseRemote(s))) return null;
  if (!dest) return fail("[HackLynx simulation] rsync in this project pushes from the laptop to app01, as in: rsync -avz release/ priya@192.168.10.20:/srv/app/\n", 1);
  if (sources.length !== 1) return fail("[HackLynx simulation] Give rsync one source folder in this project.\n", 1);
  const user = dest.user || state.user;
  const gate = copyGate(state, user, dest.host, 22, o, ctx.stdin);
  if (gate) return gate;
  const src = sources[0];
  const from = resolve(state, src.replace(/\/+$/, "") || "/");
  const n = state.nodes[from];
  if (!n) return fail(`rsync: [sender] link_stat "${from}" failed: No such file or directory (2)\nrsync error: some files/attrs were not transferred (see previous errors) (code 23) at main.c(1338) [sender=3.2.7]\n`, 23);
  const recursive = f.a || f.r;
  if (n.type === "dir" && !recursive) return fail(`skipping directory ${src.replace(/\/+$/, "")}\n`, 0);
  let target = remotePath(state, dest, user);
  const trailing = src.endsWith("/");
  if (n.type === "dir" && !trailing) target = `${target}/${baseName(from)}`;
  const listed: string[] = [];
  let total = 0;
  let sent = 0;
  const write = (path: string, make: FsNode) => {
    if (!f.n) state.nodes[path] = make;
  };
  const parent = n.type === "dir" ? target : parentOf(target);
  if (!f.n || state.nodes[parent]) {
    if (!state.nodes[parent]) {
      if (!canWriteIn(state, parentOf(parent), user)) return fail(`rsync: [Receiver] mkdir "${parent}" failed: Permission denied (13)\nrsync error: error in file IO (code 11) at main.c(795) [Receiver=3.2.7]\n`, 11);
    } else if (!canWriteIn(state, parent, user)) return fail(`rsync: [Receiver] mkstemp "${parent}/.tmp" failed: Permission denied (13)\nrsync error: some files/attrs were not transferred (see previous errors) (code 23) at main.c(1338) [sender=3.2.7]\n`, 23);
  }
  if (n.type === "file") {
    const cur = state.nodes[target];
    total = n.content.length;
    if (!cur || cur.type !== "file" || cur.content !== n.content) {
      listed.push(baseName(from));
      sent += n.content.length;
      write(target, { type: "file", owner: user, group: user, mode: n.mode, mtime: STAMP, content: n.content });
    }
  } else {
    if (!state.nodes[target]) {
      write(target, { type: "dir", owner: user, group: user, mode: n.mode, mtime: STAMP });
      listed.push("./");
    }
    const items = under(state, from);
    for (const p of items) {
      const item = state.nodes[p];
      const to = `${target}/${rel(from, p)}`;
      if (item.type === "dir") {
        if (!state.nodes[to]) {
          write(to, { type: "dir", owner: user, group: user, mode: item.mode, mtime: STAMP });
          listed.push(`${rel(from, p)}/`);
        }
      } else if (item.type === "file") {
        total += item.content.length;
        const cur = state.nodes[to];
        if (!cur || cur.type !== "file" || cur.content !== item.content) {
          listed.push(rel(from, p));
          sent += item.content.length;
          write(to, { type: "file", owner: user, group: user, mode: item.mode, mtime: STAMP, content: item.content });
        }
      }
    }
    if (f.del) {
      const known = new Set(items.map((p) => rel(from, p)));
      for (const p of under(state, target).reverse()) {
        const r = rel(target, p);
        if (known.has(r)) continue;
        listed.push(`deleting ${r}`);
        if (!f.n) delete state.nodes[p];
      }
    }
  }
  remoteOf(state).copies.push({ kind: "rsync", dry: f.n, delete: f.del, to: target, at: state.log.length });
  if (!f.v) return ok("");
  const wire = Math.ceil(sent * (f.z ? 0.6 : 1)) + 36 + listed.length * 24;
  const group = (v: number) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return ok(`sending incremental file list\n${listed.map((l) => `${l}\n`).join("")}\nsent ${group(wire)} bytes  received ${group(19 + listed.length * 6)} bytes  ${group(Math.floor(wire * 1.1))}.00 bytes/sec\ntotal size is ${group(total)}  speedup is ${(total / Math.max(1, wire)).toFixed(2)}${f.n ? " (DRY RUN)" : ""}\n`);
}

// ---- ssh-keygen ---------------------------------------------------------------------------------------------

function runKeygen(state: MachineState, args: string[]): Result | null {
  const at = (flag: string) => args.indexOf(flag);
  const fingerprintFlag = args.some((a) => a === "-l" || a === "-lf");
  if (fingerprintFlag) {
    const f = args[at("-lf") >= 0 ? at("-lf") + 1 : at("-f") + 1];
    if (!f || f.startsWith("-")) return null;
    const text = readFile(state, resolve(state, f));
    if (text === null) return fail(`${f}: No such file or directory\n`, 1);
    const m = /^(ssh-ed25519|ssh-rsa)\s+(\S+)(?:\s+(.*))?$/m.exec(text);
    if (!m) return fail(`${f} is not a public key file.\n`, 1);
    return ok(`256 SHA256:${fingerprint(m[2])} ${(m[3] ?? "no comment").trim()} (ED25519)\n`);
  }
  if (at("-R") >= 0) {
    const host = args[at("-R") + 1];
    if (!host) return null;
    const path = args.includes("-f") ? resolve(state, args[at("-f") + 1]) : knownPath(state);
    const text = readFile(state, path);
    if (text === null) return fail(`${path} not found.\n`, 1);
    const lines = text.split("\n");
    const found: number[] = [];
    const keep = lines.filter((raw, i) => {
      const names = raw.trim().split(/\s+/)[0].split(",");
      const hit = raw.trim() !== "" && !raw.startsWith("#") && names.includes(host);
      if (hit) found.push(i + 1);
      return !hit;
    });
    if (!found.length) return ok(`Host ${host} not found in ${path}\n`);
    const old = state.nodes[path];
    if (old?.type !== "file") return fail(`${path} not found.\n`, 1);
    state.nodes[`${path}.old`] = { ...old, content: old.content };
    old.content = keep.join("\n");
    return ok(`${found.map((l) => `# Host ${host} found: line ${l}\n`).join("")}${path} updated.\nOriginal contents retained as ${path}.old\n`);
  }
  return null;
}

// ---- curl ----------------------------------------------------------------------------------------------------

const DASHBOARD = "<html><head><title>app01 monitoring</title></head><body><h1>Monitoring dashboard</h1><p>orders-portal: healthy</p></body></html>\n";

function runCurl(state: MachineState, args: string[]): Result | null {
  const url = args.find((a) => /^https?:\/\//.test(a) || /^[\w.-]+(:\d+)?(\/.*)?$/.test(a));
  if (!url) return fail("curl: try 'curl --help' or 'curl --manual' for more information\n", 2);
  const m = /^(?:https?:\/\/)?([^/:]+)(?::(\d+))?/.exec(url);
  if (!m) return fail(`curl: (3) URL rejected: Malformed input to a URL function\n`, 3);
  const host = m[1];
  const port = Number(m[2] ?? (url.startsWith("https") ? 443 : 80));
  const lab = remoteOf(state);
  const done = (good: boolean) => lab.curls.push({ url, ok: good, at: state.log.length });
  if (host === DASH_HOST) {
    done(false);
    return fail(`curl: (28) Failed to connect to ${host} port ${port} after 5001 ms: Timeout was reached\n`, 28);
  }
  if (host !== "localhost" && host !== "127.0.0.1") return fail(`curl: (6) Could not resolve host: ${host}\n`, 6);
  const fwd = lab.forwards.find((x) => x.port === port && ["localhost", "127.0.0.1", "*", "0.0.0.0", ""].includes(x.bind));
  if (!fwd) {
    done(false);
    return fail(`curl: (7) Failed to connect to ${host} port ${port} after 0 ms: Couldn't connect to server\n`, 7);
  }
  if (fwd.host === DASH_HOST && fwd.hostPort === DASH_PORT) {
    done(true);
    return ok(DASHBOARD);
  }
  done(false);
  return fail("curl: (56) Recv failure: Connection reset by peer\n", 56);
}

// ---- dispatch ------------------------------------------------------------------------------------------------

export const REMOTE_COMMANDS = ["ssh", "scp", "rsync", "ssh-keygen", "curl", "sshd"];

export function runRemoteCommand(ctx: Ctx, name: string, args: string[]): Result | null {
  const { state } = ctx;
  if (!state.remote) return null;
  switch (name) {
    case "ssh":
      return runSsh(ctx, args);
    case "scp":
      return runScp(ctx, args);
    case "rsync":
      return runRsync(ctx, args);
    case "ssh-keygen":
      return runKeygen(state, args);
    case "curl":
      return runCurl(state, args);
    case "sshd":
      return runSshdRemote(state, args);
    default:
      return null;
  }
}
