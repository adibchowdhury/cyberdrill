import assert from "node:assert/strict";
import { applyAction, controlsCorrect } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findAttackMapProject, hasCyberProject } from "../projects";
import { storageKey } from "../persistence";
import { CONTROLS, EVENTS, GAP_ID, SHUFFLED, STAGES, TACTICS } from "./scenario";
import type { AttackMapAction, AttackMapState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL attack map project: ${name}`);
    throw error;
  }
}

const project = findAttackMapProject("cybersecurity", "security-foundations", "threats-actors-and-the-attack-lifecycle", "map-an-attack-for-the-board");
assert.ok(project, "module 2 project is registered");
assert.ok(hasCyberProject("cybersecurity", "security-foundations", "threats-actors-and-the-attack-lifecycle", "map-an-attack-for-the-board"));

function run(actions: AttackMapAction[], from: AttackMapState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: AttackMapState) => project!.tasks.map((task) => task.check(state));

/** Move events with the arrow actions until the order is the real order. */
function sortActions(): AttackMapAction[] {
  const order = [...SHUFFLED] as string[];
  const actions: AttackMapAction[] = [];
  EVENTS.forEach((event, target) => {
    let at = order.indexOf(event.id);
    while (at > target) {
      actions.push({ type: "order.move", id: event.id, direction: "up" });
      [order[at - 1], order[at]] = [order[at], order[at - 1]];
      at -= 1;
    }
  });
  return actions;
}
const stageTask: AttackMapAction[] = [...sortActions(), ...EVENTS.map((event): AttackMapAction => ({ type: "stage.set", id: event.id, value: event.id }))];
const tacticTask: AttackMapAction[] = EVENTS.map((event) => ({ type: "tactic.set", id: event.id, value: event.tactic }));
const GOOD_CONTROLS: Record<string, string> = {
  recon: GAP_ID,
  weaponization: GAP_ID,
  delivery: "mail-filter",
  exploitation: "patching",
  installation: "edr",
  c2: "dns-monitoring",
  actions: "backups",
};
const controlTask: AttackMapAction[] = Object.entries(GOOD_CONTROLS).map(([id, value]) => ({ type: "control.set", id, value }));
const withControls = (changes: Record<string, string>) => run(Object.entries({ ...GOOD_CONTROLS, ...changes }).map(([id, value]) => ({ type: "control.set" as const, id, value })));

test("scenario: seven Kill Chain stages, 14 ATT&CK tactics, every event has a valid tactic", () => {
  assert.equal(STAGES.length, 7);
  assert.equal(TACTICS.length, 14);
  assert.deepEqual(EVENTS.map((event) => event.id), STAGES.map((stage) => stage.id));
  assert.ok(EVENTS.every((event) => TACTICS.some((tactic) => tactic.id === event.tactic)));
  assert.deepEqual([...SHUFFLED].sort(), EVENTS.map((event) => event.id).sort());
  assert.notDeepEqual(SHUFFLED, EVENTS.map((event) => event.id));
  assert.ok(CONTROLS.every((control) => control.stages.every((stage) => STAGES.some((item) => item.id === stage))));
});

test("a fresh project has no completed task and the findings start mixed up", () => {
  assert.deepEqual(done(project.initial()), [false, false, false]);
  assert.deepEqual(project.initial().order, SHUFFLED);
});

test("each task completes only with the learner's own work", () => {
  assert.deepEqual(done(run(stageTask)), [true, false, false]);
  assert.deepEqual(done(run(tacticTask)), [false, true, false]);
  assert.deepEqual(done(run(controlTask)), [false, false, true]);
  assert.deepEqual(done(run([...stageTask, ...tacticTask, ...controlTask])), [true, true, true]);
});

test("stage task: right order with wrong or missing stage names does not pass", () => {
  const ordered = run(sortActions());
  assert.equal(done(ordered)[0], false, "ordering alone is not enough");
  const swapped = run([...stageTask, { type: "stage.set", id: "delivery", value: "exploitation" }]);
  assert.equal(done(swapped)[0], false);
  const namedButUnordered = run(EVENTS.map((event): AttackMapAction => ({ type: "stage.set", id: event.id, value: event.id })));
  assert.equal(done(namedButUnordered)[0], false);
});

test("moving a finding up or down swaps neighbours and stops at the ends", () => {
  const start = project.initial();
  const first = start.order[0];
  assert.deepEqual(run([{ type: "order.move", id: first, direction: "up" }]).order, start.order);
  const moved = run([{ type: "order.move", id: first, direction: "down" }]);
  assert.equal(moved.order[1], first);
  assert.equal(moved.order[0], start.order[1]);
  const last = start.order[6];
  assert.deepEqual(run([{ type: "order.move", id: last, direction: "down" }]).order, start.order);
  assert.deepEqual(run([{ type: "order.move", id: "nope", direction: "down" }]).order, start.order);
  assert.equal(new Set(run([...stageTask]).order).size, 7);
});

test("tactic task: the common confusions fail", () => {
  assert.equal(done(run([...tacticTask, { type: "tactic.set", id: "weaponization", value: "execution" }]))[1], false);
  assert.equal(done(run([...tacticTask, { type: "tactic.set", id: "delivery", value: "execution" }]))[1], false, "delivery is Initial Access, not Execution");
  assert.equal(done(run([...tacticTask, { type: "tactic.set", id: "actions", value: "exfiltration" }]))[1], false, "ransomware is Impact");
  assert.equal(done(run(tacticTask.slice(0, 6)))[1], false, "one stage left blank");
});

test("controls task: a control at the wrong stage fails", () => {
  assert.equal(controlsCorrect(withControls({})), true);
  assert.equal(done(withControls({ delivery: "backups", actions: "mail-filter" }))[2], false);
  assert.equal(done(withControls({ c2: "patching" }))[2], false);
  assert.equal(done(withControls({ delivery: "bigger-firewall" }))[2], false, "a decoy control belongs to no stage");
});

test("controls task: alternatives from the lessons pass, one control cannot be reused", () => {
  assert.equal(done(withControls({ delivery: "awareness", exploitation: "allowlisting", installation: "least-privilege", c2: "network-monitoring", actions: "backups" }))[2], true);
  assert.equal(done(withControls({ installation: "least-privilege", actions: "least-privilege" }))[2], false, "the same control twice");
  assert.equal(done(withControls({ exploitation: "allowlisting", installation: "allowlisting" }))[2], false);
});

test("controls task: needs preventive, detective and response controls", () => {
  // preventive only
  assert.equal(done(withControls({ installation: "least-privilege", c2: "egress", actions: "least-privilege" }))[2], false);
  // no response control
  assert.equal(done(withControls({ actions: "edr", installation: "least-privilege" }))[2], false);
});

test("controls task: the attacker-side stages are reported as gaps, and every other stage needs a control", () => {
  assert.equal(done(withControls({ recon: "awareness", delivery: "mail-filter" }))[2], false, "awareness training does not work at reconnaissance");
  assert.equal(done(withControls({ delivery: GAP_ID }))[2], false, "a stage we can defend cannot be left as a gap");
  assert.equal(done(run(controlTask.slice(0, 5)))[2], false, "a blank stage");
  assert.equal(done(withControls({ weaponization: "" }))[2], false);
});

test("invalid values are ignored by the engine", () => {
  const start = project.initial();
  assert.deepEqual(run([{ type: "stage.set", id: "recon", value: "bogus" }]), start);
  assert.deepEqual(run([{ type: "tactic.set", id: "bogus", value: "impact" }]), start);
  assert.deepEqual(run([{ type: "control.set", id: "recon", value: "bogus" }]), start);
  assert.deepEqual(run([{ type: "tool.open", tool: "bogus" as never }]), start);
});

test("the ticket submits only when every task passes", () => {
  const partial = run([...stageTask, ...tacticTask, { type: "ticket.submit", at: "2026-12-17T04:00:00Z" }]);
  assert.equal(partial.completedAt, null);
  const full = run([...stageTask, ...tacticTask, ...controlTask, { type: "ticket.submit", at: "2026-12-17T04:00:00Z" }]);
  assert.equal(full.completedAt, "2026-12-17T04:00:00Z");
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-18T00:00:00Z" }], full).completedAt, "2026-12-17T04:00:00Z");
});

test("state survives a reload and stays serializable", () => {
  const state = run([...stageTask, ...tacticTask, ...controlTask, { type: "tool.open", tool: "map" }]);
  const store = createMemoryStore();
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), [true, true, true]);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
});

test("saved state of another version, project or shape is rejected", () => {
  const good = JSON.parse(JSON.stringify(project.initial()));
  assert.ok(acceptSaved(good, project.slug));
  assert.equal(acceptSaved({ ...good, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...good, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...good, order: ["recon"] }, project.slug), null);
  assert.equal(acceptSaved({ ...good, order: ["recon", "recon", "c2", "delivery", "actions", "installation", "exploitation"] }, project.slug), null);
  assert.equal(acceptSaved({ ...good, tacticOf: null }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.ok(storageKey("user-1", project.slug).includes("cybersecurity"));
  assert.notEqual(storageKey("user-1", project.slug), storageKey("user-2", project.slug));
});

test("reset returns the project to its start", () => {
  assert.deepEqual(run([...stageTask, ...controlTask, { type: "reset" }]), project.initial());
});

console.log(`attack map project: ${passed} tests passed`);
