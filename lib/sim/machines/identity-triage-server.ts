import { objectsOf, newUser } from "../adadmin";
import { defaultMdi } from "../mdi";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { lookup } from "../fs";
import { STAFF_DOMAIN, createStaffDomainController } from "./staff-domain-controller";
import { windowsServer2025 } from "./windows-server-2025";

const ALERT_TEXT = `SECURITY OPERATIONS (Dana Ortiz, Security Operations Lead)
Defender for Identity raised incident 8812 overnight: two alerts, both from WKS-0417 (a Sales laptop, 10.20.40.17).
  1. Suspected identity theft (pass-the-hash), account HARBORLINE\\svc-backup, to HQ-APP01, HQ-FS01 and HQ-SQL02, NTLM, 02:11-02:19 UTC.
  2. Network mapping reconnaissance (DNS) from the same laptop at 01:52 UTC.
svc-backup is the backup service account. It normally signs in only to HQ-BK01 (the backup server, 10.20.30.25).
What I need: decide whether it is real, contain it without destroying evidence, write a triage note, and tell me what to tune.
Save the triage note as C:\\Reports\\triage-note.txt: the verdict, the account and the machine, and every server the account reached.
`;

const CHANGES = `CHANGE AND TEST RECORDS (last 7 days)
Change tickets for svc-backup: none approved.
Penetration test calendar: nothing booked.
Approved vulnerability scanner: 10.20.30.99 (HQ-SCAN01). Its DNS name enumeration raised the same reconnaissance alert 40 times last month,
all classified false positive. Pass-the-hash and DCSync alerts must stay visible for every source.
Policy: every alert exclusion needs a reason, an approver and a review date, and must be as narrow as it can be.
`;

// HQ-DC01 with Defender for Identity: a sensor missing audit settings on HQ-DC02 and none on the branch read-only
// controller, and an open incident about the backup service account moving between servers.
export function createIdentityTriageServer(): MachineState {
  const state = createStaffDomainController();
  state.mdi = defaultMdi();
  const objects = objectsOf(state);
  const staff = `OU=Staff,OU=Harborline,DC=harborline,DC=local`;
  objects.users.push(newUser(objects, STAFF_DOMAIN, { sam: "svc-backup", name: "svc-backup", parent: staff, description: "Backup service account", department: "IT" }));
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const folder = child(state, root, "C:\\Reports", "directory");
    child(state, folder, "C:\\Reports\\incident-8812.txt", "file", { content: ALERT_TEXT });
    child(state, folder, "C:\\Reports\\change-records.txt", "file", { content: CHANGES });
  }
  return state;
}

export const identityTriageServer = {
  id: "identity-triage-server",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createIdentityTriageServer,
};
