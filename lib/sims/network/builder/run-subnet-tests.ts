import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder, setHostAddress } from "./engine";
import { findBuilderProject } from "./projects";
import { SEGMENTS, subnetAGrowingCompany as project } from "./projects/subnet-a-growing-company";
import { pingResult } from "./sim";
import type { BuilderState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL subnet project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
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

const iface = (port: string, ip: string, mask: string) => [`interface ${port}`, `ip address ${ip} ${mask}`, "no shutdown"];

/** The plan from the lessons: largest first. Sales /25, Engineering /26, Servers /27, Printers /28, link /30. */
function addressRouters(state: BuilderState, overrides: Record<string, [string, string]> = {}) {
  const plan = (key: string, ip: string, mask: string): [string, string] => overrides[key] ?? [ip, mask];
  const sales = plan("sales", "10.60.0.1", "255.255.255.128");
  const eng = plan("eng", "10.60.0.129", "255.255.255.192");
  const l1 = plan("link1", "10.60.0.241", "255.255.255.252");
  const l2 = plan("link2", "10.60.0.242", "255.255.255.252");
  const srv = plan("servers", "10.60.0.193", "255.255.255.224");
  const prn = plan("devices", "10.60.0.225", "255.255.255.240");
  const r1 = cli(state, "r1", ["enable", "configure terminal", ...iface("g0/0", ...sales), ...iface("g0/1", ...eng), ...iface("g0/2", ...l1), "end"]).state;
  return cli(r1, "r2", ["enable", "configure terminal", ...iface("g0/0", ...l2), ...iface("g0/1", ...srv), ...iface("g0/2", ...prn), "end"]).state;
}

function addressHosts(state: BuilderState) {
  let next = setHostAddress(state, "salespc", "10.60.0.10", "255.255.255.128", "10.60.0.1");
  next = setHostAddress(next, "engpc", "10.60.0.140", "255.255.255.192", "10.60.0.129");
  next = setHostAddress(next, "srv1", "10.60.0.200", "255.255.255.224", "10.60.0.193");
  return setHostAddress(next, "prn1", "10.60.0.230", "255.255.255.240", "10.60.0.225");
}

const addRoutes = (state: BuilderState) =>
  cli(cli(state, "r1", ["enable", "configure terminal", "ip route 10.60.0.192 255.255.255.192 10.60.0.242", "end"]).state, "r2", ["enable", "configure terminal", "ip route 0.0.0.0 0.0.0.0 10.60.0.241", "end"]).state;

const pings = (state: BuilderState) => cli(cli(state, "salespc", ["ping 10.60.0.200"]).state, "engpc", ["ping 10.60.0.230"]).state;

const solved = () => pings(addRoutes(addressHosts(addressRouters(fresh()))));

test("the project is registered, tasks use lessons 1 to 6, the segments match the ticket", () => {
  assert.equal(findBuilderProject("network-engineering", "subnetting", "subnet-a-growing-company"), project);
  assert.equal(findBuilderProject("network-engineering", "subnetting", "nope"), null);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 6, task.id);
  assert.equal(new Set(project.tasks.map((task) => task.id)).size, project.tasks.length);
  assert.deepEqual(SEGMENTS.map((segment) => segment.prefix), [25, 26, 27, 28, 30]);
});

test("a fresh ticket has nothing done and the hosts cannot reach anything", () => {
  assert.deepEqual(done(fresh()), []);
  assert.equal(pingResult(fresh(), "salespc", 0x0a3c00c8).ok, false);
});

test("a learner completing the project", () => {
  let state = addressRouters(fresh());
  assert.deepEqual(done(state), ["sizes", "place", "up"]);
  state = addressHosts(state);
  assert.deepEqual(done(state), ["sizes", "place", "up", "hosts"]);
  state = addRoutes(state);
  assert.deepEqual(done(state), ["sizes", "place", "up", "hosts", "routes"]);
  const first = cli(state, "salespc", ["ping 10.60.0.200"]);
  assert.match(first.out, /Reply from 10\.60\.0\.200: bytes=32 time=\d+ms TTL=12\d/);
  assert.deepEqual(done(first.state), ["sizes", "place", "up", "hosts", "routes"], "one ping is not both");
  const all = cli(first.state, "engpc", ["ping 10.60.0.230"]);
  assert.match(all.out, /Received = 4, Lost = 0 \(0% loss\)/);
  assert.deepEqual(done(all.state), ["sizes", "place", "up", "hosts", "routes", "prove"]);
  assert.match(cli(all.state, "r1", ["enable", "show ip route"]).out, /S\s+10\.60\.0\.192\/26 \[1\/0\] via 10\.60\.0\.242/);
});

