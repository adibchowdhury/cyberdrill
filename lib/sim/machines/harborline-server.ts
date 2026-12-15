import { lookup } from "../fs";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const HARBORLINE_SERVER_HOSTNAME = "HBL-OPS01";
export const HARBORLINE_SERVER_MACHINE_ID = "harborline-server";

const CLEANUP = [
  "# Cleanup.ps1 - removes temporary files older than 7 days.",
  "Get-ChildItem -Path C:\\Temp -Recurse -File |",
  "    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-7) } |",
  "    Remove-Item -Force",
  "",
].join("\r\n");

const ARCHIVE = [
  "# Archive-Logs.ps1 - moves old application logs to C:\\LogArchive.",
  "Get-ChildItem -Path C:\\Logs -Filter *.log |",
  "    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-30) } |",
  "    Move-Item -Destination C:\\LogArchive",
  "",
].join("\r\n");

// The operations server where someone runs two cleanup scripts by hand every evening. No scheduled
// tasks exist yet and the Task Scheduler history log is off, as on a new Windows Server.
export function createHarborlineServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = HARBORLINE_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = HARBORLINE_SERVER_HOSTNAME;
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const scripts = child(state, root, "C:\\Scripts", "directory");
    child(state, scripts, "C:\\Scripts\\Cleanup.ps1", "file", { content: CLEANUP });
    child(state, scripts, "C:\\Scripts\\Archive-Logs.ps1", "file", { content: ARCHIVE });
  }
  state.tasks = [];
  state.taskHistory = false;
  state.taskEvents = [];
  return state;
}

export const harborlineServer = {
  id: HARBORLINE_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createHarborlineServer,
};
