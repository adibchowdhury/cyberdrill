import { applyFs, childrenOf, lookup, normalizePath, readContent } from "./fs";
import { computerOf, refresh, resolve, settingValue } from "./grouppolicy";
import { tokenize } from "./parse";
import type { BitlockerState, BlEscrow, BlLaptop, BlProtector, GpoSetting, MachineState } from "./types";

// BitLocker on a fleet of laptops. The admin works from the domain controller: Invoke-Command runs a script block on a laptop,
// where the BitLocker cmdlets and manage-bde act on that laptop's C: drive. Each laptop has its own TPM, volume and key
// protectors. The encryption method and the Active Directory backup come from the Group Policy the laptop has applied (the
// settings under HKLM\SOFTWARE\Policies\Microsoft\FVE), and recovery passwords escrowed to AD are listed by Get-ADObject.
// Only machines with state.bitlocker use it.

export type BitlockerResult = { state: MachineState; lines: string[] };

export const FVE_KEY = "HKLM\\SOFTWARE\\Policies\\Microsoft\\FVE";
export const LAPTOPS_OU = "OU=Laptops,OU=Harborline,DC=harborline,DC=local";
type Row = Record<string, string>;

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const padRight = (value: string, width: number) => value + " ".repeat(Math.max(0, width - value.length));
const unquote = (value: string) => value.trim().replace(/^["']|["']$/g, "");

export function dnOf(name: string) {
  return `CN=${name.toUpperCase()},${LAPTOPS_OU}`;
}

// ---------------------------------------------------------------- generated keys

function groupDigits(seed: number, index: number) {
  return String(((seed * 7919 + index * 104729 + seed * index * 31) % 90909) * 11).padStart(6, "0");
}

export function makePassword(seed: number) {
  return Array.from({ length: 8 }, (_, index) => groupDigits(seed, index + 1)).join("-");
}

export function makeId(seed: number) {
  const hex = (n: number, length: number) => ((n * 2654435761) >>> 0).toString(16).toUpperCase().padStart(8, "0").repeat(2).slice(0, length);
  return `{${hex(seed + 1, 8)}-${hex(seed + 2, 4)}-4${hex(seed + 3, 3)}-9${hex(seed + 4, 3)}-${hex(seed + 5, 12)}}`;
}

// ---------------------------------------------------------------- applied policy

// The BitLocker policy a laptop has applied: only once its last Group Policy refresh included every policy that sets FVE values.
export function appliedPolicy(state: MachineState, name: string): GpoSetting[] {
  const computer = computerOf(state, name);
  if (!state.gpo || !computer || !computer.snapshot) return [];
  const result = resolve(state, computer);
  const relevant = result.computer.filter((gpo) => gpo.settings.some((setting) => /\\FVE$/i.test(setting.key.replace(/\\+$/, ""))));
  if (relevant.length === 0 || !relevant.every((gpo) => computer.snapshot!.computer.includes(gpo.name))) return [];
  return result.settings.computer;
}

function policyNumber(settings: GpoSetting[], name: string) {
  const value = settingValue(settings, FVE_KEY, name);
  return value === undefined ? null : Number(value);
}

function policyMethod(settings: GpoSetting[]): "XtsAes128" | "XtsAes256" | null {
  const value = policyNumber(settings, "EncryptionMethodWithXtsOs");
  return value === 7 ? "XtsAes256" : value === 6 ? "XtsAes128" : null;
}

// ---------------------------------------------------------------- parsing helpers

function splitTop(text: string, separators: string[]) {
  const parts: string[] = [];
  let current = "";
  let quote = "";
  let depth = 0;
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = "";
      current += char;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === "{" || char === "(" || char === "[") depth += 1;
    else if ((char === "}" || char === ")" || char === "]") && depth > 0) depth -= 1;
    if (depth === 0 && separators.includes(char)) {
      if (current.trim()) parts.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function option(text: string, name: string) {
  const match = text.match(new RegExp(`(?:^|\\s)-${name}[:\\s]+("[^"]*"|'[^']*'|[^\\s|]+)`, "i"));
  return match ? unquote(match[1]) : undefined;
}

function hasSwitch(text: string, name: string) {
  return new RegExp(`(?:^|\\s)-${name}(?=\\s|$)`, "i").test(text);
}

function firstWord(text: string) {
  return (tokenize(text.trim())[0] ?? "").toLowerCase().replace(/\.exe$/, "");
}

export function isBitlockerStatement(state: MachineState, statement: string) {
  if (!state.bitlocker) return false;
  const text = statement.trim();
  const word = firstWord(text);
  if (word === "invoke-command" || word === "icm") return /-ComputerName|-cn\b/i.test(text);
  if (word === "get-adobject") return /msFVE-RecoveryInformation/i.test(text);
  if (/^\$[A-Za-z_]\w*\s*=\s*\(?\s*Get-ADComputer\b/i.test(text)) return /-SearchBase\s+\S*OU=Laptops|-Identity\s+['"]?(LAPTOP-\d+)/i.test(text) || /Get-ADComputer\s+['"]?LAPTOP-\d+/i.test(text);
  return false;
}

// ---------------------------------------------------------------- tables

function renderTable(rows: Row[], columns: string[]) {
  if (rows.length === 0) return [];
  const widths = columns.map((column) => Math.max(column.length, ...rows.map((row) => (row[column] ?? "").length)));
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join(" ").trimEnd();
  return ["", line(columns), line(columns.map((column) => "-".repeat(column.length))), ...rows.map((row) => line(columns.map((column) => row[column] ?? ""))), ""];
}

function renderList(rows: Row[], columns: string[]) {
  const width = Math.max(0, ...columns.map((column) => column.length));
  const lines: string[] = [];
  for (const row of rows) {
    lines.push("");
    for (const column of columns) lines.push(`${padRight(column, width)} : ${row[column] ?? ""}`);
  }
  if (rows.length) lines.push("");
  return lines;
}

function csvLines(rows: Row[], columns: string[]) {
  return [columns.map((column) => `"${column}"`).join(","), ...rows.map((row) => columns.map((column) => `"${(row[column] ?? "").replace(/"/g, '""')}"`).join(","))];
}

// ---------------------------------------------------------------- the laptops

function protectorRow(item: BlProtector): Row {
  return {
    KeyProtectorId: item.id,
    AutoUnlockProtector: "",
    KeyProtectorType: item.type === "TpmPin" ? "TpmPin" : item.type,
    KeyFileName: "",
    RecoveryPassword: item.password ?? "",
    KeyProtectorThumbprint: "",
  };
}

const VOLUME_COLUMNS = ["VolumeType", "MountPoint", "CapacityGB", "VolumeStatus", "EncryptionPercentage", "KeyProtector", "AutoUnlockEnabled", "ProtectionStatus"];
const PROTECTOR_COLUMNS = ["KeyProtectorId", "AutoUnlockProtector", "KeyProtectorType", "KeyFileName", "RecoveryPassword"];

function volumeRow(lap: BlLaptop): Row {
  const types = lap.protectors.map((item) => item.type);
  return {
    ComputerName: lap.name,
    MountPoint: "C:",
    EncryptionMethod: lap.method,
    VolumeType: "OperatingSystem",
    CapacityGB: "237.89",
    VolumeStatus: lap.status,
    EncryptionPercentage: lap.status === "FullyEncrypted" ? "100" : "0",
    WipePercentage: "0",
    LockStatus: "Unlocked",
    AutoUnlockEnabled: "",
    ProtectionStatus: lap.protection,
    KeyProtector: `{${types.join(", ")}}`,
  };
}

const ALL_VOLUME_COLUMNS = ["ComputerName", "MountPoint", "EncryptionMethod", "AutoUnlockEnabled", "AutoUnlockKeyStored", "MetadataVersion", "VolumeStatus", "ProtectionStatus", "LockStatus", "EncryptionPercentage", "WipePercentage", "VolumeType", "CapacityGB", "KeyProtector"];

function describeProtector(item: BlProtector) {
  return item.type === "RecoveryPassword" ? "Numerical Password" : item.type === "TpmPin" ? "TPM And PIN" : "TPM";
}

// ---------------------------------------------------------------- the pipeline on a laptop

type Output = { rows?: Row[]; columns?: string[]; mode?: "table" | "list"; values?: string[]; lines?: string[]; extra?: string[] };
type Vars = Record<string, { kind: "secure" } | { kind: "values"; values: string[] } | { kind: "protectors"; rows: Row[] }>;

function whereMatches(row: Row, stage: string) {
  const text = stage.replace(/^\S+\s*/, "").replace(/^\{\s*|\s*\}$/g, "").replace(/\$_\./g, "");
  const match = text.match(/^(\w+)\s+-(eq|ne|like|notlike|match|notmatch|ceq|cne|contains)\s+(.+)$/i);
  if (!match) return null;
  const left = row[Object.keys(row).find((key) => eq(key, match[1])) ?? match[1]] ?? "";
  const right = unquote(match[3]);
  switch (match[2].toLowerCase()) {
    case "eq":
    case "ceq":
      return eq(left, right);
    case "ne":
    case "cne":
      return !eq(left, right);
    case "like":
    case "notlike": {
      const test = new RegExp(`^${right.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`, "i").test(left);
      return match[2].toLowerCase() === "like" ? test : !test;
    }
    case "match":
      return new RegExp(right, "i").test(left);
    case "notmatch":
      return !new RegExp(right, "i").test(left);
    default:
      return left.toLowerCase().includes(right.toLowerCase());
  }
}

// Apply the pipeline stages after a command that produced rows: Where-Object, Select-Object, Sort-Object and the output stages.
function applyStages(rows: Row[], columns: string[], all: string[], mode: "table" | "list", stages: string[], lap: BlLaptop | null): Output | string {
  let list = rows.slice();
  let cols = columns;
  let shape = mode;
  const extra: string[] = [];
  for (const raw of stages) {
    const stage = raw.trim();
    const word = firstWord(stage);
    const rest = stage.replace(/^\S+\s*/, "");
    if (["where-object", "where", "?"].includes(word)) {
      const kept: Row[] = [];
      for (const row of list) {
        const result = whereMatches(row, stage);
        if (result === null) return `Where-Object : This simulation supports one comparison, such as Where-Object KeyProtectorType -eq 'RecoveryPassword'.`;
        if (result) kept.push(row);
      }
      list = kept;
    } else if (["select-object", "select"].includes(word)) {
      const expand = option(stage, "ExpandProperty");
      if (expand) {
        const column = [...all, ...Object.keys(list[0] ?? {})].find((item) => eq(item, expand));
        if (!column) return `Select-Object : Property "${expand}" cannot be found.`;
        return { values: list.map((row) => row[column] ?? "") };
      }
      const wanted: string[] = [];
      for (const part of splitTop(rest, [","])) {
        const calc = part.match(/^@\{\s*(?:n|name|label)\s*=\s*['"]?([\w ]+?)['"]?\s*;\s*(?:e|expression)\s*=\s*\{([^}]*)\}\s*\}$/i);
        if (calc) {
          wanted.push(calc[1]);
          for (const row of list) row[calc[1]] = /\$env:COMPUTERNAME/i.test(calc[2]) && lap ? lap.name : row[calc[1]] ?? "";
        } else wanted.push(...part.split(/\s+/).filter((item) => item && !item.startsWith("-")));
      }
      if (wanted.length) cols = wanted.includes("*") ? all : wanted.map((item) => [...all, ...Object.keys(list[0] ?? {})].find((column) => eq(column, item)) ?? item);
    } else if (["sort-object", "sort"].includes(word)) {
      const key = rest.split(/[\s,]+/).find((token) => token && !token.startsWith("-"));
      const column = key ? [...all, ...Object.keys(list[0] ?? {})].find((item) => eq(item, key)) : undefined;
      if (column) list = list.slice().sort((a, b) => (a[column] ?? "").localeCompare(b[column] ?? ""));
    } else if (["format-table", "ft"].includes(word)) {
      shape = "table";
      const wanted = rest.split(/[\s,]+/).filter((token) => token && !token.startsWith("-"));
      if (wanted.length) cols = wanted.map((item) => [...all, ...Object.keys(list[0] ?? {})].find((column) => eq(column, item)) ?? item);
    } else if (["format-list", "fl"].includes(word)) {
      shape = "list";
      const wanted = rest.split(/[\s,]+/).filter((token) => token && !token.startsWith("-"));
      if (wanted.length) cols = wanted.includes("*") ? all : wanted.map((item) => [...all, ...Object.keys(list[0] ?? {})].find((column) => eq(column, item)) ?? item);
    } else if (["out-file", "export-csv", "set-content", "out-host", "out-null", "out-default"].includes(word)) {
      extra.push(stage);
    } else {
      return `${stage.split(/\s/)[0]} : This pipeline stage is not supported here. Use Where-Object, Select-Object, Sort-Object, Format-Table, Format-List, Out-File or Export-Csv.`;
    }
  }
  return { rows: list, columns: cols, mode: shape, extra };
}

type Ctx = { state: MachineState; now: string; lap: BlLaptop; vars: Vars };

const bl = (ctx: Ctx) => ctx.state.bitlocker!;
const lapOf = (ctx: Ctx) => bl(ctx).laptops.find((item) => item.name === ctx.lap.name)!;

function nextSeed(ctx: Ctx) {
  const b = bl(ctx);
  b.next += 1;
  return b.next;
}

function escrow(ctx: Ctx, item: BlProtector) {
  const b = bl(ctx);
  if (item.type !== "RecoveryPassword" || !item.password) return;
  if (b.escrow.some((entry) => entry.id === item.id)) return;
  b.escrow.push({ computer: ctx.lap.name, id: item.id, password: item.password, created: ctx.now });
}

function tpmLines(lap: BlLaptop) {
  const yes = (value: boolean) => (value ? "True" : "False");
  return ["", `TpmPresent                : ${yes(lap.tpm)}`, `TpmReady                  : ${yes(lap.tpm)}`, `TpmEnabled                : ${yes(lap.tpm)}`, `TpmActivated              : ${yes(lap.tpm)}`, `TpmOwned                  : ${yes(lap.tpm)}`, `RestartPending            : False`, `ManufacturerIdTxt         : ${lap.tpm ? "STM" : ""}`, `ManufacturerVersion       : ${lap.tpm ? "2.0" : ""}`, ""];
}

function resolveIds(ctx: Ctx, raw: string): string[] {
  const text = raw.trim();
  const variable = text.match(/^\$([A-Za-z_]\w*)$/);
  if (variable) {
    const found = ctx.vars[variable[1].toLowerCase()];
    if (found && found.kind === "values") return found.values;
    return [];
  }
  return [unquote(text)];
}

function normalizeId(id: string) {
  const bare = id.replace(/[{}]/g, "").toUpperCase();
  return `{${bare}}`;
}

function method(text: string): "XtsAes128" | "XtsAes256" | null | undefined {
  const value = option(text, "EncryptionMethod");
  if (!value) return undefined;
  if (/^xtsaes128$/i.test(value)) return "XtsAes128";
  if (/^xtsaes256$/i.test(value)) return "XtsAes256";
  if (/^(aes128|aes256|hardwareencryption)$/i.test(value)) return null;
  return null;
}

function addProtectors(ctx: Ctx, text: string): string | null {
  const lap = lapOf(ctx);
  const word = firstWord(text);
  const label = word === "enable-bitlocker" ? "Enable-BitLocker" : "Add-BitLockerKeyProtector";
  const wantsTpm = hasSwitch(text, "TpmProtector");
  const wantsPin = hasSwitch(text, "TpmAndPinProtector");
  const wantsRecovery = hasSwitch(text, "RecoveryPasswordProtector");
  if ((wantsTpm || wantsPin) && !lap.tpm) return `${label} : A compatible Trusted Platform Module (TPM) Security Device cannot be found on this computer.`;
  if (wantsTpm && wantsPin) return `${label} : Parameter set cannot be resolved using the specified named parameters.`;
  if (wantsPin) {
    const pin = option(text, "Pin");
    const variable = pin?.match(/^\$([A-Za-z_]\w*)$/);
    if (!pin || !variable || ctx.vars[variable[1].toLowerCase()]?.kind !== "secure") return `${label} : Cannot bind argument to parameter 'Pin'. Make the PIN a secure string first: $pin = ConvertTo-SecureString "123456" -AsPlainText -Force.`;
    lap.protectors = lap.protectors.filter((item) => item.type !== "Tpm" && item.type !== "TpmPin");
    lap.protectors.push({ id: makeId(nextSeed(ctx)), type: "TpmPin" });
  } else if (wantsTpm) {
    if (lap.protectors.some((item) => item.type === "Tpm" || item.type === "TpmPin")) return `${label} : The volume already has a TPM-based key protector. Remove it first, or keep it.`;
    lap.protectors.push({ id: makeId(nextSeed(ctx)), type: "Tpm" });
  }
  if (wantsRecovery) {
    const seed = nextSeed(ctx);
    const added: BlProtector = { id: makeId(seed), type: "RecoveryPassword", password: makePassword(seed) };
    lap.protectors.push(added);
    const settings = appliedPolicy(ctx.state, lap.name);
    if (policyNumber(settings, "OSActiveDirectoryBackup") === 1 || policyNumber(settings, "OSRequireActiveDirectoryBackup") === 1) escrow(ctx, added);
  }
  return null;
}

function volumeOrError(ctx: Ctx, text: string, label: string): string | null {
  const mount = option(text, "MountPoint");
  if (!mount) return `${label} : Cannot process command because of one or more missing mandatory parameters: MountPoint.`;
  if (!/^c:?\\?$/i.test(mount)) return `${label} : The volume ${mount} was not found on ${ctx.lap.name}. Only C: is present on this laptop.`;
  return null;
}

// Run one statement on the laptop. Returns output, or an error string.
function runOnLaptop(ctx: Ctx, statement: string): Output | string {
  const lap = () => lapOf(ctx);
  const stages = splitTop(statement, ["|"]);
  const text = stages[0];
  const pipes = stages.slice(1);
  const word = firstWord(text);

  const assign = text.match(/^\$([A-Za-z_]\w*)\s*=\s*([\s\S]+)$/);
  if (assign) {
    const name = assign[1].toLowerCase();
    const expression = assign[2].trim();
    if (/^(convertto-securestring|read-host)\b/i.test(expression)) {
      ctx.vars[name] = { kind: "secure" };
      return {};
    }
    const result = runOnLaptop(ctx, [expression, ...pipes].join(" | "));
    if (typeof result === "string") return result;
    if (result.values) ctx.vars[name] = { kind: "values", values: result.values };
    else if (result.rows) ctx.vars[name] = { kind: "protectors", rows: result.rows };
    return {};
  }

  const table = (rows: Row[], columns: string[], all: string[], mode: "table" | "list"): Output | string => {
    const done = applyStages(rows, columns, all, mode, pipes, lap());
    return done;
  };

  // (Get-BitLockerVolume -MountPoint C:).Property
  const member = text.match(/^\(\s*Get-BitLockerVolume\b([^)]*)\)\.(\w+)(?:\[(\d+)\])?\s*$/i);
  if (member) {
    const problem = /-MountPoint/i.test(member[1]) ? volumeOrError(ctx, member[1], "Get-BitLockerVolume") : null;
    if (problem) return problem;
    const row = volumeRow(lap());
    if (eq(member[2], "KeyProtector")) {
      let rows = lap().protectors.map(protectorRow);
      if (member[3] !== undefined) rows = rows.slice(Number(member[3]), Number(member[3]) + 1);
      return table(rows, PROTECTOR_COLUMNS, PROTECTOR_COLUMNS, "list");
    }
    const key = Object.keys(row).find((item) => eq(item, member[2]));
    if (!key) return `The property '${member[2]}' cannot be found on this object.`;
    return { values: [row[key]] };
  }

  switch (word) {
    case "get-bitlockervolume": {
      if (/-MountPoint/i.test(text)) {
        const problem = volumeOrError(ctx, text, "Get-BitLockerVolume");
        if (problem) return problem;
      }
      return table([volumeRow(lap())], VOLUME_COLUMNS, ALL_VOLUME_COLUMNS, "table");
    }
    case "get-tpm":
      return { lines: tpmLines(lap()) };
    case "gpupdate": {
      ctx.state = refresh(ctx.state, ctx.lap.name, ctx.now);
      return { lines: ["Updating policy...", "", "Computer Policy update has completed successfully.", "User Policy update has completed successfully.", ""] };
    }
    case "enable-bitlocker": {
      const problem = volumeOrError(ctx, text, "Enable-BitLocker");
      if (problem) return problem;
      if (lap().status === "FullyEncrypted") return "Enable-BitLocker : The volume C: is already encrypted. Use Disable-BitLocker to decrypt it before choosing a different method.";
      const settings = appliedPolicy(ctx.state, ctx.lap.name);
      const policy = policyMethod(settings);
      const asked = method(text);
      if (asked === null) return "Enable-BitLocker : Cannot bind argument to parameter 'EncryptionMethod'. Use XtsAes128 or XtsAes256.";
      if (policy && asked && asked !== policy) return `Enable-BitLocker : The encryption method ${asked} conflicts with the Group Policy setting, which requires ${policy}.`;
      const chosen = asked ?? policy ?? "XtsAes128";
      if (!hasSwitch(text, "TpmProtector") && !hasSwitch(text, "TpmAndPinProtector") && !hasSwitch(text, "RecoveryPasswordProtector")) return "Enable-BitLocker : Specify a key protector, such as -TpmProtector or -RecoveryPasswordProtector.";
      if (policyNumber(settings, "OSRequireActiveDirectoryBackup") === 1 && !hasSwitch(text, "RecoveryPasswordProtector")) return "Enable-BitLocker : Group Policy requires the recovery information to be saved to AD DS before BitLocker is turned on. Add -RecoveryPasswordProtector.";
      const failed = addProtectors(ctx, text);
      if (failed) return failed;
      const current = lap();
      current.status = "FullyEncrypted";
      current.method = chosen;
      current.usedSpaceOnly = hasSwitch(text, "UsedSpaceOnly");
      current.protection = "On";
      return table([volumeRow(current)], VOLUME_COLUMNS, ALL_VOLUME_COLUMNS, "table");
    }
    case "add-bitlockerkeyprotector": {
      const problem = volumeOrError(ctx, text, "Add-BitLockerKeyProtector");
      if (problem) return problem;
      if (!hasSwitch(text, "TpmProtector") && !hasSwitch(text, "TpmAndPinProtector") && !hasSwitch(text, "RecoveryPasswordProtector")) return "Add-BitLockerKeyProtector : Specify a key protector, such as -RecoveryPasswordProtector.";
      const failed = addProtectors(ctx, text);
      if (failed) return failed;
      return table([{ ...volumeRow(lap()) }], VOLUME_COLUMNS, ALL_VOLUME_COLUMNS, "table");
    }
    case "remove-bitlockerkeyprotector": {
      const problem = volumeOrError(ctx, text, "Remove-BitLockerKeyProtector");
      if (problem) return problem;
      const raw = option(text, "KeyProtectorId");
      if (!raw) return "Remove-BitLockerKeyProtector : Cannot process command because of one or more missing mandatory parameters: KeyProtectorId.";
      const ids = resolveIds(ctx, raw).map(normalizeId);
      const found = lap().protectors.filter((item) => ids.includes(item.id));
      if (found.length === 0) return "Remove-BitLockerKeyProtector : The key protector specified was not found on the volume. List them with (Get-BitLockerVolume -MountPoint C:).KeyProtector.";
      lap().protectors = lap().protectors.filter((item) => !ids.includes(item.id));
      return table([volumeRow(lap())], VOLUME_COLUMNS, ALL_VOLUME_COLUMNS, "table");
    }
    case "backup-bitlockerkeyprotector": {
      const problem = volumeOrError(ctx, text, "Backup-BitLockerKeyProtector");
      if (problem) return problem;
      const raw = option(text, "KeyProtectorId");
      if (!raw) return "Backup-BitLockerKeyProtector : Cannot process command because of one or more missing mandatory parameters: KeyProtectorId.";
      const id = normalizeId(resolveIds(ctx, raw)[0] ?? "");
      const found = lap().protectors.find((item) => item.id === id);
      if (!found) return "Backup-BitLockerKeyProtector : The key protector specified was not found on the volume.";
      if (found.type !== "RecoveryPassword") return "Backup-BitLockerKeyProtector : Only a recovery password protector can be backed up to Active Directory.";
      escrow(ctx, found);
      return {};
    }
    case "disable-bitlocker": {
      const problem = volumeOrError(ctx, text, "Disable-BitLocker");
      if (problem) return problem;
      const current = lap();
      current.status = "FullyDecrypted";
      current.method = "None";
      current.usedSpaceOnly = false;
      current.protection = "Off";
      current.protectors = [];
      return table([volumeRow(current)], VOLUME_COLUMNS, ALL_VOLUME_COLUMNS, "table");
    }
    case "suspend-bitlocker":
    case "resume-bitlocker": {
      const label = word === "suspend-bitlocker" ? "Suspend-BitLocker" : "Resume-BitLocker";
      const problem = volumeOrError(ctx, text, label);
      if (problem) return problem;
      if (lap().status !== "FullyEncrypted") return `${label} : The volume C: is not encrypted, so there is no protection to ${word === "suspend-bitlocker" ? "suspend" : "resume"}.`;
      lap().protection = word === "suspend-bitlocker" ? "Off" : "On";
      return table([volumeRow(lap())], VOLUME_COLUMNS, ALL_VOLUME_COLUMNS, "table");
    }
    case "manage-bde":
      return manageBde(ctx, text);
    default:
      return `${tokenize(text)[0] ?? text} : The term '${tokenize(text)[0] ?? text}' is not recognized as the name of a cmdlet, function, script file, or operable program here. This simulation supports the BitLocker cmdlets, manage-bde, Get-Tpm and gpupdate.`;
  }
}

function manageBde(ctx: Ctx, text: string): Output | string {
  const lap = lapOf(ctx);
  const tokens = tokenize(text).slice(1).map((token) => token.toLowerCase());
  const raw = tokenize(text).slice(1);
  const header = ["BitLocker Drive Encryption: Configuration Tool version 10.0.26100", "Copyright (C) 2013 Microsoft Corporation. All rights reserved.", ""];
  const drive = raw.find((token) => /^[a-z]:$/i.test(token));
  const flag = (name: string) => tokens.includes(name);
  if (flag("-status")) {
    const conversion = lap.status === "FullyEncrypted" ? "Fully Encrypted" : "Fully Decrypted";
    return {
      lines: [
        ...header,
        "Disk volumes that can be protected with",
        "BitLocker Drive Encryption:",
        "Volume C: [Windows]",
        "[OS Volume]",
        "",
        "    Size:                 237.89 GB",
        "    BitLocker Version:    2.0",
        `    Conversion Status:    ${conversion}`,
        `    Percentage Encrypted: ${lap.status === "FullyEncrypted" ? "100.0%" : "0.0%"}`,
        `    Encryption Method:    ${lap.method === "None" ? "None" : lap.method === "XtsAes256" ? "XTS-AES 256" : "XTS-AES 128"}`,
        `    Protection Status:    Protection ${lap.protection}`,
        "    Lock Status:          Unlocked",
        "    Identification Field: Unknown",
        `    Key Protectors:       ${lap.protectors.length ? "" : "None Found"}`,
        ...lap.protectors.map((item) => `        ${describeProtector(item)}`),
        "",
      ],
    };
  }
  if (flag("-protectors")) {
    if (!drive || !/^c:$/i.test(drive)) return "ERROR: Volume not found. Use C: with manage-bde -protectors.";
    if (flag("-get")) {
      const lines = [...header, "Volume C: [Windows]", "All Key Protectors", ""];
      if (lap.protectors.length === 0) lines.push("    None Found", "");
      for (const item of lap.protectors) {
        lines.push(`    ${describeProtector(item)}:`, `      ID: ${item.id}`);
        if (item.password) lines.push("      Password:", `        ${item.password}`);
        lines.push("");
      }
      return { lines };
    }
    if (flag("-delete")) {
      const typeIndex = tokens.indexOf("-type");
      const idIndex = tokens.indexOf("-id");
      let removed: BlProtector[] = [];
      if (typeIndex >= 0) {
        const wanted = tokens[typeIndex + 1] ?? "";
        const type = wanted === "recoverypassword" ? "RecoveryPassword" : wanted === "tpm" ? "Tpm" : wanted === "tpmandpin" ? "TpmPin" : "";
        if (!type) return "ERROR: An invalid protector type was specified. Use RecoveryPassword, TPM or TPMAndPIN.";
        removed = lap.protectors.filter((item) => item.type === type);
        lap.protectors = lap.protectors.filter((item) => item.type !== type);
      } else if (idIndex >= 0) {
        const id = normalizeId(raw[idIndex + 1] ?? "");
        removed = lap.protectors.filter((item) => item.id === id);
        lap.protectors = lap.protectors.filter((item) => item.id !== id);
      } else return "ERROR: Specify -type or -id with -delete.";
      if (removed.length === 0) return "ERROR: No key protector of that type or ID was found on the volume.";
      return { lines: [...header, `Key protector(s) deleted for volume C:`, ""] };
    }
    if (flag("-add")) {
      if (flag("-recoverypassword")) {
        const seed = nextSeed(ctx);
        const added: BlProtector = { id: makeId(seed), type: "RecoveryPassword", password: makePassword(seed) };
        lap.protectors.push(added);
        const settings = appliedPolicy(ctx.state, lap.name);
        const saved = policyNumber(settings, "OSActiveDirectoryBackup") === 1 || policyNumber(settings, "OSRequireActiveDirectoryBackup") === 1;
        if (saved) escrow(ctx, added);
        return { lines: [...header, "Key Protectors Added:", "", "    Numerical Password:", `      ID: ${added.id}`, "      Password:", `        ${added.password}`, "", saved ? "Recovery information was saved to Active Directory." : ""].filter((line, index, all) => line !== "" || all[index - 1] !== "") };
      }
      if (flag("-tpm")) {
        if (!lap.tpm) return "ERROR: A compatible Trusted Platform Module (TPM) Security Device cannot be found on this computer.";
        if (lap.protectors.some((item) => item.type === "Tpm" || item.type === "TpmPin")) return "ERROR: The volume already has a TPM-based key protector.";
        const added: BlProtector = { id: makeId(nextSeed(ctx)), type: "Tpm" };
        lap.protectors.push(added);
        return { lines: [...header, "Key Protectors Added:", "", "    TPM:", `      ID: ${added.id}`, ""] };
      }
      return "ERROR: Specify -RecoveryPassword or -TPM with -add.";
    }
    if (flag("-adbackup")) {
      const idIndex = tokens.indexOf("-id");
      const id = normalizeId(raw[idIndex + 1] ?? "");
      const found = lap.protectors.find((item) => item.id === id && item.type === "RecoveryPassword");
      if (!found) return "ERROR: The key protector ID does not match a recovery password on this volume.";
      escrow(ctx, found);
      return { lines: [...header, "Recovery information was successfully backed up to Active Directory.", ""] };
    }
  }
  return "ERROR: This simulation supports manage-bde -status and manage-bde -protectors with -get, -add, -delete and -adbackup.";
}

// ---------------------------------------------------------------- Invoke-Command and the domain side

export function laptopOf(state: MachineState, name: string) {
  return state.bitlocker?.laptops.find((item) => eq(item.name, name)) ?? null;
}

// The laptop is on the network, unless it is sitting on the recovery screen waiting for its key. The help desk "types" the key
// by saving the 48 digits in a reply file in C:\HelpDesk; the key with the ID shown on the screen must be there, and not the others.
export function reachable(state: MachineState, lap: BlLaptop) {
  if (lap.recoveryId === null) return true;
  const wanted = lap.protectors.find((item) => item.type === "RecoveryPassword" && item.id.replace(/[{}]/g, "").toUpperCase().startsWith(lap.recoveryId!.toUpperCase()));
  const folder = lookup(state.fs, "C:\\HelpDesk").node;
  if (!wanted?.password || !folder || folder.type !== "directory") return false;
  const others = (state.bitlocker?.escrow ?? []).filter((entry) => entry.computer === lap.name && entry.password !== wanted.password).map((entry) => entry.password);
  return childrenOf(state.fs, folder).some((node) => {
    if (node.type !== "file" || /^call-note/i.test(node.name)) return false;
    const text = (readContent(node) ?? []).join("\n");
    return text.includes(wanted.password!) && !others.some((password) => text.includes(password));
  });
}

function computersOf(state: MachineState, raw: string): string[] {
  const names: string[] = [];
  for (const part of splitTop(raw, [","])) {
    const variable = part.match(/^\$([A-Za-z_]\w*)$/);
    if (variable) {
      const found = state.bitlocker!.vars[variable[1].toLowerCase()];
      if (found) names.push(...found.names);
      continue;
    }
    names.push(unquote(part).toUpperCase());
  }
  return names;
}

function unreachable(name: string) {
  return `[${name}] Connecting to remote server ${name} failed with the following error message : WinRM cannot complete the operation. Verify that the specified computer name is valid, that the computer is accessible over the network, and that a firewall exception for the WinRM service is enabled and allows access from this computer.`;
}

function invoke(state: MachineState, text: string, now: string, cwd: string): BitlockerResult {
  const fail = (message: string): BitlockerResult => ({ state, lines: [message] });
  const assign = text.match(/^\$([A-Za-z_]\w*)\s*=\s*([\s\S]+)$/);
  const body = assign ? assign[2].trim() : text;
  const open = body.indexOf("{");
  if (open < 0) return fail("Invoke-Command : Parameter set cannot be resolved using the specified named parameters. One or more parameters issued cannot be used together or an insufficient number of parameters were provided.");
  let depth = 0;
  let close = -1;
  let quote = "";
  for (let index = open; index < body.length; index += 1) {
    const char = body[index];
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === '"' || char === "'") quote = char;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        close = index;
        break;
      }
    }
  }
  if (close < 0) return fail("Invoke-Command : Missing closing '}' in statement block or type definition.");
  const before = body.slice(0, open);
  const block = body.slice(open + 1, close).trim();
  const after = body.slice(close + 1).trim();
  const names = before.match(/-(?:ComputerName|cn)\s+((?:'[^']*'|"[^"]*"|\$[A-Za-z_]\w*|[^\s,-][^\s,]*)(?:\s*,\s*(?:'[^']*'|"[^"]*"|\$[A-Za-z_]\w*|[^\s,-][^\s,]*))*)/i);
  if (!names) return fail("Invoke-Command : Parameter set cannot be resolved using the specified named parameters. One or more parameters issued cannot be used together or an insufficient number of parameters were provided.");
  const quiet = /-ErrorAction\s+SilentlyContinue/i.test(before + " " + after);
  const pipes = splitTop(after.replace(/-ErrorAction\s+\w+/i, ""), ["|"]);
  const computers = computersOf(state, names[1]);
  let current = structuredClone(state);
  const lines: string[] = [];
  const rows: Row[] = [];
  let columns: string[] = [];
  let all: string[] = [];
  let mode: "table" | "list" = "table";
  const statements = splitTop(block, [";", "\n"]);
  for (const computer of computers) {
    const lap = laptopOf(current, computer);
    if (!lap || !reachable(current, lap)) {
      if (!quiet) lines.push(unreachable(computer));
      continue;
    }
    if (lap.recoveryId !== null) {
      const stored = laptopOf(current, computer)!;
      stored.recoveryId = null;
      lap.recoveryId = null;
    }
    const ctx: Ctx = { state: current, now, lap, vars: {} };
    for (const statement of statements) {
      const result = runOnLaptop(ctx, statement);
      if (typeof result === "string") {
        if (!quiet) lines.push(`${result}`);
        break;
      }
      if (result.lines) lines.push(...result.lines);
      if (result.values) lines.push(...result.values);
      if (result.rows) {
        for (const row of result.rows) rows.push({ ...row, PSComputerName: lap.name });
        columns = result.columns ?? columns;
        mode = result.mode ?? mode;
        all = [...new Set([...all, ...Object.keys(result.rows[0] ?? {})])];
      }
      if (result.rows && result.extra?.length) pipes.unshift(...result.extra);
    }
    current = ctx.state;
  }
  if (rows.length === 0 && pipes.length === 0) return { state: current, lines };
  const named = columns.some((column) => /^(computer|computername|pscomputername)$/i.test(column));
  const done = applyStages(rows, named ? columns : ["PSComputerName", ...columns], [...all, "PSComputerName"], mode, pipes.filter((item) => !/^(out-file|export-csv|set-content|out-host|out-null)\b/i.test(item)), null);
  if (typeof done === "string") return { state: current, lines: [...lines, done] };
  const cols = done.columns ?? columns;
  const shown = done.values ? done.values : (done.mode === "list" ? renderList(done.rows ?? [], cols) : renderTable(done.rows ?? [], cols));
  const writer = pipes.find((item) => /^(out-file|export-csv|set-content)\b/i.test(item));
  if (writer) {
    const target = option(writer, "FilePath") ?? option(writer, "Path") ?? tokenize(writer).slice(1).find((token) => !token.startsWith("-"));
    if (!target) return { state: current, lines: [...lines, `${firstWord(writer)} : Cannot bind argument to parameter 'Path' because it is null.`] };
    const content = /^export-csv\b/i.test(writer) ? csvLines(done.rows ?? [], cols).join("\n") : [...lines, ...shown].filter((line, index, list) => line !== "" || (index > 0 && index < list.length - 1)).join("\n");
    const written = applyFs(current, { type: "fs.write", path: unquote(target), cwd, content, append: hasSwitch(writer, "Append") }, now);
    if (written.error) return { state: current, lines: [`${firstWord(writer)} : Could not find a part of the path '${normalizePath(unquote(target), cwd)}'.`] };
    return { state: written.state, lines: [] };
  }
  return { state: current, lines: [...lines, ...shown] };
}

function escrowRows(state: MachineState, searchBase: string | null): Row[] {
  const entries = state.bitlocker!.escrow.slice().sort((a, b) => a.created.localeCompare(b.created));
  const inScope = (entry: BlEscrow) => {
    if (!searchBase) return true;
    if (/^CN=/i.test(searchBase)) return eq(dnOf(entry.computer), searchBase);
    return eq(searchBase, LAPTOPS_OU) || eq(searchBase, "OU=Harborline,DC=harborline,DC=local") || eq(searchBase, "DC=harborline,DC=local");
  };
  return entries
    .filter(inScope)
    .map((entry) => ({
      DistinguishedName: `CN=${entry.created.replace(/\.\d+Z$/, "")}-06:00${entry.id},${dnOf(entry.computer)}`,
      Name: `${entry.created.replace(/\.\d+Z$/, "")}-06:00${entry.id}`,
      ObjectClass: "msFVE-RecoveryInformation",
      "msFVE-RecoveryPassword": entry.password,
    }));
}

export function bitlockerStatement(state: MachineState, statement: string, now: string, cwd = "C:\\"): BitlockerResult | null {
  if (!isBitlockerStatement(state, statement)) return null;
  const text = statement.trim();
  const word = firstWord(text);
  if (word === "invoke-command" || word === "icm" || /^\$[A-Za-z_]\w*\s*=\s*(invoke-command|icm)\b/i.test(text)) return invoke(state, text, now, cwd);

  const variable = text.match(/^\$([A-Za-z_]\w*)\s*=\s*\(?\s*Get-ADComputer\b([^)]*)\)?(\.Name)?\s*$/i);
  if (variable) {
    const next = structuredClone(state);
    const args = variable[2];
    const identity = option(args, "Identity") ?? (/-Filter/i.test(args) ? undefined : args.trim().split(/\s+/).find((token) => token && !token.startsWith("-")));
    if (identity) {
      const lap = laptopOf(next, unquote(identity));
      if (!lap) return { state, lines: [`Get-ADComputer : Cannot find an object with identity: '${unquote(identity)}' under: 'DC=harborline,DC=local'.`] };
      next.bitlocker!.vars[variable[1].toLowerCase()] = { kind: "computer", names: [lap.name] };
      return { state: next, lines: [] };
    }
    const base = option(args, "SearchBase");
    if (!/-Filter/i.test(args) || !base) return { state, lines: ["Get-ADComputer : Use -Identity <name>, or -Filter * with -SearchBase \"OU=Laptops,OU=Harborline,DC=harborline,DC=local\"."] };
    if (!eq(base, LAPTOPS_OU)) return { state, lines: [`Get-ADComputer : Directory object not found under '${base}'.`] };
    next.bitlocker!.vars[variable[1].toLowerCase()] = { kind: "computers", names: next.bitlocker!.laptops.map((item) => item.name) };
    return { state: next, lines: [] };
  }

  // Get-ADObject -Filter 'objectClass -eq "msFVE-RecoveryInformation"' -SearchBase <computer DN> -Properties msFVE-RecoveryPassword
  const stages = splitTop(text, ["|"]);
  const head = stages[0];
  let base = option(head, "SearchBase") ?? null;
  const reference = base?.match(/^\$([A-Za-z_]\w*)\.DistinguishedName$/i);
  if (reference) {
    const found = state.bitlocker!.vars[reference[1].toLowerCase()];
    if (!found || found.kind !== "computer") return { state, lines: [`Get-ADObject : Cannot bind argument to parameter 'SearchBase' because it is null. Assign the computer first: $${reference[1]} = Get-ADComputer -Identity LAPTOP-017.`] };
    base = dnOf(found.names[0]);
  }
  const rows = escrowRows(state, base);
  const properties = /-Properties/i.test(head);
  const columns = properties ? ["DistinguishedName", "Name", "ObjectClass", "msFVE-RecoveryPassword"] : ["DistinguishedName", "Name", "ObjectClass"];
  const all = ["DistinguishedName", "Name", "ObjectClass", "msFVE-RecoveryPassword"];
  const done = applyStages(rows, columns, all, "list", stages.slice(1), null);
  if (typeof done === "string") return { state, lines: [done] };
  if (done.values) return { state, lines: done.values };
  const cols = done.columns ?? columns;
  return { state, lines: done.mode === "table" ? renderTable(done.rows ?? [], cols) : renderList(done.rows ?? [], cols) };
}

export function emptyBitlocker(laptops: BlLaptop[], escrow: BitlockerState["escrow"] = [], next = 100): BitlockerState {
  return { laptops, escrow, vars: {}, next };
}
