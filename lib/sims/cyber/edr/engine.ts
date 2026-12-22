import { CHECKS, CONNECTIONS, PROCESSES, SUSPECT_FILE, SUSPECT_HASH, SUSPECT_HOST, TODAY, VENDOR_EXCLUSIONS } from "./scenario";
import { CHECK_IDS, EDR_TABS } from "./types";
import type { EdrAction, EdrProject, EdrState, Health, Host, HuntResult } from "./types";

const MAX_CONSOLE = 120;
const MAX_NOTE = 2000;
const RETENTION_DAYS = 30;

export const HEALTH_LABEL: Record<Health, string> = { active: "Active", inactive: "Inactive", impaired: "Impaired communications", never: "Never seen" };

const hostByName = (state: EdrState, name: string) => state.hosts.find((host) => host.name === name);
const withHost = (state: EdrState, name: string, change: Partial<Host>): EdrState => ({ ...state, hosts: state.hosts.map((host) => (host.name === name ? { ...host, ...change } : host)) });
const say = (state: EdrState, message: string): EdrState => ({ ...state, message });

/** Servers still in the inventory: the denominator of coverage. */
export const inventory = (state: EdrState) => state.hosts.filter((host) => !host.retired);
export const covered = (state: EdrState) => inventory(state).filter((host) => host.health === "active");
export const coveragePercent = (state: EdrState) => (inventory(state).length ? Math.round((covered(state).length / inventory(state).length) * 100) : 0);
/** Servers without a working sensor and without a recorded exception. */
export const openGaps = (state: EdrState) => inventory(state).filter((host) => host.health !== "active" && !host.exception);

/** True for a path that skips far more than one product's files: a whole drive, a user or temp folder, or a wildcard. */
export function isBroadPath(path: string): boolean {
  const clean = path.trim().replace(/\/+/g, "\\");
  if (/^[A-Za-z]:\\?$/.test(clean) || clean.includes("*")) return true;
  return /^[A-Za-z]:\\(temp|users|windows|programdata|program files)\\?$/i.test(clean);
}

export function diagnose(state: EdrState, host: Host): string {
  if (host.retired) return `${host.name}: removed from the inventory.`;
  if (host.health === "active") return `${host.name}: sensor Active, last seen today. Tamper protection ${host.tamper ? "on" : "OFF"}.`;
  switch (host.cause) {
    case "proxy":
      return `${host.name}: sensor ${HEALTH_LABEL[host.health]}${host.lastSeenDays ? `, last seen ${host.lastSeenDays} days ago` : ""}. The sensor runs but cannot reach the EDR cloud service: connections to the EDR endpoints are blocked at the new web proxy.`;
    case "not-in-image":
      return `${host.name}: never onboarded. It was built last week from an image that does not include the EDR onboarding package.`;
    case "unsupported":
      return `${host.name}: ${host.os}. The vendor sensor does not support this operating system, so it can never be onboarded. Owner on record: Finance.`;
    case "decommissioned":
      return `${host.name}: last seen ${host.lastSeenDays} days ago and does not respond. The CMDB says it was decommissioned in October.`;
    default:
      return `${host.name}: sensor ${HEALTH_LABEL[host.health]}.`;
  }
}

function fixed(state: EdrState, who: string): EdrState {
  return { ...state, fixLog: [...state.fixLog, who] };
}

