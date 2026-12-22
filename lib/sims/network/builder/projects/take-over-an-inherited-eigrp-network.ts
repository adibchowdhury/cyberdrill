import { formatIp, parseIp } from "../../addressing";
import { dynamicRoutes, neighboursOf } from "../dynroute";
import { eigrpNeighbours, eigrpTopology } from "../eigrp";
import { pingResult } from "../sim";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Take Over an Inherited EIGRP Network. Riverside Print runs EIGRP with no documentation: Eastgate (R5) is set to the
 * wrong autonomous system so it forms no neighbour, no branch is a stub, and the board wants the network on OSPF
 * without an outage. The learner reads the neighbour and topology tables, fixes the AS, makes the single-link branches
 * stubs (and not the depot that carries traffic for others), shows the network survives a cut line, runs OSPF beside
 * EIGRP, and cuts over by lowering OSPF's administrative distance below EIGRP's 90, leaving EIGRP in place to roll back to.
 */

const R1 = "r1";
const R2 = "r2";
const R3 = "r3";
const R4 = "r4";
const R5 = "r5";
const ROUTERS = [R1, R2, R3, R4, R5];
const GI0 = "GigabitEthernet0/0";
const GI1 = "GigabitEthernet0/1";
const GI2 = "GigabitEthernet0/2";
const SE = "Serial0/0/0";
const MASK = "255.255.255.0";
const P2P = "255.255.255.252";
const LAN: Record<string, string> = { [R1]: "10.10.0.0", [R2]: "10.20.0.0", [R3]: "10.30.0.0", [R4]: "10.40.0.0", [R5]: "10.50.0.0" };
const HOSTS = [
  { id: "orders", ip: "10.10.0.10" },
  { id: "northpc", ip: "10.20.0.10" },
  { id: "southpc", ip: "10.30.0.10" },
  { id: "westpc", ip: "10.40.0.10" },
  { id: "eastpc", ip: "10.50.0.10" },
];

const dev = (state: BuilderState, id: string): BDevice => state.devices.find((device) => device.id === id)!;
const reaches = (state: BuilderState, from: string, ip: string) => pingResult(state, from, parseIp(ip)!).ok;
const allReach = (state: BuilderState) => HOSTS.every((a) => HOSTS.every((b) => a.id === b.id || reaches(state, a.id, b.ip)));
const proved = (state: BuilderState, from: string, ip: string) => state.tests.some((item) => item.from === from && item.to === ip && item.ok);
const without = (state: BuilderState, a: string, b: string): BuilderState => ({
  ...state,
  cables: state.cables.filter((cable) => !((cable.a.device === a && cable.b.device === b) || (cable.a.device === b && cable.b.device === a))),
});
const cutOk = (state: BuilderState, a: string, b: string) => {
  const cut = without(state, a, b);
  return HOSTS.every((from) => HOSTS.every((to) => from.id === to.id || reaches(cut, from.id, to.ip)));
};

/** Every router has an EIGRP neighbour on every router link (R1 has 3, R2 1, R3 2, R4 3, R5 1). */
const WANT: Record<string, number> = { [R1]: 3, [R2]: 1, [R3]: 2, [R4]: 3, [R5]: 1 };
const eigrpUp = (state: BuilderState) => ROUTERS.every((id) => dev(state, id).dyn?.eigrp?.asn === 100 && eigrpNeighbours(state, dev(state, id)).length === WANT[id]);
const ospfUp = (state: BuilderState) => ROUTERS.every((id) => neighboursOf(state, dev(state, id), "ospf").length === WANT[id]);
const remoteLans = (id: string) => ROUTERS.filter((other) => other !== id).map((other) => LAN[other]);
const learnedFrom = (state: BuilderState, id: string, code: "D" | "O") =>
  remoteLans(id).every((net) => dynamicRoutes(state, id).some((route) => route.protocol === code && formatIp(route.network) === net && route.prefix === 24));

const host = (id: string, kind: "pc" | "server", name: string, x: number, y: number, ip: string, gateway: string) => ({ id, kind, name, x, y, gateway, ifaces: { Ethernet0: { ip, mask: MASK } } });

const router = (id: string, name: string, x: number, y: number, asn: number, ifaces: Record<string, { ip: string; mask: string; speed?: number }>) => ({
  id,
  kind: "router" as const,
  name,
  x,
  y,
  routes: [],
  dyn: { eigrp: { asn, networks: [{ network: "10.0.0.0", wildcard: "0.255.255.255" }], passive: [] as string[] } },
  ifaces: Object.fromEntries(Object.entries(ifaces).map(([port, cfg]) => [port, { ...cfg, shutdown: false }])),
});

