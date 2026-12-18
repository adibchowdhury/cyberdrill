import { missingParam, psTermError } from "./format";
import { parseCommand, tokenize } from "./parse";
import type { MachineState, PkiCertificate, PkiState } from "./types";

// Active Directory Certificate Services on one server: installing the certification authority, publishing templates,
// requesting a certificate with Get-Certificate, reading the certificate stores and publishing the CRL with certutil.
// Only machines with state.pki use it. There is no Certification Authority or Certificate Templates console, no
// certreq, and no client that auto-enrolls: the simulation checks the Group Policy setting, not what clients do with it.

export type PkiResult = { state: MachineState; lines: string[]; confirm?: { prompt: string; action: { type: "replace"; state: MachineState } } };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const CA_TYPES = ["EnterpriseRootCa", "EnterpriseSubordinateCa", "StandaloneRootCa", "StandaloneSubordinateCa"] as const;
// Templates a new Enterprise CA issues by default.
export const DEFAULT_PUBLISHED = ["DirectoryEmailReplication", "DomainControllerAuthentication", "KerberosAuthentication", "EFSRecovery", "EFS", "DomainController", "WebServer", "Machine", "User", "SubCA", "Administrator"];
// Templates whose subject the requester supplies; Get-Certificate needs a name for these.
const SUPPLIED_SUBJECT = new Set(["webserver", "harborlineweb"]);
const LABELS: Record<string, string> = {
  "install-adcscertificationauthority": "Install-AdcsCertificationAuthority",
  "add-catemplate": "Add-CATemplate",
  "remove-catemplate": "Remove-CATemplate",
  "get-catemplate": "Get-CATemplate",
  "get-certificate": "Get-Certificate",
};
const LISTERS = new Set(["get-childitem", "gci", "dir", "ls"]);

export function defaultPki(): PkiState {
  return {
    ca: null,
    templates: [
      ...DEFAULT_PUBLISHED.map((name) => ({ name, displayName: name })),
      { name: "HarborlineWeb", displayName: "Harborline Web" },
    ],
    published: [],
    issued: [],
    crlPublished: false,
  };
}

function firstWord(statement: string) {
  return (tokenize(statement.trim())[0] ?? "").toLowerCase();
}

export function isPkiNative(statement: string) {
  return /^certutil(\.exe)?(\s|$)/i.test(statement.trim()) || /^certreq(\.exe)?(\s|$)/i.test(statement.trim());
}

export function isPkiStatement(state: MachineState, statement: string) {
  if (!state.pki) return false;
  const word = firstWord(statement);
  if (word in LABELS || isPkiNative(statement)) return true;
  if (LISTERS.has(word)) return /^cert:/i.test((tokenize(statement.trim().split("|")[0])[1] ?? "").replace(/^-path$/i, ""));
  return false;
}

function hex(seed: string, length: number) {
  let value = 2166136261;
  let out = "";
  for (let round = 0; out.length < length; round += 1) {
    for (const char of `${seed}:${round}`) value = Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0;
    out += value.toString(16).padStart(8, "0");
  }
  return out.slice(0, length).toUpperCase();
}

function fqdn(state: MachineState) {
  return `${state.hostname}.${state.domain}`.toLowerCase();
}

function dcName(state: MachineState) {
  return state.domain.split(".").map((part) => `DC=${part}`).join(", ");
}

function stamp(nowIso: string, addYears: number) {
  const date = new Date(nowIso);
  const hour = date.getUTCHours();
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear() + addYears} ${hour % 12 || 12}:${String(date.getUTCMinutes()).padStart(2, "0")}:${String(date.getUTCSeconds()).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function table(headers: string[], rows: string[][]) {
  const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => row[index].length)));
  const line = (cells: string[]) => cells.map((cell, index) => (index === cells.length - 1 ? cell : cell.padEnd(widths[index] + 1))).join("").trimEnd();
  return ["", line(headers), line(headers.map((header) => "-".repeat(header.length))), ...rows.map(line), ""];
}

function confirmed(next: MachineState, state: MachineState, label: string, target: string): PkiResult {
  return {
    state,
    lines: ["", "Confirm", "Are you sure you want to perform this action?", `Performing the operation "${label}" on target "${target}".`, '[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"):'],
    confirm: { prompt: "confirm", action: { type: "replace", state: next } },
  };
}

