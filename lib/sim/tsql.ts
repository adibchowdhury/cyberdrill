import { lookup } from "./fs";
import { findService } from "./services";
import {
  eq,
  ensureDir,
  isRetentionScript,
  removeNode,
  runRetention,
  SESSION_GROUPS,
  SESSION_USER,
  SQL_ROOT,
  AGENT_SERVICE,
  findAccount,
  stripQuotes,
  writeFile,
} from "./sqlcommon";
import type { MachineState, SqlBackupSet, SqlDatabase, SqlDbUser, SqlFile, SqlJob, SqlLogin, SqlRecovery, SqlState, SqlTable } from "./types";

// A small Transact-SQL engine for the SQL Server simulation: the statements Module 47 teaches (databases, logins and
// users, roles, backups and restores, DBCC CHECKDB, index and statistics maintenance, sp_configure, SQL Server Agent
// jobs and a few catalog views). It answers one batch at a time, like sqlcmd. It is not a general T-SQL interpreter:
// there are no tables to query, no variables and no procedures.

export type SqlEvent =
  | { kind: "rows"; columns: string[]; rows: string[][] }
  | { kind: "info"; text: string }
  | { kind: "error"; number: number; level: number; message: string };

export type Ctx = { m: MachineState; db: string; now: string; events: SqlEvent[] };

const SYSTEM_DATABASES = ["master", "tempdb", "model", "msdb"];
const FIXED_DB_ROLES = ["db_owner", "db_securityadmin", "db_accessadmin", "db_backupoperator", "db_ddladmin", "db_datawriter", "db_datareader", "db_denydatawriter", "db_denydatareader"];
const FIXED_SERVER_ROLES = ["sysadmin", "securityadmin", "serveradmin", "setupadmin", "processadmin", "diskadmin", "dbcreator", "bulkadmin"];
const IDENT = String.raw`(?:\[[^\]]+\]|"[^"]+"|[^\s,;()]+)`;

const ident = (text: string) => text.trim().replace(/^\[([\s\S]*)\]$/, "$1").replace(/^"([\s\S]*)"$/, "$1");
const MB = 1024 * 1024;
const AS = new RegExp(`^(.*?)\\s+as\\s+(${IDENT})$`, "i");
const pad2 = (value: number) => String(value).padStart(2, "0");

