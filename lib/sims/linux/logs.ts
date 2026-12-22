import type { Result } from "./commands";
import { badFlag, fail, ok, parse } from "./commands";
import { BOOT, CLOCK, baseName, blockedAt, children, groupsOfUser, lookup, parentOf, permits, resolve, size } from "./fs";
import { AUTH_LOG } from "./sudoers";
import type { FsNode, MachineState } from "./types";

/**
 * Logging tools: journalctl, logger, du, truncate and logrotate. The journal is one file on the machine
 * (/var/log/journal/<machine id>/system.journal) with one entry per line, so it is saved and restored with the rest of the state.
 */

export const MACHINE_ID = "4f2c6d1e9a7b4c0e8d3f5a1b2c9e7d60";
export const BOOT_ID = "b81d5c7a3e2f49a6a0c4d7e19f3b6a52";
export const JOURNAL_PATH = `/var/log/journal/${MACHINE_ID}/system.journal`;
export const LOGROTATE_STATE = "/var/lib/logrotate/status";

const PRIORITIES = ["emerg", "alert", "crit", "err", "warning", "notice", "info", "debug"];
const FACILITIES = ["kern", "user", "mail", "daemon", "auth", "syslog", "lpr", "news", "uucp", "cron", "authpriv", "ftp", "local0", "local1", "local2", "local3", "local4", "local5", "local6", "local7"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const two = (n: number) => String(n).padStart(2, "0");

export type JournalEntry = { time: Date; unit: string; priority: number; ident: string; pid: number; message: string };

/** One stored journal line: ISO time, unit, priority, identifier, PID and message, separated by tabs. */
export function journalLine(entry: JournalEntry) {
  return `${entry.time.toISOString()}\t${entry.unit}\t${entry.priority}\t${entry.ident}\t${entry.pid}\t${entry.message}\n`;
}

function journalPath(state: MachineState) {
  return Object.keys(state.nodes).find((path) => /^\/var\/log\/journal\/[^/]+\/system\.journal$/.test(path)) ?? null;
}

function readJournal(state: MachineState): JournalEntry[] {
  const path = journalPath(state);
  const node = path ? state.nodes[path] : undefined;
  if (!node || node.type !== "file") return [];
  return node.content
    .split("\n")
    .filter(Boolean)
    .map((row) => {
      const [time, unit, priority, ident, pid, ...message] = row.split("\t");
      return { time: new Date(time), unit, priority: Number(priority), ident, pid: Number(pid), message: message.join("\t") };
    });
}

/**
 * Everything journalctl shows: the journal file, plus what the simulated systemd logged for each unit
 * and what sudo wrote to the authentication log (with an ISO time stamp, as rsyslog writes on Ubuntu 24.04).
 */
function allEntries(state: MachineState, stored: JournalEntry[]): JournalEntry[] {
  const extra: JournalEntry[] = [];
  for (const [unit, lines] of Object.entries(state.systemd?.journal ?? {})) {
    lines.forEach((line, index) => {
      // The first start of a packaged service happened when the server booted.
      const time = index === 0 && line.startsWith("Started ") && state.nodes[`/usr/lib/systemd/system/${unit}`] ? BOOT : CLOCK;
      const spawned = /^@(\d+):(.*)$/.exec(line);
      if (spawned) extra.push({ time, unit, priority: 3, ident: unit.replace(/\.service$/, ""), pid: Number(spawned[1]), message: spawned[2] });
      else extra.push({ time, unit, priority: 6, ident: "systemd", pid: 1, message: line });
    });
  }
  const auth = state.nodes[AUTH_LOG];
  let pid = 2100;
  for (const row of auth?.type === "file" ? auth.content.split("\n") : []) {
    const match = /^(\d{4}-\d\d-\d\dT\S+) \S+ (sudo|su): (.*)$/.exec(row);
    if (!match) continue;
    pid += 3;
    extra.push({ time: new Date(match[1]), unit: "", priority: 5, ident: match[2], pid, message: match[3] });
  }
  return [...stored, ...extra].sort((a, b) => a.time.getTime() - b.time.getTime());
}

const isRoot = (state: MachineState) => state.user === "root";

function formatBytes(bytes: number) {
  const units = ["B", "K", "M", "G", "T"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return unit === 0 ? `${bytes}B` : `${value.toFixed(1)}${units[unit]}`;
}

// ---- journalctl --------------------------------------------------------------------------------

/** Parses the times journalctl accepts for --since and --until, or returns null. */
function parseTime(text: string): Date | null {
  const value = text.trim().toLowerCase();
  const start = new Date(Date.UTC(CLOCK.getUTCFullYear(), CLOCK.getUTCMonth(), CLOCK.getUTCDate()));
  if (value === "now") return new Date(CLOCK);
  if (value === "today") return start;
  if (value === "yesterday") return new Date(start.getTime() - 86_400_000);
  if (value === "tomorrow") return new Date(start.getTime() + 86_400_000);
  const ago = /^(?:-\s*)?(\d+)\s*(second|sec|s|minute|min|m|hour|hr|h|day|d|week|w)s?\s*(ago)?$/.exec(value);
  if (ago && (ago[3] || value.startsWith("-"))) {
    const unit = ago[2];
    const seconds = /^s/.test(unit) ? 1 : /^m(in|$)/.test(unit) ? 60 : /^(h)/.test(unit) ? 3600 : /^d/.test(unit) ? 86_400 : 604_800;
    return new Date(CLOCK.getTime() - Number(ago[1]) * seconds * 1000);
  }
  const full = /^(\d{4})-(\d{2})-(\d{2})(?:[ t](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(value);
  if (full) {
    const date = new Date(Date.UTC(Number(full[1]), Number(full[2]) - 1, Number(full[3]), Number(full[4] ?? 0), Number(full[5] ?? 0), Number(full[6] ?? 0)));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const clock = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (clock) return new Date(start.getTime() + (Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3] ?? 0)) * 1000);
  return null;
}

function parsePriority(text: string): number | null {
  if (/^[0-7]$/.test(text)) return Number(text);
  const at = PRIORITIES.indexOf(text);
  return at === -1 ? null : at;
}

function utcDay(date: Date) {
  return `${DAYS[date.getUTCDay()]} ${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())} ${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())} UTC`;
}

function showEntry(state: MachineState, entry: JournalEntry, format: string) {
  const d = entry.time;
  const clock = `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`;
  const who = entry.pid ? `${entry.ident}[${entry.pid}]` : entry.ident;
  if (format === "cat") return entry.message;
  if (format === "short-iso") return `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}T${clock}+0000 ${state.hostname} ${who}: ${entry.message}`;
  return `${MONTHS[d.getUTCMonth()]} ${two(d.getUTCDate())} ${clock} ${state.hostname} ${who}: ${entry.message}`;
}

export function runJournalctl(state: MachineState, args: string[]): Result {
  // Options with a value, in both `--opt value` and `--opt=value` forms.
  const longValue = ["unit", "since", "until", "priority", "lines", "output", "boot", "identifier", "vacuum-time", "vacuum-size", "directory"];
  const given: Record<string, string[]> = {};
  const rest: string[] = [];
  const flags = new Set<string>();
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith("--") && arg.length > 2) {
      const [name, inline] = [arg.slice(2).split("=")[0], arg.includes("=") ? arg.slice(arg.indexOf("=") + 1) : undefined];
      if (longValue.includes(name)) {
        const value = inline ?? args[++i];
        if (name === "boot" && inline === undefined && (value === undefined || !/^-?\d+$/.test(value))) {
          flags.add("boot");
          if (value !== undefined) i -= 1;
          continue;
        }
        if (value === undefined) return fail(`journalctl: option '--${name}' requires an argument\n`);
        (given[name] ??= []).push(value);
      } else flags.add(name);
    } else if (arg.startsWith("-") && arg.length > 1 && !/^-\d+$/.test(arg)) {
      for (let j = 1; j < arg.length; j += 1) {
        const letter = arg[j];
        const long = { u: "unit", p: "priority", n: "lines", o: "output", t: "identifier", b: "boot" }[letter];
        if (long && letter !== "b") {
          const value = arg.slice(j + 1) || args[++i];
          if (value === undefined) return fail(`journalctl: option requires an argument -- '${letter}'\n`);
          (given[long] ??= []).push(value);
          break;
        }
        if (letter === "b") {
          const next = args[i + 1];
          if (arg.length === j + 1 && next !== undefined && /^-?\d+$/.test(next)) {
            (given.boot ??= []).push(next);
            i += 1;
          } else flags.add("boot");
          continue;
        }
        flags.add(letter);
      }
    } else rest.push(arg);
  }
  const knownFlags = ["r", "reverse", "k", "dmesg", "q", "quiet", "x", "catalog", "e", "pager-end", "no-pager", "disk-usage", "list-boots", "boot", "f", "follow", "l", "full", "a", "all", "no-hostname", "utc", "m", "merge", "S", "U", "N", "F", "W", "no-tail"];
  const bad = badFlag("journalctl", flags, knownFlags);
  if (bad) return { ...bad, err: bad.err.replace("Try 'journalctl --help' for more information.\n", "") + "journalctl: unrecognised option\n" };
  const has = (...names: string[]) => names.some((name) => flags.has(name));
  if (has("f", "follow")) return fail("journalctl: following the journal is not supported in this simulator; use -n to show the last lines\n");

  const path = journalPath(state);
  const node = path ? state.nodes[path] : undefined;
  const entries = readJournal(state);
  const mayRead = isRoot(state) || groupsOfUser(state, state.user).some((group) => group === "adm" || group === "systemd-journal");

  if (has("disk-usage")) {
    const bytes = node ? size(node) : 0;
    return ok(`Archived and active journals take up ${formatBytes(bytes)} in the file system.\n`);
  }
  if (given["vacuum-time"] || given["vacuum-size"]) {
    if (!isRoot(state)) return fail("Failed to vacuum: Operation not permitted\n");
    const dir = path ? parentOf(path) : `/var/log/journal/${MACHINE_ID}`;
    let freed = 0;
    if (node && node.type === "file") {
      const before = size(node);
      if (given["vacuum-time"]) {
        const wanted = given["vacuum-time"][0].replace(/(seconds?|minutes?|min|hours?|days?|weeks?|months?|years?)$/, (word) => (word.startsWith("mo") ? "month" : word.startsWith("min") ? "m" : word[0]));
        const match = /^(\d+)\s*(s|m|h|d|w|month|y)?$/.exec(wanted);
        if (!match) return fail(`Failed to parse vacuum time: ${given["vacuum-time"][0]}\n`);
        const unit = { s: 1, m: 60, h: 3600, d: 86_400, w: 604_800, month: 2_629_800, y: 31_557_600 }[match[2] ?? "s"] ?? 1;
        const cutoff = CLOCK.getTime() - Number(match[1]) * unit * 1000;
        const kept = entries.filter((entry) => entry.time.getTime() >= cutoff);
        const removedShare = entries.length ? 1 - kept.length / entries.length : 0;
        node.content = kept.map(journalLine).join("");
        node.bulk = Math.floor((node.bulk ?? 0) * (1 - removedShare));
      } else {
        const match = /^(\d+(?:\.\d+)?)([KMGT]?)$/i.exec(given["vacuum-size"][0]);
        if (!match) return fail(`Failed to parse vacuum size: ${given["vacuum-size"][0]}\n`);
        const limit = Math.floor(Number(match[1]) * 1024 ** ("KMGT".indexOf(match[2].toUpperCase()) + 1));
        node.bulk = Math.max(0, Math.min(node.bulk ?? 0, limit - new TextEncoder().encode(node.content).length));
      }
      freed = Math.max(0, before - size(node));
    }
    return ok(`Vacuuming done, freed ${formatBytes(freed)} of archived journals from ${dir}.\n`);
  }
  if (has("list-boots")) {
    const last = entries.length ? entries[entries.length - 1].time : CLOCK;
    return ok(`IDX BOOT ID                          FIRST ENTRY                 LAST ENTRY\n  0 ${BOOT_ID} ${utcDay(BOOT)} ${utcDay(last)}\n`);
  }

  let selected = allEntries(state, entries);
  const hint = !mayRead ? "Hint: You are currently not seeing messages from other users and the system.\n      Users in groups 'adm', 'systemd-journal' can see all messages.\n      Pass -q to turn off this notice.\n" : "";
  if (!mayRead) selected = [];
  if (given.unit) {
    const units = given.unit.map((unit) => (unit.includes(".") ? unit : `${unit}.service`));
    selected = selected.filter((entry) => units.includes(entry.unit));
  }
  if (given.identifier) selected = selected.filter((entry) => given.identifier.includes(entry.ident));
  if (has("k", "dmesg")) selected = selected.filter((entry) => entry.ident === "kernel");
  for (const match of rest) {
    const field = /^([A-Z_]+)=(.*)$/.exec(match);
    if (!field) return fail(`Failed to add match '${match}': Invalid argument\n`);
    const [, name, value] = field;
    if (name === "_COMM" || name === "SYSLOG_IDENTIFIER") selected = selected.filter((entry) => entry.ident === value);
    else if (name === "_SYSTEMD_UNIT") selected = selected.filter((entry) => entry.unit === value);
    else if (name === "PRIORITY") selected = selected.filter((entry) => entry.priority === Number(value));
    else if (name === "_UID" || name === "_PID") selected = selected.filter((entry) => (name === "_PID" ? entry.pid === Number(value) : value === "0"));
    else return fail(`Failed to add match '${match}': Invalid argument\n`);
  }
  if (given.priority) {
    const text = given.priority[0];
    const range = text.split("..");
    const from = parsePriority(range[0]);
    const to = range.length > 1 ? parsePriority(range[1]) : from;
    if (from === null || to === null || range.length > 2) return fail(`Unknown log level ${text}\n`);
    const low = Math.min(from, to);
    const high = Math.max(from, to);
    selected = selected.filter((entry) => entry.priority >= low && entry.priority <= high);
  }
  if (flags.has("boot") || given.boot) {
    const which = given.boot ? Number(given.boot[0]) : 0;
    selected = which === 0 ? selected.filter((entry) => entry.time.getTime() >= BOOT.getTime()) : [];
  }
  if (given.since) {
    const since = parseTime(given.since[0]);
    if (!since) return fail(`Failed to parse timestamp: ${given.since[0]}\n`);
    selected = selected.filter((entry) => entry.time.getTime() >= since.getTime());
  }
  if (given.until) {
    const until = parseTime(given.until[0]);
    if (!until) return fail(`Failed to parse timestamp: ${given.until[0]}\n`);
    selected = selected.filter((entry) => entry.time.getTime() <= until.getTime());
  }
  const format = given.output?.[0] ?? "short";
  if (!["short", "short-iso", "cat"].includes(format)) return fail(`Unknown output format '${format}'.\n`);
  if (has("r", "reverse")) selected = [...selected].reverse();
  if (given.lines) {
    const count = Number(given.lines[0]);
    if (!Number.isInteger(count) || count < 0) return fail(`Failed to parse lines '${given.lines[0]}'\n`);
    selected = has("r", "reverse") ? selected.slice(0, count) : selected.slice(Math.max(0, selected.length - count));
  }
  const quiet = has("q", "quiet");
  if (!selected.length) return ok(`${quiet ? "" : hint}-- No entries --\n`);
  const body = selected.map((entry) => showEntry(state, entry, format)).join("\n");
  return ok(`${quiet ? "" : hint}${body}\n`);
}

// ---- logger ------------------------------------------------------------------------------------

/** Appends a line to a plain text log, as rsyslog does, when that log exists. */
function appendText(state: MachineState, path: string, text: string) {
  const node = state.nodes[path];
  if (node && node.type === "file") node.content += text;
}

export function runLogger(state: MachineState, args: string[]): Result {
  let facility = "user";
  let level = "notice";
  let tag = state.user;
  const words: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-p" || arg === "--priority" || arg.startsWith("--priority=") || (arg.startsWith("-p") && arg.length > 2)) {
      const value = arg === "-p" || arg === "--priority" ? args[++i] : arg.startsWith("--priority=") ? arg.slice(11) : arg.slice(2);
      if (value === undefined) return fail("logger: option requires an argument -- 'p'\nTry 'logger --help' for more information.\n");
      const [fac, pri] = value.includes(".") ? value.split(".") : ["user", value];
      if (!FACILITIES.includes(fac)) return fail(`logger: unknown facility name: ${fac}\n`);
      if (!PRIORITIES.includes(pri) && !["error", "warn", "panic"].includes(pri)) return fail(`logger: unknown priority name: ${pri}\n`);
      facility = fac;
      level = pri === "error" ? "err" : pri === "warn" ? "warning" : pri === "panic" ? "emerg" : pri;
    } else if (arg === "-t" || arg === "--tag" || arg.startsWith("--tag=") || (arg.startsWith("-t") && arg.length > 2)) {
      const value = arg === "-t" || arg === "--tag" ? args[++i] : arg.startsWith("--tag=") ? arg.slice(6) : arg.slice(2);
      if (value === undefined) return fail("logger: option requires an argument -- 't'\nTry 'logger --help' for more information.\n");
      tag = value;
    } else if (arg.startsWith("-") && arg.length > 1 && words.length === 0) {
      return fail(`logger: invalid option -- '${arg.replace(/^-+/, "")[0]}'\nTry 'logger --help' for more information.\n`);
    } else words.push(arg);
  }
  const message = words.join(" ");
  if (!message) return ok();
  const path = journalPath(state);
  const node = path ? state.nodes[path] : undefined;
  const pid = 2000 + (node && node.type === "file" ? node.content.split("\n").length : 0);
  const priority = PRIORITIES.indexOf(level);
  const entry: JournalEntry = { time: new Date(CLOCK), unit: "", priority, ident: tag, pid, message };
  if (node && node.type === "file") node.content += journalLine(entry);
  const text = `${entry.time.toISOString().replace("Z", "+00:00")} ${state.hostname} ${tag}[${pid}]: ${message}\n`;
  if (facility === "auth" || facility === "authpriv") appendText(state, "/var/log/auth.log", text);
  else if (facility !== "kern") appendText(state, "/var/log/syslog", text);
  return ok();
}

