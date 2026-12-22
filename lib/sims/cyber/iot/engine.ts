import { DEVICES, ENDPOINTS, FLOWS, HOSTS, OWNERS, QUESTIONS, SEGMENTS, SERVICES, device, service } from "./scenario";
import type { DeviceDef, Flow } from "./scenario";
import { IOT_STATE_VERSION, IOT_TABS } from "./types";
import type { DeviceState, IotAction, IotProject, IotState, Rule } from "./types";

const MAX_CONSOLE = 200;
const MAX_RULES = 40;
const ENDPOINT_IDS = [...ENDPOINTS.map((item) => item.id), "any"];
const KINDS = ["iot", "ot", "it"];
const PORT_SERVICE: Record<number, string> = { 21: "ftp", 22: "ssh", 23: "telnet", 53: "dns", 80: "http", 123: "ntp", 161: "snmp", 443: "https", 445: "smb", 502: "modbus", 554: "rtsp", 8443: "vendor" };
const PORT_NAME: Record<number, string> = { 21: "ftp", 22: "ssh", 23: "telnet", 80: "http", 161: "snmp", 443: "https", 502: "modbus", 554: "rtsp", 8080: "http-proxy" };
const VENDORS: Record<string, string> = { "00:1B:A9": "Vigil Cameras", "3C:2A:F4": "Inkwell Printing", "A4:CF:12": "Glow Displays", "58:8E:81": "Gatekeeper Access", "00:80:F4": "Thermo Controls" };

export const HELP = [
  "Commands on LT-SEC-01 (192.168.20.15), a staff laptop used for authorised checks of our own devices:",
  "  show mac-table                        passive: what the switch has seen, with the address of each",
  "  dhcp leases                           passive: devices that asked the DHCP server for an address",
  "  ip neigh show                         passive: neighbours this laptop's network has seen",
  "  nmap -sn <subnet> [--exclude <ip>]    active ping sweep of one of our subnets",
  "  nmap -sV -p <ports> <target> [--exclude <ip>]   active service scan of a subnet or one device",
  "  devices                               list what you have found, with address and segment",
  "  rules                                 print the firewall policy in order",
  "  test <from> <to> <service>            ask the firewall about one flow, for example: test cam-lobby recorder https",
  "  verify                                verification scan: exposure from the staff network, outbound tests and findings",
  "Subnets: " + SEGMENTS.map((item) => item.subnet).join(", "),
  "Only scan our own subnets, and only with permission. A building controller may stop working if you scan it (lesson 5).",
];

export function initialDevice(def: DeviceDef): DeviceState {
  return {
    found: false,
    inv: { type: "", owner: "", purpose: "" },
    cred: { changed: false, fp: "", vaulted: false },
    services: Object.fromEntries(def.services.map((item) => [item.id, true])),
    fw: { version: def.firmware, source: "", verified: false, backup: false, tested: false, updated: false },
    eol: false,
    zone: "lan",
  };
}

export function initialIotState(project: string): IotState {
  return {
    version: IOT_STATE_VERSION,
    project,
    tab: "console",
    viewed: ["console"],
    console: [],
    devices: Object.fromEntries(DEVICES.map((item) => [item.id, initialDevice(item)])),
    rules: [{ id: 1, action: "allow", src: "any", dst: "any", service: "any", log: false }],
    nextRuleId: 2,
    controllerDisturbed: false,
    ran: [],
    answers: {},
    verified: null,
    completedAt: null,
  };
}

export function endpointOf(state: IotState, id: string) {
  return device(id) ? state.devices[id].zone : id;
}

export function addressOf(state: IotState, def: DeviceDef) {
  return def.address[state.devices[def.id].zone];
}

export type Verdict = { allowed: boolean; reason: string; rule: Rule | null; index: number };

export function endpointLabel(id: string) {
  return id === "any" ? "any" : ENDPOINTS.find((item) => item.id === id)?.label ?? id;
}

export function ruleText(rule: Rule) {
  return `${rule.action} ${endpointLabel(rule.src)} -> ${endpointLabel(rule.dst)} ${rule.service === "any" ? "any service" : service(rule.service)?.label ?? rule.service}${rule.log ? " (log)" : ""}`;
}

