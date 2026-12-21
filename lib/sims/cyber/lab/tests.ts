import assert from "node:assert/strict";
import { applyAction, reach } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findLabProject } from "../projects";
import { RULE_CHOICES, subnetProblem } from "./scenario";
import type { LabAction, LabState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL lab project: ${name}`);
    throw error;
  }
}

const project = findLabProject("cybersecurity", "security-foundations", "security-lab-and-toolkit", "build-a-safe-practice-lab");
assert.ok(project, "module 8 project is registered");

function run(actions: LabAction[], from: LabState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: LabState) => project!.tasks.map((task) => task.check(state));
const ids = project.tasks.map((task) => task.id);
const only = (...passing: string[]) => ids.map((id) => passing.includes(id));
const say = (input: string): LabAction => ({ type: "console.run", input });
const on = (target: string): LabAction => ({ type: "console.target", target });
const consoleText = (state: LabState) => state.console.map((line) => line.text).join("\n");

const networks: LabAction[] = [
  { type: "net.create", name: "labnet", mode: "internal", subnet: "192.168.56.0/24" },
  { type: "net.create", name: "updates", mode: "nat", subnet: "10.0.2.0/24" },
];
const machines: LabAction[] = [
  { type: "vm.create", name: "win-lab", os: "windows" },
  { type: "vm.create", name: "ubuntu-lab", os: "ubuntu" },
  { type: "vm.create", name: "analyst", os: "analyst" },
];
const attach: LabAction[] = ["win-lab", "ubuntu-lab", "analyst"].map((name) => ({ type: "vm.adapter", name, slot: 0, network: "net1" }) as LabAction);
const prove: LabAction[] = [on("win-lab"), say("ping -c 2 192.168.1.1"), say("ping -c 2 example.com")];
const lockDown: LabAction[] = [{ type: "vm.sharing", name: "win-lab", sharedFolders: false, clipboard: "off" }];
const snapshots: LabAction[] = [on("host"), ...["win-lab", "ubuntu-lab", "analyst"].map((name) => say(`VBoxManage snapshot "${name}" take "clean-install"`))];
const scan: LabAction[] = [on("analyst"), say("nmap -sV 192.168.56.101")];
const capture: LabAction[] = [on("ubuntu-lab"), say("ping -c 3 192.168.56.103"), on("analyst"), say("tcpdump -i eth0 -c 100 -w lab.pcap"), say("tshark -r lab.pcap -Y icmp")];
const rules: LabAction[] = RULE_CHOICES.filter((rule) => rule.good).map((rule) => ({ type: "rule.toggle", id: rule.id }) as LabAction);
const journal: LabAction[] = [{ type: "journal.set", value: "Lab journal, 21 Dec. Goal: a practice lab that cannot reach the office. Built labnet as an isolated internal network, three machines, and pinged the gateway and example.com to confirm isolation. Took a clean-install snapshot of each machine first." }];
const everything = [...networks, ...machines, ...attach, ...prove, ...lockDown, ...snapshots, ...scan, ...capture, ...rules, ...journal];

test("a fresh project has no completed task", () => {
  assert.deepEqual(done(project.initial()), ids.map(() => false));
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run(everything);
  assert.deepEqual(done(state), ids.map(() => true));
  assert.equal(applyAction(project, state, { type: "ticket.submit", at: "2026-12-21T10:00:00Z" }).completedAt, "2026-12-21T10:00:00Z");
});

test("submitting before every task passes does nothing", () => {
  assert.equal(applyAction(project, run([...networks, ...machines]), { type: "ticket.submit", at: "x" }).completedAt, null);
});

test("networks: lab ranges must be private, /24 and not the office's", () => {
  assert.equal(subnetProblem("192.168.56.0/24"), null);
  assert.ok(subnetProblem("8.8.8.0/24"));
  assert.ok(subnetProblem("192.168.56.0/16"));
  for (const subnet of ["8.8.8.0/24", "192.168.1.0/24", "300.1.1.0/24", "nonsense"]) {
    const state = run([{ type: "net.create", name: "labnet", mode: "internal", subnet }]);
    assert.equal(state.networks.length, 0, subnet);
    assert.ok(state.message.length > 0);
  }
  assert.equal(done(run([{ type: "net.create", name: "labnet", mode: "internal", subnet: "192.168.1.0/24" }]))[0], false);
  assert.equal(run([...networks, { type: "net.create", name: "labnet", mode: "hostonly", subnet: "192.168.57.0/24" }]).networks.length, 2, "duplicate name refused");
  assert.equal(run([...networks, { type: "net.create", name: "other", mode: "hostonly", subnet: "192.168.56.0/24" }]).networks.length, 2, "duplicate range refused");
});

test("tasks 1 and 2: isolated network and NAT update network", () => {
  assert.deepEqual(done(run(networks)), only("isolated-network", "update-network"));
  assert.deepEqual(done(run([networks[0]])), only("isolated-network"));
  assert.deepEqual(done(run([{ type: "net.create", name: "labnet", mode: "nat", subnet: "192.168.56.0/24" }])), only("update-network"), "a NAT network is not an isolated one");
  assert.deepEqual(done(run([{ type: "net.create", name: "labnet", mode: "bridged", subnet: "x" }])).slice(0, 2), [false, false]);
});

test("task 3: needs all three kinds of machine", () => {
  assert.equal(done(run(machines))[2], true);
  assert.equal(done(run(machines.slice(0, 2)))[2], false);
  assert.equal(run([machines[0], machines[0]]).vms.length, 1, "duplicate names refused");
});

test("task 4: a bridged adapter or a dual connection fails", () => {
  const base = run([...networks, ...machines, ...attach]);
  assert.equal(done(base)[3], true);
  const withBridge = run([{ type: "net.create", name: "home", mode: "bridged", subnet: "" }, { type: "vm.adapter", name: "win-lab", slot: 1, network: "net3" }], base);
  assert.equal(done(withBridge)[3], false, "bridged to the office");
  const dual = run([{ type: "vm.adapter", name: "ubuntu-lab", slot: 1, network: "net2" }], base);
  assert.equal(done(dual)[3], false, "labnet and NAT at once");
  assert.equal(done(run([{ type: "vm.adapter", name: "analyst", slot: 0, network: "" }], base))[3], false, "an unattached machine");
});

test("task 5: pinging the office and the internet from an isolated machine fails, and that proves isolation", () => {
  const base = run([...networks, ...machines, ...attach]);
  const proved = run(prove, base);
  assert.equal(done(proved)[4], true);
  assert.ok(consoleText(proved).includes("100% packet loss"));
  assert.ok(consoleText(proved).includes("Temporary failure in name resolution"));
  assert.equal(done(run([on("win-lab"), say("ping -c 2 192.168.1.1")], base))[4], false, "only one of the two");
  assert.equal(done(run(prove))[4], false, "machines never attached");
});

test("task 5: a bridged lab answers the ping, so it does not pass until it is fixed", () => {
  const leaky = run([...networks, { type: "net.create", name: "home", mode: "bridged", subnet: "" }, ...machines, ...attach, { type: "vm.adapter", name: "win-lab", slot: 0, network: "net3" } as LabAction, ...prove]);
  assert.ok(leaky.pings.some((ping) => ping.target === "192.168.1.1" && ping.ok));
  assert.ok(consoleText(leaky).includes("64 bytes from 192.168.1.1"));
  assert.equal(done(leaky)[4], false);
  const fixed = run([{ type: "vm.adapter", name: "win-lab", slot: 0, network: "net1" }, ...prove], leaky);
  assert.equal(done(fixed)[4], true, "ping again after fixing");
  const natLeak = run([{ type: "vm.adapter", name: "win-lab", slot: 0, network: "net2" }, ...prove], fixed);
  assert.equal(done(natLeak)[4], false, "NAT reaches the internet");
});

test("task 6: shared folders and the clipboard must both be off on the Windows machine", () => {
  const base = run(machines);
  assert.equal(done(base)[5], false, "template defaults leave sharing on");
  assert.equal(done(run(lockDown, base))[5], true);
  assert.equal(done(run([{ type: "vm.sharing", name: "win-lab", sharedFolders: false, clipboard: "bidirectional" }], base))[5], false);
  assert.equal(done(run([{ type: "vm.sharing", name: "win-lab", sharedFolders: true, clipboard: "off" }], base))[5], false);
  assert.equal(run([{ type: "vm.sharing", name: "win-lab", sharedFolders: false, clipboard: "everyone" as never }], base).vms[0].clipboard, "bidirectional");
});

test("task 7: snapshots come from VBoxManage and must exist on every machine", () => {
  const base = run(machines);
  const taken = run(snapshots, base);
  assert.equal(done(taken)[6], true);
  assert.ok(consoleText(taken).includes("Snapshot taken. UUID:"));
  assert.equal(done(run(snapshots.slice(0, 3), base))[6], false);
  assert.equal(done(run([on("host"), say('VBoxManage snapshot "win-lab" take "before"')], base))[6], false, "wrong name");
  const again = run([on("host"), say('VBoxManage snapshot "win-lab" take "clean-install"')], taken);
  assert.ok(again.console.at(-1)?.kind === "error" && again.console.at(-1)?.text.includes("already exists"));
  assert.ok(run([on("host"), say("VBoxManage list vms")], base).console.some((line) => line.text.startsWith('"win-lab" {')));
  assert.ok(run([on("host"), say('VBoxManage snapshot "nope" take "x"')], base).console.at(-1)?.text.includes("Could not find"));
});

test("task 8: scanning a lab machine passes; scanning the office or the internet fails and is refused", () => {
  const base = run([...networks, ...machines, ...attach]);
  const good = run(scan, base);
  assert.equal(done(good)[7], true);
  assert.ok(consoleText(run([on("analyst"), say("nmap -sV 192.168.56.102")], base)).includes("22/tcp  open  ssh"));
  assert.ok(consoleText(good).includes("135/tcp open  msrpc"));
  assert.ok(consoleText(run([on("win-lab"), say("nmap -sV 192.168.56.102")], base)).includes("not recognized"), "no nmap on the Windows client");
  for (const target of ["192.168.1.20", "192.168.1.0/24", "example.com", "203.0.113.5", "192.168.56.250"]) {
    const bad = run([on("analyst"), say(`nmap -sV ${target}`)], base);
    assert.ok(bad.console.at(-2)?.text.startsWith("Refused in the simulation"), target);
    assert.equal(bad.scans.at(-1)?.inScope, false);
    assert.equal(done(run(scan, bad))[7], false, `${target}: the violation stays on record`);
  }
  const apart = run([on("analyst"), say("nmap -sV 192.168.56.102")], run([...networks, ...machines, ...attach, { type: "vm.adapter", name: "analyst", slot: 0, network: "net2" }]));
  assert.equal(apart.scans.at(-1)?.inScope, true, "a lab machine on another network is still in scope");
  assert.ok(consoleText(apart).includes("Host seems down"));
  assert.equal(done(apart)[7], true);
});

test("task 9: tcpdump and tshark follow the cabling and the filter", () => {
  const base = run([...networks, ...machines, ...attach]);
  const captured = run(capture, base);
  assert.equal(done(captured)[8], true);
  assert.equal(captured.pcaps["lab.pcap"].packets.length, 6);
  assert.ok(consoleText(captured).includes("ICMP  Echo (ping) request"));
  assert.equal(done(run([on("analyst"), say("tcpdump -i eth0 -c 100 -w lab.pcap"), say("tshark -r lab.pcap -Y icmp")], base))[8], false, "nothing to capture yet");
  assert.equal(done(run([...capture.slice(0, 4)], base))[8], false, "never read back");
  assert.equal(done(run([...capture.slice(0, 4), say("tshark -r lab.pcap")], base))[8], false, "needs a display filter");
  assert.equal(done(run([...capture.slice(0, 4), say("tshark -r lab.pcap -Y tcp")], base))[8], false, "filter that matches nothing");
  assert.ok(run([on("analyst"), say("tcpdump -i wlan9 -c 5 -w x.pcap")], base).console.at(-2)?.text.includes("No such device"));
  const apart = run([...networks, ...machines, ...attach, { type: "vm.adapter", name: "analyst", slot: 0, network: "net2" }, ...capture.slice(0, 2), on("analyst"), say("tcpdump -i eth0 -c 100 -w lab.pcap")]);
  assert.equal(apart.pcaps["lab.pcap"].packets.length, 0, "an analyst machine on another network sees nothing");
});

test("reach follows shared networks and ping works between lab machines", () => {
  const state = run([...networks, ...machines, ...attach, on("win-lab"), say("ping -c 2 192.168.56.102")]);
  assert.equal(reach(state, state.vms[0], "192.168.56.102").ok, true);
  assert.ok(consoleText(state).includes("2 packets transmitted, 2 received"));
  assert.equal(reach(state, state.vms[0], "192.168.56.240").ok, false);
  assert.ok(consoleText(run([on("win-lab"), say("ip addr")], state)).includes("192.168.56.101"));
});

test("task 10: rules need every good rule and none of the bad ones", () => {
  assert.equal(done(run(rules))[9], true);
  for (const bad of RULE_CHOICES.filter((rule) => !rule.good)) assert.equal(done(run([...rules, { type: "rule.toggle", id: bad.id }]))[9], false, bad.id);
  assert.equal(done(run(rules.slice(1)))[9], false);
  assert.equal(done(run([...rules, ...rules]))[9], false, "toggling twice switches it off");
});

test("task 11: the journal names the lab, snapshots, the goal and isolation", () => {
  const base = run([...networks]);
  assert.equal(done(run(journal, base))[10], true);
  assert.equal(done(run(journal))[10], false, "no lab network to name");
  assert.equal(done(run([{ type: "journal.set", value: "Goal: practise. labnet is isolated and I took a snapshot." }], base))[10], false, "too short");
  assert.equal(done(run([{ type: "journal.set", value: "x".repeat(140) + " labnet snapshot goal" }], base))[10], false, "no isolation");
});

test("console: clear, unknown commands, bad input and history limits", () => {
  const state = run([...networks, ...machines, on("analyst")]);
  assert.ok(run([say("whoami")], state).console.at(-1)?.kind === "error");
  assert.deepEqual(run([say("help"), say("clear")], state).console, []);
  assert.equal(run([say("   ")], state).console.length, 0);
  assert.ok(run([say("ping -c 99 example.com")], state).console.at(-1)?.text.startsWith("Usage"));
  assert.equal(run([on("nowhere")], state).target, "analyst");
  let long = state;
  for (let index = 0; index < 120; index += 1) long = applyAction(project, long, say("help"));
  assert.ok(long.console.length <= 200);
});

test("deleting a network unattaches its adapters; deleting a machine moves the console to the host", () => {
  const state = run([...networks, ...machines, ...attach, on("win-lab")]);
  const gone = run([{ type: "net.delete", id: "net1" }], state);
  assert.deepEqual(gone.vms[0].adapters, ["", ""]);
  const removed = run([{ type: "vm.delete", name: "win-lab" }], state);
  assert.equal(removed.target, "host");
  assert.equal(removed.vms.length, 2);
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
  assert.equal(acceptSaved({ ...good, vms: "none" }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
});

test("reset returns the project to its start", () => {
  assert.deepEqual(run([...networks, ...machines, { type: "reset" }]), project.initial());
});

console.log(`cyber lab project: ${passed} tests passed`);
