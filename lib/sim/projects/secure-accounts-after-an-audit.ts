import { kdsUsable, resultantPolicy } from "../accountsec";
import { objectsOf } from "../adadmin";
import { childrenOf, lookup, readContent } from "../fs";
import { auditServer } from "../machines/audit-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const ADMINS = ["dchen", "rortiz"];
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const userOf = (state: MachineState, sam: string) => objectsOf(state).users.find((user) => eq(user.sam, sam));
const inGroup = (state: MachineState, sam: string, group: string) => !!userOf(state, sam)?.memberOf.some((name) => eq(name, group));

export function passwordPolicySet(state: MachineState) {
  const policy = state.acctsec?.policy;
  return !!policy && policy.minLength >= 14 && policy.complexity && !policy.reversible;
}

// Locks after 10 or fewer failed attempts (not 0, and not a hair trigger of 1 to 4), for at least 15 minutes, with
// an observation window that is not longer than the duration.
export function lockoutSet(state: MachineState) {
  const policy = state.acctsec?.policy;
  if (!policy) return false;
  return policy.lockoutThreshold >= 5 && policy.lockoutThreshold <= 10 && policy.lockoutDurationMinutes >= 15 && policy.lockoutWindowMinutes > 0 && policy.lockoutWindowMinutes <= policy.lockoutDurationMinutes;
}

// Each administrator has an enabled adm- account in OU=Admin Accounts that is a Domain Admin, and the daily account is not.
export function adminAccountsSeparated(state: MachineState) {
  return ADMINS.every((sam) => {
    const admin = userOf(state, `adm-${sam}`);
    return !!admin && admin.enabled && /^OU=Admin Accounts\b/i.test(admin.parent) && inGroup(state, admin.sam, "Domain Admins") && !inGroup(state, sam, "Domain Admins");
  });
}

// A usable KDS root key, gmsa-backup that only the BackupServers group may use, both backup servers in that group,
// and the account installed on this server.
export function gmsaReady(state: MachineState) {
  const sec = state.acctsec;
  if (!sec || !kdsUsable(state)) return false;
  const gmsa = sec.gmsas.find((item) => eq(item.name, "gmsa-backup"));
  if (!gmsa || !gmsa.installed) return false;
  if (!gmsa.principals.some((group) => eq(group, "BackupServers"))) return false;
  const members = sec.computerMembers.backupservers ?? [];
  return ["HQ-BK01$", "HQ-BK02$"].every((name) => members.some((member) => eq(member, name)));
}

// The service runs as the gMSA, and the shared account no longer has any rights: out of Domain Admins and disabled.
export function sharedAccountRetired(state: MachineState) {
  const service = state.services.find((item) => eq(item.name, "BackupAgent"));
  const shared = userOf(state, "svc-backup");
  if (!service || !shared || !gmsaReady(state)) return false;
  return eq(service.account ?? "", "HARBORLINE\\gmsa-backup$") && !shared.enabled && !inGroup(state, "svc-backup", "Domain Admins");
}

// A fine-grained policy that really wins for each administrator: 20 characters, complexity, lockout, no reversible encryption.
export function adminPolicyApplied(state: MachineState) {
  return ADMINS.every((sam) => {
    const pso = resultantPolicy(state, `adm-${sam}`);
    return !!pso && pso.minLength >= 20 && pso.complexity && !pso.reversible && pso.lockoutThreshold >= 1 && pso.lockoutThreshold <= 10 && pso.history >= 12;
  });
}

// A note in C:\Reports (not the findings file) that names what was changed.
export function changesDocumented(state: MachineState) {
  const folder = lookup(state.fs, "C:\\Reports").node;
  if (!folder || folder.type !== "directory") return false;
  return childrenOf(state.fs, folder).some((node) => {
    if (node.type !== "file" || /^audit-findings/i.test(node.name)) return false;
    const text = (readContent(node) ?? []).join("\n");
    return /\b14\b/.test(text) && /\b20\b/.test(text) && /lockout/i.test(text) && /gmsa-backup/i.test(text) && /adm-/i.test(text);
  });
}

export const secureAccountsAfterAnAudit: SimProject = {
  path: "windows-administration",
  phase: "windows-security-administration",
  module: "account-security",
  slug: "secure-accounts-after-an-audit",
  machine: auditServer,
  ticket: {
    id: "REQ-2047",
    priority: "High",
    from: "Priya Raman, IT Director",
    title: "Secure Accounts After an Audit",
    request: `The auditors found weak passwords and a shared service account, and they come back next week. You are signed in to HQ-BK01 with the Active Directory module. Raise the domain password rules, make accounts lock, give Dana Chen and Rafael Ortiz separate admin accounts, replace svc-backup with a group managed service account for the backup software, hold administrators to a 20-character minimum, and leave a note of what you changed. The findings are in C:\\Reports.`,
    access: { username: "Administrator", password: auditServer.administratorPassword },
    requirements: [
      "Domain policy: 14-character minimum with complexity, and accounts lock after 10 failed attempts for 15 minutes",
      "adm-dchen and adm-rortiz in OU=Admin Accounts are the only Domain Admins of the two; the daily accounts are removed",
      "gmsa-backup (usable only by BackupServers: HQ-BK01 and HQ-BK02) installed here, BackupAgent running as it, and svc-backup out of Domain Admins and disabled",
      "A fine-grained policy that gives both admin accounts a 20-character minimum with lockout",
      "A note in C:\\Reports that records the changes",
    ],
  },
  tasks: [
    { id: "password", title: "Set the domain password policy to 14 characters with complexity", lessonSlug: "lesson-1", check: (state) => passwordPolicySet(state) },
    { id: "lockout", title: "Lock accounts after 10 failed attempts for 15 minutes", lessonSlug: "lesson-2", check: (state) => lockoutSet(state) },
    { id: "admins", title: "Give each administrator an adm- account in OU=Admin Accounts and take the daily account out of Domain Admins", lessonSlug: "lesson-3", check: (state) => adminAccountsSeparated(state) },
    { id: "gmsa", title: "Create gmsa-backup for the BackupServers group and install it on this server", lessonSlug: "lesson-4", check: (state) => gmsaReady(state) },
    { id: "retire", title: "Run BackupAgent as the gMSA and retire svc-backup", lessonSlug: "lesson-4", check: (state) => sharedAccountRetired(state) },
    { id: "pso", title: "Apply a 20-character fine-grained policy to the administrators", lessonSlug: "lesson-5", check: (state) => adminPolicyApplied(state) },
    { id: "document", title: "Record the changes in a note in C:\\Reports", lessonSlug: "lesson-1", check: (state) => changesDocumented(state) },
  ],
};
