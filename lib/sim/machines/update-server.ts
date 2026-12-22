import { lookup } from "../fs";
import { DEFAULT_GPO_TIME, emptyGpoState, newGpo } from "../grouppolicy";
import type { GpoSetting, MachineState } from "../types";
import { child } from "./file-server";
import { WORKSTATIONS_OU } from "./workstation-policy-server";
import { createStaffDomainController } from "./staff-domain-controller";
import { windowsServer2025 } from "./windows-server-2025";

export const IT_OU = `OU=IT,${WORKSTATIONS_OU}`;
export const WAREHOUSE_OU = `OU=Warehouse,${WORKSTATIONS_OU}`;
export const OFFICE_OU = `OU=Office,${WORKSTATIONS_OU}`;
const BASE = "DC=harborline,DC=local";

const REQUIREMENTS = `PATCHING REQUIREMENTS (Priya Raman, IT Director)
WSUS server: HQ-UPD01 (port 8530)
Rings: Test (IT staff PCs), Pilot (the warehouse PCs that run the shipping app), Broad (everyone else)
Approval order for every cumulative update: Test, then Pilot, then Broad. Never approve to All Computers.
The feature update to Windows 11 26H2 stays unapproved until the warehouse app has been tested on it.
A compliance report every month, covering every machine, not only the ones that checked in.
`;

const CLIENT_NOTE = `CLIENT CHECK ON WH-PC03 (a warehouse PC)
gpresult /r /scope computer shows: no Windows Update policy applied.
HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate: key not found.
The PC downloads updates straight from Microsoft, so it is not in the WSUS console at all.
Machines in OU=IT, OU=Warehouse and OU=Office under OU=Workstations:
  IT-PC01, IT-PC02 (IT)   WH-PC01, WH-PC02, WH-PC03 (Warehouse)   OFF-PC01, OFF-PC02, LAP-03 (Office)
LAP-07 is a laptop that last reported to WSUS in October and has not been seen since.
`;

const setting = (side: GpoSetting["side"], key: string, name: string, type: string, value: string): GpoSetting => ({ side, kind: "policy", key, name, type, value });

// HQ-UPD01, the update server: WSUS is installed and synchronised with three updates in its catalog, and no computers
// report to it. Group Policy Management is available, with eight workstations in three OUs under OU=Workstations.
export function createUpdateServer(): MachineState {
  const state = createStaffDomainController();
  state.hostname = "HQ-UPD01";
  state.env.COMPUTERNAME = "HQ-UPD01";
  const directory = state.directory!;
  directory.objects!.ous.push(WORKSTATIONS_OU, IT_OU, WAREHOUSE_OU, OFFICE_OU);
  const gpo = emptyGpoState();
  gpo.gpos.push(
    newGpo("Default Domain Policy", DEFAULT_GPO_TIME, [setting("computer", "Security Settings\\Account Policies", "MinimumPasswordLength", "DWord", "8")]),
    newGpo("Standard Workstation Settings", DEFAULT_GPO_TIME, [setting("computer", "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Personalization", "NoLockScreen", "DWord", "1")]),
  );
  gpo.links.push(
    { gpo: "Default Domain Policy", target: BASE, enabled: true, enforced: false, order: 1 },
    { gpo: "Standard Workstation Settings", target: WORKSTATIONS_OU, enabled: true, enforced: false, order: 1 },
  );
  const add = (name: string, ou: string) => gpo.computers.push({ name, dn: `CN=${name},${ou}`, user: "", snapshot: null });
  add("IT-PC01", IT_OU);
  add("IT-PC02", IT_OU);
  add("WH-PC01", WAREHOUSE_OU);
  add("WH-PC02", WAREHOUSE_OU);
  add("WH-PC03", WAREHOUSE_OU);
  add("OFF-PC01", OFFICE_OU);
  add("OFF-PC02", OFFICE_OU);
  add("LAP-03", OFFICE_OU);
  state.gpo = gpo;
  state.wsus = {
    targetingMode: "Server",
    groups: [],
    assigned: {},
    nextApproval: 0,
    vars: {},
    pendingMode: {},
    stale: [{ name: "LAP-07", ip: "10.20.30.91", lastReported: "10/14/2026 9:12:45 AM", daysAgo: 69 }],
    updates: [
      { kb: "KB5099001", title: "2026-12 Cumulative Update for Windows 11 and Windows Server 2025", classification: "Security Updates", declined: false, approvals: [] },
      { kb: "KB2267602", title: "Security Intelligence Update for Microsoft Defender Antivirus", classification: "Definition Updates", declined: false, approvals: [] },
      { kb: "KB5101234", title: "Feature update to Windows 11, version 26H2", classification: "Upgrades", declined: false, approvals: [] },
    ],
  };
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const folder = child(state, root, "C:\\Reports", "directory");
    child(state, folder, "C:\\Reports\\patching-requirements.txt", "file", { content: REQUIREMENTS });
    child(state, folder, "C:\\Reports\\client-check-wh-pc03.txt", "file", { content: CLIENT_NOTE });
  }
  return state;
}

export const updateServer = {
  id: "update-server",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createUpdateServer,
};
