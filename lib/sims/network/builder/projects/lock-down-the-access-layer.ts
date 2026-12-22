import { parseIp } from "../../addressing";
import { pingResult } from "../sim";
import type { StartDevice } from "../engine";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Lock Down the Access Layer. An unknown laptop and a rogue router turned up on the second-floor
 * access switch SW-HQ-3. The learner secures the ports, turns on DHCP snooping and Dynamic ARP
 * Inspection, parks the spare ports and sets storm control, then proves the staff still work.
 */

const SW = "sw";
const dev = (state: BuilderState, id: string): BDevice => state.devices.find((item) => item.id === id)!;
const sw = (state: BuilderState) => dev(state, SW);
const FA = (n: number) => `FastEthernet0/${n}`;
const GI = (n: number) => `GigabitEthernet0/${n}`;
const cfg = (state: BuilderState, port: string) => sw(state).ifaces[port];
const mac = (id: string) => MACS[id];

const MACS: Record<string, string> = {
  pc1: "0050.7966.6801",
  pc2: "0050.7966.6802",
  pc3: "0050.7966.6803",
  dock3: "0050.7966.6804",
  prn: "0050.7966.6850",
  rogue: "0050.7966.68ff",
  unknown: "0050.7966.6899",
  room: "0050.7966.6806",
};

const CLIENTS = ["pc1", "pc2", "pc3", "dock3"];
const GATEWAY = "10.20.0.1";
const SERVER_IP = "10.30.0.10";
const PRINTER_IP = "10.20.0.50";

const secured = (state: BuilderState, port: string) => cfg(state, port).psec;
const holds = (state: BuilderState, port: string, ids: string[]) => ids.every((id) => secured(state, port)?.macs.some((item) => item.mac === mac(id)));

const parkedOk = (state: BuilderState) =>
  sw(state).vlans["999"] === "UNUSED" &&
  [FA(7), FA(8), GI(2)].every((port) => {
    const nic = cfg(state, port);
    return nic.mode === "access" && nic.vlan === 999 && nic.shutdown && nic.nonegotiate === true;
  });

const pcPortsOk = (state: BuilderState) =>
  [
    [FA(1), "pc1"],
    [FA(2), "pc2"],
  ].every(([port, id]) => {
    const psec = secured(state, port);
    return !!psec && psec.max === 1 && psec.sticky && psec.violation !== "protect" && holds(state, port, [id]) && !cfg(state, port).psecErr;
  });

const deskOk = (state: BuilderState) => {
  const psec = secured(state, FA(3));
  return !!psec && psec.max === 2 && psec.sticky && psec.violation !== "protect" && holds(state, FA(3), ["pc3", "dock3"]) && !cfg(state, FA(3)).psecErr;
};

const roomOk = (state: BuilderState) => {
  const psec = secured(state, FA(6));
  return !!psec && psec.max === 1 && psec.violation === "shutdown" && psec.macs.length === 1 && psec.macs[0].mac === mac("room") && !psec.macs[0].sticky && cfg(state, FA(6)).psecErr === true;
};

const snoopingOk = (state: BuilderState) => {
  const sec = sw(state).sec;
  const trusted = [FA(1), FA(2), FA(3), FA(4), FA(5), FA(6), FA(7), FA(8), GI(2)].some((port) => cfg(state, port).dhcpTrust);
  return !!sec && sec.snooping && sec.snoopVlans.includes(20) && cfg(state, GI(1)).dhcpTrust === true && !trusted;
};

const leasesOk = (state: BuilderState) =>
  snoopingOk(state) &&
  CLIENTS.every((id) => {
    const host = dev(state, id);
    return host.lease?.server === "core" && host.lease.bound && host.gateway === GATEWAY;
  });

const daiOk = (state: BuilderState) => {
  const sec = sw(state).sec;
  if (!sec || !sec.daiVlans.includes(20) || cfg(state, GI(1)).arpTrust !== true) return false;
  if ([FA(1), FA(2), FA(3), FA(4), FA(5), FA(6), FA(7), FA(8), GI(2)].some((port) => cfg(state, port).arpTrust)) return false;
  const acl = sec.arpFilters["20"];
  return !!acl && (sec.arpAcls[acl] ?? []).some((entry) => entry.ip === PRINTER_IP && entry.mac === mac("prn"));
};

const stormOk = (state: BuilderState) =>
  [FA(1), FA(2), FA(3), FA(4)].every((port) => {
    const level = cfg(state, port).storm?.broadcast;
    return level !== undefined && level >= 2 && level <= 10;
  });

