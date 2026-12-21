import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder, setHostAddress } from "./engine";
import { findBuilderProject } from "./projects";
import { letDepartmentsReachSharedServers as project } from "./projects/let-departments-reach-shared-servers";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL inter-vlan project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(state, id, line).output;
const host = (state: BuilderState, id: string) => state.devices.find((device) => device.id === id)!;

const SVIS = [
  "enable",
  "configure terminal",
  "ip routing",
  "interface vlan 10",
  "ip address 10.10.10.1 255.255.255.0",
  "no shutdown",
  "interface vlan 20",
  "ip address 10.10.20.1 255.255.255.0",
  "no shutdown",
  "interface vlan 30",
  "ip address 10.10.30.1 255.255.255.0",
  "no shutdown",
  "end",
];
const FIX_PORT = ["configure terminal", "interface fa0/3", "switchport access vlan 30", "end"];
const fixGateway = (state: BuilderState) => {
  const stf = host(state, "stf1");
  return setHostAddress(state, "stf1", stf.ifaces.Ethernet0.ip, stf.ifaces.Ethernet0.mask, "10.10.20.1");
};
const PINGS: [string, string][] = [
  ["fin1", "ping 10.10.30.5"],
  ["stf1", "ping 10.10.30.5"],
  ["gst1", "ping 10.10.30.5"],
];
const routed = () => fixGateway(type(type(fresh(), "sw", SVIS), "sw", FIX_PORT));
const solved = () => PINGS.reduce((state, [id, line]) => runCommand(state, id, line).state, routed());

test("the project is registered and its tasks use lessons 1 to 5", () => {
  assert.equal(findBuilderProject("network-engineering", "inter-vlan-routing", "let-departments-reach-shared-servers"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
});

test("a fresh network is isolated by VLAN and nothing is done", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  assert.match(out(state, "fin1", "ping 10.10.30.5"), /100% loss/);
  assert.match(out(state, "sw", "show vlan brief") || out(type(state, "sw", ["enable"]), "sw", "show vlan brief"), /FINANCE|VLAN/);
});

test("a learner completing the project", () => {
  assert.deepEqual(done(solved()), project.tasks.map((task) => task.id));
});

test("an SVI stays down without routing ports, and the file server's port is the fault", () => {
  const state = type(fresh(), "sw", SVIS);
  const brief = out(state, "sw", "show ip interface brief");
  assert.match(brief, /Vlan10\s+10\.10\.10\.1\s+YES manual up\s+up/);
  assert.match(brief, /Vlan30\s+10\.10\.30\.1\s+YES manual down\s+down/);
  assert.ok(!done(state).includes("svi30"));
  assert.match(out(state, "fin1", "ping 10.10.30.5"), /100% loss/);
  const fixed = type(state, "sw", FIX_PORT);
  assert.match(out(fixed, "sw", "show ip interface brief"), /Vlan30\s+10\.10\.30\.1\s+YES manual up\s+up/);
});

test("without ip routing the SVIs have addresses but nothing is routed", () => {
  const state = type(routed(), "sw", ["configure terminal", "no ip routing", "end"]);
  assert.match(out(state, "fin1", "ping 10.10.30.5"), /100% loss/);
  assert.match(out(state, "fin1", "ping 10.10.10.1"), /Reply from 10\.10\.10\.1/);
  assert.match(out(state, "sw", "show ip route"), /Default gateway is not set/);
  assert.ok(!done(state).includes("routing"));
});

test("a forgotten no shutdown leaves the VLAN without a gateway", () => {
  const state = type(routed(), "sw", ["configure terminal", "interface vlan 20", "shutdown", "end"]);
  assert.match(out(state, "sw", "show ip interface brief"), /Vlan20\s+10\.10\.20\.1\s+YES manual administratively down\s+down/);
  assert.ok(!done(state).includes("svi20"));
  assert.match(out(state, "stf1", "ping 10.10.30.5"), /100% loss/);
});

test("a staff PC with the old gateway cannot leave its VLAN until it is fixed", () => {
  const state = type(type(fresh(), "sw", SVIS), "sw", FIX_PORT);
  assert.match(out(state, "stf1", "ping 10.10.30.5"), /100% loss/);
  assert.match(out(state, "fin1", "ping 10.10.30.5"), /Reply from 10\.10\.30\.5/);
  assert.ok(!done(state).includes("gateway"));
  assert.match(out(fixGateway(state), "stf1", "ping 10.10.30.5"), /Reply from 10\.10\.30\.5/);
});

test("routing shows in the traceroute, the routing table and the configuration", () => {
  const state = routed();
  assert.match(out(state, "fin1", "tracert 10.10.30.5"), /10\.10\.10\.1[\s\S]*Trace complete/);
  const route = out(state, "sw", "show ip route");
  assert.match(route, /C\s+10\.10\.10\.0\/24 is directly connected, Vlan10/);
  assert.match(route, /C\s+10\.10\.30\.0\/24 is directly connected, Vlan30/);
  const config = out(state, "sw", "show running-config");
  assert.match(config, /ip routing/);
  assert.match(config, /interface Vlan20\n ip address 10\.10\.20\.1 255\.255\.255\.0/);
});

test("the switch rejects an IP address on an ordinary access port", () => {
  const state = type(fresh(), "sw", ["enable", "configure terminal", "interface fa0/1"]);
  assert.match(out(state, "sw", "ip address 10.1.1.1 255.255.255.0"), /Invalid input/);
});

test("the guests stay out, and giving them a gateway is not accepted", () => {
  const solvedState = solved();
  assert.match(out(solvedState, "gst1", "ping 10.10.30.5"), /100% loss/);
  const opened = type(solvedState, "sw", ["configure terminal", "interface vlan 40", "ip address 10.10.40.1 255.255.255.0", "no shutdown", "end"]);
  const again = runCommand(opened, "gst1", "ping 10.10.30.5").state;
  assert.match(out(again, "gst1", "ping 10.10.30.5"), /Reply from/);
  assert.ok(!done(again).includes("guests"));
});

test("a ping run before the work, or voided by a change, does not count", () => {
  let state = PINGS.reduce((current, [id, line]) => runCommand(current, id, line).state, fresh());
  assert.ok(!done(state).includes("reach"));
  state = type(state, "sw", SVIS);
  state = type(state, "sw", FIX_PORT);
  state = fixGateway(state);
  assert.ok(!done(state).includes("reach"));
  const voided = type(solved(), "sw", ["configure terminal", "no ip routing", "end"]);
  assert.ok(!done(voided).includes("reach"));
});

test("the work survives a save and reload", () => {
  const loaded = parseBuilder(serializeBuilder(solved()));
  assert.ok(loaded);
  assert.deepEqual(done(loaded!), project.tasks.map((task) => task.id));
  assert.equal(loaded!.devices.find((device) => device.id === "sw")!.ipRouting, true);
  assert.equal(loaded!.devices.find((device) => device.id === "sw")!.ifaces.Vlan30.ip, "10.10.30.1");
});
console.log("intervlan project tests passed");
