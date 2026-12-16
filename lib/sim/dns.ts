import { isIpv4, missingParam, padRight } from "./format";
import { parseCommand, tokenize } from "./parse";
import type { DnsRecord, DnsState, DnsZone, MachineState } from "./types";

// DNS Server administration on a domain controller: zones, records, forwarders and dynamic updates, and nslookup
// answers that come from those zones. Only machines with state.dns use it.

export type DnsResult = { state: MachineState; lines: string[]; confirm?: { prompt: string; action: { type: "replace"; state: MachineState } } };

const CMDLETS = new Set([
  "get-dnsserverzone",
  "add-dnsserverprimaryzone",
  "set-dnsserverprimaryzone",
  "remove-dnsserverzone",
  "get-dnsserverresourcerecord",
  "add-dnsserverresourcerecorda",
  "add-dnsserverresourcerecordcname",
  "add-dnsserverresourcerecordptr",
  "remove-dnsserverresourcerecord",
  "get-dnsserverforwarder",
  "set-dnsserverforwarder",
  "add-dnsserverforwarder",
  "remove-dnsserverforwarder",
  "clear-dnsservercache",
]);
const LABELS: Record<string, string> = {
  "get-dnsserverzone": "Get-DnsServerZone",
  "add-dnsserverprimaryzone": "Add-DnsServerPrimaryZone",
  "set-dnsserverprimaryzone": "Set-DnsServerPrimaryZone",
  "remove-dnsserverzone": "Remove-DnsServerZone",
  "get-dnsserverresourcerecord": "Get-DnsServerResourceRecord",
  "add-dnsserverresourcerecorda": "Add-DnsServerResourceRecordA",
  "add-dnsserverresourcerecordcname": "Add-DnsServerResourceRecordCName",
  "add-dnsserverresourcerecordptr": "Add-DnsServerResourceRecordPtr",
  "remove-dnsserverresourcerecord": "Remove-DnsServerResourceRecord",
  "get-dnsserverforwarder": "Get-DnsServerForwarder",
  "set-dnsserverforwarder": "Set-DnsServerForwarder",
  "add-dnsserverforwarder": "Add-DnsServerForwarder",
  "remove-dnsserverforwarder": "Remove-DnsServerForwarder",
  "clear-dnsservercache": "Clear-DnsServerCache",
};
const AUTO_REVERSE = ["0.in-addr.arpa", "127.in-addr.arpa", "255.in-addr.arpa"];
const TYPE_NUMBER: Record<string, number> = { SOA: 6, NS: 2, A: 1, CNAME: 5, PTR: 12 };
const TYPE_ORDER = ["SOA", "NS", "A", "CNAME", "PTR"];
const UPDATE_MODES = ["None", "NonsecureAndSecure", "Secure"] as const;
const FORMAT_STAGE = /^\s*(format-table|ft|format-list|fl|out-host|out-string)\b/i;
// Names that the internet resolves (through root hints or the forwarders), so an internal-only server answers them as non-authoritative.
const INTERNET: Record<string, string> = { "example.com": "93.184.216.34", "www.example.com": "93.184.216.34" };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const clean = (name: string) => name.trim().toLowerCase().replace(/\.$/, "");

export function dnsRecord(name: string, type: DnsRecord["type"], data: string): DnsRecord {
  return { name, type, data, ttl: "01:00:00" };
}

export function newZone(name: string, ds: boolean, serverFqdn: string, dynamicUpdate: DnsZone["dynamicUpdate"] = "None"): DnsZone {
  const zone = clean(name);
  return {
    name: zone,
    reverse: zone.endsWith(".in-addr.arpa"),
    ds,
    dynamicUpdate,
    records: [dnsRecord("@", "SOA", `[1][${serverFqdn}.][hostmaster.${zone}.]`), dnsRecord("@", "NS", `${serverFqdn}.`)],
  };
}

function firstWord(statement: string) {
  return (tokenize(statement.trim())[0] ?? "").toLowerCase().replace(/\.exe$/, "");
}

export function isDnsStatement(state: MachineState, statement: string) {
  if (!state.dns) return false;
  const first = firstWord(statement);
  return CMDLETS.has(first) || first === "nslookup";
}

