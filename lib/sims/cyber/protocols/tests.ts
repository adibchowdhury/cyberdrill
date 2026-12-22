import assert from "node:assert/strict";
import { applyAction, probes } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findProtocolsProject } from "../projects";
import { storageKey } from "../persistence";
import { DNS_CLIENTS, FINDINGS, QUESTIONS } from "./scenario";
import type { ProtocolsAction, ProtocolsState } from "./types";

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

const project = findProtocolsProject("cybersecurity", "network-defence", "secure-network-protocols-and-dns-security", "retire-insecure-protocols");
assert.ok(project, "module 24 project is registered");

const run = (actions: ProtocolsAction[], from: ProtocolsState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const ids = ["inventory", "remote", "smb", "snmp", "web", "dns", "questions"];
const done = (state: ProtocolsState) => project.tasks.map((task) => task.check(state));
const only = (state: ProtocolsState, id: string) => done(state)[ids.indexOf(id)];
const probe = (state: ProtocolsState, id: string) => probes(state).find((item) => item.id === id)!;

const inventory: ProtocolsAction[] = FINDINGS.map((item) => ({ type: "inventory.set", id: item.id, value: item.answer }));
const remote: ProtocolsAction[] = [
  { type: "opsgw.set", settings: { ssh: true, keyOnly: true, rootLogin: false } },
  { type: "opsgw.set", settings: { telnet: false } },
  { type: "files01.set", settings: { sftp: true } },
  { type: "files01.set", settings: { ftp: false } },
];
const smb: ProtocolsAction[] = [{ type: "fsold.set", settings: { smb1: false, copier: "isolate" } }];
const snmp: ProtocolsAction[] = [{ type: "snmp.set", value: "v3" }];
const web: ProtocolsAction[] = [{ type: "web.set", settings: { http: "redirect", tls10: false, tls11: false, tls13: true, hsts: true, renewal: "acme", owner: true } }];
const dns: ProtocolsAction[] = [
  { type: "dns.set", settings: { filter: true, sinkhole: true, logBlocked: true, egress: true } },
  ...DNS_CLIENTS.map((client) => ({ type: "dns.flag", client: client.id, value: client.answer }) as ProtocolsAction),
];
const answers: ProtocolsAction[] = QUESTIONS.map((item) => ({ type: "answer.set", id: item.id, value: item.answer }));
const everything = [...inventory, ...remote, ...smb, ...snmp, ...web, ...dns, ...answers];

test("a fresh project has nothing done and the re-scan shows the findings", () => {
  const start = project.initial();
  assert.deepEqual(done(start), ids.map(() => false));
  assert.ok(probes(start).filter((item) => item.id !== "ssh").every((item) => !item.ok));
  assert.ok(probe(start, "telnet").text.includes("cleartext"));
});

test("a learner completing every task can submit the ticket", () => {
  const state = run(everything);
  assert.deepEqual(done(state), ids.map(() => true));
  assert.ok(probes(state).every((item) => item.ok));
  assert.equal(applyAction(project, state, { type: "ticket.submit", at: "2026-12-22T03:00:00Z" }).completedAt, "2026-12-22T03:00:00Z");
});

test("submitting before every task passes does nothing", () => {
  assert.equal(applyAction(project, run(inventory), { type: "ticket.submit", at: "x" }).completedAt, null);
});

test("inventory: marking the copier SMBv1 as just replaceable, or NTP as a problem, fails", () => {
  assert.equal(only(run(inventory), "inventory"), true);
  assert.equal(only(run([...inventory, { type: "inventory.set", id: "smb1", value: "replace" }]), "inventory"), false);
  assert.equal(only(run([...inventory, { type: "inventory.set", id: "ntp", value: "replace" }]), "inventory"), false);
  assert.equal(only(run(inventory.slice(1)), "inventory"), false);
});

test("turning Telnet off before SSH is on locks the admins out, and the task does not pass", () => {
  const lockedOut = run([{ type: "opsgw.set", settings: { telnet: false } }]);
  assert.equal(probe(lockedOut, "telnet").ok, false);
  assert.ok(probe(lockedOut, "telnet").text.includes("locked out"));
  assert.equal(only(run([...remote, { type: "opsgw.set", settings: { ssh: false } }]), "remote"), false);
});

test("SSH left with passwords or direct root login does not pass", () => {
  assert.equal(only(run(remote), "remote"), true);
  assert.equal(only(run([...remote, { type: "opsgw.set", settings: { keyOnly: false } }]), "remote"), false);
  assert.equal(only(run([...remote, { type: "opsgw.set", settings: { rootLogin: true } }]), "remote"), false);
});

test("closing FTP without an SFTP account breaks the supplier upload; leaving FTP open fails", () => {
  const broken = run([{ type: "files01.set", settings: { ftp: false } }]);
  assert.ok(probe(broken, "ftp").text.includes("fails"));
  assert.equal(probe(broken, "ftp").ok, false);
  assert.equal(only(run([...remote, { type: "files01.set", settings: { ftp: true } }]), "remote"), false);
});

test("SMBv1: switching it off without a plan for the copier, or leaving it on, fails", () => {
  assert.equal(only(run(smb), "smb"), true);
  assert.equal(only(run([{ type: "fsold.set", settings: { smb1: false } }]), "smb"), false);
  assert.equal(only(run([{ type: "fsold.set", settings: { smb1: false, copier: "keep" } }]), "smb"), false);
  assert.equal(only(run([{ type: "fsold.set", settings: { smb1: true, copier: "isolate" } }]), "smb"), false);
  assert.ok(probe(run([{ type: "fsold.set", settings: { smb1: false } }]), "smb1").text.includes("scan to folder fails"));
});

test("SNMP: v3 passes, v2c fails, and switching it off fails", () => {
  assert.equal(only(run(snmp), "snmp"), true);
  assert.equal(only(project.initial(), "snmp"), false);
  assert.equal(only(run([{ type: "snmp.set", value: "off" }]), "snmp"), false);
  assert.ok(probe(run([{ type: "snmp.set", value: "off" }]), "snmp").text.includes("no data"));
});

test("web: each missing piece fails the task", () => {
  const base = run(web);
  assert.equal(only(base, "web"), true);
  for (const settings of [{ http: "serve" }, { http: "closed" }, { tls10: true }, { tls11: true }, { tls13: false }, { hsts: false }, { renewal: "manual" }, { owner: false }] as const) {
    assert.equal(only(run([{ type: "web.set", settings }], base), "web"), false, JSON.stringify(settings));
  }
  const dead = run([{ type: "web.set", settings: { tls12: false, tls13: false } }], base);
  assert.ok(probe(dead, "tls").text.includes("unreachable"));
});

test("DNS: filter without a sinkhole, logging, egress control or the right client flagged fails", () => {
  const base = run(dns);
  assert.equal(only(base, "dns"), true);
  for (const settings of [{ filter: false }, { sinkhole: false }, { logBlocked: false }, { egress: false }] as const) {
    assert.equal(only(run([{ type: "dns.set", settings }], base), "dns"), false, JSON.stringify(settings));
  }
  assert.equal(only(run([{ type: "dns.flag", client: "ws-22", value: "investigate" }], base), "dns"), false);
  assert.equal(only(run([{ type: "dns.flag", client: "lap-114", value: "normal" }], base), "dns"), false);
  assert.ok(probe(run([{ type: "dns.set", settings: { filter: true, sinkhole: true } }]), "egress").text.includes("bypassed"));
});

test("questions: a wrong or missing answer fails, unknown ids and options are ignored", () => {
  assert.equal(only(run(answers), "questions"), true);
  assert.equal(only(run([...answers, { type: "answer.set", id: "hsts", value: "cipher" }]), "questions"), false);
  assert.equal(only(run(answers.slice(1)), "questions"), false);
  assert.deepEqual(run([{ type: "answer.set", id: "nope", value: "x" }, { type: "answer.set", id: "hsts", value: "nonsense" }]).answers, {});
});

test("invalid ids and values are ignored", () => {
  const start = project.initial();
  const state = run([
    { type: "inventory.set", id: "nope", value: "replace" },
    { type: "inventory.set", id: "telnet", value: "banana" as never },
    { type: "fsold.set", settings: { copier: "maybe" as never } },
    { type: "web.set", settings: { http: "teapot" as never, renewal: "never" as never } },
    { type: "snmp.set", value: "v1" as never },
    { type: "dns.flag", client: "nobody", value: "investigate" },
    { type: "tab.open", tab: "nowhere" as never },
  ]);
  assert.deepEqual(state, start);
});

test("tabs are tracked as viewed", () => {
  const state = run([{ type: "tab.open", tab: "web" }, { type: "tab.open", tab: "web" }]);
  assert.deepEqual(state.viewed, ["inventory", "web"]);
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
  assert.equal(acceptSaved({ ...good, web: null }, project.slug), null);
  assert.equal(acceptSaved({ ...good, viewed: "x" }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.ok(storageKey("user-1", project.slug, 1).includes("cybersecurity"));
});

test("reset returns the project to its start", () => {
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

test("scenario uses documentation addresses only", () => {
  const text = JSON.stringify([FINDINGS, DNS_CLIENTS]);
  for (const address of text.match(/\d+\.\d+\.\d+\.\d+/g) ?? []) assert.ok(address.startsWith("192.0.2."), address);
});

console.log(`protocols: ${passed} tests passed`);
