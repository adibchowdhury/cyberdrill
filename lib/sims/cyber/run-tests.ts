import "./soc/tests";
import "./soc/ransomware-tests";
import "./soc/edr-tests";
import "./soc/capture-tests";
import "./soc/macro-tests";
import "./soc/five-questions-tests";
import "./soc/flood-shop-tests";
import "./soc/hr-onboarding-tests";
import "./soc/failed-logons-tests";
import "./soc/threat-report-tests";
import "./soc/coverage-tests";
import "./soc/zeek-tests";
import "./soc/ids-tests";
import "./lab/tests";
import "./edr/tests";
import "./physical/tests";
import "./access/tests";
import "./attack-map/tests";
import "./download/tests";
import "./briefing/tests";
import "./office/tests";
import "./programme/tests";
import "./drift/tests";
import "./segment/tests";
import "./byod/tests";
import "./wifi/tests";
import "./logreview/tests";
import "./protocols/tests";
import "./image/tests";
import "./harden/tests";
import "./linuxharden/tests";
import "./firewall-review/tests";
import "./logging/tests";
import "./phish/tests";
import assert from "node:assert/strict";
import { applyAction, runConsole } from "./engine";
import { acceptSaved, createMemoryStore, storageKey } from "./persistence";
import { findCyberProject } from "./projects";
import { DECOY_NAME, SUSPICIOUS_DESTINATION, SUSPICIOUS_NAME, SUSPICIOUS_PID } from "./scenarios/suspicious-connection";
import type { CyberAction, CyberState } from "./types";

