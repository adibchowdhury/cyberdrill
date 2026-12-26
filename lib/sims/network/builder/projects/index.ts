import { acquiredCompanyOverlapsOur102000 } from "./acquired-company-overlaps-our-10-20-0-0-16";
import { bringUpOspfAcrossThreeSites } from "./bring-up-ospf-across-three-sites";
import { chooseARoutingProtocol } from "./choose-a-routing-protocol";
import { connectASmallBranchWithStaticRoutes } from "./connect-a-small-branch-with-static-routes";
import { connectSwitchesAcrossFloors } from "./connect-switches-across-floors";
import { connectToTwoInternetProviders } from "./connect-to-two-internet-providers";
import { diagnoseAWebsiteThatWillNotLoad } from "./diagnose-a-website-that-will-not-load";
import { doubleTheUplinkCapacity } from "./double-the-uplink-capacity";
import { lockDownTheAccessLayer } from "./lock-down-the-access-layer";
import { documentWhatTheFirewallMustAllow } from "./document-what-the-firewall-must-allow";
import { takeOverAnInheritedEigrpNetwork } from "./take-over-an-inherited-eigrp-network";
import { letDepartmentsReachSharedServers } from "./let-departments-reach-shared-servers";
import { mergeTwoNetworksAfterAnAcquisition } from "./merge-two-networks-after-an-acquisition";
import { mapHowDataMovesInAnOffice } from "./map-how-data-moves-in-an-office";
import { planIpv6ForABranchOffice } from "./plan-ipv6-for-a-branch-office";
import { scaleOspfForALargerCompany } from "./scale-ospf-for-a-larger-company";
import { separateDepartmentsWithVlans } from "./separate-departments-with-vlans";
import { stopANetworkMeltdown } from "./stop-a-network-meltdown";
import { subnetAGrowingCompany } from "./subnet-a-growing-company";
import { wireANewOfficeFloor } from "./wire-a-new-office-floor";
import type { BuilderProject } from "./types";

export const builderProjects: BuilderProject[] = [mapHowDataMovesInAnOffice, subnetAGrowingCompany, wireANewOfficeFloor, separateDepartmentsWithVlans, planIpv6ForABranchOffice, diagnoseAWebsiteThatWillNotLoad, stopANetworkMeltdown, connectSwitchesAcrossFloors, lockDownTheAccessLayer, doubleTheUplinkCapacity, chooseARoutingProtocol, documentWhatTheFirewallMustAllow, bringUpOspfAcrossThreeSites, letDepartmentsReachSharedServers, takeOverAnInheritedEigrpNetwork, connectASmallBranchWithStaticRoutes, connectToTwoInternetProviders, mergeTwoNetworksAfterAnAcquisition, scaleOspfForALargerCompany, acquiredCompanyOverlapsOur102000];

export function findBuilderProject(path: string, module: string, project: string) {
  if (path !== "network-engineering") return null;
  return builderProjects.find((item) => item.module === module && item.slug === project) ?? null;
}
