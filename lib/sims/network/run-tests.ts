import assert from "node:assert/strict";
import { ADDRESS_DEVICES, broadcastOf, evaluate, parseIp, prefixOf, setAddress } from "./addressing";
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

// ---------------------------------------------------------------- module 14: the inherited router

import { FLASH_FREE, IOS_VERSION, MODEL, configText, initialRunning, setRecord } from "./router";

const routerProject = networkProjects.find((item) => item.slug === "take-over-an-undocumented-router")!;
const r1 = (lines: string[], start: MachineState = createMachine("router")) => run("r1", lines, start);
const routerDone = (state: MachineState) => routerProject.tasks.filter((task) => task.check(state)).map((task) => task.id);
const ALL = routerProject.tasks.map((task) => task.id);
const BACKUP = "copy running-config scp://backup@192.0.2.10/r1-confg.txt";
const BASELINE = [
  "configure terminal",
  "hostname R1",
  "enable secret Use-A-Strong-Secret-1",
  "no enable password",
  "username admin secret Use-A-Strong-Secret-2",
  "ip domain-name lab.example",
  "crypto key generate rsa modulus 2048",
  "ip ssh version 2",
  "line console 0",
  "login local",
  "exit",
  "line vty 0 4",
  "login local",
  "transport input ssh",
  "exit",
  "banner motd #Authorized access only#",
  "end",
];
const READ = ["enable", "show version", "show ip interface brief", "show running-config", "show startup-config", "dir flash:"];
const withRecord = (state: MachineState) => {
  let router = state.router!;
  router = setRecord(router, "model", MODEL);
  router = setRecord(router, "version", IOS_VERSION);
  router = setRecord(router, "flashFree", FLASH_FREE.toLocaleString("en-US"));
  return { ...state, router };
};

test("the router lab starts in user mode with the previous administrator's mess", () => {
  const state = createMachine("router");
  assert.equal(state.lab, "router");
  assert.equal(prompt(state, "r1"), "Router>");
  assert.deepEqual(routerDone(state), []);
  assert.ok(state.router!.startup, "the router has a saved configuration");
  assert.notEqual(configText(state.router!.startup!), configText(state.router!.running), "something was changed and never saved");
});

test("router modes follow the IOS prompts", () => {
  assert.equal(prompt(r1(["enable"]).state, "r1"), "Router#");
  assert.equal(prompt(r1(["enable", "configure terminal"]).state, "r1"), "Router(config)#");
  assert.equal(prompt(r1(["enable", "conf t", "interface gi0/0"]).state, "r1"), "Router(config-if)#");
  assert.equal(prompt(r1(["enable", "conf t", "line vty 0 4"]).state, "r1"), "Router(config-line)#");
  assert.equal(prompt(r1(["enable", "conf t", "line vty 0 4", "exit"]).state, "r1"), "Router(config)#");
  assert.equal(prompt(r1(["enable", "conf t", "line vty 0 4", "end"]).state, "r1"), "Router#");
  assert.equal(prompt(r1(["enable", "conf t", "hostname R9"]).state, "r1"), "R9(config)#", "the prompt takes the new hostname");
  assert.equal(prompt(r1(["enable", "conf t", "interface gi0/0", "hostname R9"]).state, "r1"), "R9(config)#", "a global command from a sub-mode returns to global configuration");
  assert.equal(prompt(r1(["enable", "disable"]).state, "r1"), "Router>");
});

test("commands are checked against the mode", () => {
  assert.match(r1(["show running-config"]).out, /Invalid input detected/, "user mode cannot show the configuration");
  assert.match(r1(["configure terminal"]).out, /Invalid input detected/, "configure needs enable");
  assert.match(r1(["enable", "hostname R1"]).out, /Invalid input detected/, "hostname is a configuration command");
  assert.match(r1(["enable", "conf t", "show version"]).out, /Invalid input detected/, "show is not a configuration command here");
  assert.match(r1(["enable", "conf t", "login"]).out, /Invalid input detected/, "login belongs to line mode");
  assert.equal(r1(["enable", "show"]).out, "% Incomplete command.\n");
  assert.match(r1(["enable", "show flarp"]).out, /\^\n% Invalid input detected/);
  assert.match(r1(["enable", "conf t", "interface gi0/5"]).out, /Invalid input detected/);
});

test("abbreviations work and are logged in full", () => {
  const result = r1(["en", "sh ver", "sh ip int br", "sh run", "sh start"]);
  assert.equal(result.code, 0);
  assert.deepEqual(
    result.state.log.map((entry) => entry.line),
    ["enable", "show version", "show ip interface brief", "show running-config", "show startup-config"],
  );
  assert.equal(r1(["enable", "copy run start"]).state.log.at(-1)?.line, "copy running-config startup-config");
});

