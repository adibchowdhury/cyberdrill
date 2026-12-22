import assert from "node:assert/strict";
import { applyAction, coveragePercent, isBroadPath, runHunt } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findEdrProject } from "../projects";
import { storageKey } from "../persistence";
import { CHECKS, SUSPECT_FILE, SUSPECT_HASH } from "./scenario";
import type { EdrAction, EdrState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL edr project: ${name}`);
    throw error;
  }
}

const project = findEdrProject("cybersecurity", "endpoint-and-host-security", "edr-operations-and-response-at-scale", "fix-edr-coverage-gaps-and-exclusions");
assert.ok(project, "module 15 project is registered");

function run(actions: EdrAction[], from: EdrState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: EdrState) => project!.tasks.map((task) => task.check(state));
const ids = project.tasks.map((task) => task.id);
const failing = (state: EdrState) => ids.filter((_, index) => !done(state)[index]);
const lr = (input: string): EdrAction => ({ type: "lr.run", input });
const host = (state: EdrState, name: string) => state.hosts.find((item) => item.name === name)!;

const hunt: EdrAction = { type: "hunt.run", query: 'DeviceInfo | where Timestamp > ago(30d) | summarize arg_max(Timestamp, *) by DeviceId | project DeviceName, OSPlatform, OnboardingStatus, SensorHealthState, Timestamp | where SensorHealthState != "Active"' };
const proxy: EdrAction[] = [{ type: "proxy.set", allowed: true }, { type: "host.restart", host: "DC02" }, { type: "host.restart", host: "WEB01" }];
const onboard: EdrAction[] = [{ type: "host.onboard", host: "SQL-PRD02" }, { type: "host.onboard", host: "WEB02" }, { type: "image.set", on: true }];
const tamper: EdrAction[] = [{ type: "host.tamper", host: "BKP01" }];
const retire: EdrAction[] = [{ type: "host.retire", host: "PRINT03" }];
const exception: EdrAction[] = [{ type: "host.exception", host: "FS-OLD01", owner: "Finance IT", review: "2027-03-31", compensating: true }];
const exclusions: EdrAction[] = [
  { type: "exclusion.remove", id: "ex1" },
  { type: "exclusion.remove", id: "ex2" },
  { type: "exclusion.add", host: "FS01", path: "D:\\BackupAgent\\Cache", owner: "file-server team", reason: "Vendor-documented backup agent cache folder", ticket: "CHG-2210", review: "2027-06-30" },
];
const response: EdrAction[] = [lr("isolate"), lr("processes"), lr("connections"), lr(`getfile ${SUSPECT_FILE}`), lr(`hash ${SUSPECT_FILE}`)];
const note: EdrAction = { type: "note.set", value: `Analyst on call, 21 Dec. Isolated APP-FIN02, listed processes and connections, then collected svc_update.exe (SHA-256 ${SUSPECT_HASH}). Host left isolated for the incident lead.` };
const roles: EdrAction[] = ["Marcus", "Elena", "Tomas", "Aisha", "Ben", "Chloe", "Dev"].map((name) => ({ type: "role.set", name, role: "viewer" }) as EdrAction);
const checks: EdrAction[] = CHECKS.map((item) => ({ type: "check.answer", id: item.id, choice: item.answer }) as EdrAction);
const everything = [hunt, ...proxy, ...onboard, ...tamper, ...retire, ...exception, ...exclusions, ...response, note, ...roles, ...checks];

test("a fresh project has gaps and no task is done", () => {
  const state = project.initial();
  assert.deepEqual(done(state), ids.map(() => false));
  assert.equal(coveragePercent(state), 57);
});

test("a learner completing every task can submit and finish", () => {
  const state = run(everything);
  assert.deepEqual(failing(state), []);
  assert.equal(coveragePercent(state), 92);
  const finished = run([{ type: "ticket.submit", at: "2026-12-21T10:00:00Z" }], state);
  assert.equal(finished.completedAt, "2026-12-21T10:00:00Z");
});

test("the ticket cannot be submitted until every task passes", () => {
  assert.equal(run([...proxy, { type: "ticket.submit", at: "now" }]).completedAt, null);
});

test("each task fails alone until its own work is done", () => {
  const partial = run([hunt]);
  assert.deepEqual(done(partial).filter(Boolean).length, 1);
  assert.ok(failing(run([...proxy, ...onboard])).includes("exclusions"));
});

test("hunting: a query without the non-Active filter or with take is not exact", () => {
  const all = runHunt(project.initial(), "DeviceInfo | where Timestamp > ago(30d)");
  assert.equal(all.exact, false);
  const taken = runHunt(project.initial(), 'DeviceInfo | where SensorHealthState != "Active" | take 1');
  assert.equal(taken.exact, false);
  assert.equal(taken.hunt.rows.length, 1);
  const good = runHunt(project.initial(), 'DeviceInfo | where SensorHealthState != "Active"');
  assert.equal(good.exact, true);
  assert.deepEqual(good.hunt.rows.map((row) => row[0]).sort(), ["DC02", "WEB01"]);
});

test("hunting: a 7-day window misses the silent domain controller, so it is not exact", () => {
  const week = runHunt(project.initial(), 'DeviceInfo | where Timestamp > ago(7d) | where SensorHealthState != "Active"');
  assert.deepEqual(week.hunt.rows.map((row) => row[0]), ["WEB01"]);
  assert.equal(week.exact, false);
});

test("hunting: never-seen servers cannot appear in a query, only in the server list", () => {
  const result = runHunt(project.initial(), "DeviceInfo");
  const names = result.hunt.rows.map((row) => row[0]);
  assert.ok(!names.includes("SQL-PRD02") && !names.includes("FS-OLD01") && !names.includes("PRINT03"));
});

test("hunting: unknown tables, columns and operators are refused with a hint", () => {
  assert.match(runHunt(project.initial(), "DeviceProcessEvents | take 5").hunt.error ?? "", /DeviceInfo/);
  assert.match(runHunt(project.initial(), "DeviceInfo | where Colour == \"red\"").hunt.error ?? "", /Column/);
  assert.match(runHunt(project.initial(), "DeviceInfo | frobnicate").hunt.error ?? "", /does not understand/);
  assert.match(runHunt(project.initial(), "").hunt.error ?? "", /table name/);
});

test("fixing the print server or a web server first fails the order task", () => {
  const state = run([{ type: "host.onboard", host: "WEB02" }, ...proxy, ...onboard]);
  assert.ok(failing(state).includes("first-fix"));
  const right = run([...proxy, ...onboard]);
  assert.ok(!failing(right).includes("first-fix"));
});

test("a restart does nothing while the proxy still blocks the EDR service", () => {
  const state = run([{ type: "host.restart", host: "DC02" }]);
  assert.equal(host(state, "DC02").health, "inactive");
  assert.match(state.message, /blocked at the proxy/);
  assert.deepEqual(state.fixLog, []);
});

test("an unsupported server cannot be onboarded and a live server cannot be retired", () => {
  const state = run([{ type: "host.onboard", host: "FS-OLD01" }]);
  assert.equal(host(state, "FS-OLD01").health, "never");
  assert.match(state.message, /does not support it/);
  const kept = run([{ type: "host.retire", host: "DC02" }]);
  assert.equal(host(kept, "DC02").retired, false);
  assert.match(kept.message, /hide the gap/);
  assert.equal(run([{ type: "host.retire", host: "FS-OLD01" }]).hosts.find((item) => item.name === "FS-OLD01")!.retired, false);
});

test("deleting stale records is not a way to raise coverage", () => {
  const state = run([...proxy, ...onboard, ...tamper, ...retire, ...exclusions, { type: "host.retire", host: "FS-OLD01" }]);
  assert.equal(host(state, "FS-OLD01").retired, false);
  assert.ok(failing(state).includes("exception"));
  assert.ok(failing(state).includes("coverage"));
});

test("accepted risk needs an owner, a future review date and compensating controls", () => {
  const base = { type: "host.exception", host: "FS-OLD01", owner: "Finance IT", review: "2027-03-31", compensating: true } as const;
  assert.ok(host(run([base]), "FS-OLD01").exception);
  assert.equal(host(run([{ ...base, owner: "" }]), "FS-OLD01").exception, null);
  assert.equal(host(run([{ ...base, review: "2025-01-01" }]), "FS-OLD01").exception, null);
  assert.equal(host(run([{ ...base, review: "soon" }]), "FS-OLD01").exception, null);
  assert.equal(host(run([{ ...base, compensating: false }]), "FS-OLD01").exception, null);
  assert.equal(host(run([{ ...base, host: "DC02" }]), "DC02").exception, null);
});

test("tamper protection must be on for every server", () => {
  assert.ok(failing(run([...proxy, ...onboard, ...retire, ...exception, ...exclusions])).includes("tamper"));
});

test("exclusions: broad paths are refused and unlisted paths are not accepted", () => {
  for (const path of ["D:\\", "D:", "C:\\Users", "C:\\Temp", "D:\\Shares\\*", "C:\\"]) assert.equal(isBroadPath(path), true, path);
  assert.equal(isBroadPath("D:\\BackupAgent\\Cache"), false);
  const add = (path: string): EdrAction => ({ type: "exclusion.add", host: "FS01", path, owner: "file-server team", reason: "Vendor documented folder", ticket: "CHG-2210", review: "2027-06-30" });
  assert.equal(run([add("D:\\")]).exclusions.length, 2);
  assert.match(run([add("D:\\")]).message, /too broad/);
  assert.equal(run([add("D:\\Shares\\Finance")]).exclusions.length, 2);
  assert.match(run([add("D:\\Shares\\Finance")]).message, /vendor/);
  assert.equal(run([add("D:\\BackupAgent\\Cache")]).exclusions.length, 3);
});

test("exclusions: the right one needs owner, reason, ticket and a future review date, and the old ones must go", () => {
  const incomplete = run([{ type: "exclusion.remove", id: "ex1" }, { type: "exclusion.remove", id: "ex2" }, { type: "exclusion.add", host: "FS01", path: "D:\\BackupAgent\\Cache", owner: "file-server team", reason: "Vendor documented folder", ticket: "", review: "2027-06-30" }]);
  assert.equal(incomplete.exclusions.length, 0);
  const keptOld = run([{ type: "exclusion.remove", id: "ex1" }, { type: "exclusion.add", host: "FS01", path: "D:\\BackupAgent\\Cache", owner: "file-server team", reason: "Vendor documented folder", ticket: "CHG-1", review: "2027-06-30" }]);
  assert.ok(failing(keptOld).includes("exclusions"));
  assert.ok(failing(run([{ type: "exclusion.remove", id: "ex1" }, { type: "exclusion.remove", id: "ex2" }])).includes("exclusions"));
});

test("live response: order matters", () => {
  const wrong = run([lr("processes"), lr("connections"), lr("isolate"), lr(`getfile ${SUSPECT_FILE}`), lr(`hash ${SUSPECT_FILE}`)]);
  assert.ok(failing(wrong).includes("response-order"));
  const noIsolate = run([lr("processes"), lr("connections"), lr(`getfile ${SUSPECT_FILE}`), lr(`hash ${SUSPECT_FILE}`)]);
  assert.ok(failing(noIsolate).includes("response-order"));
  assert.ok(!failing(run(response)).includes("response-order"));
});

test("live response: deleting before collecting destroys the evidence for good", () => {
  const state = run([lr("isolate"), lr("processes"), lr("connections"), lr(`delete ${SUSPECT_FILE}`), lr(`getfile ${SUSPECT_FILE}`), lr(`hash ${SUSPECT_FILE}`)]);
  assert.equal(state.deletedEarly, true);
  assert.ok(failing(state).includes("response-order"));
  assert.match(state.console.map((line) => line.text).join("\n"), /deleted before it was collected/);
});

test("live response: hash needs the file, release is the lead's call, unknown actions are refused", () => {
  const early = run([lr(`hash ${SUSPECT_FILE}`)]);
  assert.equal(early.hashed, false);
  const released = run([...response, lr("release")]);
  assert.equal(host(released, "APP-FIN02").isolated, true);
  assert.ok(!failing(released).includes("response-order"));
  assert.match(run([lr("format c:")]).console.at(-1)!.text, /not a console action/);
  assert.equal(run([lr("")]).console.length, 0);
});

test("evidence note must name the file, the hash, the isolation and who did it", () => {
  const weak = run([{ type: "note.set", value: "Looked at the server and it seemed fine, nothing else to say about it really at all." }]);
  assert.ok(failing(weak).includes("note"));
  assert.ok(!failing(run([note])).includes("note"));
  assert.ok(failing(run([{ type: "note.set", value: `Analyst: collected svc_update.exe with hash ${SUSPECT_HASH}, nothing more to report on this host today.` }])).includes("note"));
});

test("roles: eight responders is too many, none is too few", () => {
  assert.ok(failing(project.initial()).includes("roles"));
  assert.ok(!failing(run(roles)).includes("roles"));
  const none = run([...roles, { type: "role.set", name: "Priya", role: "viewer" }]);
  assert.ok(failing(none).includes("roles"));
  assert.ok(failing(run([...roles, { type: "role.set", name: "Marcus", role: "responder" }, { type: "role.set", name: "Elena", role: "responder" }])).includes("roles"));
});

test("final check: a wrong answer does not pass", () => {
  const wrong = run([{ type: "check.answer", id: "list", choice: "a" }, ...checks.slice(1)]);
  assert.ok(failing(wrong).includes("final-check"));
  assert.ok(!failing(run(checks)).includes("final-check"));
  assert.equal(run([{ type: "check.answer", id: "nope" as never, choice: "a" }]).checks.list, undefined);
});

test("state survives a reload and stays serializable", () => {
  const state = run(everything);
  const store = createMemoryStore();
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(failing(loaded!), []);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
});

test("saved state of another version, project or shape is rejected", () => {
  const good = JSON.parse(JSON.stringify(project.initial()));
  assert.ok(acceptSaved(good, project.slug));
  assert.equal(acceptSaved({ ...good, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...good, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...good, hosts: "none" }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.ok(storageKey("user-1", project.slug, 1).includes("cybersecurity"));
});

test("reset returns the project to its start", () => {
  assert.deepEqual(run([...proxy, ...onboard, { type: "reset" }]), project.initial());
});

console.log(`cyber edr project: ${passed} tests passed`);
