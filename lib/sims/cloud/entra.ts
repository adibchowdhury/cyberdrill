import type { CommandResult } from "./az";
import type { OpResult } from "./ops";
import type { Json } from "./query";
import type { CloudState, DirGroup, DirUser, Directory } from "./types";

/**
 * The Microsoft Entra ID directory behind `az ad ...`, the Microsoft Graph PowerShell cmdlets and the
 * portal's Entra ID pages. All three call the same functions, so a user made in one shows up in the others.
 */

const fail = (state: CloudState, error: string): OpResult => ({ ok: false, state, error });
const ok = (state: CloudState, created: string, data: Record<string, unknown> = {}): OpResult => ({ ok: true, state, created, data });

export const SKU_E3 = "Microsoft 365 E3";
const CREATED = "2026-12-21T09:00:00Z";

export function emptyDirectory(): Directory {
  return {
    seq: 1,
    tenantName: "contoso.onmicrosoft.com",
    users: [],
    groups: [],
    skus: [],
    domains: [{ name: "contoso.onmicrosoft.com", verified: true, isDefault: true }],
    graph: { connected: false, scopes: [] },
  };
}

export function dirOf(state: CloudState): Directory {
  return state.directory ?? emptyDirectory();
}

function withDir(state: CloudState, directory: Directory): CloudState {
  return { ...state, directory };
}

const norm = (text: string) => text.trim().toLowerCase();

export function objectId(seq: number) {
  return `3c9d71ae-5b2e-4f10-9a77-${seq.toString(16).padStart(12, "0")}`;
}

export function findUser(dir: Directory, key: string): DirUser | undefined {
  const wanted = norm(key);
  return dir.users.find((user) => user.id === wanted || norm(user.upn) === wanted || (user.mail && norm(user.mail) === wanted));
}

export function findGroup(dir: Directory, key: string): DirGroup | undefined {
  const wanted = norm(key);
  return dir.groups.find((group) => group.id === wanted) ?? dir.groups.find((group) => norm(group.displayName) === wanted);
}

// ---------- licensing ----------

export type LicenseError = { sku: string; reason: "CountViolation" | "MissingUsageLocation" };
export type LicenseReport = { licensed: Record<string, string[]>; errors: Record<string, LicenseError[]>; used: Record<string, number> };

/** Group-based licensing: each member of a licensed group gets a seat, if they have a usage location and a seat is free. */
export function licenseReport(dir: Directory): LicenseReport {
  const report: LicenseReport = { licensed: {}, errors: {}, used: {} };
  for (const sku of dir.skus) report.used[sku.name] = 0;
  for (const user of dir.users) {
    const wanted = new Set<string>();
    for (const group of dir.groups) if (group.members.includes(user.id)) for (const sku of group.licenses) wanted.add(sku);
    for (const name of wanted) {
      const sku = dir.skus.find((item) => item.name === name);
      if (!sku) continue;
      if (!user.usageLocation) (report.errors[user.id] ??= []).push({ sku: name, reason: "MissingUsageLocation" });
      else if (report.used[name] >= sku.seats) (report.errors[user.id] ??= []).push({ sku: name, reason: "CountViolation" });
      else {
        report.used[name] += 1;
        (report.licensed[user.id] ??= []).push(name);
      }
    }
  }
  return report;
}

export function licenseErrorText(error: LicenseError) {
  return error.reason === "CountViolation" ? "Not enough licenses available" : "Usage location isn't allowed";
}

// ---------- JSON shapes ----------

export function userJson(user: DirUser): Json {
  return {
    accountEnabled: user.accountEnabled,
    createdDateTime: user.created,
    department: user.department || null,
    displayName: user.displayName,
    id: user.id,
    mail: user.mail || null,
    mailNickname: user.mailNickname,
    usageLocation: user.usageLocation || null,
    userPrincipalName: user.upn,
    userType: user.userType,
  };
}

export function groupJson(group: DirGroup): Json {
  return {
    displayName: group.displayName,
    id: group.id,
    mailEnabled: group.kind === "Microsoft 365",
    mailNickname: group.mailNickname,
    securityEnabled: group.kind === "Security",
    membershipRule: group.membership === "Dynamic" ? "dynamic" : null,
  };
}

