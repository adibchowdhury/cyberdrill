import { explainASuspiciousConnection } from "./explain-a-suspicious-connection";
import { checkAFileDownloadIsGenuine } from "../download/project";
import type { DownloadProject } from "../download/types";
import { fixWeakSignInPractices } from "../access/project";
import type { AccessProject } from "../access/types";
import { explainSecurityToANewHire as officeBriefing } from "../office/project";
import { explainSecurityToANewHire } from "../briefing/project";
import type { BriefingProject } from "../briefing/types";
import { mapAnAttackForTheBoard } from "../attack-map/project";
import type { AttackMapProject } from "../attack-map/types";
import { reviewANewLaptopBuild } from "../image/project";
import type { ImageProject } from "../image/types";
import { hardenAWindowsWorkstation } from "../harden/project";
import type { HardenProject } from "../harden/types";
import { secureANewLinuxServer } from "../linuxharden/project";
import type { LinuxHardenProject } from "../linuxharden/types";
import { reviewAFirewallRuleSet } from "../firewall-review/project";
import type { FirewallProject } from "../firewall-review/types";
import { turnOnUsefulEndpointLogs } from "../logging/project";
import type { LoggingProject } from "../logging/types";
import { investigateAReportedPhish } from "../phish/project";
import type { PhishProject } from "../phish/types";
import { investigateRepeatedSshFailures } from "../soc/project";
import type { SocProject } from "../soc/types";
import { briefTheTeamOnRansomware } from "../soc/ransomware";
import { triageAnEndpointAlert } from "../soc/edr";
import { analyseASuspiciousCapture } from "../soc/capture";
import { traceTheProcessTreeFromAMacroAlert } from "../soc/macro";
import { answerFiveQuestionsFromTheLogs } from "../soc/five-questions";
import { prepareForATrafficFlood } from "../soc/flood-shop";
import { onboardALogSourceToTheSiem } from "../soc/hr-onboarding";
import { investigateFailedLogons } from "../soc/failed-logons";
import { useAThreatReport } from "../soc/threat-report";
import { convertASigmaRuleAndProveItFires } from "../soc/sigma";
import { findTheBeaconInTheZeekLogs } from "../soc/zeek";
import { placeAndTuneAnIds } from "../soc/ids";
import { reviewOfficePhysicalSecurity } from "../physical/project";
import type { PhysicalProject } from "../physical/types";
import { buildASafePracticeLab } from "../lab/project";
import type { LabProject } from "../lab/types";
import { chooseAFrameworkForASmallFirm } from "../programme/project";
import type { ProgrammeProject } from "../programme/types";
import { stopConfigurationDrift } from "../drift/project";
import type { DriftProject } from "../drift/types";
import { segmentAFlatNetwork } from "../segment/project";
import type { SegmentProject } from "../segment/types";
import { writeABYODAndUsbPolicy } from "../byod/project";
import { secureTheOfficeWiFi } from "../wifi/project";
import type { WifiProject } from "../wifi/types";
import type { ByodProject } from "../byod/types";
import { fixGapsInOurLogging } from "../logreview/project";
import type { LogReviewProject } from "../logreview/types";
import { retireInsecureProtocols } from "../protocols/project";
import type { ProtocolsProject } from "../protocols/types";
import { fixEdrCoverageGapsAndExclusions } from "../edr/project";
import type { EdrProject } from "../edr/types";
import type { CyberProject } from "../types";

const projects: CyberProject[] = [explainASuspiciousConnection];
const downloadProjects: DownloadProject[] = [checkAFileDownloadIsGenuine];
const accessProjects: AccessProject[] = [fixWeakSignInPractices];
const briefingProjects: BriefingProject[] = [explainSecurityToANewHire];
const attackMapProjects: AttackMapProject[] = [mapAnAttackForTheBoard];
const imageProjects: ImageProject[] = [reviewANewLaptopBuild];
const hardenProjects: HardenProject[] = [hardenAWindowsWorkstation];
const linuxHardenProjects: LinuxHardenProject[] = [secureANewLinuxServer];
const firewallProjects: FirewallProject[] = [reviewAFirewallRuleSet];
const loggingProjects: LoggingProject[] = [turnOnUsefulEndpointLogs];
const phishProjects: PhishProject[] = [investigateAReportedPhish];
const socProjects: SocProject[] = [investigateRepeatedSshFailures, briefTheTeamOnRansomware, triageAnEndpointAlert, findTheBeaconInTheZeekLogs, analyseASuspiciousCapture, placeAndTuneAnIds, traceTheProcessTreeFromAMacroAlert, answerFiveQuestionsFromTheLogs, investigateFailedLogons, onboardALogSourceToTheSiem, prepareForATrafficFlood, useAThreatReport, convertASigmaRuleAndProveItFires];
const labProjects: LabProject[] = [buildASafePracticeLab];
const programmeProjects: ProgrammeProject[] = [chooseAFrameworkForASmallFirm];
const driftProjects: DriftProject[] = [stopConfigurationDrift];
const segmentProjects: SegmentProject[] = [segmentAFlatNetwork];
const byodProjects: ByodProject[] = [writeABYODAndUsbPolicy];
const wifiProjects: WifiProject[] = [secureTheOfficeWiFi];
const logReviewProjects: LogReviewProject[] = [fixGapsInOurLogging];
const protocolsProjects: ProtocolsProject[] = [retireInsecureProtocols];
const edrProjects: EdrProject[] = [fixEdrCoverageGapsAndExclusions];
const physicalProjects: PhysicalProject[] = [reviewOfficePhysicalSecurity];

