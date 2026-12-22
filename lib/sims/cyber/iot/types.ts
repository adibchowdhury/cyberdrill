/**
 * IoT device project: the learner finds the devices Facilities plugged into the office network, records them
 * in an inventory, fixes their logins, services and firmware, moves them to their own VLANs and writes the
 * default-deny policy between them. Plain, serializable state that changes only through `applyAction`.
 * Everything is invented, uses private and documentation addresses and runs in the browser.
 */
import type { ConsoleLine } from "../types";

export const IOT_STATE_VERSION = 1;

export type IotTab = "console" | "inventory" | "devices" | "network";
export const IOT_TABS: IotTab[] = ["console", "inventory", "devices", "network"];

export type RuleAction = "allow" | "deny";
export type Rule = { id: number; action: RuleAction; src: string; dst: string; service: string; log: boolean };

export type DeviceState = {
  found: boolean;
  inv: { type: string; owner: string; purpose: string };
  /** The login: still the factory one, or changed. Only a fingerprint of the new password is kept. */
  cred: { changed: boolean; fp: string; vaulted: boolean };
  /** Which services are switched on. */
  services: Record<string, boolean>;
  fw: { version: string; source: "" | "vendor" | "forum"; verified: boolean; backup: boolean; tested: boolean; updated: boolean };
  eol: boolean;
  zone: "lan" | "iot" | "ot";
};

export type IotState = {
  version: number;
  project: string;
  tab: IotTab;
  viewed: IotTab[];
  console: ConsoleLine[];
  devices: Record<string, DeviceState>;
  rules: Rule[];
  nextRuleId: number;
  /** True once an active scan has hit the building controller. */
  controllerDisturbed: boolean;
  /** Evidence flags for commands the learner has run, such as "passive". */
  ran: string[];
  answers: Record<string, string>;
  /** A fingerprint of the configuration the last verification scan ran against, or null. */
  verified: string | null;
  completedAt: string | null;
};

export type IotAction =
  | { type: "tab.open"; tab: IotTab }
  | { type: "console.run"; input: string }
  | { type: "inv.set"; device: string; kind: string; owner: string; purpose: string }
  | { type: "cred.set"; device: string; password: string; vaulted: boolean }
  | { type: "svc.set"; device: string; service: string; enabled: boolean }
  | { type: "fw.source"; device: string; source: "vendor" | "forum" }
  | { type: "fw.backup"; device: string }
  | { type: "fw.verify"; device: string }
  | { type: "fw.install"; device: string }
  | { type: "fw.test"; device: string }
  | { type: "eol.set"; device: string; value: boolean }
  | { type: "zone.set"; device: string; zone: string }
  | { type: "rule.add"; rule: Omit<Rule, "id"> }
  | { type: "rule.move"; id: number; by: -1 | 1 }
  | { type: "rule.remove"; id: number }
  | { type: "rule.log"; id: number; value: boolean }
  | { type: "answer.set"; question: string; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type IotTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: IotState) => boolean;
};

export type IotProject = {
  kind: "iot";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: IotTask[];
  initial: () => IotState;
};
