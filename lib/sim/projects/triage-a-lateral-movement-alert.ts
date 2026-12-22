import { childrenOf, lookup, readContent } from "../fs";
import { ALERT_TYPES, userOf } from "../mdi";
import { identityTriageServer } from "../machines/identity-triage-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const SERVERS = ["HQ-APP01", "HQ-FS01", "HQ-SQL02"];

// Every domain controller, the branch read-only one included, has a sensor reporting no health issue.
export function sensorsHealthy(state: MachineState) {
  return Boolean(state.mdi) && state.mdi!.sensors.every((item) => item.installed && item.auditOk);
}

// Both alerts in the incident are read as one story and classified true positive, with a note.
export function incidentClassified(state: MachineState) {
  const alerts = state.mdi?.alerts ?? [];
  return alerts.length > 0 && alerts.every((item) => item.classification === "TruePositive" && item.note.trim().length > 0);
}

// The account is disabled, not deleted (the evidence must survive), and only the laptop is isolated.
export function contained(state: MachineState) {
  const user = userOf(state, "svc-backup");
  const isolated = state.mdi?.isolated ?? [];
  return Boolean(user) && user!.enabled === false && isolated.length === 1 && eq(isolated[0], "WKS-0417");
}

// The account's sign-ins were searched, and the note on file names the laptop and every server it reached.
export function scopeRecorded(state: MachineState) {
  if (!state.mdi?.hunted.some((item) => eq(item, "svc-backup"))) return false;
  const folder = lookup(state.fs, "C:\\Reports").node;
  if (!folder || folder.type !== "directory") return false;
  return childrenOf(state.fs, folder).some((node) => {
    if (node.type !== "file" || !/^triage-note/i.test(node.name)) return false;
    const text = (readContent(node) ?? []).join("\n").toLowerCase();
    return ["wks-0417", ...SERVERS.map((name) => name.toLowerCase())].every((word) => text.includes(word)) && /true positive|truepositive/.test(text);
  });
}

export function credentialsRotated(state: MachineState) {
  const user = userOf(state, "svc-backup");
  return Boolean(user) && (user!.passwordResets ?? 0) >= 1;
}

// One narrow exclusion for the scanner and the DNS reconnaissance alert only, written up, and no broad one anywhere.
export function tuned(state: MachineState) {
  const exclusions = state.mdi?.exclusions ?? [];
  if (exclusions.length === 0 || exclusions.some((item) => item.broad)) return false;
  return exclusions.length === 1 && exclusions[0].alertType === ALERT_TYPES.dns && exclusions[0].source === "10.20.30.99" && exclusions[0].reason !== "" && exclusions[0].approver !== "" && exclusions[0].reviewDate !== "";
}

export const triageALateralMovementAlert: SimProject = {
  path: "windows-administration",
  phase: "windows-security-administration",
  module: "identity-threat-detection",
  slug: "triage-a-lateral-movement-alert",
  machine: identityTriageServer,
  ticket: {
    id: "SEC-4471",
    priority: "High",
    from: "Dana Ortiz, Security Operations Lead",
    title: "Triage a Lateral Movement Alert",
    request: `Defender for Identity raised an alert overnight: the service account svc-backup signed in to several servers it has never touched. Decide whether it is real, contain it without destroying evidence, and tell me what to tune so we stop wasting time on the noise. The incident, the change records and my notes are in C:\\Reports. Tools here (stand-ins for the Defender portal, not Microsoft cmdlets): Get-MDISensor, Install-MDISensor, Get-MDIAlert, Set-MDIAlert, Get-IdentityLogon, Invoke-MachineIsolation, Get-MDIExclusion and Add-MDIExclusion. Set-MDIConfiguration and the Active Directory cmdlets work as in the lessons.`,
    access: { username: "Administrator", password: identityTriageServer.administratorPassword },
    requirements: [
      "Every domain controller has a healthy sensor (no health issues, the read-only branch controller included)",
      "Both alerts in incident 8812 are classified TruePositive, each with a note",
      "svc-backup is disabled, not deleted, and only WKS-0417 is isolated (never a server or a domain controller)",
      "svc-backup's sign-ins are searched and C:\\Reports\\triage-note.txt names the verdict, WKS-0417 and every server it reached",
      "svc-backup's password is reset",
      "One exclusion: the DNS reconnaissance alert from the approved scanner 10.20.30.99 only, with a reason, an approver and a review date; pass-the-hash and DCSync stay visible for everyone",
    ],
  },
  tasks: [
    {
      id: "sensors",
      title: "Fix the sensor gaps: audit settings on HQ-DC02 and a sensor on the branch controller",
      lessonSlug: "lesson-1",
      check: (state) => sensorsHealthy(state),
    },
    {
      id: "classify",
      title: "Classify both alerts in the incident as true positive, with a note",
      lessonSlug: "lesson-2",
      check: (state) => incidentClassified(state),
    },
    {
      id: "contain",
      title: "Disable svc-backup (do not delete it) and isolate WKS-0417",
      lessonSlug: "lesson-2",
      check: (state) => contained(state),
    },
    {
      id: "scope",
      title: "Search svc-backup's sign-ins and save a triage note naming every machine it reached",
      lessonSlug: "lesson-2",
      check: (state) => scopeRecorded(state),
    },
    {
      id: "recover",
      title: "Reset svc-backup's password",
      lessonSlug: "lesson-2",
      check: (state) => credentialsRotated(state),
    },
    {
      id: "tune",
      title: "Add one narrow, documented exclusion for the scanner's DNS reconnaissance alert",
      lessonSlug: "lesson-5",
      check: (state) => tuned(state),
    },
  ],
};
