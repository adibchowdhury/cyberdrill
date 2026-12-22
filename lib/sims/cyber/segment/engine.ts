import { DEVICES, FLOWS, INTERNET, REMOTE_APPS, SERVICES, ZONES, device, service } from "./scenario";
import type { Flow } from "./scenario";
import { SEGMENT_STATE_VERSION, SEGMENT_TABS } from "./types";
import type { Rule, SegmentAction, SegmentProject, SegmentState } from "./types";

const MAX_CONSOLE = 200;
const MAX_RULES = 30;
const ZONE_IDS = ZONES.map((zone) => zone.id);
const ENDPOINTS = [...ZONE_IDS, "internet", "any"];

export const HELP = [
  "Commands on LT-ACC-12 (192.0.2.57), a user laptop:",
  "  devices                               list the device groups, addresses and zones",
  "  rules                                 print the firewall policy in order",
  "  nmap -Pn -p <ports> <device>          authorised scan of one of our own devices, from this laptop",
  "  test <from> <to> <service>            ask the firewall about one flow, for example: test laptops fileserver smb",
  "  audit                                 check every flow the ticket cares about",
  "Devices: laptops, fileserver, webdb, consoles, phones, cameras, webfront, internet",
  "Services: " + SERVICES.map((item) => item.id).join(", "),
  "Only scan devices on this list. Scanning a network you do not own, or have no written permission to test, is not allowed.",
];

export function zoneOf(state: SegmentState, id: string) {
  if (id === INTERNET.id) return "internet";
  return state.zones[id] || "unassigned";
}

export type Verdict = { allowed: boolean; reason: string; rule: Rule | null; index: number; logged: boolean };

export function ruleText(rule: Rule) {
  const label = (id: string) => (id === "any" ? "any" : id === "internet" ? "internet" : ZONES.find((zone) => zone.id === id)?.label.split(" (")[0] ?? id);
  return `${rule.action} ${label(rule.src)} -> ${label(rule.dst)} ${rule.service === "any" ? "any service" : service(rule.service)?.label ?? rule.service}${rule.log ? " (log)" : ""}`;
}

/** Evaluate one connection: same zone is switched without a firewall; otherwise the first matching rule wins and the end of the policy denies. */
export function evaluate(state: SegmentState, src: string, dst: string, port: number): Verdict {
  const from = zoneOf(state, src);
  const to = zoneOf(state, dst);
  if (from === to && from !== "internet") return { allowed: true, reason: `same zone (${from}): switched, no firewall in the path`, rule: null, index: -1, logged: false };
  for (let index = 0; index < state.rules.length; index += 1) {
    const rule = state.rules[index];
    const matchService = rule.service === "any" || service(rule.service)?.port === port;
    if ((rule.src === "any" || rule.src === from) && (rule.dst === "any" || rule.dst === to) && matchService) {
      return { allowed: rule.action === "allow", reason: `rule ${index + 1}: ${ruleText(rule)}`, rule, index, logged: rule.log };
    }
  }
  return { allowed: false, reason: "no rule matched: implicit deny at the end of the policy", rule: null, index: -1, logged: false };
}

export function flowVerdict(state: SegmentState, flow: Flow) {
  return evaluate(state, flow.src, flow.dst, service(flow.service)?.port ?? 0);
}

export function flowPasses(state: SegmentState, flow: Flow) {
  return flowVerdict(state, flow).allowed === (flow.want === "allow");
}

export function groupPasses(state: SegmentState, group: Flow["group"]) {
  return FLOWS.filter((flow) => flow.group === group).every((flow) => flowPasses(state, flow));
}

export function zonesRight(state: SegmentState) {
  return DEVICES.every((item) => state.zones[item.id] === item.right);
}

/** An allow rule for any service, or from anywhere to anywhere, is the flat network again. */
export function broadAllows(state: SegmentState) {
  return state.rules.filter((rule) => rule.action === "allow" && (rule.service === "any" || (rule.src === "any" && rule.dst === "any")));
}

export function endsWithLoggedDeny(state: SegmentState) {
  const last = state.rules[state.rules.length - 1];
  return !!last && last.action === "deny" && last.src === "any" && last.dst === "any" && last.service === "any" && last.log;
}

export function hygieneOk(state: SegmentState) {
  return broadAllows(state).length === 0 && endsWithLoggedDeny(state);
}

export function remoteRight(state: SegmentState) {
  const { remote } = state;
  return remote.model === "ztna" && remote.mfa && remote.deviceCheck && remote.session === "hourly" && remote.apps.length === 1 && remote.apps[0] === "fileserver";
}

export function fingerprint(state: SegmentState) {
  return JSON.stringify([state.zones, state.rules.map(({ action, src, dst, service: svc, log }) => [action, src, dst, svc, log])]);
}

function note(state: SegmentState, flag: string) {
  return state.ran.includes(flag) ? state : { ...state, ran: [...state.ran, flag] };
}