function one(parsed: NonNullable<ReturnType<typeof parseCommand>>, names: string[], position?: number) {
  for (const name of names) {
    const value = parsed.named[name];
    if (value?.length) return value[0];
  }
  return position === undefined ? undefined : parsed.positional[position];
}

export function pkiStatement(state: MachineState, statement: string, nowIso: string): PkiResult | null {
  if (!isPkiStatement(state, statement)) return null;
  if (/^certreq(\.exe)?(\s|$)/i.test(statement.trim())) {
    return { state, lines: ["certreq is not part of this simulation. Request the certificate with Get-Certificate instead."] };
  }
  if (isPkiNative(statement)) return certutil(state, tokenize(statement.trim()).slice(1));
  const word = firstWord(statement);
  if (LISTERS.has(word)) return listStore(state, statement);
  const parsed = parseCommand(statement.trim());
  if (!parsed) return null;
  return cmdlet(state, parsed, nowIso, /-confirm:\s*\$false/i.test(statement));
}

function featureInstalled(state: MachineState) {
  return state.features.some((feature) => feature.name === "ADCS-Cert-Authority" && feature.installed);
}

function cmdlet(state: MachineState, parsed: NonNullable<ReturnType<typeof parseCommand>>, nowIso: string, noConfirm: boolean): PkiResult {
  const pki = state.pki!;
  const command = parsed.command.toLowerCase();
  const label = LABELS[command];
  const fail = (text: string): PkiResult => ({ state, lines: [`${label} : ${text}`] });
  const missing = (name: string): PkiResult => ({ state, lines: [missingParam(label, name)] });
  const force = parsed.switches.has("force") || noConfirm;

  if (command === "install-adcscertificationauthority") {
    // The ADCSDeployment module arrives with the role service's binaries.
    if (!featureInstalled(state)) return { state, lines: [psTermError("Install-AdcsCertificationAuthority")] };
    const type = one(parsed, ["catype"]);
    if (!type) return missing("CAType");
    const kind = CA_TYPES.find((item) => eq(item, type));
    if (!kind) return fail(`Cannot validate argument on parameter 'CAType'. The argument "${type}" does not belong to the set "${CA_TYPES.join(",")}" specified by the ValidateSet attribute.`);
    if (pki.ca) return fail("The Certification Authority is already installed.");
    if (/subordinate/i.test(kind)) return fail("Subordinate CAs need a parent CA, which this simulation does not have. Install a root CA.");
    const name = one(parsed, ["cacommonname"]);
    if (!name) return fail("The CACommonName parameter is required for this CA type.");
    const length = Number(one(parsed, ["keylength"]) ?? 2048);
    if (![1024, 2048, 3072, 4096].includes(length)) return fail(`Cannot validate argument on parameter 'KeyLength'. The argument "${one(parsed, ["keylength"])}" is not a supported key length. Use 2048 or more.`);
    const hash = one(parsed, ["hashalgorithmname"]) ?? "SHA256";
    if (!/^(sha1|sha256|sha384|sha512)$/i.test(hash)) return fail(`Cannot validate argument on parameter 'HashAlgorithmName'. The argument "${hash}" is not a supported hash algorithm.`);
    const years = Number(one(parsed, ["validityperiodunits"]) ?? 5);
    const period = one(parsed, ["validityperiod"]) ?? "Years";
    if (!/^years$/i.test(period)) return fail("This simulation accepts -ValidityPeriod Years only.");
    if (!Number.isInteger(years) || years < 1) return fail("The validity period must be a whole number of years.");
    if (/^enterprise/i.test(kind) && !state.domain) return fail("An Enterprise CA must be a member of an Active Directory domain. This computer is in a workgroup.");
    const next = structuredClone(state);
    next.pki!.ca = { name, type: kind, keyLength: length, hash: hash.toUpperCase(), years, thumbprint: hex(`ca:${name}`, 40) };
    // An Enterprise CA issues the default templates; a Standalone CA has no templates.
    next.pki!.published = /^enterprise/i.test(kind) ? [...DEFAULT_PUBLISHED] : [];
    const done = ["", "ErrorId ErrorString", "------- -----------", "      0"];
    if (force) return { state: next, lines: done };
    const result = confirmed(next, state, label, `${fqdn(state)}\\${name}`);
    return result;
  }

  if (command === "get-catemplate") {
    if (!pki.ca) return fail("A certification authority is not installed on this computer.");
    if (!/^enterprise/i.test(pki.ca.type)) return fail("Standalone CAs do not use certificate templates.");
    if (pki.published.length === 0) return { state, lines: [] };
    const lines: string[] = [];
    for (const name of pki.published) lines.push("", `Name     : ${name}`, `Oid      : 1.3.6.1.4.1.311.21.8.${hex(`oid:${name}`, 6).replace(/[A-F]/g, (c) => String(c.charCodeAt(0) % 10))}`);
    lines.push("");
    return { state, lines };
  }

  if (command === "add-catemplate" || command === "remove-catemplate") {
    const name = one(parsed, ["name"], 0);
    if (!name) return missing("Name");
    if (!pki.ca) return fail("A certification authority is not installed on this computer.");
    if (!/^enterprise/i.test(pki.ca.type)) return fail("This CA is a Standalone CA. Certificate templates are used only by an Enterprise CA.");
    const template = pki.templates.find((item) => eq(item.name, name));
    if (!template) return fail(`The template "${name}" was not found. Use the template name (no spaces) from the General tab of the template's properties, not its display name.`);
    const adding = command === "add-catemplate";
    const isPublished = pki.published.some((item) => eq(item, template.name));
    if (adding && isPublished) return fail(`The template "${template.name}" is already issued by this CA.`);
    if (!adding && !isPublished) return fail(`The template "${template.name}" is not issued by this CA.`);
    const next = structuredClone(state);
    next.pki!.published = adding ? [...pki.published, template.name] : pki.published.filter((item) => !eq(item, template.name));
    if (force) return { state: next, lines: [] };
    return confirmed(next, state, label, `${pki.ca.name}`);
  }

  // Get-Certificate
  const templateName = one(parsed, ["template"]);
  if (!templateName) return missing("Template");
  const store = one(parsed, ["certstorelocation"]);
  if (!store) return missing("CertStoreLocation");
  if (!/^cert:\\(localmachine|currentuser)\\my\\?$/i.test(store)) return fail(`Cannot validate argument on parameter 'CertStoreLocation'. The path "${store}" is not a certificate store the simulation can use. Use Cert:\\LocalMachine\\My.`);
  if (!pki.ca || !/^enterprise/i.test(pki.ca.type)) return fail("The certificate request failed: no Enterprise certification authority is available to enroll with. Active Directory enrollment needs an Enterprise CA that this computer can reach.");
  const template = pki.templates.find((item) => eq(item.name, templateName) || eq(item.displayName, templateName));
  if (!template) return fail(`The certificate request failed: the template "${templateName}" does not exist in Active Directory.`);
  if (!pki.published.some((item) => eq(item, template.name))) {
    return fail(`The certificate request failed: ${pki.ca.name} does not issue the template "${template.name}". Publish it on the CA with Add-CATemplate first.`);
  }
  const dnsRaw = parsed.named["dnsname"] ?? [];
  const dns = dnsRaw.flatMap((item) => item.split(",")).map((item) => item.trim()).filter(Boolean);
  const subjectName = one(parsed, ["subjectname"]);
  if (SUPPLIED_SUBJECT.has(template.name.toLowerCase()) && dns.length === 0 && !subjectName) {
    return fail("The certificate request failed: the template takes its subject from the request, and the request has no name. Give the names the certificate must cover with -DnsName.");
  }
  const names = dns.length > 0 ? dns : [fqdn(state)];
  const subject = subjectName ?? `CN=${names[0]}`;
  const serial = hex(`serial:${pki.issued.length}:${subject}`, 32).toLowerCase();
  const certificate: PkiCertificate = {
    serial,
    thumbprint: hex(`thumb:${pki.issued.length}:${subject}`, 40),
    subject,
    dns: names,
    template: template.name,
    notAfter: stamp(nowIso, 2),
    issuer: `CN=${pki.ca.name}, ${dcName(state)}`,
  };
  const next = structuredClone(state);
  next.pki!.issued.push(certificate);
  return { state: next, lines: table(["Status", "Certificate"], [["Issued", certificate.thumbprint]]) };
}

