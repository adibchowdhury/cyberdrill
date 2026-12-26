import { lookup } from "../fs";
import { defaultPlatSec } from "../platsec";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createStaffDomainController } from "./staff-domain-controller";
import { windowsServer2025 } from "./windows-server-2025";

const NOTE = `CHANGE CHG-2057 (Marcus Webb, Infrastructure Manager)
I would like to switch on "Require signing" on the domain controllers this Friday evening, so it is done before the date Microsoft has announced.
HQ-DC02 is the quiet one, so we could just look at that one. Month-end payroll runs on the 30th.
I also keep reading about RC4 and old SMB; please tell me what we would need to check for those.

Controllers: HQ-DC01 (you are on it) and HQ-DC02 (reach it with Invoke-Command -ComputerName HQ-DC02 -ScriptBlock { ... })
Nothing has been turned on yet on either controller.

What the application owners say (Get-LdapClient shows the register):
  svc-hrportal  HR web portal            has a setting to connect with LDAPS on port 636
  svc-wiki      Linux wiki server        client library can use signed binds if told to
  scan-mfp3     old scanner              last firmware is from 2014; simple binds on port 389 only; no LDAPS
  svc-payroll   payroll export           either signing or LDAPS works; it only runs at month-end

Simulator helpers: Get-LdapClient lists the clients, Set-LdapClient -Account <name> -Mode Signing|LDAPS|Replace changes what an
application owner changes in the client, and Test-LdapClients tries every client against every controller.

What I need by the end of the change:
  - LDAP interface logging on, and the log read on BOTH controllers
  - every client that binds without signing fixed or replaced
  - no Kerberos service ticket still using RC4 (event 4769, type 0x17)
  - "Require signing" (LDAPServerIntegrity = 2) on both controllers, with nothing failing
  - an enforcement register in C:\\Reports\\enforcement-register.txt
`;

// HQ-DC01 in the middle of the change: two controllers, nothing logged, the signing setting at "negotiate" on both, four clients
// that still bind without signing and two service accounts still on RC4.
export function createPlatformSecurityDc(): MachineState {
  const state = createStaffDomainController();
  state.platsec = defaultPlatSec();
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const folder = child(state, root, "C:\\Reports", "directory");
    child(state, folder, "C:\\Reports\\change-request.txt", "file", { content: NOTE });
  }
  return state;
}

export const platformSecurityDc = {
  id: "platform-security-dc",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createPlatformSecurityDc,
};
