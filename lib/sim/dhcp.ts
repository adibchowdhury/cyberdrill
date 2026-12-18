import { isIpv4, missingParam } from "./format";
import { parseCommand, tokenize } from "./parse";
import type { DhcpFailover, DhcpScope, MachineState } from "./types";

// DHCP Server administration: scopes, lease duration, exclusions, reservations, options and failover, through the
// DhcpServer PowerShell cmdlets. Only machines with state.dhcp use it. There is no DHCP console window and no
// client lease simulation: the scope has no leases, and the learner sets the server up.

export type DhcpResult = { state: MachineState; lines: string[]; confirm?: { prompt: string; action: { type: "replace"; state: MachineState } } };

export const KNOWN_DHCP_SERVERS = [
  { name: "HQ-DC01", address: "10.20.30.10" },
  { name: "HQ-DC02", address: "10.20.30.11" },
];

const LABELS: Record<string, string> = {
  "get-dhcpserverindc": "Get-DhcpServerInDC",
  "add-dhcpserverindc": "Add-DhcpServerInDC",
  "add-dhcpserversecuritygroup": "Add-DhcpServerSecurityGroup",
  "add-dhcpserverv4scope": "Add-DhcpServerv4Scope",
  "get-dhcpserverv4scope": "Get-DhcpServerv4Scope",
  "set-dhcpserverv4scope": "Set-DhcpServerv4Scope",
  "remove-dhcpserverv4scope": "Remove-DhcpServerv4Scope",
  "get-dhcpserverv4scopestatistics": "Get-DhcpServerv4ScopeStatistics",
  "get-dhcpserverv4lease": "Get-DhcpServerv4Lease",
  "add-dhcpserverv4exclusionrange": "Add-DhcpServerv4ExclusionRange",
  "get-dhcpserverv4exclusionrange": "Get-DhcpServerv4ExclusionRange",
  "remove-dhcpserverv4exclusionrange": "Remove-DhcpServerv4ExclusionRange",
  "add-dhcpserverv4reservation": "Add-DhcpServerv4Reservation",
  "get-dhcpserverv4reservation": "Get-DhcpServerv4Reservation",
  "remove-dhcpserverv4reservation": "Remove-DhcpServerv4Reservation",
  "set-dhcpserverv4optionvalue": "Set-DhcpServerv4OptionValue",
  "get-dhcpserverv4optionvalue": "Get-DhcpServerv4OptionValue",
  "add-dhcpserverv4failover": "Add-DhcpServerv4Failover",
  "get-dhcpserverv4failover": "Get-DhcpServerv4Failover",
  "invoke-dhcpserverv4failoverreplication": "Invoke-DhcpServerv4FailoverReplication",
};
const FORMAT_STAGE = /^\s*(format-table|ft|format-list|fl|out-host|out-string)\b/i;
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

type Parsed = NonNullable<ReturnType<typeof parseCommand>>;

export function isDhcpStatement(state: MachineState, statement: string) {
  if (!state.dhcp) return false;
  return (tokenize(statement.trim())[0] ?? "").toLowerCase() in LABELS;
}

// ---- addresses -------------------------------------------------------------------------------------

export function toInt(address: string) {
  return address.split(".").reduce((total, part) => total * 256 + Number(part), 0);
}

function fromInt(value: number) {
  return [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) % 256).join(".");
}

function isMask(value: string) {
  if (!isIpv4(value)) return false;
  const bits = toInt(value).toString(2).padStart(32, "0");
  return /^1+0*$/.test(bits) && bits !== "0".repeat(32);
}

function networkOf(address: string, mask: string) {
  return fromInt(Number(BigInt(toInt(address)) & BigInt(toInt(mask))));
}

function inRange(address: string, start: string, end: string) {
  const value = toInt(address);
  return value >= toInt(start) && value <= toInt(end);
}

function normalizeClientId(raw: string) {
  const hex = raw.replace(/[-:.\s]/g, "").toLowerCase();
  if (!/^[0-9a-f]{12}$/.test(hex)) return null;
  return hex.match(/.{2}/g)!.join("-");
}

// ---- output ----------------------------------------------------------------------------------------

function table(headers: string[], rows: string[][]) {
  const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => row[index].length)));
  const line = (cells: string[]) => cells.map((cell, index) => (index === cells.length - 1 ? cell : cell.padEnd(widths[index] + 1))).join("").trimEnd();
  return ["", line(headers), line(headers.map((header) => "-".repeat(header.length))), ...rows.map(line), ""];
}

