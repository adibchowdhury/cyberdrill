import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { bringUpOspfAcrossThreeSites as project } from "./projects/bring-up-ospf-across-three-sites";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL OSPF project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(runCommand(state, id, "enable").state, id, line).output;
const CFG = (extra: string[]) => ["enable", "configure terminal", ...extra, "end"];
const ping = (state: BuilderState, id: string, target: string) => runCommand(state, id, `ping ${target}`).state;

const fixMtu = (state: BuilderState) => type(state, "east", CFG(["interface gi0/0", "mtu 1500"]));
const fixArea = (state: BuilderState) =>
  type(state, "west", CFG(["router ospf 1", "no network 10.1.2.0 0.0.0.3 area 1", "network 10.1.2.0 0.0.0.3 area 0"]));
const ids = (state: BuilderState) =>
  type(type(type(state, "hq", CFG(["router ospf 1", "router-id 192.0.2.1"])), "east", CFG(["router ospf 1", "router-id 192.0.2.2"])), "west", CFG(["router ospf 1", "router-id 192.0.2.3"]));
const LINKS: Record<string, string[]> = { hq: ["gi0/0", "gi0/1"], east: ["gi0/0", "gi0/2"], west: ["gi0/0", "gi0/1"] };
const passive = (state: BuilderState) => Object.keys(LINKS).reduce((current, id) => type(current, id, CFG(["router ospf 1", "passive-interface default", ...LINKS[id].map((port) => `no passive-interface ${port}`)])), state);
const refbw = (state: BuilderState, value = 10000) => Object.keys(LINKS).reduce((current, id) => type(current, id, CFG(["router ospf 1", `auto-cost reference-bandwidth ${value}`])), state);
const proofs = (state: BuilderState) => [["hqpc", "192.168.20.10"], ["hqpc", "192.168.30.10"], ["eastpc", "192.168.30.10"]].reduce((current, [from, to]) => ping(current, from, to), state);
const solved = () => proofs(refbw(passive(ids(fixArea(fixMtu(fresh()))))));

test("the project is registered and its tasks use lessons 1 to 7", () => {
  assert.equal(findBuilderProject("network-engineering", "ospf", "bring-up-ospf-across-three-sites"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 7, task.id);
});

test("it starts broken: East is stuck in ExStart, West forms nothing with headquarters, and nothing is done", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  const hq = out(state, "hq", "show ip ospf neighbor");
  assert.match(hq, /192\.168\.20\.1\s+1\s+EXSTART\/-\s+\d\d:\d\d:\d\d\s+10\.1\.1\.2\s+GigabitEthernet0\/0/);
  assert.doesNotMatch(hq, /10\.1\.2\.2/);
  assert.match(out(state, "west", "show ip ospf neighbor"), /10\.1\.3\.1\s+GigabitEthernet0\/1/);
  assert.match(out(state, "hqpc", "ping 192.168.20.10"), /Received = 0/);
  assert.match(out(state, "hq", "show ip ospf interface brief"), /Gi0\/0\s+1\s+0\s+10\.1\.1\.1\/30\s+1\s+\w+\s+0\/1/);
  assert.match(out(state, "west", "show ip ospf interface brief"), /Gi0\/0\s+1\s+1\s+10\.1\.2\.2\/30/);
});

test("the MTU is the cause East sticks: show interfaces, then making the ends equal brings it to FULL", () => {
  assert.match(out(fresh(), "east", "show interfaces gi0/0"), /MTU 1400 bytes/);
  const state = fixMtu(fresh());
  assert.match(out(state, "hq", "show ip ospf neighbor"), /192\.168\.20\.1\s+1\s+FULL/);
  assert.ok(done(state).includes("mtu"));
  assert.ok(!done(state).includes("area"));
});

test("ip mtu does the same; setting the larger end down to match also works", () => {
  assert.ok(done(type(fresh(), "east", CFG(["interface gi0/0", "ip mtu 1500"]))).includes("mtu"));
  assert.ok(done(type(fresh(), "hq", CFG(["interface gi0/0", "mtu 1400"]))).includes("mtu"));
});

