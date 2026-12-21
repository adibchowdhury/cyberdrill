import { METRICS, costRows, metricSeries, rid, runOp, scopeCovers } from "./ops";
import type { Json } from "./query";
import type { CloudNsg, CloudState, CloudStorage, CloudVm, CloudVnet, NsgRule } from "./types";
import type { CommandResult } from "./az";

/** What az.ts hands over: the parsed command line and the ways to print a result or an error. */
export type AzContext = {
  state: CloudState;
  verbs: string[];
  options: Map<string, string>;
  flags: Set<string>;
  multi: Map<string, string[]>;
  finish: (data: Json, columns: [string, string][] | null, next?: CloudState) => CommandResult;
  fail: (message: string) => CommandResult;
};

const col = (...pairs: string[]): [string, string][] => pairs.map((pair) => [pair, pair[0].toUpperCase() + pair.slice(1)]);

const T = { vm: "Microsoft.Compute/virtualMachines", vnet: "Microsoft.Network/virtualNetworks", nsg: "Microsoft.Network/networkSecurityGroups", storage: "Microsoft.Storage/storageAccounts" };

function vnetJson(item: CloudVnet): Json {
  return {
    addressSpace: { addressPrefixes: item.addressSpace },
    id: rid(item.subscriptionId, item.resourceGroup, T.vnet, item.name),
    location: item.location,
    name: item.name,
    provisioningState: "Succeeded",
    resourceGroup: item.resourceGroup,
    subnets: item.subnets.map((subnet) => ({ addressPrefix: subnet.prefix, name: subnet.name, networkSecurityGroup: subnet.nsg ? { id: `/subscriptions/${item.subscriptionId}/resourceGroups/${item.resourceGroup}/providers/${T.nsg}/${subnet.nsg}` } : null })),
    type: T.vnet,
    virtualNetworkPeerings: item.peerings.map((peering) => ({ name: peering.name, peeringState: peering.state, remoteVirtualNetwork: { id: peering.remoteVnet } })),
  };
}

function ruleJson(rule: NsgRule): Json {
  return { access: rule.access, destinationAddressPrefix: rule.destination, destinationPortRange: rule.destinationPort, direction: rule.direction, name: rule.name, priority: rule.priority, protocol: rule.protocol, provisioningState: "Succeeded", sourceAddressPrefix: rule.source, sourcePortRange: "*" };
}

function nsgJson(item: CloudNsg): Json {
  return { id: rid(item.subscriptionId, item.resourceGroup, T.nsg, item.name), location: item.location, name: item.name, provisioningState: "Succeeded", resourceGroup: item.resourceGroup, securityRules: item.rules.map(ruleJson), type: T.nsg };
}

function vmJson(state: CloudState, item: CloudVm, details = false): Json {
  const resource = state.resources.find((entry) => entry.type === T.vm && entry.name === item.name && entry.resourceGroup === item.resourceGroup && entry.subscriptionId === item.subscriptionId);
  return {
    id: rid(item.subscriptionId, item.resourceGroup, T.vm, item.name),
    hardwareProfile: { vmSize: item.size },
    location: item.location,
    name: item.name,
    zones: item.zone ? [item.zone] : null,
    osProfile: { adminUsername: item.adminUser, computerName: item.name },
    powerState: item.powerState === "running" ? "VM running" : item.powerState === "stopped" ? "VM stopped" : "VM deallocated",
    provisioningState: "Succeeded",
    resourceGroup: item.resourceGroup,
    storageProfile: { osDisk: { osType: item.os } },
    tags: resource?.tags ?? null,
    type: T.vm,
    ...(details ? { fqdns: "", privateIps: item.privateIp ?? "", publicIps: item.publicIp ?? "" } : {}),
  };
}

function storageJson(state: CloudState, item: CloudStorage): Json {
  const resource = state.resources.find((entry) => entry.type === T.storage && entry.name === item.name);
  return { accessTier: item.accessTier, id: rid(item.subscriptionId, item.resourceGroup, T.storage, item.name), kind: "StorageV2", location: item.location, name: item.name, provisioningState: "Succeeded", resourceGroup: item.resourceGroup, sku: { name: item.sku }, tags: resource?.tags ?? null, type: T.storage };
}

