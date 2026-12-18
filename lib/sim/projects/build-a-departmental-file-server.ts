import { lookup, readContent } from "../fs";
import { DEPARTMENTS, departmentFileServer } from "../machines/department-file-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const GIB = 1024 ** 3;
const NAMESPACE = "\\\\harborline.local\\Departments";
const PLAN = "C:\\IT\\dfsr-plan.txt";
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function shareOf(state: MachineState, name: string) {
  return state.sharing?.shares.find((item) => eq(item.name, name)) ?? null;
}

function sharesOk(state: MachineState) {
  return DEPARTMENTS.every((department) => {
    const found = shareOf(state, department);
    return Boolean(found && eq(found.path, `D:\\Shares\\${department}`));
  });
}

function namespaceOk(state: MachineState) {
  const services = state.fileServices;
  if (!services) return false;
  const root = services.roots.find((item) => eq(item.path, NAMESPACE));
  if (!root || root.type !== "DomainV2") return false;
  return DEPARTMENTS.every((department) => {
    const folder = services.folders.find((item) => eq(item.path, `${NAMESPACE}\\${department}`));
    return Boolean(folder && folder.targets.some((target) => eq(target, `\\\\HQ-FS01\\${department}`)));
  });
}

// The plan names the replicated folder, two different servers, the primary member and how the backlog is checked.
function planOk(state: MachineState) {
  const node = lookup(state.fs, PLAN).node;
  if (!node || node.type !== "file") return false;
  const text = (readContent(node) ?? []).join("\n");
  const filled = text.split(/\r?\n/).filter((line) => line.trim()).length;
  const servers = new Set((text.match(/\b[A-Za-z]{2,}-[A-Za-z]{2,}\d{1,2}\b/g) ?? []).map((item) => item.toUpperCase()));
  return servers.size >= 2 && /\bprimary\b/i.test(text) && /\bbacklog\b/i.test(text) && /\b(finance|marketing|shipping)\b/i.test(text) && filled >= 4;
}

function fsrmOk(state: MachineState) {
  const services = state.fileServices;
  if (!services) return false;
  const warns = (thresholds: Array<{ percentage: number }>) => thresholds.some((item) => item.percentage === 85);
  const template = services.templates.some((item) => item.size === 10 * GIB && !item.softLimit && warns(item.thresholds));
  const quotas = DEPARTMENTS.every((department) => {
    const quota = services.quotas.find((item) => eq(item.path, `D:\\Shares\\${department}`));
    return Boolean(quota && quota.size === 10 * GIB && !quota.softLimit && warns(quota.thresholds));
  });
  const screen = services.screens.find((item) => eq(item.path, "D:\\Shares\\Marketing"));
  return template && quotas && Boolean(screen && screen.active && screen.includeGroups.some((group) => eq(group, "Executable Files")));
}

function abeOk(state: MachineState) {
  const root = state.fileServices?.roots.find((item) => eq(item.path, NAMESPACE));
  return Boolean(root?.abe) && DEPARTMENTS.every((department) => shareOf(state, department)?.enumeration === "AccessBased");
}

export const buildADepartmentalFileServer: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "file-server-administration",
  slug: "build-a-departmental-file-server",
  machine: departmentFileServer,
  ticket: {
    id: "REQ-2029",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Give each department its own shared storage",
    request: `Give Finance, Marketing and Shipping their own shared storage with quotas, under one path that never changes. You are signed in to HQ-FS01, a domain member with the File Server role service installed and an empty folder for each department under D:\\Shares. Share each folder under its department name. Build the domain namespace ${NAMESPACE} (create its root folder D:\\DFSRoots\\Departments, which sits in the existing D:\\DFSRoots, and share it as Departments) with a folder for each department that points at its share on HQ-FS01. Limit each department folder to 10 GB with a warning at 85%, and block executable files on the Marketing share. Turn on access-based enumeration on the three shares and on the namespace. Last, write a replication plan in C:\\IT\\dfsr-plan.txt for putting a copy of the Finance share on the branch server BR-FS01: which folder, which two servers, which one is the primary member, and how you will watch the backlog. DFS Replication is only planned in this simulation, not run. The role services you need (DFS Namespaces and File Server Resource Manager) are not installed yet. Use PowerShell: Install-WindowsFeature, New-SmbShare, Set-SmbShare, New-DfsnRoot, New-DfsnFolder and the New-Fsrm... cmdlets, and the Get-... cmdlets to check your work. There is no DFS Management or FSRM console window in this simulation.`,
    access: { username: "Administrator", password: departmentFileServer.administratorPassword },
    requirements: [
      "Shares on HQ-FS01: Finance, Marketing, Shipping",
      "DFS namespace \\\\harborline.local\\Departments",
      "10 GB quota per department with an 85% warning",
      "Block executable files on the Marketing share",
      "Access-based enumeration enabled",
      "Replication plan in C:\\IT\\dfsr-plan.txt",
    ],
  },
  tasks: [
    { id: "shares", title: "Create the shares Finance, Marketing and Shipping on HQ-FS01 (D:\\Shares\\<name>)", lessonSlug: "lesson-1", check: sharesOk },
    { id: "namespace", title: "Build the DFS namespace \\\\harborline.local\\Departments with a folder for each department", lessonSlug: "lesson-2", check: namespaceOk },
    { id: "replication", title: "Write the replication plan for Finance in C:\\IT\\dfsr-plan.txt", lessonSlug: "lesson-3", check: planOk },
    { id: "fsrm", title: "Set a 10 GB quota with an 85% warning on each department folder, and block executables on Marketing", lessonSlug: "lesson-4", check: fsrmOk },
    { id: "abe", title: "Turn on access-based enumeration on the three shares and the namespace", lessonSlug: "lesson-5", check: abeOk },
  ],
};
