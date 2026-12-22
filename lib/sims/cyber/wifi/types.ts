/**
 * Wi-Fi controller project: the learner moves the office SSID from a shared passphrase to WPA3-Enterprise with
 * 802.1X, classifies the access points a controller scan found, responds to a rogue access point, builds a
 * separated guest network and turns on the right wireless alerts. Plain, serializable state that changes only
 * through `applyAction` in `engine.ts`. Everything is invented and runs in the browser.
 */
export const WIFI_STATE_VERSION = 1;

export type WifiTab = "ssids" | "radius" | "scan" | "guest" | "alerts" | "check";
export const WIFI_TABS: WifiTab[] = ["ssids", "radius", "scan", "guest", "alerts", "check"];

export type SecurityMode = "open" | "tkip" | "wpa2-psk" | "wpa3-psk" | "wpa2-ent" | "wpa3-ent";
export type Pmf = "off" | "optional" | "required";
export type Eap = "" | "peap" | "ttls" | "tls";

export type StaffSsid = { mode: SecurityMode; pmf: Pmf; wps: boolean; eap: Eap };

export type RadiusSettings = {
  /** Ids of the RADIUS servers the APs use. */
  servers: string[];
  /** Clients are told the trusted CA and server name, so they validate the server certificate. */
  validate: boolean;
  /** Clients may accept any server certificate when a prompt appears. */
  acceptAny: boolean;
  secret: "same" | "unique";
  logs: boolean;
};

export type ApClass = "" | "approved" | "twin" | "rogue" | "neighbour";

export type RogueResponse = {
  /** Switch ports that have been shut down. */
  shut: string[];
  removed: boolean;
  /** People whose credentials were reset after the review. */
  reset: string[];
};

export type GuestSettings = {
  created: boolean;
  vlan: 10 | 30;
  subnet: "" | "198.51.100.0/24" | "192.0.2.0/24";
  security: "open" | "voucher";
  isolation: boolean;
  sessionHours: 0 | 4 | 24;
  internet: "allow" | "deny";
  internal: "allow" | "deny";
  mgmt: "allow" | "deny";
};

export type AlertSettings = {
  wips: boolean;
  rogueReport: boolean;
  wiredChecks: boolean;
  hideSsid: boolean;
  macFilter: boolean;
  /** Ids of the alert rules that are switched on. */
  alerts: string[];
};

export type WifiState = {
  version: number;
  project: string;
  tab: WifiTab;
  viewed: WifiTab[];
  staff: StaffSsid;
  radius: RadiusSettings;
  classes: Record<string, ApClass>;
  response: RogueResponse;
  guest: GuestSettings;
  alerts: AlertSettings;
  answers: Record<string, string>;
  completedAt: string | null;
};

export type WifiAction =
  | { type: "tab.open"; tab: WifiTab }
  | { type: "staff.set"; settings: Partial<StaffSsid> }
  | { type: "radius.server"; id: string; value: boolean }
  | { type: "radius.set"; settings: Partial<Omit<RadiusSettings, "servers">> }
  | { type: "scan.classify"; bssid: string; value: ApClass }
  | { type: "port.shut"; port: string; value: boolean }
  | { type: "rogue.remove" }
  | { type: "rogue.reset"; user: string; value: boolean }
  | { type: "guest.set"; settings: Partial<GuestSettings> }
  | { type: "alerts.set"; settings: Partial<Omit<AlertSettings, "alerts">> }
  | { type: "alerts.rule"; id: string; value: boolean }
  | { type: "answer.set"; id: string; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type WifiTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: WifiState) => boolean;
};

export type WifiProject = {
  kind: "wifi";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: WifiTask[];
  initial: () => WifiState;
};
