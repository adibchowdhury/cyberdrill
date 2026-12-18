import { formatIp, parseIp } from "./addressing";
import type { DeviceId, MachineState } from "./types";

/**
 * The "central logging and time" lab for module 12. RTR1 is a Cisco IOS-style router on a management
 * network (10.0.0.0/24) with two internal NTP servers and one syslog server, SYSLOG1. Its clock runs a
 * few minutes fast, it logs only to its own memory and uses uptime stamps. Everything follows the
 * configuration the learner enters: NTP only synchronizes with a real server, after a few minutes, and a
 * log message only reaches SYSLOG1 when logging is pointed at it and its severity passes the trap level.
 *
 * Simulated time: every command the learner enters moves the lab's clock on by one minute, so the NTP
 * association can finish synchronizing without the learner waiting in real time.
 */

export const NTP_SERVERS = ["10.0.0.10", "10.0.0.11"];
export const SYSLOG_IP = "10.0.0.20";
export const ROUTER_IP = "10.0.0.2";
export const LOOPBACK_IP = "10.255.255.1";
export const LOOPBACK = "Loopback0";
export const MGMT_IF = "GigabitEthernet0/0";
/** Seconds the simulated clock moves for each command entered. */
export const TICK = 60;
/** Seconds an NTP association needs before the router trusts the server. */
export const SYNC_AFTER = 300;
/** How far ahead of real time the router's clock starts. */
const START_SKEW = 192;
/** 09:44:00 UTC on Thursday 17 December 2026 is when the ticket is opened. */
const START = Date.UTC(2026, 11, 17, 9, 44, 0);
/** Router uptime when the ticket is opened, in seconds (5 days and 3 hours). */
const START_UPTIME = (5 * 24 + 3) * 3600;

export const LEVELS = ["emergencies", "alerts", "critical", "errors", "warnings", "notifications", "informational", "debugging"];
export type Timestamps = "none" | "uptime" | "datetime" | "datetime-msec";

export type ServerLine = { text: string; good: boolean };

export type MgmtState = {
  /** Simulated seconds since the ticket was opened. */
  elapsed: number;
  tz: { name: string; hours: number };
  ntpServers: string[];
  /** When a reachable server was first configured, or null. */
  ntpSetAt: number | null;
  /** Once true, the router's clock no longer runs fast: NTP corrected it. */
  corrected: boolean;
  timestamps: Timestamps;
  logHosts: string[];
  /** Highest severity number sent to the syslog host (the IOS default is 6, informational). */
  trap: number;
  sourceIf: string | null;
  /** The router's own log buffer, oldest first. */
  buffer: string[];
  /** What /var/log/network.log on SYSLOG1 holds. */
  server: ServerLine[];
  /** Evidence the engine recorded while the right configuration was in place (see the project tasks). */
  checks: string[];
};

export function emptyMgmt(): MgmtState {
  return {
    elapsed: 0,
    tz: { name: "PST", hours: -8 },
    ntpServers: [],
    ntpSetAt: null,
    corrected: false,
    timestamps: "uptime",
    logHosts: [],
    // A previous administrator left the trap level at debugging. It does nothing until a syslog host is set.
    trap: 7,
    sourceIf: null,
    buffer: ["4d22h: %SYS-5-CONFIG_I: Configured from console by console", "5d02h: %LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/0, changed state to up"],
    server: [],
    checks: [],
  };
}

function mgmtOf(state: MachineState): MgmtState {
  return state.mgmt ?? emptyMgmt();
}

const withMgmt = (state: MachineState, mgmt: MgmtState): MachineState => ({ ...state, mgmt });

function mark(mgmt: MgmtState, check: string): MgmtState {
  return mgmt.checks.includes(check) ? mgmt : { ...mgmt, checks: [...mgmt.checks, check] };
}

export function mgmtPrompt(state: MachineState, device: DeviceId) {
  if (device === "syslog1") return "admin@syslog1:~$";
  switch (state.switchSession.mode) {
    case "user":
      return "RTR1>";
    case "privileged":
      return "RTR1#";
    default:
      return "RTR1(config)#";
  }
}

