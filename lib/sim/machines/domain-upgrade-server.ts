import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const UPGRADE_DOMAIN = "harborline.local";

const OLD_OS = "Windows Server 2016 Standard";

// DC03 is a new Windows Server 2025 member server of harborline.local. The domain still runs on two
// Windows Server 2016 domain controllers, DC01 and DC02, which hold every FSMO role, and its domain
// and forest functional levels are still Windows Server 2016.
export function createDomainUpgradeServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "DC03";
  state.env.COMPUTERNAME = "DC03";
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.20.30.30";
  adapter.gateway = "10.20.30.1";
  adapter.dns = ["10.20.30.10"];
  adapter.lease = { ipv4: "10.20.30.30", prefix: 24, gateway: "10.20.30.1", dns: ["10.20.30.10"] };
  state.domain = UPGRADE_DOMAIN;
  state.lan = { peers: ["10.20.30.1", "10.20.30.10", "10.20.30.11"] };
  state.topology = {
    forest: UPGRADE_DOMAIN,
    netbios: "HARBORLINE",
    sites: ["Default-First-Site-Name"],
    subnets: [{ cidr: "10.20.30.0/24", site: "Default-First-Site-Name" }],
    siteLinks: [{ name: "DEFAULTIPSITELINK", sites: ["Default-First-Site-Name"], cost: 100, interval: 180 }],
    dcs: [
      { name: "DC01", ip: "10.20.30.10", site: "Default-First-Site-Name", gc: true, os: OLD_OS },
      { name: "DC02", ip: "10.20.30.11", site: "Default-First-Site-Name", gc: true, os: OLD_OS },
    ],
    fsmo: { SchemaMaster: "DC01", DomainNamingMaster: "DC01", PDCEmulator: "DC01", RIDMaster: "DC01", InfrastructureMaster: "DC01" },
    secrets: {},
    domainMode: "Windows2016Domain",
    forestMode: "Windows2016Forest",
  };
  return state;
}

export const domainUpgradeServer = {
  id: "domain-upgrade-server",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createDomainUpgradeServer,
};
