import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { explainWhyTrafficTakesTheWrongPath as project } from "./projects/explain-why-traffic-takes-the-wrong-path";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL routing project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(state, id, line).output;
const conf = (lines: string[]) => ["enable", "configure terminal", ...lines, "end"];

const READ = ["enable", "show ip route 10.20.5.9", "show ip route 10.20.9.9"];
const REMOVE_STALE = conf(["no ip route 10.20.5.0 255.255.255.0 10.1.1.9"]);
const MAKE_FLOATING = conf(["no ip route 10.20.0.0 255.255.0.0 10.1.1.4", "ip route 10.20.0.0 255.255.0.0 10.1.1.4 130"]);
const PROOF = ["ping 10.20.5.9", "ping 10.20.9.9", "ping 198.51.100.53"];

const solved = () => {
  let state = type(fresh(), "rhq", [...READ, ...REMOVE_STALE, ...MAKE_FLOATING]);
  state = type(state, "hqpc", PROOF);
  return state;
};

test("the project is registered and its tasks use lessons 2 to 4", () => {
  assert.equal(findBuilderProject("network-engineering", "routing-fundamentals", "explain-why-traffic-takes-the-wrong-path"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 6, task.id);
});

test("it starts with nothing done, and the workstation's traffic goes to the test router", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  const trace = out(state, "hqpc", "tracert 10.20.5.9");
  assert.match(trace, /10\.1\.1\.1/);
  assert.match(trace, /10\.1\.1\.9/);
  assert.doesNotMatch(out(state, "hqpc", "ping 10.20.5.9"), /Reply from 10\.20\.5\.9/);
});

test("show ip route <address> names the winning route and why", () => {
  const state = type(fresh(), "rhq", ["enable"]);
  const first = out(state, "rhq", "show ip route 10.20.5.9");
  assert.match(first, /Routing entry for 10\.20\.5\.0\/24/);
  assert.match(first, /Known via "static", distance 1, metric 0/);
  assert.match(first, /\* 10\.1\.1\.9/);
  const second = out(state, "rhq", "show ip route 10.20.9.9");
  assert.match(second, /Routing entry for 10\.20\.0\.0\/16/);
  assert.match(second, /distance 1/);
  assert.match(second, /\* 10\.1\.1\.4/);
  assert.match(out(state, "rhq", "show ip route 192.0.2.7"), /Routing entry for 0\.0\.0\.0\/0, supernet/);
  assert.match(out(state, "rhq", "show ip route 10.1.1.1"), /local/);
  assert.match(out(state, "rhq", "show ip route 10.1.1.77"), /Known via "connected"/);
});

test("show ip route lists every winning route with distance and metric", () => {
  const table = out(type(fresh(), "rhq", ["enable"]), "rhq", "show ip route");
  assert.match(table, /Gateway of last resort is 203\.0\.113\.1 to network 0\.0\.0\.0/);
  assert.match(table, /S\*\s+0\.0\.0\.0\/0 \[1\/0\] via 203\.0\.113\.1/);
  assert.match(table, /S\s+10\.20\.5\.0\/24 \[1\/0\] via 10\.1\.1\.9/);
  // The static /16 (distance 1) beats the OSPF /16 (distance 110) for the same prefix.
  assert.match(table, /S\s+10\.20\.0\.0\/16 \[1\/0\] via 10\.1\.1\.4/);
  assert.doesNotMatch(table, /\[110\/30\]/);
  assert.match(table, /C\s+10\.1\.1\.0\/24 is directly connected, GigabitEthernet0\/0/);
  assert.match(table, /L\s+10\.1\.1\.1\/32/);
});

test("removing only the /24 is not enough: the backup static still beats OSPF", () => {
  const state = type(type(fresh(), "rhq", [...READ, ...REMOVE_STALE]), "hqpc", PROOF);
  assert.ok(done(state).includes("stale"));
  assert.ok(!done(state).includes("backup"));
  assert.ok(!done(state).includes("proof"));
  assert.match(out(state, "rhq", "show ip route 10.20.9.9"), /\* 10\.1\.1\.4/);
});