/** The small hunting-query dialect of this simulation: DeviceInfo with where, project, summarize, order by, take, count. */
export function runHunt(state: EdrState, text: string): { hunt: HuntResult; exact: boolean } {
  const query = text.trim().slice(0, 600);
  const fail = (error: string) => ({ hunt: { query, error, columns: [], rows: [] }, exact: false });
  const segments = query.split("|").map((part) => part.trim());
  if (!query || segments[0] === "") return fail("Start with a table name, for example DeviceInfo.");
  if (segments[0] !== "DeviceInfo") return fail(`Table '${segments[0].slice(0, 40)}' is not available in this simulation. Try DeviceInfo, which has one record per device and its sensor health.`);
  let rows = state.hosts.filter((host) => !host.retired && host.health !== "never" && host.lastSeenDays !== null && host.lastSeenDays <= RETENTION_DAYS);
  let columns = ["DeviceName", "OSPlatform", "OnboardingStatus", "SensorHealthState", "Timestamp"];
  let counted = false;
  let truncated = false;
  const value = (host: Host, column: string): string | null => {
    switch (column) {
      case "DeviceName": return host.name;
      case "OSPlatform": return host.os;
      case "OnboardingStatus": return "Onboarded";
      case "SensorHealthState": return HEALTH_LABEL[host.health];
      default: return null;
    }
  };
  for (const segment of segments.slice(1)) {
    const time = /^where\s+Timestamp\s*>\s*ago\((\d+)d\)$/i.exec(segment);
    const cond = /^where\s+(\w+)\s*(==|!=|=~|!~|contains|has)\s*"([^"]*)"$/.exec(segment);
    const take = /^(?:take|limit)\s+(\d+)$/i.exec(segment);
    if (time) {
      const days = Number(time[1]);
      rows = rows.filter((host) => (host.lastSeenDays ?? 0) < days);
    } else if (cond) {
      const [, column, op, wanted] = cond;
      if (!["DeviceName", "OSPlatform", "OnboardingStatus", "SensorHealthState"].includes(column)) return fail(`Column '${column}' is not in DeviceInfo here. Columns: DeviceName, OSPlatform, OnboardingStatus, SensorHealthState, Timestamp.`);
      rows = rows.filter((host) => {
        const have = value(host, column) ?? "";
        if (op === "==") return have === wanted;
        if (op === "!=") return have !== wanted;
        if (op === "=~") return have.toLowerCase() === wanted.toLowerCase();
        if (op === "!~") return have.toLowerCase() !== wanted.toLowerCase();
        return have.toLowerCase().includes(wanted.toLowerCase());
      });
    } else if (/^summarize\s+arg_max\(Timestamp,\s*\*\)\s+by\s+DeviceId$/i.test(segment) || /^order\s+by\s+\w+(\s+(asc|desc))?$/i.test(segment)) {
      continue;
    } else if (/^project\s+[\w,\s]+$/i.test(segment)) {
      const wanted = segment.replace(/^project\s+/i, "").split(",").map((part) => part.trim()).filter(Boolean);
      const bad = wanted.find((column) => !columns.includes(column));
      if (bad) return fail(`Column '${bad}' is not available. Columns: ${columns.join(", ")}.`);
      columns = wanted;
    } else if (take) {
      if (rows.length > Number(take[1])) truncated = true;
      rows = rows.slice(0, Number(take[1]));
    } else if (/^count$/i.test(segment)) {
      counted = true;
    } else {
      return fail(`This simulation does not understand "${segment.slice(0, 60)}". Use where, project, summarize arg_max(Timestamp, *) by DeviceId, order by, take or count.`);
    }
  }
  const nonActive = state.hosts.filter((host) => !host.retired && host.health !== "never" && host.health !== "active" && host.lastSeenDays !== null && host.lastSeenDays <= RETENTION_DAYS).map((host) => host.name);
  const names = rows.map((host) => host.name);
  const exact = !counted && !truncated && names.length === nonActive.length && nonActive.every((name) => names.includes(name));
  const table = rows.map((host) => columns.map((column) => (column === "Timestamp" ? (host.lastSeenDays === 0 ? "today" : `${host.lastSeenDays} days ago`) : value(host, column) ?? "")));
  if (counted) return { hunt: { query, error: null, columns: ["Count"], rows: [[String(rows.length)]] }, exact };
  return { hunt: { query, error: null, columns, rows: table }, exact };
}

