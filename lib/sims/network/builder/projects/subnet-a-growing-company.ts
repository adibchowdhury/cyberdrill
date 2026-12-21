import { broadcastOf, networkOf, parseIp, prefixOf } from "../../addressing";
import { linkUp, pingResult } from "../sim";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Subnet a Growing Company. The cabling is in place; the learner designs the address plan for the
 * block 10.60.0.0/24 by addressing the router interfaces and hosts, then routes between the two routers.
 */

const BLOCK = parseIp("10.60.0.0")!;

type Segment = { id: string; label: string; prefix: number; /** Router interfaces on this segment. */ ends: { device: string; port: string }[]; host?: string };

export const SEGMENTS: Segment[] = [
  { id: "sales", label: "Sales", prefix: 25, ends: [{ device: "r1", port: "GigabitEthernet0/0" }], host: "salespc" },
  { id: "eng", label: "Engineering", prefix: 26, ends: [{ device: "r1", port: "GigabitEthernet0/1" }], host: "engpc" },
  { id: "servers", label: "Servers", prefix: 27, ends: [{ device: "r2", port: "GigabitEthernet0/1" }], host: "srv1" },
  { id: "devices", label: "Printers and badge readers", prefix: 28, ends: [{ device: "r2", port: "GigabitEthernet0/2" }], host: "prn1" },
  { id: "link", label: "Router link", prefix: 30, ends: [{ device: "r1", port: "GigabitEthernet0/2" }, { device: "r2", port: "GigabitEthernet0/0" }] },
];

const seg = (id: string) => SEGMENTS.find((item) => item.id === id)!;
const dev = (state: BuilderState, id: string): BDevice | undefined => state.devices.find((item) => item.id === id);

type Placed = { ip: number; prefix: number; net: number; bcast: number };

function placed(state: BuilderState, end: { device: string; port: string }): Placed | null {
  const cfg = dev(state, end.device)?.ifaces[end.port];
  if (!cfg) return null;
  const ip = parseIp(cfg.ip);
  const prefix = prefixOf(cfg.mask);
  if (ip === null || prefix === null) return null;
  return { ip, prefix, net: networkOf(ip, prefix), bcast: broadcastOf(ip, prefix) };
}

/** The network a segment ended up with, when every router interface on it agrees. */
function plan(state: BuilderState, id: string): Placed | null {
  const ends = seg(id).ends.map((end) => placed(state, end));
  if (ends.some((end) => end === null)) return null;
  const first = ends[0]!;
  return ends.every((end) => end!.net === first.net && end!.prefix === first.prefix) ? first : null;
}

const usable = (ip: number, p: Placed) => ip > p.net && ip < p.bcast;

const overlaps = (a: Placed, b: Placed) => a.net <= b.bcast && b.net <= a.bcast;

function allPlanned(state: BuilderState): Placed[] | null {
  const list = SEGMENTS.map((item) => plan(state, item.id));
  return list.every((item) => item !== null) ? (list as Placed[]) : null;
}

function sized(state: BuilderState) {
  return SEGMENTS.every((item) => {
    const p = plan(state, item.id);
    return p !== null && p.prefix === item.prefix;
  });
}

function placedWell(state: BuilderState) {
  const list = allPlanned(state);
  if (!list) return false;
  if (!list.every((p) => p.prefix >= 24 && networkOf(p.net, 24) === BLOCK)) return false;
  for (let i = 0; i < list.length; i += 1) for (let j = i + 1; j < list.length; j += 1) if (overlaps(list[i], list[j])) return false;
  // Router addresses must be usable host addresses, and the two ends of the link must differ.
  for (const item of SEGMENTS) {
    const p = plan(state, item.id)!;
    const ips = item.ends.map((end) => placed(state, end)!.ip);
    if (!ips.every((ip) => usable(ip, p)) || new Set(ips).size !== ips.length) return false;
  }
  return true;
}

function interfacesUp(state: BuilderState) {
  return SEGMENTS.every((item) => item.ends.every((end) => !dev(state, end.device)!.ifaces[end.port].shutdown && linkUp(state, end)));
}

function hostRight(state: BuilderState, id: string) {
  const item = SEGMENTS.find((entry) => entry.host === id);
  const host = dev(state, id);
  const p = item ? plan(state, item.id) : null;
  if (!item || !host || !p) return false;
  const nic = host.ifaces.Ethernet0;
  const ip = parseIp(nic.ip);
  const gateway = parseIp(host.gateway);
  const routerIp = placed(state, item.ends[0])!.ip;
  return ip !== null && prefixOf(nic.mask) === p.prefix && networkOf(ip, p.prefix) === p.net && usable(ip, p) && ip !== routerIp && gateway === routerIp;
}

const prefixOfRoute = (mask: string) => prefixOf(mask) ?? (mask === "0.0.0.0" ? 0 : null);
const covers = (route: { network: string; mask: string }, p: Placed) => {
  const net = parseIp(route.network);
  const prefix = prefixOfRoute(route.mask);
  return net !== null && prefix !== null && prefix <= p.prefix && networkOf(p.net, prefix) === networkOf(net, prefix);
};

