import { defaultDirectory } from "../directory";
import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const DOMAIN_CONTROLLER_HOSTNAME = "HQ-DC01";
export const DOMAIN_CONTROLLER_ADDRESS = "10.20.30.10";

// HQ-DC01: a fresh member-ready server with a static address, nothing promoted yet. The file server
// and a workstation sit on the same network, still in a workgroup and still using the router for DNS.
export function createDomainController(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = DOMAIN_CONTROLLER_HOSTNAME;
  state.env.COMPUTERNAME = DOMAIN_CONTROLLER_HOSTNAME;
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = DOMAIN_CONTROLLER_ADDRESS;
  adapter.gateway = "10.20.30.1";
  adapter.dns = ["10.20.30.1"];
  adapter.lease = { ipv4: DOMAIN_CONTROLLER_ADDRESS, prefix: 24, gateway: "10.20.30.1", dns: ["10.20.30.1"] };
  state.lan = { peers: ["10.20.30.1", "10.20.30.20", "10.20.30.57"] };
  state.directory = defaultDirectory(DOMAIN_CONTROLLER_ADDRESS, windowsServer2025.administratorPassword, [
    { name: "HQ-FS01", address: "10.20.30.20", dns: ["10.20.30.1"] },
    { name: "ACC-PC07", address: "10.20.30.57", dns: ["10.20.30.1"] },
  ]);
  return state;
}

export const domainController = {
  id: "domain-controller",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createDomainController,
};
