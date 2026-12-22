import assert from "node:assert/strict";
import { accessOf, applyAction, failures, fingerprint, phone, policyText, statusOf, usbResult } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findByodProject } from "../projects";
import { storageKey } from "../persistence";
import { LOST_PHONE, PHONES, QUESTIONS, USB_DEVICES } from "./scenario";
import type { ByodAction, ByodState } from "./types";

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

const project = findByodProject("cybersecurity", "endpoint-and-host-security", "mobile-and-removable-device-security", "write-a-byod-and-usb-policy");
assert.ok(project, "module 17 project is registered");

const run = (actions: ByodAction[], from: ByodState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: ByodState) => project.tasks.map((task) => task.check(state));
const ids = ["enrol", "compliance", "access", "lost", "usb", "usb-better", "policy", "questions"];
const only = (state: ByodState, id: string) => done(state)[ids.indexOf(id)];

const enrolAll: ByodAction[] = PHONES.map((item) => ({ type: "enrol.set", id: item.id, mode: "byod" }));
const rules: ByodAction[] = [
  { type: "compliance.set", settings: { minPasscode: 6, requireEncryption: true, minIos: 17, minAndroid: 12, blockRooted: true, enforce: true } },
];
const access: ByodAction[] = [
  { type: "access.set", settings: { enabled: true, requireEnrolled: true, requireCompliant: true, mfa: "app" } },
  { type: "access.app", app: "email", value: true },
  { type: "access.app", app: "crm", value: true },
];
const lost: ByodAction[] = [
  { type: "lost.mark" },
  { type: "lost.lock" },
  { type: "lost.revoke" },
  { type: "lost.wipe", kind: "selective" },
  { type: "lost.refresh" },
  { type: "lost.record", value: "yes" },
];
const usb: ByodAction[] = [
  { type: "usb.set", settings: { storage: "block", blockHid: true } },
  ...["i1", "i2", "i3"].map((id) => ({ type: "usb.approve", id, value: true }) as ByodAction),
];
const better: ByodAction[] = [{ type: "usb.set", settings: { logging: true, scan: true, cloud: true, loan: true } }];
const policy: ByodAction[] = [
  { type: "policy.set", settings: { reportHours: 1, privacy: "work-only", exceptions: true, reviewMonths: 12, owner: "it-security" } },
  { type: "policy.publish" },
];
const answers: ByodAction[] = QUESTIONS.map((item) => ({ type: "answer.set", id: item.id, value: item.answer }));
const everything = [...enrolAll, ...rules, ...access, ...lost, ...usb, ...better, ...policy, ...answers];

test("a fresh project has no completed task and the phones start unmanaged", () => {
  assert.deepEqual(done(project.initial()), ids.map(() => false));
  assert.ok(PHONES.every((item) => statusOf(project.initial(), item) === "unmanaged"));
  assert.equal(PHONES.length, 12);
  assert.equal(USB_DEVICES.filter((device) => device.source === "personal").length, 9);
});

test("a learner completing every task can submit the ticket", () => {
  const state = run(everything);
  assert.deepEqual(done(state), ids.map(() => true));
  assert.equal(applyAction(project, state, { type: "ticket.submit", at: "2026-12-22T01:00:00Z" }).completedAt, "2026-12-22T01:00:00Z");
});

test("submitting before every task passes does nothing", () => {
  assert.equal(applyAction(project, run(enrolAll), { type: "ticket.submit", at: "x" }).completedAt, null);
});

test("baseline rules make exactly the weak phones non-compliant, with reasons", () => {
  const state = run([...enrolAll, ...rules]);
  const bad = PHONES.filter((item) => statusOf(state, item) === "non-compliant").map((item) => item.id);
  assert.deepEqual(bad, ["p1", "p5", "p6", "p8", "p10", "p11"]);
  assert.ok(failures(state, phone("p1")!)[0].includes("4 digits"));
  assert.ok(failures(state, phone("p11")!).includes("no passcode"));
  assert.ok(failures(state, phone("p10")!).includes("rooted or jailbroken"));
  assert.ok(failures(state, phone("p8")!).some((reason) => reason.includes("Android 9")));
});

test("mistake: enrolling without enforcing leaves the rules as advice", () => {
  const advice = run([...enrolAll, { type: "compliance.set", settings: { ...{ minPasscode: 6, requireEncryption: true, minIos: 17, minAndroid: 12, blockRooted: true }, enforce: false } }, ...access]);
  assert.equal(only(advice, "compliance"), false);
  assert.equal(only(advice, "access"), false, "rooted phone still gets email");
  assert.equal(accessOf(advice, phone("p10")!).email, true);
});