export function evaluate(state: IotState, srcId: string, dstId: string, svc: string): Verdict {
  const src = endpointOf(state, srcId);
  const dst = endpointOf(state, dstId);
  if (src === dst) return { allowed: true, reason: "same segment, the firewall is not involved", rule: null, index: -1 };
  for (let index = 0; index < state.rules.length; index += 1) {
    const rule = state.rules[index];
    if ((rule.src === "any" || rule.src === src) && (rule.dst === "any" || rule.dst === dst) && (rule.service === "any" || rule.service === svc)) {
      return { allowed: rule.action === "allow", reason: `rule ${index + 1}: ${ruleText(rule)}`, rule, index };
    }
  }
  return { allowed: false, reason: "no rule matches: implicit deny", rule: null, index: -1 };
}

export function flowPasses(state: IotState, flow: Flow) {
  return evaluate(state, flow.src, flow.dst, flow.service).allowed === (flow.want === "allow");
}

export function endsWithLoggedDeny(state: IotState) {
  const last = state.rules[state.rules.length - 1];
  return !!last && last.action === "deny" && last.src === "any" && last.dst === "any" && last.service === "any" && last.log;
}

/** An allow rule for any service, or from anywhere to anywhere, is the flat network again. */
export function broadAllows(state: IotState) {
  return state.rules.filter((rule) => rule.action === "allow" && (rule.service === "any" || (rule.src === "any" && rule.dst === "any")));
}

export function hygieneOk(state: IotState) {
  return broadAllows(state).length === 0 && endsWithLoggedDeny(state);
}

const BANNED = ["admin", "password", "passw0rd", "camera", "printer", "badge", "display", "controller", "1234", "qwerty", "letmein", "default", "public", "root", "harbour", "northwind"];

export function passwordProblem(password: string): string | null {
  if (password.length < 12) return "it must be at least 12 characters";
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(password)).length;
  if (classes < 3) return "use at least three of: lower case, upper case, digits, symbols";
  const lower = password.toLowerCase();
  if (BANNED.some((word) => lower.includes(word))) return "it contains a guessable word or the device name";
  return null;
}

function hash(text: string) {
  let value = 5381;
  for (let index = 0; index < text.length; index += 1) value = ((value << 5) + value + text.charCodeAt(index)) | 0;
  return (value >>> 0).toString(16);
}

/** The login was changed, is saved in the vault, and differs from every other device's. */
export function credOk(state: IotState, def: DeviceDef) {
  const cred = state.devices[def.id].cred;
  if (!cred.changed || !cred.vaulted) return false;
  return DEVICES.every((other) => other.id === def.id || !state.devices[other.id].cred.changed || state.devices[other.id].cred.fp !== cred.fp);
}

export const credsRight = (state: IotState) => DEVICES.filter((item) => item.hasLogin).every((item) => credOk(state, item));
export const servicesRight = (state: IotState) => DEVICES.every((item) => item.services.every((svc) => state.devices[item.id].services[svc.id] === svc.needed));
export const zonesRight = (state: IotState) => DEVICES.every((item) => state.devices[item.id].zone === item.right);
export const allFound = (state: IotState) => DEVICES.every((item) => state.devices[item.id].found);

export function inventoryRight(state: IotState) {
  return DEVICES.every((item) => {
    const dev = state.devices[item.id];
    return dev.found && dev.inv.type === item.kind && dev.inv.owner === item.owner && dev.inv.purpose.trim().length >= 4;
  });
}

export function firmwareRight(state: IotState) {
  return DEVICES.every((item) => {
    const dev = state.devices[item.id];
    const patched = item.latest === null || (dev.fw.updated && dev.fw.version === item.latest && dev.fw.source === "vendor" && dev.fw.tested);
    return patched && dev.eol === item.eol;
  });
}

export const questionsRight = (state: IotState) => QUESTIONS.every((item) => state.answers[item.id] === item.answer);

