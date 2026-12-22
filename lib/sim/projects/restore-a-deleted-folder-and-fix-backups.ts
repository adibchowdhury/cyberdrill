import { BACKUP_FEATURE, backupInstalled } from "../backup";
import { backupServer } from "../machines/backup-server";
import { lookup } from "../fs";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const BUDGETS = "D:\\Finance\\Budgets";
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// The last backup that still holds the folder (12/17), whose copy of the budget file is the approved one.
function goodSet(state: MachineState) {
  return state.backup?.sets.find((set) => set.version === "12/17/2026-21:00");
}
function goodFile(state: MachineState) {
  return goodSet(state)?.items.find((item) => eq(item.path, `${BUDGETS}\\FY2026-budget.xlsx`));
}
function liveFile(state: MachineState) {
  return lookup(state.fs, `${BUDGETS}\\FY2026-budget.xlsx`).node;
}

function featureOk(state: MachineState) {
  return backupInstalled(state);
}

// Finance\Budgets is back in place with the approved budget file (from the last backup that had the folder, not the
// older one and not the one taken after the deletion).
function restoredOk(state: MachineState) {
  const live = liveFile(state);
  const good = goodFile(state);
  return Boolean(live && good && live.content === good.content && lookup(state.fs, BUDGETS).node);
}

// ...and its permissions came back with it: the folder has its own access list again, matching the backup's.
function permissionsOk(state: MachineState) {
  const folder = lookup(state.fs, BUDGETS).node;
  const original = goodSet(state)?.items.find((item) => eq(item.path, BUDGETS));
  if (!folder || !original || !restoredOk(state)) return false;
  const key = (aces: { principal: string; rights: string[]; inherited: boolean }[]) => aces.filter((ace) => !ace.inherited).map((ace) => `${ace.principal}:${[...ace.rights].sort().join("+")}`).sort().join("|");
  return folder.inherit === original.inherit && key(folder.acl) === key(original.acl);
}

// A daily backup of D: to the backup volume at 9 PM.
function policyOk(state: MachineState) {
  const policy = state.backup?.policy;
  return Boolean(policy && policy.files.some((file) => eq(file, "D:")) && eq(policy.target, "E:") && policy.schedule.includes("21:00") && policy.schedule.length === 1);
}

// Shadow copies on D: have storage set aside (at least 10%) and at least one snapshot exists.
function shadowOk(state: MachineState) {
  const shadow = state.backup?.shadow;
  return Boolean(shadow?.storage && eq(shadow.storage.volume, "D") && shadow.storage.maxPercent >= 10 && shadow.copies.some((copy) => eq(copy.volume, "D")));
}

// A test restore of the folder, with permissions, into a scratch folder away from the live data.
function testRestoreOk(state: MachineState) {
  const ran = state.backup?.restores.some((restore) => eq(restore.source, BUDGETS) && /^d:\\restore/i.test(restore.target) && restore.permissions && restore.version === "12/17/2026-21:00");
  return Boolean(ran && lookup(state.fs, "D:\\Restore\\Budgets\\FY2026-budget.xlsx").node);
}

// A short written record of the test that says what was restored and from which backup.
function recordOk(state: MachineState) {
  const record = lookup(state.fs, "D:\\IT\\Restore-Test.txt").node;
  const text = record?.content ?? "";
  return testRestoreOk(state) && text.length >= 40 && /budgets/i.test(text) && /12\/17\/2026|2026-12-17/.test(text);
}

export const restoreADeletedFolderAndFixBackups: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "backup-and-recovery",
  slug: "restore-a-deleted-folder-and-fix-backups",
  machine: backupServer,
  ticket: {
    id: "INC-2041",
    priority: "Critical",
    from: "Omar Haddad, Finance Lead",
    title: "Restore a Deleted Folder and Fix Backups",
    request:
      "Someone deleted the Finance\\Budgets folder on FS01 and we do not know if the backups work. Please bring the folder back from the latest backup that is actually good (the budget file was updated and approved on the 17th, and the backups are on E:), with its permissions, so my team can open it. Then fix the backup plan: a daily backup of D: at 9 PM to E:, and shadow copies on D: so people can recover their own files. Finally prove the backups work: restore the folder once into D:\\Restore, and write a short record of the test in D:\\IT\\Restore-Test.txt (what you restored, from which backup, and the result).\n\nThe simulation covers the command line (wbadmin, the Windows Server Backup cmdlets and vssadmin). It has no Windows Server Backup console or Previous Versions tab.",
    access: { username: "Administrator", password: backupServer.administratorPassword },
    requirements: [
      "Windows Server Backup installed",
      "Finance\\Budgets restored from the last backup that still has it, with the approved budget file",
      "The folder's own permissions restored with it",
      "A daily backup of D: to E: at 9 PM",
      "Shadow copies on D: (at least 10% storage and a snapshot)",
      "A test restore of the folder into D:\\Restore with permissions, and a written record in D:\\IT\\Restore-Test.txt",
    ],
  },
  tasks: [
    { id: "feature", title: `Install Windows Server Backup (${BACKUP_FEATURE})`, lessonSlug: "lesson-2", check: featureOk },
    { id: "restore", title: "Restore Finance\\Budgets from the last backup that still has it (not the one taken after the deletion)", lessonSlug: "lesson-5", check: restoredOk },
    { id: "permissions", title: "Restore the folder's permissions with the files", lessonSlug: "lesson-5", check: permissionsOk },
    { id: "policy", title: "Schedule a daily backup of D: to E: at 9 PM", lessonSlug: "lesson-2", check: policyOk },
    { id: "shadow", title: "Enable shadow copies on D: with at least 10% storage and take a snapshot", lessonSlug: "lesson-3", check: shadowOk },
    { id: "test", title: "Test restore the folder, with permissions, into D:\\Restore", lessonSlug: "lesson-6", check: testRestoreOk },
    { id: "record", title: "Write the test record in D:\\IT\\Restore-Test.txt", lessonSlug: "lesson-6", check: recordOk },
  ],
};
