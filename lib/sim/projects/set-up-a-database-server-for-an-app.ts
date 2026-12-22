import { lookup } from "../fs";
import { sqlServer } from "../machines/sql-server";
import { ADMIN_GROUP, AGENT_SERVICE, APP_GROUP, APP_SUBNET, DAY_MS, ENGINE_SERVICE, eq, isRetentionScript, safeServiceAccount } from "../sqlcommon";
import { sysadminLogins } from "../tsql";
import { findService } from "../services";
import type { MachineState, SqlBackupSet, SqlJob, SqlState } from "../types";
import type { SimProject } from "./types";

const BACKUP_FOLDER = "D:\\SQLBackup";
const SERVICE_LOGINS = ["sa", "NT Service\\MSSQLSERVER", "NT Service\\SQLSERVERAGENT", ADMIN_GROUP];
const hourOf = (startTime: number) => Math.floor(startTime / 10000);
const night = (hour: number) => hour >= 20 || hour < 6;

function sqlOf(state: MachineState): SqlState | null {
  return state.sql ?? null;
}

// SQL Server is installed as the default instance with only the Database Engine and TCP/IP on.
function installOk(state: MachineState) {
  const install = sqlOf(state)?.install;
  return Boolean(install && install.features.length === 1 && install.features[0] === "SQLENGINE" && install.tcp && findService(state, ENGINE_SERVICE));
}

// Windows authentication only, with the admin group (not a person) as the one sysadmin, sa unable to sign in.
function authOk(state: MachineState) {
  const sql = sqlOf(state);
  if (!sql?.install || sql.install.mixedMode) return false;
  const sysadmins = sysadminLogins(sql);
  const group = sysadmins.find((login) => eq(login.name, ADMIN_GROUP));
  const sa = sql.logins.find((login) => eq(login.name, "sa"));
  return Boolean(group && !group.disabled && sa?.disabled && sysadmins.every((login) => SERVICE_LOGINS.some((name) => eq(name, login.name))));
}

// The engine and the Agent each run as their own low-privileged account: not a domain admin, not Local System.
function accountsOk(state: MachineState) {
  const sql = sqlOf(state);
  const engine = findService(state, ENGINE_SERVICE);
  const agent = findService(state, AGENT_SERVICE);
  if (!sql?.install || !engine?.account || !agent?.account) return false;
  return safeServiceAccount(sql, engine.account) && safeServiceAccount(sql, agent.account) && !eq(engine.account, agent.account);
}

// SQL Server Agent starts by itself and is running, so the nightly job can run.
function agentOk(state: MachineState) {
  const agent = findService(state, AGENT_SERVICE);
  return Boolean(agent && agent.startup === "Automatic" && agent.status === "Running");
}

// Port 1433 is open to the application subnet only: every enabled inbound allow rule for it is scoped to 192.168.10.0/24.
function firewallOk(state: MachineState) {
  const sql = sqlOf(state);
  if (!sql) return false;
  const open = sql.firewall.filter((rule) => rule.enabled && rule.direction === "Inbound" && rule.action === "Allow" && /^(tcp|any)$/i.test(rule.protocol) && /^(any|1433)$/i.test(rule.localPort));
  return open.length > 0 && open.every((rule) => eq(rule.remoteAddress, APP_SUBNET));
}

// LedgerDB exists and the app group can read and write it, and nothing more: no db_owner, no sysadmin, no per-person logins.
function databaseOk(state: MachineState) {
  const sql = sqlOf(state);
  const db = sql?.databases.find((item) => eq(item.name, "LedgerDB"));
  if (!sql || !db || db.state !== "ONLINE") return false;
  const login = sql.logins.find((item) => eq(item.name, APP_GROUP));
  const user = db.users.find((item) => eq(item.login, APP_GROUP));
  if (!login || login.disabled || login.roles.length > 0 || !user) return false;
  const roles = [...user.roles].sort().join(",");
  const people = sql.logins.some((item) => item.kind === "windows" && !item.roles.includes("sysadmin"));
  return roles === "db_datareader,db_datawriter" && !people;
}

function ledgerBackupStep(job: SqlJob) {
  return job.steps.find((step) => step.subsystem === "TSQL" && /^\s*backup\s+database\s+\[?ledgerdb\]?\s+to\s+disk\s*=\s*n?'d:\\sqlbackup\\[^']+\.bak'/i.test(step.command) && /checksum/i.test(step.command));
}
function retentionStep(job: SqlJob) {
  return job.steps.find((step) => step.subsystem === "PowerShell" && isRetentionScript(step.command) && /d:\\sqlbackup/i.test(step.command) && /adddays\(\s*-\s*14\s*\)/i.test(step.command));
}
function backupJob(sql: SqlState) {
  return sql.jobs.find((job) => job.enabled && job.onServer && ledgerBackupStep(job));
}

