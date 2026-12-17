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
  {
    path: "network-engineering",
    module: "subnetting",
    slug: "subnet-a-growing-company",
    ticket: {
      id: "NET-1006",
      title: "Subnet a Growing Company",
      priority: "Normal",
      from: "Marta Okafor, Operations Manager",
      request:
        "We are adding departments and the single flat network is full. Planning has given us one block, 10.60.0.0/24, for the new office. Please size a subnet for each department, place them in the block without overlaps, and sort out a support ticket that looks like an addressing problem.",
      requirements: [
        "Use the evidence on this page: Marta's note, the department needs and the support ticket.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: New office addressing\n\nHi,\nThe block for the new office is 10.60.0.0/24. Each department is listed below with the hosts it has today; please give each one a subnet that still fits it next year. One of the old VLANs uses the mask 255.255.255.240 and I do not know what that means. Also, the branch will get its own addresses later, and I have been told to keep them together so they can be advertised as one route.\nThanks, Marta",
      },
      {
        id: "needs",
        title: "Department needs",
        kind: "table",
        body:
          "Subnet | Hosts today | Room for growth\nSales | 90 | up to 110\nEngineering | 45 | up to 55\nServers | 25 | up to 28\nPrinters and badge readers | 10 | up to 12\nRouter link to the data center | 2 | none",
      },
      {
        id: "ticket",
        title: "Support ticket 4412",
        kind: "note",
        body:
          "A Sales laptop at 10.60.0.130/25 cannot reach the Sales printer at 10.60.0.100. Both are plugged into the same switch and both have link lights. Other laptops in the 10.60.0.128 range can reach each other.",
      },
      {
        id: "branch",
        title: "Branch address blocks reserved",
        kind: "table",
        body:
          "Block | Planned use\n10.60.4.0/24 | Branch users\n10.60.5.0/24 | Branch servers\n10.60.6.0/24 | Branch Wi-Fi\n10.60.7.0/24 | Branch devices\n10.60.8.0/24 | Second branch users\n10.60.9.0/24 | Second branch servers\n10.60.10.0/24 | Second branch Wi-Fi\n10.60.11.0/24 | Second branch devices",
      },
    ],
    parts: [
      {
        id: "mask",
        kind: "single",
        lesson: 1,
        prompt: "What prefix length is the mask 255.255.255.240 that Marta mentions?",
        options: [
          { id: "p26", label: "/26" },
          { id: "p27", label: "/27" },
          { id: "p28", label: "/28" },
          { id: "p29", label: "/29" },
        ],
        answer: "p28",
        explanation:
          "Lesson 1: the prefix length counts the 1 bits in the mask. 240 is 11110000 in the last octet, which is 4 ones, so 24 + 4 = /28 (16 addresses).",
      },
      {
        id: "sizes",
        kind: "table",
        lesson: 2,
        prompt: "Choose the smallest prefix whose usable hosts fit each subnet, with the room for growth in the table.",
        columns: ["Subnet", "Prefix"],
        rows: [
          { id: "sales", label: "Sales (up to 110 hosts)", cells: [{ id: "sales", column: "Prefix" }] },
          { id: "eng", label: "Engineering (up to 55 hosts)", cells: [{ id: "eng", column: "Prefix" }] },
          { id: "srv", label: "Servers (up to 28 hosts)", cells: [{ id: "srv", column: "Prefix" }] },
          { id: "dev", label: "Printers and badge readers (up to 12 hosts)", cells: [{ id: "dev", column: "Prefix" }] },
          { id: "link", label: "Router link (2 hosts)", cells: [{ id: "link", column: "Prefix" }] },
        ],
        options: [
          { id: "p25", label: "/25 (126 usable hosts)" },
          { id: "p26", label: "/26 (62 usable hosts)" },
          { id: "p27", label: "/27 (30 usable hosts)" },
          { id: "p28", label: "/28 (14 usable hosts)" },
          { id: "p30", label: "/30 (2 usable hosts)" },
        ],
        answer: { sales: "p25", eng: "p26", srv: "p27", dev: "p28", link: "p30" },
        explanation:
          "Lesson 2: usable hosts are 2^(host bits) minus 2. 110 hosts needs 7 host bits (126 usable), a /25; 55 needs 6 (62), a /26; 28 needs 5 (30), a /27; 12 needs 4 (14), a /28; and a point-to-point router link uses a /30. Sizing to the growth figure, not today's headcount, keeps the plan from needing a redo next year.",
      },
      {
        id: "split",
        kind: "single",
        lesson: 2,
        prompt: "Marta asks what would happen if the /24 were split into equal /27 subnets. What do you tell her?",
        options: [
          { id: "a", label: "8 subnets, each with 30 usable hosts." },
          { id: "b", label: "4 subnets, each with 62 usable hosts." },
          { id: "c", label: "8 subnets, each with 32 usable hosts." },
          { id: "d", label: "16 subnets, each with 14 usable hosts." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a /24 split into /27 subnets borrows 3 bits, so 2^3 = 8 subnets. That leaves 5 host bits, so 2^5 - 2 = 30 usable hosts each. Forgetting the minus 2 for the network and broadcast addresses gives the wrong 32.",
      },
      {
        id: "range",
        kind: "table",
        lesson: 3,
        prompt: "A new server has the address 10.60.0.141/26. Pick the address for each line of its subnet.",
        columns: ["Line", "Address"],
        rows: [
          { id: "net", label: "Network address", cells: [{ id: "net", column: "Address" }] },
          { id: "first", label: "First usable address", cells: [{ id: "first", column: "Address" }] },
          { id: "last", label: "Last usable address", cells: [{ id: "last", column: "Address" }] },
          { id: "bcast", label: "Broadcast address", cells: [{ id: "bcast", column: "Address" }] },
        ],
        options: [
          { id: "a128", label: "10.60.0.128" },
          { id: "a129", label: "10.60.0.129" },
          { id: "a190", label: "10.60.0.190" },
          { id: "a191", label: "10.60.0.191" },
        ],
        answer: { net: "a128", first: "a129", last: "a190", bcast: "a191" },
        explanation:
          "Lesson 3: a /26 has the mask .192, so the block size is 256 - 192 = 64 and subnets start at 0, 64, 128 and 192. 141 falls between 128 and 192, so the network is 10.60.0.128, the broadcast is one less than the next multiple (10.60.0.191), and the usable range is .129 to .190.",
      },
      {
        id: "ticket",
        kind: "single",
        lesson: 6,
        prompt: "Why can the laptop at 10.60.0.130/25 not reach the printer at 10.60.0.100, even on the same switch?",
        options: [
          { id: "a", label: "A /25 splits the block at .128, so .130 is in the .128 subnet and .100 is in the .0 subnet: different networks, so the traffic must go through a gateway." },
          { id: "b", label: "The printer's cable is longer than 100 m." },
          { id: "c", label: "10.60.0.100 is the broadcast address of the laptop's subnet." },
          { id: "d", label: "A /25 can only hold hosts from .1 to .99." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: .130/25 is in the .128 subnet and .100 is in the .0 subnet, so they are on different networks and traffic between them has to go through the gateway. Sharing a switch does not put two hosts in the same subnet; their addresses and mask decide that. The broadcast address of the .128/25 subnet is .255, not .100.",
      },
      {
        id: "placement",
        kind: "table",
        lesson: 4,
        prompt: "Place the subnets inside 10.60.0.0/24, largest first, with no overlaps. Pick each subnet's network address.",
        columns: ["Subnet", "Network address"],
        rows: [
          { id: "sales", label: "Sales (/25)", cells: [{ id: "sales", column: "Network address" }] },
          { id: "eng", label: "Engineering (/26)", cells: [{ id: "eng", column: "Network address" }] },
          { id: "srv", label: "Servers (/27)", cells: [{ id: "srv", column: "Network address" }] },
          { id: "dev", label: "Printers and badge readers (/28)", cells: [{ id: "dev", column: "Network address" }] },
          { id: "link", label: "Router link (/30)", cells: [{ id: "link", column: "Network address" }] },
        ],
        options: [
          { id: "s0", label: "10.60.0.0/25" },
          { id: "s128", label: "10.60.0.128/26" },
          { id: "s192", label: "10.60.0.192/27" },
          { id: "s224", label: "10.60.0.224/28" },
          { id: "s240", label: "10.60.0.240/30" },
          { id: "s100", label: "10.60.0.100/26" },
        ],
        answer: { sales: "s0", eng: "s128", srv: "s192", dev: "s224", link: "s240" },
        explanation:
          "Lesson 4: allocate the largest subnet first, start each subnet on a multiple of its own block size, and never overlap. The /25 takes .0 to .127, the /26 takes .128 to .191, the /27 takes .192 to .223, the /28 takes .224 to .239 and the /30 starts at .240. 10.60.0.100/26 is not a multiple of 64 and would overlap the Sales subnet.",
      },
      {
        id: "draft",
        kind: "single",
        lesson: 4,
        prompt: "A colleague's draft plan starts Engineering's /26 at 10.60.0.100. What is wrong with it?",
        options: [
          { id: "a", label: "A /26 must start on a multiple of 64 (0, 64, 128 or 192), and this one would also overlap Sales." },
          { id: "b", label: "Nothing, because any address can start a subnet." },
          { id: "c", label: "A /26 is too large for 45 hosts, so it should be a /24." },
          { id: "d", label: "The subnets should be placed smallest first." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: each subnet must start on a multiple of its own block size, and starting a /26 at .100 is the lesson's own example of a common mistake. Overlapping subnets share addresses, which breaks routing. Allocating the largest subnets first is what keeps the plan tidy.",
      },
      {
        id: "summary",
        kind: "single",
        lesson: 5,
        prompt: "Which set of reserved branch blocks can headquarters advertise as one summary route without pulling in addresses it does not own?",
        options: [
          { id: "a", label: "10.60.4.0/24, 10.60.5.0/24, 10.60.6.0/24 and 10.60.7.0/24, as 10.60.4.0/22" },
          { id: "b", label: "10.60.5.0/24, 10.60.6.0/24, 10.60.7.0/24 and 10.60.8.0/24, as one route" },
          { id: "c", label: "10.60.4.0/24, 10.60.5.0/24 and 10.60.7.0/24, as 10.60.4.0/22" },
          { id: "d", label: "10.60.6.0/24, 10.60.7.0/24, 10.60.8.0/24 and 10.60.9.0/24, as one route" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: networks can be summarized when they are contiguous and line up on a power-of-two boundary. Four /24s starting at 4 share their first 22 bits, giving 10.60.4.0/22. Blocks 5 to 8 and 6 to 9 cross a boundary of four, and leaving out 10.60.6.0/24 would make the /22 cover a block that is not part of the plan, which can cause black holes.",
      },
      {
        id: "summary2",
        kind: "single",
        lesson: 5,
        prompt: "The second branch uses 10.60.8.0/24 to 10.60.11.0/24. What is its summary?",
        options: [
          { id: "a", label: "10.60.8.0/21" },
          { id: "b", label: "10.60.8.0/22" },
          { id: "c", label: "10.60.8.0/23" },
          { id: "d", label: "10.60.8.0/24" },
        ],
        answer: "b",
        explanation:
          "Lesson 5: four contiguous /24s summarize to a /22, because they share the first 22 bits (the third octet runs 8 to 11, a block of four starting on a multiple of four). Eight /24s would be needed for a /21.",
      },
      {
        id: "masks",
        kind: "table",
        lesson: 6,
        prompt: "Pick the last-octet mask value for each prefix, as an engineer memorizes them.",
        columns: ["Prefix", "Last octet of the mask"],
        rows: [
          { id: "p26", label: "/26", cells: [{ id: "p26", column: "Last octet of the mask" }] },
          { id: "p27", label: "/27", cells: [{ id: "p27", column: "Last octet of the mask" }] },
          { id: "p28", label: "/28", cells: [{ id: "p28", column: "Last octet of the mask" }] },
          { id: "p30", label: "/30", cells: [{ id: "p30", column: "Last octet of the mask" }] },
        ],
        options: [
          { id: "m192", label: "192" },
          { id: "m224", label: "224" },
          { id: "m240", label: "240" },
          { id: "m248", label: "248" },
          { id: "m252", label: "252" },
        ],
        answer: { p26: "m192", p27: "m224", p28: "m240", p30: "m252" },
        explanation:
          "Lesson 6: memorize 128 (/25), 192 (/26), 224 (/27), 240 (/28), 248 (/29), 252 (/30), 254 (/31) and 255 (/32). 248 is /29, so it is the one left over here.",
      },
    ],
  },
];
