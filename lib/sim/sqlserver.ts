import { lookup } from "./fs";
import { normalizeRemoteAddress } from "./remoting";
import { tokenize } from "./parse";
import { findService } from "./services";
import {
  AGENT_SERVICE,
  defaultDirectory,
  ENGINE_SERVICE,
  ensureDir,
  eq,
  findAccount,
  isRetentionScript,
  runRetention,
  SESSION_USER,
  SQL_ROOT,
  VIRTUAL_AGENT,
  VIRTUAL_ENGINE,
} from "./sqlcommon";
import { runScript, sessionLogin } from "./tsql";
import type { SqlEvent } from "./tsql";
import type { MachineState, Service, SqlFirewallRule, SqlLogin, SqlState } from "./types";

// SQL Server on one server: setup.exe from the install media (install and uninstall), sqlcmd and Invoke-Sqlcmd, the
// firewall rule cmdlets for the SQL port, the Win32_Service listing and the backup retention script. The Transact-SQL
// itself is in tsql.ts. There is no SQL Server Configuration Manager, no SSMS and no interactive sqlcmd prompt. Only
// machines with state.sql use it.

export type SqlResult = { state: MachineState; lines: string[] };

const SETUP_BANNER = ["Microsoft (R) SQL Server 2022 16.00.1000.06", "Copyright (c) Microsoft Corporation.  All rights reserved.", ""];
const FEATURES = ["SQLENGINE", "REPLICATION", "FULLTEXT", "DQ", "AS", "IS", "RS"];
const VIRTUAL = /^nt service\\/i;

export function defaultSql(): SqlState {
  return {
    directory: defaultDirectory(),
    install: null,
    logins: [],
    databases: [],
    jobs: [],
    // A rule someone opened for the vendor's trial: the SQL port, open to every address.
    firewall: [{ displayName: "SQL Server 1433", direction: "Inbound", protocol: "TCP", localPort: "1433", remoteAddress: "Any", action: "Allow", enabled: true }],
    config: { showAdvanced: false, maxMemoryMb: 2147483647 },
    verified: [],
    restores: [],
    retentionRuns: [],
    seeds: [],
  };
}

export function sqlInstalled(state: MachineState) {
  return Boolean(state.sql?.install);
}

// ---- setup.exe ----

function parseSetup(text: string) {
  const map: Record<string, string[]> = {};
  const pattern = /(?:^|\s)\/([A-Za-z_]+)(?:=((?:"[^"]*"(?:\s+"[^"]*")*)|\S+))?/g;
  for (const match of text.replace(/\s*\^\s*$/gm, " ").matchAll(pattern)) {
    const raw = match[2];
    const values = raw ? (raw.includes('"') ? [...raw.matchAll(/"([^"]*)"/g)].map((item) => item[1]) : [raw]) : [];
    map[match[1].toUpperCase()] = values;
  }
  return map;
}

function setupFail(state: MachineState, messages: string[]): SqlResult {
  return { state, lines: [...SETUP_BANNER, "The following error occurred:", ...messages, "", "Error result: 1", "Setup did not complete. Fix the error and run setup again."] };
}

function serviceFor(name: string, displayName: string, account: string, startup: Service["startup"], running: boolean, depends?: string[]): Service {
  return {
    name,
    displayName,
    status: running ? "Running" : "Stopped",
    startup,
    binaryPath: name === ENGINE_SERVICE ? `"${SQL_ROOT}\\Binn\\sqlservr.exe" -sMSSQLSERVER` : `"C:\\Program Files\\Microsoft SQL Server\\160\\Shared\\sqlagent.exe"`,
    account,
    passwordOk: true,
    dependsOn: depends,
    exitCode: 0,
  };
}

