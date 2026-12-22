import { parseIp } from "../../addressing";
import { linkUp, pingResult } from "../sim";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Let Departments Reach Shared Servers. A new Layer 3 switch, SW-CORE, carries Finance, Staff, the file
 * server and the guest Wi-Fi in four VLANs that cannot reach each other. The learner turns on routing,
 * gives each VLAN that needs it a gateway (an SVI), fixes the two faults left behind (the file server's
 * port is in the wrong VLAN, and one PC points at an old gateway), and proves who can and cannot reach
 * the file server.
 */

const SW = "sw";
const sw = (state: BuilderState) => state.devices.find((device) => device.id === SW)!;
const device = (state: BuilderState, id: string) => state.devices.find((item) => item.id === id)!;
const port = (n: number) => `FastEthernet0/${n}`;

const GATEWAYS: [string, string][] = [
  ["Vlan10", "10.10.10.1"],
  ["Vlan20", "10.10.20.1"],
  ["Vlan30", "10.10.30.1"],
];

const sviOk = (state: BuilderState, name: string, ip: string) => {
  const cfg = sw(state).ifaces[name];
  return !!cfg && cfg.ip === ip && cfg.mask === "255.255.255.0" && !cfg.shutdown && linkUp(state, { device: SW, port: name });
};

const pingProof = (state: BuilderState, from: string, target: string, expect: boolean) => {
  const ran = state.tests.find((item) => item.from === from && item.to === target);
  return !!ran && ran.ok === expect && pingResult(state, from, parseIp(target)!).ok === expect;
};

const FILE1 = "10.10.30.5";

const pc = (id: string, name: string, x: number, subnet: number, host: number, gateway: string): BuilderProject["devices"][number] => ({
  id,
  kind: "pc",
  name,
  x,
  y: 88,
  gateway,
  ifaces: { Ethernet0: { ip: `10.10.${subnet}.${host}`, mask: "255.255.255.0" } },
});

export const letDepartmentsReachSharedServers: BuilderProject = {
  path: "network-engineering",
  module: "inter-vlan-routing",
  slug: "let-departments-reach-shared-servers",
  ticket: {
    id: "NET-1801",
    title: "Let Departments Reach Shared Servers",
    priority: "High",
    from: "Priya Nair, Office Manager",
    request:
      "The new core switch is in and the VLANs are set up, but nobody can reach the file server, FILE1. Finance and Staff both need it today. The guest Wi-Fi must stay cut off from everything: do not give guests a way in. Please route between the VLANs and prove it works.",
    requirements: [
      "Turn on routing on SW-CORE and give VLANs 10, 20 and 30 their gateway addresses with a VLAN interface each.",
      "Find and fix what keeps the file server and STAFF-1 from working.",
      "Prove with pings that Finance and Staff reach FILE1, and that the guests do not.",
    ],
  },
  facts: [
    "Plan: VLAN 10 FINANCE 10.10.10.0/24, VLAN 20 STAFF 10.10.20.0/24, VLAN 30 SERVERS 10.10.30.0/24, VLAN 40 GUEST 10.10.40.0/24. Each gateway is .1 in its subnet.",
    "SW-CORE is a Layer 3 switch. The VLANs already exist and the PCs are plugged into their ports: FIN-1 on Fa0/1, STAFF-1 on Fa0/2, FILE1 on Fa0/3, GUEST-1 on Fa0/4.",
    "FILE1 is at 10.10.30.5 and its gateway is 10.10.30.1. The guest VLAN has no gateway on purpose.",
    "The switch commands you need are in the lessons: ip routing, interface vlan, ip address, no shutdown, show ip interface brief, show ip route, show vlan brief. Hosts: ping, tracert, ipconfig, and the address settings on the host's own page.",
  ],
  devices: [
    {
      id: SW,
      kind: "switch",
      name: "SW-CORE",
      x: 50,
      y: 34,
      vlans: { "10": "FINANCE", "20": "STAFF", "30": "SERVERS", "40": "GUEST" },
      ifaces: {
        [port(1)]: { mode: "access", vlan: 10 },
        [port(2)]: { mode: "access", vlan: 20 },
        // FILE1 was moved to this socket and the port was never put in the Servers VLAN.
        [port(3)]: { mode: "access", vlan: 1 },
        [port(4)]: { mode: "access", vlan: 40 },
      },
    },
    pc("fin1", "FIN-1", 12, 10, 21, "10.10.10.1"),
    // STAFF-1 was set by hand and still points at the old router's address.
    pc("stf1", "STAFF-1", 38, 20, 21, "10.10.20.254"),
    { id: "file1", kind: "server", name: "FILE1", x: 64, y: 88, gateway: "10.10.30.1", ifaces: { Ethernet0: { ip: FILE1, mask: "255.255.255.0" } } },
    pc("gst1", "GUEST-1", 88, 40, 21, "10.10.40.1"),
  ],
  cables: [
    { type: "straight", a: [SW, port(1)], b: ["fin1", "Ethernet0"] },
    { type: "straight", a: [SW, port(2)], b: ["stf1", "Ethernet0"] },
    { type: "straight", a: [SW, port(3)], b: ["file1", "Ethernet0"] },
    { type: "straight", a: [SW, port(4)], b: ["gst1", "Ethernet0"] },
  ],
  tasks: [
    { id: "routing", title: "Turn on IP routing on SW-CORE", lesson: 3, check: (state) => !!sw(state).ipRouting },
    { id: "svi10", title: "Give VLAN 10 its gateway: interface Vlan10, 10.10.10.1/24, no shutdown, up/up", lesson: 3, check: (state) => sviOk(state, "Vlan10", "10.10.10.1") },
    { id: "svi20", title: "Give VLAN 20 its gateway: interface Vlan20, 10.10.20.1/24, no shutdown, up/up", lesson: 3, check: (state) => sviOk(state, "Vlan20", "10.10.20.1") },
    {
      id: "port",
      title: "Put FILE1's switch port (Fa0/3) in VLAN 30 so the VLAN 30 gateway comes up",
      lesson: 5,
      check: (state) => sw(state).ifaces[port(3)].mode === "access" && sw(state).ifaces[port(3)].vlan === 30,
    },
    { id: "svi30", title: "Give VLAN 30 its gateway: interface Vlan30, 10.10.30.1/24, no shutdown, up/up", lesson: 3, check: (state) => sviOk(state, "Vlan30", "10.10.30.1") },
    { id: "gateway", title: "Point STAFF-1 at its VLAN's gateway, 10.10.20.1", lesson: 4, check: (state) => device(state, "stf1").gateway === "10.10.20.1" },
    {
      id: "reach",
      title: "Verify with pings: FIN-1 and STAFF-1 both reach FILE1 at 10.10.30.5",
      lesson: 5,
      check: (state) => GATEWAYS.every(([name, ip]) => sviOk(state, name, ip)) && !!sw(state).ipRouting && pingProof(state, "fin1", FILE1, true) && pingProof(state, "stf1", FILE1, true),
    },
    {
      id: "guests",
      title: "Keep the guests out: VLAN 40 has no gateway, and GUEST-1 cannot reach FILE1 (prove it with a ping)",
      lesson: 1,
      check: (state) => {
        const cfg = sw(state).ifaces.Vlan40 as BDevice["ifaces"][string] | undefined;
        return (!cfg || cfg.ip === "") && pingProof(state, "gst1", FILE1, false) && pingProof(state, "fin1", FILE1, true);
      },
    },
  ],
};