function deviceName(id: string) {
  return device(id)?.label ?? ENDPOINTS.find((item) => item.id === id)?.label ?? id;
}

/** Everything still wrong with the configuration, as the verification scan reports it. */
export function findings(state: IotState): string[] {
  const out: string[] = [];
  if (state.controllerDisturbed) out.push("The building controller was scanned and faulted. OT is not scanned actively without the owner's agreement.");
  for (const def of DEVICES) {
    const dev = state.devices[def.id];
    if (!dev.found) out.push(`${def.label}: not in the discovery results yet.`);
    if (def.hasLogin && !credOk(state, def)) out.push(`${def.label}: ${dev.cred.changed ? "password is shared with another device or not saved in the vault" : "factory or shared login still in place"}.`);
    for (const svc of def.services) {
      if (!svc.needed && dev.services[svc.id]) out.push(`${def.label}: ${svc.label} is open and not needed.`);
      if (svc.needed && !dev.services[svc.id]) out.push(`${def.label}: ${svc.label} is switched off but the device needs it.`);
    }
    if (def.latest && dev.fw.version !== def.latest) out.push(`${def.label}: firmware ${dev.fw.version} is old; ${def.latest} is available.`);
    if (def.latest && dev.fw.updated && !dev.fw.tested) out.push(`${def.label}: updated but not tested yet.`);
    if (dev.eol !== def.eol) out.push(`${def.label}: ${def.eol ? "end of life, not flagged for replacement" : "flagged end of life, but the vendor still supports it"}.`);
    if (dev.zone !== def.right) out.push(`${def.label}: sits on ${dev.zone === "lan" ? "the main LAN" : dev.zone === "iot" ? "the IoT VLAN" : "the OT VLAN"}, not the ${def.right === "ot" ? "OT VLAN" : "IoT VLAN"}.`);
  }
  for (const flow of FLOWS) {
    if (!flowPasses(state, flow)) out.push(`Flow ${deviceName(flow.src)} -> ${deviceName(flow.dst)} ${flow.service}: should be ${flow.want === "allow" ? "allowed" : "blocked"} (${flow.why}).`);
  }
  if (broadAllows(state).length) out.push("An allow rule for any service, or from any to any, is still in the policy.");
  if (!endsWithLoggedDeny(state)) out.push("The policy does not end with a deny any-any rule that logs.");
  return out;
}

export function fingerprint(state: IotState) {
  const parts = DEVICES.map((item) => {
    const dev = state.devices[item.id];
    return [item.id, dev.zone, dev.cred.changed, dev.cred.fp, dev.cred.vaulted, dev.services, dev.fw.version, dev.fw.tested, dev.eol];
  });
  return JSON.stringify([parts, state.rules.map(({ action, src, dst, service: svc, log }) => [action, src, dst, svc, log]), state.controllerDisturbed]);
}

type Result = { state: IotState; lines: string[]; error?: boolean };

function say(state: IotState, lines: string[], error = false): IotState {
  const next = lines.map((text) => ({ kind: error ? ("error" as const) : ("output" as const), text }));
  return { ...state, console: [...state.console, ...next].slice(-MAX_CONSOLE) };
}

function mark(state: IotState, flag: string) {
  return state.ran.includes(flag) ? state : { ...state, ran: [...state.ran, flag] };
}

function setDevice(state: IotState, id: string, change: Partial<DeviceState>): IotState {
  return { ...state, devices: { ...state.devices, [id]: { ...state.devices[id], ...change } } };
}

function markFound(state: IotState, ids: string[]) {
  let next = state;
  for (const id of ids) if (!next.devices[id].found) next = setDevice(next, id, { found: true });
  return next;
}

const macOf = (def: DeviceDef) => {
  const index = DEVICES.indexOf(def);
  return `${def.macPrefix}:${(0x40 + index * 7).toString(16).toUpperCase().padStart(2, "0")}:${(0x10 + index * 13).toString(16).toUpperCase()}:${(0x90 + index).toString(16).toUpperCase()}`;
};

