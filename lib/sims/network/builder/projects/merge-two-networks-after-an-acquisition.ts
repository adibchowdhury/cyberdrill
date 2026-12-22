import { formatIp, parseIp } from "../../addressing";
import { redistOrigins, feedbackOrigins } from "../redist";
import { dynamicRoutes } from "../dynroute";
import { pingResult } from "../sim";
import type { BDevice, BuilderState, Redistribute } from "../types";
import type { BuilderProject } from "./types";

/**
 * Merge Two Networks After an Acquisition. Headquarters runs OSPF and the company it bought, Brightwater, runs EIGRP. The two
 * boundary routers B1 and B2 carry a contractor's half-finished redistribution in both directions: OSPF takes in EIGRP routes
 * without `subnets`, EIGRP takes in OSPF routes without a seed metric, so nothing crosses. The learner fixes both, keeps
 * Brightwater's guest network out of headquarters with a prefix list in a route map, tags what each boundary router
 * redistributes and refuses the other direction's tag so nothing returns by the other door (the check cuts each boundary link
 * in turn to prove it), and shows that either boundary router can fail.
 */

const R7 = "r7";
const B1 = "b1";
const B2 = "b2";
const BW1 = "bw1";
const BW2 = "bw2";
const GI0 = "GigabitEthernet0/0";
const GI1 = "GigabitEthernet0/1";
const GI2 = "GigabitEthernet0/2";
const SE = "Serial0/0/0";
const P2P = "255.255.255.252";
const LAN = "255.255.255.0";
const SRV = "10.1.0.10";
const BWPC = "172.20.1.10";
const BWPC2 = "172.20.2.10";
const GUEST = "10.40.0.10";

const dev = (state: BuilderState, id: string): BDevice => state.devices.find((device) => device.id === id)!;
const reaches = (state: BuilderState, from: string, ip: string) => pingResult(state, from, parseIp(ip)!).ok;
const proved = (state: BuilderState, from: string, ip: string, ok = true) => state.tests.some((item) => item.from === from && item.to === ip && item.ok === ok);
const without = (state: BuilderState, a: string, b: string): BuilderState => ({
  ...state,
  cables: state.cables.filter((cable) => !((cable.a.device === a && cable.b.device === b) || (cable.a.device === b && cable.b.device === a))),
});

/** Headquarters and Brightwater reach each other, and Brightwater's guests reach Brightwater only. */
const PAIRS: [string, string][] = [["srv", BWPC], ["srv", BWPC2], ["bwpc", SRV], ["bwpc2", SRV], ["bwpc", BWPC2], ["guest", BWPC]];
const joined = (state: BuilderState) => PAIRS.every(([from, to]) => reaches(state, from, to));
const guestsOut = (state: BuilderState) => !reaches(state, "guest", SRV) && !dynamicRoutes(state, R7).some((route) => formatIp(route.network) === "10.40.0.0");
const BOUNDARY_LINKS: [string, string][] = [[R7, B1], [R7, B2], [B1, BW1], [B2, BW1]];
const lanRoutes = (state: BuilderState, id: string, nets: string[], code: "O" | "D") =>
  nets.every((net) => dynamicRoutes(state, id).some((route) => route.protocol === code && route.external === true && formatIp(route.network) === net && route.prefix === 24));
const originsFor = (state: BuilderState, asbr: string, into: "ospf" | "eigrp", net: string) => redistOrigins(state).some((origin) => origin.asbr === asbr && origin.into === into && formatIp(origin.network) === net && origin.prefix === 24);

const host = (id: string, kind: "pc" | "server", name: string, x: number, y: number, ip: string, gateway: string) => ({ id, kind, name, x, y, gateway, ifaces: { Ethernet0: { ip, mask: LAN } } });

type Cfg = { ospf?: string[]; eigrp?: string[]; redistribute?: { ospf?: Redistribute; eigrp?: Redistribute } };
const router = (id: string, name: string, x: number, y: number, ifaces: Record<string, { ip: string; mask: string }>, cfg: Cfg) => ({
  id,
  kind: "router" as const,
  name,
  x,
  y,
  routes: [],
  dyn: {
    ...(cfg.ospf ? { ospf: { pid: 1, networks: cfg.ospf.map((item) => ({ network: item.split("/")[0], wildcard: item.split("/")[1], area: "0" })), passive: [] as string[], ...(cfg.redistribute?.ospf ? { redistribute: [cfg.redistribute.ospf] } : {}) } } : {}),
    ...(cfg.eigrp ? { eigrp: { asn: 100, networks: cfg.eigrp.map((item) => ({ network: item.split("/")[0], wildcard: item.split("/")[1] })), passive: [] as string[], ...(cfg.redistribute?.eigrp ? { redistribute: [cfg.redistribute.eigrp] } : {}) } } : {}),
  },
  ifaces: Object.fromEntries(Object.entries(ifaces).map(([port, value]) => [port, { ...value, shutdown: false }])),
});

