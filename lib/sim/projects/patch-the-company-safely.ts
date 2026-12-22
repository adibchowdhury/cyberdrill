import { childrenOf, lookup, readContent } from "../fs";
import { ALL_COMPUTERS, wsusClients } from "../wsus";
import { updateServer } from "../machines/update-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const RINGS = ["Test", "Pilot", "Broad"];
export const CUMULATIVE = "KB5099001";
export const FEATURE = "KB5101234";

// Where each reporting PC must land: IT in Test, the warehouse PCs in Pilot, everything else in Broad.
const EXPECTED: Record<string, string> = {
  "IT-PC01": "Test",
  "IT-PC02": "Test",
  "WH-PC01": "Pilot",
  "WH-PC02": "Pilot",
  "WH-PC03": "Pilot",
  "OFF-PC01": "Broad",
  "OFF-PC02": "Broad",
  "LAP-03": "Broad",
};

export function ringsExist(state: MachineState) {
  const groups = state.wsus?.groups ?? [];
  return RINGS.every((ring) => groups.includes(ring));
}

// Every workstation has applied a policy pointing it at HQ-UPD01 and sits in the ring it belongs to.
export function ringsPopulated(state: MachineState) {
  if (!state.wsus || !ringsExist(state)) return false;
  const clients = wsusClients(state).filter((client) => !client.stale);
  return Object.entries(EXPECTED).every(([name, ring]) => clients.some((client) => client.name === name && client.group === ring));
}

// The cumulative update is approved for Test, then Pilot, then Broad, each ring already holding its machines,
// never for All Computers, and the feature update is left alone.
export function rolloutOrdered(state: MachineState) {
  const update = state.wsus?.updates.find((item) => item.kb === CUMULATIVE);
  const feature = state.wsus?.updates.find((item) => item.kb === FEATURE);
  if (!update || !feature || update.declined) return false;
  if (feature.approvals.length > 0) return false;
  if (update.approvals.some((approval) => approval.group.toLowerCase() === ALL_COMPUTERS.toLowerCase())) return false;
  const sequence = RINGS.map((ring) => update.approvals.find((approval) => approval.group === ring));
  if (sequence.some((approval) => !approval || approval.members === 0)) return false;
  const [test, pilot, broad] = sequence;
  return test!.sequence < pilot!.sequence && pilot!.sequence < broad!.sequence;
}

// A saved report in C:\Reports that lists every computer the server knows, including the one that has not reported.
export function reportSaved(state: MachineState) {
  const folder = lookup(state.fs, "C:\\Reports").node;
  if (!folder || folder.type !== "directory") return false;
  const names = wsusClients(state).map((client) => client.name);
  if (names.length < Object.keys(EXPECTED).length + 1) return false;
  return childrenOf(state.fs, folder).some((node) => {
    if (node.type !== "file" || /^(patching-requirements|client-check)/i.test(node.name)) return false;
    const text = (readContent(node) ?? []).join("\n").toUpperCase();
    return names.every((name) => text.includes(name)) && /UNKNOWN/.test(text);
  });
}

export const patchTheCompanySafely: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "enterprise-patch-management",
  slug: "patch-the-company-safely",
  machine: updateServer,
  ticket: {
    id: "INC-2044",
    priority: "High",
    from: "Priya Raman, IT Director",
    title: "Patch the Company Safely",
    request: `Last month's updates broke the shipping app on the warehouse PCs. WSUS is installed on HQ-UPD01 but nothing reports to it yet. Build the patch process there: Test, Pilot and Broad groups, every PC pointed at the server by Group Policy and landing in its ring (the warehouse PCs belong in Pilot), this month's cumulative update approved ring by ring, and a compliance report that shows every machine, including the ones that have gone quiet. My requirements and the check on WH-PC03 are in C:\\Reports.`,
    access: { username: "Administrator", password: updateServer.administratorPassword },
    requirements: [
      "Groups named Test, Pilot and Broad exist on HQ-UPD01",
      "Each PC applies a policy that points it at http://HQ-UPD01:8530 and puts it in the right ring (OU=IT, OU=Warehouse, OU=Office)",
      "KB5099001 approved for Test, then Pilot, then Broad, never for All Computers, and the Windows 11 feature update left unapproved",
      "A monthly compliance report saved in C:\\Reports that lists every computer, including the one that has not reported",
    ],
  },
  tasks: [
    {
      id: "rings",
      title: "Create the Test, Pilot and Broad groups on the WSUS server",
      lessonSlug: "lesson-4",
      check: (state) => ringsExist(state),
    },
    {
      id: "clients",
      title: "Point every PC at HQ-UPD01 with Group Policy and put each in its ring",
      lessonSlug: "lesson-2",
      check: (state) => ringsPopulated(state),
    },
    {
      id: "rollout",
      title: "Approve the cumulative update for Test, then Pilot, then Broad",
      lessonSlug: "lesson-4",
      check: (state) => rolloutOrdered(state),
    },
    {
      id: "report",
      title: "Save a compliance report that includes every computer, even the unknown one",
      lessonSlug: "lesson-5",
      check: (state) => reportSaved(state),
    },
  ],
};


