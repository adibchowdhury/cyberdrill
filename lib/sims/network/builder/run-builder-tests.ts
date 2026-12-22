import assert from "node:assert/strict";
import { addDevice, connect, createBuilder, disconnect, moveDevice, parseBuilder, removeDevice, renameDevice, runCommand, serializeBuilder, setHostAddress } from "./engine";
import { findBuilderProject } from "./projects";
import { builderProjects } from "./projects";
import { l2Peers, linkUp, pingResult } from "./sim";
import type { BuilderState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL builder: ${name}`);
    throw error;
  }
}

const project = builderProjects[0];
const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const find = (state: BuilderState, name: string) => state.devices.find((device) => device.name === name)!;
const ok = (result: ReturnType<typeof connect>) => {
  assert.equal(result.error, undefined);
  return result.state;
};
const cli = (state: BuilderState, id: string, lines: string[]) => {
  let current = state;
  let out = "";
  for (const line of lines) {
    const result = runCommand(current, id, line);
    current = result.state;
    out = result.output;
  }
  return { state: current, out };
};

/** The finished office: PC1 - SW1 - R1, addressed. */
function built(cable: "straight" | "crossover" = "straight") {
  let state = addDevice(addDevice(fresh(), "switch"), "pc");
  const sw = find(state, "SW1");
  const pc = find(state, "PC1");
  state = ok(connect(state, { device: pc.id, port: "Ethernet0" }, { device: sw.id, port: "FastEthernet0/1" }, cable));
  state = ok(connect(state, { device: sw.id, port: "FastEthernet0/2" }, { device: "r1", port: "GigabitEthernet0/0" }, "straight"));
  state = setHostAddress(state, pc.id, "10.1.1.50", "255.255.255.0", "10.1.1.1");
  return { state, pc, sw };
}

const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);

test("the project is registered and every task uses lessons 1 to 5", () => {
  assert.equal(findBuilderProject("network-engineering", "how-networks-work", "map-how-data-moves-in-an-office"), project);
  assert.equal(findBuilderProject("network-engineering", "how-networks-work", "nope"), null);
  assert.equal(findBuilderProject("linux-administration", "how-networks-work", "map-how-data-moves-in-an-office"), null);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(new Set(project.tasks.map((task) => task.id)).size, project.tasks.length);
});

test("a fresh ticket has no task done", () => {
  assert.deepEqual(done(fresh()), []);
});

test("adding devices names them and places them, removing keeps fixed devices", () => {
  let state = addDevice(addDevice(addDevice(fresh(), "pc"), "pc"), "switch");
  assert.deepEqual(state.devices.filter((d) => !d.fixed).map((d) => d.name), ["PC1", "PC2", "SW1"]);
  assert.equal(removeDevice(state, "r1"), state);
  const pc = find(state, "PC2");
  state = removeDevice(state, pc.id);
  assert.ok(!state.devices.some((d) => d.id === pc.id));
  state = renameDevice(state, find(state, "PC1").id, "MARTA-PC");
  assert.ok(find(state, "MARTA-PC"));
  assert.equal(renameDevice(state, find(state, "MARTA-PC").id, "R1"), state);
});

test("cables: one cable per port, existing ports only, removing a device removes its cables", () => {
  const { state, pc, sw } = built();
  assert.equal(connect(state, { device: pc.id, port: "Ethernet0" }, { device: sw.id, port: "FastEthernet0/3" }, "straight").error !== undefined, true);
  assert.equal(connect(state, { device: pc.id, port: "Ethernet9" }, { device: sw.id, port: "FastEthernet0/3" }, "straight").error !== undefined, true);
  assert.equal(connect(state, { device: sw.id, port: "FastEthernet0/3" }, { device: sw.id, port: "FastEthernet0/4" }, "straight").error !== undefined, true);
  const without = removeDevice(state, pc.id);
  assert.equal(without.cables.length, state.cables.length - 1);
  const cable = state.cables.find((c) => c.a.device === pc.id)!;
  assert.equal(disconnect(state, cable.id).cables.length, state.cables.length - 1);
});

test("a learner completing the project", () => {
  const { state: start, pc } = built();
  let state = start;
  assert.deepEqual(done(state), ["add", "cable", "address"]);
  const gw = cli(state, pc.id, ["ping 10.1.1.1"]);
  assert.match(gw.out, /Reply from 10\.1\.1\.1: bytes=32 time=\d+ms TTL=255/);
  assert.match(gw.out, /Received = 4, Lost = 0 \(0% loss\)/);
  state = gw.state;
  assert.deepEqual(done(state), ["add", "cable", "address", "gateway"]);
  const mail = cli(state, pc.id, ["ping 198.51.100.25"]);
  assert.match(mail.out, /Reply from 198\.51\.100\.25: bytes=32 time=\d+ms TTL=126/);
  assert.deepEqual(done(mail.state), ["add", "cable", "address", "gateway", "mail"]);
  const trace = cli(mail.state, pc.id, ["tracert 198.51.100.25"]).out;
  assert.match(trace, /10\.1\.1\.1/);
  assert.match(trace, /203\.0\.113\.1/);
  assert.match(trace, /Trace complete/);
});

test("a ping not run by the learner does not count, and a broken network un-counts it", () => {
  const { state, pc } = built();
  assert.equal(pingResult(state, pc.id, 0xc6336419).ok, true);
  assert.ok(!done(state).includes("mail"));
  const proven = cli(state, pc.id, ["ping 198.51.100.25"]).state;
  assert.ok(done(proven).includes("mail"));
  const broken = setHostAddress(proven, pc.id, "10.1.1.50", "255.255.255.0", "");
  assert.ok(!done(broken).includes("mail"));
});

test("a crossover between a PC and a switch gives no link and the tasks stay open", () => {
  const { state, pc } = built("crossover");
  assert.equal(linkUp(state, { device: pc.id, port: "Ethernet0" }), false);
  assert.ok(!done(state).includes("cable"));
  const out = cli(state, pc.id, ["ping 10.1.1.1"]).out;
  assert.match(out, /transmit failed|General failure/);
  assert.match(cli(state, pc.id, ["ipconfig"]).out, /Media disconnected/);
});

test("an unplugged cable breaks the path", () => {
  const { state, pc, sw } = built();
  const uplink = state.cables.find((c) => c.a.device === sw.id && c.b.device === "r1")!;
  const unplugged = disconnect(state, uplink.id);
  const out = cli(unplugged, pc.id, ["ping 10.1.1.1"]).out;
  assert.match(out, /Destination host unreachable/);
  assert.match(out, /Received = 0/);
  assert.ok(!done(unplugged).includes("cable"));
});

test("a missing or wrong default gateway reaches the LAN but not the WAN", () => {
  const { state, pc } = built();
  for (const gateway of ["", "10.1.1.2", "10.1.2.1"]) {
    const bad = setHostAddress(state, pc.id, "10.1.1.50", "255.255.255.0", gateway);
    assert.equal(pingResult(bad, pc.id, 0x0a010101).ok, true, "R1 is on the same subnet");
    assert.equal(pingResult(bad, pc.id, 0xc6336419).ok, false, `gateway ${gateway}`);
    assert.ok(!done(bad).includes("address"));
  }
});

test("a PC in another subnet cannot reach its gateway", () => {
  const { state, pc } = built();
  const bad = setHostAddress(state, pc.id, "10.1.2.50", "255.255.255.0", "10.1.1.1");
  assert.equal(pingResult(bad, pc.id, 0x0a010101).ok, false);
  const mask = setHostAddress(state, pc.id, "10.1.1.50", "255.255.255.128", "10.1.1.1");
  assert.ok(!done(mask).includes("address"));
});

test("a shut-down router interface drops the link; no shutdown restores it", () => {
  const { state, pc } = built();
  const down = cli(state, "r1", ["enable", "configure terminal", "interface g0/0", "shutdown"]).state;
  assert.equal(pingResult(down, pc.id, 0x0a010101).ok, false);
  const up = cli(down, "r1", ["no shutdown"]).state;
  assert.equal(pingResult(up, pc.id, 0x0a010101).ok, true);
});

test("VLANs on the switch separate the PC from the router, a trunk carries them", () => {
  const { state, pc, sw } = built();
  const split = cli(state, sw.id, ["enable", "configure terminal", "interface fa0/1", "switchport access vlan 20"]);
  assert.match(split.out, /Creating vlan 20/);
  assert.equal(pingResult(split.state, pc.id, 0x0a010101).ok, false, "PC in VLAN 20, router in VLAN 1");
  assert.deepEqual(l2Peers(split.state, { device: pc.id, port: "Ethernet0" }), []);
  const together = cli(split.state, sw.id, ["interface fa0/2", "switchport access vlan 20"]).state;
  assert.equal(pingResult(together, pc.id, 0x0a010101).ok, true);
  assert.match(cli(together, sw.id, ["end", "show vlan brief"]).out, /20\s+VLAN0020\s+active\s+Fa0\/1, Fa0\/2/);
});

test("a missing return route times out; a static route fixes it", () => {
  const { state, pc } = built();
  const broken = cli(state, "isp", ["enable", "configure terminal", "no ip route 10.1.1.0 255.255.255.0 203.0.113.2"]).state;
  const out = cli(broken, pc.id, ["ping 198.51.100.25"]).out;
  assert.match(out, /Request timed out/);
  const fixed = cli(broken, "isp", ["ip route 10.1.1.0 255.255.255.0 203.0.113.2"]).state;
  assert.equal(pingResult(fixed, pc.id, 0xc6336419).ok, true);
});

test("a router with no route answers net unreachable, and show ip route lists connected and static routes", () => {
  const { state, pc } = built();
  const noDefault = cli(state, "r1", ["enable", "configure terminal", "no ip route 0.0.0.0 0.0.0.0 203.0.113.1"]).state;
  assert.match(cli(noDefault, pc.id, ["ping 198.51.100.25"]).out, /Reply from 10\.1\.1\.1: Destination net unreachable/);
  assert.match(cli(noDefault, pc.id, ["tracert 198.51.100.25"]).out, /reports: Destination net unreachable/);
  const route = cli(state, "r1", ["enable", "show ip route"]).out;
  assert.match(route, /C\s+10\.1\.1\.0\/24 is directly connected, GigabitEthernet0\/0/);
  assert.match(route, /S\*?\s+0\.0\.0\.0\/0 \[1\/0\] via 203\.0\.113\.1/);
});

test("router command line: modes, abbreviations, errors, ping and the interface brief", () => {
  const { state } = built();
  assert.equal(cli(state, "r1", ["configure terminal"]).out.startsWith("% Invalid input"), false);
  assert.match(cli(state, "r1", ["bogus"]).out, /Invalid input detected/);
  assert.match(cli(state, "r1", ["enable", "ip route 1.1.1.1"]).out, /Invalid input/);
  const after = cli(state, "r1", ["en", "conf t", "hostname EDGE", "int gi0/2", "ip address 10.9.9.1 255.255.255.0", "no shutdown", "end"]);
  assert.equal(after.state.devices.find((d) => d.id === "r1")!.name, "EDGE");
  const brief = cli(after.state, "r1", ["show ip interface brief"]).out;
  assert.match(brief, /GigabitEthernet0\/0\s+10\.1\.1\.1\s+YES manual up\s+up/);
  assert.match(brief, /GigabitEthernet0\/2\s+10\.9\.9\.1\s+YES manual down\s+down/);
  assert.match(cli(after.state, "r1", ["ping 198.51.100.25"]).out, /Success rate is 100 percent \(5\/5\)/);
  assert.match(cli(after.state, "r1", ["ping 198.51.100.99"]).out, /Success rate is 0 percent \(0\/5\)/);
  assert.match(cli(after.state, "r1", ["conf t", "interface g9/9"]).out, /Invalid input/);
});

test("new routers start shut down and interfaces need an address and no shutdown to carry traffic", () => {
  let state = addDevice(addDevice(fresh(), "router"), "pc");
  const router = find(state, "R1");
  assert.ok(state.devices.length > 3);
  const added = state.devices.find((d) => !d.fixed && d.kind === "router")!;
  assert.equal(added.ifaces["GigabitEthernet0/0"].shutdown, true);
  void router;
  state = ok(connect(state, { device: added.id, port: "GigabitEthernet0/1" }, { device: "r1", port: "GigabitEthernet0/2" }, "crossover"));
  assert.equal(linkUp(state, { device: added.id, port: "GigabitEthernet0/1" }), false);
});

test("a serial cable only fits serial ports, fibre only gigabit ports", () => {
  let state = addDevice(addDevice(fresh(), "router"), "switch");
  const router = state.devices.find((d) => !d.fixed && d.kind === "router")!;
  const sw = state.devices.find((d) => !d.fixed && d.kind === "switch")!;
  state = cli(state, router.id, ["enable", "configure terminal", "interface g0/0", "no shutdown"]).state;
  const fibre = ok(connect(state, { device: router.id, port: "GigabitEthernet0/0" }, { device: sw.id, port: "GigabitEthernet0/1" }, "fibre"));
  assert.equal(linkUp(fibre, { device: router.id, port: "GigabitEthernet0/0" }), true);
  const serial = ok(connect(state, { device: router.id, port: "GigabitEthernet0/0" }, { device: sw.id, port: "GigabitEthernet0/1" }, "serial"));
  assert.equal(linkUp(serial, { device: router.id, port: "GigabitEthernet0/0" }), false);
  const fa = ok(connect(state, { device: router.id, port: "GigabitEthernet0/0" }, { device: sw.id, port: "FastEthernet0/1" }, "fibre"));
  assert.equal(linkUp(fa, { device: router.id, port: "GigabitEthernet0/0" }), false);
  // Two routers joined by a serial cable come up once both ends are enabled.
  let wan = addDevice(fresh(), "router");
  const far = wan.devices.find((d) => !d.fixed)!;
  wan = ok(connect(wan, { device: far.id, port: "Serial0/0/0" }, { device: "r1", port: "Serial0/0/0" }, "serial"));
  assert.equal(linkUp(wan, { device: far.id, port: "Serial0/0/0" }), false);
  wan = cli(cli(wan, far.id, ["enable", "configure terminal", "interface se0/0/0", "no shutdown"]).state, "r1", ["enable", "configure terminal", "interface se0/0/0", "no shutdown"]).state;
  assert.equal(linkUp(wan, { device: far.id, port: "Serial0/0/0" }), true);
});

test("host commands: ipconfig, hostname, unknown commands and bad targets", () => {
  const { state, pc } = built();
  const ip = cli(state, pc.id, ["ipconfig"]).out;
  assert.match(ip, /IPv4 Address[ .]*: 10\.1\.1\.50/);
  assert.match(ip, /Default Gateway[ .]*: 10\.1\.1\.1/);
  assert.match(cli(state, pc.id, ["ipconfig /all"]).out, /Host Name[ .]*: PC1/);
  assert.match(cli(state, pc.id, ["foo"]).out, /not recognized/);
  assert.match(cli(state, pc.id, ["ping"]).out, /Usage: ping/);
  assert.match(cli(state, pc.id, ["ping not-an-ip"]).out, /could not find host/);
  assert.match(cli(state, pc.id, ["ping 10.1.1.77"]).out, /Destination host unreachable/);
  const blank = fresh();
  const bare = addDevice(blank, "pc");
  assert.match(cli(bare, bare.devices[bare.devices.length - 1].id, ["ipconfig"]).out, /Media disconnected/);
});

test("history keeps the commands typed per device", () => {
  const { state, pc } = built();
  const next = cli(state, pc.id, ["ipconfig", "hostname"]).state;
  assert.deepEqual(next.history[pc.id], ["ipconfig", "hostname"]);
});

test("the learner's network survives a reload", () => {
  const { state, pc } = built();
  const played = cli(state, pc.id, ["ping 10.1.1.1", "ping 198.51.100.25"]).state;
  const moved = moveDevice(played, pc.id, 40, 70);
  const reloaded = parseBuilder(serializeBuilder(moved))!;
  assert.ok(reloaded);
  assert.deepEqual(reloaded, moved);
  assert.deepEqual(done(reloaded), ["add", "cable", "address", "gateway", "mail"]);
  assert.equal(parseBuilder(null), null);
  assert.equal(parseBuilder("{"), null);
  assert.equal(parseBuilder(JSON.stringify({ ...moved, version: 99 })), null);
  assert.equal(parseBuilder(JSON.stringify({ ...moved, devices: [{ id: 1 }] })), null);
});

console.log(`Network builder: ${passed} tests passed.`);
