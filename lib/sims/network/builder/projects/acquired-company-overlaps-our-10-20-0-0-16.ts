import { parseIp } from "../../addressing";
import { pingResult } from "../sim";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Acquired Company Overlaps Our 10.20.0.0/16. HQ-R1 serves headquarters and an acquired office that both use 10.20.1.0/24. The
 * learner builds three VRFs on it (HQ, ACQ and MGMT), puts the interfaces in them in the right order, shows with `ping vrf` that one
 * address answers differently in two tables, leaks exactly one host (the shared DNS server) from ACQ into the global table with the
 * return route back, and shows that nothing else of headquarters or the shared network is reachable from ACQ.
 */

const R = "hqr1";
const GI0 = "GigabitEthernet0/0";
const GI1 = "GigabitEthernet0/1";
const GI2 = "GigabitEthernet0/2";
const GI3 = "Serial0/0/0";
const C24 = "255.255.255.0";
const P2P = "255.255.255.252";
const DNS = "192.0.2.53";
const CORE = "203.0.113.20";
const JUMP = "198.51.100.50";
const SAME = "10.20.1.10";

const dev = (state: BuilderState, id: string): BDevice => state.devices.find((device) => device.id === id)!;
const reaches = (state: BuilderState, from: string, ip: string, vrf?: string) => pingResult(state, from, parseIp(ip)!, vrf ? { vrf } : {}).ok;
const proved = (state: BuilderState, from: string, ip: string, ok = true) => state.tests.some((item) => item.from === from && item.to === ip && item.ok === ok);
const provedVrf = (state: BuilderState, vrf: string, ip: string) => proved(state, R, `vrf ${vrf} ${ip}`);
const inVrf = (state: BuilderState, port: string, vrf: string, ip: string) => {
  const cfg = dev(state, R).ifaces[port];
  return cfg.vrf === vrf && cfg.ip === ip && cfg.mask === C24 && !cfg.shutdown;
};
const acqRoutes = (state: BuilderState) => (dev(state, R).vrfRoutes ?? []).filter((route) => route.vrf === "ACQ");

const host = (id: string, kind: "pc" | "server", name: string, x: number, y: number, ip: string, gateway: string) => ({ id, kind, name, x, y, gateway, ifaces: { Ethernet0: { ip, mask: C24 } } });

