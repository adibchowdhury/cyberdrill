import { ALL_HOSTS, CONTROLS, CONTROL_IDS, FINDINGS, HOSTS, INITIAL_SERVERS, MAX_REVIEW_DAYS, OWNERS, COMPENSATING, TODAY, changedFiles } from "./scenario";
import { DRIFT_TABS } from "./types";
import type { DriftAction, DriftProject, DriftState, Exception, Frequency } from "./types";

const MAX_CONSOLE = 200;
const FREQUENCIES: Frequency[] = ["", "daily", "weekly", "monthly", "manual"];

export const HELP = [
  "Commands from the lessons work here:",
  "  inventory                                  list the servers and which are in the scan scope",
  "  benchmark list                             list the benchmark recommendations",
  "  benchmark show <control>                   read one recommendation: rule, audit and remediation",
  "  ssh <host> sudo oscap xccdf eval --profile cis_level1_server    compliance scan of one server",
  "  ssh <host> sudo aide --check               file integrity check on one server",
  "  ansible-playbook baseline.yml --check --diff [--limit <host>]   dry run: show what would change",
  "  ansible-playbook baseline.yml [--limit <host>]                  apply the baseline",
  "  ssh <host> sudo ufw allow from <cidr> to any port <port> proto tcp",
  "  clear",
  "Write the baseline in the Baseline tab. Output is shortened where a real tool prints pages of text.",
];

function control(id: string) {
  return CONTROLS.find((item) => item.id === id);
}

export function baselineComplete(state: DriftState) {
  return CONTROL_IDS.every((id) => state.baseline[id] && state.baseline[id] !== "");
}

export function exceptionFor(state: DriftState, host: string, controlId: string) {
  return state.exceptions.find((item) => item.host === host && item.control === controlId);
}

/** Result of one control on one host: "pass", "fail" or "exception" (a failing setting with an approved exception). */
export function controlResult(state: DriftState, host: string, controlId: string): "pass" | "fail" | "exception" {
  const want = state.baseline[controlId];
  const have = state.servers[host]?.[controlId];
  if (have === want) return "pass";
  const ex = exceptionFor(state, host, controlId);
  if (ex && controlId === "port8080" && have === "open-restricted") return "exception";
  return "fail";
}

function settingLabel(controlId: string, value: string) {
  if (value === "extra") return "named admins plus 'tmpfix'";
  if (value === "open-restricted") return "open from 192.0.2.0/24 only";
  if (value === "present") return "installed";
  if (value === "absent") return "removed";
  return value;
}

function validHost(host: string) {
  return (ALL_HOSTS as readonly string[]).includes(host);
}

/** Days from TODAY to a YYYY-MM-DD date, or null when the text is not a real date. */
export function daysFromToday(text: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const when = Date.parse(`${text}T00:00:00Z`);
  if (Number.isNaN(when) || new Date(when).toISOString().slice(0, 10) !== text) return null;
  return Math.round((when - Date.parse(`${TODAY}T00:00:00Z`)) / 86400000);
}

export function exceptionProblems(exception: Exception): string[] {
  const problems: string[] = [];
  if (exception.host !== "web-03" || exception.control !== "port8080") problems.push("The exception must name the server and the baseline item it is for.");
  if (exception.compensating !== "firewall") problems.push("A compensating control must reduce the risk, for example a firewall rule that limits who can reach the service.");
  if (exception.owner !== "ines") problems.push("An exception needs a named owner who accepts the risk.");
  const days = daysFromToday(exception.review);
  if (days === null) problems.push("Give a review date as YYYY-MM-DD.");
  else if (days <= 0) problems.push("The review date must be in the future.");
  else if (days > MAX_REVIEW_DAYS) problems.push("An exception with a distant review date becomes permanent. Review it within six months.");
  return problems;
}

function oscap(state: DriftState, host: string): string[] {
  const rows = CONTROLS.map((item) => {
    const result = controlResult(state, host, item.id);
    const label = result === "pass" ? "pass" : result === "exception" ? "notapplicable (exception on file)" : "fail";
    return `${item.rule.padEnd(62)} ${label}`;
  });
  const failed = CONTROLS.filter((item) => controlResult(state, host, item.id) === "fail").length;
  return [`Profile: CIS Ubuntu Linux 24.04 LTS Level 1 Server (shortened to ${CONTROLS.length} checks) on ${host}`, ...rows, `Result: ${CONTROLS.length - failed} of ${CONTROLS.length} passed, ${failed} failed.`];
}

