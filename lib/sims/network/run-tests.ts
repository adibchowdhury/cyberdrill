import assert from "node:assert/strict";
import "./builder/run-builder-tests";
import "./builder/run-subnet-tests";
import "./builder/run-cabling-tests";
import "./builder/pilot/run-pilot-tests";
import "./builder/run-trunk-tests";
import "./builder/run-ipv6-tests";
import "./builder/run-vlan-tests";
import "./builder/run-stp-tests";
import "./builder/run-security-tests";
import "./builder/run-lag-tests";
import "./builder/run-dynroute-tests";
import "./builder/run-ospf-tests";
import "./builder/run-bgp-tests";
import "./builder/run-eigrp-tests";
import "./builder/run-redist-tests";
import "./builder/run-firewall-tests";
import "./builder/run-intervlan-tests";
import "./builder/run-static-tests";
import "./builder/run-areas-tests";
import "./builder/run-vrf-tests";
import { ADDRESS_DEVICES, broadcastOf, evaluate, parseIp, prefixOf, setAddress } from "./addressing";
import { createMachine, linkState, prompt, runCommand } from "./engine";
import { setFinding } from "./layers";
import { parseNetwork, serializeNetwork } from "./persistence";
import { findNetworkProject, networkProjects } from "./projects";
import { swChecks } from "./switchcfg";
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

// ---------------------------------------------------------------- module 5: addressing lab

const addressing = findNetworkProject("network-engineering", "ipv4-addressing", "assign-addresses-to-a-small-office")!;
const addrDone = (state: MachineState) => addressing.tasks.filter((task) => task.check(state)).map((task) => task.id);
const addrStart = () => createMachine("addressing");
type Plan = Record<string, [string, string, string]>;

function plan(entries: Plan, start: MachineState = addrStart()) {
  let state = start;
  for (const [device, [ip, mask, gateway]] of Object.entries(entries)) {
    state = setAddress(setAddress(setAddress(state, device, "ip", ip), device, "mask", mask), device, "gateway", gateway);
  }
  return state;
}

const GOOD: Plan = {
  gw1: ["192.168.10.1", "255.255.255.0", ""],
  "file-srv": ["192.168.10.10", "255.255.255.0", "192.168.10.1"],
  "pc-a": ["192.168.10.101", "255.255.255.0", "192.168.10.1"],
  "pc-b": ["192.168.10.102", "255.255.255.0", "192.168.10.1"],
  printer: ["192.168.10.50", "255.255.255.0", "192.168.10.1"],
};

const pcA = (lines: string[], start: MachineState) => run("pc-a", lines, start);
const pcB = (lines: string[], start: MachineState) => run("pc-b", lines, start);

test("address maths", () => {
  assert.equal(parseIp("10.0.10.20"), 167774740);
  assert.equal(parseIp("256.1.1.1"), null);
  assert.equal(parseIp("10.0.10"), null);
  assert.equal(prefixOf("255.255.255.0"), 24);
  assert.equal(prefixOf("255.255.255.224"), 27);
  assert.equal(prefixOf("255.0.255.0"), null, "masks must be contiguous");
  assert.equal(prefixOf("0.0.0.0"), null);
  assert.equal(evaluate({ ip: "192.168.1.255", mask: "255.255.255.0", gateway: "" })?.reserved, true);
  assert.equal(evaluate({ ip: "192.168.1.0", mask: "255.255.255.0", gateway: "" })?.reserved, true);
  assert.equal(evaluate({ ip: "192.168.1.25", mask: "255.255.255.0", gateway: "" })?.reserved, false);
  assert.equal(evaluate({ ip: "127.0.0.1", mask: "255.0.0.0", gateway: "" }), null, "loopback is not a host address");
  assert.equal(broadcastOf(parseIp("192.168.1.25")!, 24), parseIp("192.168.1.255"));
});

test("an unconfigured PC falls back to a 169.254 address and cannot reach anything", () => {
  const state = addrStart();
  const ip = pcA(["ipconfig"], state).out;
  assert.match(ip, /Autoconfiguration IPv4 Address[ .]+: 169\.254\.\d+\.\d+/);
  assert.match(ip, /Subnet Mask[ .]+: 255\.255\.0\.0/);
  assert.match(pcA(["ping 192.168.10.1"], state).out, /General failure/);
  assert.equal(prompt(state, "pc-b"), "C:\\Users\\ben>");
  assert.equal(pcB(["hostname"], state).out, "PC-B\n");
});

test("ipconfig shows the configured plan", () => {
  const state = plan(GOOD);
  const out = pcA(["ipconfig"], state).out;
  assert.match(out, /IPv4 Address[ .]+: 192\.168\.10\.101/);
  assert.match(out, /Subnet Mask[ .]+: 255\.255\.255\.0/);
  assert.match(out, /Default Gateway[ .]+: 192\.168\.10\.1/);
  assert.match(pcB(["ipconfig /all"], state).out, /192\.168\.10\.102\(Preferred\)/);
  assert.match(pcB(["ipconfig /all"], state).out, /Physical Address[ .]+: 00-15-5D-0A-14-2D/);
  assert.equal(pcA(["ipconfig /bogus"], state).code, 1);
});

test("a correct plan lets PCs reach the router, the server, the printer and the internet", () => {
  const state = plan(GOOD);
  const toRouter = pcA(["ping 192.168.10.1"], state);
  assert.equal(toRouter.code, 0);
  assert.match(toRouter.out, /Reply from 192\.168\.10\.1: bytes=32 time<1ms TTL=64/);
  assert.match(pcA(["ping 192.168.10.10"], state).out, /Received = 4/);
  assert.match(pcA(["ping 192.168.10.50"], state).out, /TTL=64/);
  assert.match(pcA(["ping 192.168.10.102"], state).out, /Received = 4/);
  const outside = pcB(["ping 8.8.8.8"], state);
  assert.equal(outside.code, 0);
  assert.match(outside.out, /Reply from 8\.8\.8\.8: bytes=32 time=14ms TTL=117/);
  assert.match(pcB(["ping 127.0.0.1"], state).out, /Received = 4/);
  assert.match(pcA(["ping 192.168.10.101"], state).out, /Received = 4/, "a PC can ping itself");
});

test("an address nobody has is unreachable, and a private address beyond the router is too", () => {
  const state = plan(GOOD);
  const none = pcA(["ping 192.168.10.200"], state);
  assert.equal(none.code, 1);
  assert.match(none.out, /Reply from 192\.168\.10\.101: Destination host unreachable\./);
  assert.match(pcA(["ping 10.9.9.9"], state).out, /Reply from 192\.168\.10\.1: Destination host unreachable\./);
  assert.match(pcA(["ping nonsense"], state).out, /could not find host/);
});

test("a missing or wrong gateway cuts a PC off from the internet but not from the office", () => {
  const none = plan({ "pc-a": ["192.168.10.101", "255.255.255.0", ""] }, plan(GOOD));
  assert.match(pcA(["ping 8.8.8.8"], none).out, /General failure/);
  assert.match(pcA(["ping 192.168.10.10"], none).out, /Received = 4/);
  const wrong = plan({ "pc-a": ["192.168.10.101", "255.255.255.0", "192.168.10.99"] }, plan(GOOD));
  assert.match(pcA(["ping 8.8.8.8"], wrong).out, /Request timed out\./);
  const outside = plan({ "pc-a": ["192.168.10.101", "255.255.255.0", "192.168.20.1"] }, plan(GOOD));
  assert.match(pcA(["ping 8.8.8.8"], outside).out, /General failure/, "a gateway off the local subnet is unusable");
  assert.ok(!addrDone(outside).includes("gateways"));
});

test("a wrong mask breaks pings the way the lessons describe", () => {
  // PC-A thinks the whole 192.168.0.0/16 is local, so it never sends 8.8.8.8... but it does for off-/16 addresses.
  const wide = plan({ "pc-a": ["192.168.10.101", "255.255.0.0", "192.168.10.1"] }, plan(GOOD));
  assert.match(pcA(["ping 192.168.77.5"], wide).out, /Destination host unreachable/, "it ARPs for a host that is not on the real subnet");
  const narrow = plan({ "pc-a": ["192.168.10.101", "255.255.255.252", "192.168.10.1"] }, plan(GOOD));
  assert.match(pcA(["ping 192.168.10.10"], narrow).out, /General failure|Destination host unreachable/, "the server looks remote, and the gateway is off this tiny subnet");
  const mismatch = plan({ "file-srv": ["192.168.10.10", "255.255.255.252", "192.168.10.1"] }, plan(GOOD));
  assert.match(pcA(["ping 192.168.10.10"], mismatch).out, /Request timed out\./, "the server's reply goes the wrong way");
});

test("completing the project ticks every task", () => {
  assert.deepEqual(addrDone(addrStart()), []);
  let state = plan(GOOD);
  assert.deepEqual(addrDone(state), ["private-range", "one-subnet", "room-to-grow", "usable-addresses", "gateways"]);
  state = pcA(["ipconfig", "ping 192.168.10.1", "ping 192.168.10.10"], state).state;
  assert.ok(addrDone(state).includes("verify-local"));
  state = pcB(["ping 8.8.8.8"], state).state;
  assert.equal(addrDone(state).length, addressing.tasks.length);
  // Other private ranges and prefix lengths work too.
  const other = plan({
    gw1: ["10.20.0.1", "255.255.255.224", ""],
    "file-srv": ["10.20.0.10", "255.255.255.224", "10.20.0.1"],
    "pc-a": ["10.20.0.11", "255.255.255.224", "10.20.0.1"],
    "pc-b": ["10.20.0.12", "255.255.255.224", "10.20.0.1"],
    printer: ["10.20.0.13", "255.255.255.224", "10.20.0.1"],
  });
  assert.deepEqual(addrDone(other), ["private-range", "one-subnet", "room-to-grow", "usable-addresses", "gateways"]);
  const range172 = plan({
    gw1: ["172.31.0.1", "255.255.255.0", ""],
    "file-srv": ["172.31.0.10", "255.255.255.0", "172.31.0.1"],
    "pc-a": ["172.31.0.11", "255.255.255.0", "172.31.0.1"],
    "pc-b": ["172.31.0.12", "255.255.255.0", "172.31.0.1"],
    printer: ["172.31.0.13", "255.255.255.0", "172.31.0.1"],
  });
  assert.ok(addrDone(range172).includes("private-range"));
});

test("the common mistakes from the lessons do not pass", () => {
  const swap = (device: string, entry: [string, string, string]) => plan({ [device]: entry }, plan(GOOD));
  // A public range used internally.
  const publicRange = plan(Object.fromEntries(Object.entries(GOOD).map(([id, [ip, mask, gw]]) => [id, [ip.replace("192.168.10", "8.8.8"), mask, gw.replace("192.168.10", "8.8.8")]])) as Plan);
  assert.ok(!addrDone(publicRange).includes("private-range"));
  // 172.32.x.x is just outside 172.16.0.0/12.
  assert.ok(!addrDone(swap("pc-a", ["172.32.0.5", "255.255.255.0", "192.168.10.1"])).includes("private-range"));
  // The network and broadcast addresses are not assignable.
  assert.ok(!addrDone(swap("printer", ["192.168.10.0", "255.255.255.0", "192.168.10.1"])).includes("usable-addresses"));
  assert.ok(!addrDone(swap("printer", ["192.168.10.255", "255.255.255.0", "192.168.10.1"])).includes("usable-addresses"));
  // Two devices with one address.
  const clash = swap("printer", ["192.168.10.101", "255.255.255.0", "192.168.10.1"]);
  assert.ok(!addrDone(clash).includes("usable-addresses"));
  assert.match(pcA(["ipconfig /all"], clash).out, /\(Duplicate\)/);
  // A device on a different subnet.
  assert.ok(!addrDone(swap("pc-b", ["192.168.20.102", "255.255.255.0", "192.168.10.1"])).includes("one-subnet"));
  // A different mask on one device.
  assert.ok(!addrDone(swap("pc-b", ["192.168.10.102", "255.255.255.128", "192.168.10.1"])).includes("one-subnet"));
  // Too small a subnet (a /29 holds 6 hosts) and a non-contiguous or invalid mask.
  const tiny = plan(Object.fromEntries(Object.entries(GOOD).map(([id, [ip, , gw]]) => [id, [ip.replace(/\.\d+$/, (last) => `.${Number(last.slice(1)) % 6 + 1}`), "255.255.255.248", gw]])) as Plan);
  assert.ok(!addrDone(tiny).includes("room-to-grow"));
  assert.ok(!addrDone(swap("pc-a", ["192.168.10.101", "255.0.255.0", "192.168.10.1"])).includes("one-subnet"));
  assert.ok(!addrDone(swap("pc-a", ["192.168.10.300", "255.255.255.0", "192.168.10.1"])).includes("private-range"));
  // A gateway that is not the router.
  assert.ok(!addrDone(swap("file-srv", ["192.168.10.10", "255.255.255.0", "192.168.10.77"])).includes("gateways"));
  // The router cannot be left without an address.
  assert.ok(!addrDone(plan({ gw1: ["", "", ""] }, plan(GOOD))).includes("gateways"));
  // Reading output is not enough without a correct plan, and a correct plan is not enough without checking.
  const unchecked = pcA(["ipconfig", "ping 192.168.10.1", "ping 192.168.10.10"], plan(GOOD));
  assert.ok(addrDone(unchecked.state).includes("verify-local"));
  assert.ok(!addrDone(plan(GOOD)).includes("verify-local"));
  assert.ok(!addrDone(pcA(["ipconfig", "ping 192.168.10.1", "ping 192.168.10.10"], addrStart()).state).includes("verify-local"));
  // A failed ping does not count as evidence.
  assert.ok(!addrDone(pcB(["ping 8.8.8.8"], swap("pc-b", ["192.168.10.102", "255.255.255.0", ""])).state).includes("verify-remote"));
});

test("the address plan survives a reload", () => {
  let state = plan(GOOD);
  state = pcA(["ipconfig", "ping 192.168.10.1"], state).state;
  const restored = parseNetwork(serializeNetwork(state));
  assert.ok(restored);
  assert.deepEqual(restored, state);
  assert.equal(restored!.lab, "addressing");
  assert.deepEqual(addrDone(restored!), addrDone(state));
  assert.equal(parseNetwork(JSON.stringify({ ...state, addresses: null })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, addresses: { gw1: { ip: 5 } } })), null);
  // A save from before the labs existed is the flat office.
  const legacy = JSON.parse(serializeNetwork(createMachine()));
  delete legacy.lab;
  delete legacy.addresses;
  assert.equal(parseNetwork(JSON.stringify(legacy))?.lab, "slow-flat");
});

