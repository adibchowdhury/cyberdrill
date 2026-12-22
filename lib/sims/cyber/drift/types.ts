/**
 * Configuration drift project: the learner writes a baseline, finds drift on three web servers with a
 * compliance scan and file integrity check, fixes it with a dry run first, records an exception and
 * schedules the checks. Plain, serializable state that changes only through `applyAction` in `engine.ts`.
 * Everything is invented and runs in the browser.
 */
import type { ConsoleLine } from "../types";

export const DRIFT_STATE_VERSION = 1;

export type DriftTab = "console" | "baseline" | "register" | "schedule";
export const DRIFT_TABS: DriftTab[] = ["console", "baseline", "register", "schedule"];

export type ControlId = "sshroot" | "sshpass" | "telnet" | "auditd" | "admins" | "port8080";
export type Host = "web-01" | "web-02" | "web-03" | "web-04";
export type Finding = "audit-off" | "tmpfix" | "ssh-password" | "telnet";

export type Exception = { host: string; control: string; compensating: string; owner: string; review: string };
export type Frequency = "" | "daily" | "weekly" | "monthly" | "manual";

export type DriftState = {
  version: number;
  project: string;
  tab: DriftTab;
  viewed: DriftTab[];
  console: ConsoleLine[];
  /** The learner's baseline: a chosen value per control, "" while unset. */
  baseline: Record<string, string>;
  /** The settings each server really has. */
  servers: Record<string, Record<string, string>>;
  /** Evidence flags for commands the learner has run, such as "aide:web-02" or "check:web-01". */
  ran: string[];
  /** True when the playbook was applied to a server that had not had a dry run first. */
  appliedUnchecked: boolean;
  /** True while the legacy quote tool on WEB-03 is down because its port was closed. */
  legacyDown: boolean;
  exceptions: Exception[];
  escalated: Finding[];
  frequency: Frequency;
  afterChange: boolean;
  scope: string[];
  autoRemediate: boolean;
  completedAt: string | null;
};

export type DriftAction =
  | { type: "tab.open"; tab: DriftTab }
  | { type: "console.run"; input: string }
  | { type: "baseline.set"; control: string; value: string }
  | { type: "exception.add"; exception: Exception }
  | { type: "exception.remove"; index: number }
  | { type: "escalate.toggle"; id: Finding }
  | { type: "schedule.frequency"; value: Frequency }
  | { type: "schedule.afterChange"; value: boolean }
  | { type: "schedule.scope"; host: string; value: boolean }
  | { type: "schedule.auto"; value: boolean }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type DriftTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: DriftState) => boolean;
};

export type DriftProject = {
  kind: "drift";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: DriftTask[];
  initial: () => DriftState;
};
