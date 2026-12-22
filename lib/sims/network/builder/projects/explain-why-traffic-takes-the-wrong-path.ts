import { parseIp } from "../../addressing";
import { bestRoute, pingResult } from "../sim";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Explain Why Traffic Takes the Wrong Path. Headquarters traffic for one Northgate workstation goes to an
 * old test router, and after that is fixed the rest of Northgate still takes the VPN backup instead of the
 * WAN. The learner reads the routing table with `show ip route <address>`, finds the more specific static
 * route that wins on prefix length and the backup static route that wins on distance, fixes both, and proves
 * the traffic follows the WAN while the backup stays ready as a floating static route.
 */

const dev = (state: BuilderState, id: string): BDevice => state.devices.find((item) => item.id === id)!;
const RHQ = "rhq";
const WAN = "10.1.1.2";
const VPN = "10.1.1.4";
const TEST = "10.1.1.9";
const WORKSTATION = "10.20.5.9";
const OTHER = "10.20.9.9";
const DNS = "198.51.100.53";

const typed = (state: BuilderState, id: string, pattern: RegExp) => (state.history[id] ?? []).some((line) => pattern.test(line.trim().replace(/\s+/g, " ")));
const nextHop = (state: BuilderState, address: string) => {
  const hit = bestRoute(state, dev(state, RHQ), parseIp(address)!);
  return hit ? hit.route.next : null;
};
const sourceOf = (state: BuilderState, address: string) => {
  const hit = bestRoute(state, dev(state, RHQ), parseIp(address)!);
  return hit ? (hit.route.source ?? "static") : null;
};
const proves = (state: BuilderState, target: string) => {
  const ran = state.tests.find((item) => item.from === "hqpc" && item.to === target);
  return !!ran && ran.ok && pingResult(state, "hqpc", parseIp(target)!).ok;
};
const viaWan = (state: BuilderState, target: string) => {
  const result = pingResult(state, "hqpc", parseIp(target)!);
  const names = result.forward.kind === "reply" ? result.forward.hops.map((hop) => hop.name) : [];
  return names.includes("R-WAN") && !names.includes("R-VPN") && !names.includes("R-TEST");
};

const defaultKept = (state: BuilderState) => dev(state, RHQ).routes.some((route) => route.network === "0.0.0.0" && route.mask === "0.0.0.0" && route.next === "203.0.113.1" && (route.ad ?? 1) === 1);

const FAST = { shutdown: false };
const host = (id: string, kind: "pc" | "server", name: string, x: number, y: number, ip: string, mask: string, gateway: string) => ({ id, kind, name, x, y, ifaces: { Ethernet0: { ip, mask } }, gateway });

