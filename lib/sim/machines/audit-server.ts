import { lookup } from "../fs";
import { defaultPasswordSettings } from "../accountsec";
import { newGroup, newUser } from "../adadmin";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createStaffDomainController, STAFF_DOMAIN } from "./staff-domain-controller";
import { windowsServer2025 } from "./windows-server-2025";

export const AUDIT_HOSTNAME = "HQ-BK01";

const FINDINGS = `AUDIT FINDINGS (Priya Raman, IT Director)
1. Domain password minimum length is 7. Target: 14 characters, complexity on.
2. Accounts never lock. Target: lock after 10 failed attempts, for 15 minutes.
3. IT staff (Dana Chen, Rafael Ortiz) use their daily accounts as Domain Admins.
   Each needs a separate admin account (adm- plus the daily name) in OU=Admin Accounts.
4. The backup software on HQ-BK01 and HQ-BK02 runs as svc-backup, one shared account in Domain Admins
   whose password is on a sticky note. Replace it with a group managed service account, gmsa-backup,
   usable only by the servers in a group called BackupServers (HQ-BK01 and HQ-BK02).
5. Administrators must have a 20-character minimum, with lockout. Use a fine-grained policy.
6. Write up what you changed in C:\\Reports so the auditors can see it.
`;

// HQ-BK01: the backup server, signed in with the Active Directory module. The domain still has the audit's weak
// policy, two admins use their daily accounts in Domain Admins, and the BackupAgent service runs as the shared
// svc-backup account.
export function createAuditServer(): MachineState {
  const state = createStaffDomainController();
  state.hostname = AUDIT_HOSTNAME;
  state.env.COMPUTERNAME = AUDIT_HOSTNAME;
  const objects = state.directory!.objects!;
  const staff = "OU=Staff,OU=Harborline,DC=harborline,DC=local";
  const groups = "OU=Groups,OU=Harborline,DC=harborline,DC=local";
  const users = `CN=Users,DC=harborline,DC=local`;
  objects.groups.push(newGroup(objects, "Protected Users", users, "Global"));
  const person = (given: string, surname: string, sam: string, title: string, memberOf: string[]) =>
    objects.users.push(newUser(objects, STAFF_DOMAIN, { sam, name: `${given} ${surname}`, given, surname, parent: staff, department: "IT", memberOf, title }));
  person("Dana", "Chen", "dchen", "Systems Administrator", ["Domain Admins"]);
  person("Rafael", "Ortiz", "rortiz", "Network Administrator", ["Domain Admins"]);
  objects.users.push(newUser(objects, STAFF_DOMAIN, { sam: "svc-backup", name: "svc-backup", parent: groups, description: "Backup software, shared by HQ-BK01 and HQ-BK02", memberOf: ["Domain Admins"] }));
  state.acctsec = {
    policy: { ...defaultPasswordSettings(), minLength: 7, history: 24, minAgeMinutes: 0, maxAgeMinutes: 90 * 1440 },
    psos: [],
    kds: [],
    gmsas: [],
    computerMembers: {},
    locked: ["tbrooks"],
    neverExpires: ["svc-backup"],
  };
  state.services.push({ name: "BackupAgent", displayName: "Harborline Backup Agent", status: "Running", startup: "Automatic", account: "HARBORLINE\\svc-backup", passwordOk: true });
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const folder = child(state, root, "C:\\Reports", "directory");
    child(state, folder, "C:\\Reports\\audit-findings.txt", "file", { content: FINDINGS });
  }
  return state;
}

export const auditServer = {
  id: "audit-server",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createAuditServer,
};
