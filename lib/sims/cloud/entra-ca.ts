import type { OpResult } from "./ops";
import { dirOf, findUser, objectId } from "./entra";
import type { AuthMethod, CaPolicy, CaState, CloudState, DirSignIn, DirUser, Directory } from "./types";

/**
 * Conditional Access, registered sign-in methods and the sign-in log for the Microsoft Entra ID directory.
 * The portal's Security pages and the Microsoft Graph PowerShell cmdlets call the same functions.
 */

type Params = Record<string, string>;
const fail = (state: CloudState, error: string): OpResult => ({ ok: false, state, error });
const ok = (state: CloudState, created: string, data: Record<string, unknown> = {}): OpResult => ({ ok: true, state, created, data });
const norm = (text: string) => text.trim().toLowerCase();
const withDir = (state: CloudState, directory: Directory): CloudState => ({ ...state, directory });

export const ADMIN_ROLES = ["Global Administrator", "User Administrator", "Helpdesk Administrator", "Exchange Administrator"];

export const CA_STATE_LABEL: Record<CaState, string> = { enabled: "On", disabled: "Off", enabledForReportingButNotEnforced: "Report-only" };
export const CA_GRANT_LABEL: Record<CaPolicy["grant"], string> = { mfa: "Require multifactor authentication", phishingResistant: "Require authentication strength: Phishing-resistant MFA", block: "Block access" };

export const METHOD_LABEL: Record<AuthMethod, string> = {
  microsoftAuthenticator: "Microsoft Authenticator",
  fido2: "FIDO2 security key",
  phone: "Phone (SMS or call)",
  temporaryAccessPass: "Temporary Access Pass",
};
const METHOD_TYPE: Record<AuthMethod, string> = {
  microsoftAuthenticator: "#microsoft.graph.microsoftAuthenticatorAuthenticationMethod",
  fido2: "#microsoft.graph.fido2AuthenticationMethod",
  phone: "#microsoft.graph.phoneAuthenticationMethod",
  temporaryAccessPass: "#microsoft.graph.temporaryAccessPassAuthenticationMethod",
};

export function rolesOf(dir: Directory, user: DirUser): string[] {
  return dir.roles?.[user.id] ?? [];
}
export function methodsOf(dir: Directory, user: DirUser): AuthMethod[] {
  return dir.methods?.[user.id] ?? [];
}

export function findPolicy(dir: Directory, key: string): CaPolicy | undefined {
  const wanted = norm(key);
  return (dir.caPolicies ?? []).find((policy) => policy.id === wanted || norm(policy.displayName) === wanted);
}

function appliesToUser(policy: CaPolicy, dir: Directory, user: DirUser) {
  if (policy.excludeUsers.includes(user.id)) return false;
  if (policy.includeAll) return true;
  return rolesOf(dir, user).some((role) => policy.includeRoles.includes(role));
}

/** Can this person meet the policy's grant control with the methods they have registered? */
export function canMeetGrant(dir: Directory, policy: CaPolicy, user: DirUser) {
  if (policy.grant === "block") return false;
  const methods = methodsOf(dir, user);
  if (policy.grant === "phishingResistant") return methods.includes("fido2");
  return methods.length > 0;
}

/** People the policy covers who have no registered method that meets it: they would be locked out. */
export function lockedOutBy(dir: Directory, policy: CaPolicy): DirUser[] {
  if (policy.grant === "block") return [];
  return dir.users.filter((user) => user.accountEnabled && appliesToUser(policy, dir, user) && !canMeetGrant(dir, policy, user));
}

export type PolicyResult = "notApplied" | "success" | "failure" | "interrupted";