test("the addressing project is registered and its tasks point at real lessons", () => {
  assert.equal(addressing.lab, "addressing");
  for (const task of addressing.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(new Set(addressing.tasks.map((task) => task.id)).size, addressing.tasks.length);
  assert.equal(ADDRESS_DEVICES.length, 5);
  assert.equal(findNetworkProject("network-engineering", "ethernet-and-switching-basics", "assign-addresses-to-a-small-office"), null);
});

// ---------------------------------------------------------------- module 9: DNS lab

const dnsProject = findNetworkProject("network-engineering", "dns", "fix-name-resolution-for-an-office")!;
const dnsDone = (state: MachineState) => dnsProject.tasks.filter((task) => task.check(state)).map((task) => task.id);
const dnsStart = () => createMachine("dns");
const client = (lines: string[], start: MachineState = dnsStart()) => run("pc-a", lines, start);
const server = (lines: string[], start: MachineState = dnsStart()) => run("dns1", lines, start);

const FIX_FORWARDER = "Set-DnsServerForwarder -IPAddress 1.1.1.1, 8.8.8.8";
const FIX_RECORD = 'Add-DnsServerResourceRecordA -ZoneName "corp.local" -Name "files01" -IPv4Address "10.0.10.20"';

test("the DNS lab starts with all three faults", () => {
  assert.equal(dnsProject.lab, "dns");
  assert.equal(prompt(dnsStart(), "pc-a"), "PS C:\\Users\\ana>");
  assert.equal(prompt(dnsStart(), "dns1"), "PS C:\\Users\\Administrator>");
  assert.deepEqual(dnsDone(dnsStart()), []);
  // The internet works by address, but names fail.
  assert.equal(client(["ping 8.8.8.8"]).code, 0);
  const web = client(["nslookup www.example.com"]);
  assert.equal(web.code, 1);
  assert.match(web.out, /can't find www\.example\.com: Server failed/);
  assert.match(client(["ping www.example.com"]).out, /could not find host www\.example\.com/);
  assert.match(client(["Resolve-DnsName www.example.com"]).out, /DNS server failure/);
  // The internal name fails, and is already cached as not existing.
  assert.match(client(["Resolve-DnsName files01.corp.local"]).out, /DNS name does not exist/);
  assert.match(client(["nslookup files01.corp.local"]).out, /Non-existent domain/);
  assert.match(client(["Get-DnsClientCache"]).out, /files01\.corp\.local\s+files01\.corp\.local\s+A\s+NotExist/);
});

test("nslookup against a specific server shows where the fault is", () => {
  const via = client(["nslookup www.example.com 8.8.8.8"]);
  assert.equal(via.code, 0);
  assert.match(via.out, /Server:  dns\.google\nAddress:  8\.8\.8\.8/);
  assert.match(via.out, /Non-authoritative answer:\nName:    www\.example\.com\nAddress:  203\.0\.113\.10/);
  // A public resolver knows nothing about the internal zone.
  assert.match(client(["nslookup printer01.corp.local 8.8.8.8"]).out, /Non-existent domain/);
  // The internal server answers its own zone authoritatively.
  const own = client(["nslookup printer01.corp.local"]);
  assert.equal(own.code, 0);
  assert.doesNotMatch(own.out, /Non-authoritative/);
  assert.match(own.out, /Address:  10\.0\.10\.30/);
  assert.equal(client(["nslookup www.example.com 10.9.9.9"]).code, 1);
  assert.match(client(["nslookup www.example.com 10.9.9.9"]).out, /timed-out/);
});

test("record types and reverse lookups come from the lessons' examples", () => {
  const mx = client(["nslookup -type=MX example.com 8.8.8.8"]);
  assert.match(mx.out, /example\.com\tMX preference = 10, mail exchanger = mail\.example\.com/);
  assert.match(mx.out, /mail\.example\.com\tinternet address = 203\.0\.113\.25/);
  assert.match(client(["nslookup -type=TXT example.com 8.8.8.8"]).out, /v=spf1 mx -all/);
  assert.match(client(["nslookup 203.0.113.10 8.8.8.8"]).out, /Name:    www\.example\.com/);
  assert.match(client(["nslookup -type=bogus example.com"]).out, /Invalid option/);
  const resolved = client(["Resolve-DnsName example.com -Type MX -Server 8.8.8.8"]);
  assert.equal(resolved.code, 0);
  assert.match(resolved.out, /NameExchange\s+Preference/);
  assert.match(resolved.out, /mail\.example\.com\s+10/);
  assert.match(client(["Resolve-DnsName -Name www.example.com -Server 1.1.1.1"]).out, /203\.0\.113\.10/);
});

test("DNS1's cmdlets show and change the zone and the forwarders", () => {
  assert.match(server(["Get-DnsServerZone"]).out, /corp\.local\s+Primary/);
  const records = server(['Get-DnsServerResourceRecord -ZoneName "corp.local"']).out;
  assert.match(records, /printer01\s+A\s+1\s+0\s+01:00:00\s+10\.0\.10\.30/);
  assert.doesNotMatch(records, /files01/);
  assert.match(server(["Get-DnsServerForwarder"]).out, /IPAddress\s+: \{10\.0\.10\.250\}/);
  const set = server([FIX_FORWARDER, "Get-DnsServerForwarder"]);
  assert.match(set.out, /IPAddress\s+: \{1\.1\.1\.1, 8\.8\.8\.8\}/);
  const added = server([FIX_RECORD, 'Get-DnsServerResourceRecord -ZoneName corp.local']);
  assert.match(added.out, /files01\s+A\s+1\s+0\s+01:00:00\s+10\.0\.10\.20/);
  assert.equal(server(["hostname"]).out, "DNS1\n");
});

test("DNS1 refuses bad cmdlet input the way PowerShell does", () => {
  assert.match(server(["Add-DnsServerResourceRecordA -ZoneName corp.local -Name files01"]).out, /missing mandatory parameters: IPv4Address/);
  assert.match(server(["Add-DnsServerResourceRecordA -ZoneName nope.local -Name files01 -IPv4Address 10.0.10.20"]).out, /Failed to get zone information for zone nope\.local/);
  assert.match(server(["Add-DnsServerResourceRecordA -ZoneName corp.local -Name files01 -IPv4Address 10.0.10.300"]).out, /Cannot bind parameter 'IPv4Address'/);
  assert.match(server(["Set-DnsServerForwarder"]).out, /missing mandatory parameters: IPAddress/);
  assert.match(server(["Set-DnsServerForwarder -IPAddress dns.google"]).out, /Cannot bind parameter 'IPAddress'/);
  assert.match(server(["Get-Foo"]).out, /CommandNotFoundException/);
  const twice = server([FIX_RECORD, FIX_RECORD]);
  assert.equal(twice.code, 1);
  assert.match(twice.out, /already exists/);
  // The failed commands change nothing.
  assert.deepEqual(server(["Set-DnsServerForwarder -IPAddress nope"]).state.dns, dnsStart().dns);
});

test("fixing the forwarder alone brings back outside names but not files01", () => {
  const state = server([FIX_FORWARDER]).state;
  const web = client(["nslookup www.example.com", "ping www.example.com"], state);
  assert.equal(web.code, 0);
  assert.match(web.out, /Pinging www\.example\.com \[203\.0\.113\.10\]/);
  assert.match(web.out, /Reply from 203\.0\.113\.10/);
  assert.deepEqual(dnsDone(state), ["forwarder"]);
  assert.equal(client(["nslookup files01.corp.local"], state).code, 1);
});

test("a fixed record still fails from PC-A until its cached answer is cleared", () => {
  const fixed = server([FIX_FORWARDER, FIX_RECORD]).state;
  // nslookup asks the server directly, so it already sees the new record...
  const direct = client(["nslookup files01.corp.local"], fixed);
  assert.equal(direct.code, 0);
  assert.match(direct.out, /Address:  10\.0\.10\.20/);
  // ...but ping and Resolve-DnsName use the client's cache, which still says the name does not exist.
  assert.match(client(["ping files01"], fixed).out, /could not find host files01/);
  assert.match(client(["Resolve-DnsName files01.corp.local"], fixed).out, /DNS name does not exist/);
  assert.ok(!dnsDone(fixed).includes("client-cache"));
  for (const flush of ["Clear-DnsClientCache", "ipconfig /flushdns"]) {
    const cleared = client([flush], fixed);
    assert.equal(cleared.code, 0);
    assert.ok(dnsDone(cleared.state).includes("client-cache"), flush);
    const ping = client(["ping files01"], cleared.state);
    assert.equal(ping.code, 0);
    assert.match(ping.out, /Pinging files01\.corp\.local \[10\.0\.10\.20\]/);
  }
  assert.match(client(["ipconfig /flushdns"], fixed).out, /Successfully flushed the DNS Resolver Cache/);
});

test("clearing the cache before adding the record does not count, and the miss is cached again", () => {
  const early = client(["Clear-DnsClientCache"]).state;
  assert.ok(!dnsDone(early).includes("client-cache"), "the record is still missing");
  const again = client(["Resolve-DnsName files01.corp.local"], early);
  assert.equal(again.code, 1);
  assert.match(client(["Get-DnsClientCache"], again.state).out, /files01\.corp\.local\s+files01\.corp\.local\s+A\s+NotExist/);
  // A successful lookup is cached too, with its address.
  const ok = client(["Resolve-DnsName printer01.corp.local", "Get-DnsClientCache"], early);
  assert.match(ok.out, /printer01\.corp\.local\s+printer01\.corp\.local\s+A\s+Success.*10\.0\.10\.30/);
});

test("DNS1 answers from its cache until Clear-DnsServerCache", () => {
  let state = server([FIX_FORWARDER]).state;
  state = client(["nslookup www.example.com"], state).state;
  assert.deepEqual(state.dns!.serverCache, ["www.example.com|A"]);
  // The forwarders break again; the cached answer still works, a new name does not.
  state = server(["Set-DnsServerForwarder -IPAddress 10.0.10.250"], state).state;
  assert.equal(client(["nslookup www.example.com"], state).code, 0);
  assert.equal(client(["nslookup mail.example.com"], state).code, 1);
  const cleared = server(["Clear-DnsServerCache"], state);
  assert.equal(cleared.code, 0);
  assert.match(cleared.out, /Clear-DnsServerCache/);
  assert.equal(client(["nslookup www.example.com"], cleared.state).code, 1);
});

test("a learner completing the DNS project", () => {
  let state = dnsStart();
  state = client(["ping 8.8.8.8", "ipconfig /all"], state).state;
  assert.deepEqual(dnsDone(state), ["not-connectivity", "client-servers"]);
  const ipconfig = client(["ipconfig /all"], state).out;
  assert.match(ipconfig, /DNS Servers \. \. \. \. \. \. \. \. \. \. \. : 10\.0\.10\.5/);
  state = client(["nslookup www.example.com", "nslookup www.example.com 8.8.8.8"], state).state;
  state = server([FIX_FORWARDER, "Clear-DnsServerCache", FIX_RECORD], state).state;
  assert.deepEqual(dnsDone(state), ["not-connectivity", "client-servers", "compare-resolver", "forwarder", "record"]);
  state = client(["Clear-DnsClientCache"], state).state;
  assert.equal(dnsDone(state).includes("verify"), false, "nothing proved from PC-A yet");
  state = client(["ping files01.corp.local", "Resolve-DnsName www.example.com"], state).state;
  assert.deepEqual(dnsDone(state), dnsProject.tasks.map((task) => task.id));
});

test("Get-DnsClientServerAddress and a short name with the suffix", () => {
  assert.match(client(["Get-DnsClientServerAddress"]).out, /Ethernet\s+4\s+IPv4\s+\{10\.0\.10\.5\}/);
  assert.match(client(["Get-DnsClientServerAddress -AddressFamily IPv4"]).state.log.at(-1)!.line, /^get-dnsclientserveraddress/);
  assert.match(client(["ping printer01"]).out, /Pinging printer01\.corp\.local \[10\.0\.10\.30\]/);
  assert.match(client(["ping 10.0.10.99"]).out, /Destination host unreachable/);
});

test("DNS checks are not met by commands that failed or by wrong fixes", () => {
  // A forwarder that is not a working resolver does not count; an empty or mixed list does not either.
  assert.ok(!dnsDone(server(["Set-DnsServerForwarder -IPAddress 10.0.10.251"]).state).includes("forwarder"));
  assert.ok(!dnsDone(server(["Set-DnsServerForwarder -IPAddress 8.8.8.8, 10.0.10.250"]).state).includes("forwarder"));
  assert.ok(dnsDone(server(["Set-DnsServerForwarder -IPAddress 9.9.9.9"]).state).includes("forwarder"));
  // A record with the wrong address, or for another name, is not the fix.
  assert.ok(!dnsDone(server(['Add-DnsServerResourceRecordA -ZoneName corp.local -Name files01 -IPv4Address 10.0.10.21']).state).includes("record"));
  assert.ok(!dnsDone(server(['Add-DnsServerResourceRecordA -ZoneName corp.local -Name files02 -IPv4Address 10.0.10.20']).state).includes("record"));
  // Pinging the public IP from the wrong tab, or a failed ping, does not count.
  assert.ok(!dnsDone(run("dns1", ["ping 8.8.8.8"]).state).includes("not-connectivity"));
  assert.ok(!dnsDone(client(["ping 10.0.10.99"]).state).includes("not-connectivity"));
  // Looking up the names without fixing anything proves nothing.
  assert.ok(!dnsDone(client(["ping files01", "nslookup www.example.com"]).state).includes("verify"));
});

test("the DNS lab survives a reload and bad saves are refused", () => {
  let state = server([FIX_FORWARDER, FIX_RECORD]).state;
  state = client(["Clear-DnsClientCache", "ping files01"], state).state;
  const restored = parseNetwork(serializeNetwork(state));
  assert.ok(restored);
  assert.deepEqual(restored, state);
  assert.equal(restored!.lab, "dns");
  assert.deepEqual(dnsDone(restored!), dnsDone(state));
  assert.equal(parseNetwork(JSON.stringify({ ...state, dns: null })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, dns: { ...state.dns, forwarders: "8.8.8.8" } })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, dns: { ...state.dns, clientCache: [{ name: "x", status: "weird", ip: "", ttl: 1 }] } })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, history: { "pc-a": [] } })), null);
  // The three faults are the project's starting point and a reset returns to them.
  assert.deepEqual(createMachine("dns").dns, dnsStart().dns);
});