// ---------------------------------------------------------------- time and NTP

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (value: number) => String(value).padStart(2, "0");

/** A server on the management network that answers NTP. */
export const isNtpServer = (address: string) => NTP_SERVERS.includes(address);

/** The first configured server that really answers, or null. */
function reachableServer(mgmt: MgmtState) {
  return mgmt.ntpServers.find(isNtpServer) ?? null;
}

/** Synchronized: a real server has been configured for long enough that the router trusts it. */
export function ntpSynchronized(mgmt: MgmtState) {
  return mgmt.ntpSetAt !== null && reachableServer(mgmt) !== null && mgmt.elapsed - mgmt.ntpSetAt >= SYNC_AFTER;
}

/** Moves the lab's clock on and lets NTP correct the router's clock once it has synchronized. */
function advance(state: MachineState, seconds: number): MachineState {
  let mgmt = { ...mgmtOf(state), elapsed: mgmtOf(state).elapsed + seconds };
  if (!mgmt.corrected && ntpSynchronized(mgmt)) mgmt = { ...mgmt, corrected: true };
  return withMgmt(state, mgmt);
}

/** Real time (UTC) in milliseconds since the epoch, as SYSLOG1 and the NTP servers know it. */
const trueMs = (mgmt: MgmtState) => START + mgmt.elapsed * 1000;
/** What the router's own clock says (UTC): ahead of real time until NTP corrects it. */
const routerMs = (mgmt: MgmtState) => trueMs(mgmt) + (mgmt.corrected || ntpSynchronized(mgmt) ? 0 : START_SKEW * 1000) + ((mgmt.elapsed * 37) % 1000);

function clockText(ms: number, zoneHours: number, zoneName: string) {
  const date = new Date(ms + zoneHours * 3600_000);
  const msec = String(Math.floor(ms % 1000)).padStart(3, "0");
  return `${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())}.${msec} ${zoneName} ${DAYS[date.getUTCDay()]} ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()} ${date.getUTCFullYear()}`;
}

function showClock(state: MachineState, detail: boolean): string {
  const mgmt = mgmtOf(state);
  const synced = ntpSynchronized(mgmt);
  const text = `${synced ? "" : "*"}${clockText(routerMs(mgmt), mgmt.tz.hours, mgmt.tz.name)}\n`;
  return detail ? `${text}Time source is ${synced ? "NTP" : "user configured"}\n` : text;
}

function showNtpStatus(state: MachineState): Omit<Inner, "canonical"> {
  const mgmt = mgmtOf(state);
  if (!ntpSynchronized(mgmt)) {
    return {
      state,
      output: `Clock is unsynchronized, stratum 16, no reference clock
nominal freq is 250.0000 Hz, actual freq is 250.0000 Hz, precision is 2**10
ntp uptime is ${(START_UPTIME + mgmt.elapsed) * 100} (1/100 of seconds), resolution is 4000
reference time is 00000000.00000000 (00:00:00.000 UTC Mon Jan 1 1900)
clock offset is 0.0000 msec, root delay is 0.00 msec
root dispersion is 0.00 msec, peer dispersion is 0.00 msec
loopfilter state is 'FSET' (Drift set from file), drift is 0.000000000 s/s
system poll interval is 64, never updated.
`,
      code: 0,
    };
  }
  const peer = reachableServer(mgmt)!;
  const reference = clockText(trueMs(mgmt) - 20_000, 0, "UTC");
  const next = withMgmt(state, mark(mgmt, "ntp:status-synced"));
  return {
    state: next,
    output: `Clock is synchronized, stratum 3, reference is ${peer}
nominal freq is 250.0000 Hz, actual freq is 249.9990 Hz, precision is 2**10
ntp uptime is ${(START_UPTIME + mgmt.elapsed) * 100} (1/100 of seconds), resolution is 4000
reference time is E7D3A4C1.8F0B2A10 (${reference})
clock offset is 0.5000 msec, root delay is 1.00 msec
root dispersion is 12.50 msec, peer dispersion is 3.00 msec
loopfilter state is 'CTRL' (Normal Controlled Loop), drift is -0.000001000 s/s
system poll interval is 64, last update was 20 sec ago.
`,
    code: 0,
  };
}

