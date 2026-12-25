import { lookup } from "../fs";
import { defaultPatching, NEEDED_WINDOW_HOURS, TESTED_VERSION } from "../patching";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

const NOTES = `PATCHING NOTES (Priya Raman, IT Director)
We approve updates by hand on a WSUS server and half the laptops are at home, so many never get them. Last month's update left 14 devices behind.
Laptops: 210, Entra joined and managed by Intune. Groups: Laptops-Pilot (10 IT volunteers), Laptops-Broad (the other 200), All-Laptops (all 210).
Wanted: Pilot laptops get each quality update straight away, everyone else a week later, and every update forced in within five days.
Feature updates must stay on the version we have tested: Windows 11 ${TESTED_VERSION}.
31 laptops still point at the old WSUS server.
Servers: 12 Azure VMs tagged PatchGroup=Wave1 (2 test) or Wave2 (10), and 6 on-premises servers not yet in Azure Arc (DC01, DC02, SRV-APP03, SRV-FS01, SRV-SQL01, SRV-PRINT01).
Do not patch both domain controllers in the same window. SRV-APP03 needs about ${NEEDED_WINDOW_HOURS} hours to install its updates.
Assess before scheduling installs.

How the admin centers are stood in for here (none of these are Microsoft cmdlets except Connect-AzConnectedMachine): Get-UpdateRing, New-UpdateRing,
Get-UpdateRingStatus, New-FeatureUpdatePolicy, Get-UpdateSourceReport, Remove-WsusPolicy, Get-UpdateManagerMachine, Set-MachineTag, Start-UpdateAssessment,
Get-UpdateAssessment, New-MaintenanceConfiguration, Get-MaintenanceConfiguration, Get-UpdateFailure, Invoke-UpdateFix.
Fixes for Invoke-UpdateFix: FreeDiskSpace, Restart, DISM, SFC, Retry (by -Device, or by -ErrorCode for every device with the same code).
`;

// HQ-ADM01: an admin workstation for Intune, Azure Update Manager and the update reports. Nothing is configured yet.
export function createPatchAdminPc(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "HQ-ADM01";
  state.env.COMPUTERNAME = "HQ-ADM01";
  state.patching = defaultPatching();
  const root = lookup(state.fs, "C:\\").node!;
  const folder = lookup(state.fs, "C:\\Notes").node ?? child(state, root, "C:\\Notes", "directory");
  child(state, folder, "C:\\Notes\\patching-notes.txt", "file", { content: NOTES });
  return state;
}

export const patchAdminPc = {
  id: "patch-admin-pc",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createPatchAdminPc,
};