function stamp(iso: string) {
  const date = new Date(iso);
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())} ${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}:${pad2(date.getUTCSeconds())}.000`;
}

export function sysadminLogins(sql: SqlState) {
  return sql.logins.filter((login) => login.roles.includes("sysadmin"));
}

// Can the person at the keyboard (a member of the SQL admin group) connect, and as what rights?
export function sessionLogin(sql: SqlState): SqlLogin | null {
  const names = [SESSION_USER, ...SESSION_GROUPS];
  const hit = sql.logins.filter((login) => !login.disabled && names.some((name) => eq(name, login.name)));
  return hit.find((login) => login.roles.includes("sysadmin")) ?? hit[0] ?? null;
}
export function sessionIsSysadmin(sql: SqlState) {
  return Boolean(sessionLogin(sql)?.roles.includes("sysadmin"));
}

// ---- helpers ----

function fail(ctx: Ctx, number: number, message: string, level = 16) {
  ctx.events.push({ kind: "error", number, level, message });
  return false;
}
function info(ctx: Ctx, text: string) {
  ctx.events.push({ kind: "info", text });
}
function rows(ctx: Ctx, columns: string[], data: (string | number | null)[][]) {
  ctx.events.push({ kind: "rows", columns, rows: data.map((row) => row.map((cell) => (cell === null ? "NULL" : String(cell)))) });
}

function splitTop(text: string, separator: string) {
  const parts: string[] = [];
  let current = "";
  let quote = false;
  let bracket = false;
  let depth = 0;
  for (const char of text) {
    if (quote) {
      current += char;
      if (char === "'") quote = false;
      continue;
    }
    if (bracket) {
      current += char;
      if (char === "]") bracket = false;
      continue;
    }
    if (char === "'") quote = true;
    else if (char === "[") bracket = true;
    else if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === separator && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

// Split a script into batches (on GO lines), and a batch into statements (on semicolons, and where a line starts a new statement).
export function splitBatches(script: string) {
  return script.split(/^\s*go\s*$/im).map((batch) => batch.trim()).filter(Boolean);
}
const STARTS = /^\s*(use|create|alter|drop|backup|restore|exec|execute|select|dbcc|grant|deny|revoke|reconfigure|print)\b/i;
export function splitStatements(batch: string) {
  const out: string[] = [];
  for (const piece of splitTop(batch.replace(/--.*$/gm, ""), ";")) {
    let current = "";
    let quote = false;
    for (const line of piece.split(/\r?\n/)) {
      if (!quote && STARTS.test(line) && current.trim()) {
        out.push(current.trim());
        current = "";
      }
      current += `${line}\n`;
      for (const char of line) if (char === "'") quote = !quote;
    }
    if (current.trim()) out.push(current.trim());
  }
  return out;
}

const dbOf = (sql: SqlState, name: string) => sql.databases.find((db) => eq(db.name, name));
const isSystem = (name: string) => SYSTEM_DATABASES.some((item) => eq(item, name));
const loginOf = (sql: SqlState, name: string) => sql.logins.find((login) => eq(login.name, name));

function requireSysadmin(ctx: Ctx) {
  if (sessionIsSysadmin(ctx.m.sql!)) return true;
  return fail(ctx, 15247, "User does not have permission to perform this action. (This connection is not in the sysadmin server role.)");
}

function requireDb(ctx: Ctx, name: string, verb: string): SqlDatabase | null {
  const db = dbOf(ctx.m.sql!, name);
  if (!db) {
    fail(ctx, 911, `Database '${name}' does not exist. Make sure that the name is entered correctly.`);
    fail(ctx, 3013, `${verb} is terminating abnormally.`);
    return null;
  }
  return db;
}

const pagesOf = (mb: number) => Math.max(8, Math.round(mb * 128));
function speed(pages: number) {
  const seconds = 0.4 + (pages % 50) / 100;
  return `${seconds.toFixed(3)} seconds (${((pages * 8) / 1024 / seconds).toFixed(3)} MB/sec)`;
}

// ---- databases ----

function dataDir(sql: SqlState) {
  return sql.install?.dataDir ?? `${SQL_ROOT}\\DATA`;
}
function logDir(sql: SqlState) {
  return sql.install?.logDir ?? `${SQL_ROOT}\\DATA`;
}

function addFiles(ctx: Ctx, files: SqlFile[], sizeMb: number) {
  for (const [index, file] of files.entries()) {
    ensureDir(ctx.m, file.physical.slice(0, file.physical.lastIndexOf("\\")));
    writeFile(ctx.m, file.physical, "", ctx.now, index === 0 ? sizeMb * MB : Math.round(sizeMb * MB * 0.25));
  }
}
function removeFiles(ctx: Ctx, files: SqlFile[]) {
  for (const file of files) {
    const node = lookup(ctx.m.fs, file.physical).node;
    if (node) removeNode(ctx.m, node);
  }
}

function newDatabase(name: string, files: SqlFile[], recovery: SqlRecovery, sizeMb: number, tables: SqlTable[], users: SqlDbUser[]): SqlDatabase {
  return { name, recovery, state: "ONLINE", files, sizeMb, users, tables, lastFull: null, checkdb: null, statsUpdated: false, shrunk: false };
}

// The vendor's installer fills LedgerDB with its tables, so the simulation does the same when it is created.
const LEDGER_TABLES: SqlTable[] = [
  { name: "Invoices", pages: 5200, fragmentation: 45 },
  { name: "Payments", pages: 2400, fragmentation: 18 },
  { name: "Customers", pages: 1800, fragmentation: 6 },
  { name: "AuditLog", pages: 120, fragmentation: 70 },
];

function createDatabase(ctx: Ctx, name: string) {
  const sql = ctx.m.sql!;
  if (!requireSysadmin(ctx)) return false;
  if (dbOf(sql, name) || isSystem(name)) return fail(ctx, 1801, `Database '${name}' already exists. Choose a different database name.`);
  const files = [
    { logical: name, physical: `${dataDir(sql)}\\${name}.mdf` },
    { logical: `${name}_log`, physical: `${logDir(sql)}\\${name}_log.ldf` },
  ];
  const ledger = eq(name, "LedgerDB");
  // New databases copy the model database, which is in the Full recovery model.
  const db = newDatabase(name, files, "FULL", ledger ? 512 : 8, ledger ? structuredClone(LEDGER_TABLES) : [], []);
  addFiles(ctx, files, db.sizeMb);
  sql.databases.push(db);
  return true;
}

function dropDatabase(ctx: Ctx, name: string) {
  const sql = ctx.m.sql!;
  if (!requireSysadmin(ctx)) return false;
  const db = dbOf(sql, name);
  if (!db) return fail(ctx, 3701, `Cannot drop the database '${name}', because it does not exist or you do not have permission.`);
  removeFiles(ctx, db.files);
  sql.databases = sql.databases.filter((item) => item !== db);
  if (eq(ctx.db, name)) ctx.db = "master";
  return true;
}

// ---- logins, users and roles ----

function createLogin(ctx: Ctx, name: string, windows: boolean) {
  const sql = ctx.m.sql!;
  if (!requireSysadmin(ctx)) return false;
  if (loginOf(sql, name)) return fail(ctx, 15025, `The server principal '${name}' already exists.`);
  if (windows) {
    const account = findAccount(sql, name);
    if (!account) return fail(ctx, 15401, `Windows NT user or group '${name}' not found. Check the name again.`);
    sql.logins.push({ name: account.name, kind: account.kind === "group" ? "group" : "windows", disabled: false, roles: [] });
  } else {
    sql.logins.push({ name, kind: "sql", disabled: false, roles: [] });
  }
  return true;
}

function userOf(db: SqlDatabase, name: string) {
  return db.users.find((user) => eq(user.name, name));
}

function currentDb(ctx: Ctx): SqlDatabase | null {
  return dbOf(ctx.m.sql!, ctx.db) ?? null;
}

function addToRole(ctx: Ctx, role: string, member: string, add: boolean) {
  const db = currentDb(ctx);
  if (!db) return fail(ctx, 15151, `Cannot alter the role '${role}', because it does not exist or you do not have permission.`);
  const fixed = FIXED_DB_ROLES.find((item) => eq(item, role));
  if (!fixed) return fail(ctx, 15151, `Cannot alter the role '${role}', because it does not exist or you do not have permission.`);
  const user = userOf(db, member);
  if (!user) return fail(ctx, 15410, `User or role '${member}' does not exist in this database.`);
  if (add) {
    if (!user.roles.includes(fixed)) user.roles.push(fixed);
  } else {
    user.roles = user.roles.filter((item) => item !== fixed);
  }
  return true;
}

function serverRole(ctx: Ctx, role: string, member: string, add: boolean) {
  const sql = ctx.m.sql!;
  if (!requireSysadmin(ctx)) return false;
  const fixed = FIXED_SERVER_ROLES.find((item) => eq(item, role));
  if (!fixed) return fail(ctx, 15151, `Cannot alter the server role '${role}', because it does not exist or you do not have permission.`);
  const login = loginOf(sql, member);
  if (!login) return fail(ctx, 15151, `Cannot add the principal '${member}', because it does not exist or you do not have permission.`);
  if (add) {
    if (!login.roles.includes(fixed)) login.roles.push(fixed);
  } else {
    login.roles = login.roles.filter((item) => item !== fixed);
  }
  return true;
}

// ---- backup and restore ----

type BackupFile = { sets: SqlBackupSet[] };

function readBackup(ctx: Ctx, path: string, verb: string): BackupFile | null {
  const node = lookup(ctx.m.fs, path).node;
  if (!node || node.type !== "file") {
    fail(ctx, 3201, `Cannot open backup device '${path}'. Operating system error 2(The system cannot find the file specified.).`);
    fail(ctx, 3013, `${verb} is terminating abnormally.`);
    return null;
  }
  try {
    const parsed = JSON.parse(node.content ?? "") as { hl?: string; sets?: SqlBackupSet[] };
    if (parsed.hl === "sqlbackup" && Array.isArray(parsed.sets) && parsed.sets.length > 0) return { sets: parsed.sets };
  } catch {
    // fall through to the media family error
  }
  fail(ctx, 3241, `The media family on device '${path}' is incorrectly formed. SQL Server cannot process this media family.`);
  fail(ctx, 3013, `${verb} is terminating abnormally.`);
  return null;
}

const flags = (text: string | undefined) => new Set(splitTop(text ?? "", ",").map((item) => item.toUpperCase().replace(/\s+/g, " ")));

function backupDatabase(ctx: Ctx, kind: "DATABASE" | "LOG", name: string, path: string, withText: string | undefined) {
  const verb = `BACKUP ${kind}`;
  if (!requireSysadmin(ctx)) return false;
  const db = requireDb(ctx, name, verb);
  if (!db) return false;
  if (db.state !== "ONLINE") return fail(ctx, 927, `Database '${name}' cannot be opened. It is in the middle of a restore.`);
  if (kind === "LOG") {
    if (db.recovery === "SIMPLE") {
      fail(ctx, 4208, "The statement BACKUP LOG is not allowed while the recovery model is SIMPLE. Use BACKUP DATABASE or change the recovery model using ALTER DATABASE.");
      return fail(ctx, 3013, "BACKUP LOG is terminating abnormally.");
    }
    if (!db.lastFull) {
      fail(ctx, 4214, "BACKUP LOG cannot be performed because there is no current database backup.");
      return fail(ctx, 3013, "BACKUP LOG is terminating abnormally.");
    }
  }
  const options = flags(withText);
  const slash = path.lastIndexOf("\\");
  const folder = slash <= 2 ? path.slice(0, 3) : path.slice(0, slash);
  const folderNode = /^[a-z]:\\/i.test(path) ? lookup(ctx.m.fs, folder).node : null;
  if (!folderNode || folderNode.type === "file") {
    fail(ctx, 3201, `Cannot open backup device '${path}'. Operating system error 3(The system cannot find the path specified.).`);
    return fail(ctx, 3013, `${verb} is terminating abnormally.`);
  }
  const set: SqlBackupSet = {
    database: db.name,
    type: kind === "LOG" ? "LOG" : "FULL",
    time: ctx.now,
    checksum: options.has("CHECKSUM"),
    compressed: options.has("COMPRESSION"),
    recovery: db.recovery,
    files: structuredClone(db.files),
    sizeMb: kind === "LOG" ? 4 : db.sizeMb,
    users: structuredClone(db.users),
    tables: structuredClone(db.tables),
  };
  const existing = lookup(ctx.m.fs, path).node;
  let previous: BackupFile | null = null;
  if (existing && !options.has("INIT") && !options.has("FORMAT")) {
    try {
      const parsed = JSON.parse(existing.content ?? "") as { hl?: string; sets?: SqlBackupSet[] };
      if (parsed.hl === "sqlbackup" && parsed.sets) previous = { sets: parsed.sets };
    } catch {
      previous = null;
    }
  }
  const sets = [...(previous?.sets ?? []), set];
  const bytes = sets.reduce((total, item) => total + Math.round(item.sizeMb * MB * (item.compressed ? 0.3 : 1)), 0);
  writeFile(ctx.m, path, JSON.stringify({ hl: "sqlbackup", sets }), ctx.now, bytes);
  if (kind === "DATABASE") db.lastFull = ctx.now;
  const pages = pagesOf(set.sizeMb);
  const fileNo = sets.length;
  const [dataFile, logFile] = db.files;
  if (kind === "DATABASE") info(ctx, `Processed ${pages} pages for database '${db.name}', file '${dataFile.logical}' on file ${fileNo}.`);
  info(ctx, `Processed 2 pages for database '${db.name}', file '${logFile?.logical ?? `${db.name}_log`}' on file ${fileNo}.`);
  info(ctx, `${verb} successfully processed ${pages + (kind === "DATABASE" ? 2 : 0)} pages in ${speed(pages)}.`);
  return true;
}

function restoreStatement(ctx: Ctx, stmt: string) {
  const sql = ctx.m.sql!;
  const text = stmt.replace(/\s+/g, " ").trim();
  const only = /^restore\s+(verifyonly|headeronly|filelistonly)\s+from\s+disk\s*=\s*(N?'[^']*')(?:\s+with\s+(.*))?$/i.exec(text);
  if (only) {
    const mode = only[1].toUpperCase();
    const path = stripQuotes(only[2]);
    const verb = mode === "VERIFYONLY" ? "VERIFY DATABASE" : `RESTORE ${mode}`;
    if (!requireSysadmin(ctx)) return false;
    const file = readBackup(ctx, path, verb);
    if (!file) return false;
    if (mode === "VERIFYONLY") {
      const wantsChecksum = flags(only[3]).has("CHECKSUM");
      if (wantsChecksum && !file.sets[0].checksum) {
        fail(ctx, 3187, "RESTORE WITH CHECKSUM cannot be specified because the backup set does not contain checksum information.");
        return fail(ctx, 3013, "VERIFY DATABASE is terminating abnormally.");
      }
      sql.verified = sql.verified.filter((item) => !eq(item.path, path));
      sql.verified.push({ path, checksum: wantsChecksum && file.sets[0].checksum });
      info(ctx, "The backup set on file 1 is valid.");
      return true;
    }
    if (mode === "HEADERONLY") {
      rows(
        ctx,
        ["Position", "BackupType", "DatabaseName", "ServerName", "BackupFinishDate", "Compressed", "HasBackupChecksums", "RecoveryModel"],
        file.sets.map((set, index) => [index + 1, set.type === "FULL" ? 1 : 2, set.database, ctx.m.hostname, stamp(set.time), set.compressed ? 1 : 0, set.checksum ? 1 : 0, set.recovery]),
      );
      return true;
    }
    rows(
      ctx,
      ["LogicalName", "PhysicalName", "Type"],
      file.sets[0].files.map((item, index) => [item.logical, item.physical, index === 0 ? "D" : "L"]),
    );
    return true;
  }

  const full = new RegExp(`^restore\\s+database\\s+(${IDENT})\\s+from\\s+disk\\s*=\\s*(N?'[^']*')(?:\\s+with\\s+(.*))?$`, "i").exec(text);
  if (!full) return fail(ctx, 102, "Incorrect syntax near 'RESTORE'. This simulation reads RESTORE VERIFYONLY, HEADERONLY, FILELISTONLY and RESTORE DATABASE <name> FROM DISK = '<file>' [WITH MOVE ..., RECOVERY | NORECOVERY, REPLACE, FILE = n].");
  if (!requireSysadmin(ctx)) return false;
  const target = ident(full[1]);
  const path = stripQuotes(full[2]);
  const file = readBackup(ctx, path, "RESTORE DATABASE");
  if (!file) return false;
  const options = splitTop(full[3] ?? "", ",");
  const upper = new Set(options.map((item) => item.toUpperCase().replace(/\s+/g, " ")));
  const position = Number(/\bfile\s*=\s*(\d+)/i.exec(full[3] ?? "")?.[1] ?? 1);
  const set = file.sets[position - 1];
  if (!set) {
    fail(ctx, 3013, "RESTORE DATABASE is terminating abnormally.");
    return fail(ctx, 3111, `Backup set ${position} does not exist in this backup file.`);
  }
  if (set.type !== "FULL") {
    fail(ctx, 3117, "The log or differential backup cannot be restored because no files are ready to rollforward.");
    return fail(ctx, 3013, "RESTORE DATABASE is terminating abnormally.");
  }
  const moves = new Map<string, string>();
  for (const option of options) {
    const move = /^move\s+(N?'[^']*')\s+to\s+(N?'[^']*')$/i.exec(option.trim());
    if (move) moves.set(stripQuotes(move[1]).toLowerCase(), stripQuotes(move[2]));
  }
  for (const logical of moves.keys()) {
    if (!set.files.some((item) => eq(item.logical, logical))) {
      fail(ctx, 3234, `Logical file '${logical}' is not part of database '${target}'. Use RESTORE FILELISTONLY to list the logical file names.`);
      return fail(ctx, 3013, "RESTORE DATABASE is terminating abnormally.");
    }
  }
  const existing = dbOf(sql, target);
  if (existing && !eq(existing.name, set.database) && !upper.has("REPLACE")) {
    fail(ctx, 3154, `The backup set holds a backup of a database other than the existing '${existing.name}' database.`);
    return fail(ctx, 3013, "RESTORE DATABASE is terminating abnormally.");
  }
  const files: SqlFile[] = set.files.map((item) => ({ logical: item.logical, physical: moves.get(item.logical.toLowerCase()) ?? item.physical }));
  for (const item of files) {
    const owner = sql.databases.find((db) => !eq(db.name, target) && db.files.some((other) => eq(other.physical, item.physical)));
    if (owner) {
      fail(ctx, 1834, `The file '${item.physical}' cannot be overwritten.  It is being used by database '${owner.name}'.`);
      fail(ctx, 3156, `File '${item.logical}' cannot be restored to '${item.physical}'. Use WITH MOVE to identify a valid location for the file.`);
      fail(ctx, 3119, "Problems were identified while planning for the RESTORE statement. Previous messages provide details.");
      return fail(ctx, 3013, "RESTORE DATABASE is terminating abnormally.");
    }
    const folder = item.physical.slice(0, item.physical.lastIndexOf("\\"));
    const folderNode = lookup(ctx.m.fs, folder.length === 2 ? `${folder}\\` : folder).node;
    if (!folderNode || folderNode.type === "file") {
      fail(ctx, 5133, `Directory lookup for the file "${item.physical}" failed with the operating system error 3(The system cannot find the path specified.).`);
      fail(ctx, 3156, `File '${item.logical}' cannot be restored to '${item.physical}'. Use WITH MOVE to identify a valid location for the file.`);
      fail(ctx, 3119, "Problems were identified while planning for the RESTORE statement. Previous messages provide details.");
      return fail(ctx, 3013, "RESTORE DATABASE is terminating abnormally.");
    }
  }
  const overLive = Boolean(existing && eq(existing.name, set.database));
  if (existing) {
    removeFiles(ctx, existing.files);
    sql.databases = sql.databases.filter((db) => db !== existing);
  }
  const restored = newDatabase(target, files, set.recovery, set.sizeMb, structuredClone(set.tables), structuredClone(set.users));
  restored.lastFull = set.time;
  if (upper.has("NORECOVERY")) restored.state = "RESTORING";
  addFiles(ctx, files, set.sizeMb);
  sql.databases.push(restored);
  sql.restores.push({ target, source: path, moved: moves.size > 0, overLive, time: ctx.now });
  const stats = [...upper].find((item) => item.startsWith("STATS"));
  if (stats) {
    const step = Number(/=\s*(\d+)/.exec(stats)?.[1] ?? 10);
    for (let percent = step; percent <= 100; percent += step) info(ctx, `${percent} percent processed.`);
  }
  const pages = pagesOf(set.sizeMb);
  info(ctx, `Processed ${pages} pages for database '${target}', file '${files[0].logical}' on file ${position}.`);
  info(ctx, `Processed 2 pages for database '${target}', file '${files[1]?.logical ?? `${target}_log`}' on file ${position}.`);
  info(ctx, `RESTORE DATABASE successfully processed ${pages + 2} pages in ${speed(pages)}.`);
  return true;
}