const PORT_NAMES: Record<number, string> = { 22: "ssh", 53: "domain", 80: "http", 135: "msrpc", 443: "https", 445: "microsoft-ds", 554: "rtsp", 1433: "ms-sql-s", 3389: "ms-wbt-server", 5432: "postgresql", 8443: "https-alt" };

type Result = { state: SegmentState; lines: string[]; error?: boolean };

function parsePorts(text: string): number[] | null {
  const ports = text.split(",").map((part) => Number(part));
  if (ports.length === 0 || ports.length > 12 || ports.some((port) => !Number.isInteger(port) || port < 1 || port > 65535)) return null;
  return [...new Set(ports)].sort((a, b) => a - b);
}

function findDevice(text: string) {
  return device(text) ?? DEVICES.find((item) => item.address === text) ?? null;
}

function nmap(state: SegmentState, args: string[]): Result {
  const flags = args.filter((arg) => arg.startsWith("-") && arg !== "-p");
  const portIndex = args.indexOf("-p");
  if (portIndex < 0 || !args[portIndex + 1]) return { state, lines: ["usage: nmap -Pn -p <ports> <device>   for example: nmap -Pn -p 22,135,445,1433,3389 fileserver"], error: true };
  const ports = parsePorts(args[portIndex + 1]);
  const target = args.filter((arg, index) => !arg.startsWith("-") && index !== portIndex + 1)[0];
  if (!ports) return { state, lines: ["nmap: give the ports as numbers separated by commas, such as 22,445,3389"], error: true };
  const found = target ? findDevice(target) : null;
  if (!found || found.id === "laptops") return { state, lines: [`nmap: ${target ?? "no target"} is not one of our devices. Only scan devices on the list in "devices". You need written permission to scan anything else.`], error: true };
  if (!flags.includes("-Pn")) return { state, lines: ["Note: this lab firewall drops pings, so add -Pn. Example: nmap -Pn -p 445 fileserver"], error: true };
  let next = note(state, `scanned:${found.id}`);
  const lines = ["Starting Nmap 7.94 ( https://nmap.org ) from 192.0.2.57", `Nmap scan report for ${found.address} (${found.label})`, "PORT      STATE     SERVICE"];
  let exposed = false;
  for (const port of ports) {
    const verdict = evaluate(state, "laptops", found.id, port);
    const label = `${port}/tcp`.padEnd(9);
    if (!verdict.allowed) lines.push(`${label} filtered  ${PORT_NAMES[port] ?? "unknown"}`);
    else if (found.listens.includes(port)) {
      lines.push(`${label} open      ${PORT_NAMES[port] ?? "unknown"}`);
      if ([135, 3389, 5432, 22].includes(port)) exposed = true;
    } else lines.push(`${label} closed    ${PORT_NAMES[port] ?? "unknown"}`);
  }
  if (exposed) next = note(next, `exposed:${found.id}`);
  lines.push("Nmap done: 1 IP address scanned from the user laptop");
  return { state: next, lines };
}

function auditLines(state: SegmentState) {
  const lines = FLOWS.map((flow) => {
    const verdict = flowVerdict(state, flow);
    const ok = verdict.allowed === (flow.want === "allow");
    return `${ok ? "PASS" : "FAIL"}  ${flow.src} -> ${flow.dst} ${flow.service.padEnd(5)} should be ${flow.want === "allow" ? "allowed" : "blocked"}; ${verdict.allowed ? "allowed" : "blocked"} (${verdict.reason})`;
  });
  const failed = FLOWS.filter((flow) => !flowPasses(state, flow)).length;
  return [...lines, `${FLOWS.length - failed} of ${FLOWS.length} flows behave as required.`, ...(broadAllows(state).length ? [`WARNING: ${broadAllows(state).length} allow rule(s) cover any service or any-to-any. That is the flat network again.`] : []), ...(endsWithLoggedDeny(state) ? [] : ["WARNING: the policy does not end with an explicit deny that logs. Blocked attempts leave no trace to detect."])];
}

