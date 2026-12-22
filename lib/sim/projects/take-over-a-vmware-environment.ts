import { freeSpaceGB } from "../vsphere";
import { vmwareAdminServer } from "../machines/vmware-admin-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const OLD_DAYS = 7;

function freeShare(state: MachineState, datastore: string) {
  const vs = state.vsphere;
  const store = vs?.datastores.find((item) => item.name === datastore);
  if (!vs || !store) return 0;
  return freeSpaceGB(vs, datastore) / store.capacityGB;
}

// A written handover note: any file the learner made that names both hosts, both datastores and the snapshots.
function documented(state: MachineState) {
  return Object.values(state.fs.nodes).some((node) => {
    if (node.type !== "file") return false;
    const text = (node.content ?? "").toLowerCase();
    return ["esx01", "esx02", "ds01", "ds02", "snapshot"].every((word) => text.includes(word));
  });
}

export const takeOverAVmwareEnvironment: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "vmware-administration",
  slug: "take-over-a-vmware-environment",
  machine: vmwareAdminServer,
  ticket: {
    id: "INC-2038",
    priority: "Normal",
    from: "Dev Patel, IT Manager",
    title: "Take Over a VMware Environment",
    request:
      "We inherited a small VMware environment and you now run it from ADMIN01, which has VMware PowerCLI. The previous admin's handover was one line: \"DS01 is getting full, ignore the snapshots, they are our backups.\" Since a power cut last week the host esx02.example.com has shown Not Responding in vCenter (vcenter.example.com), VMs show snapshot warnings, and file01 says its disks need consolidation. Take over day-to-day management and fix the storage problem without causing an outage. Today is 19 December.",
    access: { username: "Administrator", password: vmwareAdminServer.administratorPassword },
    requirements: [
      "Get esx02 back in vCenter, with a lasting fix: its management address is on DHCP and vCenter looks it up by name at 192.0.2.22",
      "Look around through vCenter, then read the datastores and what is on them",
      "Remove the snapshots older than 7 days (keep the recent one), and get at least 20% free on DS01. Deleting a snapshot merges its delta into the disk and needs free space on the datastore",
      "Consolidate the disks of the VM that needs it",
      "Move one running VM from DS01 to DS02 without leaving DS02 short of space",
      "Write a short note of what you run: hosts, datastores, free space, snapshots removed and the VM moved",
    ],
  },
  tasks: [
    {
      id: "host",
      title: "Bring esx02 back with a static management address",
      lessonSlug: "lesson-1",
      check: (state) => {
        const host = state.vsphere?.hosts.find((item) => item.name === "esx02.example.com");
        return Boolean(host && !host.dhcp && host.ip === host.dnsIp && host.state === "Connected");
      },
    },
    {
      id: "vcenter",
      title: "Connect to vCenter and look at the environment",
      lessonSlug: "lesson-2",
      check: (state) => Boolean(state.vsphere?.usedVCenter),
    },
    {
      id: "datastores",
      title: "Read datastore usage and what is on the datastores",
      lessonSlug: "lesson-3",
      check: (state) => Boolean(state.vsphere?.viewedDatastores && state.vsphere.viewedVmSpace),
    },
    {
      id: "snapshots",
      title: "Remove the old snapshots and free DS01",
      lessonSlug: "lesson-4",
      check: (state) => {
        const vs = state.vsphere;
        if (!vs) return false;
        const recentKept = vs.snapshots.some((snap) => snap.vm === "web01" && snap.name === "Test change");
        return vs.viewedSnapshots && recentKept && !vs.snapshots.some((snap) => snap.ageDays > OLD_DAYS) && freeShare(state, "DS01") >= 0.2;
      },
    },
    {
      id: "consolidate",
      title: "Consolidate the disks that need it",
      lessonSlug: "lesson-4",
      check: (state) => Boolean(state.vsphere && state.vsphere.vms.every((vm) => !vm.consolidationNeeded)),
    },
    {
      id: "move",
      title: "Move a running VM to DS02",
      lessonSlug: "lesson-5",
      check: (state) => {
        const vs = state.vsphere;
        if (!vs) return false;
        const moved = vs.vms.find((vm) => vs.movedVms.includes(vm.name) && vm.datastore === "DS02" && vm.power === "PoweredOn");
        return Boolean(moved) && freeShare(state, "DS02") >= 0.2;
      },
    },
    {
      id: "document",
      title: "Document the environment",
      lessonSlug: "lesson-5",
      check: documented,
    },
  ],
};
