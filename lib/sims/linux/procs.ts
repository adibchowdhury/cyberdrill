import { BOOT, CLOCK } from "./fs";
import type { Ctx, Result } from "./commands";
import type { Job, MachineState, Proc } from "./types";

/**
 * Processes and job control: the process table and the commands that read or change it
 * (ps, top, pgrep, pkill, killall, kill, nice, renice, sleep, nohup, ionice, jobs, fg, bg, disown).
 * The table is plain data in the machine state, so it saves and reloads like everything else.
 */

const ok = (out = ""): Result => ({ out, err: "", code: 0 });
const fail = (err: string, code = 1): Result => ({ out: "", err, code });

export const PROC_COMMANDS = ["ps", "top", "pgrep", "pkill", "killall", "kill", "nice", "renice", "sleep", "nohup", "ionice", "jobs", "fg", "bg", "disown"];

/** PID of the learner's login shell, which `$$` expands to. */
export const SHELL_PID = 2201;
const TOTAL_MEM_KIB = 2014308;
const CORES = 2;

// ---- the starting process table --------------------------------------------------------------

function proc(pid: number, ppid: number, user: string, cmd: string, rest: Partial<Proc> = {}): Proc {
  return { pid, ppid, user, nice: 0, state: "S", flags: "", cpu: 0, rss: 4096, vsz: 12000, tty: "?", start: "Dec13", secs: 0, cmd, ...rest };
}

function defaults(): Proc[] {
  const hup = ["HUP"];
  return [
    proc(1, 0, "root", "/sbin/init", { flags: "s", rss: 13184, vsz: 22532, secs: 2 }),
    proc(2, 0, "root", "[kthreadd]", { vsz: 0, rss: 0 }),
    proc(3, 2, "root", "[rcu_gp]", { state: "I", nice: -20, vsz: 0, rss: 0 }),
    proc(4, 2, "root", "[rcu_par_gp]", { state: "I", nice: -20, vsz: 0, rss: 0 }),
    proc(16, 2, "root", "[ksoftirqd/0]", { vsz: 0, rss: 0, secs: 4 }),
    proc(61, 2, "root", "[kswapd0]", { vsz: 0, rss: 0 }),
    proc(312, 1, "root", "/usr/lib/systemd/systemd-journald", { flags: "s", rss: 14336, vsz: 52208, secs: 3 }),
    proc(340, 1, "root", "/usr/lib/systemd/systemd-udevd", { flags: "s", rss: 6912, vsz: 30144, secs: 1 }),
    proc(612, 1, "root", "/usr/sbin/cron -f -P", { flags: "s", rss: 2944, vsz: 8688, ignores: hup }),
    proc(618, 1, "root", "/usr/lib/systemd/systemd-logind", { flags: "s", rss: 7424, vsz: 16100, secs: 1 }),
    proc(640, 1, "syslog", "/usr/sbin/rsyslogd -n -iNONE", { flags: "sl", rss: 5376, vsz: 222404, secs: 2, ignores: hup }),
    proc(702, 1, "root", "sshd: /usr/sbin/sshd -D [listener] 0 of 10-100 startups", { flags: "s", rss: 6144, vsz: 15440, ignores: hup }),
    proc(905, 1, "root", "nginx: master process /usr/sbin/nginx -g daemon on; master_process on;", { flags: "s", rss: 5632, vsz: 55388, secs: 1, ignores: hup }),
    proc(906, 905, "www-data", "nginx: worker process", { rss: 6400, vsz: 56120 }),
    proc(907, 905, "www-data", "nginx: worker process", { rss: 6272, vsz: 56120 }),
    proc(2144, 702, "root", "sshd: student [priv]", { flags: "s", rss: 8832, vsz: 17540, start: "08:02" }),
    proc(2160, 1, "student", "/usr/lib/systemd/systemd --user", { flags: "s", rss: 10752, vsz: 20600, start: "08:02", secs: 1 }),
    proc(2161, 2160, "student", "(sd-pam)", { rss: 3456, vsz: 21448, start: "08:02" }),
    proc(2200, 2144, "student", "sshd: student@pts/0", { rss: 5504, vsz: 17540, start: "08:02" }),
    proc(SHELL_PID, 2200, "student", "-bash", { flags: "s+", rss: 5760, vsz: 9660, tty: "pts/0", start: "08:02", secs: 0, ignores: ["INT", "TERM", "QUIT", "TSTP", "TTIN", "TTOU"] }),
  ];
}

export function procsOf(state: MachineState): Proc[] {
  if (!state.procs) {
    state.procs = defaults();
    state.nextPid = 3400;
  }
  return state.procs;
}

/** Adds a process to the table with the next free PID. */
export function spawn(state: MachineState, init: Partial<Proc> & { cmd: string }): Proc {
  const table = procsOf(state);
  const pid = state.nextPid ?? 3400;
  state.nextPid = pid + 1;
  const made = proc(pid, SHELL_PID, state.user, init.cmd, { start: "08:30", tty: "pts/0", ...init });
  table.push(made);
  return made;
}

// ---- helpers -----------------------------------------------------------------------------------

const pad = (text: string, width: number) => text.padStart(width);
const padEnd = (text: string, width: number) => text.padEnd(width);

/** The short name pgrep, killall and `ps -o comm` use. */
function commOf(p: Proc) {
  const cmd = p.cmd;
  if (cmd.startsWith("[")) return cmd.slice(1, cmd.indexOf("]"));
  if (cmd.startsWith("(")) return cmd.slice(0, 15);
  if (/^(nginx|sshd): /.test(cmd)) return cmd.slice(0, cmd.indexOf(":"));
  const first = cmd.replace(/^-/, "").split(" ")[0];
  if (first === "/sbin/init") return "systemd";
  return first.slice(first.lastIndexOf("/") + 1).slice(0, 15);
}

function statOf(p: Proc) {
  return `${p.state}${p.nice < 0 ? "<" : p.nice > 0 ? "N" : ""}${p.flags}`;
}

function clock(secs: number, short: boolean) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  const two = (n: number) => String(n).padStart(2, "0");
  return short ? `${h * 60 + m}:${two(s)}` : `${two(h)}:${two(m)}:${two(s)}`;
}

const uidOf = (user: string) => ({ root: 0, daemon: 1, "www-data": 33, syslog: 107, sshd: 109, student: 1000 })[user] ?? 1001;

