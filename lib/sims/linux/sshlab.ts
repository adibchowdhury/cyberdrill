import { fail, ok } from "./commands";
import type { Result } from "./commands";
import { createUser, readDb, writeDb } from "./accounts";
import { CLOCK, readFile } from "./fs";
import { SSH_DIR, SSH_MAIN, effectiveSettings, effectiveText, readSsh, sshValid } from "./harden";
import { logAuth } from "./sudoers";
import { addService, seedSystemd } from "./systemd";
import type { MachineState, SshLabState } from "./types";

/**
 * web01 and its SSH server. The configuration is read the way OpenSSH reads it (the main file and its drop-ins, first value wins),
 * and the running sshd keeps the settings it loaded at its last reload. `ssh` tests play the admin's laptop: each admin has one
 * private key there, and a login works only when the server's loaded settings allow it and the public key sits in that user's
 * authorized_keys with permissions StrictModes accepts. Nothing is stored about what is "fixed": it follows from the files.
 */

export const SSH_HOST = "web01";
export const SSH_IP = "192.168.10.20";
const STAMP = CLOCK.toISOString();
const AUTH_LOG = "/var/log/auth.log";
export const CLIENT_KEYS: Record<string, string> = {
  priya: "AAAAC3NzaC1lZDI1NTE5AAAAIPriya0Laptop7Qd2uXk9WmZb4nVhT1sJcRfEo8LaGyP",
  sam: "AAAAC3NzaC1lZDI1NTE5AAAAISam0Laptop3Hn6vBc0YtUe5DwKxM9ZjQrLo2PfAiG7Nd",
};
const fingerprint = (user: string) => `SHA256:${CLIENT_KEYS[user].slice(-24)}${user === "sam" ? "Kx2" : "Pr7"}`;

const MAIN = `# This is the sshd server system-wide configuration file.  See
# sshd_config(5) for more information.

Include /etc/ssh/sshd_config.d/*.conf

#Port 22
#PermitRootLogin prohibit-password
#PubkeyAuthentication yes
#PasswordAuthentication yes
KbdInteractiveAuthentication no
UsePAM yes
X11Forwarding yes
PrintMotd no
AcceptEnv LANG LC_*
Subsystem sftp /usr/lib/openssh/sftp-server
`;

const AUTH_SEED = `2026-12-15T02:11:07.120000+00:00 web01 sshd[1881]: Failed password for root from 203.0.113.44 port 51022 ssh2
2026-12-15T02:11:09.120000+00:00 web01 sshd[1883]: Failed password for invalid user admin from 203.0.113.44 port 51030 ssh2
2026-12-15T02:11:12.120000+00:00 web01 sshd[1885]: Failed password for invalid user test from 203.0.113.44 port 51044 ssh2
2026-12-15T02:11:15.120000+00:00 web01 sshd[1887]: Failed password for root from 203.0.113.44 port 51058 ssh2
2026-12-15T02:11:18.120000+00:00 web01 sshd[1889]: Failed password for invalid user oracle from 203.0.113.44 port 51071 ssh2
2026-12-15T02:11:21.120000+00:00 web01 sshd[1891]: Failed password for root from 203.0.113.44 port 51090 ssh2
2026-12-15T09:40:02.120000+00:00 web01 sshd[2410]: Accepted password for priya from 192.168.10.55 port 49812 ssh2
2026-12-15T16:21:40.120000+00:00 web01 sshd[2733]: Authentication refused: bad ownership or modes for directory /home/sam
2026-12-15T16:21:44.120000+00:00 web01 sshd[2733]: Accepted password for sam from 192.168.10.61 port 50288 ssh2
`;

const NOTE = `Subject: CHG-3029 SSH on web01

Hi,
web01 (192.168.10.20) is on a network that bots can reach and its auth log is full
of guesses. Two admins, Priya and Sam, log in as themselves and use sudo. I want
passwords and direct root login off, but I do not want to find out at 2 a.m. that
nobody can get in. Make the change safely and show me how you proved it worked.
Put what you found and what you changed in ~/CHG-3029-notes.txt.
Rosa
`;

