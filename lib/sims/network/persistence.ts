import { NETWORK_STATE_VERSION } from "./types";
import type { MachineState } from "./types";

/** Key under which a learner's lab is saved. The path is in the key so paths never share state. */
export function networkStorageKey(owner: string, project: string) {
  return `cyberdrill:sims:network-engineering:${owner}:${project}:v${NETWORK_STATE_VERSION}`;
}

export function acceptSavedNetwork(value: unknown): MachineState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as MachineState;
  if (state.version !== NETWORK_STATE_VERSION) return null;
  if (!state.switchSession || typeof state.switchSession.mode !== "string") return null;
  if (!state.ports || typeof state.ports !== "object" || !Array.isArray(state.log) || !Array.isArray(state.arpCache)) return null;
  if (!state.history || typeof state.history !== "object" || !state.ticket) return null;
  // Saves from before the labs existed have no lab field: they are the flat office.
  if (state.lab === "addressing") {
    const addresses = state.addresses;
    if (!addresses || typeof addresses !== "object" || !Array.isArray(state.history["pc-a"])) return null;
    for (const entry of Object.values(addresses)) {
      if (!entry || typeof entry.ip !== "string" || typeof entry.mask !== "string" || typeof entry.gateway !== "string") return null;
    }
    return { ...state, lab: "addressing", findings: {}, layersArp: [] };
  }
  if (state.lab === "dns") {
    const dns = state.dns;
    if (!dns || !Array.isArray(dns.forwarders) || !Array.isArray(dns.added) || !Array.isArray(dns.clientCache) || !Array.isArray(dns.serverCache)) return null;
    if (!dns.forwarders.every((item) => typeof item === "string") || !dns.serverCache.every((item) => typeof item === "string")) return null;
    if (!dns.added.every((item) => item && typeof item.name === "string" && typeof item.ip === "string")) return null;
    if (!dns.clientCache.every((item) => item && typeof item.name === "string" && typeof item.ip === "string" && typeof item.ttl === "number" && (item.status === "ok" || item.status === "nxdomain"))) return null;
    if (!Array.isArray(state.history["pc-a"]) || !Array.isArray(state.history["dns1"])) return null;
    return { ...state, lab: "dns", findings: {}, layersArp: [], addresses: {} };
  }
  if (state.lab === "dhcp") {
    const dhcp = state.dhcp;
    if (!dhcp || typeof dhcp.authorized !== "boolean" || !Array.isArray(dhcp.scopes) || !Array.isArray(dhcp.leases)) return null;
    if (!dhcp.helpers || typeof dhcp.helpers !== "object" || !Object.values(dhcp.helpers).every((list) => Array.isArray(list) && list.every((item) => typeof item === "string"))) return null;
    if (!dhcp.session || !["user", "privileged", "config", "config-subif"].includes(dhcp.session.mode)) return null;
    const options = dhcp.serverOptions;
    if (!options || !Array.isArray(options.router) || !Array.isArray(options.dns) || typeof options.domain !== "string") return null;
    for (const scope of dhcp.scopes) {
      const text = [scope?.id, scope?.name, scope?.start, scope?.end, scope?.mask];
      if (!scope || !text.every((item) => typeof item === "string") || typeof scope.leaseSeconds !== "number") return null;
      if (!Array.isArray(scope.exclusions) || !Array.isArray(scope.reservations) || !scope.options || !Array.isArray(scope.options.router) || !Array.isArray(scope.options.dns) || typeof scope.options.domain !== "string") return null;
    }
    if (!dhcp.leases.every((item) => item && typeof item.ip === "string" && typeof item.scopeId === "string" && typeof item.mac === "string")) return null;
    if (dhcp.client !== null && (!dhcp.client || typeof dhcp.client.ip !== "string" || !Array.isArray(dhcp.client.dns))) return null;
    if (!["pc-f3", "dhcp1", "r1"].every((id) => Array.isArray(state.history[id]))) return null;
    return { ...state, lab: "dhcp", findings: {}, layersArp: [], addresses: {} };
  }
  if (state.lab === "nat") {
    const nat = state.nat;
    if (!nat || typeof nat !== "object" || !nat.roles || !nat.acls || !Array.isArray(nat.rules) || !Array.isArray(nat.dynamic) || !Array.isArray(nat.checks)) return null;
    if (typeof nat.hits !== "number" || typeof nat.misses !== "number" || typeof nat.nextPort !== "number" || !Array.isArray(state.history["gw1"])) return null;
    return { ...state, lab: "nat", findings: {}, layersArp: [], addresses: {} };
  }
  if (state.lab === "mgmt") {
    const mgmt = state.mgmt;
    if (!mgmt || typeof mgmt !== "object" || typeof mgmt.elapsed !== "number" || !mgmt.tz || typeof mgmt.tz.name !== "string" || typeof mgmt.tz.hours !== "number") return null;
    if (!Array.isArray(mgmt.ntpServers) || !Array.isArray(mgmt.logHosts) || !Array.isArray(mgmt.buffer) || !Array.isArray(mgmt.server) || !Array.isArray(mgmt.checks)) return null;
    if (typeof mgmt.trap !== "number" || typeof mgmt.timestamps !== "string" || typeof mgmt.corrected !== "boolean" || !Array.isArray(state.history["rtr1"])) return null;
    return { ...state, lab: "mgmt", findings: {}, layersArp: [], addresses: {} };
  }
  if (state.lab === "device") {
    const device = state.device;
    const cfg = (value: unknown) => Boolean(value) && typeof value === "object" && typeof (value as { hostname?: unknown }).hostname === "string" && Array.isArray((value as { users?: unknown }).users);
    if (!device || typeof device !== "object" || !cfg(device.running) || !cfg(device.startup) || !Array.isArray(device.backups) || !Array.isArray(device.checks)) return null;
    if (!Array.isArray(state.history["r1"])) return null;
    return { ...state, lab: "device", findings: {}, layersArp: [], addresses: {} };
  }
  if (state.lab === "switch") {
    const sw = state.sw;
    const cfg = (value: unknown) => {
      const item = value as { hostname?: unknown; users?: unknown; vty?: unknown; ports?: unknown; svis?: unknown } | null;
      return Boolean(item) && typeof item!.hostname === "string" && Array.isArray(item!.users) && Array.isArray(item!.vty) && item!.vty.length === 16 && Boolean(item!.ports) && typeof item!.ports === "object" && Boolean(item!.svis) && typeof item!.svis === "object";
    };
    if (!sw || typeof sw !== "object" || !cfg(sw.running) || !cfg(sw.startup) || !Array.isArray(sw.vlans) || !Array.isArray(sw.errdisabled) || !Array.isArray(sw.log) || !Array.isArray(sw.checks) || !Array.isArray(sw.arped)) return null;
    if (typeof sw.sec !== "number" || !sw.counters || typeof sw.counters !== "object") return null;
    if (!Array.isArray(state.history["sw2"]) || !Array.isArray(state.history["admin-pc"])) return null;
    return { ...state, lab: "switch", findings: {}, layersArp: [], addresses: {} };
  }
  if (!Array.isArray(state.history.sw1)) return null;
  const lab = state.lab === "layers" ? "layers" : "slow-flat";
  return { ...state, lab, addresses: {}, findings: state.findings && typeof state.findings === "object" ? state.findings : {}, layersArp: Array.isArray(state.layersArp) ? state.layersArp : [] };
}

export function serializeNetwork(state: MachineState) {
  return JSON.stringify(state);
}

export function parseNetwork(raw: string | null) {
  if (!raw) return null;
  try {
    return acceptSavedNetwork(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** The signed-in learner's id, read from the Supabase session in the browser, or "guest". */
export function networkOwnerId() {
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index) ?? "";
      if (!/^sb-.+-auth-token$/.test(key)) continue;
      const parsed = JSON.parse(localStorage.getItem(key) || "null") as { user?: { id?: string } };
      if (typeof parsed?.user?.id === "string" && parsed.user.id) return parsed.user.id;
    }
  } catch {
    return "guest";
  }
  return "guest";
}
