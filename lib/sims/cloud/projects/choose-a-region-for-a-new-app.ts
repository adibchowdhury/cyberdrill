import { PROD_ID, createContosoCloud } from "../data";
import type { CloudState } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "region-decision.txt";
const DRAFT_FILE = "first-draft-layout.txt";

const DRAFT_TEXT = `First draft layout for the new shop (from the agency)
Region: eastus (the portal default, left unchanged)
Web tier: vm-shop-1 and vm-shop-2, both in zone 1
Product photos: storage in the same region, locally redundant
Recovery: none planned

Olivia's rules
- Customer data stays in the UK or the EU
- One data centre failing must not take the shop offline
- A few hours of downtime is acceptable if a whole region is lost
- Orders from the last few minutes must not be lost
`;

/** Contoso-Prod as it is, plus the agency's first draft for the new shop. */
export function createRegionCloud(): CloudState {
  const base = createContosoCloud();
  return { ...base, files: { [DRAFT_FILE]: DRAFT_TEXT } };
}

const ALLOWED = ["uksouth", "ukwest", "northeurope", "westeurope"];
const lines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);
const normal = (text: string) => text.toLowerCase().replace(/\s/g, "");

function ranOnProd(state: CloudState, pattern: RegExp) {
  let onProd = false;
  return state.history.some((entry) => {
    if (!entry.ok) return false;
    const input = entry.input.trim();
    if (/^az\s+account\s+set\b/i.test(input)) onProd = /contoso-prod/i.test(input) || input.includes(PROD_ID);
    return onProd && pattern.test(input);
  });
}

function shopVms(state: CloudState) {
  return state.vms.filter((vm) => vm.subscriptionId === PROD_ID && vm.resourceGroup === "rg-shop");
}

export const chooseARegionForANewApp: CloudProject = {
  path: "cloud-administration",
  phase: "cloud-foundations",
  module: "regions-and-availability-zones",
  slug: "choose-a-region-for-a-new-app",
  notesFile: NOTES_FILE,
  notesHint:
    "Three parts, one per line: (1) the region you chose for the shop and why, naming latency and data residency; (2) the recovery region and why a second region is needed, which zones do not give you; (3) the RTO and the RPO that Olivia's needs describe.",
  create: createRegionCloud,
  ticket: {
    id: "REQ-3004",
    priority: "Normal",
    from: "Olivia Grant, Head of E-commerce",
    title: "Choose a Region for a New App",
    request:
      "We are launching a shop for UK and Irish customers. The agency's first draft is in first-draft-layout.txt and it uses the portal default region with both web servers in one data centre. Please check where our resource groups are today, make the right region the only choice for the shop, build the shop's servers and photo storage so one data centre failing cannot take it offline, and write down the decision for the board.",
    requirements: [
      "Work in the Contoso-Prod subscription and list the regions available to you and where the resource groups are today",
      "Stop anything being created outside the UK and the EU, with a policy on the subscription",
      "Create the resource group rg-shop in the best region for UK customers",
      "Create vm-shop-1 and vm-shop-2 in rg-shop, in different availability zones",
      "Create a storage account for product photos in rg-shop that is copied to the paired region",
      "In the notes file, record the region choice, the recovery region and the RTO and RPO",
    ],
  },
  tasks: [
    {
      id: "audit",
      title: "List the available regions and the resource groups in Contoso-Prod",
      lessonSlug: "lesson-1",
      check: (state) => state.history.some((entry) => entry.ok && /^az\s+account\s+list-locations\b/i.test(entry.input.trim())) && ranOnProd(state, /^az\s+group\s+list\b/i),
    },
    {
      id: "policy",
      title: "Assign an Allowed locations policy that only allows UK and EU regions",
      lessonSlug: "lesson-4",
      check: (state) =>
        state.policies.some((policy) => {
          if (policy.definition !== "allowed-locations" || policy.effect !== "Deny" || policy.scope.toLowerCase() !== `/subscriptions/${PROD_ID}`) return false;
          const regions = policy.parameter.split(/[\s,]+/).filter(Boolean).map(normal);
          return regions.length > 0 && regions.every((region) => ALLOWED.includes(region)) && regions.includes("uksouth");
        }),
    },
    {
      id: "group",
      title: "Create rg-shop in uksouth",
      lessonSlug: "lesson-4",
      check: (state) => state.resourceGroups.some((group) => group.subscriptionId === PROD_ID && group.name === "rg-shop" && group.location === "uksouth"),
    },
    {
      id: "zones",
      title: "Create vm-shop-1 and vm-shop-2 in uksouth, each in a different zone",
      lessonSlug: "lesson-2",
      check: (state) => {
        const vms = shopVms(state);
        const one = vms.find((vm) => vm.name === "vm-shop-1");
        const two = vms.find((vm) => vm.name === "vm-shop-2");
        return Boolean(one && two && one.location === "uksouth" && two.location === "uksouth" && one.zone && two.zone && one.zone !== two.zone);
      },
    },
    {
      id: "photos",
      title: "Create a geo-redundant storage account for product photos in rg-shop",
      lessonSlug: "lesson-3",
      check: (state) => state.storage.some((account) => account.subscriptionId === PROD_ID && account.resourceGroup === "rg-shop" && account.location === "uksouth" && account.sku === "Standard_GRS"),
    },
    {
      id: "choice",
      title: "Record the region choice with latency and data residency",
      lessonSlug: "lesson-4",
      check: (state) => lines(state.files[NOTES_FILE] ?? "").some((line) => /uk ?south|london/i.test(line) && /latency|close|near/i.test(line) && /(residen|uk or (the )?eu|law|legal|stay)/i.test(line)),
    },
    {
      id: "recovery",
      title: "Name the recovery region and why zones are not enough",
      lessonSlug: "lesson-3",
      check: (state) => lines(state.files[NOTES_FILE] ?? "").some((line) => /uk ?west/i.test(line) && /(second region|pair|recover|disaster)/i.test(line) && /(zone|region)/i.test(line) && /(not|only|inside|within|cannot|never)/i.test(line)),
    },
    {
      id: "objectives",
      title: "State the RTO and the RPO from Olivia's needs",
      lessonSlug: "lesson-3",
      check: (state) => {
        const text = lines(state.files[NOTES_FILE] ?? "");
        return text.some((line) => /\brto\b/i.test(line) && /(hour|downtime)/i.test(line)) && text.some((line) => /\brpo\b/i.test(line) && /(minute|order|data)/i.test(line));
      },
    },
  ],
};