// ---- maintenance ----

function checkDb(ctx: Ctx, name: string, quiet: boolean) {
  if (!requireSysadmin(ctx)) return false;
  const db = requireDb(ctx, name, "DBCC CHECKDB");
  if (!db) return false;
  if (db.state !== "ONLINE") return fail(ctx, 927, `Database '${db.name}' cannot be opened. It is in the middle of a restore.`);
  db.checkdb = { time: ctx.now, errors: 0 };
  if (!quiet) {
    info(ctx, `DBCC results for '${db.name}'.`);
    for (const table of db.tables) info(ctx, `There are ${table.pages * 40} rows in ${table.pages} pages for object "${table.name}".`);
    info(ctx, `CHECKDB found 0 allocation errors and 0 consistency errors in database '${db.name}'.`);
    info(ctx, "DBCC execution completed. If DBCC printed error messages, contact your system administrator.");
  }
  return true;
}

function alterIndex(ctx: Ctx, tableName: string, mode: "REORGANIZE" | "REBUILD") {
  if (!requireSysadmin(ctx)) return false;
  const db = currentDb(ctx);
  const bare = ident(tableName.split(".").pop() ?? tableName);
  const table = db?.tables.find((item) => eq(item.name, bare));
  if (!db || !table) return fail(ctx, 1088, `Cannot find the object "${bare}" because it does not exist or you do not have permissions.`);
  table.fragmentation = mode === "REBUILD" ? 0 : 3;
  return true;
}

