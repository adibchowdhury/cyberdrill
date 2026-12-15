import { padRight, wildMatch } from "./format";
import { lookup } from "./fs";
import { accountsOf } from "./accounts";
import type { MachineState, PsObject, ScheduledTask, ShellContext, TaskEvent, TaskLogon } from "./types";

// Task Scheduler: schtasks.exe, the ScheduledTasks PowerShell cmdlets, and the Task Scheduler
// operational log (wevtutil, Get-WinEvent). The simulator stores tasks and decides what a run returns,
// but it never executes the script itself.

export const TASK_LOG = "Microsoft-Windows-TaskScheduler/Operational";
export const NOT_YET_RUN = 267011;
const NEVER = "1999-11-30T00:00:00.000Z";

type Result = { state: MachineState; lines: string[] };

const SERVICE_ACCOUNTS: Record<string, string> = {
  system: "SYSTEM",
  "nt authority\\system": "SYSTEM",
  localsystem: "SYSTEM",
  "local service": "LOCAL SERVICE",
  "nt authority\\local service": "LOCAL SERVICE",
  localservice: "LOCAL SERVICE",
  "network service": "NETWORK SERVICE",
  "nt authority\\network service": "NETWORK SERVICE",
  networkservice: "NETWORK SERVICE",
};

// ---------------------------------------------------------------- names and lookup

