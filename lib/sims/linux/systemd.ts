import { readDb } from "./accounts";
import { fail, ok, parse } from "./commands";
import type { Result } from "./commands";
import { CLOCK, blockedAt, lookup, normalize, parentOf, permits, resolve } from "./fs";
import type { FsNode, MachineState, SystemdState } from "./types";

/** systemctl and systemd-analyze verify for the simulated Ubuntu 24.04 server (systemd 255). Unit state lives in `state.systemd`; "enabled" is a real symbolic link in the file system, as it is on a real server. */

const ETC = "/etc/systemd/system";
const UNIT_DIRS = [ETC, "/run/systemd/system", "/usr/lib/systemd/system"];
const STAMP = CLOCK.toISOString();

type BaseUnit = { name: string; description: string; exec: string; type?: string; enabled: boolean; active: boolean; pid?: number; wantedBy?: string; alias?: string; reload?: boolean };

const BASE: BaseUnit[] = [
  { name: "ssh.service", description: "OpenBSD Secure Shell server", exec: "/usr/sbin/sshd -D $SSHD_OPTS", type: "notify", enabled: true, active: true, pid: 812, wantedBy: "multi-user.target", alias: "sshd.service", reload: true },
  { name: "cron.service", description: "Regular background program processing daemon", exec: "/usr/sbin/cron -f -P", enabled: true, active: true, pid: 790, wantedBy: "multi-user.target" },
  { name: "rsyslog.service", description: "System Logging Service", exec: "/usr/sbin/rsyslogd -n -iNONE", type: "notify", enabled: true, active: true, pid: 801, wantedBy: "multi-user.target" },
  { name: "cups.service", description: "CUPS Scheduler", exec: "/usr/sbin/cupsd -l", type: "simple", enabled: true, active: true, pid: 905, wantedBy: "multi-user.target" },
  { name: "systemd-timesyncd.service", description: "Network Time Synchronization", exec: "/usr/lib/systemd/systemd-timesyncd", type: "notify", enabled: true, active: true, pid: 655, wantedBy: "sysinit.target" },
  { name: "systemd-journald.service", description: "Journal Service", exec: "/usr/lib/systemd/systemd-journald", type: "notify", enabled: false, active: true, pid: 410 },
];

function unitText(unit: BaseUnit) {
  return [
    "[Unit]",
    `Description=${unit.description}`,
    "After=network.target",
    "",
    "[Service]",
    ...(unit.type && unit.type !== "simple" ? [`Type=${unit.type}`] : []),
    `ExecStart=${unit.exec}`,
    ...(unit.reload ? ["ExecReload=/bin/kill -HUP $MAINPID"] : []),
    "Restart=on-failure",
    ...(unit.wantedBy ? ["", "[Install]", `WantedBy=${unit.wantedBy}`, ...(unit.alias ? [`Alias=${unit.alias}`] : [])] : []),
    "",
  ].join("\n");
}

function put(state: MachineState, path: string, node: FsNode) {
  state.nodes[path] = node;
}

const dirNode = (): FsNode => ({ type: "dir", owner: "root", group: "root", mode: 0o755, mtime: STAMP });
const linkNode = (target: string): FsNode => ({ type: "link", owner: "root", group: "root", mode: 0o777, mtime: STAMP, target });

/** Adds the systemd directories, the packaged unit files and the services that are running on a fresh server. */
export function seedSystemd(state: MachineState) {
  if (state.systemd) return state.systemd;
  const systemd: SystemdState = { loaded: {}, active: {}, pids: {}, failure: {}, journal: {}, nextPid: 2400 };
  for (const dir of ["/etc/systemd", ETC, "/run/systemd", "/run/systemd/system", "/usr/lib/systemd", "/usr/lib/systemd/system"]) if (!state.nodes[dir]) put(state, dir, dirNode());
  put(state, `${ETC}/multi-user.target.wants`, dirNode());
  put(state, `${ETC}/sysinit.target.wants`, dirNode());
  for (const target of ["multi-user", "graphical", "rescue", "network-online", "sysinit"]) {
    put(state, `/usr/lib/systemd/system/${target}.target`, { type: "file", owner: "root", group: "root", mode: 0o644, mtime: STAMP, content: `[Unit]\nDescription=${target} target\n` });
  }
  put(state, `${ETC}/default.target`, linkNode("/usr/lib/systemd/system/multi-user.target"));
  for (const unit of BASE) {
    const file = `/usr/lib/systemd/system/${unit.name}`;
    const content = unitText(unit);
    put(state, file, { type: "file", owner: "root", group: "root", mode: 0o644, mtime: STAMP, content });
    systemd.loaded[unit.name] = content;
    systemd.active[unit.name] = unit.active ? "active" : "inactive";
    if (unit.pid) systemd.pids[unit.name] = unit.pid;
    systemd.journal[unit.name] = [`Started ${unit.name} - ${unit.description}.`];
    if (unit.enabled && unit.wantedBy) put(state, `${ETC}/${unit.wantedBy}.wants/${unit.name}`, linkNode(file));
    if (unit.enabled && unit.alias) put(state, `${ETC}/${unit.alias}`, linkNode(file));
  }
  state.systemd = systemd;
  return systemd;
}