export const sshLabOf = (state: MachineState): SshLabState => (state.sshlab ??= { loaded: "", tests: [], proofs: [] });

const keyLine = (user: string) => `ssh-ed25519 ${CLIENT_KEYS[user]} ${user}@laptop\n`;

export function seedSshLab(state: MachineState) {
  const file = (path: string, content: string, owner = "root", group = "root", mode = 0o644) => (state.nodes[path] = { type: "file", owner, group, mode, mtime: STAMP, content });
  const dir = (path: string, owner = "root", group = "root", mode = 0o755) => (state.nodes[path] = { type: "dir", owner, group, mode, mtime: STAMP });
  state.hostname = SSH_HOST;
  for (const [name, uid, comment] of [["priya", 1001, "Priya Nair"], ["sam", 1002, "Sam Okafor"]] as const) createUser(state, { name, uid, createHome: true, shell: "/bin/bash", comment });
  const db = readDb(state);
  db.group.find((g) => g.name === "sudo")?.members.push("priya", "sam");
  writeDb(state, db);
  dir(SSH_DIR);
  file(SSH_MAIN, MAIN);
  file(`${SSH_DIR}/50-cloud-init.conf`, "PasswordAuthentication yes\n");
  // Priya's key is installed correctly. Sam's home and key file are writable by everyone, so StrictModes ignores the key.
  dir("/home/priya/.ssh", "priya", "priya", 0o700);
  file("/home/priya/.ssh/authorized_keys", keyLine("priya"), "priya", "priya", 0o600);
  dir("/home/sam/.ssh", "sam", "sam", 0o755);
  file("/home/sam/.ssh/authorized_keys", keyLine("sam"), "sam", "sam", 0o666);
  (state.nodes["/home/sam"] as { mode: number }).mode = 0o777;
  state.nodes[AUTH_LOG] = { type: "file", owner: "syslog", group: "adm", mode: 0o640, mtime: STAMP, content: AUTH_SEED };
  file(`/home/${state.user}/rosa-note.txt`, NOTE, state.user, state.user);
  seedSystemd(state);
  addService(state, "ssh", "OpenBSD Secure Shell server", "/usr/sbin/sshd -D $SSHD_OPTS", 812);
  const lab = sshLabOf(state);
  lab.loaded = effectiveText(state);
  for (const line of AUTH_SEED.trimEnd().split("\n")) state.systemd!.journal["ssh.service"]?.push(line.replace(/^\S+ web01 /, ""));
}

// ---- sshd -t and sshd -T ----------------------------------------------------------------------------

export function runSshdLab(state: MachineState, args: string[]): Result | null {
  if (!state.sshlab) return null;
  const flags = args.filter((a) => a.startsWith("-"));
  const test = flags.includes("-t");
  const extended = flags.includes("-T");
  if (!test && !extended) return fail("usage: sshd [-46DdeGiqTtV] [-C connection_spec] [-c host_cert_file]\n            [-E log_file] [-f config_file] [-g login_grace_time]\n            [-h host_key_file] [-o option] [-p port] [-u len]\n", 1);
  if (state.user !== "root") return fail("sshd: no hostkeys available -- exiting.\n", 1);
  const { errors } = readSsh(state);
  if (errors.length) return fail(`${errors.join("\n")}\n${errors[0].split(" line ")[0]}: terminating, ${errors.length} bad configuration options\n`, 255);
  if (test) return ok("");
  const text = effectiveText(state);
  sshLabOf(state).proofs.push({ text, at: state.log.length });
  return ok(text);
}

