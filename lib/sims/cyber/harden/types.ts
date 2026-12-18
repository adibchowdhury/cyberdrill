export const HARDEN_STATE_VERSION = 1;

export type HardenTool = "console" | "baseline" | "record";
export type Verdict = "" | "pass" | "fixed" | "exception";
export type AuditSetting = "none" | "success" | "failure" | "both";

export type Member = { name: string; kind: "User" | "Group"; source: "Local" | "ActiveDirectory" };
export type LocalUser = { name: string; enabled: boolean; lastLogon: string; description: string };
export type Profile = { name: "Domain" | "Private" | "Public"; enabled: boolean; inbound: "Block" | "Allow" | "NotConfigured" };

/** The workstation's configuration. Plain data, changed only through console commands. */
export type Machine = {
  admins: Member[];
  users: LocalUser[];
  audit: Record<string, AuditSetting>;
  /** Password and lockout policy as `net accounts` reports it. `null` means Never or Unlimited. */
  password: { minLength: number; maxAge: number | null; minAge: number; history: number; lockoutThreshold: number | null; lockoutDuration: number; lockoutWindow: number };
  bitlocker: { protectors: string[]; encrypted: boolean };
  firewall: Profile[];
  defender: { service: boolean; realTime: boolean; tamper: boolean };
  smb1: boolean;
};

export type ConsoleLine = { kind: "input" | "output" | "error"; text: string };

export type RecordEntry = { verdict: Verdict; reason: string };

export type HardenState = {
  version: number;
  project: string;
  tool: HardenTool;
  viewed: HardenTool[];
  machine: Machine;
  console: ConsoleLine[];
  /** Baseline rows whose current value the learner read from the machine while it met the baseline. */
  verified: string[];
  record: Record<string, RecordEntry>;
  recoveryKey: string;
  exceptionOwner: string;
  summary: { checked: string; passed: string; fixed: string; exceptions: string };
  completedAt: string | null;
};

export type HardenAction =
  | { type: "tool.open"; tool: HardenTool }
  | { type: "console.run"; input: string }
  | { type: "console.clear" }
  | { type: "record.verdict"; row: string; value: Verdict }
  | { type: "record.reason"; row: string; value: string }
  | { type: "recovery.set"; value: string }
  | { type: "owner.set"; value: string }
  | { type: "summary.set"; field: keyof HardenState["summary"]; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type HardenTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: HardenState) => boolean;
};

export type HardenProject = {
  kind: "harden";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: HardenTask[];
  initial: () => HardenState;
};
