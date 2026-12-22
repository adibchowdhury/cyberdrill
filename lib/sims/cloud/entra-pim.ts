import type { OpResult } from "./ops";
import { dirOf, findUser, objectId } from "./entra";
import { ADMIN_ROLES, METHOD_LABEL, methodsOf, rolesOf } from "./entra-ca";
import type { AccessReview, AuthMethod, CloudState, DirUser, Directory, PimActivation, PimSettings, PimState } from "./types";

/**
 * Privileged Identity Management for Microsoft Entra roles: eligible and permanent assignments, activation with
 * role settings and approval, and access reviews. The portal's PIM pages and the Microsoft Graph PowerShell
 * cmdlets call the same functions. Permanent active roles stay in `Directory.roles`.
 */

type Params = Record<string, string>;
const fail = (state: CloudState, error: string): OpResult => ({ ok: false, state, error });
const ok = (state: CloudState, created: string, data: Record<string, unknown> = {}): OpResult => ({ ok: true, state, created, data });
const norm = (text: string) => text.trim().toLowerCase();
const withDir = (state: CloudState, directory: Directory): CloudState => ({ ...state, directory });

export const GLOBAL_ADMIN = "Global Administrator";
export const ROLE_IDS: Record<string, string> = {
  "Global Administrator": "62e90394-69f5-4237-9190-012177145e10",
  "User Administrator": "fe930be7-5e62-47db-91af-98c3a49a38b1",
  "Helpdesk Administrator": "729827e3-9c14-49f7-bb1b-9608f156bbb8",
  "Exchange Administrator": "29232cdf-9323-42fd-ade2-1d097af3e4de",
};
export const DEFAULT_SETTINGS: PimSettings = { maxHours: 8, justification: true, ticket: false, mfa: true, approval: false, approvers: [] };

export const pimOf = (dir: Directory): PimState => dir.pim ?? { eligible: {}, settings: {}, activations: [], reviews: [] };
export const settingsFor = (dir: Directory, role: string): PimSettings => pimOf(dir).settings[role] ?? DEFAULT_SETTINGS;
export const eligibleRoles = (dir: Directory, user: DirUser): string[] => pimOf(dir).eligible[user.id] ?? [];
export const activeActivations = (dir: Directory) => pimOf(dir).activations.filter((item) => item.status === "active");

export function findRole(text: string): string | undefined {
  const wanted = norm(text);
  return ADMIN_ROLES.find((role) => norm(role) === wanted || ROLE_IDS[role] === wanted);
}

/** People who hold the role as a permanent active assignment. */
export const permanentHolders = (dir: Directory, role: string) => dir.users.filter((user) => rolesOf(dir, user).includes(role));

function setPim(state: CloudState, change: Partial<PimState>): CloudState {
  const dir = dirOf(state);
  return withDir(state, { ...dir, pim: { ...pimOf(dir), ...change } });
}

function userAndRole(state: CloudState, p: Params): { user: DirUser; role: string } | string {
  const dir = dirOf(state);
  const user = findUser(dir, p.user ?? "");
  if (!user) return `The user '${p.user ?? ""}' was not found in the tenant.`;
  const role = findRole(p.role ?? "");
  if (!role) return `Unknown directory role '${p.role ?? ""}'. Roles in this tenant: ${ADMIN_ROLES.join(", ")}.`;
  return { user, role };
}

// ---------- assignments ----------

function assign(state: CloudState, p: Params): OpResult {
  const found = userAndRole(state, p);
  if (typeof found === "string") return fail(state, found);
  const { user, role } = found;
  const dir = dirOf(state);
  const kind = norm(p.type ?? "eligible");
  if (user.userType !== "Member") return fail(state, "Only a member of this tenant can hold a directory role.");
  if (kind.startsWith("elig")) {
    if (eligibleRoles(dir, user).includes(role)) return fail(state, `${user.displayName} is already eligible for ${role}.`);
    const eligible = { ...pimOf(dir).eligible, [user.id]: [...eligibleRoles(dir, user), role] };
    return ok(setPim(state, { eligible }), `${user.displayName} is now eligible for ${role}.`);
  }
  if (!/^(active|permanent)/.test(kind)) return fail(state, "Assignment type must be Eligible or Active.");
  if (rolesOf(dir, user).includes(role)) return fail(state, `${user.displayName} already holds ${role}.`);
  const roles = { ...(dir.roles ?? {}), [user.id]: [...rolesOf(dir, user), role] };
  return ok(withDir(state, { ...dir, roles }), `${user.displayName} now holds ${role} permanently.`);
}

