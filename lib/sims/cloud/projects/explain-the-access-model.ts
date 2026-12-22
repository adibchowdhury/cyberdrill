import { PROD_ID, USER_NAME, createContosoCloud } from "../data";
import type { CloudState, RoleAssignment } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "access-model.txt";
const REQUEST_FILE = "priya-request.txt";

const SUPPORT = "jordan.lee@contoso.example";
const SHARED = "platform-admin@contoso.example";
const MOVED = "leo.brandt@contoso.example";
const PLATFORM = "sam.okafor@contoso.example";
const FINANCE = "finance.analyst@contoso.example";

const SUB = `/subscriptions/${PROD_ID}`;
const RG_WEB = `${SUB}/resourceGroups/rg-web`;
const RG_DATA = `${SUB}/resourceGroups/rg-data`;

const REQUEST_TEXT = `From: Priya Nair, Compliance Lead
Subject: Audit next month

The auditors will ask how staff sign in to our cloud apps and who can change
things. Three items from the incident log worry me:

  - a support technician (Jordan Lee) has Contributor on the whole
    subscription, but only ever restarts web servers
  - one shared admin account, platform-admin, is used by the whole platform
    team, so the log cannot say who deleted a resource group
  - Leo Brandt moved from the data team to Finance months ago and still has
    Contributor on rg-data

Please fix what you can in Contoso-Prod, leave everyone else's access alone,
and write me a one-page access model I can hand to the auditors.
`;

function assignment(principal: string, role: string, scope: string, n: number): RoleAssignment {
  return { id: `${scope}/providers/Microsoft.Authorization/roleAssignments/${String(n).padStart(8, "0")}-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`, principal, role, scope };
}

/** Contoso-Prod with the access problems from Priya's message. */
export function createAccessAuditCloud(): CloudState {
  const base = createContosoCloud();
  return {
    ...base,
    roleAssignments: [
      ...base.roleAssignments,
      assignment(SUPPORT, "Contributor", SUB, 11),
      assignment(SHARED, "Owner", SUB, 12),
      assignment(MOVED, "Contributor", RG_DATA, 13),
      assignment(FINANCE, "Reader", SUB, 14),
    ],
    files: { [REQUEST_FILE]: REQUEST_TEXT },
  };
}

function at(state: CloudState, principal: string) {
  return state.roleAssignments.filter((item) => item.principal.toLowerCase() === principal);
}

function lower(value: string) {
  return value.toLowerCase();
}

function has(state: CloudState, principal: string, role: string, scope: string) {
  return at(state, principal).some((item) => item.role === role && lower(item.scope) === lower(scope));
}

/** The access nobody asked to change is still in place. */
function othersIntact(state: CloudState) {
  return has(state, USER_NAME, "Owner", SUB) && has(state, FINANCE, "Reader", SUB) && has(state, "priya.shah@contoso.example", "Reader", RG_WEB);
}

function wideRole(item: RoleAssignment) {
  return item.role === "Owner" || item.role === "Contributor";
}

export const explainTheAccessModel: CloudProject = {
  path: "cloud-administration",
  phase: "identity-and-access",
  module: "identity-and-access-fundamentals",
  slug: "explain-the-access-model",
  notesFile: NOTES_FILE,
  notesHint: "A one-page access model for the auditors: authentication versus authorization, the two least-privilege fixes you made and why, and how single sign-on fits.",
  create: createAccessAuditCloud,
  ticket: {
    id: "REQ-3009",
    priority: "Normal",
    from: "Priya Nair, Compliance Lead",
    title: "Explain the Access Model",
    request:
      "Auditors want to know how people prove who they are and how we decide what they can do. Priya's message is in priya-request.txt. Review who has what in Contoso-Prod, fix the access that breaks least privilege, and write the access model for the auditors.",
    requirements: [
      "Work in Contoso-Prod and list its role assignments first",
      "The support technician keeps only what the job needs, on the web servers' resource group",
      "No shared admin account: the platform team works as named people",
      "Remove the access Leo kept after changing teams",
      "Leave everyone else's access as it is",
      "Write the access model in the notes file, using what you changed as the examples",
    ],
  },
  tasks: [
    {
      id: "audit",
      title: "List the role assignments in Contoso-Prod",
      lessonSlug: "lesson-2",
      check: (state) => {
        let onProd = false;
        return state.history.some((entry) => {
          const input = entry.input.trim();
          if (/^az\s+account\s+set\b/i.test(input) && entry.ok) onProd = /contoso-prod/i.test(input) || input.includes(PROD_ID);
          return entry.ok && onProd && /^az\s+role\s+assignment\s+list\b/i.test(input);
        });
      },
    },
    {
      id: "support",
      title: "Give the support technician only Virtual Machine Contributor on rg-web",
      lessonSlug: "lesson-2",
      check: (state) => {
        const mine = at(state, SUPPORT);
        return mine.length === 1 && has(state, SUPPORT, "Virtual Machine Contributor", RG_WEB) && othersIntact(state);
      },
    },
    {
      id: "shared",
      title: "Retire the shared admin account and give the platform team named access",
      lessonSlug: "lesson-2",
      check: (state) => {
        const named = at(state, PLATFORM);
        return at(state, SHARED).length === 0 && named.some((item) => wideRole(item) && lower(item.scope) !== lower(SUB)) && !named.some((item) => item.role === "Owner") && othersIntact(state);
      },
    },
    {
      id: "moved",
      title: "Remove the access Leo kept after moving teams",
      lessonSlug: "lesson-2",
      check: (state) => at(state, MOVED).length === 0 && othersIntact(state),
    },
    {
      id: "model",
      title: "Write the access model for the auditors",
      lessonSlug: "lesson-5",
      check: (state) => {
        const text = state.files[NOTES_FILE] ?? "";
        const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
        const authn = lines.some((line) => /authenticat/i.test(line) && /(prove|who you are|who they are|sign.?in|identity)/i.test(line));
        const authz = lines.some((line) => /authoriz|authoris/i.test(line) && /(what|may|can|permission|allowed|role)/i.test(line));
        const least = /least privilege/i.test(text) && /Virtual Machine Contributor/i.test(text) && /rg-web|resource group/i.test(text) && /(shared|platform-admin|named|individual)/i.test(text);
        const sso = lines.some((line) => /single sign.?on|SSO/i.test(line) && /(identity provider|IdP|directory|Entra|once|one sign)/i.test(line));
        return authn && authz && least && sso;
      },
    },
  ],
};