function serverFqdn(state: MachineState) {
  return `${state.hostname.toLowerCase()}.${state.domain.toLowerCase()}`;
}

function zoneOf(dns: DnsState, name: string) {
  return dns.zones.find((zone) => eq(zone.name, name));
}

// The zone that is authoritative for a full name: the one with the longest matching suffix.
function zoneFor(dns: DnsState, fqdn: string) {
  return [...dns.zones].sort((a, b) => b.name.length - a.name.length).find((zone) => fqdn === zone.name || fqdn.endsWith(`.${zone.name}`));
}

function relative(zone: DnsZone, fqdn: string) {
  return fqdn === zone.name ? "@" : fqdn.slice(0, fqdn.length - zone.name.length - 1);
}

function recordName(zone: DnsZone, raw: string) {
  const name = clean(raw);
  if (name === "@" || name === zone.name) return "@";
  return name.endsWith(`.${zone.name}`) ? name.slice(0, name.length - zone.name.length - 1) : name;
}

function one(parsed: NonNullable<ReturnType<typeof parseCommand>>, names: string[], position?: number) {
  for (const name of names) {
    const value = parsed.named[name];
    if (value?.length) return value[0];
  }
  return position === undefined ? undefined : parsed.positional[position];
}

function many(parsed: NonNullable<ReturnType<typeof parseCommand>>, names: string[]) {
  for (const name of names) {
    const value = parsed.named[name];
    if (value?.length) return value;
  }
  return undefined;
}

function stripFormatting(statement: string) {
  const parts = statement.split("|");
  if (parts.length === 1) return { plain: statement, list: false };
  if (!parts.slice(1).every((part) => FORMAT_STAGE.test(part))) return null;
  return { plain: parts[0].trim(), list: parts.slice(1).some((part) => /^\s*(format-list|fl)\b/i.test(part)) };
}

function reverseName(address: string) {
  return `${address.split(".").reverse().join(".")}.in-addr.arpa`;
}

function sortRecords(records: DnsRecord[]) {
  return [...records].sort((a, b) => {
    if (a.name !== b.name) return a.name === "@" ? -1 : b.name === "@" ? 1 : a.name.localeCompare(b.name, "en", { sensitivity: "base" });
    return TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type);
  });
}

function recordRows(records: DnsRecord[]) {
  const row = (host: string, type: string, number: string, stamp: string, ttl: string, data: string) =>
    `${padRight(host, 26)}${padRight(type, 11)}${padRight(number, 11)}${padRight(stamp, 21)}${padRight(ttl, 16)}${data}`;
  return [
    "",
    row("HostName", "RecordType", "Type", "Timestamp", "TimeToLive", "RecordData"),
    row("--------", "----------", "----", "---------", "----------", "----------"),
    ...sortRecords(records).map((item) => row(item.name, item.type, String(TYPE_NUMBER[item.type]), "0", item.ttl, item.data)),
    "",
  ];
}

function zoneTable(state: MachineState, zones: Array<{ name: string; type: string; auto: boolean; ds: boolean; reverse: boolean }>) {
  const row = (zone: string, type: string, auto: string, ds: string, reverse: string, signed: string) =>
    `${padRight(zone, 36)}${padRight(type, 16)}${padRight(auto, 16)}${padRight(ds, 16)}${padRight(reverse, 21)}${signed}`;
  void state;
  return [
    "",
    row("ZoneName", "ZoneType", "IsAutoCreated", "IsDsIntegrated", "IsReverseLookupZone", "IsSigned"),
    row("--------", "--------", "-------------", "--------------", "-------------------", "--------"),
    ...zones.map((zone) => row(zone.name, zone.type, zone.auto ? "True" : "False", zone.ds ? "True" : "False", zone.reverse ? "True" : "False", "False")),
    "",
  ];
}