function passive(state: IotState, kind: "mac" | "dhcp" | "neigh"): Result {
  if (kind === "mac") {
    const lines = ["Switch MAC address table, joined with the ARP cache", "MAC address         IP address      Port     Maker (from the address prefix)"];
    DEVICES.forEach((def, index) => lines.push(`${macOf(def)}   ${addressOf(state, def).padEnd(14)}  Gi0/${12 + index}   ${VENDORS[def.macPrefix] ?? "unknown"}`));
    lines.push("A prefix tells you who made the card. It does not prove what the device is: check it against the walk-round.");
    return { state: markFound(mark(state, "passive"), DEVICES.map((item) => item.id)), lines };
  }
  if (kind === "dhcp") {
    const leased = DEVICES.filter((item) => item.dhcp);
    const lines = ["DHCP leases", "IP address       MAC address         Hostname"];
    leased.forEach((def) => lines.push(`${addressOf(state, def).padEnd(15)}  ${macOf(def)}   ${def.id.startsWith("cam") ? "ipc-" : def.id === "printer" ? "prn-" : def.id === "display" ? "disp-" : "dev-"}${hash(def.id).slice(0, 4)}`));
    lines.push(`${leased.length} leases. Devices with a fixed address do not appear here.`);
    return { state: markFound(mark(state, "passive"), leased.map((item) => item.id)), lines };
  }
  const here = DEVICES.filter((item) => state.devices[item.id].zone === "lan");
  const lines = here.map((def) => `${addressOf(state, def)} dev eth0 lladdr ${macOf(def).toLowerCase()} REACHABLE`);
  if (!lines.length) lines.push("No neighbours seen on the main LAN.");
  return { state: markFound(mark(state, "passive"), here.map((item) => item.id)), lines };
}

function parsePorts(text: string): number[] | null {
  const ports = text.split(",").map((part) => Number(part));
  if (!ports.length || ports.length > 14 || ports.some((port) => !Number.isInteger(port) || port < 1 || port > 65535)) return null;
  return [...new Set(ports)].sort((a, b) => a - b);
}

function nmap(state: IotState, args: string[]): Result {
  const sweep = args.includes("-sn");
  const scan = args.includes("-sV");
  if (sweep === scan) return { state, lines: ["usage: nmap -sn <subnet> [--exclude <ip>]   or   nmap -sV -p <ports> <target> [--exclude <ip>]"], error: true };
  const excludeAt = args.indexOf("--exclude");
  const excluded = excludeAt >= 0 ? args[excludeAt + 1] : undefined;
  if (excludeAt >= 0 && !excluded) return { state, lines: ["nmap: --exclude needs an address"], error: true };
  const portAt = args.indexOf("-p");
  let ports: number[] = [];
  if (scan) {
    const parsed = portAt >= 0 ? parsePorts(args[portAt + 1] ?? "") : null;
    if (!parsed) return { state, lines: ["nmap: give the ports as numbers separated by commas, for example: nmap -sV -p 22,23,80,443,554 192.168.1.0/24"], error: true };
    ports = parsed;
  }
  const skip = new Set<number>([excludeAt + 1, portAt + 1].filter((index) => index > 0));
  const target = args.filter((arg, index) => !arg.startsWith("-") && !skip.has(index))[0];
  if (!target) return { state, lines: ["nmap: no target given"], error: true };
  const subnet = SEGMENTS.find((item) => item.subnet === target);
  const single = DEVICES.find((item) => addressOf(state, item) === target);
  if (!subnet && !single) return { state, lines: [`nmap: ${target} is not one of our subnets or devices. Only scan networks you are authorised to test.`], error: true };
  const hit = subnet ? DEVICES.filter((item) => state.devices[item.id].zone === subnet.id) : single ? [single] : [];
  const targets = hit.filter((item) => addressOf(state, item) !== excluded);
  const lines = ["Starting Nmap 7.94 ( https://nmap.org ) from 192.168.20.15"];
  let next = markFound(mark(state, sweep ? "sweep" : "svcscan"), targets.filter((item) => item.kind !== "ot").map((item) => item.id));
  let error = false;
  for (const def of targets) {
    const address = addressOf(state, def);
    if (def.kind === "ot") {
      next = { ...markFound(next, [def.id]), controllerDisturbed: true };
      lines.push(`Nmap scan report for ${address}`, "  No response. The building controller has faulted under the scan and the heating has dropped to its fallback.", "  Operations must be told. A defender does not actively scan OT without the owner's agreement.");
      error = true;
      continue;
    }
    if (sweep) {
      lines.push(`Nmap scan report for ${address}`, "Host is up.");
      continue;
    }
    const dev = state.devices[def.id];
    const open = ports.filter((port) => {
      const id = PORT_SERVICE[port];
      return id && dev.services[id] !== undefined && dev.services[id] && evaluate(state, "users", def.id, id).allowed;
    });
    lines.push(`Nmap scan report for ${address} (${def.label})`);
    if (open.length) {
      lines.push("PORT      STATE  SERVICE");
      for (const port of open) lines.push(`${`${port}/tcp`.padEnd(9)} open   ${PORT_NAME[port] ?? "unknown"}`);
    } else lines.push("All scanned ports are closed or filtered.");
  }
  if (excluded) lines.push(`Excluded from the scan: ${excluded}`);
  lines.push(`Nmap done: ${targets.length} host${targets.length === 1 ? "" : "s"} scanned`);
  return { state: next, lines, error };
}

