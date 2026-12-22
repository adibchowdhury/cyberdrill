/**
 * Fix gaps in our logging: the learner writes the logging standard by configuring it. Sources, events, transport,
 * clocks, retention, integrity and tamper alerts are settings; a replay of last month's near miss shows what an
 * investigator could and could not rebuild. Plain, serializable state changed only through `applyAction`.
 */
export const LOGREVIEW_STATE_VERSION = 1;

export type LogReviewTab = "sources" | "time" | "retention" | "integrity" | "check";
export const LOGREVIEW_TABS: LogReviewTab[] = ["sources", "time", "retention", "integrity", "check"];

export type Transport = "" | "udp" | "tcp" | "tls";
export type SourceSetting = { collect: boolean; owner: boolean; transport: Transport };
export type TimeSettings = { webSync: "" | "chrony"; domainSync: boolean; format: "local" | "utc" };
export type Retention = { hotDays: 30 | 90 | 365; totalDays: 30 | 90 | 365 | 0 };
export type Integrity = { forward: boolean; separateAdmins: boolean; worm: boolean; hashes: "" | "same" | "apart"; localOnly: boolean };

export type LogReviewState = {
  version: number;
  project: string;
  tab: LogReviewTab;
  viewed: LogReviewTab[];
  sources: Record<string, SourceSetting>;
  identityEvents: string[];
  time: TimeSettings;
  retention: Retention;
  integrity: Integrity;
  alerts: string[];
  answers: Record<string, string>;
  completedAt: string | null;
};

export type LogReviewAction =
  | { type: "tab.open"; tab: LogReviewTab }
  | { type: "source.set"; id: string; settings: Partial<SourceSetting> }
  | { type: "identity.event"; id: string; value: boolean }
  | { type: "time.set"; settings: Partial<TimeSettings> }
  | { type: "retention.set"; settings: Partial<Retention> }
  | { type: "integrity.set"; settings: Partial<Integrity> }
  | { type: "alert.set"; id: string; value: boolean }
  | { type: "answer.set"; id: string; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type LogReviewTask = { id: string; title: string; lesson: number; lessonSlug: string; check: (state: LogReviewState) => boolean };

export type LogReviewProject = {
  kind: "logreview";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: LogReviewTask[];
  initial: () => LogReviewState;
};