test("mtu-ignore on the smaller end lets the neighbour form but is not the fix", () => {
  const state = type(fresh(), "east", CFG(["interface gi0/0", "ip ospf mtu-ignore"]));
  assert.match(out(state, "hq", "show ip ospf neighbor"), /FULL/);
  assert.ok(!done(state).includes("mtu"));
  // On the larger end it changes nothing: the smaller end still rejects the database exchange.
  const wrong = type(fresh(), "hq", CFG(["interface gi0/0", "ip ospf mtu-ignore"]));
  assert.match(out(wrong, "hq", "show ip ospf neighbor"), /EXSTART/);
});

test("West forms a neighbour once both ends of the link share area 0, and not before", () => {
  const state = fixArea(fresh());
  assert.match(out(state, "hq", "show ip ospf neighbor"), /10\.1\.2\.2\s+GigabitEthernet0\/1/);
  assert.ok(done(state).includes("area"));
  // Moving HQ's end to area 1 instead matches the ends, but leaves the routers in different areas.
  const other = type(fresh(), "hq", CFG(["router ospf 1", "no network 10.1.2.0 0.0.0.3 area 0", "network 10.1.2.0 0.0.0.3 area 1"]));
  assert.match(out(other, "hq", "show ip ospf neighbor"), /10\.1\.2\.2/);
  assert.ok(!done(fixMtu(other)).includes("area"));
});

test("areas other than 0 are accepted and bad areas refused", () => {
  const base = type(fresh(), "hq", ["enable", "configure terminal", "router ospf 1"]);
  assert.doesNotMatch(runCommand(base, "hq", "network 10.9.0.0 0.0.0.255 area 5").output, /%/);
  assert.match(runCommand(base, "hq", "network 10.9.0.0 0.0.0.255 area x").output, /Invalid input/);
});

test("router IDs: the highest address until set by hand, and all three must match the plan", () => {
  const state = fresh();
  assert.match(out(state, "hq", "show ip protocols"), /Router ID 192\.168\.10\.1/);
  assert.match(out(state, "hq", "show ip ospf neighbor"), /192\.168\.20\.1/);
  const partial = type(state, "hq", CFG(["router ospf 1", "router-id 192.0.2.1"]));
  assert.match(out(partial, "hq", "show ip protocols"), /Router ID 192\.0\.2\.1/);
  assert.ok(!done(partial).includes("ids"));
  assert.ok(done(ids(state)).includes("ids"));
  assert.ok(!done(type(ids(state), "west", CFG(["router ospf 1", "router-id 192.0.2.9"]))).includes("ids"));
  assert.match(out(fixMtu(ids(state)), "hq", "show ip ospf neighbor"), /192\.0\.2\.2\s+1\s+FULL/);
});

test("passive-interface default with no passive-interface on the links keeps neighbours and routes", () => {
  const ready = fixArea(fixMtu(fresh()));
  const state = passive(ready);
  assert.ok(done(state).includes("passive"));
  assert.match(out(state, "hq", "show ip ospf interface gi0/2"), /No Hellos \(Passive interface\)/);
  assert.match(out(state, "hq", "show running-config"), / passive-interface default\n no passive-interface GigabitEthernet0\/0\n no passive-interface GigabitEthernet0\/1/);
  assert.match(out(state, "hqpc", "ping 192.168.30.10"), /Reply from 192\.168\.30\.10/);
});

test("the common mistakes do not pass: passive on a link, or a LAN left active", () => {
  const ready = fixArea(fixMtu(fresh()));
  // Everything passive and no exceptions: no neighbours at all.
  const silent = Object.keys(LINKS).reduce((current, id) => type(current, id, CFG(["router ospf 1", "passive-interface default"])), ready);
  assert.equal(out(silent, "hq", "show ip ospf neighbor"), "");
  assert.ok(!done(silent).includes("passive"));
  // Only two of the three LANs made passive.
  const some = ["hq", "east"].reduce((current, id) => type(current, id, CFG(["router ospf 1", `passive-interface ${id === "hq" ? "gi0/2" : "gi0/1"}`])), ready);
  assert.ok(!done(some).includes("passive"));
  // Passive on a router link breaks that neighbour.
  const cut = type(ready, "hq", CFG(["router ospf 1", "passive-interface gi0/0"]));
  assert.doesNotMatch(out(cut, "hq", "show ip ospf neighbor"), /10\.1\.1\.2/);
});

