import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { lockDownTheAccessLayer as project } from "./projects/lock-down-the-access-layer";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL access layer project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const type = (state: BuilderState, id: string, lines: string[]) => lines.reduce((current, line) => runCommand(current, id, line).state, state);
const out = (state: BuilderState, id: string, line: string) => runCommand(state, id, line).output;
const sw = (lines: string[]) => ["enable", "configure terminal", ...lines, "end"];

const PORT_SECURITY = sw([
  "interface range fa0/1 - 2",
  "switchport port-security",
  "switchport port-security maximum 1",
  "switchport port-security mac-address sticky",
  "switchport port-security violation restrict",
  "interface fa0/3",
  "switchport port-security",
  "switchport port-security maximum 2",
  "switchport port-security mac-address sticky",
  "interface fa0/6",
  "switchport port-security",
  "switchport port-security mac-address 0050.7966.6806",
  "switchport port-security violation shutdown",
]);
const SNOOPING = sw(["ip dhcp snooping", "ip dhcp snooping vlan 20", "interface gi0/1", "ip dhcp snooping trust"]);
const RENEW = ["pc1", "pc2", "pc3", "dock3"];
const DAI = sw([
  "arp access-list STATIC-HOSTS",
  "permit ip host 10.20.0.50 mac host 0050.7966.6850",
  "exit",
  "ip arp inspection vlan 20",
  "ip arp inspection filter STATIC-HOSTS vlan 20",
  "interface gi0/1",
  "ip arp inspection trust",
]);
const STORM = sw(["interface range fa0/1 - 4", "storm-control broadcast level 5.00"]);
const PARK = sw(["vlan 999", "name UNUSED", "interface range fa0/7 - 8", "switchport mode access", "switchport access vlan 999", "switchport nonegotiate", "shutdown", "interface gi0/2", "switchport mode access", "switchport access vlan 999", "switchport nonegotiate", "shutdown"]);

const renewAll = (state: BuilderState) => RENEW.reduce((current, id) => runCommand(current, id, "ipconfig /renew").state, state);
const proof = (state: BuilderState) => ["ping 10.30.0.10", "ping 10.20.0.50"].reduce((current, line) => runCommand(current, "pc1", line).state, state);

// Fa0/3 needs a bounce after the maximum is raised, so the solution sets the maximum first.
const solved = () => {
  let state = type(fresh(), "sw", PORT_SECURITY);
  state = type(state, "sw", SNOOPING);
  state = renewAll(state);
  state = type(state, "sw", DAI);
  state = type(state, "sw", STORM);
  state = type(state, "sw", PARK);
  return proof(state);
};

