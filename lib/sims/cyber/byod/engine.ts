import { APPS, BASELINE, LOST_PHONE, PHONES, QUESTIONS, USB_DEVICES } from "./scenario";
import type { Phone, UsbDevice } from "./scenario";
import { BYOD_STATE_VERSION, BYOD_TABS } from "./types";
import type { ByodAction, ByodProject, ByodState } from "./types";

export const PROJECT_SLUG = "write-a-byod-and-usb-policy";

export function phone(id: string) {
  return PHONES.find((item) => item.id === id);
}

/** Why a phone fails the rules as they are set now, whether or not they are enforced. */
export function failures(state: ByodState, item: Phone): string[] {
  const rules = state.compliance;
  const reasons: string[] = [];
  if (rules.minPasscode > 0 && item.passcode < rules.minPasscode) reasons.push(item.passcode === 0 ? "no passcode" : `passcode has ${item.passcode} digits, needs ${rules.minPasscode}`);
  if (rules.requireEncryption && !item.encrypted) reasons.push("storage is not encrypted");
  const min = item.platform === "ios" ? rules.minIos : rules.minAndroid;
  if (min > 0 && item.os < min) reasons.push(`${item.platform === "ios" ? "iOS" : "Android"} ${item.os} is below the minimum ${min}`);
  if (rules.blockRooted && item.rooted) reasons.push("rooted or jailbroken");
  return reasons;
}

export type Status = "unmanaged" | "compliant" | "non-compliant";

export function statusOf(state: ByodState, item: Phone): Status {
  if (!state.enrol[item.id]) return "unmanaged";
  if (state.compliance.enforce && failures(state, item).length > 0) return "non-compliant";
  return "compliant";
}

export type Access = { email: boolean; crm: boolean; reason: string };

/** What the phone can reach right now. */
export function accessOf(state: ByodState, item: Phone): Access {
  const open = { email: true, crm: true, reason: "No conditional access rule: any phone gets in" };
  let result = open;
  const rule = state.access;
  if (rule.enabled) {
    const status = statusOf(state, item);
    let reason = "Meets the conditional access rule";
    let pass = true;
    if (rule.requireEnrolled && status === "unmanaged") {
      pass = false;
      reason = "Blocked: not enrolled";
    } else if (rule.requireCompliant && status === "non-compliant") {
      pass = false;
      reason = "Blocked: non-compliant";
    }
    result = { email: !rule.apps.includes("email") || pass, crm: !rule.apps.includes("crm") || pass, reason };
  }
  if (item.id === LOST_PHONE && (state.lost.sessionsRevoked || state.lost.wipe.endsWith("done"))) {
    return { email: false, crm: false, reason: state.lost.wipe.endsWith("done") ? "Blocked: work data wiped" : "Blocked: sessions revoked" };
  }
  return result;
}

/** True when everything a phone should be blocked for is blocked and everything else still works. */
export function accessRight(state: ByodState): boolean {
  const rule = state.access;
  if (!rule.enabled || !rule.requireEnrolled || !rule.requireCompliant || rule.mfa !== "app") return false;
  if (!APPS.every((app) => rule.apps.includes(app.id))) return false;
  const neutral = { ...state, lost: { ...state.lost, sessionsRevoked: false, wipe: "none" as const } };
  // A rule that locks everyone out because nothing is enrolled yet is not a working rule.
  if (!PHONES.some((item) => state.enrol[item.id] && baselineFailures(item).length === 0)) return false;
  return PHONES.every((item) => {
    const should = !!state.enrol[item.id] && baselineFailures(item).length === 0;
    const access = accessOf(neutral, item);
    return access.email === should && access.crm === should;
  });
}

export function baselineFailures(item: Phone) {
  const reasons: string[] = [];
  if (item.passcode < BASELINE.minPasscode) reasons.push("passcode");
  if (!item.encrypted) reasons.push("encryption");
  if (item.os < (item.platform === "ios" ? BASELINE.minIos : BASELINE.minAndroid)) reasons.push("os");
  if (item.rooted) reasons.push("rooted");
  return reasons;
}

