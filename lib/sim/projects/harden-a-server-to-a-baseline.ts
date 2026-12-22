import { baselineChecks, lmLevel } from "../hardening";
import { hqFs01Baseline } from "../machines/hq-fs01-baseline";
import { lookup } from "../fs";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

// SMBv1 is off, and it was switched off only after SMBv1 auditing showed who uses it.
function smb1Ok(state: MachineState) {
  const h = state.hardening;
  return Boolean(h && !h.smb1 && h.audited && !h.disabledUnaudited);
}

function auditedOk(state: MachineState) {
  return Boolean(state.hardening?.audited);
}

// NTLMv2 only: send NTLMv2, refuse LM and NTLM (level 5).
function ntlmOk(state: MachineState) {
  return lmLevel(state) === 5;
}

function logonOk(state: MachineState) {
  const logon = state.hardening?.audit.Logon;
  return Boolean(logon?.success && logon.failure);
}

// The scanner test passed with the hardened settings in place, and signing was not forced on the scanner.
function scannerOk(state: MachineState) {
  const h = state.hardening;
  return Boolean(h?.scanTest && !h.signing && !h.smb1 && ntlmOk(state));
}

// The record: why signing is not enforced, who owns the exception and when it is reviewed, and the before and after scores.
function recordOk(state: MachineState) {
  const h = state.hardening;
  const text = lookup(state.fs, "C:\\IT\\Hardening-Record.txt").node?.content ?? "";
  if (!h || text.length < 60) return false;
  const met = baselineChecks(state).filter((check) => check.met).length;
  const total = baselineChecks(state).length;
  const score = (n: number) => new RegExp(`\\b${n}\\s*(of|/)\\s*${total}\\b`, "i").test(text);
  return (
    smb1Ok(state) && ntlmOk(state) && logonOk(state) && scannerOk(state) &&
    /signing/i.test(text) &&
    /scanner/i.test(text) &&
    /owner\s*:\s*\S+/i.test(text) &&
    /review[^\n]*?(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4}|\d{1,2}\s+[a-z]{3,9}\s+\d{4}|[a-z]{3,9}\s+\d{1,2},?\s+\d{4})/i.test(text) &&
    score(0) &&
    score(met)
  );
}

export const hardenAServerToABaseline: SimProject = {
  path: "windows-administration",
  phase: "windows-security-administration",
  module: "security-hardening",
  slug: "harden-a-server-to-a-baseline",
  machine: hqFs01Baseline,
  ticket: {
    id: "INC-2052",
    priority: "High",
    from: "Priya Raman, IT Director",
    title: "Harden a Server to a Baseline",
    request:
      "HQ-FS01 failed a security review. It is our busiest file server and the label scanner on the second floor saves scans to it, so please do not break it. Bring it up to our baseline, which checks four settings: SMBv1 disabled, NTLMv2 only (LmCompatibilityLevel 5), Audit Logon on Success and Failure, and SMB signing required. Check who uses SMBv1 before you turn it off. Test that the scanner still saves a scan after your changes. If a setting cannot be applied without breaking the scanner, leave it, and write the exception down.\n\nWrite C:\\IT\\Hardening-Record.txt with the before score and the after score (for example 0 of 4 and 3 of 4) and each exception: the setting, the reason, 'Owner:' and 'Review:' with a date.\n\nThe simulation covers the SMB server cmdlets, auditpol, the registry cmdlets and two helpers the security team installed: Get-BaselineScore (settings met out of settings checked) and Test-ScanUpload (sends a test scan the way the scanner does). It has no Group Policy editor, Policy Analyzer or LGPO.",
    access: { username: "Administrator", password: hqFs01Baseline.administratorPassword },
    requirements: [
      "SMBv1 auditing switched on and reviewed, then SMBv1 disabled",
      "NTLMv2 only: LmCompatibilityLevel 5",
      "Audit Logon on Success and Failure",
      "The label scanner still saves a scan (Test-ScanUpload) with the hardened settings",
      "An exception for any setting that would break the scanner, left unchanged",
      "C:\\IT\\Hardening-Record.txt with the exception (owner, reason, review date) and the before and after scores",
    ],
  },
  tasks: [
    { id: "audit-smb1", title: "Turn on SMBv1 auditing and check who still uses it", lessonSlug: "lesson-5", check: auditedOk },
    { id: "smb1", title: "Disable SMBv1 (after auditing it)", lessonSlug: "lesson-5", check: smb1Ok },
    { id: "ntlm", title: "Set LmCompatibilityLevel to 5 (NTLMv2 only)", lessonSlug: "lesson-2", check: ntlmOk },
    { id: "logon", title: "Audit Logon for Success and Failure", lessonSlug: "lesson-5", check: logonOk },
    { id: "scanner", title: "Test that the label scanner still saves a scan", lessonSlug: "lesson-5", check: scannerOk },
    { id: "record", title: "Write the exception and the before and after scores in C:\\IT\\Hardening-Record.txt", lessonSlug: "lesson-6", check: recordOk },
  ],
};