export function splitTaskName(raw: string, folder?: string) {
  const full = raw.replace(/\//g, "\\");
  const cut = full.lastIndexOf("\\");
  const name = full.slice(cut + 1);
  let path = cut >= 0 ? full.slice(0, cut + 1) : folder ?? "\\";
  if (!path.startsWith("\\")) path = `\\${path}`;
  if (!path.endsWith("\\")) path = `${path}\\`;
  return { path, name };
}

export function normalizeFolder(raw: string) {
  const collapsed = `\\${raw.replace(/\//g, "\\")}\\`.replace(/\\+/g, "\\");
  return collapsed;
}

export function fullTaskName(task: Pick<ScheduledTask, "path" | "name">) {
  return `${task.path}${task.name}`;
}

export function findTask(state: MachineState, path: string, name: string) {
  return state.tasks?.find((task) => task.path.toLowerCase() === path.toLowerCase() && task.name.toLowerCase() === name.toLowerCase()) ?? null;
}

function badName(name: string) {
  return name === "" || /[\\/:*?"<>|]/.test(name);
}

export function serviceAccountOf(user: string) {
  return SERVICE_ACCOUNTS[user.trim().toLowerCase()] ?? null;
}

function accountKnown(state: MachineState, user: string) {
  const lower = user.toLowerCase();
  const bare = lower.includes("\\") ? lower.slice(lower.lastIndexOf("\\") + 1) : lower;
  if (lower.includes("\\")) {
    const domain = lower.slice(0, lower.lastIndexOf("\\"));
    if (domain !== "." && domain !== state.hostname.toLowerCase()) return false;
  }
  return accountsOf(state).users.some((item) => item.name.toLowerCase() === bare);
}

function accountLabel(state: MachineState, user: string) {
  const service = serviceAccountOf(user);
  if (service) return service;
  const bare = user.includes("\\") ? user.slice(user.lastIndexOf("\\") + 1) : user;
  const found = accountsOf(state).users.find((item) => item.name.toLowerCase() === bare.toLowerCase());
  return `${state.hostname}\\${found?.name ?? bare}`;
}

// ---------------------------------------------------------------- time

export function parseClock(text: string, strict24: boolean) {
  const value = text.trim().toLowerCase();
  const match = strict24 ? value.match(/^(\d{1,2}):(\d{2})$/) : value.match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  const meridiem = strict24 ? undefined : match[3];
  if (minute > 59) return null;
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (meridiem === "pm" ? 12 : 0);
  } else if (hour > 23) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function clockText(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")}:00 ${hour >= 12 ? "PM" : "AM"}`;
}

function dateText(iso: string) {
  const date = new Date(iso);
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear()} ${clockText(`${date.getUTCHours()}:${date.getUTCMinutes()}`)}`;
}

export function nextRun(task: ScheduledTask, nowIso: string) {
  const trigger = task.trigger;
  if (!trigger || trigger.kind === "AtStartup") return null;
  const [hour, minute] = trigger.time.split(":").map(Number);
  const now = new Date(nowIso);
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hour, minute, 0));
  if (next.getTime() <= now.getTime()) next.setUTCDate(next.getUTCDate() + 1);
  if (trigger.kind === "Weekly" && trigger.days.length > 0) {
    const names = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    for (let guard = 0; guard < 8 && !trigger.days.includes(names[next.getUTCDay()]); guard += 1) next.setUTCDate(next.getUTCDate() + 1);
  }
  return next.toISOString();
}

// ---------------------------------------------------------------- running a task

type Launch = { code: number; program: string };

// What the task's action returns when Task Scheduler launches it.
export function launchResult(state: MachineState, task: ScheduledTask): Launch {
  const program = task.execute.trim();
  const base = program.replace(/^.*\\/, "").toLowerCase();
  if (/\.(ps1|vbs|js|txt|docx?|xlsx?)$/.test(base)) return { code: 0x800700c1, program };
  if (/^(powershell|powershell\.exe|pwsh|pwsh\.exe)$/.test(base)) {
    const words = splitWords(task.arguments);
    const flag = words.findIndex((word) => /^-(file|f)$/i.test(word));
    const command = words.findIndex((word) => /^-(command|c)$/i.test(word));
    let script: string | undefined;
    if (flag >= 0) script = words[flag + 1];
    else if (command < 0) script = words.find((word) => !word.startsWith("-"));
    if (script && /\.ps1$/i.test(script)) {
      const found = lookup(state.fs, script);
      if (!found.node || found.node.type !== "file") return { code: 1, program };
    }
    return { code: 0, program };
  }
  if (/[\\]/.test(program) || /^[a-z]:/i.test(program)) {
    const found = lookup(state.fs, program);
    if (!found.node || found.node.type === "directory") return { code: 0x80070002, program };
  }
  return { code: 0, program };
}

function splitWords(text: string) {
  const words: string[] = [];
  const pattern = /"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g;
  for (const match of text.matchAll(pattern)) words.push(match[1] ?? match[2] ?? match[3]);
  return words;
}

export function runTask(state: MachineState, path: string, name: string, nowIso: string) {
  const next = structuredClone(state);
  const task = findTask(next, path, name);
  if (!task) return next;
  const launch = launchResult(next, task);
  task.lastRun = nowIso;
  task.lastResult = launch.code;
  if (next.taskHistory) {
    const events = (next.taskEvents ??= []);
    const instance = `{${String(events.length + 1).padStart(8, "0")}-0000-4000-8000-00000000A1B2}`;
    const full = fullTaskName(task);
    const who = task.logon === "ServiceAccount" ? `NT AUTHORITY\\${task.user}` : accountLabel(next, task.user);
    const add = (id: number, title: string, message: string, result?: number) => events.push({ time: nowIso, id, task: full, title, message, ...(result === undefined ? {} : { result }) });
    add(100, "Task Started", `Task Scheduler started "${instance}" instance of the "${full}" task for user "${who}".`);
    add(200, "Action started", `Task Scheduler launched action "${launch.program}" in instance "${instance}" of task "${full}".`);
    if (launch.code === 0) {
      add(201, "Action completed", `Task Scheduler successfully completed task "${full}" , instance "${instance}" , action "${launch.program}" with return code 0.`, 0);
      add(102, "Task completed", `Task Scheduler successfully finished "${instance}" instance of the "${full}" task for user "${who}".`);
    } else {
      add(203, "Action failed to start", `Task Scheduler failed to start "${launch.program}" action for task "${full}" . Additional Data: Error Value: ${launch.code >>> 0}.`, launch.code);
      add(101, "Task Start Failed", `Task Scheduler failed to start "${full}" task for user "${who}". Error Value: ${launch.code >>> 0}.`, launch.code);
    }
  }
  return next;
}

export function resultText(code: number) {
  return String(code >>> 0);
}

export function hexResult(code: number) {
  return `0x${(code >>> 0).toString(16).toUpperCase()}`;
}

// ---------------------------------------------------------------- storing a task

function store(state: MachineState, task: ScheduledTask) {
  const next = structuredClone(state);
  const tasks = (next.tasks ??= []);
  const index = tasks.findIndex((item) => item.path.toLowerCase() === task.path.toLowerCase() && item.name.toLowerCase() === task.name.toLowerCase());
  if (index >= 0) tasks[index] = task;
  else tasks.push(task);
  return next;
}

function remove(state: MachineState, task: ScheduledTask) {
  const next = structuredClone(state);
  next.tasks = (next.tasks ?? []).filter((item) => !(item.path === task.path && item.name === task.name));
  return next;
}

// ---------------------------------------------------------------- schtasks.exe

function schtasksWords(line: string) {
  const words: string[] = [];
  let current = "";
  let quoted = false;
  let started = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === "\\" && line[index + 1] === '"') {
      current += '"';
      index += 1;
      started = true;
    } else if (char === '"') {
      quoted = !quoted;
      started = true;
    } else if (/\s/.test(char) && !quoted) {
      if (started) words.push(current);
      current = "";
      started = false;
    } else {
      current += char;
      started = true;
    }
  }
  if (started) words.push(current);
  return words;
}

const SC_KINDS = ["MINUTE", "HOURLY", "DAILY", "WEEKLY", "MONTHLY", "ONCE", "ONSTART", "ONLOGON", "ONIDLE"];
const DAY_NAMES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function schtasksOptions(words: string[]) {
  const options: Record<string, string> = {};
  const switches = new Set<string>();
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (!/^[/-][A-Za-z?]+$/.test(word)) return null;
    const key = word.slice(1).toLowerCase();
    const next = words[index + 1];
    if (["f", "it", "v", "xml", "z", "k"].includes(key) && (key !== "xml" || next === undefined || /^[/-]/.test(next))) {
      switches.add(key);
      continue;
    }
    if (next === undefined || (/^\/[A-Za-z]+$/.test(next) && key !== "tr")) {
      options[key] = "";
      continue;
    }
    options[key] = next;
    index += 1;
  }
  return { options, switches };
}

const SYNTAX = ["", 'Type "SCHTASKS /?" for usage.'];

export function runSchtasks(state: MachineState, line: string, nowIso: string): Result {
  const words = schtasksWords(line).slice(1);
  const verb = words[0]?.replace(/^[/-]/, "").toLowerCase();
  if (!verb || verb === "?") {
    return {
      state,
      lines: ["", "SCHTASKS /parameter [arguments]", "", "Description:", "    Enables an administrator to create, delete, query, change, run and", "    end scheduled tasks on a local or remote system.", "", "Parameter List:", "    /Create         Creates a new scheduled task.", "    /Delete         Deletes the scheduled task(s).", "    /Query          Displays all scheduled tasks.", "    /Run            Runs the scheduled task on demand.", "", "Only /Create, /Delete, /Query and /Run are available in this simulator."],
    };
  }
  const parsed = schtasksOptions(words.slice(1));
  if (!parsed || !["create", "delete", "query", "run"].includes(verb)) {
    return { state, lines: ["ERROR: Invalid syntax.", ...SYNTAX] };
  }
  const { options, switches } = parsed;
  if (verb === "create") return schtasksCreate(state, options, switches, nowIso);
  if (verb === "query") return schtasksQuery(state, options, switches, nowIso);
  const given = options.tn;
  if (!given) return { state, lines: ["ERROR: Invalid syntax. Value expected for '/tn'.", ...SYNTAX] };
  const { path, name } = splitTaskName(given);
  const task = findTask(state, path, name);
  if (!task) return { state, lines: ["ERROR: The system cannot find the file specified."] };
  if (verb === "run") return { state: runTask(state, path, name, nowIso), lines: [`SUCCESS: Attempted to run the scheduled task "${given}".`] };
  if (!switches.has("f")) return { state, lines: [`ERROR: Add /f to delete the task "${given}" without a confirmation prompt; this simulator cannot answer the prompt.`] };
  return { state: remove(state, task), lines: [`SUCCESS: The scheduled task "${given}" was successfully deleted.`] };
}

function schtasksCreate(state: MachineState, options: Record<string, string>, switches: Set<string>, nowIso: string): Result {
  const value = (key: string) => options[key];
  if (!value("tn")) return { state, lines: ["ERROR: Invalid syntax. Value expected for '/tn'.", ...SYNTAX] };
  if (!value("tr")) return { state, lines: ["ERROR: Invalid syntax. Value expected for '/tr'.", ...SYNTAX] };
  if (!value("sc")) return { state, lines: ["ERROR: Invalid syntax. Value expected for '/sc'.", ...SYNTAX] };
  const { path, name } = splitTaskName(value("tn"));
  if (badName(name)) return { state, lines: ["ERROR: The filename, directory name, or volume label syntax is incorrect."] };
  const kind = value("sc").toUpperCase();
  if (!SC_KINDS.includes(kind)) return { state, lines: ["ERROR: Invalid value for /SC option.", ...SYNTAX] };
  if (!["DAILY", "WEEKLY", "ONCE", "ONSTART"].includes(kind)) {
    return { state, lines: [`ERROR: This simulator supports /sc DAILY, WEEKLY, ONCE and ONSTART; /sc ${kind} is not available yet.`] };
  }
  let time: string | null;
  if (value("st") !== undefined) {
    time = parseClock(value("st"), true);
    if (!time) return { state, lines: ["ERROR: Invalid value for /ST option.", ...SYNTAX] };
  } else if (kind === "ONCE") {
    return { state, lines: ["ERROR: Invalid syntax. /ST is required for /SC ONCE.", ...SYNTAX] };
  } else {
    const now = new Date(nowIso);
    time = `${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}`;
  }
  const interval = value("mo") === undefined ? 1 : Number(value("mo"));
  if (kind === "DAILY" && (!Number.isInteger(interval) || interval < 1 || interval > 365)) return { state, lines: ["ERROR: Invalid value for /MO option.", ...SYNTAX] };
  const days = value("d") ? value("d").toUpperCase().split(",") : [];
  if (days.some((day) => !DAY_NAMES.includes(day))) return { state, lines: ["ERROR: Invalid value for /D option.", ...SYNTAX] };
  const level = value("rl")?.toUpperCase() ?? "LIMITED";
  if (!["LIMITED", "HIGHEST"].includes(level)) return { state, lines: ["ERROR: Invalid value for /RL option.", ...SYNTAX] };

  const user = value("ru") ?? state.currentUser;
  let logon: TaskLogon;
  let runAs: string;
  const service = serviceAccountOf(user);
  if (service) {
    logon = "ServiceAccount";
    runAs = service;
  } else {
    if (!accountKnown(state, user)) return { state, lines: ["ERROR: No mapping between account names and security IDs was done."] };
    runAs = accountLabel(state, user);
    if (switches.has("it")) logon = "Interactive";
    else if (value("rp")) logon = "Password";
    else return { state, lines: [`ERROR: Add /rp <password> so the task can run whether ${runAs} is signed in or not, or add /it to run it only while the user is signed in.`] };
  }

  const existing = findTask(state, path, name);
  if (existing && !switches.has("f")) return { state, lines: ["ERROR: Cannot create a file when that file already exists."] };
  const tr = splitProgram(value("tr"));
  const task: ScheduledTask = {
    path,
    name,
    description: "",
    execute: tr.program,
    arguments: tr.args,
    trigger: { kind: kind === "DAILY" ? "Daily" : kind === "WEEKLY" ? "Weekly" : kind === "ONCE" ? "Once" : "AtStartup", time, interval, days },
    user: runAs,
    logon,
    runLevel: level === "HIGHEST" ? "Highest" : "Limited",
    lastRun: existing?.lastRun ?? null,
    lastResult: existing?.lastResult ?? NOT_YET_RUN,
  };
  return { state: store(state, task), lines: [`SUCCESS: The scheduled task "${value("tn")}" has successfully been created.`] };
}

export function splitProgram(command: string) {
  const text = command.trim();
  if (text.startsWith('"')) {
    const end = text.indexOf('"', 1);
    if (end > 0) return { program: text.slice(1, end), args: text.slice(end + 1).trim() };
  }
  const match = text.match(/^(\S+\.(?:exe|cmd|bat|com|ps1))(?:\s+(.*))?$/i);
  if (match) return { program: match[1], args: (match[2] ?? "").trim() };
  const space = text.indexOf(" ");
  return space < 0 ? { program: text, args: "" } : { program: text.slice(0, space), args: text.slice(space + 1).trim() };
}

function actionText(task: ScheduledTask) {
  const program = task.execute.includes(" ") ? `"${task.execute}"` : task.execute;
  return task.arguments ? `${program} ${task.arguments}` : program;
}

function scheduleName(task: ScheduledTask) {
  if (!task.trigger) return "On demand only";
  return { Daily: "Daily", Weekly: "Weekly", Once: "One Time Only", AtStartup: "At system startup" }[task.trigger.kind];
}

function logonMode(task: ScheduledTask) {
  return task.logon === "Interactive" ? "Interactive only" : task.logon === "ServiceAccount" ? "Background only" : "Interactive/Background";
}

function schtasksQuery(state: MachineState, options: Record<string, string>, switches: Set<string>, nowIso: string): Result {
  let tasks = state.tasks ?? [];
  if (options.tn) {
    const { path, name } = splitTaskName(options.tn);
    const task = findTask(state, path, name);
    if (!task) return { state, lines: ["ERROR: The system cannot find the file specified."] };
    tasks = [task];
  }
  if (options.xml !== undefined || switches.has("xml")) {
    if (tasks.length !== 1) return { state, lines: ["ERROR: Add /tn <task name> to show the task as XML."] };
    return { state, lines: taskXml(tasks[0]) };
  }
  if (tasks.length === 0) return { state, lines: ["INFO: There are no scheduled tasks presently available at your access level."] };
  const format = (options.fo ?? "table").toLowerCase();
  const verbose = switches.has("v");
  const lines: string[] = [];
  const folders = [...new Set(tasks.map((task) => task.path))].sort();
  for (const folder of folders) {
    const here = tasks.filter((task) => task.path === folder);
    const shownFolder = folder === "\\" ? "\\" : folder.replace(/\\$/, "");
    if (format === "list") {
      for (const task of here) {
        const next = nextRun(task, nowIso);
        lines.push("", `Folder: ${shownFolder}`);
        lines.push(`HostName:                             ${state.hostname}`);
        lines.push(`TaskName:                             ${fullTaskName(task)}`);
        lines.push(`Next Run Time:                        ${next ? dateText(next) : "N/A"}`);
        lines.push("Status:                               Ready");
        if (verbose) {
          lines.push(`Logon Mode:                           ${logonMode(task)}`);
          lines.push(`Last Run Time:                        ${task.lastRun ? dateText(task.lastRun) : "11/30/1999 12:00:00 AM"}`);
          lines.push(`Last Result:                          ${task.lastResult >>> 0}`);
          lines.push(`Author:                               ${state.hostname}\\Administrator`);
          lines.push(`Task To Run:                          ${actionText(task)}`);
          lines.push("Start In:                             N/A");
          lines.push(`Comment:                              ${task.description || "N/A"}`);
          lines.push("Scheduled Task State:                 Enabled");
          lines.push(`Run As User:                          ${task.user}`);
          lines.push(`Schedule Type:                        ${scheduleName(task)}`);
          lines.push(`Start Time:                           ${task.trigger?.kind === "AtStartup" || !task.trigger ? "N/A" : clockText(task.trigger.time)}`);
          if (task.trigger?.kind === "Daily") lines.push(`Repeat: Every:                        ${task.trigger.interval} day(s)`);
        }
      }
    } else {
      lines.push("", `Folder: ${shownFolder}`, `${"TaskName".padEnd(40)} ${"Next Run Time".padEnd(22)} Status`, `${"=".repeat(40)} ${"=".repeat(22)} ${"=".repeat(15)}`);
      for (const task of here) {
        const next = nextRun(task, nowIso);
        lines.push(`${padRight(task.name, 40)}${padRight(next ? dateText(next) : "N/A", 23)}Ready`);
      }
    }
  }
  return { state, lines };
}

function taskXml(task: ScheduledTask) {
  const logonType = task.logon === "ServiceAccount" ? null : task.logon === "Password" ? "Password" : "InteractiveToken";
  const sid = { SYSTEM: "S-1-5-18", "LOCAL SERVICE": "S-1-5-19", "NETWORK SERVICE": "S-1-5-20" }[task.user as string];
  const lines = ['<?xml version="1.0" encoding="UTF-16"?>', '<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">', "  <RegistrationInfo>", `    <URI>${fullTaskName(task)}</URI>`, "  </RegistrationInfo>", "  <Triggers>"];
  if (task.trigger) {
    if (task.trigger.kind === "AtStartup") lines.push("    <BootTrigger>", "      <Enabled>true</Enabled>", "    </BootTrigger>");
    else {
      const element = task.trigger.kind === "Daily" ? "ScheduleByDay" : task.trigger.kind === "Weekly" ? "ScheduleByWeek" : "";
      lines.push("    <CalendarTrigger>", `      <StartBoundary>2026-01-01T${task.trigger.time}:00</StartBoundary>`, "      <Enabled>true</Enabled>");
      if (element === "ScheduleByDay") lines.push("      <ScheduleByDay>", `        <DaysInterval>${task.trigger.interval}</DaysInterval>`, "      </ScheduleByDay>");
      lines.push("    </CalendarTrigger>");
    }
  }
  lines.push("  </Triggers>", "  <Principals>", '    <Principal id="Author">');
  lines.push(sid ? `      <UserId>${sid}</UserId>` : `      <UserId>${task.user}</UserId>`);
  if (logonType) lines.push(`      <LogonType>${logonType}</LogonType>`);
  lines.push(`      <RunLevel>${task.runLevel === "Highest" ? "HighestAvailable" : "LeastPrivilege"}</RunLevel>`, "    </Principal>", "  </Principals>", "  <Actions Context=\"Author\">", "    <Exec>", `      <Command>${task.execute}</Command>`);
  if (task.arguments) lines.push(`      <Arguments>${task.arguments.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</Arguments>`);
  lines.push("    </Exec>", "  </Actions>", "</Task>");
  return lines;
}

// ---------------------------------------------------------------- wevtutil and Get-WinEvent

function eventLogName(name: string) {
  return name.toLowerCase() === TASK_LOG.toLowerCase() ? TASK_LOG : null;
}

const OTHER_LOGS = ["system", "application", "security", "setup"];

export function runWevtutil(state: MachineState, tokens: string[]): Result {
  const verb = tokens[0]?.toLowerCase();
  const log = tokens[1];
  if (!verb || !["sl", "set-log", "gl", "get-log", "qe", "query-events"].includes(verb)) {
    return { state, lines: ["Windows Events Command Line Utility.", "", "Enables you to retrieve information about event logs and publishers.", "", "Usage:", "", "You can use either the short (for example, ep /uni) or long (for example,", "enum-publishers /unicode) version of the command and option names.", "", "Only sl (set-log), gl (get-log) and qe (query-events) are available in this simulator."] };
  }
  if (!log) return { state, lines: ["Invalid arguments. Name the log, for example Microsoft-Windows-TaskScheduler/Operational."] };
  const canonical = eventLogName(log);
  const known = canonical || OTHER_LOGS.includes(log.toLowerCase());
  if (!known) {
    return { state, lines: [verb === "qe" || verb === "query-events" ? "Failed to query log. The specified channel could not be found. Check channel configuration." : "Failed to get log configuration. The specified channel could not be found. Check channel configuration."] };
  }
  const options = tokens.slice(2).map((token) => token.replace(/^\//, "").toLowerCase());
  const optionValue = (key: string) => options.find((item) => item.startsWith(`${key}:`))?.slice(key.length + 1);
  if (verb === "sl" || verb === "set-log") {
    const enabled = optionValue("e") ?? optionValue("enabled");
    if (!canonical) return { state, lines: [] };
    if (enabled === undefined) return { state, lines: [] };
    if (enabled !== "true" && enabled !== "false") return { state, lines: ["Invalid arguments. The value of /e must be true or false."] };
    const next = structuredClone(state);
    next.taskHistory = enabled === "true";
    return { state: next, lines: [] };
  }
  if (verb === "gl" || verb === "get-log") {
    const on = canonical ? state.taskHistory === true : true;
    const shown = canonical ?? log;
    return {
      state,
      lines: [`name: ${shown}`, `enabled: ${on}`, `type: ${canonical ? "Operational" : "Admin"}`, `owningPublisher: ${canonical ? "Microsoft-Windows-TaskScheduler" : ""}`, "isolation: Application", "logging:", `  logFileName: %SystemRoot%\\System32\\Winevt\\Logs\\${shown.replace("/", "%4")}.evtx`, "  retention: false", "  autoBackup: false", "  maxSize: 10485760", "publishing:", "  fileMax: 1"],
    };
  }
  const events = canonical && state.taskHistory ? [...(state.taskEvents ?? [])].reverse() : [];
  const reverse = (optionValue("rd") ?? "false") === "true";
  const ordered = reverse ? events : [...events].reverse();
  const count = Number(optionValue("c") ?? ordered.length);
  const lines: string[] = [];
  ordered.slice(0, Number.isInteger(count) && count > 0 ? count : ordered.length).forEach((event, index) => {
    lines.push(
      `Event[${index}]:`,
      `  Log Name: ${TASK_LOG}`,
      "  Source: Microsoft-Windows-TaskScheduler",
      `  Date: ${event.time.replace("Z", "")}`,
      `  Event ID: ${event.id}`,
      `  Task: ${event.title}`,
      `  Level: ${event.id === 101 || event.id === 203 ? "Error" : "Information"}`,
      "  Opcode: Info",
      "  Keyword: N/A",
      "  User: S-1-5-18",
      "  User Name: NT AUTHORITY\\SYSTEM",
      `  Computer: ${state.hostname}`,
      "  Description:",
      `${event.message}`,
      "",
    );
  });
  return { state, lines };
}

export function runGetWinEvent(state: MachineState, log: string | undefined, max: number | undefined): Result {
  if (!log) return { state, lines: ["Get-WinEvent : Name a log with -LogName, for example Get-WinEvent -LogName 'Microsoft-Windows-TaskScheduler/Operational'."] };
  const canonical = eventLogName(log);
  if (!canonical && !OTHER_LOGS.includes(log.toLowerCase())) return { state, lines: [`Get-WinEvent : There is not an event log on the localhost computer that matches "${log}".`] };
  const events = canonical && state.taskHistory ? [...(state.taskEvents ?? [])].reverse() : [];
  if (events.length === 0) return { state, lines: ["Get-WinEvent : No events were found that match the specified selection criteria."] };
  const shown = max && max > 0 ? events.slice(0, max) : events;
  const lines = ["", "   ProviderName: Microsoft-Windows-TaskScheduler", "", `${padRight("TimeCreated", 24)}${padRight("Id", 5)}${padRight("LevelDisplayName", 17)}Message`, `${padRight("-----------", 24)}${padRight("--", 5)}${padRight("----------------", 17)}-------`];
  for (const event of shown) lines.push(`${padRight(dateText(event.time), 24)}${padRight(String(event.id), 5)}${padRight(event.id === 101 || event.id === 203 ? "Error" : "Information", 17)}${event.message}`);
  return { state, lines };
}

// ---------------------------------------------------------------- PowerShell cmdlets

type Spec = { positional: string[]; named: string[]; switches: string[] };

const SPECS: Record<string, Spec> = {
  "new-scheduledtaskaction": { positional: ["execute", "argument"], named: ["execute", "argument", "workingdirectory", "id"], switches: [] },
  "new-scheduledtasktrigger": { positional: [], named: ["at", "daysinterval", "daysofweek", "weeksinterval", "randomdelay", "user"], switches: ["daily", "weekly", "once", "atstartup", "atlogon"] },
  "new-scheduledtaskprincipal": { positional: ["userid"], named: ["userid", "logontype", "runlevel", "groupid", "id"], switches: [] },
  "new-scheduledtasksettingsset": { positional: [], named: ["executiontimelimit", "restartcount", "restartinterval", "priority", "idleduration", "idlewaittimeout", "multipleinstances", "compatibility"], switches: ["allowstartifonbatteries", "dontstopifgoingonbatteries", "startwhenavailable", "runonlyifnetworkavailable", "wakettorun", "hidden", "disallowdemandstart", "disable", "runonlyifidle", "donotstopoonidleend", "restartonidle"] },
  "register-scheduledtask": { positional: ["taskname"], named: ["taskname", "taskpath", "action", "trigger", "principal", "settings", "user", "password", "runlevel", "description", "inputobject", "xml"], switches: ["force"] },
  "start-scheduledtask": { positional: ["taskname"], named: ["taskname", "taskpath"], switches: [] },
  "get-scheduledtask": { positional: ["taskname"], named: ["taskname", "taskpath"], switches: [] },
  "get-scheduledtaskinfo": { positional: ["taskname"], named: ["taskname", "taskpath"], switches: [] },
  "unregister-scheduledtask": { positional: ["taskname"], named: ["taskname", "taskpath"], switches: [] },
  "get-winevent": { positional: [], named: ["logname", "maxevents", "listlog", "filterhashtable", "oldest"], switches: [] },
};

const PS_LABELS: Record<string, string> = {
  "new-scheduledtaskaction": "New-ScheduledTaskAction",
  "new-scheduledtasktrigger": "New-ScheduledTaskTrigger",
  "new-scheduledtaskprincipal": "New-ScheduledTaskPrincipal",
  "new-scheduledtasksettingsset": "New-ScheduledTaskSettingsSet",
  "register-scheduledtask": "Register-ScheduledTask",
  "start-scheduledtask": "Start-ScheduledTask",
  "get-scheduledtask": "Get-ScheduledTask",
  "get-scheduledtaskinfo": "Get-ScheduledTaskInfo",
  "unregister-scheduledtask": "Unregister-ScheduledTask",
  "get-winevent": "Get-WinEvent",
};

export const TASK_CMDLET_HELP: [string, string][] = [
  ["New-ScheduledTaskAction", "Creates a scheduled task action."],
  ["New-ScheduledTaskTrigger", "Creates a scheduled task trigger object."],
  ["New-ScheduledTaskPrincipal", "Creates a principal that a task runs as."],
  ["Register-ScheduledTask", "Registers a scheduled task definition on a local computer."],
  ["Start-ScheduledTask", "Starts one or more instances of a scheduled task."],
  ["Get-ScheduledTask", "Gets the task definition object of a scheduled task."],
  ["Get-ScheduledTaskInfo", "Gets run-time information for a scheduled task."],
  ["Unregister-ScheduledTask", "Unregisters a scheduled task."],
  ["Get-WinEvent", "Gets events from event logs."],
];

// Words of a PowerShell line. A parenthesised group, a quoted string and a $variable are each one word.
function psWords(line: string) {
  const words: string[] = [];
  let index = 0;
  while (index < line.length) {
    while (/\s/.test(line[index] ?? "")) index += 1;
    if (index >= line.length) break;
    const start = index;
    const first = line[index];
    if (first === "(") {
      let depth = 0;
      let quote: string | null = null;
      for (; index < line.length; index += 1) {
        const char = line[index];
        if (quote) {
          if (char === quote) quote = null;
        } else if (char === '"' || char === "'") quote = char;
        else if (char === "(") depth += 1;
        else if (char === ")") {
          depth -= 1;
          if (depth === 0) {
            index += 1;
            break;
          }
        }
      }
      words.push(line.slice(start, index));
      continue;
    }
    if (first === '"' || first === "'") {
      index += 1;
      while (index < line.length && line[index] !== first) index += 1;
      words.push(line.slice(start, Math.min(index + 1, line.length)));
      index += 1;
      continue;
    }
    while (index < line.length && !/\s/.test(line[index])) index += 1;
    words.push(line.slice(start, index));
  }
  return words;
}

function unquote(word: string) {
  if (word.length >= 2 && ((word[0] === '"' && word.endsWith('"')) || (word[0] === "'" && word.endsWith("'")))) return word.slice(1, -1);
  return word;
}

export function splitPipes(line: string) {
  const parts: string[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  for (const char of line) {
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "|" && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  parts.push(current.trim());
  return parts;
}

export function isTaskStatement(statement: string) {
  return /^(?:\$[A-Za-z_]\w*\s*=\s*)?(?:new-scheduledtask(?:action|trigger|principal|settingsset)|register-scheduledtask|start-scheduledtask|get-scheduledtask(?:info)?|unregister-scheduledtask|get-winevent)\b/i.test(statement.trim());
}

type Parsed = { cmdlet: string; label: string; values: Record<string, string>; flags: Set<string>; error?: string };

function parseCmdlet(statement: string): Parsed {
  const words = psWords(statement.trim());
  const cmdlet = words[0].toLowerCase();
  const label = PS_LABELS[cmdlet];
  const spec = SPECS[cmdlet];
  const values: Record<string, string> = {};
  const flags = new Set<string>();
  const positional: string[] = [];
  const all = [...spec.named, ...spec.switches, "confirm", "whatif", "erroraction", "cimsession"];
  for (let index = 1; index < words.length; index += 1) {
    const word = words[index];
    if (!/^-[A-Za-z]/.test(word)) {
      positional.push(word);
      continue;
    }
    const colon = word.indexOf(":");
    const typed = (colon > 0 ? word.slice(1, colon) : word.slice(1)).toLowerCase();
    const matches = all.filter((item) => item.startsWith(typed));
    const key = all.includes(typed) ? typed : matches.length === 1 ? matches[0] : null;
    if (!key) return { cmdlet, label, values, flags, error: `${label} : A parameter cannot be found that matches parameter name '${word.slice(1)}'.` };
    if (spec.switches.includes(key) || key === "confirm" || key === "whatif") {
      if (colon < 0 || !/^(\$false|false|0)$/i.test(word.slice(colon + 1))) flags.add(key);
      else flags.add(`${key}:off`);
      continue;
    }
    if (colon > 0) {
      values[key] = word.slice(colon + 1);
      continue;
    }
    const next = words[index + 1];
    if (next === undefined || (/^-[A-Za-z]/.test(next) && !/^-\d/.test(next))) {
      return { cmdlet, label, values, flags, error: `${label} : Missing an argument for parameter '${key}'. Specify a parameter of type 'System.String' and try again.` };
    }
    values[key] = next;
    index += 1;
  }
  for (const [offset, key] of spec.positional.entries()) {
    if (values[key] === undefined && positional[offset] !== undefined) values[key] = positional[offset];
  }
  return { cmdlet, label, values, flags };
}

function psObject(state: MachineState, word: string | undefined, type: string): PsObject | string | null {
  if (word === undefined) return null;
  if (word.startsWith("(") && word.endsWith(")")) {
    const inner = runCreator(state, word.slice(1, -1).trim());
    if (typeof inner === "string") return inner;
    return inner && inner.type === type ? inner.object : "bad";
  }
  const match = word.match(/^\$([A-Za-z_]\w*)$/);
  if (!match) return "bad";
  const key = Object.keys(state.psVars ?? {}).find((item) => item.toLowerCase() === match[1].toLowerCase());
  const variable = key ? state.psVars![key] : null;
  if (!variable || variable.type !== type) return "bad";
  return (variable.items as PsObject[])[0] ?? "bad";
}

const ACTION_TYPE = "Microsoft.Management.Infrastructure.CimInstance#MSFT_TaskExecAction";
const TRIGGER_TYPE = "Microsoft.Management.Infrastructure.CimInstance#MSFT_TaskTrigger";
const PRINCIPAL_TYPE = "Microsoft.Management.Infrastructure.CimInstance#MSFT_TaskPrincipal2";
const SETTINGS_TYPE = "Microsoft.Management.Infrastructure.CimInstance#MSFT_TaskSettings";

function runCreator(state: MachineState, statement: string): { type: string; object: PsObject } | string | null {
  const first = statement.trim().split(/\s+/)[0]?.toLowerCase();
  if (!["new-scheduledtaskaction", "new-scheduledtasktrigger", "new-scheduledtaskprincipal", "new-scheduledtasksettingsset"].includes(first)) return null;
  const parsed = parseCmdlet(statement);
  if (parsed.error) return parsed.error;
  const { values, flags, label } = parsed;
  if (first === "new-scheduledtaskaction") {
    if (!values.execute) return `${label} : Cannot process command because of one or more missing mandatory parameters: Execute.`;
    return { type: ACTION_TYPE, object: { Execute: unquote(values.execute), Arguments: unquote(values.argument ?? ""), WorkingDirectory: unquote(values.workingdirectory ?? "") } };
  }
  if (first === "new-scheduledtasktrigger") {
    const kinds = ["daily", "weekly", "once", "atstartup", "atlogon"].filter((item) => flags.has(item));
    if (kinds.length !== 1) return `${label} : Parameter set cannot be resolved using the specified named parameters. Choose one of -Daily, -Weekly, -Once or -AtStartup.`;
    const kind = kinds[0];
    if (kind === "atlogon") return `${label} : -AtLogOn is not available in this simulator. Use -Daily, -Weekly, -Once or -AtStartup.`;
    let time = "00:00";
    if (kind !== "atstartup") {
      if (values.at === undefined) return `${label} : Cannot process command because of one or more missing mandatory parameters: At.`;
      const parsedTime = parseClock(unquote(values.at), false);
      if (!parsedTime) return `${label} : Cannot validate argument on parameter 'At'. The value "${unquote(values.at)}" is not a valid time.`;
      time = parsedTime;
    }
    const interval = values.daysinterval === undefined ? 1 : Number(unquote(values.daysinterval));
    if (!Number.isInteger(interval) || interval < 1) return `${label} : Cannot validate argument on parameter 'DaysInterval'. The value must be 1 or more.`;
    const days = values.daysofweek ? unquote(values.daysofweek).split(",").map((day) => day.trim().slice(0, 3).toUpperCase()) : [];
    return { type: TRIGGER_TYPE, object: { Kind: { daily: "Daily", weekly: "Weekly", once: "Once", atstartup: "AtStartup" }[kind] as string, At: time, DaysInterval: interval, DaysOfWeek: days.join(",") } };
  }
  if (first === "new-scheduledtaskprincipal") {
    const user = unquote(values.userid ?? values.groupid ?? "");
    if (!user) return `${label} : Cannot process command because of one or more missing mandatory parameters: UserId.`;
    const logon = values.logontype ? unquote(values.logontype) : "";
    if (logon && !["serviceaccount", "password", "interactive", "s4u", "interactiveorpassword", "group", "none"].includes(logon.toLowerCase())) {
      return `${label} : Cannot bind parameter 'LogonType'. Cannot convert value "${logon}" to type "Microsoft.PowerShell.Cmdletization.GeneratedTypes.ScheduledTask.LogonTypeEnum". Error: "Unable to match the identifier name ${logon} to a valid enumerator name."`;
    }
    const level = values.runlevel ? unquote(values.runlevel) : "Limited";
    if (!["highest", "limited"].includes(level.toLowerCase())) {
      return `${label} : Cannot bind parameter 'RunLevel'. Cannot convert value "${level}" to type "Microsoft.PowerShell.Cmdletization.GeneratedTypes.ScheduledTask.RunLevelEnum". Error: "Unable to match the identifier name ${level} to a valid enumerator name."`;
    }
    return { type: PRINCIPAL_TYPE, object: { UserId: user, LogonType: logon, RunLevel: level.toLowerCase() === "highest" ? "Highest" : "Limited" } };
  }
  return { type: SETTINGS_TYPE, object: {} };
}

function triggerFrom(object: PsObject): ScheduledTask["trigger"] {
  return { kind: String(object.Kind) as "Daily" | "Weekly" | "Once" | "AtStartup", time: String(object.At), interval: Number(object.DaysInterval) || 1, days: String(object.DaysOfWeek || "").split(",").filter(Boolean) };
}

function tableOf(tasks: ScheduledTask[]) {
  const width = Math.max(8, ...tasks.map((task) => task.path.length)) + 2;
  const nameWidth = Math.max(8, ...tasks.map((task) => task.name.length)) + 2;
  return ["", `${padRight("TaskPath", width)}${padRight("TaskName", nameWidth)}State`, `${padRight("--------", width)}${padRight("--------", nameWidth)}-----`, ...tasks.map((task) => `${padRight(task.path, width)}${padRight(task.name, nameWidth)}Ready`)];
}

function noMatch(label: string, name: string) {
  return `${label} : No MSFT_ScheduledTask objects found with property 'TaskName' equal to '${name}'.  Verify the value of the property and retry.`;
}

function selectTasks(state: MachineState, label: string, values: Record<string, string>): ScheduledTask[] | string {
  const name = values.taskname ? unquote(values.taskname) : undefined;
  const folder = values.taskpath ? normalizeFolder(unquote(values.taskpath)) : undefined;
  const found = (state.tasks ?? []).filter((task) => (name === undefined || wildMatch(name, task.name)) && (folder === undefined || wildMatch(folder, task.path)));
  if (found.length === 0 && name !== undefined && !name.includes("*")) return noMatch(label, name);
  return found;
}

function infoLines(task: ScheduledTask, host: string, nowIso: string) {
  const next = nextRun(task, nowIso);
  const stamp = (iso: string) => dateText(iso);
  return [
    "",
    `LastRunTime        : ${stamp(task.lastRun ?? NEVER)}`,
    `LastTaskResult     : ${task.lastResult >>> 0}`,
    `NextRunTime        : ${next ? stamp(next) : ""}`,
    "NumberOfMissedRuns : 0",
    `TaskName           : ${task.name}`,
    `TaskPath           : ${task.path}`,
    `PSComputerName     : ${host === "" ? "" : ""}`,
  ];
}

function detailLines(task: ScheduledTask) {
  const trigger = task.trigger;
  return [
    "",
    `TaskPath    : ${task.path}`,
    `TaskName    : ${task.name}`,
    "State       : Ready",
    `Description : ${task.description}`,
    `Actions     : ${actionText(task)}`,
    `Triggers    : ${trigger ? `${trigger.kind}${trigger.kind === "AtStartup" ? "" : ` at ${clockText(trigger.time)}`}` : ""}`,
    `UserId      : ${task.user}`,
    `LogonType   : ${task.logon === "ServiceAccount" ? "ServiceAccount" : task.logon}`,
    `RunLevel    : ${task.runLevel}`,
  ];
}

export function runTaskCmdlet(state: MachineState, ctx: ShellContext, statement: string): Result {
  const nowIso = ctx.now.toISOString();
  const stages = splitPipes(statement);
  const assign = stages[0].match(/^\$([A-Za-z_]\w*)\s*=\s*([\s\S]*)$/);
  const head = assign ? assign[2].trim() : stages[0];
  const creator = runCreator(state, head);
  if (creator) {
    if (typeof creator === "string") return { state, lines: [creator] };
    if (!assign) return { state, lines: Object.entries(creator.object).map(([key, value]) => `${padRight(key, 18)}: ${value}`) };
    const next = structuredClone(state);
    next.psVars = { ...(next.psVars ?? {}) };
    for (const key of Object.keys(next.psVars)) if (key.toLowerCase() === assign[1].toLowerCase()) delete next.psVars[key];
    next.psVars[assign[1]] = { type: creator.type, items: [creator.object] };
    return { state: next, lines: [] };
  }
  const parsed = parseCmdlet(head);
  if (parsed.error) return { state, lines: [parsed.error] };
  const { cmdlet, label, values } = parsed;
  if (cmdlet === "get-winevent") {
    const max = values.maxevents === undefined ? undefined : Number(unquote(values.maxevents));
    return runGetWinEvent(state, values.logname ? unquote(values.logname) : undefined, max);
  }
  if (cmdlet === "register-scheduledtask") return register(state, parsed);
  const picked = selectTasks(state, label, values);
  if (typeof picked === "string") return { state, lines: [picked] };
  // A cmdlet that takes a task (Start-, Unregister-, Get-ScheduledTaskInfo) needs a name or a piped task.
  if (cmdlet !== "get-scheduledtask" && values.taskname === undefined) return { state, lines: [`${label} : Cannot process command because of one or more missing mandatory parameters: TaskName.`] };
  let current = state;
  let subject = picked;
  let lines: string[] = [];
  let mode = cmdlet;
  const apply = (name: string, tasks: ScheduledTask[]): string[] | null => {
    if (name === "get-scheduledtask") return tasks.length === 0 ? [] : tableOf(tasks);
    if (name === "start-scheduledtask") {
      for (const task of tasks) current = runTask(current, task.path, task.name, nowIso);
      return [];
    }
    if (name === "unregister-scheduledtask") {
      for (const task of tasks) current = remove(current, task);
      return [];
    }
    if (name === "get-scheduledtaskinfo") return tasks.flatMap((task) => infoLines(findTask(current, task.path, task.name) ?? task, current.hostname, nowIso));
    return null;
  };
  lines = apply(mode, subject) ?? [];
  for (const stage of stages.slice(1)) {
    const word = stage.trim().split(/\s+/)[0].toLowerCase();
    if (["start-scheduledtask", "unregister-scheduledtask", "get-scheduledtaskinfo"].includes(word)) {
      if (mode !== "get-scheduledtask") return { state, lines: [`${PS_LABELS[word]} : The input object cannot be bound to any parameters for the command.`] };
      if (subject.length === 0) return { state, lines };
      lines = apply(word, subject) ?? [];
      mode = word;
      continue;
    }
    if (["format-list", "fl"].includes(word) && mode === "get-scheduledtask") {
      lines = subject.flatMap((task) => detailLines(task));
      continue;
    }
    if (["format-table", "ft", "out-host", "out-default"].includes(word)) continue;
    return { state, lines: [`${stage.trim().split(/\s+/)[0]} : This simulator does not support that pipeline stage after a scheduled task. Use Format-List.`] };
  }
  subject = [];
  return { state: current, lines };
}

function register(state: MachineState, parsed: Parsed): Result {
  const { values, flags, label } = parsed;
  if (!values.taskname) return { state, lines: [`${label} : Cannot process command because of one or more missing mandatory parameters: TaskName.`] };
  const name = unquote(values.taskname);
  if (badName(name)) return { state, lines: [`${label} : The filename, directory name, or volume label syntax is incorrect.`] };
  const path = normalizeFolder(values.taskpath ? unquote(values.taskpath) : "");
  if (values.action === undefined) return { state, lines: [`${label} : Cannot process command because of one or more missing mandatory parameters: Action.`] };
  const action = psObject(state, values.action, ACTION_TYPE);
  if (typeof action === "string" || action === null) return { state, lines: [typeof action === "string" && action !== "bad" ? action : `${label} : Cannot bind parameter 'Action'. The value is not a scheduled task action. Create one with New-ScheduledTaskAction.`] };
  let trigger: ScheduledTask["trigger"] = null;
  if (values.trigger !== undefined) {
    const object = psObject(state, values.trigger, TRIGGER_TYPE);
    if (typeof object === "string" || object === null) return { state, lines: [typeof object === "string" && object !== "bad" ? object : `${label} : Cannot bind parameter 'Trigger'. The value is not a scheduled task trigger. Create one with New-ScheduledTaskTrigger.`] };
    trigger = triggerFrom(object);
  }
  let user = state.currentUser;
  let logonType = "";
  let runLevel: "Highest" | "Limited" = "Limited";
  if (values.principal !== undefined) {
    const object = psObject(state, values.principal, PRINCIPAL_TYPE);
    if (typeof object === "string" || object === null) return { state, lines: [typeof object === "string" && object !== "bad" ? object : `${label} : Cannot bind parameter 'Principal'. The value is not a scheduled task principal. Create one with New-ScheduledTaskPrincipal.`] };
    user = String(object.UserId);
    logonType = String(object.LogonType || "");
    runLevel = object.RunLevel === "Highest" ? "Highest" : "Limited";
  } else {
    if (values.user) user = unquote(values.user);
    if (values.runlevel) {
      const level = unquote(values.runlevel).toLowerCase();
      if (!["highest", "limited"].includes(level)) return { state, lines: [`${label} : Cannot bind parameter 'RunLevel'. Cannot convert value "${unquote(values.runlevel)}" to type "Microsoft.PowerShell.Cmdletization.GeneratedTypes.ScheduledTask.RunLevelEnum".`] };
      runLevel = level === "highest" ? "Highest" : "Limited";
    }
  }
  let logon: TaskLogon;
  let runAs: string;
  const service = serviceAccountOf(user);
  if (service) {
    logon = "ServiceAccount";
    runAs = service;
  } else {
    if (!accountKnown(state, user)) return { state, lines: [`${label} : No mapping between account names and security IDs was done.`] };
    runAs = accountLabel(state, user);
    const password = values.password ? unquote(values.password) : "";
    logon = password || ["password", "s4u"].includes(logonType.toLowerCase()) ? "Password" : "Interactive";
    if (["password"].includes(logonType.toLowerCase()) && !password && values.principal !== undefined) {
      return { state, lines: [`${label} : A password is required when a principal uses -LogonType Password. Register the task with -User and -Password, or use -LogonType S4U.`] };
    }
  }
  const existing = findTask(state, path, name);
  if (existing && !flags.has("force")) return { state, lines: [`${label} : Cannot create a file when that file already exists.`] };
  const task: ScheduledTask = {
    path,
    name,
    description: values.description ? unquote(values.description) : "",
    execute: String(action.Execute),
    arguments: String(action.Arguments ?? ""),
    trigger,
    user: runAs,
    logon,
    runLevel,
    lastRun: existing?.lastRun ?? null,
    lastResult: existing?.lastResult ?? NOT_YET_RUN,
  };
  return { state: store(state, task), lines: tableOf([task]) };
}

// ---------------------------------------------------------------- project checks

export function taskNamed(state: MachineState, path: string, name: string) {
  return findTask(state, path, name);
}

export function confirmedRun(state: MachineState, task: ScheduledTask) {
  const full = fullTaskName(task);
  return task.lastResult === 0 && state.taskHistory === true && (state.taskEvents ?? []).some((event) => event.id === 201 && event.result === 0 && event.task.toLowerCase() === full.toLowerCase());
}

export function eventsFor(state: MachineState, task: ScheduledTask): TaskEvent[] {
  return (state.taskEvents ?? []).filter((event) => event.task.toLowerCase() === fullTaskName(task).toLowerCase());
}
