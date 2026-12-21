import assert from "node:assert/strict";
import { applyAction, probeResults } from "./engine";
import { evaluate } from "./firewall";
import { filterPackets, followStream } from "./packets";
import { acceptSaved, createMemoryStore } from "./persistence";
import { runQuery } from "./query";
import { findSocProject } from "../projects";
import { initialState } from "./project";
import { ADMIN_FAILURES, INTRUDER_FAILURES, INTRUDER_IP, NOISY_FAILURES, NOISY_IP, OTHER_FAILURES, SCANNER_FAILURES } from "./scenarios/ssh-web01";
import type { Packet, SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL soc workbench: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "monitoring-and-detection", "linux-and-application-logs", "investigate-repeated-ssh-failures")!;
assert.ok(project, "module 33 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const table = (query: string) => {
  const result = runQuery(project.scenario, query);
  assert.ok(result.ok && result.kind === "table", `${query} should return a table`);
  return result.ok && result.kind === "table" ? result : null;
};

const searches: SocAction[] = [
  { type: "search.run", query: "source=linux_auth" },
  { type: "search.run", query: "source=linux_auth action=failed" },
  { type: "search.run", query: "source=linux_auth action=failed | stats count by src_ip | sort -count" },
  { type: "search.run", query: "source=linux_auth action=accepted" },
];
const findings: SocAction[] = [
  { type: "finding.set", field: "ip", value: INTRUDER_IP },
  { type: "finding.set", field: "account", value: "deploy" },
  { type: "finding.set", field: "failures", value: String(INTRUDER_FAILURES) },
];
const block: SocAction = { type: "rule.add", rule: { action: "deny", proto: "tcp", src: INTRUDER_IP, dst: "10.20.30.15", port: "22", comment: "INC-4030", position: 0 } };
const control: SocAction = { type: "finding.set", field: "control", value: "keys-restrict" };

test("query: counts failures by source, sorted", () => {
  const result = table("source=linux_auth action=failed | stats count by src_ip | sort -count");
  assert.deepEqual(result!.columns, ["src_ip", "count"]);
  assert.deepEqual(result!.rows[0], [NOISY_IP, String(NOISY_FAILURES)]);
  const counts = Object.fromEntries(result!.rows);
  assert.equal(counts[INTRUDER_IP], String(INTRUDER_FAILURES));
  assert.equal(counts["203.0.113.77"], String(OTHER_FAILURES));
  assert.equal(counts["10.20.9.5"], String(SCANNER_FAILURES));
  assert.equal(counts["10.20.8.34"], String(ADMIN_FAILURES));
});

test("query: success after failures, wildcards, exclusions and free text", () => {
  const accepted = runQuery(project.scenario, "action=accepted src_ip=198.51.* ");
  assert.ok(accepted.ok && accepted.kind === "events" && accepted.events.length === 1 && accepted.events[0].raw.includes("Accepted password for deploy"));
  const notNoisy = runQuery(project.scenario, `action=failed src_ip!=${NOISY_IP} user=deploy`);
  assert.ok(notNoisy.ok && notNoisy.matched === INTRUDER_FAILURES);
  assert.equal(runQuery(project.scenario, "COMMAND=/bin/bash").ok, false, "COMMAND is not a searchable field");
  const word = runQuery(project.scenario, "x.sh");
  assert.ok(word.ok && word.matched === 2);
  const tabled = table("action=failed user=deploy | table time,src_ip,user | head 3");
  assert.equal(tabled!.rows.length, 3);
  assert.equal(tabled!.rows[0][1], INTRUDER_IP);
  const distinct = table("source=linux_auth action=failed | dedup user | table user");
  assert.equal(new Set(distinct!.rows.map((row) => row[0])).size, distinct!.rows.length);
  assert.equal(runQuery(project.scenario, "action=failed | table user | dedup user").ok, false);
});

test("query: errors are explained and never counted as work", () => {
  for (const bad of ["", "action=failed OR action=accepted", "color=red", "source=nowhere", "action=failed | frobnicate", "action=failed | stats count by nothing", "action=failed | head x"]) {
    const result = runQuery(project.scenario, bad);
    assert.equal(result.ok, false, bad);
    assert.ok(!result.ok && result.error.length > 10);
  }
  const state = run([{ type: "search.run", query: "color=red" }]);
  assert.equal(state.searches[0].ok, false);
  assert.deepEqual(done(state).slice(0, 3), [false, false, false]);
});