// ---- configuration ----

function spConfigure(ctx: Ctx, args: string[]) {
  const sql = ctx.m.sql!;
  if (!requireSysadmin(ctx)) return false;
  const option = stripQuotes(args[0] ?? "").toLowerCase();
  const value = args[1] === undefined ? null : Number(args[1]);
  const memory = "max server memory (mb)";
  if (!option) {
    rows(ctx, ["name", "minimum", "maximum", "config_value", "run_value"], [
      ["max server memory (MB)", 128, 2147483647, sql.config.maxMemoryMb, sql.config.maxMemoryMb],
      ["show advanced options", 0, 1, sql.config.showAdvanced ? 1 : 0, sql.config.showAdvanced ? 1 : 0],
    ]);
    return true;
  }
  if (option === "show advanced options") {
    if (value === null) return true;
    info(ctx, `Configuration option 'show advanced options' changed from ${sql.config.showAdvanced ? 1 : 0} to ${value ? 1 : 0}. Run the RECONFIGURE statement to install.`);
    sql.config.showAdvanced = Boolean(value);
    return true;
  }
  if (option === memory) {
    if (!sql.config.showAdvanced) return fail(ctx, 15123, "The configuration option 'max server memory (MB)' does not exist, or it may be an advanced option.");
    if (value === null || !Number.isFinite(value)) return true;
    if (value < 128) return fail(ctx, 15129, `'${value}' is not a valid value for configuration option 'max server memory (MB)'.`);
    info(ctx, `Configuration option 'max server memory (MB)' changed from ${sql.config.maxMemoryMb} to ${value}. Run the RECONFIGURE statement to install.`);
    sql.config.maxMemoryMb = value;
    return true;
  }
  return fail(ctx, 15123, `The configuration option '${stripQuotes(args[0] ?? "")}' does not exist, or it may be an advanced option.`);
}

