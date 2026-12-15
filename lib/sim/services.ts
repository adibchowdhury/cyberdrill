import type { MachineState, RecoveryAction, RecoveryActionKind, Service, ServiceRecovery, StartupType } from "./types";

export type StartFailure = { code: number; text: string };

export const SERVICE_ERRORS: Record<number, string> = {
  1058: "The service cannot be started, either because it is disabled or because it has no enabled devices associated with it.",
  1060: "The specified service does not exist as an installed service.",
  1067: "The process terminated unexpectedly.",
  1068: "The dependency service or group failed to start.",
  1069: "The service did not start due to a logon failure.",
};

const BUILT_IN_ACCOUNTS = new Set(["localsystem", "nt authority\\system", "nt authority\\localservice", "nt authority\\networkservice"]);

export function findService(state: MachineState, name: string) {
  const needle = name.toLowerCase();
  return state.services.find((item) => item.name.toLowerCase() === needle || item.displayName.toLowerCase() === needle);
}

export function accountOf(service: Service) {
  return service.account ?? "LocalSystem";
}

function isBuiltIn(account: string) {
  return BUILT_IN_ACCOUNTS.has(account.toLowerCase());
}

// ".\svc", "HOST\svc" and "svc" all name the same local account.
export function localAccountName(state: MachineState, account: string) {
  const lower = account.toLowerCase();
  const slash = lower.lastIndexOf("\\");
  if (slash < 0) return lower;
  const domain = lower.slice(0, slash);
  return domain === "." || domain === state.hostname.toLowerCase() ? lower.slice(slash + 1) : null;
}

export function sameAccount(state: MachineState, a: string, b: string) {
  if (isBuiltIn(a) || isBuiltIn(b)) return a.toLowerCase() === b.toLowerCase();
  const left = localAccountName(state, a);
  return left !== null && left === localAccountName(state, b);
}

function passwordMatches(state: MachineState, account: string, password: string | undefined) {
  const name = localAccountName(state, account);
  if (name === null || !state.localAccounts) return false;
  const key = Object.keys(state.localAccounts).find((item) => item.toLowerCase() === name);
  return key !== undefined && state.localAccounts[key] === password;
}

export function canLogOn(state: MachineState, service: Service) {
  const account = accountOf(service);
  return isBuiltIn(account) || service.passwordOk === true;
}

export function setAccount(state: MachineState, name: string, account: string, password: string | undefined) {
  const next = structuredClone(state);
  const service = findService(next, name);
  if (!service) return next;
  service.account = account;
  service.passwordOk = isBuiltIn(account) ? undefined : passwordMatches(next, account, password);
  return next;
}

function tryStart(state: MachineState, service: Service, chain: string[], boot: boolean): StartFailure | null {
  if (service.status === "Running") return null;
  if (chain.includes(service.name)) return null;
  const fail = (code: number): StartFailure => {
    service.exitCode = code;
    return { code, text: SERVICE_ERRORS[code] };
  };
  if (service.startup === "Disabled") return fail(1058);
  for (const dependency of service.dependsOn ?? []) {
    const found = findService(state, dependency);
    if (!found || found.startup === "Disabled") return fail(1068);
    if (tryStart(state, found, [...chain, service.name], boot)) return fail(1068);
  }
  if (!canLogOn(state, service)) return fail(1069);
  for (const needed of service.needsRunning ?? []) {
    const found = findService(state, needed);
    if (!found || found.status !== "Running") return fail(1067);
  }
  service.status = "Running";
  service.exitCode = 0;
  service.bootStarted = boot;
  return null;
}

export function startService(state: MachineState, name: string) {
  const next = structuredClone(state);
  const service = findService(next, name);
  if (!service) return { state: next, failure: { code: 1060, text: SERVICE_ERRORS[1060] } as StartFailure | null };
  return { state: next, failure: tryStart(next, service, [], false) };
}

export function stopService(state: MachineState, name: string) {
  const next = structuredClone(state);
  const service = findService(next, name);
  if (service) {
    service.status = "Stopped";
    service.exitCode = 0;
    service.bootStarted = false;
  }
  return next;
}

// What happens when the machine restarts: everything stops, then the automatic services start in
// the order the service control manager finds them, pulling in their dependencies first.
export function bootServices(state: MachineState) {
  for (const service of state.services) {
    service.status = "Stopped";
    service.bootStarted = false;
  }
  for (const service of state.services) {
    if (service.startup === "Automatic") tryStart(state, service, [], true);
  }
}

export function startTypeCode(startup: StartupType) {
  return startup === "Automatic" ? "2   AUTO_START" : startup === "Manual" ? "3   DEMAND_START" : "4   DISABLED";
}

export function parseStartType(value: string): StartupType | null {
  const lower = value.toLowerCase();
  if (lower === "auto") return "Automatic";
  if (lower === "demand") return "Manual";
  if (lower === "disabled") return "Disabled";
  return null;
}

