import assert from "node:assert/strict";
import { applyAction, controlFeedback } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findBriefingProject } from "../projects";
import { ASSETS, CONTROLS, STATEMENTS } from "./scenario";
import type { BriefingAction, BriefingState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL briefing project: ${name}`);
    throw error;
  }
}

const project = findBriefingProject("cybersecurity", "security-foundations", "what-cybersecurity-is", "explain-security-to-a-new-hire");
assert.ok(project, "module 1 project is registered");

function run(actions: BriefingAction[], from: BriefingState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: BriefingState) => project!.tasks.map((task) => task.check(state));

const rightAssets: BriefingAction[] = ["payroll", "supplier-invoices", "web-shop"].map((id) => ({
  type: "asset.set",
  id,
  value: ASSETS.find((asset) => asset.id === id)!.answer,
}));
const rightStatements: BriefingAction[] = STATEMENTS.map((statement) => ({ type: "statement.set", id: statement.id, value: statement.answer }));
const rightControls: BriefingAction[] = [
  { type: "control.toggle", id: "callback" },
  { type: "control.toggle", id: "mfa" },
];
const NOTE =
  "Welcome to Northgate. We protect three things above all. Payroll records need confidentiality: only HR should see them. Supplier invoices need integrity, because a changed bank account sends our money to a criminal. The order website needs availability, because every hour offline loses sales. Take last month's invoice fraud: the threat is a criminal emailing as a supplier, the vulnerability is that bank changes need no second check, and the risk is paying the wrong account. We layer controls: a call-back rule on bank changes, and multi-factor authentication on the accounting system. Report anything odd to IT.";

test("scenario data is consistent", () => {
  assert.equal(new Set(ASSETS.map((asset) => asset.id)).size, ASSETS.length);
  assert.ok(new Set(ASSETS.map((asset) => asset.answer)).size === 3, "all three properties are covered");
  assert.equal(STATEMENTS.filter((statement) => statement.answer === "threat").length, 1);
  assert.equal(STATEMENTS.filter((statement) => statement.answer === "risk").length, 1);
  assert.ok(STATEMENTS.some((statement) => statement.id === "unpatched" && statement.answer === "vulnerability"), "a missing patch is a vulnerability, not a threat");
  assert.ok(CONTROLS.filter((control) => control.fits).length >= 3 && CONTROLS.some((control) => !control.fits));
  assert.ok(new Set(CONTROLS.filter((control) => control.fits).map((control) => control.layer)).size >= 3);
});

test("a fresh project has no completed task", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false]);
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run([...rightAssets, ...rightStatements, ...rightControls, { type: "note.set", value: NOTE }]);
  assert.deepEqual(done(state), [true, true, true, true]);
  const submitted = applyAction(project, state, { type: "ticket.submit", at: "2026-12-17T04:00:00Z" });
  assert.equal(submitted.completedAt, "2026-12-17T04:00:00Z");
});

test("the CIA task needs three assets and every choice right", () => {
  assert.equal(done(run(rightAssets.slice(0, 2)))[0], false);
  const wrong = run([...rightAssets, { type: "asset.set", id: "price-list", value: "confidentiality" }]);
  assert.equal(done(wrong)[0], false, "the public price list is not a confidentiality asset");
  const four = run([...rightAssets, { type: "asset.set", id: "contracts", value: "confidentiality" }]);
  assert.equal(done(four)[0], true);
  assert.equal(done(run([...rightAssets.slice(0, 2), { type: "asset.set", id: "web-shop", value: "confidentiality" }]))[0], false);
});

test("calling a missing patch a threat fails the classification task", () => {
  const state = run([...rightStatements, { type: "statement.set", id: "unpatched", value: "threat" }]);
  assert.equal(done(state)[1], false);
  assert.equal(done(run(rightStatements.slice(0, 6)))[1], false, "every statement must be sorted");
});

test("the controls task rejects poor combinations and explains why", () => {
  const sameLayer = run([{ type: "control.toggle", id: "callback" }, { type: "control.toggle", id: "dual-approval" }]);
  assert.equal(done(sameLayer)[2], false);
  assert.match(controlFeedback(sameLayer) ?? "", /same layer|different layers/);
  const irrelevant = run([{ type: "control.toggle", id: "callback" }, { type: "control.toggle", id: "badges" }]);
  assert.equal(done(irrelevant)[2], false);
  assert.match(controlFeedback(irrelevant) ?? "", /Badge readers/);
  assert.equal(done(run([{ type: "control.toggle", id: "mfa" }]))[2], false);
  const three = run([...rightControls, { type: "control.toggle", id: "change-alert" }]);
  assert.equal(done(three)[2], false);
  assert.equal(done(run([...rightControls, { type: "control.toggle", id: "mfa" }]))[2], false, "toggling off removes it");
  assert.equal(controlFeedback(run(rightControls)), null);
  assert.equal(done(run([{ type: "control.toggle", id: "change-alert" }, { type: "control.toggle", id: "callback" }]))[2], true);
});

test("the briefing must cover the assets, the terms and the chosen controls", () => {
  const base = [...rightAssets, ...rightStatements, ...rightControls];
  assert.equal(done(run([...base, { type: "note.set", value: "Security matters. Be careful with email." }]))[3], false);
  assert.equal(done(run([...base, { type: "note.set", value: NOTE.replace(/multi-factor authentication/g, "better passwords") }]))[3], false, "must name the recommended control");
  assert.equal(done(run([...base, { type: "note.set", value: NOTE.replace(/Payroll records/g, "Staff records") }]))[3], false, "must name three assets");
  assert.equal(done(run([...base, { type: "note.set", value: NOTE.replace(/vulnerability/g, "weakness") }]))[3], false, "must use the vulnerability term");
  assert.equal(done(run([...base, { type: "note.set", value: NOTE }]))[3], true);
});

test("the ticket cannot be submitted early, and unknown input is ignored", () => {
  const early = run([...rightAssets, { type: "ticket.submit", at: "x" }]);
  assert.equal(early.completedAt, null);
  const start = project.initial();
  assert.equal(applyAction(project, start, { type: "asset.set", id: "nope", value: "integrity" }), start);
  assert.equal(applyAction(project, start, { type: "statement.set", id: "fraudster", value: "villain" as never }), start);
  assert.equal(applyAction(project, start, { type: "control.toggle", id: "nope" }), start);
  assert.equal(applyAction(project, run([{ type: "note.set", value: "x".repeat(9000) }]), { type: "note.set", value: "y".repeat(9000) }).note.length, 4000);
});

test("state survives a reload and reset clears it", () => {
  const state = run([...rightAssets, ...rightControls, { type: "tool.open", tool: "controls" }, { type: "note.set", value: NOTE }]);
  const store = createMemoryStore();
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, state);
  assert.deepEqual(done(loaded!), done(state));
  assert.equal(acceptSaved({ ...state, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...state, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...state, recommended: "callback" }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.deepEqual(run([{ type: "reset" }], state), project.initial());
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
});

console.log(`cyber briefing project: ${passed} tests passed`);
