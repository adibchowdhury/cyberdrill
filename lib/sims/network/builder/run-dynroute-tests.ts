import assert from "node:assert/strict";
import { createBuilder, connect, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { dynamicRoutes } from "./dynroute";
import { findBuilderProject } from "./projects";
import { chooseARoutingProtocol as project } from "./projects/choose-a-routing-protocol";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL dynamic routing project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(runCommand(state, id, "enable").state, id, line).output;
const CFG = (extra: string[]) => ["enable", "configure terminal", ...extra, "end"];
const ping = (state: BuilderState, id: string, target: string) => runCommand(state, id, `ping ${target}`).state;

const NO_STATICS: Record<string, string[]> = {
  hq: ["no ip route 10.2.0.0 255.255.255.0 10.0.12.2", "no ip route 10.3.0.0 255.255.255.0 10.0.13.2", "no ip route 10.4.0.0 255.255.255.0 10.0.14.2", "no ip route 10.0.23.0 255.255.255.252 10.0.12.2"],
  dc: ["no ip route 10.1.0.0 255.255.255.0 10.0.12.1", "no ip route 10.3.0.0 255.255.255.0 10.0.23.2", "no ip route 10.4.0.0 255.255.255.0 10.0.12.1"],
  leeds: ["no ip route 10.1.0.0 255.255.255.0 10.0.13.1", "no ip route 10.2.0.0 255.255.255.0 10.0.23.1", "no ip route 10.4.0.0 255.255.255.0 10.0.13.1"],
  wh: ["no ip route 10.1.0.0 255.255.255.0 10.0.14.1", "no ip route 10.2.0.0 255.255.255.0 10.0.14.1", "no ip route 10.3.0.0 255.255.255.0 10.0.14.1"],
};
const NETS: Record<string, string[]> = {
  hq: ["10.0.12.0 0.0.0.3", "10.0.13.0 0.0.0.3", "10.0.14.0 0.0.0.3", "10.1.0.0 0.0.0.255"],
  dc: ["10.0.12.0 0.0.0.3", "10.0.23.0 0.0.0.3", "10.2.0.0 0.0.0.255"],
  leeds: ["10.0.13.0 0.0.0.3", "10.0.23.0 0.0.0.3", "10.3.0.0 0.0.0.255"],
  wh: ["10.0.14.0 0.0.0.3", "10.4.0.0 0.0.0.255"],
};
const ospf = (id: string, passive = true) => ["router ospf 1", ...NETS[id].map((net) => `network ${net} area 0`), ...(passive ? ["passive-interface gi0/2"] : [])];
const withOspf = (state: BuilderState, passive = true) => Object.keys(NETS).reduce((current, id) => type(current, id, CFG([...NO_STATICS[id], ...ospf(id, passive)])), state);
const fixTimers = (state: BuilderState) => type(state, "leeds", CFG(["interface gi0/0", "no ip ospf hello-interval", "no ip ospf dead-interval"]));
const PINGS: [string, string][] = [["hqpc", "10.2.0.10"], ["hqpc", "10.3.0.10"], ["hqpc", "10.4.0.10"], ["whpc", "10.2.0.10"]];
const dock = (state: BuilderState) => {
  const joined = connect(state, { device: "wh", port: "GigabitEthernet0/0" }, { device: "dockpc", port: "Ethernet0" }, "crossover").state;
  return type(joined, "wh", CFG(["interface gi0/0", "ip address 10.5.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 10.5.0.0 0.0.0.255 area 0", "passive-interface gi0/0"]));
};
const solved = () => {
  let state = fixTimers(withOspf(fresh()));
  state = dock(state);
  for (const [from, target] of [...PINGS, ["dockpc", "10.2.0.10"] as [string, string]]) state = ping(state, from, target);
  return state;
};

test("the project is registered and its tasks use lessons 1 to 5", () => {
  assert.equal(findBuilderProject("network-engineering", "dynamic-routing-concepts", "choose-a-routing-protocol"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
});

test("the network starts on static routes: it works, and nothing is done", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  assert.match(out(state, "hqpc", "ping 10.3.0.10"), /Reply from 10\.3\.0\.10/);
  assert.match(out(state, "whpc", "ping 10.2.0.10"), /Reply from 10\.2\.0\.10/);
  assert.match(out(state, "hq", "show ip route"), /S\s+10\.3\.0\.0\/24 \[1\/0\] via 10\.0\.13\.2/);
  assert.equal(out(state, "hq", "show ip ospf neighbor"), "");
});

test("static routes follow one path, so cutting that link strands a site", () => {
  const cut = { ...fresh(), cables: fresh().cables.filter((cable) => !(cable.a.device === "hq" && cable.b.device === "leeds")) };
  assert.doesNotMatch(out(cut, "hqpc", "ping 10.3.0.10"), /Reply from 10\.3\.0\.10/);
  assert.doesNotMatch(out(cut, "leedspc", "ping 10.1.0.10"), /Reply from 10\.1\.0\.10/);
});

test("OSPF on every router with the leftover timer in place: Leeds does not form its link to HQ", () => {
  const state = withOspf(fresh());
  assert.ok(!done(state).includes("ospf"));
  const hq = out(state, "hq", "show ip ospf neighbor");
  assert.match(hq, /10\.0\.12\.2/);
  assert.match(hq, /10\.0\.14\.2/);
  assert.doesNotMatch(hq, /10\.0\.13\.2/);
  const interfaceText = out(state, "leeds", "show ip ospf interface gi0/0");
  assert.match(interfaceText, /Hello 5, Dead 20/);
  assert.match(out(state, "hq", "show ip ospf interface gi0/1"), /Hello 10, Dead 40/);
  // Everything still reaches everything the long way round.
  assert.match(out(state, "hqpc", "ping 10.3.0.10"), /Reply from 10\.3\.0\.10/);
});

test("matching the timers brings the adjacency up and the routes are learned with OSPF's distance and cost", () => {
  const state = fixTimers(withOspf(fresh()));
  assert.match(out(state, "hq", "show ip ospf neighbor"), /10\.0\.13\.2/);
  const table = out(state, "dc", "show ip route");
  assert.match(table, /O\s+10\.1\.0\.0\/24 \[110\/2\] via 10\.0\.12\.1, GigabitEthernet0\/0/);
  assert.match(table, /O\s+10\.4\.0\.0\/24 \[110\/66\] via 10\.0\.12\.1/);
  assert.match(out(state, "hq", "show ip protocols"), /Routing Protocol is "ospf 1"/);
  assert.match(out(state, "hq", "show ip protocols"), /GigabitEthernet0\/2/);
  assert.ok(done(state).includes("ospf"));
  assert.ok(done(state).includes("no-statics"));
  assert.ok(done(state).includes("passive"));
});

test("a leftover static route hides the OSPF route and keeps the old, single path", () => {
  let state = fixTimers(withOspf(fresh()));
  state = type(state, "leeds", CFG(["ip route 10.1.0.0 255.255.255.0 10.0.13.1"]));
  assert.ok(!done(state).includes("no-statics"));
  const table = out(state, "leeds", "show ip route");
  assert.match(table, /S\s+10\.1\.0\.0\/24 \[1\/0\]/);
  assert.doesNotMatch(table, /O\s+10\.1\.0\.0\/24/);
});

test("making a core link passive stops its neighbour; the LAN passive rule is only Gi0/2", () => {
  const state = type(fixTimers(withOspf(fresh())), "dc", CFG(["router ospf 1", "passive-interface gi0/0"]));
  assert.ok(!done(state).includes("passive"));
  assert.ok(!done(state).includes("ospf"));
  const noPassive = fixTimers(withOspf(fresh(), false));
  assert.ok(!done(noPassive).includes("passive"));
  assert.match(out(noPassive, "hqpc", "ping 10.3.0.10"), /bytes=32/);
});

test("without a network statement for a LAN, its subnet is not advertised", () => {
  let state = fixTimers(withOspf(fresh()));
  state = type(state, "leeds", CFG(["router ospf 1", "no network 10.3.0.0 0.0.0.255 area 0"]));
  assert.doesNotMatch(out(state, "hqpc", "ping 10.3.0.10"), /bytes=32/);
});

test("the dock subnet needs one network statement on one router and no static route anywhere", () => {
  const before = fixTimers(withOspf(fresh()));
  const state = dock(before);
  assert.match(out(state, "dockpc", "ping 10.2.0.10"), /Reply from 10\.2\.0\.10/);
  assert.match(out(state, "hqpc", "ping 10.5.0.10"), /Reply from 10\.5\.0\.10/);
  assert.match(out(state, "dc", "show ip route"), /O\s+10\.5\.0\.0\/24/);
  // Without the network statement the dock stays invisible to the other sites.
  const silent = type(before, "wh", CFG(["interface gi0/0", "ip address 10.5.0.1 255.255.255.0", "no shutdown"]));
  const cabled = connect(silent, { device: "wh", port: "GigabitEthernet0/0" }, { device: "dockpc", port: "Ethernet0" }, "crossover").state;
  assert.doesNotMatch(out(cabled, "dockpc", "ping 10.2.0.10"), /bytes=32/);
});

test("a learner who finishes everything gets every task", () => {
  const state = solved();
  assert.deepEqual(done(state), project.tasks.map((task) => task.id));
});

test("the failover task needs OSPF: static routes alone cannot survive a cut", () => {
  let state = dock(fresh());
  state = type(state, "wh", CFG(["no router ospf 1"]));
  assert.ok(!done(state).includes("failover"));
  assert.ok(!done(withOspf(fresh())).includes("failover"));
});

test("a failed link takes its routes away and the network reroutes", () => {
  const state = solved();
  const cut = { ...state, cables: state.cables.filter((cable) => !(cable.a.device === "hq" && cable.b.device === "dc")) };
  assert.match(out(cut, "dcsrv", "ping 10.1.0.10"), /Reply from 10\.1\.0\.10/);
  assert.match(out(cut, "dc", "show ip route"), /O\s+10\.1\.0\.0\/24 \[110\/3\] via 10\.0\.23\.2, GigabitEthernet0\/1/);
  assert.equal(dynamicRoutes(cut, "dc").find((route) => route.network === dynamicRoutes(state, "dc")[0].network)?.next !== undefined, true);
});

test("RIP version 2 works with classful network statements; version 1 learns nothing for these subnets", () => {
  const rip = (id: string) => ["router rip", "version 2", "network 10.0.0.0", "passive-interface gi0/2"].map((line) => line).concat(id ? [] : []);
  let state = fresh();
  for (const id of Object.keys(NETS)) state = type(state, id, CFG([...NO_STATICS[id], ...rip(id)]));
  state = fixTimers(state);
  assert.match(out(state, "dc", "show ip route"), /R\s+10\.1\.0\.0\/24 \[120\/1\] via 10\.0\.12\.1/);
  assert.match(out(state, "hqpc", "ping 10.4.0.10"), /Reply from 10\.4\.0\.10/);
  assert.match(out(state, "hq", "show ip protocols"), /Routing Protocol is "rip"/);
  assert.ok(!done(state).includes("ospf"));
  const v1 = Object.keys(NETS).reduce((current, id) => type(current, id, CFG([...NO_STATICS[id], "router rip", "network 10.0.0.0"])), fresh());
  assert.doesNotMatch(out(v1, "hqpc", "ping 10.4.0.10"), /bytes=32/);
});

test("hello and dead timers must match; the command refuses wrong words and areas other than 0", () => {
  const state = fresh();
  assert.match(out(state, "hq", "show ip ospf neighbor"), /^$/);
  const bad = runCommand(type(state, "hq", ["enable", "configure terminal", "router ospf 1"]), "hq", "network 10.0.12.0 0.0.0.3 area 5");
  assert.match(bad.output, /area 0/);
  assert.match(runCommand(type(state, "hq", ["enable", "configure terminal", "router ospf 1"]), "hq", "network 10.0.12.0 255.255.255.0 area 0").output, /Invalid input/);
});

test("the running configuration shows the routing sections and timers", () => {
  const state = withOspf(fresh());
  const config = out(state, "hq", "show running-config");
  assert.match(config, /router ospf 1\n network 10\.0\.12\.0 0\.0\.0\.3 area 0/);
  assert.match(config, / passive-interface GigabitEthernet0\/2/);
  assert.match(out(state, "leeds", "show running-config"), / ip ospf hello-interval 5\n ip ospf dead-interval 20/);
});

test("work survives a save and reload", () => {
  const state = solved();
  const loaded = parseBuilder(serializeBuilder(state))!;
  assert.deepEqual(done(loaded), project.tasks.map((task) => task.id));
  assert.match(out(loaded, "hq", "show ip ospf neighbor"), /10\.0\.14\.2/);
});
