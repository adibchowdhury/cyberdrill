import { applyFs, normalizePath } from "./fs";
import { padRight } from "./format";
import { tokenize } from "./parse";
import type { AdcsState, AdcsTemplate, MachineState } from "./types";

// Hardening an Enterprise CA: the template review (who can enroll, who can write, what the subject and EKU allow),
// the CA's EditFlags (ESC6), web enrollment (ESC8) and a Locksmith-style read-only scan. The Certificate Templates
// console is not simulated: Get-CertTemplate and Set-CertTemplate stand in for it (they are not Microsoft cmdlets).
// Only machines with state.adcs use it.

export type AdcsResult = { state: MachineState; lines: string[]; confirm?: { prompt: string; action: { type: "replace"; state: MachineState } } };

export const CA_NAME = "harborline-HQ-DC02-CA";
export const EDIT_FLAGS_KEY = `HKLM\\SYSTEM\\CurrentControlSet\\Services\\CertSvc\\Configuration\\${CA_NAME}\\PolicyModules\\CertificateAuthority_MicrosoftDefault.Policy`;
export const KDC_KEY = "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Kdc";
export const BROAD = ["Domain Users", "Authenticated Users", "Everyone"];
const KNOWN_GROUPS = ["Domain Users", "Authenticated Users", "Everyone", "Domain Computers", "Domain Admins", "Enterprise Admins", "IIS-Admins", "Help Desk"];
const EKUS: Record<string, string> = { serverauth: "ServerAuth", clientauth: "ClientAuth", anypurpose: "AnyPurpose", efs: "EFS", smartcardlogon: "SmartcardLogon" };
const SIGN_IN = ["ClientAuth", "AnyPurpose", "SmartcardLogon"];
const SAN_FLAG = 0x40000;
const BASE_FLAGS = 0x11014e;
const FLAG_NAMES: [number, string][] = [
  [0x2, "EDITF_REQUESTEXTENSIONLIST"],
  [0x4, "EDITF_DISABLEEXTENSIONLIST"],
  [0x8, "EDITF_ADDOLDKEYUSAGE"],
  [0x40, "EDITF_BASICCONSTRAINTSCRITICAL"],
  [0x100, "EDITF_ENABLEAKIKEYID"],
  [0x10000, "EDITF_ENABLEDEFAULTSMIME"],
  [0x40000, "EDITF_ATTRIBUTESUBJECTALTNAME2"],
  [0x100000, "EDITF_ENABLECHASECLIENTDC"],
];

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const has = (list: string[], item: string) => list.some((entry) => eq(entry, item));

export function defaultAdcs(): AdcsState {
  const template = (name: string, enroll: string[], supplySubject: boolean, eku: string[], published: boolean, write: string[] = ["Domain Admins", "Enterprise Admins"]): AdcsTemplate => ({ name, enroll, write, supplySubject, eku, approval: false, published });
  return {
    templates: [
      template("WebServer-Old", ["Domain Users"], true, ["ServerAuth", "ClientAuth"], true, ["Domain Admins", "Enterprise Admins", "Domain Users"]),
      template("User", ["Domain Users"], false, ["ClientAuth", "EFS"], true),
      template("Computer", ["Domain Computers"], false, ["ClientAuth", "ServerAuth"], true),
      template("Legacy-Project", ["Authenticated Users"], true, ["AnyPurpose"], true),
    ],
    sanFlagConfigured: true,
    sanFlagActive: true,
    webEnrollment: true,
    certsvcRestarts: 0,
  };
}

export type Finding = { technique: string; name: string; issue: string };

// What a read-only scan reports for the state as it stands now (the running CA, not the saved setting).
export function scan(adcs: AdcsState): Finding[] {
  const findings: Finding[] = [];
  for (const item of adcs.templates) {
    const broadEnroll = item.enroll.filter((group) => has(BROAD, group));
    const signIn = item.eku.some((eku) => SIGN_IN.includes(eku));
    if (item.published && item.supplySubject && signIn && !item.approval && broadEnroll.length > 0) {
      findings.push({ technique: "ESC1", name: item.name, issue: `${broadEnroll.join(", ")} can enroll, the requester supplies the subject, the certificate allows sign-in, no manager approval` });
    }
    const broadWrite = item.write.filter((group) => has(BROAD, group));
    if (broadWrite.length > 0) findings.push({ technique: "ESC4", name: item.name, issue: `${broadWrite.join(", ")} can change the template` });
  }
  if (adcs.sanFlagActive) findings.push({ technique: "ESC6", name: CA_NAME, issue: "EDITF_ATTRIBUTESUBJECTALTNAME2 is set: any request can name another subject" });
  if (adcs.webEnrollment) findings.push({ technique: "ESC8", name: CA_NAME, issue: "Web enrollment is installed and accepts NTLM over HTTP" });
  return findings;
}

