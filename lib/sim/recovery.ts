import { child, createNode } from "./machines/file-server";
import { lookup } from "./fs";
import { aclTemplate, P } from "./security";
import type { MachineState, RecoveryState } from "./types";

// Disaster recovery of one server: the Windows Server Backup command line (wbadmin) in the Windows Recovery Environment,
// a bare-metal system recovery from a backup disk, the first boot of the restored server, a secure channel check, and a
// file-level test restore to another place. There is no real disk, image or boot: the simulation keeps the backup versions and
// what was restored, so the checks read what the learner did. Only machines with state.recovery use it.

export type RecoveryResult = { state: MachineState; lines: string[] };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const GIB = 1024 ** 3;
export const RECOVERY_HOSTNAME = "HQ-APP01";
export const RECOVERY_VERSIONS = ["12/17/2026-21:00", "12/18/2026-21:00"];
export const RECOVERY_ITEMS: Record<string, string> = {
  "C:\\Apps\\Orders\\app.config": "[Orders]\r\nDatabase=HQ-DB01\r\nListenPort=8443\r\nBuild=2026.12.1\r\n",
  "C:\\Apps\\Orders\\license.key": "ORD-7731-XK40-2026\r\n",
};

export function defaultRecovery(): RecoveryState {
  return { phase: "winre", versionsListed: false, restored: null, recreatedDisks: false, secureChannelChecked: false, testRestores: [] };
}

