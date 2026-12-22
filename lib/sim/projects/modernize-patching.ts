import { patchAdminPc } from "../machines/patch-admin-pc";
import { ALL_LAPTOPS, BROAD, configsFor, openFailures, PILOT, TESTED_VERSION } from "../patching";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

// Two rings, one for the pilot volunteers (no deferral) and one for everyone else (7 days), both with a 5-day deadline, and
// nothing covers the same group twice.
export function ringsReady(state: MachineState) {
  const rings = state.patching?.rings ?? [];
  if (rings.length !== 2) return false;
  const pilot = rings.find((ring) => ring.group === PILOT);
  const broad = rings.find((ring) => ring.group === BROAD);
  return Boolean(pilot && broad && pilot.deferralDays === 0 && broad.deferralDays === 7 && pilot.deadlineDays === 5 && broad.deadlineDays === 5);
}

// Feature updates are pinned to the tested version for every laptop, not held back by a long quality deferral.
export function featurePinned(state: MachineState) {
  const patching = state.patching;
  if (!patching) return false;
  const covered = new Set(patching.featurePolicies.filter((policy) => policy.version === TESTED_VERSION).flatMap((policy) => (policy.groups.includes(ALL_LAPTOPS) ? [PILOT, BROAD] : policy.groups)));
  return covered.has(PILOT) && covered.has(BROAD) && patching.featurePolicies.every((policy) => policy.version === TESTED_VERSION);
}

export function wsusCleared(state: MachineState) {
  return Boolean(state.patching) && state.patching!.wsusDevices === 0 && ringsReady(state);
}

// Every server is managed, assessed, covered by exactly one maintenance configuration, the two domain controllers patch in
// different windows, and SRV-APP03's window is long enough.
export function serversScheduled(state: MachineState) {
  const patching = state.patching;
  if (!patching || !patching.assessed) return false;
  const byName = (name: string) => patching.servers.find((machine) => machine.name === name)!;
  const covering = (name: string) => configsFor(patching, byName(name));
  if (!patching.servers.every((machine) => machine.arc && covering(machine.name).length === 1)) return false;
  const [dc1, dc2] = [covering("DC01")[0], covering("DC02")[0]];
  const sameWindow = dc1.day === dc2.day && dc1.start === dc2.start;
  const longEnough = patching.servers.every((machine) => covering(machine.name)[0].durationHours >= machine.patchHours);
  return !sameWindow && longEnough;
}

export function failuresFixed(state: MachineState) {
  return Boolean(state.patching) && openFailures(state.patching!).length === 0;
}

export const modernizePatching: SimProject = {
  path: "windows-administration",
  phase: "cloud-and-hybrid-administration",
  module: "modern-update-management",
  slug: "modernize-patching",
  machine: patchAdminPc,
  ticket: {
    id: "REQ-2070",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Modernize Patching",
    request: `Replace manual WSUS approvals with cloud-managed update rings and reporting. Work on HQ-ADM01, which stands in for the Intune admin center, Azure Update Manager and the update reports. The ten pilot laptops get each quality update straight away, everyone else a week later, and every update is forced in within five days. Feature updates stay on the version we have tested. 31 laptops still use the old WSUS policy. Servers need their own schedule, and I do not want both domain controllers in the same window. Last month's update left 14 devices behind: find out why and fix them. My notes are in C:\\Notes.`,
    access: { username: "Administrator", password: patchAdminPc.administratorPassword },
    requirements: [
      `Two update rings: ${PILOT} with a 0-day quality deferral and ${BROAD} with 7 days, both with a 5-day deadline`,
      `Feature updates pinned to ${TESTED_VERSION} for all laptops`,
      "The old WSUS policy is removed so the rings apply to every laptop",
      "All 18 servers are managed (Arc-enable the on-premises ones), assessed, and in a maintenance configuration by PatchGroup tag, with the domain controllers in different windows",
      "The 14 failed devices are fixed at the cause (disk space, component store, maintenance window length) and the failure report is empty",
    ],
  },
  tasks: [
    { id: "rings", title: "Create the pilot and broad update rings with a 5-day deadline", lessonSlug: "lesson-4", check: (state) => ringsReady(state) },
    { id: "feature", title: "Pin feature updates to the tested version", lessonSlug: "lesson-1", check: (state) => featurePinned(state) },
    { id: "wsus", title: "Remove the old WSUS policy from the 31 laptops", lessonSlug: "lesson-1", check: (state) => wsusCleared(state) },
    { id: "servers", title: "Arc-enable, assess and schedule the servers, domain controllers apart", lessonSlug: "lesson-3", check: (state) => serversScheduled(state) },
    { id: "failures", title: "Fix the failed updates at their cause and empty the report", lessonSlug: "lesson-5", check: (state) => failuresFixed(state) },
  ],
};
