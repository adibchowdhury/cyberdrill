import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { formatIp6, parseIp6, parsePrefix6 } from "./ipv6";
import { findBuilderProject } from "./projects";
import { planIpv6ForABranchOffice as project } from "./projects/plan-ipv6-for-a-branch-office";
import type { BuilderState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL ipv6: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const cli = (state: BuilderState, id: string, lines: string[]) => {
  let current = state;
  let out = "";
  for (const line of lines) {
    const result = runCommand(current, id, line);
    current = result.state;
    out = result.output;
  }
  return { state: current, out };
};
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);

const PORTS = ["GigabitEthernet0/0", "GigabitEthernet0/1", "GigabitEthernet0/2"];
const SUBNETS = ["2001:db8:4a00:10::1/64", "2001:db8:4a00:20::1/64", "2001:db8:4a00:30::1/64"];

/** Everything the router needs, in the order the lessons teach it. */
function configureRouter(state: BuilderState, { lengths = [64, 64, 64], suppress = false, routing = true, shut = false } = {}) {
  const lines = ["enable", "configure terminal"];
  if (routing) lines.push("ipv6 unicast-routing");
  PORTS.forEach((port, index) => {
    lines.push(`interface ${port}`, `ipv6 address ${SUBNETS[index].replace("/64", `/${lengths[index]}`)}`);
    if (!shut) lines.push("no shutdown");
    if (!suppress) lines.push("no ipv6 nd ra suppress");
    lines.push("exit");
  });
  lines.push("end");
  return cli(state, "r1", lines).state;
}

const globalOf = (state: BuilderState, id: string) => /IPv6 Address[ .]*: ([0-9a-f:]+)\n/.exec(cli(state, id, ["ipconfig"]).out)?.[1];
const linkLocalGateway = (state: BuilderState) => /Default Gateway[ .]*: (fe80[0-9a-f:]*%12)/.exec(cli(state, "staffpc", ["ipconfig"]).out)?.[1];

function solve() {
  let state = configureRouter(fresh());
  const phone = globalOf(state, "phone")!;
  const guest = globalOf(state, "guestlap")!;
  state = cli(state, "staffpc", [`ping ${phone}`, `ping ${guest}`, `ping ${linkLocalGateway(state)}`]).state;
  return state;
}

test("the address parser and formatter follow RFC 5952", () => {
  assert.equal(formatIp6(parseIp6("2001:0db8:0000:0000:0000:ff00:0042:8329")!), "2001:db8::ff00:42:8329");
  assert.equal(formatIp6(parseIp6("2001:db8:0:0:0:0:0:1")!), "2001:db8::1");
  assert.equal(formatIp6(parseIp6("::1")!), "::1");
  assert.equal(formatIp6(parseIp6("::")!), "::");
  assert.equal(formatIp6(parseIp6("2001:db8:0:1:1:1:1:1")!), "2001:db8:0:1:1:1:1:1");
  assert.equal(parseIp6("2001:db8::1::2"), null);
  assert.equal(parseIp6("2001:db8:4a1g::1"), null);
  assert.equal(parseIp6("1:2:3:4:5:6:7:8:9"), null);
  assert.equal(parseIp6("fe80::1%12"), parseIp6("fe80::1"));
  assert.deepEqual(parsePrefix6("2001:db8::1/64")?.length, 64);
  assert.equal(parsePrefix6("2001:db8::1/129"), null);
  assert.equal(parsePrefix6("2001:db8::1"), null);
});