/** Installs a packaged service that is enabled and running, the way a project's seed adds one (for example nginx). Its journal starts empty, so project checks can see the learner's own starts. */
export function addService(state: MachineState, unit: string, description: string, exec: string, pid: number) {
  const systemd = seedSystemd(state);
  const name = `${unit}.service`;
  const file = `/usr/lib/systemd/system/${name}`;
  const content = unitText({ name, description, exec, type: "forking", enabled: true, active: true, pid, wantedBy: "multi-user.target", reload: true });
  put(state, file, { type: "file", owner: "root", group: "root", mode: 0o644, mtime: STAMP, content });
  put(state, `${ETC}/multi-user.target.wants/${name}`, linkNode(file));
  systemd.loaded[name] = content;
  systemd.active[name] = "active";
  systemd.pids[name] = pid;
  systemd.journal[name] = [];
}

// ---- unit files --------------------------------------------------------------------------------

export type ParsedLine = { section: string; key: string; value: string; line: number };
export type ParsedUnit = { lines: ParsedLine[]; problems: { line: number; text: string }[] };

const KNOWN: Record<string, string[]> = {
  Unit: ["Description", "Documentation", "Requires", "Wants", "BindsTo", "PartOf", "Requisite", "Conflicts", "Before", "After", "OnFailure", "ConditionPathExists", "ConditionFileNotEmpty", "AssertPathExists", "StartLimitIntervalSec", "StartLimitBurst"],
  Service: [
    "Type", "ExecStart", "ExecStartPre", "ExecStartPost", "ExecStop", "ExecReload", "Restart", "RestartSec", "User", "Group", "WorkingDirectory", "Environment", "EnvironmentFile",
    "KillMode", "KillSignal", "TimeoutStartSec", "TimeoutStopSec", "RemainAfterExit", "PIDFile", "StandardOutput", "StandardError", "SyslogIdentifier", "LimitNOFILE", "NoNewPrivileges",
    "PrivateTmp", "ProtectSystem", "ProtectHome", "RuntimeDirectory", "RuntimeDirectoryMode", "UMask", "RestartPreventExitStatus", "SuccessExitStatus", "MemoryMax", "CPUQuota",
  ],
  Install: ["WantedBy", "RequiredBy", "Also", "Alias", "DefaultInstance"],
};

export function parseUnit(text: string): ParsedUnit {
  const lines: ParsedLine[] = [];
  const problems: ParsedUnit["problems"] = [];
  let section = "";
  let known = true;
  text.split("\n").forEach((raw, index) => {
    const line = raw.trim();
    const number = index + 1;
    if (!line || line.startsWith("#") || line.startsWith(";")) return;
    const header = /^\[(.*)\]$/.exec(line);
    if (header) {
      section = header[1];
      known = section in KNOWN;
      if (!known) problems.push({ line: number, text: `Unknown section '${section}'. Ignoring.` });
      return;
    }
    if (!section) {
      problems.push({ line: number, text: "Assignment outside of section. Ignoring." });
      return;
    }
    const eq = line.indexOf("=");
    if (eq === -1) {
      if (known) problems.push({ line: number, text: "Missing '=', ignoring line." });
      return;
    }
    const key = line.slice(0, eq).trim();
    if (known && !KNOWN[section].includes(key)) {
      problems.push({ line: number, text: `Unknown key name '${key}' in section '${section}', ignoring.` });
      return;
    }
    if (known) lines.push({ section, key, value: line.slice(eq + 1).trim(), line: number });
  });
  return { lines, problems };
}

export const settings = (unit: ParsedUnit, section: string, key: string) => unit.lines.filter((l) => l.section === section && l.key === key);
export const setting = (unit: ParsedUnit, section: string, key: string) => settings(unit, section, key).pop()?.value;

/** The first word of a command line, without systemd's prefix characters (`-`, `@`, `+`, `!`, `:`). */
function commandPath(value: string) {
  return value.replace(/^[-@+!:]+/, "").split(/\s+/)[0] ?? "";
}

type Found = { name: string; path: string; node: Extract<FsNode, { type: "file" }> } | { name: string; masked: true } | null;

const withSuffix = (name: string) => (/\.(service|target|socket|timer|mount|path)$/.test(name) ? name : `${name}.service`);

