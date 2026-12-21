import { USER_NAME } from "./data";
import type { CloudNsg, CloudResource, CloudState, CloudStorage, CloudVm, CloudVnet, NsgRule, PolicyAssignment, PowerState } from "./types";

/**
 * The operations behind both ways in. An `az` command and a portal form each build the
 * same parameters and call `runOp`, so a resource made in one shows up in the other.
 */
export type OpResult = { ok: true; state: CloudState; created: string; data: Record<string, unknown> } | { ok: false; state: CloudState; error: string };

/** Regions that have availability zones in the sim. ukwest has none, as in Azure. */
export const ZONED_LOCATIONS = ["westeurope", "northeurope", "uksouth", "eastus", "eastus2", "westus2", "centralus", "swedencentral", "francecentral"];
export const LOCATIONS = ["westeurope", "northeurope", "uksouth", "ukwest", "eastus", "eastus2", "westus2", "centralus", "swedencentral", "francecentral"];
export const VM_SIZES: Record<string, number> = { Standard_B1s: 8, Standard_B2s: 30, Standard_D2s_v5: 70, Standard_D4s_v5: 140 };
export const ROLES = ["Owner", "Contributor", "Reader", "Virtual Machine Contributor", "Network Contributor", "Storage Account Contributor", "Storage Blob Data Reader"];
export const KNOWN_PRINCIPALS = ["alex.morgan@contoso.example", "priya.shah@contoso.example", "sam.okafor@contoso.example", "intern.group@contoso.example", "jordan.lee@contoso.example", "dev-team@contoso.example", "jordan.blake@contoso.example"];
export const METRICS = ["Percentage CPU", "Network In Total", "Disk Read Bytes"];

export function rid(subscriptionId: string, resourceGroup: string, type: string, name: string) {
  const [provider, ...kinds] = type.split("/");
  const names = name.split("/");
  const tail = kinds.map((kind, index) => `${kind}/${names[index] ?? names[names.length - 1]}`).join("/");
  return `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroup}/providers/${provider}/${tail}`;
}

const T = { vm: "Microsoft.Compute/virtualMachines", nic: "Microsoft.Network/networkInterfaces", vnet: "Microsoft.Network/virtualNetworks", nsg: "Microsoft.Network/networkSecurityGroups", storage: "Microsoft.Storage/storageAccounts" };

// ---------- helpers ----------

export function parseCidr(text: string): { start: number; end: number; bits: number } | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(text.trim());
  if (!match) return null;
  const octets = match.slice(1, 5).map(Number);
  const bits = Number(match[5]);
  if (octets.some((n) => n > 255) || bits > 32) return null;
  const address = ((octets[0] * 256 + octets[1]) * 256 + octets[2]) * 256 + octets[3];
  const size = 2 ** (32 - bits);
  const start = Math.floor(address / size) * size;
  return { start, end: start + size - 1, bits };
}

function overlaps(a: string, b: string) {
  const x = parseCidr(a);
  const y = parseCidr(b);
  return Boolean(x && y && x.start <= y.end && y.start <= x.end);
}

function within(inner: string, outer: string) {
  const x = parseCidr(inner);
  const y = parseCidr(outer);
  return Boolean(x && y && x.start >= y.start && x.end <= y.end);
}

export function parseTags(text: string | undefined): Record<string, string> | null {
  if (!text?.trim()) return null;
  const tags: Record<string, string> = {};
  for (const word of text.trim().split(/\s+/)) {
    const at = word.indexOf("=");
    if (at === 0) continue;
    if (at < 0) tags[word] = "";
    else tags[word.slice(0, at)] = word.slice(at + 1);
  }
  return Object.keys(tags).length ? tags : null;
}

const fail = (state: CloudState, error: string): OpResult => ({ ok: false, state, error });
const ok = (state: CloudState, created: string, data: Record<string, unknown> = {}): OpResult => ({ ok: true, state, created, data });

function log(state: CloudState, subscriptionId: string, operation: string, resourceId: string, status: "Succeeded" | "Failed" = "Succeeded"): CloudState {
  const seq = (state.activity.at(-1)?.seq ?? 0) + 1;
  return { ...state, activity: [...state.activity, { seq, subscriptionId, caller: USER_NAME, operation, resourceId, status }].slice(-300) };
}

function notify(state: CloudState, text: string): CloudState {
  return { ...state, notifications: [...state.notifications, text].slice(-20) };
}

const lower = (text: string) => text.toLowerCase();

export function normalizeLocation(text: string | undefined) {
  return (text ?? "").toLowerCase().replace(/\s/g, "");
}

function groupOf(state: CloudState, subscriptionId: string, name: string | undefined) {
  return state.resourceGroups.find((item) => item.subscriptionId === subscriptionId && lower(item.name) === lower(name ?? "")) ?? null;
}

function missingGroup(name: string | undefined, state: CloudState): OpResult {
  return fail(state, `(ResourceGroupNotFound) Resource group '${name ?? ""}' could not be found.\nCode: ResourceGroupNotFound`);
}

function need(state: CloudState, params: Record<string, string>, ...keys: string[]): OpResult | null {
  const missing = keys.filter((key) => !params[key]?.trim());
  return missing.length ? fail(state, `the following arguments are required: ${missing.map((key) => `--${key}`).join(", ")}`) : null;
}

/** Does the scope `inner` sit inside (or equal) `outer`? Scope IDs are not case sensitive. */
export function scopeCovers(outer: string, inner: string) {
  const a = lower(outer).replace(/\/$/, "");
  const b = lower(inner).replace(/\/$/, "");
  return a === b || b.startsWith(`${a}/`);
}