test("a learner completing the investigation passes every task", () => {
  const state = run([...searches, ...findings, block, control]);
  assert.deepEqual(done(state), [true, true, true, true, true, true]);
  const submitted = run([{ type: "ticket.submit", at: "2026-12-21T00:00:00Z" }], state);
  assert.equal(submitted.completedAt, "2026-12-21T00:00:00Z");
});

test("the ticket cannot be submitted early", () => {
  assert.equal(run([...searches, ...findings, { type: "ticket.submit", at: "x" }]).completedAt, null);
});

test("mistake: naming the noisiest address, or a wrong count, is not the intruder", () => {
  assert.equal(done(run([...searches, { type: "finding.set", field: "ip", value: NOISY_IP }, { type: "finding.set", field: "account", value: "deploy" }, { type: "finding.set", field: "failures", value: String(INTRUDER_FAILURES) }]))[3], false);
  assert.equal(done(run([...searches, ...findings, { type: "finding.set", field: "failures", value: "412" }]))[3], false);
  assert.equal(done(run([{ type: "search.run", query: "source=linux_auth action=failed" }, ...findings]))[3], false, "must also look at the successful logins");
});

test("mistake: blocking the wrong address, or all SSH, does not pass containment", () => {
  const wrong = run([{ type: "rule.add", rule: { action: "deny", proto: "tcp", src: NOISY_IP, dst: "10.20.30.15", port: "22", comment: "", position: 0 } }]);
  assert.equal(done(wrong)[4], false);
  const everyone = run([{ type: "rule.add", rule: { action: "deny", proto: "tcp", src: "any", dst: "10.20.30.15", port: "22", comment: "", position: 0 } }]);
  assert.equal(done(everyone)[4], false, "this locks out the admins");
  const wholeInternet = run([{ type: "rule.add", rule: { action: "deny", proto: "any", src: "any", dst: "10.20.30.15", port: "any", comment: "", position: 0 } }]);
  assert.equal(done(wholeInternet)[4], false, "this takes the website down");
});

test("firewall: order matters, so a deny placed below the broad allow does nothing", () => {
  const below = run([{ type: "rule.add", rule: { action: "deny", proto: "tcp", src: INTRUDER_IP, dst: "10.20.30.15", port: "22", comment: "" } }]);
  assert.equal(done(below)[4], false);
  const moved = run([{ type: "rule.move", id: below.rules[below.rules.length - 1].id, direction: "up" }], below);
  assert.equal(done(moved)[4], true, "above the contractor rule it matches first");
});

test("firewall: deleting the open contractor rule also contains the attacker, and rules are validated", () => {
  const removed = run([{ type: "rule.delete", id: 4 }]);
  assert.equal(done(removed)[4], true);
  assert.equal(probeResults(project, removed).find((result) => result.probe.id === "intruder-ssh")!.rule, null);
  const invalid = run([{ type: "rule.add", rule: { action: "deny", proto: "tcp", src: "300.1.1.1", dst: "any", port: "22", comment: "" } }]);
  assert.equal(invalid.rules.length, project.initial().rules.length);
  assert.match(invalid.ruleMessage, /not an address/);
  assert.match(run([{ type: "rule.add", rule: { action: "deny", proto: "any", src: "any", dst: "any", port: "22", comment: "" } }]).ruleMessage, /tcp or udp/);
  assert.equal(evaluate([{ id: 1, action: "allow", proto: "tcp", src: "10.20.8.0/24", dst: "any", port: "20-30", comment: "" }], { proto: "tcp", src: "10.20.8.200", dst: "1.1.1.1", port: 22 }).action, "allow");
});

test("mistake: the wrong control is not accepted", () => {
  for (const choice of ["block-noisy", "ignore", "delete-logs", ""]) assert.equal(done(run([{ type: "finding.set", field: "control", value: choice }]))[5], false);
});

test("endpoint view: selecting a process, and unknown pids are ignored", () => {
  assert.equal(run([{ type: "proc.select", pid: 5291 }]).selectedProc, 5291);
  assert.equal(run([{ type: "proc.select", pid: 999999 }]).selectedProc, null);
  const parents = project.scenario.processes.filter((proc) => proc.ppid !== 0).every((proc) => project.scenario.processes.some((parent) => parent.pid === proc.ppid));
  assert.ok(parents, "every process has its parent in the tree");
  assert.ok(project.scenario.connections.every((conn) => project.scenario.processes.some((proc) => proc.pid === conn.pid)));
});