test("the project is registered and its tasks use lessons 1 to 5", () => {
  assert.equal(findBuilderProject("network-engineering", "switch-security", "lock-down-the-access-layer"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
});

test("a fresh network is open: nothing is done, the rogue router and the spoofer win", () => {
  const state = fresh();
  assert.deepEqual(done(state), []);
  // The rogue router answers ARP for the gateway, so the file server cannot be reached.
  assert.match(out(state, "pc1", "ping 10.30.0.10"), /Request timed out|Reply from 10\.20\.0\.\d+: Destination/);
  assert.match(out(state, "pc1", "ping 10.20.0.50"), /Reply from 10\.20\.0\.50/);
  assert.match(out(state, "unknown", "ping 10.20.0.50"), /Reply from 10\.20\.0\.50/);
  // A PC that renews takes the rogue lease.
  const renewed = runCommand(fresh(), "pc1", "ipconfig /renew");
  assert.match(renewed.output, /Default Gateway \. \. \. \. \. \. \. \. \. : 10\.20\.0\.250/);
});

test("a learner completing the project", () => {
  assert.deepEqual(done(solved()), project.tasks.map((task) => task.id));
  assert.match(out(solved(), "pc1", "ping 10.30.0.10"), /Reply from 10\.30\.0\.10/);
});

test("port security behaves like the real switch", () => {
  const state = type(fresh(), "sw", PORT_SECURITY);
  const one = out(state, "sw", "show port-security interface fa0/1");
  assert.match(one, /Port Security\s+: Enabled/);
  assert.match(one, /Port Status\s+: Secure-up/);
  assert.match(one, /Violation Mode\s+: Restrict/);
  assert.match(one, /Sticky MAC Addresses\s+: 1/);
  assert.match(out(state, "sw", "show port-security address"), /0050\.7966\.6801\s+SecureSticky\s+Fa0\/1/);
  assert.match(out(state, "sw", "show running-config"), /switchport port-security mac-address sticky 0050\.7966\.6801/);
  // The unknown laptop trips the meeting-room port and shows up in the err-disabled list and the log.
  assert.match(out(state, "sw", "show interfaces status err-disabled"), /Fa0\/6\s+err-disabled\s+psecure-violation/);
  assert.match(out(state, "sw", "show logging"), /PSECURE_VIOLATION.*0050\.7966\.6899.*FastEthernet0\/6/);
  assert.match(out(state, "unknown", "ping 10.20.0.50"), /General failure|Request timed out/);
  assert.match(out(state, "sw", "show port-security interface fa0/6"), /Port Status\s+: Secure-shutdown/);
  // Ports that are not access ports refuse port security.
  const trunk = type(fresh(), "sw", ["enable", "configure terminal", "interface fa0/7", "switchport mode trunk"]);
  assert.match(out(trunk, "sw", "switchport port-security"), /Command rejected/);
  assert.match(out(type(fresh(), "sw", ["enable", "configure terminal", "interface fa0/1"]), "sw", "switchport port-security violation shutdown"), /not enabled/);
});

test("the mistakes the lessons warn about are not accepted", () => {
  // The default maximum of 1 on the shared desk takes the port err-disabled, and raising it does not bring it back without a bounce.
  const defaultMax = type(fresh(), "sw", sw(["interface fa0/3", "switchport port-security", "switchport port-security mac-address sticky"]));
  assert.match(out(defaultMax, "sw", "show interfaces status err-disabled"), /Fa0\/3\s+err-disabled/);
  const raised = type(defaultMax, "sw", sw(["interface fa0/3", "switchport port-security maximum 2"]));
  assert.match(out(raised, "sw", "show interfaces status err-disabled"), /Fa0\/3/);
  assert.ok(!done(raised).includes("desk"));
  const bounced = type(raised, "sw", sw(["interface fa0/3", "shutdown", "no shutdown"]));
  assert.doesNotMatch(out(bounced, "sw", "show interfaces status err-disabled"), /Fa0\/3/);
  assert.ok(done(bounced).includes("desk"));
  // Bouncing without raising the maximum trips the port again.
  const again = type(defaultMax, "sw", sw(["interface fa0/3", "shutdown", "no shutdown"]));
  assert.match(out(again, "sw", "show interfaces status err-disabled"), /Fa0\/3/);
  // Sticky on the meeting-room socket learns the unknown laptop instead of locking it out.
  const learned = type(fresh(), "sw", sw(["interface fa0/6", "switchport port-security", "switchport port-security mac-address sticky"]));
  assert.ok(!done(learned).includes("room"));
  // Protect mode is silent: not accepted for the desks.
  const silent = type(fresh(), "sw", PORT_SECURITY.map((line) => line.replace("violation restrict", "violation protect")));
  assert.ok(!done(silent).includes("pcs"));
  // Snooping without trusting the uplink leaves every client without a lease.
  const noTrust = renewAll(type(fresh(), "sw", sw(["ip dhcp snooping", "ip dhcp snooping vlan 20"])));
  assert.match(out(noTrust, "pc1", "ipconfig /renew"), /unable to contact your DHCP server/);
  assert.ok(!done(noTrust).includes("snooping"));
  // Snooping on but not on the VLAN protects nothing: the rogue router still wins.
  const noVlan = type(fresh(), "sw", sw(["ip dhcp snooping", "interface gi0/1", "ip dhcp snooping trust"]));
  assert.match(out(noVlan, "pc1", "ipconfig /renew"), /Default Gateway \. \. \. \. \. \. \. \. \. : 10\.20\.0\.250/);
  assert.ok(!done(renewAll(noVlan)).includes("leases"));
  // Trusting the rogue's port is the same as having no snooping.
  const trustAll = type(fresh(), "sw", [...SNOOPING, ...sw(["interface fa0/5", "ip dhcp snooping trust"])]);
  assert.ok(!done(trustAll).includes("snooping"));
});

test("DHCP snooping removes the rogue server and builds the binding table", () => {
  const state = renewAll(type(fresh(), "sw", SNOOPING));
  assert.match(out(state, "pc1", "ipconfig /all"), /IPv4 Address\. \. \. \. \. \. \. \. \. \. \. : 10\.20\.0\.101/);
  assert.match(out(state, "pc1", "ipconfig /all"), /Default Gateway \. \. \. \. \. \. \. \. \. : 10\.20\.0\.1\n/);
  assert.match(out(state, "pc1", "ipconfig /all"), /Physical Address\. \. \. \. \. \. \. \. \. : 00-50-79-66-68-01/);
  const table = out(state, "sw", "show ip dhcp snooping binding");
  assert.match(table, /00:50:79:66:68:01\s+10\.20\.0\.101\s+86400\s+dhcp-snooping\s+20\s+FastEthernet0\/1/);
  assert.match(table, /Total number of bindings: 4/);
  assert.match(out(state, "sw", "show ip dhcp snooping"), /GigabitEthernet0\/1\s+yes/);
  assert.match(out(state, "sw", "show logging"), /DHCP_SNOOPING_UNTRUSTED_PORT.*DHCPOFFER/);
  const released = runCommand(state, "pc1", "ipconfig /release");
  assert.match(released.output, /Windows IP Configuration/);
  assert.match(out(released.state, "pc1", "ipconfig /all"), /Autoconfiguration IPv4 Address/);
  assert.match(out(released.state, "sw", "show ip dhcp snooping binding"), /Total number of bindings: 3/);
});

test("Dynamic ARP Inspection stops the spoofer, and needs the table, the trust and the ACL", () => {
  const withoutDai = renewAll(type(fresh(), "sw", SNOOPING));
  // Snooping alone does not stop an ARP spoofer.
  assert.match(out(withoutDai, "pc1", "ping 10.30.0.10"), /Request timed out|Reply from 10\.20\.0\.\d+: Destination/);
  const state = proof(type(withoutDai, "sw", DAI));
  assert.match(out(state, "pc1", "ping 10.30.0.10"), /Reply from 10\.30\.0\.10/);
  assert.match(out(state, "sw", "show ip arp inspection"), /20\s+Enabled\s+Active\s+STATIC-HOSTS/);
  assert.match(out(state, "sw", "show logging"), /SW_DAI-4-DHCP_SNOOPING_DENY.*Fa0\/5/);
  // No trust on the uplink: the gateway's answers are dropped.
  const noTrust = proof(type(withoutDai, "sw", DAI.filter((line) => line !== "ip arp inspection trust")));
  assert.match(out(noTrust, "pc1", "ping 10.30.0.10"), /Request timed out|Destination host unreachable/);
  assert.ok(!done(noTrust).includes("dai"));
  // No ARP ACL: the printer's answers are dropped.
  const noAcl = proof(type(withoutDai, "sw", sw(["ip arp inspection vlan 20", "interface gi0/1", "ip arp inspection trust"])));
  assert.match(out(noAcl, "pc1", "ping 10.20.0.50"), /Destination host unreachable|Request timed out/);
  assert.ok(!done(noAcl).includes("dai"));
  assert.ok(!done(noAcl).includes("prove"));
  // DAI before the clients renew: their pairs are not in the table, so even the gateway is lost.
  const early = type(fresh(), "sw", [...SNOOPING, ...DAI]);
  assert.match(out(early, "pc1", "ping 10.30.0.10"), /Request timed out|Destination host unreachable/);
  assert.match(out(early, "sw", "show ip dhcp snooping binding"), /Total number of bindings: 0/);
  // A filter needs an ARP ACL that exists.
  assert.match(out(type(fresh(), "sw", ["enable", "configure terminal"]), "sw", "ip arp inspection filter NOPE vlan 20"), /does not exist/);
});

test("a ping proof from before the configuration does not count, and changing the configuration voids it", () => {
  let state = proof(fresh());
  assert.ok(!done(state).includes("prove"));
  state = type(state, "sw", sw(["interface gi0/1", "no ip arp inspection trust"]));
  const finished = solved();
  assert.ok(done(finished).includes("prove"));
  const voided = type(finished, "sw", sw(["interface gi0/1", "no ip arp inspection trust"]));
  assert.ok(!done(voided).includes("prove"));
  assert.ok(!done(voided).includes("dai"));
});

test("storm control and the parked ports are checked", () => {
  assert.ok(done(type(fresh(), "sw", STORM)).includes("storm"));
  assert.ok(!done(type(fresh(), "sw", sw(["interface range fa0/1 - 4", "storm-control broadcast level 90.00"]))).includes("storm"));
  assert.ok(!done(type(fresh(), "sw", sw(["interface range fa0/1 - 3", "storm-control broadcast level 5.00"]))).includes("storm"));
  const stormShow = out(type(fresh(), "sw", STORM), "sw", "show storm-control");
  assert.match(stormShow, /Fa0\/1\s+Forwarding\s+5\.00%/);
  assert.ok(done(type(fresh(), "sw", PARK)).includes("park"));
  assert.ok(!done(type(fresh(), "sw", PARK.filter((line) => line !== "name UNUSED"))).includes("park"));
  assert.ok(!done(type(fresh(), "sw", PARK.filter((line) => line !== "switchport nonegotiate"))).includes("park"));
  assert.ok(!done(type(fresh(), "sw", PARK.filter((line) => line !== "shutdown"))).includes("park"));
});

test("state survives a reload", () => {
  const state = solved();
  const loaded = parseBuilder(serializeBuilder(state));
  assert.ok(loaded);
  assert.deepEqual(done(loaded!), project.tasks.map((task) => task.id));
  assert.match(out(loaded!, "sw", "show port-security interface fa0/6"), /Secure-shutdown/);
});
