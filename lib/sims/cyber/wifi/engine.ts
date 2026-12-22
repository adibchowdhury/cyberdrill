import { ALERTS, PORTS, QUESTIONS, RADIUS_SERVERS, ROGUE_CLIENTS, ROGUE_PORT, SCAN } from "./scenario";
import { WIFI_STATE_VERSION, WIFI_TABS } from "./types";
import type { Eap, SecurityMode, WifiAction, WifiProject, WifiState } from "./types";

export const PROJECT_SLUG = "secure-the-office-wi-fi";

const MODES: SecurityMode[] = ["open", "tkip", "wpa2-psk", "wpa3-psk", "wpa2-ent", "wpa3-ent"];
export const isEnterprise = (mode: SecurityMode) => mode === "wpa2-ent" || mode === "wpa3-ent";

/** What a staff laptop experiences when it joins the staff SSID with the settings as they are now. */
export type Join = { ok: boolean; risk: string[]; note: string };

export function staffJoin(state: WifiState): Join {
  const { staff, radius } = state;
  const risk: string[] = [];
  if (staff.mode === "open") return { ok: true, risk: ["no encryption, anyone in range can read the traffic"], note: "Joined an open network" };
  if (staff.mode === "tkip") risk.push("TKIP is deprecated and broken");
  if (staff.wps) risk.push("WPS PIN pairing is switched on");
  if (staff.pmf !== "required") risk.push(staff.pmf === "off" ? "management frames are not protected" : "PMF is optional, so forged disconnects can still work on some clients");
  if (!isEnterprise(staff.mode)) {
    risk.push("one shared passphrase: it cannot be revoked for one person");
    if (staff.mode === "wpa2-psk") risk.push("a captured handshake can be guessed offline");
    return { ok: true, risk, note: `Joined with the shared passphrase (${staff.mode === "wpa3-psk" ? "WPA3-Personal" : staff.mode === "tkip" ? "WPA/TKIP" : "WPA2-Personal"})` };
  }
  if (!staff.eap) return { ok: false, risk, note: "Enterprise mode has no EAP method chosen, so no laptop can log in" };
  if (radius.servers.length === 0) return { ok: false, risk, note: "No RADIUS server is configured, so the AP has nobody to ask" };
  if (staff.eap !== "tls") {
    if (!radius.validate && radius.acceptAny) risk.push("laptops accept any server certificate: a fake AP can collect passwords");
    else if (!radius.validate) risk.push("laptops are not told which server to trust");
    risk.push("a stolen password is enough to join; EAP-TLS needs a certificate instead");
  } else if (!radius.validate) {
    risk.push("laptops are not told which server certificate to trust");
  }
  if (radius.servers.length === 1) risk.push("only one RADIUS server: if it fails nobody can join");
  if (radius.secret === "same") risk.push("one RADIUS shared secret on every AP, never changed");
  return { ok: true, risk, note: `Joined with 802.1X (${staff.mode === "wpa3-ent" ? "WPA3-Enterprise" : "WPA2-Enterprise"}, ${staff.eap === "tls" ? "EAP-TLS" : staff.eap === "peap" ? "PEAP" : "EAP-TTLS"})` };
}

export function staffModeRight(state: WifiState) {
  const { staff } = state;
  return staff.mode === "wpa3-ent" && staff.pmf === "required" && !staff.wps;
}

export function radiusRight(state: WifiState) {
  const { staff, radius } = state;
  return isEnterprise(staff.mode) && staff.eap === "tls" && radius.servers.length === RADIUS_SERVERS.length && radius.validate && !radius.acceptAny && radius.secret === "unique" && radius.logs;
}

export function scanRight(state: WifiState) {
  return SCAN.every((row) => state.classes[row.bssid] === row.answer);
}

/** The response runs in lesson order: lock the port, find and remove the device, then review who connected to it. */
export function rogueRight(state: WifiState) {
  const { response } = state;
  const expected = ROGUE_CLIENTS.filter((client) => client.connected).map((client) => client.id).sort();
  return (
    state.classes[SCAN[2].bssid] === "rogue" &&
    response.shut.length === 1 &&
    response.shut[0] === ROGUE_PORT &&
    response.removed &&
    JSON.stringify([...response.reset].sort()) === JSON.stringify(expected)
  );
}