function showNtpAssociations(state: MachineState): Omit<Inner, "canonical"> {
  const mgmt = mgmtOf(state);
  const age = mgmt.ntpSetAt === null ? 0 : mgmt.elapsed - mgmt.ntpSetAt;
  const header = "      address         ref clock       st   when   poll reach  delay  offset   disp";
  const rows = mgmt.ntpServers.map((server) => {
    const row = (mark: string, ref: string, st: string, when: string, reach: string, delay: string, offset: string, disp: string) =>
      `${mark}~${server.padEnd(15)} ${ref.padEnd(15)} ${st.padStart(2)} ${when.padStart(6)} ${"64".padStart(6)} ${reach.padStart(5)} ${delay.padStart(6)} ${offset.padStart(7)} ${disp.padStart(6)}`;
    if (!isNtpServer(server) || mgmt.ntpSetAt === null || age <= 120) return row(" ", ".INIT.", "16", "-", "0", "0.000", "0.000", "15937.");
    if (age < SYNC_AFTER) return row(" ", server === NTP_SERVERS[0] ? "10.0.0.1" : "10.0.0.3", "2", "21", age < 180 ? "1" : "7", "0.912", "0.523", "7937.5");
    const first = server === reachableServer(mgmt);
    return row(first ? "*" : "+", server === NTP_SERVERS[0] ? "10.0.0.1" : "10.0.0.3", "2", "22", "377", "0.912", "0.523", "1.234");
  });
  const footer = " * sys.peer, # selected, + candidate, - outlyer, x falseticker, ~ configured";
  const body = [header, ...rows, footer].join("\n");
  return { state, output: `\n${body}\n`, code: 0 };
}

// ---------------------------------------------------------------- log messages

function uptimeText(mgmt: MgmtState) {
  const total = START_UPTIME + mgmt.elapsed;
  return `${Math.floor(total / 86400)}d${two(Math.floor((total % 86400) / 3600))}h`;
}

function stamp(mgmt: MgmtState): string {
  if (mgmt.timestamps === "none") return "";
  if (mgmt.timestamps === "uptime") return `${uptimeText(mgmt)}: `;
  const date = new Date(routerMs(mgmt));
  const base = `${MONTHS[date.getUTCMonth()]} ${String(date.getUTCDate()).padStart(2, "0")} ${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())}`;
  const msec = String(Math.floor(routerMs(mgmt) % 1000)).padStart(3, "0");
  const text = mgmt.timestamps === "datetime-msec" ? `${base}.${msec}` : base;
  // A leading asterisk marks a time that is not authoritative: the clock is not synchronized.
  return `${ntpSynchronized(mgmt) ? "" : "*"}${text}: `;
}

function serverTime(mgmt: MgmtState) {
  const date = new Date(trueMs(mgmt));
  return `${MONTHS[date.getUTCMonth()]} ${String(date.getUTCDate()).padStart(2, " ")} ${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())}`;
}

/** Router writes a message to its buffer and, when configured, sends it to the syslog host. */
function emit(mgmt: MgmtState, severity: number, message: string): MgmtState {
  const prefix = stamp(mgmt);
  const line = `${prefix}${message}`;
  let next: MgmtState = { ...mgmt, buffer: [...mgmt.buffer, line].slice(-40) };
  if (next.logHosts.includes(SYSLOG_IP) && severity <= next.trap) {
    const source = next.sourceIf === LOOPBACK ? LOOPBACK_IP : ROUTER_IP;
    const sent = prefix.replace(/^\*/, "");
    // A message counts as good evidence when it carries a date and millisecond time that match the real
    // time, and comes from the router's fixed loopback address.
    const stampedMs = Math.abs(routerMs(next) - trueMs(next));
    const good = next.timestamps === "datetime-msec" && ntpSynchronized(next) && stampedMs < 1000 && source === LOOPBACK_IP;
    next = { ...next, server: [...next.server, { text: `${serverTime(next)} ${source} ${sent}${message}`, good }].slice(-60) };
  }
  return next;
}

