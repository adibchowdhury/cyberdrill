import { padRight } from "./format";
import { tokenize } from "./parse";
import type { CmCollection, CmState, MachineState } from "./types";

// Microsoft Configuration Manager, driven from the console's PowerShell module on the site server: devices and their
// clients, collections and their membership rules, applications with a deployment type and content, deployments, and
// configuration items and baselines. Collection membership is a snapshot that refreshes only when a collection is
// updated (as in the real product), so a rule you just added does not fill the collection until Invoke-CMCollectionUpdate
// runs. Only machines with state.cm use it.

export type CmResult = { state: MachineState; lines: string[] };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const ALL_SYSTEMS = "All Systems";
export const ALL_CLIENTS = "All Desktop and Server Clients";
export const DP_NAME = "HQ-CM01.corp.contoso.com";
export const CLIENT_VERSION = "5.00.9128.1000";

const CMDLETS = new Set([
  "import-module",
  "get-cmdevice",
  "install-cmclient",
  "get-cmdevicecollection",
  "new-cmdevicecollection",
  "remove-cmdevicecollection",
  "add-cmdevicecollectionquerymembershiprule",
  "add-cmdevicecollectiondirectmembershiprule",
  "invoke-cmcollectionupdate",
  "get-cmapplication",
  "new-cmapplication",
  "add-cmmsideploymenttype",
  "start-cmcontentdistribution",
  "new-cmapplicationdeployment",
  "get-cmapplicationdeployment",
  "remove-cmapplicationdeployment",
  "new-cmconfigurationitem",
  "add-cmcompliancesettingscript",
  "get-cmconfigurationitem",
  "new-cmbaseline",
  "set-cmbaseline",
  "get-cmbaseline",
  "start-cmbaselinedeployment",
]);

function firstWord(statement: string) {
  return (tokenize(statement.trim())[0] ?? "").toLowerCase();
}

export function isCmStatement(state: MachineState, statement: string) {
  if (!state.cm) return false;
  const word = firstWord(statement);
  if (CMDLETS.has(word)) return word !== "import-module" || /configurationmanager/i.test(statement);
  return /^(set-location|cd|sl)\s+hq1:\\?$/i.test(statement.trim());
}

function table(rows: Record<string, string>[], columns: string[]) {
  if (rows.length === 0) return [];
  const widths = columns.map((column) => Math.max(column.length, ...rows.map((row) => (row[column] ?? "").length)) + 1);
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join("").trimEnd();
  return ["", line(columns), line(columns.map((column) => "-".repeat(column.length))), ...rows.map((row) => line(columns.map((column) => row[column] ?? ""))), ""];
}

function pick(columns: string[], pipe: string | undefined, all: string[]) {
  if (!pipe) return columns;
  const parts = tokenize(pipe.trim());
  if (!/^(select-object|select|format-table|ft)$/i.test(parts[0] ?? "")) return columns;
  const wanted = parts.slice(1).filter((part) => part !== "," && !part.startsWith("-")).join(",").split(",").map((item) => item.trim()).filter(Boolean);
  if (wanted.length === 0 || wanted.includes("*")) return all;
  return wanted.map((name) => all.find((column) => eq(column, name)) ?? name);
}

function option(text: string, name: string) {
  const match = text.match(new RegExp(`(?:^|\\s)-${name}[:\\s]+("[^"]*"|'[^']*'|[^\\s]+)`, "i"));
  return match ? match[1].replace(/^["']|["']$/g, "") : undefined;
}

function flagOn(text: string, name: string) {
  const match = text.match(new RegExp(`(?:^|\\s)-${name}(?::|\\s+)?(\\$true|\\$false|true|false)?(?=\\s|$)`, "i"));
  if (!match) return false;
  return !/false/i.test(match[1] ?? "");
}

// Split on pipes that are outside quotes.
function splitPipe(text: string) {
  const parts: string[] = [];
  let quote = "";
  let current = "";
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = "";
      current += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      current += char;
    } else if (char === "|") {
      parts.push(current.trim());
      current = "";
    } else current += char;
  }
  parts.push(current.trim());
  return parts;
}

const WORKSTATION = /workstation/i;
export const isWorkstationOs = (os: string) => WORKSTATION.test(os);