export type Reach = { id: string; ok: boolean; why: string };

/** What a guest device can reach, given the guest network as built. A firewall rule cannot separate devices on the same VLAN. */
export function guestReach(state: WifiState): Reach[] {
  const guest = state.guest;
  const sameVlan = guest.vlan === 10;
  const off = (why: string): Reach[] => ["internet", "server", "printer", "ap", "guest"].map((id) => ({ id, ok: false, why }));
  if (!guest.created) return off("Guest-WiFi does not exist yet");
  const internal = (rule: "allow" | "deny") => (sameVlan ? { ok: true, why: "Same VLAN as staff: no firewall sits between them" } : rule === "allow" ? { ok: true, why: "Firewall rule allows it" } : { ok: false, why: "Blocked by the firewall" });
  const server = internal(guest.internal);
  const mgmt = internal(guest.mgmt);
  return [
    { id: "internet", ...(guest.internet === "allow" ? { ok: true, why: "Allowed to the internet" } : { ok: false, why: "Internet is blocked" }) },
    { id: "server", ...server },
    { id: "printer", ...server },
    { id: "ap", ...mgmt },
    { id: "guest", ...(guest.isolation ? { ok: false, why: "Client isolation is on" } : { ok: true, why: "Guest devices can reach each other" }) },
  ];
}

export function guestRight(state: WifiState) {
  const guest = state.guest;
  if (!guest.created || guest.vlan !== 30 || guest.subnet !== "198.51.100.0/24" || guest.security !== "voucher" || !guest.isolation || guest.sessionHours !== 4) return false;
  const reach = Object.fromEntries(guestReach(state).map((item) => [item.id, item.ok]));
  return reach.internet === true && !reach.server && !reach.printer && !reach.ap && !reach.guest;
}

export function alertsRight(state: WifiState) {
  const settings = state.alerts;
  if (!settings.wips || !settings.rogueReport || !settings.wiredChecks || settings.hideSsid || settings.macFilter) return false;
  return ALERTS.every((alert) => settings.alerts.includes(alert.id) === alert.wanted);
}

export function questionsRight(state: WifiState) {
  return QUESTIONS.every((item) => state.answers[item.id] === item.answer);
}

export function initialWifiState(): WifiState {
  return {
    version: WIFI_STATE_VERSION,
    project: PROJECT_SLUG,
    tab: "ssids",
    viewed: ["ssids"],
    staff: { mode: "wpa2-psk", pmf: "optional", wps: true, eap: "" },
    radius: { servers: [], validate: false, acceptAny: true, secret: "same", logs: false },
    classes: Object.fromEntries(SCAN.map((row) => [row.bssid, ""])),
    response: { shut: [], removed: false, reset: [] },
    guest: { created: false, vlan: 10, subnet: "", security: "open", isolation: false, sessionHours: 0, internet: "allow", internal: "allow", mgmt: "allow" },
    alerts: { wips: false, rogueReport: false, wiredChecks: false, hideSsid: true, macFilter: true, alerts: [] },
    answers: {},
    completedAt: null,
  };
}

const pick = <T,>(value: unknown, allowed: readonly T[]): value is T => allowed.includes(value as T);
const toggle = (list: string[], id: string, value: boolean) => (value ? (list.includes(id) ? list : [...list, id]) : list.filter((item) => item !== id));