test("the project is registered and every task is from lessons 1 to 5", () => {
  assert.equal(findBuilderProject("network-engineering", "ipv6-addressing", "plan-ipv6-for-a-branch-office"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(new Set(project.tasks.map((task) => task.id)).size, project.tasks.length);
});

test("a fresh ticket has nothing done, and the pilot PCs only have link-local addresses", () => {
  assert.deepEqual(done(fresh()), []);
  const out = cli(fresh(), "staffpc", ["ipconfig"]).out;
  assert.match(out, /Link-local IPv6 Address[ .]*: fe80::[0-9a-f:]+%12/);
  assert.doesNotMatch(out, /\n   IPv6 Address/);
});

test("a learner configuring the router completes every task, and the PCs build their own addresses", () => {
  const state = solve();
  assert.deepEqual(done(state), project.tasks.map((task) => task.id));
  const staff = globalOf(state, "staffpc")!;
  const phone = globalOf(state, "phone")!;
  assert.ok(staff.startsWith("2001:db8:4a00:10:") && phone.startsWith("2001:db8:4a00:20:"));
  assert.notEqual(staff, globalOf(state, "guestlap"));
  assert.match(cli(state, "staffpc", ["ipconfig"]).out, /Default Gateway[ .]*: fe80::[0-9a-f:]+%12/);
});

test("the router's IOS output follows what was configured", () => {
  const state = solve();
  const brief = cli(state, "r1", ["enable", "show ipv6 interface brief"]).out;
  assert.match(brief, /Gi0\/0 +\[up\/up\]/);
  assert.match(brief, /2001:DB8:4A00:10::1/);
  assert.match(cli(state, "r1", ["show ipv6 route"]).out, /C {3}2001:DB8:4A00:20::\/64 \[0\/0\]\n {5}via GigabitEthernet0\/1, directly connected/);
  const config = cli(state, "r1", ["show running-config"]).out;
  assert.match(config, /ipv6 unicast-routing/);
  assert.match(config, / ipv6 address 2001:db8:4a00:30::1\/64/);
  assert.doesNotMatch(config, /ra suppress/);
  assert.match(cli(state, "r1", ["ping 2001:db8:4a00:10::1"]).out, /Success rate is 100 percent/);
  const hostPing = cli(state, "staffpc", [`ping ${globalOf(state, "guestlap")}`]).out;
  assert.match(hostPing, /Received = 4, Lost = 0 \(0% loss\)/);
  assert.match(cli(state, "staffpc", [`tracert ${globalOf(state, "guestlap")}`]).out, /Trace complete/);
});

test("the guest VLAN left as a /120 breaks the plan: no /64 task and no SLAAC address", () => {
  const state = configureRouter(fresh(), { lengths: [64, 64, 120] });
  assert.ok(!done(state).includes("sixtyfour"));
  assert.ok(!done(state).includes("ra"));
  assert.equal(globalOf(state, "guestlap"), undefined);
  assert.match(cli(state, "guestlap", ["ipconfig"]).out, /Link-local IPv6 Address/);
});

test("Router Advertisements still suppressed: the PCs stay on link-local only", () => {
  const state = configureRouter(fresh(), { suppress: true });
  assert.equal(globalOf(state, "staffpc"), undefined);
  assert.ok(!done(state).includes("ra"));
  assert.ok(!done(state).includes("across"));
});

test("no ipv6 unicast-routing: no advertisements, no routing", () => {
  const state = configureRouter(fresh(), { routing: false });
  assert.ok(!done(state).includes("routing"));
  assert.equal(globalOf(state, "staffpc"), undefined);
  assert.match(cli(state, "r1", ["show ipv6 route"]).out, /IPv6 routing not enabled/);
});

test("interfaces left shut down give no addresses", () => {
  const state = configureRouter(fresh(), { shut: true });
  assert.ok(!done(state).includes("address"));
  assert.equal(globalOf(state, "staffpc"), undefined);
});

test("pinging a link-local address without its zone index fails, with it works", () => {
  let state = configureRouter(fresh());
  const gateway = linkLocalGateway(state)!;
  const bare = cli(state, "staffpc", [`ping ${gateway.split("%")[0]}`]);
  assert.match(bare.out, /General failure/);
  state = bare.state;
  assert.ok(!done(state).includes("linklocal"));
  state = cli(state, "staffpc", [`ping ${gateway}`]).state;
  assert.ok(done(state).includes("linklocal"));
});

test("unproved addresses do not count: the pings must really be run", () => {
  const state = configureRouter(fresh());
  assert.ok(!done(state).includes("across"));
  const phone = globalOf(state, "phone")!;
  const half = cli(state, "staffpc", [`ping ${phone}`]).state;
  assert.ok(!done(half).includes("across"));
});

test("two interfaces cannot share a prefix, and a malformed address is refused", () => {
  const state = configureRouter(fresh());
  const clash = cli(state, "r1", ["configure terminal", "interface g0/1", "ipv6 address 2001:db8:4a00:10::9/64"]);
  assert.match(clash.out, /% 2001:DB8:4A00:10::\/64 overlaps with GigabitEthernet0\/0/);
  assert.match(cli(state, "r1", ["configure terminal", "interface g0/1", "ipv6 address 2001:db8::1::2/64"]).out, /Invalid input/);
});

test("a down cable stops the PC's address and the ping", () => {
  let state = solve();
  state = { ...state, cables: state.cables.filter((cable) => !(cable.a.device === "swguest" && cable.b.device === "guestlap")) };
  assert.equal(globalOf(state, "guestlap"), undefined);
  assert.ok(!done(state).includes("across"));
});

test("progress survives a reload", () => {
  const state = solve();
  const restored = parseBuilder(serializeBuilder(state))!;
  assert.deepEqual(done(restored), project.tasks.map((task) => task.id));
  assert.equal(globalOf(restored, "phone"), globalOf(state, "phone"));
});

console.log(`ipv6 builder tests: ${passed} passed`);
