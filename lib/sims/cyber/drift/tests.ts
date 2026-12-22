import assert from "node:assert/strict";
import { applyAction, baselineComplete, controlResult, daysFromToday, exceptionProblems, runCommand } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findDriftProject } from "../projects";
import { CONTROLS } from "./scenario";
import type { DriftAction, DriftState, Exception } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL drift project: ${name}`);
    throw error;
  }
}

const project = findDriftProject("cybersecurity", "endpoint-and-host-security", "secure-configuration-management", "stop-configuration-drift");
assert.ok(project, "module 16 project is registered");

function run(actions: DriftAction[], from: DriftState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const cmd = (input: string): DriftAction => ({ type: "console.run", input });
const done = (state: DriftState) => project!.tasks.map((task) => task.check(state));
const scan = (host: string) => cmd(`ssh ${host} sudo oscap xccdf eval --profile cis_level1_server`);

const rightBaseline: DriftAction[] = [cmd("benchmark show sshroot"), ...CONTROLS.map((item) => ({ type: "baseline.set", control: item.id, value: item.right }) as DriftAction)];
const rightException: Exception = { host: "web-03", control: "port8080", compensating: "firewall", owner: "ines", review: "2027-03-10" };
const rightException_actions: DriftAction[] = [{ type: "exception.add", exception: rightException }, cmd("ssh web-03 sudo ufw allow from 192.0.2.0/24 to any port 8080 proto tcp")];
const find: DriftAction[] = [scan("web-01"), scan("web-02"), scan("web-03"), cmd("ssh web-02 sudo aide --check"), { type: "escalate.toggle", id: "audit-off" }, { type: "escalate.toggle", id: "tmpfix" }];
const fix: DriftAction[] = ["web-01", "web-02", "web-03"].flatMap((host) => [cmd(`ansible-playbook baseline.yml --check --diff --limit ${host}`), cmd(`ansible-playbook baseline.yml --limit ${host}`), scan(host)]);
const schedule: DriftAction[] = [
  { type: "schedule.frequency", value: "weekly" },
  { type: "schedule.afterChange", value: true },
  { type: "schedule.scope", host: "web-04", value: true },
];

test("a new project has no task done", () => {
  assert.deepEqual(done(project!.initial()), [false, false, false, false, false]);
});

test("scans and playbooks refuse to run before the baseline is written", () => {
  const state = run([scan("web-01"), cmd("ansible-playbook baseline.yml --check")]);
  assert.equal(state.ran.length, 0);
  assert.ok(state.console.filter((line) => line.kind === "error").length >= 2);
  assert.equal(baselineComplete(state), false);
});

test("the benchmark reference prints rule, audit and remediation", () => {
  const out = runCommand(project!.initial(), "benchmark show telnet");
  assert.ok(out.lines.join("\n").includes("Remediation: apt purge telnet"));
  assert.equal(runCommand(project!.initial(), "benchmark show nothing").error, true);
});

test("vendor defaults are not accepted as baseline decisions", () => {
  const state = run([cmd("benchmark list"), ...CONTROLS.map((item) => ({ type: "baseline.set", control: item.id, value: "default" }) as DriftAction)]);
  assert.equal(done(state)[0], false);
  assert.equal(run([{ type: "baseline.set", control: "sshroot", value: "banana" }]).baseline.sshroot, "");
});

test("the baseline task needs the benchmark read and every decision right", () => {
  assert.equal(done(run(rightBaseline))[0], true);
  assert.equal(done(run(rightBaseline.slice(1)))[0], false);
});

test("the scan finds the drift on WEB-02 and passes the exception-free servers", () => {
  const state = run([...rightBaseline, scan("web-02")]);
  const out = state.console.map((line) => line.text).join("\n");
  assert.ok(out.includes("Result: 1 of 6 passed, 5 failed."), out);
  assert.equal(controlResult(state, "web-01", "sshpass"), "fail");
  assert.equal(controlResult(state, "web-01", "sshroot"), "pass");
});

test("AIDE on WEB-02 lists the files that changed, and a clean server shows none", () => {
  const state = run([...rightBaseline, cmd("ssh web-02 sudo aide --check"), cmd("ssh web-04 sudo aide --check")]);
  const out = state.console.map((line) => line.text).join("\n");
  assert.ok(out.includes("/etc/audit/auditd.conf") && out.includes("/home/tmpfix/.ssh/authorized_keys"));
  assert.ok(out.includes("no differences"));
});

test("the find task needs all scans, the file check and exactly the two compromise signs sent on", () => {
  assert.equal(done(run([...rightBaseline, ...find]))[1], true);
  assert.equal(done(run([...rightBaseline, ...find, { type: "escalate.toggle", id: "telnet" }]))[1], false);
  assert.equal(done(run([...rightBaseline, ...find.slice(0, 3), { type: "escalate.toggle", id: "audit-off" }, { type: "escalate.toggle", id: "tmpfix" }]))[1], false);
});

test("a dry run changes nothing and lists what would change", () => {
  const state = run([...rightBaseline, cmd("ansible-playbook baseline.yml --check --diff --limit web-02")]);
  assert.equal(state.servers["web-02"].sshroot, "yes");
  assert.ok(state.console.some((line) => line.text.includes("would change: [web-02] SSH root login")));
  assert.ok(state.ran.includes("check:web-02"));
});

test("applying the baseline without a dry run is recorded and fails the fix task", () => {
  const state = run([...rightBaseline, ...fix.slice(0, 0), cmd("ansible-playbook baseline.yml --limit web-01"), scan("web-01")]);
  assert.equal(state.appliedUnchecked, true);
  assert.equal(done(run([...rightBaseline, ...find, rightException_actions[0], rightException_actions[1], ...["web-01", "web-02", "web-03"].flatMap((host) => [cmd(`ansible-playbook baseline.yml --limit ${host}`), scan(host)])]))[2], false);
});

test("applying to WEB-03 before the exception breaks the sales tool", () => {
  const state = run([...rightBaseline, cmd("ansible-playbook baseline.yml --check --limit web-03"), cmd("ansible-playbook baseline.yml --limit web-03")]);
  assert.equal(state.legacyDown, true);
  assert.equal(state.servers["web-03"].port8080, "blocked");
  assert.ok(state.console.some((line) => line.text.includes("ALERT")));
});

test("the restricted firewall rule brings the tool back, and only for the sales subnet", () => {
  const down = run([...rightBaseline, cmd("ansible-playbook baseline.yml --check --limit web-03"), cmd("ansible-playbook baseline.yml --limit web-03")]);
  const wrong = run([cmd("ssh web-03 sudo ufw allow from 0.0.0.0/0 to any port 8080 proto tcp")], down);
  assert.equal(wrong.legacyDown, true);
  const fixed = run([cmd("ssh web-03 sudo ufw allow from 192.0.2.0/24 to any port 8080 proto tcp")], down);
  assert.equal(fixed.legacyDown, false);
  assert.equal(fixed.servers["web-03"].port8080, "open-restricted");
});

test("exception checks: owner, compensating control and a review date within six months", () => {
  assert.deepEqual(exceptionProblems(rightException), []);
  assert.ok(exceptionProblems({ ...rightException, compensating: "none" }).length > 0);
  assert.ok(exceptionProblems({ ...rightException, owner: "nobody" }).length > 0);
  assert.ok(exceptionProblems({ ...rightException, review: "" }).length > 0);
  assert.ok(exceptionProblems({ ...rightException, review: "2026-12-01" }).length > 0);
  assert.ok(exceptionProblems({ ...rightException, review: "2030-01-01" }).length > 0);
  assert.equal(daysFromToday("2026-02-30"), null);
});

test("an exception without its firewall rule in place does not complete the task", () => {
  assert.equal(done(run([...rightBaseline, { type: "exception.add", exception: rightException }]))[3], false);
  assert.equal(done(run([...rightBaseline, ...rightException_actions]))[3], true);
});

test("with the exception on file the playbook skips port 8080 and the scan shows it as accepted", () => {
  const state = run([...rightBaseline, ...rightException_actions, ...fix.slice(6)]);
  assert.ok(state.console.some((line) => line.text.includes("skipping: [web-03]")));
  assert.equal(state.legacyDown, false);
  assert.ok(state.console.some((line) => line.text.includes("notapplicable (exception on file)")));
});

test("scheduling needs a sensible frequency, a scan after changes, no auto-remediation and WEB-04 in scope", () => {
  assert.equal(done(run(schedule))[4], true);
  assert.equal(done(run([...schedule.slice(0, 2)]))[4], false);
  assert.equal(done(run([{ type: "schedule.frequency", value: "monthly" }, ...schedule.slice(1)]))[4], false);
  assert.equal(done(run([...schedule, { type: "schedule.auto", value: true }]))[4], false);
  assert.equal(run([{ type: "schedule.scope", host: "mars", value: true }]).scope.includes("mars"), false);
});

const complete: DriftAction[] = [...rightBaseline, ...find, ...rightException_actions, ...fix, ...schedule];

test("a learner doing the whole project passes every task and can submit once", () => {
  const state = run(complete);
  assert.deepEqual(done(state), [true, true, true, true, true]);
  const submitted = run([{ type: "ticket.submit", at: "2026-12-21T10:00:00Z" }], state);
  assert.equal(submitted.completedAt, "2026-12-21T10:00:00Z");
  assert.equal(run([{ type: "ticket.submit", at: "x" }], run(complete.slice(0, 10))).completedAt, null);
});

test("saved work reloads, and a damaged save is rejected", () => {
  const store = createMemoryStore();
  const state = run(complete);
  store.save(project!.slug, state);
  const loaded = store.load(project!.slug);
  assert.deepEqual(loaded, state);
  assert.equal(acceptSaved({ ...state, servers: null }, project!.slug), null);
  assert.equal(acceptSaved({ ...state, version: 99 }, project!.slug), null);
  store.clear(project!.slug);
  assert.equal(store.load(project!.slug), null);
});

test("start over restores the drifted servers", () => {
  const state = run([...complete, { type: "reset" }]);
  assert.deepEqual(done(state), [false, false, false, false, false]);
  assert.equal(state.servers["web-02"].sshroot, "yes");
});

console.log(`drift project: ${passed} tests passed`);
