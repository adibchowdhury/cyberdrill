import type { MachineState, TimeMachine } from "../types";
import { createStaffDomainController } from "./staff-domain-controller";
import { windowsServer2025 } from "./windows-server-2025";

export const MEMBER_OLD_PEER = "timesrv.old-office.local,0x8";

function machine(name: string, ip: string, role: TimeMachine["role"], offset: number, type: TimeMachine["config"]["type"], peers = ""): TimeMachine {
  return { name, ip, role, offset, config: { type, peers, reliable: false }, active: { type, peers }, lastSync: null };
}

// HQ-DC01 holds the PDC emulator role and is syncing from its own clock, which has drifted 11 minutes ahead. HQ-FS01 still points at a
// time server from the old office that no longer exists, and has drifted 9 minutes behind; ACC-PC07 follows the domain hierarchy, so it
// follows the DC's wrong clock. Users are being refused at sign-in because the clocks disagree by more than the 5 minutes Kerberos allows.
export function createTimeDriftDc(): MachineState {
  const state = createStaffDomainController();
  state.time = {
    diagnosed: false,
    machines: [
      machine("HQ-DC01", "10.20.30.10", "pdc", 660, "NT5DS"),
      machine("HQ-FS01", "10.20.30.20", "server", -540, "NTP", MEMBER_OLD_PEER),
      machine("ACC-PC07", "10.20.30.57", "workstation", 660, "NT5DS"),
    ],
  };
  return state;
}

export const timeDriftDc = {
  id: "time-drift-dc",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createTimeDriftDc,
};
