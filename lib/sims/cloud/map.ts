import { costRows } from "./ops";
import type { CloudResource, CloudState } from "./types";

/** The service model a learner tagged a resource with (tag `model`). */
export type ServiceModel = "IaaS" | "PaaS" | "SaaS";

export function modelTag(resource: CloudResource): ServiceModel | "other" | null {
  const raw = resource.tags?.model ?? resource.tags?.Model;
  if (raw === undefined) return null;
  return raw === "IaaS" || raw === "PaaS" || raw === "SaaS" ? raw : "other";
}

/** The model the lessons give for a resource type (lesson 2), or null when the lessons do not say. */
export function expectedModel(type: string): ServiceModel | null {
  if (type === "Microsoft.Compute/virtualMachines" || type === "Microsoft.Network/virtualNetworks" || type === "Microsoft.Storage/storageAccounts") return "IaaS";
  if (type === "Microsoft.Sql/servers" || type === "Microsoft.Sql/servers/databases") return "PaaS";
  return null;
}

/** Who looks after each layer of the stack, by service model (lesson 2). */
export const STACK_LAYERS = ["Datacentre and hardware", "Virtualisation", "Operating system and patches", "Runtime and platform", "Application code", "Your data", "Users and access"] as const;
export function ownerOfLayer(model: ServiceModel, layerIndex: number): "Provider" | "You" {
  if (layerIndex <= 1) return "Provider";
  if (layerIndex <= 3) return model === "IaaS" ? "You" : "Provider";
  if (layerIndex === 4) return model === "SaaS" ? "Provider" : "You";
  return "You";
}

export type MapNode = {
  key: string;
  name: string;
  type: string;
  shortType: string;
  group: string;
  location: string;
  model: ServiceModel | "other" | null;
  power: string | null;
  size: string | null;
  cost: number;
};

export type MapGroup = { name: string; location: string; nodes: MapNode[]; cost: number };

const SHORT: Record<string, string> = {
  "Microsoft.Compute/virtualMachines": "Virtual machine",
  "Microsoft.Network/networkInterfaces": "Network interface",
  "Microsoft.Network/publicIPAddresses": "Public IP",
  "Microsoft.Network/virtualNetworks": "Virtual network",
  "Microsoft.Network/networkSecurityGroups": "Network security group",
  "Microsoft.Storage/storageAccounts": "Storage account",
  "Microsoft.Sql/servers": "SQL server",
  "Microsoft.Sql/servers/databases": "SQL database",
};

export function shortType(type: string) {
  return SHORT[type] ?? type.split("/").pop() ?? type;
}

/** Everything in one subscription, grouped by resource group, with live power state and sample cost units. */
export function buildMap(state: CloudState, subscriptionId: string): MapGroup[] {
  const rows = costRows(state, subscriptionId);
  const groups: MapGroup[] = state.resourceGroups
    .filter((group) => group.subscriptionId === subscriptionId)
    .map((group) => ({ name: group.name, location: group.location, nodes: [], cost: 0 }));
  for (const resource of state.resources.filter((item) => item.subscriptionId === subscriptionId)) {
    const group = groups.find((item) => item.name === resource.resourceGroup);
    if (!group) continue;
    const vm = state.vms.find((item) => item.subscriptionId === subscriptionId && item.name === resource.name && item.resourceGroup === resource.resourceGroup);
    const cost = rows.filter((row) => row.resource === resource.name && row.resourceGroup === resource.resourceGroup).reduce((sum, row) => sum + row.cost, 0);
    group.nodes.push({
      key: `${resource.resourceGroup}/${resource.name}`,
      name: resource.name,
      type: resource.type,
      shortType: shortType(resource.type),
      group: resource.resourceGroup,
      location: resource.location,
      model: modelTag(resource),
      power: vm ? vm.powerState : null,
      size: vm ? vm.size : null,
      cost,
    });
    group.cost += cost;
  }
  return groups;
}

export function totalCost(groups: MapGroup[]) {
  return groups.reduce((sum, group) => sum + group.cost, 0);
}

/** A one-page report built only from the simulation: ticket, what was done, before and after. */
export function buildReport(args: { title: string; ticketId: string; from: string; before: CloudState; after: CloudState; tasks: { title: string; done: boolean }[]; subscriptionIds: string[] }): string {
  const { before, after } = args;
  const lines: string[] = [];
  lines.push(`# ${args.title}`, `Ticket ${args.ticketId}, requested by ${args.from}`, "HackLynx simulation: sample cost units, not real prices.", "");
  lines.push("## Tasks");
  for (const task of args.tasks) lines.push(`- [${task.done ? "x" : " "}] ${task.title}`);
  for (const id of args.subscriptionIds) {
    const name = after.subscriptions.find((sub) => sub.id === id)?.name ?? id;
    const b = buildMap(before, id);
    const a = buildMap(after, id);
    lines.push("", `## ${name}: before and after`, `Monthly cost units: ${totalCost(b)} before, ${totalCost(a)} after.`, "", "| Resource | Type | Service model | Size | Power | Cost units |", "|---|---|---|---|---|---|");
    for (const group of a) {
      for (const node of group.nodes) {
        const was = b.flatMap((g) => g.nodes).find((n) => n.key === node.key);
        const change = (now: string | null, then: string | null | undefined) => (now === (then ?? null) ? (now ?? "-") : `${then ?? "-"} to ${now ?? "-"}`);
        lines.push(`| ${node.name} | ${node.shortType} | ${change(node.model, was?.model)} | ${change(node.size, was?.size)} | ${change(node.power, was?.power)} | ${change(String(node.cost), was ? String(was.cost) : null)} |`);
      }
    }
  }
  const commands = after.history.filter((entry) => entry.ok && entry.input.trim().startsWith("az ") && !/^az\s+(login|account)\b/i.test(entry.input.trim()));
  lines.push("", "## Commands you ran that changed or listed things", ...commands.map((entry) => `- ${entry.input.trim()}`));
  return lines.join("\n") + "\n";
}
