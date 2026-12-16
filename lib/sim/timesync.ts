import type { MachineState, TimeMachine, TimeState } from "./types";

// The Windows Time service (w32tm) for the computers of one domain: where each clock gets its time from, how far off
// it is, and the w32tm switches that read or change that. Offsets are seconds ahead of (+) or behind (-) the true time.

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const LIMIT = 300; // Kerberos tolerates a 5 minute difference
const GOOD_PEERS = /(^|\.)(pool\.ntp\.org|time\.windows\.com|time\.nist\.gov|time\.google\.com)$/i;
export const LOCAL_CLOCK = "Local CMOS Clock";

export function findTimeMachine(time: TimeState, name: string) {
  const short = name.replace(/\..*$/, "");
  return time.machines.find((machine) => eq(machine.name, short));
}

export function isTimeNative(statement: string) {
  return /^w32tm(\.exe)?(\s|$)/i.test(statement.trim());
}

function pdc(time: TimeState) {
  return time.machines.find((machine) => machine.role === "pdc")!;
}

function fqdn(state: MachineState, machine: TimeMachine) {
  return `${machine.name}.${state.domain ?? "harborline.local"}`;
}

function peerHosts(peers: string) {
  return peers.split(/\s+/).filter(Boolean).map((peer) => peer.replace(/,0x[0-9a-f]+$/i, ""));
}

function peerWorks(peers: string) {
  return peerHosts(peers).some((host) => GOOD_PEERS.test(host));
}

const HIERARCHY = new Set(["NT5DS", "AllSync"]);
const USES_PEERS = new Set(["NTP", "AllSync"]);

// What the running service is using right now.
function source(state: MachineState, time: TimeState, machine: TimeMachine) {
  const { type, peers } = machine.active;
  if (type === "NoSync") return "Free-running System Clock";
  if (machine.role === "pdc") {
    if (USES_PEERS.has(type) && peers.trim()) return peers.trim().split(/\s+/)[0];
    return LOCAL_CLOCK;
  }
  if (HIERARCHY.has(type)) return fqdn(state, pdc(time));
  if (peers.trim()) return peers.trim().split(/\s+/)[0];
  return LOCAL_CLOCK;
}

// What a resync would do: the new offset, or the reason it cannot.
function reach(time: TimeState, machine: TimeMachine): { offset: number } | { error: string } {
  const { type, peers } = machine.active;
  if (type === "NoSync") return { error: "The computer did not resync because no time data was available." };
  if (machine.role === "pdc") {
    if (USES_PEERS.has(type) && peers.trim()) return peerWorks(peers) ? { offset: 0 } : { error: "The computer did not resync because no time data was available." };
    return { offset: machine.offset };
  }
  if (HIERARCHY.has(type)) return { offset: pdc(time).offset };
  if (peers.trim() && peerWorks(peers)) return { offset: 0 };
  return { error: "The computer did not resync because no time data was available." };
}

function signed(value: number, width: number) {
  const sign = value < 0 ? "-" : "+";
  const [whole, fraction] = Math.abs(value).toFixed(7).split(".");
  return `${sign}${whole.padStart(width, "0")}.${fraction}s`;
}

function clock(now: Date) {
  return now.toLocaleTimeString("en-GB", { hour12: false });
}

function stamp(now: Date, offset: number) {
  return new Date(now.getTime() + offset * 1000).toLocaleString("en-US");
}

const SERVICE_DOWN = "The following error occurred: The service has not been started. (0x80070426)";

function localRunning(state: MachineState) {
  const service = state.services.find((item) => eq(item.name, "W32Time"));
  return !service || service.status === "Running";
}

