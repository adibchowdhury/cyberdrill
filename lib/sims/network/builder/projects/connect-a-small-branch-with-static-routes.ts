import { parseIp } from "../../addressing";
import { pingResult } from "../sim";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Connect a Small Branch with Static Routes. The Eastside branch router BR1 was set up in a hurry. Headquarters has
 * no route back to the branch LAN, so pings die on the way home; BR1 reaches only one of the two headquarters
 * networks, one route at a time; and the two default routes both have the default distance of 1, so the mobile backup
 * link is used as often as the main internet link. The learner fixes the return route, replaces the per-network
 * routes with one summary, makes the main link the default route, turns the mobile link into a floating static route,
 * and proves the branch survives the loss of the main internet cable.
 */

const BR = "br1";
const HQ = "hqrtr";
const ISP = "isp";
const MAIN = "GigabitEthernet0/1";
const GI0 = "GigabitEthernet0/0";
const GI1 = "GigabitEthernet0/1";
const GI2 = "GigabitEthernet0/2";
const SE = "Serial0/0/0";

const FILE = "10.1.0.30";
const APP = "10.1.1.20";
const WEB = "192.0.2.10";
const MAIN_GW = "203.0.113.1";
const BACKUP_GW = "198.51.100.1";
const HQ_LINK = "10.255.0.1";

const dev = (state: BuilderState, id: string): BDevice => state.devices.find((device) => device.id === id)!;
const distance = (route: BDevice["routes"][number]) => route.distance ?? 1;
const isDefault = (route: BDevice["routes"][number]) => route.network === "0.0.0.0" && route.mask === "0.0.0.0";

/** The ping from `from` to `target` was run in the simulator and works in the network as it is now. */
const proves = (state: BuilderState, from: string, target: string) => {
  const dst = parseIp(target)!;
  return state.tests.some((item) => item.from === from && item.to === target && item.ok) && pingResult(state, from, dst).ok;
};

/** The main internet cable (BR1 Gi0/1) is unplugged. */
const withoutMainLink = (state: BuilderState): BuilderState => ({
  ...state,
  cables: state.cables.filter((cable) => !((cable.a.device === BR && cable.a.port === MAIN) || (cable.b.device === BR && cable.b.port === MAIN))),
});

const router = (
  id: string,
  name: string,
  x: number,
  y: number,
  ifaces: Record<string, { ip: string; mask: string }>,
  routes: BDevice["routes"] = [],
) => ({
  id,
  kind: "router" as const,
  name,
  x,
  y,
  routes,
  ifaces: Object.fromEntries(Object.entries(ifaces).map(([port, cfg]) => [port, { ...cfg, shutdown: false }])),
});

const host = (id: string, kind: "pc" | "server", name: string, x: number, y: number, ip: string, mask: string, gateway: string) => ({
  id,
  kind,
  name,
  x,
  y,
  gateway,
  ifaces: { Ethernet0: { ip, mask } },
});

