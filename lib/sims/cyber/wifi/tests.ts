import assert from "node:assert/strict";
import { applyAction, guestReach, staffJoin } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findWifiProject } from "../projects";
import { storageKey } from "../persistence";
import { ALERTS, PORTS, QUESTIONS, ROGUE_CLIENTS, ROGUE_PORT, SCAN } from "./scenario";
import type { WifiAction, WifiState } from "./types";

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

const project = findWifiProject("cybersecurity", "network-defence", "wi-fi-defence", "secure-the-office-wi-fi");
assert.ok(project, "module 25 project is registered");

const run = (actions: WifiAction[], from: WifiState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: WifiState) => project.tasks.map((task) => task.check(state));
const ids = ["mode", "radius", "scan", "rogue", "guest", "alerts", "questions"];
const only = (state: WifiState, id: string) => done(state)[ids.indexOf(id)];

const staff: WifiAction[] = [{ type: "staff.set", settings: { mode: "wpa3-ent", pmf: "required", wps: false, eap: "tls" } }];
const radius: WifiAction[] = [
  { type: "radius.server", id: "nps1", value: true },
  { type: "radius.server", id: "nps2", value: true },
  { type: "radius.set", settings: { validate: true, acceptAny: false, secret: "unique", logs: true } },
];
const scan: WifiAction[] = SCAN.map((row) => ({ type: "scan.classify", bssid: row.bssid, value: row.answer }));
const rogue: WifiAction[] = [
  { type: "port.shut", port: ROGUE_PORT, value: true },
  { type: "rogue.remove" },
  ...ROGUE_CLIENTS.filter((client) => client.connected).map((client) => ({ type: "rogue.reset", user: client.id, value: true }) as WifiAction),
];
const guest: WifiAction[] = [
  { type: "guest.set", settings: { created: true, vlan: 30, subnet: "198.51.100.0/24", security: "voucher", isolation: true, sessionHours: 4, internet: "allow", internal: "deny", mgmt: "deny" } },
];
const alerts: WifiAction[] = [
  { type: "alerts.set", settings: { wips: true, rogueReport: true, wiredChecks: true, hideSsid: false, macFilter: false } },
  ...ALERTS.filter((alert) => alert.wanted).map((alert) => ({ type: "alerts.rule", id: alert.id, value: true }) as WifiAction),
];
const answers: WifiAction[] = QUESTIONS.map((item) => ({ type: "answer.set", id: item.id, value: item.answer }));
const everything = [...staff, ...radius, ...scan, ...rogue, ...guest, ...alerts, ...answers];

test("a fresh project has no completed task and shows the weak starting settings", () => {
  assert.deepEqual(done(project.initial()), ids.map(() => false));
  const join = staffJoin(project.initial());
  assert.ok(join.ok && join.risk.some((risk) => risk.includes("WPS")) && join.risk.some((risk) => risk.includes("shared passphrase")));
});

test("a learner completing every task can submit the ticket", () => {
  const state = run(everything);
  assert.deepEqual(done(state), ids.map(() => true));
  assert.equal(applyAction(project, state, { type: "ticket.submit", at: "2026-12-22T01:00:00Z" }).completedAt, "2026-12-22T01:00:00Z");
});

test("submitting before every task passes does nothing", () => {
  assert.equal(applyAction(project, run(staff), { type: "ticket.submit", at: "x" }).completedAt, null);
});

test("a longer shared passphrase, WPA3-Personal or TKIP is not the staff design", () => {
  assert.equal(only(run([{ type: "staff.set", settings: { mode: "wpa3-psk", wps: false } }]), "mode"), false);
  assert.equal(only(run([{ type: "staff.set", settings: { mode: "wpa2-ent", pmf: "required", wps: false } }]), "mode"), false);
  assert.equal(only(run([{ type: "staff.set", settings: { mode: "tkip", pmf: "required", wps: false } }]), "mode"), false);
  assert.equal(only(run([{ type: "staff.set", settings: { mode: "wpa3-ent", pmf: "required", wps: true } }]), "mode"), false);
});