/** What one policy does to one logged sign-in. */
export function evaluate(dir: Directory, policy: CaPolicy, signIn: DirSignIn): PolicyResult {
  const user = findUser(dir, signIn.upn);
  if (!user || !appliesToUser(policy, dir, user)) return "notApplied";
  if (policy.clientApps === "legacy" && !signIn.legacy) return "notApplied";
  if (policy.grant === "block") return "failure";
  // Legacy protocols and scripts cannot answer a prompt.
  if (signIn.legacy || !signIn.interactive) return "failure";
  const proofGood = policy.grant === "phishingResistant" ? signIn.proof === "phishingResistant" : signIn.proof !== "password";
  if (proofGood) return "success";
  return canMeetGrant(dir, policy, user) ? "interrupted" : "failure";
}

/** The result text the sign-in log shows for a policy: report-only policies are prefixed as in Entra. */
export function resultText(policy: CaPolicy, result: PolicyResult): string | null {
  if (policy.state === "disabled") return null;
  if (policy.state === "enabledForReportingButNotEnforced") return `reportOnly${result[0].toUpperCase()}${result.slice(1)}`;
  return result === "interrupted" ? "success" : result;
}

export function signInRows(dir: Directory) {
  return (dir.signIns ?? []).map((signIn) => {
    const applied = (dir.caPolicies ?? [])
      .map((policy) => ({ policy, text: resultText(policy, evaluate(dir, policy, signIn)) }))
      .filter((item): item is { policy: CaPolicy; text: string } => Boolean(item.text) && !/NotApplied$|^notApplied$/.test(item.text ?? ""));
    return { signIn, applied };
  });
}

// ---------- operations ----------

function stateOf(text: string | undefined): CaState | null {
  const value = norm(text ?? "").replace(/[\s_-]+/g, "");
  if (["on", "enabled"].includes(value)) return "enabled";
  if (["off", "disabled"].includes(value)) return "disabled";
  if (["reportonly", "enabledforreportingbutnotenforced"].includes(value)) return "enabledForReportingButNotEnforced";
  return null;
}

function createPolicy(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const name = p.displayName?.trim();
  if (!name) return fail(state, "Fill in a name for the policy.");
  if ((dir.caPolicies ?? []).some((policy) => norm(policy.displayName) === norm(name))) return fail(state, `A policy named '${name}' already exists.`);
  const chosen = stateOf(p.state ?? "report-only");
  if (!chosen) return fail(state, "Policy state must be On, Off or Report-only.");
  const scope = norm(p.scope ?? "roles");
  if (!/^(all|roles|directory)/.test(scope)) return fail(state, "Users must be a set of directory roles or all users.");
  const includeAll = scope.startsWith("all");
  const roles = (p.roles ?? "").split(",").map((item) => item.trim()).filter(Boolean);
  if (!includeAll && !roles.length) return fail(state, "Choose at least one directory role, or target all users.");
  const known = roles.map((role) => ADMIN_ROLES.find((item) => norm(item) === norm(role)));
  const unknown = roles.filter((_, index) => !known[index]);
  if (unknown.length) return fail(state, `Unknown directory role: ${unknown.join(", ")}. Roles in this tenant: ${ADMIN_ROLES.join(", ")}.`);
  const excluded: string[] = [];
  for (const key of (p.exclude ?? "").split(",").map((item) => item.trim()).filter(Boolean)) {
    const user = findUser(dir, key);
    if (!user) return fail(state, `The user '${key}' was not found in the tenant.`);
    excluded.push(user.id);
  }
  const apps = norm(p.clientApps ?? "all").startsWith("legacy") ? "legacy" : "all";
  const grantKey = norm(p.grant ?? "mfa");
  const grant: CaPolicy["grant"] = grantKey.startsWith("block") ? "block" : grantKey.startsWith("phishing") ? "phishingResistant" : "mfa";
  if (includeAll && !excluded.length && grant === "block" && apps === "all") return fail(state, "A block policy for all users and all apps with no exclusions would lock everyone out. Exclude the emergency access accounts.");
  const policy: CaPolicy = {
    id: objectId(dir.seq + 4000),
    displayName: name,
    state: chosen,
    includeAll,
    includeRoles: includeAll ? [] : known.filter((role): role is string => Boolean(role)),
    excludeUsers: excluded,
    clientApps: apps,
    grant,
    wasReportOnly: chosen === "enabledForReportingButNotEnforced",
  };
  return ok(withDir(state, { ...dir, seq: dir.seq + 1, caPolicies: [...(dir.caPolicies ?? []), policy] }), `Policy ${name} created.`, { policy });
}

