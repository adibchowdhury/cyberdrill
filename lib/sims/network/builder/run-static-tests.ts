import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { connectASmallBranchWithStaticRoutes as project } from "./projects/connect-a-small-branch-with-static-routes";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL static routing project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(state, id, line).output;
const UP = (extra: string[]) => ["enable", "configure terminal", ...extra, "end"];
const ping = (state: BuilderState, id: string, target: string) => runCommand(state, id, `ping ${target}`).state;

const RETURN = UP(["ip route 10.30.5.0 255.255.255.0 10.255.0.2"]);
const SUMMARY = UP(["no ip route 10.1.0.0 255.255.255.0 10.255.0.1", "ip route 10.1.0.0 255.255.252.0 10.255.0.1"]);
const DEFAULTS = UP(["no ip route 0.0.0.0 0.0.0.0 198.51.100.1", "ip route 0.0.0.0 0.0.0.0 198.51.100.1 250"]);
const PINGS: [string, string][] = [
  ["pcbr", "10.1.0.30"],
  ["pcbr", "10.1.1.20"],
  ["pcbr", "192.0.2.10"],
];
const routed = () => type(type(type(fresh(), "hqrtr", RETURN), "br1", SUMMARY), "br1", DEFAULTS);
const solved = () => PINGS.reduce((state, [id, target]) => ping(state, id, target), routed());

