import { fail, ok } from "./commands";
import type { Result } from "./commands";
import { createUser, groupsOf, readDb } from "./accounts";
import { CLOCK, readFile } from "./fs";
import { fwOf, inNet, verdict } from "./fw";
import { addService } from "./systemd";
import type { MachineState, ShareState } from "./types";

/**
 * Sharing a folder with Linux and Windows clients from an Ubuntu file server (files01): `exportfs` and /etc/exports for NFS,
 * `testparm`, `smbpasswd` and /etc/samba/smb.conf for Samba, and two machines the learner tests from over `ssh HOST COMMAND`:
 * reports01 (a Linux server on the office network, with the NFS and SMB clients) and guest-pc (outside the office network).
 * What a client can do is worked out from the real state: the exports table the server has applied, the smb.conf that smbd
 * has loaded, Samba's own password list, the folder's owner, group and mode, the services and the host firewall.
 */

export const SHARE_COMMANDS = ["exportfs", "testparm", "smbpasswd"];
export const SUBNET = "192.168.10.0/24";
export const SHARE_PATH = "/srv/hr";
export const SERVER_NAME = "files01";
export const CLIENTS: Record<string, { ip: string; where: string }> = {
  reports01: { ip: "192.168.10.31", where: "the office network" },
  "guest-pc": { ip: "192.168.20.15", where: "another network" },
};
export const BOB_PASSWORD = "Fin2026!";

const EXPORTS_FILE = "/etc/exports";
const SMB_CONF = "/etc/samba/smb.conf";

const HANA_NOTE = `Subject: REQ-3033 HR shared folder

Hi,
The HR team uses Windows laptops and opens the folder as \\\\files01\\hr. Our two
reporting servers run Linux and need the same files under /mnt/hr. The office
network is ${SUBNET}. Only people in the hr group should be able to read or
change anything. You are on files01 (Ubuntu 24.04) and a firewall is already
in place.

I started on it: the draft /etc/exports is in place, Samba is installed and the
NFS server is installed but stopped (I stopped it while I tried things), but
nothing works yet. Alice is the one in HR who needs it. Bob is in Finance and
already has a Samba login for something else (password ${BOB_PASSWORD}), which is handy
for testing that people outside HR are turned away.

To test from another machine give ssh one command, for example:
  ssh reports01 sudo mount -t nfs4 files01:/srv/hr /mnt/hr
  ssh reports01 smbclient //files01/hr -U alice%PASSWORD -c ls
reports01 is on the office network. guest-pc is on another network and should be
refused.
Hana
`;

const EXPORTS_DRAFT = `# /etc/exports: the access control list for filesystems which may be exported
#\t\tto NFS clients.  See exports(5).
#
# Example for NFSv4:
# /srv/nfs4        gss/krb5i(rw,sync,fsid=0,crossmnt,no_subtree_check)
#
/srv/hr ${SUBNET} (rw,sync,no_subtree_check)
`;

const SMB_DEFAULT = `#
# Sample configuration file for the Samba suite for Debian GNU/Linux.
#

[global]
   workgroup = WORKGROUP
   server string = %h server (Samba, Ubuntu)
   log file = /var/log/samba/log.%m
   max log size = 1000
   logging = file
   panic action = /usr/share/samba/panic-action %d
   server role = standalone server
   obey pam restrictions = yes
   unix password sync = yes
   passwd program = /usr/bin/passwd %u
   pam password change = yes
   map to guest = bad user
   usershare allow guests = yes
`;

const FSTAB = "# /etc/fstab: static file system information.\nUUID=4f0c2a64-7a1e-4a77-9b53-8d1f0e6d2c11 / ext4 errors=remount-ro 0 1\n";

const SHARE_FILES: Record<string, string> = {
  "README.txt": "HR shared folder. Staff records only.\n",
  "headcount-2026.csv": "department,people\nHR,6\nFinance,9\nOperations,24\n",
};

export const shareOf = (state: MachineState): ShareState => (state.share ??= { applied: EXPORTS_DRAFT, smbLoaded: SMB_DEFAULT, checked: "", smbUsers: { bob: BOB_PASSWORD }, clientMount: null, fstab: FSTAB, probes: [] });

const stamp = () => CLOCK.toISOString();
const text = (state: MachineState, path: string) => readFile(state, path) ?? "";
const active = (state: MachineState, unit: string) => state.systemd?.active[`${unit}.service`] === "active";