export function table(headers: string[], rows: string[][]) {
  const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => row[index].length)) + 2);
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join("").trimEnd();
  return ["", line(headers), line(headers.map((header) => "-".repeat(header.length))), ...rows.map(line), ""];
}

function scanLines(adcs: AdcsState) {
  const findings = scan(adcs);
  const head = ["Locksmith (simulation) - Mode 0: find issues, change nothing", `Scanned ${adcs.templates.length} templates on ${CA_NAME}.`];
  if (findings.length === 0) return [...head, "", "Issues found: 0", "No issues found."];
  return [...head, "", `Issues found: ${findings.length}`, ...table(["Technique", "Name", "Issue"], findings.map((item) => [item.technique, item.name, item.issue]))];
}

function flagsValue(adcs: AdcsState, configured = true) {
  return BASE_FLAGS | ((configured ? adcs.sanFlagConfigured : adcs.sanFlagActive) ? SAN_FLAG : 0);
}

function flagLines(value: number) {
  return [`  EditFlags REG_DWORD = ${value.toString(16)} (${value})`, ...FLAG_NAMES.filter(([bit]) => (value & bit) !== 0).map(([bit, name]) => `    ${name} -- ${bit.toString(16)} (${bit})`)];
}

export function splitPipe(text: string) {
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

export function option(text: string, name: string) {
  const item = `(?:"[^"]*"|'[^']*'|[^\\s|,"']+)`;
  const match = text.match(new RegExp(`(?:^|\\s)-${name}[:\\s]+(${item}(?:\\s*,\\s*${item})*)`, "i"));
  return match ? (match[1].includes(",") ? match[1] : match[1].replace(/^["']|["']$/g, "")) : undefined;
}

export function list(value: string) {
  return value.split(",").map((item) => item.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
}

export function isAdcsNative(statement: string) {
  const text = statement.trim();
  return /^certutil(\.exe)?\s/i.test(text) || /^net(\.exe)?\s+(stop|start)\s+certsvc\b/i.test(text);
}

export function isAdcsStatement(state: MachineState, statement: string) {
  if (!state.adcs) return false;
  const text = statement.trim();
  if (isAdcsNative(text)) return true;
  if (/^(restart|stop|start)-service\s+(-name\s+)?['"]?(certsvc|certificateservices)['"]?\s*$/i.test(text)) return true;
  return /^(get-certtemplate|set-certtemplate|get-catemplate|remove-catemplate|invoke-locksmith|uninstall-adcswebenrollment)\b/i.test(text);
}

export function writeFile(state: MachineState, lines: string[], stage: string, cwd: string, now: string): AdcsResult {
  const target = option(stage.replace(/^\S+\s*/, ""), "FilePath") ?? option(stage.replace(/^\S+\s*/, ""), "Path") ?? tokenize(stage).slice(1).find((token) => !token.startsWith("-"));
  if (!target) return { state, lines: ["Out-File : Cannot bind argument to parameter 'FilePath' because it is null."] };
  const path = target.replace(/^["']|["']$/g, "");
  const result = applyFs(state, { type: "fs.write", path, cwd, content: lines.join("\n"), append: /\s-Append\b/i.test(stage) }, now);
  if (result.error) return { state, lines: [result.error.code === "not-found" ? `Out-File : Could not find a part of the path '${normalizePath(path, cwd)}'.` : `Out-File : ${result.error.code}`] };
  return { state: result.state, lines: [] };
}

function restart(state: MachineState): AdcsResult {
  const next = structuredClone(state);
  next.adcs!.sanFlagActive = next.adcs!.sanFlagConfigured;
  next.adcs!.certsvcRestarts += 1;
  return { state: next, lines: [] };
}

export function adcsStatement(state: MachineState, statement: string, now: string, cwd = "C:\\"): AdcsResult | null {
  if (!isAdcsStatement(state, statement)) return null;
  const adcs = state.adcs!;
  const text = statement.trim();

  // --- certutil and the CA service ---
  const net = text.match(/^net(?:\.exe)?\s+stop\s+certsvc(?:\s*&&\s*net(?:\.exe)?\s+start\s+certsvc)?\s*$/i);
  if (net) {
    const both = /start/i.test(text);
    const done = restart(state);
    return { state: both ? done.state : state, lines: both ? ["The Active Directory Certificate Services service is stopping.", "The Active Directory Certificate Services service was stopped successfully.", "", "The Active Directory Certificate Services service is starting.", "The Active Directory Certificate Services service was started successfully.", ""] : ["The Active Directory Certificate Services service is stopping.", "The Active Directory Certificate Services service was stopped successfully.", "", "Start it again with net start certsvc so the CA issues certificates."] };
  }
  if (/^net(?:\.exe)?\s+start\s+certsvc\s*$/i.test(text)) {
    const done = restart(state);
    return { state: done.state, lines: ["The Active Directory Certificate Services service is starting.", "The Active Directory Certificate Services service was started successfully.", ""] };
  }
  if (/^restart-service\b/i.test(text)) return restart(state);
  if (/^(stop|start)-service\b/i.test(text)) return /^start/i.test(text) ? restart(state) : { state, lines: [] };

  if (/^certutil(\.exe)?\s/i.test(text)) {
    const words = tokenize(text).slice(1);
    const verb = (words[0] ?? "").replace(/^[-/]/, "").toLowerCase();
    const done = (name: string) => `CertUtil: -${name} command completed successfully.`;
    if (verb === "catemplates") {
      const rows = adcs.templates.filter((item) => item.published).map((item) => `${item.name}: ${item.name} -- Auto-Enroll: Access is denied.`);
      return { state, lines: [...rows, done("CATemplates")] };
    }
    if (verb === "getreg" || verb === "setreg") {
      const target = (words[1] ?? "").toLowerCase();
      if (target !== "policy\\editflags") return { state, lines: [`CertUtil: -${verb === "getreg" ? "getreg" : "setreg"} command FAILED: 0x80070002 (WIN32: 2 ERROR_FILE_NOT_FOUND)`, "CertUtil: The simulation supports policy\\EditFlags only."] };
      if (verb === "getreg") return { state, lines: [`${EDIT_FLAGS_KEY}\\EditFlags:`, "", ...flagLines(flagsValue(adcs)), done("getreg")] };
      const change = words[2] ?? "";
      if (!/^[-+]EDITF_ATTRIBUTESUBJECTALTNAME2$/i.test(change)) return { state, lines: ["CertUtil: -setreg command FAILED: 0x80070057 (WIN32: 87 ERROR_INVALID_PARAMETER)", "CertUtil: The parameter is incorrect. Use -EDITF_ATTRIBUTESUBJECTALTNAME2 to clear the flag."] };
      const next = structuredClone(state);
      next.adcs!.sanFlagConfigured = change.startsWith("+");
      return {
        state: next,
        lines: [`${EDIT_FLAGS_KEY}\\EditFlags:`, "", "Old Value:", ...flagLines(flagsValue(adcs)), "", "New Value:", ...flagLines(flagsValue(next.adcs!)), done("setreg"), "The CertSvc service may need to be restarted for changes to take effect."],
      };
    }
    return { state, lines: ["This certutil option is not part of the simulation. It supports -catemplates, -getreg policy\\EditFlags and -setreg policy\\EditFlags."] };
  }

  // --- PowerShell ---
  const stages = splitPipe(text);
  const head = stages[0];
  const out = stages.slice(1);
  const command = (tokenize(head)[0] ?? "").toLowerCase();
  const fail = (label: string, message: string): AdcsResult => ({ state, lines: [`${label} : ${message}`] });

  const finish = (lines: string[]): AdcsResult => {
    if (out.length === 0) return { state, lines };
    if (out.length === 1 && /^out-file\b/i.test(out[0])) return writeFile(state, lines, out[0], cwd, now);
    return { state, lines: [`${out[0].split(/\s/)[0]} : This pipeline stage is not supported here. Use Out-File to save the output.`] };
  };

  if (command === "invoke-locksmith") {
    const mode = option(head, "Mode");
    if (mode === undefined) return fail("Invoke-Locksmith", "Choose a mode. This simulation runs -Mode 0 (find issues) only.");
    if (mode !== "0") return fail("Invoke-Locksmith", `Mode ${mode} changes AD CS or writes files and is not part of the simulation. Run -Mode 0 and fix issues yourself.`);
    return finish(scanLines(adcs));
  }

  if (command === "get-catemplate") {
    const published = adcs.templates.filter((item) => item.published);
    return finish(published.flatMap((item) => ["", `Name : ${item.name}`]).concat(published.length ? [""] : []));
  }

  if (command === "get-certtemplate") {
    const name = option(head, "Name") ?? tokenize(head)[1]?.replace(/^["']|["']$/g, "");
    const named = name && !name.startsWith("-") ? adcs.templates.find((item) => eq(item.name, name)) : undefined;
    if (name && !name.startsWith("-") && !named) return fail("Get-CertTemplate", `The template '${name}' was not found. Run Get-CertTemplate to list them.`);
    if (named) {
      return finish(["", `Name          : ${named.name}`, `Published     : ${named.published}`, `Enroll        : ${named.enroll.join(", ")}`, `Write         : ${named.write.join(", ")}`, `SupplySubject : ${named.supplySubject}`, `Eku           : ${named.eku.join(", ")}`, `ManagerApproval : ${named.approval}`, ""]);
    }
    return finish(table(["Name", "Enroll", "SupplySubject", "Eku", "Approval", "Published"], adcs.templates.map((item) => [item.name, item.enroll.join(","), item.supplySubject ? "Yes" : "No", item.eku.join(","), item.approval ? "Yes" : "No", item.published ? "Yes" : "No"])));
  }

  if (command === "set-certtemplate") {
    const name = option(head, "Name");
    if (!name) return fail("Set-CertTemplate", "Cannot process command because of one or more missing mandatory parameters: Name.");
    const index = adcs.templates.findIndex((item) => eq(item.name, name));
    if (index < 0) return fail("Set-CertTemplate", `The template '${name}' was not found.`);
    const next = structuredClone(state);
    const target = next.adcs!.templates[index];
    let changed = false;
    for (const [param, field] of [["EnrollGroup", "enroll"], ["WriteGroup", "write"]] as const) {
      const value = option(head, param);
      if (value === undefined) continue;
      const groups = list(value);
      const unknown = groups.find((group) => !has(KNOWN_GROUPS, group));
      if (unknown) return fail("Set-CertTemplate", `The group '${unknown}' was not found in the directory. Known groups: ${KNOWN_GROUPS.join(", ")}.`);
      if (groups.length === 0) return fail("Set-CertTemplate", `-${param} needs at least one group.`);
      target[field] = groups.map((group) => KNOWN_GROUPS.find((known) => eq(known, group))!);
      changed = true;
    }
    const eku = option(head, "Eku");
    if (eku !== undefined) {
      const values = list(eku).map((item) => EKUS[item.toLowerCase().replace(/[\s-]/g, "")]);
      if (values.length === 0 || values.some((item) => !item)) return fail("Set-CertTemplate", `Unknown EKU. Use ${Object.values(EKUS).join(", ")}.`);
      target.eku = values;
      changed = true;
    }
    for (const [param, field] of [["ManagerApproval", "approval"], ["SupplyInRequest", "supplySubject"]] as const) {
      const value = option(head, param);
      if (value === undefined) continue;
      if (!/^\$?(true|false)$/i.test(value)) return fail("Set-CertTemplate", `Cannot convert value "${value}" to type "System.Boolean". Use $true or $false.`);
      target[field] = /true/i.test(value);
      changed = true;
    }
    if (!changed) return fail("Set-CertTemplate", "Nothing to change. Use -EnrollGroup, -WriteGroup, -Eku, -ManagerApproval or -SupplyInRequest.");
    return { state: next, lines: [] };
  }

  if (command === "remove-catemplate") {
    const name = option(head, "Name") ?? tokenize(head)[1];
    if (!name || name.startsWith("-")) return fail("Remove-CATemplate", "Cannot process command because of one or more missing mandatory parameters: Name.");
    const index = adcs.templates.findIndex((item) => eq(item.name, name));
    if (index < 0) return fail("Remove-CATemplate", `The template "${name}" was not found.`);
    if (!adcs.templates[index].published) return fail("Remove-CATemplate", `The template "${adcs.templates[index].name}" is not issued by this CA.`);
    const next = structuredClone(state);
    next.adcs!.templates[index].published = false;
    if (/\s-(force|confirm:\s*\$false)\b/i.test(head)) return { state: next, lines: [] };
    return {
      state,
      lines: ["", "Confirm", "Are you sure you want to perform this action?", `Performing the operation "Remove-CATemplate" on target "${CA_NAME}".`, '[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"):'],
      confirm: { prompt: "confirm", action: { type: "replace", state: next } },
    };
  }

  // Uninstall-AdcsWebEnrollment
  if (!adcs.webEnrollment) return fail("Uninstall-AdcsWebEnrollment", "Web enrollment is not configured on this server.");
  const next = structuredClone(state);
  next.adcs!.webEnrollment = false;
  return { state: next, lines: ["", "ErrorId ErrorString", "------- -----------", "      0"] };
}
