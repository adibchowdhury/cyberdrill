/**
 * Network segmentation project: the learner starts on a flat office network and sorts the devices into zones,
 * writes the ordered firewall policy between them, tests it from the console, sets up remote access and
 * audits the result. Plain, serializable state that changes only through `applyAction` in `engine.ts`.
 * Everything is invented, uses documentation addresses and runs in the browser.
 */
import type { ConsoleLine } from "../types";

export const SEGMENT_STATE_VERSION = 1;

export type SegmentTab = "console" | "zones" | "firewall" | "remote";
export const SEGMENT_TABS: SegmentTab[] = ["console", "zones", "firewall", "remote"];

export type RuleAction = "allow" | "deny";
export type Rule = {
  id: number;
  action: RuleAction;
  /** A zone id, "internet" or "any". */
  src: string;
  dst: string;
  /** A service id or "any". */
  service: string;
  log: boolean;
};

export type RemoteSettings = {
  model: "vpn" | "ztna";
  mfa: boolean;
  deviceCheck: boolean;
  session: "until-disconnect" | "eight-hours" | "hourly";
  /** Device groups that remote users may reach under ZTNA. */
  apps: string[];
};

export type SegmentState = {
  version: number;
  project: string;
  tab: SegmentTab;
  viewed: SegmentTab[];
  console: ConsoleLine[];
  /** Zone chosen for each device group, "" while unassigned (still on the flat network). */
  zones: Record<string, string>;
  rules: Rule[];
  nextRuleId: number;
  remote: RemoteSettings;
  /** Evidence flags for commands the learner has run, such as "exposed:fileserver". */
  ran: string[];
  /** A fingerprint of the zones and rules the last audit ran against, or null. */
  audited: string | null;
  completedAt: string | null;
};

export type SegmentAction =
  | { type: "tab.open"; tab: SegmentTab }
  | { type: "console.run"; input: string }
  | { type: "zone.set"; device: string; zone: string }
  | { type: "rule.add"; rule: Omit<Rule, "id"> }
  | { type: "rule.move"; id: number; by: -1 | 1 }
  | { type: "rule.remove"; id: number }
  | { type: "rule.log"; id: number; value: boolean }
  | { type: "remote.set"; settings: Partial<RemoteSettings> }
  | { type: "remote.app"; device: string; value: boolean }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type SegmentTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: SegmentState) => boolean;
};

export type SegmentProject = {
  kind: "segment";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: SegmentTask[];
  initial: () => SegmentState;
};