function policyDenies(state: CloudState, subscriptionId: string, resourceGroup: string, location: string, tags: Record<string, string> | null, forGroup = false): string | null {
  const scope = `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroup}`;
  for (const policy of state.policies) {
    if (policy.effect !== "Deny" || !scopeCovers(policy.scope, scope)) continue;
    if (policy.definition === "allowed-locations") {
      const allowed = policy.parameter.split(/[\s,]+/).filter(Boolean).map(normalizeLocation);
      if (!allowed.includes(normalizeLocation(location))) return `(RequestDisallowedByPolicy) Resource was disallowed by policy. Policy: '${policy.name}' (Allowed locations). The location '${location}' is not in the allowed list: ${allowed.join(", ")}.\nCode: RequestDisallowedByPolicy`;
    }
    if (policy.definition === "require-tag" && !forGroup) {
      const have = Object.keys(tags ?? {}).map(lower);
      if (!have.includes(lower(policy.parameter))) return `(RequestDisallowedByPolicy) Resource was disallowed by policy. Policy: '${policy.name}' (Require a tag on resources). The tag '${policy.parameter}' is missing.\nCode: RequestDisallowedByPolicy`;
    }
  }
  return null;
}

function addResource(state: CloudState, resource: CloudResource): CloudState {
  return { ...state, resources: [...state.resources, resource] };
}

function nameClash(state: CloudState, subscriptionId: string, resourceGroup: string, type: string, name: string) {
  return state.resources.some((item) => item.subscriptionId === subscriptionId && lower(item.resourceGroup) === lower(resourceGroup) && item.type === type && lower(item.name) === lower(name));
}

// ---------- permissions ----------

/** Roles grant action patterns. A pattern ends in * to cover a whole provider. */
/** The scope of a role assignment command: --scope, or --resource-group, or the whole subscription. */
function roleScope(p: Record<string, string>, sub: string) {
  const group = p["resource-group"];
  return (p.scope || (group ? `/subscriptions/${sub}/resourceGroups/${group}` : `/subscriptions/${sub}`)).replace(/\/$/, "");
}

const ROLE_ACTIONS: Record<string, string[]> = {
  Owner: ["*"],
  Contributor: ["*"],
  Reader: ["*/read"],
  "Virtual Machine Contributor": ["Microsoft.Compute/*", "*/read"],
  "Network Contributor": ["Microsoft.Network/*", "*/read"],
  "Storage Account Contributor": ["Microsoft.Storage/*", "*/read"],
  "Storage Blob Data Reader": ["Microsoft.Storage/storageAccounts/blobServices/containers/read"],
};

function actionMatches(pattern: string, action: string) {
  if (pattern === "*") return true;
  if (pattern.startsWith("*/")) return action.endsWith(pattern.slice(1));
  if (pattern.endsWith("*")) return lower(action).startsWith(lower(pattern.slice(0, -1)));
  return lower(pattern) === lower(action);
}

/** Can this person do this action at this scope, through role assignments on the scope or above it? */
export function canDo(state: CloudState, principal: string, action: string, scope: string): boolean {
  return state.roleAssignments.some((assignment) => {
    if (lower(assignment.principal) !== lower(principal) || !scopeCovers(assignment.scope, scope)) return false;
    if (assignment.role === "Contributor" && action.startsWith("Microsoft.Authorization/")) return false;
    return (ROLE_ACTIONS[assignment.role] ?? []).some((pattern) => actionMatches(pattern, action));
  });
}

// ---------- cost and metrics ----------

export type CostRow = { resource: string; type: string; resourceGroup: string; tags: Record<string, string> | null; meter: string; cost: number };

/** Sample monthly cost units. These are teaching figures, never real prices. A stopped (not deallocated) VM still pays for compute. */
export function costRows(state: CloudState, subscriptionId: string): CostRow[] {
  const rows: CostRow[] = [];
  for (const item of state.resources.filter((entry) => entry.subscriptionId === subscriptionId)) {
    const base = { resource: item.name, type: item.type, resourceGroup: item.resourceGroup, tags: item.tags };
    const vm = item.type === T.vm ? state.vms.find((entry) => entry.subscriptionId === subscriptionId && entry.name === item.name && entry.resourceGroup === item.resourceGroup) : undefined;
    if (vm) {
      if (vm.powerState !== "deallocated") rows.push({ ...base, meter: `Compute (${vm.size})`, cost: VM_SIZES[vm.size] ?? 30 });
      rows.push({ ...base, meter: "Managed disk", cost: 5 });
    } else if (item.type === T.storage) {
      const account = state.storage.find((entry) => entry.name === item.name && entry.subscriptionId === subscriptionId);
      rows.push({ ...base, meter: `Blob storage (${account?.accessTier ?? "Hot"})`, cost: account?.accessTier === "Cool" ? 1 : 2 });
    } else if (item.type === "Microsoft.Network/publicIPAddresses") rows.push({ ...base, meter: "Public IP address", cost: 3 });
    else if (item.type === "Microsoft.Sql/servers/databases") rows.push({ ...base, meter: "SQL database", cost: 15 });
  }
  return rows;
}

function hash(text: string) {
  let value = 7;
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) % 9973;
  return value;
}

/** Six hourly CPU averages for a running VM. Stopped or deallocated machines report nothing. */
export function metricSeries(state: CloudState, resourceId: string, metric: string): { average: number }[] | null {
  const vm = state.vms.find((entry) => lower(rid(entry.subscriptionId, entry.resourceGroup, T.vm, entry.name)) === lower(resourceId));
  if (!vm || !METRICS.map(lower).includes(lower(metric))) return null;
  if (vm.powerState !== "running") return [];
  const base = hash(vm.name + metric) % 40;
  return Array.from({ length: 6 }, (_, index) => ({ average: Math.round(((base + index * 7) % 60 + 10) * 100) / 100 }));
}

// ---------- operations ----------

type Handler = (state: CloudState, sub: string, p: Record<string, string>) => OpResult;

