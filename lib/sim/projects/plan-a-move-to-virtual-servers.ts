import { hvHost } from "../machines/hv-host";
import type { HyperVMachine, MachineState } from "../types";
import type { SimProject } from "./types";

const GIB = 1024 ** 3;
const TIB = 1024 * GIB;
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// The five servers, with their measured peak memory (including month end) and the data they hold.
export const SERVERS = [
  { name: "HQ-DC01", memory: 4 * GIB, data: 60 * GIB },
  { name: "HQ-FS01", memory: 8 * GIB, data: 1.5 * TIB },
  { name: "HQ-APP02", memory: 16 * GIB, data: 200 * GIB },
  { name: "HQ-SQL01", memory: 32 * GIB, data: 600 * GIB },
  { name: "HQ-PRINT01", memory: 4 * GIB, data: 40 * GIB },
];
const HOST_OWN_MEMORY = 4 * GIB;
const LAN_ADAPTER = "Ethernet";

function featureOn(state: MachineState, name: string) {
  return state.features.some((feature) => eq(feature.name, name) && feature.installed);
}

function vmOf(state: MachineState, name: string): HyperVMachine | undefined {
  return state.hyperv?.vms.find((vm) => eq(vm.name, name));
}

function roleOk(state: MachineState) {
  return featureOn(state, "Hyper-V") && featureOn(state, "Hyper-V-PowerShell");
}

// New VMs and disks go to the 6 TB D: volume, not the system volume.
function hostPathsOk(state: MachineState) {
  const host = state.hyperv?.host;
  return Boolean(host) && /^d:\\/i.test(host!.virtualMachinePath) && /^d:\\/i.test(host!.virtualHardDiskPath);
}

// An external switch on the physical adapter that the host still shares, and an internal switch for management.
function switchesOk(state: MachineState) {
  const switches = state.hyperv?.switches ?? [];
  const lan = switches.find((item) => item.type === "External" && item.netAdapter && eq(item.netAdapter, LAN_ADAPTER));
  return Boolean(lan?.allowManagementOS) && switches.some((item) => item.type === "Internal");
}

function lanName(state: MachineState) {
  return state.hyperv?.switches.find((item) => item.type === "External")?.name;
}

// Five Generation 2 VMs, each with at least its measured peak memory, a sensible vCPU count, stored on D:, and the
// database server on a fixed amount of memory.
function vmsOk(state: MachineState) {
  return SERVERS.every((server) => {
    const vm = vmOf(state, server.name);
    if (!vm) return false;
    if (vm.generation !== 2 || vm.memoryStartup < server.memory || vm.processorCount > 8) return false;
    if (!/^d:\\/i.test(vm.path)) return false;
    return server.name !== "HQ-SQL01" || !vm.dynamicMemory;
  });
}

// What the VMs and the host's own Windows use must leave 30% of the host's memory free.
function headroomOk(state: MachineState) {
  const hv = state.hyperv;
  if (!hv || !SERVERS.every((server) => vmOf(state, server.name))) return false;
  const total = hv.vms.reduce((sum, vm) => sum + vm.memoryStartup, 0);
  return total + HOST_OWN_MEMORY <= hv.host.memoryCapacity * 0.7;
}

function networkOk(state: MachineState) {
  const lan = lanName(state);
  return Boolean(lan) && SERVERS.every((server) => {
    const vm = vmOf(state, server.name);
    return Boolean(vm?.switchName && eq(vm.switchName, lan!));
  });
}

// Every VM has VHDX disks on D:; the file server and the database server each have a separate data disk big enough for
// their data; and the disks' maximum sizes together fit on the 6 TB volume (no over-provisioning).
function disksOk(state: MachineState) {
  const hv = state.hyperv;
  if (!hv) return false;
  const volume = state.fs.volumes.find((item) => item.letter.toUpperCase() === "D");
  if (!volume) return false;
  const sizeOf = (path: string) => hv.disks.find((disk) => eq(disk.path, path));
  for (const server of SERVERS) {
    const vm = vmOf(state, server.name);
    if (!vm || vm.disks.length === 0) return false;
    const disks = vm.disks.map(sizeOf);
    if (disks.some((disk) => !disk || !/^d:\\.*\.vhdx$/i.test(disk.path))) return false;
    if (server.name === "HQ-FS01" || server.name === "HQ-SQL01") {
      if (disks.length < 2 || !disks.slice(1).some((disk) => disk!.size >= server.data)) return false;
    }
  }
  return hv.disks.reduce((sum, disk) => sum + disk.size, 0) <= volume.total;
}

