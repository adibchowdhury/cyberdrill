import { NETWORK_STATE_VERSION } from "./types";
import type { MachineState } from "./types";
import type { RouterState } from "./router";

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
  if (state.lab === "router") {
    const router = state.router as RouterState | undefined;
    if (!router || typeof router !== "object" || !router.running || !Array.isArray(router.backups) || !router.record) return null;
    if (typeof router.mode !== "string" || typeof router.rsaKey !== "boolean" || !Array.isArray(router.running.users)) return null;
    if (!Array.isArray(state.history.r1)) return null;
    return { ...state, findings: {}, layersArp: [], addresses: {} };
  }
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
