import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { separateDepartmentsWithVlans as project } from "./projects/separate-departments-with-vlans";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL vlan project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(state, id, line).output;

const CONFIG = [
  "enable",
  "configure terminal",
  "vlan 10",
  "name FINANCE",
  "vlan 20",
  "name STAFF",
  "vlan 30",
  "name GUEST",
  "vlan 150",
  "name VOICE",
  "vlan 999",
  "name PARKING",
  "interface range fa0/1 - 2",
  "switchport mode access",
  "switchport access vlan 10",
  "interface range fa0/3 - 4",
  "switchport mode access",
  "switchport access vlan 20",
  "interface fa0/5",
  "switchport mode access",
  "switchport access vlan 20",
  "switchport voice vlan 150",
  "interface range fa0/6 - 7",
  "switchport mode access",
  "switchport access vlan 30",
  "interface fa0/8",
  "switchport mode access",
  "switchport access vlan 999",
  "shutdown",
  "interface range gi0/1 - 2",
  "switchport mode access",
  "switchport access vlan 999",
  "shutdown",
  "end",
];
const PINGS = [
  ["fin1", "ping 10.10.0.12"],
  ["stf1", "ping 10.10.0.22"],
  ["fin1", "ping 10.10.0.21"],
  ["fin1", "ping 10.10.0.31"],
  ["gst1", "ping 10.10.0.21"],
];
const configured = () => type(fresh(), "sw", CONFIG);
const solved = () => PINGS.reduce((state, [id, line]) => runCommand(state, id, line).state, configured());

test("the project is registered and its tasks use lessons 1 to 5", () => {
  assert.equal(findBuilderProject("network-engineering", "vlans", "separate-departments-with-vlans"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
});

test("a fresh network is flat: nothing is done and everyone reaches everyone", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  assert.match(out(state, "fin1", "ping 10.10.0.31"), /Reply from 10\.10\.0\.31/);
});

test("a learner completing the project", () => {
  assert.deepEqual(done(solved()), project.tasks.map((task) => task.id));
});

test("the VLAN commands behave like the real switch", () => {
  const state = configured();
  const brief = out(state, "sw", "show vlan brief");
  assert.match(brief, /10\s+FINANCE\s+active\s+Fa0\/1, Fa0\/2/);
  assert.match(brief, /30\s+GUEST\s+active\s+Fa0\/6, Fa0\/7/);
  assert.match(brief, /999\s+PARKING\s+active\s+Fa0\/8, Gi0\/1, Gi0\/2/);
  const sp = out(state, "sw", "show interfaces fa0/5 switchport");
  assert.match(sp, /Access Mode VLAN: 20 \(STAFF\)/);
  assert.match(sp, /Voice VLAN: 150 \(VOICE\)/);
  assert.match(out(state, "sw", "show running-config"), /switchport voice vlan 150/);
  const range = runCommand(type(fresh(), "sw", ["enable", "configure terminal"]), "sw", "interface range fa0/1 - 2");
  assert.equal(runCommand(range.state, "sw", "exit").state.devices[0].session.mode, "config");
  assert.match(out(range.state, "sw", "bogus"), /Invalid input/);
  assert.match(out(type(fresh(), "sw", ["enable", "configure terminal"]), "sw", "interface range fa0/9 - 2"), /Invalid input/);
});

test("the mistakes the lessons warn about are not accepted", () => {
  // Staff ports left in VLAN 1: finance is separated but staff still share the default VLAN with the guests' leftovers.
  const noStaff = type(fresh(), "sw", CONFIG.filter((line) => line !== "switchport access vlan 20"));
  assert.ok(!done(noStaff).includes("staff"));
  assert.ok(!done(noStaff).includes("voice"));
  // Wrong VLAN name.
  const misnamed = type(fresh(), "sw", ["enable", "configure terminal", "vlan 10", "name Finance", "end"]);
  assert.ok(!done(misnamed).includes("vlans"));
  // No voice VLAN on port 5.
  const noVoice = type(fresh(), "sw", CONFIG.filter((line) => line !== "switchport voice vlan 150"));
  assert.ok(!done(noVoice).includes("voice"));
  // Spare ports moved to VLAN 999 but left up.
  const upPorts = type(fresh(), "sw", CONFIG.filter((line) => line !== "shutdown"));
  assert.ok(!done(upPorts).includes("park"));
  // Ping proof before the configuration does not count, and changing the configuration afterwards voids it.
  let state = PINGS.reduce((current, [id, line]) => runCommand(current, id, line).state, fresh());
  assert.ok(!done(state).includes("apart"));
  state = type(state, "sw", CONFIG);
  assert.ok(!done(state).includes("apart"));
  const undone = type(solved(), "sw", ["enable", "configure terminal", "interface fa0/6", "switchport access vlan 10", "end"]);
  assert.ok(!done(undone).includes("apart"));
  assert.ok(!done(undone).includes("guest"));
});

test("departments are separated at layer 2 once configured", () => {
  const state = configured();
  assert.match(out(state, "fin1", "ping 10.10.0.12"), /Reply from 10\.10\.0\.12/);
  assert.match(out(state, "fin1", "ping 10.10.0.21"), /100% loss/);
  assert.match(out(state, "gst1", "ping 10.10.0.21"), /100% loss/);
});

test("the work survives a save and reload", () => {
  const state = solved();
  const loaded = parseBuilder(serializeBuilder(state));
  assert.ok(loaded);
  assert.deepEqual(done(loaded!), project.tasks.map((task) => task.id));
  assert.equal(loaded!.devices.find((device) => device.id === "sw")!.ifaces["FastEthernet0/5"].voiceVlan, 150);
});
