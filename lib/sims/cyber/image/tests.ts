import assert from "node:assert/strict";
import { applyAction, neededServicesDisabled, unneededServicesStillOn } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findImageProject } from "../projects";
import { ACCOUNTS, ACL_ENTRIES, PATCH_ITEMS, REVIEW_DATE, SERVICES } from "./scenario";
import type { ImageAction, ImageState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL image project: ${name}`);
    throw error;
  }
}

const project = findImageProject("cybersecurity", "security-foundations", "operating-system-security-basics", "review-a-new-laptop-build");
assert.ok(project, "module 3 project is registered");

function run(actions: ImageAction[], from: ImageState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: ImageState) => project!.tasks.map((task) => task.check(state));

const accountsTask: ImageAction[] = ACCOUNTS.map((account) => ({ type: "account.set", account: account.id, value: account.correct }));
const filesTask: ImageAction[] = ACL_ENTRIES.map((entry) => ({ type: "acl.set", entry: entry.id, value: entry.correct }));
const servicesTask: ImageAction[] = SERVICES.filter((service) => !service.needed).map((service) => ({ type: "service.set", service: service.id, value: "disabled" }));
const patchesTask: ImageAction[] = [{ type: "updates.resume", value: true }, ...PATCH_ITEMS.map((item) => ({ type: "patch.set", item: item.id, value: item.correct }) as ImageAction)];
const reportTask: ImageAction[] = [
  {
    type: "note.set",
    value: `Image review, checked ${REVIEW_DATE}. Disable Administrator and imaging-setup, and remove staff-user and svc-backup from Administrators (least privilege). Remove Everyone and the individual entry from the Finance folder, and give Auditors read only. Disable Telnet, Simple TCP/IP, FTP and Remote Registry. Install the December update and the browser update, restart for the driver, resume updates, and replace the unsupported label software.`,
  },
];
const everything = [...accountsTask, ...filesTask, ...servicesTask, ...patchesTask, ...reportTask];

test("scenario data is consistent", () => {
  for (const list of [ACCOUNTS, ACL_ENTRIES, SERVICES, PATCH_ITEMS]) assert.equal(new Set(list.map((item) => item.id)).size, list.length);
  assert.ok(ACCOUNTS.filter((account) => account.groups.includes("Administrators")).length >= 4);
  assert.ok(SERVICES.some((service) => service.name === "Spooler" && service.needed), "a needed service that looks tempting to disable");
  assert.ok(SERVICES.every((service) => service.needed || service.status === "Running"));
  // 8 December 2026 is the second Tuesday of the month: the Patch Tuesday the review compares against
  assert.equal(new Date("2026-12-08T00:00:00Z").getUTCDay(), 2);
  assert.equal(new Date(`${REVIEW_DATE}T00:00:00Z`).getUTCDay(), 2);
});

test("a fresh project has no completed task", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false, false]);
});

test("each task completes only with the learner's own work", () => {
  assert.deepEqual(done(run(accountsTask)), [true, false, false, false, false]);
  assert.deepEqual(done(run(filesTask)), [false, true, false, false, false]);
  assert.deepEqual(done(run(servicesTask)), [false, false, true, false, false]);
  assert.deepEqual(done(run(patchesTask)), [false, false, false, true, false]);
  assert.deepEqual(done(run(reportTask)), [false, false, false, false, true]);
});

test("accounts: leaving the built-in or setup account, or the everyday account as administrator, fails", () => {
  assert.equal(done(run([...accountsTask, { type: "account.set", account: "administrator", value: "keep" }]))[0], false);
  assert.equal(done(run([...accountsTask, { type: "account.set", account: "setup", value: "remove-admin" }]))[0], false, "an unused account should be disabled");
  assert.equal(done(run([...accountsTask, { type: "account.set", account: "staff", value: "keep" }]))[0], false, "daily-use administrator");
});

test("accounts: disabling the backup service account breaks the backup, so it fails", () => {
  assert.equal(done(run([...accountsTask, { type: "account.set", account: "svc-backup", value: "disable" }]))[0], false);
  assert.equal(done(run([...accountsTask, { type: "account.set", account: "itadmin", value: "disable" }]))[0], false, "IT loses its admin account");
  assert.equal(done(run(accountsTask.slice(1)))[0], false, "an account with no decision");
});

test("files: Everyone, individual users and write access for auditors fail", () => {
  assert.equal(done(run([...filesTask, { type: "acl.set", entry: "everyone", value: "read" }]))[1], false, "Everyone with read is still too wide");
  assert.equal(done(run([...filesTask, { type: "acl.set", entry: "jlee", value: "modify" }]))[1], false);
  assert.equal(done(run([...filesTask, { type: "acl.set", entry: "auditors", value: "modify" }]))[1], false);
  assert.equal(done(run([...filesTask, { type: "acl.set", entry: "finance", value: "read" }]))[1], false, "the working group can no longer work");
  assert.equal(done(run([...filesTask, { type: "acl.set", entry: "admins", value: "remove" }]))[1], false, "IT locked out");
  assert.equal(done(run([...filesTask, { type: "acl.set", entry: "system", value: "remove" }]))[1], false, "the OS locked out");
});

test("services: leaving one unneeded service on, or disabling a needed one, fails", () => {
  assert.equal(done(run(servicesTask.slice(1)))[2], false);
  assert.deepEqual(unneededServicesStillOn(run(servicesTask.slice(1))), ["TlntSvr"]);
  assert.deepEqual(unneededServicesStillOn(run(servicesTask)), []);
  for (const needed of SERVICES.filter((service) => service.needed)) {
    const state = run([...servicesTask, { type: "service.set", service: needed.id, value: "disabled" }]);
    assert.equal(done(state)[2], false, needed.name);
    assert.deepEqual(neededServicesDisabled(state), [needed.name]);
  }
  assert.equal(done(run([...servicesTask, { type: "service.set", service: "spooler", value: "manual" }]))[2], true, "other startup types are allowed");
});

test("patches: wrong verdicts, or leaving updates paused, fail", () => {
  assert.equal(done(run([...patchesTask, { type: "patch.set", item: "os", value: "current" }]))[3], false, "the missing December update");
  assert.equal(done(run([...patchesTask, { type: "patch.set", item: "driver", value: "current" }]))[3], false, "pending restart ignored");
  assert.equal(done(run([...patchesTask, { type: "patch.set", item: "legacy", value: "missing" }]))[3], false, "end-of-life software has no update to install");
  assert.equal(done(run([...patchesTask, { type: "patch.set", item: "defender", value: "missing" }]))[3], false);
  assert.equal(done(run([...patchesTask, { type: "updates.resume", value: false }]))[3], false, "updates still paused");
  assert.equal(done(run(patchesTask.slice(0, 3)))[3], false, "incomplete");
});

test("report: must be dated and name the principle and the findings", () => {
  const text = reportTask[0].type === "note.set" ? reportTask[0].value : "";
  assert.equal(done(run([{ type: "note.set", value: "Fix everything soon." }]))[4], false);
  assert.equal(done(run([{ type: "note.set", value: text.replace(REVIEW_DATE, "today") }]))[4], false, "no date checked");
  assert.equal(done(run([{ type: "note.set", value: text.replace(/least privilege/g, "tidy") }]))[4], false);
  assert.equal(done(run([{ type: "note.set", value: text.replace(/Telnet/g, "a service") }]))[4], false);
  assert.equal(done(run([{ type: "note.set", value: text.replace(/Everyone/g, "all users") }]))[4], false);
  assert.equal(run([{ type: "note.set", value: "a".repeat(5000) }]).note.length, 4000);
});

test("invalid actions change nothing", () => {
  const start = project.initial();
  assert.deepEqual(run([{ type: "account.set", account: "root", value: "disable" }]), start);
  assert.deepEqual(run([{ type: "account.set", account: "guest", value: "delete" as never }]), start);
  assert.deepEqual(run([{ type: "acl.set", entry: "nobody", value: "read" }]), start);
  assert.deepEqual(run([{ type: "acl.set", entry: "jlee", value: "777" as never }]), start);
  assert.deepEqual(run([{ type: "service.set", service: "nope", value: "disabled" }]), start);
  assert.deepEqual(run([{ type: "patch.set", item: "os", value: "fixed" as never }]), start);
  assert.deepEqual(run([{ type: "tool.open", tool: "nope" as never }]), start);
});

test("tools are tracked as viewed", () => {
  const state = run([{ type: "tool.open", tool: "files" }, { type: "tool.open", tool: "files" }]);
  assert.deepEqual(state.viewed, ["accounts", "files"]);
  assert.equal(state.tool, "files");
});

test("the ticket submits only when every task is done, and only once", () => {
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-17T00:00:00Z" }]).completedAt, null);
  const submitted = run([...everything, { type: "ticket.submit", at: "2026-12-17T00:00:00Z" }]);
  assert.equal(submitted.completedAt, "2026-12-17T00:00:00Z");
  assert.equal(applyAction(project, submitted, { type: "ticket.submit", at: "2027-01-01T00:00:00Z" }).completedAt, "2026-12-17T00:00:00Z");
});

test("state survives a reload and reset starts over", () => {
  const store = createMemoryStore();
  const state = run(everything);
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), [true, true, true, true, true]);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
  assert.equal(acceptSaved({ ...state, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...state, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...state, acl: [] }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

console.log(`cyber image project: ${passed} tests passed`);