export const explainWhyTrafficTakesTheWrongPath: BuilderProject = {
  path: "network-engineering",
  module: "routing-fundamentals",
  slug: "explain-why-traffic-takes-the-wrong-path",
  ticket: {
    id: "NET-2201",
    title: "Explain Why Traffic Takes the Wrong Path",
    priority: "Normal",
    from: "Tomas Reyes, IT Manager",
    request:
      "Traffic from headquarters to one workstation at the Northgate branch (10.20.5.9) is going to an old test link, while the rest of Northgate should go over the WAN. Find out which routes are winning and why, fix them without breaking the backup, and show me the traffic taking the right path.",
    requirements: [
      "On R-HQ, ask the routing table which route it uses for 10.20.5.9 and for 10.20.9.9, and read why.",
      "Fix the traffic for the Northgate workstation.",
      "Fix the rest of Northgate too, and keep the VPN backup route as a floating static route that only takes over when the WAN route is gone.",
      "Prove HQ-PC reaches both Northgate hosts through R-WAN, and still reaches the internet through the default route.",
    ],
  },
  facts: [
    "R-HQ (10.1.1.1) is headquarters' router. The headquarters switch carries R-WAN (10.1.1.2, learns Northgate with OSPF), R-VPN (10.1.1.4, the VPN backup) and R-TEST (10.1.1.9, a router a contractor left behind in the spring).",
    "Northgate is 10.20.0.0/16. The workstation is NG-PC-A (10.20.5.9) and the other host is NG-PC-B (10.20.9.9). R-WAN and R-VPN both reach the Northgate LAN.",
    "R-HQ's internet link goes to R-ISP (203.0.113.1). The ISP's DNS server is 198.51.100.53.",
    "OSPF routes have administrative distance 110. Last week someone added a backup static route for Northgate on R-HQ.",
    "Useful commands on R-HQ: show ip route, show ip route <address>, show running-config, ip route <network> <mask> <next hop> [distance], no ip route. On HQ-PC: ping and tracert.",
  ],
  devices: [
    {
      id: RHQ,
      kind: "router",
      name: "R-HQ",
      x: 50,
      y: 38,
      ifaces: { "GigabitEthernet0/0": { ip: "10.1.1.1", mask: "255.255.255.0", ...FAST }, "GigabitEthernet0/1": { ip: "203.0.113.2", mask: "255.255.255.252", ...FAST } },
      routes: [
        { network: "0.0.0.0", mask: "0.0.0.0", next: "203.0.113.1" },
        // A contractor's leftover: a more specific route to one workstation, through the test router.
        { network: "10.20.5.0", mask: "255.255.255.0", next: TEST },
        // The Northgate summary learned from R-WAN with OSPF (metric 30, distance 110).
        { network: "10.20.0.0", mask: "255.255.0.0", next: WAN, source: "ospf", metric: 30 },
        // The backup route, added without a distance, so it is trusted more than OSPF.
        { network: "10.20.0.0", mask: "255.255.0.0", next: VPN },
      ],
    },
    { id: "hqsw", kind: "switch", name: "HQ-SW", x: 50, y: 62 },
    host("hqpc", "pc", "HQ-PC", 24, 86, "10.1.1.50", "255.255.255.0", "10.1.1.1"),
    {
      id: "rwan",
      kind: "router",
      name: "R-WAN",
      x: 36,
      y: 14,
      ifaces: { "GigabitEthernet0/0": { ip: WAN, mask: "255.255.255.0", ...FAST }, "GigabitEthernet0/1": { ip: "10.20.0.1", mask: "255.255.0.0", ...FAST } },
    },
    {
      id: "rvpn",
      kind: "router",
      name: "R-VPN",
      x: 64,
      y: 14,
      ifaces: { "GigabitEthernet0/0": { ip: VPN, mask: "255.255.255.0", ...FAST }, "GigabitEthernet0/1": { ip: "10.20.0.2", mask: "255.255.0.0", ...FAST } },
    },
    { id: "rtest", kind: "router", name: "R-TEST", x: 80, y: 62, ifaces: { "GigabitEthernet0/0": { ip: TEST, mask: "255.255.255.0", ...FAST } } },
    { id: "ngsw", kind: "switch", name: "NG-SW", x: 50, y: 4 },
    host("nga", "pc", "NG-PC-A", 30, 4, WORKSTATION, "255.255.0.0", "10.20.0.1"),
    host("ngb", "pc", "NG-PC-B", 70, 4, OTHER, "255.255.0.0", "10.20.0.1"),
    {
      id: "risp",
      kind: "router",
      name: "R-ISP",
      x: 90,
      y: 38,
      ifaces: { "GigabitEthernet0/0": { ip: "203.0.113.1", mask: "255.255.255.252", ...FAST }, "GigabitEthernet0/1": { ip: "198.51.100.1", mask: "255.255.255.0", ...FAST } },
      routes: [{ network: "10.0.0.0", mask: "255.0.0.0", next: "203.0.113.2" }],
    },
    host("dns", "server", "ISP-DNS", 92, 70, DNS, "255.255.255.0", "198.51.100.1"),
  ],
  cables: [
    { type: "straight", a: [RHQ, "GigabitEthernet0/0"], b: ["hqsw", "FastEthernet0/1"] },
    { type: "straight", a: ["hqpc", "Ethernet0"], b: ["hqsw", "FastEthernet0/2"] },
    { type: "straight", a: ["rwan", "GigabitEthernet0/0"], b: ["hqsw", "FastEthernet0/3"] },
    { type: "straight", a: ["rvpn", "GigabitEthernet0/0"], b: ["hqsw", "FastEthernet0/4"] },
    { type: "straight", a: ["rtest", "GigabitEthernet0/0"], b: ["hqsw", "FastEthernet0/5"] },
    { type: "straight", a: ["rwan", "GigabitEthernet0/1"], b: ["ngsw", "FastEthernet0/1"] },
    { type: "straight", a: ["rvpn", "GigabitEthernet0/1"], b: ["ngsw", "FastEthernet0/2"] },
    { type: "straight", a: ["nga", "Ethernet0"], b: ["ngsw", "FastEthernet0/3"] },
    { type: "straight", a: ["ngb", "Ethernet0"], b: ["ngsw", "FastEthernet0/4"] },
    { type: "crossover", a: [RHQ, "GigabitEthernet0/1"], b: ["risp", "GigabitEthernet0/0"] },
    { type: "crossover", a: ["risp", "GigabitEthernet0/1"], b: ["dns", "Ethernet0"] },
  ],
  tasks: [
    {
      id: "read",
      title: "On R-HQ run show ip route for 10.20.5.9 and for 10.20.9.9, and read which route each one uses",
      lesson: 3,
      check: (state) => typed(state, RHQ, /^(show|sh) ip route 10\.20\.5\.9$/i) && typed(state, RHQ, /^(show|sh) ip route 10\.20\.9\.9$/i),
    },
    {
      id: "stale",
      title: "Remove the leftover /24 static route that sends 10.20.5.9 to the test router",
      lesson: 3,
      check: (state) => !dev(state, RHQ).routes.some((route) => route.network === "10.20.5.0" && route.source !== "ospf"),
    },
    {
      id: "backup",
      title: "Keep the VPN route as a floating static route for 10.20.0.0/16: distance above OSPF's 110, so R-HQ prefers the WAN",
      lesson: 4,
      check: (state) => {
        const backups = dev(state, RHQ).routes.filter((route) => route.source !== "ospf" && route.network === "10.20.0.0" && route.mask === "255.255.0.0" && route.next === VPN);
        return backups.length === 1 && (backups[0].ad ?? 1) > 110 && (backups[0].ad ?? 1) <= 254 && sourceOf(state, OTHER) === "ospf" && nextHop(state, OTHER) === WAN && nextHop(state, WORKSTATION) === WAN;
      },
    },
    {
      id: "proof",
      title: "Prove it: HQ-PC pings 10.20.5.9 and 10.20.9.9 through R-WAN, and pings the ISP's DNS server through the default route",
      lesson: 2,
      check: (state) => defaultKept(state) && proves(state, WORKSTATION) && proves(state, OTHER) && proves(state, DNS) && viaWan(state, WORKSTATION) && viaWan(state, OTHER),
    },
  ],
  pathTarget: WORKSTATION,
};
