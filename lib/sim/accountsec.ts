import { objectsOf } from "./adadmin";
import { padRight } from "./format";
import { tokenize } from "./parse";
import type { AccountSecState, MachineState, PasswordSettings } from "./types";

// Account security on a domain-joined admin server: the domain password and lockout policy, fine-grained password
// policies (PSOs), the KDS root key and group managed service accounts, locked-out accounts, and the service that
// runs as a gMSA. Users and groups themselves come from the directory (lib/sim/adadmin.ts). Only machines with
// state.acctsec use it.

export type AccountSecResult = { state: MachineState; lines: string[] };

export const DOMAIN_NAME = "harborline.local";
export const DOMAIN_DN = "DC=harborline,DC=local";
export const BACKUP_SERVICE = "BackupAgent";
const COMPUTERS = ["HQ-BK01$", "HQ-BK02$", "HQ-FS01$", "HQ-DC01$"];

const CMDLETS = new Set([
  "get-addefaultdomainpasswordpolicy",
  "set-addefaultdomainpasswordpolicy",
  "add-kdsrootkey",
  "get-kdsrootkey",
  "new-adserviceaccount",
  "get-adserviceaccount",
  "install-adserviceaccount",
  "test-adserviceaccount",
  "new-adfinegrainedpasswordpolicy",
  "get-adfinegrainedpasswordpolicy",
  "add-adfinegrainedpasswordpolicysubject",
  "get-aduserresultantpasswordpolicy",
  "search-adaccount",
  "unlock-adaccount",
]);

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const first = (text: string) => (tokenize(text.trim())[0] ?? "").toLowerCase();
const unquote = (value: string) => value.replace(/^["']|["']$/g, "");
const bool = (value: boolean) => (value ? "True" : "False");

export const defaultPasswordSettings = (): PasswordSettings => ({
  minLength: 7,
  complexity: true,
  history: 24,
  minAgeMinutes: 1440,
  maxAgeMinutes: 42 * 1440,
  lockoutThreshold: 0,
  lockoutDurationMinutes: 30,
  lockoutWindowMinutes: 30,
  reversible: false,
});

// ---------------------------------------------------------------- parsing

export function isAccountSecStatement(state: MachineState, statement: string) {
  if (!state.acctsec) return false;
  const text = statement.trim();
  const word = first(text);
  if (CMDLETS.has(word)) return true;
  if (word === "import-module") return /activedirectory/i.test(text);
  if (word === "add-adgroupmember") return /\$['"]?(\s|,|$)/.test(text.replace(/-confirm:\$false/i, ""));
  if (word === "get-aduser") return /PasswordNeverExpires/i.test(text);
  if (word === "set-aduser") return /-PasswordNeverExpires/i.test(text);
  if (/^sc(\.exe)?$/i.test(word)) return /^sc(\.exe)?\s+(config|qc)\s+BackupAgent\b/i.test(text);
  return false;
}

function clean(statement: string) {
  return statement.replace(/`\s*\r?\n\s*/g, " ").replace(/\s*\|\s*Out-Null\s*$/i, "").trim();
}

// Parameter name to its value text. A switch with no value is "true".
function params(text: string) {
  const tokens = tokenize(text);
  const named: Record<string, string> = {};
  const positional: string[] = [];
  for (let index = 1; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === "|") break;
    const match = token.match(/^-([A-Za-z]+)(?::(.*))?$/);
    if (match) {
      const next = tokens[index + 1];
      if (match[2] !== undefined && match[2] !== "") named[match[1].toLowerCase()] = match[2];
      else if (next !== undefined && !/^-[A-Za-z]/.test(next) && next !== "|") {
        let value = next;
        index += 1;
        // A list such as 'A','B' arrives as separate tokens with a comma between them.
        while (tokens[index + 1] === "," && tokens[index + 2] !== undefined) {
          value += `,${tokens[index + 2]}`;
          index += 2;
        }
        named[match[1].toLowerCase()] = value;
      } else named[match[1].toLowerCase()] = "true";
    } else positional.push(token);
  }
  return { named, positional };
}

// 1.00:00:00, 00:15:00 and 15:00 are time spans; the result is minutes, or null when the text is not one.
export function spanMinutes(text: string) {
  const match = unquote(text).match(/^(?:(\d+)\.)?(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const days = Number(match[1] ?? 0);
  return days * 1440 + Number(match[2]) * 60 + Number(match[3]);
}

export function formatSpan(minutes: number) {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  const clock = `${String(hours).padStart(2, "0")}:${String(rest).padStart(2, "0")}:00`;
  return days > 0 ? `${days}.${clock}` : clock;
}

function parseBool(text: string | undefined) {
  if (text === undefined) return null;
  const value = unquote(text).toLowerCase();
  if (value === "$true" || value === "true") return true;
  if (value === "$false" || value === "false") return false;
  return null;
}

function listOf(text: string | undefined) {
  if (!text) return [];
  return text.split(",").map((item) => unquote(item.trim())).filter(Boolean);
}

function pairs(rows: [string, string][]) {
  const width = Math.max(...rows.map(([name]) => name.length));
  return [...rows.map(([name, value]) => `${padRight(name, width)} : ${value}`), ""];
}

function guid(seed: string) {
  let a = 0x811c9dc5;
  const hex: string[] = [];
  for (let round = 0; round < 4; round += 1) {
    for (const char of seed + round) a = Math.imul(a ^ char.charCodeAt(0), 0x01000193) >>> 0;
    hex.push(a.toString(16).padStart(8, "0"));
  }
  const h = hex.join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

function settingRows(settings: PasswordSettings): [string, string][] {
  return [
    ["ComplexityEnabled", bool(settings.complexity)],
    ["LockoutDuration", formatSpan(settings.lockoutDurationMinutes)],
    ["LockoutObservationWindow", formatSpan(settings.lockoutWindowMinutes)],
    ["LockoutThreshold", String(settings.lockoutThreshold)],
    ["MaxPasswordAge", formatSpan(settings.maxAgeMinutes)],
    ["MinPasswordAge", formatSpan(settings.minAgeMinutes)],
    ["MinPasswordLength", String(settings.minLength)],
    ["PasswordHistoryCount", String(settings.history)],
    ["ReversibleEncryptionEnabled", bool(settings.reversible)],
  ];
}

// Applies any of the shared setting parameters. Returns an error line or null.
function applySettings(label: string, target: PasswordSettings, named: Record<string, string>) {
  const number = (key: string, field: "minLength" | "history" | "lockoutThreshold") => {
    if (named[key] === undefined) return null;
    const value = Number(unquote(named[key]));
    if (!Number.isInteger(value) || value < 0) return `${label} : Cannot process argument transformation on parameter '${key}'. Cannot convert value "${named[key]}" to type "System.Int32".`;
    target[field] = value;
    return null;
  };
  const span = (key: string, field: "minAgeMinutes" | "maxAgeMinutes" | "lockoutDurationMinutes" | "lockoutWindowMinutes") => {
    if (named[key] === undefined) return null;
    const minutes = spanMinutes(named[key]);
    if (minutes === null) return `${label} : Cannot process argument transformation on parameter '${key}'. Cannot convert value "${named[key]}" to type "System.TimeSpan".`;
    target[field] = minutes;
    return null;
  };
  const flag = (key: string, field: "complexity" | "reversible") => {
    if (named[key] === undefined) return null;
    const value = parseBool(named[key]);
    if (value === null) return `${label} : Cannot process argument transformation on parameter '${key}'. Use $true or $false.`;
    target[field] = value;
    return null;
  };
  const problems = [
    number("minpasswordlength", "minLength"),
    number("passwordhistorycount", "history"),
    number("lockoutthreshold", "lockoutThreshold"),
    span("minpasswordage", "minAgeMinutes"),
    span("maxpasswordage", "maxAgeMinutes"),
    span("lockoutduration", "lockoutDurationMinutes"),
    span("lockoutobservationwindow", "lockoutWindowMinutes"),
    flag("complexityenabled", "complexity"),
    flag("reversibleencryptionenabled", "reversible"),
  ];
  const error = problems.find((item) => item !== null);
  if (error) return error;
  if (target.lockoutWindowMinutes > target.lockoutDurationMinutes) {
    return `${label} : The lockout observation window must be less than or equal to the lockout duration.`;
  }
  if (target.minAgeMinutes > target.maxAgeMinutes && target.maxAgeMinutes !== 0) return `${label} : The minimum password age must be less than the maximum password age.`;
  return null;
}

// ---------------------------------------------------------------- policy resolution

export function psoGroupsOf(state: MachineState, sam: string) {
  const user = objectsOf(state).users.find((item) => eq(item.sam, sam));
  return user ? user.memberOf : [];
}

// The fine-grained policy that wins for a user: one set directly on the user beats one set through a group,
// then the lowest precedence number wins.
export function resultantPolicy(state: MachineState, sam: string) {
  const sec = state.acctsec!;
  const user = objectsOf(state).users.find((item) => eq(item.sam, sam));
  if (!user) return null;
  const direct = sec.psos.filter((pso) => pso.subjects.some((subject) => eq(subject, user.sam)));
  const viaGroup = sec.psos.filter((pso) => pso.subjects.some((subject) => user.memberOf.some((group) => eq(group, subject))));
  const pool = direct.length > 0 ? direct : viaGroup;
  return [...pool].sort((a, b) => a.precedence - b.precedence)[0] ?? null;
}

export function kdsUsable(state: MachineState) {
  return state.acctsec!.kds.some((key) => key.effectiveHours <= 0);
}

function computerAllowed(state: MachineState, gmsa: AccountSecState["gmsas"][number], computer: string) {
  const sec = state.acctsec!;
  return gmsa.principals.some((group) => (sec.computerMembers[group.toLowerCase()] ?? []).some((name) => eq(name, computer)));
}

export function serviceAccountOk(state: MachineState, name: string) {
  const sec = state.acctsec!;
  const gmsa = sec.gmsas.find((item) => eq(`${item.name}$`, name.replace(/^.*\\/, "")));
  return !!gmsa && gmsa.installed && kdsUsable(state);
}

// ---------------------------------------------------------------- statements

export function accountSecStatement(state: MachineState, statement: string, now: string): AccountSecResult | null {
  if (!isAccountSecStatement(state, statement)) return null;
  const text = clean(statement);
  const word = first(text);
  const sec = state.acctsec!;
  const fail = (message: string): AccountSecResult => ({ state, lines: [message] });
  const objects = objectsOf(state);
  const { named, positional } = params(text);
  const users = objects.users;
  const identityOf = () => unquote(named.identity ?? positional[0] ?? "");
  const missing = (label: string, parameter: string) => fail(`${label} : Cannot process command because of one or more missing mandatory parameters: ${parameter}.`);
  const domainCheck = (label: string) => {
    const id = unquote(named.identity ?? "");
    return id && !eq(id, DOMAIN_NAME) && !eq(id, DOMAIN_DN) && !eq(id, "HARBORLINE") ? fail(`${label} : Cannot find an object with identity: '${id}' under: '${DOMAIN_DN}'.`) : null;
  };

  if (word === "import-module") return { state, lines: [] };

  // --- domain password and lockout policy ---
  if (word === "get-addefaultdomainpasswordpolicy") {
    const bad = domainCheck("Get-ADDefaultDomainPasswordPolicy");
    if (bad) return bad;
    const rows = settingRows(sec.policy);
    rows.splice(1, 0, ["DistinguishedName", DOMAIN_DN]);
    rows.push(["objectClass", "domainDNS"], ["objectGuid", guid(DOMAIN_NAME)]);
    rows.sort((a, b) => a[0].toLowerCase().localeCompare(b[0].toLowerCase()));
    return { state, lines: pairs(rows) };
  }
  if (word === "set-addefaultdomainpasswordpolicy") {
    const label = "Set-ADDefaultDomainPasswordPolicy";
    const bad = domainCheck(label);
    if (bad) return bad;
    if (named.identity === undefined && positional.length === 0) return missing(label, "Identity");
    const next = structuredClone(state);
    const error = applySettings(label, next.acctsec!.policy, named);
    if (error) return fail(error);
    return { state: next, lines: [] };
  }

  // --- fine-grained password policies ---
  if (word === "new-adfinegrainedpasswordpolicy") {
    const label = "New-ADFineGrainedPasswordPolicy";
    const name = unquote(named.name ?? positional[0] ?? "");
    if (!name) return missing(label, "Name");
    if (named.precedence === undefined) return missing(label, "Precedence");
    const precedence = Number(unquote(named.precedence));
    if (!Number.isInteger(precedence) || precedence < 1) return fail(`${label} : Cannot validate argument on parameter 'Precedence'. The precedence must be a whole number of 1 or more.`);
    if (sec.psos.some((pso) => eq(pso.name, name))) return fail(`${label} : The specified object already exists`);
    const next = structuredClone(state);
    const settings = { ...defaultPasswordSettings(), minLength: 7 };
    const error = applySettings(label, settings, named);
    if (error) return fail(error);
    next.acctsec!.psos.push({ name, precedence, ...settings, subjects: [] });
    return { state: next, lines: [] };
  }
  if (word === "add-adfinegrainedpasswordpolicysubject") {
    const label = "Add-ADFineGrainedPasswordPolicySubject";
    const id = identityOf();
    if (!id) return missing(label, "Identity");
    const pso = sec.psos.find((item) => eq(item.name, id));
    if (!pso) return fail(`${label} : Cannot find an object with identity: '${id}' under: '${DOMAIN_DN}'.`);
    const subjects = listOf(named.subjects ?? positional[1]);
    if (subjects.length === 0) return missing(label, "Subjects");
    const next = structuredClone(state);
    const target = next.acctsec!.psos.find((item) => eq(item.name, id))!;
    const lines: string[] = [];
    for (const subject of subjects) {
      const user = users.find((item) => eq(item.sam, subject) || eq(item.name, subject));
      const group = objects.groups.find((item) => eq(item.name, subject));
      if (!user && !group) {
        const isOu = /^OU=|^[^,]+$/.test(subject) && objects.ous.some((ou) => eq(ou, subject) || eq(ou.replace(/^OU=/i, "").split(",")[0], subject));
        lines.push(isOu || /^OU=/i.test(subject) ? `${label} : The object is not a user or a global security group. A password settings policy cannot be applied to an organizational unit.` : `${label} : Cannot find an object with identity: '${subject}' under: '${DOMAIN_DN}'.`);
        continue;
      }
      if (group && (group.scope !== "Global" || group.category !== "Security")) {
        lines.push(`${label} : The group '${group.name}' must be a global security group to be a subject of a password settings policy.`);
        continue;
      }
      const sam = user ? user.sam : group!.name;
      if (!target.subjects.some((item) => eq(item, sam))) target.subjects.push(sam);
    }
    return { state: lines.length === subjects.length ? state : next, lines };
  }
  if (word === "get-adfinegrainedpasswordpolicy") {
    const wanted = unquote(named.identity ?? positional[0] ?? "");
    const found = sec.psos.filter((pso) => !wanted || eq(pso.name, wanted));
    if (wanted && found.length === 0) return fail(`Get-ADFineGrainedPasswordPolicy : Cannot find an object with identity: '${wanted}' under: '${DOMAIN_DN}'.`);
    return { state, lines: found.flatMap((pso) => pairs([...settingRows(pso), ["Name", pso.name], ["Precedence", String(pso.precedence)], ["AppliesTo", `{${pso.subjects.join(", ")}}`]].sort((a, b) => a[0].toLowerCase().localeCompare(b[0].toLowerCase())) as [string, string][])) };
  }
  if (word === "get-aduserresultantpasswordpolicy") {
    const id = identityOf();
    if (!id) return missing("Get-ADUserResultantPasswordPolicy", "Identity");
    const user = users.find((item) => eq(item.sam, id) || eq(item.name, id));
    if (!user) return fail(`Get-ADUserResultantPasswordPolicy : Cannot find an object with identity: '${id}' under: '${DOMAIN_DN}'.`);
    const pso = resultantPolicy(state, user.sam);
    if (!pso) return { state, lines: [] };
    return { state, lines: pairs([...settingRows(pso), ["Name", pso.name], ["Precedence", String(pso.precedence)]].sort((a, b) => a[0].toLowerCase().localeCompare(b[0].toLowerCase())) as [string, string][]) };
  }

  // --- the KDS root key and group managed service accounts ---
  if (word === "add-kdsrootkey") {
    const label = "Add-KdsRootKey";
    const expression = named.effectivetime ?? "";
    let hours = 10;
    if (expression) {
      const compact = text.slice(text.toLowerCase().indexOf("-effectivetime"));
      const add = compact.match(/\.Add(Hours|Days|Minutes)\(\s*(-?\d+)\s*\)/i);
      if (add) hours = Number(add[2]) * (add[1].toLowerCase() === "days" ? 24 : add[1].toLowerCase() === "minutes" ? 1 / 60 : 1);
      else if (/Get-Date/i.test(compact)) hours = 0;
      else return fail(`${label} : Cannot process argument transformation on parameter 'EffectiveTime'. Use (Get-Date).AddHours(-10) in a lab.`);
    }
    const id = guid(`kds${sec.kds.length}${now}`);
    const next = structuredClone(state);
    next.acctsec!.kds.push({ id, effectiveHours: hours });
    return { state: next, lines: ["", "Guid", "----", id, ""] };
  }
  if (word === "get-kdsrootkey") {
    return { state, lines: sec.kds.flatMap((key) => pairs([["AttributeOfWrongFormat", ""], ["KeyValue", "{...}"], ["EffectiveTime", key.effectiveHours <= 0 ? "12/21/2026 8:00:00 AM" : `in ${key.effectiveHours} hours`], ["CreationTime", "12/21/2026 8:00:00 PM"], ["IsFormatValid", "True"], ["DomainController", "CN=HQ-DC01,OU=Domain Controllers," + DOMAIN_DN], ["ServerConfiguration", "Microsoft.KeyDistributionService.Cmdlets.KdsServerConfiguration"], ["KeyId", key.id], ["VersionNumber", "1"]]).slice(1)) };
  }
  if (word === "new-adserviceaccount") {
    const label = "New-ADServiceAccount";
    const name = unquote(named.name ?? positional[0] ?? "");
    if (!name) return missing(label, "Name");
    const principals = listOf(named.principalsallowedtoretrievemanagedpassword);
    if (!named.dnshostname) return fail(`${label} : Cannot validate argument. A group managed service account needs -DNSHostName, for example gmsa-backup.${DOMAIN_NAME}.`);
    if (principals.length === 0) return fail(`${label} : A group managed service account needs -PrincipalsAllowedToRetrieveManagedPassword to say which computers may use it.`);
    if (!kdsUsable(state)) return fail(`${label} : Key does not exist`);
    if (sec.gmsas.some((item) => eq(item.name, name)) || users.some((user) => eq(user.sam, `${name}$`))) return fail(`${label} : The specified account already exists`);
    const groups = principals.map((principal) => objects.groups.find((group) => eq(group.name, principal) || eq(`CN=${group.name},${group.parent}`, principal)));
    if (groups.some((group) => !group)) return fail(`${label} : Cannot find an object with identity: '${principals[groups.findIndex((group) => !group)]}' under: '${DOMAIN_DN}'.`);
    const next = structuredClone(state);
    next.acctsec!.gmsas.push({ name, dnsHostName: unquote(named.dnshostname), principals: groups.map((group) => group!.name), installed: false });
    return { state: next, lines: [] };
  }
  if (word === "get-adserviceaccount") {
    const wanted = unquote(named.identity ?? positional[0] ?? "");
    const found = sec.gmsas.filter((item) => !wanted || eq(item.name, wanted) || eq(`${item.name}$`, wanted));
    if (wanted && found.length === 0) return fail(`Get-ADServiceAccount : Cannot find an object with identity: '${wanted}' under: '${DOMAIN_DN}'.`);
    return { state, lines: found.flatMap((item) => pairs([["DistinguishedName", `CN=${item.name},CN=Managed Service Accounts,${DOMAIN_DN}`], ["DNSHostName", item.dnsHostName], ["Enabled", "True"], ["Name", item.name], ["ObjectClass", "msDS-GroupManagedServiceAccount"], ["SamAccountName", `${item.name}$`]])) };
  }
  if (word === "install-adserviceaccount" || word === "test-adserviceaccount") {
    const label = word === "install-adserviceaccount" ? "Install-ADServiceAccount" : "Test-ADServiceAccount";
    const id = identityOf();
    if (!id) return missing(label, "Identity");
    const gmsa = sec.gmsas.find((item) => eq(item.name, id.replace(/\$$/, "")));
    if (!gmsa) return word === "test-adserviceaccount" ? { state, lines: ["False"] } : fail(`${label} : Cannot find an object with identity: '${id}' under: '${DOMAIN_DN}'.`);
    const allowed = computerAllowed(state, gmsa, state.hostname + "$");
    if (word === "test-adserviceaccount") return { state, lines: [bool(gmsa.installed && allowed && kdsUsable(state))] };
    if (!allowed) return fail(`${label} : Cannot install service account. Error Message: 'Access is denied.'. ${state.hostname}$ is not a member of ${gmsa.principals.join(", ")}; add it to the group, then restart the server so it picks up the membership.`);
    const next = structuredClone(state);
    next.acctsec!.gmsas.find((item) => eq(item.name, gmsa.name))!.installed = true;
    return { state: next, lines: [] };
  }

  // --- Add-ADGroupMember with a computer account ---
  if (word === "add-adgroupmember") {
    const label = "Add-ADGroupMember";
    const id = identityOf();
    if (!id) return missing(label, "Identity");
    const group = objects.groups.find((item) => eq(item.name, id));
    if (!group) return fail(`${label} : Cannot find an object with identity: '${id}' under: '${DOMAIN_DN}'.`);
    const members = listOf(named.members ?? positional[1]);
    const next = structuredClone(state);
    const lines: string[] = [];
    for (const member of members) {
      const computer = COMPUTERS.find((item) => eq(item, member));
      if (!computer) {
        lines.push(`${label} : Cannot find an object with identity: '${member}' under: '${DOMAIN_DN}'.`);
        continue;
      }
      const key = group.name.toLowerCase();
      const held = (next.acctsec!.computerMembers[key] ??= []);
      if (held.some((item) => eq(item, computer))) lines.push(`${label} : The specified account name is already a member of the group`);
      else held.push(computer);
    }
    return { state: next, lines };
  }

  // --- finding and unlocking accounts ---
  if (word === "search-adaccount") {
    const lockedOut = "lockedout" in named;
    const never = "passwordneverexpires" in named;
    if (!lockedOut && !never) return fail("Search-ADAccount : Specify what to search for, for example -LockedOut or -PasswordNeverExpires.");
    const matches = users.filter((user) => (lockedOut ? sec.locked.some((sam) => eq(sam, user.sam)) : sec.neverExpires.some((sam) => eq(sam, user.sam))));
    if (matches.length === 0) return { state, lines: [] };
    const heading = lockedOut ? ["SamAccountName", "LockedOut"] : ["SamAccountName", "Enabled"];
    const rows = matches.map((user) => [user.sam, lockedOut ? "True" : bool(user.enabled)]);
    const width = Math.max(heading[0].length, ...rows.map((row) => row[0].length)) + 2;
    return { state, lines: [padRight(heading[0], width) + heading[1], padRight("-".repeat(heading[0].length), width) + "-".repeat(heading[1].length), ...rows.map((row) => padRight(row[0], width) + row[1]), ""] };
  }
  if (word === "unlock-adaccount") {
    const id = identityOf();
    if (!id) return missing("Unlock-ADAccount", "Identity");
    const user = users.find((item) => eq(item.sam, id) || eq(item.name, id));
    if (!user) return fail(`Unlock-ADAccount : Cannot find an object with identity: '${id}' under: '${DOMAIN_DN}'.`);
    const next = structuredClone(state);
    next.acctsec!.locked = next.acctsec!.locked.filter((sam) => !eq(sam, user.sam));
    return { state: next, lines: [] };
  }
  if (word === "get-aduser") {
    const matches = users.filter((user) => sec.neverExpires.some((sam) => eq(sam, user.sam)));
    if (!/-PasswordNeverExpires|PasswordNeverExpires\s*-eq\s*\$true/i.test(text)) return null;
    const rows = matches.map((user) => [user.sam, bool(user.enabled)]);
    if (rows.length === 0) return { state, lines: [] };
    const width = Math.max(14, ...rows.map((row) => row[0].length)) + 2;
    return { state, lines: [padRight("SamAccountName", width) + "Enabled", padRight("--------------", width) + "-------", ...rows.map((row) => padRight(row[0], width) + row[1]), ""] };
  }
  if (word === "set-aduser") {
    const id = identityOf();
    const user = users.find((item) => eq(item.sam, id) || eq(item.name, id));
    if (!user) return fail(`Set-ADUser : Cannot find an object with identity: '${id}' under: '${DOMAIN_DN}'.`);
    const value = parseBool(named.passwordneverexpires);
    if (value === null) return fail("Set-ADUser : Cannot process argument transformation on parameter 'PasswordNeverExpires'. Use $true or $false.");
    const next = structuredClone(state);
    const list = next.acctsec!.neverExpires.filter((sam) => !eq(sam, user.sam));
    if (value) list.push(user.sam);
    next.acctsec!.neverExpires = list;
    return { state: next, lines: [] };
  }

  // --- the service that runs as the account ---
  if (/^sc(\.exe)?$/i.test(word)) {
    const service = state.services.find((item) => eq(item.name, BACKUP_SERVICE));
    if (!service) return null;
    if (/^sc(\.exe)?\s+qc\b/i.test(text)) return null;
    const account = text.match(/\bobj=\s*("[^"]*"|'[^']*'|\S+)/i);
    if (!account) return null;
    const who = unquote(account[1]);
    const bare = who.replace(/^.*\\/, "");
    const next = structuredClone(state);
    const target = next.services.find((item) => eq(item.name, BACKUP_SERVICE))!;
    if (bare.endsWith("$")) {
      if (!serviceAccountOk(state, who)) return { state, lines: ["[SC] ChangeServiceConfig FAILED 1057:", "", "The account name is invalid or does not exist, or the password is invalid for the account name specified.", ""] };
      target.account = `HARBORLINE\\${bare}`;
      target.passwordOk = true;
      return { state: next, lines: ["[SC] ChangeServiceConfig SUCCESS"] };
    }
    target.account = who;
    target.passwordOk = true;
    return { state: next, lines: ["[SC] ChangeServiceConfig SUCCESS"] };
  }
  return null;
}
