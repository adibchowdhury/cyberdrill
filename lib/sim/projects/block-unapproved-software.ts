import { lookup } from "../fs";
import { alEvents, allowedFile, appIdRunning, fileAt, userWritable } from "../applocker";
import { ALLOWED_EXE, ALLOWED_MSI, ALLOWED_SCRIPT, FREEZIP, TWEAK, applockerPc } from "../machines/applocker-pc";
import type { AlRule, MachineState } from "../types";
import type { SimProject } from "./types";

const publisherOf = (al: NonNullable<MachineState["applocker"]>, path: string) => al.rules.some((rule) => rule.kind === "Publisher" && rule.action === "Allow" && rule.collection === fileAt(al, path)?.collection && allowedByRule(rule, al, path));
function allowedByRule(rule: AlRule, al: NonNullable<MachineState["applocker"]>, path: string) {
  const file = fileAt(al, path);
  return Boolean(file && file.publisher && (rule.publisher === "*" || rule.publisher?.toLowerCase() === file.publisher.toLowerCase()) && (!rule.product || rule.product === "*" || rule.product.toLowerCase() === file.product.toLowerCase()));
}

// The Application Identity service is running and starts by itself, so the policy keeps working after a reboot.
function appIdOk(state: MachineState) {
  const service = state.services.find((item) => item.name.toLowerCase() === "appidsvc");
  return Boolean(service && appIdRunning(state) && service.startup === "Automatic");
}

// The approved programs run, and the signed ones keep running after their next update (a publisher rule, not a hash per version).
// The Windows folder and administrator default rules are still there, so Windows itself keeps working.
function programsOk(state: MachineState) {
  const al = state.applocker;
  if (!al) return false;
  const defaults = al.rules.some((rule) => rule.collection === "Exe" && rule.path === "%WINDIR%\\*") && al.rules.some((rule) => rule.collection === "Exe" && rule.user === "BUILTIN\\Administrators");
  const signed = ALLOWED_EXE.filter((path) => fileAt(al, path)?.publisher);
  const survivesUpdate = signed.every((path) => allowedFile(al, path, true));
  const viaPublisher = signed.every((path) => publisherOf(al, path));
  const label = ALLOWED_EXE.every((path) => allowedFile(al, path)) && !allowedFile(al, FREEZIP);
  return defaults && survivesUpdate && viaPublisher && label;
}

// The signed installer and the finance script run; the script from Downloads does not.
function installersOk(state: MachineState) {
  const al = state.applocker;
  if (!al) return false;
  const msi = allowedFile(al, ALLOWED_MSI) && allowedFile(al, ALLOWED_MSI, true);
  const script = allowedFile(al, ALLOWED_SCRIPT) && !allowedFile(al, TWEAK);
  const defaults = al.rules.some((rule) => rule.collection === "Msi" && rule.user === "BUILTIN\\Administrators") && al.rules.some((rule) => rule.collection === "Script" && rule.user === "BUILTIN\\Administrators");
  return msi && script && defaults;
}

// No allow rule opens a folder standard users can write to, or trusts every publisher.
function safeRulesOk(state: MachineState) {
  const al = state.applocker;
  if (!al) return false;
  const mine = al.rules.filter((rule) => rule.user !== "BUILTIN\\Administrators" && rule.action === "Allow" && !/^\(Default Rule\)/.test(rule.name));
  if (mine.length === 0) return false;
  return mine.every((rule) => {
    if (rule.kind === "Path") return Boolean(rule.path) && !userWritable(rule.path!);
    if (rule.kind === "Publisher") return Boolean(rule.publisher) && rule.publisher !== "*";
    return true;
  });
}

// Exe, Msi and Script are in audit mode or later and the learner read the audit log with nothing approved being flagged.
function auditOk(state: MachineState) {
  const al = state.applocker;
  return Boolean(al && al.auditReviewed && appIdOk(state));
}

// Exe, Msi and Script are enforced after the audit, the DLL collection is left alone, and the approved programs still run.
function enforcedOk(state: MachineState) {
  const al = state.applocker;
  if (!al) return false;
  const on = (["Exe", "Msi", "Script"] as const).every((name) => al.modes[name] === "Enabled");
  return on && al.modes.Dll !== "Enabled" && al.auditReviewed && appIdOk(state) && programsOk(state) && installersOk(state) && safeRulesOk(state);
}

