import type { OpResult } from "./ops";
import { dirOf, findUser } from "./entra";
import { methodsOf } from "./entra-ca";
import type { AuditEvent, CloudState, Directory, RiskState, SecurityState } from "./types";

/**
 * Identity Protection (risky users), session revocation and the directory audit log. The portal's Security
 * pages and the Microsoft Graph PowerShell cmdlets call the same functions.
 */

type Params = Record<string, string>;
const fail = (state: CloudState, error: string): OpResult => ({ ok: false, state, error });
const ok = (state: CloudState, created: string, data: Record<string, unknown> = {}): OpResult => ({ ok: true, state, created, data });
const norm = (text: string) => text.trim().toLowerCase();

export const securityOf = (dir: Directory): SecurityState => dir.security ?? { risk: {}, audit: [], revoked: [] };
export const RISK_LABEL: Record<RiskState, string> = { atRisk: "At risk", confirmedCompromised: "Confirmed compromised", confirmedSafe: "Confirmed safe", dismissed: "Dismissed" };

function save(state: CloudState, change: Partial<SecurityState>): CloudState {
  const dir = dirOf(state);
  return { ...state, directory: { ...dir, security: { ...securityOf(dir), ...change } } };
}

/** Add an event the learner caused to the audit log. */
function record(state: CloudState, activity: string, category: string, target: string, detail: string): CloudState {
  const security = securityOf(dirOf(state));
  const event: AuditEvent = { id: `aud-${security.audit.length + 1}`, time: "2026-12-21 16:00", category, activity, by: "alex@contoso.com", target, result: "success", detail };
  return save(state, { audit: [...security.audit, event] });
}

function confirm(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const user = findUser(dir, p.user ?? "");
  if (!user) return fail(state, `The user '${p.user ?? ""}' was not found in the tenant.`);
  const security = securityOf(dir);
  const entry = security.risk[user.id];
  if (!entry) return fail(state, `${user.displayName} is not a risky user.`);
  const verdict = norm(p.verdict ?? "");
  const chosen: RiskState | null = verdict.startsWith("compromised") ? "confirmedCompromised" : verdict.startsWith("safe") ? "confirmedSafe" : verdict.startsWith("dismiss") ? "dismissed" : null;
  if (!chosen) return fail(state, "Choose Confirm compromised, Confirm safe or Dismiss.");
  const level = chosen === "confirmedCompromised" ? ("high" as const) : entry.level;
  const next = save(state, { risk: { ...security.risk, [user.id]: { ...entry, state: chosen, level } } });
  return ok(record(next, `Admin ${RISK_LABEL[chosen].toLowerCase()}`, "IdentityProtection", user.upn, "Risk verdict recorded."), `${user.displayName}: ${RISK_LABEL[chosen]}.`);
}

function revoke(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const user = findUser(dir, p.user ?? "");
  if (!user) return fail(state, `Resource '${p.user ?? ""}' does not exist or one of its queried reference-property objects are not present.`);
  const security = securityOf(dir);
  const next = save(state, { revoked: [...new Set([...security.revoked, user.id])] });
  return ok(record(next, "Revoke all refresh tokens for user", "UserManagement", user.upn, "Sign-in sessions invalidated."), `Sign-in sessions revoked for ${user.displayName}.`);
}

function removePhoneMethod(state: CloudState, p: Params): OpResult {
  const dir = dirOf(state);
  const user = findUser(dir, p.user ?? "");
  if (!user) return fail(state, `Resource '${p.user ?? ""}' does not exist or one of its queried reference-property objects are not present.`);
  if (!methodsOf(dir, user).includes("phone")) return fail(state, `${user.displayName} has no phone number registered.`);
  const methods = { ...(dir.methods ?? {}), [user.id]: methodsOf(dir, user).filter((item) => item !== "phone") };
  return ok(record({ ...state, directory: { ...dir, methods } }, "Delete phone authentication method", "UserManagement", user.upn, "Method removed by an administrator."), `The phone number was removed from ${user.displayName}.`);
}

const OPS: Record<string, (state: CloudState, p: Params) => OpResult> = {
  "entra.phone.remove": removePhoneMethod,
  "entra.risk.confirm": confirm,
  "entra.user.revoke": revoke,
};

/** Run one risk operation. Returns null when `op` is not one of them. */
export function runRiskOp(state: CloudState, op: string, params: Params): OpResult | null {
  const handler = OPS[op];
  return handler ? handler(state, Object.fromEntries(Object.entries(params).filter(([, value]) => value !== ""))) : null;
}

// ---------- Microsoft Graph PowerShell ----------

type Row = Record<string, string>;
export type RiskGraphResult = { state: CloudState; rows?: Row[]; defaultColumns?: string[]; error?: string };

