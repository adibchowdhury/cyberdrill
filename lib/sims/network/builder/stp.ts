import { portsOf, shortPort } from "./catalog";
import { effectiveCfg, lagBlocks, lagPrimary } from "./lag";
import { cableAt, linkUpRaw, otherEnd } from "./sim";
import type { BDevice, BuilderState, Iface } from "./types";

/**
 * Spanning tree for the network builder, one tree per VLAN as Cisco's PVST+ and Rapid PVST+ run it.
 *
 * Everything is computed from the cabling and the switch settings (nothing is stored), so the answer
 * always matches what the learner has built: the root election, the root, designated and alternate
 * ports, ports that BPDU Guard shuts, ports Root Guard blocks, and any loop that spanning tree leaves
 * forwarding (a broadcast storm). Timers are not simulated: the tree settles at once.
 */

export type Bid = { priority: number; mac: string };
export type PortRole = "Root" | "Desg" | "Altn" | "Back";
export type PortInfo = { device: string; port: string; role: PortRole; forwarding: boolean; inconsistent: boolean; cost: number; portId: string; edge: boolean };
export type BridgeInfo = { device: string; bid: Bid; root: Bid; rootCost: number; rootPort: string | null; isRoot: boolean };
export type Analysis = {
  ports: Map<string, PortInfo>;
  bridges: Map<string, BridgeInfo>;
  /** Devices that sit in a forwarding loop: a broadcast storm in this VLAN. */
  storm: Set<string>;
  /** Port keys on a cable that is part of a forwarding loop. */
  loopPorts: Set<string>;
  /** Port key to the number of other spanning tree speakers on its segment (those it hears BPDUs from). */
  heard: Map<string, number>;
};

export const DEFAULT_PRIORITY = 32768;
const key = (device: string, port: string) => `${device}|${port}`;
export const splitKey = (value: string) => {
  const at = value.indexOf("|");
  return { device: value.slice(0, at), port: value.slice(at + 1) };
};

const blank = (): Iface => ({ ip: "", mask: "", shutdown: false, mode: "access", vlan: 1 });
const cfgOf = (device: BDevice, port: string): Iface => device.ifaces[port] ?? blank();
export const portNumber = (port: string) => portsOf("switch").indexOf(port) + 1;

export function macOf(state: BuilderState, device: BDevice) {
  if (device.mac) return device.mac;
  const index = state.devices.findIndex((item) => item.id === device.id) + 1;
  return `00d0.0000.${index.toString(16).padStart(4, "0")}`;
}

export const priorityOf = (device: BDevice, vlan: number) => device.stp?.priority?.[String(vlan)] ?? DEFAULT_PRIORITY;
export const bridgeId = (state: BuilderState, device: BDevice, vlan: number): Bid => ({ priority: priorityOf(device, vlan) + vlan, mac: macOf(state, device) });
const cmpBid = (a: Bid, b: Bid) => a.priority - b.priority || (a.mac < b.mac ? -1 : a.mac > b.mac ? 1 : 0);

export const stpMode = (device: BDevice) => device.stp?.mode ?? "pvst";
export const isEdge = (device: BDevice, port: string) => {
  const cfg = cfgOf(device, port);
  return cfg.mode === "access" && (cfg.portfast ?? device.stp?.portfastDefault ?? false);
};
export const hasBpduGuard = (device: BDevice, port: string) => isEdge(device, port) && (cfgOf(device, port).bpduguard ?? device.stp?.bpduguardDefault ?? false);
export const portCost = (device: BDevice, port: string, vlan: number) => {
  const costs = cfgOf(device, port).stpCost;
  return costs?.[String(vlan)] ?? costs?.["*"] ?? (port.startsWith("Gigabit") ? 4 : 19);
};

const carries = (state: BuilderState, device: BDevice, port: string, vlan: number) => {
  const cfg = effectiveCfg(state, device, port);
  if (cfg.mode === "trunk") return device.unmanaged || device.vlans[String(vlan)] !== undefined;
  return cfg.vlan === vlan && (device.unmanaged || device.vlans[String(vlan)] !== undefined);
};
/** A switch that takes part in the election for this VLAN. */
export const speaks = (device: BDevice, vlan: number) => device.kind === "switch" && !device.unmanaged && !(device.stp?.off ?? []).includes(vlan) && device.vlans[String(vlan)] !== undefined;
/** A switch that does not run spanning tree for this VLAN but passes BPDUs between its ports. */
const transparent = (device: BDevice, vlan: number) => device.kind === "switch" && (device.unmanaged || (device.stp?.off ?? []).includes(vlan));

