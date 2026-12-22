import { GATEWAY, GROUPS, LOGGING_SWITCHES, LOG_FIELDS, QUESTIONS, RESOURCES, RIGHT_SCOPE, SIGNIN_LOG, SPRAY_SOURCE, TESTS } from "./scenario";
import type { RemoteTest } from "./scenario";
import { VPN_STATE_VERSION, VPN_TABS } from "./types";
import type { GatewaySettings, Protocol, TestResult, VpnAction, VpnProject, VpnState } from "./types";

const MAX_CONSOLE = 200;
const MAX_LOG = 120;
const MAX_BLOCKED = 20;
const MODERN: Protocol[] = ["ikev2", "tls", "wireguard"];
const PREFERENCE: Protocol[] = ["tls", "ikev2", "wireguard", "ikev1-psk", "pptp"];

export const HELP = [
  "Commands on the Northwind remote access console (this is a HackLynx simulation):",
  `  nmap -Pn -sT -p <ports> ${GATEWAY}    scan the gateway's TCP ports from the internet (authorised: it is ours)`,
  `  nmap -Pn -sU -p <ports> ${GATEWAY}    scan its UDP ports`,
  "  logs                                  print the gateway sign-in log from Tuesday 03:00 UTC",
  "  logs summary                          count failed sign-ins by source address",
  "  gwlog                                 print the connection log written by your remote-user tests",
  "  config                                print the gateway settings as they stand",
  "Only scan the gateway above. Scanning a network you do not own, or have no written permission to test, is not allowed.",
];

export function offered(gw: GatewaySettings): Protocol[] {
  const list: Protocol[] = [];
  if (MODERN.includes(gw.protocol)) list.push(gw.protocol);
  if (gw.protocol === "ikev1-psk" || gw.ikev1) list.push("ikev1-psk");
  if (gw.pptp) list.push("pptp");
  return list;
}

/** A bare WireGuard gateway has no user login, MFA or device checks of its own (lesson 3), and none is added here. */
export const hasIdentityLayer = (gw: GatewaySettings) => gw.protocol !== "wireguard";

export function protocolRight(state: VpnState) {
  const { gw } = state;
  if (!MODERN.includes(gw.protocol) || gw.pptp || gw.ikev1) return false;
  return gw.protocol === "wireguard" || (gw.cipher === "aes-gcm" && (gw.protocol !== "tls" || gw.minTls !== "1.0"));
}
export const exposureRight = (state: VpnState) => state.gw.mgmt === "internal" && state.gw.patched;
export const identityRight = (state: VpnState) => state.gw.auth === "directory-cert" && !state.gw.localAccounts && hasIdentityLayer(state.gw);
export const mfaRight = (state: VpnState) => {
  const { gw } = state;
  return gw.mfa && hasIdentityLayer(gw) && gw.mfaScope === "all" && (gw.mfaMethod === "fido2" || gw.mfaMethod === "number-match") && gw.lockout;
};
export const postureRight = (state: VpnState) => state.gw.posture === "continuous" && hasIdentityLayer(state.gw);
export const scopeRight = (state: VpnState) => GROUPS.every((group) => sameSet(state.scope[group.id] ?? [], RIGHT_SCOPE[group.id]));
export const tunnelRight = (state: VpnState) => state.gw.tunnel === "split" && state.gw.dns === "company";
export const loggingRight = (state: VpnState) => LOG_FIELDS.every((id) => state.logging[id]) && !!state.logging.siem && !!state.logging["a-spray"];
export const revokeRight = (state: VpnState) => state.gw.revoke;
export const investigated = (state: VpnState) => state.ran.includes("logs:read") && state.blocked.includes(SPRAY_SOURCE) && state.blocked.every((address) => TESTS.every((test) => test.source !== address || test.expect === "refuse"));
export const questionsRight = (state: VpnState) => QUESTIONS.every((question) => state.answers[question.id] === question.right);

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && b.every((item) => a.includes(item));
}

