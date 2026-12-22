import assert from "node:assert/strict";
import { applyAction, findings, fingerprint, flowPasses, passwordProblem } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { secureTheOfficeIotDevices as project } from "./project";
import { DEVICES, FLOWS, QUESTIONS } from "./scenario";
import type { IotAction, IotState } from "./types";

let passed = 0;
function test(name: string, run: () => void) {
  try {
    run();
    passed += 1;
  } catch (error) {
    console.error(`FAIL iot: ${name}`);
    throw error;
  }
}

const run = (actions: IotAction[], from: IotState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const cmd = (input: string): IotAction => ({ type: "console.run", input });
const done = (state: IotState) => project.tasks.map((task) => task.check(state));
const out = (state: IotState) => state.console.map((line) => line.text).join("\n");
const add = (action: "allow" | "deny", src: string, dst: string, service: string, log = false): IotAction => ({ type: "rule.add", rule: { action, src, dst, service, log } });

const discover: IotAction[] = [cmd("show mac-table"), cmd("dhcp leases"), cmd("nmap -sV -p 21,22,23,80,443,554,8080 192.168.1.0/24 --exclude 192.168.1.90")];
const inventory: IotAction[] = DEVICES.map((item) => ({ type: "inv.set", device: item.id, kind: item.kind, owner: item.owner, purpose: "Documented purpose" }));
const passwords: Record<string, string> = { "cam-lobby": "Lq7!vTuNdra-41", "cam-carpark": "Wm3#kRaven-82x", printer: "Hs9$pBrook-55q", display: "Nd4%yFalcon-26z", badge: "Xe6&cTundra-70k" };
const logins: IotAction[] = Object.entries(passwords).map(([device, password]) => ({ type: "cred.set", device, password, vaulted: true }));
const off = (device: string, ...services: string[]): IotAction[] => services.map((service) => ({ type: "svc.set", device, service, enabled: false }));
const services: IotAction[] = [...off("cam-lobby", "telnet", "http"), ...off("cam-carpark", "telnet", "http"), ...off("printer", "ftp", "http", "snmp"), ...off("display", "ssh")];
const patch = (device: string): IotAction[] => [
  { type: "fw.source", device, source: "vendor" },
  { type: "fw.backup", device },
  { type: "fw.verify", device },
  { type: "fw.install", device },
  { type: "fw.test", device },
];
const firmware: IotAction[] = [...patch("cam-lobby"), ...patch("cam-carpark"), ...patch("printer"), { type: "eol.set", device: "display", value: true }];
const zones: IotAction[] = DEVICES.map((item) => ({ type: "zone.set", device: item.id, zone: item.right }));
const policy: IotAction[] = [
  { type: "rule.remove", id: 1 },
  add("allow", "iot", "recorder", "https"),
  add("allow", "iot", "access", "https"),
  add("allow", "iot", "infra", "dns"),
  add("allow", "iot", "infra", "ntp"),
  add("allow", "users", "iot", "https"),
  add("allow", "users", "iot", "http"),
  add("allow", "jump", "ot", "modbus"),
  add("deny", "any", "any", "any", true),
];
const answers: IotAction[] = QUESTIONS.map((item) => ({ type: "answer.set", question: item.id, value: item.answer }));
const finished = run([...discover, ...inventory, ...logins, ...services, ...firmware, ...zones, ...policy, cmd("verify"), ...answers]);

test("a fresh project has no task done, and the flat network allows everything", () => {
  assert.deepEqual(done(project.initial()), project.tasks.map(() => false));
  assert.ok(findings(project.initial()).length > 10);
});

test("a learner who does the work completes every task and can submit", () => {
  assert.deepEqual(done(finished), project.tasks.map(() => true));
  assert.deepEqual(findings(finished), []);
  assert.match(out(finished), /No findings/);
  const submitted = applyAction(project, finished, { type: "ticket.submit", at: "first" });
  assert.equal(submitted.completedAt, "first");
  assert.equal(applyAction(project, submitted, { type: "ticket.submit", at: "second" }).completedAt, "first");
});

test("the ticket cannot be submitted until every task is done", () => {
  assert.equal(applyAction(project, run([...discover, ...inventory]), { type: "ticket.submit", at: "x" }).completedAt, null);
});

test("every device is found by passive sources; the controller is not on DHCP", () => {
  const dhcp = run([cmd("dhcp leases")]);
  assert.equal(dhcp.devices.controller.found, false);
  assert.equal(dhcp.devices.printer.found, true);
  assert.equal(done(dhcp)[0], false);
  assert.equal(done(run([cmd("show mac-table")]))[0], true);
  assert.equal(done(run([cmd("ip neigh show")]))[0], true);
});

test("lesson 5: actively scanning the building controller faults it and fails discovery", () => {
  const swept = run([cmd("show mac-table"), cmd("nmap -sn 192.168.1.0/24")]);
  assert.equal(swept.controllerDisturbed, true);
  assert.match(out(swept), /faulted/);
  assert.equal(done(swept)[0], false);
  const direct = run([cmd("show mac-table"), cmd("nmap -sV -p 502 192.168.1.90")]);
  assert.equal(direct.controllerDisturbed, true);
  assert.ok(findings(direct).some((item) => item.includes("faulted")));
  assert.equal(done(run([cmd("show mac-table"), cmd("nmap -sn 192.168.1.0/24 --exclude 192.168.1.90")]))[0], true);
});

test("scans refuse networks that are not ours and bad ports", () => {
  const state = run([cmd("nmap -sn 203.0.113.0/24"), cmd("nmap -sV -p 99999 192.168.1.0/24"), cmd("nmap 192.168.1.0/24"), cmd("nmap -sn")]);
  assert.equal(state.console.filter((line) => line.kind === "error").length, 4);
  assert.equal(state.ran.length, 0);
});

test("the service scan shows the open management ports the lessons warn about", () => {
  const text = out(run([cmd("nmap -sV -p 21,22,23,80,443,554,8080 192.168.1.0/24 --exclude 192.168.1.90")]));
  assert.match(text, /192\.168\.1\.41/);
  assert.match(text, /23\/tcp\s+open\s+telnet/);
  assert.match(text, /21\/tcp\s+open\s+ftp/);
  assert.match(text, /Excluded from the scan: 192\.168\.1\.90/);
});

test("inventory: wrong kind, owner or an empty purpose fails", () => {
  const base = run([...discover, ...inventory]);
  assert.equal(done(base)[1], true);
  assert.equal(done(run([{ type: "inv.set", device: "controller", kind: "iot", owner: "Facilities", purpose: "heating" }], base))[1], false);
  assert.equal(done(run([{ type: "inv.set", device: "printer", kind: "iot", owner: "Facilities", purpose: "printing" }], base))[1], false);
  assert.equal(done(run([{ type: "inv.set", device: "printer", kind: "iot", owner: "IT", purpose: " " }], base))[1], false);
  assert.equal(done(run(inventory))[1], false, "devices not found yet cannot be recorded");
});

test("logins: weak, reused or unsaved passwords do not pass", () => {
  const base = run([...discover, ...logins]);
  assert.equal(done(base)[2], true);
  assert.ok(passwordProblem("admin123456789"));
  assert.ok(passwordProblem("Short1!"));
  assert.ok(passwordProblem("alllowercaseletters"));
  const weak = run([{ type: "cred.set", device: "cam-lobby", password: "Admin-Camera-2024!", vaulted: true }], run([...discover, ...logins.slice(1)]));
  assert.equal(done(weak)[2], false);
  assert.match(out(weak), /rejected/);
  const shared = run([{ type: "cred.set", device: "cam-carpark", password: passwords["cam-lobby"], vaulted: true }], base);
  assert.equal(done(shared)[2], false, "one password for every camera");
  assert.match(out(shared), /same password/);
  const unsaved = run([{ type: "cred.set", device: "badge", password: passwords.badge, vaulted: false }], base);
  assert.equal(done(unsaved)[2], false);
  assert.equal(done(run([...discover, ...logins.slice(0, 4)]))[2], false, "the badge reader's shared installer password is still there");
});

test("the password itself is never stored", () => {
  assert.ok(!JSON.stringify(finished).includes(passwords.printer));
});

test("services: leaving Telnet open, or switching off what the device needs, fails", () => {
  const base = run([...discover, ...services]);
  assert.equal(done(base)[3], true);
  assert.equal(done(run([...discover, ...services.slice(1)]))[3], false);
  const broken = run([{ type: "svc.set", device: "cam-lobby", service: "rtsp", enabled: false }], base);
  assert.equal(done(broken)[3], false);
  assert.ok(findings(broken).some((item) => item.includes("needs it")));
});

test("services: operational technology is not changed from here", () => {
  const state = run([...discover, { type: "svc.set", device: "controller", service: "modbus", enabled: false }]);
  assert.equal(state.devices.controller.services.modbus, true);
  assert.match(out(state), /agreed with its owner/);
});

test("firmware: the whole process works, and an unofficial file or a skipped step does not", () => {
  assert.equal(done(run([...discover, ...firmware]))[4], true);
  const forum = run([...discover, { type: "fw.source", device: "printer", source: "forum" }, { type: "fw.backup", device: "printer" }, { type: "fw.verify", device: "printer" }, { type: "fw.install", device: "printer" }]);
  assert.equal(forum.devices.printer.fw.updated, false);
  assert.match(out(forum), /does not match/);
  const noBackup = run([...discover, { type: "fw.source", device: "printer", source: "vendor" }, { type: "fw.verify", device: "printer" }, { type: "fw.install", device: "printer" }]);
  assert.equal(noBackup.devices.printer.fw.updated, false);
  const noHash = run([...discover, { type: "fw.source", device: "printer", source: "vendor" }, { type: "fw.backup", device: "printer" }, { type: "fw.install", device: "printer" }]);
  assert.equal(noHash.devices.printer.fw.updated, false);
  assert.equal(run([...discover, { type: "fw.install", device: "printer" }]).devices.printer.fw.updated, false);
});

test("firmware: both cameras at once is refused; the second waits for a tested first", () => {
  const prep = (device: string): IotAction[] => patch(device).slice(0, 3);
  const state = run([...discover, ...prep("cam-lobby"), ...prep("cam-carpark"), { type: "fw.install", device: "cam-lobby" }, { type: "fw.install", device: "cam-carpark" }]);
  assert.equal(state.devices["cam-lobby"].fw.updated, true);
  assert.equal(state.devices["cam-carpark"].fw.updated, false);
  assert.match(out(state), /Test the update on Camera, lobby first/);
  const later = run([{ type: "fw.test", device: "cam-lobby" }, { type: "fw.install", device: "cam-carpark" }, { type: "fw.test", device: "cam-carpark" }], state);
  assert.equal(later.devices["cam-carpark"].fw.tested, true);
  assert.equal(done(run([...discover, ...patch("cam-lobby").slice(0, 4), ...patch("cam-carpark"), ...patch("printer"), { type: "eol.set", device: "display", value: true }]))[4], false, "installed but never tested");
});

test("firmware: a device with no update cannot be installed, and end of life must be flagged on the right device", () => {
  const none = run([...discover, { type: "fw.install", device: "display" }]);
  assert.match(out(none), /publishes no update/);
  const base = run([...discover, ...firmware]);
  assert.equal(done(run([{ type: "eol.set", device: "display", value: false }], base))[4], false);
  assert.equal(done(run([{ type: "eol.set", device: "cam-lobby", value: true }], base))[4], false, "a supported camera is not end of life");
  assert.equal(done(run([...discover, ...firmware.slice(0, -1)]))[4], false);
});

test("segmentation: the controller belongs on the OT VLAN, not the IoT VLAN", () => {
  assert.equal(done(run([...discover, ...zones]))[5], true);
  assert.equal(done(run([...discover, ...zones, { type: "zone.set", device: "controller", zone: "iot" }]))[5], false);
  assert.equal(done(run([...discover, ...zones, { type: "zone.set", device: "cam-lobby", zone: "lan" }]))[5], false);
  assert.match(out(run([...discover, { type: "zone.set", device: "cam-lobby", zone: "iot" }])), /192\.168\.50\.11/);
});

test("policy: the allow-all rule, an open VLAN and a missing logged deny all fail", () => {
  const base = run([...discover, ...zones, ...policy]);
  assert.equal(done(base)[6], true);
  assert.equal(done(run([...discover, ...zones, ...policy.slice(1)]))[6], false, "allow-all rule still first");
  assert.equal(done(run([...discover, ...zones, ...policy.slice(0, -1), add("deny", "any", "any", "any", false)]))[6], false, "deny does not log");
  assert.equal(done(run([...discover, ...zones, ...policy.slice(0, -1)]))[6], false, "no explicit deny at the end");
  const open = run([...discover, ...zones, ...policy.slice(0, -1), add("allow", "iot", "users", "any"), policy[policy.length - 1]]);
  assert.equal(done(open)[6], false, "VLAN created but all traffic allowed to the user network");
  const internet = run([...discover, ...zones, ...policy.slice(0, -1), add("allow", "iot", "internet", "https"), policy[policy.length - 1]]);
  assert.equal(done(internet)[6], false, "cameras may not call the internet");
  const noTime = run([...discover, ...zones, ...policy.filter((action) => !(action.type === "rule.add" && action.rule.service === "ntp"))]);
  assert.equal(done(noTime)[6], false, "forgetting NTP");
  const noDns = run([...discover, ...zones, ...policy.filter((action) => !(action.type === "rule.add" && action.rule.service === "dns"))]);
  assert.equal(done(noDns)[6], false, "forgetting DNS");
});

test("policy: rule order matters and the firewall test command explains each verdict", () => {
  const state = run([...discover, ...zones, ...policy]);
  const moved = run([{ type: "rule.move", id: state.rules[state.rules.length - 1].id, by: -1 }], state);
  assert.equal(done(moved)[6], false, "the deny moved above the last allow");
  assert.match(out(run([cmd("test cam-lobby recorder https")], state)), /ALLOWED: cam-lobby -> recorder https\. rule/);
  assert.match(out(run([cmd("test cam-lobby fileserver smb")], state)), /BLOCKED/);
  assert.match(out(run([cmd("test users controller modbus")], state)), /BLOCKED/);
  assert.equal(run([cmd("test nobody recorder https")], state).console.at(-1)?.kind, "error");
  assert.match(out(run([cmd("rules")], state)), /end\) implicit deny/);
});

