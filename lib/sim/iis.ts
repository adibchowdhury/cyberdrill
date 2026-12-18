import { psTermError } from "./format";
import { lookup, normalizePath } from "./fs";
import { parseCommand, takeOne, tokenize } from "./parse";
import type { IisBinding, IisCertificate, IisPool, IisSite, IisState, MachineState, PsObject } from "./types";

// Internet Information Services on one server: sites, bindings, application pools, the computer's certificates, HTTP redirect
// and request logging, through the WebAdministration cmdlets. Only machines with state.iis use it. There is no IIS Manager
// window, no appcmd and no URL Rewrite module: the redirect is done with the HTTP Redirect role service on its own site.
// Invoke-WebRequest only talks to sites on this server and treats every name in `dnsNames` as resolving to it.

export type IisResult = { state: MachineState; lines: string[] };
export type IisRows = { type: string; rows: PsObject[] };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const LABELS: Record<string, string> = {
  "new-website": "New-Website",
  "remove-website": "Remove-Website",
  "start-website": "Start-Website",
  "stop-website": "Stop-Website",
  "get-website": "Get-Website",
  "new-webbinding": "New-WebBinding",
  "remove-webbinding": "Remove-WebBinding",
  "get-webbinding": "Get-WebBinding",
  "new-webapppool": "New-WebAppPool",
  "remove-webapppool": "Remove-WebAppPool",
  "start-webapppool": "Start-WebAppPool",
  "stop-webapppool": "Stop-WebAppPool",
  "restart-webapppool": "Restart-WebAppPool",
  "get-webapppoolstate": "Get-WebAppPoolState",
  "set-itemproperty": "Set-ItemProperty",
  "get-itemproperty": "Get-ItemProperty",
  "set-webconfigurationproperty": "Set-WebConfigurationProperty",
  "get-webconfigurationproperty": "Get-WebConfigurationProperty",
  "import-module": "Import-Module",
  "invoke-webrequest": "Invoke-WebRequest",
  iisreset: "iisreset",
  "iisreset.exe": "iisreset",
};
const SOURCES = new Set(["get-website", "get-webbinding", "invoke-webrequest"]);
const LISTERS = new Set(["get-childitem", "gci", "dir", "ls"]);
const ALIASES: Record<string, string> = { iwr: "invoke-webrequest", "curl": "invoke-webrequest" };
const IIS_LISTS: Record<string, string> = { "iis:\\apppools": "pools", "iis:\\sites": "sites" };

export function defaultIis(): IisState {
  return {
    sites: [
      {
        id: 1,
        name: "Default Web Site",
        physicalPath: "%SystemDrive%\\inetpub\\wwwroot",
        state: "Started",
        appPool: "DefaultAppPool",
        bindings: [{ protocol: "http", address: "*", port: 80, hostHeader: "", sslFlags: 0, thumbprint: null }],
        logDirectory: "%SystemDrive%\\inetpub\\logs\\LogFiles",
        logPeriod: "Daily",
        redirect: null,
      },
    ],
    pools: [{ name: "DefaultAppPool", state: "Started", runtime: "v4.0" }],
    certificates: [],
    dnsNames: [],
  };
}

function featureOn(state: MachineState, name: string) {
  return state.features.some((feature) => eq(feature.name, name) && feature.installed);
}

export function iisInstalled(state: MachineState) {
  return featureOn(state, "Web-Server");
}

function firstWord(statement: string) {
  const word = (tokenize(statement.trim())[0] ?? "").toLowerCase();
  return ALIASES[word] ?? word;
}

function listPath(statement: string) {
  const parts = tokenize(statement.trim().split("|")[0]).slice(1);
  const named = parts.findIndex((part) => /^-(path|literalpath)$/i.test(part));
  const target = named >= 0 ? parts[named + 1] : parts.find((part) => !part.startsWith("-"));
  return (target ?? "").replace(/\\+$/, "");
}

function isLister(statement: string) {
  if (!LISTERS.has(firstWord(statement))) return false;
  const path = listPath(statement);
  return /^cert:\\localmachine\\my$/i.test(path) || path.toLowerCase() in IIS_LISTS;
}