function liveResponse(state: EdrState, input: string): EdrState {
  const text = input.trim().slice(0, 200);
  if (!text) return state;
  const parts = text.split(/\s+/);
  const command = parts[0].toLowerCase();
  const lines: { kind: "input" | "output" | "error"; text: string }[] = [{ kind: "input", text }];
  const host = hostByName(state, SUSPECT_HOST)!;
  let next = state;
  const out = (...items: string[]) => items.forEach((item) => lines.push({ kind: "output", text: item }));
  const error = (...items: string[]) => items.forEach((item) => lines.push({ kind: "error", text: item }));
  const log = (event: string) => {
    next = { ...next, lrLog: [...next.lrLog, event] };
  };
  const arg = parts.slice(1).join(" ");
  if (command === "help") {
    out("Console actions on APP-FIN02 (every one is logged):", "  isolate               cut the host off the network, keeping the EDR link", "  processes             list running processes", "  connections           list network connections", "  getfile <path>        collect a file for analysis", "  hash <path>           show the SHA-256 of a collected file", "  delete <path>         delete a file on the host", "  release               release isolation");
  } else if (command === "isolate") {
    if (host.isolated) error("APP-FIN02 is already isolated.");
    else {
      next = withHost(next, SUSPECT_HOST, { isolated: true });
      out("Isolation requested. APP-FIN02 is cut off from the network. The EDR connection stays up, so live response still works.");
      log("isolate");
    }
  } else if (command === "processes") {
    out(...PROCESSES);
    log("processes");
  } else if (command === "connections") {
    out(...CONNECTIONS);
    log("connections");
  } else if (command === "getfile") {
    if (arg.toLowerCase() !== SUSPECT_FILE.toLowerCase()) error(`File not found: ${arg || "(no path)"}. The unknown process runs from ${SUSPECT_FILE}.`);
    else if (next.deletedEarly) error("File not found: it was deleted before it was collected.");
    else if (next.collected.includes(SUSPECT_FILE)) error("That file is already collected.");
    else {
      next = { ...next, collected: [...next.collected, SUSPECT_FILE] };
      out(`Collected ${SUSPECT_FILE} to the restricted evidence store (case file APP-FIN02).`);
      log("getfile");
    }
  } else if (command === "hash") {
    if (!next.collected.includes(SUSPECT_FILE) || arg.toLowerCase() !== SUSPECT_FILE.toLowerCase()) error("Collect the file first, then hash it: hash " + SUSPECT_FILE);
    else {
      next = { ...next, hashed: true };
      out(`SHA-256  ${SUSPECT_HASH}  ${SUSPECT_FILE}`);
      log("hash");
    }
  } else if (command === "delete") {
    if (arg.toLowerCase() !== SUSPECT_FILE.toLowerCase()) error(`File not found: ${arg || "(no path)"}.`);
    else if (next.deletedEarly) error("File not found: already deleted.");
    else {
      if (!next.collected.includes(SUSPECT_FILE)) next = { ...next, deletedEarly: true };
      out(`Deleted ${SUSPECT_FILE}.`);
      log("delete");
    }
  } else if (command === "release") {
    error("Release is the incident lead's decision. Leave APP-FIN02 isolated and record what you did in the evidence note.");
  } else {
    error(`'${parts[0]}' is not a console action. Type help.`);
  }
  return { ...next, console: [...state.console, ...lines].slice(-MAX_CONSOLE) };
}

