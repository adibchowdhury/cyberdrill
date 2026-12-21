import { clusterNode } from "../machines/cluster-node";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const NODES = ["HQ-FS01", "HQ-FS02"];

function featuresOk(state: MachineState) {
  const local = state.features.some((feature) => eq(feature.name, "Failover-Clustering") && feature.installed) && state.features.some((feature) => eq(feature.name, "RSAT-Clustering-PowerShell") && feature.installed);
  return local && Boolean(state.cluster?.peer.featureInstalled);
}

// Validation was run on both nodes and passed, before the cluster was created.
function validationOk(state: MachineState) {
  return Boolean(state.cluster?.validation?.passed && state.cluster.cluster?.validatedFirst);
}

function clusterOk(state: MachineState) {
  const cluster = state.cluster?.cluster;
  return Boolean(cluster && eq(cluster.name, "HQ-CL01") && cluster.address === "192.168.10.50" && NODES.every((name) => cluster.nodes.some((node) => eq(node.name, name))));
}

// FS-CL is a clustered file server on a plain cluster disk (not a Cluster Shared Volume) and is online.
function roleOk(state: MachineState) {
  const cluster = state.cluster?.cluster;
  const role = cluster?.groups.find((group) => eq(group.name, "FS-CL"));
  const disk = cluster?.disks.find((item) => role && eq(item.name, role.disk));
  return Boolean(role && role.state === "Online" && role.address === "192.168.10.51" && disk && !disk.csv);
}

// The witness is a share on the domain controller, outside the cluster, so the two nodes have a third vote.
function quorumOk(state: MachineState) {
  const quorum = state.cluster?.cluster?.quorum;
  return Boolean(quorum && quorum.type === "NodeAndFileShareMajority" && eq(quorum.resource, "\\\\HQ-DC01\\ClusterWitness"));
}

// Network 1 carries clients and the cluster; network 2 is the heartbeat network, cluster traffic only.
function networksOk(state: MachineState) {
  const networks = state.cluster?.cluster?.networks ?? [];
  const one = networks.find((net) => net.name === "Cluster Network 1");
  const two = networks.find((net) => net.name === "Cluster Network 2");
  return Boolean(one && two && one.role === 3 && two.role === 1);
}

// A planned failover to HQ-FS02 with a client reaching \\FS-CL there, then HQ-FS01 drained, resumed, and everything healthy.
function failoverOk(state: MachineState) {
  const cluster = state.cluster?.cluster;
  if (!cluster) return false;
  const moved = cluster.moves.some((move) => move.kind === "Move" && eq(move.group, "FS-CL") && eq(move.to, "HQ-FS02"));
  const drained = cluster.moves.some((move) => move.kind === "Drain" && eq(move.group, "FS-CL")) && cluster.resumed >= 1;
  const clientOk = cluster.clientChecks.some((owner) => eq(owner, "HQ-FS02"));
  const healthy = cluster.nodes.every((node) => node.state === "Up") && cluster.groups.every((group) => group.state === "Online");
  return moved && drained && clientOk && healthy;
}

export const makeACriticalServiceHighlyAvailable: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "high-availability",
  slug: "make-a-critical-service-highly-available",
  machine: clusterNode,
  ticket: {
    id: "REQ-2040",
    priority: "High",
    from: "Priya Raman, IT Director",
    title: "Make a Critical Service Highly Available",
    request:
      "The file service cannot go down during patching. Build a failover cluster, HQ-CL01, from HQ-FS01 (this server) and HQ-FS02 (reach it with -ComputerName), and prove failover works before the next patch Tuesday. Install Failover Clustering with its tools on both nodes, then validate both nodes together before you create the cluster. Create the cluster with the static address 192.168.10.50. There are two shared disks visible to both nodes: add them, and create the clustered file server FS-CL at 192.168.10.51 on Cluster Disk 2 (a plain clustered disk, not a Cluster Shared Volume). A two-node cluster loses quorum with one failure, so give it a file share witness on the domain controller: \\\\HQ-DC01\\ClusterWitness (never on a cluster node). Network 2 (192.168.20.0/24) is for heartbeats only; Network 1 must keep serving clients. Finally prove failover: move FS-CL to HQ-FS02 and check that \\\\FS-CL\\Shared still answers from there, then drain HQ-FS01 the way you would before patching it and resume it with its roles failing back.\n\n(The simulation has no Failover Cluster Manager and no real file shares or storage. It checks how the cluster is built and what you did.)",
    access: { username: "Administrator", password: clusterNode.administratorPassword },
    requirements: [
      "Failover Clustering and its PowerShell tools installed on HQ-FS01 and HQ-FS02",
      "Test-Cluster run on both nodes together and passing before the cluster is created",
      "Cluster HQ-CL01 with HQ-FS01 and HQ-FS02, static address 192.168.10.50",
      "File server role FS-CL (192.168.10.51) online on a cluster disk that is not a CSV",
      "File share witness \\\\HQ-DC01\\ClusterWitness (a third vote from outside the cluster)",
      "Cluster Network 2 is cluster-only (heartbeat); Cluster Network 1 stays cluster and client",
      "FS-CL moved to HQ-FS02 and reachable at \\\\FS-CL\\Shared; HQ-FS01 drained and resumed with failback; every node Up and the role online",
    ],
  },
  tasks: [
    { id: "features", title: "Install Failover Clustering with its tools on both nodes", lessonSlug: "lesson-1", check: featuresOk },
    { id: "validate", title: "Run Test-Cluster on both nodes together and pass, before creating the cluster", lessonSlug: "lesson-1", check: validationOk },
    { id: "cluster", title: "Create cluster HQ-CL01 with a static address of 192.168.10.50", lessonSlug: "lesson-1", check: clusterOk },
    { id: "quorum", title: "Add the file share witness on HQ-DC01 so two nodes can lose one", lessonSlug: "lesson-2", check: quorumOk },
    { id: "networks", title: "Make Cluster Network 2 cluster-only and keep Network 1 for clients", lessonSlug: "lesson-3", check: networksOk },
    { id: "role", title: "Add the shared disks and create the file server role FS-CL on a plain cluster disk", lessonSlug: "lesson-3", check: roleOk },
    { id: "failover", title: "Move FS-CL to HQ-FS02, check the share, then drain and resume HQ-FS01", lessonSlug: "lesson-5", check: failoverOk },
  ],
};
