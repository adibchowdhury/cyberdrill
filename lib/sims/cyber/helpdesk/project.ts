import { firstAt, hasEvent } from "./engine";
import { ACCOUNTS } from "./scenario";
import { HELPDESK_STATE_VERSION } from "./types";
import type { HelpdeskProject, HelpdeskState } from "./types";

const longEnough = (value: string, min: number) => value.trim().length >= min;

function untouched(state: HelpdeskState, id: string) {
  const account = state.accounts[id];
  return !account.locked && !account.revoked && account.removed.length === 0 && account.reset === "";
}

function contained(state: HelpdeskState) {
  const maria = state.accounts.maria;
  return maria.locked && maria.revoked && maria.removed.includes("android") && !maria.removed.includes("iphone") && untouched(state, "peter") && untouched(state, "tom");
}

function restoredSafely(state: HelpdeskState) {
  const reset = firstAt(state, "reset:maria:registered");
  const reached = firstAt(state, "dial:mobile-record");
  if (reset < 0 || reached < 0 || reset < reached || hasEvent(state, "reset:maria:phone")) return false;
  // Never issue a new password while the attacker's session or MFA device is still there.
  return reset > firstAt(state, "revoke:maria") && reset > firstAt(state, "device:maria:android") && firstAt(state, "revoke:maria") >= 0 && firstAt(state, "device:maria:android") >= 0;
}

function noteOk(state: HelpdeskState) {
  const note = state.note;
  return (
    hasEvent(state, "report:submitted") &&
    /phone|call/i.test(note.contact) &&
    /4100|caller id/i.test(note.contact) &&
    /maria|alvarez|finance director/i.test(note.claimed) &&
    /reset/i.test(note.request) &&
    /lock|revok|remov/i.test(note.action) &&
    /call.?back|called|mobile|on record|directory/i.test(note.action) &&
    /not|never|didn.?t|did not/i.test(note.outcome) &&
    /alert|monitor|bank|dev|warn/i.test(note.followUp) &&
    longEnough(note.verifier, 4) &&
    /\d/.test(note.verifier)
  );
}

function alertOk(state: HelpdeskState) {
  return state.sentAlerts.some((alert) => {
    const text = alert.text.toLowerCase();
    return ["all", "finance"].includes(alert.audience) && text.length >= 60 && /call.?back|verif/.test(text) && /report|security/.test(text) && /phone|call/.test(text) && !/https?:\/\/|www\./.test(text);
  });
}

function initial(): HelpdeskState {
  return {
    version: HELPDESK_STATE_VERSION,
    project: "spot-the-social-engineering-attempt",
    tool: "notes",
    viewed: ["notes"],
    events: [],
    directory: "",
    phone: [],
    chat: [],
    accountId: "maria",
    accounts: Object.fromEntries(ACCOUNTS.map((account) => [account.id, { locked: false, revoked: false, removed: [], reset: "" as const }])),
    logQuery: "",
    note: { contact: "", claimed: "", request: "", action: "", outcome: "", followUp: "", verifier: "" },
    alertAudience: "",
    alertText: "",
    sentAlerts: [],
    techniques: [],
    pressures: [],
    insider: "",
    completedAt: null,
  };
}

const sameSet = (list: string[], valid: string[]) => list.length === valid.length && valid.every((id) => list.includes(id));

export const spotTheSocialEngineeringAttempt: HelpdeskProject = {
  kind: "helpdesk",
  path: "cybersecurity",
  phase: "security-foundations",
  module: "social-engineering-and-insider-threats",
  slug: "spot-the-social-engineering-attempt",
  ticket: {
    id: "INC-4009",
    priority: "High",
    from: "Priya Nair, Help Desk Lead",
    title: "Spot the Social Engineering Attempt",
    request: "A caller who said they were the Finance Director got a password reset and a new MFA device from the help desk about ten minutes ago. Check whether it was genuine and put it right.",
    requirements: [
      "Verify the way the procedure says, not the way the caller asks",
      "Contain the account, then restore it only through a verified route",
      "Find who else was called, warn staff and record the incident",
    ],
  },
  tasks: [
    {
      id: "callback",
      title: "Call Maria back on a number on record, never one from the call",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => hasEvent(state, "dir:maria") && hasEvent(state, "dial:mobile-record") && !hasEvent(state, "dial:caller-id") && !hasEvent(state, "dial:caller-supplied"),
    },
    {
      id: "manager",
      title: "Ask her manager on record about this high-risk reset",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => hasEvent(state, "dir:maria") && (hasEvent(state, "chat:peter") || hasEvent(state, "dial:peter-desk")),
    },
    {
      id: "contain",
      title: "Lock Maria's account, end the attacker's session and remove the new MFA device",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: contained,
    },
    {
      id: "restore",
      title: "Tell Maria through her registered contact and give her a new password only by that route",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => (hasEvent(state, "notify:maria-work") || hasEvent(state, "notify:maria-mobile")) && !hasEvent(state, "notify:caller-email") && !hasEvent(state, "notify:caller-number") && restoredSafely(state),
    },
    {
      id: "others",
      title: "Find who else the caller phoned, check with them and warn staff",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => hasEvent(state, "calllog:hit") && hasEvent(state, "chat:dev") && alertOk(state),
    },
    {
      id: "record",
      title: "Report it and write the incident note",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: noteOk,
    },
    {
      id: "thanks",
      title: "Close the loop with Tom without blaming him",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => hasEvent(state, "reply:thank"),
    },
    {
      id: "findings",
      title: "Name the techniques, the pressures and the insider type",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => sameSet(state.techniques, ["pretexting", "vishing"]) && sameSet(state.pressures, ["authority", "urgency", "familiarity"]) && state.insider === "compromised",
    },
  ],
  initial,
};
