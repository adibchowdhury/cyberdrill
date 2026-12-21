import { reduce } from "./engine";
import { lookup, normalizePath, parentPath, pathOf } from "./fs";
import { tokenize } from "./parse";
import { findService, startService, stopService } from "./services";
import type { JeaEndpoint, MachineState } from "./types";

// Just Enough Administration (lesson 5 of PowerShell Engineering): role capability files (.psrc),
// session configuration files (.pssc), registering an endpoint, and a restricted remoting session
// that exposes only what the role allows. Nothing is executed outside the simulation.

export type JeaResult = { state: MachineState; lines: string[] };

const MODULE_ROOTS = ["c:\\program files\\windowspowershell\\modules\\", "c:\\windows\\system32\\windowspowershell\\v1.0\\modules\\"];

// ---------------------------------------------------------------- the PowerShell data-file format

type PsValue = string | boolean | null | number | PsValue[] | { [key: string]: PsValue };

class DataParser {
  private index = 0;
  constructor(private readonly text: string) {}

  private blanks(newlines: boolean) {
    for (;;) {
      const char = this.text[this.index];
      if (char === " " || char === "\t" || char === "\r") this.index += 1;
      else if (newlines && char === "\n") this.index += 1;
      else if (char === "#") {
        while (this.index < this.text.length && this.text[this.index] !== "\n") this.index += 1;
      } else return;
    }
  }

  parseFile(): PsValue | undefined {
    this.blanks(true);
    try {
      const value = this.list();
      this.blanks(true);
      return this.index >= this.text.length ? value : undefined;
    } catch {
      return undefined;
    }
  }

  private list(): PsValue {
    const items = [this.primary()];
    for (;;) {
      this.blanks(false);
      if (this.text[this.index] !== ",") break;
      this.index += 1;
      this.blanks(true);
      items.push(this.primary());
    }
    return items.length === 1 ? items[0] : items;
  }

  private primary(): PsValue {
    const char = this.text[this.index];
    if (char === "@") {
      const open = this.text[this.index + 1];
      if (open === "{") {
        this.index += 2;
        return this.table();
      }
      if (open === "(") {
        this.index += 2;
        return this.array();
      }
      throw new Error("bad @");
    }
    if (char === "'" || char === '"') {
      this.index += 1;
      let value = "";
      while (this.index < this.text.length) {
        const current = this.text[this.index];
        if (current === char) {
          if (this.text[this.index + 1] === char) {
            value += char;
            this.index += 2;
            continue;
          }
          this.index += 1;
          return value;
        }
        value += current;
        this.index += 1;
      }
      throw new Error("unterminated string");
    }
    const start = this.index;
    while (this.index < this.text.length && !/[\s,;)}]/.test(this.text[this.index])) this.index += 1;
    const word = this.text.slice(start, this.index);
    if (!word) throw new Error("expected a value");
    if (/^\$true$/i.test(word)) return true;
    if (/^\$false$/i.test(word)) return false;
    if (/^\$null$/i.test(word)) return null;
    if (/^-?\d+(\.\d+)?$/.test(word)) return Number(word);
    return word;
  }

  private array(): PsValue[] {
    const items: PsValue[] = [];
    for (;;) {
      this.blanks(true);
      const char = this.text[this.index];
      if (char === ")") {
        this.index += 1;
        return items;
      }
      if (char === "," || char === ";") {
        this.index += 1;
        continue;
      }
      if (char === undefined) throw new Error("unterminated array");
      items.push(this.primary());
    }
  }

  private table(): { [key: string]: PsValue } {
    const table: { [key: string]: PsValue } = {};
    for (;;) {
      this.blanks(true);
      const char = this.text[this.index];
      if (char === "}") {
        this.index += 1;
        return table;
      }
      if (char === ";") {
        this.index += 1;
        continue;
      }
      if (char === undefined) throw new Error("unterminated table");
      const key = String(this.primary());
      this.blanks(false);
      if (this.text[this.index] !== "=") throw new Error("expected =");
      this.index += 1;
      this.blanks(true);
      table[key] = this.list();
    }
  }
}

