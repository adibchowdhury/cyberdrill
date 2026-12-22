import assert from "node:assert/strict";
import { applyAction, connect, fingerprint, offered } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { secureRemoteAccessForStaff as project } from "./project";
import { GATEWAY, QUESTIONS, RIGHT_SCOPE, SPRAY_SOURCE, TESTS, remoteTest } from "./scenario";
import type { GatewaySettings, VpnAction, VpnState } from "./types";

let passed = 0;
function test(name: string, run: () => void) {
  try {
    run();
    passed += 1;
  } catch (error) {
    console.error(`FAIL vpn: ${name}`);
    throw error;
  }
}

const run = (actions: VpnAction[], from: VpnState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const cmd = (input: string): VpnAction => ({ type: "console.run", input });
const done = (state: VpnState) => project.tasks.map((task) => task.check(state));
const out = (state: VpnState) => state.console.map((line) => line.text).join("\n");
const gw = (settings: Partial<GatewaySettings>): VpnAction => ({ type: "gw.set", settings });
const ok = (id: string, state: VpnState) => state.results[id]?.ok;
const taskIndex = (id: string) => project.tasks.findIndex((task) => task.id === id);
const doneTask = (state: VpnState, id: string) => project.tasks[taskIndex(id)].check(state);

const scans = [cmd(`nmap -Pn -sT -p 443,1723,8443 ${GATEWAY}`), cmd(`nmap -Pn -sU -p 500,4500,51820 ${GATEWAY}`)];
const settings: VpnAction[] = [
  gw({ protocol: "tls", pptp: false, ikev1: false, cipher: "aes-gcm", minTls: "1.3" }),
  gw({ mgmt: "internal", patched: true }),
  gw({ auth: "directory-cert", localAccounts: false }),
  gw({ mfa: true, mfaScope: "all", mfaMethod: "fido2", lockout: true }),
  gw({ posture: "continuous" }),
  gw({ tunnel: "split", dns: "company", revoke: true }),
];
const scope: VpnAction[] = [
  ...["finance", "office", "contractor"].map((group) => ({ type: "scope.set", group, resource: "lan", value: false }) as VpnAction),
  ...Object.entries(RIGHT_SCOPE).map(([group, [resource]]) => ({ type: "scope.set", group, resource, value: true }) as VpnAction),
];
const logging: VpnAction[] = ["who", "source", "vpnAddr", "times", "result", "siem", "a-spray"].map((id) => ({ type: "logging.set", id, value: true }));
const investigate: VpnAction[] = [cmd("logs"), cmd("logs summary"), { type: "block.add", address: SPRAY_SOURCE }];
const answers: VpnAction[] = QUESTIONS.map((question) => ({ type: "answer.set", question: question.id, value: question.right }));
const build: VpnAction[] = [...scans, ...settings, ...scope, ...logging, ...investigate];
const finished = run([...build, ...scans, { type: "test.run", id: "all" }, ...answers]);

test("the starting gateway is the weak setup from the review, and every task is open", () => {
  const state = project.initial();
  assert.deepEqual(done(state), project.tasks.map(() => false));
  assert.deepEqual(offered(state.gw), ["ikev1-psk", "pptp"]);
  assert.equal(state.gw.auth, "shared");
});

test("scanning the gateway from outside shows PPTP, IKE and the management page", () => {
  const state = run(scans);
  const text = out(state);
  assert.match(text, /tcp\/1723\s+open/);
  assert.match(text, /tcp\/8443\s+open/);
  assert.match(text, /tcp\/443\s+filtered/);
  assert.match(text, /udp\/500\s+open/);
  assert.equal(doneTask(state, "scan"), true);
  assert.equal(doneTask(run([scans[0]]), "scan"), false);
});

test("scans refuse other targets and need -Pn and a scan type", () => {
  const state = run([cmd("nmap -Pn -sT -p 443 192.0.2.10"), cmd(`nmap -sT -p 443 ${GATEWAY}`), cmd(`nmap -Pn -p 443 ${GATEWAY}`), cmd(`nmap -Pn -sT -p 99999 ${GATEWAY}`)]);
  assert.equal(state.console.filter((line) => line.kind === "error").length, 4);
  assert.equal(state.ran.length, 0);
});

test("a learner who finishes everything completes every task and can submit", () => {
  assert.deepEqual(done(finished), project.tasks.map(() => true));
  for (const item of TESTS) assert.equal(ok(item.id, finished), true, item.id);
  assert.equal(applyAction(project, finished, { type: "ticket.submit", at: "2026-12-22T00:00:00Z" }).completedAt, "2026-12-22T00:00:00Z");
});

test("on the starting design the shared password gets a stranger into the whole network", () => {
  const state = project.initial();
  const shared = connect(state, remoteTest("shared-password")!);
  assert.equal(shared.connected, true);
  assert.deepEqual(shared.reached, ["lan"]);
  assert.equal(connect(state, remoteTest("stolen-password")!).connected, true);
  assert.equal(connect(state, remoteTest("old-pptp")!).connected, true);
  assert.equal(connect(state, remoteTest("leaver")!).connected, true);
});

test("a modern protocol alone does not retire the legacy fallbacks", () => {
  const state = run([gw({ protocol: "tls", cipher: "aes-gcm", minTls: "1.3" })]);
  assert.equal(doneTask(state, "protocol"), false);
  assert.ok(offered(state.gw).includes("pptp"));
  const fixed = run([gw({ pptp: false }), gw({ ikev1: false })], state);
  assert.equal(doneTask(fixed, "protocol"), true);
  assert.equal(doneTask(run([gw({ cipher: "3des-sha1" })], fixed), "protocol"), false);
  assert.equal(doneTask(run([gw({ minTls: "1.0" })], fixed), "protocol"), false);
  assert.equal(doneTask(run([gw({ protocol: "ikev1-psk" })], fixed), "protocol"), false);
});

test("the management page and old firmware are exposure problems, and the scan shows them", () => {
  const state = run(settings.slice(0, 1));
  assert.equal(doneTask(state, "exposure"), false);
  assert.equal(doneTask(run([gw({ mgmt: "internal" })], state), "exposure"), false);
  assert.equal(doneTask(run([gw({ mgmt: "internal", patched: true })], state), "exposure"), true);
  const after = run([...settings.slice(0, 2), cmd(`nmap -Pn -sT -p 443,1723,8443 ${GATEWAY}`)]);
  assert.match(out(after), /tcp\/443\s+open/);
  assert.match(out(after), /tcp\/8443\s+filtered/);
  assert.match(out(after), /tcp\/1723\s+filtered/);
});

test("MFA for administrators only, a phishable method or no lockout does not pass", () => {
  const good = run(settings);
  assert.equal(doneTask(good, "mfa"), true);
  for (const bad of [{ mfaScope: "admins" }, { mfaMethod: "sms" }, { mfaMethod: "push" }, { lockout: false }, { mfa: false }] as const) {
    assert.equal(doneTask(run([gw(bad)], good), "mfa"), false, JSON.stringify(bad));
  }
  assert.equal(doneTask(run([gw({ mfaMethod: "number-match" })], good), "mfa"), true);
});

test("MFA for admins only lets Dan's stolen password in; SMS and push let the phisher in", () => {
  let state = run([gw({ protocol: "tls", pptp: false, ikev1: false, cipher: "aes-gcm", auth: "directory", localAccounts: false, mfa: true, mfaScope: "admins" })]);
  assert.equal(connect(state, remoteTest("stolen-password")!).connected, true);
  state = run([gw({ mfaScope: "all", mfaMethod: "sms" })], state);
  assert.equal(connect(state, remoteTest("stolen-password")!).connected, false);
  assert.equal(connect(state, remoteTest("push-flood")!).connected, true);
  state = run([gw({ mfaMethod: "push" })], state);
  assert.equal(connect(state, remoteTest("push-flood")!).connected, true);
  for (const method of ["number-match", "fido2"] as const) {
    state = run([gw({ mfaMethod: method })], state);
    assert.equal(connect(state, remoteTest("push-flood")!).connected, false, method);
  }
});

test("shared and built-in accounts are refused only once they are switched off", () => {
  const good = run(settings);
  assert.equal(connect(good, remoteTest("shared-password")!).connected, false);
  assert.equal(connect(good, remoteTest("builtin-account")!).connected, false);
  const local = run([gw({ localAccounts: true })], good);
  assert.equal(connect(local, remoteTest("builtin-account")!).stage, "device certificate");
  assert.equal(connect(run([gw({ auth: "directory", posture: "off" })], local), remoteTest("builtin-account")!).connected, true);
  assert.equal(doneTask(local, "identity"), false);
  assert.equal(doneTask(run([gw({ auth: "directory" })], good), "identity"), false);
});

test("an unmanaged device and an unhealthy session are caught only by the right device check", () => {
  const base = run(settings);
  assert.equal(connect(base, remoteTest("unmanaged-pc")!).connected, false);
  assert.equal(connect(base, remoteTest("goes-unhealthy")!).connected, false);
  const atLogin = run([gw({ posture: "login" })], base);
  assert.equal(connect(atLogin, remoteTest("goes-unhealthy")!).connected, true);
  assert.equal(doneTask(atLogin, "posture"), false);
  const off = run([gw({ posture: "off", auth: "directory" })], base);
  assert.equal(connect(off, remoteTest("unmanaged-pc")!).connected, true);
});

test("a device certificate alone stops an unmanaged PC even with no posture check", () => {
  const state = run([...settings, gw({ posture: "off" })]);
  const result = connect(state, remoteTest("unmanaged-pc")!);
  assert.equal(result.connected, false);
  assert.equal(result.stage, "device certificate");
});

test("a contractor who asks for everything gets the jump host only, and the whole-network scope fails the task", () => {
  const state = run([...settings, ...scope]);
  const result = connect(state, remoteTest("contractor-everything")!);
  assert.deepEqual(result.reached, ["jump"]);
  assert.equal(doneTask(state, "scope"), true);
  const wide = run([{ type: "scope.set", group: "contractor", resource: "lan", value: true }], state);
  assert.deepEqual(connect(wide, remoteTest("contractor-everything")!).reached.sort(), ["fileserver", "finance-app", "jump"]);
  assert.equal(doneTask(wide, "scope"), false);
  const extra = run([{ type: "scope.set", group: "finance", resource: "fileserver", value: true }], state);
  assert.equal(doneTask(extra, "scope"), false);
  const missing = run([{ type: "scope.set", group: "office", resource: "fileserver", value: false }], state);
  assert.equal(doneTask(missing, "scope"), false);
  assert.equal(connect(missing, remoteTest("office-home")!).reached.length, 0);
});

test("hotel Wi-Fi only works with a TLS VPN; IKEv2 passes the task but fails that test", () => {
  const ike = run([...build.slice(2), gw({ protocol: "ikev2", pptp: false, ikev1: false, cipher: "aes-gcm" }), ...scans, { type: "test.run", id: "all" }]);
  assert.equal(doneTask(ike, "protocol"), true);
  assert.equal(ok("finance-hotel", ike), false);
  assert.match(ike.results["finance-hotel"].lines.join("\n"), /TCP 443/);
  assert.equal(doneTask(ike, "verify"), false);
});

test("WireGuard on its own has no user login, MFA or device checks here", () => {
  const state = run([...settings, gw({ protocol: "wireguard" })]);
  assert.equal(doneTask(state, "protocol"), true);
  assert.equal(doneTask(state, "identity"), false);
  assert.equal(doneTask(state, "mfa"), false);
  assert.equal(doneTask(state, "posture"), false);
  assert.match(out(run([cmd(`nmap -Pn -sU -p 51820 ${GATEWAY}`)], run(settings))), /udp\/51820\s+closed/);
  assert.match(out(run([gw({ protocol: "wireguard" }), cmd(`nmap -Pn -sU -p 51820 ${GATEWAY}`)])), /open\|filtered/);
});

test("full tunnel or device DNS fails the video and name test", () => {
  const good = run(settings);
  assert.equal(ok("video-and-dns", run([{ type: "test.run", id: "video-and-dns" }], good)), true);
  for (const bad of [{ tunnel: "full" }, { dns: "device" }] as const) {
    const state = run([gw(bad), { type: "test.run", id: "video-and-dns" }], good);
    assert.equal(ok("video-and-dns", state), false, JSON.stringify(bad));
    assert.equal(doneTask(state, "tunnel"), false);
  }
});

test("disabling an account only ends the session when that setting is on", () => {
  assert.equal(connect(run([gw({ revoke: false })], run(settings)), remoteTest("leaver")!).connected, true);
  assert.equal(connect(run(settings), remoteTest("leaver")!).connected, false);
  assert.equal(doneTask(run([gw({ revoke: true })]), "revoke"), true);
});

test("logging needs every field, the SIEM and the guessing alert, and the gateway log reflects it", () => {
  const nothing = run([{ type: "test.run", id: "office-home" }]);
  assert.match(nothing.log[0], /records no details/);
  const full = run([...logging, gw({ auth: "directory" }), { type: "test.run", id: "office-home" }]);
  assert.match(full.log[0], /user=omar device=LT-OFF-07 src=203\.0\.113\.140 assigned=10\.30\.0\.\d+ .* result=OK/);
  assert.equal(doneTask(full, "logging"), true);
  for (const id of ["who", "source", "vpnAddr", "times", "result", "siem", "a-spray"]) {
    assert.equal(doneTask(run([{ type: "logging.set", id, value: false }], full), "logging"), false, id);
  }
  const shared = run([...logging, { type: "test.run", id: "shared-password" }]);
  assert.match(shared.log[0], /user=vpn-shared/);
  assert.match(out(run([{ type: "test.run", id: "office-home" }, cmd("gwlog")])), /VPN/);
});

test("investigating means reading the log and blocking the spraying address, not a colleague's", () => {
  assert.equal(doneTask(run([{ type: "block.add", address: SPRAY_SOURCE }]), "investigate"), false);
  assert.equal(doneTask(run([cmd("logs")]), "investigate"), false);
  assert.equal(doneTask(run(investigate), "investigate"), true);
  assert.match(out(run([cmd("logs summary")])), /198\.51\.100\.23: failed sign-ins for 6 different users/);
  assert.equal(doneTask(run([...investigate, { type: "block.add", address: "203.0.113.77" }]), "investigate"), false);
  const blocked = run([...investigate, { type: "block.add", address: "203.0.113.77" }, ...settings, ...scope, { type: "test.run", id: "finance-hotel" }]);
  assert.equal(ok("finance-hotel", blocked), false);
  const removed = run([{ type: "block.remove", address: "203.0.113.77" }], blocked);
  assert.equal(doneTask(removed, "investigate"), true);
});

test("test results and scans go stale when the design changes afterwards", () => {
  assert.equal(doneTask(finished, "verify"), true);
  const changed = run([gw({ posture: "login" })], finished);
  assert.notEqual(fingerprint(changed), fingerprint(finished));
  assert.equal(doneTask(changed, "verify"), false);
  const retested = run([cmd(`nmap -Pn -sT -p 443 ${GATEWAY}`), cmd(`nmap -Pn -sU -p 500 ${GATEWAY}`), { type: "test.run", id: "all" }], changed);
  assert.equal(doneTask(retested, "verify"), false);
  assert.equal(ok("goes-unhealthy", retested), false);
});

test("the closing questions need every answer right", () => {
  assert.equal(doneTask(finished, "questions"), true);
  assert.equal(doneTask(run(answers.slice(0, 2)), "questions"), false);
  assert.equal(doneTask(run([{ type: "answer.set", question: "spray", value: "a" }], finished), "questions"), false);
});

test("the ticket cannot be submitted until every task is done, and only once", () => {
  assert.equal(applyAction(project, run(build), { type: "ticket.submit", at: "x" }).completedAt, null);
  const submitted = applyAction(project, finished, { type: "ticket.submit", at: "first" });
  assert.equal(applyAction(project, submitted, { type: "ticket.submit", at: "second" }).completedAt, "first");
});

test("invalid actions are ignored", () => {
  const state = project.initial();
  assert.deepEqual(applyAction(project, state, gw({ protocol: "carrier-pigeon" as never })), state);
  assert.deepEqual(applyAction(project, state, { type: "scope.set", group: "everyone", resource: "lan", value: true }), state);
  assert.deepEqual(applyAction(project, state, { type: "block.add", address: "8.8.8.8" }), state);
  assert.deepEqual(applyAction(project, state, { type: "block.add", address: "198.51.100.999" }), state);
  assert.deepEqual(applyAction(project, state, { type: "logging.set", id: "nothing", value: true }), state);
  assert.deepEqual(applyAction(project, state, { type: "test.run", id: "nothing" }), state);
  assert.deepEqual(applyAction(project, state, { type: "answer.set", question: "spray", value: "z" }), state);
});

test("saved state survives a reload, and a reset starts over", () => {
  const store = createMemoryStore();
  store.save(project.slug, finished);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, finished);
  assert.deepEqual(done(loaded!), project.tasks.map(() => true));
  assert.equal(acceptSaved({ ...finished, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...finished, gw: null }, project.slug), null);
  assert.equal(acceptSaved(finished, "another-project"), null);
  assert.deepEqual(applyAction(project, finished, { type: "reset" }), project.initial());
});

test("the scenario uses documentation addresses only", () => {
  const addresses = [GATEWAY, SPRAY_SOURCE, ...TESTS.map((item) => item.source)];
  for (const address of addresses) assert.match(address, /^(192\.0\.2|198\.51\.100|203\.0\.113)\./);
});

console.log(`vpn: ${passed} tests passed`);
