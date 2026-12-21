import { GIB } from "../storage";
import { defaultHyperV } from "../hyperv";
import { aclTemplate, P } from "../security";
import type { MachineState } from "../types";
import { createNode } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const HV_HOST_HOSTNAME = "HQ-HV01";
export const HV_HOST_MACHINE_ID = "hv-host";
const TIB = 1024 * GIB;

// HQ-HV01: the new virtualization host. Windows Server 2025 with 128 GB of RAM, 32 logical processors, one physical
// network adapter (Ethernet), a 6 TB mirrored D: volume for VM files, and the Hyper-V role not installed yet.
export function createHvHost(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = HV_HOST_HOSTNAME;
  state.env.COMPUTERNAME = HV_HOST_HOSTNAME;
  const root = createNode(state, null, "D:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  state.fs.volumes.push({ letter: "D", fileSystem: "NTFS", label: "VMs", total: 6 * TIB, used: 0, rootId: root.id });
  state.features.push(
    { name: "Hyper-V", displayName: "Hyper-V", installed: false, depth: 0 },
    { name: "Hyper-V-Tools", displayName: "Hyper-V Management Tools", installed: false, depth: 1 },
    { name: "Hyper-V-PowerShell", displayName: "Hyper-V Module for Windows PowerShell", installed: false, depth: 2 },
  );
  state.hyperv = defaultHyperV();
  return state;
}

export const hvHost = {
  id: HV_HOST_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createHvHost,
};

export const HV_HOST01_HOSTNAME = "HV-HOST01";

// HV-HOST01: the first Hyper-V host for the replication project. The same hardware as HQ-HV01, with its replica partner,
// HV-HOST02, that is not yet set up to receive replication.
export function createHvHost01(): MachineState {
  const state = createHvHost();
  state.hostname = HV_HOST01_HOSTNAME;
  state.env.COMPUTERNAME = HV_HOST01_HOSTNAME;
  state.hyperv!.replicaHost = { name: "HV-HOST02", receiving: false, auth: "Kerberos", firewallRuleEnabled: false };
  return state;
}

export const hvHost01 = {
  id: "hv-host01",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createHvHost01,
};
