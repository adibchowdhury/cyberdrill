import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { takeOverAnInheritedEigrpNetwork as project } from "./projects/take-over-an-inherited-eigrp-network";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL EIGRP project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(runCommand(state, id, "enable").state, id, line).output;
const CFG = (extra: string[]) => ["enable", "configure terminal", ...extra, "end"];
const ping = (state: BuilderState, id: string, target: string) => runCommand(state, id, `ping ${target}`).state;

const fixAs = (state: BuilderState) => type(state, "r5", CFG(["no router eigrp 200", "router eigrp 100", "network 10.0.0.0 0.255.255.255"]));
const LANPORT: Record<string, string> = { r1: "gi0/2", r2: "gi0/1", r3: "gi0/2", r4: "gi0/1", r5: "gi0/1" };
const passive = (state: BuilderState) => Object.keys(LANPORT).reduce((current, id) => type(current, id, CFG(["router eigrp 100", `passive-interface ${LANPORT[id]}`])), state);
const stubs = (state: BuilderState) => ["r2", "r5"].reduce((current, id) => type(current, id, CFG(["router eigrp 100", "eigrp stub connected"])), state);
const OSPF_NETS = ["network 10.0.0.0 0.255.255.255 area 0"];
const ospf = (state: BuilderState, extra: string[] = []) => ["r1", "r2", "r3", "r4", "r5"].reduce((current, id) => type(current, id, CFG(["router ospf 1", ...OSPF_NETS, ...extra])), state);
const proofs = (state: BuilderState) => ["northpc", "southpc", "westpc", "eastpc"].reduce((current, from) => ping(current, from, "10.10.0.10"), ping(state, "orders", "10.50.0.10"));
const solved = () => proofs(ospf(stubs(passive(fixAs(fresh()))), ["distance 80"]));

test("registered, and its tasks use lessons 1, 2 and 5", () => {
  assert.equal(findBuilderProject("network-engineering", "eigrp-and-is-is-awareness", "read-an-inherited-eigrp-network"), project);
  for (const task of project.tasks) assert.ok([1, 2, 5].includes(task.lesson), task.id);
});

test("it starts broken: Eastgate forms no neighbour and nothing is done", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  assert.doesNotMatch(out(state, "r4", "show ip eigrp neighbors"), /10\.0\.45\.2/);
  assert.match(out(state, "r1", "show ip eigrp neighbors"), /10\.0\.12\.2\s+Gi0\/0/);
  assert.match(out(state, "r1", "show ip eigrp neighbors"), /10\.0\.14\.2\s+Se0\/0\/0/);
  assert.match(out(state, "eastpc", "ping 10.10.0.10"), /Received = 0/);
  assert.match(out(state, "r5", "show ip protocols"), /eigrp 200/);
});

test("a different AS number is the cause: matching it brings the neighbour up and the routes in", () => {
  const state = fixAs(fresh());
  assert.match(out(state, "r4", "show ip eigrp neighbors"), /10\.0\.45\.2\s+Gi0\/2/);
  assert.match(out(state, "r1", "show ip route eigrp"), /^D\s+10\.50\.0\.0\/24 \[90\/\d+\] via 10\.0\.13\.2, GigabitEthernet0\/1$|^D\s+10\.50\.0\.0\/24 \[90\/\d+\] via 10\.0\.14\.2, Serial0\/0\/0$/m);
  assert.ok(done(state).includes("as"));
});

test("the topology shows a successor and only the feasible backup; all-links shows the rest", () => {
  const state = fixAs(fresh());
  const topo = out(state, "r1", "show ip eigrp topology");
  // R3's LAN: successor through R3; R4's report equals R1's FD, so it is not a feasible successor.
  const block = (text: string, net: string) => text.split("\n").filter((line, i, all) => line.includes(net) || (all.slice(0, i + 1).reverse().find((x) => x.startsWith("P "))?.includes(net) && line.trim().startsWith("via")));
  assert.equal(block(topo, "10.30.0.0/24").length, 2);
  assert.equal(block(out(state, "r1", "show ip eigrp topology all-links"), "10.30.0.0/24").length, 3);
  // R4's LAN: the leased line is a feasible successor because R3 reports a lower distance than R1's own.
  assert.equal(block(topo, "10.40.0.0/24").length, 3);
});

test("LAN hellos: passive on every LAN and active on links keeps everything up", () => {
  const state = passive(fixAs(fresh()));
  assert.ok(done(state).includes("passive"));
  assert.match(out(state, "r2", "show ip protocols"), /Passive Interface\(s\):\s+GigabitEthernet0\/1/);
  assert.ok(!done(passive(fresh())).includes("passive"), "the AS mismatch must be fixed too");
});

