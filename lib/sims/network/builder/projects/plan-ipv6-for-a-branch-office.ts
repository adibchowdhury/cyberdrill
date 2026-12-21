import { advertFor, ifaceAddresses6, linkLocalOf, networkOf6, parseIp6, ping6, sameNet6, slaacAddresses } from "../ipv6";
import { linkUp } from "../sim";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Plan IPv6 for a Branch Office. The branch router is cabled to three VLAN switches and nothing is
 * configured for IPv6. The learner turns on IPv6 routing, gives each VLAN a /64 from the provider's /48,
 * brings the interfaces up, enables Router Advertisements so the PCs build their own addresses with
 * SLAAC, and proves it with pings, including a link-local ping that needs its zone index.
 */

const BLOCK = parseIp6("2001:db8:4a00::")!;

type Lan = { id: string; label: string; port: string; host: string };

export const LANS: Lan[] = [
  { id: "staff", label: "Staff", port: "GigabitEthernet0/0", host: "staffpc" },
  { id: "voice", label: "Voice", port: "GigabitEthernet0/1", host: "phone" },
  { id: "guest", label: "Guest Wi-Fi", port: "GigabitEthernet0/2", host: "guestlap" },
];

const dev = (state: BuilderState, id: string): BDevice | undefined => state.devices.find((item) => item.id === id);
const r1 = (state: BuilderState) => dev(state, "r1")!;

const lanAddresses = (state: BuilderState, lan: Lan) => ifaceAddresses6(r1(state), lan.port);
const insideBlock = (ip: bigint) => sameNet6(ip, BLOCK, 48);

/** The /64 of each LAN, when every LAN has one global address inside the provider's /48. */
function planned(state: BuilderState): bigint[] | null {
  const nets: bigint[] = [];
  for (const lan of LANS) {
    const found = lanAddresses(state, lan).filter((item) => insideBlock(item.ip));
    if (found.length !== 1) return null;
    nets.push(networkOf6(found[0].ip, found[0].length));
  }
  return nets;
}

const addressesPlaced = (state: BuilderState) => {
  const nets = planned(state);
  if (!nets || new Set(nets).size !== nets.length) return false;
  return LANS.every((lan) => linkUp(state, { device: "r1", port: lan.port }));
};

/** Every LAN uses a /64, and no two of the three prefixes are the same network. */
const allSixtyFours = (state: BuilderState) => {
  const nets = planned(state);
  if (!nets) return false;
  return LANS.every((lan) => lanAddresses(state, lan).every((item) => item.length === 64)) && new Set(nets).size === 3;
};

const interfacesUp = (state: BuilderState) => LANS.every((lan) => !r1(state).ifaces[lan.port].shutdown && linkUp(state, { device: "r1", port: lan.port }));

const routingOn = (state: BuilderState) => r1(state).ipv6Routing === true;

/** Each PC has built a global address inside the /48 from the advertisement on its own VLAN. */
const hostsAutoconfigured = (state: BuilderState) =>
  LANS.every((lan) => {
    const host = dev(state, lan.host);
    if (!host) return false;
    const advert = advertFor(state, host);
    const addresses = slaacAddresses(state, host);
    const mine = lanAddresses(state, lan)[0];
    return !!advert && addresses.length > 0 && addresses.every(insideBlock) && !!mine && addresses.every((ip) => sameNet6(ip, mine.ip, 64));
  });

const raOn = (state: BuilderState) => LANS.every((lan) => !r1(state).ifaces[lan.port].raSuppress) && routingOn(state);

/** The address a PC shows in `ipconfig` after autoconfiguration, if it has one. */
const globalOf = (state: BuilderState, id: string): bigint | null => {
  const host = dev(state, id);
  return host ? (slaacAddresses(state, host)[0] ?? null) : null;
};

const sentTo = (state: BuilderState, from: string, to: bigint) => state.tests.some((item) => item.from === from && item.ok && parseIp6(item.to) === to);

function proved(state: BuilderState, from: string, to: bigint | null) {
  if (to === null) return false;
  return sentTo(state, from, to) && ping6(state, from, to).ok;
}

