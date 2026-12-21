import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { createMemoryStore } from "./persistence";
import { runQuery } from "./query";
import { findSocProject } from "../projects";
import { ALERT_ID, C2_IP, DLL_PID, EDR_IP, FINANCE_ALERT_ID, HOST_IP, OTHER_HOST, OTHER_IP } from "./scenarios/edr-sal-lt-07";
import type { SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL endpoint alert project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "endpoint-and-host-security", "antivirus-and-endpoint-detection-and-response", "triage-an-endpoint-alert") as SocProject;
assert.ok(project, "module 14 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const search = (query: string): SocAction => ({ type: "search.run", query });
const set = (field: "ip" | "account" | "failures" | "control" | "zero", value: string): SocAction => ({ type: "finding.set", field, value });
const deny = (src: string, dst: string, position: number): SocAction => ({ type: "rule.add", rule: { action: "deny", proto: "any", src, dst, port: "any", comment: "INC-4014", position } });

const reading: SocAction[] = [{ type: "tab.open", tab: "endpoint" }, { type: "proc.select", pid: DLL_PID }, search("source=windows_security process=powershell.exe")];
const verdicts: SocAction[] = [
  { type: "alert.close", id: ALERT_ID, verdict: "escalate", note: "Word to hidden encoded PowerShell to Temp DLL to outbound 443" },
  { type: "alert.close", id: FINANCE_ALERT_ID, verdict: "false-positive", note: "" },
];
const sweep: SocAction[] = [search(`source=firewall dst_ip=${C2_IP} | stats count by src_ip`), set("ip", C2_IP), set("failures", "1"), set("zero", "SAL-LT-12")];
// Rule 1 already lets agents reach the EDR service, so the deny goes straight below it and above the broad allows.
const contain: SocAction[] = [deny(HOST_IP, "any", 1), deny("any", C2_IP, 0)];
const tuning = set("control", "narrow");
const everything = [...reading, ...verdicts, ...sweep, ...contain, tuning];

test("the logs show the chain, a second laptop already calling out and a harmless noisy alert", () => {
  const rows = (query: string) => {
    const result = runQuery(project.scenario, query);
    assert.ok(result.ok && result.kind === "table", query);
    return result.ok && result.kind === "table" ? Object.fromEntries(result.rows) : {};
  };
  assert.deepEqual(Object.keys(rows(`source=firewall dst_ip=${C2_IP} | stats count by src_ip`)).sort(), [OTHER_IP, HOST_IP].sort());
  const ps = runQuery(project.scenario, "process=powershell.exe");
  assert.ok(ps.ok && ps.matched === 2, "the second laptop ran the same command");
  const cscript = runQuery(project.scenario, "process=cscript.exe");
  assert.ok(cscript.ok && cscript.matched >= 5, "the finance script repeats");
});

test("every address is private or reserved for documentation", () => {
  for (const ip of [HOST_IP, OTHER_IP, EDR_IP]) assert.match(ip, /^10\./);
  assert.match(C2_IP, /^203\.0\.113\./);
  const { processes } = project.scenario;
  assert.ok(processes.filter((proc) => proc.ppid !== 0).every((proc) => processes.some((parent) => parent.pid === proc.ppid)));
  assert.ok(project.scenario.connections.every((conn) => processes.some((proc) => proc.pid === conn.pid)));
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run(everything);
  assert.deepEqual(done(state), [true, true, true, true, true, true, true]);
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-21T00:00:00Z" }], state).completedAt, "2026-12-21T00:00:00Z");
  assert.equal(run([{ type: "ticket.submit", at: "x" }], run([...reading, ...verdicts, ...sweep, ...contain])).completedAt, null);
});

test("a fresh ticket has nothing done and opens on the alert queue", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false, false, false, false]);
  assert.equal(project.initial().tab, "alerts");
});

test("mistake: the wrong process, or no process, is not the outside connection", () => {
  for (const pid of [4120, 4188, 612, null]) assert.equal(done(run([{ type: "tab.open", tab: "endpoint" }, { type: "proc.select", pid }]))[0], false);
});

test("mistake: judging by the severity label gets both verdicts wrong", () => {
  const wrong = run([
    { type: "alert.close", id: ALERT_ID, verdict: "false-positive", note: "only medium severity so it is noise" },
    { type: "alert.close", id: FINANCE_ALERT_ID, verdict: "escalate", note: "high severity" },
  ]);
  assert.deepEqual([done(wrong)[2], done(wrong)[3]], [false, false]);
  assert.equal(done(run([{ type: "alert.close", id: ALERT_ID, verdict: "escalate", note: "bad" }]))[2], false, "the evidence you checked must be written down");
  assert.equal(done(run([{ type: "alert.close", id: ALERT_ID, verdict: "true-positive", note: "Word to hidden encoded PowerShell to Temp DLL" }]))[2], false, "a real attack is escalated, not closed");
});

test("mistake: an unrelated search is not reading the command line", () => {
  assert.equal(done(run([search("source=proxy")]))[1], false);
  assert.equal(done(run([search("source=windows_security process=cscript.exe")]))[1], false);
});

test("mistake: the wrong address, count or device does not pass the sweep", () => {
  const base = [search(`source=firewall dst_ip=${C2_IP} | stats count by src_ip`)];
  assert.equal(done(run([...base, set("ip", HOST_IP), set("failures", "1"), set("zero", OTHER_HOST)]))[4], false);
  assert.equal(done(run([...base, set("ip", C2_IP), set("failures", "2"), set("zero", OTHER_HOST)]))[4], false, "the first laptop is not another device");
  assert.equal(done(run([...base, set("ip", C2_IP), set("failures", "1"), set("zero", "SAL-LT-07")]))[4], false);
  assert.equal(done(run([search("source=firewall | stats count by src_ip"), set("ip", C2_IP), set("failures", "1"), set("zero", OTHER_HOST)]))[4], false, "the search must be for that address");
});

test("mistake: cutting off staff, the EDR link or only one of the two does not pass containment", () => {
  assert.equal(done(run([deny("10.20.50.0/24", "any", 0)]))[5], false, "all staff stop");
  assert.equal(done(run([deny(HOST_IP, "any", 0)]))[5], false, "isolating above the EDR allow also cuts the EDR link, and the second laptop can still call out");
  assert.equal(done(run([deny(HOST_IP, "any", 1)]))[5], false, "the second laptop can still reach the outside address");
  assert.equal(done(run([deny("any", C2_IP, 0)]))[5], false, "the first laptop can still reach the servers");
  assert.equal(done(run([deny(HOST_IP, "any", 99), deny("any", C2_IP, 99)]))[5], false, "rules below the broad allows never match");
  assert.equal(done(run(contain))[5], true);
});

test("mistake: the wrong tuning change is not accepted", () => {
  for (const choice of ["profile", "off", "ext", ""]) assert.equal(done(run([set("control", choice)]))[6], false);
});

test("state survives a reload", () => {
  const state = run(everything);
  const store = createMemoryStore();
  store.save(project.slug, state);
  assert.deepEqual(store.load(project.slug), JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(store.load(project.slug)!), [true, true, true, true, true, true, true]);
});

test("start over returns to the beginning", () => {
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

console.log(`endpoint alert project: ${passed} tests passed`);