export const acquiredCompanyOverlapsOur102000: BuilderProject = {
  path: "network-engineering",
  module: "vrfs-and-path-isolation",
  slug: "connect-an-acquired-company-with-overlapping-addresses",
  ticket: {
    id: "NET-31001",
    title: "Acquired Company Overlaps Our 10.20.0.0/16",
    priority: "High",
    from: "Marta Okafor, Operations Manager",
    request:
      "We bought a small company and its office network uses the same 10.20.0.0/16 range as headquarters: both offices have a PC at 10.20.1.10 and a gateway at 10.20.1.1. Both hang off HQ-R1, and today only headquarters works, in the global table. Until the acquired office is renumbered, its staff must reach our shared DNS server (192.0.2.53) and nothing else of ours: not headquarters, not the core servers. Headquarters must not be able to reach the shared network through this router either. Tomas also moved the router's management interface and now says he can SSH in, but cannot ping the jump host from the router. Build it with VRFs and show it works.",
    requirements: [
      "Create the VRFs HQ, ACQ and MGMT on HQ-R1.",
      "Put Gi0/1 in HQ and Gi0/2 in ACQ, both with 10.20.1.1/24 (the VRF first, then the address), and bring Gi0/2 up. Each PC pings its gateway.",
      "Move the management interface Gi0/0 (198.51.100.10/24) into MGMT, and show the jump host (198.51.100.50) answers when the ping uses the MGMT table.",
      "Show that the same address, 10.20.1.10, answers differently in each table: ping it with vrf HQ and with vrf ACQ.",
      "Leak exactly one host from ACQ into the global table (the DNS server, with the global keyword) and add the return route to the ACQ range in the global table, so ACQPC reaches DNS.",
      "Show the leak stops there: ACQPC cannot reach the core server (203.0.113.20) and HQPC cannot reach DNS or the core server.",
    ],
  },
  facts: [
    "HQ-R1: Gi0/0 management network 198.51.100.0/24 (router .10, JUMP .50), Gi0/1 headquarters LAN 10.20.1.0/24 with HQPC (10.20.1.10), Gi0/2 acquired office LAN 10.20.1.0/24 with ACQPC (10.20.1.10), Se0/0/0 10.255.0.1/30 to the shared-services router EDGE (10.255.0.2).",
    "EDGE (shared services, global table): DNS 192.0.2.53 on 192.0.2.0/24, core server 203.0.113.20 on 203.0.113.0/24. EDGE already has a route sending 10.20.1.0/24 back to HQ-R1. You cannot change EDGE.",
    "Commands from the lessons: vrf definition NAME, vrf forwarding NAME (under the interface, before ip address), show vrf, show ip vrf interfaces, show ip route vrf NAME [address], ip route vrf NAME <network> <mask> [<interface>] <next hop> global, ip route <network> <mask> <interface> <next hop>, ping vrf NAME <address> [source <address>].",
    "Applying a VRF to an interface removes its IP address. A ping without vrf uses the global table. A leak needs a route in the source table and a route back in the target table; overlapping prefixes cannot be leaked both ways, so only the acquired range goes into the global table.",
  ],
  devices: [
    {
      id: R,
      kind: "router",
      name: "HQ-R1",
      x: 40,
      y: 50,
      ifaces: {
        [GI0]: { ip: "198.51.100.10", mask: C24, shutdown: false },
        [GI1]: { ip: "10.20.1.1", mask: C24, shutdown: false },
        [GI3]: { ip: "10.255.0.1", mask: P2P, shutdown: false },
      },
    },
    { id: "edge", kind: "router", name: "EDGE", x: 68, y: 50, ifaces: { [GI3]: { ip: "10.255.0.2", mask: P2P, shutdown: false }, [GI0]: { ip: "192.0.2.1", mask: C24, shutdown: false }, [GI1]: { ip: "203.0.113.1", mask: C24, shutdown: false } }, routes: [{ network: "10.20.1.0", mask: C24, next: "10.255.0.1" }] },
    host("hqpc", "pc", "HQPC", 12, 82, SAME, "10.20.1.1"),
    host("acqpc", "pc", "ACQPC", 40, 88, SAME, "10.20.1.1"),
    host("jump", "server", "JUMP", 12, 18, JUMP, "198.51.100.10"),
    host("dns", "server", "DNS", 92, 22, DNS, "192.0.2.1"),
    host("core", "server", "CORE", 92, 78, CORE, "203.0.113.1"),
  ],
  cables: [
    { type: "crossover", a: [R, GI0], b: ["jump", "Ethernet0"] },
    { type: "crossover", a: [R, GI1], b: ["hqpc", "Ethernet0"] },
    { type: "crossover", a: [R, GI2], b: ["acqpc", "Ethernet0"] },
    { type: "serial", a: [R, GI3], b: ["edge", GI3] },
    { type: "crossover", a: ["edge", GI0], b: ["dns", "Ethernet0"] },
    { type: "crossover", a: ["edge", GI1], b: ["core", "Ethernet0"] },
  ],
  tasks: [
    {
      id: "vrfs",
      title: "Create the VRFs HQ, ACQ and MGMT on HQ-R1 (vrf definition NAME)",
      lesson: 1,
      check: (state) => ["HQ", "ACQ", "MGMT"].every((name) => dev(state, R).vrfs?.includes(name)),
    },
    {
      id: "hq",
      title: "Put Gi0/1 in VRF HQ with 10.20.1.1/24 (vrf forwarding first, then the address): HQPC pings its gateway 10.20.1.1",
      lesson: 1,
      check: (state) => inVrf(state, GI1, "HQ", "10.20.1.1") && proved(state, "hqpc", "10.20.1.1") && reaches(state, "hqpc", "10.20.1.1"),
    },
    {
      id: "acq",
      title: "Put Gi0/2 in VRF ACQ with the same address 10.20.1.1/24 and bring it up: ACQPC pings its gateway 10.20.1.1",
      lesson: 1,
      check: (state) => inVrf(state, GI2, "ACQ", "10.20.1.1") && proved(state, "acqpc", "10.20.1.1") && reaches(state, "acqpc", "10.20.1.1"),
    },
    {
      id: "mgmt",
      title: "Move the management interface Gi0/0 into VRF MGMT with 198.51.100.10/24, and show the jump host 198.51.100.50 answers a ping vrf MGMT from HQ-R1",
      lesson: 3,
      check: (state) => inVrf(state, GI0, "MGMT", "198.51.100.10") && provedVrf(state, "MGMT", JUMP) && reaches(state, R, JUMP, "MGMT"),
    },
    {
      id: "tables",
      title: "Show one address, two answers: from HQ-R1 ping 10.20.1.10 with vrf HQ (HQPC answers) and with vrf ACQ (ACQPC answers)",
      lesson: 5,
      check: (state) => provedVrf(state, "HQ", SAME) && provedVrf(state, "ACQ", SAME) && reaches(state, R, SAME, "HQ") && reaches(state, R, SAME, "ACQ"),
    },
    {
      id: "leak",
      title: "Leak only the DNS server: one host route in VRF ACQ to 192.0.2.53 with the global keyword, and the return route to 10.20.1.0/24 in the global table out of Gi0/2. ACQPC pings 192.0.2.53",
      lesson: 2,
      check: (state) => {
        const routes = acqRoutes(state);
        const out = routes.length === 1 && routes[0].network === DNS && routes[0].mask === "255.255.255.255" && routes[0].global === true;
        const back = dev(state, R).routes.some((route) => route.network === "10.20.1.0" && route.mask === C24 && route.port === GI2);
        return out && back && proved(state, "acqpc", DNS) && reaches(state, "acqpc", DNS);
      },
    },
    {
      id: "contained",
      title: "Show the leak stops at the DNS server: ACQPC cannot reach the core server 203.0.113.20, and HQPC cannot reach DNS 192.0.2.53 or the core server",
      lesson: 2,
      check: (state) =>
        inVrf(state, GI1, "HQ", "10.20.1.1") &&
        inVrf(state, GI2, "ACQ", "10.20.1.1") &&
        reaches(state, "acqpc", DNS) &&
        !reaches(state, "acqpc", CORE) &&
        !reaches(state, "hqpc", DNS) &&
        !reaches(state, "hqpc", CORE) &&
        proved(state, "acqpc", CORE, false) &&
        proved(state, "hqpc", DNS, false) &&
        proved(state, "hqpc", CORE, false),
    },
  ],
};
