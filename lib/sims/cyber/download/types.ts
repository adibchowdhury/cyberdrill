export const DOWNLOAD_STATE_VERSION = 1;

export type DownloadTool = "vendor" | "console" | "certificate" | "site" | "note";

export type ConsoleLine = { kind: "input" | "output" | "error"; text: string };

export type ChainAnswer = { leaf: string; intermediate: string; root: string; inDate: "" | "yes" | "no"; trusted: "" | "yes" | "no" };

export type DownloadState = {
  version: number;
  project: string;
  tool: DownloadTool;
  viewed: DownloadTool[];
  /** What the learner ran in the console (`hash:SHA256`, `sig`, `dir`). */
  ran: string[];
  console: ConsoleLine[];
  computedHash: string;
  hashVerdict: "" | "match" | "mismatch";
  sigStatus: "" | "Valid" | "HashMismatch" | "NotSigned" | "UnknownError";
  sigMeaning: "" | "safe" | "changed" | "unsigned" | "untrusted";
  chain: ChainAnswer;
  tlsRisks: string[];
  decision: "" | "approve" | "reject";
  note: string;
  completedAt: string | null;
};

export type DownloadAction =
  | { type: "tool.open"; tool: DownloadTool }
  | { type: "console.run"; input: string }
  | { type: "console.clear" }
  | { type: "hash.set"; value: string }
  | { type: "hash.verdict"; value: DownloadState["hashVerdict"] }
  | { type: "sig.status"; value: DownloadState["sigStatus"] }
  | { type: "sig.meaning"; value: DownloadState["sigMeaning"] }
  | { type: "chain.set"; field: keyof ChainAnswer; value: string }
  | { type: "risk.toggle"; id: string }
  | { type: "decision.set"; value: DownloadState["decision"] }
  | { type: "note.set"; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type DownloadTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: DownloadState) => boolean;
};

export type RiskOption = { id: string; label: string; valid: boolean };

export type DownloadProject = {
  kind: "download";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  risks: RiskOption[];
  tasks: DownloadTask[];
  initial: () => DownloadState;
};
