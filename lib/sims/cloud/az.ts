import { formatResult, parseFormat } from "./format";
import type { OutputFormat } from "./format";
import { QueryError, runQuery } from "./query";
import type { Json } from "./query";
import { canonicalColumn, normalizeCommand, splitOutsideQuotes, tokenize } from "./shell";
import { USER_NAME } from "./data";
import { runOp } from "./ops";
import { runAzService } from "./az-services";
import type { CloudLock, CloudResource, CloudState, ExportRecord } from "./types";

export type CommandResult = { state: CloudState; output: string; ok: boolean };

const HELP: Record<string, string> = {
  "az": "Group\n    az\n\nSubgroups:\n    account  : Manage Azure subscription information.\n    group    : Manage resource groups and template deployments.\n    resource : Manage Azure resources.\n    tag      : Tag Management on a resource.\n    lock     : Manage Azure locks.\n    vm       : Manage Linux or Windows virtual machines.\n\nCommands:\n    login    : Log in to Azure.\n    logout   : Log out to remove access to Azure subscriptions.",
  "az login": "Command\n    az login : Log in to Azure.\n\nArguments\n    --use-device-code : Use CLI's old authentication flow based on device code.",
  "az account show": "Command\n    az account show : Get the details of a subscription.",
  "az account list": "Command\n    az account list : Get a list of subscriptions for the logged in account.",
  "az account management-group create": "Command\n    az account management-group create : Create a new management group.\n\nArguments\n    --name -n [Required] : Name of the management group.\n    --display-name -d    : Sets the display name of the management group.\n    --parent -p          : Sets the parent of the management group. Default: the tenant root group.",
  "az account management-group subscription add": "Command\n    az account management-group subscription add : Add a subscription to a management group.\n\nArguments\n    --name -n [Required]         : Name of the management group.\n    --subscription [Required]    : Subscription Id or Name.",
  "az account set": "Command\n    az account set : Set a subscription to be the current active subscription.\n\nArguments\n    --subscription -s [Required] : Name or ID of subscription.",
  "az group list": "Command\n    az group list : List resource groups.\n\nArguments\n    --query : JMESPath query string.\n    --output -o : Output format.  Allowed values: json, table, tsv, yaml, none.",
  "az resource list": "Command\n    az resource list : List resources.\n\nArguments\n    --location -l       : Resource location.\n    --resource-group -g : Name of resource group.\n    --query             : JMESPath query string.\n    --output -o         : Output format.  Allowed values: json, table, tsv, yaml, none.",
  "az tag update": "Command\n    az tag update : Selectively update the set of tags on a resource or subscription.\n\nArguments\n    --resource-id [Required] : The resource identifier for the tagged entity.\n    --operation              : The update operation: Merge, Replace or Delete.  Allowed values: Delete, Merge, Replace.  Default: Merge.\n    --tags                   : Space-separated tags: key[=value] [key[=value] ...].",
  "az lock create": "Command\n    az lock create : Create a lock.\n\nArguments\n    --lock-type -t [Required]  : The type of lock restriction.  Allowed values: CanNotDelete, ReadOnly.\n    --name -n [Required]       : Name of the lock.\n    --resource-group -g        : Name of resource group.\n    --notes                    : Notes about this lock.",
  "az lock list": "Command\n    az lock list : List lock information.\n\nArguments\n    --resource-group -g : Name of resource group.",
  "az lock delete": "Command\n    az lock delete : Delete a lock.\n\nArguments\n    --name -n           : Name of the lock.\n    --resource-group -g : Name of resource group.",
  "az group delete": "Command\n    az group delete : Delete a resource group.\n\nArguments\n    --name -n [Required] : Name of the resource group.\n    --yes -y             : Do not prompt for confirmation.",
  "az group show": "Command\n    az group show : Get a resource group.\n\nArguments\n    --name -n [Required] : Name of the resource group.",
  "az vm list": "Command\n    az vm list : List details of Virtual Machines.\n\nArguments\n    --resource-group -g : Name of resource group.",
};

