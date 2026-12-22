import { hybridSyncServer } from "../machines/hybrid-sync-server";
import { pendingErrors } from "../hybrid";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const STAFF = "OU=Staff,OU=Harborline,DC=harborline,DC=local";
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// Entra Connect is installed and filtered to OU=Staff only (not the whole domain, not the admin or service OUs).
export function scopedToStaff(state: MachineState) {
  const hybrid = state.hybrid;
  return Boolean(hybrid?.installed) && hybrid!.ous.length === 1 && eq(hybrid!.ous[0], STAFF);
}

export function passwordHashWithSso(state: MachineState) {
  return Boolean(state.hybrid?.installed) && state.hybrid!.signIn === "PHS" && state.hybrid!.sso;
}

// Both accounts still exist and no account in OU=Staff would fail to export any more.
export function errorsFixedAtSource(state: MachineState) {
  const users = state.directory?.objects?.users ?? [];
  const both = users.some((user) => user.sam === "ngomez") && users.some((user) => user.sam === "dkhan") && users.some((user) => user.sam === "dkhan2");
  return both && Boolean(state.hybrid?.installed) && pendingErrors(state, [STAFF]).length === 0;
}

// The cloud holds exactly the staff accounts, nothing from the service or admin OUs, and the last sync reported no errors.
export function cloudMatchesStaff(state: MachineState) {
  const hybrid = state.hybrid;
  if (!hybrid?.installed || hybrid.errors.length > 0 || hybrid.needsFull) return false;
  const staff = (state.directory?.objects?.users ?? []).filter((user) => user.parent.toLowerCase() === STAFF.toLowerCase());
  if (staff.length === 0 || hybrid.cloud.length !== staff.length) return false;
  return staff.every((user) => hybrid.cloud.some((entry) => entry.sam === user.sam && eq(entry.upn, user.upn)));
}

export const connectOnPremisesAdToTheCloud: SimProject = {
  path: "windows-administration",
  phase: "cloud-and-hybrid-administration",
  module: "hybrid-identity",
  slug: "connect-on-premises-ad-to-the-cloud",
  machine: hybridSyncServer,
  ticket: {
    id: "REQ-2062",
    priority: "High",
    from: "Priya Raman, IT Director",
    title: "Connect On-Premises AD to the Cloud",
    request: `Sync our existing accounts to the cloud so staff use one identity everywhere. Work on HQ-SYNC01. Only the people in OU=Staff go to the cloud, not service or admin accounts. Cloud sign-in must keep working when the office link is down, and people on office PCs should not be asked again. Expect a couple of accounts to fail on the first sync: fix them in Active Directory, not in the cloud, and sync again. My notes are in C:\\Notes. Tools here: Install-EntraConnect (stands in for the setup wizard), the ADSync cmdlets, Get-ADSyncError and Get-EntraSyncedUser (they stand in for the Synchronization Service Manager and the Entra admin center), Get-AzureADSSOStatus and the Active Directory cmdlets.`,
    access: { username: "Administrator", password: hybridSyncServer.administratorPassword },
    requirements: [
      "Entra Connect Sync is installed on HQ-SYNC01 and filtered to OU=Staff only",
      "Sign-in uses password hash synchronization, with Seamless SSO enabled",
      "The two accounts with sync errors are fixed in Active Directory (neither account is deleted)",
      "A sync has run since the fixes: the cloud has every staff account and no admin or service accounts, and Get-ADSyncError shows none",
    ],
  },
  tasks: [
    { id: "scope", title: "Install Entra Connect filtered to OU=Staff only", lessonSlug: "lesson-2", check: (state) => scopedToStaff(state) },
    { id: "signin", title: "Use password hash synchronization with Seamless SSO", lessonSlug: "lesson-4", check: (state) => passwordHashWithSso(state) },
    { id: "fix", title: "Fix the two accounts with sync errors in Active Directory", lessonSlug: "lesson-5", check: (state) => errorsFixedAtSource(state) },
    { id: "synced", title: "Sync again so the cloud matches OU=Staff with no errors", lessonSlug: "lesson-5", check: (state) => cloudMatchesStaff(state) },
  ],
};
