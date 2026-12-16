import { accountsOf, bareName, findGroup, findUser } from "./accounts";
import { missingParam, padRight } from "./format";
import { allows, memberOf, resolvePrincipal } from "./security";
import { lookup, normalizePath } from "./fs";
import { parseCommand, tokenize } from "./parse";
import type { Action, MachineState, PrinterEntry, SharingState, SmbRight, SmbShare } from "./types";

// Shared folders (SMB), mapped drives and printers: New-SmbShare, net share, net use, Add-Printer and the commands around them.

export type SharingResult = { state: MachineState; lines: string[]; confirm?: { prompt: string; action: Action } };

const RIGHTS: SmbRight[] = ["Read", "Change", "Full"];
const PRINTER_DONE = "The command completed successfully.";
const NOT_MAPPED = "No mapping between account names and security IDs was done.";

export function defaultSharing(): SharingState {
  return {
    shares: [],
    mappings: [],
    printers: [
      { name: "Microsoft XPS Document Writer", driver: "Microsoft XPS Document Writer v4", port: "PORTPROMPT:", shared: false, shareName: "", location: "", connection: false },
      { name: "Microsoft Print to PDF", driver: "Microsoft Print To PDF", port: "PORTPROMPT:", shared: false, shareName: "", location: "", connection: false },
    ],
    drivers: ["Microsoft PCL6 Class Driver", "Microsoft PS Class Driver", "Microsoft Print To PDF", "Microsoft XPS Document Writer v4", "Remote Desktop Easy Print"],
    ports: [{ name: "PORTPROMPT:", host: "" }],
  };
}

function eq(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase();
}

function table(headers: string[], rows: string[][]) {
  const widths = headers.map((header, column) => Math.max(header.length, ...rows.map((row) => row[column].length)));
  const line = (cells: string[]) => cells.map((cell, column) => (column === cells.length - 1 ? cell : padRight(cell, widths[column] + 1))).join("").trimEnd();
  return ["", line(headers), line(widths.map((width) => "-".repeat(width))), ...rows.map(line), ""];
}

function clone(state: MachineState) {
  const next = structuredClone(state);
  next.sharing ??= defaultSharing();
  return { next, sharing: next.sharing };
}

function findShare(sharing: SharingState, name: string) {
  return sharing.shares.find((share) => eq(share.name, name)) ?? null;
}

// The shares a Windows file server always has: one per volume, ADMIN$ and IPC$.
function specialShares(state: MachineState) {
  const volumes = state.fs.volumes.map((volume) => ({ name: `${volume.letter.toUpperCase()}$`, path: `${volume.letter.toUpperCase()}:\\`, description: "Default share" }));
  return [...volumes, { name: "IPC$", path: "", description: "Remote IPC" }, { name: "ADMIN$", path: "C:\\Windows", description: "Remote Admin" }];
}

function resolveAccount(state: MachineState, token: string) {
  const name = bareName(token);
  if (eq(name, "Everyone")) return "Everyone";
  const accounts = accountsOf(state);
  const group = findGroup(accounts, name);
  if (group) return ["Administrators", "Users", "Guests", "Backup Operators", "Remote Desktop Users"].some((builtin) => eq(builtin, group.name)) ? `BUILTIN\\${group.name}` : `${state.hostname}\\${group.name}`;
  const user = findUser(accounts, name);
  return user ? `${state.hostname}\\${user.name}` : null;
}

function parseRight(value: string | undefined): SmbRight | string {
  const found = RIGHTS.find((right) => value !== undefined && eq(right, value));
  if (found) return found;
  return `Cannot process argument transformation on parameter 'AccessRight'. Cannot convert value "${value ?? ""}" to type "Microsoft.PowerShell.Cmdletization.GeneratedTypes.SmbShare.ShareAccessRight". Error: "Unable to match the identifier name ${value ?? ""} to a valid enumerator name.  Specify one of the following enumerator names and try again: Full, Change, Read, Custom"`;
}

function rank(right: SmbRight) {
  return RIGHTS.indexOf(right);
}

// The best share permission this user gets from every entry that applies to them (through groups, too).
export function shareRight(state: MachineState, share: SmbShare, user: string): SmbRight | null {
  let best: SmbRight | null = null;
  for (const entry of share.access) {
    const principal = entry.account === "Everyone" ? "Everyone" : (resolvePrincipal(state.fs, bareName(entry.account)) ?? bareName(entry.account));
    if (!memberOf(state.fs, user, principal)) continue;
    if (best === null || rank(entry.right) > rank(best)) best = entry.right;
  }
  return best;
}

// What a user can do through the share: the share permission and the NTFS permission both have to allow it.
export function effectiveAccess(state: MachineState, shareName: string, user: string) {
  const share = state.sharing ? findShare(state.sharing, shareName) : null;
  const node = share ? lookup(state.fs, share.path).node : null;
  if (!share || !node) return { read: false, write: false };
  const right = shareRight(state, share, user);
  if (!right) return { read: false, write: false };
  return { read: allows(state.fs, node, user, "Read"), write: right !== "Read" && allows(state.fs, node, user, "Write") };
}

function shareLines(shares: Array<{ name: string; path: string; description: string }>) {
  return table(["Name", "ScopeName", "Path", "Description"], shares.map((share) => [share.name, "*", share.path, share.description]));
}