// ---------------------------------------------------------------- command line

type Inner = { state: MachineState; output: string; code: number; canonical?: string };
type Mode = MachineState["switchSession"]["mode"];
type Run = (state: MachineState, args: string[]) => Omit<Inner, "canonical">;
type Pattern = { words: string[]; modes: Mode[]; run: Run };

const SHOW_MODES: Mode[] = ["user", "privileged"];

const PLACEHOLDERS: Record<string, (token: string) => string | null> = {
  "<ip>": (token) => (parseIp(token) !== null && /^\d+\.\d+\.\d+\.\d+$/.test(token) ? formatIp(parseIp(token)!) : null),
  "<zone>": (token) => (/^[A-Za-z]{3,8}$/.test(token) ? token : null),
  "<hours>": (token) => (/^-?\d{1,2}$/.test(token) && Math.abs(Number(token)) <= 23 ? String(Number(token)) : null),
  "<level>": (token) => {
    const lower = token.toLowerCase();
    if (/^[0-7]$/.test(lower)) return LEVELS[Number(lower)];
    const found = LEVELS.filter((level) => level.startsWith(lower));
    return found.length === 1 ? found[0] : LEVELS.includes(lower) ? lower : null;
  },
  "<srcif>": (token) => {
    if (/^(loopback|loop|lo)0$/i.test(token)) return LOOPBACK;
    if (/^(gigabitethernet|gi|g)0\/0$/i.test(token)) return MGMT_IF;
    return null;
  },
};

function setMode(state: MachineState, mode: Mode): MachineState {
  return { ...state, switchSession: { mode, iface: null } };
}

function change(state: MachineState, edit: (mgmt: MgmtState) => MgmtState): Omit<Inner, "canonical"> {
  return { state: withMgmt(state, edit(mgmtOf(state))), output: "", code: 0 };
}

/** Leaving configuration mode is itself logged, as it is on a real router. */
function leaveConfig(state: MachineState): Omit<Inner, "canonical"> {
  const logged = withMgmt(state, emit(mgmtOf(state), 5, "%SYS-5-CONFIG_I: Configured from console by console"));
  return { state: setMode(logged, "privileged"), output: "", code: 0 };
}

function addNtp(state: MachineState, server: string): Omit<Inner, "canonical"> {
  return change(state, (mgmt) => {
    const servers = mgmt.ntpServers.includes(server) ? mgmt.ntpServers : [...mgmt.ntpServers, server];
    const next = { ...mgmt, ntpServers: servers };
    return { ...next, ntpSetAt: next.ntpSetAt === null && reachableServer(next) !== null ? mgmt.elapsed : next.ntpSetAt };
  });
}

function removeNtp(state: MachineState, server: string): Omit<Inner, "canonical"> {
  return change(state, (mgmt) => {
    const next = { ...mgmt, ntpServers: mgmt.ntpServers.filter((item) => item !== server) };
    return { ...next, ntpSetAt: reachableServer(next) === null ? null : next.ntpSetAt };
  });
}

function showLogging(state: MachineState): Omit<Inner, "canonical"> {
  const mgmt = mgmtOf(state);
  const host = mgmt.logHosts.map((address) => `        Logging to ${address}  (udp port 514, audit disabled, link up), ${mgmt.server.length} message lines logged, 0 message lines rate-limited, 0 message lines dropped-by-MD, xml disabled, sequence number disabled, filtering disabled`);
  const level = LEVELS[mgmt.trap];
  const source = mgmt.sourceIf ? `\n    Logging source-interface: ${mgmt.sourceIf}` : "";
  const output = `Syslog logging: enabled (0 messages dropped, 0 messages rate-limited, 0 flushes, 0 overruns, xml disabled, filtering disabled)

No Active Message Discriminator.

No Inactive Message Discriminator.

    Console logging: level debugging, ${mgmt.buffer.length} messages logged, xml disabled,
                     filtering disabled
    Monitor logging: level debugging, 0 messages logged, xml disabled,
                     filtering disabled
    Buffer logging:  level debugging, ${mgmt.buffer.length} messages logged, xml disabled,
                    filtering disabled
    Exception Logging: size (4096 bytes)
    Count and timestamp logging messages: disabled
    Persistent logging: disabled

No active filter modules.

    Trap logging: level ${level}, ${mgmt.buffer.length} message lines logged${source}
${host.join("\n")}${host.length ? "\n" : ""}
Log Buffer (8192 bytes):

${mgmt.buffer.join("\n")}
`;
  const verified = mgmt.logHosts.includes(SYSLOG_IP) ? withMgmt(state, mark(mgmt, "logging:verified")) : state;
  return { state: verified, output, code: 0 };
}