function listStore(state: MachineState, statement: string): PkiResult {
  const pki = state.pki!;
  const stages = statement.split("|").map((item) => item.trim());
  const words = tokenize(stages[0]).slice(1).filter((word) => !/^-path$/i.test(word));
  const path = (words[0] ?? "").replace(/\\+$/, "");
  const match = path.match(/^cert:\\(localmachine|currentuser)(?:\\([^\\]+))?$/i);
  if (!match) return { state, lines: [`Get-ChildItem : Cannot find path '${path}' because it does not exist.`] };
  const scope = match[1].toLowerCase() === "localmachine" ? "LocalMachine" : "CurrentUser";
  const storeName = match[2];
  if (!storeName) return { state, lines: ["", "Name : My", "Name : Root", ""] };
  if (!/^(my|root)$/i.test(storeName)) return { state, lines: [`Get-ChildItem : Cannot find path '${path}' because it does not exist.`] };
  const certificates: Array<{ thumbprint: string; subject: string; notAfter: string }> = [];
  if (scope === "LocalMachine" && /^my$/i.test(storeName)) for (const item of pki.issued) certificates.push({ thumbprint: item.thumbprint, subject: item.subject, notAfter: item.notAfter });
  if (scope === "LocalMachine" && /^root$/i.test(storeName) && pki.ca && /root/i.test(pki.ca.type)) {
    certificates.push({ thumbprint: pki.ca.thumbprint, subject: `CN=${pki.ca.name}, ${dcName(state)}`, notAfter: stamp("2026-03-15T09:30:00Z", pki.ca.years) });
  }
  if (certificates.length === 0) return { state, lines: [] };
  const header = ["", `   PSParentPath: Microsoft.PowerShell.Security\\Certificate::${scope}\\${match[2]}`];
  const rest = stages.slice(1);
  if (rest.length === 0) return { state, lines: [...header, ...table(["Thumbprint", "Subject"], certificates.map((item) => [item.thumbprint, item.subject]))] };
  const format = rest[0].match(/^(format-table|ft)\s+(.*)$/i);
  if (rest.length === 1 && format) {
    const columns = format[2].split(/[\s,]+/).filter(Boolean).map((column) => column.replace(/^-property$/i, "")).filter(Boolean);
    const known: Record<string, (item: (typeof certificates)[number]) => string> = { subject: (item) => item.subject, notafter: (item) => item.notAfter, thumbprint: (item) => item.thumbprint };
    const chosen = columns.filter((column) => known[column.toLowerCase()]);
    if (chosen.length > 0 && chosen.length === columns.length) {
      const names = chosen.map((column) => ({ subject: "Subject", notafter: "NotAfter", thumbprint: "Thumbprint" })[column.toLowerCase()]!);
      return { state, lines: table(names, certificates.map((item) => chosen.map((column) => known[column.toLowerCase()](item)))) };
    }
  }
  return { state, lines: ["The simulation shows the certificate store as Get-ChildItem prints it, with an optional Format-Table of Subject, NotAfter and Thumbprint. Run the command without the other pipeline stages."] };
}

