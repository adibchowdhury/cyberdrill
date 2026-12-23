import { linkUp, l2Peers, pingResult } from "../sim";
import { parseIp } from "../../addressing";
import type { BuilderState, BDevice } from "../types";
import type { BuilderProject } from "./types";

const MAIL_IP = "198.51.100.25";
const GATEWAY_IP = "10.1.1.1";

const learnerPcs = (state: BuilderState) => state.devices.filter((device) => device.kind === "pc" && !device.fixed);
const learnerSwitches = (state: BuilderState) => state.devices.filter((device) => device.kind === "switch" && !device.fixed);

function addressOk(pc: BDevice) {
  const nic = pc.ifaces.Ethernet0;
  const ip = parseIp(nic?.ip ?? "");
  const net = parseIp("10.1.1.0");
  if (ip === null || net === null || nic.mask !== "255.255.255.0") return false;
  const host = ip - net;
  return host > 1 && host < 255 && pc.gateway === GATEWAY_IP;
}

/** The learner ran a ping to `target` from this PC, and it works right now. */
function proved(state: BuilderState, pc: BDevice, target: string) {
  const dst = parseIp(target)!;
  return state.tests.some((item) => item.from === pc.id && item.to === target && item.ok) && pingResult(state, pc.id, dst).ok;
}

export const mapHowDataMovesInAnOffice: BuilderProject = {
  path: "network-engineering",
  module: "how-networks-work",
  slug: "map-how-data-moves-in-an-office",
  ticket: {
    id: "NET-1001",
    title: "Map How Data Moves in an Office",
    priority: "Normal",
    from: "Marta Okafor, new Operations Manager",
    request:
      "I start on Monday and I keep hearing \"the network\" blamed for everything. Please set up my desk on the headquarters network and show me how an email gets from my desk to our mail service, which our provider hosts at 198.51.100.25.",
    requirements: [
      "Add a PC and a switch to the office, and cable them to the router R1 with the right cable.",
      "Give the PC an address on the office network and point it at its default gateway.",
      "Prove the path: ping the gateway, then the mail service, from the PC.",
    ],
  },
  facts: [
    "Office network: 10.1.1.0/24, mask 255.255.255.0. The router R1 is the default gateway, 10.1.1.1, on GigabitEthernet0/0.",
    "Use 10.1.1.50 for Marta's PC.",
    "R1 is already cabled to the provider's router ISP-RTR, which reaches the mail service MAIL at 198.51.100.25.",
    "Use straight-through cables between a switch and a PC or router; use a crossover between two like devices.",
  ],
  devices: [
    {
      id: "r1",
      kind: "router",
      name: "R1",
      x: 28,
      y: 24,
      ifaces: { "GigabitEthernet0/0": { ip: "10.1.1.1", mask: "255.255.255.0", shutdown: false }, "GigabitEthernet0/1": { ip: "203.0.113.2", mask: "255.255.255.252", shutdown: false } },
      routes: [{ network: "0.0.0.0", mask: "0.0.0.0", next: "203.0.113.1" }],
    },
    {
      id: "isp",
      kind: "router",
      name: "ISP-RTR",
      x: 58,
      y: 24,
      ifaces: { "GigabitEthernet0/0": { ip: "203.0.113.1", mask: "255.255.255.252", shutdown: false }, "GigabitEthernet0/1": { ip: "198.51.100.1", mask: "255.255.255.0", shutdown: false } },
      routes: [{ network: "10.1.1.0", mask: "255.255.255.0", next: "203.0.113.2" }],
    },
    { id: "mail", kind: "server", name: "MAIL", x: 88, y: 24, ifaces: { Ethernet0: { ip: MAIL_IP, mask: "255.255.255.0" } }, gateway: "198.51.100.1" },
  ],
  cables: [
    { type: "crossover", a: ["r1", "GigabitEthernet0/1"], b: ["isp", "GigabitEthernet0/0"] },
    { type: "crossover", a: ["isp", "GigabitEthernet0/1"], b: ["mail", "Ethernet0"] },
  ],
  tasks: [
    { id: "add", title: "Add a PC and a switch to the office", lesson: 5, check: (state) => learnerPcs(state).length > 0 && learnerSwitches(state).length > 0 },
    {
      id: "cable",
      title: "Cable the PC to the switch and the switch to R1, and bring both links up",
      lesson: 5,
      check: (state) =>
        learnerPcs(state).some((pc) => linkUp(state, { device: pc.id, port: "Ethernet0" }) && l2Peers(state, { device: pc.id, port: "Ethernet0" }).some((end) => end.device === "r1" && end.port === "GigabitEthernet0/0")),
    },
    { id: "address", title: "Give the PC 10.1.1.50 with mask 255.255.255.0 and default gateway 10.1.1.1", lesson: 5, check: (state) => learnerPcs(state).some(addressOk) },
    { id: "gateway", title: "Ping the gateway 10.1.1.1 from the PC (a LAN hop)", lesson: 4, check: (state) => learnerPcs(state).some((pc) => proved(state, pc, GATEWAY_IP)) },
    { id: "mail", title: `Ping the mail service ${MAIL_IP} from the PC (across the WAN)`, lesson: 2, check: (state) => learnerPcs(state).some((pc) => proved(state, pc, MAIL_IP)) },
  ],
  pathTarget: MAIL_IP,
  standard: {
    zones: [
      { label: "Head office", from: 0, to: 44 },
      { label: "Internet provider", from: 44, to: 100 },
    ],
    place: { switch: { x: 26, y: 58 }, pc: { x: 12, y: 84 } },
  },
};


