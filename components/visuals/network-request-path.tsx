"use client";

import { NetworkScene, type SceneField, type SceneLink, type SceneNode, type SceneStep } from "@/components/visuals/scene";

// Addresses come from the private range (192.168.1.0/24) and the
// documentation ranges (203.0.113.0/24, 198.51.100.0/24), so none is real.
const LAPTOP_IP = "192.168.1.20";
const PUBLIC_IP = "203.0.113.10";
const SERVER_IP = "198.51.100.20";

const nodes: SceneNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", detail: LAPTOP_IP, wide: { x: 60, y: 92 }, narrow: { x: 62, y: 72 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 190, y: 92 }, narrow: { x: 170, y: 72 } },
  { id: "router", glyph: "router", label: "Router", wide: { x: 320, y: 92 }, narrow: { x: 278, y: 72 } },
  { id: "firewall", glyph: "firewall", label: "Firewall", detail: PUBLIC_IP, wide: { x: 450, y: 92 }, narrow: { x: 278, y: 222 } },
  { id: "internet", glyph: "cloud", label: "Internet", wide: { x: 580, y: 92 }, narrow: { x: 170, y: 222 } },
  { id: "server", glyph: "server", label: "Web server", detail: SERVER_IP, wide: { x: 710, y: 92 }, narrow: { x: 62, y: 222 } },
];

const links: SceneLink[] = [
  { from: "laptop", to: "switch" },
  { from: "switch", to: "router" },
  { from: "router", to: "firewall" },
  { from: "firewall", to: "internet", dashed: true },
  { from: "internet", to: "server", dashed: true },
];

function request(nextStop: string, from: string, changed: ("next" | "from")[] = []): SceneField[] {
  return [
    { label: "Next stop on this link (MAC)", value: nextStop, changed: changed.includes("next") },
    { label: "From (IP)", value: from, changed: changed.includes("from") },
    { label: "To (IP)", value: SERVER_IP },
    { label: "Carrying", value: "Request for the home page" },
  ];
}

function reply(nextStop: string, to: string, changed: ("next" | "to")[] = []): SceneField[] {
  return [
    { label: "Next stop on this link (MAC)", value: nextStop, changed: changed.includes("next") },
    { label: "From (IP)", value: SERVER_IP },
    { label: "To (IP)", value: to, changed: changed.includes("to") },
    { label: "Carrying", value: "The home page" },
  ];
}

const steps: SceneStep[] = [
  {
    at: "laptop",
    packet: "Request",
    title: "The laptop builds a request",
    text: `You open a website. The laptop puts the request in a packet addressed to the web server's IP, ${SERVER_IP}. That address is not on the office network, so the first stop is the router, the office's default gateway.`,
    fields: request("Router", LAPTOP_IP),
  },
  {
    at: "switch",
    from: "laptop",
    packet: "Request",
    title: "The switch forwards by MAC address",
    text: "The switch reads only the next-stop MAC address. Its table says the router is on one particular port, so it sends the frame out that port and nowhere else. It never looks at the IP address.",
    fields: request("Router", LAPTOP_IP),
  },
  {
    at: "router",
    from: "switch",
    packet: "Request",
    title: "The router forwards by IP address",
    text: `The router reads the destination IP, ${SERVER_IP}. Its routing table says that network is reached through the firewall, so it wraps the packet in a new frame whose next stop is the firewall.`,
    fields: request("Firewall", LAPTOP_IP, ["next"]),
  },
  {
    at: "firewall",
    from: "router",
    packet: "Request",
    title: "The firewall checks its rules",
    text: `A rule allows web traffic out, so the packet may pass. The firewall also swaps the private source address for the office's public one, ${PUBLIC_IP}, so the reply can find its way back. This is called NAT.`,
    fields: request("Internet provider's router", PUBLIC_IP, ["next", "from"]),
  },
  {
    at: "internet",
    from: "firewall",
    packet: "Request",
    title: "Across the internet",
    text: "Routers run by internet providers pass the packet on, hop by hop. Each one reads the destination IP and picks the next router. The MAC address changes at every hop; the IP addresses do not.",
    fields: request("Changes at every hop", PUBLIC_IP, ["next"]),
  },
  {
    at: "server",
    from: "internet",
    packet: "Request",
    title: "The web server answers",
    text: `The server receives the request and sends back the page. The reply is addressed to ${PUBLIC_IP}, the address the request came from.`,
    fields: request("Web server", PUBLIC_IP, ["next"]),
  },
  {
    at: "internet",
    from: "server",
    packet: "Reply",
    tone: "reply",
    title: "The reply starts back",
    text: `The reply crosses the internet the same way: hop by hop, each router reading the destination IP, ${PUBLIC_IP}.`,
    fields: reply("Changes at every hop", PUBLIC_IP),
  },
  {
    at: "firewall",
    from: "internet",
    packet: "Reply",
    tone: "reply",
    title: "The firewall lets the reply in",
    text: `The firewall remembers that the laptop started this conversation, so it allows the reply. It swaps the destination back to the laptop's private address, ${LAPTOP_IP}.`,
    fields: reply("Firewall", LAPTOP_IP, ["to"]),
  },
  {
    at: "router",
    from: "firewall",
    packet: "Reply",
    tone: "reply",
    title: "The router sends it to the office network",
    text: `The router sees ${LAPTOP_IP} is on its office network, so it delivers directly: the next stop is the laptop itself.`,
    fields: reply("Laptop", LAPTOP_IP, ["next"]),
  },
  {
    at: "switch",
    from: "router",
    packet: "Reply",
    tone: "reply",
    title: "The switch forwards by MAC again",
    text: "The switch looks up the laptop's MAC address and sends the frame out the laptop's port only.",
    fields: reply("Laptop", LAPTOP_IP),
  },
  {
    at: "laptop",
    from: "switch",
    packet: "Reply",
    tone: "reply",
    title: "The page arrives",
    text: "The laptop receives the reply and shows the page. The whole round trip usually takes a fraction of a second.",
    fields: reply("Laptop", LAPTOP_IP),
  },
];

export function NetworkRequestPath() {
  return (
    <NetworkScene
      title="A request across the network"
      caption="Switches forward by MAC address, routers forward by IP address, and the firewall decides what may pass. The IP addresses stay the same end to end, except where the firewall translates them."
      description="A laptop sends a request through a switch, a router, a firewall and the internet to a web server, and the reply comes back the same way. Step through it to see what each device does and what changes inside the packet."
      nodes={nodes}
      links={links}
      steps={steps}
      size={{ wide: [770, 180], narrow: [340, 300] }}
    />
  );
}
