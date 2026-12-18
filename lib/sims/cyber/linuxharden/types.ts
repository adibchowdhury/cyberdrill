import type { ConsoleLine } from "../types";

export const LINUXHARDEN_STATE_VERSION = 1;

export type LinuxHardenTool = "terminal" | "files" | "checklist";
export type FileId = "sshd_config" | "cloud-init" | "webadmins";
export type CheckResult = "" | "pass" | "fail";
export type CheckAction = "" | "none" | "remediated" | "exception";
export type CheckOwner = "" | "web-team" | "security-team" | "nobody";

export type UfwState = { active: boolean; incoming: "allow" | "deny"; rules: string[] };
export type FilePerms = { mode: string; owner: string; group: string };
export type ChecklistRow = { result: CheckResult; action: CheckAction; owner: CheckOwner };

export type LinuxHardenState = {
  version: number;
  project: string;
  tool: LinuxHardenTool;
  viewed: LinuxHardenTool[];
  console: ConsoleLine[];
  /** Evidence flags for commands the learner has run, such as "sudo-group". */
  ran: string[];
  files: Record<FileId, string>;
  selectedFile: FileId;
  /** The result of the last save in the Files tab. */
  fileNotice: string;
  /** The SSH settings the running daemon uses: set at the last reload. */
  sshLoaded: Record<string, string>;
  /** True once the learner has read the effective configuration with sshd -T since the last edit or reload. */
  sshVerified: boolean;
  /** True when password login was switched off by a reload before the learner looked for working key logins. */
  unsafeSshReload: boolean;
  sudoMembers: string[];
  locked: string[];
  expired: string[];
  shells: Record<string, string>;
  ufw: UfwState;
  stopped: string[];
  perms: Record<string, FilePerms>;
  /** Counts every change to the server, so an audit can be told apart from an out-of-date one. */
  changes: number;
  auditedAt: number | null;
  benchmark: string;
  checklist: Record<string, ChecklistRow>;
  completedAt: string | null;
};

export type LinuxHardenAction =
  | { type: "tool.open"; tool: LinuxHardenTool }
  | { type: "console.run"; input: string }
  | { type: "file.select"; id: FileId }
  | { type: "file.save"; id: FileId; text: string }
  | { type: "benchmark.set"; value: string }
  | { type: "check.set"; id: string; field: keyof ChecklistRow; value: string }
  | { type: "rescue" }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type LinuxHardenTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: LinuxHardenState) => boolean;
};

export type LinuxHardenProject = {
  kind: "linuxharden";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: LinuxHardenTask[];
  initial: () => LinuxHardenState;
};
