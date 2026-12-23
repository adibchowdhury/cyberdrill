import { financePc } from "../machines/finance-pc";
import { lookup, readContent } from "../fs";
import { isVerified, programsOn } from "../software";
import type { InstalledProgram, MachineState } from "../types";
import type { SimProject } from "./types";

const PCS = ["FIN-PC01", "FIN-PC02", "FIN-PC03"];
const NOTES = "C:\\Deploy\\install-notes.txt";

function expenseTrack(state: MachineState, host: string) {
  return programsOn(state, host).filter((item) => item.name.toLowerCase() === "expensetrack");
}

function isNew(item: InstalledProgram) {
  return item.version.startsWith("3.2");
}

function hasNewOnly(state: MachineState, host: string) {
  const found = expenseTrack(state, host);
  return found.length === 1 && isNew(found[0]) && !found[0].interactive;
}

export const rollOutABusinessApplication: SimProject = {
  path: "windows-administration",
  phase: "core-systems-administration",
  module: "software-management",
  slug: "roll-out-a-business-application",
  machine: financePc,
  ticket: {
    id: "REQ-2014",
    priority: "Normal",
    from: "Omar Haddad, Finance Lead",
    title: "Roll out ExpenseTrack 3.2 to Finance",
    request: "Finance needs the new ExpenseTrack app on all their PCs by Monday, installed silently so nobody is interrupted. You are signed in to the pilot PC, FIN-PC01. The other two Finance PCs, FIN-PC02 and FIN-PC03, are reachable with PowerShell remoting, and the installers are in C:\\Deploy (shared as \\\\FIN-PC01\\Deploy).",
    access: { username: "Administrator", password: financePc.administratorPassword },
    requirements: [
      "Remove the old ExpenseTrack 2.x first, on every PC that has it",
      "Install ExpenseTrack 3.2 (MSI) silently on FIN-PC01 first, as the pilot",
      "Install the PDF viewer (SumatraPDF) on FIN-PC01 with WinGet",
      "Deploy ExpenseTrack 3.2 silently to FIN-PC02 and FIN-PC03",
      "Confirm the ExpenseTrack version on FIN-PC01, FIN-PC02 and FIN-PC03 after the last change",
      "Save the install commands you used in C:\\Deploy\\install-notes.txt",
    ],
  },
  tasks: [
    {
      id: "uninstall",
      title: "Remove the old ExpenseTrack 2.x from the pilot PC",
      lessonSlug: "lesson-2",
      check: (state) => !expenseTrack(state, "FIN-PC01").some((item) => item.version.startsWith("2.")),
    },
    {
      id: "install",
      title: "Install ExpenseTrack 3.2 silently on the pilot PC",
      lessonSlug: "lesson-3",
      check: (state) => hasNewOnly(state, "FIN-PC01"),
    },
    {
      id: "winget",
      title: "Install the PDF viewer with WinGet",
      lessonSlug: "lesson-4",
      check: (state) => programsOn(state, "FIN-PC01").some((item) => item.wingetId === "SumatraPDF.SumatraPDF" && !item.interactive),
    },
    {
      id: "deploy",
      title: "Deploy ExpenseTrack 3.2 to FIN-PC02 and FIN-PC03",
      lessonSlug: "lesson-5",
      check: (state) => hasNewOnly(state, "FIN-PC02") && hasNewOnly(state, "FIN-PC03"),
    },
    {
      id: "verify",
      title: "Confirm the version on every PC",
      lessonSlug: "lesson-5",
      check: (state) => PCS.every((pc) => hasNewOnly(state, pc) && isVerified(state, pc)),
    },
    {
      id: "document",
      title: "Document the install commands",
      lessonSlug: "lesson-3",
      check: (state) => {
        const node = lookup(state.fs, NOTES).node;
        if (!node || node.type !== "file") return false;
        const text = (readContent(node) ?? []).join("\n");
        return /msiexec/i.test(text) && /\/(qn|quiet)\b/i.test(text);
      },
    },
  ],
};
