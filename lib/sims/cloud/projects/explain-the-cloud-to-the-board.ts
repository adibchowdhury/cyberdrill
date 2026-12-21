import { createContosoCloud, DEV_ID, PROD_ID } from "../data";
import type { CloudState } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "board-notes.md";

/** The finance team's test VM was shut down from inside Windows: Azure shows it Stopped, and it still bills for compute. */
function createBoardCloud(): CloudState {
  const state = createContosoCloud();
  return { ...state, vms: state.vms.map((vm) => (vm.name === "vm-test-01" ? { ...vm, powerState: "stopped" as const } : vm)) };
}

function lines(text: string) {
  return text.split("\n").map((line) => line.trim()).filter(Boolean);
}

/** The service model a notes line names, or null when it names none or more than one. */
function modelOf(line: string): "IaaS" | "PaaS" | "SaaS" | null {
  const found = (["IaaS", "PaaS", "SaaS"] as const).filter((model) => new RegExp(`\\b${model}\\b`, "i").test(line));
  return found.length === 1 ? found[0] : null;
}

function classified(notes: string, subject: RegExp, expected: readonly string[]) {
  return lines(notes).some((line) => subject.test(line) && expected.includes(modelOf(line) ?? ""));
}

/** Listed the resources while Contoso-Prod was the chosen subscription. */
function listedProd(state: CloudState) {
  let onProd = false;
  let listed = false;
  for (const entry of state.history) {
    if (!entry.ok) continue;
    const input = entry.input.trim();
    if (/^az\s+account\s+set\b/i.test(input)) {
      onProd = /contoso-prod/i.test(input) || input.includes(PROD_ID);
    } else if (onProd && /^az\s+resource\s+list\b/i.test(input)) {
      listed = true;
    }
  }
  return listed;
}

export const explainTheCloudToTheBoard: CloudProject = {
  path: "cloud-administration",
  phase: "cloud-foundations",
  module: "what-is-cloud-computing",
  slug: "explain-the-cloud-to-the-board",
  notesFile: NOTES_FILE,
  notesHint: "A table for the board: one row per resource type with the service model (IaaS, PaaS or SaaS) and who manages what. Keep one resource type on each line.",
  create: createBoardCloud,
  ticket: {
    id: "REQ-3001",
    priority: "Normal",
    from: "Hannah Brooks, Operations Director",
    title: "Explain the Cloud to the Board",
    request:
      "The board keeps saying \"move to the cloud\" but nobody can say what we would actually buy. Contoso already has subscriptions in Azure: list what is in production and tell us, for each kind of resource, whether we are buying IaaS, PaaS or SaaS. Also, the finance team shut the old test VM down from inside Windows last month and the board thinks that means it is free. Check.",
    requirements: [
      "Work in the Contoso-Prod subscription for the inventory",
      "Classify each resource type you find (virtual machine, SQL database, storage account, virtual network) as IaaS, PaaS or SaaS in the notes file",
      "Write one line each for who manages what on the virtual machine and on the SQL database",
      "The test VM vm-test-01 (Contoso-Dev) must stop costing compute money, and the cost view must show it",
    ],
  },
  tasks: [
    {
      id: "sign-in",
      title: "Sign in with the CLI and switch to the Contoso-Prod subscription",
      lessonSlug: "lesson-1",
      check: (state) => state.cli.signedIn && state.history.some((entry) => entry.ok && /^az\s+account\s+set\b.*contoso-prod/i.test(entry.input.trim()) || entry.input.includes(PROD_ID)),
    },
    { id: "inventory", title: "List everything in Contoso-Prod", lessonSlug: "lesson-1", check: listedProd },
    {
      id: "classify",
      title: `Classify the virtual machine, SQL database, storage account and virtual network in ${NOTES_FILE}`,
      lessonSlug: "lesson-2",
      check: (state) => {
        const notes = state.files[NOTES_FILE] ?? "";
        return (
          classified(notes, /virtual ?machine|\bvms?\b/i, ["IaaS"]) &&
          classified(notes, /sql/i, ["PaaS"]) &&
          classified(notes, /storage/i, ["IaaS"]) &&
          classified(notes, /virtual ?network|\bvnet\b/i, ["IaaS"])
        );
      },
    },
    {
      id: "responsibility",
      title: "Note who manages what for the virtual machine and the SQL database",
      lessonSlug: "lesson-2",
      check: (state) => {
        const all = lines(state.files[NOTES_FILE] ?? "");
        const vm = all.some((line) => /virtual ?machine|\bvms?\b/i.test(line) && /(operating system|\bos\b|patch)/i.test(line) && /\b(we|you|customer|our|us)\b/i.test(line));
        const sql = all.some((line) => /sql/i.test(line) && /(microsoft|azure|provider)/i.test(line) && /(operating system|\bos\b|patch|platform|runtime)/i.test(line));
        return vm && sql;
      },
    },
    {
      id: "deallocate",
      title: "Deallocate vm-test-01 in Contoso-Dev so compute billing stops",
      lessonSlug: "lesson-4",
      check: (state) => state.vms.some((vm) => vm.name === "vm-test-01" && vm.subscriptionId === DEV_ID && vm.powerState === "deallocated"),
    },
    {
      id: "cost-view",
      title: "Show in the cost view that vm-test-01 no longer has a compute charge",
      lessonSlug: "lesson-4",
      check: (state) =>
        state.vms.some((vm) => vm.name === "vm-test-01" && vm.powerState === "deallocated") &&
        state.history.some((entry) => entry.ok && /^az\s+consumption\s+usage\s+list\b/i.test(entry.input.trim()) && entry.output.includes("vm-test-01") && !/Compute \(/.test(entry.output)),
    },
  ],
};