// ---- SQL Server Agent jobs ----

function procArgs(text: string) {
  const named: Record<string, string> = {};
  const positional: string[] = [];
  for (const part of splitTop(text, ",")) {
    const match = /^@(\w+)\s*=\s*([\s\S]*)$/.exec(part);
    if (match) named[match[1].toLowerCase()] = stripQuotes(match[2]);
    else positional.push(stripQuotes(part));
  }
  return { named, positional };
}

function findJob(sql: SqlState, name: string | undefined) {
  return sql.jobs.find((job) => eq(job.name, name ?? ""));
}

function runJob(ctx: Ctx, job: SqlJob) {
  const messages: string[] = [];
  let ok = true;
  for (const step of job.steps) {
    if (!ok) break;
    if (step.subsystem === "TSQL") {
      const inner: Ctx = { m: ctx.m, db: step.database || "master", now: ctx.now, events: [] };
      for (const batch of splitBatches(step.command)) {
        for (const stmt of splitStatements(batch)) {
          if (!ok) break;
          ok = runStatement(inner, stmt);
        }
      }
      const error = inner.events.find((event) => event.kind === "error");
      if (error && error.kind === "error") messages.push(`Step '${step.name}' failed: ${error.message}`);
      else messages.push(`Step '${step.name}' succeeded.`);
    } else if (step.subsystem === "PowerShell") {
      if (!isRetentionScript(step.command)) {
        ok = false;
        messages.push(`Step '${step.name}' failed: the simulation runs PowerShell job steps of the form Get-ChildItem <folder> -Filter *.bak | Where-Object LastWriteTime -lt (Get-Date).AddDays(-<n>) | Remove-Item.`);
      } else {
        const result = runRetention(ctx.m, step.command, ctx.now);
        if (result?.lines.some((line) => /^Get-ChildItem :/.test(line))) {
          ok = false;
          messages.push(`Step '${step.name}' failed: ${result.lines[0]}`);
        } else {
          if (result) {
            ctx.m.sql = result.state.sql;
            ctx.m.fs = result.state.fs;
          }
          messages.push(`Step '${step.name}' succeeded.`);
        }
      }
    } else {
      ok = false;
      messages.push(`Step '${step.name}' failed: CmdExec steps are not part of this simulation.`);
    }
  }
  const sql = ctx.m.sql!;
  const target = findJob(sql, job.name)!;
  target.history.push({ time: ctx.now, outcome: ok ? "Succeeded" : "Failed", message: messages.join(" ") });
  target.history = target.history.slice(-10);
}

function agentProcedure(ctx: Ctx, name: string, rest: string) {
  const sql = ctx.m.sql!;
  const { named, positional } = procArgs(rest);
  const jobName = named.job_name ?? positional[0];
  const unknown = () => fail(ctx, 14262, `The specified @job_name ('${jobName ?? ""}') does not exist.`);
  if (!requireSysadmin(ctx)) return false;
  switch (name) {
    case "sp_add_job": {
      if (!jobName) return fail(ctx, 201, "Procedure or function 'sp_add_job' expects parameter '@job_name', which was not supplied.");
      if (findJob(sql, jobName)) return fail(ctx, 14261, `The specified @job_name ('${jobName}') already exists.`);
      sql.jobs.push({ name: jobName, enabled: (named.enabled ?? "1") !== "0", steps: [], schedules: [], onServer: false, history: [] });
      return true;
    }
    case "sp_add_jobstep": {
      const job = findJob(sql, jobName);
      if (!job) return unknown();
      const command = named.command;
      if (!command) return fail(ctx, 14272, "The specified @command is missing: give the step a command.");
      const subsystem = /^powershell$/i.test(named.subsystem ?? "") ? "PowerShell" : /^cmdexec$/i.test(named.subsystem ?? "") ? "CmdExec" : "TSQL";
      job.steps.push({ name: named.step_name ?? `Step ${job.steps.length + 1}`, subsystem, command, database: named.database_name ?? "master" });
      return true;
    }
    case "sp_add_jobschedule": {
      const job = findJob(sql, jobName);
      if (!job) return unknown();
      job.schedules.push({ name: named.name ?? `Schedule ${job.schedules.length + 1}`, freqType: Number(named.freq_type ?? 4), freqInterval: Number(named.freq_interval ?? 1), startTime: Number(named.active_start_time ?? 0) });
      return true;
    }
    case "sp_add_jobserver": {
      const job = findJob(sql, jobName);
      if (!job) return unknown();
      job.onServer = true;
      return true;
    }
    case "sp_update_job": {
      const job = findJob(sql, jobName);
      if (!job) return unknown();
      if (named.enabled !== undefined) job.enabled = named.enabled !== "0";
      return true;
    }
    case "sp_delete_job": {
      const job = findJob(sql, jobName);
      if (!job) return unknown();
      sql.jobs = sql.jobs.filter((item) => item !== job);
      return true;
    }
    case "sp_start_job": {
      const job = findJob(sql, jobName);
      if (!job) return unknown();
      if (findService(ctx.m, AGENT_SERVICE)?.status !== "Running") return fail(ctx, 22022, "SQLServerAgent is not currently running so it cannot be notified of this action.");
      if (!job.onServer) return fail(ctx, 14258, "Cannot perform this operation while SQLServerAgent is starting or the job has no target server. Run sp_add_jobserver first.");
      if (!job.enabled) return fail(ctx, 22022, `The job '${job.name}' is disabled and cannot be started.`);
      runJob(ctx, job);
      info(ctx, `Job '${job.name}' started successfully.`);
      return true;
    }
    case "sp_help_job": {
      const list = jobName ? [findJob(sql, jobName)].filter(Boolean) as SqlJob[] : sql.jobs;
      if (jobName && list.length === 0) return unknown();
      rows(ctx, ["name", "enabled", "last_run_outcome", "last_outcome_message"], list.map((job) => {
        const last = job.history.at(-1);
        return [job.name, job.enabled ? 1 : 0, last ? (last.outcome === "Succeeded" ? 1 : 0) : 5, last?.message ?? "The job has not run yet."];
      }));
      return true;
    }
    case "sp_help_jobhistory": {
      const job = findJob(sql, jobName);
      if (!job) return unknown();
      rows(ctx, ["job_name", "run_date", "run_status", "message"], job.history.map((entry) => [job.name, stamp(entry.time), entry.outcome === "Succeeded" ? 1 : 0, entry.message]));
      return true;
    }
    default:
      return fail(ctx, 2812, `Could not find stored procedure '${name}'.`);
  }
}

