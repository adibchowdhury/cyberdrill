import { aclTemplate, P } from "../security";
import type { MachineState } from "../types";
import { createNode } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const INVENTORY_SERVER_HOSTNAME = "HQ-FS01";
export const INVENTORY_SERVER_MACHINE_ID = "inventory-server";

const GIB = 1024 ** 3;

export function createInventoryServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = INVENTORY_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = INVENTORY_SERVER_HOSTNAME;
  const system = state.fs.volumes.find((volume) => volume.letter === "C");
  if (system) system.used = 52.4 * GIB;
  const root = createNode(state, null, "D:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  state.fs.volumes.push({ letter: "D", fileSystem: "NTFS", label: "Data", total: 250 * GIB, used: 187.5 * GIB, rootId: root.id });
  state.hotfixes = [
    { id: "KB5048667", description: "Security Update", installedBy: "NT AUTHORITY\\SYSTEM", installedOn: "2026-10-14T00:00:00" },
    { id: "KB5049981", description: "Update", installedBy: "NT AUTHORITY\\SYSTEM", installedOn: "2026-11-11T00:00:00" },
    { id: "KB5050009", description: "Security Update", installedBy: "HQ-FS01\\Administrator", installedOn: "2026-12-09T00:00:00" },
  ];
  return state;
}

export const inventoryServer = {
  id: INVENTORY_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createInventoryServer,
};