export function fingerprint(state: VpnState) {
  return JSON.stringify([state.gw, state.scope, [...state.blocked].sort(), state.logging]);
}

export const scansRight = (state: VpnState) => state.scans.tcp === fingerprint(state) && state.scans.udp === fingerprint(state) && protocolRight(state) && exposureRight(state);
export const testsRight = (state: VpnState) => TESTS.every((test) => state.results[test.id]?.fp === fingerprint(state) && state.results[test.id].ok);

function groupScope(state: VpnState, test: RemoteTest) {
  if (test.identity === "shared" || test.identity === "local") return RESOURCES.map((item) => item.id);
  return state.scope[test.group] ?? [];
}

export type Outcome = { connected: boolean; reached: string[]; lines: string[]; stage: string; user: string; protocol: Protocol | null };

/** Walk one remote user through the gateway: reach, sign-in, MFA, device, then what the group may reach. */
export function connect(state: VpnState, test: RemoteTest): Outcome {
  const { gw } = state;
  const lines: string[] = [];
  const refuse = (stage: string, reason: string, protocol: Protocol | null = null): Outcome => ({ connected: false, reached: [], lines: [...lines, `Refused at ${stage}: ${reason}`], stage, user: test.who, protocol });
  if (test.kind === "leaver") {
    lines.push("Mei's directory account was disabled at 09:00; her session from 08:30 is still open.");
    if (gw.revoke) return refuse("revocation", "disabling the account ended the VPN session and blocks reconnection");
    return { connected: true, reached: ["fileserver"], lines: [...lines, "Session still open: disabling the account did not end it. She keeps reaching the file server."], stage: "connected", user: test.who, protocol: "tls" };
  }
  if (state.blocked.includes(test.source)) return refuse("gateway", `source ${test.source} is on the block list`);
  const usable = PREFERENCE.filter((protocol) => test.protocols.includes(protocol) && offered(gw).includes(protocol) && (test.network === "open" || protocol === "tls"));
  if (usable.length === 0) {
    const why = test.network === "tcp443" ? "this network only lets TCP 443 out, so only a TLS VPN gets through" : "the gateway offers nothing this client speaks";
    return refuse("connection", why);
  }
  const protocol = usable[0];
  lines.push(`Client reaches the gateway at ${GATEWAY} over ${protocol === "ikev1-psk" ? "IKEv1 aggressive mode" : protocol.toUpperCase()}.`);
  if (protocol === "pptp" || protocol === "ikev1-psk") lines.push("Warning: this protocol is retired (broken or open to guessing). Connections should not use it.");
  if (test.identity === "shared") {
    if (gw.auth !== "shared") return refuse("sign-in", "the shared account is switched off; people sign in with their own account", protocol);
    lines.push("Signed in with the shared account: the log cannot say who this is.");
  } else if (test.identity === "local") {
    if (!gw.localAccounts) return refuse("sign-in", "built-in gateway accounts are switched off", protocol);
    lines.push("Signed in with a built-in gateway account that sits outside the MFA policy.");
  } else lines.push(`Signed in as ${test.who} with a password.`);
  if (gw.mfa && hasIdentityLayer(gw) && (gw.mfaScope === "all" || test.admin) && test.identity !== "local") {
    const m = gw.mfaMethod;
    const phishable = m === "sms" || m === "push";
    const hasFactor = m === "fido2" ? test.fido2 : test.phone;
    if (test.attack === "phish") {
      if (!phishable) return refuse("MFA", m === "fido2" ? "a hardware key is bound to the real site, so a phished code or prompt flood does nothing" : "number matching needs the number from the real sign-in screen, so tapping Approve is not enough", protocol);
      lines.push(m === "sms" ? "A phished text-message code was accepted." : "The flood of push prompts ended with Approve.");
    } else if (!hasFactor) return refuse("MFA", "no second factor presented", protocol);
    else lines.push(`MFA passed (${m}).`);
  } else if (test.identity !== "local") lines.push("No MFA is required for this sign-in.");
  if (gw.auth === "directory-cert" && test.device === "unmanaged") return refuse("device certificate", "this device holds no company certificate", protocol);
  if (gw.posture !== "off" && hasIdentityLayer(gw)) {
    if (test.device !== "managed-ok") return refuse("device check", "the device is not managed and healthy", protocol);
    lines.push("Device check passed: managed, disk encrypted, patched, endpoint agent running.");
  } else lines.push("No device check: any device that can sign in gets through.");
  const scope = groupScope(state, test);
  const reached = test.wants.filter((id) => scope.includes(id) || scope.includes("lan"));
  const denied = test.wants.filter((id) => !reached.includes(id));
  lines.push(`Reached: ${reached.length ? reached.join(", ") : "nothing"}.${denied.length ? ` Not allowed: ${denied.join(", ")}.` : ""}`);
  if (test.kind === "unhealthy") {
    lines.push("Ten minutes later the endpoint agent stops and the disk is decrypted.");
    if (gw.posture === "continuous" && hasIdentityLayer(gw)) return refuse("continuous device check", "the device became unhealthy, so the session was cut");
    lines.push("The gateway only checked at sign-in, so the session stays up.");
  }
  if (test.kind === "traffic") {
    lines.push(gw.tunnel === "split" ? "Video call goes straight to the internet; only the office ranges use the tunnel." : "Full tunnel: the video call also goes through the office link. With about 30 home workers that saturates 100 Mbps.");
    lines.push(gw.dns === "company" ? "The internal name resolves through the company resolver, which also applies DNS filtering." : "DNS stays on the home router: the internal name fails to resolve and DNS filtering is bypassed (a DNS leak).");
  }
  return { connected: true, reached, lines, stage: "connected", user: test.who, protocol };
}

