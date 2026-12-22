import assert from "node:assert/strict";
import { applyAction, endsWithLoggedDeny, evaluate, fingerprint } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { segmentAFlatNetwork as project } from "./project";
import { DEVICES, FLOWS } from "./scenario";
import type { SegmentAction, SegmentState } from "./types";

let passed = 0;
function test(name: string, run: () => void) {
  try {
    run();
    passed += 1;
  } catch (error) {
    console.error(`FAIL segment: ${name}`);
    throw error;
  }
}

const run = (actions: SegmentAction[], from: SegmentState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const cmd = (input: string): SegmentAction => ({ type: "console.run", input });
const done = (state: SegmentState) => project.tasks.map((task) => task.check(state));
const out = (state: SegmentState) => state.console.map((line) => line.text).join("\n");
const add = (action: "allow" | "deny", src: string, dst: string, service: string, log = false): SegmentAction => ({ type: "rule.add", rule: { action, src, dst, service, log } });

const zones: SegmentAction[] = DEVICES.map((item) => ({ type: "zone.set", device: item.id, zone: item.right }));
const removeFlat: SegmentAction = { type: "rule.remove", id: 1 };
const goodRules: SegmentAction[] = [
  add("allow", "users", "servers", "smb"),
  add("allow", "users", "servers", "dns"),
  add("allow", "users", "internet", "https"),
  add("allow", "internet", "dmz", "https"),
  add("allow", "dmz", "data", "pg"),
  add("allow", "guest", "internet", "https"),
  add("allow", "management", "servers", "rdp"),
  add("allow", "management", "data", "ssh"),
  add("allow", "management", "dmz", "ssh"),
  add("deny", "any", "any", "any", true),
];
const remote: SegmentAction[] = [
  { type: "remote.set", settings: { model: "ztna", mfa: true, deviceCheck: true, session: "hourly" } },
  { type: "remote.app", device: "fileserver", value: true },
];
const scans = [cmd("nmap -Pn -p 22,135,445,1433,3389 fileserver"), cmd("nmap -Pn -p 22,135,445,1433,3389 webdb")];
const finished = run([...scans, ...zones, removeFlat, ...goodRules, ...remote, cmd("audit")]);

test("the flat network lets a laptop reach every service, and the scan shows it", () => {
  const state = run([cmd("nmap -Pn -p 22,135,445,1433,3389 fileserver")]);
  const text = out(state);
  assert.match(text, /135\/tcp\s+open/);
  assert.match(text, /3389\/tcp\s+open/);
  assert.match(text, /1433\/tcp\s+closed/);
  assert.ok(state.ran.includes("exposed:fileserver"));
  assert.equal(done(state)[0], false);
  assert.equal(done(run(scans))[0], true);
});

test("scans refuse devices that are not ours and need -Pn", () => {
  const state = run([cmd("nmap -Pn -p 22 198.51.100.77"), cmd("nmap -p 22 fileserver"), cmd("nmap -Pn -p 99999 fileserver")]);
  assert.equal(state.console.filter((line) => line.kind === "error").length, 3);
  assert.equal(state.ran.length, 0);
});

test("on the flat network every blocked flow in the audit fails and every needed flow passes", () => {
  const state = run([cmd("audit")]);
  assert.ok(out(state).includes(`${FLOWS.filter((flow) => flow.want === "allow").length} of ${FLOWS.length} flows behave as required.`), out(state));
  assert.deepEqual(done(state), [false, false, false, false, false, false, false, false]);
});

test("a learner who finishes everything completes every task", () => {
  assert.deepEqual(done(finished), [true, true, true, true, true, true, true, true]);
  assert.ok(out(finished).includes(`${FLOWS.length} of ${FLOWS.length} flows behave as required.`));
  const submitted = applyAction(project, finished, { type: "ticket.submit", at: "2026-12-22T00:00:00Z" });
  assert.equal(submitted.completedAt, "2026-12-22T00:00:00Z");
});

test("zones alone do not protect anything: the allow-everything rule still wins", () => {
  const state = run([...zones, cmd("test laptops fileserver rdp")]);
  assert.ok(out(state).includes("ALLOWED (rule 1"), out(state));
  assert.equal(done(state)[1], true);
  assert.equal(done(state)[2], false);
});

test("without zones a default-deny policy blocks nothing between devices that share the flat network", () => {
  const state = run([removeFlat, ...goodRules, cmd("test laptops fileserver rdp")]);
  assert.ok(out(state).includes("ALLOWED (same zone"), out(state));
  assert.equal(done(state)[2], false);
});

test("order matters: an allow-everything rule above the denies makes them useless", () => {
  const state = run([...zones, removeFlat, add("allow", "any", "any", "any"), ...goodRules]);
  assert.equal(done(state)[2], false);
  assert.equal(done(state)[5], false);
  const fixed = run([{ type: "rule.remove", id: state.rules[0].id }], state);
  assert.equal(done(fixed)[2], true);
  assert.equal(done(fixed)[5], true);
});

test("a rule can be moved up and down, and the first match wins", () => {
  let state = run([...zones, removeFlat, add("deny", "users", "servers", "smb"), add("allow", "users", "servers", "smb")]);
  assert.equal(evaluate(state, "laptops", "fileserver", 445).allowed, false);
  state = run([{ type: "rule.move", id: state.rules[1].id, by: -1 }], state);
  assert.equal(evaluate(state, "laptops", "fileserver", 445).allowed, true);
  assert.equal(run([{ type: "rule.move", id: state.rules[0].id, by: -1 }], state).rules[0].id, state.rules[0].id);
});

test("too-broad allows are caught even when the blocks still hold", () => {
  const broad = run([...zones, removeFlat, ...goodRules.slice(0, 9), add("allow", "management", "any", "any"), goodRules[9]]);
  assert.equal(done(broad)[5], false);
  const notLogged = run([...zones, removeFlat, ...goodRules.slice(0, 9), add("deny", "any", "any", "any", false)]);
  assert.equal(done(notLogged)[5], false);
  assert.equal(endsWithLoggedDeny(notLogged), false);
  const logged = run([{ type: "rule.log", id: notLogged.rules[notLogged.rules.length - 1].id, value: true }], notLogged);
  assert.equal(done(logged)[5], true);
});

test("over-blocking breaks the business: dropping the DNS rule fails the staff task", () => {
  const state = run([...zones, removeFlat, ...goodRules.filter((_, index) => index !== 1)]);
  assert.equal(done(state)[2], false);
  assert.ok(evaluate(state, "laptops", "fileserver", 53).allowed === false);
});

test("the DMZ task needs the database reachable from the website only, and blocks DMZ to internal", () => {
  const noDb = run([...zones, removeFlat, ...goodRules.filter((_, index) => index !== 4)]);
  assert.equal(done(noDb)[3], false);
  const dmzToLan = run([...zones, removeFlat, add("allow", "dmz", "servers", "smb"), ...goodRules]);
  assert.equal(done(dmzToLan)[3], false);
  const dbWithServers = run([{ type: "zone.set", device: "webdb", zone: "servers" }], finished);
  assert.equal(done(dbWithServers)[1], false);
});

test("guests and cameras stay out, administrators get in from management only", () => {
  const state = run([...zones, removeFlat, ...goodRules, cmd("test phones fileserver smb"), cmd("test cameras laptops smb"), cmd("test consoles fileserver rdp"), cmd("test laptops consoles ssh")]);
  const text = out(state);
  assert.ok(text.includes("phones -> fileserver SMB file sharing (445): BLOCKED"));
  assert.ok(text.includes("cameras -> laptops SMB file sharing (445): BLOCKED") && text.includes("written to the firewall log"));
  assert.ok(text.includes("consoles -> fileserver Remote Desktop (3389): ALLOWED"));
  assert.ok(text.includes("laptops -> consoles SSH (22): BLOCKED"));
});

test("nmap from the laptop reflects the policy: only the file share stays open from a laptop", () => {
  const state = run([...zones, removeFlat, ...goodRules, cmd("nmap -Pn -p 22,135,445,1433,3389 fileserver"), cmd("nmap -Pn -p 5432 198.51.100.20")]);
  const text = out(state);
  assert.match(text, /445\/tcp\s+open/);
  assert.match(text, /135\/tcp\s+filtered/);
  assert.match(text, /3389\/tcp\s+filtered/);
  assert.match(text, /5432\/tcp\s+filtered/);
});

test("remote access needs a per-application model, MFA, a device check, hourly re-verification and only the file server", () => {
  const base = run([...remote]);
  assert.equal(done(base)[6], true);
  for (const bad of [{ model: "vpn" }, { mfa: false }, { deviceCheck: false }, { session: "eight-hours" }] as const) {
    assert.equal(done(run([{ type: "remote.set", settings: bad }], base))[6], false, JSON.stringify(bad));
  }
  assert.equal(done(run([{ type: "remote.app", device: "webdb", value: true }], base))[6], false);
  assert.equal(done(run([{ type: "remote.app", device: "fileserver", value: false }], base))[6], false);
});

test("the audit result goes stale when the design changes afterwards", () => {
  assert.equal(done(finished)[7], true);
  const added = run([{ type: "rule.add", rule: { action: "deny", src: "guest", dst: "users", service: "smb", log: true } }], finished);
  const changed = run([{ type: "rule.move", id: added.rules[added.rules.length - 1].id, by: -1 }], added);
  assert.equal(done(changed)[7], false);
  assert.notEqual(fingerprint(changed), changed.audited);
  assert.equal(done(run([cmd("audit")], changed))[7], true);
});

test("the ticket cannot be submitted until every task is done, and only once", () => {
  assert.equal(applyAction(project, run(zones), { type: "ticket.submit", at: "x" }).completedAt, null);
  const submitted = applyAction(project, finished, { type: "ticket.submit", at: "first" });
  assert.equal(applyAction(project, submitted, { type: "ticket.submit", at: "second" }).completedAt, "first");
});

test("invalid actions are ignored", () => {
  const state = project.initial();
  assert.deepEqual(applyAction(project, state, { type: "zone.set", device: "laptops", zone: "banana" }), state);
  assert.deepEqual(applyAction(project, state, { type: "zone.set", device: "nothing", zone: "users" }), state);
  assert.deepEqual(applyAction(project, state, add("allow", "moon", "any", "any")), state);
  assert.deepEqual(applyAction(project, state, add("allow", "any", "any", "gopher")), state);
  assert.deepEqual(applyAction(project, state, { type: "remote.app", device: "laptops", value: true }), state);
});

test("saved state survives a reload, and a reset starts over", () => {
  const store = createMemoryStore();
  store.save(project.slug, finished);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, finished);
  assert.deepEqual(done(loaded!), [true, true, true, true, true, true, true, true]);
  assert.equal(acceptSaved({ ...finished, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...finished, zones: null }, project.slug), null);
  assert.equal(acceptSaved(finished, "another-project"), null);
  assert.deepEqual(applyAction(project, finished, { type: "reset" }), project.initial());
});

test("the scenario uses documentation addresses only", () => {
  for (const item of DEVICES) assert.match(item.address, /^(192\.0\.2|198\.51\.100|203\.0\.113)\./);
});

console.log(`segment: ${passed} tests passed`);
