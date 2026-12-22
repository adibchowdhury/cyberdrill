import { effectiveRules, recordsAccess } from "../audit";
import { lookup } from "../fs";
import { auditFileServer, CULPRIT_ADDRESS, CULPRIT_LOGON_ID, PAYROLL_PATH } from "../machines/audit-file-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

export const FINDING_PATH = "C:\\Evidence\\Payroll-Finding.txt";
const SAMPLE = `${PAYROLL_PATH}\\December-payroll.xlsx`;

// Failed attempts are the first sign of probing, so every subcategory the investigation needs records both outcomes.
const NEEDED = ["File System", "User Account Management", "Security Group Management"];
function policyOk(state: MachineState) {
  const audit = state.audit;
  return Boolean(audit && NEEDED.every((name) => audit.policy[name]?.success && audit.policy[name]?.failure));
}

// An audit rule on Payroll (or a parent that passes down to it) watches writes and deletes, successes and failures.
function ruleOk(state: MachineState) {
  const audit = state.audit;
  if (!audit) return false;
  return (["write", "delete"] as const).every((kind) => recordsAccess(audit, SAMPLE, kind, "Success") && recordsAccess(audit, SAMPLE, kind, "Failure")) && effectiveRules(audit, PAYROLL_PATH).length > 0;
}

// A real change to a Payroll file during the session produced its own 4663 event: policy and rule work together.
function provedOk(state: MachineState) {
  const audit = state.audit;
  return Boolean(audit && !audit.cleared && audit.events.some((event) => event.live && event.id === 4663 && event.fields.ObjectName?.toLowerCase().startsWith(PAYROLL_PATH.toLowerCase())));
}

// The learner read the file events and the sign-in events from the Security log, and left the log intact.
function readOk(state: MachineState) {
  const audit = state.audit;
  return Boolean(audit && !audit.cleared && audit.queried.includes(4663) && audit.queried.includes(4624));
}

// The log is big enough to keep a week of evidence and a copy of it has been exported.
function keptOk(state: MachineState) {
  const audit = state.audit;
  if (!audit || audit.cleared || audit.logMaxBytes < 512 * 1024 * 1024) return false;
  return audit.exports.some((path) => Boolean(lookup(state.fs, path).node));
}

const finding = (state: MachineState) => (state.audit?.cleared ? "" : lookup(state.fs, FINDING_PATH).node?.content ?? "").toLowerCase();

// Who and when: the account that changed the files, and the time of the change.
function whoOk(state: MachineState) {
  const text = finding(state);
  return /priya/.test(text) && /\b0?2:1[4-5]\b/.test(text) && !/\blee\b[^.\n]*(changed|did|made|deleted|modified)/.test(text);
}

// How: the logon the 4663 events point to, with where it came from and how.
function correlatedOk(state: MachineState) {
  const text = finding(state);
  return text.includes(CULPRIT_LOGON_ID.toLowerCase()) && text.includes(CULPRIT_ADDRESS) && /(logon type|type)\s*10|remote desktop|rdp/.test(text);
}

// What the evidence cannot prove: an account is not a person.
function limitsOk(state: MachineState) {
  const text = finding(state);
  return text.length >= 120 && /(cannot|can't|can not|does not|doesn't|not)\s+(prove|show|confirm)|shared|stolen|compromised|guess/.test(text) && /(account|password)/.test(text);
}

export const findOutWhoChangedIt: SimProject = {
  path: "windows-administration",
  phase: "windows-security-administration",
  module: "security-auditing",
  slug: "find-out-who-changed-it",
  machine: auditFileServer,
  ticket: {
    id: "INC-2054",
    priority: "High",
    from: "Omar Haddad, Finance Lead",
    title: "Find Out Who Changed It",
    request:
      "Files in Finance\\Payroll changed overnight and nobody admits doing it. This is FS01, the file server. File auditing was only half set up, so first make the audit settings complete (successes and failures for file changes and for account and group changes), then use the Security log to find out who changed the files, when, and from where. Prove the audit rule works with a test change, keep the evidence safe, and write what you found, including what you cannot prove, in C:\\Evidence\\Payroll-Finding.txt. Do not clear the Security log.",
    access: { username: "Administrator", password: auditFileServer.administratorPassword },
    requirements: [
      "Audit policy records success and failure for File System, User Account Management and Security Group Management",
      "An audit rule on D:\\Finance\\Payroll for Write and Delete, success and failure, covering the files inside",
      "A test change in Payroll that produces its own 4663 event",
      "Security log events 4663 (file access) and 4624 (logon) read",
      "The Security log enlarged to at least 512 MB and exported as evidence",
      "The account and time of the overnight change",
      "The logon it came from (Logon ID, source address, logon type)",
      "What the evidence cannot prove",
    ],
  },
  tasks: [
    { id: "policy", title: "Turn on success and failure auditing for File System, User Account Management and Security Group Management", lessonSlug: "lesson-1", check: policyOk },
    { id: "rule", title: "Audit Payroll for Write and Delete, success and failure, so files inside are covered", lessonSlug: "lesson-3", check: ruleOk },
    { id: "proved", title: "Change a file in Payroll as a test and see your own 4663 event", lessonSlug: "lesson-3", check: provedOk },
    { id: "read", title: "Read the 4663 and 4624 events from the Security log", lessonSlug: "lesson-2", check: readOk },
    { id: "kept", title: "Enlarge the Security log to 512 MB and export a copy as evidence", lessonSlug: "lesson-5", check: keptOk },
    { id: "who", title: "Write down the account and the time of the overnight change", lessonSlug: "lesson-5", check: whoOk },
    { id: "logon", title: "Tie the change to its logon: Logon ID, source address and logon type", lessonSlug: "lesson-5", check: correlatedOk },
    { id: "limits", title: "Say what the evidence cannot prove", lessonSlug: "lesson-5", check: limitsOk },
  ],
};
