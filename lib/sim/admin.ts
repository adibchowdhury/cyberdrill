import { isIpv4, prefixToMask } from "./format";
import { INITIAL_HOSTNAME } from "./machines/windows-server-2025";
import type { Action, Adapter, ConsoleLaunch, MachineState } from "./types";

export const RDP_DENY = "HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server";
export const RDP_NLA = "HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp";
export const REMOTE_GROUP = "Remote Desktop";

export const RESTART_NOTE = "You must restart your computer to apply these changes";
export const RESTART_CLOSE = "You must restart your computer to apply these changes. Before restarting, save any open files and close all programs.";
export const PENDING_NOTE = "Changes will take effect after you restart this computer.";
export const GATEWAY_WARNING = "The default gateway is not on the same network segment (subnet) that is defined by the IP address and subnet mask. Do you want to save this configuration?";
export const REMOTE_ENABLE_MESSAGE = "You are about to enable Remote Desktop. A firewall exception will be created for Remote Desktop, and this computer may stay available for connections.";

const FEATURE_PAGE = new Set(["NET-Framework-48", "PowerShell", "Windows-Defender-Antivirus"]);
const TOOL_ROLES = new Set(["AD-Domain-Services", "DHCP", "DNS", "Web-Server"]);

const ROLE_TEXT: Record<string, string> = {
  "FileAndStorage-Services": "File and Storage Services includes the services and tools for managing file servers and storage on this computer.",
  "Storage-Services": "Storage Services provides storage management features that are always installed.",
  "File-Services": "File and iSCSI Services provides tools for sharing files and managing storage.",
  "FS-FileServer": "File Server manages shared folders so users can open files on this computer from the network.",
  "FS-DFS-Namespace": "DFS Namespaces groups shared folders on different servers into one logically structured namespace.",
  "FS-Resource-Manager": "File Server Resource Manager lets you manage quotas, file screens, and storage reports.",
  "AD-Domain-Services": "Active Directory Domain Services stores directory data and manages communication between users and domains.",
  DHCP: "DHCP Server automatically assigns IP addresses and related information to clients.",
  DNS: "DNS Server resolves names to IP addresses for this network.",
  "Web-Server": "Web Server (IIS) serves web pages and applications from this computer.",
  RSAT: "Remote Server Administration Tools manages roles and features on this server.",
  "Windows-Defender": "Windows Defender provides protection features for this server.",
};

export type Ipv4Draft = {
  automaticAddress: boolean;
  address: string;
  mask: string;
  gateway: string;
  automaticDns: boolean;
  preferred: string;
  alternate: string;
};

export type Ipv4Decision = { ok: false; error: string } | { ok: true; warnGateway: boolean; actions: Action[] };

export function computerNameError(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return "You must type a computer name.";
  if (trimmed.length > 15) return "The computer name is too long. Computer names are limited to 15 characters.";
  if (/^\d+$/.test(trimmed)) return "The computer name cannot contain only numbers.";
  if (trimmed.startsWith("-") || trimmed.endsWith("-") || !/^[A-Za-z0-9-]+$/.test(trimmed)) {
    return "Computer names cannot contain spaces or the following characters: ` ~ ! @ # $ % ^ & * ( ) = + _ [ ] { } \\ | ; : . ' \" , < > / ?";
  }
  return null;
}

export function renameAction(name: string): Action {
  return { type: "computer.pending", name: name.trim() };
}

export function addressError(value: string) {
  const parts = value.split(".");
  if (parts.length !== 4 || parts.some((part) => part === "")) return "An IP address must contain four numbers between 0 and 255.";
  for (const part of parts) {
    if (!/^\d+$/.test(part) || Number(part) > 255) return `${part} is not a valid entry. Please specify a value between 0 and 255.`;
  }
  return null;
}