test("mistake: a four-digit passcode rule or a weak OS floor does not pass", () => {
  for (const settings of [{ minPasscode: 4 }, { minIos: 16 }, { minAndroid: 10 }, { requireEncryption: false }, { blockRooted: false }] as const) {
    const state = run([...enrolAll, ...rules, { type: "compliance.set", settings }]);
    assert.equal(only(state, "compliance"), false, JSON.stringify(settings));
  }
});

test("mistake: conditional access that allows SMS only, one app, or unenrolled phones fails", () => {
  const base = run([...enrolAll, ...rules, ...access]);
  assert.equal(only(base, "access"), true);
  assert.equal(only(applyAction(project, base, { type: "access.set", settings: { mfa: "sms" } }), "access"), false);
  assert.equal(only(applyAction(project, base, { type: "access.app", app: "crm", value: false }), "access"), false);
  assert.equal(only(applyAction(project, base, { type: "access.set", settings: { requireCompliant: false } }), "access"), false);
  assert.equal(only(applyAction(project, base, { type: "access.set", settings: { requireEnrolled: false } }), "access"), false);
});

test("conditional access blocks unenrolled and non-compliant phones and lets good ones in", () => {
  const state = run([...enrolAll, ...rules, ...access, { type: "enrol.set", id: "p2", mode: "" }]);
  assert.equal(accessOf(state, phone("p2")!).email, false, "unenrolled");
  assert.equal(accessOf(state, phone("p10")!).crm, false, "rooted");
  assert.equal(accessOf(state, phone("p3")!).crm, true, "compliant");
  assert.equal(only(state, "access"), true, "the rule is right; the unenrolled phone is simply outside it");
  assert.equal(only(state, "enrol"), false);
});

test("a task about access also fails while a phone is unenrolled", () => {
  assert.equal(only(run([...rules, ...access]), "access"), false);
});

test("lost phone: the full procedure passes and the sessions end", () => {
  const state = run([...enrolAll, ...lost]);
  assert.equal(only(state, "lost"), true);
  assert.deepEqual(accessOf(state, phone(LOST_PHONE)!).email, false);
});

test("lost phone: nothing works on a phone that is not enrolled", () => {
  const state = run(lost);
  assert.deepEqual(state.lost, project.initial().lost);
  assert.equal(only(state, "lost"), false);
});

test("lost phone: skipping lock, revoke, wipe check or incident note fails", () => {
  const without = (type: string) => run([...enrolAll, ...lost.filter((action) => action.type !== type)]);
  for (const type of ["lost.mark", "lost.lock", "lost.revoke", "lost.wipe", "lost.record"]) assert.equal(only(without(type), "lost"), false, type);
  const noRefresh = run([...enrolAll, ...lost.filter((action) => action.type !== "lost.refresh")]);
  assert.equal(noRefresh.lost.wipe, "selective-pending");
  assert.equal(only(noRefresh, "lost"), false, "a sent wipe is not a finished wipe until the status is checked");
});

test("mistake: a full wipe on a BYOD phone fails, and the drill can be reset and redone", () => {
  const wrong = run([...enrolAll, { type: "lost.mark" }, { type: "lost.lock" }, { type: "lost.revoke" }, { type: "lost.wipe", kind: "full" }, { type: "lost.refresh" }, { type: "lost.record", value: "yes" }]);
  assert.equal(wrong.lost.wipe, "full-done");
  assert.equal(only(wrong, "lost"), false);
  assert.equal(only(applyAction(project, wrong, { type: "lost.wipe", kind: "selective" }), "lost"), false, "a second wipe is ignored");
  assert.equal(only(run(lost, applyAction(project, wrong, { type: "lost.reset" })), "lost"), true);
});

test("lost phone: the incident note must match what the MDM shows (the phone was encrypted)", () => {
  for (const value of ["no", "unchecked"] as const) {
    assert.equal(only(run([...enrolAll, ...lost, { type: "lost.record", value }]), "lost"), false, value);
  }
});

test("usb: block plus the three approved drives and no HID passes; each mistake fails", () => {
  const state = run(usb);
  assert.equal(only(state, "usb"), true);
  assert.ok(USB_DEVICES.filter((device) => device.source === "personal").every((device) => usbResult(state, device).outcome === "blocked"));
  assert.ok(["i1", "i2", "i3"].every((id) => usbResult(state, USB_DEVICES.find((device) => device.id === id)!).outcome === "allowed"));
  assert.equal(only(run(usb.slice(0, 1)), "usb"), false, "ban with nothing approved locks out the encrypted loan drives");
  assert.equal(only(run(usb.filter((action) => !(action.type === "usb.set"))), "usb"), false, "approved but storage still open");
  assert.equal(only(run([...usb, { type: "usb.set", settings: { storage: "readonly" } }]), "usb"), false, "read-only still lets sticks in");
  assert.equal(only(run([...usb, { type: "usb.set", settings: { blockHid: false } }]), "usb"), false, "keyboard-pretending cable");
  assert.equal(only(run([...usb, { type: "usb.approve", id: "s1", value: true }]), "usb"), false, "a personal unencrypted stick on the allow list");
  assert.equal(only(run([...usb, { type: "usb.approve", id: "i2", value: false }]), "usb"), false, "an IT drive left off the list");
});

