import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { createMemoryStore } from "./persistence";
import { runQuery } from "./query";
import { findSocProject } from "../projects";
import { ADMIN_ALERT_ID, ALERT_ID, C2_IP, HOST_IP, PS_PID, SECOND_HOST, SERVICE_NAME } from "./scenarios/macro-fin-lt-07";
import type { SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL macro alert project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "monitoring-and-detection", "windows-attack-telemetry-deep-dive", "trace-the-process-tree-from-a-macro-alert") as SocProject;
assert.ok(project, "module 32 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const search = (query: string): SocAction => ({ type: "search.run", query });
const set = (field: "ip" | "account" | "failures" | "control" | "zero", value: string): SocAction => ({ type: "finding.set", field, value });

const actions: SocAction[] = [
  { type: "tab.open", tab: "endpoint" },
  { type: "proc.select", pid: PS_PID },
  search("source=windows_security event_id=4688 host=FIN-LT-07 | table time,parent,process,user"),
  search("source=windows_security event_id=4688 process=certutil.exe"),
  set("ip", C2_IP),
  search("source=windows_security event_id=4698"),
  search("source=windows_security event_id=4769 encryption=0x17 | stats count by user"),
  set("failures", "3"),
  search(`source=windows_security event_id=4624 src_ip=${HOST_IP} | stats count by host`),
  search("source=windows_security event_id=7045 host=FIN-LT-11"),
  set("zero", SECOND_HOST),
  set("account", SERVICE_NAME),
  { type: "alert.close", id: ALERT_ID, verdict: "escalate", note: "Word started hidden encoded PowerShell, then certutil and a Temp program" },
  { type: "alert.close", id: ADMIN_ALERT_ID, verdict: "false-positive", note: "" },
  set("control", "scope"),
];

test("the logs hold the whole chain and enough ordinary noise to search through", () => {
  const rows = (query: string) => {
    const result = runQuery(project.scenario, query);
    assert.ok(result.ok && result.kind === "table", query);
    return result.ok && result.kind === "table" ? Object.fromEntries(result.rows) : {};
  };
  assert.deepEqual(rows("source=windows_security event_id=4769 encryption=0x17 | stats count by user"), { "m.lopez": "3" });
  assert.deepEqual(rows(`source=windows_security event_id=4624 src_ip=${HOST_IP} | stats count by host`), { FS02: "1", [SECOND_HOST]: "1" });
  const normal = runQuery(project.scenario, "event_id=4624 logon_type=10");
  assert.ok(normal.ok && normal.matched === 3, "an administrator's type 10 logons are normal here");
  const certutil = runQuery(project.scenario, "process=certutil.exe");
  assert.ok(certutil.ok && certutil.matched === 3, "certutil runs on the laptop and, harmlessly, on the certificate server");
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run(actions);
  assert.deepEqual(done(state), [true, true, true, true, true, true, true, true]);
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-22T00:00:00Z" }], state).completedAt, "2026-12-22T00:00:00Z");
  assert.equal(run([{ type: "ticket.submit", at: "x" }], run(actions.slice(0, -1))).completedAt, null);
});

test("a fresh ticket has nothing done and opens on the alert queue", () => {
  assert.deepEqual(done(project.initial()), Array(8).fill(false));
  assert.equal(project.initial().tab, "alerts");
});

test("mistake: choosing Word, Explorer or the scheduled task instead of the PowerShell link", () => {
  for (const pid of [5100, 612, 5420, null]) assert.equal(done(run([{ type: "tab.open", tab: "endpoint" }, { type: "proc.select", pid }]))[0], false);
});

test("mistake: a wrong address is not the download source, and the search must read certutil", () => {
  assert.equal(done(run([search("source=windows_security event_id=4688 process=certutil.exe"), set("ip", "10.20.30.60")]))[2], false);
  assert.equal(done(run([search("source=windows_security event_id=4688 host=FIN-LT-07"), set("ip", C2_IP)]))[2], false);
});

test("mistake: counting every ticket, not just the RC4 ones, gives the wrong number", () => {
  const broad = run([search("source=windows_security event_id=4769 | stats count by user"), set("failures", "3")]);
  assert.equal(done(broad)[4], false, "the weak-encryption filter is part of the signal");
  assert.equal(done(run([search("source=windows_security event_id=4769 encryption=0x17 | stats count by user"), set("failures", "27")]))[4], false);
});

test("mistake: a normal type 3 file share logon or the jump host is not the lateral movement", () => {
  const base = [search(`source=windows_security event_id=4624 src_ip=${HOST_IP} | stats count by host`), search("source=windows_security event_id=7045")];
  assert.equal(done(run([...base, set("zero", "FS02"), set("account", SERVICE_NAME)]))[5], false, "FS02 is a share logon, not the remote desktop target");
  assert.equal(done(run([...base, set("zero", SECOND_HOST), set("account", "NorthwindUpdateAgent")]))[5], false, "that service has a change record on another laptop");
  assert.equal(done(run([search("source=windows_security event_id=4624 logon_type=10"), search("source=windows_security event_id=7045"), set("zero", SECOND_HOST), set("account", SERVICE_NAME)]))[5], false, "the search must follow the laptop's address");
});

test("mistake: judging by the account or the tool gets the verdicts wrong", () => {
  const wrong = run([
    { type: "alert.close", id: ALERT_ID, verdict: "false-positive", note: "it is the user's own account so it is fine" },
    { type: "alert.close", id: ADMIN_ALERT_ID, verdict: "escalate", note: "certutil is a hacker tool" },
  ]);
  assert.equal(done(wrong)[6], false);
  assert.equal(done(run([{ type: "alert.close", id: ALERT_ID, verdict: "escalate", note: "bad" }, { type: "alert.close", id: ADMIN_ALERT_ID, verdict: "false-positive", note: "" }]))[6], false, "the evidence you checked must be written down");
});

test("mistake: wiping the laptop, closing the alert or banning PowerShell is not the first action", () => {
  for (const choice of ["wipe", "close", "ban", ""]) assert.equal(done(run([set("control", choice)]))[7], false);
});

test("state survives a reload", () => {
  const state = run(actions);
  const store = createMemoryStore();
  store.save(project.slug, state);
  assert.deepEqual(store.load(project.slug), JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(store.load(project.slug)!), Array(8).fill(true));
});

test("start over returns to the beginning", () => {
  assert.deepEqual(run([...actions, { type: "reset" }]), project.initial());
});

console.log(`macro alert project: ${passed} tests passed`);