/** The machine for the project: files01 with a draft export, Samba installed and a firewall that lets in only SSH. */
export function seedShares(state: MachineState) {
  const now = stamp();
  const dir = (path: string, owner = "root", group = "root", mode = 0o755) => {
    state.nodes[path] = { type: "dir", owner, group, mode, mtime: now };
  };
  const file = (path: string, content: string, owner = "root", group = "root", mode = 0o644) => {
    state.nodes[path] = { type: "file", owner, group, mode, mtime: now, content };
  };
  state.hostname = SERVER_NAME;
  for (const [name, uid] of [["alice", 1001], ["bob", 1002]] as const) createUser(state, { name, uid, createHome: true, shell: "/bin/bash", comment: name === "alice" ? "Alice Mbeki,HR" : "Bob Yilmaz,Finance" });
  dir("/srv");
  dir(SHARE_PATH);
  for (const [name, content] of Object.entries(SHARE_FILES)) file(`${SHARE_PATH}/${name}`, content);
  file(EXPORTS_FILE, EXPORTS_DRAFT);
  dir("/etc/samba");
  file(SMB_CONF, SMB_DEFAULT);
  dir("/var/log/samba");
  file(`/home/${state.user}/hana-note.txt`, HANA_NOTE, state.user, state.user);
  addService(state, "smbd", "Samba SMB Daemon", "/usr/sbin/smbd --foreground --no-process-group", 1490);
  // nfs-server is installed but stopped and not enabled, as Hana left it while she tried things.
  addService(state, "nfs-server", "NFS server and services", "/usr/sbin/rpc.nfsd", 1530);
  delete state.nodes["/etc/systemd/system/multi-user.target.wants/nfs-server.service"];
  state.systemd!.active["nfs-server.service"] = "inactive";
  delete state.systemd!.pids["nfs-server.service"];
  const share = shareOf(state);
  share.applied = EXPORTS_DRAFT;
  share.smbLoaded = SMB_DEFAULT;
  const fw = fwOf(state);
  fw.active = true;
  fw.defaultIn = "deny";
  fw.defaultOut = "allow";
  fw.rules = [{ action: "allow", port: 22, proto: "tcp", from: "192.168.10.0/24", v6: false }];
  fw.listeners.push({ proto: "tcp", addr: "0.0.0.0", port: 445, proc: "smbd", pid: 1490 });
}

// ---- /etc/exports -----------------------------------------------------------------------------

export type ExportClient = { host: string; opts: string[] | null };
export type ExportEntry = { path: string; clients: ExportClient[] };

/** Reads exports the way exportfs does: a client is the text before an opening bracket, and a bracket after a space belongs to everyone. */
export function parseExports(content: string): ExportEntry[] {
  const entries: ExportEntry[] = [];
  for (const raw of content.split("\n")) {
    const line = raw.replace(/#.*/, "").trim();
    if (!line) continue;
    const [path, ...rest] = line.split(/\s+/);
    const clients: ExportClient[] = [];
    for (const token of rest) {
      const open = token.indexOf("(");
      const opts = open === -1 ? null : token.slice(open + 1).replace(/\)\s*$/, "").split(",").filter(Boolean);
      clients.push({ host: open === 0 ? "*" : open === -1 ? token : token.slice(0, open), opts });
    }
    if (!clients.length) clients.push({ host: "*", opts: null });
    entries.push({ path, clients });
  }
  return entries;
}

/** The options exportfs -v shows for the options the file gave. */
export function effectiveOptions(given: string[] | null): string[] {
  const o = new Set(given ?? []);
  const squash = o.has("all_squash") ? ["root_squash", "all_squash"] : o.has("no_root_squash") ? ["no_root_squash", "no_all_squash"] : ["root_squash", "no_all_squash"];
  return [o.has("async") ? "async" : "sync", o.has("no_wdelay") ? "no_wdelay" : "wdelay", o.has("nohide") ? "nohide" : "hide", ...(o.has("subtree_check") ? [] : ["no_subtree_check"]), "sec=sys", o.has("rw") ? "rw" : "ro", o.has("insecure") ? "insecure" : "secure", ...squash];
}

const label = (host: string) => (host === "*" ? "<world>" : host);

/** How well a client entry names a machine: an exact host beats a subnet, and a subnet beats everyone. Null means it does not match. */
function specificity(host: string, name: string, ip: string): number | null {
  if (host === "*") return 0;
  if (host === ip || host === name || host === `${name}.example.com`) return 100;
  if (host.includes("/") && inNet(ip, host)) return Number(host.split("/")[1]);
  return null;
}