function unassign(state: CloudState, p: Params): OpResult {
  const found = userAndRole(state, p);
  if (typeof found === "string") return fail(state, found);
  const { user, role } = found;
  const dir = dirOf(state);
  const kind = norm(p.type ?? "active");
  if (kind.startsWith("elig")) {
    if (!eligibleRoles(dir, user).includes(role)) return fail(state, `${user.displayName} is not eligible for ${role}.`);
    const eligible = { ...pimOf(dir).eligible, [user.id]: eligibleRoles(dir, user).filter((item) => item !== role) };
    return ok(setPim(state, { eligible }), `${user.displayName} is no longer eligible for ${role}.`);
  }
  if (!rolesOf(dir, user).includes(role)) return fail(state, `${user.displayName} does not hold ${role} as a permanent assignment.`);
  if (role === GLOBAL_ADMIN && permanentHolders(dir, role).length <= 1) return fail(state, "The role assignment can't be removed because it would leave the tenant without a permanent Global Administrator. Create the emergency access accounts first.");
  const roles = { ...(dir.roles ?? {}), [user.id]: rolesOf(dir, user).filter((item) => item !== role) };
  return ok(withDir(state, { ...dir, roles }), `${user.displayName} no longer holds ${role}.`);
}

// ---------- registered methods ----------

function addMethod(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const user = findUser(dir, p.user ?? "");
  if (!user) return fail(state, `The user '${p.user ?? ""}' was not found in the tenant.`);
  const key = norm(p.method ?? "fido2");
  const method: AuthMethod | undefined = key.includes("fido") || key.includes("key") ? "fido2" : key.includes("auth") ? "microsoftAuthenticator" : undefined;
  if (!method) return fail(state, "Choose FIDO2 security key or Microsoft Authenticator.");
  if (methodsOf(dir, user).includes(method)) return fail(state, `${user.displayName} already has ${METHOD_LABEL[method]} registered.`);
  const methods = { ...(dir.methods ?? {}), [user.id]: [...methodsOf(dir, user), method] };
  return ok(withDir(state, { ...dir, methods }), `${METHOD_LABEL[method]} registered for ${user.displayName}.`);
}

function removeMethod(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const user = findUser(dir, p.user ?? "");
  if (!user) return fail(state, `The user '${p.user ?? ""}' was not found in the tenant.`);
  if (!methodsOf(dir, user).includes("phone")) return fail(state, `${user.displayName} has no phone number registered.`);
  const methods = { ...(dir.methods ?? {}), [user.id]: methodsOf(dir, user).filter((item) => item !== "phone") };
  return ok(withDir(state, { ...dir, methods }), `The phone number was removed from ${user.displayName}.`);
}

// ---------- role settings ----------

function parseSwitch(text: string | undefined, fallback: boolean) {
  if (text === undefined || text === "") return fallback;
  return /^(true|on|yes|1)$/i.test(text.trim());
}

function updateSettings(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const role = findRole(p.role ?? "");
  if (!role) return fail(state, `Unknown directory role '${p.role ?? ""}'. Roles in this tenant: ${ADMIN_ROLES.join(", ")}.`);
  const hours = Number(p.maxHours ?? settingsFor(dir, role).maxHours);
  if (!Number.isFinite(hours) || hours < 0.5 || hours > 24) return fail(state, "The maximum activation duration must be between 0.5 and 24 hours.");
  const current = settingsFor(dir, role);
  const approval = parseSwitch(p.approval, current.approval);
  const approvers: string[] = [];
  for (const key of (p.approvers ?? "").split(",").map((item) => item.trim()).filter(Boolean)) {
    const user = findUser(dir, key);
    if (!user) return fail(state, `The approver '${key}' was not found in the tenant.`);
    approvers.push(user.id);
  }
  const chosen = p.approvers === undefined ? current.approvers : [...new Set(approvers)];
  if (approval && !chosen.length) return fail(state, "Choose at least one approver. Approval is required but nobody can approve.");
  const settings: PimSettings = { maxHours: hours, justification: parseSwitch(p.justification, current.justification), ticket: parseSwitch(p.ticket, current.ticket), mfa: parseSwitch(p.mfa, current.mfa), approval, approvers: chosen };
  return ok(setPim(state, { settings: { ...pimOf(dir).settings, [role]: settings } }), `Role settings for ${role} updated.`);
}

