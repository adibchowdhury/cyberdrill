import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const CLUSTER_NAME = "HQ-CL01";

// HQ-HV01, the first node of HQ-CL01, a two-node Storage Spaces Direct cluster with no witness. A switch reboot cut the
// nodes off from each other, neither held a majority of votes, and the Cluster service stopped on both.
export function createClusterNode(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "HQ-HV01";
  state.env.COMPUTERNAME = "HQ-HV01";
  state.cluster = {
    name: CLUSTER_NAME,
    local: "HQ-HV01",
    running: false,
    nodes: [
      { name: "HQ-HV01", state: "Down" },
      { name: "HQ-HV02", state: "Down" },
    ],
    witness: { type: "None", detail: "" },
    groups: [
      { name: "HQ-APP01", owner: "HQ-HV01" },
      { name: "HQ-SQL01", owner: "HQ-HV02" },
    ],
    volume: { name: "Cluster Disk 1", friendly: "Volume1", owner: "HQ-HV01" },
    repair: 100,
    survivedNodeLoss: false,
    forced: false,
  };
  return state;
}

export const clusterNode = {
  id: "cluster-node",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createClusterNode,
};