test("with the default reference bandwidth the slow direct link wins; one equal larger value sends West through East", () => {
  const ready = passive(ids(fixArea(fixMtu(fresh()))));
  assert.match(out(ready, "hq", "show ip route"), /O\s+192\.168\.30\.0\/24 \[110\/2\] via 10\.1\.2\.2, GigabitEthernet0\/1/);
  assert.ok(!done(ready).includes("cost"));
  const state = refbw(ready);
  assert.match(out(state, "hq", "show ip route"), /O\s+192\.168\.30\.0\/24 \[110\/30\] via 10\.1\.1\.2, GigabitEthernet0\/0/);
  assert.match(out(state, "hq", "show ip ospf interface gi0/1"), /Cost: 100/);
  assert.match(out(state, "hq", "show ip ospf interface brief"), /Gi0\/1\s+1\s+0\s+10\.1\.2\.1\/30\s+100/);
  assert.ok(done(state).includes("cost"));
  assert.match(out(state, "hq", "traceroute 192.168.30.10"), /10\.1\.1\.2/);
});

test("the reference bandwidth must be the same on every router", () => {
  const ready = passive(ids(fixArea(fixMtu(fresh()))));
  const lopsided = type(type(ready, "hq", CFG(["router ospf 1", "auto-cost reference-bandwidth 10000"])), "east", CFG(["router ospf 1", "auto-cost reference-bandwidth 10000"]));
  assert.ok(!done(lopsided).includes("cost"));
  const small = refbw(ready, 100);
  assert.ok(!done(small).includes("cost"));
  assert.ok(done(refbw(ready, 1000)).includes("cost"));
  assert.match(runCommand(type(ready, "hq", ["enable", "configure terminal", "router ospf 1"]), "hq", "auto-cost reference-bandwidth 10000").output, /consistent across all routers/);
});

test("a learner who finishes everything completes every task, and the network survives any one link failing", () => {
  const state = solved();
  assert.deepEqual(done(state), project.tasks.map((task) => task.id));
  for (const [a, b] of [["hq", "east"], ["hq", "west"], ["east", "west"]]) {
    const cut = { ...state, cables: state.cables.filter((cable) => !((cable.a.device === a && cable.b.device === b) || (cable.a.device === b && cable.b.device === a))) };
    assert.match(out(cut, "hqpc", "ping 192.168.30.10"), /Reply from 192\.168\.30\.10/);
    assert.match(out(cut, "eastpc", "ping 192.168.10.10"), /Reply from 192\.168\.10\.10/);
  }
});

test("pings that were never run do not count, and a half finished network is not done", () => {
  const state = refbw(passive(ids(fixArea(fixMtu(fresh())))));
  assert.ok(!done(state).includes("reach"));
  assert.ok(done(state).includes("failover"));
  assert.ok(!done(fixMtu(fresh())).includes("failover"));
});

test("the running configuration shows the OSPF settings, and work survives a save and reload", () => {
  const state = solved();
  const config = out(state, "east", "show running-config");
  assert.match(config, /router ospf 1\n router-id 192\.0\.2\.2\n auto-cost reference-bandwidth 10000\n network 10\.1\.1\.0 0\.0\.0\.3 area 0/);
  const loaded = parseBuilder(serializeBuilder(state))!;
  assert.deepEqual(done(loaded), project.tasks.map((task) => task.id));
  assert.match(out(loaded, "hq", "show ip ospf neighbor"), /192\.0\.2\.2/);
  const broken = parseBuilder(serializeBuilder(fresh()))!;
  assert.match(out(broken, "hq", "show ip ospf neighbor"), /EXSTART/);
});