export function enrolledAll(state: ByodState) {
  return PHONES.every((item) => state.enrol[item.id] === "byod");
}

export function complianceRight(state: ByodState) {
  const rules = state.compliance;
  return rules.minPasscode >= BASELINE.minPasscode && rules.requireEncryption && rules.minIos >= BASELINE.minIos && rules.minAndroid >= BASELINE.minAndroid && rules.blockRooted && rules.enforce;
}

export function lostDone(state: ByodState) {
  const lost = state.lost;
  const encrypted = phone(LOST_PHONE)?.encrypted ? "yes" : "no";
  return !!state.enrol[LOST_PHONE] && lost.marked && lost.locked && lost.sessionsRevoked && lost.wipe === "selective-done" && lost.incident === encrypted;
}

export type UsbResult = { outcome: "allowed" | "read-only" | "blocked"; note: string };

export function usbResult(state: ByodState, device: UsbDevice): UsbResult {
  const usb = state.usb;
  const approved = usb.approved.includes(device.id);
  if (device.kind === "hid") {
    return usb.blockHid && !approved ? { outcome: "blocked", note: "Input device not on the approved list" } : { outcome: "allowed", note: "Can type commands as soon as it is plugged in" };
  }
  if (approved) return { outcome: "allowed", note: `${usb.scan ? "Scanned on connect" : "Not scanned"}${device.encrypted ? ", encrypted" : ", NOT encrypted"}` };
  if (usb.storage === "block") return { outcome: "blocked", note: "Storage blocked by policy" };
  if (usb.storage === "readonly") return { outcome: "read-only", note: "Files can be read but not written" };
  return { outcome: "allowed", note: device.encrypted ? "Unrestricted" : "Unrestricted and unencrypted" };
}

export function usbControlRight(state: ByodState) {
  return USB_DEVICES.every((device) => {
    const result = usbResult(state, device).outcome;
    if (device.source === "it") return result === "allowed";
    return result === "blocked";
  });
}

export function usbHygieneRight(state: ByodState) {
  const usb = state.usb;
  return usb.logging && usb.scan && usb.cloud && usb.loan;
}

/** A summary of every control the policy leans on, so a published policy goes stale when the controls change. */
export function fingerprint(state: ByodState) {
  const { compliance, access, usb } = state;
  return JSON.stringify([compliance, { ...access, apps: [...access.apps].sort() }, { ...usb, approved: [...usb.approved].sort() }]);
}

export function policyRight(state: ByodState) {
  const draft = state.policy;
  return draft.published === fingerprint(state) && draft.reportHours === 1 && draft.privacy === "work-only" && draft.exceptions && draft.reviewMonths === 12 && draft.owner === "it-security";
}

export function questionsRight(state: ByodState) {
  return QUESTIONS.every((item) => state.answers[item.id] === item.answer);
}