test("on the flat network every flow that should be blocked is allowed", () => {
  const start = project.initial();
  assert.ok(FLOWS.filter((flow) => flow.want === "deny").every((flow) => !flowPasses(start, flow)));
  assert.ok(FLOWS.filter((flow) => flow.want === "allow").every((flow) => flowPasses(start, flow)));
});

test("verification: it reports the exposure, finds leftovers and goes stale after a change", () => {
  const before = run([...discover, cmd("verify")]);
  assert.match(out(before), /\d+ findings?:/);
  assert.match(out(before), /factory or shared login/);
  assert.equal(done(before)[7], false);
  assert.match(out(finished), /Services a staff laptop can reach/);
  assert.match(out(finished), /Printer, 2nd floor \(192\.168\.50\.20\): HTTPS printing and admin \(443\)/);
  assert.match(out(finished), /Building controller.*not reachable/);
  const changed = run([{ type: "rule.add", rule: { action: "allow", src: "users", dst: "iot", service: "telnet", log: false } }], run([{ type: "rule.remove", id: finished.rules[finished.rules.length - 1].id }], finished));
  assert.equal(done(changed)[7], false);
  const stale = run([{ type: "svc.set", device: "badge", service: "https", enabled: false }, { type: "svc.set", device: "badge", service: "https", enabled: true }, { type: "eol.set", device: "display", value: false }, { type: "eol.set", device: "display", value: true }], finished);
  assert.equal(fingerprint(stale), finished.verified, "settings put back give the same fingerprint");
  const different = run([{ type: "cred.set", device: "badge", password: "Rk8@dJuniper-37m", vaulted: true }], finished);
  assert.equal(done(different)[7], false, "the work changed after the last scan");
  assert.equal(done(run([cmd("verify")], different))[7], true);
});