function certutil(state: MachineState, words: string[]): PkiResult {
  const pki = state.pki!;
  const option = (words[0] ?? "").replace(/^[-/]/, "").toLowerCase();
  const done = (name: string) => `CertUtil: -${name} command completed successfully.`;
  if (option === "ping") {
    if (!pki.ca) return { state, lines: ["CertUtil: -ping command FAILED: 0x80070005 (WIN32: 5 ERROR_ACCESS_DENIED)", "CertUtil: Access is denied."] };
    return { state, lines: [`Connecting to ${fqdn(state)}\\${pki.ca.name} ...`, `Server "${pki.ca.name}" ICertRequest2 interface is alive (0ms)`, done("ping")] };
  }
  if (option === "crl") {
    if (!pki.ca) return { state, lines: ["CertUtil: -CRL command FAILED: 0x800706ba (WIN32/HTTP: 1722 RPC_S_SERVER_UNAVAILABLE)", "CertUtil: The RPC server is unavailable."] };
    const next = structuredClone(state);
    next.pki!.crlPublished = true;
    return { state: next, lines: [done("CRL")] };
  }
  if (option === "catemplates") {
    if (!pki.ca || !/^enterprise/i.test(pki.ca.type)) return { state, lines: ["CertUtil: -CATemplates command FAILED: 0x80070002 (WIN32: 2 ERROR_FILE_NOT_FOUND)", "CertUtil: The system cannot find the file specified."] };
    return { state, lines: [...pki.published.map((name) => `${name}: ${pki.templates.find((item) => item.name === name)?.displayName ?? name}`), done("CATemplates")] };
  }
  return { state, lines: ["This certutil option is not part of the simulation. It supports -ping, -CRL and -CATemplates."] };
}