export function vlansOf(state: BuilderState): number[] {
  const ids = new Set<number>();
  for (const device of state.devices) if (device.kind === "switch") for (const id of Object.keys(device.vlans)) ids.add(Number(id));
  return [...ids].sort((a, b) => a - b);
}

const NONE = new Set<string>();

function analyse(state: BuilderState, vlan: number, errd: Set<string>, inconsistent: Set<string>): Analysis {
  const members = new Map<string, { device: BDevice; port: string }>();
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    let root = k;
    while (parent.get(root) !== root) root = parent.get(root)!;
    parent.set(k, root);
    return root;
  };
  const union = (a: string, b: string) => parent.set(find(a), find(b));

  const switches = state.devices.filter((device) => device.kind === "switch");
  for (const device of switches) {
    for (const port of portsOf("switch")) {
      const k = key(device.id, port);
      if (errd.has(k) || inconsistent.has(k) || !linkUpRaw(state, { device: device.id, port }) || lagBlocks(state, device, port) || lagPrimary(state, device, port) !== port || !carries(state, device, port, vlan)) continue;
      members.set(k, { device, port });
      parent.set(k, k);
    }
  }
  for (const [k, m] of members) {
    const cable = cableAt(state, { device: m.device.id, port: m.port });
    if (!cable) continue;
    const far = otherEnd(cable, { device: m.device.id, port: m.port });
    const farKey = key(far.device, far.port);
    if (members.has(farKey)) union(k, farKey);
  }
  for (const device of switches) {
    if (!transparent(device, vlan)) continue;
    const mine = [...members.keys()].filter((k) => splitKey(k).device === device.id);
    for (const k of mine.slice(1)) union(mine[0], k);
  }

  // Speakers and their segments.
  const speakerPorts = [...members.entries()].filter(([, m]) => speaks(m.device, vlan));
  const segments = new Map<string, string[]>();
  for (const [k] of speakerPorts) {
    const seg = find(k);
    segments.set(seg, [...(segments.get(seg) ?? []), k]);
  }
  const heard = new Map<string, number>();
  for (const k of members.keys()) {
    const seg = find(k);
    const others = (segments.get(seg) ?? []).filter((other) => other !== k);
    heard.set(k, others.length);
  }

  const bridges = new Map<string, BridgeInfo>();
  const speakerIds = [...new Set(speakerPorts.map(([, m]) => m.device.id))];
  const dev = (id: string) => state.devices.find((item) => item.id === id)!;
  const bid = (id: string) => bridgeId(state, dev(id), vlan);

  // Components of switches that can hear each other, and the root of each.
  const neighbours = new Map<string, Set<string>>(speakerIds.map((id) => [id, new Set<string>()]));
  for (const ports of segments.values()) for (const a of ports) for (const b of ports) if (splitKey(a).device !== splitKey(b).device) neighbours.get(splitKey(a).device)!.add(splitKey(b).device);
  const rootOf = new Map<string, string>();
  for (const id of speakerIds) {
    if (rootOf.has(id)) continue;
    const group = [id];
    const seen = new Set([id]);
    for (let i = 0; i < group.length; i += 1) for (const next of neighbours.get(group[i])!) if (!seen.has(next)) {
      seen.add(next);
      group.push(next);
    }
    const best = group.reduce((a, b) => (cmpBid(bid(b), bid(a)) < 0 ? b : a));
    for (const member of group) rootOf.set(member, best);
  }

  // Root path costs (Bellman-Ford over the segments), then each switch's root port.
  const cost = new Map<string, number>(speakerIds.map((id) => [id, rootOf.get(id) === id ? 0 : Infinity]));
  const best = new Map<string, { port: string; cost: number }>();
  for (let round = 0; round <= speakerIds.length + 1; round += 1) {
    let changed = false;
    for (const id of speakerIds) {
      if (rootOf.get(id) === id) continue;
      let pick: { cost: number; sender: string; senderPort: string; port: string } | null = null;
      for (const [k, m] of speakerPorts) {
        if (m.device.id !== id) continue;
        for (const other of segments.get(find(k)) ?? []) {
          const o = splitKey(other);
          if (o.device === id) continue;
          const advert = cost.get(o.device)!;
          if (!Number.isFinite(advert)) continue;
          const candidate = { cost: advert + portCost(m.device, m.port, vlan), sender: o.device, senderPort: o.port, port: m.port };
          const better =
            !pick ||
            candidate.cost < pick.cost ||
            (candidate.cost === pick.cost &&
              (cmpBid(bid(candidate.sender), bid(pick.sender)) < 0 ||
                (cmpBid(bid(candidate.sender), bid(pick.sender)) === 0 && (portNumber(candidate.senderPort) < portNumber(pick.senderPort) || (candidate.senderPort === pick.senderPort && portNumber(candidate.port) < portNumber(pick.port))))));
          if (better) pick = candidate;
        }
      }
      if (pick) {
        if (pick.cost !== cost.get(id)) changed = true;
        cost.set(id, pick.cost);
        best.set(id, { port: pick.port, cost: pick.cost });
      }
    }
    if (!changed) break;
  }
  for (const id of speakerIds) {
    const root = rootOf.get(id)!;
    bridges.set(id, { device: id, bid: bid(id), root: bid(root), rootCost: cost.get(id)!, rootPort: root === id ? null : best.get(id)?.port ?? null, isRoot: root === id });
  }

  // Roles. The designated port of a segment is the one with the best root path cost, then bridge ID, then port ID.
  const ports = new Map<string, PortInfo>();
  const designated = new Map<string, string>();
  for (const [seg, list] of segments) {
    const candidates = list.filter((k) => bridges.get(splitKey(k).device)!.rootPort !== splitKey(k).port);
    candidates.sort((a, b) => {
      const x = splitKey(a);
      const y = splitKey(b);
      return bridges.get(x.device)!.rootCost - bridges.get(y.device)!.rootCost || cmpBid(bid(x.device), bid(y.device)) || portNumber(x.port) - portNumber(y.port);
    });
    if (candidates.length) designated.set(seg, candidates[0]);
  }
  for (const [k, m] of speakerPorts) {
    const info = bridges.get(m.device.id)!;
    const winner = designated.get(find(k));
    let role: PortRole;
    if (info.rootPort === m.port) role = "Root";
    else if (winner === k) role = "Desg";
    else role = winner && splitKey(winner).device === m.device.id ? "Back" : "Altn";
    ports.set(k, { device: m.device.id, port: m.port, role, forwarding: role === "Root" || role === "Desg", inconsistent: false, cost: portCost(m.device, m.port, vlan), portId: `128.${portNumber(m.port)}`, edge: isEdge(m.device, m.port) });
  }

  // Root Guard: a guarded port that would take a root or alternate role heard a better bridge. It blocks.
  const newlyBlocked = [...ports.values()].filter((p) => (p.role === "Root" || p.role === "Altn") && cfgOf(dev(p.device), p.port).guardRoot && !inconsistent.has(key(p.device, p.port)));
  if (newlyBlocked.length) {
    const next = new Set(inconsistent);
    for (const p of newlyBlocked) next.add(key(p.device, p.port));
    return analyse(state, vlan, errd, next);
  }
  for (const k of inconsistent) {
    const { device, port } = splitKey(k);
    const d = dev(device);
    if (!linkUpRaw(state, { device, port }) || !carries(state, d, port, vlan) || errd.has(k) || !speaks(d, vlan)) continue;
    ports.set(k, { device, port, role: "Desg", forwarding: false, inconsistent: true, cost: portCost(d, port, vlan), portId: `128.${portNumber(port)}`, edge: isEdge(d, port) });
  }

  // Loops that spanning tree leaves forwarding.
  const edges: { a: string; b: string; ka: string; kb: string }[] = [];
  const blocked = (k: string) => {
    const info = ports.get(k);
    return !!info && !info.forwarding;
  };
  for (const cable of state.cables) {
    const ka = key(cable.a.device, cable.a.port);
    const kb = key(cable.b.device, cable.b.port);
    if (!members.has(ka) || !members.has(kb)) continue;
    if (blocked(ka) || blocked(kb)) continue;
    edges.push({ a: cable.a.device, b: cable.b.device, ka, kb });
  }
  const connected = (from: string, to: string, skip: number) => {
    const queue = [from];
    const seen = new Set(queue);
    for (let i = 0; i < queue.length; i += 1) {
      if (queue[i] === to) return true;
      edges.forEach((edge, index) => {
        if (index === skip) return;
        const next = edge.a === queue[i] ? edge.b : edge.b === queue[i] ? edge.a : null;
        if (next && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      });
    }
    return false;
  };
  const loopPorts = new Set<string>();
  const storm = new Set<string>();
  edges.forEach((edge, index) => {
    if (!connected(edge.a, edge.b, index)) return;
    for (const k of [edge.ka, edge.kb]) loopPorts.add(k);
    for (const d of [edge.a, edge.b]) storm.add(d);
  });
  // The whole broadcast domain suffers: every switch that can reach a looping one.
  for (let i = 0; i < edges.length; i += 1) {
    for (const edge of edges) {
      if (storm.has(edge.a) !== storm.has(edge.b)) {
        storm.add(edge.a);
        storm.add(edge.b);
      }
    }
  }
  return { ports, bridges, storm, loopPorts, heard };
}

