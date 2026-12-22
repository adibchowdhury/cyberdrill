import { createUser } from "./accounts";
import { fail, ok, parse } from "./commands";
import type { Result } from "./commands";
import { CLOCK, lookup, resolve, size } from "./fs";
import { JOURNAL_PATH, MACHINE_ID, journalLine } from "./logs";
import { procsOf, spawn } from "./procs";
import { addService, runSystemctl, seedSystemd } from "./systemd";
import type { FsNode, MachineState } from "./types";

/**
 * A full root file system on app03. The root file system is as big as the files on it, so what the learner deletes,
 * truncates or vacuums is what df reports. The order importer (a Java program) still holds a deleted log open, and keeps
 * two live logs open: deleting those does not give the space back until the program lets go of them.
 */

export const DISKFULL_COMMANDS = ["df", "lsof", "apt", "apt-get", "systemctl", "kill", "pkill", "killall"];

export const IMPORTER_UNIT = "order-importer.service";
export const IMPORTER_PID = 2210;
export const IMPORTER_CONF = "/etc/orders/importer.conf";
export const DEBUG_LOG = "/var/log/app/debug.log";
export const APP_LOG = "/var/log/app/app.log";
export const IMPORT_LOG = "/var/log/app/import.log";
export const DATA_FILE = "/var/lib/orders/orders.db";
export const USAGE_LOG = "/var/log/root-usage.log";
const ROOT_KB = 51_380_224;
const INODES = 3_276_800;
const INODES_USED = 184_220;
const iso = () => CLOCK.toISOString();

const NOTE = `Subject: app03 is full

Hi,
The order importer and the web app on app03 both started failing with "No space left on device" about an hour ago.
Nobody changed anything today. Last week the importer team turned on debug logging to chase a bug.

Please do not delete anything the app needs. Free the space safely, find out what caused it, and make sure it does
not happen again: I would like / below 50 percent, and a record of how full it is each day so we can see a trend.

Thanks, Jo
`;

const CONF = `# Order importer settings
listen = 0.0.0.0:9200
data_dir = /var/lib/orders
log_dir = /var/log/app
# debug writes every record the importer reads; switch it on only while chasing a bug
log_level = debug
`;

const file = (content: string, owner = "root", group = owner, mode = 0o644, bulk?: number): FsNode => ({ type: "file", owner, group, mode, mtime: iso(), content, ...(bulk ? { bulk } : {}) });

// ---- how full / is ---------------------------------------------------------------------------

const outsideRoot = (path: string) => /^\/(proc|sys|dev|run|boot)(\/|$)/.test(path);

/** Bytes held by the importer for files that no longer have a name. */
export function heldBytes(state: MachineState) {
  const dk = state.dk;
  if (!dk || dk.released) return 0;
  return dk.open.filter((item) => !state.nodes[item.path]).reduce((sum, item) => sum + item.bytes, 0);
}

/** Kilobytes in use on the root file system: every file on it, plus deleted files still held open. */
export function rootUsedKb(state: MachineState) {
  let bytes = heldBytes(state);
  for (const [path, node] of Object.entries(state.nodes)) if (node.type === "file" && !outsideRoot(path)) bytes += size(node);
  return Math.min(ROOT_KB, Math.ceil(bytes / 1024));
}

export const rootUsePct = (state: MachineState) => Math.ceil((rootUsedKb(state) / ROOT_KB) * 100);

/** The root row of df on a machine that has this project's state. */
export function rootOverride(state: MachineState) {
  return state.dk ? { device: "/dev/sda2", kb: ROOT_KB, used: rootUsedKb(state), mount: "/" } : null;
}

// ---- seed ------------------------------------------------------------------------------------