function accessLines(share: SmbShare) {
  return table(["Name", "ScopeName", "AccountName", "AccessControlType", "AccessRight"], share.access.map((entry) => [share.name, "*", entry.account, "Allow", entry.right]));
}

function hostOf(state: MachineState, server: string) {
  const name = server.toLowerCase();
  return name === state.hostname.toLowerCase() || name.startsWith(`${state.hostname.toLowerCase()}.`) || state.adapters.some((adapter) => adapter.ipv4 === name) || name === "localhost" || name === "127.0.0.1";
}

function splitUnc(value: string) {
  const match = /^\\\\([^\\]+)\\([^\\]+)(\\.*)?$/.exec(value.trim());
  return match ? { server: match[1], share: match[2], rest: match[3] ?? "" } : null;
}

function psBool(value: string | undefined) {
  return value !== undefined && /^(\$true|true|1)$/i.test(value);
}

const FORMAT_STAGE = /^\s*(format-table|ft|out-host|out-string)\b/i;

function stripFormatting(statement: string) {
  const parts = statement.split("|");
  if (parts.length === 1) return statement;
  return parts.slice(1).every((part) => FORMAT_STAGE.test(part)) ? parts[0].trim() : null;
}

const ENUMERATION_MODES = ["Unrestricted", "AccessBased"] as const;
const PROJECTABLE = ["Name", "ScopeName", "Path", "Description", "FolderEnumerationMode"];

function enumerationError(label: string, value: string) {
  return `${label} : Cannot process argument transformation on parameter 'FolderEnumerationMode'. Cannot convert value "${value}" to type "Microsoft.PowerShell.Cmdletization.GeneratedTypes.SmbShare.FolderEnumerationMode". Error: "Unable to match the identifier name ${value} to a valid enumerator name.  Specify one of the following enumerator names and try again: Unrestricted, AccessBased"`;
}

