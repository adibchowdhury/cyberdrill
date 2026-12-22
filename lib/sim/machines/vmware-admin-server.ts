import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const VMWARE_ADMIN_HOSTNAME = "ADMIN01";
export const VMWARE_ADMIN_MACHINE_ID = "vmware-admin-server";

// ADMIN01: the administration server the handover came with, with VMware PowerCLI installed. It manages
// a small vSphere environment: vCenter (vcenter.example.com), two ESXi hosts, three datastores and five
// VMs. esx02 dropped out after a power cut because its management address came from DHCP, DS01 is
// nearly full of old snapshots, and file01 reports that its disks need consolidation.
export function createVmwareAdminServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = VMWARE_ADMIN_HOSTNAME;
  state.env.COMPUTERNAME = VMWARE_ADMIN_HOSTNAME;
  state.vsphere = {
    connected: null,
    usedVCenter: false,
    viewedDatastores: false,
    viewedVmSpace: false,
    viewedSnapshots: false,
    movedVms: [],
    hosts: [
      { name: "esx01.example.com", state: "Connected", ip: "192.0.2.11", dhcp: false, dnsIp: "192.0.2.11", mask: "255.255.255.0" },
      { name: "esx02.example.com", state: "NotResponding", ip: "192.0.2.57", dhcp: true, dnsIp: "192.0.2.22", mask: "255.255.255.0" },
    ],
    datastores: [
      { name: "DS01", type: "VMFS", capacityGB: 1000, otherGB: 0 },
      { name: "DS02", type: "VMFS", capacityGB: 2000, otherGB: 1100 },
      { name: "DS03", type: "NFS", capacityGB: 500, otherGB: 390 },
    ],
    vms: [
      { name: "sql01", host: "esx01.example.com", datastore: "DS01", power: "PoweredOn", numCpu: 8, memoryGB: 32, usedGB: 330, provisionedGB: 600, consolidationNeeded: false },
      { name: "app01", host: "esx01.example.com", datastore: "DS01", power: "PoweredOn", numCpu: 4, memoryGB: 16, usedGB: 180, provisionedGB: 300, consolidationNeeded: false },
      { name: "file01", host: "esx01.example.com", datastore: "DS01", power: "PoweredOn", numCpu: 4, memoryGB: 8, usedGB: 90, provisionedGB: 200, consolidationNeeded: true },
      { name: "web01", host: "esx01.example.com", datastore: "DS01", power: "PoweredOn", numCpu: 2, memoryGB: 4, usedGB: 45, provisionedGB: 80, consolidationNeeded: false },
      { name: "web-old", host: "esx01.example.com", datastore: "DS01", power: "PoweredOff", numCpu: 2, memoryGB: 4, usedGB: 30, provisionedGB: 60, consolidationNeeded: false },
      { name: "rpt01", host: "esx01.example.com", datastore: "DS02", power: "PoweredOn", numCpu: 2, memoryGB: 8, usedGB: 200, provisionedGB: 400, consolidationNeeded: false },
    ],
    snapshots: [
      { vm: "sql01", name: "Pre-upgrade", description: "Before the SQL upgrade", ageDays: 21, sizeGB: 142 },
      { vm: "app01", name: "Before patching", description: "Patch Tuesday", ageDays: 18, sizeGB: 38 },
      { vm: "file01", name: "Before cleanup", description: "File cleanup", ageDays: 10, sizeGB: 22 },
      { vm: "web01", name: "Test change", description: "Testing a config change", ageDays: 4, sizeGB: 3 },
    ],
    variables: {},
  };
  return state;
}

export const vmwareAdminServer = {
  id: VMWARE_ADMIN_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createVmwareAdminServer,
};
