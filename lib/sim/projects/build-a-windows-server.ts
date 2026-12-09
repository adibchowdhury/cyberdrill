import type { MachineState } from "../types";
import { windowsServer2025 } from "../machines/windows-server-2025";
import type { SimProject } from "./types";

const setup = {
  hostname: "HQ-FS01",
  adapter: "Ethernet",
  ipv4: "10.0.10.20",
  prefix: 24,
  gateway: "10.0.10.1",
  dns: ["10.0.10.10", "10.0.10.11"],
  feature: "FS-FileServer",
  firewallGroup: "Remote Desktop",
  denyPath: "HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server",
  denyName: "fDenyTSConnections",
  nlaPath: "HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp",
  nlaName: "UserAuthentication",
};

function adapter(state: MachineState) {
  return state.adapters.find((item) => item.alias.toLowerCase() === setup.adapter.toLowerCase());
}

function registryValue(state: MachineState, path: string, name: string) {
  const key = Object.keys(state.registry).find((item) => item.toLowerCase() === path.toLowerCase());
  return key ? state.registry[key][name] : undefined;
}

export const buildAWindowsServer: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "windows-server-deployment",
  slug: "build-a-windows-server",
  machine: windowsServer2025,
  ticket: {
    id: "REQ-2041",
    priority: "Normal",
    from: "Dana Whitfield, Office Manager",
    title: "Set up our first server",
    request: "Our new server has Windows Server installed and is plugged into the network. Please finish setting it up so we can use it as our file server and so IT can manage it remotely.",
    access: {
      username: "Administrator",
      password: windowsServer2025.administratorPassword,
    },
    requirements: [
      `Computer name: ${setup.hostname}`,
      `IPv4 address: ${setup.ipv4}, subnet mask 255.255.255.0, default gateway ${setup.gateway}`,
      `DNS servers: ${setup.dns[0]} (preferred), ${setup.dns[1]} (alternate)`,
      "Role: File Server",
      "Remote Desktop enabled, Network Level Authentication required",
    ],
  },
  tasks: [
    {
      id: "rename",
      title: "Rename the server",
      lessonSlug: "lesson-3",
      check: (state) => state.hostname === setup.hostname,
    },
    {
      id: "address",
      title: "Configure a static IPv4 address",
      lessonSlug: "lesson-3",
      check: (state) => {
        const item = adapter(state);
        return Boolean(item && !item.dhcp && item.ipv4 === setup.ipv4 && item.prefix === setup.prefix && item.gateway === setup.gateway);
      },
    },
    {
      id: "dns",
      title: "Configure DNS servers",
      lessonSlug: "lesson-3",
      check: (state) => {
        const item = adapter(state);
        return Boolean(item && item.dns.length === setup.dns.length && item.dns.every((server, index) => server === setup.dns[index]));
      },
    },
    {
      id: "role",
      title: "Install the File Server role",
      lessonSlug: "lesson-4",
      check: (state) => state.features.some((feature) => feature.name === setup.feature && feature.installed),
    },
    {
      id: "rdp",
      title: "Enable Remote Desktop",
      lessonSlug: "lesson-5",
      check: (state) => {
        const firewall = state.firewall.find((group) => group.displayGroup.toLowerCase() === setup.firewallGroup.toLowerCase());
        return registryValue(state, setup.denyPath, setup.denyName) === 0 && registryValue(state, setup.nlaPath, setup.nlaName) === 1 && firewall?.enabled === true;
      },
    },
  ],
};
