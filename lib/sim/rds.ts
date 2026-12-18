import { missingParam } from "./format";
import { parseCommand, tokenize } from "./parse";
import type { MachineState, RdsState } from "./types";

// Remote Desktop Services for one deployment: the RemoteDesktop PowerShell module (New-RDSessionDeployment, Add-RDServer,
// session collections, RD Gateway, certificates, licensing) and the one Test-NetConnection check that reaches the gateway.
// There is no RDS Manager console, no real remote connection and no restart after deployment: the simulation checks the
// deployment, not the client. Only machines with state.rds use it.

export type RdsResult = { state: MachineState; lines: string[] };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const RDS_ROLES = ["RDS-CONNECTION-BROKER", "RDS-WEB-ACCESS", "RDS-RD-SERVER", "RDS-GATEWAY", "RDS-LICENSING"] as const;
const CERT_ROLES = ["RDGateway", "RDWebAccess", "RDPublishing", "RDRedirector"];
const LABELS: Record<string, string> = {
  "new-rdsessiondeployment": "New-RDSessionDeployment",
  "add-rdserver": "Add-RDServer",
  "get-rdserver": "Get-RDServer",
  "new-rdsessioncollection": "New-RDSessionCollection",
  "get-rdsessioncollection": "Get-RDSessionCollection",
  "set-rdsessioncollectionconfiguration": "Set-RDSessionCollectionConfiguration",
  "get-rdsessioncollectionconfiguration": "Get-RDSessionCollectionConfiguration",
  "set-rdcertificate": "Set-RDCertificate",
  "get-rdcertificate": "Get-RDCertificate",
  "set-rddeploymentgatewayconfiguration": "Set-RDDeploymentGatewayConfiguration",
  "get-rddeploymentgatewayconfiguration": "Get-RDDeploymentGatewayConfiguration",
  "set-rdlicenseconfiguration": "Set-RDLicenseConfiguration",
  "get-rdlicenseconfiguration": "Get-RDLicenseConfiguration",
};

export function defaultRds(): RdsState {
  return {
    deployment: null,
    knownServers: ["HQ-RDS01", "HQ-GW01"],
    certificates: [
      { thumbprint: "6B1F0C2A9D44E8A7C3150F9B72D86E4A1C0F5D33", subject: "rds.harborline.com", issuer: "DigiCert TLS RSA SHA256 2020 CA1", external: true },
      { thumbprint: "A83E55D1074B9C62F0E1D7A4B35C8E9926D01F7B", subject: "HQ-RDS01.harborline.local", issuer: "HQ-RDS01.harborline.local", external: false },
    ],
    bound: [],
    gateway: null,
    collections: [],
    licensing: null,
    gatewayTested: false,
  };
}

export function isRdsStatement(state: MachineState, statement: string) {
  if (!state.rds) return false;
  const word = (tokenize(statement.trim())[0] ?? "").toLowerCase();
  return word in LABELS || word === "test-netconnection";
}

function one(parsed: NonNullable<ReturnType<typeof parseCommand>>, names: string[], position?: number) {
  for (const name of names) {
    const value = parsed.named[name];
    if (value?.length) return value[0];
  }
  return position === undefined ? undefined : parsed.positional[position];
}

const short = (name: string) => name.replace(/\..*$/, "").toUpperCase();

function fqdn(state: MachineState, name: string) {
  return `${short(name)}.${state.domain.toLowerCase()}`;
}

function list(values: string[]) {
  return `{${values.join(", ")}}`;
}

function block(rows: Array<[string, string]>) {
  const width = Math.max(...rows.map(([name]) => name.length));
  return ["", ...rows.map(([name, value]) => `${name.padEnd(width)} : ${value}`), ""];
}

