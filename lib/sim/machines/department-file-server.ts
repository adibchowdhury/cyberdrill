import { defaultAccounts } from "../accounts";
import { defaultFileServices } from "../fileservices";
import { lookup } from "../fs";
import { aclTemplate, P } from "../security";
import { defaultSharing } from "../sharing";
import type { MachineState } from "../types";
import { child, createNode } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const DEPARTMENT_FILE_SERVER_HOSTNAME = "HQ-FS01";
export const DEPARTMENT_FILE_SERVER_MACHINE_ID = "department-file-server";
export const DEPARTMENTS = ["Finance", "Marketing", "Shipping"] as const;

const GIB = 1024 ** 3;

// HQ-FS01: a domain member with a data volume D:, one empty folder per department under D:\Shares, an empty D:\DFSRoots, and none of the file
// services installed yet (DFS Namespaces and File Server Resource Manager are role services the learner adds).
export function createDepartmentFileServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = DEPARTMENT_FILE_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = DEPARTMENT_FILE_SERVER_HOSTNAME;
  state.domain = "harborline.local";
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.20.30.20";
  adapter.gateway = "10.20.30.1";
  adapter.dns = ["10.20.30.10", "10.20.30.11"];
  adapter.lease = { ipv4: "10.20.30.20", prefix: 24, gateway: "10.20.30.1", dns: ["10.20.30.10", "10.20.30.11"] };
  state.lan = { peers: ["10.20.30.1", "10.20.30.10"] };
  state.accounts = defaultAccounts([]);
  for (const department of DEPARTMENTS) state.accounts.groups.push({ name: `${department}-Modify`, description: `${department} staff who change files`, members: [] });
  state.fs.principals.push(...DEPARTMENTS.map((department) => ({ name: `${department}-Modify`, kind: "group" as const, members: [] })));
  const features = ["FS-FileServer"];
  for (const feature of state.features) if (features.includes(feature.name)) feature.installed = true;
  const root = createNode(state, null, "D:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  state.fs.volumes.push({ letter: "D", fileSystem: "NTFS", label: "Data", total: 500 * GIB, used: 0, rootId: root.id });
  const shares = child(state, root, "D:\\Shares", "directory");
  for (const department of DEPARTMENTS) child(state, shares, `D:\\Shares\\${department}`, "directory");
  child(state, root, "D:\\DFSRoots", "directory");
  const c = lookup(state.fs, "C:\\").node;
  if (c) child(state, c, "C:\\IT", "directory");
  state.sharing = defaultSharing();
  state.fileServices = defaultFileServices();
  return state;
}

export const departmentFileServer = {
  id: DEPARTMENT_FILE_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createDepartmentFileServer,
};