test("the DNS project is registered and its tasks point at real lessons", () => {
  assert.equal(new Set(dnsProject.tasks.map((task) => task.id)).size, dnsProject.tasks.length);
  for (const task of dnsProject.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(findNetworkProject("network-engineering", "ipv4-addressing", "fix-name-resolution-for-an-office"), null);
});

// ---------------------------------------------------------------- module 10: DHCP lab

const dhcpProject = findNetworkProject("network-engineering", "dhcp", "get-a-new-floor-its-addresses")!;
const dhcpDone = (state: MachineState) => dhcpProject.tasks.filter((task) => task.check(state)).map((task) => task.id);
const dhcpStart = () => createMachine("dhcp");
const floor = (lines: string[], start: MachineState = dhcpStart()) => run("pc-f3", lines, start);
const dhcpServer = (lines: string[], start: MachineState = dhcpStart()) => run("dhcp1", lines, start);
const router = (lines: string[], start: MachineState = dhcpStart()) => run("r1", lines, start);

const SCOPE = 'Add-DhcpServerv4Scope -Name "Floor 3" -StartRange 10.20.30.11 -EndRange 10.20.30.250 -SubnetMask 255.255.255.0 -LeaseDuration 8.00:00:00';
const EXCLUDE = "Add-DhcpServerv4ExclusionRange -ScopeId 10.20.30.0 -StartRange 10.20.30.200 -EndRange 10.20.30.210";
const RESERVE = 'Add-DhcpServerv4Reservation -ScopeId 10.20.30.0 -IPAddress 10.20.30.50 -ClientId "aa-bb-cc-dd-ee-ff" -Name "Floor3-Printer"';
const OPTIONS = 'Set-DhcpServerv4OptionValue -ScopeId 10.20.30.0 -Router 10.20.30.1 -DnsServer 10.20.10.5,10.20.10.6 -DnsDomain "corp.example.com"';
const AUTHORIZE = "Add-DhcpServerInDC";
const RELAY = ["enable", "configure terminal", "interface GigabitEthernet0/0.30", "ip helper-address 10.20.10.10", "end"];
const serverSetup = [AUTHORIZE, SCOPE, EXCLUDE, RESERVE, OPTIONS];
const configured = () => router(RELAY, dhcpServer(serverSetup).state).state;

test("the DHCP lab starts with no lease and three things missing", () => {
  assert.equal(dhcpProject.lab, "dhcp");
  assert.equal(prompt(dhcpStart(), "pc-f3"), "PS C:\\Users\\sam>");
  assert.equal(prompt(dhcpStart(), "dhcp1"), "PS C:\\Users\\Administrator>");
  assert.equal(prompt(dhcpStart(), "r1"), "R1>");
  assert.deepEqual(dhcpDone(dhcpStart()), []);
  const all = floor(["ipconfig /all"]).out;
  assert.match(all, /DHCP Enabled\. \. \. \. \. \. \. \. \. \. \. : Yes/);
  assert.match(all, /Autoconfiguration IPv4 Address\. \. : 169\.254\.30\.3\(Preferred\)/);
  assert.match(all, /Subnet Mask \. \. \. \. \. \. \. \. \. \. \. : 255\.255\.0\.0/);
  const renew = floor(["ipconfig /renew"]);
  assert.equal(renew.code, 1);
  assert.match(renew.out, /unable to contact your DHCP server\. Request has timed out\./);
  assert.match(floor(["ping 10.20.30.1"]).out, /General failure/);
  assert.equal(floor(["ipconfig /release"]).code, 1);
  assert.equal(dhcpServer(["Get-DhcpServerInDC"]).out, "");
});

test("a full setup gives PC-F3 an address, gateway, DNS and domain", () => {
  const state = configured();
  const renew = floor(["ipconfig /renew"], state);
  assert.equal(renew.code, 0);
  assert.match(renew.out, /IPv4 Address\. \. \. \. \. \. \. \. \. \. \. : 10\.20\.30\.11\n/);
  const all = floor(["ipconfig /all"], renew.state).out;
  assert.match(all, /Connection-specific DNS Suffix  \. : corp\.example\.com/);
  assert.match(all, /IPv4 Address\. \. \. \. \. \. \. \. \. \. \. : 10\.20\.30\.11\(Preferred\)/);
  assert.match(all, /Subnet Mask \. \. \. \. \. \. \. \. \. \. \. : 255\.255\.255\.0/);
  assert.match(all, /Lease Obtained\. \. \. \. \. \. \. \. \. \. : Thursday, December 17, 2026 7:30:00 AM/);
  assert.match(all, /Lease Expires \. \. \. \. \. \. \. \. \. \. : Friday, December 25, 2026 7:30:00 AM/);
  assert.match(all, /Default Gateway \. \. \. \. \. \. \. \. \. : 10\.20\.30\.1/);
  assert.match(all, /DHCP Server \. \. \. \. \. \. \. \. \. \. \. : 10\.20\.10\.10/);
  assert.match(all, /DNS Servers \. \. \. \. \. \. \. \. \. \. \. : 10\.20\.10\.5\n {39}10\.20\.10\.6/);
  assert.equal(floor(["ping 10.20.30.1"], renew.state).code, 0);
  const far = floor(["ping 10.20.10.5"], renew.state);
  assert.equal(far.code, 0);
  assert.match(far.out, /TTL=127/);
  assert.equal(floor(["ping 10.20.10.77"], renew.state).code, 1);
  assert.equal(floor(["ping 10.20.10.5"], floor(["ipconfig /release"], renew.state).state).code, 1);
});

test("the server shows the lease, the scope and the statistics", () => {
  const state = floor(["ipconfig /renew"], configured()).state;
  const lease = dhcpServer(["Get-DhcpServerv4Lease -ScopeId 10.20.30.0"], state).out;
  assert.match(lease, /10\.20\.30\.11\s+10\.20\.30\.0\s+00-15-5d-0a-1e-03\s+PC-F3\s+Active\s+12\/25\/2026 7:30:00 AM/);
  const stats = dhcpServer(["Get-DhcpServerv4ScopeStatistics -ScopeId 10.20.30.0"], state).out;
  assert.match(stats, /10\.20\.30\.0\s+227\s+1\s+1\s+0/);
  assert.match(dhcpServer(["Get-DhcpServerv4Scope"], state).out, /10\.20\.30\.0\s+255\.255\.255\.0\s+Floor 3\s+Active\s+10\.20\.30\.11\s+10\.20\.30\.250\s+8\.00:00:00/);
  assert.match(dhcpServer(["Get-DhcpServerInDC"], state).out, /10\.20\.10\.10\s+dhcp1\.corp\.example\.com/);
  // Releasing returns the address to the pool.
  const released = floor(["ipconfig /release"], state);
  assert.match(released.out, /Autoconfiguration IPv4 Address/);
  assert.equal(dhcpServer(["Get-DhcpServerv4Lease -ScopeId 10.20.30.0"], released.state).out, "");
});

test("each missing piece alone leaves the client without an address", () => {
  const without = (skip: string) => {
    let state = dhcpStart();
    if (skip !== "authorize") state = dhcpServer([AUTHORIZE], state).state;
    if (skip !== "scope") state = dhcpServer([SCOPE], state).state;
    if (skip !== "relay") state = router(RELAY, state).state;
    return floor(["ipconfig /renew"], state);
  };
  assert.equal(without("authorize").code, 1, "an unauthorized server never answers");
  assert.equal(without("scope").code, 1, "a relay with no scope gets no answer");
  assert.equal(without("relay").code, 1, "a scope with no relay never sees the broadcast");
  assert.equal(without("none").code, 0);
});

test("the helper address must be on the client's interface and point at DHCP1", () => {
  const server = dhcpServer([AUTHORIZE, SCOPE]).state;
  const wrongInterface = router(["enable", "conf t", "interface g0/0.10", "ip helper-address 10.20.10.10", "end"], server).state;
  assert.equal(floor(["ipconfig /renew"], wrongInterface).code, 1);
  assert.ok(!dhcpDone(wrongInterface).includes("relay"));
  const wrongServer = router(["enable", "conf t", "interface g0/0.30", "ip helper-address 10.20.10.11", "end"], server).state;
  assert.equal(floor(["ipconfig /renew"], wrongServer).code, 1);
  const right = router(["enable", "conf t", "interface g0/0.30", "ip helper-address 10.20.10.11", "ip helper-address 10.20.10.10", "end"], server).state;
  assert.equal(floor(["ipconfig /renew"], right).code, 0, "a second helper does not hurt");
  const removed = router(["enable", "conf t", "int gi0/0.30", "no ip helper-address 10.20.10.10", "end"], configured()).state;
  assert.equal(floor(["ipconfig /renew"], removed).code, 1);
});

test("R1 behaves like an IOS router", () => {
  assert.match(router(["configure terminal"]).out, /Invalid input detected/, "needs enable first");
  assert.match(router(["enable", "show running-config interface Gi0/0.7"]).out, /Invalid input detected/);
  assert.match(router(["enable", "ip helper-address 10.20.10.10"]).out, /Invalid input detected/, "an interface command");
  assert.match(router(["enable", "conf t", "interface g0/0.30", "ip helper-address 10.20.10"]).out, /Invalid input detected/);
  assert.equal(router(["enable", "conf t", "interface g0/0.30", "ip helper-address"]).out, "% Incomplete command.\n");
  const prompts = ["R1>", "R1#", "R1(config)#", "R1(config-subif)#"];
  let state = dhcpStart();
  const seen: string[] = [prompt(state, "r1")];
  for (const line of ["enable", "configure terminal", "interface g0/0.30"]) {
    state = router([line], state).state;
    seen.push(prompt(state, "r1"));
  }
  assert.deepEqual(seen, prompts);
  assert.equal(prompt(router(["exit"], state).state, "r1"), "R1(config)#");
  assert.equal(prompt(router(["end"], state).state, "r1"), "R1#");
  const shown = router(["enable", "show running-config interface GigabitEthernet0/0.30"]);
  assert.match(shown.out, /interface GigabitEthernet0\/0\.30\n encapsulation dot1Q 30\n ip address 10\.20\.30\.1 255\.255\.255\.0\nend\n/);
  assert.doesNotMatch(shown.out, /helper-address/);
  const withHelper = router(["enable", ...RELAY.slice(1), "show running-config interface g0/0.30"]);
  assert.match(withHelper.out, / ip helper-address 10\.20\.10\.10\nend\n/);
  assert.equal(withHelper.state.log.at(-1)?.line, "show running-config interface gigabitethernet0/0.30");
  assert.match(router(["enable", "conf t", "int g0/0.30", "ip helper-address 10.20.10.10", "ip helper-address 10.20.10.10"]).state.dhcp!.helpers["GigabitEthernet0/0.30"].join(), /^10\.20\.10\.10$/);
});

test("DHCP1's cmdlets refuse bad input the way PowerShell does", () => {
  assert.match(dhcpServer(["Add-DhcpServerv4Scope -Name x -StartRange 10.20.30.11"]).out, /missing mandatory parameters: EndRange, SubnetMask/);
  assert.match(dhcpServer(["Add-DhcpServerv4Scope -Name x -StartRange 10.20.30.11 -EndRange 10.20.31.5 -SubnetMask 255.255.255.0"]).out, /not valid/);
  assert.match(dhcpServer(["Add-DhcpServerv4Scope -Name x -StartRange 10.20.30.11 -EndRange 10.20.30.250 -SubnetMask 255.0.255.0"]).out, /Cannot bind parameter 'SubnetMask'/);
  assert.match(dhcpServer(["Add-DhcpServerv4Scope -Name x -StartRange 10.20.30.0 -EndRange 10.20.30.250 -SubnetMask 255.255.255.0"]).out, /network or broadcast/);
  assert.match(dhcpServer([SCOPE, SCOPE]).out, /already exists/);
  assert.match(dhcpServer([EXCLUDE]).out, /scope does not exist/);
  assert.match(dhcpServer([SCOPE, "Add-DhcpServerv4ExclusionRange -ScopeId 10.20.30.0 -StartRange 10.20.30.250 -EndRange 10.20.30.255"]).out, /must lie inside/);
  assert.match(dhcpServer([SCOPE, 'Add-DhcpServerv4Reservation -ScopeId 10.20.30.0 -IPAddress 10.20.30.50 -ClientId "aa-bb-cc"']).out, /Cannot bind parameter 'ClientId'/);
  assert.match(dhcpServer([SCOPE, 'Add-DhcpServerv4Reservation -ScopeId 10.20.30.0 -IPAddress 10.20.40.50 -ClientId aa-bb-cc-dd-ee-ff']).out, /not in the range/);
  assert.match(dhcpServer([SCOPE, RESERVE, RESERVE]).out, /already reserved/);
  assert.match(dhcpServer([SCOPE, "Set-DhcpServerv4OptionValue -ScopeId 10.20.30.0"]).out, /missing mandatory parameters: OptionId/);
  assert.match(dhcpServer([SCOPE, "Set-DhcpServerv4OptionValue -ScopeId 10.20.30.0 -Router 10.20.30.999"]).out, /Cannot bind parameter 'Router'/);
  assert.match(dhcpServer(["Set-DhcpServerv4OptionValue -ScopeId 10.20.99.0 -Router 10.20.99.1"]).out, /scope does not exist/);
  assert.match(dhcpServer([AUTHORIZE, AUTHORIZE]).out, /already authorized/);
  assert.match(dhcpServer(["Get-Foo"]).out, /CommandNotFoundException/);
  assert.match(dhcpServer(["Get-DhcpServerv4Lease"]).out, /missing mandatory parameters: ScopeId/);
  // Failed commands change nothing.
  assert.deepEqual(dhcpServer([EXCLUDE]).state.dhcp, dhcpStart().dhcp);
});

test("the reservation gives the printer its address and the pool skips it", () => {
  const state = dhcpServer([AUTHORIZE, 'Add-DhcpServerv4Scope -Name "Floor 3" -StartRange 10.20.30.11 -EndRange 10.20.30.50 -SubnetMask 255.255.255.0', `Add-DhcpServerv4Reservation -ScopeId 10.20.30.0 -IPAddress 10.20.30.11 -ClientId 00-15-5D-0A-1E-03`]).state;
  // The reservation is for PC-F3's own MAC here, so it gets the reserved address, not the first free one.
  const lease = floor(["ipconfig /renew"], router(RELAY, state).state);
  assert.match(lease.out, /10\.20\.30\.11/);
  // A reservation with someone else's MAC keeps its address out of the pool.
  const other = dhcpServer([AUTHORIZE, 'Add-DhcpServerv4Scope -Name "Floor 3" -StartRange 10.20.30.11 -EndRange 10.20.30.12 -SubnetMask 255.255.255.0', "Add-DhcpServerv4Reservation -ScopeId 10.20.30.0 -IPAddress 10.20.30.11 -ClientId aa-bb-cc-dd-ee-ff"]).state;
  assert.match(floor(["ipconfig /renew"], router(RELAY, other).state).out, /10\.20\.30\.12/);
  assert.match(dhcpServer(["Get-DhcpServerv4Lease -ScopeId 10.20.30.0"], floor(["ipconfig /renew"], router(RELAY, other).state).state).out, /10\.20\.30\.12\s+10\.20\.30\.0\s+00-15-5d-0a-1e-03\s+PC-F3\s+Active\s/);
});

test("an exhausted scope and a pool that includes fixed addresses", () => {
  // One address in the pool, and a reservation takes it: nothing is left for the PC.
  const full = dhcpServer([AUTHORIZE, "Add-DhcpServerv4Scope -Name Tiny -StartRange 10.20.30.11 -EndRange 10.20.30.11 -SubnetMask 255.255.255.0", "Add-DhcpServerv4Reservation -ScopeId 10.20.30.0 -IPAddress 10.20.30.11 -ClientId aa-bb-cc-dd-ee-ff"]).state;
  assert.equal(floor(["ipconfig /renew"], router(RELAY, full).state).code, 1);
  assert.match(dhcpServer(["Get-DhcpServerv4ScopeStatistics -ScopeId 10.20.30.0"], full).out, /10\.20\.30\.0\s+0\s+0\s+1\s+0/);
  // The pool starts on the router's own address and nothing is excluded: the client is handed .1.
  const greedy = dhcpServer([AUTHORIZE, "Add-DhcpServerv4Scope -Name Floor3 -StartRange 10.20.30.1 -EndRange 10.20.30.250 -SubnetMask 255.255.255.0"]).state;
  const conflicted = floor(["ipconfig /renew"], router(RELAY, greedy).state);
  assert.equal(conflicted.code, 0);
  assert.match(floor(["ipconfig /all"], conflicted.state).out, /10\.20\.30\.1\(Duplicate\)/);
  assert.equal(floor(["ping 10.20.30.1"], conflicted.state).code, 1);
  assert.ok(!dhcpDone(conflicted.state).includes("scope"), "a scope that overlaps the fixed devices is not the right scope");
  // Excluding .1 to .10 fixes it.
  const fixed = dhcpServer(["Add-DhcpServerv4ExclusionRange -ScopeId 10.20.30.0 -StartRange 10.20.30.1 -EndRange 10.20.30.10"], greedy).state;
  assert.match(floor(["ipconfig /renew"], router(RELAY, fixed).state).out, /10\.20\.30\.11/);
});

test("wrong options still give an address but break the client", () => {
  const noOptions = router(RELAY, dhcpServer([AUTHORIZE, SCOPE]).state).state;
  const lease = floor(["ipconfig /renew"], noOptions);
  assert.equal(lease.code, 0);
  const all = floor(["ipconfig /all"], lease.state).out;
  assert.match(all, /Default Gateway \. \. \. \. \. \. \. \. \. : \n/);
  assert.doesNotMatch(all, /DNS Servers/);
  assert.equal(floor(["ping 10.20.10.5"], lease.state).code, 1, "no gateway means no access beyond the subnet");
  assert.equal(floor(["ping 10.20.30.1"], lease.state).code, 0);
  assert.ok(!dhcpDone(noOptions).includes("options"));
  // A wrong gateway or one missing DNS server is not the right answer.
  const wrongGateway = dhcpServer(["Set-DhcpServerv4OptionValue -ScopeId 10.20.30.0 -Router 10.20.30.254 -DnsServer 10.20.10.5,10.20.10.6 -DnsDomain corp.example.com"], dhcpServer([AUTHORIZE, SCOPE]).state).state;
  assert.ok(!dhcpDone(wrongGateway).includes("options"));
  const oneDns = dhcpServer(["Set-DhcpServerv4OptionValue -ScopeId 10.20.30.0 -Router 10.20.30.1 -DnsServer 10.20.10.5 -DnsDomain corp.example.com"], dhcpServer([AUTHORIZE, SCOPE]).state).state;
  assert.ok(!dhcpDone(oneDns).includes("options"));
  // Server-level options reach the scope when it sets none of its own, and the scope's own win.
  const serverLevel = dhcpServer(["Set-DhcpServerv4OptionValue -Router 10.20.30.1 -DnsServer 10.20.10.5,10.20.10.6 -DnsDomain corp.example.com"], dhcpServer([AUTHORIZE, SCOPE]).state).state;
  assert.ok(dhcpDone(serverLevel).includes("options"));
  const overridden = dhcpServer(["Set-DhcpServerv4OptionValue -ScopeId 10.20.30.0 -Router 10.20.30.254"], serverLevel).state;
  assert.ok(!dhcpDone(overridden).includes("options"));
  // Options changed after the lease do not reach the client until it renews.
  const later = dhcpServer([OPTIONS], lease.state);
  assert.ok(!dhcpDone(floor(["ipconfig /all", "ping 10.20.10.5"], later.state).state).includes("verify"));
  assert.equal(floor(["ipconfig /renew"], later.state).code, 0);
  assert.match(floor(["ipconfig /renew", "ipconfig /all"], later.state).out, /Default Gateway \. \. \. \. \. \. \. \. \. : 10\.20\.30\.1/);
});

test("a learner completing the DHCP project", () => {
  let state = floor(["ipconfig /all"]).state;
  assert.deepEqual(dhcpDone(state), ["check-client"]);
  state = dhcpServer([AUTHORIZE, "Get-DhcpServerInDC"], state).state;
  state = dhcpServer([SCOPE, EXCLUDE, RESERVE, OPTIONS], state).state;
  assert.deepEqual(dhcpDone(state), ["check-client", "authorize", "scope", "exclusion", "reservation", "options"]);
  // Renewing before the relay exists fails, as the lesson warns.
  assert.equal(floor(["ipconfig /renew"], state).code, 1);
  state = router(RELAY, state).state;
  assert.ok(dhcpDone(state).includes("relay"));
  assert.ok(!dhcpDone(state).includes("verify"));
  state = floor(["ipconfig /release", "ipconfig /renew", "ipconfig /all"], state).state;
  assert.ok(!dhcpDone(state).includes("verify"), "the ping through the gateway is still missing");
  state = floor(["ping 10.20.10.5"], state).state;
  assert.deepEqual(dhcpDone(state), dhcpProject.tasks.map((task) => task.id));
});

test("DHCP checks need the right device, a successful command and the right state", () => {
  assert.ok(!dhcpDone(run("dhcp1", ["ipconfig /all"]).state).includes("check-client"));
  assert.ok(!dhcpDone(dhcpServer([AUTHORIZE]).state).includes("authorize"), "authorizing is confirmed with Get-DhcpServerInDC");
  assert.ok(dhcpDone(dhcpServer([AUTHORIZE, "Get-DhcpServerInDC"]).state).includes("authorize"));
  assert.ok(!dhcpDone(dhcpServer(["Get-DhcpServerInDC"]).state).includes("authorize"));
  // A scope with the wrong mask, or one that starts on the fixed addresses, is not the Floor 3 scope.
  assert.ok(!dhcpDone(dhcpServer(["Add-DhcpServerv4Scope -Name f -StartRange 10.20.30.11 -EndRange 10.20.30.250 -SubnetMask 255.255.0.0"]).state).includes("scope"));
  assert.ok(!dhcpDone(dhcpServer(["Add-DhcpServerv4Scope -Name f -StartRange 10.20.30.5 -EndRange 10.20.30.250 -SubnetMask 255.255.255.0"]).state).includes("scope"));
  // Partial exclusions, and a reservation for the wrong address or MAC, do not count.
  const scope = dhcpServer([SCOPE]).state;
  assert.ok(!dhcpDone(dhcpServer(["Add-DhcpServerv4ExclusionRange -ScopeId 10.20.30.0 -StartRange 10.20.30.200 -EndRange 10.20.30.205"], scope).state).includes("exclusion"));
  assert.ok(dhcpDone(dhcpServer([EXCLUDE], scope).state).includes("exclusion"));
  assert.ok(!dhcpDone(dhcpServer(["Add-DhcpServerv4Reservation -ScopeId 10.20.30.0 -IPAddress 10.20.30.50 -ClientId aa-bb-cc-dd-ee-00"], scope).state).includes("reservation"));
  assert.ok(!dhcpDone(dhcpServer(["Add-DhcpServerv4Reservation -ScopeId 10.20.30.0 -IPAddress 10.20.30.51 -ClientId aa-bb-cc-dd-ee-ff"], scope).state).includes("reservation"));
  assert.ok(dhcpDone(dhcpServer(["Add-DhcpServerv4Reservation -ScopeId 10.20.30.0 -IPAddress 10.20.30.50 -ClientId AABBCCDDEEFF"], scope).state).includes("reservation"));
});

test("the DHCP lab survives a reload and bad saves are refused", () => {
  let state = router(RELAY, dhcpServer(serverSetup).state).state;
  state = floor(["ipconfig /renew", "ipconfig /all"], state).state;
  const restored = parseNetwork(serializeNetwork(state));
  assert.ok(restored);
  assert.deepEqual(restored, state);
  assert.equal(restored!.lab, "dhcp");
  assert.deepEqual(dhcpDone(restored!), dhcpDone(state));
  assert.equal(prompt(restored!, "r1"), "R1#");
  assert.equal(parseNetwork(JSON.stringify({ ...state, dhcp: null })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, dhcp: { ...state.dhcp, scopes: "none" } })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, dhcp: { ...state.dhcp, helpers: { x: "y" } } })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, dhcp: { ...state.dhcp, session: { mode: "root", iface: null } } })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, history: { "pc-f3": [] } })), null);
  assert.deepEqual(createMachine("dhcp").dhcp, dhcpStart().dhcp);
});

