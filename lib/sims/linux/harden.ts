import { fail, ok } from "./commands";
import type { Result } from "./commands";
import { createUser, readDb, writeDb } from "./accounts";
import { CLOCK, readFile } from "./fs";
import { fwOf, verdict } from "./fw";
import { parseSudoers } from "./sudoers";
import { addService, enablement, seedSystemd } from "./systemd";
import type { FsNode, HardenState, MachineState } from "./types";

/**
 * Hardening a fresh Ubuntu 24.04 web server (web02): what listens (and which unit owns each listener, so stopping a service
 * or its socket really closes the port), the OpenSSH configuration with its drop-in files (`sshd -t`, `sshd -T`, and the
 * settings the running sshd loaded at its last reload), the account and sudo review, and the verification runs.
 */

export const HARDEN_HOST = "web02";
export const SSH_MAIN = "/etc/ssh/sshd_config";
export const SSH_DIR = "/etc/ssh/sshd_config.d";
const STAMP = CLOCK.toISOString();

/** A listener and the units that own it: the service, and a socket unit that can start the service again. */
type Row = HardenState["rows"][number];

const ROWS: Row[] = [
  { proto: "tcp", addr: "0.0.0.0", port: 22, proc: "sshd", pid: 812, service: "ssh.service" },
  { proto: "tcp", addr: "[::]", port: 22, proc: "sshd", pid: 812, service: "ssh.service" },
  { proto: "tcp", addr: "0.0.0.0", port: 23, proc: "inetd", pid: 1210, service: "inetutils-inetd.service" },
  { proto: "tcp", addr: "0.0.0.0", port: 80, proc: "nginx", pid: 931, service: "nginx.service" },
  { proto: "tcp", addr: "[::]", port: 80, proc: "nginx", pid: 931, service: "nginx.service" },
  { proto: "tcp", addr: "0.0.0.0", port: 443, proc: "nginx", pid: 931, service: "nginx.service" },
  { proto: "tcp", addr: "[::]", port: 443, proc: "nginx", pid: 931, service: "nginx.service" },
  { proto: "tcp", addr: "0.0.0.0", port: 445, proc: "smbd", pid: 1490, service: "smbd.service" },
  { proto: "tcp", addr: "127.0.0.1", port: 5432, proc: "postgres", pid: 1066, service: "postgresql.service" },
  { proto: "tcp", addr: "127.0.0.1", port: 631, proc: "cupsd", pid: 905, service: "cups.service", socket: "cups.socket" },
  { proto: "udp", addr: "0.0.0.0", port: 5353, proc: "avahi-daemon", pid: 1105, service: "avahi-daemon.service", socket: "avahi-daemon.socket" },
  { proto: "udp", addr: "127.0.0.53%lo", port: 53, proc: "systemd-resolve", pid: 655, service: "systemd-resolved.service" },
];

const NOTE = `Subject: REQ-3035 web02 baseline

Hi,
web02 is Ubuntu 24.04, built from the standard image. It goes live on Monday.
Our baseline: no unneeded services, no root login over SSH, key logins only,
sudo for named people only, a host firewall, and a checklist with evidence for
every line. Administrators are in the group sshusers. The site's own database
runs on this server for now, for the web app only.
Write the checklist to ~/baseline-checklist.txt, one line per check, starting
with [PASS], [FAIL] or [N/A], like the lesson's example.
Rosa
`;

export const hardenOf = (state: MachineState): HardenState => (state.harden ??= { sshLoaded: "", rows: ROWS.map((r) => ({ ...r })), proofs: [] });

const masked = (state: MachineState, unit: string) => {
  const node = state.nodes[`/etc/systemd/system/${unit}`];
  return node?.type === "link" && node.target === "/dev/null";
};
const isActive = (state: MachineState, unit: string) => state.systemd?.active[unit] === "active" && !masked(state, unit);