// The backup disk, the two data drives and the empty replacement system drive.
export function seedRecoveryDrives(state: MachineState) {
  const fs = state.fs;
  const volume = (letter: string, label: string, total: number, used: number) => {
    const root = createNode(state, null, `${letter}:\\`, "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
    fs.volumes.push({ letter, fileSystem: "NTFS", label, total, used, rootId: root.id });
    return root;
  };
  const data = volume("D", "OrderData", 200 * GIB, 41 * GIB);
  const orders = child(state, data, "D:\\Orders", "directory");
  child(state, orders, "D:\\Orders\\orders-2026.mdf", "file", { content: "order database file" });
  const logs = volume("E", "Logs", 100 * GIB, 12 * GIB);
  child(state, child(state, logs, "E:\\Logs", "directory"), "E:\\Logs\\app-2026-12-18.log", "file", { content: "log" });
  const backup = volume("F", "Backup", 1000 * GIB, 180 * GIB);
  child(state, child(state, child(state, backup, "F:\\WindowsImageBackup", "directory"), "F:\\WindowsImageBackup\\HQ-APP01", "directory"), "F:\\WindowsImageBackup\\HQ-APP01\\MediaId", "file", { content: "media" });
}

export function isRecoveryStatement(state: MachineState, statement: string) {
  if (!state.recovery) return false;
  const text = statement.trim();
  const word = (text.split(/\s+/)[0] ?? "").toLowerCase().replace(/\.exe$/, "");
  return ["wbadmin", "get-wbsummary", "wpeutil", "test-computersecurechannel", "restart-computer", "shutdown"].includes(word);
}

function argsOf(text: string) {
  const tokens = (text.match(/(?:[^\s"]+|"[^"]*")+/g) ?? []).map((token) => token.replace(/"/g, ""));
  const named: Record<string, string> = {};
  const words: string[] = [];
  for (const token of tokens.slice(1)) {
    if (/^[-/]/.test(token)) {
      const body = token.slice(1);
      const colon = body.indexOf(":");
      named[(colon < 0 ? body : body.slice(0, colon)).toLowerCase()] = colon < 0 ? "" : body.slice(colon + 1);
    } else words.push(token);
  }
  return { named, words };
}

const BANNER = ["wbadmin 1.0 - Backup command-line tool", "(C) Copyright Microsoft Corporation. All rights reserved.", ""];
const err = (state: MachineState, ...message: string[]): RecoveryResult => ({ state, lines: [...BANNER, ...message] });

function bootIntoRestoredServer(state: MachineState): MachineState {
  const next = structuredClone(state);
  next.recovery!.phase = "online";
  next.hostname = RECOVERY_HOSTNAME;
  next.env.COMPUTERNAME = RECOVERY_HOSTNAME;
  next.domain = "corp.local";
  const adapter = next.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "192.168.10.20";
  adapter.dns = ["192.168.10.10"];
  adapter.suffix = "corp.local";
  adapter.lease = { ipv4: "192.168.10.20", prefix: 24, gateway: "192.168.10.1", dns: ["192.168.10.10"] };
  const root = lookup(next.fs, "C:\\").node;
  if (root) {
    const apps = child(next, child(next, root, "C:\\Apps", "directory"), "C:\\Apps\\Orders", "directory");
    for (const [path, content] of Object.entries(RECOVERY_ITEMS)) child(next, apps, path, "file", { content });
  }
  // The order service starts before the database server answers on the first boot after a restore, so it is left stopped.
  next.services.push({ name: "OrderApp", displayName: "Harborline Order Application", status: "Stopped", startup: "Automatic" });
  return next;
}

export function recoveryStatement(state: MachineState, statement: string): RecoveryResult | null {
  if (!isRecoveryStatement(state, statement)) return null;
  const rec = state.recovery!;
  const text = statement.trim();
  const word = (text.split(/\s+/)[0] ?? "").toLowerCase().replace(/\.exe$/, "");
  const { named, words } = argsOf(text);
  const online = rec.phase === "online";

  if (word === "get-wbsummary") {
    return { state, lines: ["", "NextBackupTime                  : ", "NumberOfVersions               : 0", "LastSuccessfulBackupTime        : ", "LastBackupResultHR              : 0", "(This server's own backup schedule is gone with its system drive. The backup disk F: holds the versions: wbadmin get versions -backupTarget:F:)"] };
  }

  if (word === "test-computersecurechannel") {
    if (!online) return { state, lines: ["Test-ComputerSecureChannel : The computer is not joined to a domain. Boot the restored server first."] };
    const next = structuredClone(state);
    next.recovery!.secureChannelChecked = true;
    const verbose = /-verbose\b/i.test(text);
    return { state: next, lines: [...(verbose ? [`VERBOSE: The secure channel between the local computer and the domain ${state.domain} is in good condition.`] : []), "True"] };
  }

  if (word === "wpeutil" || word === "restart-computer" || word === "shutdown") {
    if (word === "wpeutil" && !/^reboot$/i.test(words[0] ?? "") && !/^reboot$/i.test(text.split(/\s+/)[1] ?? "")) return { state, lines: ["Usage: wpeutil reboot"] };
    if (word === "shutdown" && !/\/r\b/i.test(text)) return { state, lines: ["Usage: shutdown /r /t 0"] };
    if (online) return { state, lines: ["The server is already running its restored system. (No restart is needed for this project.)"] };
    if (!rec.restored) return { state, lines: ["The system drive is empty, so there is nothing to start. Restore the system image first, or the server will not boot."] };
    return { state: bootIntoRestoredServer(state), lines: ["Restarting. HQ-APP01 is starting from the restored system drive...", "", "The server started. Open PowerShell and check the result."] };
  }

  // wbadmin
  const verb = `${words[0] ?? ""} ${words[1] ?? ""}`.trim().toLowerCase();
  const target = named.backuptarget;
  const targetOk = target && /^f:\\?$/i.test(target);
  const noBackups = (letter: string) => err(state, `ERROR - A backup could not be found on ${letter}. Check the backup location: the backups for this server are on the disk labeled Backup.`);

  if (verb === "get versions") {
    if (!target) return err(state, "ERROR - No backup location was given. Add -backupTarget: with the disk or share that holds the backups.");
    if (!targetOk) return noBackups(target);
    const next = structuredClone(state);
    next.recovery!.versionsListed = true;
    const lines = [...BANNER];
    for (const version of RECOVERY_VERSIONS) {
      const [date, time] = version.split("-");
      lines.push(`Backup time: ${date} ${time}`, "Backup target: Fixed Disk labeled F:", `Version identifier: ${version}`, "Can Recover: Volume(s), Bare Metal Recovery, System State, Application(s)", "");
    }
    return { state: next, lines };
  }

  if (verb === "get items") {
    if (!target) return err(state, "ERROR - No backup location was given. Add -backupTarget: with the disk or share that holds the backups.");
    if (!targetOk) return noBackups(target);
    const version = named.version;
    if (!version || !RECOVERY_VERSIONS.includes(version)) return err(state, `ERROR - The backup version ${version ?? "(none)"} was not found. List the versions with wbadmin get versions.`);
    return { state, lines: [...BANNER, "Volume 'System Reserved'", "Volume 'Local Disk (C:)'", "Application(s): Registry, Cluster Database", "Bare Metal Recovery", "System State", "Component(s): C:\\Apps\\Orders", ""] };
  }

  if (verb === "start sysrecovery") {
    if (online) return err(state, "ERROR - A system recovery can only run from the Windows Recovery Environment. Boot from the Windows Server installation media (Repair your computer > Troubleshoot > Command Prompt).");
    if (!target) return err(state, "ERROR - No backup location was given. Add -backupTarget:F: .");
    if (!targetOk) return noBackups(target);
    const version = named.version;
    if (!version) return err(state, "ERROR - The version identifier is required. Add -version: from wbadmin get versions.");
    if (!RECOVERY_VERSIONS.includes(version)) return err(state, `ERROR - The backup version ${version} was not found on F:. List the versions with wbadmin get versions -backupTarget:F:.`);
    if (named.machine && !eq(named.machine, RECOVERY_HOSTNAME)) return err(state, `ERROR - There are no backups of the machine ${named.machine} on F:. The backups here are for ${RECOVERY_HOSTNAME}.`);
    if (!("quiet" in named)) return err(state, "Do you want to start the system recovery operation? [Y] Yes [N] No", "(The simulation cannot answer this prompt. Add -quiet to run without it.)");
    const next = structuredClone(state);
    next.recovery!.restored = { version, allVolumes: "restoreallvolumes" in named };
    next.recovery!.recreatedDisks = "recreatedisks" in named;
    return {
      state: next,
      lines: [...BANNER, `Starting system recovery from backup ${version} on F: ...`, ...("recreatedisks" in named ? ["Recreating the disk layout of Disk 0 (the replacement system drive). Disks D: and E: are not in this backup and are not touched."] : []), "Restoring System Reserved ... 100%", "Restoring Local Disk (C:) ... 100%", "Restoring System State ... 100%", "", "The system recovery operation finished successfully. Restart the server with wpeutil reboot."],
    };
  }

  if (verb === "start recovery") {
    if (!target) return err(state, "ERROR - No backup location was given. Add -backupTarget:F: .");
    if (!targetOk) return noBackups(target);
    const version = named.version;
    if (!version || !RECOVERY_VERSIONS.includes(version)) return err(state, `ERROR - The backup version ${version ?? "(none)"} was not found on F:. List the versions with wbadmin get versions -backupTarget:F:.`);
    const type = (named.itemtype ?? "").toLowerCase();
    if (type !== "file") return err(state, "ERROR - This test restores single files. Use -itemType:File.");
    const item = named.items;
    if (!item) return err(state, "ERROR - Name what to recover with -items: (for example a file path inside the backup).");
    const known = Object.keys(RECOVERY_ITEMS).filter((path) => eq(path, item) || path.toLowerCase().startsWith(`${item.toLowerCase().replace(/\\+$/, "")}\\`));
    if (known.length === 0) return err(state, `ERROR - ${item} is not in the backup ${version}. Backups of this server hold only the critical volumes (C:).`);
    if (!("quiet" in named)) return err(state, "Do you want to start the recovery operation? [Y] Yes [N] No", "(The simulation cannot answer this prompt. Add -quiet to run without it.)");
    const where = named.recoverytarget;
    const next = structuredClone(state);
    if (!where) {
      next.recovery!.testRestores.push({ version, target: "(original location)", files: known });
      for (const path of known) {
        const found = lookup(next.fs, path).node;
        if (found) found.content = RECOVERY_ITEMS[path];
      }
      return { state: next, lines: [...BANNER, `Recovered ${known.length} file(s) over the originals. (Restoring over production files is how a test breaks the live server. Use -recoveryTarget: to restore somewhere else.)`] };
    }
    const folder = where.replace(/\\+$/, "");
    const drive = lookup(next.fs, `${folder.slice(0, 2)}\\`).node;
    if (!drive) return err(state, `ERROR - The recovery target ${where} cannot be reached.`);
    let dir = lookup(next.fs, folder).node;
    if (!dir) {
      const rootNode = lookup(next.fs, `${folder.slice(0, 2)}\\`).node!;
      const parts = folder.slice(3).split("\\");
      let current = rootNode;
      let built = folder.slice(0, 2);
      for (const part of parts) {
        built = `${built}\\${part}`;
        const existing = lookup(next.fs, built).node;
        current = existing ?? child(next, current, built, "directory");
      }
      dir = current;
    }
    for (const path of known) {
      const name = path.slice(path.lastIndexOf("\\") + 1);
      const target = `${folder}\\${name}`;
      const existing = lookup(next.fs, target).node;
      if (existing) existing.content = RECOVERY_ITEMS[path];
      else child(next, dir, target, "file", { content: RECOVERY_ITEMS[path] });
    }
    next.recovery!.testRestores.push({ version, target: folder, files: known });
    return { state: next, lines: [...BANNER, `Starting recovery of ${known.length} file(s) from backup ${version} to ${folder} ...`, ...known.map((path) => `  Recovered ${path}`), "", "The recovery operation finished successfully."] };
  }

  return err(state, `ERROR - '${(words[0] ?? "").trim() || text}' is not a wbadmin command this simulation supports. Try: get versions, get items, start sysrecovery, start recovery.`);
}
