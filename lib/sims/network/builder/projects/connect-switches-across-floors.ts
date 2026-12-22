import { parseIp } from "../../addressing";
import { linkUp, nativeOf, operatingMode, pingResult } from "../sim";
import { parseVlanList } from "../vlanlist";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Connect Switches Across Floors. Three floor switches in a line: SW-F1 in the middle of the building,
 * SW-F3 above it and SW-F2 below. Floor 3's trunk allows the wrong VLANs and disagrees on the native VLAN,
 * and floor 2's two ends are both dynamic auto, so it never became a trunk. The learner makes the trunks
 * right on all four ends and proves Finance and Staff reach across the floors.
 */

const F1 = "sw1";
const F2 = "sw2";
const F3 = "sw3";
const TO_F3 = "GigabitEthernet0/1";
const TO_F2 = "GigabitEthernet0/2";
const F2_UP = "GigabitEthernet0/1";
const F3_UP = "GigabitEthernet0/1";

const sw = (state: BuilderState, id: string): BDevice => state.devices.find((device) => device.id === id)!;
const cfg = (state: BuilderState, id: string, port: string) => sw(state, id).ifaces[port];

/** The four trunk ends: switch id and port. */
const ENDS: [string, string][] = [[F1, TO_F3], [F1, TO_F2], [F2, F2_UP], [F3, F3_UP]];

const allowedIds = (state: BuilderState, id: string, port: string) => {
  const text = cfg(state, id, port).allowed;
  return text === undefined ? null : parseVlanList(text);
};

const trunking = (state: BuilderState, id: string, port: string) => linkUp(state, { device: id, port }) && operatingMode(state, sw(state, id), port) === "trunk";

const hasVlans = (state: BuilderState, id: string, ids: number[]) => ids.every((vlan) => sw(state, id).vlans[String(vlan)] !== undefined);

const proves = (state: BuilderState, from: string, target: string) => {
  const dst = parseIp(target)!;
  return state.tests.some((item) => item.from === from && item.to === target && item.ok) && pingResult(state, from, dst).ok;
};

const desk = (id: string, name: string, x: number, y: number, ip: string) => ({ id, kind: "pc" as const, name, x, y, ifaces: { Ethernet0: { ip, mask: "255.255.255.0" } } });

