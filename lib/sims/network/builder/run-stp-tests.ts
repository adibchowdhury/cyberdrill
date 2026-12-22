import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { stopANetworkMeltdown as project } from "./projects/stop-a-network-meltdown";
import { errDisabledPorts, stormVlans, stpAnalysis } from "./stp";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL spanning tree project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(state, id, line).output;
const conf = (lines: string[]) => ["enable", "configure terminal", ...lines, "end"];

const CORE1 = conf(["spanning-tree mode rapid-pvst", "spanning-tree vlan 10 root primary", "interface fa0/1", "spanning-tree guard root", "interface gi0/2", "spanning-tree guard root"]);
const CORE2 = conf(["spanning-tree mode rapid-pvst", "spanning-tree vlan 10 root secondary", "interface fa0/1", "spanning-tree guard root", "interface gi0/2", "spanning-tree guard root"]);
const OLD = conf(["spanning-tree mode rapid-pvst"]);
const ACC3 = conf(["spanning-tree mode rapid-pvst", "spanning-tree vlan 10", "interface range fa0/1 - 8", "spanning-tree portfast", "spanning-tree bpduguard enable"]);
const PINGS: [string, string][] = [["off1", "ping 192.168.10.5"], ["store", "ping 192.168.10.5"], ["meet", "ping 192.168.10.5"]];

const solved = () => {
  let state = type(fresh(), "core1", CORE1);
  state = type(state, "core2", CORE2);
  state = type(state, "old", OLD);
  state = type(state, "acc3", ACC3);
  return PINGS.reduce((current, [id, line]) => runCommand(current, id, line).state, state);
};

