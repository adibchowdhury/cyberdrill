import { defaultCluster } from "../cluster";
import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const CLUSTER_NODE_HOSTNAME = "HQ-FS01";
export const CLUSTER_NODE_MACHINE_ID = "cluster-node";

// HQ-FS01: the first of two file servers that will form a cluster. The Failover Clustering feature is not installed on
// either node, the second node (HQ-FS02) is reached with -ComputerName, and two shared disks over iSCSI are visible
// to both nodes but not yet in any cluster.
export function createClusterNode(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = CLUSTER_NODE_HOSTNAME;
  state.env.COMPUTERNAME = CLUSTER_NODE_HOSTNAME;
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "192.168.10.21";
  adapter.dns = ["192.168.10.10"];
  adapter.suffix = "corp.local";
  adapter.lease = { ipv4: "192.168.10.21", prefix: 24, gateway: "192.168.10.1", dns: ["192.168.10.10"] };
  state.features.push(
    { name: "Failover-Clustering", displayName: "Failover Clustering", installed: false, depth: 0 },
    { name: "RSAT-Clustering-Mgmt", displayName: "Failover Cluster Management Tools", installed: false, depth: 1 },
    { name: "RSAT-Clustering-PowerShell", displayName: "Failover Cluster Module for Windows PowerShell", installed: false, depth: 1 },
  );
  state.cluster = defaultCluster();
  return state;
}

export const clusterNode = {
  id: CLUSTER_NODE_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createClusterNode,
};
