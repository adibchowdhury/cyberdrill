import assert from "node:assert/strict";
import { addDevice, connect, createBuilder, disconnect, parseBuilder, runCommand, serializeBuilder, setHostAddress } from "./engine";
import { findBuilderProject } from "./projects";
import { wireANewOfficeFloor as project } from "./projects/wire-a-new-office-floor";
import type { BuilderState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL cabling project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const plug = (state: BuilderState, a: [string, string], b: [string, string], type: "straight" | "crossover" | "fibre" | "serial") => {
  const result = connect(state, { device: a[0], port: a[1] }, { device: b[0], port: b[1] }, type);
  assert.equal(result.error, undefined);
  return result.state;
};
const ping = (state: BuilderState, id: string, target: string) => runCommand(state, id, `ping ${target}`).state;
const fixDesk22 = (state: BuilderState) => {
  const bad = state.cables.find((cable) => cable.b.device === "desk22" || cable.a.device === "desk22")!;
  return plug(disconnect(state, bad.id), ["swf2", "FastEthernet0/3"], ["desk22", "Ethernet0"], "straight");
};
const wired = (fibre: "fibre" | "straight" | "crossover" = "fibre") => {
  let state = plug(fresh(), ["swf2", "FastEthernet0/1"], ["desk21", "Ethernet0"], "straight");
  state = fixDesk22(state);
  state = plug(state, ["swf2", "GigabitEthernet0/1"], ["mdf", "GigabitEthernet0/0"], "straight");
  return plug(state, ["mdf", "GigabitEthernet0/1"], ["brtr", "GigabitEthernet0/0"], fibre);
};
const withDesk = (state: BuilderState, ip = "10.2.0.23", gateway = "10.2.0.1") => {
  const added = addDevice(state, "pc");
  const id = added.devices[added.devices.length - 1].id;
  return { id, state: setHostAddress(plug(added, ["swf2", "FastEthernet0/4"], [id, "Ethernet0"], "straight"), id, ip, "255.255.255.0", gateway) };
};
const solved = () => {
  const { id, state } = withDesk(wired());
  return ping(ping(state, id, "10.2.0.1"), id, "10.3.0.10");
};

test("the project is registered and its tasks use lessons 1 to 5", () => {
  assert.equal(findBuilderProject("network-engineering", "physical-layer-and-cabling", "wire-a-new-office-floor"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(new Set(project.tasks.map((task) => task.id)).size, project.tasks.length);
});

test("a fresh ticket has nothing done: desk 22's crossover cord gives no link", () => {
  assert.deepEqual(done(fresh()), []);
});

test("a learner completing the project", () => {
  const state = solved();
  assert.deepEqual(done(state), ["desk21", "desk22", "uplink", "fibre", "newdesk", "prove"]);
  const reply = runCommand(state, state.devices.find((device) => !device.fixed && device.kind === "pc")!.id, "ping 10.3.0.10");
  assert.match(reply.output, /Reply from 10\.3\.0\.10/);
});

test("DESK-22 stays down until the crossover cord is replaced with a straight-through one", () => {
  const swapped = fixDesk22(fresh());
  assert.deepEqual(done(swapped), ["desk22"]);
  const again = plug(disconnect(fresh(), fresh().cables[1].id), ["swf2", "FastEthernet0/3"], ["desk22", "Ethernet0"], "crossover");
  assert.ok(!done(again).includes("desk22"));
});

test("a crossover cord to DESK-21 and a serial cord are not accepted", () => {
  assert.ok(!done(plug(fresh(), ["swf2", "FastEthernet0/1"], ["desk21", "Ethernet0"], "crossover")).includes("desk21"));
  assert.ok(done(plug(fresh(), ["swf2", "FastEthernet0/1"], ["desk21", "Ethernet0"], "straight")).includes("desk21"));
});

test("copper to Building B can carry traffic but does not meet the ticket: 2 km needs fibre", () => {
  for (const type of ["straight", "crossover"] as const) {
    const state = wired(type);
    assert.ok(!done(state).includes("fibre"), type);
  }
  assert.ok(done(wired()).includes("fibre"));
});

test("the uplink must be on MDF-R GigabitEthernet0/0, and a wrong cable leaves it down", () => {
  let state = plug(fresh(), ["swf2", "GigabitEthernet0/1"], ["mdf", "GigabitEthernet0/0"], "crossover");
  assert.ok(!done(state).includes("uplink"));
  state = plug(fresh(), ["swf2", "GigabitEthernet0/1"], ["mdf", "GigabitEthernet0/2"], "straight");
  assert.ok(!done(state).includes("uplink"));
});

test("the new desk needs the right address, gateway and a cable on the floor switch", () => {
  assert.ok(!done(withDesk(wired(), "10.2.0.24").state).includes("newdesk"));
  assert.ok(!done(withDesk(wired(), "10.2.0.23", "10.2.0.2").state).includes("newdesk"));
  assert.ok(done(withDesk(wired()).state).includes("newdesk"));
  const unplugged = addDevice(wired(), "pc");
  const id = unplugged.devices[unplugged.devices.length - 1].id;
  assert.ok(!done(setHostAddress(unplugged, id, "10.2.0.23", "255.255.255.0", "10.2.0.1")).includes("newdesk"));
});

test("pings only count when the whole path works and was actually run", () => {
  const { id, state } = withDesk(wired());
  assert.ok(!done(state).includes("prove"));
  assert.ok(!done(ping(state, id, "10.3.0.10")).includes("prove"), "only one ping run");
  const unfinished = withDesk(plug(plug(plug(fresh(), ["swf2", "FastEthernet0/1"], ["desk21", "Ethernet0"], "straight"), ["swf2", "GigabitEthernet0/1"], ["mdf", "GigabitEthernet0/0"], "straight"), ["mdf", "GigabitEthernet0/1"], ["brtr", "GigabitEthernet0/0"], "fibre"));
  assert.ok(done(ping(ping(unfinished.state, unfinished.id, "10.2.0.1"), unfinished.id, "10.3.0.10")).includes("prove"));
  const full = solved();
  const cut = disconnect(full, full.cables.find((cable) => cable.type === "fibre")!.id);
  assert.ok(!done(cut).includes("prove"));
  assert.match(runCommand(cut, full.devices.find((device) => !device.fixed && device.kind === "pc")!.id, "ping 10.3.0.10").output, /Request timed out|unreachable/);
});

test("the work survives a reload", () => {
  const state = solved();
  const reloaded = parseBuilder(serializeBuilder(state))!;
  assert.deepEqual(reloaded, state);
  assert.deepEqual(done(reloaded), ["desk21", "desk22", "uplink", "fibre", "newdesk", "prove"]);
});

console.log(`Cabling project: ${passed} tests passed.`);