test("questions: wrong answers fail and unknown choices are ignored", () => {
  assert.equal(done(finished)[8], true);
  assert.equal(done(run([{ type: "answer.set", question: "scan", value: "scan" }], finished))[8], false);
  assert.equal(done(run([{ type: "answer.set", question: "monitor", value: "agent" }], finished))[8], false);
  assert.deepEqual(run([{ type: "answer.set", question: "scan", value: "nonsense" }, { type: "answer.set", question: "nope", value: "scan" }]).answers, {});
  assert.ok(QUESTIONS.length <= 3);
});

test("invalid actions are ignored", () => {
  const state = run(discover);
  assert.deepEqual(applyAction(project, state, { type: "zone.set", device: "printer", zone: "banana" }), state);
  assert.deepEqual(applyAction(project, state, { type: "zone.set", device: "nothing", zone: "iot" }), state);
  assert.deepEqual(applyAction(project, state, add("allow", "moon", "any", "any")), state);
  assert.deepEqual(applyAction(project, state, add("allow", "any", "any", "gopher")), state);
  assert.deepEqual(applyAction(project, state, { type: "inv.set", device: "printer", kind: "toaster", owner: "IT", purpose: "printing" }), state);
  assert.deepEqual(applyAction(project, state, { type: "cred.set", device: "controller", password: "Aa1!aaaaaaaaaaaa", vaulted: true }), state);
  assert.deepEqual(applyAction(project, state, { type: "fw.source", device: "display", source: "vendor" }), state);
});

