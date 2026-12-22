import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findPhysicalProject } from "../projects";
import { QUESTIONS, SETTINGS, SPOTS } from "./scenario";
import type { PhysicalAction, PhysicalState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL physical project: ${name}`);
    throw error;
  }
}

const project = findPhysicalProject("cybersecurity", "security-foundations", "physical-security", "review-office-physical-security");
assert.ok(project, "module 10 project is registered");

function run(actions: PhysicalAction[], from: PhysicalState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: PhysicalState) => project!.tasks.map((task) => task.check(state));
const ids = project.tasks.map((task) => task.id);
const only = (...passing: string[]) => ids.map((id) => passing.includes(id));
const set = (id: string, value: string): PhysicalAction => ({ type: "setting.set", id, value });
const walk: PhysicalAction[] = SPOTS.map((spot) => ({ type: "spot.inspect", spot: spot.id }) as PhysicalAction);

const doorFix = [set("door.wedge", "removed"), set("door.deliveries", "reception"), set("door.alarm", "on"), set("door.camera", "on")];
const visitorFix = [set("visitor.id", "photo"), set("visitor.badge", "distinct"), set("visitor.escort", "always"), set("visitor.log", "inout")];
const rearFix = [set("fire.silence", "locked"), set("fire.alert", "on"), set("fire.camera", "on")];
const tailFix = [set("tail.rule", "badge"), set("tail.challenge", "backed")];
const portFix = [set("port.state", "dot1x"), set("port.walk", "monthly")];
const deskFix = [set("desk.screen", "filter"), set("desk.lock", "10"), set("desk.clean", "policy")];
const disposalFix = [set("disp.pc", "clear"), set("disp.laptop", "purge"), set("disp.drive", "destroy"), set("disp.record", "register")];
const serverFix = [set("srv.access", "badge"), set("srv.log", "reviewed"), set("srv.rack", "locked"), set("srv.storage", "cleared"), set("srv.ups", "ups"), set("srv.sensors", "temp-leak"), set("srv.test", "recorded")];
const answers: PhysicalAction[] = QUESTIONS.map((question) => ({ type: "answer.set", id: question.id, value: question.answer }) as PhysicalAction);
const everything = [...walk, ...doorFix, ...visitorFix, ...rearFix, ...tailFix, ...portFix, ...deskFix, ...disposalFix, ...serverFix, ...answers];

test("a fresh project has no completed task", () => {
  assert.deepEqual(done(project.initial()), ids.map(() => false));
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run(everything);
  assert.deepEqual(done(state), ids.map(() => true));
  assert.equal(applyAction(project, state, { type: "ticket.submit", at: "2026-12-21T10:00:00Z" }).completedAt, "2026-12-21T10:00:00Z");
});

test("submitting before every task passes does nothing", () => {
  assert.equal(applyAction(project, run([...walk, ...doorFix]), { type: "ticket.submit", at: "x" }).completedAt, null);
});

test("controls cannot be changed before the area is inspected", () => {
  const state = run([set("door.wedge", "removed")]);
  assert.equal(state.settings["door.wedge"], "wedge");
  assert.match(state.message, /Inspect/);
  assert.equal(run([{ type: "spot.inspect", spot: "front-door" }, set("door.wedge", "removed")]).settings["door.wedge"], "removed");
});

test("unknown settings, values, areas and answers are ignored", () => {
  const start = run(walk);
  assert.deepEqual(run([set("nope", "x"), set("door.wedge", "nope"), { type: "spot.open", spot: "roof" as never }, { type: "answer.set", id: "kind", value: "nope" }, { type: "tab.open", tab: "x" as never }], start), start);
});

test("front door: removing the wedge alone, or only the alarm, is not enough", () => {
  assert.equal(done(run([...walk, set("door.wedge", "removed")]))[1], false);
  assert.equal(done(run([...walk, set("door.alarm", "on"), set("door.camera", "on")]))[1], false, "an alarm with the wedge still in");
  assert.equal(done(run([...walk, ...doorFix]))[1], true);
});

test("visitors: every part of the process is needed", () => {
  for (const missing of visitorFix) {
    assert.equal(done(run([...walk, ...visitorFix.filter((action) => action !== missing)]))[2], false, JSON.stringify(missing));
  }
  assert.equal(done(run([...walk, ...visitorFix]))[2], true);
});

test("rear door: an alert and camera behind a silenceable alarm fails", () => {
  assert.equal(done(run([...walk, set("fire.alert", "on"), set("fire.camera", "on")]))[3], false);
  assert.equal(done(run([...walk, ...rearFix]))[3], true);
});

test("tailgating: a sign-style or half measure fails", () => {
  assert.equal(done(run([...walk, set("tail.rule", "badge")]))[4], false, "rule without leaders backing challenges");
  assert.equal(done(run([...walk, set("tail.challenge", "backed"), set("tail.antipassback", "on")]))[4], false);
  assert.equal(done(run([...walk, ...tailFix]))[4], true);
});

test("rogue devices: a sticker does not count, disabling or 802.1X plus walkthroughs does", () => {
  assert.equal(done(run([...walk, set("port.sticker", "on"), set("port.walk", "monthly")]))[5], false);
  assert.equal(done(run([...walk, set("port.state", "disabled")]))[5], false, "no walkthrough");
  assert.equal(done(run([...walk, set("port.state", "disabled"), set("port.walk", "monthly")]))[5], true);
  assert.equal(done(run([...walk, ...portFix]))[5], true);
});

test("desk: a 60 minute or missing lock fails", () => {
  assert.equal(done(run([...walk, set("desk.screen", "filter"), set("desk.lock", "60"), set("desk.clean", "policy")]))[6], false);
  assert.equal(done(run([...walk, ...deskFix]))[6], true);
});

test("disposal: deleting files, overwriting an SSD or skipping the record fails", () => {
  assert.equal(done(run([...walk, set("disp.pc", "delete"), set("disp.laptop", "purge"), set("disp.drive", "destroy"), set("disp.record", "register")]))[7], false, "delete is not sanitisation");
  assert.equal(done(run([...walk, set("disp.pc", "clear"), set("disp.laptop", "clear"), set("disp.drive", "destroy"), set("disp.record", "register")]))[7], false, "overwriting an SSD");
  assert.equal(done(run([...walk, set("disp.pc", "clear"), set("disp.laptop", "purge"), set("disp.drive", "clear"), set("disp.record", "register")]))[7], false, "a failed drive cannot be overwritten");
  assert.equal(done(run([...walk, ...disposalFix.slice(0, 3)]))[7], false, "no asset register record");
  assert.equal(done(run([...walk, ...disposalFix]))[7], true);
});

test("server room: leaving the key, the boxes or the rack open fails", () => {
  for (const missing of serverFix) {
    assert.equal(done(run([...walk, ...serverFix.filter((action) => action !== missing)]))[8], false, JSON.stringify(missing));
  }
  assert.equal(done(run([...walk, ...serverFix]))[8], true);
});

test("questions: a wrong or missing answer fails", () => {
  assert.equal(done(run(answers))[9], true);
  assert.equal(done(run(answers.slice(0, 2)))[9], false);
  assert.equal(done(run([...answers, { type: "answer.set", id: "kind", value: "preventive" }]))[9], false);
});

test("every task and setting is consistent with the scenario", () => {
  assert.equal(done(run(walk))[0], true);
  assert.equal(done(run(walk.slice(1)))[0], false);
  for (const setting of SETTINGS) {
    assert.ok(setting.options.some((option) => option.id === setting.initial), setting.id);
    assert.ok(SPOTS.some((spot) => spot.id === setting.spot), setting.id);
  }
  assert.deepEqual(done(run(everything.filter((action) => action.type !== "answer.set"))), only(...ids.filter((id) => id !== "questions")));
});

test("progress survives a reload", () => {
  const store = createMemoryStore();
  const state = run(everything);
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), ids.map(() => true));
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
});

test("saved state of another version, project or shape is rejected", () => {
  const good = JSON.parse(JSON.stringify(project.initial()));
  assert.ok(acceptSaved(good, project.slug));
  assert.equal(acceptSaved({ ...good, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...good, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...good, settings: "none" }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
});

test("reset returns the project to its start", () => {
  assert.deepEqual(run([...walk, ...doorFix, { type: "reset" }]), project.initial());
});

console.log(`cyber physical project: ${passed} tests passed`);