export function testOk(state: VpnState, test: RemoteTest, outcome: Outcome) {
  if (test.expect === "refuse") return !outcome.connected;
  if (!outcome.connected || !sameSet(outcome.reached, test.expectReach)) return false;
  if (test.kind === "traffic") return state.gw.tunnel === "split" && state.gw.dns === "company";
  return true;
}

function logLine(state: VpnState, test: RemoteTest, outcome: Outcome, n: number) {
  const on = state.logging;
  const parts: string[] = [];
  const stamp = `09:${String(n % 60).padStart(2, "0")}:00`;
  if (on.who) parts.push(`user=${state.gw.auth === "shared" && test.identity !== "local" ? "vpn-shared" : test.who} device=${test.deviceName}`);
  if (on.source) parts.push(`src=${test.source}`);
  if (on.vpnAddr && outcome.connected) parts.push(`assigned=10.30.0.${100 + (n % 100)}`);
  if (on.times) parts.push(outcome.connected ? "start=" + stamp.slice(0, 5) + " bytes_out=" + (4096 * (n + 1)) : "bytes_out=0");
  if (on.result) parts.push(`result=${outcome.connected ? "OK" : "DENIED"} stage=${outcome.stage.replace(/ /g, "-")}`);
  return `${stamp} VPN ${parts.length ? parts.join(" ") : "event (the gateway records no details)"}`;
}

export function runTest(state: VpnState, test: RemoteTest): VpnState {
  const outcome = connect(state, test);
  const ok = testOk(state, test, outcome);
  const result: TestResult = { fp: fingerprint(state), ok, lines: [...outcome.lines, ok ? "Expected result." : test.expect === "connect" ? "Not what the ticket needs: this user should connect and reach only what the job needs." : "Not what the ticket needs: this must not get in."] };
  return { ...state, results: { ...state.results, [test.id]: result }, log: [...state.log, logLine(state, test, outcome, state.log.length)].slice(-MAX_LOG) };
}