// The contractor's lines, the same on both boundary routers: redistribute everything everywhere.
const CONTRACTOR = { ospf: { source: "eigrp" as const, id: 100 }, eigrp: { source: "ospf" as const, id: 1 } };

export const mergeTwoNetworksAfterAnAcquisition: BuilderProject = {
  path: "network-engineering",
  module: "route-control-and-redistribution",
  slug: "merge-two-networks-after-an-acquisition",
  ticket: {
    id: "NET-30001",
    title: "Merge Two Networks After an Acquisition",
    priority: "High",
    from: "Marta Okafor, Operations Manager",
    request:
      "We bought Brightwater Logistics. We run OSPF and they run EIGRP, and for now both stay as they are. Two routers join the networks: B1 and B2. A contractor typed \"redistribute everything everywhere\" on both of them and went home, and nothing crosses: headquarters cannot see Brightwater and Brightwater cannot see the order server (SRV). Finish the job properly. Brightwater's guest Wi-Fi (10.40.0.0/24) must stay inside Brightwater, and a route must never leave one network and come back through the other boundary router, because last month that looped traffic when a link failed. Either B1 or B2 may fail and the offices must stay joined.",
    requirements: [
      "Read what the contractor left: show running-config and show ip protocols on B1 and B2, and the routing tables on R7 and BW1.",
      "Get Brightwater's two LANs (172.20.1.0/24 and 172.20.2.0/24) into OSPF from both boundary routers, so R7 learns them as external routes.",
      "Get headquarters' networks into EIGRP from both boundary routers with a seed metric, so BW1 and BW2 learn 10.1.0.0/24 as D EX.",
      "Build a prefix list ACQUIRED for the Brightwater block (172.20.0.0/16 and its subnets up to /24) and use it in a route map on the EIGRP-into-OSPF redistribution, so the guest network never reaches headquarters.",
      "Tag every route you redistribute (one tag per direction) and make each route map refuse the other direction's tag, on both boundary routers.",
      "Show that no route returns when any one boundary link is cut, and that the offices stay joined when B1 or B2 is unreachable.",
      "Prove it with pings. A guest ping to SRV must fail.",
    ],
  },
  facts: [
    "Headquarters (OSPF process 1, area 0): R7 core, LAN 10.1.0.0/24 on Gi0/2 with SRV 10.1.0.10. R7 to B1 is 10.0.17.0/30 (Gi0/0), R7 to B2 is 10.0.27.0/30 (Gi0/1).",
    "Boundary routers: B1 (Gi0/0 to R7, Gi0/1 to BW1 on 10.0.31.0/30) and B2 (Gi0/0 to R7, Gi0/1 to BW1 on 10.0.32.0/30). Each runs OSPF 1 toward headquarters and EIGRP AS 100 toward Brightwater.",
    "Brightwater (EIGRP AS 100): BW1 with LAN 172.20.1.0/24 on Gi0/2 (BWPC 172.20.1.10) and BW2 with LAN 172.20.2.0/24 on Gi0/0 (BWPC2 172.20.2.10) and the guest network 10.40.0.0/24 on Gi0/1 (GUEST 10.40.0.10). BW1 to BW2 is the serial line 172.20.255.0/30.",
    "Commands from the lessons: show ip prefix-list, show route-map, ip prefix-list NAME permit 172.20.0.0/16 le 24, route-map NAME permit|deny <n> with match ip address prefix-list, match tag, set tag, redistribute eigrp 100 subnets route-map NAME (under router ospf 1), redistribute ospf 1 metric 10000 100 255 1 1500 route-map NAME (under router eigrp 100), show ip protocols, show ip route, show ip route 10.1.0.0, ping.",
    "Redistributed routes are external: O E2 in OSPF, D EX in EIGRP (distance 170). Without subnets OSPF takes only classful networks; EIGRP needs a seed metric. A route map ends with an implicit deny, so finish each one with a permit. With the tag rule: set a tag going into one protocol and deny that tag coming back out of it.",
  ],
  devices: [
    router(R7, "R7", 22, 50, { [GI0]: { ip: "10.0.17.1", mask: P2P }, [GI1]: { ip: "10.0.27.1", mask: P2P }, [GI2]: { ip: "10.1.0.1", mask: LAN } }, { ospf: ["10.0.17.0/0.0.0.3", "10.0.27.0/0.0.0.3", "10.1.0.0/0.0.0.255"] }),
    router(B1, "B1", 44, 20, { [GI0]: { ip: "10.0.17.2", mask: P2P }, [GI1]: { ip: "10.0.31.1", mask: P2P } }, { ospf: ["10.0.17.0/0.0.0.3"], eigrp: ["10.0.31.0/0.0.0.3"], redistribute: CONTRACTOR }),
    router(B2, "B2", 44, 80, { [GI0]: { ip: "10.0.27.2", mask: P2P }, [GI1]: { ip: "10.0.32.1", mask: P2P } }, { ospf: ["10.0.27.0/0.0.0.3"], eigrp: ["10.0.32.0/0.0.0.3"], redistribute: CONTRACTOR }),
    router(BW1, "BW1", 64, 50, { [GI0]: { ip: "10.0.31.2", mask: P2P }, [GI1]: { ip: "10.0.32.2", mask: P2P }, [GI2]: { ip: "172.20.1.1", mask: LAN }, [SE]: { ip: "172.20.255.1", mask: P2P } }, { eigrp: ["10.0.31.0/0.0.0.3", "10.0.32.0/0.0.0.3", "172.20.0.0/0.0.255.255"] }),
    router(BW2, "BW2", 84, 50, { [GI0]: { ip: "172.20.2.1", mask: LAN }, [GI1]: { ip: "10.40.0.1", mask: LAN }, [SE]: { ip: "172.20.255.2", mask: P2P } }, { eigrp: ["172.20.0.0/0.0.255.255", "10.40.0.0/0.0.0.255"] }),
    host("srv", "server", "SRV", 6, 50, SRV, "10.1.0.1"),
    host("bwpc", "pc", "BWPC", 64, 84, BWPC, "172.20.1.1"),
    host("bwpc2", "pc", "BWPC2", 92, 20, BWPC2, "172.20.2.1"),
    host("guest", "pc", "GUEST", 92, 80, GUEST, "10.40.0.1"),
  ],
  cables: [
    { type: "fibre", a: [R7, GI0], b: [B1, GI0] },
    { type: "fibre", a: [R7, GI1], b: [B2, GI0] },
    { type: "fibre", a: [B1, GI1], b: [BW1, GI0] },
    { type: "fibre", a: [B2, GI1], b: [BW1, GI1] },
    { type: "serial", a: [BW1, SE], b: [BW2, SE] },
    { type: "crossover", a: [R7, GI2], b: ["srv", "Ethernet0"] },
    { type: "crossover", a: [BW1, GI2], b: ["bwpc", "Ethernet0"] },
    { type: "crossover", a: [BW2, GI0], b: ["bwpc2", "Ethernet0"] },
    { type: "crossover", a: [BW2, GI1], b: ["guest", "Ethernet0"] },
  ],
  tasks: [
    {
      id: "subnets",
      title: "Take Brightwater's LANs into OSPF from both B1 and B2 (redistribute eigrp 100 with subnets): R7 learns 172.20.1.0/24 and 172.20.2.0/24 as external OSPF routes",
      lesson: 3,
      check: (state) => ["172.20.1.0", "172.20.2.0"].every((net) => originsFor(state, B1, "ospf", net) && originsFor(state, B2, "ospf", net)) && lanRoutes(state, R7, ["172.20.1.0", "172.20.2.0"], "O"),
    },
    {
      id: "metric",
      title: "Take headquarters into EIGRP from both B1 and B2 with a seed metric: BW1 and BW2 learn 10.1.0.0/24 as a D EX route and BWPC reaches SRV",
      lesson: 3,
      check: (state) => originsFor(state, B1, "eigrp", "10.1.0.0") && originsFor(state, B2, "eigrp", "10.1.0.0") && lanRoutes(state, BW1, ["10.1.0.0"], "D") && lanRoutes(state, BW2, ["10.1.0.0"], "D") && reaches(state, "bwpc", SRV) && reaches(state, "srv", BWPC),
    },
    {
      id: "prefixlist",
      title: "Create the prefix list ACQUIRED on B1 and B2 for Brightwater's block (permit 172.20.0.0/16 le 24)",
      lesson: 1,
      check: (state) =>
        [B1, B2].every((id) => {
          const list = dev(state, id).policy?.prefixLists.ACQUIRED ?? [];
          return list.length === 1 && list[0].action === "permit" && list[0].network === "172.20.0.0" && list[0].len === 16 && list[0].le === 24;
        }),
    },
    {
      id: "guest",
      title: "Keep the guest network inside Brightwater: use ACQUIRED in a route map on the EIGRP-into-OSPF redistribution on both routers, so R7 has no route to 10.40.0.0/24 and GUEST cannot reach SRV, while the offices stay joined",
      lesson: 4,
      check: (state) =>
        [B1, B2].every((id) => {
          const redistribute = dev(state, id).dyn?.ospf?.redistribute?.find((item) => item.source === "eigrp" && item.id === 100);
          const map = redistribute?.routeMap ? dev(state, id).policy?.routeMaps[redistribute.routeMap] : undefined;
          return !!map?.some((entry) => entry.matchPrefixList === "ACQUIRED" && entry.action === "permit");
        }) && guestsOut(state) && joined(state),
    },
    {
      id: "tags",
      title: "Tag everything you redistribute, one tag per direction, and make each route map refuse the other direction's tag (set tag on the permit, match tag on the deny) on both B1 and B2",
      lesson: 5,
      check: (state) => {
        const origins = redistOrigins(state);
        if (!origins.length || !origins.every((origin) => origin.tag !== 0)) return false;
        const tagOf = (into: "ospf" | "eigrp") => new Set(origins.filter((origin) => origin.into === into).map((origin) => origin.tag));
        const toOspf = tagOf("ospf");
        const toEigrp = tagOf("eigrp");
        if (toOspf.size !== 1 || toEigrp.size !== 1 || [...toOspf][0] === [...toEigrp][0]) return false;
        return [B1, B2].every((id) => {
          const denies = (into: "ospf" | "eigrp", tag: number) => {
            const redistribute = (into === "ospf" ? dev(state, id).dyn?.ospf?.redistribute : dev(state, id).dyn?.eigrp?.redistribute)?.[0];
            return !!redistribute?.routeMap && !!dev(state, id).policy?.routeMaps[redistribute.routeMap]?.some((entry) => entry.action === "deny" && entry.matchTag === tag);
          };
          // Going into OSPF, refuse what was tagged on its way into EIGRP, and the other way round.
          return denies("ospf", [...toEigrp][0]) && denies("eigrp", [...toOspf][0]);
        });
      },
    },
    {
      id: "noloop",
      title: "Show that nothing returns by the other door: with each boundary link cut in turn (R7 to B1, R7 to B2, B1 to BW1, B2 to BW1) no route is redistributed back into the protocol it came from",
      lesson: 5,
      check: (state) => feedbackOrigins(state).length === 0 && BOUNDARY_LINKS.every(([a, b]) => feedbackOrigins(without(state, a, b)).length === 0) && redistOrigins(state).length > 0 && joined(state),
    },
    {
      id: "failover",
      title: "Show the offices stay joined when either boundary router link fails (each of the four boundary links cut in turn): SRV, BWPC and BWPC2 still reach each other",
      lesson: 5,
      check: (state) => BOUNDARY_LINKS.every(([a, b]) => {
        const cut = without(state, a, b);
        return reaches(cut, "srv", BWPC) && reaches(cut, "srv", BWPC2) && reaches(cut, "bwpc", SRV) && reaches(cut, "bwpc2", SRV);
      }) && joined(state),
    },
    {
      id: "reach",
      title: "Run pings that prove it: BWPC and BWPC2 each to SRV (10.1.0.10), SRV to BWPC (172.20.1.10), and GUEST to SRV, which must fail",
      lesson: 4,
      check: (state) => proved(state, "bwpc", SRV) && proved(state, "bwpc2", SRV) && proved(state, "srv", BWPC) && proved(state, "guest", SRV, false) && joined(state) && guestsOut(state),
    },
  ],
};