const handlers: Record<string, Handler> = {
  "group.create": (state, sub, p) => {
    const missing = need(state, p, "name", "location");
    if (missing) return missing;
    if (!/^[\w.()-]{1,90}$/.test(p.name) || p.name.endsWith(".")) return fail(state, `(InvalidResourceGroupName) Resource group name '${p.name}' is invalid. Use 1 to 90 letters, digits, underscores, periods, hyphens or parentheses.`);
    const location = normalizeLocation(p.location);
    if (!LOCATIONS.includes(location)) return fail(state, `(InvalidLocation) The provided location '${p.location}' is not available for resource group. List the locations with 'az account list-locations'.`);
    if (groupOf(state, sub, p.name)) return fail(state, `(ResourceGroupExists) Resource group '${p.name}' already exists in this subscription.`);
    const tags = parseTags(p.tags);
    const blocked = policyDenies(state, sub, p.name, location, tags, true);
    if (blocked) return fail(state, blocked);
    const next = log({ ...state, resourceGroups: [...state.resourceGroups, { name: p.name, location, subscriptionId: sub, tags }] }, sub, "Create resource group", `/subscriptions/${sub}/resourceGroups/${p.name}`);
    return ok(notify(next, `Resource group '${p.name}' created.`), `/subscriptions/${sub}/resourceGroups/${p.name}`, { name: p.name, location });
  },

  "vnet.create": (state, sub, p) => {
    const missing = need(state, p, "name", "resource-group");
    if (missing) return missing;
    const group = groupOf(state, sub, p["resource-group"]);
    if (!group) return missingGroup(p["resource-group"], state);
    const space = (p["address-prefixes"] || "10.0.0.0/16").trim().split(/[\s,]+/);
    if (space.some((prefix) => !parseCidr(prefix))) return fail(state, `(InvalidAddressPrefixFormat) Address prefix '${space.find((prefix) => !parseCidr(prefix))}' is not valid CIDR notation.`);
    const location = normalizeLocation(p.location) || group.location;
    if (!LOCATIONS.includes(location)) return fail(state, `(InvalidLocation) The location '${p.location}' is not available.`);
    if (!/^[\w.-]{2,64}$/.test(p.name)) return fail(state, `(InvalidResourceName) The resource name '${p.name}' is invalid.`);
    if (nameClash(state, sub, group.name, T.vnet, p.name)) return fail(state, `(ResourceExists) A virtual network named '${p.name}' already exists in resource group '${group.name}'.`);
    const tags = parseTags(p.tags);
    const blocked = policyDenies(state, sub, group.name, location, tags);
    if (blocked) return fail(state, blocked);
    const vnet: CloudVnet = { name: p.name, resourceGroup: group.name, subscriptionId: sub, location, addressSpace: space, subnets: [], peerings: [] };
    let next: CloudState = { ...state, vnets: [...state.vnets, vnet] };
    next = addResource(next, { name: p.name, type: T.vnet, location, resourceGroup: group.name, subscriptionId: sub, tags });
    // A subnet can be created together with the network, as `az network vnet create` allows.
    if (p["subnet-name"]) {
      const sub1 = handlers["subnet.create"](next, sub, { "resource-group": group.name, vnet: p.name, name: p["subnet-name"], "address-prefixes": p["subnet-prefixes"] || "" });
      if (!sub1.ok) return fail(state, sub1.error);
      next = sub1.state;
    }
    const id = rid(sub, group.name, T.vnet, p.name);
    return ok(notify(log(next, sub, "Create virtual network", id), `Virtual network '${p.name}' created.`), id, { name: p.name });
  },

  "subnet.create": (state, sub, p) => {
    const missing = need(state, p, "name", "resource-group", "vnet");
    if (missing) return missing;
    const vnet = state.vnets.find((item) => item.subscriptionId === sub && lower(item.resourceGroup) === lower(p["resource-group"]) && lower(item.name) === lower(p.vnet));
    if (!vnet) return fail(state, `(ResourceNotFound) The Resource 'Microsoft.Network/virtualNetworks/${p.vnet}' under resource group '${p["resource-group"]}' was not found.`);
    const prefix = p["address-prefixes"]?.trim();
    if (!prefix) return fail(state, "the following arguments are required: --address-prefixes");
    if (!parseCidr(prefix)) return fail(state, `(InvalidCIDRNotation) The address prefix '${prefix}' of resource is not formatted correctly.`);
    if (!vnet.addressSpace.some((space) => within(prefix, space))) return fail(state, `(NetcfgSubnetRangeOutsideVnet) Subnet '${p.name}' is not valid because its IP address range ${prefix} is outside the IP address range of virtual network '${vnet.name}' (${vnet.addressSpace.join(", ")}).`);
    if (parseCidr(prefix)!.bits > 29) return fail(state, `(InvalidSubnetPrefix) Subnet '${p.name}' is too small: the smallest subnet Azure allows is a /29.`);
    if (vnet.subnets.some((item) => lower(item.name) === lower(p.name))) return fail(state, `(AnotherOperationInProgress) Subnet '${p.name}' already exists in virtual network '${vnet.name}'.`);
    const clash = vnet.subnets.find((item) => overlaps(item.prefix, prefix));
    if (clash) return fail(state, `(NetcfgInvalidSubnet) Subnet '${p.name}' is not valid in virtual network '${vnet.name}'. Subnet '${p.name}' with address prefix ${prefix} overlaps subnet '${clash.name}' (${clash.prefix}).`);
    let nsg: string | null = null;
    if (p["network-security-group"]) {
      const found = state.nsgs.find((item) => item.subscriptionId === sub && lower(item.name) === lower(p["network-security-group"]) && item.location === vnet.location);
      if (!found) return fail(state, `(ResourceNotFound) The network security group '${p["network-security-group"]}' was not found in ${vnet.location}.`);
      nsg = found.name;
    }
    const vnets = state.vnets.map((item) => (item === vnet ? { ...item, subnets: [...item.subnets, { name: p.name, prefix, nsg }] } : item));
    const id = `${rid(sub, vnet.resourceGroup, T.vnet, vnet.name)}/subnets/${p.name}`;
    return ok(log({ ...state, vnets }, sub, "Create subnet", id), id, { name: p.name, addressPrefix: prefix });
  },

  "subnet.nsg": (state, sub, p) => {
    const missing = need(state, p, "name", "resource-group", "vnet", "network-security-group");
    if (missing) return missing;
    const vnet = state.vnets.find((item) => item.subscriptionId === sub && lower(item.resourceGroup) === lower(p["resource-group"]) && lower(item.name) === lower(p.vnet));
    const subnet = vnet?.subnets.find((item) => lower(item.name) === lower(p.name));
    if (!vnet || !subnet) return fail(state, `(ResourceNotFound) Subnet '${p.name}' was not found in virtual network '${p.vnet}'.`);
    const nsg = state.nsgs.find((item) => item.subscriptionId === sub && lower(item.name) === lower(p["network-security-group"]) && item.location === vnet.location);
    if (!nsg) return fail(state, `(ResourceNotFound) The network security group '${p["network-security-group"]}' was not found in ${vnet.location}.`);
    const vnets = state.vnets.map((item) => (item === vnet ? { ...item, subnets: item.subnets.map((entry) => (entry === subnet ? { ...entry, nsg: nsg.name } : entry)) } : item));
    const id = `${rid(sub, vnet.resourceGroup, T.vnet, vnet.name)}/subnets/${subnet.name}`;
    return ok(log({ ...state, vnets }, sub, "Update subnet", id), id);
  },

  "peering.create": (state, sub, p) => {
    const missing = need(state, p, "name", "resource-group", "vnet", "remote-vnet");
    if (missing) return missing;
    const local = state.vnets.find((item) => item.subscriptionId === sub && lower(item.resourceGroup) === lower(p["resource-group"]) && lower(item.name) === lower(p.vnet));
    if (!local) return fail(state, `(ResourceNotFound) Virtual network '${p.vnet}' was not found in resource group '${p["resource-group"]}'.`);
    const remote = state.vnets.find((item) => item.subscriptionId === sub && lower(item.name) === lower(p["remote-vnet"].split("/").pop() ?? ""));
    if (!remote) return fail(state, `(ResourceNotFound) Remote virtual network '${p["remote-vnet"]}' was not found in this subscription.`);
    if (remote === local) return fail(state, "(InvalidPeering) A virtual network cannot be peered with itself.");
    if (local.addressSpace.some((a) => remote.addressSpace.some((b) => overlaps(a, b)))) {
      return fail(state, `(VnetAddressSpacesOverlap) Cannot create or update peering ${p.name}. Virtual networks ${local.name} (${local.addressSpace.join(", ")}) and ${remote.name} (${remote.addressSpace.join(", ")}) cannot be peered because their address spaces overlap.`);
    }
    if (local.peerings.some((item) => lower(item.name) === lower(p.name) || lower(item.remoteVnet) === lower(remote.name))) return fail(state, `(PeeringExists) A peering from '${local.name}' to '${remote.name}' already exists.`);
    // Peering is two one-way links: it reads Initiated until the link in the other direction exists, then Connected on both.
    const reverse = remote.peerings.some((item) => lower(item.remoteVnet) === lower(local.name));
    const vnets = state.vnets.map((item) => {
      if (item === local) return { ...item, peerings: [...item.peerings, { name: p.name, remoteVnet: remote.name, state: reverse ? ("Connected" as const) : ("Initiated" as const) }] };
      if (item === remote && reverse) return { ...item, peerings: item.peerings.map((entry) => (lower(entry.remoteVnet) === lower(local.name) ? { ...entry, state: "Connected" as const } : entry)) };
      return item;
    });
    const id = `${rid(sub, local.resourceGroup, T.vnet, local.name)}/virtualNetworkPeerings/${p.name}`;
    return ok(log({ ...state, vnets }, sub, "Create virtual network peering", id), id, { name: p.name, peeringState: reverse ? "Connected" : "Initiated" });
  },

  "nsg.create": (state, sub, p) => {
    const missing = need(state, p, "name", "resource-group");
    if (missing) return missing;
    const group = groupOf(state, sub, p["resource-group"]);
    if (!group) return missingGroup(p["resource-group"], state);
    const location = normalizeLocation(p.location) || group.location;
    if (!LOCATIONS.includes(location)) return fail(state, `(InvalidLocation) The location '${p.location}' is not available.`);
    if (nameClash(state, sub, group.name, T.nsg, p.name)) return fail(state, `(ResourceExists) A network security group named '${p.name}' already exists.`);
    const tags = parseTags(p.tags);
    const blocked = policyDenies(state, sub, group.name, location, tags);
    if (blocked) return fail(state, blocked);
    const nsg: CloudNsg = { name: p.name, resourceGroup: group.name, subscriptionId: sub, location, rules: [] };
    const next = addResource({ ...state, nsgs: [...state.nsgs, nsg] }, { name: p.name, type: T.nsg, location, resourceGroup: group.name, subscriptionId: sub, tags });
    const id = rid(sub, group.name, T.nsg, p.name);
    return ok(notify(log(next, sub, "Create network security group", id), `Network security group '${p.name}' created.`), id, { name: p.name });
  },

  "nsg.rule.create": (state, sub, p) => {
    const missing = need(state, p, "name", "resource-group", "nsg-name", "priority");
    if (missing) return missing;
    const nsg = state.nsgs.find((item) => item.subscriptionId === sub && lower(item.resourceGroup) === lower(p["resource-group"]) && lower(item.name) === lower(p["nsg-name"]));
    if (!nsg) return fail(state, `(ResourceNotFound) The Resource 'Microsoft.Network/networkSecurityGroups/${p["nsg-name"]}' under resource group '${p["resource-group"]}' was not found.`);
    const priority = Number(p.priority);
    if (!Number.isInteger(priority) || priority < 100 || priority > 4096) return fail(state, `(SecurityRuleInvalidPriority) Security rule '${p.name}' has an invalid priority ${p.priority}. Priority must be between 100 and 4096.`);
    const direction = lower(p.direction || "Inbound") === "outbound" ? "Outbound" : lower(p.direction || "Inbound") === "inbound" ? "Inbound" : null;
    if (!direction) return fail(state, `argument --direction: invalid choice: '${p.direction}'. (choose from 'Inbound', 'Outbound')`);
    const access = lower(p.access || "Allow") === "deny" ? "Deny" : lower(p.access || "Allow") === "allow" ? "Allow" : null;
    if (!access) return fail(state, `argument --access: invalid choice: '${p.access}'. (choose from 'Allow', 'Deny')`);
    const protocolText = lower(p.protocol || "*");
    const protocol = ({ tcp: "Tcp", udp: "Udp", icmp: "Icmp", "*": "*" } as const)[protocolText as "tcp"];
    if (!protocol) return fail(state, `argument --protocol: invalid choice: '${p.protocol}'. (choose from '*', 'Tcp', 'Udp', 'Icmp')`);
    const destinationPort = (p["destination-port-ranges"] || "*").trim();
    if (destinationPort !== "*" && !/^\d{1,5}(-\d{1,5})?$/.test(destinationPort)) return fail(state, `(SecurityRuleParameterContainsUnsupportedValue) Destination port range '${destinationPort}' is not valid.`);
    if (nsg.rules.some((rule) => lower(rule.name) === lower(p.name))) return fail(state, `(SecurityRuleExists) A rule named '${p.name}' already exists in '${nsg.name}'. Rule names must be unique.`);
    if (nsg.rules.some((rule) => rule.priority === priority && rule.direction === direction)) return fail(state, `(SecurityRuleConflict) Rules '${nsg.rules.find((rule) => rule.priority === priority && rule.direction === direction)!.name}' and '${p.name}' have the same priority ${priority} and direction ${direction}. Priorities must be unique within a direction.`);
    const rule: NsgRule = { name: p.name, priority, direction, access, protocol, source: (p["source-address-prefixes"] || "*").trim(), destinationPort, destination: (p["destination-address-prefixes"] || "*").trim() };
    const nsgs = state.nsgs.map((item) => (item === nsg ? { ...item, rules: [...item.rules, rule] } : item));
    const id = `${rid(sub, nsg.resourceGroup, T.nsg, nsg.name)}/securityRules/${p.name}`;
    return ok(log({ ...state, nsgs }, sub, "Create or update security rule", id), id, { rule });
  },

  "nsg.rule.delete": (state, sub, p) => {
    const missing = need(state, p, "name", "resource-group", "nsg-name");
    if (missing) return missing;
    const nsg = state.nsgs.find((item) => item.subscriptionId === sub && lower(item.resourceGroup) === lower(p["resource-group"]) && lower(item.name) === lower(p["nsg-name"]));
    if (!nsg) return fail(state, `(ResourceNotFound) The network security group '${p["nsg-name"]}' was not found.`);
    if (!nsg.rules.some((rule) => lower(rule.name) === lower(p.name))) return fail(state, `(SecurityRuleNotFound) Security rule '${p.name}' was not found in '${nsg.name}'.`);
    const nsgs = state.nsgs.map((item) => (item === nsg ? { ...item, rules: item.rules.filter((rule) => lower(rule.name) !== lower(p.name)) } : item));
    const id = `${rid(sub, nsg.resourceGroup, T.nsg, nsg.name)}/securityRules/${p.name}`;
    return ok(log({ ...state, nsgs }, sub, "Delete security rule", id), id);
  },

  "vm.create": (state, sub, p) => {
    const missing = need(state, p, "name", "resource-group");
    if (missing) return missing;
    const group = groupOf(state, sub, p["resource-group"]);
    if (!group) return missingGroup(p["resource-group"], state);
    const image = p.image || "Ubuntu2204";
    const windows = /win/i.test(image);
    if (!/^[A-Za-z0-9-]{1,64}$/.test(p.name) || p.name.endsWith("-") || (windows && p.name.length > 15)) {
      return fail(state, `(InvalidParameter) The VM name '${p.name}' is invalid. ${windows ? "Windows computer names are 15 characters or fewer. " : ""}Use letters, digits and hyphens, not ending in a hyphen.`);
    }
    const size = p.size || "Standard_B2s";
    if (!(size in VM_SIZES)) return fail(state, `(InvalidParameter) The VM size '${size}' is not available in this sim. Choose from ${Object.keys(VM_SIZES).join(", ")}.`);
    const adminUser = p["admin-username"] || "";
    if (!adminUser) return fail(state, "the following arguments are required: --admin-username");
    if (windows && !p["admin-password"]) return fail(state, "(InvalidParameter) A Windows VM needs --admin-password.");
    if (!windows && !p["generate-ssh-keys"] && !p["admin-password"] && !p["ssh-key-values"]) return fail(state, "(InvalidParameter) A Linux VM needs --generate-ssh-keys, --ssh-key-values or --admin-password.");
    const location = normalizeLocation(p.location) || group.location;
    if (!LOCATIONS.includes(location)) return fail(state, `(InvalidLocation) The location '${p.location}' is not available.`);
    if (nameClash(state, sub, group.name, T.vm, p.name)) return fail(state, `(ResourceExists) A virtual machine named '${p.name}' already exists in resource group '${group.name}'.`);
    let vnetName: string | null = null;
    let subnetName: string | null = null;
    if (p.vnet) {
      const vnet = state.vnets.find((item) => item.subscriptionId === sub && lower(item.name) === lower(p.vnet) && (!p["vnet-resource-group"] || lower(item.resourceGroup) === lower(p["vnet-resource-group"])));
      if (!vnet) return fail(state, `(ResourceNotFound) Virtual network '${p.vnet}' was not found.`);
      if (vnet.location !== location) return fail(state, `(InvalidResourceReference) Resource ${vnet.name} is in ${vnet.location}, but the virtual machine is in ${location}. A VM must be in the same region as its virtual network.`);
      const subnet = vnet.subnets.find((item) => lower(item.name) === lower(p.subnet || "default"));
      if (!subnet) return fail(state, `(InvalidResourceReference) Subnet '${p.subnet || "default"}' was not found in virtual network '${vnet.name}'. Create it first.`);
      vnetName = vnet.name;
      subnetName = subnet.name;
    }
    const zone = (p.zone ?? "").trim();
    if (zone) {
      if (!["1", "2", "3"].includes(zone)) return fail(state, `argument --zone/-z: invalid choice: '${zone}'. (choose from '1', '2', '3')`);
      if (!ZONED_LOCATIONS.includes(location)) return fail(state, `(InvalidParameter) The region '${location}' does not support availability zones, so the VM cannot be placed in zone ${zone}. Choose a region with zones, or leave out --zone.`);
    }
    const tags = parseTags(p.tags);
    const blocked = policyDenies(state, sub, group.name, location, tags);
    if (blocked) return fail(state, blocked);
    const vm: CloudVm = { name: p.name, resourceGroup: group.name, subscriptionId: sub, location, size, os: windows ? "Windows" : "Linux", adminUser, vnet: vnetName, subnet: subnetName, powerState: "running", ...(zone ? { zone } : {}) };
    let next: CloudState = addResource({ ...state, vms: [...state.vms, vm] }, { name: p.name, type: T.vm, location, resourceGroup: group.name, subscriptionId: sub, tags });
    next = addResource(next, { name: `${p.name}-nic`, type: T.nic, location, resourceGroup: group.name, subscriptionId: sub, tags });
    const id = rid(sub, group.name, T.vm, p.name);
    return ok(notify(log(next, sub, "Create or update virtual machine", id), `Deployment succeeded: virtual machine '${p.name}' is running.`), id, { vm });
  },

  "vm.power": (state, sub, p) => {
    const missing = need(state, p, "name", "resource-group", "action");
    if (missing) return missing;
    const vm = state.vms.find((item) => item.subscriptionId === sub && lower(item.resourceGroup) === lower(p["resource-group"]) && lower(item.name) === lower(p.name));
    if (!vm) return fail(state, `(ResourceNotFound) The Resource 'Microsoft.Compute/virtualMachines/${p.name}' under resource group '${p["resource-group"]}' was not found.`);
    const target: PowerState | null = p.action === "start" ? "running" : p.action === "stop" ? "stopped" : p.action === "deallocate" ? "deallocated" : null;
    if (!target) return fail(state, `Unknown power action '${p.action}'.`);
    if (state.locks.some((lock) => lock.subscriptionId === sub && lock.resourceGroup === vm.resourceGroup && lock.level === "ReadOnly")) {
      return fail(state, `(ScopeLocked) The scope '/subscriptions/${sub}/resourceGroups/${vm.resourceGroup}' cannot perform write operation because the scope is locked (ReadOnly).`);
    }
    const vms = state.vms.map((item) => (item === vm ? { ...item, powerState: target } : item));
    const id = rid(sub, vm.resourceGroup, T.vm, vm.name);
    const label = p.action === "start" ? "Start" : p.action === "stop" ? "Power off" : "Deallocate";
    return ok(log({ ...state, vms }, sub, `${label} virtual machine`, id), id, { powerState: target });
  },

  "vm.resize": (state, sub, p) => {
    const missing = need(state, p, "name", "resource-group", "size");
    if (missing) return missing;
    const vm = state.vms.find((item) => item.subscriptionId === sub && lower(item.resourceGroup) === lower(p["resource-group"]) && lower(item.name) === lower(p.name));
    if (!vm) return fail(state, `(ResourceNotFound) The Resource 'Microsoft.Compute/virtualMachines/${p.name}' was not found.`);
    if (!(p.size in VM_SIZES)) return fail(state, `(InvalidParameter) The VM size '${p.size}' is not available in this sim. Choose from ${Object.keys(VM_SIZES).join(", ")}.`);
    const vms = state.vms.map((item) => (item === vm ? { ...item, size: p.size } : item));
    const id = rid(sub, vm.resourceGroup, T.vm, vm.name);
    return ok(log({ ...state, vms }, sub, "Resize virtual machine", id), id);
  },

  "storage.create": (state, sub, p) => {
    const missing = need(state, p, "name", "resource-group");
    if (missing) return missing;
    const group = groupOf(state, sub, p["resource-group"]);
    if (!group) return missingGroup(p["resource-group"], state);
    if (!/^[a-z0-9]{3,24}$/.test(p.name)) return fail(state, `(AccountNameInvalid) ${p.name} is not a valid storage account name. Storage account name must be between 3 and 24 characters in length and use numbers and lower-case letters only.`);
    if (state.storage.some((item) => item.name === p.name)) return fail(state, `(StorageAccountAlreadyTaken) The storage account named ${p.name} is already taken. Storage account names are unique across all of Azure.`);
    const sku = p.sku || "Standard_LRS";
    if (!["Standard_LRS", "Standard_GRS", "Standard_ZRS", "Premium_LRS"].includes(sku)) return fail(state, `argument --sku: invalid choice: '${sku}'. (choose from 'Standard_LRS', 'Standard_GRS', 'Standard_ZRS', 'Premium_LRS')`);
    const tier = lower(p["access-tier"] || "Hot");
    if (tier !== "hot" && tier !== "cool") return fail(state, `argument --access-tier: invalid choice: '${p["access-tier"]}'. (choose from 'Cool', 'Hot')`);
    const location = normalizeLocation(p.location) || group.location;
    if (!LOCATIONS.includes(location)) return fail(state, `(InvalidLocation) The location '${p.location}' is not available.`);
    const tags = parseTags(p.tags);
    const blocked = policyDenies(state, sub, group.name, location, tags);
    if (blocked) return fail(state, blocked);
    const account: CloudStorage = { name: p.name, resourceGroup: group.name, subscriptionId: sub, location, sku, accessTier: tier === "cool" ? "Cool" : "Hot", containers: [] };
    const next = addResource({ ...state, storage: [...state.storage, account] }, { name: p.name, type: T.storage, location, resourceGroup: group.name, subscriptionId: sub, tags });
    const id = rid(sub, group.name, T.storage, p.name);
    return ok(notify(log(next, sub, "Create storage account", id), `Storage account '${p.name}' created.`), id, { account });
  },

  "storage.tier": (state, sub, p) => {
    const missing = need(state, p, "name", "access-tier");
    if (missing) return missing;
    const account = state.storage.find((item) => item.subscriptionId === sub && item.name === p.name);
    if (!account) return fail(state, `(ResourceNotFound) The storage account '${p.name}' was not found.`);
    const tier = lower(p["access-tier"]);
    if (tier !== "hot" && tier !== "cool") return fail(state, `argument --access-tier: invalid choice: '${p["access-tier"]}'. (choose from 'Cool', 'Hot')`);
    const storage = state.storage.map((item) => (item === account ? { ...item, accessTier: tier === "cool" ? ("Cool" as const) : ("Hot" as const) } : item));
    const id = rid(sub, account.resourceGroup, T.storage, account.name);
    return ok(log({ ...state, storage }, sub, "Update storage account", id), id);
  },

  "container.create": (state, sub, p) => {
    const missing = need(state, p, "name", "account-name");
    if (missing) return missing;
    const account = state.storage.find((item) => item.subscriptionId === sub && item.name === p["account-name"]);
    if (!account) return fail(state, `(ResourceNotFound) The storage account '${p["account-name"]}' was not found.`);
    if (!/^[a-z0-9]([a-z0-9]|-(?!-)){1,61}[a-z0-9]$/.test(p.name)) return fail(state, `(InvalidResourceName) The specifed resource name '${p.name}' is not valid. Container names are 3 to 63 lower-case letters, digits and single hyphens.`);
    if (account.containers.some((item) => item.name === p.name)) return fail(state, `(ContainerAlreadyExists) The specified container '${p.name}' already exists.`);
    const access = lower(p["public-access"] || "off");
    if (!["off", "blob", "container"].includes(access)) return fail(state, `argument --public-access: invalid choice: '${p["public-access"]}'. (choose from 'blob', 'container', 'off')`);
    const containers = [...account.containers, { name: p.name, publicAccess: access === "off" ? ("none" as const) : ("blob" as const) }];
    const storage = state.storage.map((item) => (item === account ? { ...item, containers } : item));
    const id = `${rid(sub, account.resourceGroup, T.storage, account.name)}/blobServices/default/containers/${p.name}`;
    return ok(log({ ...state, storage }, sub, "Create blob container", id), id, { created: true });
  },

  "role.create": (state, sub, p) => {
    const missing = need(state, p, "assignee", "role");
    if (missing) return missing;
    const role = ROLES.find((item) => lower(item) === lower(p.role));
    if (!role) return fail(state, `(RoleDefinitionDoesNotExist) The role definition '${p.role}' could not be found. Known roles in this sim: ${ROLES.join(", ")}.`);
    if (!KNOWN_PRINCIPALS.some((item) => lower(item) === lower(p.assignee))) return fail(state, `Cannot find user or service principal in graph database for '${p.assignee}'.`);
    const scope = roleScope(p, sub);
    const scopeOk = state.subscriptions.some((item) => lower(`/subscriptions/${item.id}`) === lower(scope)) || state.resourceGroups.some((group) => lower(`/subscriptions/${group.subscriptionId}/resourceGroups/${group.name}`) === lower(scope)) || state.resources.some((item) => lower(rid(item.subscriptionId, item.resourceGroup, item.type, item.name)) === lower(scope));
    if (!scopeOk) return fail(state, `(MissingSubscription) The scope '${scope}' is not valid. Use a subscription, resource group or resource ID.`);
    if (!canDo(state, USER_NAME, "Microsoft.Authorization/roleAssignments/write", scope)) return fail(state, `(AuthorizationFailed) The client '${USER_NAME}' does not have authorization to perform action 'Microsoft.Authorization/roleAssignments/write' over scope '${scope}'.`);
    const assignee = KNOWN_PRINCIPALS.find((item) => lower(item) === lower(p.assignee))!;
    if (state.roleAssignments.some((item) => item.principal === assignee && item.role === role && lower(item.scope) === lower(scope))) return fail(state, "(RoleAssignmentExists) The role assignment already exists.");
    const seq = state.roleAssignments.length + 1;
    const id = `${scope}/providers/Microsoft.Authorization/roleAssignments/${String(seq).padStart(8, "0")}-0000-4000-8000-${String(hash(assignee + role + scope)).padStart(12, "0")}`;
    const next = { ...state, roleAssignments: [...state.roleAssignments, { id, principal: assignee, role, scope }] };
    return ok(log(next, sub, "Create role assignment", id), id, { principal: assignee, role, scope });
  },

  "role.delete": (state, sub, p) => {
    const missing = need(state, p, "assignee", "role");
    if (missing) return missing;
    const scope = roleScope(p, sub);
    const found = state.roleAssignments.find((item) => lower(item.principal) === lower(p.assignee) && lower(item.role) === lower(p.role) && lower(item.scope) === lower(scope));
    if (!found) return fail(state, "No matched assignments were found to delete.");
    if (!canDo(state, USER_NAME, "Microsoft.Authorization/roleAssignments/delete", scope)) return fail(state, `(AuthorizationFailed) The client '${USER_NAME}' does not have authorization to delete role assignments over scope '${scope}'.`);
    return ok(log({ ...state, roleAssignments: state.roleAssignments.filter((item) => item !== found) }, sub, "Delete role assignment", found.id), found.id);
  },

  "mg.create": (state, sub, p) => {
    const missing = need(state, p, "name");
    if (missing) return missing;
    if (!/^[A-Za-z0-9._()-]{1,90}$/.test(p.name) || p.name.endsWith(".")) return fail(state, `(InvalidManagementGroupName) The management group name '${p.name}' is not valid. Use letters, digits, hyphens, underscores, periods and parentheses.`);
    if (state.managementGroups.some((item) => lower(item.name) === lower(p.name))) return fail(state, `(ManagementGroupAlreadyExists) The management group '${p.name}' already exists.`);
    const root = state.managementGroups.find((item) => item.parent === null);
    const parentName = p.parent?.trim() ? p.parent.trim() : root?.name;
    const parent = state.managementGroups.find((item) => lower(item.name) === lower(parentName ?? ""));
    if (!parent) return fail(state, `(ParentManagementGroupNotFound) The parent management group '${parentName}' could not be found.`);
    const group = { name: p.name, displayName: p["display-name"]?.trim() || p.name, parent: parent.name, subscriptions: [] };
    const id = `/providers/Microsoft.Management/managementGroups/${p.name}`;
    return ok(log({ ...state, managementGroups: [...state.managementGroups, group] }, sub, "Create management group", id), id, { group });
  },

  "mg.add-subscription": (state, sub, p) => {
    const missing = need(state, p, "name", "target");
    if (missing) return missing;
    const group = state.managementGroups.find((item) => lower(item.name) === lower(p.name));
    if (!group) return fail(state, `(ManagementGroupNotFound) The management group '${p.name}' could not be found.`);
    const wanted = lower(p.target);
    const target = state.subscriptions.find((item) => lower(item.id) === wanted || lower(item.name) === wanted);
    if (!target) return fail(state, `(SubscriptionNotFound) The subscription '${p.target}' could not be found.`);
    const managementGroups = state.managementGroups.map((item) => {
      const rest = item.subscriptions.filter((id) => id !== target.id);
      return item === group ? { ...item, subscriptions: [...rest, target.id] } : { ...item, subscriptions: rest };
    });
    const id = `/providers/Microsoft.Management/managementGroups/${group.name}/subscriptions/${target.id}`;
    return ok(log({ ...state, managementGroups }, sub, "Move subscription to management group", id), id, { group: group.name, subscription: target.id });
  },

  "policy.create": (state, sub, p) => {
    const missing = need(state, p, "name", "policy");
    if (missing) return missing;
    const definition = lower(p.policy).includes("location") ? "allowed-locations" : lower(p.policy).includes("tag") ? "require-tag" : null;
    if (!definition) return fail(state, `(PolicyDefinitionNotFound) The policy definition '${p.policy}' was not found. Use 'allowed-locations' or 'require-tag'.`);
    const parameter = (p.parameter || "").trim();
    if (!parameter) return fail(state, definition === "allowed-locations" ? "Provide the allowed locations with --params, for example --params \"westeurope northeurope\"." : "Provide the tag name with --params, for example --params costCentre.");
    const scope = (p.scope || `/subscriptions/${sub}`).replace(/\/$/, "");
    const scopeOk = lower(scope) === lower(`/subscriptions/${sub}`) || state.resourceGroups.some((group) => lower(`/subscriptions/${group.subscriptionId}/resourceGroups/${group.name}`) === lower(scope));
    if (!scopeOk) return fail(state, `(InvalidScope) The scope '${scope}' is not a subscription or resource group.`);
    if (state.policies.some((item) => lower(item.name) === lower(p.name) && lower(item.scope) === lower(scope))) return fail(state, `(PolicyAssignmentExists) A policy assignment named '${p.name}' already exists at this scope.`);
    const effect = lower(p.effect || "Deny") === "audit" ? "Audit" : "Deny";
    const assignment: PolicyAssignment = { name: p.name, definition, scope, effect, parameter };
    const id = `${scope}/providers/Microsoft.Authorization/policyAssignments/${p.name}`;
    return ok(log({ ...state, policies: [...state.policies, assignment] }, sub, "Create policy assignment", id), id, { assignment });
  },

  "alert.create": (state, sub, p) => {
    const missing = need(state, p, "name", "resource-group", "scopes", "condition");
    if (missing) return missing;
    const group = groupOf(state, sub, p["resource-group"]);
    if (!group) return missingGroup(p["resource-group"], state);
    const target = state.vms.find((vm) => lower(rid(vm.subscriptionId, vm.resourceGroup, T.vm, vm.name)) === lower(p.scopes.trim()));
    if (!target) return fail(state, `(ResourceNotFound) The scope '${p.scopes}' is not a virtual machine in this sim. Give the full resource ID of a VM.`);
    const condition = /^(?:avg\s+)?"?([A-Za-z ]+?)"?\s*(>|<)\s*(\d+(?:\.\d+)?)$/.exec(p.condition.trim());
    if (!condition || !METRICS.map(lower).includes(lower(condition[1].trim()))) return fail(state, `(InvalidCondition) The condition '${p.condition}' is not valid. Use the form "avg Percentage CPU > 80". Metrics: ${METRICS.join(", ")}.`);
    const severity = p.severity === undefined || p.severity === "" ? 2 : Number(p.severity);
    if (!Number.isInteger(severity) || severity < 0 || severity > 4) return fail(state, "argument --severity: invalid value. Severity is 0 (critical) to 4 (verbose).");
    if (state.alerts.some((item) => item.subscriptionId === sub && lower(item.resourceGroup) === lower(group.name) && lower(item.name) === lower(p.name))) return fail(state, `(ResourceExists) An alert rule named '${p.name}' already exists.`);
    const metric = METRICS.find((item) => lower(item) === lower(condition[1].trim()))!;
    const alert = { name: p.name, resourceGroup: group.name, subscriptionId: sub, target: rid(target.subscriptionId, target.resourceGroup, T.vm, target.name), metric, operator: condition[2] === ">" ? ("GreaterThan" as const) : ("LessThan" as const), threshold: Number(condition[3]), severity, enabled: true };
    const next = addResource({ ...state, alerts: [...state.alerts, alert] }, { name: p.name, type: "Microsoft.Insights/metricAlerts", location: "global", resourceGroup: group.name, subscriptionId: sub, tags: parseTags(p.tags) });
    const id = rid(sub, group.name, "Microsoft.Insights/metricAlerts", p.name);
    return ok(log(next, sub, "Create metric alert rule", id), id, { alert });
  },
};

export function runOp(state: CloudState, op: string, params: Record<string, string>): OpResult {
  const handler = handlers[op];
  if (!handler) return fail(state, `Unknown operation '${op}'.`);
  const sub = params.subscription || state.cli.subscriptionId;
  if (!state.subscriptions.some((item) => item.id === sub)) return fail(state, `The subscription '${sub}' doesn't exist.`);
  return handler(state, sub, params);
}