// ---------- activation ----------

function activate(state: CloudState, p: Params): OpResult {
  const found = userAndRole(state, p);
  if (typeof found === "string") return fail(state, found);
  const { user, role } = found;
  const dir = dirOf(state);
  const pim = pimOf(dir);
  if (!eligibleRoles(dir, user).includes(role)) return fail(state, `The role assignment request failed: ${user.displayName} is not eligible for ${role}.`);
  if (pim.activations.some((item) => item.userId === user.id && item.role === role)) return fail(state, `${user.displayName} already has an activation of ${role}.`);
  const rules = settingsFor(dir, role);
  const justification = (p.justification ?? "").trim();
  const ticket = (p.ticket ?? "").trim();
  if (rules.justification && !justification) return fail(state, "The role requires a justification. Say why you need it.");
  if (rules.ticket && !ticket) return fail(state, "The role requires ticket information. Enter the ticket number for this work.");
  const hours = p.hours ? Number(p.hours) : rules.maxHours;
  if (!Number.isFinite(hours) || hours < 0.5) return fail(state, "The activation duration must be at least 0.5 hours.");
  if (hours > rules.maxHours) return fail(state, `The activation duration can't be longer than the ${rules.maxHours} hours this role allows.`);
  if (rules.mfa && !methodsOf(dir, user).length) return fail(state, `${role} requires multifactor authentication on activation, and ${user.displayName} has no method registered.`);
  const activation: PimActivation = { id: `act-${pim.activations.length + 1}`, userId: user.id, role, justification, ticket, hours, status: rules.approval ? "pendingApproval" : "active", approvedBy: "" };
  const message = rules.approval ? `The request to activate ${role} is waiting for approval.` : `${role} is active for ${user.displayName} for ${hours} hours.`;
  return ok(setPim(state, { activations: [...pim.activations, activation] }), message, { activation });
}

function approve(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const pim = pimOf(dir);
  const request = pim.activations.find((item) => item.id === p.request);
  if (!request) return fail(state, `The request '${p.request ?? ""}' was not found.`);
  if (request.status !== "pendingApproval") return fail(state, "That request is not waiting for approval.");
  const approver = findUser(dir, p.approver ?? "");
  if (!approver) return fail(state, `The user '${p.approver ?? ""}' was not found in the tenant.`);
  if (!settingsFor(dir, request.role).approvers.includes(approver.id)) return fail(state, `${approver.displayName} is not an approver for ${request.role}.`);
  if (approver.id === request.userId) return fail(state, "You can't approve your own request.");
  const activations = pim.activations.map((item): PimActivation => (item === request ? { ...item, status: "active", approvedBy: approver.id } : item));
  return ok(setPim(state, { activations }), `${request.role} is active until the time limit ends.`);
}

function end(state: CloudState, p: Params): OpResult {
  const pim = pimOf(dirOf(state));
  if (!pim.activations.some((item) => item.id === p.request)) return fail(state, `The request '${p.request ?? ""}' was not found.`);
  return ok(setPim(state, { activations: pim.activations.filter((item) => item.id !== p.request) }), "The activation ended.");
}

// ---------- access reviews ----------

