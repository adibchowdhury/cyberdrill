import { parseIp } from "../../addressing";
import { neighboursOf } from "../dynroute";
import { pingResult } from "../sim";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Choose a Routing Protocol. Four routers (HQ, the data centre room, the Leeds branch and the new warehouse) run on
 * hand-typed static routes that point at one path each. The learner replaces them with OSPF, finds the one link whose
 * hello timer was left at a lab value, keeps updates off the user-facing interfaces, adds a new subnet with one
 * command on one router, and shows every site still reaches every other with any one of the three core links cut.
 */

const HQ = "hq";
const DC = "dc";
const LEEDS = "leeds";
const WH = "wh";
const ROUTERS = [HQ, DC, LEEDS, WH];
const GI0 = "GigabitEthernet0/0";
const GI1 = "GigabitEthernet0/1";
const GI2 = "GigabitEthernet0/2";
const SE = "Serial0/0/0";
const MASK = "255.255.255.0";
const P2P = "255.255.255.252";

const dev = (state: BuilderState, id: string): BDevice => state.devices.find((device) => device.id === id)!;
const ospfNeighbours = (state: BuilderState, id: string) =>
  neighboursOf(state, dev(state, id), "ospf")
    .map((edge) => edge.to)
    .sort();

/** Every router has every neighbour its cabling allows: HQ has DC, Leeds and the warehouse. */
const neighboursComplete = (state: BuilderState) => {
  const expected: Record<string, string[]> = { [HQ]: [DC, LEEDS, WH], [DC]: [HQ, LEEDS], [LEEDS]: [DC, HQ], [WH]: [HQ] };
  return ROUTERS.every((id) => JSON.stringify(ospfNeighbours(state, id)) === JSON.stringify([...expected[id]].sort()));
};

const PCS = [
  { id: "hqpc", ip: "10.1.0.10" },
  { id: "dcsrv", ip: "10.2.0.10" },
  { id: "leedspc", ip: "10.3.0.10" },
  { id: "whpc", ip: "10.4.0.10" },
];

const reaches = (state: BuilderState, from: string, ip: string) => pingResult(state, from, parseIp(ip)!).ok;

/** Every site's computer reaches every other site's computer. */
const allReach = (state: BuilderState) => PCS.every((a) => PCS.every((b) => a.id === b.id || reaches(state, a.id, b.ip)));

const without = (state: BuilderState, a: string, b: string): BuilderState => ({
  ...state,
  cables: state.cables.filter((cable) => !((cable.a.device === a && cable.b.device === b) || (cable.a.device === b && cable.b.device === a))),
});

const proved = (state: BuilderState, from: string, ip: string) => state.tests.some((item) => item.from === from && item.to === ip && item.ok);

const host = (id: string, kind: "pc" | "server", name: string, x: number, y: number, ip: string, gateway: string) => ({ id, kind, name, x, y, gateway, ifaces: { Ethernet0: { ip, mask: MASK } } });

const router = (id: string, name: string, x: number, y: number, ifaces: Record<string, { ip: string; mask: string; ospfHello?: number; ospfDead?: number }>, routes: { network: string; mask: string; next: string }[]) => ({
  id,
  kind: "router" as const,
  name,
  x,
  y,
  routes,
  ifaces: Object.fromEntries(Object.entries(ifaces).map(([port, cfg]) => [port, { ...cfg, shutdown: false }])),
});

const route = (network: string, next: string) => ({ network, mask: MASK, next });

