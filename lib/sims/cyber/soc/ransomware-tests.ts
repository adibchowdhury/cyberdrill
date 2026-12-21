import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { createMemoryStore } from "./persistence";
import { runQuery } from "./query";
import { findSocProject } from "../projects";
import { APP_IP, BEACON_DOMAIN, C2_IP, DC_IP, EXFIL_IP, FILE_SERVER_IP, HOST_IP, PERSIST_PID, SERVERS_REACHED } from "./scenarios/ransomware-fs01";
import type { SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL ransomware project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "endpoint-and-host-security", "malware-and-ransomware-defence", "brief-the-team-on-ransomware") as SocProject;
assert.ok(project, "module 13 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const search = (query: string): SocAction => ({ type: "search.run", query });
const set = (field: "ip" | "account" | "failures" | "control" | "zero", value: string): SocAction => ({ type: "finding.set", field, value });
const rule = (src: string, dst: string, port = "any", proto: "tcp" | "any" = "any"): SocAction => ({ type: "rule.add", rule: { action: "deny", proto, src, dst, port, comment: "INC-4013", position: 0 } });

const investigation: SocAction[] = [
  search("source=proxy src_ip=10.20.50.17 url_host=quotes*"),
  set("zero", "sal-lt-07"),
  search("source=windows_security event_id=4698"),
  { type: "proc.select", pid: PERSIST_PID },
  search("source=windows_security event_id=4624 user=svc-backup src_ip=10.20.50.17 | stats count by host"),
  set("account", "svc-backup"),
  set("failures", String(SERVERS_REACHED)),
  search("source=firewall src_ip=10.20.30.40 | stats count by dst_ip | sort -count"),
  set("ip", EXFIL_IP),
  search("source=windows_security process=vssadmin.exe user=svc-backup"),
];
const contain: SocAction[] = [rule(HOST_IP, "any"), rule(FILE_SERVER_IP, EXFIL_IP, "443", "tcp")];
const layers = set("control", "layers");

test("the logs tell the story in order", () => {
  const rows = (query: string) => {
    const result = runQuery(project.scenario, query);
    assert.ok(result.ok && result.kind === "table", query);
    return result.ok && result.kind === "table" ? Object.fromEntries(result.rows) : {};
  };
  const servers = rows("event_id=4624 user=svc-backup src_ip=10.20.50.17 | stats count by host");
  assert.deepEqual(Object.keys(servers).sort(), ["nfs-app02", "nfs-bk01", "nfs-dc01", "nfs-fs01"]);
  const legit = rows("event_id=4624 user=svc-backup src_ip=10.20.30.60 | stats count by host");
  assert.equal(Object.keys(legit).length, 3, "the real nightly backup logons are there to compare");
  const out = rows("source=firewall src_ip=10.20.30.40 | stats count by dst_ip");
  assert.ok(Number(out[EXFIL_IP]) > Number(out["192.0.2.50"]) * 10, "the unknown address dwarfs the approved backup traffic");
  const beacon = runQuery(project.scenario, `source=dns query=${BEACON_DOMAIN}`);
  assert.ok(beacon.ok && beacon.matched > 90, "the laptop calls home every five minutes");
  const shadows = runQuery(project.scenario, "process=vssadmin.exe");
  assert.ok(shadows.ok && shadows.matched === 2, "one routine list and one deletion");
  const tasks = runQuery(project.scenario, "event_id=4698");
  assert.ok(tasks.ok && tasks.matched === 3, "two harmless scheduled tasks hide the new one");
});

test("every address is private or reserved for documentation", () => {
  for (const ip of [HOST_IP, FILE_SERVER_IP, DC_IP, APP_IP]) assert.match(ip, /^10\./);
  for (const ip of [C2_IP, EXFIL_IP, "192.0.2.50"]) assert.match(ip, /^(203\.0\.113|198\.51\.100|192\.0\.2)\./);
  const parents = project.scenario.processes.filter((proc) => proc.ppid !== 0).every((proc) => project.scenario.processes.some((parent) => parent.pid === proc.ppid));
  assert.ok(parents);
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run([...investigation, ...contain, layers]);
  assert.deepEqual(done(state), [true, true, true, true, true, true, true]);
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-21T00:00:00Z" }], state).completedAt, "2026-12-21T00:00:00Z");
  assert.equal(run([{ type: "ticket.submit", at: "x" }], run([...investigation, ...contain])).completedAt, null, "the last question is part of the ticket");
});

test("a fresh ticket has nothing done", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false, false, false, false]);
});