function setup(state: MachineState, line: string): SqlResult {
  const sql = state.sql!;
  const args = parseSetup(line);
  const one = (key: string) => args[key]?.[0];
  if (!("Q" in args) && !("QS" in args) && !("QUIET" in args) && !("QUIETSIMPLE" in args)) {
    return { state, lines: [...SETUP_BANNER, "The SQL Server Setup wizard is not part of this simulation. Run setup.exe unattended: add /Q and the parameters from Lesson 1."] };
  }
  const action = (one("ACTION") ?? "").toLowerCase();
  if (!action) return setupFail(state, ["The setting 'ACTION' is not specified."]);
  if (action !== "install" && action !== "uninstall") return setupFail(state, [`The action '${one("ACTION")}' is not supported in this simulation. Use /ACTION=Install or /ACTION=Uninstall.`]);
  if (!("IACCEPTSQLSERVERLICENSETERMS" in args)) return setupFail(state, ["The /IACCEPTSQLSERVERLICENSETERMS parameter is required for unattended installations."]);
  const instance = one("INSTANCENAME");
  if (!instance) return setupFail(state, ["The setting 'INSTANCENAME' is not specified."]);
  if (!eq(instance, ENGINE_SERVICE)) return setupFail(state, [`This simulation installs the default instance only: use /INSTANCENAME=MSSQLSERVER (the vendor supports the default instance). '${instance}' is not available.`]);

  if (action === "uninstall") {
    if (!sql.install) return setupFail(state, ["The specified instance 'MSSQLSERVER' was not found. No SQL Server instance is installed."]);
    const next = structuredClone(state);
    next.services = next.services.filter((service) => ![ENGINE_SERVICE, AGENT_SERVICE].includes(service.name.toUpperCase()));
    next.sql!.install = null;
    next.sql!.logins = [];
    next.sql!.databases = [];
    next.sql!.jobs = [];
    next.sql!.verified = [];
    return { state: next, lines: [...SETUP_BANNER, "Uninstalled instance MSSQLSERVER.", "Final result: Passed", ""] };
  }

  if (sql.install) return setupFail(state, ["The instance name 'MSSQLSERVER' is already in use. Remove the instance first (/ACTION=Uninstall) or change the existing one."]);
  const featureText = one("FEATURES");
  if (!featureText) return setupFail(state, ["The setting 'FEATURES' is not specified."]);
  const features = featureText.split(",").map((item) => item.trim().toUpperCase()).filter(Boolean);
  const unknown = features.find((item) => !FEATURES.includes(item));
  if (unknown) return setupFail(state, [`The feature '${unknown}' is not valid. Valid features are ${FEATURES.join(", ")}.`]);
  if (!features.includes("SQLENGINE")) return setupFail(state, ["This simulation installs the database engine: include SQLENGINE in /FEATURES."]);
  const sysadmins = args.SQLSYSADMINACCOUNTS ?? [];
  if (sysadmins.length === 0) return setupFail(state, ["The setting 'SQLSYSADMINACCOUNTS' is not specified."]);
  for (const name of sysadmins) {
    if (!findAccount(sql, name)) return setupFail(state, [`The account '${name}' could not be found. Name an Active Directory user or group as DOMAIN\\name.`]);
  }
  const mixed = (one("SECURITYMODE") ?? "").toUpperCase() === "SQL";
  if (one("SECURITYMODE") && !mixed) return setupFail(state, [`The security mode '${one("SECURITYMODE")}' is not valid. Leave /SECURITYMODE out for Windows authentication only, or use /SECURITYMODE=SQL for mixed mode.`]);
  if (mixed && !one("SAPWD")) return setupFail(state, ["The /SAPWD parameter is required when /SECURITYMODE=SQL is used."]);

  const engine = one("SQLSVCACCOUNT") ?? VIRTUAL_ENGINE;
  const agent = one("AGTSVCACCOUNT") ?? VIRTUAL_AGENT;
  for (const [account, passwordKey, label] of [[engine, "SQLSVCPASSWORD", "SQLSVCACCOUNT"], [agent, "AGTSVCPASSWORD", "AGTSVCACCOUNT"]] as const) {
    if (VIRTUAL.test(account) || /^nt authority\\(system|network service|local service)$/i.test(account)) continue;
    const found = findAccount(sql, account);
    if (!found || found.kind === "group") return setupFail(state, [`The account '${account}' given in ${label} is not a valid service account. Use a gMSA or a domain user as DOMAIN\\name.`]);
    if (found.kind === "user" && !one(passwordKey)) return setupFail(state, [`The setting '${passwordKey}' is not specified. A domain user account needs a password; a gMSA (an account ending in $) does not.`]);
  }
  const startup = (one("AGTSVCSTARTUPTYPE") ?? "Manual").toLowerCase();
  const agentStartup: Service["startup"] = startup === "automatic" ? "Automatic" : startup === "disabled" ? "Disabled" : "Manual";
  const dataDir = (one("SQLUSERDBDIR") ?? `${SQL_ROOT}\\DATA`).replace(/\\+$/, "");
  const logDir = (one("SQLUSERDBLOGDIR") ?? dataDir).replace(/\\+$/, "");
  const backupDir = (one("SQLBACKUPDIR") ?? `${SQL_ROOT}\\Backup`).replace(/\\+$/, "");

  const next = structuredClone(state);
  for (const dir of [dataDir, logDir, backupDir]) {
    if (!ensureDir(next, dir)) return setupFail(state, [`The folder '${dir}' is on a drive that does not exist.`]);
  }
  const target = next.sql!;
  const tcp = one("TCPENABLED") !== "0";
  target.install = { features, mixedMode: mixed, tcp, sysadmins: [...sysadmins], svcAccount: engine, agentAccount: agent, dataDir, logDir, backupDir };
  const login = (name: string, kind: SqlLogin["kind"], roles: string[], disabled = false): SqlLogin => ({ name, kind, disabled, roles });
  target.logins = [
    login("sa", "sql", ["sysadmin"], !mixed),
    login(VIRTUAL_ENGINE, "service", ["sysadmin"]),
    login(VIRTUAL_AGENT, "service", ["sysadmin"]),
    ...sysadmins.map((name) => {
      const account = findAccount(sql, name)!;
      return login(account.name, account.kind === "group" ? "group" : "windows", ["sysadmin"]);
    }),
  ];
  next.services.push(
    serviceFor(ENGINE_SERVICE, "SQL Server (MSSQLSERVER)", engine, "Automatic", true),
    serviceFor(AGENT_SERVICE, "SQL Server Agent (MSSQLSERVER)", agent, agentStartup, agentStartup === "Automatic", [ENGINE_SERVICE]),
  );
  return {
    state: next,
    lines: [
      ...SETUP_BANNER,
      `Installed instance MSSQLSERVER (${features.join(", ")}).`,
      `Authentication: ${mixed ? "Windows and SQL Server (mixed mode)" : "Windows only"}. Sysadmin: ${sysadmins.join(", ")}.`,
      "Summary log: C:\\Program Files\\Microsoft SQL Server\\160\\Setup Bootstrap\\Log\\Summary.txt",
      "Final result: Passed",
      "",
    ],
  };
}

