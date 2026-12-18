/**
 * Privilege commands the Linux "sudo and privilege management" module teaches: sudo (with the sudoers policy),
 * su, visudo, and the small slice of systemctl and journalctl the delegation project needs.
 */
import { groupsOf, readDb } from "./accounts";
import { fail, findProgram, ok, parse } from "./commands";
import type { Ctx, Result } from "./commands";
import { CLOCK, lookup, resolve } from "./fs";
import { AUTH_LOG, SUDOERS, checkText, decide, listing, logAuth, logSudo, parseSudoers, rulesFor } from "./sudoers";
import type { MachineState, ServiceState } from "./types";

const SUDO_USAGE = "usage: sudo -h | -K | -k | -V\nusage: sudo -v [-ABkNnS] [-g group] [-h host] [-p prompt] [-u user]\nusage: sudo -l [-ABkNnS] [-g group] [-h host] [-p prompt] [-U user] [-u user] [command [arg ...]]\nusage: sudo [-ABbEHnPS] [-C num] [-D directory] [-g group] [-h host] [-p prompt] [-R directory] [-T timeout] [-u user] [VAR=value] [-i | -s] [<command>]\nusage: sudo -e [-ABkNnS] [-C num] [-D directory] [-g group] [-h host] [-p prompt] [-R directory] [-T timeout] [-u user] file ...\n";

