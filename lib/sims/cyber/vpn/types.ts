/**
 * Remote access project: the learner operates a VPN gateway console for an invented accounts firm. They scan the
 * gateway from outside, retire legacy protocols, set up sign-in, MFA, device checks, per-group access, split
 * tunnelling and logging, then test connections from simulated remote users. Plain, serializable state that changes
 * only through `applyAction` in `engine.ts`. Everything is invented, uses documentation addresses and runs in the browser.
 */
import type { ConsoleLine } from "../types";

export const VPN_STATE_VERSION = 1;

export type VpnTab = "console" | "gateway" | "access" | "logging" | "test";
export const VPN_TABS: VpnTab[] = ["console", "gateway", "access", "logging", "test"];

export type Protocol = "pptp" | "ikev1-psk" | "ikev2" | "tls" | "wireguard";

export type GatewaySettings = {
  /** The gateway's main VPN type. "ikev1-psk" is today's legacy setup. */
  protocol: Protocol;
  /** Fallbacks that stay enabled alongside the main type. */
  pptp: boolean;
  ikev1: boolean;
  cipher: "3des-sha1" | "aes-cbc-sha1" | "aes-gcm";
  minTls: "1.0" | "1.2" | "1.3";
  auth: "shared" | "directory" | "directory-cert";
  /** Built-in gateway accounts (admin, test) are still enabled. */
  localAccounts: boolean;
  mfa: boolean;
  mfaScope: "admins" | "all";
  mfaMethod: "sms" | "push" | "number-match" | "fido2";
  lockout: boolean;
  posture: "off" | "login" | "continuous";
  mgmt: "internet" | "internal";
  patched: boolean;
  tunnel: "full" | "split";
  dns: "device" | "company";
  /** Disabling an account in the directory ends its active VPN sessions. */
  revoke: boolean;
};

export type TestResult = { fp: string; ok: boolean; lines: string[] };

export type VpnState = {
  version: number;
  project: string;
  tab: VpnTab;
  viewed: VpnTab[];
  console: ConsoleLine[];
  gw: GatewaySettings;
  /** Resource ids each group may reach through the tunnel. */
  scope: Record<string, string[]>;
  /** Source addresses blocked at the gateway. */
  blocked: string[];
  /** Logging switches by id, such as "who" or "siem". */
  logging: Record<string, boolean>;
  /** The latest result of each remote-user test, with the design it ran against. */
  results: Record<string, TestResult>;
  /** The gateway connection log written by the tests. */
  log: string[];
  /** The design fingerprint at each outside scan, or null. */
  scans: { tcp: string | null; udp: string | null };
  /** Evidence flags for commands the learner has run, such as "logs:read". */
  ran: string[];
  answers: Record<string, string>;
  completedAt: string | null;
};

export type VpnAction =
  | { type: "tab.open"; tab: VpnTab }
  | { type: "console.run"; input: string }
  | { type: "gw.set"; settings: Partial<GatewaySettings> }
  | { type: "scope.set"; group: string; resource: string; value: boolean }
  | { type: "block.add"; address: string }
  | { type: "block.remove"; address: string }
  | { type: "logging.set"; id: string; value: boolean }
  | { type: "test.run"; id: string }
  | { type: "answer.set"; question: string; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type VpnTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: VpnState) => boolean;
};

export type VpnProject = {
  kind: "vpn";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: VpnTask[];
  initial: () => VpnState;
};
