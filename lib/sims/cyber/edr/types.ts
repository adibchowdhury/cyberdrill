/**
 * EDR operations: the learner fixes sensor coverage gaps across a server fleet, tightens risky antivirus
 * exclusions, collects evidence from a suspect host with live response and limits who can respond.
 * Plain, serializable state that changes only through `applyAction` in `engine.ts`.
 * Everything is invented and runs in the browser; no real EDR service is touched.
 */
export const EDR_STATE_VERSION = 1;

export type EdrTab = "fleet" | "hunt" | "exclusions" | "response" | "roles" | "check";
export const EDR_TABS: EdrTab[] = ["fleet", "hunt", "exclusions", "response", "roles", "check"];

/** Sensor health as the console shows it. "never" means the EDR service has never seen the machine. */
export type Health = "active" | "inactive" | "impaired" | "never";
export type GapCause = "" | "proxy" | "not-in-image" | "unsupported" | "decommissioned";

export type Host = {
  name: string;
  role: string;
  os: string;
  health: Health;
  /** Days since the sensor last reported; null when the service has never seen the machine. */
  lastSeenDays: number | null;
  cause: GapCause;
  tamper: boolean;
  isolated: boolean;
  /** True once the record is removed from the inventory (only for a decommissioned machine). */
  retired: boolean;
  exception: { owner: string; review: string; compensating: boolean } | null;
};

export type Exclusion = { id: string; host: string; path: string; owner: string; reason: string; ticket: string; review: string };

export type Analyst = { name: string; role: "viewer" | "responder" };

export type HuntResult = { query: string; error: string | null; columns: string[]; rows: string[][] };

export type CheckId = "list" | "silence" | "autoisolate";
export const CHECK_IDS: CheckId[] = ["list", "silence", "autoisolate"];

export type EdrState = {
  version: number;
  project: string;
  tab: EdrTab;
  viewed: EdrTab[];
  message: string;
  hosts: Host[];
  proxyAllowsEdr: boolean;
  imageOnboarding: boolean;
  /** Host (or "proxy") of each coverage fix the learner made, in order. */
  fixLog: string[];
  detail: string;
  hunt: HuntResult | null;
  /** For each hunt run: whether it listed exactly the machines whose sensor is not Active. */
  hunts: { exact: boolean }[];
  exclusions: Exclusion[];
  nextExclusion: number;
  analysts: Analyst[];
  /** Live response session on APP-FIN02. */
  lrLog: string[];
  console: { kind: "input" | "output" | "error"; text: string }[];
  collected: string[];
  hashed: boolean;
  deletedEarly: boolean;
  evidenceNote: string;
  checks: Partial<Record<CheckId, string>>;
  completedAt: string | null;
};

export type EdrAction =
  | { type: "tab.open"; tab: EdrTab }
  | { type: "host.diagnose"; host: string }
  | { type: "host.onboard"; host: string }
  | { type: "host.restart"; host: string }
  | { type: "host.tamper"; host: string }
  | { type: "host.retire"; host: string }
  | { type: "host.exception"; host: string; owner: string; review: string; compensating: boolean }
  | { type: "proxy.set"; allowed: boolean }
  | { type: "image.set"; on: boolean }
  | { type: "hunt.run"; query: string }
  | { type: "exclusion.remove"; id: string }
  | { type: "exclusion.add"; host: string; path: string; owner: string; reason: string; ticket: string; review: string }
  | { type: "role.set"; name: string; role: "viewer" | "responder" }
  | { type: "lr.run"; input: string }
  | { type: "note.set"; value: string }
  | { type: "check.answer"; id: CheckId; choice: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type EdrTask = { id: string; title: string; lesson: number; lessonSlug: string; check: (state: EdrState) => boolean };

export type EdrProject = {
  kind: "edr";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: EdrTask[];
  initial: () => EdrState;
};