export function scQc(state: MachineState, service: Service) {
  const dependencies = service.dependsOn ?? [];
  const lines = [
    "[SC] QueryServiceConfig SUCCESS",
    "",
    `SERVICE_NAME: ${service.name}`,
    "        TYPE               : 10  WIN32_OWN_PROCESS",
    `        START_TYPE         : ${startTypeCode(service.startup)}`,
    "        ERROR_CONTROL      : 1   NORMAL",
    `        BINARY_PATH_NAME   : ${service.binaryPath ?? "C:\\Windows\\system32\\svchost.exe -k netsvcs"}`,
    "        LOAD_ORDER_GROUP   : ",
    "        TAG                : 0",
    `        DISPLAY_NAME       : ${service.displayName}`,
    `        DEPENDENCIES       : ${dependencies[0] ?? ""}`,
  ];
  for (const extra of dependencies.slice(1)) lines.push(`                           : ${extra}`);
  lines.push(`        SERVICE_START_NAME : ${accountOf(service)}`);
  return lines;
}

export function scQuery(service: Service) {
  const running = service.status === "Running";
  const code = service.exitCode ?? 0;
  return [
    "",
    `SERVICE_NAME: ${service.name}`,
    "        TYPE               : 10  WIN32_OWN_PROCESS",
    `        STATE              : ${running ? "4  RUNNING" : "1  STOPPED"}`,
    running ? "                                (STOPPABLE, NOT_PAUSABLE, ACCEPTS_SHUTDOWN)" : "                                (NOT_STOPPABLE, NOT_PAUSABLE, IGNORES_SHUTDOWN)",
    `        WIN32_EXIT_CODE    : ${code}  (0x${code.toString(16)})`,
    "        SERVICE_EXIT_CODE  : 0  (0x0)",
    "        CHECKPOINT         : 0x0",
    "        WAIT_HINT          : 0x0",
  ];
}

const ACTION_LABELS: Record<RecoveryActionKind, string> = { none: "", restart: "RESTART", reboot: "REBOOT", run: "RUN PROCESS" };

export function scQfailure(service: Service) {
  const recovery = service.recovery;
  const lines = [
    "[SC] QueryServiceConfig2 SUCCESS",
    "",
    `SERVICE_NAME: ${service.name}`,
    `        RESET_PERIOD (in seconds)    : ${recovery?.resetSeconds ?? 0}`,
    "        REBOOT_MESSAGE               : ",
    "        COMMAND_LINE                 : ",
  ];
  const actions = (recovery?.actions ?? []).filter((action) => action.kind !== "none");
  actions.forEach((action, index) => {
    const text = `${ACTION_LABELS[action.kind]} -- Delay = ${action.delayMs} milliseconds.`;
    lines.push(index === 0 ? `        FAILURE_ACTIONS              : ${text}` : `                                       ${text}`);
  });
  return lines;
}

export function parseRecoveryActions(value: string): RecoveryAction[] | null {
  if (value === "") return [];
  const parts = value.split("/");
  if (parts.length % 2 !== 0) return null;
  const actions: RecoveryAction[] = [];
  for (let index = 0; index < parts.length; index += 2) {
    const kind = parts[index].toLowerCase();
    const delay = Number(parts[index + 1]);
    if (!["restart", "reboot", "run", ""].includes(kind) || !Number.isInteger(delay) || delay < 0) return null;
    actions.push({ kind: (kind || "none") as RecoveryActionKind, delayMs: delay });
  }
  return actions;
}

// sc.exe takes "name= value" pairs. The space after "=" is required by the real tool, but a value
// glued to the name is accepted here so a typo does not hide the lesson.
export function scPairs(tokens: string[]) {
  const pairs: Record<string, string> = {};
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const equals = token.indexOf("=");
    if (equals <= 0) return null;
    const key = token.slice(0, equals).toLowerCase();
    let value = token.slice(equals + 1);
    if (value === "" && tokens[index + 1] !== undefined && !tokens[index + 1].includes("=")) {
      value = tokens[index + 1];
      index += 1;
    }
    pairs[key] = value;
  }
  return pairs;
}

export type ScResult = { state: MachineState; lines: string[] };

const usage = (title: string) => ["DESCRIPTION:", `        ${title}`];

