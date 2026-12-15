import { defaultAccounts } from "../accounts";
import { GIB } from "../storage";
import { aclTemplate, P } from "../security";
import type { MachineState, SimDisk } from "../types";
import { child, createNode } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const STORAGE_SERVER_HOSTNAME = "HQ-FS01";
export const STORAGE_SERVER_MACHINE_ID = "storage-server";

export type SeedFolder = { path: string; files: { name: string; size: number; content: string }[] };

// 480 GB of 500 GB used (96%). Each file stands for a block of data of the stated size.
export const DATA_FOLDERS: SeedFolder[] = [
  { path: "D:\\Archive2023", files: [{ name: "ledger-2023.bak", size: 120 * GIB, content: "2023 ledger backup" }] },
  { path: "D:\\Projects", files: [{ name: "site-photos.zip", size: 210 * GIB, content: "site photos" }] },
  { path: "D:\\Shares", files: [{ name: "department-shares.vhdx", size: 150 * GIB, content: "department shares" }] },
];

export function createStorageServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = STORAGE_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = STORAGE_SERVER_HOSTNAME;
  state.accounts = defaultAccounts([]);
  const fs = state.fs;
  const root = createNode(state, null, "D:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  fs.volumes.push({ letter: "D", fileSystem: "NTFS", label: "Data", total: 500 * GIB, used: 0, rootId: root.id });
  let used = 0;
  for (const folder of DATA_FOLDERS) {
    const directory = child(state, root, folder.path, "directory");
    for (const file of folder.files) {
      const node = child(state, directory, `${folder.path}\\${file.name}`, "file", { content: file.content });
      node.size = file.size;
      used += file.size;
    }
  }
  fs.volumes[1].used = used;
  const disk = (number: number, size: number, extra: Partial<SimDisk>): SimDisk => ({
    number,
    friendlyName: "Msft Virtual Disk",
    size,
    online: true,
    readOnly: false,
    style: "GPT",
    boot: false,
    partitions: [],
    ...extra,
  });
  state.storage = {
    pools: [],
    virtualDisks: [],
    disks: [
      disk(0, fs.volumes[0].total + GIB, { boot: true, partitions: [{ number: 1, letter: "C", size: fs.volumes[0].total, formatted: true }] }),
      // Disk 1 is entirely D:, so D: has no adjacent free space to extend into.
      disk(1, 500 * GIB, { partitions: [{ number: 1, letter: "D", size: 500 * GIB, formatted: true }] }),
      disk(2, 500 * GIB, { online: false, style: "RAW" }),
      disk(3, 500 * GIB, { online: false, style: "RAW" }),
    ],
  };
  return state;
}

export const storageServer = {
  id: STORAGE_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createStorageServer,
};
