import type { HardeningState, MachineState } from "./types";

// Security hardening on one member server: the SMB server settings (SMBv1, SMB signing, SMBv1 audit), the advanced audit
// policy (auditpol), the NTLM level in the registry (read and written with the ordinary registry cmdlets) and two small
// helpers the security team keeps on the server: Test-ScanUpload (the floor-2 label scanner saves a scan) and
// Get-BaselineScore (settings met out of settings checked). Only machines with state.hardening use it.
// There is no Group Policy editor, Policy Analyzer or LGPO here: settings are changed directly on the server.

export type HardeningResult = { state: MachineState; lines: string[] };

export const LSA_KEY = "HKLM:\\System\\CurrentControlSet\\Control\\Lsa";
export const SCANNER_NAME = "the floor-2 label scanner";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function defaultHardening(): HardeningState {
  return {
    smb1: true,
    signing: false,
    auditSmb1: false,
    audited: false,
    disabledUnaudited: false,
    scanTest: false,
    audit: {
      Logon: { success: false, failure: false },
      Logoff: { success: true, failure: false },
      "Account Lockout": { success: true, failure: false },
      "Special Logon": { success: true, failure: false },
      "File Share": { success: false, failure: false },
      "Process Creation": { success: false, failure: false },
    },
  };
}

export function lmLevel(state: MachineState) {
  const value = state.registry[LSA_KEY]?.LmCompatibilityLevel;
  return typeof value === "number" ? value : Number(value ?? 0);
}

// The four settings the baseline checks, and whether the server meets each one.
export function baselineChecks(state: MachineState) {
  const h = state.hardening!;
  const logon = h.audit.Logon;
  return [
    { setting: "SMBv1 disabled", met: !h.smb1 },
    { setting: "NTLMv2 only (LmCompatibilityLevel 5)", met: lmLevel(state) === 5 },
    { setting: "Audit Logon: Success and Failure", met: logon.success && logon.failure },
    { setting: "SMB signing required", met: h.signing },
  ];
}

function table(columns: string[], rows: string[][]) {
  const widths = columns.map((name, index) => Math.max(name.length, ...rows.map((row) => row[index].length)));
  const line = (cells: string[]) => cells.map((cell, index) => cell.padEnd(widths[index])).join(" ").trimEnd();
  return [line(columns), line(widths.map((width) => "-".repeat(width))), ...rows.map(line)];
}