const RESOURCE_COLUMNS: [string, string][] = [["name", "Name"], ["resourceGroup", "ResourceGroup"], ["location", "Location"], ["type", "Type"]];
const GROUP_COLUMNS: [string, string][] = [["name", "Name"], ["location", "Location"], ["status", "Status"]];
const VM_COLUMNS: [string, string][] = [["name", "Name"], ["resourceGroup", "ResourceGroup"], ["location", "Location"], ["zones", "Zones"]];
const ACCOUNT_LIST_COLUMNS: [string, string][] = [["name", "Name"], ["cloudName", "CloudName"], ["id", "SubscriptionId"], ["tenantId", "TenantId"], ["state", "State"], ["isDefault", "IsDefault"]];

function fail(state: CloudState, message: string): CommandResult {
  return { state, output: message, ok: false };
}

export function subscriptionJson(state: CloudState, subscriptionId: string): Json {
  const sub = state.subscriptions.find((item) => item.id === subscriptionId);
  if (!sub) return null;
  return {
    cloudName: "AzureCloud",
    homeTenantId: sub.tenantId,
    id: sub.id,
    isDefault: state.cli.subscriptionId === sub.id,
    managedByTenants: [],
    name: sub.name,
    state: sub.state,
    tenantId: sub.tenantId,
    user: { name: USER_NAME, type: "user" },
  };
}

export function resourceId(resource: CloudResource) {
  const [provider, ...kinds] = resource.type.split("/");
  const names = resource.name.split("/");
  const tail = kinds.map((kind, index) => `${kind}/${names[index] ?? names[names.length - 1]}`).join("/");
  return `/subscriptions/${resource.subscriptionId}/resourceGroups/${resource.resourceGroup}/providers/${provider}/${tail}`;
}

const MG_COLUMNS: [string, string][] = [["name", "Name"], ["displayName", "DisplayName"], ["id", "Id"]];

function managementGroupJson(state: CloudState, name: string): Json {
  const group = state.managementGroups.find((item) => item.name === name);
  if (!group) return null;
  const parent = state.managementGroups.find((item) => item.name === group.parent);
  const children: Json[] = [
    ...state.managementGroups.filter((item) => item.parent === group.name).map((item): Json => ({ id: `/providers/Microsoft.Management/managementGroups/${item.name}`, name: item.name, displayName: item.displayName, type: "Microsoft.Management/managementGroups" })),
    ...group.subscriptions.map((id): Json => ({ id: `/subscriptions/${id}`, name: id, displayName: state.subscriptions.find((sub) => sub.id === id)?.name ?? id, type: "/subscriptions" })),
  ];
  return {
    id: `/providers/Microsoft.Management/managementGroups/${group.name}`,
    name: group.name,
    displayName: group.displayName,
    tenantId: state.subscriptions[0]?.tenantId ?? null,
    type: "Microsoft.Management/managementGroups",
    details: parent ? { parent: { id: `/providers/Microsoft.Management/managementGroups/${parent.name}`, name: parent.name, displayName: parent.displayName } } : { parent: null },
    children,
  };
}

const LOCK_COLUMNS: [string, string][] = [["level", "Level"], ["name", "Name"], ["notes", "Notes"], ["resourceGroup", "ResourceGroup"]];

function lockJson(lock: CloudLock): Json {
  return {
    id: `/subscriptions/${lock.subscriptionId}/resourceGroups/${lock.resourceGroup}/providers/Microsoft.Authorization/locks/${lock.name}`,
    level: lock.level,
    name: lock.name,
    notes: lock.notes || null,
    owners: null,
    resourceGroup: lock.resourceGroup,
    type: "Microsoft.Authorization/locks",
  };
}

export type Taggable = { kind: "resource"; index: number; scope: string } | { kind: "group"; index: number; scope: string };

/** Find the resource or resource group an ID points to (IDs are not case sensitive). */
export function findTaggable(state: CloudState, id: string): Taggable | null {
  const key = id.trim().replace(/\/$/, "").toLowerCase();
  const resourceIndex = state.resources.findIndex((item) => resourceId(item).toLowerCase() === key);
  if (resourceIndex >= 0) return { kind: "resource", index: resourceIndex, scope: resourceId(state.resources[resourceIndex]) };
  const groupIndex = state.resourceGroups.findIndex((item) => `/subscriptions/${item.subscriptionId}/resourceGroups/${item.name}`.toLowerCase() === key);
  if (groupIndex >= 0) {
    const item = state.resourceGroups[groupIndex];
    return { kind: "group", index: groupIndex, scope: `/subscriptions/${item.subscriptionId}/resourceGroups/${item.name}` };
  }
  return null;
}

