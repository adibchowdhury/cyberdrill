import type { MachineState } from "../types";
import { defaultWorkspace, MACHINE_ID, STATE_VERSION } from "../types";
import { seedFileSystem, WELCOME_TEXT } from "./seed";

export { WELCOME_TEXT };
export const INITIAL_HOSTNAME = "WIN-3K7Q2LM8DPA";

export function createWindowsServer2025(): MachineState {
  return {
    version: STATE_VERSION,
    hostname: INITIAL_HOSTNAME,
    pendingHostname: null,
    osEdition: "Windows Server 2025 Standard",
    currentUser: "Administrator",
    domain: "WORKGROUP",
    adapters: [
      {
        alias: "Ethernet",
        ifIndex: 4,
        description: "Microsoft Hyper-V Network Adapter",
        mac: "00-15-5D-0A-14-2C",
        dhcp: true,
        ipv4: "10.0.10.57",
        prefix: 24,
        gateway: "10.0.10.1",
        dns: ["10.0.10.10"],
        dnsFromDhcp: true,
        suffix: "",
        lease: { ipv4: "10.0.10.57", prefix: 24, gateway: "10.0.10.1", dns: ["10.0.10.10"] },
      },
    ],
    features: [
      { name: "FileAndStorage-Services", displayName: "File and Storage Services", installed: true, depth: 0 },
      { name: "Storage-Services", displayName: "Storage Services", installed: true, depth: 1 },
      { name: "File-Services", displayName: "File and iSCSI Services", installed: false, depth: 1 },
      { name: "FS-FileServer", displayName: "File Server", installed: false, depth: 2 },
      { name: "FS-DFS-Namespace", displayName: "DFS Namespaces", installed: false, depth: 2 },
      { name: "FS-Resource-Manager", displayName: "File Server Resource Manager", installed: false, depth: 2 },
      { name: "AD-Domain-Services", displayName: "Active Directory Domain Services", installed: false, depth: 0 },
      { name: "DHCP", displayName: "DHCP Server", installed: false, depth: 0 },
      { name: "DNS", displayName: "DNS Server", installed: false, depth: 0 },
      { name: "Web-Server", displayName: "Web Server (IIS)", installed: false, depth: 0 },
      { name: "Web-WebServer", displayName: "Web Server", installed: false, depth: 1 },
      { name: "Web-Common-Http", displayName: "Common HTTP Features", installed: false, depth: 2 },
      { name: "Web-Default-Doc", displayName: "Default Document", installed: false, depth: 3 },
      { name: "Web-Static-Content", displayName: "Static Content", installed: false, depth: 3 },
      { name: "Web-Mgmt-Tools", displayName: "Management Tools", installed: false, depth: 1 },
      { name: "Web-Mgmt-Console", displayName: "IIS Management Console", installed: false, depth: 2 },
      { name: "Print-Services", displayName: "Print and Document Services", installed: false, depth: 0 },
      { name: "Print-Server", displayName: "Print Server", installed: false, depth: 1 },
      { name: "RSAT", displayName: "Remote Server Administration Tools", installed: false, depth: 0 },
      { name: "Windows-Defender", displayName: "Windows Defender", installed: false, depth: 0 },
      { name: "NET-Framework-48", displayName: ".NET Framework 4.8 Features", installed: true, depth: 0 },
      { name: "PowerShell", displayName: "Windows PowerShell", installed: true, depth: 0 },
      { name: "Windows-Defender-Antivirus", displayName: "Windows Defender Antivirus", installed: true, depth: 0 },
    ],
    registry: {
      "HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server": { fDenyTSConnections: 1 },
      "HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp": { UserAuthentication: 1 },
      "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem": { LongPathsEnabled: 0 },
    },
    firewall: [
      { displayGroup: "Remote Desktop", enabled: false },
      { displayGroup: "File and Printer Sharing", enabled: false },
      { displayGroup: "Windows Remote Management", enabled: true },
    ],
    services: [
      { name: "Spooler", displayName: "Print Spooler", status: "Running", startup: "Automatic" },
      { name: "W32Time", displayName: "Windows Time", status: "Running", startup: "Automatic" },
      { name: "WinRM", displayName: "Windows Remote Management (WS-Management)", status: "Running", startup: "Automatic" },
      { name: "LanmanServer", displayName: "Server", status: "Running", startup: "Automatic" },
      { name: "TermService", displayName: "Remote Desktop Services", status: "Stopped", startup: "Manual" },
      { name: "Dnscache", displayName: "DNS Client", status: "Running", startup: "Automatic" },
      { name: "EventLog", displayName: "Windows Event Log", status: "Running", startup: "Automatic" },
      { name: "BITS", displayName: "Background Intelligent Transfer Service", status: "Running", startup: "Manual" },
      { name: "wuauserv", displayName: "Windows Update", status: "Stopped", startup: "Manual" },
    ],
    env: {
      COMPUTERNAME: INITIAL_HOSTNAME,
      USERNAME: "Administrator",
      USERDOMAIN: "WORKGROUP",
      SystemRoot: "C:\\Windows",
      windir: "C:\\Windows",
      PATH: "C:\\Windows\\system32;C:\\Windows",
      OS: "Windows_NT",
    },
    fs: seedFileSystem(),
    desktop: { windows: [], nextId: 1, nextZ: 1, cascade: 0 },
    workspace: defaultWorkspace(),
  };
}

export const windowsServer2025 = {
  id: MACHINE_ID,
  wallpaper: "/sim/wallpapers/default.png",
  administratorPassword: "CyberDrill!2026",
  create: createWindowsServer2025,
};

export function acceptAdministratorPassword(attempt: string, expected = windowsServer2025.administratorPassword) {
  return attempt.length > 0 && attempt === expected;
}
