import { createAzureState, DEVELOPERS_ID, HELP_DESK_ID, IT_ADMINS_ID } from "../azure";
import { lookup } from "../fs";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

const NOTES = `AZURE START-UP NOTES (Priya Raman, IT Director)
Subscription: Harborline-Azure (you are signed in as the cloud administrator, so you are Owner here).
Everything goes in East US (eastus): our staff and servers are in Atlanta and customer data has to stay in the United States.
Environments: rg-prod and rg-test, one resource group each.
Network: hub virtual network vnet-hub, 10.100.0.0/16, in rg-prod, with two subnets: snet-shared 10.100.1.0/24 and snet-app 10.100.2.0/24.
   The office uses 10.10.0.0/16 and the VPN uses 10.50.0.0/16, so do not use those.
Access (by group, never by person):
   IT-Admins   ${IT_ADMINS_ID}
   Help-Desk   ${HELP_DESK_ID}
   Developers  ${DEVELOPERS_ID}
   IT-Admins get Contributor on rg-test only. Nobody else needs anything today.
Cost: every resource group and every resource gets the tag CostCenter=1234.
   Budget: 500 a month for the whole subscription, an alert at 80% to cloud-costs@harborline.example.
   (A budget only warns, it does not stop spending.)
`;

// A cloud administrator's laptop signed in to a brand-new, empty Azure subscription.
export function createAzureAdmin(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "IT-CLOUD01";
  state.env.COMPUTERNAME = "IT-CLOUD01";
  state.azure = createAzureState();
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const folder = child(state, root, "C:\\Azure", "directory");
    child(state, folder, "C:\\Azure\\startup-notes.txt", "file", { content: NOTES });
  }
  return state;
}

export const azureAdmin = {
  id: "azure-admin",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createAzureAdmin,
};