function zoneList(zone: DnsZone) {
  const pad = (key: string) => padRight(key, 27);
  return [
    "",
    `${pad("ZoneName")}: ${zone.name}`,
    `${pad("ZoneType")}: Primary`,
    `${pad("DynamicUpdate")}: ${zone.dynamicUpdate}`,
    `${pad("IsAutoCreated")}: False`,
    `${pad("IsDsIntegrated")}: ${zone.ds ? "True" : "False"}`,
    `${pad("IsReverseLookupZone")}: ${zone.reverse ? "True" : "False"}`,
    `${pad("IsSigned")}: False`,
    `${pad("ReplicationScope")}: ${zone.ds ? "Domain" : "None"}`,
    `${pad("ZoneFile")}: ${zone.ds ? "" : `${zone.name}.dns`}`,
    "",
  ];
}

function confirmed(next: MachineState, state: MachineState, label: string, target: string): DnsResult {
  return {
    state,
    lines: ["", "Confirm", "Are you sure you want to perform this action?", `Performing the operation "${label}" on target "${target}".`, '[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"):'],
    confirm: { prompt: "confirm", action: { type: "replace", state: next } },
  };
}

export function dnsStatement(state: MachineState, statement: string): DnsResult | null {
  if (!isDnsStatement(state, statement)) return null;
  if (firstWord(statement) === "nslookup") return nslookup(state, tokenize(statement.trim()).slice(1));
  const stripped = stripFormatting(statement);
  if (!stripped) return null;
  const parsed = parseCommand(stripped.plain);
  if (!parsed) return null;
  return cmdlet(state, parsed, stripped.list, /-confirm:\s*\$false/i.test(statement));
}

