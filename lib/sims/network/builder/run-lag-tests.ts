import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { doubleTheUplinkCapacity as project } from "./projects/double-the-uplink-capacity";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL link aggregation project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(state, id, line).output;
const priv = (state: BuilderState, id: string) => type(state, id, ["enable"]);
const UP = (extra: string[]) => ["enable", "configure terminal", ...extra, "end"];
const ping = (state: BuilderState, id: string, target: string) => runCommand(state, id, `ping ${target}`).state;

const CORE_BUNDLE = UP(["interface range gi0/1 - 2", "channel-group 1 mode active", "interface fa0/8", "no channel-group"]);
const ACC_SLOW = UP(["interface fa0/8", "no channel-group"]);
const CORE_TRUNK = UP(["interface port-channel 1", "switchport mode trunk", "switchport trunk allowed vlan 20,30"]);
const HASH = UP(["port-channel load-balance src-dst-ip"]);
const TESTS = ["enable", "test etherchannel load-balance interface port-channel 1 ip 10.20.0.50 10.20.0.60", "test etherchannel load-balance interface port-channel 1 ip 10.20.0.21 10.20.0.60"];
const PINGS: [string, string][] = [
  ["backup", "10.20.0.60"],
  ["pcf2", "10.20.0.60"],
  ["admin2", "10.30.0.31"],
];

const built = () => {
  let state = type(type(fresh(), "core1", [...CORE_BUNDLE, ...CORE_TRUNK, ...HASH]), "acc2", [...ACC_SLOW, ...HASH]);
  state = type(state, "acc2", TESTS);
  return state;
};
const solved = () => PINGS.reduce((state, [id, target]) => ping(state, id, target), built());

test("the project is registered and its tasks use lessons 1 to 6", () => {
  assert.equal(findBuilderProject("network-engineering", "link-aggregation", "double-the-uplink-capacity"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 6, task.id);
});

test("the network starts as the ticket describes: slow but working, with no bundle", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  assert.match(out(state, "backup", "ping 10.20.0.60"), /Reply from 10\.20\.0\.60/);
  const summary = out(priv(state, "acc2"), "acc2", "show etherchannel summary");
  assert.match(summary, /Po1\(SD\)/);
  assert.match(summary, /Fa0\/8\(I\)\s+Gi0\/1\(I\)\s+Gi0\/2\(I\)/);
  assert.match(out(priv(state, "acc2"), "acc2", "show etherchannel load-balance"), /dst-mac/);
});

test("active against on does not bundle; the show commands say why", () => {
  const detail = out(priv(fresh(), "acc2"), "acc2", "show etherchannel 1 port-channel");
  assert.match(detail, /mode active here does not match mode on at the other end/);
  assert.match(out(priv(fresh(), "acc2"), "acc2", "show logging"), /EC-5-L3DONTBNDL2/);
});

test("fixing the mode bundles two gigabit members and suspends the Fast Ethernet one, with the log naming the speeds", () => {
  const state = type(fresh(), "core1", UP(["interface range gi0/1 - 2", "channel-group 1 mode active", "interface fa0/8", "channel-group 1 mode active"]));
  const summary = out(priv(state, "acc2"), "acc2", "show etherchannel summary");
  assert.match(summary, /Po1\(SU\)\s+LACP\s+Fa0\/8\(s\)\s+Gi0\/1\(P\)\s+Gi0\/2\(P\)/);
  assert.match(out(priv(state, "acc2"), "acc2", "show logging"), /%EC-5-CANNOT_BUNDLE2: Fa0\/8 is not compatible with Gi0\/1 and will be suspended \(speed of Fa0\/8 is 100M, Gi0\/1 is 1000M\)/);
  assert.match(out(priv(state, "core1"), "core1", "show lacp neighbor"), /Gi0\/1\s+SA/);
  assert.match(out(priv(state, "acc2"), "acc2", "show etherchannel 1 port-channel"), /Bandwidth = 2000 Mb\/s/);
  // The bundle uses CORE-1's Port-channel1, which is still an access port: VLAN 20 no longer crosses.
  assert.match(out(state, "backup", "ping 10.20.0.60"), /100% loss/);
  assert.ok(!done(state).includes("trunk"));
});

test("passive against passive and a second switch as partner do not bundle", () => {
  const passive = type(type(fresh(), "core1", CORE_BUNDLE), "acc2", UP(["interface range gi0/1 - 2", "channel-group 1 mode passive"]));
  const core = type(passive, "core1", UP(["interface range gi0/1 - 2", "channel-group 1 mode passive"]));
  assert.match(out(priv(core, "acc2"), "acc2", "show etherchannel summary"), /Gi0\/1\(I\)\s+Gi0\/2\(I\)/);
  assert.ok(!done(core).includes("lacp"));
  // active/passive does bundle.
  assert.match(out(priv(passive, "acc2"), "acc2", "show etherchannel summary"), /Gi0\/1\(P\)\s+Gi0\/2\(P\)/);
  // Both ends static (on) bundle but are not LACP, so the task does not accept it.
  const on = type(type(fresh(), "acc2", UP(["interface range gi0/1 - 2", "channel-group 1 mode on"])), "core1", CORE_BUNDLE.slice(0, 0).concat(UP(["interface range gi0/1 - 2", "channel-group 1 mode on"])));
  assert.match(out(priv(on, "acc2"), "acc2", "show etherchannel summary"), /Gi0\/1\(P\)\s+Gi0\/2\(P\)/);
  assert.ok(!done(on).includes("lacp"));
});

