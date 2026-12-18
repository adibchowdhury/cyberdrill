import { adminsAreApproved, recordIsComplete, summaryIsRight } from "./engine";
import { EXCEPTION_OWNERS, RECOVERY_KEY_OPTIONS, initialMachine, ROWS } from "./scenario";
import { HARDEN_STATE_VERSION } from "./types";
import type { HardenProject, HardenState } from "./types";

function initial(): HardenState {
  return {
    version: HARDEN_STATE_VERSION,
    project: "harden-a-windows-workstation",
    tool: "console",
    viewed: ["console"],
    machine: initialMachine(),
    console: [],
    verified: [],
    record: {},
    recoveryKey: "",
    exceptionOwner: "",
    summary: { checked: "", passed: "", fixed: "", exceptions: "" },
    completedAt: null,
  };
}

export const hardenAWindowsWorkstation: HardenProject = {
  kind: "harden",
  path: "cybersecurity",
  phase: "endpoint-and-host-security",
  module: "hardening-windows",
  slug: "harden-a-windows-workstation",
  ticket: {
    id: "CHG-4011",
    priority: "Normal",
    from: "Rita Gomez - Finance Manager",
    title: "Harden a Windows Workstation",
    request: "Finance workstations failed the audit. Apply the hardening baseline and record every change with its reason.",
    requirements: ["Remove unneeded local admin rights", "Turn on disk encryption and the host firewall", "Record each setting with its reason"],
  },
  tasks: [
    {
      id: "admins",
      title: "List local administrators and remove extras",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => adminsAreApproved(state.machine) && state.machine.users.find((user) => user.name === "Guest")?.enabled === false,
    },
    {
      id: "policy",
      title: "Set audit and password policy",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => ["audit-logon", "audit-process", "audit-groups", "pw-length", "lockout", "pw-age"].every((id) => ROWS.find((row) => row.id === id)!.met(state.machine)),
    },
    {
      id: "protect",
      title: "Enable BitLocker and the firewall",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => ["bitlocker", "firewall"].every((id) => ROWS.find((row) => row.id === id)!.met(state.machine)) && !!RECOVERY_KEY_OPTIONS.find((option) => option.id === state.recoveryKey)?.valid,
    },
    {
      id: "compare",
      title: "Compare the machine to the baseline",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => recordIsComplete(state) && summaryIsRight(state) && state.exceptionOwner === EXCEPTION_OWNERS[0],
    },
  ],
  initial,
};
