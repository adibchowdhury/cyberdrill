import { lookup } from "../fs";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const WAREHOUSE_PC_HOSTNAME = "WH-PC04";
export const WAREHOUSE_PC_MACHINE_ID = "warehouse-pc";

// A warehouse PC on 10.0.20.0/24 with a static default gateway that points at an address nothing answers on.
export function createWarehousePc(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = WAREHOUSE_PC_HOSTNAME;
  state.env.COMPUTERNAME = WAREHOUSE_PC_HOSTNAME;
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.0.20.57";
  adapter.gateway = "10.0.20.254";
  adapter.dns = ["10.0.10.10", "10.0.10.11"];
  adapter.suffix = "corp.local";
  adapter.lease = { ipv4: "10.0.20.57", prefix: 24, gateway: "10.0.20.1", dns: ["10.0.10.10", "10.0.10.11"] };
  state.lan = {
    peers: ["10.0.20.1", "10.0.20.30"],
    routed: ["10.0.10.1", "10.0.10.10", "10.0.10.11", "10.0.10.20", "8.8.8.8"],
    names: {
      "hq-fs01.corp.local": { address: "10.0.10.20" },
      "dc01.corp.local": { address: "10.0.10.10" },
      "dc02.corp.local": { address: "10.0.10.11" },
      "wh-printer01.corp.local": { address: "10.0.20.30" },
      "www.example.com": { address: "93.184.216.34", external: true },
    },
    dnsNames: { "10.0.10.10": "dc01.corp.local", "10.0.10.11": "dc02.corp.local" },
    sessions: [{ foreign: "10.0.10.20", port: 445, localPort: 50123, pid: 4 }],
  };
  const root = lookup(state.fs, "C:\\").node;
  if (root) child(state, root, "C:\\IT", "directory");
  return state;
}

export const warehousePc = {
  id: WAREHOUSE_PC_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createWarehousePc,
};