const quote = (word: string) => (/^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replace(/'/g, "'\\''")}'`);

/** Starts a new shell as `user`, remembering where `exit` returns to. `login` also changes directory and environment. */
export function enterShell(state: MachineState, user: string, login: boolean) {
  const db = readDb(state);
  const account = db.passwd.find((u) => u.name === user);
  if (!account) return;
  const here = { user: state.user, cwd: state.cwd, home: state.vars.HOME?.value ?? `/home/${state.user}` };
  (state.shells ??= []).push(here);
  state.user = user;
  state.vars.HOME = { value: account.home, exported: true };
  state.vars.USER = { value: user, exported: true };
  state.vars.LOGNAME = { value: user, exported: true };
  state.vars.SHELL = { value: account.shell, exported: true };
  if (login) {
    state.cwd = account.home;
    state.vars.PWD = { value: account.home, exported: true };
  }
}

/** Returns to the shell that started the current one. False when this is the login shell. */
export function leaveShell(state: MachineState) {
  const back = state.shells?.pop();
  if (!back) return false;
  state.user = back.user;
  state.cwd = back.cwd;
  state.vars.HOME = { value: back.home, exported: true };
  state.vars.USER = { value: back.user, exported: true };
  state.vars.LOGNAME = { value: back.user, exported: true };
  state.vars.PWD = { value: back.cwd, exported: true };
  return true;
}

function fullPath(state: MachineState, cmd: string) {
  if (cmd.includes("/")) return resolve(state, cmd);
  if (["echo", "pwd", "true", "false"].includes(cmd)) return `/usr/bin/${cmd}`;
  return findProgram(state, cmd);
}

/** sudo [-l [-U USER] [COMMAND]] [-u USER] [-i | -s] [COMMAND [ARG ...]]: checks the sudoers policy, logs the attempt, runs the command. */
export function runSudo(ctx: Ctx, args: string[]): Result {
  const { state } = ctx;
  const caller = state.user;
  let target = "root";
  let listMode = false;
  let listUser = "";
  let login = false;
  let shell = false;
  let reset = false;
  const words = [...args];
  while (words.length && words[0].startsWith("-") && words[0] !== "--") {
    const flag = words.shift() as string;
    if (flag === "-u" || flag === "--user") {
      const value = words.shift();
      if (value === undefined) return fail(`sudo: option requires an argument -- 'u'\n${SUDO_USAGE}`, 1);
      target = value;
    } else if (flag.startsWith("--user=")) target = flag.slice("--user=".length);
    else if (flag === "-U" || flag === "--other-user") {
      const value = words.shift();
      if (value === undefined) return fail(`sudo: option requires an argument -- 'U'\n${SUDO_USAGE}`, 1);
      listUser = value;
    } else if (flag === "-l" || flag === "--list") listMode = true;
    else if (flag === "-i" || flag === "--login") login = true;
    else if (flag === "-s" || flag === "--shell") shell = true;
    else if (flag === "-k" || flag === "-K" || flag === "--reset-timestamp" || flag === "--remove-timestamp") reset = true;
    else if (["-n", "-S", "-E", "-H", "-b", "-A", "-B", "-P"].includes(flag)) continue;
    else return fail(`sudo: unsupported option '${flag}' in this simulator\n`, 1);
  }
  if (words[0] === "--") words.shift();
  if (reset && !words.length && !listMode) return ok();
  if (!words.length && !listMode && !login && !shell) return fail(SUDO_USAGE, 1);
  const parsed = parseSudoers(state);
  const db = readDb(state);
  const account = db.passwd.find((u) => u.name === target);
  if (!account) return fail(`sudo: unknown user ${target}\nsudo: error initializing audit plugin sudoers_audit\n`, 1);

  if (listMode) {
    const who = listUser || caller;
    if (listUser && listUser !== caller && !decide(state, parsed, caller, "root", "/usr/bin/sudo").allowed) {
      logSudo(state, caller, "command not allowed", "root", `list ${listUser}`);
      return fail(`Sorry, user ${caller} is not allowed to execute 'list' as ${listUser} on ${state.hostname}.\n`, 1);
    }
    if (!db.passwd.some((u) => u.name === who)) return fail(`sudo: unknown user ${who}\n`, 1);
    if (!words.length) return ok(listing(state, who));
    const path = fullPath(state, words[0]);
    if (!path) return fail(`sudo: ${words[0]}: command not found\n`, 1);
    const line = [path, ...words.slice(1)].join(" ");
    return decide(state, parsed, who, target, line).allowed ? ok(`${line}\n`) : fail(`Sorry, user ${who} is not allowed to execute '${line}' as ${target} on ${state.hostname}.\n`, 1);
  }

  const shellPath = shell || login ? state.vars.SHELL?.value ?? "/bin/bash" : "";
  let commandWords = words;
  if (login || shell) commandWords = words.length ? [shellPath, "-c", ...words] : [shellPath];
  const path = login || shell ? "/usr/bin/bash" : fullPath(state, commandWords[0]);
  if (!path) {
    if (!rulesFor(state, parsed, caller).length && caller !== "root") {
      logSudo(state, caller, "user NOT in sudoers", target, commandWords.join(" "));
      return fail(`${caller} is not in the sudoers file.\n`, 1);
    }
    return fail(`sudo: ${commandWords[0]}: command not found\n`, 1);
  }
  const line = login || shell ? (words.length ? `/bin/bash -c ${words.join(" ")}` : "/bin/bash") : [path, ...commandWords.slice(1)].join(" ");
  const policyLine = login || shell ? "/usr/bin/bash" : line;
  if (!rulesFor(state, parsed, caller).length) {
    logSudo(state, caller, "user NOT in sudoers", target, line);
    return fail(`${caller} is not in the sudoers file.\n`, 1);
  }
  if (!decide(state, parsed, caller, target, policyLine).allowed) {
    logSudo(state, caller, "command not allowed", target, line);
    return fail(`Sorry, user ${caller} is not allowed to execute '${line}' as ${target} on ${state.hostname}.\n`, 1);
  }
  logSudo(state, caller, "", target, line);
  logAuth(state, "sudo", `pam_unix(sudo:session): session opened for user ${target}(uid=${account.uid}) by ${caller}(uid=${db.passwd.find((u) => u.name === caller)?.uid ?? 0})`);
  const closed = () => logAuth(state, "sudo", `pam_unix(sudo:session): session closed for user ${target}`);

  if (login || shell) {
    if (words.length) {
      // sudo -i COMMAND runs one command through a login shell and returns.
      const before = state.user;
      state.user = target;
      try {
        return ctx.runChild(state, words.join(" "));
      } finally {
        state.user = before;
        closed();
      }
    }
    enterShell(state, target, login);
    if (shell && !login) state.cwd = state.shells?.[state.shells.length - 1]?.cwd ?? state.cwd;
    return ok();
  }

  const before = state.user;
  const home = state.vars.HOME;
  const depth = state.shells?.length ?? 0;
  const cwd = state.cwd;
  const umask = state.umask;
  state.user = target;
  state.vars.HOME = { value: account.home, exported: home?.exported ?? true };
  // sudoers sets umask 0022 by default and keeps the stricter of that and the caller's umask.
  state.umask = (umask ?? 0o022) | 0o022;
  try {
    return ctx.runChild(state, [commandWords[0], ...commandWords.slice(1)].map(quote).join(" "));
  } finally {
    if ((state.shells?.length ?? 0) > depth && state.shells) {
      // The command opened a shell (for example `sudo su - dana`): exit returns to the caller, not to root.
      state.shells[depth] = { user: before, cwd, home: home?.value ?? `/home/${before}` };
    } else {
      state.user = before;
      if (home) state.vars.HOME = home;
    }
    if (umask === undefined) delete state.umask;
    else state.umask = umask;
    // An editor started through sudo keeps writing as the target user.
    if (state.editor && !state.editor.asUser) state.editor.asUser = target;
    closed();
  }
}

/** su [-|-l|--login] [USER]: only root can switch without a password in this simulator. */
export function runSu(ctx: Ctx, args: string[]): Result {
  const { state } = ctx;
  let login = false;
  let target = "root";
  for (const arg of args) {
    if (arg === "-" || arg === "-l" || arg === "--login") login = true;
    else if (arg.startsWith("-")) return fail(`su: invalid option -- '${arg.replace(/^-+/, "")}'\nTry 'su --help' for more information.\n`, 1);
    else target = arg;
  }
  const account = readDb(state).passwd.find((u) => u.name === target);
  if (!account) return fail(`su: user ${target} does not exist or the user entry does not contain all the required fields\n`, 1);
  if (state.user !== "root") {
    logAuth(state, "su", `pam_unix(su:auth): authentication failure; logname=${state.user} uid=${readDb(state).passwd.find((u) => u.name === state.user)?.uid ?? 0} euid=0 tty=/dev/pts/0 ruser=${state.user} rhost=  user=${target}`);
    return { out: "", err: "su: Authentication failure\n", code: 1 };
  }
  if (/\/(nologin|false)$/.test(account.shell)) return fail("This account is currently not available.\n", 1);
  logAuth(state, "su", `(to ${target}) root on pts/0`);
  enterShell(state, target, login);
  return ok();
}

/** visudo [-c] [-f FILE]: opens nano on the sudoers file, which is checked before it is written. */
export function runVisudo(ctx: Ctx, args: string[], open: (state: MachineState, name: string, args: string[]) => Result): Result {
  const { state } = ctx;
  const { flags, values, operands } = parse(args, "f");
  for (const flag of flags) {
    if (!"cqsVfh".includes(flag)) return fail(`visudo: invalid option -- '${flag}'\nTry 'visudo --help' for more information.\n`, 1);
  }
  if (operands.length) return fail(`visudo: unexpected argument '${operands[0]}'\nusage: visudo [-chqsV] [[-f] sudoers ]\n`, 1);
  const file = values.f ? resolve(state, values.f) : SUDOERS;
  if (state.user !== "root") return fail(`visudo: ${file}: Permission denied\n`, 1);
  if (flags.has("c")) {
    const files = values.f ? [file] : parseSudoers(state).files;
    let out = "";
    let err = "";
    let code = 0;
    for (const path of files) {
      const found = lookup(state, path);
      const text = found?.node.type === "file" ? found.node.content : null;
      if (text === null) {
        err += `visudo: unable to open ${path}: No such file or directory\n`;
        code = 1;
        continue;
      }
      const problems = checkText(text, path);
      if (problems.length) {
        err += `visudo: parse error in ${path} near line ${problems[0].line}\n`;
        if (problems[0].message !== "syntax error") err += `visudo: ${problems[0].message}\n`;
        code = 1;
        continue;
      }
      if (found && found.node.type === "file" && (found.node.mode & 0o777) !== 0o440) {
        err += `visudo: ${path}: bad permissions, should be mode 0440\n`;
        code = 1;
        continue;
      }
      out += `${path}: parsed OK\n`;
    }
    return { out, err, code };
  }
  const found = lookup(state, file);
  if (found?.node.type === "dir") return fail(`visudo: ${file}: Is a directory\n`, 1);
  const result = open(state, "nano", [file]);
  if (state.editor) {
    state.editor.visudo = true;
    state.editor.asUser = "root";
  }
  return result;
}

/** What visudo says about text being saved, or null when it is acceptable. */
export function visudoProblem(path: string, text: string): string | null {
  const [first] = checkText(text, path);
  if (!first) return null;
  return first.message === "syntax error" ? `syntax error near line ${first.line}` : `${first.message}, line ${first.line}`;
}

// ---- systemctl and journalctl ---------------------------------------------------------------

const JOURNAL_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const two = (n: number) => String(n).padStart(2, "0");
const journalStamp = (date: Date) => `${JOURNAL_MONTHS[date.getUTCMonth()]} ${String(date.getUTCDate()).padStart(2, " ")} ${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())}`;
const statusStamp = (date: Date) => `${DAYS[date.getUTCDay()]} ${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())} ${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())} UTC`;

function ago(since: Date) {
  const seconds = Math.max(0, Math.floor((CLOCK.getTime() - since.getTime()) / 1000));
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}min ${seconds % 60}s`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}min`;
  return `${Math.floor(seconds / 86400)} days`;
}

/** The services a fresh machine runs. Projects add their own through `addService`. */
export function defaultServices(): Record<string, ServiceState> {
  return { "ssh.service": { description: "OpenBSD Secure Shell server", exec: "sshd: /usr/sbin/sshd -D [listener] 0 of 10-100 startups", active: true, since: new Date(CLOCK.getTime() - 3 * 86400_000).toISOString(), pid: 812, events: [] } };
}

export function addService(state: MachineState, unit: string, description: string, exec: string, pid: number) {
  (state.services ??= defaultServices())[`${unit}.service`] = { description, exec, active: true, since: new Date(CLOCK.getTime() - 3 * 86400_000).toISOString(), pid, events: [] };
}

const unitName = (name: string) => (name.includes(".") ? name : `${name}.service`);

function systemctlStatus(state: MachineState, unit: string, service: ServiceState) {
  const since = new Date(service.since);
  const active = service.active ? `active (running) since ${statusStamp(since)}; ${ago(since)} ago` : `inactive (dead) since ${statusStamp(since)}; ${ago(since)} ago`;
  const lines = [
    `${service.active ? "●" : "○"} ${unit} - ${service.description}`,
    `     Loaded: loaded (/usr/lib/systemd/system/${unit}; enabled; preset: enabled)`,
    `     Active: ${active}`,
  ];
  if (service.active) lines.push(`   Main PID: ${service.pid} (${service.exec.split(":")[0]})`, `     CGroup: /system.slice/${unit}`, `             └─${service.pid} "${service.exec}"`);
  return `${lines.join("\n")}\n`;
}

/** systemctl status|start|stop|restart|is-active UNIT: enough of systemd for the delegation project. */
export function runSystemctl(ctx: Ctx, args: string[]): Result {
  const { state } = ctx;
  const services = (state.services ??= defaultServices());
  const operands = args.filter((a) => !a.startsWith("-"));
  const [verb, name] = operands;
  if (!verb) return fail("Too few arguments.\n", 1);
  if (!["status", "start", "stop", "restart", "is-active", "is-enabled"].includes(verb)) return fail(`Unknown command verb '${verb}'.\n`, 1);
  if (!name) return fail(verb === "status" ? "" : "Too few arguments.\n", verb === "status" ? 0 : 1);
  const unit = unitName(name);
  const service = services[unit];
  if (verb === "status") {
    if (!service) return fail(`Unit ${unit} could not be found.\n`, 4);
    return { out: systemctlStatus(state, unit, service), err: "", code: service.active ? 0 : 3 };
  }
  if (verb === "is-active") return { out: `${service?.active ? "active" : "inactive"}\n`, err: "", code: service?.active ? 0 : 3 };
  if (verb === "is-enabled") return service ? ok("enabled\n") : fail("Failed to get unit file state for " + unit + ": No such file or directory\n", 1);
  if (state.user !== "root") return fail(`Failed to ${verb} ${unit}: Interactive authentication required.\nSee system logs and 'systemctl status ${unit}' for details.\n`, 1);
  if (!service) return fail(`Failed to ${verb} ${unit}: Unit ${unit} not found.\n`, 5);
  const stamp = journalStamp(CLOCK);
  const log = (text: string) => service.events.push(`${stamp} ${state.hostname} systemd[1]: ${text}`);
  if (verb === "stop" || verb === "restart") {
    log(`Stopping ${unit} - ${service.description}...`);
    log(`${unit}: Deactivated successfully.`);
    log(`Stopped ${unit} - ${service.description}.`);
    service.active = false;
  }
  if (verb === "start" || verb === "restart") {
    log(`Starting ${unit} - ${service.description}...`);
    log(`Started ${unit} - ${service.description}.`);
    service.active = true;
    service.pid += 41;
  }
  service.since = CLOCK.toISOString();
  return ok();
}

/** journalctl [-u UNIT] [_COMM=NAME] [--no-pager] [-n N]: reads the entries the simulated services and sudo wrote. */
export function runJournalctl(ctx: Ctx, args: string[]): Result {
  const { state } = ctx;
  let unit = "";
  let comm = "";
  let lines = Infinity;
  let quiet = false;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-u" || arg === "--unit") unit = unitName(args[++i] ?? "");
    else if (arg.startsWith("--unit=")) unit = unitName(arg.slice(7));
    else if (arg.startsWith("_COMM=")) comm = arg.slice(6);
    else if (arg === "-n" || arg === "--lines") lines = Number.parseInt(args[++i] ?? "10", 10);
    else if (arg === "--since" || arg === "--until" || arg === "-p" || arg === "-S" || arg === "-U") i += 1;
    else if (arg === "-q" || arg === "--quiet") quiet = true;
    else if (arg.startsWith("-")) continue;
    else return fail(`Failed to add match '${arg}': Invalid argument\nFailed to add filters: Invalid argument\n`, 1);
  }
  const db = readDb(state);
  const account = db.passwd.find((u) => u.name === state.user);
  const allowed = state.user === "root" || (!!account && groupsOf(db, account).some((g) => g.name === "adm" || g.name === "systemd-journal"));
  if (!allowed) {
    return { out: `${quiet ? "" : "Hint: You are currently not seeing messages from other users and the system.\n      Users in groups 'adm', 'systemd-journal' can see all messages.\n      Pass -q to turn off this notice.\n"}No journal files were opened due to insufficient permissions.\n`, err: "", code: 1 };
  }
  let rows: string[] = [];
  if (unit) rows = state.services?.[unit]?.events ?? [];
  if (comm === "sudo" || (!unit && !comm)) {
    const log = state.nodes[AUTH_LOG];
    const text = log?.type === "file" ? log.content : "";
    let pid = 2100;
    for (const row of text.split("\n").filter(Boolean)) {
      const match = /^(\S+) (\S+) (\w+): (.*)$/.exec(row);
      if (!match || (comm && match[3] !== comm)) continue;
      pid += 3;
      rows.push(`${journalStamp(new Date(match[1]))} ${match[2]} ${match[3]}[${pid}]: ${match[4]}`);
    }
  }
  if (comm && comm !== "sudo") rows = [];
  if (!rows.length) return ok("-- No entries --\n");
  return ok(`${rows.slice(Math.max(0, rows.length - lines)).join("\n")}\n`);
}
