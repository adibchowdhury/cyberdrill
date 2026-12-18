import { domainDn, objectsOf } from "./adadmin";
import { formatPsDate, missingParam } from "./format";
import { parseCommand, tokenize } from "./parse";
import type { Gpo, GpoComputer, GpoLink, GpoPermission, GpoSetting, GpoSnapshot, GpoState, MachineState } from "./types";

// Group Policy on a domain controller: creating and linking GPOs, registry-based policy and preference
// settings, security filtering, inheritance, and the policy that reaches each computer and its signed-in
// user (Invoke-GPUpdate, gpupdate, gpresult). Settings are registry values; the GPMC window is not simulated.

export type GpoResult = { state: MachineState; lines: string[] };

export const DEFAULT_GPO_TIME = "2026-12-16T08:00:00.000Z";
export const LOOPBACK_KEY = "HKLM\\Software\\Policies\\Microsoft\\Windows\\System";
const GPO_CMDLETS = new Set([
  "new-gpo",
  "get-gpo",
  "remove-gpo",
  "new-gplink",
  "set-gplink",
  "remove-gplink",
  "get-gpinheritance",
  "set-gpinheritance",
  "set-gpregistryvalue",
  "set-gpprefregistryvalue",
  "set-gppermission",
  "invoke-gpupdate",
]);
const NATIVE = new Set(["gpresult", "gpupdate"]);
const FORMAT_STAGE = /^\s*(format-table|ft|format-list|fl|out-host|out-string)\b/i;
const TYPES: Record<string, string> = { string: "String", expandstring: "ExpandString", binary: "Binary", dword: "DWord", multistring: "MultiString", qword: "QWord" };
const LEVELS: Record<string, GpoPermission["level"] | "None"> = {
  gpoapply: "GpoApply",
  gporead: "GpoRead",
  gpoedit: "GpoEdit",
  gpoeditdeletemodifysecurity: "GpoEditDeleteModifySecurity",
  none: "None",
};

function eq(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase();
}

function firstWord(statement: string) {
  return (tokenize(statement.trim())[0] ?? "").toLowerCase().replace(/\.exe$/, "");
}

export function isGroupPolicyStatement(state: MachineState, statement: string) {
  if (!state.gpo) return false;
  const first = firstWord(statement);
  return GPO_CMDLETS.has(first) || NATIVE.has(first);
}