/** Finds a unit file the way systemd searches: /etc, then /run, then /usr/lib, and follows names given with Alias=. */
export function findUnit(state: MachineState, given: string): Found {
  const name = withSuffix(given);
  for (const dir of UNIT_DIRS) {
    const node = state.nodes[`${dir}/${name}`];
    if (!node) continue;
    if (node.type === "link" && node.target === "/dev/null") return { name, masked: true };
    const real = lookup(state, `${dir}/${name}`);
    if (real?.node.type === "file") return { name: real.path.split("/").pop() ?? name, path: real.path, node: real.node };
  }
  for (const dir of UNIT_DIRS) {
    for (const [path, node] of Object.entries(state.nodes)) {
      if (node.type !== "file" || parentOf(path) !== dir) continue;
      if (parseUnit(node.content).lines.some((l) => l.section === "Install" && l.key === "Alias" && l.value.split(/\s+/).includes(name))) return { name: path.split("/").pop() ?? name, path, node };
    }
  }
  return null;
}

/** The target's wants directory entry that makes a unit start at boot, if there is one. */
function enabledLinks(state: MachineState, found: { name: string; path: string; node: Extract<FsNode, { type: "file" }> }) {
  const unit = parseUnit(found.node.content);
  const targets = [...settings(unit, "Install", "WantedBy"), ...settings(unit, "Install", "RequiredBy")].flatMap((l) => l.value.split(/\s+/)).filter(Boolean);
  return targets.map((target) => `${ETC}/${target}.${settings(unit, "Install", "RequiredBy").some((l) => l.value.split(/\s+/).includes(target)) ? "requires" : "wants"}/${found.name}`);
}

type Enablement = "enabled" | "disabled" | "static" | "masked";

export function enablement(state: MachineState, given: string): Enablement | null {
  const found = findUnit(state, given);
  if (!found) return null;
  if ("masked" in found) return "masked";
  const unit = parseUnit(found.node.content);
  const wanted = settings(unit, "Install", "WantedBy").length + settings(unit, "Install", "RequiredBy").length;
  if (!wanted) return "static";
  return enabledLinks(state, found).some((link) => state.nodes[link]) ? "enabled" : "disabled";
}

// ---- state --------------------------------------------------------------------------------------

const DATE = "Dec 16 08:30:00";
const journal = (state: MachineState, name: string, line: string) => {
  const sys = state.systemd!;
  (sys.journal[name] ??= []).push(line);
  if (sys.journal[name].length > 10) sys.journal[name].shift();
};

/** Loads a unit file into memory the first time systemd is asked about it. Returns a warning when the file changed since it was loaded. */
function load(state: MachineState, found: { name: string; node: Extract<FsNode, { type: "file" }> }) {
  const sys = state.systemd!;
  if (sys.loaded[found.name] === undefined) sys.loaded[found.name] = found.node.content;
  return sys.loaded[found.name] !== found.node.content ? `Warning: The unit file, source configuration file or drop-ins of ${found.name} changed on disk. Run 'systemctl daemon-reload' to reload units.\n` : "";
}

const denied = (state: MachineState, message: string): Result | null => (state.user === "root" ? null : fail(`${message}: Interactive authentication required.\n`, 1));
const deniedStart = (state: MachineState, verb: string, name: string): Result | null =>
  state.user === "root" ? null : fail(`Failed to ${verb} ${name}: Interactive authentication required.\nSee system logs and 'systemctl status ${name}' for details.\n`, 1);

