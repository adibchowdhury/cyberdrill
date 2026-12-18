export const IMAGE_STATE_VERSION = 1;

export type ImageTool = "accounts" | "files" | "services" | "patches" | "report";

export type AccountDecision = "" | "keep" | "remove-admin" | "disable";
export type Right = "" | "full" | "modify" | "read" | "remove";
export type ServiceStartup = "" | "automatic" | "manual" | "disabled";
export type PatchVerdict = "" | "current" | "missing" | "reboot" | "end-of-life";

export type ImageState = {
  version: number;
  project: string;
  tool: ImageTool;
  viewed: ImageTool[];
  /** What the learner decided for each local account. */
  accounts: Record<string, AccountDecision>;
  /** The right each ACL entry on the shared folder should have after the review. */
  acl: Record<string, Right>;
  /** The startup type each service should have after the review. */
  services: Record<string, ServiceStartup>;
  /** The learner's verdict for each item in the patch inventory. */
  patches: Record<string, PatchVerdict>;
  /** Whether the learner turned automatic updates back on. */
  updatesResumed: boolean;
  note: string;
  completedAt: string | null;
};

export type ImageAction =
  | { type: "tool.open"; tool: ImageTool }
  | { type: "account.set"; account: string; value: AccountDecision }
  | { type: "acl.set"; entry: string; value: Right }
  | { type: "service.set"; service: string; value: ServiceStartup }
  | { type: "patch.set"; item: string; value: PatchVerdict }
  | { type: "updates.resume"; value: boolean }
  | { type: "note.set"; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type ImageTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: ImageState) => boolean;
};

export type ImageProject = {
  kind: "image";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: ImageTask[];
  initial: () => ImageState;
};
