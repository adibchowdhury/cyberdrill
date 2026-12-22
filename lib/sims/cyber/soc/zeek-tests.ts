import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { createMemoryStore } from "./persistence";
import { runQuery } from "./query";
import { findSocProject } from "../projects";
import { ALERT_ID, BEACON_COUNT, BEACON_IP, LAPTOP_IP, UPDATER_ALERT_ID, UPDATER_IP, ZEEK_EVENTS } from "./scenarios/zeek-beacon";
import type { SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL zeek beacon project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "network-defence", "network-security-monitoring-with-zeek-and-suricata", "find-the-beacon-in-the-zeek-logs") as SocProject;
assert.ok(project, "module 27 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const search = (query: string): SocAction => ({ type: "search.run", query });
const set = (field: "ip" | "account" | "failures" | "control" | "zero", value: string): SocAction => ({ type: "finding.set", field, value });
const pair = `src_ip=${LAPTOP_IP} dst_ip=${BEACON_IP}`;

const searches: SocAction[] = [
  search(`source=zeek_conn src_ip=${LAPTOP_IP}`),
  search(`source=zeek_conn src_ip=${LAPTOP_IP} | stats count by dst_ip | sort -count`),
  search(`source=zeek_conn ${pair} | stats count by gap | sort gap`),
  search(`source=zeek_ssl ${pair} | dedup server_name`),
  search("source=zeek_ssl | dedup src_ip | stats count by ja4"),
];
const verdicts: SocAction[] = [
  { type: "alert.close", id: ALERT_ID, verdict: "escalate", note: "Regular 49 to 71 s gaps, new domain, rare fingerprint" },
  { type: "alert.close", id: UPDATER_ALERT_ID, verdict: "false-positive", note: "" },
];
const evidence: SocAction[] = [set("zero", LAPTOP_IP), set("ip", BEACON_IP), set("account", "files.example.net"), set("failures", String(BEACON_COUNT))];
const everything = [...searches, ...verdicts, ...evidence, set("control", "escalate")];

test("the logs show a jittered beacon, a regular update check and human browsing", () => {
  const table = (query: string) => {
    const result = runQuery(project.scenario, query);
    assert.ok(result.ok && result.kind === "table", query);
    return result.ok && result.kind === "table" ? result.rows : [];
  };
  const gaps = table(`source=zeek_conn ${pair} | stats count by gap`).map(([gap]) => Number(gap)).filter((gap) => !Number.isNaN(gap));
  assert.ok(Math.min(...gaps) >= 49 && Math.max(...gaps) <= 71, "beacon gaps stay between 49 and 71 seconds");
  assert.ok(gaps.length > 15, "the gaps vary, so it is jitter and not an exact interval");
  const update = table(`source=zeek_conn src_ip=${UPDATER_IP} | stats count by gap`).map(([gap]) => Number(gap)).filter((gap) => !Number.isNaN(gap));
  assert.ok(Math.min(...update) >= 299 && Math.max(...update) <= 301, "the update check is regular to within a second");
  assert.ok(BEACON_COUNT >= 1380 && BEACON_COUNT <= 1500, `about 1,400 connections, got ${BEACON_COUNT}`);
  const hosts = Object.fromEntries(table("source=zeek_ssl | dedup src_ip | stats count by ja4").map(([ja4, count]) => [ja4, Number(count)]));
  assert.equal(Object.values(hosts).filter((count) => count === 1).length, 1, "exactly one host has a fingerprint no one else has");
  assert.equal(runQuery(project.scenario, `source=zeek_conn ${pair}`).ok && (runQuery(project.scenario, `source=zeek_conn ${pair}`) as { matched: number }).matched, BEACON_COUNT);
});

test("every conn record has a matching ssl record and every address is private or documentation", () => {
  const conns = ZEEK_EVENTS.filter((event) => event.source === "zeek_conn");
  const ssls = new Set(ZEEK_EVENTS.filter((event) => event.source === "zeek_ssl").map((event) => event.fields.uid));
  assert.ok(conns.every((event) => ssls.has(event.fields.uid)));
  assert.equal(new Set(conns.map((event) => event.fields.uid)).size, conns.length, "uids are unique");
  const ok = /^(?:10\.|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.)/;
  assert.ok(ZEEK_EVENTS.every((event) => [event.fields.src_ip, event.fields.dst_ip].filter(Boolean).every((ip) => ok.test(ip))));
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run(everything);
  assert.deepEqual(done(state), [true, true, true, true, true, true, true, true]);
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-22T00:00:00Z" }], state).completedAt, "2026-12-22T00:00:00Z");
  assert.equal(run([{ type: "ticket.submit", at: "x" }], run([...searches, ...verdicts, ...evidence])).completedAt, null);
});

test("a fresh ticket has nothing done and opens on the alert queue", () => {
  assert.deepEqual(done(project.initial()), new Array(8).fill(false));
  assert.equal(project.initial().tab, "alerts");
});

test("mistake: searching other hosts or other logs is not the evidence for the laptop", () => {
  assert.equal(done(run([search("source=zeek_conn src_ip=10.20.30.99")]))[0], false);
  assert.equal(done(run([search(`source=proxy src_ip=${LAPTOP_IP}`)]))[0], false);
  assert.equal(done(run([search(`source=zeek_conn src_ip=${LAPTOP_IP} | stats count by src_ip`)]))[1], false);
  assert.equal(done(run([search(`source=zeek_conn src_ip=${UPDATER_IP} | stats count by gap`)]))[2], false, "the gaps must be for the suspicious pair");
});

test("mistake: looking for exact intervals or only counting connections does not show the rhythm", () => {
  assert.equal(done(run([search(`source=zeek_conn ${pair} gap=60`)]))[2], false);
  assert.equal(done(run([search(`source=zeek_conn ${pair} | stats count by dst_port`)]))[2], false);
});

test("mistake: the fingerprint check needs one count per host, not per connection", () => {
  assert.equal(done(run([search("source=zeek_ssl | stats count by ja4")]))[4], false);
  assert.equal(done(run([search("source=zeek_conn | dedup src_ip | stats count by dst_ip")]))[4], false);
});

test("mistake: judging by severity or by regularity alone gets the verdicts wrong", () => {
  const wrong = run([
    { type: "alert.close", id: ALERT_ID, verdict: "false-positive", note: "only low severity so ignore it" },
    { type: "alert.close", id: UPDATER_ALERT_ID, verdict: "escalate", note: "medium severity and perfectly regular" },
  ]);
  assert.equal(done(wrong)[5], false);
  assert.equal(done(run([{ type: "alert.close", id: ALERT_ID, verdict: "escalate", note: "bad" }, verdicts[1]]))[5], false, "the evidence must be written down");
  assert.equal(done(run([{ type: "alert.close", id: ALERT_ID, verdict: "true-positive", note: "Regular gaps, new domain, rare fingerprint" }, verdicts[1]]))[5], false, "a lead is escalated, not closed as handled");
});

test("mistake: the wrong host, address, name or count does not pass the evidence", () => {
  const good = [set("zero", LAPTOP_IP), set("ip", BEACON_IP), set("account", "files.example.net"), set("failures", String(BEACON_COUNT))];
  assert.equal(done(run(good))[6], true);
  assert.equal(done(run([...good, set("zero", UPDATER_IP)]))[6], false);
  assert.equal(done(run([...good, set("ip", "198.51.100.10")]))[6], false);
  assert.equal(done(run([...good, set("account", "updates.example.org")]))[6], false);
  assert.equal(done(run([...good, set("failures", "288")]))[6], false);
  assert.equal(done(run([...good, set("failures", `${BEACON_COUNT + 1}`)]))[6], false);
});

test("mistake: blocking at once, closing, or allow-listing is not the first action", () => {
  for (const choice of ["block", "close", "allow", ""]) assert.equal(done(run([set("control", choice)]))[7], false);
  assert.equal(done(run([set("control", "escalate")]))[7], true);
});

test("state survives a reload", () => {
  const state = run(everything);
  const store = createMemoryStore();
  store.save(project.slug, state);
  assert.deepEqual(store.load(project.slug), JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(store.load(project.slug)!), new Array(8).fill(true));
});

test("start over returns to the beginning", () => {
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

console.log(`zeek beacon project: ${passed} tests passed`);
