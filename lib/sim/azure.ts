import { padRight } from "./format";
import type { AzureBudget, AzureGroup, AzureState, AzureVnet, MachineState } from "./types";

// Setting up a new Azure subscription from the Azure CLI (`az`) and the Az PowerShell module: resource groups and their
// regions, a hub virtual network with subnets, RBAC role assignments at a scope, tags, and a budget with an alert.
// A small, honest subset: output and error text follow the real tools where the lessons use them. Only machines with
// state.azure use it. The budget alert uses New-AzConsumptionBudget (the lessons create it in the portal).

export type AzureResult = { state: MachineState; lines: string[] };

export const IT_ADMINS_ID = "3f2c9a1e-7b44-4d5e-9a10-5c1d8e2b6f07";
export const HELP_DESK_ID = "a81d44c0-2e6b-4f3a-8c57-90b1d7e4a213";
export const DEVELOPERS_ID = "5c7e0b92-d1a8-47f6-b3e4-6a29f8c10d55";
export const FINANCE_EMAIL = "cloud-costs@harborline.example";
export const COST_CENTER = "1234";
const GROUPS: { name: string; id: string }[] = [
  { name: "IT-Admins", id: IT_ADMINS_ID },
  { name: "Help-Desk", id: HELP_DESK_ID },
  { name: "Developers", id: DEVELOPERS_ID },
];
const LOCATIONS: Record<string, string> = {
  eastus: "East US",
  eastus2: "East US 2",
  centralus: "Central US",
  westus: "West US",
  westus2: "West US 2",
  northeurope: "North Europe",
  westeurope: "West Europe",
  uksouth: "UK South",
  southeastasia: "Southeast Asia",
  australiaeast: "Australia East",
};
const ROLES = ["Owner", "Contributor", "Reader", "User Access Administrator", "Virtual Machine Contributor", "Network Contributor", "Storage Account Contributor"];

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function createAzureState(): AzureState {
  return { subscriptionId: "7d3c91ab-52e0-4b8f-a6c4-1e9f0b27d843", subscriptionName: "Harborline-Azure", groups: [], vnets: [], roles: [], budgets: [] };
}

export const subScope = (azure: AzureState) => `/subscriptions/${azure.subscriptionId}`;
export const groupScope = (azure: AzureState, name: string) => `${subScope(azure)}/resourceGroups/${name}`;
const vnetId = (azure: AzureState, vnet: AzureVnet) => `${groupScope(azure, vnet.group)}/providers/Microsoft.Network/virtualNetworks/${vnet.name}`;

// ---- addresses ----
export function parseCidr(text: string): [number, number] | null {
  const match = text.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  if (!match) return null;
  const parts = match.slice(1, 5).map(Number);
  const bits = Number(match[5]);
  if (parts.some((part) => part > 255) || bits > 32) return null;
  const base = parts.reduce((total, part) => total * 256 + part, 0);
  const size = 2 ** (32 - bits);
  if (base % size !== 0) return null;
  return [base, base + size - 1];
}
const overlaps = (a: string, b: string) => {
  const x = parseCidr(a);
  const y = parseCidr(b);
  return Boolean(x && y && x[0] <= y[1] && y[0] <= x[1]);
};
const inside = (inner: string, outer: string) => {
  const x = parseCidr(inner);
  const y = parseCidr(outer);
  return Boolean(x && y && x[0] >= y[0] && x[1] <= y[1]);
};

// ---- parsing ----
function words(text: string) {
  const tokens: string[] = [];
  let current = "";
  let quote = "";
  let started = false;
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = "";
      else current += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      started = true;
    } else if (/\s/.test(char)) {
      if (started || current) tokens.push(current);
      current = "";
      started = false;
    } else current += char;
  }
  if (started || current) tokens.push(current);
  return tokens;
}

const isFlag = (token: string) => /^--?[A-Za-z]/.test(token);
function flagIndex(tokens: string[], names: string[]) {
  return tokens.findIndex((token) => isFlag(token) && names.some((name) => eq(token.replace(/^--?/, ""), name)));
}
function opt(tokens: string[], ...names: string[]) {
  const index = flagIndex(tokens, names);
  if (index < 0) return undefined;
  const value = tokens[index + 1];
  return value === undefined || isFlag(value) ? "" : value;
}
function multi(tokens: string[], ...names: string[]) {
  const index = flagIndex(tokens, names);
  if (index < 0) return undefined;
  const values: string[] = [];
  for (const token of tokens.slice(index + 1)) {
    if (isFlag(token)) break;
    values.push(...token.split(",").filter(Boolean));
  }
  return values;
}
const has = (tokens: string[], ...names: string[]) => flagIndex(tokens, names) >= 0;

function parseTags(values: string[]): Record<string, string> | string {
  const tags: Record<string, string> = {};
  for (const value of values) {
    const at = value.indexOf("=");
    if (at <= 0) return value;
    tags[value.slice(0, at)] = value.slice(at + 1);
  }
  return tags;
}
// PowerShell hash tables: @{ CostCenter = "1234"; Environment = "test" }
function hashTable(text: string, name: string): Record<string, string> | undefined | null {
  const match = text.match(new RegExp(`-${name}\\s+@\\{([^}]*)\\}`, "i"));
  if (!match) return undefined;
  const tags: Record<string, string> = {};
  for (const part of match[1].split(/[;\n]/)) {
    if (!part.trim()) continue;
    const pair = part.match(/^\s*["']?([^=\s"']+)["']?\s*=\s*["']?([^"']*?)["']?\s*$/);
    if (!pair) return null;
    tags[pair[1]] = pair[2];
  }
  return tags;
}

