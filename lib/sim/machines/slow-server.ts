import { defaultAccounts } from "../accounts";
import { lookup } from "../fs";
import type { MachineState, Process } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const SLOW_SERVER_HOSTNAME = "INV01";
export const SLOW_SERVER_MACHINE_ID = "slow-server";

// The process that is slowing the server down. It is a user process, not a service.
export const RUNAWAY = { pid: 5812, name: "BatchExport", user: "INV01\\jlindqvist" };
// The processes a careful administrator must leave running.
export const KEEP_RUNNING = ["System", "lsass", "sqlservr", "InventoryScan", "spoolsv"];

const SYSTEM = "NT AUTHORITY\\SYSTEM";
const NETWORK = "NT AUTHORITY\\NETWORK SERVICE";

function process(pid: number, name: string, user: string, values: Partial<Process>): Process {
  return { pid, name, session: 0, user, handles: 200, npm: 8, pm: 2000, ws: 6000, cpuSeconds: 1, cpuPercent: 0, diskMBps: 0, services: [], ...values };
}

export function createSlowServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = SLOW_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = SLOW_SERVER_HOSTNAME;
  const person = (name: string, rid: number, fullName: string, description: string) => ({ name, rid, fullName, description, enabled: true, passwordLength: 14 });
  state.accounts = defaultAccounts([person("jlindqvist", 1001, "Jonas Lindqvist", "Warehouse reporting"), person("sortiz", 1002, "Sam Ortiz", "Warehouse Supervisor")]);
  state.processes = [
    process(4, "System", SYSTEM, { handles: 132, npm: 5, pm: 108, ws: 48, cpuSeconds: 214.5, cpuPercent: 1, protected: true }),
    process(112, "svchost", SYSTEM, { handles: 248, pm: 1840, ws: 6420, cpuSeconds: 18.41, cpuPercent: 1, services: ["BrokerInfrastructure", "DcomLaunch", "PlugPlay"] }),
    process(412, "svchost", NETWORK, { handles: 390, npm: 18, pm: 6120, ws: 15440, cpuSeconds: 9.62, cpuPercent: 0, services: ["Dnscache", "LanmanServer", "W32Time"] }),
    process(684, "lsass", SYSTEM, { handles: 612, npm: 14, pm: 4280, ws: 12100, cpuSeconds: 41.08, cpuPercent: 1, services: ["KeyIso", "SamSs"], protected: true }),
    process(1288, "spoolsv", SYSTEM, { handles: 276, npm: 11, pm: 2140, ws: 7088, cpuSeconds: 3.15, cpuPercent: 0, services: ["Spooler"] }),
    process(1904, "MsMpEng", SYSTEM, { handles: 904, npm: 31, pm: 142000, ws: 168400, cpuSeconds: 612.7, cpuPercent: 6, diskMBps: 0.4, services: ["WinDefend"] }),
    process(2210, "sqlservr", "INV01\\svc-sql", { handles: 1840, npm: 52, pm: 3420000, ws: 3894000, cpuSeconds: 2310.4, cpuPercent: 9, diskMBps: 3.1, services: ["MSSQL$INVENTORY"] }),
    process(2488, "InventoryScan", "INV01\\svc-scan", { handles: 420, npm: 22, pm: 88000, ws: 96200, cpuSeconds: 188.2, cpuPercent: 2, diskMBps: 0.6, services: ["InventoryScan"] }),
    process(2416, "explorer", "INV01\\Administrator", { session: 1, handles: 804, npm: 32, pm: 18440, ws: 42300, cpuSeconds: 2.4, cpuPercent: 0 }),
    process(4020, "powershell", "INV01\\Administrator", { session: 1, handles: 540, npm: 24, pm: 31220, ws: 45112, cpuSeconds: 0.88, cpuPercent: 0 }),
    process(RUNAWAY.pid, RUNAWAY.name, RUNAWAY.user, { session: 2, handles: 11890, npm: 96, pm: 6240000, ws: 6402000, cpuSeconds: 5421.9, cpuPercent: 87, diskMBps: 142.5, forceOnly: true }),
  ];
  state.restarts = 0;
  const root = lookup(state.fs, "C:\\").node;
  if (root) child(state, root, "C:\\Tickets", "directory");
  return state;
}

export const slowServer = {
  id: SLOW_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createSlowServer,
};