test("the DHCP project is registered and its tasks point at real lessons", () => {
  assert.equal(new Set(dhcpProject.tasks.map((task) => task.id)).size, dhcpProject.tasks.length);
  for (const task of dhcpProject.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(findNetworkProject("network-engineering", "dns", "get-a-new-floor-its-addresses"), null);
});

// ---------------------------------------------------------------- module 11: NAT lab

const natProject = findNetworkProject("network-engineering", "nat-and-pat", "publish-an-internal-server-safely")!;
const natDone = (state: MachineState) => natProject.tasks.filter((task) => task.check(state)).map((task) => task.id);
const natStart = () => createMachine("nat");
const gw = (lines: string[], start: MachineState = natStart()) => run("gw1", lines, start);
const mark = ["enable", "conf t", "int gi0/0", "ip nat inside", "exit", "int gi0/1", "ip nat outside", "exit"];
const PAT = ["access-list 1 permit 192.168.10.0 0.0.0.255", "ip nat inside source list 1 interface gi0/1 overload"];
const FORWARD = "ip nat inside source static tcp 192.168.10.20 443 203.0.113.2 443";

test("GW1 prompts and IOS-style errors", () => {
  assert.equal(prompt(natStart(), "gw1"), "GW1>");
  assert.equal(prompt(gw(["enable", "conf t"]).state, "gw1"), "GW1(config)#");
  assert.equal(prompt(gw(["enable", "conf t", "interface gigabitethernet0/0"]).state, "gw1"), "GW1(config-if)#");
  assert.equal(prompt(natStart(), "pc-a"), "PS C:\\Users\\ana>");
  assert.equal(prompt(natStart(), "remote-pc"), "PS C:\\Users\\guest>");
  assert.match(gw(["configure terminal"]).out, /Invalid input detected/, "needs enable first");
  assert.match(gw(["enable", "conf t", "ip nat outside"]).out, /Invalid input detected/, "ip nat outside is an interface command");
  assert.match(gw(["enable", "conf t", "int gi0/5"]).out, /Invalid input detected/);
  assert.equal(gw(["enable", "conf t", "ip nat inside source"]).out, "% Incomplete command.\n");
  assert.match(gw(["enable", "conf t", "access-list 1 permit 192.168.10.0 0.0.0.300"]).out, /Invalid input detected/);
  assert.match(gw(["enable", "conf t", "ip nat inside source list 1 interface gi0/1 overload"]).out, /^$/);
});

test("interfaces and rules show in the running configuration", () => {
  const state = gw([...mark, ...PAT, FORWARD, "end"]).state;
  const config = gw(["show running-config"], state).out;
  assert.match(config, /interface GigabitEthernet0\/0\n ip address 192\.168\.10\.1 255\.255\.255\.0\n ip nat inside/);
  assert.match(config, /ip nat outside/);
  assert.match(config, /ip nat inside source list 1 interface GigabitEthernet0\/1 overload/);
  assert.match(config, /ip nat inside source static tcp 192\.168\.10\.20 443 203\.0\.113\.2 443/);
  assert.match(config, /access-list 1 permit 192\.168\.10\.0 0\.0\.0\.255/);
  assert.match(gw(["show access-lists"], state).out, /10 permit 192\.168\.10\.0, wildcard bits 0\.0\.0\.255/);
  // The same line twice does not stack, and the `no` form removes it.
  const twice = gw([...mark, FORWARD, FORWARD, "end"]).state;
  assert.equal(twice.nat!.rules.length, 1);
  assert.equal(gw(["conf t", `no ${FORWARD}`], twice).state.nat!.rules.length, 0);
});

test("nothing is translated until interfaces are marked and a rule matches", () => {
  const start = natStart();
  const timedOut = run("pc-a", ["ping 198.51.100.10"], start);
  assert.equal(timedOut.code, 1);
  assert.match(timedOut.out, /Request timed out/);
  // Rules without inside and outside marks do nothing.
  const unmarked = gw(["enable", "conf t", ...PAT, "end"]).state;
  assert.equal(run("pc-a", ["ping 198.51.100.10"], unmarked).code, 1);
  // Marks without a rule do nothing either, and the router counts the misses.
  const marked = gw([...mark, "end"]).state;
  const miss = run("pc-a", ["ping 198.51.100.10"], marked);
  assert.equal(miss.code, 1);
  assert.equal(miss.state.nat!.misses, 4);
  assert.match(gw(["show ip nat statistics"], miss.state).out, /Hits: 0  Misses: 4/);
  // Inside and outside the wrong way round does nothing.
  const swapped = gw(["enable", "conf t", "int gi0/0", "ip nat outside", "exit", "int gi0/1", "ip nat inside", "exit", ...PAT, "end"]).state;
  assert.equal(run("pc-a", ["ping 198.51.100.10"], swapped).code, 1);
});

test("PAT lets every inside host out and shows port-based translations", () => {
  const state = gw([...mark, ...PAT, "end"]).state;
  const a = run("pc-a", ["ping 198.51.100.10"], state);
  assert.equal(a.code, 0);
  assert.match(a.out, /Reply from 198\.51\.100\.10: bytes=32 time=18ms TTL=116/);
  const b = run("pc-b", ["ping 198.51.100.10", "Test-NetConnection 198.51.100.10 -Port 443"], a.state);
  assert.equal(b.code, 0);
  assert.match(b.out, /TcpTestSucceeded\s+: True/);
  const table = gw(["show ip nat translations"], b.state).out;
  assert.match(table, /^Pro\s+Inside global\s+Inside local\s+Outside local\s+Outside global/);
  assert.match(table, /icmp\s+203\.0\.113\.2:1\s+192\.168\.10\.50:1\s+198\.51\.100\.10:1\s+198\.51\.100\.10:1/);
  assert.match(table, /icmp\s+203\.0\.113\.2:2\s+192\.168\.10\.51:2/);
  assert.match(table, /tcp\s+203\.0\.113\.2:\d+\s+192\.168\.10\.51:\d+\s+198\.51\.100\.10:443/);
  const stats = gw(["show ip nat statistics"], b.state).out;
  assert.match(stats, /Outside interfaces:\n  GigabitEthernet0\/1\nInside interfaces:\n  GigabitEthernet0\/0/);
  assert.match(stats, /\[Id: 1\] access-list 1 interface GigabitEthernet0\/1 refcount 3/);
  // The inside host still reaches things inside, and an internet host cannot ping a private address.
  assert.equal(run("pc-a", ["ping 192.168.10.20"], state).code, 0);
  assert.equal(run("remote-pc", ["ping 192.168.10.20"], state).code, 1);
});

test("a too-narrow wildcard mask leaves some hosts untranslated", () => {
  const narrow = gw([...mark, "access-list 1 permit 192.168.10.0 0.0.0.31", "ip nat inside source list 1 interface gi0/1 overload", "end"]).state;
  assert.equal(run("pc-a", ["ping 198.51.100.10"], narrow).code, 1, "192.168.10.50 is outside 192.168.10.0/27");
  assert.ok(!natDone(narrow).includes("pat"));
  const anyList = gw([...mark, "access-list 1 permit any", "ip nat inside source list 1 interface gi0/1 overload", "end"]).state;
  assert.ok(!natDone(anyList).includes("pat"), "permit any translates things outside the office network too");
});

test("without overload only one inside host can use the public address", () => {
  const state = gw([...mark, "access-list 1 permit 192.168.10.0 0.0.0.255", "ip nat inside source list 1 interface gi0/1", "end"]).state;
  const a = run("pc-a", ["ping 198.51.100.10"], state);
  assert.equal(a.code, 0);
  const b = run("pc-b", ["ping 198.51.100.10"], a.state);
  assert.equal(b.code, 1, "the second host finds the address taken");
  assert.ok(!natDone(b.state).includes("pat"));
  const cleared = gw(["clear ip nat translation *"], b.state).state;
  assert.equal(cleared.nat!.dynamic.length, 0);
  assert.equal(run("pc-b", ["ping 198.51.100.10"], cleared).code, 0);
});

test("port forwarding publishes only the forwarded port", () => {
  const base = gw([...mark, ...PAT, FORWARD, "end"]).state;
  const https = run("remote-pc", ["Test-NetConnection 203.0.113.2 -Port 443"], base);
  assert.equal(https.code, 0);
  assert.match(https.out, /RemotePort\s+: 443/);
  assert.match(https.out, /TcpTestSucceeded\s+: True/);
  const rdp = run("remote-pc", ["Test-NetConnection 203.0.113.2 -Port 3389"], https.state);
  assert.equal(rdp.code, 1);
  assert.match(rdp.out, /WARNING: TCP connect to \(203\.0\.113\.2 : 3389\) failed/);
  assert.match(rdp.out, /TcpTestSucceeded\s+: False/);
  // The router answers a ping on its own address, so the failure is the port, not the address.
  assert.match(rdp.out, /PingSucceeded\s+: True/);
  assert.match(gw(["show ip nat translations"], rdp.state).out, /tcp\s+203\.0\.113\.2:443\s+192\.168\.10\.20:443\s+198\.51\.100\.50:\d+\s+198\.51\.100\.50:\d+/);
  assert.match(gw(["show ip nat translations"], base).out, /tcp\s+203\.0\.113\.2:443\s+192\.168\.10\.20:443\s+---\s+---/);
});

test("the common mistakes: no inside/outside marks, a wrong target port, a whole-host mapping, a test from inside", () => {
  const unmarked = gw(["enable", "conf t", ...PAT, FORWARD, "end"]).state;
  assert.equal(run("remote-pc", ["Test-NetConnection 203.0.113.2 -Port 443"], unmarked).code, 1);
  const wrongPort = gw([...mark, ...PAT, "ip nat inside source static tcp 192.168.10.20 8443 203.0.113.2 443", "end"]).state;
  assert.equal(run("remote-pc", ["Test-NetConnection 203.0.113.2 -Port 443"], wrongPort).code, 1, "nothing listens on 8443 on WEB1");
  // Static NAT of the whole host exposes remote desktop too.
  const whole = gw([...mark, ...PAT, "ip nat inside source static 192.168.10.20 203.0.113.2", "end"]).state;
  assert.equal(run("remote-pc", ["Test-NetConnection 203.0.113.2 -Port 3389"], whole).code, 0);
  assert.ok(!natDone(whole).includes("only-https"));
  // A public address the provider does not route to the office reaches nothing.
  const unrouted = gw([...mark, ...PAT, "ip nat inside source static 192.168.10.20 203.0.113.10", "end"]).state;
  assert.equal(run("remote-pc", ["Test-NetConnection 203.0.113.10 -Port 443"], unrouted).code, 1);
  // Testing the published server from inside fails even though the rule is right.
  const inside = gw([...mark, ...PAT, FORWARD, "end"]).state;
  assert.equal(run("pc-a", ["Test-NetConnection 203.0.113.2 -Port 443"], inside).code, 1);
  assert.equal(run("pc-a", ["Test-NetConnection 192.168.10.20 -Port 443"], inside).code, 0);
});

test("the NAT project is completed by configuring and then proving it, not by typing the commands in any order", () => {
  let state = gw([...mark, ...PAT, FORWARD, "end"]).state;
  assert.deepEqual(natDone(state), ["interfaces", "pat", "forward", "only-https"]);
  state = run("pc-a", ["ping 198.51.100.10"], state).state;
  state = run("pc-b", ["ping 198.51.100.10"], state).state;
  state = run("remote-pc", ["Test-NetConnection 203.0.113.2 -Port 443", "Test-NetConnection 203.0.113.2 -Port 3389"], state).state;
  state = gw(["show ip nat translations", "show ip nat statistics"], state).state;
  assert.deepEqual(natDone(state), natProject.tasks.map((task) => task.id));
});

test("proof gathered before the configuration is right does not count", () => {
  // The RDP test fails at the start too, but only counts once HTTPS is published.
  let early = run("remote-pc", ["Test-NetConnection 203.0.113.2 -Port 3389", "Test-NetConnection 203.0.113.2 -Port 443"]).state;
  assert.deepEqual(natDone(early), []);
  early = gw([...mark, ...PAT, FORWARD, "end"], early).state;
  assert.ok(!natDone(early).includes("outside-closed"));
  assert.ok(!natDone(early).includes("outside-https"));
  // Reading the table with nothing in it is not the inspection.
  assert.ok(!natDone(gw(["enable", "show ip nat translations", "show ip nat statistics"]).state).includes("inspect"));
  // A whole-host mapping next to the forward fails the "only HTTPS" task even after the tests.
  let state = gw([...mark, ...PAT, FORWARD, "ip nat inside source static 192.168.10.20 203.0.113.10", "end"]).state;
  state = run("remote-pc", ["Test-NetConnection 203.0.113.2 -Port 3389"], state).state;
  assert.ok(!natDone(state).includes("outside-closed"));
});

test("PowerShell and router commands outside the lab say so", () => {
  assert.match(run("pc-a", ["tracert 8.8.8.8"], natStart()).out, /is not recognized as the name of a cmdlet/);
  assert.match(run("pc-a", ["ipconfig"], natStart()).out, /IPv4 Address\. \. \. \. \. \. \. \. \. \. \. : 192\.168\.10\.50/);
  assert.match(run("remote-pc", ["ipconfig"], natStart()).out, /198\.51\.100\.50/);
  assert.match(run("pc-a", ["Test-NetConnection foo -Port 443"], natStart()).out, /Name resolution of foo failed/);
  assert.match(gw(["ping 192.168.10.20"]).out, /Success rate is 100 percent/);
  assert.match(gw(["ping 192.168.10.99"]).out, /Success rate is 0 percent/);
});

test("the NAT lab survives a reload", () => {
  let state = gw([...mark, ...PAT, FORWARD, "end"]).state;
  state = run("pc-a", ["ping 198.51.100.10"], state).state;
  const restored = parseNetwork(serializeNetwork(state));
  assert.ok(restored);
  assert.deepEqual(restored, state);
  assert.equal(restored!.lab, "nat");
  assert.deepEqual(natDone(restored!), natDone(state));
  assert.equal(parseNetwork(JSON.stringify({ ...state, nat: null })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, nat: { ...state.nat, rules: "x" } })), null);
});