/** The listeners `ss` shows: a row exists while its service runs, or (as a placeholder owned by systemd) while its socket unit is listening. */
export function syncListeners(state: MachineState) {
  if (!state.harden) return;
  const fw = fwOf(state);
  const listeners: typeof fw.listeners = [];
  for (const row of state.harden.rows) {
    if (isActive(state, row.service)) listeners.push({ proto: row.proto, addr: row.addr, port: row.port, proc: row.proc, pid: row.pid });
    else if (row.socket && isActive(state, row.socket)) listeners.push({ proto: row.proto, addr: row.addr, port: row.port, proc: "systemd", pid: 1 });
  }
  fw.listeners = listeners;
}

function addSocket(state: MachineState, name: string, description: string, listen: string[]) {
  const systemd = seedSystemd(state);
  const file = `/usr/lib/systemd/system/${name}`;
  const content = `[Unit]\nDescription=${description}\n\n[Socket]\n${listen.map((l) => `ListenStream=${l}`).join("\n")}\n\n[Install]\nWantedBy=sockets.target\n`;
  state.nodes[file] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: STAMP, content };
  state.nodes["/etc/systemd/system/sockets.target.wants"] ??= { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: STAMP };
  state.nodes[`/etc/systemd/system/sockets.target.wants/${name}`] = { type: "link", owner: "root", group: "root", mode: 0o777, mtime: STAMP, target: file };
  systemd.loaded[name] = content;
  systemd.active[name] = "active";
  systemd.journal[name] = [`Listening on ${name} - ${description}.`];
}

/** web02: built from the standard image, with extra services, a second UID 0 account, a blanket sudo rule and an SSH drop-in that undoes the hardening one. */
export function seedHarden(state: MachineState) {
  const file = (path: string, content: string, owner = "root", group = "root", mode = 0o644): FsNode => (state.nodes[path] = { type: "file", owner, group, mode, mtime: STAMP, content });
  state.hostname = HARDEN_HOST;
  const db0 = readDb(state);
  db0.group.push({ name: "sshusers", gid: 1100, members: ["student", "ravi", "dana"] });
  writeDb(state, db0);
  for (const [name, uid, comment] of [["ravi", 1001, "Ravi Shah"], ["dana", 1002, "Dana Weiss"], ["deploy", 1003, "Deploy job"], ["backup2", 1004, "Backup copy"]] as const) {
    createUser(state, { name, uid, createHome: true, shell: "/bin/bash", comment });
  }
  const db = readDb(state);
  db.group.find((g) => g.name === "sudo")!.members.push("ravi", "dana");
  db.passwd.find((u) => u.name === "backup2")!.uid = 0;
  writeDb(state, db);
  file("/etc/sudoers.d/90-deploy", "deploy ALL=(ALL) NOPASSWD: ALL\n", "root", "root", 0o440);
  state.nodes[SSH_DIR] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: STAMP };
  file(`${SSH_DIR}/50-cloud-init.conf`, "PasswordAuthentication yes\n");
  file(`${SSH_DIR}/99-hardening.conf`, "PermitRootLogin no\nPasswordAuthentication no\nAllowGroups sshusers\n");
  file(`/home/${state.user}/rosa-note.txt`, NOTE, state.user, state.user);

  seedSystemd(state);
  addService(state, "nginx", "A high performance web server and a reverse proxy server", "/usr/sbin/nginx -g 'daemon on; master_process on;'", 931);
  addService(state, "smbd", "Samba SMB Daemon", "/usr/sbin/smbd --foreground --no-process-group", 1490);
  addService(state, "postgresql", "PostgreSQL RDBMS", "/bin/true", 1066);
  addService(state, "avahi-daemon", "Avahi mDNS/DNS-SD Stack", "/usr/sbin/avahi-daemon -s", 1105);
  addService(state, "inetutils-inetd", "Internet superserver (telnet)", "/usr/sbin/inetutils-inetd", 1210);
  addService(state, "systemd-resolved", "Network Name Resolution", "/usr/lib/systemd/systemd-resolved", 655);
  addSocket(state, "cups.socket", "CUPS Scheduler", ["/run/cups/cups.sock", "127.0.0.1:631"]);
  addSocket(state, "avahi-daemon.socket", "Avahi mDNS/DNS-SD Stack Activation Socket", ["/run/avahi-daemon/socket"]);

  const fw = fwOf(state);
  fw.active = false;
  // ufw is installed but off; its default policy is already deny incoming, as on a fresh Ubuntu server.
  fw.defaultIn = "deny";
  fw.rules = [];
  const harden = hardenOf(state);
  harden.sshLoaded = effectiveText(state);
  syncListeners(state);
}

