import { PROD_ID, USER_NAME, createContosoCloud } from "../data";
import type { CloudState, RoleAssignment } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "access-changes.txt";
const REQUEST_FILE = "marcus-request.txt";

const ANA = "ana.silva@contoso.example";
const BEN = "ben.okoye@contoso.example";
const CHEN = "chen.wei@contoso.example";
const DEPLOYERS = "sg-web-deployers@contoso.example";
const HELPDESK = "sg-helpdesk@contoso.example";
const MANAGERS = "sg-finance-managers@contoso.example";

const SUB = `/subscriptions/${PROD_ID}`;
const RG_WEB = `${SUB}/resourceGroups/rg-web`;

const REQUEST_TEXT = `From: Marcus Webb, IT Manager
Subject: Security review: Owners (CHG-3011)

The review found three people with Owner on the whole Contoso-Prod subscription.

  - Ana Silva deploys the web app and only works in rg-web
  - Ben Okoye restarts virtual machines for the help desk
  - Chen Wei reviews spending and must not change anything

The groups sg-web-deployers, sg-helpdesk and sg-finance-managers already exist
and hold the right people. Give each group the narrowest role that does the job,
at the narrowest scope that works, and only then remove the Owner assignments.
Keep a record of every change for the auditors, with the ticket reference.
Do not touch anyone else's access.
`;

function assignment(principal: string, role: string, scope: string, n: number): RoleAssignment {
  return { id: `${scope}/providers/Microsoft.Authorization/roleAssignments/${String(n).padStart(8, "0")}-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`, principal, role, scope };
}

/** Contoso-Prod where three people hold Owner on the whole subscription. */
export function createExcessPermissionsCloud(): CloudState {
  const base = createContosoCloud();
  return {
    ...base,
    roleAssignments: [
      ...base.roleAssignments,
      assignment(ANA, "Owner", SUB, 21),
      assignment(BEN, "Owner", SUB, 22),
      assignment(CHEN, "Owner", SUB, 23),
    ],
    files: { [REQUEST_FILE]: REQUEST_TEXT },
  };
}

function lower(value: string) {
  return value.toLowerCase();
}

function at(state: CloudState, principal: string) {
  return state.roleAssignments.filter((item) => lower(item.principal) === principal);
}

function has(state: CloudState, principal: string, role: string, scope: string) {
  return at(state, principal).some((item) => item.role === role && lower(item.scope) === lower(scope));
}

/** The access nobody asked to change is still in place. */
function othersIntact(state: CloudState) {
  return has(state, USER_NAME, "Owner", SUB) && has(state, "priya.shah@contoso.example", "Reader", RG_WEB);
}

/** Every successful command, in order. */
function commands(state: CloudState) {
  return state.history.filter((entry) => entry.ok).map((entry) => entry.input.trim().replace(/\s+/g, " "));
}

/** The new group access was created before the person's Owner assignment was removed. */
function addedBeforeRemoved(state: CloudState, group: string, person: string) {
  const list = commands(state).map((line) => lower(line));
  const added = list.findIndex((line) => /^az role assignment create\b/.test(line) && line.includes(group));
  const removed = list.findIndex((line) => /^az role assignment delete\b/.test(line) && line.includes(person));
  return added >= 0 && removed > added;
}

function onlyGroupAccess(state: CloudState, group: string, role: string, scope: string, person: string) {
  const mine = at(state, group);
  return mine.length === 1 && has(state, group, role, scope) && at(state, person).length === 0 && addedBeforeRemoved(state, group, person) && othersIntact(state);
}

export const fixExcessPermissions: CloudProject = {
  path: "cloud-administration",
  phase: "identity-and-access",
  module: "azure-rbac-roles-and-scopes",
  slug: "fix-excess-permissions",
  notesFile: NOTES_FILE,
  notesHint: "A record for the auditors: the ticket reference CHG-3011, and for each of Ana, Ben and Chen the role you gave, the scope, the group and why that is the least access that works.",
  create: createExcessPermissionsCloud,
  ticket: {
    id: "CHG-3011",
    priority: "High",
    from: "Marcus Webb, IT Manager",
    title: "Fix Excess Permissions",
    request:
      "Our security review found three Owners on the Contoso-Prod subscription. Marcus's message is in marcus-request.txt. List the assignments, give each group the narrowest role and scope that does the job, add the new access before removing the old, and record every change.",
    requirements: [
      "Work in Contoso-Prod and list its role assignments first",
      "Ana's deployments: Contributor for sg-web-deployers on rg-web only",
      "Ben's restarts: Virtual Machine Contributor for sg-helpdesk on rg-web",
      "Chen's spending reviews: a read-only role for sg-finance-managers",
      "Give the group access first, then remove each person's Owner assignment",
      "Leave everyone else's access alone",
      "Record every change with the ticket reference in the notes file",
    ],
  },
  tasks: [
    {
      id: "audit",
      title: "List the role assignments in Contoso-Prod",
      lessonSlug: "lesson-4",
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
      id: "ana",
      title: "Replace Ana's Owner with Contributor for sg-web-deployers on rg-web",
      lessonSlug: "lesson-3",
      check: (state) => onlyGroupAccess(state, DEPLOYERS, "Contributor", RG_WEB, ANA),
    },
    {
      id: "ben",
      title: "Replace Ben's Owner with Virtual Machine Contributor for sg-helpdesk on rg-web",
      lessonSlug: "lesson-2",
      check: (state) => onlyGroupAccess(state, HELPDESK, "Virtual Machine Contributor", RG_WEB, BEN),
    },
    {
      id: "chen",
      title: "Replace Chen's Owner with a read-only role for sg-finance-managers",
      lessonSlug: "lesson-2",
      check: (state) => {
        const mine = at(state, MANAGERS);
        const readOnly = mine.length === 1 && (mine[0].role === "Reader" || mine[0].role === "Cost Management Reader") && (lower(mine[0].scope) === lower(SUB));
        return readOnly && at(state, CHEN).length === 0 && addedBeforeRemoved(state, MANAGERS, CHEN) && othersIntact(state);
      },
    },
    {
      id: "record",
      title: "Record every change with the ticket reference",
      lessonSlug: "lesson-4",
      check: (state) => {
        const text = state.files[NOTES_FILE] ?? "";
        const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
        const ticket = /CHG-3011/.test(text);
        const covers = (name: RegExp, role: RegExp) => lines.some((line) => name.test(line) && role.test(line) && /rg-web|resource group|subscription/i.test(line));
        return ticket && covers(/Ana|sg-web-deployers/i, /Contributor/i) && covers(/Ben|sg-helpdesk/i, /Virtual Machine Contributor/i) && covers(/Chen|sg-finance-managers/i, /Reader/i) && /(least privilege|narrowest)/i.test(text);
      },
    },
  ],
};
