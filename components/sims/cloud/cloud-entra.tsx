"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { SKU_E3, dirOf, licenseErrorText, licenseReport } from "@/lib/sims/cloud/entra";
import { RISK_LABEL, securityOf } from "@/lib/sims/cloud/entra-risk";
import { ADMIN_ROLES, CA_GRANT_LABEL, CA_STATE_LABEL, METHOD_LABEL, lockedOutBy, methodsOf, rolesOf, signInRows } from "@/lib/sims/cloud/entra-ca";
import type { CloudAction, CloudState, DirGroup, DirUser } from "@/lib/sims/cloud/types";
import { OpForm, button, td, th } from "./cloud-services";

type Dispatch = (action: CloudAction) => void;
type Tab = "users" | "groups" | "licenses" | "domains" | "policies" | "methods" | "signins" | "risky" | "audit";

const TABS: { id: Tab; label: string }[] = [
  { id: "users", label: "Users" },
  { id: "groups", label: "Groups" },
  { id: "licenses", label: "Licenses" },
  { id: "domains", label: "Custom domain names" },
];

const SECURITY_TABS: { id: Tab; label: string }[] = [
  { id: "policies", label: "Conditional Access" },
  { id: "methods", label: "Authentication methods" },
  { id: "signins", label: "Sign-in logs" },
];

const RISK_TABS: { id: Tab; label: string }[] = [
  { id: "risky", label: "Risky users" },
  { id: "audit", label: "Audit logs" },
];

const LOCATIONS = ["GB", "US", "IE", "DE", "FR", "NL"];

