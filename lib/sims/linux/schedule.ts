import { CLOCK, parentOf, resolve, lookup, permits } from "./fs";
import { fail, ok, parse } from "./commands";
import type { Result } from "./commands";
import { readDb } from "./accounts";
import { rootOverride } from "./diskfull";
import { bootMounts } from "./kernelboot";
import { lvmMounts } from "./lvm";
import { partitionMounts } from "./mounts";
import type { MachineState } from "./types";

// ---- cron -------------------------------------------------------------------------------------

const SPOOL = "/var/spool/cron/crontabs";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const SPECIALS: Record<string, string> = { "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *", "@weekly": "0 0 * * 0", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *" };
const FIELDS = [
  { name: "minute", min: 0, max: 59, names: [] as string[], base: 0 },
  { name: "hour", min: 0, max: 23, names: [] as string[], base: 0 },
  { name: "day of month", min: 1, max: 31, names: [] as string[], base: 0 },
  { name: "month", min: 1, max: 12, names: MONTHS, base: 1 },
  { name: "day of week", min: 0, max: 7, names: DAYS, base: 0 },
];

export type CronJob = { fields: string[]; command: string; special?: string };

const crontabPath = (user: string) => `${SPOOL}/${user}`;

function fieldValue(text: string, names: string[], base: number) {
  if (/^\d+$/.test(text)) return Number(text);
  const at = names.indexOf(text.toLowerCase());
  return at === -1 ? NaN : at + base;
}

/** The first problem in one cron time field, or null when it is valid. */
function fieldProblem(text: string, index: number): string | null {
  const spec = FIELDS[index];
  for (const part of text.split(",")) {
    const [range, step, extra] = part.split("/");
    if (extra !== undefined || (step !== undefined && !/^\d+$/.test(step)) || Number(step) === 0) return spec.name;
    if (range === "*") continue;
    const [from, to, more] = range.split("-");
    if (more !== undefined) return spec.name;
    for (const bound of to === undefined ? [from] : [from, to]) {
      const value = fieldValue(bound, spec.names, spec.base);
      if (Number.isNaN(value) || value < spec.min || value > spec.max) return spec.name;
    }
  }
  return null;
}

/** Reads a crontab: the jobs, and the first error as `line: bad <field>` text. */
export function parseCrontab(text: string): { jobs: CronJob[]; error: string | null } {
  const jobs: CronJob[] = [];
  let error: string | null = null;
  text.split("\n").forEach((raw, row) => {
    const line = raw.trim();
    if (!line || line.startsWith("#") || /^[A-Za-z_][A-Za-z0-9_]*\s*=/.test(line)) return;
    const words = line.split(/\s+/);
    const special = SPECIALS[words[0]];
    if (words[0].startsWith("@") || special) {
      if (!special && words[0] !== "@reboot") error ??= `${row + 1}: bad special`;
      else if (words.length < 2) error ??= `${row + 1}: bad command`;
      else jobs.push({ fields: special ? special.split(" ") : ["@reboot"], command: words.slice(1).join(" "), special: words[0] });
      return;
    }
    if (words.length < 6) {
      const missing = words.length < 5 ? FIELDS[words.length].name : "command";
      error ??= `${row + 1}: bad ${missing}`;
      return;
    }
    const fields = words.slice(0, 5);
    for (let i = 0; i < 5; i += 1) {
      const problem = fieldProblem(fields[i], i);
      if (problem) {
        error ??= `${row + 1}: bad ${problem}`;
        return;
      }
    }
    jobs.push({ fields, command: line.split(/\s+/).slice(5).join(" ") });
  });
  return { jobs, error };
}

/** The jobs in a user's crontab (empty when the user has none). */
export function crontabJobs(state: MachineState, user: string): CronJob[] {
  const node = state.nodes[crontabPath(user)];
  return node?.type === "file" ? parseCrontab(node.content).jobs : [];
}

function ensureSpool(state: MachineState) {
  const now = CLOCK.toISOString();
  for (const path of ["/var/spool/cron", SPOOL]) {
    state.nodes[path] ??= { type: "dir", owner: "root", group: path === SPOOL ? "crontab" : "root", mode: path === SPOOL ? 0o1730 : 0o755, mtime: now };
  }
}

function storeCrontab(state: MachineState, user: string, text: string) {
  ensureSpool(state);
  state.nodes[crontabPath(user)] = { type: "file", owner: user, group: "crontab", mode: 0o600, mtime: CLOCK.toISOString(), content: text };
}

const HEADER = `# Edit this file to introduce tasks to be run by cron.
#
# Each task to run has to be defined through a single line
# indicating with different fields when the task will be run
# and what command to run for the task
#
# To define the time you can provide concrete values for
# minute (m), hour (h), day of month (dom), month (mon),
# and day of week (dow) or use '*' in these fields (for 'any').
#
# Notice that tasks will be started based on the cron's system
# daemon's notion of time and timezones.
#
# Output of the crontab jobs (including errors) is sent through
# email to the user the crontab file belongs to (unless redirected).
#
# For example, you can run a backup of all your user accounts
# at 5 a.m every week with:
# 0 5 * * 1 tar -zcf /var/backups/home.tgz /home/
#
# For more information see the manual pages of crontab(5) and cron(8)
#
# m h  dom mon dow   command
`;

/** Installs a crontab opened with `crontab -e` once the editor has been closed. Returns what crontab prints. */
export function settleCrontab(state: MachineState): string {
  const pending = state.schedule?.edit;
  if (!state.schedule || !pending || state.editor) return "";
  delete state.schedule.edit;
  const file = state.nodes[pending.tmp];
  const dir = parentOf(pending.tmp);
  const text = file?.type === "file" ? file.content : null;
  delete state.nodes[pending.tmp];
  delete state.nodes[dir];
  if (text === null) return "";
  const original = state.nodes[crontabPath(pending.user)];
  if (original?.type === "file" ? original.content === text : text === HEADER) return "crontab: no changes made to crontab\n";
  const { error } = parseCrontab(text);
  if (error) return `"${pending.tmp}":${error}\nerrors in crontab file, can't install.\n`;
  storeCrontab(state, pending.user, text);
  return "crontab: installing new crontab\n";
}

export function runCrontab(state: MachineState, args: string[]): Result {
  const { flags, values, operands } = parse(args, "u");
  for (const flag of flags) if (!["l", "e", "r", "i"].includes(flag)) return fail(`crontab: invalid option -- '${flag}'\nusage:\tcrontab [-u user] file\n\tcrontab [-u user] [-e | -l | -r]\n\t\t(default operation is replace, per 1003.2)\n\t-e\t(edit user's crontab)\n\t-l\t(list user's crontab)\n\t-r\t(delete user's crontab)\n\t-i\t(prompt before deleting user's crontab)\n`, 1);
  let user = state.user;
  if (values.u !== undefined) {
    if (state.user !== "root") return fail(`must be privileged to use -u\n`, 1);
    if (!readDb(state).passwd.some((account) => account.name === values.u)) return fail(`crontab: user \`${values.u}' unknown\n`, 1);
    user = values.u;
  }
  const modes = ["l", "e", "r"].filter((flag) => flags.has(flag));
  if (modes.length > 1) return fail("crontab: only one of -e, -l and -r may be given\n", 1);
  const node = state.nodes[crontabPath(user)];
  const current = node?.type === "file" ? node.content : null;
  if (flags.has("l")) return current === null ? fail(`no crontab for ${user}\n`, 1) : ok(current);
  if (flags.has("r")) {
    if (current === null) return fail(`no crontab for ${user}\n`, 1);
    delete state.nodes[crontabPath(user)];
    return ok();
  }
  if (flags.has("e")) {
    const tmp = `/tmp/crontab.${Math.abs(hash(`${user}${state.history.length}`)).toString(36).slice(0, 6).padEnd(6, "x")}`;
    state.nodes[tmp] = { type: "dir", owner: state.user, group: state.user, mode: 0o700, mtime: CLOCK.toISOString() };
    const text = current ?? HEADER;
    state.nodes[`${tmp}/crontab`] = { type: "file", owner: state.user, group: state.user, mode: 0o600, mtime: CLOCK.toISOString(), content: text };
    state.schedule = { ...(state.schedule ?? { at: [], nextAt: 1 }), edit: { user, tmp: `${tmp}/crontab` } };
    return ok(current === null ? `no crontab for ${user} - using an empty one\n` : "");
  }
  // crontab FILE replaces the crontab; with no file it would read standard input.
  if (!operands.length) return fail("crontab: reading the crontab from the keyboard is not supported in this simulator; give a file name\n", 1);
  const source = lookup(state, resolve(state, operands[0]));
  if (!source || source.node.type !== "file") return fail(`crontab: ${operands[0]}: No such file or directory\n`, 1);
  if (!permits(state, source.node, 4)) return fail(`crontab: ${operands[0]}: Permission denied\n`, 1);
  const { error } = parseCrontab(source.node.content);
  if (error) return fail(`"${operands[0]}":${error}\nerrors in crontab file, can't install.\n`, 1);
  storeCrontab(state, user, source.node.content);
  return ok();
}

function hash(text: string) {
  let value = 7;
  for (const ch of text) value = (value * 31 + ch.charCodeAt(0)) | 0;
  return value;
}

// ---- at ---------------------------------------------------------------------------------------

const two = (n: number) => String(n).padStart(2, "0");
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function atStamp(when: Date) {
  return `${WEEKDAYS[when.getUTCDay()]} ${MONTH_NAMES[when.getUTCMonth()]} ${two(when.getUTCDate())} ${two(when.getUTCHours())}:${two(when.getUTCMinutes())}:00 ${when.getUTCFullYear()}`;
}

/** Reads `23:30`, `now + 2 hours`, `09:00 tomorrow` and `14:00 2026-12-20`. */
function atTime(words: string[]): Date | null {
  const text = words.join(" ").toLowerCase().trim();
  const relative = /^now\s*\+\s*(\d+)\s*(minute|hour|day|week)s?$/.exec(text);
  if (relative) {
    const unit = { minute: 60_000, hour: 3_600_000, day: 86_400_000, week: 604_800_000 }[relative[2] as "minute"];
    return new Date(Math.floor(CLOCK.getTime() / 60_000) * 60_000 + Number(relative[1]) * unit);
  }
  if (text === "now") return new Date(CLOCK.getTime());
  const clock = /^(\d{1,2}):(\d{2})\s*(am|pm)?(?:\s+(tomorrow|today|\d{4}-\d{2}-\d{2}))?$/.exec(text);
  if (!clock) return null;
  let hour = Number(clock[1]);
  if (clock[3] === "pm" && hour < 12) hour += 12;
  if (clock[3] === "am" && hour === 12) hour = 0;
  const minute = Number(clock[2]);
  if (hour > 23 || minute > 59) return null;
  const day = new Date(Date.UTC(CLOCK.getUTCFullYear(), CLOCK.getUTCMonth(), CLOCK.getUTCDate(), hour, minute));
  if (clock[4] === "tomorrow") day.setUTCDate(day.getUTCDate() + 1);
  else if (clock[4] && /^\d/.test(clock[4])) {
    const [y, m, d] = clock[4].split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d, hour, minute));
  } else if (day.getTime() <= CLOCK.getTime() && clock[4] !== "today") day.setUTCDate(day.getUTCDate() + 1);
  return day;
}