test("mistake: blaming the wrong machine, or never looking at the proxy, does not pass", () => {
  assert.equal(done(run([search("source=proxy"), set("zero", "nfs-fs01")]))[0], false);
  assert.equal(done(run([set("zero", "SAL-LT-07")]))[0], false);
});

test("mistake: picking the harmless processes or scheduled tasks is not the persistence", () => {
  assert.equal(done(run([search("event_id=4698"), { type: "proc.select", pid: 4120 }]))[1], false);
  assert.equal(done(run([{ type: "proc.select", pid: PERSIST_PID }]))[1], false, "must also search for the new scheduled task");
});

test("mistake: the nightly backup logons are not the lateral movement", () => {
  const wrong = run([search("source=windows_security event_id=4624 user=svc-backup | stats count by host"), set("account", "svc-backup"), set("failures", "3")]);
  assert.equal(done(wrong)[2], false);
  assert.equal(done(run([search("event_id=4624 user=svc-backup src_ip=10.20.50.17"), set("account", "svc-backup"), set("failures", "4")]))[2], false, "the count comes from a summary by host");
  assert.equal(done(run([search("event_id=4624 | stats count by host"), set("account", "sam.okoye"), set("failures", "4")]))[2], false);
});

test("mistake: the approved backup address, or the caller on the laptop, is not where the data went", () => {
  for (const ip of ["192.0.2.50", C2_IP]) assert.equal(done(run([search("source=firewall | stats count by dst_ip"), set("ip", ip)]))[3], false);
});

test("mistake: any process search that is not the deletion does not count", () => {
  assert.equal(done(run([search("process=vssadmin.exe user=ben.alvarez")]))[4], false);
  assert.equal(done(run([search("process=vssadmin.exe user=svc-backup | stats count by nothing")]))[4], false);
});

test("mistake: blocking the whole staff network or all HTTPS, or only one of the two, does not pass containment", () => {
  assert.equal(done(run([rule("10.20.50.0/24", "any")]))[5], false, "staff cannot reach the file server");
  assert.equal(done(run([rule("any", "any", "443", "tcp")]))[5], false, "customers and backups stop");
  assert.equal(done(run([rule(HOST_IP, "any")]))[5], false, "the transfer is still going");
  assert.equal(done(run([rule(FILE_SERVER_IP, EXFIL_IP, "443", "tcp")]))[5], false, "the laptop can still reach the servers");
  const below = run([{ type: "rule.add", rule: { action: "deny", proto: "any", src: HOST_IP, dst: "any", port: "any", comment: "" } }, { type: "rule.add", rule: { action: "deny", proto: "tcp", src: FILE_SERVER_IP, dst: EXFIL_IP, port: "443", comment: "" } }]);
  assert.equal(done(below)[5], false, "rules below the broad allows never match");
  assert.equal(done(run(contain))[5], true);
});

test("mistake: the wrong layer is not accepted", () => {
  for (const choice of ["av-only", "blame", "pay", ""]) assert.equal(done(run([set("control", choice)]))[6], false);
});

test("state survives a reload, including a save made before the first-machine field existed", () => {
  const state = run([...investigation, ...contain, layers]);
  const store = createMemoryStore();
  store.save(project.slug, state);
  assert.deepEqual(store.load(project.slug), JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(store.load(project.slug)!), [true, true, true, true, true, true, true]);
  const old = JSON.parse(JSON.stringify(project.initial()));
  delete old.findings.zero;
  const memory = createMemoryStore();
  memory.save(project.slug, old);
  assert.equal(memory.load(project.slug)!.findings.zero, "");
});

test("start over returns to the beginning", () => {
  assert.deepEqual(run([...investigation, ...contain, { type: "reset" }]), project.initial());
});

console.log(`ransomware project: ${passed} tests passed`);