function cmdlet(state: MachineState, parsed: NonNullable<ReturnType<typeof parseCommand>>, list: boolean, noConfirm: boolean): DnsResult {
  const command = parsed.command;
  const label = LABELS[command];
  const dns = state.dns!;
  const server = state.hostname.toUpperCase();
  const fail = (text: string): DnsResult => ({ state, lines: [`${label} : ${text}`] });
  const force = parsed.switches.has("force") || noConfirm;
  const zoneParam = () => one(parsed, ["zonename"], 0);

  if (command === "get-dnsserverzone") {
    const name = one(parsed, ["name"], 0);
    if (name) {
      const zone = zoneOf(dns, name);
      if (zone) return { state, lines: list ? zoneList(zone) : zoneTable(state, [{ name: zone.name, type: "Primary", auto: false, ds: zone.ds, reverse: zone.reverse }]) };
      if (AUTO_REVERSE.some((item) => eq(item, name))) return { state, lines: zoneTable(state, [{ name: name.toLowerCase(), type: "Primary", auto: true, ds: false, reverse: true }]) };
      return fail(`Failed to get zone information for ${name} on server ${server}.`);
    }
    const rows = [
      ...AUTO_REVERSE.map((item) => ({ name: item, type: "Primary", auto: true, ds: false, reverse: true })),
      ...dns.zones.map((zone) => ({ name: zone.name, type: "Primary", auto: false, ds: zone.ds, reverse: zone.reverse })),
      { name: "TrustAnchors", type: "Primary", auto: false, ds: true, reverse: false },
    ].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
    return { state, lines: zoneTable(state, rows) };
  }

  if (command === "add-dnsserverprimaryzone") {
    const network = one(parsed, ["networkid"]);
    let name = one(parsed, ["name"], 0);
    if (!name && !network) return { state, lines: [missingParam(label, "Name")] };
    if (!name && network) {
      const match = network.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(8|16|24)$/);
      if (!match) return fail(`Cannot validate argument on parameter 'NetworkId'. The value "${network}" is not a network ID in the form 10.20.30.0/24 (the prefix length must be 8, 16 or 24).`);
      const octets = match.slice(1, 5);
      if (octets.some((part) => Number(part) > 255)) return fail(`Cannot validate argument on parameter 'NetworkId'. The value "${network}" is not a valid IPv4 network.`);
      const keep = Number(match[5]) / 8;
      name = `${octets.slice(0, keep).reverse().join(".")}.in-addr.arpa`;
    }
    const scope = one(parsed, ["replicationscope"]);
    const file = one(parsed, ["zonefile"]);
    if (!scope && !file) return fail("Parameter set cannot be resolved using the specified named parameters. Give -ReplicationScope (an Active Directory-integrated zone) or -ZoneFile (a file-backed zone).");
    if (scope && !["domain", "forest", "legacy", "custom"].includes(scope.toLowerCase())) return fail(`Cannot validate argument on parameter 'ReplicationScope'. The argument "${scope}" does not belong to the set "Custom,Domain,Forest,Legacy".`);
    if (zoneOf(dns, name!)) return fail(`Failed to create zone ${clean(name!)} on server ${server}.\n    The zone already exists.`);
    const next = structuredClone(state);
    next.dns!.zones.push(newZone(name!, Boolean(scope), serverFqdn(state)));
    return { state: next, lines: [] };
  }

  if (command === "set-dnsserverprimaryzone") {
    const name = one(parsed, ["name", "zonename"], 0);
    if (!name) return { state, lines: [missingParam(label, "Name")] };
    const zone = zoneOf(dns, name);
    if (!zone) return fail(`Failed to get zone information for ${name} on server ${server}.`);
    const mode = one(parsed, ["dynamicupdate"]);
    if (!mode) return { state, lines: [] };
    const known = UPDATE_MODES.find((item) => eq(item, mode));
    if (!known) return fail(`Cannot validate argument on parameter 'DynamicUpdate'. The argument "${mode}" does not belong to the set "None,NonsecureAndSecure,Secure" specified by the ValidateSet attribute.`);
    if (known === "Secure" && !zone.ds) return fail(`Failed to set property DynamicUpdate of zone ${zone.name} on server ${server}.\n    Secure dynamic updates are available only for Active Directory-integrated zones.`);
    const next = structuredClone(state);
    zoneOf(next.dns!, name)!.dynamicUpdate = known;
    return { state: next, lines: [] };
  }

  if (command === "remove-dnsserverzone") {
    const name = one(parsed, ["name", "zonename"], 0);
    if (!name) return { state, lines: [missingParam(label, "Name")] };
    if (!zoneOf(dns, name)) return fail(`Failed to get zone information for ${name} on server ${server}.`);
    const next = structuredClone(state);
    next.dns!.zones = next.dns!.zones.filter((zone) => !eq(zone.name, name));
    return force ? { state: next, lines: [] } : confirmed(next, state, label, name);
  }

  if (command === "get-dnsserverresourcerecord") {
    const zoneName = zoneParam();
    if (!zoneName) return { state, lines: [missingParam(label, "ZoneName")] };
    const zone = zoneOf(dns, zoneName);
    if (!zone) return fail(`Failed to get zone information for ${zoneName} on server ${server}.`);
    const name = one(parsed, ["name"]);
    const type = one(parsed, ["rrtype"]);
    if (type && !TYPE_ORDER.some((item) => eq(item, type))) return fail(`Cannot validate argument on parameter 'RRType'. The argument "${type}" is not a supported record type in this simulation (A, CNAME, NS, PTR, SOA).`);
    let rows = zone.records;
    if (name) {
      const rel = recordName(zone, name);
      rows = rows.filter((item) => eq(item.name, rel));
      if (rows.length === 0) return fail(`Failed to get records of name ${name} in zone ${zone.name} on server ${server}.\n    The DNS name does not exist.`);
    }
    if (type) rows = rows.filter((item) => eq(item.type, type));
    return { state, lines: recordRows(rows) };
  }

  if (command === "add-dnsserverresourcerecorda" || command === "add-dnsserverresourcerecordcname" || command === "add-dnsserverresourcerecordptr") {
    const zoneName = one(parsed, ["zonename"]);
    const rawName = one(parsed, ["name"]);
    if (!zoneName) return { state, lines: [missingParam(label, "ZoneName")] };
    if (!rawName) return { state, lines: [missingParam(label, "Name")] };
    const zone = zoneOf(dns, zoneName);
    if (!zone) return fail(`Failed to get zone information for ${zoneName} on server ${server}.`);
    const type = command.endsWith("cname") ? "CNAME" : command.endsWith("ptr") ? "PTR" : "A";
    const parameter = type === "A" ? "IPv4Address" : type === "CNAME" ? "HostNameAlias" : "PtrDomainName";
    const raw = one(parsed, [parameter.toLowerCase()]);
    if (!raw) return { state, lines: [missingParam(label, parameter)] };
    let data = raw;
    if (type === "A") {
      if (!isIpv4(raw)) return fail(`Cannot bind parameter 'IPv4Address'. Cannot convert value "${raw}" to type "System.Net.IPAddress". Error: "An invalid IP address was specified."`);
    } else {
      const target = clean(raw);
      // A bare host name is read as a name inside the zone, as the DNS Manager console does.
      data = `${target.includes(".") ? target : `${target}.${zone.name}`}.`;
    }
    const name = recordName(zone, rawName);
    const here = zone.records.filter((item) => eq(item.name, name));
    if (type === "CNAME" && here.length > 0) return fail(`Failed to create resource record ${name} in zone ${zone.name} on server ${server}.\n    A record with that name already exists, so a CNAME cannot be created there (CNAME collision).`);
    if (type !== "CNAME" && here.some((item) => item.type === "CNAME")) return fail(`Failed to create resource record ${name} in zone ${zone.name} on server ${server}.\n    A CNAME record already exists with that name (CNAME collision).`);
    if (here.some((item) => item.type === type && eq(item.data, data))) return fail(`Failed to create resource record ${name} in zone ${zone.name} on server ${server}.\n    The specified record already exists.`);
    const next = structuredClone(state);
    zoneOf(next.dns!, zoneName)!.records.push(dnsRecord(name, type, data));
    return { state: next, lines: [] };
  }

  if (command === "remove-dnsserverresourcerecord") {
    const zoneName = one(parsed, ["zonename"]);
    const rawName = one(parsed, ["name"]);
    const type = one(parsed, ["rrtype"]);
    if (!zoneName) return { state, lines: [missingParam(label, "ZoneName")] };
    if (!rawName) return { state, lines: [missingParam(label, "Name")] };
    if (!type) return { state, lines: [missingParam(label, "RRType")] };
    const zone = zoneOf(dns, zoneName);
    if (!zone) return fail(`Failed to get zone information for ${zoneName} on server ${server}.`);
    const name = recordName(zone, rawName);
    const data = one(parsed, ["recorddata"]);
    const matches = zone.records.filter((item) => eq(item.name, name) && eq(item.type, type) && (!data || eq(item.data.replace(/\.$/, ""), data.replace(/\.$/, ""))));
    if (matches.length === 0) return fail(`Failed to get records of name ${rawName} in zone ${zone.name} on server ${server}.\n    The DNS name does not exist.`);
    const next = structuredClone(state);
    const target = zoneOf(next.dns!, zoneName)!;
    target.records = target.records.filter((item) => !matches.some((match) => match.name === item.name && match.type === item.type && match.data === item.data));
    return force ? { state: next, lines: [] } : confirmed(next, state, label, `${rawName} ${type.toUpperCase()}`);
  }

  if (command === "get-dnsserverforwarder") {
    const list = dns.forwarders.length ? `{${dns.forwarders.join(", ")}}` : "{}";
    return {
      state,
      lines: ["", "UseRootHint        : True", "Timeout(s)         : 3", "EnableReordering   : True", `IPAddress          : ${list}`, `ReorderedIPAddress : ${list}`, ""],
    };
  }

  if (command === "set-dnsserverforwarder" || command === "add-dnsserverforwarder" || command === "remove-dnsserverforwarder") {
    const addresses = many(parsed, ["ipaddress"]);
    if (!addresses) return { state, lines: [missingParam(label, "IPAddress")] };
    const bad = addresses.find((item) => !isIpv4(item));
    if (bad) return fail(`Cannot bind parameter 'IPAddress'. Cannot convert value "${bad}" to type "System.Net.IPAddress". Error: "An invalid IP address was specified."`);
    const next = structuredClone(state);
    if (command === "set-dnsserverforwarder") next.dns!.forwarders = [...new Set(addresses)];
    else if (command === "add-dnsserverforwarder") next.dns!.forwarders = [...new Set([...next.dns!.forwarders, ...addresses])];
    else {
      const missing = addresses.find((item) => !dns.forwarders.includes(item));
      if (missing) return fail(`Failed to remove forwarder ${missing} from server ${server}.\n    The forwarder is not configured.`);
      next.dns!.forwarders = next.dns!.forwarders.filter((item) => !addresses.includes(item));
      if (!force) return confirmed(next, state, label, server);
    }
    return { state: next, lines: [] };
  }

  // clear-dnsservercache
  if (!force) return confirmed(state, state, label, server);
  return { state, lines: [] };
}

