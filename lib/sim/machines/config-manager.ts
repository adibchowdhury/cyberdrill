import { lookup } from "../fs";
import type { CmDevice, MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

const WORKSTATION = "Microsoft Windows NT Workstation 10.0";
const SERVER = "Microsoft Windows NT Server 10.0";

const device = (name: string, resourceId: number, os: string, client: boolean, lastActive: string): CmDevice => ({ name, resourceId, os, client, lastActive });

const REPORT = `FIRST INVENTORY REPORT (site HQ1)
Device      Client installed   Last hardware inventory   Notes
HQ-PC014    Yes                2 days ago                Normal
HQ-PC022    Yes                31 days ago               Laptop, powered off in a drawer since the last site visit
HQ-PC031    No                 Never                     Found by Active Directory discovery, no client yet
HQ-PC040    Yes                3 days ago                Runs a portable CAD tool that is not in the installed programs list
HQ-SRV01    Yes                1 day ago                 File server, must not get the VPN client
HQ-CM01     Yes                1 day ago                 The site server itself
`;

const PLAN = `ROLLOUT PLAN DRAFT
1. Deploy the VPN client as Required to All Systems tonight.
2. Show leadership last month's installed programs numbers.
3. Turn on BitLocker remediation for every laptop at once.
4. Move every management workload to Intune this week.
`;

// HQ-CM01, the Configuration Manager site server for site HQ1. Discovery has found six devices; five have the client.
// There are no collections of our own, no applications and no baselines yet.
export function createConfigManager(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "HQ-CM01";
  state.env.COMPUTERNAME = "HQ-CM01";
  state.cm = {
    siteCode: "HQ1",
    nextCollection: 0,
    devices: [
      device("HQ-PC014", 16777220, WORKSTATION, true, "12/20/2026 4:51:10 PM"),
      device("HQ-PC022", 16777221, WORKSTATION, true, "11/21/2026 9:02:44 AM"),
      device("HQ-PC031", 16777222, WORKSTATION, false, ""),
      device("HQ-PC040", 16777223, WORKSTATION, true, "12/19/2026 2:30:05 PM"),
      device("HQ-SRV01", 16777224, SERVER, true, "12/21/2026 11:18:33 PM"),
      device("HQ-CM01", 16777225, SERVER, true, "12/21/2026 11:59:00 PM"),
    ],
    collections: [],
    apps: [],
    deployments: [],
    items: [],
    baselines: [],
  };
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const folder = child(state, root, "C:\\Reports", "directory");
    child(state, folder, "C:\\Reports\\first-inventory-report.txt", "file", { content: REPORT });
    child(state, folder, "C:\\Reports\\rollout-plan-draft.txt", "file", { content: PLAN });
  }
  return state;
}

export const configManager = {
  id: "config-manager",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createConfigManager,
};