test("a different valid plan also passes: Sales at .128, summary of the two server-side subnets", () => {
  let state = addressRouters(fresh(), {
    sales: ["10.60.0.129", "255.255.255.128"],
    eng: ["10.60.0.65", "255.255.255.192"],
    servers: ["10.60.0.33", "255.255.255.224"],
    devices: ["10.60.0.17", "255.255.255.240"],
    link1: ["10.60.0.1", "255.255.255.252"],
    link2: ["10.60.0.2", "255.255.255.252"],
  });
  state = setHostAddress(state, "salespc", "10.60.0.130", "255.255.255.128", "10.60.0.129");
  state = setHostAddress(state, "engpc", "10.60.0.66", "255.255.255.192", "10.60.0.65");
  state = setHostAddress(state, "srv1", "10.60.0.34", "255.255.255.224", "10.60.0.33");
  state = setHostAddress(state, "prn1", "10.60.0.18", "255.255.255.240", "10.60.0.17");
  state = cli(cli(state, "r1", ["enable", "configure terminal", "ip route 10.60.0.0 255.255.255.192 10.60.0.2", "end"]).state, "r2", ["enable", "configure terminal", "ip route 0.0.0.0 0.0.0.0 10.60.0.1", "end"]).state;
  state = cli(cli(state, "salespc", ["ping 10.60.0.34"]).state, "engpc", ["ping 10.60.0.18"]).state;
  assert.deepEqual(done(state), ["sizes", "place", "up", "hosts", "routes", "prove"]);
});

test("sizing to today's headcount, not the growth figure, fails the sizes task", () => {
  const state = addressRouters(fresh(), { sales: ["10.60.0.1", "255.255.255.192"] });
  assert.ok(!done(state).includes("sizes"));
  const tooBig = addressRouters(fresh(), { servers: ["10.60.0.193", "255.255.255.192"] });
  assert.ok(!done(tooBig).includes("sizes"), "a /26 for the servers wastes space");
});

test("overlapping subnets, subnets outside the block and the network address are not accepted", () => {
  // Engineering placed inside Sales' /25.
  const overlap = addressRouters(fresh(), { eng: ["10.60.0.65", "255.255.255.192"] });
  assert.ok(done(overlap).includes("sizes"));
  assert.ok(!done(overlap).includes("place"));
  // A subnet in a different block.
  const outside = addressRouters(fresh(), { devices: ["10.61.0.225", "255.255.255.240"] });
  assert.ok(!done(outside).includes("place"));
  // The network address of the /25 used as the router's address.
  const network = addressRouters(fresh(), { sales: ["10.60.0.0", "255.255.255.128"] });
  assert.ok(!done(network).includes("place"));
  // The broadcast address of the /28 used as the router's address.
  const broadcast = addressRouters(fresh(), { devices: ["10.60.0.239", "255.255.255.240"] });
  assert.ok(!done(broadcast).includes("place"));
  // The two ends of the link on different networks, or on the same address.
  const split = addressRouters(fresh(), { link2: ["10.60.0.246", "255.255.255.252"] });
  assert.ok(!done(split).includes("sizes"));
  const same = addressRouters(fresh(), { link2: ["10.60.0.241", "255.255.255.252"] });
  assert.ok(!done(same).includes("place"));
});

test("interfaces stay down until no shutdown, and a missing address leaves the task open", () => {
  const state = cli(fresh(), "r1", ["enable", "configure terminal", "interface g0/0", "ip address 10.60.0.1 255.255.255.128"]).state;
  assert.ok(!done(state).includes("up"));
  const full = addressRouters(fresh());
  const down = cli(full, "r2", ["enable", "configure terminal", "interface g0/2", "shutdown", "end"]).state;
  assert.ok(!done(down).includes("up"));
  assert.match(cli(down, "r2", ["show ip interface brief"]).out, /GigabitEthernet0\/2\s+10\.60\.0\.225\s+YES manual administratively down/);
});