function verifyScan(state: IotState): Result {
  const lines = ["Verification scan from the staff network (192.168.20.0/24). Nothing is sent to the building controller: its exposure is read from the firewall policy.", "", "Services a staff laptop can reach on each device:"];
  for (const def of DEVICES) {
    const dev = state.devices[def.id];
    if (def.kind === "ot") {
      const reachable = def.services.some((svc) => evaluate(state, "users", def.id, svc.id).allowed);
      lines.push(`  ${def.label} (${addressOf(state, def)}): ${reachable ? "reachable from staff laptops (Modbus has no login)" : "not reachable"}`);
      continue;
    }
    const open = def.services.filter((svc) => dev.services[svc.id] && evaluate(state, "users", def.id, svc.id).allowed).map((svc) => svc.label);
    lines.push(`  ${def.label} (${addressOf(state, def)}): ${open.length ? open.join(", ") : "nothing reachable"}`);
  }
  lines.push("", "Flow tests (default deny):");
  for (const flow of FLOWS) lines.push(`  ${flowPasses(state, flow) ? "PASS" : "FAIL"}  ${deviceName(flow.src)} -> ${deviceName(flow.dst)} ${flow.service}: should be ${flow.want === "allow" ? "allowed" : "blocked"}`);
  const found = findings(state);
  lines.push("", found.length ? `${found.length} finding${found.length === 1 ? "" : "s"}:` : "No findings. Every device is inventoried, hardened, patched or flagged, isolated, and reaches only what it needs.", ...found.map((item) => `  - ${item}`));
  return { state: { ...mark(state, "verify"), verified: fingerprint(state) }, lines };
}