// A nightly Agent job: a checksummed full backup of LedgerDB to D:\SQLBackup, a daily night-time schedule and a step that deletes backups older than 14 days.
function backupJobOk(state: MachineState) {
  const sql = sqlOf(state);
  const job = sql ? backupJob(sql) : undefined;
  if (!job) return false;
  const daily = job.schedules.some((schedule) => schedule.freqType === 4 && schedule.freqInterval === 1 && night(hourOf(schedule.startTime)));
  return daily && Boolean(retentionStep(job));
}

// With nothing backing up the log, Simple recovery matches a nightly full backup; Full recovery needs a scheduled log backup job.
function recoveryOk(state: MachineState) {
  const sql = sqlOf(state);
  const db = sql?.databases.find((item) => eq(item.name, "LedgerDB"));
  if (!sql || !db) return false;
  if (db.recovery === "SIMPLE") return true;
  return db.recovery === "FULL" && sql.jobs.some((job) => job.enabled && job.onServer && job.schedules.length > 0 && job.steps.some((step) => step.subsystem === "TSQL" && /backup\s+log\s+\[?ledgerdb\]?/i.test(step.command)));
}

function backupSet(state: MachineState, path: string): SqlBackupSet | null {
  const node = lookup(state.fs, path).node;
  if (!node || node.type !== "file") return null;
  try {
    const parsed = JSON.parse(node.content ?? "") as { hl?: string; sets?: SqlBackupSet[] };
    return parsed.hl === "sqlbackup" ? (parsed.sets?.find((set) => eq(set.database, "LedgerDB") && set.type === "FULL") ?? null) : null;
  } catch {
    return null;
  }
}

function ledgerBackups(state: MachineState) {
  const sql = sqlOf(state);
  const folder = lookup(state.fs, BACKUP_FOLDER).node;
  if (!sql || !folder) return [];
  return Object.values(state.fs.nodes)
    .filter((node) => node.parentId === folder.id && node.type === "file")
    .map((node) => `${BACKUP_FOLDER}\\${node.name}`)
    .filter((path) => backupSet(state, path)?.checksum);
}

// The job ran and succeeded, a checksummed LedgerDB backup is in D:\SQLBackup, and it was checked with RESTORE VERIFYONLY ... WITH CHECKSUM.
function proofOk(state: MachineState) {
  const sql = sqlOf(state);
  const job = sql ? backupJob(sql) : undefined;
  if (!sql || !job || !job.history.some((entry) => entry.outcome === "Succeeded")) return false;
  const files = ledgerBackups(state);
  return files.some((path) => sql.verified.some((item) => eq(item.path, path) && item.checksum));
}

// The retention step really ran against D:\SQLBackup: the trial files older than 14 days are gone and the recent one is still there.
function retentionOk(state: MachineState) {
  const sql = sqlOf(state);
  if (!sql) return false;
  const runs = sql.retentionRuns.filter((run) => eq(run.folder, BACKUP_FOLDER) && run.days === 14);
  const last = runs.at(-1);
  if (!last || sql.seeds.length === 0) return false;
  const when = new Date(last.time).getTime();
  const outcome = sql.seeds.map((seed) => {
    const old = when - new Date(seed.written).getTime() >= 14 * DAY_MS;
    return { old, exists: Boolean(lookup(state.fs, seed.path).node) };
  });
  return outcome.some((item) => item.old) && outcome.every((item) => (item.old ? !item.exists : item.exists));
}

// LedgerDB_Test was restored from a LedgerDB backup with MOVE into D:\SQLTest, and the live LedgerDB was never restored over.
function restoreTestOk(state: MachineState) {
  const sql = sqlOf(state);
  if (!sql || sql.restores.some((restore) => restore.overLive)) return false;
  const live = sql.databases.find((item) => eq(item.name, "LedgerDB"));
  return sql.restores.some((restore) => {
    const copy = sql.databases.find((item) => eq(item.name, restore.target));
    return Boolean(live && copy && !eq(copy.name, live.name) && copy.state === "ONLINE" && restore.moved && copy.files.every((file) => /^d:\\sqltest\\/i.test(file.physical)) && backupSet(state, restore.source));
  });
}

// Integrity check, statistics and the heavily fragmented indexes done, and no shrinking.
function maintenanceOk(state: MachineState) {
  const db = sqlOf(state)?.databases.find((item) => eq(item.name, "LedgerDB"));
  if (!db || db.shrunk || !db.checkdb || db.checkdb.errors !== 0 || !db.statsUpdated) return false;
  return db.tables.filter((table) => table.pages > 1000).every((table) => table.fragmentation < 10);
}

// A weekly DBCC CHECKDB job outside business hours and not in the backup's hour.
function checkJobOk(state: MachineState) {
  const sql = sqlOf(state);
  if (!sql) return false;
  const backup = backupJob(sql);
  const backupHours = backup ? backup.schedules.map((schedule) => hourOf(schedule.startTime)) : [];
  return sql.jobs.some(
    (job) =>
      job.enabled &&
      job.onServer &&
      job.steps.some((step) => step.subsystem === "TSQL" && /dbcc\s+checkdb/i.test(step.command)) &&
      job.schedules.some((schedule) => schedule.freqType === 8 && night(hourOf(schedule.startTime)) && !backupHours.includes(hourOf(schedule.startTime))),
  );
}