/** The one-page policy, written from the settings the learner actually configured. */
export function policyText(state: ByodState): string[] {
  const { compliance, access, usb, policy } = state;
  const required = [
    compliance.minPasscode > 0 ? `passcode of ${compliance.minPasscode}+ digits` : "no passcode rule",
    compliance.requireEncryption ? "device encryption" : "no encryption rule",
    compliance.minIos > 0 || compliance.minAndroid > 0 ? `OS kept up to date (iOS ${compliance.minIos || "any"}+, Android ${compliance.minAndroid || "any"}+)` : "no OS rule",
    compliance.blockRooted ? "no jailbroken or rooted devices" : "rooted devices tolerated",
  ].join("; ");
  const owner = policy.owner === "it-security" ? "IT Security" : policy.owner === "sales" ? "Sales" : "(no owner yet)";
  const review = policy.reviewMonths === 0 ? "(no review date)" : `every ${policy.reviewMonths} months`;
  const privacy = policy.privacy === "work-only" ? "The company can manage work apps and wipe work data. It cannot read personal messages or photos." : policy.privacy === "everything" ? "The company may read everything on the phone." : "(privacy not stated yet)";
  const lost = policy.reportHours === 0 ? "(no reporting time yet)" : `Report to the service desk within ${policy.reportHours === 1 ? "one hour" : `${policy.reportHours} hours`}. We will lock the phone and wipe ${policy.privacy === "everything" ? "it" : "work data"}.`;
  const usbRule = usb.storage === "block" ? `Personal USB drives are blocked. Only IT-issued encrypted drives (${usb.approved.length} approved) work${usb.cloud ? "; approved cloud storage is the everyday option" : ""}.` : "USB storage is not restricted.";
  const enforced = [access.enabled ? "conditional access" : null, compliance.enforce ? "MDM compliance" : null, usb.storage !== "allow" ? "USB device control" : null].filter(Boolean).join(", ") || "nothing yet";
  return [
    `Mobile and Removable Device Policy, owner: ${owner}, review: ${review}`,
    "Purpose: Protect customer and company data on phones and USB drives.",
    "Scope: All sales staff and contractors using company data on a phone or USB drive.",
    `Required: ${required}.`,
    `Access: ${access.enabled ? `Work email and the CRM only for ${access.requireEnrolled ? "enrolled" : "any"} ${access.requireCompliant ? "compliant " : ""}devices${access.mfa === "app" ? " with an authenticator app" : access.mfa === "sms" ? " with SMS codes" : ""}.` : "No conditional access yet."}`,
    `USB: ${usbRule}`,
    `If lost: ${lost}`,
    `Privacy: ${privacy}`,
    `Exceptions: ${policy.exceptions ? "Request through the service desk; approved by the security lead and reviewed every 90 days." : "(no exception route yet)"}`,
    `Enforced by: ${enforced}.`,
  ];
}

export function initialByodState(): ByodState {
  return {
    version: BYOD_STATE_VERSION,
    project: PROJECT_SLUG,
    tab: "devices",
    viewed: ["devices"],
    enrol: Object.fromEntries(PHONES.map((item) => [item.id, ""])),
    compliance: { minPasscode: 0, requireEncryption: false, minIos: 0, minAndroid: 0, blockRooted: false, enforce: false },
    access: { enabled: false, requireEnrolled: false, requireCompliant: false, mfa: "sms", apps: [] },
    lost: { marked: false, locked: false, sessionsRevoked: false, wipe: "none", incident: "" },
    usb: { storage: "allow", approved: [], logging: false, scan: false, blockHid: false, cloud: false, loan: false },
    policy: { reportHours: 0, privacy: "", exceptions: false, reviewMonths: 0, owner: "", published: null },
    answers: {},
    completedAt: null,
  };
}

const pick = <T,>(value: unknown, allowed: readonly T[]): value is T => allowed.includes(value as T);

