import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { coverage, idsOf, overload, tuned, totalAlerts } from "./ids";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findSocProject } from "../projects";
import { SCANNER_IP, SID_DB, SID_SCAN, SID_SSH, SID_TOMCAT, SSH_ATTACKER_IP } from "./scenarios/ids-northwind";
import type { SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL IDS project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "network-defence", "ids-and-ips-for-defenders", "place-and-tune-an-ids") as SocProject;
assert.ok(project, "module 21 project is registered");
const ids = project.scenario.ids!;

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state, project.scenario)]));
const sensor = (point: string, method: "span" | "tap" | null = "span"): SocAction => ({ type: "ids.sensor", point, method });
const add = (kind: "disable" | "suppress" | "threshold" | "priority", sid: number, extra: { ip?: string; seconds?: number; level?: "low" | "medium" | "high" } = {}, reason = "Checked the traffic first"): SocAction => ({ type: "ids.entry.add", kind, sid, reason, ...extra });

const placement = [sensor("dmz", "tap"), sensor("servers"), { type: "ids.mgmt", net: "security" } as SocAction];
const tuning = [
  add("suppress", SID_SCAN, { ip: SCANNER_IP }, "Weekly authorised scan, approved by Ben"),
  add("disable", SID_TOMCAT, {}, "No Tomcat runs on the DMZ"),
  add("threshold", SID_SSH, { seconds: 60 }, "One alert per source per minute"),
  add("priority", SID_DB, { level: "high" }, "Only app servers should connect here"),
];
const everything: SocAction[] = [...placement, ...tuning, { type: "ids.replay" }, { type: "finding.set", field: "control", value: "ids-first" }];

test("a fresh project has nothing done, so no check passes by itself", () => {
  const start = project.initial();
  assert.ok(Object.values(done(start)).every((value) => !value), JSON.stringify(done(start)));
  assert.equal(idsOf(start).sensors.length, 0);
});

test("a learner who does the work completes every task and can submit", () => {
  const state = run(everything);
  assert.ok(Object.values(done(state)).every(Boolean), JSON.stringify(done(state)));
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-22T00:00:00Z" }], state).completedAt, "2026-12-22T00:00:00Z");
  assert.equal(totalAlerts(ids, state), 14 + 20 + 3, "the trial now raises the staff PC sweep, the SSH burst limited to one a minute and the database alert");
});

test("the trial matches the numbers in Ben's summary", () => {
  const counts = Object.fromEntries(tuned(ids, project.initial()).map((row) => [row.group.id, row.before]));
  assert.deepEqual(counts, { scanner: 3980, "staff-sweep": 14, tomcat: 1420, ssh: 610, db: 3 });
  assert.equal(ids.groups.find((group) => group.id === "ssh")!.src, SSH_ATTACKER_IP);
});

test("sensors at the core mirror more than the port can carry and drop packets", () => {
  assert.ok(overload(ids, "core") >= 30, "about a third of the mirrored traffic is lost");
  assert.equal(overload(ids, "servers"), 0);
  const state = run([sensor("core")]);
  assert.ok(coverage(ids, state).every((row) => row.seen === false), "an overloaded sensor does not count as seeing the traffic");
  const result = done(state);
  assert.equal(result.cover, false);
  assert.equal(result.capacity, false);
});

test("a sensor only on the internet side misses the traffic inside", () => {
  const state = run([sensor("edge")]);
  const seen = Object.fromEntries(coverage(ids, state).map((row) => [row.flow.id, row.seen]));
  assert.deepEqual(seen, { shop: true, ssh: true, db: false, sweep: false });
  assert.equal(done(state).cover, false);
});

test("the sensor budget is enforced and a removed sensor frees a place", () => {
  const four = run([sensor("edge"), sensor("dmz"), sensor("staff"), sensor("servers")]);
  assert.equal(idsOf(four).sensors.length, 3);
  assert.match(idsOf(four).message, /budget/);
  const swapped = run([sensor("staff", null), sensor("servers")], four);
  assert.equal(idsOf(swapped).sensors.length, 3);
});

test("management traffic on the staff VLAN or in band is not accepted", () => {
  assert.equal(done(run([{ type: "ids.mgmt", net: "staff" }])).mgmt, false);
  assert.equal(done(run([{ type: "ids.mgmt", net: "inband" }])).mgmt, false);
  assert.equal(done(run([{ type: "ids.mgmt", net: "nonsense" }])).mgmt, false);
});