test("a member cabled to a different switch is suspended", () => {
  const state = fresh();
  const moved = { ...state, devices: [...state.devices, { ...state.devices.find((d) => d.id === "core1")!, id: "core2", name: "CORE-2" }], cables: state.cables.map((cable) => (cable.a.port === "GigabitEthernet0/2" && cable.a.device === "acc2" ? { ...cable, b: { device: "core2", port: "GigabitEthernet0/2" } } : cable)) };
  const fixed = type(moved, "core2", UP(["interface gi0/2", "channel-group 1 mode active"]));
  const both = type(fixed, "core1", CORE_BUNDLE);
  const summary = out(priv(both, "acc2"), "acc2", "show etherchannel summary");
  assert.match(summary, /Gi0\/1\(P\)\s+Gi0\/2\(s\)/);
  assert.match(out(priv(both, "acc2"), "acc2", "show etherchannel 1 port-channel"), /goes to CORE-2, not CORE-1/);
});

test("the hash: dst-mac needs the mac keyword, src-dst-ip needs ip, and different flows pick different members", () => {
  const state = built();
  assert.match(out(priv(fresh(), "acc2"), "acc2", "test etherchannel load-balance interface port-channel 1 ip 10.20.0.50 10.20.0.60"), /Port-channel1 has no bundled members|hashes MAC addresses/);
  const bundle = type(fresh(), "core1", CORE_BUNDLE);
  assert.match(out(priv(bundle, "acc2"), "acc2", "test etherchannel load-balance interface port-channel 1 ip 10.20.0.50 10.20.0.60"), /hashes MAC addresses/);
  assert.match(out(priv(bundle, "acc2"), "acc2", "test etherchannel load-balance interface port-channel 1 mac 0000.0000.0050 0000.0000.0060"), /Would select Gi0\/\d of Po1/);
  assert.match(out(priv(state, "acc2"), "acc2", "test etherchannel load-balance interface port-channel 1 ip 10.20.0.50 10.20.0.60"), /Would select Gi0\/1 of Po1/);
  assert.match(out(priv(state, "acc2"), "acc2", "test etherchannel load-balance interface port-channel 1 ip 10.20.0.21 10.20.0.60"), /Would select Gi0\/2 of Po1/);
  // The same flow always takes the same link.
  assert.equal(out(priv(state, "acc2"), "acc2", "test etherchannel load-balance interface port-channel 1 ip 10.20.0.50 10.20.0.60"), out(priv(state, "acc2"), "acc2", "test etherchannel load-balance interface port-channel 1 ip 10.20.0.50 10.20.0.60"));
  assert.match(out(priv(state, "acc2"), "acc2", "show etherchannel load-balance"), /src-dst-ip/);
  assert.match(out(type(fresh(), "acc2", UP(["interface gi0/1"])), "acc2", "port-channel load-balance src-dst-ip"), /Invalid input|Incomplete/);
});

test("a learner completing the project", () => {
  const state = solved();
  assert.deepEqual(done(state), project.tasks.map((task) => task.id));
  const summary = out(priv(state, "acc2"), "acc2", "show etherchannel summary");
  assert.match(summary, /Po1\(SU\)\s+LACP\s+Gi0\/1\(P\)\s+Gi0\/2\(P\)/);
  assert.doesNotMatch(summary, /Fa0\/8/);
  assert.match(out(priv(state, "acc2"), "acc2", "show running-config"), /channel-group 1 mode active/);
  assert.match(out(priv(state, "core1"), "core1", "show running-config"), /interface Port-channel1\n switchport mode trunk\n switchport trunk allowed vlan 20,30/);
  assert.match(out(state, "admin2", "ping 10.30.0.31"), /Reply from 10\.30\.0\.31/);
});

