import assert from "node:assert/strict";
import { applyAction, breaksSeparationOfDuties, extraPermissions, rolesAreLeastPrivilege } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findAccessProject } from "../projects";
import { FINDINGS, MFA_SCENARIOS, PEOPLE, PERMISSIONS, ROLES, SHARED_ACCOUNT, SIGN_IN_LOG, SSO_STATEMENTS } from "./scenario";
import type { AccessAction, AccessState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL access project: ${name}`);
    throw error;
  }
}

const project = findAccessProject("cybersecurity", "security-foundations", "identity-authentication-and-access-control", "fix-weak-sign-in-practices");
assert.ok(project, "module 6 project is registered");

function run(actions: AccessAction[], from: AccessState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: AccessState) => project!.tasks.map((task) => task.check(state));

const rankTask: AccessAction[] = [
  { type: "tool.open", tool: "log" },
  { type: "rating.set", finding: "shared", value: "high" },
  { type: "rating.set", finding: "no-mfa", value: "high" },
  { type: "rating.set", finding: "reuse", value: "high" },
  { type: "rating.set", finding: "leavers", value: "medium" },
  { type: "rating.set", finding: "printer", value: "medium" },
  { type: "rating.set", finding: "rotation", value: "low" },
];
const mfaTask: AccessAction[] = [
  { type: "mfa.set", scenario: "admin", method: "fido2" },
  { type: "mfa.set", scenario: "vpn", method: "push" },
  { type: "mfa.set", scenario: "mail", method: "totp" },
  { type: "mfa.set", scenario: "legacy", method: "block" },
  { type: "mfa.set", scenario: "emergency", method: "breakglass" },
];
const rolesTask: AccessAction[] = [
  ...ROLES.flatMap((role) => role.needs.map((permission) => ({ type: "grant.toggle", role: role.id, permission }) as AccessAction)),
  ...PEOPLE.map((person) => ({ type: "assign.set", person: person.id, role: person.role }) as AccessAction),
  { type: "shared.disable", value: true },
  { type: "admin.separate", value: true },
];
const ssoTask: AccessAction[] = SSO_STATEMENTS.filter((item) => item.valid).map((item) => ({ type: "sso.toggle", id: item.id }));
const noteTask: AccessAction[] = [
  {
    type: "note.set",
    value: `Retire ${SHARED_ACCOUNT} and give each person a named account in a role. Require MFA for the VPN, web mail and administrators (security keys for admins), block legacy protocols, and keep one break-glass account. Apply least privilege through five roles, with request and approve split. Adopt SSO with MFA at the identity provider, and remove local accounts beside it.`,
  },
];
const everything = [...rankTask, ...mfaTask, ...rolesTask, ...ssoTask, ...noteTask];

test("scenario data is consistent and uses documentation ranges", () => {
  assert.equal(new Set(FINDINGS.map((item) => item.id)).size, FINDINGS.length);
  const publicAddress = /^(?:192\.0\.2|198\.51\.100|203\.0\.113)\./;
  assert.ok(SIGN_IN_LOG.every((row) => publicAddress.test(row.source)));
  const spray = SIGN_IN_LOG.filter((row) => row.source === "198.51.100.77");
  assert.ok(new Set(spray.map((row) => row.user)).size >= 8, "one source tries many different usernames");
  assert.ok(SIGN_IN_LOG.some((row) => row.user === SHARED_ACCOUNT && row.source === "203.0.113.64"), "shared account used from an unusual source");
  for (const scenario of MFA_SCENARIOS) assert.ok(scenario.accepted.every((id) => scenario.options.some((option) => option.id === id)));
  for (const role of ROLES) assert.ok(role.needs.every((id) => PERMISSIONS.some((permission) => permission.id === id)));
  assert.ok(PEOPLE.every((person) => ROLES.some((role) => role.id === person.role)));
});

test("the model answer is itself least privilege with separated duties", () => {
  const state = run(rolesTask);
  assert.ok(rolesAreLeastPrivilege(state.grants));
  assert.equal(breaksSeparationOfDuties(state.grants), false);
});

test("a fresh project has no completed task", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false, false]);
});

test("each task completes only with the learner's own work", () => {
  assert.deepEqual(done(run(rankTask)), [true, false, false, false, false]);
  assert.deepEqual(done(run(mfaTask)), [false, true, false, false, false]);
  assert.deepEqual(done(run(rolesTask)), [false, false, true, false, false]);
  assert.deepEqual(done(run(ssoTask)), [false, false, false, true, false]);
  assert.deepEqual(done(run(noteTask)), [false, false, false, false, true]);
});

test("ranking fails without the sign-in log, or when a low finding is rated above the real risks", () => {
  assert.equal(done(run(rankTask.slice(1)))[0], false, "never opened the sign-in log");
  assert.equal(done(run([...rankTask, { type: "rating.set", finding: "rotation", value: "high" }]))[0], false);
  assert.equal(done(run([...rankTask, { type: "rating.set", finding: "shared", value: "low" }]))[0], false);
  assert.equal(done(run([...rankTask, { type: "rating.set", finding: "reuse", value: "" }]))[0], false);
});

test("common MFA mistakes fail: SMS for admins or the VPN, legacy left open, break-glass under the normal policy", () => {
  for (const [scenario, method] of [["admin", "sms"], ["admin", "totp"], ["vpn", "sms"], ["vpn", "email"], ["mail", "sms"], ["legacy", "allow"], ["emergency", "same"], ["emergency", "delete"]] as const) {
    assert.equal(done(run([...mfaTask, { type: "mfa.set", scenario, method }]))[1], false, `${scenario} ${method}`);
  }
  assert.equal(done(run([...mfaTask, { type: "mfa.set", scenario: "vpn", method: "fido2" }]))[1], true, "a stronger method is accepted for the VPN");
});

test("role design fails with extra permissions, mixed duties, a shared account left on or daily-use admin", () => {
  const without = (action: AccessAction) => rolesTask.filter((item) => item !== action);
  assert.equal(done(run([...rolesTask, { type: "grant.toggle", role: "help-desk", permission: "users.admin" }]))[2], false, "help desk can create accounts");
  assert.equal(done(run([...rolesTask, { type: "grant.toggle", role: "ap-clerk", permission: "payments.approve" }]))[2], false, "request and approve in one role");
  assert.equal(done(run([...rolesTask, { type: "shared.disable", value: false }]))[2], false);
  assert.equal(done(run([...rolesTask, { type: "admin.separate", value: false }]))[2], false);
  assert.equal(done(run([...rolesTask, { type: "assign.set", person: "chloe", role: "ap-clerk" }]))[2], false, "wrong role for a person");
  assert.equal(done(run([...rolesTask, { type: "assign.set", person: "ana", role: "shared" }]))[2], false, "still on the shared account");
  assert.equal(done(run(without(rolesTask[0])))[2], false, "a missing permission");
  const everyone = run(ROLES.flatMap((role) => PERMISSIONS.map((permission) => ({ type: "grant.toggle", role: role.id, permission: permission.id }) as AccessAction)));
  assert.equal(rolesAreLeastPrivilege(everyone.grants), false);
  assert.ok(breaksSeparationOfDuties(everyone.grants));
  assert.deepEqual(extraPermissions("help-desk", run([{ type: "grant.toggle", role: "help-desk", permission: "users.admin" }]).grants), ["users.admin"]);
});

test("SSO answers fail when a wrong statement is ticked or a true one is missing", () => {
  assert.equal(done(run([...ssoTask, { type: "sso.toggle", id: "no-mfa" }]))[3], false);
  assert.equal(done(run([...ssoTask, { type: "sso.toggle", id: "oauth-auth" }]))[3], false);
  assert.equal(done(run(ssoTask.slice(1)))[3], false);
  assert.equal(done(run([...ssoTask, { type: "sso.toggle", id: "spof" }]))[3], false, "toggling twice clears it");
});

test("the note must name the shared account and the controls", () => {
  assert.equal(done(run([{ type: "note.set", value: "Fix everything soon." }]))[4], false);
  assert.equal(done(run([{ type: "note.set", value: noteTask[0].type === "note.set" ? noteTask[0].value.replace(SHARED_ACCOUNT, "the account") : "" }]))[4], false);
});

test("invalid actions change nothing", () => {
  const start = project.initial();
  assert.deepEqual(run([{ type: "rating.set", finding: "nope", value: "high" }]), start);
  assert.deepEqual(run([{ type: "mfa.set", scenario: "admin", method: "carrier-pigeon" }]), start);
  assert.deepEqual(run([{ type: "grant.toggle", role: "nobody" as never, permission: "payroll.view" }]), start);
  assert.deepEqual(run([{ type: "assign.set", person: "ana", role: "ceo" }]), start);
  assert.deepEqual(run([{ type: "sso.toggle", id: "nope" }]), start);
});

test("the ticket submits only when every task is done, and only once", () => {
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-17T00:00:00Z" }]).completedAt, null);
  const submitted = run([...everything, { type: "ticket.submit", at: "2026-12-17T00:00:00Z" }]);
  assert.equal(submitted.completedAt, "2026-12-17T00:00:00Z");
  assert.equal(applyAction(project, submitted, { type: "ticket.submit", at: "2027-01-01T00:00:00Z" }).completedAt, "2026-12-17T00:00:00Z");
});

test("state survives a reload and reset starts over", () => {
  const store = createMemoryStore();
  const state = run(everything);
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), [true, true, true, true, true]);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
  assert.equal(acceptSaved({ ...state, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...state, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...state, grants: { a: "x" } }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

console.log(`cyber access project: ${passed} tests passed`);
