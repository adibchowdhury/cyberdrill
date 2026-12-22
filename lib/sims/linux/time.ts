import { fail, ok } from "./commands";
import type { Result } from "./commands";
import { CLOCK } from "./fs";
import { fwOf, outVerdict } from "./fw";
import { addService, seedSystemd } from "./systemd";
import type { MachineState, TimeState } from "./types";

/**
 * Keeping time on an Ubuntu server: timedatectl, chronyc (tracking, sources, makestep), `date` that follows the
 * server's own clock, `getent hosts` for the time server's name, and the other two servers (web01 and db01) that the
 * learner compares with over `ssh HOST COMMAND`. Whether chrony can reach its source is not stored: it follows from the
 * services that run and from the outgoing rules of the host firewall, so the learner fixes the cause, not a flag.
 */

export const TIME_COMMANDS = ["chronyc", "timedatectl"];
export const NTP_NAME = "ntp1.example.com";
export const NTP_IP = "192.168.10.2";
/** The servers the learner compares, and how far each clock is from true time (seconds ahead). web02 is the one that drifted. */
export const PEERS: Record<string, number> = { web01: 0.00041, db01: 0.00023 };
export const START_OFFSET = 465;

export const CHRONY_CONF = `# Welcome to the chrony configuration file. See chrony.conf(5) for more
# information about usable directives.

# Internal time source
server ${NTP_NAME} iburst

# This directive specify the location of the file containing ID/key pairs for
# NTP authentication.
keyfile /etc/chrony/chrony.keys

# This directive specify the file into which chronyd will store the rate
# information.
driftfile /var/lib/chrony/chrony.drift

# Save NTS keys and cookies.
ntsdumpdir /var/lib/chrony

# Uncomment the following line to turn logging on.
#log tracking measurements statistics

# Log files location.
logdir /var/log/chrony

# Stop bad estimates upsetting machine clock.
maxupdateskew 100.0

# This directive enables kernel synchronisation (every 11 minutes) of the
# real-time clock. Note that it can't be used along with the 'rtcfile' directive.
rtcsync
`;

export function timeOf(state: MachineState): TimeState {
  return (state.time ??= { offset: START_OFFSET, steps: [] });
}

/** Installs chrony next to the Ubuntu default time client, as on a server restored from a snapshot: both are running. */
export function seedClock(state: MachineState) {
  const systemd = seedSystemd(state);
  addService(state, "chrony", "chrony, an NTP client/server", "/usr/sbin/chronyd -F 1", 1130);
  const file = "/usr/lib/systemd/system/chrony.service";
  const node = state.nodes[file];
  if (node?.type === "file") {
    node.content = node.content.replace("WantedBy=multi-user.target", "WantedBy=multi-user.target\nAlias=chronyd.service");
    systemd.loaded["chrony.service"] = node.content;
  }
  state.nodes["/etc/systemd/system/chronyd.service"] = { type: "link", owner: "root", group: "root", mode: 0o777, mtime: CLOCK.toISOString(), target: file };
  systemd.journal["chrony.service"] = [
    "Starting chrony, an NTP client/server...",
    "chronyd version 4.5 starting (+CMDMON +NTP +REFCLOCK +RTC +PRIVDROP +SCFILTER +SIGND +ASYNCDNS +NTS +SECHASH +IPV6 -DEBUG)",
    "Frequency -12.345 +/- 0.045 ppm read from /var/lib/chrony/chrony.drift",
    "Started chrony, an NTP client/server.",
    "Can't synchronise: no selectable sources",
  ];
  fwOf(state);
  state.nodes["/etc/chrony"] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: CLOCK.toISOString() };
  state.nodes["/etc/chrony/chrony.conf"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: CLOCK.toISOString(), content: CHRONY_CONF };
}

const active = (state: MachineState, unit: string) => state.systemd?.active[unit] === "active";
const chronyUp = (state: MachineState) => active(state, "chrony.service");
const timesyncdUp = (state: MachineState) => active(state, "systemd-timesyncd.service");

/** Whether chrony's requests to the time server get through: UDP 123 outgoing, judged by the host firewall. */
export const sourceReachable = (state: MachineState) => chronyUp(state) && outVerdict(fwOf(state), NTP_IP, 123, "udp") === "allow";

/** The clock is held in step: chrony runs alone, reaches its source and the offset is small. */
export const clockSynced = (state: MachineState) => sourceReachable(state) && !timesyncdUp(state) && Math.abs(timeOf(state).offset) < 1;

// ---- the clock ---------------------------------------------------------------------------------

const two = (n: number) => String(n).padStart(2, "0");
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const LONG_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const clockOf = (offset: number) => new Date(CLOCK.getTime() + Math.round(offset * 1000));

