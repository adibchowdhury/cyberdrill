import { childrenOf, lookup, readContent } from "../fs";
import { failedServer } from "../machines/failed-server";
import { RECOVERY_VERSIONS } from "../recovery";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const LATEST = RECOVERY_VERSIONS[RECOVERY_VERSIONS.length - 1];

// The backups on F: were listed, so the learner knows the recovery points.
function versionsOk(state: MachineState) {
  return Boolean(state.recovery?.versionsListed);
}

// The newest backup (21:00 the night before, 9 hours old, inside the 24-hour RPO) was restored from the recovery
// environment, and the server booted from it.
function restoreOk(state: MachineState) {
  const recovery = state.recovery;
  return Boolean(recovery && recovery.phase === "online" && recovery.restored && recovery.restored.version === LATEST);
}

// Back as HQ-APP01 with its old address and domain, and the secure channel was checked after the restore.
function identityOk(state: MachineState) {
  const adapter = state.adapters[0];
  return Boolean(state.recovery?.phase === "online" && eq(state.hostname, "HQ-APP01") && adapter?.ipv4 === "192.168.10.20" && eq(state.domain, "corp.local") && state.recovery.secureChannelChecked);
}

// The order application is running again, and the data drives still hold their data.
function servicesOk(state: MachineState) {
  const service = state.services.find((item) => eq(item.name, "OrderApp"));
  const dataKept = Boolean(lookup(state.fs, "D:\\Orders\\orders-2026.mdf").node && lookup(state.fs, "E:\\Logs\\app-2026-12-18.log").node);
  return Boolean(state.recovery?.phase === "online" && service?.status === "Running" && dataKept);
}

function runbookText(state: MachineState) {
  const folder = lookup(state.fs, "C:\\DR").node;
  if (!folder) return "";
  return childrenOf(state.fs, folder)
    .filter((node) => node.type === "file" && /runbook/i.test(node.name))
    .map((node) => (readContent(node) ?? []).join("\n"))
    .join("\n");
}

// A runbook in C:\DR that someone else could follow: the targets, the dependency order, the exact commands, numbered steps and a verification.
function runbookOk(state: MachineState) {
  const text = runbookText(state).toLowerCase();
  if (!text) return false;
  const dc = text.indexOf("hq-dc01");
  const db = text.indexOf("hq-db01");
  const restore = text.indexOf("sysrecovery");
  // Numbered steps, one per line.
  const numbered = (text.match(/(?:^|\s)\d{1,2}[.)]\s+[a-z]/gm) ?? []).length;
  return (
    /rto/.test(text) && /4\s*hours?/.test(text) && /rpo/.test(text) && /24\s*hours?/.test(text) &&
    text.includes("wbadmin") && text.includes("get versions") && restore >= 0 && text.includes("test-computersecurechannel") &&
    dc >= 0 && db > dc && restore > db && numbered >= 6
  );
}

// A restore test: a file restored from the backup to another place (not over the live server) and readable there.
function testRestoreOk(state: MachineState) {
  const test = state.recovery?.testRestores.find((item) => item.target !== "(original location)" && item.files.length > 0);
  if (!test) return false;
  const file = lookup(state.fs, `${test.target}\\app.config`).node;
  return Boolean(file && /Database=HQ-DB01/.test((readContent(file) ?? []).join("\n")));
}

export const recoverFromAFailedServer: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "disaster-recovery",
  slug: "recover-from-a-failed-server",
  machine: failedServer,
  ticket: {
    id: "INC-2042",
    priority: "Critical",
    from: "Priya Raman, IT Director",
    title: "Recover From a Failed Server",
    request:
      "HQ-APP01's system drive died overnight. Rebuild it from backup within our 4-hour recovery target (RTO 4 hours, RPO 24 hours), and write it up so anyone on the team could do it again.\n\nThe replacement system drive is in and the server is booted from the Windows Server installation media into the recovery environment: this command prompt and PowerShell are that environment. The backups are on the disk labeled F:. The data drives D: and E: are healthy. HQ-APP01 depends on HQ-DC01 (Active Directory and DNS) and HQ-DB01 (database), which are already up. List the backups, then restore the newest one that meets the RPO as a bare-metal system recovery (wbadmin start sysrecovery). Restart, then check that the server is back as HQ-APP01 at 192.168.10.20 on the domain with a working secure channel (Test-ComputerSecureChannel -Verbose), and bring its services back. Write the runbook as C:\\DR\\Runbook-HQ-APP01.txt: the RTO and RPO, the recovery order (HQ-DC01, then HQ-DB01, then HQ-APP01), numbered steps with the exact commands, and how you verify. Finally, prove the backup works without touching the live server: restore C:\\Apps\\Orders\\app.config from it to D:\\RestoreTest.\n\n(The simulation has no real disks or boot. It checks which backup you restored, the state of the restored server and your runbook.)",
    access: { username: "Administrator", password: failedServer.administratorPassword },
    requirements: [
      "The backups on F: listed with wbadmin get versions",
      "The 12/18/2026-21:00 backup restored with wbadmin start sysrecovery from the recovery environment, then the server restarted",
      "Server back as HQ-APP01 at 192.168.10.20 on the corp.local domain; Test-ComputerSecureChannel run after the restore",
      "OrderApp running again, and the data on D: and E: untouched",
      "Runbook C:\\DR\\Runbook-HQ-APP01.txt with RTO and RPO, recovery order, numbered steps, exact commands and a verification",
      "A test restore of C:\\Apps\\Orders\\app.config from the backup to D:\\RestoreTest (not over the live file)",
    ],
  },
  tasks: [
    { id: "versions", title: "List the backups on F: and find the recovery points", lessonSlug: "lesson-1", check: versionsOk },
    { id: "restore", title: "Restore the newest backup (within the RPO) as a bare-metal recovery and restart", lessonSlug: "lesson-3", check: restoreOk },
    { id: "identity", title: "Confirm HQ-APP01, 192.168.10.20, the domain and the secure channel", lessonSlug: "lesson-3", check: identityOk },
    { id: "services", title: "Bring OrderApp back with the data drives untouched", lessonSlug: "lesson-3", check: servicesOk },
    { id: "runbook", title: "Write the runbook: targets, recovery order, exact steps and verification", lessonSlug: "lesson-4", check: runbookOk },
    { id: "drtest", title: "Test the backup: restore app.config to D:\\RestoreTest, not over the live file", lessonSlug: "lesson-5", check: testRestoreOk },
  ],
};