export function runCommand(state: SegmentState, input: string): Result {
  const tokens = input.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { state, lines: [] };
  const [command, ...rest] = tokens;
  if (command === "help") return { state, lines: HELP };
  if (command === "devices") {
    return { state, lines: DEVICES.map((item) => `${item.id.padEnd(11)} ${item.address.padEnd(15)} zone: ${zoneOf(state, item.id).padEnd(11)} ${item.label}`).concat(`${"internet".padEnd(11)} ${INTERNET.address.padEnd(15)} outside the network`) };
  }
  if (command === "rules") {
    if (state.rules.length === 0) return { state, lines: ["The policy is empty. Everything between zones is denied by the implicit deny at the end."] };
    return { state, lines: [...state.rules.map((rule, index) => `${String(index + 1).padStart(2)}. ${ruleText(rule)}`), "    (end of policy: implicit deny)"] };
  }
  if (command === "nmap") return nmap(state, rest);
  if (command === "test") {
    const [from, to, svc] = rest;
    const a = from ? device(from) : null;
    const b = to ? device(to) : null;
    const s = svc ? service(svc) : null;
    if (!a || !b || !s) return { state, lines: ["usage: test <from> <to> <service>   for example: test laptops fileserver smb. Type help for the names."], error: true };
    if (a.id === b.id) return { state, lines: ["test: pick two different devices."], error: true };
    const verdict = evaluate(state, a.id, b.id, s.port);
    return { state, lines: [`${a.id} -> ${b.id} ${s.label}: ${verdict.allowed ? "ALLOWED" : "BLOCKED"} (${verdict.reason})${verdict.logged && !verdict.allowed ? ". The attempt is written to the firewall log." : ""}`] };
  }
  if (command === "audit") return { state: { ...state, audited: fingerprint(state) }, lines: auditLines(state) };
  return { state, lines: [`${command}: command not found. Type help for the commands that work here.`], error: true };
}

function push(state: SegmentState, lines: { kind: "input" | "output" | "error"; text: string }[]): SegmentState {
  return { ...state, console: [...state.console, ...lines].slice(-MAX_CONSOLE) };
}

export function applyAction(project: SegmentProject, state: SegmentState, action: SegmentAction): SegmentState {
  switch (action.type) {
    case "tab.open":
      if (!SEGMENT_TABS.includes(action.tab)) return state;
      return { ...state, tab: action.tab, viewed: state.viewed.includes(action.tab) ? state.viewed : [...state.viewed, action.tab] };
    case "console.run": {
      const input = action.input.slice(0, 300);
      if (!input.trim()) return state;
      if (input.trim() === "clear") return { ...state, console: [] };
      const result = runCommand(state, input);
      const kind = result.error ? "error" : "output";
      return push(result.state, [{ kind: "input", text: input }, ...result.lines.map((text) => ({ kind: kind as "output" | "error", text }))]);
    }
    case "zone.set":
      if (!DEVICES.some((item) => item.id === action.device) || (action.zone !== "" && !ZONE_IDS.includes(action.zone))) return state;
      return { ...state, zones: { ...state.zones, [action.device]: action.zone } };
    case "rule.add": {
      const rule = action.rule;
      if ((rule.action !== "allow" && rule.action !== "deny") || !ENDPOINTS.includes(rule.src) || !ENDPOINTS.includes(rule.dst)) return state;
      if (rule.service !== "any" && !service(rule.service)) return state;
      if (state.rules.length >= MAX_RULES) return state;
      return { ...state, rules: [...state.rules, { id: state.nextRuleId, action: rule.action, src: rule.src, dst: rule.dst, service: rule.service, log: !!rule.log }], nextRuleId: state.nextRuleId + 1 };
    }
    case "rule.move": {
      const index = state.rules.findIndex((rule) => rule.id === action.id);
      const target = index + action.by;
      if (index < 0 || target < 0 || target >= state.rules.length) return state;
      const rules = [...state.rules];
      [rules[index], rules[target]] = [rules[target], rules[index]];
      return { ...state, rules };
    }
    case "rule.remove":
      return { ...state, rules: state.rules.filter((rule) => rule.id !== action.id) };
    case "rule.log":
      return { ...state, rules: state.rules.map((rule) => (rule.id === action.id ? { ...rule, log: action.value } : rule)) };
    case "remote.set": {
      const next = { ...state.remote };
      const settings = action.settings;
      if (settings.model === "vpn" || settings.model === "ztna") next.model = settings.model;
      if (typeof settings.mfa === "boolean") next.mfa = settings.mfa;
      if (typeof settings.deviceCheck === "boolean") next.deviceCheck = settings.deviceCheck;
      if (settings.session === "until-disconnect" || settings.session === "eight-hours" || settings.session === "hourly") next.session = settings.session;
      return { ...state, remote: next };
    }
    case "remote.app": {
      if (!REMOTE_APPS.some((item) => item.id === action.device)) return state;
      const apps = action.value ? (state.remote.apps.includes(action.device) ? state.remote.apps : [...state.remote.apps, action.device]) : state.remote.apps.filter((id) => id !== action.device);
      return { ...state, remote: { ...state.remote, apps } };
    }
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

export function initialSegmentState(): SegmentState {
  return {
    version: SEGMENT_STATE_VERSION,
    project: "segment-a-flat-network",
    tab: "console",
    viewed: ["console"],
    console: [],
    zones: Object.fromEntries(DEVICES.map((item) => [item.id, ""])),
    // The flat network's one rule: everything may talk to everything.
    rules: [{ id: 1, action: "allow", src: "any", dst: "any", service: "any", log: false }],
    nextRuleId: 2,
    remote: { model: "vpn", mfa: false, deviceCheck: false, session: "until-disconnect", apps: [] },
    ran: [],
    audited: null,
    completedAt: null,
  };
}
