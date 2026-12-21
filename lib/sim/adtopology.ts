import { reduce } from "./engine";
import { isIpv4, missingParam, padRight, psTermError } from "./format";
import { domainDn, strongPassword } from "./adadmin";
import type { AdTopology, AdTopologyDc, MachineState } from "./types";

// Sites, subnets, site links, adding a domain controller, FSMO roles and the replication tools
// (repadmin, dcdiag, nltest, netdom) for a server that joins an existing domain as a branch controller.

export type TopologyResult = {
  state: MachineState;
  lines: string[];
  restart?: boolean;
  confirm?: { prompt: string; action: { type: "replace"; state: MachineState } };
};

export const HQ_SITE = "Default-First-Site-Name";
const ROLES = ["SchemaMaster", "DomainNamingMaster", "PDCEmulator", "RIDMaster", "InfrastructureMaster"] as const;
const CMDLETS = new Set([
  "get-adreplicationsite",
  "new-adreplicationsite",
  "get-adreplicationsubnet",
  "new-adreplicationsubnet",
  "get-adreplicationsitelink",
  "new-adreplicationsitelink",
  "set-adreplicationsitelink",
  "install-addsdomaincontroller",
  "get-addomaincontroller",
  "get-addomain",
  "get-adforest",
  "move-addirectoryserver",
  "move-addirectoryserveroperationmasterrole",
  "set-adobject",
  "set-addomainmode",
  "set-adforestmode",
  "uninstall-addsdomaincontroller",
  "invoke-command",
]);
const NATIVE = new Set(["repadmin", "dcdiag", "nltest", "netdom"]);
const SECURE = /^\$(\w+)\s*=\s*ConvertTo-SecureString\s+(?:"([^"]*)"|'([^']*)')\s+-AsPlainText\s+-Force\s*$/i;

function eq(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase();
}

function upper(value: string) {
  return value.toUpperCase();
}

function firstWord(statement: string) {
  return (statement.trim().split(/\s+/)[0] ?? "").toLowerCase().replace(/\.exe$/, "");
}

export function isTopologyNative(statement: string) {
  return NATIVE.has(firstWord(statement));
}

export function isTopologyStatement(state: MachineState, statement: string) {
  if (!state.topology) return false;
  const text = statement.trim();
  if (firstWord(text) === "invoke-command") return /-ComputerName\s+\S+/i.test(text) && /\bUninstall-ADDSDomainController\b/i.test(text);
  return SECURE.test(text) || CMDLETS.has(firstWord(text)) || isTopologyNative(text);
}

// ---- state helpers --------------------------------------------------------------------------------

export function configDn(topology: AdTopology) {
  return `CN=Configuration,${domainDn(topology.forest)}`;
}

export function siteDn(topology: AdTopology, site: string) {
  return `CN=${site},CN=Sites,${configDn(topology)}`;
}

function ntdsDn(topology: AdTopology, dc: AdTopologyDc) {
  return `CN=NTDS Settings,CN=${upper(dc.name)},CN=Servers,${siteDn(topology, dc.site)}`;
}

export function hostName(topology: AdTopology, name: string) {
  return `${name}.${topology.forest}`;
}

function findSite(topology: AdTopology, name: string) {
  return topology.sites.find((site) => eq(site, name));
}

export function findDcByName(topology: AdTopology, name: string) {
  return findDc(topology, name);
}

function findDc(topology: AdTopology, name: string) {
  const short = name.replace(/\..*$/, "");
  return topology.dcs.find((dc) => eq(dc.name, short));
}

function ipNumber(ip: string) {
  return ip.split(".").reduce((total, part) => total * 256 + Number(part), 0);
}

// "10.40.0.0/24" -> its parts, or a reason why it is not a valid subnet name.
function parseCidr(value: string): { base: number; prefix: number } | string {
  const found = value.match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
  if (!found || !isIpv4(found[1]) || Number(found[2]) < 1 || Number(found[2]) > 32) return "The specified subnet name is not valid. Use the form network/prefix, such as 10.40.0.0/24.";
  const prefix = Number(found[2]);
  const size = 2 ** (32 - prefix);
  const base = ipNumber(found[1]);
  if (base % size !== 0) return `The subnet ${value} has host bits set. Use the network address, such as ${[24, 16, 8, 0].map((shift) => Math.floor(base / 2 ** shift) % 256).join(".")}/${prefix}.`;
  return { base, prefix };
}

function inSubnet(cidr: string, ip: string) {
  const parsed = parseCidr(cidr);
  if (typeof parsed === "string" || !isIpv4(ip)) return false;
  const n = ipNumber(ip);
  return n >= parsed.base && n < parsed.base + 2 ** (32 - parsed.prefix);
}

export function siteForAddress(topology: AdTopology, ip: string) {
  const matches = topology.subnets.filter((subnet) => inSubnet(subnet.cidr, ip));
  matches.sort((a, b) => Number(b.cidr.split("/")[1]) - Number(a.cidr.split("/")[1]));
  return matches[0]?.site ?? null;
}

export function isPromoted(state: MachineState) {
  return Boolean(state.topology?.dcs.some((dc) => eq(dc.name, state.hostname)));
}

function linked(topology: AdTopology, a: string, b: string) {
  return topology.siteLinks.some((link) => link.sites.some((site) => eq(site, a)) && link.sites.some((site) => eq(site, b)));
}

// Two domain controllers replicate when they share a site or their sites are in a common site link.
export function replicationPairs(topology: AdTopology) {
  const pairs: Array<[AdTopologyDc, AdTopologyDc, boolean]> = [];
  for (let i = 0; i < topology.dcs.length; i += 1) {
    for (let j = i + 1; j < topology.dcs.length; j += 1) {
      const [a, b] = [topology.dcs[i], topology.dcs[j]];
      pairs.push([a, b, eq(a.site, b.site) || linked(topology, a.site, b.site)]);
    }
  }
  return pairs;
}

export function replicationHealthy(topology: AdTopology) {
  const pairs = replicationPairs(topology);
  return pairs.length > 0 && pairs.every((pair) => pair[2]);
}

