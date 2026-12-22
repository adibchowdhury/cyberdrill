import { lookup } from "../fs";
import type { MachineState, VulnHost } from "../types";
import { DB_STALE, DOMAIN_PASSWORD } from "../vuln";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

const NOTE = `VULNERABILITY SCANNING, first credentialed scan (Priya's notes)
The scanner is SCAN01 (192.168.50.20). The scan account is svc-scan. Scans go out with the "Credentialed Patch Audit" policy.

Servers
  HQ-WEB01   192.168.50.10  public website (internet-facing)
  HQ-FS01    192.168.50.11  finance file share
  HQ-APP02   192.168.50.12  finance app server
  HQ-DB01    192.168.50.13  SQL server in a workgroup. It has a LOCAL svc-scan account, set up by the vendor.
  HQ-OLD01   192.168.50.14  label printing. The vendor will not allow patching.
  LAB-TEST01 192.168.50.15  isolated test VLAN, no data

Where things stand
- Our baseline disables the Remote Registry service. The scan needs it, so APP02 gets a documented exception.
- svc-scan is a member of Domain Admins today. That is more than a scan needs.
- Patches and updates for the web and file servers are on the update share. wusa takes the .msu file.
- Passwords are never written in documents. Store the scan credentials in the scanner's credential store (hlscan).
`;

const host = (name: string, ip: string, extra: Partial<VulnHost> = {}): VulnHost => ({
  name,
  ip,
  smbFrom: ["192.168.50.20"],
  regStartup: "Manual",
  regRunning: true,
  hotfixes: ["KB5088001"],
  smb1: false,
  restartPending: [],
  ...extra,
});

// SCAN01: the scan server. Six servers sit behind it, and the first credentialed scan fails on three of them.
export function createScanServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "SCAN01";
  state.env.COMPUTERNAME = "SCAN01";
  state.vuln = {
    scannerIp: "192.168.50.20",
    hosts: [
      host("HQ-WEB01", "192.168.50.10"),
      host("HQ-FS01", "192.168.50.11", { smbFrom: [] }),
      host("HQ-APP02", "192.168.50.12", { regStartup: "Disabled", regRunning: false, smb1: true }),
      host("HQ-DB01", "192.168.50.13", { hotfixes: ["KB5088001", "KB5088888"], local: { locked: true, password: "Real-Sc@n-Pass-9", tokenFilter: false } }),
      host("HQ-OLD01", "192.168.50.14", { hotfixes: ["KB4012000"] }),
      host("LAB-TEST01", "192.168.50.15"),
    ],
    domainAdmins: ["Administrator", "svc-scan"],
    scannerAdmins: ["svc-scan"],
    stored: { domain: DOMAIN_PASSWORD, "HQ-DB01": DB_STALE },
    decisions: {},
    scans: [],
    changes: 0,
    hotfixChecked: [],
  };
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const it = child(state, root, "C:\\IT", "directory");
    child(state, it, "C:\\IT\\scan-notes.txt", "file", { content: NOTE });
  }
  return state;
}

export const scanServer = {
  id: "scan-server",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createScanServer,
};