export function applyAction(project: WifiProject, state: WifiState, action: WifiAction): WifiState {
  switch (action.type) {
    case "tab.open":
      if (!WIFI_TABS.includes(action.tab)) return state;
      return { ...state, tab: action.tab, viewed: state.viewed.includes(action.tab) ? state.viewed : [...state.viewed, action.tab] };
    case "staff.set": {
      const s = action.settings;
      const next = { ...state.staff };
      if (pick(s.mode, MODES)) next.mode = s.mode;
      if (pick(s.pmf, ["off", "optional", "required"] as const)) next.pmf = s.pmf;
      if (typeof s.wps === "boolean") next.wps = s.wps;
      if (pick<Eap>(s.eap, ["", "peap", "ttls", "tls"])) next.eap = s.eap;
      // WPA3 requires protected management frames, so the controller will not accept anything weaker.
      if ((next.mode === "wpa3-ent" || next.mode === "wpa3-psk") && next.pmf !== "required") next.pmf = "required";
      return { ...state, staff: next };
    }
    case "radius.server":
      if (!RADIUS_SERVERS.some((server) => server.id === action.id)) return state;
      return { ...state, radius: { ...state.radius, servers: toggle(state.radius.servers, action.id, action.value) } };
    case "radius.set": {
      const s = action.settings;
      const next = { ...state.radius };
      if (typeof s.validate === "boolean") next.validate = s.validate;
      if (typeof s.acceptAny === "boolean") next.acceptAny = s.acceptAny;
      if (pick(s.secret, ["same", "unique"] as const)) next.secret = s.secret;
      if (typeof s.logs === "boolean") next.logs = s.logs;
      // Naming a trusted server and accepting any certificate contradict each other; the last choice wins.
      if (s.validate === true && s.acceptAny === undefined) next.acceptAny = false;
      if (s.acceptAny === true && s.validate === undefined) next.validate = false;
      return { ...state, radius: next };
    }
    case "scan.classify":
      if (!SCAN.some((row) => row.bssid === action.bssid) || !pick(action.value, ["", "approved", "twin", "rogue", "neighbour"] as const)) return state;
      return { ...state, classes: { ...state.classes, [action.bssid]: action.value } };
    case "port.shut":
      if (!PORTS.some((item) => item.port === action.port)) return state;
      // Bringing the rogue port back up undoes the removal and the review that depended on it.
      if (!action.value && action.port === ROGUE_PORT) return { ...state, response: { shut: toggle(state.response.shut, action.port, false), removed: false, reset: [] } };
      return { ...state, response: { ...state.response, shut: toggle(state.response.shut, action.port, action.value) } };
    case "rogue.remove":
      return state.response.shut.includes(ROGUE_PORT) ? { ...state, response: { ...state.response, removed: true } } : state;
    case "rogue.reset":
      if (!state.response.removed || !ROGUE_CLIENTS.some((client) => client.id === action.user)) return state;
      return { ...state, response: { ...state.response, reset: toggle(state.response.reset, action.user, action.value) } };
    case "guest.set": {
      const s = action.settings;
      const next = { ...state.guest };
      if (typeof s.created === "boolean") next.created = s.created;
      if (pick(s.vlan, [10, 30] as const)) next.vlan = s.vlan;
      if (pick(s.subnet, ["", "198.51.100.0/24", "192.0.2.0/24"] as const)) next.subnet = s.subnet;
      if (pick(s.security, ["open", "voucher"] as const)) next.security = s.security;
      if (typeof s.isolation === "boolean") next.isolation = s.isolation;
      if (pick(s.sessionHours, [0, 4, 24] as const)) next.sessionHours = s.sessionHours;
      for (const key of ["internet", "internal", "mgmt"] as const) {
        const value = s[key];
        if (pick(value, ["allow", "deny"] as const)) next[key] = value;
      }
      return { ...state, guest: next };
    }
    case "alerts.set": {
      const s = action.settings;
      const next = { ...state.alerts };
      for (const key of ["wips", "rogueReport", "wiredChecks", "hideSsid", "macFilter"] as const) {
        if (typeof s[key] === "boolean") next[key] = s[key];
      }
      return { ...state, alerts: next };
    }
    case "alerts.rule":
      if (!ALERTS.some((alert) => alert.id === action.id)) return state;
      return { ...state, alerts: { ...state.alerts, alerts: toggle(state.alerts.alerts, action.id, action.value) } };
    case "answer.set": {
      const question = QUESTIONS.find((item) => item.id === action.id);
      if (!question || !question.options.some((option) => option.id === action.value)) return state;
      return { ...state, answers: { ...state.answers, [action.id]: action.value } };
    }
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}