function exposedPorts(gw: GatewaySettings) {
  const tcp: number[] = [];
  const udp: number[] = [];
  if (offered(gw).includes("tls")) tcp.push(443);
  if (gw.pptp) tcp.push(1723);
  if (gw.mgmt === "internet") tcp.push(8443);
  if (offered(gw).includes("ikev2") || offered(gw).includes("ikev1-psk")) udp.push(500);
  if (offered(gw).includes("ikev2")) udp.push(4500);
  if (gw.protocol === "wireguard") udp.push(51820);
  return { tcp, udp };
}

const NAMES: Record<string, string> = { "tcp/443": "https (TLS VPN)", "tcp/1723": "pptp", "tcp/8443": "https-alt (gateway management page)", "udp/500": "isakmp (IKE)", "udp/4500": "ipsec-nat-t", "udp/51820": "unknown (WireGuard)" };

type Result = { state: VpnState; lines: string[]; error?: boolean };

function note(state: VpnState, flag: string) {
  return state.ran.includes(flag) ? state : { ...state, ran: [...state.ran, flag] };
}

function nmap(state: VpnState, args: string[]): Result {
  const portIndex = args.indexOf("-p");
  const usage = { state, lines: [`usage: nmap -Pn -sT -p 443,1723,8443 ${GATEWAY}   or   nmap -Pn -sU -p 500,4500,51820 ${GATEWAY}`], error: true };
  if (portIndex < 0 || !args[portIndex + 1]) return usage;
  const ports = args[portIndex + 1].split(",").map(Number);
  if (ports.length > 12 || ports.some((port) => !Number.isInteger(port) || port < 1 || port > 65535)) return { state, lines: ["nmap: give the ports as numbers separated by commas, such as 443,1723"], error: true };
  const target = args.filter((arg, index) => !arg.startsWith("-") && index !== portIndex + 1)[0];
  if (target !== GATEWAY) return { state, lines: [`nmap: ${target ?? "no target"} is not our gateway (${GATEWAY}). You need written permission to scan anything else.`], error: true };
  const flags = args.filter((arg) => arg.startsWith("-") && arg !== "-p");
  if (!flags.includes("-Pn")) return { state, lines: ["Note: the gateway drops pings, so add -Pn."], error: true };
  const udp = flags.includes("-sU");
  if (!udp && !flags.includes("-sT")) return { state, lines: ["Choose a scan type: -sT for TCP or -sU for UDP."], error: true };
  const open = exposedPorts(state.gw)[udp ? "udp" : "tcp"];
  const lines = ["Starting Nmap 7.94 ( https://nmap.org ) from 198.51.100.200 (outside our network)", `Nmap scan report for ${GATEWAY}`, "PORT        STATE          SERVICE"];
  for (const port of [...new Set(ports)].sort((a, b) => a - b)) {
    const key = `${udp ? "udp" : "tcp"}/${port}`;
    const label = key.padEnd(11);
    if (open.includes(port) && port === 51820) lines.push(`${label} open|filtered ${NAMES[key]}`);
    else if (open.includes(port)) lines.push(`${label} open           ${NAMES[key]}`);
    else lines.push(`${label} ${udp ? "closed        " : "filtered      "} unknown`);
  }
  if (udp && state.gw.protocol === "wireguard") lines.push("Note: WireGuard stays silent to packets from unknown peers, so a scan cannot tell it from a filtered port.");
  lines.push("Nmap done: 1 IP address scanned");
  let next = note(state, udp ? "scan:udp" : "scan:tcp");
  next = { ...next, scans: { ...next.scans, [udp ? "udp" : "tcp"]: fingerprint(state) } };
  return { state: next, lines };
}

