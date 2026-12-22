import { applyFs, normalizePath } from "./fs";
import { padRight } from "./format";
import { resolve, settingValue } from "./grouppolicy";
import { tokenize } from "./parse";
import type { MachineState, WsusState, WsusUpdate } from "./types";

// Windows Server Update Services, driven from the UpdateServices PowerShell module and the WSUS API on the update server.
// Computers appear in the console only once Group Policy has pointed them at this server and they have applied it. Their
// group comes from client-side targeting (the TargetGroup policy, when the server is set to Client targeting) or from
// the server's own assignments (Server targeting). An approval installs the update on the group's members. Only machines
// with state.wsus use it.

export type WsusResult = { state: MachineState; lines: string[] };

export const WSUS_SERVER = "HQ-UPD01";
export const WSUS_URL = "http://HQ-UPD01:8530";
export const ALL_COMPUTERS = "All Computers";
export const UNASSIGNED = "Unassigned Computers";
export const WU_KEY = "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate";
export const AU_KEY = `${WU_KEY}\\AU`;

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const CMDLETS = new Set(["get-wsusserver", "get-wsuscomputer", "add-wsuscomputer", "get-wsusupdate", "approve-wsusupdate", "deny-wsusupdate"]);

function firstWord(statement: string) {
  return (tokenize(statement.trim())[0] ?? "").toLowerCase();
}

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