test("the NAT project is registered and its tasks point at real lessons", () => {
  assert.equal(natProject.lab, "nat");
  for (const task of natProject.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(new Set(natProject.tasks.map((task) => task.id)).size, natProject.tasks.length);
  assert.deepEqual(natDone(natStart()), []);
});

// ---------------------------------------------------------------- module 12: central logging and time

const mgmtProject = networkProjects.find((item) => item.slug === "set-up-central-logging-and-time")!;
const mgmtDone = (state: MachineState) => mgmtProject.tasks.filter((task) => task.check(state)).map((task) => task.id);
const rtr = (lines: string[], start: MachineState = createMachine("mgmt")) => run("rtr1", lines, start);
const syslog = (lines: string[], start: MachineState) => run("syslog1", lines, start);
const CONF = ["enable", "configure terminal"];
const NTP = ["ntp server 10.0.0.10", "ntp server 10.0.0.11", "clock timezone UTC 0"];
const LOGGING = ["service timestamps log datetime msec", "logging host 10.0.0.20", "logging trap informational", "logging source-interface Loopback0"];
/** Enough harmless commands for NTP to finish synchronizing (each one moves the lab clock on a minute). */
const WAIT = Array.from({ length: 6 }, () => "show clock");
const fullSetup = () => rtr([...CONF, ...NTP, ...LOGGING, "end", "show ntp associations", ...WAIT, "show ntp status", "show logging"]).state;

test("RTR1 prompts and modes", () => {
  const fresh = createMachine("mgmt");
  assert.equal(prompt(fresh, "rtr1"), "RTR1>");
  assert.equal(prompt(rtr(["enable"]).state, "rtr1"), "RTR1#");
  assert.equal(prompt(rtr(CONF).state, "rtr1"), "RTR1(config)#");
  assert.equal(prompt(rtr([...CONF, "end"]).state, "rtr1"), "RTR1#");
  assert.equal(prompt(fresh, "syslog1"), "admin@syslog1:~$");
  assert.match(rtr(["configure terminal"]).out, /Invalid input detected/, "needs enable first");
  assert.match(rtr([...CONF, "show clock"]).out, /Invalid input detected/, "show is not a config command");
  assert.match(rtr(["enable", "ntp server 10.0.0.10"]).out, /Invalid input detected/);
  assert.equal(rtr(["show"]).out, "% Incomplete command.\n");
  assert.match(rtr([...CONF, "ntp server 10.0.0.300"]).out, /Invalid input detected/);
  assert.match(rtr([...CONF, "logging trap loud"]).out, /Invalid input detected/);
  assert.match(rtr([...CONF, "logging source-interface Loopback9"]).out, /Invalid input detected/);
});

test("nothing is done at the start", () => {
  assert.deepEqual(mgmtDone(createMachine("mgmt")), []);
  assert.equal(mgmtProject.tasks.length, 9);
});

test("the router's clock starts wrong, and NTP is unsynchronized", () => {
  assert.match(rtr(["show clock"]).out, /^\*01:47:12\.\d{3} PST Thu Dec 17 2026\n$/);
  assert.match(rtr(["show ntp status"]).out, /^Clock is unsynchronized, stratum 16, no reference clock/);
  assert.match(rtr(["show clock detail"]).out, /Time source is user configured/);
  assert.match(rtr(["enable", "show running-config"]).out, /clock timezone PST -8 0/);
});

test("commands can be abbreviated and are recorded in full", () => {
  const result = rtr(["en", "conf t", "ntp ser 10.0.0.10", "clock time utc 0", "logg trap info", "end", "sh ntp stat"]);
  assert.equal(result.code, 0);
  const lines = result.state.log.map((entry) => entry.line);
  assert.ok(lines.includes("ntp server 10.0.0.10"));
  assert.ok(lines.includes("clock timezone utc 0") || lines.includes("clock timezone UTC 0") || lines.some((line) => /^clock timezone/.test(line)));
  assert.ok(lines.includes("logging trap informational"));
  assert.ok(lines.includes("show ntp status"));
  assert.equal(rtr([...CONF, "logging trap 6"]).state.mgmt!.trap, 6);
  assert.equal(rtr([...CONF, "logging trap warnings"]).state.mgmt!.trap, 4);
  assert.match(rtr([...CONF, "logging trap e"]).out, /Ambiguous command|Invalid input/);
});

test("NTP synchronizes only with a real server, after a few minutes", () => {
  const configured = rtr([...CONF, "ntp server 10.0.0.10", "end"]);
  assert.match(rtr(["show ntp associations"], configured.state).out, /~10\.0\.0\.10\s+\.INIT\./);
  assert.match(rtr(["show ntp status"], configured.state).out, /unsynchronized/);
  const later = rtr(WAIT, configured.state).state;
  const status = rtr(["show ntp status"], later).out;
  assert.match(status, /Clock is synchronized, stratum 3, reference is 10\.0\.0\.10/);
  assert.match(rtr(["show ntp associations"], later).out, /\*~10\.0\.0\.10\s+10\.0\.0\.1\s+2/);
  assert.match(rtr(["show clock detail"], later).out, /^[0-9]{2}:[0-9]{2}:[0-9]{2}\.\d{3} PST Thu Dec 17 2026\nTime source is NTP/);
  // A mistyped server never answers.
  const typo = rtr([...CONF, "ntp server 10.0.0.100", "end", ...WAIT, ...WAIT], createMachine("mgmt"));
  assert.match(rtr(["show ntp status"], typo.state).out, /unsynchronized/);
  assert.match(rtr(["show ntp associations"], typo.state).out, /~10\.0\.0\.100\s+\.INIT\./);
  // Removing the only real server ends synchronization.
  const removed = rtr([...CONF, "no ntp server 10.0.0.10", "end"], later).state;
  assert.match(rtr(["show ntp status"], removed).out, /unsynchronized/);
});

test("once synchronized the clock is right: a few minutes behind where the wrong clock was", () => {
  const before = rtr(["show clock"]).out;
  const state = rtr([...CONF, ...NTP, "end", ...WAIT]).state;
  const clock = rtr(["show clock"], state).out;
  assert.match(clock, /UTC Thu Dec 17 2026/);
  assert.doesNotMatch(clock, /^\*/);
  // Real time at this point is 09:44 plus the minutes spent on commands (13 so far), plus the clock's own current minute.
  assert.match(clock, /^09:5[0-9]:/);
  assert.notEqual(before, clock);
});

test("logging stays on the router until it is pointed at the syslog server", () => {
  const local = rtr([...CONF, "end"]).state;
  assert.equal(syslog(["cat /var/log/network.log"], local).out, "");
  assert.match(rtr(["show logging"], local).out, /%SYS-5-CONFIG_I: Configured from console by console/);
  assert.match(rtr(["show logging"], local).out, /Trap logging: level debugging/);
});

test("a message reaches SYSLOG1 with the router's stamp, the real time and the source address", () => {
  const state = fullSetup();
  const tail = syslog(["tail -n 2 /var/log/network.log"], state).out;
  assert.match(tail, /^Dec 17 (?:09|10):\d{2}:\d{2} 10\.255\.255\.1 Dec 17 (?:09|10):\d{2}:\d{2}\.\d{3}: %SYS-5-CONFIG_I: Configured from console by console\n$/);
  assert.match(rtr(["send log management test from this device"], state).state.mgmt!.server.at(-1)!.text, /%SYS-5-USERLOG_NOTICE: Message from tty0\(user id: \) : management test from this device/);
  assert.match(syslog(["date"], state).out, /^Thu Dec 17 (?:09|10):\d{2}:\d{2} UTC 2026\n$/);
  assert.match(syslog(["hostname"], state).out, /^syslog1\n$/);
  assert.match(syslog(["ls /var/log"], state).out, /network\.log/);
  assert.match(syslog(["cat /var/log/missing.log"], state).out, /No such file or directory/);
  assert.match(syslog(["grep CONFIG_I /var/log/network.log"], state).out, /10\.255\.255\.1/);
  assert.equal(syslog(["grep NOSUCH /var/log/network.log"], state).code, 1);
  assert.match(syslog(["flarp"], state).out, /command not found/);
});

test("the router's wrong clock shows in what SYSLOG1 receives until NTP corrects it", () => {
  // Logging is set up first, before NTP has had time to work.
  const early = rtr([...CONF, "service timestamps log datetime msec", "logging host 10.0.0.20", "logging source-interface Loopback0", "end"]).state;
  const line = early.mgmt!.server.at(-1)!;
  assert.match(line.text, /^Dec 17 09:4\d:\d{2} 10\.255\.255\.1 Dec 17 09:5\d:\d{2}\.\d{3}: /);
  assert.ok(line.text.includes("*Dec") === false, "the asterisk is not sent to the server");
  const router = early.mgmt!.buffer.at(-1)!;
  assert.match(router, /^\*Dec 17 09:5\d:\d{2}\.\d{3}: %SYS-5-CONFIG_I/, "the router marks an unsynchronized time with an asterisk");
  assert.equal(line.good, false);
  // The stamp is minutes ahead of the time the server received it.
  const stamp = /Dec 17 (\d\d):(\d\d):(\d\d)\.\d{3}/.exec(line.text)!;
  const recv = /^Dec 17 (\d\d):(\d\d):(\d\d)/.exec(line.text)!;
  const seconds = (parts: RegExpExecArray) => Number(parts[1]) * 3600 + Number(parts[2]) * 60 + Number(parts[3]);
  assert.ok(seconds(stamp) - seconds(recv) >= 190);
});

test("without datetime stamps the router uses uptime, and a plain datetime has no milliseconds", () => {
  const uptime = rtr([...CONF, "logging host 10.0.0.20", "end"]).state.mgmt!.server.at(-1)!.text;
  assert.match(uptime, /^Dec 17 09:\d{2}:\d{2} 10\.0\.0\.2 5d03h: %SYS-5-CONFIG_I/);
  const plain = rtr([...CONF, "service timestamps log datetime", "logging host 10.0.0.20", "end"]).state.mgmt!.server.at(-1)!.text;
  assert.match(plain, /10\.0\.0\.2 Dec 17 \d{2}:\d{2}:\d{2}: %SYS/);
  const none = rtr([...CONF, "no service timestamps log", "logging host 10.0.0.20", "end"]).state.mgmt!.server.at(-1)!.text;
  assert.match(none, /10\.0\.0\.2 %SYS-5-CONFIG_I/);
});

test("the trap level decides what the server receives", () => {
  const warnings = rtr([...CONF, "logging host 10.0.0.20", "logging trap warnings", "end"]).state;
  assert.equal(warnings.mgmt!.server.length, 0, "a notice-level message is not sent at level warnings");
  const notifications = rtr([...CONF, "logging host 10.0.0.20", "logging trap notifications", "end"]).state;
  assert.equal(notifications.mgmt!.server.length, 1);
  const debugging = rtr([...CONF, "logging host 10.0.0.20", "logging trap debugging", "end"]).state;
  assert.equal(debugging.mgmt!.server.length, 1);
  // A host that does not exist receives nothing.
  assert.equal(rtr([...CONF, "logging host 10.0.0.99", "end"]).state.mgmt!.server.length, 0);
  // no logging host stops the flow.
  const stopped = rtr([...CONF, "logging host 10.0.0.20", "no logging host 10.0.0.20", "end"]).state;
  assert.equal(stopped.mgmt!.server.length, 0);
});

test("show logging, output filters and show running-config", () => {
  const state = fullSetup();
  const logging = rtr(["show logging"], state).out;
  assert.match(logging, /Trap logging: level informational/);
  assert.match(logging, /Logging to 10\.0\.0\.20 {2}\(udp port 514/);
  assert.match(logging, /Logging source-interface: Loopback0/);
  assert.equal(rtr(["show logging | include Logging to"], state).out.trim().split("\n").length, 1);
  assert.match(rtr(["show logging | include Logging to"], state).out, /Logging to 10\.0\.0\.20/);
  assert.equal(rtr(["show logging | include nothinglikethis"], state).out, "");
  assert.match(rtr(["show logging | begin Log Buffer"], state).out, /^Log Buffer/);
  assert.doesNotMatch(rtr(["show logging | exclude Console"], state).out, /Console logging/);
  assert.match(rtr([...CONF, "show logging | include x"], state).out, /Invalid input/);
  assert.match(rtr(["show logging | flarp x"], state).out, /Invalid input/);
  const config = rtr(["show running-config"], state).out;
  assert.match(config, /service timestamps log datetime msec/);
  assert.match(config, /clock timezone UTC 0/);
  assert.match(config, /logging source-interface Loopback0\nlogging host 10\.0\.0\.20\nntp server 10\.0\.0\.10\nntp server 10\.0\.0\.11/);
  assert.doesNotMatch(config, /logging trap/, "informational is the default, so it is not shown");
  assert.match(rtr(["ping 10.0.0.20"], state).out, /Success rate is 100 percent/);
  assert.match(rtr(["ping 10.0.0.99"], state).out, /Success rate is 0 percent/);
});

test("a learner completing the project", () => {
  const state = fullSetup();
  const sent = syslog(["tail -n 3 /var/log/network.log"], state).state;
  assert.deepEqual(mgmtDone(sent), mgmtProject.tasks.map((task) => task.id));
});

test("the common mistakes do not complete the tasks", () => {
  // Debugging level is not accepted, and the stamp has no milliseconds.
  const debug = rtr([...CONF, ...NTP, "service timestamps log datetime", "logging host 10.0.0.20", "logging trap debugging", "logging source-interface Loopback0", "end", ...WAIT, "show ntp status", "show logging"]).state;
  const debugDone = mgmtDone(syslog(["tail /var/log/network.log"], debug).state);
  assert.ok(!debugDone.includes("severity"));
  assert.ok(!debugDone.includes("timestamps"));
  assert.ok(!debugDone.includes("arrives"));
  // Only one NTP server, and a wrong time zone.
  const half = rtr([...CONF, "ntp server 10.0.0.10", "clock timezone EST -5", "end"]).state;
  assert.ok(!mgmtDone(half).includes("ntp-servers"));
  assert.ok(!mgmtDone(half).includes("utc"));
  assert.match(rtr(["show clock"], half).out, /EST/);
  // No source interface: messages arrive from the physical address.
  const noSource = rtr([...CONF, ...NTP, "service timestamps log datetime msec", "logging host 10.0.0.20", "logging trap informational", "end", ...WAIT, "show ntp status", "show logging"]).state;
  const noSourceDone = mgmtDone(syslog(["tail /var/log/network.log"], noSource).state);
  assert.ok(!noSourceDone.includes("source"));
  assert.ok(!noSourceDone.includes("arrives"));
  assert.match(syslog(["tail -n 1 /var/log/network.log"], noSource).out, /10\.0\.0\.2 /);
  // Reading the log before the clock is right is not proof, however good the configuration looks.
  const rushed = rtr([...CONF, ...LOGGING, ...NTP, "end", "show logging"]).state;
  const rushedDone = mgmtDone(syslog(["tail /var/log/network.log"], rushed).state);
  assert.ok(rushedDone.includes("source") && rushedDone.includes("syslog-host"));
  assert.ok(!rushedDone.includes("arrives"));
  assert.ok(!rushedDone.includes("synchronized"));
  // Looking at show ntp status too early is not proof either, and neither is reading it without a server.
  assert.ok(!mgmtDone(rtr(["show ntp status", ...WAIT, "show ntp status"]).state).includes("synchronized"));
  // A host that is wrong does not pass show logging.
  assert.ok(!mgmtDone(rtr([...CONF, "logging host 10.0.0.99", "end", "show logging"]).state).includes("verify-logging"));
});

test("the management lab survives a reload", () => {
  const state = syslog(["tail /var/log/network.log"], fullSetup()).state;
  const restored = parseNetwork(serializeNetwork(state));
  assert.ok(restored);
  assert.deepEqual(restored, state);
  assert.equal(restored!.lab, "mgmt");
  assert.deepEqual(mgmtDone(restored!), mgmtDone(state));
  assert.equal(parseNetwork(JSON.stringify({ ...state, mgmt: null })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, mgmt: { ...state.mgmt, ntpServers: "10.0.0.10" } })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, history: { syslog1: [] } })), null);
});

