import { newGroup } from "../adadmin";
import { defaultRds } from "../rds";
import type { MachineState } from "../types";
import { createStaffDomainController } from "./staff-domain-controller";
import { windowsServer2025 } from "./windows-server-2025";

export const RDS_SERVER_HOSTNAME = "HQ-RDS01";
export const RDS_SERVER_MACHINE_ID = "rds-server";

// HQ-RDS01: a harborline.local member server with no Remote Desktop deployment yet. HQ-GW01 (the future RD Gateway) is on
// the network. The RemoteStaff group exists in Active Directory, and the external certificate for rds.harborline.com sits
// in this server's certificate store beside the server's own self-signed one.
export function createRdsServer(): MachineState {
  const state = createStaffDomainController();
  state.hostname = RDS_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = RDS_SERVER_HOSTNAME;
  const adapter = state.adapters[0];
  adapter.ipv4 = "10.20.30.23";
  adapter.dns = ["10.20.30.10"];
  adapter.lease = { ipv4: "10.20.30.23", prefix: 24, gateway: "10.20.30.1", dns: ["10.20.30.10"] };
  state.lan = { peers: ["10.20.30.1", "10.20.30.10", "10.20.30.24"] };
  for (const feature of state.features) if (feature.name === "AD-Domain-Services" || feature.name === "DNS") feature.installed = false;
  state.directory!.clients = [];
  const objects = state.directory!.objects!;
  const groups = objects.groups.find((group) => group.name === "Finance")!.parent;
  objects.groups.push(newGroup(objects, "RemoteStaff", groups));
  state.rds = defaultRds();
  return state;
}

export const rdsServer = {
  id: RDS_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createRdsServer,
};