function routesRight(state: BuilderState) {
  const planList = allPlanned(state);
  const r1 = dev(state, "r1")!;
  const r2 = dev(state, "r2")!;
  if (!planList) return false;
  const servers = plan(state, "servers")!;
  const devices = plan(state, "devices")!;
  const sales = plan(state, "sales")!;
  const eng = plan(state, "eng")!;
  const r1Link = placed(state, seg("link").ends[0])!.ip;
  const r2Link = placed(state, seg("link").ends[1])!.ip;
  const summary = r1.routes.some(
    (route) => parseIp(route.next) === r2Link && (prefixOfRoute(route.mask) ?? 0) > 0 && covers(route, servers) && covers(route, devices) && !covers(route, sales) && !covers(route, eng),
  );
  const back = r2.routes.some((route) => parseIp(route.next) === r1Link && covers(route, sales) && covers(route, eng));
  return summary && back;
}

function proved(state: BuilderState, fromId: string, toId: string) {
  const to = dev(state, toId)?.ifaces.Ethernet0.ip ?? "";
  const dst = parseIp(to);
  if (dst === null) return false;
  return state.tests.some((item) => item.from === fromId && item.to === to && item.ok) && pingResult(state, fromId, dst).ok;
}

export const subnetAGrowingCompany: BuilderProject = {
  path: "network-engineering",
  module: "subnetting",
  slug: "subnet-a-growing-company",
  ticket: {
    id: "NET-1006",
    title: "Subnet a Growing Company",
    priority: "Normal",
    from: "Marta Okafor, Operations Manager",
    request:
      "We are adding departments and the single flat network is full. Planning has given us one block, 10.60.0.0/24, for the new office. The cabling and the two routers are in, but nothing is addressed. Please give each department a subnet that still fits it next year, place them in the block without overlaps, and make sure Sales and Engineering can reach the servers and the printers.",
    requirements: [
      "Size one subnet for each segment from its growth figure, and use the block 10.60.0.0/24 only.",
      "Address the router interfaces, bring them up, and give each host an address, mask and gateway from its own subnet.",
      "Connect R1 and R2 with static routes, using one summary route on R1 for the two server-side subnets.",
      "Prove the plan with pings between the departments and the servers.",
    ],
  },
  facts: [
    "Block to use: 10.60.0.0/24. Use only private addresses from it.",
    "Sales: 90 hosts today, up to 110. Engineering: 45 today, up to 55. Servers: 25 today, up to 28. Printers and badge readers: 10 today, up to 12. Router link between R1 and R2: 2 addresses, no growth.",
    "Cabling: R1 Gi0/0 serves Sales and Gi0/1 serves Engineering (each through a switch). R1 Gi0/2 connects to R2 Gi0/0. R2 Gi0/1 serves the server SRV1 and R2 Gi0/2 serves the printer PRN1.",
    "Plan the largest subnet first and start each subnet on a multiple of its own block size. Keep the two server-side subnets next to each other so one summary route can cover them without covering Sales or Engineering.",
    "Routers start with every interface shut down. A host's gateway is the address of its router interface.",
  ],
  devices: [
    { id: "r1", kind: "router", name: "R1", x: 30, y: 20 },
    { id: "r2", kind: "router", name: "R2", x: 72, y: 20 },
    { id: "swsales", kind: "switch", name: "SW-SALES", x: 12, y: 54 },
    { id: "sweng", kind: "switch", name: "SW-ENG", x: 42, y: 54 },
    { id: "salespc", kind: "pc", name: "SALES-PC", x: 12, y: 86 },
    { id: "engpc", kind: "pc", name: "ENG-PC", x: 42, y: 86 },
    { id: "srv1", kind: "server", name: "SRV1", x: 66, y: 86 },
    { id: "prn1", kind: "server", name: "PRN1", x: 88, y: 86 },
  ],
  cables: [
    { type: "straight", a: ["r1", "GigabitEthernet0/0"], b: ["swsales", "FastEthernet0/1"] },
    { type: "straight", a: ["swsales", "FastEthernet0/2"], b: ["salespc", "Ethernet0"] },
    { type: "straight", a: ["r1", "GigabitEthernet0/1"], b: ["sweng", "FastEthernet0/1"] },
    { type: "straight", a: ["sweng", "FastEthernet0/2"], b: ["engpc", "Ethernet0"] },
    { type: "crossover", a: ["r1", "GigabitEthernet0/2"], b: ["r2", "GigabitEthernet0/0"] },
    { type: "crossover", a: ["r2", "GigabitEthernet0/1"], b: ["srv1", "Ethernet0"] },
    { type: "crossover", a: ["r2", "GigabitEthernet0/2"], b: ["prn1", "Ethernet0"] },
  ],
  tasks: [
    { id: "sizes", title: "Size each subnet from its growth figure: Sales /25, Engineering /26, Servers /27, Printers /28, router link /30", lesson: 2, check: sized },
    { id: "place", title: "Place the five subnets inside 10.60.0.0/24 with no overlaps, each router interface on a usable address", lesson: 4, check: placedWell },
    { id: "up", title: "Bring up all five router interfaces so every link is up", lesson: 1, check: interfacesUp },
    {
      id: "hosts",
      title: "Give SALES-PC, ENG-PC, SRV1 and PRN1 a usable address, the right mask and their router as gateway",
      lesson: 3,
      check: (state) => SEGMENTS.every((item) => !item.host || hostRight(state, item.host)),
    },
    { id: "routes", title: "Add one summary route on R1 for the two server-side subnets, and a route on R2 back to Sales and Engineering", lesson: 5, check: routesRight },
    {
      id: "prove",
      title: "Ping SRV1 from SALES-PC and PRN1 from ENG-PC",
      lesson: 6,
      check: (state) => proved(state, "salespc", "srv1") && proved(state, "engpc", "prn1"),
    },
  ],
};