export function maskToPrefix(mask: string) {
  if (!isIpv4(mask)) return null;
  const parts = mask.split(".").map(Number);
  const bits = (((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3]) >>> 0;
  let prefix = 0;
  let seenZero = false;
  for (let shift = 31; shift >= 0; shift -= 1) {
    if ((bits >>> shift) & 1) {
      if (seenZero) return null;
      prefix += 1;
    } else seenZero = true;
  }
  return prefix;
}

export function suggestedMask(address: string) {
  const first = Number(address.split(".")[0]);
  if (!Number.isInteger(first) || first < 1 || first > 223) return null;
  if (first === 10 || first >= 192) return "255.255.255.0";
  if (first >= 128) return "255.255.0.0";
  return "255.0.0.0";
}

export function sameSubnet(address: string, mask: string, gateway: string) {
  const prefix = maskToPrefix(mask);
  if (prefix === null || !isIpv4(address) || !isIpv4(gateway)) return false;
  const toInt = (value: string) => {
    const parts = value.split(".").map(Number);
    return (((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3]) >>> 0;
  };
  const bits = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (toInt(address) & bits) === (toInt(gateway) & bits);
}

export function decideIpv4(alias: string, draft: Ipv4Draft, scope: { address?: boolean; dns?: boolean } = {}): Ipv4Decision {
  const editAddress = scope.address !== false;
  const editDns = scope.dns !== false;
  const actions: Action[] = [];
  let warnGateway = false;
  if (editAddress) {
    if (draft.automaticAddress) {
      actions.push({ type: "net.configure", alias, dhcp: true });
    } else {
      const ipError = addressError(draft.address);
      if (ipError) return { ok: false, error: ipError };
      const maskError = addressError(draft.mask);
      if (maskError) return { ok: false, error: maskError };
      const prefix = maskToPrefix(draft.mask);
      if (prefix === null) return { ok: false, error: "The subnet mask is not valid." };
      if (draft.gateway) {
        const gatewayError = addressError(draft.gateway);
        if (gatewayError) return { ok: false, error: gatewayError };
        warnGateway = !sameSubnet(draft.address, draft.mask, draft.gateway);
      }
      actions.push({ type: "net.configure", alias, dhcp: false, address: draft.address, prefix, gateway: draft.gateway });
    }
  }
  if (editDns) {
    if (draft.automaticDns) {
      if (!draft.automaticAddress || !editAddress) actions.push({ type: "net.configure", alias, dns: "reset" });
    } else {
      if (!draft.preferred) return { ok: false, error: "The preferred DNS server is not valid." };
      const preferredError = addressError(draft.preferred);
      if (preferredError) return { ok: false, error: preferredError };
      if (draft.alternate) {
        const alternateError = addressError(draft.alternate);
        if (alternateError) return { ok: false, error: alternateError };
      }
      const servers = [draft.preferred, draft.alternate].filter((server) => server.length > 0);
      actions.push({ type: "net.configure", alias, dns: servers });
    }
  }
  return { ok: true, warnGateway, actions };
}

export function installActions(names: string[], tools = false): Action[] {
  return names.map((name) => ({ type: "feature.install", name, tools }));
}

export function readRemoteDesktop(state: MachineState) {
  const denyKey = registryKey(state, RDP_DENY);
  const nlaKey = registryKey(state, RDP_NLA);
  const deny = denyKey ? state.registry[denyKey].fDenyTSConnections : 1;
  const nla = nlaKey ? state.registry[nlaKey].UserAuthentication : 1;
  return { allow: deny === 0, nla: nla === 1 };
}

export function remoteDesktopActions(allow: boolean, nla: boolean): Action[] {
  return [
    { type: "reg.set", path: RDP_DENY, name: "fDenyTSConnections", value: allow ? 0 : 1 },
    { type: "reg.set", path: RDP_NLA, name: "UserAuthentication", value: nla ? 1 : 0 },
    { type: "fw.set", group: REMOTE_GROUP, enabled: allow },
  ];
}

export function ethernetSummary(adapter: Adapter) {
  if (adapter.dhcp) return "IPv4 address assigned by DHCP, IPv6 enabled";
  return `${adapter.ipv4}, IPv6 enabled`;
}

export function isFreshMachine(state: MachineState) {
  const adapter = state.adapters[0];
  const fileServer = state.features.find((feature) => feature.name === "FS-FileServer");
  const remote = readRemoteDesktop(state);
  return state.hostname === INITIAL_HOSTNAME && state.pendingHostname === null && adapter?.dhcp === true && adapter.ipv4 === adapter.lease.ipv4 && fileServer?.installed === false && !remote.allow && state.desktop.windows.length === 0;
}

export function roleFeatures(state: MachineState) {
  return state.features.filter((feature) => !FEATURE_PAGE.has(feature.name));
}

export function optionalFeatures(state: MachineState) {
  return state.features.filter((feature) => FEATURE_PAGE.has(feature.name));
}

export function needsManagementTools(name: string) {
  return TOOL_ROLES.has(name);
}

export function roleDescription(name: string) {
  return ROLE_TEXT[name] ?? "Select a role or feature to see what it installs.";
}

export function maskOf(prefix: number) {
  return prefixToMask(prefix);
}

export function runMissing(name: string) {
  return `Windows cannot find '${name}'. Make sure you typed the name correctly, and then try again.`;
}

const CONSOLE_COMMANDS: Record<string, ConsoleLaunch> = {
  "ncpa.cpl": { kind: "network" },
  "sysdm.cpl": { kind: "system" },
  systempropertiesadvanced: { kind: "system", tab: "advanced" },
  "systempropertiesadvanced.exe": { kind: "system", tab: "advanced" },
  mmc: { kind: "mmc" },
  "mmc.exe": { kind: "mmc" },
  "services.msc": { kind: "mmc", snapins: ["Services"] },
  "eventvwr.msc": { kind: "mmc", snapins: ["Event Viewer"] },
  "diskmgmt.msc": { kind: "mmc", snapins: ["Disk Management"] },
  "compmgmt.msc": { kind: "mmc", snapins: ["Computer Management"] },
  "devmgmt.msc": { kind: "mmc", snapins: ["Device Manager"] },
  control: { kind: "control" },
  servermanager: { kind: "server-manager" },
  powershell: { kind: "powershell" },
  cmd: { kind: "cmd" },
  notepad: { kind: "notepad" },
  regedit: { kind: "registry" },
  "regedit.exe": { kind: "registry" },
  "windowsdefender:": { kind: "windows-security" },
  "ms-settings:windowsdefender": { kind: "windows-security" },
  taskmgr: { kind: "task-manager" },
  "taskmgr.exe": { kind: "task-manager" },
  explorer: { kind: "explorer" },
  "ms-settings:": { kind: "settings", page: "home" },
  "ms-settings:network-ethernet": { kind: "settings", page: "ethernet" },
  "ms-settings:about": { kind: "settings", page: "about" },
  "ms-settings:remotedesktop": { kind: "settings", page: "remote" },
};

export function resolveConsoleCommand(line: string): ConsoleLaunch | null {
  let text = line.trim();
  const started = text.match(/^start(?:\.exe)?\s+(.+)$/i);
  if (started) text = started[1].trim();
  text = text.replace(/^["']|["']$/g, "");
  return CONSOLE_COMMANDS[text.toLowerCase()] ?? null;
}

function registryKey(state: MachineState, path: string) {
  return Object.keys(state.registry).find((key) => key.toLowerCase() === path.toLowerCase()) ?? null;
}
