import assert from "node:assert/strict";
import { createMachine, linkState, prompt, runCommand } from "./engine";
import { setFinding } from "./layers";
import { parseNetwork, serializeNetwork } from "./persistence";
import { findNetworkProject, networkProjects } from "./projects";
import type { DeviceId, MachineState } from "./types";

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

function run(device: DeviceId, lines: string[], start: MachineState = createMachine()) {
  let state = start;
  let out = "";
  let code = 0;
  for (const line of lines) {
    const result = runCommand(state, device, line);
    state = result.state;
    out = result.output;
    code = result.code;
  }
  return { state, out, code };
}

const sw = (lines: string[], start?: MachineState) => run("sw1", lines, start);
const pc = (lines: string[], start?: MachineState) => run("pc-a", lines, start);
const project = networkProjects.find((item) => item.slug === "explain-a-slow-flat-network")!;
const done = (state: MachineState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);

test("prompts follow the switch mode", () => {
  assert.equal(prompt(createMachine(), "sw1"), "SW1>");
  assert.equal(prompt(sw(["enable"]).state, "sw1"), "SW1#");
  assert.equal(prompt(sw(["enable", "configure terminal"]).state, "sw1"), "SW1(config)#");
  assert.equal(prompt(sw(["enable", "conf t", "interface fa0/5"]).state, "sw1"), "SW1(config-if)#");
  assert.equal(prompt(sw(["enable", "conf t", "int fa0/5", "exit"]).state, "sw1"), "SW1(config)#");
  assert.equal(prompt(sw(["enable", "conf t", "int fa0/5", "end"]).state, "sw1"), "SW1#");
  assert.equal(prompt(sw(["enable", "disable"]).state, "sw1"), "SW1>");
  assert.equal(prompt(createMachine(), "pc-a"), "C:\\Users\\ana>");
});

test("IOS-style errors", () => {
  const invalid = sw(["show flarp"]);
  assert.equal(invalid.code, 1);
  assert.equal(invalid.out, `     ^\n% Invalid input detected at '^' marker.\n`.replace("     ^", `${" ".repeat("SW1>".length + 5)}^`));
  assert.equal(sw(["show"]).out, "% Incomplete command.\n");
  assert.equal(sw(["show mac"]).out, "% Incomplete command.\n");
  assert.match(sw(["configure terminal"]).out, /Invalid input detected/, "configure needs enable first");
  assert.match(sw(["enable", "duplex full"]).out, /Invalid input detected/, "duplex is an interface command");
  assert.match(sw(["enable", "conf t", "interface fa0/9"]).out, /Invalid input detected/);
  assert.match(sw(["enable", "conf t", "show mac address-table"]).out, /Invalid input detected/, "show is not a config-mode command");
  assert.match(sw(["enable", "conf t", "int fa0/5", "duplex sideways"]).out, /Invalid input detected/);
  assert.match(sw(["show running-config"]).out, /Invalid input detected/, "running-config needs privileged mode");
});

test("commands can be abbreviated and are recorded in full", () => {
  const result = sw(["sh mac addr"]);
  assert.equal(result.code, 0);
  assert.equal(result.state.log.at(-1)?.line, "show mac address-table");
  assert.equal(sw(["show int status"]).state.log.at(-1)?.line, "show interfaces status");
  assert.equal(sw(["show interfaces Fa0/5"]).state.log.at(-1)?.line, "show interfaces fastethernet0/5");
  assert.equal(sw(["show interfaces FastEthernet0/5"]).state.log.at(-1)?.line, "show interfaces fastethernet0/5");
});

test("MAC address table lists every device on its port", () => {
  const table = sw(["show mac address-table"]).out;
  assert.match(table, /0015\.5d0a\.142c\s+DYNAMIC\s+Fa0\/1/);
  assert.match(table, /0090\.2b11\.7e07\s+DYNAMIC\s+Fa0\/7/);
  assert.match(table, /0015\.5d0a\.1440\s+DYNAMIC\s+Fa0\/5/);
  assert.match(table, /Total Mac Addresses for this criterion: 6/);
  const one = sw(["show mac address-table address 0090.2b11.7e07"]).out;
  assert.match(one, /Fa0\/7/);
  assert.match(one, /Total Mac Addresses for this criterion: 1/);
  assert.doesNotMatch(one, /Fa0\/1/);
  assert.match(sw(["show mac address-table interface fa0/5"]).out, /0015\.5d0a\.1440/);
  assert.match(sw(["show mac address-table address 0000.0000.0000"]).out, /Total Mac Addresses for this criterion: 0/);
});