// ---------- operations ----------

function passwordProblem(password: string) {
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(password)).length;
  return password.length < 8 || classes < 3;
}

function guestUpn(email: string, dir: Directory) {
  return `${email.replace("@", "_")}#EXT#@${dir.tenantName}`;
}

type Params = Record<string, string>;
const truthy = (value: string | undefined, fallback: boolean) => (value === undefined ? fallback : /^(true|\$true|1|yes)$/i.test(value.trim()));

function createUser(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const displayName = p.displayName?.trim();
  const upn = p.upn?.trim();
  if (!displayName) return fail(state, "az ad user create: error: the following arguments are required: --display-name");
  if (!upn) return fail(state, "az ad user create: error: the following arguments are required: --user-principal-name");
  if (!p.password) return fail(state, "az ad user create: error: the following arguments are required: --password");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(upn)) return fail(state, "ERROR: (Request_BadRequest) Invalid value specified for property 'userPrincipalName' of resource 'User'.");
  const domain = upn.split("@")[1].toLowerCase();
  const known = dir.domains.find((item) => item.name === domain);
  if (!known || !known.verified) {
    return fail(state, "ERROR: (Request_BadRequest) The domain portion of the userPrincipalName property is invalid. You must use one of the verified domain names in your organization.");
  }
  if (findUser(dir, upn)) return fail(state, "ERROR: (Request_BadRequest) Another object with the same value for property userPrincipalName already exists.");
  if (passwordProblem(p.password)) return fail(state, "ERROR: (Request_BadRequest) The specified password does not comply with password complexity requirements. Please provide a different password.");
  const location = p.usageLocation?.trim();
  if (location && !/^[A-Za-z]{2}$/.test(location)) return fail(state, "ERROR: (Request_BadRequest) Invalid value specified for property 'usageLocation' of resource 'User'.");
  const user: DirUser = {
    id: objectId(dir.seq),
    displayName,
    upn,
    mailNickname: p.mailNickname?.trim() || upn.split("@")[0],
    mail: "",
    userType: "Member",
    department: p.department?.trim() ?? "",
    usageLocation: location ? location.toUpperCase() : "",
    accountEnabled: true,
    forceChange: truthy(p.forceChange, false),
    created: CREATED,
  };
  const next = withDir(state, { ...dir, seq: dir.seq + 1, users: [...dir.users, user] });
  return ok(next, `User ${displayName} created.`, { user: userJson(user) });
}

function updateUser(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const user = findUser(dir, p.id ?? "");
  if (!user) return fail(state, `ERROR: (Request_ResourceNotFound) Resource '${p.id ?? ""}' does not exist or one of its queried reference-property objects are not present.`);
  const location = p.usageLocation?.trim();
  if (location && !/^[A-Za-z]{2}$/.test(location)) return fail(state, "ERROR: (Request_BadRequest) Invalid value specified for property 'usageLocation' of resource 'User'.");
  if (p.password && passwordProblem(p.password)) return fail(state, "ERROR: (Request_BadRequest) The specified password does not comply with password complexity requirements. Please provide a different password.");
  const updated: DirUser = {
    ...user,
    displayName: p.displayName?.trim() || user.displayName,
    department: p.department !== undefined ? p.department.trim() : user.department,
    usageLocation: location ? location.toUpperCase() : user.usageLocation,
    accountEnabled: p.accountEnabled !== undefined ? truthy(p.accountEnabled, true) : user.accountEnabled,
    forceChange: p.forceChange !== undefined ? truthy(p.forceChange, false) : p.password ? false : user.forceChange,
    passwordReset: p.password ? true : user.passwordReset,
  };
  const next = withDir(state, { ...dir, users: dir.users.map((item) => (item === user ? updated : item)) });
  return ok(next, `User ${updated.displayName} updated.`, { user: userJson(updated) });
}

function deleteUser(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const user = findUser(dir, p.id ?? "");
  if (!user) return fail(state, `ERROR: (Request_ResourceNotFound) Resource '${p.id ?? ""}' does not exist or one of its queried reference-property objects are not present.`);
  const next = withDir(state, {
    ...dir,
    users: dir.users.filter((item) => item !== user),
    groups: dir.groups.map((group) => ({ ...group, members: group.members.filter((id) => id !== user.id), owners: group.owners.filter((id) => id !== user.id) })),
  });
  return ok(next, `User ${user.displayName} deleted.`);
}

