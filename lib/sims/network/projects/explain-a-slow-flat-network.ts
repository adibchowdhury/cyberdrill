import { linkState } from "../engine";
import type { DeviceId, MachineState } from "../types";
import type { NetworkProject } from "./types";

const ran = (state: MachineState, device: DeviceId, pattern: RegExp) =>
  state.log.some((entry) => entry.device === device && entry.code === 0 && pattern.test(entry.line));

export const explainASlowFlatNetwork: NetworkProject = {
  path: "network-engineering",
  module: "ethernet-and-switching-basics",
  slug: "explain-a-slow-flat-network",
  lab: "slow-flat",
  ticket: {
    id: "NET-3003",
    title: "Explain a Slow, Flat Network",
    priority: "High",
    from: "Dana Whitfield, Office Manager",
    request:
      "Everything on our one big network has felt slow since the camera recorder went in on Monday, and accounting says PC-D crawls when it copies files. Find out what is flooding the network and what is wrong with PC-D, and fix what you can.",
    requirements: [
      "Work from PC-A (reception) and the switch SW1. The switch has no password; use enable.",
      "Find the switch port and device that is flooding broadcasts",
      "Find the port with a speed or duplex problem and correct it",
    ],
  },
  tasks: [
    {
      id: "own-mac",
      title: "Find PC-A's own MAC address",
      lesson: 1,
      check: (state) => ran(state, "pc-a", /^(getmac|ipconfig \/all)$/),
    },
    {
      id: "mac-table",
      title: "Read the switch's MAC address table to see which port each device is on",
      lesson: 2,
      check: (state) =>
        ran(state, "sw1", /^show mac address-table$/) ||
        (ran(state, "sw1", /^show mac address-table address 0090\.2b11\.7e07$/) && ran(state, "sw1", /^show mac address-table interface fastethernet0\/7$/)),
    },
    {
      id: "broadcasts",
      title: "Check the broadcast counters on the port you suspect is flooding the network",
      lesson: 3,
      check: (state) => ran(state, "sw1", /^show interfaces fastethernet0\/7$/),
    },
    {
      id: "arp",
      title: "Use PC-A's ARP cache to match the flooding device's MAC address to an IP address",
      lesson: 4,
      check: (state) => ran(state, "pc-a", /^arp -a$/),
    },
    {
      id: "status",
      title: "Compare speed and duplex on every switch port",
      lesson: 5,
      check: (state) => ran(state, "sw1", /^show interfaces status$/),
    },
    {
      id: "fix-duplex",
      title: "Fix the duplex mismatch on PC-D's port so both ends negotiate full duplex",
      lesson: 5,
      check: (state) => {
        const port = state.ports["FastEthernet0/5"];
        if (!port) return false;
        const link = linkState(port);
        return port.duplex === "auto" && port.speed !== "10" && !link.mismatch && link.duplex === "full" && link.speed === 100;
      },
    },
  ],
};
