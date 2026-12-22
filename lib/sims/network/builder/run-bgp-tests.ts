import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { connectToTwoInternetProviders as project } from "./projects/connect-to-two-internet-providers";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL BGP project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(runCommand(state, id, "enable").state, id, line).output;
const CFG = (extra: string[]) => ["enable", "configure terminal", ...extra, "end"];
const edge = (state: BuilderState, lines: string[]) => type(state, "edge", CFG(lines));

const fixA = (state: BuilderState) => edge(state, ["router bgp 64500", "no neighbor 203.0.113.2", "neighbor 203.0.113.2 remote-as 64496"]);
const addB = (state: BuilderState) => edge(state, ["router bgp 64500", "neighbor 203.0.113.6 remote-as 64497"]);
const sessions = (state: BuilderState) => addB(fixA(state));
const advertise = (state: BuilderState) => edge(state, ["router bgp 64500", "network 198.51.100.0 mask 255.255.255.0"]);
const filters = (state: BuilderState, prependTo: "b" | "a" | "none" = "none") =>
  edge(state, [
    "ip prefix-list MY-PREFIXES seq 5 permit 198.51.100.0/24",
    "route-map TO-ISP-A permit 10",
    "match ip address prefix-list MY-PREFIXES",
    ...(prependTo === "a" ? ["set as-path prepend 64500 64500 64500"] : []),
    "exit",
    "route-map TO-ISP-B permit 10",
    "match ip address prefix-list MY-PREFIXES",
    ...(prependTo === "b" ? ["set as-path prepend 64500 64500 64500"] : []),
    "exit",
    "router bgp 64500",
    "neighbor 203.0.113.2 route-map TO-ISP-A out",
    "neighbor 203.0.113.6 route-map TO-ISP-B out",
  ]);
const prefer = (state: BuilderState, on: "a" | "b" = "a") =>
  edge(state, [
    "route-map FROM-ISP 'permit' 10".replace("'permit'", "permit"),
    "set local-preference 200",
    "exit",
    "router bgp 64500",
    `neighbor ${on === "a" ? "203.0.113.2" : "203.0.113.6"} route-map FROM-ISP in`,
  ]);
const ping = (state: BuilderState) => runCommand(state, "pc", "ping 192.0.2.10").state;
const solved = () => ping(prefer(filters(advertise(sessions(fresh())), "b")));

test("the project is registered and its tasks use lessons 1 to 8", () => {
  assert.equal(findBuilderProject("network-engineering", "bgp-fundamentals", "connect-to-two-internet-providers"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 8, task.id);
});

test("it starts broken: ISP-A is Idle on the wrong AS number, ISP-B is not configured, nothing is advertised", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  const summary = out(state, "edge", "show ip bgp summary");
  assert.match(summary, /BGP router identifier 203\.0\.113\.5, local AS number 64500/);
  assert.match(summary, /203\.0\.113\.2\s+4\s+64469\s+0\s+0\s+\d+\s+0\s+0\s+never\s+Idle/);
  assert.doesNotMatch(summary, /203\.0\.113\.6/);
  assert.match(out(state, "edge", "show ip bgp neighbors 203.0.113.2"), /BGP state = Idle[\s\S]*Bad Peer AS/);
  assert.match(out(state, "pc", "ping 192.0.2.10"), /Received = 0/);
  assert.equal(out(state, "ispa", "show ip bgp summary").includes("203.0.113.1"), true);
});

test("the right AS number brings ISP-A up; ISP-B needs its own neighbor statement", () => {
  const a = fixA(fresh());
  assert.ok(done(a).includes("isp-a"));
  assert.ok(!done(a).includes("isp-b"));
  assert.match(out(a, "edge", "show ip bgp summary"), /203\.0\.113\.2\s+4\s+64496\s+\d+\s+\d+\s+\d+\s+0\s+0\s+\S+\s+1\s*$/m);
  assert.match(out(a, "edge", "show ip bgp neighbors 203.0.113.2"), /BGP state = Established/);
  const both = sessions(fresh());
  assert.deepEqual(done(both), ["isp-a", "isp-b"]);
  assert.match(out(both, "edge", "show ip bgp summary"), /203\.0\.113\.6\s+4\s+64497[^\n]*\s1\s*$/m);
});

test("the neighbor must match: a wrong remote-as on ISP-B stays Idle, a wrong address stays Active", () => {
  const wrongAs = edge(fixA(fresh()), ["router bgp 64500", "neighbor 203.0.113.6 remote-as 64496"]);
  assert.ok(!done(wrongAs).includes("isp-b"));
  assert.match(out(wrongAs, "edge", "show ip bgp summary"), /203\.0\.113\.6\s+4\s+64496\s+0\s+0\s+\d+\s+0\s+0\s+never\s+Idle/);
  const wrongIp = edge(fixA(fresh()), ["router bgp 64500", "neighbor 203.0.113.9 remote-as 64497"]);
  assert.match(out(wrongIp, "edge", "show ip bgp summary"), /203\.0\.113\.9\s+4\s+64497[^\n]*Active/);
  // An unplugged cable or a shut interface is a session that cannot open.
  const shut = type(sessions(fresh()), "edge", CFG(["interface gi0/1", "shutdown"]));
  assert.ok(!done(shut).includes("isp-b"));
  assert.match(out(shut, "edge", "show ip bgp summary"), /203\.0\.113\.6[^\n]*Active/);
});