// The devices a collection can hold, before its own rules: the limiting collection's members.
function baseMembers(cm: CmState, collection: CmCollection, depth = 0): string[] {
  if (eq(collection.limiting, ALL_SYSTEMS)) return cm.devices.map((device) => device.name);
  if (eq(collection.limiting, ALL_CLIENTS)) return cm.devices.filter((device) => device.client).map((device) => device.name);
  const parent = cm.collections.find((item) => eq(item.name, collection.limiting));
  return parent && depth < 8 ? parent.members.slice() : [];
}

function queryMatches(cm: CmState, expression: string): string[] | null {
  if (!/select\s+.+\s+from\s+sms_r_system/i.test(expression)) return null;
  const clause = expression.match(/where\s+(.+)$/i)?.[1] ?? "";
  const like = clause.match(/OperatingSystemNameandVersion\s+(not\s+)?like\s+'([^']*)'/i);
  const equal = clause.match(/OperatingSystemNameandVersion\s*=\s*'([^']*)'/i);
  if (!like && !equal) return clause ? null : cm.devices.map((device) => device.name);
  return cm.devices
    .filter((device) => {
      const os = device.os.toLowerCase();
      if (like) {
        const wanted = like[2].toLowerCase().replace(/%/g, "");
        return like[1] ? !os.includes(wanted) : os.includes(wanted);
      }
      return os === equal![1].toLowerCase();
    })
    .map((device) => device.name);
}

export function computeMembers(cm: CmState, collection: CmCollection): string[] {
  const base = baseMembers(cm, collection);
  const found = new Set<string>();
  for (const rule of collection.rules) {
    if (rule.kind === "query") for (const name of queryMatches(cm, rule.value) ?? []) found.add(name);
    if (rule.kind === "direct") found.add(rule.value);
    if (rule.kind === "include") for (const name of cm.collections.find((item) => eq(item.name, rule.value))?.members ?? []) found.add(name);
  }
  for (const rule of collection.rules) {
    if (rule.kind === "exclude") for (const name of cm.collections.find((item) => eq(item.name, rule.value))?.members ?? []) found.delete(name);
  }
  return base.filter((name) => found.has(name));
}

export function membersOf(cm: CmState, name: string): string[] {
  if (eq(name, ALL_SYSTEMS)) return cm.devices.map((device) => device.name);
  if (eq(name, ALL_CLIENTS)) return cm.devices.filter((device) => device.client).map((device) => device.name);
  return cm.collections.find((item) => eq(item.name, name))?.members ?? [];
}

export function collectionExists(cm: CmState, name: string) {
  return eq(name, ALL_SYSTEMS) || eq(name, ALL_CLIENTS) || cm.collections.some((item) => eq(item.name, name));
}

export function hitsServer(cm: CmState, collection: string) {
  const servers = new Set(cm.devices.filter((device) => !isWorkstationOs(device.os)).map((device) => device.name));
  return membersOf(cm, collection).some((name) => servers.has(name));
}

function nextId(cm: CmState) {
  cm.nextCollection += 1;
  return `HQ1${String(cm.nextCollection).padStart(5, "0")}`;
}

