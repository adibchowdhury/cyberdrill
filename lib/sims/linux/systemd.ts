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
  Unit: ["Description", "Documentation", "Requires", "Wants", "BindsTo", "PartOf", "Requisite", "Conflicts", "Before", "After", "OnFailure", "ConditionPathExists", "ConditionFileNotEmpty", "AssertPathExists", "StartLimitIntervalSec", "StartLimitBurst", "Upholds"],
  Service: [
    "Type", "ExecStart", "ExecStartPre", "ExecStartPost", "ExecStop", "ExecReload", "Restart", "RestartSec", "User", "Group", "WorkingDirectory", "Environment", "EnvironmentFile",
    "KillMode", "KillSignal", "TimeoutStartSec", "TimeoutStopSec", "RemainAfterExit", "PIDFile", "StandardOutput", "StandardError", "SyslogIdentifier", "LimitNOFILE", "NoNewPrivileges",
    "PrivateTmp", "ProtectSystem", "ProtectHome", "RuntimeDirectory", "RuntimeDirectoryMode", "UMask", "RestartPreventExitStatus", "SuccessExitStatus", "MemoryMax", "CPUQuota", "PrivateDevices", "ReadWritePaths", "ReadOnlyPaths", "CapabilityBoundingSet", "RestrictAddressFamilies", "TasksMax", "DynamicUser", "ProtectKernelTunables", "ProtectControlGroups", "StateDirectory", "LogsDirectory",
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

/** The values of a key in order. An empty assignment (`ExecStart=`) clears everything set before it, as in a drop-in. */
export const settings = (unit: ParsedUnit, section: string, key: string) => {
  const all = unit.lines.filter((l) => l.section === section && l.key === key);
  let start = 0;
  all.forEach((l, i) => {
    if (l.value === "") start = i + 1;
  });
  return all.slice(start);
};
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

/** The drop-in files of a unit, in the order systemd reads them: by file name, with /etc replacing /run replacing /usr/lib for the same name. */
export function dropIns(state: MachineState, name: string) {
  const byFile = new Map<string, { path: string; content: string }>();
  for (const dir of [...UNIT_DIRS].reverse()) {
    const folder = `${dir}/${name}.d`;
    for (const [path, node] of Object.entries(state.nodes)) {
      if (node.type === "file" && parentOf(path) === folder && path.endsWith(".conf")) byFile.set(path.split("/").pop()!, { path, content: node.content });
    }
  }
  return [...byFile.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, value]) => value);
}

/** The unit as systemd reads it: the unit file followed by every drop-in. */
export function mergedText(state: MachineState, name: string, content: string) {
  return dropIns(state, name).reduce((text, drop) => `${text.endsWith("\n") ? text : `${text}\n`}\n${drop.content}`, content);
}

/** Why systemd would refuse to load the unit, or null. */
function badSetting(unit: ParsedUnit) {
  const type = setting(unit, "Service", "Type");
  if (type !== "oneshot" && settings(unit, "Service", "ExecStart").length > 1) return "Service has more than one ExecStart= setting, which is only allowed for Type=oneshot services. Refusing.";
  return null;
}

