import { PROD_ID, createContosoCloud } from "../data";
import type { CloudResource, CloudState } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "tagging-standard.txt";
const OWNERS_FILE = "owners.txt";
const REQUIRED_TAGS = ["owner", "environment", "cost-centre"] as const;

/** Who owns what, as the team leads told the learner. Fictional teams and cost centres. */
const OWNERS: Record<string, { owner: string; costCentre: string }> = {
  "rg-web": { owner: "web-team", costCentre: "CC1042" },
  "rg-data": { owner: "data-team", costCentre: "CC2210" },
  "rg-network": { owner: "infra-team", costCentre: "CC3005" },
};

const OWNERS_TEXT = `Who owns what in Contoso-Prod (from the team leads)
rg-web      owner: web-team     cost-centre: CC1042
rg-data     owner: data-team    cost-centre: CC2210
rg-network  owner: infra-team   cost-centre: CC3005
Everything in Contoso-Prod is production, so environment is prod.
`;

function withTags(resource: CloudResource, tags: Record<string, string> | null): CloudResource {
  return { ...resource, tags };
}

/** The Contoso subscription as it is before the clean-up: some resources untagged, some with the wrong tag name. */
export function createUntaggedContosoCloud(): CloudState {
  const base = createContosoCloud();
  const tags: Record<string, Record<string, string> | null> = {
    "vm-web-01": { environment: "prod", app: "webshop" },
    "vm-web-02": { environment: "prod", app: "webshop", "owned-by": "web-team" },
    "nic-web-01": { environment: "prod", app: "webshop" },
    "nic-web-02": null,
    "pip-web-01": { owner: "web-team", environment: "prod", "cost-centre": "CC1042" },
    "stwebprod01": null,
    "sql-contoso-prod": null,
    "sql-contoso-prod/orders": null,
    "stbackupprod01": { "owned-by": "data-team" },
    "vnet-prod": { environment: "prod" },
    "nsg-prod": null,
  };
  return {
    ...base,
    resources: base.resources.map((item) => (item.subscriptionId === PROD_ID && item.name in tags ? withTags(item, tags[item.name]) : item)),
    files: { [OWNERS_FILE]: OWNERS_TEXT },
  };
}

const originalExtraTags = new Map(
  createUntaggedContosoCloud()
    .resources.filter((item) => item.tags && "app" in item.tags)
    .map((item) => [item.name, item.tags!.app] as const),
);

function tagValue(resource: CloudResource, key: string) {
  const found = Object.keys(resource.tags ?? {}).find((name) => name.toLowerCase() === key);
  return found ? resource.tags![found] : undefined;
}

function prodResources(state: CloudState) {
  return state.resources.filter((item) => item.subscriptionId === PROD_ID);
}

function mentions(text: string, pattern: RegExp) {
  return pattern.test(text);
}

export const tidyAnUntaggedSubscription: CloudProject = {
  path: "cloud-administration",
  phase: "cloud-foundations",
  module: "resource-groups-and-tagging",
  slug: "tidy-an-untagged-subscription",
  notesFile: NOTES_FILE,
  create: createUntaggedContosoCloud,
  ticket: {
    id: "REQ-3007",
    priority: "Normal",
    from: "Sofia Patel, Cloud Finance Lead",
    title: "Tidy an Untagged Subscription",
    request: "Half our resources have no owner and nobody knows which team to bill. Please set a tagging standard and fix the existing ones.",
    requirements: [
      "Work in the Contoso-Prod subscription",
      "Required tags: owner, environment and cost-centre (the team leads' answers are in owners.txt)",
      "Write the naming convention and the tag standard in tagging-standard.txt",
      "Keep the tags resources already have; do not wipe them",
      "Use one tag name for the owner on every resource",
      "Protect the production web group, rg-web, from deletion with a lock",
    ],
  },
  tasks: [
    {
      id: "naming",
      title: "Write the naming convention",
      lessonSlug: "lesson-2",
      check: (state) => {
        const notes = state.files[NOTES_FILE] ?? "";
        const example = /\b[a-z]{2,5}-[a-z0-9]+-(dev|test|prod)(-[a-z0-9]+)*\b/i.test(notes);
        return mentions(notes, /naming|pattern|convention/i) && example && mentions(notes, /\bdev\b/i) && mentions(notes, /\bprod\b/i);
      },
    },
    {
      id: "standard",
      title: "Define the required tags",
      lessonSlug: "lesson-3",
      check: (state) => {
        const notes = (state.files[NOTES_FILE] ?? "").toLowerCase();
        return REQUIRED_TAGS.every((tag) => notes.includes(tag));
      },
    },
    {
      id: "find",
      title: "Find the resources with no owner tag",
      lessonSlug: "lesson-5",
      check: (state) =>
        state.history.some((entry) => entry.ok && entry.shell === "bash" && /^az\s+resource\s+list\b/i.test(entry.input.trim()) && /--query/.test(entry.input) && /\btags\b/.test(entry.input)),
    },
    {
      id: "apply",
      title: "Apply the tags to the existing resources",
      lessonSlug: "lesson-3",
      check: (state) => {
        const items = prodResources(state);
        if (!items.length) return false;
        return items.every((item) => {
          const expected = OWNERS[item.resourceGroup];
          if (!expected) return false;
          const keys = Object.keys(item.tags ?? {}).map((key) => key.toLowerCase());
          const extra = originalExtraTags.get(item.name);
          return (
            tagValue(item, "owner") === expected.owner &&
            tagValue(item, "environment") === "prod" &&
            tagValue(item, "cost-centre") === expected.costCentre &&
            !keys.includes("owned-by") &&
            (extra === undefined || tagValue(item, "app") === extra)
          );
        });
      },
    },
    {
      id: "lock",
      title: "Add a lock to the production group",
      lessonSlug: "lesson-4",
      check: (state) =>
        state.resourceGroups.some((item) => item.subscriptionId === PROD_ID && item.name === "rg-web") &&
        state.locks.some((lock) => lock.subscriptionId === PROD_ID && lock.resourceGroup === "rg-web" && lock.level === "CanNotDelete"),
    },
  ],
};

