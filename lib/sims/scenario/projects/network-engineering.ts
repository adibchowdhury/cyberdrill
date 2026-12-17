import type { ScenarioProject } from "../types";

/** Scenario labs of the network-engineering path. */
export const scenarioProjects: ScenarioProject[] = [
  {
    path: "network-engineering",
    module: "how-networks-work",
    slug: "map-how-data-moves-in-an-office",
    ticket: {
      id: "NET-1001",
      title: "Map How Data Moves in an Office",
      priority: "Normal",
      from: "Marta Okafor, new Operations Manager",
      request:
        "I start on Monday and I keep hearing \"the network\" blamed for everything. Before I sit in my first outage call, please show me how an email gets from my desk to the internet, what each box on the way does, and what the numbers people quote actually mean.",
      requirements: [
        "Use the evidence on this page: Marta's note, the ping from her desk and the device list.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: Please explain the network to me\n\nHi,\nMy desktop is wired to a socket under my desk. When I press Send, the message goes to our mail service at 192.0.2.25, which our provider hosts. Last week a branch colleague told me the branch could still browse the web but could not open anything at headquarters, and someone else said we \"pay for 500 and only get 40\". I do not know what any of that means yet.\nThanks, Marta",
      },
      {
        id: "ping",
        title: "Ping from Marta's desktop",
        kind: "log",
        body:
          "C:\\> ping 192.0.2.25\n\nReply from 192.0.2.25: bytes=32 time=24ms TTL=57\nReply from 192.0.2.25: bytes=32 time=23ms TTL=57\nReply from 192.0.2.25: bytes=32 time=26ms TTL=57\nReply from 192.0.2.25: bytes=32 time=24ms TTL=57",
      },
      {
        id: "devices",
        title: "Devices in the headquarters wiring cabinet",
        kind: "table",
        body:
          "Device | Where it sits\nSW-HQ-1 | Connects every desk, printer and the file server\nGW-HQ | The default gateway for the office\nFW-HQ | Sits between the office and the provider line\nAP-HQ-1 | Gives Wi-Fi to laptops and phones\nONT-HQ | Where the provider's fiber line arrives",
      },
      {
        id: "speed",
        title: "Speed test and contract",
        kind: "table",
        body: "Item | Value\nInternet contract | 500 Mbps\nDownload shown by the browser | 40 MB per second\nFile size used | One 2 GB file",
      },
    ],
    parts: [
      {
        id: "roles",
        kind: "single",
        lesson: 1,
        prompt: "When Marta presses Send, which description is right?",
        options: [
          { id: "a", label: "Her desktop is the client asking for a service, and the mail service is the server providing it." },
          { id: "b", label: "Her desktop is the server because it holds the message, and the mail service is the client." },
          { id: "c", label: "Both are servers, because only servers send data." },
          { id: "d", label: "Neither is a host, because the data passes through the network." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: clients request services and servers provide them. Both ends are hosts (endpoints) that send and receive data, and one device can even be both a client and a server.",
      },
      {
        id: "path",
        kind: "order",
        lesson: 5,
        prompt: "Put these in the order Marta's email crosses them on its way out to the provider's line.",
        items: [
          { id: "router", label: "GW-HQ, the router that is her default gateway" },
          { id: "ont", label: "ONT-HQ, where the provider's fiber arrives" },
          { id: "pc", label: "Marta's desktop" },
          { id: "switch", label: "SW-HQ-1, the switch her desk socket plugs into" },
        ],
        answer: ["pc", "switch", "router", "ont"],
        explanation:
          "Lesson 5: the desktop hands traffic to the switch that connects the LAN, the switch passes frames to the router that is the default gateway for anything off the network, and the router sends it towards the provider's line, which ends at the ONT.",
      },
      {
        id: "devices",
        kind: "table",
        lesson: 5,
        prompt: "Match each device in the cabinet to its job.",
        columns: ["Device", "Its job"],
        rows: [
          { id: "sw", label: "SW-HQ-1 (switch)", cells: [{ id: "sw", column: "Its job" }] },
          { id: "gw", label: "GW-HQ (router)", cells: [{ id: "gw", column: "Its job" }] },
          { id: "fw", label: "FW-HQ (firewall)", cells: [{ id: "fw", column: "Its job" }] },
          { id: "ap", label: "AP-HQ-1 (access point)", cells: [{ id: "ap", column: "Its job" }] },
        ],
        options: [
          { id: "mac", label: "Forwards frames inside the LAN using MAC addresses" },
          { id: "ip", label: "Forwards packets between networks using IP addresses" },
          { id: "rules", label: "Filters traffic between networks according to security rules" },
          { id: "wifi", label: "Connects Wi-Fi devices to the wired network" },
        ],
        answer: { sw: "mac", gw: "ip", fw: "rules", ap: "wifi" },
        explanation:
          "Lesson 5: a switch forwards frames by MAC address within a LAN, a router forwards packets by IP address between networks, a firewall filters by security rules, and an access point bridges Wi-Fi clients to the wired LAN.",
      },
      {
        id: "labels",
        kind: "label",
        lesson: 2,
        prompt: "Label the three numbered spots on this picture of the company's networks.",
        diagram: {
          title: "Headquarters and the branch, joined by a provider link, with the internet beyond",
          nodes: [
            { id: "hq", label: "HQ desks and server", x: 14, y: 40 },
            { id: "branch", label: "Branch desks", x: 86, y: 40 },
            { id: "cloud", label: "Websites and mail hosted by providers", x: 50, y: 85 },
          ],
          links: [
            ["hq", "branch"],
            ["hq", "cloud"],
            ["branch", "cloud"],
          ],
          spots: [
            { id: "s1", x: 14, y: 20 },
            { id: "s2", x: 50, y: 40 },
            { id: "s3", x: 50, y: 66 },
          ],
        },
        options: [
          { id: "lan", label: "A LAN: one location, owned and run by the company" },
          { id: "wan", label: "A WAN link: connects two locations over a provider's circuit" },
          { id: "internet", label: "The internet: the global network of networks" },
          { id: "wlan", label: "A WLAN: a wireless LAN" },
        ],
        answer: { s1: "lan", s2: "wan", s3: "internet" },
        explanation:
          "Lesson 2: a LAN is a network in one location, a WAN joins LANs over long distances using provider links, and the internet is the largest WAN, a global network of networks. A WLAN is only a LAN built with Wi-Fi, and nothing in the picture is marked wireless.",
      },
      {
        id: "branch",
        kind: "single",
        lesson: 2,
        prompt: "The branch can browse the web but cannot reach anything at headquarters. Where do you look first?",
        options: [
          { id: "a", label: "The WAN link between the branch and headquarters, and the routing over it" },
          { id: "b", label: "The branch internet connection, because web browsing is broken" },
          { id: "c", label: "The cable under every branch desk" },
          { id: "d", label: "Marta's desktop, because she reported it" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: when a branch cannot reach headquarters but can reach the internet, suspect the WAN link or the routing over it, not the LAN or the internet connection.",
      },
      {
        id: "speed",
        kind: "single",
        lesson: 4,
        prompt: "Marta pays for 500 Mbps and sees 40 MB per second. What is the right conclusion?",
        options: [
          { id: "a", label: "Normal: 40 MB/s is about 320 Mbps, and throughput is always lower than bandwidth." },
          { id: "b", label: "A fault: 40 should be at least 500." },
          { id: "c", label: "Normal, because megabytes and megabits are the same unit." },
          { id: "d", label: "A latency problem, so the fix is to buy more bandwidth." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: networks are measured in bits and files in bytes, so divide megabits by 8 to compare. 40 MB/s is 320 Mbps. Throughput is what you actually get and is always below the bandwidth of the link, and more bandwidth never shortens a delay.",
      },
      {
        id: "ping",
        kind: "single",
        lesson: 4,
        prompt: "In the ping output, what does time=24ms tell you?",
        options: [
          { id: "a", label: "The round-trip time to the mail service: the latency, in milliseconds." },
          { id: "b", label: "The bandwidth of the link, in milliseconds." },
          { id: "c", label: "How long the message took to type." },
          { id: "d", label: "The packet loss on the path." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: ping's time= value is the round-trip time in milliseconds, which is how engineers measure latency. Bandwidth is capacity in bits per second, and packet loss would show up as missing replies.",
      },
    ],
  },
];
