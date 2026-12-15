import { childrenOf, lookup } from "../fs";
import { accountingPc, LEDGER_KEY, LEDGER_ORIGINAL } from "../machines/accounting-pc";
import { parseRegFile } from "../registry";
import type { FsNode, MachineState } from "../types";
import type { SimProject } from "./types";

const BACKUP = "C:\\Backup";

function backupFiles(state: MachineState, extension: string): FsNode[] {
  const folder = lookup(state.fs, BACKUP).node;
  if (!folder || folder.type !== "directory") return [];
  return childrenOf(state.fs, folder).filter((node) => node.type === "file" && node.name.toLowerCase().endsWith(extension));
}

// The values of the LedgerApp key as stored in a .reg file, or null when the file does not hold the key.
function ledgerInFile(node: FsNode): Record<string, string | number> | null {
  const keys = parseRegFile(node.content ?? "");
  const found = keys?.find((item) => item.key.toLowerCase() === LEDGER_KEY.toLowerCase());
  return found ? found.values : null;
}

function sameAsOriginal(values: Record<string, string | number>) {
  return Object.entries(LEDGER_ORIGINAL).every(([name, value]) => values[name] === value);
}

function ledger(state: MachineState) {
  const key = Object.keys(state.registry).find((item) => item.toLowerCase() === LEDGER_KEY.toLowerCase());
  return key ? state.registry[key] : null;
}

export const fixASettingThroughTheRegistry: SimProject = {
  path: "windows-administration",
  phase: "windows-foundations",
  module: "windows-registry",
  slug: "fix-a-setting-through-the-registry",
  machine: accountingPc,
  ticket: {
    id: "REQ-2008",
    priority: "Normal",
    from: "Dev Patel, IT Manager",
    title: "Add a hidden setting to the ledger app",
    request: "Our line-of-business app needs a registry setting that isn't in its options screen. Apply it on this accounting PC (ACCT-PC01) and make sure we can undo it.",
    access: { username: "Administrator", password: accountingPc.administratorPassword },
    requirements: [
      "Key HKLM\\Software\\Harborline\\LedgerApp",
      "DWORD ExportMode = 2",
      "Back up the key before changing it",
      "Rollback .reg file saved to C:\\Backup",
      "Change documented with old and new values (a .txt file in C:\\Backup)",
    ],
  },
  tasks: [
    {
      id: "backup",
      title: "Export the LedgerApp key to C:\\Backup",
      lessonSlug: "lesson-4",
      check: (state) => backupFiles(state, ".reg").some((node) => ledgerInFile(node) !== null),
    },
    {
      id: "rollback",
      title: "Make sure the rollback file holds the old values",
      lessonSlug: "lesson-5",
      check: (state) => backupFiles(state, ".reg").some((node) => {
        const values = ledgerInFile(node);
        return values !== null && sameAsOriginal(values);
      }),
    },
    {
      id: "setting",
      title: "Set ExportMode to the DWORD value 2",
      lessonSlug: "lesson-3",
      check: (state) => {
        const values = ledger(state);
        return values !== null && values.ExportMode === 2 && Object.entries(LEDGER_ORIGINAL).every(([name, value]) => name === "ExportMode" || values[name] === value);
      },
    },
    {
      id: "document",
      title: "Document the old and new values",
      lessonSlug: "lesson-5",
      check: (state) => backupFiles(state, ".txt").some((node) => {
        const text = node.content ?? "";
        return /exportmode/i.test(text) && /\b0\b/.test(text) && /\b2\b/.test(text);
      }),
    },
  ],
};