export const takeOverAnInheritedEigrpNetwork: BuilderProject = {
  path: "network-engineering",
  module: "eigrp-and-is-is-awareness",
  slug: "read-an-inherited-eigrp-network",
  ticket: {
    id: "NET-27001",
    title: "Take Over an Inherited EIGRP Network",
    priority: "High",
    from: "Marta Okafor, Operations Manager",
    request:
      "We bought Riverside Print last month and its network now connects to ours. Nobody wrote anything down and the person who built it has left. Its routers run EIGRP; ours run OSPF and the board wants one protocol. First learn what is there: Eastgate (R5) does not show up as a neighbour of anything, and last Tuesday a leased line flapped and the whole network froze for a minute. Then move Riverside to OSPF with no outage for the order system (ORDERS on the head-office LAN), and every change must be reversible the same evening.",
    requirements: [
      "Read the neighbour tables. Find why Eastgate (R5) forms no neighbour and fix it so every router has the neighbours it should.",
      "Stop the LANs sending EIGRP hellos: make every user LAN interface passive, with every router link still sending hellos.",
      "Make the single-link branches stubs (EIGRP stub connected) on their own routers. Do not make a router stub if other sites route through it.",
      "Read the topology table on R1 and show that the network survives the loss of any one router link.",
      "Run OSPF area 0 beside EIGRP on all five routers. While you do, EIGRP must keep carrying the traffic (OSPF's distance is 110, EIGRP's is 90).",
      "Cut over by making OSPF win on every router (a distance below 90), so every router learns every remote LAN from OSPF. Do not remove EIGRP: it stays configured as the rollback.",
      "Prove with pings that every site reaches ORDERS and every other site.",
    ],
  },
  facts: [
    "Routers: R1 Head Office (LAN 10.10.0.0/24 on Gi0/2, ORDERS 10.10.0.10), R2 Depot North (LAN 10.20.0.0/24 on Gi0/1, NORTH-PC 10.20.0.10), R3 Depot South (LAN 10.30.0.0/24 on Gi0/2, SOUTH-PC 10.30.0.10), R4 Depot West (LAN 10.40.0.0/24 on Gi0/1, WEST-PC 10.40.0.10), R5 Eastgate (LAN 10.50.0.0/24 on Gi0/1, EAST-PC 10.50.0.10). Each LAN router address ends in .1.",
    "Router links: R1 Gi0/0 to R2 Gi0/0 is 10.0.12.0/30; R1 Gi0/1 to R3 Gi0/0 is 10.0.13.0/30; R3 Gi0/1 to R4 Gi0/0 is 10.0.34.0/30; R4 Gi0/2 to R5 Gi0/0 is 10.0.45.0/30 (all gigabit fibre); R1 to R4 is the slow leased line 10.0.14.0/30 on the serial ports (1.544 Mb/s).",
    "EIGRP is configured with a classic network 10.0.0.0 0.255.255.255 statement on every router. The routers use autonomous system 100 except Eastgate.",
    "Commands from the lessons: show ip eigrp neighbors, show ip eigrp neighbors detail, show ip eigrp topology, show ip eigrp topology all-links, show ip protocols, show ip route, show ip route eigrp, show ip route ospf, router eigrp <as>, passive-interface, eigrp stub connected, router ospf 1, network <address> <wildcard> area 0, distance <n>, show ip ospf neighbor, ping.",
    "Neighbours must use the same autonomous system number. A router with one link and a LAN behind it is a stub; a router that carries traffic between other routers is not. A path is a feasible successor only when its reported distance is lower than the feasible distance of the successor.",
    "To make OSPF win on a router, lower its OSPF distance below EIGRP's 90 (for example distance 80). To roll back, remove that distance line; EIGRP is still configured and still holds the routes.",
  ],
  devices: [
    router(R1, "R1", 50, 12, 100, { [GI0]: { ip: "10.0.12.1", mask: P2P }, [GI1]: { ip: "10.0.13.1", mask: P2P }, [SE]: { ip: "10.0.14.1", mask: P2P }, [GI2]: { ip: "10.10.0.1", mask: MASK } }),
    router(R2, "R2", 14, 40, 100, { [GI0]: { ip: "10.0.12.2", mask: P2P }, [GI1]: { ip: "10.20.0.1", mask: MASK } }),
    router(R3, "R3", 30, 70, 100, { [GI0]: { ip: "10.0.13.2", mask: P2P }, [GI1]: { ip: "10.0.34.1", mask: P2P }, [GI2]: { ip: "10.30.0.1", mask: MASK } }),
    router(R4, "R4", 70, 70, 100, { [GI0]: { ip: "10.0.34.2", mask: P2P }, [SE]: { ip: "10.0.14.2", mask: P2P }, [GI1]: { ip: "10.40.0.1", mask: MASK }, [GI2]: { ip: "10.0.45.1", mask: P2P } }),
    // Eastgate was set up with the wrong autonomous system number.
    router(R5, "R5", 90, 40, 200, { [GI0]: { ip: "10.0.45.2", mask: P2P }, [GI1]: { ip: "10.50.0.1", mask: MASK } }),
    host("orders", "server", "ORDERS", 82, 12, "10.10.0.10", "10.10.0.1"),
    host("northpc", "pc", "NORTH-PC", 4, 40, "10.20.0.10", "10.20.0.1"),
    host("southpc", "pc", "SOUTH-PC", 14, 92, "10.30.0.10", "10.30.0.1"),
    host("westpc", "pc", "WEST-PC", 86, 92, "10.40.0.10", "10.40.0.1"),
    host("eastpc", "pc", "EAST-PC", 98, 56, "10.50.0.10", "10.50.0.1"),
  ],
  cables: [
    { type: "fibre", a: [R1, GI0], b: [R2, GI0] },
    { type: "fibre", a: [R1, GI1], b: [R3, GI0] },
    { type: "serial", a: [R1, SE], b: [R4, SE] },
    { type: "fibre", a: [R3, GI1], b: [R4, GI0] },
    { type: "fibre", a: [R4, GI2], b: [R5, GI0] },
    { type: "crossover", a: [R1, GI2], b: ["orders", "Ethernet0"] },
    { type: "crossover", a: [R2, GI1], b: ["northpc", "Ethernet0"] },
    { type: "crossover", a: [R3, GI2], b: ["southpc", "Ethernet0"] },
    { type: "crossover", a: [R4, GI1], b: ["westpc", "Ethernet0"] },
    { type: "crossover", a: [R5, GI1], b: ["eastpc", "Ethernet0"] },
  ],
  tasks: [
    {
      id: "as",
      title: "Find why Eastgate (R5) forms no neighbour and fix it: put R5 in the same EIGRP autonomous system (100) as the rest, so every router has the neighbours its links call for",
      lesson: 1,
      check: (state) => eigrpUp(state) && allReach(state),
    },
    {
      id: "passive",
      title: "Make every user LAN interface passive in EIGRP, with every router link still sending hellos (all neighbours stay up and every site still reaches every other)",
      lesson: 1,
      check: (state) => {
        const lanPort: Record<string, string> = { [R1]: GI2, [R2]: GI1, [R3]: GI2, [R4]: GI1, [R5]: GI1 };
        return (
          ROUTERS.every((id) => {
            const cfg = dev(state, id).dyn?.eigrp;
            if (!cfg) return false;
            const passive = (port: string) => (cfg.passiveDefault ? !(cfg.active ?? []).includes(port) : cfg.passive.includes(port));
            const links = Object.keys(dev(state, id).ifaces).filter((port) => port !== lanPort[id] && dev(state, id).ifaces[port].ip);
            return passive(lanPort[id]) && links.every((port) => !passive(port));
          }) &&
          eigrpUp(state) &&
          allReach(state)
        );
      },
    },
    {
      id: "stub",
      title: "Make Depot North (R2) and Eastgate (R5) stubs with eigrp stub connected, and leave R1, R3 and R4 as ordinary routers (R3 and R4 carry traffic for each other)",
      lesson: 2,
      check: (state) => {
        const stub = (id: string) => dev(state, id).dyn?.eigrp?.stub;
        return !!stub(R2) && !!stub(R5) && !stub(R1) && !stub(R3) && !stub(R4) && eigrpUp(state) && allReach(state);
      },
    },
    {
      id: "failover",
      title: "Show the network survives losing any one router link: with R1 to R3, R1 to R4 (the leased line) or R3 to R4 cut, every site still reaches every other (this check unplugs each in turn)",
      lesson: 1,
      check: (state) => eigrpUp(state) && cutOk(state, R1, R3) && cutOk(state, R1, R4) && cutOk(state, R3, R4),
    },
    {
      id: "parallel",
      title: "Run OSPF area 0 beside EIGRP on all five routers: every router has its OSPF neighbours, EIGRP is left running with all its neighbours",
      lesson: 5,
      check: (state) => ospfUp(state) && eigrpUp(state) && ROUTERS.every((id) => dev(state, id).dyn?.ospf?.networks.length) && allReach(state),
    },
    {
      id: "cutover",
      title: "Cut over: make OSPF win on every router with a distance below EIGRP's 90, so every router learns every remote LAN from OSPF, with no outage",
      lesson: 5,
      check: (state) => ospfUp(state) && ROUTERS.every((id) => learnedFrom(state, id, "O")) && allReach(state),
    },
    {
      id: "rollback",
      title: "Keep the rollback: EIGRP stays configured on every router with all its neighbours up, so removing the distance line would hand traffic straight back to it",
      lesson: 5,
      check: (state) =>
        ROUTERS.every((id) => dev(state, id).dyn?.eigrp && dev(state, id).dyn?.ospf?.distance !== undefined && dev(state, id).dyn!.ospf!.distance! < 90) &&
        eigrpUp(state) &&
        ROUTERS.every((id) => eigrpTopology(state, dev(state, id)).length >= 5),
    },
    {
      id: "reach",
      title: "Run pings that prove it: NORTH-PC, SOUTH-PC, WEST-PC and EAST-PC each to ORDERS (10.10.0.10), and ORDERS to EAST-PC (10.50.0.10)",
      lesson: 5,
      check: (state) =>
        ["northpc", "southpc", "westpc", "eastpc"].every((from) => proved(state, from, "10.10.0.10")) && proved(state, "orders", "10.50.0.10") && allReach(state),
    },
  ],
};