function setPolicyState(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const policy = findPolicy(dir, p.policy ?? "");
  if (!policy) return fail(state, `Policy '${p.policy ?? ""}' was not found.`);
  const chosen = stateOf(p.state);
  if (!chosen) return fail(state, "Policy state must be On, Off or Report-only.");
  const updated: CaPolicy = { ...policy, state: chosen, wasReportOnly: policy.wasReportOnly || chosen === "enabledForReportingButNotEnforced" };
  return ok(withDir(state, { ...dir, caPolicies: (dir.caPolicies ?? []).map((item) => (item === policy ? updated : item)) }), `Policy ${policy.displayName} is now ${CA_STATE_LABEL[chosen]}.`, { policy: updated });
}

function excludeUser(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const policy = findPolicy(dir, p.policy ?? "");
  if (!policy) return fail(state, `Policy '${p.policy ?? ""}' was not found.`);
  const user = findUser(dir, p.user ?? "");
  if (!user) return fail(state, `The user '${p.user ?? ""}' was not found in the tenant.`);
  const remove = /^(true|1|yes)$/i.test(p.remove ?? "");
  const excludeUsers = remove ? policy.excludeUsers.filter((id) => id !== user.id) : [...new Set([...policy.excludeUsers, user.id])];
  const updated = { ...policy, excludeUsers };
  return ok(withDir(state, { ...dir, caPolicies: (dir.caPolicies ?? []).map((item) => (item === policy ? updated : item)) }), `${user.displayName} ${remove ? "is no longer excluded from" : "is excluded from"} ${policy.displayName}.`, { policy: updated });
}

function deletePolicy(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const policy = findPolicy(dir, p.policy ?? "");
  if (!policy) return fail(state, `Policy '${p.policy ?? ""}' was not found.`);
  return ok(withDir(state, { ...dir, caPolicies: (dir.caPolicies ?? []).filter((item) => item !== policy) }), `Policy ${policy.displayName} deleted.`);
}

/** Issue a Temporary Access Pass so the person can register a real method. It counts as a method for the policies, until used. */
export function issuePass(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const user = findUser(dir, p.user ?? "");
  if (!user) return fail(state, `Resource '${p.user ?? ""}' does not exist or one of its queried reference-property objects are not present.`);
  if (user.userType !== "Member") return fail(state, "A Temporary Access Pass can only be issued to a member of this tenant.");
  const have = methodsOf(dir, user);
  if (have.includes("temporaryAccessPass")) return fail(state, "The user already has a Temporary Access Pass. Remove it before issuing another.");
  const methods = { ...(dir.methods ?? {}), [user.id]: [...have, "temporaryAccessPass" as const] };
  return ok(withDir(state, { ...dir, methods }), `Temporary Access Pass issued to ${user.displayName}.`, { user });
}

const OPS: Record<string, (state: CloudState, p: Params) => OpResult> = {
  "entra.ca.create": createPolicy,
  "entra.ca.state": setPolicyState,
  "entra.ca.exclude": excludeUser,
  "entra.ca.delete": deletePolicy,
  "entra.method.pass": issuePass,
};

/** Run one Conditional Access operation. Returns null when `op` is not one of them. */
export function runCaOp(state: CloudState, op: string, params: Params): OpResult | null {
  const handler = OPS[op];
  return handler ? handler(state, Object.fromEntries(Object.entries(params).filter(([, value]) => value !== ""))) : null;
}

// ---------- Microsoft Graph PowerShell ----------