function option(text: string, name: string) {
  const match = text.match(new RegExp(`(?:^|\\s)-${name}[:\\s]+("[^"]*"|'[^']*'|[^\\s|]+)`, "i"));
  return match ? match[1].replace(/^["']|["']$/g, "") : undefined;
}

function hasSwitch(text: string, name: string) {
  return new RegExp(`(?:^|\\s)-${name}(?=\\s|$)`, "i").test(text);
}

function unquote(value: string) {
  return value.replace(/^["']|["']$/g, "");
}

const VAR = "\\$[A-Za-z_]\\w*";
const SERVER_EXPR = `(?:\\(\\s*Get-WsusServer\\s*\\)|${VAR})`;

export function isWsusStatement(state: MachineState, statement: string) {
  if (!state.wsus) return false;
  const text = statement.trim();
  const word = firstWord(text);
  if (CMDLETS.has(word)) return true;
  if (word === "import-module") return /updateservices/i.test(text);
  if (/^foreach\s*\(\s*\$\w+\s+in\s+.+\)\s*\{.*CreateComputerTargetGroup/i.test(text)) return true;
  return new RegExp(`^(?:${VAR}\\s*=\\s*)?${SERVER_EXPR}\\.(GetConfiguration|CreateComputerTargetGroup|GetComputerTargetGroups)\\(`, "i").test(text) || new RegExp(`^${VAR}\\s*=\\s*Get-WsusServer\\b`, "i").test(text) || new RegExp(`^${VAR}\\.(TargetingMode\\s*=|Save\\()`, "i").test(text);
}

// ---------------------------------------------------------------- the clients

export type WsusClient = { name: string; ip: string; group: string; reported: string; daysAgo: number; applied: boolean; stale: boolean };

function appliedSettings(state: MachineState, name: string) {
  const gpo = state.gpo;
  const computer = gpo?.computers.find((item) => eq(item.name, name));
  if (!gpo || !computer || !computer.snapshot) return null;
  const result = resolve(state, computer);
  const relevant = result.computer.filter((item) => item.settings.some((setting) => /windowsupdate/i.test(setting.key)));
  // Only what the computer has actually applied counts: each policy that sets Windows Update values must be in its last refresh.
  if (relevant.length === 0 || !relevant.every((item) => computer.snapshot!.computer.includes(item.name))) return null;
  return result.settings.computer;
}

function ipOf(state: MachineState, name: string) {
  const index = (state.gpo?.computers ?? []).findIndex((item) => eq(item.name, name));
  return `10.20.30.${101 + Math.max(index, 0)}`;
}

// Every computer the console lists: the ones that have applied a policy pointing them at this server, and the stale ones.
export function wsusClients(state: MachineState): WsusClient[] {
  const wsus = state.wsus;
  if (!wsus) return [];
  const rows: WsusClient[] = [];
  for (const computer of state.gpo?.computers ?? []) {
    if (!/^(IT|WH|OFF|LAP)-/i.test(computer.name)) continue;
    const settings = appliedSettings(state, computer.name);
    if (!settings) continue;
    const server = String(settingValue(settings, WU_KEY, "WUServer") ?? "");
    const use = String(settingValue(settings, AU_KEY, "UseWUServer") ?? "");
    if (!eq(server.replace(/\.harborline\.local/i, ""), WSUS_URL) || use !== "1") continue;
    let group = UNASSIGNED;
    if (wsus.targetingMode === "Client") {
      const enabled = String(settingValue(settings, WU_KEY, "TargetGroupEnabled") ?? "");
      const wanted = String(settingValue(settings, WU_KEY, "TargetGroup") ?? "");
      const known = wsus.groups.find((item) => eq(item, wanted));
      if (enabled === "1" && known) group = known;
    } else {
      group = wsus.assigned[computer.name.toUpperCase()] ?? UNASSIGNED;
    }
    rows.push({ name: computer.name.toUpperCase(), ip: ipOf(state, computer.name), group, reported: "12/22/2026 1:30:00 AM", daysAgo: 0, applied: true, stale: false });
  }
  for (const item of wsus.stale) rows.push({ name: item.name, ip: item.ip, group: UNASSIGNED, reported: item.lastReported, daysAgo: item.daysAgo, applied: false, stale: true });
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

export function membersOfGroup(state: MachineState, group: string) {
  const clients = wsusClients(state);
  if (eq(group, ALL_COMPUTERS)) return clients.map((client) => client.name);
  return clients.filter((client) => eq(client.group, group)).map((client) => client.name);
}

export function allGroups(wsus: WsusState) {
  return [ALL_COMPUTERS, UNASSIGNED, ...wsus.groups];
}

function groupOf(wsus: WsusState, name: string) {
  return allGroups(wsus).find((item) => eq(item, name));
}

// An update's state on one computer: installed once it is approved for the computer's group (or all computers).
function updateState(update: WsusUpdate, client: WsusClient) {
  if (client.stale) return "Unknown";
  if (update.declined) return "Declined";
  return update.approvals.some((approval) => eq(approval.group, ALL_COMPUTERS) || eq(approval.group, client.group)) ? "Installed" : "NotApproved";
}

// ---------------------------------------------------------------- output

function table(rows: Record<string, string>[], columns: string[]) {
  if (rows.length === 0) return [];
  const widths = columns.map((column) => Math.max(column.length, ...rows.map((row) => (row[column] ?? "").length)) + 2);
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join("").trimEnd();
  return ["", line(columns), line(columns.map((column) => "-".repeat(column.length))), ...rows.map((row) => line(columns.map((column) => row[column] ?? ""))), ""];
}

function updateRows(state: MachineState, updates: WsusUpdate[]) {
  const clients = wsusClients(state).filter((client) => !client.stale);
  return updates.map((update) => {
    const approved = update.approvals.map((approval) => approval.group);
    const installed = clients.filter((client) => updateState(update, client) === "Installed").length;
    return {
      Title: update.title,
      KB: update.kb,
      Classification: update.classification,
      Approved: update.declined ? "Declined" : approved.length ? approved.join(", ") : "Not approved",
      Installed: `${installed}/${clients.length}`,
    };
  });
}

function computerRows(state: MachineState, clients: WsusClient[]) {
  const wsus = state.wsus!;
  return clients.map((client) => {
    const installed = wsus.updates.filter((update) => updateState(update, client) === "Installed").length;
    const needed = wsus.updates.filter((update) => !update.declined && updateState(update, client) === "NotApproved").length;
    return {
      FullDomainName: `${client.name.toLowerCase()}.harborline.local`,
      IPAddress: client.ip,
      ComputerTargetGroups: client.group,
      LastReportedStatusTime: client.reported,
      Installed: client.stale ? "-" : String(installed),
      NotApproved: client.stale ? "-" : String(needed),
      Status: client.stale ? `Unknown (no report for ${client.daysAgo} days)` : needed === 0 ? "Current" : "Updates waiting",
    };
  });
}

const UPDATE_COLUMNS = ["Title", "KB", "Classification", "Approved", "Installed"];
const COMPUTER_COLUMNS = ["FullDomainName", "IPAddress", "ComputerTargetGroups", "LastReportedStatusTime", "Installed", "NotApproved", "Status"];

// ---------------------------------------------------------------- the statements

export function wsusStatement(state: MachineState, statement: string, now: string, cwd = "C:\\"): WsusResult | null {
  if (!isWsusStatement(state, statement)) return null;
  let text = statement.trim();
  const quiet = /\|\s*Out-Null\s*$/i.test(text);
  if (quiet) text = text.replace(/\s*\|\s*Out-Null\s*$/i, "");
  const wsus = state.wsus!;
  const fail = (message: string): WsusResult => ({ state, lines: [message] });
  const missing = (label: string, parameter: string) => fail(`${label} : Cannot process command because of one or more missing mandatory parameters: ${parameter}.`);

  if (firstWord(text) === "import-module") return { state, lines: [] };

  if (/^(?:\$\w+\s*=\s*)?Get-WsusServer\b/i.test(text) && /\s-(Name|PortNumber|UseSsl)\b/i.test(text)) {
    const named = option(text, "Name");
    if (named && !eq(named.replace(/\.harborline\.local$/i, ""), WSUS_SERVER)) return fail(`Get-WsusServer : The update server '${named}' could not be reached. The WSUS server is ${WSUS_SERVER}.`);
    const port = option(text, "PortNumber");
    if (port && port !== "8530") return fail(`Get-WsusServer : Unable to connect to ${WSUS_SERVER} on port ${port}. The server listens on 8530 (HTTP).`);
    text = text.replace(/\s+-(Name|PortNumber)\s+\S+/gi, "").replace(/\s+-UseSsl\b/i, "");
  }
  // --- the API: $w = Get-WsusServer, $cfg = $w.GetConfiguration(), $cfg.TargetingMode = "Client", $cfg.Save() ---
  const assign = text.match(new RegExp(`^(${VAR})\\s*=\\s*(.+)$`, "i"));
  const expression = assign ? assign[2].trim() : text;
  const variableKind = (name: string) => wsus.vars[name.toLowerCase()];
  const receiver = (raw: string) => (/^\(\s*Get-WsusServer\s*\)$/i.test(raw) ? "server" : variableKind(raw));

  const loop = text.match(/^foreach\s*\(\s*(\$\w+)\s+in\s+(.+?)\)\s*\{\s*(.+?)\s*\}\s*$/i);
  if (loop) {
    const names = loop[2].split(",").map((item) => unquote(item.trim())).filter(Boolean);
    let current = state;
    const lines: string[] = [];
    for (const name of names) {
      const body = loop[3].replace(/\s*\|\s*Out-Null\s*$/i, "").split(loop[1]).join(`'${name}'`);
      const result = wsusStatement(current, body, now, cwd);
      if (!result) return fail("This loop can only create WSUS computer groups here.");
      current = result.state;
      lines.push(...result.lines.filter((line) => /(Exception|already exists|does not hold)/.test(line)));
    }
    return { state: current, lines };
  }
  if (assign && /^Get-WsusServer\s*$/i.test(text.replace(/^\$\w+\s*=\s*/, ""))) {
    const next = structuredClone(state);
    next.wsus!.vars[assign[1].toLowerCase()] = "server";
    return { state: next, lines: [] };
  }
  const setMode = text.match(new RegExp(`^(${VAR})\\.TargetingMode\\s*=\\s*(.+)$`, "i"));
  if (setMode) {
    if (variableKind(setMode[1]) !== "config") return fail(`${setMode[1]}.TargetingMode : The property cannot be set. ${setMode[1]} does not hold the WSUS configuration. Use $cfg = $wsus.GetConfiguration().`);
    const value = unquote(setMode[2].trim());
    if (!/^(client|server)$/i.test(value)) return fail(`Exception setting "TargetingMode": "Cannot convert value "${value}" to type "Microsoft.UpdateServices.Administration.ComputerTargetingMode". Use Client or Server."`);
    const next = structuredClone(state);
    next.wsus!.pendingMode[setMode[1].toLowerCase()] = /^client$/i.test(value) ? "Client" : "Server";
    return { state: next, lines: [] };
  }
  const save = text.match(new RegExp(`^(${VAR})\\.Save\\(\\s*\\)\\s*$`, "i"));
  if (save) {
    if (variableKind(save[1]) !== "config") return fail(`You cannot call a method on a null-valued expression. ${save[1]} does not hold the WSUS configuration.`);
    const pending = wsus.pendingMode[save[1].toLowerCase()];
    if (!pending) return { state, lines: [] };
    const next = structuredClone(state);
    next.wsus!.targetingMode = pending;
    delete next.wsus!.pendingMode[save[1].toLowerCase()];
    return { state: next, lines: [] };
  }

  const method = expression.match(new RegExp(`^(${SERVER_EXPR})\\.(\\w+)\\((.*)\\)\\s*$`, "i"));
  if (method) {
    const kind = receiver(method[1]);
    if (kind !== "server") return fail(`You cannot call a method on a null-valued expression. ${method[1]} does not hold the WSUS server. Set it with $wsus = Get-WsusServer first.`);
    const name = method[2].toLowerCase();
    if (name === "getconfiguration") {
      const next = structuredClone(state);
      if (assign) next.wsus!.vars[assign[1].toLowerCase()] = "config";
      return { state: next, lines: [] };
    }
    if (name === "createcomputertargetgroup") {
      const group = unquote(method[3].trim());
      if (!group) return fail("Cannot find an overload for \"CreateComputerTargetGroup\" and the argument count: \"0\".");
      if (groupOf(wsus, group)) return fail(`Exception calling "CreateComputerTargetGroup" with "1" argument(s): "The computer target group '${group}' already exists."`);
      const next = structuredClone(state);
      next.wsus!.groups.push(group);
      return { state: next, lines: assign || quiet ? [] : ["", `Id    : ${groupId(next.wsus!.groups.length)}`, `Name  : ${group}`, ""] };
    }
    if (name === "getcomputertargetgroups") {
      return { state, lines: table(allGroups(wsus).map((group) => ({ Name: group, ComputerCount: String(membersOfGroup(state, group).length) })), ["Name", "ComputerCount"]) };
    }
  }
  // --- cmdlets, with at most one pipeline stage after the first command ---
  const stages = splitPipe(text);
  const head = stages[0];
  const word = firstWord(head);
  const rest = head.replace(/^\S+\s*/, "");
  const next = structuredClone(state);
  const nw = next.wsus!;

  const clientsFor = (): WsusClient[] => {
    const all = wsusClients(state);
    const groupName = option(rest, "ComputerTargetGroups") ?? option(rest, "ComputerTargetGroup");
    const include = option(rest, "NameIncludes");
    let list = all;
    if (groupName) {
      const group = groupOf(wsus, groupName);
      if (!group) return [];
      list = all.filter((client) => (eq(group, ALL_COMPUTERS) ? true : eq(client.group, group)));
    }
    if (include) list = list.filter((client) => client.name.toLowerCase().includes(include.toLowerCase().replace(/\*/g, "")));
    return list;
  };

  const writeOut = (lines: string[], stage: string): WsusResult => {
    const tokens = tokenize(stage);
    const target = option(stage.replace(/^\S+\s*/, ""), "FilePath") ?? option(stage.replace(/^\S+\s*/, ""), "Path") ?? tokens.slice(1).find((token) => !token.startsWith("-"));
    if (!target) return fail("Out-File : Cannot bind argument to parameter 'FilePath' because it is null.");
    const content = lines.filter((line, index) => line !== "" || (index > 0 && index < lines.length - 1)).join("\n");
    const result = applyFs(state, { type: "fs.write", path: unquote(target), cwd, content, append: hasSwitch(stage, "Append") }, now);
    if (result.error) return fail(result.error.code === "not-found" ? `Out-File : Could not find a part of the path '${normalizePath(unquote(target), cwd)}'.` : `Out-File : ${result.error.code}`);
    return { state: result.state, lines: [] };
  };

  // Apply the stages after a command that returned rows: Select-Object, Sort-Object, Format-Table, then Out-File to save.
  const finish = (rows: Record<string, string>[], all: string[], defaults: string[], pipes: string[]): WsusResult => {
    let columns = defaults;
    let list = rows.slice();
    for (const pipe of pipes) {
      const stage = pipe.trim();
      const rest2 = stage.replace(/^\S+\s*/, "");
      if (/^out-file\b/i.test(stage)) return writeOut(table(list, columns), stage);
      if (/^(select-object|select|format-table|ft)\b/i.test(stage)) {
        const wanted = rest2.split(/[\s,]+/).filter((token) => token && !token.startsWith("-"));
        columns = wanted.length === 0 ? columns : wanted.includes("*") ? all : wanted.map((item) => all.find((column) => eq(column, item)) ?? item);
        continue;
      }
      if (/^(sort-object|sort)\b/i.test(stage)) {
        const key = rest2.split(/[\s,]+/).find((token) => token && !token.startsWith("-"));
        const column = all.find((item) => key && eq(item, key));
        if (column) list = list.slice().sort((a, b) => (a[column] ?? "").localeCompare(b[column] ?? ""));
        continue;
      }
      return fail(`${stage.split(/\s/)[0]} : This pipeline stage is not supported after ${word}. Use Select-Object, Sort-Object or Out-File.`);
    }
    return { state, lines: table(list, columns) };
  };

  switch (word) {
    case "get-wsusserver": {
      const lines = ["", `Name                       : ${WSUS_SERVER}`, "PortNumber                 : 8530", "UseSecureConnection        : False", `ServerProtocolVersion      : 2.0`, `TargetingMode              : ${wsus.targetingMode}`, `ComputerTargetGroups       : ${wsus.groups.length ? wsus.groups.join(", ") : "(none of your own yet)"}`, ""];
      if (stages.length === 1) return { state, lines };
      return fail("Get-WsusServer : Pipe the WSUS server into the WSUS cmdlets, or keep it in a variable with $wsus = Get-WsusServer.");
    }
    case "get-wsuscomputer": {
      const chosen = hasSwitch(rest, "All") ? wsusClients(state) : clientsFor();
      if (option(rest, "ComputerTargetGroups") && !groupOf(wsus, option(rest, "ComputerTargetGroups")!)) {
        return fail(`Get-WsusComputer : The computer target group '${option(rest, "ComputerTargetGroups")}' does not exist on ${WSUS_SERVER}.`);
      }
      if (stages[1] && /^add-wsuscomputer\b/i.test(stages[1])) {
        const target = option(stages[1], "Target") ?? option(stages[1], "TargetGroupName");
        if (!target) return missing("Add-WsusComputer", "Target");
        if (wsus.targetingMode === "Client") return fail("Add-WsusComputer : This server uses client-side targeting, so computers choose their own group from Group Policy. Switch the server to Server targeting to assign them here.");
        const group = groupOf(wsus, target);
        if (!group || eq(group, ALL_COMPUTERS) || eq(group, UNASSIGNED)) return fail(`Add-WsusComputer : The computer target group '${target}' does not exist or cannot be assigned. Create it first.`);
        const names = chosen.filter((client) => !client.stale);
        if (names.length === 0) return fail("Add-WsusComputer : No computers matched, so nothing was added. A computer must report to the server first.");
        for (const client of names) nw.assigned[client.name] = group;
        return { state: next, lines: [] };
      }
      const status = option(rest, "ComputerUpdateStatus");
      let rows = computerRows(state, chosen);
      if (status && /^(failedorneeded|needed|failed)$/i.test(status)) rows = rows.filter((row) => row.Status !== "Current");
      return finish(rows, COMPUTER_COLUMNS, COMPUTER_COLUMNS, stages.slice(1));
    }
    case "add-wsuscomputer":
      return fail("Add-WsusComputer : Pipe the computers in, for example: Get-WsusComputer -NameIncludes WH-PC | Add-WsusComputer -Target Pilot");
    case "get-wsusupdate": {
      const classification = option(rest, "Classification");
      if (classification && !/^(all|critical|security|wsus)$/i.test(classification)) return fail(`Get-WsusUpdate : Cannot validate argument on parameter 'Classification'. The argument "${classification}" does not belong to the set "All,Critical,Security,WSUS".`);
      let updates = wsus.updates.slice();
      if (classification && /^security$/i.test(classification)) updates = updates.filter((update) => update.classification === "Security Updates");
      if (classification && /^critical$/i.test(classification)) updates = updates.filter((update) => update.classification === "Security Updates");
      const approval = option(rest, "Approval");
      if (approval && /^unapproved$/i.test(approval)) updates = updates.filter((update) => !update.approvals.some((entry) => eq(entry.group, ALL_COMPUTERS)) && !update.declined);
      const filter = stages[1]?.match(/^where(?:-object)?\s*\{?\s*(?:\$_\.(?:Update\.)?)?(Title|KB)\s*-(like|match|eq|notlike|notmatch)\s*['"]([^'"]+)['"]\s*\}?$/i);
      let rest2 = stages.slice(1);
      if (filter) {
        const pattern = filter[3];
        const matches = (value: string) => (/like$/i.test(filter[2]) ? new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`, "i").test(value) : /^eq$/i.test(filter[2]) ? eq(value, pattern) : new RegExp(pattern, "i").test(value));
        const negate = /^not/i.test(filter[2]);
        updates = updates.filter((update) => matches(filter[1].toLowerCase() === "kb" ? update.kb : update.title) !== negate);
        rest2 = stages.slice(2);
      }
      const approve = rest2[0]?.match(/^(approve|deny)-wsusupdate\b(.*)$/i);
      if (approve) {
        if (updates.length === 0) return fail(`${approve[1][0].toUpperCase()}${approve[1].slice(1).toLowerCase()}-WsusUpdate : No updates matched, so nothing was changed.`);
        if (/^deny/i.test(approve[1])) {
          for (const update of nw.updates.filter((item) => updates.some((chosen) => chosen.kb === item.kb))) update.declined = true;
          return { state: next, lines: [] };
        }
        const args = approve[2];
        const action = option(args, "Action");
        if (!action) return missing("Approve-WsusUpdate", "Action");
        if (!/^(install|uninstall|all|notapproved)$/i.test(action)) return fail(`Approve-WsusUpdate : Cannot validate argument on parameter 'Action'. The argument "${action}" does not belong to the set "Install,All,NotApproved,Uninstall".`);
        const targetName = option(args, "TargetGroupName");
        if (!targetName) return missing("Approve-WsusUpdate", "TargetGroupName");
        const group = groupOf(wsus, targetName);
        if (!group) return fail(`Approve-WsusUpdate : The computer target group '${targetName}' does not exist on ${WSUS_SERVER}. Create it first.`);
        if (!/^install$/i.test(action)) return { state, lines: [] };
        const members = membersOfGroup(state, group).length;
        for (const update of nw.updates.filter((item) => updates.some((chosen) => chosen.kb === item.kb))) {
          if (update.declined) continue;
          if (update.approvals.some((entry) => eq(entry.group, group))) continue;
          nw.nextApproval += 1;
          update.approvals.push({ group, sequence: nw.nextApproval, members });
        }
        return { state: next, lines: [] };
      }
      return finish(updateRows(state, updates), UPDATE_COLUMNS, UPDATE_COLUMNS, rest2);
    }
    case "approve-wsusupdate":
    case "deny-wsusupdate":
      return fail(`${word === "approve-wsusupdate" ? "Approve-WsusUpdate" : "Deny-WsusUpdate"} : Pipe the updates in, for example: Get-WsusUpdate -Classification Security | Approve-WsusUpdate -Action Install -TargetGroupName Test`);
  }
  return null;
}

function groupId(index: number) {
  return `a1b2c3d4-0000-4000-8000-${String(index).padStart(12, "0")}`;
}
