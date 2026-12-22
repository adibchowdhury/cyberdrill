import { lookup } from "../fs";
import type { FwRule, MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

const rule = (name: string, displayName: string, group: string, localPort: string, profile: string, remoteAddress: string): FwRule => ({
  name,
  displayName,
  group,
  direction: "Inbound",
  action: "Allow",
  enabled: true,
  profile,
  protocol: "TCP",
  localPort,
  remoteAddress,
});

const NOTE = `PEN TEST SUMMARY, HQ-FS01 (summary only)
- Port 445 (SMB) answered from the guest Wi-Fi subnet 192.168.40.0/24.
- Port 3389 (Remote Desktop) answered from every subnet we tried, including guest Wi-Fi.
- Port 6106 (an old backup agent that was uninstalled last year) still answered.
- The Public firewall profile was off on the server's network connection.
- Nothing was logged when the scanner was dropped, so the security team cannot say what else was tried.

SUBNET PLAN
Staff floor 1   192.168.10.0/24   needs the finance share (SMB 445)
Staff floor 2   192.168.30.0/24   needs the finance share (SMB 445)
Admin           192.168.20.0/24   admins and their Remote Desktop sessions
Guest Wi-Fi     192.168.40.0/24   must reach nothing on the servers
`;

// HQ-FS01 after a pen test: the Public profile is off, nothing dropped is logged, and four inbound allow rules say yes to
// far too much. The GPO "Server Firewall Policy" exists but is empty; the server has not pulled it yet.
export function createFirewallServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "HQ-FS01";
  state.env.COMPUTERNAME = "HQ-FS01";
  state.fw = {
    profiles: ["Domain", "Private", "Public"].map((name) => ({
      name,
      enabled: name !== "Public",
      defaultInbound: "Block",
      defaultOutbound: "Allow",
      logBlocked: false,
      logAllowed: false,
      logMaxKb: 4096,
    })),
    rules: [
      rule("FPS-SMB-In-TCP", "File and Printer Sharing (SMB-In)", "File and Printer Sharing", "445", "Any", "Any"),
      rule("RemoteDesktop-UserMode-In-TCP", "Remote Desktop - User Mode (TCP-In)", "Remote Desktop", "3389", "Any", "Any"),
      rule("LegacyBackupAgent-In", "Legacy backup agent (old product, uninstalled)", "", "6106", "Domain", "Any"),
      rule("HQFS01-RDP-Admin", "HQ-FS01 RDP from admin subnet", "", "3389", "Domain", "192.168.20.0/24"),
    ],
    nextRule: 1,
    gpo: { name: "corp.example.com\\Server Firewall Policy", rules: [], logBlocked: false, saved: false },
    sessions: {},
    applied: null,
    checkedActive: false,
    changes: 0,
    exports: [],
  };
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    child(state, root, "C:\\Backup", "directory");
    const it = child(state, root, "C:\\IT", "directory");
    child(state, it, "C:\\IT\\pen-test-summary.txt", "file", { content: NOTE });
  }
  return state;
}

export const firewallServer = {
  id: "firewall-server",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createFirewallServer,
};