test("WPA3 forces protected management frames to required", () => {
  const state = run([{ type: "staff.set", settings: { mode: "wpa3-ent", pmf: "optional" } }]);
  assert.equal(state.staff.pmf, "required");
});

test("PEAP, a single RADIUS server, one shared secret or accepting any certificate fail the RADIUS task", () => {
  const base = run([...staff, ...radius]);
  assert.equal(only(base, "radius"), true);
  assert.equal(only(run([{ type: "staff.set", settings: { eap: "peap" } }], base), "radius"), false);
  assert.equal(only(run([{ type: "radius.server", id: "nps2", value: false }], base), "radius"), false);
  assert.equal(only(run([{ type: "radius.set", settings: { secret: "same" } }], base), "radius"), false);
  assert.equal(only(run([{ type: "radius.set", settings: { acceptAny: true } }], base), "radius"), false);
  assert.equal(only(run([{ type: "radius.set", settings: { logs: false } }], base), "radius"), false);
  assert.equal(only(run([{ type: "radius.set", settings: { validate: false } }], base), "radius"), false);
});

test("joining explains the risk of PEAP with certificate prompts and of one RADIUS server", () => {
  const peap = run([{ type: "staff.set", settings: { mode: "wpa3-ent", wps: false, eap: "peap" } }, { type: "radius.server", id: "nps1", value: true }]);
  const join = staffJoin(peap);
  assert.ok(join.ok);
  assert.ok(join.risk.some((risk) => risk.includes("any server certificate")));
  assert.ok(join.risk.some((risk) => risk.includes("only one RADIUS server")));
  assert.equal(staffJoin(run(staff)).ok, false, "no RADIUS server means nobody can log in");
  assert.equal(staffJoin(run([{ type: "staff.set", settings: { mode: "wpa3-ent", eap: "" } }, ...radius])).ok, false);
  assert.deepEqual(staffJoin(run([...staff, ...radius])).risk, []);
});

test("scan: each access point must be classified correctly", () => {
  assert.equal(only(run(scan), "scan"), true);
  const swapped = run(scan.map((action) => (action.type === "scan.classify" && action.value === "rogue" ? { ...action, value: "twin" as const } : action)));
  assert.equal(only(swapped, "scan"), false);
  assert.equal(only(run(scan.slice(1)), "scan"), false);
});

test("rogue response runs in order: port, removal, then credential resets", () => {
  assert.equal(run([{ type: "rogue.remove" }]).response.removed, false, "cannot remove before the port is locked");
  const locked = run([...scan, { type: "port.shut", port: ROGUE_PORT, value: true }]);
  assert.equal(applyAction(project, locked, { type: "rogue.reset", user: "imran", value: true }).response.reset.length, 0, "cannot reset before removal");
  assert.equal(only(run([...scan, ...rogue]), "rogue"), true);
});

test("rogue response: shutting a legitimate port, resetting the wrong people or skipping the review fails", () => {
  const base = run([...scan, ...rogue]);
  assert.equal(only(run([{ type: "port.shut", port: "Gi1/0/2", value: true }], base), "rogue"), false);
  assert.equal(only(run([{ type: "rogue.reset", user: "rita", value: true }], base), "rogue"), false);
  assert.equal(only(run([{ type: "rogue.reset", user: "tariq", value: false }], base), "rogue"), false);
  assert.equal(only(run([...scan, { type: "port.shut", port: ROGUE_PORT, value: true }, { type: "rogue.remove" }]), "rogue"), false);
  assert.equal(only(run(rogue), "rogue"), false, "the rogue AP must also be classified as rogue");
  const undone = run([{ type: "port.shut", port: ROGUE_PORT, value: false }], base);
  assert.deepEqual(undone.response, { shut: [], removed: false, reset: [] });
});

test("guest: a different SSID on the staff VLAN is not a guest network, whatever the firewall says", () => {
  const sameVlan = run([{ type: "guest.set", settings: { ...guest[0].type === "guest.set" ? guest[0].settings : {}, vlan: 10 } }]);
  assert.equal(only(sameVlan, "guest"), false);
  const reach = Object.fromEntries(guestReach(sameVlan).map((item) => [item.id, item.ok]));
  assert.equal(reach.server, true);
  assert.equal(reach.ap, true);
  assert.ok(guestReach(sameVlan).find((item) => item.id === "server")!.why.includes("Same VLAN"));
});