/** Loads a unit file into memory the first time systemd is asked about it. Returns a warning when the file changed since it was loaded. */
function load(state: MachineState, found: { name: string; node: Extract<FsNode, { type: "file" }> }) {
  const sys = state.systemd!;
  const current = mergedText(state, found.name, found.node.content);
  if (sys.loaded[found.name] === undefined) sys.loaded[found.name] = current;
  return sys.loaded[found.name] !== current ? `Warning: The unit file, source configuration file or drop-ins of ${found.name} changed on disk. Run 'systemctl daemon-reload' to reload units.\n` : "";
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
  const bad = badSetting(unit);
  if (bad) {
    journal(state, name, `${name}: ${bad}`);
    return { out: "", err: `${warning}Failed to start ${name}: Unit ${name} has a bad unit file setting.\nSee system logs and 'systemctl status ${name}' for details.\n`, code: 1 };
  }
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
  // The services that come with the server (sshd, cron, nginx from the package list) always start; only the checks below can stop a company app.
  const fromPackage = found.path.startsWith("/usr/lib/") && /^\/(usr|bin|sbin)\//.test(commandPath(exec));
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
    const policy = setting(unit, "Service", "Restart") ?? "no";
    // Only units that already keep a restart counter (a service that has been flapping since boot) show as restarting by themselves; other failures stay "failed" as the earlier projects expect.
    const retries = sys.restarts?.[name] !== undefined && (policy === "always" || policy === "on-failure");
    sys.active[name] = retries ? "activating" : "failed";
    sys.failure[name] = { status: problem.status, exec: `${path}`, pid };
    for (const entry of problem.log) journal(state, name, `@${pid}:${entry}`);
    journal(state, name, `${name}: Main process exited, code=exited, status=${problem.status}`);
    journal(state, name, `${name}: Failed with result 'exit-code'.`);
    if (retries) {
      sys.restarts ??= {};
      sys.restarts[name] = (sys.restarts[name] ?? 0) + 1;
      journal(state, name, `${name}: Scheduled restart job, restart counter is at ${sys.restarts[name]}.`);
    }
    return { out: "", err: `${warning}Job for ${name} failed because the control process exited with error code.\nSee "systemctl status ${name}" and "journalctl -xeu ${name}" for details.\n`, code: 1 };
  }
  sys.active[name] = "active";
  sys.pids[name] = pid;
  delete sys.failure[name];
  if (sys.restarts?.[name] !== undefined) sys.restarts[name] = 0;
  return { out: "", err: warning, code: 0 };
}