type Row = Record<string, string>;
export type CaGraphResult = { state: CloudState; rows?: Row[]; defaultColumns?: string[]; error?: string };

export const CA_CMDLETS = ["Get-MgUserAuthenticationMethod", "New-MgUserAuthenticationTemporaryAccessPassMethod", "Get-MgIdentityConditionalAccessPolicy", "Update-MgIdentityConditionalAccessPolicy", "Get-MgAuditLogSignIn"];

const NEEDS: Record<string, string[]> = {
  "Get-MgUserAuthenticationMethod": ["UserAuthenticationMethod.Read.All", "UserAuthenticationMethod.ReadWrite.All"],
  "New-MgUserAuthenticationTemporaryAccessPassMethod": ["UserAuthenticationMethod.ReadWrite.All"],
  "Get-MgIdentityConditionalAccessPolicy": ["Policy.Read.All", "Policy.ReadWrite.ConditionalAccess"],
  "Update-MgIdentityConditionalAccessPolicy": ["Policy.ReadWrite.ConditionalAccess"],
  "Get-MgAuditLogSignIn": ["AuditLog.Read.All"],
};

function policyRow(dir: Directory, policy: CaPolicy): Row {
  const names = (ids: string[]) => ids.map((id) => dir.users.find((user) => user.id === id)?.upn ?? id).join(", ");
  return {
    DisplayName: policy.displayName,
    Id: policy.id,
    State: policy.state,
    Users: policy.includeAll ? "All" : policy.includeRoles.join(", "),
    ExcludeUsers: names(policy.excludeUsers),
    ClientAppTypes: policy.clientApps === "legacy" ? "exchangeActiveSync, other" : "all",
    GrantControl: policy.grant === "block" ? "block" : policy.grant === "mfa" ? "mfa" : "authenticationStrength: Phishing-resistant MFA",
  };
}