/** The options the server gives a client for an exported path, or null when the client is not allowed. */
export function exportFor(applied: string, path: string, name: string, ip: string): string[] | null {
  let best: { score: number; opts: string[] } | null = null;
  for (const entry of parseExports(applied)) {
    if (entry.path !== path) continue;
    for (const client of entry.clients) {
      const score = specificity(client.host, name, ip);
      if (score !== null && (!best || score > best.score)) best = { score, opts: effectiveOptions(client.opts) };
    }
  }
  return best?.opts ?? null;
}

function listExports(applied: string, verbose: boolean) {
  let out = "";
  for (const entry of parseExports(applied)) {
    const head = entry.path.length > 14 ? `${entry.path}\n\t\t` : entry.path.padEnd(14, " ") + "\t";
    for (const client of entry.clients) {
      out += `${head}${label(client.host)}${verbose ? `(${effectiveOptions(client.opts).join(",")})` : ""}\n`;
    }
  }
  return out;
}

function runExportfs(state: MachineState, args: string[]): Result {
  const share = shareOf(state);
  const letters = args.filter((a) => /^-[a-zA-Z]+$/.test(a)).join("").replace(/-/g, "");
  const other = args.filter((a) => !/^-[a-zA-Z]+$/.test(a));
  if (/[^arv]/.test(letters) || other.length) return fail("exportfs: this simulator supports exportfs, exportfs -v, exportfs -r, exportfs -a and exportfs -ra\n", 1);
  const reread = letters.includes("r") || letters.includes("a");
  if (!reread) return ok(listExports(share.applied, letters.includes("v")));
  if (state.user !== "root") return fail("exportfs: could not open /var/lib/nfs/.etab.lock for locking: errno 13 (Permission denied)\n", 1);
  const content = text(state, EXPORTS_FILE);
  let err = "";
  for (const entry of parseExports(content)) {
    const node = state.nodes[entry.path];
    if (!node || node.type !== "dir") {
      err += `exportfs: Failed to stat ${entry.path}: No such file or directory\n`;
      continue;
    }
    for (const client of entry.clients) if (client.opts === null) err += `exportfs: No options for ${entry.path} ${client.host}: suggest ${client.host}(sync) to avoid warning\n`;
  }
  share.applied = content;
  const lines = letters.includes("v") ? parseExports(content).flatMap((e) => e.clients.map((c) => `exporting ${label(c.host)}:${e.path}\n`)).join("") : "";
  return { out: lines, err, code: 0 };
}

// ---- smb.conf, testparm and smbpasswd ----------------------------------------------------------

const norm = (key: string) => key.toLowerCase().replace(/[\s_]+/g, " ").trim();
const KNOWN = new Set(
  ["workgroup", "server string", "log file", "max log size", "logging", "panic action", "server role", "obey pam restrictions", "unix password sync", "passwd program", "passwd chat", "pam password change", "map to guest", "usershare allow guests", "netbios name", "security", "interfaces", "bind interfaces only", "path", "comment", "read only", "writable", "writeable", "browseable", "browsable", "valid users", "invalid users", "read list", "write list", "hosts allow", "hosts deny", "guest ok", "public", "create mask", "directory mask", "force create mode", "force directory mode", "force group", "force user", "inherit permissions", "available", "printable", "hide dot files", "vfs objects"].map(norm),
);

export type SmbSection = { name: string; settings: [string, string][] };
export type SmbConf = { sections: SmbSection[]; bad: string[]; unknown: string[] };

export function parseSmb(content: string): SmbConf {
  const conf: SmbConf = { sections: [], bad: [], unknown: [] };
  let current: SmbSection | null = null;
  for (const raw of content.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) continue;
    const header = /^\[([^\]]+)\]$/.exec(line);
    if (header) {
      current = { name: header[1], settings: [] };
      conf.sections.push(current);
      continue;
    }
    const pair = /^([^=]+?)\s*=\s*(.*)$/.exec(line);
    if (!pair || !current) {
      conf.bad.push(line);
      continue;
    }
    const key = norm(pair[1]);
    if (!KNOWN.has(key)) conf.unknown.push(pair[1].trim());
    current.settings.push([key, pair[2].trim()]);
  }
  return conf;
}

const get = (section: SmbSection | undefined, key: string) => section?.settings.filter(([k]) => k === key).pop()?.[1];
const yes = (value: string | undefined) => value !== undefined && ["yes", "true", "1"].includes(value.toLowerCase());
const section = (conf: SmbConf, name: string) => conf.sections.find((s) => s.name.toLowerCase() === name.toLowerCase());

/** Whether a share section lets people write: `read only = no` or `writable = yes`. */
export function shareWritable(sec: SmbSection | undefined) {
  const ro = get(sec, "read only");
  const w = get(sec, "writable") ?? get(sec, "writeable");
  if (ro !== undefined) return !yes(ro);
  return yes(w);
}