function normalLocation(value: string) {
  const key = value.toLowerCase().replace(/\s+/g, "");
  return LOCATIONS[key] ? key : null;
}

function table(headers: string[], rows: string[][]) {
  const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => row[index].length)) + 2);
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join("").trimEnd();
  return [line(headers), line(headers.map((header) => "-".repeat(header.length))), ...rows.map(line)];
}

function tagLines(tags: Record<string, string>) {
  const keys = Object.keys(tags);
  if (keys.length === 0) return ["Tags              :"];
  const width = Math.max(4, ...keys.map((key) => key.length)) + 2;
  return ["Tags              :", `                    ${padRight("Name", width)}Value`, `                    ${padRight("=".repeat(width - 2), width)}=====`, ...keys.map((key) => `                    ${padRight(key, width)}${tags[key]}`)];
}

// ---- recognition ----
const PS_CMDLETS = /^(connect-azaccount|get-azcontext|new-azresourcegroup|get-azresourcegroup|remove-azresourcegroup|set-azresourcegroup|get-azvirtualnetwork|get-azlocation|update-aztag|new-azroleassignment|get-azroleassignment|remove-azroleassignment|new-azconsumptionbudget|get-azconsumptionbudget)\b/i;
export function isAzureNative(statement: string) {
  return /^az(\.cmd)?(\s|$)/i.test(statement.trim());
}
export function isAzureStatement(state: MachineState, statement: string) {
  if (!state.azure) return false;
  const text = statement.trim();
  return isAzureNative(text) || PS_CMDLETS.test(text);
}

// ---- output ----
type Format = "json" | "table" | "tsv" | "none";
function format(tokens: string[]): Format | string {
  const value = (opt(tokens, "output", "o") ?? "json").toLowerCase();
  return ["json", "table", "tsv", "none"].includes(value) ? (value as Format) : value;
}

function show(tokens: string[], value: unknown, rows: { headers: string[]; rows: string[][] }): string[] {
  const kind = format(tokens);
  if (kind === "none") return [];
  if (kind !== "json" && kind !== "table" && kind !== "tsv") return [`az: error: argument --output/-o: invalid choice: '${kind}' (choose from 'json', 'jsonc', 'yaml', 'yamlc', 'table', 'tsv', 'none')`];
  const query = opt(tokens, "query");
  if (query !== undefined) {
    const single = Array.isArray(value) ? null : (value as Record<string, unknown>);
    const field = query.replace(/^\[\]\./, "");
    if (!/^[A-Za-z]+$/.test(field)) return ["The simulation supports --query with one property name, such as --query id."];
    const pick = (item: Record<string, unknown>) => item[field];
    const items = single ? [single] : (value as Record<string, unknown>[]);
    const picked = items.map(pick);
    if (kind === "tsv") return picked.map((item) => String(item ?? ""));
    return JSON.stringify(single ? picked[0] ?? null : picked, null, 2).split("\n");
  }
  if (kind === "table") return rows.rows.length ? ["", ...table(rows.headers, rows.rows), ""] : [];
  if (kind === "tsv") return rows.rows.map((row) => row.join("\t"));
  return JSON.stringify(value, null, 2).split("\n");
}

const groupJson = (azure: AzureState, group: AzureGroup) => ({
  id: groupScope(azure, group.name),
  location: group.location,
  managedBy: null,
  name: group.name,
  properties: { provisioningState: "Succeeded" },
  tags: Object.keys(group.tags).length ? group.tags : null,
  type: "Microsoft.Resources/resourceGroups",
});
const groupRows = (groups: AzureGroup[]) => ({ headers: ["Name", "Location", "Status"], rows: groups.map((group) => [group.name, group.location, "Succeeded"]) });
const vnetJson = (azure: AzureState, vnet: AzureVnet) => ({
  addressSpace: { addressPrefixes: vnet.prefixes },
  id: vnetId(azure, vnet),
  location: vnet.location,
  name: vnet.name,
  provisioningState: "Succeeded",
  resourceGroup: vnet.group,
  subnets: vnet.subnets.map((subnet) => ({ addressPrefix: subnet.prefix, name: subnet.name, provisioningState: "Succeeded", resourceGroup: vnet.group })),
  tags: Object.keys(vnet.tags).length ? vnet.tags : null,
  type: "Microsoft.Network/virtualNetworks",
});
const roleJson = (azure: AzureState, role: { assignee: string; role: string; scope: string }) => ({
  principalId: role.assignee,
  principalType: "Group",
  roleDefinitionName: role.role,
  scope: role.scope,
  type: "Microsoft.Authorization/roleAssignments",
  name: `${role.assignee.slice(0, 8)}-${role.role.toLowerCase().replace(/\s+/g, "").slice(0, 6)}-${azure.roles.length}`,
});

const fail = (state: MachineState, message: string): AzureResult => ({ state, lines: message.split("\n") });

function findGroup(azure: AzureState, name: string) {
  return azure.groups.find((group) => eq(group.name, name));
}
const notFoundGroup = (state: MachineState, name: string, ps = false): AzureResult =>
  fail(state, ps ? `Get-AzResourceGroup : Provided resource group does not exist.` : `(ResourceGroupNotFound) Resource group '${name}' could not be found.\nCode: ResourceGroupNotFound\nMessage: Resource group '${name}' could not be found.`);

function findPrincipal(value: string) {
  return GROUPS.find((group) => eq(group.id, value));
}

