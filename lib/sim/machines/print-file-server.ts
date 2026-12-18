import { defaultAccounts } from "../accounts";
import { defaultSharing } from "../sharing";
import { aclTemplate, P } from "../security";
import type { MachineState } from "../types";
import { child, createNode } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const PRINT_FILE_SERVER_HOSTNAME = "HQ-FS01";
export const PRINT_FILE_SERVER_MACHINE_ID = "print-file-server";
export const MARKETING_PRINTER_ADDRESS = "10.0.20.40";

const GIB = 1024 ** 3;

// HQ-FS01: the file and print server, with a Marketing folder nobody has shared yet and a printer nobody has added yet.
export function createPrintFileServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = PRINT_FILE_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = PRINT_FILE_SERVER_HOSTNAME;
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.0.10.20";
  adapter.lease = { ipv4: "10.0.10.20", prefix: 24, gateway: "10.0.10.1", dns: ["10.0.10.10"] };
  state.lan = { peers: ["10.0.10.1", "10.0.10.10"], routed: [MARKETING_PRINTER_ADDRESS] };
  const person = (name: string, rid: number, fullName: string, description: string) => ({ name, rid, fullName, description, enabled: true, passwordLength: 14 });
  state.accounts = defaultAccounts([
    person("dana", 1001, "Dana Reyes", "Marketing Manager"),
    person("luis", 1002, "Luis Ortega", "Marketing Designer"),
    person("mei", 1003, "Mei Tanaka", "Marketing Coordinator"),
    person("ivy", 1004, "Ivy Brooks", "Finance intern"),
  ]);
  state.accounts.groups.push({ name: "Marketing", description: "The Marketing team", members: ["dana", "luis", "mei"] });
  const fs = state.fs;
  fs.principals.push(
    ...state.accounts.users.filter((user) => user.rid >= 1000).map((user) => ({ name: user.name, kind: "user" as const, members: [] })),
    { name: "Marketing", kind: "group" as const, members: ["dana", "luis", "mei"] },
  );
  const users = fs.principals.find((item) => item.name === P.users);
  if (users) users.members = state.accounts.users.filter((user) => user.rid >= 1000).map((user) => user.name);

  const root = createNode(state, null, "D:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  fs.volumes.push({ letter: "D", fileSystem: "NTFS", label: "Data", total: 500 * GIB, used: 0, rootId: root.id });
  const marketing = child(state, root, "D:\\Marketing", "directory");
  child(state, marketing, "D:\\Marketing\\Brand-guidelines.pdf", "file", { content: "Brand guidelines" });
  child(state, marketing, "D:\\Marketing\\Campaign-calendar.xlsx", "file", { content: "Campaign calendar" });
  state.sharing = defaultSharing();
  return state;
}

export const printFileServer = {
  id: PRINT_FILE_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createPrintFileServer,
};
