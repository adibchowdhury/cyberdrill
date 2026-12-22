import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { createMemoryStore } from "./persistence";
import { runQuery } from "./query";
import { findSocProject } from "../projects";
import { ALERT_CDN, ALERT_HIT, ALERT_SHARED, CDN_IP, HIT_CONNECTIONS, HIT_HOST, HIT_IP, REPORT_AGENT, REPORT_DOMAIN, REPORT_IP, SHARED_HOST, SHARED_IP } from "./scenarios/threat-report";
import type { SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL threat report project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "monitoring-and-detection", "threat-intelligence", "use-a-threat-report") as SocProject;
assert.ok(project, "module 38 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const search = (query: string): SocAction => ({ type: "search.run", query });
const set = (field: "ip" | "account" | "failures" | "control" | "zero", value: string): SocAction => ({ type: "finding.set", field, value });

const hunt: SocAction[] = [
  search(`source=firewall dst_ip=${REPORT_IP} | stats count by src_ip`),
  search(`source=dns query=${REPORT_DOMAIN}`),
  search(`source=proxy user_agent=${REPORT_AGENT} | stats count by src_ip`),
  search("source=windows_security event_id=4688 parent=WINWORD.EXE process=powershell.exe"),
];
const verdicts: SocAction[] = [
  { type: "alert.close", id: ALERT_HIT, verdict: "escalate", note: "Domain, User-Agent and address all match, and Word started PowerShell first" },
  { type: "alert.close", id: ALERT_SHARED, verdict: "false-positive", note: "" },
  { type: "alert.close", id: ALERT_CDN, verdict: "false-positive", note: "" },
];
const everything = [...hunt, ...verdicts, set("zero", HIT_HOST), set("account", SHARED_HOST), set("control", "ask")];

test("the address alone matches two hosts, and only one also matches the domain, agent and behaviour", () => {
  const rows = (query: string) => {
    const result = runQuery(project.scenario, query);
    assert.ok(result.ok && result.kind === "table", query);
    return result.ok && result.kind === "table" ? Object.fromEntries(result.rows) : {};
  };
  assert.deepEqual(rows(`source=firewall dst_ip=${REPORT_IP} | stats count by src_ip`), { [HIT_IP]: String(HIT_CONNECTIONS), [SHARED_IP]: "4" });
  assert.deepEqual(rows(`source=proxy user_agent=${REPORT_AGENT} | stats count by src_ip`), { [HIT_IP]: String(HIT_CONNECTIONS) });
  assert.deepEqual(rows(`source=dns query=${REPORT_DOMAIN} | stats count by src_ip`), { [HIT_IP]: "1" });
  const behaviour = runQuery(project.scenario, "event_id=4688 parent=WINWORD.EXE process=powershell.exe");
  assert.ok(behaviour.ok && behaviour.matched === 1);
  const word = runQuery(project.scenario, "event_id=4688 process=WINWORD.EXE");
  assert.ok(word.ok && word.matched >= 12, "Word starts all day, so the parent alone proves nothing");
});

test("every address is private or reserved for documentation", () => {
  for (const ip of [HIT_IP, SHARED_IP]) assert.match(ip, /^10\./);
  for (const ip of [REPORT_IP, CDN_IP]) assert.match(ip, /^(198\.51\.100|192\.0\.2)\./);
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run(everything);
  assert.deepEqual(done(state), [true, true, true, true, true, true, true]);
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-22T00:00:00Z" }], state).completedAt, "2026-12-22T00:00:00Z");
  assert.equal(run([{ type: "ticket.submit", at: "x" }], run(everything.slice(0, -1))).completedAt, null);
});

test("a fresh ticket has nothing done and opens on the alert queue", () => {
  assert.deepEqual(done(project.initial()), Array(7).fill(false));
  assert.equal(project.initial().tab, "alerts");
});

test("mistake: searching for something else, or a different address, is not the indicator sweep", () => {
  assert.equal(done(run([search("source=firewall dst_ip=192.0.2.150 | stats count by src_ip")]))[0], false);
  assert.equal(done(run([search(`source=firewall dst_ip=${REPORT_IP}`)]))[0], false, "count by source to see who connected");
  assert.equal(done(run([search("source=dns query=nothing.example")]))[1], false);
  assert.equal(done(run([search("source=proxy user_agent=Mozilla*")]))[2], false);
});

test("mistake: the parent alone, without the script interpreter, is not the behaviour hunt", () => {
  assert.equal(done(run([search("source=windows_security event_id=4688 parent=WINWORD.EXE")]))[3], false);
  assert.equal(done(run([search("source=windows_security event_id=4688 process=powershell.exe")]))[3], false);
});

test("mistake: treating every address match as an attack, or none as one, gets the verdicts wrong", () => {
  const all = run([
    { type: "alert.close", id: ALERT_HIT, verdict: "escalate", note: "matched an indicator from the report" },
    { type: "alert.close", id: ALERT_SHARED, verdict: "escalate", note: "same address as the report" },
    { type: "alert.close", id: ALERT_CDN, verdict: "false-positive", note: "" },
  ]);
  assert.equal(done(all)[4], false);
  const none = run([{ type: "alert.close", id: ALERT_HIT, verdict: "false-positive", note: "shared hosting" }, ...verdicts.slice(1)]);
  assert.equal(done(none)[4], false);
  assert.equal(done(run([{ type: "alert.close", id: ALERT_HIT, verdict: "escalate", note: "bad" }, ...verdicts.slice(1)]))[4], false, "the evidence must be written down");
});

test("mistake: swapping the two hosts is not accepted", () => {
  assert.equal(done(run([set("zero", SHARED_HOST), set("account", HIT_HOST)]))[5], false);
  assert.equal(done(run([set("zero", HIT_HOST)]))[5], false);
});

test("mistake: forwarding a TLP:AMBER report is not accepted", () => {
  for (const choice of ["forward", "relabel", "stix", ""]) assert.equal(done(run([set("control", choice)]))[6], false);
});

test("state survives a reload", () => {
  const state = run(everything);
  const store = createMemoryStore();
  store.save(project.slug, state);
  assert.deepEqual(store.load(project.slug), JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(store.load(project.slug)!), Array(7).fill(true));
});

test("start over returns to the beginning", () => {
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

console.log(`threat report project: ${passed} tests passed`);