test("mistake: a USB ban with no alternative, log or scan does not pass the second USB task", () => {
  assert.equal(only(run(usb), "usb-better"), false);
  assert.equal(only(run([...usb, ...better]), "usb-better"), true);
  for (const key of ["logging", "scan", "cloud", "loan"] as const) {
    assert.equal(only(run([...better, { type: "usb.set", settings: { [key]: false } }]), "usb-better"), false, key);
  }
});

test("policy: it must match the controls, so changing a control after publishing makes it stale", () => {
  const state = run([...enrolAll, ...rules, ...access, ...usb, ...better, ...policy]);
  assert.equal(only(state, "policy"), true);
  assert.equal(only(applyAction(project, state, { type: "compliance.set", settings: { minPasscode: 8 } }), "policy"), false);
  assert.equal(only(applyAction(project, state, { type: "policy.publish" }), "policy"), true);
  assert.equal(only(applyAction(project, run(policy), { type: "usb.approve", id: "i1", value: true }), "policy"), false);
  assert.notEqual(fingerprint(state), fingerprint(project.initial()));
});

test("policy: each rule the lessons warn about must be written properly", () => {
  const base = run(policy);
  for (const settings of [{ reportHours: 48 }, { reportHours: 0 }, { privacy: "everything" }, { privacy: "" }, { exceptions: false }, { reviewMonths: 0 }, { owner: "" }] as const) {
    assert.equal(only(run([{ type: "policy.set", settings }, { type: "policy.publish" }], base), "policy"), false, JSON.stringify(settings));
  }
  const unpublished = run(policy.filter((action) => action.type !== "policy.publish"));
  assert.equal(only(unpublished, "policy"), false);
});

test("policy text is written from the settings the learner configured", () => {
  const text = policyText(run([...enrolAll, ...rules, ...access, ...usb, ...better, ...policy])).join("\n");
  assert.ok(text.includes("passcode of 6+ digits") && text.includes("within one hour") && text.includes("cannot read personal messages"));
  assert.ok(text.includes("conditional access, MDM compliance, USB device control"));
  assert.ok(policyText(project.initial()).join("\n").includes("no passcode rule"));
});

test("questions: a wrong or missing answer fails, unknown ids and options are ignored", () => {
  assert.equal(only(run(answers), "questions"), true);
  assert.equal(only(run([...answers, { type: "answer.set", id: "sms", value: "cost" }]), "questions"), false);
  assert.equal(only(run(answers.slice(1)), "questions"), false);
  const ignored = run([{ type: "answer.set", id: "nope", value: "x" }, { type: "answer.set", id: "sms", value: "nonsense" }]);
  assert.deepEqual(ignored.answers, {});
});

test("invalid settings and ids are ignored", () => {
  const start = project.initial();
  const state = run([
    { type: "enrol.set", id: "p99", mode: "byod" },
    { type: "enrol.set", id: "p1", mode: "robot" as never },
    { type: "compliance.set", settings: { minPasscode: 3 as never, minIos: 99 as never } },
    { type: "access.app", app: "chat", value: true },
    { type: "usb.approve", id: "zz", value: true },
    { type: "usb.set", settings: { storage: "wide-open" as never } },
    { type: "tab.open", tab: "nowhere" as never },
  ]);
  assert.deepEqual(state, start);
});

test("unenrolling Ayo's phone discards its lost-phone progress", () => {
  const state = run([...enrolAll, ...lost, { type: "enrol.set", id: LOST_PHONE, mode: "" }]);
  assert.deepEqual(state.lost, project.initial().lost);
});

test("tabs are tracked as viewed", () => {
  const state = run([{ type: "tab.open", tab: "usb" }, { type: "tab.open", tab: "usb" }]);
  assert.deepEqual(state.viewed, ["devices", "usb"]);
  assert.equal(state.tab, "usb");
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
  assert.equal(acceptSaved({ ...good, usb: { ...good.usb, approved: "no" } }, project.slug), null);
  assert.equal(acceptSaved({ ...good, enrol: null }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.ok(storageKey("user-1", project.slug, 1).includes("cybersecurity"));
});

test("reset returns the project to its start", () => {
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

test("scenario uses fictional names only and no real-looking addresses", () => {
  assert.ok(USB_DEVICES.every((device) => !/@|\d+\.\d+\.\d+\.\d+/.test(device.label + device.serial)));
});

console.log(`byod: ${passed} tests passed`);