export function isHardeningStatement(state: MachineState, statement: string) {
  if (!state.hardening) return false;
  const text = statement.trim().replace(/^\(\s*/, "");
  return /^(get-smbserverconfiguration|set-smbserverconfiguration|test-scanupload|get-baselinescore|auditpol(\.exe)?)(\s|$)/i.test(text)
    || (/^get-winevent\b/i.test(text) && /smbserver/i.test(text));
}

const ps = (value: boolean) => (value ? "True" : "False");

const SMB_PROPS: [string, (h: HardeningState) => string][] = [
  ["AuditSmb1Access", (h) => ps(h.auditSmb1)],
  ["EnableSMB1Protocol", (h) => ps(h.smb1)],
  ["EnableSMB2Protocol", () => "True"],
  ["EncryptData", () => "False"],
  ["RequireSecuritySignature", (h) => ps(h.signing)],
  ["EnableSecuritySignature", () => "True"],
];

function asBool(value: string | undefined) {
  const text = (value ?? "").replace(/:$/, "").toLowerCase();
  if (text === "$true" || text === "true" || text === "1") return true;
  if (text === "$false" || text === "false" || text === "0") return false;
  return null;
}

function getSmb(state: MachineState, text: string): HardeningResult {
  const h = state.hardening!;
  const pipe = /\|\s*(?:select-object|select)\s+(.+)$/i.exec(text);
  const listing = /\|\s*(?:format-list|fl)\b/i.test(text);
  let props = SMB_PROPS;
  if (pipe) {
    const wanted = pipe[1].replace(/^-property\s+/i, "").split(",").map((item) => item.trim().replace(/^['"]|['"]$/g, "")).filter(Boolean);
    const picked: [string, (h: HardeningState) => string][] = [];
    for (const name of wanted) {
      const found = SMB_PROPS.find(([prop]) => eq(prop, name));
      if (found) picked.push(found);
    }
    if (picked.length === 0) return { state, lines: [] };
    props = picked;
  }
  if (!pipe && !listing) {
    const width = Math.max(...props.map(([name]) => name.length));
    return { state, lines: props.map(([name, value]) => `${name.padEnd(width)} : ${value(h)}`) };
  }
  if (listing || props.length > 4) {
    const width = Math.max(...props.map(([name]) => name.length));
    return { state, lines: props.map(([name, value]) => `${name.padEnd(width)} : ${value(h)}`) };
  }
  return { state, lines: table(props.map(([name]) => name), [props.map(([, value]) => value(h))]) };
}

function setSmb(state: MachineState, text: string): HardeningResult {
  const label = "Set-SmbServerConfiguration";
  const args = text.replace(/^set-smbserverconfiguration/i, "").replace(/(\s-\w+):(\$\w+|\w+)/g, "$1 $2");
  const tokens = args.trim().split(/\s+/).filter(Boolean);
  const next = structuredClone(state);
  const h = next.hardening!;
  let touched = 0;
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    if (!token.startsWith("-")) return { state, lines: [`${label} : A positional parameter cannot be found that accepts argument '${token}'.`] };
    const name = token.slice(1).toLowerCase();
    if (name === "force" || name === "confirm" || name === "whatif") {
      if (name === "confirm" && /^[$]?(false|true)$/i.test(tokens[index + 1] ?? "")) index++;
      continue;
    }
    const value = asBool(tokens[index + 1]);
    if (["enablesmb1protocol", "requiresecuritysignature", "auditsmb1access"].includes(name)) {
      if (value === null) return { state, lines: [`${label} : Cannot process argument transformation on parameter '${token.slice(1)}'. Cannot convert value "${tokens[index + 1] ?? ""}" to type "System.Boolean". Boolean parameters accept only Boolean values and numbers, such as $True, $False, 1 or 0.`] };
      index++;
      touched++;
      if (name === "enablesmb1protocol") {
        // Remember whether anyone looked at who uses SMBv1 first: "audit before enforce".
        if (!value && h.smb1) h.disabledUnaudited = !h.audited;
        h.smb1 = value;
      } else if (name === "requiresecuritysignature") h.signing = value;
      else {
        h.auditSmb1 = value;
        if (value) h.audited = true;
      }
    } else return { state, lines: [`${label} : A parameter cannot be found that matches parameter name '${token.slice(1)}'.`] };
  }
  if (touched === 0) return { state, lines: [`${label} : Specify a setting to change, for example -EnableSMB1Protocol $false.`] };
  return { state: next, lines: [] };
}

function scanUpload(state: MachineState): HardeningResult {
  const h = state.hardening!;
  const lines = ["Label scanner 10.0.20.31 (floor 2) -> \\\\HQ-FS01\\Scans"];
  if (h.signing) {
    lines.push("FAILED  The scanner does not support SMB signing and this server requires it. No scan was saved.");
    return { state, lines };
  }
  lines.push("Protocol : SMB 2.1", "Signing  : not used", "OK      Test scan saved to \\\\HQ-FS01\\Scans.");
  const next = structuredClone(state);
  next.hardening!.scanTest = true;
  return { state: next, lines };
}

function score(state: MachineState): HardeningResult {
  const checks = baselineChecks(state);
  const met = checks.filter((check) => check.met).length;
  return {
    state,
    lines: [
      "Baseline: HackLynx Member Server Baseline (CIS Level 1 subset), server HQ-FS01",
      ...table(["Setting", "Met"], checks.map((check) => [check.setting, check.met ? "Yes" : "No"])),
      "",
      `Score: ${met} of ${checks.length} settings met`,
    ],
  };
}

const SUBCATEGORIES = ["Logon", "Logoff", "Account Lockout", "Special Logon", "File Share", "Process Creation"];
const CATEGORY: Record<string, string> = {
  Logon: "Logon/Logoff",
  Logoff: "Logon/Logoff",
  "Account Lockout": "Logon/Logoff",
  "Special Logon": "Logon/Logoff",
  "File Share": "Object Access",
  "Process Creation": "Detailed Tracking",
};

function setting(h: HardeningState, name: string) {
  const item = h.audit[name];
  if (item.success && item.failure) return "Success and Failure";
  if (item.success) return "Success";
  if (item.failure) return "Failure";
  return "No Auditing";
}

function auditpol(state: MachineState, text: string): HardeningResult {
  const h = state.hardening!;
  const rest = text.replace(/^auditpol(\.exe)?\s*/i, "");
  const verb = /^\/(\w+)/.exec(rest)?.[1]?.toLowerCase();
  const sub = /\/subcategory:\s*(?:"([^"]*)"|'([^']*)'|([^\s/]+))/i.exec(rest);
  const subName = sub ? (sub[1] ?? sub[2] ?? sub[3]) : null;
  const known = subName ? SUBCATEGORIES.find((name) => eq(name, subName)) : null;
  if (verb === "get") {
    if (subName) {
      if (!known) return { state, lines: ["Error 0x00000057 occurred:", "The parameter is incorrect."] };
      return { state, lines: ["System audit policy", "Category/Subcategory                      Setting", CATEGORY[known], `  ${known.padEnd(38)}${setting(h, known)}`] };
    }
    if (/\/category:/i.test(rest)) {
      const lines = ["System audit policy", "Category/Subcategory                      Setting"];
      for (const category of [...new Set(Object.values(CATEGORY))]) {
        lines.push(category);
        for (const name of SUBCATEGORIES.filter((item) => CATEGORY[item] === category)) lines.push(`  ${name.padEnd(38)}${setting(h, name)}`);
      }
      return { state, lines };
    }
    return { state, lines: ["Error 0x00000057 occurred:", "The parameter is incorrect."] };
  }
  if (verb === "set") {
    if (!subName) return { state, lines: ["Error 0x00000057 occurred:", "The parameter is incorrect."] };
    if (!known) return { state, lines: ["Error 0x00000057 occurred:", "The parameter is incorrect."] };
    const success = /\/success:(enable|disable)/i.exec(rest)?.[1]?.toLowerCase();
    const failure = /\/failure:(enable|disable)/i.exec(rest)?.[1]?.toLowerCase();
    if (!success && !failure) return { state, lines: ["Error 0x00000057 occurred:", "The parameter is incorrect."] };
    const next = structuredClone(state);
    const item = next.hardening!.audit[known];
    if (success) item.success = success === "enable";
    if (failure) item.failure = failure === "enable";
    return { state: next, lines: ["The command was successfully executed."] };
  }
  return { state, lines: ["Error 0x00000057 occurred:", "The parameter is incorrect."] };
}

export function hardeningStatement(state: MachineState, statement: string): HardeningResult | null {
  if (!isHardeningStatement(state, statement)) return null;
  const text = statement.trim().replace(/^\(\s*/, "");
  if (/^get-smbserverconfiguration/i.test(text)) return getSmb(state, text);
  if (/^set-smbserverconfiguration/i.test(text)) return setSmb(state, text);
  if (/^test-scanupload/i.test(text)) return scanUpload(state);
  if (/^get-baselinescore/i.test(text)) return score(state);
  if (/^auditpol/i.test(text)) return auditpol(state, text);
  // Get-WinEvent on the SMB server audit log: SMBv1 clients would show up here once AuditSmb1Access is on.
  // The label scanner speaks SMB 2.1, so the log stays empty either way.
  return { state, lines: ["No events were found that match the specified selection criteria."] };
}