test("the management project is registered and its tasks point at real lessons", () => {
  assert.equal(mgmtProject.lab, "mgmt");
  for (const task of mgmtProject.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(new Set(mgmtProject.tasks.map((task) => task.id)).size, mgmtProject.tasks.length);
  assert.equal(findNetworkProject("network-engineering", "time-and-network-management-protocols", "set-up-central-logging-and-time"), mgmtProject);
  assert.equal(findNetworkProject("network-engineering", "dns", "set-up-central-logging-and-time"), null);
});

// ---------------------------------------------------------------- module 14: take over an undocumented router

const devProject = networkProjects.find((item) => item.slug === "take-over-an-undocumented-router")!;
const devDone = (state: MachineState) => devProject.tasks.filter((task) => task.check(state)).map((task) => task.id);
const r1 = (lines: string[], start: MachineState = createMachine("device")) => run("r1", lines, start);
const CFG = ["configure terminal"];
const BASELINE = [
  "hostname R1",
  "enable secret Use-A-Strong-Secret-1",
  "username admin secret Use-A-Strong-Secret-2",
  "ip domain-name lab.example",
  "crypto key generate rsa modulus 2048",
  "ip ssh version 2",
  "line vty 0 4",
  "login local",
  "transport input ssh",
  "exit",
  "banner motd #Authorized access only#",
  "end",
];
const READ = ["enable", "show version", "show running-config", "show startup-config", "show ip interface brief", "show flash:"];
const BACKUP = "copy running-config scp://backup@192.0.2.10/r1-confg.txt";
const dev = () => r1([...READ, BACKUP, ...CFG, ...BASELINE, "show ip ssh", "copy running-config startup-config"]).state;

test("R1 prompts follow the mode", () => {
  const fresh = createMachine("device");
  assert.equal(prompt(fresh, "r1"), "Router>");
  assert.equal(prompt(r1(["enable"]).state, "r1"), "Router#");
  assert.equal(prompt(r1(["enable", ...CFG]).state, "r1"), "Router(config)#");
  assert.equal(prompt(r1(["enable", ...CFG, "line vty 0 4"]).state, "r1"), "Router(config-line)#");
  assert.equal(prompt(r1(["enable", ...CFG, "hostname R1", "end"]).state, "r1"), "R1#");
  assert.match(r1(["show running-config"]).out, /Invalid input detected/, "needs privileged mode");
  assert.match(r1(["configure terminal"]).out, /Invalid input detected/);
  assert.match(r1(["enable", "hostname R1"]).out, /Invalid input detected/);
  assert.equal(r1(["enable", "show"]).out, "% Incomplete command.\n");
  assert.match(r1(["enable", "sh run | flarp x"]).out, /Invalid input/);
});

test("nothing is done at the start", () => {
  assert.deepEqual(devDone(createMachine("device")), []);
});

test("the inherited configuration is poor, and running differs from startup", () => {
  const running = r1(["enable", "show running-config"]).out;
  assert.match(running, /hostname Router/);
  assert.match(running, /ip route 0\.0\.0\.0 0\.0\.0\.0 192\.0\.2\.1/);
  assert.match(running, / password 7 0822455D0A16\n login\n transport input all/);
  assert.doesNotMatch(r1(["enable", "show startup-config"]).out, /ip route/);
  assert.match(r1(["en", "sh ver"]).out, /Version 15\.1\(4\)M10/);
  assert.match(r1(["en", "dir flash:"]).out, /c2900-universalk9-mz\.SPA\.151-4\.M10\.bin/);
  assert.match(r1(["en", "show flash:"]).out, /187823552 bytes free/);
  assert.match(r1(["en", "show ip int br"]).out, /GigabitEthernet0\/1\s+192\.0\.2\.2/);
  assert.match(r1(["en", "show ip ssh"]).out, /SSH Disabled/);
});

test("changes hit the running configuration at once and the startup configuration only when saved", () => {
  const changed = r1(["enable", ...CFG, "hostname EDGE", "end"]).state;
  assert.match(r1(["show running-config"], changed).out, /hostname EDGE/);
  assert.match(r1(["show startup-config"], changed).out, /hostname Router/);
  const saved = r1(["copy running-config startup-config"], changed);
  assert.match(saved.out, /\[OK\]/);
  assert.match(r1(["show startup-config"], saved.state).out, /hostname EDGE/);
  assert.match(r1(["write memory"], changed).state.device!.startup.hostname, /EDGE/);
});

test("output filters on show commands", () => {
  const state = r1(["enable"]).state;
  assert.equal(r1(["show running-config | include hostname"], state).out, "hostname Router\n");
  assert.match(r1(["show running-config | section line vty"], state).out, /^line vty 0 4\n password/);
  assert.match(r1(["show running-config | begin interface"], state).out, /^interface GigabitEthernet0\/0/);
  assert.equal(r1(["show running-config | include nothinglikethis"], state).out, "");
});

test("SSH needs a hostname and a domain name before keys can be made", () => {
  const start = r1(["enable", ...CFG]).state;
  assert.match(r1(["crypto key generate rsa modulus 2048"], start).out, /define a hostname other than Router/);
  const named = r1(["hostname R1", "crypto key generate rsa modulus 2048"], start);
  assert.match(named.out, /define a domain-name first/);
  assert.equal(named.state.device!.running.keys, false);
  const ok = r1(["ip domain-name lab.example", "crypto key generate rsa modulus 2048"], named.state);
  assert.match(ok.out, /The name for the keys will be: R1\.lab\.example/);
  assert.equal(ok.state.device!.running.keys, true);
  assert.match(r1(["end", "show ip ssh"], ok.state).out, /SSH Enabled - version 1\.99/);
  assert.match(r1(["ip ssh version 2", "end", "show ip ssh"], ok.state).out, /SSH Enabled - version 2\.0/);
});

test("the banner and credentials appear in the configuration as hashes, not clear text", () => {
  const config = r1(["show running-config"], dev()).out;
  assert.match(config, /hostname R1/);
  assert.match(config, /banner motd \^CAuthorized access only\^C/);
  assert.match(config, /enable secret 5 \$1\$/);
  assert.match(config, /username admin secret 5 \$1\$/);
  assert.doesNotMatch(config, /Use-A-Strong-Secret/);
  assert.match(config, /line vty 0 4\n login local\n transport input ssh/);
  assert.match(r1(["enable", ...CFG, "banner motd ##"]).out, /provide a banner/);
});

test("backups go to the backup server only", () => {
  const start = r1(["enable"]).state;
  const scp = r1([BACKUP], start);
  assert.match(scp.out, /bytes copied/);
  assert.equal(scp.state.device!.backups.length, 1);
  assert.match(r1(["copy running-config scp://backup@203.0.113.5/x.txt"], start).out, /Timed out/);
  assert.match(r1(["copy running-config tftp://192.0.2.10/r1-confg.txt"], start).out, /bytes copied/);
  assert.match(r1(["copy startup-config scp://backup@192.0.2.10/r1-startup.txt"], start).out, /bytes copied/);
  assert.match(r1(["copy running-config usb:x"], start).out, /Invalid input/);
});

test("a learner completing the project", () => {
  assert.deepEqual(devDone(dev()), devProject.tasks.map((task) => task.id));
});

test("the common mistakes do not complete the tasks", () => {
  // Backing up after the changes, or over TFTP, is not a backup of what was found.
  const late = r1([...READ, ...CFG, ...BASELINE, BACKUP, "copy running-config startup-config", "show ip ssh"]).state;
  assert.ok(!devDone(late).includes("backup"));
  const tftp = r1([...READ, "copy running-config tftp://192.0.2.10/r1-confg.txt", ...CFG, ...BASELINE, "show ip ssh", "copy running-config startup-config"]).state;
  assert.ok(!devDone(tftp).includes("backup"));
  // Changes that are never saved are lost: startup does not match.
  const unsaved = r1([...READ, BACKUP, ...CFG, ...BASELINE, "show ip ssh"]).state;
  assert.ok(!devDone(unsaved).includes("save"));
  // Saving too early saves a half-finished configuration.
  const early = r1([...READ, BACKUP, ...CFG, "hostname R1", "end", "copy running-config startup-config", ...CFG, ...BASELINE.slice(1)]).state;
  assert.ok(!devDone(early).includes("save"));
  // Login on the VTY lines without a user, and Telnet left on, is not the SSH baseline.
  const noUser = r1([...READ, ...CFG, "hostname R1", "ip domain-name lab.example", "crypto key generate rsa modulus 2048", "ip ssh version 2", "line vty 0 4", "login local", "transport input ssh", "end", "show ip ssh"]).state;
  assert.ok(!devDone(noUser).includes("ssh"));
  const telnet = r1([...READ, ...CFG, "hostname R1", "ip domain-name lab.example", "crypto key generate rsa modulus 2048", "ip ssh version 2", "username admin secret x1", "line vty 0 4", "login local", "end"]).state;
  assert.ok(!devDone(telnet).includes("ssh"));
  // show ip ssh before SSH exists is not proof.
  assert.ok(!devDone(r1(["enable", "show ip ssh"]).state).includes("verify-ssh"));
  // Reading the startup configuration after saving it proves nothing about the difference.
  assert.ok(!devDone(r1(["enable", "show running-config"]).state).includes("read"));
});

test("the router lab survives a reload", () => {
  const state = dev();
  const restored = parseNetwork(serializeNetwork(state));
  assert.ok(restored);
  assert.deepEqual(restored, state);
  assert.equal(restored!.lab, "device");
  assert.deepEqual(devDone(restored!), devDone(state));
  assert.equal(parseNetwork(JSON.stringify({ ...state, device: null })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, device: { ...state.device, backups: "x" } })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, history: { sw1: [] } })), null);
});