const words = (value: string | undefined) => (value ?? "").split(/[\s,]+/).filter(Boolean);

function runTestparm(state: MachineState, args: string[]): Result {
  const flags = args.filter((a) => a.startsWith("-"));
  const operands = args.filter((a) => !a.startsWith("-"));
  const path = operands[0] ?? SMB_CONF;
  const content = readFile(state, path);
  if (content === null) return { out: "", err: `Load smb config files from ${path}\nlpcfg_load: unable to open ${path}\nCannot load ${path}\n`, code: 1 };
  const conf = parseSmb(content);
  const quiet = flags.includes("-s") || flags.includes("--suppress-prompt");
  let err = `Load smb config files from ${path}\n`;
  if (conf.bad.length) {
    for (const line of conf.bad) err += `params.c:Parameter() - Ignoring badly formed line in configuration file: ${line}\n`;
  }
  for (const key of conf.unknown) err += `Unknown parameter encountered: "${key}"\nIgnoring unknown parameter "${key}"\n`;
  if (!conf.sections.some((s) => s.name.toLowerCase() === "global")) {
    return { out: "", err: err + "Error loading services.\n", code: 1 };
  }
  if (path === SMB_CONF && state.share && !conf.bad.length && !conf.unknown.length) state.share.checked = content;
  err += "Loaded services file OK.\n";
  const banner = "Weak crypto is allowed by GnuTLS (e.g. NTLM as a compatibility fallback)\n\nServer role: ROLE_STANDALONE\n\n";
  if (!quiet) {
    // Real testparm waits for Enter here; the terminal cannot, so it stops and the dump needs -s.
    return { out: `${err}${banner}Press enter to see a dump of your service definitions\n(HackLynx simulation: this terminal cannot press Enter. Use testparm -s to print the dump.)\n`, err: "", code: 0 };
  }
  // The messages go to standard error on a real server, but a terminal shows them first, so they lead here.
  let out = err;
  err = "";
  const dump = (sec: SmbSection) =>
    `[${sec.name}]\n` + sec.settings.map(([k, v]) => `\t${k} = ${/^(yes|no|true|false)$/i.test(v) ? v[0].toUpperCase() + v.slice(1).toLowerCase() : v}\n`).join("");
  const global = section(conf, "global");
  out += `# Global parameters\n${global ? dump(global) : "[global]\n"}`;
  for (const sec of conf.sections) if (sec.name.toLowerCase() !== "global") out += `\n${dump(sec)}`;
  return { out, err, code: 0 };
}

function runSmbpasswd(state: MachineState, args: string[], stdin: string | null): Result {
  const share = shareOf(state);
  const flags = args.filter((a) => a.startsWith("-"));
  const operands = args.filter((a) => !a.startsWith("-"));
  const has = (letter: string) => flags.some((f) => /^-[a-zA-Z]+$/.test(f) && f.slice(1).includes(letter));
  const known = flags.every((f) => /^-[asexn]+$/.test(f));
  if (!known) return fail("smbpasswd: this simulator supports smbpasswd -a, -e, -x and -s\n", 1);
  const name = operands[0] ?? state.user;
  if (!has("a") && !has("e") && !has("x")) return fail("smbpasswd: this simulator supports smbpasswd -a, -e, -x and -s\n", 1);
  if (state.user !== "root") return fail("smbpasswd: Only root can add or enable users: use sudo\n", 1);
  const db = readDb(state);
  if (has("x")) {
    if (!(name in share.smbUsers)) return fail(`Failed to delete entry for user ${name}.\n`, 1);
    delete share.smbUsers[name];
    return ok(`Deleted user ${name}.\n`);
  }
  if (has("e")) {
    if (!(name in share.smbUsers)) return fail(`Failed to find entry for user ${name}.\n`, 1);
    return ok(`Enabled user ${name}.\n`);
  }
  if (!has("s") || stdin === null) {
    return fail(`New SMB password:\nHackLynx simulation: this terminal cannot answer a hidden password prompt. Give the password on standard input with -s, for example:\n  printf 'PASSWORD\\nPASSWORD\\n' | sudo smbpasswd -s -a ${name}\n`, 1);
  }
  const lines = stdin.split("\n");
  if (!lines[0] || lines[0] !== lines[1]) return fail("Mismatch - password unchanged.\nUnable to get new password.\n", 1);
  if (!db.passwd.some((u) => u.name === name)) return fail(`Failed to add entry for user ${name}.\n`, 1);
  const existed = name in share.smbUsers;
  share.smbUsers[name] = lines[0];
  return ok(existed ? "" : `Added user ${name}.\n`);
}