// ---- sqlcmd and Invoke-Sqlcmd ----

const SQLCMD_NETWORK = [
  "Sqlcmd: Error: Microsoft ODBC Driver 17 for SQL Server : Named Pipes Provider: Could not open a connection to SQL Server [2]. .",
  "Sqlcmd: Error: Microsoft ODBC Driver 17 for SQL Server : Login timeout expired.",
  "Sqlcmd: Error: Microsoft ODBC Driver 17 for SQL Server : A network-related or instance-specific error has occurred while establishing a connection to SQL Server. Server is not found or not accessible. Check if instance name is correct and if SQL Server is configured to allow remote connections. For more information see SQL Server Books Online..",
];
const PS_NETWORK = "Invoke-Sqlcmd : A network-related or instance-specific error occurred while establishing a connection to SQL Server. The server was not found or was not accessible. Verify that the instance name is correct and that SQL Server is configured to allow remote connections. (provider: Named Pipes Provider, error: 40 - Could not open a connection to SQL Server)";

function localServer(state: MachineState, server: string | undefined) {
  if (!server) return true;
  const name = server.replace(/^tcp:/i, "").split(",")[0].toLowerCase();
  return [".", "(local)", "localhost", state.hostname.toLowerCase(), "127.0.0.1"].includes(name);
}

