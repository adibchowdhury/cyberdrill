export const ACCESS_STATE_VERSION = 1;

export type AccessTool = "audit" | "log" | "mfa" | "roles" | "sso";

export type Rating = "" | "high" | "medium" | "low";

export type RoleId = "payroll-clerk" | "ap-clerk" | "approver" | "help-desk" | "it-admin";
export type PermissionId =
  | "payroll.view"
  | "payroll.edit"
  | "invoices.view"
  | "invoices.enter"
  | "payments.request"
  | "payments.approve"
  | "users.reset"
  | "users.admin"
  | "servers.admin"
  | "tickets.manage";

export type AccessState = {
  version: number;
  project: string;
  tool: AccessTool;
  viewed: AccessTool[];
  /** The learner's risk rating for each audit finding. */
  ratings: Record<string, Rating>;
  /** The MFA method chosen for each access scenario. */
  mfa: Record<string, string>;
  /** Permissions granted to each role. */
  grants: Record<RoleId, PermissionId[]>;
  /** The role assigned to each named person, or "shared" while they still use the shared account. */
  assignments: Record<string, string>;
  /** Whether the shared account has been disabled. */
  sharedDisabled: boolean;
  /** Whether the IT Administrator role is used from a separate admin account. */
  adminSeparate: boolean;
  ssoStatements: string[];
  note: string;
  completedAt: string | null;
};

export type AccessAction =
  | { type: "tool.open"; tool: AccessTool }
  | { type: "rating.set"; finding: string; value: Rating }
  | { type: "mfa.set"; scenario: string; method: string }
  | { type: "grant.toggle"; role: RoleId; permission: PermissionId }
  | { type: "assign.set"; person: string; role: string }
  | { type: "shared.disable"; value: boolean }
  | { type: "admin.separate"; value: boolean }
  | { type: "sso.toggle"; id: string }
  | { type: "note.set"; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type AccessTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: AccessState) => boolean;
};

export type AccessProject = {
  kind: "access";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: AccessTask[];
  initial: () => AccessState;
};