export function runCaCmdlet(state: CloudState, cmdlet: string, named: Map<string, string>, positional: string[]): CaGraphResult {
  const dir = dirOf(state);
  const bad = (error: string): CaGraphResult => ({ state, error });
  if (!dir.graph.connected) return bad(`${cmdlet}: Authentication needed. Please call Connect-MgGraph.`);
  const needs = NEEDS[cmdlet] ?? [];
  if (!dir.graph.scopes.some((scope) => needs.includes(scope))) return bad(`${cmdlet}: Insufficient privileges to complete the operation. Reconnect with Connect-MgGraph -Scopes "${needs[0]}".`);

  switch (cmdlet) {
    case "Get-MgUserAuthenticationMethod": {
      const id = named.get("userid") ?? positional[0];
      if (!id) return bad("Get-MgUserAuthenticationMethod: Cannot bind argument to parameter 'UserId' because it is null.");
      const user = findUser(dir, id);
      if (!user) return bad(`Get-MgUserAuthenticationMethod: Resource '${id}' does not exist or one of its queried reference-property objects are not present.`);
      const rows = [{ Id: "28c10230-6103-485e-b985-444c60001490", AuthenticationMethod: "#microsoft.graph.passwordAuthenticationMethod", User: user.upn }];
      methodsOf(dir, user).forEach((method, index) => rows.push({ Id: `${index + 1}b7d4c10-5a2e-4f3b-9c61-8e0d3a7f21c${index}`, AuthenticationMethod: METHOD_TYPE[method], User: user.upn }));
      return { state, rows, defaultColumns: ["Id", "AuthenticationMethod"] };
    }
    case "New-MgUserAuthenticationTemporaryAccessPassMethod": {
      const id = named.get("userid") ?? positional[0];
      if (!id) return bad("New-MgUserAuthenticationTemporaryAccessPassMethod: Cannot bind argument to parameter 'UserId' because it is null.");
      const result = issuePass(state, { user: id });
      if (!result.ok) return bad(`New-MgUserAuthenticationTemporaryAccessPassMethod: ${result.error}`);
      return { state: result.state, rows: [{ Id: "5e2b8f90-31c4-4a7d-8b0e-1d6c97a4f302", IsUsableOnce: "True", LifetimeInMinutes: "60", MethodUsabilityReason: "EnabledByPolicy", TemporaryAccessPass: "Hk3-9Qz-4Vm-7Tn" }], defaultColumns: ["Id", "IsUsableOnce", "LifetimeInMinutes", "TemporaryAccessPass"] };
    }
    case "Get-MgIdentityConditionalAccessPolicy": {
      const id = named.get("conditionalaccesspolicyid") ?? positional[0];
      const policies = dir.caPolicies ?? [];
      if (id) {
        const policy = findPolicy(dir, id);
        return policy ? { state, rows: [policyRow(dir, policy)], defaultColumns: ["DisplayName", "Id", "State"] } : bad(`Get-MgIdentityConditionalAccessPolicy: Resource '${id}' does not exist or one of its queried reference-property objects are not present.`);
      }
      return { state, rows: policies.map((policy) => policyRow(dir, policy)), defaultColumns: ["DisplayName", "Id", "State"] };
    }
    case "Update-MgIdentityConditionalAccessPolicy": {
      const id = named.get("conditionalaccesspolicyid") ?? positional[0];
      if (!id) return bad("Update-MgIdentityConditionalAccessPolicy: Cannot bind argument to parameter 'ConditionalAccessPolicyId' because it is null.");
      const wanted = named.get("state");
      if (!wanted) return bad("Update-MgIdentityConditionalAccessPolicy: The sim changes a policy's state: pass -State enabled, disabled or enabledForReportingButNotEnforced.");
      if (!["enabled", "disabled", "enabledforreportingbutnotenforced"].includes(norm(wanted))) return bad(`Update-MgIdentityConditionalAccessPolicy: '${wanted}' is not a valid state. Use enabled, disabled or enabledForReportingButNotEnforced.`);
      const result = setPolicyState(state, { policy: id, state: wanted });
      if (!result.ok) return bad(`Update-MgIdentityConditionalAccessPolicy: ${result.error}`);
      return { state: result.state };
    }
    case "Get-MgAuditLogSignIn": {
      const filter = named.get("filter") ?? "";
      const who = /userPrincipalName\s+eq\s+'([^']*)'/i.exec(filter)?.[1];
      const detailed = (dir.signIns ?? []).some((item) => item.ip);
      const rows = signInRows(dir)
        .filter(({ signIn }) => !who || norm(who) === norm(signIn.upn))
        .map(({ signIn, applied }) => ({
          CreatedDateTime: signIn.time,
          UserPrincipalName: signIn.upn,
          AppDisplayName: signIn.app,
          ClientAppUsed: signIn.clientApp,
          IPAddress: signIn.ip ?? "",
          Country: signIn.country ?? "",
          Device: signIn.device ?? "",
          ErrorCode: String(signIn.errorCode ?? 0),
          AuthenticatedWith: signIn.proof === "password" ? "Password" : signIn.proof === "mfa" ? "Password + MFA" : "FIDO2 security key",
          ConditionalAccessStatus: applied.some((item) => item.text === "failure") ? "failure" : applied.some((item) => item.text === "success") ? "success" : "notApplied",
          AppliedConditionalAccessPolicies: applied.map((item) => `${item.policy.displayName}: ${item.text}`).join("; "),
        }));
      const top = Number(named.get("top"));
      return { state, rows: Number.isFinite(top) && top > 0 ? rows.slice(0, top) : rows, defaultColumns: detailed ? ["CreatedDateTime", "UserPrincipalName", "AppDisplayName", "IPAddress", "Country", "Device", "AuthenticatedWith", "ErrorCode"] : ["CreatedDateTime", "UserPrincipalName", "ClientAppUsed", "ConditionalAccessStatus", "AppliedConditionalAccessPolicies"] };
    }
  }
  return bad(`${cmdlet}: not supported in the sim.`);
}
