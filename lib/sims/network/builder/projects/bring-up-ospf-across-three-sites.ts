import { formatIp, parseIp } from "../../addressing";
import { dynamicRoutes, isPassive, mtuOf, neighboursOf, routerId, stuckNeighboursOf } from "../dynroute";
import { pingResult } from "../sim";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Bring Up OSPF Across Three Sites. Tomas started moving headquarters, East and West to OSPF and left three faults:
 * East's link to headquarters has an MTU of 1400 at one end, so its neighbour sticks in ExStart; West's link to
 * headquarters is in area 1 while everything else is in area 0, so no neighbour forms; and nothing is tuned (router IDs
 * come from interface addresses, every LAN sends hellos, and the default reference bandwidth hides the 100 Mb/s link).
 * The learner fixes the neighbours at the cause, sets router IDs, keeps hellos off the LANs, sets one reference
 * bandwidth everywhere so the slow direct link loses to the fast path, and proves every site reaches every other.
 */

const HQ = "hq";
const EAST = "east";
const WEST = "west";
const ROUTERS = [HQ, EAST, WEST];
const GI0 = "GigabitEthernet0/0";
const GI1 = "GigabitEthernet0/1";
const GI2 = "GigabitEthernet0/2";
const MASK = "255.255.255.0";
const P2P = "255.255.255.252";
const IDS: Record<string, string> = { [HQ]: "192.0.2.1", [EAST]: "192.0.2.2", [WEST]: "192.0.2.3" };
/** Router links by router: the ports that face another router (every other port is a user LAN). */
const LINKS: Record<string, string[]> = { [HQ]: [GI0, GI1], [EAST]: [GI0, GI2], [WEST]: [GI0, GI1] };
const LANS: Record<string, string> = { [HQ]: GI2, [EAST]: GI1, [WEST]: GI2 };

const dev = (state: BuilderState, id: string): BDevice => state.devices.find((device) => device.id === id)!;
const PCS = [
  { id: "hqpc", ip: "192.168.10.10" },
  { id: "eastpc", ip: "192.168.20.10" },
  { id: "westpc", ip: "192.168.30.10" },
];
const reaches = (state: BuilderState, from: string, ip: string) => pingResult(state, from, parseIp(ip)!).ok;
const allReach = (state: BuilderState) => PCS.every((a) => PCS.every((b) => a.id === b.id || reaches(state, a.id, b.ip)));
const proved = (state: BuilderState, from: string, ip: string) => state.tests.some((item) => item.from === from && item.to === ip && item.ok);
const without = (state: BuilderState, a: string, b: string): BuilderState => ({
  ...state,
  cables: state.cables.filter((cable) => !((cable.a.device === a && cable.b.device === b) || (cable.a.device === b && cable.b.device === a))),
});

/** The routers `a` and `b` are neighbours at FULL. */
const full = (state: BuilderState, a: string, b: string) => neighboursOf(state, dev(state, a), "ospf").some((edge) => edge.to === b);
const everyArea0 = (state: BuilderState) => ROUTERS.every((id) => (dev(state, id).dyn?.ospf?.networks ?? []).length > 0 && dev(state, id).dyn!.ospf!.networks.every((item) => item.area === "0"));

const host = (id: string, name: string, x: number, y: number, ip: string, gateway: string) => ({ id, kind: "pc" as const, name, x, y, gateway, ifaces: { Ethernet0: { ip, mask: MASK } } });

const router = (
  id: string,
  name: string,
  x: number,
  y: number,
  ifaces: Record<string, { ip: string; mask: string; mtu?: number; speed?: number }>,
  networks: { network: string; wildcard: string; area: string }[],
) => ({
  id,
  kind: "router" as const,
  name,
  x,
  y,
  routes: [],
  dyn: { ospf: { pid: 1, networks, passive: [] as string[] } },
  ifaces: Object.fromEntries(Object.entries(ifaces).map(([port, cfg]) => [port, { ...cfg, shutdown: false }])),
});

const net = (network: string, wildcard: string, area = "0") => ({ network, wildcard, area });

