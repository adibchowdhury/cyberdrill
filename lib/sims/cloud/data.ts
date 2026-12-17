import { CLOUD_STATE_VERSION } from "./types";
import type { CloudResource, CloudState } from "./types";

export const USER_NAME = "alex.morgan@contoso.example";
export const TENANT_ID = "7d2a91c4-5e3b-4f08-b1a6-0c9e4d83f2a1";
export const PROD_ID = "5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10";
export const DEV_ID = "a84e0b93-61d7-4c2f-8e15-92f0d6b7c3e8";

function res(subscriptionId: string, resourceGroup: string, location: string, type: string, name: string, tags: Record<string, string> | null = null): CloudResource {
  return { name, type, location, resourceGroup, subscriptionId, tags };
}

/** The Contoso subscription the first project works in. Fictional names and IDs. */
export function createContosoCloud(): CloudState {
  const web = (type: string, name: string) => res(PROD_ID, "rg-web", "westeurope", type, name, { environment: "prod" });
  return {
    version: CLOUD_STATE_VERSION,
    subscriptions: [
      { id: DEV_ID, name: "Contoso-Dev", tenantId: TENANT_ID, state: "Enabled" },
      { id: PROD_ID, name: "Contoso-Prod", tenantId: TENANT_ID, state: "Enabled" },
    ],
    resourceGroups: [
      { name: "rg-web", location: "westeurope", subscriptionId: PROD_ID, tags: { environment: "prod" } },
      { name: "rg-data", location: "uksouth", subscriptionId: PROD_ID, tags: null },
      { name: "rg-network", location: "westeurope", subscriptionId: PROD_ID, tags: null },
      { name: "rg-dev-sandbox", location: "northeurope", subscriptionId: DEV_ID, tags: null },
    ],
    resources: [
      web("Microsoft.Compute/virtualMachines", "vm-web-01"),
      web("Microsoft.Compute/virtualMachines", "vm-web-02"),
      web("Microsoft.Network/networkInterfaces", "nic-web-01"),
      web("Microsoft.Network/networkInterfaces", "nic-web-02"),
      web("Microsoft.Network/publicIPAddresses", "pip-web-01"),
      web("Microsoft.Storage/storageAccounts", "stwebprod01"),
      res(PROD_ID, "rg-data", "uksouth", "Microsoft.Sql/servers", "sql-contoso-prod"),
      res(PROD_ID, "rg-data", "uksouth", "Microsoft.Sql/servers/databases", "sql-contoso-prod/orders"),
      res(PROD_ID, "rg-data", "uksouth", "Microsoft.Storage/storageAccounts", "stbackupprod01"),
      res(PROD_ID, "rg-network", "westeurope", "Microsoft.Network/virtualNetworks", "vnet-prod"),
      res(PROD_ID, "rg-network", "westeurope", "Microsoft.Network/networkSecurityGroups", "nsg-prod"),
      res(DEV_ID, "rg-dev-sandbox", "northeurope", "Microsoft.Compute/virtualMachines", "vm-test-01"),
      res(DEV_ID, "rg-dev-sandbox", "northeurope", "Microsoft.Network/virtualNetworks", "vnet-sandbox"),
    ],
    locks: [],
    cli: { signedIn: false, subscriptionId: DEV_ID },
    powershell: { signedIn: false, subscriptionId: DEV_ID },
    files: {},
    history: [],
    exports: [],
    notifications: [],
  };
}