// Returns the lines to show when the connection fails, or null when it works.
function connectError(state: MachineState, server: string | undefined, user: string | undefined, ps: boolean): string[] | null {
  const sql = state.sql!;
  const network = ps ? [PS_NETWORK] : SQLCMD_NETWORK;
  if (!localServer(state, server) || /\\/.test(server ?? "")) return network;
  const engine = findService(state, ENGINE_SERVICE);
  if (!sql.install || engine?.status !== "Running") return network;
  if (user) {
    const login = sql.logins.find((item) => item.kind === "sql" && eq(item.name, user));
    if (!login || login.disabled || !sql.install.mixedMode) return [ps ? `Invoke-Sqlcmd : Login failed for user '${user}'.` : `Sqlcmd: Error: Microsoft ODBC Driver 17 for SQL Server : Login failed for user '${user}'.`];
    return [ps ? "Invoke-Sqlcmd : SQL logins are not part of this simulation. Connect with Windows authentication (-E)." : "Sqlcmd: Error: SQL logins are not part of this simulation. Connect with Windows authentication (-E)."];
  }
  if (!sessionLogin(sql)) return [ps ? `Invoke-Sqlcmd : Login failed for user '${SESSION_USER}'.` : `Sqlcmd: Error: Microsoft ODBC Driver 17 for SQL Server : Login failed for user '${SESSION_USER}'.`];
  return null;
}

function formatColumns(columns: string[], rows: string[][]) {
  const cells = rows.map((row) => row.map((cell) => cell.split("\n")));
  const widths = columns.map((column, index) => Math.max(column.length, ...cells.map((row) => Math.max(...row[index].map((part) => part.length)))));
  return { widths, cells };
}

function sqlcmdLines(events: SqlEvent[], server: string): string[] {
  const out: string[] = [];
  for (const event of events) {
    if (event.kind === "info") out.push(event.text);
    else if (event.kind === "error") out.push(`Msg ${event.number}, Level ${event.level}, State 1, Server ${server}, Line 1`, event.message);
    else {
      const { widths, cells } = formatColumns(event.columns, event.rows);
      out.push(event.columns.map((column, index) => column.padEnd(widths[index])).join(" ").trimEnd());
      out.push(widths.map((width) => "-".repeat(width)).join(" "));
      for (const row of cells) {
        const height = Math.max(...row.map((cell) => cell.length));
        for (let line = 0; line < height; line += 1) out.push(row.map((cell, index) => (cell[line] ?? "").padEnd(widths[index])).join(" ").trimEnd());
      }
      out.push("", `(${event.rows.length} rows affected)`);
    }
    if (event.kind !== "info") out.push("");
  }
  return out;
}

function psLines(events: SqlEvent[]): string[] {
  const out: string[] = [];
  for (const event of events) {
    if (event.kind === "error") {
      out.push(`Invoke-Sqlcmd : ${event.message}`);
      break;
    }
    if (event.kind !== "rows") continue;
    const { widths, cells } = formatColumns(event.columns, event.rows);
    out.push("", event.columns.map((column, index) => column.padEnd(widths[index])).join(" ").trimEnd(), widths.map((width) => "-".repeat(width)).join(" "));
    for (const row of cells) out.push(row.map((cell, index) => (cell[0] ?? "").padEnd(widths[index])).join(" ").trimEnd());
    out.push("");
  }
  return out;
}

function readScript(state: MachineState, path: string): string | null {
  const node = lookup(state.fs, path).node;
  return node && node.type === "file" ? (node.content ?? "") : null;
}