export const setUpADatabaseServerForAnApp: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "database-administration",
  slug: "set-up-a-database-server-for-an-app",
  machine: sqlServer,
  ticket: {
    id: "REQ-2043",
    priority: "Normal",
    from: "Omar Haddad, Finance Lead",
    title: "Set Up a Database Server for an App",
    request:
      "Our vendor's app needs SQL Server. Please install it securely on HQ-SQL01 and back up the LedgerDB database every night to D:\\SQLBackup, keeping 14 days. We cannot lose more than a day of ledger entries, and the auditors want proof that a backup can be restored.\n\nWhat we know: the vendor supports SQL Server 2022 as the default instance, and says Windows authentication works (its guide calls mixed mode 'recommended for convenience' but nothing needs it). The app only reads and writes tables in LedgerDB. The application servers are on 192.168.10.0/24, and finance staff are in CORP\\LedgerApp-Users. IT admins are in CORP\\SQL-Admins. AD already has the group managed service accounts CORP\\svc-sql$ and CORP\\svc-sqlagent$ for this server. A trial left old backups in D:\\SQLBackup and a firewall rule called 'SQL Server 1433'. The install media is on E:.\n\nThe simulation covers setup.exe (run unattended with /Q), sqlcmd and Invoke-Sqlcmd (Transact-SQL), the service and firewall cmdlets, and Get-CimInstance Win32_Service. It has no SSMS, SQL Server Configuration Manager or interactive sqlcmd prompt. Create Agent jobs with the msdb procedures sp_add_job, sp_add_jobstep, sp_add_jobschedule and sp_add_jobserver, and start one with sp_start_job. To change the recovery model use ALTER DATABASE ... SET RECOVERY. After you create LedgerDB the vendor's installer loads its tables into it.",
    access: { username: "Administrator", password: sqlServer.administratorPassword },
    requirements: [
      "SQL Server on HQ-SQL01: default instance, Database Engine only, TCP/IP on",
      "Windows authentication only, with CORP\\SQL-Admins as the one sysadmin group",
      "Engine and Agent run as separate low-privileged accounts (not a domain admin, not Local System)",
      "SQL Server Agent set to start automatically and running",
      "Port 1433 open to the application subnet 192.168.10.0/24 only",
      "Database LedgerDB, with CORP\\LedgerApp-Users able to read and write it and nothing more",
      "A nightly full backup of LedgerDB to D:\\SQLBackup, with a step that deletes backups older than 14 days",
      "A recovery model that fits a nightly full backup",
      "A backup that has run, been checked and been restored under another name",
      "Weekly integrity check, index and statistics upkeep, no shrinking",
    ],
  },
  tasks: [
    { id: "install", title: "Install SQL Server: default instance, Database Engine only (setup.exe /Q ... from E:)", lessonSlug: "lesson-1", check: installOk },
    { id: "auth", title: "Windows authentication only, with the CORP\\SQL-Admins group as the sysadmin (not a person)", lessonSlug: "lesson-1", check: authOk },
    { id: "accounts", title: "Run the engine and the Agent under separate low-privileged accounts, never a domain admin", lessonSlug: "lesson-2", check: accountsOk },
    { id: "agent", title: "Set SQL Server Agent to start automatically and start it", lessonSlug: "lesson-2", check: agentOk },
    { id: "firewall", title: "Open port 1433 to 192.168.10.0/24 only (no rule that opens it to everyone)", lessonSlug: "lesson-2", check: firewallOk },
    { id: "database", title: "Create LedgerDB and give CORP\\LedgerApp-Users a login, a database user and db_datareader plus db_datawriter only", lessonSlug: "lesson-3", check: databaseOk },
    { id: "job", title: "Create a nightly Agent job: full backup of LedgerDB to D:\\SQLBackup (with CHECKSUM) and a step that deletes backups older than 14 days", lessonSlug: "lesson-4", check: backupJobOk },
    { id: "recovery", title: "Choose the recovery model that fits a nightly full backup", lessonSlug: "lesson-4", check: recoveryOk },
    { id: "proof", title: "Run the job, then check the backup with RESTORE VERIFYONLY ... WITH CHECKSUM", lessonSlug: "lesson-4", check: proofOk },
    { id: "retention", title: "Make sure retention worked: trial backups older than 14 days gone, the recent one kept", lessonSlug: "lesson-4", check: retentionOk },
    { id: "restore", title: "Prove the backup restores: restore it as LedgerDB_Test with MOVE into D:\\SQLTest, leaving LedgerDB alone", lessonSlug: "lesson-4", check: restoreTestOk },
    { id: "maintenance", title: "Run DBCC CHECKDB, fix the fragmented indexes and update statistics on LedgerDB (no shrinking)", lessonSlug: "lesson-5", check: maintenanceOk },
    { id: "checkjob", title: "Schedule a weekly DBCC CHECKDB Agent job outside business hours and the backup hour", lessonSlug: "lesson-5", check: checkJobOk },
  ],
};
