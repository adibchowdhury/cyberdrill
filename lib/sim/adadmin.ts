import { missingParam, padRight, psTermError } from "./format";
import { lookup, normalizePath } from "./fs";
import { parseCommand, tokenize, take, takeOne } from "./parse";
import type { AdAce, AdGroup, AdObjects, AdUser, MachineState } from "./types";

// Day-to-day Active Directory administration on a domain controller: organizational units, user and
// group accounts, group membership, moving objects and delegating rights with dsacls.

export type AdResult = {
  state: MachineState;
  lines: string[];
  confirm?: { prompt: string; action: { type: "replace"; state: MachineState } };
};

export const AD_ADMIN_CMDLETS = new Set([
  "new-adorganizationalunit",
  "get-adorganizationalunit",
  "new-aduser",
  "get-aduser",
  "set-aduser",
  "remove-aduser",
  "enable-adaccount",
  "disable-adaccount",
  "set-adaccountpassword",
  "new-adgroup",
  "get-adgroup",
  "get-adgroupmember",
  "add-adgroupmember",
  "remove-adgroupmember",
  "add-adprincipalgroupmembership",
  "remove-adprincipalgroupmembership",
  "move-adobject",
]);

const LABELS: Record<string, string> = {
  "new-adorganizationalunit": "New-ADOrganizationalUnit",
  "get-adorganizationalunit": "Get-ADOrganizationalUnit",
  "new-aduser": "New-ADUser",
  "get-aduser": "Get-ADUser",
  "set-aduser": "Set-ADUser",
  "remove-aduser": "Remove-ADUser",
  "enable-adaccount": "Enable-ADAccount",
  "disable-adaccount": "Disable-ADAccount",
  "set-adaccountpassword": "Set-ADAccountPassword",
  "new-adgroup": "New-ADGroup",
  "get-adgroup": "Get-ADGroup",
  "get-adgroupmember": "Get-ADGroupMember",
  "add-adgroupmember": "Add-ADGroupMember",
  "remove-adgroupmember": "Remove-ADGroupMember",
  "add-adprincipalgroupmembership": "Add-ADPrincipalGroupMembership",
  "remove-adprincipalgroupmembership": "Remove-ADPrincipalGroupMembership",
  "move-adobject": "Move-ADObject",
};

const IDENTITY_STAGES = new Set(["set-aduser", "remove-aduser", "enable-adaccount", "disable-adaccount", "set-adaccountpassword", "move-adobject", "add-adprincipalgroupmembership", "remove-adprincipalgroupmembership"]);
const MEMBER_STAGES = new Set(["add-adgroupmember", "remove-adgroupmember"]);

export function strongPassword(value: string) {
  if (value.length < 8) return false;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(value)).length;
  return classes >= 3;
}

function eq(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase();
}

export function domainDn(name: string) {
  return name.split(".").map((part) => `DC=${part}`).join(",");
}

export function defaultObjects(forestName: string): AdObjects {
  const users = `CN=Users,${domainDn(forestName)}`;
  const group = (name: string, rid: number, scope = "Global"): AdGroup => ({ name, parent: users, scope, category: "Security", rid });
  return {
    ous: [],
    users: [
      { sam: "Administrator", name: "Administrator", given: "", surname: "", parent: users, enabled: true, department: "", title: "", description: "Built-in account for administering the computer/domain", upn: "", memberOf: ["Domain Admins", "Enterprise Admins", "Schema Admins"], mustChangePassword: false, rid: 500 },
      { sam: "Guest", name: "Guest", given: "", surname: "", parent: users, enabled: false, department: "", title: "", description: "Built-in account for guest access to the computer/domain", upn: "", memberOf: [], mustChangePassword: false, rid: 501 },
    ],
    groups: [group("Domain Admins", 512), group("Domain Users", 513), group("Domain Guests", 514), group("Domain Computers", 515), group("Schema Admins", 518, "Universal"), group("Enterprise Admins", 519, "Universal")],
    acls: [],
    nextRid: 1100,
  };
}

export function newUser(objects: AdObjects, forestName: string, fields: Partial<AdUser> & { sam: string; name: string; parent: string }): AdUser {
  const user: AdUser = { given: "", surname: "", enabled: true, department: "", title: "", description: "", upn: `${fields.sam}@${forestName}`, memberOf: [], mustChangePassword: false, rid: objects.nextRid, ...fields };
  objects.nextRid += 1;
  return user;
}

export function newGroup(objects: AdObjects, name: string, parent: string, scope = "Global"): AdGroup {
  const group: AdGroup = { name, parent, scope, category: "Security", rid: objects.nextRid };
  objects.nextRid += 1;
  return group;
}

export function objectsOf(state: MachineState): AdObjects {
  return state.directory!.objects ?? defaultObjects(state.directory!.forest!.name);
}

function root(state: MachineState) {
  return domainDn(state.directory!.forest!.name);
}

export function userDn(user: AdUser) {
  return `CN=${user.name},${user.parent}`;
}

export function groupDn(group: AdGroup) {
  return `CN=${group.name},${group.parent}`;
}

function hash(text: string) {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  const out: string[] = [];
  for (let round = 0; round < 4; round += 1) {
    for (const char of text + round) {
      a = Math.imul(a ^ char.charCodeAt(0), 0x01000193) >>> 0;
      b = (Math.imul(b, 31) + char.charCodeAt(0) + a) >>> 0;
    }
    out.push(a.toString(16).padStart(8, "0"), b.toString(16).padStart(8, "0"));
  }
  return out.join("").slice(0, 32);
}