export function rolesAtHeadquarters(topology: AdTopology) {
  return ROLES.every((role) => eq(topology.fsmo[role], "HQ-DC01"));
}

type Diag = { dc: AdTopologyDc; test: string; passed: boolean; detail: string };

function diagnose(topology: AdTopology, dc: AdTopologyDc): Diag[] {
  const partners = replicationPairs(topology).filter((pair) => pair[0] === dc || pair[1] === dc);
  const broken = partners.filter((pair) => !pair[2]);
  const replicates = partners.length > 0 && broken.length === 0;
  const holders = ROLES.every((role) => findDc(topology, topology.fsmo[role]));
  const row = (test: string, passed: boolean, detail = ""): Diag => ({ dc, test, passed, detail });
  return [
    row("Connectivity", true),
    row("Advertising", true),
    row("KnowsOfRoleHolders", holders, `Role ${ROLES.find((role) => !findDc(topology, topology.fsmo[role]))} could not be located.`),
    row("MachineAccount", true),
    row("NetLogons", true),
    row("ObjectsReplicated", replicates || partners.length === 0, "The machine account object has not replicated to its partners."),
    row("Replications", replicates || partners.length === 0, `No replication connection exists between site ${dc.site} and the other domain controllers. The sites are not joined by a site link, so the KCC cannot build a connection.`),
    row("RidManager", true),
    row("Services", true),
    row("SystemLog", true),
  ];
}

export function dcdiagFailures(topology: AdTopology) {
  return topology.dcs.flatMap((dc) => diagnose(topology, dc)).filter((item) => !item.passed);
}

// ---- argument handling ----------------------------------------------------------------------------

function param(text: string, name: string): string | undefined {
  const value = String.raw`(?:"[^"]*"|'[^']*'|[^\s,"'|-][^\s,"'|]*)`;
  const found = text.match(new RegExp(String.raw`(?:^|\s)-${name}(?:\s+|:)(@\{[^}]*\}|\{[^}]*\}|${value}(?:\s*,\s*${value})*)`, "i"));
  return found?.[1].trim();
}