test("the project is registered and its tasks use lessons 1 to 5", () => {
  assert.equal(findBuilderProject("network-engineering", "static-routing", "connect-a-small-branch-with-static-routes"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
});

test("as Tomas left it, nothing is done and headquarters cannot answer", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  assert.match(out(state, "pcbr", "ping 10.1.0.30"), /100% loss|Request timed out|unreachable/i);
  assert.match(out(state, "hqrtr", "enable") + out(type(state, "hqrtr", ["enable"]), "hqrtr", "show ip route 10.30.5.20"), /Network not in table/);
  // Both defaults sit at distance 1 and both are installed.
  const table = out(type(state, "br1", ["enable"]), "br1", "show ip route");
  assert.match(table, /S\*\s+0\.0\.0\.0\/0 \[1\/0\] via 203\.0\.113\.1/);
  assert.match(table, /S\*\s+0\.0\.0\.0\/0 \[1\/0\] via 198\.51\.100\.1/);
});

test("the return route lets headquarters answer, one task at a time", () => {
  const state = ping(type(fresh(), "hqrtr", RETURN), "pcbr", "10.1.0.30");
  assert.deepEqual(done(state), ["return", "hq"].filter((id) => id === "return"));
  assert.match(out(state, "pcbr", "ping 10.1.0.30"), /Reply from 10\.1\.0\.30/);
  // The app network is still not reachable: BR1 has a route only to 10.1.0.0/24.
  assert.match(out(state, "pcbr", "ping 10.1.1.20"), /100% loss|unreachable|timed out/i);
});

test("the summary route covers both headquarters networks and the lesson warns against leftovers", () => {
  const state = type(type(fresh(), "hqrtr", RETURN), "br1", SUMMARY);
  assert.ok(done(state).includes("summary"));
  assert.match(out(state, "pcbr", "ping 10.1.1.20"), /Reply from 10\.1\.1\.20/);
  // The wrong summary (/21 or /23) or an extra per-network route does not count.
  assert.ok(!done(type(fresh(), "br1", UP(["ip route 10.1.0.0 255.255.248.0 10.255.0.1"]))).includes("summary"));
  assert.ok(!done(type(fresh(), "br1", UP(["no ip route 10.1.0.0 255.255.255.0 10.255.0.1", "ip route 10.1.0.0 255.255.254.0 10.255.0.1"]))).includes("summary"));
  assert.ok(!done(type(fresh(), "br1", UP(["ip route 10.1.0.0 255.255.252.0 10.255.0.1"]))).includes("summary"));
});

test("a floating default route is installed only when the main route is gone", () => {
  const ready = type(routed(), "br1", ["enable"]);
  const table = out(ready, "br1", "show ip route");
  assert.match(table, /Gateway of last resort is 203\.0\.113\.1 to network 0\.0\.0\.0/);
  assert.match(table, /S\*\s+0\.0\.0\.0\/0 \[1\/0\] via 203\.0\.113\.1/);
  assert.doesNotMatch(table, /198\.51\.100\.1/);
  assert.match(out(ready, "br1", "show running-config"), /ip route 0\.0\.0\.0 0\.0\.0\.0 198\.51\.100\.1 250/);
  assert.match(out(ready, "br1", "show ip route static"), /\[1\/0\] via 10\.255\.0\.1|10\.1\.0\.0\/22 \[1\/0\] via 10\.255\.0\.1/);
  // Cut the main cable: the backup default takes over.
  const cut = { ...ready, cables: ready.cables.filter((cable) => !(cable.a.device === "br1" && cable.a.port === "GigabitEthernet0/1")) };
  const after = out(cut, "br1", "show ip route");
  assert.match(after, /S\*\s+0\.0\.0\.0\/0 \[250\/0\] via 198\.51\.100\.1/);
  assert.match(after, /Gateway of last resort is 198\.51\.100\.1/);
  assert.match(out(cut, "pcbr", "ping 192.0.2.10"), /Reply from 192\.0\.2\.10/);
});

test("show ip route <address> names the route a destination would use", () => {
  const ready = type(routed(), "br1", ["enable"]);
  assert.match(out(ready, "br1", "show ip route 10.1.1.20"), /Routing entry for 10\.1\.0\.0\/22/);
  assert.match(out(ready, "br1", "show ip route 192.0.2.10"), /Routing entry for 0\.0\.0\.0\/0/);
  assert.match(out(ready, "br1", "show ip route 10.99.0.1"), /Routing entry for 0\.0\.0\.0\/0/);
});

test("a learner who finishes everything completes every task", () => {
  assert.deepEqual(done(solved()), project.tasks.map((task) => task.id));
});

test("common mistakes do not pass: backup at distance 1, no floating route, removing both defaults", () => {
  // Leaving both defaults at distance 1 fails default and floating (the failover alone would pass).
  const both = PINGS.reduce((state, [id, target]) => ping(state, id, target), type(type(fresh(), "hqrtr", RETURN), "br1", SUMMARY));
  assert.ok(!done(both).includes("default"));
  assert.ok(!done(both).includes("floating"));
  assert.ok(!done(both).includes("internet"));
  assert.ok(!done(both).includes("failover"));
  // Deleting the backup default instead of floating it keeps the main route but gives no failover.
  const noBackup = PINGS.reduce((state, [id, target]) => ping(state, id, target), type(type(type(fresh(), "hqrtr", RETURN), "br1", SUMMARY), "br1", UP(["no ip route 0.0.0.0 0.0.0.0 198.51.100.1"])));
  assert.ok(done(noBackup).includes("default"));
  assert.ok(!done(noBackup).includes("floating"));
  assert.ok(!done(noBackup).includes("failover"));
  // Floating the MAIN route (the wrong one) fails: the main link must stay at distance 1.
  const wrong = type(routed(), "br1", UP(["no ip route 0.0.0.0 0.0.0.0 203.0.113.1", "ip route 0.0.0.0 0.0.0.0 203.0.113.1 250", "no ip route 0.0.0.0 0.0.0.0 198.51.100.1 250", "ip route 0.0.0.0 0.0.0.0 198.51.100.1"]));
  assert.ok(!done(wrong).includes("default"));
  // A distance of 255 means unusable and does not count.
  const unusable = type(routed(), "br1", UP(["ip route 0.0.0.0 0.0.0.0 198.51.100.1 255"]));
  assert.ok(!done(unusable).includes("floating"));
});

test("pings taken before a fix, or voided by a later change, do not count", () => {
  const early = PINGS.reduce((state, [id, target]) => ping(state, id, target), fresh());
  assert.ok(!done(early).includes("hq"));
  assert.ok(!done(early).includes("internet"));
  const voided = type(solved(), "hqrtr", UP(["no ip route 10.30.5.0 255.255.255.0 10.255.0.2"]));
  assert.ok(!done(voided).includes("return"));
  assert.ok(!done(voided).includes("hq"));
});

test("typing a route again changes its distance instead of adding a copy", () => {
  const state = type(fresh(), "br1", UP(["ip route 0.0.0.0 0.0.0.0 198.51.100.1 200", "ip route 0.0.0.0 0.0.0.0 198.51.100.1 250"]));
  const routes = state.devices.find((device) => device.id === "br1")!.routes.filter((route) => route.next === "198.51.100.1");
  assert.equal(routes.length, 1);
  assert.equal(routes[0].distance, 250);
  assert.match(out(type(state, "br1", ["enable"]), "br1", "show running-config"), /ip route 0\.0\.0\.0 0\.0\.0\.0 198\.51\.100\.1 250/);
  assert.match(runCommand(type(state, "br1", ["enable", "configure terminal"]), "br1", "ip route 0.0.0.0 0.0.0.0 198.51.100.1 300").output, /Invalid|%/);
});

test("the work survives a save and reload", () => {
  const state = solved();
  const loaded = parseBuilder(serializeBuilder(state));
  assert.ok(loaded);
  assert.deepEqual(done(loaded!), project.tasks.map((task) => task.id));
  const br = loaded!.devices.find((device) => device.id === "br1")!;
  assert.ok(br.routes.some((route) => route.next === "198.51.100.1" && route.distance === 250));
});
console.log("static routing project tests passed");