test("console: unknown commands, clear and the history limit", () => {
  assert.equal(run([cmd("whoami")]).console.at(-1)?.kind, "error");
  assert.ok(run([cmd("help")]).console.length > 5);
  assert.deepEqual(run([cmd("help"), cmd("clear")]).console, []);
  let state = project.initial();
  for (let index = 0; index < 100; index += 1) state = applyAction(project, state, cmd("help"));
  assert.ok(state.console.length <= 200);
});

test("saved state survives a reload, and a reset starts over", () => {
  const store = createMemoryStore();
  store.save(project.slug, finished);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(finished)));
  assert.deepEqual(done(loaded!), project.tasks.map(() => true));
  const partial = run([...discover, ...logins, ...zones]);
  store.save(project.slug, partial);
  assert.deepEqual(done(store.load(project.slug)!), done(partial));
  assert.equal(acceptSaved({ ...finished, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...finished, devices: null }, project.slug), null);
  assert.equal(acceptSaved({ ...finished, devices: { printer: {} } }, project.slug), null);
  assert.equal(acceptSaved({ ...finished, rules: "no" }, project.slug), null);
  assert.equal(acceptSaved(finished, "another-project"), null);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
  assert.deepEqual(applyAction(project, finished, { type: "reset" }), project.initial());
});

test("the scenario uses private and documentation addresses only", () => {
  const allowed = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.)/;
  for (const item of DEVICES) for (const address of Object.values(item.address)) assert.match(address, allowed);
});

console.log(`iot: ${passed} tests passed`);
