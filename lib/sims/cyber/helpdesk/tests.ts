import assert from "node:assert/strict";
import { applyAction, dialNumber, digitsOnly, searchCallLog } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findHelpdeskProject, hasCyberProject } from "../projects";
import type { HelpdeskAction, HelpdeskState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL helpdesk project: ${name}`);
    throw error;
  }
}

const project = findHelpdeskProject("cybersecurity", "security-foundations", "social-engineering-and-insider-threats", "spot-the-social-engineering-attempt");
assert.ok(project, "module 9 project is registered");
assert.ok(hasCyberProject("cybersecurity", "security-foundations", "social-engineering-and-insider-threats", "spot-the-social-engineering-attempt"));

function run(actions: HelpdeskAction[], from: HelpdeskState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: HelpdeskState) => project!.tasks.map((task) => task.check(state));
const only = (index: number) => project!.tasks.map((_, i) => i === index);

const verify: HelpdeskAction[] = [
  { type: "directory.view", id: "maria" },
  { type: "phone.dial", number: "+1 202 555 0188" },
  { type: "chat.send", to: "peter", text: "Maria asked for a reset on a new phone. Did you approve this?" },
];
const contain: HelpdeskAction[] = [
  { type: "account.select", id: "maria" },
  { type: "account.lock", id: "maria" },
  { type: "account.revoke", id: "maria" },
  { type: "device.remove", id: "maria", device: "android" },
];
const restore: HelpdeskAction[] = [
  { type: "notify.send", target: "maria-work" },
  { type: "password.reset", id: "maria", via: "registered" },
];
const alertText = "Today an outside caller phoned several of us pretending to be Maria Alvarez. Do not act on a phone request alone: verify with a call-back on the number on record, and report anything odd to Security straight away.";
const others: HelpdeskAction[] = [
  { type: "calllog.search", query: "4100" },
  { type: "chat.send", to: "dev", text: "Did the caller at 10:31 ask you to change anything?" },
  { type: "alert.set", audience: "all", text: alertText },
  { type: "alert.send" },
];
const noteFields = {
  contact: "Phone, 10:42, caller ID shown as internal extension 4100",
  claimed: "Maria Alvarez, Finance Director",
  request: "Urgent password reset and MFA re-registration on a new phone",
  action: "Called Maria back on her mobile on record, locked the account, revoked the session and removed the new device",
  outcome: "Maria confirmed she did not call",
  followUp: "Staff alert sent, Dev warned about the bank change, account monitored",
  verifier: "Rosa, 11:05",
};
const record: HelpdeskAction[] = [...Object.entries(noteFields).map(([field, value]) => ({ type: "note.set" as const, field, value })), { type: "report.submit" }];
const thanks: HelpdeskAction[] = [{ type: "reply.send", kind: "thank" }];
const findings: HelpdeskAction[] = [
  { type: "technique.toggle", id: "pretexting" },
  { type: "technique.toggle", id: "vishing" },
  { type: "pressure.toggle", id: "authority" },
  { type: "pressure.toggle", id: "urgency" },
  { type: "pressure.toggle", id: "familiarity" },
  { type: "insider.set", id: "compromised" },
];
const everything: HelpdeskAction[] = [...verify, ...contain, ...restore, ...others, ...record, ...thanks, ...findings];

test("a fresh project has nothing done", () => {
  assert.deepEqual(done(project!.initial()), project!.tasks.map(() => false));
  assert.equal(project!.tasks.length, 8);
});

test("a learner who does everything the lessons teach passes every task", () => {
  assert.deepEqual(done(run(everything)), project!.tasks.map(() => true));
});

test("phone: numbers on record, the caller's number and the caller ID behave differently", () => {
  assert.equal(digitsOnly("+1 (202) 555-0188"), "12025550188");
  assert.equal(dialNumber("2025550188")?.id, "mobile-record");
  assert.equal(dialNumber("4100")?.id, "caller-id");
  assert.equal(dialNumber("+1 202 555 0171")?.id, "caller-supplied");
  assert.equal(dialNumber("4102")?.answered, false);
  assert.equal(dialNumber("9999"), null);
  const state = run([{ type: "phone.dial", number: "9999" }, { type: "phone.dial", number: "" }]);
  assert.equal(state.phone.length, 1);
  assert.match(state.phone[0].result, /not in service/);
});

test("calling back the number the caller gave, or the caller ID, fails the call-back task", () => {
  assert.equal(done(run([...verify, { type: "phone.dial", number: "+1 202 555 0171" }]))[0], false);
  assert.equal(done(run([...verify, { type: "phone.dial", number: "4100" }]))[0], false);
  assert.equal(done(run(verify))[0], true);
  assert.equal(done(run(verify.filter((a) => a.type !== "phone.dial")))[0], false, "must reach Maria on a number on record");
  assert.equal(done(run(verify.filter((a) => a.type !== "directory.view")))[0], false, "must look her up in the directory");
});

test("the desk phone on record rings out, so the learner must try the mobile on record", () => {
  assert.equal(done(run([{ type: "directory.view", id: "maria" }, { type: "phone.dial", number: "4102" }]))[0], false);
});

test("manager approval comes from the manager on record, by chat or phone", () => {
  assert.equal(done(run(verify))[1], true);
  assert.equal(done(run([{ type: "directory.view", id: "maria" }, { type: "phone.dial", number: "4101" }]))[1], true);
  assert.equal(done(run([{ type: "directory.view", id: "maria" }, { type: "chat.send", to: "tom", text: "approve?" }]))[1], false);
  assert.equal(done(run([{ type: "chat.send", to: "peter", text: "   " }]))[1], false);
});

test("containment needs the lock, the session and the attacker's device, and nothing else touched", () => {
  assert.equal(done(run(contain))[2], true);
  for (const skip of ["account.lock", "account.revoke", "device.remove"]) assert.equal(done(run(contain.filter((a) => a.type !== skip)))[2], false, skip);
  assert.equal(done(run([...contain, { type: "device.remove", id: "maria", device: "iphone" }]))[2], false, "removing her real phone is a mistake");
  assert.equal(done(run([...contain, { type: "account.lock", id: "peter" }]))[2], false, "locking the CFO is collateral damage");
  assert.equal(done(run([...contain, { type: "account.revoke", id: "tom" }]))[2], false);
  assert.equal(done(run([...contain, { type: "device.remove", id: "tom", device: "phone" }]))[2], false);
  assert.equal(done(run([{ type: "device.remove", id: "maria", device: "ghost" }])).some(Boolean), false);
});

test("a new password goes only to the registered contact, after the owner is reached and the attacker removed", () => {
  const withRestore = [...verify, ...contain, ...restore];
  assert.equal(done(run(withRestore))[3], true);
  const early = [...verify, { type: "notify.send" as const, target: "maria-work" }, { type: "password.reset" as const, id: "maria", via: "registered" }, ...contain];
  assert.equal(done(run(early))[3], false, "reset before containment leaves the attacker in");
  const unreached = [...contain, ...restore];
  assert.equal(done(run(unreached))[3], false, "never reached Maria on a number on record");
  const phoned = [...verify, ...contain, ...restore, { type: "password.reset" as const, id: "maria", via: "phone" }];
  assert.equal(done(run(phoned))[3], false, "reading a password aloud is the original mistake");
  assert.equal(done(run([...verify, ...contain, { type: "notify.send", target: "caller-email" }, ...restore]))[3], false, "the caller's address is attacker-controlled");
  assert.equal(done(run([...verify, ...contain, { type: "password.reset", id: "maria", via: "registered" }]))[3], false, "the owner must be told");
  assert.equal(done(run([...verify, ...contain, { type: "notify.send", target: "maria-mobile" }, { type: "password.reset", id: "maria", via: "registered" }]))[3], true);
});

test("the call log reveals the other calls, and a miss does not count", () => {
  assert.equal(searchCallLog("0143").length, 3);
  assert.equal(searchCallLog("4100").length, 4);
  assert.equal(searchCallLog("ab").length, 0);
  const wrong = [{ type: "calllog.search" as const, query: "4102" }, ...others.slice(1)];
  assert.equal(done(run(wrong))[4], false, "searching the wrong thing finds nothing");
  assert.equal(done(run(others))[4], true);
  assert.equal(done(run(others.filter((a) => a.type !== "chat.send")))[4], false, "Dev must be asked");
  assert.equal(done(run(others.filter((a) => a.type !== "alert.send")))[4], false, "the alert must be sent");
});

test("a staff alert must reach the right people and say what to do", () => {
  const send = (audience: string, text: string) => run([{ type: "calllog.search", query: "4100" }, { type: "chat.send", to: "dev", text: "hi" }, { type: "alert.set", audience, text }, { type: "alert.send" }]);
  assert.equal(done(send("helpdesk", alertText))[4], false, "help desk only misses Finance");
  assert.equal(done(send("finance", alertText))[4], true);
  assert.equal(done(send("all", "Be careful on the phone today."))[4], false);
  assert.equal(done(send("all", `${alertText} See https://example.com/help`))[4], false, "no links");
  assert.equal(done(send("all", alertText.replace("report anything odd to Security", "tell your manager").replace("verify", "check")))[4], false);
  const editedAfter = run([...everything, { type: "alert.set", audience: "all", text: "x" }]);
  assert.equal(done(editedAfter)[4], true, "the alert that was sent is what counts");
  assert.equal(run([{ type: "alert.send" }]).sentAlerts.length, 0, "an alert needs an audience and text");
});