// ---- reaching the services from a client ------------------------------------------------------

type Probe = ShareState["probes"][number];
const record = (state: MachineState, probe: Omit<Probe, "at">) => shareOf(state).probes.push({ ...probe, at: state.log.length });

function canUse(state: MachineState, user: string, path: string, bits: number) {
  const node = state.nodes[path];
  if (!node) return false;
  const db = readDb(state);
  const entry = db.passwd.find((u) => u.name === user);
  if (!entry) return false;
  const groups = groupsOf(db, entry).map((g) => g.name);
  const triple = node.owner === user ? (node.mode >> 6) & 7 : groups.includes(node.group) ? (node.mode >> 3) & 7 : node.mode & 7;
  return (triple & bits) === bits;
}

type Reach = "timeout" | "refused" | "ok";
function reach(state: MachineState, from: string, port: number, unit: string): Reach {
  const decision = verdict(fwOf(state), from, port);
  if (decision === "drop") return "timeout";
  if (decision === "reject" || !active(state, unit)) return "refused";
  return "ok";
}

function runPort(state: MachineState, who: string, args: string[]): Result {
  const operands = args.filter((a) => !a.startsWith("-"));
  const host = operands.filter((a) => !/^\d+$/.test(a))[0];
  const port = Number(operands.filter((a) => /^\d+$/.test(a)).pop());
  const verbose = args.some((a) => /^-[a-z]*v/.test(a));
  if (!args.some((a) => /^-[a-z]*z/.test(a)) || !host || !port) return fail("nc: this simulation tests ports only; use -z, for example: nc -zv files01 445\n", 1);
  if (host !== SERVER_NAME && host !== "192.168.10.30") return fail(`nc: getaddrinfo for host "${host}" port ${port}: Name or service not known\n`, 1);
  const unit = port === 445 ? "smbd" : port === 2049 ? "nfs-server" : "";
  const result = port === 22 ? (verdict(fwOf(state), CLIENTS[who].ip, 22) === "allow" ? "ok" : "timeout") : unit ? reach(state, CLIENTS[who].ip, port, unit) : verdict(fwOf(state), CLIENTS[who].ip, port) === "drop" ? "timeout" : "refused";
  record(state, { kind: "port", from: who, port, result });
  if (result === "ok") return ok(verbose ? `Connection to ${host} ${port} port [tcp/${port === 445 ? "microsoft-ds" : port === 2049 ? "nfs" : "*"}] succeeded!\n` : "");
  return { out: "", err: result === "timeout" ? `nc: connect to ${host} port ${port} (tcp) timed out: Operation now in progress\n` : `nc: connect to ${host} port ${port} (tcp) failed: Connection refused\n`, code: 1 };
}

function listDirectory(state: MachineState) {
  const rows = [".", "..", ...Object.keys(SHARE_FILES), ...Object.keys(state.nodes).filter((p) => p.startsWith(`${SHARE_PATH}/`) && !p.slice(SHARE_PATH.length + 1).includes("/")).map((p) => p.slice(SHARE_PATH.length + 1))];
  const seen = new Set<string>();
  let out = "";
  for (const name of rows) {
    if (seen.has(name)) continue;
    seen.add(name);
    const node = state.nodes[name === "." || name === ".." ? SHARE_PATH : `${SHARE_PATH}/${name}`];
    if (!node && name !== "." && name !== "..") continue;
    const size = node?.type === "file" ? node.content.length : 0;
    out += `  ${name.padEnd(36)}${name === "." || name === ".." ? "D" : "N"}${String(size).padStart(9)}  Wed Dec 16 08:30:00 2026\n`;
  }
  return `${out}\n\t\t51474792 blocks of size 1024. 38210940 blocks available\n`;
}

