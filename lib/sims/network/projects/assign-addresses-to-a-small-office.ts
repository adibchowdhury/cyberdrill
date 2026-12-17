import { allPrivate, cleanAddresses, gatewaysRight, oneSubnet, roomToGrow } from "../addressing";
import type { DeviceId, MachineState } from "../types";
import type { NetworkProject } from "./types";

const ran = (state: MachineState, device: DeviceId, pattern: RegExp, code = 0) =>
  state.log.some((entry) => entry.device === device && entry.code === code && pattern.test(entry.line));

/** The last address plan was verified from PC-A: its own settings, then the gateway and the server answer. */
function verified(state: MachineState) {
  const gateway = state.addresses["gw1"]?.ip;
  const server = state.addresses["file-srv"]?.ip;
  if (!gateway || !server) return false;
  return ran(state, "pc-a", /^ipconfig( \/all)?$/) && ran(state, "pc-a", new RegExp(`^ping ${gateway.replace(/\./g, "\\.")}$`)) && ran(state, "pc-a", new RegExp(`^ping ${server.replace(/\./g, "\\.")}$`));
}

export const assignAddressesToASmallOffice: NetworkProject = {
  path: "network-engineering",
  module: "ipv4-addressing",
  slug: "assign-addresses-to-a-small-office",
  lab: "addressing",
  ticket: {
    id: "NET-5001",
    title: "Assign Addresses to a Small Office",
    priority: "Normal",
    from: "Mira Castillo, Office Manager",
    request:
      "We are setting up our first office network. The router GW1, the file server, two PCs and the printer are cabled to one switch, but nobody has given them addresses. Choose a private range, give every device an address and mask, point the others at the router as their gateway, then prove from PC-A that it works. We expect to grow to about 25 devices.",
    requirements: [
      "Enter the plan in the Address plan box. Every device needs an IP address and a subnet mask; every device except GW1 needs a default gateway.",
      "Use one of the private ranges, one subnet for the whole office, with room for about 25 devices",
      "Do not use the subnet's network or broadcast address, and do not give two devices the same address",
      "Check your work from PC-A and PC-B with ipconfig and ping. The router already shares one internet connection for the office.",
    ],
  },
  tasks: [
    { id: "private-range", title: "Give every device an address inside a private (RFC 1918) range", lesson: 3, check: allPrivate },
    { id: "one-subnet", title: "Put every device on the same subnet, with the same subnet mask", lesson: 2, check: oneSubnet },
    { id: "room-to-grow", title: "Choose a mask that leaves room for at least 30 hosts", lesson: 2, check: (s) => roomToGrow(s) && oneSubnet(s) },
    { id: "usable-addresses", title: "Avoid the network address, the broadcast address and duplicates", lesson: 2, check: cleanAddresses },
    { id: "gateways", title: "Set GW1's address as the default gateway on the server, both PCs and the printer", lesson: 4, check: gatewaysRight },
    { id: "verify-local", title: "From PC-A, run ipconfig, then ping the router and the file server by address", lesson: 4, check: (s) => oneSubnet(s) && gatewaysRight(s) && verified(s) },
    {
      id: "verify-remote",
      title: "From PC-B, ping an address outside the office (for example 8.8.8.8) and get replies through the gateway",
      lesson: 4,
      check: (s) => oneSubnet(s) && gatewaysRight(s) && cleanAddresses(s) && ran(s, "pc-b", /^ping 8\.8\.8\.8$/),
    },
  ],
};
