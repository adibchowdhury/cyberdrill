import { parseIp } from "../../addressing";
import { pingResult } from "../sim";
import { hasBpduGuard, isEdge, speaks, stormVlans, stpAnalysis } from "../stp";
import type { BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Stop a Network Meltdown. The Birchfield office is down: a desk switch in the meeting room was cabled
 * twice into SW-ACC-3, and spanning tree is switched off for VLAN 10 on that switch. The learner finds
 * the loop, brings spanning tree back, sets the root on purpose, moves to Rapid PVST+, protects the
 * access ports with PortFast and BPDU Guard, guards the core's edge with Root Guard, and proves the
 * office reaches the file server again.
 */

const FA = (n: number) => `FastEthernet0/${n}`;
const GI = (n: number) => `GigabitEthernet0/${n}`;
const MANAGED = ["core1", "core2", "old", "acc3"];
const SERVER = "192.168.10.5";

const dev = (state: BuilderState, id: string) => state.devices.find((device) => device.id === id)!;
const cfg = (state: BuilderState, id: string, port: string) => dev(state, id).ifaces[port];

const proves = (state: BuilderState, from: string, target: string) => {
  const ran = state.tests.find((item) => item.from === from && item.to === target);
  return !!ran && ran.ok && pingResult(state, from, parseIp(target)!).ok;
};

const rootOk = (state: BuilderState) => {
  const core1 = dev(state, "core1");
  const core2 = dev(state, "core2");
  const priority = (id: string) => dev(state, id).stp?.priority?.["10"] ?? 32768;
  const others = ["old", "acc3"].every((id) => priority(id) > priority("core2"));
  return priority("core1") < priority("core2") && priority("core2") <= 28672 && others && !!stpAnalysis(state, 10).bridges.get(core1.id)?.isRoot && !stpAnalysis(state, 10).bridges.get(core2.id)?.isRoot;
};

const accessPorts = (state: BuilderState) => Array.from({ length: 8 }, (_, i) => FA(i + 1)).filter((port) => cfg(state, "acc3", port).mode === "access");

const edgeOk = (state: BuilderState) => {
  const acc3 = dev(state, "acc3");
  const ports = accessPorts(state);
  const trunksPlain = [GI(1), GI(2)].every((port) => cfg(state, "acc3", port).mode === "trunk" && cfg(state, "acc3", port).portfast !== true && cfg(state, "acc3", port).bpduguard !== true);
  return ports.length === 8 && ports.every((port) => isEdge(acc3, port) && hasBpduGuard(acc3, port)) && trunksPlain;
};

const guardOk = (state: BuilderState) => {
  const facing: [string, string][] = [["core1", FA(1)], ["core1", GI(2)], ["core2", FA(1)], ["core2", GI(2)]];
  return facing.every(([id, port]) => cfg(state, id, port).guardRoot === true) && !cfg(state, "core1", GI(1)).guardRoot && !cfg(state, "core2", GI(1)).guardRoot && ![...stpAnalysis(state, 10).ports.values()].some((p) => p.inconsistent);
};

const host = (id: string, name: string, x: number, y: number, ip: string, kind: "pc" | "server" = "pc") => ({ id, kind, name, x, y, ifaces: { Ethernet0: { ip, mask: "255.255.255.0" } } });
const trunk = { mode: "trunk" as const };
const edge = { mode: "access" as const, vlan: 10 };
const vlans = { "10": "OFFICE" };

export const stopANetworkMeltdown: BuilderProject = {
  path: "network-engineering",
  module: "spanning-tree-protocol",
  slug: "stop-a-network-meltdown",
  ticket: {
    id: "NET-1901",
    title: "Stop a Network Meltdown",
    priority: "Urgent",
    from: "Dana Whitfield, Head of Operations",
    request:
      "At 09:12 everything in the Birchfield office went slow, then dead. Phones, Wi-Fi, the file server, all of it. Facilities say someone tidied the meeting room cabling around 09:10. Get us working, then make sure one cable can never do this again.",
    requirements: [
      "Find the loop on the switches, break it, and bring the office back.",
      "Find out why spanning tree did not stop it, and fix that.",
      "Choose the root bridge on purpose, and move the switches to Rapid PVST+.",
      "Protect the edge: PortFast with BPDU Guard on the access switch, Root Guard on the core ports that face the access switches.",
      "Prove the office reaches the file server again.",
    ],
  },
  facts: [
    "Everything is in VLAN 10 (OFFICE), 192.168.10.0/24. The file server FILESRV is 192.168.10.5 and hangs off CORE2.",
    "CORE1 and CORE2 are the core. SW-ACC-OLD is an old access switch in the store room. SW-ACC-3 is the access switch on the third floor.",
    "DESK-SW is the little grey unmanaged desk switch in the meeting room. It has no command line and, like most cheap switches, it passes BPDUs along. Facilities cabled it into SW-ACC-3 twice (Fa0/7 and Fa0/8).",
    "The bridge priorities and MAC addresses: CORE1 00a0.c900.0105, CORE2 00a0.c900.0106, SW-ACC-OLD 0004.9a00.1111, SW-ACC-3 00b0.d000.2222. Nobody has changed a priority.",
    "Spanning tree runs per VLAN (PVST+). This simulation settles the tree at once; real switches take seconds, or up to 50 seconds on classic spanning tree.",
    "Useful commands: show processes cpu, show logging, show interfaces <port>, show spanning-tree vlan 10, show spanning-tree summary, spanning-tree vlan, spanning-tree mode, spanning-tree portfast, spanning-tree bpduguard enable, spanning-tree guard root, show interfaces status err-disabled.",
  ],
  devices: [
    { id: "core1", kind: "switch", name: "CORE1", x: 28, y: 14, mac: "00a0.c900.0105", vlans, ifaces: { [GI(1)]: trunk, [GI(2)]: trunk, [FA(1)]: trunk } },
    { id: "core2", kind: "switch", name: "CORE2", x: 72, y: 14, mac: "00a0.c900.0106", vlans, ifaces: { [GI(1)]: trunk, [GI(2)]: trunk, [FA(1)]: trunk, [FA(2)]: edge } },
    { id: "old", kind: "switch", name: "SW-ACC-OLD", x: 10, y: 50, mac: "0004.9a00.1111", vlans, ifaces: { [FA(1)]: trunk, [FA(2)]: trunk, [FA(3)]: edge } },
    {
      id: "acc3",
      kind: "switch",
      name: "SW-ACC-3",
      x: 50,
      y: 50,
      mac: "00b0.d000.2222",
      vlans,
      // Someone switched spanning tree off for VLAN 10 here "to speed things up", and left PortFast on every port.
      stp: { off: [10] },
      ifaces: {
        [GI(1)]: trunk,
        [GI(2)]: trunk,
        ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [FA(i + 1), { ...edge, portfast: true }])),
      },
    },
    { id: "desk", kind: "switch", name: "DESK-SW", x: 84, y: 62, unmanaged: true, vlans, ifaces: { [FA(1)]: edge, [FA(2)]: edge, [FA(3)]: edge } },
    host("srv", "FILESRV", 90, 14, "192.168.10.5", "server"),
    host("off1", "OFFICE-1", 36, 88, "192.168.10.11"),
    host("off2", "OFFICE-2", 52, 88, "192.168.10.12"),
    host("store", "STORE-PC", 10, 88, "192.168.10.31"),
    host("meet", "MEET-PC", 86, 88, "192.168.10.21"),
  ],
  cables: [
    { type: "fibre", a: ["core1", GI(1)], b: ["core2", GI(1)] },
    { type: "fibre", a: ["core1", GI(2)], b: ["acc3", GI(1)] },
    { type: "fibre", a: ["core2", GI(2)], b: ["acc3", GI(2)] },
    { type: "crossover", a: ["old", FA(1)], b: ["core1", FA(1)] },
    { type: "crossover", a: ["old", FA(2)], b: ["core2", FA(1)] },
    { type: "straight", a: ["core2", FA(2)], b: ["srv", "Ethernet0"] },
    { type: "straight", a: ["old", FA(3)], b: ["store", "Ethernet0"] },
    { type: "straight", a: ["acc3", FA(1)], b: ["off1", "Ethernet0"] },
    { type: "straight", a: ["acc3", FA(2)], b: ["off2", "Ethernet0"] },
    { type: "crossover", a: ["acc3", FA(7)], b: ["desk", FA(1)] },
    { type: "crossover", a: ["acc3", FA(8)], b: ["desk", FA(2)] },
    { type: "straight", a: ["desk", FA(3)], b: ["meet", "Ethernet0"] },
  ],
  tasks: [
    { id: "storm", title: "Find the loop and stop the storm: no switch has a forwarding loop and the floor's ports are up", lesson: 1, check: (state) => stormVlans(state).length === 0 && !cfg(state, "acc3", FA(1)).shutdown && !cfg(state, "acc3", GI(1)).shutdown },
    { id: "why", title: "Find why spanning tree did not stop the loop and switch it back on for VLAN 10 on SW-ACC-3", lesson: 5, check: (state) => speaks(dev(state, "acc3"), 10) },
    { id: "root", title: "Set the root on purpose: CORE1 is the root bridge for VLAN 10 and CORE2 is the backup root", lesson: 2, check: rootOk },
    { id: "rapid", title: "Run Rapid PVST+ on all four managed switches", lesson: 4, check: (state) => MANAGED.every((id) => dev(state, id).stp?.mode === "rapid-pvst") },
    { id: "edge", title: "On SW-ACC-3 give every access port PortFast and BPDU Guard, and leave the two uplinks plain trunks", lesson: 5, check: edgeOk },
    { id: "guard", title: "Put Root Guard on the core ports that face SW-ACC-3 and SW-ACC-OLD (Fa0/1 and Gi0/2 on CORE1 and CORE2), not on the core link", lesson: 5, check: guardOk },
    {
      id: "proof",
      title: "Prove it: OFFICE-1, STORE-PC and MEET-PC can all ping FILESRV",
      lesson: 3,
      check: (state) => stormVlans(state).length === 0 && proves(state, "off1", SERVER) && proves(state, "store", SERVER) && proves(state, "meet", SERVER),
    },
  ],
};