// ---- OpenSSH configuration -----------------------------------------------------------------------

const YES_NO = new Set(["passwordauthentication", "pubkeyauthentication", "kbdinteractiveauthentication", "usepam", "x11forwarding", "permitemptypasswords", "permittty", "allowtcpforwarding", "printmotd", "strictmodes", "challengeresponseauthentication"]);
const OTHER_KEYS = new Set(["permitrootlogin", "allowgroups", "allowusers", "denyusers", "denygroups", "port", "loglevel", "maxauthtries", "logingracetime", "maxsessions", "clientaliveinterval", "clientalivecountmax", "authorizedkeysfile", "addressfamily", "authenticationmethods", "include", "subsystem", "acceptenv", "banner", "listenaddress", "hostkey", "syslogfacility"]);
const DEFAULTS: [string, string][] = [
  ["addressfamily", "any"], ["allowtcpforwarding", "yes"], ["authenticationmethods", "any"], ["authorizedkeysfile", ".ssh/authorized_keys .ssh/authorized_keys2"],
  ["clientalivecountmax", "3"], ["clientaliveinterval", "0"], ["kbdinteractiveauthentication", "no"], ["logingracetime", "120"], ["loglevel", "INFO"],
  ["maxauthtries", "6"], ["maxsessions", "10"], ["passwordauthentication", "yes"], ["permitemptypasswords", "no"], ["permitrootlogin", "without-password"],
  ["permittty", "yes"], ["port", "22"], ["pubkeyauthentication", "yes"], ["strictmodes", "yes"], ["usepam", "yes"], ["x11forwarding", "no"],
];
const ROOT_VALUES = ["yes", "no", "prohibit-password", "without-password", "forced-commands-only"];

type SshRead = { values: Map<string, string>; errors: string[] };

const confFiles = (state: MachineState) =>
  Object.keys(state.nodes)
    .filter((p) => p.startsWith(`${SSH_DIR}/`) && p.endsWith(".conf") && !p.slice(SSH_DIR.length + 1).includes("/") && state.nodes[p].type === "file")
    .sort();

/** Reads sshd_config and its Include in order. For each setting the first value wins, as OpenSSH does. */
export function readSsh(state: MachineState): SshRead {
  const values = new Map<string, string>();
  const errors: string[] = [];
  const take = (path: string) => {
    const text = readFile(state, path);
    if (text === null) return;
    text.split("\n").forEach((raw, index) => {
      const line = raw.trim();
      if (!line || line.startsWith("#")) return;
      const m = /^(\S+?)(?:\s*=\s*|\s+)(.*)$/.exec(line);
      const key = (m ? m[1] : line).toLowerCase();
      const value = (m ? m[2] : "").trim();
      const where = `${path} line ${index + 1}`;
      if (!YES_NO.has(key) && !OTHER_KEYS.has(key)) return void errors.push(`${where}: Bad configuration option: ${m ? m[1] : line}`);
      if (key === "include") {
        if (value === `${SSH_DIR}/*.conf`) for (const f of confFiles(state)) take(f);
        return;
      }
      if (!value) return void errors.push(`${where}: missing argument.`);
      if (YES_NO.has(key) && !["yes", "no"].includes(value.toLowerCase())) return void errors.push(`${where}: Bad yes/no argument: ${value}`);
      if (key === "permitrootlogin" && !ROOT_VALUES.includes(value.toLowerCase())) return void errors.push(`${where}: Bad PermitRootLogin argument: ${value}`);
      if (key === "allowgroups" || key === "allowusers" || key === "denyusers" || key === "denygroups") {
        if (!values.has(key)) values.set(key, value);
        return;
      }
      if (!values.has(key)) values.set(key, YES_NO.has(key) || key === "permitrootlogin" ? value.toLowerCase() : value);
    });
  };
  take(SSH_MAIN);
  return { values, errors };
}