function createGroup(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const displayName = p.displayName?.trim();
  const nickname = p.mailNickname?.trim();
  if (!displayName) return fail(state, "az ad group create: error: the following arguments are required: --display-name");
  if (!nickname) return fail(state, "az ad group create: error: the following arguments are required: --mail-nickname");
  if (!/^[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~.]+$/.test(nickname)) return fail(state, "ERROR: (Request_BadRequest) Invalid value specified for property 'mailNickname' of resource 'Group'.");
  if (dir.groups.some((group) => norm(group.mailNickname) === norm(nickname))) {
    return fail(state, "ERROR: (Request_BadRequest) Another object with the same value for property mailNickname already exists.");
  }
  const kind = p.kind === "Microsoft 365" ? "Microsoft 365" : "Security";
  const group: DirGroup = { id: objectId(dir.seq), displayName, mailNickname: nickname, kind, membership: "Assigned", owners: [], members: [], licenses: [] };
  return ok(withDir(state, { ...dir, seq: dir.seq + 1, groups: [...dir.groups, group] }), `Group ${displayName} created.`, { group: groupJson(group) });
}

function groupAndUser(state: CloudState, p: Params, userKey: string): { dir: Directory; group: DirGroup; user: DirUser } | OpResult {
  const dir = dirOf(state);
  const group = findGroup(dir, p.group ?? "");
  if (!group) return fail(state, `ERROR: (Request_ResourceNotFound) Resource '${p.group ?? ""}' does not exist or one of its queried reference-property objects are not present.`);
  const user = findUser(dir, userKey);
  if (!user) return fail(state, `ERROR: (Request_ResourceNotFound) Resource '${userKey}' does not exist or one of its queried reference-property objects are not present.`);
  return { dir, group, user };
}

function replaceGroup(state: CloudState, dir: Directory, group: DirGroup, changes: Partial<DirGroup>): CloudState {
  return withDir(state, { ...dir, groups: dir.groups.map((item) => (item === group ? { ...group, ...changes } : item)) });
}

function addMember(state: CloudState, p: Params): OpResult {
  const found = groupAndUser(state, p, p.member ?? "");
  if (!("group" in found)) return found;
  const { dir, group, user } = found;
  if (group.membership === "Dynamic") return fail(state, "ERROR: (Request_BadRequest) Members of a dynamic group can't be added directly; the membership rule decides.");
  if (group.members.includes(user.id)) return fail(state, "ERROR: One or more added object references already exist for the following modified properties: 'members'.");
  return ok(replaceGroup(state, dir, group, { members: [...group.members, user.id] }), `${user.displayName} added to ${group.displayName}.`);
}

function removeMember(state: CloudState, p: Params): OpResult {
  const found = groupAndUser(state, p, p.member ?? "");
  if (!("group" in found)) return found;
  const { dir, group, user } = found;
  if (!group.members.includes(user.id)) return fail(state, `ERROR: (Request_ResourceNotFound) Resource '${user.id}' does not exist or one of its queried reference-property objects are not present.`);
  return ok(replaceGroup(state, dir, group, { members: group.members.filter((id) => id !== user.id) }), `${user.displayName} removed from ${group.displayName}.`);
}

function addOwner(state: CloudState, p: Params): OpResult {
  const found = groupAndUser(state, p, p.owner ?? "");
  if (!("group" in found)) return found;
  const { dir, group, user } = found;
  if (user.userType === "Guest") return fail(state, "ERROR: (Request_BadRequest) Guest users can't be made owners of a group in this tenant.");
  if (group.owners.includes(user.id)) return fail(state, "ERROR: One or more added object references already exist for the following modified properties: 'owners'.");
  return ok(replaceGroup(state, dir, group, { owners: [...group.owners, user.id] }), `${user.displayName} is now an owner of ${group.displayName}.`);
}