function playbook(state: DriftState, host: string, apply: boolean): { state: DriftState; lines: string[] } {
  const lines: string[] = [`PLAY [apply baseline.yml] on ${host} ${apply ? "" : "(check mode)"}`.trim()];
  let next = state;
  let changes = 0;
  for (const item of CONTROLS) {
    const want = state.baseline[item.id];
    const have = state.servers[host][item.id];
    if (have === want) continue;
    if (item.id === "port8080" && exceptionFor(state, host, item.id) && have === "open-restricted") {
      lines.push(`skipping: [${host}] ${item.label} (approved exception)`);
      continue;
    }
    changes += 1;
    lines.push(`${apply ? "changed" : "would change"}: [${host}] ${item.label}: ${settingLabel(item.id, have)} -> ${settingLabel(item.id, want)}`);
    if (apply) {
      next = { ...next, servers: { ...next.servers, [host]: { ...next.servers[host], [item.id]: want } } };
      if (host === "web-03" && item.id === "port8080") next = { ...next, legacyDown: true };
    }
  }
  if (apply && host === "web-03" && next.legacyDown && !state.legacyDown) lines.push("ALERT: the vendor quoting tool on WEB-03 stopped answering on TCP 8080. Sales cannot quote.");
  lines.push(`PLAY RECAP: ${host}: ${changes} ${apply ? "changed" : "would change"}`);
  return { state: next, lines };
}

type Result = { state: DriftState; lines: string[]; error?: boolean };

function note(state: DriftState, flag: string) {
  return state.ran.includes(flag) ? state : { ...state, ran: [...state.ran, flag] };
}

function tokenize(text: string) {
  return text.trim().split(/\s+/).filter(Boolean);
}

export function runCommand(state: DriftState, input: string): Result {
  const tokens = tokenize(input);
  if (tokens.length === 0) return { state, lines: [] };
  const [command, ...rest] = tokens;
  if (command === "help") return { state, lines: HELP };
  if (command === "inventory") {
    const rows = ALL_HOSTS.map((host) => `${host.toUpperCase().padEnd(8)} ${state.scope.includes(host) ? "in scan scope" : "NOT in scan scope"}`);
    return { state: note(state, "inventory"), lines: ["Asset inventory: web servers built from the golden image (Ubuntu 24.04 LTS)", ...rows] };
  }
  if (command === "benchmark") {
    if (rest[0] === "list") return { state, lines: CONTROLS.map((item) => `${item.id.padEnd(9)} ${item.rule}`) };
    if (rest[0] === "show" && rest[1]) {
      const item = control(rest[1]);
      if (!item) return { state, lines: [`benchmark: no recommendation named ${rest[1]}. Try: benchmark list`], error: true };
      return { state: note(state, `benchmark:${item.id}`), lines: [`${item.rule}`, "Profile: Level 1 - Server", `Audit:       ${item.audit}`, `Remediation: ${item.remediation}`] };
    }
    return { state, lines: ["usage: benchmark list | benchmark show <control>"], error: true };
  }
  if (command === "ssh") {
    const host = rest[0];
    if (!host || !validHost(host)) return { state, lines: [`ssh: could not resolve hostname ${host ?? ""}. Servers: ${ALL_HOSTS.join(", ")}`], error: true };
    const remote = rest.slice(1).join(" ");
    if (/^sudo oscap xccdf eval --profile cis_level1_server$/.test(remote)) {
      if (!baselineComplete(state)) return { state, lines: ["oscap: the baseline has controls with no value. Finish the Baseline tab first, so there is a standard to measure against."], error: true };
      const scanned = note(state, `scan:${host}`);
      return { state: state.ran.includes(`apply:${host}`) ? note(scanned, `rescan:${host}`) : scanned, lines: oscap(state, host) };
    }
    if (remote === "sudo aide --check") {
      const files = changedFiles(host, state.servers[host]);
      const lines = files.length === 0 ? ["AIDE found no differences between database and filesystem."] : ["AIDE found differences between database and filesystem!", ...files, `Total number of entries changed: ${files.length}`];
      return { state: note(state, `aide:${host}`), lines };
    }
    const ufw = remote.match(/^sudo ufw allow from (\S+) to any port (\d+) proto tcp$/);
    if (ufw) {
      if (host !== "web-03" || ufw[2] !== "8080") return { state, lines: ["ERROR: this firewall change is not part of the ticket. Only the 8080 rule on web-03 is needed."], error: true };
      if (ufw[1] !== "192.0.2.0/24") return { state, lines: [`Rule added for ${ufw[1]}, but the exception request is only for the sales subnet 192.0.2.0/24.`], error: true };
      const next = { ...state, legacyDown: false, servers: { ...state.servers, "web-03": { ...state.servers["web-03"], port8080: "open-restricted" } } };
      return { state: next, lines: ["Rule updated", "Rule updated (v6)", "web-03: TCP 8080 now accepts connections from 192.0.2.0/24 only."] };
    }
    return { state, lines: [`${host}: command not available in this simulation. Type help for the commands that work.`], error: true };
  }
  if (command === "ansible-playbook") {
    if (rest[0] !== "baseline.yml") return { state, lines: ["ERROR! the playbook could not be found. Use baseline.yml."], error: true };
    const flags = rest.slice(1);
    const check = flags.includes("--check");
    const limitIndex = flags.indexOf("--limit");
    const limit = limitIndex >= 0 ? flags[limitIndex + 1] : null;
    if (limit !== null && !validHost(limit)) return { state, lines: [`ERROR! Specified inventory, host pattern or limit ${limit ?? ""} did not match any hosts.`], error: true };
    if (!baselineComplete(state)) return { state, lines: ["ERROR! baseline.yml has controls with no value. Finish the Baseline tab first."], error: true };
    const hosts = limit ? [limit] : [...HOSTS];
    if (hosts.includes("web-04") && hosts.length === 1) return { state, lines: ["web-04 is not in the playbook inventory yet."], error: true };
    let next = state;
    const lines: string[] = [];
    for (const host of hosts) {
      if (!check) {
        next = next.ran.includes(`check:${host}`) ? next : { ...next, appliedUnchecked: true };
        next = note({ ...next, ran: next.ran.filter((flag) => flag !== `rescan:${host}`) }, `apply:${host}`);
      }
      const result = playbook(next, host, !check);
      next = check ? note(result.state, `check:${host}`) : result.state;
      lines.push(...result.lines);
    }
    return { state: next, lines };
  }
  return { state, lines: [`${command}: command not found. Type help for the commands that work here.`], error: true };
}