function format(at: Date, pattern: string) {
  const hms = `${two(at.getUTCHours())}:${two(at.getUTCMinutes())}:${two(at.getUTCSeconds())}`;
  const table: Record<string, string> = {
    T: hms, H: two(at.getUTCHours()), M: two(at.getUTCMinutes()), S: two(at.getUTCSeconds()), Y: String(at.getUTCFullYear()), m: two(at.getUTCMonth() + 1), d: two(at.getUTCDate()),
    F: `${at.getUTCFullYear()}-${two(at.getUTCMonth() + 1)}-${two(at.getUTCDate())}`, a: DAYS[at.getUTCDay()], A: LONG_DAYS[at.getUTCDay()], b: MONTHS[at.getUTCMonth()], Z: "UTC", s: String(Math.floor(at.getTime() / 1000)), "%": "%", n: "\n",
  };
  return pattern.replace(/%([A-Za-z%])/g, (whole, key: string) => table[key] ?? whole);
}

const longDate = (at: Date) => `${DAYS[at.getUTCDay()]} ${MONTHS[at.getUTCMonth()]} ${String(at.getUTCDate()).padStart(2, " ")} ${format(at, "%T")} UTC ${at.getUTCFullYear()}`;

/** `date` on a server whose clock may be off: the same output as `date`, shifted by the offset. */
function runDate(args: string[], offset: number): Result {
  const operands = args.filter((a) => !a.startsWith("-"));
  for (const arg of args) if (arg.startsWith("-") && !["-u", "--utc", "--universal"].includes(arg)) return fail(`date: invalid option -- '${arg.replace(/^-+/, "")}'\n`, 1);
  const at = clockOf(offset);
  if (operands.length === 1 && operands[0].startsWith("+")) return ok(`${format(at, operands[0].slice(1))}\n`);
  if (operands.length) return fail(`date: invalid date '${operands[0]}'\n`, 1);
  return ok(`${longDate(at)}\n`);
}

/** Runs `date` on this server, or null when this machine has no clock project. */
export function runLocalDate(state: MachineState, args: string[]): Result | null {
  return state.time ? runDate(args, state.time.offset) : null;
}

// ---- timedatectl -------------------------------------------------------------------------------

function timedatectl(args: string[], offset: number, synced: boolean, ntpActive: boolean): Result {
  const words = args.filter((a) => !a.startsWith("--no-pager"));
  const verb = words[0] ?? "status";
  if (verb === "set-ntp") {
    if (!["true", "false", "yes", "no", "1", "0"].includes(words[1] ?? "")) return fail("Failed to parse NTP setting: Invalid argument\n", 1);
    return ok("");
  }
  if (verb !== "status" && verb !== "show") return fail("This simulation supports timedatectl and timedatectl status.\n", 1);
  const at = clockOf(offset);
  const stamp = `${DAYS[at.getUTCDay()]} ${format(at, "%F %T")} UTC`;
  if (verb === "show") {
    return ok(`Timezone=Etc/UTC\nLocalRTC=no\nCanNTP=yes\nNTP=${ntpActive ? "yes" : "no"}\nNTPSynchronized=${synced ? "yes" : "no"}\nTimeUSec=${stamp}\n`);
  }
  return ok(
    `               Local time: ${stamp}\n           Universal time: ${stamp}\n                 RTC time: ${DAYS[at.getUTCDay()]} ${format(at, "%F %T")}\n                Time zone: Etc/UTC (UTC, +0000)\nSystem clock synchronized: ${synced ? "yes" : "no"}\n              NTP service: ${ntpActive ? "active" : "inactive"}\n          RTC in local TZ: no\n`,
  );
}

// ---- chronyc -----------------------------------------------------------------------------------

const seconds = (value: number) => `${Math.abs(value).toFixed(9)} seconds ${value >= 0 ? "fast" : "slow"} of NTP time`;

function tracking(offset: number, reachable: boolean): string {
  if (!reachable) {
    return "Reference ID    : 00000000 ()\nStratum         : 0\nRef time (UTC)  : Thu Jan 01 00:00:00 1970\nSystem time     : 0.000000000 seconds fast of NTP time\nLast offset     : +0.000000000 seconds\nRMS offset      : 0.000000000 seconds\nFrequency       : 12.345 ppm slow\nResidual freq   : +0.000 ppm\nSkew            : 0.000 ppm\nRoot delay      : 1.000000000 seconds\nRoot dispersion : 1.000000000 seconds\nUpdate interval : 0.0 seconds\nLeap status     : Not synchronised\n";
  }
  const ref = new Date(CLOCK.getTime() - 34_000);
  const refText = `${DAYS[ref.getUTCDay()]} ${MONTHS[ref.getUTCMonth()]} ${two(ref.getUTCDate())} ${format(ref, "%T")} ${ref.getUTCFullYear()}`;
  const small = Math.abs(offset) < 1;
  return `Reference ID    : C0A80A02 (${NTP_NAME})\nStratum         : 3\nRef time (UTC)  : ${refText}\nSystem time     : ${seconds(small ? 0.000012345 : offset)}\nLast offset     : ${small ? "+0.000008123" : `+${offset.toFixed(9)}`} seconds\nRMS offset      : ${small ? "0.000021456" : offset.toFixed(9)} seconds\nFrequency       : 12.345 ppm slow\nResidual freq   : +0.001 ppm\nSkew            : 0.045 ppm\nRoot delay      : 0.001234567 seconds\nRoot dispersion : 0.000456789 seconds\nUpdate interval : 64.2 seconds\nLeap status     : Normal\n`;
}

