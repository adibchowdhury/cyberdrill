import { parseIp } from "../../addressing";
import { linkUp, pingResult } from "../sim";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Wire a New Office Floor. The floor switch, the main-room router and Building B's router are in place.
 * The learner cables the desks, the uplink and the 2 km link to Building B, repairs a desk patched with
 * the wrong cable, adds one more desk, and proves the floor reaches Building B.
 */

const SERVER_IP = "10.3.0.10";
const GATEWAY_IP = "10.2.0.1";
const FLOOR = "swf2";
const MDF = "mdf";
const BRTR = "brtr";

const learnerPcs = (state: BuilderState) => state.devices.filter((device) => device.kind === "pc" && !device.fixed);

/** The port's cable is plugged into the floor switch and carries a link. */
const onFloorSwitch = (state: BuilderState, id: string) => {
  const cable = state.cables.find((item) => (item.a.device === id && item.b.device === FLOOR) || (item.b.device === id && item.a.device === FLOOR));
  return !!cable && linkUp(state, { device: id, port: "Ethernet0" });
};

function uplinkOk(state: BuilderState) {
  const cable = state.cables.find((item) => [item.a, item.b].some((end) => end.device === FLOOR) && [item.a, item.b].some((end) => end.device === MDF && end.port === "GigabitEthernet0/0"));
  if (!cable) return false;
  const end = cable.a.device === MDF ? cable.a : cable.b;
  return linkUp(state, end);
}

function fibreOk(state: BuilderState) {
  const cable = state.cables.find(
    (item) => [item.a, item.b].some((end) => end.device === MDF && end.port === "GigabitEthernet0/1") && [item.a, item.b].some((end) => end.device === BRTR && end.port === "GigabitEthernet0/0"),
  );
  return !!cable && cable.type === "fibre" && linkUp(state, { device: MDF, port: "GigabitEthernet0/1" });
}

function addressOk(pc: BDevice) {
  const nic = pc.ifaces.Ethernet0;
  return nic.ip === "10.2.0.23" && nic.mask === "255.255.255.0" && pc.gateway === GATEWAY_IP;
}

const proved = (state: BuilderState, pc: BDevice, target: string) => {
  const dst = parseIp(target)!;
  return state.tests.some((item) => item.from === pc.id && item.to === target && item.ok) && pingResult(state, pc.id, dst).ok;
};

