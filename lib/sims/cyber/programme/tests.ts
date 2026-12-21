import assert from "node:assert/strict";
import { applyAction, draftProblems, emptyFunctions, gapFeedback, policiesFeedback, progressPercent, reasonsFeedback } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findProgrammeProject } from "../projects";
import { FRAMEWORKS, OUTCOMES, PEOPLE, POLICIES, PRACTICES, SAFEGUARDS, TODAY } from "./scenario";
import type { ProgrammeAction, ProgrammeState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL programme project: ${name}`);
    throw error;
  }
}

const project = findProgrammeProject("cybersecurity", "security-foundations", "security-frameworks-and-policy", "choose-a-framework-for-a-small-firm");
assert.ok(project, "module 7 project is registered");

function run(actions: ProgrammeAction[], from: ProgrammeState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
function done(state: ProgrammeState) {
  return project!.tasks.map((task) => task.check(state));
}

const rightKinds: ProgrammeAction[] = FRAMEWORKS.map((framework) => ({ type: "kind.set", id: framework.id, value: framework.kind }));
const rightPick: ProgrammeAction[] = [
  { type: "pick.set", value: "cis" },
  { type: "reason.toggle", id: "no-requirement" },
  { type: "reason.toggle", id: "size" },
  { type: "reason.toggle", id: "later" },
];
const rightMapping: ProgrammeAction[] = PRACTICES.map((practice) => ({ type: "practice.map", id: practice.id, value: practice.fn }));
const rightStatuses: ProgrammeAction[] = SAFEGUARDS.map((safeguard) => ({ type: "safeguard.set", id: safeguard.id, value: safeguard.answer }));
const rightGaps: ProgrammeAction[] = [
  { type: "gap.set", fn: "govern", field: "outcome", value: "g-owner" },
  { type: "gap.set", fn: "govern", field: "owner", value: "helen" },
  { type: "gap.set", fn: "govern", field: "due", value: "2027-02-26" },
  { type: "gap.set", fn: "respond", field: "outcome", value: "r-plan" },
  { type: "gap.set", fn: "respond", field: "owner", value: "sam" },
  { type: "gap.set", fn: "respond", field: "due", value: "2027-03-31" },
];
const RULES: Record<string, string> = {
  aup: "Staff must use company laptops and email for work only and must not install software that Priya has not approved.",
  access: "Every person must have their own account. Passwords must not be shared and finance and remote access must use MFA.",
  incident: "Anyone who sees a suspected incident must report it to Sam straight away. Sam must decide and call Priya within one hour.",
  backup: "Backups must run every night and Priya must restore a sample file every quarter and record the result of the test.",
  patch: "Priya must apply security patches to the servers and firewall within 30 days of release and record each update made.",
};
const rightPolicies: ProgrammeAction[] = ["aup", "access", "incident", "backup", "patch"].flatMap((id): ProgrammeAction[] => [
  { type: "policy.toggle", id },
  { type: "draft.set", id, field: "owner", value: "sam" },
  { type: "draft.set", id, field: "scope", value: "all-staff" },
  { type: "draft.set", id, field: "review", value: "2027-07-18" },
  { type: "draft.set", id, field: "rule", value: RULES[id] },
]);
const rightLayers: ProgrammeAction[] = [
  { type: "layer.set", id: "mfa-policy", value: "policy" },
  { type: "layer.set", id: "mfa-standard", value: "standard" },
  { type: "layer.set", id: "reset-steps", value: "procedure" },
  { type: "layer.set", id: "lock-screen", value: "guideline" },
];
const everything = [...rightKinds, ...rightPick, ...rightMapping, ...rightStatuses, ...rightGaps, ...rightPolicies, ...rightLayers];

test("scenario data is consistent", () => {
  assert.equal(new Set(PRACTICES.map((practice) => practice.id)).size, PRACTICES.length);
  assert.ok(new Set(PRACTICES.map((practice) => practice.fn)).size < 6, "the profile leaves at least one Function empty");
  assert.ok(!PRACTICES.some((practice) => practice.fn === "govern" || practice.fn === "respond"), "Govern and Respond are the gaps");
  assert.ok(OUTCOMES.some((outcome) => outcome.fn === "govern") && OUTCOMES.some((outcome) => outcome.fn === "respond"));
  assert.equal(POLICIES.filter((policy) => policy.wanted).length, 5);
  assert.ok(PEOPLE.some((person) => !person.employee));
  assert.ok(SAFEGUARDS.some((safeguard) => safeguard.answer === "partly"), "a tool being present is not the same as done");
});

test("a fresh project has no completed task", () => {
  assert.deepEqual(done(project!.initial()), [false, false, false, false, false, false]);
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run(everything);
  assert.deepEqual(done(state), [true, true, true, true, true, true]);
  const submitted = applyAction(project!, state, { type: "ticket.submit", at: "2027-01-18T10:00:00Z" });
  assert.equal(submitted.completedAt, "2027-01-18T10:00:00Z");
});

test("the framework kinds must all be right", () => {
  assert.equal(done(run(rightKinds))[0], true);
  assert.equal(done(run([...rightKinds, { type: "kind.set", id: "soc2", value: "certifiable" }]))[0], false, "SOC 2 is a report, not a certificate");
  assert.equal(done(run([...rightKinds, { type: "kind.set", id: "csf", value: "certifiable" }]))[0], false, "NIST does not certify against the CSF");
  assert.equal(done(run(rightKinds.slice(0, 4)))[0], false);
});

test("the recommendation needs a fitting framework and reasons from the firm's facts", () => {
  assert.equal(done(run(rightPick))[1], true);
  assert.equal(done(run([{ type: "pick.set", value: "csf" }, { type: "reason.toggle", id: "no-requirement" }, { type: "reason.toggle", id: "size" }]))[1], true);
  const iso = run([...rightPick, { type: "pick.set", value: "iso" }]);
  assert.equal(done(iso)[1], false);
  assert.match(reasonsFeedback(iso) ?? "", /no security staff|later step/);
  assert.match(reasonsFeedback(run([{ type: "pick.set", value: "pci" }])) ?? "", /card/);
  assert.equal(done(run([...rightPick, { type: "reason.toggle", id: "guarantee" }]))[1], false, "a framework cannot guarantee security");
  assert.equal(done(run([...rightPick, { type: "reason.toggle", id: "nist-cert" }]))[1], false);
  assert.equal(done(run([{ type: "pick.set", value: "cis" }, { type: "reason.toggle", id: "later" }]))[1], false, "needs the reasons from the facts");
  assert.match(reasonsFeedback(project!.initial()) ?? "", /Choose the framework/);
});

test("the current profile needs the right Function for every practice and the right status for every safeguard", () => {
  assert.equal(done(run([...rightMapping, ...rightStatuses]))[2], true);
  assert.equal(done(run(rightMapping))[2], false);
  assert.equal(done(run(rightStatuses))[2], false);
  assert.equal(done(run([...rightMapping, ...rightStatuses, { type: "practice.map", id: "backup", value: "protect" }]))[2], false, "tested backups are Recover");
  assert.equal(done(run([...rightMapping, ...rightStatuses, { type: "practice.map", id: "av-console", value: "respond" }]))[2], false, "reading alerts is Detect");
  assert.equal(done(run([...rightMapping, ...rightStatuses, { type: "safeguard.set", id: "backups", value: "done" }]))[2], false, "a backup that was never restored is not done");
  assert.equal(done(run([...rightMapping, ...rightStatuses, { type: "safeguard.set", id: "mfa", value: "done" }]))[2], false);
});

test("the progress figure counts only safeguards that are done", () => {
  assert.equal(progressPercent(run(rightStatuses)), 33);
  assert.equal(progressPercent(run(rightStatuses.map((action) => ({ ...action, value: "partly" }) as ProgrammeAction))), 0);
});

test("gap tasks follow the learner's own mapping", () => {
  const mapped = run(rightMapping);
  assert.deepEqual(emptyFunctions(mapped), ["govern", "respond"]);
  assert.deepEqual(emptyFunctions(project!.initial()).length, 6, "an unmapped profile has every Function empty");
  assert.equal(done(run([...rightGaps]))[3], false, "the mapping must be right first");
  assert.equal(done(run([...rightMapping, ...rightGaps]))[3], true);
  assert.equal(done(run([...rightMapping, ...rightGaps.slice(0, 3)]))[3], false, "Respond also needs a task");
  const wrongFunction = run([...rightMapping, ...rightGaps, { type: "gap.set", fn: "respond", field: "outcome", value: "d-logs" }]);
  assert.equal(done(wrongFunction)[3], false);
  assert.match(gapFeedback(wrongFunction, "respond") ?? "", /different Function/);
  const noOwner = run([...rightMapping, ...rightGaps, { type: "gap.set", fn: "govern", field: "owner", value: "" }]);
  assert.equal(done(noOwner)[3], false);
  assert.match(gapFeedback(noOwner, "govern") ?? "", /owner/);
  const past = run([...rightMapping, ...rightGaps, { type: "gap.set", fn: "govern", field: "due", value: "2026-12-01" }]);
  assert.equal(done(past)[3], false);
  assert.match(gapFeedback(past, "govern") ?? "", new RegExp(TODAY));
  assert.equal(done(run([...rightMapping, ...rightGaps, { type: "gap.set", fn: "govern", field: "due", value: "2027-02-30" }]))[3], false, "not a real date");
  assert.equal(done(run([...rightMapping, ...rightGaps, { type: "gap.set", fn: "govern", field: "due", value: "soon" }]))[3], false);
});

test("the first five policies are the ones the profile calls for", () => {
  assert.equal(done(run(rightPolicies))[4], true);
  const withBYOD = run([...rightPolicies, { type: "policy.toggle", id: "byod" }]);
  assert.equal(done(withBYOD)[4], false);
  assert.match(policiesFeedback(withBYOD) ?? "", /BYOD/);
  const withRemote = run(rightPolicies.filter((action) => !(action.type !== "ticket.submit" && "id" in action && action.id === "patch" && action.type === "policy.toggle")));
  assert.equal(done(withRemote)[4], false);
  assert.match(policiesFeedback(withRemote) ?? "", /Pick 1 more/);
  assert.equal(policiesFeedback(run(rightPolicies)), null);
});

test("each policy needs an in-house owner, all-staff scope, a review date within a year and a plain rule", () => {
  const state = run(rightPolicies);
  assert.deepEqual(draftProblems(state, "aup"), []);
  const contractor = run([{ type: "draft.set", id: "aup", field: "owner", value: "priya" }], state);
  assert.match(draftProblems(contractor, "aup").join(" "), /inside the firm/);
  assert.equal(done(contractor)[4], false);
  const noOwner = run([{ type: "draft.set", id: "aup", field: "owner", value: "" }], state);
  assert.match(draftProblems(noOwner, "aup").join(" "), /owner/);
  const itOnly = run([{ type: "draft.set", id: "aup", field: "scope", value: "it" }], state);
  assert.match(draftProblems(itOnly, "aup").join(" "), /all staff/);
  assert.equal(done(itOnly)[4], false);
  for (const review of ["", "next year", "2027-01-18", "2026-12-01", "2028-01-19", "2027-13-01"]) {
    const bad = run([{ type: "draft.set", id: "aup", field: "review", value: review }], state);
    assert.ok(draftProblems(bad, "aup").some((problem) => /review date/i.test(problem)), `review "${review}" is rejected`);
    assert.equal(done(bad)[4], false);
  }
  assert.deepEqual(draftProblems(run([{ type: "draft.set", id: "aup", field: "review", value: "2028-01-18" }], state), "aup"), [], "exactly a year is allowed");
  const vague = run([{ type: "draft.set", id: "backup", field: "rule", value: `${RULES.backup} Backups must be appropriate to the data.` }], state);
  assert.match(draftProblems(vague, "backup").join(" "), /vague/);
  assert.equal(done(vague)[4], false);
  const noMust = run([{ type: "draft.set", id: "backup", field: "rule", value: "Backups should run every night and someone ought to restore a test file now and then." }], state);
  assert.match(draftProblems(noMust, "backup").join(" "), /must/);
  const offTopic = run([{ type: "draft.set", id: "patch", field: "rule", value: "Staff must always wear their visitor badge and must greet every guest in the lobby politely." }], state);
  assert.match(draftProblems(offTopic, "patch").join(" "), /does not seem to be about/);
  assert.equal(done(run([{ type: "draft.set", id: "patch", field: "rule", value: "Must patch." }], state))[4], false, "too short");
});

test("the document layers must all be right", () => {
  assert.equal(done(run(rightLayers))[5], true);
  assert.equal(done(run([...rightLayers, { type: "layer.set", id: "mfa-standard", value: "policy" }]))[5], false);
  assert.equal(done(run([...rightLayers, { type: "layer.set", id: "lock-screen", value: "standard" }]))[5], false, "advice is a guideline, not a mandatory standard");
  assert.equal(done(run(rightLayers.slice(0, 3)))[5], false);
});

test("the ticket cannot be submitted early, and unknown input is ignored", () => {
  const early = run([...rightKinds, { type: "ticket.submit", at: "x" }]);
  assert.equal(early.completedAt, null);
  const start = project!.initial();
  assert.equal(applyAction(project!, start, { type: "kind.set", id: "nope", value: "guidance" }), start);
  assert.equal(applyAction(project!, start, { type: "kind.set", id: "csf", value: "magic" as never }), start);
  assert.equal(applyAction(project!, start, { type: "pick.set", value: "nope" }), start);
  assert.equal(applyAction(project!, start, { type: "reason.toggle", id: "nope" }), start);
  assert.equal(applyAction(project!, start, { type: "practice.map", id: "backup", value: "nope" as never }), start);
  assert.equal(applyAction(project!, start, { type: "practice.map", id: "nope", value: "protect" }), start);
  assert.equal(applyAction(project!, start, { type: "safeguard.set", id: "assets", value: "perfect" as never }), start);
  assert.equal(applyAction(project!, start, { type: "gap.set", fn: "govern", field: "outcome", value: "nope" }), start);
  assert.equal(applyAction(project!, start, { type: "gap.set", fn: "govern", field: "owner", value: "nobody" }), start);
  assert.equal(applyAction(project!, start, { type: "policy.toggle", id: "nope" }), start);
  assert.equal(applyAction(project!, start, { type: "draft.set", id: "aup", field: "owner", value: "nobody" }), start);
  assert.equal(applyAction(project!, start, { type: "layer.set", id: "nope", value: "policy" }), start);
  assert.equal(run([{ type: "draft.set", id: "aup", field: "rule", value: "x".repeat(9000) }]).drafts.aup.rule.length, 1500);
  const submitted = run([...everything, { type: "ticket.submit", at: "first" }, { type: "ticket.submit", at: "second" }]);
  assert.equal(submitted.completedAt, "first");
});

test("state survives a reload and reset clears it", () => {
  const state = run([...everything, { type: "tool.open", tool: "policies" }]);
  const store = createMemoryStore();
  store.save(project!.slug, state);
  const loaded = store.load(project!.slug);
  assert.deepEqual(loaded, state);
  assert.deepEqual(done(loaded!), done(state));
  assert.equal(acceptSaved({ ...state, version: 99 }, project!.slug), null);
  assert.equal(acceptSaved({ ...state, project: "other" }, project!.slug), null);
  assert.equal(acceptSaved({ ...state, chosen: "aup" }, project!.slug), null);
  assert.equal(acceptSaved({ ...state, drafts: null }, project!.slug), null);
  assert.equal(acceptSaved(null, project!.slug), null);
  assert.deepEqual(run([{ type: "reset" }], state), project!.initial());
  store.clear(project!.slug);
  assert.equal(store.load(project!.slug), null);
});

console.log(`cyber programme project: ${passed} tests passed`);