export function runAt(state: MachineState, args: string[], stdin: string | null): Result {
  const queue = state.schedule?.at ?? [];
  const { flags, values, operands } = parse(args, "fqt");
  if (flags.has("c")) {
    const id = Number(operands[0]);
    const job = queue.find((item) => item.id === id && (state.user === "root" || item.user === state.user));
    if (!job) return fail(`Cannot find jobid ${operands[0] ?? ""}\n`.replace(" \n", "\n"), 1);
    const home = readDb(state).passwd.find((account) => account.name === job.user);
    return ok(`#!/bin/sh\n# atrun uid=${home?.uid ?? 1000} gid=${home?.gid ?? 1000}\n# mail ${job.user} 0\numask 22\ncd ${job.cwd} || {\n\t echo 'Execution directory inaccessible' >&2\n\t exit 1\n}\n${job.command}\n`);
  }
  for (const flag of flags) if (!["f", "q", "t", "m", "v"].includes(flag)) return fail(`at: invalid option -- '${flag}'\nUsage: at [-V] [-q x] [-f file] [-mMlbv] timespec ...\n       at [-V] [-q x] [-f file] [-mMlbv] -t time\n       at -c job ...\n       atq [-V] [-q x]\n       atrm [-V] job ...\n       batch\n`, 1);
  if (!operands.length) return fail("Garbled time\n", 1);
  const when = atTime(operands);
  if (!when) return fail("Garbled time\n", 1);
  let command = stdin;
  if (values.f !== undefined) {
    const file = lookup(state, resolve(state, values.f));
    if (!file || file.node.type !== "file") return fail(`${values.f}: No such file or directory\nCannot open input file\n`.replace(/^/, ""), 1);
    command = file.node.content;
  }
  if (command === null) return fail("at: reading the command from the keyboard is not supported in this simulator; pipe it in, for example: echo 'command' | at 23:30\n", 1);
  const body = command.replace(/\n+$/, "");
  if (!body.trim()) return fail("at: no commands given\n", 1);
  const id = state.schedule?.nextAt ?? 1;
  state.schedule = { ...(state.schedule ?? { at: [], nextAt: 1 }), at: [...queue, { id, user: state.user, when: when.toISOString(), command: body, cwd: state.cwd }], nextAt: id + 1 };
  // Real at prints both lines on the terminal, the warning first; both are returned together to keep that order.
  return { out: "", err: `warning: commands will be executed using /bin/sh\njob ${id} at ${atStamp(when)}\n`, code: 0 };
}

