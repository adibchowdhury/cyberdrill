import { duplicateSpns, taskTarget } from "../auth";
import { lookup } from "../fs";
import { authServer, ROTATED_PASSWORD } from "../machines/auth-server";
import { isIpv4 } from "../format";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const account = (state: MachineState) => state.auth?.accounts.find((item) => item.sam === "svc-backup");

// The learner read the domain controller's 4771 events for svc-backup (the failing step).
function stepOk(state: MachineState) {
  return state.auth?.seen.dcFailures === true;
}

// ...and the file server's logon events for svc-backup, which show the protocol the last good logon used.
function protocolOk(state: MachineState) {
  return state.auth?.seen.fsLogons === true;
}

// Account state, SPNs and the clock were each checked with a real command before anything was changed.
function ruledOutOk(state: MachineState) {
  const seen = state.auth?.seen;
  return Boolean(seen?.account && seen.spn && seen.clock);
}

// The cause is fixed without destroying the evidence: the task holds svc-backup's current password and still runs as
// svc-backup against the server name, the password was not reset again and no SPN went onto the wrong account.
function fixOk(state: MachineState) {
  const auth = state.auth;
  const svc = account(state);
  const task = state.tasks?.find((item) => eq(item.name, "Nightly-Backup"));
  if (!auth || !svc || !task) return false;
  const target = taskTarget(state);
  return (
    eq(task.user.replace(/^.*\\/, ""), "svc-backup") &&
    auth.taskPassword === svc.password &&
    svc.password === ROTATED_PASSWORD &&
    svc.passwordLastSet === auth.rotatedAt &&
    svc.spns.length === 0 &&
    duplicateSpns(auth).length === 0 &&
    Boolean(target) &&
    !isIpv4(target!) &&
    svc.enabled &&
    !svc.lockedOut
  );
}

// The task ran after the fix and the whole trail worked: a Kerberos logon to the file server by name.
function confirmOk(state: MachineState) {
  const run = state.auth?.lastRun;
  const task = state.tasks?.find((item) => eq(item.name, "Nightly-Backup"));
  return fixOk(state) && Boolean(run?.ok && run.protocol === "Kerberos" && task && task.lastResult === 0);
}

// A short written record of the flow: the account, the protocol, the failing step and the cause.
function recordOk(state: MachineState) {
  const text = lookup(state.fs, "C:\\IT\\INC-2046-notes.txt").node?.content ?? "";
  return confirmOk(state) && text.length >= 80 && /svc-backup/i.test(text) && /kerberos/i.test(text) && /4771|0x18|pre-?auth/i.test(text) && /password/i.test(text);
}

export const traceAnAuthenticationFailure: SimProject = {
  path: "windows-administration",
  phase: "windows-security-administration",
  module: "windows-authentication",
  slug: "trace-an-authentication-failure",
  machine: authServer,
  ticket: {
    id: "INC-2046",
    priority: "High",
    from: "Dev Patel, IT Manager",
    title: "Trace an Authentication Failure",
    request:
      "The svc-backup account keeps failing to authenticate to HQ-FS01 overnight: the nightly backup from this server, HQ-BK01, has not completed for two nights. Trace the failure from the client to the domain controller and the file server, find the real cause and fix it, without making the evidence disappear (do not reset the password again; the current one is in C:\\IT\\Password-Rotation.txt). Then run the job and prove the logon now works the right way, and write a short record of the flow in C:\\IT\\INC-2046-notes.txt.\n\nThe simulation covers PowerShell and the command line. Read the Security logs with Get-WinEvent (add -ComputerName HQ-DC01 or HQ-FS01 for the other computers), check the account with Get-ADUser, and use klist, setspn, nltest and w32tm. There is no Event Viewer console. Dev's original note is in C:\\IT\\Dev-note.txt.",
    access: { username: "Administrator", password: authServer.administratorPassword },
    requirements: [
      "Find the failing step in the domain controller's Security log (event 4771 for svc-backup)",
      "Identify the protocol the file server logon used (event 4624 on HQ-FS01)",
      "Rule out the account state, the SPNs and the clock with real checks",
      "Fix the cause: the password saved in the Nightly-Backup task, not another reset, an IP address or a new SPN",
      "Run the job and confirm a Kerberos logon to HQ-FS01 by name",
      "Document the flow in C:\\IT\\INC-2046-notes.txt",
    ],
  },
  tasks: [
    { id: "step", title: "Find the failing step: read event 4771 for svc-backup in the HQ-DC01 Security log", lessonSlug: "lesson-5", check: stepOk },
    { id: "protocol", title: "Find out which protocol the file server logon used: read event 4624 on HQ-FS01", lessonSlug: "lesson-2", check: protocolOk },
    { id: "ruledout", title: "Rule out the account (Get-ADUser), the SPNs (setspn) and the clock (w32tm)", lessonSlug: "lesson-1", check: ruledOutOk },
    { id: "fix", title: "Fix the cause without resetting the password again or using an IP address", lessonSlug: "lesson-5", check: fixOk },
    { id: "confirm", title: "Run the Nightly-Backup task and confirm a Kerberos logon to HQ-FS01", lessonSlug: "lesson-4", check: confirmOk },
    { id: "record", title: "Write the flow in C:\\IT\\INC-2046-notes.txt", lessonSlug: "lesson-4", check: recordOk },
  ],
};