test("hosts: a wrong mask, a gateway in another subnet, the router's own address or the broadcast address are not accepted", () => {
  const routers = addressRouters(fresh());
  const good = addressHosts(routers);
  const mask = setHostAddress(good, "salespc", "10.60.0.10", "255.255.255.0", "10.60.0.1");
  assert.ok(!done(mask).includes("hosts"));
  const gateway = setHostAddress(good, "engpc", "10.60.0.140", "255.255.255.192", "10.60.0.1");
  assert.ok(!done(gateway).includes("hosts"));
  const router = setHostAddress(good, "srv1", "10.60.0.193", "255.255.255.224", "10.60.0.193");
  assert.ok(!done(router).includes("hosts"));
  const bcast = setHostAddress(good, "prn1", "10.60.0.239", "255.255.255.240", "10.60.0.225");
  assert.ok(!done(bcast).includes("hosts"));
  const outside = setHostAddress(good, "engpc", "10.60.0.100", "255.255.255.192", "10.60.0.129");
  assert.ok(!done(outside).includes("hosts"));
  // The laptop-and-printer ticket from the lessons: a host whose address sits in the other half of a /25.
  assert.equal(pingResult(setHostAddress(good, "salespc", "10.60.0.130", "255.255.255.128", "10.60.0.1"), "salespc", 0x0a3c0001).ok, false);
});

test("routes: no routes gives no path, two separate routes are not one summary, a summary over Sales is rejected", () => {
  const ready = addressHosts(addressRouters(fresh()));
  const none = pings(ready);
  assert.ok(!done(none).includes("prove"));
  assert.match(cli(ready, "salespc", ["ping 10.60.0.200"]).out, /Destination net unreachable/);
  const twoRoutes = cli(cli(ready, "r1", ["enable", "configure terminal", "ip route 10.60.0.192 255.255.255.224 10.60.0.242", "ip route 10.60.0.224 255.255.255.240 10.60.0.242", "end"]).state, "r2", ["enable", "configure terminal", "ip route 0.0.0.0 0.0.0.0 10.60.0.241", "end"]).state;
  assert.equal(pingResult(twoRoutes, "salespc", 0x0a3c00c8).ok, true, "the network works with two routes");
  assert.ok(!done(twoRoutes).includes("routes"), "but the ticket asks for one summary");
  const wide = cli(cli(ready, "r1", ["enable", "configure terminal", "ip route 10.60.0.0 255.255.255.0 10.60.0.242", "end"]).state, "r2", ["enable", "configure terminal", "ip route 0.0.0.0 0.0.0.0 10.60.0.241", "end"]).state;
  assert.ok(!done(wide).includes("routes"));
  const noReturn = cli(ready, "r1", ["enable", "configure terminal", "ip route 10.60.0.192 255.255.255.192 10.60.0.242", "end"]).state;
  assert.ok(!done(noReturn).includes("routes"));
  assert.match(cli(noReturn, "salespc", ["ping 10.60.0.200"]).out, /Request timed out/);
  const wrongNext = cli(ready, "r1", ["enable", "configure terminal", "ip route 10.60.0.192 255.255.255.192 10.60.0.241", "end"]).state;
  assert.ok(!done(wrongNext).includes("routes"));
});

test("a ping that was not run, or one that no longer works, does not count", () => {
  const ready = addRoutes(addressHosts(addressRouters(fresh())));
  assert.ok(!done(ready).includes("prove"));
  const played = pings(ready);
  assert.ok(done(played).includes("prove"));
  const broken = cli(played, "r2", ["enable", "configure terminal", "interface g0/1", "shutdown"]).state;
  assert.ok(!done(broken).includes("prove"));
});

test("the plan survives a reload", () => {
  const state = solved();
  assert.deepEqual(done(state), ["sizes", "place", "up", "hosts", "routes", "prove"]);
  const reloaded = parseBuilder(serializeBuilder(state))!;
  assert.deepEqual(reloaded, state);
  assert.deepEqual(done(reloaded), ["sizes", "place", "up", "hosts", "routes", "prove"]);
});

console.log(`Subnet project: ${passed} tests passed.`);