test("show interfaces status hides the mismatch the way a real switch does", () => {
  const status = sw(["show interfaces status"]).out;
  assert.match(status, /^Port\s+Name\s+Status\s+Vlan\s+Duplex\s+Speed Type/);
  assert.match(status, /Fa0\/1\s+connected\s+1\s+a-full\s+a-100/);
  assert.match(status, /Fa0\/5\s+connected\s+1\s+full\s+100/);
  assert.match(status, /Fa0\/4\s+notconnect/);
});

test("show interfaces shows the error counters that give the problems away", () => {
  const flooding = sw(["show interfaces fa0/7"]).out;
  assert.match(flooding, /FastEthernet0\/7 is up, line protocol is up \(connected\)/);
  assert.match(flooding, /Received 9412860 broadcasts/);
  const mismatch = sw(["show interfaces fa0/5"]).out;
  assert.match(mismatch, /Full-duplex, 100Mb\/s/);
  assert.match(mismatch, /18734 input errors, 18734 CRC/);
  assert.match(mismatch, /312 runts/);
  assert.match(sw(["show interfaces fa0/4"]).out, /is down, line protocol is down \(notconnect\)/);
});

test("running-config shows the hard-set port", () => {
  const config = sw(["enable", "show running-config"]).out;
  assert.match(config, /interface FastEthernet0\/5\n speed 100\n duplex full\n!/);
  assert.match(config, /interface FastEthernet0\/1\n!/);
});

test("duplex rules: only auto on the switch repairs a PC that is left on auto", () => {
  assert.equal(linkState({ duplex: "full", speed: "100" }).mismatch, true);
  assert.equal(linkState({ duplex: "full", speed: "auto" }).mismatch, true);
  assert.equal(linkState({ duplex: "half", speed: "auto" }).mismatch, false);
  assert.equal(linkState({ duplex: "auto", speed: "auto" }).mismatch, false);
  assert.equal(linkState({ duplex: "auto", speed: "100" }).duplex, "full");
});

test("windows host commands", () => {
  const ip = pc(["ipconfig"]).out;
  assert.match(ip, /IPv4 Address[ .]+: 10\.0\.10\.57/);
  assert.match(ip, /Subnet Mask[ .]+: 255\.255\.255\.0/);
  assert.match(ip, /Default Gateway[ .]+: 10\.0\.10\.1/);
  assert.match(pc(["ipconfig /all"]).out, /Physical Address[ .]+: 00-15-5D-0A-14-2C/);
  assert.match(pc(["IPCONFIG /ALL"]).out, /Physical Address/, "Windows commands ignore case");
  assert.match(pc(["getmac"]).out, /00-15-5D-0A-14-2C/);
  assert.equal(pc(["hostname"]).out, "PC-A\n");
  assert.match(pc(["frobnicate"]).out, /'frobnicate' is not recognized as an internal or external command/);
  assert.equal(pc(["ipconfig /bogus"]).code, 1);
});

test("arp -a shows the gateway, the server and the flooding device, plus the static entries", () => {
  const arp = pc(["arp -a"]).out;
  assert.match(arp, /Interface: 10\.0\.10\.57 --- 0x4/);
  assert.match(arp, /10\.0\.10\.1\s+00-1b-54-aa-01-01\s+dynamic/);
  assert.match(arp, /10\.0\.10\.99\s+00-90-2b-11-7e-07\s+dynamic/);
  assert.match(arp, /10\.0\.10\.255\s+ff-ff-ff-ff-ff-ff\s+static/);
  assert.doesNotMatch(arp, /10\.0\.10\.58/, "PC-B has not been talked to yet");
  const after = pc(["ping 10.0.10.58", "arp -a"]).out;
  assert.match(after, /10\.0\.10\.58\s+00-15-5d-0a-14-2d\s+dynamic/);
});