function setLicense(state: CloudState, p: Params, add: boolean): OpResult {
  const dir = dirOf(state);
  const group = findGroup(dir, p.group ?? "");
  if (!group) return fail(state, `Group '${p.group ?? ""}' was not found.`);
  const sku = dir.skus.find((item) => norm(item.name) === norm(p.sku ?? ""));
  if (!sku) return fail(state, `License plan '${p.sku ?? ""}' was not found in this tenant.`);
  if (add && group.licenses.includes(sku.name)) return fail(state, `${group.displayName} already has ${sku.name}.`);
  const licenses = add ? [...group.licenses, sku.name] : group.licenses.filter((name) => name !== sku.name);
  return ok(replaceGroup(state, dir, group, { licenses }), add ? `${sku.name} assigned to ${group.displayName}.` : `${sku.name} removed from ${group.displayName}.`);
}

function invite(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const email = p.email?.trim();
  if (!email) return fail(state, "New-MgInvitation: Required property 'invitedUserEmailAddress' is missing.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(state, "New-MgInvitation: Invalid value specified for property 'invitedUserEmailAddress' of resource 'Invitation'.");
  const domain = email.split("@")[1].toLowerCase();
  if (dir.domains.some((item) => item.name === domain)) return fail(state, "New-MgInvitation: The invited user's email domain belongs to this tenant. Create a member user instead of a guest.");
  const existing = dir.users.find((user) => user.userType === "Guest" && norm(user.mail) === norm(email));
  const guest: DirUser =
    existing ?? {
      id: objectId(dir.seq),
      displayName: p.displayName?.trim() || email.split("@")[0],
      upn: guestUpn(email, dir),
      mailNickname: email.replace("@", "_"),
      mail: email,
      userType: "Guest",
      department: "",
      usageLocation: "",
      accountEnabled: true,
      forceChange: false,
      created: CREATED,
    };
  const next = existing ? state : withDir(state, { ...dir, seq: dir.seq + 1, users: [...dir.users, guest] });
  return ok(next, `Invitation sent to ${email}.`, { guest, email, redirect: p.redirect ?? "https://myapps.microsoft.com" });
}

/** Drops empty values, so a parameter the command did not give is not treated as "set to empty". */
const given = (params: Params): Params => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== ""));

const OPS: Record<string, (state: CloudState, p: Params) => OpResult> = {
  "entra.user.create": createUser,
  "entra.user.update": updateUser,
  "entra.user.delete": deleteUser,
  "entra.group.create": createGroup,
  "entra.group.member.add": addMember,
  "entra.group.member.remove": removeMember,
  "entra.group.owner.add": addOwner,
  "entra.group.license.add": (state, p) => setLicense(state, p, true),
  "entra.group.license.remove": (state, p) => setLicense(state, p, false),
  "entra.invite": invite,
};

/** Run one directory operation. Returns null when `op` is not an Entra operation. */
export function runEntraOp(state: CloudState, op: string, params: Params): OpResult | null {
  const handler = OPS[op];
  return handler ? handler(state, given(params)) : null;
}

// ---------- az ad ----------

export type AzAdContext = {
  state: CloudState;
  verbs: string[];
  options: Map<string, string>;
  finish: (data: Json, columns: [string, string][] | null, next?: CloudState) => CommandResult;
  fail: (message: string) => CommandResult;
};

const USER_COLUMNS: [string, string][] = [["displayName", "DisplayName"], ["id", "Id"], ["mail", "Mail"], ["userPrincipalName", "UserPrincipalName"]];
const GROUP_COLUMNS: [string, string][] = [["displayName", "DisplayName"], ["id", "Id"], ["mailNickname", "MailNickname"]];

/** Applies a Graph-style filter such as `department eq 'Finance'` or `userType eq 'Guest' and accountEnabled eq true`. */
export function filterUsers(users: DirUser[], filter: string | undefined): DirUser[] | null {
  if (!filter?.trim()) return users;
  const clauses = filter.split(/\s+and\s+/i);
  let result = users;
  for (const clause of clauses) {
    const match = /^\s*(\w+)\s+eq\s+(?:'([^']*)'|(true|false))\s*$/i.exec(clause);
    if (!match) return null;
    const property = match[1].toLowerCase();
    const wanted = (match[2] ?? match[3]).toLowerCase();
    const read = (user: DirUser): string | null => {
      if (property === "department") return user.department;
      if (property === "usagelocation") return user.usageLocation;
      if (property === "usertype") return user.userType;
      if (property === "accountenabled") return String(user.accountEnabled);
      if (property === "displayname") return user.displayName;
      if (property === "userprincipalname") return user.upn;
      if (property === "mail") return user.mail;
      return null;
    };
    if (!["department", "usagelocation", "usertype", "accountenabled", "displayname", "userprincipalname", "mail"].includes(property)) return null;
    result = result.filter((user) => (read(user) ?? "").toLowerCase() === wanted);
  }
  return result;
}