/** Turns a list of user names or numbers into names. Returns null when one does not exist. */
function userNames(state: MachineState, list: string[]): string[] | null {
  const known = new Set(procsOf(state).map((p) => p.user).concat(["root", "student", "www-data", "daemon", "syslog", "sshd"]));
  const names: string[] = [];
  for (const item of list) {
    if (/^\d+$/.test(item)) {
      const found = [...known].find((name) => uidOf(name) === Number(item));
      if (!found) return null;
      names.push(found);
    } else if (known.has(item)) names.push(item);
    else return null;
  }
  return names;
}

function loadTerms(state: MachineState) {
  const busy = procsOf(state).reduce((sum, p) => sum + (p.state === "R" || p.state === "S" ? p.cpu : 0), 0) / 100;
  return [0.08 + busy * 0.95, 0.03 + busy * 0.7, 0.01 + busy * 0.4].map((n) => n.toFixed(2)).join(", ");
}

/** The "load average" part of uptime and top. It rises with the CPU use of the processes. */
export const loadAverage = (state: MachineState) => `load average: ${loadTerms(state)}`;

/** A snapshot of every process, as ps and top see them. */
function snapshot(state: MachineState): Proc[] {
  return procsOf(state).map((p) => ({ ...p }));
}

/** The temporary process for the command being run (ps lists itself, as the real one does). */
function selfProc(state: MachineState, cmd: string): Proc {
  const pid = state.nextPid ?? 3400;
  state.nextPid = pid + 1;
  return proc(pid, SHELL_PID, state.user, cmd, { state: "R", flags: "+", tty: "pts/0", start: "08:30", cpu: 0 });
}

// ---- signals ----------------------------------------------------------------------------------

const SIGNALS = ["HUP", "INT", "QUIT", "ILL", "TRAP", "ABRT", "BUS", "FPE", "KILL", "USR1", "SEGV", "USR2", "PIPE", "ALRM", "TERM", "STKFLT", "CHLD", "CONT", "STOP", "TSTP", "TTIN", "TTOU", "URG", "XCPU", "XFSZ", "VTALRM", "PROF", "WINCH", "IO", "PWR", "SYS"];
const IGNORED_BY_DEFAULT = ["CHLD", "URG", "WINCH"];
const STOPPING = ["STOP", "TSTP", "TTIN", "TTOU"];
const JOB_WORDS: Record<string, string> = { HUP: "Hangup", QUIT: "Quit", KILL: "Killed", TERM: "Terminated", USR1: "User defined signal 1", USR2: "User defined signal 2", ALRM: "Alarm clock", PIPE: "Broken pipe", SEGV: "Segmentation fault", ABRT: "Aborted" };

/** Accepts 15, TERM or SIGTERM. Returns the name without SIG, "0" for the test signal, or null. */
function signalName(spec: string): string | null {
  if (/^\d+$/.test(spec)) {
    const n = Number(spec);
    if (n === 0) return "0";
    return SIGNALS[n - 1] ?? null;
  }
  const name = spec.toUpperCase().replace(/^SIG/, "");
  return SIGNALS.includes(name) ? name : null;
}

const signalNumber = (name: string) => (name === "0" ? 0 : SIGNALS.indexOf(name) + 1);

function reap(state: MachineState, dead: Proc, status: string) {
  const table = procsOf(state);
  state.procs = table.filter((p) => p !== dead && !(p.ppid === dead.pid && p.state === "Z"));
  for (const child of state.procs) if (child.ppid === dead.pid) child.ppid = 1;
  for (const job of state.jobs ?? []) {
    if (job.pid === dead.pid && job.status !== "Done") {
      job.status = status;
      job.notify = true;
    }
  }
}

/** Delivers one signal the way the kernel does: it may end, stop or resume the process, or do nothing. */
function deliver(state: MachineState, target: Proc, sig: string) {
  (state.signals ??= []).push({ pid: target.pid, sig });
  if (sig === "0") return;
  if (target.state === "Z" || target.cmd.startsWith("[") || target.pid === 1) return;
  const job = (state.jobs ?? []).find((j) => j.pid === target.pid);
  if (sig === "CONT") {
    if (target.state === "T") {
      target.state = "S";
      target.cpu = target.cpuWhenRunning ?? 0;
      if (job) job.status = "Running";
      const queued = target.pending ?? [];
      target.pending = [];
      for (const later of queued) deliver(state, target, later);
    }
    return;
  }
  if (sig !== "KILL" && sig !== "STOP" && (target.ignores ?? []).includes(sig)) return;
  if (STOPPING.includes(sig)) {
    if (target.state !== "T") {
      target.cpuWhenRunning = target.cpu;
      target.cpu = 0;
      target.state = "T";
      if (job) {
        job.status = "Stopped";
        job.notify = true;
      }
    }
    return;
  }
  if (IGNORED_BY_DEFAULT.includes(sig)) return;
  if (target.state === "T" && sig !== "KILL") {
    (target.pending ??= []).push(sig);
    return;
  }
  reap(state, target, JOB_WORDS[sig] ?? "Terminated");
}

const mayTouch = (state: MachineState, target: Proc) => state.user === "root" || target.user === state.user;

// ---- jobs -------------------------------------------------------------------------------------

function jobText(job: Job, withAmp: boolean) {
  return job.line + (withAmp && job.status === "Running" ? " &" : "");
}

function jobLine(job: Job, mark: string, withPid: boolean) {
  return `[${job.id}]${mark}  ${withPid ? `${job.pid} ` : ""}${job.status.padEnd(24)}${jobText(job, true)}`;
}

function marks(jobs: Job[]) {
  const last = jobs[jobs.length - 1];
  const before = jobs[jobs.length - 2];
  return (job: Job) => (job === last ? "+" : job === before ? "-" : " ");
}

/** Jobs that finished or stopped since the last prompt, as bash reports them before the next prompt. */
export function jobNotices(state: MachineState): string {
  const jobs = state.jobs ?? [];
  if (!jobs.some((j) => j.notify)) return "";
  const mark = marks(jobs);
  let text = "";
  for (const job of jobs) if (job.notify) text += jobLine(job, mark(job), false) + "\n";
  state.jobs = jobs.filter((j) => !(j.notify && j.status !== "Running" && j.status !== "Stopped"));
  for (const job of state.jobs) job.notify = false;
  return text;
}

function findJob(state: MachineState, spec: string | undefined, cmd: string): { job?: Job; error?: string } {
  const jobs = state.jobs ?? [];
  const text = spec ?? "%+";
  const label = spec ?? "current";
  const body = text.replace(/^%/, "");
  let job: Job | undefined;
  if (body === "" || body === "+" || body === "%") job = jobs[jobs.length - 1];
  else if (body === "-") job = jobs[jobs.length - 2];
  else if (/^\d+$/.test(body)) job = jobs.find((j) => j.id === Number(body));
  else job = jobs.find((j) => j.line.startsWith(body.replace(/^\?/, "")));
  return job ? { job } : { error: `bash: ${cmd}: ${label}: no such job\n` };
}

