import { defaultAccounts } from "../accounts";
import { aclTemplate, P } from "../security";
import type { MachineState } from "../types";
import { child, createNode } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const DEPARTMENT_DRIVE_HOSTNAME = "FS01";
export const DEPARTMENT_DRIVE_MACHINE_ID = "department-drive";

const GIB = 1024 ** 3;

export type SeedFile = { name: string; modified: string; hidden?: boolean; system?: boolean; user: boolean; content: string };

// The simulated clock is 2026-12-05, so "not modified in 2 years" means before 2024-12-05.
export const FINANCE_FILES: SeedFile[] = [
  { name: "Budget-2021.xlsx", modified: "2022-03-10T09:00:00.000Z", hidden: true, user: true, content: "FY2021 budget" },
  { name: "Invoices-2022.xlsx", modified: "2023-06-01T09:00:00.000Z", user: true, content: "2022 invoices" },
  { name: "Vendor-list-2023.docx", modified: "2024-11-20T09:00:00.000Z", user: true, content: "Vendor list 2023" },
  { name: "Q4-2024-forecast.xlsx", modified: "2025-01-15T09:00:00.000Z", hidden: true, system: true, user: true, content: "Q4 2024 forecast" },
  { name: "Budget-2026.xlsx", modified: "2026-11-30T09:00:00.000Z", hidden: true, user: true, content: "FY2026 budget" },
  { name: "Payroll-notes.docx", modified: "2026-09-01T09:00:00.000Z", user: true, content: "Payroll notes" },
  { name: "Thumbs.db", modified: "2026-10-02T09:00:00.000Z", hidden: true, system: true, user: false, content: "thumbnail cache" },
  { name: "desktop.ini", modified: "2026-10-02T09:00:00.000Z", hidden: true, system: true, user: false, content: "[.ShellClassInfo]" },
];

export function createDepartmentDrive(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = DEPARTMENT_DRIVE_HOSTNAME;
  state.env.COMPUTERNAME = DEPARTMENT_DRIVE_HOSTNAME;
  state.accounts = defaultAccounts([{ name: "omar", rid: 1001, fullName: "Omar Haddad", description: "Finance Lead", enabled: true, passwordLength: 14 }]);
  const fs = state.fs;
  fs.principals.push({ name: "omar", kind: "user", members: [] });
  const root = createNode(state, null, "D:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  fs.volumes.push({ letter: "D", fileSystem: "NTFS", label: "Data", total: 500 * GIB, used: 0, rootId: root.id });
  const finance = child(state, root, "D:\\Finance", "directory");
  child(state, root, "D:\\Archive", "directory");
  const reports = child(state, finance, "D:\\Finance\\Reports", "directory");
  child(state, reports, "D:\\Finance\\Reports\\Q3-summary.docx", "file", { content: "Q3 summary", modified: "2026-10-12T09:00:00.000Z" });
  for (const file of FINANCE_FILES) {
    child(state, finance, `D:\\Finance\\${file.name}`, "file", {
      content: file.content,
      modified: file.modified,
      attributes: { hidden: Boolean(file.hidden), system: Boolean(file.system) },
    });
  }
  // A shortcut folder that points at a folder that no longer exists.
  child(state, finance, "D:\\Finance\\Current-Reports", "junction", { target: "D:\\Finance\\Reports-2019" });
  return state;
}

export const departmentDrive = {
  id: DEPARTMENT_DRIVE_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createDepartmentDrive,
};
