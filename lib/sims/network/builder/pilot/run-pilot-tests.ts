import assert from "node:assert/strict";
import { addDevice, connect, createBuilder, disconnect, parseBuilder, runCommand, serializeBuilder, setHostAddress } from "../engine";
import { mapHowDataMovesInAnOffice as project } from "../projects/map-how-data-moves-in-an-office";
import { allows, currentTask, hintFor, notesFor } from "./guidance";
import type { BuilderState, CableType } from "../types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL pilot N-P1: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const plug = (state: BuilderState, a: [string, string], b: [string, string], type: CableType) => {
  const result = connect(state, { device: a[0], port: a[1] }, { device: b[0], port: b[1] }, type);
  assert.equal(result.error, undefined);
  return result.state;
};
const last = (state: BuilderState) => state.devices[state.devices.length - 1].id;

function built() {
  let state = addDevice(fresh(), "pc");
  const pc = last(state);
  state = addDevice(state, "switch");
  const sw = last(state);
  state = plug(state, [sw, "FastEthernet0/1"], [pc, "Ethernet0"], "straight");
  state = plug(state, [sw, "GigabitEthernet0/1"], ["r1", "GigabitEthernet0/0"], "straight");
  return { state, pc, sw };
}

test("a learner completing the project ticks every task", () => {
  const { pc, ...rest } = built();
  let state = rest.state;
  assert.deepEqual(done(state), ["add", "cable"]);
  state = setHostAddress(state, pc, "10.1.1.50", "255.255.255.0", "10.1.1.1");
  state = runCommand(state, pc, "ping 10.1.1.1").state;
  state = runCommand(state, pc, "ping 198.51.100.25").state;
  assert.deepEqual(done(state), ["add", "cable", "address", "gateway", "mail"]);
  assert.equal(hintFor(project, state), null);
});

test("the wrong cable type does not bring the link up, and says why", () => {
  let state = addDevice(fresh(), "pc");
  const pc = last(state);
  state = addDevice(state, "switch");
  const sw = last(state);
  state = plug(state, [sw, "FastEthernet0/1"], [pc, "Ethernet0"], "crossover");
  assert.ok(!done(state).includes("cable"));
  assert.ok(notesFor(state).some((note) => /PC1|SW1/.test(note)));
});

test("a wrong gateway is gently corrected and the mail ping stays unticked", () => {
  const { pc, ...rest } = built();
  let state = rest.state;
  state = setHostAddress(state, pc, "10.1.1.50", "255.255.255.0", "10.1.1.254");
  state = runCommand(state, pc, "ping 10.1.1.1").state;
  state = runCommand(state, pc, "ping 198.51.100.25").state;
  assert.ok(!done(state).includes("address"));
  assert.ok(!done(state).includes("mail"));
  assert.ok(notesFor(state).some((note) => note.includes("10.1.1.254")));
});

test("a missing gateway lets the LAN ping work but not the WAN ping", () => {
  const { pc, ...rest } = built();
  let state = rest.state;
  state = setHostAddress(state, pc, "10.1.1.50", "255.255.255.0", "");
  state = runCommand(state, pc, "ping 10.1.1.1").state;
  state = runCommand(state, pc, "ping 198.51.100.25").state;
  assert.ok(done(state).includes("gateway"));
  assert.ok(!done(state).includes("mail"));
});

test("unplugging a cable after proving the path un-ticks the ping tasks", () => {
  const { pc, ...rest } = built();
  let state = rest.state;
  state = setHostAddress(state, pc, "10.1.1.50", "255.255.255.0", "10.1.1.1");
  state = runCommand(state, pc, "ping 198.51.100.25").state;
  assert.ok(done(state).includes("mail"));
  state = disconnect(state, state.cables[state.cables.length - 1].id);
  assert.ok(!done(state).includes("mail"));
});

test("hints point at the first open task without giving the answer away", () => {
  assert.match(hintFor(project, fresh())!, /device buttons/);
  const { state } = built();
  assert.match(hintFor(project, state)!, /IP settings/);
  assert.ok(!hintFor(project, state)!.includes("10.1.1.50"));
});

test("state survives a reload", () => {
  const { pc, ...rest } = built();
  let state = rest.state;
  state = setHostAddress(state, pc, "10.1.1.50", "255.255.255.0", "10.1.1.1");
  state = runCommand(state, pc, "ping 198.51.100.25").state;
  const back = parseBuilder(serializeBuilder(state))!;
  assert.deepEqual(done(back), done(state));
});

test("tasks unlock one at a time and the scene only answers the current task", () => {
  let state = fresh();
  assert.equal(currentTask(project, state)!.id, "add");
  assert.ok(allows(project, state, "device"));
  assert.ok(!allows(project, state, "cable"));
  assert.ok(!allows(project, state, "address"));
  assert.ok(!allows(project, state, "console"));
  const { pc, ...rest } = built();
  state = rest.state;
  assert.equal(currentTask(project, state)!.id, "address");
  assert.ok(allows(project, state, "address"));
  assert.ok(!allows(project, state, "device"));
  state = setHostAddress(state, pc, "10.1.1.50", "255.255.255.0", "10.1.1.1");
  assert.equal(currentTask(project, state)!.id, "gateway");
  assert.ok(allows(project, state, "console"));
  assert.ok(!allows(project, state, "address"));
  state = runCommand(state, pc, "ping 10.1.1.1").state;
  state = runCommand(state, pc, "ping 198.51.100.25").state;
  assert.equal(currentTask(project, state), null);
  assert.ok(allows(project, state, "device"));
});

test("a mistake takes the learner back to the task it breaks", () => {
  const { pc, ...rest } = built();
  const state = setHostAddress(rest.state, pc, "10.1.1.50", "255.255.255.0", "10.1.1.254");
  assert.equal(currentTask(project, state)!.id, "address");
});

console.log(`pilot N-P1 tests passed: ${passed}`);
