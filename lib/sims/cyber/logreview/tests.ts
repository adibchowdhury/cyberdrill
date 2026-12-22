import assert from "node:assert/strict";
import { applyAction, replay } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findLogReviewProject } from "../projects";
import { storageKey } from "../persistence";
import { ALERTS, IDENTITY_EVENTS, QUESTIONS, SOURCES } from "./scenario";
import type { LogReviewAction, LogReviewState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

const project = findLogReviewProject("cybersecurity", "monitoring-and-detection", "logging-fundamentals", "fix-gaps-in-our-logging");
assert.ok(project, "module 30 project is registered");

const run = (actions: LogReviewAction[], from: LogReviewState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const ids = ["sources", "time", "retention", "integrity", "alerts", "questions"];
const done = (state: LogReviewState) => project.tasks.map((task) => task.check(state));
const only = (state: LogReviewState, id: string) => done(state)[ids.indexOf(id)];
const step = (state: LogReviewState, id: string) => replay(state).find((item) => item.id === id)!;

const sources: LogReviewAction[] = [
  ...SOURCES.map((source) => ({ type: "source.set", id: source.id, settings: { collect: true, owner: true, transport: "tls" } }) as LogReviewAction),
  ...IDENTITY_EVENTS.filter((event) => event.wanted).map((event) => ({ type: "identity.event", id: event.id, value: true }) as LogReviewAction),
];
const time: LogReviewAction[] = [{ type: "time.set", settings: { webSync: "chrony", domainSync: true, format: "utc" } }];
const retention: LogReviewAction[] = [{ type: "retention.set", settings: { hotDays: 90, totalDays: 365 } }];
const integrity: LogReviewAction[] = [{ type: "integrity.set", settings: { forward: true, localOnly: false, separateAdmins: true, worm: true, hashes: "apart" } }];
const alerts: LogReviewAction[] = ALERTS.filter((alert) => alert.wanted).map((alert) => ({ type: "alert.set", id: alert.id, value: true }));
const answers: LogReviewAction[] = QUESTIONS.map((item) => ({ type: "answer.set", id: item.id, value: item.answer }));
const everything = [...sources, ...time, ...retention, ...integrity, ...alerts, ...answers];

test("a fresh project has nothing done and the replay shows the gaps", () => {
  const start = project.initial();
  assert.deepEqual(done(start), ids.map(() => false));
  assert.ok(replay(start).every((item) => !item.ok));
  assert.ok(step(start, "net").text.includes("UDP") || step(start, "net").text.includes("not collected"));
});

test("a learner completing every task passes the whole replay and can submit", () => {
  const state = run(everything);
  assert.deepEqual(done(state), ids.map(() => true));
  assert.ok(replay(state).every((item) => item.ok));
  assert.equal(applyAction(project, state, { type: "ticket.submit", at: "2026-12-22T04:00:00Z" }).completedAt, "2026-12-22T04:00:00Z");
});

test("submitting before every task passes does nothing", () => {
  assert.equal(applyAction(project, run(sources), { type: "ticket.submit", at: "x" }).completedAt, null);
});

test("sources: no owner, plain UDP or TCP, a missing source or the wrong identity events fail", () => {
  assert.equal(only(run(sources), "sources"), true);
  for (const action of [
    { type: "source.set", id: "identity", settings: { owner: false } },
    { type: "source.set", id: "firewall", settings: { transport: "udp" } },
    { type: "source.set", id: "dns", settings: { transport: "tcp" } },
    { type: "source.set", id: "fileserver", settings: { collect: false } },
    { type: "source.set", id: "web", settings: { collect: false } },
    { type: "source.set", id: "cloud", settings: { collect: false } },
    { type: "identity.event", id: "every", value: true },
    { type: "identity.event", id: "failonly", value: true },
    { type: "identity.event", id: "mfa", value: false },
  ] as LogReviewAction[]) {
    assert.equal(only(run([action], run(sources)), "sources"), false, JSON.stringify(action));
  }
});

test("time: the web server clock, the domain sync and UTC are all needed", () => {
  assert.equal(only(run(time), "time"), true);
  for (const settings of [{ webSync: "" }, { domainSync: false }, { format: "local" }] as const) assert.equal(only(run([{ type: "time.set", settings }], run(time)), "time"), false);
  assert.ok(step(project.initial(), "order").text.includes("7 minutes"));
});

test("retention: set from the card rules, not from the disk, and not forever", () => {
  assert.equal(only(run(retention), "retention"), true);
  assert.equal(only(run([{ type: "retention.set", settings: { totalDays: 90, hotDays: 90 } }]), "retention"), false);
  assert.equal(only(run([{ type: "retention.set", settings: { totalDays: 0 } }], run(retention)), "retention"), false);
  assert.equal(only(run([{ type: "retention.set", settings: { hotDays: 30 } }], run(retention)), "retention"), false);
  assert.equal(only(run([{ type: "retention.set", settings: { hotDays: 365 } }], run(retention)), "retention"), false);
});

test("integrity: logs only on the machine, hashes beside the files or missing duties fail", () => {
  assert.equal(only(run(integrity), "integrity"), true);
  for (const settings of [{ forward: false }, { localOnly: true }, { separateAdmins: false }, { worm: false }, { hashes: "same" }, { hashes: "" }] as const) {
    assert.equal(only(run([{ type: "integrity.set", settings }], run(integrity)), "integrity"), false, JSON.stringify(settings));
  }
});

test("clearing a log: forwarding without the 1102 alert still leaves the replay failing", () => {
  const state = run([...integrity]);
  assert.equal(step(state, "clear").ok, false);
  assert.ok(step(state, "clear").text.includes("nobody is alerted"));
  assert.equal(step(run([...integrity, { type: "alert.set", id: "e1102", value: true }]), "clear").ok, true);
});

test("alerts: noise or a missing alert fails", () => {
  assert.equal(only(run(alerts), "alerts"), true);
  assert.equal(only(run([{ type: "alert.set", id: "allok", value: true }], run(alerts)), "alerts"), false);
  assert.equal(only(run([{ type: "alert.set", id: "quiet", value: false }], run(alerts)), "alerts"), false);
});

test("questions: a wrong or missing answer fails, unknown ids and options are ignored", () => {
  assert.equal(only(run(answers), "questions"), true);
  assert.equal(only(run([...answers, { type: "answer.set", id: "capacity", value: "a" }]), "questions"), false);
  assert.equal(only(run(answers.slice(1)), "questions"), false);
  assert.deepEqual(run([{ type: "answer.set", id: "nope", value: "x" }, { type: "answer.set", id: "capacity", value: "zzz" }]).answers, {});
});

test("invalid ids and values are ignored", () => {
  const start = project.initial();
  const state = run([
    { type: "source.set", id: "nope", settings: { collect: true } },
    { type: "source.set", id: "dns", settings: { transport: "carrier-pigeon" as never } },
    { type: "identity.event", id: "nope", value: true },
    { type: "time.set", settings: { format: "roman" as never, webSync: "ntpd" as never } },
    { type: "retention.set", settings: { hotDays: 7 as never, totalDays: 5 as never } },
    { type: "integrity.set", settings: { hashes: "cloud" as never } },
    { type: "alert.set", id: "nope", value: true },
    { type: "tab.open", tab: "nowhere" as never },
  ]);
  assert.deepEqual(state, start);
});

test("tabs are tracked as viewed", () => {
  assert.deepEqual(run([{ type: "tab.open", tab: "time" }, { type: "tab.open", tab: "time" }]).viewed, ["sources", "time"]);
});

test("state survives a reload and stays serializable", () => {
  const state = run(everything);
  const store = createMemoryStore();
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), ids.map(() => true));
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
});

test("saved state of another version, project or shape is rejected", () => {
  const good = JSON.parse(JSON.stringify(project.initial()));
  assert.ok(acceptSaved(good, project.slug));
  assert.equal(acceptSaved({ ...good, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...good, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...good, retention: null }, project.slug), null);
  assert.equal(acceptSaved({ ...good, alerts: "x" }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.ok(storageKey("user-1", project.slug, 1).includes("cybersecurity"));
});

test("reset returns the project to its start", () => {
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

console.log(`logreview: ${passed} tests passed`);
