/**
 * Mobile and removable device project: the learner enrols the sales team's phones in a mobile device
 * management (MDM) console, sets compliance rules and conditional access, runs the lost-phone procedure,
 * configures USB device control and publishes the one-page policy. Plain, serializable state that changes
 * only through `applyAction` in `engine.ts`. Everything is invented and runs in the browser.
 */
export const BYOD_STATE_VERSION = 1;

export type ByodTab = "devices" | "rules" | "lost" | "usb" | "policy" | "check";
export const BYOD_TABS: ByodTab[] = ["devices", "rules", "lost", "usb", "policy", "check"];

export type EnrolMode = "" | "byod" | "company";

export type ComplianceRules = {
  /** Minimum passcode length in digits, 0 for no rule. */
  minPasscode: number;
  requireEncryption: boolean;
  /** Minimum OS major version per platform, 0 for no rule. */
  minIos: number;
  minAndroid: number;
  blockRooted: boolean;
  /** True: failing phones are marked non-compliant. False: the rules are only advice. */
  enforce: boolean;
};

export type AccessRules = {
  enabled: boolean;
  requireEnrolled: boolean;
  requireCompliant: boolean;
  mfa: "none" | "sms" | "app";
  /** Apps the rule covers: "email" and "crm". */
  apps: string[];
};

export type WipeState = "none" | "selective-pending" | "selective-done" | "full-pending" | "full-done";

export type LostState = {
  marked: boolean;
  locked: boolean;
  sessionsRevoked: boolean;
  wipe: WipeState;
  /** What the learner wrote in the incident note about encryption. */
  incident: "" | "yes" | "no" | "unchecked";
};

export type UsbSettings = {
  /** What happens to a USB storage device that is not on the approved list. */
  storage: "allow" | "readonly" | "block";
  /** Ids of devices on the approved list (allowed by serial number). */
  approved: string[];
  logging: boolean;
  scan: boolean;
  /** Block keyboards and other input devices that are not approved. */
  blockHid: boolean;
  cloud: boolean;
  loan: boolean;
};

export type PolicyDraft = {
  reportHours: 0 | 1 | 24 | 48;
  /** What the company may see on a personal phone. */
  privacy: "" | "work-only" | "everything";
  exceptions: boolean;
  reviewMonths: 0 | 12 | 24 | 60;
  owner: "" | "it-security" | "sales";
  /** Fingerprint of the controls the policy was published against, or null. */
  published: string | null;
};

export type ByodState = {
  version: number;
  project: string;
  tab: ByodTab;
  viewed: ByodTab[];
  enrol: Record<string, EnrolMode>;
  compliance: ComplianceRules;
  access: AccessRules;
  lost: LostState;
  usb: UsbSettings;
  policy: PolicyDraft;
  answers: Record<string, string>;
  completedAt: string | null;
};

export type ByodAction =
  | { type: "tab.open"; tab: ByodTab }
  | { type: "enrol.set"; id: string; mode: EnrolMode }
  | { type: "compliance.set"; settings: Partial<ComplianceRules> }
  | { type: "access.set"; settings: Partial<Omit<AccessRules, "apps">> }
  | { type: "access.app"; app: string; value: boolean }
  | { type: "lost.mark" }
  | { type: "lost.lock" }
  | { type: "lost.revoke" }
  | { type: "lost.wipe"; kind: "selective" | "full" }
  | { type: "lost.refresh" }
  | { type: "lost.record"; value: "yes" | "no" | "unchecked" }
  | { type: "lost.reset" }
  | { type: "usb.set"; settings: Partial<Omit<UsbSettings, "approved">> }
  | { type: "usb.approve"; id: string; value: boolean }
  | { type: "policy.set"; settings: Partial<Omit<PolicyDraft, "published">> }
  | { type: "policy.publish" }
  | { type: "answer.set"; id: string; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type ByodTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: ByodState) => boolean;
};

export type ByodProject = {
  kind: "byod";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: ByodTask[];
  initial: () => ByodState;
};