// ---- nslookup --------------------------------------------------------------------------------------

type Answer = { ok: true; canonical: string; addresses: string[]; aliases: string[]; authoritative: boolean } | { ok: false };

function lookupA(dns: DnsState, fqdn: string): Answer {
  const aliases: string[] = [];
  let name = fqdn;
  for (let hops = 0; hops < 8; hops += 1) {
    const zone = zoneFor(dns, name);
    if (!zone) {
      const address = INTERNET[name];
      return address ? { ok: true, canonical: name, addresses: [address], aliases, authoritative: false } : { ok: false };
    }
    const here = zone.records.filter((item) => eq(item.name, relative(zone, name)));
    const alias = here.find((item) => item.type === "CNAME");
    if (alias) {
      aliases.push(name);
      name = clean(alias.data);
      continue;
    }
    const addresses = here.filter((item) => item.type === "A").map((item) => item.data);
    return addresses.length ? { ok: true, canonical: name, addresses, aliases, authoritative: true } : { ok: false };
  }
  return { ok: false };
}

function lookupPtr(dns: DnsState, address: string) {
  const fqdn = reverseName(address);
  const zone = zoneFor(dns, fqdn);
  if (!zone) return undefined;
  const found = zone.records.find((item) => item.type === "PTR" && eq(item.name, relative(zone, fqdn)));
  return found ? clean(found.data) : undefined;
}