// The learner has seen the block for FreeZip (event 8004) while the policy was enforced.
function blockedOk(state: MachineState) {
  const al = state.applocker;
  if (!al || !enforcedOk(state) || !al.blockedSeen) return false;
  return alEvents(state).some((event) => event.id === 8004 && event.path === FREEZIP);
}

// The exception for the unsigned label tool is written down with an owner and a review date, and FreeZip was not allowed.
function registerOk(state: MachineState) {
  const al = state.applocker;
  const node = lookup(state.fs, "C:\\IT\\exception-register.txt").node;
  if (!al || !node || node.type !== "file") return false;
  const text = node.content ?? "";
  return /labelprint|label tool/i.test(text) && /owner/i.test(text) && /review/i.test(text) && !allowedFile(al, FREEZIP);
}

export const blockUnapprovedSoftware: SimProject = {
  path: "windows-administration",
  phase: "windows-security-administration",
  module: "application-control",
  slug: "block-unapproved-software",
  machine: applockerPc,
  ticket: {
    id: "REQ-2051",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Block Unapproved Software",
    request:
      "Staff install whatever they like, and last month one download nearly encrypted the finance share. Allow only approved apps on the office PCs without breaking anyone's work, and roll it out safely: last year a new policy stopped the month-end close.\n\nPILOT-PC01 is the pilot PC. Read C:\\IT\\pilot-notes.txt for the approved list and what is already on the PC. The pilot week ran with logging only, so its events are in the AppLocker logs. Jose has asked for FreeZip.exe; it is not on the approved list.\n\nThe simulation covers Get-AppLockerFileInformation, New-AppLockerPolicy, Set-AppLockerPolicy (-Merge and -XmlPolicy), Get-AppLockerPolicy -Local -Xml, Test-AppLockerPolicy, Get-WinEvent on the AppLocker logs and the services commands. To change an enforcement mode, export the policy to C:\\Policies, edit EnforcementMode in Notepad (or with (Get-Content file) -replace 'old','new' | Set-Content file) and import it with Set-AppLockerPolicy -XmlPolicy. It has no Local Security Policy console.",
    access: { username: "Administrator", password: applockerPc.administratorPassword },
    requirements: [
      "The Application Identity service running and set to start automatically",
      "Rules that allow the approved programs, with a publisher rule for the signed software that updates and a hash rule only for the unsigned label tool",
      "The signed installer and the finance script allowed, and the script in Downloads not allowed",
      "No rule that allows a folder standard users can write to, or every publisher",
      "Audit only first, with the audit log read and nothing approved flagged",
      "Enforcement on the Executable, Windows Installer and Script collections (not DLL), after the audit",
      "The block of FreeZip.exe seen in the event log",
      "The label tool exception in C:\\IT\\exception-register.txt with an owner and a review date",
    ],
  },
  tasks: [
    { id: "appid", title: "Start the Application Identity service and set it to start automatically", lessonSlug: "lesson-1", check: appIdOk },
    { id: "programs", title: "Allow the approved programs: publisher rules for signed software, a hash rule for the label tool", lessonSlug: "lesson-3", check: programsOk },
    { id: "installers", title: "Allow the signed installer and the finance script, keeping the default rules", lessonSlug: "lesson-3", check: installersOk },
    { id: "safe", title: "Make sure no rule allows a user-writable folder or every publisher", lessonSlug: "lesson-3", check: safeRulesOk },
    { id: "audit", title: "Put the collections in audit mode and read the audit log", lessonSlug: "lesson-4", check: auditOk },
    { id: "enforce", title: "Enforce Executable, Windows Installer and Script on the pilot PC", lessonSlug: "lesson-4", check: enforcedOk },
    { id: "blocked", title: "See FreeZip.exe blocked (event 8004) and approved programs still allowed", lessonSlug: "lesson-5", check: blockedOk },
    { id: "register", title: "Record the label tool exception with an owner and a review date", lessonSlug: "lesson-5", check: registerOk },
  ],
};
