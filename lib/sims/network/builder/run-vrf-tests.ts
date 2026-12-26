import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { acquiredCompanyOverlapsOur102000 as project } from "./projects/acquired-company-overlaps-our-10-20-0-0-16";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL VRF project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(state, id, line).output;
const CFG = (lines: string[]) => ["enable", "configure terminal", ...lines, "end"];
const ping = (state: BuilderState, id: string, target: string) => runCommand(state, id, `ping ${target}`).state;
const pingVrf = (state: BuilderState, vrf: string, target: string) => runCommand(state, "hqr1", `ping vrf ${vrf} ${target}`).state;

const VRFS = CFG(["vrf definition HQ", "address-family ipv4", "exit-address-family", "exit", "vrf definition ACQ", "exit", "vrf definition MGMT"]);
const HQ = CFG(["interface gi0/1", "vrf forwarding HQ", "ip address 10.20.1.1 255.255.255.0"]);
const ACQ = CFG(["interface gi0/2", "vrf forwarding ACQ", "ip address 10.20.1.1 255.255.255.0", "no shutdown"]);
const MGMT = CFG(["interface gi0/0", "vrf forwarding MGMT", "ip address 198.51.100.10 255.255.255.0"]);
const LEAK = CFG(["ip route vrf ACQ 192.0.2.53 255.255.255.255 10.255.0.2 global", "ip route 10.20.1.0 255.255.255.0 GigabitEthernet0/2 10.20.1.10"]);

const built = () => type(type(type(type(fresh(), "hqr1", VRFS), "hqr1", HQ), "hqr1", ACQ), "hqr1", MGMT);
const solved = () => {
  let state = type(built(), "hqr1", LEAK);
  state = ping(ping(state, "hqpc", "10.20.1.1"), "acqpc", "10.20.1.1");
  state = pingVrf(pingVrf(pingVrf(state, "MGMT", "198.51.100.50"), "HQ", "10.20.1.10"), "ACQ", "10.20.1.10");
  for (const [id, target] of [["acqpc", "192.0.2.53"], ["acqpc", "203.0.113.20"], ["hqpc", "192.0.2.53"], ["hqpc", "203.0.113.20"]]) state = ping(state, id, target);
  return state;
};

