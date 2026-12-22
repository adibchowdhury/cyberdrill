import { newUser } from "../adadmin";
import { defaultHybrid, ROUTABLE_SUFFIX } from "../hybrid";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { lookup } from "../fs";
import { createStaffDomainController, STAFF_DOMAIN, staffDomainController } from "./staff-domain-controller";

const NOTES = `HYBRID IDENTITY NOTES (Priya Raman, IT Director)
Tenant: harborline.onmicrosoft.com. The domain harborline.com is verified there; harborline.local is not and cannot be.
Staff accounts live in OU=Staff,OU=Harborline. Service accounts are in OU=ServiceAccounts and the admin accounts are in OU=Admins:
neither belongs in the cloud. This server, HQ-SYNC01, is a domain member that will run Entra Connect Sync.
Cloud sign-in should still work when the office link is down, and people on office PCs should not be prompted again.
Entra Connect, the way the wizard is stood in for here: Install-EntraConnect -Settings Custom -SignInMethod PHS -OU "<dn>" -EnableSeamlessSso $true
`;

// HQ-SYNC01: a domain member with the Active Directory cmdlets and nothing installed yet. Staff accounts all use the
// routable suffix except two: nina.gomez still has a .local UPN, and Dev Khan has a contractor account that duplicates
// his UPN. Service and admin accounts sit outside OU=Staff.
export function createHybridSyncServer(): MachineState {
  const state = createStaffDomainController();
  state.hostname = "HQ-SYNC01";
  state.env.COMPUTERNAME = "HQ-SYNC01";
  const objects = state.directory!.objects!;
  const company = `OU=Harborline,DC=harborline,DC=local`;
  const staff = `OU=Staff,${company}`;
  const service = `OU=ServiceAccounts,${company}`;
  const admins = `OU=Admins,${company}`;
  objects.ous.push(service, admins);
  for (const user of objects.users) if (user.parent === staff) user.upn = `${user.sam}@${ROUTABLE_SUFFIX}`;
  const person = (given: string, surname: string, sam: string, parent: string, department: string, upn: string, memberOf: string[] = []) =>
    objects.users.push(newUser(objects, STAFF_DOMAIN, { sam, name: `${given} ${surname}`, given, surname, parent, department, upn, memberOf }));
  person("Nina", "Gomez", "ngomez", staff, "Marketing", "nina.gomez@harborline.local", ["Marketing"]);
  person("Dev", "Khan", "dkhan", staff, "Finance", `dev.khan@${ROUTABLE_SUFFIX}`, ["Finance"]);
  person("Dev", "Khan (contractor)", "dkhan2", staff, "Finance", `dev.khan@${ROUTABLE_SUFFIX}`);
  person("Backup", "Service", "svc-backup", service, "IT", `svc-backup@${ROUTABLE_SUFFIX}`);
  person("Sam", "Okafor", "adm-sokafor", admins, "IT", `adm-sokafor@${ROUTABLE_SUFFIX}`, ["Domain Admins"]);
  state.hybrid = defaultHybrid();
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const folder = child(state, root, "C:\\Notes", "directory");
    child(state, folder, "C:\\Notes\\hybrid-notes.txt", "file", { content: NOTES });
  }
  return state;
}

export const hybridSyncServer = {
  id: "hybrid-sync-server",
  wallpaper: staffDomainController.wallpaper,
  administratorPassword: staffDomainController.administratorPassword,
  create: createHybridSyncServer,
};