export function parseDataFile(text: string): PsValue | undefined {
  return new DataParser(text).parseFile();
}

function asArray(value: PsValue | undefined): PsValue[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function asTable(value: PsValue | undefined): { [key: string]: PsValue } | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function field(table: { [key: string]: PsValue }, name: string): PsValue | undefined {
  const key = Object.keys(table).find((item) => item.toLowerCase() === name.toLowerCase());
  return key === undefined ? undefined : table[key];
}

// ---------------------------------------------------------------- role capability files

export type RoleParameter = { name: string; validateSet?: string[]; validatePattern?: string };
export type RoleCommand = { name: string; kind: "cmdlet" | "function" | "external"; parameters?: RoleParameter[] };
export type RoleCapability = { commands: RoleCommand[] };

function commandsOf(value: PsValue | undefined, kind: RoleCommand["kind"]): RoleCommand[] {
  const out: RoleCommand[] = [];
  for (const entry of asArray(value)) {
    if (typeof entry === "string") {
      out.push({ name: entry, kind });
      continue;
    }
    const table = asTable(entry);
    const name = table ? field(table, "Name") : undefined;
    if (!table || typeof name !== "string") continue;
    const parameters = field(table, "Parameters");
    const command: RoleCommand = { name, kind };
    if (parameters !== undefined) {
      command.parameters = [];
      for (const raw of asArray(parameters)) {
        const spec = asTable(raw);
        const pname = spec ? field(spec, "Name") : undefined;
        if (!spec || typeof pname !== "string") continue;
        const set = field(spec, "ValidateSet");
        const pattern = field(spec, "ValidatePattern");
        command.parameters.push({
          name: pname,
          validateSet: set === undefined ? undefined : asArray(set).map(String),
          validatePattern: typeof pattern === "string" ? pattern : undefined,
        });
      }
    }
    out.push(command);
  }
  return out;
}

export function parseRoleCapability(text: string): RoleCapability | null {
  const table = asTable(parseDataFile(text));
  if (!table) return null;
  return {
    commands: [
      ...commandsOf(field(table, "VisibleCmdlets"), "cmdlet"),
      ...commandsOf(field(table, "VisibleFunctions"), "function"),
      ...commandsOf(field(table, "VisibleExternalCommands"), "external"),
    ],
  };
}

function lower(text: string) {
  return text.toLowerCase();
}

// Where PowerShell looks for a role: RoleCapabilities\<name>.psrc inside a module on the module path.
export function findRoleFile(state: MachineState, role: string) {
  const wanted = `\\rolecapabilities\\${lower(role)}.psrc`;
  for (const node of Object.values(state.fs.nodes)) {
    if (node.type !== "file" || lower(node.name) !== `${lower(role)}.psrc`) continue;
    const path = lower(pathOf(state.fs, node.id));
    if (path.endsWith(wanted) && MODULE_ROOTS.some((root) => path.startsWith(root) && path.length > root.length + wanted.length)) return node;
  }
  return null;
}

export function roleOf(state: MachineState, role: string): RoleCapability | null {
  const node = findRoleFile(state, role);
  return node?.content != null ? parseRoleCapability(node.content) : null;
}

const NEEDED = ["restart-service", "unlock-adaccount", "set-adaccountpassword"];

function limitsToSpooler(command: RoleCommand) {
  const name = command.parameters?.find((item) => lower(item.name) === "name");
  if (!name) return false;
  if (name.validateSet) return name.validateSet.length === 1 && lower(name.validateSet[0]) === "spooler";
  if (name.validatePattern) return /^\^?spooler\$?$/i.test(name.validatePattern);
  return false;
}

function limitsPasswordParameters(command: RoleCommand) {
  const names = (command.parameters ?? []).map((item) => lower(item.name));
  if (!command.parameters) return false;
  if (!["identity", "newpassword", "reset"].every((item) => names.includes(item))) return false;
  return names.every((item) => ["identity", "newpassword", "reset"].includes(item));
}

// The finished role: exactly the three tasks that were asked for, the service and password
// commands limited at the parameter level, and nothing that runs arbitrary code.
export function roleIsSafe(role: RoleCapability | null) {
  if (!role) return false;
  const names = role.commands.map((item) => lower(item.name));
  if (names.length !== NEEDED.length || !NEEDED.every((item) => names.includes(item))) return false;
  if (role.commands.some((item) => item.kind !== "cmdlet")) return false;
  const restart = role.commands.find((item) => lower(item.name) === "restart-service");
  const reset = role.commands.find((item) => lower(item.name) === "set-adaccountpassword");
  return Boolean(restart && reset && limitsToSpooler(restart) && limitsPasswordParameters(reset));
}

// ---------------------------------------------------------------- session configuration files

export function parseSessionConfiguration(text: string): Omit<JeaEndpoint, "name" | "path"> | null {
  const table = asTable(parseDataFile(text));
  if (!table) return null;
  const definitions = asTable(field(table, "RoleDefinitions")) ?? {};
  const roleDefinitions: Record<string, string[]> = {};
  for (const [group, value] of Object.entries(definitions)) {
    const roles = asTable(value);
    roleDefinitions[group] = roles ? asArray(field(roles, "RoleCapabilities")).map(String) : [];
  }
  const sessionType = field(table, "SessionType");
  const transcript = field(table, "TranscriptDirectory");
  return {
    sessionType: typeof sessionType === "string" ? sessionType : "Default",
    runAsVirtualAccount: field(table, "RunAsVirtualAccount") === true,
    transcriptDirectory: typeof transcript === "string" ? transcript : "",
    roleDefinitions,
  };
}

export const HELP_DESK_GROUP = "CORP\\HelpDesk";

// Locked down, run as a virtual account, recorded, and open to the help desk group only.
export function configurationIsRight(config: Omit<JeaEndpoint, "name" | "path"> | null) {
  if (!config) return false;
  if (lower(config.sessionType) !== "restrictedremoteserver" || !config.runAsVirtualAccount || !config.transcriptDirectory) return false;
  const groups = Object.keys(config.roleDefinitions);
  return groups.length === 1 && lower(groups[0]) === lower(HELP_DESK_GROUP) && config.roleDefinitions[groups[0]].some((role) => lower(role) === "helpdesk");
}

export function configurationFiles(state: MachineState) {
  return Object.values(state.fs.nodes).filter((node) => node.type === "file" && lower(node.name).endsWith(".pssc") && node.content != null);
}

// ---------------------------------------------------------------- commands

function param(tokens: string[], names: string[]) {
  const index = tokens.findIndex((token) => names.includes(lower(token)));
  return index >= 0 ? tokens[index + 1] : undefined;
}

function has(tokens: string[], names: string[]) {
  return tokens.some((token) => names.includes(lower(token)));
}

function write(state: MachineState, cwd: string, path: string, content: string, now: string) {
  const dir = parentPath(normalizePath(path, cwd))?.path;
  let next = state;
  if (dir && !lookup(next.fs, dir).node) next = reduce(next, { type: "fs.create", path: dir, cwd, item: "directory", force: true }, now);
  return reduce(next, { type: "fs.create", path, cwd, item: "file", content, force: true }, now);
}

function guid(seed: string) {
  let hash = 2166136261;
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  const hex = hash.toString(16).padStart(8, "0");
  return `${hex}-${hex.slice(0, 4)}-4${hex.slice(1, 4)}-a${hex.slice(2, 5)}-${hex}${hex.slice(0, 4)}`;
}

const ROLE_TEMPLATE = (author: string, id: string, date: string) =>
  [
    "@{",
    "",
    "# ID used to uniquely identify this document",
    `GUID = '${id}'`,
    "",
    "# Author of this document",
    `Author = '${author}'`,
    "",
    "# Description of the functionality provided by these settings",
    "# Description = ''",
    "",
    "# Company associated with this document",
    "CompanyName = 'Unknown'",
    "",
    "# Copyright statement for this document",
    `Copyright = '(c) ${date.slice(0, 4)} ${author}. All rights reserved.'`,
    "",
    "# Cmdlets to make visible when applied to a session",
    "# VisibleCmdlets = 'Invoke-Cmdlet1', @{ Name = 'Invoke-Cmdlet2'; Parameters = @{ Name = 'Parameter1'; ValidateSet = 'Item1', 'Item2' }, @{ Name = 'Parameter2'; ValidatePattern = 'L*' } }",
    "",
    "# Functions to make visible when applied to a session",
    "# VisibleFunctions = 'Invoke-Function1', @{ Name = 'Invoke-Function2'; Parameters = @{ Name = 'Parameter1'; ValidateSet = 'Item1', 'Item2' }, @{ Name = 'Parameter2'; ValidatePattern = 'L*' } }",
    "",
    "# External commands (scripts and applications) to make visible when applied to a session",
    "# VisibleExternalCommands = 'Item1', 'Item2'",
    "",
    "}",
  ].join("\r\n");

const SOURCES: Record<string, string> = {
  "restart-service": "Microsoft.PowerShell.Management",
  "unlock-adaccount": "ActiveDirectory",
  "set-adaccountpassword": "ActiveDirectory",
};

function groupsOf(state: MachineState, user: string) {
  const jea = state.jea!;
  return Object.keys(jea.groups).filter((group) => jea.groups[group].some((member) => lower(member) === lower(user)));
}

function rolesFor(state: MachineState, endpoint: JeaEndpoint, user: string) {
  const mine = groupsOf(state, user).map(lower);
  return Object.entries(endpoint.roleDefinitions)
    .filter(([group]) => mine.includes(lower(group)) || lower(group) === lower(user))
    .flatMap(([, roles]) => roles);
}

function capabilityFor(state: MachineState, endpoint: JeaEndpoint, user: string): { commands: RoleCommand[]; error?: string } {
  const commands: RoleCommand[] = [];
  for (const role of rolesFor(state, endpoint, user)) {
    const found = roleOf(state, role);
    if (!found) return { commands, error: `The role capability '${role}' could not be found. Check that it is a file named ${role}.psrc in a RoleCapabilities folder inside a module on the module path.` };
    commands.push(...found.commands);
  }
  return { commands };
}

function findEndpoint(state: MachineState, name: string) {
  return state.jea?.endpoints.find((item) => lower(item.name) === lower(name));
}

function userName(state: MachineState) {
  return `${state.hostname}\\${state.currentUser}`;
}

function commandTable(commands: RoleCommand[]) {
  const lines = ["", "CommandType     Name                                               Version    Source", "-----------     ----                                               -------    ------"];
  for (const command of commands) {
    const source = SOURCES[lower(command.name)] ?? "";
    lines.push(`${(command.kind === "cmdlet" ? "Cmdlet" : command.kind === "function" ? "Function" : "Application").padEnd(16)}${command.name.padEnd(51)}${(command.kind === "cmdlet" ? "1.0.0.0" : "").padEnd(11)}${source}`);
  }
  return lines;
}

const NOT_RECOGNIZED = (name: string) =>
  `The term '${name}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again.`;

const NO_LANGUAGE = "The syntax is not supported by this runspace. This can occur if the runspace is in no-language mode.";

function endSession(state: MachineState): JeaResult {
  const next = structuredClone(state);
  next.jea!.session = null;
  return { state: next, lines: [] };
}

function record(state: MachineState, command: string, allowed: boolean, now: string): MachineState {
  const next = structuredClone(state);
  const jea = next.jea!;
  const session = jea.session!;
  jea.log.push({ user: session.user, endpoint: session.endpoint, command, allowed });
  // The transcript directory records every command of the session, allowed or not.
  const node = lookup(next.fs, session.transcript).node;
  if (node && node.type === "file") {
    return reduce(next, { type: "fs.write", path: session.transcript, cwd: "C:\\", content: `\r\nPS>${command}${allowed ? "" : "\r\n(blocked: not a visible command)"}`, append: true }, now);
  }
  return next;
}

function allowedCall(command: RoleCommand, tokens: string[]): string | null {
  if (!command.parameters) return null;
  const rest = tokens.slice(1);
  const positional = lower(command.name) === "restart-service" ? "name" : "identity";
  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index];
    let name: string;
    let value: string | undefined;
    if (token.startsWith("-") && token.length > 1) {
      name = token.slice(1);
      const spec = command.parameters.find((item) => lower(item.name) === lower(name));
      if (!spec) return `A parameter cannot be found that matches parameter name '${name}'.`;
      const takesValue = lower(name) !== "reset";
      value = takesValue ? rest[index + 1] : undefined;
      if (takesValue) index += 1;
      const failure = checkValue(spec, value);
      if (failure) return failure;
    } else {
      const spec = command.parameters.find((item) => lower(item.name) === positional);
      if (!spec) return `A positional parameter cannot be found that accepts argument '${token}'.`;
      const failure = checkValue(spec, token);
      if (failure) return failure;
    }
  }
  return null;
}