test("losing one cable keeps the network up; losing both does not", () => {
  const state = solved();
  const cable = (port: string) => state.cables.find((item) => item.a.device === "acc2" && item.a.port === port)!;
  const one = { ...state, cables: state.cables.filter((item) => item.id !== cable("GigabitEthernet0/1").id) };
  assert.match(out(one, "backup", "ping 10.20.0.60"), /Reply from/);
  assert.match(out(priv(one, "acc2"), "acc2", "show etherchannel summary"), /Po1\(SU\).*Gi0\/1\(D\)\s+Gi0\/2\(P\)/);
  // Fa0/8 is still a plain trunk after leaving the group, so it carries VLANs 20 and 30 at 100 Mb/s.
  const two = { ...one, cables: one.cables.filter((item) => item.id !== cable("GigabitEthernet0/2").id) };
  assert.match(out(two, "backup", "ping 10.20.0.60"), /Reply from/);
  const none = { ...two, cables: two.cables.filter((item) => item.id !== cable("FastEthernet0/8").id) };
  assert.match(out(none, "backup", "ping 10.20.0.60"), /100% loss/);
  assert.match(out(priv(none, "acc2"), "acc2", "show etherchannel summary"), /Po1\(SD\)/);
});

test("the mistakes the lessons warn about are not accepted", () => {
  // Trunk configured on the members, not on the Port-channel: the bundle still follows the access Port-channel.
  const members = type(type(fresh(), "core1", [...CORE_BUNDLE, ...UP(["interface range gi0/1 - 2", "switchport mode trunk", "switchport trunk allowed vlan 20,30"])]), "acc2", ACC_SLOW);
  assert.ok(!done(members).includes("trunk"));
  const noFa8 = { ...members, cables: members.cables.filter((item) => item.a.port !== "FastEthernet0/8") };
  assert.match(out(noFa8, "backup", "ping 10.20.0.60"), /100% loss/);
  // Allowed VLAN lists that differ at the two ends do not count.
  const mismatch = type(solved(), "core1", UP(["interface port-channel 1", "switchport trunk allowed vlan 20"]));
  assert.ok(!done(mismatch).includes("trunk"));
  assert.ok(!done(mismatch).includes("prove"));
  // Leaving Fa0/8 in the group on one switch is not enough.
  const oneSide = type(type(fresh(), "core1", [...CORE_BUNDLE, ...CORE_TRUNK]), "acc2", []);
  assert.ok(!done(oneSide).includes("slow-port"));
  // A speed override cannot exceed the port's own speed.
  assert.match(out(type(fresh(), "acc2", UP(["interface fa0/8"]).slice(0, 3)), "acc2", "speed 1000"), /Invalid input/);
  // Hash set on one switch only.
  const half = type(built(), "core1", UP(["port-channel load-balance dst-mac"]));
  assert.ok(!done(half).includes("hash"));
  // A flow test taken under the old method, or never run, does not count.
  assert.ok(!done(type(type(fresh(), "core1", [...CORE_BUNDLE, ...CORE_TRUNK, ...HASH]), "acc2", [...ACC_SLOW])).includes("flows"));
  const oldMethod = type(type(fresh(), "core1", [...CORE_BUNDLE, ...CORE_TRUNK]), "acc2", [...ACC_SLOW, "enable", "test etherchannel load-balance interface port-channel 1 mac 0000.0000.0050 0000.0000.0060"]);
  assert.ok(!done(oldMethod).includes("flows"));
  // Two flows that pick the same member do not prove the spread.
  const same = type(built(), "acc2", ["enable"]);
  const onlyBackup = { ...same, probes: (same.probes ?? []).filter((item) => item.includes("|10.20.0.50|")) };
  assert.ok(!done(onlyBackup).includes("flows"));
  // Pings taken before the fix, or voided by a later change, do not count.
  const early = PINGS.reduce((state, [id, target]) => ping(state, id, target), fresh());
  assert.ok(!done(early).includes("prove"));
  const voided = type(solved(), "core1", UP(["interface range gi0/1 - 2", "shutdown"]));
  assert.ok(!done(voided).includes("prove"));
  assert.ok(!done(voided).includes("lacp"));
  // A bundle with one member cannot survive losing it.
  const single = type(solved(), "core1", UP(["interface gi0/2", "no channel-group"]));
  assert.ok(!done(single).includes("failover"));
});

test("a bundle is one link to spanning tree: no member is blocked and no storm", () => {
  const state = solved();
  assert.doesNotMatch(out(priv(state, "acc2"), "acc2", "show spanning-tree vlan 20"), /BLK|Altn/);
  assert.match(out(state, "pcf2", "ping 10.20.0.60"), /Reply from/);
  // Before the fix three parallel trunks leave two blocked, as they would on real switches.
  assert.match(out(priv(fresh(), "core1"), "core1", "show spanning-tree vlan 20"), /Altn|BLK/);
});

test("the work survives a save and reload", () => {
  const state = solved();
  const loaded = parseBuilder(serializeBuilder(state));
  assert.ok(loaded);
  assert.deepEqual(done(loaded!), project.tasks.map((task) => task.id));
  const core = loaded!.devices.find((device) => device.id === "core1")!;
  assert.equal(core.ifaces["GigabitEthernet0/1"].channel?.mode, "active");
  assert.equal(core.lag?.loadBalance, "src-dst-ip");
  assert.equal(core.ifaces["Port-channel1"].mode, "trunk");
});