/** Starts a unit: works out whether its process could really run, and sets the state to active or failed. */
function startUnit(state: MachineState, given: string, depth = 0): Result {
  const sys = state.systemd!;
  const found = findUnit(state, given);
  const shown = withSuffix(given);
  if (!found) return fail(`Failed to start ${shown}: Unit ${shown} not found.\n`, 5);
  if ("masked" in found) return fail(`Failed to start ${found.name}: Unit ${found.name} is masked.\n`, 1);
  const warning = load(state, found);
  const text = sys.loaded[found.name];
  const unit = parseUnit(text);
  const name = found.name;
  if (!name.endsWith(".service")) return { out: "", err: warning, code: 0 };
  const exec = setting(unit, "Service", "ExecStart");
  const description = setting(unit, "Unit", "Description") ?? name;
  if (!exec || !commandPath(exec).startsWith("/")) return { out: "", err: `${warning}Failed to start ${name}: Unit ${name} has a bad unit file setting.\nSee system logs and 'systemctl status ${name}' for details.\n`, code: 1 };
  if (sys.active[name] === "active") return { out: "", err: warning, code: 0 };
  // Dependencies: Requires= and Wants= pull other services in.
  for (const [key, strong] of [["Requires", true], ["Wants", false]] as const) {
    for (const dep of settings(unit, "Unit", key).flatMap((l) => l.value.split(/\s+/)).filter((d) => d.endsWith(".service") && depth < 4)) {
      const other = findUnit(state, dep);
      if (!other || "masked" in other) {
        if (strong) return { out: "", err: `${warning}A dependency job for ${name} failed. See 'journalctl -xe' for details.\n`, code: 1 };
        continue;
      }
      if (sys.active[other.name] !== "active") {
        const res = startUnit(state, dep, depth + 1);
        if (res.code !== 0 && strong) return { out: "", err: `${warning}A dependency job for ${name} failed. See 'journalctl -xe' for details.\n`, code: 1 };
      }
    }
  }
  const fromPackage = found.path.startsWith("/usr/lib/");
  const user = setting(unit, "Service", "User") ?? "root";
  const account = readDb(state).passwd.find((u) => u.name === user || String(u.uid) === user);
  const workdir = setting(unit, "Service", "WorkingDirectory");
  const path = commandPath(exec);
  const program = state.nodes[normalize(path)];
  let problem: { status: string; reason: string; log: string[] } | null = null;
  const pid = ++sys.nextPid;
  if (!fromPackage) {
    const as: MachineState = { ...state, user: account?.name ?? "root" };
    if (!account) problem = { status: "217/USER", reason: `Failed to determine user credentials: No such process`, log: [`${name}: Failed to determine user credentials: No such process`, `${name}: Failed at step USER spawning ${path}: No such process`] };
    else if (workdir && workdir !== "~" && state.nodes[normalize(workdir)]?.type !== "dir") problem = { status: "200/CHDIR", reason: "", log: [`${name}: Changing to the requested working directory failed: No such file or directory`, `${name}: Failed at step CHDIR spawning ${path}: No such file or directory`] };
    else if (!program || program.type !== "file") problem = { status: "203/EXEC", reason: "", log: [`${name}: Unable to locate executable '${path}': No such file or directory`, `${name}: Failed at step EXEC spawning ${path}: No such file or directory`] };
    else if (blockedAt(as, path) || !permits(as, program, 1)) problem = { status: "203/EXEC", reason: "", log: [`${name}: Failed to execute ${path}: Permission denied`, `${name}: Failed at step EXEC spawning ${path}: Permission denied`] };
  }
  journal(state, name, `Started ${name} - ${description}.`);
  if (problem) {
    sys.active[name] = "failed";
    sys.failure[name] = { status: problem.status, exec: `${path}`, pid };
    for (const entry of problem.log) journal(state, name, `@${pid}:${entry}`);
    journal(state, name, `${name}: Main process exited, code=exited, status=${problem.status}`);
    journal(state, name, `${name}: Failed with result 'exit-code'.`);
    return { out: "", err: `${warning}Job for ${name} failed because the control process exited with error code.\nSee "systemctl status ${name}" and "journalctl -xeu ${name}" for details.\n`, code: 1 };
  }
  sys.active[name] = "active";
  sys.pids[name] = pid;
  delete sys.failure[name];
  return { out: "", err: warning, code: 0 };
}

function stopUnit(state: MachineState, given: string): Result {
  const sys = state.systemd!;
  const found = findUnit(state, given);
  const shown = withSuffix(given);
  if (!found || "masked" in found) return fail(`Failed to stop ${shown}: Unit ${shown} not loaded.\n`, 5);
  const warning = load(state, found);
  if (sys.active[found.name] === "active") {
    sys.active[found.name] = "inactive";
    delete sys.pids[found.name];
    const description = setting(parseUnit(sys.loaded[found.name]), "Unit", "Description") ?? found.name;
    journal(state, found.name, `Stopping ${found.name} - ${description}...`);
    journal(state, found.name, `Stopped ${found.name} - ${description}.`);
  }
  return { out: "", err: warning, code: 0 };
}

// ---- systemctl ----------------------------------------------------------------------------------

const UNSUPPORTED = (verb: string) => fail(`systemctl: '${verb}' is not simulated in this lab.\n`, 1);

function describeUnit(state: MachineState, name: string) {
  const found = findUnit(state, name);
  if (!found || "masked" in found) return name;
  return setting(parseUnit(state.systemd!.loaded[found.name] ?? found.node.content), "Unit", "Description") ?? found.name;
}

