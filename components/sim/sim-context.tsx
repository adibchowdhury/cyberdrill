"use client";

import { createContext, useContext } from "react";
import type { MutableRefObject } from "react";
import type { Action, ConsoleLaunch, FsFailure, MachineState } from "@/lib/sim/types";

export type Launch =
  | { kind: "powershell" }
  | { kind: "cmd" }
  | { kind: "explorer"; path: string }
  | { kind: "notepad"; path?: string }
  | { kind: "coming-soon"; label: string }
  | { kind: "recycle" }
  | { kind: "registry" }
  | { kind: "windows-security" }
  | { kind: "firmware" }
  | { kind: "task-manager" }
  | { kind: "server-manager" }
  | { kind: "roles" }
  | { kind: "network" }
  | { kind: "adapter"; view: "status" | "details" | "properties" | "ipv4"; alias: string }
  | { kind: "system"; tab: "computer" | "hardware" | "advanced" | "remote" }
  | { kind: "settings"; page: string }
  | { kind: "control"; page: string }
  | { kind: "mmc"; snapins?: string[] };

export function consoleToLaunch(launch: ConsoleLaunch): Launch {
  if (launch.kind === "system") return { kind: "system", tab: launch.tab ?? "computer" };
  if (launch.kind === "mmc") return { kind: "mmc", snapins: launch.snapins };
  if (launch.kind === "control") return { kind: "control", page: "home" };
  if (launch.kind === "settings") return { kind: "settings", page: launch.page };
  if (launch.kind === "explorer") return { kind: "explorer", path: "This PC" };
  if (launch.kind === "network") return { kind: "network" };
  if (launch.kind === "server-manager") return { kind: "server-manager" };
  if (launch.kind === "powershell") return { kind: "powershell" };
  if (launch.kind === "cmd") return { kind: "cmd" };
  if (launch.kind === "registry") return { kind: "registry" };
  if (launch.kind === "windows-security") return { kind: "windows-security" };
  if (launch.kind === "task-manager") return { kind: "task-manager" };
  return { kind: "notepad" };
}

export type SimApi = {
  state: MachineState;
  dispatch: (action: Action) => FsFailure | null;
  bounds: { width: number; height: number };
  reduced: boolean;
  openLaunch: (launch: Launch) => void;
  requestClose: (id: string) => void;
  registerCloser: (id: string, close: () => void) => () => void;
  restart: (alreadyApplied?: boolean) => void;
  signOut: () => void;
  shutDown: () => void;
  stateRef?: MutableRefObject<MachineState>;
};

export const DemoInputContext = createContext<string | null>(null);
export const DemoRunContext = createContext<MutableRefObject<((line: string) => void) | null> | null>(null);
export const DemoSeedContext = createContext<string[] | null>(null);

export function useDemoInput() {
  return useContext(DemoInputContext);
}

export function useDemoRun() {
  return useContext(DemoRunContext);
}

export function useDemoSeed() {
  return useContext(DemoSeedContext);
}

export const SimContext = createContext<SimApi | null>(null);

export function useSim() {
  const value = useContext(SimContext);
  if (!value) throw new Error("The simulation shell is not available.");
  return value;
}