export function runSc(state: MachineState, tokens: string[]): ScResult {
  const verb = tokens[0]?.toLowerCase();
  const name = tokens[1];
  const missing = (call: string): ScResult => ({ state, lines: [`[SC] ${call} FAILED 1060:`, "", SERVICE_ERRORS[1060]] });
  if (!verb) return { state, lines: usage("SC is a command line program used for communicating with the Service Control Manager and services.") };
  if (verb === "query" && !name) {
    return { state, lines: state.services.flatMap((service) => scQuery(service)) };
  }
  if (!["query", "qc", "qfailure", "config", "failure", "start", "stop"].includes(verb)) {
    return { state, lines: usage("SC is a command line program used for communicating with the Service Control Manager and services.") };
  }
  if (!name) return { state, lines: usage(`sc ${verb} <service name>`) };
  const service = findService(state, name);
  if (verb === "query") return service ? { state, lines: scQuery(service) } : { state, lines: ["[SC] EnumQueryServicesStatus:OpenService FAILED 1060:", "", SERVICE_ERRORS[1060]] };
  if (!service) return missing("OpenService");
  if (verb === "qc") return { state, lines: scQc(state, service) };
  if (verb === "qfailure") return { state, lines: scQfailure(service) };
  if (verb === "start") {
    if (service.status === "Running") return { state, lines: ["[SC] StartService FAILED 1056:", "", "An instance of the service is already running."] };
    const result = startService(state, service.name);
    if (result.failure) return { state: result.state, lines: [`[SC] StartService FAILED ${result.failure.code}:`, "", result.failure.text] };
    const started = findService(result.state, service.name) as Service;
    return { state: result.state, lines: scQuery(started).map((line) => line.replace("4  RUNNING", "2  START_PENDING")) };
  }
  if (verb === "stop") {
    if (service.status === "Stopped") return { state, lines: ["[SC] ControlService FAILED 1062:", "", "The service has not been started."] };
    return { state: stopService(state, service.name), lines: scQuery({ ...service, status: "Stopped" }).map((line) => line.replace("1  STOPPED", "3  STOP_PENDING")) };
  }
  const pairs = scPairs(tokens.slice(2));
  if (!pairs) return { state, lines: usage(`sc ${verb} <service name> <option>= <value>`) };
  const next = structuredClone(state);
  const target = findService(next, service.name) as Service;
  if (verb === "config") {
    if (pairs.start !== undefined) {
      const startup = parseStartType(pairs.start);
      if (!startup) return { state, lines: ["[SC] ChangeServiceConfig FAILED 87:", "", "The parameter is incorrect."] };
      target.startup = startup;
    }
    if (pairs.depend !== undefined) {
      const names = pairs.depend === "/" ? [] : pairs.depend.split("/").filter(Boolean);
      const resolved: string[] = [];
      for (const dependency of names) {
        const found = findService(next, dependency);
        if (!found) return { state, lines: ["[SC] ChangeServiceConfig FAILED 1060:", "", SERVICE_ERRORS[1060]] };
        resolved.push(found.name);
      }
      target.dependsOn = resolved;
    }
    if (pairs.obj !== undefined) {
      const updated = setAccount(next, target.name, pairs.obj, pairs.password);
      return { state: updated, lines: ["[SC] ChangeServiceConfig SUCCESS"] };
    }
    if (pairs.password !== undefined && target.account) target.passwordOk = passwordMatches(next, target.account, pairs.password);
    return { state: next, lines: ["[SC] ChangeServiceConfig SUCCESS"] };
  }
  // verb === "failure"
  const reset = pairs.reset === undefined ? undefined : Number(pairs.reset);
  if (reset !== undefined && (!Number.isInteger(reset) || reset < 0)) return { state, lines: ["[SC] ChangeServiceConfig2 FAILED 87:", "", "The parameter is incorrect."] };
  const actions = pairs.actions === undefined ? undefined : parseRecoveryActions(pairs.actions);
  if (actions === null) return { state, lines: ["[SC] ChangeServiceConfig2 FAILED 87:", "", "The parameter is incorrect."] };
  if (actions && actions.length > 0 && reset === undefined && !target.recovery) {
    return { state, lines: ["The reset period must be given with the actions: sc failure <service name> reset= <seconds> actions= <action>/<delay>/..."] };
  }
  const recovery: ServiceRecovery = { resetSeconds: reset ?? target.recovery?.resetSeconds ?? 0, actions: actions ?? target.recovery?.actions ?? [] };
  target.recovery = recovery;
  return { state: next, lines: ["[SC] ChangeServiceConfig2 SUCCESS"] };
}

// net start / net stop
export function runNet(state: MachineState, verb: "start" | "stop", name: string): ScResult {
  const service = findService(state, name);
  if (!service) return { state, lines: ["The service name is invalid.", "", "More help is available by typing NET HELPMSG 2185."] };
  if (verb === "stop") {
    if (service.status === "Stopped") return { state, lines: ["The service is not started.", "", "More help is available by typing NET HELPMSG 3521."] };
    return { state: stopService(state, service.name), lines: [`The ${service.displayName} service was stopped successfully.`, ""] };
  }
  if (service.status === "Running") return { state, lines: ["The requested service has already been started.", "", "More help is available by typing NET HELPMSG 2182."] };
  const result = startService(state, service.name);
  if (!result.failure) return { state: result.state, lines: [`The ${service.displayName} service was started successfully.`, ""] };
  const { code, text } = result.failure;
  if (code === 1067) {
    return { state: result.state, lines: [`The ${service.displayName} service is starting.`, `The ${service.displayName} service could not be started.`, "", text, ""] };
  }
  return { state: result.state, lines: [`System error ${code} has occurred.`, "", text] };
}

export function psStartFailure(service: Service) {
  return [`Start-Service : Service '${service.displayName} (${service.name})' cannot be started due to the following error: Cannot start service ${service.name} on computer '.'.`];
}