test("the project is registered and its tasks use lessons 1 to 5", () => {
  assert.equal(findBuilderProject("network-engineering", "vrfs-and-path-isolation", "connect-an-acquired-company-with-overlapping-addresses"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
});

test("as Tomas left it, nothing is done and a plain ping from the router finds nothing in the VRF tables", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  assert.match(out(type(state, "hqr1", ["enable"]), "hqr1", "show vrf"), /^$/);
  assert.match(out(type(state, "hqr1", ["enable"]), "hqr1", "ping vrf ACQ 10.20.1.10"), /VRF ACQ not configured/);
});

test("the VRFs show in show vrf and the running config", () => {
  const state = type(built(), "hqr1", ["enable"]);
  const shown = out(state, "hqr1", "show vrf");
  for (const name of ["HQ", "ACQ", "MGMT"]) assert.match(shown, new RegExp(`^  ${name}\\s`, "m"));
  assert.match(out(state, "hqr1", "show ip vrf interfaces"), /Gi0\/1\s+10\.20\.1\.1\s+HQ\s+up/);
  assert.match(out(state, "hqr1", "show ip vrf interfaces"), /Gi0\/2\s+10\.20\.1\.1\s+ACQ\s+up/);
  const config = out(state, "hqr1", "show running-config");
  assert.match(config, /vrf definition ACQ\n address-family ipv4/);
  assert.match(config, /interface GigabitEthernet0\/2\n vrf forwarding ACQ\n ip address 10\.20\.1\.1 255\.255\.255\.0/);
});

test("the same address lives in two tables, and the global table shows neither", () => {
  const state = type(built(), "hqr1", ["enable"]);
  assert.match(out(state, "hqr1", "show ip route vrf HQ"), /C\s+10\.20\.1\.0\/24 is directly connected, GigabitEthernet0\/1/);
  assert.match(out(state, "hqr1", "show ip route vrf ACQ"), /C\s+10\.20\.1\.0\/24 is directly connected, GigabitEthernet0\/2/);
  const global = out(state, "hqr1", "show ip route");
  assert.doesNotMatch(global, /10\.20\.1\.0/);
  assert.match(out(state, "hqr1", "show ip route vrf ACQ 10.20.1.10"), /Routing entry for 10\.20\.1\.0\/24/);
  assert.match(out(state, "hqr1", "show ip route vrf XYZ"), /not configured/);
  const after = pingVrf(pingVrf(state, "HQ", "10.20.1.10"), "ACQ", "10.20.1.10");
  assert.match(out(after, "hqr1", "ping vrf HQ 10.20.1.10"), /Success rate is 100 percent/);
  assert.match(out(after, "hqr1", "ping vrf ACQ 10.20.1.10 source 10.20.1.1"), /Success rate is 100 percent/);
  assert.match(out(after, "hqr1", "ping vrf ACQ 10.20.1.10 source 10.99.9.9"), /Invalid source/);
  assert.match(out(after, "hqr1", "ping 10.20.1.10"), /Success rate is 0 percent/);
});

test("applying the VRF after the address removes the address, as the lesson warns", () => {
  let state = type(type(fresh(), "hqr1", VRFS), "hqr1", ["enable", "configure terminal", "interface gi0/1"]);
  const result = runCommand(state, "hqr1", "vrf forwarding HQ");
  assert.match(result.output, /IPv4 disabled and address\(es\) removed due to enabling VRF HQ/);
  state = type(result.state, "hqr1", ["end", "enable"]);
  assert.match(out(state, "hqr1", "show ip vrf interfaces"), /Gi0\/1\s+unassigned\s+HQ/);
  assert.ok(!done(ping(state, "hqpc", "10.20.1.1")).includes("hq"));
  // Gi0/2 first needs no shutdown, or ACQ stays down.
  const shut = type(type(type(fresh(), "hqr1", VRFS), "hqr1", HQ), "hqr1", CFG(["interface gi0/2", "vrf forwarding ACQ", "ip address 10.20.1.1 255.255.255.0"]));
  assert.ok(!done(ping(shut, "acqpc", "10.20.1.1")).includes("acq"));
});

test("two interfaces of one table may not share a network, two tables may", () => {
  const start = type(type(fresh(), "hqr1", VRFS), "hqr1", ["enable", "configure terminal", "interface gi0/2"]);
  // Gi0/1 already holds 10.20.1.1/24 in the global table: a second address on that network is refused.
  assert.match(out(start, "hqr1", "ip address 10.20.1.1 255.255.255.0"), /10\.20\.1\.0 overlaps with GigabitEthernet0\/1/);
  const moved = type(start, "hqr1", ["vrf forwarding ACQ"]);
  assert.equal(out(moved, "hqr1", "ip address 10.20.1.1 255.255.255.0"), "");
});

test("the management interface answers only with the MGMT table", () => {
  const state = type(built(), "hqr1", ["enable"]);
  assert.match(out(state, "hqr1", "ping 198.51.100.50"), /Success rate is 0 percent/);
  const proved = pingVrf(state, "MGMT", "198.51.100.50");
  assert.match(out(proved, "hqr1", "ping vrf MGMT 198.51.100.50"), /Success rate is 100 percent/);
  assert.ok(done(proved).includes("mgmt"));
  // Using the wrong table does not count.
  assert.ok(!done(pingVrf(built(), "HQ", "198.51.100.50")).includes("mgmt"));
});

test("a one-way leak does not work: the return route is needed", () => {
  const state = ping(type(built(), "hqr1", CFG(["ip route vrf ACQ 192.0.2.53 255.255.255.255 10.255.0.2 global"])), "acqpc", "192.0.2.53");
  assert.ok(!done(state).includes("leak"));
  assert.match(out(state, "acqpc", "ping 192.0.2.53"), /100% loss|timed out|unreachable/i);
  // Without the global keyword the next hop is looked up in the ACQ table, where it is not connected.
  const local = ping(type(built(), "hqr1", CFG(["ip route vrf ACQ 192.0.2.53 255.255.255.255 10.255.0.2", "ip route 10.20.1.0 255.255.255.0 GigabitEthernet0/2 10.20.1.10"])), "acqpc", "192.0.2.53");
  assert.ok(!done(local).includes("leak"));
});

test("the full leak reaches DNS and stops there", () => {
  const state = solved();
  assert.deepEqual(done(state), ["vrfs", "hq", "acq", "mgmt", "tables", "leak", "contained"]);
  assert.match(out(state, "acqpc", "ping 192.0.2.53"), /Reply from 192\.0\.2\.53/);
  assert.match(out(state, "acqpc", "ping 203.0.113.20"), /100% loss|timed out|unreachable/i);
  assert.match(out(state, "hqpc", "ping 192.0.2.53"), /100% loss|timed out|unreachable/i);
  const ready = type(state, "hqr1", ["enable"]);
  assert.match(out(ready, "hqr1", "show ip route vrf ACQ"), /S\s+192\.0\.2\.53\/32 \[1\/0\] via 10\.255\.0\.2/);
  assert.match(out(ready, "hqr1", "show ip route"), /10\.20\.1\.0\/24 \[1\/0\] via 10\.20\.1\.10, GigabitEthernet0\/2/);
  assert.match(out(ready, "hqr1", "show running-config"), /ip route vrf ACQ 192\.0\.2\.53 255\.255\.255\.255 10\.255\.0\.2 global/);
});

test("leaking a default route or a wide prefix gives ACQ too much reach", () => {
  const wide = CFG(["no ip route vrf ACQ 192.0.2.53 255.255.255.255 10.255.0.2 global", "ip route vrf ACQ 0.0.0.0 0.0.0.0 10.255.0.2 global"]);
  const state = type(solved(), "hqr1", wide);
  const tested = ping(ping(state, "acqpc", "192.0.2.53"), "acqpc", "203.0.113.20");
  assert.ok(!done(tested).includes("leak"));
  assert.ok(!done(tested).includes("contained"));
  // A leak from the HQ table as well exposes headquarters.
  const both = type(solved(), "hqr1", CFG(["ip route vrf HQ 192.0.2.53 255.255.255.255 10.255.0.2 global"]));
  assert.ok(!done(ping(both, "hqpc", "192.0.2.53")).includes("contained"));
});

test("removing a VRF removes its addresses and routes; state survives a reload", () => {
  const state = type(solved(), "hqr1", ["enable"]);
  const again = parseBuilder(serializeBuilder(state))!;
  assert.deepEqual(done(again), done(state));
  assert.match(out(again, "hqr1", "show ip route vrf ACQ"), /192\.0\.2\.53\/32/);
  const gone = type(state, "hqr1", CFG(["no vrf definition ACQ"]));
  assert.doesNotMatch(out(type(gone, "hqr1", ["enable"]), "hqr1", "show vrf"), /ACQ/);
  assert.ok(!done(gone).includes("acq"));
  assert.ok(!(gone.devices.find((device) => device.id === "hqr1")!.vrfRoutes ?? []).length);
});

console.log("VRF project tests passed");