export function rdsStatement(state: MachineState, statement: string): RdsResult | null {
  if (!isRdsStatement(state, statement)) return null;
  const parsed = parseCommand(statement.trim());
  if (!parsed) return null;
  const rds = state.rds!;
  const command = parsed.command;

  if (command === "test-netconnection") return testConnection(state, parsed);

  const label = LABELS[command];
  const fail = (text: string): RdsResult => ({ state, lines: [`${label} : ${text}`] });
  const missing = (name: string): RdsResult => ({ state, lines: [missingParam(label, name)] });
  const read = command.startsWith("get-");
  const deployment = rds.deployment;
  if (command !== "new-rdsessiondeployment" && !deployment) {
    return fail("There is no Remote Desktop deployment on this server. Create one with New-RDSessionDeployment first.");
  }

  // Server names must be fully qualified and must be computers the deployment can reach.
  const server = (value: string): string | RdsResult => {
    if (!value.includes(".")) return fail(`The server name "${value}" is not a fully qualified domain name. Use the FQDN, such as ${fqdn(state, value)}.`);
    if (!value.toLowerCase().endsWith(`.${state.domain}`.toLowerCase())) return fail(`The server "${value}" is not in the ${state.domain} domain.`);
    if (!rds.knownServers.some((name) => eq(name, short(value)))) return fail(`The server "${value}" could not be reached. Check the name and that the computer is joined to the domain and online.`);
    return short(value);
  };

  if (command === "new-rdsessiondeployment") {
    const broker = one(parsed, ["connectionbroker"]);
    const web = one(parsed, ["webaccessserver"]);
    const host = parsed.named["sessionhost"]?.[0];
    if (!broker) return missing("ConnectionBroker");
    if (!web) return missing("WebAccessServer");
    if (!host) return missing("SessionHost");
    if (rds.deployment) return fail("A Remote Desktop deployment already exists on this server.");
    const names: string[] = [];
    for (const value of [broker, web, ...(parsed.named["sessionhost"] ?? [])]) {
      const checked = server(value);
      if (typeof checked !== "string") return checked;
      names.push(checked);
    }
    const next = structuredClone(state);
    const servers: NonNullable<RdsState["deployment"]>["servers"] = [];
    const add = (name: string, role: string) => {
      const found = servers.find((item) => eq(item.name, name));
      if (found) found.roles.push(role);
      else servers.push({ name, roles: [role] });
    };
    add(names[0], "RDS-CONNECTION-BROKER");
    add(names[1], "RDS-WEB-ACCESS");
    for (const name of names.slice(2)) add(name, "RDS-RD-SERVER");
    next.rds!.deployment = { broker: names[0], servers };
    return { state: next, lines: [] };
  }

  const dep = rds.deployment!;
  const rolesOf = (name: string) => dep.servers.find((item) => eq(item.name, name))?.roles ?? [];

  if (command === "get-rdserver") {
    const lines = [""];
    for (const item of dep.servers) lines.push(`Server : ${fqdn(state, item.name)}`, `Roles  : ${list(item.roles)}`, "");
    return { state, lines };
  }

  if (command === "add-rdserver") {
    const value = one(parsed, ["server"]);
    const role = one(parsed, ["role"]);
    if (!value) return missing("Server");
    if (!role) return missing("Role");
    const checked = server(value);
    if (typeof checked !== "string") return checked;
    const roleName = RDS_ROLES.find((item) => eq(item, role));
    if (!roleName) return fail(`Cannot validate argument on parameter 'Role'. The argument "${role}" does not belong to the set "${RDS_ROLES.join(",")}" specified by the ValidateSet attribute.`);
    if (rolesOf(checked).includes(roleName)) return fail(`The server ${fqdn(state, checked)} already has the role ${roleName} in this deployment.`);
    if (roleName === "RDS-CONNECTION-BROKER" || roleName === "RDS-WEB-ACCESS") return fail(`The ${roleName} role can be added to a deployment only once, and this deployment already has it.`);
    const external = one(parsed, ["gatewayexternalfqdn"]);
    if (roleName === "RDS-GATEWAY" && !external) return fail("The GatewayExternalFqdn parameter is required when the role is RDS-GATEWAY: it is the name users type from the internet.");
    if (roleName !== "RDS-GATEWAY" && external) return fail("GatewayExternalFqdn is for the RDS-GATEWAY role only.");
    const next = structuredClone(state);
    const found = next.rds!.deployment!.servers.find((item) => eq(item.name, checked));
    if (found) found.roles.push(roleName);
    else next.rds!.deployment!.servers.push({ name: checked, roles: [roleName] });
    if (roleName === "RDS-GATEWAY") next.rds!.gateway = { server: checked, externalFqdn: external!.toLowerCase(), mode: "Automatic", logonMethod: "Password", useCachedCredentials: true, bypassLocal: true };
    return { state: next, lines: [] };
  }

  if (command === "new-rdsessioncollection") {
    const name = one(parsed, ["collectionname"], 0);
    const host = one(parsed, ["sessionhost"]);
    if (!name) return missing("CollectionName");
    if (!host) return missing("SessionHost");
    const broker = one(parsed, ["connectionbroker"]);
    if (!broker) return missing("ConnectionBroker");
    const checkedHost = server(host);
    if (typeof checkedHost !== "string") return checkedHost;
    if (!rolesOf(checkedHost).includes("RDS-RD-SERVER")) return fail(`The server ${fqdn(state, checkedHost)} is not a Remote Desktop Session Host in this deployment. Add the RDS-RD-SERVER role first.`);
    if (rds.collections.some((item) => eq(item.name, name))) return fail(`A collection named "${name}" already exists.`);
    const next = structuredClone(state);
    next.rds!.collections.push({ name, sessionHosts: [checkedHost], userGroups: [`${netbios(state)}\\Domain Users`] });
    return { state: next, lines: [] };
  }

  if (command === "get-rdsessioncollection") {
    const wanted = one(parsed, ["collectionname"], 0);
    const shown = rds.collections.filter((item) => !wanted || eq(item.name, wanted));
    if (wanted && shown.length === 0) return fail(`The collection "${wanted}" does not exist.`);
    const lines: string[] = [];
    for (const item of shown) lines.push(...block([["CollectionName", item.name], ["Size", String(item.sessionHosts.length)], ["ResourceType", "RemoteApp programs"]]));
    return { state, lines };
  }

  if (command === "set-rdsessioncollectionconfiguration" || command === "get-rdsessioncollectionconfiguration") {
    const name = one(parsed, ["collectionname"], 0);
    if (!name) return missing("CollectionName");
    const collection = rds.collections.find((item) => eq(item.name, name));
    if (!collection) return fail(`The collection "${name}" does not exist.`);
    if (read) {
      if (parsed.switches.has("usergroup")) return { state, lines: block([["CollectionName", collection.name], ["UserGroup", list(collection.userGroups)]]) };
      return { state, lines: block([["CollectionName", collection.name], ["CollectionDescription", ""], ["UserGroup", list(collection.userGroups)]]) };
    }
    const groups = parsed.named["usergroup"];
    if (!groups) return fail("Nothing to change. This simulation supports -UserGroup.");
    const prefix = `${netbios(state)}\\`;
    const known = state.directory?.objects?.groups ?? [];
    const resolved: string[] = [];
    for (const group of groups) {
      if (!group.includes("\\")) return fail(`The user group "${group}" must be written as DOMAIN\\GroupName, for example ${prefix}${group}.`);
      const [domain, groupName] = group.split("\\");
      if (!eq(domain, netbios(state))) return fail(`The domain "${domain}" was not found.`);
      const match = known.find((item) => eq(item.name, groupName)) ?? (eq(groupName, "Domain Users") ? { name: "Domain Users" } : undefined);
      if (!match) return fail(`The group "${group}" was not found in Active Directory.`);
      resolved.push(`${prefix}${match.name}`);
    }
    const next = structuredClone(state);
    next.rds!.collections.find((item) => eq(item.name, name))!.userGroups = resolved;
    return { state: next, lines: [] };
  }

  if (command === "get-rdcertificate" || command === "set-rdcertificate") {
    if (command === "get-rdcertificate") {
      const lines = [""];
      for (const role of CERT_ROLES) {
        const bound = rds.bound.find((item) => eq(item.role, role));
        const cert = bound && rds.certificates.find((item) => item.thumbprint === bound.thumbprint);
        lines.push(`Role      : ${role}`, `Level     : ${bound ? "Trusted" : "Not configured"}`, `Subject   : ${cert?.subject ?? ""}`, `Thumbprint: ${cert?.thumbprint ?? ""}`, "");
      }
      return { state, lines };
    }
    const role = one(parsed, ["role"]);
    if (!role) return missing("Role");
    const roleName = CERT_ROLES.find((item) => eq(item, role));
    if (!roleName) return fail(`Cannot validate argument on parameter 'Role'. The argument "${role}" does not belong to the set "${CERT_ROLES.join(",")}" specified by the ValidateSet attribute.`);
    if (roleName === "RDGateway" && !rds.gateway) return fail("This deployment has no RD Gateway server. Add one with Add-RDServer -Role RDS-GATEWAY first.");
    const thumbprint = one(parsed, ["thumbprint"]);
    const path = one(parsed, ["importpath"]);
    let cert;
    if (thumbprint) {
      cert = rds.certificates.find((item) => eq(item.thumbprint, thumbprint));
      if (!cert) return fail(`No certificate with the thumbprint "${thumbprint}" was found in the certificate store of this server.`);
    } else if (path) {
      if (!one(parsed, ["password"])) return missing("Password");
      cert = /rds\.harborline\.com\.pfx$/i.test(path) ? rds.certificates[0] : undefined;
      if (!cert) return fail(`Cannot find the certificate file '${path}'. The external certificate is in C:\\Certs\\rds.harborline.com.pfx.`);
    } else return fail("Specify the certificate with -Thumbprint, or with -ImportPath and -Password.");
    const next = structuredClone(state);
    next.rds!.bound = [...next.rds!.bound.filter((item) => !eq(item.role, roleName)), { role: roleName, thumbprint: cert.thumbprint }];
    return { state: next, lines: [] };
  }

  if (command === "get-rddeploymentgatewayconfiguration") {
    const gateway = rds.gateway;
    if (!gateway) return { state, lines: block([["GatewayMode", "DoNotUse"]]) };
    return { state, lines: block([["GatewayMode", gateway.mode], ["GatewayExternalFqdn", gateway.externalFqdn], ["LogonMethod", gateway.logonMethod], ["UseCachedCredentials", String(gateway.useCachedCredentials)], ["BypassLocal", String(gateway.bypassLocal)]]) };
  }

  if (command === "set-rddeploymentgatewayconfiguration") {
    const mode = one(parsed, ["gatewaymode"]);
    if (!mode) return missing("GatewayMode");
    const kind = ["Custom", "Automatic", "DoNotUse"].find((item) => eq(item, mode));
    if (!kind) return fail(`Cannot validate argument on parameter 'GatewayMode'. The argument "${mode}" does not belong to the set "Custom,Automatic,DoNotUse" specified by the ValidateSet attribute.`);
    const gateway = rds.gateway;
    if (!gateway && kind !== "DoNotUse") return fail("This deployment has no RD Gateway server. Add one with Add-RDServer -Role RDS-GATEWAY first.");
    const external = one(parsed, ["gatewayexternalfqdn"]);
    if (kind === "Custom" && !external) return fail("GatewayExternalFqdn is required when GatewayMode is Custom.");
    const next = structuredClone(state);
    if (gateway) {
      const target = next.rds!.gateway!;
      target.mode = kind as "Custom" | "Automatic" | "DoNotUse";
      if (external) target.externalFqdn = external.toLowerCase();
      const logon = one(parsed, ["logonmethod"]);
      if (logon) target.logonMethod = /^smartcard$/i.test(logon) ? "Smartcard" : /^allowuserchoice$/i.test(logon) ? "AllowUserToSelectDuringConnection" : "Password";
      const cached = one(parsed, ["usecachedcredentials"]);
      if (cached) target.useCachedCredentials = /^(\$true|true|1)$/i.test(cached);
      const bypass = one(parsed, ["bypasslocal"]);
      if (bypass) target.bypassLocal = /^(\$true|true|1)$/i.test(bypass);
    }
    return { state: next, lines: [] };
  }

  if (command === "get-rdlicenseconfiguration") {
    const lic = rds.licensing;
    return { state, lines: block([["LicenseServer", lic ? list([fqdn(state, lic.server)]) : "{}"], ["Mode", lic?.mode ?? "NotConfigured"]]) };
  }

  // Set-RDLicenseConfiguration
  const licenseServer = one(parsed, ["licenseserver"]);
  const mode = one(parsed, ["mode"]);
  if (!licenseServer) return missing("LicenseServer");
  if (!mode) return missing("Mode");
  const kind = ["PerUser", "PerDevice", "NotConfigured"].find((item) => eq(item, mode));
  if (!kind) return fail(`Cannot validate argument on parameter 'Mode'. The argument "${mode}" does not belong to the set "PerUser,PerDevice,NotConfigured" specified by the ValidateSet attribute.`);
  const checked = server(licenseServer.includes(".") ? licenseServer : fqdn(state, licenseServer));
  if (typeof checked !== "string") return checked;
  if (!rolesOf(checked).includes("RDS-LICENSING")) return fail(`The server ${fqdn(state, checked)} is not a Remote Desktop license server in this deployment. Add the RDS-LICENSING role first.`);
  const next = structuredClone(state);
  next.rds!.licensing = { server: checked, mode: kind as "PerUser" | "PerDevice" | "NotConfigured" };
  return { state: next, lines: [] };
}

