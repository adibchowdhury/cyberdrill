import { lookup } from "../fs";
import type { MachineState } from "../types";
import { ADVANCED_KEY, CRASH_KEY, DESKTOP_KEY, MACHINE_ENV_KEY, MEMORY_KEY, METRICS_KEY, USER_ENV_KEY, VISUAL_KEY } from "../workstation";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const NEW_WORKSTATION_HOSTNAME = "LENA-PC";
export const NEW_WORKSTATION_MACHINE_ID = "new-workstation";

export function createNewWorkstation(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = NEW_WORKSTATION_HOSTNAME;
  state.env.COMPUTERNAME = NEW_WORKSTATION_HOSTNAME;
  state.env.PATH = "C:\\Windows\\system32;C:\\Windows";
  const root = lookup(state.fs, "C:\\").node;
  if (root) child(state, root, "C:\\Tools", "directory");
  // A fresh install: default visual effects, a fixed-size page file and automatic memory dumps.
  state.registry[MACHINE_ENV_KEY] = { Path: "C:\\Windows\\system32;C:\\Windows", TEMP: "C:\\Windows\\TEMP" };
  state.registry[USER_ENV_KEY] = { TEMP: "C:\\Users\\Administrator\\AppData\\Local\\Temp" };
  state.registry[VISUAL_KEY] = { VisualFXSetting: 0 };
  state.registry[ADVANCED_KEY] = { TaskbarAnimations: 1, ListviewShadow: 1 };
  state.registry[DESKTOP_KEY] = { FontSmoothing: "2" };
  state.registry[METRICS_KEY] = { MinAnimate: "1" };
  state.registry[MEMORY_KEY] = { PagingFiles: "C:\\pagefile.sys 4096 4096" };
  state.registry[CRASH_KEY] = { CrashDumpEnabled: 7 };
  return state;
}

export const newWorkstation = {
  id: NEW_WORKSTATION_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createNewWorkstation,
};
