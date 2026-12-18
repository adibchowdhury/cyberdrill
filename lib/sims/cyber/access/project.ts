import { breaksSeparationOfDuties, rolesAreLeastPrivilege } from "./engine";
import { FINDINGS, MFA_SCENARIOS, PEOPLE, SHARED_ACCOUNT, SSO_STATEMENTS } from "./scenario";
import { ACCESS_STATE_VERSION } from "./types";
import type { AccessProject, AccessState, RoleId } from "./types";

function initial(): AccessState {
  return {
    version: ACCESS_STATE_VERSION,
    project: "fix-weak-sign-in-practices",
    tool: "audit",
    viewed: ["audit"],
    ratings: {},
    mfa: {},
    grants: { "payroll-clerk": [], "ap-clerk": [], approver: [], "help-desk": [], "it-admin": [] } as Record<RoleId, never[]>,
    assignments: {},
    sharedDisabled: false,
    adminSeparate: false,
    ssoStatements: [],
    note: "",
    completedAt: null,
  };
}

export const fixWeakSignInPractices: AccessProject = {
  kind: "access",
  path: "cybersecurity",
  phase: "security-foundations",
  module: "identity-authentication-and-access-control",
  slug: "fix-weak-sign-in-practices",
  ticket: {
    id: "CHG-4006",
    priority: "High",
    from: "Marcus Lee - Internal Auditor",
    title: "Fix Weak Sign-in Practices",
    request:
      "The audit found shared accounts, no MFA and passwords reused across systems. Propose changes that fix each finding.",
    requirements: ["Remove shared accounts", "Require MFA for remote access", "Define roles with least privilege"],
  },
  tasks: [
    {
      id: "rank",
      title: "Rank the audit findings by risk",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => state.viewed.includes("log") && FINDINGS.every((finding) => state.ratings[finding.id] && finding.accepted.includes(state.ratings[finding.id] as "high")),
    },
    {
      id: "mfa",
      title: "Choose MFA methods",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => MFA_SCENARIOS.every((scenario) => scenario.accepted.includes(state.mfa[scenario.id])),
    },
    {
      id: "roles",
      title: "Design roles with least privilege and retire the shared account",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) =>
        rolesAreLeastPrivilege(state.grants) &&
        !breaksSeparationOfDuties(state.grants) &&
        state.adminSeparate &&
        state.sharedDisabled &&
        PEOPLE.every((person) => state.assignments[person.id] === person.role),
    },
    {
      id: "sso",
      title: "Explain SSO benefits and risks",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => SSO_STATEMENTS.every((item) => state.ssoStatements.includes(item.id) === item.valid),
    },
    {
      id: "note",
      title: "Write the change proposal",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const note = state.note.toLowerCase();
        return state.note.trim().length >= 120 && note.includes(SHARED_ACCOUNT) && /mfa|multi-factor/.test(note) && /least privilege/.test(note) && /sso|single sign-on/.test(note);
      },
    },
  ],
  initial,
};
