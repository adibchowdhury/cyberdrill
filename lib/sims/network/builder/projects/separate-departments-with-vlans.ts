import { parseIp } from "../../addressing";
import { linkUp, pingResult } from "../sim";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Separate Departments with VLANs. One switch, SW-HQ-2, carries Finance, staff and guests in VLAN 1.
 * The learner builds the VLAN database, assigns the access ports, adds the voice VLAN for the phone
 * desk, parks the unused ports, and proves the departments no longer reach each other.
 */

const SW = "sw";
const sw = (state: BuilderState) => state.devices.find((device) => device.id === SW)!;
const port = (n: number) => `FastEthernet0/${n}`;
const cfg = (device: BDevice, name: string) => device.ifaces[name];

const NAMES: Record<string, string> = { "10": "FINANCE", "20": "STAFF", "30": "GUEST", "150": "VOICE", "999": "PARKING" };

const vlansOk = (state: BuilderState) => Object.entries(NAMES).every(([id, name]) => sw(state).vlans[id] === name);

const accessIn = (state: BuilderState, ports: string[], vlan: number) => ports.every((name) => cfg(sw(state), name).mode === "access" && cfg(sw(state), name).vlan === vlan);

const phoneOk = (state: BuilderState) => {
  const nic = cfg(sw(state), port(5));
  return nic.mode === "access" && nic.vlan === 20 && nic.voiceVlan === 150;
};

const parkedOk = (state: BuilderState) => ["FastEthernet0/8", "GigabitEthernet0/1", "GigabitEthernet0/2"].every((name) => {
  const nic = cfg(sw(state), name);
  return nic.mode === "access" && nic.vlan === 999 && nic.shutdown;
});

const pingFrom = (state: BuilderState, from: string, target: string) => {
  const dst = parseIp(target)!;
  return { ran: state.tests.find((item) => item.from === from && item.to === target), live: pingResult(state, from, dst).ok };
};

/** A ping the learner ran that still gives the same answer on the current configuration. */
const proves = (state: BuilderState, from: string, target: string, expect: boolean) => {
  const { ran, live } = pingFrom(state, from, target);
  return !!ran && ran.ok === expect && live === expect;
};

const desk = (id: string, name: string, n: number, x: number, ip: string) => ({
  id,
  kind: "pc" as const,
  name,
  x,
  y: 86,
  ifaces: { Ethernet0: { ip, mask: "255.255.255.0" } },
});

export const separateDepartmentsWithVlans: BuilderProject = {
  path: "network-engineering",
  module: "vlans",
  slug: "separate-departments-with-vlans",
  ticket: {
    id: "NET-1601",
    title: "Separate Departments with VLANs",
    priority: "Normal",
    from: "Priya Nair, Office Manager",
    request:
      "Finance, staff and visitors all plug into SW-HQ-2 and can see each other's machines. Please separate them with VLANs without cutting anyone off. A desk phone sits on port 5, and spare wall sockets should not be a way in.",
    requirements: [
      "Create the five VLANs in the plan with their names, and put each department's ports in its VLAN as access ports.",
      "Give port 5 the staff data VLAN and the voice VLAN for the desk phone.",
      "Park the spare ports in VLAN 999 and shut them down.",
      "Prove with pings that people in a department still reach each other, and that Finance and the guests cannot reach each other or staff.",
    ],
  },
  facts: [
    "Plan: VLAN 10 FINANCE on Fa0/1 and Fa0/2. VLAN 20 STAFF on Fa0/3 and Fa0/4. VLAN 30 GUEST on Fa0/6 and Fa0/7 (meeting room). VLAN 150 VOICE. VLAN 999 PARKING for unused ports.",
    "Port 5 is a desk with an IP phone and a PC plugged into the phone. The PC belongs to staff; the phone tags its own traffic with the voice VLAN.",
    "Spare sockets: Fa0/8, Gi0/1 and Gi0/2. Parked ports go in VLAN 999 and are shut down.",
    "Everyone is still on one network, 10.10.0.0/24, so the only thing that can keep two desks apart is the VLAN. Routing between VLANs comes later (module 18).",
    "The switch commands you need are in the lessons: vlan, name, interface range, switchport mode access, switchport access vlan, switchport voice vlan, show vlan brief, show interfaces <port> switchport.",
  ],
  devices: [
    { id: SW, kind: "switch", name: "SW-HQ-2", x: 50, y: 40 },
    desk("fin1", "FIN-1", 1, 6, "10.10.0.11"),
    desk("fin2", "FIN-2", 2, 18, "10.10.0.12"),
    desk("stf1", "STAFF-1", 3, 30, "10.10.0.21"),
    desk("stf2", "STAFF-2", 4, 42, "10.10.0.22"),
    desk("phone", "DESK-5", 5, 54, "10.10.0.25"),
    desk("gst1", "GUEST-1", 6, 70, "10.10.0.31"),
    desk("gst2", "GUEST-2", 7, 84, "10.10.0.32"),
  ],
  cables: [
    { type: "straight", a: [SW, port(1)], b: ["fin1", "Ethernet0"] },
    { type: "straight", a: [SW, port(2)], b: ["fin2", "Ethernet0"] },
    { type: "straight", a: [SW, port(3)], b: ["stf1", "Ethernet0"] },
    { type: "straight", a: [SW, port(4)], b: ["stf2", "Ethernet0"] },
    { type: "straight", a: [SW, port(5)], b: ["phone", "Ethernet0"] },
    { type: "straight", a: [SW, port(6)], b: ["gst1", "Ethernet0"] },
    { type: "straight", a: [SW, port(7)], b: ["gst2", "Ethernet0"] },
  ],
  tasks: [
    { id: "vlans", title: "Create VLANs 10 FINANCE, 20 STAFF, 30 GUEST, 150 VOICE and 999 PARKING with exactly those names", lesson: 2, check: vlansOk },
    { id: "finance", title: "Put Fa0/1 and Fa0/2 in VLAN 10 as access ports", lesson: 2, check: (state) => accessIn(state, [port(1), port(2)], 10) },
    { id: "staff", title: "Put Fa0/3 and Fa0/4 in VLAN 20 as access ports", lesson: 2, check: (state) => accessIn(state, [port(3), port(4)], 20) },
    { id: "guest", title: "Put the meeting-room ports Fa0/6 and Fa0/7 in VLAN 30 as access ports", lesson: 2, check: (state) => accessIn(state, [port(6), port(7)], 30) },
    { id: "voice", title: "Make Fa0/5 an access port in VLAN 20 with voice VLAN 150 for the desk phone", lesson: 3, check: phoneOk },
    { id: "park", title: "Park Fa0/8, Gi0/1 and Gi0/2 in VLAN 999 as access ports and shut them down", lesson: 4, check: parkedOk },
    {
      id: "same",
      title: "Verify with pings: FIN-1 reaches FIN-2, and STAFF-1 reaches STAFF-2",
      lesson: 5,
      check: (state) => vlansOk(state) && proves(state, "fin1", "10.10.0.12", true) && proves(state, "stf1", "10.10.0.22", true),
    },
    {
      id: "apart",
      title: "Verify the separation: FIN-1 cannot reach STAFF-1 or GUEST-1, and GUEST-1 cannot reach STAFF-1",
      lesson: 5,
      check: (state) => proves(state, "fin1", "10.10.0.21", false) && proves(state, "fin1", "10.10.0.31", false) && proves(state, "gst1", "10.10.0.21", false) && linkUp(state, { device: "fin1", port: "Ethernet0" }) && accessIn(state, [port(1)], 10),
    },
  ],
};