function startBackground(state: MachineState, name: string, args: string[], runForeground: (name: string, args: string[]) => Result): Result {
  const unwrapped = unwrap(name, args);
  const tail = unwrapped.args;
  if (unwrapped.name !== "sleep" || sleepSeconds(tail).error) {
    // Anything but a long wait finishes at once: run it and report it done at the next prompt.
    const result = runForeground(name, args);
    if (result.code === 127) return result;
    const jobs = (state.jobs ??= []);
    const id = Math.max(0, ...jobs.map((j) => j.id)) + 1;
    const pid = state.nextPid ?? 3400;
    state.nextPid = pid + 1;
    state.lastBackground = pid;
    jobs.push({ id, pid, line: [name, ...args].join(" "), status: "Done", notify: true });
    return { out: result.out, err: `[${id}] ${pid}\n${result.err}`, code: 0 };
  }
  const jobs = (state.jobs ??= []);
  const id = Math.max(0, ...jobs.map((j) => j.id)) + 1;
  const made = spawn(state, { cmd: ["sleep", ...tail].join(" "), nice: unwrapped.nice, ignores: unwrapped.nohup ? ["HUP"] : undefined });
  state.lastBackground = made.pid;
  jobs.push({ id, pid: made.pid, line: [name, ...args].join(" "), status: "Running", notify: false });
  let err = `[${id}] ${made.pid}\n`;
  if (unwrapped.nohup) err += unwrapped.piped ? "nohup: ignoring input\n" : "nohup: ignoring input and appending output to 'nohup.out'\n";
  return { out: "", err, code: 0 };
}

export { startBackground };

/** Looks through nice, nohup and ionice at the command they start. */
function unwrap(name: string, args: string[]): { name: string; args: string[]; nice: number; nohup: boolean; piped: boolean } {
  let nice = 0;
  let nohup = false;
  let current = name;
  let rest = args;
  for (let guard = 0; guard < 6; guard += 1) {
    if (current === "nohup" && rest.length) {
      nohup = true;
      [current, ...rest] = rest;
    } else if (current === "nice") {
      const parsed = niceArgs(rest);
      if (!parsed.command.length) break;
      nice += parsed.adjust;
      [current, ...rest] = parsed.command;
    } else if (current === "ionice") {
      const parsed = ionicePieces(rest);
      if (!parsed.length) break;
      [current, ...rest] = parsed;
    } else break;
  }
  return { name: current, args: rest, nice: Math.max(-20, Math.min(19, nice)), nohup, piped: false };
}

// ---- sleep, nice, nohup, ionice ---------------------------------------------------------------

function sleepSeconds(args: string[]): { seconds: number; error?: string } {
  if (!args.length) return { seconds: 0, error: "sleep: missing operand\nTry 'sleep --help' for more information.\n" };
  let total = 0;
  for (const arg of args) {
    const m = /^(\d+(?:\.\d+)?|\.\d+)([smhd]?)$/.exec(arg);
    if (!m) return { seconds: 0, error: `sleep: invalid time interval ‘${arg}’\nTry 'sleep --help' for more information.\n` };
    total += Number(m[1]) * ({ "": 1, s: 1, m: 60, h: 3600, d: 86400 } as Record<string, number>)[m[2]];
  }
  return { seconds: total };
}

function niceArgs(args: string[]): { adjust: number; command: string[]; error?: string } {
  let adjust = 10;
  let at = 0;
  while (at < args.length) {
    const arg = args[at];
    if (arg === "-n" || arg === "--adjustment") {
      if (at + 1 >= args.length) return { adjust, command: [], error: `nice: option requires an argument -- 'n'\nTry 'nice --help' for more information.\n` };
      if (!/^[+-]?\d+$/.test(args[at + 1])) return { adjust, command: [], error: `nice: invalid adjustment ‘${args[at + 1]}’\nTry 'nice --help' for more information.\n` };
      adjust = Number(args[at + 1]);
      at += 2;
    } else if (/^-n[+-]?\d+$/.test(arg)) {
      adjust = Number(arg.slice(2));
      at += 1;
    } else if (/^--adjustment=[+-]?\d+$/.test(arg)) {
      adjust = Number(arg.split("=")[1]);
      at += 1;
    } else if (/^-[+-]?\d+$/.test(arg) || /^--\d+$/.test(arg)) {
      adjust = Number(arg.replace(/^-/, ""));
      if (arg.startsWith("--")) adjust = -Number(arg.slice(2));
      at += 1;
    } else break;
  }
  return { adjust, command: args.slice(at) };
}

function ionicePieces(args: string[]): string[] {
  let at = 0;
  while (at < args.length && args[at].startsWith("-")) at += /^-[cn]$/.test(args[at]) ? 2 : 1;
  return args.slice(at);
}

function runNice(ctx: Ctx, args: string[]): Result {
  const { state } = ctx;
  const parsed = niceArgs(args);
  if (parsed.error) return fail(parsed.error, 125);
  if (!parsed.command.length) {
    if (args.length) return fail("nice: a command must be given with an adjustment\nTry 'nice --help' for more information.\n", 125);
    return ok("0\n");
  }
  let warning = "";
  if (parsed.adjust < 0 && state.user !== "root") warning = "nice: cannot set niceness: Permission denied\n";
  const result = ctx.runChild(state, parsed.command.map(quote).join(" "));
  return { ...result, err: warning + result.err };
}

