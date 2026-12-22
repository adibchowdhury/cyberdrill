import { applyTagOperation, findSubscription, findTaggable, resourceId } from "./az";
import type { CommandResult } from "./az";
import { USER_NAME } from "./data";
import { GRAPH_CMDLETS, runGraphCmdlet } from "./entra";
import { CA_CMDLETS, runCaCmdlet } from "./entra-ca";
import { RISK_CMDLETS, runRiskCmdlet } from "./entra-risk";
import { renderTable } from "./format";
import { canonicalColumn, normalizeCommand, splitOutsideQuotes, tokenize } from "./shell";
import type { CloudState, ExportRecord } from "./types";

type Row = Record<string, string>;
/** What flows along the pipeline: objects, and whether Format-Table already turned them into display objects. */
type Stream = { rows: Row[]; formatted: boolean; order: string[]; /** Columns shown by default, as the real cmdlet shows them. Select-Object and Format-Table replace it. */ defaultColumns?: string[] };

const COMMANDS = ["Connect-AzAccount", "Get-AzSubscription", "Get-AzContext", "Set-AzContext", "Get-AzResourceGroup", "Get-AzResource", "Get-AzVM", "Update-AzTag", "New-AzResourceLock", "Get-AzResourceLock", "Remove-AzResourceLock", "Select-Object", "Sort-Object", "Where-Object", "Format-Table", "Export-Csv", "Get-Content", "Get-ChildItem", ...GRAPH_CMDLETS, ...CA_CMDLETS, ...RISK_CMDLETS];

function fail(state: CloudState, message: string): CommandResult {
  return { state, output: message, ok: false };
}

function findKey(row: Row, name: string) {
  return Object.keys(row).find((key) => key.toLowerCase() === name.toLowerCase());
}

function csvCell(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

function paramsOf(words: string[]) {
  const named = new Map<string, string>();
  const positional: string[] = [];
  const switches = new Set<string>();
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (/^-[A-Za-z]/.test(word)) {
      const name = word.slice(1).toLowerCase();
      const next = words[index + 1];
      if (name === "notypeinformation" || name === "whatif" || name === "descending" || name === "force" || name === "all" || name === "sendinvitationmessage") switches.add(name);
      else if (next !== undefined) {
        named.set(name, next);
        index += 1;
      }
    } else positional.push(word);
  }
  return { named, positional, switches };
}

function resourceRows(state: CloudState, subscriptionId: string, group: string | undefined, onlyVms: boolean): Row[] {
  return state.resources
    .filter((item) => item.subscriptionId === subscriptionId)
    .filter((item) => !group || item.resourceGroup.toLowerCase() === group.toLowerCase())
    .filter((item) => !onlyVms || item.type === "Microsoft.Compute/virtualMachines")
    .map((item): Row =>
      onlyVms
        ? { ResourceGroupName: item.resourceGroup, Name: item.name, Location: item.location }
        : { Name: item.name, ResourceGroupName: item.resourceGroup, ResourceType: item.type, Location: item.location, ResourceId: resourceId(item) },
    );
}

function printRows(stream: Stream) {
  if (!stream.rows.length) return "";
  const headers = stream.defaultColumns && !stream.formatted && !stream.order.length ? stream.defaultColumns : Object.keys(stream.rows[0]);
  return `\n${renderTable(headers, stream.rows.map((row) => headers.map((header) => row[header] ?? "")))}\n`;
}

function parseWhere(block: string) {
  const match = /^\{\s*\$_\.(\w+)\s+-(eq|ne|like)\s+['"]?([^'"}]*?)['"]?\s*\}$/i.exec(block.trim());
  if (!match) return null;
  return { property: match[1], op: match[2].toLowerCase(), value: match[3] };
}

