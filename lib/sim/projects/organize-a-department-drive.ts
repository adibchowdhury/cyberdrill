import { childrenOf, lookup } from "../fs";
import { departmentDrive, FINANCE_FILES } from "../machines/department-drive";
import type { FsNode, MachineState } from "../types";
import type { SimProject } from "./types";

const FINANCE = "D:\\Finance";
const ARCHIVE = "D:\\Archive\\Finance";
const LOG = "D:\\Finance\\change-log.txt";
const REPORTS = "D:\\Finance\\Reports";
const LINK = "D:\\Finance\\Current-Reports";
const CUTOFF = "2024-12-05T12:00:00.000Z";

const oldFiles = FINANCE_FILES.filter((file) => file.user && file.modified < CUTOFF);
const recentFiles = FINANCE_FILES.filter((file) => file.user && file.modified >= CUTOFF);
const junkFiles = FINANCE_FILES.filter((file) => !file.user);

function inFolder(state: MachineState, folder: string, name: string): FsNode | null {
  const node = lookup(state.fs, `${folder}\\${name}`).node;
  return node && node.type === "file" ? node : null;
}

function allFiles(state: MachineState, folder: string): FsNode[] {
  const root = lookup(state.fs, folder).node;
  if (!root || root.type !== "directory") return [];
  const walk = (node: FsNode): FsNode[] => (node.type === "file" ? [node] : node.type === "directory" ? childrenOf(state.fs, node).flatMap(walk) : []);
  return walk(root);
}

export const organizeADepartmentDrive: SimProject = {
  path: "windows-administration",
  phase: "windows-foundations",
  module: "filesystem-management",
  slug: "organize-a-department-drive",
  machine: departmentDrive,
  ticket: {
    id: "REQ-2006",
    priority: "Normal",
    from: "Omar Haddad, Finance Lead",
    title: "Clean up the Finance folder",
    request: "The Finance shared folder is a mess: old copies, hidden junk files and a broken shortcut folder. Please clean it up without losing anything we need.",
    access: { username: "Administrator", password: departmentDrive.administratorPassword },
    requirements: [
      "Move files not modified in 2 years (before 5 Dec 2024) from D:\\Finance to D:\\Archive\\Finance",
      "Remove hidden and system attributes from the spreadsheets and documents, but leave Thumbs.db and desktop.ini alone",
      "Replace the broken D:\\Finance\\Current-Reports link with a junction to D:\\Finance\\Reports",
      "Compress D:\\Archive\\Finance and the files in it",
      "Keep a change log at D:\\Finance\\change-log.txt that names every file you archived",
    ],
  },
  tasks: [
    {
      id: "archive",
      title: "Archive the files not modified in 2 years",
      lessonSlug: "lesson-3",
      check: (state) =>
        oldFiles.every((file) => {
          const moved = inFolder(state, ARCHIVE, file.name);
          return Boolean(moved && moved.modified === file.modified && !inFolder(state, FINANCE, file.name));
        }) && recentFiles.every((file) => Boolean(inFolder(state, FINANCE, file.name)) && !inFolder(state, ARCHIVE, file.name)),
    },
    {
      id: "attributes",
      title: "Make the real files visible again",
      lessonSlug: "lesson-2",
      check: (state) => {
        const users = [...allFiles(state, FINANCE), ...allFiles(state, ARCHIVE)].filter((node) => /\.(xlsx|docx)$/i.test(node.name));
        const kept = junkFiles.every((file) => {
          const node = inFolder(state, FINANCE, file.name);
          return Boolean(node && node.attributes.hidden && node.attributes.system);
        });
        return users.length >= oldFiles.length + recentFiles.length && users.every((node) => !node.attributes.hidden && !node.attributes.system) && kept;
      },
    },
    {
      id: "junction",
      title: "Point Current-Reports at the Reports folder with a junction",
      lessonSlug: "lesson-4",
      check: (state) => {
        const link = lookup(state.fs, LINK).node;
        return Boolean(link && link.type === "junction" && (link.target ?? "").toLowerCase() === REPORTS.toLowerCase() && lookup(state.fs, REPORTS).node?.type === "directory");
      },
    },
    {
      id: "compress",
      title: "Compress the archive folder",
      lessonSlug: "lesson-5",
      check: (state) => {
        const folder = lookup(state.fs, ARCHIVE).node;
        const files = allFiles(state, ARCHIVE);
        return Boolean(folder?.attributes.compressed) && files.length >= oldFiles.length && files.every((node) => node.attributes.compressed);
      },
    },
    {
      id: "log",
      title: "Write the change log",
      lessonSlug: "lesson-3",
      check: (state) => {
        const log = lookup(state.fs, LOG).node;
        const text = (log?.content ?? "").toLowerCase();
        return log?.type === "file" && oldFiles.every((file) => text.includes(file.name.toLowerCase()));
      },
    },
  ],
};