// ---- du ----------------------------------------------------------------------------------------

function blocks(node: FsNode) {
  return Math.max(4, Math.ceil(size(node) / 4096) * 4);
}

function humanKilobytes(kilobytes: number) {
  const units = ["K", "M", "G", "T"];
  let value = kilobytes;
  let unit = 0;
  while (value > 1023 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = Math.ceil(value * 10) / 10;
  return `${rounded >= 10 ? Math.ceil(value) : rounded.toFixed(1)}${units[unit]}`;
}

export function runDu(state: MachineState, args: string[]): Result {
  let depth = Infinity;
  const rest: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith("--max-depth=")) depth = Number(arg.slice(12));
    else if (arg === "--max-depth") depth = Number(args[++i]);
    else if (arg === "-d") depth = Number(args[++i]);
    else if (/^-d\d+$/.test(arg)) depth = Number(arg.slice(2));
    else rest.push(arg);
  }
  const { flags, operands } = parse(rest);
  const bad = badFlag("du", flags, ["a", "all", "h", "human-readable", "s", "summarize", "c", "total", "k", "x", "one-file-system"]);
  if (bad) return bad;
  if (Number.isNaN(depth)) return fail("du: invalid maximum depth\nTry 'du --help' for more information.\n");
  const has = (...names: string[]) => names.some((name) => flags.has(name));
  const all = has("a", "all");
  const human = has("h", "human-readable");
  if (has("s", "summarize")) depth = 0;
  let out = "";
  let err = "";
  let code = 0;
  let grand = 0;
  const show = (kilobytes: number) => (human ? humanKilobytes(kilobytes) : String(kilobytes));
  const walk = (display: string, path: string, level: number): number => {
    const node = state.nodes[path];
    if (!node) return 0;
    if (node.type !== "dir") {
      const used = node.type === "file" ? blocks(node) : 0;
      if ((all || level === 0) && level <= depth) out += `${show(used)}\t${display}\n`;
      return used;
    }
    let total = blocks(node);
    if (permits(state, node, 4) && !blockedAt(state, path)) {
      for (const child of children(state, path)) total += walk(`${display === "/" ? "" : display}/${baseName(child)}`, child, level + 1);
    } else {
      err += `du: cannot read directory '${display}': Permission denied\n`;
      code = 1;
    }
    if (level <= depth) out += `${show(total)}\t${display}\n`;
    return total;
  };
  for (const operand of operands.length ? operands : ["."]) {
    const path = resolve(state, operand);
    if (!lookup(state, path) || blockedAt(state, path)) {
      err += `du: cannot access '${operand}': ${lookup(state, path) ? "Permission denied" : "No such file or directory"}\n`;
      code = 1;
      continue;
    }
    grand += walk(operand, lookup(state, path)?.path ?? path, 0);
  }
  if (has("c", "total")) out += `${show(grand)}\ttotal\n`;
  return { out, err, code };
}