export function seedDiskFull(state: MachineState) {
  state.hostname = "app03";
  const dir = (path: string, owner = "root", mode = 0o755) => (state.nodes[path] ??= { type: "dir", owner, group: owner, mode, mtime: iso() });
  const sys = seedSystemd(state);
  createUser(state, { system: true, name: "appuser", shell: "/usr/sbin/nologin", home: "/opt/orders" });
  for (const path of ["/etc/orders", "/var/lib/orders", "/var/lib/orders/archive", "/var/cache/apt", "/var/cache/apt/archives", "/usr/lib/jvm", "/usr/lib/jvm/java-21-openjdk-amd64", "/usr/lib/jvm/java-21-openjdk-amd64/lib", "/opt/orders"]) dir(path);
  dir("/var/log/app", "appuser", 0o750);
  state.nodes["/var/log/app"] = { type: "dir", owner: "appuser", group: "appuser", mode: 0o755, mtime: iso() };
  state.nodes["/var/lib/orders"] = { type: "dir", owner: "appuser", group: "appuser", mode: 0o750, mtime: iso() };
  // The things that take space legitimately: the Java runtime and the order database.
  state.nodes["/usr/lib/jvm/java-21-openjdk-amd64/lib/modules"] = file("", "root", "root", 0o644, 3_300_000_000);
  state.nodes[DATA_FILE] = file("order database\n", "appuser", "appuser", 0o640, 3_200_000_000);
  state.nodes["/opt/orders/importer.jar"] = file("PK", "appuser", "appuser", 0o644, 48_000_000);
  state.nodes[IMPORTER_CONF] = file(CONF, "root", "appuser", 0o664);
  // What filled the disk.
  state.nodes[DEBUG_LOG] = file("2026-12-16T08:29:58Z DEBUG read record 4419003 from orders-2026-12-16.csv\n", "appuser", "appuser", 0o640, 27_000_000_000);
  state.nodes[APP_LOG] = file("2026-12-16T08:29:41Z INFO  batch 211 finished: 8,904 orders imported\n", "appuser", "appuser", 0o640, 1_468_006);
  for (let i = 1; i <= 5; i += 1) state.nodes[`/var/cache/apt/archives/package-${i}_1.0_amd64.deb`] = file("!<arch>\n", "root", "root", 0o644, 235_000_000);
  // The journal is old and big: most of it is more than a month old.
  let journal = "";
  for (let i = 0; i < 90; i += 1) journal += journalLine({ time: new Date(CLOCK.getTime() - (40 - i * 0.2) * 86_400_000), unit: IMPORTER_UNIT, priority: 6, ident: "java", pid: IMPORTER_PID, message: `batch ${100 + i} finished` });
  for (let i = 0; i < 6; i += 1) journal += journalLine({ time: new Date(CLOCK.getTime() - (6 - i) * 3_600_000), unit: IMPORTER_UNIT, priority: 6, ident: "java", pid: IMPORTER_PID, message: `batch ${190 + i} finished` });
  dir("/var/log/journal");
  dir(`/var/log/journal/${MACHINE_ID}`);
  state.nodes[JOURNAL_PATH] = { type: "file", owner: "root", group: "systemd-journal", mode: 0o640, mtime: iso(), content: journal, bulk: 1_288_490_188 };
  addService(state, "order-importer", "Order importer", "/usr/bin/java -jar /opt/orders/importer.jar", IMPORTER_PID);
  sys.journal[IMPORTER_UNIT] = [];
  procsOf(state);
  spawn(state, { pid: IMPORTER_PID, ppid: 1, user: "appuser", cmd: "/usr/bin/java -jar /opt/orders/importer.jar", rss: 612_000, vsz: 4_800_000, cpu: 3.1, tty: "?", start: "Dec13", secs: 5120, flags: "sl" });
  state.dk = {
    totalKb: ROOT_KB,
    pid: IMPORTER_PID,
    released: false,
    restarts: 0,
    open: [
      { path: IMPORT_LOG, bytes: 18_253_611_008, fd: "4w" },
      { path: DEBUG_LOG, bytes: 27_000_000_000, fd: "5w" },
      { path: APP_LOG, bytes: 1_468_006, fd: "6w" },
    ],
  };
  state.nodes[`/home/${state.user}/ticket-note.txt`] = file(NOTE, state.user);
}

// ---- keeping the importer's open files in step ------------------------------------------------

/** Sizes of the files the importer holds open follow what is on disk, until it lets go of them. */
function sync(state: MachineState) {
  const dk = state.dk!;
  if (dk.released) return;
  for (const item of dk.open) {
    const node = state.nodes[item.path];
    if (node && node.type === "file") item.bytes = size(node);
  }
  const killed = (state.signals ?? []).some((s) => s.pid === dk.pid && ["TERM", "KILL", "INT", "HUP"].includes(s.sig));
  if (killed && !(state.systemd?.active[IMPORTER_UNIT] === "active")) release(state);
}

function release(state: MachineState) {
  const dk = state.dk!;
  dk.released = true;
  const conf = state.nodes[IMPORTER_CONF];
  dk.levelAtRestart = conf?.type === "file" ? /^\s*log_level\s*=\s*(\S+)/m.exec(conf.content)?.[1] : undefined;
  const found = procsOf(state).find((p) => p.pid === dk.pid);
  if (found) {
    found.pid = state.nextPid ?? 3400;
    state.nextPid = found.pid + 1;
    found.start = "08:31";
    found.secs = 0;
    found.cpu = 0.4;
    if (state.systemd) state.systemd.pids[IMPORTER_UNIT] = found.pid;
  }
}