function runSmbclient(state: MachineState, who: string, args: string[]): Result {
  const share = shareOf(state);
  const from = CLIENTS[who].ip;
  let user = "";
  let pass: string | null = null;
  let command = "";
  let list = false;
  let anonymous = false;
  let target = "";
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-U" || arg === "--user") {
      const value = args[++i] ?? "";
      [user, pass = null] = [value.split("%")[0], value.includes("%") ? value.slice(value.indexOf("%") + 1) : null];
    } else if (arg.startsWith("-U") && arg.length > 2) {
      const value = arg.slice(2);
      [user, pass = null] = [value.split("%")[0], value.includes("%") ? value.slice(value.indexOf("%") + 1) : null];
    } else if (arg === "-c" || arg === "--command") command = args[++i] ?? "";
    else if (arg === "-L" || arg === "--list") {
      list = true;
      if (args[i + 1] && !args[i + 1].startsWith("-")) target = args[++i];
    } else if (arg === "-N" || arg === "--no-pass") anonymous = true;
    else if (!arg.startsWith("-")) target = arg;
  }
  if (!target.startsWith("//")) return fail("Usage: smbclient [-?] //server/share [-U user%password] [-c 'command']  (or smbclient -L //server -U user%password)\n", 1);
  const [host, shareName = ""] = target.slice(2).split("/");
  if (host !== SERVER_NAME && host !== "192.168.10.30") return { out: "", err: `do_connect: Connection to ${host} failed (Error NT_STATUS_UNSUCCESSFUL)\n`, code: 1 };
  if (!list && !shareName) return fail("Usage: smbclient [-?] //server/share [-U user%password] [-c 'command']\n", 1);
  const how = reach(state, from, 445, "smbd");
  if (how !== "ok") {
    record(state, { kind: "smb", from: who, user, share: shareName, result: how });
    return { out: "", err: `do_connect: Connection to ${host} failed (Error ${how === "timeout" ? "NT_STATUS_IO_TIMEOUT" : "NT_STATUS_CONNECTION_REFUSED"})\n`, code: 1 };
  }
  if (!anonymous && pass === null) return fail("HackLynx simulation: this terminal cannot answer the password prompt. Give the password as -U user%password.\n", 1);
  const stored = user in share.smbUsers ? share.smbUsers[user] : null;
  if (anonymous || stored === null || stored !== pass) {
    record(state, { kind: "smb", from: who, user, share: shareName, result: "logon" });
    return { out: "", err: `session setup failed: NT_STATUS_LOGON_FAILURE\n`, code: 1 };
  }
  const loaded = parseSmb(share.smbLoaded);
  if (list) {
    record(state, { kind: "smb", from: who, user, share: "", result: "ok" });
    const names = loaded.sections.filter((s) => !["global", "printers", "print$"].includes(s.name.toLowerCase()) && !["no", "false"].includes((get(s, "browseable") ?? get(s, "browsable") ?? "yes").toLowerCase()));
    const rows = names.map((s) => `\t${s.name.padEnd(15)} ${"Disk".padEnd(9)} ${get(s, "comment") ?? ""}\n`).join("");
    return ok(`\n\tSharename       Type      Comment\n\t---------       ----      -------\n${rows}\tIPC$            IPC       IPC Service (files01 server (Samba, Ubuntu))\nSMB1 disabled -- no workgroup available\n`);
  }
  const sec = section(loaded, shareName);
  if (!sec || sec.name.toLowerCase() === "global") {
    record(state, { kind: "smb", from: who, user, share: shareName, result: "badshare" });
    return { out: "", err: "tree connect failed: NT_STATUS_BAD_NETWORK_NAME\n", code: 1 };
  }
  const allow = words(get(sec, "hosts allow") ?? get(loaded.sections[0], "hosts allow"));
  const hostOk = !allow.length || allow.some((h) => (h.includes("/") ? inNet(from, h) : from.startsWith(h.replace(/\.$/, "")) || h === from));
  const db = readDb(state);
  const entry = db.passwd.find((u) => u.name === user);
  const groups = entry ? groupsOf(db, entry).map((g) => g.name) : [];
  const valid = words(get(sec, "valid users"));
  const userOk = !valid.length || valid.some((v) => (v.startsWith("@") || v.startsWith("+") ? groups.includes(v.slice(1)) : v === user));
  if (!hostOk || !userOk) {
    record(state, { kind: "smb", from: who, user, share: shareName, result: "denied" });
    return { out: "", err: "tree connect failed: NT_STATUS_ACCESS_DENIED\n", code: 1 };
  }
  const path = get(sec, "path") ?? "";
  const node = state.nodes[path];
  if (!node || node.type !== "dir") {
    record(state, { kind: "smb", from: who, user, share: shareName, result: "badshare" });
    return { out: "", err: "tree connect failed: NT_STATUS_BAD_NETWORK_NAME\n", code: 1 };
  }
  if (!command) {
    record(state, { kind: "smb", from: who, user, share: shareName, result: canUse(state, user, path, 5) ? "ok" : "noaccess" });
    return ok("HackLynx simulation: the share is open. Run one command per call with -c, for example: smbclient //files01/hr -U alice%PASSWORD -c ls\n");
  }
  if (command.trim() !== "ls") {
    return fail("smbclient: this simulator runs -c ls\n", 1);
  }
  if (!canUse(state, user, path, 5)) {
    record(state, { kind: "smb", from: who, user, share: shareName, result: "noaccess" });
    return { out: "", err: "NT_STATUS_ACCESS_DENIED listing \\*\n", code: 1 };
  }
  record(state, { kind: "smb", from: who, user, share: shareName, result: "ok" });
  return ok(listDirectory(state));
}