function statusOf(state: MachineState, given: string): Result {
  const sys = state.systemd!;
  const found = findUnit(state, given);
  const shown = withSuffix(given);
  if (!found) return fail(`Unit ${shown} could not be found.\n`, 4);
  if ("masked" in found) {
    return { out: `○ ${found.name}\n     Loaded: masked (Reason: Unit ${found.name} is masked.)\n     Active: inactive (dead)\n`, err: "", code: 3 };
  }
  const warning = load(state, found);
  const text = sys.loaded[found.name];
  const unit = parseUnit(text);
  const description = setting(unit, "Unit", "Description") ?? found.name;
  const active = sys.active[found.name] ?? "inactive";
  const state2 = enablement(state, found.name) ?? "disabled";
  const dot = active === "active" ? "●" : active === "failed" ? "×" : "○";
  const lines = [`${dot} ${found.name} - ${description}`, `     Loaded: loaded (${found.path}; ${state2}; preset: enabled)`];
  const failure = sys.failure[found.name];
  if (active === "active") {
    const exec = setting(unit, "Service", "ExecStart") ?? "";
    const command = commandPath(exec);
    const pid = sys.pids[found.name];
    lines.push("     Active: active (running) since Wed 2026-12-16 08:30:00 UTC; 3s ago", `   Main PID: ${pid} (${command.split("/").pop()?.slice(0, 15) ?? ""})`, "      Tasks: 1 (limit: 4557)", "     Memory: 1.4M (peak: 1.6M)", "        CPU: 6ms", `     CGroup: /system.slice/${found.name}`, `             └─${pid} ${exec.replace(/^[-@+!:]+/, "")}`);
  } else if (active === "failed") {
    lines.push(`     Active: failed (Result: exit-code) since Wed 2026-12-16 08:30:00 UTC; 3s ago`, `    Process: ${failure?.pid} ExecStart=${setting(unit, "Service", "ExecStart") ?? ""} (code=exited, status=${failure?.status ?? "1/FAILURE"})`, `   Main PID: ${failure?.pid} (code=exited, status=${failure?.status ?? "1/FAILURE"})`, "        CPU: 1ms");
  } else lines.push("     Active: inactive (dead)");
  const entries = sys.journal[found.name] ?? [];
  const tail = entries.map((entry) => {
    const spawned = /^@(\d+):(.*)$/.exec(entry);
    if (spawned) return `${DATE} ${state.hostname} (${(commandPath(setting(unit, "Service", "ExecStart") ?? "").split("/").pop() ?? "").slice(0, 8)})[${spawned[1]}]: ${spawned[2]}`;
    return `${DATE} ${state.hostname} systemd[1]: ${entry}`;
  });
  return { out: `${warning}${lines.join("\n")}\n${tail.length ? `\n${tail.join("\n")}\n` : ""}`, err: "", code: active === "active" ? 0 : 3 };
}

function table(rows: string[][]) {
  const widths = rows[0].map((_, col) => Math.max(...rows.map((r) => r[col].length)));
  return rows.map((r) => r.map((cell, col) => (col === r.length - 1 ? cell : cell.padEnd(widths[col]))).join(" ")).join("\n");
}

function allUnits(state: MachineState) {
  const names = new Set<string>();
  for (const dir of UNIT_DIRS) {
    for (const path of Object.keys(state.nodes)) {
      const node = state.nodes[path];
      if (parentOf(path) === dir && path.endsWith(".service") && node.type === "file") names.add(path.split("/").pop()!);
    }
  }
  return [...names].sort();
}

const LEGEND = "\nLegend: LOAD   → Reflects whether the unit definition was properly loaded.\n        ACTIVE → The high-level unit activation state, i.e. generalization of SUB.\n        SUB    → The low-level unit activation state, values depend on unit type.\n";

function listUnits(state: MachineState, opts: { failed: boolean; all: boolean; type: string | null }): Result {
  const sys = state.systemd!;
  if (opts.type && opts.type !== "service") return ok("  UNIT LOAD ACTIVE SUB DESCRIPTION\n0 loaded units listed.\n");
  const rows: string[][] = [["UNIT", "LOAD", "ACTIVE", "SUB", "DESCRIPTION"]];
  let count = 0;
  for (const name of allUnits(state)) {
    const active = sys.active[name];
    if (!active) continue;
    if (opts.failed ? active !== "failed" : !opts.all && active !== "active") continue;
    const sub = active === "active" ? "running" : active === "failed" ? "failed" : "dead";
    rows.push([`${active === "failed" ? "●" : " "} ${name}`, "loaded", active, sub, describeUnit(state, name)]);
    count += 1;
  }
  if (!count) return ok(`  UNIT LOAD ACTIVE SUB DESCRIPTION\n0 loaded units listed.\n`);
  const tail = opts.failed || opts.all ? "" : "Pass --all to see loaded but inactive units, too.\nTo show all installed unit files use 'systemctl list-unit-files'.\n";
  return ok(`${table(rows)}\n${LEGEND}\n${count} loaded units listed. ${tail}`.replace(/units listed\. $/, "units listed.\n"));
}

function listUnitFiles(state: MachineState, opts: { type: string | null; filter: string | null }): Result {
  if (opts.type && opts.type !== "service") return ok("UNIT FILE STATE PRESET\n\n0 unit files listed.\n");
  const rows: string[][] = [["UNIT FILE", "STATE", "PRESET"]];
  for (const name of allUnits(state)) {
    const st = enablement(state, name) ?? "disabled";
    if (opts.filter && opts.filter !== st) continue;
    rows.push([name, st, st === "masked" ? "enabled" : "enabled"]);
  }
  return ok(`${table(rows)}\n\n${rows.length - 1} unit files listed.\n`);
}

