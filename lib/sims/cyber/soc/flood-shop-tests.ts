import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { evaluate } from "./firewall";
import { createMemoryStore } from "./persistence";
import { runQuery } from "./query";
import { findSocProject } from "../projects";
import { MAX_PER_ADDRESS, PROXY_IP, TOP_PATH, WEB_IP } from "./scenarios/flood-shop";
import type { SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL traffic flood project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "network-defence", "web-proxies-and-denial-of-service-defence", "prepare-for-a-traffic-flood") as SocProject;
assert.ok(project, "module 28 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const search = (query: string): SocAction => ({ type: "search.run", query });
const set = (field: "ip" | "account" | "failures" | "control" | "zero", value: string): SocAction => ({ type: "finding.set", field, value });
const allow = (src: string, dst: string, port: string): SocAction => ({ type: "rule.add", rule: { action: "allow", proto: "tcp", src, dst, port, comment: "test" } });

const fixRules: SocAction[] = [{ type: "rule.delete", id: 1 }, { type: "rule.delete", id: 2 }, allow("any", PROXY_IP, "443"), allow(PROXY_IP, WEB_IP, "8080")];
const actions: SocAction[] = [
  search("source=proxy | stats count by url_path | sort -count"),
  set("zero", TOP_PATH),
  search("source=proxy url_path=/search | stats count by src_ip | sort -count"),
  set("failures", String(MAX_PER_ADDRESS)),
  ...fixRules,
  set("control", "upstream"),
];

test("the log shows a distributed flood: one path, many addresses, none very busy", () => {
  const paths = runQuery(project.scenario, "source=proxy | stats count by url_path | sort -count");
  assert.ok(paths.ok && paths.kind === "table" && paths.rows[0][0] === TOP_PATH);
  const sources = runQuery(project.scenario, "source=proxy url_path=/search | stats count by src_ip | sort -count");
  assert.ok(sources.ok && sources.kind === "table");
  if (sources.ok && sources.kind === "table") {
    assert.equal(Number(sources.rows[0][1]), MAX_PER_ADDRESS);
    assert.ok(sources.rows.length > 100, "over a hundred addresses");
    assert.ok(sources.rows.filter((row) => Number(row[1]) === MAX_PER_ADDRESS).length > 10, "many addresses are as busy as the busiest");
  }
});

test("the starting firewall is wide open and fails the proxy and egress checks", () => {
  const verdict = (id: string) => evaluate(project.initial().rules, project.scenario.probes.find((probe) => probe.id === id)!).action;
  assert.equal(verdict("flood-direct"), "allow");
  assert.equal(verdict("server-egress"), "allow");
  assert.equal(verdict("customer-proxy"), "deny");
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run(actions);
  assert.deepEqual(done(state), [true, true, true, true, true]);
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-22T00:00:00Z" }], state).completedAt, "2026-12-22T00:00:00Z");
  assert.equal(run([{ type: "ticket.submit", at: "x" }], run(actions.slice(0, -1))).completedAt, null);
});

test("a fresh ticket has nothing done and opens on the SIEM", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false, false]);
  assert.equal(project.initial().tab, "siem");
});

test("mistake: answering without searching, or counting the wrong thing, does not count", () => {
  assert.deepEqual(done(run([set("zero", TOP_PATH), set("failures", "6")])).slice(0, 2), [false, false]);
  assert.equal(done(run([search("source=proxy | stats count by src_ip | sort -count"), set("zero", TOP_PATH)]))[0], false, "counting by address is not counting by path");
  assert.equal(done(run([search("source=proxy | stats count by url_path"), set("zero", "/")]))[0], false);
  assert.equal(done(run([search("source=proxy | stats count by src_ip | sort -count"), set("failures", "6")]))[1], false, "the count is not limited to the search path");
});

test("mistake: allowing the proxy but leaving the direct rule open still fails", () => {
  const keepDirect = run([allow("any", PROXY_IP, "443"), allow(PROXY_IP, WEB_IP, "8080")]);
  assert.equal(done(keepDirect)[2], false);
});

test("mistake: closing everything breaks customers, and forgetting the proxy-to-server rule breaks the shop", () => {
  const noCustomers = run([{ type: "rule.delete", id: 1 }, { type: "rule.delete", id: 2 }]);
  assert.equal(done(noCustomers)[2], false);
  const noBackend = run([{ type: "rule.delete", id: 1 }, { type: "rule.delete", id: 2 }, allow("any", PROXY_IP, "443")]);
  assert.equal(done(noBackend)[2], false);
});

test("mistake: leaving the server's outbound rule in place fails the egress task", () => {
  const keepEgress = run([{ type: "rule.delete", id: 1 }, allow("any", PROXY_IP, "443"), allow(PROXY_IP, WEB_IP, "8080")]);
  assert.equal(done(keepEgress)[2], true);
  assert.equal(done(keepEgress)[3], false);
});

test("mistake: the wrong response is not accepted", () => {
  for (const choice of ["block", "bandwidth", "restart", ""]) assert.equal(done(run([set("control", choice)]))[4], false);
});

test("state survives a reload", () => {
  const state = run(actions);
  const store = createMemoryStore();
  store.save(project.slug, state);
  assert.deepEqual(store.load(project.slug), JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(store.load(project.slug)!), [true, true, true, true, true]);
});

test("start over returns to the beginning", () => {
  assert.deepEqual(run([...actions, { type: "reset" }]), project.initial());
});

console.log(`traffic flood project: ${passed} tests passed`);
