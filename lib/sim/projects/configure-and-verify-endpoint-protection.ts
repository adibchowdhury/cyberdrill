import { EICAR_NAME, SIM_THREAT_NAME } from "../defender";
import { sqlServer, PLANTED_THREAT_PATH } from "../machines/sql-server";
import { lookup } from "../fs";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const trim = (path: string) => (/^[a-z]:\\$/i.test(path) ? path : path.replace(/\\+$/, ""));

function realTimeOk(state: MachineState) {
  const d = state.defender;
  return Boolean(d?.realTime && d.behavior && d.ioav);
}

// Tamper protection is a Windows Security setting. Nothing but the Windows Security window turns it on.
function tamperOk(state: MachineState) {
  return Boolean(state.defender?.tamper);
}

// A full scan (ScanParameters 2) every Sunday (day 1) at 3 AM.
function scheduleOk(state: MachineState) {
  const d = state.defender;
  return Boolean(d && d.scanDay === 1 && d.scanTime === "03:00:00" && d.scanParameters === 2);
}

// D:\SQLData is the only exclusion: no path, extension or process exclusion beside it.
function exclusionsOk(state: MachineState) {
  const d = state.defender;
  return Boolean(d && d.exclusionPath.length === 1 && eq(trim(d.exclusionPath[0]), "D:\\SQLData") && d.exclusionExtension.length === 0 && d.exclusionProcess.length === 0);
}

// Signatures were pulled (the seeded ones are a week old) and Defender checks for updates at least every 24 hours.
function signaturesOk(state: MachineState) {
  const d = state.defender;
  return Boolean(d && d.signatureCurrent && d.signatureInterval >= 1 && d.signatureInterval <= 24);
}

// The EICAR test file was caught and quarantined while the machine was protected.
function eicarOk(state: MachineState) {
  return Boolean(state.defender?.threats.some((threat) => threat.name === EICAR_NAME && threat.action === "Quarantined"));
}

// The scan with the exclusions fixed found the threat the C:\ exclusion was hiding, and it was removed, not excluded.
function cleanedOk(state: MachineState) {
  const d = state.defender;
  const found = d?.threats.find((threat) => threat.name === SIM_THREAT_NAME);
  return Boolean(found && !found.active && found.action === "Removed" && !lookup(state.fs, PLANTED_THREAT_PATH).node && !d!.threats.some((threat) => threat.active));
}

// A short written record of the test: the machine, the file, the threat and what happened to it.
function recordOk(state: MachineState) {
  const text = lookup(state.fs, "C:\\IT\\Endpoint-Test.txt").node?.content ?? "";
  return eicarOk(state) && text.length >= 40 && /sql01/i.test(text) && /eicar/i.test(text) && /quarantin/i.test(text);
}

export const configureAndVerifyEndpointProtection: SimProject = {
  path: "windows-administration",
  phase: "windows-security-administration",
  module: "endpoint-protection",
  slug: "configure-and-verify-endpoint-protection",
  machine: sqlServer,
  ticket: {
    id: "REQ-2049",
    priority: "Normal",
    from: "Dev Patel, IT Manager",
    title: "Configure and Verify Endpoint Protection",
    request:
      "Antivirus settings vary across machines and I want one standard I can prove, not assume. This is SQL01, the database server. Someone switched real-time protection off 'because the app was slow', someone excluded all of C:\\, and the signatures look old. Bring it to the standard: real-time protection and tamper protection on, a full scan every Sunday at 3 AM, the only exclusion D:\\SQLData (the database vendor's guidance), and signatures checked for at least daily and up to date. Then prove it: test with the harmless EICAR test file, deal with anything else Defender finds once it can see the whole disk, and write what you did in C:\\IT\\Endpoint-Test.txt.\n\nThe simulation covers the Defender PowerShell cmdlets and the Windows Security app (open it with 'start windowsdefender:' or the Start menu). It has no Group Policy editor and no Defender for Endpoint portal.",
    access: { username: "Administrator", password: sqlServer.administratorPassword },
    requirements: [
      "Real-time protection on",
      "Tamper protection on (set in Windows Security, not with PowerShell)",
      "A full scan every Sunday at 3 AM",
      "D:\\SQLData is the only exclusion (no other path, extension or process)",
      "Signatures updated, and checked for at least every 24 hours",
      "The EICAR test file detected and quarantined",
      "Any real detection removed, and a written record in C:\\IT\\Endpoint-Test.txt",
    ],
  },
  tasks: [
    { id: "realtime", title: "Turn real-time protection back on", lessonSlug: "lesson-1", check: realTimeOk },
    { id: "schedule", title: "Schedule a full scan every Sunday at 3 AM", lessonSlug: "lesson-2", check: scheduleOk },
    { id: "exclusions", title: "Leave D:\\SQLData as the only exclusion", lessonSlug: "lesson-2", check: exclusionsOk },
    { id: "signatures", title: "Update the signatures and check for updates at least every 24 hours", lessonSlug: "lesson-1", check: signaturesOk },
    { id: "tamper", title: "Turn tamper protection on in Windows Security", lessonSlug: "lesson-3", check: tamperOk },
    { id: "eicar", title: "Test with the EICAR file: Defender must detect and quarantine it", lessonSlug: "lesson-5", check: eicarOk },
    { id: "cleanup", title: "Scan, find the threat the exclusions were hiding and remove it", lessonSlug: "lesson-5", check: cleanedOk },
    { id: "record", title: "Write the test record in C:\\IT\\Endpoint-Test.txt", lessonSlug: "lesson-5", check: recordOk },
  ],
};