function showProps(state: MachineState, given: string, wanted: string[], value: boolean): Result {
  const sys = state.systemd!;
  const found = findUnit(state, given);
  const name = found && !("masked" in found) ? found.name : withSuffix(given);
  const real = found && !("masked" in found) ? found : null;
  const unit = real ? parseUnit(sys.loaded[real.name] ?? real.node.content) : null;
  const props: Record<string, string> = {
    Id: name,
    LoadState: found ? ("masked" in found ? "masked" : "loaded") : "not-found",
    ActiveState: sys.active[name] ?? "inactive",
    SubState: sys.active[name] === "active" ? "running" : sys.active[name] === "failed" ? "failed" : "dead",
    MainPID: String(sys.pids[name] ?? 0),
    FragmentPath: real?.path ?? "",
    UnitFileState: enablement(state, name) ?? "",
    Description: unit ? setting(unit, "Unit", "Description") ?? name : name,
    User: unit ? setting(unit, "Service", "User") ?? "" : "",
  };
  const keys = wanted.length ? wanted : Object.keys(props);
  let out = "";
  for (const key of keys) {
    if (!(key in props)) continue;
    out += value ? `${props[key]}\n` : `${key}=${props[key]}\n`;
  }
  return ok(out);
}

const TARGETS = ["multi-user.target", "graphical.target", "rescue.target", "emergency.target"];