let passed = 0;
function test(name: string, run: () => void) {
  try {
    run();
    passed += 1;
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

const project = findCyberProject("cybersecurity", "security-foundations", "networking-for-security", "explain-a-suspicious-connection");
assert.ok(project, "module 4 project is registered");
const scenario = project.scenario;

function run(actions: CyberAction[], from: CyberState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: CyberState) => project!.tasks.map((task) => task.check(state));
const beacon = scenario.firewall.filter((row) => row.source === "beacon");
const decoy = scenario.firewall.filter((row) => row.source === "decoy");

test("scenario data is consistent and uses documentation ranges", () => {
  assert.equal(beacon.length, 120);
  assert.ok(beacon.every((row) => row.src === "10.0.4.23" && row.dst === SUSPICIOUS_DESTINATION && row.dport === 443));
  const gaps = beacon.slice(1).map((row, index) => Date.parse(row.time.replace(" ", "T")) - Date.parse(beacon[index].time.replace(" ", "T")));
  assert.ok(gaps.every((gap) => gap >= 59_000 && gap <= 61_000), "beacon repeats about every 60 seconds");
  const lesson = scenario.firewall.find((row) => row.time === "2026-12-15 09:14:02" && row.src === "10.0.4.23" && row.dst === SUSPICIOUS_DESTINATION);
  assert.equal(`${lesson?.sport} ${lesson?.bytesOut} ${lesson?.bytesIn}`, "51544 5120 1480", "matches the example line in lesson 5");
  const publicAddress = /^(?:192\.0\.2|198\.51\.100|203\.0\.113)\./;
  for (const row of scenario.firewall) {
    for (const address of [row.src, row.dst]) assert.ok(/^10\./.test(address) || publicAddress.test(address), `${address} is private or documentation`);
  }
  assert.ok(scenario.dns.every((row) => /\.example\.(com|net|org)$|^updates\.vendor-example\.com$/.test(row.name)));
  assert.ok(scenario.firewall.every((row, index) => row.id === index + 1 && (index === 0 || row.time >= scenario.firewall[index - 1].time)));
  assert.ok(scenario.dns.some((row) => row.rcode === "NXDOMAIN"), "ordinary typos produce NXDOMAIN too");
  // every beacon connection is preceded by a lookup of the suspicious name from the same host
  const lookups = scenario.dns.filter((row) => row.client === "10.0.4.23" && row.name === SUSPICIOUS_NAME);
  assert.equal(lookups.length, 120);
  assert.ok(lookups.every((row) => row.answer === SUSPICIOUS_DESTINATION && row.ttl === 60));
  assert.ok(decoy.length > 0 && decoy.every((row) => row.dst === "192.0.2.80"));
});

test("a fresh project has no completed task", () => {
  assert.deepEqual(done(project.initial()), [false, false, false]);
});

const task1: CyberAction[] = [
  { type: "row.flag", id: beacon[40].id },
  { type: "answer.set", field: "protocol", value: "TCP" },
  { type: "answer.set", field: "port", value: "443" },
  { type: "answer.set", field: "service", value: project.services[0] },
  { type: "answer.set", field: "direction", value: "outbound" },
];
const task2: CyberAction[] = [
  { type: "tool.open", tool: "dns" },
  { type: "dns.name", value: "Telemetry-Sync.example.net." },
  { type: "tool.open", tool: "lookup" },
  { type: "lookup.run", query: SUSPICIOUS_NAME },
  { type: "expected.set", value: "unexpected" },
];
const investigate: CyberAction[] = [
  { type: "tool.open", tool: "liveresponse" },
  { type: "console.run", input: "Get-NetTCPConnection -State Established" },
  { type: "console.run", input: `Get-Process -Id ${SUSPICIOUS_PID}` },
];
const task3: CyberAction[] = [
  ...investigate,
  ...["regular-interval", "new-domain", "single-host", "temp-process"].map((id) => ({ type: "evidence.toggle", id }) as CyberAction),
  { type: "decision.set", value: "escalate" },
  { type: "note.set", value: "LAPTOP-JLEE (10.0.4.23) beacons to 203.0.113.45 on 443 every 60 s. Domain registered 6 days ago, process runs from Temp. Escalating to incident response." },
];

test("a learner completing the project passes every task", () => {
  const state = run([...task1, ...task2, ...task3]);
  assert.deepEqual(done(state), [true, true, true]);
  const submitted = applyAction(project, state, { type: "ticket.submit", at: "2026-12-17T01:00:00Z" });
  assert.equal(submitted.completedAt, "2026-12-17T01:00:00Z");
});

test("submitting before every task passes does nothing", () => {
  const state = run([...task1]);
  assert.equal(applyAction(project, state, { type: "ticket.submit", at: "x" }).completedAt, null);
});

test("task 1: flagging the vendor updater instead of the beacon fails", () => {
  const state = run(task1.map((action) => (action.type === "row.flag" ? { type: "row.flag", id: decoy[3].id } : action)) as CyberAction[]);
  assert.equal(done(state)[0], false);
});

test("task 1: wrong protocol, port or direction fails", () => {
  for (const [field, value] of [["protocol", "UDP"], ["port", "80"], ["direction", "inbound"], ["service", "DNS"]] as const) {
    assert.equal(done(run([...task1, { type: "answer.set", field, value }]))[0], false, field);
  }
});

test("answers outside the offered choices are ignored", () => {
  const state = run([{ type: "answer.set", field: "protocol", value: "GRE" }, { type: "answer.set", field: "port", value: "4x4y3" }, { type: "row.flag", id: 999999 }]);
  assert.equal(state.answers.protocol, "");
  assert.equal(state.answers.port, "443", "non-digits are stripped");
  assert.equal(state.flaggedRow, null);
});

test("task 2: needs the lookup run, the right name and the right judgement", () => {
  assert.equal(done(run(task2.filter((action) => action.type !== "lookup.run")))[1], false, "no lookup run");
  assert.equal(done(run(task2.map((action) => (action.type === "dns.name" ? { type: "dns.name", value: DECOY_NAME } : action)) as CyberAction[]))[1], false, "decoy name");
  assert.equal(done(run([...task2, { type: "expected.set", value: "expected" }]))[1], false, "called it expected");
  assert.equal(done(run(task2))[1], true);
});

test("task 3: the common mistakes the lessons warn about fail", () => {
  const base = run(task3);
  assert.equal(done(base)[2], true);
  assert.equal(done(applyAction(project, base, { type: "decision.set", value: "close" }))[2], false, "closing the ticket");
  assert.equal(done(applyAction(project, base, { type: "evidence.toggle", id: "port-443" }))[2], false, "trusting the port number");
  assert.equal(done(applyAction(project, base, { type: "evidence.toggle", id: "public-address" }))[2], false, "any public address is malicious");
  assert.equal(done(applyAction(project, base, { type: "note.set", value: "Escalating." }))[2], false, "unexplained note");
  assert.equal(done(applyAction(project, base, { type: "note.set", value: "LAPTOP-JLEE beacons every 60 seconds to a domain registered 6 days ago; escalating it now." }))[2], false, "note lacks the addresses");
  const thin = run([...investigate, { type: "evidence.toggle", id: "regular-interval" }, { type: "decision.set", value: "escalate" }, { type: "note.set", value: "x".repeat(60) + " 10.0.4.23 203.0.113.45" }]);
  assert.equal(done(thin)[2], false, "needs at least three pieces of evidence");
});

test("task 3: citing the process without ever looking at it does not count", () => {
  const state = run(task3.filter((action) => action.type !== "console.run"));
  assert.equal(done(state)[2], false);
});

test("evidence ids that are not offered are ignored", () => {
  assert.deepEqual(run([{ type: "evidence.toggle", id: "nonsense" }]).evidence, []);
});

test("tools are tracked as viewed", () => {
  const state = run([{ type: "tool.open", tool: "dns" }, { type: "tool.open", tool: "dns" }]);
  assert.deepEqual(state.viewed, ["firewall", "dns"]);
  assert.equal(state.tool, "dns");
});

test("console: Get-NetTCPConnection shows the owning process like PowerShell", () => {
  const result = runConsole(scenario, "Get-NetTCPConnection -State Established | Select-Object LocalPort, RemoteAddress, RemotePort, OwningProcess");
  assert.equal(result.ran, "conns");
  assert.equal(result.lines[1], "LocalPort RemoteAddress RemotePort OwningProcess");
  assert.ok(result.lines.some((line) => /^\s*52210 203\.0\.113\.45\s+443\s+4812$/.test(line)), result.lines.join("\n"));
  assert.ok(runConsole(scenario, "Get-NetTCPConnection -State Established").lines[1].includes("State"));
  assert.equal(runConsole(scenario, "Get-NetTCPConnection -Bogus").error, true);
});

test("console: Get-Process -Id shows the program and its folder", () => {
  const plain = runConsole(scenario, "get-process -id 4812");
  assert.equal(plain.ran, "proc:4812");
  assert.ok(plain.lines[1].endsWith("ProcessName") && plain.lines[3].endsWith("winupdsvc"));
  const detail = runConsole(scenario, "Get-Process -Id 4812 | Select-Object Id, ProcessName, Path");
  assert.ok(detail.lines.join("\n").includes("C:\\Users\\jlee\\AppData\\Local\\Temp\\winupdsvc.exe"));
  assert.ok(runConsole(scenario, "Get-Process -Id 3320 | Select-Object Path").lines.join("\n").includes("Program Files"));
  const missing = runConsole(scenario, "Get-Process -Id 9999");
  assert.equal(missing.error, true);
  assert.equal(missing.lines[0], "Get-Process : Cannot find a process with the process identifier 9999.");
  assert.equal(runConsole(scenario, "Get-Process chrome").error, true);
});

test("console: nslookup answers like Windows and reports missing names", () => {
  const found = runConsole(scenario, "nslookup telemetry-sync.example.net");
  assert.deepEqual(found.lines, ["Server:  dc01.example.com", "Address:  10.0.0.2", "", "Non-authoritative answer:", "Name:    telemetry-sync.example.net", "Address:  203.0.113.45"]);
  assert.ok(runConsole(scenario, "nslookup nothing.example.org").lines.at(-1)?.includes("Non-existent domain"));
  assert.equal(runConsole(scenario, "nslookup").error, true);
});

test("console: unknown commands, help, clear and history limits", () => {
  assert.equal(runConsole(scenario, "whoami").error, true);
  assert.ok(runConsole(scenario, "help").lines.length > 3);
  let state = run([{ type: "console.run", input: "help" }, { type: "console.run", input: "   " }]);
  assert.equal(state.console[0].kind, "input");
  state = applyAction(project, state, { type: "console.run", input: "clear" });
  assert.deepEqual(state.console, []);
  for (let index = 0; index < 100; index += 1) state = applyAction(project, state, { type: "console.run", input: "help" });
  assert.ok(state.console.length <= 200);
});

test("lookup tool: records for the domain and the address, and misses", () => {
  const domain = run([{ type: "lookup.run", query: ` ${SUSPICIOUS_NAME.toUpperCase()} ` }]);
  assert.ok(domain.lookups[0].lines.some((line) => line.includes("2026-12-09")));
  assert.deepEqual(domain.ran, [`lookup:${SUSPICIOUS_NAME}`]);
  const ip = run([{ type: "lookup.run", query: SUSPICIOUS_DESTINATION }]);
  assert.ok(ip.lookups[0].lines.some((line) => line.includes("PTR): none")));
  const miss = run([{ type: "lookup.run", query: "nowhere.example.org" }]);
  assert.deepEqual(miss.lookups[0].lines, ["No record found for nowhere.example.org."]);
  assert.deepEqual(miss.ran, []);
});

test("state survives a reload and stays serializable", () => {
  const state = run([...task1, ...task2, ...task3]);
  const store = createMemoryStore();
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), [true, true, true]);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
});

test("saved state of another version, project or shape is rejected", () => {
  const good = JSON.parse(JSON.stringify(project.initial()));
  assert.ok(acceptSaved(good, project.slug));
  assert.equal(acceptSaved({ ...good, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...good, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...good, ran: "no" }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.ok(storageKey("user-1", project.slug).includes("cybersecurity"));
  assert.notEqual(storageKey("user-1", project.slug), storageKey("user-2", project.slug));
});

test("reset returns the project to its start", () => {
  assert.deepEqual(run([...task1, { type: "reset" }]), project.initial());
});

console.log(`cyber simulator: ${passed} tests passed`);
