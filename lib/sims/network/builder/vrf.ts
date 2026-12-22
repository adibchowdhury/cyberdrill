import { formatIp, networkOf, parseIp, prefixOf } from "../addressing";
import { shortPort } from "./catalog";
import { addressed, linkUp } from "./sim";
import type { BDevice, BuilderState, Route } from "./types";

/**
 * VRF-lite on routers: named routing tables, each with its own interfaces and static routes. An interface is in
 * one table (`vrf forwarding`); a packet that arrives on it is looked up only in that table. The routing in
 * `sim.ts` does the forwarding; this file keeps the VRF configuration and prints it the way IOS does.
 */

export const vrfsOf = (device: BDevice) => device.vrfs ?? [];

export const hasVrf = (device: BDevice, name: string) => vrfsOf(device).includes(name);

/** `vrf definition NAME` creates the VRF if it is new. */
export function defineVrf(device: BDevice, name: string): BDevice {
  return hasVrf(device, name) ? device : { ...device, vrfs: [...vrfsOf(device), name] };
}

/** `no vrf definition NAME`: the VRF, its static routes and the addresses of its interfaces go. */
export function removeVrf(device: BDevice, name: string): BDevice {
  const ifaces = Object.fromEntries(
    Object.entries(device.ifaces).map(([port, cfg]) => [port, cfg.vrf === name ? { ...cfg, vrf: undefined, ip: "", mask: "" } : cfg]),
  );
  return { ...device, vrfs: vrfsOf(device).filter((item) => item !== name), vrfRoutes: (device.vrfRoutes ?? []).filter((route) => route.vrf !== name), ifaces };
}

/** `ip route vrf NAME <network> <mask> [<interface>] <next hop> [global]`: the same network, mask and next hop is one route. */
export function addVrfRoute(device: BDevice, route: Route): BDevice {
  const others = (device.vrfRoutes ?? []).filter((item) => !(item.vrf === route.vrf && item.network === route.network && item.mask === route.mask && item.next === route.next));
  return { ...device, vrfRoutes: [...others, route] };
}

export function removeVrfRoute(device: BDevice, vrf: string, network: string, mask: string, next: string): BDevice {
  return { ...device, vrfRoutes: (device.vrfRoutes ?? []).filter((item) => !(item.vrf === vrf && item.network === network && item.mask === mask && item.next === next)) };
}

/** True when a route's exit is usable: its named interface has a link, or its next hop is on a connected network of the table it resolves in. */
function installable(state: BuilderState, device: BDevice, route: Route, table: string | undefined): boolean {
  if (route.port) return linkUp(state, { device: device.id, port: route.port });
  const next = parseIp(route.next);
  if (next === null) return false;
  const resolve = route.global ? undefined : table;
  return addressed(device).some((owner) => owner.vrf === resolve && linkUp(state, { device: device.id, port: owner.port }) && networkOf(next, owner.prefix) === networkOf(owner.ip, owner.prefix));
}

/** Static routes of the global table that belong in `show ip route`. */
export const installedGlobalRoutes = (state: BuilderState, device: BDevice) => device.routes.filter((route) => installable(state, device, route, undefined));

const key = (route: Route) => `${route.network}/${prefixOf(route.mask) ?? 0}`;

function entries(state: BuilderState, device: BDevice, vrf: string) {
  const live = addressed(device).filter((owner) => owner.vrf === vrf && linkUp(state, { device: device.id, port: owner.port }));
  const usable = (device.vrfRoutes ?? []).filter((route) => route.vrf === vrf && installable(state, device, route, vrf));
  const best = new Map<string, number>();
  for (const route of usable) best.set(key(route), Math.min(best.get(key(route)) ?? 255, route.distance ?? 1));
  const installed = usable.filter((route) => (route.distance ?? 1) === best.get(key(route)));
  return { live, installed };
}

const routeLine = (route: Route) => {
  const star = route.network === "0.0.0.0" && route.mask === "0.0.0.0" ? "S*  " : "S   ";
  return `${star} ${key(route)} [${route.distance ?? 1}/0] via ${route.next}${route.port ? `, ${route.port}` : ""}`;
};

const noVrf = (name: string) => `% VRF ${name} not configured\n`;

/** `show ip route vrf NAME`, and with an address the route that would carry it. */
export function showIpRouteVrf(state: BuilderState, device: BDevice, name: string, target?: string): string {
  if (!hasVrf(device, name)) return noVrf(name);
  const { live, installed } = entries(state, device, name);
  const connected = live.map((owner) => ({ text: `C    ${formatIp(networkOf(owner.ip, owner.prefix))}/${owner.prefix} is directly connected, ${owner.port}`, net: networkOf(owner.ip, owner.prefix), prefix: owner.prefix, how: "connected" }));
  const statics = installed.map((route) => ({ text: routeLine(route), net: parseIp(route.network)!, prefix: prefixOf(route.mask) ?? 0, how: "static" }));
  const all = [...connected, ...statics];
  if (target !== undefined) {
    const ip = parseIp(target)!;
    const hit = all.filter((item) => networkOf(ip, item.prefix) === networkOf(item.net, item.prefix)).sort((x, y) => y.prefix - x.prefix)[0];
    if (!hit) return "% Network not in table\n";
    return `Routing entry for ${formatIp(hit.net)}/${hit.prefix}\n  Known via "${hit.how}"\n${hit.text}\n`;
  }
  const gateway = installed.find((route) => route.network === "0.0.0.0" && route.mask === "0.0.0.0");
  const rows = ["Codes: C - connected, S - static", "", `Gateway of last resort is ${gateway ? `${gateway.next} to network 0.0.0.0` : "not set"}`, ""];
  for (const item of all) rows.push(item.text);
  return `${rows.join("\n")}\n`;
}

/** `show vrf` (and `show ip vrf`). */
export function showVrf(device: BDevice): string {
  const names = vrfsOf(device);
  if (!names.length) return "";
  const rows = ["  Name                             Default RD            Protocols   Interfaces"];
  for (const name of names) {
    const ports = Object.entries(device.ifaces).filter(([, cfg]) => cfg.vrf === name).map(([port]) => shortPort(port));
    rows.push(`  ${name.padEnd(32)} <not set>             ipv4        ${ports.join(", ")}`);
  }
  return `${rows.join("\n")}\n`;
}

/** `show ip vrf interfaces`. */
export function showIpVrfInterfaces(state: BuilderState, device: BDevice): string {
  const rows = ["Interface              IP-Address      VRF                              Protocol"];
  for (const [port, cfg] of Object.entries(device.ifaces)) {
    if (!cfg.vrf) continue;
    const ip = parseIp(cfg.ip) !== null ? cfg.ip : "unassigned";
    rows.push(`${shortPort(port).padEnd(22)} ${ip.padEnd(15)} ${cfg.vrf.padEnd(32)} ${!cfg.shutdown && linkUp(state, { device: device.id, port }) ? "up" : "down"}`);
  }
  return `${rows.join("\n")}\n`;
}

/** The `vrf definition` blocks of the running configuration. */
export function vrfConfigLines(device: BDevice): string[] {
  return vrfsOf(device).flatMap((name) => [`vrf definition ${name}`, " address-family ipv4", " exit-address-family", "!"]);
}

/** The `ip route vrf` lines of the running configuration. */
export function vrfRouteLines(device: BDevice): string[] {
  return (device.vrfRoutes ?? []).map((route) => `ip route vrf ${route.vrf} ${route.network} ${route.mask}${route.port ? ` ${route.port}` : ""} ${route.next}${route.global ? " global" : ""}`);
}