function runningConfig(state: MachineState): string {
  const mgmt = mgmtOf(state);
  const lines = ["!", "version 15.2"];
  if (mgmt.timestamps !== "none") lines.push(`service timestamps log ${mgmt.timestamps === "uptime" ? "uptime" : mgmt.timestamps === "datetime" ? "datetime" : "datetime msec"}`);
  lines.push("!", "hostname RTR1", "!", `clock timezone ${mgmt.tz.name} ${mgmt.tz.hours} 0`, "!");
  lines.push(`interface ${LOOPBACK}`, ` ip address ${LOOPBACK_IP} 255.255.255.255`, "!", `interface ${MGMT_IF}`, ` ip address ${ROUTER_IP} 255.255.255.0`, " duplex auto", " speed auto", "!");
  if (mgmt.sourceIf) lines.push(`logging source-interface ${mgmt.sourceIf}`);
  if (mgmt.trap !== 6) lines.push(`logging trap ${LEVELS[mgmt.trap]}`);
  for (const host of mgmt.logHosts) lines.push(`logging host ${host}`);
  for (const server of mgmt.ntpServers) lines.push(`ntp server ${server}`);
  lines.push("!", "end");
  const body = lines.join("\n");
  return `Building configuration...\n\nCurrent configuration : ${body.length} bytes\n${body}\n`;
}

function routerPing(state: MachineState, target: string): Omit<Inner, "canonical"> {
  const up = [ROUTER_IP, LOOPBACK_IP, SYSLOG_IP, ...NTP_SERVERS].includes(target);
  const head = `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${target}, timeout is 2 seconds:\n`;
  if (up) return { state, output: `${head}!!!!!\nSuccess rate is 100 percent (5/5), round-trip min/avg/max = 1/2/4 ms\n`, code: 0 };
  return { state, output: `${head}.....\nSuccess rate is 0 percent (0/5)\n`, code: 1 };
}

const timestampPattern = (words: string[], value: Timestamps): Pattern => ({
  words: ["service", "timestamps", "log", ...words],
  modes: ["config"],
  run: (state) => change(state, (mgmt) => ({ ...mgmt, timestamps: value })),
});

