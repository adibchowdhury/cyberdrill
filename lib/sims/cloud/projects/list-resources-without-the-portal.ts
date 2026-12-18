import { createContosoCloud, PROD_ID } from "../data";
import { normalizeCommand } from "../shell";
import type { CloudState, ExportRecord } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "runbook.txt";

/** A successful export of the whole production inventory (no group filter) with name, type and location. */
function inventoryExport(state: CloudState): ExportRecord | undefined {
  return state.exports.find(
    (record) =>
      record.via !== "portal" &&
      (record.format === "table" || record.format === "tsv" || record.format === "csv") &&
      record.subscriptionId === PROD_ID &&
      !record.filtered &&
      record.rows === state.resources.filter((item) => item.subscriptionId === PROD_ID).length &&
      ["name", "type", "location"].every((column) => record.columns.includes(column)),
  );
}

function wordCount(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}

export const listResourcesWithoutThePortal: CloudProject = {
  path: "cloud-administration",
  phase: "cloud-foundations",
  module: "portal-cli-and-powershell",
  slug: "list-resources-without-the-portal",
  notesFile: NOTES_FILE,
  create: createContosoCloud,
  ticket: {
    id: "REQ-3006",
    priority: "Normal",
    from: "Daniel Reyes, Finance Analyst",
    title: "List Resources Without the Portal",
    request: "I need a list of everything running in our subscription each Monday, with its location. Clicking through the portal takes me an hour.",
    requirements: [
      "Our production subscription is Contoso-Prod",
      "Use the CLI or PowerShell, not the portal",
      "Include name, type and location",
      "Output must be easy to open in a spreadsheet",
      "Explain the command used",
    ],
  },
  tasks: [
    {
      id: "sign-in",
      title: "Sign in with the CLI or PowerShell",
      lessonSlug: "lesson-1",
      check: (state) => state.cli.signedIn || state.powershell.signedIn,
    },
    {
      id: "list",
      title: "List resource groups and resources",
      lessonSlug: "lesson-2",
      check: (state) => {
        const okRuns = state.history.filter((entry) => entry.ok).map((entry) => entry.input.trim());
        return (
          okRuns.some((input) => /^(az\s+group\s+list|Get-AzResourceGroup)\b/i.test(input)) &&
          okRuns.some((input) => /^(az\s+resource\s+list|Get-AzResource(?!Group))\b/i.test(input))
        );
      },
    },
    {
      id: "format",
      title: "Format the output as a table or CSV",
      lessonSlug: "lesson-3",
      check: (state) => inventoryExport(state) !== undefined,
    },
    {
      id: "document",
      title: "Document the commands for the weekly task",
      lessonSlug: "lesson-5",
      check: (state) => {
        const record = inventoryExport(state);
        const notes = state.files[NOTES_FILE] ?? "";
        if (!record) return false;
        const text = normalizeCommand(notes.replace(/\r?\n/g, " "));
        return text.includes(record.command) && /contoso-prod/i.test(notes) && wordCount(notes.replace(record.command, "")) >= 12;
      },
    },
  ],
};