/** Run one PowerShell pipeline. Supports the Az cmdlets and pipeline stages the module-6 lessons teach. */
export function runPowerShell(state: CloudState, line: string): CommandResult {
  const stages = splitOutsideQuotes(line, "|").map((stage) => stage.trim()).filter(Boolean);
  if (!stages.length) return { state, output: "", ok: true };
  let next = state;
  let stream = null as Stream | null;
  let message = "";
  let exported = null as ExportRecord | null;
  let source: { subscriptionId: string; filtered: boolean; whole: boolean } = { subscriptionId: state.powershell.subscriptionId, filtered: false, whole: false };

  for (const [position, stage] of stages.entries()) {
    // A hashtable such as @{ owner = 'web-team'; environment = 'prod' } is read before the line is split into words.
    const table = /@\{([^}]*)\}/.exec(stage);
    const tokens = tokenize(stage.replace(/@\{[^}]*\}/, "TAGTABLE").replace(/^\.\\/, ".\\"));
    if (tokens.error) return fail(state, tokens.error);
    const [name, ...rest] = tokens.words;
    const cmdlet = COMMANDS.find((known) => known.toLowerCase() === name.toLowerCase());
    if (!cmdlet) {
      return fail(state, `${name}: The term '${name}' is not recognized as a name of a cmdlet, function, script file, or executable program.\nCheck the spelling of the name, or if a path was included, verify that the path is correct and try again.`);
    }
    const { named, positional, switches } = paramsOf(rest);
    const needsLogin = ["Get-AzSubscription", "Get-AzContext", "Set-AzContext", "Get-AzResourceGroup", "Get-AzResource", "Get-AzVM", "Update-AzTag", "New-AzResourceLock", "Get-AzResourceLock", "Remove-AzResourceLock"].includes(cmdlet);
    if (needsLogin && !next.powershell.signedIn) {
      return fail(state, `${cmdlet}: Run Connect-AzAccount to login.`);
    }
    if (position > 0 && /^(Connect-AzAccount|Get-AzSubscription|Get-AzContext|Set-AzContext|Get-AzResourceGroup|Get-AzResource|Get-AzVM|Update-AzTag|New-AzResourceLock|Get-AzResourceLock|Remove-AzResourceLock|Get-Content|Get-ChildItem)$/i.test(cmdlet)) {
      return fail(state, `${cmdlet}: The input object cannot be bound to any parameters for the command either because the command does not take pipeline input.`);
    }
    const subscription = next.subscriptions.find((sub) => sub.id === next.powershell.subscriptionId);
    if (CA_CMDLETS.includes(cmdlet)) {
      if (position > 0) return fail(state, `${cmdlet}: The input object cannot be bound to any parameters for the command either because the command does not take pipeline input.`);
      const result = runCaCmdlet(next, cmdlet, named, positional);
      if (result.error) return fail(state, result.error);
      next = result.state;
      stream = result.rows ? { rows: result.rows, formatted: false, order: [], defaultColumns: result.defaultColumns } : null;
      continue;
    }
    if (RISK_CMDLETS.includes(cmdlet)) {
      if (position > 0) return fail(state, `${cmdlet}: The input object cannot be bound to any parameters for the command either because the command does not take pipeline input.`);
      const result = runRiskCmdlet(next, cmdlet, named, positional);
      if (result.error) return fail(state, result.error);
      next = result.state;
      stream = result.rows ? { rows: result.rows, formatted: false, order: [], defaultColumns: result.defaultColumns } : null;
      continue;
    }
    if (GRAPH_CMDLETS.includes(cmdlet)) {
      if (position > 0 && cmdlet !== "Get-MgUser") return fail(state, `${cmdlet}: The input object cannot be bound to any parameters for the command either because the command does not take pipeline input.`);
      const result = runGraphCmdlet(next, cmdlet, named, positional, switches, table?.[1]);
      if (result.error) return fail(state, result.error);
      next = result.state;
      stream = result.rows ? { rows: result.rows, formatted: false, order: [], defaultColumns: result.defaultColumns } : null;
      continue;
    }
    switch (cmdlet) {
      case "Connect-AzAccount": {
        next = { ...next, powershell: { ...next.powershell, signedIn: true } };
        const sub = next.subscriptions.find((item) => item.id === next.powershell.subscriptionId)!;
        stream = { rows: [{ Account: USER_NAME, SubscriptionName: sub.name, TenantId: sub.tenantId, Environment: "AzureCloud" }], formatted: false, order: [] };
        break;
      }
      case "Get-AzSubscription":
        stream = { rows: next.subscriptions.map((sub) => ({ Name: sub.name, Id: sub.id, TenantId: sub.tenantId, State: sub.state })), formatted: false, order: [] };
        break;
      case "Get-AzContext":
        stream = { rows: [{ Name: `${subscription?.name} (${subscription?.id}) - ${subscription?.tenantId} - ${USER_NAME}`, Account: USER_NAME, SubscriptionName: subscription?.name ?? "", Environment: "AzureCloud", Tenant: subscription?.tenantId ?? "" }], formatted: false, order: [] };
        break;
      case "Set-AzContext": {
        const wanted = named.get("subscription") ?? named.get("subscriptionname") ?? named.get("subscriptionid") ?? positional[0];
        if (!wanted) return fail(state, "Set-AzContext: Run Connect-AzAccount to login, then specify -Subscription.");
        const sub = findSubscription(next, wanted);
        if (!sub) return fail(state, `Set-AzContext: Please provide a valid tenant or a valid subscription.`);
        next = { ...next, powershell: { ...next.powershell, subscriptionId: sub.id } };
        stream = { rows: [{ Name: `${sub.name} (${sub.id}) - ${sub.tenantId} - ${USER_NAME}`, Account: USER_NAME, SubscriptionName: sub.name, Environment: "AzureCloud", Tenant: sub.tenantId }], formatted: false, order: [] };
        break;
      }
      case "Get-AzResourceGroup": {
        const wanted = named.get("name");
        const groups = next.resourceGroups.filter((item) => item.subscriptionId === next.powershell.subscriptionId && (!wanted || item.name.toLowerCase() === wanted.toLowerCase()));
        if (wanted && !groups.length) return fail(state, `Get-AzResourceGroup: Provided resource group does not exist.`);
        stream = { rows: groups.map((item) => ({ ResourceGroupName: item.name, Location: item.location, ProvisioningState: "Succeeded", Tags: item.tags ? Object.entries(item.tags).map(([key, value]) => `${key}=${value}`).join(";") : "", ResourceId: `/subscriptions/${item.subscriptionId}/resourceGroups/${item.name}` })), formatted: false, order: [] };
        break;
      }
      case "Get-AzResource":
      case "Get-AzVM": {
        const group = named.get("resourcegroupname");
        if (group && !next.resourceGroups.some((item) => item.subscriptionId === next.powershell.subscriptionId && item.name.toLowerCase() === group.toLowerCase())) {
          return fail(state, `${cmdlet}: Resource group '${group}' could not be found.`);
        }
        stream = { rows: resourceRows(next, next.powershell.subscriptionId, group, cmdlet === "Get-AzVM"), formatted: false, order: [] };
        source = { subscriptionId: next.powershell.subscriptionId, filtered: Boolean(group), whole: cmdlet === "Get-AzResource" };
        break;
      }
      case "Update-AzTag": {
        const id = named.get("resourceid");
        if (!id) return fail(state, "Update-AzTag: Cannot bind argument to parameter 'ResourceId' because it is null.");
        const operation = (named.get("operation") ?? "Merge").toLowerCase();
        if (!["merge", "replace", "delete"].includes(operation)) return fail(state, `Update-AzTag: Cannot validate argument on parameter 'Operation'. The argument "${named.get("operation")}" does not belong to the set "Merge,Replace,Delete".`);
        if (named.get("tag") !== "TAGTABLE" || !table) return fail(state, "Update-AzTag: Cannot bind argument to parameter 'Tag'. Pass a hashtable such as @{ owner = 'web-team' }.");
        const pairs = table[1].split(/;|\n/).map((part) => part.trim()).filter(Boolean).map((part): [string, string] => {
          const at = part.indexOf("=");
          const strip = (text: string) => text.trim().replace(/^['"]|['"]$/g, "");
          return at < 0 ? [strip(part), ""] : [strip(part.slice(0, at)), strip(part.slice(at + 1))];
        });
        const found = findTaggable(next, id.replace(/^['"]|['"]$/g, ""));
        if (!found) return fail(state, `Update-AzTag: Resource '${id}' not found.`);
        next = applyTagOperation(next, found, operation, pairs);
        stream = { rows: [{ Id: `${found.scope}/providers/Microsoft.Resources/tags/default`, Name: "default", Type: "Microsoft.Resources/tags" }], formatted: false, order: [] };
        break;
      }
      case "New-AzResourceLock": {
        const lockName = named.get("lockname");
        const levelText = named.get("locklevel");
        const groupName = named.get("resourcegroupname");
        if (!lockName || !levelText) return fail(state, "New-AzResourceLock: Cannot bind argument: -LockName and -LockLevel are required.");
        const level = levelText.toLowerCase() === "cannotdelete" ? "CanNotDelete" : levelText.toLowerCase() === "readonly" ? "ReadOnly" : null;
        if (!level) return fail(state, `New-AzResourceLock: Cannot validate argument on parameter 'LockLevel'. The argument "${levelText}" does not belong to the set "CanNotDelete,ReadOnly".`);
        const target = groupName ? next.resourceGroups.find((item) => item.subscriptionId === next.powershell.subscriptionId && item.name.toLowerCase() === groupName.toLowerCase()) : undefined;
        if (!groupName || !target) return fail(state, groupName ? `New-AzResourceLock: Resource group '${groupName}' could not be found.` : "New-AzResourceLock: The sim supports locks on resource groups only. Add -ResourceGroupName <name>.");
        if (!switches.has("force")) return fail(state, `New-AzResourceLock: Are you sure you want to create the lock '${lockName}'? The sim cannot answer prompts, so add -Force.`);
        const kept = next.locks.filter((item) => !(item.subscriptionId === target.subscriptionId && item.resourceGroup === target.name && item.name.toLowerCase() === lockName.toLowerCase()));
        next = { ...next, locks: [...kept, { name: lockName, level, resourceGroup: target.name, subscriptionId: target.subscriptionId, notes: named.get("locknotes") ?? "" }] };
        stream = { rows: [{ Name: lockName, ResourceId: `/subscriptions/${target.subscriptionId}/resourceGroups/${target.name}/providers/Microsoft.Authorization/locks/${lockName}`, LockLevel: level }], formatted: false, order: [] };
        break;
      }
      case "Get-AzResourceLock": {
        const groupName = named.get("resourcegroupname");
        const items = next.locks.filter((item) => item.subscriptionId === next.powershell.subscriptionId && (!groupName || item.resourceGroup.toLowerCase() === groupName.toLowerCase()));
        stream = { rows: items.map((item) => ({ Name: item.name, ResourceGroupName: item.resourceGroup, LockLevel: item.level })), formatted: false, order: [] };
        break;
      }
      case "Remove-AzResourceLock": {
        const lockName = named.get("lockname");
        const groupName = named.get("resourcegroupname");
        const existing = next.locks.find((item) => item.subscriptionId === next.powershell.subscriptionId && item.name.toLowerCase() === (lockName ?? "").toLowerCase() && (!groupName || item.resourceGroup.toLowerCase() === groupName.toLowerCase()));
        if (!existing) return fail(state, `Remove-AzResourceLock: The lock '${lockName ?? ""}' could not be found.`);
        if (!switches.has("force")) return fail(state, "Remove-AzResourceLock: Confirmation is required in the sim: add -Force.");
        next = { ...next, locks: next.locks.filter((item) => item !== existing) };
        stream = null;
        break;
      }
      case "Get-ChildItem":
        stream = { rows: Object.entries(next.files).map(([file, content]) => ({ Mode: "-a---", Name: file, Length: String(content.length) })), formatted: false, order: [] };
        break;
      case "Get-Content": {
        const file = positional[0] ?? named.get("path");
        const key = file?.replace(/^\.[\\/]/, "");
        if (!key || !(key in next.files)) return fail(state, `Get-Content: Cannot find path '${file ?? ""}' because it does not exist.`);
        message = next.files[key].replace(/\n$/, "");
        stream = null;
        break;
      }
      case "Select-Object": {
        if (!stream) return fail(state, "Select-Object: There is no input to select from.");
        const props = (named.get("property") ?? positional.join(",")).split(",").map((prop) => prop.trim()).filter(Boolean);
        if (!props.length) break;
        const rows: Row[] = [];
        for (const row of stream.rows) {
          const out: Row = {};
          for (const prop of props) {
            const key = findKey(row, prop);
            out[key ?? prop] = key ? row[key] : "";
          }
          rows.push(out);
        }
        stream = { rows, formatted: false, order: props };
        break;
      }
      case "Sort-Object": {
        if (!stream) return fail(state, "Sort-Object: There is no input to sort.");
        const prop = named.get("property") ?? positional[0];
        const key = prop && stream.rows[0] ? findKey(stream.rows[0], prop) : undefined;
        if (!key) return fail(state, `Sort-Object: Cannot find property '${prop ?? ""}'.`);
        const rows = [...stream.rows].sort((a, b) => a[key].localeCompare(b[key]));
        stream = { ...stream, rows: switches.has("descending") ? rows.reverse() : rows };
        break;
      }
      case "Where-Object": {
        if (!stream) return fail(state, "Where-Object: There is no input to filter.");
        const condition = parseWhere(stage.slice(name.length));
        if (!condition) return fail(state, "Where-Object: Use the form { $_.Property -eq 'value' } in the sim.");
        const key = stream.rows[0] ? findKey(stream.rows[0], condition.property) : undefined;
        const rows = stream.rows.filter((row) => {
          const actual = (key ? row[key] : "").toLowerCase();
          const wanted = condition.value.toLowerCase();
          if (condition.op === "eq") return actual === wanted;
          if (condition.op === "ne") return actual !== wanted;
          return new RegExp(`^${wanted.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`).test(actual);
        });
        stream = { ...stream, rows };
        source = { ...source, filtered: true };
        break;
      }
      case "Format-Table": {
        if (!stream) return fail(state, "Format-Table: There is no input to format.");
        const props = (positional.join(",") || named.get("property") || "").split(",").map((prop) => prop.trim()).filter(Boolean);
        const rows = props.length ? stream.rows.map((row) => Object.fromEntries(props.map((prop) => [findKey(row, prop) ?? prop, row[findKey(row, prop) ?? ""] ?? ""]))) : stream.rows;
        stream = { rows, formatted: true, order: props };
        break;
      }
      case "Export-Csv": {
        if (!stream) return fail(state, "Export-Csv: There is no input to export.");
        const path = named.get("path") ?? positional[0];
        if (!path) return fail(state, "Export-Csv: Cannot bind argument to parameter 'Path' because it is null.");
        const file = path.replace(/^\.[\\/]/, "");
        if (/[\\/]/.test(file)) return fail(state, `Export-Csv: Could not find a part of the path '${path}'.`);
        // Format-Table output is display data, so the CSV gets formatting columns, not the properties.
        const headers = stream.formatted
          ? ["ClassId2e4f51ef21dd47e99d3c952918aff9cd", "pageHeaderEntry", "pageFooterEntry", "autosizeInfo", "shapeInfo", "groupingEntry"]
          : stream.rows[0]
            ? Object.keys(stream.rows[0])
            : [];
        const body = stream.formatted ? [headers.map(() => "")] : stream.rows.map((row) => headers.map((header) => row[header] ?? ""));
        const text = [headers.map(csvCell).join(","), ...body.map((cells) => cells.map(csvCell).join(","))].join("\n") + "\n";
        next = { ...next, files: { ...next.files, [file]: text } };
        exported = {
          via: "powershell",
          command: normalizeCommand(line),
          format: "csv",
          columns: stream.formatted ? [] : headers.map(canonicalColumn),
          subscriptionId: source.subscriptionId,
          rows: stream.formatted ? 0 : stream.rows.length,
          filtered: source.filtered || !source.whole,
        };
        stream = null;
        break;
      }
    }
  }
  if (exported) next = { ...next, exports: [...next.exports, exported] };
  return { state: next, output: message || (stream ? printRows(stream) : ""), ok: true };
}
