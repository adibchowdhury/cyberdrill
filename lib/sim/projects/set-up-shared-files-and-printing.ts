import { lookup } from "../fs";
import { MARKETING_PRINTER_ADDRESS, printFileServer } from "../machines/print-file-server";
import { grants } from "../security";
import { effectiveAccess } from "../sharing";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const SHARE = "Marketing";
const FOLDER = "D:\\Marketing";
const PRINTER = "MKT-PRN01";
const TEAM = ["dana", "luis", "mei"];

function share(state: MachineState) {
  return state.sharing?.shares.find((item) => item.name.toLowerCase() === SHARE.toLowerCase()) ?? null;
}

function sharePermissions(state: MachineState) {
  const found = share(state);
  if (!found || found.path.toLowerCase() !== FOLDER.toLowerCase()) return false;
  // Marketing gets Change, and nobody else (not Everyone, not Users) gets in through the share.
  return found.access.length === 1 && found.access[0].account.toLowerCase().endsWith("marketing") && found.access[0].right === "Change";
}

function ntfsPermissions(state: MachineState) {
  const node = lookup(state.fs, FOLDER).node;
  if (!node) return false;
  const entry = node.acl.find((ace) => ace.access === "Allow" && ace.principal.toLowerCase() === "marketing" && ace.thisFolder && ace.subfolders && ace.files);
  return Boolean(entry && grants(entry.rights, "Modify") && !grants(entry.rights, "ChangePermissions"));
}

export const setUpSharedFilesAndPrinting: SimProject = {
  path: "windows-administration",
  phase: "core-systems-administration",
  module: "file-and-printer-sharing",
  slug: "set-up-shared-files-and-printing",
  machine: printFileServer,
  ticket: {
    id: "REQ-2018",
    priority: "Normal",
    from: "Grace Kim, Office Manager",
    title: "Shared folder and printer for the new Marketing team",
    request: `The new Marketing team needs a shared folder and the second-floor printer on all their PCs. You are signed in to the file and print server HQ-FS01. The folder is D:\\Marketing and the Marketing group (dana, luis, mei) already exists. The second-floor printer is a network printer at ${MARKETING_PRINTER_ADDRESS}; use the Microsoft PCL6 Class Driver. Group Policy printer deployment from Print Management is not part of this simulation: treat this session as a Marketing PC and install the printer connection with Add-Printer.`,
    access: { username: "Administrator", password: printFileServer.administratorPassword },
    requirements: [
      "Share \\\\HQ-FS01\\Marketing for the Marketing group",
      "Share permission Change, NTFS Modify for Marketing",
      "Map drive M: for each user",
      "Share printer MKT-PRN01",
      "Printer installed on every Marketing PC",
    ],
  },
  tasks: [
    {
      id: "share",
      title: "Create the SMB share \\\\HQ-FS01\\Marketing for D:\\Marketing",
      lessonSlug: "lesson-1",
      check: (state) => Boolean(share(state)) && share(state)!.path.toLowerCase() === FOLDER.toLowerCase(),
    },
    {
      id: "permissions",
      title: "Share permission Change and NTFS Modify for Marketing only",
      lessonSlug: "lesson-2",
      check: (state) => sharePermissions(state) && ntfsPermissions(state) && TEAM.every((user) => effectiveAccess(state, SHARE, user).write) && !effectiveAccess(state, SHARE, "ivy").read,
    },
    {
      id: "drive",
      title: "Map drive M: to the share, reconnecting at sign-in",
      lessonSlug: "lesson-3",
      check: (state) => Boolean(share(state)) && Boolean(state.sharing?.mappings.some((item) => item.letter === "M" && item.persistent && item.remote.toLowerCase() === "\\\\hq-fs01\\marketing")),
    },
    {
      id: "printer",
      title: "Add printer MKT-PRN01 and share it",
      lessonSlug: "lesson-4",
      check: (state) => {
        const printer = state.sharing?.printers.find((item) => !item.connection && item.name.toLowerCase() === PRINTER.toLowerCase());
        const port = state.sharing?.ports.find((item) => item.name.toLowerCase() === printer?.port.toLowerCase());
        return Boolean(printer && printer.shared && printer.shareName.toLowerCase() === PRINTER.toLowerCase() && port?.host === MARKETING_PRINTER_ADDRESS);
      },
    },
    {
      id: "deploy",
      title: "Install the shared printer on the Marketing PC",
      lessonSlug: "lesson-5",
      check: (state) => Boolean(state.sharing?.printers.some((item) => item.connection && item.name.toLowerCase() === `\\\\hq-fs01\\${PRINTER.toLowerCase()}`)),
    },
  ],
};