function createReview(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const pim = pimOf(dir);
  const name = (p.name ?? "").trim();
  if (!name) return fail(state, "Fill in a name for the access review.");
  if (pim.reviews.some((item) => norm(item.name) === norm(name))) return fail(state, `An access review named '${name}' already exists.`);
  const role = findRole(p.role ?? "");
  if (!role) return fail(state, `Unknown directory role '${p.role ?? ""}'. Roles in this tenant: ${ADMIN_ROLES.join(", ")}.`);
  const reviewers: string[] = [];
  for (const key of (p.reviewers ?? "").split(",").map((item) => item.trim()).filter(Boolean)) {
    const user = findUser(dir, key);
    if (!user) return fail(state, `The reviewer '${key}' was not found in the tenant.`);
    reviewers.push(user.id);
  }
  if (!reviewers.length) return fail(state, "Choose at least one reviewer.");
  const recurrence = norm(p.recurrence ?? "quarterly") as AccessReview["recurrence"];
  if (!["weekly", "monthly", "quarterly", "annual"].includes(recurrence)) return fail(state, "Recurrence must be weekly, monthly, quarterly or annual.");
  const noResponse = norm(p.noResponse ?? "remove").startsWith("remove") ? "remove" : "keep";
  const review: AccessReview = { id: `rev-${pim.reviews.length + 1}`, name, role, reviewers, recurrence, autoApply: parseSwitch(p.autoApply, false), noResponse };
  return ok(setPim(state, { reviews: [...pim.reviews, review] }), `Access review ${name} created.`, { review });
}

const OPS: Record<string, (state: CloudState, p: Params) => OpResult> = {
  "entra.pim.assign": assign,
  "entra.pim.remove": unassign,
  "entra.pim.settings": updateSettings,
  "entra.pim.activate": activate,
  "entra.pim.approve": approve,
  "entra.pim.end": end,
  "entra.review.create": createReview,
  "entra.method.add": addMethod,
  "entra.method.remove": removeMethod,
};

/** Run one PIM operation. Returns null when `op` is not one of them. */
export function runPimOp(state: CloudState, op: string, params: Params): OpResult | null {
  const handler = OPS[op];
  return handler ? handler(state, Object.fromEntries(Object.entries(params).filter(([, value]) => value !== ""))) : null;
}

// ---------- Microsoft Graph PowerShell ----------

type Row = Record<string, string>;
export type PimGraphResult = { state: CloudState; rows?: Row[]; defaultColumns?: string[]; error?: string };

export const PIM_CMDLETS = [
  "Get-MgRoleManagementDirectoryRoleDefinition",
  "Get-MgRoleManagementDirectoryRoleAssignmentScheduleInstance",
  "Get-MgRoleManagementDirectoryRoleEligibilityScheduleInstance",
  "New-MgRoleManagementDirectoryRoleEligibilityScheduleRequest",
  "New-MgRoleManagementDirectoryRoleAssignmentScheduleRequest",
];

const READ = ["RoleManagement.Read.Directory", "RoleManagement.ReadWrite.Directory", "Directory.Read.All"];
const WRITE = ["RoleManagement.ReadWrite.Directory"];
const NEEDS: Record<string, string[]> = {
  "Get-MgRoleManagementDirectoryRoleDefinition": READ,
  "Get-MgRoleManagementDirectoryRoleAssignmentScheduleInstance": READ,
  "Get-MgRoleManagementDirectoryRoleEligibilityScheduleInstance": READ,
  "New-MgRoleManagementDirectoryRoleEligibilityScheduleRequest": WRITE,
  "New-MgRoleManagementDirectoryRoleAssignmentScheduleRequest": WRITE,
};