test("the router project is registered and its tasks point at real lessons", () => {
  assert.equal(devProject.lab, "device");
  assert.equal(devProject.tasks.length, 10);
  for (const task of devProject.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(new Set(devProject.tasks.map((task) => task.id)).size, devProject.tasks.length);
  assert.equal(findNetworkProject("network-engineering", "network-device-fundamentals", "take-over-an-undocumented-router"), devProject);
});

// ---------------------------------------------------------------- module 15: deploy a new access switch

const swProject = networkProjects.find((item) => item.slug === "deploy-a-new-access-switch")!;
const swDone = (state: MachineState) => swProject.tasks.filter((task) => task.check(state)).map((task) => task.id);
const sw2 = (lines: string[], start: MachineState = createMachine("switch")) => run("sw2", lines, start);
const admin = (lines: string[], start: MachineState) => run("admin-pc", lines, start);
const SCONF = ["enable", "configure terminal"];
const IDENTITY = ["hostname SW2-FL2-01", "enable secret UseALongUniquePassphrase", "no ip domain-lookup", "banner motd #Authorized access only. Activity is logged.#"];
const MGMT_CFG = ["interface vlan 1", "ip address 192.168.1.2 255.255.255.0", "no shutdown", "exit", "ip default-gateway 192.168.1.1"];
const SSH_CFG = ["ip domain-name lab.example", "crypto key generate rsa modulus 2048", "ip ssh version 2", "username netadmin secret AnotherLongPassphrase", "line vty 0 15", "login local", "transport input ssh", "exit"];
const PORTS_CFG = [
  "interface range gigabitethernet 0/1 - 20",
  "switchport mode access",
  "switchport access vlan 10",
  "exit",
  "interface gigabitethernet 0/24",
  "description uplink to CORE-1",
  "exit",
  "interface range gigabitethernet 0/21 - 23",
  "description unused",
  "shutdown",
  "end",
];
const RECOVER = ["show logging", "configure terminal", "interface gigabitethernet 0/9", "shutdown", "no shutdown", "end", "show interfaces gigabitethernet 0/5", "clear counters", "show interfaces gigabitethernet 0/5"];
const SW_ALL = [...SCONF, ...IDENTITY, ...MGMT_CFG, ...SSH_CFG, ...PORTS_CFG, "show version", ...RECOVER, "ping 192.168.1.1", "show interfaces status"];
const built = () => sw2(SW_ALL).state;
const finished = () => {
  const state = built();
  const tested = admin(["ssh netadmin@192.168.1.2"], state).state;
  return sw2(["copy running-config startup-config"], tested).state;
};

test("switch prompts follow the mode and the interface", () => {
  const fresh = createMachine("switch");
  assert.equal(prompt(fresh, "sw2"), "Switch>");
  assert.equal(prompt(sw2(["enable"]).state, "sw2"), "Switch#");
  assert.equal(prompt(sw2([...SCONF]).state, "sw2"), "Switch(config)#");
  assert.equal(prompt(sw2([...SCONF, "interface gi0/1"]).state, "sw2"), "Switch(config-if)#");
  assert.equal(prompt(sw2([...SCONF, "interface range gi0/1 - 4"]).state, "sw2"), "Switch(config-if-range)#");
  assert.equal(prompt(sw2([...SCONF, "line vty 0 15"]).state, "sw2"), "Switch(config-line)#");
  assert.equal(prompt(sw2([...SCONF, "hostname SW2-FL2-01", "end"]).state, "sw2"), "SW2-FL2-01#");
  assert.equal(prompt(createMachine("switch"), "admin-pc"), "PS C:\\Users\\dana>");
  assert.match(sw2(["show running-config"]).out, /Invalid input detected/, "needs privileged mode");
  assert.match(sw2(["configure terminal"]).out, /Invalid input detected/);
  assert.equal(sw2(["enable", "show"]).out, "% Incomplete command.\n");
  assert.match(sw2(["enable", "sh run | flarp x"]).out, /Invalid input/);
});

test("nothing is done at the start", () => {
  assert.deepEqual(swDone(createMachine("switch")), []);
});

test("the factory switch has no name, secrets, address or SSH, and Gi0/9 is err-disabled", () => {
  const config = sw2(["enable", "show running-config"]).out;
  assert.match(config, /hostname Switch\n/);
  assert.doesNotMatch(config, /enable secret|username|banner/);
  assert.match(config, /interface Vlan1\n no ip address\n shutdown/);
  assert.match(config, /line vty 0 4\n login\n!?\s*line vty 5 15|line vty 0 4\n login\nline vty 5 15\n login/);
  assert.match(sw2(["enable", "show ip ssh"]).out, /SSH Disabled/);
  const status = sw2(["enable", "show interfaces status"]).out;
  assert.match(status, /Gi0\/9\s+err-disabled/);
  assert.match(status, /Gi0\/1\s+connected\s+1\s+a-full\s+a-1000/);
  assert.match(status, /Gi0\/13\s+notconnect/);
  assert.match(status, /Gi0\/24\s+connected/);
  assert.match(sw2(["en", "sh ip int br"]).out, /Vlan1\s+unassigned\s+YES unset\s+administratively down\s+down/);
  assert.match(sw2(["en", "show version"]).out, /System serial number\s+: FOC2451X0AB/);
});

test("changes hit the running configuration at once and the startup configuration only when saved", () => {
  const changed = sw2([...SCONF, "hostname SW2-FL2-01", "end"]).state;
  assert.match(sw2(["show running-config"], changed).out, /hostname SW2-FL2-01/);
  assert.match(sw2(["show startup-config"], changed).out, /hostname Switch/);
  const saved = sw2(["copy running-config startup-config"], changed);
  assert.match(saved.out, /\[OK\]/);
  assert.match(sw2(["show startup-config"], saved.state).out, /hostname SW2-FL2-01/);
  assert.match(sw2(["write memory"], changed).state.sw!.startup.hostname, /SW2-FL2-01/);
  assert.match(sw2(["end"], sw2([...SCONF]).state).out, /%SYS-5-CONFIG_I/);
});

test("output filters on show commands", () => {
  const state = sw2(["enable"]).state;
  assert.equal(sw2(["show running-config | include hostname"], state).out, "hostname Switch\n");
  assert.match(sw2(["show running-config | section line vty"], state).out, /^line vty 0 4\n login/);
  assert.match(sw2(["show running-config | begin interface"], state).out, /^interface GigabitEthernet0\/1\n/);
  assert.equal(sw2(["show running-config | include nothinglikethis"], state).out, "");
});

test("a management address needs the SVI brought up before anything answers", () => {
  const addressed = sw2([...SCONF, ...IDENTITY, "interface vlan 1", "ip address 192.168.1.2 255.255.255.0", "end"]).state;
  assert.match(sw2(["show ip interface brief"], addressed).out, /Vlan1\s+192\.168\.1\.2\s+YES manual\s+administratively down\s+down/);
  assert.match(sw2(["ping 192.168.1.1"], addressed).out, /Success rate is 0 percent/);
  assert.match(admin(["ping 192.168.1.2"], addressed).out, /Request timed out/);
  const noShut = sw2([...SCONF, "interface vlan 1", "no shutdown"], addressed);
  assert.match(noShut.out, /%LINEPROTO-5-UPDOWN: Line protocol on Interface Vlan1, changed state to up/);
  const up = sw2(["end"], noShut.state);
  assert.match(sw2(["show ip interface brief"], up.state).out, /Vlan1\s+192\.168\.1\.2\s+YES manual\s+up\s+up/);
  // First ping loses a packet to ARP, the next ones do not.
  const first = sw2(["ping 192.168.1.1"], up.state);
  assert.match(first.out, /\.!!!!\nSuccess rate is 80 percent/);
  assert.match(sw2(["ping 192.168.1.1"], first.state).out, /!!!!!\nSuccess rate is 100 percent/);
  // A server in another subnet answers only when the switch has a default gateway.
  assert.match(sw2(["ping 10.20.10.10"], up.state).out, /Success rate is 0 percent/);
  const routed = sw2([...SCONF, "ip default-gateway 192.168.1.1", "end", "ping 10.20.10.10"], up.state);
  assert.match(routed.out, /Success rate is 80 percent/);
  assert.match(sw2(["ping 192.168.1.1 extra"], up.state).out, /Invalid input/);
  assert.match(sw2(["ping 10.99.99.99"], up.state).out, /0 percent/);
});

test("SSH needs a hostname, a domain name and keys, and a 512-bit key cannot do version 2", () => {
  const start = sw2(SCONF).state;
  assert.match(sw2(["crypto key generate rsa modulus 2048"], start).out, /define a hostname other than Switch/);
  const named = sw2(["hostname SW2-FL2-01", "crypto key generate rsa modulus 2048"], start);
  assert.match(named.out, /define a domain-name first/);
  assert.equal(named.state.sw!.running.keyBits, 0);
  const ok = sw2(["ip domain-name lab.example", "crypto key generate rsa modulus 2048"], named.state);
  assert.match(ok.out, /The name for the keys will be: SW2-FL2-01\.lab\.example/);
  assert.match(ok.out, /%SSH-5-ENABLED: SSH 1\.99 has been enabled/);
  assert.equal(ok.state.sw!.running.keyBits, 2048);
  assert.match(sw2(["end", "show ip ssh"], ok.state).out, /SSH Enabled - version 1\.99/);
  assert.match(sw2(["ip ssh version 2", "end", "show ip ssh"], ok.state).out, /SSH Enabled - version 2\.0/);
  const weak = sw2(["ip domain-name lab.example", "hostname SW2-FL2-01", "crypto key generate rsa", "ip ssh version 2"], start);
  assert.equal(weak.state.sw!.running.keyBits, 512);
  assert.match(weak.out, /at least 768 bits/);
  assert.equal(weak.state.sw!.running.sshV2, false);
  assert.match(sw2(["crypto key generate rsa modulus 100"], ok.state).out, /Invalid modulus size/);
  assert.equal(sw2(["crypto key zeroize rsa"], ok.state).state.sw!.running.keyBits, 0);
});

test("SSH from ADMIN-PC follows the switch configuration", () => {
  const base = sw2([...SCONF, ...IDENTITY, ...MGMT_CFG, "end"]).state;
  // Nothing configured for SSH yet: refused, and Telnet works but has no password.
  assert.match(admin(["ssh netadmin@192.168.1.2"], base).out, /Connection refused/);
  assert.match(admin(["telnet 192.168.1.2"], base).out, /Password required, but none set/);
  const keyed = sw2([...SCONF, "ip domain-name lab.example", "crypto key generate rsa modulus 2048", "ip ssh version 2", "end"], base).state;
  assert.match(admin(["ssh netadmin@192.168.1.2"], keyed).out, /Password required, but none set/);
  // Local login but no such user.
  const local = sw2([...SCONF, "username netadmin secret AnotherLongPassphrase", "line vty 0 15", "login local", "transport input ssh", "end"], keyed).state;
  assert.match(admin(["ssh nobody@192.168.1.2"], local).out, /Permission denied/);
  const good = admin(["ssh netadmin@192.168.1.2"], local);
  assert.match(good.out, /Authorized access only/);
  assert.match(good.out, /SW2-FL2-01>/);
  assert.ok(good.state.sw!.checks.includes("ssh:ok"));
  // transport input ssh blocks Telnet; the default allows it.
  assert.match(admin(["telnet 192.168.1.2"], local).out, /Connect failed/);
  assert.match(admin(["telnet 192.168.1.2"], sw2([...SCONF, "line vty 0 15", "transport input all", "end"], local).state).out, /clear text/);
  // Telnet-only lines refuse SSH.
  const telnetOnly = sw2([...SCONF, "line vty 0 15", "transport input telnet", "end"], local).state;
  assert.match(admin(["ssh netadmin@192.168.1.2"], telnetOnly).out, /Connection refused/);
  // A shut-down SVI is unreachable.
  const down = sw2([...SCONF, "interface vlan 1", "shutdown", "end"], local).state;
  assert.match(admin(["ssh netadmin@192.168.1.2"], down).out, /timed out/);
  assert.match(admin(["ssh 192.168.1.9"], local).out, /timed out/);
  assert.match(admin(["ssh"], local).out, /usage/);
  assert.match(admin(["ipconfig"], local).out, /192\.168\.1\.50/);
  assert.match(admin(["ping 192.168.1.2"], local).out, /Reply from 192\.168\.1\.2/);
  assert.match(admin(["ping 192.168.1.2"], down).out, /Request timed out/);
  assert.match(admin(["nope"], local).out, /not recognized/);
  assert.equal(admin(["hostname"], local).out, "ADMIN-PC\n");
});

test("interface range, descriptions and access VLANs", () => {
  const after = sw2([...SCONF, ...PORTS_CFG]);
  const status = sw2(["show interfaces status"], after.state).out;
  assert.match(status, /Gi0\/1\s+connected\s+10\s+a-full/);
  assert.match(status, /Gi0\/20\s+notconnect\s+10/);
  assert.match(status, /Gi0\/24\s+uplink to CORE-1\s+connected\s+1\s/);
  assert.match(status, /Gi0\/21\s+unused\s+disabled/);
  assert.match(sw2(["show running-config interface gi0/1"], after.state).out, /interface GigabitEthernet0\/1\n switchport access vlan 10\n switchport mode access/);
  assert.match(sw2(["show running-config | section interface GigabitEthernet0/22"], after.state).out, / description unused\n shutdown/);
  // The first assignment creates the VLAN, the second does not.
  assert.match(sw2([...SCONF, "interface range gigabitethernet 0/1 - 2", "switchport access vlan 10"]).out, /Creating vlan 10/);
  assert.equal(sw2([...SCONF, "interface gi0/1", "switchport access vlan 10", "interface gi0/2", "switchport access vlan 10"]).out, "");
  // Wrong ranges are refused, other spellings work.
  assert.match(sw2([...SCONF, "interface range gigabitethernet 0/1 - 40"]).out, /rejected/);
  assert.match(sw2([...SCONF, "interface range fastethernet 0/1 - 4"]).out, /Invalid input/);
  assert.match(sw2([...SCONF, "interface gigabitethernet 0/60"]).out, /Invalid input/);
  assert.equal(prompt(sw2([...SCONF, "interface range gi0/1 - 4 , gi0/10"]).state, "sw2"), "Switch(config-if-range)#");
  assert.equal(sw2([...SCONF, "interface range gi0/1 - 4 , gi0/10"]).state.switchSession.iface, "range:GigabitEthernet0/1,GigabitEthernet0/2,GigabitEthernet0/3,GigabitEthernet0/4,GigabitEthernet0/10");
  // Port commands do not work on an SVI or a VTY line, and the reverse.
  assert.match(sw2([...SCONF, "interface vlan 1", "switchport mode access"]).out, /Invalid input/);
  assert.match(sw2([...SCONF, "interface gi0/1", "ip address 10.0.0.1 255.255.255.0"]).out, /Invalid input/);
  assert.match(sw2([...SCONF, "line vty 0 15", "switchport mode access"]).out, /Invalid input/);
  assert.match(sw2([...SCONF, "interface gi0/1", "login local"]).out, /Invalid input/);
  assert.match(sw2([...SCONF, "line vty 0 20"]).out, /Invalid input/);
  assert.match(sw2([...SCONF, "interface gi0/1", "ip address 10.0.0.1 255.0.255.0"]).out, /Invalid input/);
  // Hard-coded speed and duplex show up, auto-negotiation shows an a- prefix.
  const forced = sw2([...SCONF, "interface gi0/2", "speed 100", "duplex full", "end", "show interfaces status"]).out;
  assert.match(forced, /Gi0\/2\s+connected\s+1\s+full\s+100/);
  assert.match(sw2([...SCONF, "interface gi0/2", "no description", "end", "show running-config interface gi0/2"]).out, /interface GigabitEthernet0\/2\n!/);
});

test("an err-disabled port needs shutdown then no shutdown, and the log says why", () => {
  const log = sw2(["enable", "show logging"]).out;
  assert.match(log, /%PM-4-ERR_DISABLE: link-flap error detected on Gi0\/9/);
  assert.match(sw2(["en", "show interfaces gi0/9"]).out, /down, line protocol is down \(err-disabled\)/);
  // no shutdown alone does nothing.
  const blindNo = sw2([...SCONF, "interface gi0/9", "no shutdown", "end", "show interfaces status"]);
  assert.match(blindNo.out, /Gi0\/9\s+err-disabled/);
  // shutdown, no shutdown without reading the log works but is not an informed fix.
  const blind = sw2([...SCONF, "interface gi0/9", "shutdown", "no shutdown", "end"]);
  assert.match(sw2(["show interfaces status"], blind.state).out, /Gi0\/9\s+connected/);
  assert.ok(!swDone(blind.state).includes("recover"));
  assert.ok(blind.state.sw!.checks.includes("recovered:blind"));
  const informed = sw2(["show logging", ...SCONF, "interface gi0/9", "shutdown", "no shutdown", "end", "show logging"]);
  assert.ok(swDone(informed.state).includes("recover"));
  assert.match(informed.out, /%LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0\/9, changed state to up/);
  // Leaving it shut down is not a recovery.
  const left = sw2(["show logging", ...SCONF, "interface gi0/9", "shutdown", "end"]);
  assert.ok(!swDone(left.state).includes("recover"));
  assert.match(sw2(["show interfaces status"], left.state).out, /Gi0\/9\s+disabled/);
});

test("error counters: read, clear, then look again", () => {
  const first = sw2(["en", "show interfaces gigabitethernet0/5"]);
  assert.match(first.out, /12 runts, 0 giants/);
  assert.match(first.out, /226 input errors, 214 CRC/);
  assert.match(sw2(["en", "show interfaces counters errors"]).out, /Gi0\/5\s+0\s+214\s+0\s+214\s+12\s+0/);
  const cleared = sw2(["clear counters"], first.state);
  assert.match(cleared.out, /%CLEAR-5-COUNTERS: Clear counter on all interfaces by console/);
  assert.ok(!swDone(cleared.state).includes("counters"), "clearing alone does not prove the errors stopped");
  const again = sw2(["show interfaces gigabitethernet 0/5"], cleared.state);
  assert.match(again.out, /0 runts, 0 giants/);
  assert.match(again.out, /0 input errors, 0 CRC/);
  assert.ok(swDone(again.state).includes("counters"));
  // Clearing without reading first, or reading the wrong port, does not count.
  const skip = sw2(["en", "clear counters", "show interfaces gi0/5"]);
  assert.ok(!swDone(skip.state).includes("counters"));
  const other = sw2(["en", "show interfaces gi0/5", "clear counters gi0/1", "show interfaces gi0/1"]);
  assert.ok(!swDone(other.state).includes("counters"));
  assert.match(sw2(["en", "clear counters gigabitethernet0/5"]).out, /this interface \[GigabitEthernet0\/5\]/);
});

test("a learner completing the project", () => {
  assert.deepEqual(swDone(finished()), swProject.tasks.map((task) => task.id));
});

test("the common mistakes do not complete the tasks", () => {
  const SSH_BASE = ["hostname SW2-FL2-01", "ip domain-name lab.example", "crypto key generate rsa modulus 2048", "ip ssh version 2", "username netadmin secret x1"];
  // enable password is not an enable secret; leaving domain lookup on is not the baseline.
  assert.ok(!swDone(sw2([...SCONF, "hostname SW2-FL2-01", "enable password weak", "no ip domain-lookup", "banner motd #hi#", "end"]).state).includes("identity"));
  assert.ok(!swDone(sw2([...SCONF, "hostname SW2-FL2-01", "enable secret x", "banner motd #hi#", "end"]).state).includes("identity"));
  assert.ok(!swDone(sw2([...SCONF, "hostname SW2", "enable secret x", "no ip domain-lookup", "banner motd #hi#", "end"]).state).includes("identity"));
  assert.ok(swDone(sw2([...SCONF, ...IDENTITY, "end"]).state).includes("identity"));
  // Forgetting no shutdown on the SVI, or the wrong mask or gateway.
  assert.ok(!swDone(sw2([...SCONF, "interface vlan 1", "ip address 192.168.1.2 255.255.255.0", "exit", "ip default-gateway 192.168.1.1"]).state).includes("mgmt"));
  assert.ok(!swDone(sw2([...SCONF, "interface vlan 1", "ip address 192.168.1.2 255.255.0.0", "no shutdown", "exit", "ip default-gateway 192.168.1.1"]).state).includes("mgmt"));
  assert.ok(!swDone(sw2([...SCONF, "interface vlan 1", "ip address 192.168.1.2 255.255.255.0", "no shutdown", "exit"]).state).includes("mgmt"));
  assert.ok(swDone(sw2([...SCONF, ...MGMT_CFG]).state).includes("mgmt"));
  // SSH: a short key, no version 2, no user, VTY lines left on Telnet or only 0 to 4.
  assert.ok(!swDone(sw2([...SCONF, ...SSH_BASE.map((line) => line.replace("2048", "1024")), "line vty 0 15", "login local", "transport input ssh"]).state).includes("ssh"));
  assert.ok(!swDone(sw2([...SCONF, ...SSH_BASE.filter((line) => !line.includes("version 2")), "line vty 0 15", "login local", "transport input ssh"]).state).includes("ssh"));
  assert.ok(!swDone(sw2([...SCONF, ...SSH_BASE.filter((line) => !line.startsWith("username")), "line vty 0 15", "login local", "transport input ssh"]).state).includes("ssh"));
  assert.ok(!swDone(sw2([...SCONF, ...SSH_BASE, "line vty 0 15", "login local"]).state).includes("ssh"), "default transport input allows Telnet");
  assert.ok(!swDone(sw2([...SCONF, ...SSH_BASE, "line vty 0 4", "login local", "transport input ssh"]).state).includes("ssh"), "lines 5 to 15 left alone");
  assert.ok(!swDone(sw2([...SCONF, ...SSH_BASE, "username other password plain", "line vty 0 15", "transport input ssh"]).state).includes("ssh"), "login local is missing");
  assert.ok(swDone(sw2([...SCONF, ...SSH_BASE, "line vty 0 15", "login local", "transport input ssh"]).state).includes("ssh"));
  assert.ok(swDone(sw2([...SCONF, ...SSH_BASE, "line vty 0 4", "login local", "transport input ssh", "line vty 5 15", "login local", "transport input ssh"]).state).includes("ssh"));
  // Ports: wrong range, forgotten VLAN, unused ports left up, uplink described as something else.
  const range = (spec: string, extra: string[]) => sw2([...SCONF, `interface range ${spec}`, ...extra, "end"]).state;
  assert.ok(!swDone(range("gigabitethernet 0/1 - 19", ["switchport mode access", "switchport access vlan 10"])).includes("access-ports"));
  assert.ok(!swDone(range("gigabitethernet 0/1 - 20", ["switchport mode access"])).includes("access-ports"));
  assert.ok(!swDone(range("gigabitethernet 0/1 - 20", ["switchport access vlan 10"])).includes("access-ports"), "mode left on dynamic");
  assert.ok(!swDone(range("gigabitethernet 0/1 - 20", ["switchport mode access", "switchport access vlan 10", "shutdown"])).includes("access-ports"));
  assert.ok(swDone(range("gigabitethernet 0/1 - 20", ["switchport mode access", "switchport access vlan 10"])).includes("access-ports"));
  assert.ok(!swDone(sw2([...SCONF, ...PORTS_CFG.slice(0, 7), "end"]).state).includes("descriptions"));
  assert.ok(!swDone(sw2([...SCONF, "interface gi0/24", "description to the core", "exit", "interface range gi0/21 - 23", "description unused", "shutdown", "end"]).state).includes("descriptions"));
  assert.ok(!swDone(sw2([...SCONF, "interface gi0/24", "description uplink to CORE-1", "exit", "interface range gi0/21 - 23", "shutdown", "end"]).state).includes("descriptions"), "unused ports need a description");
  assert.ok(!swDone(sw2([...SCONF, "interface gi0/24", "description uplink to CORE-1", "exit", "interface range gi0/21 - 23", "description unused", "end"]).state).includes("descriptions"), "unused ports must be shut down");
  assert.ok(swDone(sw2([...SCONF, ...PORTS_CFG]).state).includes("descriptions"));
  // Evidence tasks need the work behind them.
  assert.ok(!swDone(sw2(["en", "ping 192.168.1.1"]).state).includes("ping"));
  assert.ok(!swDone(sw2(["en", "show interfaces status"]).state).includes("status"), "ports are not configured yet");
  assert.ok(swDone(sw2(["show interfaces status"], sw2([...SCONF, ...PORTS_CFG]).state).state).includes("status"));
  assert.ok(!swDone(admin(["ssh netadmin@192.168.1.2"], sw2([...SCONF, ...IDENTITY, ...MGMT_CFG, "end"]).state).state).includes("ssh-test"));
  // Saving before the work is finished saves a half-finished configuration.
  const early = sw2([...SCONF, ...IDENTITY, "end", "copy running-config startup-config", ...SCONF, ...MGMT_CFG, ...SSH_CFG, ...PORTS_CFG]).state;
  assert.ok(!swDone(early).includes("save"));
  const unsaved = built();
  assert.ok(!swDone(unsaved).includes("save"));
  assert.ok(swChecks.differs(unsaved));
  const half = sw2(["copy running-config startup-config"], sw2([...SCONF, ...IDENTITY, "end"]).state).state;
  assert.ok(!swDone(half).includes("save"), "saving a half-finished configuration is not done");
  // A change after saving leaves the saved copy behind.
  const after = sw2([...SCONF, "hostname OTHER", "end"], finished()).state;
  assert.ok(!swDone(after).includes("save"));
});

test("the switch lab survives a reload", () => {
  const state = finished();
  const restored = parseNetwork(serializeNetwork(state));
  assert.ok(restored);
  assert.deepEqual(restored, state);
  assert.equal(restored!.lab, "switch");
  assert.deepEqual(swDone(restored!), swDone(state));
  assert.equal(parseNetwork(JSON.stringify({ ...state, sw: null })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, sw: { ...state.sw, vlans: "x" } })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, sw: { ...state.sw, running: { ...state.sw!.running, vty: [] } } })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, history: { sw2: [] } })), null);
  // A half-done lab restores too, still in the middle of the configuration.
  const middle = sw2([...SCONF, "interface range gi0/1 - 3", "switchport mode access"]).state;
  const back = parseNetwork(serializeNetwork(middle))!;
  assert.equal(back.switchSession.iface, middle.switchSession.iface);
  assert.equal(prompt(back, "sw2"), "Switch(config-if-range)#");
});

