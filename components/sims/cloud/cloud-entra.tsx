"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { SKU_E3, dirOf, licenseErrorText, licenseReport } from "@/lib/sims/cloud/entra";
import { activeActivations, eligibleRoles, pimOf, settingsFor } from "@/lib/sims/cloud/entra-pim";
import { ADMIN_ROLES, CA_GRANT_LABEL, CA_STATE_LABEL, METHOD_LABEL, lockedOutBy, methodsOf, rolesOf, signInRows } from "@/lib/sims/cloud/entra-ca";
import type { CloudAction, CloudState, DirGroup, DirUser } from "@/lib/sims/cloud/types";
import { OpForm, button, td, th } from "./cloud-services";

type Dispatch = (action: CloudAction) => void;
type Tab = "users" | "groups" | "licenses" | "domains" | "policies" | "methods" | "signins" | "pim" | "settings" | "reviews";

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

const PIM_TABS: { id: Tab; label: string }[] = [
  { id: "pim", label: "Privileged roles" },
  { id: "settings", label: "Role settings" },
  { id: "reviews", label: "Access reviews" },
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
  const hasPim = Boolean(dir.pim);
  const tabs = [...TABS, ...(hasSecurity ? SECURITY_TABS : []), ...(hasPim ? PIM_TABS : [])];
  const [creatingPolicy, setCreatingPolicy] = useState(false);
  const [excluding, setExcluding] = useState<string | null>(null);
  const policies = dir.caPolicies ?? [];
  const [assigning, setAssigning] = useState(false);
  const [activating, setActivating] = useState<string | null>(null);
  const [approving, setApproving] = useState<string | null>(null);
  const [rule, setRule] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const pim = pimOf(dir);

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
                  {hasPim ? (
                    <>
                      <button type="button" className={`${button} ml-1`} aria-label={`Register a security key for ${user.displayName}`} onClick={() => dispatch({ type: "portal.op", op: "entra.method.add", params: { user: user.id, method: "FIDO2 security key", subscription: "" } })}>
                        Register security key
                      </button>
                      {methodsOf(dir, user).includes("phone") ? (
                        <button type="button" className={`${button} ml-1`} aria-label={`Remove the phone number of ${user.displayName}`} onClick={() => dispatch({ type: "portal.op", op: "entra.method.remove", params: { user: user.id, subscription: "" } })}>
                          Remove phone
                        </button>
                      ) : null}
                    </>
                  ) : null}
                </td>
              </tr>
            ))}
          </Table>
        </div>
      ) : null}

      {tab === "signins" && hasSecurity ? (
        <div role="tabpanel" aria-label="Sign-in logs">
          <p className="mt-3 text-sm text-[#323130]">Each sign-in with the result of every policy that applies. Report-only results start with reportOnly.</p>
          <Table label="Sign-in logs" head={["Time (UTC)", "User", "Application", "Client app", "Signed in with", "Policy results"]}>
            {signInRows(dir).map(({ signIn, applied }) => (
              <tr key={signIn.id}>
                <td className={td}>{signIn.time}</td>
                <td className={`${td} break-all`}>{signIn.upn}</td>
                <td className={td}>{signIn.app}</td>
                <td className={td}>{signIn.clientApp}</td>
                <td className={td}>{signIn.proof === "password" ? "Password" : signIn.proof === "mfa" ? "Password + MFA" : "Security key"}</td>
                <td className={td}>{applied.length ? applied.map((item) => `${item.policy.displayName}: ${item.text}`).join("; ") : "No policy applied"}</td>
              </tr>
            ))}
          </Table>
        </div>
      ) : null}

      {tab === "pim" && hasPim ? (
        <div role="tabpanel" aria-label="Privileged roles">
          <p className="mt-3 text-sm text-[#323130]">Permanent assignments are active all day. Eligible assignments must be activated and then expire. Activated roles end when their time is up.</p>
          <div className="mt-3">
            <button type="button" className={button} aria-expanded={assigning} onClick={() => setAssigning(!assigning)}>
              Add assignment
            </button>
          </div>
          {assigning ? (
            <OpForm
              op="entra.pim.assign"
              sub={sub}
              state={state}
              dispatch={dispatch}
              submit="Assign"
              onDone={() => setAssigning(false)}
              fields={[
                { name: "user", label: "User", options: dir.users.filter((user) => user.userType === "Member").map((user) => user.upn) },
                { name: "role", label: "Role", options: ADMIN_ROLES },
                { name: "type", label: "Assignment type", options: ["Eligible", "Active (permanent)"], initial: "Eligible" },
              ]}
            />
          ) : null}
          <Table label="Role assignments" head={["User", "Role", "Assignment", "Actions"]}>
            {dir.users.flatMap((user) => [
              ...rolesOf(dir, user).map((role) => (
                <tr key={`a-${user.id}-${role}`}>
                  <td className={td}>{user.displayName}</td>
                  <td className={td}>{role}</td>
                  <td className={td}>Active, permanent</td>
                  <td className={td}>
                    <button type="button" className={button} aria-label={`Remove permanent ${role} from ${user.displayName}`} onClick={() => dispatch({ type: "portal.op", op: "entra.pim.remove", params: { user: user.id, role, type: "active", subscription: "" } })}>
                      Remove
                    </button>
                  </td>
                </tr>
              )),
              ...eligibleRoles(dir, user).map((role) => (
                <tr key={`e-${user.id}-${role}`}>
                  <td className={td}>{user.displayName}</td>
                  <td className={td}>{role}</td>
                  <td className={td}>Eligible</td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-1">
                      <button type="button" className={button} aria-label={`Activate ${role} for ${user.displayName}`} aria-expanded={activating === `${user.id}|${role}`} onClick={() => setActivating(activating === `${user.id}|${role}` ? null : `${user.id}|${role}`)}>
                        Activate
                      </button>
                      <button type="button" className={button} aria-label={`Remove eligibility for ${role} from ${user.displayName}`} onClick={() => dispatch({ type: "portal.op", op: "entra.pim.remove", params: { user: user.id, role, type: "eligible", subscription: "" } })}>
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              )),
            ])}
          </Table>
          {activating ? (
            <OpForm
              key={activating}
              op="entra.pim.activate"
              sub={sub}
              state={state}
              dispatch={dispatch}
              fixed={{ user: activating.split("|")[0], role: activating.split("|")[1] }}
              submit="Activate"
              onDone={() => setActivating(null)}
              fields={[
                { name: "justification", label: "Justification", placeholder: "INC-4812 reset password for finance admin", optional: true },
                { name: "ticket", label: "Ticket number", placeholder: "INC-4812", optional: true },
                { name: "hours", label: "Duration (hours)", initial: "1", optional: true },
              ]}
            />
          ) : null}
          <h3 className="mt-4 text-sm font-semibold">Activations</h3>
          <Table label="Activations" head={["User", "Role", "Duration", "Status", "Actions"]}>
            {pim.activations.map((item) => (
              <tr key={item.id}>
                <td className={td}>{nameOf(item.userId)}</td>
                <td className={td}>{item.role}</td>
                <td className={td}>{item.hours} hours</td>
                <td className={td}>{item.status === "active" ? `Active${item.approvedBy ? `, approved by ${nameOf(item.approvedBy)}` : ""}` : "Waiting for approval"}</td>
                <td className={td}>
                  <div className="flex flex-wrap gap-1">
                    {item.status === "pendingApproval" ? (
                      <button type="button" className={button} aria-label={`Approve ${nameOf(item.userId)}'s request for ${item.role}`} aria-expanded={approving === item.id} onClick={() => setApproving(approving === item.id ? null : item.id)}>
                        Approve
                      </button>
                    ) : null}
                    <button type="button" className={button} aria-label={`End the activation of ${item.role} for ${nameOf(item.userId)}`} onClick={() => dispatch({ type: "portal.op", op: "entra.pim.end", params: { request: item.id, subscription: "" } })}>
                      End
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
          {pim.activations.length === 0 ? <p className="mt-2 text-sm text-[#323130]">No activations yet.</p> : null}
          {activeActivations(dir).length ? <p className="mt-2 text-sm text-[#323130]">{activeActivations(dir).length} role{activeActivations(dir).length === 1 ? "" : "s"} activated right now.</p> : null}
          {approving ? <OpForm key={approving} op="entra.pim.approve" sub={sub} state={state} dispatch={dispatch} fixed={{ request: approving }} submit="Approve" onDone={() => setApproving(null)} fields={[{ name: "approver", label: "Approve as", options: dir.users.map((user) => user.upn) }]} /> : null}
        </div>
      ) : null}

      {tab === "settings" && hasPim ? (
        <div role="tabpanel" aria-label="Role settings">
          <p className="mt-3 text-sm text-[#323130]">Each role has its own activation rules. Strong rules go on the most powerful roles.</p>
          <Table label="Role settings" head={["Role", "Maximum duration", "Justification", "Ticket", "MFA", "Approval", "Approvers", "Actions"]}>
            {ADMIN_ROLES.map((role) => {
              const rules = settingsFor(dir, role);
              const yes = (value: boolean) => (value ? "On" : "Off");
              return (
                <tr key={role}>
                  <td className={td}>{role}</td>
                  <td className={td}>{rules.maxHours} hours</td>
                  <td className={td}>{yes(rules.justification)}</td>
                  <td className={td}>{yes(rules.ticket)}</td>
                  <td className={td}>{yes(rules.mfa)}</td>
                  <td className={td}>{yes(rules.approval)}</td>
                  <td className={td}>{rules.approvers.length ? rules.approvers.map(nameOf).join(", ") : "None"}</td>
                  <td className={td}>
                    <button type="button" className={button} aria-label={`Edit the settings of ${role}`} aria-expanded={rule === role} onClick={() => setRule(rule === role ? null : role)}>
                      Edit
                    </button>
                  </td>
                </tr>
              );
            })}
          </Table>
          {rule ? (
            <OpForm
              key={rule}
              op="entra.pim.settings"
              sub={sub}
              state={state}
              dispatch={dispatch}
              fixed={{ role: rule }}
              submit="Update"
              onDone={() => setRule(null)}
              fields={[
                { name: "maxHours", label: "Activation maximum duration (hours)", initial: String(settingsFor(dir, rule).maxHours) },
                { name: "justification", label: "Require justification on activation", options: ["On", "Off"], initial: settingsFor(dir, rule).justification ? "On" : "Off" },
                { name: "ticket", label: "Require ticket information on activation", options: ["On", "Off"], initial: settingsFor(dir, rule).ticket ? "On" : "Off" },
                { name: "mfa", label: "Require Azure MFA on activation", options: ["On", "Off"], initial: settingsFor(dir, rule).mfa ? "On" : "Off" },
                { name: "approval", label: "Require approval to activate", options: ["On", "Off"], initial: settingsFor(dir, rule).approval ? "On" : "Off" },
                { name: "approvers", label: "Approvers (comma separated sign-in names)", placeholder: "dana.cole@contoso.com, priya.shah@contoso.com", optional: true },
              ]}
            />
          ) : null}
        </div>
      ) : null}

      {tab === "reviews" && hasPim ? (
        <div role="tabpanel" aria-label="Access reviews">
          <p className="mt-3 text-sm text-[#323130]">A recurring check of who still needs a privileged role.</p>
          <div className="mt-3">
            <button type="button" className={button} aria-expanded={reviewing} onClick={() => setReviewing(!reviewing)}>
              New access review
            </button>
          </div>
          {reviewing ? (
            <OpForm
              op="entra.review.create"
              sub={sub}
              state={state}
              dispatch={dispatch}
              submit="Start"
              onDone={() => setReviewing(false)}
              fields={[
                { name: "name", label: "Review name", placeholder: "Quarterly admin review" },
                { name: "role", label: "Role to review", options: ADMIN_ROLES },
                { name: "reviewers", label: "Reviewers (comma separated sign-in names)", placeholder: "dana.cole@contoso.com" },
                { name: "recurrence", label: "Recurrence", options: ["Weekly", "Monthly", "Quarterly", "Annual"], initial: "Quarterly" },
                { name: "autoApply", label: "Auto apply results to the resource", options: ["On", "Off"], initial: "Off" },
                { name: "noResponse", label: "If reviewers do not respond", options: ["Remove access", "Keep access"], initial: "Keep access" },
              ]}
            />
          ) : null}
          <Table label="Access reviews" head={["Name", "Role", "Reviewers", "Recurrence", "Auto apply", "If no response"]}>
            {pim.reviews.map((item) => (
              <tr key={item.id}>
                <td className={td}>{item.name}</td>
                <td className={td}>{item.role}</td>
                <td className={td}>{item.reviewers.map(nameOf).join(", ")}</td>
                <td className={td}>{item.recurrence}</td>
                <td className={td}>{item.autoApply ? "On" : "Off"}</td>
                <td className={td}>{item.noResponse === "remove" ? "Remove access" : "Keep access"}</td>
              </tr>
            ))}
          </Table>
          {pim.reviews.length === 0 ? <p className="mt-2 text-sm text-[#323130]">No access reviews yet.</p> : null}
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