test("ping follows the topology", () => {
  const good = pc(["ping 10.0.10.20"]);
  assert.equal(good.code, 0);
  assert.match(good.out, /Reply from 10\.0\.10\.20: bytes=32 time<1ms TTL=128/);
  assert.match(good.out, /Sent = 4, Received = 4, Lost = 0 \(0% loss\)/);
  const none = pc(["ping 10.0.10.200"]);
  assert.equal(none.code, 1);
  assert.match(none.out, /Reply from 10\.0\.10\.57: Destination host unreachable\./);
  const far = pc(["ping 8.8.8.8"]);
  assert.match(far.out, /Request timed out\./);
  assert.match(far.out, /Lost = 4 \(100% loss\)/);
  assert.match(pc(["ping nonsense"]).out, /could not find host nonsense/);
  assert.match(pc(["ping 127.0.0.1"]).out, /Received = 4/);
});

test("a learner completing the project ticks every task", () => {
  assert.deepEqual(done(createMachine()), []);
  let state = pc(["ipconfig /all"]).state;
  assert.deepEqual(done(state), ["own-mac"]);
  state = sw(["show mac address-table"], state).state;
  state = sw(["show interfaces fa0/7"], state).state;
  state = pc(["arp -a"], state).state;
  state = sw(["show interfaces status"], state).state;
  assert.deepEqual(done(state), ["own-mac", "mac-table", "broadcasts", "arp", "status"]);
  state = sw(["enable", "configure terminal", "interface fa0/5", "duplex auto", "speed auto", "end"], state).state;
  assert.equal(done(state).length, project.tasks.length);
  assert.match(sw(["show interfaces status"], state).out, /Fa0\/5\s+connected\s+1\s+a-full\s+a-100/);
  assert.match(sw(["show running-config"], state).out, /interface FastEthernet0\/5\n!/);
});

test("the common mistakes do not pass", () => {
  const enter = (lines: string[]) => sw(["enable", "conf t", "interface fa0/5", ...lines, "end"]).state;
  // Hard-setting full duplex on the switch only keeps the mismatch.
  assert.ok(!done(enter(["duplex full", "speed 100"])).includes("fix-duplex"));
  assert.ok(!done(enter(["duplex full"])).includes("fix-duplex"));
  // Half duplex matches but is not the repair.
  assert.ok(!done(enter(["duplex half"])).includes("fix-duplex"));
  // Slowing the link to 10 Mb/s is not a fix either.
  assert.ok(!done(enter(["duplex auto", "speed 10"])).includes("fix-duplex"));
  // Changing a different port does nothing for PC-D.
  assert.ok(!done(sw(["enable", "conf t", "int fa0/1", "duplex auto", "end"]).state).includes("fix-duplex"));
  // Reading the status table alone is not the fix.
  assert.ok(!done(sw(["show interfaces status"]).state).includes("fix-duplex"));
  // Auto duplex with the speed left at 100 is a valid repair.
  assert.ok(done(enter(["duplex auto"])).includes("fix-duplex"));
  // Commands that failed do not count as evidence.
  assert.ok(!done(sw(["show mac address-table adres 0090.2b11.7e07"]).state).includes("mac-table"));
  // The right command on the wrong device does not count.
  assert.ok(!done(pc(["show mac address-table"]).state).includes("mac-table"));
  // Looking at a quiet port is not the broadcast check.
  assert.ok(!done(sw(["show interfaces fa0/1"]).state).includes("broadcasts"));
});

test("saved state survives a reload and rejects bad data", () => {
  const state = sw(["enable", "conf t", "int fa0/5", "duplex auto", "speed auto", "end"], pc(["arp -a", "ping 10.0.10.58"]).state).state;
  const restored = parseNetwork(serializeNetwork(state));
  assert.ok(restored);
  assert.deepEqual(restored, state);
  assert.ok(done(restored!).includes("fix-duplex"));
  assert.equal(prompt(restored!, "sw1"), "SW1#");
  assert.equal(parseNetwork(null), null);
  assert.equal(parseNetwork("not json"), null);
  assert.equal(parseNetwork(JSON.stringify({ version: 99 })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, ports: null })), null);
});