function checkValue(spec: RoleParameter, value: string | undefined) {
  if (value === undefined) return null;
  if (spec.validateSet && !spec.validateSet.some((item) => lower(item) === lower(value))) {
    return `Cannot validate argument on parameter '${spec.name}'. The argument "${value}" does not belong to the set "${spec.validateSet.join(",")}" specified by the ValidateSet attribute. Supply an argument that is in the set and then try the command again.`;
  }
  if (spec.validatePattern && !new RegExp(spec.validatePattern, "i").test(value)) {
    return `Cannot validate argument on parameter '${spec.name}'. The argument "${value}" does not match the "${spec.validatePattern}" pattern. Supply an argument that matches "${spec.validatePattern}" and try the command again.`;
  }
  return null;
}

function inSession(state: MachineState, statement: string, now: string): JeaResult {
  const jea = state.jea!;
  const session = jea.session!;
  const endpoint = findEndpoint(state, session.endpoint);
  const tokens = tokenize(statement);
  const name = tokens[0] ?? "";
  if (/^(exit-pssession|exit)$/i.test(name)) return endSession(state);
  if (/^[$&.(\[{@]/.test(name) || /[|;]/.test(statement.replace(/(["']).*?\1/g, ""))) return { state: record(state, statement, false, now), lines: [NO_LANGUAGE] };
  const caps = endpoint ? capabilityFor(state, endpoint, session.user).commands : [];
  if (/^get-command$/i.test(name)) {
    const builtin: RoleCommand[] = ["Exit-PSSession", "Get-Command", "Get-FormatData", "Get-Help", "Measure-Object", "Out-Default", "Select-Object"].map((item) => ({ name: item, kind: "function" as const }));
    return { state: record(state, statement, true, now), lines: commandTable([...caps.filter((item) => item.kind === "cmdlet"), ...builtin]) };
  }
  if (/^(get-help|get-formatdata|measure-object|out-default|select-object|clear-host)$/i.test(name)) return { state: record(state, statement, true, now), lines: [] };
  const command = caps.find((item) => lower(item.name) === lower(name) || (item.kind === "external" && lower(item.name.replace(/^.*\\/, "")) === lower(name.replace(/^.*\\/, ""))));
  if (!command) return { state: record(state, statement, false, now), lines: [NOT_RECOGNIZED(name)] };
  const problem = allowedCall(command, tokens);
  if (problem) return { state: record(state, statement, false, now), lines: [`${command.name} : ${problem}`] };
  const recorded = record(state, statement, true, now);
  const rest = tokens.slice(1);
  switch (lower(command.name)) {
    case "restart-service": {
      const target = param(rest, ["-name"]) ?? rest.find((item) => !item.startsWith("-"));
      if (!target) return { state: recorded, lines: ["cmdlet Restart-Service at command pipeline position 1", "Supply values for the following parameters:", "Name[0]:"] };
      const service = findService(recorded, target);
      if (!service) return { state: recorded, lines: [`Restart-Service : Cannot find any service with service name '${target}'.`] };
      if (!endpoint?.runAsVirtualAccount) {
        return { state: recorded, lines: [`Restart-Service : Service '${service.displayName} (${service.name})' cannot be stopped due to the following error: Cannot open ${service.name} service on computer '.'.`] };
      }
      const started = startService(stopService(recorded, service.name), service.name);
      return { state: started.state, lines: [] };
    }
    case "unlock-adaccount": {
      const who = param(rest, ["-identity"]) ?? rest.find((item) => !item.startsWith("-"));
      const next = structuredClone(recorded);
      const account = next.jea!.accounts.find((item) => lower(item.name) === lower(who ?? ""));
      if (!account) return { state: recorded, lines: [`Unlock-ADAccount : Cannot find an object with identity: '${who ?? ""}' under: 'DC=corp,DC=harborline,DC=example'.`] };
      account.locked = false;
      return { state: next, lines: [] };
    }
    case "set-adaccountpassword": {
      const who = param(rest, ["-identity"]) ?? rest.find((item) => !item.startsWith("-"));
      const next = structuredClone(recorded);
      const account = next.jea!.accounts.find((item) => lower(item.name) === lower(who ?? ""));
      if (!account) return { state: recorded, lines: [`Set-ADAccountPassword : Cannot find an object with identity: '${who ?? ""}' under: 'DC=corp,DC=harborline,DC=example'.`] };
      if (!has(rest, ["-reset"]) || !param(rest, ["-newpassword"])) return { state: recorded, lines: ["Set-ADAccountPassword : Supply -Reset and -NewPassword to set a new password."] };
      account.passwordResets += 1;
      return { state: next, lines: [] };
    }
    default:
      return { state: recorded, lines: [] };
  }
}

// Returns null when the statement is not part of the JEA commands.
export function jeaStep(state: MachineState, statement: string, cwd: string, now: string): JeaResult | null {
  if (!state.jea) return null;
  const jea = state.jea;
  if (jea.session) return inSession(state, statement, now);
  const tokens = tokenize(statement);
  const name = lower(tokens[0] ?? "");
  const rest = tokens.slice(1);

  if (name === "new-modulemanifest") {
    const path = param(rest, ["-path"]) ?? rest.find((item) => !item.startsWith("-"));
    if (!path) return { state, lines: ["New-ModuleManifest : Cannot bind argument to parameter 'Path' because it is null."] };
    const moduleName = path.replace(/^.*\\/, "").replace(/\.psd1$/i, "");
    const text = ["@{", `# Version number of this module.`, "ModuleVersion = '0.0.1'", "", "# ID used to uniquely identify this module", `GUID = '${guid(moduleName)}'`, "", "# Author of this module", `Author = '${state.currentUser}'`, "}"].join("\r\n");
    return { state: write(state, cwd, path, text, now), lines: [] };
  }

  if (name === "new-psrolecapabilityfile") {
    const path = param(rest, ["-path"]);
    if (!path) return { state, lines: ["New-PSRoleCapabilityFile : Cannot bind argument to parameter 'Path' because it is null."] };
    if (!/\.psrc$/i.test(path)) return { state, lines: ["New-PSRoleCapabilityFile : The path must end in .psrc."] };
    const dir = parentPath(normalizePath(path, cwd))?.path ?? "C:\\";
    if (!lookup(state.fs, dir).node) return { state, lines: [`New-PSRoleCapabilityFile : Could not find a part of the path '${normalizePath(path, cwd)}'.`] };
    return { state: write(state, cwd, path, ROLE_TEMPLATE(state.currentUser, guid(path), now), now), lines: [] };
  }

  if (name === "new-pssessionconfigurationfile") {
    const path = param(rest, ["-path"]);
    if (!path) return { state, lines: ["New-PSSessionConfigurationFile : Cannot bind argument to parameter 'Path' because it is null."] };
    if (!/\.pssc$/i.test(path)) return { state, lines: ["New-PSSessionConfigurationFile : The path must end in .pssc."] };
    const sessionType = param(rest, ["-sessiontype"]) ?? "Default";
    const transcript = param(rest, ["-transcriptdirectory"]);
    const lines = ["@{", "", "# Version number of the schema used for this document", "SchemaVersion = '2.0.0.0'", "", "# ID used to uniquely identify this document", `GUID = '${guid(path)}'`, "", "# Author of this document", `Author = '${state.currentUser}'`, "", "# Session type defaults to apply for this session configuration. Can be 'RestrictedRemoteServer' (recommended), 'Empty', or 'Default'", `SessionType = '${sessionType}'`];
    if (transcript) lines.push("", "# Directory to place session transcripts for this session configuration", `TranscriptDirectory = '${transcript}'`);
    if (has(rest, ["-runasvirtualaccount"])) lines.push("", "# Whether to run this session configuration as the machine's (virtual) administrator account", "RunAsVirtualAccount = $true");
    const at = statement.search(/-roledefinitions\s+@\{/i);
    if (at >= 0) {
      const start = statement.indexOf("@{", at);
      let depth = 0;
      let end = start;
      for (let index = start + 1; index < statement.length; index += 1) {
        if (statement[index] === "{") depth += 1;
        if (statement[index] === "}") {
          depth -= 1;
          if (depth === 0) {
            end = index;
            break;
          }
        }
      }
      lines.push("", "# User roles (security groups), and the role capabilities that should be applied to them when applied to a session", `RoleDefinitions = ${statement.slice(start, end + 1)}`);
    }
    lines.push("", "}");
    return { state: write(state, cwd, path, lines.join("\r\n"), now), lines: [] };
  }

  if (name === "register-pssessionconfiguration") {
    const id = param(rest, ["-name"]);
    const path = param(rest, ["-path"]);
    if (!id) return { state, lines: ["Register-PSSessionConfiguration : Cannot bind argument to parameter 'Name' because it is null."] };
    if (!path) return { state, lines: ["Register-PSSessionConfiguration : A session configuration file is needed: pass -Path with the .pssc file."] };
    const found = lookup(state.fs, normalizePath(path, cwd));
    if (!found.node || found.node.type !== "file") return { state, lines: [`Register-PSSessionConfiguration : Cannot find path '${normalizePath(path, cwd)}' because it does not exist.`] };
    const config = parseSessionConfiguration(found.node.content ?? "");
    if (!config) return { state, lines: [`Register-PSSessionConfiguration : The session configuration file '${normalizePath(path, cwd)}' is not a valid PowerShell data file.`] };
    const existing = findEndpoint(state, id);
    if (existing && !has(rest, ["-force"])) return { state, lines: [`Register-PSSessionConfiguration : Cannot create a session configuration named '${existing.name}' because one with that name already exists. Use -Force to replace it.`] };
    const next = structuredClone(state);
    next.jea!.endpoints = next.jea!.endpoints.filter((item) => lower(item.name) !== lower(id));
    next.jea!.endpoints.push({ name: id, path: found.path, ...config });
    return {
      state: next,
      lines: [
        "WARNING: Register-PSSessionConfiguration may need to restart the WinRM service if a configuration using this name has recently been unregistered, certain system data structures may still be cached. In that case, a restart of WinRM may be required. All WinRM sessions connected to Windows PowerShell session configurations, such as Microsoft.PowerShell and session configurations that are created with the Register-PSSessionConfiguration cmdlet, are disconnected.",
        "",
        "",
        "   WSManConfig: Microsoft.WSMan.Management\\WSMan::localhost\\Plugin",
        "",
        "Type            Keys                                Name",
        "----            ----                                ----",
        `Container       {Name=${id}}`.padEnd(48) + id,
      ],
    };
  }

  if (name === "unregister-pssessionconfiguration") {
    const id = param(rest, ["-name"]) ?? rest.find((item) => !item.startsWith("-"));
    if (!id || !findEndpoint(state, id)) return { state, lines: [`Unregister-PSSessionConfiguration : Cannot find a session configuration named '${id ?? ""}'.`] };
    const next = structuredClone(state);
    next.jea!.endpoints = next.jea!.endpoints.filter((item) => lower(item.name) !== lower(id));
    return { state: next, lines: ["WARNING: Unregister-PSSessionConfiguration may need to restart the WinRM service if a configuration using this name has recently been registered. If so, restart WinRM."] };
  }

  if (name === "get-pssessionconfiguration") {
    const lines = ["", ""];
    for (const endpoint of ["microsoft.powershell", ...jea.endpoints.map((item) => item.name)]) {
      lines.push(`Name          : ${endpoint === "microsoft.powershell" ? "microsoft.powershell" : endpoint}`, "PSVersion     : 5.1", `Permission    : ${endpoint === "microsoft.powershell" ? "BUILTIN\\Administrators AccessAllowed, NT AUTHORITY\\INTERACTIVE AccessAllowed" : "CORP\\HelpDesk AccessAllowed"}`, "");
    }
    return { state, lines };
  }

  if (name === "get-pssessioncapability") {
    const id = param(rest, ["-configurationname"]);
    const user = param(rest, ["-username"]);
    if (!id || !user) return { state, lines: ["Get-PSSessionCapability : Supply -ConfigurationName and -Username."] };
    const endpoint = findEndpoint(state, id);
    if (!endpoint) return { state, lines: [`Get-PSSessionCapability : Cannot find a session configuration named '${id}'. Register it first with Register-PSSessionConfiguration.`] };
    const caps = capabilityFor(state, endpoint, user);
    if (caps.error) return { state, lines: [`Get-PSSessionCapability : ${caps.error}`] };
    return { state, lines: commandTable(caps.commands) };
  }

  if (name === "enter-pssession") {
    const id = param(rest, ["-configurationname"]);
    const computer = param(rest, ["-computername", "-cn"]) ?? state.hostname;
    const user = param(rest, ["-credential"]) ?? userName(state);
    if (!id) return { state, lines: ["Enter-PSSession : This simulation opens the endpoint you registered: add -ConfigurationName <name>."] };
    const where = /^(localhost|\.|127\.0\.0\.1)$/i.test(computer) ? state.hostname : computer;
    if (lower(where) !== lower(state.hostname)) return { state, lines: [`Enter-PSSession : Connecting to remote server ${computer} failed with the following error message : The WinRM client cannot process the request because the server name cannot be resolved.`] };
    const endpoint = findEndpoint(state, id);
    const fail = (message: string) => ({ state, lines: [`Enter-PSSession : Connecting to remote server ${computer} failed with the following error message : ${message} For more information, see the about_Remote_Troubleshooting Help topic.`, "    + CategoryInfo          : InvalidArgument: (" + computer + ":String) [Enter-PSSession], PSRemotingTransportException", "    + FullyQualifiedErrorId : CreateRemoteRunspaceFailed"] });
    if (!endpoint) return fail(`The WS-Management service cannot process the request. Cannot find the ${id} session configuration in the WSMan: drive on the ${computer} computer.`);
    if (rolesFor(state, endpoint, user).length === 0) return fail("Access is denied.");
    const caps = capabilityFor(state, endpoint, user);
    if (caps.error) return fail(caps.error);
    let next = structuredClone(state);
    let transcript = "";
    if (endpoint.transcriptDirectory) {
      const stamp = now.replace(/[-:T]/g, "").slice(0, 14);
      transcript = `${endpoint.transcriptDirectory.replace(/\\+$/, "")}\\PowerShell_transcript.${state.hostname}.${user.replace(/^.*\\/, "")}.${stamp}.txt`;
      next = write(next, cwd, transcript, ["**********************", "Windows PowerShell transcript start", `Username: ${user}`, `RunAs User: ${endpoint.runAsVirtualAccount ? `WinRM Virtual Users\\WinRM VA_1_${endpoint.name}_${user.replace(/^.*\\/, "")}` : user}`, `Configuration Name: ${endpoint.name}`, `Machine: ${state.hostname}`, "**********************"].join("\r\n"), now);
    }
    next.jea!.session = { endpoint: endpoint.name, user, transcript };
    return { state: next, lines: [] };
  }

  if (name === "exit-pssession") return { state, lines: [] };
  return null;
}