const quote = (word: string) => (/^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replace(/'/g, "'\\''")}'`);

// ---- kill, pkill, killall ---------------------------------------------------------------------

function listSignals(args: string[]): Result {
  if (args.length) {
    let out = "";
    let code = 0;
    let err = "";
    for (const arg of args) {
      if (/^\d+$/.test(arg)) {
        const name = signalName(String(Number(arg) % 128));
        if (name && name !== "0") out += `${name}\n`;
        else {
          err += `bash: kill: ${arg}: invalid signal specification\n`;
          code = 1;
        }
      } else {
        const name = signalName(arg);
        if (name && name !== "0") out += `${signalNumber(name)}\n`;
        else {
          err += `bash: kill: ${arg}: invalid signal specification\n`;
          code = 1;
        }
      }
    }
    return { out, err, code };
  }
  const rows: string[] = [];
  for (let i = 0; i < SIGNALS.length; i += 5) {
    rows.push(SIGNALS.slice(i, i + 5).map((name, j) => `${String(i + j + 1).padStart(2)}) SIG${name}`).join("\t"));
  }
  return ok(rows.join("\n") + "\n");
}

const KILL_USAGE = "kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]\n";

function runKill(state: MachineState, args: string[]): Result {
  let sig = "TERM";
  let at = 0;
  if (args[0] === "-l" || args[0] === "-L") return listSignals(args.slice(1));
  while (at < args.length) {
    const arg = args[at];
    if (arg === "--") {
      at += 1;
      break;
    }
    if (arg === "-s" || arg === "-n") {
      if (at + 1 >= args.length) return fail(`bash: kill: ${arg}: option requires an argument\n${KILL_USAGE}`, 2);
      const name = signalName(args[at + 1]);
      if (!name) return fail(`bash: kill: ${args[at + 1]}: invalid signal specification\n`, 1);
      sig = name;
      at += 2;
    } else if (/^-[A-Za-z0-9]+$/.test(arg) && arg.length > 1) {
      const name = signalName(arg.slice(1));
      if (!name) return fail(`bash: kill: ${arg.slice(1)}: invalid signal specification\n`, 1);
      sig = name;
      at += 1;
    } else break;
  }
  const targets = args.slice(at);
  if (!targets.length) return fail(KILL_USAGE, 2);
  let err = "";
  let code = 0;
  for (const text of targets) {
    let target: Proc | undefined;
    let viaJob = false;
    if (text.startsWith("%")) {
      const found = findJob(state, text, "kill");
      if (found.error) {
        err += found.error.replace("bash: kill: ", "bash: kill: ");
        code = 1;
        continue;
      }
      target = procsOf(state).find((p) => p.pid === found.job!.pid);
      viaJob = true;
    } else if (/^-?\d+$/.test(text)) {
      const pid = Number(text);
      if (pid <= 0) {
        err += `bash: kill: process groups are not supported in this simulator\n`;
        code = 1;
        continue;
      }
      target = procsOf(state).find((p) => p.pid === pid);
      if (!target) {
        err += `bash: kill: (${text}) - No such process\n`;
        code = 1;
        continue;
      }
    } else {
      err += `bash: kill: ${text}: arguments must be process or job IDs\n`;
      code = 1;
      continue;
    }
    if (!target) {
      // A job whose process has already gone.
      continue;
    }
    if (!mayTouch(state, target)) {
      err += `bash: kill: (${target.pid}) - Operation not permitted\n`;
      code = 1;
      continue;
    }
    const wasStopped = target.state === "T";
    deliver(state, target, sig);
    // bash wakes a stopped job so that the hang-up or terminate request can be acted on.
    if (viaJob && wasStopped && (sig === "TERM" || sig === "HUP") && procsOf(state).includes(target)) deliver(state, target, "CONT");
  }
  return { out: "", err, code };
}

function matchProcs(state: MachineState, flags: Set<string>, values: Record<string, string>, patterns: string[], command: string): { found: Proc[] } | { error: Result } {
  const full = flags.has("f");
  const exact = flags.has("x");
  const insensitive = flags.has("i");
  let users: string[] | null = null;
  if (values.u) {
    users = userNames(state, values.u.split(","));
    if (!users) return { error: fail(`${command}: invalid user name: ${values.u}\n`, 2) };
  }
  const pattern = patterns[0];
  let regex: RegExp | null = null;
  if (pattern !== undefined) {
    try {
      regex = new RegExp(exact ? `^(?:${pattern})$` : pattern, insensitive ? "i" : "");
    } catch {
      return { error: fail(`${command}: regex error\n`, 2) };
    }
  }
  if (!regex && !users) return { error: fail(`${command}: no matching criteria specified\nTry \`${command} --help' for more information.\n`, 2) };
  const found = procsOf(state).filter((p) => {
    if (p.cmd.startsWith("[")) return false;
    if (users && !users.includes(p.user)) return false;
    if (!regex) return true;
    return regex.test(full ? p.cmd : commOf(p));
  });
  return { found };
}

function runPgrep(state: MachineState, kill: boolean, args: string[]): Result {
  const command = kill ? "pkill" : "pgrep";
  const flags = new Set<string>();
  const values: Record<string, string> = {};
  const operands: string[] = [];
  let sig = "TERM";
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--") {
      operands.push(...args.slice(i + 1));
      break;
    }
    if (kill && /^-[0-9]+$|^-(?:SIG)?[A-Z][A-Z0-9]+$/.test(arg) && signalName(arg.slice(1))) {
      sig = signalName(arg.slice(1))!;
    } else if (kill && arg === "--signal") {
      const name = signalName(args[++i] ?? "");
      if (!name) return fail(`${command}: Unknown signal: ${args[i] ?? ""}\n`, 2);
      sig = name;
    } else if (arg.startsWith("--")) {
      const key = arg.slice(2).split("=")[0];
      const alias: Record<string, string> = { "list-full": "a", "list-name": "l", count: "c", oldest: "o", newest: "n", exact: "x", full: "f", "ignore-case": "i" };
      if (!alias[key]) return fail(`${command}: unrecognized option '${arg}'\n`, 2);
      flags.add(alias[key]);
    } else if (arg.startsWith("-") && arg.length > 1) {
      for (let j = 1; j < arg.length; j += 1) {
        const letter = arg[j];
        if (letter === "u") {
          values.u = arg.slice(j + 1) || args[++i] || "";
          break;
        }
        if (!"alfxcoin".includes(letter)) return fail(`${command}: invalid option -- '${letter}'\nUsage:\n ${command} [options] <pattern>\n`, 2);
        flags.add(letter);
      }
    } else operands.push(arg);
  }
  const matched = matchProcs(state, flags, values, operands, command);
  if ("error" in matched) return matched.error;
  let found = matched.found.filter((p) => p.pid !== SHELL_PID || operands[0] !== undefined);
  found = found.filter((p) => !(p.pid === SHELL_PID && commOf(p) !== "bash"));
  if (flags.has("o") && found.length) found = [found.reduce((a, b) => (a.pid < b.pid ? a : b))];
  if (flags.has("n") && found.length) found = [found.reduce((a, b) => (a.pid > b.pid ? a : b))];
  if (!found.length) return { out: "", err: "", code: 1 };
  if (kill) {
    let err = "";
    let code = 0;
    for (const target of found) {
      if (!mayTouch(state, target)) {
        err += `pkill: killing pid ${target.pid} failed: Operation not permitted\n`;
        code = 1;
      } else deliver(state, target, sig);
    }
    return { out: "", err, code };
  }
  if (flags.has("c")) return ok(`${found.length}\n`);
  const out = found
    .map((p) => (flags.has("a") ? `${p.pid} ${p.cmd}` : flags.has("l") ? `${p.pid} ${commOf(p)}` : `${p.pid}`))
    .join("\n");
  return ok(`${out}\n`);
}