export const bringUpOspfAcrossThreeSites: BuilderProject = {
  path: "network-engineering",
  module: "ospf",
  slug: "bring-up-ospf-across-three-sites",
  ticket: {
    id: "NET-25001",
    title: "Bring Up OSPF Across Three Sites",
    priority: "High",
    from: "Marta Okafor, Operations Manager",
    request:
      "Headquarters, East and West used to be joined by hand-written static routes, and every new subnet meant a night of edits. Tomas started moving the three routers to OSPF and stopped halfway: headquarters shows East as a neighbour that never gets all the way up, and West does not appear at all. When it works I also want it tidy: router IDs we chose rather than ones that change with an address, no OSPF hellos on the user LANs, and traffic to West going over the fast links, not the slow 100 Mb/s direct line. Please fix it and prove it.",
    requirements: [
      "Find why East's neighbour on headquarters never reaches FULL and fix the cause (not a workaround that hides it).",
      "Find why West forms no neighbour with headquarters and fix it: every link must be in the same area, area 0.",
      "Set the router IDs by hand: HQ-R1 192.0.2.1, BR-E 192.0.2.2, BR-W 192.0.2.3.",
      "Make every user LAN interface passive and keep advertising it, with every router link still sending hellos. The safer way is passive-interface default, then no passive-interface on each router link.",
      "Set the same reference bandwidth on all three routers so the 100 Mb/s direct line to West costs more than the path through East, and show that headquarters reaches West through East.",
      "Prove that every site reaches every other, and that it still does with any one of the three router links cut.",
    ],
  },
  facts: [
    "Routers and LANs: HQ-R1 LAN 192.168.10.0/24 on Gi0/2 (HQ-PC 192.168.10.10), BR-E LAN 192.168.20.0/24 on Gi0/1 (EAST-PC 192.168.20.10), BR-W LAN 192.168.30.0/24 on Gi0/2 (WEST-PC 192.168.30.10). Each router's LAN address ends in .1.",
    "Router links: HQ-R1 Gi0/0 to BR-E Gi0/0 is 10.1.1.0/30; HQ-R1 Gi0/1 to BR-W Gi0/0 is 10.1.2.0/30 (a 100 Mb/s line); BR-E Gi0/2 to BR-W Gi0/1 is 10.1.3.0/30. The other links run at 1 Gb/s.",
    "OSPF process 1 is already started on all three routers with a network statement for every link and LAN. No static routes remain.",
    "Commands from the lessons: show ip ospf neighbor, show ip ospf interface brief, show ip ospf interface, show ip protocols, show ip route, show running-config, show interfaces, router-id, network <address> <wildcard> area <n>, passive-interface (default), auto-cost reference-bandwidth, ip ospf cost, mtu, ping and traceroute.",
    "OSPF neighbours must be in the same area and agree on the hello and dead intervals. A neighbour stuck in ExStart on an Ethernet link usually means the two interface MTUs differ. ip ospf mtu-ignore hides the check on the end with the smaller MTU; it does not fix the cause.",
    "The default reference bandwidth is 100 Mb/s, so every link of 100 Mb/s or faster costs 1. Cost is the reference bandwidth divided by the link bandwidth, never below 1, and a path's cost is the sum of the outgoing interface costs.",
  ],
  devices: [
    router(
      HQ,
      "HQ-R1",
      50,
      14,
      { [GI0]: { ip: "10.1.1.1", mask: P2P }, [GI1]: { ip: "10.1.2.1", mask: P2P, speed: 100 }, [GI2]: { ip: "192.168.10.1", mask: MASK } },
      [net("10.1.1.0", "0.0.0.3"), net("10.1.2.0", "0.0.0.3"), net("192.168.10.0", "0.0.0.255")],
    ),
    // East's end of the headquarters link has an MTU of 1400: the neighbour sticks in ExStart.
    router(
      EAST,
      "BR-E",
      16,
      56,
      { [GI0]: { ip: "10.1.1.2", mask: P2P, mtu: 1400 }, [GI2]: { ip: "10.1.3.1", mask: P2P }, [GI1]: { ip: "192.168.20.1", mask: MASK } },
      [net("10.1.1.0", "0.0.0.3"), net("10.1.3.0", "0.0.0.3"), net("192.168.20.0", "0.0.0.255")],
    ),
    // West's link to headquarters was put in area 1 by mistake.
    router(
      WEST,
      "BR-W",
      84,
      56,
      { [GI0]: { ip: "10.1.2.2", mask: P2P, speed: 100 }, [GI1]: { ip: "10.1.3.2", mask: P2P }, [GI2]: { ip: "192.168.30.1", mask: MASK } },
      [net("10.1.2.0", "0.0.0.3", "1"), net("10.1.3.0", "0.0.0.3"), net("192.168.30.0", "0.0.0.255")],
    ),
    host("hqpc", "HQ-PC", 78, 14, "192.168.10.10", "192.168.10.1"),
    host("eastpc", "EAST-PC", 6, 88, "192.168.20.10", "192.168.20.1"),
    host("westpc", "WEST-PC", 94, 88, "192.168.30.10", "192.168.30.1"),
  ],
  cables: [
    { type: "fibre", a: [HQ, GI0], b: [EAST, GI0] },
    { type: "fibre", a: [HQ, GI1], b: [WEST, GI0] },
    { type: "fibre", a: [EAST, GI2], b: [WEST, GI1] },
    { type: "crossover", a: [HQ, GI2], b: ["hqpc", "Ethernet0"] },
    { type: "crossover", a: [EAST, GI1], b: ["eastpc", "Ethernet0"] },
    { type: "crossover", a: [WEST, GI2], b: ["westpc", "Ethernet0"] },
  ],
  tasks: [
    {
      id: "mtu",
      title: "Fix the East neighbour: make the two ends of the HQ-R1 to BR-E link use the same MTU (no ip ospf mtu-ignore), so the neighbour reaches FULL",
      lesson: 7,
      check: (state) => {
        const a = dev(state, HQ).ifaces[GI0];
        const b = dev(state, EAST).ifaces[GI0];
        return mtuOf(dev(state, HQ), GI0) === mtuOf(dev(state, EAST), GI0) && !a.ospfMtuIgnore && !b.ospfMtuIgnore && full(state, HQ, EAST) && stuckNeighboursOf(state, dev(state, HQ)).length === 0;
      },
    },
    {
      id: "area",
      title: "Fix the West neighbour: put the HQ-R1 to BR-W link in the same area as the rest (area 0) so the neighbour reaches FULL, with every network statement on all three routers in area 0",
      lesson: 5,
      check: (state) => full(state, HQ, WEST) && full(state, EAST, WEST) && everyArea0(state),
    },
    {
      id: "ids",
      title: "Set the router IDs by hand: HQ-R1 192.0.2.1, BR-E 192.0.2.2, BR-W 192.0.2.3",
      lesson: 1,
      check: (state) => ROUTERS.every((id) => dev(state, id).dyn?.ospf?.routerId === IDS[id] && routerId(dev(state, id)) === IDS[id]),
    },
    {
      id: "passive",
      title: "Make every LAN interface passive but still advertised, with every router link still sending hellos (all neighbours stay FULL and every site still reaches every other)",
      lesson: 5,
      check: (state) =>
        ROUTERS.every((id) => {
          const ospf = dev(state, id).dyn?.ospf;
          if (!ospf) return false;
          return isPassive(ospf, LANS[id]) && LINKS[id].every((port) => !isPassive(ospf, port));
        }) &&
        full(state, HQ, EAST) &&
        full(state, HQ, WEST) &&
        full(state, EAST, WEST) &&
        allReach(state),
    },
    {
      id: "cost",
      title: "Set the same reference bandwidth on all three routers (at least 1000), so HQ-R1 reaches the West LAN through BR-E, not over the slow direct link",
      lesson: 4,
      check: (state) => {
        const values = ROUTERS.map((id) => dev(state, id).dyn?.ospf?.refBw);
        if (values.some((value) => value === undefined || value < 1000 || value !== values[0])) return false;
        return neighboursOf(state, dev(state, HQ), "ospf").length === 2 && reaches(state, "hqpc", "192.168.30.10") && viaEast(state);
      },
    },
    {
      id: "reach",
      title: "Run pings that prove it: HQ-PC to EAST-PC (192.168.20.10) and WEST-PC (192.168.30.10), and EAST-PC to WEST-PC",
      lesson: 6,
      check: (state) => proved(state, "hqpc", "192.168.20.10") && proved(state, "hqpc", "192.168.30.10") && proved(state, "eastpc", "192.168.30.10") && allReach(state),
    },
    {
      id: "failover",
      title: "Show the network heals itself: with HQ-R1 to BR-E, HQ-R1 to BR-W or BR-E to BR-W cut, every site still reaches every other (this check unplugs each in turn)",
      lesson: 4,
      check: (state) => {
        const cutOk = (a: string, b: string) => {
          const cut = without(state, a, b);
          return PCS.every((from) => PCS.every((to) => from.id === to.id || reaches(cut, from.id, to.ip)));
        };
        return full(state, HQ, EAST) && full(state, HQ, WEST) && full(state, EAST, WEST) && cutOk(HQ, EAST) && cutOk(HQ, WEST) && cutOk(EAST, WEST);
      },
    },
  ],
};

/** HQ-R1's route to the West LAN goes out of Gi0/0 towards BR-E: its next hop is BR-E's address on the link. */
function viaEast(state: BuilderState) {
  const next = dynamicRoutes(state, HQ).find((route) => formatIp(route.network) === "192.168.30.0" && route.prefix === 24)?.next;
  return next !== undefined && next === dev(state, EAST).ifaces[GI0].ip;
}