// ---- the NFS client on reports01 --------------------------------------------------------------

const CLIENT_DIR = "/mnt/hr";

function mountOptions(given: string[], server: string[]) {
  const ro = server.includes("ro") || given.includes("ro");
  return [ro ? "ro" : "rw", "relatime", "vers=4.2", "rsize=1048576", "wsize=1048576", "namlen=255", "hard", "proto=tcp", "timeo=600", "retrans=2", "sec=sys", `clientaddr=${CLIENTS.reports01.ip}`, "local_lock=none", "addr=192.168.10.30"];
}

function clientMount(state: MachineState, root: boolean, args: string[]): Result {
  const share = shareOf(state);
  const operands: string[] = [];
  let given: string[] = [];
  let type = "";
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "-t") type = args[++i] ?? "";
    else if (args[i] === "-o") given = (args[++i] ?? "").split(",");
    else if (!args[i].startsWith("-")) operands.push(args[i]);
  }
  if (args.includes("-a")) {
    if (!root) return fail("mount: only root can use \"--all\" option\n", 1);
    for (const line of share.fstab.split("\n")) {
      const f = line.trim().split(/\s+/);
      if (f.length >= 4 && f[2].startsWith("nfs") && f[1] === CLIENT_DIR && !share.clientMount) {
        const r = clientMount(state, true, ["-t", f[2], "-o", f[3], f[0], f[1]]);
        if (r.code) return r;
      }
    }
    return ok();
  }
  if (!operands.length) return ok(share.clientMount ? `${share.clientMount.source} on ${CLIENT_DIR} type nfs4 (${share.clientMount.opts.join(",")})\n` : "");
  if (operands.length !== 2 || !operands[0].includes(":") || !(type === "nfs4" || type === "nfs")) return fail("mount: this simulator mounts NFS shares: sudo mount -t nfs4 files01:/srv/hr /mnt/hr\n", 32);
  if (!root) return fail(`mount: ${operands[1]}: must be superuser to use mount.\n`, 1);
  const [source, where] = operands;
  const prefix = type === "nfs" ? "mount.nfs" : "mount.nfs4";
  const host = source.slice(0, source.indexOf(":"));
  const path = source.slice(source.indexOf(":") + 1);
  if (host !== SERVER_NAME && host !== "192.168.10.30") return fail(`${prefix}: Failed to resolve server ${host}: Name or service not known\n`, 32);
  if (where !== CLIENT_DIR) return fail(`${prefix}: mount point ${where} does not exist\n`, 32);
  if (share.clientMount) return fail(`${prefix}: ${where} is busy or already mounted\n`, 32);
  const how = reach(state, CLIENTS.reports01.ip, 2049, "nfs-server");
  if (how === "timeout") return fail(`${prefix}: Connection timed out\n`, 32);
  if (how === "refused") return fail(`${prefix}: Connection refused\n`, 32);
  const server = exportFor(share.applied, path, "reports01", CLIENTS.reports01.ip);
  const exported = parseExports(share.applied).some((e) => e.path === path);
  if (!exported) return fail(`${prefix}: mounting ${source} failed, reason given by server: No such file or directory\n`, 32);
  if (!server) return fail(`${prefix}: access denied by server while mounting ${source}\n`, 32);
  share.clientMount = { source, opts: mountOptions(given, server) };
  return ok();
}

function clientDf(state: MachineState, args: string[]): Result {
  const share = shareOf(state);
  const target = args.filter((a) => !a.startsWith("-"))[0];
  const head = "Filesystem         Size  Used Avail Use% Mounted on\n";
  if (target === CLIENT_DIR && share.clientMount) return ok(`${head}${share.clientMount.source.padEnd(18)}  49G   12G   35G  26% ${CLIENT_DIR}\n`);
  return ok(`${head}${"/dev/sda1".padEnd(18)}  25G  6.2G   18G  26% ${target === CLIENT_DIR || !target ? "/" : "/"}\n`);
}

function clientLs(state: MachineState, args: string[]): Result {
  const share = shareOf(state);
  const target = args.filter((a) => !a.startsWith("-"))[0] ?? ".";
  if (target !== CLIENT_DIR) return fail(`ls: cannot access '${target}': No such file or directory\n`, 2);
  if (!share.clientMount) return ok();
  const names = Object.keys(state.nodes).filter((p) => p.startsWith(`${SHARE_PATH}/`) && !p.slice(SHARE_PATH.length + 1).includes("/")).map((p) => p.slice(SHARE_PATH.length + 1)).sort();
  return ok(names.length ? names.join("\n") + "\n" : "");
}