const SOURCES_KEY =
  "\n  .-- Source mode  '^' = server, '=' = peer, '#' = local clock.\n / .- Source state '*' = current best, '+' = combined, '-' = not combined,\n| /             '?' = unreachable, 'x' = time may be in error, '~' = time too variable.\n||                                                 .- xxxx [ yyyy ] +/- zzzz\n||      Reachability register (octal) -.           |  xxxx = adjusted offset,\n||      Log2(Polling interval) --.      |          |  yyyy = measured offset,\n||                                \\     |          |  zzzz = estimated error.\n||                                 |    |           \\\n";

function sources(verbose: boolean, reachable: boolean): string {
  const head = "MS Name/IP address         Stratum Poll Reach LastRx Last sample               \n===============================================================================\n";
  const cells = (mode: string, stratum: number, poll: number, reach: string, lastRx: string, sample: string) =>
    `${mode} ${NTP_NAME.padEnd(27)} ${String(stratum).padStart(2)} ${String(poll).padStart(4)} ${reach.padStart(5)} ${lastRx.padStart(6)}   ${sample}\n`;
  const row = reachable ? cells("^*", 2, 6, "377", "34", "+142us[ +187us] +/-  612us") : cells("^?", 0, 10, "0", "-", " +0ns[   +0ns] +/-    0ns");
  return `${verbose ? SOURCES_KEY : ""}${head}${row}`;
}

function chronyc(state: MachineState, args: string[], root: boolean): Result {
  if (!chronyUp(state)) return fail("506 Cannot talk to daemon\n", 1);
  const time = timeOf(state);
  const reachable = sourceReachable(state);
  const flags = args.filter((a) => a.startsWith("-"));
  const words = args.filter((a) => !a.startsWith("-"));
  switch (words[0]) {
    case "tracking":
      return ok(tracking(time.offset, reachable));
    case "sources":
      return ok(sources(flags.includes("-v"), reachable));
    case "makestep": {
      if (!root) return fail("501 Not authorised\n", 1);
      const stepped = reachable;
      if (stepped) time.offset = 0.000003;
      time.steps.push({ at: state.log.length, ok: stepped });
      return ok("200 OK\n");
    }
    default:
      return fail(words[0] ? "501 Not implemented\n" : "", words[0] ? 1 : 0);
  }
}

// ---- the other servers --------------------------------------------------------------------------

/** Runs `ssh HOST COMMAND` for web01, db01 or this server (web02). Returns null for any other host. */
export function runTimeSsh(state: MachineState, args: string[]): Result | null {
  const rest = args.filter((a, i) => !(a === "-o" || args[i - 1] === "-o"));
  const target = rest.find((a) => !a.startsWith("-"));
  if (!target) return null;
  const host = target.includes("@") ? target.slice(target.indexOf("@") + 1) : target;
  const here = host === state.hostname;
  if (!here && PEERS[host] === undefined) return null;
  const command = rest.slice(rest.indexOf(target) + 1);
  if (!command.length) return fail("This simulation runs one command per ssh call. Give a command, for example: ssh web01 date -u +%T\n", 1);
  const [name, ...more] = command;
  const offset = here ? timeOf(state).offset : PEERS[host];
  // The peers are healthy: chrony runs alone and is synchronised.
  const synced = here ? clockSynced(state) : true;
  switch (name) {
    case "date":
      return runDate(more, offset);
    case "timedatectl":
      return timedatectl(more, offset, synced, true);
    case "chronyc":
      if (here) return chronyc(state, more, false);
      if (more[0] === "tracking") return ok(tracking(offset, true).replace("0.000012345 seconds fast", offset >= 0 ? "0.000012345 seconds fast" : "0.000012345 seconds slow"));
      if (more[0] === "sources") return ok(sources(more.includes("-v"), true));
      return fail("501 Not authorised\n", 1);
    default:
      return fail(`bash: ${name}: command not found\n`, 127);
  }
}

/** `getent hosts NAME` for the time server. Returns null for anything else, so the account lookups still work. */
export function runTimeGetent(state: MachineState, args: string[]): Result | null {
  if (!state.time || args[0] !== "hosts") return null;
  const keys = args.slice(1);
  if (!keys.length) return ok(`${NTP_IP.padEnd(15)} ${NTP_NAME}\n`);
  let out = "";
  let missing = false;
  for (const key of keys) {
    if (key === NTP_NAME || key === NTP_IP || key === "ntp1") out += `${NTP_IP.padEnd(15)} ${NTP_NAME}\n`;
    else missing = true;
  }
  return { out, err: "", code: missing ? 2 : 0 };
}

export function runTimeCommand(state: MachineState, name: string, args: string[]): Result | null {
  if (!state.time) return null;
  const root = state.user === "root";
  if (name === "chronyc") return chronyc(state, args, root);
  if (name === "timedatectl") {
    const time = timeOf(state);
    return timedatectl(args, time.offset, clockSynced(state), chronyUp(state) || timesyncdUp(state));
  }
  return null;
}