function sqlcmd(state: MachineState, words: string[], nowIso: string): SqlResult {
  let server: string | undefined;
  let user: string | undefined;
  let query: string | undefined;
  let input: string | undefined;
  let db = "master";
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    const next = () => words[(index += 1)];
    if (/^-S$/.test(word)) server = next();
    else if (/^-U$/.test(word)) user = next();
    else if (/^-P$/.test(word)) next();
    else if (/^-[Qq]$/.test(word)) query = next();
    else if (/^-i$/i.test(word)) input = next();
    else if (/^-d$/.test(word)) db = next() ?? "master";
    else if (/^-[Ee]$/.test(word)) continue;
  }
  const error = connectError(state, server, user, false);
  if (error) return { state, lines: error };
  if (query === undefined && input === undefined) {
    return { state, lines: ["The simulation runs sqlcmd one command at a time. Use -Q \"<query>\" or -i <file.sql>; there is no interactive 1> prompt."] };
  }
  let script = query ?? "";
  if (input !== undefined) {
    const file = readScript(state, input);
    if (file === null) return { state, lines: [`Sqlcmd: Error: Microsoft ODBC Driver 17 for SQL Server : Cannot open input file ${input}. The file may not exist.`] };
    script = file;
  }
  const target = state.sql!.databases.find((item) => eq(item.name, db));
  if (!target && !["master", "tempdb", "model", "msdb"].includes(db.toLowerCase())) {
    return { state, lines: [`Sqlcmd: Error: Microsoft ODBC Driver 17 for SQL Server : Cannot open database "${db}" requested by the login. The login failed.`, `Sqlcmd: Error: Microsoft ODBC Driver 17 for SQL Server : Login failed for user '${sessionLogin(state.sql!)?.name ?? SESSION_USER}'.`] };
  }
  const result = runScript(state, script, target?.name ?? db.toLowerCase(), nowIso);
  return { state: result.state, lines: sqlcmdLines(result.events, state.hostname) };
}

function invokeSqlcmd(state: MachineState, line: string, nowIso: string): SqlResult {
  const words = tokenize(line).slice(1);
  const named = (...names: string[]) => {
    for (let index = 0; index < words.length; index += 1) {
      if (names.some((name) => `-${name}`.toLowerCase() === words[index].toLowerCase())) return words[index + 1];
    }
    return undefined;
  };
  const server = named("ServerInstance", "S");
  const query = named("Query", "Q") ?? (words[0] && !words[0].startsWith("-") ? words[0] : undefined);
  const inputFile = named("InputFile", "i");
  const db = named("Database", "d") ?? "master";
  const user = named("Username", "U");
  const error = connectError(state, server, user, true);
  if (error) return { state, lines: error };
  if (!query && !inputFile) return { state, lines: ["Invoke-Sqlcmd : Cannot process command because of one or more missing mandatory parameters: Query."] };
  let script = query ?? "";
  if (inputFile) {
    const file = readScript(state, inputFile);
    if (file === null) return { state, lines: [`Invoke-Sqlcmd : Cannot find path '${inputFile}' because it does not exist.`] };
    script = file;
  }
  const target = state.sql!.databases.find((item) => eq(item.name, db));
  if (!target && !["master", "tempdb", "model", "msdb"].includes(db.toLowerCase())) return { state, lines: [`Invoke-Sqlcmd : Cannot open database "${db}" requested by the login. The login failed.`] };
  const result = runScript(state, script, target?.name ?? db.toLowerCase(), nowIso);
  return { state: result.state, lines: psLines(result.events) };
}

// ---- firewall rules ----

function psParams(line: string) {
  const words = tokenize(line);
  const named: Record<string, string> = {};
  for (let index = 1; index < words.length; index += 1) {
    const word = words[index];
    if (word.startsWith("-") && !/^-\d/.test(word)) {
      const next = words[index + 1];
      if (next !== undefined && !next.startsWith("-")) {
        named[word.slice(1).toLowerCase()] = next;
        index += 1;
      } else named[word.slice(1).toLowerCase()] = "";
    }
  }
  return named;
}

function ruleLines(rule: SqlFirewallRule) {
  return [
    "",
    `Name                  : {${rule.displayName.replace(/\s+/g, "-").toLowerCase()}}`,
    `DisplayName           : ${rule.displayName}`,
    "Description           : ",
    "DisplayGroup          : ",
    `Enabled               : ${rule.enabled ? "True" : "False"}`,
    "Profile               : Any",
    `Direction             : ${rule.direction}`,
    `Action                : ${rule.action}`,
    "PrimaryStatus         : OK",
    "Status                : The rule was parsed successfully from the store. (65536)",
    "",
  ];
}