export function findCyberProject(path: string, phase: string, module: string, slug: string) {
  return projects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findDownloadProject(path: string, phase: string, module: string, slug: string) {
  return downloadProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findAccessProject(path: string, phase: string, module: string, slug: string) {
  return accessProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findOfficeProject(path: string, phase: string, module: string, slug: string) {
  return officeBriefing.path === path && officeBriefing.phase === phase && officeBriefing.module === module && officeBriefing.slug === slug ? officeBriefing : null;
}

export function findBriefingProject(path: string, phase: string, module: string, slug: string) {
  return briefingProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findAttackMapProject(path: string, phase: string, module: string, slug: string) {
  return attackMapProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findImageProject(path: string, phase: string, module: string, slug: string) {
  return imageProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findHardenProject(path: string, phase: string, module: string, slug: string) {
  return hardenProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findLinuxHardenProject(path: string, phase: string, module: string, slug: string) {
  return linuxHardenProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findFirewallProject(path: string, phase: string, module: string, slug: string) {
  return firewallProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findLoggingProject(path: string, phase: string, module: string, slug: string) {
  return loggingProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findPhishProject(path: string, phase: string, module: string, slug: string) {
  return phishProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findSocProject(path: string, phase: string, module: string, slug: string) {
  return socProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findPhysicalProject(path: string, phase: string, module: string, slug: string) {
  return physicalProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findLabProject(path: string, phase: string, module: string, slug: string) {
  return labProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findProgrammeProject(path: string, phase: string, module: string, slug: string) {
  return programmeProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findDriftProject(path: string, phase: string, module: string, slug: string) {
  return driftProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findSegmentProject(path: string, phase: string, module: string, slug: string) {
  return segmentProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findWifiProject(path: string, phase: string, module: string, slug: string) {
  return wifiProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findByodProject(path: string, phase: string, module: string, slug: string) {
  return byodProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findLogReviewProject(path: string, phase: string, module: string, slug: string) {
  return logReviewProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findProtocolsProject(path: string, phase: string, module: string, slug: string) {
  return protocolsProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findEdrProject(path: string, phase: string, module: string, slug: string) {
  return edrProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

/** True when the Cybersecurity simulator has a working project for this module. */
export function hasCyberProject(path: string, phase: string, module: string, slug: string) {
  return findCyberProject(path, phase, module, slug) !== null || findDownloadProject(path, phase, module, slug) !== null || findAccessProject(path, phase, module, slug) !== null || findOfficeProject(path, phase, module, slug) !== null || findBriefingProject(path, phase, module, slug) !== null || findAttackMapProject(path, phase, module, slug) !== null || findImageProject(path, phase, module, slug) !== null || findHardenProject(path, phase, module, slug) !== null || findLinuxHardenProject(path, phase, module, slug) !== null || findFirewallProject(path, phase, module, slug) !== null || findLoggingProject(path, phase, module, slug) !== null || findPhishProject(path, phase, module, slug) !== null || findSocProject(path, phase, module, slug) !== null || findLabProject(path, phase, module, slug) !== null || findProgrammeProject(path, phase, module, slug) !== null || findDriftProject(path, phase, module, slug) !== null || findSegmentProject(path, phase, module, slug) !== null || findByodProject(path, phase, module, slug) !== null || findWifiProject(path, phase, module, slug) !== null || findProtocolsProject(path, phase, module, slug) !== null || findLogReviewProject(path, phase, module, slug) !== null || findPhysicalProject(path, phase, module, slug) !== null || findEdrProject(path, phase, module, slug) !== null;
}
