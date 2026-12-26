import { manageLaptopsWithIntune } from "./manage-laptops-with-intune";
import { connectOnPremisesAdToTheCloud } from "./connect-on-premises-ad-to-the-cloud";
import { closeACertificateTemplateHole } from "./close-a-certificate-template-hole";
import { secureAccountsAfterAnAudit } from "./secure-accounts-after-an-audit";
import { addABranchOfficeDomainController } from "./add-a-branch-office-domain-controller";
import { addStorageToAServer } from "./add-storage-to-a-server";
import { automateNewHireSetup } from "./automate-new-hire-setup";
import { automateNightlyMaintenance } from "./automate-nightly-maintenance";
import { buildADepartmentalFileServer } from "./build-a-departmental-file-server";
import { centralizeTheOfficePrinters } from "./centralize-the-office-printers";
import { buildASystemInventoryReport } from "./build-a-system-inventory-report";
import { buildTheCompanysFirstDomain } from "./build-the-company-s-first-domain";
import { installWindowsOnANewWorkstation } from "./install-windows-on-a-new-workstation";
import { chooseTheRightWindowsEdition } from "./choose-the-right-windows-edition";
import { buildAWindowsServer } from "./build-a-windows-server";
import { fixTimeDriftBreakingLogons } from "./fix-time-drift-breaking-logons";
import { fixAServiceThatWillNotStart } from "./fix-a-service-that-will-not-start";
import { fixASettingThroughTheRegistry } from "./fix-a-setting-through-the-registry";
import { configureNetworkingForANewOffice } from "./configure-networking-for-a-new-office";
import { configureAWorkstationToStandard } from "./configure-a-workstation-to-standard";
import { findWhatIsSlowingTheServer } from "./find-what-is-slowing-the-server";
import { fixTheDepartmentFolderPermissions } from "./fix-the-department-folder-permissions";
import { onboardAndOffboardEmployees } from "./onboard-and-offboard-employees";
import { manageServersWithoutLeavingYourDesk } from "./manage-servers-without-leaving-your-desk";
import { organizeADepartmentDrive } from "./organize-a-department-drive";
import { prepareAPcForWindows11 } from "./prepare-a-pc-for-windows-11";
import { restoreConnectivityForADepartment } from "./restore-connectivity-for-a-department";
import { prepareAServerForItsNewRoles } from "./prepare-a-server-for-its-new-roles";
import { recoverFromABadDriverUpdate } from "./recover-from-a-bad-driver-update";
import { setUpSharedFilesAndPrinting } from "./set-up-shared-files-and-printing";
import { rollOutABusinessApplication } from "./roll-out-a-business-application";
import { setUpAccountsOnASharedWorkstation } from "./set-up-accounts-on-a-shared-workstation";
import { standardizeWorkstationsWithGroupPolicy } from "./standardize-workstations-with-group-policy";
import { fixNameResolutionAcrossTheCompany } from "./fix-name-resolution-across-the-company";
import { issueCertificatesForInternalServices } from "./issue-certificates-for-internal-services";
import { setUpDhcpForANewFloor } from "./set-up-dhcp-for-a-new-floor";
import { giveRemoteStaffADesktop } from "./give-remote-staff-a-desktop";
import { hostTheCompanyIntranet } from "./host-the-company-intranet";
import { publishAJeaEndpointForTheHelpDesk } from "./publish-a-jea-endpoint-for-the-help-desk";
import { takeOverAVmwareEnvironment } from "./take-over-a-vmware-environment";

import { makeACriticalServiceHighlyAvailable } from "./make-a-critical-service-highly-available";
import { planAMoveToVirtualServers } from "./plan-a-move-to-virtual-servers";
import { connectServersToSharedStorage } from "./connect-servers-to-shared-storage";
import { imageTwentyNewLaptops } from "./image-twenty-new-laptops";
import { upgradeTheDomainToWindowsServer2025 } from "./upgrade-the-domain-to-windows-server-2025";
import { restoreADeletedFolderAndFixBackups } from "./restore-a-deleted-folder-and-fix-backups";
import { recoverTheForestAfterRansomware } from "./recover-the-forest-after-ransomware";
import { inventoryAndUpdateEveryEndpoint } from "./inventory-and-update-every-endpoint";
import { patchTheCompanySafely } from "./patch-the-company-safely";
import { configureAndVerifyEndpointProtection } from "./configure-and-verify-endpoint-protection";
import { lockDownServerNetworkAccess } from "./lock-down-server-network-access";
import { hardenAServerToABaseline } from "./harden-a-server-to-a-baseline";
import { blockUnapprovedSoftware } from "./block-unapproved-software";
import { enforceLdapSigningWithoutAnOutage } from "./enforce-ldap-signing-without-an-outage";
import type { SimProject } from "./types";

export const projects: SimProject[] = [
  installWindowsOnANewWorkstation,
  chooseTheRightWindowsEdition,
  buildAWindowsServer,
  buildADepartmentalFileServer,
  centralizeTheOfficePrinters,
  setUpAccountsOnASharedWorkstation,
  fixTheDepartmentFolderPermissions,
  organizeADepartmentDrive,
  buildASystemInventoryReport,
  fixAServiceThatWillNotStart,
  addStorageToAServer,
  fixASettingThroughTheRegistry,
  prepareAPcForWindows11,
  automateNightlyMaintenance,
  configureAWorkstationToStandard,
  rollOutABusinessApplication,
  findWhatIsSlowingTheServer,
  configureNetworkingForANewOffice,
  restoreConnectivityForADepartment,
  recoverFromABadDriverUpdate,
  setUpSharedFilesAndPrinting,
  buildTheCompanysFirstDomain,
  onboardAndOffboardEmployees,
  addABranchOfficeDomainController,
  standardizeWorkstationsWithGroupPolicy,
  fixNameResolutionAcrossTheCompany,
  automateNewHireSetup,
  setUpDhcpForANewFloor,
  issueCertificatesForInternalServices,
  fixTimeDriftBreakingLogons,
  manageServersWithoutLeavingYourDesk,
  prepareAServerForItsNewRoles,
  giveRemoteStaffADesktop,
  hostTheCompanyIntranet,
  makeACriticalServiceHighlyAvailable,
  publishAJeaEndpointForTheHelpDesk,
  takeOverAVmwareEnvironment,

  imageTwentyNewLaptops,
  upgradeTheDomainToWindowsServer2025,
  planAMoveToVirtualServers,
  connectServersToSharedStorage,
  restoreADeletedFolderAndFixBackups,
  recoverTheForestAfterRansomware,
  inventoryAndUpdateEveryEndpoint,
  patchTheCompanySafely,
  configureAndVerifyEndpointProtection,
  lockDownServerNetworkAccess,
  hardenAServerToABaseline,
  closeACertificateTemplateHole,
  secureAccountsAfterAnAudit,
  blockUnapprovedSoftware,
  enforceLdapSigningWithoutAnOutage,
  connectOnPremisesAdToTheCloud,
  manageLaptopsWithIntune,
];

export function findSimProject(path: string, phase: string, module: string, slug: string) {
  return projects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}