/** A ping the learner ran that still gives the same answer on the current configuration. */
const proves = (state: BuilderState, from: string, target: string, expect: boolean) => {
  const ran = state.tests.find((item) => item.from === from && item.to === target);
  return !!ran && ran.ok === expect && pingResult(state, from, parseIp(target)!).ok === expect;
};

const host = (id: string, name: string, x: number, y: number, ip: string, extra: Partial<StartDevice> = {}): StartDevice => ({
  id,
  kind: "pc",
  name,
  x,
  y,
  mac: MACS[id],
  gateway: GATEWAY,
  ifaces: { Ethernet0: { ip, mask: "255.255.255.0" } },
  ...extra,
});

const access = { mode: "access" as const, vlan: 20 };

export const lockDownTheAccessLayer: BuilderProject = {
  path: "network-engineering",
  module: "switch-security",
  slug: "lock-down-the-access-layer",
  ticket: {
    id: "NET-2101",
    title: "Lock Down the Access Layer",
    priority: "High",
    from: "Marcus Bell, Security Lead",
    request:
      "Last week someone found an unknown laptop in the second-floor meeting room, and a cheap home router a contractor left plugged in is handing out addresses to our staff. Harden SW-HQ-3 so only the devices we know can use its ports, only our real DHCP server can answer, and nobody can pretend to be the gateway. Keep the printer and every desk working.",
    requirements: [
      "Secure the staff desks, the shared desk and the meeting-room socket with port security, using the right maximum for each.",
      "Turn on DHCP snooping for VLAN 20, trust only the uplink, and have the staff machines get fresh leases from CORE-1.",
      "Turn on Dynamic ARP Inspection for VLAN 20 without breaking the printer, which has a fixed address.",
      "Park the spare ports, set storm control on the desk ports, and prove the staff still reach the server and the printer.",
    ],
  },
  facts: [
    "Everything on SW-HQ-3 is in VLAN 20 (STAFF, 10.20.0.0/24). CORE-1 is the router and the real DHCP server (10.20.0.1) and sits behind the uplink Gi0/1. The file server SRV-1 is 10.30.0.10, behind CORE-1.",
    "Fa0/1 PC-1 and Fa0/2 PC-2: one computer each. Fa0/3: a shared desk where a small desk switch carries PC-3 and a docking laptop, so two addresses. Fa0/4: the printer PRN-1, fixed address 10.20.0.50, MAC 0050.7966.6850.",
    "Fa0/5: a home router nobody approved (ROGUE-RTR). Fa0/6: the meeting-room socket, which may only ever carry the room PC, MAC 0050.7966.6806. Right now an unknown laptop is plugged into it.",
    "Spare ports: Fa0/7, Fa0/8 and Gi0/2. Park them in VLAN 999 (name it UNUSED), shut them down and turn off trunk negotiation.",
    "The staff PCs ask for addresses with DHCP. On a PC, ipconfig /renew asks for a new lease and ipconfig /all shows the MAC. Switches only build a snooping table from leases they see, so renew after you turn snooping on.",
    "Normal broadcast traffic on the desk ports peaks at about 1 percent. Set the broadcast storm-control level for Fa0/1 to Fa0/4 above that, around 5 percent.",
    "Commands are in lessons 1 to 5: switchport port-security, ... maximum, ... mac-address sticky, ... violation, ip dhcp snooping, ip dhcp snooping vlan, ip dhcp snooping trust, ip arp inspection vlan, ip arp inspection trust, arp access-list, ip arp inspection filter, storm-control broadcast level, show port-security, show ip dhcp snooping binding, show interfaces status err-disabled, show logging.",
  ],
  devices: [
    {
      id: SW,
      kind: "switch",
      name: "SW-HQ-3",
      x: 50,
      y: 46,
      mac: "00b0.d000.0303",
      vlans: { "20": "STAFF" },
      ifaces: Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [FA(n), access]).concat([[GI(1), access]])),
    },
    {
      id: "core",
      kind: "router",
      name: "CORE-1",
      x: 50,
      y: 10,
      ifaces: { [GI(0)]: { ip: GATEWAY, mask: "255.255.255.0", shutdown: false }, [GI(1)]: { ip: "10.30.0.1", mask: "255.255.255.0", shutdown: false } },
      dhcpServer: { gateway: GATEWAY, mask: "255.255.255.0", pool: ["10.20.0.101", "10.20.0.102", "10.20.0.103", "10.20.0.104"] },
    },
    { id: "srv1", kind: "server", name: "SRV-1", x: 84, y: 10, mac: "0050.7966.6810", gateway: "10.30.0.1", ifaces: { Ethernet0: { ip: SERVER_IP, mask: "255.255.255.0" } } },
    { id: "hub", kind: "switch", name: "DESK-HUB", x: 38, y: 68, unmanaged: true, vlans: { "20": "STAFF" }, ifaces: { [FA(1)]: access, [FA(2)]: access, [FA(3)]: access } },
    host("pc1", "PC-1", 6, 88, "10.20.0.11", { dhcpClient: true }),
    host("pc2", "PC-2", 20, 88, "10.20.0.12", { dhcpClient: true }),
    host("pc3", "PC-3", 32, 90, "10.20.0.13", { dhcpClient: true }),
    host("dock3", "DOCK-3", 44, 90, "10.20.0.14", { dhcpClient: true }),
    { ...host("prn", "PRN-1", 58, 88, PRINTER_IP), kind: "server" },
    {
      ...host("rogue", "ROGUE-RTR", 72, 88, "10.20.0.250"),
      kind: "server",
      gateway: "",
      dhcpServer: { gateway: "10.20.0.250", mask: "255.255.255.0", pool: ["10.20.0.201", "10.20.0.202", "10.20.0.203", "10.20.0.204"], rogue: true },
      spoofs: GATEWAY,
    },
    host("unknown", "UNKNOWN-LT", 88, 88, "10.20.0.99"),
  ],
  cables: [
    { type: "straight", a: [SW, GI(1)], b: ["core", GI(0)] },
    { type: "crossover", a: ["core", GI(1)], b: ["srv1", "Ethernet0"] },
    { type: "straight", a: [SW, FA(1)], b: ["pc1", "Ethernet0"] },
    { type: "straight", a: [SW, FA(2)], b: ["pc2", "Ethernet0"] },
    { type: "crossover", a: [SW, FA(3)], b: ["hub", FA(3)] },
    { type: "straight", a: ["hub", FA(1)], b: ["pc3", "Ethernet0"] },
    { type: "straight", a: ["hub", FA(2)], b: ["dock3", "Ethernet0"] },
    { type: "straight", a: [SW, FA(4)], b: ["prn", "Ethernet0"] },
    { type: "straight", a: [SW, FA(5)], b: ["rogue", "Ethernet0"] },
    { type: "straight", a: [SW, FA(6)], b: ["unknown", "Ethernet0"] },
  ],
  tasks: [
    { id: "pcs", title: "Secure Fa0/1 and Fa0/2 with port security: maximum 1, sticky, and a violation mode that does not stay silent (restrict or shutdown), with each PC's address learned", lesson: 1, check: pcPortsOk },
    { id: "desk", title: "Secure the shared desk Fa0/3 with a maximum of 2, sticky, so both PC-3 and DOCK-3 are learned and the port stays up", lesson: 1, check: deskOk },
    { id: "room", title: "Lock the meeting-room socket Fa0/6 to the room PC's MAC (0050.7966.6806), maximum 1, violation shutdown, so the unknown laptop takes the port err-disabled", lesson: 1, check: roomOk },
    { id: "snooping", title: "Turn on DHCP snooping for VLAN 20 and trust only the uplink Gi0/1", lesson: 2, check: snoopingOk },
    { id: "leases", title: "Make PC-1, PC-2, PC-3 and DOCK-3 renew their leases so each comes from CORE-1 and is in the snooping table", lesson: 2, check: leasesOk },
    { id: "dai", title: "Turn on Dynamic ARP Inspection for VLAN 20, trust the uplink only, and add the printer to an ARP ACL filtered on VLAN 20", lesson: 3, check: daiOk },
    { id: "storm", title: "Set a broadcast storm-control level of about 5 percent (between 2 and 10) on Fa0/1 to Fa0/4", lesson: 4, check: stormOk },
    { id: "park", title: "Park Fa0/7, Fa0/8 and Gi0/2: VLAN 999 named UNUSED, access mode, no trunk negotiation, shut down", lesson: 5, check: parkedOk },
    {
      id: "prove",
      title: "Verify from PC-1: it reaches the file server (10.30.0.10) and the printer (10.20.0.50)",
      lesson: 3,
      check: (state) => leasesOk(state) && daiOk(state) && proves(state, "pc1", SERVER_IP, true) && proves(state, "pc1", PRINTER_IP, true),
    },
  ],
  pathTarget: SERVER_IP,
};