test("the incident note needs the facts, the report and a verifier", () => {
  assert.equal(done(run(record))[5], true);
  assert.equal(done(run(record.filter((a) => a.type !== "report.submit")))[5], false, "writing it is not reporting it");
  for (const field of Object.keys(noteFields)) {
    assert.equal(done(run(record.filter((a) => !(a.type === "note.set" && a.field === field))))[5], false, field);
  }
  const noTime = run([...record, { type: "note.set", field: "verifier", value: "Rosa" }]);
  assert.equal(done(noTime)[5], false, "the time must be recorded");
  assert.equal(done(run([...record, { type: "note.set", field: "contact", value: "Email" }]))[5], false);
  assert.equal(run([{ type: "note.set", field: "other", value: "x" }]).note.contact, "");
});

test("Tom is thanked, not blamed, and only one reply is sent", () => {
  assert.equal(done(run(thanks))[6], true);
  assert.equal(done(run([{ type: "reply.send", kind: "warn" }]))[6], false);
  assert.equal(done(run([{ type: "reply.send", kind: "none" }]))[6], false);
  assert.equal(done(run([{ type: "reply.send", kind: "warn" }, ...thanks]))[6], false, "a warning cannot be taken back");
  assert.equal(done(run([{ type: "reply.send", kind: "other" }]))[6], false);
});