// Get-SmbShare | Select-Object / Format-Table / Format-List with a property list, such as Name, FolderEnumerationMode.
function shareProjection(state: MachineState, statement: string): SharingResult | null {
  const parts = statement.split("|");
  if (parts.length !== 2) return null;
  const stage = parts[1].trim().match(/^(select-object|select|format-table|ft|format-list|fl)\s+(.+)$/i);
  if (!stage) return null;
  const columns = stage[2].split(/[\s,]+/).filter((item) => item && !/^-/.test(item)).map((item) => item.replace(/^["']|["']$/g, ""));
  const wanted = columns.map((item) => (item === "*" ? "*" : PROJECTABLE.find((known) => eq(known, item))));
  if (wanted.length === 0 || wanted.some((item) => !item)) return null;
  const headers = wanted.includes("*") ? PROJECTABLE : (wanted as string[]);
  const parsed = parseCommand(parts[0].trim());
  if (!parsed) return null;
  const name = one(parsed, ["name"], 0);
  const all = [...specialShares(state).map((item) => ({ ...item, enumeration: "Unrestricted" as string })), ...state.sharing!.shares.map((share) => ({ name: share.name, path: share.path, description: share.description, enumeration: share.enumeration ?? "Unrestricted" }))];
  const rows = name ? all.filter((item) => eq(item.name, name)) : all;
  if (name && rows.length === 0) return { state, lines: [`Get-SmbShare : No MSFT_SmbShare objects found with property 'Name' equal to '${name}'.  Verify the value of the property and retry.`] };
  const value = (item: (typeof all)[number], header: string) => (header === "Name" ? item.name : header === "ScopeName" ? "*" : header === "Path" ? item.path : header === "Description" ? item.description : item.enumeration);
  if (/^(format-list|fl)$/i.test(stage[1])) {
    const width = Math.max(...headers.map((header) => header.length));
    return { state, lines: rows.flatMap((item) => ["", ...headers.map((header) => `${header.padEnd(width)} : ${value(item, header)}`)]).concat("") };
  }
  return { state, lines: table(headers, rows.map((item) => headers.map((header) => value(item, header)))) };
}

const POWERSHELL = new Set([
  "new-smbshare", "get-smbshare", "set-smbshare", "remove-smbshare", "grant-smbshareaccess", "revoke-smbshareaccess", "get-smbshareaccess", "get-smbmapping", "remove-smbmapping", "new-psdrive", "remove-psdrive",
  "get-printer", "add-printerdriver", "get-printerdriver", "get-printerport", "add-printerport", "add-printer", "set-printer", "remove-printer",
]);

// The security descriptor Windows gives a new printer: Everyone can print, Administrators manage the printer and its documents.
export const DEFAULT_PRINTER_SDDL =
  "G:SYD:(A;;LCSWSDRCWDWO;;;BA)(A;OIIO;RPWPSDRCWDWO;;;BA)(A;;SWRC;;;WD)(A;CIIO;RC;;;CO)(A;OIIO;RPWPSDRCWDWO;;;CO)(A;OIIO;GA;;;CO)(A;;SWRC;;;AC)(A;CIIO;RC;;;AC)(A;OIIO;RPWPSDRCWDWO;;;AC)";

// Drivers that ship in the Windows driver store and can be added to a print server without a vendor package.
const INBOX_DRIVERS = ["Microsoft IPP Class Driver", "Microsoft enhanced Point and Print compatibility driver", "Microsoft PCL6 Class Driver", "Microsoft PS Class Driver"];

export function printerSddl(printer: PrinterEntry) {
  return printer.sddl ?? DEFAULT_PRINTER_SDDL;
}

function validSddl(text: string) {
  const match = /^(?:O:[^GD()]*)?(?:G:[^GD()]*)?D:[A-Z]*((?:\([^()]*\))+)$/.exec(text.trim());
  if (!match) return false;
  return (match[1].match(/\(([^()]*)\)/g) ?? []).every((ace) => /^\([AD];[A-Z]*;[A-Z]+;[^;]*;[^;]*;[^;)]+\)$/.test(ace));
}

// The trustees (alias or SID) whose Allow entries include the Print right (SW), minus any Deny entry for the same trustee.
export function printTrustees(sddl: string) {
  const aces = [...sddl.matchAll(/\(([AD]);([A-Z]*);([A-Z]+);[^;]*;[^;]*;([^;)]+)\)/g)];
  const has = (rights: string) => ((rights.match(/../g) ?? []) as string[]).includes("SW");
  const denied = new Set(aces.filter((ace) => ace[1] === "D" && has(ace[3])).map((ace) => ace[4].toUpperCase()));
  return aces.filter((ace) => ace[1] === "A" && has(ace[3]) && !/IO/.test(ace[2])).map((ace) => ace[4].toUpperCase()).filter((who) => !denied.has(who));
}

const PRINTER_PROJECTION = ["Name", "PermissionSDDL"];

// Get-Printer -Name X -Full | Format-List Name, PermissionSDDL, and (Get-Printer -Name X -Full).PermissionSDDL.
function printerFull(state: MachineState, statement: string): SharingResult | null {
  const sharing = state.sharing!;
  const grouped = /^\(\s*(get-printer\b[^)]*)\)\s*\.\s*(permissionsddl|name)\s*$/i.exec(statement.trim());
  const piped = statement.split("|");
  let source = "";
  let columns: string[] = [];
  let asList = false;
  if (grouped) {
    source = grouped[1];
    columns = [grouped[2]];
  } else if (piped.length === 2 && /^\s*get-printer\b/i.test(piped[0])) {
    const stage = piped[1].trim().match(/^(select-object|select|format-table|ft|format-list|fl)\s+(.+)$/i);
    if (!stage) return null;
    source = piped[0];
    columns = stage[2].split(/[\s,]+/).filter((item) => item && !/^-/.test(item)).map((item) => item.replace(/^["']|["']$/g, ""));
    asList = /^(format-list|fl)$/i.test(stage[1]);
  } else return null;
  const parsed = parseCommand(source.trim());
  if (!parsed || parsed.command !== "get-printer") return null;
  const wanted = columns.map((item) => PRINTER_PROJECTION.find((known) => eq(known, item)));
  if (wanted.length === 0 || wanted.some((item) => !item) || !wanted.includes("PermissionSDDL") || !parsed.switches.has("full")) return null;
  const name = one(parsed, ["name"], 0);
  const rows = name ? sharing.printers.filter((printer) => eq(printer.name, name)) : sharing.printers;
  if (name && rows.length === 0) return { state, lines: [`Get-Printer : No MSFT_Printer objects found with property 'Name' equal to '${name}'.  Verify the value of the property and retry.`] };
  const headers = wanted as string[];
  const value = (printer: PrinterEntry, header: string) => (header === "Name" ? printer.name : printerSddl(printer));
  if (grouped) return { state, lines: rows.map((printer) => value(printer, headers[0])) };
  if (asList) {
    const width = Math.max(...headers.map((header) => header.length));
    return { state, lines: rows.flatMap((printer) => ["", ...headers.map((header) => `${header.padEnd(width)} : ${value(printer, header)}`)]).concat("") };
  }
  return { state, lines: table(headers, rows.map((printer) => headers.map((header) => value(printer, header)))) };
}

export function isSharingStatement(state: MachineState, statement: string) {
  if (!state.sharing) return false;
  if (/^\(\s*get-printer\b/i.test(statement.trim())) return true;
  const tokens = tokenize(statement);
  const first = (tokens[0] ?? "").toLowerCase();
  if (first === "net" || first === "net.exe") return ["share", "use"].includes((tokens[1] ?? "").toLowerCase());
  return POWERSHELL.has(first);
}

export function sharingStatement(state: MachineState, statement: string, cwd: string): SharingResult | null {
  if (!isSharingStatement(state, statement)) return null;
  const tokens = tokenize(statement);
  const first = tokens[0].toLowerCase();
  if (first === "net" || first === "net.exe") return tokens[1].toLowerCase() === "share" ? netShare(state, tokens.slice(2), cwd) : netUse(state, tokens.slice(2));
  const projected = first === "get-smbshare" ? shareProjection(state, statement) : null;
  if (projected) return projected;
  if (first === "get-printer" || first.startsWith("(")) {
    const full = printerFull(state, statement);
    if (full) return full;
    if (first.startsWith("(")) return null;
  }
  const plain = stripFormatting(statement);
  if (plain === null) return null;
  const parsed = parseCommand(plain);
  if (!parsed) return null;
  return powershell(state, parsed, plain, cwd);
}

type Parsed = NonNullable<ReturnType<typeof parseCommand>>;

function one(parsed: Parsed, names: string[], position?: number) {
  for (const name of names) {
    const value = parsed.named[name];
    if (value?.length) return value[0];
  }
  return position === undefined ? undefined : parsed.positional[position];
}

function many(parsed: Parsed, name: string) {
  return parsed.named[name] ?? [];
}

function powershell(state: MachineState, parsed: Parsed, statement: string, cwd: string): SharingResult {
  const command = parsed.command;
  const fail = (label: string, text: string): SharingResult => ({ state, lines: [`${label} : ${text}`] });
  const force = parsed.switches.has("force") || /-confirm:\s*\$false/i.test(statement);
  const sharing = state.sharing!;

  if (command === "get-smbshare") {
    const name = one(parsed, ["name"], 0);
    const all = [...specialShares(state), ...sharing.shares.map((share) => ({ name: share.name, path: share.path, description: share.description }))];
    const rows = name ? all.filter((share) => eq(share.name, name)) : all;
    if (name && rows.length === 0) return fail("Get-SmbShare", `No MSFT_SmbShare objects found with property 'Name' equal to '${name}'.  Verify the value of the property and retry.`);
    return { state, lines: shareLines(rows) };
  }

  if (command === "new-smbshare") {
    const name = one(parsed, ["name"], 0);
    const path = one(parsed, ["path"], 1);
    const mode = one(parsed, ["folderenumerationmode"]);
    if (!name) return { state, lines: [missingParam("New-SmbShare", "Name")] };
    if (!path) return { state, lines: [missingParam("New-SmbShare", "Path")] };
    return createShare(state, name, normalizePath(path, cwd), one(parsed, ["description"]) ?? "", {
      full: many(parsed, "fullaccess"),
      change: many(parsed, "changeaccess"),
      read: many(parsed, "readaccess"),
    }, (text) => ({ state, lines: [`New-SmbShare : ${text}`] }), (next, share) => {
      if (mode) share.enumeration = ENUMERATION_MODES.find((item) => eq(item, mode));
      return { state: next, lines: shareLines([share]) };
    }, mode && !ENUMERATION_MODES.some((item) => eq(item, mode)) ? mode : undefined);
  }

  if (command === "set-smbshare") {
    const name = one(parsed, ["name"], 0);
    if (!name) return { state, lines: [missingParam("Set-SmbShare", "Name")] };
    if (!findShare(sharing, name)) return fail("Set-SmbShare", `No MSFT_SmbShare objects found with property 'Name' equal to '${name}'.  Verify the value of the property and retry.`);
    const mode = one(parsed, ["folderenumerationmode"]);
    if (mode && !ENUMERATION_MODES.some((item) => eq(item, mode))) return { state, lines: [enumerationError("Set-SmbShare", mode)] };
    const description = one(parsed, ["description"]);
    const { next, sharing: draft } = clone(state);
    const target = findShare(draft, name)!;
    if (mode) target.enumeration = ENUMERATION_MODES.find((item) => eq(item, mode));
    if (description !== undefined) target.description = description;
    return force ? { state: next, lines: [] } : confirmed(state, next, "Set-SmbShare", name);
  }

  if (command === "remove-smbshare") {
    const name = one(parsed, ["name"], 0);
    if (!name) return { state, lines: [missingParam("Remove-SmbShare", "Name")] };
    if (!findShare(sharing, name)) return fail("Remove-SmbShare", `No MSFT_SmbShare objects found with property 'Name' equal to '${name}'.  Verify the value of the property and retry.`);
    const { next } = clone(state);
    next.sharing!.shares = next.sharing!.shares.filter((share) => !eq(share.name, name));
    return force ? { state: next, lines: [] } : confirmed(state, next, "Remove-SmbShare", name);
  }

  if (command === "get-smbshareaccess") {
    const name = one(parsed, ["name"], 0);
    if (!name) return { state, lines: [missingParam("Get-SmbShareAccess", "Name")] };
    const share = findShare(sharing, name);
    if (!share) return fail("Get-SmbShareAccess", `No MSFT_SmbShare objects found with property 'Name' equal to '${name}'.  Verify the value of the property and retry.`);
    return { state, lines: accessLines(share) };
  }

  if (command === "grant-smbshareaccess" || command === "revoke-smbshareaccess") {
    const label = command === "grant-smbshareaccess" ? "Grant-SmbShareAccess" : "Revoke-SmbShareAccess";
    const name = one(parsed, ["name"], 0);
    const account = one(parsed, ["accountname"], 1);
    if (!name) return { state, lines: [missingParam(label, "Name")] };
    if (!account) return { state, lines: [missingParam(label, "AccountName")] };
    if (!findShare(sharing, name)) return fail(label, `No MSFT_SmbShare objects found with property 'Name' equal to '${name}'.  Verify the value of the property and retry.`);
    const resolved = resolveAccount(state, account);
    if (!resolved) return fail(label, NOT_MAPPED);
    const { next, sharing: draft } = clone(state);
    const share = findShare(draft, name)!;
    if (command === "grant-smbshareaccess") {
      const right = parseRight(one(parsed, ["accessright"], 2));
      if (!RIGHTS.includes(right as SmbRight)) return fail(label, right);
      const existing = share.access.find((entry) => eq(entry.account, resolved));
      if (existing) existing.right = right as SmbRight;
      else share.access.push({ account: resolved, right: right as SmbRight });
    } else {
      share.access = share.access.filter((entry) => !eq(entry.account, resolved));
    }
    return force ? { state: next, lines: accessLines(share) } : confirmed(state, next, label, name);
  }

  if (command === "get-smbmapping") return { state, lines: mappingLines(sharing) };

  if (command === "new-psdrive") {
    const letter = one(parsed, ["name"], 0);
    const root = one(parsed, ["root"], 2);
    const provider = one(parsed, ["psprovider"], 1);
    if (!letter) return { state, lines: [missingParam("New-PSDrive", "Name")] };
    if (!root) return { state, lines: [missingParam("New-PSDrive", "Root")] };
    if (provider && !eq(provider, "FileSystem")) return fail("New-PSDrive", `A provider with the name '${provider}' does not exist in this simulation. Use -PSProvider FileSystem.`);
    const unc = splitUnc(root);
    const persist = parsed.switches.has("persist");
    if (persist && !unc) return fail("New-PSDrive", "When you use the Persist parameter, the root must be a file system location on a remote computer.");
    if (!unc) return fail("New-PSDrive", "Only network drives (a \\\\server\\share root) are supported in this simulation.");
    const problem = connectProblem(state, unc.server, unc.share, letter.toUpperCase());
    if (problem) return fail("New-PSDrive", problem.psText);
    const { next, sharing: draft } = clone(state);
    draft.mappings.push({ letter: letter.toUpperCase(), remote: `\\\\${unc.server.toUpperCase() === state.hostname.toUpperCase() ? state.hostname : unc.server}\\${findShare(sharing, unc.share)!.name}`, persistent: persist });
    return { state: next, lines: ["", "Name           Used (GB)     Free (GB) Provider      Root", "----           ---------     --------- --------      ----", `${padRight(letter.toUpperCase(), 14)}                         FileSystem    ${draft.mappings.at(-1)!.remote}`, ""] };
  }

  if (command === "remove-psdrive" || command === "remove-smbmapping") {
    const raw = one(parsed, command === "remove-psdrive" ? ["name"] : ["localpath"], 0);
    const label = command === "remove-psdrive" ? "Remove-PSDrive" : "Remove-SmbMapping";
    if (!raw) return { state, lines: [missingParam(label, command === "remove-psdrive" ? "Name" : "LocalPath")] };
    const letter = raw.replace(/:$/, "").toUpperCase();
    if (!sharing.mappings.some((item) => item.letter === letter)) {
      return fail(label, command === "remove-psdrive" ? `Cannot find drive. A drive with the name '${letter}' does not exist.` : "The network connection could not be found.");
    }
    const { next, sharing: draft } = clone(state);
    draft.mappings = draft.mappings.filter((item) => item.letter !== letter);
    return { state: next, lines: [] };
  }

  if (command === "get-printerdriver") {
    return { state, lines: table(["Name", "PrinterEnvironment", "MajorVersion", "Manufacturer"], sharing.drivers.map((name) => [name, "Windows x64", "4", "Microsoft"])) };
  }

  if (command === "add-printerdriver") {
    const name = one(parsed, ["name"], 0);
    if (!name) return { state, lines: [missingParam("Add-PrinterDriver", "Name")] };
    if (sharing.drivers.some((item) => eq(item, name))) return { state, lines: [] };
    const known = INBOX_DRIVERS.find((item) => eq(item, name));
    if (!known) return fail("Add-PrinterDriver", "The specified driver does not exist in the driver store.");
    const { next, sharing: draft } = clone(state);
    draft.drivers.push(known);
    return { state: next, lines: [] };
  }

  if (command === "get-printerport") {
    return { state, lines: table(["Name", "PrinterHostAddress", "PortNumber"], sharing.ports.map((port) => [port.name, port.host, port.host ? "9100" : "0"])) };
  }

  if (command === "add-printerport") {
    const name = one(parsed, ["name"], 0);
    const host = one(parsed, ["printerhostaddress"], 1);
    if (!name) return { state, lines: [missingParam("Add-PrinterPort", "Name")] };
    if (!host) return { state, lines: [missingParam("Add-PrinterPort", "PrinterHostAddress")] };
    if (sharing.ports.some((port) => eq(port.name, name))) return fail("Add-PrinterPort", "The specified port already exists.");
    const { next, sharing: draft } = clone(state);
    draft.ports.push({ name, host });
    return { state: next, lines: [] };
  }

  if (command === "get-printer") {
    const name = one(parsed, ["name"], 0);
    const rows = name ? sharing.printers.filter((printer) => eq(printer.name, name)) : sharing.printers;
    if (name && rows.length === 0) return fail("Get-Printer", `No MSFT_Printer objects found with property 'Name' equal to '${name}'.  Verify the value of the property and retry.`);
    return { state, lines: printerLines(rows) };
  }

  if (command === "remove-printer") {
    const name = one(parsed, ["name"], 0);
    if (!name) return { state, lines: [missingParam("Remove-Printer", "Name")] };
    if (!sharing.printers.some((printer) => eq(printer.name, name))) return fail("Remove-Printer", `No MSFT_Printer objects found with property 'Name' equal to '${name}'.  Verify the value of the property and retry.`);
    const { next, sharing: draft } = clone(state);
    draft.printers = draft.printers.filter((printer) => !eq(printer.name, name));
    return { state: next, lines: [] };
  }

  if (command === "add-printer") return addPrinter(state, parsed);
  return setPrinter(state, parsed);
}

function confirmed(state: MachineState, next: MachineState, label: string, target: string): SharingResult {
  return {
    state,
    lines: ["", "Confirm", "Are you sure you want to perform this action?", `Performing the operation "${label}" on target "${target}".`, '[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"):'],
    confirm: { prompt: "confirm", action: { type: "replace", state: next } },
  };
}

type AccessLists = { full: string[]; change: string[]; read: string[] };

function createShare(
  state: MachineState,
  name: string,
  path: string,
  description: string,
  lists: AccessLists,
  fail: (text: string) => SharingResult,
  done: (next: MachineState, share: SmbShare) => SharingResult,
  badMode?: string,
): SharingResult {
  const sharing = state.sharing!;
  if (badMode) return { state, lines: [enumerationError("New-SmbShare", badMode)] };
  if (/["\\/:*?<>|]/.test(name) || name.length > 80) return fail("The share name is not valid.");
  if (findShare(sharing, name) || specialShares(state).some((item) => eq(item.name, name))) return fail("The name has already been shared.");
  const found = lookup(state.fs, path);
  if (!found.node || found.node.type !== "directory") return fail("The system cannot find the path specified.");
  const access: SmbShare["access"] = [];
  for (const [right, accounts] of [["Full", lists.full], ["Change", lists.change], ["Read", lists.read]] as const) {
    for (const account of accounts) {
      const resolved = resolveAccount(state, account);
      if (!resolved) return fail(NOT_MAPPED);
      if (!access.some((entry) => eq(entry.account, resolved))) access.push({ account: resolved, right });
    }
  }
  // With no access list given, Windows lets Everyone read the new share.
  if (access.length === 0) access.push({ account: "Everyone", right: "Read" });
  const { next, sharing: draft } = clone(state);
  const share: SmbShare = { name, path: found.path, description, access };
  draft.shares.push(share);
  return done(next, share);
}

function mappingLines(sharing: SharingState) {
  return table(["Status", "Local Path", "Remote Path"], sharing.mappings.map((item) => ["OK", `${item.letter}:`, item.remote]));
}

function printerLines(rows: PrinterEntry[]) {
  return table(
    ["Name", "ComputerName", "Type", "DriverName", "PortName", "Shared", "Published"],
    rows.map((printer) => [printer.name, printer.connection ? bareServer(printer.name) : "", printer.connection ? "Connection" : "Local", printer.driver, printer.port, printer.shared ? "True" : "False", "False"]),
  );
}

function bareServer(name: string) {
  const unc = splitUnc(name);
  return unc ? `\\\\${unc.server}` : "";
}

function addPrinter(state: MachineState, parsed: Parsed): SharingResult {
  const sharing = state.sharing!;
  const fail = (text: string): SharingResult => ({ state, lines: [`Add-Printer : ${text}`] });
  const connection = one(parsed, ["connectionname"]);
  if (connection) {
    const unc = splitUnc(connection);
    if (!unc) return fail("The printer name is invalid.");
    if (!hostOf(state, unc.server)) return fail("The network path was not found.");
    const target = sharing.printers.find((printer) => !printer.connection && printer.shared && eq(printer.shareName, unc.share));
    if (!target) return fail("The printer name is invalid.");
    const name = `\\\\${state.hostname}\\${target.shareName}`;
    if (sharing.printers.some((printer) => eq(printer.name, name))) return fail("The specified printer already exists.");
    const { next, sharing: draft } = clone(state);
    draft.printers.push({ name, driver: target.driver, port: `\\\\${state.hostname}\\${target.shareName}`, shared: false, shareName: "", location: target.location, connection: true });
    return { state: next, lines: [] };
  }
  const name = one(parsed, ["name"], 0);
  const driver = one(parsed, ["drivername"], 1);
  const port = one(parsed, ["portname"], 2);
  if (!name) return { state, lines: [missingParam("Add-Printer", "Name")] };
  if (!driver) return { state, lines: [missingParam("Add-Printer", "DriverName")] };
  if (!port) return { state, lines: [missingParam("Add-Printer", "PortName")] };
  if (sharing.printers.some((printer) => eq(printer.name, name))) return fail("The specified printer already exists.");
  const installed = sharing.drivers.find((item) => eq(item, driver));
  if (!installed) return fail("The specified driver does not exist in the driver store.");
  const knownPort = sharing.ports.find((item) => eq(item.name, port));
  if (!knownPort) return fail("The specified port does not exist.");
  const shared = parsed.switches.has("shared") || psBool(one(parsed, ["shared"]));
  const shareName = one(parsed, ["sharename"]) ?? (shared ? name : "");
  if (shared && sharing.shares.some((item) => eq(item.name, shareName))) return fail("The share name is already in use.");
  const { next, sharing: draft } = clone(state);
  draft.printers.push({ name, driver: installed, port: knownPort.name, shared, shareName: shared ? shareName : "", location: one(parsed, ["location"]) ?? "", connection: false });
  return { state: next, lines: [] };
}

function setPrinter(state: MachineState, parsed: Parsed): SharingResult {
  const sharing = state.sharing!;
  const name = one(parsed, ["name"], 0);
  if (!name) return { state, lines: [missingParam("Set-Printer", "Name")] };
  const target = sharing.printers.find((printer) => eq(printer.name, name));
  if (!target) return { state, lines: [`Set-Printer : No MSFT_Printer objects found with property 'Name' equal to '${name}'.  Verify the value of the property and retry.`] };
  if (target.connection) return { state, lines: ["Set-Printer : The requested operation is not supported on a printer connection."] };
  const { next, sharing: draft } = clone(state);
  const printer = draft.printers.find((item) => eq(item.name, name))!;
  const sharedValue = parsed.switches.has("shared") ? true : one(parsed, ["shared"]) === undefined ? undefined : psBool(one(parsed, ["shared"]));
  const requested = one(parsed, ["sharename"]);
  if (sharedValue === false) {
    printer.shared = false;
    printer.shareName = "";
  }
  if (sharedValue === true || (requested !== undefined && printer.shared)) {
    const shareName = requested ?? (printer.shareName || printer.name);
    if (draft.shares.some((item) => eq(item.name, shareName)) || draft.printers.some((item) => item !== printer && item.shared && eq(item.shareName, shareName))) {
      return { state, lines: ["Set-Printer : The share name is already in use."] };
    }
    printer.shared = true;
    printer.shareName = shareName;
  }
  const location = one(parsed, ["location"]);
  if (location !== undefined) printer.location = location;
  const sddl = one(parsed, ["permissionsddl"]);
  if (sddl !== undefined) {
    if (!validSddl(sddl)) return { state, lines: ["Set-Printer : The security descriptor structure is invalid."] };
    printer.sddl = sddl;
  }
  const driver = one(parsed, ["drivername"]);
  if (driver !== undefined) {
    const installed = draft.drivers.find((item) => eq(item, driver));
    if (!installed) return { state, lines: ["Set-Printer : The specified driver does not exist in the driver store."] };
    printer.driver = installed;
  }
  const port = one(parsed, ["portname"]);
  if (port !== undefined) {
    const known = draft.ports.find((item) => eq(item.name, port));
    if (!known) return { state, lines: ["Set-Printer : The specified port does not exist."] };
    printer.port = known.name;
  }
  return { state: next, lines: [] };
}

// Windows reports a share or server it cannot use as a numbered system error.
function connectProblem(state: MachineState, server: string, shareName: string, letter: string) {
  const sharing = state.sharing!;
  if (!/^[A-Z]$/.test(letter) || state.fs.volumes.some((volume) => volume.letter.toUpperCase() === letter) || sharing.mappings.some((item) => item.letter === letter)) {
    return { code: 85, text: "The local device name is already in use.", psText: `The local device name is already in use.` };
  }
  if (!hostOf(state, server)) return { code: 53, text: "The network path was not found.", psText: "The network path was not found" };
  if (!findShare(sharing, shareName)) return { code: 67, text: "The network name cannot be found.", psText: "The network name cannot be found" };
  return null;
}

function systemError(code: number, text: string) {
  return [`System error ${code} has occurred.`, "", text];
}

function netUse(state: MachineState, tokens: string[]): SharingResult {
  const sharing = state.sharing!;
  const switches = tokens.filter((token) => token.startsWith("/"));
  const words = tokens.filter((token) => !token.startsWith("/") && token !== ",");
  const has = (name: string) => switches.some((item) => item.toLowerCase() === `/${name}`);
  const persistent = switches.find((item) => item.toLowerCase().startsWith("/persistent:"))?.slice(12).toLowerCase();
  if (words.length === 0) {
    if (sharing.mappings.length === 0) return { state, lines: ["New connections will be remembered.", "", "There are no entries in the list."] };
    const rows = sharing.mappings.map((item) => `OK           ${padRight(`${item.letter}:`, 10)}${padRight(item.remote, 26)}Microsoft Windows Network`);
    return { state, lines: ["New connections will be remembered.", "", "", "Status       Local     Remote                    Network", "", "-------------------------------------------------------------------------------", ...rows, PRINTER_DONE] };
  }
  const local = /^[A-Za-z]:$/.test(words[0]) ? words[0].toUpperCase().slice(0, 1) : null;
  if (has("delete")) {
    if (!local) return { state, lines: ["The syntax of this command is:", "", "NET USE [devicename | *] [\\\\computername\\sharename[\\volume] [password | *]] [/DELETE]"] };
    if (!sharing.mappings.some((item) => item.letter === local)) return { state, lines: systemError(2250, "The network connection could not be found.") };
    const { next, sharing: draft } = clone(state);
    draft.mappings = draft.mappings.filter((item) => item.letter !== local);
    return { state: next, lines: [`${local}: was deleted successfully.`, ""] };
  }
  const remoteWord = words.find((word) => word.startsWith("\\\\"));
  const unc = remoteWord ? splitUnc(remoteWord) : null;
  if (!local || !unc) return { state, lines: ["The syntax of this command is:", "", "NET USE [devicename | *] [\\\\computername\\sharename[\\volume] [password | *]] [/DELETE]"] };
  const problem = connectProblem(state, unc.server, unc.share, local);
  if (problem) return { state, lines: systemError(problem.code, problem.text) };
  const { next, sharing: draft } = clone(state);
  draft.mappings.push({ letter: local, remote: `\\\\${state.hostname}\\${findShare(sharing, unc.share)!.name}`, persistent: persistent !== "no" });
  return { state: next, lines: [PRINTER_DONE, ""] };
}

function netShare(state: MachineState, tokens: string[], cwd: string): SharingResult {
  const sharing = state.sharing!;
  // The tokenizer splits "/grant:Marketing,CHANGE" at the comma; put the pieces of each switch back together.
  const words: string[] = [];
  for (const token of tokens) {
    if (token === "," && words.length) words[words.length - 1] += ",";
    else if (words.length && words[words.length - 1].endsWith(",")) words[words.length - 1] += token;
    else words.push(token);
  }
  const switches = words.filter((word) => word.startsWith("/"));
  const plain = words.filter((word) => !word.startsWith("/"));
  const grants = switches.filter((item) => item.toLowerCase().startsWith("/grant:"));
  const remark = switches.find((item) => item.toLowerCase().startsWith("/remark:"))?.slice(8) ?? "";
  if (plain.length === 0) {
    const all = [...specialShares(state), ...sharing.shares.map((share) => ({ name: share.name, path: share.path, description: share.description }))];
    const rows = all.map((item) => `${padRight(item.name, 13)}${padRight(item.path, 32)}${item.description}`.trimEnd());
    return { state, lines: ["", "Share name   Resource                        Remark", "", "-------------------------------------------------------------------------------", ...rows, PRINTER_DONE, ""] };
  }
  if (switches.some((item) => item.toLowerCase() === "/delete")) {
    const target = findShare(sharing, plain[0]);
    if (!target) return { state, lines: systemError(2310, "This shared resource does not exist.") };
    const { next, sharing: draft } = clone(state);
    draft.shares = draft.shares.filter((item) => !eq(item.name, target.name));
    return { state: next, lines: [`${target.name} was deleted successfully.`, ""] };
  }
  const equals = plain[0].indexOf("=");
  if (equals < 0) {
    const share = findShare(sharing, plain[0]);
    if (!share) return { state, lines: systemError(2310, "This shared resource does not exist.") };
    const permission = share.access.map((entry) => `${entry.account}, ${entry.right === "Full" ? "FULL" : entry.right.toUpperCase()}`);
    return { state, lines: ["Share name        " + share.name, "Path              " + share.path, "Remark            " + share.description, "Maximum users     No limit", "Users             ", "Caching           Manual caching of documents", "Permission        " + (permission[0] ?? ""), ...permission.slice(1).map((line) => `                  ${line}`), "", PRINTER_DONE, ""] };
  }
  const name = plain[0].slice(0, equals);
  const path = plain[0].slice(equals + 1) || plain[1] || "";
  const lists: AccessLists = { full: [], change: [], read: [] };
  for (const item of grants) {
    const [account, right = "READ"] = item.slice(7).split(",");
    const key = right.toUpperCase() === "FULL" ? "full" : right.toUpperCase() === "CHANGE" ? "change" : right.toUpperCase() === "READ" ? "read" : null;
    if (!key || !account) return { state, lines: ["The syntax of this command is:", "", "NET SHARE sharename=drive:path [/GRANT:user,[READ | CHANGE | FULL]] [/REMARK:\"text\"]"] };
    lists[key].push(account);
  }
  return createShare(state, name, normalizePath(path, cwd), remark, lists, (text) => ({ state, lines: [text === NOT_MAPPED ? "The account name is not valid." : text, ""] }), (next) => ({ state: next, lines: [`${name} was shared successfully.`, ""] }));
}

const PATH_COMMANDS = new Set(["dir", "ls", "gci", "get-childitem", "cd", "sl", "set-location", "test-path", "get-content", "gc", "type", "cat", "copy", "cp", "copy-item", "new-item", "ni", "set-content", "add-content"]);

// A UNC path or a mapped drive letter points at the folder the share exposes. The file system only knows local paths,
// so commands that read or write files get the local path in its place.
export function rewriteSharePaths(state: MachineState, statement: string) {
  const sharing = state.sharing;
  if (!sharing) return statement;
  const tokens = tokenize(statement);
  if (!PATH_COMMANDS.has((tokens[0] ?? "").toLowerCase())) return statement;
  const local = (remote: string) => {
    const unc = splitUnc(remote);
    if (!unc || !hostOf(state, unc.server)) return null;
    const share = findShare(sharing, unc.share);
    return share ? share.path.replace(/\\$/, "") + unc.rest : null;
  };
  let changed = false;
  const rewritten = tokens.map((token, index) => {
    if (index === 0) return token;
    const direct = local(token);
    if (direct) {
      changed = true;
      return direct;
    }
    const drive = /^([A-Za-z]):(\\.*)?$/.exec(token);
    const mapped = drive ? sharing.mappings.find((item) => item.letter === drive[1].toUpperCase()) : null;
    const base = mapped ? local(mapped.remote) : null;
    if (base) {
      changed = true;
      return base + (drive![2] ?? "\\");
    }
    return token;
  });
  return changed ? rewritten.map((token, index) => (index > 0 && /\s/.test(token) ? `"${token}"` : token)).join(" ") : statement;
}
