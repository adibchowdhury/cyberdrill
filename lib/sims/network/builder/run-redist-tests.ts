import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { mergeTwoNetworksAfterAnAcquisition as project } from "./projects/merge-two-networks-after-an-acquisition";
import { feedbackOrigins } from "./redist";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL redistribution project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(runCommand(state, id, "enable").state, id, line).output;
const CFG = (extra: string[]) => ["enable", "configure terminal", ...extra, "end"];
const ping = (state: BuilderState, id: string, target: string) => runCommand(state, id, `ping ${target}`).state;
const cut = (state: BuilderState, a: string, b: string): BuilderState => ({ ...state, cables: state.cables.filter((c) => !((c.a.device === a && c.b.device === b) || (c.a.device === b && c.b.device === a))) });

const LIST = ["ip prefix-list ACQUIRED permit 172.20.0.0/16 le 24"];
const MAPS = [
  "route-map EIGRP-TO-OSPF deny 10", "match tag 110", "exit",
  "route-map EIGRP-TO-OSPF permit 20", "match ip address prefix-list ACQUIRED", "set tag 100", "exit",
  "route-map OSPF-TO-EIGRP deny 10", "match tag 100", "exit",
  "route-map OSPF-TO-EIGRP permit 20", "set tag 110", "exit",
];
const SEED = "10000 100 255 1 1500";
const subnets = (state: BuilderState, map = "") => ["b1", "b2"].reduce((cur, id) => type(cur, id, CFG(["router ospf 1", `redistribute eigrp 100 subnets${map}`])), state);
const metric = (state: BuilderState, map = "") => ["b1", "b2"].reduce((cur, id) => type(cur, id, CFG(["router eigrp 100", `redistribute ospf 1 metric ${SEED}${map}`])), state);
const lists = (state: BuilderState) => ["b1", "b2"].reduce((cur, id) => type(cur, id, CFG([...LIST, ...MAPS])), state);
const full = (state: BuilderState) => metric(subnets(lists(state), " route-map EIGRP-TO-OSPF"), " route-map OSPF-TO-EIGRP");
const proofs = (state: BuilderState) => ["bwpc", "bwpc2"].reduce((cur, id) => ping(cur, id, "10.1.0.10"), ping(ping(state, "srv", "172.20.1.10"), "guest", "10.1.0.10"));
const solved = () => proofs(full(fresh()));

test("registered, and its tasks use lessons 1, 3, 4 and 5", () => {
  assert.equal(findBuilderProject("network-engineering", "route-control-and-redistribution", "merge-two-networks-after-an-acquisition"), project);
  for (const task of project.tasks) assert.ok([1, 3, 4, 5].includes(task.lesson), task.id);
});

test("it starts as the contractor left it: nothing crosses and nothing is done", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  assert.match(out(state, "b1", "show running-config"), /redistribute eigrp 100\n/);
  assert.match(out(state, "b1", "show running-config"), /redistribute ospf 1\n/);
  assert.doesNotMatch(out(state, "r7", "show ip route ospf"), /172\.20/);
  assert.doesNotMatch(out(state, "bw1", "show ip route eigrp"), /10\.1\.0\.0/);
  assert.match(out(state, "bwpc", "ping 10.1.0.10"), /Received = 0/);
});

test("OSPF needs the subnets keyword: the /24s arrive as O E2 only with it", () => {
  const state = subnets(fresh());
  assert.match(out(state, "r7", "show ip route ospf"), /^O E2\s+172\.20\.1\.0\/24 \[110\/20\] via 10\.0\.17\.2, GigabitEthernet0\/0$/m);
  assert.match(out(state, "r7", "show ip route ospf"), /^O E2\s+172\.20\.2\.0\/24/m);
  assert.ok(done(state).includes("subnets"));
  assert.ok(!done(state).includes("metric"));
});

test("EIGRP needs a seed metric: without one nothing is advertised, with one BW learns D EX routes", () => {
  assert.doesNotMatch(out(subnets(type(fresh(), "b1", CFG(["router eigrp 100", "redistribute ospf 1"]))), "bw1", "show ip route eigrp"), /10\.1\.0\.0/);
  const state = metric(subnets(fresh()));
  assert.match(out(state, "bw1", "show ip route eigrp"), /^D EX\s+10\.1\.0\.0\/24 \[170\/\d+\] via 10\.0\.3[12]\.1, GigabitEthernet0\/[01]$/m);
  assert.ok(done(state).includes("metric"));
  assert.match(out(state, "bwpc", "ping 10.1.0.10"), /Received = 4/);
});

