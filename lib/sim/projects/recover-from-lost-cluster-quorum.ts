import { nodesUp, repairDone } from "../cluster";
import { clusterNode } from "../machines/cluster-node";
import type { SimProject } from "./types";

export const WITNESS_ACCOUNT = "hqclusterwitness";
export const WITNESS_KEY = "k3Zr9QmT2vXw8LpN5cYd1HbJ7sFgA4uEo6iRtV0xBnMqWzCyKaPjDhSlUeOfGIt+9wQ==";

export const recoverFromLostClusterQuorum: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "software-defined-datacenter-s2d-and-azure-local",
  slug: "recover-from-lost-cluster-quorum",
  machine: clusterNode,
  ticket: {
    id: "INC-4302",
    priority: "High",
    from: "Dev Patel, IT Manager",
    title: "Recover From Lost Cluster Quorum",
    request: `Our two-node Storage Spaces Direct cluster HQ-CL01 went offline after the core switch rebooted at 02:10, and every virtual machine stopped with it. The drives are fine and the switch is back. You are signed in to HQ-HV01; the other node is HQ-HV02. Get the cluster running again with both nodes up, then make sure a switch reboot cannot do this again by giving the cluster a cloud witness (storage account ${WITNESS_ACCOUNT}, access key ${WITNESS_KEY}). Let the storage finish repairing its mirror copies before you touch another node. Then prove it holds: take one node out of service the way you would for patching, check the cluster stays up, and put the node back. Do the work in PowerShell. This simulation has no Failover Cluster Manager window.`,
    access: { username: "Administrator", password: clusterNode.administratorPassword },
    requirements: [
      "HQ-CL01 running with both nodes up",
      "Cloud witness configured for the cluster",
      "Storage repair finished and the volume direct on both nodes",
      "One node drained and returned with the cluster staying up",
    ],
  },
  tasks: [
    {
      id: "running",
      title: "Bring HQ-CL01 back with both nodes up",
      lessonSlug: "lesson-1",
      check: (state) => Boolean(state.cluster && nodesUp(state.cluster)),
    },
    {
      id: "witness",
      title: "Give the cluster a cloud witness",
      lessonSlug: "lesson-1",
      check: (state) => state.cluster?.witness.type === "CloudWitness" && state.cluster.witness.detail === WITNESS_ACCOUNT,
    },
    {
      id: "storage",
      title: "Wait for the storage repair to finish so Volume1 is direct on both nodes",
      lessonSlug: "lesson-2",
      check: (state) => Boolean(state.cluster && state.cluster.running && repairDone(state.cluster)),
    },
    {
      id: "proof",
      title: "Drain one node, confirm the cluster stays up, then resume it",
      lessonSlug: "lesson-5",
      check: (state) => Boolean(state.cluster && state.cluster.survivedNodeLoss && state.cluster.witness.type === "CloudWitness" && nodesUp(state.cluster)),
    },
  ],
};