export function tagsOf(state: CloudState, target: Taggable) {
  return target.kind === "resource" ? state.resources[target.index].tags : state.resourceGroups[target.index].tags;
}

/** `key=value` words; a bare `key` means an empty value, as in the real CLI. */
export function parseTagWords(words: string[]): [string, string][] {
  return words.map((word) => {
    const at = word.indexOf("=");
    return at < 0 ? [word, ""] : [word.slice(0, at), word.slice(at + 1)];
  });
}

/** Merge, replace or delete tags. Azure tag names are not case sensitive; values are. */
export function applyTagOperation(state: CloudState, target: Taggable, operation: string, wanted: [string, string][]): CloudState {
  const current = tagsOf(state, target) ?? {};
  let result: Record<string, string> = {};
  if (operation === "replace") {
    for (const [key, value] of wanted) result[key] = value;
  } else if (operation === "delete") {
    const names = new Set(wanted.map(([key]) => key.toLowerCase()));
    result = Object.fromEntries(Object.entries(current).filter(([key]) => !names.has(key.toLowerCase())));
  } else {
    result = { ...current };
    for (const [key, value] of wanted) {
      for (const existing of Object.keys(result)) if (existing.toLowerCase() === key.toLowerCase()) delete result[existing];
      result[key] = value;
    }
  }
  const tags = Object.keys(result).length ? result : null;
  if (target.kind === "resource") return { ...state, resources: state.resources.map((item, index) => (index === target.index ? { ...item, tags } : item)) };
  return { ...state, resourceGroups: state.resourceGroups.map((item, index) => (index === target.index ? { ...item, tags } : item)) };
}

type Parsed = { positional: string[]; options: Map<string, string>; flags: Set<string>; unknown: string[]; tags: string[] | null; multi: Map<string, string[]> };

const VALUE_OPTIONS: Record<string, string> = {
  "-o": "output", "--output": "output", "--query": "query", "-g": "resource-group", "--resource-group": "resource-group", "--subscription": "subscription", "-s": "subscription", "-l": "location", "--location": "location", "--name": "name", "-n": "name", "--resource-id": "resource-id", "--operation": "operation", "--lock-type": "lock-type", "-t": "lock-type", "--notes": "notes", "--display-name": "display-name", "-d": "display-name", "--parent": "parent", "-p": "parent",
  "--vnet-name": "vnet-name", "--subnet": "subnet", "--subnet-name": "subnet-name", "--remote-vnet": "remote-vnet", "--nsg-name": "nsg-name", "--priority": "priority", "--direction": "direction", "--access": "access", "--protocol": "protocol", "--network-security-group": "network-security-group",
  "--size": "size", "--image": "image", "--admin-username": "admin-username", "--admin-password": "admin-password", "--sku": "sku", "--access-tier": "access-tier", "--account-name": "account-name", "--public-access": "public-access",
  "--assignee": "assignee", "--role": "role", "--scope": "scope", "--policy": "policy", "--params": "params", "--scopes": "scopes", "--condition": "condition", "--severity": "severity", "--resource": "resource", "--metric": "metric", "--vnet-resource-group": "vnet-resource-group", "--effect": "effect", "--zone": "zone", "-z": "zone",
};
/** Options that take any number of `key[=value]` words. */
const TAG_OPTIONS = new Set(["--tags", "--address-prefixes", "--subnet-prefixes", "--source-address-prefixes", "--destination-address-prefixes", "--destination-port-ranges"]);
const FLAG_OPTIONS = new Set(["--generate-ssh-keys", "--all", "--include-inherited", "--yes", "-y", "--use-device-code", "--help", "-h", "--show-details", "-d", "--only-show-errors", "--debug", "--verbose"]);

