import assert from "node:assert/strict";
import { activeRules, addressMatches, applyAction, evaluate, flowResults, planFeedback, policyFeedback } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findFirewallProject } from "../projects";
import { FLOWS, INITIAL_ORDER, RULES, STATE_QUESTIONS, STEPS } from "./scenario";
import type { FirewallAction, FirewallState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL firewall review project: ${name}`);
    throw error;
  }
}

const project = findFirewallProject("cybersecurity", "network-defence", "network-firewalls-for-defenders", "review-a-firewall-rule-set");
assert.ok(project, "module 19 project is registered");

function run(actions: FirewallAction[], from: FirewallState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: FirewallState) => project!.tasks.map((task) => task.check(state));
const failing = (state: FirewallState) => flowResults(state).filter((result) => !result.ok).map((result) => result.flow.id);

const rightStateAnswers: FirewallAction[] = STATE_QUESTIONS.map((question) => ({ type: "state.answer", question: question.id, value: question.answer }));
const rightFindings: FirewallAction[] = RULES.filter((rule) => rule.reviewed).map((rule) => ({ type: "rule.classify", id: rule.id, value: rule.answer! }));
const toggle = (...ids: string[]): FirewallAction[] => ids.map((id) => ({ type: "rule.toggle", id }));
const up = (id: string, times: number): FirewallAction[] => Array.from({ length: times }, () => ({ type: "rule.move", id, direction: "up" as const }));
const down = (id: string, times: number): FirewallAction[] => Array.from({ length: times }, () => ({ type: "rule.move", id, direction: "down" as const }));
/** Switch off every unwanted rule, add the jump host RDP rule and move the cleanup rule to the bottom. */
const rightPolicy: FirewallAction[] = [...toggle("r1", "r6", "r7", "r9", "r10", "r11", "r12", "p1"), ...down("r13", 6)];
const rightSteps: FirewallAction[] = STEPS.filter((step) => step.fits).map((step) => ({ type: "step.toggle", id: step.id }));
const NOTE =
  "Change plan for CHG-4019. First save the current configuration as the rollback point. Rule 1 (any to any) and rule 6 (RDP from the internet) are the most dangerous, so they go first. We disable the unwanted rules in small batches during the Saturday 02:00 maintenance window, retest web, mail and DNS after each batch, and delete the disabled rules only after a watch period. If anything breaks, re-enable them from the saved copy.";

test("scenario data is consistent", () => {
  assert.equal(new Set(RULES.map((rule) => rule.id)).size, RULES.length);
  assert.deepEqual([...INITIAL_ORDER].sort(), RULES.map((rule) => rule.id).sort());
  for (const rule of RULES.filter((item) => item.reviewed)) assert.ok(rule.answer, `${rule.id} has an answer`);
  assert.deepEqual(
    new Set(RULES.filter((rule) => rule.reviewed).map((rule) => rule.answer)),
    new Set(["needed", "too-broad", "unused", "shadowed", "dangerous"]),
    "every kind of finding is covered",
  );
  assert.equal(new Set(FLOWS.map((flow) => flow.id)).size, FLOWS.length);
  const documentation = /^(192\.0\.2|198\.51\.100|203\.0\.113)\./;
  for (const flow of FLOWS) assert.ok(documentation.test(flow.src) && documentation.test(flow.dst), `${flow.id} uses documentation addresses only`);
  for (const rule of RULES) for (const net of [rule.src, rule.dst]) assert.ok(net === "any" || documentation.test(net), `${rule.id} uses documentation addresses only`);
  assert.ok(STATE_QUESTIONS.every((question) => question.choices.filter((choice) => choice.id === question.answer).length === 1));
  assert.ok(STEPS.some((step) => !step.fits) && STEPS.some((step) => step.fits));
});

test("addresses match the way a firewall reads them", () => {
  assert.ok(addressMatches("192.0.2.0/24", "192.0.2.15"));
  assert.ok(!addressMatches("192.0.2.0/24", "192.0.3.15"));
  assert.ok(addressMatches("192.0.2.50", "192.0.2.50"));
  assert.ok(!addressMatches("192.0.2.50", "192.0.2.51"));
  assert.ok(addressMatches("any", "203.0.113.9"));
  assert.ok(addressMatches("0.0.0.0/0", "203.0.113.9"));
});

test("today the allow-everything rule decides every packet, so the bad traffic is allowed", () => {
  const start = project.initial();
  assert.deepEqual(done(start), [false, false, false, false]);
  assert.ok(FLOWS.every((flow) => evaluate(start, flow).rule?.id === "r1"));
  assert.deepEqual(failing(start), FLOWS.filter((flow) => flow.want === "deny").map((flow) => flow.id));
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run([...rightStateAnswers, ...rightFindings, ...rightPolicy, ...rightSteps, { type: "note.set", value: NOTE }]);
  assert.deepEqual(failing(state), []);
  assert.deepEqual(done(state), [true, true, true, true]);
  const submitted = applyAction(project, state, { type: "ticket.submit", at: "2026-12-17T15:00:00Z" });
  assert.equal(submitted.completedAt, "2026-12-17T15:00:00Z");
  assert.deepEqual(activeRules(state).map((rule) => rule.id), ["r2", "r3", "r4", "r5", "r8", "p1", "r13"]);
});

test("the stateful task needs both questions right", () => {
  assert.equal(done(run(rightStateAnswers.slice(0, 1)))[0], false);
  assert.equal(done(run([{ type: "state.answer", question: "reply", value: "inbound" }, rightStateAnswers[1]]))[0], false);
  assert.equal(done(run([rightStateAnswers[0], { type: "state.answer", question: "why12", value: "default" }]))[0], false, "rule 12 is not the default deny");
  assert.equal(done(run(rightStateAnswers))[0], true);
});

test("the risky-rules task needs every rule judged right, including the zero-hit traps", () => {
  assert.equal(done(run(rightFindings.slice(0, 11)))[1], false);
  assert.equal(done(run(rightFindings))[1], true);
  const wrongOne = (id: string, value: "needed" | "unused") => run([...rightFindings, { type: "rule.classify", id, value }]);
  assert.equal(done(wrongOne("r6", "needed"))[1], false, "internet RDP is not needed");
  assert.equal(done(wrongOne("r12", "needed"))[1], false, "a busy rule can still be too broad");
  assert.equal(done(wrongOne("r2", "unused"))[1], false, "a busy rule is not unused");
  assert.equal(done(wrongOne("r10", "unused"))[1], false, "the duplicate is shadowed, not unused");
  assert.equal(done(run([...rightFindings, { type: "rule.classify", id: "r1", value: "needed" }]))[1], false);
});

test("switching off only the allow-everything rule is not enough", () => {
  const state = run(toggle("r1"));
  assert.deepEqual(failing(state).sort(), ["d1", "d2", "d3", "d4", "d8"].sort());
  assert.match(policyFeedback(state) ?? "", /traffic checks fail/);
  assert.equal(done(state)[2], false);
});

test("rule order matters: a cleanup rule above the allows blocks the traffic that should pass", () => {
  const withoutMove = run([...toggle("r1", "r6", "r7", "r9", "r10", "r11", "r12", "p1")]);
  assert.deepEqual(failing(withoutMove), ["f6"], "the jump host RDP rule sits below the deny rule");
  assert.equal(evaluate(withoutMove, FLOWS.find((flow) => flow.id === "f6")!).rule?.id, "r13");
  assert.equal(done(withoutMove)[2], false);
  const moved = run([...toggle("r1", "r6", "r7", "r9", "r10", "r11", "r12", "p1"), ...up("p1", 5)]);
  assert.deepEqual(failing(moved), [], "moving the allow above the deny also works");
  assert.equal(policyFeedback(moved), null);
});

test("the broad staff RDP rule and a missing final deny fail the policy", () => {
  const broad = run([...rightPolicy, ...toggle("p2")]);
  assert.ok(failing(broad).includes("d4"), "staff PCs must not reach RDP");
  assert.equal(done(broad)[2], false);
  const noDeny = run(toggle("r1", "r6", "r7", "r9", "r10", "r11", "r12", "p1", "r13"));
  assert.deepEqual(failing(noDeny), [], "the implicit deny still drops the bad traffic");
  assert.match(policyFeedback(noDeny) ?? "", /final deny and log rule/);
  assert.equal(done(noDeny)[2], false, "default deny must be explicit and logged");
  const kept = run([...toggle("r1", "r6", "r7", "r9", "r11", "r12", "p1"), ...down("r13", 6)]);
  assert.deepEqual(failing(kept), [], "a duplicate rule changes no traffic");
  assert.match(policyFeedback(kept) ?? "", /Rule 10 still passes the checks but is not needed/);
  assert.equal(done(kept)[2], false);
});

test("the change plan needs every safe step, rejects the unsafe ones and explains why", () => {
  assert.equal(done(run([...rightSteps, { type: "note.set", value: NOTE }]))[3], true);
  assert.equal(done(run([...rightSteps.slice(0, 6), { type: "note.set", value: NOTE }]))[3], false, "a step is missing");
  assert.match(planFeedback(run(rightSteps.slice(0, 6))) ?? "", /missing 1 safe step\b/);
  const risky = run([...rightSteps, { type: "step.toggle", id: "delete-all" }, { type: "note.set", value: NOTE }]);
  assert.equal(done(risky)[3], false);
  assert.match(planFeedback(risky) ?? "", /One big change/);
  assert.match(planFeedback(run([{ type: "step.toggle", id: "trust-zero" }])) ?? "", /Counters/);
  assert.equal(planFeedback(run(rightSteps)), null);
  assert.equal(done(run([...rightSteps, { type: "step.toggle", id: "backup" }, { type: "step.toggle", id: "backup" }, { type: "note.set", value: NOTE }]))[3], true, "toggling twice keeps it");
});

test("the written plan must name the change, the way back, the window and the risky rules", () => {
  const base = rightSteps;
  const note = (value: string) => done(run([...base, { type: "note.set", value }]))[3];
  assert.equal(note("Fix the firewall soon."), false);
  assert.equal(note(NOTE.replace(/rollback point/g, "starting point").replace(/re-enable them from the saved copy/g, "ask for help")), false, "must mention a rollback");
  assert.equal(note(NOTE.replace(/CHG-4019/g, "the change")), false, "must reference the ticket");
  assert.equal(note(NOTE.replace(/Saturday 02:00 maintenance window/g, "next quiet time").replace(/\bwindow\b/g, "slot")), false, "must name a window");
  assert.equal(note(NOTE.replace(/disable/g, "remove")), false, "must say disable first");
  assert.equal(note(NOTE.replace(/Rule 1 \(any to any\) and rule 6 \(RDP from the internet\)/, "Two rules")), false, "must name the risky rules");
  assert.equal(note(NOTE), true);
});

test("the ticket cannot be submitted early, and unknown input is ignored", () => {
  const early = run([...rightStateAnswers, { type: "ticket.submit", at: "x" }]);
  assert.equal(early.completedAt, null);
  const start = project.initial();
  assert.equal(applyAction(project, start, { type: "rule.classify", id: "nope", value: "needed" }), start);
  assert.equal(applyAction(project, start, { type: "rule.classify", id: "r13", value: "needed" }), start, "the cleanup rule is not classified");
  assert.equal(applyAction(project, start, { type: "rule.classify", id: "r1", value: "villain" as never }), start);
  assert.equal(applyAction(project, start, { type: "state.answer", question: "reply", value: "magic" }), start);
  assert.equal(applyAction(project, start, { type: "state.answer", question: "nope", value: "table" }), start);
  assert.equal(applyAction(project, start, { type: "rule.toggle", id: "nope" }), start);
  assert.equal(applyAction(project, start, { type: "step.toggle", id: "nope" }), start);
  assert.equal(applyAction(project, start, { type: "rule.move", id: "r1", direction: "up" }), start, "the first rule cannot move up");
  assert.equal(applyAction(project, start, { type: "rule.move", id: "p2", direction: "down" }), start, "the last rule cannot move down");
  assert.equal(applyAction(project, start, { type: "rule.move", id: "nope", direction: "down" }), start);
  assert.equal(run([{ type: "note.set", value: "x".repeat(9000) }]).note.length, 4000);
});

test("state survives a reload and reset clears it", () => {
  const state = run([...rightStateAnswers, ...rightFindings.slice(0, 5), ...rightPolicy, ...rightSteps.slice(0, 3), { type: "tool.open", tool: "plan" }, { type: "note.set", value: NOTE }]);
  const store = createMemoryStore();
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, state);
  assert.deepEqual(done(loaded!), done(state));
  assert.deepEqual(loaded!.order, state.order, "the rule order is kept");
  assert.equal(acceptSaved({ ...state, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...state, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...state, steps: "backup" }, project.slug), null);
  assert.equal(acceptSaved({ ...state, order: ["r1"] }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.deepEqual(run([{ type: "reset" }], state), project.initial());
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
});

console.log(`cyber firewall review project: ${passed} tests passed`);