test("the project is registered and its tasks use lessons 1 to 5", () => {
  assert.equal(findBuilderProject("network-engineering", "spanning-tree-protocol", "stop-a-network-meltdown"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
});

test("the office starts in a broadcast storm: nothing is done and nobody reaches the server", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  assert.deepEqual(stormVlans(state), [10]);
  assert.match(out(state, "off1", "ping 192.168.10.5"), /100% loss/);
  assert.match(out(state, "meet", "ping 192.168.10.5"), /100% loss/);
  assert.match(out(state, "acc3", "show processes cpu"), /98%/);
  assert.match(out(state, "acc3", "show logging"), /MACFLAP_NOTIF.*vlan 10.*Fa0\/7 and port Fa0\/8/);
  assert.match(out(state, "acc3", "show interfaces fa0/7"), /Received 48210377 broadcasts/);
  assert.match(out(state, "acc3", "show interfaces fa0/1"), /Received 1204 broadcasts/);
  assert.match(out(state, "core1", "show processes cpu"), /98%/);
});

test("spanning tree is off in VLAN 10 on SW-ACC-3 and the accidental root is the old switch", () => {
  const state = fresh();
  assert.match(out(state, "acc3", "show spanning-tree vlan 10"), /instance\(s\) for vlan 10 does not exist/);
  const core = out(state, "core1", "show spanning-tree vlan 10");
  assert.match(core, /Address\s+0004\.9a00\.1111/);
  assert.match(core, /Priority\s+32778/);
  assert.match(core, /Fa0\/1\s+Root FWD 19/);
  assert.match(out(state, "old", "show spanning-tree vlan 10"), /This bridge is the root/);
  assert.match(out(state, "acc3", "show spanning-tree summary"), /Spanning tree is disabled on: VLAN0010/);
});

test("a learner completing the project", () => {
  const state = solved();
  assert.deepEqual(done(state), project.tasks.map((task) => task.id));
  assert.deepEqual(stormVlans(state), []);
});

test("turning spanning tree back on blocks the second desk-switch cable, as the lessons describe", () => {
  const state = type(fresh(), "acc3", conf(["spanning-tree vlan 10"]));
  assert.deepEqual(stormVlans(state), []);
  assert.match(out(state, "off1", "ping 192.168.10.5"), /Reply from 192\.168\.10\.5/);
  assert.match(out(state, "meet", "ping 192.168.10.5"), /Reply from 192\.168\.10\.5/);
  const table = out(state, "acc3", "show spanning-tree vlan 10");
  assert.match(table, /Fa0\/7\s+Desg FWD 19\s+128\.7\s+P2p Edge/);
  assert.match(table, /Fa0\/8\s+Back BLK 19\s+128\.8\s+P2p Edge/);
  assert.match(table, /Gi0\/1\s+Root FWD 4/);
  assert.match(table, /Gi0\/2\s+Altn BLK 4/);
  // Still on the old switch as root: only the tasks that need a deliberate design are open.
  assert.deepEqual(done(state), ["storm", "why"]);
});

test("breaking the loop by unplugging the second cable also ends the storm, but does not fix the cause", () => {
  const state = fresh();
  const cable = state.cables.find((item) => item.a.port === "FastEthernet0/8" && item.a.device === "acc3")!;
  const next = { ...state, cables: state.cables.filter((item) => item.id !== cable.id) };
  assert.deepEqual(stormVlans(next), []);
  assert.deepEqual(done(next), ["storm"]);
  assert.match(out(next, "off1", "ping 192.168.10.5"), /Reply from/);
});

test("BPDU Guard shuts the port that hears a BPDU, and the log says why", () => {
  // With spanning tree off on SW-ACC-3 the switch floods the core's BPDUs to every VLAN 10 port, so every guarded port hears one.
  const flooded = type(fresh(), "acc3", conf(["interface range fa0/1 - 8", "spanning-tree portfast", "spanning-tree bpduguard enable"]));
  assert.equal(errDisabledPorts(flooded).size, 4);
  assert.deepEqual(stormVlans(flooded), []);
  // With spanning tree on, only the port that hears the switch's own BPDU through the desk switch is shut.
  const state = type(fresh(), "acc3", conf(["spanning-tree vlan 10", "interface range fa0/1 - 8", "spanning-tree portfast", "spanning-tree bpduguard enable"]));
  assert.deepEqual([...errDisabledPorts(state)], ["acc3|FastEthernet0/8"]);
  assert.deepEqual(stormVlans(state), []);
  assert.match(out(state, "acc3", "show interfaces status err-disabled"), /Fa0\/8\s+err-disabled\s+bpduguard/);
  assert.match(out(state, "acc3", "show interfaces status"), /Fa0\/8\s+err-disabled/);
  assert.match(out(state, "acc3", "show logging"), /ERR_DISABLE: bpduguard error detected on Fa0\/8/);
  assert.match(out(state, "acc3", "show interfaces fa0/8"), /err-disabled/);
  assert.match(out(state, "meet", "ping 192.168.10.5"), /Reply from/);
  // Bouncing the port does not help while the cable still loops.
  const bounced = type(state, "acc3", conf(["interface fa0/8", "shutdown", "no shutdown"]));
  assert.deepEqual([...errDisabledPorts(bounced)], ["acc3|FastEthernet0/8"]);
  // Removing the cable lets the port come back.
  const cable = bounced.cables.find((item) => item.a.port === "FastEthernet0/8" && item.a.device === "acc3")!;
  assert.deepEqual([...errDisabledPorts({ ...bounced, cables: bounced.cables.filter((item) => item.id !== cable.id) })], []);
});

test("the root is chosen by priority, then MAC, and root primary and secondary use the lesson values", () => {
  let state = type(fresh(), "core1", conf(["spanning-tree vlan 10 root primary"]));
  assert.equal(state.devices.find((d) => d.id === "core1")!.stp!.priority!["10"], 24576);
  assert.match(out(state, "core1", "show spanning-tree vlan 10"), /This bridge is the root/);
  state = type(state, "core2", conf(["spanning-tree vlan 10 root secondary"]));
  assert.equal(state.devices.find((d) => d.id === "core2")!.stp!.priority!["10"], 28672);
  assert.match(out(state, "core2", "show spanning-tree vlan 10"), /Root FWD 4\s/);
  // Equal priorities: the lowest MAC wins (CORE1 over CORE2).
  const equal = type(type(fresh(), "core1", conf(["spanning-tree vlan 10 priority 4096"])), "core2", conf(["spanning-tree vlan 10 priority 4096"]));
  assert.ok(stpAnalysis(equal, 10).bridges.get("core1")!.isRoot);
  // Priority steps of 4096 only.
  const bad = runCommand(type(fresh(), "core1", ["enable", "configure terminal"]), "core1", "spanning-tree vlan 10 priority 5000");
  assert.match(bad.output, /increments of 4096/);
  assert.equal(bad.state.devices.find((d) => d.id === "core1")!.stp, undefined);
  // The same low priority on every switch brings the election back to MAC addresses.
  let all = fresh();
  for (const id of ["core1", "core2", "old", "acc3"]) all = type(all, id, conf(["spanning-tree vlan 10 priority 4096"]));
  assert.ok(stpAnalysis(all, 10).bridges.get("old")!.isRoot);
  assert.ok(!done(all).includes("root"));
  // Setting only the primary is not enough: there must be a backup root below everything else.
  assert.ok(!done(type(fresh(), "core1", conf(["spanning-tree vlan 10 root primary"]))).includes("root"));
});

test("the mistakes the lessons warn about are not accepted", () => {
  const good = solved();
  // Root Guard before the root is chosen blocks the legitimate path to the old root.
  const early = type(type(fresh(), "core1", conf(["interface fa0/1", "spanning-tree guard root"])), "acc3", conf(["spanning-tree vlan 10"]));
  assert.match(out(early, "core1", "show spanning-tree inconsistentports"), /VLAN0010\s+Root Inconsistent\s+Fa0\/1/);
  assert.match(out(early, "core1", "show spanning-tree vlan 10"), /Fa0\/1\s+Desg BKN/);
  assert.ok(!done(early).includes("guard"));
  // Root Guard on the core link itself, or on the wrong side, does not count.
  assert.ok(!done(type(good, "core1", conf(["interface gi0/1", "spanning-tree guard root"]))).includes("guard"));
  assert.ok(!done(type(good, "core2", conf(["interface fa0/1", "no spanning-tree guard"]))).includes("guard"));
  // PortFast without BPDU Guard, or on a trunk, does not count.
  assert.ok(!done(type(good, "acc3", conf(["interface fa0/7", "spanning-tree bpduguard disable"]))).includes("edge"));
  assert.ok(!done(type(good, "acc3", conf(["interface gi0/1", "spanning-tree portfast"]))).includes("edge"));
  assert.ok(!done(type(good, "acc3", conf(["interface fa0/3", "no spanning-tree portfast"]))).includes("edge"));
  // The global defaults count for access ports, not for trunks.
  const defaults = type(fresh(), "acc3", conf(["spanning-tree portfast default", "spanning-tree portfast bpduguard default"]));
  assert.ok(done(solvedWith(defaults)).includes("edge"));
  // Mixed modes.
  assert.ok(!done(type(good, "old", conf(["spanning-tree mode pvst"]))).includes("rapid"));
  // Spanning tree off again.
  assert.ok(!done(type(good, "acc3", conf(["no spanning-tree vlan 10"]))).includes("why"));
  // Proof from before the change, or voided by a later one, does not count.
  const early2 = PINGS.reduce((current, [id, line]) => runCommand(current, id, line).state, fresh());
  assert.ok(!done(early2).includes("proof"));
  assert.ok(!done(type(good, "core2", conf(["interface fa0/2", "shutdown"]))).includes("proof"));
});

function solvedWith(state: BuilderState) {
  let next = type(state, "core1", CORE1);
  next = type(next, "core2", CORE2);
  next = type(next, "old", OLD);
  next = type(next, "acc3", conf(["spanning-tree mode rapid-pvst", "spanning-tree vlan 10"]));
  return PINGS.reduce((current, [id, line]) => runCommand(current, id, line).state, next);
}

test("a redundant link between two switches is blocked, and failover follows the cabling", () => {
  const state = type(solved(), "acc3", conf([]));
  const table = out(state, "acc3", "show spanning-tree vlan 10");
  assert.match(table, /Gi0\/1\s+Root FWD 4/);
  assert.match(table, /Gi0\/2\s+Altn BLK 4/);
  // Unplug the root port's cable: the alternate port takes over and traffic keeps flowing.
  const cable = state.cables.find((item) => item.a.device === "core1" && item.a.port === "GigabitEthernet0/2")!;
  const broken = { ...state, cables: state.cables.filter((item) => item.id !== cable.id) };
  assert.match(out(broken, "acc3", "show spanning-tree vlan 10"), /Gi0\/2\s+Root FWD 4/);
  assert.match(out(broken, "off1", "ping 192.168.10.5"), /Reply from/);
});

test("the spanning tree commands report the configuration", () => {
  const state = solved();
  assert.match(out(state, "core1", "show spanning-tree summary"), /Switch is in rapid-pvst mode[\s\S]*Root bridge for: VLAN0001, VLAN0010/);
  const config = out(state, "acc3", "show running-config");
  assert.match(config, /spanning-tree mode rapid-pvst/);
  assert.match(config, / spanning-tree portfast/);
  assert.match(config, / spanning-tree bpduguard enable/);
  assert.match(out(state, "core1", "show running-config"), /spanning-tree vlan 10 priority 24576/);
  assert.match(out(state, "core1", "show running-config"), / spanning-tree guard root/);
  assert.match(out(type(fresh(), "acc3", ["enable", "configure terminal", "interface fa0/1"]), "acc3", "spanning-tree portfast"), /Portfast has been configured on FastEthernet0\/1/);
  assert.match(out(fresh(), "desk", "show spanning-tree"), /unmanaged switch/);
  assert.match(out(fresh(), "off1", "ipconfig"), /192\.168\.10\.11/);
  assert.match(out(type(fresh(), "acc3", ["enable"]), "acc3", "show spanning-tree bogus"), /Invalid input/);
  const cost = type(fresh(), "acc3", conf(["spanning-tree vlan 10", "interface gi0/2", "spanning-tree vlan 10 cost 2"]));
  assert.match(out(cost, "acc3", "show spanning-tree vlan 10"), /Gi0\/2\s+Root FWD 2/);
});

test("two switches joined by two cables do not loop once spanning tree runs", () => {
  const state = createBuilder("two", [
    { id: "a", kind: "switch", name: "A", x: 20, y: 30, vlans: { "10": "X" } },
    { id: "b", kind: "switch", name: "B", x: 60, y: 30, vlans: { "10": "X" } },
    { id: "p", kind: "pc", name: "P", x: 20, y: 80, ifaces: { Ethernet0: { ip: "10.0.0.1", mask: "255.255.255.0" } } },
    { id: "q", kind: "pc", name: "Q", x: 60, y: 80, ifaces: { Ethernet0: { ip: "10.0.0.2", mask: "255.255.255.0" } } },
  ], [
    { type: "crossover", a: ["a", "FastEthernet0/1"], b: ["b", "FastEthernet0/1"] },
    { type: "crossover", a: ["a", "FastEthernet0/2"], b: ["b", "FastEthernet0/2"] },
    { type: "straight", a: ["a", "FastEthernet0/3"], b: ["p", "Ethernet0"] },
    { type: "straight", a: ["b", "FastEthernet0/3"], b: ["q", "Ethernet0"] },
  ]);
  const withVlan = type(type(state, "a", conf(["interface range fa0/1 - 3", "switchport mode access", "switchport access vlan 10"])), "b", conf(["interface range fa0/1 - 3", "switchport mode access", "switchport access vlan 10"]));
  assert.deepEqual(stormVlans(withVlan), []);
  assert.match(out(withVlan, "p", "ping 10.0.0.2"), /Reply from 10\.0\.0\.2/);
  // With spanning tree off on both, the same cabling is a storm.
  const off = type(type(withVlan, "a", conf(["no spanning-tree vlan 10"])), "b", conf(["no spanning-tree vlan 10"]));
  assert.deepEqual(stormVlans(off), [10]);
  assert.match(out(off, "p", "ping 10.0.0.2"), /100% loss/);
});

test("the work survives a save and reload", () => {
  const state = solved();
  const loaded = parseBuilder(serializeBuilder(state));
  assert.ok(loaded);
  assert.deepEqual(done(loaded!), project.tasks.map((task) => task.id));
  assert.equal(loaded!.devices.find((device) => device.id === "acc3")!.stp!.mode, "rapid-pvst");
  const half = parseBuilder(serializeBuilder(fresh()));
  assert.deepEqual(stormVlans(half!), [10]);
});

console.log("spanning tree project tests passed");