function runKillall(state: MachineState, args: string[]): Result {
  let sig = "TERM";
  const names: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-s" || arg === "--signal") {
      const name = signalName(args[++i] ?? "");
      if (!name) return fail(`killall: Unknown signal: ${args[i] ?? ""}\n`, 1);
      sig = name;
    } else if (/^-[A-Za-z0-9]+$/.test(arg) && signalName(arg.slice(1))) sig = signalName(arg.slice(1))!;
    else if (arg.startsWith("-")) return fail(`killall: invalid option -- '${arg.replace(/^-+/, "")}'\n`, 1);
    else names.push(arg);
  }
  if (!names.length) return fail("Usage: killall [OPTION]... [--] NAME...\n", 1);
  let err = "";
  let code = 0;
  for (const name of names) {
    const found = procsOf(state).filter((p) => commOf(p) === name && !p.cmd.startsWith("["));
    if (!found.length) {
      err += `${name}: no process found\n`;
      code = 1;
      continue;
    }
    for (const target of found) {
      if (!mayTouch(state, target)) {
        err += `${name}(${target.pid}): Operation not permitted\n`;
        code = 1;
      } else deliver(state, target, sig);
    }
  }
  return { out: "", err, code };
}

// ---- renice -----------------------------------------------------------------------------------

function runRenice(state: MachineState, args: string[]): Result {
  const usage = "Usage:\n renice [-n] <priority> [-p|--pid] <pid>...\n renice [-n] <priority>  -g|--pgrp <pgid>...\n renice [-n] <priority>  -u|--user <user>...\n\nAlter the priority of running processes.\n";
  let priority: number | null = null;
  let mode: "p" | "u" | "g" = "p";
  const ids: { text: string; mode: "p" | "u" | "g" }[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-n" || arg === "--priority") {
      const value = args[++i];
      if (value === undefined || !/^[+-]?\d+$/.test(value)) return fail(`renice: invalid priority '${value ?? ""}'\n`, 1);
      priority = Number(value);
    } else if (arg === "-p" || arg === "--pid") mode = "p";
    else if (arg === "-u" || arg === "--user") mode = "u";
    else if (arg === "-g" || arg === "--pgrp") mode = "g";
    else if (arg.startsWith("-") && !/^-\d+$/.test(arg)) return fail(`renice: invalid option -- '${arg.replace(/^-+/, "")}'\n${usage}`, 1);
    else if (priority === null && /^[+-]?\d+$/.test(arg)) priority = Number(arg);
    else ids.push({ text: arg, mode });
  }
  if (priority === null || !ids.length) return fail(usage, 1);
  const wanted = Math.max(-20, Math.min(19, priority));
  let out = "";
  let err = "";
  let code = 0;
  for (const id of ids) {
    if (id.mode === "g") {
      err += "renice: process groups are not supported in this simulator\n";
      code = 1;
      continue;
    }
    if (id.mode === "u") {
      const users = userNames(state, [id.text]);
      if (!users) {
        err += `renice: failed to get user ${id.text} info: No such file or directory\n`;
        code = 1;
        continue;
      }
      const owned = procsOf(state).filter((p) => p.user === users[0]);
      const oldest = Math.min(...owned.map((p) => p.nice), 0);
      const denied = owned.some((p) => !mayTouch(state, p)) || (wanted < oldest && state.user !== "root");
      if (denied) {
        err += `renice: failed to set priority for ${uidOf(users[0])} (user ID): ${owned.some((p) => !mayTouch(state, p)) ? "Operation not permitted" : "Permission denied"}\n`;
        code = 1;
        continue;
      }
      for (const p of owned) p.nice = wanted;
      out += `${uidOf(users[0])} (user ID) old priority ${oldest}, new priority ${wanted}\n`;
      continue;
    }
    if (!/^\d+$/.test(id.text)) {
      err += `renice: failed to get priority for ${id.text} (process ID): No such process\n`;
      code = 1;
      continue;
    }
    const target = procsOf(state).find((p) => p.pid === Number(id.text));
    if (!target) {
      err += `renice: failed to get priority for ${id.text} (process ID): No such process\n`;
      code = 1;
      continue;
    }
    if (!mayTouch(state, target)) {
      err += `renice: failed to set priority for ${target.pid} (process ID): Operation not permitted\n`;
      code = 1;
      continue;
    }
    if (wanted < target.nice && state.user !== "root") {
      err += `renice: failed to set priority for ${target.pid} (process ID): Permission denied\n`;
      code = 1;
      continue;
    }
    out += `${target.pid} (process ID) old priority ${target.nice}, new priority ${wanted}\n`;
    target.nice = wanted;
  }
  return { out, err, code };
}

// ---- ps ---------------------------------------------------------------------------------------

type Col = { head: string; width: number; left?: boolean; get: (p: Proc, all: Proc[]) => string };

const COLUMNS: Record<string, Col> = {
  pid: { head: "PID", width: 7, get: (p) => String(p.pid) },
  ppid: { head: "PPID", width: 7, get: (p) => String(p.ppid) },
  user: { head: "USER", width: 8, left: true, get: (p) => p.user },
  uid: { head: "UID", width: 5, get: (p) => String(uidOf(p.user)) },
  "%cpu": { head: "%CPU", width: 4, get: (p) => p.cpu.toFixed(1) },
  "%mem": { head: "%MEM", width: 4, get: (p) => ((p.rss / TOTAL_MEM_KIB) * 100).toFixed(1) },
  stat: { head: "STAT", width: 4, left: true, get: statOf },
  wchan: { head: "WCHAN", width: 20, left: true, get: (p) => p.wchan ?? "-" },
  s: { head: "S", width: 1, left: true, get: (p) => p.state },
  cmd: { head: "CMD", width: 0, left: true, get: (p) => p.cmd },
  comm: { head: "COMMAND", width: 0, left: true, get: commOf },
  ni: { head: "NI", width: 3, get: (p) => String(p.nice) },
  pri: { head: "PRI", width: 3, get: (p) => String(19 - p.nice) },
  time: { head: "TIME", width: 8, get: (p) => clock(p.secs, false) },
  tty: { head: "TTY", width: 8, left: true, get: (p) => p.tty },
  vsz: { head: "VSZ", width: 6, get: (p) => String(p.vsz) },
  rss: { head: "RSS", width: 5, get: (p) => String(p.rss) },
  start: { head: "STARTED", width: 8, get: (p) => p.start },
  c: { head: "C", width: 2, get: (p) => String(Math.round(p.cpu)) },
  etime: { head: "ELAPSED", width: 11, get: (p) => (p.start.includes(":") ? "      01:12" : "  3-04:12:00") },
};
const ALIAS: Record<string, string> = { pcpu: "%cpu", pmem: "%mem", args: "cmd", command: "cmd", comm: "comm", ucmd: "comm", ucomm: "comm", nice: "ni", state: "s", tt: "tty", stime: "start", start_time: "start", sz: "vsz", euser: "user", uname: "user", "%c": "c", cputime: "time" };

