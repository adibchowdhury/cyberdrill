import { parseIp } from "../../addressing";
import { dynamicRoutes, neighboursOf, ospfParts } from "../dynroute";
import { areaConfig, authOf } from "../ospfarea";
import { pingResult } from "../sim";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Scale OSPF for a Larger Company. Northwind Logistics runs everything in area 0 and one flapping warehouse link makes every
 * router recalculate. The learner moves the warehouse routers into area 1 and the branch routers into area 2, makes the
 * branch area totally stubby and the warehouse area an NSSA (the warehouse router that redistributes the partner extranet
 * is a boundary router), summarizes the warehouse block on its border router, and replaces the clear-text password on the
 * backbone links with MD5, checking every neighbour and every path on the way.
 */

const CORE = "core";
const ABRW = "abrw";
const ABRB = "abrb";
const WH1 = "wh1";
const WH2 = "wh2";
const BR = "br12";
const PARTNER = "partner";
const GI0 = "GigabitEthernet0/0";
const GI1 = "GigabitEthernet0/1";
const GI2 = "GigabitEthernet0/2";
const P2P = "255.255.255.252";
const LAN = "255.255.255.0";
const PARTNER_IP = "172.16.255.2";
const dev = (state: BuilderState, id: string): BDevice => state.devices.find((device) => device.id === id)!;
const reaches = (state: BuilderState, from: string, ip: string) => pingResult(state, from, parseIp(ip)!).ok;
const proved = (state: BuilderState, from: string, ip: string) => state.tests.some((item) => item.from === from && item.to === ip && item.ok);
const full = (state: BuilderState, a: string, b: string) => neighboursOf(state, dev(state, a), "ospf").some((edge) => edge.to === b);
const allFull = (state: BuilderState) => [[CORE, ABRW], [CORE, ABRB], [ABRW, WH1], [WH1, WH2], [ABRB, BR]].every(([a, b]) => full(state, a, b));
const areaOfPort = (state: BuilderState, id: string, port: string) => ospfParts(dev(state, id)).find((part) => part.port === port)?.area;
const PCS = [
  { id: "dcpc", ip: "10.0.2.10" },
  { id: "whpc", ip: "10.1.1.10" },
  { id: "brpc", ip: "10.2.1.10" },
];
const allReach = (state: BuilderState) => PCS.every((a) => PCS.every((b) => a.id === b.id || reaches(state, a.id, b.ip))) && PCS.every((a) => reaches(state, a.id, PARTNER_IP));
const routesOf = (state: BuilderState, id: string) => dynamicRoutes(state, id).filter((route) => route.protocol === "O");
const hasRoute = (state: BuilderState, id: string, network: string, prefix: number) => routesOf(state, id).some((route) => route.network === parseIp(network) && route.prefix === prefix);

const net = (network: string, wildcard: string, area = "0") => ({ network, wildcard, area });
const host = (id: string, name: string, x: number, y: number, ip: string, gateway: string) => ({ id, kind: "pc" as const, name, x, y, gateway, ifaces: { Ethernet0: { ip, mask: LAN } } });

const router = (
  id: string,
  name: string,
  x: number,
  y: number,
  ifaces: Record<string, { ip: string; mask: string; ospfAuth?: "simple"; ospfPassword?: string }>,
  networks: { network: string; wildcard: string; area: string }[],
  extra: { routes?: { network: string; mask: string; next: string }[]; redistribute?: boolean } = {},
) => ({
  id,
  kind: "router" as const,
  name,
  x,
  y,
  routes: extra.routes ?? [],
  dyn: networks.length ? { ospf: { pid: 1, networks, passive: [] as string[], ...(extra.redistribute ? { redistribute: [{ source: "static" as const, id: 0, subnets: true }] } : {}) } } : undefined,
  ifaces: Object.fromEntries(Object.entries(ifaces).map(([port, cfg]) => [port, { ...cfg, shutdown: false }])),
});

const backbone = (ip: string) => ({ ip, mask: P2P, ospfAuth: "simple" as const, ospfPassword: "northwind" });
const stubbed = (state: BuilderState, id: string, area: string, type: "stub" | "nssa") => areaConfig(dev(state, id), area)?.type === type;