function list(fields: Array<[string, string]>) {
  const width = Math.max(...fields.map(([key]) => key.length));
  return ["", ...fields.map(([key, value]) => `${key.padEnd(width)} : ${value}`), ""];
}

function confirmed(next: MachineState, state: MachineState, label: string, target: string): DhcpResult {
  return {
    state,
    lines: ["", "Confirm", "Are you sure you want to perform this action?", `Performing the operation "${label}" on target "${target}".`, '[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"):'],
    confirm: { prompt: "confirm", action: { type: "replace", state: next } },
  };
}

function scopeRow(scope: DhcpScope) {
  return [scope.id, scope.mask, scope.name, scope.state, scope.start, scope.end, scope.lease];
}

// ---- parameters ------------------------------------------------------------------------------------

function one(parsed: Parsed, names: string[], position?: number) {
  for (const name of names) {
    const value = parsed.named[name];
    if (value?.length) return value[0];
  }
  return position === undefined ? undefined : parsed.positional[position];
}

function many(parsed: Parsed, names: string[]) {
  for (const name of names) {
    const value = parsed.named[name];
    if (value?.length) return value;
  }
  return undefined;
}

function stripFormatting(statement: string) {
  const parts = statement.split("|");
  if (parts.length === 1) return { plain: statement, list: false, piped: false };
  if (!parts.slice(1).every((part) => FORMAT_STAGE.test(part))) return { plain: parts[0].trim(), list: false, piped: true };
  return { plain: parts[0].trim(), list: parts.slice(1).some((part) => /^\s*(format-list|fl)\b/i.test(part)), piped: false };
}