type PsSpec = {
  selectAll: boolean;
  bsd: { a: boolean; x: boolean };
  pids: number[] | null;
  users: string[] | null;
  names: string[] | null;
  cols: { key: string; head: string }[] | null;
  preset: "" | "aux" | "ef" | "l" | "F" | "u";
  sort: { key: string; desc: boolean }[];
  forest: boolean;
  noHeader: boolean;
};

/** What a ps command line asks for. Also used by project checks to tell what a learner looked at. */
export function parsePs(state: MachineState, args: string[]): PsSpec | Result {
  const spec: PsSpec = { selectAll: false, bsd: { a: false, x: false }, pids: null, users: null, names: null, cols: null, preset: "", sort: [], forest: false, noHeader: false };
  const addCols = (text: string): Result | null => {
    spec.cols ??= [];
    for (const raw of text.split(/[,\s]+/).filter(Boolean)) {
      const [rawName, ...headParts] = raw.split("=");
      const name = rawName.replace(/:\d+$/, "");
      const key = ALIAS[name.toLowerCase()] ?? name.toLowerCase();
      const col = COLUMNS[key];
      if (!col || (name.toLowerCase() === "command" && false)) {
        return fail(`error: unknown user-defined format specifier "${name}"\n\nUsage:\n ps [options]\n\n Try 'ps --help <simple|list|output|threads|misc|all>'\n  or 'ps --help <s|l|o|t|m|a>'\n for additional help text.\n\nFor more details see ps(1).\n`, 1);
      }
      const head = raw.includes("=") ? headParts.join("=") : col.head;
      spec.cols.push({ key, head });
    }
    return null;
  };
  const number = (text: string) => text.split(",").map(Number);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const [key, value] = arg.slice(2).split("=");
      if (key === "forest") spec.forest = true;
      else if (key === "no-headers" || key === "no-heading") spec.noHeader = true;
      else if (key === "headers") spec.noHeader = false;
      else if (key === "sort") {
        const text = value ?? args[++i] ?? "";
        for (const part of text.split(",").filter(Boolean)) {
          const desc = part.startsWith("-");
          const name = part.replace(/^[-+]/, "").toLowerCase();
          spec.sort.push({ key: ALIAS[name] ?? name, desc });
        }
      } else if (key === "pid") spec.pids = number(value ?? args[++i] ?? "");
      else if (key === "user") spec.users = (value ?? args[++i] ?? "").split(",");
      else if (key === "width" || key === "cols" || key === "columns") continue;
      else return fail(`ps: unrecognized option '${arg}'\n`, 1);
      continue;
    }
    const unix = arg.startsWith("-");
    const body = unix ? arg.slice(1) : arg;
    if (!body) continue;
    // The first word without a dash is the BSD style (ps aux). Later ones are lists for the option before.
    if (!unix && i > 0 && !/^[a-zA-Z]+$/.test(body)) continue;
    for (let j = 0; j < body.length; j += 1) {
      const letter = body[j];
      const rest = () => body.slice(j + 1) || args[++i] || "";
      if (letter === "o" || letter === "O") {
        const bad = addCols(rest());
        if (bad) return bad;
        break;
      }
      if (letter === "p") {
        const text = rest();
        if (!/^[\d,]+$/.test(text)) return fail("error: process ID list syntax error\n\nUsage:\n ps [options]\n\n Try 'ps --help <simple|list|output|threads|misc|all>'\n  or 'ps --help <s|l|o|t|m|a>'\n for additional help text.\n\nFor more details see ps(1).\n", 1);
        spec.pids = [...(spec.pids ?? []), ...number(text)];
        break;
      }
      if (letter === "u" && unix) {
        const names = userNames(state, rest().split(","));
        if (!names) return fail(`error: user name does not exist\n\nUsage:\n ps [options]\n\n Try 'ps --help <simple|list|output|threads|misc|all>'\n  or 'ps --help <s|l|o|t|m|a>'\n for additional help text.\n\nFor more details see ps(1).\n`, 1);
        spec.users = [...(spec.users ?? []), ...names];
        break;
      }
      if (letter === "C") {
        spec.names = rest().split(",");
        break;
      }
      if (unix) {
        if (letter === "e" || letter === "A") spec.selectAll = true;
        else if (letter === "f") spec.preset = spec.preset || "ef";
        else if (letter === "F") spec.preset = "F";
        else if (letter === "l") spec.preset = "l";
        else if (letter === "H") spec.forest = true;
        else if (letter === "a") spec.bsd.a = true;
        else if (letter === "w" || letter === "y" || letter === "c") continue;
        else return fail(`ps: invalid option -- '${letter}'\n\nUsage:\n ps [options]\n\n Try 'ps --help <simple|list|output|threads|misc|all>'\n  or 'ps --help <s|l|o|t|m|a>'\n for additional help text.\n\nFor more details see ps(1).\n`, 1);
      } else if (letter === "a") spec.bsd.a = true;
      else if (letter === "x") spec.bsd.x = true;
      else if (letter === "u") spec.preset = "aux";
      else if (letter === "e") spec.selectAll = true;
      else if (letter === "f") spec.forest = true;
      else if (letter === "l") spec.preset = "l";
      else if (letter === "w" || letter === "r") continue;
      else return fail(`ps: invalid option -- '${letter}'\n\nUsage:\n ps [options]\n\n Try 'ps --help <simple|list|output|threads|misc|all>'\n  or 'ps --help <s|l|o|t|m|a>'\n for additional help text.\n\nFor more details see ps(1).\n`, 1);
    }
  }
  return spec;
}

/** The ps column names a command line would print, for checks. */
export function psColumns(state: MachineState, args: string[]): string[] {
  const spec = parsePs(state, args);
  if ("code" in spec) return [];
  return presetKeys(spec).map((c) => c.key);
}

