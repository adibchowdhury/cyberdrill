import { deployANewAccessSwitch } from "./deploy-a-new-access-switch";
import { explainASlowFlatNetwork } from "./explain-a-slow-flat-network";
import { assignAddressesToASmallOffice } from "./assign-addresses-to-a-small-office";
import { publishAnInternalServerSafely } from "./publish-an-internal-server-safely";
import { setUpCentralLoggingAndTime } from "./set-up-central-logging-and-time";
import { takeOverAnUndocumentedRouter } from "./take-over-an-undocumented-router";
import { troubleshootLayerByLayer } from "./troubleshoot-layer-by-layer";
import { fixNameResolutionForAnOffice } from "./fix-name-resolution-for-an-office";
import { getANewFloorItsAddresses } from "./get-a-new-floor-its-addresses";
import type { NetworkProject } from "./types";

export const networkProjects: NetworkProject[] = [troubleshootLayerByLayer, explainASlowFlatNetwork, assignAddressesToASmallOffice, fixNameResolutionForAnOffice, getANewFloorItsAddresses, publishAnInternalServerSafely, setUpCentralLoggingAndTime, takeOverAnUndocumentedRouter, deployANewAccessSwitch];

export function findNetworkProject(path: string, module: string, project: string) {
  if (path !== "network-engineering") return null;
  return networkProjects.find((item) => item.module === module && item.slug === project) ?? null;
}
