import { isMember, accountsOf } from "../accounts";
import { lookup } from "../fs";
import { BAD_HIRES, GOOD_HIRES, hqFs02 } from "../machines/hq-fs02";
import { allows } from "../security";
import { LOCAL_SCRIPTS_RUN } from "../script";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const SCRIPT = "C:\\Scripts\\New-Hire.ps1";
const LOG = "C:\\Logs\\new-hire.log";
const DEPARTMENTS: Record<string, string> = { atorres: "Sales", bokoye: "Finance", cmartin: "Operations", ebrooks: "Sales" };

function scriptText(state: MachineState) {
  const found = lookup(state.fs, SCRIPT).node;
  return found && found.type === "file" ? (found.content ?? "") : null;
}

function logText(state: MachineState) {
  const found = lookup(state.fs, LOG).node;
  return found && found.type === "file" ? (found.content ?? "") : "";
}

function hasAccount(state: MachineState, name: string) {
  return accountsOf(state).users.some((user) => user.name.toLowerCase() === name);
}

function homeOk(state: MachineState, name: string) {
  const home = lookup(state.fs, `C:\\Homes\\${name}`).node;
  if (!home || home.type !== "directory") return false;
  if (!allows(state.fs, home, name, "Modify")) return false;
  // No other new hire can open it.
  return GOOD_HIRES.filter((other) => other !== name).every((other) => hasAccount(state, other) && !allows(state.fs, home, other, "Read"));
}

function provisioned(state: MachineState, name: string) {
  return hasAccount(state, name) && isMember(accountsOf(state), DEPARTMENTS[name], name) && homeOk(state, name);
}

export const automateNewHireSetup: SimProject = {
  path: "windows-administration",
  phase: "core-systems-administration",
  module: "powershell-automation",
  slug: "automate-new-hire-setup",
  machine: hqFs02,
  ticket: {
    id: "REQ-2020",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Automate new-hire setup",
    request:
      "Setting up each new hire's account and folder takes an hour. Write a script that does it from a CSV. You are signed in to HQ-FS02. The list of hires is C:\\Scripts\\hires.csv (FullName, Username, Department). Write C:\\Scripts\\New-Hire.ps1 in Notepad. For each hire it should create the local user, add them to the department group, create C:\\Homes\\<username> that only that user and the administrators can open, and log every action to C:\\Logs\\new-hire.log. Some rows will fail, and the script must keep going through the rest. It must support -WhatIf. Use icacls for the folder permissions, and run the script from PowerShell. This simulation has one server, so remoting and Desired State Configuration are not part of it.",
    access: { username: "Administrator", password: hqFs02.administratorPassword },
    requirements: [
      "Script C:\\Scripts\\New-Hire.ps1 reads C:\\Scripts\\hires.csv",
      "Creates the user, adds the department group, creates the home folder with correct permissions",
      "Logs every action to C:\\Logs\\new-hire.log",
      "Handles errors without stopping the whole run",
      "Supports -WhatIf",
    ],
  },
  tasks: [
    {
      id: "policy",
      title: "Allow scripts to run and save the script",
      lessonSlug: "lesson-1",
      check: (state) => Boolean(state.scripting && LOCAL_SCRIPTS_RUN.includes(state.scripting.policy.toLowerCase()) && scriptText(state) !== null),
    },
    {
      id: "functions",
      title: "Write the script with a parameter block and a function",
      lessonSlug: "lesson-2",
      check: (state) => {
        const text = scriptText(state) ?? "";
        return /\bparam\s*\(/i.test(text) && /\bfunction\s+[\w-]+/i.test(text) && /import-csv/i.test(text);
      },
    },
    {
      id: "errors",
      title: "Handle errors so one bad row does not stop the run",
      lessonSlug: "lesson-3",
      check: (state) => {
        const text = scriptText(state) ?? "";
        const log = logText(state).toLowerCase();
        return /\btry\s*\{/i.test(text) && /\bcatch\b/i.test(text) && /-ErrorAction\s+Stop|\$ErrorActionPreference\s*=\s*["']?Stop/i.test(text) && BAD_HIRES.every((name) => log.includes(name)) && /error|fail/.test(log);
      },
    },
    {
      id: "loop",
      title: "Provision every good row: user, group and private home folder",
      lessonSlug: "lesson-4",
      check: (state) => GOOD_HIRES.every((name) => provisioned(state, name)),
    },
    {
      id: "log",
      title: "Log every action to C:\\Logs\\new-hire.log",
      lessonSlug: "lesson-3",
      check: (state) => {
        const log = logText(state).toLowerCase();
        return GOOD_HIRES.every((name) => log.includes(name));
      },
    },
    {
      id: "whatif",
      title: "Support -WhatIf and preview a run",
      lessonSlug: "lesson-2",
      check: (state) => {
        const text = scriptText(state) ?? "";
        return /SupportsShouldProcess/i.test(text) && (state.scripting?.whatIfRuns ?? 0) > 0;
      },
    },
  ],
};