function guid(text: string) {
  const h = hash(text.toLowerCase());
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

function sid(rid: number) {
  return `S-1-5-21-3623811015-3361044348-30300820-${rid}`;
}

function list(rows: Array<[string, string]>) {
  const width = Math.max(...rows.map(([key]) => key.length));
  return [...rows.map(([key, value]) => `${padRight(key, width)} : ${value}`), ""];
}

function set(values: string[]) {
  return `{${values.join(", ")}}`;
}

// A bare word, a distinguished name or a DOMAIN\name form all point at the same account.
function samOf(value: string) {
  return value.replace(/^[^\\]+\\/, "");
}

function findUser(objects: AdObjects, value: string) {
  const sam = samOf(value);
  return objects.users.find((user) => eq(user.sam, sam) || eq(userDn(user), value));
}

function findGroup(objects: AdObjects, value: string) {
  const name = samOf(value);
  return objects.groups.find((group) => eq(group.name, name) || eq(groupDn(group), value));
}

function containerKnown(state: MachineState, objects: AdObjects, path: string) {
  const base = root(state);
  return [base, `CN=Users,${base}`, `CN=Computers,${base}`, `OU=Domain Controllers,${base}`, ...objects.ous].some((item) => eq(item, path));
}

function userRecord(state: MachineState, objects: AdObjects, user: AdUser, props: string[]) {
  const all = props.includes("*");
  const rows: Array<[string, string]> = [
    ["DistinguishedName", userDn(user)],
    ["Enabled", user.enabled ? "True" : "False"],
    ["GivenName", user.given],
    ["Name", user.name],
    ["ObjectClass", "user"],
    ["ObjectGUID", guid(userDn(user))],
    ["SamAccountName", user.sam],
    ["SID", sid(user.rid)],
    ["Surname", user.surname],
    ["UserPrincipalName", user.upn],
  ];
  const extra: Array<[string, string]> = [
    ["Department", user.department],
    ["Description", user.description],
    ["MemberOf", set(user.memberOf.flatMap((name) => objects.groups.filter((group) => eq(group.name, name)).map(groupDn)))],
    ["Title", user.title],
    ["PasswordExpired", user.mustChangePassword ? "True" : "False"],
    ["LockedOut", "False"],
    ["DisplayName", user.name],
    ["CanonicalName", canonical(state, user)],
  ];
  for (const [key, value] of extra) if (all || props.some((prop) => eq(prop, key))) rows.push([key, value]);
  rows.sort((a, b) => a[0].toLowerCase().localeCompare(b[0].toLowerCase()));
  return rows;
}

function canonical(state: MachineState, user: AdUser) {
  const base = root(state);
  const forest = state.directory!.forest!.name;
  const parts = user.parent.slice(0, user.parent.length - base.length).replace(/,$/, "").split(",").filter(Boolean).reverse().map((part) => part.replace(/^(CN|OU)=/i, ""));
  return [forest, ...parts, user.name].join("/");
}

function groupRecord(group: AdGroup) {
  return list([
    ["DistinguishedName", groupDn(group)],
    ["GroupCategory", group.category],
    ["GroupScope", group.scope],
    ["Name", group.name],
    ["ObjectClass", "group"],
    ["ObjectGUID", guid(groupDn(group))],
    ["SamAccountName", group.name],
    ["SID", sid(group.rid)],
  ]);
}

function ouRecord(ou: string) {
  const name = ou.split(",")[0].replace(/^OU=/i, "");
  return list([
    ["City", ""],
    ["Country", ""],
    ["DistinguishedName", ou],
    ["LinkedGroupPolicyObjects", "{}"],
    ["ManagedBy", ""],
    ["Name", name],
    ["ObjectClass", "organizationalUnit"],
    ["ObjectGUID", guid(ou)],
    ["PostalCode", ""],
    ["State", ""],
    ["StreetAddress", ""],
  ]);
}

// ---- filters --------------------------------------------------------------------------------------

type Predicate = (get: (property: string) => string | null) => boolean;

function likeToRegExp(pattern: string) {
  return new RegExp(`^${pattern.toLowerCase().replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`);
}

function parseFilter(filter: string): Predicate | null {
  const text = filter.trim().replace(/^\{([\s\S]*)\}$/, "$1").trim();
  if (text === "*") return () => true;
  const clauses = text.split(/\s+-and\s+/i).map((clause) => clause.trim().replace(/^\(([\s\S]*)\)$/, "$1"));
  const tests: Predicate[] = [];
  for (const clause of clauses) {
    const found = clause.match(/^(\w+)\s+-(eq|ne|ceq|like|notlike)\s+(?:'([^']*)'|"([^"]*)"|\$(true|false)|(\S+))$/i);
    if (!found) return null;
    const property = found[1];
    const operator = found[2].toLowerCase();
    const value = (found[3] ?? found[4] ?? found[5] ?? found[6]).toLowerCase();
    tests.push((get) => {
      const actual = (get(property) ?? "").toLowerCase();
      if (operator === "like") return likeToRegExp(value).test(actual);
      if (operator === "notlike") return !likeToRegExp(value).test(actual);
      return operator === "ne" ? actual !== value : actual === value;
    });
  }
  return (get) => tests.every((test) => test(get));
}

function userProperty(user: AdUser, property: string): string | null {
  switch (property.toLowerCase()) {
    case "name":
    case "displayname":
      return user.name;
    case "samaccountname":
      return user.sam;
    case "givenname":
      return user.given;
    case "surname":
      return user.surname;
    case "department":
      return user.department;
    case "title":
      return user.title;
    case "description":
      return user.description;
    case "enabled":
      return user.enabled ? "true" : "false";
    case "userprincipalname":
      return user.upn;
    case "distinguishedname":
      return userDn(user);
    default:
      return null;
  }
}

// ---- argument handling ----------------------------------------------------------------------------

type Prepared = {
  parsed: NonNullable<ReturnType<typeof parseCommand>>;
  flags: Record<string, boolean>;
  filter: string | null;
  secure: string | null;
  confirmOff: boolean;
};

function prepare(state: MachineState, statement: string): Prepared | null {
  let text = statement.trim();
  const flags: Record<string, boolean> = {};
  let filter: string | null = null;
  const filterMatch = text.match(/-Filter\s+(\{[^}]*\}|"[^"]*"|'[^']*'|\*)/i);
  if (filterMatch) {
    filter = filterMatch[1].replace(/^(["'])([\s\S]*)\1$/, "$2");
    text = text.replace(filterMatch[0], " ");
  }
  let secure: string | null = null;
  const inline = text.match(/\(\s*ConvertTo-SecureString\s+(?:"([^"]*)"|'([^']*)')\s+-AsPlainText\s+-Force\s*\)/i);
  if (inline) {
    secure = inline[1] ?? inline[2] ?? "";
    text = text.replace(inline[0], " ");
  } else {
    const variable = text.match(/-(?:AccountPassword|NewPassword)\s+\$(\w+)/i);
    if (variable) {
      secure = state.directory!.secrets[variable[1].toLowerCase()] ?? null;
      text = text.replace(variable[0], " ");
    }
  }
  const confirmOff = /-Confirm\s*:\s*\$false/i.test(text);
  text = text.replace(/-Confirm\s*:\s*\$(?:false|true)/gi, " ");
  text = text.replace(/-(\w+)\s*[: ]\s*\$(true|false)\b/gi, (_, name: string, value: string) => {
    flags[name.toLowerCase()] = value.toLowerCase() === "true";
    return " ";
  });
  text = text.replace(/-(PassThru|Reset)\b/gi, " ");
  const parsed = parseCommand(text);
  return parsed ? { parsed, flags, filter, secure, confirmOff } : null;
}

function names(prepared: Prepared, keys: string[], positional?: number) {
  return (take(prepared.parsed, keys, positional) ?? []).flatMap((value) => value.split(",")).map((value) => value.trim()).filter(Boolean);
}

function confirmPrompt(operation: string, target: string) {
  return `Confirm\nAre you sure you want to perform this action?\nPerforming the operation "${operation}" on target "${target}".\n[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"): `;
}

function notFound(label: string, identity: string, base: string) {
  return `${label} : Cannot find an object with identity: '${identity}' under: '${base}'.`;
}

// ---- the commands ---------------------------------------------------------------------------------

type Item = { kind: "user"; user: AdUser } | { kind: "group"; group: AdGroup } | { kind: "ou"; ou: string } | { kind: "text"; value: string } | { kind: "row"; row: Record<string, string> };

function runOne(state: MachineState, statement: string): AdResult & { items?: Item[] } {
  const prepared = prepare(state, statement);
  if (!prepared) return { state, lines: [] };
  const { parsed } = prepared;
  const command = parsed.command;
  const label = LABELS[command];
  const base = root(state);
  const objects = objectsOf(state);
  const forest = state.directory!.forest!.name;
  const fail = (...lines: string[]): AdResult => ({ state, lines });

  const next = () => {
    const copy = structuredClone(state);
    copy.directory!.objects = copy.directory!.objects ?? defaultObjects(forest);
    return { copy, o: copy.directory!.objects! };
  };

  if (command === "new-adorganizationalunit") {
    const name = takeOne(parsed, ["name"], 0);
    if (!name) return fail(missingParam(label, "Name"));
    const path = takeOne(parsed, ["path"]) ?? base;
    if (!containerKnown(state, objects, path)) return fail(`${label} : Directory object not found`);
    const dn = `OU=${name},${path}`;
    if (objects.ous.some((item) => eq(item, dn))) return fail(`${label} : An attempt was made to add an object to the directory with a name that is already in use`);
    const { copy, o } = next();
    o.ous.push(dn);
    return { state: copy, lines: [] };
  }

  if (command === "get-adorganizationalunit") {
    const identity = takeOne(parsed, ["identity"], 0);
    const searchBase = takeOne(parsed, ["searchbase"]) ?? base;
    if (identity) {
      const found = objects.ous.find((item) => eq(item, identity));
      if (!found) return fail(notFound(label, identity, base));
      return { state, lines: ouRecord(found), items: [{ kind: "ou", ou: found }] };
    }
    if (!prepared.filter) return fail(`${label} : Missing an argument for parameter 'Filter'. Specify a parameter of type 'System.String' and try again.`);
    const test = parseFilter(prepared.filter);
    if (!test) return fail(`${label} : Error parsing query: '${prepared.filter}' Error Message: 'syntax error' at position: '1'.`);
    const rows = objects.ous.filter((ou) => (eq(ou, searchBase) ? false : ou.toLowerCase().endsWith(searchBase.toLowerCase())) && test((property) => (property.toLowerCase() === "name" ? ou.split(",")[0].replace(/^OU=/i, "") : null)));
    return { state, lines: rows.flatMap(ouRecord), items: rows.map((ou) => ({ kind: "ou" as const, ou })) };
  }

  if (command === "new-aduser") {
    const name = takeOne(parsed, ["name"], 0);
    if (!name) return fail(missingParam(label, "Name"));
    const sam = takeOne(parsed, ["samaccountname"]) ?? name;
    const path = takeOne(parsed, ["path"]) ?? `CN=Users,${base}`;
    if (!containerKnown(state, objects, path)) return fail(`${label} : Directory object not found`);
    if (objects.users.some((user) => eq(user.sam, sam) || (eq(user.name, name) && eq(user.parent, path)))) return fail(`${label} : The specified account already exists`);
    if (sam.length > 20 || /["/\\[\]:;|=,+*?<>]/.test(sam)) return fail(`${label} : The name provided is not a properly formed account name`);
    const enabled = prepared.flags.enabled === true;
    if (prepared.secure !== null && !strongPassword(prepared.secure)) return fail(`${label} : The password does not meet the length, complexity, or history requirement of the domain.`);
    if (enabled && prepared.secure === null) return fail(`${label} : The server is unwilling to process the request`);
    const { copy, o } = next();
    const upn = takeOne(parsed, ["userprincipalname"]) ?? `${sam}@${forest}`;
    o.users.push(
      newUser(o, forest, {
        sam,
        name,
        parent: path,
        given: takeOne(parsed, ["givenname"]) ?? "",
        surname: takeOne(parsed, ["surname"]) ?? "",
        department: takeOne(parsed, ["department"]) ?? "",
        title: takeOne(parsed, ["title"]) ?? "",
        description: takeOne(parsed, ["description"]) ?? "",
        upn,
        enabled,
        mustChangePassword: prepared.flags.changepasswordatlogon === true,
      }),
    );
    return { state: copy, lines: [] };
  }

  if (command === "get-aduser") {
    const identity = takeOne(parsed, ["identity"], 0);
    const props = names(prepared, ["properties"]);
    const searchBase = takeOne(parsed, ["searchbase"]) ?? base;
    const show = (users: AdUser[]): AdResult & { items: Item[] } => ({ state, lines: users.flatMap((user) => list(userRecord(state, objects, user, props))), items: users.map((user) => ({ kind: "user" as const, user })) });
    if (identity) {
      const found = findUser(objects, identity);
      if (!found) return fail(notFound(label, identity, base));
      return show([found]);
    }
    if (!prepared.filter) return fail(`${label} : Missing an argument for parameter 'Filter'. Specify a parameter of type 'System.String' and try again.`);
    const test = parseFilter(prepared.filter);
    if (!test) return fail(`${label} : Error parsing query: '${prepared.filter}' Error Message: 'syntax error' at position: '1'.`);
    if (!containerKnown(state, objects, searchBase)) return fail(`${label} : Directory object not found`);
    const oneLevel = takeOne(parsed, ["searchscope"])?.toLowerCase() === "onelevel";
    const inside = (user: AdUser) => (oneLevel ? eq(user.parent, searchBase) : eq(user.parent, searchBase) || user.parent.toLowerCase().endsWith(`,${searchBase.toLowerCase()}`));
    return show(objects.users.filter((user) => inside(user) && test((property) => userProperty(user, property))));
  }

  if (command === "set-aduser" || command === "enable-adaccount" || command === "disable-adaccount" || command === "set-adaccountpassword" || command === "remove-aduser") {
    const identity = takeOne(parsed, ["identity"], 0);
    if (!identity) return fail(missingParam(label, "Identity"));
    const found = findUser(objects, identity);
    if (!found) return fail(notFound(label, identity, base));
    if (command === "remove-aduser") {
      const { copy, o } = next();
      o.users = o.users.filter((user) => user.sam !== found.sam);
      if (!prepared.confirmOff) return { state, lines: [], confirm: { prompt: confirmPrompt("Remove", userDn(found)), action: { type: "replace", state: copy } } };
      return { state: copy, lines: [] };
    }
    const { copy, o } = next();
    const user = o.users.find((item) => item.sam === found.sam)!;
    if (command === "enable-adaccount") {
      user.enabled = true;
    } else if (command === "disable-adaccount") {
      user.enabled = false;
    } else if (command === "set-adaccountpassword") {
      if (prepared.secure === null) return fail(missingParam(label, "NewPassword").replace("System.String", "System.Security.SecureString"));
      if (!strongPassword(prepared.secure)) return fail(`${label} : The password does not meet the length, complexity, or history requirement of the domain.`);
      user.mustChangePassword = prepared.flags.changepasswordatlogon === true ? true : user.mustChangePassword;
    } else {
      const department = takeOne(parsed, ["department"]);
      const title = takeOne(parsed, ["title"]);
      const description = takeOne(parsed, ["description"]);
      const given = takeOne(parsed, ["givenname"]);
      const surname = takeOne(parsed, ["surname"]);
      const upn = takeOne(parsed, ["userprincipalname"]);
      if (upn !== undefined) user.upn = upn;
      if (department !== undefined) user.department = department;
      if (title !== undefined) user.title = title;
      if (description !== undefined) user.description = description;
      if (given !== undefined) user.given = given;
      if (surname !== undefined) user.surname = surname;
      if (prepared.flags.enabled !== undefined) user.enabled = prepared.flags.enabled;
      if (prepared.flags.changepasswordatlogon !== undefined) user.mustChangePassword = prepared.flags.changepasswordatlogon;
    }
    return { state: copy, lines: [] };
  }

  if (command === "new-adgroup") {
    const name = takeOne(parsed, ["name"], 0);
    if (!name) return fail(missingParam(label, "Name"));
    const scope = takeOne(parsed, ["groupscope"], 1);
    if (!scope) return fail(missingParam(label, "GroupScope").replace("System.String", "Microsoft.ActiveDirectory.Management.ADGroupScope"));
    const canonicalScope = ["global", "domainlocal", "universal"].find((item) => eq(item, scope));
    if (!canonicalScope) return fail(`${label} : Cannot validate argument on parameter 'GroupScope'. The argument "${scope}" does not belong to the set "DomainLocal,Global,Universal" specified by the ValidateSet attribute.`);
    const path = takeOne(parsed, ["path"]) ?? `CN=Users,${base}`;
    if (!containerKnown(state, objects, path)) return fail(`${label} : Directory object not found`);
    if (objects.groups.some((group) => eq(group.name, name)) || objects.users.some((user) => eq(user.sam, name))) return fail(`${label} : The specified group already exists`);
    const { copy, o } = next();
    const category = eq(takeOne(parsed, ["groupcategory"]) ?? "Security", "distribution") ? "Distribution" : "Security";
    const group = newGroup(o, name, path, canonicalScope === "domainlocal" ? "DomainLocal" : canonicalScope[0].toUpperCase() + canonicalScope.slice(1));
    group.category = category;
    o.groups.push(group);
    return { state: copy, lines: [] };
  }

  if (command === "get-adgroup") {
    const identity = takeOne(parsed, ["identity"], 0);
    if (identity) {
      const found = findGroup(objects, identity);
      if (!found) return fail(notFound(label, identity, base));
      return { state, lines: groupRecord(found), items: [{ kind: "group", group: found }] };
    }
    if (!prepared.filter) return fail(`${label} : Missing an argument for parameter 'Filter'. Specify a parameter of type 'System.String' and try again.`);
    const test = parseFilter(prepared.filter);
    if (!test) return fail(`${label} : Error parsing query: '${prepared.filter}' Error Message: 'syntax error' at position: '1'.`);
    const rows = objects.groups.filter((group) => test((property) => (property.toLowerCase() === "name" || property.toLowerCase() === "samaccountname" ? group.name : property.toLowerCase() === "groupscope" ? group.scope : null)));
    return { state, lines: rows.flatMap(groupRecord), items: rows.map((group) => ({ kind: "group" as const, group })) };
  }

  if (command === "get-adgroupmember") {
    const identity = takeOne(parsed, ["identity"], 0);
    if (!identity) return fail(missingParam(label, "Identity"));
    const group = findGroup(objects, identity);
    if (!group) return fail(notFound(label, identity, base));
    const members = group.name.toLowerCase() === "domain users" ? objects.users : objects.users.filter((user) => user.memberOf.some((name) => eq(name, group.name)));
    const lines = members.flatMap((user) => list([["distinguishedName", userDn(user)], ["name", user.name], ["objectClass", "user"], ["objectGUID", guid(userDn(user))], ["SamAccountName", user.sam], ["SID", sid(user.rid)]]));
    return { state, lines, items: members.map((user) => ({ kind: "user" as const, user })) };
  }

  if (command === "add-adgroupmember" || command === "remove-adgroupmember") {
    const identity = takeOne(parsed, ["identity"], 0);
    if (!identity) return fail(missingParam(label, "Identity"));
    const group = findGroup(objects, identity);
    if (!group) return fail(notFound(label, identity, base));
    const members = names(prepared, ["members"], 1);
    if (members.length === 0) return fail(missingParam(label, "Members"));
    const { copy, o } = next();
    const lines: string[] = [];
    let touched = false;
    for (const member of members) {
      const user = o.users.find((item) => eq(item.sam, samOf(member)) || eq(userDn(item), member));
      if (!user) {
        lines.push(`${label} : Cannot find an object with identity: '${member}' under: '${base}'.`);
        continue;
      }
      const has = user.memberOf.some((name) => eq(name, group.name));
      if (command === "add-adgroupmember") {
        if (has) lines.push(`${label} : The specified account name is already a member of the group`);
        else {
          user.memberOf.push(group.name);
          touched = true;
        }
      } else if (!has) lines.push(`${label} : The specified account name is not a member of the group`);
      else {
        user.memberOf = user.memberOf.filter((name) => !eq(name, group.name));
        touched = true;
      }
    }
    if (command === "remove-adgroupmember" && touched && !prepared.confirmOff) {
      return { state, lines, confirm: { prompt: confirmPrompt("Set", groupDn(group)), action: { type: "replace", state: copy } } };
    }
    return { state: touched ? copy : state, lines };
  }

  if (command === "add-adprincipalgroupmembership" || command === "remove-adprincipalgroupmembership") {
    const identity = takeOne(parsed, ["identity"], 0);
    if (!identity) return fail(missingParam(label, "Identity"));
    const found = findUser(objects, identity);
    if (!found) return fail(notFound(label, identity, base));
    const memberOf = names(prepared, ["memberof"], 1);
    if (memberOf.length === 0) return fail(missingParam(label, "MemberOf"));
    const { copy, o } = next();
    const user = o.users.find((item) => item.sam === found.sam)!;
    const lines: string[] = [];
    let touched = false;
    for (const value of memberOf) {
      const group = findGroup(o, value);
      if (!group) {
        lines.push(`${label} : Cannot find an object with identity: '${value}' under: '${base}'.`);
        continue;
      }
      const has = user.memberOf.some((name) => eq(name, group.name));
      if (command === "add-adprincipalgroupmembership") {
        if (has) lines.push(`${label} : The specified account name is already a member of the group`);
        else {
          user.memberOf.push(group.name);
          touched = true;
        }
      } else if (!has) lines.push(`${label} : The specified account name is not a member of the group`);
      else {
        user.memberOf = user.memberOf.filter((name) => !eq(name, group.name));
        touched = true;
      }
    }
    if (command === "remove-adprincipalgroupmembership" && touched && !prepared.confirmOff) {
      return { state, lines, confirm: { prompt: confirmPrompt("Set", memberOf.map((value) => findGroup(o, value)).filter(Boolean).map((group) => groupDn(group!)).join(", ")), action: { type: "replace", state: copy } } };
    }
    return { state: touched ? copy : state, lines };
  }

  if (command === "move-adobject") {
    const identity = takeOne(parsed, ["identity"], 0);
    if (!identity) return fail(missingParam(label, "Identity"));
    const target = takeOne(parsed, ["targetpath"], 1);
    if (!target) return fail(missingParam(label, "TargetPath"));
    // Moving takes a distinguished name; a bare account name is not enough.
    const found = objects.users.find((user) => eq(userDn(user), identity));
    if (!found) {
      if (objects.groups.some((group) => eq(groupDn(group), identity))) {
        if (!containerKnown(state, objects, target)) return fail(`${label} : Directory object not found`);
        const { copy, o } = next();
        o.groups.find((group) => eq(groupDn(group), identity))!.parent = target;
        return { state: copy, lines: [] };
      }
      return fail(notFound(label, identity, base));
    }
    if (!containerKnown(state, objects, target)) return fail(`${label} : Directory object not found`);
    const { copy, o } = next();
    o.users.find((user) => user.sam === found.sam)!.parent = target;
    return { state: copy, lines: [] };
  }

  return fail(psTermError(label ?? command));
}

// ---- pipelines ------------------------------------------------------------------------------------

function splitTop(input: string, separator: string) {
  const parts: string[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  for (const char of input) {
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    if (char === "{" || char === "(") depth += 1;
    if ((char === "}" || char === ")") && depth > 0) depth -= 1;
    if (char === separator && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  parts.push(current.trim());
  return parts;
}

function csvCells(line: string) {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (const char of line) {
    if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) {
      cells.push(current);
      current = "";
    } else current += char;
  }
  cells.push(current);
  return cells;
}

function sourceItems(state: MachineState, stage: string, cwd: string): { lines: string[]; items: Item[] } | string {
  const first = (tokenize(stage)[0] ?? "").toLowerCase();
  if (first === "import-csv") {
    const target = tokenize(stage).slice(1).find((token) => !token.startsWith("-"));
    if (!target) return "Import-Csv : Cannot bind argument to parameter 'Path' because it is null.";
    const absolute = normalizePath(target, cwd);
    const found = lookup(state.fs, absolute);
    if (!found.node) return `Import-Csv : Cannot find path '${absolute}' because it does not exist.`;
    const lines = (found.node.content ?? "").replace(/\r\n/g, "\n").split("\n").filter((line) => line.trim());
    if (lines.length === 0) return { lines: [], items: [] };
    const header = csvCells(lines[0]);
    return { lines: [], items: lines.slice(1).map((line) => ({ kind: "row" as const, row: Object.fromEntries(csvCells(line).map((cell, index) => [header[index] ?? `H${index + 1}`, cell])) })) };
  }
  if (AD_ADMIN_CMDLETS.has(first)) {
    const result = runOne(state, stage);
    return { lines: result.lines, items: result.items ?? [] };
  }
  // A quoted list such as "aali","bgarcia".
  const values = tokenize(stage).filter((token) => token !== ",");
  return { lines: [], items: values.map((value) => ({ kind: "text" as const, value })) };
}

function itemValue(item: Item, property: string | null): string {
  if (item.kind === "text") return item.value;
  if (item.kind === "row") {
    if (!property) return Object.values(item.row).join(" ");
    const key = Object.keys(item.row).find((name) => eq(name, property));
    return key ? item.row[key] : "";
  }
  if (item.kind === "user") return property ? userProperty(item.user, property) ?? "" : item.user.sam;
  if (item.kind === "group") return item.group.name;
  return item.ou;
}

// Substitutes $_ (or $_.Property) into one statement. Inside double quotes the raw value is used,
// outside them the value is quoted so spaces survive.
function fill(block: string, item: Item) {
  let out = "";
  let quote: string | null = null;
  for (let index = 0; index < block.length; index += 1) {
    const char = block[index];
    if (char === '"' || char === "'") quote = quote === char ? null : quote ?? char;
    const match = block.slice(index).match(/^\$(?:_|PSItem)(?:\.(\w+))?/i);
    if (match && (quote !== "'")) {
      const value = itemValue(item, match[1] ?? null);
      out += quote === '"' ? value : `"${value}"`;
      index += match[0].length - 1;
      continue;
    }
    out += char;
  }
  return out;
}

function renderTable(rows: string[][], headers: string[]) {
  const widths = headers.map((header, column) => Math.max(header.length, ...rows.map((row) => row[column].length)));
  const line = (cells: string[]) => cells.map((cell, column) => (column === cells.length - 1 ? cell : padRight(cell, widths[column] + 1))).join("").trimEnd();
  return ["", line(headers), line(headers.map((header) => "-".repeat(header.length))), ...rows.map(line), ""];
}

function runPipeline(state: MachineState, stages: string[], cwd: string): AdResult {
  const source = sourceItems(state, stages[0], cwd);
  if (typeof source === "string") return { state, lines: [source] };
  let current = state;
  let items = source.items;
  let lines: string[] = [];
  let printedBySource = true;
  const sourceIsAd = AD_ADMIN_CMDLETS.has((tokenize(stages[0])[0] ?? "").toLowerCase());
  // A source that fails prints its error and stops.
  if (sourceIsAd && source.items.length === 0 && source.lines.length > 0 && source.lines[0].includes(" : ")) return { state, lines: source.lines };
  if (stages.length === 1) return { state, lines: source.lines };
  for (let index = 1; index < stages.length; index += 1) {
    const stage = stages[index];
    const name = (tokenize(stage)[0] ?? "").toLowerCase();
    if (name === "foreach-object" || name === "foreach" || name === "%") {
      const block = stage.match(/\{([\s\S]*)\}\s*$/);
      if (!block) return { state: current, lines: ["ForEach-Object : Cannot bind parameter. A script block is required."] };
      for (const item of items) {
        for (const statement of splitTop(block[1], ";").filter(Boolean)) {
          const result = runOne(current, fill(statement, item));
          current = result.state;
          lines.push(...result.lines);
          if (result.confirm) return { state: current, lines, confirm: result.confirm };
        }
      }
      items = [];
      printedBySource = false;
      continue;
    }
    if (name === "select-object" || name === "select" || name === "format-table" || name === "ft" || name === "format-list" || name === "fl") {
      const parsed = parseCommand(stage);
      const props = [...(take(parsed!, ["property"]) ?? []), ...parsed!.positional].flatMap((value) => value.split(",")).map((value) => value.trim()).filter(Boolean);
      const wanted = props.length ? props : ["Name", "SamAccountName", "Enabled"];
      const headers = wanted.map((prop) => ["name", "samaccountname", "enabled", "givenname", "surname", "department", "title", "description", "userprincipalname", "distinguishedname"].includes(prop.toLowerCase()) ? ({ name: "Name", samaccountname: "SamAccountName", enabled: "Enabled", givenname: "GivenName", surname: "Surname", department: "Department", title: "Title", description: "Description", userprincipalname: "UserPrincipalName", distinguishedname: "DistinguishedName" } as Record<string, string>)[prop.toLowerCase()] : prop);
      const value = (item: Item, prop: string) => {
        if (item.kind === "user") {
          const found = userProperty(item.user, prop);
          if (prop.toLowerCase() === "enabled") return item.user.enabled ? "True" : "False";
          return found ?? "";
        }
        return itemValue(item, prop);
      };
      const rows = items.map((item) => wanted.map((prop) => value(item, prop)));
      const asList = name === "format-list" || name === "fl" || ((name === "select-object" || name === "select") && wanted.length > 4);
      lines = asList && rows.length ? rows.flatMap((row) => list(headers.map((header, column) => [header, row[column]] as [string, string]))) : rows.length ? renderTable(rows, headers) : [];
      printedBySource = false;
      items = [];
      continue;
    }
    if (IDENTITY_STAGES.has(name) || MEMBER_STAGES.has(name)) {
      const flag = MEMBER_STAGES.has(name) ? "-Members" : "-Identity";
      for (const item of items) {
        const value = item.kind === "user" ? userDn(item.user) : itemValue(item, null);
        const result = runOne(current, `${stage} ${flag} "${value}"`);
        current = result.state;
        lines.push(...result.lines);
        if (result.confirm) return { state: current, lines, confirm: result.confirm };
      }
      items = [];
      printedBySource = false;
      continue;
    }
    return { state: current, lines: [psTermError(stage.split(/\s/)[0])] };
  }
  return { state: current, lines: printedBySource ? [...source.lines, ...lines] : lines };
}

export function isAdAdminStatement(statement: string) {
  const trimmed = statement.trim();
  const first = (tokenize(trimmed)[0] ?? "").toLowerCase();
  if (AD_ADMIN_CMDLETS.has(first)) return true;
  if (/^["'][^|]*["']\s*\|/.test(trimmed) && /\|\s*(foreach-object|foreach|%|[a-z]+-ad[a-z]+)/i.test(trimmed)) return true;
  return /^import-csv\b[^|]*\|\s*(foreach-object|foreach|%)\b/i.test(trimmed) && /-AD[A-Za-z]+/.test(trimmed);
}

export function adAdminStatement(state: MachineState, statement: string, cwd: string): AdResult {
  const stages = splitTop(statement, "|");
  if (stages.length > 1) return runPipeline(state, stages, cwd);
  const result = runOne(state, statement);
  return { state: result.state, lines: result.lines, confirm: result.confirm };
}

// ---- dsacls ---------------------------------------------------------------------------------------

const PERMISSIONS = new Set(["GR", "GE", "GW", "GA", "SD", "DT", "RC", "WD", "WO", "LC", "CC", "DC", "WS", "WP", "RP", "CA", "LO"]);

export function isDsacls(statement: string) {
  return /^dsacls(\.exe)?\s/i.test(statement.trim()) || /^dsacls(\.exe)?$/i.test(statement.trim());
}

function principalName(state: MachineState, objects: AdObjects, value: string) {
  const netbios = state.directory!.forest!.netbios;
  const name = samOf(value);
  const group = objects.groups.find((item) => eq(item.name, name));
  if (group) return `${netbios}\\${group.name}`;
  const user = objects.users.find((item) => eq(item.sam, name));
  return user ? `${netbios}\\${user.sam}` : null;
}

function aceLines(entry: AdAce) {
  const kind = `Allow ${entry.principal}`;
  const inheritText = entry.inherit === "S" ? "SPECIAL ACCESS for descendant objects" : entry.inherit === "T" ? "SPECIAL ACCESS for this object and all descendants" : entry.inherit === "P" ? "SPECIAL ACCESS for this object and its direct children" : "SPECIAL ACCESS for this object only";
  const lines = [`${kind}`.padEnd(44) + inheritText];
  if (entry.objectType) lines.push(`${" ".repeat(44)}${entry.objectType}`);
  else lines.push(`${" ".repeat(44)}${entry.permissions.join(" ")}`);
  if (entry.inheritedType) lines.push(`${" ".repeat(44)}(inherited object type: ${entry.inheritedType})`);
  return lines;
}

// Splits on spaces outside quotes and drops the quotes, so CA;"Reset Password";user stays one word.
function dsWords(input: string) {
  const words: string[] = [];
  let current = "";
  let quoted = false;
  let started = false;
  for (const char of input) {
    if (char === '"') {
      quoted = !quoted;
      started = true;
    } else if (/\s/.test(char) && !quoted) {
      if (started) words.push(current);
      current = "";
      started = false;
    } else {
      current += char;
      started = true;
    }
  }
  if (started) words.push(current);
  return words;
}

export function dsaclsStatement(state: MachineState, statement: string): AdResult {
  const forest = state.directory?.forest;
  if (!forest) return { state, lines: ["Failed to execute the command. The domain controller is not available."] };
  const objects = objectsOf(state);
  const words = dsWords(statement.trim()).slice(1);
  const target = words.find((word) => !word.startsWith("/"));
  if (!target) return { state, lines: ["Displays or changes access control entries (ACEs) in the ACL of directory services objects.", "", "DSACLS object [/I:TSP] [/N] [/P:YN] [/G <group/user>:<perms> [...]] [/R <group/user> [...]]"] };
  if (!containerKnown(state, objects, target.replace(/^\\\\[^\\]+\\/, ""))) return { state, lines: ["Failed to execute the command. The specified directory object was not found."] };
  const dn = target.replace(/^\\\\[^\\]+\\/, "");
  const inheritFlag = words.find((word) => /^\/I:/i.test(word))?.slice(3).toUpperCase();
  const inherit = inheritFlag === "T" || inheritFlag === "S" || inheritFlag === "P" ? inheritFlag : null;
  const grants: string[] = [];
  const removals: string[] = [];
  for (let index = 0; index < words.length; index += 1) {
    if (/^\/G$/i.test(words[index])) {
      let cursor = index + 1;
      while (cursor < words.length && !words[cursor].startsWith("/")) {
        grants.push(words[cursor]);
        cursor += 1;
      }
    }
    if (/^\/R$/i.test(words[index])) {
      let cursor = index + 1;
      while (cursor < words.length && !words[cursor].startsWith("/")) {
        removals.push(words[cursor]);
        cursor += 1;
      }
    }
  }
  const next = structuredClone(state);
  next.directory!.objects = next.directory!.objects ?? defaultObjects(forest.name);
  const acls = next.directory!.objects.acls;
  let entry = acls.find((item) => eq(item.target, dn));
  if (!entry) {
    entry = { target: dn, entries: [] };
    acls.push(entry);
  }
  for (const grant of grants) {
    // principal:perms[;object type[;inherited object type]]. The tokenizer drops quotes, so a grant with
    // a spaced right such as Reset Password arrives as several words joined back here.
    const match = grant.match(/^([^:]+):(.+)$/);
    if (!match) return { state, lines: [`Invalid parameter: ${grant}`] };
    const principal = principalName(state, objects, match[1]);
    if (!principal) return { state, lines: [`Failed to resolve the principal "${match[1]}". No mapping between account names and security IDs was done.`] };
    const [codes, objectType = "", inheritedType = ""] = match[2].split(";").map((part) => part.trim());
    const permissions = codes.toUpperCase().match(/.{1,2}/g) ?? [];
    if (permissions.length === 0 || permissions.some((code) => !PERMISSIONS.has(code))) return { state, lines: [`Invalid permission: ${codes}`] };
    entry.entries.push({ principal, permissions, objectType, inheritedType, inherit });
  }
  for (const removal of removals) {
    const principal = principalName(state, objects, removal);
    entry.entries = entry.entries.filter((item) => !principal || !eq(item.principal, principal));
  }
  const lines: string[] = [];
  if (grants.length || removals.length) {
    lines.push("Permissions inherited to subobjects are:", "");
    for (const item of entry.entries) lines.push(...aceLines(item));
    lines.push("", "The command completed successfully");
  } else {
    lines.push(`Owner: ${forest.netbios}\\Domain Admins`, `Group: ${forest.netbios}\\Domain Admins`, "", "Access list:");
    for (const item of entry.entries) lines.push(...aceLines(item));
    lines.push("", "The command completed successfully");
  }
  return { state: grants.length || removals.length ? next : state, lines };
}