const PATTERNS: Pattern[] = [
  { words: ["enable"], modes: ["user"], run: (state) => ({ state: setMode(state, "privileged"), output: "", code: 0 }) },
  { words: ["disable"], modes: ["privileged"], run: (state) => ({ state: setMode(state, "user"), output: "", code: 0 }) },
  { words: ["exit"], modes: ["user", "privileged"], run: (state) => ({ state, output: "", code: 0 }) },
  { words: ["configure", "terminal"], modes: ["privileged"], run: (state) => ({ state: setMode(state, "config"), output: "Enter configuration commands, one per line.  End with CNTL/Z.\n", code: 0 }) },
  { words: ["exit"], modes: ["config"], run: (state) => leaveConfig(state) },
  { words: ["end"], modes: ["config"], run: (state) => leaveConfig(state) },
  { words: ["ntp", "server", "<ip>"], modes: ["config"], run: (state, args) => addNtp(state, args[0]) },
  { words: ["no", "ntp", "server", "<ip>"], modes: ["config"], run: (state, args) => removeNtp(state, args[0]) },
  { words: ["clock", "timezone", "<zone>", "<hours>"], modes: ["config"], run: (state, args) => change(state, (mgmt) => ({ ...mgmt, tz: { name: args[0].toUpperCase(), hours: Number(args[1]) } })) },
  { words: ["no", "clock", "timezone"], modes: ["config"], run: (state) => change(state, (mgmt) => ({ ...mgmt, tz: { name: "UTC", hours: 0 } })) },
  timestampPattern(["datetime", "msec"], "datetime-msec"),
  timestampPattern(["datetime"], "datetime"),
  timestampPattern(["uptime"], "uptime"),
  { words: ["no", "service", "timestamps", "log"], modes: ["config"], run: (state) => change(state, (mgmt) => ({ ...mgmt, timestamps: "none" })) },
  { words: ["logging", "host", "<ip>"], modes: ["config"], run: (state, args) => change(state, (mgmt) => (mgmt.logHosts.includes(args[0]) ? mgmt : { ...mgmt, logHosts: [...mgmt.logHosts, args[0]] })) },
  { words: ["no", "logging", "host", "<ip>"], modes: ["config"], run: (state, args) => change(state, (mgmt) => ({ ...mgmt, logHosts: mgmt.logHosts.filter((host) => host !== args[0]) })) },
  { words: ["logging", "trap", "<level>"], modes: ["config"], run: (state, args) => change(state, (mgmt) => ({ ...mgmt, trap: LEVELS.indexOf(args[0]) })) },
  { words: ["logging", "source-interface", "<srcif>"], modes: ["config"], run: (state, args) => change(state, (mgmt) => ({ ...mgmt, sourceIf: args[0] })) },
  { words: ["no", "logging", "source-interface"], modes: ["config"], run: (state) => change(state, (mgmt) => ({ ...mgmt, sourceIf: null })) },
  { words: ["show", "clock"], modes: SHOW_MODES, run: (state) => ({ state, output: showClock(state, false), code: 0 }) },
  { words: ["show", "clock", "detail"], modes: SHOW_MODES, run: (state) => ({ state, output: showClock(state, true), code: 0 }) },
  { words: ["show", "ntp", "status"], modes: SHOW_MODES, run: (state) => showNtpStatus(state) },
  { words: ["show", "ntp", "associations"], modes: SHOW_MODES, run: (state) => showNtpAssociations(state) },
  { words: ["show", "logging"], modes: SHOW_MODES, run: (state) => showLogging(state) },
  { words: ["show", "running-config"], modes: ["privileged"], run: (state) => ({ state, output: runningConfig(state), code: 0 }) },
  { words: ["ping", "<ip>"], modes: SHOW_MODES, run: (state, args) => routerPing(state, args[0]) },
];

/** `send log <text>` takes free text, so it is handled before the word-by-word matcher. */
function sendLog(state: MachineState, line: string): Inner | null {
  const match = /^send\s+log\s+(.+)$/i.exec(line);
  if (!match || state.switchSession.mode !== "privileged") return null;
  const text = match[1].replace(/^"(.*)"$/, "$1");
  const next = withMgmt(state, emit(mgmtOf(state), 5, `%SYS-5-USERLOG_NOTICE: Message from tty0(user id: ) : ${text}`));
  return { state: next, output: "", code: 0, canonical: "send log" };
}

function matchWord(patternWord: string | undefined, lowerToken: string, rawToken: string): string | null {
  if (patternWord === undefined) return null;
  const placeholder = PLACEHOLDERS[patternWord];
  if (placeholder) return placeholder(rawToken);
  if (patternWord === lowerToken) return patternWord;
  if (/^[\d-]+$/.test(lowerToken)) return null;
  return patternWord.startsWith(lowerToken) ? patternWord : null;
}

/** Applies `| include`, `| exclude` or `| begin` to a command's output. */
function pipeOutput(output: string, operation: string, text: string) {
  const lines = output.replace(/\n$/, "").split("\n");
  const kept = operation === "include" ? lines.filter((line) => line.includes(text)) : operation === "exclude" ? lines.filter((line) => !line.includes(text)) : lines.slice(Math.max(0, lines.findIndex((line) => line.includes(text))));
  const none = operation === "begin" && !lines.some((line) => line.includes(text));
  return none || kept.length === 0 ? "" : `${kept.join("\n")}\n`;
}

