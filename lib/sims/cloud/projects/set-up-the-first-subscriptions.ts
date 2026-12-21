import { DEV_ID, PROD_ID, TENANT_ID, USER_NAME, createContosoCloud } from "../data";
import type { CloudState } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "subscription-plan.txt";
const DEV_TEAM = "dev-team@contoso.example";
const CONTRACTOR = "jordan.blake@contoso.example";

const ACCESS_REVIEW = `Marcus Webb, IT Manager: starting in the cloud

We run the company website and a stock-control app, and developers are building a new version of both.
I want production kept safe from developer mistakes, rules like approved regions applied once, and
each environment billed on its own. Please settle the layout before anyone builds anything.

Access review (from HR and the team leads)
- dev-team@contoso.example: developers. Broad rights in development, read-only in production.
- jordan.blake@contoso.example: contractor, left in October. Should have no access anywhere.
- alex.morgan@contoso.example: you. Keeps Owner on both subscriptions to do the work.
- priya.shah@contoso.example: finance, Reader on rg-web. Leave as it is.
`;

const assignment = (principal: string, role: string, scope: string, index: number) => ({
  id: `${scope}/providers/Microsoft.Authorization/roleAssignments/1000000${index}-0000-4000-8000-00000000000${index}`,
  principal,
  role,
  scope,
});

/** The two Contoso subscriptions as they are on day one: both loose under the tenant root, with developers and a former contractor holding Contributor on production. */
export function createFirstDayCloud(): CloudState {
  const base = createContosoCloud();
  return {
    ...base,
    roleAssignments: [
      ...base.roleAssignments,
      assignment(DEV_TEAM, "Contributor", `/subscriptions/${PROD_ID}`, 1),
      assignment(CONTRACTOR, "Contributor", `/subscriptions/${PROD_ID}`, 2),
    ],
    files: { "access-review.txt": ACCESS_REVIEW },
  };
}

const scopeIs = (scope: string, id: string) => scope.toLowerCase() === `/subscriptions/${id}`.toLowerCase();
const inProd = (scope: string) => scope.toLowerCase().startsWith(`/subscriptions/${PROD_ID}`.toLowerCase());
const isChange = (input: string) => /^az\s+role\s+assignment\s+(create|delete)\b/i.test(input.trim());
const isList = (input: string) => /^az\s+role\s+assignment\s+list\b/i.test(input.trim());

export const setUpTheFirstSubscriptions: CloudProject = {
  path: "cloud-administration",
  phase: "cloud-foundations",
  module: "cloud-accounts-tenants-and-subscriptions",
  slug: "set-up-the-first-subscriptions",
  notesFile: NOTES_FILE,
  notesHint: "Write the plan for Marcus: how the subscriptions are grouped and why, who has which access, and the first-day security steps. Save it as subscription-plan.txt.",
  create: createFirstDayCloud,
  ticket: {
    id: "REQ-3003",
    priority: "Normal",
    from: "Marcus Webb, IT Manager",
    title: "Set Up the First Subscriptions",
    request:
      "We are starting in the cloud. Production and development are separate subscriptions, but nothing groups them and one contractor and the developers can still change production. Please set up the layout and fix access, then write the plan so I can approve it. The access review is in access-review.txt.",
    requirements: [
      "Sign in and look at the subscriptions and the tenant they trust",
      "Create two management groups under the tenant root, mg-prod and mg-nonprod, and keep the hierarchy flat",
      "Put Contoso-Prod in mg-prod and Contoso-Dev in mg-nonprod",
      "Developers (dev-team@contoso.example): read-only on Contoso-Prod, Contributor on Contoso-Dev",
      "Remove every role the former contractor still holds, and keep everyone else's access",
      "Check the role assignments again once you have changed them",
      "Write the plan in subscription-plan.txt, including why the environments are split and the first-day security steps",
    ],
  },
  tasks: [
    {
      id: "look",
      title: "Look at the subscriptions and the tenant",
      lessonSlug: "lesson-1",
      check: (state) => state.history.some((entry) => entry.ok && (/^az\s+account\s+(list|show)\b/i.test(entry.input.trim()) || /^Get-AzSubscription\b/i.test(entry.input.trim()))),
    },
    {
      id: "groups",
      title: "Create mg-prod and mg-nonprod under the tenant root",
      lessonSlug: "lesson-2",
      check: (state) => ["mg-prod", "mg-nonprod"].every((name) => state.managementGroups.some((group) => group.name === name && group.parent === TENANT_ID)),
    },
    {
      id: "place",
      title: "Put each subscription in its management group",
      lessonSlug: "lesson-2",
      check: (state) => {
        const prod = state.managementGroups.find((group) => group.name === "mg-prod");
        const nonprod = state.managementGroups.find((group) => group.name === "mg-nonprod");
        const placed = state.managementGroups.filter((group) => group.subscriptions.includes(PROD_ID) || group.subscriptions.includes(DEV_ID));
        return Boolean(prod?.subscriptions.includes(PROD_ID) && !prod.subscriptions.includes(DEV_ID) && nonprod?.subscriptions.includes(DEV_ID) && !nonprod.subscriptions.includes(PROD_ID) && placed.length === 2);
      },
    },
    {
      id: "prod-readonly",
      title: "Make developers read-only on production",
      lessonSlug: "lesson-4",
      check: (state) => {
        const theirs = state.roleAssignments.filter((item) => item.principal === DEV_TEAM && inProd(item.scope));
        return theirs.some((item) => item.role === "Reader" && scopeIs(item.scope, PROD_ID)) && theirs.every((item) => item.role === "Reader");
      },
    },
    {
      id: "dev-contributor",
      title: "Give developers Contributor on development",
      lessonSlug: "lesson-4",
      check: (state) => state.roleAssignments.some((item) => item.principal === DEV_TEAM && item.role === "Contributor" && scopeIs(item.scope, DEV_ID)),
    },
    {
      id: "contractor",
      title: "Remove the former contractor's access, and nobody else's",
      lessonSlug: "lesson-5",
      check: (state) => {
        const has = (principal: string, role: string, id: string) => state.roleAssignments.some((item) => item.principal === principal && item.role === role && scopeIs(item.scope, id));
        const priya = state.roleAssignments.some((item) => item.principal === "priya.shah@contoso.example" && item.role === "Reader" && item.scope.toLowerCase().endsWith("/resourcegroups/rg-web"));
        return !state.roleAssignments.some((item) => item.principal === CONTRACTOR) && has(USER_NAME, "Owner", PROD_ID) && has(USER_NAME, "Owner", DEV_ID) && priya;
      },
    },
    {
      id: "verify",
      title: "List the role assignments again after the changes",
      lessonSlug: "lesson-5",
      check: (state) => {
        const lastChange = state.history.reduce((found, entry, index) => (entry.ok && isChange(entry.input) ? index : found), -1);
        return lastChange >= 0 && state.history.some((entry, index) => index > lastChange && entry.ok && isList(entry.input));
      },
    },
    {
      id: "plan",
      title: "Write the plan: layout, access and first-day security",
      lessonSlug: "lesson-4",
      check: (state) => {
        const notes = state.files[NOTES_FILE] ?? "";
        return (
          /mg-prod/i.test(notes) &&
          /mg-nonprod/i.test(notes) &&
          /blast radius|developer mistake|mistake/i.test(notes) &&
          /cost|bill/i.test(notes) &&
          /\bmfa\b|multi-factor/i.test(notes) &&
          /emergency|break-glass|break glass/i.test(notes)
        );
      },
    },
  ],
};