function stopUnit(state: MachineState, given: string): Result {
  const sys = state.systemd!;
  const found = findUnit(state, given);
  const shown = withSuffix(given);
  if (!found || "masked" in found) return fail(`Failed to stop ${shown}: Unit ${shown} not loaded.\n`, 5);
  const warning = load(state, found);
  if (sys.active[found.name] === "active" || sys.active[found.name] === "activating") {
    sys.active[found.name] = "inactive";
    delete sys.pids[found.name];
    if (sys.restarts?.[found.name] !== undefined) sys.restarts[found.name] = 0;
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
  const dot = active === "active" || active === "activating" ? "●" : active === "failed" ? "×" : "○";
  const badReason = badSetting(unit);
  const lines = [`${dot} ${found.name} - ${description}`, badReason ? `     Loaded: bad-setting (Reason: Unit ${found.name} has a bad unit file setting.)` : `     Loaded: loaded (${found.path}; ${state2}; preset: enabled)`];
  const drops = dropIns(state, found.name);
  if (drops.length) {
    const dirs = [...new Set(drops.map((d) => parentOf(d.path)))];
    dirs.forEach((dir, d) => {
      lines.push(`${d === 0 ? "    Drop-In: " : "              "}${dir}`);
      const inDir = drops.filter((x) => parentOf(x.path) === dir);
      inDir.forEach((x, i) => lines.push(`             ${i === inDir.length - 1 ? "└─" : "├─"}${x.path.split("/").pop()}`));
    });
  }
  const failure = sys.failure[found.name];
  if (active === "active") {
    const exec = setting(unit, "Service", "ExecStart") ?? "";
    const command = commandPath(exec);
    const pid = sys.pids[found.name];
    lines.push("     Active: active (running) since Wed 2026-12-16 08:30:00 UTC; 3s ago", `   Main PID: ${pid} (${command.split("/").pop()?.slice(0, 15) ?? ""})`, "      Tasks: 1 (limit: 4557)", "     Memory: 1.4M (peak: 1.6M)", "        CPU: 6ms", `     CGroup: /system.slice/${found.name}`, `             └─${pid} ${exec.replace(/^[-@+!:]+/, "")}`);
  } else if (active === "failed" || active === "activating") {
    lines.push(active === "failed" ? `     Active: failed (Result: exit-code) since Wed 2026-12-16 08:30:00 UTC; 3s ago` : `     Active: activating (auto-restart) (Result: exit-code) since Wed 2026-12-16 08:30:00 UTC; 3s ago`, `    Process: ${failure?.pid} ExecStart=${setting(unit, "Service", "ExecStart") ?? ""} (code=exited, status=${failure?.status ?? "1/FAILURE"})`, `   Main PID: ${failure?.pid} (code=exited, status=${failure?.status ?? "1/FAILURE"})`, "        CPU: 1ms");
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
    if (opts.failed ? active !== "failed" : !opts.all && active !== "active" && active !== "activating") continue;
    const sub = active === "active" ? "running" : active === "failed" ? "failed" : active === "activating" ? "auto-restart" : "dead";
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

/** systemd prints times as 30s, 5min or 100ms. */
function usec(value: string | undefined, fallback: string) {
  if (!value) return fallback;
  return /^\d+$/.test(value) ? `${value}s` : value.replace(/\s+/g, "");
}

function execProperty(value: string) {
  const command = value.replace(/^[-@+!:]+/, "");
  return `{ path=${commandPath(command)} ; argv[]=${command} ; ignore_errors=${value.startsWith("-") ? "yes" : "no"} ; start_time=[n/a] ; stop_time=[n/a] ; pid=0 ; code=(null) ; status=0/0 }`;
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
    NRestarts: String(sys.restarts?.[name] ?? 0),
    Restart: unit ? setting(unit, "Service", "Restart") ?? "no" : "no",
    RestartUSec: unit ? usec(setting(unit, "Service", "RestartSec"), "100ms") : "100ms",
    Result: sys.active[name] === "failed" || sys.active[name] === "activating" ? "exit-code" : "success",
    ExecMainStatus: sys.failure[name] ? sys.failure[name].status.split("/")[0] : "0",
    Wants: unit ? settings(unit, "Unit", "Wants").map((l) => l.value).join(" ") : "",
    Requires: unit ? settings(unit, "Unit", "Requires").map((l) => l.value).join(" ") : "",
    After: unit ? [...settings(unit, "Unit", "After").map((l) => l.value), "system.slice", "sysinit.target", "basic.target", "systemd-journald.socket"].join(" ") : "",
    DropInPaths: real ? dropIns(state, real.name).map((d) => d.path).join(" ") : "",
    ExecStart: unit ? settings(unit, "Service", "ExecStart").map((l) => execProperty(l.value)).join("") : "",
    WorkingDirectory: unit ? setting(unit, "Service", "WorkingDirectory") ?? "" : "",
  };
  const keys = wanted.length ? wanted : Object.keys(props);
  let out = "";
  for (const key of keys) {
    if (!(key in props)) continue;
    out += value ? `${props[key]}\n` : `${key}=${props[key]}\n`;
  }
  return ok(out);
}

/** Called when the editor opened by `systemctl edit` is closed. Writes the drop-in, reloads systemd and returns what systemctl prints. */
export function settleSystemdEdit(state: MachineState): string {
  const sys = state.systemd;
  const pending = sys?.edit;
  if (!sys || !pending || state.editor) return "";
  delete sys.edit;
  const file = state.nodes[pending.tmp];
  delete state.nodes[pending.tmp];
  const dir = parentOf(pending.target);
  if (file?.type !== "file") return "";
  const lines = file.content.split("\n");
  const end = lines.findIndex((line) => line.startsWith("### Lines below this comment will be discarded"));
  const body = lines.slice(0, end === -1 ? lines.length : end).filter((line) => !line.startsWith("### Editing ") && !line.startsWith("### Anything between")).join("\n").trim();
  if (!body || body === pending.existing.trim()) {
    if (!state.nodes[pending.target] && state.nodes[dir]) delete state.nodes[dir];
    return "";
  }
  state.nodes[pending.target] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: STAMP, content: `${body}\n` };
  for (const name of Object.keys(sys.loaded)) {
    const found = findUnit(state, name);
    if (found && !("masked" in found)) sys.loaded[name] = mergedText(state, found.name, found.node.content);
  }
  return "";
}

const dotFor = (state: MachineState, name: string) => {
  const active = state.systemd?.active[name];
  return active === "active" ? "●" : active === "failed" ? "×" : active === "activating" ? "●" : name.endsWith(".target") || name.endsWith(".slice") || name.endsWith(".mount") ? "●" : "○";
};

function listDependencies(state: MachineState, given: string, reverse: boolean): Result {
  const name = withSuffix(given);
  const found = findUnit(state, given);
  if (!found && !/\.(target|slice|mount|socket)$/.test(name)) return fail(`Failed to get properties: Unit ${name} not found.\n`, 1);
  const names: string[] = [];
  if (!reverse) {
    if (found && !("masked" in found)) {
      const unit = parseUnit(state.systemd!.loaded[found.name] ?? found.node.content);
      for (const key of ["Requires", "Wants", "BindsTo", "Requisite"]) for (const line of settings(unit, "Unit", key)) names.push(...line.value.split(/\s+/).filter(Boolean));
      if (found.name.endsWith(".service")) names.push("system.slice", "sysinit.target", "basic.target");
    }
  } else {
    for (const unitName of allUnits(state)) {
      const other = findUnit(state, unitName);
      if (!other || "masked" in other || unitName === name) continue;
      const unit = parseUnit(state.systemd!.loaded[other.name] ?? other.node.content);
      const refs = ["Requires", "Wants", "BindsTo", "PartOf"].some((key) => settings(unit, "Unit", key).some((l) => l.value.split(/\s+/).includes(name)));
      if (refs) names.push(unitName);
    }
    if (found && !("masked" in found) && enablement(state, name) === "enabled") {
      const unit = parseUnit(found.node.content);
      for (const line of settings(unit, "Install", "WantedBy")) names.push(...line.value.split(/\s+/).filter(Boolean));
    }
  }
  const unique = [...new Set(names)].sort();
  const rows = unique.map((item, index) => `${dotFor(state, item)} ${index === unique.length - 1 ? "└─" : "├─"}${item}`);
  return ok(`${name}\n${rows.join("\n")}${rows.length ? "\n" : ""}`);
}

const TARGETS = ["multi-user.target", "graphical.target", "rescue.target", "emergency.target"];

export function runSystemctl(state: MachineState, args: string[]): Result {
  seedSystemd(state);
  const sys = state.systemd!;
  const words: string[] = [];
  const opts = { reverse: false, full: false, now: false, failed: false, all: false, quiet: false, type: null as string | null, state: null as string | null, value: false, props: [] as string[] };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--now") opts.now = true;
    else if (arg === "--reverse") opts.reverse = true;
    else if (arg === "--full") opts.full = true;
    else if (arg === "--failed") opts.failed = true;
    else if (arg === "--all" || arg === "-a") opts.all = true;
    else if (arg === "--quiet" || arg === "-q") opts.quiet = true;
    else if (arg === "--value") opts.value = true;
    else if (arg === "--no-pager" || arg === "-l" || arg === "--no-legend" || arg === "--system") continue;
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
        return ok([`# ${found.path}\n${found.node.content}`, ...dropIns(state, found.name).map((d) => `# ${d.path}\n${d.content}`)].map((part) => (part.endsWith("\n") ? part : `${part}\n`)).join("\n"));
      });
    case "show":
      if (!units.length) return UNSUPPORTED("show without a unit name");
      return showProps(state, units[0], opts.props, opts.value);
    case "daemon-reload": {
      const no = denied(state, "Failed to reload daemon");
      if (no) return no;
      for (const name of Object.keys(sys.loaded)) {
        const found = findUnit(state, name);
        if (found && !("masked" in found)) sys.loaded[name] = mergedText(state, found.name, found.node.content);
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
        const reloadable = !!setting(parseUnit(mergedText(state, found.name, found.node.content)), "Service", "ExecReload");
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
        const startErr = started.err.replace(/^(Warning:[^\n]*\n)?Failed to start /, "$1Failed to restart ");
        return { out: "", err: stopped.err.replace(started.err, "") + startErr, code: started.code };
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
    case "list-dependencies":
      return listDependencies(state, units[0] ?? "default.target", opts.reverse);
    case "edit": {
      if (opts.full) return UNSUPPORTED("edit --full");
      if (!units.length) return fail("Too few arguments.\n", 1);
      const found = findUnit(state, units[0]);
      if (!found) return fail(`Failed to edit ${withSuffix(units[0])}: Unit ${withSuffix(units[0])} not found.\n`, 1);
      if ("masked" in found) return fail(`Failed to edit ${found.name}: Unit ${found.name} is masked.\n`, 1);
      const no = denied(state, `Failed to edit ${found.name}`);
      if (no) return no;
      const dir = `${ETC}/${found.name}.d`;
      const target = `${dir}/override.conf`;
      const existing = state.nodes[target]?.type === "file" ? (state.nodes[target] as { content: string }).content : "";
      const tmp = `${dir}/.#override.conf4f2a9c1d`;
      const commented = found.node.content.split("\n").map((line) => (line ? `### ${line}` : "###")).join("\n");
      const text = `### Editing ${target}\n### Anything between here and the comment below will become the new contents of the file\n\n${existing}\n\n### Lines below this comment will be discarded\n\n### ${found.path}\n${commented}\n`;
      for (const folder of [dir]) if (!state.nodes[folder]) state.nodes[folder] = dirNode();
      state.nodes[tmp] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: STAMP, content: text };
      sys.edit = { unit: found.name, tmp, target, existing };
      return ok();
    }
    case "revert": {
      if (!units.length) return fail("Too few arguments.\n", 1);
      const no = denied(state, "Failed to revert unit");
      if (no) return no;
      let out = "";
      let code = 0;
      let err = "";
      for (const name of units) {
        const found = findUnit(state, name);
        if (!found || "masked" in found) {
          err += `Failed to revert unit: Unit file ${withSuffix(name)} does not exist.\n`;
          code = 1;
          continue;
        }
        const folder = `${ETC}/${found.name}.d`;
        for (const path of Object.keys(state.nodes).sort()) {
          if (parentOf(path) === folder) {
            delete state.nodes[path];
            out += `Removed "${path}".\n`;
          }
        }
        if (state.nodes[folder]) {
          delete state.nodes[folder];
          out += `Removed "${folder}".\n`;
        }
        if (found.path.startsWith(`${ETC}/`) && state.nodes[`/usr/lib/systemd/system/${found.name}`]) {
          delete state.nodes[found.path];
          out += `Removed "${found.path}".\n`;
        }
        const after = findUnit(state, found.name);
        if (after && !("masked" in after)) sys.loaded[found.name] = mergedText(state, after.name, after.node.content);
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
  if (!verb) return bootSummary(state);
  if (verb === "blame") return blame(state);
  if (verb === "critical-chain") return criticalChain(state, files[0]);
  if (verb !== "verify") return fail(`systemd-analyze: '${verb}' is not simulated in this lab. Available: verify, blame, critical-chain, and no verb for the boot summary.\n`, 1);
  if (!files.length) return fail("Too few arguments.\n", 1);
  let err = "";
  let code = 0;
  for (const given of files) {
    const byName = !given.includes("/") ? findUnit(state, given) : null;
    const path = byName && !("masked" in byName) ? byName.path : resolve(state, given);
    const found = lookup(state, path);
    if (!found || found.node.type !== "file") {
      err += `Failed to load ${path.split("/").pop()}: No such file or directory\n`;
      code = 1;
      continue;
    }
    const name = path.split("/").pop() ?? path;
    const inUnitDir = UNIT_DIRS.includes(parentOf(path));
    const unit = parseUnit(inUnitDir ? mergedText(state, name, found.node.content) : found.node.content);
    for (const problem of unit.problems) err += `${path}:${problem.line}: ${problem.text}\n`;
    if (unit.problems.length) code = 1;
    if (!name.endsWith(".service")) continue;
    const bad = badSetting(unit);
    if (bad) {
      err += `${name}: ${bad}\n`;
      code = 1;
      continue;
    }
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

// ---- boot timing --------------------------------------------------------------------------------

/** Fixed boot timings for the simulated server, in milliseconds: when each unit became active (`at`) and how long it took. */
const BOOT_TIMES: Record<string, { at: number; took?: number; after?: string }> = {
  "-.mount": { at: 1840, took: 20 },
  "local-fs.target": { at: 2105, after: "-.mount" },
  "sysinit.target": { at: 2612, after: "local-fs.target" },
  "basic.target": { at: 3480, after: "sysinit.target" },
  "systemd-networkd.service": { at: 2790, took: 180, after: "sysinit.target" },
  "network.target": { at: 2975, after: "systemd-networkd.service" },
  "systemd-networkd-wait-online.service": { at: 2970, took: 2211, after: "systemd-networkd.service" },
  "network-online.target": { at: 5181, after: "systemd-networkd-wait-online.service" },
};
const KERNEL_MS = 2416;

const ms = (value: number) => (value >= 1000 ? `${(value / 1000).toFixed(3)}s` : `${value}ms`);
const tookOf = (name: string) => BOOT_TIMES[name]?.took ?? 40 + ([...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 250);

type Placed = { at: number; took: number; after: string | null };

function place(state: MachineState, name: string, depth = 0): Placed | null {
  const known = BOOT_TIMES[name];
  if (known) return { at: known.at, took: known.took ?? 0, after: known.after ?? null };
  const found = findUnit(state, name);
  if (!found || "masked" in found || depth > 4) return null;
  const unit = parseUnit(mergedText(state, found.name, found.node.content));
  let best: { name: string; end: number } = { name: "basic.target", end: BOOT_TIMES["basic.target"].at };
  for (const dep of settings(unit, "Unit", "After").flatMap((l) => l.value.split(/\s+/)).filter(Boolean)) {
    const other = place(state, dep, depth + 1);
    if (other && other.at + other.took > best.end) best = { name: dep, end: other.at + other.took };
  }
  return { at: best.end, took: tookOf(found.name), after: best.name };
}

function bootedServices(state: MachineState) {
  const sys = state.systemd!;
  return allUnits(state).filter((name) => sys.active[name] === "active" && enablement(state, name) === "enabled" && !BOOT_TIMES[name]);
}

function multiUser(state: MachineState) {
  let best = { name: "basic.target", end: BOOT_TIMES["basic.target"].at };
  for (const name of bootedServices(state)) {
    const placed = place(state, name);
    if (placed && placed.at + placed.took > best.end) best = { name, end: placed.at + placed.took };
  }
  return best;
}

function bootSummary(state: MachineState): Result {
  const user = multiUser(state).end;
  return ok(`Startup finished in ${ms(KERNEL_MS)} (kernel) + ${ms(user)} (userspace) = ${ms(KERNEL_MS + user)} \nmulti-user.target reached after ${ms(user)} in userspace.\n`);
}

function blame(state: MachineState): Result {
  const rows = [...bootedServices(state), "systemd-networkd.service", "systemd-networkd-wait-online.service"].map((name) => [tookOf(name), name] as const).sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1));
  const width = Math.max(...rows.map((r) => ms(r[0]).length));
  return ok(`${rows.map(([took, name]) => `${ms(took).padStart(width)} ${name}`).join("\n")}\n`);
}

function criticalChain(state: MachineState, given: string | undefined): Result {
  const target = given ? withSuffix(given) : "multi-user.target";
  if (given && !findUnit(state, given) && !BOOT_TIMES[target]) return fail(`Unit ${target} not found.\n`, 1);
  const chain: { name: string; at: number; took: number }[] = [];
  let name: string | null = target;
  if (target === "multi-user.target") {
    const best = multiUser(state);
    const placed = place(state, best.name);
    chain.push({ name: target, at: best.end, took: 0 });
    if (placed && !BOOT_TIMES[best.name]) chain.push({ name: best.name, at: placed.at, took: placed.took });
    name = placed?.after ?? null;
  } else {
    const placed = place(state, target);
    if (!placed) return fail(`Unit ${target} not found.\n`, 1);
    chain.push({ name: target, at: placed.at, took: placed.took });
    name = placed.after;
  }
  while (name) {
    const placed = place(state, name);
    if (!placed) break;
    chain.push({ name, at: placed.at, took: placed.took });
    name = placed.after;
  }
  const lines = chain.map((item, i) => `${i === 0 ? "" : `${"  ".repeat(i - 1)}└─`}${item.name} @${ms(item.at)}${item.took ? ` +${ms(item.took)}` : ""}`);
  return ok(`The time when unit became active or started is printed after the "@" character.\nThe time the unit took to start is printed after the "+" character.\n\n${lines.join("\n")}\n`);
}