// Turns --scope / --resource-group into a scope string, or an error result.
function resolveScope(state: MachineState, tokens: string[], names: { scope: string[]; group: string[] }, ps: boolean): string | AzureResult {
  const azure = state.azure!;
  const scope = opt(tokens, ...names.scope);
  const group = opt(tokens, ...names.group);
  if (scope) {
    const lower = scope.toLowerCase();
    if (lower === subScope(azure).toLowerCase()) return subScope(azure);
    const match = scope.match(/^\/subscriptions\/[^/]+\/resourceGroups\/([^/]+)$/i);
    if (!match || lower.indexOf(azure.subscriptionId) < 0) return fail(state, `(MissingSubscription) The request did not have a valid scope. The simulation accepts /subscriptions/${azure.subscriptionId} or a resource group scope under it.`);
    const found = findGroup(azure, match[1]);
    return found ? groupScope(azure, found.name) : notFoundGroup(state, match[1], ps);
  }
  if (group) {
    const found = findGroup(azure, group);
    return found ? groupScope(azure, found.name) : notFoundGroup(state, group, ps);
  }
  return subScope(azure);
}

function createGroup(state: MachineState, name: string, locationText: string, tags: Record<string, string>, ps: boolean): AzureResult | AzureGroup {
  const azure = state.azure!;
  const location = normalLocation(locationText);
  if (!location) return fail(state, ps ? `New-AzResourceGroup : Invalid location '${locationText}'. Use Get-AzLocation to list the locations.` : `(InvalidLocation) The provided location '${locationText}' is not available for resource type 'Microsoft.Resources/resourceGroups'. List of available regions for the resource type is 'eastus,eastus2,centralus,westus,westus2,northeurope,westeurope,uksouth,southeastasia,australiaeast'.`);
  if (!/^[\w.()-]{1,90}$/.test(name) || name.endsWith(".")) return fail(state, ps ? `New-AzResourceGroup : Resource group name '${name}' is not valid.` : `(InvalidResourceGroupName) Resource group name '${name}' is invalid. Use letters, numbers, underscores, hyphens, periods and parentheses.`);
  const existing = findGroup(azure, name);
  if (existing) {
    if (existing.location !== location) return fail(state, ps ? `New-AzResourceGroup : Resource group '${name}' already exists in location '${existing.location}'.` : `Invalid resource group location '${location}'. The Resource group already exists in the location '${existing.location}'.`);
    existing.tags = { ...existing.tags, ...tags };
    return existing;
  }
  const group = { name, location, tags };
  azure.groups.push(group);
  return group;
}

export function azureStatement(state: MachineState, statement: string, now: string): AzureResult | null {
  if (!isAzureStatement(state, statement)) return null;
  const text = statement.trim();
  const next = structuredClone(state);
  const azure = next.azure!;
  const result = run(next, azure, text, now);
  return { state: result.changed === false ? state : result.state, lines: result.lines };
}

type Inner = AzureResult & { changed?: boolean };