// ---------------------------------------------------------------- memoised views of a state

const errCache = new WeakMap<BuilderState, Set<string>>();
const analysisCache = new WeakMap<BuilderState, Map<number, Analysis>>();

/** Ports BPDU Guard has shut down. A guarded edge port that hears a BPDU goes err-disabled; one port at a time, since shutting it can silence the rest. */
export function errDisabledPorts(state: BuilderState): Set<string> {
  const cached = errCache.get(state);
  if (cached) return cached;
  const errd = new Set<string>();
  errCache.set(state, errd);
  const guarded = state.devices.filter((device) => device.kind === "switch" && portsOf("switch").some((port) => hasBpduGuard(device, port)));
  if (!guarded.length) return errd;
  for (let round = 0; round < 40; round += 1) {
    let found: string | null = null;
    for (const device of guarded) {
      for (const port of portsOf("switch")) {
        const k = key(device.id, port);
        if (errd.has(k) || !hasBpduGuard(device, port) || !linkUpRaw(state, { device: device.id, port })) continue;
        const vlan = cfgOf(device, port).vlan;
        if ((analyse(state, vlan, errd, NONE).heard.get(k) ?? 0) > 0) found = k;
      }
    }
    if (!found) break;
    errd.add(found);
  }
  return errd;
}