function strip(value: string) {
  return value.replace(/^(["'])([\s\S]*)\1$/, "$2");
}

function listOf(value: string | undefined) {
  if (value === undefined) return [];
  return (value.match(/"[^"]*"|'[^']*'|[^\s,]+/g) ?? []).map(strip);
}

function flag(text: string, name: string) {
  const found = text.match(new RegExp(String.raw`(?:^|\s)-${name}(?:\s*:\s*\$(true|false))?(?=\s|$)`, "i"));
  return found ? (found[1] ?? "true").toLowerCase() === "true" : false;
}

function firstArgument(rest: string) {
  const found = rest.trim().match(/^("[^"]*"|'[^']*'|[^\s-][^\s]*)/);
  return found ? strip(found[1]) : undefined;
}

function identityOf(rest: string) {
  const named = param(rest, "Identity");
  return named === undefined ? firstArgument(rest) : strip(named);
}

type Item = Record<string, string>;

function listLines(item: Item, properties: string[]) {
  const width = Math.max(...properties.map((key) => key.length));
  return [...properties.map((key) => `${key.padEnd(width)} : ${item[key] ?? ""}`), ""];
}

function tableLines(items: Item[], properties: string[]) {
  const widths = properties.map((key) => Math.max(key.length, ...items.map((item) => (item[key] ?? "").length)));
  const row = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index] + 1)).join("").trimEnd();
  return ["", row(properties), row(properties.map((key) => "-".repeat(key.length))), ...items.map((item) => row(properties.map((key) => item[key] ?? ""))), ""];
}

// Default output is a list of every property; a trailing Select-Object, Format-Table or Format-List chooses.
function render(items: Item[], all: string[], tail: string | undefined): string[] {
  const pick = tail?.trim().match(/^(select-object|select|format-table|ft|format-list|fl)\b\s*(?:-Property\s+)?(.*)$/i);
  let properties = all;
  let table = false;
  if (pick) {
    const command = pick[1].toLowerCase();
    const requested = listOf(pick[2].replace(/-AutoSize|-Wrap/gi, "")).filter((word) => !word.startsWith("-"));
    if (requested.length > 0 && requested[0] !== "*") {
      properties = requested.map((word) => all.find((key) => eq(key, word)) ?? word);
    }
    table = command === "format-table" || command === "ft" || ((command === "select-object" || command === "select") && properties.length <= 4);
    if (command === "format-list" || command === "fl") table = false;
  }
  if (items.length === 0) return [];
  return table ? tableLines(items, properties) : items.flatMap((item) => listLines(item, properties));
}

function matchesFilter(filter: string | undefined, item: Item): boolean | null {
  if (filter === undefined) return true;
  const text = strip(filter.trim()).replace(/^\{([\s\S]*)\}$/, "$1").trim();
  if (text === "*") return true;
  const found = text.match(/^(\w+)\s+-(eq|like)\s+(?:'([^']*)'|"([^"]*)"|(\S+))$/i);
  if (!found) return null;
  const actual = (item[Object.keys(item).find((key) => eq(key, found[1])) ?? ""] ?? "").toLowerCase();
  const wanted = (found[3] ?? found[4] ?? found[5]).toLowerCase();
  if (found[2].toLowerCase() === "eq") return actual === wanted;
  return new RegExp(`^${wanted.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`).test(actual);
}

function notFound(label: string, identity: string, topology: AdTopology) {
  return `${label} : Cannot find an object with identity: '${identity}' under: '${configDn(topology)}'.`;
}

// ---- cmdlets --------------------------------------------------------------------------------------

function siteItem(topology: AdTopology, site: string): Item {
  return { DistinguishedName: siteDn(topology, site), Name: site, ObjectClass: "site" };
}

function subnetItem(topology: AdTopology, subnet: { cidr: string; site: string }): Item {
  return {
    DistinguishedName: `CN=${subnet.cidr},CN=Subnets,CN=Sites,${configDn(topology)}`,
    Location: "",
    Name: subnet.cidr,
    ObjectClass: "subnet",
    Site: siteDn(topology, subnet.site),
  };
}

function linkItem(topology: AdTopology, link: AdTopology["siteLinks"][number]): Item {
  return {
    Cost: String(link.cost),
    DistinguishedName: `CN=${link.name},CN=Inter-Site Transports,CN=Sites,${configDn(topology)}`,
    Name: link.name,
    ObjectClass: "siteLink",
    ReplicationFrequencyInMinutes: String(link.interval),
    SitesIncluded: `{${link.sites.map((site) => siteDn(topology, site)).join(", ")}}`,
  };
}

function dcItem(topology: AdTopology, dc: AdTopologyDc): Item {
  const held = ROLES.filter((role) => eq(topology.fsmo[role], dc.name));
  return {
    ComputerObjectDN: `CN=${upper(dc.name)},OU=Domain Controllers,${domainDn(topology.forest)}`,
    DefaultPartition: domainDn(topology.forest),
    Domain: topology.forest,
    Enabled: "True",
    Forest: topology.forest,
    HostName: hostName(topology, dc.name.toLowerCase()),
    IPv4Address: dc.ip,
    IsGlobalCatalog: dc.gc ? "True" : "False",
    IsReadOnly: "False",
    Name: upper(dc.name),
    NTDSSettingsObjectDN: ntdsDn(topology, dc),
    OperatingSystem: dc.os ?? "Windows Server 2025 Standard",
    OperationMasterRoles: `{${held.join(", ")}}`,
    Site: dc.site,
  };
}

function withTopology(state: MachineState, change: (topology: AdTopology) => void) {
  const next = structuredClone(state);
  change(next.topology!);
  return next;
}

function getSites(state: MachineState, rest: string, tail: string | undefined): TopologyResult {
  const topology = state.topology!;
  const identity = identityOf(rest);
  const filter = param(rest, "Filter");
  const items = topology.sites.map((site) => siteItem(topology, site));
  if (identity) {
    const found = items.filter((item) => eq(item.Name, identity) || eq(item.DistinguishedName, identity));
    return { state, lines: found.length ? render(found, Object.keys(found[0]), tail) : [notFound("Get-ADReplicationSite", identity, topology)] };
  }
  if (filter === undefined) return { state, lines: ["Get-ADReplicationSite : Either the Filter or the Identity parameter must be specified."] };
  const found = items.filter((item) => matchesFilter(filter, item));
  return { state, lines: render(found, Object.keys(items[0]), tail) };
}

function newSite(state: MachineState, rest: string): TopologyResult {
  const topology = state.topology!;
  const name = param(rest, "Name") ?? firstArgument(rest);
  if (!name) return { state, lines: [missingParam("New-ADReplicationSite", "Name")] };
  const clean = strip(name);
  if (findSite(topology, clean)) return { state, lines: ["New-ADReplicationSite : An attempt was made to add an object to the directory with a name that is already in use"] };
  return { state: withTopology(state, (t) => t.sites.push(clean)), lines: [] };
}

function getSubnets(state: MachineState, rest: string, tail: string | undefined): TopologyResult {
  const topology = state.topology!;
  const identity = identityOf(rest);
  const items = topology.subnets.map((subnet) => subnetItem(topology, subnet));
  const all = ["DistinguishedName", "Location", "Name", "ObjectClass", "Site"];
  if (identity) {
    const found = items.filter((item) => eq(item.Name, strip(identity)));
    return { state, lines: found.length ? render(found, all, tail) : [notFound("Get-ADReplicationSubnet", identity, topology)] };
  }
  const filter = param(rest, "Filter");
  if (filter === undefined) return { state, lines: ["Get-ADReplicationSubnet : Either the Filter or the Identity parameter must be specified."] };
  return { state, lines: render(items.filter((item) => matchesFilter(filter, item)), all, tail) };
}

function newSubnet(state: MachineState, rest: string): TopologyResult {
  const topology = state.topology!;
  const name = param(rest, "Name") ?? firstArgument(rest);
  if (!name) return { state, lines: [missingParam("New-ADReplicationSubnet", "Name")] };
  const cidr = strip(name);
  const site = param(rest, "Site");
  const parsed = parseCidr(cidr);
  if (typeof parsed === "string") return { state, lines: [`New-ADReplicationSubnet : ${parsed}`] };
  if (topology.subnets.some((subnet) => eq(subnet.cidr, cidr))) return { state, lines: ["New-ADReplicationSubnet : An attempt was made to add an object to the directory with a name that is already in use"] };
  if (site !== undefined && !findSite(topology, strip(site))) return { state, lines: ["New-ADReplicationSubnet : Directory object not found"] };
  const assigned = site === undefined ? undefined : findSite(topology, strip(site));
  return { state: withTopology(state, (t) => t.subnets.push({ cidr, site: assigned ?? "" })), lines: [] };
}

function getLinks(state: MachineState, rest: string, tail: string | undefined): TopologyResult {
  const topology = state.topology!;
  const identity = identityOf(rest);
  const items = topology.siteLinks.map((link) => linkItem(topology, link));
  const all = ["Cost", "DistinguishedName", "Name", "ObjectClass", "ReplicationFrequencyInMinutes", "SitesIncluded"];
  if (identity) {
    const found = items.filter((item) => eq(item.Name, strip(identity)));
    return { state, lines: found.length ? render(found, all, tail) : [notFound("Get-ADReplicationSiteLink", identity, topology)] };
  }
  const filter = param(rest, "Filter");
  if (filter === undefined) return { state, lines: ["Get-ADReplicationSiteLink : Either the Filter or the Identity parameter must be specified."] };
  return { state, lines: render(items.filter((item) => matchesFilter(filter, item)), all, tail) };
}

function resolveSites(topology: AdTopology, names: string[], label: string): string[] | string {
  const out: string[] = [];
  for (const name of names) {
    const site = findSite(topology, name);
    if (!site) return `${label} : Directory object not found`;
    out.push(site);
  }
  return out;
}

function newLink(state: MachineState, rest: string): TopologyResult {
  const topology = state.topology!;
  const name = param(rest, "Name") ?? firstArgument(rest);
  if (!name) return { state, lines: [missingParam("New-ADReplicationSiteLink", "Name")] };
  const clean = strip(name);
  const included = listOf(param(rest, "SitesIncluded"));
  if (included.length < 2) return { state, lines: ["New-ADReplicationSiteLink : A site link must include at least two sites. Specify them with -SitesIncluded."] };
  if (topology.siteLinks.some((link) => eq(link.name, clean))) return { state, lines: ["New-ADReplicationSiteLink : An attempt was made to add an object to the directory with a name that is already in use"] };
  const sites = resolveSites(topology, included, "New-ADReplicationSiteLink");
  if (typeof sites === "string") return { state, lines: [sites] };
  const cost = Number(strip(param(rest, "Cost") ?? "100"));
  const interval = Number(strip(param(rest, "ReplicationFrequencyInMinutes") ?? "180"));
  if (!Number.isInteger(cost) || cost < 1) return { state, lines: ["New-ADReplicationSiteLink : Cannot validate argument on parameter 'Cost'. The cost must be a whole number of at least 1."] };
  if (!Number.isInteger(interval) || interval < 15 || interval > 10080) return { state, lines: ["New-ADReplicationSiteLink : Cannot validate argument on parameter 'ReplicationFrequencyInMinutes'. The interval must be between 15 and 10080 minutes."] };
  return { state: withTopology(state, (t) => t.siteLinks.push({ name: clean, sites, cost, interval })), lines: [] };
}

function setLink(state: MachineState, rest: string): TopologyResult {
  const topology = state.topology!;
  const identity = identityOf(rest);
  if (!identity) return { state, lines: [missingParam("Set-ADReplicationSiteLink", "Identity")] };
  const link = topology.siteLinks.find((item) => eq(item.name, strip(identity)));
  if (!link) return { state, lines: [notFound("Set-ADReplicationSiteLink", identity, topology)] };
  const included = param(rest, "SitesIncluded");
  const cost = param(rest, "Cost");
  const interval = param(rest, "ReplicationFrequencyInMinutes");
  if (included === undefined && cost === undefined && interval === undefined) return { state, lines: [] };
  let sites = [...link.sites];
  if (included !== undefined) {
    const table = included.match(/^@\{([\s\S]*)\}$/);
    if (table) {
      const edit = table[1].match(/^\s*(Add|Remove|Replace)\s*=\s*([\s\S]+?)\s*$/i);
      if (!edit) return { state, lines: ["Set-ADReplicationSiteLink : The -SitesIncluded hash table must use Add, Remove or Replace."] };
      const names = listOf(edit[2].replace(/;/g, ","));
      const found = resolveSites(topology, names, "Set-ADReplicationSiteLink");
      if (typeof found === "string") return { state, lines: [found] };
      const verb = edit[1].toLowerCase();
      if (verb === "add") sites = [...sites, ...found.filter((site) => !sites.some((item) => eq(item, site)))];
      else if (verb === "remove") sites = sites.filter((site) => !found.some((item) => eq(item, site)));
      else sites = found;
    } else {
      const found = resolveSites(topology, listOf(included), "Set-ADReplicationSiteLink");
      if (typeof found === "string") return { state, lines: [found] };
      sites = found;
    }
    if (sites.length < 2) return { state, lines: ["Set-ADReplicationSiteLink : A site link must include at least two sites."] };
  }
  const newCost = cost === undefined ? link.cost : Number(strip(cost));
  const newInterval = interval === undefined ? link.interval : Number(strip(interval));
  if (!Number.isInteger(newCost) || newCost < 1) return { state, lines: ["Set-ADReplicationSiteLink : Cannot validate argument on parameter 'Cost'. The cost must be a whole number of at least 1."] };
  if (!Number.isInteger(newInterval) || newInterval < 15 || newInterval > 10080) return { state, lines: ["Set-ADReplicationSiteLink : Cannot validate argument on parameter 'ReplicationFrequencyInMinutes'. The interval must be between 15 and 10080 minutes."] };
  return {
    state: withTopology(state, (t) => {
      const target = t.siteLinks.find((item) => eq(item.name, link.name))!;
      target.sites = sites;
      target.cost = newCost;
      target.interval = newInterval;
    }),
    lines: [],
  };
}

function getControllers(state: MachineState, rest: string, tail: string | undefined): TopologyResult {
  const topology = state.topology!;
  const all = Object.keys(dcItem(topology, topology.dcs[0]));
  const identity = identityOf(rest);
  if (identity) {
    const dc = findDc(topology, strip(identity));
    return { state, lines: dc ? render([dcItem(topology, dc)], all, tail) : [`Get-ADDomainController : Cannot find an object with identity: '${identity}' under: '${domainDn(topology.forest)}'.`] };
  }
  const filter = param(rest, "Filter");
  if (filter === undefined) return { state, lines: ["Get-ADDomainController : Specify -Identity or -Filter. Use -Filter * to list every domain controller."] };
  const items = topology.dcs.map((dc) => dcItem(topology, dc)).filter((item) => matchesFilter(filter, item));
  return { state, lines: render(items, all, tail) };
}

function getDomain(state: MachineState, tail: string | undefined): TopologyResult {
  const topology = state.topology!;
  const root = domainDn(topology.forest);
  const host = (name: string) => hostName(topology, name.toLowerCase());
  const item: Item = {
    DistinguishedName: root,
    DNSRoot: topology.forest,
    DomainMode: topology.domainMode ?? "Windows2025Domain",
    Forest: topology.forest,
    InfrastructureMaster: host(topology.fsmo.InfrastructureMaster),
    Name: topology.netbios.toLowerCase(),
    NetBIOSName: topology.netbios,
    PDCEmulator: host(topology.fsmo.PDCEmulator),
    RIDMaster: host(topology.fsmo.RIDMaster),
    ReplicaDirectoryServers: `{${topology.dcs.map((dc) => host(dc.name)).join(", ")}}`,
  };
  return { state, lines: render([item], Object.keys(item), tail) };
}

function getForest(state: MachineState, tail: string | undefined): TopologyResult {
  const topology = state.topology!;
  const host = (name: string) => hostName(topology, name.toLowerCase());
  const item: Item = {
    ApplicationPartitions: `{DC=ForestDnsZones,${domainDn(topology.forest)}, DC=DomainDnsZones,${domainDn(topology.forest)}}`,
    DomainNamingMaster: host(topology.fsmo.DomainNamingMaster),
    Domains: `{${topology.forest}}`,
    ForestMode: topology.forestMode ?? "Windows2025Forest",
    GlobalCatalogs: `{${topology.dcs.filter((dc) => dc.gc).map((dc) => host(dc.name)).join(", ")}}`,
    Name: topology.forest,
    RootDomain: topology.forest,
    SchemaMaster: host(topology.fsmo.SchemaMaster),
    Sites: `{${topology.sites.join(", ")}}`,
  };
  return { state, lines: render([item], Object.keys(item), tail) };
}

function moveServer(state: MachineState, rest: string): TopologyResult {
  const topology = state.topology!;
  const identity = identityOf(rest);
  if (!identity) return { state, lines: [missingParam("Move-ADDirectoryServer", "Identity")] };
  const dc = findDc(topology, strip(identity));
  if (!dc) return { state, lines: [`Move-ADDirectoryServer : Cannot find an object with identity: '${identity}' under: '${configDn(topology)}'.`] };
  const siteName = param(rest, "Site");
  if (!siteName) return { state, lines: [missingParam("Move-ADDirectoryServer", "Site")] };
  const site = findSite(topology, strip(siteName));
  if (!site) return { state, lines: ["Move-ADDirectoryServer : Directory object not found"] };
  return { state: withTopology(state, (t) => (findDc(t, dc.name)!.site = site)), lines: [] };
}

function roleOf(value: string): (typeof ROLES)[number] | null {
  const numbered = ["PDCEmulator", "RIDMaster", "InfrastructureMaster", "SchemaMaster", "DomainNamingMaster"];
  if (/^\d+$/.test(value)) return (numbered[Number(value)] as (typeof ROLES)[number] | undefined) ?? null;
  return ROLES.find((role) => eq(role, value)) ?? null;
}

function moveRoles(state: MachineState, rest: string): TopologyResult {
  const topology = state.topology!;
  const identity = identityOf(rest);
  if (!identity) return { state, lines: [missingParam("Move-ADDirectoryServerOperationMasterRole", "Identity")] };
  const dc = findDc(topology, strip(identity));
  if (!dc) return { state, lines: [`Move-ADDirectoryServerOperationMasterRole : Cannot find an object with identity: '${identity}' under: '${configDn(topology)}'.`] };
  const requested = listOf(param(rest, "OperationMasterRole"));
  if (requested.length === 0) return { state, lines: [missingParam("Move-ADDirectoryServerOperationMasterRole", "OperationMasterRole")] };
  const roles: Array<(typeof ROLES)[number]> = [];
  for (const word of requested) {
    const role = roleOf(word);
    if (!role) return { state, lines: [`Move-ADDirectoryServerOperationMasterRole : Cannot bind parameter 'OperationMasterRole'. Cannot convert value "${word}" to type "Microsoft.ActiveDirectory.Management.ADOperationMasterRole".`] };
    roles.push(role);
  }
  const next = withTopology(state, (t) => roles.forEach((role) => (t.fsmo[role] = dc.name)));
  if (flag(rest, "Force") || /-Confirm\s*:\s*\$false/i.test(rest)) return { state: next, lines: [] };
  return {
    state,
    lines: [],
    confirm: {
      prompt: `Move operation master role(s)\nDo you want to move the role(s) ${roles.join(", ")} to ${upper(dc.name)}?\n[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"): `,
      action: { type: "replace", state: next },
    },
  };
}

function setObject(state: MachineState, rest: string): TopologyResult {
  const topology = state.topology!;
  const identity = identityOf(rest);
  if (!identity) return { state, lines: [missingParam("Set-ADObject", "Identity")] };
  const dc = topology.dcs.find((item) => eq(ntdsDn(topology, item), strip(identity)));
  if (!dc) return { state, lines: [notFound("Set-ADObject", identity, topology)] };
  const options = rest.match(/-Replace\s+@\{\s*options\s*=\s*['"]?(\d+)['"]?\s*\}/i);
  if (!options) return { state, lines: ["Set-ADObject : This simulation only changes the NTDS Settings options value, for example -Replace @{options='1'}."] };
  return { state: withTopology(state, (t) => (findDc(t, dc.name)!.gc = (Number(options[1]) & 1) === 1)), lines: [] };
}

// ---- functional levels and demotion ---------------------------------------------------------------

const LEVELS = ["Windows2008R2", "Windows2012", "Windows2012R2", "Windows2016", "Windows2025"];

function levelOf(mode: string) {
  return LEVELS.findIndex((level) => mode.startsWith(level));
}

function dcLevel(dc: AdTopologyDc) {
  return /2025/.test(dc.os ?? "2025") ? 4 : /2016|2019/.test(dc.os ?? "") ? 3 : 2;
}

function setMode(state: MachineState, rest: string, kind: "Domain" | "Forest"): TopologyResult {
  const topology = state.topology!;
  const cmdlet = `Set-AD${kind}Mode`;
  const identity = identityOf(rest);
  if (!identity) return { state, lines: [missingParam(cmdlet, "Identity")] };
  if (!eq(strip(identity), topology.forest) && !(kind === "Domain" && eq(strip(identity), domainDn(topology.forest)))) return { state, lines: [`${cmdlet} : Cannot find an object with identity: '${identity}' under: '${domainDn(topology.forest)}'.`] };
  const asked = param(rest, `${kind}Mode`);
  if (!asked) return { state, lines: [missingParam(cmdlet, `${kind}Mode`)] };
  const mode = strip(asked);
  const level = levelOf(mode);
  if (level < 0 || !new RegExp(`${kind}$`, "i").test(mode)) return { state, lines: [`${cmdlet} : Cannot bind parameter '${kind}Mode'. Cannot convert value "${mode}" to type "Microsoft.ActiveDirectory.Management.AD${kind}Mode". Use a name such as Windows2025${kind}.`] };
  const currentName = kind === "Domain" ? (topology.domainMode ?? "Windows2025Domain") : (topology.forestMode ?? "Windows2025Forest");
  if (level < levelOf(currentName)) return { state, lines: [`${cmdlet} : The functional level cannot be lowered. The ${kind.toLowerCase()} is already at ${currentName}.`] };
  if (level === levelOf(currentName)) return { state, lines: [`${cmdlet} : The ${kind.toLowerCase()} is already at ${currentName}.`] };
  if (topology.dcs.some((dc) => dcLevel(dc) < level)) {
    return { state, lines: [`${cmdlet} : The functional level of the ${kind.toLowerCase()} cannot be raised to ${mode}, because there are domain controllers in the ${kind.toLowerCase()} that run an older release and do not support it.`] };
  }
  if (kind === "Forest" && levelOf(topology.domainMode ?? "Windows2025Domain") < level) return { state, lines: [`${cmdlet} : The forest functional level cannot be raised to ${mode} until the domain functional level has been raised to the same release.`] };
  const apply = withTopology(state, (t) => {
    if (kind === "Domain") t.domainMode = mode;
    else t.forestMode = mode;
  });
  const skip = /-Confirm\s*:\s*\$false/i.test(rest) || flag(rest, "Force");
  if (skip) return { state: apply, lines: [] };
  return {
    state,
    lines: [],
    confirm: { prompt: `Confirm\nAre you sure you want to perform this action?\nPerforming the operation "${cmdlet}" on target "${topology.forest}".\n[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"): `, action: { type: "replace", state: apply } },
  };
}

function demote(state: MachineState, rest: string, target: AdTopologyDc, remote: boolean): TopologyResult {
  const topology = state.topology!;
  const PRE = "Uninstall-ADDSDomainController : Verification of prerequisites for Domain Controller demotion failed.";
  const fail = (text: string): TopologyResult => ({ state, lines: [`${PRE} ${text}`] });
  const inline = rest.match(/-LocalAdministratorPassword\s+\(\s*ConvertTo-SecureString\s+(?:"([^"]*)"|'([^']*)')/i);
  const variable = param(rest, "LocalAdministratorPassword")?.match(/^\$(?:using:)?(\w+)$/i);
  const password = inline ? (inline[1] ?? inline[2] ?? "") : variable ? topology.secrets[variable[1].toLowerCase()] : undefined;
  if (password === undefined) return { state, lines: [missingParam("Uninstall-ADDSDomainController", "LocalAdministratorPassword").replace("System.String", "System.Security.SecureString")] };
  if (topology.dcs.length === 1) return fail("This is the last domain controller in the domain. Demoting it would delete the domain.");
  if (!strongPassword(password)) return fail("The local Administrator password does not meet the complexity requirements. Use at least 8 characters from three of: lowercase, uppercase, digits and symbols.");
  const held = ROLES.filter((role) => eq(topology.fsmo[role], target.name));
  const others = topology.dcs.filter((dc) => dc !== target);
  if (held.length > 0 && !flag(rest, "DemoteOperationMasterRole")) return fail(`${upper(target.name)} holds the operations master roles ${held.join(", ")}. Move them to another domain controller first, or add -DemoteOperationMasterRole.`);
  if (target.gc && !others.some((dc) => dc.gc)) return fail(`${upper(target.name)} is the only Global Catalog server. Make another domain controller a Global Catalog first, or logons will fail.`);
  if (!flag(rest, "Force")) return fail("Confirmation is required. Add -Force to run the demotion without a prompt.");
  const next = structuredClone(state);
  const t = next.topology!;
  const moveTo = others.find((dc) => dc.gc) ?? others[0];
  for (const role of held) t.fsmo[role] = moveTo.name;
  t.dcs = t.dcs.filter((dc) => !eq(dc.name, target.name));
  const lines = ["The server was demoted and removed from the domain controllers.", ...(held.length > 0 ? [`The operations master roles ${held.join(", ")} were transferred to ${upper(moveTo.name)}.`] : [])];
  if (remote) return { state: next, lines: lines.map((line) => `[${upper(target.name)}] ${line}`) };
  return { state: next, lines, restart: true };
}

function uninstall(state: MachineState, text: string): TopologyResult {
  const topology = state.topology!;
  const remoteName = text.match(/^invoke-command\b[^{]*-ComputerName\s+("[^"]*"|'[^']*'|[^\s,{]+)/i);
  const block = text.match(/\{([\s\S]*)\}/);
  const body = (block ? block[1] : text).trim();
  if (!/^invoke-command/i.test(text)) {
    const own = findDc(topology, state.hostname);
    if (!own) return { state, lines: ["Uninstall-ADDSDomainController : This computer is not a domain controller."] };
    return demote(state, text.replace(/^\S*/, ""), own, false);
  }
  const name = strip(remoteName![1]);
  const dc = findDc(topology, name);
  if (!dc) return { state, lines: [`[${name}] Connecting to remote server ${name} failed with the following error message : WinRM cannot process the request because the server name cannot be resolved to a domain controller.`] };
  const command = body.match(/Uninstall-ADDSDomainController\b([\s\S]*)$/i);
  if (!command) return { state, lines: [] };
  if (eq(dc.name, state.hostname)) return demote(state, command[1], dc, false);
  return demote(state, command[1], dc, true);
}

// ---- promoting the server -------------------------------------------------------------------------

const PREREQ = "Install-ADDSDomainController : Verification of prerequisites for Domain Controller promotion failed.";

function promote(state: MachineState, rest: string, now: string): TopologyResult {
  const topology = state.topology!;
  const fail = (text: string): TopologyResult => ({ state, lines: [`${PREREQ} ${text}`] });
  if (!state.features.find((feature) => feature.name === "AD-Domain-Services")?.installed) return { state, lines: [psTermError("Install-ADDSDomainController")] };
  const domain = param(rest, "DomainName");
  if (!domain) return { state, lines: [missingParam("Install-ADDSDomainController", "DomainName")] };
  if (isPromoted(state)) return fail("This computer is already a domain controller.");
  if (!eq(strip(domain), topology.forest)) return fail(`The specified domain ${strip(domain)} either does not exist or could not be contacted.`);
  const hq = topology.dcs[0];
  if (!state.adapters.some((adapter) => adapter.dns.includes(hq.ip))) return fail(`The specified domain ${topology.forest} either does not exist or could not be contacted. Point this server's DNS client at ${hq.ip} first.`);
  const inline = rest.match(/-SafeModeAdministratorPassword\s+\(\s*ConvertTo-SecureString\s+(?:"([^"]*)"|'([^']*)')/i);
  const variable = param(rest, "SafeModeAdministratorPassword")?.match(/^\$(\w+)$/);
  const password = inline ? (inline[1] ?? inline[2] ?? "") : variable ? topology.secrets[variable[1].toLowerCase()] : undefined;
  if (password === undefined) return { state, lines: [missingParam("Install-ADDSDomainController", "SafeModeAdministratorPassword").replace("System.String", "System.Security.SecureString")] };
  if (!strongPassword(password)) return fail("The Directory Services Restore Mode password does not meet the complexity requirements. Use at least 8 characters from three of: lowercase, uppercase, digits and symbols.");
  const asked = param(rest, "SiteName");
  let site: string;
  if (asked !== undefined) {
    const found = findSite(topology, strip(asked));
    if (!found) return fail(`The site name "${strip(asked)}" does not exist in the domain. Create it with New-ADReplicationSite first.`);
    site = found;
  } else {
    site = siteForAddress(topology, state.adapters[0].ipv4) ?? HQ_SITE;
  }
  const installDns = !/-InstallDns\s*:?\s*\$false/i.test(rest);
  let next = structuredClone(state);
  next.topology!.dcs.push({ name: upper(state.hostname), ip: state.adapters[0].ipv4, site, gc: !flag(rest, "NoGlobalCatalog") });
  if (installDns) next = reduce(next, { type: "feature.install", name: "DNS" }, now);
  next = reduce(next, { type: "computer.restart" }, now);
  if (!flag(rest, "Force")) {
    return {
      state,
      lines: [],
      confirm: {
        prompt: 'The target server will be configured as a domain controller and restarted when this operation is complete.\nDo you want to continue with this operation?\n[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"): ',
        action: { type: "replace", state: next },
      },
    };
  }
  return { state: next, lines: ["WARNING: A delegation for this DNS server cannot be created because the authoritative parent zone cannot be found or it does not run Windows DNS server."], restart: true };
}

// ---- native tools ---------------------------------------------------------------------------------

function stamp(now: string) {
  return now.replace("T", " ").slice(0, 19);
}

function netdom(state: MachineState, words: string[]): string[] {
  const topology = state.topology!;
  if (words[0]?.toLowerCase() !== "query" || words[1]?.toLowerCase() !== "fsmo") return ["The syntax of this command is:", "", "NETDOM QUERY /Domain:<domain> FSMO"];
  const rows: Array<[string, (typeof ROLES)[number]]> = [
    ["Schema master", "SchemaMaster"],
    ["Domain naming master", "DomainNamingMaster"],
    ["PDC", "PDCEmulator"],
    ["RID pool manager", "RIDMaster"],
    ["Infrastructure master", "InfrastructureMaster"],
  ];
  return [...rows.map(([label, role]) => `${padRight(label, 28)}${hostName(topology, topology.fsmo[role].toLowerCase())}`), "The command completed successfully."];
}

function nltest(state: MachineState, words: string[]): string[] {
  const topology = state.topology!;
  const option = (words[0] ?? "").toLowerCase();
  if (option === "/dsgetsite") {
    const own = findDc(topology, state.hostname)?.site ?? siteForAddress(topology, state.adapters[0].ipv4);
    return own ? [own, "The command completed successfully"] : ["Getting site name failed: Status = 1919 0x77f ERROR_NO_SITENAME", "The command completed successfully"];
  }
  if (option.startsWith("/dsgetdc:")) {
    const own = findDc(topology, state.hostname)?.site ?? siteForAddress(topology, state.adapters[0].ipv4) ?? HQ_SITE;
    const local = topology.dcs.find((dc) => eq(dc.site, own)) ?? topology.dcs[0];
    return [
      `           DC: \\\\${hostName(topology, local.name.toLowerCase())}`,
      `      Address: \\\\${local.ip}`,
      `     Dom Name: ${topology.forest}`,
      `  Forest Name: ${topology.forest}`,
      ` Dc Site Name: ${local.site}`,
      `Our Site Name: ${own}`,
      "The command completed successfully",
    ];
  }
  return ["Usage: nltest [/OPTIONS]", "  /DSGETSITE - get the site this computer is in", "  /DSGETDC:<domain> - find a domain controller"];
}

function repadmin(state: MachineState, words: string[], now: string): string[] {
  const topology = state.topology!;
  const option = (words[0] ?? "").toLowerCase();
  const healthy = replicationPairs(topology);
  const path = (dc: AdTopologyDc) => `${dc.site}\\${upper(dc.name)}`;
  if (option === "/replsummary") {
    const row = (dc: AdTopologyDc, ok: boolean) => ` ${padRight(upper(dc.name), 19)}${padRight(ok ? "04m:12s" : "N/A", 17)}${ok ? "0 /   1" : "0 /   0"}    0`;
    const ok = (dc: AdTopologyDc) => healthy.filter((pair) => pair[0] === dc || pair[1] === dc).some((pair) => pair[2]);
    const lines = ["Replication Summary Start Time: " + stamp(now), "", "Beginning data collection for replication summary, this may take awhile:", "  .....", "", "", "Source DSA          largest delta    fails/total %%   error"];
    lines.push(...topology.dcs.map((dc) => row(dc, ok(dc))), "", "Destination DSA     largest delta    fails/total %%   error");
    lines.push(...topology.dcs.map((dc) => row(dc, ok(dc))), "");
    if (!replicationHealthy(topology) && topology.dcs.length > 1) lines.push("No inbound replication partners were found for one or more domain controllers.", "");
    return lines;
  }
  if (option === "/showrepl") {
    const target = findDc(topology, words[1] && !words[1].startsWith("/") ? words[1] : state.hostname) ?? topology.dcs[0];
    const lines = ["", `Repadmin: running command /showrepl against full DC ${hostName(topology, target.name.toLowerCase())}`, `${path(target)}`, "DSA Options: " + (target.gc ? "IS_GC" : "(none)"), `Site Options: (none)`, "", "==== INBOUND NEIGHBORS ======================================", ""];
    const partners = healthy.filter((pair) => (pair[0] === target || pair[1] === target) && pair[2]).map((pair) => (pair[0] === target ? pair[1] : pair[0]));
    if (partners.length === 0) lines.push("(no inbound neighbors)", "");
    for (const partner of partners) {
      lines.push(`DC=${topology.forest.split(".").join(",DC=")}`, `    ${path(partner)} via RPC`, `        DSA object GUID: 3c5d1e2a-8b47-4f10-9a6e-${partner.ip.split(".").map((part) => Number(part).toString(16).padStart(2, "0")).join("")}aa`, `        Last attempt @ ${stamp(now)} was successful.`, "");
    }
    return lines;
  }
  if (option === "/syncall") {
    const target = findDc(topology, state.hostname) ?? topology.dcs[0];
    const ok = replicationHealthy(topology);
    return ["", `Syncing all NC's held on ${upper(target.name)}.`, `Syncing partition: ${domainDn(topology.forest)}`, ok ? "CALLBACK MESSAGE: SyncAll Finished." : "No replication partners are reachable from this site.", ok ? "" : "SyncAll terminated with errors.", ...(ok ? ["SyncAll terminated with no errors."] : [])].filter((line, index, all) => line !== "" || index === 0 || all[index - 1] !== "");
  }
  return ["Usage: repadmin /replsummary | /showrepl [dc] | /syncall"];
}

function dcdiag(state: MachineState, words: string[]): string[] {
  const topology = state.topology!;
  const server = words.map((word) => word.match(/^\/s:(.+)$/i)?.[1]).find(Boolean);
  const home = server ? findDc(topology, server) : findDc(topology, state.hostname);
  if (!home) {
    return server
      ? [`[${server}] LDAP bind failed with error 8250, A directory service error has occurred.`, "Ldap search capability attribute search failed on server " + server]
      : ["", "Directory Server Diagnosis", "", "Performing initial setup:", "   Trying to find home server...", "   This computer is not a domain controller. Run dcdiag on a domain controller, or use /s:<domain controller>.", ""];
  }
  const all = words.some((word) => /^\/(e|a)$/i.test(word));
  const targets = all ? topology.dcs : [home];
  const lines = ["", "Directory Server Diagnosis", "", "Performing initial setup:", "   Trying to find home server...", `   Home Server = ${upper(home.name)}`, "   * Identified AD Forest.", "   Done gathering initial info.", "", "Doing initial required tests", ""];
  for (const dc of targets) {
    lines.push(`   Testing server: ${dc.site}\\${upper(dc.name)}`);
    for (const result of diagnose(topology, dc)) {
      lines.push(`      Starting test: ${result.test}`);
      if (!result.passed) lines.push(`         [${upper(dc.name)}] ${result.detail}`);
      lines.push(`         ......................... ${upper(dc.name)} ${result.passed ? "passed" : "failed"} test ${result.test}`);
    }
    lines.push("");
  }
  return lines;
}

// ---- entry point ----------------------------------------------------------------------------------

export function topologyStatement(state: MachineState, statement: string, now: string): TopologyResult | null {
  if (!isTopologyStatement(state, statement)) return null;
  const text = statement.trim();
  const secure = text.match(SECURE);
  if (secure) {
    const next = structuredClone(state);
    next.topology!.secrets[secure[1].toLowerCase()] = secure[2] ?? secure[3] ?? "";
    return { state: next, lines: [] };
  }
  const first = firstWord(text);
  if (NATIVE.has(first)) {
    const words = text.split(/\s+/).slice(1);
    const lines = first === "repadmin" ? repadmin(state, words, now) : first === "dcdiag" ? dcdiag(state, words) : first === "nltest" ? nltest(state, words) : netdom(state, words);
    return { state, lines };
  }
  const pipe = text.indexOf("|");
  const body = pipe === -1 ? text : text.slice(0, pipe).trim();
  const tail = pipe === -1 ? undefined : text.slice(pipe + 1).trim();
  const rest = body.replace(/^\S*/, "").trim();
  if (first === "get-addomain" || first === "get-adforest") {
    return first === "get-addomain" ? getDomain(state, tail) : getForest(state, tail);
  }
  if (first === "install-addsdomaincontroller") return promote(state, rest, now);
  if (first === "uninstall-addsdomaincontroller" || first === "invoke-command") return uninstall(state, text);
  switch (first) {
    case "get-adreplicationsite":
      return getSites(state, rest, tail);
    case "new-adreplicationsite":
      return newSite(state, rest);
    case "get-adreplicationsubnet":
      return getSubnets(state, rest, tail);
    case "new-adreplicationsubnet":
      return newSubnet(state, rest);
    case "get-adreplicationsitelink":
      return getLinks(state, rest, tail);
    case "new-adreplicationsitelink":
      return newLink(state, rest);
    case "set-adreplicationsitelink":
      return setLink(state, rest);
    case "get-addomaincontroller":
      return getControllers(state, rest, tail);
    case "move-addirectoryserver":
      return moveServer(state, rest);
    case "move-addirectoryserveroperationmasterrole":
      return moveRoles(state, rest);
    case "set-adobject":
      return setObject(state, rest);
    case "set-addomainmode":
      return setMode(state, rest, "Domain");
    case "set-adforestmode":
      return setMode(state, rest, "Forest");
    default:
      return null;
  }
}