export const connectSwitchesAcrossFloors: BuilderProject = {
  path: "network-engineering",
  module: "trunking",
  slug: "connect-switches-across-floors",
  ticket: {
    id: "NET-1701",
    title: "Connect Switches Across Floors",
    priority: "High",
    from: "Marta Okafor, Operations Manager",
    request:
      "Finance moved a team to floor 3 and they cannot reach the finance file server on floor 1, even though their desks are in the same Finance VLAN. Staff on floor 3 work fine. The floor 2 switch was racked last month and has never been part of the network. Please sort out the links between the floors so every Finance and Staff desk reaches its own VLAN on every floor.",
    requirements: [
      "Fix the floor 3 trunk so Finance crosses it without disturbing Staff or management, and make the native VLAN the same unused VLAN on both ends.",
      "Bring floor 2 onto the network with a trunk set explicitly on both ends, with negotiation off, and the VLANs it needs created on SW-F2.",
      "Keep each trunk to the VLANs the floors use, and fix the dynamic desk ports on SW-F2.",
      "Prove with pings that Finance and Staff on floors 2 and 3 reach their servers and colleagues on floor 1.",
    ],
  },
  facts: [
    "VLAN 10 FINANCE uses 10.10.10.0/24 and VLAN 20 STAFF uses 10.10.20.0/24. VLAN 99 MGMT carries switch management. There is no routing between VLANs in this lab, so each ping stays inside one VLAN.",
    "Links: SW-F1 Gi0/1 to SW-F3 Gi0/1, and SW-F1 Gi0/2 to SW-F2 Gi0/1. VLAN 999, NATIVE-UNUSED, is the agreed native VLAN: no hosts and no routing. It exists only on SW-F3 so far.",
    "Floor 1: FS-FIN (the finance file server) 10.10.10.30 and desk FIN-F1 10.10.10.11 on VLAN 10; STAFF-F1 10.10.20.11 on VLAN 20.",
    "Floor 2 (SW-F2 is new): FIN-F2 10.10.10.51 on Fa0/1 and STAFF-F2 10.10.20.51 on Fa0/2. Floor 3: FIN-F3 10.10.10.41 on Fa0/1 and STAFF-F3 10.10.20.41 on Fa0/2.",
    "Commands from the lessons: show interfaces trunk, show interfaces <port> switchport, show logging, switchport mode trunk, switchport trunk native vlan, switchport trunk allowed vlan [add | remove], switchport nonegotiate, switchport mode access.",
    "A trunk carries a VLAN only when it is allowed on both ends and the VLAN exists on both switches. Typing allowed vlan with a list replaces the list; add keeps what is there.",
  ],
  devices: [
    {
      id: F1,
      kind: "switch",
      name: "SW-F1",
      x: 50,
      y: 46,
      vlans: { "10": "FINANCE", "20": "STAFF", "99": "MGMT" },
      ifaces: {
        [TO_F3]: { mode: "trunk" },
        [TO_F2]: { mode: "auto" },
        "FastEthernet0/1": { mode: "access", vlan: 10 },
        "FastEthernet0/2": { mode: "access", vlan: 10 },
        "FastEthernet0/3": { mode: "access", vlan: 20 },
      },
    },
    {
      id: F3,
      kind: "switch",
      name: "SW-F3",
      x: 82,
      y: 46,
      vlans: { "10": "FINANCE", "20": "STAFF", "99": "MGMT", "999": "NATIVE-UNUSED" },
      ifaces: {
        [F3_UP]: { mode: "trunk", native: 999, allowed: "20,99" },
        "FastEthernet0/1": { mode: "access", vlan: 10 },
        "FastEthernet0/2": { mode: "access", vlan: 20 },
      },
    },
    {
      id: F2,
      kind: "switch",
      name: "SW-F2",
      x: 18,
      y: 46,
      ifaces: {
        [F2_UP]: { mode: "auto" },
        "FastEthernet0/1": { mode: "auto", vlan: 10 },
        "FastEthernet0/2": { mode: "auto", vlan: 20 },
      },
    },
    { id: "fsfin", kind: "server", name: "FS-FIN", x: 44, y: 14, ifaces: { Ethernet0: { ip: "10.10.10.30", mask: "255.255.255.0" } } },
    desk("fin1", "FIN-F1", 58, 14, "10.10.10.11"),
    desk("stf1", "STAFF-F1", 66, 90, "10.10.20.11"),
    desk("fin2", "FIN-F2", 6, 86, "10.10.10.51"),
    desk("stf2", "STAFF-F2", 22, 86, "10.10.20.51"),
    desk("fin3", "FIN-F3", 78, 86, "10.10.10.41"),
    desk("stf3", "STAFF-F3", 92, 86, "10.10.20.41"),
  ],
  cables: [
    { type: "fibre", a: [F1, TO_F3], b: [F3, F3_UP] },
    { type: "fibre", a: [F1, TO_F2], b: [F2, F2_UP] },
    { type: "straight", a: [F1, "FastEthernet0/1"], b: ["fsfin", "Ethernet0"] },
    { type: "straight", a: [F1, "FastEthernet0/2"], b: ["fin1", "Ethernet0"] },
    { type: "straight", a: [F1, "FastEthernet0/3"], b: ["stf1", "Ethernet0"] },
    { type: "straight", a: [F2, "FastEthernet0/1"], b: ["fin2", "Ethernet0"] },
    { type: "straight", a: [F2, "FastEthernet0/2"], b: ["stf2", "Ethernet0"] },
    { type: "straight", a: [F3, "FastEthernet0/1"], b: ["fin3", "Ethernet0"] },
    { type: "straight", a: [F3, "FastEthernet0/2"], b: ["stf3", "Ethernet0"] },
  ],
  tasks: [
    {
      id: "floor2",
      title: "Make SW-F1 Gi0/2 and SW-F2 Gi0/1 trunks, set explicitly on both ends, and get the link trunking",
      lesson: 2,
      check: (state) => cfg(state, F1, TO_F2).mode === "trunk" && cfg(state, F2, F2_UP).mode === "trunk" && trunking(state, F1, TO_F2) && trunking(state, F2, F2_UP),
    },
    {
      id: "vlans2",
      title: "Create VLANs 10, 20 and 99 on SW-F2, because a trunk only delivers a VLAN that exists on the switch at both ends",
      lesson: 2,
      check: (state) => hasVlans(state, F2, [10, 20, 99]),
    },
    {
      id: "native",
      title: "Use native VLAN 999 on all four trunk ends, and create VLAN 999 on SW-F1 and SW-F2",
      lesson: 3,
      check: (state) => ENDS.every(([id, port]) => nativeOf(cfg(state, id, port)) === 999) && hasVlans(state, F1, [999]) && hasVlans(state, F2, [999]),
    },
    {
      id: "finance3",
      title: "Let VLAN 10 cross SW-F3's trunk while VLANs 20 and 99 keep crossing it",
      lesson: 4,
      check: (state) => {
        const list = allowedIds(state, F3, F3_UP);
        return list === null || [10, 20, 99].every((vlan) => list.includes(vlan));
      },
    },
    {
      id: "limit",
      title: "Limit all four trunk ends to the VLANs the floors use: 10, 20 and 99 (999 may stay listed), not all 4094",
      lesson: 4,
      check: (state) =>
        ENDS.every(([id, port]) => {
          const list = allowedIds(state, id, port);
          return list !== null && [10, 20, 99].every((vlan) => list.includes(vlan)) && list.every((vlan) => [10, 20, 99, 999].includes(vlan));
        }),
    },
    {
      id: "negotiation",
      title: "Turn trunk negotiation off on both floor 2 trunk ends, and set SW-F2's desk ports Fa0/1 and Fa0/2 to fixed access mode in their VLANs",
      lesson: 5,
      check: (state) =>
        !!cfg(state, F1, TO_F2).nonegotiate &&
        !!cfg(state, F2, F2_UP).nonegotiate &&
        cfg(state, F2, "FastEthernet0/1").mode === "access" &&
        cfg(state, F2, "FastEthernet0/1").vlan === 10 &&
        cfg(state, F2, "FastEthernet0/2").mode === "access" &&
        cfg(state, F2, "FastEthernet0/2").vlan === 20,
    },
    {
      id: "prove",
      title: "Verify with pings: FIN-F3 and FIN-F2 reach FS-FIN at 10.10.10.30, and STAFF-F3 and STAFF-F2 reach STAFF-F1 at 10.10.20.11",
      lesson: 2,
      check: (state) => proves(state, "fin3", "10.10.10.30") && proves(state, "fin2", "10.10.10.30") && proves(state, "stf3", "10.10.20.11") && proves(state, "stf2", "10.10.20.11"),
    },
  ],
};