test("the project is registered and every task points at a real lesson", () => {
  assert.ok(findNetworkProject("network-engineering", "ethernet-and-switching-basics", "explain-a-slow-flat-network"));
  assert.equal(findNetworkProject("linux-administration", "ethernet-and-switching-basics", "explain-a-slow-flat-network"), null);
  assert.equal(findNetworkProject("network-engineering", "subnetting", "explain-a-slow-flat-network"), null);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(new Set(project.tasks.map((task) => task.id)).size, project.tasks.length);
});

test("history keeps what each device was typed, and blank lines do nothing", () => {
  const state = pc(["hostname", ""], sw(["enable"]).state).state;
  assert.deepEqual(state.history["pc-a"], ["hostname"]);
  assert.deepEqual(state.history.sw1, ["enable"]);
});

// ---------------------------------------------------------------- module 2: layers lab

const layersProject = networkProjects.find((item) => item.slug === "troubleshoot-layer-by-layer")!;
const lab = () => createMachine("layers");
const user = (id: DeviceId, lines: string[], start: MachineState = lab()) => run(id, lines, start);
const layersDone = (state: MachineState) => layersProject.tasks.filter((task) => task.check(state)).map((task) => task.id);

test("layers project is registered and does not collide with module 3", () => {
  assert.ok(findNetworkProject("network-engineering", "the-osi-and-tcp-ip-models", "troubleshoot-layer-by-layer"));
  assert.equal(findNetworkProject("network-engineering", "the-osi-and-tcp-ip-models", "explain-a-slow-flat-network"), null);
  assert.equal(layersProject.lab, "layers");
  for (const task of layersProject.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(prompt(lab(), "pc-lena"), "C:\\Users\\lena>");
  assert.equal(prompt(lab(), "sw1"), "SW1>");
});

test("layer 1: Lena has no link, and the switch agrees", () => {
  assert.match(user("pc-lena", ["ipconfig"]).out, /Media disconnected/);
  const ping = user("pc-lena", ["ping 10.0.10.1"]);
  assert.equal(ping.code, 1);
  assert.match(ping.out, /General failure/);
  const status = user("sw1", ["show interfaces status"]).out;
  assert.match(status, /Fa0\/1\s+notconnect/);
  assert.match(status, /Fa0\/2\s+connected/);
  assert.ok(!/0015\.5d0a\.1f01/.test(user("sw1", ["show mac address-table"]).out), "Lena's MAC is not learned");
});

test("layer 3: Omar reaches the local network but not past a wrong gateway", () => {
  assert.match(user("pc-omar", ["ipconfig"]).out, /Default Gateway[ .]*: 10\.0\.10\.254/);
  assert.equal(user("pc-omar", ["ping 10.0.10.1"]).code, 0);
  assert.equal(user("pc-omar", ["ping 10.0.10.2"]).code, 0);
  const remote = user("pc-omar", ["ping 8.8.8.8"]);
  assert.equal(remote.code, 1);
  assert.match(remote.out, /Destination host unreachable/);
  assert.equal(user("pc-omar", ["ping 10.0.10.200"]).code, 1, "nothing lives at .200");
});

test("layer 7: Priya pings out by IP but name resolution fails", () => {
  assert.equal(user("pc-priya", ["ping 8.8.8.8"]).code, 0);
  assert.match(user("pc-priya", ["ping 8.8.8.8"]).out, /TTL=116/);
  const lookup = user("pc-priya", ["nslookup portal.example.com"]);
  assert.equal(lookup.code, 1);
  assert.match(lookup.out, /DNS request timed out/);
  assert.match(user("pc-priya", ["ipconfig /all"]).out, /DNS Servers[ .]*: 10\.0\.10\.200/);
  assert.match(user("pc-priya", ["ping portal.example.com"]).out, /could not find host/);
});

test("a working DNS server resolves names for Omar, whose fault is elsewhere", () => {
  const lookup = user("pc-omar", ["nslookup portal.example.com"]);
  assert.equal(lookup.code, 0);
  assert.match(lookup.out, /Address:\s+203\.0\.113\.80/);
  assert.equal(user("pc-omar", ["nslookup nothere.example.com"]).code, 1);
});

test("arp -a on the layers PCs shows only what each has learned", () => {
  assert.match(user("pc-lena", ["arp -a"]).out, /No ARP Entries Found/);
  assert.match(user("pc-omar", ["arp -a"]).out, /No ARP Entries Found/);
  const learned = user("pc-priya", ["ping 8.8.8.8", "arp -a"]).out;
  assert.match(learned, /10\.0\.10\.1\s+00-1b-54-aa-01-01/);
  assert.match(user("pc-omar", ["ping 10.0.10.1", "arp -a"]).out, /10\.0\.10\.1\s+00-1b-54-aa-01-01/);
});

test("layers switch CLI follows IOS rules", () => {
  assert.equal(user("sw1", ["sh int status"]).code, 0);
  assert.equal(user("sw1", ["show"]).out, "% Incomplete command.\n");
  assert.match(user("sw1", ["show flarp"]).out, /Invalid input detected/);
  assert.match(user("sw1", ["configure terminal"]).out, /Invalid input detected/);
  assert.equal(prompt(user("sw1", ["enable"]).state, "sw1"), "SW1#");
  assert.equal(prompt(user("sw1", ["enable", "disable"]).state, "sw1"), "SW1>");
});

test("a learner proving each layer completes the layers project", () => {
  let state = user("pc-lena", ["ipconfig"]).state;
  state = user("sw1", ["show interfaces status"], state).state;
  state = user("pc-omar", ["ipconfig", "ping 10.0.10.1", "ping 8.8.8.8"], state).state;
  state = user("pc-priya", ["ipconfig /all", "ping 8.8.8.8", "nslookup portal.example.com"], state).state;
  assert.deepEqual(layersDone(state), ["lena-evidence", "omar-evidence", "priya-evidence"]);
  state = setFinding(setFinding(setFinding(state, "pc-lena", 1), "pc-omar", 3), "pc-priya", 7);
  assert.equal(layersDone(state).length, layersProject.tasks.length);
});

test("guessing the layer without the evidence, or the wrong layer, does not pass", () => {
  const guessed = setFinding(setFinding(setFinding(lab(), "pc-lena", 1), "pc-omar", 3), "pc-priya", 7);
  assert.deepEqual(layersDone(guessed), [], "no evidence, no credit");
  let state = user("pc-lena", ["ipconfig"]).state;
  state = user("sw1", ["show interfaces status"], state).state;
  assert.ok(!layersDone(setFinding(state, "pc-lena", 3)).includes("lena-layer"), "blaming layer 3 is wrong");
  assert.ok(layersDone(setFinding(state, "pc-lena", 1)).includes("lena-layer"));
  assert.ok(!layersDone(setFinding(setFinding(state, "pc-lena", 1), "pc-lena", null)).includes("lena-layer"), "a cleared finding no longer counts");
  const half = user("pc-omar", ["ipconfig", "ping 10.0.10.1"]).state;
  assert.ok(!layersDone(half).includes("omar-evidence"));
  const dnsOnly = user("pc-priya", ["ipconfig /all", "nslookup portal.example.com"]).state;
  assert.ok(!layersDone(dnsOnly).includes("priya-evidence"));
});

test("layers state survives a reload, and old saves still load as the flat office", () => {
  let state = user("pc-omar", ["ping 10.0.10.1"]).state;
  state = setFinding(state, "pc-omar", 3);
  const back = parseNetwork(serializeNetwork(state));
  assert.ok(back);
  assert.equal(back!.lab, "layers");
  assert.equal(back!.findings["pc-omar"], 3);
  assert.deepEqual(back!.layersArp, state.layersArp);
  const old = JSON.parse(serializeNetwork(createMachine()));
  delete old.lab;
  delete old.findings;
  delete old.layersArp;
  const loaded = parseNetwork(JSON.stringify(old));
  assert.equal(loaded?.lab, "slow-flat");
  assert.deepEqual(loaded?.findings, {});
});

console.log(`Network simulator: ${passed} tests passed.`);