test("findings need exactly the right techniques, pressures and insider type", () => {
  assert.equal(done(run(findings))[7], true);
  assert.equal(done(run([...findings, { type: "technique.toggle", id: "smishing" }]))[7], false);
  assert.equal(done(run([...findings, { type: "pressure.toggle", id: "reward" }]))[7], false);
  assert.equal(done(run([...findings, { type: "insider.set", id: "malicious" }]))[7], false);
  assert.equal(done(run(findings.slice(1)))[7], false);
  assert.equal(run([{ type: "technique.toggle", id: "x" }]).techniques.length, 0);
});

test("inputs are validated and limited", () => {
  assert.equal(run([{ type: "tool.open", tool: "x" as never }]).tool, "notes");
  assert.equal(run([{ type: "tool.open", tool: "phone" }]).tool, "phone");
  assert.equal(run([{ type: "directory.view", id: "stranger" }]).events.length, 0);
  assert.equal(run([{ type: "chat.send", to: "stranger", text: "hi" }]).chat.length, 0);
  assert.equal(run([{ type: "account.lock", id: "stranger" }]).events.length, 0);
  assert.equal(run([{ type: "password.reset", id: "maria", via: "email" }]).accounts.maria.reset, "");
  assert.equal(run([{ type: "notify.send", target: "stranger" }]).events.length, 0);
  assert.equal(run([{ type: "alert.set", audience: "stranger", text: "x" }]).alertAudience, "");
  assert.equal(run([{ type: "note.set", field: "action", value: "x".repeat(9000) }]).note.action.length, 2000);
  assert.equal(run(Array.from({ length: 400 }, () => ({ type: "directory.view" as const, id: "maria" }))).events.length, 300);
  assert.equal(run(Array.from({ length: 60 }, () => ({ type: "phone.dial" as const, number: "4100" }))).phone.length, 40);
});

test("the ticket submits only when every task passes, and only once", () => {
  assert.equal(run([...verify, { type: "ticket.submit", at: "2026-12-21T11:00:00Z" }]).completedAt, null);
  const submitted = run([...everything, { type: "ticket.submit", at: "2026-12-21T11:00:00Z" }]);
  assert.deepEqual(done(submitted), project!.tasks.map(() => true));
  assert.equal(submitted.completedAt, "2026-12-21T11:00:00Z");
  assert.equal(applyAction(project!, submitted, { type: "ticket.submit", at: "later" }).completedAt, "2026-12-21T11:00:00Z");
});

test("state survives a reload, is rejected when malformed, and resets", () => {
  const state = run(everything);
  const store = createMemoryStore();
  store.save(project!.slug, state);
  const loaded = store.load(project!.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), project!.tasks.map(() => true));
  store.clear(project!.slug);
  assert.equal(store.load(project!.slug), null);
  const good = JSON.parse(JSON.stringify(project!.initial()));
  assert.ok(acceptSaved(good, project!.slug));
  assert.equal(acceptSaved({ ...good, version: 99 }, project!.slug), null);
  assert.equal(acceptSaved({ ...good, project: "other" }, project!.slug), null);
  assert.equal(acceptSaved({ ...good, events: "no" }, project!.slug), null);
  assert.equal(acceptSaved({ ...good, accounts: null }, project!.slug), null);
  assert.equal(acceptSaved(null, project!.slug), null);
  assert.deepEqual(run([...everything, { type: "reset" }]), project!.initial());
  void only;
});

console.log(`cyber helpdesk project: ${passed} tests passed`);