/** Option names the services share, translated to the operation's parameter names. */
function paramsFrom(ctx: AzContext): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [key, value] of ctx.options) params[key] = value;
  for (const [key, values] of ctx.multi) params[key] = values.join(" ");
  for (const flag of ctx.flags) params[flag.replace(/^--/, "")] = "true";
  return params;
}

function inGroup<T extends { resourceGroup: string; subscriptionId: string }>(ctx: AzContext, items: T[]) {
  const group = ctx.options.get("resource-group");
  return items.filter((item) => item.subscriptionId === ctx.state.cli.subscriptionId && (!group || item.resourceGroup.toLowerCase() === group.toLowerCase()));
}

function groupMissing(ctx: AzContext) {
  const group = ctx.options.get("resource-group");
  if (group && !ctx.state.resourceGroups.some((item) => item.subscriptionId === ctx.state.cli.subscriptionId && item.name.toLowerCase() === group.toLowerCase())) {
    return ctx.fail(`ERROR: (ResourceGroupNotFound) Resource group '${group}' could not be found.\nCode: ResourceGroupNotFound`);
  }
  return null;
}

function notFound(ctx: AzContext, what: string, name: string | undefined) {
  return ctx.fail(`ERROR: (ResourceNotFound) The Resource '${what}/${name ?? ""}' under resource group '${ctx.options.get("resource-group") ?? ""}' was not found.\nCode: ResourceNotFound`);
}

function runWrite(ctx: AzContext, op: string, extra: Record<string, string>, show: (next: CloudState, data: Record<string, unknown>) => Json): CommandResult {
  const result = runOp(ctx.state, op, { ...paramsFrom(ctx), ...extra });
  if (!result.ok) return ctx.fail(`ERROR: ${result.error}`);
  return ctx.finish(show(result.state, result.data), null, result.state);
}