/** Runs `ssh reports01|guest-pc COMMAND`. Returns null for any other host. */
export function runShareSsh(state: MachineState, args: string[], stdin: string | null): Result | null {
  const rest = args.filter((a, i) => !(a === "-o" || args[i - 1] === "-o"));
  const target = rest.find((a) => !a.startsWith("-"));
  if (!target) return null;
  const host = target.includes("@") ? target.slice(target.indexOf("@") + 1) : target;
  if (!CLIENTS[host]) return null;
  const share = shareOf(state);
  let command = rest.slice(rest.indexOf(target) + 1);
  if (!command.length) return fail(`This simulation runs one command per ssh call. Give a command, for example: ssh ${host} nc -zv files01 445\n`, 1);
  let root = false;
  if (command[0] === "sudo") {
    root = true;
    command = command.slice(1);
  }
  const [name, ...more] = command;
  const linux = host === "reports01";
  switch (name) {
    case "nc":
      return runPort(state, host, more);
    case "smbclient":
      return runSmbclient(state, host, more);
    case "mount":
      return linux ? clientMount(state, root, more) : fail("mount: /mnt/hr: bad option; for several filesystems (e.g. nfs, cifs) you might need a /sbin/mount.<type> helper program.\n", 32);
    case "umount":
      if (!linux || !share.clientMount) return fail(`umount: ${more[0] ?? CLIENT_DIR}: not mounted.\n`, 32);
      if (!root) return fail(`umount: ${CLIENT_DIR}: must be superuser to unmount.\n`, 1);
      share.clientMount = null;
      return ok();
    case "df":
      return linux ? clientDf(state, more) : fail("bash: df: command not found\n", 127);
    case "ls":
      return linux ? clientLs(state, more) : fail("bash: ls: command not found\n", 127);
    case "findmnt":
      return linux ? ok(share.clientMount ? `TARGET   SOURCE            FSTYPE OPTIONS\n${CLIENT_DIR}  ${share.clientMount.source}  nfs4   ${share.clientMount.opts.join(",")}\n` : "") : fail("bash: findmnt: command not found\n", 127);
    case "nfsstat":
      return linux && more.includes("-m") ? ok(share.clientMount ? `${CLIENT_DIR} from ${share.clientMount.source}\n Flags:\t${share.clientMount.opts.join(",")}\n` : "") : fail("bash: nfsstat: command not found\n", 127);
    case "cat":
      return linux && more[0] === "/etc/fstab" ? ok(share.fstab) : fail(`cat: ${more[0] ?? ""}: No such file or directory\n`, 1);
    case "tee": {
      if (!linux || more.join(" ") !== "-a /etc/fstab") return fail("HackLynx simulation: on reports01 only tee -a /etc/fstab is supported, for example: echo 'LINE' | ssh reports01 sudo tee -a /etc/fstab\n", 1);
      if (!root) return fail("tee: /etc/fstab: Permission denied\n", 1);
      if (stdin === null) return ok();
      share.fstab += stdin.endsWith("\n") ? stdin : `${stdin}\n`;
      return ok(stdin);
    }
    default:
      return fail(`bash: ${name}: command not found\n`, 127);
  }
}

// ---- services and the commands on files01 ------------------------------------------------------

/** After a systemctl call that started a service: nfs-server applies /etc/exports and smbd loads smb.conf. */
export function afterSystemctl(state: MachineState, args: string[], result: Result) {
  if (!state.share || result.code !== 0) return;
  const verb = args.find((a) => !a.startsWith("-"));
  const starts = verb === "start" || verb === "restart" || verb === "reload" || (verb === "enable" && args.includes("--now"));
  if (!starts) return;
  const units = args.filter((a) => !a.startsWith("-")).slice(1).map((u) => u.replace(/\.service$/, ""));
  if (units.includes("smbd") && active(state, "smbd")) state.share.smbLoaded = text(state, SMB_CONF);
  if (units.includes("nfs-server") && active(state, "nfs-server")) state.share.applied = text(state, EXPORTS_FILE);
}

export function runShareCommand(state: MachineState, name: string, args: string[], stdin: string | null): Result | null {
  if (!state.share) return null;
  if (name === "exportfs") return runExportfs(state, args);
  if (name === "testparm") return runTestparm(state, args);
  if (name === "smbpasswd") return runSmbpasswd(state, args, stdin);
  return null;
}