// ---- truncate ----------------------------------------------------------------------------------

export function runTruncate(state: MachineState, args: string[]): Result {
  let target: string | null = null;
  let create = true;
  const files: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-s" || arg === "--size") target = args[++i] ?? null;
    else if (arg.startsWith("--size=")) target = arg.slice(7);
    else if (arg.startsWith("-s") && arg.length > 2) target = arg.slice(2);
    else if (arg === "-c" || arg === "--no-create") create = false;
    else if (arg.startsWith("-") && arg.length > 1) return fail(`truncate: invalid option -- '${arg.replace(/^-+/, "")[0]}'\nTry 'truncate --help' for more information.\n`);
    else files.push(arg);
  }
  if (target === null) return fail("truncate: you must specify either '--size' or '--reference'\nTry 'truncate --help' for more information.\n");
  const match = /^([+-<>/%]?)(\d+)([KMGT]?)(B?)$/i.exec(target);
  if (!match) return fail(`truncate: Invalid number: ‘${target}’\n`);
  if (!files.length) return fail("truncate: missing file operand\nTry 'truncate --help' for more information.\n");
  const wanted = Number(match[2]) * 1024 ** ("KMGT".indexOf(match[3].toUpperCase()) + 1);
  let err = "";
  for (const name of files) {
    const path = resolve(state, name);
    const found = lookup(state, path);
    if (!found) {
      if (!create) continue;
      const dir = state.nodes[parentOf(path)];
      if (!dir || dir.type !== "dir" || !permits(state, dir, 2) || blockedAt(state, path)) {
        err += `truncate: cannot open '${name}' for writing: ${dir ? "Permission denied" : "No such file or directory"}\n`;
        continue;
      }
      state.nodes[path] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: CLOCK.toISOString(), content: "", ...(wanted ? { bulk: wanted } : {}) };
      continue;
    }
    const node = found.node;
    if (node.type === "dir") {
      err += `truncate: cannot open '${name}' for writing: Is a directory\n`;
      continue;
    }
    if (node.type !== "file" || blockedAt(state, found.path) || !permits(state, node, 2)) {
      err += `truncate: cannot open '${name}' for writing: Permission denied\n`;
      continue;
    }
    const next = match[1] === "+" ? size(node) + wanted : match[1] === "-" ? Math.max(0, size(node) - wanted) : wanted;
    const stored = new TextEncoder().encode(node.content).length;
    if (next < stored) node.content = new TextDecoder().decode(new TextEncoder().encode(node.content).slice(0, next));
    const kept = new TextEncoder().encode(node.content).length;
    node.bulk = next > kept ? next - kept : undefined;
    if (node.bulk === undefined) delete node.bulk;
    node.mtime = CLOCK.toISOString();
  }
  return { out: "", err, code: err ? 1 : 0 };
}

