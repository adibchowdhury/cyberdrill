import { childrenOf, lookup, readContent } from "../fs";
import { BROAD, KDC_KEY, scan } from "../adcs";
import { caServer } from "../machines/ca-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const template = (state: MachineState, name: string) => state.adcs?.templates.find((item) => eq(item.name, name));

// WebServer-Old still works for the IIS team (published, name typed by hand, Server Authentication) but no broad group can
// enroll or write, it no longer allows sign-in, and an enrollment needs approval.
export function webTemplateFixed(state: MachineState) {
  const item = template(state, "WebServer-Old");
  if (!item || !item.published || !item.supplySubject) return false;
  if (!item.eku.includes("ServerAuth") || item.eku.length !== 1) return false;
  if (item.enroll.some((group) => BROAD.some((broad) => eq(broad, group)) || eq(group, "Domain Computers"))) return false;
  if (!item.enroll.some((group) => eq(group, "IIS-Admins"))) return false;
  if (item.write.some((group) => BROAD.some((broad) => eq(broad, group)))) return false;
  return item.approval;
}

// The finished project leaves the templates other people rely on alone.
export function legacyUnpublished(state: MachineState) {
  const legacy = template(state, "Legacy-Project");
  const user = template(state, "User");
  const computer = template(state, "Computer");
  if (!legacy || legacy.published || !user || !computer) return false;
  return user.published && computer.published && user.eku.includes("ClientAuth") && user.enroll.length === 1 && eq(user.enroll[0], "Domain Users") && computer.published && computer.enroll.length === 1 && eq(computer.enroll[0], "Domain Computers");
}

export function sanFlagOff(state: MachineState) {
  return Boolean(state.adcs) && !state.adcs!.sanFlagConfigured && !state.adcs!.sanFlagActive;
}

export function webEnrollmentGone(state: MachineState) {
  const feature = state.features.find((item) => item.name === "ADCS-Web-Enrollment");
  return Boolean(state.adcs) && !state.adcs!.webEnrollment && feature?.installed === false;
}

// Compatibility mode while two certificates still lack a strong mapping: not unset, not disabled and not full enforcement.
export function strongMappingStaged(state: MachineState) {
  const key = Object.keys(state.registry).find((item) => eq(item, KDC_KEY));
  const name = key ? Object.keys(state.registry[key]).find((item) => eq(item, "StrongCertificateBindingEnforcement")) : undefined;
  return key !== undefined && name !== undefined && Number(state.registry[key][name]) === 1;
}

// A scan saved to C:\Reports after the fixes, from a state that really is clean.
export function afterScanSaved(state: MachineState) {
  if (!state.adcs || scan(state.adcs).length > 0) return false;
  const folder = lookup(state.fs, "C:\\Reports").node;
  if (!folder || folder.type !== "directory") return false;
  return childrenOf(state.fs, folder).some((node) => node.type === "file" && /^locksmith/i.test(node.name) && /Issues found: 0/i.test((readContent(node) ?? []).join("\n")));
}

export const closeACertificateTemplateHole: SimProject = {
  path: "windows-administration",
  phase: "windows-security-administration",
  module: "ad-cs-security",
  slug: "close-a-certificate-template-hole",
  machine: caServer,
  ticket: {
    id: "SEC-2061",
    priority: "High",
    from: "Amir Qureshi, Security Lead",
    title: "Close a Certificate Template Hole",
    request: `A security review found a certificate template that lets any domain user supply a subject name and use the certificate for client authentication. Fix it on the CA, HQ-DC02, without breaking the intranet web server that uses a certificate from the same CA. Scan first, fix the templates, then the CA, then web enrollment, and finish with a clean scan saved in C:\\Reports. My notes and the domain controller's Kerberos events are in C:\\Reports. Tools here: Invoke-Locksmith -Mode 0, Get-CertTemplate and Set-CertTemplate (they stand in for the Certificate Templates console), Remove-CATemplate, certutil and the registry.`,
    access: { username: "Administrator", password: caServer.administratorPassword },
    requirements: [
      "WebServer-Old stays published for the IIS team (name typed by hand, Server Authentication only), enrolled by IIS-Admins only, written to by no broad group, with manager approval",
      "Legacy-Project is unpublished; the User and Computer templates are left alone",
      "EDITF_ATTRIBUTESUBJECTALTNAME2 is off and the CA service has been restarted",
      "CA web enrollment is removed",
      "StrongCertificateBindingEnforcement is 1 (compatibility mode) while the two Kerberos events are worked through, not 2",
      "A scan with no issues is saved in C:\\Reports (locksmith-after.txt)",
    ],
  },
  tasks: [
    {
      id: "web-template",
      title: "Fix WebServer-Old: IIS-Admins only, no sign-in EKU, no broad write, manager approval, still published",
      lessonSlug: "lesson-1",
      check: (state) => webTemplateFixed(state),
    },
    {
      id: "legacy",
      title: "Unpublish Legacy-Project and leave User and Computer untouched",
      lessonSlug: "lesson-1",
      check: (state) => legacyUnpublished(state),
    },
    {
      id: "esc6",
      title: "Turn off EDITF_ATTRIBUTESUBJECTALTNAME2 and restart the CA service",
      lessonSlug: "lesson-3",
      check: (state) => sanFlagOff(state),
    },
    {
      id: "web-enrollment",
      title: "Remove CA web enrollment",
      lessonSlug: "lesson-2",
      check: (state) => webEnrollmentGone(state),
    },
    {
      id: "strong-mapping",
      title: "Set strong certificate binding to compatibility mode (1), not full enforcement",
      lessonSlug: "lesson-5",
      check: (state) => strongMappingStaged(state),
    },
    {
      id: "scan",
      title: "Save a clean Locksmith scan in C:\\Reports",
      lessonSlug: "lesson-3",
      check: (state) => afterScanSaved(state),
    },
  ],
};