export const RISK_CMDLETS = ["Get-MgRiskyUser", "Confirm-MgRiskyUserCompromised", "Get-MgAuditLogDirectoryAudit", "Revoke-MgUserSignInSession", "Remove-MgUserAuthenticationPhoneMethod"];

const NEEDS: Record<string, string[]> = {
  "Get-MgRiskyUser": ["IdentityRiskyUser.Read.All", "IdentityRiskyUser.ReadWrite.All"],
  "Confirm-MgRiskyUserCompromised": ["IdentityRiskyUser.ReadWrite.All"],
  "Get-MgAuditLogDirectoryAudit": ["AuditLog.Read.All"],
  "Revoke-MgUserSignInSession": ["User.RevokeSessions.All", "User.ReadWrite.All"],
  "Remove-MgUserAuthenticationPhoneMethod": ["UserAuthenticationMethod.ReadWrite.All"],
};

export function runRiskCmdlet(state: CloudState, cmdlet: string, named: Map<string, string>, positional: string[]): RiskGraphResult {
  const dir = dirOf(state);
  const bad = (error: string): RiskGraphResult => ({ state, error });
  if (!dir.graph.connected) return bad(`${cmdlet}: Authentication needed. Please call Connect-MgGraph.`);
  const needs = NEEDS[cmdlet];
  if (!dir.graph.scopes.some((scope) => needs.includes(scope))) return bad(`${cmdlet}: Insufficient privileges to complete the operation. Reconnect with Connect-MgGraph -Scopes "${needs[needs.length - 1]}".`);
  const security = securityOf(dir);
  const nameOf = (id: string) => dir.users.find((user) => user.id === id)?.upn ?? id;

  switch (cmdlet) {
    case "Get-MgRiskyUser": {
      const filter = /riskLevel\s+eq\s+'([^']*)'/i.exec(named.get("filter") ?? "")?.[1];
      const rows = Object.entries(security.risk)
        .filter(([, entry]) => !filter || norm(filter) === entry.level)
        .map(([id, entry]) => ({ Id: id, UserPrincipalName: nameOf(id), RiskLevel: entry.level, RiskState: entry.state, RiskDetail: entry.detection, RiskLastUpdatedDateTime: "2026-12-21T09:41:00Z" }));
      return { state, rows, defaultColumns: ["UserPrincipalName", "RiskLevel", "RiskState", "RiskDetail", "RiskLastUpdatedDateTime"] };
    }
    case "Confirm-MgRiskyUserCompromised": {
      const ids = (named.get("userids") ?? positional[0] ?? "").replace(/[@()]/g, "").split(",").map((item) => item.trim().replace(/^['"]|['"]$/g, "")).filter(Boolean);
      if (!ids.length) return bad("Confirm-MgRiskyUserCompromised: Required property 'userIds' is missing. Pass -UserIds with the user's object ID.");
      let next = state;
      for (const id of ids) {
        const result = confirm(next, { user: id, verdict: "compromised" });
        if (!result.ok) return bad(`Confirm-MgRiskyUserCompromised: ${result.error}`);
        next = result.state;
      }
      return { state: next };
    }
    case "Get-MgAuditLogDirectoryAudit": {
      const category = /category\s+eq\s+'([^']*)'/i.exec(named.get("filter") ?? "")?.[1];
      const rows = security.audit
        .filter((event) => !category || norm(category) === norm(event.category))
        .map((event) => ({ ActivityDateTime: event.time, ActivityDisplayName: event.activity, Category: event.category, Result: event.result, InitiatedBy: event.by, Target: event.target, Detail: event.detail }));
      return { state, rows, defaultColumns: ["ActivityDateTime", "ActivityDisplayName", "Category", "InitiatedBy", "Target", "Result"] };
    }
    case "Revoke-MgUserSignInSession": {
      const id = named.get("userid") ?? positional[0];
      if (!id) return bad("Revoke-MgUserSignInSession: Cannot bind argument to parameter 'UserId' because it is null.");
      const result = revoke(state, { user: id });
      return result.ok ? { state: result.state, rows: [{ Value: "True" }], defaultColumns: ["Value"] } : bad(`Revoke-MgUserSignInSession: ${result.error}`);
    }
    default: {
      const id = named.get("userid") ?? positional[0];
      if (!id) return bad("Remove-MgUserAuthenticationPhoneMethod: Cannot bind argument to parameter 'UserId' because it is null.");
      if (!named.get("phoneauthenticationmethodid")) return bad("Remove-MgUserAuthenticationPhoneMethod: Cannot bind argument to parameter 'PhoneAuthenticationMethodId' because it is null.");
      const result = removePhoneMethod(state, { user: id });
      return result.ok ? { state: result.state } : bad(`Remove-MgUserAuthenticationPhoneMethod: ${result.error}`);
    }
  }
}
