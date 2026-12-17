import { lookup, readContent } from "../fs";
import { appServer } from "../machines/app-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const REPORT = "C:\\IT\\installed-features.txt";

function installed(state: MachineState, name: string) {
  return state.features.some((feature) => feature.name === name && feature.installed);
}

// Roles and role services the ticket does not ask for.
const EXTRA_ROLES = ["AD-Domain-Services", "DHCP", "DNS", "Print-Services", "Print-Server", "FS-DFS-Namespace", "FS-Resource-Manager"];

function reportOk(state: MachineState) {
  const node = lookup(state.fs, REPORT).node;
  if (!node || node.type !== "file") return false;
  const text = (readContent(node) ?? []).join("\n");
  // The list has to match the server: every installed role and the management tools, and nothing that was removed.
  return /Web Server \(IIS\)/i.test(text) && /File Server/i.test(text) && /IIS Management Console/i.test(text) && !/Print Server/i.test(text);
}

export const prepareAServerForItsNewRoles: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "server-roles-and-features",
  slug: "prepare-a-server-for-its-new-roles",
  machine: appServer,
  ticket: {
    id: "REQ-2022",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Prepare HQ-APP01 for the intranet and file shares",
    request: "HQ-APP01 will host our intranet and internal file shares. Install only what it needs, nothing extra. The Print Server role is left over from testing. When you are done, save the list of installed roles and features to C:\\IT\\installed-features.txt.",
    access: { username: "Administrator", password: appServer.administratorPassword },
    requirements: [
      "Install Web Server (IIS) and File Server roles",
      "Install IIS management tools",
      "Do not install any other roles",
      "Remove the unused Print Server role left from testing",
      "List installed roles and features in C:\\IT\\installed-features.txt",
    ],
  },
  tasks: [
    {
      id: "iis",
      title: "Install the Web Server (IIS) role",
      lessonSlug: "lesson-2",
      check: (state) => installed(state, "Web-Server") && installed(state, "Web-WebServer"),
    },
    {
      id: "files",
      title: "Install the File Server role service",
      lessonSlug: "lesson-3",
      check: (state) => installed(state, "FS-FileServer"),
    },
    {
      id: "tools",
      title: "Install the IIS management tools",
      lessonSlug: "lesson-4",
      check: (state) => installed(state, "Web-Mgmt-Console"),
    },
    {
      id: "noextra",
      title: "Install no other roles",
      lessonSlug: "lesson-1",
      // Only counts once the requested roles are in, so a server with nothing installed does not pass.
      check: (state) => installed(state, "Web-Server") && installed(state, "FS-FileServer") && EXTRA_ROLES.filter((name) => !name.startsWith("Print")).every((name) => !installed(state, name)),
    },
    {
      id: "print",
      title: "Remove the Print Server role",
      lessonSlug: "lesson-5",
      check: (state) => !installed(state, "Print-Server") && !installed(state, "Print-Services"),
    },
    {
      id: "report",
      title: "Save the list of installed roles and features",
      lessonSlug: "lesson-3",
      check: reportOk,
    },
  ],
};