// days.hh:mm:ss, or hh:mm:ss, as a TimeSpan is typed in PowerShell.
export function parseLease(raw: string) {
  const match = raw.match(/^(?:(\d+)\.)?(\d{1,2}):(\d{2}):(\d{2})$/);
  if (!match) return null;
  const [days, hours, minutes, seconds] = [Number(match[1] ?? 0), Number(match[2]), Number(match[3]), Number(match[4])];
  if (hours > 23 || minutes > 59 || seconds > 59) return null;
  if (days * 86400 + hours * 3600 + minutes * 60 + seconds < 1) return null;
  return `${days}.${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function leaseDays(lease: string) {
  const match = lease.match(/^(\d+)\.(\d{2}):(\d{2}):(\d{2})$/);
  return match ? Number(match[1]) + Number(match[2]) / 24 + Number(match[3]) / 1440 + Number(match[4]) / 86400 : 0;
}

function server(state: MachineState) {
  return state.hostname.toUpperCase();
}

function fqdnOf(state: MachineState) {
  return `${state.hostname.toLowerCase()}.${state.domain.toLowerCase()}`;
}

function scopeOf(state: MachineState, id: string) {
  return state.dhcp!.scopes.find((scope) => scope.id === id);
}

function markFailoverDirty(next: MachineState, scopeId: string) {
  for (const relationship of next.dhcp!.failovers) if (relationship.scopeIds.includes(scopeId)) relationship.dirty = true;
}

// ---- cmdlets ---------------------------------------------------------------------------------------

export function dhcpStatement(state: MachineState, statement: string): DhcpResult | null {
  if (!isDhcpStatement(state, statement)) return null;
  const stripped = stripFormatting(statement);
  const parsed = parseCommand(stripped.plain);
  if (!parsed) return null;
  const result = cmdlet(state, parsed, stripped.list, /-confirm:\s*\$false/i.test(statement));
  // The simulation has no object pipeline for DHCP: a piped command (Select-Object, Where-Object) shows nothing it can trust.
  if (stripped.piped && result.state === state && result.lines.length > 0 && !result.lines[0].startsWith(`${LABELS[parsed.command]} :`)) {
    return { state, lines: ["The simulation shows DHCP cmdlet output as the cmdlet prints it. Run the cmdlet on its own, without the pipeline."] };
  }
  return result;
}

function cmdlet(state: MachineState, parsed: Parsed, asList: boolean, noConfirm: boolean): DhcpResult {
  const command = parsed.command;
  const label = LABELS[command];
  const dhcp = state.dhcp!;
  const fail = (text: string): DhcpResult => ({ state, lines: [`${label} : ${text}`] });
  const force = parsed.switches.has("force") || noConfirm;
  const missing = (name: string) => ({ state, lines: [missingParam(label, name)] });
  const bindIp = (name: string, value: string) => `Cannot bind parameter '${name}'. Cannot convert value "${value}" to type "System.Net.IPAddress". Error: "An invalid IP address was specified."`;
  const scopeParam = (): { error: DhcpResult } | { id: string; scope: DhcpScope } => {
    const id = one(parsed, ["scopeid"], 0);
    if (!id) return { error: missing("ScopeId") };
    if (!isIpv4(id)) return { error: fail(bindIp("ScopeId", id)) };
    const scope = scopeOf(state, id);
    if (!scope) return { error: fail(`Failed to get scope ${id} on DHCP server ${server(state)}.\n    The specified IPv4 scope does not exist.`) };
    return { id, scope };
  };

  if (command === "get-dhcpserverindc") {
    const rows = [["10.20.30.10", "HQ-DC01.harborline.local"]];
    if (dhcp.authorized) rows.push([state.adapters[0].ipv4, `${state.hostname.toUpperCase()}.${state.domain.toLowerCase()}`]);
    return { state, lines: table(["IPAddress", "DnsName"], rows) };
  }

  if (command === "add-dhcpserverindc") {
    if (dhcp.authorized) return fail(`Failed to authorize ${fqdnOf(state)} in the directory.\n    The DHCP server is already authorized.`);
    const next = structuredClone(state);
    next.dhcp!.authorized = true;
    return { state: next, lines: [] };
  }

  if (command === "add-dhcpserversecuritygroup") return { state, lines: [] };

  if (command === "get-dhcpserverv4scope") {
    const id = one(parsed, ["scopeid"], 0);
    if (id) {
      if (!isIpv4(id)) return fail(bindIp("ScopeId", id));
      const scope = scopeOf(state, id);
      if (!scope) return fail(`Failed to get scope ${id} on DHCP server ${server(state)}.\n    The specified IPv4 scope does not exist.`);
      return { state, lines: table(["ScopeId", "SubnetMask", "Name", "State", "StartRange", "EndRange", "LeaseDuration"], [scopeRow(scope)]) };
    }
    if (dhcp.scopes.length === 0) return { state, lines: [] };
    return { state, lines: table(["ScopeId", "SubnetMask", "Name", "State", "StartRange", "EndRange", "LeaseDuration"], dhcp.scopes.map(scopeRow)) };
  }

  if (command === "add-dhcpserverv4scope") {
    const name = one(parsed, ["name"]);
    const start = one(parsed, ["startrange"]);
    const end = one(parsed, ["endrange"]);
    const mask = one(parsed, ["subnetmask"]);
    if (!name) return missing("Name");
    if (!start) return missing("StartRange");
    if (!end) return missing("EndRange");
    if (!mask) return missing("SubnetMask");
    if (!isIpv4(start)) return fail(bindIp("StartRange", start));
    if (!isIpv4(end)) return fail(bindIp("EndRange", end));
    if (!isIpv4(mask) || !isMask(mask)) return fail(`Cannot bind parameter 'SubnetMask'. The value "${mask}" is not a valid subnet mask.`);
    const stateName = one(parsed, ["state"]) ?? "Active";
    if (!/^(active|inactive)$/i.test(stateName)) return fail(`Cannot validate argument on parameter 'State'. The argument "${stateName}" does not belong to the set "Active,Inactive" specified by the ValidateSet attribute.`);
    const lease = one(parsed, ["leaseduration"]);
    const duration = lease ? parseLease(lease) : "8.00:00:00";
    if (!duration) return fail(`Cannot bind parameter 'LeaseDuration'. Cannot convert value "${lease}" to type "System.TimeSpan". Use the form days.hours:minutes:seconds, such as 8.00:00:00.`);
    if (toInt(start) > toInt(end)) return fail(`Failed to add scope ${name} on DHCP server ${server(state)}.\n    The start of the range must be lower than the end of the range.`);
    const id = networkOf(start, mask);
    if (networkOf(end, mask) !== id) return fail(`Failed to add scope ${name} on DHCP server ${server(state)}.\n    The start and end of the range must be in the same subnet for the mask ${mask}.`);
    if (dhcp.scopes.some((scope) => scope.id === id || (networkOf(scope.start, scope.mask) === id) || (toInt(start) <= toInt(scope.end) && toInt(end) >= toInt(scope.start)))) {
      return fail(`Failed to add scope ${name} on DHCP server ${server(state)}.\n    The specified address range conflicts with an existing scope.`);
    }
    const next = structuredClone(state);
    next.dhcp!.scopes.push({
      id,
      name,
      mask,
      start,
      end,
      state: /^active$/i.test(stateName) ? "Active" : "Inactive",
      lease: duration,
      exclusions: [],
      reservations: [],
      router: [],
      dnsServers: [],
      dnsDomain: "",
    });
    next.dhcp!.scopes.sort((a, b) => toInt(a.id) - toInt(b.id));
    return { state: next, lines: [] };
  }

  if (command === "set-dhcpserverv4scope") {
    const found = scopeParam();
    if ("error" in found) return found.error;
    const next = structuredClone(state);
    const scope = scopeOf(next, found.id)!;
    const name = one(parsed, ["name"]);
    const start = one(parsed, ["startrange"]) ?? scope.start;
    const end = one(parsed, ["endrange"]) ?? scope.end;
    const stateName = one(parsed, ["state"]);
    const lease = one(parsed, ["leaseduration"]);
    if (!isIpv4(start)) return fail(bindIp("StartRange", start));
    if (!isIpv4(end)) return fail(bindIp("EndRange", end));
    if (stateName && !/^(active|inactive)$/i.test(stateName)) return fail(`Cannot validate argument on parameter 'State'. The argument "${stateName}" does not belong to the set "Active,Inactive" specified by the ValidateSet attribute.`);
    const duration = lease ? parseLease(lease) : scope.lease;
    if (!duration) return fail(`Cannot bind parameter 'LeaseDuration'. Cannot convert value "${lease}" to type "System.TimeSpan". Use the form days.hours:minutes:seconds, such as 8.00:00:00.`);
    if (toInt(start) > toInt(end) || networkOf(start, scope.mask) !== scope.id || networkOf(end, scope.mask) !== scope.id) {
      return fail(`Failed to update scope ${found.id} on DHCP server ${server(state)}.\n    The address range must be in the scope's subnet and the start must be lower than the end.`);
    }
    if (name) scope.name = name;
    scope.start = start;
    scope.end = end;
    if (stateName) scope.state = /^active$/i.test(stateName) ? "Active" : "Inactive";
    scope.lease = duration;
    markFailoverDirty(next, found.id);
    return { state: next, lines: [] };
  }

  if (command === "remove-dhcpserverv4scope") {
    const found = scopeParam();
    if ("error" in found) return found.error;
    if (dhcp.failovers.some((item) => item.scopeIds.includes(found.id))) return fail(`Failed to delete scope ${found.id} on DHCP server ${server(state)}.\n    The scope is part of a failover relationship. Remove it from the relationship first.`);
    const next = structuredClone(state);
    next.dhcp!.scopes = next.dhcp!.scopes.filter((scope) => scope.id !== found.id);
    return force ? { state: next, lines: [] } : confirmed(next, state, label, found.id);
  }

  if (command === "get-dhcpserverv4scopestatistics") {
    const found = scopeParam();
    if ("error" in found) return found.error;
    const scope = found.scope;
    const total = toInt(scope.end) - toInt(scope.start) + 1;
    let excluded = 0;
    for (let value = toInt(scope.start); value <= toInt(scope.end); value += 1) {
      const address = fromInt(value);
      if (scope.exclusions.some((item) => inRange(address, item.start, item.end))) excluded += 1;
    }
    const reserved = scope.reservations.length;
    const free = Math.max(0, total - excluded - scope.reservations.filter((item) => !scope.exclusions.some((range) => inRange(item.ip, range.start, range.end))).length);
    return {
      state,
      lines: table(["ScopeId", "Free", "InUse", "Reserved", "Pending", "SuperscopeName"], [[scope.id, String(free), "0", String(reserved), "0", ""]]),
    };
  }

  if (command === "get-dhcpserverv4lease") {
    const found = scopeParam();
    if ("error" in found) return found.error;
    return { state, lines: [] };
  }

  if (command === "add-dhcpserverv4exclusionrange" || command === "remove-dhcpserverv4exclusionrange") {
    const found = scopeParam();
    if ("error" in found) return found.error;
    const start = one(parsed, ["startrange"]);
    const end = one(parsed, ["endrange"]);
    if (!start) return missing("StartRange");
    if (!end) return missing("EndRange");
    if (!isIpv4(start)) return fail(bindIp("StartRange", start));
    if (!isIpv4(end)) return fail(bindIp("EndRange", end));
    if (toInt(start) > toInt(end)) return fail(`Failed to ${command.startsWith("add") ? "add" : "remove"} the exclusion range on scope ${found.id}.\n    The start of the range must be lower than the end of the range.`);
    const next = structuredClone(state);
    const scope = scopeOf(next, found.id)!;
    if (command === "add-dhcpserverv4exclusionrange") {
      if (!inRange(start, scope.start, scope.end) || !inRange(end, scope.start, scope.end)) {
        return fail(`Failed to add the exclusion range ${start} to ${end} on scope ${found.id}.\n    The specified exclusion range is not within the scope's address range ${scope.start} to ${scope.end}.`);
      }
      if (scope.exclusions.some((item) => toInt(start) <= toInt(item.end) && toInt(end) >= toInt(item.start))) {
        return fail(`Failed to add the exclusion range ${start} to ${end} on scope ${found.id}.\n    The specified range overlaps an existing exclusion range.`);
      }
      scope.exclusions.push({ start, end });
      scope.exclusions.sort((a, b) => toInt(a.start) - toInt(b.start));
      markFailoverDirty(next, found.id);
      return { state: next, lines: [] };
    }
    const index = scope.exclusions.findIndex((item) => item.start === start && item.end === end);
    if (index < 0) return fail(`Failed to remove the exclusion range ${start} to ${end} on scope ${found.id}.\n    The specified exclusion range does not exist.`);
    scope.exclusions.splice(index, 1);
    markFailoverDirty(next, found.id);
    return { state: next, lines: [] };
  }

  if (command === "get-dhcpserverv4exclusionrange") {
    const found = scopeParam();
    if ("error" in found) return found.error;
    if (found.scope.exclusions.length === 0) return { state, lines: [] };
    return { state, lines: table(["ScopeId", "StartRange", "EndRange"], found.scope.exclusions.map((item) => [found.id, item.start, item.end])) };
  }

  if (command === "add-dhcpserverv4reservation") {
    const found = scopeParam();
    if ("error" in found) return found.error;
    const ip = one(parsed, ["ipaddress"]);
    const client = one(parsed, ["clientid"]);
    if (!ip) return missing("IPAddress");
    if (!client) return missing("ClientId");
    if (!isIpv4(ip)) return fail(bindIp("IPAddress", ip));
    const clientId = normalizeClientId(client);
    if (!clientId) return fail(`Cannot bind parameter 'ClientId'. The value "${client}" is not a valid client ID. Use the MAC address with dashes, such as 00-11-22-33-44-55.`);
    const scope = found.scope;
    if (!inRange(ip, scope.start, scope.end)) return fail(`Failed to add the reservation ${ip} on scope ${found.id}.\n    The specified IP address is not within the scope's address range ${scope.start} to ${scope.end}.`);
    if (scope.reservations.some((item) => item.ip === ip)) return fail(`Failed to add the reservation ${ip} on scope ${found.id}.\n    The specified IP address is already reserved.`);
    if (scope.reservations.some((item) => item.clientId === clientId)) return fail(`Failed to add the reservation ${ip} on scope ${found.id}.\n    The specified client ID already has a reservation in this scope.`);
    const next = structuredClone(state);
    scopeOf(next, found.id)!.reservations.push({ ip, clientId, name: one(parsed, ["name"]) ?? "", description: one(parsed, ["description"]) ?? "" });
    scopeOf(next, found.id)!.reservations.sort((a, b) => toInt(a.ip) - toInt(b.ip));
    markFailoverDirty(next, found.id);
    return { state: next, lines: [] };
  }

  if (command === "get-dhcpserverv4reservation") {
    const found = scopeParam();
    if ("error" in found) return found.error;
    const ip = one(parsed, ["ipaddress"]);
    const rows = found.scope.reservations.filter((item) => !ip || item.ip === ip);
    if (ip && rows.length === 0) return fail(`Failed to get the reservation ${ip} on scope ${found.id}.\n    The specified reservation does not exist.`);
    if (rows.length === 0) return { state, lines: [] };
    if (asList) {
      return { state, lines: rows.flatMap((item) => list([["IPAddress", item.ip], ["ScopeId", found.id], ["ClientId", item.clientId], ["Name", item.name], ["Type", "Dhcp"], ["Description", item.description]])) };
    }
    return { state, lines: table(["IPAddress", "ScopeId", "ClientId", "Name", "Type", "Description"], rows.map((item) => [item.ip, found.id, item.clientId, item.name, "Dhcp", item.description])) };
  }

  if (command === "remove-dhcpserverv4reservation") {
    const found = scopeParam();
    if ("error" in found) return found.error;
    const ip = one(parsed, ["ipaddress"]);
    if (!ip) return missing("IPAddress");
    if (!found.scope.reservations.some((item) => item.ip === ip)) return fail(`Failed to remove the reservation ${ip} on scope ${found.id}.\n    The specified reservation does not exist.`);
    const next = structuredClone(state);
    const scope = scopeOf(next, found.id)!;
    scope.reservations = scope.reservations.filter((item) => item.ip !== ip);
    markFailoverDirty(next, found.id);
    return { state: next, lines: [] };
  }

  if (command === "set-dhcpserverv4optionvalue") {
    const id = one(parsed, ["scopeid"]);
    if (id && !isIpv4(id)) return fail(bindIp("ScopeId", id));
    if (id && !scopeOf(state, id)) return fail(`Failed to get scope ${id} on DHCP server ${server(state)}.\n    The specified IPv4 scope does not exist.`);
    const router = many(parsed, ["router"]);
    const dnsServers = many(parsed, ["dnsserver"]);
    const domain = one(parsed, ["dnsdomain"]);
    if (!router && !dnsServers && !domain) return fail("Specify at least one option to set: -Router, -DnsServer or -DnsDomain (the only options this simulation supports).");
    for (const [name, values] of [["Router", router], ["DnsServer", dnsServers]] as const) {
      const bad = values?.find((item) => !isIpv4(item));
      if (bad) return fail(bindIp(name, bad));
    }
    if (!id) return fail("Server-wide options are not part of this simulation. Give -ScopeId to set options on one scope.");
    const next = structuredClone(state);
    const scope = scopeOf(next, id)!;
    if (router) scope.router = router;
    if (dnsServers) scope.dnsServers = dnsServers;
    if (domain) scope.dnsDomain = domain;
    markFailoverDirty(next, id);
    return { state: next, lines: [] };
  }

  if (command === "get-dhcpserverv4optionvalue") {
    const found = scopeParam();
    if ("error" in found) return found.error;
    const rows: string[][] = [];
    if (found.scope.router.length) rows.push(["3", "Router", "IPv4Address", `{${found.scope.router.join(", ")}}`]);
    if (found.scope.dnsServers.length) rows.push(["6", "DNS Servers", "IPv4Address", `{${found.scope.dnsServers.join(", ")}}`]);
    if (found.scope.dnsDomain) rows.push(["15", "DNS Domain Name", "String", `{${found.scope.dnsDomain}}`]);
    if (rows.length === 0) return { state, lines: [] };
    return { state, lines: table(["OptionId", "Name", "Type", "Value"], rows) };
  }

  if (command === "add-dhcpserverv4failover") {
    const computer = one(parsed, ["computername"]);
    const partner = one(parsed, ["partnerserver"]);
    const name = one(parsed, ["name"]);
    const ids = many(parsed, ["scopeid"]);
    if (!partner) return missing("PartnerServer");
    if (!name) return missing("Name");
    if (!ids) return missing("ScopeId");
    const local = [state.hostname, fqdnOf(state), state.adapters[0].ipv4];
    const isLocal = (value: string) => local.some((item) => eq(item, value));
    const findKnown = (value: string) => KNOWN_DHCP_SERVERS.find((item) => eq(item.name, value.split(".")[0]) || item.address === value);
    // -ComputerName is the server that holds the scopes and -PartnerServer the other end. This simulation manages one server,
    // so either may be this server, and the other end must be a different authorized DHCP server.
    if (computer && !isLocal(computer) && !findKnown(computer)) return fail(`Failed to connect to ${computer}. This simulation manages ${server(state)}.`);
    const otherEnd = isLocal(partner) ? computer : partner;
    const partnerKnown = otherEnd && !isLocal(otherEnd) ? findKnown(otherEnd) : undefined;
    if (!partnerKnown) {
      return fail(`Failed to create the failover relationship ${name}.\n    The partner server ${otherEnd ?? partner} could not be reached, or is not an authorized DHCP server in the directory, or is the same server.`);
    }
    const partnerName = partnerKnown.name;
    if (dhcp.failovers.some((item) => eq(item.name, name))) return fail(`Failed to create the failover relationship ${name}.\n    A failover relationship with that name already exists.`);
    for (const id of ids) {
      if (!isIpv4(id)) return fail(bindIp("ScopeId", id));
      if (!scopeOf(state, id)) return fail(`Failed to get scope ${id} on DHCP server ${server(state)}.\n    The specified IPv4 scope does not exist.`);
      if (dhcp.failovers.some((item) => item.scopeIds.includes(id))) return fail(`Failed to create the failover relationship ${name}.\n    Scope ${id} is already part of a failover relationship.`);
    }
    const balance = one(parsed, ["loadbalancepercent"]);
    const role = one(parsed, ["serverrole"]);
    const reserve = one(parsed, ["reservepercent"]);
    if (balance && (role || reserve)) return fail("Parameter set cannot be resolved using the specified named parameters. Use -LoadBalancePercent for load balance, or -ServerRole and -ReservePercent for hot standby, not both.");
    if (role && !/^(active|standby)$/i.test(role)) return fail(`Cannot validate argument on parameter 'ServerRole'. The argument "${role}" does not belong to the set "Active,Standby" specified by the ValidateSet attribute.`);
    for (const [pname, value] of [["LoadBalancePercent", balance], ["ReservePercent", reserve]] as const) {
      if (value !== undefined && (!/^\d+$/.test(value) || Number(value) < 0 || Number(value) > 100)) return fail(`Cannot validate argument on parameter '${pname}'. The ${value} argument is out of range. Specify a number from 0 to 100.`);
    }
    const hot = Boolean(role || reserve);
    const relationship: DhcpFailover = {
      name,
      scopeIds: [...ids],
      partner: partnerName,
      mode: hot ? "HotStandby" : "LoadBalance",
      loadBalancePercent: hot ? 0 : balance ? Number(balance) : 50,
      serverRole: role && /^standby$/i.test(role) ? "Standby" : "Active",
      reservePercent: hot ? (reserve ? Number(reserve) : 5) : 0,
      dirty: false,
    };
    const next = structuredClone(state);
    next.dhcp!.failovers.push(relationship);
    return { state: next, lines: [] };
  }

  if (command === "get-dhcpserverv4failover") {
    const name = one(parsed, ["name"], 0);
    const rows = dhcp.failovers.filter((item) => !name || eq(item.name, name));
    if (name && rows.length === 0) return fail(`Failed to get the failover relationship ${name} on DHCP server ${server(state)}.\n    The specified failover relationship does not exist.`);
    return {
      state,
      lines: rows.flatMap((item) =>
        list([
          ["Name", item.name],
          ["PrimaryServerName", fqdnOf(state)],
          ["SecondaryServerName", `${item.partner.toLowerCase()}.${state.domain.toLowerCase()}`],
          ["PrimaryServerIP", state.adapters[0].ipv4],
          ["SecondaryServerIP", KNOWN_DHCP_SERVERS.find((server_) => server_.name === item.partner)?.address ?? ""],
          ["Mode", item.mode],
          ["LoadBalancePercent", String(item.loadBalancePercent)],
          ["ServerRole", item.serverRole],
          ["ReservePercent", String(item.reservePercent)],
          ["MaxClientLeadTime", "01:00:00"],
          ["StateSwitchInterval", ""],
          ["State", "Normal"],
          ["ScopeId", `{${item.scopeIds.join(", ")}}`],
          ["AutoStateTransition", "False"],
          ["EnableAuth", "True"],
        ]),
      ),
    };
  }

  // invoke-dhcpserverv4failoverreplication
  const requested = many(parsed, ["scopeid"]);
  const relationshipName = one(parsed, ["name"]);
  const targets = dhcp.failovers.filter((item) => (relationshipName ? eq(item.name, relationshipName) : true) && (requested ? requested.some((id) => item.scopeIds.includes(id)) : true));
  if (targets.length === 0) return fail("Failed to replicate: there is no failover relationship for the given scope or name on this server.");
  const next = structuredClone(state);
  for (const item of next.dhcp!.failovers) if (targets.some((target) => target.name === item.name)) item.dirty = false;
  return { state: next, lines: [] };
}