/** What `sshd -T` prints: every setting, lower-case keys in alphabetical order. */
export function effectiveSettings(state: MachineState): Record<string, string> {
  const { values } = readSsh(state);
  const all = new Map(DEFAULTS);
  for (const [k, v] of values) if (k !== "subsystem" && k !== "acceptenv" && k !== "banner" && k !== "printmotd") all.set(k, v);
  return Object.fromEntries([...all.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

export function effectiveText(state: MachineState) {
  return Object.entries(effectiveSettings(state)).map(([k, v]) => `${k} ${v}`).join("\n") + "\n";
}

export const sshValid = (state: MachineState) => readSsh(state).errors.length === 0;

export function sshBaselineOk(settings: Record<string, string>) {
  return settings.permitrootlogin === "no" && settings.passwordauthentication === "no" && settings.pubkeyauthentication === "yes" && settings.allowgroups === "sshusers";
}

export function runSshd(state: MachineState, args: string[]): Result | null {
  if (!state.harden) return null;
  const flags = args.filter((a) => a.startsWith("-"));
  const test = flags.includes("-t");
  const extended = flags.includes("-T");
  if (!test && !extended) return fail("usage: sshd [-46DdeGiqTtV] [-C connection_spec] [-c host_cert_file]\n            [-E log_file] [-f config_file] [-g login_grace_time]\n            [-h host_key_file] [-o option] [-p port] [-u len]\n", 1);
  if (state.user !== "root") return fail("sshd: no hostkeys available -- exiting.\n", 1);
  const { errors } = readSsh(state);
  if (errors.length) return fail(`${errors.join("\n")}\n${errors[0].split(" line ")[0]}: terminating, ${errors.length} bad configuration options\n`, 255);
  if (test) return ok("");
  const settings = effectiveSettings(state);
  hardenOf(state).proofs.push({ kind: "ssh", ok: sshBaselineOk(settings), at: state.log.length });
  return ok(effectiveText(state));
}

/** After any systemctl call: listeners follow the units, and a start, restart or reload of ssh makes sshd load the files as they are now (the unit tests them first, so a broken file keeps the old settings). */
export function afterSystemctlHarden(state: MachineState, args: string[], result: Result) {
  if (!state.harden) return;
  syncListeners(state);
  if (result.code !== 0) return;
  const words = args.filter((a) => !a.startsWith("-"));
  const verb = words[0];
  const units = words.slice(1).map((u) => u.replace(/\.service$/, ""));
  const starts = verb === "start" || verb === "restart" || verb === "reload" || (verb === "enable" && args.includes("--now"));
  if (starts && units.some((u) => u === "ssh" || u === "sshd") && sshValid(state)) state.harden.sshLoaded = effectiveText(state);
}

/** Records a verification run, with whether the state it shows already meets the baseline. */
export function afterVerifyCommand(state: MachineState, name: string, args: string[], result: Result) {
  if (!state.harden || result.code !== 0) return;
  const h = state.harden;
  if (name === "ss" && args.some((a) => /^-[a-z]*l/.test(a))) h.proofs.push({ kind: "ports", ok: portsOk(state), at: state.log.length });
  if (name === "ufw" && args[0] === "status") h.proofs.push({ kind: "firewall", ok: firewallOk(state), at: state.log.length });
}

// ---- what the baseline needs ---------------------------------------------------------------------

const UNWANTED = ["inetutils-inetd.service", "smbd.service", "avahi-daemon.service", "avahi-daemon.socket", "cups.service", "cups.socket"];

/** The unwanted units are stopped, and will not start at boot (disabled or masked). */
export function unwantedGone(state: MachineState) {
  return UNWANTED.every((unit) => !isActive(state, unit) && enablement(state, unit.replace(/\.service$/, "")) !== "enabled");
}

const stillServing = (state: MachineState) => ["nginx.service", "ssh.service", "postgresql.service"].every((u) => isActive(state, u));

/** Only SSH and the web ports are open to the network; the database is on 127.0.0.1 only and the web server still runs. */
export function portsOk(state: MachineState) {
  const l = fwOf(state).listeners;
  const open = l.filter((x) => x.addr !== "127.0.0.1" && !x.addr.startsWith("127.0.0.53"));
  const wanted = new Set([22, 80, 443]);
  return stillServing(state) && open.every((x) => wanted.has(x.port) && x.proto === "tcp") && [22, 80, 443].every((p) => open.some((x) => x.port === p)) && l.some((x) => x.port === 5432 && x.addr === "127.0.0.1");
}

/** The firewall is on, denies incoming by default, and lets in SSH (so the admin session survives), HTTP and HTTPS and nothing else. */
export function firewallOk(state: MachineState) {
  const fw = fwOf(state);
  const admin = "192.168.10.5";
  const outside = "198.51.100.17";
  return (
    fw.active &&
    fw.defaultIn !== "allow" &&
    verdict(fw, admin, 22) === "allow" &&
    verdict(fw, outside, 80) === "allow" &&
    verdict(fw, outside, 443) === "allow" &&
    [23, 445, 631, 3306, 5432, 8080].every((p) => verdict(fw, outside, p) !== "allow")
  );
}

export function secondRootGone(state: MachineState) {
  const db = readDb(state);
  return db.passwd.filter((u) => u.uid === 0).map((u) => u.name).join(",") === "root";
}

/** deploy has no blanket rule left: either no rule at all, or only specific commands, and sudoers is still valid. */
export function deployNarrowed(state: MachineState) {
  const parsed = parseSudoers(state);
  if (parsed.errors.length) return false;
  const mine = parsed.rules.filter((r) => r.who.includes("deploy"));
  const sudoGroup = readDb(state).group.find((g) => g.name === "sudo")?.members ?? [];
  return mine.every((r) => r.entries.every((e) => e.command !== "ALL")) && ["ravi", "dana"].every((n) => sudoGroup.includes(n));
}

export function fullyUpgraded(state: MachineState) {
  const status = readFile(state, "/var/lib/dpkg/status") ?? "";
  const at = status.indexOf("Package: openssh-server");
  return at >= 0 && !/13\.5/.test(status.slice(at).split("\n\n")[0]);
}

/** The checklist is honest about what the machine now shows. */
export function checklistOk(state: MachineState) {
  const text = readFile(state, `/home/${state.user}/baseline-checklist.txt`);
  if (text === null) return false;
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => /^\[(PASS|FAIL|N\/A)\]/i.test(l));
  if (lines.length < 5) return false;
  const tag = (l: string) => /^\[(PASS|FAIL|N\/A)\]/i.exec(l)![1].toUpperCase();
  const about = (re: RegExp) => lines.filter((l) => re.test(l));
  const ssh = about(/ssh/i);
  const ports = about(/port|listen|ss -t/i);
  const auto = about(/unattended|automatic/i);
  if (!ssh.length || !ports.length || !auto.length) return false;
  const sshOk = sshBaselineOk(effectiveSettings(state)) && state.harden?.sshLoaded === effectiveText(state);
  if (ssh.some((l) => tag(l) === "PASS") && !sshOk) return false;
  if (ports.some((l) => tag(l) === "PASS") && !portsOk(state)) return false;
  // unattended-upgrades is not installed and the owner has not decided: an honest checklist records a failure, not a pass.
  if (auto.some((l) => tag(l) === "PASS")) return false;
  return ssh.some((l) => tag(l) === "PASS") && ports.some((l) => tag(l) === "PASS") && auto.some((l) => tag(l) === "FAIL");
}