function firewall(state: MachineState, line: string): SqlResult | null {
  const stages = line.split(/\s*\|\s*/);
  const head = tokenize(stages[0])[0]?.toLowerCase() ?? "";
  if (!["new-netfirewallrule", "get-netfirewallrule", "set-netfirewallrule", "remove-netfirewallrule", "enable-netfirewallrule", "disable-netfirewallrule"].includes(head)) return null;
  const params = psParams(stages[0]);
  const name = params.displayname ?? params.name;
  if (head !== "new-netfirewallrule" && !name) return null;
  if (params.displaygroup !== undefined) return null;
  const next = structuredClone(state);
  const rules = next.sql!.firewall;
  const find = (wanted: string) => {
    const pattern = new RegExp(`^${wanted.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`, "i");
    return rules.filter((rule) => pattern.test(rule.displayName));
  };
  const missing = (label: string, wanted: string) => ({ state, lines: [`${label} : No MSFT_NetFirewallRule objects found with property 'DisplayName' equal to '${wanted}'.  Verify the value of the property and retry.`] });
  const normalized = (value: string | undefined) => (value === undefined ? undefined : normalizeRemoteAddress(value));

  if (head === "new-netfirewallrule") {
    if (!params.displayname) return { state, lines: ["New-NetFirewallRule : Cannot process command because of one or more missing mandatory parameters: DisplayName."] };
    if (rules.some((rule) => eq(rule.displayName, params.displayname))) return { state, lines: [`New-NetFirewallRule : Cannot create a file when that file already exists.  A rule named '${params.displayname}' exists.`] };
    const remote = params.remoteaddress === undefined ? "Any" : normalized(params.remoteaddress);
    if (!remote) return { state, lines: [`New-NetFirewallRule : Invalid remote address '${params.remoteaddress}'. Use Any, LocalSubnet, an address, or a subnet such as 192.168.10.0/24.`] };
    const rule: SqlFirewallRule = {
      displayName: params.displayname,
      direction: /^outbound$/i.test(params.direction ?? "") ? "Outbound" : "Inbound",
      protocol: (params.protocol ?? "Any").toUpperCase() === "ANY" ? "Any" : (params.protocol ?? "Any").toUpperCase(),
      localPort: params.localport ?? "Any",
      remoteAddress: remote,
      action: /^block$/i.test(params.action ?? "") ? "Block" : "Allow",
      enabled: !/^false$/i.test(params.enabled ?? "true"),
    };
    rules.push(rule);
    return { state: next, lines: stages.some((stage) => /^out-null$/i.test(stage.trim())) ? [] : ruleLines(rule) };
  }
  const wanted = name as string;
  const found = find(wanted);
  if (head === "get-netfirewallrule") {
    if (found.length === 0) return missing("Get-NetFirewallRule", wanted);
    const filter = (tokenize(stages[1] ?? "")[0] ?? "").toLowerCase();
    if (filter === "get-netfirewalladdressfilter") return { state, lines: found.flatMap((rule) => ["", "LocalAddress  : Any", `RemoteAddress : ${rule.remoteAddress}`, ""]) };
    if (filter === "get-netfirewallportfilter") return { state, lines: found.flatMap((rule) => ["", `Protocol      : ${rule.protocol}`, `LocalPort     : ${rule.localPort}`, "RemotePort    : Any", ""]) };
    return { state, lines: found.flatMap(ruleLines) };
  }
  if (found.length === 0) return missing(tokenize(stages[0])[0], wanted);
  const targets = next.sql!.firewall.filter((rule) => found.some((hit) => eq(hit.displayName, rule.displayName)));
  if (head === "remove-netfirewallrule") {
    next.sql!.firewall = rules.filter((rule) => !targets.includes(rule));
    return { state: next, lines: [] };
  }
  if (head === "enable-netfirewallrule" || head === "disable-netfirewallrule") {
    for (const rule of targets) rule.enabled = head === "enable-netfirewallrule";
    return { state: next, lines: [] };
  }
  for (const rule of targets) {
    if (params.remoteaddress !== undefined) {
      const remote = normalized(params.remoteaddress);
      if (!remote) return { state, lines: [`Set-NetFirewallRule : Invalid remote address '${params.remoteaddress}'. Use Any, LocalSubnet, an address, or a subnet such as 192.168.10.0/24.`] };
      rule.remoteAddress = remote;
    }
    if (params.localport !== undefined) rule.localPort = params.localport;
    if (params.enabled !== undefined) rule.enabled = /^true$/i.test(params.enabled);
    if (params.action !== undefined) rule.action = /^block$/i.test(params.action) ? "Block" : "Allow";
  }
  return { state: next, lines: [] };
}