// ---- logrotate ---------------------------------------------------------------------------------

type Rule = {
  paths: string[];
  every: "daily" | "weekly" | "monthly" | "yearly" | null;
  rotate: number;
  compress: boolean;
  delaycompress: boolean;
  missingok: boolean;
  notifempty: boolean;
  create: { mode?: number; owner?: string; group?: string } | null;
  copytruncate: boolean;
  size: { kind: "size" | "minsize" | "maxsize"; bytes: number } | null;
  dateext: boolean;
  file: string;
};

const blankRule = (file: string): Rule => ({ paths: [], every: null, rotate: 0, compress: false, delaycompress: false, missingok: false, notifempty: false, create: null, copytruncate: false, size: null, dateext: false, file });

export type LogrotateParse = { rules: Rule[]; errors: string[] };

const SIMPLE = ["sharedscripts", "nosharedscripts", "nomail", "nocopy", "nocreate", "ifempty", "nodateext", "nodelaycompress", "nocompress", "copy", "olddir", "noolddir", "nomissingok", "shred", "noshred", "start", "extension", "compresscmd", "uncompresscmd", "compressext", "compressoptions", "mail", "maillast", "mailfirst", "su", "tabooext", "firstaction", "lastaction", "prerotate", "postrotate", "preremove", "dateformat", "dateyesterday", "createolddir", "nocreateolddir", "renamecopy", "shredcycles", "delaycompress", "missingok"];

