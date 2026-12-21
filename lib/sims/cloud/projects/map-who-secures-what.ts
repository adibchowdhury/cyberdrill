import { PROD_ID, createContosoCloud } from "../data";
import type { CloudState } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "responsibility-map.txt";
const STAFF_FILE = "staff-changes.txt";
const DATA_SCOPE = `/subscriptions/${PROD_ID}/resourceGroups/rg-data`;
const CONTRACTOR = "sam.okafor@contoso.example";

const STAFF_TEXT = `Staff changes this quarter (from HR)
sam.okafor@contoso.example   contractor, left Contoso on 30 November
priya.shah@contoso.example   Compliance, still here (audit reader)
`;

/** The data group as the auditors found it: a former contractor still has Contributor on rg-data. */
export function createDataGroupCloud(): CloudState {
  const base = createContosoCloud();
  return {
    ...base,
    roleAssignments: [
      ...base.roleAssignments,
      { id: `${DATA_SCOPE}/providers/Microsoft.Authorization/roleAssignments/00000004-0000-4000-8000-000000000004`, principal: CONTRACTOR, role: "Contributor", scope: DATA_SCOPE },
      { id: `${DATA_SCOPE}/providers/Microsoft.Authorization/roleAssignments/00000005-0000-4000-8000-000000000005`, principal: "priya.shah@contoso.example", role: "Reader", scope: DATA_SCOPE },
    ],
    files: { [STAFF_FILE]: STAFF_TEXT },
  };
}

function lines(text: string) {
  return text.split("\n").map((line) => line.trim()).filter(Boolean);
}

/** Listed the resources of rg-data while Contoso-Prod was the chosen subscription. */
function listedDataGroup(state: CloudState) {
  let onProd = false;
  return state.history.some((entry) => {
    if (!entry.ok) return false;
    const input = entry.input.trim();
    if (/^az\s+account\s+set\b/i.test(input)) onProd = /contoso-prod/i.test(input) || input.includes(PROD_ID);
    return onProd && /^az\s+resource\s+list\b/i.test(input) && /(-g|--resource-group)[\s=]+rg-data\b/i.test(input);
  });
}

function reviewedAccess(state: CloudState) {
  let onProd = false;
  return state.history.some((entry) => {
    if (!entry.ok) return false;
    const input = entry.input.trim();
    if (/^az\s+account\s+set\b/i.test(input)) onProd = /contoso-prod/i.test(input) || input.includes(PROD_ID);
    return onProd && /^az\s+role\s+assignment\s+list\b/i.test(input) && /rg-data/i.test(input);
  });
}

const PROVIDER = /(microsoft|azure|provider)/i;
const CUSTOMER = /\b(we|us|our|contoso|customer|you|your)\b/i;

export const mapWhoSecuresWhat: CloudProject = {
  path: "cloud-administration",
  phase: "cloud-foundations",
  module: "shared-responsibility-and-cloud-security-basics",
  slug: "map-who-secures-what",
  notesFile: NOTES_FILE,
  notesHint: "Two parts. For the SQL server: what the provider secures and what Contoso secures, one duty per line, each line naming the SQL server. Then one line that names the three duties that stay with the customer in every service model.",
  create: createDataGroupCloud,
  ticket: {
    id: "REQ-3002",
    priority: "Normal",
    from: "Priya Nair, Compliance Lead",
    title: "Map Who Secures What",
    request:
      "Our auditors want to know which security tasks stay with us once our data is in Azure. Look at what runs in the data resource group, fix anything on our side of the line, protect the group from accidental deletion, and write down who is responsible for what. HR's list of staff changes is in staff-changes.txt.",
    requirements: [
      "Work in the Contoso-Prod subscription and list what is in rg-data",
      "Review who has access to rg-data and remove access that should no longer exist; keep the access that is still needed",
      "Add a CanNotDelete lock to rg-data",
      "In the notes file, write the provider's duties and Contoso's duties for the SQL server, one per line",
      "In the notes file, name the duties that stay with the customer in every service model",
    ],
  },
  tasks: [
    {
      id: "inventory",
      title: "List the resources in rg-data in Contoso-Prod",
      lessonSlug: "lesson-1",
      check: listedDataGroup,
    },
    {
      id: "review-access",
      title: "List the role assignments on rg-data",
      lessonSlug: "lesson-3",
      check: reviewedAccess,
    },
    {
      id: "remove-leaver",
      title: "Remove the former contractor's access and keep the auditor's Reader role",
      lessonSlug: "lesson-3",
      check: (state) =>
        !state.roleAssignments.some((item) => item.principal === CONTRACTOR) &&
        state.roleAssignments.some((item) => item.principal === "priya.shah@contoso.example" && item.role === "Reader" && item.scope === DATA_SCOPE) &&
        state.roleAssignments.some((item) => item.role === "Owner" && item.scope === `/subscriptions/${PROD_ID}`),
    },
    {
      id: "lock",
      title: "Add a CanNotDelete lock to rg-data",
      lessonSlug: "lesson-3",
      check: (state) => state.locks.some((lock) => lock.subscriptionId === PROD_ID && lock.resourceGroup === "rg-data" && lock.level === "CanNotDelete"),
    },
    {
      id: "sql-split",
      title: "Write the provider's duties and Contoso's duties for the SQL server",
      lessonSlug: "lesson-4",
      check: (state) => {
        const all = lines(state.files[NOTES_FILE] ?? "").filter((line) => /sql|database/i.test(line));
        const provider = all.some((line) => PROVIDER.test(line) && /(operating system|\bos\b|patch|engine|hardware|data cent|physical)/i.test(line) && !CUSTOMER.test(line));
        const customer = all.some((line) => CUSTOMER.test(line) && /(firewall|access|permission|account|data|identit)/i.test(line));
        return provider && customer;
      },
    },
    {
      id: "always-yours",
      title: "Name the duties that stay with the customer in every service model",
      lessonSlug: "lesson-3",
      check: (state) =>
        lines(state.files[NOTES_FILE] ?? "").some((line) => /\bdata\b|information/i.test(line) && /identit|account/i.test(line) && /device/i.test(line) && /(always|every|all)/i.test(line)),
    },
  ],
};