function runRouter(state: MachineState, line: string): Inner {
  const sent = sendLog(state, line);
  if (sent) return sent;
  const mode = state.switchSession.mode;
  const currentPrompt = mgmtPrompt(state, "rtr1");
  const pipe = /^(.*?)\s*\|\s*(\S+)\s*(.*)$/.exec(line);
  const command = pipe ? pipe[1] : line;
  const tokens = command.split(/\s+/);
  const lower = tokens.map((token) => token.toLowerCase());

  let alive = PATTERNS.filter((pattern) => pattern.modes.includes(mode));
  const starts: number[] = [];
  let cursor = command.indexOf(tokens[0]);
  for (const token of tokens) {
    starts.push(cursor);
    cursor = command.indexOf(token, cursor) + token.length;
    while (command[cursor] === " " || command[cursor] === "\t") cursor += 1;
  }
  const chosen: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const fitting = alive.filter((pattern) => pattern.words.length > index && matchWord(pattern.words[index], lower[index], tokens[index]) !== null);
    if (fitting.length === 0) {
      const caret = " ".repeat(currentPrompt.length + (starts[index] ?? 0)) + "^";
      return { state, output: `${caret}\n% Invalid input detected at '^' marker.\n`, code: 1 };
    }
    const exact = fitting.filter((pattern) => pattern.words[index] === lower[index] || PLACEHOLDERS[pattern.words[index]]);
    const pool = exact.length > 0 ? exact : fitting;
    const keywords = new Set(pool.map((pattern) => pattern.words[index]));
    if (keywords.size > 1 && exact.length === 0) return { state, output: `% Ambiguous command:  "${tokens.slice(0, index + 1).join(" ")}"\n`, code: 1 };
    chosen.push(matchWord(pool[0].words[index], lower[index], tokens[index])!);
    alive = pool;
  }
  const full = alive.filter((pattern) => pattern.words.length === tokens.length);
  if (full.length === 0) return { state, output: "% Incomplete command.\n", code: 1 };
  const pattern = full[0];
  const args = chosen.filter((_, index) => PLACEHOLDERS[pattern.words[index]]);
  const result = pattern.run(state, args);
  const canonical = chosen.join(" ");
  if (!pipe) return { ...result, canonical };
  // Output filters work on show commands only.
  if (chosen[0] !== "show" && chosen[0] !== "ping") return { state, output: `${" ".repeat(currentPrompt.length + (command.length + 1))}^\n% Invalid input detected at '^' marker.\n`, code: 1 };
  const operation = ["include", "exclude", "begin"].find((word) => word.startsWith(pipe[2].toLowerCase()));
  if (!operation || !pipe[3]) return { state, output: operation ? "% Incomplete command.\n" : `% Invalid input detected at '^' marker.\n`, code: 1 };
  return { ...result, output: pipeOutput(result.output, operation, pipe[3]), canonical: `${canonical} | ${operation} ${pipe[3]}` };
}

// ---------------------------------------------------------------- SYSLOG1

const LOG_FILE = "/var/log/network.log";

function fileLines(state: MachineState): ServerLine[] {
  return mgmtOf(state).server;
}

/** Showing a log line the router sent after everything was configured correctly is the evidence the lab checks. */
function showLines(state: MachineState, lines: ServerLine[]): Omit<Inner, "canonical"> {
  const mgmt = mgmtOf(state);
  const next = lines.some((entry) => entry.good) ? withMgmt(state, mark(mgmt, "server:good-message")) : state;
  return { state: next, output: lines.length ? `${lines.map((entry) => entry.text).join("\n")}\n` : "", code: 0 };
}