function run(state: MachineState, azure: AzureState, text: string, now: string): Inner {
  const out = (lines: string[]): Inner => ({ state, lines, changed: true });
  const bad = (result: AzureResult): Inner => ({ state, lines: result.lines, changed: false });

  // ---------- Az PowerShell ----------
  if (!isAzureNative(text)) {
    const cmdlet = (text.match(/^\S+/) ?? [""])[0].toLowerCase();
    const tokens = words(text.replace(/@\{[^}]*\}/g, "@{}"));
    const reject = (message: string): Inner => bad(fail(state, message));
    if (cmdlet === "connect-azaccount" || cmdlet === "get-azcontext") return out(["", "Account               SubscriptionName TenantId                             Environment", "-------               ---------------- --------                             -----------", `admin@harborline.example ${azure.subscriptionName} 0c5e2f4a-91d3-4b7a-8e60-3d2fa1b94c18 AzureCloud`, ""]);
    if (cmdlet === "get-azlocation") return out(["", ...table(["Location", "DisplayName"], Object.entries(LOCATIONS).map(([key, value]) => [key, value])), ""]);
    if (cmdlet === "new-azresourcegroup") {
      const name = opt(tokens, "name");
      const location = opt(tokens, "location");
      if (!name) return reject("New-AzResourceGroup : Cannot process command because of one or more missing mandatory parameters: Name.");
      if (!location) return reject("New-AzResourceGroup : Cannot process command because of one or more missing mandatory parameters: Location.");
      const tag = hashTable(text, "tag");
      if (tag === null) return reject("New-AzResourceGroup : Cannot convert the -Tag value to a hash table. Use @{ Name = \"value\" }.");
      const made = createGroup(state, name, location, tag ?? {}, true);
      if ("lines" in made) return bad(made);
      return out(["", `ResourceGroupName : ${made.name}`, `Location          : ${made.location}`, "ProvisioningState : Succeeded", ...tagLines(made.tags), `ResourceId        : ${groupScope(azure, made.name)}`, ""]);
    }
    if (cmdlet === "get-azresourcegroup") {
      const name = opt(tokens, "name");
      const list = name ? azure.groups.filter((group) => eq(group.name, name)) : azure.groups;
      if (name && list.length === 0) return reject(`Get-AzResourceGroup : Provided resource group does not exist.`);
      return out(list.flatMap((group) => ["", `ResourceGroupName : ${group.name}`, `Location          : ${group.location}`, "ProvisioningState : Succeeded", ...tagLines(group.tags), `ResourceId        : ${groupScope(azure, group.name)}`]).concat(list.length ? [""] : []));
    }
    if (cmdlet === "remove-azresourcegroup") {
      const name = opt(tokens, "name");
      if (!name) return reject("Remove-AzResourceGroup : Cannot process command because of one or more missing mandatory parameters: Name.");
      if (!findGroup(azure, name)) return reject("Remove-AzResourceGroup : Provided resource group does not exist.");
      if (!has(tokens, "force")) return reject("Remove-AzResourceGroup : Add -Force to confirm. This deletes the group and every resource in it.");
      azure.groups = azure.groups.filter((group) => !eq(group.name, name));
      azure.vnets = azure.vnets.filter((vnet) => !eq(vnet.group, name));
      azure.roles = azure.roles.filter((role) => !eq(role.scope, groupScope(azure, name)));
      return out(["True"]);
    }
    if (cmdlet === "get-azvirtualnetwork") {
      const group = opt(tokens, "resourcegroupname");
      const list = azure.vnets.filter((vnet) => !group || eq(vnet.group, group));
      return out(list.flatMap((vnet) => ["", `Name              : ${vnet.name}`, `ResourceGroupName : ${vnet.group}`, `Location          : ${vnet.location}`, `AddressSpace      : ${vnet.prefixes.join(", ")}`, `Subnets           : ${vnet.subnets.map((subnet) => `${subnet.name} (${subnet.prefix})`).join(", ")}`, ...tagLines(vnet.tags)]).concat(list.length ? [""] : []));
    }
    if (cmdlet === "update-aztag") {
      const id = opt(tokens, "resourceid");
      const tag = hashTable(text, "tag");
      const operation = (opt(tokens, "operation") ?? "Merge").toLowerCase();
      if (!id) return reject("Update-AzTag : Cannot process command because of one or more missing mandatory parameters: ResourceId.");
      if (tag === undefined || tag === null) return reject("Update-AzTag : Cannot process command because of one or more missing mandatory parameters: Tag (use @{ Name = \"value\" }).");
      if (!["merge", "replace", "delete"].includes(operation)) return reject("Update-AzTag : Cannot validate argument on parameter 'Operation'. The argument does not belong to the set \"Merge,Replace,Delete\".");
      return applyTags(state, azure, id, tag, operation, true);
    }
    if (cmdlet === "new-azroleassignment") {
      const assignee = opt(tokens, "objectid");
      const role = opt(tokens, "roledefinitionname");
      if (!assignee) return reject("New-AzRoleAssignment : Cannot process command because of one or more missing mandatory parameters: ObjectId.");
      if (!role) return reject("New-AzRoleAssignment : Cannot process command because of one or more missing mandatory parameters: RoleDefinitionName.");
      return assign(state, azure, assignee, role, tokens, true);
    }
    if (cmdlet === "get-azroleassignment") {
      const scope = resolveScope(state, tokens, { scope: ["scope"], group: ["resourcegroupname"] }, true);
      if (typeof scope !== "string") return bad(scope);
      const list = azure.roles.filter((role) => scope.toLowerCase().startsWith(role.scope.toLowerCase()));
      return out(list.flatMap((role) => ["", `Scope              : ${role.scope}`, `DisplayName        : ${findPrincipal(role.assignee)?.name ?? role.assignee}`, `RoleDefinitionName : ${role.role}`, `ObjectId           : ${role.assignee}`, `ObjectType         : Group`]).concat(list.length ? [""] : []));
    }
    if (cmdlet === "remove-azroleassignment") {
      const assignee = opt(tokens, "objectid");
      const role = opt(tokens, "roledefinitionname");
      if (!assignee || !role) return reject("Remove-AzRoleAssignment : Cannot process command because of one or more missing mandatory parameters: ObjectId, RoleDefinitionName.");
      return unassign(state, azure, assignee, role, tokens, true);
    }
    if (cmdlet === "new-azconsumptionbudget") {
      const name = opt(tokens, "name");
      const amountText = opt(tokens, "amount");
      if (!name) return reject("New-AzConsumptionBudget : Cannot process command because of one or more missing mandatory parameters: Name.");
      if (!amountText) return reject("New-AzConsumptionBudget : Cannot process command because of one or more missing mandatory parameters: Amount.");
      const amount = Number(amountText);
      if (!Number.isFinite(amount) || amount <= 0) return reject(`New-AzConsumptionBudget : Cannot convert value "${amountText}" to a positive amount.`);
      const category = opt(tokens, "category") ?? "Cost";
      const grain = opt(tokens, "timegrain") ?? "Monthly";
      if (!/^(cost|usage)$/i.test(category)) return reject("New-AzConsumptionBudget : Cannot validate argument on parameter 'Category'. The argument does not belong to the set \"Cost,Usage\".");
      if (!/^(monthly|quarterly|annually)$/i.test(grain)) return reject("New-AzConsumptionBudget : Cannot validate argument on parameter 'TimeGrain'. The argument does not belong to the set \"Monthly,Quarterly,Annually\".");
      if (!opt(tokens, "startdate") || !opt(tokens, "enddate")) return reject("New-AzConsumptionBudget : A budget needs -StartDate and -EndDate (for example 2026-12-01 and 2027-11-30).");
      const thresholdText = opt(tokens, "notificationthreshold");
      const email = multi(tokens, "contactemail") ?? [];
      const thresholds: number[] = [];
      if (thresholdText !== undefined) {
        const threshold = Number(thresholdText);
        if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1000) return reject(`New-AzConsumptionBudget : Cannot convert -NotificationThreshold "${thresholdText}". Use a percentage such as 80.`);
        if (email.length === 0) return reject("New-AzConsumptionBudget : An alert needs someone to tell: add -ContactEmail.");
        if (!opt(tokens, "notificationkey")) return reject("New-AzConsumptionBudget : An alert needs -NotificationKey, a name for it such as Actual80.");
        thresholds.push(threshold);
      } else if (email.length > 0) return reject("New-AzConsumptionBudget : -ContactEmail does nothing without -NotificationThreshold. Say at what percentage to send the alert.");
      const scope = resolveScope(state, tokens, { scope: ["scope"], group: ["resourcegroupname"] }, true);
      if (typeof scope !== "string") return bad(scope);
      if (azure.budgets.some((budget) => eq(budget.name, name) && budget.scope === scope)) return reject(`New-AzConsumptionBudget : A budget named '${name}' already exists at this scope.`);
      const budget: AzureBudget = { name, scope, amount, category: category[0].toUpperCase() + category.slice(1).toLowerCase(), timeGrain: grain[0].toUpperCase() + grain.slice(1).toLowerCase(), thresholds, emails: email };
      azure.budgets.push(budget);
      return out(budgetLines(budget));
    }
    // get-azconsumptionbudget
    const list = azure.budgets;
    return out(list.flatMap((budget) => budgetLines(budget)));
  }

  // ---------- Azure CLI ----------
  const rest = text.replace(/^az(\.cmd)?\s*/i, "");
  const tokens = words(rest);
  const head = tokens.filter((token) => !isFlag(token)).slice(0, 4).map((token) => token.toLowerCase());
  const sub = (...names: string[]) => names.every((name, index) => head[index] === name);
  const reject = (message: string): Inner => bad(fail(state, message));
  const fmt = format(tokens);
  if (typeof fmt === "string" && !["json", "table", "tsv", "none"].includes(fmt)) return reject(`az: error: argument --output/-o: invalid choice: '${fmt}' (choose from 'json', 'jsonc', 'yaml', 'yamlc', 'table', 'tsv', 'none')`);

  if (sub("login")) return out(["A web browser has been opened at https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize. (simulation: you are signed in as admin@harborline.example)", "", ...JSON.stringify([{ cloudName: "AzureCloud", id: azure.subscriptionId, isDefault: true, name: azure.subscriptionName, state: "Enabled", tenantId: "0c5e2f4a-91d3-4b7a-8e60-3d2fa1b94c18" }], null, 2).split("\n")]);
  if (sub("account", "show") || sub("account", "list")) {
    const item = { cloudName: "AzureCloud", id: azure.subscriptionId, isDefault: true, name: azure.subscriptionName, state: "Enabled", tenantId: "0c5e2f4a-91d3-4b7a-8e60-3d2fa1b94c18" };
    const single = sub("account", "show");
    return out(show(tokens, single ? item : [item], { headers: ["Name", "CloudName", "SubscriptionId", "State", "IsDefault"], rows: [[azure.subscriptionName, "AzureCloud", azure.subscriptionId, "Enabled", "True"]] }));
  }
  if (sub("account", "list-locations")) return out(show(tokens, Object.entries(LOCATIONS).map(([name, displayName]) => ({ name, displayName })), { headers: ["DisplayName", "Name"], rows: Object.entries(LOCATIONS).map(([name, display]) => [display, name]) }));

  if (sub("ad", "group", "show") || sub("ad", "group", "list")) {
    const wanted = opt(tokens, "group");
    const list = sub("ad", "group", "show") ? GROUPS.filter((group) => wanted && (eq(group.name, wanted) || eq(group.id, wanted))) : GROUPS;
    if (sub("ad", "group", "show") && !wanted) return reject("az: error: the following arguments are required: --group/-g");
    if (sub("ad", "group", "show") && list.length === 0) return reject(`Resource '${wanted}' does not exist or one of its queried reference-property objects are not present.`);
    const json = list.map((group) => ({ displayName: group.name, id: group.id, securityEnabled: true }));
    return out(show(tokens, sub("ad", "group", "show") ? json[0] : json, { headers: ["DisplayName", "Id"], rows: list.map((group) => [group.name, group.id]) }));
  }

  if (sub("group", "create")) {
    const name = opt(tokens, "name", "n");
    const location = opt(tokens, "location", "l");
    if (!name || !location) return reject(`az: error: the following arguments are required: ${[!name && "--name/-n/--resource-group/-g", !location && "--location/-l"].filter(Boolean).join(", ")}`);
    const tags = parseTags(multi(tokens, "tags") ?? []);
    if (typeof tags === "string") return reject(`Invalid tag '${tags}': tags must look like name=value.`);
    const made = createGroup(state, name, location, tags, false);
    if ("lines" in made) return bad(made);
    return out(show(tokens, groupJson(azure, made), groupRows([made])));
  }
  if (sub("group", "list")) return out(show(tokens, azure.groups.map((group) => groupJson(azure, group)), groupRows(azure.groups)));
  if (sub("group", "show") || sub("group", "update") || sub("group", "delete") || sub("group", "exists")) {
    const name = opt(tokens, "name", "n", "resource-group", "g");
    if (!name) return reject("az: error: the following arguments are required: --name/-n/--resource-group/-g");
    const group = findGroup(azure, name);
    if (sub("group", "exists")) return out([group ? "true" : "false"]);
    if (!group) return reject(`(ResourceGroupNotFound) Resource group '${name}' could not be found.\nCode: ResourceGroupNotFound\nMessage: Resource group '${name}' could not be found.`);
    if (sub("group", "delete")) {
      if (!has(tokens, "yes", "y")) return reject("Are you sure you want to perform this operation? (y/n): n\nOperation cancelled. Add --yes to delete the group and everything in it.");
      azure.groups = azure.groups.filter((item) => item !== group);
      azure.vnets = azure.vnets.filter((vnet) => !eq(vnet.group, group.name));
      azure.roles = azure.roles.filter((role) => !role.scope.toLowerCase().startsWith(groupScope(azure, group.name).toLowerCase()));
      return out([]);
    }
    if (sub("group", "update")) {
      const given = multi(tokens, "tags");
      if (given === undefined) return reject("Nothing to update. Use --tags name=value (it replaces the tags the group has).");
      const tags = parseTags(given);
      if (typeof tags === "string") return reject(`Invalid tag '${tags}': tags must look like name=value.`);
      group.tags = tags;
    }
    return out(show(tokens, groupJson(azure, group), groupRows([group])));
  }

  if (sub("network", "vnet", "create")) {
    const name = opt(tokens, "name", "n");
    const groupName = opt(tokens, "resource-group", "g");
    if (!name || !groupName) return reject(`az: error: the following arguments are required: ${[!name && "--name/-n", !groupName && "--resource-group/-g"].filter(Boolean).join(", ")}`);
    const group = findGroup(azure, groupName);
    if (!group) return reject(`(ResourceGroupNotFound) Resource group '${groupName}' could not be found.\nCode: ResourceGroupNotFound\nMessage: Resource group '${groupName}' could not be found.`);
    const prefixes = multi(tokens, "address-prefixes") ?? ["10.0.0.0/16"];
    for (const prefix of prefixes) if (!parseCidr(prefix)) return reject(`(InvalidCIDRNotation) The address prefix ${prefix} in resource /subscriptions/${azure.subscriptionId}/resourceGroups/${group.name}/providers/Microsoft.Network/virtualNetworks/${name} is not formatted correctly. Correct format is <IPv4 address>/<prefix length> with the host bits zero.`);
    const location = opt(tokens, "location", "l");
    const place = location ? normalLocation(location) : group.location;
    if (!place) return reject(`(InvalidLocation) The provided location '${location}' is not available for resource type 'Microsoft.Network/virtualNetworks'.`);
    if (azure.vnets.some((vnet) => eq(vnet.name, name) && eq(vnet.group, group.name))) return reject(`A virtual network named '${name}' already exists in resource group '${group.name}'. Use az network vnet update or subnet create to change it.`);
    const tags = parseTags(multi(tokens, "tags") ?? []);
    if (typeof tags === "string") return reject(`Invalid tag '${tags}': tags must look like name=value.`);
    const subnetName = opt(tokens, "subnet-name");
    const subnetPrefix = multi(tokens, "subnet-prefixes", "subnet-prefix");
    const vnet: AzureVnet = { name, group: group.name, location: place, prefixes, subnets: [], tags };
    if (subnetName || subnetPrefix) {
      if (!subnetName) return reject("az: error: --subnet-prefixes needs --subnet-name.");
      const prefix = subnetPrefix?.[0] ?? prefixes[0];
      if (!parseCidr(prefix) || !prefixes.some((outer) => inside(prefix, outer))) return reject(`(NetcfgSubnetRangeOutsideVnet) Subnet '${subnetName}' is not valid because its IP address range is outside the IP address range of virtual network '${name}'.`);
      vnet.subnets.push({ name: subnetName, prefix });
    }
    azure.vnets.push(vnet);
    return out(show(tokens, { newVNet: vnetJson(azure, vnet) }, { headers: ["Name", "ResourceGroup", "Location", "AddressPrefixes"], rows: [[vnet.name, vnet.group, vnet.location, prefixes.join(",")]] }));
  }
  if (sub("network", "vnet", "list") || sub("network", "vnet", "show")) {
    const groupName = opt(tokens, "resource-group", "g");
    const name = opt(tokens, "name", "n");
    let list = azure.vnets.filter((vnet) => !groupName || eq(vnet.group, groupName));
    if (groupName && !findGroup(azure, groupName)) return reject(`(ResourceGroupNotFound) Resource group '${groupName}' could not be found.\nCode: ResourceGroupNotFound\nMessage: Resource group '${groupName}' could not be found.`);
    if (sub("network", "vnet", "show")) {
      list = list.filter((vnet) => name && eq(vnet.name, name));
      if (list.length === 0) return reject(`(ResourceNotFound) The Resource 'Microsoft.Network/virtualNetworks/${name ?? ""}' under resource group '${groupName ?? ""}' was not found.`);
    }
    const rows = { headers: ["Name", "ResourceGroup", "Location", "AddressPrefixes"], rows: list.map((vnet) => [vnet.name, vnet.group, vnet.location, vnet.prefixes.join(",")]) };
    return out(show(tokens, sub("network", "vnet", "show") ? vnetJson(azure, list[0]) : list.map((vnet) => vnetJson(azure, vnet)), rows));
  }
  if (sub("network", "vnet", "subnet") && ["create", "list"].includes(head[3])) {
    const vnetName = opt(tokens, "vnet-name");
    const groupName = opt(tokens, "resource-group", "g");
    if (!vnetName || !groupName) return reject(`az: error: the following arguments are required: ${[!groupName && "--resource-group/-g", !vnetName && "--vnet-name"].filter(Boolean).join(", ")}`);
    const vnet = azure.vnets.find((item) => eq(item.name, vnetName) && eq(item.group, groupName));
    if (!vnet) return reject(`(ResourceNotFound) The Resource 'Microsoft.Network/virtualNetworks/${vnetName}' under resource group '${groupName}' was not found.`);
    if (head[3] === "create") {
      const name = opt(tokens, "name", "n");
      const prefix = multi(tokens, "address-prefixes", "address-prefix")?.[0];
      if (!name || !prefix) return reject(`az: error: the following arguments are required: ${[!name && "--name/-n", !prefix && "--address-prefixes"].filter(Boolean).join(", ")}`);
      if (!parseCidr(prefix)) return reject(`(InvalidCIDRNotation) The address prefix ${prefix} is not formatted correctly. Correct format is <IPv4 address>/<prefix length> with the host bits zero.`);
      if (!vnet.prefixes.some((outer) => inside(prefix, outer))) return reject(`(NetcfgSubnetRangeOutsideVnet) Subnet '${name}' is not valid because its IP address range is outside the IP address range of virtual network '${vnet.name}'.`);
      if (vnet.subnets.some((subnet) => eq(subnet.name, name))) return reject(`A subnet named '${name}' already exists in '${vnet.name}'.`);
      const clash = vnet.subnets.find((subnet) => overlaps(subnet.prefix, prefix));
      if (clash) return reject(`(NetcfgInvalidSubnet) Subnet '${name}' is not valid in virtual network '${vnet.name}'. Subnet '${name}' with address prefix ${prefix} overlaps subnet '${clash.name}' (${clash.prefix}).`);
      vnet.subnets.push({ name, prefix });
      return out(show(tokens, { addressPrefix: prefix, name, provisioningState: "Succeeded", resourceGroup: vnet.group }, { headers: ["Name", "AddressPrefix", "ResourceGroup"], rows: [[name, prefix, vnet.group]] }));
    }
    return out(show(tokens, vnet.subnets.map((subnet) => ({ addressPrefix: subnet.prefix, name: subnet.name, provisioningState: "Succeeded", resourceGroup: vnet.group })), { headers: ["Name", "ResourceGroup", "AddressPrefix"], rows: vnet.subnets.map((subnet) => [subnet.name, vnet.group, subnet.prefix]) }));
  }

  if (sub("tag", "update")) {
    const id = opt(tokens, "resource-id");
    const given = multi(tokens, "tags");
    if (!id) return reject("az: error: the following arguments are required: --resource-id");
    if (given === undefined) return reject("az: error: the following arguments are required: --tags");
    const tags = parseTags(given);
    if (typeof tags === "string") return reject(`Invalid tag '${tags}': tags must look like name=value.`);
    const operation = (opt(tokens, "operation") ?? "merge").toLowerCase();
    if (!["merge", "replace", "delete"].includes(operation)) return reject(`az: error: argument --operation: invalid choice: '${operation}' (choose from 'Merge', 'Replace', 'Delete')`);
    return applyTags(state, azure, id, tags, operation, false);
  }
  if (sub("resource", "list")) {
    const groupName = opt(tokens, "resource-group", "g");
    if (groupName && !findGroup(azure, groupName)) return reject(`(ResourceGroupNotFound) Resource group '${groupName}' could not be found.`);
    const list = azure.vnets.filter((vnet) => !groupName || eq(vnet.group, groupName));
    return out(show(tokens, list.map((vnet) => ({ id: vnetId(azure, vnet), location: vnet.location, name: vnet.name, resourceGroup: vnet.group, tags: Object.keys(vnet.tags).length ? vnet.tags : null, type: "Microsoft.Network/virtualNetworks" })), { headers: ["Name", "ResourceGroup", "Location", "Type"], rows: list.map((vnet) => [vnet.name, vnet.group, vnet.location, "Microsoft.Network/virtualNetworks"]) }));
  }

  if (sub("role", "assignment", "create")) {
    const assignee = opt(tokens, "assignee", "assignee-object-id");
    const role = opt(tokens, "role");
    if (!assignee || !role) return reject(`az: error: the following arguments are required: ${[!assignee && "--assignee", !role && "--role"].filter(Boolean).join(", ")}`);
    return assign(state, azure, assignee, role, tokens, false);
  }
  if (sub("role", "assignment", "delete")) {
    const assignee = opt(tokens, "assignee", "assignee-object-id");
    const role = opt(tokens, "role");
    if (!assignee || !role) return reject("az: error: the following arguments are required: --assignee, --role");
    return unassign(state, azure, assignee, role, tokens, false);
  }
  if (sub("role", "assignment", "list")) {
    const scope = resolveScope(state, tokens, { scope: ["scope"], group: ["resource-group", "g"] }, false);
    if (typeof scope !== "string") return bad(scope);
    const assignee = opt(tokens, "assignee");
    const all = has(tokens, "all");
    const list = azure.roles.filter((role) => (all || scope.toLowerCase().startsWith(role.scope.toLowerCase())) && (!assignee || eq(role.assignee, assignee)));
    return out(show(tokens, list.map((role) => roleJson(azure, role)), { headers: ["Principal", "Role", "Scope"], rows: list.map((role) => [findPrincipal(role.assignee)?.name ?? role.assignee, role.role, role.scope]) }));
  }
  if (sub("role", "definition", "list")) return out(show(tokens, ROLES.map((roleName) => ({ roleName, roleType: "BuiltInRole" })), { headers: ["RoleName", "RoleType"], rows: ROLES.map((roleName) => [roleName, "BuiltInRole"]) }));

  if (sub("consumption", "budget")) return reject("The simulation creates budgets with New-AzConsumptionBudget in PowerShell, where the alert percentage and email can be set.");
  if (head.length === 0) return reject("Azure CLI (simulation). Try: az group, az network vnet, az role assignment, az tag, az ad group, az account.");
  void now;
  return reject(`az: '${head.join(" ")}' is not part of the simulation. Try: az group, az network vnet (subnet), az role assignment, az tag update, az ad group, az account.`);
}

