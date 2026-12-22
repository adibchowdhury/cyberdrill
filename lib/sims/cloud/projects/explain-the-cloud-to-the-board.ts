import { createContosoCloud, DEV_ID, PROD_ID } from "../data";
import { expectedModel, modelTag } from "../map";
import type { CloudState } from "../types";
import type { CloudProject } from "./types";

/** The finance team's test VM was shut down from inside Windows: Azure shows it Stopped, and it still bills for compute. */
function createBoardCloud(): CloudState {
  const state = createContosoCloud();
  return { ...state, vms: state.vms.map((vm) => (vm.name === "vm-test-01" ? { ...vm, powerState: "stopped" as const } : vm)) };
}

function labelOf(state: CloudState, name: string) {
  const item = state.resources.find((resource) => resource.subscriptionId === PROD_ID && resource.name === name);
  return item ? { item, tag: modelTag(item) } : null;
}

function labelled(state: CloudState, names: string[]) {
  return names.every((name) => {
    const found = labelOf(state, name);
    return found !== null && found.tag === expectedModel(found.item.type);
  });
}

/** A gentle note when a resource carries a model label the lessons do not support. */
function wrongLabel(state: CloudState, names: string[]) {
  for (const name of names) {
    const found = labelOf(state, name);
    if (!found || found.tag === null) continue;
    const want = expectedModel(found.item.type);
    if (found.tag === "other") return `${name} has a model tag, but the value is not exactly IaaS, PaaS or SaaS (capital letters matter).`;
    if (want && found.tag !== want) {
      return want === "IaaS"
        ? `${name} is tagged ${found.tag}, but Contoso patches and manages it: ask who looks after the operating system.`
        : `${name} is tagged ${found.tag}, but Microsoft runs the operating system and engine: ask what you actually upload or manage there.`;
    }
  }
  return null;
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
  notesFile: null,
  map: { subscriptions: [PROD_ID, DEV_ID] },
  create: createBoardCloud,
  ticket: {
    id: "REQ-3001",
    priority: "Normal",
    from: "Hannah Brooks, Operations Director",
    title: "Take Stock of Contoso's Cloud",
    request:
      "The board keeps saying \"move to the cloud\" but nobody can say what we would actually buy. Contoso already has subscriptions in Azure. Work through production, label what we run as IaaS, PaaS or SaaS so the board can see it on the map, get the web server ready for the sale-day traffic, and stop the old test VM costing money: finance shut it down from inside Windows last month and the board thinks that made it free.",
    requirements: [
      "Work in the Contoso-Prod subscription for the inventory and the labels",
      "Label each resource with a tag named model whose value is IaaS, PaaS or SaaS, and watch the resource map redraw",
      "Give vm-web-01 more CPU and memory for sale day (scale up to Standard_D2s_v5)",
      "The test VM vm-test-01 (Contoso-Dev) must stop costing compute money, and the cost view must show it",
    ],
  },
  tasks: [
    {
      id: "sign-in",
      title: "Sign in with the CLI and switch to the Contoso-Prod subscription",
      lessonSlug: "lesson-1",
      hint: "Everything in the cloud starts with who you are and which subscription you are in. Try az login, then az account set.",
      check: (state) => state.cli.signedIn && state.history.some((entry) => entry.ok && /^az\s+account\s+set\b/i.test(entry.input.trim()) && (/contoso-prod/i.test(entry.input) || entry.input.includes(PROD_ID))),
    },
    {
      id: "inventory",
      title: "List everything in Contoso-Prod with the CLI",
      lessonSlug: "lesson-1",
      hint: "The portal map shows the shape of it; the CLI gives you the exact resource IDs you will need next. az resource list is the command.",
      check: listedProd,
    },
    {
      id: "label-iaas",
      title: "Label both web VMs, vnet-prod and stwebprod01 as IaaS",
      lessonSlug: "lesson-2",
      hint: "az tag update takes --resource-id, --operation Merge and --tags. Ask yourself: for these four, who patches the operating system or manages the settings?",
      note: (state) => wrongLabel(state, ["vm-web-01", "vm-web-02", "vnet-prod", "stwebprod01"]),
      check: (state) => labelled(state, ["vm-web-01", "vm-web-02", "vnet-prod", "stwebprod01"]),
    },
    {
      id: "label-paas",
      title: "Label the SQL server sql-contoso-prod as PaaS",
      lessonSlug: "lesson-2",
      hint: "Nobody at Contoso installs patches on this one: Microsoft runs the engine and you bring the data. Tag it the same way, with the other model.",
      note: (state) => wrongLabel(state, ["sql-contoso-prod"]),
      check: (state) => labelled(state, ["sql-contoso-prod"]),
    },
    {
      id: "scale-up",
      title: "Scale vm-web-01 up to Standard_D2s_v5 for sale day",
      lessonSlug: "lesson-4",
      hint: "Scaling up means a bigger machine, not more of them. az vm resize needs the resource group, the name and --size.",
      note: (state) => (state.vms.some((vm) => vm.name === "vm-web-01" && vm.subscriptionId === PROD_ID && vm.size !== "Standard_B2s" && vm.size !== "Standard_D2s_v5") ? "That size is not the one the sale-day plan calls for: the plan is Standard_D2s_v5." : null),
      check: (state) => state.vms.some((vm) => vm.name === "vm-web-01" && vm.subscriptionId === PROD_ID && vm.size === "Standard_D2s_v5"),
    },
    {
      id: "deallocate",
      title: "Deallocate vm-test-01 in Contoso-Dev so compute billing stops",
      lessonSlug: "lesson-4",
      hint: "Look at vm-test-01 on the map: it says stopped, and the cost number next to it has not gone down. Which az vm command releases the compute?",
      note: (state) => (state.history.some((entry) => entry.ok && /^az\s+vm\s+stop\b/i.test(entry.input.trim())) && state.vms.some((vm) => vm.name === "vm-test-01" && vm.powerState === "stopped") ? "Stopped is not deallocated: a machine that is only shut down still holds its compute and still bills for it." : null),
      check: (state) => state.vms.some((vm) => vm.name === "vm-test-01" && vm.subscriptionId === DEV_ID && vm.powerState === "deallocated"),
    },
    {
      id: "cost-view",
      title: "Show in the cost view that vm-test-01 no longer has a compute charge",
      lessonSlug: "lesson-4",
      hint: "Proof for the board: the cost view (az consumption usage list, or Cost Management in the portal) should list vm-test-01 with only its disk.",
      check: (state) =>
        state.vms.some((vm) => vm.name === "vm-test-01" && vm.powerState === "deallocated") &&
        state.history.some((entry) => entry.ok && /^az\s+consumption\s+usage\s+list\b/i.test(entry.input.trim()) && entry.output.includes("vm-test-01") && !/Compute \(/.test(entry.output)),
    },
  ],
};