test("suppressing the whole network hides the staff PC's scan and fails the task", () => {
  const state = run([add("suppress", SID_SCAN, { ip: "10.20.0.0/16" })]);
  assert.equal(tuned(ids, state).find((row) => row.group.id === "staff-sweep")!.after, 0);
  assert.equal(done(state).scanner, false);
});

test("disabling the scan rule, or any rule that catches a real attack, fails", () => {
  assert.equal(done(run([add("disable", SID_SCAN)])).scanner, false);
  const noisy = run([...placement, ...tuning, add("disable", SID_SSH), { type: "ids.replay" }, { type: "finding.set", field: "control", value: "ids-first" }]);
  assert.equal(done(noisy).ssh, false);
  assert.equal(done(noisy).replay, false);
});

test("a threshold of one alert per hour or per second does not satisfy the SSH task as written", () => {
  assert.equal(done(run([add("threshold", SID_SSH, { seconds: 3600 })])).ssh, false);
  assert.equal(done(run([add("threshold", SID_SSH, { seconds: 1 })])).ssh, false);
  assert.equal(done(run([add("threshold", SID_SSH, { seconds: 60 })])).ssh, true);
});

test("a change without a reason is refused, and a bad address or window is refused", () => {
  const empty = run([add("disable", SID_TOMCAT, {}, "short")]);
  assert.equal(idsOf(empty).entries.length, 0);
  assert.match(idsOf(empty).message, /why/);
  assert.equal(idsOf(run([add("suppress", SID_SCAN, { ip: "any" })])).entries.length, 0);
  assert.equal(idsOf(run([add("suppress", SID_SCAN, { ip: "scanner" })])).entries.length, 0);
  assert.equal(idsOf(run([add("threshold", SID_SSH, { seconds: 0 })])).entries.length, 0);
  assert.equal(idsOf(run([add("disable", 42)])).entries.length, 0);
});

test("setting a rule to drop fails the replay check, and the learner starts in detection mode", () => {
  assert.ok(Object.values(idsOf(project.initial()).modes).every((mode) => mode === "alert"));
  const dropped = run([{ type: "ids.mode", sid: SID_SSH, mode: "drop" }, ...everything]);
  assert.equal(done(dropped).replay, false);
  const back = run([{ type: "ids.mode", sid: SID_SSH, mode: "alert" }, ...everything], dropped);
  assert.equal(done(back).replay, true);
});

test("changing the tuning after the replay means the replay must be run again", () => {
  const state = run([...everything, add("priority", SID_SSH, { level: "high" }, "Raise this one too")]);
  assert.equal(done(state).replay, false);
  assert.equal(done(run([{ type: "ids.replay" }], state)).replay, true);
});

test("starting as an inline IPS that drops everything is not accepted", () => {
  for (const wrong of ["ips-all", "ips-staff", "ids-only"]) assert.equal(done(run([{ type: "finding.set", field: "control", value: wrong }])).start, false, wrong);
});

test("removing an entry undoes its effect", () => {
  const state = run(tuning);
  const removed = run([{ type: "ids.entry.remove", id: idsOf(state).entries[1].id }], state);
  assert.equal(done(removed).tomcat, false);
  assert.deepEqual(done(run([{ type: "ids.entry.remove", id: 999 }], state)), done(state));
});

test("work survives a reload and a different project's saved state is not accepted", () => {
  const store = createMemoryStore();
  const state = run(everything);
  store.save(project.slug, state);
  const loaded = store.load(project.slug)!;
  assert.deepEqual(idsOf(loaded), idsOf(state));
  assert.ok(Object.values(done(loaded)).every(Boolean));
  assert.equal(acceptSaved(JSON.parse(JSON.stringify(state)), "other-project"), null);
  assert.equal(store.load("other-project"), null);
});

test("reset starts the project over", () => {
  const state = run([...everything, { type: "reset" }]);
  assert.equal(idsOf(state).entries.length, 0);
  assert.equal(state.findings.control, "");
});

test("tabs are limited to the IDS tab and findings", () => {
  assert.deepEqual(project.tabs, ["ids", "findings"]);
  assert.equal(run([{ type: "tab.open", tab: "siem" }]).tab, "ids");
});

console.log(`IDS project: ${passed} tests passed`);