// ---- queries ----

const VIEW_ROWS = (ctx: Ctx, source: string): { columns: string[]; data: Record<string, string | number>[] } | null => {
  const sql = ctx.m.sql!;
  switch (source) {
    case "sys.databases": {
      const built = [
        { name: "master", recovery_model_desc: "SIMPLE" },
        { name: "tempdb", recovery_model_desc: "SIMPLE" },
        { name: "model", recovery_model_desc: "FULL" },
        { name: "msdb", recovery_model_desc: "SIMPLE" },
      ].map((db, index) => ({ name: db.name, database_id: index + 1, state_desc: "ONLINE", recovery_model_desc: db.recovery_model_desc, compatibility_level: 160 }));
      const user = sql.databases.map((db, index) => ({ name: db.name, database_id: 5 + index, state_desc: db.state, recovery_model_desc: db.recovery, compatibility_level: 160 }));
      return { columns: ["name", "database_id", "state_desc", "recovery_model_desc", "compatibility_level"], data: [...built, ...user] };
    }
    case "sys.server_principals":
      return {
        columns: ["name", "type_desc", "is_disabled"],
        data: sql.logins.map((login) => ({ name: login.name, type_desc: login.kind === "group" ? "WINDOWS_GROUP" : login.kind === "sql" ? "SQL_LOGIN" : "WINDOWS_LOGIN", is_disabled: login.disabled ? 1 : 0 })),
      };
    case "sys.database_principals": {
      const db = currentDb(ctx);
      return {
        columns: ["name", "type_desc"],
        data: [...(db?.users ?? []).map((user) => ({ name: user.name, type_desc: loginOf(sql, user.login)?.kind === "group" ? "WINDOWS_GROUP" : "WINDOWS_USER" })), ...FIXED_DB_ROLES.map((name) => ({ name, type_desc: "DATABASE_ROLE" }))],
      };
    }
    case "sys.configurations":
      return {
        columns: ["name", "value", "value_in_use"],
        data: [
          { name: "max server memory (MB)", value: sql.config.maxMemoryMb, value_in_use: sql.config.maxMemoryMb },
          { name: "show advanced options", value: sql.config.showAdvanced ? 1 : 0, value_in_use: sql.config.showAdvanced ? 1 : 0 },
        ],
      };
    case "msdb.dbo.sysjobs":
      return { columns: ["name", "enabled"], data: sql.jobs.map((job) => ({ name: job.name, enabled: job.enabled ? 1 : 0 })) };
    default:
      return null;
  }
};

function expression(ctx: Ctx, expr: string): string | number | null | undefined {
  const sql = ctx.m.sql!;
  const text = expr.trim();
  const lower = text.toLowerCase();
  if (/^-?\d+$/.test(text)) return Number(text);
  if (/^N?'[\s\S]*'$/.test(text)) return stripQuotes(text);
  if (lower === "@@servername") return ctx.m.hostname;
  if (lower === "@@servicename") return "MSSQLSERVER";
  if (lower === "@@version")
    return "Microsoft SQL Server 2022 (RTM-CU12) (KB5033663) - 16.0.4105.2 (X64)\n\tMar 22 2024 11:46:14\n\tCopyright (C) 2022 Microsoft Corporation\n\tStandard Edition (64-bit) on Windows Server 2025 Standard 10.0 <X64> (Build 26100: ) (Hypervisor)\n";
  if (/^suser_sname\(\)$/i.test(text)) return sessionLogin(sql)?.name ?? SESSION_USER;
  if (/^db_name\(\)$/i.test(text)) return ctx.db;
  const property = /^serverproperty\(\s*'(\w+)'\s*\)$/i.exec(text);
  if (property) {
    switch (property[1].toLowerCase()) {
      case "isintegratedsecurityonly":
        return sql.install?.mixedMode ? 0 : 1;
      case "productversion":
        return "16.0.4105.2";
      case "edition":
        return "Standard Edition (64-bit)";
      case "servername":
        return ctx.m.hostname;
      case "isclustered":
        return 0;
      default:
        return null;
    }
  }
  const member = /^is_srvrolemember\(\s*'(\w+)'\s*\)$/i.exec(text);
  if (member) return sessionLogin(sql)?.roles.some((role) => eq(role, member[1])) ? 1 : 0;
  return undefined;
}

function compare(value: string | number, op: string, wanted: string | number) {
  const order = typeof value === "number" && typeof wanted === "number" ? value - wanted : String(value).toLowerCase().localeCompare(String(wanted).toLowerCase());
  switch (op) {
    case "=":
      return order === 0;
    case "<>":
    case "!=":
      return order !== 0;
    case ">":
      return order > 0;
    case "<":
      return order < 0;
    default:
      return true;
  }
}