function parseSize(text: string) {
  const match = /^(\d+)([kKmMgG]?)$/.exec(text);
  return match ? Number(match[1]) * 1024 ** ("kmg".indexOf(match[2].toLowerCase()) + 1) : null;
}

/** Reads one logrotate configuration file (and the files it includes). Problems are reported the way logrotate words them. */
export function parseLogrotate(state: MachineState, path: string, defaults: Rule = blankRule(path), seen: string[] = []): LogrotateParse {
  const result: LogrotateParse = { rules: [], errors: [] };
  const node = state.nodes[path];
  if (!node) return result;
  if (node.type === "dir") {
    for (const child of children(state, path).sort()) {
      const childNode = state.nodes[child];
      if (childNode?.type !== "file") continue;
      if (/(~|\.dpkg-(old|dist|new)|\.rpm(save|new)|\.bak|\.orig)$/.test(child)) continue;
      const nested = parseLogrotate(state, child, defaults, seen);
      result.rules.push(...nested.rules);
      result.errors.push(...nested.errors);
    }
    return result;
  }
  if (node.type !== "file" || seen.includes(path)) return result;
  if (node.owner !== "root") {
    result.errors.push(`error: Ignoring ${path} because the file owner is wrong (should be root or user with uid 0).`);
    return result;
  }
  const global = { ...defaults, paths: [], file: path };
  let current: Rule | null = null;
  let script = false;
  const rows = node.content.split("\n");
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index].trim();
    const where = `${path}:${index + 1}`;
    if (script) {
      if (row === "endscript") script = false;
      continue;
    }
    if (!row || row.startsWith("#")) continue;
    if (row === "}") {
      if (!current) result.errors.push(`error: ${where} unexpected }`);
      else result.rules.push(current);
      current = null;
      continue;
    }
    const words = row.split(/\s+/);
    const first = words[0];
    const target = current ?? global;
    if (!current && (first.startsWith("/") || first.startsWith('"'))) {
      // The log names run over as many lines as needed, up to a line that ends with the opening brace.
      const names: string[] = [];
      let at = index;
      let opened = false;
      for (; at < rows.length; at += 1) {
        let text = rows[at].trim();
        if (text.endsWith("{")) {
          opened = true;
          text = text.slice(0, -1).trim();
        }
        if (text) names.push(...text.split(/\s+/).map((name) => name.replace(/^"|"$/g, "")));
        if (opened) break;
        if (rows[at + 1]?.trim() === "{") {
          at += 1;
          opened = true;
          break;
        }
        if (rows[at + 1] !== undefined && !rows[at + 1].trim().startsWith("/")) break;
      }
      if (!opened) {
        result.errors.push(`error: ${where} missing { after log files definition`);
        index = at;
        continue;
      }
      current = { ...global, paths: names, file: path };
      index = at;
      continue;
    }
    if (!current && first === "include") {
      const includePath = resolve(state, words[1] ?? "");
      const nested = parseLogrotate(state, includePath, global, [...seen, path]);
      result.rules.push(...nested.rules);
      result.errors.push(...nested.errors);
      continue;
    }
    if (first === "{") continue;
    if (["daily", "weekly", "monthly", "yearly"].includes(first)) target.every = first as Rule["every"];
    else if (first === "rotate") {
      const value = Number(words[1]);
      if (!Number.isInteger(value) || value < 0) {
        result.errors.push(`error: ${where} bad rotation count '${words[1] ?? ""}'`);
        continue;
      }
      target.rotate = value;
    } else if (first === "compress") target.compress = true;
    else if (first === "nocompress") target.compress = false;
    else if (first === "delaycompress") target.delaycompress = true;
    else if (first === "nodelaycompress") target.delaycompress = false;
    else if (first === "missingok") target.missingok = true;
    else if (first === "nomissingok") target.missingok = false;
    else if (first === "notifempty") target.notifempty = true;
    else if (first === "ifempty") target.notifempty = false;
    else if (first === "copytruncate") target.copytruncate = true;
    else if (first === "nocopytruncate") target.copytruncate = false;
    else if (first === "dateext") target.dateext = true;
    else if (first === "nodateext") target.dateext = false;
    else if (first === "nocreate") target.create = null;
    else if (first === "create") {
      const mode = words[1] ? Number.parseInt(words[1], 8) : undefined;
      target.create = { mode, owner: words[2], group: words[3] };
    } else if (["size", "minsize", "maxsize"].includes(first)) {
      const bytes = parseSize(words[1] ?? "");
      if (bytes === null) {
        result.errors.push(`error: ${where} bad size '${words[1] ?? ""}'`);
        continue;
      }
      target.size = { kind: first as "size" | "minsize" | "maxsize", bytes };
    } else if (["postrotate", "prerotate", "firstaction", "lastaction", "preremove"].includes(first)) script = true;
    else if (SIMPLE.includes(first)) continue;
    else result.errors.push(`error: ${where} unknown option '${first}' -- ignoring line`);
  }
  if (current) result.errors.push(`error: ${path}:${rows.length} missing end of block`);
  return result;
}

