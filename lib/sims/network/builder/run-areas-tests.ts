import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { scaleOspfForALargerCompany as project } from "./projects/scale-ospf-for-a-larger-company";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL ospf areas project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(type(state, id, ["enable"]), id, line).output;
const cfg = (lines: string[]) => ["enable", "configure terminal", ...lines, "end"];
const ping = (state: BuilderState, id: string, target: string) => runCommand(state, id, `ping ${target}`).state;

const AREAS = (s: BuilderState) => {
  s = type(s, "abrw", cfg(["router ospf 1", "no network 10.1.0.0 0.0.0.3 area 0", "network 10.1.0.0 0.0.0.3 area 1"]));
  s = type(s, "wh1", cfg(["router ospf 1", "no network 10.1.0.0 0.0.0.3 area 0", "no network 10.1.1.0 0.0.0.255 area 0", "no network 10.1.2.0 0.0.0.3 area 0", "network 10.1.0.0 0.0.3.255 area 1"]));
  s = type(s, "wh2", cfg(["router ospf 1", "no network 10.1.2.0 0.0.0.3 area 0", "no network 10.1.3.0 0.0.0.255 area 0", "network 10.1.0.0 0.0.3.255 area 1"]));
  s = type(s, "abrb", cfg(["router ospf 1", "no network 10.2.0.0 0.0.0.3 area 0", "network 10.2.0.0 0.0.0.3 area 2"]));
  return type(s, "br12", cfg(["router ospf 1", "no network 10.2.0.0 0.0.0.3 area 0", "no network 10.2.1.0 0.0.0.255 area 0", "network 10.2.0.0 0.0.1.255 area 2"]));
};
const BRANCH = (s: BuilderState) => type(type(s, "abrb", cfg(["router ospf 1", "area 2 stub no-summary"])), "br12", cfg(["router ospf 1", "area 2 stub"]));
const NSSA = (s: BuilderState) =>
  type(type(type(s, "abrw", cfg(["router ospf 1", "area 1 nssa default-information-originate"])), "wh1", cfg(["router ospf 1", "area 1 nssa"])), "wh2", cfg(["router ospf 1", "area 1 nssa"]));
const SUMMARY = (s: BuilderState) => type(s, "abrw", cfg(["router ospf 1", "area 1 range 10.1.0.0 255.255.252.0"]));
const AUTH = (s: BuilderState) => {
  s = type(s, "core", cfg(["interface g0/0", "ip ospf authentication message-digest", "ip ospf message-digest-key 1 md5 Str0ngK3y", "no ip ospf authentication-key", "interface g0/1", "ip ospf authentication message-digest", "ip ospf message-digest-key 1 md5 Str0ngK3y", "no ip ospf authentication-key"]));
  s = type(s, "abrw", cfg(["interface g0/0", "ip ospf authentication message-digest", "ip ospf message-digest-key 1 md5 Str0ngK3y", "no ip ospf authentication-key"]));
  return type(s, "abrb", cfg(["interface g0/0", "ip ospf authentication message-digest", "ip ospf message-digest-key 1 md5 Str0ngK3y", "no ip ospf authentication-key"]));
};
const PROOF = (s: BuilderState) => [["dcpc", "10.1.1.10"], ["brpc", "10.0.2.10"], ["whpc", "172.16.255.2"], ["brpc", "172.16.255.2"]].reduce((state, [id, ip]) => ping(state, id, ip), s);
const solved = () => PROOF(AUTH(SUMMARY(NSSA(BRANCH(AREAS(fresh()))))));