function parseArgs(words: string[]): Parsed {
  const parsed: Parsed = { positional: [], options: new Map(), flags: new Set(), unknown: [], tags: null, multi: new Map() };
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    const equals = word.startsWith("--") ? word.indexOf("=") : -1;
    const name = equals > 0 ? word.slice(0, equals) : word;
    if (TAG_OPTIONS.has(name)) {
      const values: string[] = [];
      if (equals > 0) values.push(word.slice(equals + 1));
      while (index + 1 < words.length && !words[index + 1].startsWith("-")) {
        values.push(words[index + 1]);
        index += 1;
      }
      const multiKey = name.slice(2);
      parsed.multi.set(multiKey, [...(parsed.multi.get(multiKey) ?? []), ...values]);
      if (multiKey === "tags") parsed.tags = [...(parsed.tags ?? []), ...values];
    } else if (name in VALUE_OPTIONS) {
      const value = equals > 0 ? word.slice(equals + 1) : words[index + 1];
      if (value === undefined || (equals < 0 && value.startsWith("-") && value.length > 1 && !/^-\d/.test(value))) {
        parsed.unknown.push(`${name}: expected one argument`);
        continue;
      }
      parsed.options.set(VALUE_OPTIONS[name], value);
      if (equals < 0) index += 1;
    } else if (FLAG_OPTIONS.has(word)) parsed.flags.add(word);
    else if (word.startsWith("-")) parsed.unknown.push(word);
    else if (parsed.positional.length < 3 || parsed.options.size === 0) parsed.positional.push(word);
    else parsed.unknown.push(word);
  }
  return parsed;
}

export function findSubscription(state: CloudState, nameOrId: string) {
  const key = nameOrId.toLowerCase();
  return state.subscriptions.find((sub) => sub.id.toLowerCase() === key || sub.name.toLowerCase() === key) ?? null;
}

function exportRecord(command: string, format: OutputFormat, projection: string | undefined, rows: Json[], subscriptionId: string, filtered: boolean, defaultColumns: string[]): ExportRecord | null {
  if (format !== "table" && format !== "tsv") return null;
  let columns = defaultColumns;
  if (projection !== undefined) {
    const named = /\{(.*)\}/.exec(projection);
    const listed = /\.\[(.*)\]\s*$/.exec(projection);
    const bare = /\]\.\s*([A-Za-z_][A-Za-z0-9_]*)\s*$/.exec(projection);
    if (named) columns = named[1].split(",").map((pair) => canonicalColumn((pair.split(":")[1] ?? pair).trim()));
    else if (listed) columns = listed[1].split(",").map((name) => canonicalColumn(name.trim()));
    else if (bare) columns = [canonicalColumn(bare[1])];
    else columns = defaultColumns;
  }
  return { via: "az", command: normalizeCommand(command), format, columns, subscriptionId, rows: rows.length, filtered };
}