export const planIpv6ForABranchOffice: BuilderProject = {
  path: "network-engineering",
  module: "ipv6-addressing",
  slug: "plan-ipv6-for-a-branch-office",
  ticket: {
    id: "NET-1007",
    title: "Plan IPv6 for a Branch Office",
    priority: "Normal",
    from: "Marta Okafor, Operations Manager",
    request:
      "Leadership wants the new branch ready for IPv6 before it opens. The provider has given us 2001:db8:4a00::/48 (the documentation prefix, standing in for ours). The router is cabled to the staff, voice and guest switches but nothing is set up for IPv6, and the pilot PCs only have link-local addresses. Please give each VLAN its own subnet, switch IPv6 on at the router so the PCs can configure themselves, and prove that staff, voice and guest can reach each other the way we plan.",
    requirements: [
      "Use the provider's /48 only, and give Staff, Voice and Guest Wi-Fi each their own LAN subnet on the router's interface for that VLAN.",
      "Turn on IPv6 routing, bring the three interfaces up and send Router Advertisements so the PCs build their addresses with SLAAC.",
      "Check each PC with ipconfig, then prove the plan with pings between the VLANs.",
    ],
  },
  facts: [
    "Provider prefix: 2001:db8:4a00::/48. Staff, voice and guest are separate VLANs on router ports Gi0/0, Gi0/1 and Gi0/2.",
    "Hosts: STAFF-PC, IP-PHONE (the voice gateway) and GUEST-LAP. They have no IPv4 plan in this ticket: the branch is dual stack later.",
    "The provider's note: Router Advertisements are not sent on any VLAN until you enable them on your router. The draft plan gave the guest VLAN a /120 because it has about 10 hosts.",
    "On a Cisco router: ipv6 unicast-routing, then on each interface ipv6 address <prefix>/<length> and no ipv6 nd ra suppress. Check with show ipv6 interface brief.",
    "On a Windows PC: ipconfig, and ping <address>. A link-local address needs its zone index, such as fe80::1%12.",
  ],
  devices: [
    {
      id: "r1",
      kind: "router",
      name: "R1",
      x: 50,
      y: 18,
      ifaces: {
        "GigabitEthernet0/0": { raSuppress: true },
        "GigabitEthernet0/1": { raSuppress: true },
        "GigabitEthernet0/2": { raSuppress: true },
      },
    },
    { id: "swstaff", kind: "switch", name: "SW-STAFF", x: 16, y: 54 },
    { id: "swvoice", kind: "switch", name: "SW-VOICE", x: 50, y: 54 },
    { id: "swguest", kind: "switch", name: "SW-GUEST", x: 84, y: 54 },
    { id: "staffpc", kind: "pc", name: "STAFF-PC", x: 16, y: 86 },
    { id: "phone", kind: "server", name: "IP-PHONE", x: 50, y: 86 },
    { id: "guestlap", kind: "pc", name: "GUEST-LAP", x: 84, y: 86 },
  ],
  cables: [
    { type: "straight", a: ["r1", "GigabitEthernet0/0"], b: ["swstaff", "FastEthernet0/1"] },
    { type: "straight", a: ["swstaff", "FastEthernet0/2"], b: ["staffpc", "Ethernet0"] },
    { type: "straight", a: ["r1", "GigabitEthernet0/1"], b: ["swvoice", "FastEthernet0/1"] },
    { type: "straight", a: ["swvoice", "FastEthernet0/2"], b: ["phone", "Ethernet0"] },
    { type: "straight", a: ["r1", "GigabitEthernet0/2"], b: ["swguest", "FastEthernet0/1"] },
    { type: "straight", a: ["swguest", "FastEthernet0/2"], b: ["guestlap", "Ethernet0"] },
  ],
  tasks: [
    { id: "routing", title: "Turn on IPv6 routing on R1 (ipv6 unicast-routing)", lesson: 4, check: routingOn },
    { id: "address", title: "Give each VLAN's router interface its own global address from 2001:db8:4a00::/48 and bring the interface up", lesson: 3, check: (state) => addressesPlaced(state) && interfacesUp(state) },
    { id: "sixtyfour", title: "Make every LAN subnet a /64, the guest VLAN too", lesson: 2, check: allSixtyFours },
    { id: "ra", title: "Send Router Advertisements on all three VLANs so the PCs can build their own addresses", lesson: 4, check: (state) => raOn(state) && hostsAutoconfigured(state) },
    {
      id: "across",
      title: "Ping IP-PHONE and GUEST-LAP from STAFF-PC using the global addresses ipconfig shows",
      lesson: 3,
      check: (state) => proved(state, "staffpc", globalOf(state, "phone")) && proved(state, "staffpc", globalOf(state, "guestlap")),
    },
    {
      id: "linklocal",
      title: "Ping the router's link-local address from STAFF-PC, with its zone index (fe80::...%12)",
      lesson: 3,
      check: (state) => {
        const host = dev(state, "staffpc");
        const advert = host ? advertFor(state, host) : null;
        return !!advert && proved(state, "staffpc", linkLocalOf(advert.router, advert.port));
      },
    },
  ],
};
