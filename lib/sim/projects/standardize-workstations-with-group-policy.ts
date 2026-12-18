import { liveSettings, LOOPBACK_KEY, settingValue } from "../grouppolicy";
import { WORKSTATIONS_OU, workstationPolicyServer } from "../machines/workstation-policy-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const GPO = "Workstation Baseline";
const DRIVE_KEY = "HKCU\\Network\\S";
const PRINTER_KEY = "HKCU\\Printers\\Connections\\,,HQ-FS01,OFFICE-PRN01";
const LOCK_KEY = "HKCU\\Software\\Policies\\Microsoft\\Windows\\Control Panel\\Desktop";
const INACTIVITY_KEY = "HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\System";
const COMPUTERS = ["ACC-PC07", "SHP-PC03"];

function baseline(state: MachineState) {
  return state.gpo?.gpos.find((gpo) => gpo.name.toLowerCase() === GPO.toLowerCase());
}

function has(state: MachineState, key: string, name: string, value?: string) {
  return Boolean(baseline(state)?.settings.some((setting) => setting.key.toLowerCase() === key.toLowerCase() && setting.name.toLowerCase() === name.toLowerCase() && (value === undefined || setting.value.toLowerCase() === value.toLowerCase())));
}

function drive(state: MachineState) {
  return has(state, DRIVE_KEY, "RemotePath", "\\\\HQ-FS01\\Shared");
}

function printer(state: MachineState) {
  return Boolean(baseline(state)?.settings.some((setting) => setting.key.toLowerCase() === PRINTER_KEY.toLowerCase() && setting.side === "user"));
}

// A 10-minute lock is either the machine inactivity limit (computer) or a secure screen saver at 600 seconds (user).
function lock(state: MachineState) {
  return has(state, INACTIVITY_KEY, "InactivityTimeoutSecs", "600")
    || (has(state, LOCK_KEY, "ScreenSaveTimeOut", "600") && has(state, LOCK_KEY, "ScreenSaverIsSecure", "1") && has(state, LOCK_KEY, "ScreenSaveActive", "1"));
}

function reachesEveryone(state: MachineState) {
  return COMPUTERS.every((name) => {
    const settings = liveSettings(state, name);
    if (!settings) return false;
    const lockOk = settingValue(settings.computer, INACTIVITY_KEY, "InactivityTimeoutSecs") === "600"
      || (settingValue(settings.user, LOCK_KEY, "ScreenSaveTimeOut") === "600" && settingValue(settings.user, LOCK_KEY, "ScreenSaverIsSecure") === "1" && settingValue(settings.user, LOCK_KEY, "ScreenSaveActive") === "1");
    return settingValue(settings.user, DRIVE_KEY, "RemotePath")?.toLowerCase() === "\\\\hq-fs01\\shared"
      && settings.user.some((setting) => setting.key.toLowerCase() === PRINTER_KEY.toLowerCase())
      && lockOk;
  });
}

export const standardizeWorkstationsWithGroupPolicy: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "group-policy-management",
  slug: "standardize-workstations-with-group-policy",
  machine: workstationPolicyServer,
  ticket: {
    id: "REQ-2026",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Standardize the workstations with Group Policy",
    request: `Every workstation needs the S: drive, the office printer and a 10-minute screen lock without us touching each PC. You are signed in to HQ-DC01 in harborline.local. The workstations ACC-PC07 (jlee is signed in) and SHP-PC03 (tbrooks) are in ${WORKSTATIONS_OU}; the users live in OU=Staff, a different OU. Create the GPO "${GPO}", link it to that OU and put the settings in it: S: mapped to \\\\HQ-FS01\\Shared for all users, the printer \\\\HQ-FS01\\OFFICE-PRN01 and the screen lock. There is an old "Legacy Desktop Policy" linked to OU=Harborline; look at what it does. Finish by refreshing policy and checking the result with gpresult. This simulation has no GPMC window and PowerShell has no cmdlet for the Drive Maps and Printers preference items, so deploy them as Group Policy Preferences registry items with Set-GPPrefRegistryValue: the S: drive is the value RemotePath under HKCU\\Network\\S, and the printer is a per-user connection under HKCU\\Printers\\Connections named ,,HQ-FS01,OFFICE-PRN01 (quote the key). For the screen lock use Set-GPRegistryValue: either the inactivity limit InactivityTimeoutSecs under HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\System, or a secure screen saver (ScreenSaveActive, ScreenSaverIsSecure and ScreenSaveTimeOut under HKCU\\Software\\Policies\\Microsoft\\Windows\\Control Panel\\Desktop). Remote workstations are refreshed with Invoke-GPUpdate -Computer <name> -Force and checked with gpresult /s <name> /r.`,
    access: { username: "Administrator", password: workstationPolicyServer.administratorPassword },
    requirements: [
      `GPO '${GPO}' linked to ${WORKSTATIONS_OU}`,
      "Map S: to \\\\HQ-FS01\\Shared for all users",
      "Deploy printer OFFICE-PRN01",
      "Screen lock after 10 minutes",
      "Verify with gpresult on a workstation",
    ],
  },
  tasks: [
    {
      id: "create",
      title: `Create the GPO '${GPO}'`,
      lessonSlug: "lesson-2",
      check: (state) => Boolean(baseline(state)),
    },
    {
      id: "link",
      title: "Link it to the Workstations OU",
      lessonSlug: "lesson-2",
      check: (state) => Boolean(state.gpo?.links.some((link) => link.gpo.toLowerCase() === GPO.toLowerCase() && link.target.toLowerCase() === WORKSTATIONS_OU.toLowerCase() && link.enabled)),
    },
    {
      id: "drive",
      title: "Map S: to \\\\HQ-FS01\\Shared in the GPO",
      lessonSlug: "lesson-2",
      check: drive,
    },
    {
      id: "printer",
      title: "Deploy the printer OFFICE-PRN01 in the GPO",
      lessonSlug: "lesson-2",
      check: printer,
    },
    {
      id: "lock",
      title: "Set the screen lock to 10 minutes (600 seconds) in the GPO",
      lessonSlug: "lesson-3",
      check: lock,
    },
    {
      id: "loopback",
      title: "Turn on loopback processing so user settings in a computer OU reach every user",
      lessonSlug: "lesson-5",
      check: (state) => ["1", "2"].includes(baseline(state)?.settings.find((setting) => setting.key.toLowerCase() === LOOPBACK_KEY.toLowerCase() && setting.name.toLowerCase() === "userpolicymode")?.value ?? ""),
    },
    {
      id: "reach",
      title: "Make sure every workstation and its user would receive the three settings (no filtering or older policy in the way)",
      lessonSlug: "lesson-4",
      check: reachesEveryone,
    },
    {
      id: "verify",
      title: "Refresh a workstation and verify with gpresult that the GPO applied",
      lessonSlug: "lesson-6",
      check: (state) => Boolean(state.gpo?.verified.some((name) => name.toLowerCase() === GPO.toLowerCase())),
    },
  ],
};