export function cmStatement(state: MachineState, statement: string): CmResult | null {
  if (!isCmStatement(state, statement)) return null;
  const text = statement.trim();
  if (/^(set-location|cd|sl)\s+hq1:\\?$/i.test(text) || firstWord(text) === "import-module") return { state, lines: [] };
  const [headText, ...stages] = splitPipe(text);
  const pipe = stages[0];
  const word = firstWord(headText);
  const rest = headText.replace(/^\S+\s*/, "");
  const cm = state.cm!;
  const next = structuredClone(state);
  const nc = next.cm!;
  const fail = (message: string): CmResult => ({ state, lines: [message] });
  const ok = (lines: string[] = []): CmResult => ({ state: next, lines });
  const positional = () => tokenize(rest).find((token) => !token.startsWith("-"));
  const nameArg = (...keys: string[]) => {
    for (const key of keys) {
      const value = option(rest, key);
      if (value) return value;
    }
    return undefined;
  };
  const missing = (label: string, parameter: string) => fail(`${label} : Cannot process command because of one or more missing mandatory parameters: ${parameter}.`);
  const collectionOf = (name: string) => nc.collections.find((item) => eq(item.name, name));

  switch (word) {
    case "get-cmdevice": {
      const name = nameArg("name");
      const all = ["Name", "ResourceId", "ClientVersion", "IsClient", "DeviceOS", "LastActiveTime"];
      const devices = cm.devices.filter((device) => !name || eq(device.name, name.replace(/\*/g, "")) || (name.includes("*") && device.name.toLowerCase().includes(name.replace(/\*/g, "").toLowerCase())));
      const rows = devices.map((device) => ({
        Name: device.name,
        ResourceId: String(device.resourceId),
        ClientVersion: device.client ? CLIENT_VERSION : "",
        IsClient: device.client ? "True" : "False",
        DeviceOS: device.os,
        LastActiveTime: device.client ? device.lastActive : "",
      }));
      return { state, lines: table(rows, pick(["Name", "ResourceId", "ClientVersion", "IsClient"], pipe, all)) };
    }
    case "install-cmclient": {
      const name = nameArg("devicename") ?? positional();
      if (!name) return missing("Install-CMClient", "DeviceName");
      const device = nc.devices.find((item) => eq(item.name, name));
      if (!device) return fail(`Install-CMClient : The device '${name}' was not found in the site database. Run discovery first.`);
      const code = nameArg("sitecode");
      if (code && !eq(code, nc.siteCode)) return fail(`Install-CMClient : The site code '${code}' is not this site. The site code is ${nc.siteCode}.`);
      device.client = true;
      device.lastActive = "12/22/2026 1:15:00 AM";
      return ok();
    }

    case "get-cmdevicecollection": {
      const name = nameArg("name") ?? positional();
      const builtins = [
        { name: ALL_SYSTEMS, id: "SMS00001", limiting: "", members: membersOf(cm, ALL_SYSTEMS).length },
        { name: ALL_CLIENTS, id: "SMS000US", limiting: ALL_SYSTEMS, members: membersOf(cm, ALL_CLIENTS).length },
      ];
      const rows = [
        ...builtins.map((item) => ({ Name: item.name, CollectionID: item.id, LimitToCollectionName: item.limiting, MemberCount: String(item.members), RefreshType: "Periodic" })),
        ...cm.collections.map((item) => ({ Name: item.name, CollectionID: item.id, LimitToCollectionName: item.limiting, MemberCount: String(item.members.length), RefreshType: item.refresh })),
      ].filter((row) => !name || eq(row.Name, name));
      const all = ["Name", "CollectionID", "LimitToCollectionName", "MemberCount", "RefreshType"];
      return { state, lines: table(rows, pick(["Name", "CollectionID", "LimitToCollectionName", "MemberCount"], pipe, all)) };
    }
    case "new-cmdevicecollection": {
      const name = nameArg("name");
      if (!name) return missing("New-CMDeviceCollection", "Name");
      const limiting = nameArg("limitingcollectionname");
      if (!limiting) return missing("New-CMDeviceCollection", "LimitingCollectionName");
      if (!collectionExists(cm, limiting)) return fail(`New-CMDeviceCollection : The limiting collection '${limiting}' does not exist.`);
      if (collectionExists(cm, name)) return fail(`New-CMDeviceCollection : A collection named '${name}' already exists.`);
      const refresh = nameArg("refreshtype") ?? "Manual";
      if (!/^(manual|periodic|continuous|both|none)$/i.test(refresh)) return fail(`New-CMDeviceCollection : Cannot bind parameter 'RefreshType'. Cannot convert value "${refresh}" to type "RefreshType". Use Manual, Periodic, Continuous or Both.`);
      const canonical = refresh[0].toUpperCase() + refresh.slice(1).toLowerCase();
      nc.collections.push({ name, id: nextId(nc), limiting: ALL_SYSTEMS === limiting || eq(limiting, ALL_SYSTEMS) ? ALL_SYSTEMS : eq(limiting, ALL_CLIENTS) ? ALL_CLIENTS : cm.collections.find((item) => eq(item.name, limiting))!.name, refresh: canonical, rules: [], members: [] });
      return ok(table([{ Name: name, CollectionID: nc.collections[nc.collections.length - 1].id, LimitToCollectionName: nc.collections[nc.collections.length - 1].limiting, MemberCount: "0" }], ["Name", "CollectionID", "LimitToCollectionName", "MemberCount"]));
    }
    case "remove-cmdevicecollection": {
      const name = nameArg("name") ?? positional();
      if (!name) return missing("Remove-CMDeviceCollection", "Name");
      const target = collectionOf(name);
      if (!target) return fail(`Remove-CMDeviceCollection : Cannot find a device collection named '${name}'.`);
      if (nc.deployments.some((item) => eq(item.collection, name))) return fail(`Remove-CMDeviceCollection : The collection '${name}' has deployments. Remove them first.`);
      nc.collections = nc.collections.filter((item) => item !== target);
      return ok();
    }
    case "add-cmdevicecollectionquerymembershiprule": {
      const name = nameArg("collectionname");
      if (!name) return missing("Add-CMDeviceCollectionQueryMembershipRule", "CollectionName");
      const target = collectionOf(name);
      if (!target) return fail(`Add-CMDeviceCollectionQueryMembershipRule : Cannot find a device collection named '${name}'. Built-in collections cannot be edited.`);
      const expression = nameArg("queryexpression");
      if (!expression) return missing("Add-CMDeviceCollectionQueryMembershipRule", "QueryExpression");
      if (queryMatches(cm, expression) === null) return fail("Add-CMDeviceCollectionQueryMembershipRule : The query expression is not valid. Use: select SMS_R_System.ResourceId from SMS_R_System where SMS_R_System.OperatingSystemNameandVersion like '%Workstation%'");
      const ruleName = nameArg("rulename");
      if (!ruleName) return missing("Add-CMDeviceCollectionQueryMembershipRule", "RuleName");
      target.rules.push({ kind: "query", name: ruleName, value: expression });
      if (/^(continuous|both)$/i.test(target.refresh)) target.members = computeMembers(nc, target);
      return ok();
    }
    case "add-cmdevicecollectiondirectmembershiprule": {
      const name = nameArg("collectionname");
      if (!name) return missing("Add-CMDeviceCollectionDirectMembershipRule", "CollectionName");
      const target = collectionOf(name);
      if (!target) return fail(`Add-CMDeviceCollectionDirectMembershipRule : Cannot find a device collection named '${name}'. Built-in collections cannot be edited.`);
      const id = nameArg("resourceid");
      if (!id) return missing("Add-CMDeviceCollectionDirectMembershipRule", "ResourceId");
      const device = cm.devices.find((item) => String(item.resourceId) === id);
      if (!device) return fail(`Add-CMDeviceCollectionDirectMembershipRule : No device has the resource ID '${id}'. Run Get-CMDevice to see the IDs.`);
      target.rules.push({ kind: "direct", name: device.name, value: device.name });
      if (/^(continuous|both)$/i.test(target.refresh)) target.members = computeMembers(nc, target);
      return ok();
    }
    case "invoke-cmcollectionupdate": {
      const name = nameArg("name") ?? positional();
      if (!name) return missing("Invoke-CMCollectionUpdate", "Name");
      const target = collectionOf(name);
      if (!target) return fail(`Invoke-CMCollectionUpdate : Cannot find a device collection named '${name}'.`);
      target.members = computeMembers(nc, target);
      return ok();
    }

    case "get-cmapplication": {
      const name = nameArg("name") ?? positional();
      const rows = cm.apps.filter((app) => !name || eq(app.name, name)).map((app) => ({ LocalizedDisplayName: app.name, Manufacturer: app.publisher, SoftwareVersion: app.version, NumberOfDeploymentTypes: String(app.deploymentTypes.length) }));
      return { state, lines: table(rows, ["LocalizedDisplayName", "Manufacturer", "SoftwareVersion", "NumberOfDeploymentTypes"]) };
    }
    case "new-cmapplication": {
      const name = nameArg("name");
      if (!name) return missing("New-CMApplication", "Name");
      if (cm.apps.some((app) => eq(app.name, name))) return fail(`New-CMApplication : An application named '${name}' already exists.`);
      nc.apps.push({ name, publisher: nameArg("publisher") ?? "", version: nameArg("softwareversion") ?? "", deploymentTypes: [], distributedTo: [] });
      return ok(table([{ LocalizedDisplayName: name, Manufacturer: nameArg("publisher") ?? "", SoftwareVersion: nameArg("softwareversion") ?? "" }], ["LocalizedDisplayName", "Manufacturer", "SoftwareVersion"]));
    }
    case "add-cmmsideploymenttype": {
      const appName = nameArg("applicationname");
      if (!appName) return missing("Add-CMMsiDeploymentType", "ApplicationName");
      const app = nc.apps.find((item) => eq(item.name, appName));
      if (!app) return fail(`Add-CMMsiDeploymentType : Cannot find an application named '${appName}'. Create it with New-CMApplication first.`);
      const path = nameArg("contentlocation");
      if (!path) return missing("Add-CMMsiDeploymentType", "ContentLocation");
      if (!/^\\\\[^\\]+\\.+\.msi$/i.test(path)) return fail(`Add-CMMsiDeploymentType : The content location '${path}' must be a UNC path to an .msi file, such as \\\\HQ-CM01\\Source\\VPN\\vpnclient.msi.`);
      app.deploymentTypes.push({ name: path.split("\\").pop()!.replace(/\.msi$/i, ""), content: path, detection: "MSI product code" });
      return ok();
    }
    case "start-cmcontentdistribution": {
      const appName = nameArg("applicationname");
      if (!appName) return missing("Start-CMContentDistribution", "ApplicationName");
      const app = nc.apps.find((item) => eq(item.name, appName));
      if (!app) return fail(`Start-CMContentDistribution : Cannot find an application named '${appName}'.`);
      if (app.deploymentTypes.length === 0) return fail(`Start-CMContentDistribution : The application '${appName}' has no deployment type, so it has no content to distribute. Add one with Add-CMMsiDeploymentType.`);
      const dp = nameArg("distributionpointname");
      if (!dp) return missing("Start-CMContentDistribution", "DistributionPointName");
      if (!eq(dp, DP_NAME) && !eq(dp, "HQ-CM01")) return fail(`Start-CMContentDistribution : The distribution point '${dp}' was not found. The site's distribution point is ${DP_NAME}.`);
      if (!app.distributedTo.includes(DP_NAME)) app.distributedTo.push(DP_NAME);
      return ok();
    }
    case "new-cmapplicationdeployment": {
      const appName = nameArg("name", "applicationname");
      if (!appName) return missing("New-CMApplicationDeployment", "Name");
      const app = nc.apps.find((item) => eq(item.name, appName));
      if (!app) return fail(`New-CMApplicationDeployment : Cannot find an application named '${appName}'.`);
      const collection = nameArg("collectionname");
      if (!collection) return missing("New-CMApplicationDeployment", "CollectionName");
      if (!collectionExists(cm, collection)) return fail(`New-CMApplicationDeployment : Cannot find a device collection named '${collection}'.`);
      const purpose = nameArg("deploypurpose") ?? "Available";
      if (!/^(available|required)$/i.test(purpose)) return fail(`New-CMApplicationDeployment : Cannot bind parameter 'DeployPurpose'. Cannot convert value "${purpose}" to type "DeployPurpose". Use Available or Required.`);
      if (nc.deployments.some((item) => eq(item.app, app.name) && eq(item.collection, collection))) return fail(`New-CMApplicationDeployment : '${app.name}' is already deployed to '${collection}'.`);
      const canonical = collectionExists(cm, collection) ? (nc.collections.find((item) => eq(item.name, collection))?.name ?? (eq(collection, ALL_CLIENTS) ? ALL_CLIENTS : ALL_SYSTEMS)) : collection;
      nc.deployments.push({ app: app.name, collection: canonical, purpose: purpose[0].toUpperCase() + purpose.slice(1).toLowerCase(), contentReady: app.distributedTo.length > 0, sequence: nc.deployments.length + 1 });
      return ok();
    }
    case "get-cmapplicationdeployment": {
      const appName = nameArg("name", "applicationname");
      const collection = nameArg("collectionname");
      const rows = cm.deployments
        .filter((item) => (!appName || eq(item.app, appName)) && (!collection || eq(item.collection, collection)))
        .map((item) => {
          const members = membersOf(cm, item.collection);
          const reached = members.filter((name) => cm.devices.find((device) => device.name === name)?.client);
          return {
            ApplicationName: item.app,
            CollectionName: item.collection,
            DeploymentIntent: item.purpose,
            NumberTargeted: String(members.length),
            NumberSuccess: String(item.contentReady ? reached.length : 0),
            NumberErrors: String(item.contentReady ? 0 : reached.length),
            NumberUnknown: String(members.length - reached.length),
          };
        });
      return { state, lines: table(rows, ["ApplicationName", "CollectionName", "DeploymentIntent", "NumberTargeted", "NumberSuccess", "NumberErrors", "NumberUnknown"]) };
    }
    case "remove-cmapplicationdeployment": {
      const appName = nameArg("name", "applicationname");
      const collection = nameArg("collectionname");
      if (!appName) return missing("Remove-CMApplicationDeployment", "Name");
      if (!collection) return missing("Remove-CMApplicationDeployment", "CollectionName");
      const target = nc.deployments.find((item) => eq(item.app, appName) && eq(item.collection, collection));
      if (!target) return fail(`Remove-CMApplicationDeployment : Cannot find a deployment of '${appName}' to '${collection}'.`);
      nc.deployments = nc.deployments.filter((item) => item !== target);
      return ok();
    }

    case "new-cmconfigurationitem": {
      const name = nameArg("name");
      if (!name) return missing("New-CMConfigurationItem", "Name");
      if (cm.items.some((item) => eq(item.name, name))) return fail(`New-CMConfigurationItem : A configuration item named '${name}' already exists.`);
      nc.items.push({ name, script: "", expected: "" });
      return ok();
    }
    case "add-cmcompliancesettingscript": {
      const name = nameArg("configurationitemname", "name");
      if (!name) return missing("Add-CMComplianceSettingScript", "ConfigurationItemName");
      const item = nc.items.find((entry) => eq(entry.name, name));
      if (!item) return fail(`Add-CMComplianceSettingScript : Cannot find a configuration item named '${name}'.`);
      const script = nameArg("scripttext");
      if (!script) return missing("Add-CMComplianceSettingScript", "ScriptText");
      const expected = nameArg("expectedvalue");
      if (!expected) return missing("Add-CMComplianceSettingScript", "ExpectedValue");
      item.script = script;
      item.expected = expected;
      return ok();
    }
    case "get-cmconfigurationitem": {
      const rows = cm.items.map((item) => ({ LocalizedDisplayName: item.name, Rule: item.expected ? `result equals ${item.expected}` : "(no compliance rule)" }));
      return { state, lines: table(rows, ["LocalizedDisplayName", "Rule"]) };
    }
    case "new-cmbaseline": {
      const name = nameArg("name");
      if (!name) return missing("New-CMBaseline", "Name");
      if (cm.baselines.some((item) => eq(item.name, name))) return fail(`New-CMBaseline : A configuration baseline named '${name}' already exists.`);
      nc.baselines.push({ name, items: [], deployments: [] });
      return ok();
    }
    case "set-cmbaseline": {
      const name = nameArg("name");
      if (!name) return missing("Set-CMBaseline", "Name");
      const baseline = nc.baselines.find((item) => eq(item.name, name));
      if (!baseline) return fail(`Set-CMBaseline : Cannot find a configuration baseline named '${name}'.`);
      const itemName = nameArg("addosconfigurationitem", "addconfigurationitem");
      if (!itemName) return fail("Set-CMBaseline : Nothing to change. Use -AddOSConfigurationItem <item name> to put a configuration item in the baseline.");
      const item = nc.items.find((entry) => eq(entry.name, itemName));
      if (!item) return fail(`Set-CMBaseline : Cannot find a configuration item named '${itemName}'.`);
      if (!baseline.items.includes(item.name)) baseline.items.push(item.name);
      return ok();
    }
    case "get-cmbaseline": {
      const rows = cm.baselines.map((item) => ({ LocalizedDisplayName: item.name, Items: item.items.join("; ") || "(none)", DeployedTo: item.deployments.map((entry) => entry.collection).join("; ") || "(not deployed)" }));
      return { state, lines: table(rows, ["LocalizedDisplayName", "Items", "DeployedTo"]) };
    }
    case "start-cmbaselinedeployment": {
      const name = nameArg("name");
      if (!name) return missing("Start-CMBaselineDeployment", "Name");
      const baseline = nc.baselines.find((item) => eq(item.name, name));
      if (!baseline) return fail(`Start-CMBaselineDeployment : Cannot find a configuration baseline named '${name}'.`);
      const collection = nameArg("collectionname");
      if (!collection) return missing("Start-CMBaselineDeployment", "CollectionName");
      if (!collectionExists(cm, collection)) return fail(`Start-CMBaselineDeployment : Cannot find a device collection named '${collection}'.`);
      if (baseline.items.length === 0) return fail(`Start-CMBaselineDeployment : The baseline '${name}' has no configuration items, so there is nothing to evaluate.`);
      const canonical = nc.collections.find((item) => eq(item.name, collection))?.name ?? (eq(collection, ALL_CLIENTS) ? ALL_CLIENTS : ALL_SYSTEMS);
      baseline.deployments.push({ collection: canonical, remediate: flagOn(rest, "enableenforcement") });
      return ok();
    }
  }
  return null;
}