/** The files a rule's patterns match: `*` and `?` work in the file name part. */
export function matchingLogs(state: MachineState, pattern: string) {
  if (!/[*?[]/.test(pattern)) return state.nodes[pattern]?.type === "file" ? [pattern] : [];
  const source = pattern.replace(/[.+^${}()|\\]/g, "\\$&").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]");
  const regex = new RegExp(`^${source}$`);
  return Object.keys(state.nodes).filter((path) => regex.test(path) && state.nodes[path].type === "file").sort();
}

function stateTimes(state: MachineState) {
  const node = state.nodes[LOGROTATE_STATE];
  const map: Record<string, string> = {};
  if (node?.type === "file") for (const row of node.content.split("\n")) {
    const match = /^"(.+)" (\S+)$/.exec(row);
    if (match) map[match[1]] = match[2];
  }
  return map;
}

function stamp(date: Date) {
  return `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}-${date.getUTCDate()}-${date.getUTCHours()}:${date.getUTCMinutes()}:${date.getUTCSeconds()}`;
}

function intervalMs(every: Rule["every"]) {
  return every === "daily" ? 86_400_000 : every === "weekly" ? 7 * 86_400_000 : every === "monthly" ? 30 * 86_400_000 : every === "yearly" ? 365 * 86_400_000 : 0;
}