test("show commands report the device", () => {
  assert.match(r1(["show version"]).out, new RegExp(`Version ${IOS_VERSION.replace(/[()]/g, "\\$&")}`));
  assert.match(r1(["show version"]).out, /Configuration register is 0x2102/);
  assert.match(r1(["show ip interface brief"]).out, /GigabitEthernet0\/0\s+10\.20\.0\.2\s+YES NVRAM\s+up\s+up/);
  const running = r1(["enable", "show running-config"]).out;
  assert.match(running, /hostname Router/);
  assert.match(running, /description LAN uplink/, "the unsaved change is in the running configuration");
  assert.match(running, /enable password cisco/);
  assert.ok(!/description LAN uplink/.test(r1(["enable", "show startup-config"]).out), "and not in the saved one");
  assert.match(r1(["enable", "dir flash:"]).out, new RegExp(`${FLASH_FREE} bytes free`));
});

test("section filters show only the matching block", () => {
  const out = r1(["enable", "show running-config | section line vty"]).out;
  assert.match(out, /^line vty 0 4/);
  assert.match(out, /password cisco/);
  assert.ok(!/hostname/.test(out) && !/line con 0/.test(out));
  assert.match(r1(["enable", "show running-config | include hostname"]).out, /^hostname Router\n$/);
});

test("a configuration change is live at once but only the save keeps it", () => {
  let state = r1(["enable", "conf t", "hostname R1", "end"]).state;
  assert.match(r1(["show running-config"], state).out, /hostname R1/);
  assert.match(r1(["show startup-config"], state).out, /hostname Router/, "not saved yet");
  const saved = r1(["copy running-config startup-config"], state);
  assert.match(saved.out, /Building configuration\.\.\.\n\[OK\]/);
  assert.match(r1(["show startup-config"], saved.state).out, /hostname R1/);
  state = r1(["enable", "conf t", "hostname R2", "end", "write memory"]).state;
  assert.match(r1(["show startup-config"], state).out, /hostname R2/);
});

test("RSA keys need a hostname and a domain name, and SSH version 2 needs keys", () => {
  const start = r1(["enable", "conf t"]).state;
  assert.match(r1(["crypto key generate rsa modulus 2048"], start).out, /define a hostname other than Router/);
  const named = r1(["hostname R1", "crypto key generate rsa modulus 2048"], start);
  assert.match(named.out, /define a domain-name first/);
  assert.equal(named.code, 1);
  assert.match(r1(["ip domain-name lab.example", "ip ssh version 2"], named.state).out, /create RSA keys/);
  const keyed = r1(["ip domain-name lab.example", "crypto key generate rsa modulus 2048"], named.state);
  assert.match(keyed.out, /The name for the keys will be: R1\.lab\.example/);
  assert.equal(keyed.code, 0);
  assert.equal(r1(["ip ssh version 2"], keyed.state).code, 0);
  const ssh = r1(["end", "show ip ssh"], r1(["ip ssh version 2"], keyed.state).state);
  assert.match(ssh.out, /SSH Enabled - version 2\.0/);
  assert.match(r1(["enable", "show ip ssh"]).out, /SSH Disabled/);
});

test("secrets are stored hashed and never shown", () => {
  const state = r1(["enable", "conf t", "enable secret Hunter2-Placeholder", "username admin secret Another-Placeholder", "end"]).state;
  const shown = r1(["show running-config"], state).out;
  assert.ok(!/Hunter2-Placeholder|Another-Placeholder/.test(shown));
  assert.match(shown, /enable secret 9 /);
  assert.match(shown, /username admin secret 9 /);
  assert.ok(!JSON.stringify(state).includes("Hunter2-Placeholder"), "the clear text is not kept");
  assert.ok(!state.log.some((entry) => /Hunter2|Another/.test(entry.line)), "or logged");
});

test("backups copy the configuration to the backup server only", () => {
  const good = r1(["enable", BACKUP]);
  assert.equal(good.code, 0);
  assert.match(good.out, /bytes copied/);
  assert.equal(good.state.router!.backups.length, 1);
  assert.equal(good.state.router!.backups[0].protocol, "scp");
  const wrongHost = r1(["enable", "copy running-config scp://backup@198.51.100.7/r1.txt"]);
  assert.equal(wrongHost.code, 1);
  assert.match(wrongHost.out, /Timed out/);
  assert.equal(wrongHost.state.router!.backups.length, 0);
  assert.match(r1(["copy running-config scp://backup@192.0.2.10/r1-confg.txt"]).out, /Invalid input/, "copy needs privileged mode");
  assert.equal(r1(["enable", "copy running-config tftp://192.0.2.10/r1-confg.txt"]).state.router!.backups[0].protocol, "tftp");
});