function applyTags(state: MachineState, azure: AzureState, id: string, tags: Record<string, string>, operation: string, ps: boolean): Inner {
  const tool = ps ? "Update-AzTag" : "az tag update";
  const fail2 = (message: string): Inner => ({ state, lines: [message], changed: false });
  const group = id.match(/^\/subscriptions\/[^/]+\/resourceGroups\/([^/]+)$/i);
  const vnet = id.match(/^\/subscriptions\/[^/]+\/resourceGroups\/([^/]+)\/providers\/Microsoft\.Network\/virtualNetworks\/([^/]+)$/i);
  let target: { tags: Record<string, string> } | undefined;
  if (vnet) target = azure.vnets.find((item) => eq(item.group, vnet[1]) && eq(item.name, vnet[2]));
  else if (group) target = findGroup(azure, group[1]);
  else return fail2(`${tool}: the resource ID is not valid. Use /subscriptions/<id>/resourceGroups/<group> or the full ID of a virtual network.`);
  if (!target) return fail2(`(ResourceNotFound) The resource '${id}' could not be found.`);
  if (operation === "replace") target.tags = { ...tags };
  else if (operation === "merge") target.tags = { ...target.tags, ...tags };
  else for (const key of Object.keys(tags)) delete target.tags[Object.keys(target.tags).find((existing) => eq(existing, key)) ?? key];
  const shown = target.tags;
  return { state, changed: true, lines: ps ? ["", `Id         : ${id}`, ...tagLines(shown).map((line) => line.replace("Tags              :", "Properties         :")), ""] : JSON.stringify({ id, name: "default", properties: { tags: shown }, type: "Microsoft.Resources/tags" }, null, 2).split("\n") };
}

