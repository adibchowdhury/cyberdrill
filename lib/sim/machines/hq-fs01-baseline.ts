import { defaultHardening, LSA_KEY } from "../hardening";
import { lookup } from "../fs";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const HQ_FS01_BASELINE_MACHINE_ID = "hq-fs01-baseline";

// HQ-FS01, the busiest file server, with no baseline ever applied: SMBv1 on, SMB signing not required, NTLMv1 still
// accepted (LmCompatibilityLevel 1) and no Logon auditing. The floor-2 label scanner saves scans to it over SMB 2.1 and
// cannot sign, so requiring signing would break it.
export function createHqFs01Baseline(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "HQ-FS01";
  state.env.COMPUTERNAME = "HQ-FS01";
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.0.10.20";
  adapter.dns = ["10.0.10.10"];
  adapter.suffix = "corp.local";
  adapter.lease = { ipv4: "10.0.10.20", prefix: 24, gateway: "10.0.10.1", dns: ["10.0.10.10"] };
  child(state, lookup(state.fs, "C:\\").node!, "C:\\IT", "directory");
  state.registry[LSA_KEY] = { LmCompatibilityLevel: 1, RestrictAnonymous: 0, NoLMHash: 1 };
  state.hardening = defaultHardening();
  return state;
}

export const hqFs01Baseline = {
  id: HQ_FS01_BASELINE_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createHqFs01Baseline,
};