function guid(seed: string) {
  let hash = 2166136261;
  const bytes: string[] = [];
  for (let index = 0; index < 16; index += 1) {
    for (const char of `${seed}:${index}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
    bytes.push((hash & 255).toString(16).padStart(2, "0"));
  }
  const text = bytes.join("");
  return `${text.slice(0, 8)}-${text.slice(8, 12)}-${text.slice(12, 16)}-${text.slice(16, 20)}-${text.slice(20, 32)}`;
}

export function newGpo(name: string, now: string, settings: GpoSetting[] = [], comment = ""): Gpo {
  return {
    name,
    id: guid(name),
    comment,
    created: now,
    modified: now,
    settings,
    permissions: [
      { trustee: "Authenticated Users", level: "GpoApply" },
      { trustee: "Domain Admins", level: "GpoEditDeleteModifySecurity" },
    ],
  };
}

// ---- registry keys ---------------------------------------------------------------------------------

function normalizeKey(raw: string) {
  const key = raw.trim().replace(/^registry::/i, "").replace(/\//g, "\\").replace(/\\+$/, "");
  const replaced = key.replace(/^hkey_local_machine\b/i, "HKLM").replace(/^hkey_current_user\b/i, "HKCU");
  return replaced.replace(/^hklm\b/i, "HKLM").replace(/^hkcu\b/i, "HKCU");
}

function sideOf(key: string): "computer" | "user" | null {
  if (/^HKLM(\\|$)/.test(key)) return "computer";
  if (/^HKCU(\\|$)/.test(key)) return "user";
  return null;
}

function sameKey(a: string, b: string) {
  return eq(normalizeKey(a), normalizeKey(b));
}

// ---- lookups ---------------------------------------------------------------------------------------

function gpoOf(gpo: GpoState, name: string) {
  return gpo.gpos.find((item) => eq(item.name, name));
}

function rootDn(state: MachineState) {
  return domainDn(state.directory?.forest?.name ?? state.domain);
}

function netbios(state: MachineState) {
  return state.directory?.forest?.netbios ?? state.domain.split(".")[0].toUpperCase();
}

function targetDn(state: MachineState, raw: string): string | null {
  const root = rootDn(state);
  if (eq(raw, root)) return root;
  const objects = state.directory?.objects;
  const found = objects?.ous.find((ou) => eq(ou, raw));
  return found ?? null;
}

function containerChain(dn: string) {
  const parts = dn.split(",").map((part) => part.trim());
  const dc = parts.filter((part) => /^DC=/i.test(part));
  const ous = parts.filter((part) => /^OU=/i.test(part));
  const chain = [dc.join(",")];
  for (let index = ous.length - 1; index >= 0; index -= 1) chain.push([...ous.slice(index), ...dc].join(","));
  return chain;
}

function containerName(state: MachineState, dn: string) {
  if (eq(dn, rootDn(state))) return state.directory?.forest?.name ?? state.domain;
  return dn.split(",")[0].replace(/^OU=/i, "");
}

function linksOf(gpo: GpoState, target: string) {
  return gpo.links.filter((link) => eq(link.target, target)).sort((a, b) => a.order - b.order);
}

function renumber(gpo: GpoState, target: string) {
  linksOf(gpo, target).forEach((link, index) => {
    link.order = index + 1;
  });
}

// ---- which GPOs reach an object -------------------------------------------------------------------

type Candidate = { gpo: string; enforced: boolean; depth: number; order: number };

// The GPOs that reach an object in its container chain, lowest precedence first (the last one wins).
function inherited(gpoState: GpoState, dn: string): Candidate[] {
  const chain = containerChain(dn);
  let list: Candidate[] = [];
  chain.forEach((container, depth) => {
    if (gpoState.blocked.some((item) => eq(item, container))) list = list.filter((item) => item.enforced);
    for (const link of linksOf(gpoState, container).reverse()) {
      if (!link.enabled) continue;
      list.push({ gpo: link.gpo, enforced: link.enforced, depth, order: link.order });
    }
  });
  const normal = list.filter((item) => !item.enforced);
  const enforced = list.filter((item) => item.enforced).sort((a, b) => b.depth - a.depth || b.order - a.order);
  return [...normal, ...enforced];
}

function userGroups(state: MachineState, sam: string) {
  const user = state.directory?.objects ? objectsOf(state).users.find((item) => eq(item.sam, sam)) : undefined;
  return ["Everyone", "Authenticated Users", "Domain Users", ...(user?.memberOf ?? [])];
}

function computerGroups() {
  return ["Everyone", "Authenticated Users", "Domain Computers"];
}

function applies(gpo: Gpo, groups: string[]) {
  return gpo.permissions.some((permission) => permission.level === "GpoApply" && groups.some((group) => eq(group, permission.trustee)));
}

type Resolved = {
  computer: Gpo[];
  user: Gpo[];
  filteredComputer: string[];
  filteredUser: string[];
  settings: { computer: GpoSetting[]; user: GpoSetting[] };
};

function userDnOf(state: MachineState, sam: string) {
  const user = objectsOf(state).users.find((item) => eq(item.sam, sam));
  return user ? user.parent : null;
}

// What Group Policy would give a computer and the user signed in to it right now.
export function resolve(state: MachineState, computer: GpoComputer): Resolved {
  const gpoState = state.gpo!;
  const sides = (candidates: Candidate[], groups: string[], side: "computer" | "user") => {
    const kept: Gpo[] = [];
    const filtered: string[] = [];
    for (const candidate of candidates) {
      const gpo = gpoOf(gpoState, candidate.gpo);
      if (!gpo || !gpo.settings.some((setting) => setting.side === side)) continue;
      if (applies(gpo, groups)) kept.push(gpo);
      else filtered.push(gpo.name);
    }
    return { kept, filtered };
  };
  const computerSide = sides(inherited(gpoState, computer.dn), computerGroups(), "computer");
  const settingsOf = (gpos: Gpo[], side: "computer" | "user") => gpos.flatMap((gpo) => gpo.settings.filter((setting) => setting.side === side));
  const computerSettings = effective(settingsOf(computerSide.kept, "computer"));
  const mode = Number(computerSettings.find((setting) => sameKey(setting.key, LOOPBACK_KEY) && eq(setting.name, "UserPolicyMode"))?.value ?? 0);
  const userParent = userDnOf(state, computer.user);
  const own = userParent ? inherited(gpoState, userParent) : [];
  const groups = userGroups(state, computer.user);
  let candidates = own;
  if (mode === 1) candidates = [...own, ...inherited(gpoState, computer.dn).filter((item) => !item.enforced), ...inherited(gpoState, computer.dn).filter((item) => item.enforced)];
  if (mode === 2) candidates = inherited(gpoState, computer.dn);
  // A GPO that reaches the user by both routes is processed once, at its later (higher precedence) position.
  candidates = candidates.filter((item, index) => candidates.findLastIndex((other) => other.gpo === item.gpo) === index);
  const userSide = sides(candidates, groups, "user");
  return {
    computer: computerSide.kept,
    user: userSide.kept,
    filteredComputer: computerSide.filtered,
    filteredUser: userSide.filtered,
    settings: { computer: computerSettings, user: effective(settingsOf(userSide.kept, "user")) },
  };
}

// Later settings replace earlier ones for the same key and value name.
function effective(settings: GpoSetting[]) {
  const map = new Map<string, GpoSetting>();
  for (const setting of settings) map.set(`${setting.kind}|${normalizeKey(setting.key).toLowerCase()}|${setting.name.toLowerCase()}`, setting);
  return [...map.values()];
}

function listNames(list: Gpo[]) {
  // gpresult lists the winning GPO first.
  return list.map((gpo) => gpo.name).reverse();
}

export function refresh(state: MachineState, computerName: string, now: string, target: "both" | "computer" | "user" = "both"): MachineState {
  const next = structuredClone(state);
  const computer = next.gpo!.computers.find((item) => eq(item.name, computerName));
  if (!computer) return next;
  const result = resolve(next, computer);
  const old = computer.snapshot;
  computer.snapshot = {
    at: now,
    computer: target === "user" && old ? old.computer : listNames(result.computer),
    filteredComputer: target === "user" && old ? old.filteredComputer : result.filteredComputer,
    user: target === "computer" && old ? old.user : listNames(result.user),
    filteredUser: target === "computer" && old ? old.filteredUser : result.filteredUser,
  };
  return next;
}

export function computerOf(state: MachineState, name: string) {
  return state.gpo?.computers.find((item) => eq(item.name, name));
}

// The registry settings a computer's user receives right now, for checks.
export function liveSettings(state: MachineState, computerName: string) {
  const computer = computerOf(state, computerName);
  if (!state.gpo || !computer) return null;
  return resolve(state, computer).settings;
}

export function settingValue(settings: GpoSetting[], key: string, name: string) {
  return settings.find((setting) => sameKey(setting.key, key) && eq(setting.name, name))?.value;
}

// ---- output ----------------------------------------------------------------------------------------

function gpoLines(state: MachineState, gpo: Gpo) {
  const computerCount = gpo.settings.filter((setting) => setting.side === "computer").length;
  const userCount = gpo.settings.filter((setting) => setting.side === "user").length;
  const edits = (count: number) => (count > 0 ? 1 : 0);
  return [
    "",
    `DisplayName      : ${gpo.name}`,
    `DomainName       : ${state.directory?.forest?.name ?? state.domain}`,
    `Owner            : ${netbios(state)}\\Domain Admins`,
    `Id               : ${gpo.id}`,
    "GpoStatus        : AllSettingsEnabled",
    `Description      : ${gpo.comment}`,
    `CreationTime     : ${formatPsDate(gpo.created).replace("  ", " ")}`,
    `ModificationTime : ${formatPsDate(gpo.modified).replace("  ", " ")}`,
    `UserVersion      : AD Version: ${edits(userCount)}, SysVol Version: ${edits(userCount)}`,
    `ComputerVersion  : AD Version: ${edits(computerCount)}, SysVol Version: ${edits(computerCount)}`,
    "WmiFilter        : ",
  ];
}

function linkLines(state: MachineState, link: GpoLink) {
  const gpo = gpoOf(state.gpo!, link.gpo);
  return [
    "",
    `GpoId       : ${gpo?.id ?? ""}`,
    `DisplayName : ${link.gpo}`,
    `Enabled     : ${pascal(link.enabled)}`,
    `Enforced    : ${pascal(link.enforced)}`,
    `Target      : ${link.target}`,
    `Order       : ${link.order}`,
  ];
}

function pascal(value: boolean) {
  return value ? "True" : "False";
}

function yesNo(value: string | undefined) {
  if (value === undefined) return undefined;
  const lower = value.toLowerCase();
  if (lower === "yes" || lower === "true") return true;
  if (lower === "no" || lower === "false") return false;
  return undefined;
}

// ---- cmdlets ---------------------------------------------------------------------------------------

type Parsed = NonNullable<ReturnType<typeof parseCommand>>;

function one(parsed: Parsed, names: string[], position?: number) {
  for (const name of names) {
    const value = parsed.named[name];
    if (value?.length) return value[0];
  }
  return position === undefined ? undefined : parsed.positional[position];
}

function stripFormatting(statement: string) {
  const parts = statement.split("|");
  if (parts.length === 1) return statement;
  return parts.slice(1).every((part) => FORMAT_STAGE.test(part)) ? parts[0].trim() : null;
}

const LABELS: Record<string, string> = {
  "new-gpo": "New-GPO",
  "get-gpo": "Get-GPO",
  "remove-gpo": "Remove-GPO",
  "new-gplink": "New-GPLink",
  "set-gplink": "Set-GPLink",
  "remove-gplink": "Remove-GPLink",
  "get-gpinheritance": "Get-GPInheritance",
  "set-gpinheritance": "Set-GPInheritance",
  "set-gpregistryvalue": "Set-GPRegistryValue",
  "set-gpprefregistryvalue": "Set-GPPrefRegistryValue",
  "set-gppermission": "Set-GPPermission",
  "invoke-gpupdate": "Invoke-GPUpdate",
};

export function groupPolicyStatement(state: MachineState, statement: string, now: string): GpoResult | null {
  if (!isGroupPolicyStatement(state, statement)) return null;
  const first = firstWord(statement);
  if (first === "gpresult") return gpresult(state, tokenize(statement.trim()).slice(1), now);
  if (first === "gpupdate") return gpupdate(state, tokenize(statement.trim()).slice(1), now);
  const plain = stripFormatting(statement);
  if (plain === null) return null;
  const parsed = parseCommand(plain);
  if (!parsed) return null;
  return cmdlet(state, parsed, now);
}

function notFound(state: MachineState, label: string, name: string): GpoResult {
  return { state, lines: [`${label} : The following Group Policy Object (GPO) was not found: GPO Name: ${name}  Domain Name: ${state.directory?.forest?.name ?? state.domain}`] };
}

function cmdlet(state: MachineState, parsed: Parsed, now: string): GpoResult {
  const command = parsed.command;
  const label = LABELS[command];
  const fail = (text: string): GpoResult => ({ state, lines: [`${label} : ${text}`] });
  const gpoState = state.gpo!;
  const domain = state.directory?.forest?.name ?? state.domain;
  const nameOf = () => one(parsed, ["name", "displayname"], 0);

  if (command === "new-gpo") {
    const name = one(parsed, ["name"], 0);
    if (!name) return { state, lines: [missingParam(label, "Name")] };
    if (gpoOf(gpoState, name)) return fail(`The GPO with the name '${name}' already exists in the domain '${domain}'.`);
    const next = structuredClone(state);
    const gpo = newGpo(name, now, [], one(parsed, ["comment"]) ?? "");
    next.gpo!.gpos.push(gpo);
    return { state: next, lines: gpoLines(next, gpo) };
  }

  if (command === "get-gpo") {
    const name = one(parsed, ["name"], 0);
    if (parsed.switches.has("all") || !name) {
      if (!parsed.switches.has("all")) return { state, lines: [missingParam(label, "Name")] };
      return { state, lines: gpoState.gpos.flatMap((gpo) => gpoLines(state, gpo)) };
    }
    const gpo = gpoOf(gpoState, name);
    return gpo ? { state, lines: gpoLines(state, gpo) } : notFound(state, label, name);
  }

  if (command === "remove-gpo") {
    const name = nameOf();
    if (!name) return { state, lines: [missingParam(label, "Name")] };
    const gpo = gpoOf(gpoState, name);
    if (!gpo) return notFound(state, label, name);
    const next = structuredClone(state);
    next.gpo!.gpos = next.gpo!.gpos.filter((item) => item.name !== gpo.name);
    next.gpo!.links = next.gpo!.links.filter((link) => link.gpo !== gpo.name);
    return { state: next, lines: [] };
  }

  if (command === "new-gplink" || command === "set-gplink" || command === "remove-gplink") {
    const name = one(parsed, ["name"], 0);
    const rawTarget = one(parsed, ["target"]);
    if (!name) return { state, lines: [missingParam(label, "Name")] };
    if (!rawTarget) return { state, lines: [missingParam(label, "Target")] };
    const gpo = gpoOf(gpoState, name);
    if (!gpo) return notFound(state, label, name);
    const target = targetDn(state, rawTarget);
    if (!target) return fail(`The specified directory object was not found. Verify that the distinguished name '${rawTarget}' of the domain, site or organizational unit is correct.`);
    const existing = gpoState.links.find((link) => link.gpo === gpo.name && eq(link.target, target));
    const enabled = yesNo(one(parsed, ["linkenabled"]));
    const enforced = yesNo(one(parsed, ["enforced"]));
    const order = Number(one(parsed, ["order"]) ?? "");
    if (command === "new-gplink") {
      if (existing) return fail(`The GPO '${gpo.name}' is already linked to '${target}'.`);
      const next = structuredClone(state);
      const siblings = linksOf(next.gpo!, target).length;
      const link: GpoLink = { gpo: gpo.name, target, enabled: enabled ?? true, enforced: enforced ?? false, order: siblings + 1 };
      next.gpo!.links.push(link);
      if (Number.isInteger(order) && order >= 1 && order <= siblings) {
        linksOf(next.gpo!, target).forEach((item) => {
          if (item !== link && item.order >= order) item.order += 1;
        });
        link.order = order;
        renumber(next.gpo!, target);
      }
      return { state: next, lines: linkLines(next, next.gpo!.links.find((item) => item.gpo === gpo.name && eq(item.target, target))!) };
    }
    if (!existing) return fail(`The GPO '${gpo.name}' is not linked to '${target}'.`);
    const next = structuredClone(state);
    if (command === "remove-gplink") {
      next.gpo!.links = next.gpo!.links.filter((link) => !(link.gpo === gpo.name && eq(link.target, target)));
      renumber(next.gpo!, target);
      return { state: next, lines: [] };
    }
    const link = next.gpo!.links.find((item) => item.gpo === gpo.name && eq(item.target, target))!;
    if (enabled !== undefined) link.enabled = enabled;
    if (enforced !== undefined) link.enforced = enforced;
    const siblings = linksOf(next.gpo!, target).length;
    if (Number.isInteger(order) && order >= 1 && order <= siblings) {
      link.order = order - 0.5;
      renumber(next.gpo!, target);
    }
    return { state: next, lines: linkLines(next, next.gpo!.links.find((item) => item.gpo === gpo.name && eq(item.target, target))!) };
  }

  if (command === "get-gpinheritance" || command === "set-gpinheritance") {
    const rawTarget = one(parsed, ["target"], 0);
    if (!rawTarget) return { state, lines: [missingParam(label, "Target")] };
    const target = targetDn(state, rawTarget);
    if (!target) return fail(`The specified directory object was not found. Verify that the distinguished name '${rawTarget}' of the domain, site or organizational unit is correct.`);
    let current = state;
    if (command === "set-gpinheritance") {
      const blocked = yesNo(one(parsed, ["isblocked"]));
      if (blocked === undefined) return { state, lines: [missingParam(label, "IsBlocked")] };
      current = structuredClone(state);
      current.gpo!.blocked = current.gpo!.blocked.filter((item) => !eq(item, target));
      if (blocked) current.gpo!.blocked.push(target);
    }
    const here = linksOf(current.gpo!, target).map((link) => link.gpo);
    const all = inherited(current.gpo!, target).map((item) => item.gpo).reverse();
    const list = (names: string[]) => `{${names.join(", ")}}`;
    const isRoot = eq(target, rootDn(current));
    return {
      state: current,
      lines: [
        "",
        `Name                  : ${containerName(current, target)}`,
        `ContainerType         : ${isRoot ? "Domain" : "OU"}`,
        `Path                  : ${target}`,
        `GpoInheritanceBlocked : ${current.gpo!.blocked.some((item) => eq(item, target)) ? "Yes" : "No"}`,
        `GpoLinks              : ${list(here)}`,
        `InheritedGpoLinks     : ${list(all)}`,
      ],
    };
  }

  if (command === "set-gpregistryvalue" || command === "set-gpprefregistryvalue") {
    const name = one(parsed, ["name"], 0);
    const rawKey = one(parsed, ["key"]);
    const valueName = one(parsed, ["valuename"]);
    const rawType = one(parsed, ["type"]);
    const value = one(parsed, ["value"]);
    if (!name) return { state, lines: [missingParam(label, "Name")] };
    if (!rawKey) return { state, lines: [missingParam(label, "Key")] };
    const gpo = gpoOf(gpoState, name);
    if (!gpo) return notFound(state, label, name);
    const key = normalizeKey(rawKey);
    const side = sideOf(key);
    if (!side) return fail(`The registry key '${rawKey}' is not valid. The key must start with HKEY_LOCAL_MACHINE (HKLM) for computer settings or HKEY_CURRENT_USER (HKCU) for user settings.`);
    const preference = command === "set-gpprefregistryvalue";
    if (preference) {
      const context = one(parsed, ["context"]);
      if (!context) return { state, lines: [missingParam(label, "Context")] };
      const wanted = context.toLowerCase() === "user" ? "user" : context.toLowerCase() === "computer" ? "computer" : null;
      if (!wanted) return fail(`Cannot validate argument on parameter 'Context'. The argument "${context}" does not belong to the set "Computer,User" specified by the ValidateSet attribute.`);
      if (wanted !== side) return fail(`The key '${rawKey}' does not match the ${wanted} context. Use HKEY_${wanted === "user" ? "CURRENT_USER" : "LOCAL_MACHINE"} with -Context ${wanted === "user" ? "User" : "Computer"}.`);
    }
    const action = (one(parsed, ["action"]) ?? "Replace").toLowerCase();
    if (preference && !["create", "replace", "update", "delete"].includes(action)) return fail(`Cannot validate argument on parameter 'Action'. The argument "${one(parsed, ["action"])}" does not belong to the set "Create,Replace,Update,Delete" specified by the ValidateSet attribute.`);
    if (!valueName && !(preference && action === "delete")) return { state, lines: [missingParam(label, "ValueName")] };
    const next = structuredClone(state);
    const target = next.gpo!.gpos.find((item) => item.name === gpo.name)!;
    const kind = preference ? "preference" : "policy";
    const same = (setting: GpoSetting) => setting.kind === kind && sameKey(setting.key, key) && eq(setting.name, valueName ?? "");
    if (preference && action === "delete") {
      target.settings = target.settings.filter((setting) => !same(setting));
    } else {
      if (!rawType) return { state, lines: [missingParam(label, "Type")] };
      const type = TYPES[rawType.toLowerCase()];
      if (!type) return fail(`Cannot validate argument on parameter 'Type'. The argument "${rawType}" does not belong to the set "String,ExpandString,Binary,DWord,MultiString,QWord" specified by the ValidateSet attribute.`);
      if (value === undefined) return { state, lines: [missingParam(label, "Value")] };
      if ((type === "DWord" || type === "QWord") && !/^\d+$/.test(value)) return fail(`Cannot convert value "${value}" to type "System.UInt32". Error: "Input string was not in a correct format."`);
      if (!(preference && action === "create" && target.settings.some(same))) {
        target.settings = target.settings.filter((setting) => !same(setting));
        target.settings.push({ side, kind, key, name: valueName ?? "", type, value });
      }
    }
    target.modified = now;
    return { state: next, lines: gpoLines(next, target) };
  }

  if (command === "set-gppermission") {
    const name = one(parsed, ["name"], 0);
    const trustee = one(parsed, ["targetname"]);
    const rawLevel = one(parsed, ["permissionlevel"]);
    const type = one(parsed, ["targettype"]);
    if (!name) return { state, lines: [missingParam(label, "Name")] };
    if (!trustee) return { state, lines: [missingParam(label, "TargetName")] };
    if (!type) return { state, lines: [missingParam(label, "TargetType")] };
    if (!rawLevel) return { state, lines: [missingParam(label, "PermissionLevel")] };
    const gpo = gpoOf(gpoState, name);
    if (!gpo) return notFound(state, label, name);
    const level = LEVELS[rawLevel.toLowerCase()];
    if (!level) return fail(`Cannot validate argument on parameter 'PermissionLevel'. The argument "${rawLevel}" does not belong to the set "None,GpoApply,GpoRead,GpoEdit,GpoEditDeleteModifySecurity" specified by the ValidateSet attribute.`);
    if (!["computer", "user", "group"].includes(type.toLowerCase())) return fail(`Cannot validate argument on parameter 'TargetType'. The argument "${type}" does not belong to the set "Computer,User,Group" specified by the ValidateSet attribute.`);
    const known = ["Authenticated Users", "Domain Admins", "Domain Users", "Domain Computers", "Everyone"].some((item) => eq(item, trustee))
      || objectsOf(state).groups.some((group) => eq(group.name, trustee))
      || objectsOf(state).users.some((user) => eq(user.sam, trustee))
      || state.gpo!.computers.some((computer) => eq(computer.name, trustee.replace(/\$$/, "")));
    if (!known) return fail(`The trustee '${trustee}' could not be found in the domain '${domain}'.`);
    const next = structuredClone(state);
    const target = next.gpo!.gpos.find((item) => item.name === gpo.name)!;
    target.permissions = target.permissions.filter((permission) => !eq(permission.trustee, trustee));
    if (level !== "None") target.permissions.push({ trustee: ["Authenticated Users", "Domain Admins", "Domain Users", "Domain Computers", "Everyone"].find((item) => eq(item, trustee)) ?? trustee, level });
    target.modified = now;
    return { state: next, lines: gpoLines(next, target) };
  }

  if (command === "invoke-gpupdate") {
    const computerName = one(parsed, ["computer"]) ?? state.hostname;
    const computer = computerOf(state, computerName);
    if (!computer) return fail(`The RPC server is unavailable. (Exception from HRESULT: 0x800706BA)  Computer '${computerName}' could not be reached.`);
    const target = (one(parsed, ["target"]) ?? "").toLowerCase();
    if (target && target !== "computer" && target !== "user") return fail(`Cannot validate argument on parameter 'Target'. The argument "${one(parsed, ["target"])}" does not belong to the set "Computer,User" specified by the ValidateSet attribute.`);
    return { state: refresh(state, computer.name, now, target === "computer" ? "computer" : target === "user" ? "user" : "both"), lines: [] };
  }

  return { state, lines: [] };
}

// ---- gpupdate and gpresult -------------------------------------------------------------------------

function gpupdate(state: MachineState, args: string[], now: string): GpoResult {
  const flags = args.map((arg) => arg.toLowerCase());
  const known = ["/force", "/wait", "/logoff", "/boot", "/sync"];
  const bad = flags.find((flag) => !known.includes(flag) && !flag.startsWith("/target:") && !/^\/wait:/.test(flag));
  if (bad) return { state, lines: ["ERROR: Invalid Argument specified.", "", "Usage: GPUpdate [/Target:{Computer | User}] [/Force] [/Wait:<value>] [/Logoff] [/Boot] [/Sync]"] };
  const targetFlag = flags.find((flag) => flag.startsWith("/target:"));
  const target = targetFlag?.slice(8);
  if (target && target !== "computer" && target !== "user") return { state, lines: ["ERROR: Invalid Argument specified.", "", "Usage: GPUpdate [/Target:{Computer | User}] [/Force] [/Wait:<value>] [/Logoff] [/Boot] [/Sync]"] };
  const next = refresh(state, state.hostname, now, target === "computer" ? "computer" : target === "user" ? "user" : "both");
  const lines = ["Updating policy...", ""];
  if (target !== "user") lines.push("Computer Policy update has completed successfully.");
  if (target !== "computer") lines.push("User Policy update has completed successfully.");
  return { state: next, lines };
}

function longDate(iso: string) {
  const date = new Date(iso);
  let hour = date.getUTCHours();
  const suffix = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  const second = String(date.getUTCSeconds()).padStart(2, "0");
  return { date: `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear()}`, time: `${hour}:${minute}:${second} ${suffix}` };
}

function section(title: string, dn: string, snapshot: GpoSnapshot, applied: string[], filtered: string[], groups: string[], state: MachineState, dc: string) {
  const stamp = longDate(snapshot.at);
  const lines = [
    title,
    "-".repeat(title.length + 1),
    `    ${dn}`,
    `    Last time Group Policy was applied: ${stamp.date} at ${stamp.time}`,
    `    Group Policy was applied from:      ${dc}`,
    "    Group Policy slow link threshold:   500 kbps",
    `    Domain Name:                        ${netbios(state)}`,
    "    Domain Type:                        Windows 2008 or later",
    "",
    "    Applied Group Policy Objects",
    "    -----------------------------",
  ];
  if (applied.length === 0) lines.push("        N/A");
  else lines.push(...applied.map((name) => `        ${name}`));
  lines.push("");
  if (filtered.length > 0) {
    lines.push("    The following GPOs were not applied because they were filtered out", "    -------------------------------------------------------------------");
    for (const name of filtered) lines.push(`        ${name}`, "            Filtering:  Denied (Security)", "");
  } else {
    lines.push("    The following GPOs were not applied because they were filtered out", "    -------------------------------------------------------------------", "        N/A", "");
  }
  lines.push(`    The ${title.startsWith("COMPUTER") ? "computer" : "user"} is a part of the following security groups`, "    -------------------------------------------------------");
  lines.push(...groups.map((group) => `        ${group}`), "");
  return lines;
}

function gpresult(state: MachineState, args: string[], now: string): GpoResult {
  let remote: string | undefined;
  let user: string | undefined;
  let scope: string | undefined;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index].toLowerCase();
    const next = args[index + 1];
    if (arg === "/s") {
      remote = next;
      index += 1;
    } else if (arg === "/user") {
      user = next;
      index += 1;
    } else if (arg === "/scope") {
      scope = (next ?? "").toLowerCase();
      index += 1;
    } else if (!["/r", "/v", "/z"].includes(arg)) {
      return { state, lines: ["ERROR: Invalid argument or option - " + args[index], 'Type "GPRESULT /?" for usage.'] };
    }
  }
  if (scope && scope !== "user" && scope !== "computer") return { state, lines: ["ERROR: Invalid argument or option - " + scope, 'Type "GPRESULT /?" for usage.'] };
  const computerName = remote ?? state.hostname;
  const computer = computerOf(state, computerName);
  if (!computer) return { state, lines: [`ERROR: The RPC server is unavailable. (Exception from HRESULT: 0x800706BA) Cannot reach '${computerName}'.`] };
  const samWanted = user?.replace(/^.*\\/, "");
  if (samWanted && !eq(samWanted, computer.user)) return { state, lines: [`INFO: The user "${user}" does not have RSOP data.`] };
  if (!computer.snapshot) return { state, lines: ["INFO: The computer has not received Group Policy yet."] };
  const snapshot = computer.snapshot;
  const created = longDate(now);
  const objects = objectsOf(state);
  const person = objects.users.find((item) => eq(item.sam, computer.user));
  const dc = `${state.hostname}.${state.directory?.forest?.name ?? state.domain}`;
  const isServer = state.hostname.toLowerCase() === computer.name.toLowerCase();
  const lines = [
    "",
    "Microsoft (R) Windows (R) Operating System Group Policy Result tool v2.0",
    "© Microsoft Corporation. All rights reserved.",
    "",
    `Created on ${created.date} at ${created.time}`,
    "",
    "",
    `RSOP data for ${netbios(state)}\\${computer.user} on ${computer.name.toUpperCase()} : Logging Mode`,
    "-".repeat(59),
    "",
    `OS Configuration:            ${isServer && /^HQ-DC/i.test(computer.name) ? "Primary Domain Controller" : "Member Workstation"}`,
    "OS Version:                  10.0.26100",
    "Site Name:                   Default-First-Site-Name",
    "Roaming Profile:             N/A",
    `Local Profile:               C:\\Users\\${computer.user}`,
    "Connected over a slow link?: No",
    "",
    "",
  ];
  const noGroup = (items: string[]) => items;
  if (scope !== "user") {
    lines.push(...section("COMPUTER SETTINGS", computer.dn, snapshot, snapshot.computer, snapshot.filteredComputer, noGroup(["Domain Computers", "Everyone", "Authenticated Users"]), state, dc));
  }
  if (scope !== "computer") {
    const userDn = person ? `CN=${person.name},${person.parent}` : computer.user;
    const groups = ["Domain Users", "Everyone", ...(person?.memberOf ?? []), "Authenticated Users"];
    lines.push(...section("USER SETTINGS", userDn, snapshot, snapshot.user, snapshot.filteredUser, groups, state, dc));
  }
  const next = structuredClone(state);
  const seen = scope === "user" ? snapshot.user : scope === "computer" ? snapshot.computer : [...snapshot.computer, ...snapshot.user];
  for (const name of seen) if (!next.gpo!.verified.includes(name)) next.gpo!.verified.push(name);
  return { state: next, lines };
}

export function emptyGpoState(): GpoState {
  return { gpos: [], links: [], blocked: [], computers: [], verified: [] };
}
