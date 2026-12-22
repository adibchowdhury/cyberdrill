import { connectSwitchesAcrossFloors } from "./connect-switches-across-floors";
import { diagnoseAWebsiteThatWillNotLoad } from "./diagnose-a-website-that-will-not-load";
import { explainWhyTrafficTakesTheWrongPath } from "./explain-why-traffic-takes-the-wrong-path";
import { lockDownTheAccessLayer } from "./lock-down-the-access-layer";
import { mapHowDataMovesInAnOffice } from "./map-how-data-moves-in-an-office";
import { planIpv6ForABranchOffice } from "./plan-ipv6-for-a-branch-office";
import { separateDepartmentsWithVlans } from "./separate-departments-with-vlans";
import { stopANetworkMeltdown } from "./stop-a-network-meltdown";
import { subnetAGrowingCompany } from "./subnet-a-growing-company";
import { wireANewOfficeFloor } from "./wire-a-new-office-floor";
import type { BuilderProject } from "./types";

export const builderProjects: BuilderProject[] = [mapHowDataMovesInAnOffice, subnetAGrowingCompany, wireANewOfficeFloor, separateDepartmentsWithVlans, planIpv6ForABranchOffice, diagnoseAWebsiteThatWillNotLoad, stopANetworkMeltdown, connectSwitchesAcrossFloors, lockDownTheAccessLayer, explainWhyTrafficTakesTheWrongPath];

export function findBuilderProject(path: string, module: string, project: string) {
  if (path !== "network-engineering") return null;
  return builderProjects.find((item) => item.module === module && item.slug === project) ?? null;
}