test("a learner completing the project", () => {
  let state = r1(["enable", "show version", "show ip interface brief", "show running-config", "show startup-config", BACKUP, ...BASELINE]).state;
  assert.deepEqual(routerDone(state), ["read", "compare", "backup", "secret", "hostname", "ssh", "login", "banner"]);
  state = r1(["enable", "copy running-config startup-config", "dir flash:"], state).state;
  assert.ok(!routerDone(state).includes("firmware"), "the device record is still empty");
  state = withRecord(state);
  assert.deepEqual(routerDone(state), ALL);
  assert.equal(prompt(state, "r1"), "R1#");
});

test("the common mistakes do not count", () => {
  const read = ["enable", "show version", "show ip interface brief", "show running-config", "show startup-config"];
  // Backing up after the changes is a backup of the wrong thing.
  const late = r1([...read, ...BASELINE, BACKUP]).state;
  assert.ok(!routerDone(late).includes("backup"));
  // Backing up with TFTP is not an encrypted method.
  assert.ok(!routerDone(r1([...read, "copy running-config tftp://192.0.2.10/r1-confg.txt"]).state).includes("backup"));
  // Backing up to a server that is not there.
  assert.ok(!routerDone(r1([...read, "copy running-config scp://backup@198.51.100.7/r1-confg.txt"]).state).includes("backup"));
  // Leaving the weak enable password.
  assert.ok(!routerDone(r1(["enable", "conf t", "enable secret Placeholder-1"]).state).includes("secret"));
  // `login local` on the VTY lines with no user created would lock everyone out.
  const lockout = r1(["enable", "conf t", "line console 0", "login local", "exit", "line vty 0 4", "login local", "transport input ssh", "end"]).state;
  assert.ok(!routerDone(lockout).includes("login"));
  // Telnet still allowed on the VTY lines.
  const telnet = r1(["enable", "conf t", "username admin secret Placeholder-2", "line console 0", "login local", "exit", "line vty 0 4", "login local", "end"]).state;
  assert.ok(!routerDone(telnet).includes("login"));
  // Changing the router and never saving it.
  const unsaved = r1([...read, BACKUP, ...BASELINE]).state;
  assert.ok(!routerDone(unsaved).includes("save"));
  // Saving a half-finished configuration is not the baseline.
  const partial = r1(["enable", "conf t", "hostname R1", "end", "copy running-config startup-config"]).state;
  assert.ok(!routerDone(partial).includes("save"));
  // Saving, then changing again, leaves the two configurations different.
  const drift = r1(["copy running-config startup-config", "conf t", "banner motd #changed again#", "end"], r1([...read, BACKUP, ...BASELINE]).state).state;
  assert.ok(!routerDone(drift).includes("save"));
  // The record has to match what the router says.
  const wrong = setRecord(setRecord(r1(["enable", "show version", "dir flash:"]).state.router!, "model", "ISR4331"), "version", IOS_VERSION);
  assert.ok(!routerDone({ ...r1(["enable", "show version", "dir flash:"]).state, router: wrong }).includes("firmware"));
  // The record is not enough without having read the router.
  assert.ok(!routerDone(withRecord(createMachine("router"))).includes("firmware"));
  void READ;
});

test("the router lab survives a reload", () => {
  let state = r1(["enable", "show version", BACKUP, ...BASELINE, "copy running-config startup-config"]).state;
  state = withRecord(state);
  const restored = parseNetwork(serializeNetwork(state));
  assert.ok(restored);
  assert.deepEqual(restored, state);
  assert.equal(restored!.lab, "router");
  assert.deepEqual(routerDone(restored!), routerDone(state));
  assert.equal(parseNetwork(JSON.stringify({ ...state, router: undefined })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, router: { ...state.router, backups: null } })), null);
  assert.equal(parseNetwork(JSON.stringify({ ...state, history: { sw1: [] } })), null);
});

test("the router project is registered and its tasks point at real lessons", () => {
  assert.equal(routerProject.lab, "router");
  for (const task of routerProject.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(new Set(routerProject.tasks.map((task) => task.id)).size, routerProject.tasks.length);
  assert.ok(findNetworkProject("network-engineering", "network-device-fundamentals", "take-over-an-undocumented-router"));
  assert.equal(findNetworkProject("network-engineering", "switch-configuration", "take-over-an-undocumented-router"), null);
  assert.ok(configText(initialRunning()).length > 100);
});

console.log(`Network simulator: ${passed} tests passed.`);