function tableValue(table: string | undefined, key: string) {
  for (const part of (table ?? "").split(/;|\n/)) {
    const at = part.indexOf("=");
    if (at > 0 && norm(part.slice(0, at)) === key) return part.slice(at + 1).trim().replace(/^['"]|['"]$/g, "");
  }
  return "";
}

export function runPimCmdlet(state: CloudState, cmdlet: string, named: Map<string, string>, table: string | undefined): PimGraphResult {
  const dir = dirOf(state);
  const bad = (error: string): PimGraphResult => ({ state, error });
  if (!dir.graph.connected) return bad(`${cmdlet}: Authentication needed. Please call Connect-MgGraph.`);
  const needs = NEEDS[cmdlet];
  if (!dir.graph.scopes.some((scope) => needs.includes(scope))) return bad(`${cmdlet}: Insufficient privileges to complete the operation. Reconnect with Connect-MgGraph -Scopes "${needs[0]}".`);
  const principal = (id: string) => dir.users.find((user) => user.id === id)?.upn ?? id;
  const roleOf = (id: string) => ADMIN_ROLES.find((role) => ROLE_IDS[role] === id) ?? id;
  const START = "2026-12-21T09:00:00Z";
  const pim = pimOf(dir);

  switch (cmdlet) {
    case "Get-MgRoleManagementDirectoryRoleDefinition": {
      const filter = /displayName\s+eq\s+'([^']*)'/i.exec(named.get("filter") ?? "")?.[1];
      const roles = ADMIN_ROLES.filter((role) => !filter || norm(role) === norm(filter));
      return { state, rows: roles.map((role) => ({ DisplayName: role, Id: ROLE_IDS[role], IsBuiltIn: "True" })), defaultColumns: ["DisplayName", "Id", "IsBuiltIn"] };
    }
    case "Get-MgRoleManagementDirectoryRoleAssignmentScheduleInstance": {
      const rows: Row[] = [];
      for (const user of dir.users) for (const role of rolesOf(dir, user)) rows.push({ PrincipalId: user.id, RoleDefinitionId: ROLE_IDS[role], AssignmentType: "Assigned", StartDateTime: START, EndDateTime: "", Principal: user.upn, Role: role });
      for (const item of pim.activations.filter((entry) => entry.status === "active")) rows.push({ PrincipalId: item.userId, RoleDefinitionId: ROLE_IDS[item.role], AssignmentType: "Activated", StartDateTime: START, EndDateTime: `+${item.hours}h`, Principal: principal(item.userId), Role: item.role });
      return { state, rows, defaultColumns: ["Principal", "Role", "AssignmentType", "StartDateTime", "EndDateTime"] };
    }
    case "Get-MgRoleManagementDirectoryRoleEligibilityScheduleInstance": {
      const rows: Row[] = [];
      for (const user of dir.users) for (const role of eligibleRoles(dir, user)) rows.push({ PrincipalId: user.id, RoleDefinitionId: ROLE_IDS[role], StartDateTime: START, EndDateTime: "", Principal: user.upn, Role: role });
      return { state, rows, defaultColumns: ["Principal", "Role", "StartDateTime", "EndDateTime"] };
    }
    default: {
      const action = norm(named.get("action") ?? "");
      const who = named.get("principalid");
      const roleId = named.get("roledefinitionid");
      if (!action) return bad(`${cmdlet}: Required property 'action' is missing. Use -Action adminAssign, adminRemove or selfActivate.`);
      if (!who) return bad(`${cmdlet}: Required property 'principalId' is missing.`);
      if (!roleId) return bad(`${cmdlet}: Required property 'roleDefinitionId' is missing.`);
      const role = roleOf(roleId);
      const params: Params = { user: who, role };
      const row = (type: string): Row => ({ Id: objectId(pim.activations.length + 900), Action: named.get("action") ?? "", PrincipalId: findUser(dir, who)?.id ?? who, RoleDefinitionId: roleId, Status: type });
      if (cmdlet === "New-MgRoleManagementDirectoryRoleEligibilityScheduleRequest") {
        if (action !== "adminassign" && action !== "adminremove") return bad(`${cmdlet}: The action '${named.get("action")}' is not valid here. Use adminAssign or adminRemove.`);
        const result = action === "adminassign" ? assign(state, { ...params, type: "eligible" }) : unassign(state, { ...params, type: "eligible" });
        return result.ok ? { state: result.state, rows: [row("Provisioned")], defaultColumns: ["Id", "Action", "PrincipalId", "Status"] } : bad(`${cmdlet}: ${result.error}`);
      }
      if (action === "selfactivate") {
        const result = activate(state, { ...params, justification: named.get("justification") ?? "", ticket: tableValue(table, "ticketnumber"), hours: "" });
        return result.ok ? { state: result.state, rows: [row(settingsFor(dir, role).approval ? "PendingApproval" : "Provisioned")], defaultColumns: ["Id", "Action", "PrincipalId", "Status"] } : bad(`${cmdlet}: ${result.error}`);
      }
      if (action !== "adminassign" && action !== "adminremove") return bad(`${cmdlet}: The action '${named.get("action")}' is not valid here. Use adminAssign, adminRemove or selfActivate.`);
      const result = action === "adminassign" ? assign(state, { ...params, type: "active" }) : unassign(state, { ...params, type: "active" });
      return result.ok ? { state: result.state, rows: [row("Provisioned")], defaultColumns: ["Id", "Action", "PrincipalId", "Status"] } : bad(`${cmdlet}: ${result.error}`);
    }
  }
}