export function applyAction(project: ByodProject, state: ByodState, action: ByodAction): ByodState {
  switch (action.type) {
    case "tab.open":
      if (!BYOD_TABS.includes(action.tab)) return state;
      return { ...state, tab: action.tab, viewed: state.viewed.includes(action.tab) ? state.viewed : [...state.viewed, action.tab] };
    case "enrol.set": {
      if (!phone(action.id) || !pick(action.mode, ["", "byod", "company"] as const)) return state;
      let lost = state.lost;
      // A phone that leaves the MDM can no longer be locked or wiped from it.
      if (action.id === LOST_PHONE && action.mode === "") lost = { marked: false, locked: false, sessionsRevoked: false, wipe: "none", incident: "" };
      return { ...state, enrol: { ...state.enrol, [action.id]: action.mode }, lost };
    }
    case "compliance.set": {
      const s = action.settings;
      const next = { ...state.compliance };
      if (pick(s.minPasscode, [0, 4, 6, 8] as const)) next.minPasscode = s.minPasscode;
      if (pick(s.minIos, [0, 16, 17, 18] as const)) next.minIos = s.minIos;
      if (pick(s.minAndroid, [0, 10, 12, 13, 14] as const)) next.minAndroid = s.minAndroid;
      if (typeof s.requireEncryption === "boolean") next.requireEncryption = s.requireEncryption;
      if (typeof s.blockRooted === "boolean") next.blockRooted = s.blockRooted;
      if (typeof s.enforce === "boolean") next.enforce = s.enforce;
      return { ...state, compliance: next };
    }
    case "access.set": {
      const s = action.settings;
      const next = { ...state.access };
      if (typeof s.enabled === "boolean") next.enabled = s.enabled;
      if (typeof s.requireEnrolled === "boolean") next.requireEnrolled = s.requireEnrolled;
      if (typeof s.requireCompliant === "boolean") next.requireCompliant = s.requireCompliant;
      if (pick(s.mfa, ["none", "sms", "app"] as const)) next.mfa = s.mfa;
      return { ...state, access: next };
    }
    case "access.app": {
      if (!APPS.some((app) => app.id === action.app)) return state;
      const apps = action.value ? (state.access.apps.includes(action.app) ? state.access.apps : [...state.access.apps, action.app]) : state.access.apps.filter((id) => id !== action.app);
      return { ...state, access: { ...state.access, apps } };
    }
    case "lost.mark":
      if (!state.enrol[LOST_PHONE]) return state;
      return { ...state, lost: { ...state.lost, marked: true } };
    case "lost.lock":
      return state.lost.marked ? { ...state, lost: { ...state.lost, locked: true } } : state;
    case "lost.revoke":
      return state.lost.marked ? { ...state, lost: { ...state.lost, sessionsRevoked: true } } : state;
    case "lost.wipe":
      if (!state.lost.marked || state.lost.wipe !== "none" || !pick(action.kind, ["selective", "full"] as const)) return state;
      return { ...state, lost: { ...state.lost, wipe: action.kind === "full" ? "full-pending" : "selective-pending" } };
    case "lost.refresh":
      // The command only runs once the phone is on and reaches the internet; Ayo's phone checks in on the next refresh.
      if (state.lost.wipe === "selective-pending") return { ...state, lost: { ...state.lost, wipe: "selective-done" } };
      if (state.lost.wipe === "full-pending") return { ...state, lost: { ...state.lost, wipe: "full-done" } };
      return state;
    case "lost.record":
      if (!state.lost.marked || !pick(action.value, ["yes", "no", "unchecked"] as const)) return state;
      return { ...state, lost: { ...state.lost, incident: action.value } };
    case "lost.reset":
      return { ...state, lost: { marked: false, locked: false, sessionsRevoked: false, wipe: "none", incident: "" } };
    case "usb.set": {
      const s = action.settings;
      const next = { ...state.usb };
      if (pick(s.storage, ["allow", "readonly", "block"] as const)) next.storage = s.storage;
      for (const key of ["logging", "scan", "blockHid", "cloud", "loan"] as const) {
        if (typeof s[key] === "boolean") next[key] = s[key];
      }
      return { ...state, usb: next };
    }
    case "usb.approve": {
      if (!USB_DEVICES.some((device) => device.id === action.id)) return state;
      const approved = action.value ? (state.usb.approved.includes(action.id) ? state.usb.approved : [...state.usb.approved, action.id]) : state.usb.approved.filter((id) => id !== action.id);
      return { ...state, usb: { ...state.usb, approved } };
    }
    case "policy.set": {
      const s = action.settings;
      const next = { ...state.policy };
      if (pick(s.reportHours, [0, 1, 24, 48] as const)) next.reportHours = s.reportHours;
      if (pick(s.privacy, ["", "work-only", "everything"] as const)) next.privacy = s.privacy;
      if (typeof s.exceptions === "boolean") next.exceptions = s.exceptions;
      if (pick(s.reviewMonths, [0, 12, 24, 60] as const)) next.reviewMonths = s.reviewMonths;
      if (pick(s.owner, ["", "it-security", "sales"] as const)) next.owner = s.owner;
      return { ...state, policy: next };
    }
    case "policy.publish":
      return { ...state, policy: { ...state.policy, published: fingerprint(state) } };
    case "answer.set": {
      const question = QUESTIONS.find((item) => item.id === action.id);
      if (!question || !question.options.some((option) => option.id === action.value)) return state;
      return { ...state, answers: { ...state.answers, [action.id]: action.value } };
    }
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}