const NOT_FOUND = (key: string) => `ERROR: (Request_ResourceNotFound) Resource '${key}' does not exist or one of its queried reference-property objects are not present.`;

/** Handle `az ad user|group ...`. Returns null for anything else. */
export function runAzAd(ctx: AzAdContext): CommandResult | null {
  const { state, verbs, options } = ctx;
  if (verbs[0] !== "ad") return null;
  const key = verbs.slice(1).join(" ");
  const handled = ["user create", "user show", "user list", "user update", "user delete", "group create", "group show", "group list", "group member add", "group member remove", "group member list", "group owner add", "group owner list"];
  if (!handled.includes(key)) return null;
  if (!state.cli.signedIn) return ctx.fail("ERROR: Please run 'az login' to setup account.");
  const dir = dirOf(state);
  const operation = (op: string, params: Params, present: (next: CloudState, result: Extract<OpResult, { ok: true }>) => Json | null) => {
    const result = runEntraOp(state, op, params)!;
    if (!result.ok) return ctx.fail(result.error);
    const shown = present(result.state, result);
    return shown === null ? { state: result.state, output: "", ok: true } : ctx.finish(shown, null, result.state);
  };
  const opt = (name: string) => options.get(name);

  switch (key) {
    case "user create":
      return operation(
        "entra.user.create",
        { displayName: opt("display-name") ?? "", upn: opt("user-principal-name") ?? "", mailNickname: opt("mail-nickname") ?? "", password: opt("password") ?? "", forceChange: opt("force-change-password-next-sign-in") ?? "" },
        (_next, result) => result.data.user as Json,
      );
    case "user show": {
      const id = opt("id");
      if (!id) return ctx.fail("az ad user show: error: the following arguments are required: --id");
      const user = findUser(dir, id);
      return user ? ctx.finish(userJson(user), null) : ctx.fail(NOT_FOUND(id));
    }
    case "user list": {
      const filtered = filterUsers(dir.users, opt("filter"));
      if (!filtered) return ctx.fail("ERROR: (Request_UnsupportedQuery) Unsupported or invalid query filter clause specified for property in the sim. Use forms such as \"department eq 'Finance'\".");
      const named = opt("display-name");
      const items = named ? filtered.filter((user) => user.displayName.toLowerCase().startsWith(named.toLowerCase())) : filtered;
      return ctx.finish(items.map(userJson), USER_COLUMNS);
    }
    case "user update": {
      const id = opt("id");
      if (!id) return ctx.fail("az ad user update: error: the following arguments are required: --id");
      return operation("entra.user.update", { id, displayName: opt("display-name") ?? "", accountEnabled: opt("account-enabled") ?? "", password: opt("password") ?? "", forceChange: opt("force-change-password-next-sign-in") ?? "" }, () => null);
    }
    case "user delete": {
      const id = opt("id");
      if (!id) return ctx.fail("az ad user delete: error: the following arguments are required: --id");
      return operation("entra.user.delete", { id }, () => null);
    }
    case "group create":
      return operation("entra.group.create", { displayName: opt("display-name") ?? "", mailNickname: opt("mail-nickname") ?? "" }, (_next, result) => result.data.group as Json);
    case "group show": {
      const name = (opt("group") ?? opt("resource-group"));
      if (!name) return ctx.fail("az ad group show: error: the following arguments are required: --group/-g");
      const group = findGroup(dir, name);
      return group ? ctx.finish(groupJson(group), null) : ctx.fail(NOT_FOUND(name));
    }
    case "group list":
      return ctx.finish(dir.groups.map(groupJson), GROUP_COLUMNS);
    case "group member add":
    case "group member remove": {
      const group = (opt("group") ?? opt("resource-group"));
      const member = opt("member-id");
      if (!group) return ctx.fail(`az ad group member ${verbs[3]}: error: the following arguments are required: --group/-g, --member-id`);
      if (!member) return ctx.fail(`az ad group member ${verbs[3]}: error: the following arguments are required: --member-id`);
      return operation(verbs[3] === "add" ? "entra.group.member.add" : "entra.group.member.remove", { group, member }, () => null);
    }
    case "group member list":
    case "group owner list": {
      const name = (opt("group") ?? opt("resource-group"));
      if (!name) return ctx.fail(`az ad group ${verbs[2]} list: error: the following arguments are required: --group/-g`);
      const group = findGroup(dir, name);
      if (!group) return ctx.fail(NOT_FOUND(name));
      const ids = verbs[2] === "member" ? group.members : group.owners;
      return ctx.finish(ids.map((id) => dir.users.find((user) => user.id === id)).filter((user): user is DirUser => Boolean(user)).map(userJson), USER_COLUMNS);
    }
    case "group owner add": {
      const group = (opt("group") ?? opt("resource-group"));
      const owner = opt("owner-object-id");
      if (!group || !owner) return ctx.fail("az ad group owner add: error: the following arguments are required: --group/-g, --owner-object-id");
      return operation("entra.group.owner.add", { group, owner }, () => null);
    }
  }
  return null;
}