export function runSystemctl(state: MachineState, args: string[]): Result {
  seedSystemd(state);
  const sys = state.systemd!;
  const words: string[] = [];
  const opts = { now: false, failed: false, all: false, quiet: false, type: null as string | null, state: null as string | null, value: false, props: [] as string[] };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--now") opts.now = true;
    else if (arg === "--failed") opts.failed = true;
    else if (arg === "--all" || arg === "-a") opts.all = true;
    else if (arg === "--quiet" || arg === "-q") opts.quiet = true;
    else if (arg === "--value") opts.value = true;
    else if (arg === "--no-pager" || arg === "-l" || arg === "--full" || arg === "--no-legend" || arg === "--system") continue;
    else if (arg === "--version") return ok("systemd 255 (255.4-1ubuntu8.4)\n+PAM +AUDIT +SELINUX +APPARMOR +IMA +SMACK +SECCOMP +GCRYPT -GNUTLS +OPENSSL +ACL +BLKID +CURL +ELFUTILS +FIDO2 +IDN2 -IDN +IPTC +KMOD +LIBCRYPTSETUP +LIBFDISK +PCRE2 -PWQUALITY +P11KIT +QRENCODE +TPM2 +BZIP2 +LZ4 +XZ +ZLIB +ZSTD -BPF_FRAMEWORK -XKBCOMMON +UTMP +SYSVINIT default-hierarchy=unified\n");
    else if (arg === "-t" || arg === "--type") opts.type = args[++i] ?? null;
    else if (arg.startsWith("--type=")) opts.type = arg.slice(7);
    else if (arg.startsWith("--state=")) opts.state = arg.slice(8);
    else if (arg === "-p" || arg === "--property") opts.props.push(...(args[++i] ?? "").split(","));
    else if (arg.startsWith("--property=")) opts.props.push(...arg.slice(11).split(","));
    else if (arg.startsWith("-p") && arg.length > 2) opts.props.push(...arg.slice(2).split(","));
    else if (arg.startsWith("-")) return fail(`systemctl: unrecognized option '${arg}'\n`, 1);
    else words.push(arg);
  }
  if (opts.failed && !words.length) words.push("list-units");
  const [verb, ...units] = words;
  if (!verb) return listUnits(state, { failed: false, all: opts.all, type: opts.type });
  const eachUnit = (body: (name: string) => Result) => {
    if (!units.length) return fail(`Too few arguments.\n`, 1);
    let out = "";
    let err = "";
    let code = 0;
    for (const unit of units) {
      const res = body(unit);
      out += res.out;
      err += res.err;
      if (res.code && (!code || verb === "status")) code = res.code;
    }
    return { out, err, code };
  };
  switch (verb) {
    case "list-units":
      return listUnits(state, { failed: opts.failed, all: opts.all, type: opts.type });
    case "list-unit-files":
      return listUnitFiles(state, { type: opts.type, filter: opts.state });
    case "status":
      if (!units.length) return UNSUPPORTED("status without a unit name");
      return eachUnit((name) => statusOf(state, name));
    case "is-active":
      return eachUnit((name) => {
        const found = findUnit(state, name);
        const active = found && !("masked" in found) ? sys.active[found.name] ?? "inactive" : "inactive";
        return { out: opts.quiet ? "" : `${active}\n`, err: "", code: active === "active" ? 0 : 3 };
      });
    case "is-failed":
      return eachUnit((name) => {
        const found = findUnit(state, name);
        const active = found && !("masked" in found) ? sys.active[found.name] ?? "inactive" : "inactive";
        return { out: opts.quiet ? "" : `${active}\n`, err: "", code: active === "failed" ? 0 : 1 };
      });
    case "is-enabled":
      return eachUnit((name) => {
        const st = enablement(state, name);
        if (!st) return fail(`Failed to get unit file state for ${withSuffix(name)}: No such file or directory\n`, 1);
        return { out: opts.quiet ? "" : `${st}\n`, err: "", code: st === "enabled" || st === "static" ? 0 : 1 };
      });
    case "cat":
      return eachUnit((name) => {
        const found = findUnit(state, name);
        if (!found) return fail(`No files found for ${withSuffix(name)}.\n`, 1);
        if ("masked" in found) return ok(`# ${ETC}/${found.name}\n# Unit ${found.name} is masked.\n`);
        return ok(`# ${found.path}\n${found.node.content}`);
      });
    case "show":
      if (!units.length) return UNSUPPORTED("show without a unit name");
      return showProps(state, units[0], opts.props, opts.value);
    case "daemon-reload": {
      const no = denied(state, "Failed to reload daemon");
      if (no) return no;
      for (const name of Object.keys(sys.loaded)) {
        const found = findUnit(state, name);
        if (found && !("masked" in found)) sys.loaded[name] = found.node.content;
        else if (!sys.active[name] || sys.active[name] === "inactive") delete sys.loaded[name];
      }
      return ok();
    }
    case "reset-failed": {
      const no = denied(state, "Failed to reset failed state of unit");
      if (no) return no;
      for (const name of Object.keys(sys.active)) if (sys.active[name] === "failed" && (!units.length || units.map(withSuffix).includes(name))) { sys.active[name] = "inactive"; delete sys.failure[name]; }
      return ok();
    }
    case "start":
    case "stop":
    case "restart":
    case "try-restart":
    case "reload":
    case "reload-or-restart": {
      if (!units.length) return fail("Too few arguments.\n", 1);
      const verbName = verb.startsWith("reload") && verb !== "reload-or-restart" ? "reload" : verb === "try-restart" ? "restart" : verb === "reload-or-restart" ? "reload" : verb;
      const no = deniedStart(state, verbName, withSuffix(units[0]));
      if (no) return no;
      return eachUnit((name) => {
        const found = findUnit(state, name);
        if (verb === "start") return startUnit(state, name);
        if (verb === "stop") return stopUnit(state, name);
        if (!found) return fail(`Failed to ${verbName} ${withSuffix(name)}: Unit ${withSuffix(name)} not found.\n`, 5);
        if ("masked" in found) return fail(`Failed to ${verbName} ${found.name}: Unit ${found.name} is masked.\n`, 1);
        const running = sys.active[found.name] === "active";
        const reloadable = !!setting(parseUnit(found.node.content), "Service", "ExecReload");
        if (verb === "try-restart" && !running) return ok();
        if (verb === "reload" || verb === "reload-or-restart") {
          if (!running && verb === "reload") return fail(`Failed to reload ${found.name}: Job type reload is not applicable for unit ${found.name}.\n`, 1);
          if (running && reloadable) {
            const warning = load(state, found);
            journal(state, found.name, `Reloading ${found.name} - ${describeUnit(state, found.name)}...`);
            journal(state, found.name, `Reloaded ${found.name} - ${describeUnit(state, found.name)}.`);
            return { out: "", err: warning, code: 0 };
          }
          if (verb === "reload") return fail(`Failed to reload ${found.name}: Job type reload is not applicable for unit ${found.name}.\n`, 1);
        }
        const stopped = stopUnit(state, name);
        const started = startUnit(state, name);
        return { out: "", err: stopped.err.replace(started.err, "") + started.err, code: started.code };
      });
    }
    case "enable":
    case "disable":
    case "mask":
    case "unmask": {
      if (!units.length) return fail("Too few arguments.\n", 1);
      const no = denied(state, `Failed to ${verb}${verb === "mask" || verb === "unmask" ? " unit" : " unit"}`);
      if (no) return no;
      let out = "";
      let err = "";
      let code = 0;
      for (const name of units) {
        const found = findUnit(state, name);
        const shown = withSuffix(name);
        if (verb === "mask") {
          const link = `${ETC}/${found && !("masked" in found) ? found.name : shown}`;
          if (state.nodes[link]?.type === "link" && (state.nodes[link] as { target: string }).target === "/dev/null") continue;
          if (state.nodes[link]) {
            err += `Failed to mask unit: File ${link} already exists.\n`;
            code = 1;
            continue;
          }
          state.nodes[link] = linkNode("/dev/null");
          out += `Created symlink ${link} → /dev/null.\n`;
          if (opts.now) stopUnit(state, name);
          continue;
        }
        if (verb === "unmask") {
          const link = `${ETC}/${shown}`;
          if (state.nodes[link]?.type === "link" && (state.nodes[link] as { target: string }).target === "/dev/null") {
            delete state.nodes[link];
            out += `Removed "${link}".\n`;
          }
          continue;
        }
        if (!found) {
          err += `Failed to ${verb} unit: Unit file ${shown} does not exist.\n`;
          code = 1;
          continue;
        }
        if ("masked" in found) {
          err += `Failed to ${verb} unit: Unit file ${ETC}/${found.name} is masked.\n`;
          code = 1;
          continue;
        }
        const links = enabledLinks(state, found);
        if (verb === "enable") {
          if (!links.length) {
            out += "The unit files have no installation config (WantedBy=, RequiredBy=, UpheldBy=,\nAlso=, or Alias= settings in the [Install] section, and DefaultInstance= for\ntemplate units). This means they are not meant to be enabled or disabled using systemctl.\n \nPossible reasons for having these kinds of units are:\n• A unit may be statically enabled by being symlinked from another unit's\n  .wants/, .requires/, or .upholds/ directory.\n• A unit's purpose may be to act as a helper for some other unit which has\n  a requirement dependency on it.\n• A unit may be started when needed via activation (socket, path, timer,\n  D-Bus, udev, scripted systemctl call, ...).\n• In case of template units, the unit is meant to be enabled with some\n  instance name specified.\n";
          }
          for (const link of links) {
            if (state.nodes[link]) continue;
            if (!state.nodes[parentOf(link)]) state.nodes[parentOf(link)] = dirNode();
            state.nodes[link] = linkNode(found.path);
            out += `Created symlink ${link} → ${found.path}.\n`;
          }
          if (opts.now) {
            const res = startUnit(state, name);
            err += res.err;
            if (res.code) code = res.code;
          }
        } else {
          for (const link of links) {
            if (!state.nodes[link]) continue;
            delete state.nodes[link];
            out += `Removed "${link}".\n`;
          }
          if (opts.now) {
            const res = stopUnit(state, name);
            err += res.err;
          }
        }
      }
      return { out, err, code };
    }
    case "get-default": {
      const link = state.nodes[`${ETC}/default.target`];
      return ok(`${link?.type === "link" ? link.target.split("/").pop() : "multi-user.target"}\n`);
    }
    case "set-default": {
      const no = denied(state, "Failed to set default target");
      if (no) return no;
      const target = units[0] ? (units[0].endsWith(".target") ? units[0] : `${units[0]}.target`) : "";
      if (!TARGETS.includes(target)) return fail(`Failed to set default target: Unit file ${target || "(null)"} does not exist.\n`, 1);
      const path = `/usr/lib/systemd/system/${target}`;
      if (!state.nodes[path]) state.nodes[path] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: STAMP, content: `[Unit]\nDescription=${target}\n` };
      const had = state.nodes[`${ETC}/default.target`];
      const out = had ? `Removed "${ETC}/default.target".\n` : "";
      state.nodes[`${ETC}/default.target`] = linkNode(path);
      return ok(`${out}Created symlink ${ETC}/default.target → ${path}.\n`);
    }
    default:
      return UNSUPPORTED(verb);
  }
}