export const isErrDisabled = (state: BuilderState, device: string, port: string) => errDisabledPorts(state).has(key(device, port));

export function stpAnalysis(state: BuilderState, vlan: number): Analysis {
  let byVlan = analysisCache.get(state);
  if (!byVlan) analysisCache.set(state, (byVlan = new Map()));
  let result = byVlan.get(vlan);
  if (!result) byVlan.set(vlan, (result = analyse(state, vlan, errDisabledPorts(state), NONE)));
  return result;
}

/** True when spanning tree stops this port from forwarding frames of the VLAN. */
export const stpBlocks = (state: BuilderState, device: string, port: string, vlan: number) => {
  const dev = state.devices.find((item) => item.id === device);
  // A bundle is one link for spanning tree: its first bundled member speaks for all of them.
  const info = stpAnalysis(state, vlan).ports.get(key(device, dev ? lagPrimary(state, dev, port) : port));
  return !!info && !info.forwarding;
};

/** True when the switch is part of a forwarding loop in the VLAN. */
export const inStorm = (state: BuilderState, device: string, vlan: number) => stpAnalysis(state, vlan).storm.has(device);

/** VLANs that currently have a loop somewhere. */
export const stormVlans = (state: BuilderState) => vlansOf(state).filter((vlan) => stpAnalysis(state, vlan).storm.size > 0);

// ---------------------------------------------------------------- show commands

const bidText = (bid: Bid, vlan: number) => `${bid.priority}  (priority ${bid.priority - vlan} sys-id-ext ${vlan})`;

/** `show spanning-tree vlan N` for one VLAN. */
export function showSpanningTreeVlan(state: BuilderState, device: BDevice, vlan: number): string {
  const label = `VLAN${String(vlan).padStart(4, "0")}`;
  const analysis = stpAnalysis(state, vlan);
  const info = analysis.bridges.get(device.id);
  if (!speaks(device, vlan)) return `Spanning tree instance(s) for vlan ${vlan} does not exist.\n`;
  if (!info) return `${label}\n  Spanning tree enabled protocol ${stpMode(device) === "rapid-pvst" ? "rstp" : "ieee"}\n`;
  const protocol = stpMode(device) === "rapid-pvst" ? "rstp" : "ieee";
  const lines = [label, `  Spanning tree enabled protocol ${protocol}`, `  Root ID    Priority    ${info.root.priority}`, `             Address     ${info.root.mac}`];
  if (info.isRoot) lines.push("             This bridge is the root");
  else lines.push(`             Cost        ${info.rootCost}`, `             Port        ${portNumber(info.rootPort ?? "")} (${info.rootPort})`);
  lines.push("             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec", "");
  lines.push(`  Bridge ID  Priority    ${bidText(info.bid, vlan)}`, `             Address     ${info.bid.mac}`, "             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec", "             Aging Time  300 sec", "");
  lines.push("Interface           Role Sts Cost      Prio.Nbr Type", "------------------- ---- --- --------- -------- --------------------------------");
  for (const port of portsOf("switch")) {
    const p = analysis.ports.get(key(device.id, port));
    if (!p) continue;
    const sts = p.inconsistent ? "BKN" : p.forwarding ? "FWD" : "BLK";
    lines.push(`${shortPort(port).padEnd(19)} ${p.role.padEnd(4)} ${sts} ${String(p.cost).padEnd(9)} ${p.portId.padEnd(8)} P2p${p.edge ? " Edge" : ""}${p.inconsistent ? " *ROOT_Inc" : ""}`);
  }
  return `${lines.join("\n")}\n`;
}

