import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { connectSwitchesAcrossFloors as project } from "./projects/connect-switches-across-floors";
import { formatVlanList, parseVlanList } from "./vlanlist";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL trunk project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(state, id, line).output;
const ping = (state: BuilderState, id: string, target: string) => runCommand(state, id, `ping ${target}`).state;

const FS = "10.10.10.30";
const UP = (extra: string[]) => ["enable", "configure terminal", ...extra, "end"];

const F1_FIX = UP([
  "vlan 999",
  "name NATIVE-UNUSED",
  "interface gi0/1",
  "switchport trunk native vlan 999",
  "switchport trunk allowed vlan 10,20,99",
  "interface gi0/2",
  "switchport mode trunk",
  "switchport nonegotiate",
  "switchport trunk native vlan 999",
  "switchport trunk allowed vlan 10,20,99",
]);
const F2_FIX = UP([
  "vlan 10",
  "name FINANCE",
  "vlan 20",
  "name STAFF",
  "vlan 99",
  "name MGMT",
  "vlan 999",
  "name NATIVE-UNUSED",
  "interface gi0/1",
  "switchport mode trunk",
  "switchport nonegotiate",
  "switchport trunk native vlan 999",
  "switchport trunk allowed vlan 10,20,99",
  "interface fa0/1",
  "switchport mode access",
  "switchport access vlan 10",
  "interface fa0/2",
  "switchport mode access",
  "switchport access vlan 20",
]);
const F3_FIX = UP(["interface gi0/1", "switchport trunk allowed vlan add 10"]);
const PINGS: [string, string][] = [
  ["fin3", FS],
  ["fin2", FS],
  ["stf3", "10.10.20.11"],
  ["stf2", "10.10.20.11"],
];

const configured = () => type(type(type(fresh(), "sw1", F1_FIX), "sw2", F2_FIX), "sw3", F3_FIX);
const solved = () => PINGS.reduce((state, [id, target]) => ping(state, id, target), configured());