function netbios(state: MachineState) {
  return (state.directory?.forest?.netbios ?? state.domain.split(".")[0]).toUpperCase();
}

// Test-NetConnection to the gateway's external name on 443. Other targets fall through to the rest of the shell.
function testConnection(state: MachineState, parsed: NonNullable<ReturnType<typeof parseCommand>>): RdsResult | null {
  const rds = state.rds!;
  const target = one(parsed, ["computername", "cn"], 0);
  if (!target || !rds.gateway || !eq(target, rds.gateway.externalFqdn)) return null;
  const port = Number(one(parsed, ["port", "commontcpport"], 1) ?? 0);
  if (port !== 443) return null;
  const bound = rds.bound.find((item) => eq(item.role, "RDGateway"));
  const cert = bound && rds.certificates.find((item) => item.thumbprint === bound.thumbprint);
  const ready = rds.gateway.mode === "Custom" && Boolean(cert?.external) && eq(cert?.subject ?? "", rds.gateway.externalFqdn);
  const lines = ["", `ComputerName     : ${rds.gateway.externalFqdn}`, "RemoteAddress    : 203.0.113.40", "RemotePort       : 443", "InterfaceAlias   : Ethernet", `TcpTestSucceeded : ${ready ? "True" : "False"}`, ""];
  if (!ready) {
    const why = !cert ? "the RD Gateway has no certificate" : !cert.external ? "the RD Gateway certificate is not from a public certificate authority" : "the gateway settings do not use this name";
    lines.unshift(`WARNING: TCP connect to (203.0.113.40 : 443) failed: ${why}.`);
    return { state, lines };
  }
  const next = structuredClone(state);
  next.rds!.gatewayTested = true;
  return { state: next, lines };
}
