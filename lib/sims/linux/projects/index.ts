import { createMachine } from "../engine";
import type { MachineState } from "../types";
import { fixABrokenConfigurationFile } from "./fix-a-broken-configuration-file";
import { gatherASystemFactSheet } from "./gather-a-system-fact-sheet";
import { mapTheServerDirectoryLayout } from "./map-the-server-directory-layout";
import { findTheNoisiestHostsInALog } from "./find-the-noisiest-hosts-in-a-log";
import { organiseASharedProjectFolder } from "./organise-a-shared-project-folder";
import { learnAnUnfamiliarToolFromItsDocumentation } from "./learn-an-unfamiliar-tool-from-its-documentation";
import { onboardAndOffboardStaffAccounts } from "./onboard-and-offboard-staff-accounts";
import { investigateFailedLoginsAndControlLogGrowth } from "./investigate-failed-logins-and-control-log-growth";
import { buildACollaborationFolderWithInheritance } from "./build-a-collaboration-folder-with-inheritance";
import { secureASharedTeamDirectory } from "./secure-a-shared-team-directory";
import { installAndMaintainTheWebStack } from "./install-and-maintain-the-web-stack";
import { delegateLimitedAdminRightsToSupportStaff } from "./delegate-limited-admin-rights-to-support-staff";
import { stopARunawayProcess } from "./stop-a-runaway-process";
import { runAnInternalAppAsAService } from "./run-an-internal-app-as-a-service";
import { automateANightlyCleanupAndReport } from "./automate-a-nightly-cleanup-and-report";
import { addADataDiskToAServer } from "./add-a-data-disk-to-a-server";
import { stopThePayrollApiFromRestartingEvery30Seconds } from "./stop-the-payroll-api-from-restarting-every-30-seconds";
import { growAFullVolumeWithoutDowntime } from "./grow-a-full-volume-without-downtime";
import { pickADistributionForASmallOfficeServer } from "./pick-a-distribution-for-a-small-office-server";
import { mountTheNewDataDiskPermanently } from "./mount-the-new-data-disk-permanently";
import { recoverNfsClientsThatHangOnLs } from "./recover-nfs-clients-that-hang-on-ls";
import { standUpATrainingLabVm } from "./stand-up-a-training-lab-vm";
import { diagnoseAMisbehavingNetworkCard } from "./diagnose-a-misbehaving-network-card";
import { giveAServerAStaticAddress } from "./give-a-server-a-static-address";
import { setUpAndProveANightlyBackup } from "./set-up-and-prove-a-nightly-backup";
import { recoverFromAFailedDiskInAMirror } from "./recover-from-a-failed-disk-in-a-mirror";
import { recoverAServerThatWillNotBootToMultiUser } from "./recover-a-server-that-will-not-boot-to-multi-user";
import { captureEvidenceFromAServerThatWillNotBootAfterPatching } from "./capture-evidence-from-a-server-that-will-not-boot-after-patching";
import { openOnlyWhatTheWebServerNeeds } from "./open-only-what-the-web-server-needs";
import { fixClockDriftAcrossServers } from "./fix-clock-drift-across-servers";
import { findWhatFilledTheDisk } from "./find-what-filled-the-disk";
import { shareAFolderWithMixedClients } from "./share-a-folder-with-mixed-clients";
import { fixAnApplicationThatCannotResolveAName } from "./fix-an-application-that-cannot-resolve-a-name";
import { hardenAFreshServerToABaseline } from "./harden-a-fresh-server-to-a-baseline";
import { moveSshToKeyOnlyAccess } from "./move-ssh-to-key-only-access";
import { enableSecureRemoteAccess } from "./enable-secure-remote-access";
import type { LinuxProject } from "./types";

export const linuxProjects: LinuxProject[] = [gatherASystemFactSheet, mapTheServerDirectoryLayout, organiseASharedProjectFolder, learnAnUnfamiliarToolFromItsDocumentation, fixABrokenConfigurationFile, findTheNoisiestHostsInALog, onboardAndOffboardStaffAccounts, secureASharedTeamDirectory, installAndMaintainTheWebStack, buildACollaborationFolderWithInheritance, delegateLimitedAdminRightsToSupportStaff, stopARunawayProcess, runAnInternalAppAsAService, investigateFailedLoginsAndControlLogGrowth, automateANightlyCleanupAndReport, addADataDiskToAServer, stopThePayrollApiFromRestartingEvery30Seconds, growAFullVolumeWithoutDowntime, pickADistributionForASmallOfficeServer, mountTheNewDataDiskPermanently, recoverNfsClientsThatHangOnLs, standUpATrainingLabVm, diagnoseAMisbehavingNetworkCard, setUpAndProveANightlyBackup, giveAServerAStaticAddress, recoverFromAFailedDiskInAMirror, recoverAServerThatWillNotBootToMultiUser, openOnlyWhatTheWebServerNeeds, captureEvidenceFromAServerThatWillNotBootAfterPatching, fixClockDriftAcrossServers, findWhatFilledTheDisk, shareAFolderWithMixedClients, fixAnApplicationThatCannotResolveAName, hardenAFreshServerToABaseline, moveSshToKeyOnlyAccess, enableSecureRemoteAccess];

export function findLinuxProject(path: string, module: string, project: string) {
  if (path !== "linux-administration") return null;
  return linuxProjects.find((item) => item.module === module && item.slug === project) ?? null;
}

/** A fresh machine for a project, with the files that project starts with. */
export function startingMachine(project: LinuxProject | null): MachineState {
  const state = createMachine();
  project?.seed?.(state);
  return state;
}