test("a floating static with a distance below OSPF's 110 still wins; the learner must go above it", () => {
  const low = type(fresh(), "rhq", [...REMOVE_STALE, ...conf(["no ip route 10.20.0.0 255.255.0.0 10.1.1.4", "ip route 10.20.0.0 255.255.0.0 10.1.1.4 90"])]);
  assert.ok(!done(low).includes("backup"));
  const equal = type(fresh(), "rhq", [...REMOVE_STALE, ...conf(["no ip route 10.20.0.0 255.255.0.0 10.1.1.4", "ip route 10.20.0.0 255.255.0.0 10.1.1.4 110"])]);
  assert.ok(!done(equal).includes("backup"));
  // Adding a second route with a distance without removing the first leaves two backups, the first still at distance 1.
  const both = type(fresh(), "rhq", [...REMOVE_STALE, ...conf(["ip route 10.20.0.0 255.255.0.0 10.1.1.4 130"])]);
  assert.ok(!done(both).includes("backup"));
});

test("deleting the backup altogether is not the fix either", () => {
  const state = type(fresh(), "rhq", [...REMOVE_STALE, ...conf(["no ip route 10.20.0.0 255.255.0.0 10.1.1.4"])]);
  assert.ok(!done(state).includes("backup"));
});

test("a learner who solves it completes every task and the traffic goes through R-WAN", () => {
  const state = solved();
  assert.deepEqual(done(state), project.tasks.map((task) => task.id));
  const trace = out(state, "hqpc", "tracert 10.20.5.9");
  assert.match(trace, /10\.1\.1\.2/);
  assert.doesNotMatch(trace, /10\.1\.1\.9|10\.1\.1\.4/);
  const table = out(type(state, "rhq", ["enable"]), "rhq", "show ip route");
  assert.match(table, /O\s+10\.20\.0\.0\/16 \[110\/30\] via 10\.1\.1\.2/);
  assert.doesNotMatch(table, /\[130\/0\]/);
  assert.match(out(type(state, "rhq", ["enable"]), "rhq", "show running-config"), /ip route 10\.20\.0\.0 255\.255\.0\.0 10\.1\.1\.4 130/);
  assert.doesNotMatch(out(type(state, "rhq", ["enable"]), "rhq", "show running-config"), /ip route 10\.20\.5\.0/);
});

test("the floating static takes over when the WAN route is withdrawn, and gives way when it returns", () => {
  const state = type(solved(), "rwan", conf(["interface gi0/0", "shutdown"]));
  const table = out(type(state, "rhq", ["enable"]), "rhq", "show ip route");
  assert.match(table, /S\s+10\.20\.0\.0\/16 \[130\/0\] via 10\.1\.1\.4/);
  assert.doesNotMatch(table, /\[110\/30\]/);
  assert.match(out(state, "rhq", "show ip route 10.20.9.9"), /\* 10\.1\.1\.4/);
  // The Northgate hosts use R-WAN as their gateway, so with R-WAN dead the replies have no way home: the forward path is what changed.
  assert.match(out(state, "hqpc", "tracert 10.20.9.9"), /10\.1\.1\.4/);
  const back = type(state, "rwan", conf(["interface gi0/0", "no shutdown"]));
  assert.match(out(back, "rhq", "show ip route 10.20.9.9"), /\* 10\.1\.1\.2/);
});

test("breaking the default route breaks the proof and the task", () => {
  const state = type(solved(), "rhq", conf(["no ip route 0.0.0.0 0.0.0.0 203.0.113.1"]));
  assert.ok(!done(state).includes("proof"));
});

test("distance must be 1 to 255 and OSPF routes cannot be typed away", () => {
  const state = type(fresh(), "rhq", ["enable", "configure terminal"]);
  assert.match(out(state, "rhq", "ip route 10.9.0.0 255.255.0.0 10.1.1.2 0"), /Invalid input/);
  assert.match(out(state, "rhq", "ip route 10.9.0.0 255.255.0.0 10.1.1.2 300"), /Invalid input/);
  const gone = type(state, "rhq", ["no ip route 10.20.0.0 255.255.0.0 10.1.1.2"]);
  assert.match(out(type(gone, "rhq", ["end"]), "rhq", "show ip route 10.20.9.9"), /\* 10\.1\.1\.4/);
  assert.ok(gone.devices.find((device) => device.id === "rhq")!.routes.some((route) => route.source === "ospf"));
});

test("progress survives a reload", () => {
  const state = solved();
  const loaded = parseBuilder(serializeBuilder(state))!;
  assert.deepEqual(done(loaded), project.tasks.map((task) => task.id));
});
console.log("routing project tests passed");