// ---- lsof ------------------------------------------------------------------------------------

const sizeOff = (bytes: number) => String(bytes);

function runLsof(state: MachineState, args: string[]): Result {
  const dk = state.dk!;
  const { flags, operands } = parse(args.map((a) => (a === "+L1" ? "--L1" : a)));
  const bad = [...flags].find((f) => !["L1", "n", "P"].includes(f));
  if (bad) return fail(`lsof: illegal option -- ${bad}\nlsof 4.95.0\n latest revision: ftp://lsof.itap.purdue.edu/pub/tools/unix/lsof/\n usage: [-?abhKlnNoOPRtUvVX] [+|-c c] [+|-d s] [+D D] [+|-f[gG]] [-F [f]] [+|-L [l]] [+m [m]] [+|-M] [-o [o]] [-p s] [+|-r [t]] [-s [p:s]] [-S [t]] [-T [t]] [-u s] [+|-w] [-x [fl]] [--] [names]\n`, 1);
  // Without root, lsof only sees the user's own processes.
  if (state.user !== "root") return { out: "", err: "", code: 1 };
  const rows: string[][] = [];
  const row = (path: string, deleted: boolean, bytes: number, fd: string) => rows.push(["java", String(dk.pid), "appuser", fd, "REG", "8,2", sizeOff(bytes), deleted ? "0" : "1", String(1_048_900 + (path.length % 97)), deleted ? `${path} (deleted)` : path]);
  if (dk.released) {
    // The restarted importer has opened its logs again.
    const pid = procsOf(state).find((p) => p.cmd.includes("importer.jar"))?.pid ?? dk.pid;
    const open = [DEBUG_LOG, APP_LOG].filter((p) => state.nodes[p]);
    const out: string[][] = open.map((p, i) => ["java", String(pid), "appuser", `${4 + i}w`, "REG", "8,2", sizeOff(size(state.nodes[p])), "1", String(1_048_900 + (p.length % 97)), p]);
    if (flags.has("L1")) return { out: tableOf(["COMMAND", "PID", "USER", "FD", "TYPE", "DEVICE", "SIZE/OFF", "NLINK", "NODE", "NAME"], []), err: "", code: 1 };
    return { out: filtered(state, out, operands), err: "", code: out.length ? 0 : 1 };
  }
  for (const item of dk.open) row(item.path, !state.nodes[item.path], item.bytes, item.fd);
  const shown = flags.has("L1") ? rows.filter((r) => r[9].endsWith("(deleted)")) : rows;
  if (flags.has("L1")) return { out: tableOf(["COMMAND", "PID", "USER", "FD", "TYPE", "DEVICE", "SIZE/OFF", "NLINK", "NODE", "NAME"], shown), err: "", code: shown.length ? 0 : 1 };
  return { out: filtered(state, shown, operands), err: "", code: shown.length ? 0 : 1 };
}

function filtered(state: MachineState, rows: string[][], operands: string[]) {
  const names = operands.map((o) => resolve(state, o));
  const chosen = names.length ? rows.filter((r) => names.includes(r[9].replace(/ \(deleted\)$/, ""))) : rows;
  return chosen.length ? tableOf(["COMMAND", "PID", "USER", "FD", "TYPE", "DEVICE", "SIZE/OFF", "NODE", "NAME"], chosen.map((r) => [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[8], r[9]])) : "";
}

function tableOf(header: string[], rows: string[][]) {
  if (!rows.length) return "";
  const all = [header, ...rows];
  const widths = header.map((_, col) => Math.max(...all.map((r) => r[col].length)));
  const right = new Set(["PID", "SIZE/OFF", "NLINK", "NODE"]);
  return all.map((r) => r.map((cell, col) => (col === r.length - 1 ? cell : right.has(header[col]) ? cell.padStart(widths[col]) : cell.padEnd(widths[col]))).join(" ")).join("\n") + "\n";
}

// ---- df -i and df --output -------------------------------------------------------------------

