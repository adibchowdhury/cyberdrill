import { hvHost01 } from "../machines/hv-host";
import type { HyperVMachine, MachineState } from "../types";
import type { SimProject } from "./types";

const GIB = 1024 ** 3;
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function featureOn(state: MachineState, name: string) {
  return state.features.some((feature) => eq(feature.name, name) && feature.installed);
}

function vmOf(state: MachineState, name: string): HyperVMachine | undefined {
  return state.hyperv?.vms.find((vm) => eq(vm.name, name));
}

function roleOk(state: MachineState) {
  return featureOn(state, "Hyper-V") && featureOn(state, "Hyper-V-PowerShell");
}

// The VM and disk files go to the D: volume, not the system volume.
function hostPathsOk(state: MachineState) {
  const host = state.hyperv?.host;
  return Boolean(host) && /^d:\\/i.test(host!.virtualMachinePath) && /^d:\\/i.test(host!.virtualHardDiskPath);
}

// LAN is external on the only adapter and the host still shares it (the team manages the host remotely); Mgmt is internal.
function switchesOk(state: MachineState) {
  const switches = state.hyperv?.switches ?? [];
  const lan = switches.find((item) => eq(item.name, "LAN"));
  const mgmt = switches.find((item) => eq(item.name, "Mgmt"));
  return Boolean(lan && lan.type === "External" && lan.netAdapter && eq(lan.netAdapter, "Ethernet") && lan.allowManagementOS && mgmt && mgmt.type === "Internal");
}

// HQ-APP02: Generation 2, 4 GB, 2 vCPU, on the LAN switch, with a VHDX on D:. HQ-TEST01: a Generation 2 VM on D:.
function vmsOk(state: MachineState) {
  const app = vmOf(state, "HQ-APP02");
  const test = vmOf(state, "HQ-TEST01");
  if (!app || !test) return false;
  const onD = (vm: HyperVMachine) => /^d:\\/i.test(vm.path) && vm.disks.length > 0 && vm.disks.every((path) => /^d:\\.*\.vhdx$/i.test(path));
  return (
    app.generation === 2 &&
    app.memoryStartup === 4 * GIB &&
    app.processorCount === 2 &&
    Boolean(app.switchName && eq(app.switchName, "LAN")) &&
    test.generation === 2 &&
    onD(app) &&
    onD(test)
  );
}

// HQ-APP02 runs a database, so both VMs use production checkpoints (application-consistent, through VSS).
function checkpointsOk(state: MachineState) {
  return ["HQ-APP02", "HQ-TEST01"].every((name) => {
    const vm = vmOf(state, name);
    return Boolean(vm) && (vm!.checkpointType === "Production" || vm!.checkpointType === "ProductionOnly");
  });
}

// HV-HOST02 accepts replication with Kerberos and its Replica HTTP listener firewall rule is on.
function receiverOk(state: MachineState) {
  const partner = state.hyperv?.replicaHost;
  return Boolean(partner?.receiving && partner.auth === "Kerberos" && partner.firewallRuleEnabled);
}

// HQ-APP02 replicates to HV-HOST02 over Kerberos on port 80, every 5 minutes, and the first full copy has been sent.
function replicationOk(state: MachineState) {
  const replication = vmOf(state, "HQ-APP02")?.replication;
  return Boolean(replication && eq(replication.replicaServer, "HV-HOST02") && replication.auth === "Kerberos" && replication.port === 80 && replication.frequencySec === 300 && replication.state === "Replicating");
}

// One test failover has been run and its test copy removed, so replication carries on and the plan is proved.
function testFailoverOk(state: MachineState) {
  const replication = vmOf(state, "HQ-APP02")?.replication;
  return Boolean(replication && replication.testsCompleted >= 1 && !replication.testActive && replication.state === "Replicating");
}

export const buildAHyperVHost: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "microsoft-hyper-v",
  slug: "build-a-hyper-v-host",
  machine: hvHost01,
  ticket: {
    id: "REQ-2037",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Build a Hyper-V Host",
    request:
      "Set up our first Hyper-V host, HV-HOST01, and the first two virtual machines, and protect the application VM with replication to HV-HOST02. Install Hyper-V with its management tools and send VM files to D:. HV-HOST01 has one network adapter, Ethernet, and the team manages it remotely, so build an external switch named LAN on it that the host keeps sharing, and an internal switch named Mgmt. Create HQ-APP02 (Generation 2, 4 GB, 2 vCPU, on LAN) and HQ-TEST01 (Generation 2), each with a VHDX on D:. HQ-APP02 runs a database, so use production checkpoints on both. Then replicate HQ-APP02 to HV-HOST02 every 5 minutes with Kerberos: set HV-HOST02 up to receive replication and open its Replica listener firewall rule first, then enable replication and send the first copy. Show that failover has been tested before we depend on it: run a test failover, then remove the test copy.\n\n(The simulation creates no guest operating systems and no files on D:, and HV-HOST02 is managed from HV-HOST01 with -ComputerName and -CimSession. It checks how the hosts and the VMs are set up.)",
    access: { username: "Administrator", password: hvHost01.administratorPassword },
    requirements: [
      "Hyper-V role and its PowerShell module installed on HV-HOST01; VM and disk files default to D:",
      "External switch LAN on Ethernet that the host shares, and an internal switch Mgmt",
      "HQ-APP02 (Generation 2, 4 GB, 2 vCPU, on LAN) and HQ-TEST01 (Generation 2), VHDX disks on D:",
      "Production checkpoints on both VMs",
      "HV-HOST02 set up to receive Kerberos replication, with its Replica firewall rule enabled",
      "HQ-APP02 replicated to HV-HOST02 every 300 seconds, initial copy sent",
      "A test failover run and its test copy removed",
    ],
  },
  tasks: [
    { id: "role", title: "Install the Hyper-V role with its management tools", lessonSlug: "lesson-1", check: roleOk },
    { id: "host-paths", title: "Make D: the default place for VM and virtual disk files", lessonSlug: "lesson-1", check: hostPathsOk },
    { id: "switches", title: "Create the external LAN switch (host keeps access) and the internal Mgmt switch", lessonSlug: "lesson-3", check: switchesOk },
    { id: "vms", title: "Create HQ-APP02 (Generation 2, 4 GB, 2 vCPU, on LAN) and HQ-TEST01 with VHDX disks on D:", lessonSlug: "lesson-2", check: vmsOk },
    { id: "checkpoints", title: "Use production checkpoints on both VMs", lessonSlug: "lesson-4", check: checkpointsOk },
    { id: "receiver", title: "Set up HV-HOST02 to receive Kerberos replication and open its firewall rule", lessonSlug: "lesson-5", check: receiverOk },
    { id: "replication", title: "Replicate HQ-APP02 to HV-HOST02 every 5 minutes and send the first copy", lessonSlug: "lesson-5", check: replicationOk },
    { id: "failover-test", title: "Run a test failover, then remove the test copy", lessonSlug: "lesson-5", check: testFailoverOk },
  ],
};