/** Run one `az` command line against the state. `redirect` is a file name when the line ends with `> file`. */
export function runAz(state: CloudState, line: string, redirect: string | null = null): CommandResult {
  const tokens = tokenize(line);
  if (tokens.error) return fail(state, tokens.error);
  const words = tokens.words.slice(1);
  const parsed = parseArgs(words);
  const verbs = parsed.positional;
  const helpKey = ["az", ...verbs].join(" ");
  if (parsed.flags.has("--help") || parsed.flags.has("-h")) return { state, output: HELP[helpKey] ?? HELP["az"], ok: true };
  if (verbs.length === 0) return { state, output: HELP.az, ok: true };

  const wantsOutput = parsed.options.get("output");
  const format = wantsOutput === undefined ? "json" : parseFormat(wantsOutput);
  if (format === null) {
    return fail(state, `az: error: argument --output/-o: invalid choice: '${wantsOutput}'. (choose from 'json', 'jsonc', 'yaml', 'yamlc', 'table', 'tsv', 'none')`);
  }
  const query = parsed.options.get("query");

  const finish = (data: Json, columns: [string, string][] | null, next: CloudState = state, record?: (rows: Json[]) => ExportRecord | null): CommandResult => {
    let result = data;
    if (query !== undefined) {
      try {
        result = runQuery(query, data);
      } catch (error) {
        if (error instanceof QueryError) return fail(state, error.message);
        throw error;
      }
    }
    const text = formatResult(result, format, columns);
    const rows = Array.isArray(result) ? result : result === null ? [] : [result];
    const exported = record ? record(rows) : null;
    if (redirect) {
      const written = { ...next, files: { ...next.files, [redirect]: text + (text ? "\n" : "") } };
      const tracked = exported ? { ...written, exports: [...written.exports, exported] } : written;
      return { state: tracked, output: "", ok: true };
    }
    const tracked = exported ? { ...next, exports: [...next.exports, exported] } : next;
    return { state: tracked, output: text, ok: true };
  };

  const [group, action, extra] = verbs;
  const signedInCheck = (): CommandResult | null => (state.cli.signedIn ? null : fail(state, "ERROR: Please run 'az login' to setup account."));

  if (group === "login") {
    if (parsed.unknown.length || verbs.length > 1) return fail(state, `az: error: unrecognized arguments: ${[...verbs.slice(1), ...parsed.unknown].join(" ")}`);
    const next = { ...state, cli: { signedIn: true, subscriptionId: state.cli.subscriptionId } };
    const intro = parsed.flags.has("--use-device-code")
      ? "To sign in, use a web browser to open the page https://microsoft.com/devicelogin and enter the code D7K2QX4PM to authenticate."
      : "A web browser has been opened at https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize. Please continue the login in the web browser. If no web browser is available or if the web browser fails to open, use device code flow with `az login --use-device-code`.";
    const subscriptions = next.subscriptions.map((sub) => subscriptionJson(next, sub.id));
    return { state: next, output: `${intro}\n${formatResult(subscriptions, format === "table" ? "table" : "json", ACCOUNT_LIST_COLUMNS)}`, ok: true };
  }
  if (group === "logout") {
    return { state: { ...state, cli: { ...state.cli, signedIn: false } }, output: "", ok: true };
  }
  if (group === "account") {
    const needLogin = signedInCheck();
    if (needLogin) return needLogin;
    if (action === "management-group") {
      const [, , verb, nested] = verbs;
      const mgName = parsed.options.get("name");
      const known = (name: string) => state.managementGroups.find((item) => item.name.toLowerCase() === name.toLowerCase());
      const notFound = (name: string) => fail(state, `ERROR: (ManagementGroupNotFound) The management group '${name}' could not be found.`);
      if (verb === "list") return finish(state.managementGroups.map((item) => managementGroupJson(state, item.name)), MG_COLUMNS);
      if (verb === "show") {
        if (!mgName) return fail(state, "az account management-group show: error: the following arguments are required: --name/-n");
        const found = known(mgName);
        return found ? finish(managementGroupJson(state, found.name), null) : notFound(mgName);
      }
      if (verb === "create") {
        const result = runOp(state, "mg.create", { name: mgName ?? "", "display-name": parsed.options.get("display-name") ?? "", parent: parsed.options.get("parent") ?? "", subscription: state.cli.subscriptionId });
        if (!result.ok) return fail(state, `ERROR: ${result.error}`);
        const made = (result.data.group as { name: string }).name;
        return finish(managementGroupJson(result.state, made), null, result.state);
      }
      if (verb === "delete") {
        if (!mgName) return fail(state, "az account management-group delete: error: the following arguments are required: --name/-n");
        const found = known(mgName);
        if (!found) return notFound(mgName);
        if (found.parent === null) return fail(state, "ERROR: (BadRequest) The tenant root management group cannot be deleted.");
        if (found.subscriptions.length || state.managementGroups.some((item) => item.parent === found.name)) return fail(state, `ERROR: (BadRequest) The management group '${found.name}' is not empty. Move its subscriptions and child groups out first.`);
        return { state: { ...state, managementGroups: state.managementGroups.filter((item) => item !== found) }, output: "", ok: true };
      }
      if (verb === "subscription" && (nested === "add" || nested === "remove")) {
        if (!mgName) return fail(state, `az account management-group subscription ${nested}: error: the following arguments are required: --name/-n`);
        const wanted = parsed.options.get("subscription");
        if (!wanted) return fail(state, `az account management-group subscription ${nested}: error: the following arguments are required: --subscription`);
        if (nested === "add") {
          const result = runOp(state, "mg.add-subscription", { name: mgName, target: wanted, subscription: state.cli.subscriptionId });
          return result.ok ? { state: result.state, output: "", ok: true } : fail(state, `ERROR: ${result.error}`);
        }
        const group = known(mgName);
        if (!group) return notFound(mgName);
        const sub = findSubscription(state, wanted);
        if (!sub || !group.subscriptions.includes(sub.id)) return fail(state, `ERROR: (SubscriptionNotFound) The subscription '${wanted}' is not in the management group '${group.name}'.`);
        const root = state.managementGroups.find((item) => item.parent === null);
        const managementGroups = state.managementGroups.map((item) => (item === group ? { ...item, subscriptions: item.subscriptions.filter((id) => id !== sub.id) } : item === root ? { ...item, subscriptions: [...item.subscriptions, sub.id] } : item));
        return { state: { ...state, managementGroups }, output: "", ok: true };
      }
      return fail(state, "az account management-group: usage: create|list|show|delete, or subscription add|remove. Try: az account management-group create --name mg-prod --display-name \"Production\"");
    }
    if (action === "show") {
      const sub = parsed.options.get("subscription") ? findSubscription(state, parsed.options.get("subscription")!) : state.subscriptions.find((item) => item.id === state.cli.subscriptionId);
      if (!sub) return fail(state, `ERROR: The subscription of '${parsed.options.get("subscription")}' doesn't exist in cloud 'AzureCloud'.`);
      return finish(subscriptionJson(state, sub.id), [["environmentName", "EnvironmentName"], ["homeTenantId", "HomeTenantId"], ["isDefault", "IsDefault"], ["name", "Name"], ["state", "State"], ["tenantId", "TenantId"]]);
    }
    if (action === "list") return finish(state.subscriptions.map((sub) => subscriptionJson(state, sub.id)), ACCOUNT_LIST_COLUMNS);
    if (action === "set") {
      const wanted = parsed.options.get("subscription");
      if (!wanted) return fail(state, "az account set: error: the following arguments are required: --subscription/-s/--name/-n");
      const sub = findSubscription(state, wanted);
      if (!sub) return fail(state, `ERROR: The subscription of '${wanted}' doesn't exist in cloud 'AzureCloud'.`);
      return { state: { ...state, cli: { ...state.cli, subscriptionId: sub.id } }, output: "", ok: true };
    }
  }
  if (group === "group" && action === "list") {
    const needLogin = signedInCheck();
    if (needLogin) return needLogin;
    if (extra || parsed.unknown.length) return fail(state, `az: error: unrecognized arguments: ${[...verbs.slice(2), ...parsed.unknown].join(" ")}`);
    const groups = state.resourceGroups
      .filter((item) => item.subscriptionId === state.cli.subscriptionId)
      .map((item): Json => ({
        id: `/subscriptions/${item.subscriptionId}/resourceGroups/${item.name}`,
        location: item.location,
        managedBy: null,
        name: item.name,
        properties: { provisioningState: "Succeeded" },
        status: "Succeeded",
        tags: item.tags,
        type: "Microsoft.Resources/resourceGroups",
      }));
    return finish(groups, GROUP_COLUMNS);
  }
  if (group === "group" && (action === "show" || action === "delete")) {
    const needLogin = signedInCheck();
    if (needLogin) return needLogin;
    const name = parsed.options.get("name");
    if (!name) return fail(state, `az group ${action}: error: the following arguments are required: --name/-n/--resource-group/-g`);
    if (parsed.unknown.length || extra) return fail(state, `az: error: unrecognized arguments: ${[...verbs.slice(2), ...parsed.unknown].join(" ")}`);
    const target = state.resourceGroups.find((item) => item.subscriptionId === state.cli.subscriptionId && item.name.toLowerCase() === name.toLowerCase());
    if (!target) return fail(state, `ERROR: (ResourceGroupNotFound) Resource group '${name}' could not be found.\nCode: ResourceGroupNotFound\nMessage: Resource group '${name}' could not be found.`);
    const scope = `/subscriptions/${target.subscriptionId}/resourceGroups/${target.name}`;
    if (action === "show") {
      return finish({ id: scope, location: target.location, managedBy: null, name: target.name, properties: { provisioningState: "Succeeded" }, tags: target.tags, type: "Microsoft.Resources/resourceGroups" }, null);
    }
    if (!parsed.flags.has("--yes") && !parsed.flags.has("-y")) {
      return fail(state, "Are you sure you want to perform this operation? (y/n): The sim cannot answer prompts, so add --yes (or -y) to confirm.");
    }
    if (state.locks.some((lock) => lock.subscriptionId === target.subscriptionId && lock.resourceGroup === target.name)) {
      return fail(state, `ERROR: (ScopeLocked) The scope '${scope}' cannot perform delete operation because following scope(s) are locked: '${scope}'. Please remove the lock and try again.\nCode: ScopeLocked\nMessage: The scope '${scope}' cannot perform delete operation because following scope(s) are locked: '${scope}'. Please remove the lock and try again.`);
    }
    const remaining = {
      ...state,
      resourceGroups: state.resourceGroups.filter((item) => item !== target),
      resources: state.resources.filter((item) => !(item.subscriptionId === target.subscriptionId && item.resourceGroup === target.name)),
    };
    return { state: remaining, output: "", ok: true };
  }
  if (group === "tag" && action === "update") {
    const needLogin = signedInCheck();
    if (needLogin) return needLogin;
    if (extra || parsed.unknown.length) return fail(state, `az: error: unrecognized arguments: ${[...verbs.slice(3), ...parsed.unknown].join(" ")}`);
    const id = parsed.options.get("resource-id");
    if (!id) return fail(state, "az tag update: error: the following arguments are required: --resource-id");
    const operation = (parsed.options.get("operation") ?? "Merge").toLowerCase();
    if (!["merge", "replace", "delete"].includes(operation)) {
      return fail(state, `az: error: argument --operation: invalid choice: '${parsed.options.get("operation")}'. (choose from 'Delete', 'Merge', 'Replace')`);
    }
    if (!parsed.tags || !parsed.tags.length) return fail(state, "ERROR: Please specify --tags.");
    const found = findTaggable(state, id);
    if (!found) return fail(state, `ERROR: (ResourceNotFound) The Resource '${id}' was not found.\nCode: ResourceNotFound\nMessage: The Resource '${id}' was not found.`);
    const wanted = parseTagWords(parsed.tags);
    const next = applyTagOperation(state, found, operation, wanted);
    const tagsNow = tagsOf(next, found) ?? {};
    const data: Json = { id: `${found.scope}/providers/Microsoft.Resources/tags/default`, name: "default", properties: { tags: tagsNow }, type: "Microsoft.Resources/tags" };
    return finish(data, null, next);
  }
  if (group === "lock" && (action === "create" || action === "list" || action === "delete")) {
    const needLogin = signedInCheck();
    if (needLogin) return needLogin;
    if (extra || parsed.unknown.length) return fail(state, `az: error: unrecognized arguments: ${[...verbs.slice(3), ...parsed.unknown].join(" ")}`);
    const groupName = parsed.options.get("resource-group");
    const target = groupName ? state.resourceGroups.find((item) => item.subscriptionId === state.cli.subscriptionId && item.name.toLowerCase() === groupName.toLowerCase()) : undefined;
    if (groupName && !target) return fail(state, `ERROR: (ResourceGroupNotFound) Resource group '${groupName}' could not be found.\nCode: ResourceGroupNotFound\nMessage: Resource group '${groupName}' could not be found.`);
    if (action === "list") {
      const items = state.locks.filter((lock) => lock.subscriptionId === state.cli.subscriptionId && (!target || lock.resourceGroup === target.name));
      return finish(items.map(lockJson), LOCK_COLUMNS);
    }
    const name = parsed.options.get("name");
    if (!name) return fail(state, `az lock ${action}: error: the following arguments are required: --name/-n`);
    if (!target) return fail(state, "ERROR: The sim supports locks on resource groups only. Add --resource-group <name>.");
    if (action === "create") {
      const type = parsed.options.get("lock-type");
      if (!type) return fail(state, "az lock create: error: the following arguments are required: --lock-type/-t");
      const level = type.toLowerCase() === "cannotdelete" ? "CanNotDelete" : type.toLowerCase() === "readonly" ? "ReadOnly" : null;
      if (!level) return fail(state, `az: error: argument --lock-type/-t: invalid choice: '${type}'. (choose from 'CanNotDelete', 'ReadOnly')`);
      if (!/^[A-Za-z0-9._()-]{1,260}$/.test(name) || name.endsWith(".")) return fail(state, `ERROR: (InvalidResourceName) The lock name '${name}' is not valid.`);
      const lock: CloudLock = { name, level, resourceGroup: target.name, subscriptionId: target.subscriptionId, notes: parsed.options.get("notes") ?? "" };
      const others = state.locks.filter((item) => !(item.subscriptionId === lock.subscriptionId && item.resourceGroup === lock.resourceGroup && item.name.toLowerCase() === name.toLowerCase()));
      return finish(lockJson(lock), null, { ...state, locks: [...others, lock] });
    }
    const existing = state.locks.find((item) => item.subscriptionId === state.cli.subscriptionId && item.resourceGroup === target.name && item.name.toLowerCase() === name.toLowerCase());
    if (!existing) return fail(state, `ERROR: (LockNotFound) The lock '${name}' could not be found.\nCode: LockNotFound\nMessage: The lock '${name}' could not be found.`);
    return { state: { ...state, locks: state.locks.filter((item) => item !== existing) }, output: "", ok: true };
  }
  if ((group === "resource" || group === "vm") && action === "list") {
    const needLogin = signedInCheck();
    if (needLogin) return needLogin;
    if (extra || parsed.unknown.length) return fail(state, `az: error: unrecognized arguments: ${[...verbs.slice(2), ...parsed.unknown].join(" ")}`);
    const groupName = parsed.options.get("resource-group");
    if (groupName && !state.resourceGroups.some((item) => item.subscriptionId === state.cli.subscriptionId && item.name.toLowerCase() === groupName.toLowerCase())) {
      return fail(state, `ERROR: (ResourceGroupNotFound) Resource group '${groupName}' could not be found.\nCode: ResourceGroupNotFound\nMessage: Resource group '${groupName}' could not be found.`);
    }
    const location = parsed.options.get("location");
    let items = state.resources.filter((item) => item.subscriptionId === state.cli.subscriptionId);
    if (groupName) items = items.filter((item) => item.resourceGroup.toLowerCase() === groupName.toLowerCase());
    if (location) items = items.filter((item) => item.location === location.toLowerCase().replace(/\s/g, ""));
    if (group === "vm") items = items.filter((item) => item.type === "Microsoft.Compute/virtualMachines");
    const data: Json = items.map((item): Json => ({ id: resourceId(item), location: item.location, name: item.name, resourceGroup: item.resourceGroup, tags: item.tags, type: item.type, ...(group === "vm" ? { zones: state.vms.find((vm) => vm.name === item.name && vm.resourceGroup === item.resourceGroup && vm.subscriptionId === item.subscriptionId)?.zone ?? null } : {}) }));
    const filtered = Boolean(groupName || location);
    return finish(data, group === "vm" ? VM_COLUMNS : RESOURCE_COLUMNS, state, group === "resource" ? (rows) => exportRecord(line, format, query, rows, state.cli.subscriptionId, filtered, ["name", "resourcegroup", "location", "type"]) : undefined);
  }
  if (parsed.unknown.length) return fail(state, `az: error: unrecognized arguments: ${parsed.unknown.join(" ")}`);
  const service = runAzService({
    state,
    verbs,
    options: parsed.options,
    flags: parsed.flags,
    multi: parsed.multi,
    finish: (data, columns, next) => finish(data, columns, next ?? state),
    fail: (message) => fail(state, message),
  });
  if (service) return service;
  return fail(state, `az: '${verbs.join(" ")}' is not in the sim's command list. Try: az login, az account show|list|set|list-locations, az group list|show|create|delete, az resource list, az network vnet|nsg ..., az vm create|list|show|start|stop|deallocate|resize, az storage account|container ..., az role assignment ..., az policy assignment ..., az monitor metrics ..., az monitor activity-log list, az consumption usage list, az tag update, az lock create|list|delete.`);
}

export function splitRedirect(line: string): { command: string; redirect: string | null } {
  const parts = splitOutsideQuotes(line, ">");
  if (parts.length === 2 && parts[1].trim() && !/\s/.test(parts[1].trim())) return { command: parts[0].trim(), redirect: parts[1].trim() };
  return { command: line, redirect: null };
}