export function applyAction(project: EdrProject, state: EdrState, action: EdrAction): EdrState {
  switch (action.type) {
    case "tab.open":
      if (!EDR_TABS.includes(action.tab)) return state;
      return { ...state, tab: action.tab, viewed: state.viewed.includes(action.tab) ? state.viewed : [...state.viewed, action.tab] };
    case "host.diagnose": {
      const host = hostByName(state, action.host);
      return host ? { ...state, detail: action.host, message: diagnose(state, host) } : state;
    }
    case "host.onboard": {
      const host = hostByName(state, action.host);
      if (!host || host.retired) return state;
      if (host.cause === "unsupported") return say(state, `${host.name} runs ${host.os}: the vendor sensor does not support it, so it cannot be onboarded. Record an exception with an owner and a review date instead.`);
      if (host.health !== "never") return say(state, `${host.name} is already onboarded. If it is not reporting, diagnose it and repair the cause.`);
      if (host.cause === "decommissioned") return say(state, `${host.name} is decommissioned. Retire the record instead of onboarding it.`);
      return fixed(withHost(say(state, `${host.name} onboarded. The sensor is Active and reporting. Now make onboarding part of the build so new servers do not repeat this.`), host.name, { health: "active", lastSeenDays: 0, cause: "" }), host.name);
    }
    case "host.restart": {
      const host = hostByName(state, action.host);
      if (!host || host.retired) return state;
      if (host.health !== "inactive" && host.health !== "impaired") return say(state, `${host.name} does not need a sensor restart.`);
      if (host.cause === "decommissioned") return say(state, `${host.name} does not respond: it is switched off or gone. Restarting its sensor does nothing.`);
      if (host.cause === "proxy" && !state.proxyAllowsEdr) return say(state, `Sensor on ${host.name} restarted but it is still ${HEALTH_LABEL[host.health]}: connections to the EDR cloud service are blocked at the proxy. Fix the path first.`);
      return fixed(withHost(say(state, `Sensor on ${host.name} restarted and it is now Active.`), host.name, { health: "active", lastSeenDays: 0, cause: "" }), host.name);
    }
    case "host.tamper": {
      const host = hostByName(state, action.host);
      if (!host || host.retired || host.tamper) return state;
      return withHost(say(state, `Tamper protection is now on for ${host.name}.`), host.name, { tamper: true });
    }
    case "host.retire": {
      const host = hostByName(state, action.host);
      if (!host || host.retired) return state;
      if (host.cause !== "decommissioned") return say(state, `${host.name} is a live server. Removing its record would hide the gap, not fix it. Repair the sensor or record an exception.`);
      return withHost(say(state, `${host.name} retired: its record is removed from the inventory and the EDR console.`), host.name, { retired: true });
    }
    case "host.exception": {
      const host = hostByName(state, action.host);
      if (!host || host.retired) return state;
      if (host.cause !== "unsupported") return say(state, `${host.name} can run a sensor. An exception is only for a machine that cannot: fix the gap instead.`);
      const owner = action.owner.trim();
      const review = action.review.trim();
      if (owner.length < 2) return say(state, "An accepted risk needs an owner by name or team.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(review) || review <= TODAY) return say(state, `Give a review date after ${TODAY}, written as YYYY-MM-DD.`);
      if (!action.compensating) return say(state, "Say what protects the machine instead: tick network monitoring, network isolation and extra logging.");
      return withHost(say(state, `Accepted risk recorded for ${host.name}: owner ${owner}, review ${review}.`), host.name, { exception: { owner, review, compensating: true } });
    }
    case "proxy.set": {
      const on = action.allowed === true;
      const next = say({ ...state, proxyAllowsEdr: on }, on ? "Proxy rule added: the EDR cloud endpoints are allowed. Sensors that were blocked can now reach the service once restarted." : "Proxy rule removed: the EDR cloud endpoints are blocked again.");
      return on && !state.proxyAllowsEdr ? fixed(next, "proxy") : next;
    }
    case "image.set":
      return say({ ...state, imageOnboarding: action.on === true }, action.on ? "The server build image now includes the EDR onboarding package." : "The build image no longer onboards new servers to the EDR.");
    case "hunt.run": {
      const result = runHunt(state, action.query);
      return { ...state, hunt: result.hunt, hunts: result.hunt.error ? state.hunts : [...state.hunts, { exact: result.exact }].slice(-30) };
    }
    case "exclusion.remove": {
      const found = state.exclusions.find((item) => item.id === action.id);
      if (!found) return state;
      return say({ ...state, exclusions: state.exclusions.filter((item) => item.id !== action.id) }, `Removed the exclusion ${found.path} on ${found.host}. The scanner covers it again.`);
    }
    case "exclusion.add": {
      const host = hostByName(state, action.host);
      const path = action.path.trim().slice(0, 200);
      if (!host) return state;
      if (isBroadPath(path)) return say(state, `${path} is far too broad: everything under it would be unscanned. Exclude only a specific folder from the vendor's documentation.`);
      const documented = (VENDOR_EXCLUSIONS[host.name] ?? []).find((item) => item.path.toLowerCase() === path.toLowerCase());
      if (!documented) return say(state, `${path || "That path"} is not on the vendor's published exclusion list for ${host.name}. Add only what the vendor documents.`);
      if (state.exclusions.some((item) => item.host === host.name && item.path.toLowerCase() === path.toLowerCase())) return say(state, "That exclusion already exists.");
      const owner = action.owner.trim();
      const reason = action.reason.trim();
      const ticket = action.ticket.trim();
      const review = action.review.trim();
      if (owner.length < 2 || reason.length < 8 || ticket.length < 3) return say(state, "Every exclusion needs an owner, a reason and a ticket number.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(review) || review <= TODAY) return say(state, `Give a review date after ${TODAY}, written as YYYY-MM-DD.`);
      const id = `ex${state.nextExclusion}`;
      return say({ ...state, exclusions: [...state.exclusions, { id, host: host.name, path: documented.path, owner, reason, ticket, review }], nextExclusion: state.nextExclusion + 1 }, `Added a narrow exclusion for ${documented.path} on ${host.name}, with owner, reason, ticket and review date.`);
    }
    case "role.set":
      if (!["viewer", "responder"].includes(action.role) || !state.analysts.some((analyst) => analyst.name === action.name)) return state;
      return { ...state, analysts: state.analysts.map((analyst) => (analyst.name === action.name ? { ...analyst, role: action.role } : analyst)) };
    case "lr.run":
      return liveResponse(state, action.input);
    case "note.set":
      return { ...state, evidenceNote: action.value.slice(0, MAX_NOTE) };
    case "check.answer": {
      if (!CHECK_IDS.includes(action.id)) return state;
      return { ...state, checks: { ...state.checks, [action.id]: String(action.choice).slice(0, 4) } };
    }
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

export const checksCorrect = (state: EdrState) => CHECKS.every((item) => state.checks[item.id] === item.answer);