// ---------- Microsoft Graph PowerShell ----------

type Row = Record<string, string>;
export type GraphResult = { state: CloudState; rows?: Row[]; defaultColumns?: string[]; error?: string };

export const GRAPH_CMDLETS = ["Connect-MgGraph", "Get-MgUser", "New-MgUser", "Update-MgUser", "New-MgInvitation", "Get-MgDomain"];

const NEEDS: Record<string, string[]> = {
  "Get-MgUser": ["User.Read.All", "User.ReadWrite.All"],
  "New-MgUser": ["User.ReadWrite.All"],
  "Update-MgUser": ["User.ReadWrite.All"],
  "New-MgInvitation": ["User.Invite.All"],
  "Get-MgDomain": ["Domain.Read.All", "Directory.Read.All"],
};

function userRow(user: DirUser): Row {
  return {
    DisplayName: user.displayName,
    Id: user.id,
    Mail: user.mail,
    UserPrincipalName: user.upn,
    UserType: user.userType,
    Department: user.department,
    UsageLocation: user.usageLocation,
    AccountEnabled: user.accountEnabled ? "True" : "False",
    CreatedDateTime: user.created,
  };
}

function tableValues(text: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of (text ?? "").split(/;|\n/).map((item) => item.trim()).filter(Boolean)) {
    const at = part.indexOf("=");
    if (at < 0) continue;
    result[part.slice(0, at).trim().toLowerCase()] = part.slice(at + 1).trim().replace(/^['"]|['"]$/g, "");
  }
  return result;
}

/** Run one Microsoft Graph cmdlet. `named` keys are lower-case parameter names, `table` is the text inside @{ ... }. */
export function runGraphCmdlet(state: CloudState, cmdlet: string, named: Map<string, string>, positional: string[], switches: Set<string>, table: string | undefined): GraphResult {
  const dir = dirOf(state);
  const bad = (error: string): GraphResult => ({ state, error });
  if (cmdlet === "Connect-MgGraph") {
    const raw = named.get("scopes") ?? positional[0] ?? "";
    const scopes = raw ? raw.split(",").map((item) => item.trim().replace(/^['"]|['"]$/g, "")).filter(Boolean) : ["User.Read"];
    const next = withDir(state, { ...dir, graph: { connected: true, scopes } });
    return { state: next, rows: [{ Welcome: "Welcome To Microsoft Graph!", Scopes: scopes.join(", "), TenantId: "7d2a91c4-5e3b-4f08-b1a6-0c9e4d83f2a1" }] };
  }
  if (!dir.graph.connected) return bad(`${cmdlet}: Authentication needed. Please call Connect-MgGraph.`);
  const needs = NEEDS[cmdlet] ?? [];
  const granted = dir.graph.scopes.some((scope) => needs.includes(scope));
  if (!granted) return bad(`${cmdlet}: Insufficient privileges to complete the operation. Reconnect with Connect-MgGraph -Scopes "${needs[needs.length - 1]}".`);

  switch (cmdlet) {
    case "Get-MgUser": {
      const id = named.get("userid") ?? positional[0];
      if (id) {
        const user = findUser(dir, id);
        return user ? { state, rows: [userRow(user)], defaultColumns: ["DisplayName", "Id", "Mail", "UserPrincipalName"] } : bad(`Get-MgUser: Resource '${id}' does not exist or one of its queried reference-property objects are not present.`);
      }
      const filtered = filterUsers(dir.users, named.get("filter"));
      if (!filtered) return bad("Get-MgUser: Unsupported or invalid query filter clause. The sim understands forms such as department eq 'Finance' and userType eq 'Guest'.");
      return { state, rows: filtered.map((user) => userRow(user)), defaultColumns: ["DisplayName", "Id", "Mail", "UserPrincipalName"] };
    }
    case "New-MgUser": {
      const profile = tableValues(table);
      for (const [param, label] of [["displayname", "displayName"], ["userprincipalname", "userPrincipalName"], ["mailnickname", "mailNickname"]] as const) {
        if (!named.get(param)) return bad(`New-MgUser: Required property '${label}' is missing.`);
      }
      if (!named.has("accountenabled")) return bad("New-MgUser: Required property 'accountEnabled' is missing.");
      if (!profile.password) return bad("New-MgUser: Required property 'passwordProfile' is missing. Pass -PasswordProfile @{ Password = '...'; ForceChangePasswordNextSignIn = $true }.");
      const result = createUser(state, {
        displayName: named.get("displayname")!,
        upn: named.get("userprincipalname")!,
        mailNickname: named.get("mailnickname")!,
        password: profile.password,
        forceChange: profile.forcechangepasswordnextsignin ?? "false",
        department: named.get("department") ?? "",
        usageLocation: named.get("usagelocation") ?? "",
      });
      if (!result.ok) return bad(result.error.replace(/^ERROR: /, "New-MgUser: "));
      const user = findUser(dirOf(result.state), named.get("userprincipalname")!)!;
      return { state: result.state, rows: [userRow(user)], defaultColumns: ["DisplayName", "Id", "Mail", "UserPrincipalName"] };
    }
    case "Update-MgUser": {
      const id = named.get("userid") ?? positional[0];
      if (!id) return bad("Update-MgUser: Cannot bind argument to parameter 'UserId' because it is null.");
      const result = updateUser(state, given({
        id,
        department: named.get("department") ?? "",
        usageLocation: named.get("usagelocation") ?? "",
        accountEnabled: named.get("accountenabled") ?? "",
        displayName: named.get("displayname") ?? "",
        password: tableValues(table).password ?? "",
        forceChange: tableValues(table).forcechangepasswordnextsignin ?? "",
      }));
      if (!result.ok) return bad(result.error.replace(/^ERROR: /, "Update-MgUser: "));
      return { state: result.state };
    }
    case "New-MgInvitation": {
      const redirect = named.get("inviteredirecturl");
      if (!redirect) return bad("New-MgInvitation: Required property 'inviteRedirectUrl' is missing.");
      const result = invite(state, { email: named.get("invitedUserEmailAddress".toLowerCase()) ?? "", redirect, displayName: named.get("inviteduserdisplayname") ?? "" });
      if (!result.ok) return bad(result.error);
      const guest = result.data.guest as DirUser;
      return {
        state: result.state,
        rows: [{ Id: objectId(dir.seq + 500), InvitedUserDisplayName: guest.displayName, InvitedUserEmailAddress: guest.mail, InviteRedirectUrl: redirect, Status: "PendingAcceptance", InvitedUserId: guest.id }],
      };
    }
    case "Get-MgDomain":
      return { state, rows: dir.domains.map((domain) => ({ Id: domain.name, IsVerified: domain.verified ? "True" : "False", IsDefault: domain.isDefault ? "True" : "False" })) };
  }
  return bad(`${cmdlet}: not supported in the sim.`);
}
