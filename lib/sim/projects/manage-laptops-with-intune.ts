import { intuneAdminServer } from "../machines/intune-admin-server";
import { appStatus, conflictsOn, EMERGENCY_GROUP, LOST_DEVICE, LOST_USER, NEW_LAPTOPS, PILOT_GROUP, ROLLOUT_GROUP, VPN_PRODUCT_CODE } from "../intune";
import type { IntuneState, MachineState } from "../types";
import type { SimProject } from "./types";

const kindOf = (intune: IntuneState, group: string) => intune.groups.find((item) => item.name === group)?.kind;

// New laptops are registered with Autopilot and a deployment profile is assigned to their group, without turning automatic
// enrollment on for everyone.
export function autopilotReady(state: MachineState) {
  const intune = state.intune;
  if (!intune) return false;
  return intune.autopilotImported >= NEW_LAPTOPS && intune.autopilotProfiles.some((item) => item.group === ROLLOUT_GROUP) && intune.autoEnroll !== "All" && intune.devices.filter((device) => device.name.startsWith("SF-LT")).length === NEW_LAPTOPS;
}

// One profile sets BitLocker, firewall and a screen lock of five minutes or less, it reached only the pilot devices (a
// device group, not a user group), nothing conflicts, and the learner read the status.
export function profilePiloted(state: MachineState) {
  const intune = state.intune;
  if (!intune || intune.profiles.length === 0) return false;
  const good = intune.profiles.filter((profile) => /^on$/i.test(profile.settings.BitLocker ?? "") && /^on$/i.test(profile.settings.Firewall ?? "") && Number(profile.settings.ScreenLockMinutes) >= 1 && Number(profile.settings.ScreenLockMinutes) <= 5);
  if (good.length === 0) return false;
  const onlyPilot = intune.profiles.every((profile) => profile.assignedTo.every((group) => group === PILOT_GROUP && kindOf(intune, group) === "Device"));
  const clean = intune.devices.every((device) => conflictsOn(intune, device.name).length === 0);
  return onlyPilot && clean && good.some((profile) => profile.statusRead && profile.assignedTo.includes(PILOT_GROUP));
}

export function complianceReady(state: MachineState) {
  return Boolean(state.intune?.compliance.some((policy) => policy.bitlocker && policy.secureBoot && policy.minBuild >= 26100 && policy.graceDays >= 1 && policy.assignedTo.includes(ROLLOUT_GROUP)));
}

// Conditional Access requires a compliant device, is on, was read in report-only mode first, came after a compliance policy
// existed, and leaves the emergency access accounts out.
export function accessEnforced(state: MachineState) {
  return Boolean(state.intune?.access.some((policy) => policy.requireCompliant && policy.state === "On" && policy.wasReportOnly && policy.hadCompliance && policy.exclude.includes(EMERGENCY_GROUP)));
}

export function vpnDeployed(state: MachineState) {
  const intune = state.intune;
  const app = intune?.apps.find((item) => /vpn/i.test(item.name));
  if (!intune || !app) return false;
  const rows = appStatus(intune, app.name);
  return app.intent === "Required" && /^msiexec(\.exe)?\s+\/x\s+/i.test(app.uninstall.trim()) && app.productCode.toUpperCase() === VPN_PRODUCT_CODE && app.assignedTo.length === 1 && app.assignedTo[0] === PILOT_GROUP && rows.length > 0 && rows.every((row) => row.status === "Installed");
}

// The lost laptop was wiped (not just retired), its record is still there, and the user cannot sign in or use old sessions.
export function lostLaptopHandled(state: MachineState) {
  const intune = state.intune;
  const device = intune?.devices.find((item) => item.name === LOST_DEVICE);
  const user = intune?.users.find((item) => item.upn === LOST_USER);
  return Boolean(device?.actions.some((item) => item.action === "Wipe") && user && !user.enabled && user.sessionsRevoked);
}

export const manageLaptopsWithIntune: SimProject = {
  path: "windows-administration",
  phase: "cloud-and-hybrid-administration",
  module: "microsoft-intune",
  slug: "manage-laptops-with-intune",
  machine: intuneAdminServer,
  ticket: {
    id: "REQ-2064",
    priority: "Normal",
    from: "Dev Patel, IT Manager",
    title: "Manage Laptops With Intune",
    request: `Bring the company laptops under cloud management and enforce compliance. Forty new laptops are going to sales and finance, and one has just been reported lost. Work on HQ-ADM01 (it stands in for the Intune admin center and Entra ID). The new laptops must arrive at the desk and be ready after the user signs in, with nobody from IT touching them. Roll the settings and the VPN client out to the ${PILOT_GROUP} group first. Unencrypted laptops must lose company mail, but only after people have had time to fix them, and the emergency access group stays out of the rule. Tara's laptop (${LOST_DEVICE}) holds customer files. My notes are in C:\\Notes and the vendor's hashes are in C:\\Rollout.`,
    access: { username: "Administrator", password: intuneAdminServer.administratorPassword },
    requirements: [
      `The 40 new laptops are registered with Windows Autopilot and a deployment profile is assigned to ${ROLLOUT_GROUP}; automatic enrollment is not turned on for everyone`,
      `One configuration profile sets BitLocker on, the firewall on and a screen lock of 5 minutes, goes to ${PILOT_GROUP} only, and its status has been read`,
      `A compliance policy requires BitLocker, Secure Boot and a minimum build (26100) with a grace period, assigned to ${ROLLOUT_GROUP}`,
      "A Conditional Access policy requires a compliant device, was read in report-only mode first, is switched on after the compliance policy exists, and excludes the emergency access group",
      `The VPN client is packaged, installed with msiexec, detected by its product code, and Required on ${PILOT_GROUP} only: every pilot laptop shows Installed`,
      `${LOST_DEVICE} is wiped with its record kept, and Tara's sign-in is disabled and her sessions revoked`,
    ],
  },
  tasks: [
    { id: "enroll", title: "Register the 40 laptops with Autopilot and assign a deployment profile", lessonSlug: "lesson-1", check: (state) => autopilotReady(state) },
    { id: "profile", title: "Pilot the BitLocker, firewall and screen lock profile and read its status", lessonSlug: "lesson-2", check: (state) => profilePiloted(state) },
    { id: "compliance", title: "Create the compliance policy with a grace period", lessonSlug: "lesson-3", check: (state) => complianceReady(state) },
    { id: "access", title: "Report-only first, then require a compliant device for Microsoft 365", lessonSlug: "lesson-3", check: (state) => accessEnforced(state) },
    { id: "app", title: "Package and deploy the VPN client to the pilot group", lessonSlug: "lesson-4", check: (state) => vpnDeployed(state) },
    { id: "lost", title: "Wipe the lost laptop and cut off Tara's sign-in", lessonSlug: "lesson-5", check: (state) => lostLaptopHandled(state) },
  ],
};