function runConsole(state: IotState, raw: string): IotState {
  const input = raw.trim().slice(0, 200);
  if (!input) return state;
  const base: IotState = { ...state, console: [...state.console, { kind: "input" as const, text: input }].slice(-MAX_CONSOLE) };
  const words = input.split(/\s+/);
  const name = words[0].toLowerCase();
  const sub = words.slice(1).join(" ").toLowerCase();
  const done = (result: Result) => say(result.state, result.lines, result.error);
  if (name === "help") return say(base, HELP);
  if (name === "clear") return { ...base, console: [] };
  if (name === "show" && (sub === "mac-table" || sub === "mac address-table")) return done(passive(base, "mac"));
  if (name === "dhcp" && sub === "leases") return done(passive(base, "dhcp"));
  if (name === "ip" && sub === "neigh show") return done(passive(base, "neigh"));
  if (name === "nmap") return done(nmap(base, words.slice(1)));
  if (name === "verify") return done(verifyScan(base));
  if (name === "devices") {
    const seen = DEVICES.filter((item) => base.devices[item.id].found);
    if (!seen.length) return say(base, ["Nothing found yet. Try a passive source first: show mac-table or dhcp leases."]);
    return say(base, seen.map((def) => `${def.id.padEnd(12)} ${addressOf(base, def).padEnd(15)} ${base.devices[def.id].zone.toUpperCase().padEnd(4)} ${def.label}`));
  }
  if (name === "rules") return say(base, base.rules.map((rule, index) => `${index + 1}. ${ruleText(rule)}`).concat("(end) implicit deny"));
  if (name === "test") {
    const [from, to, svc] = words.slice(1);
    const known = (id?: string) => !!id && (!!device(id) || ENDPOINTS.some((item) => item.id === id));
    if (!known(from) || !known(to) || !svc || !service(svc)) {
      return say(base, ["usage: test <from> <to> <service>   for example: test cam-lobby recorder https", `Names: ${[...DEVICES.map((item) => item.id), ...HOSTS.map((item) => item.id)].join(", ")}`, `Services: ${SERVICES.map((item) => item.id).join(", ")}`], true);
    }
    const verdict = evaluate(base, from, to, svc);
    return say(mark(base, "test"), [`${verdict.allowed ? "ALLOWED" : "BLOCKED"}: ${from} -> ${to} ${svc}. ${verdict.reason}`]);
  }
  return say(base, [`${name}: command not found. Type help.`], true);
}