function assign(state: MachineState, azure: AzureState, assignee: string, role: string, tokens: string[], ps: boolean): Inner {
  const tool = ps ? "New-AzRoleAssignment" : "az role assignment create";
  const fail2 = (message: string): Inner => ({ state, lines: [message], changed: false });
  const principal = findPrincipal(assignee);
  if (!principal) return fail2(ps ? `New-AzRoleAssignment : Cannot find principal using the specified ObjectId '${assignee}'. Use the group's object ID (az ad group show --group <name> --query id).` : `Cannot find user or service principal in graph database for '${assignee}'. If the assignee is an appId, make sure the corresponding service principal is created with 'az ad sp create'. Use the group's object ID (az ad group show --group <name> --query id).`);
  const known = ROLES.find((item) => eq(item, role));
  if (!known) return fail2(ps ? `${tool} : The role definition '${role}' was not found.` : `Role '${role}' doesn't exist.`);
  const scope = resolveScope(state, tokens, { scope: ["scope"], group: ps ? ["resourcegroupname"] : ["resource-group", "g"] }, ps);
  if (typeof scope !== "string") return { state, lines: scope.lines, changed: false };
  if (azure.roles.some((item) => item.assignee === principal.id && item.role === known && item.scope === scope)) return fail2(ps ? `${tool} : Operation returned an invalid status code 'Conflict'. The role assignment already exists.` : "(RoleAssignmentExists) The role assignment already exists.\nCode: RoleAssignmentExists\nMessage: The role assignment already exists.");
  const made = { assignee: principal.id, role: known, scope };
  azure.roles.push(made);
  if (ps) return { state, changed: true, lines: ["", `RoleAssignmentName : ${principal.id.slice(0, 8)}-${azure.roles.length}`, `Scope              : ${scope}`, `DisplayName        : ${principal.name}`, `RoleDefinitionName : ${known}`, `ObjectId           : ${principal.id}`, `ObjectType         : Group`, ""] };
  return { state, changed: true, lines: JSON.stringify(roleJson(azure, made), null, 2).split("\n") };
}

function unassign(state: MachineState, azure: AzureState, assignee: string, role: string, tokens: string[], ps: boolean): Inner {
  const scope = resolveScope(state, tokens, { scope: ["scope"], group: ps ? ["resourcegroupname"] : ["resource-group", "g"] }, ps);
  if (typeof scope !== "string") return { state, lines: scope.lines, changed: false };
  const before = azure.roles.length;
  azure.roles = azure.roles.filter((item) => !(eq(item.assignee, assignee) && eq(item.role, role) && item.scope === scope));
  if (azure.roles.length === before) return { state, lines: [ps ? "Remove-AzRoleAssignment : The role assignment was not found at that scope." : "No matched assignments were found to delete"], changed: false };
  return { state, lines: ps ? ["True"] : [], changed: true };
}

function budgetLines(budget: AzureBudget) {
  return ["", `Name          : ${budget.name}`, `Scope         : ${budget.scope}`, `Amount        : ${budget.amount}`, `Category      : ${budget.category}`, `TimeGrain     : ${budget.timeGrain}`, `Notifications : ${budget.thresholds.length ? budget.thresholds.map((threshold) => `${threshold}% -> ${budget.emails.join(", ")}`).join("; ") : "none"}`, ""];
}