export function showSpanningTree(state: BuilderState, device: BDevice): string {
  const sections = vlansOf(state)
    .filter((vlan) => speaks(device, vlan) && stpAnalysis(state, vlan).bridges.has(device.id))
    .map((vlan) => showSpanningTreeVlan(state, device, vlan));
  return sections.length ? sections.join("\n") : "No spanning tree instance exists.\n";
}

export function showSpanningTreeSummary(state: BuilderState, device: BDevice): string {
  const vlans = vlansOf(state).filter((vlan) => speaks(device, vlan) && stpAnalysis(state, vlan).bridges.has(device.id));
  const roots = vlans.filter((vlan) => stpAnalysis(state, vlan).bridges.get(device.id)!.isRoot);
  const off = (device.stp?.off ?? []).filter((vlan) => device.vlans[String(vlan)] !== undefined);
  const lines = [`Switch is in ${stpMode(device)} mode`, "Root bridge for: " + (roots.length ? roots.map((vlan) => `VLAN${String(vlan).padStart(4, "0")}`).join(", ") : "none"), `Extended system ID           is enabled`, `Portfast Default             is ${device.stp?.portfastDefault ? "enabled" : "disabled"}`, `Portfast Edge BPDU Guard Default is ${device.stp?.bpduguardDefault ? "enabled" : "disabled"}`, ""];
  if (off.length) lines.push(`Spanning tree is disabled on: ${off.map((vlan) => `VLAN${String(vlan).padStart(4, "0")}`).join(", ")}`, "");
  lines.push("Name                   Blocking Listening Learning Forwarding STP Active", "---------------------- -------- --------- -------- ---------- ----------");
  for (const vlan of vlans) {
    const mine = [...stpAnalysis(state, vlan).ports.values()].filter((p) => p.device === device.id);
    const blocking = mine.filter((p) => !p.forwarding).length;
    lines.push(`${`VLAN${String(vlan).padStart(4, "0")}`.padEnd(22)} ${String(blocking).padEnd(8)} ${"0".padEnd(9)} ${"0".padEnd(8)} ${String(mine.length - blocking).padEnd(10)} ${mine.length}`);
  }
  return `${lines.join("\n")}\n`;
}

export function showInconsistentPorts(state: BuilderState, device: BDevice): string {
  const rows: string[] = [];
  for (const vlan of vlansOf(state)) {
    for (const p of stpAnalysis(state, vlan).ports.values()) if (p.device === device.id && p.inconsistent) rows.push(`${`VLAN${String(vlan).padStart(4, "0")}`.padEnd(19)} ${"Root Inconsistent".padEnd(17)} ${shortPort(p.port)}`);
  }
  const lines = ["Name                 Interface              Inconsistency", "-------------------- ---------------------- ------------------", ...rows.map((row) => row), `Number of inconsistent ports (segments) in the system : ${rows.length}`];
  return `${lines.join("\n")}\n`;
}

/** Log lines a switch would hold: err-disabled ports and the MAC flapping of a storm. */
export function logLines(state: BuilderState, device: BDevice): string[] {
  const lines: string[] = [];
  for (const k of errDisabledPorts(state)) {
    const { device: id, port } = splitKey(k);
    if (id === device.id) lines.push(`%SPANTREE-2-BLOCK_BPDUGUARD: Received BPDU on port ${shortPort(port)} with BPDU Guard enabled. Disabling port.`, `%PM-4-ERR_DISABLE: bpduguard error detected on ${shortPort(port)}, putting ${shortPort(port)} in err-disable state`);
  }
  for (const vlan of vlansOf(state)) {
    const analysis = stpAnalysis(state, vlan);
    if (!analysis.storm.has(device.id)) continue;
    const looping = portsOf("switch").filter((port) => analysis.loopPorts.has(key(device.id, port)));
    if (looping.length >= 2) lines.push(`%SW_MATM-4-MACFLAP_NOTIF: Host 0050.56aa.1001 in vlan ${vlan} is flapping between port ${shortPort(looping[0])} and port ${shortPort(looping[1])}`);
    else lines.push(`%SW_MATM-4-MACFLAP_NOTIF: Host 0050.56aa.1001 in vlan ${vlan} is flapping between ports`);
  }
  return lines;
}