test("a network statement advertises only an exact match of the routing table", () => {
  const good = advertise(sessions(fresh()));
  assert.ok(done(good).includes("advertise"));
  assert.match(out(good, "ispa", "show ip bgp"), /\*>\s+198\.51\.100\.0\/24\s+203\.0\.113\.1\s+0\s+0 64500 i/);
  assert.match(out(good, "ispb", "show ip bgp 198.51.100.0/24"), /Paths: \(1 available, best #1/);
  const longer = edge(sessions(fresh()), ["router bgp 64500", "network 198.51.100.0 mask 255.255.255.128"]);
  assert.ok(!done(longer).includes("advertise"));
  assert.doesNotMatch(out(longer, "ispa", "show ip bgp"), /198\.51\.100/);
  // The company block reaches the far network and the web server can answer.
  assert.match(out(good, "far", "show ip bgp"), /198\.51\.100\.0\/24/);
  assert.match(out(good, "edge", "show ip route bgp"), /B\s+192\.0\.2\.0\/24 \[20\/0\] via 203\.0\.113\.6, GigabitEthernet0\/1/);
});

test("without a filter EDGE-1 hands one provider's routes to the other (a transit network)", () => {
  const state = advertise(sessions(fresh()));
  assert.ok(!done(state).includes("no-transit"));
  assert.match(out(state, "ispa", "show ip bgp"), /192\.0\.2\.0\/24\s+203\.0\.113\.1\s+0\s+0 64500 64497 64510 i/);
  assert.match(out(state, "edge", "show ip bgp neighbors 203.0.113.2 advertised-routes"), /192\.0\.2\.0\/24/);
});

test("a prefix list and an outbound route map toward both providers stop the leak", () => {
  const state = filters(advertise(sessions(fresh())));
  assert.ok(done(state).includes("no-transit"));
  assert.doesNotMatch(out(state, "ispa", "show ip bgp"), /64500 64497/);
  const sent = out(state, "edge", "show ip bgp neighbors 203.0.113.6 advertised-routes");
  assert.match(sent, /198\.51\.100\.0\/24/);
  assert.doesNotMatch(sent, /192\.0\.2\.0/);
  assert.match(out(state, "edge", "show ip prefix-list"), /seq 5 permit 198\.51\.100\.0\/24/);
  assert.match(out(state, "edge", "show route-map TO-ISP-A"), /ip address prefix-lists: MY-PREFIXES/);
  // Filtering only one provider is not enough.
  const half = edge(advertise(sessions(fresh())), ["ip prefix-list MY seq 5 permit 198.51.100.0/24", "route-map TO-A permit 10", "match ip address prefix-list MY", "exit", "router bgp 64500", "neighbor 203.0.113.2 route-map TO-A out"]);
  assert.ok(!done(half).includes("no-transit"));
  // A route map with no match line is permit all: it filters nothing.
  const open = edge(advertise(sessions(fresh())), ["route-map ALL permit 10", "exit", "router bgp 64500", "neighbor 203.0.113.2 route-map ALL out", "neighbor 203.0.113.6 route-map ALL out"]);
  assert.ok(!done(open).includes("no-transit"));
});

test("an inbound route map with local-preference 200 makes ISP-A the way out and keeps ISP-B as the backup", () => {
  const before = filters(advertise(sessions(fresh())));
  // The path through ISP-B is shorter (2 AS numbers against 3), so by default traffic leaves through ISP-B.
  assert.match(out(before, "edge", "show ip bgp"), /\*>\s+192\.0\.2\.0\/24\s+203\.0\.113\.6\s+0\s+0 64497 64510 i/);
  assert.ok(!done(before).includes("outbound"));
  const after = prefer(before);
  assert.ok(done(after).includes("outbound"));
  const table = out(after, "edge", "show ip bgp");
  assert.match(table, /\*>\s+192\.0\.2\.0\/24\s+203\.0\.113\.2\s+0\s+200\s+0 64496 64511 64510 i/);
  assert.match(table, /\*\s+192\.0\.2\.0\/24\s+203\.0\.113\.6\s+0\s+0 64497 64510 i/);
  assert.match(out(after, "edge", "show ip bgp 192.0.2.0/24"), /Paths: \(2 available, best #1/);
  assert.match(out(after, "edge", "show ip route bgp"), /via 203\.0\.113\.2, GigabitEthernet0\/0/);
  // Setting the preference on ISP-B's routes sends traffic the wrong way.
  assert.ok(!done(prefer(before, "b")).includes("outbound"));
  // A lower value than the default does not prefer ISP-A either.
  const low = edge(before, ["route-map LOW permit 10", "set local-preference 50", "exit", "router bgp 64500", "neighbor 203.0.113.2 route-map LOW in"]);
  assert.ok(!done(low).includes("outbound"));
});

test("prepending toward ISP-B (and only ISP-B) moves the way in to ISP-A; prepending toward ISP-A makes it worse", () => {
  const base = prefer(advertise(sessions(fresh())));
  const right = filters(base, "b");
  assert.match(out(right, "far", "show ip bgp"), /\*>\s+198\.51\.100\.0\/24\s+203\.0\.113\.13\s+0\s+0 64511 64496 64500 i/);
  assert.match(out(right, "far", "show ip bgp"), /203\.0\.113\.17\s+0\s+0 64497 64500 64500 64500 64500 i/);
  assert.ok(done(right).includes("inbound"));
  const wrong = filters(base, "a");
  assert.match(out(wrong, "far", "show ip bgp"), /\*>\s+198\.51\.100\.0\/24\s+203\.0\.113\.17/);
  assert.ok(!done(wrong).includes("inbound"));
  const none = filters(base, "none");
  assert.ok(!done(none).includes("inbound"));
  // Prepending a route map with no matching prefix list sends nothing, so the far network has no route back.
  assert.match(out(right, "far", "show ip bgp 198.51.100.0/24"), /Paths: \(2 available, best #1/);
});

test("a learner completing the project gets every task, and the lynx has something to celebrate", () => {
  const state = solved();
  assert.deepEqual(done(state), ["isp-a", "isp-b", "advertise", "no-transit", "outbound", "inbound", "prove", "failover"]);
  assert.match(out(state, "pc", "ping 192.0.2.10"), /Received = 4/);
  assert.match(out(state, "pc", "tracert 192.0.2.10"), /203\.0\.113\.2/);
  assert.match(out(state, "web", "tracert 198.51.100.10"), /203\.0\.113\.9/);
});

test("the ping proof must be run, and a skipped provider fails the failover check", () => {
  const noProof = prefer(filters(advertise(sessions(fresh())), "b"));
  assert.ok(!done(noProof).includes("prove"));
  assert.ok(done(ping(noProof)).includes("prove"));
  // Without ISP-B's session there is nothing to fall back to.
  const noBackup = ping(prefer(filters(advertise(fixA(fresh())), "b")));
  assert.ok(!done(noBackup).includes("failover"));
});

test("traffic really follows the cabling: with the ISP-A cable cut, ISP-B carries it; cut both and nothing does", () => {
  const state = solved();
  const cutA = { ...state, cables: state.cables.filter((cable) => !(cable.a.device === "edge" && cable.b.device === "ispa")) };
  assert.match(out(cutA, "pc", "ping 192.0.2.10"), /Received = 4/);
  assert.match(out(cutA, "edge", "show ip bgp summary"), /203\.0\.113\.2[^\n]*Active/);
  assert.match(out(cutA, "edge", "show ip route bgp"), /via 203\.0\.113\.6/);
  const cutBoth = { ...cutA, cables: cutA.cables.filter((cable) => !(cable.a.device === "edge" && cable.b.device === "ispb")) };
  assert.match(out(cutBoth, "pc", "ping 192.0.2.10"), /Received = 0/);
});

test("the running configuration shows the BGP, route map and prefix list lines", () => {
  const config = out(solved(), "edge", "show running-config");
  assert.match(config, /ip prefix-list MY-PREFIXES seq 5 permit 198\.51\.100\.0\/24/);
  assert.match(config, /route-map TO-ISP-B permit 10\n match ip address prefix-list MY-PREFIXES\n set as-path prepend 64500 64500 64500/);
  assert.match(config, /router bgp 64500\n neighbor 203\.0\.113\.2 remote-as 64496\n neighbor 203\.0\.113\.2 route-map FROM-ISP in/);
  assert.match(config, /neighbor 203\.0\.113\.6 route-map TO-ISP-B out\n network 198\.51\.100\.0 mask 255\.255\.255\.0/);
});

test("commands: prompts, abbreviations, errors and a router that is not BGP", () => {
  const state = runCommand(runCommand(runCommand(fresh(), "edge", "enable").state, "edge", "configure terminal").state, "edge", "route-map X permit 10").state;
  assert.equal(runCommand(state, "edge", "exit").output, "");
  assert.match(runCommand(fresh(), "edge", "show ip bgp").output, /Invalid input|BGP table/);
  const bad = runCommand(runCommand(runCommand(fresh(), "edge", "enable").state, "edge", "configure terminal").state, "edge", "router bgp 64501");
  assert.match(bad.output, /already running/);
  const same = type(fresh(), "edge", ["enable", "configure terminal", "router bgp 64500", "neighbor 203.0.113.6 remote-as 64500"]);
  assert.ok(!done(same).includes("isp-b"));
  assert.match(out(fresh(), "pc", "show ip bgp"), /./);
});

test("state survives a reload and the saved copy still completes the project", () => {
  const state = solved();
  const copy = parseBuilder(serializeBuilder(state));
  assert.ok(copy);
  assert.deepEqual(done(copy!), done(state));
  assert.match(out(copy!, "edge", "show ip bgp"), /200/);
});
