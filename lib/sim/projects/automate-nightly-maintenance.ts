import { harborlineServer } from "../machines/harborline-server";
import { confirmedRun, findTask } from "../tasks";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const FOLDER = "\\Harborline\\";
const NAME = "CleanupTemp";
const SCRIPT = "C:\\Scripts\\Cleanup.ps1";

function cleanupTask(state: MachineState) {
  return findTask(state, FOLDER, NAME);
}

function runsPowerShellScript(execute: string, args: string) {
  const program = execute.replace(/^.*\\/, "").toLowerCase();
  if (program !== "powershell.exe" && program !== "powershell") return false;
  return args.toLowerCase().replace(/"/g, "").includes(SCRIPT.toLowerCase());
}

export const automateNightlyMaintenance: SimProject = {
  path: "windows-administration",
  phase: "windows-foundations",
  module: "scheduled-tasks",
  slug: "automate-nightly-maintenance",
  machine: harborlineServer,
  ticket: {
    id: "REQ-2011",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Schedule the nightly cleanup",
    request: "Someone runs two cleanup scripts every evening by hand. Schedule them so they run at 2 AM daily, even when nobody is signed in.",
    access: { username: "Administrator", password: harborlineServer.administratorPassword },
    requirements: [
      "Task folder \\Harborline\\",
      "Task CleanupTemp runs C:\\Scripts\\Cleanup.ps1 daily at 2:00 AM",
      "Runs as SYSTEM with highest privileges",
      "Runs whether a user is signed in or not",
      "History enabled and a successful run confirmed (0x0)",
    ],
  },
  tasks: [
    {
      id: "create",
      title: "Create the task in Task Scheduler",
      lessonSlug: "lesson-1",
      check: (state) => Boolean(cleanupTask(state)),
    },
    {
      id: "trigger",
      title: "Set the trigger and conditions",
      lessonSlug: "lesson-2",
      check: (state) => {
        const trigger = cleanupTask(state)?.trigger;
        return Boolean(trigger && trigger.kind === "Daily" && trigger.time === "02:00" && trigger.interval === 1);
      },
    },
    {
      id: "action",
      title: "Configure the action and arguments",
      lessonSlug: "lesson-3",
      check: (state) => {
        const task = cleanupTask(state);
        return Boolean(task && runsPowerShellScript(task.execute, task.arguments));
      },
    },
    {
      id: "account",
      title: "Set the run-as account",
      lessonSlug: "lesson-4",
      check: (state) => {
        const task = cleanupTask(state);
        return Boolean(task && task.user === "SYSTEM" && task.logon === "ServiceAccount" && task.runLevel === "Highest");
      },
    },
    {
      id: "history",
      title: "Verify task history",
      lessonSlug: "lesson-5",
      check: (state) => {
        const task = cleanupTask(state);
        return Boolean(task && confirmedRun(state, task));
      },
    },
  ],
};
