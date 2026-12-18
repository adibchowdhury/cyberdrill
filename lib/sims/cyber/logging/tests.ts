import assert from "node:assert/strict";
import { applyAction, rulesAfterReboot, sampleEvents, sysmonConfig, testResult } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findLoggingProject } from "../projects";
import { AUDIT_SUBCATEGORIES, CATEGORIES, LINUX_RULES, ONE_GB, SYSMON_EVENTS } from "./scenario";
import type { LoggingAction, LoggingState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL logging project: ${name}`);
    throw error;
  }
}

const project = findLoggingProject("cybersecurity", "endpoint-and-host-security", "endpoint-logging-with-sysmon-and-auditd", "turn-on-useful-endpoint-logs");
assert.ok(project, "module 18 project is registered");

function run(actions: LoggingAction[], from: LoggingState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: LoggingState) => project!.tasks.map((task) => task.check(state));

const eventsTask: LoggingAction[] = [...CATEGORIES.filter((item) => item.needed).map((item) => ({ type: "category.set", category: item.id, value: true }) as LoggingAction), { type: "ntp.set", value: true }];
const windowsTask: LoggingAction[] = [
  { type: "audit.set", subcategory: "logon", value: "both" },
  { type: "audit.set", subcategory: "special-logon", value: "success" },
  { type: "audit.set", subcategory: "process-creation", value: "success" },
  { type: "audit.set", subcategory: "user-account", value: "success" },
  { type: "audit.set", subcategory: "group-management", value: "success" },
  { type: "cmdline.set", value: true },
  { type: "logsize.set", bytes: ONE_GB },
];
const sysmonTask: LoggingAction[] = [
  { type: "sysmon.event", event: "process", value: "all" },
  { type: "sysmon.event", event: "network", value: "filtered" },
  { type: "sysmon.event", event: "file-create", value: "filtered" },
  { type: "sysmon.event", event: "dns", value: "all" },
  { type: "sysmon.install" },
];
const auditdTask: LoggingAction[] = [
  ...LINUX_RULES.filter((rule) => rule.good).map((rule) => ({ type: "rule.set", rule: rule.id, value: "on" }) as LoggingAction),
  { type: "linux.persistence", value: "rules-d" },
  { type: "journal.set", value: "persistent" },
];
const forwardTask: LoggingAction[] = [
  { type: "forward.windows", value: "wef" },
  { type: "forward.syslog", value: "tls" },
  { type: "collector.admin", value: "separate" },
  { type: "alert.silence", value: true },
  { type: "test.send", host: "windows" },
  { type: "test.send", host: "linux" },
];
const reportTask: LoggingAction[] = [
  {
    type: "note.set",
    value: "Logging summary. NFS-FS01: Logon, process creation (4688 with command line) and group changes are audited, and Sysmon event 1 records hashes. Example: 4624 type 10 for j.okafor. NFS-APP02: auditd watches passwd, shadow, group, sudoers and sshd_config from rules.d. Both hosts forward to the collector over WEF and TLS.",
  },
];
const everything = [...eventsTask, ...windowsTask, ...sysmonTask, ...auditdTask, ...forwardTask, ...reportTask];

test("scenario data is consistent", () => {
  for (const list of [CATEGORIES, AUDIT_SUBCATEGORIES, SYSMON_EVENTS, LINUX_RULES]) assert.equal(new Set(list.map((item) => item.id)).size, list.length);
  assert.ok(CATEGORIES.filter((item) => item.needed).length === 8 && CATEGORIES.some((item) => !item.needed));
  assert.ok(AUDIT_SUBCATEGORIES.some((item) => item.id === "logon" && item.current === "success"), "Logon starts with success only");
  assert.ok(SYSMON_EVENTS.some((item) => item.number === 7 && !item.accept.includes("all")));
});

test("a fresh project has no completed task", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false, false, false]);
});

test("each task completes only with the learner's own work", () => {
  assert.deepEqual(done(run(eventsTask)), [true, false, false, false, false, false]);
  assert.deepEqual(done(run(windowsTask)), [false, true, false, false, false, false]);
  assert.deepEqual(done(run(sysmonTask)), [false, false, true, false, false, false]);
  assert.deepEqual(done(run(auditdTask)), [false, false, false, true, false, false]);
  assert.deepEqual(done(run(forwardTask)), [false, false, false, false, true, false]);
  assert.deepEqual(done(run(reportTask)), [false, false, false, false, false, true]);
});

test("events: noisy or personal data choices, or a missing category or clock, fail", () => {
  for (const noisy of CATEGORIES.filter((item) => !item.needed)) assert.equal(done(run([...eventsTask, { type: "category.set", category: noisy.id, value: true }]))[0], false, noisy.id);
  assert.equal(done(run(eventsTask.slice(1)))[0], false, "log clearing missing");
  assert.equal(done(run(eventsTask.slice(0, -1)))[0], false, "no time source");
  assert.equal(done(run([...eventsTask, { type: "category.set", category: "logons", value: false }]))[0], false);
});

test("windows: the defaults miss process creation, the command line and a big enough log", () => {
  assert.equal(project.initial().audit.logon, "success");
  assert.equal(done(run(windowsTask.filter((a) => a.type !== "cmdline.set")))[1], false, "4688 without the command line");
  assert.equal(done(run([...windowsTask, { type: "logsize.set", bytes: 134217728 }]))[1], false, "128 MB is overwritten within hours");
  assert.equal(done(run([...windowsTask, { type: "audit.set", subcategory: "logon", value: "success" }]))[1], false, "failures are needed too");
  assert.equal(done(run([...windowsTask, { type: "audit.set", subcategory: "process-creation", value: "none" }]))[1], false);
  assert.equal(done(run([...windowsTask, { type: "logsize.set", bytes: 4 * ONE_GB }]))[1], true);
});

test("windows: auditing file access on the file server is noise and fails", () => {
  assert.equal(done(run([...windowsTask, { type: "audit.set", subcategory: "file-system", value: "both" }]))[1], false);
  assert.equal(done(run([...windowsTask, { type: "audit.set", subcategory: "handle", value: "success" }]))[1], false);
});

test("sysmon: installing without events, filtering process creation, DLL logging and broad exclusions fail", () => {
  assert.equal(done(run([{ type: "sysmon.install" }]))[2], false, "no configuration");
  assert.equal(done(run(sysmonTask.slice(0, -1)))[2], false, "not installed");
  assert.equal(done(run([...sysmonTask, { type: "sysmon.event", event: "process", value: "filtered" }]))[2], false);
  assert.equal(done(run([...sysmonTask, { type: "sysmon.event", event: "network", value: "off" }]))[2], false, "event 3 is off by default");
  assert.equal(done(run([...sysmonTask, { type: "sysmon.event", event: "image-load", value: "all" }]))[2], false, "every DLL load");
  assert.equal(done(run([...sysmonTask, { type: "sysmon.event", event: "image-load", value: "filtered" }]))[2], true);
  assert.equal(done(run([...sysmonTask, { type: "sysmon.exclusion", value: "windows-folder" }]))[2], false);
  assert.equal(done(run([...sysmonTask, { type: "sysmon.exclusion", value: "powershell" }]))[2], false);
  assert.equal(done(run([...sysmonTask, { type: "sysmon.exclusion", value: "update-agent" }]))[2], true, "a narrow exclusion is fine");
});

test("sysmon: the configuration shown follows the choices", () => {
  const xml = sysmonConfig(run([...sysmonTask, { type: "sysmon.exclusion", value: "powershell" }]));
  assert.match(xml, /<ProcessCreate onmatch="exclude" \/>/);
  assert.match(xml, /<NetworkConnect onmatch="include">/);
  assert.match(xml, /powershell\.exe/);
  assert.doesNotMatch(sysmonConfig(project.initial()), /ProcessCreate/);
});

test("auditd: auditctl alone is lost at reboot, watching everything and a missing rule fail", () => {
  const rulesOnly = run(auditdTask.map((a) => (a.type === "linux.persistence" ? { type: "linux.persistence", value: "auditctl" } : a)) as LoggingAction[]);
  assert.equal(done(rulesOnly)[3], false);
  assert.deepEqual(rulesAfterReboot(rulesOnly), []);
  assert.equal(rulesAfterReboot(run(auditdTask)).length, 6);
  assert.equal(done(run([...auditdTask, { type: "rule.set", rule: "everything", value: "on" }]))[3], false);
  for (const rule of LINUX_RULES.filter((item) => item.good)) assert.equal(done(run([...auditdTask, { type: "rule.set", rule: rule.id, value: "off" }]))[3], false, rule.id);
  assert.equal(done(run(auditdTask.filter((a) => a.type !== "journal.set")))[3], false, "journal still memory only");
});

test("forward: UDP loses the message, an unconfigured host sends nothing, a shared admin or no alert fails", () => {
  assert.equal(done(run([...forwardTask, { type: "forward.syslog", value: "udp" }, { type: "test.send", host: "linux" }]))[4], false);
  assert.equal(done(run([...forwardTask, { type: "forward.windows", value: "none" }]))[4], false);
  assert.equal(done(run([...forwardTask, { type: "collector.admin", value: "shared" }]))[4], false);
  assert.equal(done(run([...forwardTask, { type: "alert.silence", value: false }]))[4], false);
  assert.equal(done(run(forwardTask.slice(0, 5)))[4], false, "never tested the Linux host");
  assert.equal(done(run(forwardTask.filter((a) => a.type === "forward.windows" || a.type === "forward.syslog" || a.type === "collector.admin" || a.type === "alert.silence")))[4], false, "never sent a test event");
});

test("forward: a test result goes stale when the forwarding setting changes", () => {
  const tested = run(forwardTask);
  assert.equal(tested.tests.windows, "arrived");
  assert.equal(run([{ type: "forward.windows", value: "agent" }], tested).tests.windows, undefined);
  assert.equal(run([{ type: "forward.syslog", value: "tcp" }], tested).tests.linux, undefined);
  assert.equal(run([{ type: "forward.syslog", value: "tcp" }], tested).tests.windows, "arrived");
});

test("forward: the Windows test event needs Logon auditing, otherwise there is nothing to forward", () => {
  const noLogon = run([{ type: "audit.set", subcategory: "logon", value: "none" }, { type: "forward.windows", value: "wef" }]);
  assert.equal(testResult(noLogon, "windows"), "no-event");
  assert.equal(testResult(run([{ type: "forward.windows", value: "agent" }]), "windows"), "arrived");
  assert.equal(testResult(project.initial(), "windows"), "lost");
  assert.equal(testResult(project.initial(), "linux"), "lost");
  assert.equal(testResult(run([{ type: "forward.syslog", value: "tcp" }]), "linux"), "arrived");
});

test("report: needs the example events and the sources", () => {
  const text = reportTask[0].type === "note.set" ? reportTask[0].value : "";
  assert.equal(done(run([{ type: "note.set", value: "Logs are on." }]))[5], false);
  for (const word of ["4624", "4688", "Sysmon", "auditd"]) assert.equal(done(run([{ type: "note.set", value: text.replace(word, "x") }]))[5], false, word);
  assert.equal(run([{ type: "note.set", value: "a".repeat(5000) }]).note.length, 4000);
});

test("sample events follow what is switched on", () => {
  assert.equal(sampleEvents(project.initial()).filter((item) => item.text.startsWith("4688")).length, 0);
  const configured = run(everything);
  const samples = sampleEvents(configured).map((item) => item.text).join("\n");
  assert.match(samples, /4688[^\n]*Command line: cmd\.exe/);
  assert.match(samples, /Sysmon 1/);
  assert.match(samples, /key="identity"/);
  assert.doesNotMatch(sampleEvents(run(everything.filter((a) => a.type !== "cmdline.set"))).map((item) => item.text).join("\n"), /Command line:/);
});

test("invalid actions change nothing", () => {
  const start = project.initial();
  assert.deepEqual(run([{ type: "category.set", category: "nope", value: true }]), start);
  assert.deepEqual(run([{ type: "audit.set", subcategory: "nope", value: "both" }]), start);
  assert.deepEqual(run([{ type: "audit.set", subcategory: "logon", value: "all" as never }]), start);
  assert.deepEqual(run([{ type: "logsize.set", bytes: 7 }]), start);
  assert.deepEqual(run([{ type: "sysmon.event", event: "nope", value: "all" }]), start);
  assert.deepEqual(run([{ type: "sysmon.exclusion", value: "everything" as never }]), start);
  assert.deepEqual(run([{ type: "rule.set", rule: "nope", value: "on" }]), start);
  assert.deepEqual(run([{ type: "linux.persistence", value: "" }]), start);
  assert.deepEqual(run([{ type: "forward.syslog", value: "ftp" as never }]), start);
  assert.deepEqual(run([{ type: "tool.open", tool: "nope" as never }]), start);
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
  assert.deepEqual(done(loaded!), [true, true, true, true, true, true]);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
  assert.equal(acceptSaved({ ...state, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...state, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...state, audit: [] }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

console.log(`cyber logging project: ${passed} tests passed`);