function runServer(state: MachineState, line: string): Inner {
  const tokens = line.split(/\s+/);
  const word = tokens[0];
  const args = tokens.slice(1);
  const done = (output: string, canonical: string, code = 0): Inner => ({ state, output, code, canonical });
  const isFile = (value: string | undefined) => value === LOG_FILE;
  const missing = (command: string, file: string) => done(`${command}: ${file}: No such file or directory\n`, command, 1);

  switch (word) {
    case "hostname":
      return done("syslog1\n", "hostname");
    case "clear":
      return done("\u001bc", "clear");
    case "date": {
      const mgmt = mgmtOf(state);
      const date = new Date(trueMs(mgmt));
      return done(`${DAYS[date.getUTCDay()]} ${MONTHS[date.getUTCMonth()]} ${String(date.getUTCDate()).padStart(2, " ")} ${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())} UTC ${date.getUTCFullYear()}\n`, "date");
    }
    case "ls": {
      const target = args.find((arg) => !arg.startsWith("-"));
      if (!target || target === "/var/log" || target === "/var/log/") return done("network.log\n", "ls");
      return done(`ls: cannot access '${target}': No such file or directory\n`, "ls", 2);
    }
    case "cat": {
      if (args.length !== 1) return done("cat: usage in this simulation: cat /var/log/network.log\n", "cat", 1);
      if (!isFile(args[0])) return missing("cat", args[0]);
      return { ...showLines(state, fileLines(state)), canonical: "cat" };
    }
    case "tail": {
      let count = 10;
      let file: string | undefined;
      for (let index = 0; index < args.length; index += 1) {
        if (args[index] === "-n" && /^\d+$/.test(args[index + 1] ?? "")) {
          count = Number(args[index + 1]);
          index += 1;
        } else if (/^-\d+$/.test(args[index])) count = Number(args[index].slice(1));
        else file = args[index];
      }
      if (!file) return done("tail: usage in this simulation: tail [-n N] /var/log/network.log\n", "tail", 1);
      if (!isFile(file)) return missing("tail", file);
      const lines = fileLines(state);
      return { ...showLines(state, count === 0 ? [] : lines.slice(-count)), canonical: "tail" };
    }
    case "grep": {
      const rest = args.filter((arg) => !arg.startsWith("-"));
      if (rest.length < 2) return done("grep: usage in this simulation: grep TEXT /var/log/network.log\n", "grep", 1);
      const pattern = rest[0].replace(/^["']|["']$/g, "");
      const file = rest[rest.length - 1];
      if (!isFile(file)) return missing("grep", file);
      const ignoreCase = args.includes("-i");
      const hit = (text: string) => (ignoreCase ? text.toLowerCase().includes(pattern.toLowerCase()) : text.includes(pattern));
      const matches = fileLines(state).filter((entry) => hit(entry.text));
      return { ...showLines(state, matches), code: matches.length ? 0 : 1, canonical: "grep" };
    }
    default:
      return done(`bash: ${word}: command not found\n`, word, 127);
  }
}

export function runMgmt(state: MachineState, device: DeviceId, line: string): Inner {
  const result = device === "rtr1" ? runRouter(state, line) : runServer(state, line);
  // Every command moves the lab's clock on, so NTP can finish synchronizing.
  return { ...result, state: advance(result.state, TICK) };
}

// ---------------------------------------------------------------- what the project checks

export const mgmtConfig = {
  ntpServers: (state: MachineState) => NTP_SERVERS.every((server) => mgmtOf(state).ntpServers.includes(server)),
  utc: (state: MachineState) => mgmtOf(state).tz.name === "UTC" && mgmtOf(state).tz.hours === 0,
  synchronized: (state: MachineState) => ntpSynchronized(mgmtOf(state)),
  timestamps: (state: MachineState) => mgmtOf(state).timestamps === "datetime-msec",
  host: (state: MachineState) => mgmtOf(state).logHosts.includes(SYSLOG_IP),
  /** Notifications (5) or informational (6): the config-exit message is level 5, and debugging would flood the server. */
  trap: (state: MachineState) => mgmtOf(state).trap === 5 || mgmtOf(state).trap === 6,
  source: (state: MachineState) => mgmtOf(state).sourceIf === LOOPBACK,
  seen: (state: MachineState, check: string) => mgmtOf(state).checks.includes(check),
};