export const wireANewOfficeFloor: BuilderProject = {
  path: "network-engineering",
  module: "physical-layer-and-cabling",
  slug: "wire-a-new-office-floor",
  ticket: {
    id: "NET-1004",
    title: "Wire a New Office Floor",
    priority: "Normal",
    from: "Marta Okafor, Operations Manager",
    request:
      "We are fitting out the second floor. The switch in the wiring room IDF-2 is racked and the desks are connected on paper only. Desk 22 was patched last week and has no network at all. Building B, 2 km away across the car park, needs a link back to our main room, and one more desk is arriving on Monday. Please finish the cabling and prove the floor can reach Building B's file server.",
    requirements: [
      "Patch DESK-21 to the floor switch, and put right whatever is wrong with DESK-22's patch cord.",
      "Uplink the floor switch to the main-room router MDF-R, and run the link to Building B with the cabling that suits 2 km.",
      "Add the new desk, cable it to the floor switch and address it.",
      "Prove the floor works end to end with pings from the new desk.",
    ],
  },
  facts: [
    "Floor network: 10.2.0.0/24, mask 255.255.255.0. MDF-R is the default gateway, 10.2.0.1, on GigabitEthernet0/0. Use 10.2.0.23 for the new desk.",
    "MDF-R GigabitEthernet0/1 is addressed for Building B. B-RTR's GigabitEthernet0/0 is its other end, and its file server B-SRV is at 10.3.0.10.",
    "Auto-MDIX is off in this lab: a switch to a PC or router needs a straight-through cord; like devices need a crossover.",
    "Copper Ethernet stops at 100 m per run. The run to Building B is about 2 km.",
    "DESK-21 and DESK-22 are already addressed. Free ports on the floor switch: FastEthernet0/1 to FastEthernet0/8.",
  ],
  devices: [
    {
      id: MDF,
      kind: "router",
      name: "MDF-R",
      x: 30,
      y: 20,
      ifaces: { "GigabitEthernet0/0": { ip: GATEWAY_IP, mask: "255.255.255.0", shutdown: false }, "GigabitEthernet0/1": { ip: "10.9.0.1", mask: "255.255.255.252", shutdown: false } },
      routes: [{ network: "10.3.0.0", mask: "255.255.255.0", next: "10.9.0.2" }],
    },
    {
      id: BRTR,
      kind: "router",
      name: "B-RTR",
      x: 70,
      y: 20,
      ifaces: { "GigabitEthernet0/0": { ip: "10.9.0.2", mask: "255.255.255.252", shutdown: false }, "GigabitEthernet0/1": { ip: "10.3.0.1", mask: "255.255.255.0", shutdown: false } },
      routes: [{ network: "10.2.0.0", mask: "255.255.255.0", next: "10.9.0.1" }],
    },
    { id: "bsrv", kind: "server", name: "B-SRV", x: 88, y: 55, ifaces: { Ethernet0: { ip: SERVER_IP, mask: "255.255.255.0" } }, gateway: "10.3.0.1" },
    { id: FLOOR, kind: "switch", name: "SW-F2-1", x: 24, y: 55 },
    { id: "desk21", kind: "pc", name: "DESK-21", x: 8, y: 86, ifaces: { Ethernet0: { ip: "10.2.0.21", mask: "255.255.255.0" } }, gateway: GATEWAY_IP },
    { id: "desk22", kind: "pc", name: "DESK-22", x: 26, y: 86, ifaces: { Ethernet0: { ip: "10.2.0.22", mask: "255.255.255.0" } }, gateway: GATEWAY_IP },
  ],
  cables: [
    { type: "crossover", a: [BRTR, "GigabitEthernet0/1"], b: ["bsrv", "Ethernet0"] },
    // Patched last week with a crossover cord: a switch to a PC needs a straight-through one.
    { type: "crossover", a: [FLOOR, "FastEthernet0/3"], b: ["desk22", "Ethernet0"] },
  ],
  tasks: [
    { id: "desk21", title: "Patch DESK-21 to the floor switch with a straight-through cord and get the link up", lesson: 3, check: (state) => onFloorSwitch(state, "desk21") },
    { id: "desk22", title: "Fix DESK-22: replace the wrong patch cord so its link comes up", lesson: 5, check: (state) => onFloorSwitch(state, "desk22") },
    { id: "uplink", title: "Uplink SW-F2-1 to MDF-R GigabitEthernet0/0 and bring the link up", lesson: 3, check: uplinkOk },
    { id: "fibre", title: "Link MDF-R GigabitEthernet0/1 to B-RTR GigabitEthernet0/0 with fibre, because the run is 2 km", lesson: 2, check: fibreOk },
    {
      id: "newdesk",
      title: "Add a PC for the new desk, cable it to the floor switch, and give it 10.2.0.23, mask 255.255.255.0 and gateway 10.2.0.1",
      lesson: 3,
      check: (state) => learnerPcs(state).some((pc) => addressOk(pc) && onFloorSwitch(state, pc.id)),
    },
    {
      id: "prove",
      title: "From the new desk, ping the gateway 10.2.0.1 and then B-SRV at 10.3.0.10",
      lesson: 5,
      check: (state) => learnerPcs(state).some((pc) => addressOk(pc) && proved(state, pc, GATEWAY_IP) && proved(state, pc, SERVER_IP)),
    },
  ],
  pathTarget: SERVER_IP,
};
