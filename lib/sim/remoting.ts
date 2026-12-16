import { tokenize } from "./parse";
import type { Action, MachineState } from "./types";

// Remote management on a machine that has `remoting` set: PowerShell remoting (WinRM) and the
// remote address a firewall rule group accepts connections from. Everything else goes through the
// normal commands, including Remote Desktop, which is a registry value plus the Remote Desktop group.

export const WINRM_GROUP = "Windows Remote Management";
export const RDP_GROUP = "Remote Desktop";

export type RemotingResult = { state: MachineState; lines: string[]; confirm?: { prompt: string; action: Action } };

const NOT_LISTENING =
  'The client cannot connect to the destination specified in the request. Verify that the service on the destination is running and is accepting requests. Consult the logs and documentation for the WS-Management service running on the destination, most commonly IIS or WinRM. If the destination is the WinRM service, run the following command on the destination to analyze and configure the WinRM service: "winrm quickconfig".';

function parseMask(text: string) {
  const parts = text.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return null;
  const bits = parts.reduce((acc, part) => acc * 256 + part, 0);
  const binary = bits.toString(2).padStart(32, "0");
  return /^1*0*$/.test(binary) ? binary.includes("0") ? binary.indexOf("0") : 32 : null;
}

function validAddress(text: string) {
  const parts = text.split(".");
  return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

function maskOf(prefix: number) {
  const bits = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return [24, 16, 8, 0].map((shift) => (bits >>> shift) & 255).join(".");
}

// Firewall address filters show a subnet as address/mask, whichever way it was typed.
export function normalizeRemoteAddress(text: string): string | null {
  const value = text.trim();
  if (/^any$/i.test(value)) return "Any";
  if (/^localsubnet$/i.test(value)) return "LocalSubnet";
  const [address, size, extra] = value.split("/");
  if (extra !== undefined || !validAddress(address)) return null;
  if (size === undefined) return address;
  const prefix = /^\d{1,2}$/.test(size) ? Number(size) : validAddress(size) ? parseMask(size) : null;
  if (prefix === null || prefix > 32) return null;
  // The network part only: 10.0.50.7/24 means the 10.0.50.0 subnet.
  const mask = maskOf(prefix).split(".").map(Number);
  const network = address.split(".").map((part, index) => Number(part) & mask[index]).join(".");
  return `${network}/${maskOf(prefix)}`;
}

export function scopedTo(state: MachineState, group: string, address: string) {
  const found = state.firewall.find((item) => item.displayGroup.toLowerCase() === group.toLowerCase());
  return Boolean(found?.enabled && found.remoteAddress && found.remoteAddress.toLowerCase() === (normalizeRemoteAddress(address) ?? "").toLowerCase());
}

function param(tokens: string[], names: string[]) {
  const index = tokens.findIndex((token) => names.includes(token.toLowerCase()));
  return index >= 0 ? tokens[index + 1] : undefined;
}

function hasFlag(tokens: string[], names: string[]) {
  return tokens.some((token) => names.includes(token.toLowerCase()));
}

function service(state: MachineState) {
  return state.services.find((item) => item.name.toLowerCase() === "winrm");
}

export function remotingReady(state: MachineState) {
  const winrm = service(state);
  const group = state.firewall.find((item) => item.displayGroup === WINRM_GROUP);
  return Boolean(state.remoting?.listener && winrm?.status === "Running" && winrm.startup === "Automatic" && group?.enabled);
}

function configure(state: MachineState) {
  const next = structuredClone(state);
  const winrm = service(next);
  if (winrm) {
    winrm.status = "Running";
    winrm.startup = "Automatic";
  }
  const group = next.firewall.find((item) => item.displayGroup === WINRM_GROUP);
  if (group) group.enabled = true;
  next.remoting = { listener: true };
  return next;
}

function setupLines(state: MachineState) {
  const winrm = service(state);
  const lines: string[] = [];
  if (winrm && (winrm.status !== "Running" || winrm.startup !== "Automatic")) {
    lines.push("WinRM has been updated to receive requests.", "WinRM service type changed successfully.");
    if (winrm.status !== "Running") lines.push("WinRM service started.");
  } else lines.push("WinRM is already set up to receive requests on this computer.");
  lines.push("WinRM has been updated for remote management.");
  if (!state.remoting?.listener) lines.push("Created a WinRM listener on HTTP://* to accept WS-Man requests to any IP on this machine.");
  return lines;
}

// Returns null when the statement is not one of these commands.
export function remotingStep(state: MachineState, statement: string): RemotingResult | null {
  const stages = statement.split("|").map((stage) => stage.trim());
  const tokens = tokenize(stages[0]);
  const name = (tokens[0] ?? "").toLowerCase();
  const rest = tokens.slice(1);

  if (name === "enable-psremoting") {
    if (remotingReady(state)) return { state, lines: ["WinRM is already set up to receive requests on this computer.", "WinRM is already set up for remote management on this computer."] };
    const lines = setupLines(state);
    const next = configure(state);
    if (hasFlag(rest, ["-force"])) return { state: next, lines };
    return {
      state,
      lines: [
        "",
        "WinRM Quick Configuration",
        "Running command \"Set-WSManQuickConfig\" to enable remote management of this computer by using the Windows Remote Management (WinRM) service.",
        " This includes:",
        "    1. Starting or restarting (if already started) the WinRM service",
        "    2. Setting the WinRM service startup type to Automatic",
        "    3. Creating a listener to accept requests on any IP address",
        "    4. Enabling Windows Firewall inbound rule exceptions for WS-Management traffic (for http only).",
        "",
        "Do you want to continue?",
        '[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"):',
      ],
      confirm: { prompt: "confirm", action: { type: "replace", state: next } },
    };
  }

  if (name === "winrm" || name === "winrm.cmd") {
    if ((rest[0] ?? "").toLowerCase() !== "quickconfig" && (rest[0] ?? "").toLowerCase() !== "qc") return { state, lines: ["Windows Remote Management Command Line Tool", "", "Type \"winrm quickconfig\" to set up remote management on this computer."] };
    if (remotingReady(state)) return { state, lines: ["WinRM service is already running on this machine.", "WinRM is already set up for remote management on this computer."] };
    const lines = setupLines(state);
    const next = configure(state);
    if (hasFlag(rest, ["-q", "-quiet", "/q", "/quiet"])) return { state: next, lines };
    return {
      state,
      lines: [
        "WinRM service is not set up to allow remote access to this machine for management.",
        "The following changes must be made:",
        "",
        "Set the WinRM service type to delayed auto start.",
        "Start the WinRM service.",
        "Create a WinRM listener on HTTP://* to accept WS-Man requests to any IP on this machine.",
        "Enable the WinRM firewall exception.",
        "",
        "Make these changes [y/n]?",
      ],
      confirm: { prompt: "cmd", action: { type: "replace", state: next } },
    };
  }

  if (name === "test-wsman") {
    const computer = param(rest, ["-computername", "-cn"]) ?? rest.find((token) => !token.startsWith("-"));
    const local = !computer || ["localhost", "127.0.0.1", ".", state.hostname.toLowerCase()].includes(computer.toLowerCase());
    if (!local) return { state, lines: [`Test-WSMan : <f:WSManFault xmlns:f="http://schemas.microsoft.com/wbem/wsman/1/wsmanfault" Code="2150859046" Machine="${state.hostname}"><f:Message>WinRM cannot process the request. The simulation only has this one server, so test it with -ComputerName localhost.</f:Message></f:WSManFault>`] };
    if (!state.remoting?.listener || service(state)?.status !== "Running") return { state, lines: [`Test-WSMan : ${NOT_LISTENING}`] };
    return {
      state,
      lines: [
        "",
        "wsmid           : http://schemas.dmtf.org/wbem/wsman/identity/1/wsmanidentity.xsd",
        "ProtocolVersion : http://schemas.dmtf.org/wbem/wsman/1/wsman.xsd",
        "ProductVendor   : Microsoft Corporation",
        "ProductVersion  : OS: 0.0.0 SP: 0.0 Stack: 3.0",
      ],
    };
  }

  if (name === "set-netfirewallrule") {
    const group = param(rest, ["-displaygroup"]);
    const address = param(rest, ["-remoteaddress"]);
    if (!group) return { state, lines: ["Set-NetFirewallRule : This simulation changes rules by group: use -DisplayGroup \"Remote Desktop\" -RemoteAddress <address>."] };
    const found = state.firewall.find((item) => item.displayGroup.toLowerCase() === group.toLowerCase());
    if (!found) return { state, lines: [`Set-NetFirewallRule : No MSFT_NetFirewallRule objects found with property 'DisplayGroup' equal to '${group}'.  Verify the value of the property and retry.`] };
    const next = structuredClone(state);
    const target = next.firewall.find((item) => item.displayGroup === found.displayGroup);
    if (!target) return { state, lines: [] };
    if (address !== undefined) {
      const normalized = normalizeRemoteAddress(address);
      if (!normalized) return { state, lines: [`Set-NetFirewallRule : Invalid remote address '${address}'. Use Any, LocalSubnet, an address, or a subnet such as 10.0.50.0/24.`] };
      target.remoteAddress = normalized;
    }
    const enabled = param(rest, ["-enabled"]);
    if (enabled !== undefined) target.enabled = /^true$/i.test(enabled);
    return { state: next, lines: [] };
  }

  if (name === "get-netfirewallrule" && stages.length === 2 && /^get-netfirewalladdressfilter$/i.test(tokenize(stages[1])[0] ?? "")) {
    const group = param(rest, ["-displaygroup"]) ?? rest.find((token) => !token.startsWith("-"));
    const found = group ? state.firewall.find((item) => item.displayGroup.toLowerCase() === group.toLowerCase()) : undefined;
    if (!group || !found) return { state, lines: [`Get-NetFirewallRule : No MSFT_NetFirewallRule objects found with property 'DisplayGroup' equal to '${group ?? ""}'.  Verify the value of the property and retry.`] };
    return { state, lines: ["", "LocalAddress  : Any", `RemoteAddress : ${found.remoteAddress ?? "Any"}`, ""] };
  }
  return null;
}