test("clock set and show clock", () => {
  assert.match(sw2(["en", "show clock"]).out, /^\*16:5\d:\d\d\.000 UTC Thu Dec 17 2026\n$/);
  const set = sw2(["en", "clock set 14:30:00 15 December 2026", "show clock"]);
  assert.match(set.out, /^14:30:\d\d\.000 UTC Tue Dec 15 2026\n$/);
  assert.match(sw2(["en", "clock set 14:30:00 15 Flarp 2026"]).out, /Invalid input/);
  assert.match(sw2(["en", "show clock"]).out, /Dec 17 2026/);
  assert.match(sw2(["show logging"], sw2(["en", "show logging"]).state).out, /Log Buffer/);
});

test("the switch project is registered and its tasks point at real lessons", () => {
  assert.equal(swProject.lab, "switch");
  assert.equal(swProject.tasks.length, 12);
  for (const task of swProject.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(new Set(swProject.tasks.map((task) => task.id)).size, swProject.tasks.length);
  assert.equal(findNetworkProject("network-engineering", "switch-configuration", "deploy-a-new-access-switch"), swProject);
  assert.equal(findNetworkProject("network-engineering", "vlans", "deploy-a-new-access-switch"), null);
});

console.log(`Network simulator: ${passed} tests passed.`);
import "./builder/run-apps-tests";
