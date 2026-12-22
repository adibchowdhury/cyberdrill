import { DEV_ID, PROD_ID, createContosoCloud } from "../data";
import { costRows } from "../ops";
import type { CloudState } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "estimate.txt";
const SHEET_FILE = "prices.txt";
const REQUEST_FILE = "tom-request.txt";

const SHEET_TEXT = `Price sheet (sample cost units per month, teaching figures only, not real prices)
Always-on resources are priced for 730 hours a month. Pay-as-you-go, no commitment.

Virtual machine compute, Standard_B2s, Linux    30
Virtual machine compute, Standard_D4s_v5        140
Managed disk (each VM has one)                  5
Public IP address (static)                      3
Blob storage account, Hot tier                  2
Network interface                               0
Outbound traffic: free allowance covers the first 100 GB a month
`;

const REQUEST_TEXT = `From Tom Fischer, Project Manager
The booking web app will run on what already exists in the rg-web resource group
in Contoso-Prod: roughly 100 GB of downloads a month, and it could double after launch.
The team may drop the project after six months if it does not take off.
Finance also says the bill for the Contoso-Dev sandbox looks high. If a server there
is idle, stop paying for its compute but keep the disk so nothing is lost.
`;

/** Contoso with the price sheet and Tom's note. The idle dev server is vm-test-01 in the sandbox. */
export function createCostCloud(): CloudState {
  const base = createContosoCloud();
  return { ...base, files: { [SHEET_FILE]: SHEET_TEXT, [REQUEST_FILE]: REQUEST_TEXT } };
}

/** The monthly total of the web resource group as it is when the learner starts. */
export const WEB_TOTAL = costRows(createContosoCloud(), PROD_ID)
  .filter((row) => row.resourceGroup === "rg-web")
  .reduce((sum, row) => sum + row.cost, 0);

const lines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);

function onProdRan(state: CloudState, pattern: RegExp) {
  let onProd = false;
  return state.history.some((entry) => {
    if (!entry.ok) return false;
    const input = entry.input.trim();
    if (/^az\s+account\s+set\b/i.test(input)) onProd = /contoso-prod/i.test(input) || input.includes(PROD_ID);
    return onProd && pattern.test(input);
  });
}

const RISKS: RegExp[] = [
  /(traffic|egress|bandwidth|data out|downloads?)/i,
  /(left running|forgotten|idle|still bill|orphan|never deleted|not deleted|stopped)/i,
  /(log|storage).*(grow|unlimited|no limit)|grow.*(log|storage)/i,
  /(untagged|no tag|no owner|owner tag|unowned)/i,
  /(commit|reservation|spot|evict)/i,
  /(free (tier|allowance)|trial|credit).*(end|expire|limit|exceed|over)/i,
];

export const estimateTheMonthlyCost: CloudProject = {
  path: "cloud-administration",
  phase: "cloud-foundations",
  module: "cloud-pricing-and-billing-basics",
  slug: "estimate-the-monthly-cost",
  notesFile: NOTES_FILE,
  notesHint:
    "Four parts, one per line: a line per priced item with its monthly figure (VM, disk, public IP, storage); a line starting Total with the sum for rg-web; a line starting Assumptions naming the region, operating system, 730 hours and the pricing option; then three lines starting Risk, each a different thing that could raise the bill.",
  create: createCostCloud,
  ticket: {
    id: "REQ-3008",
    priority: "Normal",
    from: "Tom Fischer, Project Manager",
    title: "Estimate the Monthly Cost",
    request:
      "Before I ask for budget: roughly what will the web tier cost per month, and what could make that number go up? The price sheet is prices.txt and my note is tom-request.txt. Finance also wants the idle server in the dev sandbox to stop costing compute.",
    requirements: [
      "Work in the Contoso-Prod subscription and list the resources in rg-web from the command line",
      "Look at the cost view for the subscription, then price each resource from prices.txt and add up the monthly total for rg-web",
      "Deallocate the idle server in the Contoso-Dev sandbox so its compute stops billing, and keep it",
      "In the notes file, write the monthly total, your assumptions and three cost risks",
    ],
  },
  tasks: [
    {
      id: "inventory",
      title: "List the resources in rg-web in Contoso-Prod",
      lessonSlug: "lesson-1",
      check: (state) => onProdRan(state, /^az\s+resource\s+list\b/i) && onProdRan(state, /(-g|--resource-group)[\s=]+rg-web\b/i),
    },
    {
      id: "cost-view",
      title: "Open the cost view for Contoso-Prod",
      lessonSlug: "lesson-5",
      check: (state) => onProdRan(state, /^az\s+consumption\s+usage\s+list\b/i),
    },
    {
      id: "total",
      title: "Write the priced items and the correct monthly total for rg-web",
      lessonSlug: "lesson-4",
      check: (state) => {
        const text = lines(state.files[NOTES_FILE] ?? "");
        const total = text.some((line) => /^total\b/i.test(line) && new RegExp(`(^|[^0-9.])${WEB_TOTAL}(?![0-9.])`).test(line) && !/\b215\b/.test(line));
        const parts = [/(vm|virtual machine|compute)/i, /disk/i, /(public ip|\bip\b)/i, /storage/i].every((part) => text.some((line) => part.test(line) && /\d/.test(line) && !/^total\b/i.test(line)));
        return total && parts;
      },
    },
    {
      id: "deallocate",
      title: "Deallocate the idle dev server and keep it",
      lessonSlug: "lesson-1",
      check: (state) => {
        const vm = state.vms.find((item) => item.subscriptionId === DEV_ID && item.name === "vm-test-01");
        return Boolean(vm && vm.powerState === "deallocated" && state.resources.some((item) => item.name === "vm-test-01"));
      },
    },
    {
      id: "assumptions",
      title: "State the assumptions behind the total",
      lessonSlug: "lesson-4",
      check: (state) =>
        lines(state.files[NOTES_FILE] ?? "").some(
          (line) => /^assum/i.test(line) && /730/.test(line) && /(west ?europe|region)/i.test(line) && /linux/i.test(line) && /(pay[- ]as[- ]you[- ]go|no commitment|on[- ]demand)/i.test(line),
        ),
    },
    {
      id: "risks",
      title: "Name three different cost risks",
      lessonSlug: "lesson-5",
      check: (state) => {
        const risks = lines(state.files[NOTES_FILE] ?? "").filter((line) => /^risks?\b/i.test(line));
        const used = new Set<number>();
        for (const line of risks) {
          const index = RISKS.findIndex((pattern, i) => !used.has(i) && pattern.test(line));
          if (index >= 0) used.add(index);
        }
        return used.size >= 3;
      },
    },
  ],
};
