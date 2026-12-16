import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const BRANCH_DOMAIN = "harborline.local";

// BR-DC01 in the new Denver office: a Windows Server 2025 member of harborline.local with a static
// address on 10.40.0.0/24 and DNS pointed at HQ-DC01. The AD DS role is not installed and the server is
// not a domain controller yet. The domain has one site, one site link and one domain controller.
export function createBranchOfficeServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "BR-DC01";
  state.env.COMPUTERNAME = "BR-DC01";
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.40.0.10";
  adapter.gateway = "10.40.0.1";
  adapter.dns = ["10.20.30.10"];
  adapter.lease = { ipv4: "10.40.0.10", prefix: 24, gateway: "10.40.0.1", dns: ["10.20.30.10"] };
  state.domain = BRANCH_DOMAIN;
  state.lan = { peers: ["10.40.0.1", "10.20.30.10"] };
  state.topology = {
    forest: BRANCH_DOMAIN,
    netbios: "HARBORLINE",
    sites: ["Default-First-Site-Name"],
    subnets: [{ cidr: "10.20.30.0/24", site: "Default-First-Site-Name" }],
    siteLinks: [{ name: "DEFAULTIPSITELINK", sites: ["Default-First-Site-Name"], cost: 100, interval: 180 }],
    dcs: [{ name: "HQ-DC01", ip: "10.20.30.10", site: "Default-First-Site-Name", gc: true }],
    fsmo: { SchemaMaster: "HQ-DC01", DomainNamingMaster: "HQ-DC01", PDCEmulator: "HQ-DC01", RIDMaster: "HQ-DC01", InfrastructureMaster: "HQ-DC01" },
    secrets: {},
  };
  return state;
}

export const branchOfficeServer = {
  id: "branch-office-server",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createBranchOfficeServer,
};