function human(n: number) {
  const units = ["", "K", "M", "G"];
  let value = n;
  let unit = 0;
  while (value >= 1024 && unit < 3) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 || unit === 0 ? Math.ceil(value) : (Math.ceil(value * 10) / 10).toFixed(1)}${units[unit]}`;
}

function runDfExtra(state: MachineState, args: string[]): Result | null {
  const output = args.find((a) => a.startsWith("--output"));
  const { flags, operands } = parse(args.filter((a) => !a.startsWith("--output")));
  const wantsInodes = flags.has("i") || flags.has("inodes");
  if (!output && !wantsInodes) return null;
  const mount = operands.length ? operands[0] : "/";
  const path = resolve(state, mount);
  if (!lookup(state, path)) return fail(`df: ${mount}: No such file or directory\n`, 1);
  const humanReadable = flags.has("h") || flags.has("human-readable");
  const usedKb = rootUsedKb(state);
  if (output) {
    const fields = (output.includes("=") ? output.slice(output.indexOf("=") + 1) : "source,fstype,itotal,iused,iavail,ipcent,size,used,avail,pcent,file,target").split(",").filter(Boolean);
    const known: Record<string, [string, string]> = {
      source: ["Filesystem", "/dev/sda2"],
      fstype: ["Type", "ext4"],
      itotal: ["Inodes", String(INODES)],
      iused: ["IUsed", String(INODES_USED)],
      iavail: ["IFree", String(INODES - INODES_USED)],
      ipcent: ["IUse%", `${Math.ceil((INODES_USED / INODES) * 100)}%`],
      size: ["1K-blocks", humanReadable ? human(ROOT_KB) : String(ROOT_KB)],
      used: ["Used", humanReadable ? human(usedKb) : String(usedKb)],
      avail: ["Avail", humanReadable ? human(ROOT_KB - usedKb) : String(ROOT_KB - usedKb)],
      pcent: ["Use%", `${rootUsePct(state)}%`],
      file: ["File", mount],
      target: ["Mounted on", "/"],
    };
    const bad = fields.find((f) => !known[f]);
    if (bad) return fail(`df: option '--output' : field '${bad}' unknown\nTry 'df --help' for more information.\n`, 1);
    const width = fields.map((f) => Math.max(known[f][0].length, known[f][1].length));
    const line = (index: number) => fields.map((f, i) => (f === "source" || f === "fstype" || f === "target" || f === "file" ? known[f][index].padEnd(width[i]) : known[f][index].padStart(width[i]))).join(" ").trimEnd();
    return ok(`${line(0)}\n${line(1)}\n`);
  }
  const cell = (n: number) => (humanReadable ? human(n) : String(n));
  const row = ["/dev/sda2", cell(INODES), cell(INODES_USED), cell(INODES - INODES_USED), `${Math.ceil((INODES_USED / INODES) * 100)}%`, "/"];
  const header = ["Filesystem", "Inodes", "IUsed", "IFree", "IUse%", "Mounted on"];
  const w = header.map((h, i) => Math.max(h.length, row[i].length, i === 0 ? 14 : 0));
  const line = (r: string[]) => `${r[0].padEnd(w[0])} ${r[1].padStart(w[1])} ${r[2].padStart(w[2])} ${r[3].padStart(w[3])} ${r[4].padStart(w[4])} ${r[5]}`;
  return ok(`${line(header)}\n${line(row)}\n`);
}

// ---- apt clean -------------------------------------------------------------------------------

function runAptClean(state: MachineState): Result {
  if (state.user !== "root") return fail("E: Could not open lock file /var/cache/apt/archives/lock - open (13: Permission denied)\nE: Unable to lock directory /var/cache/apt/archives/\n", 100);
  for (const path of Object.keys(state.nodes)) if (/^\/var\/cache\/apt\/archives\/[^/]+\.deb$/.test(path)) delete state.nodes[path];
  return ok();
}

// ---- the commands that change what holds the space ---------------------------------------------

/** Handles the commands this project changes. Returns null for everything else, so the normal command runs. */
export function runDiskFull(state: MachineState, name: string, args: string[]): Result | null {
  if (!state.dk) return null;
  sync(state);
  if (name === "lsof") return runLsof(state, args);
  if (name === "df") return runDfExtra(state, args);
  if ((name === "apt" || name === "apt-get") && args[0] === "clean") return runAptClean(state);
  if (name === "systemctl") {
    const before = state.systemd?.active[IMPORTER_UNIT];
    const result = runSystemctl(state, args);
    if (result.code === 0 && args.some((a) => a === "stop" || a === "restart") && args.some((a) => a === "order-importer" || a === IMPORTER_UNIT) && state.user === "root") {
      if (args.includes("restart") && before) state.dk.restarts += 1;
      if (!state.dk.released) release(state);
    }
    return result;
  }
  return null;
}