function nslookup(state: MachineState, args: string[]): DnsResult | null {
  const dns = state.dns!;
  const words = args.filter((item) => !item.startsWith("-") && !item.startsWith("/"));
  const [query, otherServer] = words;
  if (!query || otherServer) return null;
  const adapter = state.adapters[0];
  const address = adapter.dns[0] ?? "";
  // A client that points at some other DNS server is handled by the generic nslookup.
  if (address !== adapter.ipv4 && address !== "127.0.0.1") return null;
  const serverName = lookupPtr(dns, address);
  const head = serverName
    ? [`Server:  ${serverName}`, `Address:  ${address}`, ""]
    : [`*** Can't find server name for address ${address}: Non-existent domain`, "Server:  UnKnown", `Address:  ${address}`, ""];
  const shown = serverName ?? "UnKnown";
  if (isIpv4(query)) {
    const name = lookupPtr(dns, query);
    if (!name) return { state, lines: [...head, `*** ${shown} can't find ${query}: Non-existent domain`] };
    return { state, lines: [...head, `Name:    ${name}`, `Address:  ${query}`, ""] };
  }
  const typed = clean(query);
  // nslookup tries the name as typed, then with the primary DNS suffix added.
  const candidates = typed.includes(".") ? [typed, `${typed}.${state.domain.toLowerCase()}`] : [`${typed}.${state.domain.toLowerCase()}`, typed];
  let answer: Answer = { ok: false };
  let asked = candidates[0];
  for (const candidate of candidates) {
    answer = lookupA(dns, candidate);
    asked = candidate;
    if (answer.ok) break;
  }
  if (!answer.ok) return { state, lines: [...head, `*** ${shown} can't find ${query}: Non-existent domain`] };
  const lines = [...head];
  if (!answer.authoritative) lines.push("Non-authoritative answer:");
  lines.push(`Name:    ${answer.canonical}`);
  answer.addresses.forEach((item, index) => lines.push(index === 0 ? `${answer.addresses.length > 1 ? "Addresses" : "Address"}:  ${item}` : `          ${item}`));
  if (answer.aliases.length) lines.push(`Aliases:  ${answer.aliases.join("\n          ")}`);
  lines.push("");
  const next = structuredClone(state);
  if (answer.addresses.length === 1 && !next.dns!.verified.includes(asked)) next.dns!.verified.push(asked);
  return { state: next, lines };
}

export function answerOf(state: MachineState, fqdn: string) {
  return state.dns ? lookupA(state.dns, clean(fqdn)) : ({ ok: false } as Answer);
}