// Switches look like /name or /name:value, and a value may be quoted.
function switches(statement: string) {
  const found = new Map<string, string>();
  const pattern = /\s\/([a-z]+)(?::("[^"]*"|'[^']*'|\S+))?/gi;
  for (const match of ` ${statement}`.matchAll(pattern)) found.set(match[1].toLowerCase(), (match[2] ?? "").replace(/^["']|["']$/g, ""));
  return found;
}

export type TimeResult = { state: MachineState; lines: string[] };

const USAGE = ["w32tm [/? | /register | /unregister]", "  /query /status | /source | /peers | /configuration [/computer:<target>]", "  /config [/computer:<target>] [/manualpeerlist:<peers>] [/syncfromflags:<source>] [/reliable:YES|NO] [/update]", "  /resync [/computer:<target>] [/rediscover]", "  /monitor [/domain:<name>] [/computers:<list>]", "  /stripchart /computer:<target> [/samples:<count>] [/dataonly]"];

function replaceMachine(state: MachineState, next: TimeMachine, extra?: Partial<TimeState>): MachineState {
  const time = state.time!;
  return { ...state, time: { ...time, ...extra, machines: time.machines.map((machine) => (machine.name === next.name ? next : machine)) } };
}

export function timeStatement(state: MachineState, statement: string, nowIso: string): TimeResult | null {
  if (!state.time || !isTimeNative(statement)) return null;
  const time = state.time;
  const now = new Date(nowIso);
  const flags = switches(statement);
  const local = time.machines.find((machine) => eq(machine.name, state.hostname)) ?? pdc(time);
  const targetName = flags.get("computer");
  const target = targetName ? findTimeMachine(time, targetName) : local;
  const isLocal = target === local;
  const where = isLocal ? "local computer" : `computer ${target?.name ?? targetName}`;

  if (flags.has("monitor")) {
    const watched = [local, ...time.machines.filter((machine) => machine !== local)];
    const lines: string[] = [];
    for (const machine of watched) {
      const delay = machine === local ? 0 : 1;
      const note = machine.role === "pdc" ? " *** PDC ***" : "";
      lines.push(`${fqdn(state, machine)}${note}[${machine.ip}:123]:`, `    ICMP: ${delay}ms delay`);
      if (machine === local) lines.push(`    NTP: ${signed(0, 2)} offset from ${fqdn(state, local)}`);
      else lines.push(`    NTP: ${signed(machine.offset - local.offset, 2)} offset from ${fqdn(state, local)}`);
      lines.push(`        RefID: ${source(state, time, machine)}`, "");
    }
    lines.pop();
    return { state: { ...state, time: { ...time, diagnosed: true } }, lines };
  }

  if (flags.has("stripchart")) {
    if (!targetName) return { state, lines: ["The following error occurred: The parameter /computer is required. (0x80070057)"] };
    const peer = target ?? (GOOD_PEERS.test(targetName) ? { name: targetName, ip: "", offset: 0 } : null);
    if (!peer) return { state, lines: [`Tracking ${targetName} [unknown].`, "The current time is " + stamp(now, local.offset) + ".", "error: 0x80072AF9 (host not found)"] };
    const count = Math.max(1, Math.min(Number(flags.get("samples")) || 3, 10));
    const lines = [`Tracking ${peer.name}${peer.ip ? ` [${peer.ip}:123]` : ""}.`, `The current time is ${stamp(now, local.offset)}.`];
    const offset = peer.offset - local.offset;
    for (let i = 0; i < count; i += 1) {
      const at = new Date(now.getTime() + local.offset * 1000 + i * 2000);
      lines.push(`${clock(at)}, ${signed(offset, 2)}`);
    }
    return { state: { ...state, time: { ...time, diagnosed: true } }, lines };
  }

  if (flags.has("query")) {
    if (!target) return { state, lines: [`The following error occurred: The RPC server is unavailable. (0x800706BA)`] };
    if (isLocal && !localRunning(state)) return { state, lines: [SERVICE_DOWN] };
    if (flags.has("source")) return { state, lines: [source(state, time, target)] };
    if (flags.has("peers")) {
      const names = HIERARCHY.has(target.active.type) && target.role !== "pdc" ? [fqdn(state, pdc(time))] : peerHosts(target.active.peers);
      if (!names.length) return { state, lines: ["#Peers: 0"] };
      const lines = [`#Peers: ${names.length}`, ""];
      for (const peer of names) lines.push(`Peer: ${peer}`, "State: Active", "Time Remaining: 842.1s", "Mode: 3 (Client)", `Stratum: ${target.role === "pdc" ? 2 : 3} (secondary reference - syncd by (S)NTP)`, "PeerPoll Interval: 6 (64s)", "HostPoll Interval: 6 (64s)", "");
      lines.pop();
      return { state, lines };
    }
    if (flags.has("configuration")) {
      const cfg = target.config;
      return {
        state,
        lines: [
          "[Configuration]",
          "",
          `AnnounceFlags: ${cfg.reliable ? 5 : 10} (Local)`,
          "MaxPosPhaseCorrection: 172800 (Local)",
          "MaxNegPhaseCorrection: 172800 (Local)",
          "",
          "[TimeProviders]",
          "",
          "NtpClient (Local)",
          "DllName: C:\\Windows\\system32\\w32time.DLL (Local)",
          "Enabled: 1 (Local)",
          `NtpServer: ${cfg.peers || "(none)"} (Local)`,
          `Type: ${cfg.type} (Local)`,
        ],
      };
    }
    // /query /status
    const sync = reach(time, target);
    const refId = source(state, time, target);
    const onClock = refId === LOCAL_CLOCK;
    const lines = [
      "Leap Indicator: 0(no warning)",
      onClock ? "Stratum: 1 (primary reference - syncd by radio clock)" : `Stratum: ${target.role === "pdc" ? 2 : 3} (secondary reference - syncd by (S)NTP)`,
      "Precision: -23 (119.209ns per tick)",
      "Root Delay: 0.0312500s",
      "Root Dispersion: 0.0100000s",
      onClock ? 'ReferenceId: 0x4C4F434C (source name:  "LOCL")' : `ReferenceId: 0x0A141E0A (source IP:  ${target.role === "pdc" ? "162.159.200.1" : pdc(time).ip})`,
      `Last Successful Sync Time: ${"error" in sync && target.lastSync === null ? "unspecified" : stamp(now, target.offset)}`,
      `Source: ${refId}`,
      "Poll Interval: 6 (64s)",
    ];
    return { state: { ...state, time: { ...time, diagnosed: true } }, lines };
  }

  if (flags.has("config")) {
    if (!target) return { state, lines: ["The following error occurred: The RPC server is unavailable. (0x800706BA)"] };
    const config = { ...target.config };
    if (flags.has("manualpeerlist")) config.peers = flags.get("manualpeerlist")!;
    if (flags.has("syncfromflags")) {
      const wanted = flags.get("syncfromflags")!.split(",").map((item) => item.trim().toLowerCase());
      if (wanted.includes("manual") && wanted.includes("domhier")) config.type = "AllSync";
      else if (wanted.includes("all")) config.type = "AllSync";
      else if (wanted.includes("manual")) config.type = "NTP";
      else if (wanted.includes("domhier")) config.type = "NT5DS";
      else if (wanted.includes("no") || wanted.includes("")) config.type = "NoSync";
      else return { state, lines: ["The following error occurred: The parameter is incorrect. (0x80070057)"] };
    }
    if (flags.has("reliable")) {
      const value = flags.get("reliable")!.toLowerCase();
      if (value !== "yes" && value !== "no") return { state, lines: ["The following error occurred: The parameter is incorrect. (0x80070057)"] };
      config.reliable = value === "yes";
    }
    if (isLocal && !localRunning(state) && flags.has("update")) return { state, lines: [SERVICE_DOWN] };
    const next: TimeMachine = { ...target, config, active: flags.has("update") ? { type: config.type, peers: config.peers } : target.active };
    return { state: replaceMachine(state, next), lines: [`Sending configuration update to ${where}`, "The command completed successfully."] };
  }

  if (flags.has("resync")) {
    if (!target) return { state, lines: [`The following error occurred: The RPC server is unavailable. (0x800706BA)`] };
    if (isLocal && !localRunning(state)) return { state, lines: [SERVICE_DOWN] };
    const result = reach(time, target);
    if ("error" in result) return { state, lines: [`Sending resync command to ${where}`, result.error] };
    const next: TimeMachine = { ...target, offset: result.offset, lastSync: nowIso };
    return { state: replaceMachine(state, next), lines: [`Sending resync command to ${where}`, "The command completed successfully."] };
  }

  return { state, lines: USAGE };
}

// Restart-Service w32time makes the service read its configuration again.
export function restartTimeService(state: MachineState): MachineState {
  if (!state.time) return state;
  const local = state.time.machines.find((machine) => eq(machine.name, state.hostname));
  if (!local) return state;
  return replaceMachine(state, { ...local, active: { type: local.config.type, peers: local.config.peers } });
}

export function clockOffset(state: MachineState) {
  const local = state.time?.machines.find((machine) => eq(machine.name, state.hostname));
  return local?.offset ?? 0;
}

export function withinLimit(offset: number) {
  return Math.abs(offset) < LIMIT;
}

export function skewed(time: TimeState) {
  const reference = pdc(time);
  return time.machines.some((machine) => !withinLimit(machine.offset) || !withinLimit(machine.offset - reference.offset));
}

export function pdcMachine(time: TimeState) {
  return pdc(time);
}

export function usesPool(machine: TimeMachine) {
  return USES_PEERS.has(machine.active.type) && machine.active.type === "NTP" && peerWorks(machine.active.peers);
}