test("the project is registered and its tasks use lessons 1 to 5", () => {
  assert.equal(findBuilderProject("network-engineering", "trunking", "connect-switches-across-floors"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
});

test("VLAN lists parse and print like the switch", () => {
  assert.deepEqual(parseVlanList("10,20-22,99"), [10, 20, 21, 22, 99]);
  assert.equal(formatVlanList([10, 20, 21, 22, 99]), "10,20-22,99");
  assert.equal(parseVlanList("0"), null);
  assert.equal(parseVlanList("4095"), null);
  assert.equal(parseVlanList("20-10"), null);
  assert.equal(formatVlanList([]), "none");
});

test("the network starts as the ticket describes: floor 3 Staff works, Finance and floor 2 do not", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  assert.match(out(state, "stf3", "ping 10.10.20.11"), /Reply from 10\.10\.20\.11/);
  assert.match(out(state, "fin3", `ping ${FS}`), /100% loss/);
  assert.match(out(state, "stf2", "ping 10.10.20.11"), /100% loss/);
  assert.match(out(state, "fin1", `ping ${FS}`), /Reply from/);
});

test("show interfaces trunk and show logging expose the faults", () => {
  const state = fresh();
  const trunk = out(state, "sw3", "enable") + out(type(state, "sw3", ["enable"]), "sw3", "show interfaces trunk");
  assert.match(trunk, /Gi0\/1\s+on\s+802\.1q\s+trunking\s+999/);
  assert.match(trunk, /Vlans allowed on trunk\s*\nGi0\/1\s+20,99/);
  const f1 = type(state, "sw1", ["enable"]);
  assert.match(out(f1, "sw1", "show interfaces trunk"), /Gi0\/1\s+on\s+802\.1q\s+trunking\s+1\b/);
  assert.match(out(f1, "sw1", "show interfaces trunk"), /1-4094/);
  assert.doesNotMatch(out(f1, "sw1", "show interfaces trunk"), /Gi0\/2/);
  assert.match(out(f1, "sw1", "show logging"), /%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0\/1 \(1\), with SW-F3 GigabitEthernet0\/1 \(999\)\./);
  const sp = out(f1, "sw1", "show interfaces gi0/2 switchport");
  assert.match(sp, /Administrative Mode: dynamic auto/);
  assert.match(sp, /Operational Mode: static access/);
});

test("a learner completing the project", () => {
  const state = solved();
  assert.deepEqual(done(state), project.tasks.map((task) => task.id));
  const f1 = type(state, "sw1", ["enable"]);
  assert.doesNotMatch(out(f1, "sw1", "show logging"), /NATIVE_VLAN_MISMATCH/);
  const trunk = out(f1, "sw1", "show interfaces trunk");
  assert.match(trunk, /Gi0\/2\s+on\s+802\.1q\s+trunking\s+999/);
  assert.match(trunk, /Gi0\/1\s+10,20,99/);
  const config = out(f1, "sw1", "show running-config");
  assert.match(config, /switchport trunk allowed vlan 10,20,99/);
  assert.match(config, /switchport trunk native vlan 999/);
  assert.match(config, /switchport nonegotiate/);
  assert.match(out(f1, "sw1", "show vlan brief"), /10\s+FINANCE\s+active\s+Fa0\/1, Fa0\/2/);
});

test("the mistakes the lessons warn about are not accepted", () => {
  // allowed vlan 10 without add replaces the list: Staff and management stop crossing the trunk.
  const replaced = type(type(type(fresh(), "sw1", F1_FIX), "sw2", F2_FIX), "sw3", UP(["interface gi0/1", "switchport trunk allowed vlan 10"]));
  const state = PINGS.reduce((current, [id, target]) => ping(current, id, target), replaced);
  assert.ok(!done(state).includes("finance3"));
  assert.ok(!done(state).includes("prove"));
  assert.match(out(state, "stf3", "ping 10.10.20.11"), /100% loss/);
  // Only one end of floor 2 set to trunk: dynamic auto against a trunk still negotiates, but nonegotiate on the trunk end does not.
  const oneEnd = type(fresh(), "sw1", UP(["interface gi0/2", "switchport mode trunk", "switchport nonegotiate"]));
  assert.ok(!done(oneEnd).includes("floor2"));
  // Two dynamic auto ends never become a trunk, which is why floor 2 was cut off.
  assert.match(out(type(fresh(), "sw2", ["enable"]), "sw2", "show interfaces trunk"), /^$/);
  // Two dynamic ends where one is desirable do negotiate.
  const desirable = type(fresh(), "sw1", UP(["interface gi0/2", "switchport mode dynamic desirable"]));
  assert.match(out(type(desirable, "sw2", ["enable"]), "sw2", "show interfaces trunk"), /Gi0\/1\s+auto\s+n-802\.1q\s+trunking/);
  assert.ok(!done(desirable).includes("floor2"));
  // nonegotiate is refused on a dynamic port.
  assert.match(out(type(fresh(), "sw1", UP(["interface gi0/2"]).slice(0, 3)), "sw1", "switchport nonegotiate"), /Conflict between 'nonegotiate' and 'dynamic'/);
  // Native VLAN changed on one end only leaves the mismatch.
  const native = type(fresh(), "sw1", UP(["interface gi0/1", "switchport trunk native vlan 999"]));
  assert.ok(!done(native).includes("native"));
  assert.doesNotMatch(out(type(native, "sw1", ["enable"]), "sw1", "show logging"), /MISMATCH/);
  // VLANs missing on SW-F2 keep Finance on floor 2 off the trunk even though the trunk is up.
  const noVlans = type(type(fresh(), "sw1", F1_FIX), "sw2", UP(["interface gi0/1", "switchport mode trunk", "switchport nonegotiate", "switchport trunk native vlan 999", "switchport trunk allowed vlan 10,20,99"]));
  assert.ok(!done(noVlans).includes("vlans2"));
  assert.match(out(noVlans, "fin2", `ping ${FS}`), /100% loss/);
  // Leaving every trunk on all VLANs does not meet the limit.
  const unlimited = type(configured(), "sw1", UP(["interface gi0/1", "no switchport trunk allowed vlan"]));
  assert.ok(!done(unlimited).includes("limit"));
  // Desk ports left dynamic.
  const dynamic = type(configured(), "sw2", UP(["interface fa0/1", "switchport mode dynamic auto"]));
  assert.ok(!done(dynamic).includes("negotiation"));
  // Ping proof taken before the fix, or voided by a later change, does not count.
  const early = PINGS.reduce((current, [id, target]) => ping(current, id, target), fresh());
  assert.ok(!done(early).includes("prove"));
  const voided = type(solved(), "sw3", UP(["interface gi0/1", "switchport trunk allowed vlan remove 10"]));
  assert.ok(!done(voided).includes("prove"));
  assert.ok(!done(voided).includes("finance3"));
});

test("allowed vlan add, remove, except and all behave like the real commands", () => {
  const f3 = (lines: string[]) => type(fresh(), "sw3", UP(["interface gi0/1", ...lines]));
  assert.equal(f3(["switchport trunk allowed vlan add 10,30"]).devices.find((d) => d.id === "sw3")!.ifaces["GigabitEthernet0/1"].allowed, "10,20,30,99");
  assert.equal(f3(["switchport trunk allowed vlan remove 20"]).devices.find((d) => d.id === "sw3")!.ifaces["GigabitEthernet0/1"].allowed, "99");
  assert.equal(f3(["switchport trunk allowed vlan except 20-30"]).devices.find((d) => d.id === "sw3")!.ifaces["GigabitEthernet0/1"].allowed, "1-19,31-4094");
  assert.equal(f3(["switchport trunk allowed vlan all"]).devices.find((d) => d.id === "sw3")!.ifaces["GigabitEthernet0/1"].allowed, undefined);
  assert.equal(f3(["switchport trunk allowed vlan none"]).devices.find((d) => d.id === "sw3")!.ifaces["GigabitEthernet0/1"].allowed, "none");
  assert.match(out(type(fresh(), "sw3", ["enable", "configure terminal", "interface gi0/1"]), "sw3", "switchport trunk allowed vlan 5000"), /Invalid input/);
  assert.match(out(type(fresh(), "sw3", ["enable", "configure terminal", "interface gi0/1"]), "sw3", "switchport trunk encapsulation dot1q"), /Invalid input/);
});

test("the work survives a save and reload", () => {
  const state = solved();
  const loaded = parseBuilder(serializeBuilder(state));
  assert.ok(loaded);
  assert.deepEqual(done(loaded!), project.tasks.map((task) => task.id));
  const sw1 = loaded!.devices.find((device) => device.id === "sw1")!;
  assert.equal(sw1.ifaces["GigabitEthernet0/1"].native, 999);
  assert.equal(sw1.ifaces["GigabitEthernet0/1"].allowed, "10,20,99");
});
