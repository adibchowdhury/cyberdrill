import { emptyGpoState, newGpo, DEFAULT_GPO_TIME, refresh } from "../grouppolicy";
import type { GpoSetting, MachineState } from "../types";
import { createStaffDomainController } from "./staff-domain-controller";
import { windowsServer2025 } from "./windows-server-2025";

const BASE = "DC=harborline,DC=local";
export const WORKSTATIONS_OU = `OU=Workstations,OU=Harborline,${BASE}`;
export const COMPANY_OU = `OU=Harborline,${BASE}`;

const setting = (side: GpoSetting["side"], key: string, name: string, type: string, value: string): GpoSetting => ({ side, kind: "policy", key, name, type, value });

// HQ-DC01 with Group Policy Management: harborline.local has OU=Harborline with OU=Staff (users), OU=Groups
// and an empty-of-policy OU=Workstations that holds ACC-PC07 (jlee signed in) and SHP-PC03 (tbrooks signed in).
// Only two GPOs exist: Default Domain Policy at the domain root and an old desktop policy at OU=Harborline.
export function createWorkstationPolicyServer(): MachineState {
  const state = createStaffDomainController();
  state.lan = { peers: ["10.20.30.1", "10.20.30.20", "10.20.30.57", "10.20.30.58"] };
  const directory = state.directory!;
  directory.clients.push({ name: "SHP-PC03", address: "10.20.30.58", dns: ["10.20.30.10"], workgroup: "WORKGROUP", joined: true, restartPending: false });
  directory.objects!.ous.push(WORKSTATIONS_OU);
  const gpo = emptyGpoState();
  gpo.gpos.push(
    newGpo("Default Domain Policy", DEFAULT_GPO_TIME, [setting("computer", "Security Settings\\Account Policies", "MinimumPasswordLength", "DWord", "8")]),
    newGpo("Legacy Desktop Policy", DEFAULT_GPO_TIME, [
      setting("user", "HKCU\\Software\\Policies\\Microsoft\\Windows\\Control Panel\\Desktop", "ScreenSaveTimeOut", "String", "1800"),
      setting("user", "HKCU\\Software\\Policies\\Microsoft\\Windows\\Control Panel\\Desktop", "ScreenSaverIsSecure", "String", "1"),
    ]),
  );
  gpo.links.push(
    { gpo: "Default Domain Policy", target: BASE, enabled: true, enforced: false, order: 1 },
    { gpo: "Legacy Desktop Policy", target: COMPANY_OU, enabled: true, enforced: false, order: 1 },
  );
  gpo.computers.push(
    { name: "HQ-DC01", dn: "CN=HQ-DC01,OU=Domain Controllers," + BASE, user: "Administrator", snapshot: null },
    { name: "ACC-PC07", dn: `CN=ACC-PC07,${WORKSTATIONS_OU}`, user: "jlee", snapshot: null },
    { name: "SHP-PC03", dn: `CN=SHP-PC03,${WORKSTATIONS_OU}`, user: "tbrooks", snapshot: null },
  );
  state.gpo = gpo;
  for (const computer of gpo.computers) state.gpo = refresh(state, computer.name, DEFAULT_GPO_TIME).gpo;
  return state;
}


export const workstationPolicyServer = {
  id: "workstation-policy-server",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createWorkstationPolicyServer,
};