function Table({ label, head, children }: { label: string; head: string[]; children: ReactNode }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table aria-label={label} className="w-full min-w-[34rem] border-collapse bg-white">
        <thead>
          <tr>
            {head.map((item, index) => (
              <th key={`${item}-${index}`} className={th}>
                {item}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const op = (dispatch: Dispatch, name: string, params: Record<string, string>) => dispatch({ type: "portal.op", op: name, params: { ...params, subscription: "" } });

export function EntraView({ state, dispatch }: { state: CloudState; dispatch: Dispatch }) {
  const dir = dirOf(state);
  const report = licenseReport(dir);
  const [tab, setTab] = useState<Tab>("users");
  const [adding, setAdding] = useState<"user" | "guest" | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const group = dir.groups.find((item) => item.id === selected) ?? null;
  const nameOf = (id: string) => dir.users.find((user) => user.id === id)?.displayName ?? id;
  const sub = state.cli.subscriptionId;
  const hasSecurity = Boolean(dir.caPolicies);
  const hasRisk = Boolean(dir.security);
  const tabs = [...TABS, ...(hasSecurity ? SECURITY_TABS : []), ...(hasRisk ? RISK_TABS : [])];
  const [creatingPolicy, setCreatingPolicy] = useState(false);
  const [excluding, setExcluding] = useState<string | null>(null);
  const policies = dir.caPolicies ?? [];
  const [resetting, setResetting] = useState<string | null>(null);
  const security = securityOf(dir);

  function licenseCell(user: DirUser) {
    const have = report.licensed[user.id] ?? [];
    const errors = report.errors[user.id] ?? [];
    if (errors.length) return `Error: ${licenseErrorText(errors[0])}`;
    return have.length ? have.join(", ") : "None";
  }

  return (
    <section className="p-4" aria-labelledby="v-entra">
      <h2 id="v-entra" className="text-xl font-semibold">
        Microsoft Entra ID
      </h2>
      <p className="mt-1 text-sm text-[#323130]">
        Tenant {dir.tenantName}. Users, groups and licenses for the company directory.
      </p>
      <div role="tablist" aria-label="Entra ID sections" className="mt-3 flex flex-wrap gap-1 border-b border-[#d1d1d1]">
        {tabs.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={`px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0078d4] ${tab === item.id ? "border-b-2 border-[#0f6cbd] font-semibold" : ""}`} onClick={() => setTab(item.id)}>
            {item.label}
          </button>
        ))}
      </div>

      {tab === "users" ? (
        <div role="tabpanel" aria-label="Users">
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={button} aria-expanded={adding === "user"} onClick={() => setAdding(adding === "user" ? null : "user")}>
              New user
            </button>
            <button type="button" className={button} aria-expanded={adding === "guest"} onClick={() => setAdding(adding === "guest" ? null : "guest")}>
              Invite external user
            </button>
          </div>
          {adding === "user" ? (
            <OpForm
              op="entra.user.create"
              sub={sub}
              state={state}
              dispatch={dispatch}
              submit="Create"
              onDone={() => setAdding(null)}
              fields={[
                { name: "displayName", label: "Display name", placeholder: "Ana Silva" },
                { name: "upn", label: "User principal name", placeholder: "ana.silva@contoso.com" },
                { name: "password", label: "Temporary password", type: "password" },
                { name: "forceChange", label: "Require password change at first sign-in", options: ["true", "false"], initial: "false" },
                { name: "department", label: "Department", optional: true },
                { name: "usageLocation", label: "Usage location", options: LOCATIONS, optional: true },
              ]}
            />
          ) : null}
          {adding === "guest" ? (
            <OpForm op="entra.invite" sub={sub} state={state} dispatch={dispatch} submit="Invite" onDone={() => setAdding(null)} fields={[{ name: "email", label: "Email address", placeholder: "name@partner.example" }, { name: "displayName", label: "Display name", optional: true }]} />
          ) : null}
          <Table label="Users" head={["Display name", "User principal name", "Type", "Department", "Usage location", "Sign-in", "Licenses", "Actions"]}>
            {dir.users.map((user) => (
              <tr key={user.id}>
                <td className={td}>{user.displayName}</td>
                <td className={`${td} break-all`}>{user.upn}</td>
                <td className={td}>{user.userType}</td>
                <td className={td}>{user.department || "—"}</td>
                <td className={td}>{user.usageLocation || "Not set"}</td>
                <td className={td}>{user.accountEnabled ? "Allowed" : "Blocked"}</td>
                <td className={td}>{licenseCell(user)}</td>
                <td className={td}>
                  <div className="flex flex-wrap gap-1">
                    <button type="button" className={button} aria-label={`Edit properties of ${user.displayName}`} aria-expanded={editing === user.id} onClick={() => setEditing(editing === user.id ? null : user.id)}>
                      Edit
                    </button>
                    <button type="button" className={button} aria-label={`${user.accountEnabled ? "Block" : "Unblock"} sign-in for ${user.displayName}`} onClick={() => op(dispatch, "entra.user.update", { id: user.id, accountEnabled: user.accountEnabled ? "false" : "true" })}>
                      {user.accountEnabled ? "Block" : "Unblock"}
                    </button>
                    <button type="button" className={button} aria-label={`Delete ${user.displayName}`} onClick={() => op(dispatch, "entra.user.delete", { id: user.id })}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
          {editing ? (
            <div className="mt-3 border-t border-[#d1d1d1] pt-3">
              <h3 className="text-sm font-semibold">Properties of {nameOf(editing)}</h3>
              <OpForm
                key={editing}
                op="entra.user.update"
                sub={sub}
                state={state}
                dispatch={dispatch}
                fixed={{ id: editing }}
                submit="Save"
                onDone={() => setEditing(null)}
                fields={[
                  { name: "department", label: "Department", optional: true },
                  { name: "usageLocation", label: "Usage location", options: LOCATIONS, optional: true },
                ]}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "groups" ? (
        <div role="tabpanel" aria-label="Groups">
          <div className="mt-3">
            <button type="button" className={button} aria-expanded={creatingGroup} onClick={() => setCreatingGroup(!creatingGroup)}>
              New group
            </button>
          </div>
          {creatingGroup ? (
            <OpForm op="entra.group.create" sub={sub} state={state} dispatch={dispatch} submit="Create" onDone={() => setCreatingGroup(false)} fields={[{ name: "displayName", label: "Group name", placeholder: "SG-Finance-Users" }, { name: "mailNickname", label: "Group email nickname", placeholder: "sg-finance-users" }]} />
          ) : null}
          <Table label="Groups" head={["Name", "Type", "Membership", "Owners", "Members", "Licenses", ""]}>
            {dir.groups.map((item) => (
              <tr key={item.id}>
                <td className={td}>{item.displayName}</td>
                <td className={td}>{item.kind}</td>
                <td className={td}>{item.membership}</td>
                <td className={td}>{item.owners.length ? item.owners.map(nameOf).join(", ") : "No owner"}</td>
                <td className={td}>{item.members.length}</td>
                <td className={td}>{item.licenses.length ? item.licenses.join(", ") : "None"}</td>
                <td className={td}>
                  <button type="button" className={button} aria-label={`Open ${item.displayName}`} onClick={() => setSelected(item.id)}>
                    Open
                  </button>
                </td>
              </tr>
            ))}
          </Table>
          {group ? <GroupPanel key={group.id} group={group} state={state} dispatch={dispatch} nameOf={nameOf} /> : null}
        </div>
      ) : null}

      {tab === "licenses" ? (
        <div role="tabpanel" aria-label="Licenses">
          <Table label="License plans" head={["Plan", "Total seats", "Assigned", "Available"]}>
            {dir.skus.map((sku) => (
              <tr key={sku.name}>
                <td className={td}>{sku.name}</td>
                <td className={td}>{sku.seats}</td>
                <td className={td}>{report.used[sku.name] ?? 0}</td>
                <td className={td}>{Math.max(0, sku.seats - (report.used[sku.name] ?? 0))}</td>
              </tr>
            ))}
          </Table>
          <p className="mt-3 text-sm text-[#323130]">Licenses are assigned to groups (group-based licensing). Open a group on the Groups tab to assign one and see its errors.</p>
        </div>
      ) : null}

      {tab === "domains" ? (
        <div role="tabpanel" aria-label="Custom domain names">
          <Table label="Domains" head={["Domain name", "Status", "Primary"]}>
            {dir.domains.map((domain) => (
              <tr key={domain.name}>
                <td className={td}>{domain.name}</td>
                <td className={td}>{domain.verified ? "Verified" : "Not verified"}</td>
                <td className={td}>{domain.isDefault ? "Yes" : ""}</td>
              </tr>
            ))}
          </Table>
          <p className="mt-3 text-sm text-[#323130]">Only a verified domain can be used in a user principal name.</p>
        </div>
      ) : null}

      {tab === "policies" && hasSecurity ? (
        <div role="tabpanel" aria-label="Conditional Access">
          <p className="mt-3 text-sm text-[#323130]">Policies decide when a sign-in must prove more. A new policy should start in Report-only, which logs what it would do without enforcing it.</p>
          <div className="mt-3">
            <button type="button" className={button} aria-expanded={creatingPolicy} onClick={() => setCreatingPolicy(!creatingPolicy)}>
              New policy
            </button>
          </div>
          {creatingPolicy ? (
            <OpForm
              op="entra.ca.create"
              sub={sub}
              state={state}
              dispatch={dispatch}
              submit="Create"
              onDone={() => setCreatingPolicy(false)}
              fields={[
                { name: "displayName", label: "Name", placeholder: "CA01-Admins-RequireMFA" },
                { name: "scope", label: "Users", options: ["Directory roles", "All users"], initial: "Directory roles" },
                { name: "roles", label: "Directory roles (comma separated)", placeholder: ADMIN_ROLES.slice(0, 2).join(", "), optional: true },
                { name: "exclude", label: "Exclude users (comma separated sign-in names)", placeholder: "breakglass1@contoso.com", optional: true },
                { name: "clientApps", label: "Client apps", options: ["All client apps", "Legacy authentication clients only"], initial: "All client apps" },
                { name: "grant", label: "Grant", options: [CA_GRANT_LABEL.mfa, CA_GRANT_LABEL.phishingResistant, CA_GRANT_LABEL.block], initial: CA_GRANT_LABEL.mfa },
                { name: "state", label: "Enable policy", options: ["Report-only", "On", "Off"], initial: "Report-only" },
              ]}
            />
          ) : null}
          <Table label="Conditional Access policies" head={["Name", "State", "Users", "Excluded", "Client apps", "Grant", "Actions"]}>
            {policies.map((policy) => {
              const out = lockedOutBy(dir, policy);
              return (
                <tr key={policy.id}>
                  <td className={td}>{policy.displayName}</td>
                  <td className={td}>{CA_STATE_LABEL[policy.state]}</td>
                  <td className={td}>{policy.includeAll ? "All users" : policy.includeRoles.join(", ")}</td>
                  <td className={td}>{policy.excludeUsers.length ? policy.excludeUsers.map(nameOf).join(", ") : "None"}</td>
                  <td className={td}>{policy.clientApps === "legacy" ? "Legacy authentication clients" : "All"}</td>
                  <td className={td}>
                    {CA_GRANT_LABEL[policy.grant]}
                    {out.length ? <span className="block text-xs text-[#a4262c]">Would lock out: {out.map((user) => user.displayName).join(", ")}</span> : null}
                  </td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-1">
                      {(["Report-only", "On", "Off"] as const).map((label) => (
                        <button key={label} type="button" className={button} aria-label={`Set ${policy.displayName} to ${label}`} aria-pressed={CA_STATE_LABEL[policy.state] === label} onClick={() => dispatch({ type: "portal.op", op: "entra.ca.state", params: { policy: policy.id, state: label, subscription: "" } })}>
                          {label}
                        </button>
                      ))}
                      <button type="button" className={button} aria-label={`Exclude a user from ${policy.displayName}`} aria-expanded={excluding === policy.id} onClick={() => setExcluding(excluding === policy.id ? null : policy.id)}>
                        Exclude
                      </button>
                      <button type="button" className={button} aria-label={`Delete ${policy.displayName}`} onClick={() => op(dispatch, "entra.ca.delete", { policy: policy.id })}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
          {policies.length === 0 ? <p className="mt-2 text-sm text-[#323130]">No policies yet.</p> : null}
          {excluding ? <OpForm key={excluding} op="entra.ca.exclude" sub={sub} state={state} dispatch={dispatch} fixed={{ policy: excluding }} submit="Exclude" onDone={() => setExcluding(null)} fields={[{ name: "user", label: "User to exclude", options: dir.users.map((user) => user.upn) }]} /> : null}
        </div>
      ) : null}

      {tab === "methods" && hasSecurity ? (
        <div role="tabpanel" aria-label="Authentication methods">
          <p className="mt-3 text-sm text-[#323130]">What each person has registered. A password is always there; it is the only thing a phished account has.</p>
          <Table label="Authentication methods" head={["User", "Directory roles", "Registered methods", "Actions"]}>
            {dir.users.map((user) => (
              <tr key={user.id}>
                <td className={td}>{user.displayName}</td>
                <td className={td}>{rolesOf(dir, user).join(", ") || "None"}</td>
                <td className={td}>{methodsOf(dir, user).map((method) => METHOD_LABEL[method]).join(", ") || "Password only"}</td>
                <td className={td}>
                  <button type="button" className={button} aria-label={`Issue a Temporary Access Pass to ${user.displayName}`} onClick={() => dispatch({ type: "portal.op", op: "entra.method.pass", params: { user: user.id, subscription: "" } })}>
                    Temporary Access Pass
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        </div>
      ) : null}

      {tab === "signins" && hasSecurity ? (
        <div role="tabpanel" aria-label="Sign-in logs">
          <p className="mt-3 text-sm text-[#323130]">Each sign-in with the result of every policy that applies. Report-only results start with reportOnly.</p>
          <Table label="Sign-in logs" head={["Time (UTC)", "User", "Application", "Client app", "IP address", "Country", "Device", "Result", "Signed in with", "Policy results"]}>
            {signInRows(dir).map(({ signIn, applied }) => (
              <tr key={signIn.id}>
                <td className={td}>{signIn.time}</td>
                <td className={`${td} break-all`}>{signIn.upn}</td>
                <td className={td}>{signIn.app}</td>
                <td className={td}>{signIn.clientApp}</td>
                <td className={td}>{signIn.ip ?? "—"}</td>
                <td className={td}>{signIn.country ?? "—"}</td>
                <td className={td}>{signIn.device ?? "—"}</td>
                <td className={td}>{signIn.errorCode ? `Failure (${signIn.errorCode})` : "Success"}</td>
                <td className={td}>{signIn.proof === "password" ? "Password" : signIn.proof === "mfa" ? "Password + MFA" : "Security key"}</td>
                <td className={td}>{applied.length ? applied.map((item) => `${item.policy.displayName}: ${item.text}`).join("; ") : "No policy applied"}</td>
              </tr>
            ))}
          </Table>
        </div>
      ) : null}

      {tab === "risky" && hasRisk ? (
        <div role="tabpanel" aria-label="Risky users">
          <p className="mt-3 text-sm text-[#323130]">Identity Protection flags accounts that may be compromised. Check the sign-in and audit logs before you decide.</p>
          <Table label="Risky users" head={["User", "Risk level", "Risk state", "Detection", "Registered methods", "Actions"]}>
            {Object.entries(security.risk).map(([id, entry]) => (
              <tr key={id}>
                <td className={td}>{nameOf(id)}</td>
                <td className={td}>{entry.level}</td>
                <td className={td}>{RISK_LABEL[entry.state]}</td>
                <td className={td}>{entry.detection}</td>
                <td className={td}>{methodsOf(dir, dir.users.find((user) => user.id === id)!).map((method) => METHOD_LABEL[method]).join(", ") || "Password only"}</td>
                <td className={td}>
                  <div className="flex flex-wrap gap-1">
                    {(["Compromised", "Safe", "Dismiss"] as const).map((verdict) => (
                      <button key={verdict} type="button" className={button} aria-label={`${verdict === "Compromised" ? "Confirm compromised" : verdict === "Safe" ? "Confirm safe" : "Dismiss risk"} for ${nameOf(id)}`} onClick={() => dispatch({ type: "portal.op", op: "entra.risk.confirm", params: { user: id, verdict, subscription: "" } })}>
                        {verdict === "Compromised" ? "Confirm compromised" : verdict === "Safe" ? "Confirm safe" : "Dismiss"}
                      </button>
                    ))}
                    <button type="button" className={button} aria-label={`Reset the password of ${nameOf(id)}`} aria-expanded={resetting === id} onClick={() => setResetting(resetting === id ? null : id)}>
                      Reset password
                    </button>
                    <button type="button" className={button} aria-label={`Revoke the sessions of ${nameOf(id)}`} onClick={() => dispatch({ type: "portal.op", op: "entra.user.revoke", params: { user: id, subscription: "" } })}>
                      Revoke sessions
                    </button>
                    {methodsOf(dir, dir.users.find((user) => user.id === id)!).includes("phone") ? (
                      <button type="button" className={button} aria-label={`Remove the phone method of ${nameOf(id)}`} onClick={() => dispatch({ type: "portal.op", op: "entra.phone.remove", params: { user: id, subscription: "" } })}>
                        Remove phone method
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
          {resetting ? <OpForm key={resetting} op="entra.user.update" sub={sub} state={state} dispatch={dispatch} fixed={{ id: resetting }} submit="Reset password" onDone={() => setResetting(null)} fields={[{ name: "password", label: "New temporary password", type: "password" }]} /> : null}
          <p className="mt-2 text-sm text-[#323130]">Sessions revoked for: {security.revoked.length ? security.revoked.map(nameOf).join(", ") : "nobody yet"}.</p>
        </div>
      ) : null}

      {tab === "audit" && hasRisk ? (
        <div role="tabpanel" aria-label="Audit logs">
          <p className="mt-3 text-sm text-[#323130]">Changes made in the directory: who did what, and when.</p>
          <Table label="Audit logs" head={["Time (UTC)", "Category", "Activity", "Initiated by", "Target", "Result", "Details"]}>
            {security.audit.map((event) => (
              <tr key={event.id}>
                <td className={td}>{event.time}</td>
                <td className={td}>{event.category}</td>
                <td className={td}>{event.activity}</td>
                <td className={`${td} break-all`}>{event.by}</td>
                <td className={`${td} break-all`}>{event.target}</td>
                <td className={td}>{event.result}</td>
                <td className={td}>{event.detail}</td>
              </tr>
            ))}
          </Table>
        </div>
      ) : null}
    </section>
  );
}

function GroupPanel({ group, state, dispatch, nameOf }: { group: DirGroup; state: CloudState; dispatch: Dispatch; nameOf: (id: string) => string }) {
  const dir = dirOf(state);
  const report = licenseReport(dir);
  const sub = state.cli.subscriptionId;
  const errors = group.members.flatMap((id) => (report.errors[id] ?? []).filter((error) => group.licenses.includes(error.sku)).map((error) => ({ id, error })));
  const [adding, setAdding] = useState<"member" | "owner" | "license" | null>(null);
  const others = (ids: string[]) => dir.users.filter((user) => !ids.includes(user.id)).map((user) => user.upn);
  return (
    <div className="mt-4 border-t border-[#d1d1d1] pt-3">
      <h3 className="text-base font-semibold">{group.displayName}</h3>
      <p className="text-sm text-[#323130]">
        {group.kind} group, {group.membership.toLowerCase()} membership.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => setAdding(adding === "member" ? null : "member")}>
          Add members
        </button>
        <button type="button" className={button} onClick={() => setAdding(adding === "owner" ? null : "owner")}>
          Add owners
        </button>
        <button type="button" className={button} onClick={() => setAdding(adding === "license" ? null : "license")}>
          Licenses
        </button>
      </div>
      {adding === "member" ? <OpForm key="m" op="entra.group.member.add" sub={sub} state={state} dispatch={dispatch} fixed={{ group: group.id }} submit="Add" onDone={() => setAdding(null)} fields={[{ name: "member", label: "User", options: others(group.members) }]} /> : null}
      {adding === "owner" ? <OpForm key="o" op="entra.group.owner.add" sub={sub} state={state} dispatch={dispatch} fixed={{ group: group.id }} submit="Add" onDone={() => setAdding(null)} fields={[{ name: "owner", label: "User", options: dir.users.filter((user) => user.userType === "Member").map((user) => user.upn) }]} /> : null}
      {adding === "license" ? (
        <div className="mt-2">
          {group.licenses.map((sku) => (
            <p key={sku} className="flex items-center gap-2 text-sm">
              {sku} assigned
              <button type="button" className={button} aria-label={`Remove ${sku} from ${group.displayName}`} onClick={() => op(dispatch, "entra.group.license.remove", { group: group.id, sku })}>
                Remove
              </button>
            </p>
          ))}
          <OpForm key="l" op="entra.group.license.add" sub={sub} state={state} dispatch={dispatch} fixed={{ group: group.id }} submit="Assign" onDone={() => setAdding(null)} fields={[{ name: "sku", label: "License plan", options: dir.skus.map((sku) => sku.name), initial: SKU_E3 }]} />
        </div>
      ) : null}
      {group.licenses.length ? (
        <p role="status" className={`mt-2 rounded px-3 py-2 text-sm ${errors.length ? "bg-[#fdf3f4] text-[#a4262c]" : "bg-[#dff6dd] text-[#0b5a0b]"}`}>
          {errors.length ? `${errors.length} member${errors.length === 1 ? "" : "s"} could not be licensed: ${errors.map((item) => `${nameOf(item.id)} (${licenseErrorText(item.error)})`).join(", ")}.` : "All members are licensed."}
        </p>
      ) : null}
      <Table label={`Members of ${group.displayName}`} head={["Member", "Type", ""]}>
        {group.members.map((id) => (
          <tr key={id}>
            <td className={td}>{nameOf(id)}</td>
            <td className={td}>{dir.users.find((user) => user.id === id)?.userType ?? ""}</td>
            <td className={td}>
              <button type="button" className={button} aria-label={`Remove ${nameOf(id)} from ${group.displayName}`} onClick={() => op(dispatch, "entra.group.member.remove", { group: group.id, member: id })}>
                Remove
              </button>
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
