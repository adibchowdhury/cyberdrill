import { GIB } from "../storage";
import { defaultIscsi } from "../iscsi";
import { aclTemplate, P } from "../security";
import type { Adapter, MachineState, SimDisk } from "../types";
import { createNode } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const ISCSI_SERVER_HOSTNAME = "HQ-FS01";
export const ISCSI_SERVER_MACHINE_ID = "iscsi-file-server";

const storageCard = (alias: string, ifIndex: number, mac: string, ipv4: string): Adapter => ({
  alias,
  ifIndex,
  description: "Microsoft Hyper-V Network Adapter #" + (ifIndex - 3),
  mac,
  dhcp: false,
  ipv4,
  prefix: 24,
  gateway: "",
  dns: [],
  dnsFromDhcp: false,
  suffix: "",
  lease: { ipv4, prefix: 24, gateway: "", dns: [] },
});

// HQ-FS01: a file server with its office network card (Ethernet) and two storage network cards on separate switches
// (Storage1 on 10.20.50.0/24, Storage2 on 10.20.51.0/24), one local data disk (D:), and a new array that presents one
// 500 GB LUN. The iSCSI service is stopped, Multipath I/O is not installed and nothing is connected yet.
export function createIscsiFileServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = ISCSI_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = ISCSI_SERVER_HOSTNAME;
  state.adapters.push(storageCard("Storage1", 5, "00-15-5D-0A-14-2D", "10.20.50.21"), storageCard("Storage2", 6, "00-15-5D-0A-14-2E", "10.20.51.21"));
  state.features.push({ name: "Multipath-IO", displayName: "Multipath I/O", installed: false, depth: 0 });
  state.services.push({ name: "MSiSCSI", displayName: "Microsoft iSCSI Initiator Service", status: "Stopped", startup: "Manual" });
  const root = createNode(state, null, "D:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  state.fs.volumes.push({ letter: "D", fileSystem: "NTFS", label: "Local data", total: 200 * GIB, used: 40 * GIB, rootId: root.id });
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
  // A new LUN arrives offline, read-only and not initialized, as the SAN policy of Windows Server sets it.
  const lun = (number: number): SimDisk => disk(number, 500 * GIB, { friendlyName: "STORMLINE HQ-SAN01 LUN 0", online: false, readOnly: true, style: "RAW", bus: "iSCSI", hidden: true });
  state.storage = {
    pools: [],
    virtualDisks: [],
    disks: [
      disk(0, state.fs.volumes[0].total + GIB, { boot: true, partitions: [{ number: 1, letter: "C", size: state.fs.volumes[0].total, formatted: true }] }),
      disk(1, 200 * GIB, { partitions: [{ number: 1, letter: "D", size: 200 * GIB, formatted: true }] }),
      lun(2),
      lun(3),
    ],
  };
  state.iscsi = defaultIscsi();
  return state;
}

export const iscsiFileServer = {
  id: ISCSI_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createIscsiFileServer,
};