export const chooseARoutingProtocol: BuilderProject = {
  path: "network-engineering",
  module: "dynamic-routing-concepts",
  slug: "choose-a-routing-protocol",
  ticket: {
    id: "NET-24001",
    title: "Choose a Routing Protocol",
    priority: "Normal",
    from: "Marta Okafor, Operations Manager",
    request:
      "We have grown from one site to four routers and the static routes are failing us. Every new subnet means an evening of typing on every router, and last month Leeds was cut off for hours after the HQ link failed, even though a path through the data centre existed. Hamid wants us to just turn on RIP because it is easy. The mixed-vendor branches are coming next year. Please pick the dynamic routing approach, build it on the four routers, and show me it holds when a link dies. The new loading dock subnet (10.5.0.0/24) is waiting to be added to the warehouse router.",
    requirements: [
      "Remove the hand-typed static routes from all four routers: a leftover static route hides what a routing protocol learns.",
      "Run OSPF (process 1, area 0) on every router so each forms every neighbour its cabling allows. One link has a leftover lab setting that stops it forming.",
      "Keep routing updates off the user-facing LAN interfaces (Gi0/2 on every router) while still advertising those networks.",
      "Cable the loading dock PC to the warehouse router, give the dock subnet 10.5.0.0/24 an address on the warehouse router and advertise it with one network statement on that router only.",
      "Prove that every site reaches every other, and that it still does with any one of the three core links (HQ to DC, HQ to Leeds, DC to Leeds) cut.",
    ],
  },
  facts: [
    "Sites and LANs: HQ 10.1.0.0/24 (HQ-PC 10.1.0.10), data centre room 10.2.0.0/24 (DC-SRV 10.2.0.10), Leeds branch 10.3.0.0/24 (LEEDS-PC 10.3.0.10), warehouse 10.4.0.0/24 (WH-PC 10.4.0.10). Each router's own address on its LAN ends in .1 and is on Gi0/2.",
    "Router links: HQ to DC 10.0.12.0/30, HQ to Leeds 10.0.13.0/30, DC to Leeds 10.0.23.0/30 (all fibre), and HQ to the warehouse 10.0.14.0/30 over the serial line (the warehouse is a stub with one link).",
    "The dock PC DOCK-PC (10.5.0.10, gateway 10.5.0.1) is on the bench. Use the warehouse router's free port Gi0/0. Like devices need a crossover cable, because auto-MDIX is off in this lab.",
    "Commands from the lessons: show ip route, show ip protocols, show ip ospf neighbor, show ip ospf interface, router ospf 1, network <address> <wildcard> area 0, passive-interface, ip ospf hello-interval, ip ospf dead-interval, no ip route, ping and traceroute.",
    "OSPF neighbours must agree on the hello and dead intervals (10 and 40 seconds by default) or no adjacency forms. A static route (administrative distance 1) beats an OSPF route (110) to the same network.",
    "This lab simulates one OSPF area (area 0). RIP is available too (router rip, version 2, network <classful address>), so you can compare, but RIP version 1 carries no subnet masks and cannot advertise these subnets.",
  ],
  devices: [
    router(
      HQ,
      "HQ-R1",
      50,
      14,
      { [GI0]: { ip: "10.0.12.1", mask: P2P }, [GI1]: { ip: "10.0.13.1", mask: P2P }, [GI2]: { ip: "10.1.0.1", mask: MASK }, [SE]: { ip: "10.0.14.1", mask: P2P } },
      [route("10.2.0.0", "10.0.12.2"), route("10.3.0.0", "10.0.13.2"), route("10.4.0.0", "10.0.14.2"), { network: "10.0.23.0", mask: P2P, next: "10.0.12.2" }],
    ),
    router(
      DC,
      "DC-R1",
      16,
      50,
      { [GI0]: { ip: "10.0.12.2", mask: P2P }, [GI1]: { ip: "10.0.23.1", mask: P2P }, [GI2]: { ip: "10.2.0.1", mask: MASK } },
      [route("10.1.0.0", "10.0.12.1"), route("10.3.0.0", "10.0.23.2"), route("10.4.0.0", "10.0.12.1")],
    ),
    // Leeds has a leftover lab setting: a 5 second hello and a 20 second dead interval on the link to HQ.
    router(
      LEEDS,
      "LEEDS-R1",
      84,
      50,
      { [GI0]: { ip: "10.0.13.2", mask: P2P, ospfHello: 5, ospfDead: 20 }, [GI1]: { ip: "10.0.23.2", mask: P2P }, [GI2]: { ip: "10.3.0.1", mask: MASK } },
      [route("10.1.0.0", "10.0.13.1"), route("10.2.0.0", "10.0.23.1"), route("10.4.0.0", "10.0.13.1")],
    ),
    router(WH, "WH-R1", 50, 50, { [SE]: { ip: "10.0.14.2", mask: P2P }, [GI2]: { ip: "10.4.0.1", mask: MASK } }, [route("10.1.0.0", "10.0.14.1"), route("10.2.0.0", "10.0.14.1"), route("10.3.0.0", "10.0.14.1")]),
    host("hqpc", "pc", "HQ-PC", 78, 14, "10.1.0.10", "10.1.0.1"),
    host("dcsrv", "server", "DC-SRV", 8, 82, "10.2.0.10", "10.2.0.1"),
    host("leedspc", "pc", "LEEDS-PC", 92, 82, "10.3.0.10", "10.3.0.1"),
    host("whpc", "pc", "WH-PC", 50, 82, "10.4.0.10", "10.4.0.1"),
    host("dockpc", "pc", "DOCK-PC", 24, 82, "10.5.0.10", "10.5.0.1"),
  ],
  cables: [
    { type: "fibre", a: [HQ, GI0], b: [DC, GI0] },
    { type: "fibre", a: [HQ, GI1], b: [LEEDS, GI0] },
    { type: "fibre", a: [DC, GI1], b: [LEEDS, GI1] },
    { type: "serial", a: [HQ, SE], b: [WH, SE] },
    { type: "crossover", a: [HQ, GI2], b: ["hqpc", "Ethernet0"] },
    { type: "crossover", a: [DC, GI2], b: ["dcsrv", "Ethernet0"] },
    { type: "crossover", a: [LEEDS, GI2], b: ["leedspc", "Ethernet0"] },
    { type: "crossover", a: [WH, GI2], b: ["whpc", "Ethernet0"] },
  ],
  tasks: [
    {
      id: "no-statics",
      title: "Remove every hand-typed static route from HQ-R1, DC-R1, LEEDS-R1 and WH-R1 (no ip route ...)",
      lesson: 1,
      check: (state) => ROUTERS.every((id) => dev(state, id).routes.length === 0),
    },
    {
      id: "ospf",
      title: "Run OSPF process 1 in area 0 on all four routers, with no RIP, so every router forms all of its neighbours (HQ: DC, Leeds and the warehouse)",
      lesson: 5,
      check: (state) => {
        if (ROUTERS.some((id) => !dev(state, id).dyn?.ospf || dev(state, id).dyn?.rip)) return false;
        return neighboursComplete(state);
      },
    },
    {
      id: "passive",
      title: "Make Gi0/2 passive on every router, and keep advertising it: the LAN networks must still reach the other sites, but no router sends updates onto a user LAN",
      lesson: 5,
      check: (state) =>
        ROUTERS.every((id) => {
          const ospf = dev(state, id).dyn?.ospf;
          if (!ospf) return false;
          // A passive core link would stop its neighbour forming, so the neighbours must all still be there.
          return ospf.passive.includes(GI2);
        }) && neighboursComplete(state) && allReach(state),
    },
    {
      id: "reach",
      title: "Run pings that prove it: HQ-PC to DC-SRV (10.2.0.10), LEEDS-PC (10.3.0.10) and WH-PC (10.4.0.10), and WH-PC to DC-SRV",
      lesson: 1,
      check: (state) => proved(state, "hqpc", "10.2.0.10") && proved(state, "hqpc", "10.3.0.10") && proved(state, "hqpc", "10.4.0.10") && proved(state, "whpc", "10.2.0.10") && allReach(state),
    },
    {
      id: "dock",
      title: "Cable DOCK-PC to WH-R1 Gi0/0, address WH-R1 Gi0/0 as 10.5.0.1/24 and bring it up, advertise it with one network statement on WH-R1 only, and ping DC-SRV from DOCK-PC",
      lesson: 1,
      check: (state) => {
        const wh = dev(state, WH);
        const nic = wh.ifaces[GI0];
        const ospf = wh.dyn?.ospf;
        const others = [HQ, DC, LEEDS].every((id) => (dev(state, id).dyn?.ospf?.networks ?? []).every((item) => !item.network.startsWith("10.5.")));
        return nic.ip === "10.5.0.1" && nic.mask === MASK && !nic.shutdown && !!ospf && ospf.networks.length > 0 && others && proved(state, "dockpc", "10.2.0.10") && reaches(state, "dockpc", "10.2.0.10") && reaches(state, "hqpc", "10.5.0.10");
      },
    },
    {
      id: "failover",
      title: "Show the network heals itself: with HQ to DC, HQ to Leeds or DC to Leeds cut, every site (the dock included) still reaches every other (this check unplugs each in turn)",
      lesson: 3,
      check: (state) => {
        const pcs = [...PCS.map((item) => item.id), "dockpc"];
        const ips: Record<string, string> = Object.fromEntries([...PCS.map((item) => [item.id, item.ip]), ["dockpc", "10.5.0.10"]]);
        const cutOk = (a: string, b: string) => {
          const cut = without(state, a, b);
          return pcs.every((from) => pcs.every((to) => from === to || reaches(cut, from, ips[to])));
        };
        return dev(state, WH).dyn?.ospf !== undefined && cutOk(HQ, DC) && cutOk(HQ, LEEDS) && cutOk(DC, LEEDS);
      },
    },
  ],
};