test("guest: every missing piece fails the task and the connection test shows why", () => {
  const base = run(guest);
  assert.equal(only(base, "guest"), true);
  const reach = Object.fromEntries(guestReach(base).map((item) => [item.id, item.ok]));
  assert.deepEqual(reach, { internet: true, server: false, printer: false, ap: false, guest: false });
  for (const settings of [{ internal: "allow" }, { mgmt: "allow" }, { isolation: false }, { sessionHours: 24 }, { sessionHours: 0 }, { security: "open" }, { internet: "deny" }, { subnet: "192.0.2.0/24" }, { created: false }] as const) {
    assert.equal(only(run([{ type: "guest.set", settings }], base), "guest"), false, JSON.stringify(settings));
  }
  assert.ok(guestReach(project.initial()).every((item) => !item.ok));
});

test("alerts: hiding the SSID, MAC filtering and noisy alerts fail the task", () => {
  const base = run(alerts);
  assert.equal(only(base, "alerts"), true);
  assert.equal(only(run([{ type: "alerts.set", settings: { hideSsid: true } }], base), "alerts"), false);
  assert.equal(only(run([{ type: "alerts.set", settings: { macFilter: true } }], base), "alerts"), false);
  assert.equal(only(run([{ type: "alerts.rule", id: "lease", value: true }], base), "alerts"), false);
  assert.equal(only(run([{ type: "alerts.rule", id: "deauth", value: false }], base), "alerts"), false);
  assert.equal(only(run([{ type: "alerts.set", settings: { wips: false } }], base), "alerts"), false);
});

test("questions: a wrong or missing answer fails, unknown ids and options are ignored", () => {
  assert.equal(only(run(answers), "questions"), true);
  assert.equal(only(run([...answers, { type: "answer.set", id: "hide", value: "slow" }]), "questions"), false);
  assert.equal(only(run(answers.slice(1)), "questions"), false);
  assert.deepEqual(run([{ type: "answer.set", id: "nope", value: "x" }, { type: "answer.set", id: "hide", value: "nonsense" }]).answers, {});
});

test("invalid settings and ids are ignored", () => {
  const start = project.initial();
  const state = run([
    { type: "staff.set", settings: { mode: "wep" as never, pmf: "maybe" as never, eap: "leap" as never } },
    { type: "radius.server", id: "nps9", value: true },
    { type: "radius.set", settings: { secret: "none" as never } },
    { type: "scan.classify", bssid: "nope", value: "rogue" },
    { type: "scan.classify", bssid: SCAN[0].bssid, value: "evil" as never },
    { type: "port.shut", port: "Gi9/9/9", value: true },
    { type: "rogue.reset", user: "nobody", value: true },
    { type: "guest.set", settings: { vlan: 99 as never, subnet: "10.0.0.0/8" as never, sessionHours: 3 as never, internal: "maybe" as never } },
    { type: "alerts.rule", id: "nope", value: true },
    { type: "tab.open", tab: "nowhere" as never },
  ]);
  assert.deepEqual(state, start);
});

test("tabs are tracked as viewed", () => {
  const state = run([{ type: "tab.open", tab: "guest" }, { type: "tab.open", tab: "guest" }]);
  assert.deepEqual(state.viewed, ["ssids", "guest"]);
  assert.equal(state.tab, "guest");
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
  assert.equal(acceptSaved({ ...good, response: { ...good.response, shut: "no" } }, project.slug), null);
  assert.equal(acceptSaved({ ...good, guest: null }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.ok(storageKey("user-1", project.slug, 1).includes("cybersecurity"));
});

test("reset returns the project to its start", () => {
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

test("scenario uses fictional names and documentation addresses only", () => {
  assert.equal(PORTS.filter((port) => port.rogue).length, 1);
  const text = JSON.stringify([PORTS, ROGUE_CLIENTS, SCAN]);
  const addresses = text.match(/\d+\.\d+\.\d+\.\d+/g) ?? [];
  assert.deepEqual(addresses, []);
});

console.log(`wifi: ${passed} tests passed`);