export const scaleOspfForALargerCompany: BuilderProject = {
  path: "network-engineering",
  module: "advanced-ospf",
  slug: "scale-ospf-for-a-larger-company",
  ticket: {
    id: "NET-26001",
    title: "Scale OSPF for a Larger Company",
    priority: "High",
    from: "Priya Nair, head of infrastructure",
    request:
      "Northwind Logistics has grown, and everything is still in OSPF area 0. Every time a warehouse link flaps, every router recalculates and the core slows down, and the branches carry routing tables full of warehouse subnets and partner routes they never need. This lab is a slice of the real network: the core router, one border router for the warehouses and one for the branches, two warehouse routers (WH-R2 also carries the partner extranet) and a branch router. Redesign it into areas, pick the right kind of area for each, summarize the warehouse block, and replace the clear-text password on the backbone. Nothing may stop working on the way: every site must still reach every other site and the partner.",
    requirements: [
      "Move the warehouse links into area 1 and the branch links into area 2, leaving only the core links in area 0. Every neighbour must come back to FULL.",
      "Make the branch area totally stubby: BR-12 should hold only its own routes and a default route.",
      "Make the warehouse area an NSSA that sends its routers a default route, and keep the partner extranet (172.16.0.0/16, redistributed by WH-R2) reachable from every site.",
      "Summarize the warehouse block on its border router so the core sees one route for 10.1.0.0/22 instead of each warehouse network.",
      "Replace the simple password on the area 0 links with MD5 authentication, with the same key ID and key on both ends of each link.",
      "Prove with pings that every site reaches every other site and the partner.",
    ],
  },
  facts: [
    "Core: CORE-R1 Gi0/0 10.0.0.1/30 to ABR-W Gi0/0 10.0.0.2; Gi0/1 10.0.1.1/30 to ABR-B Gi0/0 10.0.1.2; Gi0/2 10.0.2.1/24 is the data center LAN (DC-PC 10.0.2.10).",
    "Warehouses: ABR-W Gi0/1 10.1.0.1/30 to WH-R1 Gi0/0 10.1.0.2; WH-R1 Gi0/1 10.1.1.1/24 (WH-PC 10.1.1.10) and Gi0/2 10.1.2.1/30 to WH-R2 Gi0/0 10.1.2.2; WH-R2 Gi0/1 10.1.3.1/24 (WH-PC2 10.1.3.10). Every warehouse network is inside 10.1.0.0/22.",
    "Partner extranet: WH-R2 Gi0/2 172.16.255.1/30 to PARTNER 172.16.255.2. WH-R2 has a static route to 172.16.0.0/16 and redistributes static routes into OSPF, so it is a boundary router (ASBR).",
    "Branches: ABR-B Gi0/1 10.2.0.1/30 to BR-12 Gi0/0 10.2.0.2; BR-12 Gi0/1 10.2.1.1/24 (BR-PC 10.2.1.10). BR-12 has one way out and redistributes nothing.",
    "Today every network statement is in area 0, and the four area 0 links use the simple password northwind (ip ospf authentication, ip ospf authentication-key), which shows in clear text in a packet capture.",
    "Commands from the lessons: show ip ospf, show ip ospf neighbor, show ip ospf database, show ip ospf interface, show ip route, show ip route ospf, show ip protocols, show running-config, network <address> <wildcard> area <n>, area <n> stub [no-summary], area <n> nssa [default-information-originate] [no-summary], area <n> range <network> <mask>, area <n> authentication message-digest, ip ospf authentication message-digest, ip ospf message-digest-key <id> md5 <key>, ping and traceroute.",
    "Every router in a stub area or NSSA must be configured for it, or the neighbours will not form. no-summary goes on the border router only. A stub area cannot contain a boundary router. Both ends of an authenticated link need the same type, key ID and key.",
  ],
  devices: [
    host("dcpc", "DC-PC", 50, 4, "10.0.2.10", "10.0.2.1"),
    router(CORE, "CORE-R1", 50, 22, { [GI0]: backbone("10.0.0.1"), [GI1]: backbone("10.0.1.1"), [GI2]: { ip: "10.0.2.1", mask: LAN } }, [net("10.0.0.0", "0.0.0.3"), net("10.0.1.0", "0.0.0.3"), net("10.0.2.0", "0.0.0.255")]),
    router(ABRW, "ABR-W", 22, 40, { [GI0]: backbone("10.0.0.2"), [GI1]: { ip: "10.1.0.1", mask: P2P } }, [net("10.0.0.0", "0.0.0.3"), net("10.1.0.0", "0.0.0.3")]),
    router(ABRB, "ABR-B", 78, 40, { [GI0]: backbone("10.0.1.2"), [GI1]: { ip: "10.2.0.1", mask: P2P } }, [net("10.0.1.0", "0.0.0.3"), net("10.2.0.0", "0.0.0.3")]),
    router(WH1, "WH-R1", 22, 58, { [GI0]: { ip: "10.1.0.2", mask: P2P }, [GI1]: { ip: "10.1.1.1", mask: LAN }, [GI2]: { ip: "10.1.2.1", mask: P2P } }, [net("10.1.0.0", "0.0.0.3"), net("10.1.1.0", "0.0.0.255"), net("10.1.2.0", "0.0.0.3")]),
    router(WH2, "WH-R2", 22, 78, { [GI0]: { ip: "10.1.2.2", mask: P2P }, [GI1]: { ip: "10.1.3.1", mask: LAN }, [GI2]: { ip: "172.16.255.1", mask: P2P } }, [net("10.1.2.0", "0.0.0.3"), net("10.1.3.0", "0.0.0.255")], {
      routes: [{ network: "172.16.0.0", mask: "255.255.0.0", next: PARTNER_IP }],
      redistribute: true,
    }),
    router(PARTNER, "PARTNER", 6, 92, { [GI0]: { ip: PARTNER_IP, mask: P2P } }, [], { routes: [{ network: "0.0.0.0", mask: "0.0.0.0", next: "172.16.255.1" }] }),
    router(BR, "BR-12", 78, 58, { [GI0]: { ip: "10.2.0.2", mask: P2P }, [GI1]: { ip: "10.2.1.1", mask: LAN } }, [net("10.2.0.0", "0.0.0.3"), net("10.2.1.0", "0.0.0.255")]),
    host("whpc", "WH-PC", 6, 62, "10.1.1.10", "10.1.1.1"),
    host("whpc2", "WH-PC2", 40, 90, "10.1.3.10", "10.1.3.1"),
    host("brpc", "BR-PC", 94, 62, "10.2.1.10", "10.2.1.1"),
  ],
  cables: [
    { type: "fibre", a: [CORE, GI0], b: [ABRW, GI0] },
    { type: "fibre", a: [CORE, GI1], b: [ABRB, GI0] },
    { type: "fibre", a: [ABRW, GI1], b: [WH1, GI0] },
    { type: "fibre", a: [WH1, GI2], b: [WH2, GI0] },
    { type: "fibre", a: [WH2, GI2], b: [PARTNER, GI0] },
    { type: "fibre", a: [ABRB, GI1], b: [BR, GI0] },
    { type: "crossover", a: [CORE, GI2], b: ["dcpc", "Ethernet0"] },
    { type: "crossover", a: [WH1, GI1], b: ["whpc", "Ethernet0"] },
    { type: "crossover", a: [BR, GI1], b: ["brpc", "Ethernet0"] },
    { type: "crossover", a: [WH2, GI1], b: ["whpc2", "Ethernet0"] },
  ],
  tasks: [
    {
      id: "areas",
      title: "Redesign into areas: the ABR-W to WH-R1 link, WH-R1 and WH-R2 in area 1; the ABR-B to BR-12 link and BR-12 in area 2; the two core links in area 0 (every router still advertises every network, and every neighbour is FULL)",
      lesson: 1,
      check: (state) =>
        areaOfPort(state, ABRW, GI0) === "0" &&
        areaOfPort(state, ABRW, GI1) === "1" &&
        areaOfPort(state, ABRB, GI0) === "0" &&
        areaOfPort(state, ABRB, GI1) === "2" &&
        [GI0, GI1, GI2].every((port) => areaOfPort(state, WH1, port) === "1") &&
        areaOfPort(state, WH2, GI0) === "1" &&
        areaOfPort(state, WH2, GI1) === "1" &&
        [GI0, GI1].every((port) => areaOfPort(state, BR, port) === "2") &&
        [GI0, GI1, GI2].every((port) => areaOfPort(state, CORE, port) === "0") &&
        allFull(state) &&
        PCS.every((a) => PCS.every((b) => a.id === b.id || reaches(state, a.id, b.ip))),
    },
    {
      id: "branch",
      title: "Make area 2 totally stubby: area 2 stub no-summary on ABR-B and area 2 stub on BR-12, so BR-12 keeps its own routes and one default route (neighbour FULL, BR-PC still reaches every site and the partner)",
      lesson: 3,
      check: (state) => {
        if (areaOfPort(state, BR, GI0) !== "2" || !stubbed(state, ABRB, "2", "stub") || !areaConfig(dev(state, ABRB), "2")?.noSummary || !stubbed(state, BR, "2", "stub") || !full(state, ABRB, BR)) return false;
        const table = routesOf(state, BR);
        const onlyDefault = table.every((route) => route.def && route.prefix === 0);
        return table.length === 1 && onlyDefault && reaches(state, "brpc", "10.0.2.10") && reaches(state, "brpc", "10.1.1.10") && reaches(state, "brpc", PARTNER_IP);
      },
    },
    {
      id: "warehouse",
      title: "Make area 1 an NSSA on ABR-W, WH-R1 and WH-R2, with the border router sending the area a default route (area 1 nssa default-information-originate), so the partner extranet is still reachable from every site",
      lesson: 3,
      check: (state) => {
        if (![ABRW, WH1, WH2].every((id) => stubbed(state, id, "1", "nssa")) || !areaConfig(dev(state, ABRW), "1")?.defaultOriginate || !full(state, ABRW, WH1) || !full(state, WH1, WH2)) return false;
        const external = routesOf(state, CORE).some((route) => route.external && route.prefix === 16 && route.network === parseIp("172.16.0.0"));
        const hasDefault = routesOf(state, WH1).some((route) => route.def && route.nssa);
        return external && hasDefault && reaches(state, "dcpc", PARTNER_IP) && reaches(state, "whpc", PARTNER_IP) && reaches(state, "brpc", PARTNER_IP);
      },
    },
    {
      id: "summary",
      title: "Summarize the warehouse block on ABR-W with area 1 range 10.1.0.0 255.255.252.0, so CORE-R1 holds one route for 10.1.0.0/22 and none of the warehouse /24 and /30 networks (everything is still reachable)",
      lesson: 4,
      check: (state) => {
        const ranges = areaConfig(dev(state, ABRW), "1")?.ranges ?? [];
        if (ranges.length !== 1 || ranges[0].network !== "10.1.0.0" || ranges[0].mask !== "255.255.252.0") return false;
        const warehouse = routesOf(state, CORE).filter((route) => route.network !== undefined && (route.network >>> 0) >= (parseIp("10.1.0.0")! >>> 0) && (route.network >>> 0) <= (parseIp("10.1.3.255")! >>> 0));
        return warehouse.length === 1 && hasRoute(state, CORE, "10.1.0.0", 22) && reaches(state, "dcpc", "10.1.1.10") && reaches(state, "dcpc", "10.1.3.1") && reaches(state, "brpc", "10.1.3.1");
      },
    },
    {
      id: "auth",
      title: "Replace the simple password on the four area 0 interfaces with MD5 authentication: the same key ID and key on both ends of each link, no simple password left on them (both neighbours stay FULL)",
      lesson: 5,
      check: (state) => {
        const links: [string, string][] = [[CORE, GI0], [ABRW, GI0], [CORE, GI1], [ABRB, GI0]];
        const md5 = links.every(([id, port]) => authOf(dev(state, id), port, "0") === "md5" && (dev(state, id).ifaces[port].ospfMd5 ?? []).length > 0 && !dev(state, id).ifaces[port].ospfPassword);
        return md5 && full(state, CORE, ABRW) && full(state, CORE, ABRB);
      },
    },
    {
      id: "reach",
      title: "Once the redesign is done, run pings that prove it: DC-PC to WH-PC (10.1.1.10), BR-PC to DC-PC (10.0.2.10), and WH-PC and BR-PC to the partner (172.16.255.2), with every site reaching every other and the partner",
      lesson: 2,
      check: (state) => proved(state, "dcpc", "10.1.1.10") && proved(state, "brpc", "10.0.2.10") && proved(state, "whpc", PARTNER_IP) && proved(state, "brpc", PARTNER_IP) && allReach(state) && allFull(state) && scaleOspfForALargerCompany.tasks.filter((task) => task.id !== "reach").every((task) => task.check(state)),
    },
  ],
};