test("the project is registered and its tasks use lessons 1 to 5", () => {
  assert.equal(findBuilderProject("network-engineering", "advanced-ospf", "scale-ospf-for-a-larger-company"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
});

test("as Northwind has it, one flat area works and nothing is done", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  assert.match(out(state, "br12", "show ip route ospf"), /O\s+10\.1\.1\.0\/24/);
  assert.match(out(state, "core", "show ip route ospf"), /O E2\s+172\.16\.0\.0\/16/);
  assert.match(out(state, "core", "show running-config"), /ip ospf authentication-key northwind/);
});

test("moving the networks into areas keeps every neighbour and shows inter-area routes", () => {
  const state = AREAS(fresh());
  assert.deepEqual(done(state), ["areas"]);
  const table = out(state, "br12", "show ip route ospf");
  assert.match(table, /O IA\s+10\.1\.1\.0\/24/);
  assert.match(table, /O IA\s+10\.0\.2\.0\/24/);
  assert.match(table, /O E2\s+172\.16\.0\.0\/16/);
  assert.match(out(state, "core", "show ip ospf"), /Number of areas in this router is 1/);
  assert.match(out(state, "abrw", "show ip ospf"), /area border router/);
});

test("changing only the border router leaves the area mismatch and no neighbour", () => {
  const state = type(fresh(), "abrw", cfg(["router ospf 1", "no network 10.1.0.0 0.0.0.3 area 0", "network 10.1.0.0 0.0.0.3 area 1"]));
  assert.ok(!done(state).includes("areas"));
  assert.doesNotMatch(out(state, "abrw", "show ip ospf neighbor"), /10\.1\.0\.2/);
});

test("a totally stubby branch holds one default route", () => {
  const state = BRANCH(AREAS(fresh()));
  assert.ok(done(state).includes("branch"));
  const table = out(state, "br12", "show ip route ospf");
  assert.match(table, /O\*IA\s+0\.0\.0\.0\/0 \[110\/\d+\] via 10\.2\.0\.1/);
  assert.equal(table.trim().split("\n").length, 1);
  assert.match(out(state, "abrb", "show ip ospf"), /stub area, no summary LSA/);
  assert.match(out(state, "br12", "show ip protocols"), /1 stub/);
});

test("a plain stub area keeps the inter-area routes and drops the external route", () => {
  const state = type(type(AREAS(fresh()), "abrb", cfg(["router ospf 1", "area 2 stub"])), "br12", cfg(["router ospf 1", "area 2 stub"]));
  const table = out(state, "br12", "show ip route ospf");
  assert.match(table, /O IA\s+10\.1\.1\.0\/24/);
  assert.match(table, /O\*IA\s+0\.0\.0\.0\/0/);
  assert.doesNotMatch(table, /172\.16/);
  assert.ok(!done(state).includes("branch"));
});

test("stub on one end only, or no-summary on the branch alone, breaks or fails the task", () => {
  const oneEnd = type(AREAS(fresh()), "abrb", cfg(["router ospf 1", "area 2 stub no-summary"]));
  assert.equal(out(oneEnd, "abrb", "show ip ospf neighbor").includes("10.2.0.2"), false);
  assert.ok(!done(oneEnd).includes("branch"));
  assert.match(out(oneEnd, "br12", "show ip route ospf"), /^$/);
  const wrongEnd = type(type(AREAS(fresh()), "abrb", cfg(["router ospf 1", "area 2 stub"])), "br12", cfg(["router ospf 1", "area 2 stub no-summary"]));
  assert.ok(!done(wrongEnd).includes("branch"));
});

test("area 0 cannot be a stub", () => {
  const result = runCommand(type(fresh(), "core", ["enable", "configure terminal", "router ospf 1"]), "core", "area 0 stub");
  assert.match(result.output, /Area 0/);
});

test("an NSSA carries the partner route as type 7 and the core sees it as external", () => {
  const state = NSSA(AREAS(fresh()));
  assert.ok(done(state).includes("warehouse"));
  assert.match(out(state, "wh1", "show ip route ospf"), /O\*N2\s+0\.0\.0\.0\/0/);
  assert.match(out(state, "wh2", "show ip route ospf"), /O\*N2\s+0\.0\.0\.0\/0/);
  assert.match(out(state, "core", "show ip route ospf"), /O E2\s+172\.16\.0\.0\/16/);
  assert.match(out(state, "wh1", "show ip ospf database"), /Type-7 AS External Link States \(Area 1\)/);
  assert.match(out(state, "core", "show ip ospf database"), /Type-5 AS External Link States/);
  assert.match(out(state, "abrw", "show ip ospf"), /NSSA area/);
});

test("a stub area cannot hold the boundary router, and an NSSA without a default has none", () => {
  const stub = type(type(type(AREAS(fresh()), "abrw", cfg(["router ospf 1", "area 1 stub"])), "wh1", cfg(["router ospf 1", "area 1 stub"])), "wh2", cfg(["router ospf 1", "area 1 stub"]));
  assert.doesNotMatch(out(stub, "core", "show ip route ospf"), /172\.16/);
  assert.ok(!done(stub).includes("warehouse"));
  const noDefault = type(type(type(AREAS(fresh()), "abrw", cfg(["router ospf 1", "area 1 nssa"])), "wh1", cfg(["router ospf 1", "area 1 nssa"])), "wh2", cfg(["router ospf 1", "area 1 nssa"]));
  assert.doesNotMatch(out(noDefault, "wh1", "show ip route ospf"), /0\.0\.0\.0\/0/);
  assert.ok(!done(noDefault).includes("warehouse"));
});

test("the range on the border router replaces the warehouse routes with one summary", () => {
  const state = SUMMARY(AREAS(fresh()));
  const core = out(state, "core", "show ip route ospf");
  assert.match(core, /O IA\s+10\.1\.0\.0\/22/);
  assert.doesNotMatch(core, /10\.1\.1\.0\/24/);
  assert.match(out(state, "abrw", "show ip route ospf"), /10\.1\.0\.0\/22 \[110\/1\] is a summary, Null0/);
  assert.ok(done(state).includes("summary"));
  assert.match(out(state, "dcpc", "ping 10.1.3.10"), /Received = 4/);
  assert.match(out(state, "brpc", "ping 10.1.1.10"), /Received = 4/);
});

test("a range on the wrong area, or too wide, does not satisfy the summary", () => {
  assert.ok(!done(type(AREAS(fresh()), "abrw", cfg(["router ospf 1", "area 0 range 10.1.0.0 255.255.252.0"]))).includes("summary"));
  assert.ok(!done(type(AREAS(fresh()), "abrw", cfg(["router ospf 1", "area 1 range 10.1.0.0 255.255.0.0"]))).includes("summary"));
  const notAbr = type(AREAS(fresh()), "wh1", cfg(["router ospf 1", "area 1 range 10.1.0.0 255.255.252.0"]));
  assert.match(out(notAbr, "core", "show ip route ospf"), /10\.1\.1\.0\/24/);
});

test("MD5 on both ends of the area 0 links replaces the simple password", () => {
  const state = AUTH(fresh());
  assert.ok(done(state).includes("auth"));
  assert.match(out(state, "core", "show ip ospf neighbor"), /FULL/);
  assert.match(out(state, "core", "show running-config"), /ip ospf message-digest-key 1 md5 Str0ngK3y/);
});

test("authentication on one end, or different keys, drops the neighbour", () => {
  const oneEnd = type(fresh(), "core", cfg(["interface g0/0", "ip ospf authentication message-digest", "ip ospf message-digest-key 1 md5 Str0ngK3y"]));
  assert.doesNotMatch(out(oneEnd, "core", "show ip ospf neighbor"), /10\.0\.0\.2/);
  const keys = type(oneEnd, "abrw", cfg(["interface g0/0", "ip ospf authentication message-digest", "ip ospf message-digest-key 1 md5 Different1"]));
  assert.doesNotMatch(out(keys, "core", "show ip ospf neighbor"), /10\.0\.0\.2/);
  const ids = type(oneEnd, "abrw", cfg(["interface g0/0", "ip ospf authentication message-digest", "ip ospf message-digest-key 2 md5 Str0ngK3y"]));
  assert.doesNotMatch(out(ids, "core", "show ip ospf neighbor"), /10\.0\.0\.2/);
  // The area-wide command switches on MD5, but each interface still needs its key.
  const areaOnly = type(fresh(), "core", cfg(["interface g0/0", "no ip ospf authentication", "interface g0/1", "no ip ospf authentication", "router ospf 1", "area 0 authentication message-digest"]));
  assert.doesNotMatch(out(areaOnly, "core", "show ip ospf neighbor"), /10\.0\.0\.2/);
  assert.ok(!done(areaOnly).includes("auth"));
});

test("area authentication with interface keys also works", () => {
  const side = (ports: string[]) => cfg(["router ospf 1", "area 0 authentication message-digest", ...ports.flatMap((port) => [`interface ${port}`, "no ip ospf authentication", "no ip ospf authentication-key", "ip ospf message-digest-key 1 md5 Aa1"])]);
  const state = type(type(type(fresh(), "core", side(["g0/0", "g0/1"])), "abrw", side(["g0/0"])), "abrb", side(["g0/0"]));
  assert.ok(done(state).includes("auth"));
});

test("the whole redesign passes every task, and it survives a reload", () => {
  const state = solved();
  assert.deepEqual(done(state), project.tasks.map((task) => task.id));
  const again = parseBuilder(serializeBuilder(state));
  assert.ok(again);
  assert.deepEqual(done(again!), project.tasks.map((task) => task.id));
  assert.match(out(again!, "br12", "show ip route ospf"), /O\*IA/);
});

test("pings alone do not finish the project", () => {
  assert.ok(!done(PROOF(fresh())).includes("areas"));
  assert.ok(!done(PROOF(fresh())).includes("reach"));
  assert.ok(!done(PROOF(AREAS(fresh()))).includes("reach"), "the proof also needs the whole redesign to still work");
});
console.log("ospf areas project tests passed");
