import { clientLeaseRight, fixedDevicesExcluded, optionsRight, printerReserved, relayOnFloor, scopeCreated, serverAuthorized } from "../dhcp";
import type { DeviceId, MachineState } from "../types";
import type { NetworkProject } from "./types";

const ran = (state: MachineState, device: DeviceId, pattern: RegExp, code = 0) =>
  state.log.some((entry) => entry.device === device && entry.code === code && pattern.test(entry.line));

export const getANewFloorItsAddresses: NetworkProject = {
  path: "network-engineering",
  module: "dhcp",
  slug: "get-a-new-floor-its-addresses",
  lab: "dhcp",
  ticket: {
    id: "NET-10001",
    title: "Get a New Floor Its Addresses",
    priority: "High",
    from: "Mira Castillo, Office Manager",
    request:
      "Floor 3 opens Monday and nothing on it gets an address. PC-F3 shows a 169.254 address. The floor is VLAN 30, 10.20.30.0/24, and the router R1 is its gateway at 10.20.30.1. Our one DHCP server, DHCP1 (10.20.10.10), is on the server network and has never served this floor. Please set up DHCP for the floor and prove it from PC-F3.",
    requirements: [
      "Hand out 10.20.30.11 to 10.20.30.250 on a scope named Floor 3. Addresses .1 to .10 are routers and switches set by hand",
      "Keep 10.20.30.200 to 10.20.30.210 away from clients: fixed devices live there",
      "Reserve 10.20.30.50 for the floor printer, MAC aa-bb-cc-dd-ee-ff, so it always gets the same address",
      "Clients need gateway 10.20.30.1, DNS servers 10.20.10.5 and 10.20.10.6, and the domain name corp.example.com",
      "DHCP1 is on another subnet, so R1 has to carry the floor's requests to it. Do not change the router's addresses",
    ],
  },
  tasks: [
    { id: "check-client", title: "On PC-F3, run ipconfig /all and see what the client has now (a 169.254 address means no lease)", lesson: 1, check: (s) => ran(s, "pc-f3", /^ipconfig \/all$/) },
    { id: "authorize", title: "Authorize DHCP1 in Active Directory (Add-DhcpServerInDC), then confirm with Get-DhcpServerInDC", lesson: 2, check: (s) => serverAuthorized(s) && ran(s, "dhcp1", /^get-dhcpserverindc$/) },
    { id: "scope", title: "On DHCP1, create the Floor 3 scope for 10.20.30.0/24, from .11 to .250", lesson: 2, check: scopeCreated },
    { id: "exclusion", title: "Exclude the fixed devices, 10.20.30.200 to 10.20.30.210", lesson: 2, check: fixedDevicesExcluded },
    { id: "reservation", title: "Reserve 10.20.30.50 for the printer's MAC address", lesson: 2, check: printerReserved },
    { id: "options", title: "Set the scope's router, DNS servers and DNS domain", lesson: 3, check: optionsRight },
    { id: "relay", title: "On R1, add the helper address of DHCP1 to the interface that faces Floor 3", lesson: 4, check: relayOnFloor },
    {
      id: "verify",
      title: "On PC-F3, release and renew, then prove the lease with ipconfig /all and a ping through the gateway to 10.20.10.5",
      lesson: 5,
      check: (s) => clientLeaseRight(s) && ran(s, "pc-f3", /^ipconfig \/renew$/) && ran(s, "pc-f3", /^ipconfig \/all$/) && ran(s, "pc-f3", /^ping 10\.20\.10\.5$/),
    },
  ],
};
