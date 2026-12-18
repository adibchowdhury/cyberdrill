import type { Handling, SearchId } from "./scenario";

export const PHISH_STATE_VERSION = 1;

export type PhishTool = "mail" | "header" | "dns" | "logs" | "gateway" | "note";
export type ConsoleLine = { kind: "input" | "output" | "error"; text: string };
export type BlockKind = "sender" | "domain" | "url" | "ip";
export type BlockEntry = { kind: BlockKind; value: string };
export type AuthResult = "" | "pass" | "fail" | "softfail" | "none";

export type HeaderAnswers = {
  connectingIp: string;
  envelopeDomain: string;
  replyDomain: string;
  linkDomain: string;
};

export type AuthAnswers = { spf: AuthResult; dkim: AuthResult; dmarc: AuthResult; aligned: "" | "yes" | "no"; policy: "" | "none" | "quarantine" | "reject" };

export type PhishState = {
  version: number;
  project: string;
  tool: PhishTool;
  viewed: PhishTool[];
  signs: string[];
  header: HeaderAnswers;
  auth: AuthAnswers;
  /** What the learner looked up in the DNS console, e.g. `txt:_dmarc.example.com`. */
  ran: string[];
  console: ConsoleLine[];
  handling: Record<string, "" | Handling>;
  accountActions: string[];
  searched: SearchId[];
  purged: SearchId[];
  blocks: BlockEntry[];
  note: string;
  completedAt: string | null;
};

export type PhishAction =
  | { type: "tool.open"; tool: PhishTool }
  | { type: "sign.toggle"; id: string }
  | { type: "header.set"; field: keyof HeaderAnswers; value: string }
  | { type: "auth.set"; field: keyof AuthAnswers; value: string }
  | { type: "console.run"; input: string }
  | { type: "console.clear" }
  | { type: "handling.set"; user: string; value: string }
  | { type: "account.toggle"; id: string }
  | { type: "search.run"; id: string }
  | { type: "purge.run"; id: string }
  | { type: "block.add"; kind: string; value: string }
  | { type: "block.remove"; index: number }
  | { type: "note.set"; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type PhishTask = { id: string; title: string; lesson: number; lessonSlug: string; check: (state: PhishState) => boolean };
export type Option = { id: string; label: string; valid: boolean };

export type PhishProject = {
  kind: "phish";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  signs: Option[];
  accountActions: Option[];
  tasks: PhishTask[];
  initial: () => PhishState;
};
