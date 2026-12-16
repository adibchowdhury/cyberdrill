import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";
import type { MachineState } from "../types";

export const HQ_FS01_HOSTNAME = "HQ-FS01";
export const HQ_FS01_MACHINE_ID = "hq-fs01";

// A member server nobody can manage from a desk yet: Remote Desktop is off with NLA off, PowerShell
// remoting is not set up, and the remote management firewall rules would accept anyone.
export function createHqFs01(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = HQ_FS01_HOSTNAME;
  state.env.COMPUTERNAME = HQ_FS01_HOSTNAME;
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.0.10.20";
  adapter.dns = ["10.0.10.10"];
  adapter.suffix = "corp.local";
  adapter.lease = { ipv4: "10.0.10.20", prefix: 24, gateway: "10.0.10.1", dns: ["10.0.10.10"] };
  state.registry["HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp"].UserAuthentication = 0;
  const winrm = state.firewall.find((group) => group.displayGroup === "Windows Remote Management");
  if (winrm) winrm.enabled = false;
  const service = state.services.find((item) => item.name === "WinRM");
  if (service) {
    service.status = "Stopped";
    service.startup = "Manual";
  }
  state.remoting = { listener: false };
  return state;
}

export const hqFs01 = {
  id: HQ_FS01_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createHqFs01,
};