export function applyAction(project: IotProject, state: IotState, action: IotAction): IotState {
  switch (action.type) {
    case "tab.open":
      return IOT_TABS.includes(action.tab) ? { ...state, tab: action.tab, viewed: state.viewed.includes(action.tab) ? state.viewed : [...state.viewed, action.tab] } : state;
    case "console.run":
      return runConsole(state, action.input);
    case "inv.set": {
      const def = device(action.device);
      if (!def || !state.devices[def.id].found || !KINDS.includes(action.kind) || !OWNERS.includes(action.owner)) return state;
      return setDevice(state, def.id, { inv: { type: action.kind, owner: action.owner, purpose: action.purpose.slice(0, 120) } });
    }
    case "cred.set": {
      const def = device(action.device);
      if (!def || !def.hasLogin || !state.devices[def.id].found) return state;
      const problem = passwordProblem(action.password);
      if (problem) return say(state, [`${def.label}: password rejected, ${problem}.`], true);
      const fp = hash(action.password);
      const clash = DEVICES.find((other) => other.id !== def.id && state.devices[other.id].cred.changed && state.devices[other.id].cred.fp === fp);
      const next = setDevice(state, def.id, { cred: { changed: true, fp, vaulted: action.vaulted } });
      const notes = [`${def.label}: login changed.${action.vaulted ? " Saved in the password vault." : " Not saved in the vault yet."}`];
      if (clash) notes.push(`Warning: ${clash.label} uses the same password. Every device needs its own.`);
      return say(next, notes);
    }
    case "svc.set": {
      const def = device(action.device);
      const svc = def?.services.find((item) => item.id === action.service);
      if (!def || !svc || !state.devices[def.id].found) return state;
      if (def.kind === "ot") return say(state, [`${def.label}: not changed. Changes to operational technology are agreed with its owner and made in a maintenance window.`], true);
      const next = setDevice(state, def.id, { services: { ...state.devices[def.id].services, [svc.id]: action.enabled } });
      const broken = !action.enabled && svc.needed;
      return say(next, [`${def.label}: ${svc.label} ${action.enabled ? "switched on" : "switched off"}.${broken ? " The device needs it and stops working." : ""}`], broken);
    }
    case "fw.source": {
      const def = device(action.device);
      if (!def || !def.latest || !state.devices[def.id].found || (action.source !== "vendor" && action.source !== "forum")) return state;
      const dev = state.devices[def.id];
      return setDevice(state, def.id, { fw: { ...dev.fw, source: action.source, verified: false } });
    }
    case "fw.backup": {
      const def = device(action.device);
      if (!def || !def.latest || !state.devices[def.id].found) return state;
      const dev = state.devices[def.id];
      return say(setDevice(state, def.id, { fw: { ...dev.fw, backup: true } }), [`${def.label}: settings saved so the device can be rolled back.`]);
    }
    case "fw.verify": {
      const def = device(action.device);
      if (!def || !def.latest || !state.devices[def.id].found) return state;
      const dev = state.devices[def.id];
      if (!dev.fw.source) return say(state, [`${def.label}: choose where the firmware came from first.`], true);
      if (dev.fw.source === "forum") return say(setDevice(state, def.id, { fw: { ...dev.fw, verified: false } }), [`${def.label}: the file from the forum does not match the SHA-256 hash the vendor publishes. Do not install it.`], true);
      return say(setDevice(state, def.id, { fw: { ...dev.fw, verified: true } }), [`${def.label}: ${def.latest} downloaded from the vendor's site; its SHA-256 hash matches the published one.`]);
    }
    case "fw.install": {
      const def = device(action.device);
      if (!def || !state.devices[def.id].found) return state;
      const dev = state.devices[def.id];
      if (!def.latest) return say(state, [`${def.label}: the vendor publishes no update for this device.`], true);
      if (dev.fw.updated) return state;
      if (!dev.fw.backup) return say(state, [`${def.label}: not installed. Save the settings first so a failed update can be rolled back.`], true);
      if (!dev.fw.verified) return say(state, [`${def.label}: not installed. Check the file's hash against the vendor's first.`], true);
      const pilot = DEVICES.find((other) => other.id !== def.id && other.model === def.model && state.devices[other.id].fw.updated && !state.devices[other.id].fw.tested);
      if (pilot) return say(state, [`${def.label}: not installed. Test the update on ${pilot.label} first; do not update every device at once.`], true);
      return say(setDevice(state, def.id, { fw: { ...dev.fw, version: def.latest, updated: true, tested: false } }), [`${def.label}: firmware ${def.latest} installed. Test it before updating the next device.`]);
    }
    case "fw.test": {
      const def = device(action.device);
      if (!def || !state.devices[def.id].fw.updated) return state;
      const dev = state.devices[def.id];
      return say(setDevice(state, def.id, { fw: { ...dev.fw, tested: true } }), [`${def.label}: after the update it still works and reports firmware ${dev.fw.version}.`]);
    }
    case "eol.set": {
      const def = device(action.device);
      if (!def || !state.devices[def.id].found || def.kind === "ot") return state;
      return say(setDevice(state, def.id, { eol: !!action.value }), [`${def.label}: ${action.value ? "flagged end of life and added to the replacement plan" : "end-of-life flag removed"}.`]);
    }
    case "zone.set": {
      const def = device(action.device);
      if (!def || !state.devices[def.id].found || !SEGMENTS.some((item) => item.id === action.zone)) return state;
      const zone = action.zone as DeviceState["zone"];
      return say(setDevice(state, def.id, { zone }), [`${def.label}: moved to ${SEGMENTS.find((item) => item.id === zone)?.label.split(" (")[0]}, address ${def.address[zone]}.`]);
    }
    case "rule.add": {
      const { rule } = action;
      if (state.rules.length >= MAX_RULES || (rule.action !== "allow" && rule.action !== "deny") || !ENDPOINT_IDS.includes(rule.src) || !ENDPOINT_IDS.includes(rule.dst)) return state;
      if (rule.service !== "any" && !service(rule.service)) return state;
      return { ...state, rules: [...state.rules, { ...rule, log: !!rule.log, id: state.nextRuleId }], nextRuleId: state.nextRuleId + 1 };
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
      return { ...state, rules: state.rules.map((rule) => (rule.id === action.id ? { ...rule, log: !!action.value } : rule)) };
    case "answer.set": {
      const question = QUESTIONS.find((item) => item.id === action.question);
      if (!question || !question.options.some((item) => item.id === action.value)) return state;
      return { ...state, answers: { ...state.answers, [question.id]: action.value } };
    }
    case "ticket.submit":
      if (state.completedAt || !project.tasks.every((task) => task.check(state))) return state;
      return { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
    default:
      return state;
  }
}
