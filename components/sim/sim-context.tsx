"use client";

import { createContext, useContext } from "react";
import type { Action, FsFailure, MachineState } from "@/lib/sim/types";

export type Launch =
  | { kind: "powershell" }
  | { kind: "cmd" }
  | { kind: "explorer"; path: string }
  | { kind: "notepad"; path?: string }
  | { kind: "coming-soon"; label: string }
  | { kind: "recycle" };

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
};

export const SimContext = createContext<SimApi | null>(null);

export function useSim() {
  const value = useContext(SimContext);
  if (!value) throw new Error("The simulation shell is not available.");
  return value;
}
