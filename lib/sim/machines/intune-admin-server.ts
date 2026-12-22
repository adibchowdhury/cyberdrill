import { defaultIntune, HASH_FILE, LOST_DEVICE, ROLLOUT_GROUP, VPN_PRODUCT_CODE } from "../intune";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { lookup } from "../fs";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

const NOTES = `DEVICE MANAGEMENT NOTES (Dev Patel, IT Manager)
Tenant: harborline.onmicrosoft.com. Every user has an Intune licence. Work account sign-in is Microsoft Entra ID.
40 new laptops for sales and finance: the vendor supplied their hardware hashes in C:\\Rollout\\hardware-hashes.csv.
Device groups: Pilot-IT (5 IT staff laptops), ${ROLLOUT_GROUP} (the 40 new laptops), All-Devices.
Wanted on the laptops: BitLocker on, Windows Firewall on, screen lock after 5 minutes. Unencrypted laptops must lose company mail,
but only after people have had time to fix it. Keep the emergency access group out of that rule. Roll out to the pilot group first.
The VPN client is C:\\Source\\VPN\\setup.msi (product code in package-info.txt in the same folder). Package it with IntuneWinAppUtil.exe into C:\\Output.
Tara Lee (${LOST_DEVICE}) left her company laptop in a taxi. It holds customer files and last checked in 2 days ago.

How the admin center is stood in for here (none of these are Microsoft cmdlets): Get-IntuneGroup, Set-IntuneAutoEnrollment, Import-AutopilotDevice,
New-AutopilotProfile, Get-IntuneDevice, New-IntuneConfigProfile, Get-IntuneProfileStatus, New-IntuneCompliancePolicy, Get-IntuneComplianceState,
New-ConditionalAccessPolicy, Set-ConditionalAccessPolicy, Get-ConditionalAccessReport, New-IntuneWin32App, Get-IntuneAppStatus,
Invoke-IntuneDeviceAction, Remove-IntuneDevice, Disable-EntraUser, Revoke-EntraUserSession. 
`;

// HQ-ADM01: an admin workstation signed in to the Intune admin center and Entra ID. Nothing is configured yet.
export function createIntuneAdminServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "HQ-ADM01";
  state.env.COMPUTERNAME = "HQ-ADM01";
  state.intune = defaultIntune();
  const root = lookup(state.fs, "C:\\").node!;
  const folder = (path: string) => lookup(state.fs, path).node ?? child(state, lookup(state.fs, path.slice(0, path.lastIndexOf("\\"))).node ?? root, path, "directory");
  child(state, folder("C:\\Notes"), "C:\\Notes\\intune-notes.txt", "file", { content: NOTES });
  child(state, folder("C:\\Rollout"), HASH_FILE, "file", { content: `Device Serial Number,Windows Product ID,Hardware Hash\n${Array.from({ length: 40 }, (_, index) => `SF-${String(index + 1).padStart(4, "0")},,T0FSQkFHRS1IQVNI`).join("\n")}\n` });
  folder("C:\\Source");
  child(state, folder("C:\\Source\\VPN"), "C:\\Source\\VPN\\setup.msi", "file", { content: "MSI installer for the company VPN client" });
  child(state, lookup(state.fs, "C:\\Source\\VPN").node!, "C:\\Source\\VPN\\package-info.txt", "file", { content: `Company VPN client 4.2\nMSI product code: ${VPN_PRODUCT_CODE}\n` });
  folder("C:\\Output");
  return state;
}

export const intuneAdminServer = {
  id: "intune-admin-server",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createIntuneAdminServer,
};