test("default-metric supplies the seed for a redistribute line without one", () => {
  const state = subnets(["b1", "b2"].reduce((cur, id) => type(cur, id, CFG(["router eigrp 100", `default-metric ${SEED}`, "redistribute ospf 1"])), fresh()));
  assert.match(out(state, "bw1", "show ip route eigrp"), /^D EX\s+10\.1\.0\.0\/24/m);
  assert.match(out(state, "b1", "show running-config"), /default-metric 10000 100 255 1 1500/);
});

test("both ways with no filter: the guest network leaks to headquarters", () => {
  const state = metric(subnets(fresh()));
  assert.match(out(state, "r7", "show ip route ospf"), /^O E2\s+10\.40\.0\.0\/24/m);
  assert.match(out(state, "guest", "ping 10.1.0.10"), /Received = 4/);
  assert.ok(!done(state).includes("guest"));
});

test("a prefix list in a route map keeps the guest network out and everything else in", () => {
  const state = full(fresh());
  assert.doesNotMatch(out(state, "r7", "show ip route ospf"), /10\.40\.0\.0/);
  assert.match(out(state, "r7", "show ip route ospf"), /172\.20\.1\.0\/24/);
  assert.match(out(state, "guest", "ping 10.1.0.10"), /Received = 0/);
  assert.match(out(state, "guest", "ping 172.20.1.10"), /Received = 4/);
  assert.ok(done(state).includes("guest") && done(state).includes("prefixlist"));
  assert.match(out(state, "b1", "show ip prefix-list"), /permit 172\.20\.0\.0\/16 le 24/);
  assert.match(out(state, "b1", "show route-map EIGRP-TO-OSPF"), /tag 110/);
});

test("a route map that ends with a deny, or names a map that does not exist, redistributes nothing", () => {
  const empty = subnets(fresh(), " route-map NOSUCHMAP");
  assert.doesNotMatch(out(empty, "r7", "show ip route ospf"), /172\.20/);
  const denyAll = subnets(["b1", "b2"].reduce((cur, id) => type(cur, id, CFG(["route-map ONLYDENY deny 10", "match tag 5", "exit"])), fresh()), " route-map ONLYDENY");
  assert.doesNotMatch(out(denyAll, "r7", "show ip route ospf"), /172\.20/);
});

test("without tags the routes return by the other boundary router once a link fails", () => {
  const state = metric(subnets(lists(fresh()), " route-map EIGRP-TO-OSPF"));
  assert.equal(feedbackOrigins(state).length, 0, "steady state: the internal route wins, nothing returns");
  assert.ok(feedbackOrigins(cut(state, "b2", "bw1")).length > 0, "B2 loses EIGRP and re-advertises what OSPF told it");
  assert.ok(!done(state).includes("noloop"));
});

test("tags and the matching denies stop the return on every cut", () => {
  const state = full(fresh());
  for (const [a, b] of [["r7", "b1"], ["r7", "b2"], ["b1", "bw1"], ["b2", "bw1"]]) assert.equal(feedbackOrigins(cut(state, a, b)).length, 0, `${a}-${b}`);
  assert.match(out(state, "bw1", "show ip route 10.1.0.0"), /Route tag 110/);
  assert.match(out(state, "r7", "show ip route 172.20.1.0"), /Route tag 100/);
  const ids = done(state);
  for (const id of ["tags", "noloop", "failover"]) assert.ok(ids.includes(id), id);
});

test("a tag set in one direction with no matching deny in the other is not enough", () => {
  const lazy = ["b1", "b2"].reduce((cur, id) => type(cur, id, CFG([...LIST, "route-map EIGRP-TO-OSPF permit 20", "match ip address prefix-list ACQUIRED", "set tag 100", "exit", "route-map OSPF-TO-EIGRP permit 20", "set tag 110", "exit"])), fresh());
  const state = metric(subnets(lazy, " route-map EIGRP-TO-OSPF"), " route-map OSPF-TO-EIGRP");
  assert.ok(!done(state).includes("tags"));
  assert.ok(!done(state).includes("noloop"));
});

test("the whole project, with the pings, is complete", () => {
  const state = solved();
  assert.deepEqual(done(state), project.tasks.map((task) => task.id));
});

test("the guest ping must fail: if guests can reach SRV the proof task stays open", () => {
  const state = proofs(metric(subnets(fresh())));
  assert.ok(!done(state).includes("reach"));
});

test("show ip protocols lists the redistribution", () => {
  const state = full(fresh());
  assert.match(out(state, "b1", "show ip protocols"), /Redistributing External Routes from,\s+eigrp 100, includes subnets in redistribution, route-map EIGRP-TO-OSPF/);
  assert.match(out(state, "b1", "show ip protocols"), /Redistributing: eigrp 100, ospf 1 \(route-map OSPF-TO-EIGRP\)/);
});

test("the work survives a reload", () => {
  const state = parseBuilder(serializeBuilder(solved()))!;
  assert.deepEqual(done(state), project.tasks.map((task) => task.id));
});

console.log("Redistribution project tests passed.");
