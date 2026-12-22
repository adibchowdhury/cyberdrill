import { byteLength } from "./format";
import { childrenOf, lookup, pathOf } from "./fs";
import { child } from "./machines/file-server";
import type { FsNode, MachineState, SqlDirAccount, SqlState } from "./types";

// Shared pieces of the SQL Server simulation: the Active Directory accounts setup can name, small file system helpers
// and the retention script that deletes old backup files.

export const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const SQL_ROOT = "C:\\Program Files\\Microsoft SQL Server\\MSSQL16.MSSQLSERVER\\MSSQL";
export const ENGINE_SERVICE = "MSSQLSERVER";
export const AGENT_SERVICE = "SQLSERVERAGENT";
export const VIRTUAL_ENGINE = "NT Service\\MSSQLSERVER";
export const VIRTUAL_AGENT = "NT Service\\SQLSERVERAGENT";
export const APP_GROUP = "CORP\\LedgerApp-Users";
export const ADMIN_GROUP = "CORP\\SQL-Admins";
export const APP_SUBNET = "192.168.10.0/255.255.255.0";
// The person at the keyboard: signed in as a member of the SQL admin group (and of Domain Admins).
export const SESSION_USER = "CORP\\Administrator";
export const SESSION_GROUPS = [ADMIN_GROUP, "CORP\\Domain Admins", "CORP\\Domain Users"];
export const DAY_MS = 24 * 60 * 60 * 1000;

export function defaultDirectory(): SqlDirAccount[] {
  return [
    { name: ADMIN_GROUP, kind: "group", domainAdmin: false },
    { name: APP_GROUP, kind: "group", domainAdmin: false },
    { name: "CORP\\Domain Admins", kind: "group", domainAdmin: false },
    { name: "CORP\\Domain Users", kind: "group", domainAdmin: false },
    { name: "CORP\\Administrator", kind: "user", domainAdmin: true },
    { name: "CORP\\hsingh", kind: "user", domainAdmin: false },
    { name: "CORP\\omar", kind: "user", domainAdmin: false },
    { name: "CORP\\priya", kind: "user", domainAdmin: false },
    { name: "CORP\\svc-sql-old", kind: "user", domainAdmin: true },
    { name: "CORP\\svc-sql$", kind: "gmsa", domainAdmin: false },
    { name: "CORP\\svc-sqlagent$", kind: "gmsa", domainAdmin: false },
  ];
}

export function findAccount(sql: SqlState, name: string) {
  return sql.directory.find((account) => eq(account.name, name));
}

// A service account that is low-privileged: a virtual account, a gMSA or a normal domain user that is not a domain admin.
export function safeServiceAccount(sql: SqlState, account: string) {
  if (/^nt service\\/i.test(account)) return true;
  const found = findAccount(sql, account);
  return Boolean(found && found.kind !== "group" && !found.domainAdmin);
}

export function stripQuotes(text: string) {
  return text.trim().replace(/^N?'([\s\S]*)'$/, "$1").replace(/^"([\s\S]*)"$/, "$1").replace(/''/g, "'");
}

// ---- files ----

export function ensureDir(state: MachineState, path: string): FsNode | null {
  const parts = path.replace(/[\\/]+$/, "").split("\\").filter(Boolean);
  if (parts.length === 0) return null;
  let current = `${parts[0]}\\`;
  let node = lookup(state.fs, current).node;
  if (!node) return null;
  for (const part of parts.slice(1)) {
    current = current.endsWith("\\") ? current + part : `${current}\\${part}`;
    node = lookup(state.fs, current).node ?? child(state, node, current, "directory");
  }
  return node;
}

// Write a file (replacing one that is there). Returns false when its folder does not exist.
export function writeFile(state: MachineState, path: string, content: string, modified: string, size?: number): boolean {
  const slash = path.lastIndexOf("\\");
  const parent = lookup(state.fs, path.slice(0, slash + 1 === 3 ? 3 : slash)).node;
  if (!parent || parent.type === "file") return false;
  const existing = lookup(state.fs, path).node;
  if (existing) {
    existing.content = content;
    existing.size = size ?? byteLength(content);
    existing.modified = modified;
    return true;
  }
  const node = child(state, parent, path, "file", { content, modified });
  node.size = size ?? node.size;
  return true;
}

export function removeNode(state: MachineState, node: FsNode) {
  const path = pathOf(state.fs, node.id);
  delete state.fs.nodes[node.id];
  delete state.fs.index[path.toLowerCase()];
}

export function filesIn(state: MachineState, folder: string): { node: FsNode; path: string }[] {
  const dir = lookup(state.fs, folder).node;
  if (!dir || dir.type === "file") return [];
  return childrenOf(state.fs, dir)
    .filter((node) => node.type === "file")
    .map((node) => ({ node, path: pathOf(state.fs, node.id) }));
}

// ---- retention ----

function wildcard(pattern: string) {
  return new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`, "i");
}

// Get-ChildItem <folder> -Filter *.bak | Where-Object LastWriteTime -lt (Get-Date).AddDays(-14) | Remove-Item
const RETENTION =
  /^(?:get-childitem|gci|dir|ls)\s+(.+?)\s*\|\s*(?:where-object|where|\?)\s+(?:\{\s*\$_\.)?lastwritetime\s+-lt\s+\(\s*get-date\s*\)\s*\.\s*adddays\(\s*-\s*(\d+)\s*\)\s*\}?\s*\|\s*(?:remove-item|ri|rm|del)\b(.*)$/i;

export function isRetentionScript(text: string) {
  return RETENTION.test(text.replace(/`\s*\n/g, " ").replace(/\s*\n\s*/g, " ").trim());
}

// Returns null when the text is not the retention script, so the caller can answer it some other way.
export function runRetention(state: MachineState, text: string, nowIso: string): { state: MachineState; lines: string[] } | null {
  const match = RETENTION.exec(text.replace(/`\s*\n/g, " ").replace(/\s*\n\s*/g, " ").trim());
  if (!match || !state.sql) return null;
  const listing = match[1].match(/"[^"]*"|'[^']*'|\S+/g)?.map((token) => token.replace(/^["']|["']$/g, "")) ?? [];
  let folder: string | undefined;
  let filter = "*";
  for (let index = 0; index < listing.length; index += 1) {
    const token = listing[index];
    if (/^-filter$/i.test(token)) filter = listing[(index += 1)] ?? "*";
    else if (/^-path$/i.test(token)) folder = listing[(index += 1)];
    else if (!token.startsWith("-") && !folder) folder = token;
  }
  if (!folder) return { state, lines: ["Get-ChildItem : Cannot bind argument to parameter 'Path' because it is an empty string."] };
  const days = Number(match[2]);
  const next = structuredClone(state);
  const cutoff = new Date(nowIso).getTime() - days * DAY_MS;
  const folderNode = lookup(next.fs, folder).node;
  if (!folderNode || folderNode.type === "file") return { state, lines: [`Get-ChildItem : Cannot find path '${folder}' because it does not exist.`] };
  const pattern = wildcard(filter);
  const old = filesIn(next, folder).filter(({ node }) => pattern.test(node.name) && new Date(node.modified).getTime() < cutoff);
  if (/-whatif/i.test(match[3])) {
    return { state, lines: old.map(({ path }) => `What if: Performing the operation "Remove File" on target "${path}".`) };
  }
  for (const { node } of old) removeNode(next, node);
  next.sql!.retentionRuns.push({ time: nowIso, folder: pathOf(next.fs, folderNode.id), days, deleted: old.map(({ path }) => path) });
  return { state: next, lines: [] };
}