function configLines(state: VpnState) {
  const { gw } = state;
  return [
    `VPN type: ${gw.protocol}; PPTP fallback: ${gw.pptp ? "on" : "off"}; IKEv1 aggressive fallback: ${gw.ikev1 ? "on" : "off"}`,
    `Cipher: ${gw.protocol === "wireguard" ? "fixed by WireGuard" : gw.cipher}${gw.protocol === "tls" ? `; minimum TLS ${gw.minTls}` : ""}`,
    `Sign-in: ${gw.auth}; built-in accounts: ${gw.localAccounts ? "on" : "off"}; lockout: ${gw.lockout ? "on" : "off"}`,
    `MFA: ${gw.mfa ? `${gw.mfaMethod}, for ${gw.mfaScope === "all" ? "every user" : "administrators only"}` : "off"}; device check: ${gw.posture}`,
    `Management page: ${gw.mgmt === "internet" ? "open to the internet" : "internal only"}; firmware ${gw.patched ? "current" : "three years old"}`,
    `Tunnel: ${gw.tunnel}; DNS: ${gw.dns === "company" ? "company resolver" : "device default"}; disabling an account ends sessions: ${gw.revoke ? "yes" : "no"}`,
  ];
}

export function runCommand(state: VpnState, input: string): Result {
  const tokens = input.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { state, lines: [] };
  const [command, ...rest] = tokens;
  if (command === "help") return { state, lines: HELP };
  if (command === "nmap") return nmap(state, rest);
  if (command === "config") return { state, lines: configLines(state) };
  if (command === "gwlog") return { state, lines: state.log.length ? state.log : ["The gateway log is empty. Run a remote-user test on the Test tab first."] };
  if (command === "logs") {
    if (rest[0] === "summary") {
      const failures = new Map<string, Set<string>>();
      let successes = "";
      for (const line of SIGNIN_LOG) {
        const user = /user=(\S+)/.exec(line)?.[1] ?? "";
        const src = /src=(\S+)/.exec(line)?.[1] ?? "";
        if (line.includes("auth FAIL")) failures.set(src, (failures.get(src) ?? new Set()).add(user));
        if (line.includes("auth OK")) successes = `${src} then signed in OK as ${user}`;
      }
      return { state: note(state, "logs:summary"), lines: [...[...failures].map(([src, users]) => `${src}: failed sign-ins for ${users.size} different users`), successes ? `Followed by a success: ${successes}` : ""].filter(Boolean) };
    }
    return { state: note(state, "logs:read"), lines: SIGNIN_LOG };
  }
  return { state, lines: [`${command}: command not found. Type help for the commands that work here.`], error: true };
}

function push(state: VpnState, lines: { kind: "input" | "output" | "error"; text: string }[]): VpnState {
  return { ...state, console: [...state.console, ...lines].slice(-MAX_CONSOLE) };
}

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
export function validBlockAddress(text: string) {
  const match = IPV4.exec(text);
  if (!match || match.slice(1).some((part) => Number(part) > 255)) return false;
  return text.startsWith("198.51.100.") || text.startsWith("203.0.113.") || text.startsWith("192.0.2.");
}