function shift(state: MachineState, from: string, to: string) {
  if (!state.nodes[from]) return;
  state.nodes[to] = state.nodes[from];
  delete state.nodes[from];
}

/** Rotates one log file: shifts the numbered copies up, moves the log to .1, creates a new one, compresses. */
function rotateFile(state: MachineState, path: string, node: Extract<FsNode, { type: "file" }>, rule: Rule) {
  const stamped = rule.dateext ? `-${CLOCK.getUTCFullYear()}${two(CLOCK.getUTCMonth() + 1)}${two(CLOCK.getUTCDate())}` : null;
  const name = (n: number) => (stamped ? `${path}${stamped}` : `${path}.${n}`);
  const mtime = CLOCK.toISOString();
  if (!stamped) {
    for (const ext of ["", ".gz"]) delete state.nodes[`${path}.${rule.rotate}${ext}`];
    for (let n = rule.rotate - 1; n >= 1; n -= 1) for (const ext of ["", ".gz"]) shift(state, `${path}.${n}${ext}`, `${path}.${n + 1}${ext}`);
  }
  if (rule.rotate === 0) {
    node.content = "";
    delete node.bulk;
    return;
  }
  const copy: FsNode = { ...node, mtime, content: node.content };
  state.nodes[name(1)] = copy;
  if (rule.copytruncate) {
    node.content = "";
    delete node.bulk;
    node.mtime = mtime;
  } else {
    delete state.nodes[path];
    // Without a create line logrotate still starts the new log with the old file's owner and mode, as the lessons show.
    const made = rule.create ?? {};
    state.nodes[path] = { type: "file", owner: made.owner ?? node.owner, group: made.group ?? node.group, mode: made.mode ?? node.mode, mtime, content: "" };
  }
  if (rule.compress) {
    const source = rule.delaycompress ? `${path}.2` : name(1);
    const plain = state.nodes[source];
    if (plain?.type === "file") {
      state.nodes[`${source}.gz`] = { ...plain, content: "\u001f\u008b\b\u0000 gzip-compressed log data (simulated)\n", bulk: Math.max(0, Math.ceil(size(plain) * 0.1) - 40), mtime };
      delete state.nodes[source];
    }
  }
}