// No VM relies on a checkpoint: Production checkpoints only, and none at all on the domain controller.
function policyOk(state: MachineState) {
  return SERVERS.every((server) => {
    const vm = vmOf(state, server.name);
    if (!vm) return false;
    return server.name === "HQ-DC01" ? vm.checkpointType === "Disabled" : vm.checkpointType === "Production" || vm.checkpointType === "ProductionOnly";
  });
}

// One checkpoint on HQ-APP02 taken before Friday's update, and none on any other VM.
function checkpointOk(state: MachineState) {
  const hv = state.hyperv;
  if (!hv) return false;
  const app = vmOf(state, "HQ-APP02");
  return Boolean(app) && app!.checkpoints.length === 1 && hv.vms.filter((vm) => !eq(vm.name, "HQ-APP02")).every((vm) => vm.checkpoints.length === 0);
}

function startedOk(state: MachineState) {
  return SERVERS.every((server) => vmOf(state, server.name)?.state === "Running");
}

export const planAMoveToVirtualServers: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "virtualization-fundamentals",
  slug: "plan-a-move-to-virtual-servers",
  machine: hvHost,
  ticket: {
    id: "REQ-2036",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Plan a Move to Virtual Servers",
    request:
      "The five servers in the comms cupboard are out of warranty. Move them onto the new host, HQ-HV01 (128 GB of RAM, 32 logical processors, one network adapter named Ethernet, and a 6 TB mirrored D: volume for VM files). Install Hyper-V with its management tools and send VM files to D:. Build an external switch on Ethernet for the servers' LAN traffic (the host must keep its network connection through it) and an internal switch for management. Create one Generation 2 VM for each server below, sized from its measured peak memory, all on the LAN switch, with the database server on fixed memory. Give the file server and the database server a separate data disk (VHDX) big enough for their data, and keep the disks' maximum sizes within the 6 TB of D:. Keep 30% of the host's memory free after the VMs and the host's own 4 GB. Nothing may rely on a checkpoint as its backup: use production checkpoints only, and none on the domain controller. Take one checkpoint of HQ-APP02 before Friday's update, then start all five VMs.\n\nServer | Peak memory | Data\nHQ-DC01 | 4 GB | 60 GB\nHQ-FS01 | 8 GB | 1.5 TB\nHQ-APP02 | 16 GB | 200 GB\nHQ-SQL01 | 32 GB | 600 GB\nHQ-PRINT01 | 4 GB | 40 GB\n\n(The simulation creates no guest operating systems and no files on D:. It checks how the host and the VMs are set up.)",
    access: { username: "Administrator", password: hvHost.administratorPassword },
    requirements: [
      "Hyper-V role and its PowerShell module installed on HQ-HV01; VM and disk files default to D:",
      "External switch on Ethernet that the host shares, plus an internal management switch",
      "Five Generation 2 VMs sized from measured peak memory, database on fixed memory",
      "All five on the LAN switch, with 30% of host memory left free",
      "VHDX disks on D:, data disks for HQ-FS01 and HQ-SQL01, maximum sizes within 6 TB",
      "Production checkpoints only, none on HQ-DC01; one checkpoint on HQ-APP02; all five VMs running",
    ],
  },
  tasks: [
    { id: "role", title: "Install the Hyper-V role with its management tools", lessonSlug: "lesson-1", check: roleOk },
    { id: "host-paths", title: "Make D: the default place for VM and virtual disk files", lessonSlug: "lesson-4", check: hostPathsOk },
    { id: "switches", title: "Create the external LAN switch (host keeps access) and an internal management switch", lessonSlug: "lesson-3", check: switchesOk },
    { id: "vms", title: "Create the five Generation 2 VMs sized from peak memory, with the database on fixed memory", lessonSlug: "lesson-2", check: vmsOk },
    { id: "headroom", title: "Keep 30% of the host's memory free after the VMs and the host's own 4 GB", lessonSlug: "lesson-2", check: headroomOk },
    { id: "network", title: "Connect all five VMs to the LAN switch", lessonSlug: "lesson-3", check: networkOk },
    { id: "disks", title: "Give every VM a VHDX on D:, add data disks for HQ-FS01 and HQ-SQL01, stay within 6 TB", lessonSlug: "lesson-4", check: disksOk },
    { id: "policy", title: "Set the checkpoint policy: production only, disabled on HQ-DC01", lessonSlug: "lesson-5", check: policyOk },
    { id: "checkpoint", title: "Take one checkpoint of HQ-APP02 before the update, and no others", lessonSlug: "lesson-5", check: checkpointOk },
    { id: "start", title: "Start all five VMs", lessonSlug: "lesson-1", check: startedOk },
  ],
};