export function applyAction(project: VpnProject, state: VpnState, action: VpnAction): VpnState {
  switch (action.type) {
    case "tab.open":
      if (!VPN_TABS.includes(action.tab)) return state;
      return { ...state, tab: action.tab, viewed: state.viewed.includes(action.tab) ? state.viewed : [...state.viewed, action.tab] };
    case "console.run": {
      const input = action.input.slice(0, 300);
      if (!input.trim()) return state;
      if (input.trim() === "clear") return { ...state, console: [] };
      const result = runCommand(state, input);
      const kind = result.error ? "error" : "output";
      return push(result.state, [{ kind: "input", text: input }, ...result.lines.map((text) => ({ kind: kind as "output" | "error", text }))]);
    }
    case "gw.set": {
      const next = { ...state.gw };
      const s = action.settings;
      if (s.protocol && ["ikev1-psk", "ikev2", "tls", "wireguard"].includes(s.protocol)) next.protocol = s.protocol;
      if (typeof s.pptp === "boolean") next.pptp = s.pptp;
      if (typeof s.ikev1 === "boolean") next.ikev1 = s.ikev1;
      if (s.cipher && ["3des-sha1", "aes-cbc-sha1", "aes-gcm"].includes(s.cipher)) next.cipher = s.cipher;
      if (s.minTls && ["1.0", "1.2", "1.3"].includes(s.minTls)) next.minTls = s.minTls;
      if (s.auth && ["shared", "directory", "directory-cert"].includes(s.auth)) next.auth = s.auth;
      if (typeof s.localAccounts === "boolean") next.localAccounts = s.localAccounts;
      if (typeof s.mfa === "boolean") next.mfa = s.mfa;
      if (s.mfaScope === "admins" || s.mfaScope === "all") next.mfaScope = s.mfaScope;
      if (s.mfaMethod && ["sms", "push", "number-match", "fido2"].includes(s.mfaMethod)) next.mfaMethod = s.mfaMethod;
      if (typeof s.lockout === "boolean") next.lockout = s.lockout;
      if (s.posture === "off" || s.posture === "login" || s.posture === "continuous") next.posture = s.posture;
      if (s.mgmt === "internet" || s.mgmt === "internal") next.mgmt = s.mgmt;
      if (typeof s.patched === "boolean") next.patched = s.patched;
      if (s.tunnel === "full" || s.tunnel === "split") next.tunnel = s.tunnel;
      if (s.dns === "device" || s.dns === "company") next.dns = s.dns;
      if (typeof s.revoke === "boolean") next.revoke = s.revoke;
      return { ...state, gw: next };
    }
    case "scope.set": {
      if (!GROUPS.some((group) => group.id === action.group) || !RESOURCES.some((item) => item.id === action.resource)) return state;
      const current = state.scope[action.group] ?? [];
      const list = action.value ? (current.includes(action.resource) ? current : [...current, action.resource]) : current.filter((id) => id !== action.resource);
      return { ...state, scope: { ...state.scope, [action.group]: list } };
    }
    case "block.add": {
      const address = action.address.trim();
      if (!validBlockAddress(address) || state.blocked.includes(address) || state.blocked.length >= MAX_BLOCKED) return state;
      return { ...state, blocked: [...state.blocked, address] };
    }
    case "block.remove":
      return { ...state, blocked: state.blocked.filter((address) => address !== action.address) };
    case "logging.set":
      if (!LOGGING_SWITCHES.some((item) => item.id === action.id)) return state;
      return { ...state, logging: { ...state.logging, [action.id]: !!action.value } };
    case "test.run": {
      if (action.id === "all") return TESTS.reduce((current, test) => runTest(current, test), state);
      const test = TESTS.find((item) => item.id === action.id);
      return test ? runTest(state, test) : state;
    }
    case "answer.set": {
      const question = QUESTIONS.find((item) => item.id === action.question);
      if (!question || !question.options.some((option) => option.id === action.value)) return state;
      return { ...state, answers: { ...state.answers, [action.question]: action.value } };
    }
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

export function initialVpnState(): VpnState {
  return {
    version: VPN_STATE_VERSION,
    project: "secure-remote-access-for-staff",
    tab: "console",
    viewed: ["console"],
    console: [],
    // Today: IPsec with IKEv1 aggressive mode and one pre-shared key, PPTP as a fallback, one shared account, no MFA.
    gw: { protocol: "ikev1-psk", pptp: true, ikev1: true, cipher: "3des-sha1", minTls: "1.0", auth: "shared", localAccounts: true, mfa: false, mfaScope: "admins", mfaMethod: "sms", lockout: false, posture: "off", mgmt: "internet", patched: false, tunnel: "full", dns: "device", revoke: false },
    scope: { finance: ["lan"], office: ["lan"], contractor: ["lan"] },
    blocked: [],
    logging: {},
    results: {},
    log: [],
    scans: { tcp: null, udp: null },
    ran: [],
    answers: {},
    completedAt: null,
  };
}