// ---- Get-CimInstance Win32_Service ----

function services(state: MachineState, line: string): SqlResult | null {
  const match = /^(?:get-ciminstance|gcim|get-wmiobject|gwmi)\s+(?:-classname\s+)?win32_service\b(.*)$/i.exec(line.trim());
  if (!match) return null;
  const [head, ...pipeline] = match[1].split(/\s*\|\s*/);
  const filter = /-filter\s+(?:"([^"]*)"|'([^']*)')/i.exec(head);
  const text = filter?.[1] ?? filter?.[2] ?? "";
  const like = /^name\s+like\s+'([^']*)'$/i.exec(text.trim());
  const equals = /^name\s*=\s*'([^']*)'$/i.exec(text.trim());
  const pattern = like ? new RegExp(`^${like[1].replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".")}$`, "i") : null;
  const list = state.services.filter((service) => (pattern ? pattern.test(service.name) : equals ? eq(service.name, equals[1]) : true));
  const mode = (service: Service) => (service.startup === "Automatic" ? "Auto" : service.startup === "Manual" ? "Manual" : "Disabled");
  const values: Record<string, (service: Service) => string> = {
    name: (service) => service.name,
    displayname: (service) => service.displayName,
    state: (service) => service.status,
    startmode: mode,
    startname: (service) => service.account ?? "LocalSystem",
    status: () => "OK",
    exitcode: (service) => String(service.exitCode ?? 0),
    processid: () => "0",
  };
  const select = pipeline.map((stage) => /^(?:select-object|select)\s+(.*)$/i.exec(stage.trim())).find(Boolean);
  const wanted = select ? select[1].split(/[\s,]+/).filter((item) => item && !item.startsWith("-")) : ["ProcessId", "Name", "StartMode", "State", "Status", "ExitCode"];
  const columns = wanted.filter((item) => item.toLowerCase() in values);
  if (list.length === 0) return { state, lines: [] };
  const table = list.map((service) => columns.map((column) => values[column.toLowerCase()](service)));
  const widths = columns.map((column, index) => Math.max(column.length, ...table.map((row) => row[index].length)));
  return {
    state,
    lines: ["", columns.map((column, index) => column.padEnd(widths[index])).join(" ").trimEnd(), widths.map((width) => "-".repeat(width)).join(" "), ...table.map((row) => row.map((cell, index) => cell.padEnd(widths[index])).join(" ").trimEnd()), ""],
  };
}

// ---- dispatch ----

function setupTarget(state: MachineState, cwd: string, word: string) {
  const bare = word.replace(/^\.\\/, "");
  const withExtension = /\.exe$/i.test(bare) ? bare : `${bare}.exe`;
  const absolute = /^[a-z]:\\/i.test(withExtension) ? withExtension : `${cwd.replace(/\\+$/, "")}\\${withExtension}`;
  const node = lookup(state.fs, absolute).node;
  return Boolean(node && node.type === "file" && /^setup\.exe$/i.test(node.name));
}

export function sqlStatement(state: MachineState, statement: string, nowIso: string, cwd: string): SqlResult | null {
  if (!state.sql) return null;
  const text = statement.trim();
  const word = tokenize(text)[0] ?? "";
  const lower = word.toLowerCase();
  if (/(^|\\)setup(\.exe)?$/i.test(lower) && setupTarget(state, cwd, word)) return setup(state, text);
  if (lower === "sqlcmd" || lower === "sqlcmd.exe") return sqlcmd(state, tokenize(text).slice(1), nowIso);
  if (lower === "invoke-sqlcmd") return invokeSqlcmd(state, text, nowIso);
  const served = services(state, text);
  if (served) return served;
  const rule = firewall(state, text);
  if (rule) return rule;
  if (isRetentionScript(text)) return runRetention(state, text, nowIso);
  return null;
}