export function runAtq(state: MachineState, args: string[]): Result {
  if (args.length) return fail(`atq: invalid option -- '${args[0].replace(/^-/, "")}'\nUsage: atq [-V] [-q x]\n`, 1);
  const queue = (state.schedule?.at ?? []).filter((job) => state.user === "root" || job.user === state.user);
  return ok(queue.map((job) => `${job.id}\t${atStamp(new Date(job.when))} a ${job.user}`).join("\n") + (queue.length ? "\n" : ""));
}

export function runAtrm(state: MachineState, args: string[]): Result {
  if (!args.length) return fail("Usage: atrm [-V] job ...\n", 1);
  let err = "";
  for (const arg of args) {
    const queue = state.schedule?.at ?? [];
    const job = queue.find((item) => String(item.id) === arg && (state.user === "root" || item.user === state.user));
    if (!job) err += `Cannot find jobid ${arg}\n`;
    else state.schedule!.at = queue.filter((item) => item !== job);
  }
  return { out: "", err, code: err ? 1 : 0 };
}

// ---- df ---------------------------------------------------------------------------------------

type Mount = { device: string; kb: number; used: number; mount: string; /** Blocks only root may use (ext4 keeps 5 percent). */ reserved?: number };
const MOUNTS: Mount[] = [
  { device: "tmpfs", kb: 405_216, used: 1_204, mount: "/run" },
  { device: "/dev/sda2", kb: 41_152_812, used: 14_620_776, mount: "/" },
  { device: "tmpfs", kb: 2_026_064, used: 0, mount: "/dev/shm" },
  { device: "/dev/sda1", kb: 1_098_632, used: 6_248, mount: "/boot/efi" },
];