function select(ctx: Ctx, stmt: string) {
  const sql = ctx.m.sql!;
  const text = stmt.replace(/\s+/g, " ").trim();

  if (/sys\.server_role_members/i.test(text) && /'sysadmin'/i.test(text)) {
    if (!requireSysadmin(ctx)) return false;
    rows(ctx, ["name"], sysadminLogins(sql).map((login) => [login.name]));
    return true;
  }
  if (/sys\.dm_db_index_physical_stats/i.test(text)) {
    if (!requireSysadmin(ctx)) return false;
    const name = /db_id\(\s*'([^']+)'\s*\)/i.exec(text)?.[1] ?? ctx.db;
    const db = dbOf(sql, name);
    if (!db) return fail(ctx, 2520, `Invalid DB ID: '${name}'.`);
    const minimum = Number(/page_count\s*>\s*(\d+)/i.exec(text)?.[1] ?? 0);
    const found = db.tables.filter((table) => table.pages > minimum).sort((a, b) => b.fragmentation - a.fragmentation);
    rows(ctx, ["table_name", "index_name", "avg_fragmentation_in_percent", "page_count"], found.map((table) => [table.name, `PK_${table.name}`, table.fragmentation.toFixed(1), table.pages]));
    return true;
  }

  const match = /^select\s+(?:top\s+\d+\s+)?(.+?)(?:\s+from\s+(.+))?$/i.exec(text);
  if (!match) return fail(ctx, 102, "Incorrect syntax near 'select'.");
  const columns = splitTop(match[1], ",");
  const fromText = match[2];
  if (!fromText) {
    const values: (string | number | null)[] = [];
    const names: string[] = [];
    for (const column of columns) {
      const withAlias = AS.exec(column);
      const expr = withAlias ? withAlias[1] : column;
      const value = expression(ctx, expr);
      if (value === undefined) return fail(ctx, 207, `Invalid column name '${expr.trim()}'.`);
      names.push(withAlias ? ident(withAlias[2]) : "");
      values.push(value);
    }
    rows(ctx, names, [values]);
    return true;
  }
  const sourceMatch = /^(\[?[\w.]+\]?(?:\.\[?[\w]+\]?)*)\s*(?:as\s+\w+\s+|\w+\s+)?(?:where\s+(.*?))?(?:\s+order\s+by\s+.*)?$/i.exec(fromText.trim());
  const source = (sourceMatch?.[1] ?? "").replace(/[[\]]/g, "").toLowerCase();
  const view = VIEW_ROWS(ctx, source);
  if (!view) return fail(ctx, 208, `Invalid object name '${(sourceMatch?.[1] ?? fromText).replace(/[[\]]/g, "")}'.`);
  if (!requireSysadmin(ctx)) return false;
  let data = view.data;
  for (const condition of splitAnd(sourceMatch?.[2])) {
    const part = /^(?:\w+\.)?(\w+)\s*(=|<>|!=|>|<)\s*(N?'[^']*'|-?\d+)$/.exec(condition.trim());
    if (!part) continue;
    const wanted = /^N?'/.test(part[3]) ? stripQuotes(part[3]) : Number(part[3]);
    data = data.filter((row) => {
      const key = Object.keys(row).find((item) => eq(item, part[1]));
      return key ? compare(row[key], part[2], wanted) : true;
    });
  }
  let names: string[];
  let picks: string[];
  if (columns.length === 1 && columns[0].trim() === "*") {
    names = picks = view.columns;
  } else {
    names = [];
    picks = [];
    for (const column of columns) {
      const withAlias = AS.exec(column);
      const bare = (withAlias ? withAlias[1] : column).trim().replace(/^\w+\./, "");
      const key = view.columns.find((item) => eq(item, bare.replace(/[[\]]/g, "")));
      if (!key) return fail(ctx, 207, `Invalid column name '${bare}'.`);
      picks.push(key);
      names.push(withAlias ? ident(withAlias[2]) : key);
    }
  }
  rows(ctx, names, data.map((row) => picks.map((key) => row[key])));
  return true;
}

function splitAnd(text: string | undefined) {
  return text ? text.split(/\s+and\s+/i) : [];
}

// ---- one statement ----

