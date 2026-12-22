import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { decide, parseRule } from "./firewall";
import { findBuilderProject } from "./projects";
import { documentWhatTheFirewallMustAllow as project } from "./projects/document-what-the-firewall-must-allow";
import type { BuilderState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL firewall project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const fw = (state: BuilderState, lines: string[]) => type(state, "fw", ["enable", "configure terminal", ...lines, "end"]);

const RULES = {
  db: "access-list POLICY permit tcp host 10.0.30.20 host 10.0.20.10 eq 5432 remark Timesheet database",
  mail: "access-list POLICY permit tcp host 10.0.30.20 host 10.0.20.25 eq 587 remark Confirmation email submission",
  dnsUdp: "access-list POLICY permit udp host 10.0.30.20 host 10.0.20.5 eq 53 remark Name lookups",
  dnsTcp: "access-list POLICY permit tcp host 10.0.30.20 host 10.0.20.5 eq 53 remark Large DNS answers",
  ntp: "access-list POLICY permit udp host 10.0.30.20 host 10.0.20.5 eq 123 remark Clock sync",
  icmp: "access-list POLICY permit icmp host 10.0.30.20 10.0.20.0/24 remark Diagnostics from the app server",
};
const cleared = () => fw(fresh(), ["no access-list POLICY line 2", "no access-list POLICY line 1"]);
const ruled = (keys: (keyof typeof RULES)[] = ["db", "mail", "dnsUdp", "dnsTcp", "ntp", "icmp"]) => fw(cleared(), keys.map((key) => RULES[key]));
const proveAll = (state: BuilderState) =>
  type(state, "app", ["Test-NetConnection 10.0.20.10 -Port 5432", "Test-NetConnection 10.0.20.25 -Port 587", "Test-NetConnection 10.0.20.5 -Port 53", "portqry -n 10.0.20.5 -p udp -e 53", "portqry -n 10.0.20.5 -p udp -e 123", "ping 10.0.20.10"]);
const solved = () => type(ruled(), "vendor", ["Test-NetConnection 10.0.30.20 -Port 3389"]);
const everything = () => proveAll(solved());
const ALL = ["rdp", "db", "mail", "dns", "time", "ping", "tight", "documented"];

test("the project is registered and its tasks use lessons 1 to 6", () => {
  assert.equal(findBuilderProject("network-engineering", "essential-protocols-and-ports", "document-what-the-firewall-must-allow"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 6, task.id);
  assert.equal(new Set(project.tasks.map((task) => task.id)).size, project.tasks.length);
});

test("a fresh ticket has nothing done, though the vendor's rules let everything through", () => {
  assert.deepEqual(done(fresh()), []);
  const out = runCommand(fresh(), "app", "Test-NetConnection 10.0.20.10 -Port 5432").output;
  assert.match(out, /TcpTestSucceeded : True/);
  assert.match(runCommand(fresh(), "vendor", "Test-NetConnection 10.0.30.20 -Port 3389").output, /TcpTestSucceeded : True/);
});

test("a learner completing the project", () => {
  assert.deepEqual(done(everything()), ALL);
});

test("show access-list numbers the rules and the firewall drops what no rule matches", () => {
  const out = runCommand(type(fresh(), "fw", ["enable"]), "fw", "show access-list").output;
  assert.match(out, /1 permit tcp any host 10\.0\.30\.20 eq 3389/);
  assert.match(out, /2 permit ip host 10\.0\.30\.20 10\.0\.20\.0\/24/);
  const empty = cleared();
  assert.equal(empty.devices.find((device) => device.id === "fw")!.rules!.length, 0);
  assert.match(runCommand(empty, "app", "Test-NetConnection 10.0.20.10 -Port 5432").output, /TcpTestSucceeded +: False/);
});

test("port tests tell a closed port from a filtered one", () => {
  const closed = runCommand(fresh(), "app", "portqry -n 10.0.20.10 -p tcp -e 1433").output;
  assert.match(closed, /NOT LISTENING/);
  const filtered = runCommand(ruled(), "app", "portqry -n 10.0.20.10 -p tcp -e 1433").output;
  assert.match(filtered, /FILTERED/);
  assert.match(runCommand(ruled(), "app", "portqry -n 10.0.20.5 -p udp -e 123").output, /ntp service\): LISTENING/);
  assert.match(runCommand(cleared(), "app", "portqry -n 10.0.20.5 -p udp -e 123").output, /LISTENING or FILTERED/);
});

test("TCP and UDP are separate: allowing only TCP 53 does not prove DNS", () => {
  let state = fw(cleared(), [RULES.dnsTcp, RULES.db, RULES.mail, RULES.ntp, RULES.icmp]);
  state = proveAll(type(state, "vendor", ["Test-NetConnection 10.0.30.20 -Port 3389"]));
  assert.ok(!done(state).includes("dns"));
  // Five permit rules with a remark each: still one short of the six the ticket needs, so the documentation task waits too.
  assert.deepEqual(done(state), ALL.filter((id) => id !== "dns" && id !== "documented"));
});

test("a rule for the client's port or the wrong server does not count", () => {
  let state = fw(cleared(), ["access-list POLICY permit tcp host 10.0.30.20 host 10.0.20.25 eq 5432 remark Wrong server"]);
  state = type(state, "app", ["Test-NetConnection 10.0.20.10 -Port 5432"]);
  assert.ok(!done(state).includes("db"));
  const refused = runCommand(fw(cleared(), ["access-list POLICY permit tcp host 10.0.30.20 host 10.0.20.10 eq 1433 remark Wrong port"]), "app", "Test-NetConnection 10.0.20.10 -Port 5432");
  assert.match(refused.output, /TcpTestSucceeded +: False/);
});

test("leaving the vendor's 'allow everything' rule in place fails the tight task, and a port left open fails it too", () => {
  const keep = fw(fresh(), ["no access-list POLICY line 1", ...Object.values(RULES)]);
  assert.ok(!done(proveAll(keep)).includes("tight"));
  const extra = fw(ruled(), ["access-list POLICY permit tcp host 10.0.30.20 host 10.0.20.5 eq 445 remark Maybe needed"]);
  assert.ok(!done(extra).includes("tight"));
  const anyPort = fw(cleared(), ["access-list POLICY permit tcp host 10.0.30.20 host 10.0.20.10 remark Whole host"]);
  assert.ok(!done(anyPort).includes("tight"));
});

test("the vendor's RDP rule must be gone and the closed door tested", () => {
  const withoutTest = ruled();
  assert.ok(!done(withoutTest).includes("rdp"), "not tested");
  assert.ok(done(solved()).includes("rdp"));
  const still = type(fw(cleared(), [RULES.db, "access-list POLICY permit tcp any host 10.0.30.20 eq 3389 remark Vendor"]), "vendor", ["Test-NetConnection 10.0.30.20 -Port 3389"]);
  assert.ok(!done(still).includes("rdp"));
  assert.match(runCommand(solved(), "vendor", "Test-NetConnection 10.0.30.20 -Port 3389").output, /TcpTestSucceeded +: False/);
});

test("a remark is needed on every permit rule", () => {
  const rules = Object.values(RULES).map((line, index) => (index === 2 ? line.replace(/ remark .*/, "") : line));
  const state = proveAll(type(fw(cleared(), rules), "vendor", ["Test-NetConnection 10.0.30.20 -Port 3389"]));
  assert.ok(!done(state).includes("documented"));
  assert.ok(done(everything()).includes("documented"));
});

test("ping is allowed from the app server only and has to be run", () => {
  const noPing = proveAll(type(fw(cleared(), Object.values(RULES).filter((line) => !line.includes("icmp"))), "vendor", ["Test-NetConnection 10.0.30.20 -Port 3389"]));
  assert.ok(!done(noPing).includes("ping"));
  assert.match(runCommand(noPing, "app", "ping 10.0.20.10").output, /Request timed out/);
  const unrun = ruled();
  assert.ok(!done(unrun).includes("ping"));
  const open = fw(ruled(), ["access-list POLICY permit icmp any any remark Everyone may ping"]);
  assert.ok(!done(type(open, "app", ["ping 10.0.20.10"])).includes("ping"), "the vendor can ping the app server");
  assert.match(runCommand(everything(), "app", "ping 10.0.20.25").output, /Reply from 10\.0\.20\.25/);
});

test("an unplugged server or a shut firewall port breaks the proof", () => {
  const cut = everything();
  const cable = cut.cables.find((item) => item.a.device === "sw" && item.b.device === "db")!;
  assert.ok(!done({ ...cut, cables: cut.cables.filter((item) => item.id !== cable.id) }).includes("db"));
  const down = type(cut, "fw", ["enable", "configure terminal", "interface g0/1", "shutdown", "end"]);
  assert.ok(!done(down).includes("mail"));
});

test("rule commands reject mistakes and report them", () => {
  const configure = type(fresh(), "fw", ["enable", "configure terminal"]);
  const bad = (line: string, pattern: RegExp) => assert.match(runCommand(configure, "fw", line).output, pattern, line);
  bad("access-list POLICY permit tcp host 10.0.30.20 host 10.0.20.10 eq 99999", /Invalid input/);
  bad("access-list POLICY permit icmp any any eq 8", /only for tcp or udp/);
  bad("access-list POLICY allow tcp any any", /Invalid input/);
  bad("access-list POLICY permit tcp host 10.0.30.999 any", /Invalid input/);
  bad("access-list OTHER permit tcp any any", /POLICY/);
  bad("no access-list POLICY line 9", /no line 9/);
  bad("no access-list POLICY", /Usage/);
  const twice = runCommand(runCommand(configure, "fw", RULES.db).state, "fw", RULES.db);
  assert.match(twice.output, /already in the list/);
  assert.equal(twice.state.devices.find((device) => device.id === "fw")!.rules!.length, 3);
});

test("rules are checked in order: a deny above a permit wins", () => {
  const rules = parseRule(["deny", "tcp", "host", "10.0.30.20", "host", "10.0.20.10", "eq", "5432"]);
  assert.ok("rule" in rules);
  if ("rule" in rules) {
    const permit = parseRule(["permit", "ip", "any", "any"]);
    assert.ok("rule" in permit);
    if ("rule" in permit) {
      const packet = { proto: "tcp" as const, src: 0x0a001e14, dst: 0x0a00140a, port: 5432 };
      assert.deepEqual(decide([rules.rule, permit.rule], packet), { allowed: false, line: 1 });
      assert.deepEqual(decide([permit.rule, rules.rule], packet), { allowed: true, line: 1 });
      assert.deepEqual(decide([], packet), { allowed: false, line: null });
    }
  }
});

test("Test-NetConnection and portqry check their input", () => {
  assert.match(runCommand(fresh(), "app", "Test-NetConnection").output, /Usage/);
  assert.match(runCommand(fresh(), "app", "Test-NetConnection 10.0.20.10 -Port 0").output, /Usage/);
  assert.match(runCommand(fresh(), "app", "portqry -n 10.0.20.10 -p icmp -e 5").output, /Usage/);
  assert.match(runCommand(fresh(), "app", "Test-NetConnection 10.0.20.10").output, /PingSucceeded +: True/);
});

test("the work survives a reload, and a saved state from before this project still loads", () => {
  const state = everything();
  const reloaded = parseBuilder(serializeBuilder(state))!;
  assert.deepEqual(reloaded, state);
  assert.deepEqual(done(reloaded), ALL);
  const old = JSON.parse(serializeBuilder(createBuilder("x", [], []))) as Record<string, unknown>;
  delete old.portTests;
  assert.ok(parseBuilder(JSON.stringify(old)));
});

console.log(`Firewall project: ${passed} tests passed.`);