function human(kb: number) {
  if (kb === 0) return "0";
  const units = ["K", "M", "G", "T"];
  let value = kb;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 || unit === 0 ? Math.ceil(value) : (Math.ceil(value * 10) / 10).toFixed(1)}${units[unit]}`;
}

export function runDf(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  for (const flag of flags) if (!["h", "k", "T", "human-readable"].includes(flag)) return fail(`df: invalid option -- '${flag}'\nTry 'df --help' for more information.\n`, 1);
  const humanReadable = flags.has("h") || flags.has("human-readable");
  const full = rootOverride(state);
  const mounts: Mount[] = [...(full ? MOUNTS.map((m) => (m.mount === "/" ? full : m)) : MOUNTS), ...partitionMounts(state), ...lvmMounts(state), ...bootMounts(state)];
  let rows = mounts;
  let err = "";
  if (operands.length) {
    rows = [];
    for (const operand of operands) {
      const path = resolve(state, operand);
      if (!lookup(state, path)) {
        err += `df: ${operand}: No such file or directory\n`;
        continue;
      }
      const best = [...mounts].filter((m) => path === m.mount || path.startsWith(m.mount === "/" ? "/" : `${m.mount}/`)).sort((a, b) => b.mount.length - a.mount.length)[0];
      if (best && !rows.includes(best)) rows.push(best);
    }
  }
  const cell = (n: number) => (humanReadable ? human(n) : String(n));
  const header = humanReadable ? ["Filesystem", "Size", "Used", "Avail", "Use%", "Mounted on"] : ["Filesystem", "1K-blocks", "Used", "Available", "Use%", "Mounted on"];
  const table = rows.map((m) => [m.device, cell(m.kb), cell(m.used), cell(m.kb - m.used - (m.reserved ?? 0)), `${Math.ceil((m.used / (m.kb - (m.reserved ?? 0))) * 100)}%`, m.mount]);
  if (!table.length) return { out: "", err, code: err ? 1 : 0 };
  const all = [header, ...table];
  const minimum = [14, 5, 5, 5, 4, 0];
  const width = (col: number) => Math.max(minimum[col], ...all.map((row) => row[col].length));
  const lines = all.map((row) => `${row[0].padEnd(width(0))} ${row[1].padStart(width(1))} ${row[2].padStart(width(2))} ${row[3].padStart(width(3))} ${row[4].padStart(width(4))} ${row[5]}`);
  return { out: lines.join("\n") + "\n", err, code: err ? 1 : 0 };
}