// Statements this module owns when run on its own. A pipeline or an assignment is left to the pipeline engine, which
// reads the same rows through iisSource.
export function isIisStatement(state: MachineState, statement: string) {
  if (!state.iis) return false;
  const trimmed = statement.trim();
  if (/^\(\s*get-webbinding[^)]*\)\.addsslcertificate\(/i.test(trimmed)) return true;
  if (/^\(\s*get-website[^)]*\)\.(id|name|state|physicalpath)$/i.test(trimmed)) return true;
  if (trimmed.startsWith("$") || trimmed.includes("|")) return false;
  const word = firstWord(trimmed);
  if (word === "invoke-webrequest") return false;
  if (word in LABELS) return true;
  return isLister(trimmed);
}

export function isIisSource(state: MachineState, statement: string) {
  if (!state.iis) return false;
  const first = statement.trim().split("|")[0].trim();
  if (isLister(first)) return /^cert:/i.test(listPath(first));
  return SOURCES.has(firstWord(first));
}

function bindingInfo(binding: IisBinding) {
  return `${binding.address}:${binding.port}:${binding.hostHeader}`;
}

function bindingText(site: IisSite) {
  return site.bindings.map((binding) => `${binding.protocol} ${bindingInfo(binding)}`).join(", ");
}

function sameBinding(a: IisBinding, b: IisBinding) {
  return a.protocol === b.protocol && a.address === b.address && a.port === b.port && eq(a.hostHeader, b.hostHeader);
}

function table(headers: string[], rows: string[][]) {
  const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => row[index].length)));
  const line = (cells: string[]) => cells.map((cell, index) => (index === cells.length - 1 ? cell : cell.padEnd(widths[index] + 1))).join("").trimEnd();
  return ["", line(headers), line(headers.map((header) => "-".repeat(header.length))), ...rows.map(line), ""];
}

function findSite(iis: IisState, name: string) {
  return iis.sites.find((site) => eq(site.name, name));
}

function findPool(iis: IisState, name: string) {
  return iis.pools.find((pool) => eq(pool.name, name));
}

function certRow(cert: IisCertificate): PsObject {
  return { Thumbprint: cert.thumbprint, Subject: cert.subject, "DnsNameList.Unicode": cert.dns.join(", "), DnsNameList: cert.dns.join(", "), NotAfter: cert.notAfter, Issuer: cert.issuer };
}

export function iisSource(state: MachineState, statement: string): IisRows | string | null {
  const iis = state.iis;
  if (!iis) return null;
  const first = statement.trim().split("|")[0].trim();
  if (isLister(first)) {
    if (!/^cert:/i.test(listPath(first))) return null;
    return { type: "System.Security.Cryptography.X509Certificates.X509Certificate2", rows: iis.certificates.map(certRow) };
  }
  const word = firstWord(first);
  if (!iisInstalled(state) && (word === "get-website" || word === "get-webbinding")) return psTermError(LABELS[word]);
  const parsed = parseCommand(first);
  if (!parsed) return null;
  if (word === "get-website") {
    const wanted = takeOne(parsed, ["name"], 0);
    const sites = iis.sites.filter((site) => !wanted || eq(site.name, wanted));
    if (wanted && sites.length === 0) return { type: "Microsoft.IIs.PowerShell.Framework.ConfigurationElement", rows: [] };
    return {
      type: "Microsoft.IIs.PowerShell.Framework.ConfigurationElement",
      rows: sites.map((site) => ({ Name: site.name, ID: site.id, State: site.state, "Physical Path": site.physicalPath, Bindings: bindingText(site) })),
    };
  }
  if (word === "get-webbinding") {
    const name = takeOne(parsed, ["name"]);
    const protocol = takeOne(parsed, ["protocol"]);
    const port = takeOne(parsed, ["port"]);
    const host = takeOne(parsed, ["hostheader"]);
    const rows: PsObject[] = [];
    for (const site of iis.sites) {
      if (name && !eq(site.name, name)) continue;
      for (const binding of site.bindings) {
        if (protocol && !eq(binding.protocol, protocol)) continue;
        if (port && String(binding.port) !== port) continue;
        if (host !== undefined && !eq(binding.hostHeader, host)) continue;
        rows.push({ protocol: binding.protocol, bindingInformation: bindingInfo(binding), sslFlags: binding.sslFlags });
      }
    }
    return { type: "Microsoft.IIs.PowerShell.Framework.ConfigurationElement", rows };
  }
  if (word === "invoke-webrequest") {
    const uri = takeOne(parsed, ["uri"], 0);
    if (!uri) return "Invoke-WebRequest : Cannot validate argument on parameter 'Uri'. The argument is null or empty.";
    const headers = headerHost(first);
    const result = request(state, uri, headers);
    if (typeof result === "string") return result;
    return { type: "Microsoft.PowerShell.Commands.HtmlWebResponseObject", rows: [{ StatusCode: result.status, StatusDescription: result.description, Content: result.content }] };
  }
  return null;
}

