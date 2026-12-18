import { timeDriftDc } from "../machines/time-drift-dc";
import { pdcMachine, skewed, usesPool } from "../timesync";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

function check(state: MachineState) {
  const time = state.time;
  if (!time) return null;
  return time;
}

function diagnosedOk(state: MachineState) {
  return check(state)?.diagnosed === true;
}

// The PDC emulator takes its time from an outside source and announces itself as reliable, using the settings the running service has loaded.
function pdcOk(state: MachineState) {
  const time = check(state);
  if (!time) return false;
  const pdc = pdcMachine(time);
  return usesPool(pdc) && pdc.config.reliable && pdc.config.type === "NTP";
}

// Every other computer follows the domain hierarchy (NT5DS) in both its stored and running configuration.
function hierarchyOk(state: MachineState) {
  const time = check(state);
  if (!time) return false;
  const members = time.machines.filter((machine) => machine.role !== "pdc");
  return members.length > 0 && members.every((machine) => machine.config.type === "NT5DS" && machine.active.type === "NT5DS");
}

function skewOk(state: MachineState) {
  const time = check(state);
  return Boolean(time) && !skewed(time!);
}

export const fixTimeDriftBreakingLogons: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "time-synchronization",
  slug: "fix-time-drift-breaking-logons",
  machine: timeDriftDc,
  ticket: {
    id: "INC-2035",
    priority: "Critical",
    from: "Grace Kim, Office Manager",
    title: "Several people can't sign in this morning",
    request: `Several people can't sign in this morning, and the error mentions the time. You are signed in to HQ-DC01, the domain controller that holds the PDC emulator role for harborline.local. The other computers are HQ-FS01 (the file server) and ACC-PC07 (a workstation). First, find out how far each clock is from the others: w32tm /monitor shows every computer's offset, and w32tm /query /status or /source (add /computer:<name> for another machine) shows where each one gets its time. HQ-DC01 should take its time from pool.ntp.org, and every other computer should take it from the domain hierarchy, not from a time server of its own. Set the PDC up with w32tm /config /manualpeerlist:"pool.ntp.org,0x8" /syncfromflags:manual /reliable:yes /update, then resync it. Put the members back on the hierarchy with w32tm /config /computer:<name> /syncfromflags:domhier /update and resync each one with w32tm /resync /computer:<name> /rediscover. Do the PDC first: a member copies the clock of the computer above it. Finish when no computer is more than 5 minutes from the right time. (The simulator has no event log for the time service, so use w32tm to check your work.)`,
    access: { username: "Administrator", password: timeDriftDc.administratorPassword },
    requirements: [
      "Identify machines with time drift",
      "HQ-DC01 (PDC emulator) syncs from pool.ntp.org",
      "Members sync from the domain hierarchy",
      "Clock skew under 5 minutes everywhere",
      "Users can sign in",
    ],
  },
  tasks: [
    { id: "diagnose", title: "Check each computer's clock and time source with w32tm", lessonSlug: "lesson-2", check: diagnosedOk },
    { id: "pdc", title: "Set HQ-DC01 (PDC emulator) to sync from pool.ntp.org and announce as reliable", lessonSlug: "lesson-3", check: pdcOk },
    { id: "members", title: "Put HQ-FS01 and ACC-PC07 back on the domain hierarchy", lessonSlug: "lesson-4", check: hierarchyOk },
    { id: "skew", title: "Get every clock within 5 minutes of the right time so sign-ins work", lessonSlug: "lesson-5", check: skewOk },
  ],
};