export const connectASmallBranchWithStaticRoutes: BuilderProject = {
  path: "network-engineering",
  module: "static-routing",
  slug: "connect-a-small-branch-with-static-routes",
  ticket: {
    id: "NET-23001",
    title: "Connect a Small Branch with Static Routes",
    priority: "High",
    from: "Tomas Reyes, network engineer",
    request:
      "The new Eastside branch opens on Monday with one LAN, a private line to headquarters, a main internet link and a mobile backup link. I set up the branch router BR1 in a hurry. Branch PCs cannot reach headquarters, and last week's test showed both internet links carrying traffic when we wanted the mobile link kept for failure. Please fix the routing on BR1 and HQ-RTR, then prove the branch reaches headquarters and the internet, and still reaches the internet if the main link is cut.",
    requirements: [
      "Make the branch LAN, 10.30.5.0/24, reachable from headquarters, so that replies to branch pings come home.",
      "Replace BR1's routes to individual headquarters networks with one summary route that covers 10.1.0.0 to 10.1.3.255.",
      "Make the main internet link BR1's default route, and the mobile link a floating static route that is used only when the main link is down.",
      "Prove with pings from PC-BR that the file server, the app server and the internet all answer, and that the internet still answers with the main cable unplugged.",
    ],
  },
  facts: [
    "Branch LAN 10.30.5.0/24: PC-BR 10.30.5.20, gateway BR1 10.30.5.1 (Gi0/0). Private line to headquarters: BR1 Se0/0/0 10.255.0.2/30 and HQ-RTR Se0/0/0 10.255.0.1/30.",
    "Main internet link: BR1 Gi0/1 203.0.113.2/30 to the provider's router at 203.0.113.1. Mobile backup link: BR1 Gi0/2 198.51.100.2/30 to the same provider at 198.51.100.1. The provider already has routes back to the branch over both links.",
    "Headquarters networks: 10.1.0.0/24 (FILE at 10.1.0.30, on HQ-RTR Gi0/0) and 10.1.1.0/24 (APP at 10.1.1.20, on HQ-RTR Gi0/1). The plan reserves 10.1.0.0 to 10.1.3.255 for headquarters (10.1.2.0/24 and 10.1.3.0/24 are not in use yet).",
    "The internet is the web server at 192.0.2.10 behind the provider. Today Tomas typed one route to 10.1.0.0/24 and two default routes on BR1.",
    "Commands from the lessons: show ip route, show ip route static, show ip route <address>, show running-config, ip route <network> <mask> <next hop> [distance], no ip route <network> <mask> <next hop> [distance], ping, traceroute.",
    "A route to the same network with a higher administrative distance is installed only when the better route is gone. Static routes default to distance 1.",
    "This lab does not cover a provider router that dies while the cable stays up. Lesson 6 covers tracking for that case.",
  ],
  devices: [
    host("pcbr", "pc", "PC-BR", 8, 50, "10.30.5.20", "255.255.255.0", "10.30.5.1"),
    router(
      BR,
      "BR1",
      32,
      50,
      { [GI0]: { ip: "10.30.5.1", mask: "255.255.255.0" }, [GI1]: { ip: "203.0.113.2", mask: "255.255.255.252" }, [GI2]: { ip: "198.51.100.2", mask: "255.255.255.252" }, [SE]: { ip: "10.255.0.2", mask: "255.255.255.252" } },
      [
        { network: "10.1.0.0", mask: "255.255.255.0", next: HQ_LINK },
        { network: "0.0.0.0", mask: "0.0.0.0", next: MAIN_GW },
        { network: "0.0.0.0", mask: "0.0.0.0", next: BACKUP_GW },
      ],
    ),
    router(HQ, "HQ-RTR", 62, 18, { [SE]: { ip: HQ_LINK, mask: "255.255.255.252" }, [GI0]: { ip: "10.1.0.1", mask: "255.255.255.0" }, [GI1]: { ip: "10.1.1.1", mask: "255.255.255.0" } }),
    host("file", "server", "FILE", 90, 8, FILE, "255.255.255.0", "10.1.0.1"),
    host("app", "server", "APP", 90, 30, APP, "255.255.255.0", "10.1.1.1"),
    router(
      ISP,
      "ISP",
      62,
      82,
      { [GI0]: { ip: MAIN_GW, mask: "255.255.255.252" }, [GI1]: { ip: BACKUP_GW, mask: "255.255.255.252" }, [GI2]: { ip: "192.0.2.1", mask: "255.255.255.0" } },
      [
        { network: "10.30.5.0", mask: "255.255.255.0", next: "203.0.113.2" },
        { network: "10.30.5.0", mask: "255.255.255.0", next: "198.51.100.2", distance: 250 },
      ],
    ),
    host("web", "server", "WEB", 90, 82, WEB, "255.255.255.0", "192.0.2.1"),
  ],
  cables: [
    { type: "crossover", a: ["pcbr", "Ethernet0"], b: [BR, GI0] },
    { type: "serial", a: [BR, SE], b: [HQ, SE] },
    { type: "crossover", a: [BR, GI1], b: [ISP, GI0] },
    { type: "crossover", a: [BR, GI2], b: [ISP, GI1] },
    { type: "crossover", a: [HQ, GI0], b: ["file", "Ethernet0"] },
    { type: "crossover", a: [HQ, GI1], b: ["app", "Ethernet0"] },
    { type: "crossover", a: [ISP, GI2], b: ["web", "Ethernet0"] },
  ],
  tasks: [
    {
      id: "return",
      title: "Give HQ-RTR a route back to the branch LAN, 10.30.5.0/24, through BR1's end of the private line (10.255.0.2), so FILE can answer 10.30.5.20",
      lesson: 1,
      check: (state) => dev(state, HQ).routes.some((route) => route.network === "10.30.5.0" && route.mask === "255.255.255.0" && route.next === "10.255.0.2") && pingResult(state, "file", parseIp("10.30.5.20")!).ok,
    },
    {
      id: "summary",
      title: "On BR1, replace the route to 10.1.0.0/24 with one summary route, 10.1.0.0 255.255.252.0, through 10.255.0.1: no other route to headquarters is left",
      lesson: 4,
      check: (state) => {
        const toHq = dev(state, BR).routes.filter((route) => route.next === HQ_LINK);
        return toHq.length === 1 && toHq[0].network === "10.1.0.0" && toHq[0].mask === "255.255.252.0" && distance(toHq[0]) === 1;
      },
    },
    {
      id: "default",
      title: "Make the main internet link BR1's one default route at the normal distance: 0.0.0.0 0.0.0.0 via 203.0.113.1",
      lesson: 2,
      check: (state) => {
        const defaults = dev(state, BR).routes.filter(isDefault).filter((route) => distance(route) === 1);
        return defaults.length === 1 && defaults[0].next === MAIN_GW;
      },
    },
    {
      id: "floating",
      title: "Keep the mobile link as a floating static route: a default route via 198.51.100.1 with a distance higher than 1 (the lessons use 250)",
      lesson: 3,
      check: (state) => dev(state, BR).routes.some((route) => isDefault(route) && route.next === BACKUP_GW && distance(route) > 1 && distance(route) < 255),
    },
    {
      id: "hq",
      title: "Verify with pings from PC-BR: FILE at 10.1.0.30 and APP at 10.1.1.20 both answer",
      lesson: 5,
      check: (state) => proves(state, "pcbr", FILE) && proves(state, "pcbr", APP),
    },
    {
      id: "internet",
      title: "Verify with a ping from PC-BR that the web server at 192.0.2.10 answers over the main link, with only one default route at distance 1",
      lesson: 2,
      check: (state) => {
        const br = dev(state, BR);
        return br.routes.filter(isDefault).filter((route) => distance(route) === 1).length === 1 && proves(state, "pcbr", WEB);
      },
    },
    {
      id: "failover",
      title: "Show the branch survives losing the main internet cable: with BR1 Gi0/1 unplugged, PC-BR still reaches the web server (this check unplugs it for you), while the main link stays the preferred default",
      lesson: 3,
      check: (state) => {
        const br = dev(state, BR);
        const floating = br.routes.some((route) => isDefault(route) && route.next === BACKUP_GW && distance(route) > 1 && distance(route) < 255);
        const preferred = br.routes.some((route) => isDefault(route) && route.next === MAIN_GW && distance(route) === 1);
        return floating && preferred && pingResult(withoutMainLink(state), "pcbr", parseIp(WEB)!).ok && pingResult(state, "pcbr", parseIp(WEB)!).ok;
      },
    },
  ],
};
