import { defaultDeploy, DEPLOY_UPDATE_FILE } from "../deploy";
import { aclTemplate, P } from "../security";
import type { FsNode, MachineState } from "../types";
import { child, createNode } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const DEPLOYMENT_SERVER_HOSTNAME = "HQ-DEP01";
export const DEPLOYMENT_SERVER_MACHINE_ID = "deployment-server";
const GIB = 1024 ** 3;

// HQ-DEP01: a harborline.local member server with no Windows Deployment Services role yet. D: is the data volume
// (D:\Images for captured images, D:\Updates and D:\Drivers for servicing), E: is the Windows installation media with
// boot.wim and install.wim, and R: is the system disk of the reference computer HQ-REF01, attached for capture and
// Sysprep. TEST-LT01 is a blank test laptop that boots from the network.
export function createDeploymentServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = DEPLOYMENT_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = DEPLOYMENT_SERVER_HOSTNAME;
  state.domain = "harborline.local";
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.20.30.25";
  adapter.gateway = "10.20.30.1";
  adapter.dns = ["10.20.30.10"];
  adapter.lease = { ipv4: "10.20.30.25", prefix: 24, gateway: "10.20.30.1", dns: ["10.20.30.10"] };
  state.lan = { peers: ["10.20.30.1", "10.20.30.10"] };
  state.features.push(
    { name: "WDS", displayName: "Windows Deployment Services", installed: false, depth: 0 },
    { name: "WDS-Deployment", displayName: "Deployment Server", installed: false, depth: 1 },
    { name: "WDS-Transport", displayName: "Transport Server", installed: false, depth: 1 },
  );
  state.services.push({ name: "WDSServer", displayName: "Windows Deployment Services Server", status: "Stopped", startup: "Manual" });

  const fs = state.fs;
  const volume = (letter: string, label: string, total: number) => {
    const root = createNode(state, null, `${letter}:\\`, "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
    fs.volumes.push({ letter, fileSystem: "NTFS", label, total, used: 0, rootId: root.id });
    return root;
  };
  const folder = (parent: FsNode, path: string) => child(state, parent, path, "directory");
  const file = (parent: FsNode, path: string, size: number, content: string) => {
    const node = child(state, parent, path, "file", { content });
    node.size = size;
    return node;
  };
  const data = volume("D", "Data", 200 * GIB);
  folder(data, "D:\\Images");
  folder(data, "D:\\Drivers");
  const updates = folder(data, "D:\\Updates");
  file(updates, DEPLOY_UPDATE_FILE, 612_000_000, "Windows 11 update KB5050009");
  const media = volume("E", "SSS_X64FRE_EN-US_DV9", 8 * GIB);
  const sources = folder(media, "E:\\sources");
  file(sources, "E:\\sources\\boot.wim", 520_000_000, "boot.wim");
  file(sources, "E:\\sources\\install.wim", 5_900_000_000, "install.wim");
  folder(sources, "E:\\sources\\sxs");
  const reference = volume("R", "HQ-REF01", 60 * GIB);
  const windows = folder(reference, "R:\\Windows");
  const system32 = folder(windows, "R:\\Windows\\System32");
  const sysprep = folder(system32, "R:\\Windows\\System32\\Sysprep");
  file(sysprep, "R:\\Windows\\System32\\Sysprep\\sysprep.exe", 1_200_000, "sysprep.exe");
  folder(reference, "R:\\Program Files");

  state.deploy = defaultDeploy();
  return state;
}

export const deploymentServer = {
  id: DEPLOYMENT_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createDeploymentServer,
};