test("tabs the ticket does not use cannot be opened", () => {
  assert.equal(run([{ type: "tab.open", tab: "packets" }]).tab, "siem");
  assert.deepEqual(run([{ type: "tab.open", tab: "endpoint" }]).viewed, ["siem", "endpoint"]);
});

// A fixture for the tools this ticket does not use, so the alert queue and the packet viewer are still tested.
const packets: Packet[] = [
  { no: 1, time: "10:21:10.000", src: "10.20.8.34", sport: 40126, dst: "10.20.30.15", dport: 80, proto: "TCP", app: "http", stream: 0, info: "GET /health", payload: "GET /health HTTP/1.1" },
  { no: 2, time: "10:21:10.020", src: "10.20.30.15", sport: 80, dst: "10.20.8.34", dport: 40126, proto: "TCP", app: "http", stream: 0, info: "200 OK", payload: "HTTP/1.1 200 OK" },
  { no: 3, time: "10:21:11.000", src: "10.20.30.15", sport: 53211, dst: "10.20.0.2", dport: 53, proto: "UDP", app: "dns", stream: 1, info: "Standard query A updates.example.net", payload: "A updates.example.net" },
];
const fixture: SocProject = {
  ...project,
  slug: "fixture",
  scenario: {
    ...project.scenario,
    packets,
    alerts: [
      { id: "A1", title: "SSH brute force", severity: "medium", time: "10:00", pivot: "action=failed", detail: ["120 failures"], answer: "true-positive" },
      { id: "A2", title: "Scanner login failures", severity: "low", time: "09:05", pivot: "src_ip=10.20.9.5", detail: ["Approved scanner"], answer: "false-positive" },
    ],
  },
  tabs: ["siem", "alerts", "packets", "endpoint", "firewall", "findings"],
  initial: () => initialState("fixture"),
};

test("alert queue: close with a verdict and a note, then reopen", () => {
  let state = fixture.initial();
  state = applyAction(fixture, state, { type: "alert.close", id: "A2", verdict: "false-positive", note: "Approved scanner" });
  assert.deepEqual(state.verdicts.A2, { verdict: "false-positive", note: "Approved scanner" });
  assert.equal(applyAction(fixture, state, { type: "alert.close", id: "nope", verdict: "escalate", note: "" }), state);
  state = applyAction(fixture, state, { type: "alert.reopen", id: "A2" });
  assert.deepEqual(state.verdicts, {});
  assert.equal(applyAction(fixture, fixture.initial(), { type: "tab.open", tab: "alerts" }).tab, "alerts");
});

test("packet viewer: display filters and follow stream", () => {
  const filtered = (filter: string) => {
    const result = filterPackets(packets, filter);
    assert.ok(result.ok, filter);
    return result.ok ? result.packets.length : -1;
  };
  assert.equal(filtered(""), 3);
  assert.equal(filtered("http"), 2);
  assert.equal(filtered("ip.addr == 10.20.0.2"), 1);
  assert.equal(filtered("tcp.port == 80 && ip.src == 10.20.30.15"), 1);
  assert.equal(filtered('frame contains "updates"'), 1);
  assert.equal(filtered("dns and udp"), 1);
  for (const bad of ["http or dns", "bogus.field == 1", "gibberish"]) assert.equal(filterPackets(packets, bad).ok, false, bad);
  const followed = followStream(packets, 0);
  assert.deepEqual(followed.lines.map((line) => line.fromClient), [true, false]);
  const state = applyAction(fixture, fixture.initial(), { type: "pcap.follow", stream: 1 });
  assert.equal(state.followed, 1);
  assert.equal(applyAction(fixture, state, { type: "pcap.follow", stream: 42 }).followed, null);
});

test("state survives a reload and stays serializable", () => {
  const state = run([...searches, ...findings, block, control]);
  const store = createMemoryStore();
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), [true, true, true, true, true, true]);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
});

test("saved state of another version, project or shape is rejected", () => {
  const good = JSON.parse(JSON.stringify(project.initial()));
  assert.ok(acceptSaved(good, project.slug));
  assert.equal(acceptSaved({ ...good, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...good, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...good, rules: "no" }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
});

test("reset returns the project to its start", () => {
  assert.deepEqual(run([...searches, block, { type: "reset" }]), project.initial());
});

console.log(`soc workbench: ${passed} tests passed`);