function headerHost(statement: string) {
  const hit = statement.match(/-Headers\s+@\{[^}]*Host\s*=\s*["']?([^"';}\s]+)/i);
  return hit ? hit[1] : null;
}

// ---------------------------------------------------------------- requests

const REASONS: Record<number, string> = { 200: "OK", 403: "Forbidden", 404: "Not Found", 503: "Service Unavailable" };

function wildcardCovers(name: string, host: string) {
  if (eq(name, host)) return true;
  if (!name.startsWith("*.")) return false;
  const rest = host.split(".").slice(1).join(".");
  return eq(name.slice(2), rest);
}

function matchSite(iis: IisState, protocol: string, port: number, host: string) {
  const candidates = iis.sites.filter((site) => site.state === "Started" && site.bindings.some((binding) => binding.protocol === protocol && binding.port === port));
  const exact = candidates.find((site) => site.bindings.some((binding) => binding.protocol === protocol && binding.port === port && eq(binding.hostHeader, host)));
  if (exact) return { site: exact, binding: exact.bindings.find((binding) => binding.protocol === protocol && binding.port === port && eq(binding.hostHeader, host))! };
  for (const site of candidates) {
    const binding = site.bindings.find((item) => item.protocol === protocol && item.port === port && item.hostHeader === "");
    if (binding) return { site, binding };
  }
  return null;
}

function pageOf(state: MachineState, site: IisSite): { status: number; content: string } {
  const path = site.physicalPath.replace(/%SystemDrive%/i, "C:");
  const folder = lookup(state.fs, normalizePath(path, "C:\\")).node;
  if (!folder) return { status: 404, content: "" };
  for (const name of ["Default.htm", "Default.asp", "index.htm", "index.html", "iisstart.htm", "default.aspx"]) {
    const file = lookup(state.fs, `${normalizePath(path, "C:\\")}\\${name}`).node;
    if (file && file.type === "file") return { status: 200, content: file.content ?? "" };
  }
  return { status: 403, content: "" };
}

type Served = { status: number; description: string; content: string };

function request(state: MachineState, uri: string, hostOverride: string | null, hops = 0): Served | string {
  const iis = state.iis!;
  const parsed = uri.match(/^(https?):\/\/([^/:]+)(?::(\d+))?(\/.*)?$/i);
  if (!parsed) return `Invoke-WebRequest : Invalid URI: The format of the URI could not be determined.`;
  const protocol = parsed[1].toLowerCase() as "http" | "https";
  const host = parsed[2];
  const port = parsed[3] ? Number(parsed[3]) : protocol === "https" ? 443 : 80;
  const own = [state.hostname, `${state.hostname}.${state.domain}`, "localhost", "127.0.0.1", state.adapters[0]?.ipv4 ?? ""].some((name) => eq(name, host));
  const known = own || iis.dnsNames.some((name) => eq(name, host));
  if (!known) return `Invoke-WebRequest : The remote name could not be resolved: '${host}'`;
  if (hops > 5) return "Invoke-WebRequest : The maximum redirection count has been exceeded. To increase the number of redirections allowed, supply a higher value to the -MaximumRedirection parameter.";
  const hostHeader = hostOverride ?? host;
  const match = matchSite(iis, protocol, port, hostHeader);
  if (!match) return `Invoke-WebRequest : Unable to connect to the remote server`;
  if (protocol === "https") {
    const cert = iis.certificates.find((item) => item.thumbprint === match.binding.thumbprint);
    if (!cert) return "Invoke-WebRequest : The underlying connection was closed: Could not establish trust relationship for the SSL/TLS secure channel.";
    if (!cert.dns.some((name) => wildcardCovers(name, host)) || cert.expired) return "Invoke-WebRequest : The underlying connection was closed: Could not establish trust relationship for the SSL/TLS secure channel.";
  }
  const pool = findPool(iis, match.site.appPool);
  if (!pool || pool.state !== "Started") return "Invoke-WebRequest : The remote server returned an error: (503) Server Unavailable.";
  if (match.site.redirect?.enabled) {
    const path = (parsed[4] ?? "/").replace(/^\//, "");
    const destination = match.site.redirect.destination.replace(/\/?$/, "/");
    return request(state, `${destination}${path}`, null, hops + 1);
  }
  const page = pageOf(state, match.site);
  if (page.status !== 200) return `Invoke-WebRequest : The remote server returned an error: (${page.status}) ${REASONS[page.status]}.`;
  return { status: 200, description: "OK", content: page.content };
}

// ---------------------------------------------------------------- statements

function listAll(state: MachineState, statement: string): IisResult {
  const iis = state.iis!;
  const path = listPath(statement).toLowerCase();
  if (!iisInstalled(state) && path.startsWith("iis:")) return { state, lines: [`Get-ChildItem : Cannot find drive. A drive with the name 'IIS' does not exist.`] };
  if (/^cert:/.test(path)) {
    return {
      state,
      lines: ["", "", "   PSParentPath: Microsoft.PowerShell.Security\\Certificate::LocalMachine\\My", "", ...table(["Thumbprint", "Subject"], iis.certificates.map((cert) => [cert.thumbprint, cert.subject])).slice(1)],
    };
  }
  if (IIS_LISTS[path] === "pools") {
    return {
      state,
      lines: table(["Name", "State", "Applications"], iis.pools.map((pool) => [pool.name, pool.state, iis.sites.filter((site) => eq(site.appPool, pool.name)).map((site) => site.name).join(" ")])),
    };
  }
  return { state, lines: table(["Name", "ID", "State", "Physical Path", "Bindings"], iis.sites.map((site) => [site.name, String(site.id), site.state, site.physicalPath, bindingText(site)])) };
}

function startFailure(label: string) {
  return `${label} : The process cannot access the file because it is being used by another process. (Exception from HRESULT: 0x80070020)`;
}

// A site cannot start while a started site holds the same binding.
function conflicts(iis: IisState, site: IisSite) {
  return iis.sites.some((other) => other !== site && other.state === "Started" && other.bindings.some((theirs) => site.bindings.some((mine) => sameBinding(mine, theirs))));
}

function duplicate(label: string, kind: string, key: string, value: string) {
  return `${label} : Filename: \r\nError: Cannot add duplicate collection entry of type '${kind}' with ${key} set to '${value}'`.split("\r\n").join("\n");
}

function newBinding(parsed: NonNullable<ReturnType<typeof parseCommand>>): IisBinding | string {
  const protocol = (takeOne(parsed, ["protocol"]) ?? "http").toLowerCase();
  if (protocol !== "http" && protocol !== "https") return `Invalid protocol '${protocol}'.`;
  const port = Number(takeOne(parsed, ["port"]) ?? (protocol === "https" ? 443 : 80));
  return { protocol, address: takeOne(parsed, ["ipaddress"]) ?? "*", port, hostHeader: takeOne(parsed, ["hostheader"]) ?? "", sslFlags: Number(takeOne(parsed, ["sslflags"]) ?? 0), thumbprint: null };
}

const SITE_PATH = /^iis:\\sites\\(.+)$/i;
const POOL_PATH = /^iis:\\apppools\\(.+)$/i;

function propertyPath(parsed: NonNullable<ReturnType<typeof parseCommand>>) {
  return takeOne(parsed, ["path", "literalpath", "pspath"], 0) ?? "";
}

function turnedOn(value: string) {
  return /^\$?true$/i.test(value);
}

export function iisStatement(state: MachineState, statement: string, nowIso: string): IisResult | null {
  if (!isIisStatement(state, statement)) return null;
  void nowIso;
  const trimmed = statement.trim();
  const add = trimmed.match(/^\(\s*get-webbinding([^)]*)\)\.addsslcertificate\(\s*([^,)]+?)\s*,\s*["']?(\w+)["']?\s*\)$/i);
  const property = trimmed.match(/^\(\s*get-website([^)]*)\)\.(id|name|state|physicalpath)$/i);
  if (property) {
    if (!iisInstalled(state)) return { state, lines: [psTermError("Get-Website")] };
    const rows = iisSource(state, `Get-Website ${property[1]}`);
    const row = typeof rows === "object" && rows ? rows.rows[0] : undefined;
    const key = property[2].toLowerCase() === "physicalpath" ? "Physical Path" : property[2].toLowerCase() === "id" ? "ID" : property[2][0].toUpperCase() + property[2].slice(1).toLowerCase();
    return { state, lines: row ? [String(row[key])] : [] };
  }
  const word = firstWord(trimmed);
  const label = add ? "Get-WebBinding" : (LABELS[word] ?? word);
  if (word === "import-module") {
    const moduleName = (tokenize(trimmed)[1] ?? "").toLowerCase();
    if (moduleName === "webadministration" && iisInstalled(state)) return { state, lines: [] };
    if (moduleName !== "webadministration") return null;
    return { state, lines: [`Import-Module : The specified module 'WebAdministration' was not loaded because no valid module file was found in any module directory.`] };
  }
  if (!iisInstalled(state) && !(isLister(trimmed) && /^cert:/i.test(listPath(trimmed)))) {
    if (word === "iisreset" || word === "iisreset.exe") return { state, lines: ["'iisreset' is not recognized as an internal or external command, operable program or batch file."] };
    if (word === "set-itemproperty" || word === "get-itemproperty") return null;
    return { state, lines: [psTermError(label)] };
  }
  if (isLister(trimmed)) return listAll(state, trimmed);
  const next = structuredClone(state);
  const iis = next.iis!;
  const parsed = parseCommand(add ? `Get-WebBinding ${add[1]}` : trimmed);
  if (!parsed) return null;

  if (add) return attachCertificate(next, parsed, add[2], add[3]);
  switch (word) {
    case "iisreset":
    case "iisreset.exe":
      return { state, lines: ["", "Attempting stop...", "Internet services successfully stopped", "Attempting start...", "Internet services successfully restarted"] };
    case "get-website": {
      const rows = iisSource(state, trimmed);
      if (typeof rows === "string" || !rows) return { state, lines: [rows ?? ""] };
      if (rows.rows.length === 0) return { state, lines: [] };
      return { state, lines: table(["Name", "ID", "State", "Physical Path", "Bindings"], rows.rows.map((row) => [String(row.Name), String(row.ID), String(row.State), String(row["Physical Path"]), String(row.Bindings)])) };
    }
    case "get-webbinding": {
      const rows = iisSource(state, trimmed);
      if (typeof rows === "string" || !rows) return { state, lines: [rows ?? ""] };
      if (rows.rows.length === 0) return { state, lines: [] };
      return { state, lines: table(["protocol", "bindingInformation", "sslFlags"], rows.rows.map((row) => [String(row.protocol), String(row.bindingInformation), String(row.sslFlags)])) };
    }
    case "new-website": {
      const name = takeOne(parsed, ["name"], 0);
      const path = takeOne(parsed, ["physicalpath"]);
      if (!name) return { state, lines: ["New-Website : Cannot validate argument on parameter 'Name'. The argument is null or empty."] };
      if (!path) return { state, lines: ["New-Website : Cannot process command because of one or more missing mandatory parameters: PhysicalPath."] };
      if (findSite(iis, name)) return { state, lines: [duplicate("New-Website", "site", "unique key attribute 'name'", name)] };
      const binding = newBinding(parsed);
      if (typeof binding === "string") return { state, lines: [`New-Website : ${binding}`] };
      if (parsed.switches.has("ssl")) binding.protocol = "https";
      const site: IisSite = {
        id: Math.max(0, ...iis.sites.map((item) => item.id)) + 1,
        name,
        physicalPath: path,
        state: "Started",
        appPool: takeOne(parsed, ["applicationpool"]) ?? "DefaultAppPool",
        bindings: [binding],
        logDirectory: "%SystemDrive%\\inetpub\\logs\\LogFiles",
        logPeriod: "Daily",
        redirect: null,
      };
      iis.sites.push(site);
      if (conflicts(iis, site)) {
        site.state = "Stopped";
        return { state: next, lines: [startFailure("New-Website")] };
      }
      return { state: next, lines: table(["Name", "ID", "State", "Physical Path", "Bindings"], [[site.name, String(site.id), site.state, site.physicalPath, bindingText(site)]]) };
    }
    case "remove-website": {
      const name = takeOne(parsed, ["name"], 0);
      if (!name || !findSite(iis, name)) return { state, lines: [`Remove-Website : Cannot find path 'IIS:\\Sites\\${name ?? ""}' because it does not exist.`] };
      iis.sites = iis.sites.filter((site) => !eq(site.name, name));
      return { state: next, lines: [] };
    }
    case "start-website":
    case "stop-website": {
      const name = takeOne(parsed, ["name"], 0);
      const site = name ? findSite(iis, name) : undefined;
      if (!site) return { state, lines: [`${label} : Cannot find path 'IIS:\\Sites\\${name ?? ""}' because it does not exist.`] };
      if (word === "start-website") {
        if (conflicts(iis, site)) return { state, lines: [startFailure(label)] };
        site.state = "Started";
      } else site.state = "Stopped";
      return { state: next, lines: [] };
    }
    case "new-webbinding":
    case "remove-webbinding": {
      const name = takeOne(parsed, ["name"], 0);
      const site = name ? findSite(iis, name) : undefined;
      if (!site) return { state, lines: [`${label} : Cannot find the site '${name ?? ""}'.`] };
      const binding = newBinding(parsed);
      if (typeof binding === "string") return { state, lines: [`${label} : ${binding}`] };
      if (word === "new-webbinding") {
        if (site.bindings.some((item) => sameBinding(item, binding))) return { state, lines: [duplicate(label, "binding", "combined key attributes 'protocol, bindingInformation' respectively", `${binding.protocol}, ${bindingInfo(binding)}`)] };
        site.bindings.push(binding);
        return { state: next, lines: [] };
      }
      const before = site.bindings.length;
      site.bindings = site.bindings.filter((item) => !sameBinding(item, binding));
      if (site.bindings.length === before) return { state, lines: [`Remove-WebBinding : Cannot find the binding ${binding.protocol} ${bindingInfo(binding)} on the site '${site.name}'.`] };
      return { state: next, lines: [] };
    }
    case "new-webapppool": {
      const name = takeOne(parsed, ["name"], 0);
      if (!name) return { state, lines: ["New-WebAppPool : Cannot validate argument on parameter 'Name'. The argument is null or empty."] };
      if (findPool(iis, name)) return { state, lines: [duplicate("New-WebAppPool", "add", "unique key attribute 'name'", name)] };
      iis.pools.push({ name, state: "Started", runtime: "v4.0" });
      next.fs.principals.push({ name: `IIS AppPool\\${name}`, kind: "wellknown", members: [] });
      return { state: next, lines: table(["Name", "State", "Applications"], [[name, "Started", ""]]) };
    }
    case "remove-webapppool": {
      const name = takeOne(parsed, ["name"], 0);
      if (!name || !findPool(iis, name)) return { state, lines: [`Remove-WebAppPool : Cannot find path 'IIS:\\AppPools\\${name ?? ""}' because it does not exist.`] };
      iis.pools = iis.pools.filter((pool) => !eq(pool.name, name));
      return { state: next, lines: [] };
    }
    case "start-webapppool":
    case "stop-webapppool":
    case "restart-webapppool":
    case "get-webapppoolstate": {
      const name = takeOne(parsed, ["name"], 0);
      const pool = name ? findPool(iis, name) : undefined;
      if (!pool) return { state, lines: [`${label} : Cannot find path 'IIS:\\AppPools\\${name ?? ""}' because it does not exist.`] };
      if (word === "get-webapppoolstate") return { state, lines: ["", "Value", "-----", pool.state, ""] };
      if (word === "start-webapppool") {
        if (pool.state === "Started") return { state, lines: [`Start-WebAppPool : The object identifier does not represent a valid object. (Exception from HRESULT: 0x800710D8)`] };
        pool.state = "Started";
      } else if (word === "stop-webapppool") {
        if (pool.state === "Stopped") return { state, lines: [`Stop-WebAppPool : The object identifier does not represent a valid object. (Exception from HRESULT: 0x800710D8)`] };
        pool.state = "Stopped";
      } else pool.state = "Started";
      return { state: next, lines: [] };
    }
    case "set-itemproperty":
    case "get-itemproperty":
      return itemProperty(state, next, parsed, word === "set-itemproperty");
    case "set-webconfigurationproperty":
    case "get-webconfigurationproperty":
      return httpRedirect(state, next, parsed, word === "set-webconfigurationproperty");
    default:
      return null;
  }
}

function attachCertificate(next: MachineState, parsed: NonNullable<ReturnType<typeof parseCommand>>, thumbprintArg: string, storeArg: string): IisResult {
  const iis = next.iis!;
  const name = takeOne(parsed, ["name"]);
  const site = name ? findSite(iis, name) : undefined;
  if (!site) return { state: next, lines: [`You cannot call a method on a null-valued expression.`] };
  const binding = site.bindings.find((item) => item.protocol === (takeOne(parsed, ["protocol"]) ?? "https").toLowerCase());
  if (!binding) return { state: next, lines: ["You cannot call a method on a null-valued expression."] };
  let thumbprint = thumbprintArg.replace(/^["']|["']$/g, "");
  const variable = thumbprint.match(/^\$(\w+)\.Thumbprint$/i);
  if (variable) {
    const key = Object.keys(next.psVars ?? {}).find((item) => eq(item, variable[1]));
    const items = key ? next.psVars![key].items : [];
    const last = items.length > 0 ? items[items.length - 1] : null;
    const value = last && typeof last === "object" ? (last as PsObject).Thumbprint : null;
    thumbprint = typeof value === "string" ? value : "";
  }
  if (!eq(storeArg, "My")) return { state: next, lines: [`Exception calling "AddSslCertificate" with "2" argument(s): "Failed to add the SSL certificate: the store '${storeArg}' does not exist."`] };
  const cert = iis.certificates.find((item) => eq(item.thumbprint, thumbprint));
  if (!cert) return { state: next, lines: [`Exception calling "AddSslCertificate" with "2" argument(s): "Failed to add the SSL certificate: the certificate '${thumbprint}' was not found in the computer's Personal store."`] };
  binding.thumbprint = cert.thumbprint;
  return { state: next, lines: [] };
}

function itemProperty(state: MachineState, next: MachineState, parsed: NonNullable<ReturnType<typeof parseCommand>>, writing: boolean): IisResult | null {
  const iis = next.iis!;
  const path = propertyPath(parsed).replace(/\\+$/, "");
  const site = path.match(SITE_PATH);
  const pool = path.match(POOL_PATH);
  if (!site && !pool) return null;
  const label = writing ? "Set-ItemProperty" : "Get-ItemProperty";
  const property = takeOne(parsed, ["name"], 1);
  const value = takeOne(parsed, ["value"], 2);
  if (!property) return { state, lines: [`${label} : Cannot process command because of one or more missing mandatory parameters: Name.`] };
  if (site) {
    const target = findSite(iis, site[1]);
    if (!target) return { state, lines: [`${label} : Cannot find path '${path}' because it does not exist.`] };
    const key = property.toLowerCase();
    const fields: Record<string, "appPool" | "logDirectory" | "logPeriod" | "physicalPath"> = { applicationpool: "appPool", "logfile.directory": "logDirectory", "logfile.period": "logPeriod", physicalpath: "physicalPath" };
    const field = fields[key];
    if (!field) return { state, lines: [`${label} : Cannot find the property '${property}' on '${path}'.`] };
    if (!writing) return { state, lines: [target[field]] };
    if (value === undefined) return { state, lines: [`${label} : Missing an argument for parameter 'Value'.`] };
    if (field === "logPeriod" && !["Hourly", "Daily", "Weekly", "Monthly", "MaxSize"].some((item) => eq(item, value))) return { state, lines: [`Set-ItemProperty : Value does not fall within the expected range.`] };
    target[field] = field === "logPeriod" ? (["Hourly", "Daily", "Weekly", "Monthly", "MaxSize"].find((item) => eq(item, value)) ?? value) : value;
    return { state: next, lines: [] };
  }
  const target = findPool(iis, pool![1]);
  if (!target) return { state, lines: [`${label} : Cannot find path '${path}' because it does not exist.`] };
  if (!eq(property, "managedRuntimeVersion")) return { state, lines: [`${label} : Cannot find the property '${property}' on '${path}'.`] };
  if (!writing) return { state, lines: [target.runtime] };
  if (value === undefined) return { state, lines: [`${label} : Missing an argument for parameter 'Value'.`] };
  if (!["", "v4.0", "v2.0"].includes(value)) return { state, lines: ["Set-ItemProperty : The runtime version is not valid. Use v4.0, v2.0 or an empty string."] };
  target.runtime = value as IisPool["runtime"];
  return { state: next, lines: [] };
}

// The HTTP Redirect role service adds the system.webServer/httpRedirect section; it applies to a whole site.
function httpRedirect(state: MachineState, next: MachineState, parsed: NonNullable<ReturnType<typeof parseCommand>>, writing: boolean): IisResult {
  const iis = next.iis!;
  const label = writing ? "Set-WebConfigurationProperty" : "Get-WebConfigurationProperty";
  const filter = takeOne(parsed, ["filter"]) ?? "";
  if (!eq(filter.replace(/^\/+/, ""), "system.webServer/httpRedirect")) return { state, lines: [`${label} : Only the system.webServer/httpRedirect section is supported in this simulation.`] };
  if (!featureOn(state, "Web-Http-Redirect")) return { state, lines: [`${label} : Filename: \nError: Cannot read configuration section 'httpRedirect' because it is missing a section declaration`] };
  const pspath = takeOne(parsed, ["pspath"]) ?? "";
  const site = pspath.match(SITE_PATH);
  const target = site ? findSite(iis, site[1].replace(/\\+$/, "")) : undefined;
  if (!target) return { state, lines: [`${label} : Cannot find path '${pspath}' because it does not exist.`] };
  const property = (takeOne(parsed, ["name"]) ?? "").toLowerCase();
  if (!writing) {
    if (property === "enabled") return { state, lines: [target.redirect?.enabled ? "True" : "False"] };
    if (property === "destination") return { state, lines: [target.redirect?.destination ?? ""] };
    return { state, lines: [`${label} : The property '${property}' is not supported in this simulation.`] };
  }
  const value = takeOne(parsed, ["value"]);
  if (value === undefined) return { state, lines: [`${label} : Missing an argument for parameter 'Value'.`] };
  const redirect = target.redirect ?? { enabled: false, destination: "" };
  if (property === "enabled") redirect.enabled = turnedOn(value);
  else if (property === "destination") redirect.destination = value;
  else return { state, lines: [`${label} : The property '${property}' is not supported in this simulation.`] };
  target.redirect = redirect;
  return { state: next, lines: [] };
}

// ---------------------------------------------------------------- checks used by the project

export function serveRequest(state: MachineState, uri: string) {
  return state.iis ? request(state, uri, null) : "no IIS";
}