export function runLogrotate(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args, "sml");
  const bad = badFlag("logrotate", flags, ["d", "debug", "f", "force", "v", "verbose", "version", "usage", "?", "help", "skip-state-lock"]);
  if (bad) return { ...bad, err: bad.err.replace("Try 'logrotate --help' for more information.\n", "") + "logrotate: unknown option\n" };
  const has = (...names: string[]) => names.some((name) => flags.has(name));
  if (has("version")) return ok("logrotate 3.21.0\n\n      Default mail command:       /usr/bin/mail\n      Default compress command:   /usr/bin/gzip\n      Default uncompress command: /usr/bin/gunzip\n      Default compress extension: .gz\n      Default state file path:    /var/lib/logrotate/status\n      ACL support:                yes\n      SELinux support:            yes\n");
  const header = "logrotate 3.21.0 - Copyright (C) 1995-2001 Red Hat, Inc.\nThis may be freely redistributed under the terms of the GNU General Public License\n\n";
  if (operands.length !== 1) {
    return fail(`${header}Usage: logrotate [-dfv?] [-d|--debug] [-f|--force] [-m|--mail=command] [-s|--state=statefile] [--skip-state-lock] [-v|--verbose] [-l|--log=logfile] [--version] [-?|--help] [--usage] [OPTION...] <configfile>\n`, 1);
  }
  const debug = has("d", "debug");
  const force = has("f", "force");
  const verbose = debug || has("v", "verbose");
  if (!debug && !isRoot(state)) return fail(`error: error creating temporary state file ${LOGROTATE_STATE}.tmp: Permission denied\n`, 1);
  const configPath = resolve(state, operands[0]);
  const config = lookup(state, configPath);
  if (!config || blockedAt(state, configPath)) return fail(`error: stat of ${operands[0]} failed: ${config ? "Permission denied" : "No such file or directory"}\n`, 1);
  const parsed = parseLogrotate(state, config.path);
  let out = "";
  let err = parsed.errors.map((line) => `${line}\n`).join("");
  let code = parsed.errors.length ? 1 : 0;
  const times = stateTimes(state);
  const nowText = `${CLOCK.getUTCFullYear()}-${two(CLOCK.getUTCMonth() + 1)}-${two(CLOCK.getUTCDate())} ${two(CLOCK.getUTCHours())}:${two(CLOCK.getUTCMinutes())}`;
  if (verbose) {
    out += `reading config file ${config.path}\n`;
    out += `Reading state from file: ${LOGROTATE_STATE}\nAllocating hash table for state file, size 64 entries\n${Object.keys(times).length ? "" : "Creating new state\n"}\n`;
    out += `Handling ${parsed.rules.length} log${parsed.rules.length === 1 ? "" : "s"}\n`;
  }
  for (const rule of parsed.rules) {
    const every = rule.every ?? "weekly";
    if (verbose) out += `\nrotating pattern: ${rule.paths.join(" ")}  ${rule.size ? `${rule.size.bytes} bytes` : every} (${rule.rotate} rotations)\n${rule.notifempty ? "empty log files are not rotated, " : "empty log files are rotated, "}old logs are removed\n`;
    for (const pattern of rule.paths) {
      const logs = matchingLogs(state, pattern);
      if (!logs.length) {
        if (!rule.missingok) {
          err += `error: stat of ${pattern} failed: No such file or directory\n`;
          code = 1;
        } else if (verbose) out += `skipping "${pattern}" because no matching files exist\n`;
        continue;
      }
      for (const log of logs) {
        const node = state.nodes[log];
        if (node?.type !== "file") continue;
        const previous = times[log];
        const bytes = size(node);
        if (verbose) out += `considering log ${log}\n  Now: ${nowText}\n  Last rotated at ${previous ? previous.split("-").slice(0, 3).join("-") : nowText}\n`;
        let due = force;
        let reason = force ? "log needs rotating (forced from command line)" : "";
        if (!due) {
          const elapsed = previous ? CLOCK.getTime() - Date.parse(`${previous.split("-").slice(0, 3).map((p) => p.padStart(2, "0")).join("-")}T${previous.split("-")[3].split(":").map((p) => p.padStart(2, "0")).join(":")}Z`) : 0;
          const timeDue = Boolean(previous) && elapsed >= intervalMs(every) && !(rule.size?.kind === "size");
          if (rule.size?.kind === "size") due = bytes > rule.size.bytes;
          else if (rule.size?.kind === "maxsize") due = bytes > rule.size.bytes || timeDue;
          else if (rule.size?.kind === "minsize") due = timeDue && bytes >= rule.size.bytes;
          else due = timeDue;
          reason = due ? "log needs rotating" : `log does not need rotating (log has been rotated at ${previous ? previous.split("-").slice(0, 3).join("-") : nowText}, which is less than the ${every} rotation interval)`;
        }
        if (due && rule.notifempty && bytes === 0) {
          due = false;
          reason = "log does not need rotating (log is empty)";
        }
        if (verbose) out += `  ${reason}\n`;
        if (!due) {
          if (!debug && !previous) times[log] = stamp(CLOCK);
          continue;
        }
        if (verbose) out += `rotating log ${log}, log->rotateCount is ${rule.rotate}, log->logStart is 1\n${rule.compress ? `compressing log with: /usr/bin/gzip\n` : ""}${rule.copytruncate ? "copying and truncating\n" : "renaming and creating a new log file\n"}`;
        if (!debug) {
          rotateFile(state, log, node, rule);
          times[log] = stamp(CLOCK);
        }
      }
    }
  }
  if (!debug) {
    const text = `logrotate state -- version 2\n${Object.entries(times).map(([path, when]) => `"${path}" ${when}`).join("\n")}\n`;
    const existing = state.nodes[LOGROTATE_STATE];
    if (existing?.type === "file") {
      existing.content = text;
      existing.mtime = CLOCK.toISOString();
    } else if (state.nodes[parentOf(LOGROTATE_STATE)]?.type === "dir") state.nodes[LOGROTATE_STATE] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: CLOCK.toISOString(), content: text };
  } else if (verbose) out += "\n";
  return { out, err, code };
}