/** What one ps command line shows: its column names and which processes it lists. */
export function psView(state: MachineState, args: string[]): { cols: string[]; covers: (p: { pid: number; user: string }) => boolean } | null {
  const spec = parsePs(state, args);
  if ("code" in spec) return null;
  const everything = spec.selectAll || (spec.bsd.a && spec.bsd.x);
  return {
    cols: presetKeys(spec).map((c) => c.key),
    covers: (p) => everything || (spec.pids?.includes(p.pid) ?? false) || (spec.users?.includes(p.user) ?? false),
  };
}

function presetKeys(spec: PsSpec): { key: string; head: string }[] {
  const mk = (...keys: string[]) => keys.map((key) => ({ key, head: COLUMNS[key].head }));
  if (spec.cols) return spec.cols;
  if (spec.preset === "aux") return [...mk("user", "pid", "%cpu", "%mem", "vsz", "rss", "tty", "stat"), { key: "start", head: "START" }, ...mk("time"), { key: "cmd", head: "COMMAND" }];
  if (spec.preset === "ef") return [{ key: "user", head: "UID" }, ...mk("pid", "ppid", "c"), { key: "start", head: "STIME" }, ...mk("tty", "time", "cmd")];
  if (spec.preset === "F") return [{ key: "user", head: "UID" }, ...mk("pid", "ppid", "c"), { key: "start", head: "STIME" }, ...mk("tty", "time", "cmd")];
  if (spec.preset === "l") return [...mk("s", "uid", "pid", "ppid", "c", "pri", "ni"), ...mk("tty", "time", "comm")];
  return [...mk("pid", "tty", "time"), { key: "comm", head: "CMD" }];
}

function runPs(state: MachineState, args: string[], line: string): Result {
  const parsed = parsePs(state, args);
  if ("code" in parsed) return parsed;
  const spec = parsed;
  const self = selfProc(state, ["ps", ...args].join(" "));
  const all = [...snapshot(state), self];
  let list: Proc[];
  const restricted = spec.pids || spec.users || spec.names;
  if (spec.selectAll || (spec.bsd.a && spec.bsd.x)) list = all;
  else if (restricted) list = all.filter((p) => (spec.pids?.includes(p.pid) ?? false) || (spec.users?.includes(p.user) ?? false) || (spec.names?.includes(commOf(p)) ?? false));
  else if (spec.bsd.a) list = all.filter((p) => p.tty !== "?");
  else if (spec.bsd.x) list = all.filter((p) => p.user === state.user);
  else list = all.filter((p) => p.user === state.user && p.tty === "pts/0");
  if (spec.pids && !list.length) return { out: spec.noHeader ? "" : headerOnly(state, spec), err: "", code: 1 };
  const key = (p: Proc, name: string): number | string => {
    switch (name) {
      case "%cpu": return p.cpu;
      case "%mem": case "rss": return p.rss;
      case "vsz": return p.vsz;
      case "pid": return p.pid;
      case "ppid": return p.ppid;
      case "ni": return p.nice;
      case "time": return p.secs;
      case "user": return p.user;
      case "comm": return commOf(p);
      case "cmd": return p.cmd;
      default: return p.pid;
    }
  };
  if (spec.sort.length) {
    list = [...list].sort((a, b) => {
      for (const { key: name, desc } of spec.sort) {
        const x = key(a, name);
        const y = key(b, name);
        if (x === y) continue;
        return (x < y ? -1 : 1) * (desc ? -1 : 1);
      }
      return a.pid - b.pid;
    });
  } else list = [...list].sort((a, b) => a.pid - b.pid);
  const cols = presetKeys(spec);
  let prefix: Record<number, string> = {};
  if (spec.forest) {
    const order: Proc[] = [];
    prefix = {};
    const visit = (p: Proc, depth: number) => {
      order.push(p);
      prefix[p.pid] = depth === 0 ? "" : `${" ".repeat(1 + 4 * (depth - 1))}\\_ `;
      for (const child of list.filter((c) => c.ppid === p.pid)) visit(child, depth + 1);
    };
    for (const p of list) if (!list.some((q) => q.pid === p.ppid)) visit(p, 0);
    list = order;
  }
  const short = spec.preset === "aux";
  const cell = (p: Proc, col: { key: string; head: string }) => {
    if (col.key === "time" && short) return clock(p.secs, true);
    return COLUMNS[col.key].get(p, all);
  };
  const widthOf = (col: { key: string; head: string }) => {
    const base = COLUMNS[col.key];
    if (short && col.key === "time") return 6;
    if (short && col.key === "start") return 5;
    if (!spec.cols && spec.preset === "ef" && col.key === "start") return 5;
    if (!spec.cols && spec.preset === "ef" && col.key === "tty") return 8;
    return base.width;
  };
  const lines: string[] = [];
  const render = (values: string[]) =>
    values
      .map((value, index) => {
        const col = cols[index];
        const width = widthOf(col);
        const last = index === cols.length - 1;
        if (!width || (last && COLUMNS[col.key].left)) return value;
        return COLUMNS[col.key].left ? padEnd(value, width) : pad(value, width);
      })
      .join(" ");
  if (!spec.noHeader && !(spec.cols && cols.every((c) => c.head === ""))) lines.push(render(cols.map((c) => c.head)));
  for (const p of list) lines.push(render(cols.map((c, index) => (index === cols.length - 1 && spec.forest ? (prefix[p.pid] ?? "") : "") + cell(p, c))));
  void line;
  return ok(lines.map((l) => l.replace(/\s+$/, "")).join("\n") + "\n");
}

function headerOnly(state: MachineState, spec: PsSpec) {
  const cols = presetKeys(spec);
  return cols.map((c) => c.head).join(" ") + "\n";
}

// ---- top --------------------------------------------------------------------------------------