/** After systemctl: a start, restart or reload of ssh makes sshd load the files as they are now. The unit tests them first, so a broken file keeps the old settings. */
export function afterSystemctlSshLab(state: MachineState, args: string[], result: Result) {
  if (!state.sshlab || result.code !== 0) return;
  const words = args.filter((a) => !a.startsWith("-"));
  const verb = words[0];
  const units = words.slice(1).map((u) => u.replace(/\.service$/, ""));
  if (!["start", "restart", "reload"].includes(verb) || !units.some((u) => u === "ssh" || u === "sshd")) return;
  if (!sshValid(state)) {
    state.systemd?.journal["ssh.service"]?.push("sshd: configuration test failed; keeping the previous settings.");
    return;
  }
  state.sshlab.loaded = effectiveText(state);
  state.systemd?.journal["ssh.service"]?.push("Received SIGHUP; restarting.", "Server listening on 0.0.0.0 port 22.");
}

// ---- the ssh test client ----------------------------------------------------------------------------------

const parseLoaded = (text: string) => Object.fromEntries(text.split("\n").filter(Boolean).map((l) => [l.slice(0, l.indexOf(" ")), l.slice(l.indexOf(" ") + 1)])) as Record<string, string>;
export const loadedSettings = (state: MachineState) => parseLoaded(state.sshlab?.loaded ?? "");

type Perm = { ok: boolean; refusal: string | null };

/** What StrictModes checks: the key file, its folder and the home folder must belong to the user (or root) and not be writable by group or others. */
function strictModes(state: MachineState, user: string): Perm {
  const home = user === "root" ? "/root" : `/home/${user}`;
  const owner = (path: string) => {
    const n = state.nodes[path];
    return !!n && (n.owner === user || n.owner === "root") && (n.mode & 0o022) === 0;
  };
  for (const [kind, path] of [["file", `${home}/.ssh/authorized_keys`], ["directory", `${home}/.ssh`], ["directory", home]] as const) {
    if (!owner(path)) return { ok: false, refusal: `Authentication refused: bad ownership or modes for ${kind} ${path}` };
  }
  return { ok: true, refusal: null };
}

type Attempt = { result: "ok" | "denied" | "prompt"; methods: string[]; refusal: string | null; keyOffered: boolean };

/** Decide a login against the settings the running sshd has loaded. */
export function attempt(state: MachineState, user: string, tried: { pubkey: boolean; password: boolean }): Attempt {
  const cfg = loadedSettings(state);
  const methods = [cfg.pubkeyauthentication === "yes" ? "publickey" : "", cfg.passwordauthentication === "yes" ? "password" : "", cfg.kbdinteractiveauthentication === "yes" ? "keyboard-interactive" : ""].filter(Boolean);
  const keyOffered = tried.pubkey && !!CLIENT_KEYS[user];
  const root = user === "root";
  const rootMode = cfg.permitrootlogin ?? "prohibit-password";
  const exists = root || readDb(state).passwd.some((u) => u.name === user);
  const loginAllowed = exists && (!root || rootMode !== "no");
  let refusal: string | null = null;
  if (loginAllowed && keyOffered && cfg.pubkeyauthentication === "yes") {
    const home = `/home/${user}`;
    const present = (readFile(state, `${home}/.ssh/authorized_keys`) ?? "").split("\n").some((l) => l.split(/\s+/).includes(CLIENT_KEYS[user]));
    if (present) {
      const perm = cfg.strictmodes === "no" ? ({ ok: true, refusal: null } as Perm) : strictModes(state, user);
      if (perm.ok) return { result: "ok", methods, refusal: null, keyOffered };
      refusal = perm.refusal;
    }
  }
  const passwordAllowed = loginAllowed && tried.password && cfg.passwordauthentication === "yes" && (!root || rootMode === "yes");
  return { result: passwordAllowed ? "prompt" : "denied", methods, refusal, keyOffered };
}

const addLog = (state: MachineState, line: string) => {
  const [program, ...message] = line.split(": ");
  logAuth(state, program, message.join(": "));
  state.systemd?.journal["ssh.service"]?.push(line);
};