/** Returns null when the verbs are not a service command, so az.ts can print its usual hint. */
export function runAzService(ctx: AzContext): CommandResult | null {
  const { state, verbs } = ctx;
  const key = verbs.join(" ");
  const sub = state.cli.subscriptionId;
  const name = ctx.options.get("name");
  const need = () => (state.cli.signedIn ? null : ctx.fail("ERROR: Please run 'az login' to setup account."));
  const handled = [
    "group create", "network vnet create", "network vnet list", "network vnet show", "network vnet subnet create", "network vnet subnet list", "network vnet subnet update",
    "network vnet peering create", "network vnet peering list", "network nsg create", "network nsg list", "network nsg show", "network nsg rule create", "network nsg rule list", "network nsg rule delete",
    "vm create", "vm show", "vm start", "vm stop", "vm deallocate", "vm resize", "storage account create", "storage account list", "storage account show", "storage account update",
    "storage container create", "storage container list", "role assignment create", "role assignment list", "role assignment delete", "policy assignment create", "policy assignment list",
    "monitor metrics alert create", "monitor metrics alert list", "monitor metrics list", "monitor activity-log list", "consumption usage list", "account list-locations",
  ];
  if (!handled.includes(key)) return null;
  const login = need();
  if (login) return login;

  switch (key) {
    case "group create":
      return runWrite(ctx, "group.create", {}, (next, data) => ({ id: `/subscriptions/${sub}/resourceGroups/${data.name}`, location: String(data.location), name: String(data.name), properties: { provisioningState: "Succeeded" }, tags: next.resourceGroups.find((item) => item.name === data.name && item.subscriptionId === sub)?.tags ?? null, type: "Microsoft.Resources/resourceGroups" }));
    case "account list-locations":
      return ctx.finish(["westeurope", "northeurope", "uksouth", "ukwest", "eastus", "eastus2", "westus2", "centralus", "swedencentral", "francecentral"].map((location) => ({ name: location, displayName: location })), col("name", "displayName"));
    case "network vnet create":
      return runWrite(ctx, "vnet.create", { "subnet-prefixes": ctx.multi.get("subnet-prefixes")?.join(" ") ?? ctx.options.get("subnet-prefix") ?? "" }, (next) => {
        const created = next.vnets.find((item) => item.subscriptionId === sub && item.name.toLowerCase() === (name ?? "").toLowerCase())!;
        return { newVNet: vnetJson(created) };
      });
    case "network vnet list": {
      const missing = groupMissing(ctx);
      if (missing) return missing;
      return ctx.finish(inGroup(ctx, state.vnets).map(vnetJson), [["name", "Name"], ["resourceGroup", "ResourceGroup"], ["location", "Location"], ["provisioningState", "ProvisioningState"]]);
    }
    case "network vnet show": {
      const item = inGroup(ctx, state.vnets).find((entry) => entry.name.toLowerCase() === (name ?? "").toLowerCase());
      return item ? ctx.finish(vnetJson(item), null) : notFound(ctx, "Microsoft.Network/virtualNetworks", name);
    }
    case "network vnet subnet create":
      return runWrite(ctx, "subnet.create", { vnet: ctx.options.get("vnet-name") ?? "" }, (next) => {
        const vnet = next.vnets.find((item) => item.subscriptionId === sub && item.name.toLowerCase() === (ctx.options.get("vnet-name") ?? "").toLowerCase())!;
        const subnet = vnet.subnets.find((item) => item.name.toLowerCase() === (name ?? "").toLowerCase())!;
        return { addressPrefix: subnet.prefix, name: subnet.name, provisioningState: "Succeeded", resourceGroup: vnet.resourceGroup, type: "Microsoft.Network/virtualNetworks/subnets" };
      });
    case "network vnet subnet update":
      return runWrite(ctx, "subnet.nsg", { vnet: ctx.options.get("vnet-name") ?? "" }, (next) => {
        const vnet = next.vnets.find((item) => item.subscriptionId === sub && item.name.toLowerCase() === (ctx.options.get("vnet-name") ?? "").toLowerCase())!;
        const subnet = vnet.subnets.find((item) => item.name.toLowerCase() === (name ?? "").toLowerCase())!;
        return { addressPrefix: subnet.prefix, name: subnet.name, networkSecurityGroup: subnet.nsg ? { id: `/subscriptions/${sub}/resourceGroups/${vnet.resourceGroup}/providers/${T.nsg}/${subnet.nsg}` } : null, provisioningState: "Succeeded" };
      });
    case "network vnet subnet list": {
      const vnet = inGroup(ctx, state.vnets).find((entry) => entry.name.toLowerCase() === (ctx.options.get("vnet-name") ?? "").toLowerCase());
      if (!vnet) return notFound(ctx, "Microsoft.Network/virtualNetworks", ctx.options.get("vnet-name"));
      return ctx.finish(vnet.subnets.map((subnet) => ({ addressPrefix: subnet.prefix, name: subnet.name, provisioningState: "Succeeded", resourceGroup: vnet.resourceGroup })), col("name", "addressPrefix", "resourceGroup"));
    }
    case "network vnet peering create":
      return runWrite(ctx, "peering.create", { vnet: ctx.options.get("vnet-name") ?? "" }, (_next, data) => ({ name: String(name), peeringState: String(data.peeringState), provisioningState: "Succeeded", remoteVirtualNetwork: { id: ctx.options.get("remote-vnet") ?? "" }, resourceGroup: ctx.options.get("resource-group") ?? "" }));
    case "network vnet peering list": {
      const vnet = inGroup(ctx, state.vnets).find((entry) => entry.name.toLowerCase() === (ctx.options.get("vnet-name") ?? "").toLowerCase());
      if (!vnet) return notFound(ctx, "Microsoft.Network/virtualNetworks", ctx.options.get("vnet-name"));
      return ctx.finish(vnet.peerings.map((peering) => ({ name: peering.name, peeringState: peering.state, remoteVirtualNetwork: peering.remoteVnet, resourceGroup: vnet.resourceGroup })), col("name", "peeringState", "resourceGroup"));
    }
    case "network nsg create":
      return runWrite(ctx, "nsg.create", {}, (next) => ({ NewNSG: nsgJson(next.nsgs.find((item) => item.subscriptionId === sub && item.name.toLowerCase() === (name ?? "").toLowerCase())!) }));
    case "network nsg list": {
      const missing = groupMissing(ctx);
      if (missing) return missing;
      return ctx.finish(inGroup(ctx, state.nsgs).map(nsgJson), col("name", "resourceGroup", "location"));
    }
    case "network nsg show": {
      const item = inGroup(ctx, state.nsgs).find((entry) => entry.name.toLowerCase() === (name ?? "").toLowerCase());
      return item ? ctx.finish(nsgJson(item), null) : notFound(ctx, "Microsoft.Network/networkSecurityGroups", name);
    }
    case "network nsg rule create":
      return runWrite(ctx, "nsg.rule.create", {}, (_next, data) => ruleJson(data.rule as NsgRule));
    case "network nsg rule list": {
      const nsg = inGroup(ctx, state.nsgs).find((entry) => entry.name.toLowerCase() === (ctx.options.get("nsg-name") ?? "").toLowerCase());
      if (!nsg) return notFound(ctx, "Microsoft.Network/networkSecurityGroups", ctx.options.get("nsg-name"));
      return ctx.finish([...nsg.rules].sort((a, b) => a.priority - b.priority).map(ruleJson), [["name", "Name"], ["priority", "Priority"], ["direction", "Direction"], ["access", "Access"], ["protocol", "Protocol"], ["destinationPortRange", "DestinationPortRange"], ["sourceAddressPrefix", "SourceAddressPrefix"]]);
    }
    case "network nsg rule delete":
      return runWrite(ctx, "nsg.rule.delete", {}, () => null);
    case "vm create":
      return runWrite(ctx, "vm.create", { vnet: ctx.options.get("vnet-name") ?? "" }, (next) => ({ fqdns: "", id: rid(sub, ctx.options.get("resource-group") ?? "", T.vm, String(name)), location: next.vms.find((item) => item.name === name)?.location ?? "", powerState: "VM running", resourceGroup: ctx.options.get("resource-group") ?? "" }));
    case "vm show": {
      const item = inGroup(ctx, state.vms).find((entry) => entry.name.toLowerCase() === (name ?? "").toLowerCase());
      return item ? ctx.finish(vmJson(state, item, ctx.flags.has("-d") || ctx.flags.has("--show-details")), null) : notFound(ctx, "Microsoft.Compute/virtualMachines", name);
    }
    case "vm start":
    case "vm stop":
    case "vm deallocate":
      return runWrite(ctx, "vm.power", { action: verbs[1] }, () => null);
    case "vm resize":
      return runWrite(ctx, "vm.resize", {}, (next) => vmJson(next, next.vms.find((item) => item.name === name && item.subscriptionId === sub)!));
    case "storage account create":
      return runWrite(ctx, "storage.create", {}, (next) => storageJson(next, next.storage.find((item) => item.name === name)!));
    case "storage account update":
      return runWrite(ctx, "storage.tier", {}, (next) => storageJson(next, next.storage.find((item) => item.name === name)!));
    case "storage account list": {
      const missing = groupMissing(ctx);
      if (missing) return missing;
      return ctx.finish(inGroup(ctx, state.storage).map((item) => storageJson(state, item)), [["name", "Name"], ["resourceGroup", "ResourceGroup"], ["location", "Location"], ["accessTier", "AccessTier"]]);
    }
    case "storage account show": {
      const item = inGroup(ctx, state.storage).find((entry) => entry.name === name);
      return item ? ctx.finish(storageJson(state, item), null) : notFound(ctx, "Microsoft.Storage/storageAccounts", name);
    }
    case "storage container create":
      return runWrite(ctx, "container.create", {}, (_next, data) => ({ created: Boolean(data.created) }));
    case "storage container list": {
      const account = state.storage.find((item) => item.subscriptionId === sub && item.name === ctx.options.get("account-name"));
      if (!account) return ctx.fail(`ERROR: The storage account '${ctx.options.get("account-name") ?? ""}' was not found in this subscription.`);
      return ctx.finish(account.containers.map((item) => ({ name: item.name, properties: { publicAccess: item.publicAccess === "blob" ? "Blob" : null } })), [["name", "Name"]]);
    }
    case "role assignment create":
      return runWrite(ctx, "role.create", {}, (_next, data) => ({ principalName: String(data.principal), roleDefinitionName: String(data.role), scope: String(data.scope), type: "Microsoft.Authorization/roleAssignments" }));
    case "role assignment delete":
      return runWrite(ctx, "role.delete", {}, () => null);
    case "role assignment list": {
      const assignee = ctx.options.get("assignee")?.toLowerCase();
      const scope = ctx.options.get("scope") ?? (ctx.flags.has("--all") ? null : `/subscriptions/${sub}`);
      const items = state.roleAssignments.filter((item) => item.scope.toLowerCase().includes(sub) && (!assignee || item.principal.toLowerCase() === assignee) && (!scope || scopeCovers(scope, item.scope) || (ctx.flags.has("--include-inherited") && scopeCovers(item.scope, scope))));
      return ctx.finish(items.map((item) => ({ id: item.id, principalName: item.principal, roleDefinitionName: item.role, scope: item.scope })), [["principalName", "PrincipalName"], ["roleDefinitionName", "RoleDefinitionName"], ["scope", "Scope"]]);
    }
    case "policy assignment create":
      return runWrite(ctx, "policy.create", { parameter: ctx.options.get("params") ?? "" }, (_next, data) => ({ name: String(name), policyDefinitionId: ctx.options.get("policy") ?? "", scope: (data.assignment as { scope: string }).scope, enforcementMode: "Default" }));
    case "policy assignment list":
      return ctx.finish(state.policies.filter((item) => item.scope.includes(sub)).map((item) => ({ name: item.name, policyDefinitionId: item.definition, scope: item.scope, effect: item.effect, parameters: item.parameter })), [["name", "Name"], ["scope", "Scope"], ["effect", "Effect"]]);
    case "monitor metrics alert create":
      return runWrite(ctx, "alert.create", { condition: ctx.options.get("condition") ?? "" }, (_next, data) => data.alert as unknown as Json);
    case "monitor metrics alert list": {
      const missing = groupMissing(ctx);
      if (missing) return missing;
      return ctx.finish(inGroup(ctx, state.alerts).map((item) => ({ name: item.name, resourceGroup: item.resourceGroup, severity: item.severity, enabled: item.enabled, scopes: [item.target], condition: `${item.metric} ${item.operator === "GreaterThan" ? ">" : "<"} ${item.threshold}` })), [["name", "Name"], ["resourceGroup", "ResourceGroup"], ["severity", "Severity"], ["enabled", "Enabled"]]);
    }
    case "monitor metrics list": {
      const resource = ctx.options.get("resource");
      const metric = ctx.options.get("metric") ?? "Percentage CPU";
      if (!resource) return ctx.fail("ERROR: the following arguments are required: --resource");
      if (!METRICS.some((item) => item.toLowerCase() === metric.toLowerCase())) return ctx.fail(`ERROR: (BadRequest) Failed to find metric configuration for provider: Microsoft.Compute, resource type: virtualMachines, metric: ${metric}`);
      const series = metricSeries(state, resource, metric);
      if (!series) return ctx.fail(`ERROR: (ResourceNotFound) The Resource '${resource}' was not found. Metrics in this sim cover virtual machines.`);
      const data = series.map((point, index) => ({ average: point.average, timeStamp: `2026-12-21T0${index}:00:00Z` }));
      return ctx.finish({ namespace: "Microsoft.Compute/virtualMachines", value: [{ name: { value: metric, localizedValue: metric }, unit: metric === "Percentage CPU" ? "Percent" : "Count", timeseries: data.length ? [{ data }] : [] }] }, null);
    }
    case "monitor activity-log list": {
      const missing = groupMissing(ctx);
      if (missing) return missing;
      const group = ctx.options.get("resource-group")?.toLowerCase();
      const items = state.activity.filter((item) => item.subscriptionId === sub && (!group || item.resourceId.toLowerCase().includes(`/resourcegroups/${group}`)));
      return ctx.finish(items.map((item) => ({ caller: item.caller, eventTimestamp: `2026-12-21T09:${String(item.seq % 60).padStart(2, "0")}:00Z`, operationName: item.operation, resourceId: item.resourceId, status: item.status })), [["caller", "Caller"], ["operationName", "OperationName"], ["status", "Status"], ["resourceId", "ResourceId"]]);
    }
    case "consumption usage list": {
      const rows = costRows(state, sub).map((row) => ({ instanceName: row.resource, resourceGroup: row.resourceGroup, resourceType: row.type, meterName: row.meter, pretaxCost: row.cost, currency: "cost units (sample rates, not real prices)", tags: row.tags }));
      return ctx.finish(rows, [["instanceName", "InstanceName"], ["meterName", "MeterName"], ["pretaxCost", "PretaxCost"], ["currency", "Currency"]]);
    }
  }
  return null;
}