function runTop(state: MachineState, args: string[]): Result {
  let users: string[] | null = null;
  let pids: number[] | null = null;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-p") pids = (args[++i] ?? "").split(",").map(Number);
    else if (arg === "-u" || arg === "-U") {
      users = userNames(state, [args[++i] ?? ""]);
      if (!users) return fail(`top: unknown user ${args[i] ?? ""}\n`, 1);
    } else if (arg === "-n" || arg === "-d" || arg === "-o" || arg === "-w") i += 1;
    else if (/^-[bcH1iSsn\d]*$/.test(arg) || /^-[bn]\d+$/.test(arg)) continue;
    else if (arg.startsWith("-")) return fail(`top: unknown option '${arg.replace(/^-/, "")}'\nUsage:\n  top -hv | -bcEeHiOSs1 -d secs -n max -u|U user -p pid(s) -o field -w [cols]\n`, 1);
  }
  const all = snapshot(state);
  const running = all.filter((p) => p.state === "R" || (p.cpu >= 1 && p.state === "S")).length;
  const stopped = all.filter((p) => p.state === "T").length;
  const zombie = all.filter((p) => p.state === "Z").length;
  const tasks = all.length;
  const sleeping = tasks - running - stopped - zombie;
  const busy = Math.min(100, all.reduce((sum, p) => sum + p.cpu, 0) / CORES);
  const us = busy * 0.93;
  const sy = busy * 0.07;
  const niceShare = all.filter((p) => p.nice > 0).reduce((sum, p) => sum + p.cpu, 0) / CORES;
  const userShare = Math.max(0, us - niceShare);
  const idle = Math.max(0, 100 - us - sy);
  const f = (n: number) => n.toFixed(1).padStart(5);
  const used = all.reduce((sum, p) => sum + p.rss, 0) / 1024 + 280;
  const total = TOTAL_MEM_KIB / 1024;
  const cache = 864.6;
  const free = Math.max(0, total - used - cache);
  const m = (n: number) => n.toFixed(1).padStart(8);
  const uptimeText = `${Math.floor((CLOCK.getTime() - BOOT.getTime()) / 86_400_000)} days,  4:12`;
  let selected = all;
  if (pids) selected = selected.filter((p) => pids!.includes(p.pid));
  if (users) selected = selected.filter((p) => users!.includes(p.user));
  selected = [...selected].sort((a, b) => b.cpu - a.cpu || a.pid - b.pid);
  const rows = selected.map((p) => {
    const user = p.user.length > 8 ? `${p.user.slice(0, 7)}+` : p.user;
    const virt = p.vsz;
    const shr = Math.round(p.rss / 3);
    const time = `${Math.floor(p.secs / 60)}:${(p.secs % 60).toFixed(2).padStart(5, "0")}`;
    const pr = p.nice === -20 ? "0" : String(20 + p.nice);
    return `${pad(String(p.pid), 7)} ${padEnd(user, 8)} ${pad(pr, 3)} ${pad(String(p.nice), 3)} ${pad(String(virt), 7)} ${pad(String(p.rss), 6)} ${pad(String(shr), 6)} ${p.state} ${pad(p.cpu.toFixed(1), 5)} ${pad(((p.rss / TOTAL_MEM_KIB) * 100).toFixed(1), 5)} ${pad(time, 9)} ${commOf(p)}`;
  });
  const out = [
    `top - 08:30:00 up ${uptimeText},  1 user,  ${loadAverage(state)}`,
    `Tasks:${pad(String(tasks), 4)} total,${pad(String(running), 4)} running,${pad(String(sleeping), 4)} sleeping,${pad(String(stopped), 4)} stopped,${pad(String(zombie), 4)} zombie`,
    `%Cpu(s):${f(userShare)} us,${f(sy)} sy,${f(niceShare)} ni,${f(idle)} id,  0.0 wa,  0.0 hi,  0.0 si,  0.0 st `,
    `MiB Mem :${m(total)} total,${m(free)} free,${m(used)} used,${m(cache)} buff/cache`,
    `MiB Swap:${m(0)} total,${m(0)} free,${m(0)} used.${m(total - used)} avail Mem `,
    "",
    "    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND",
    ...rows,
  ];
  return ok(out.join("\n") + "\n");
}

// ---- entry point ------------------------------------------------------------------------------

export function runProcCommand(ctx: Ctx, name: string, args: string[]): Result {
  const { state } = ctx;
  procsOf(state);
  switch (name) {
    case "ps":
      return runPs(state, args, "");
    case "top":
      return runTop(state, args);
    case "pgrep":
      return runPgrep(state, false, args);
    case "pkill":
      return runPgrep(state, true, args);
    case "killall":
      return runKillall(state, args);
    case "kill":
      return runKill(state, args);
    case "renice":
      return runRenice(state, args);
    case "nice":
      return runNice(ctx, args);
    case "sleep": {
      const { error } = sleepSeconds(args);
      return error ? fail(error, 1) : ok();
    }
    case "nohup": {
      if (!args.length) return fail("nohup: missing operand\nTry 'nohup --help' for more information.\n", 125);
      const note = ctx.piped ? "nohup: ignoring input\n" : "nohup: ignoring input and appending output to 'nohup.out'\n";
      const result = ctx.runChild(state, args.map(quote).join(" "));
      return { ...result, err: note + result.err };
    }
    case "ionice": {
      const command = ionicePieces(args);
      if (!command.length) return fail("ionice: this simulator only runs a command with ionice, for example: ionice -c 3 command\n", 1);
      return ctx.runChild(state, command.map(quote).join(" "));
    }
    case "jobs": {
      const jobs = state.jobs ?? [];
      const withPid = args.includes("-l");
      const mark = marks(jobs);
      let out = "";
      if (args.includes("-p")) out = jobs.map((j) => `${j.pid}\n`).join("");
      else out = jobs.map((job) => jobLine(job, mark(job), withPid) + "\n").join("");
      state.jobs = jobs.filter((j) => j.status === "Running" || j.status === "Stopped");
      for (const job of state.jobs) job.notify = false;
      return ok(out);
    }
    case "fg":
    case "bg": {
      const found = findJob(state, args[0], name);
      if (found.error) return fail(found.error, 1);
      const job = found.job!;
      const target = procsOf(state).find((p) => p.pid === job.pid);
      if (name === "bg") {
        if (target && target.state === "T") deliver(state, target, "CONT");
        job.status = "Running";
        job.notify = false;
        return ok(`[${job.id}]${marks(state.jobs ?? [])(job)} ${job.line} &\n`);
      }
      // A foreground job holds the terminal until it ends. Here it runs to the end at once.
      if (target) {
        if (target.state === "T") deliver(state, target, "CONT");
        state.procs = procsOf(state).filter((p) => p !== target);
      }
      state.jobs = (state.jobs ?? []).filter((j) => j !== job);
      return ok(`${job.line}\n`);
    }
    case "disown": {
      const found = findJob(state, args.find((a) => !a.startsWith("-")), "disown");
      if (found.error) return fail(found.error, 1);
      const job = found.job!;
      const target = procsOf(state).find((p) => p.pid === job.pid);
      if (target && args.includes("-h")) target.ignores = [...new Set([...(target.ignores ?? []), "HUP"])];
      state.jobs = (state.jobs ?? []).filter((j) => j !== job);
      return ok();
    }
    default:
      return fail(`${name}: command not found\n`, 127);
  }
}