export function runSshLab(state: MachineState, args: string[]): Result | null {
  if (!state.sshlab) return null;
  const options: Record<string, string> = {};
  let verbose = false;
  let login = "";
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "-o" && args[i + 1]) {
      const [k, ...v] = args[++i].split(/[=\s]+/);
      options[k.toLowerCase()] = v.join("=");
    } else if (a === "-l" && args[i + 1]) login = args[++i];
    else if ((a === "-i" || a === "-p" || a === "-F") && args[i + 1]) i++;
    else if (/^-[vqT46AaXxNtn]+$/.test(a)) verbose ||= a.includes("v");
    else if (a.startsWith("-")) return fail(`ssh: unknown option ${a}\n`, 255);
    else rest.push(a);
  }
  const target = rest[0];
  if (!target) return fail("usage: ssh [-46AaCfGgKkMNnqsTtVvXxYy] [-B bind_interface] [-b bind_address] [-c cipher_spec]\n           [-D [bind_address:]port] [-E log_file] [-e escape_char] [-F configfile]\n           [-i identity_file] [-J destination] [-l login_name] [-o option] [-p port]\n           destination [command [argument ...]]\n", 255);
  const at = target.indexOf("@");
  const host = at >= 0 ? target.slice(at + 1) : target;
  if (host !== SSH_HOST && host !== SSH_IP) return fail(`ssh: Could not resolve hostname ${host}: Name or service not known\n`, 255);
  const user = at >= 0 ? target.slice(0, at) : login || state.user;
  const preferred = (options.preferredauthentications ?? "publickey,keyboard-interactive,password").split(",");
  const tried = { pubkey: options.pubkeyauthentication !== "no" && preferred.includes("publickey"), password: preferred.includes("password") };
  const result = attempt(state, user, tried);
  const lab = sshLabOf(state);
  lab.tests.push({ user, pubkey: tried.pubkey, password: tried.password, result: result.result, cfg: lab.loaded, at: state.log.length });
  const src = "192.168.10.55 port 49822 ssh2";
  let debug = "";
  if (verbose) {
    debug += `OpenSSH_9.6p1 Ubuntu-3ubuntu13.5, OpenSSL 3.0.13 30 Jan 2024\ndebug1: Connecting to ${SSH_HOST} [${SSH_IP}] port 22.\ndebug1: Authentications that can continue: ${result.methods.join(",") || "none"}\n`;
    if (tried.pubkey && CLIENT_KEYS[user]) debug += `debug1: Next authentication method: publickey\ndebug1: Offering public key: /home/${user}/.ssh/id_ed25519 ED25519 ${fingerprint(user)}\n`;
    else if (tried.pubkey) debug += `debug1: Next authentication method: publickey\ndebug1: No more key files to offer for ${user}\n`;
    if (result.result === "ok") debug += `debug1: Server accepts key: /home/${user}/.ssh/id_ed25519 ED25519 ${fingerprint(user)}\nAuthenticated to ${SSH_HOST} ([${SSH_IP}]:22) using "publickey".\n`;
    else debug += `debug1: Authentications that can continue: ${result.methods.join(",") || "none"}\n`;
  }
  if (result.refusal) addLog(state, `sshd[2801]: ${result.refusal}`);
  if (result.result === "ok") {
    addLog(state, `sshd[2802]: Accepted publickey for ${user} from ${src} ${fingerprint(user)}`);
    return ok(`${debug}Connected to ${SSH_HOST} as ${user} with a key. (This simulation closes the session here.)\n`);
  }
  if (result.result === "prompt") {
    return fail(`${debug}${user}@${SSH_HOST}'s password: \nThe server is still asking for a password, so password login is ON. This simulation cannot type one.\n`, 255);
  }
  addLog(state, `sshd[2803]: Connection closed by authenticating user ${user} ${src.replace(" ssh2", "")} [preauth]`);
  return fail(`${debug}${user}@${SSH_HOST}: Permission denied (${result.methods.join(",") || "publickey"}).\n`, 255);
}

export { effectiveSettings };