function push(state: DriftState, lines: { kind: "input" | "output" | "error"; text: string }[]): DriftState {
  return { ...state, console: [...state.console, ...lines].slice(-MAX_CONSOLE) };
}

export function applyAction(project: DriftProject, state: DriftState, action: DriftAction): DriftState {
  switch (action.type) {
    case "tab.open":
      if (!DRIFT_TABS.includes(action.tab)) return state;
      return { ...state, tab: action.tab, viewed: state.viewed.includes(action.tab) ? state.viewed : [...state.viewed, action.tab] };
    case "console.run": {
      const input = action.input.slice(0, 300);
      if (!input.trim()) return state;
      if (input.trim() === "clear") return { ...state, console: [] };
      const result = runCommand(state, input);
      const kind = result.error ? "error" : "output";
      return push(result.state, [{ kind: "input", text: input }, ...result.lines.map((text) => ({ kind: kind as "output" | "error", text }))]);
    }
    case "baseline.set": {
      const item = control(action.control);
      if (!item || (action.value !== "" && !item.options.some((option) => option.id === action.value))) return state;
      return { ...state, baseline: { ...state.baseline, [action.control]: action.value } };
    }
    case "exception.add": {
      const ex = action.exception;
      const clean: Exception = {
        host: ex.host.slice(0, 20),
        control: ex.control.slice(0, 20),
        compensating: COMPENSATING.some((item) => item.id === ex.compensating) ? ex.compensating : "",
        owner: OWNERS.some((owner) => owner.id === ex.owner) ? ex.owner : "",
        review: ex.review.slice(0, 10),
      };
      if (!validHost(clean.host) || !control(clean.control)) return state;
      if (state.exceptions.some((item) => item.host === clean.host && item.control === clean.control)) return state;
      return { ...state, exceptions: [...state.exceptions, clean].slice(0, 10) };
    }
    case "exception.remove":
      return { ...state, exceptions: state.exceptions.filter((_, index) => index !== action.index) };
    case "escalate.toggle": {
      if (!FINDINGS.some((finding) => finding.id === action.id)) return state;
      return { ...state, escalated: state.escalated.includes(action.id) ? state.escalated.filter((id) => id !== action.id) : [...state.escalated, action.id] };
    }
    case "schedule.frequency":
      return FREQUENCIES.includes(action.value) ? { ...state, frequency: action.value } : state;
    case "schedule.afterChange":
      return { ...state, afterChange: action.value };
    case "schedule.scope":
      if (!validHost(action.host)) return state;
      return { ...state, scope: action.value ? (state.scope.includes(action.host) ? state.scope : [...state.scope, action.host]) : state.scope.filter((host) => host !== action.host) };
    case "schedule.auto":
      return { ...state, autoRemediate: action.value };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

export function initialServers() {
  return JSON.parse(JSON.stringify(INITIAL_SERVERS)) as Record<string, Record<string, string>>;
}
