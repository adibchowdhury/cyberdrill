import { COST_CENTER, FINANCE_EMAIL, IT_ADMINS_ID, groupScope, subScope } from "../azure";
import { azureAdmin } from "../machines/azure-admin";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const tagged = (tags: Record<string, string>) => tags.CostCenter === COST_CENTER;

// One resource group per environment, with exactly these names.
export function groupsCreated(state: MachineState) {
  const groups = state.azure?.groups ?? [];
  return ["rg-prod", "rg-test"].every((name) => groups.some((group) => group.name === name));
}

// Everything is in East US, which is where the users are and where the data must stay.
export function inEastUs(state: MachineState) {
  const azure = state.azure;
  if (!azure || !groupsCreated(state) || azure.vnets.length === 0) return false;
  return azure.groups.every((group) => group.location === "eastus") && azure.vnets.every((vnet) => vnet.location === "eastus");
}

// vnet-hub in rg-prod, 10.100.0.0/16, with snet-shared and snet-app on the planned ranges (Azure refuses overlaps).
export function hubBuilt(state: MachineState) {
  const vnet = state.azure?.vnets.find((item) => item.name === "vnet-hub" && item.group === "rg-prod");
  if (!vnet || vnet.prefixes.length !== 1 || vnet.prefixes[0] !== "10.100.0.0/16") return false;
  const subnet = (name: string, prefix: string) => vnet.subnets.some((item) => item.name === name && item.prefix === prefix);
  return subnet("snet-shared", "10.100.1.0/24") && subnet("snet-app", "10.100.2.0/24");
}

// IT-Admins: Contributor on rg-test and nothing else, not even something narrower somewhere wider.
export function accessLeastPrivilege(state: MachineState) {
  const azure = state.azure;
  if (!azure) return false;
  const mine = azure.roles.filter((role) => eq(role.assignee, IT_ADMINS_ID));
  const good = mine.some((role) => role.role === "Contributor" && role.scope === groupScope(azure, "rg-test"));
  return good && mine.length === 1 && azure.roles.every((role) => role.assignee === IT_ADMINS_ID);
}

export function costTagsEverywhere(state: MachineState) {
  const azure = state.azure;
  if (!azure || !groupsCreated(state)) return false;
  return azure.groups.every((group) => tagged(group.tags)) && azure.vnets.length > 0 && azure.vnets.every((vnet) => tagged(vnet.tags));
}

// A subscription budget that sends an alert at 80% to the finance mailbox (not just a budget with no alert).
export function budgetAlert(state: MachineState) {
  const azure = state.azure;
  if (!azure) return false;
  return azure.budgets.some((budget) => budget.scope === subScope(azure) && budget.amount > 0 && budget.thresholds.includes(80) && budget.emails.some((email) => eq(email, FINANCE_EMAIL)));
}

export const setUpAnAzureEnvironment: SimProject = {
  path: "windows-administration",
  phase: "cloud-and-hybrid-administration",
  module: "microsoft-azure-fundamentals",
  slug: "set-up-an-azure-environment",
  machine: azureAdmin,
  ticket: {
    id: "REQ-2059",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Set Up an Azure Environment",
    request: `We're starting in Azure. Set it up properly from day one. You are signed in to the new, empty subscription Harborline-Azure from IT-CLOUD01. My notes are in C:\\Azure\\startup-notes.txt: the region, the environments, the network plan, which group gets what access, the tag and the budget. Use the Azure CLI (az) or the Az PowerShell module. Useful commands: az group create, az network vnet create, az network vnet subnet create, az ad group show, az role assignment create, az tag update, New-AzConsumptionBudget. Check your work with az group list, az network vnet list and az role assignment list.`,
    access: { username: "Administrator", password: azureAdmin.administratorPassword },
    requirements: [
      "Resource groups rg-prod and rg-test, one per environment",
      "Everything in East US (eastus)",
      "Virtual network vnet-hub 10.100.0.0/16 in rg-prod with snet-shared 10.100.1.0/24 and snet-app 10.100.2.0/24",
      "IT-Admins get Contributor on rg-test only: no one else, no wider scope, no Owner",
      "The tag CostCenter=1234 on both resource groups and on vnet-hub",
      "A monthly budget for the whole subscription with an alert at 80% to cloud-costs@harborline.example",
    ],
  },
  tasks: [
    { id: "groups", title: "Create resource groups rg-prod and rg-test", lessonSlug: "lesson-1", check: (state) => groupsCreated(state) },
    { id: "region", title: "Put the groups and the network in East US", lessonSlug: "lesson-2", check: (state) => inEastUs(state) },
    { id: "vnet", title: "Build vnet-hub (10.100.0.0/16) with snet-shared and snet-app", lessonSlug: "lesson-3", check: (state) => hubBuilt(state) },
    { id: "rbac", title: "Give IT-Admins Contributor on rg-test only", lessonSlug: "lesson-4", check: (state) => accessLeastPrivilege(state) },
    { id: "tags", title: "Tag both groups and vnet-hub with CostCenter=1234", lessonSlug: "lesson-5", check: (state) => costTagsEverywhere(state) },
    { id: "budget", title: "Create a subscription budget with an 80% alert", lessonSlug: "lesson-5", check: (state) => budgetAlert(state) },
  ],
};