// ---- systemd-analyze ----------------------------------------------------------------------------

export function runSystemdAnalyze(state: MachineState, args: string[]): Result {
  seedSystemd(state);
  const { flags, operands } = parse(args);
  for (const flag of flags) if (!["no-pager", "man", "user", "system"].includes(flag)) return fail(`systemd-analyze: unrecognized option '${flag.length === 1 ? "-" : "--"}${flag}'\n`, 1);
  const [verb, ...files] = operands;
  if (verb !== "verify") return fail(`systemd-analyze: '${verb ?? ""}' is not simulated in this lab. Only 'verify' is available.\n`, 1);
  if (!files.length) return fail("Too few arguments.\n", 1);
  let err = "";
  let code = 0;
  for (const given of files) {
    const path = resolve(state, given);
    const found = lookup(state, path);
    if (!found || found.node.type !== "file") {
      err += `Failed to load ${path.split("/").pop()}: No such file or directory\n`;
      code = 1;
      continue;
    }
    const name = path.split("/").pop() ?? path;
    const unit = parseUnit(found.node.content);
    for (const problem of unit.problems) err += `${path}:${problem.line}: ${problem.text}\n`;
    if (unit.problems.length) code = 1;
    if (!name.endsWith(".service")) continue;
    const execs = settings(unit, "Service", "ExecStart");
    if (!execs.length) {
      err += `${name}: Service has no ExecStart=, ExecStop=, or SuccessAction=. Refusing.\n`;
      code = 1;
      continue;
    }
    for (const exec of execs) {
      const command = commandPath(exec.value);
      if (!command.startsWith("/")) {
        err += `${path}:${exec.line}: Neither a valid executable name nor an absolute path: ${command}\n${name}: Command ${command} is not executable: Invalid argument\n`;
        code = 1;
        continue;
      }
      const program = state.nodes[normalize(command)];
      if (!program) {
        err += `${name}: Command ${command} is not executable: No such file or directory\n`;
        code = 1;
      } else if (program.type === "file" && (program.mode & 0o111) === 0) {
        err += `${name}: Command ${command} is not executable: Permission denied\n`;
        code = 1;
      }
    }
  }
  return { out: "", err, code };
}