export function runStatement(ctx: Ctx, raw: string): boolean {
  const sql = ctx.m.sql!;
  const stmt = raw.trim().replace(/;+$/, "").trim();
  const text = stmt.replace(/\s+/g, " ");
  let m: RegExpExecArray | null;
  const re = (pattern: string) => new RegExp(pattern.replace(/IDENT/g, IDENT), "i");

  if ((m = re("^use (IDENT)$").exec(text))) {
    const name = ident(m[1]);
    const known = SYSTEM_DATABASES.some((item) => eq(item, name)) ? name.toLowerCase() : dbOf(sql, name)?.name;
    if (!known) return fail(ctx, 911, `Database '${name}' does not exist. Make sure that the name is entered correctly.`);
    const db = dbOf(sql, name);
    if (db && db.state !== "ONLINE") return fail(ctx, 927, `Database '${db.name}' cannot be opened. It is in the middle of a restore.`);
    ctx.db = known;
    info(ctx, `Changed database context to '${known}'.`);
    return true;
  }
  if ((m = re("^create database (IDENT)(?: .*)?$").exec(text))) return createDatabase(ctx, ident(m[1]));
  if ((m = re("^drop database (?:if exists )?(IDENT)$").exec(text))) return dropDatabase(ctx, ident(m[1]));
  if ((m = re("^alter database (IDENT) set recovery (simple|full|bulk_logged)$").exec(text))) {
    if (!requireSysadmin(ctx)) return false;
    const db = dbOf(sql, ident(m[1]));
    if (!db) return fail(ctx, 5011, `User does not have permission to alter database '${ident(m[1])}', the database does not exist, or the database is not in a state that allows access checks.`);
    db.recovery = m[2].toUpperCase() as SqlRecovery;
    return true;
  }
  if ((m = re("^create login (IDENT) from windows(?: with .*)?$").exec(text))) return createLogin(ctx, ident(m[1]), true);
  if ((m = re("^create login (IDENT) with password\\s*=.*$").exec(text))) return createLogin(ctx, ident(m[1]), false);
  if ((m = re("^alter login (IDENT) (disable|enable)$").exec(text))) {
    if (!requireSysadmin(ctx)) return false;
    const login = loginOf(sql, ident(m[1]));
    if (!login) return fail(ctx, 15151, `Cannot alter the login '${ident(m[1])}', because it does not exist or you do not have permission.`);
    login.disabled = m[2].toLowerCase() === "disable";
    return true;
  }
  if ((m = re("^drop login (IDENT)$").exec(text))) {
    if (!requireSysadmin(ctx)) return false;
    const login = loginOf(sql, ident(m[1]));
    if (!login) return fail(ctx, 15151, `Cannot drop the login '${ident(m[1])}', because it does not exist or you do not have permission.`);
    sql.logins = sql.logins.filter((item) => item !== login);
    return true;
  }
  if ((m = re("^create user (IDENT)(?: (?:for|from) login (IDENT))?(?: with .*)?$").exec(text))) {
    if (!requireSysadmin(ctx)) return false;
    const db = currentDb(ctx);
    if (!db) return fail(ctx, 15150, `Cannot create a user in the '${ctx.db}' database: the simulation keeps users in the databases you created.`);
    const name = ident(m[1]);
    const loginName = m[2] ? ident(m[2]) : name;
    const login = loginOf(sql, loginName);
    if (!login) return fail(ctx, 15007, `'${loginName}' is not a valid login or you do not have permission.`);
    if (userOf(db, name)) return fail(ctx, 15023, `User, group, or role '${name}' already exists in the current database.`);
    db.users.push({ name, login: login.name, roles: [], grants: [] });
    return true;
  }
  if ((m = re("^drop user (IDENT)$").exec(text))) {
    const db = currentDb(ctx);
    const user = db ? userOf(db, ident(m[1])) : undefined;
    if (!db || !user) return fail(ctx, 15008, `Cannot drop the user '${ident(m[1])}', because it does not exist or you do not have permission.`);
    db.users = db.users.filter((item) => item !== user);
    return true;
  }
  if ((m = re("^alter role (IDENT) (add|drop) member (IDENT)$").exec(text))) return addToRole(ctx, ident(m[1]), ident(m[3]), m[2].toLowerCase() === "add");
  if ((m = re("^alter server role (IDENT) (add|drop) member (IDENT)$").exec(text))) return serverRole(ctx, ident(m[1]), ident(m[3]), m[2].toLowerCase() === "add");
  if ((m = /^exec(?:ute)?\s+(?:(?:master|sys)\.dbo\.|dbo\.)?sp_addrolemember\s+(.*)$/i.exec(text))) {
    const args = procArgs(m[1]);
    return addToRole(ctx, args.named.rolename ?? args.positional[0] ?? "", args.named.membername ?? args.positional[1] ?? "", true);
  }
  if ((m = /^exec(?:ute)?\s+(?:(?:master|sys)\.dbo\.|dbo\.)?sp_addsrvrolemember\s+(.*)$/i.exec(text))) {
    const args = procArgs(m[1]);
    return serverRole(ctx, args.named.rolename ?? args.positional[1] ?? "", args.named.loginame ?? args.positional[0] ?? "", true);
  }
  if ((m = re("^(grant|deny|revoke) (.+?)(?: on (.+?))? (to|from) (IDENT)$").exec(text))) {
    const db = currentDb(ctx);
    const user = db ? userOf(db, ident(m[5])) : undefined;
    if (!db || !user) return fail(ctx, 15151, `Cannot find the user '${ident(m[5])}', because it does not exist or you do not have permission.`);
    user.grants.push(`${m[1].toUpperCase()} ${m[2].toUpperCase()}${m[3] ? ` ON ${m[3]}` : ""}`);
    return true;
  }
  if ((m = re("^backup (database|log) (IDENT) to disk\\s*=\\s*(N?'[^']*')(?: with (.*))?$").exec(text))) return backupDatabase(ctx, m[1].toUpperCase() as "DATABASE" | "LOG", ident(m[2]), stripQuotes(m[3]), m[4]);
  if (/^restore\b/i.test(text)) return restoreStatement(ctx, stmt);
  if ((m = re("^dbcc checkdb\\s*(?:\\(\\s*(?:(IDENT)\\s*)?(?:,[^)]*)?\\))?(?: with (.*))?$").exec(text))) {
    const name = m[1] ? stripQuotes(ident(m[1])) : ctx.db;
    return checkDb(ctx, name, /no_infomsgs/i.test(m[2] ?? ""));
  }
  if ((m = re("^dbcc (shrinkfile|shrinkdatabase)\\b.*$").exec(text))) {
    if (!requireSysadmin(ctx)) return false;
    const db = currentDb(ctx);
    if (db) db.shrunk = true;
    rows(ctx, ["DbId", "FileId", "CurrentSize", "MinimumSize", "UsedPages", "EstimatedPages"], [[5 + sql.databases.findIndex((item) => item === db), 1, 1024, 1024, 960, 960]]);
    return true;
  }
  if ((m = re("^alter index (?:all|IDENT) on (IDENT(?:\\.IDENT)?) (reorganize|rebuild)(?: .*)?$").exec(text))) return alterIndex(ctx, m[1], m[2].toUpperCase() as "REORGANIZE" | "REBUILD");
  if (/^reconfigure(?: with override)?$/i.test(text)) return requireSysadmin(ctx);
  if ((m = /^exec(?:ute)?\s+(?:(?:master|sys)\.dbo\.|dbo\.)?sp_configure\b\s*(.*)$/i.exec(text))) return spConfigure(ctx, splitTop(m[1], ","));
  if (/^exec(?:ute)?\s+(?:(?:master|sys)\.dbo\.|dbo\.)?sp_updatestats\b/i.test(text)) {
    if (!requireSysadmin(ctx)) return false;
    const db = currentDb(ctx);
    if (!db) return fail(ctx, 15001, "Statistics can only be updated in a database you created.");
    db.statsUpdated = true;
    for (const table of db.tables) info(ctx, `Updating [dbo].[${table.name}]`);
    info(ctx, "Statistics for all tables have been updated.");
    return true;
  }
  if (/^exec(?:ute)?\s+(?:(?:master|sys)\.dbo\.|dbo\.)?xp_fixeddrives\b/i.test(text)) {
    rows(ctx, ["drive", "MB free"], ctx.m.fs.volumes.map((volume) => [volume.letter, Math.max(0, Math.round((volume.total - volume.used) / MB))]));
    return true;
  }
  if (/^exec(?:ute)?\s+(?:(?:master|sys)\.dbo\.|dbo\.)?sp_readerrorlog\b/i.test(text)) {
    rows(ctx, ["LogDate", "ProcessInfo", "Text"], [
      [stamp(ctx.now), "Server", "SQL Server is now ready for client connections. This is an informational message; no user action is required."],
      [stamp(ctx.now), "Logon", `Login succeeded for user '${sessionLogin(sql)?.name ?? SESSION_USER}'. Connection made using Windows authentication.`],
    ]);
    return true;
  }
  if ((m = /^exec(?:ute)?\s+(?:msdb\.dbo\.|dbo\.)?(sp_\w+)\s*(.*)$/i.exec(text)) && /^sp_(add_job|add_jobstep|add_jobschedule|add_jobserver|update_job|delete_job|start_job|help_job|help_jobhistory)$/i.test(m[1])) {
    return agentProcedure(ctx, m[1].toLowerCase(), m[2]);
  }
  if (/^select\b/i.test(text)) return select(ctx, stmt);
  if ((m = /^print\s+(.+)$/i.exec(text))) {
    info(ctx, stripQuotes(m[1]));
    return true;
  }
  if (/^exec(?:ute)?\b/i.test(text)) return fail(ctx, 2812, `Could not find stored procedure '${text.split(" ")[1] ?? ""}'.`);
  return fail(ctx, 102, `Incorrect syntax near '${text.split(" ")[0]}'.`, 15);
}

// Run a whole script (one or more GO-separated batches). A failed statement ends its batch; the next batch still runs.
export function runScript(m: MachineState, script: string, db: string, now: string): { state: MachineState; events: SqlEvent[]; db: string } {
  const next = structuredClone(m);
  const ctx: Ctx = { m: next, db, now, events: [] };
  for (const batch of splitBatches(script)) {
    for (const stmt of splitStatements(batch)) {
      if (!runStatement(ctx, stmt)) break;
    }
  }
  return { state: ctx.m, events: ctx.events, db: ctx.db };
}
