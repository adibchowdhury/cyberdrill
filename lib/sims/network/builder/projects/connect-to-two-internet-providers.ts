import { formatIp, parseIp } from "../../addressing";
import { bgpBestFor, bgpPaths, established, outboundPermits } from "../bgp";
import { getDevice, pingResult, send } from "../sim";
import type { BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Connect to Two Internet Providers. The company (AS 64500, 198.51.100.0/24) is adding a second provider. Tomas typed the
 * ISP-A neighbour with the wrong AS number and has not started on ISP-B; nothing is advertised and nothing is filtered.
 * The learner brings both sessions up, advertises the company prefix, stops the router from becoming a transit network,
 * makes ISP-A the way out with local preference, makes ISP-A the way in by prepending toward ISP-B, and proves the
 * company survives losing either provider. Everything past the edge router (ISP-A, a transit network, ISP-B and the
 * far network that hosts the web server) is the providers' side: it already runs BGP and the learner only reads it.
 */

const EDGE = "edge";
const ISPA = "ispa";
const ISPB = "ispb";
const TRANSIT = "transit";
const FAR = "far";
const GI0 = "GigabitEthernet0/0";
const GI1 = "GigabitEthernet0/1";
const GI2 = "GigabitEthernet0/2";
const P2P = "255.255.255.252";
const MASK = "255.255.255.0";
const MINE = "198.51.100.0";
const WEB = "192.0.2.10";
const PC_IP = "198.51.100.10";

const dev = (state: BuilderState, id: string) => getDevice(state, id)!;
const proved = (state: BuilderState, from: string, ip: string) => state.tests.some((item) => item.from === from && item.to === ip && item.ok);
const without = (state: BuilderState, a: string, b: string): BuilderState => ({
  ...state,
  cables: state.cables.filter((cable) => !((cable.a.device === a && cable.b.device === b) || (cable.a.device === b && cable.b.device === a))),
});
/** Every path the router holds for the company prefix, with the neighbour it came from. */
const heardFrom = (state: BuilderState, id: string) => bgpPaths(state, dev(state, id)).filter((path) => formatIp(path.network) === MINE && path.prefix === 24);
const mineVia = (state: BuilderState, id: string, from: string) => heardFrom(state, id).some((path) => path.fromDevice === from && path.asPath.length > 0 && path.asPath[path.asPath.length - 1] === 64500);
/** The hops a packet takes from the PC to the web server (device ids). */
const hopsTo = (state: BuilderState, from: string, ip: string) => {
  const outcome = send(state, from, parseIp(ip)!);
  return outcome.kind === "reply" ? outcome.hops.map((hop) => hop.device) : [];
};
const reachable = (state: BuilderState) => pingResult(state, "pc", parseIp(WEB)!).ok;

/** What a provider router holds that came from the company: it must be the company prefix and nothing else. */
const onlyMine = (state: BuilderState, id: string) => {
  const received = bgpPaths(state, dev(state, id)).filter((path) => path.fromDevice === EDGE);
  return received.length > 0 && received.every((path) => formatIp(path.network) === MINE && path.prefix === 24);
};

type Peer = { ip: string; remoteAs: number };
const router = (
  id: string,
  name: string,
  x: number,
  y: number,
  ifaces: Record<string, { ip: string; mask: string }>,
  asn: number,
  neighbours: Peer[],
  networks: { network: string; mask: string }[] = [],
  extra: Record<string, unknown> = {},
) => ({
  id,
  kind: "router" as const,
  name,
  x,
  y,
  routes: [],
  dyn: { bgp: { asn, neighbours, networks } },
  ifaces: Object.fromEntries(Object.entries(ifaces).map(([port, cfg]) => [port, { ...cfg, shutdown: false }])),
  ...extra,
});

export const connectToTwoInternetProviders: BuilderProject = {
  path: "network-engineering",
  module: "bgp-fundamentals",
  slug: "connect-to-two-internet-providers",
  ticket: {
    id: "NET-28001",
    title: "Connect to Two Internet Providers",
    priority: "High",
    from: "Marta Okafor, Operations Manager",
    request:
      "Last month a single provider outage took the company offline for a morning. We have a second internet link now. Tomas started the BGP configuration on EDGE-1 and stopped: the ISP-A session never comes up and ISP-B has not been started. When it works I want ISP-A to carry our traffic in normal times and ISP-B to be the backup, in both directions, and I never want us carrying one provider's traffic to the other. Please finish it and prove that we survive losing either link.",
    requirements: [
      "Bring up the BGP session with ISP-A (203.0.113.2, AS 64496). Tomas typed the AS number wrong.",
      "Configure and bring up the session with ISP-B (203.0.113.6, AS 64497).",
      "Advertise the company block 198.51.100.0/24 to both providers, with exactly the prefix and mask the routing table holds.",
      "Send each provider only 198.51.100.0/24, so the company never becomes a transit network. Use a prefix list and an outbound route map toward both.",
      "Make ISP-A the way out: raise the local preference of the routes learned from ISP-A above the default 100 with an inbound route map, and keep ISP-B's routes as the backup.",
      "Make ISP-A the way in: prepend the company AS toward ISP-B (and only ISP-B) so the far network prefers the path through ISP-A.",
      "Prove it from the office PC to the web server at 192.0.2.10, and show it still works with either provider link cut.",
    ],
  },
  facts: [
    "The company is AS 64500 with the block 198.51.100.0/24 on EDGE-1 Gi0/2 (OFFICE-PC 198.51.100.10, gateway 198.51.100.1). The address plan and AS numbers are documentation values.",
    "Links: EDGE-1 Gi0/0 203.0.113.1/30 to ISP-A (AS 64496, 203.0.113.2); EDGE-1 Gi0/1 203.0.113.5/30 to ISP-B (AS 64497, 203.0.113.6). Both providers are already configured for the company and peer with 203.0.113.1 and 203.0.113.5 as AS 64500.",
    "Beyond the providers: ISP-A reaches the far network (AS 64510) through a transit network (AS 64511). ISP-B reaches it directly. The far network hosts the web server 192.0.2.10 and also runs BGP. You cannot change the providers' side; you can read it with show ip bgp on their routers.",
    "Commands from the lessons: router bgp, neighbor <ip> remote-as <as>, network <address> mask <mask>, ip prefix-list, route-map (match ip address prefix-list, set local-preference, set as-path prepend), neighbor <ip> route-map <name> in|out, show ip bgp, show ip bgp <prefix>, show ip bgp summary, show ip bgp neighbors <ip> [advertised-routes|routes], show ip route bgp, clear ip bgp <ip> soft in|out, ping and traceroute.",
    "Best-path order (lesson 7): highest local preference, then shortest AS path, then the lowest neighbour address. Local preference steers traffic out; prepending influences traffic in.",
    "Route maps end with an implicit deny: a route that matches no sequence is dropped. This lab applies a changed route map straight away; on a real router finish with clear ip bgp <neighbor> soft in or out.",
  ],
  devices: [
    router(EDGE, "EDGE-1", 30, 50, { [GI0]: { ip: "203.0.113.1", mask: P2P }, [GI1]: { ip: "203.0.113.5", mask: P2P }, [GI2]: { ip: "198.51.100.1", mask: MASK } }, 64500, [{ ip: "203.0.113.2", remoteAs: 64469 }]),
    router(ISPA, "ISP-A", 52, 20, { [GI0]: { ip: "203.0.113.2", mask: P2P }, [GI1]: { ip: "203.0.113.9", mask: P2P } }, 64496, [
      { ip: "203.0.113.1", remoteAs: 64500 },
      { ip: "203.0.113.10", remoteAs: 64511 },
    ]),
    router(TRANSIT, "TRANSIT", 74, 20, { [GI0]: { ip: "203.0.113.10", mask: P2P }, [GI1]: { ip: "203.0.113.13", mask: P2P } }, 64511, [
      { ip: "203.0.113.9", remoteAs: 64496 },
      { ip: "203.0.113.14", remoteAs: 64510 },
    ]),
    router(ISPB, "ISP-B", 52, 80, { [GI0]: { ip: "203.0.113.6", mask: P2P }, [GI1]: { ip: "203.0.113.17", mask: P2P } }, 64497, [
      { ip: "203.0.113.5", remoteAs: 64500 },
      { ip: "203.0.113.18", remoteAs: 64510 },
    ]),
    router(FAR, "FAR-NET", 88, 50, { [GI0]: { ip: "203.0.113.14", mask: P2P }, [GI1]: { ip: "203.0.113.18", mask: P2P }, [GI2]: { ip: "192.0.2.1", mask: MASK } }, 64510, [
      { ip: "203.0.113.13", remoteAs: 64511 },
      { ip: "203.0.113.17", remoteAs: 64497 },
    ], [{ network: "192.0.2.0", mask: MASK }]),
    { id: "pc", kind: "pc" as const, name: "OFFICE-PC", x: 6, y: 50, gateway: "198.51.100.1", ifaces: { Ethernet0: { ip: PC_IP, mask: MASK } } },
    { id: "web", kind: "server" as const, name: "WEB-SERVER", x: 96, y: 82, gateway: "192.0.2.1", ifaces: { Ethernet0: { ip: WEB, mask: MASK } }, services: [{ proto: "tcp" as const, port: 80 }] },
  ],
  cables: [
    { type: "fibre", a: [EDGE, GI0], b: [ISPA, GI0] },
    { type: "fibre", a: [EDGE, GI1], b: [ISPB, GI0] },
    { type: "fibre", a: [ISPA, GI1], b: [TRANSIT, GI0] },
    { type: "fibre", a: [TRANSIT, GI1], b: [FAR, GI0] },
    { type: "fibre", a: [ISPB, GI1], b: [FAR, GI1] },
    { type: "crossover", a: [EDGE, GI2], b: ["pc", "Ethernet0"] },
    { type: "crossover", a: [FAR, GI2], b: ["web", "Ethernet0"] },
  ],
  tasks: [
    {
      id: "isp-a",
      title: "Bring up the BGP session with ISP-A: show ip bgp summary on EDGE-1 shows 203.0.113.2 with a number of prefixes, not Idle or Active",
      lesson: 6,
      check: (state) => established(state, EDGE, ISPA),
    },
    {
      id: "isp-b",
      title: "Configure the neighbour 203.0.113.6 (AS 64497) and bring up the session with ISP-B",
      lesson: 3,
      check: (state) => established(state, EDGE, ISPB),
    },
    {
      id: "advertise",
      title: "Advertise the company block: ISP-A and ISP-B both hold 198.51.100.0/24 learned from EDGE-1 (the network statement must match the routing table entry exactly)",
      lesson: 3,
      check: (state) => mineVia(state, ISPA, EDGE) && mineVia(state, ISPB, EDGE),
    },
    {
      id: "no-transit",
      title: "Do not become a transit network: each provider receives only 198.51.100.0/24 from EDGE-1 (a prefix list and an outbound route map toward both)",
      lesson: 8,
      check: (state) => {
        const edge = dev(state, EDGE);
        // Whatever the best paths happen to be today, the policy toward each provider must let only the company block out.
        const policy = ["203.0.113.2", "203.0.113.6"].every((ip) => outboundPermits(edge, ip, MINE, 24) && !outboundPermits(edge, ip, "192.0.2.0", 24) && !outboundPermits(edge, ip, "0.0.0.0", 0));
        return policy && onlyMine(state, ISPA) && onlyMine(state, ISPB);
      },
    },
    {
      id: "outbound",
      title: "Make ISP-A the way out: the best path to 192.0.2.0/24 on EDGE-1 is through ISP-A (local preference above 100 from an inbound route map), with ISP-B's path still held as the backup",
      lesson: 5,
      check: (state) => {
        const paths = bgpPaths(state, dev(state, EDGE)).filter((path) => formatIp(path.network) === "192.0.2.0" && path.prefix === 24);
        const best = bgpBestFor(state, dev(state, EDGE), "192.0.2.0", 24);
        return !!best && best.fromDevice === ISPA && best.localPrefSet && best.localPref > 100 && paths.some((path) => path.fromDevice === ISPB) && hopsTo(state, "pc", WEB).includes(ISPA);
      },
    },
    {
      id: "inbound",
      title: "Make ISP-A the way in: prepend the company AS toward ISP-B only, so the far network's best path to 198.51.100.0/24 comes through ISP-A and the transit network, with the ISP-B path still held",
      lesson: 5,
      check: (state) => {
        const best = bgpBestFor(state, dev(state, FAR), MINE, 24);
        const backup = heardFrom(state, FAR).some((path) => path.fromDevice === ISPB);
        const hops = hopsTo(state, "web", PC_IP);
        return !!best && best.fromDevice === TRANSIT && backup && hops.includes(ISPA) && !hops.includes(ISPB);
      },
    },
    {
      id: "prove",
      title: "Run a ping from OFFICE-PC to the web server (192.0.2.10) and show it goes out and comes back through ISP-A",
      lesson: 7,
      check: (state) => proved(state, "pc", WEB) && reachable(state) && hopsTo(state, "pc", WEB).includes(ISPA) && hopsTo(state, "web", PC_IP).includes(ISPA),
    },
    {
      id: "failover",
      title: "Show the company survives either provider failing: with the link to ISP-A cut, or the link to ISP-B cut, OFFICE-PC still reaches the web server (this check unplugs each in turn)",
      lesson: 4,
      check: (state) => established(state, EDGE, ISPA) && established(state, EDGE, ISPB) && reachable(without(state, EDGE, ISPA)) && reachable(without(state, EDGE, ISPB)),
    },
  ],
};