test("passive-interface default needs the router links re-enabled", () => {
  const all = (state: BuilderState) => type(state, "r2", CFG(["router eigrp 100", "passive-interface default"]));
  const base = passive(fixAs(fresh()));
  assert.ok(!done(all(base)).includes("passive"));
  const ok = type(base, "r2", CFG(["router eigrp 100", "passive-interface default", "no passive-interface gi0/0"]));
  assert.ok(done(ok).includes("passive"));
});

test("stubs on R2 and R5 count; a stub on R3 or R4 (a transit router) does not", () => {
  const base = passive(fixAs(fresh()));
  assert.ok(done(stubs(base)).includes("stub"));
  assert.match(out(stubs(base), "r1", "show ip eigrp neighbors detail"), /Stub Peer Advertising \(CONNECTED\) Routes/);
  const bad = type(stubs(base), "r3", CFG(["router eigrp 100", "eigrp stub connected"]));
  assert.ok(!done(bad).includes("stub"));
  assert.ok(!done(bad).includes("failover"), "a stub R3 breaks the backup path when the leased line is cut");
  assert.ok(!done(type(base, "r2", CFG(["router eigrp 100", "eigrp stub connected"]))).includes("stub"), "R5 must be a stub too");
});

test("failover: the EIGRP network heals around any one cut link", () => {
  assert.ok(done(stubs(passive(fixAs(fresh())))).includes("failover"));
  assert.ok(!done(fresh()).includes("failover"));
});

test("running OSPF beside EIGRP leaves EIGRP in charge (distance 90 beats 110)", () => {
  const state = ospf(stubs(passive(fixAs(fresh()))));
  assert.ok(done(state).includes("parallel"));
  assert.ok(!done(state).includes("cutover"));
  assert.match(out(state, "r1", "show ip route ospf"), /^$/);
  assert.match(out(state, "r1", "show ip route eigrp"), /^D\s+10\.20\.0\.0\/24/m);
  assert.match(out(state, "r1", "show ip ospf neighbor"), /FULL/);
});

test("distance 80 makes OSPF win, EIGRP stays configured, and the pings prove it", () => {
  const state = solved();
  assert.deepEqual(done(state).sort(), project.tasks.map((task) => task.id).sort());
  assert.match(out(state, "r1", "show ip route ospf"), /^O\s+10\.20\.0\.0\/24 \[80\/\d+\] via 10\.0\.12\.2/m);
  assert.match(out(state, "r1", "show ip route eigrp"), /^$/);
  assert.match(out(state, "r1", "show running-config"), /router eigrp 100[\s\S]*router ospf 1[\s\S]*distance 80|router ospf 1[\s\S]*distance 80[\s\S]*router eigrp 100/);
  assert.match(out(state, "r1", "show ip protocols"), /Distance: \(default is 110\), intra-area 80/);
});

test("the mistakes the lessons warn about do not pass", () => {
  const prep = stubs(passive(fixAs(fresh())));
  // distance 120 never beats EIGRP's 90
  assert.ok(!done(ospf(prep, ["distance 120"])).includes("cutover"));
  // distance on only some routers is not a cutover
  const some = ospf(prep);
  assert.ok(!done(type(some, "r1", CFG(["router ospf 1", "distance 80"]))).includes("cutover"));
  // removing EIGRP first drops the rollback and the network with it
  const gone = ["r1", "r2", "r3", "r4", "r5"].reduce((current, id) => type(current, id, CFG(["no router eigrp 100"])), ospf(prep, ["distance 80"]));
  assert.ok(done(gone).includes("cutover"));
  assert.ok(!done(gone).includes("rollback"));
  // rolling back by removing the distance lines hands traffic back to EIGRP
  const back = ["r1", "r2", "r3", "r4", "r5"].reduce((current, id) => type(current, id, CFG(["router ospf 1", "no distance 80"])), ospf(prep, ["distance 80"]));
  assert.ok(!done(back).includes("cutover"));
  assert.ok(done(back).includes("parallel"));
  // pings alone prove nothing without the work
  assert.ok(!done(proofs(fresh())).includes("reach"));
});

test("the work survives a reload", () => {
  const state = parseBuilder(serializeBuilder(solved()))!;
  assert.deepEqual(done(state).sort(), project.tasks.map((task) => task.id).sort());
  assert.match(out(state, "r5", "show ip protocols"), /eigrp 100/);
});

console.log("EIGRP project tests passed.");
