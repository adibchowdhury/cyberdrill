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
  {
    path: "network-engineering",
    module: "physical-layer-and-cabling",
    slug: "wire-a-new-office-floor",
    ticket: {
      id: "NET-1004",
      title: "Wire a New Office Floor",
      priority: "Normal",
      from: "Marta Okafor, Operations Manager",
      request:
        "We are fitting out the second floor. It needs desks, IP phones, Wi-Fi access points and a few cameras, and a link back to the building next door. The installer has sent me measurements and a power list, and I cannot tell whether the plan is right. Please check the cabling, the fiber, the patching and the power before we sign it off.",
      requirements: [
        "Use the evidence on this page: Marta's note, the cable runs, the device power list and the fault report.",
        "Complete all eleven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: Second floor cabling\n\nHi,\nThe installer's plan is below. New desks will need gigabit now, and we want the new Wi-Fi access points to be ready for 10 Gbps later. The floor's wiring room (IDF-2) has its own switch, SW-F2-1. Building B, 2 km away across the car park, needs a link back to our main room. Desk 21 was patched last week and feels slow.\nThanks, Marta",
      },
      {
        id: "runs",
        title: "Installer's measured runs (including patch cords)",
        kind: "table",
        body:
          "Run | Goes to | Measured length\nR1 | Desk 3 | 48 m\nR2 | Desk 9 | 97 m\nR3 | Desk 17 | 108 m\nR4 | Access point AP-F2-2 | 86 m",
      },
      {
        id: "power",
        title: "Powered devices and SW-F2-1",
        kind: "table",
        body:
          "Device | Count | Power it needs at the device\nIP phone | 12 | 5 W\nAccess point (AP-F2-1 to AP-F2-8) | 8 | 24 W\nPan-tilt camera | 4 | 45 W\n\nSW-F2-1 total PoE budget: 370 W",
      },
      {
        id: "fault",
        title: "Fault report for Desk 21",
        kind: "log",
        body:
          "Port: SW-F2-1 port 21 (to Desk 21 through patch panel port 21)\nLink: up, negotiated 100 Mbps (the port and the PC both support 1 Gbps)\nCRC errors: rising every minute\nSwitch and PC: both replaced on Tuesday, no change\nOutlet label: \"F2-21\" on the wall plate only; the patch panel port and patch cord are not labeled",
      },
    ],
    parts: [
      {
        id: "length",
        kind: "single",
        lesson: 1,
        prompt: "Which of the measured runs breaks the limit for twisted-pair Ethernet?",
        options: [
          { id: "r1", label: "R1, 48 m to Desk 3" },
          { id: "r2", label: "R2, 97 m to Desk 9" },
          { id: "r3", label: "R3, 108 m to Desk 17" },
          { id: "r4", label: "R4, 86 m to AP-F2-2" },
        ],
        answer: "r3",
        explanation:
          "Lesson 1: twisted-pair Ethernet is limited to 100 meters per run (90 m permanent link plus patch cords). R3 is 108 m, so the link may come up but drop or slow down; it needs a shorter route or a closer wiring room. R2 is close but within the limit.",
      },
      {
        id: "category",
        kind: "single",
        lesson: 1,
        prompt: "The access points should be ready for 10 Gbps over runs up to 100 m. Which cable do you specify?",
        options: [
          { id: "cat5e", label: "Cat5e" },
          { id: "cat6", label: "Cat6" },
          { id: "cat6a", label: "Cat6a" },
          { id: "cat8", label: "Cat8" },
        ],
        answer: "cat6a",
        explanation:
          "Lesson 1: Cat6a carries 10 Gbps at 100 m and is a good choice for new installations with access points. Cat5e tops out at 1 Gbps, Cat6 reaches 10 Gbps only to about 55 m, and Cat8 is limited to about 30 m and is meant for data centers.",
      },
      {
        id: "ratings",
        kind: "table",
        lesson: 1,
        prompt: "Choose the fire rating the cable needs in each place.",
        columns: ["Where the cable runs", "Rating"],
        rows: [
          { id: "ceiling", label: "Above the ceiling tiles, in the air-handling space", cells: [{ id: "ceiling", column: "Rating" }] },
          { id: "shaft", label: "Vertically between floors, up the riser shaft", cells: [{ id: "shaft", column: "Rating" }] },
        ],
        options: [
          { id: "plenum", label: "Plenum-rated" },
          { id: "riser", label: "Riser-rated" },
          { id: "shielded", label: "Shielded (STP/FTP) only" },
        ],
        answer: { ceiling: "plenum", shaft: "riser" },
        explanation:
          "Lesson 1: cable through air-handling spaces must be plenum-rated for fire safety, and vertical runs between floors use riser-rated cable. Shielding protects against interference; it is not a fire rating.",
      },
      {
        id: "backbone",
        kind: "single",
        lesson: 2,
        prompt: "Building B is 2 km away. Which link do you plan?",
        options: [
          { id: "smf", label: "Single-mode fiber with single-mode transceivers at both ends" },
          { id: "mmf", label: "Multimode fiber (OM4) with multimode transceivers at both ends" },
          { id: "cat6a", label: "Cat6a copper, with a switch in the middle" },
          { id: "mixed", label: "Single-mode fiber with a single-mode transceiver at one end and a multimode one at the other" },
        ],
        answer: "smf",
        explanation:
          "Lesson 2: single-mode fiber reaches many kilometers, while multimode is limited to a few hundred meters and copper to 100 m. Both ends need matching transceivers: the same type, wavelength and speed.",
      },
      {
        id: "fiberchecks",
        kind: "multi",
        lesson: 2,
        prompt: "After the installer connects the fiber, the link does not come up. Which checks does the lesson name? Choose all that apply.",
        options: [
          { id: "match", label: "The transceivers at both ends match in type, wavelength and speed" },
          { id: "fibertype", label: "The fiber type matches the optics (single-mode with single-mode)" },
          { id: "strands", label: "The strands are not swapped, so transmit connects to receive" },
          { id: "cat", label: "The fiber is replaced with a higher category of copper" },
          { id: "look", label: "Look into the transceiver to see whether a light is on" },
        ],
        answer: ["match", "fibertype", "strands"],
        explanation:
          "Lesson 2: check that the transceiver types match, that the fiber type matches the optics, and that the strands are not swapped. Copper categories do not apply to fiber, and you must never look into a fiber or transceiver end, because some optics use invisible laser light that can damage your eyes.",
      },
      {
        id: "path",
        kind: "order",
        lesson: 3,
        prompt: "Put these in the order Desk 21's data crosses them, from the PC to the switch.",
        items: [
          { id: "switch", label: "SW-F2-1, the switch in IDF-2" },
          { id: "cord", label: "Patch cord in the wiring room" },
          { id: "outlet", label: "Wall outlet at the desk" },
          { id: "panel", label: "Patch panel in IDF-2" },
          { id: "perm", label: "Permanent cable in the walls" },
        ],
        answer: ["outlet", "perm", "panel", "cord", "switch"],
        explanation:
          "Lesson 3: structured cabling runs wall outlet, permanent cable in the walls, patch panel in the telecommunications room (IDF), patch cord, then the switch. That is why moving a user to another port usually means moving a patch cord rather than the cabling in the walls.",
      },
      {
        id: "t568",
        kind: "single",
        lesson: 3,
        prompt: "The installer terminated the Desk 21 outlet to T568A and the patch panel end to T568B. What is the problem and the fix?",
        options: [
          { id: "a", label: "The two ends use different standards, which makes an accidental crossover; terminate both ends to the same standard." },
          { id: "b", label: "Nothing: T568A and T568B are interchangeable on one run." },
          { id: "c", label: "The run is too long; replace it with fiber." },
          { id: "d", label: "The connector must be changed from RJ45 to LC." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: use the same standard at both ends of a run (B is common in the US). Mixing T568A and T568B creates a crossover by accident. LC connectors are for fiber, not copper.",
      },
      {
        id: "standards",
        kind: "table",
        lesson: 4,
        prompt: "Choose the lowest PoE standard whose port power covers each device in the power list.",
        columns: ["Device", "Standard"],
        rows: [
          { id: "phone", label: "IP phone (5 W)", cells: [{ id: "phone", column: "Standard" }] },
          { id: "ap", label: "Access point (24 W)", cells: [{ id: "ap", column: "Standard" }] },
          { id: "camera", label: "Pan-tilt camera (45 W)", cells: [{ id: "camera", column: "Standard" }] },
        ],
        options: [
          { id: "af", label: "802.3af (PoE), up to 15.4 W" },
          { id: "at", label: "802.3at (PoE+), up to 30 W" },
          { id: "bt", label: "802.3bt (PoE++), up to 60 W or 90 W" },
        ],
        answer: { phone: "af", ap: "at", camera: "bt" },
        explanation:
          "Lesson 4: 802.3af supplies up to 15.4 W, 802.3at up to 30 W and 802.3bt up to 60 W (Type 3) or 90 W (Type 4). A high-power device plugged into a port of a lower standard may boot with reduced features or not at all.",
      },
      {
        id: "budget",
        kind: "single",
        lesson: 4,
        prompt: "SW-F2-1 has a 370 W PoE budget. If every access point and camera port supplies its standard's maximum for its device (30 W for each access point, 60 W for each camera), what is the risk?",
        options: [
          { id: "a", label: "The 8 access points and 4 cameras could need 480 W together, so some devices may not power up even though ports are free." },
          { id: "b", label: "None: each port supports its device, so the switch total does not matter." },
          { id: "c", label: "None: the budget is per port, not per switch." },
          { id: "d", label: "The cameras will draw power from the access points." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a switch's PoE budget is shared across all its ports. 8 x 30 W plus 4 x 60 W is 480 W, more than 370 W, so devices may fail to power up with ports free. Compare each device's power class with the port's capability and the switch's remaining budget, and check usage with show power inline.",
      },
      {
        id: "firststep",
        kind: "single",
        lesson: 5,
        prompt: "Desk 21 negotiated 100 Mbps with rising CRC errors, and the switch and PC were already replaced. What do you do next?",
        options: [
          { id: "a", label: "Test the cable run with a certification tester, and replace it if it fails." },
          { id: "b", label: "Replace the switch again, with a newer model." },
          { id: "c", label: "Reinstall the PC's operating system." },
          { id: "d", label: "Ask the provider for more bandwidth." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a link that negotiates 100 Mbps instead of 1 Gbps, or shows growing CRC errors, is a candidate for testing or replacement of the cable. Replacing switches and computers before testing the cable is a common mistake.",
      },
      {
        id: "tools",
        kind: "table",
        lesson: 5,
        prompt: "Match each job to the tool for it.",
        columns: ["Job", "Tool"],
        rows: [
          { id: "trace", label: "Find which wall outlet the unlabeled patch cord in IDF-2 leads to", cells: [{ id: "trace", column: "Tool" }] },
          { id: "cert", label: "Prove to Marta that the new run meets its Cat6a rating", cells: [{ id: "cert", column: "Tool" }] },
          { id: "otdr", label: "Find where along the fiber to Building B the loss occurs", cells: [{ id: "otdr", column: "Tool" }] },
          { id: "cont", label: "Check that every wire in a new patch cord is connected in the right order", cells: [{ id: "cont", column: "Tool" }] },
        ],
        options: [
          { id: "toner", label: "Toner and probe" },
          { id: "certifier", label: "Certification tester" },
          { id: "otdrtool", label: "OTDR" },
          { id: "continuity", label: "Continuity tester" },
        ],
        answer: { trace: "toner", cert: "certifier", otdr: "otdrtool", cont: "continuity" },
        explanation:
          "Lesson 5: toner and probe kits trace unlabeled cables, certification testers prove a run meets its category, an OTDR shows where loss occurs along a fiber, and continuity testers check wires are connected in the right order. Label both ends of every cable and every patch panel port so nobody needs to trace one again.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "ipv6-addressing",
    slug: "plan-ipv6-for-a-branch-office",
    ticket: {
      id: "NET-1007",
      title: "Plan IPv6 for a Branch Office",
      priority: "Normal",
      from: "Marta Okafor, Operations Manager",
      request:
        "Leadership wants the new branch ready for IPv6 before it opens. The provider has given us a prefix. Please check the plan, tell me what each kind of address is for, work out why the pilot laptop has no IPv6 connectivity, and make sure we do not open any security gaps while IPv4 and IPv6 run together.",
      requirements: [
        "Use the evidence on this page: the provider's note, the branch plan and the pilot laptop's output.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Provider's note",
        kind: "email",
        body:
          "Subject: Your IPv6 prefix\n\nYour branch has been assigned 2001:db8:4a00::/48 (shown here with the documentation prefix). Staff, voice and guest VLANs are yours to carve up. Router Advertisements are not sent on any VLAN until you enable them on your gateway.",
      },
      {
        id: "plan",
        title: "Draft branch plan",
        kind: "table",
        body:
          "VLAN | Purpose | Draft IPv6 subnet | Hosts\n10 | Staff | 2001:db8:4a10::/64 | about 40\n20 | Voice | 2001:db8:4a20::/64 | about 40\n30 | Guest Wi-Fi | 2001:db8:4a30::/120 | about 10",
      },
      {
        id: "laptop",
        title: "Pilot laptop on the staff VLAN",
        kind: "log",
        body:
          "C:\\> ipconfig\n\nEthernet adapter Ethernet:\n\n   Connection-specific DNS Suffix  . :\n   Link-local IPv6 Address . . . . . : fe80::a1b2:c3d4:e5f6:1234%12\n   IPv4 Address. . . . . . . . . . . : 10.40.10.57\n   Subnet Mask . . . . . . . . . . . : 255.255.255.0\n   Default Gateway . . . . . . . . . : 10.40.10.1",
      },
      {
        id: "addresses",
        title: "Addresses seen in the branch's logs",
        kind: "table",
        body:
          "Address\nfe80::a1b2:c3d4:e5f6:1234\n2001:db8:4a10::25\nfd12:3456:789a:1::10\nff02::2\n::1",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Leadership asks why the branch will not need NAT on IPv6 to cope with a shortage of addresses. What is the right answer?",
        options: [
          { id: "a", label: "IPv6 addresses are 128 bits, so every device can have a globally unique address; protection comes from firewalls, not from hiding addresses." },
          { id: "b", label: "IPv6 addresses are 32 bits, so there are more than enough for a branch." },
          { id: "c", label: "IPv6 hides every device automatically, so no firewall is needed." },
          { id: "d", label: "IPv6 uses broadcast instead, which shares addresses between devices." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: IPv6 addresses are 128 bits, giving about 3.4 × 10³⁸ addresses, so NAT is not needed to stretch a shortage. Security comes from firewalls, and IPv6 has no broadcast at all (it uses multicast).",
      },
      {
        id: "shorten",
        kind: "multi",
        lesson: 2,
        prompt: "The router interface for VLAN 10 is 2001:0db8:4a10:0000:0000:0000:0000:0001. Which of these are correct ways to write it? Choose all that apply.",
        options: [
          { id: "a", label: "2001:db8:4a10::1" },
          { id: "b", label: "2001:db8:4a10:0:0:0:0:1" },
          { id: "c", label: "2001:db8:4a1::1" },
          { id: "d", label: "2001:db8::4a10::1" },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 2: drop leading zeros in each group, and replace one run of all-zero groups with ::. Both correct forms expand back to the original. The third drops a trailing zero from 4a10, which changes the value, and the fourth uses :: twice, which is ambiguous.",
      },
      {
        id: "size",
        kind: "single",
        lesson: 2,
        prompt: "The draft gives the guest VLAN a /120 because it has only about 10 hosts. What should the plan say?",
        options: [
          { id: "a", label: "Use a /64 for the guest VLAN like every other LAN; smaller subnets break automatic addressing." },
          { id: "b", label: "Keep the /120 to save addresses; IPv6 addresses are scarce." },
          { id: "c", label: "Use a /128 so each guest gets its own network." },
          { id: "d", label: "Use a /8, because a bigger prefix length means a bigger network." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: almost all LAN subnets are /64, with the first 64 bits for the network and the last 64 for the interface. Subnetting a LAN smaller than /64 breaks automatic addressing, and there is no address shortage to save.",
      },
      {
        id: "types",
        kind: "table",
        lesson: 3,
        prompt: "Match each address from the logs to its type.",
        columns: ["Type"],
        rows: [
          { id: "ll", label: "fe80::a1b2:c3d4:e5f6:1234", cells: [{ id: "ll", column: "Type" }] },
          { id: "gl", label: "2001:db8:4a10::25", cells: [{ id: "gl", column: "Type" }] },
          { id: "ul", label: "fd12:3456:789a:1::10", cells: [{ id: "ul", column: "Type" }] },
          { id: "mc", label: "ff02::2", cells: [{ id: "mc", column: "Type" }] },
          { id: "lo", label: "::1", cells: [{ id: "lo", column: "Type" }] },
        ],
        options: [
          { id: "link", label: "Link-local: created automatically, valid only on the local link" },
          { id: "global", label: "Global unicast: publicly routable" },
          { id: "unique", label: "Unique local: private internal address" },
          { id: "multi", label: "Multicast: here, all routers on the link" },
          { id: "loop", label: "Loopback: this host itself" },
        ],
        answer: { ll: "link", gl: "global", ul: "unique", mc: "multi", lo: "loop" },
        explanation:
          "Lesson 3: fe80::/10 is link-local, 2000::/3 (addresses starting with 2 or 3) is global unicast, fc00::/7 (in practice fd00::/8) is unique local, ff00::/8 is multicast (ff02::2 is all routers), and ::1 is loopback. The 2001:db8 prefix is the documentation range, used here as a stand-in for a real global prefix.",
      },
      {
        id: "laptop",
        kind: "single",
        lesson: 4,
        prompt: "The pilot laptop shows only a link-local IPv6 address. What does that tell you, and where do you look first?",
        options: [
          { id: "a", label: "It is not receiving Router Advertisements, so it has no global IPv6 address; check the router's IPv6 configuration on the staff VLAN." },
          { id: "b", label: "IPv6 is working end to end, because every fe80 address is routable." },
          { id: "c", label: "The DHCPv6 server has run out of addresses, so reserve more." },
          { id: "d", label: "The laptop's network adapter is faulty and must be replaced." },
        ],
        answer: "a",
        explanation:
          "Lessons 3 and 4: a link-local address is normal on every adapter and is only valid on one link. If it is the only IPv6 address, the host has no global connectivity. Here the provider's note says no Router Advertisements are sent until the gateway is configured, so the router's IPv6 configuration on that VLAN is the first place to look.",
      },
      {
        id: "slaac",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps in the order a staff laptop configures its address once the gateway sends Router Advertisements.",
        items: [
          { id: "combine", label: "The laptop combines the advertised /64 prefix with its own interface identifier" },
          { id: "linklocal", label: "The laptop creates its link-local address on the interface" },
          { id: "use", label: "The laptop uses the new global address, with the gateway from the advertisement" },
          { id: "ra", label: "The router advertises the prefix, the default gateway and the configuration flags" },
        ],
        answer: ["linklocal", "ra", "combine", "use"],
        explanation:
          "Lesson 4: every interface makes its own link-local address first. The router's Router Advertisement carries the prefix, the gateway and the flags. With SLAAC the host builds its own address from that /64 prefix and its own identifier, and then uses it, with the gateway taken from the advertisement.",
      },
      {
        id: "sources",
        kind: "table",
        lesson: 4,
        prompt: "The branch will use SLAAC with stateless DHCPv6. Match each setting to where the laptop gets it.",
        columns: ["Comes from"],
        rows: [
          { id: "addr", label: "Its global IPv6 address", cells: [{ id: "addr", column: "Comes from" }] },
          { id: "gw", label: "Its default gateway", cells: [{ id: "gw", column: "Comes from" }] },
          { id: "dns", label: "The DNS server addresses", cells: [{ id: "dns", column: "Comes from" }] },
        ],
        options: [
          { id: "slaac", label: "SLAAC: the advertised prefix plus the host's own identifier" },
          { id: "ra", label: "The Router Advertisement" },
          { id: "dhcp", label: "The DHCPv6 server" },
        ],
        answer: { addr: "slaac", gw: "ra", dns: "dhcp" },
        explanation:
          "Lesson 4: with stateless DHCPv6 the address comes from SLAAC and extra information such as DNS servers comes from DHCPv6. The default gateway always comes from Router Advertisements, never from DHCPv6.",
      },
      {
        id: "rollout",
        kind: "multi",
        lesson: 5,
        prompt: "The branch will run IPv4 and IPv6 side by side. Which actions belong in a sound rollout? Choose all that apply.",
        options: [
          { id: "a", label: "Run dual stack on the branch VLANs" },
          { id: "b", label: "Write IPv6 firewall rules, monitoring and logging to match the IPv4 ones" },
          { id: "c", label: "Publish AAAA records only for services that really work over IPv6" },
          { id: "d", label: "Disable IPv6 on the Windows laptops to avoid problems" },
          { id: "e", label: "Leave the firewall as it is, since it already protects IPv4" },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: dual stack is the most common and simplest approach, and every IPv6 rollout needs equivalent firewall rules, monitoring and logging. A AAAA record for a service that does not work over IPv6 slows users down while clients fall back. Disabling IPv6 on Windows is not recommended, and an IPv4-only firewall policy leaves IPv6 unprotected.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "essential-protocols-and-ports",
    slug: "document-what-the-firewall-must-allow",
    ticket: {
      id: "NET-1008",
      title: "Document What the Firewall Must Allow",
      priority: "Normal",
      from: "Tomas Reyes, network engineer (firewall owner)",
      request:
        "Finance is rolling out a new timesheet application on APP-HQ01. It must talk to three servers, and the vendor's install sheet is vague. I will not open \"any\" for it. Work out exactly which protocols and ports the firewall request needs, and tell me what to do about the vendor's remote access ask.",
      requirements: [
        "Use the evidence on this page: the vendor's sheet, the test results and the server list.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "sheet",
        title: "Vendor install sheet (excerpt)",
        kind: "note",
        body:
          "Application server: APP-HQ01\n- Stores data in a PostgreSQL database (server: DB-HQ01).\n- Sends confirmation email by authenticated submission to the mail server (MAIL-HQ01).\n- Looks up names and keeps its clock correct using the domain controller (DC-HQ01).\n- Support: please allow RDP from our support address 203.0.113.50 directly to APP-HQ01 so we can help.\nPorts: \"allow all traffic between these servers to be safe\".",
      },
      {
        id: "servers",
        title: "Server list",
        kind: "table",
        body:
          "Server | Address | Role\nAPP-HQ01 | 10.0.30.20 | New timesheet application\nDB-HQ01 | 10.0.20.10 | Database server\nMAIL-HQ01 | 10.0.20.25 | Internal mail server\nDC-HQ01 | 10.0.20.5 | Domain controller: DNS and time",
      },
      {
        id: "tests",
        title: "Connection tests from APP-HQ01 (summary)",
        kind: "log",
        body:
          "Test | Result\nping MAIL-HQ01 | Replies\nTCP 587 to MAIL-HQ01 | Timed out\nTCP 5432 to DB-HQ01 | Connection refused\nTCP 443 to the vendor licence page | Handshake completes, then the page shows a certificate error",
      },
      {
        id: "security",
        title: "Security team note",
        kind: "email",
        body:
          "Subject: Server VLAN hardening\n\nWe plan to block ICMP entirely to the server VLAN, since ping is only used by people who are lazy about testing real services. Please confirm that is fine.\n- Security",
      },
    ],
    parts: [
      {
        id: "needs",
        kind: "table",
        lesson: 5,
        prompt: "Match each thing the application needs to the protocol and port the firewall request must name.",
        columns: ["Need", "Protocol and port"],
        rows: [
          { id: "db", label: "PostgreSQL database on DB-HQ01", cells: [{ id: "db", column: "Protocol and port" }] },
          { id: "mail", label: "Authenticated email submission to MAIL-HQ01", cells: [{ id: "mail", column: "Protocol and port" }] },
          { id: "time", label: "Clock synchronisation (NTP) with DC-HQ01", cells: [{ id: "time", column: "Protocol and port" }] },
        ],
        options: [
          { id: "t5432", label: "TCP 5432" },
          { id: "t587", label: "TCP 587" },
          { id: "u123", label: "UDP 123" },
          { id: "t1433", label: "TCP 1433" },
          { id: "t110", label: "TCP 110" },
        ],
        answer: { db: "t5432", mail: "t587", time: "u123" },
        explanation:
          "Lesson 5: PostgreSQL listens on 5432 (1433 is Microsoft SQL Server), SMTP submission is 587 over TCP (110 is POP3, for reading mail), and NTP is UDP 123.",
      },
      {
        id: "dns",
        kind: "single",
        lesson: 1,
        prompt: "The application looks up names on DC-HQ01. Which DNS rule should the request ask for?",
        options: [
          { id: "a", label: "UDP 53 only, because DNS is a UDP protocol." },
          { id: "b", label: "TCP 53 only, because TCP is more reliable." },
          { id: "c", label: "Both UDP 53 and TCP 53." },
          { id: "d", label: "UDP 67 and UDP 68." },
        ],
        answer: "c",
        explanation:
          "Lessons 1 and 5: DNS normally uses UDP 53 but switches to TCP 53 for large responses and zone transfers. Allowing only UDP causes odd, intermittent failures. Ports 67 and 68 are DHCP.",
      },
      {
        id: "direction",
        kind: "single",
        lesson: 2,
        prompt: "Tomas drafts the database rule. Which one is written the right way round?",
        options: [
          { id: "a", label: "From APP-HQ01 to DB-HQ01, destination TCP 5432." },
          { id: "b", label: "From APP-HQ01 to DB-HQ01, destination TCP 49152 to 65535, because that is the port the app opens." },
          { id: "c", label: "From DB-HQ01 to APP-HQ01, destination TCP 5432." },
          { id: "d", label: "From APP-HQ01 to DB-HQ01, destination UDP 5432." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a server listens on its own port and a client connects to it, so the rule names the server's port (5432) as the destination. The client's ephemeral port is picked fresh for each connection and is not what you write rules for. The protocol must match too: this is TCP.",
      },
      {
        id: "failures",
        kind: "table",
        lesson: 3,
        prompt: "Read the connection tests. Pick the most likely cause for each result.",
        columns: ["Test result", "Most likely cause"],
        rows: [
          { id: "timeout", label: "TCP 587 to MAIL-HQ01 times out, though ping replies", cells: [{ id: "timeout", column: "Most likely cause" }] },
          { id: "refused", label: "TCP 5432 to DB-HQ01 is refused", cells: [{ id: "refused", column: "Most likely cause" }] },
          { id: "cert", label: "TCP 443 handshake completes, then a certificate error appears", cells: [{ id: "cert", column: "Most likely cause" }] },
        ],
        options: [
          { id: "drop", label: "Something is dropping the SYN, often a firewall" },
          { id: "nolisten", label: "The host answered, but nothing is listening on that port" },
          { id: "above", label: "A problem above the transport layer, such as TLS" },
          { id: "down", label: "The host is powered off" },
        ],
        answer: { timeout: "drop", refused: "nolisten", cert: "above" },
        explanation:
          "Lesson 3: a SYN with no reply points to something dropping the traffic. A SYN answered with RST (connection refused) means the host is reachable but nothing listens on that port, so changing the firewall will not fix it. If the handshake completes and then it fails, look above the transport layer.",
      },
      {
        id: "icmp",
        kind: "multi",
        lesson: 4,
        prompt: "Security wants to block all ICMP to the server VLAN. Select every statement that is correct.",
        options: [
          { id: "a", label: "A ping reply proves layer 3 connectivity to that address, and nothing more." },
          { id: "b", label: "If a server does not answer ping, it is down." },
          { id: "c", label: "Blocking all ICMP can break path MTU discovery, which relies on ICMP messages." },
          { id: "d", label: "A server that does not answer ping can still be serving its port." },
          { id: "e", label: "ICMP uses port 7 over TCP." },
        ],
        answer: ["a", "c", "d"],
        explanation:
          "Lesson 4: a reply shows only that the address is reachable at layer 3, many firewalls block ICMP so no reply does not mean the host is down, and blocking all ICMP can cause hard-to-diagnose MTU problems. ICMP has types, not ports.",
      },
      {
        id: "handshake",
        kind: "order",
        lesson: 3,
        prompt: "Put the steps in the order they happen when APP-HQ01 opens its first database connection.",
        items: [
          { id: "ack", label: "APP-HQ01 sends ACK, and the connection is established" },
          { id: "query", label: "APP-HQ01 sends its first query" },
          { id: "syn", label: "APP-HQ01 sends SYN to DB-HQ01 on TCP 5432" },
          { id: "synack", label: "DB-HQ01 replies with SYN-ACK" },
        ],
        answer: ["syn", "synack", "ack", "query"],
        explanation:
          "Lesson 3: the client sends SYN, the server answers SYN-ACK, and the client confirms with ACK. Only then can data flow. This is why a rule must let the first SYN through in the client-to-server direction.",
      },
      {
        id: "rdp",
        kind: "single",
        lesson: 5,
        prompt: "The vendor asks for RDP from 203.0.113.50 directly to APP-HQ01 across the internet, and for \"all traffic\" between the servers. What goes in the reply?",
        options: [
          { id: "a", label: "Agree: it is only one address, so exposing RDP directly is fine." },
          { id: "b", label: "Decline both. Exposing RDP (TCP 3389) directly to the internet is a serious risk, and the rules will list only the ports the application needs." },
          { id: "c", label: "Agree, but open UDP 3389 instead of TCP 3389." },
          { id: "d", label: "Decline RDP but open all ports to the vendor address instead." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: anything exposing 23, 445 or 3389 directly to the internet is a common and serious finding, and \"allow any port\" is the mistake of not identifying the ports needed. Build rules port by port from the application's real needs and document why each is open.",
      },
      {
        id: "request",
        kind: "multi",
        lesson: 5,
        prompt: "Select every rule that belongs in the firewall request for APP-HQ01.",
        options: [
          { id: "a", label: "APP-HQ01 to DB-HQ01: TCP 5432" },
          { id: "b", label: "APP-HQ01 to MAIL-HQ01: TCP 587" },
          { id: "c", label: "APP-HQ01 to DC-HQ01: UDP 53 and TCP 53" },
          { id: "d", label: "APP-HQ01 to DC-HQ01: UDP 123" },
          { id: "e", label: "APP-HQ01 to DB-HQ01: TCP 49152 to 65535" },
          { id: "f", label: "Any source to APP-HQ01: TCP 3389" },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lessons 1, 2 and 5: the request lists each real need as a protocol and a server-side port: the database, mail submission, DNS over both UDP and TCP, and NTP over UDP. Ephemeral ports are the client's side and need no rule of their own, and RDP from anywhere is the exposure Tomas refused.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "application-protocols",
    slug: "diagnose-a-website-that-will-not-load",
    ticket: {
      id: "NET-13001",
      title: "Diagnose a Website That Will Not Load",
      priority: "High",
      from: "Marta Okafor, Operations Manager",
      request:
        "The new staff portal (https://portal.corp.example) will not open for most of us. Ping works and the IT desk says the server is up, yet browsers show a certificate warning and curl gives an error. Hamid says it loads fine on his laptop. Please find the real cause with the evidence below, say what to fix, and while you are here, sort out the ports for the firewall request from the supplier and the phones.",
      requirements: [
        "Use the evidence on this page: Marta's note, the connection test, the curl and openssl output, and the firewall request.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: The portal will not open\n\nHi,\nSince the new portal went live this morning, I get a full-page warning that the connection is not private and I cannot continue without clicking through. The same happens on the kiosk in reception and on the guest tablet. Hamid in finance says the portal opens normally on his laptop, which is a few years old. The IT desk says the server answers ping.\nThanks, Marta",
      },
      {
        id: "tnc",
        title: "Connection test from Marta's PC",
        kind: "log",
        body:
          "PS C:\\> Test-NetConnection portal.corp.example -Port 443\n\nComputerName     : portal.corp.example\nRemoteAddress    : 10.20.0.30\nRemotePort       : 443\nInterfaceAlias   : Ethernet\nSourceAddress    : 10.10.5.41\nTcpTestSucceeded : True",
      },
      {
        id: "curl",
        title: "curl -v from the kiosk",
        kind: "log",
        body:
          "$ curl -v https://portal.corp.example\n* Host portal.corp.example:443 was resolved.\n* IPv4: 10.20.0.30\n*   Trying 10.20.0.30:443...\n* Connected to portal.corp.example (10.20.0.30) port 443\n* TLSv1.3 (OUT), TLS handshake, Client hello (1):\n* TLSv1.3 (IN), TLS handshake, Server hello (2):\n* TLSv1.3 (IN), TLS handshake, Certificate (11):\n* TLSv1.3 (OUT), TLS alert, unknown CA (560):\n* SSL certificate problem: unable to get local issuer certificate\n* closing connection\ncurl: (60) SSL certificate problem: unable to get local issuer certificate",
      },
      {
        id: "openssl",
        title: "What the server presents",
        kind: "log",
        body:
          "$ echo | openssl s_client -connect portal.corp.example:443 -servername portal.corp.example\nCONNECTED(00000003)\ndepth=0 CN = portal.corp.example\nverify error:num=20:unable to get local issuer certificate\n---\nCertificate chain\n 0 s:CN = portal.corp.example\n   i:CN = Corp Issuing CA 1\n---\nVerification error: unable to get local issuer certificate\n\n$ ... | openssl x509 -noout -subject -issuer -dates -ext subjectAltName\nsubject=CN = portal.corp.example\nissuer=CN = Corp Issuing CA 1\nnotBefore=Dec 10 08:00:00 2026 GMT\nnotAfter=Mar 10 08:00:00 2027 GMT\nX509v3 Subject Alternative Name:\n    DNS:portal.corp.example\n\nToday is Dec 17 2026 and the kiosk's clock is correct. Hamid's laptop already trusts \"Corp Issuing CA 1\" because he installed it for the old intranet site.",
      },
      {
        id: "firewall",
        title: "Firewall change request",
        kind: "table",
        body:
          "Request | Who needs it\nPhones read mail kept on the mail server, protected with TLS | Staff, from anywhere\nPhones send mail, upgraded to TLS with STARTTLS | Staff, from anywhere\nSupplier uploads files over one encrypted connection | One supplier\nStaff open shared folders on FILE1 | Office PCs\nAdministrator manages the portal server from home | One administrator",
      },
    ],
    parts: [
      {
        id: "conclusion",
        kind: "single",
        lesson: 1,
        prompt: "TcpTestSucceeded is True, but the browser still fails. What does that tell you?",
        options: [
          { id: "a", label: "The name resolved and TCP connected to port 443, so the network path is fine; the fault is higher up, in the TLS handshake or the web service." },
          { id: "b", label: "The web application is healthy, because TCP connected." },
          { id: "c", label: "The fault must be DNS, because browsers use names." },
          { id: "d", label: "The switch port is down, because the browser cannot connect." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: TcpTestSucceeded True means TCP connected, which proves name resolution, routing and the port are fine, but says nothing about whether the web application is healthy. The curl output shows it failing later, so the network is not the problem.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 1,
        prompt: "Put the steps of a request to https://portal.corp.example in the order they happen.",
        items: [
          { id: "tls", label: "The TLS handshake, where the server's certificate is checked" },
          { id: "http", label: "The HTTP request and the server's response" },
          { id: "dns", label: "Resolving the name to an IP address" },
          { id: "tcp", label: "Opening a TCP connection to port 443" },
        ],
        answer: ["dns", "tcp", "tls", "http"],
        explanation:
          "Lesson 1: the client resolves the name, opens a TCP connection, and for HTTPS completes the TLS handshake before any HTTP request is sent. The curl output stops during the handshake, so the page was never requested.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 2,
        prompt: "Which cause fits all of the evidence, including that it works on Hamid's laptop?",
        options: [
          { id: "a", label: "The server sends only its own certificate and not the intermediate that links it to the root, so clients that do not already hold the intermediate cannot build the chain." },
          { id: "b", label: "The certificate has expired." },
          { id: "c", label: "The name in the address does not appear in the certificate's SAN list." },
          { id: "d", label: "The kiosk's clock is badly wrong." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the chain shows only the server's own certificate and the error is \"unable to get local issuer certificate\". The dates are valid (Dec 10 to Mar 10), the SAN list contains portal.corp.example and the clock is correct, which rules out the other causes. Hamid's laptop already trusts the issuing CA, which is why it copes.",
      },
      {
        id: "fix",
        kind: "multi",
        lesson: 2,
        prompt: "Which two actions fix it properly for every client?",
        options: [
          { id: "a", label: "Install the intermediate certificate on the web server alongside the server certificate, so the full chain is sent." },
          { id: "b", label: "Reload the web server so it starts serving the new chain." },
          { id: "c", label: "Tell staff to click through the warning." },
          { id: "d", label: "Move the portal to plain HTTP on port 80." },
          { id: "e", label: "Open UDP 443 on the firewall." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 2: the fix is to send the intermediate with the server certificate, and the web server must be reloaded to serve it. Clicking through a warning means the client could not verify who it is talking to, plain HTTP is unencrypted (Lesson 1), and the connection already reaches the server, so no firewall port is involved.",
      },
      {
        id: "codes",
        kind: "table",
        lesson: 1,
        prompt: "Once the certificate is fixed, Marta will see HTTP status codes. Match each code to what it tells you.",
        columns: ["Status", "What it means"],
        rows: [
          { id: "r301", label: "301", cells: [{ id: "r301", column: "What it means" }] },
          { id: "r404", label: "404", cells: [{ id: "r404", column: "What it means" }] },
          { id: "r503", label: "503", cells: [{ id: "r503", column: "What it means" }] },
          { id: "r200", label: "200", cells: [{ id: "r200", column: "What it means" }] },
        ],
        options: [
          { id: "ok", label: "Success: the page was delivered" },
          { id: "redirect", label: "Redirect: ask for another address" },
          { id: "missing", label: "The server answered, but that path does not exist" },
          { id: "down", label: "The server answered, but the service behind it is unavailable" },
        ],
        answer: { r301: "redirect", r404: "missing", r503: "down", r200: "ok" },
        explanation:
          "Lesson 1: 2xx is success, 3xx a redirect, 4xx a client error such as a missing path, and 5xx a server error. A 404 or 503 means the network path worked and something answered, so the fault is in the web or application tier.",
      },
      {
        id: "ports",
        kind: "table",
        lesson: 3,
        prompt: "Choose the port for each item in the firewall request.",
        columns: ["Request", "Port"],
        rows: [
          { id: "imap", label: "Phones read mail kept on the mail server, protected with TLS", cells: [{ id: "imap", column: "Port" }] },
          { id: "submit", label: "Phones send mail, upgraded to TLS with STARTTLS", cells: [{ id: "submit", column: "Port" }] },
          { id: "sftp", label: "Supplier uploads files over one encrypted connection", cells: [{ id: "sftp", column: "Port" }] },
          { id: "smb", label: "Staff open shared folders on FILE1", cells: [{ id: "smb", column: "Port" }] },
        ],
        options: [
          { id: "p22", label: "TCP 22" },
          { id: "p25", label: "TCP 25" },
          { id: "p110", label: "TCP 110" },
          { id: "p445", label: "TCP 445" },
          { id: "p587", label: "TCP 587" },
          { id: "p993", label: "TCP 993" },
        ],
        answer: { imap: "p993", submit: "p587", sftp: "p22", smb: "p445" },
        explanation:
          "Lessons 3 and 4: IMAP with TLS is 993 (110 is POP3 without TLS), mail submission with STARTTLS is 587 (25 is for server-to-server delivery), SFTP runs inside SSH on 22, and SMB is 445.",
      },
      {
        id: "exposure",
        kind: "multi",
        lesson: 4,
        prompt: "Which of the requested services must not be opened to the internet?",
        options: [
          { id: "smb", label: "Staff open shared folders on FILE1 (SMB, TCP 445)" },
          { id: "rdp", label: "Administrator manages the portal server from home (RDP, TCP 3389)" },
          { id: "imap", label: "Phones read mail (IMAP with TLS, TCP 993)" },
          { id: "sftp", label: "Supplier uploads files (SFTP, TCP 22)" },
        ],
        answer: ["smb", "rdp"],
        explanation:
          "Lessons 4 and 5: SMB is meant for the local network and TCP 445 must never be exposed to the internet, and RDP on 3389 must not be exposed directly either. Mail over TLS and SFTP are designed for use across the internet, though each still needs strong authentication.",
      },
      {
        id: "remote",
        kind: "single",
        lesson: 5,
        prompt: "How should the administrator reach the portal server from home?",
        options: [
          { id: "a", label: "Connect through a VPN or a gateway, then use RDP or SSH to the server." },
          { id: "b", label: "Forward TCP 3389 from the internet to the server and rely on a strong password." },
          { id: "c", label: "Use Telnet, because it is the simplest." },
          { id: "d", label: "Leave remote access disabled and log in only from the office." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: RDP should be reached through a VPN or a gateway and not exposed directly to the internet, where remote access ports are among the most attacked. Telnet sends everything in clear text, and a strong password alone does not make an exposed port safe.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "trunking",
    slug: "connect-switches-across-floors",
    ticket: {
      id: "NET-17001",
      title: "Connect Switches Across Floors",
      priority: "High",
      from: "Marta Okafor, Operations Manager",
      request:
        "Finance moved a team to floor 3 and they cannot reach the finance file server on floor 1, even though their desks are in the same Finance VLAN. Staff on floor 3 work fine. The floor 2 switch also never joined the network properly. Please work out what is wrong with the links between the floors and tell Tomas what to change.",
      requirements: [
        "Use the evidence on this page: Marta's note, the trunk output from both switches, the log message and the port settings on floor 2.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: Floor 3 Finance cannot reach the file server\n\nHi,\nThe new Finance desks on floor 3 get an address in the right range (10.10.10.0/24) but cannot reach the file server at 10.10.10.30 on floor 1. Floor 3 Staff desks (VLAN 20) work. Tomas says SW-F1 and SW-F3 are joined by one cable on port Gi1/0/48 on both switches, and that someone changed the floor 3 switch last week.\nThanks, Marta",
      },
      {
        id: "sw1",
        title: "SW-F1: show interfaces trunk",
        kind: "log",
        body:
          "SW-F1# show interfaces trunk\nPort        Mode         Encapsulation  Status        Native vlan\nGi1/0/48    on           802.1q         trunking      1\n\nPort        Vlans allowed on trunk\nGi1/0/48    1-4094\n\nPort        Vlans allowed and active in management domain\nGi1/0/48    1,10,20,99",
      },
      {
        id: "sw3",
        title: "SW-F3: show interfaces trunk",
        kind: "log",
        body:
          "SW-F3# show interfaces trunk\nPort        Mode         Encapsulation  Status        Native vlan\nGi1/0/48    on           802.1q         trunking      999\n\nPort        Vlans allowed on trunk\nGi1/0/48    20,99\n\nPort        Vlans allowed and active in management domain\nGi1/0/48    20,99\n\nSW-F3# show vlan brief\n1    default     active\n10   FINANCE     active    Gi1/0/5, Gi1/0/6, Gi1/0/7\n20   STAFF       active    Gi1/0/8 - Gi1/0/24\n99   MGMT        active\n999  NATIVE-UNUSED active",
      },
      {
        id: "log",
        title: "Log message on SW-F1",
        kind: "log",
        body:
          "%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet1/0/48 (1), with SW-F3 GigabitEthernet1/0/48 (999).",
      },
      {
        id: "floor2",
        title: "Floor 2 link: show interfaces switchport",
        kind: "table",
        body:
          "Switch | Port | Administrative Mode | Operational Mode\nSW-F1 | Gi1/0/46 | dynamic auto | static access\nSW-F2 | Gi1/0/48 | dynamic auto | static access",
      },
    ],
    parts: [
      {
        id: "tag",
        kind: "single",
        lesson: 1,
        prompt:
          "Tomas captures traffic on the Finance PC's own desk port and sees no 802.1Q tag on a frame for VLAN 10, then captures on the trunk and sees `ID: 10`. What explains this?",
        options: [
          { id: "a", label: "The switch adds the tag when the frame leaves on a trunk and removes it when the frame leaves on an access port, so the PC never sees a tag." },
          { id: "b", label: "The PC adds the tag, and the capture on its own port hides it." },
          { id: "c", label: "The trunk is faulty, because every link should show tags." },
          { id: "d", label: "VLAN 10 is the native VLAN, so it is never tagged anywhere." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: tags exist only on links between network devices. A PC on an access port sends and receives untagged frames, and the switch adds the 4-byte 802.1Q tag on the way onto the trunk and removes it on the way off.",
      },
      {
        id: "verify",
        kind: "single",
        lesson: 2,
        prompt: "Which command shows whether the floor 1 to floor 3 link is trunking, with its native and allowed VLANs?",
        options: [
          { id: "a", label: "show interfaces trunk" },
          { id: "b", label: "show vlan brief" },
          { id: "c", label: "show ip route" },
          { id: "d", label: "show etherchannel summary" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a trunk is not listed in show vlan brief. Use show interfaces trunk, or show interfaces <port> switchport, to see the mode, native VLAN and allowed VLANs.",
      },
      {
        id: "mismatch",
        kind: "single",
        lesson: 3,
        prompt: "What does the CDP native VLAN mismatch message on SW-F1 tell you, and why does it matter?",
        options: [
          { id: "a", label: "The two ends disagree about which VLAN crosses the trunk untagged, so untagged frames can land in the wrong VLAN on the far side." },
          { id: "b", label: "The cable is damaged and the link is dropping frames." },
          { id: "c", label: "VLAN 999 is not allowed on SW-F1's trunk, so SW-F3 is isolated." },
          { id: "d", label: "Spanning tree has chosen SW-F3 as the root bridge." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the native VLAN is the VLAN carried untagged on an 802.1Q trunk. SW-F1 uses 1 and SW-F3 uses 999, so an untagged frame is placed in a different VLAN at the far end. That is a fault and can leak traffic between VLANs.",
      },
      {
        id: "native",
        kind: "single",
        lesson: 3,
        prompt: "How should the native VLAN be set on this trunk?",
        options: [
          { id: "a", label: "The same unused VLAN with no hosts and no routing, such as 999, on both ends, changed in the same maintenance window." },
          { id: "b", label: "Leave SW-F1 on 1 and SW-F3 on 999, because the trunk is up." },
          { id: "c", label: "VLAN 10 on both ends, so Finance traffic is never tagged." },
          { id: "d", label: "VLAN 20 on SW-F3 only, because Staff already works." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: both ends must use the same native VLAN, and best practice is an unused VLAN. Changing it on one end of a live trunk breaks the link until both match, so change both ends together.",
      },
      {
        id: "allowed",
        kind: "single",
        lesson: 4,
        prompt:
          "SW-F3's allowed list is 20,99 and VLAN 10 exists on the switch. Which command on SW-F3's trunk lets Finance cross without disturbing Staff or management?",
        options: [
          { id: "a", label: "switchport trunk allowed vlan add 10" },
          { id: "b", label: "switchport trunk allowed vlan 10" },
          { id: "c", label: "switchport trunk allowed vlan remove 20" },
          { id: "d", label: "switchport mode access" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: allowed vlan with a list replaces the list, so typing 10 alone would drop VLAN 20 and the management VLAN and could cut off remote access. The add keyword adds VLAN 10 to what is already there. SW-F1 already allows 1-4094, so only SW-F3 needs the change.",
      },
      {
        id: "dtp",
        kind: "table",
        lesson: 5,
        prompt: "Floor 2 shows both ends as dynamic auto. Say what each pair of settings gives you.",
        columns: ["Port settings", "Result"],
        rows: [
          { id: "auto", label: "dynamic auto on both ends", cells: [{ id: "auto", column: "Result" }] },
          { id: "desirable", label: "dynamic desirable on one end, dynamic auto on the other", cells: [{ id: "desirable", column: "Result" }] },
          { id: "onesided", label: "switchport mode trunk on one end, switchport mode access on the other", cells: [{ id: "onesided", column: "Result" }] },
        ],
        options: [
          { id: "none", label: "No trunk forms, because neither end asks" },
          { id: "forms", label: "A trunk forms" },
          { id: "drops", label: "The ends do not agree, and traffic for other VLANs is dropped" },
          { id: "vlan1", label: "A trunk forms, but only for VLAN 1" },
        ],
        answer: { auto: "none", desirable: "forms", onesided: "drops" },
        explanation:
          "Lesson 5: dynamic auto only becomes a trunk if the other end asks, so two auto ports stay access ports, which is why floor 2 never joined. A desirable port asks, so a trunk forms. A trunk against an access port is a one-sided trunk and drops the other VLANs.",
      },
      {
        id: "harden",
        kind: "multi",
        lesson: 5,
        prompt: "Which settings make the floor trunks and the user ports safe? Pick all that apply.",
        options: [
          { id: "fixed", label: "Set both ends of each real trunk to switchport mode trunk" },
          { id: "nonegotiate", label: "Add switchport nonegotiate on those trunks to stop DTP frames" },
          { id: "access", label: "Set every user port to switchport mode access" },
          { id: "dynamic", label: "Leave user ports in their default dynamic mode, since they are mostly access ports" },
          { id: "all", label: "Leave every trunk allowing all VLANs so nothing is ever blocked" },
          { id: "nativeone", label: "Keep VLAN 1 as the native VLAN on every trunk" },
        ],
        answer: ["fixed", "nonegotiate", "access"],
        explanation:
          "Lesson 5: fix every port to access or trunk mode and turn off negotiation on the trunks, so a device that speaks DTP cannot turn a user port into a trunk (VLAN hopping by switch spoofing). Lesson 4 and lesson 3 also say to limit allowed VLANs and use an unused native VLAN.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "dynamic-routing-concepts",
    slug: "choose-a-routing-protocol",
    ticket: {
      id: "NET-24001",
      title: "Choose a Routing Protocol",
      priority: "Normal",
      from: "Marta Okafor, Operations Manager",
      request:
        "We have grown from four sites to fourteen and the static routes are failing us: every new subnet means an evening of changes, and last month a branch was cut off for hours after one typo. Hamid wants us to \"just turn on RIP because it is easy\". Before we spend money, please work out what is going wrong, how the options differ, and recommend a dynamic routing approach with reasons I can show the board.",
      requirements: [
        "Use the evidence on this page: Marta's note, the site inventory, the lab failover test, the route table from branch router R3 and the security checklist.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: Routing at the company\n\nHi,\nWe now have headquarters, a data centre room and twelve branches. Each branch has one router, and every router is configured by hand with static routes to every other site. Adding the new warehouse subnet last Thursday took three people until 9 pm. Two weeks ago a branch lost its link to headquarters and nobody noticed until staff phoned in, because the static routes kept pointing at the dead link even though a backup path through the data centre existed.\nHamid read that RIP is easy and wants it everywhere.\nThanks, Marta",
      },
      {
        id: "inventory",
        title: "Site inventory",
        kind: "table",
        body:
          "Item | Value\nRouters | 14 (HQ, data centre room, 12 branches)\nVendors | 9 Cisco, 5 from other vendors (the newest branches)\nRedundancy | Every branch has a primary link to HQ and a backup through the data centre\nLongest path | 6 routers from the farthest branch to the data centre\nInternet | One provider at HQ, a static default route, no BGP\nTeam | Two network staff who know Cisco IOS and are learning other vendors",
      },
      {
        id: "lab",
        title: "Lab failover test (OSPF with default timers)",
        kind: "log",
        body:
          "A switch owned by the provider sits between R1 and R2, so R1's interface stays up when the far side dies.\n\n10:00:00  Provider switch port to R2 shut down (R1 interface still up/up)\n10:00:00  R1# ping 10.5.0.1 repeat 1000 starts losing replies: ..........\n10:00:40  %OSPF-5-ADJCHG: Process 1, Nbr 10.0.0.2 on GigabitEthernet0/0 from FULL to DOWN, Neighbor Down: Dead timer expired\n10:00:41  Replies resume over the backup path: !!!!!!!!!!\n\nTime to detect the failure: 40 seconds. Time to recalculate and install the new route: under 1 second.",
      },
      {
        id: "route",
        title: "show ip route 10.5.0.0 on branch router R3 after OSPF was enabled",
        kind: "log",
        body:
          "R3# show ip route 10.5.0.0\nRouting entry for 10.5.0.0/16\n  Known via \"static\", distance 1, metric 0\n  Routing Descriptor Blocks:\n  * 10.1.1.2\n      Route metric is 0, traffic share count is 1\n\nR3# show ip ospf database | include 10.5.0.0\n(OSPF has learned 10.5.0.0/16 from R2 with cost 20; it is not in the routing table.)\n\nThe old static route points to 10.1.1.2, a link that was retired last month.",
      },
      {
        id: "security",
        title: "Security checklist from the auditor",
        kind: "note",
        body:
          "Routers accept routing updates only from known neighbours.\nNo routing updates are sent to desks, printers or guest Wi-Fi.\nA false update must not be able to steer traffic away from headquarters.",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "What is the real problem with the current design, as Marta describes it?",
        options: [
          { id: "a", label: "Static routes need a change on every router for each new subnet, and they do not move traffic to the backup path when a link fails." },
          { id: "b", label: "Static routes use too much CPU and memory on small branch routers." },
          { id: "c", label: "Static routes can only be used with one vendor's equipment." },
          { id: "d", label: "Static routes cannot reach more than 15 routers." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: static routing scales with effort, not with the network, and it does not adapt to failures. A routing protocol shares routes and withdraws the ones that fail, so routers can use the backup path on their own.",
      },
      {
        id: "families",
        kind: "table",
        lesson: 2,
        prompt: "Fill in how each protocol on the shortlist works. Pick one value for every cell.",
        columns: ["Family", "Metric"],
        rows: [
          { id: "rip", label: "RIPv2", cells: [{ id: "rip-fam", column: "Family" }, { id: "rip-met", column: "Metric" }] },
          { id: "ospf", label: "OSPF", cells: [{ id: "ospf-fam", column: "Family" }, { id: "ospf-met", column: "Metric" }] },
        ],
        options: [
          { id: "dv", label: "Distance vector" },
          { id: "ls", label: "Link state" },
          { id: "hops", label: "Hop count" },
          { id: "cost", label: "Cost (based on bandwidth)" },
        ],
        answer: { "rip-fam": "dv", "rip-met": "hops", "ospf-fam": "ls", "ospf-met": "cost" },
        explanation:
          "Lesson 2: RIP is a distance vector protocol that counts hops, with 15 as the maximum usable value. OSPF is link state: every router builds the same map and runs SPF, and its metric is cost, normally based on interface bandwidth.",
      },
      {
        id: "detect",
        kind: "single",
        lesson: 3,
        prompt: "In the lab test, where did most of the 41 seconds of lost traffic go?",
        options: [
          { id: "a", label: "Detecting the failure: R1 only noticed when the 40 second dead timer expired." },
          { id: "b", label: "Running SPF and installing the backup route." },
          { id: "c", label: "Flooding the change to the other routers." },
          { id: "d", label: "Waiting for the hello interval to be reset." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: convergence is detection plus telling neighbours plus recalculating, and detection is often the slowest part. OSPF waits for the dead interval (40 seconds on broadcast networks) when the interface itself stays up. The log shows recalculation took under a second.",
      },
      {
        id: "bfd",
        kind: "single",
        lesson: 3,
        prompt: "Marta wants failover in a second or two. What is the best change?",
        options: [
          { id: "a", label: "Enable BFD on the links between the routers, on both ends, so a dead neighbour is found in well under a second." },
          { id: "b", label: "Shorten the OSPF dead interval on R1 only." },
          { id: "c", label: "Replace OSPF with RIP, which sends updates every 30 seconds." },
          { id: "d", label: "Add more static routes to the backup path." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: BFD detects a failed link or neighbour in well under a second. Changing OSPF timers on one router only stops the adjacency forming, because hello and dead intervals must match. RIP is slower, and static routes do not react to failures.",
      },
      {
        id: "scope",
        kind: "table",
        lesson: 4,
        prompt: "Choose what to use in each place.",
        columns: ["Use"],
        rows: [
          { id: "inside", label: "Between HQ, the data centre room and the twelve branches (all one organisation)", cells: [{ id: "inside-use", column: "Use" }] },
          { id: "isp", label: "From HQ to the single internet provider (one path out, no AS number of our own)", cells: [{ id: "isp-use", column: "Use" }] },
          { id: "multi", label: "A future design: two providers and our own address block and AS number", cells: [{ id: "multi-use", column: "Use" }] },
        ],
        options: [
          { id: "igp", label: "An interior protocol such as OSPF" },
          { id: "static", label: "A static default route" },
          { id: "bgp", label: "BGP" },
        ],
        answer: { "inside-use": "igp", "isp-use": "static", "multi-use": "bgp" },
        explanation:
          "Lesson 4: an IGP routes inside one autonomous system, and BGP is the exterior protocol used between ASes. A single provider with one path out is better served by a static default route, and BGP is for multiple providers or your own address space.",
      },
      {
        id: "ad",
        kind: "single",
        lesson: 4,
        prompt: "OSPF learned 10.5.0.0/16 on R3, but R3 still uses the retired link. Why?",
        options: [
          { id: "a", label: "The leftover static route has administrative distance 1, so it beats OSPF's 110 and hides the OSPF route." },
          { id: "b", label: "OSPF cost 20 is higher than the static route's metric of 0, so the static route wins on metric." },
          { id: "c", label: "OSPF cannot install routes on a router that also has static routes." },
          { id: "d", label: "OSPF routes only appear after the router is reloaded." },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 4: administrative distance decides between sources, and the metric only decides inside one protocol. Static is 1 and OSPF is 110, so the stale static route has to be removed before the protocol's route is installed.",
      },
      {
        id: "choose",
        kind: "single",
        lesson: 5,
        prompt: "Which recommendation fits the inventory?",
        options: [
          { id: "a", label: "OSPF: an open standard that works with the mixed vendors, converges quickly and scales through areas." },
          { id: "b", label: "EIGRP: it is easy to configure, and the team already knows Cisco." },
          { id: "c", label: "RIPv2: the simplest option for a small team." },
          { id: "d", label: "BGP everywhere: it is the protocol of the internet." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: OSPF is the common open standard for multi-vendor enterprise networks. EIGRP is proprietary in practice and five routers are not Cisco, RIPv2's 15-hop limit and slow convergence make it a poor fit for fourteen routers with redundant paths, and BGP is not a small-network default.",
      },
      {
        id: "justify",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps for writing the recommendation in order.",
        items: [
          { id: "chosen", label: "State the chosen protocol and the reason it fits" },
          { id: "reqs", label: "Write down the requirements: size, recovery time, vendors and skills" },
          { id: "secure", label: "Plan how to secure it: authentication and passive interfaces" },
          { id: "rejected", label: "Record what was rejected and why" },
          { id: "shortlist", label: "Shortlist the protocols that could meet them" },
        ],
        answer: ["reqs", "shortlist", "chosen", "rejected", "secure"],
        explanation:
          "Lesson 5: start with the requirements, compare the options against them, then write the recommendation as requirements, the chosen protocol, the reason, and what was rejected and why. Securing it is part of the plan, not an afterthought.",
      },
      {
        id: "secure",
        kind: "multi",
        lesson: 5,
        prompt: "Which actions meet the auditor's checklist?",
        options: [
          { id: "auth", label: "Turn on authentication between neighbouring routers" },
          { id: "passive", label: "Make interfaces that face desks, printers and guest Wi-Fi passive" },
          { id: "all", label: "Enable the protocol on every interface so nothing is missed" },
          { id: "default", label: "Accept updates from any device that sends them, to avoid outages" },
        ],
        answer: ["auth", "passive"],
        explanation:
          "Lesson 5: authentication proves updates come from a trusted neighbour, and a passive interface is advertised but sends no updates. Lesson 1 adds that a router accepting a false update can be steered into sending traffic the wrong way.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "switch-security",
    slug: "lock-down-the-access-layer",
    ticket: {
      id: "NET-21001",
      title: "Lock Down the Access Layer",
      priority: "High",
      from: "Marta Okafor, Operations Manager",
      request:
        "Last week an unknown device turned up on the office network, and since then we have had a desk that kept losing its network port, staff getting odd addresses, and a scare about someone listening in on the finance VLAN. The auditor says our access switches are \"wide open\". Work through the evidence, say what protections each problem calls for, and get the access layer to a standard I can show the auditor.",
      requirements: [
        "Use the evidence on this page: Marta's note, the port-security output, the DHCP snooping log and status, the ARP log, the traffic baseline and the Router Advertisement capture.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: Strange things on the office network\n\nHi,\nThree things this week. First, Priya at desk 10 plugged in her new IP phone and her PC behind it and her network port went dead; she says it worked until the phone arrived. Second, two laptops got an address from a range we do not use and could not reach the file server. Third, the finance team's gateway looked wrong on one laptop for a few minutes. Also, last Friday a contractor found an empty wall socket in the meeting room and plugged in his own laptop; it worked straight away.\nSwitch SW1 has 24 access ports (Gi1/0/1 to 24) and an uplink to the distribution switch on Gi1/0/48. Our real DHCP server is beyond the uplink. Printers and the file server use static addresses.\nThanks, Marta",
      },
      {
        id: "portsec",
        title: "SW1 port security at desk 10",
        kind: "log",
        body:
          "SW1# show port-security interface GigabitEthernet1/0/10\nPort Security              : Enabled\nPort Status                : Secure-shutdown\nViolation Mode             : Shutdown\nMaximum MAC Addresses      : 1\nTotal MAC Addresses        : 1\nConfigured MAC Addresses   : 0\nSticky MAC Addresses       : 1\nLast Source Address:Vlan   : 0050.7966.6a11:10\nSecurity Violation Count   : 1\n\nSW1# show interfaces status err-disabled\nPort      Name               Status       Reason               Err-disabled Vlans\nGi1/0/10  Priya desk 10      err-disabled psecure-violation",
      },
      {
        id: "snooplog",
        title: "SW1 DHCP snooping status and log",
        kind: "log",
        body:
          "SW1# show ip dhcp snooping\nSwitch DHCP snooping is enabled\nDHCP snooping is configured on following VLANs:\nnone\nInterface                  Trusted    Allow option    Rate limit (pps)\nGigabitEthernet1/0/17      no         no              unlimited\nGigabitEthernet1/0/48      no         no              unlimited\n\nLast week's rogue server, seen from a packet capture on VLAN 10:\nDHCPOFFER from 192.0.2.77 (MAC 0050.7966.6b22), offered 192.0.2.150, gateway 192.0.2.77\nThe offer entered SW1 on Gi1/0/17, a meeting-room port.",
      },
      {
        id: "arplog",
        title: "ARP seen on SW1 port Gi1/0/22 (finance laptop)",
        kind: "log",
        body:
          "Binding table entry for the real gateway: 192.0.2.1 is at 0050.7966.6800 (static, learned from the router)\nBinding table entry for the finance laptop: 192.0.2.60 is at 0050.7966.6a33, VLAN 10, Gi1/0/22, from DHCP\n\nARP reply received on Gi1/0/22:\n  sender IP 192.0.2.1, sender MAC 0050.7966.6a33\n  (the laptop is claiming to be the gateway)",
      },
      {
        id: "baseline",
        title: "Broadcast traffic baseline on the access ports",
        kind: "table",
        body:
          "Measurement | Share of port bandwidth\nNormal broadcast peak | 1.8%\nBurst after a power cut, all PCs waking up | 3.5%\nBroadcast during last month's accidental loop | about 80%\nMulticast | Only the building's multicast video system uses it, up to 30%",
      },
      {
        id: "ra",
        title: "IPv6 capture on the finance VLAN",
        kind: "log",
        body:
          "Capture on a finance PC:\n  ICMPv6 type 134 (Router Advertisement) from fe80::250:79ff:fe66:6a33, router lifetime 1800 s\n\nThe source is a laptop on Gi1/0/22 with Internet Connection Sharing switched on by mistake. The real router's RAs arrive through the uplink Gi1/0/48. The network is dual-stack, but nobody planned the IPv6 side, and DHCP snooping and Dynamic ARP Inspection are already set up for IPv4.",
      },
    ],
    parts: [
      {
        id: "cause",
        kind: "single",
        lesson: 1,
        prompt: "Why did Priya's port go dead when she plugged in her phone and PC?",
        options: [
          { id: "a", label: "Port security allows 1 MAC address by default, and with the phone and PC there were two, so the shutdown violation mode err-disabled the port." },
          { id: "b", label: "Storm control shut the port because the phone sent too many broadcasts." },
          { id: "c", label: "DHCP snooping blocked the phone because the port is untrusted." },
          { id: "d", label: "The port was in VLAN 1, which cannot carry a phone." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the default maximum is 1, a new MAC beyond the maximum is a violation, and the default violation mode, shutdown, puts the port in the err-disabled state. A desk with a phone and a PC behind it needs a maximum of 2 (or more, depending on the platform).",
      },
      {
        id: "recover",
        kind: "order",
        lesson: 1,
        prompt: "Put the steps in order for fixing desk 10 properly.",
        items: [
          { id: "verify", label: "Check the result with show port-security interface" },
          { id: "bounce", label: "Run shutdown, then no shutdown, on the port" },
          { id: "find", label: "Find which devices caused the violation, from the port-security output" },
          { id: "max", label: "Set the maximum to 2 on the port so the phone and PC both fit" },
        ],
        answer: ["find", "max", "bounce", "verify"],
        explanation:
          "Lesson 1: do not just recover an err-disabled port, because it trips again. Find the cause, fix the setting, then bounce the port with shutdown and no shutdown and check it. Remember to save the configuration so sticky addresses survive a reload.",
      },
      {
        id: "trust",
        kind: "single",
        lesson: 2,
        prompt: "Which port should be set with ip dhcp snooping trust on SW1?",
        options: [
          { id: "a", label: "Gi1/0/17, the meeting-room port where the rogue offer arrived." },
          { id: "b", label: "Gi1/0/48, the uplink toward the real DHCP server." },
          { id: "c", label: "Gi1/0/10, Priya's desk port." },
          { id: "d", label: "Every port, so that clients on any port can get an address." },
        ],
        answer: "b",
        explanation:
          "Lesson 2: server messages (Offer, ACK, NAK) are allowed only from trusted ports, so trust the uplink toward the legitimate server and leave access ports untrusted. Trusting the meeting-room port would let the rogue server keep answering.",
      },
      {
        id: "vlan",
        kind: "single",
        lesson: 2,
        prompt: "The status output says snooping is enabled, yet the rogue server could still answer. What is missing?",
        options: [
          { id: "a", label: "Snooping was enabled globally but not on the VLANs, so add ip dhcp snooping vlan 10,20." },
          { id: "b", label: "A DHCP binding database cannot be created until the uplink is shut down." },
          { id: "c", label: "Port security has to be turned off first." },
          { id: "d", label: "Snooping only protects ports in VLAN 1." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: snooping is enabled globally and then per VLAN, and enabling it globally but not on the VLAN means nothing is protected. The status shows the list of VLANs as none.",
      },
      {
        id: "dai-needs",
        kind: "multi",
        lesson: 3,
        prompt: "Which of these are needed before enabling Dynamic ARP Inspection on VLAN 10 without dropping valid hosts?",
        options: [
          { id: "snoop", label: "DHCP snooping running on VLAN 10 so the binding table is populated" },
          { id: "trust", label: "The inter-switch uplink set as trusted for ARP inspection" },
          { id: "acl", label: "An ARP access list for the printers and the file server with static addresses" },
          { id: "psec", label: "Port security turned off on all access ports" },
          { id: "storm", label: "Storm control set to shutdown on every port" },
        ],
        answer: ["snoop", "trust", "acl"],
        explanation:
          "Lesson 3: DAI checks ARP against the DHCP snooping binding table, so the table must exist first. Uplinks between switches are normally trusted, and devices with static addresses are not in the table, so they need an ARP ACL.",
      },
      {
        id: "arp",
        kind: "single",
        lesson: 3,
        prompt: "With DAI on, what happens to the ARP reply from the finance laptop claiming to be 192.0.2.1?",
        options: [
          { id: "a", label: "It is dropped and logged, because the sender IP and MAC do not match a valid record for that port." },
          { id: "b", label: "It is forwarded, because ARP on access ports is never inspected." },
          { id: "c", label: "The laptop is removed from the DHCP snooping binding table." },
          { id: "d", label: "The switch replaces the MAC address with the gateway's." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: DAI intercepts ARP on untrusted ports and checks the IP-to-MAC pairing against the binding table or an ARP ACL. A packet that does not match is dropped and logged, which stops this ARP spoofing attempt.",
      },
      {
        id: "storm",
        kind: "single",
        lesson: 4,
        prompt: "Which broadcast storm-control level on the access ports is best, given the baseline?",
        options: [
          { id: "a", label: "storm-control broadcast level 0.50, below the normal peak so it catches storms early." },
          { id: "b", label: "storm-control broadcast level 5.00, above the 3.5% burst with room to spare." },
          { id: "c", label: "storm-control broadcast level 90.00, just above the loop." },
          { id: "d", label: "No storm control, because spanning tree stops every storm." },
        ],
        answer: "b",
        explanation:
          "Lesson 4: set the threshold above your normal peak with room to spare (the 3.5% power-cut burst) so legitimate bursts are not dropped. It is a damage limiter, not a loop fix, and a limit of 90% would not protect anything. Do not apply the same tight limit to multicast: the video system legitimately uses up to 30%.",
      },
      {
        id: "unused",
        kind: "multi",
        lesson: 5,
        prompt: "Which settings belong in the standard for unused ports such as the meeting-room socket?",
        options: [
          { id: "shut", label: "Administratively shut the port down" },
          { id: "vlan", label: "Put it in an unused VLAN such as 999 that has no Layer 3 interface" },
          { id: "nonego", label: "switchport mode access and switchport nonegotiate" },
          { id: "vlan1", label: "Leave it in VLAN 1 so it is easy to find" },
          { id: "dtp", label: "Leave dynamic trunking on so the port can be reused quickly" },
        ],
        answer: ["shut", "vlan", "nonego"],
        explanation:
          "Lesson 5: every unused port should be shut down, parked in an unused VLAN that goes nowhere (not VLAN 1), and set to access mode with nonegotiate so a host cannot negotiate a trunk. Review the standard regularly, because ports drift.",
      },
      {
        id: "raguard",
        kind: "single",
        lesson: 6,
        prompt: "DHCP snooping and DAI are in place, yet a laptop is advertising itself as the IPv6 router. What is the right protection?",
        options: [
          { id: "a", label: "RA Guard: a host-role policy on the access ports and a router-role policy on the uplink Gi1/0/48." },
          { id: "b", label: "Raise the DAI rate limit, because DAI covers IPv6 Router Advertisements." },
          { id: "c", label: "Turn IPv6 off on every PC, which is the dependable control." },
          { id: "d", label: "Mark every access port with the router role so the RAs are accepted." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: DHCP snooping and DAI protect IPv4 only. RA Guard drops Router Advertisements on ports where no router should be, and the uplink toward the real router gets the router role. Turning IPv6 off on hosts is not a security control, and the router role on a host port removes the protection.",
      },
      {
        id: "gateway-lost",
        kind: "single",
        lesson: 6,
        prompt: "After the RA Guard rollout, the whole finance VLAN loses its IPv6 default gateway. What is the likely cause?",
        options: [
          { id: "a", label: "The uplink was given the host-role policy, so the real router's RAs are dropped." },
          { id: "b", label: "RA Guard changed the VLAN's IPv4 addresses." },
          { id: "c", label: "The binding table was too full." },
          { id: "d", label: "Storm control shut the uplink." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: marking an uplink or router-facing port as a host port drops the real router's RAs and breaks IPv6 for the VLAN. Roll out on a test VLAN first and confirm the real router's RAs still reach hosts before widening.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "link-aggregation",
    slug: "double-the-uplink-capacity",
    ticket: {
      id: "NET-20001",
      title: "Double the Uplink Capacity",
      priority: "High",
      from: "Marta Okafor, Operations Manager",
      request:
        "The link from the floor 2 access switch to the core is full every morning and the nightly backup crawls. Tomas ran two more cables and set up a bundle on Thursday, but the uplink is still slow and one of the cables looks unused. Please find out what is wrong with the bundle and tell me what we can honestly promise the users.",
      requirements: [
        "Use the evidence on this page: Marta's note, the utilisation chart, the bundle summary and log, and the settings of the backup link.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: Uplink still slow after the new cables\n\nHi,\nBefore the change the link ACC-2 to CORE-1 was at about 94% from 08:30 to 11:00. Tomas bundled three cables (ports Gi1/0/46 to 48) into one connection. The backup server (10.20.0.50) copies one big 400 GB file to the NAS (10.20.0.60) every night and the backup team was promised it would now run at three times the speed.\nThanks, Marta",
      },
      {
        id: "summary",
        title: "ACC-2: show etherchannel summary",
        kind: "log",
        body:
          "ACC-2# show etherchannel summary\nFlags:  D - down   P - bundled in port-channel\n        I - stand-alone  s - suspended\n        H - Hot-standby (LACP only)\n        R - Layer3  S - Layer2  U - in use  w - waiting to be aggregated\n\nGroup  Port-channel  Protocol    Ports\n------+-------------+-----------+---------------------------\n1      Po1(SU)         LACP      Gi1/0/46(P)  Gi1/0/47(P)  Gi1/0/48(s)",
      },
      {
        id: "log",
        title: "Log message on ACC-2",
        kind: "log",
        body:
          "%EC-5-CANNOT_BUNDLE2: Gi1/0/48 is not compatible with Gi1/0/46 and will be suspended (speed of Gi1/0/48 is 100M, Gi1/0/46 is 1000M)",
      },
      {
        id: "util",
        title: "Utilisation of the three members at 09:00",
        kind: "table",
        body:
          "Member | Utilisation\nGi1/0/46 | 88%\nGi1/0/47 | 4%\nGi1/0/48 | suspended\n\nHash method on ACC-2: src-dst-mac. Almost all traffic leaves ACC-2 toward CORE-1's single MAC address.",
      },
      {
        id: "backup",
        title: "Settings on the backup link (a separate pair of switches)",
        kind: "table",
        body:
          "Switch | Port | channel-group mode\nSW-DC-A | Gi1/0/1 | passive\nSW-DC-B | Gi1/0/1 | passive",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "What happens to a healthy bundle of three links if one of the member cables is cut?",
        options: [
          { id: "a", label: "The other two members keep carrying traffic and the logical link stays up." },
          { id: "b", label: "The whole bundle goes down until the cable is replaced." },
          { id: "c", label: "Spanning tree blocks the two remaining links to avoid a loop." },
          { id: "d", label: "The bundle turns into a static bundle automatically." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a bundle gives redundancy as well as bandwidth. Spanning tree treats the bundle as one link, and if a member fails the others keep forwarding, usually within a fraction of a second.",
      },
      {
        id: "modes",
        kind: "table",
        lesson: 2,
        prompt: "Say whether a bundle forms for each pair of modes, and why not if it does not.",
        columns: ["One end / other end", "Result"],
        rows: [
          { id: "aa", label: "active / active", cells: [{ id: "aa", column: "Result" }] },
          { id: "pp", label: "passive / passive", cells: [{ id: "pp", column: "Result" }] },
          { id: "on", label: "on / active", cells: [{ id: "on", column: "Result" }] },
          { id: "ap", label: "active / passive", cells: [{ id: "ap", column: "Result" }] },
        ],
        options: [
          { id: "forms", label: "Bundle forms" },
          { id: "nostart", label: "No bundle: neither side starts negotiation" },
          { id: "static", label: "No bundle: static mode does not speak LACP" },
          { id: "pagp", label: "No bundle: PAgP and LACP cannot be mixed" },
        ],
        answer: { aa: "forms", pp: "nostart", on: "static", ap: "forms" },
        explanation:
          "Lesson 2: LACP forms a bundle when at least one end is active. Two passive ends wait for each other forever, and on is a static bundle with no negotiation, so it cannot pair with active or passive.",
      },
      {
        id: "backupfix",
        kind: "single",
        lesson: 2,
        prompt: "The data centre backup bundle uses passive on both switches and never comes up. What is the right fix?",
        options: [
          { id: "a", label: "Set mode active on both ends, which forms reliably and makes a mismatch visible." },
          { id: "b", label: "Set mode on on one end and leave the other passive." },
          { id: "c", label: "Leave both ends passive and add a third cable." },
          { id: "d", label: "Switch one end to PAgP desirable and keep LACP on the other." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: two passive ends never start negotiation. The lesson recommends active on both ends, and reserves static on for equipment that cannot run LACP. Mixing on with active, or PAgP with LACP, is a common failure.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put the work on the floor 2 uplink in a safe order.",
        items: [
          { id: "verify", label: "Check show etherchannel summary for (P) on every member, then save with copy running-config startup-config" },
          { id: "cable", label: "Connect or enable the member ports, only once both ends are configured" },
          { id: "plan", label: "Plan the members: the same two switches, the same speed on every port" },
          { id: "config", label: "Configure both switches: matching members, shared trunk settings on Port-channel1, channel-group 1 mode active" },
        ],
        answer: ["plan", "config", "cable", "verify"],
        explanation:
          "Lesson 3: members must match in speed, duplex and trunk settings, shared settings go on the port-channel interface, and the cables or ports are enabled only after both ends are configured so a half-built bundle cannot cause a loop. Then verify and save.",
      },
      {
        id: "balance",
        kind: "multi",
        lesson: 4,
        prompt: "Which statements about how this bundle shares traffic are true? Pick all that apply.",
        options: [
          { id: "oneflow", label: "One flow, such as the nightly 400 GB copy, uses only one member link" },
          { id: "hash", label: "The switch picks the member from a hash of fields such as addresses and ports" },
          { id: "mac", label: "A MAC-only hash on a link to a single router or firewall can put nearly all traffic on one member" },
          { id: "round", label: "Frames of one conversation are sent out the members in turn" },
          { id: "other", label: "Changing the method on ACC-2 changes it on CORE-1 too" },
          { id: "even", label: "Traffic is always split exactly evenly across the members" },
        ],
        answer: ["oneflow", "hash", "mac"],
        explanation:
          "Lesson 4: a hash keeps each conversation on one link so its frames stay in order, which means one flow never exceeds one member. MAC-only hashing toward a single router or firewall has almost no variety, so one member does the work, and each switch chooses its own method for its own direction.",
      },
      {
        id: "promise",
        kind: "single",
        lesson: 4,
        prompt: "What can Marta honestly tell the backup team about the nightly 400 GB copy?",
        options: [
          { id: "a", label: "A single copy still runs over one member, so it will not be three times faster. The bundle adds capacity for many flows at once, so everyone else gets more room." },
          { id: "b", label: "It will run at three times the speed as soon as the third cable is fixed." },
          { id: "c", label: "It will run at exactly twice the speed once the bundle is static." },
          { id: "d", label: "It will be faster if the bundle is changed to passive on both ends." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: one flow never uses more than one member link. Link aggregation gives many conversations more total room, and a bundle is not a faster single link. Promising the combined speed for one transfer is a listed mistake.",
      },
      {
        id: "flags",
        kind: "table",
        lesson: 5,
        prompt: "Match each flag in the show etherchannel summary legend to its meaning.",
        columns: ["Flag", "Meaning"],
        rows: [
          { id: "p", label: "P", cells: [{ id: "p", column: "Meaning" }] },
          { id: "s", label: "s", cells: [{ id: "s", column: "Meaning" }] },
          { id: "i", label: "I", cells: [{ id: "i", column: "Meaning" }] },
          { id: "d", label: "D", cells: [{ id: "d", column: "Meaning" }] },
        ],
        options: [
          { id: "bundled", label: "Bundled in the port-channel (healthy)" },
          { id: "suspended", label: "Suspended, because the port or the other end does not match" },
          { id: "standalone", label: "Stand-alone, not part of a bundle" },
          { id: "down", label: "Down" },
          { id: "standby", label: "Hot standby: more members than the maximum" },
        ],
        answer: { p: "bundled", s: "suspended", i: "standalone", d: "down" },
        explanation:
          "Lesson 5: P is bundled, s is suspended (usually a mismatch), I is stand-alone, D is down, and H is hot standby when there are more members than the maximum.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 5,
        prompt: "Gi1/0/48 is suspended because it runs at 100M while the others run at 1000M. What do you do?",
        options: [
          { id: "a", label: "Find why that member negotiated 100M (cable, patch or port), fix it so every member matches, then confirm Gi1/0/48 shows (P)." },
          { id: "b", label: "Change the bundle to mode on so the port is forced in." },
          { id: "c", label: "Replace the core switch." },
          { id: "d", label: "Remove Gi1/0/48 and add it again with settings that differ from the others." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a suspended port is a mismatch, and members must match in speed and duplex. The flag already shows a configuration or physical mismatch, so fix the cause at the member, and fix both ends if needed. Forcing the port in with mode on hides the problem, and re-adding a port with different settings repeats it.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "advanced-bgp-policy-and-scale",
    slug: "stop-leaking-customer-routes-to-the-transit-provider",
    ticket: {
      id: "NET-29001",
      title: "We Are Leaking Customer Routes to Our Transit Provider",
      priority: "Urgent",
      from: "Dana Ortiz, network operations lead",
      request:
        "Our transit provider's NOC says we are advertising prefixes that belong to our customers and that they may drop our session. We run AS 64500 and own only 192.0.2.0/24. Two customers peer with us. Find out why this is happening, decide what must go out to the provider, and add the protection we should have had from the start.",
      requirements: [
        "Use the evidence on this page: the provider's complaint, the router output and the policy that is in place.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "complaint",
        title: "Message from the transit provider's NOC",
        kind: "email",
        body:
          "Subject: Unexpected prefixes from AS 64500\n\nYour session at 192.0.2.254 is sending us 198.51.100.0/24 and 203.0.113.0/24 with AS_PATH 64500 64510 and 64500 64511. These are not in your registered route objects. Please filter them within 24 hours or we will apply a prefix limit and shut the session if it is exceeded.",
      },
      {
        id: "sent",
        title: "R1: show ip bgp neighbors 192.0.2.254 advertised-routes",
        kind: "log",
        body:
          "R1# show ip bgp neighbors 192.0.2.254 advertised-routes\n   Network          Next Hop      Path\n*> 192.0.2.0/24     0.0.0.0       i\n*> 198.51.100.0/24  10.9.0.2      64510 i\n*> 203.0.113.0/24   10.9.0.6      64511 i",
      },
      {
        id: "config",
        title: "R1: the BGP configuration",
        kind: "log",
        body:
          "router bgp 64500\n neighbor 192.0.2.254 remote-as 64496\n neighbor 10.9.0.2 remote-as 64510\n neighbor 10.9.0.6 remote-as 64511\n address-family ipv4\n  network 192.0.2.0 mask 255.255.255.0\n  neighbor 192.0.2.254 activate\n  neighbor 10.9.0.2 activate\n  neighbor 10.9.0.6 activate\n  neighbor 192.0.2.254 route-map TO-TRANSIT out\n!\nroute-map TO-TRANSIT permit 10",
      },
      {
        id: "fromisp",
        title: "R1: routes received from the provider (trimmed)",
        kind: "log",
        body:
          "R1# show ip bgp neighbors 192.0.2.254 routes\n   Network            Path\n*> 0.0.0.0/0          64496 i\n*> 10.50.0.0/16       64496 65010 i\n*> 198.51.100.128/25  64496 64999 i\n*> 100.64.0.0/10      64496 64999 i",
      },
    ],
    parts: [
      {
        id: "cause",
        kind: "single",
        lesson: 3,
        prompt: "Why is R1 sending the customers' prefixes to the transit provider?",
        options: [
          { id: "a", label: "The TO-TRANSIT route map has only a permit with no match, so it permits every route R1 learns, which makes R1 a transit network between customers and provider" },
          { id: "b", label: "The customers sent their prefixes with the no-export community" },
          { id: "c", label: "The provider's maximum-prefix limit was too high" },
          { id: "d", label: "R1 prepends its AS number to routes it learns from customers" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: advertise only your own prefixes. A route map that permits everything passes on whatever R1 learned from other neighbours, so R1 carries traffic between the customers and the provider and becomes a transit network, which is a route leak.",
      },
      {
        id: "aspath",
        kind: "single",
        lesson: 3,
        prompt: "Which filter, matched in TO-TRANSIT, allows only routes that originated in AS 64500 itself?",
        options: [
          { id: "a", label: "An AS-path access list that permits ^$ (an empty AS_PATH), used with match as-path" },
          { id: "b", label: "An AS-path access list that permits 64510" },
          { id: "c", label: "A local-preference of 200 on every route" },
          { id: "d", label: "set as-path prepend 64500 on every route" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a route that R1 originates has an empty AS_PATH when it is advertised, while customer routes carry their AS number. Matching ^$ lets only R1's own routes out. Prepending and local preference change preference, not what is allowed.",
      },
      {
        id: "prefixlist",
        kind: "single",
        lesson: 4,
        prompt: "As a second layer, which prefix list, applied outbound, permits only the company's own aggregate?",
        options: [
          { id: "a", label: "ip prefix-list OWN seq 5 permit 192.0.2.0/24 (no ge or le, so only that exact prefix)" },
          { id: "b", label: "ip prefix-list OWN seq 5 permit 0.0.0.0/0 le 32" },
          { id: "c", label: "ip prefix-list OWN seq 5 permit 198.51.100.0/24" },
          { id: "d", label: "ip prefix-list OWN seq 5 permit 192.0.2.0/24 le 32 and a second line permitting 203.0.113.0/24" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: filter by ownership. A prefix list with only the company's own block, matched exactly, is the strictest outbound filter. Permitting 0.0.0.0/0 le 32 permits everything again, and the other options include space that belongs to customers.",
      },
      {
        id: "inbound",
        kind: "multi",
        lesson: 4,
        prompt: "The routes received from the provider include 10.50.0.0/16 and 100.64.0.0/10 and a /25. Which inbound checks should R1 apply to the provider? Pick all that apply.",
        options: [
          { id: "bogon", label: "Reject bogons such as private space (10.0.0.0/8 and its more-specifics) and other reserved blocks" },
          { id: "len", label: "Reject prefixes longer than /24" },
          { id: "default", label: "Accept a default route only when the provider was asked to send one" },
          { id: "maxp", label: "Set maximum-prefix so a leaking neighbour cannot fill the table" },
          { id: "all", label: "Accept everything, because the provider is trusted" },
        ],
        answer: ["bogon", "len", "default", "maxp"],
        explanation:
          "Lesson 4: BGP trusts what neighbours say, so every session needs limits and filters: bogons out, nothing longer than /24, a default only when asked for, and a maximum-prefix limit. 10.50.0.0/16 is private space, and 198.51.100.128/25 is longer than /24.",
      },
      {
        id: "maxprefix",
        kind: "single",
        lesson: 4,
        prompt: "Each customer should send at most five prefixes. Which maximum-prefix setting protects R1 without ending the session on normal growth?",
        options: [
          { id: "a", label: "A limit with headroom (for example 10) and a warning threshold, so a leak is caught and normal growth is not" },
          { id: "b", label: "A limit of exactly 1, so any new prefix ends the session" },
          { id: "c", label: "No limit, because customers are known" },
          { id: "d", label: "A limit of 1,000,000 on customers, to be safe" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: maximum-prefix protects memory and stops a neighbour that leaks a full table. Too tight a limit ends the session on normal growth, and too loose a limit protects nothing.",
      },
      {
        id: "rpki",
        kind: "table",
        lesson: 4,
        prompt: "R1 is told the RPKI state of each received route. Decide what the policy should do with each.",
        columns: ["Route state", "Policy"],
        rows: [
          { id: "valid", label: "Valid: a ROA matches the prefix, length and origin AS", cells: [{ id: "valid", column: "Policy" }] },
          { id: "invalid", label: "Invalid: a ROA exists but the origin AS or length does not match", cells: [{ id: "invalid", column: "Policy" }] },
          { id: "notfound", label: "Not found: no ROA covers the prefix", cells: [{ id: "notfound", column: "Policy" }] },
        ],
        options: [
          { id: "accept", label: "Accept" },
          { id: "reject", label: "Reject" },
          { id: "shut", label: "Shut the whole session down" },
        ],
        answer: { valid: "accept", invalid: "reject", notfound: "accept" },
        explanation:
          "Lesson 4: the usual advice is to reject invalid routes and accept valid and not-found ones, because many prefixes still have no ROA. Origin validation checks only who originated the route, not the whole path.",
      },
      {
        id: "community",
        kind: "single",
        lesson: 2,
        prompt: "Dana wants a customer's route kept inside AS 64500 as a safety net if a filter is ever missed. Which setting does that?",
        options: [
          { id: "a", label: "set community no-export additive in the inbound policy for customer routes, keeping existing communities" },
          { id: "b", label: "set community no-advertise, which stops the route going to the customer's own router too" },
          { id: "c", label: "set community 64500:666" },
          { id: "d", label: "Remove send-community from the transit neighbour so communities are ignored" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the well-known no-export community asks the next AS not to pass the route on, and additive keeps any communities already on it. No-advertise would stop the route being advertised to any peer, including ones that should have it, and 64500:666 means nothing to anyone unless a policy defines it.",
      },
      {
        id: "converge",
        kind: "single",
        lesson: 5,
        prompt: "Dana also wants the session to the provider to fail over quickly if the path breaks while the interface stays up. What helps most?",
        options: [
          { id: "a", label: "BFD on both ends, with neighbor fall-over bfd on R1, because BGP's default hold time can take up to three minutes" },
          { id: "b", label: "Raise the BGP hold time" },
          { id: "c", label: "Turn on route flap damping on the transit routes" },
          { id: "d", label: "BFD on R1 only, since the provider will respond anyway" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: BFD checks the forwarding path in well under a second and tells BGP to tear down the session at once. Both ends must run it with compatible settings. Route flap damping is discouraged by current guidance, and a longer hold time makes detection slower.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "inter-vlan-routing",
    slug: "let-departments-reach-shared-servers",
    ticket: {
      id: "NET-18001",
      title: "Let Departments Reach Shared Servers",
      priority: "High",
      from: "Marta Okafor, Operations Manager",
      request:
        "We split the office into VLANs last month and it did what we wanted: guests are walled off. But now Finance and Staff cannot open the shared folders on the file server, and the new Staff VLAN gets strange addresses. I need every department to reach the file server, the guests to reach the internet only, and nobody to gain access to anything we did not decide on. Please work through the evidence and get the routing right.",
      requirements: [
        "Use the evidence on this page: Marta's note, the VLAN plan, the switch and router output, the host settings and the access list.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: VLANs work, but nobody can reach the file server\n\nHi,\nAfter the VLAN project, a Finance PC can ping its own gateway but cannot open \\\\FILE1 in the Servers VLAN. A Staff laptop in the newly created Staff VLAN shows an address starting 169.254. Hamid wants us to put every desk back on one network \"to make it simple\". I would rather keep the VLANs.\nWe have a Layer 3 core switch, SW1, for the office (about 200 users, with big file copies all day) and a small branch with a single router, R1, and one switch connected to it by one cable.\nThanks, Marta",
      },
      {
        id: "plan",
        title: "VLAN plan",
        kind: "table",
        body:
          "VLAN | Name | Subnet | Gateway\n10 | Finance | 10.10.10.0/24 | 10.10.10.1\n20 | Staff | 10.10.20.0/24 | 10.10.20.1\n30 | Servers | 10.10.30.0/24 | 10.10.30.1\n40 | Guests | 10.10.40.0/24 | 10.10.40.1\n\nFile server FILE1 is 10.10.30.5. The DHCP server is 10.10.30.10, in the Servers VLAN.",
      },
      {
        id: "sw1",
        title: "SW1 output",
        kind: "log",
        body:
          "SW1# show ip interface brief | include Vlan\nVlan10   10.10.10.1   YES manual up    up\nVlan20   10.10.20.1   YES manual up    up\nVlan30   10.10.30.1   YES manual down  down\nVlan40   10.10.40.1   YES manual up    up\n\nSW1# show vlan brief\nVLAN Name        Status    Ports\n10   Finance     active    Gi1/0/1-8\n20   Staff       active    Gi1/0/9-16\n40   Guests      active    Gi1/0/17-20\n\nFILE1 is cabled to Gi1/0/24 and its link is up, but Gi1/0/24 is set to switchport access vlan 30.",
      },
      {
        id: "r1",
        title: "Branch router R1 output",
        kind: "log",
        body:
          "R1# show ip interface brief\nInterface                  IP-Address    OK? Method Status                Protocol\nGigabitEthernet0/0/1       unassigned    YES unset  administratively down down\nGigabitEthernet0/0/1.10    10.20.10.1    YES manual administratively down down\nGigabitEthernet0/0/1.30    10.20.30.1    YES manual administratively down down\n\nThe trunk on the switch side is configured and up, and carries VLANs 10 and 30.",
      },
      {
        id: "hosts",
        title: "Host settings",
        kind: "log",
        body:
          "Staff laptop (VLAN 20):\nPS C:\\> ipconfig\nAutoconfiguration IPv4 Address. . : 169.254.8.14\nSubnet Mask . . . . . . . . . . . : 255.255.0.0\nDefault Gateway . . . . . . . . . :\n\nStaff desktop, set by hand (VLAN 20):\nIPv4 Address. . . . . . . . . . . : 10.10.20.44\nSubnet Mask . . . . . . . . . . . : 255.255.255.0\nDefault Gateway . . . . . . . . . : 10.10.30.1\n\nSW1 interface vlan 20 has no ip helper-address configured.",
      },
      {
        id: "acl",
        title: "Access list on SW1 interface Vlan30 (outbound to servers), after routing was fixed in the lab",
        kind: "log",
        body:
          "SW1# show ip access-lists SERVERS-IN\nExtended IP access list SERVERS-IN\n    10 permit tcp 10.10.20.0 0.0.0.255 host 10.10.30.5 eq 445 (212 matches)\n    20 deny ip any 10.10.30.0 0.0.0.255 (57 matches)\n    30 permit ip any any (1844 matches)\n\nFinance (10.10.10.0/24) still cannot open the file server, although it can ping its gateway and the route to 10.10.30.0/24 is in the table. Guests must stay blocked from the servers.",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Why can a Finance PC not reach FILE1 even though both are on the same switch?",
        options: [
          { id: "a", label: "They are in different VLANs and subnets, and a switch never moves frames between VLANs, so a Layer 3 device must route between them." },
          { id: "b", label: "Two VLANs on one switch share one broadcast domain, so ARP replies collide." },
          { id: "c", label: "VLANs only work between switches, not on a single switch." },
          { id: "d", label: "FILE1 needs a trunk port so that Finance frames reach it." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: each VLAN is its own broadcast domain and subnet, and a switch never moves a frame from one VLAN to another on its own. Something with a Layer 3 interface in each VLAN, a router or Layer 3 switch, has to route the traffic.",
      },
      {
        id: "design",
        kind: "single",
        lesson: 2,
        prompt: "Which design should the headquarters office (about 200 users and heavy file copies) use?",
        options: [
          { id: "a", label: "SVIs on the Layer 3 switch SW1, so inter-VLAN traffic is routed inside the switch." },
          { id: "b", label: "Router on a stick through one router and one trunk cable." },
          { id: "c", label: "Move every desk back into one VLAN." },
          { id: "d", label: "Put an IP address on every access port." },
        ],
        answer: "a",
        explanation:
          "Lessons 2 and 3: router on a stick sends every inter-VLAN packet up and down one shared link, which can become a bottleneck, and suits small networks. A Layer 3 switch routes in hardware without crossing a trunk. Putting every desk in one VLAN removes the separation that was the point.",
      },
      {
        id: "gateways",
        kind: "table",
        lesson: 4,
        prompt: "Pick the default gateway each VLAN's hosts should use.",
        columns: ["Default gateway"],
        rows: [
          { id: "fin", label: "Finance (VLAN 10)", cells: [{ id: "fin-gw", column: "Default gateway" }] },
          { id: "staff", label: "Staff (VLAN 20)", cells: [{ id: "staff-gw", column: "Default gateway" }] },
          { id: "guest", label: "Guests (VLAN 40)", cells: [{ id: "guest-gw", column: "Default gateway" }] },
        ],
        options: [
          { id: "g10", label: "10.10.10.1" },
          { id: "g20", label: "10.10.20.1" },
          { id: "g30", label: "10.10.30.1" },
          { id: "g40", label: "10.10.40.1" },
        ],
        answer: { "fin-gw": "g10", "staff-gw": "g20", "guest-gw": "g40" },
        explanation:
          "Lesson 4: each VLAN has its own gateway, which is the SVI or subinterface address for that VLAN, and it must be in the same subnet as the host. A host cannot use the gateway of another VLAN.",
      },
      {
        id: "config-order",
        kind: "order",
        lesson: 3,
        prompt: "Put the steps in order for routing between the VLANs on SW1.",
        items: [
          { id: "svi", label: "Create interface vlan 10, 20, 30 and 40 with the gateway address on each" },
          { id: "verify", label: "Verify with show ip interface brief and show ip route" },
          { id: "routing", label: "Turn on routing with ip routing" },
          { id: "noshut", label: "Run no shutdown on each SVI" },
          { id: "vlans", label: "Create the VLANs and put the ports in them" },
        ],
        answer: ["routing", "vlans", "svi", "noshut", "verify"],
        explanation:
          "Lesson 3: enable ip routing, make sure the VLANs exist with active ports, give each SVI its gateway address, bring it up with no shutdown, then check that each SVI is up/up and each subnet appears as a connected route.",
      },
      {
        id: "vlan30",
        kind: "single",
        lesson: 3,
        prompt: "Why is Vlan30 down/down on SW1?",
        options: [
          { id: "a", label: "VLAN 30 does not exist on the switch (it is missing from show vlan brief), so the SVI cannot come up even though FILE1's port is cabled." },
          { id: "b", label: "ip routing is turned off, which forces every SVI down." },
          { id: "c", label: "The SVI address 10.10.30.1 is a reserved address." },
          { id: "d", label: "FILE1 has the wrong default gateway." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: an SVI comes up only when its VLAN exists on the switch and at least one port in that VLAN is up. Create VLAN 30 and the port in it (FILE1's Gi1/0/24) will bring Vlan30 up. Vlan10, 20 and 40 are up, so routing is not the cause.",
      },
      {
        id: "r1",
        kind: "single",
        lesson: 2,
        prompt: "At the branch, both subinterfaces on R1 are administratively down. What is the fix?",
        options: [
          { id: "a", label: "Run no shutdown on the physical interface GigabitEthernet0/0/1; the subinterfaces stay down while it is down." },
          { id: "b", label: "Put the subnet addresses on the physical interface instead of subinterfaces." },
          { id: "c", label: "Change the switch port to an access port." },
          { id: "d", label: "Add ip routing on the router." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: forgetting no shutdown on the physical interface is a common mistake, because the subinterfaces stay down while it is down. The physical interface carries no address and must be up, and the switch side must be a trunk.",
      },
      {
        id: "relay",
        kind: "single",
        lesson: 4,
        prompt: "The Staff laptop has a 169.254 address. What is the fix?",
        options: [
          { id: "a", label: "Configure ip helper-address 10.10.30.10 on interface vlan 20, so DHCP requests are relayed to the server in the Servers VLAN." },
          { id: "b", label: "Set the laptop's gateway to 10.10.30.1." },
          { id: "c", label: "Move the laptop into VLAN 30." },
          { id: "d", label: "Disable DHCP and give every Staff device a static address." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a DHCP server in another VLAN needs a relay on the gateway interface, and without it hosts in a new VLAN get no address, shown as 169.254.x.x on Windows. A static address would work but gives up the DHCP scope for the VLAN.",
      },
      {
        id: "wrong-gw",
        kind: "single",
        lesson: 4,
        prompt: "The Staff desktop at 10.10.20.44 cannot reach anything outside its VLAN. What is wrong?",
        options: [
          { id: "a", label: "Its default gateway 10.10.30.1 belongs to the Servers VLAN and is not in its own subnet; it should be 10.10.20.1." },
          { id: "b", label: "Its subnet mask must be 255.255.0.0." },
          { id: "c", label: "10.10.20.44 is a broadcast address." },
          { id: "d", label: "The Staff VLAN needs a second gateway." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: the gateway must be in the same subnet and VLAN as the host. A static address with the gateway copied from another VLAN is one of the most common reasons a host can reach nothing outside its own VLAN.",
      },
      {
        id: "method",
        kind: "order",
        lesson: 5,
        prompt: "Put the troubleshooting steps in order for \"Finance cannot reach the file server\".",
        items: [
          { id: "dest", label: "Check the destination: does the server have a gateway that points back?" },
          { id: "gw", label: "Ping the default gateway from the host" },
          { id: "policy", label: "Check policy: ACLs on the SVI and firewalls on the host" },
          { id: "host", label: "Check the host's address, mask and default gateway" },
          { id: "l3", label: "Check the routing device: ip routing, SVIs up/up, connected routes" },
        ],
        answer: ["host", "gw", "l3", "dest", "policy"],
        explanation:
          "Lesson 5: work from the host outward, one layer at a time: the host's settings, the gateway, the routing device and path, the destination and its return path, and finally policy. Change one thing at a time and retest.",
      },
      {
        id: "policy",
        kind: "single",
        lesson: 5,
        prompt: "Routing is fine, but Finance hits the deny line of SERVERS-IN. What is the right fix?",
        options: [
          { id: "a", label: "Add a permit line for 10.10.10.0/24 to FILE1 on TCP 445 above the deny, and keep the deny for everyone else, including Guests." },
          { id: "b", label: "Remove the access list so everyone can reach the servers." },
          { id: "c", label: "Remove the deny line so Finance can pass, which also opens the Servers VLAN to Guests." },
          { id: "d", label: "Add a static route for 10.10.10.0/24 on SW1." },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 5: the deny line's match count shows policy is blocking Finance. Fix the rule, not the control: permit what was decided (Finance to FILE1 on SMB) and keep the deny, so routing does not open everything. Removing the ACL leaves the network open, and a static route would not change an ACL decision.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "eigrp-and-is-is-awareness",
    slug: "read-an-inherited-eigrp-network",
    ticket: {
      id: "NET-27001",
      title: "Take Over an Inherited EIGRP Network",
      priority: "High",
      from: "Marta Okafor, Operations Manager",
      request:
        "We bought Riverside Print last month and its network now connects to ours. Nobody there wrote anything down, and the only person who knew it left. Their routers run EIGRP, ours run OSPF, and the board wants one standard. Before anyone touches a router, read the evidence, tell me which paths are in use and which are only backups, why the WAN keeps flapping, and how we move Riverside to OSPF without an outage.",
      requirements: [
        "Use the evidence on this page: Marta's note, the topology table from the Riverside hub router R1, the log from last Tuesday, the branch inventory, the provider's note and the migration checklist.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: Riverside network\n\nHi,\nRiverside has a hub router (R1) at its head office and a router at each of its depots. The depots reach head office over leased lines. Last Tuesday the lines flapped and the whole of Riverside, including the order system, stopped for several minutes. A new router at the Eastgate depot (R5) was added the same week and it does not show up on R1 at all.\nThere is no diagram and no password list. The old engineer left a single sentence: \"it is EIGRP, and the AS is 100.\"\nMarta",
      },
      {
        id: "topology",
        title: "show ip eigrp topology on R1 (excerpt) and show ip eigrp neighbors",
        kind: "log",
        body:
          "R1# show ip eigrp topology\nP 10.20.0.0/16, 1 successors, FD is 3072\n        via 10.10.1.2 (3072/2816), GigabitEthernet0/0\n        via 10.10.2.2 (5120/2816), GigabitEthernet0/1\nP 10.30.0.0/16, 1 successors, FD is 3072\n        via 10.10.1.2 (3072/2816), GigabitEthernet0/0\n        via 10.10.2.2 (3584/3328), GigabitEthernet0/1\n\nR1# show ip eigrp neighbors\nH   Address        Interface   Hold  Uptime    SRTT  RTO   Q   Seq\n0   10.10.1.2      Gi0/0       13    41:02:11  1     100   0   88\n1   10.10.2.2      Gi0/1       12    41:02:09  1     100   0   64\n(the Eastgate router, 10.10.5.2, is not listed)\n\nR5# show running-config | section eigrp\nrouter eigrp CORP\n address-family ipv4 unicast autonomous-system 200\n  network 10.10.5.0 0.0.0.255",
      },
      {
        id: "log",
        title: "R1 log, last Tuesday",
        kind: "log",
        body:
          "09:14:02  %DUAL-5-NBRCHANGE: EIGRP-IPv4 100: Neighbor 10.10.3.2 (Gi0/2) is down: holding time expired\n09:14:02  Route 10.40.0.0/16 has no feasible successor and goes active\n09:14:02  Query sent to 6 neighbors for 10.40.0.0/16\n09:14:44  Each depot router passed the query on to its other neighbors\n09:16:02  %DUAL-3-SIA: Route 10.40.0.0/16 stuck-in-active state in EIGRP-IPv4 100. Cleaning up\n09:16:03  %DUAL-5-NBRCHANGE: EIGRP-IPv4 100: Neighbor 10.10.1.2 (Gi0/0) is down: stuck in active\n09:16:03  %DUAL-5-NBRCHANGE: EIGRP-IPv4 100: Neighbor 10.10.2.2 (Gi0/1) is down: stuck in active\n09:21:30  Neighbors re-established, routing table restored",
      },
      {
        id: "branches",
        title: "Branch inventory",
        kind: "table",
        body:
          "Router | Where | Links | Notes\nR2 | Depot North | One leased line to R1 | LAN only behind it\nR3 | Depot South | One leased line to R1, one to Depot West | LAN behind it\nR4 | Depot West | One leased line to R1, one to Depot South | Carries traffic between R1 and R3 when R3's line is busy\nR6 | Depot East | One leased line to R1 | LAN only behind it",
      },
      {
        id: "provider",
        title: "Note from the leased-line provider",
        kind: "email",
        body:
          "Subject: Your circuits\n\nFor your records: our backbone runs IS-IS and your circuits are delivered as layer 3 handoffs. Our core routers use system IDs in the 0100.0000.xxxx range, for example NET 49.0001.0100.0000.0001.00 on the core router serving your head office. You do not need to run IS-IS yourselves; this is only so you can recognize it if you see it in traces or tickets.\nSupport desk",
      },
      {
        id: "checklist",
        title: "Migration checklist from the board",
        kind: "note",
        body:
          "Move Riverside from EIGRP to OSPF.\nNo outage for the order system.\nEvery change must be reversible on the same evening.\nEIGRP routes currently have administrative distance 90; OSPF routes have 110.\nNo site is changed until the OSPF design is reviewed.",
      },
    ],
    parts: [
      {
        id: "adjacency",
        kind: "single",
        lesson: 1,
        prompt: "R5 at Eastgate does not appear in R1's neighbor table. What is the most likely cause?",
        options: [
          { id: "a", label: "R5 is configured with autonomous system 200 but the network uses 100, so no adjacency forms." },
          { id: "b", label: "R5's network statement uses a wildcard mask instead of a subnet mask." },
          { id: "c", label: "EIGRP does not allow more than six neighbors on one router." },
          { id: "d", label: "R5 must first be listed as a feasible successor on R1." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: neighbors must use the same autonomous system number, and a mismatch forms no adjacency and gives no useful log message. The wildcard mask is the correct form for a network statement, and feasible successors are chosen after neighbors form.",
      },
      {
        id: "roles",
        kind: "table",
        lesson: 1,
        prompt: "Read R1's topology table. For each path, pick its role.",
        columns: ["Role"],
        rows: [
          { id: "p20a", label: "10.20.0.0/16 via 10.10.1.2 (3072/2816)", cells: [{ id: "p20a-role", column: "Role" }] },
          { id: "p20b", label: "10.20.0.0/16 via 10.10.2.2 (5120/2816)", cells: [{ id: "p20b-role", column: "Role" }] },
          { id: "p30b", label: "10.30.0.0/16 via 10.10.2.2 (3584/3328)", cells: [{ id: "p30b-role", column: "Role" }] },
        ],
        options: [
          { id: "succ", label: "Successor" },
          { id: "fs", label: "Feasible successor" },
          { id: "nofs", label: "Not a feasible successor" },
        ],
        answer: { "p20a-role": "succ", "p20b-role": "fs", "p30b-role": "nofs" },
        explanation:
          "Lesson 1: the successor has the lowest feasible distance (3072). A backup is a feasible successor only when its reported distance is lower than that feasible distance: 2816 is lower than 3072, so the second path to 10.20.0.0/16 qualifies. The second path to 10.30.0.0/16 reports 3328, which is not lower than 3072, so it fails the condition.",
      },
      {
        id: "active",
        kind: "single",
        lesson: 1,
        prompt: "The link on Gi0/0 fails. What does R1 do for 10.30.0.0/16?",
        options: [
          { id: "a", label: "It switches to 10.10.2.2 at once, because every backup path is used immediately." },
          { id: "b", label: "It has no feasible successor, so the route goes active and R1 queries its neighbors before using any other path." },
          { id: "c", label: "It removes the route permanently until an engineer clears the topology table." },
          { id: "d", label: "It keeps sending traffic to 10.10.1.2 until the holding time expires, then switches without a query." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: with a feasible successor (as for 10.20.0.0/16) the router switches at once with no query. Without one, the route goes active, queries are sent and R1 waits for replies, and a slow answer can leave the route stuck in active.",
      },
      {
        id: "sia",
        kind: "single",
        lesson: 2,
        prompt: "The log shows queries spreading and the route stuck in active. What is the best fix to keep this from happening again?",
        options: [
          { id: "a", label: "Run EIGRP stub on R2 and R6, the depot routers that only have one line and a LAN behind them, so R1 does not send queries to them." },
          { id: "b", label: "Configure eigrp stub on R1, the hub, so it stops asking questions." },
          { id: "c", label: "Raise the autonomous system number on every router so queries are ignored." },
          { id: "d", label: "Turn off all passive interfaces so every router hears about the failure sooner." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a stub tells neighbors not to send it queries, which stops the query at the stub's edge. The stub setting goes on the branch router, not the hub. Summaries toward the core would also hide small failures.",
      },
      {
        id: "stub",
        kind: "table",
        lesson: 2,
        prompt: "Decide which depot routers can safely be configured as EIGRP stubs. Use the branch inventory.",
        columns: ["Decision"],
        rows: [
          { id: "r2", label: "R2, Depot North (one line to R1, LAN only)", cells: [{ id: "r2-d", column: "Decision" }] },
          { id: "r4", label: "R4, Depot West (line to R1 and a line to Depot South)", cells: [{ id: "r4-d", column: "Decision" }] },
          { id: "r6", label: "R6, Depot East (one line to R1, LAN only)", cells: [{ id: "r6-d", column: "Decision" }] },
        ],
        options: [
          { id: "stub", label: "Stub (eigrp stub connected summary)" },
          { id: "keep", label: "Not a stub: it carries traffic between other sites" },
          { id: "none", label: "Remove EIGRP from it and use a static default route" },
        ],
        answer: { "r2-d": "stub", "r4-d": "keep", "r6-d": "stub" },
        explanation:
          "Lesson 2: a stub must never be a transit path. R4 carries traffic between R1 and R3 over its second line, so making it a stub would cut it off from that traffic. R2 and R6 only have a LAN behind them, so they are safe stubs.",
      },
      {
        id: "summary",
        kind: "single",
        lesson: 2,
        prompt: "An engineer adds summary-address 10.20.0.0 255.255.0.0 on R2's uplink. A subnet 10.20.40.0/24 actually lives behind R4. What happens to traffic for it?",
        options: [
          { id: "a", label: "It follows the summary to R2, where the discard route to Null0 (administrative distance 5) drops it unless R2 has a more specific route." },
          { id: "b", label: "It is delivered normally, because a summary never hides specific routes." },
          { id: "c", label: "R2 forwards it to R4 automatically using the autosummary table." },
          { id: "d", label: "R1 rejects the summary because it overlaps an existing route." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a router that creates a summary also installs a discard route to Null0 with administrative distance 5. A summary that covers addresses behind a different router attracts traffic that is then dropped, so summaries must match the real address plan.",
      },
      {
        id: "net",
        kind: "single",
        lesson: 3,
        prompt: "The provider's core router has the NET 49.0001.0100.0000.0001.00. Which part is its system ID?",
        options: [
          { id: "a", label: "49.0001" },
          { id: "b", label: "0100.0000.0001" },
          { id: "c", label: "00" },
          { id: "d", label: "49" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: a NET has an area ID at the front (49.0001), a fixed six-byte system ID (0100.0000.0001) that must be unique in the domain, and a final NSEL byte that is 00 for a router.",
      },
      {
        id: "isis",
        kind: "multi",
        lesson: 4,
        prompt: "The provider says its backbone runs IS-IS. Which statements are true and useful to know?",
        options: [
          { id: "a", label: "IS-IS is common in service provider backbones and in some data center underlays." },
          { id: "b", label: "IS-IS runs directly over layer 2, not over IP, so a layer 3 trace alone will not show its adjacencies." },
          { id: "c", label: "Riverside must migrate its depots to IS-IS to match the provider." },
          { id: "d", label: "IS-IS is the usual choice in small office networks, which is why Riverside should have used it." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lessons 3 and 4: IS-IS is mostly seen inside provider and fabric networks, and it uses its own layer 2 protocol, so you look for it with IS-IS commands such as show isis neighbors. It is awareness only here: it is the provider's internal protocol, and it is rare in enterprise networks.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the migration to OSPF in a safe order.",
        items: [
          { id: "lower", label: "Lower the OSPF distance below 90 on one site at a time" },
          { id: "map", label: "Map every router, link, summary, stub setting and redistribution point" },
          { id: "remove", label: "After a stable period, remove EIGRP and update the documentation" },
          { id: "verify", label: "Compare the OSPF routes with the EIGRP routes prefix by prefix" },
          { id: "design", label: "Design the OSPF areas and summarization points" },
          { id: "parallel", label: "Enable OSPF alongside EIGRP on the same links" },
        ],
        answer: ["map", "design", "parallel", "verify", "lower", "remove"],
        explanation:
          "Lesson 5: map first, design the target, run both protocols in parallel, verify OSPF, then switch by preference one site at a time, and remove EIGRP last. Removing EIGRP first is the classic mistake.",
      },
      {
        id: "ad",
        kind: "single",
        lesson: 5,
        prompt: "OSPF is switched on beside EIGRP on a depot router and nothing changes for users. Why, and how do you move that router to OSPF later?",
        options: [
          { id: "a", label: "OSPF's distance of 110 loses to EIGRP's 90, so EIGRP still carries traffic; later, set the OSPF distance to 80 on that router, and remove the line to roll back." },
          { id: "b", label: "OSPF routes are never installed while EIGRP is running; delete EIGRP first, then OSPF takes over." },
          { id: "c", label: "OSPF has the lower metric, so it should already be used; the router needs a reload to switch." },
          { id: "d", label: "Both protocols share the load equally, so users notice no change; set OSPF's cost to 0 to prefer it." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: administrative distance chooses between protocols, and EIGRP's 90 beats OSPF's 110, which makes a parallel run safe. Lowering OSPF's distance below 90 moves traffic one router at a time, and removing that line returns to EIGRP at once, which meets the board's rollback rule.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "wireless-fundamentals",
    slug: "explain-poor-wi-fi-in-a-conference-room",
    ticket: {
      id: "NET-35001",
      title: "Explain Poor Wi-Fi in a Conference Room",
      priority: "Medium",
      from: "Priya Nair, office manager",
      request:
        "Video meetings in Conference Room B freeze and drop every ten or fifteen minutes. The same laptops are fine at their desks. Please use the numbers from a walk of the room to explain what is wrong, and say what to change.",
      requirements: [
        "Use the evidence on this page: Priya's note, the walk survey and the nearby networks list.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Room B and video calls\n\nRoom B is the glass-walled room at the end of the corridor, next to the kitchenette. The only access point we can see is AP-07, above the lift lobby, behind the concrete core. Calls are worst at lunch time. People say the bars on their laptops still look fine.\nThanks, Priya",
      },
      {
        id: "survey",
        title: "Walk survey of Conference Room B (one laptop, three readings)",
        kind: "table",
        body:
          "Reading | Band | Channel | Signal | Noise floor | SNR\nA: table, door closed | 5 GHz | 52 | -78 dBm | -92 dBm | 14 dB\nB: table, microwave running next door | 2.4 GHz | 6 | -62 dBm | -78 dBm | 16 dB\nC: standing at the door of the corridor | 5 GHz | 36 | -55 dBm | -92 dBm | 37 dB, but airtime is shared with 11 other networks on channel 36\n\nGuidelines your vendor gives: signal -67 dBm or better for voice and video; SNR 25 dB or more.",
      },
      {
        id: "nearby",
        title: "Nearby networks on 2.4 GHz (netsh wlan show networks mode=bssid, trimmed)",
        kind: "log",
        body:
          "AP-07 (ours)     channel 1    -71 dBm\nAP-09 (ours)     channel 6    -80 dBm\nGuest-Cafe       channel 3    -64 dBm\nPrinter-Direct   channel 9    -58 dBm\n\nFloor plan: Room B has glass walls on two sides, the kitchenette on the third and a metal-framed whiteboard wall on the fourth.",
      },
    ],
    parts: [
      {
        id: "snr",
        kind: "single",
        lesson: 5,
        prompt: "In reading A the signal is -78 dBm and the noise floor is -92 dBm. What is the SNR?",
        options: [
          { id: "a", label: "14 dB" },
          { id: "b", label: "170 dB" },
          { id: "c", label: "-14 dB" },
          { id: "d", label: "92 dB" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: SNR is signal minus noise, in dB. -78 minus -92 is 14 dB, below the 25 dB that is considered good. Both numbers are negative dBm, so you subtract the lower from the higher.",
      },
      {
        id: "causes",
        kind: "table",
        lesson: 5,
        prompt: "Match each reading to the most likely cause.",
        columns: ["Reading", "Likely cause"],
        rows: [
          { id: "a", label: "A: signal -78 dBm, noise -92 dBm, 5 GHz", cells: [{ id: "a", column: "Likely cause" }] },
          { id: "b", label: "B: signal -62 dBm, noise -78 dBm, 2.4 GHz, microwave running", cells: [{ id: "b", column: "Likely cause" }] },
          { id: "c", label: "C: signal -55 dBm, SNR 37 dB, 11 other networks on the channel", cells: [{ id: "c", column: "Likely cause" }] },
        ],
        options: [
          { id: "weak", label: "Weak signal: the AP is too far away or a wall is in the way" },
          { id: "noise", label: "A raised noise floor from interference, not a weak signal" },
          { id: "busy", label: "A busy channel: co-channel interference, so devices wait their turn" },
          { id: "cable", label: "A faulty patch cable on the AP" },
        ],
        answer: { a: "weak", b: "noise", c: "busy" },
        explanation:
          "Lesson 5: weak signal points to distance or a wall; a strong signal with a low SNR points to a raised noise floor (a microwave oven sits on 2.4 GHz); strong signal and good SNR but still slow points to a busy channel. Lesson 3 explains co-channel interference as devices taking turns.",
      },
      {
        id: "path",
        kind: "single",
        lesson: 1,
        prompt:
          "A client 10 m from an AP in open space reads -55 dBm. Roughly what do you expect at 20 m in open space, before any wall?",
        options: [
          { id: "a", label: "About -61 dBm, because doubling the distance costs about 6 dB" },
          { id: "b", label: "About -110 dBm, because the signal halves with each metre" },
          { id: "c", label: "About -55 dBm, because distance does not matter indoors" },
          { id: "d", label: "About -52 dBm, because the signal gets stronger further away" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: free-space path loss costs about 6 dB each time the distance doubles. A concrete wall in the path can cost far more, which is why the AP behind the concrete core in Room B reads so weak.",
      },
      {
        id: "bands",
        kind: "multi",
        lesson: 2,
        prompt: "Which statements about the bands are true for this room? Choose all that apply.",
        options: [
          { id: "pen", label: "2.4 GHz reaches furthest and goes through walls best, but it is crowded" },
          { id: "dfs", label: "Short random drops on 5 GHz can be a DFS radar event, because the AP must leave the channel" },
          { id: "worse", label: "Moving a distant client to a higher band does not fix weak coverage and can make it worse" },
          { id: "six", label: "Switching on 6 GHz fixes the room for every laptop, including old ones" },
          { id: "micro", label: "A microwave oven shares 2.4 GHz and can raise the noise floor there" },
        ],
        answer: ["pen", "dfs", "worse", "micro"],
        explanation:
          "Lesson 2: each band trades range against capacity; 2.4 GHz is crowded and shares spectrum with microwave ovens, some 5 GHz channels need DFS, and higher bands lose more power over distance. Only clients that support 6 GHz can use it, so old laptops gain nothing.",
      },
      {
        id: "channels",
        kind: "single",
        lesson: 3,
        prompt:
          "The nearby list shows 2.4 GHz networks on channels 1, 3, 6 and 9. If your own three APs on this floor must avoid overlapping each other on 2.4 GHz, which plan do you set (20 MHz wide)?",
        options: [
          { id: "a", label: "Channels 1, 6 and 11 on 20 MHz" },
          { id: "b", label: "Channels 2, 5 and 9 on 20 MHz" },
          { id: "c", label: "Channels 1, 6 and 11 on 40 MHz" },
          { id: "d", label: "All three on channel 6 so they agree with each other" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: in the United States only channels 1, 6 and 11 do not overlap on 2.4 GHz, and 20 MHz is the right width there. Wider channels leave no room for a clean plan, and putting every AP on one channel makes them share airtime.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 5,
        prompt: "What is the best change for Room B?",
        options: [
          { id: "a", label: "Add or move an access point closer, for example a ceiling AP in or beside Room B, at moderate power" },
          { id: "b", label: "Set AP-07 to maximum power so it shouts through the concrete" },
          { id: "c", label: "Turn off 5 GHz so everyone uses 2.4 GHz next to the microwave" },
          { id: "d", label: "Ask people to stop using video" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: both sides must hear each other, and a laptop transmits at far lower power than an AP, so raising AP power does not fix the link back. Bringing the AP closer fixes the weak signal; lesson 3 adds that cells at lower power avoid overlapping on the same channel.",
      },
      {
        id: "method",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps for presenting this problem in order.",
        items: [
          { id: "remeasure", label: "Re-measure the same spots and show the new signal, noise and SNR" },
          { id: "walk", label: "Walk the room and record signal, noise and channel at each spot" },
          { id: "change", label: "Make the smallest change that addresses the cause" },
          { id: "compare", label: "Compare the numbers with the guidelines (-67 dBm, 25 dB SNR)" },
          { id: "cause", label: "Name the cause: weak signal, high noise or a busy channel" },
        ],
        answer: ["walk", "compare", "cause", "change", "remeasure"],
        explanation:
          "Lesson 5: present the finding as numbers, not as 'Wi-Fi is bad'. Measure, compare with the guidelines, name the cause, change one thing and measure again so you can show it worked.",
      },
      {
        id: "wifi7",
        kind: "single",
        lesson: 6,
        prompt: "Marcus asks whether buying Wi-Fi 7 access points would fix Room B. What do you say?",
        options: [
          { id: "a", label: "Not on its own: the room has a coverage and noise problem, and a faster standard does not make a distant AP closer or an old laptop newer" },
          { id: "b", label: "Yes, Wi-Fi 7 removes the need to place APs near rooms" },
          { id: "c", label: "Yes, because Wi-Fi 7 makes walls transparent to radio" },
          { id: "d", label: "No, because Wi-Fi 7 cannot work in a glass room" },
        ],
        answer: "a",
        explanation:
          "Lesson 6: ask what is broken first. A new standard helps dense sites and new clients, but it does little for coverage holes or old clients, and 6 GHz is absorbed by walls a little more than 5 GHz. Placement comes first.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "ip-multicast",
    slug: "fix-multicast-video-that-works-on-floor-2-only",
    ticket: {
      id: "NET-3401",
      title: "Multicast Video Works on Floor 2 Only",
      priority: "High",
      from: "Dana Whitfield, Facilities Manager",
      request:
        "The camera wall plays fine on floor 2. On floor 3 the same wall starts, then goes black after a few minutes. Both floors use the same cameras and the same core. Please find the cause, fix it and tell me how you know it will stay fixed.",
      requirements: [
        "Use the evidence on this page: Dana's ticket, the show output from both floors and the design table.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "ticket",
        title: "Dana's ticket",
        kind: "email",
        body:
          "Subject: Camera wall black on floor 3\n\nThe cameras send to group 239.10.10.1. Floor 2 (VLAN 20) has played it all week. Floor 3 (VLAN 30) plays for about five minutes after someone opens the wall, then stops. Reopening the wall brings it back for another five minutes. Nobody has changed the cameras.\nDana",
      },
      {
        id: "design",
        title: "How the floors are built",
        kind: "table",
        body:
          "Item | Floor 2 | Floor 3\nVLAN | 20 | 30\nLayer 3 interface for the VLAN | Vlan20 on R1, ip pim sparse-mode | None: layer 2 only, switch SW3\nIGMP snooping | On | On\nRP | 10.255.0.1 (static, same on every router) | Same",
      },
      {
        id: "floor2",
        title: "Floor 2: R1 and SW2",
        kind: "log",
        body:
          "R1# show ip igmp groups\nGroup Address    Interface    Uptime    Expires   Last Reporter\n239.10.10.1      Vlan20       02:14:52  00:02:10  10.20.0.55\n\nSW2# show ip igmp snooping querier\nVlan   IP Address    IGMP Version   Port\n20     10.20.0.1     v2             Gi0/1",
      },
      {
        id: "floor3",
        title: "Floor 3: SW3",
        kind: "log",
        body:
          "SW3# show ip igmp snooping vlan 30\nGlobal IGMP Snooping configuration:\nIGMP snooping : Enabled\nVlan 30:\nIGMP snooping : Enabled\n\nSW3# show ip igmp snooping querier vlan 30\nVlan   IP Address    IGMP Version   Port\n(no querier found)\n\nSW3# show ip igmp snooping groups vlan 30\n(empty)",
      },
    ],
    parts: [
      {
        id: "compare",
        kind: "single",
        lesson: 5,
        prompt: "Floor 2 works and floor 3 does not. What is the best first move?",
        options: [
          { id: "a", label: "Compare the floor 2 and floor 3 VLAN, router interface and IGMP settings side by side" },
          { id: "b", label: "Change the RP address on every router in case it is wrong" },
          { id: "c", label: "Replace the cameras, because they are the common factor" },
          { id: "d", label: "Add a static group join on SW3 and close the ticket" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: when one place works and another does not, the difference between them is the answer. The RP and the cameras are the same on both floors, and a static join only hides the problem.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the checks in the order the lessons suggest, from the receiver back toward the source.",
        items: [
          { id: "rpf", label: "Check RPF for the source with show ip rpf" },
          { id: "igmp", label: "Check the group is learned with show ip igmp groups" },
          { id: "pim", label: "Check PIM neighbors and the entry in show ip mroute" },
          { id: "snoop", label: "Check snooping and the querier on the VLAN" },
          { id: "rp", label: "Check every router agrees on the RP with show ip pim rp mapping" },
        ],
        answer: ["igmp", "snoop", "pim", "rp", "rpf"],
        explanation:
          "Lesson 5: start at the receiver (did the group get joined), then layer 2 snooping and the querier, then PIM and the multicast routing table, then the RP and the source, and RPF last. Change one thing at a time.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 1,
        prompt: "Which finding explains a stream that plays for a few minutes and then stops on floor 3 only?",
        options: [
          { id: "a", label: "Snooping is on in VLAN 30 but nothing sends IGMP queries, so membership is never refreshed and the entry ages out" },
          { id: "b", label: "The group address 239.10.10.1 is link-local and is never routed" },
          { id: "c", label: "The cameras use PIM dense mode, which floor 3 does not support" },
          { id: "d", label: "The RP is on a loopback, which multicast cannot use" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: snooping depends on a querier. With none on the VLAN, members are never asked to refresh and the snooping table entries age out, so the stream stops after a few minutes. 239.0.0.0/8 is the administratively scoped private range, not link-local, and the lessons recommend putting the RP on a loopback.",
      },
      {
        id: "table",
        kind: "table",
        lesson: 1,
        prompt: "Read the evidence. What does each line tell you?",
        columns: ["Line", "Meaning"],
        rows: [
          { id: "f2q", label: "SW2 shows a querier at 10.20.0.1", cells: [{ id: "f2q", column: "Meaning" }] },
          { id: "f3q", label: "SW3 shows no querier on VLAN 30", cells: [{ id: "f3q", column: "Meaning" }] },
          { id: "f3g", label: "SW3 snooping groups for VLAN 30 are empty", cells: [{ id: "f3g", column: "Meaning" }] },
        ],
        options: [
          { id: "router", label: "The router on VLAN 20 asks for membership, so entries are refreshed" },
          { id: "noquery", label: "Nothing on VLAN 30 asks for membership, so it cannot be kept" },
          { id: "expired", label: "No membership is currently recorded, consistent with entries having aged out" },
          { id: "dense", label: "The VLAN is running dense mode" },
        ],
        answer: { f2q: "router", f3q: "noquery", f3g: "expired" },
        explanation:
          "Lesson 1: the router with ip pim sparse-mode on Vlan20 is the IGMP querier for floor 2. VLAN 30 has only layer 2 switches and so no querier, and its empty snooping table is what aged-out membership looks like.",
      },
      {
        id: "fix",
        kind: "multi",
        lesson: 5,
        prompt: "Which changes would fix the cause and keep it fixed? Choose every correct one.",
        options: [
          { id: "sq", label: "Configure a snooping querier for VLAN 30 on SW3" },
          { id: "svi", label: "Give VLAN 30 a router interface with ip pim sparse-mode so the router queries" },
          { id: "static", label: "Add a static IGMP join for the wall on SW3's receiver ports and leave it" },
          { id: "rp", label: "Point floor 3's router at a different RP" },
        ],
        answer: ["sq", "svi"],
        explanation:
          "Lesson 5: put a querier on the VLAN, either a PIM-enabled router interface or a snooping querier on the switch. A static join is a test tool that hides the problem, and the RP is the same on both floors and is not the fault.",
      },
      {
        id: "verify",
        kind: "single",
        lesson: 5,
        prompt: "How do you prove the fix works before closing the ticket?",
        options: [
          { id: "a", label: "Check that the group and a querier now appear, play it on a wired test client, and confirm it is still playing after the IGMP timeout" },
          { id: "b", label: "Play it once and close the ticket" },
          { id: "c", label: "Test from a laptop on Wi-Fi only" },
          { id: "d", label: "Skip testing because the configuration was accepted" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: the fault shows up only after membership would expire, so a single quick play proves nothing. Test with a real wired client past the timeout, and avoid Wi-Fi, which has its own multicast behavior (lesson 4).",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "static-routing",
    slug: "connect-a-small-branch-with-static-routes",
    ticket: {
      id: "NET-23001",
      title: "Connect a Small Branch with Static Routes",
      priority: "High",
      from: "Tomas Reyes, network engineer",
      request:
        "The new Eastside branch opens on Monday with one LAN, a private line to headquarters, a main internet link and a mobile backup link. I set up the branch router BR1 in a hurry. Branch PCs cannot reach most of headquarters, and last week's test shows both internet links carrying traffic when we wanted the second one kept for failure. Please review the routing and tell me what is wrong and what to change.",
      requirements: [
        "Use the evidence on this page: Tomas's note, the address plan, the BR1 configuration and the output from the HQ router.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "plan",
        title: "Address plan",
        kind: "table",
        body:
          "Item | Value\nBranch LAN (BR1 Gi0/0) | 10.30.5.0/24\nPrivate line to HQ (BR1 Gi0/1) | BR1 10.255.0.2/30, HQ-RTR 10.255.0.1/30\nMain internet (BR1 Gi0/2) | BR1 203.0.113.2/30, ISP-A gateway 203.0.113.1\nMobile backup (BR1 Gi0/3) | BR1 198.51.100.2/30, ISP-B gateway 198.51.100.1\nHQ networks | 10.1.0.0/24, 10.1.1.0/24, 10.1.2.0/24, 10.1.3.0/24 (HQ uses only 10.1.0.0 to 10.1.2.0 today)",
      },
      {
        id: "config",
        title: "BR1: what Tomas typed",
        kind: "log",
        body:
          "ip route 10.1.0.0 255.255.255.0 10.255.0.1\nip route 0.0.0.0 0.0.0.0 203.0.113.1\nip route 0.0.0.0 0.0.0.0 198.51.100.1",
      },
      {
        id: "table",
        title: "BR1: show ip route static",
        kind: "log",
        body:
          "BR1# show ip route static\nGateway of last resort is 203.0.113.1 to network 0.0.0.0\n\n      10.0.0.0/8 is variably subnetted\nS        10.1.0.0/24 [1/0] via 10.255.0.1\nS*    0.0.0.0/0 [1/0] via 203.0.113.1\n                [1/0] via 198.51.100.1",
      },
      {
        id: "hq",
        title: "Ping from BR1 and a check on HQ-RTR",
        kind: "log",
        body:
          "BR1# ping 10.1.0.30 source GigabitEthernet0/0\nSending 5, 100-byte ICMP Echos to 10.1.0.30, timeout is 2 seconds:\n.....\nSuccess rate is 0 percent (0/5)\n\nHQ-RTR# show ip route 10.30.5.20\n% Network not in table",
      },
      {
        id: "note",
        title: "Tomas's note",
        kind: "email",
        body:
          "Subject: Eastside branch\n\nBR1 can ping HQ-RTR's 10.255.0.1 fine, and the file server at 10.1.0.30 answers other HQ users. Last week we also lost ISP-A for an hour: Gi0/2 stayed up, the ISP's router behind it was dead, and the branch had no internet even though the backup was available.\nThanks, Tomas",
      },
    ],
    parts: [
      {
        id: "return",
        kind: "single",
        lesson: 1,
        prompt: "BR1 can reach 10.255.0.1, but a ping from the branch LAN to 10.1.0.30 gets no replies and HQ-RTR has no route to 10.30.5.20. What is missing?",
        options: [
          { id: "a", label: "A return route on HQ-RTR for 10.30.5.0/24 via 10.255.0.2" },
          { id: "b", label: "A second default route on BR1" },
          { id: "c", label: "A route for 10.255.0.0/30 on BR1" },
          { id: "d", label: "A default route on HQ-RTR pointing back at 203.0.113.1" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a static route works in one direction only. The far router also needs a route back to your network, or replies are lost. 10.255.0.0/30 is connected on BR1 and does not need a route, and a default route to ISP-A would send replies to the internet.",
      },
      {
        id: "default",
        kind: "single",
        lesson: 2,
        prompt: "BR1 has one way out to the internet at a time. Which route gives it that, without a route for every internet prefix?",
        options: [
          { id: "a", label: "A default route, 0.0.0.0/0, to ISP-A at 203.0.113.1" },
          { id: "b", label: "A static route for each internet prefix the staff visit" },
          { id: "c", label: "A default route on BR1 to HQ-RTR at 10.255.0.1, because HQ is closest" },
          { id: "d", label: "A route to 203.0.113.0/30 via 198.51.100.1" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a stub network with one way out needs only its connected networks plus a default route, the route of last resort. Longest prefix match uses it only when nothing more specific matches.",
      },
      {
        id: "summary",
        kind: "single",
        lesson: 4,
        prompt: "BR1's only HQ route is 10.1.0.0/24. Which single route reaches all four HQ networks and nothing else?",
        options: [
          { id: "a", label: "ip route 10.1.0.0 255.255.252.0 10.255.0.1" },
          { id: "b", label: "ip route 10.1.0.0 255.255.0.0 10.255.0.1" },
          { id: "c", label: "ip route 10.1.1.0 255.255.252.0 10.255.0.1" },
          { id: "d", label: "ip route 10.1.0.0 255.255.255.128 10.255.0.1" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: four contiguous /24 networks starting at 10.1.0.0 are covered by 10.1.0.0/22, mask 255.255.252.0, where the third octet runs from 0 to 3. A /16 covers far more, 10.1.1.0 is not on a /22 boundary, and a /25 covers only half of one network.",
      },
      {
        id: "null",
        kind: "single",
        lesson: 4,
        prompt: "HQ owns 10.1.0.0/22 but nothing exists yet in 10.1.3.0/24. What should HQ-RTR carry to stop traffic for unused addresses bouncing around?",
        options: [
          { id: "a", label: "A null route for the summary: ip route 10.1.0.0 255.255.252.0 Null0" },
          { id: "b", label: "A default route back to BR1" },
          { id: "c", label: "Nothing, because unused addresses are dropped automatically" },
          { id: "d", label: "A static route for 10.1.3.0/24 pointing at BR1" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a summary can include addresses that do not exist yet, and traffic to them may loop or be dropped at the far router. A route to Null0 is a safe sink. Connected networks such as 10.1.0.0/24 still win locally by longest prefix match.",
      },
      {
        id: "floating",
        kind: "single",
        lesson: 3,
        prompt: "Both default routes are installed and the branch shares traffic across the two links. How do you reserve the mobile link for failure?",
        options: [
          { id: "a", label: "Add a higher administrative distance to the backup: ip route 0.0.0.0 0.0.0.0 198.51.100.1 250" },
          { id: "b", label: "Give the backup the same administrative distance as the primary" },
          { id: "c", label: "Point the backup at 203.0.113.1 with distance 250" },
          { id: "d", label: "Delete the primary route and keep both interfaces up" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a floating static route has a higher administrative distance than the route it backs up, so the router keeps only the lowest-distance route per prefix and the backup stays out of the table until the primary disappears. The same distance installs both and shares traffic.",
      },
      {
        id: "tracking",
        kind: "multi",
        lesson: 6,
        prompt: "ISP-A's router died while Gi0/2 stayed up and the primary default route stayed in the table. What is needed so the backup takes over in that case? Pick all that apply.",
        options: [
          { id: "sla", label: "An IP SLA probe to a target that proves the path, such as the provider's gateway, with ip sla schedule so it actually runs" },
          { id: "track", label: "A track object on the probe's reachability" },
          { id: "primary", label: "The track keyword on the primary default route" },
          { id: "backup", label: "The track keyword on the backup route instead" },
          { id: "own", label: "A probe to BR1's own Gi0/2 address" },
          { id: "fast", label: "A probe every second, so a single lost probe fails over at once" },
        ],
        answer: ["sla", "track", "primary"],
        explanation:
          "Lesson 6: a route stays installed while its interface is up, even when the provider path is broken. A scheduled IP SLA probe, a track object on it and the track keyword on the primary route remove the primary when the probe fails, so the floating backup is used. Tracking the backup, probing yourself, or probing too aggressively causes the mistakes the lesson lists, including flapping.",
      },
      {
        id: "symptoms",
        kind: "table",
        lesson: 5,
        prompt: "Match each symptom to the most likely cause.",
        columns: ["Symptom", "Likely cause"],
        rows: [
          { id: "notinstalled", label: "A static route is in the configuration but not in the routing table", cells: [{ id: "notinstalled", column: "Likely cause" }] },
          { id: "fromrouter", label: "Pings from the router itself work, but PCs on the LAN get no reply", cells: [{ id: "fromrouter", column: "Likely cause" }] },
          { id: "shared", label: "Both default routes appear in the table and traffic uses both links", cells: [{ id: "shared", column: "Likely cause" }] },
          { id: "installed", label: "The route is installed but traffic still fails", cells: [{ id: "installed", column: "Likely cause" }] },
        ],
        options: [
          { id: "nexthop", label: "The next hop is unreachable or its interface is down" },
          { id: "noreturn", label: "The far side has no route back to the LAN" },
          { id: "sameAD", label: "The backup has the same administrative distance as the primary" },
          { id: "downstream", label: "The neighbour is down or has no route onward" },
          { id: "mask", label: "The summary mask is too long" },
        ],
        answer: { notinstalled: "nexthop", fromrouter: "noreturn", shared: "sameAD", installed: "downstream" },
        explanation:
          "Lesson 5 and lesson 3: a route in the configuration but not in the table has an unreachable next hop or a down interface. A router's own ping uses the exit interface address, so test with the LAN source and check the return route. Equal distances share traffic, and an installed route with failing traffic points at the neighbour.",
      },
      {
        id: "method",
        kind: "order",
        lesson: 5,
        prompt: "Put the checks in the order the lesson says to work through them when a branch PC cannot reach HQ.",
        items: [
          { id: "hop", label: "Test hop by hop: ping the next hop, then traceroute, then an extended ping from the LAN source" },
          { id: "table", label: "Read the routing table with show ip route for the destination to see what actually won" },
          { id: "layer", label: "Confirm Layer 1 and 2: cabling and link state" },
          { id: "ip", label: "Confirm the interface and its IP address with show ip interface brief" },
        ],
        answer: ["layer", "ip", "table", "hop"],
        explanation:
          "Lesson 5: confirm Layer 1 and 2, confirm the interface and its IP, check the routing table, then test reachability hop by hop. Use a LAN source in the extended ping to show whether the far side has a route back.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "route-control-and-redistribution",
    slug: "merge-two-networks-after-an-acquisition",
    ticket: {
      id: "NET-30001",
      title: "Merge Two Networks After an Acquisition",
      priority: "High",
      from: "Marta Okafor, Operations Manager",
      request:
        "We bought Brightwater Logistics. Our network runs OSPF and theirs runs EIGRP, and for now both stay as they are. A contractor joined them over the weekend, and since then Brightwater cannot reach some of our servers, our core shows a strange default route, and one outage turned into a traffic loop. Read what the contractor left, fix the plan and tell me how to join the two networks safely.",
      requirements: [
        "Use the evidence on this page: Marta's note, the contractor's configuration, the route tables, the outage trace and the guest-Wi-Fi note.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: Brightwater join\n\nHi,\nTwo routers join the networks: B1 at headquarters and B2 in the data center room. Both run OSPF process 1 toward us and EIGRP 100 toward Brightwater. Brightwater uses 172.20.0.0/16 and carves it into /24 subnets, and we use 10.1.0.0/16 and 10.2.0.0/16. The contractor said he would \"redistribute everything everywhere\" so it just works. Please do not let that stand.\nMarta",
      },
      {
        id: "config",
        title: "Contractor's configuration on B1 and B2 (same on both)",
        kind: "log",
        body:
          "ip prefix-list ACQUIRED seq 5 permit 172.20.0.0/16\n!\nrouter ospf 1\n redistribute eigrp 100 metric 20\n!\nrouter eigrp 100\n redistribute ospf 1\n\n(no route maps, no tags, no distribute lists)",
      },
      {
        id: "routes",
        title: "What the routers show",
        kind: "log",
        body:
          "Core R7 (OSPF side):\nR7# show ip route ospf\nO E2  172.20.0.0/16 [110/20] via 10.0.0.1\n(no other 172.20.x.x routes)\nR7# show ip route 0.0.0.0\nO*E2 0.0.0.0/0 [110/20] via 10.0.0.1   <-- should come from our internet edge, not Brightwater\n\nBrightwater router BW1 (EIGRP side):\nBW1# show ip route eigrp\n(no routes to 10.1.0.0/16 or 10.2.0.0/16)\n\nBrightwater's old firewall advertises 0.0.0.0/0 into EIGRP.",
      },
      {
        id: "trace",
        title: "Outage trace, Tuesday 02:10",
        kind: "log",
        body:
          "02:10  The link between R7 and the core switch for 10.2.5.0/24 failed.\n02:10  Traceroute from a Brightwater server to 10.2.5.1:\n 1  172.20.0.1\n 2  10.0.0.1   (B1)\n 3  10.0.1.1   (B2)\n 4  10.0.0.1   (B1)\n 5  10.0.1.1   (B2)\n ... (repeats until TTL expires)\n02:34  Link repaired, traffic normal.",
      },
      {
        id: "guest",
        title: "Guest Wi-Fi at Brightwater",
        kind: "note",
        body:
          "Brightwater's guest VLAN is 10.40.0.0/16. The guest VLAN gateway is router G1, interface Gi0/1 (toward the guests). Guests should leave through the cheaper internet link at 203.0.113.2, which is reached out of Gi0/2. Everyone else uses the main link.\n\nConfiguration found on G1:\nroute-map GUEST-OUT permit 10\n match ip address GUEST-NET\n set ip next-hop 203.0.113.2\ninterface GigabitEthernet0/2\n description Cheaper internet link\n ip policy route-map GUEST-OUT\n\nGuests still leave by the main link.",
      },
    ],
    parts: [
      {
        id: "prefix",
        kind: "multi",
        lesson: 1,
        prompt: "The contractor's prefix list line permits only 172.20.0.0/16. To describe the acquired block and its /24 subnets, you change it to permit 172.20.0.0/16 le 24. Which of these prefixes does the new line match?",
        options: [
          { id: "a", label: "172.20.0.0/16" },
          { id: "b", label: "172.20.5.0/24" },
          { id: "c", label: "172.20.5.128/25" },
          { id: "d", label: "172.21.0.0/16" },
          { id: "e", label: "0.0.0.0/0" },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 1: without le, the entry matches only the /16 itself, which is why the contractor's list would match none of the /24 subnets. With le 24 it matches the /16 and any longer prefix inside it up to /24. A /25 is longer than /24, 172.21.0.0 is outside the block, and 0.0.0.0/0 is only matched by an entry for the default route.",
      },
      {
        id: "implicit",
        kind: "single",
        lesson: 2,
        prompt: "The fixed route map EIGRP-TO-OSPF has one statement: permit 10, match ip address prefix-list ACQUIRED. What happens to a route 10.77.0.0/16 and to the default route learned from EIGRP?",
        options: [
          { id: "a", label: "Both are redistributed, because a permit statement lets every route through." },
          { id: "b", label: "Both are redistributed with their metrics unchanged." },
          { id: "c", label: "Neither is redistributed: they match no statement, so the route map's implicit deny rejects them." },
          { id: "d", label: "Only the default route is redistributed, because it is the shortest prefix." },
        ],
        answer: "c",
        explanation:
          "Lesson 2: a route map ends in an implicit deny, so a route that matches no statement is rejected. That is exactly what keeps Brightwater's default route out; add a permit statement with no match only when you want everything else through.",
      },
      {
        id: "problems",
        kind: "multi",
        lesson: 3,
        prompt: "Why do our core routers see only 172.20.0.0/16 and why does Brightwater see none of our routes? Pick the two faults in the contractor's configuration.",
        options: [
          { id: "subnets", label: "The redistribute command into OSPF has no subnets keyword, so only classful networks are redistributed and most subnets are missed." },
          { id: "metric", label: "The redistribute command into EIGRP has no metric, so the routes are never advertised." },
          { id: "as", label: "EIGRP autonomous system 100 cannot be redistributed because it is a number lower than the OSPF process." },
          { id: "oneway", label: "Redistribution is one direction at a time, so one command covers both protocols." },
        ],
        answer: ["subnets", "metric"],
        explanation:
          "Lesson 3: redistribution into OSPF on IOS needs subnets, and redistribution into EIGRP needs a seed metric (in the command or from default-metric) because the protocols' metrics cannot be compared. Redistribution is one direction per command, so both commands are needed.",
      },
      {
        id: "default",
        kind: "single",
        lesson: 4,
        prompt: "Brightwater's old firewall advertises a default route that now appears in our OSPF network. Which change keeps it out while letting the acquired subnets in?",
        options: [
          { id: "a", label: "Add a prefix list entry permit 0.0.0.0/0 le 32 so the filter is complete." },
          { id: "b", label: "Redistribute through a route map that matches the ACQUIRED prefix list (172.20.0.0/16 le 24), which does not include 0.0.0.0/0." },
          { id: "c", label: "Remove the EIGRP process from B1 and B2 so nothing can be learned." },
          { id: "d", label: "Lower the OSPF cost on R7 so its own default route wins." },
        ],
        answer: "b",
        explanation:
          "Lesson 4: the most precise filter is a route map on the redistribute command, and it should name exactly the routes allowed in. A prefix list with le 32 matches every route, including the default, and changing costs does not stop a bad default from entering.",
      },
      {
        id: "dlist",
        kind: "single",
        lesson: 4,
        prompt: "An engineer wants to hide 172.20.9.0/24 from every OSPF router, and puts a distribute list in on core router R7. What does that do?",
        options: [
          { id: "a", label: "It hides the route from every router in the area, because the LSAs are filtered at R7." },
          { id: "b", label: "It stops R7 from installing the route in its own table, but the LSAs are still flooded and other routers still have it." },
          { id: "c", label: "It removes the route from the EIGRP topology table on B1." },
          { id: "d", label: "It does nothing, because distribute lists cannot be used with OSPF at all." },
        ],
        answer: "b",
        explanation:
          "Lesson 4: in a link-state protocol such as OSPF, a distribute list in changes only the local routing table. To keep a route from other routers, filter where it enters OSPF, in the redistribution route map, or at an ABR.",
      },
      {
        id: "loop",
        kind: "single",
        lesson: 5,
        prompt: "What most likely caused the traffic to bounce between B1 and B2 during the outage?",
        options: [
          { id: "a", label: "A duplicate router ID on B1 and B2." },
          { id: "b", label: "Redistribution in both directions at two boundary routers with no tags or filters, so routes came back into their original protocol through the other router." },
          { id: "c", label: "The OSPF seed cost of 20 is too low." },
          { id: "d", label: "Brightwater's firewall is advertising a default route." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: a route redistributed from A into B at one router and back into A at another returns as an external route with the wrong metric, and traffic can loop or take a worse path, often only when a link fails. Tags and filters stop it, or redistribute at a single point only.",
      },
      {
        id: "tags",
        kind: "table",
        lesson: 5,
        prompt: "Tag 100 marks routes that started in EIGRP; tag 110 marks routes that started in OSPF. Complete the loop-safe route maps. Pick what each statement does.",
        columns: ["Statement does"],
        rows: [
          { id: "oe10", label: "route-map OSPF-TO-EIGRP deny 10 (match tag ...)", cells: [{ id: "oe10-c", column: "Statement does" }] },
          { id: "oe20", label: "route-map OSPF-TO-EIGRP permit 20", cells: [{ id: "oe20-c", column: "Statement does" }] },
          { id: "eo10", label: "route-map EIGRP-TO-OSPF deny 10 (match tag ...)", cells: [{ id: "eo10-c", column: "Statement does" }] },
          { id: "eo20", label: "route-map EIGRP-TO-OSPF permit 20", cells: [{ id: "eo20-c", column: "Statement does" }] },
        ],
        options: [
          { id: "d100", label: "Refuses routes carrying tag 100" },
          { id: "d110", label: "Refuses routes carrying tag 110" },
          { id: "s110", label: "Lets the rest through and sets tag 110" },
          { id: "s100", label: "Lets the rest through and sets tag 100" },
        ],
        answer: { "oe10-c": "d100", "oe20-c": "s110", "eo10-c": "d110", "eo20-c": "s100" },
        explanation:
          "Lesson 5: when redistributing from A into B you set a tag, and when redistributing from B into A you deny any route that carries that tag. A route that came from EIGRP (tag 100) must never be sent back into EIGRP, and one that came from OSPF (tag 110) must never be sent back into OSPF.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the safe rollout in order.",
        items: [
          { id: "second", label: "Add the second boundary router with the same tagged route maps" },
          { id: "maps", label: "Write the route maps with tags, seed metrics and the deny statements" },
          { id: "fail", label: "Shut a link on purpose and check the routing table and a traceroute" },
          { id: "prefix", label: "Write the prefix list for the acquired block" },
          { id: "first", label: "Redistribute at one boundary router only" },
          { id: "check", label: "Check the routes, the tags and the applications" },
        ],
        answer: ["prefix", "maps", "first", "check", "fail", "second"],
        explanation:
          "Lesson 5: redistributing at one point cannot loop, so prove the filters and tags there first, then test the failure cases (a design can loop only when a link fails), and only then add the second boundary router with the same tags.",
      },
      {
        id: "pbr",
        kind: "single",
        lesson: 6,
        prompt: "Guests still leave by the main link. What is wrong with the policy on G1?",
        options: [
          { id: "a", label: "The route map is applied on the outgoing interface Gi0/2, but PBR acts on packets arriving, so it belongs on Gi0/1, the guest-facing interface." },
          { id: "b", label: "A packet that matches no clause is dropped, so guest packets never leave." },
          { id: "c", label: "The next hop 203.0.113.2 must be a loopback address." },
          { id: "d", label: "PBR only works on traffic generated by the router itself." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: ip policy route-map acts on packets as they arrive on an interface, so it goes on the interface where the guest traffic enters. Packets that match no clause are routed normally, not dropped, and the router's own traffic needs the separate local policy command.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "network-security-architecture-sase-and-remote-access",
    slug: "migrate-remote-users-from-vpn-to-ztna",
    ticket: {
      id: "NET-4701",
      title: "Move the Remote Workforce Off the Legacy VPN",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "The VPN concentrator reaches end of life in six months. We have about 1,200 remote staff and contractors. I want them on a ZTNA service without locking anyone out, and I want the old VPN gone by the end. Please review the evidence and tell me how to build the plan, the first policies and the order of the move.",
      requirements: [
        "Use the evidence on this page: Priya's note, the VPN log summary, the draft policy and the pilot results.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Retiring the VPN\n\nHi,\nOur VPN gives every remote user an address on 10.10.0.0/16 and the firewall rule says \"VPN users to everything\". The vendor stops support in six months. Finance wants a quote soon, so I would like to just switch everyone to ZTNA over one weekend and turn the concentrator off on Monday. Can you check that plan?\nThanks,\nPriya",
      },
      {
        id: "vpnlog",
        title: "VPN log summary (last 90 days)",
        kind: "table",
        body:
          "Destination | Protocol / port | Users | Owner\nhr.example.com | HTTPS 443 | 900 | HR\ninvoices.example.com | HTTPS 443 | 310 | Finance\nwiki.example.com | HTTPS 443 | 1,100 | IT\nfiles.example.com | SMB 445 | 240 | IT\nvoice-gw.example.com | SIP and RTP, server-initiated | 85 | Telecoms\nserver admin (RDP and SSH) | 3389 and 22 | 12 | IT infrastructure\nNo owner found | various | 40 | unknown",
      },
      {
        id: "policy",
        title: "Draft ZTNA policy (from the vendor template)",
        kind: "log",
        body:
          "Rule 1: group \"All remote users\" may reach 10.10.0.0/16\nRule 2: no device posture check (\"too hard to deploy\")\nRule 3: MFA required for the admin portal only",
      },
      {
        id: "pilot",
        title: "Pilot results (IT team, 25 users)",
        kind: "log",
        body:
          "Web applications: all 25 reached them, laptop on home internet, VPN disconnected.\nfiles.example.com: mapped drives connect but are slow and drop twice a day.\nvoice-gw.example.com: calls ring but there is no audio.\nTLS inspection: users on the secure web gateway see certificate errors on every site.",
      },
    ],
    parts: [
      {
        id: "model",
        kind: "single",
        lesson: 1,
        prompt: "What is the main security difference between the current VPN rule and a ZTNA policy for the same people?",
        options: [
          { id: "a", label: "The VPN puts the user on the network, so a stolen laptop session can reach the whole subnet; ZTNA grants named applications only, which limits lateral movement." },
          { id: "b", label: "ZTNA encrypts traffic and the VPN does not." },
          { id: "c", label: "ZTNA always needs an inbound port open on the internet, and the VPN does not." },
          { id: "d", label: "There is no difference once the same users are in the same group." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a VPN grants network-level access, often far more than a user needs, while ZTNA grants access to one application at a time and reduces lateral movement. Both encrypt, and ZTNA usually works through outbound connections, so no inbound port is needed.",
      },
      {
        id: "policyfix",
        kind: "multi",
        lesson: 1,
        prompt: "The draft policy copies the VPN rule. Which changes make it a proper ZTNA policy? Pick all that apply.",
        options: [
          { id: "app", label: "Grant access to named applications, for example hr.example.com, instead of 10.10.0.0/16" },
          { id: "group", label: "Grant each application to the user groups that need it, not to all remote users" },
          { id: "posture", label: "Add a device posture check, such as managed, patched and encrypted, and decide what happens when it fails" },
          { id: "mfa", label: "Require single sign-on with multi-factor authentication for every application, not only the admin portal" },
          { id: "range", label: "Keep the IP range rule and add the applications on top of it" },
        ],
        answer: ["app", "group", "posture", "mfa"],
        explanation:
          "Lesson 1: ZTNA verifies each request against identity, device posture and context, and grants named applications by group. Granting by IP range, or skipping posture because it is hard, copies the VPN's wide access into the new system. Lesson 5 adds that the policy is decided before the move.",
      },
      {
        id: "inventory",
        kind: "table",
        lesson: 5,
        prompt: "Sort each application by how hard it is to move, using the VPN log and the pilot results.",
        columns: ["Group"],
        rows: [
          { id: "wiki", label: "wiki.example.com (web, HTTPS)", cells: [{ id: "wiki", column: "Group" }] },
          { id: "files", label: "files.example.com (SMB file shares)", cells: [{ id: "files", column: "Group" }] },
          { id: "voice", label: "voice-gw.example.com (server-initiated SIP and RTP)", cells: [{ id: "voice", column: "Group" }] },
          { id: "admin", label: "Server administration (RDP and SSH)", cells: [{ id: "admin", column: "Group" }] },
        ],
        options: [
          { id: "first", label: "Move first: web application" },
          { id: "test", label: "Needs testing before it moves" },
          { id: "vpn", label: "May stay on a VPN: needs network-level access" },
          { id: "skip", label: "Leave out of the inventory: not used enough to matter" },
        ],
        answer: { wiki: "first", files: "test", voice: "test", admin: "vpn" },
        explanation:
          "Lesson 5: web applications move first, fixed-port and server-initiated applications such as file shares and voice need testing, and anything that needs full network access, like server administration, may stay on a VPN. The pilot showed exactly those problems with the file share and the voice gateway.",
      },
      {
        id: "unknown",
        kind: "single",
        lesson: 5,
        prompt: "The log shows 40 users reaching destinations with no known owner. What should you do before the move?",
        options: [
          { id: "a", label: "Find the owners from the logs and the users, then decide whether each destination moves, stays or is retired; do not turn off the VPN until the logs show no remaining use." },
          { id: "b", label: "Ignore them: if nobody knows the owner, nobody needs it." },
          { id: "c", label: "Copy them into the ZTNA service as an all-access rule so nothing breaks." },
          { id: "d", label: "Retire the VPN first and wait for tickets to show which destinations matter." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: the inventory needs an owner for every application, and the VPN is retired only when its use reaches zero and the owners agree. Finding out in production, or copying an all-access rule, are the mistakes the lesson warns about.",
      },
      {
        id: "plan",
        kind: "order",
        lesson: 5,
        prompt: "Put the migration into the order Priya should follow, instead of one weekend.",
        items: [
          { id: "pilot", label: "Pilot with about 100 users across roles and locations, fix posture and DNS problems" },
          { id: "retire", label: "Check VPN use is zero, then turn off the listener and keep a backup of its configuration" },
          { id: "inv", label: "Export VPN logs, build the application inventory and find owners" },
          { id: "waves", label: "Move departments in waves, each with a success check and a rollback plan" },
          { id: "it", label: "Move the IT team first and publish the most used web applications" },
        ],
        answer: ["inv", "it", "pilot", "waves", "retire"],
        explanation:
          "Lesson 5: start with the inventory, then the IT team, then a pilot, then larger waves with rollback, and retire the VPN last with the old setup running in parallel. A one-weekend switch has no way back if an application fails.",
      },
      {
        id: "pilotfix",
        kind: "table",
        lesson: 2,
        prompt: "Match each pilot problem to its most likely cause or fix.",
        columns: ["Cause or fix"],
        rows: [
          { id: "certs", label: "Certificate errors on every site through the secure web gateway", cells: [{ id: "certs", column: "Cause or fix" }] },
          { id: "dns", label: "Staff using a public DNS over HTTPS service skip the company resolver", cells: [{ id: "dns", column: "Cause or fix" }] },
          { id: "voice", label: "Calls ring but there is no audio through the connector", cells: [{ id: "voice", column: "Cause or fix" }] },
        ],
        options: [
          { id: "ca", label: "The company root certificate used for TLS inspection is not deployed to the devices" },
          { id: "resolver", label: "Set managed devices to use the company filtering resolver and block unmanaged DNS over TLS on TCP 853" },
          { id: "server", label: "A server-initiated protocol does not work through the application proxy and needs testing or a different path" },
          { id: "pop", label: "The point of presence is too far from the user" },
        ],
        answer: { certs: "ca", dns: "resolver", voice: "server" },
        explanation:
          "Lesson 2: TLS inspection needs the company CA certificate on the device, otherwise users see certificate errors. Lesson 4: managed devices should use your resolver, and DoT on TCP 853 can be blocked. Lesson 1: server-initiated protocols are the ones to test behind a connector.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "vlans",
    slug: "separate-departments-with-vlans",
    ticket: {
      id: "NET-1601",
      title: "Separate Departments with VLANs",
      priority: "Normal",
      from: "Priya Nair, Office Manager",
      request:
        "Finance, staff and visitors all plug into SW-HQ-2 and can see each other's machines. Please separate them with VLANs without cutting anyone off. A desk phone sits on port 5, and spare wall sockets should not be a way in.",
      requirements: [
        "Use the evidence on this page: the plan, the port list and the switch output.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "plan",
        title: "Priya's plan",
        kind: "email",
        body:
          "Subject: Who sits where\n\nFinance has two desks (ports 1 and 2). Staff have two desks (ports 3 and 4). Port 5 is a desk with an IP phone and a PC plugged into the phone. Ports 6 to 7 are the visitor sockets in the meeting room. Ports 8 to 24 are wall sockets nobody uses. The switch is SW-HQ-2. Thanks, Priya",
      },
      {
        id: "addressing",
        title: "Addressing plan",
        kind: "table",
        body:
          "VLAN | Name | Subnet\n10 | FINANCE | 10.10.10.0/24\n20 | STAFF | 10.10.20.0/24\n30 | GUEST | 10.10.30.0/24\n150 | VOICE | 10.10.150.0/24\n999 | PARKING | none",
      },
      {
        id: "before",
        title: "SW-HQ-2 before the change",
        kind: "log",
        body:
          "SW-HQ-2# show vlan brief\nVLAN Name                             Status    Ports\n---- -------------------------------- --------- -------------------------------\n1    default                          active    Gi1/0/1, Gi1/0/2, Gi1/0/3, Gi1/0/4\n                                                Gi1/0/5, Gi1/0/6, Gi1/0/7, Gi1/0/8\n1002 fddi-default                     act/unsup\n1003 token-ring-default               act/unsup\n1004 fddinet-default                  act/unsup\n1005 trnet-default                    act/unsup",
      },
      {
        id: "after",
        title: "A colleague's attempt",
        kind: "log",
        body:
          "SW-HQ-2# show vlan brief\nVLAN Name                             Status    Ports\n---- -------------------------------- --------- -------------------------------\n1    default                          active    Gi1/0/1, Gi1/0/2, Gi1/0/6, Gi1/0/7\n10   FINANCE                          active    Gi1/0/3, Gi1/0/4\n20   STAFF                            active\n\nSW-HQ-2# show interfaces GigabitEthernet1/0/5 switchport\nAdministrative Mode: static access\nAccess Mode VLAN: 20 (STAFF)\nVoice VLAN: none",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "After the change, a guest laptop in VLAN 30 pings a Finance PC in VLAN 10 with only the switch between them. What happens, and why?",
        options: [
          { id: "a", label: "It fails: they are separate Layer 2 broadcast domains and traffic between them must go through a router or Layer 3 switch." },
          { id: "b", label: "It works, because both are plugged into the same physical switch." },
          { id: "c", label: "It works, because VLAN IDs only affect broadcasts, not unicast." },
          { id: "d", label: "It fails only until the guest renews its DHCP lease." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a VLAN is a separate Layer 2 broadcast domain, and hosts in different VLANs cannot talk at Layer 2. Routing between them is the job of a router or Layer 3 switch (Module 18), and that is also where access rules belong because VLANs alone are not a security control.",
      },
      {
        id: "wrongports",
        kind: "multi",
        lesson: 5,
        prompt: "Compare the colleague's output with Priya's plan. Select every mistake you can see.",
        options: [
          { id: "a", label: "Ports 3 and 4 (staff) were put in VLAN 10 (Finance) instead of VLAN 20." },
          { id: "b", label: "VLAN 20 exists but has no access ports, so staff are still not where the plan puts them." },
          { id: "c", label: "Port 5 is in VLAN 20 with no voice VLAN, so the phone and its PC share one VLAN." },
          { id: "d", label: "Ports 1 and 2 (Finance) are still in VLAN 1, the default VLAN." },
          { id: "e", label: "VLAN 10 is named FINANCE, which is not allowed." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lessons 2, 3 and 5: show vlan brief shows which ports are in each VLAN. Finance ports 1 and 2 are still in VLAN 1, staff ports 3 and 4 landed in VLAN 10, VLAN 20 has no ports, and port 5 has no voice VLAN. Meaningful names like FINANCE are exactly what lesson 4 asks for.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps in the order you would configure Finance's VLAN and its two ports.",
        items: [
          { id: "save", label: "copy running-config startup-config" },
          { id: "access", label: "switchport mode access, then switchport access vlan 10 on the port range" },
          { id: "range", label: "interface range GigabitEthernet1/0/1 - 2" },
          { id: "vlan", label: "vlan 10, then name FINANCE" },
        ],
        answer: ["vlan", "range", "access", "save"],
        explanation:
          "Lesson 2: create the VLAN first so it exists in the VLAN database, select the ports, make them access ports in that VLAN, then save. Without the save, the VLANs are lost at the next reload.",
      },
      {
        id: "voice",
        kind: "table",
        lesson: 3,
        prompt: "For the desk on port 5, pick what the port carries and how.",
        columns: ["Setting"],
        rows: [
          { id: "pc", label: "The PC behind the phone", cells: [{ id: "pc", column: "Setting" }] },
          { id: "phone", label: "The IP phone", cells: [{ id: "phone", column: "Setting" }] },
          { id: "mode", label: "The port's mode", cells: [{ id: "mode", column: "Setting" }] },
        ],
        options: [
          { id: "dataUntagged", label: "Data VLAN 20, sent untagged" },
          { id: "voiceTagged", label: "Voice VLAN 150, tagged with 802.1Q" },
          { id: "access", label: "Access port with a voice VLAN added" },
          { id: "trunk", label: "Trunk port" },
        ],
        answer: { pc: "dataUntagged", phone: "voiceTagged", mode: "access" },
        explanation:
          "Lesson 3: the phone tags its own traffic with the voice VLAN and passes the PC's frames through untagged, so the PC stays in the data VLAN. The port is still an access port with switchport voice vlan 150, not a trunk.",
      },
      {
        id: "unused",
        kind: "single",
        lesson: 4,
        prompt: "What should be done with unused ports 8 to 24?",
        options: [
          { id: "a", label: "Leave them in VLAN 1 so they work when needed." },
          { id: "b", label: "Put them in the guest VLAN so visitors can use them." },
          { id: "c", label: "Make them access ports in the unrouted PARKING VLAN 999 and shut them down." },
          { id: "d", label: "Delete VLAN 1 so they have nowhere to go." },
        ],
        answer: "c",
        explanation:
          "Lesson 4: park unused ports in a VLAN with no routing and shut them down, so a device plugged into a spare socket lands nowhere useful. VLAN 1 is the default for every port and should not carry user traffic.",
      },
      {
        id: "verify",
        kind: "table",
        lesson: 5,
        prompt: "Match each question to the command that answers it best.",
        columns: ["Command"],
        rows: [
          { id: "all", label: "Which ports are in each VLAN?", cells: [{ id: "all", column: "Command" }] },
          { id: "one", label: "Is port Gi1/0/5 an access port, and which data and voice VLANs does it have?", cells: [{ id: "one", column: "Command" }] },
          { id: "mac", label: "Which port and VLAN did the Finance PC's MAC address appear in?", cells: [{ id: "mac", column: "Command" }] },
        ],
        options: [
          { id: "brief", label: "show vlan brief" },
          { id: "switchport", label: "show interfaces GigabitEthernet1/0/5 switchport" },
          { id: "address", label: "show mac address-table address <mac>" },
          { id: "status", label: "show interfaces status" },
        ],
        answer: { all: "brief", one: "switchport", mac: "address" },
        explanation:
          "Lesson 5: show vlan brief lists each VLAN with its access ports, the switchport output is the most reliable single-port check (including the voice VLAN), and the MAC address table shows where a device was learned. A cable light alone does not tell you the VLAN.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "spanning-tree-protocol",
    slug: "stop-a-network-meltdown",
    ticket: {
      id: "NET-1901",
      title: "Stop a Network Meltdown",
      priority: "Urgent",
      from: "Dana Whitfield, Head of Operations",
      request:
        "At 09:12 everything in the Birchfield office went slow, then dead. Phones, Wi-Fi, the file server, all of it. Facilities say someone tidied the meeting room cabling around 09:10. Get us working, then make sure one cable can never do this again.",
      requirements: [
        "Use the evidence on this page: the symptoms, the switch output and the root election table.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "symptoms",
        title: "What the switches show",
        kind: "log",
        body:
          "SW-ACC-3# show processes cpu | include CPU\nCPU utilization for five seconds: 98%/71%; one minute: 97%\n\nSW-ACC-3# show interfaces GigabitEthernet1/0/14 | include broadcasts\n  Received 48210377 broadcasts (0 multicasts)\n\n%SW_MATM-4-MACFLAP_NOTIF: Host 0050.56aa.1001 in vlan 10 is flapping between port Gi1/0/14 and port Gi1/0/15",
      },
      {
        id: "facilities",
        title: "Facilities' note",
        kind: "email",
        body:
          "Subject: Meeting room cabling\n\nWe replaced the wall plate in the meeting room. The little grey desk switch there (the unmanaged one) now has two cables going into two wall sockets because the old cable was too short. Both go back to SW-ACC-3. Sorry if that matters.",
      },
      {
        id: "root",
        title: "Bridge IDs in VLAN 10",
        kind: "table",
        body:
          "Switch | Priority | MAC address | Role in the design\nCORE1 | 32768 | 00a0.c900.0105 | Core\nCORE2 | 32768 | 00a0.c900.0106 | Core\nSW-ACC-OLD | 32768 | 0004.9a00.1111 | Old access switch in the store room\nSW-ACC-3 | 32768 | 00b0.d000.2222 | Access switch, third floor",
      },
      {
        id: "ports",
        title: "SW-ACC-3 spanning tree, VLAN 10",
        kind: "log",
        body:
          "SW-ACC-3# show spanning-tree vlan 10\nInterface   Role Sts Cost  Prio.Nbr Type\nGi1/0/1     Root FWD 4     128.1    P2p\nGi1/0/2     Altn BLK 4     128.2    P2p\nGi1/0/5     Desg FWD 4     128.5    P2p Edge\nGi1/0/14    Desg FWD 4     128.14   P2p Edge\nGi1/0/15    Desg FWD 4     128.15   P2p Edge",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Why does one extra cable take down the whole office, when the same mistake between two routers would not?",
        options: [
          { id: "a", label: "An Ethernet frame has no time to live, so switches keep flooding looping copies and each pass multiplies broadcasts." },
          { id: "b", label: "Switches stop forwarding when they see the same MAC address twice, so they simply shut down." },
          { id: "c", label: "The unmanaged switch gives out duplicate IP addresses." },
          { id: "d", label: "Routed links also loop forever, but routers hide it." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: frames carry no TTL, so a Layer 2 loop circles until it is broken, and flooding turns each broadcast into thousands. Routed links are protected by the IP TTL, which is why the danger is specific to switched networks.",
      },
      {
        id: "signs",
        kind: "multi",
        lesson: 1,
        prompt: "Select every sign in the evidence that points to a loop and a broadcast storm.",
        options: [
          { id: "a", label: "CPU on SW-ACC-3 is at 98%." },
          { id: "b", label: "Millions of broadcasts have been received on Gi1/0/14." },
          { id: "c", label: "A host MAC address is flapping between Gi1/0/14 and Gi1/0/15." },
          { id: "d", label: "The core switches have different MAC addresses." },
          { id: "e", label: "Gi1/0/2 is in blocking state." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 1: very high switch CPU, climbing broadcast counters and MAC table instability are the classic signs of a storm. A different MAC on each switch is normal, and a blocked redundant port is the intended state, not a fault.",
      },
      {
        id: "response",
        kind: "order",
        lesson: 5,
        prompt: "Put the response in order.",
        items: [
          { id: "protect", label: "Enable BPDU Guard on access ports and set the root deliberately" },
          { id: "why", label: "Work out why spanning tree did not stop the loop" },
          { id: "find", label: "Find the ports with the highest broadcast counts and the suspect link" },
          { id: "remove", label: "Unplug or shut down the offending cable" },
        ],
        answer: ["find", "remove", "why", "protect"],
        explanation:
          "Lessons 1 and 5: first find the busiest ports, then break the loop by removing the cable, then find out why spanning tree did not catch it, and only then add the protections. Re-enabling things before finding the cause only repeats the outage.",
      },
      {
        id: "root",
        kind: "single",
        lesson: 2,
        prompt: "Which switch is the root bridge for VLAN 10 right now?",
        options: [
          { id: "core1", label: "CORE1" },
          { id: "core2", label: "CORE2" },
          { id: "old", label: "SW-ACC-OLD" },
          { id: "acc3", label: "SW-ACC-3" },
        ],
        answer: "old",
        explanation:
          "Lesson 2: the lowest bridge ID wins, and with equal priorities the lowest MAC address decides. 0004.9a00.1111 is the lowest, so the old store room switch is root. That is the accident lesson 2 warns about.",
      },
      {
        id: "fixroot",
        kind: "single",
        lesson: 2,
        prompt: "How do you make CORE1 the root, with CORE2 as the backup?",
        options: [
          { id: "a", label: "spanning-tree vlan 10 priority 4096 on CORE1 and spanning-tree vlan 10 priority 8192 on CORE2." },
          { id: "b", label: "Set priority 4096 on every switch so they are all equally important." },
          { id: "c", label: "Replace CORE1's MAC address with a lower one." },
          { id: "d", label: "Raise the priority of CORE1 to 61440." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: lower the priority of the switch you want as root and give the backup a slightly higher value. The same low priority everywhere brings the election back to MAC addresses, and a higher number makes a switch less likely to win.",
      },
      {
        id: "roles",
        kind: "table",
        lesson: 3,
        prompt: "Read the SW-ACC-3 output and name the role of each port.",
        columns: ["Role"],
        rows: [
          { id: "g1", label: "Gi1/0/1 (Root FWD)", cells: [{ id: "g1", column: "Role" }] },
          { id: "g2", label: "Gi1/0/2 (Altn BLK)", cells: [{ id: "g2", column: "Role" }] },
          { id: "g5", label: "Gi1/0/5 (Desg FWD)", cells: [{ id: "g5", column: "Role" }] },
        ],
        options: [
          { id: "root", label: "The best path from this switch toward the root" },
          { id: "alt", label: "A blocked spare path to the root, ready if the root port fails" },
          { id: "desg", label: "The forwarding port for its segment, toward a downstream device" },
          { id: "broken", label: "A faulty port that should be replaced" },
        ],
        answer: { g1: "root", g2: "alt", g5: "desg" },
        explanation:
          "Lesson 3: Root FWD is the path to the root, Altn BLK is the intended spare, and Desg FWD leads to downstream devices. Blocking is normal for a redundant link, not a fault.",
      },
      {
        id: "protect",
        kind: "multi",
        lesson: 5,
        prompt: "The meeting room port came up as an edge port with no BPDU protection. Select every protection that belongs on the access ports.",
        options: [
          { id: "portfast", label: "PortFast, only on ports that connect to end devices." },
          { id: "bpduguard", label: "BPDU Guard, so a BPDU arriving on a PortFast port shuts it down." },
          { id: "rapid", label: "spanning-tree mode rapid-pvst on every switch." },
          { id: "stpoff", label: "Turn spanning tree off on the access switches to stop the loop." },
          { id: "pfswitch", label: "PortFast on the trunk to the core so it converges faster." },
        ],
        answer: ["portfast", "bpduguard", "rapid"],
        explanation:
          "Lessons 4 and 5: PortFast gets end devices working quickly, and BPDU Guard puts the err-disabled safety net under it, so a switch or looped cable on an edge port shuts that port instead of the network. Rapid PVST+ speeds up convergence. Turning STP off removes the protection, and PortFast belongs only on end-device ports, never on switch links.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "routing-fundamentals",
    slug: "explain-why-traffic-takes-the-wrong-path",
    ticket: {
      id: "NET-2201",
      title: "Explain Why Traffic Takes the Wrong Path",
      priority: "Normal",
      from: "Tomas Reyes, IT Manager",
      request:
        "Traffic from headquarters to one workstation at the Northgate branch (10.20.5.9) is going to an old test link, while the rest of Northgate goes over the WAN as it should. Read the headquarters router's routing table and explain the decision. Do not guess: show me which route won and why.",
      requirements: [
        "Use the evidence on this page: Tomas's note, the routing table and the interface list.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Tomas's note",
        kind: "email",
        body:
          "Subject: Northgate oddity\n\nR-HQ has a WAN router at 10.1.1.2 (OSPF), a VPN backup router at 10.1.1.4, and a test router at 10.1.1.9 that a contractor left behind in the spring. Gi0/2 goes to a second building via 10.1.2.2. Someone also added a backup static route for Northgate last week. Thanks, Tomas",
      },
      {
        id: "table",
        title: "R-HQ routing table",
        kind: "log",
        body:
          "R-HQ# show ip route\nCodes: L - local, C - connected, S - static, O - OSPF\n\nGateway of last resort is 203.0.113.1 to network 0.0.0.0\n\nS*    0.0.0.0/0 [1/0] via 203.0.113.1\n      10.0.0.0/8 is variably subnetted, 6 subnets, 3 masks\nC        10.1.1.0/24 is directly connected, GigabitEthernet0/0\nL        10.1.1.1/32 is directly connected, GigabitEthernet0/0\nO        10.20.0.0/16 [110/30] via 10.1.1.2, 00:42:10, GigabitEthernet0/0\nS        10.20.5.0/24 [1/0] via 10.1.1.9\nO        10.30.0.0/16 [110/20] via 10.1.1.2, 00:42:10, GigabitEthernet0/0\n                      [110/20] via 10.1.1.3, 00:42:10, GigabitEthernet0/0",
      },
      {
        id: "config",
        title: "Static routes in the configuration",
        kind: "log",
        body:
          "ip route 0.0.0.0 0.0.0.0 203.0.113.1\nip route 10.20.5.0 255.255.255.0 10.1.1.9\nip route 10.20.0.0 255.255.0.0 10.1.1.4 130\nip route 10.40.0.0 255.255.0.0 10.1.2.2",
      },
      {
        id: "interfaces",
        title: "Interfaces",
        kind: "table",
        body:
          "Interface | IP address | Status | Protocol\nGigabitEthernet0/0 | 10.1.1.1 | up | up\nGigabitEthernet0/1 | 203.0.113.2 | up | up\nGigabitEthernet0/2 | 10.1.2.1 | down | down",
      },
    ],
    parts: [
      {
        id: "winner",
        kind: "single",
        lesson: 3,
        prompt: "R-HQ receives a packet for 10.20.5.9. Which route does it use?",
        options: [
          { id: "a", label: "The OSPF route 10.20.0.0/16 via 10.1.1.2, because OSPF is a dynamic protocol." },
          { id: "b", label: "The static route 10.20.5.0/24 via 10.1.1.9, because it is the longest matching prefix." },
          { id: "c", label: "The default route, because it has the lowest metric." },
          { id: "d", label: "The floating static route via 10.1.1.4, because it was added last." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: of all the routes that match, the router picks the longest prefix. The /24 covers 10.20.5.0 to 10.20.5.255, so it beats the /16 and the default route. Age and route source do not come into it.",
      },
      {
        id: "dests",
        kind: "table",
        lesson: 2,
        prompt: "Which routing table entry handles each destination?",
        columns: ["Entry used"],
        rows: [
          { id: "d1", label: "10.20.9.9 (another Northgate host)", cells: [{ id: "d1", column: "Entry used" }] },
          { id: "d2", label: "10.20.5.9 (the workstation)", cells: [{ id: "d2", column: "Entry used" }] },
          { id: "d3", label: "8.8.8.8 (a public DNS server)", cells: [{ id: "d3", column: "Entry used" }] },
          { id: "d4", label: "10.1.1.1 (R-HQ's own Gi0/0 address)", cells: [{ id: "d4", column: "Entry used" }] },
        ],
        options: [
          { id: "ospf", label: "O 10.20.0.0/16 via 10.1.1.2" },
          { id: "static24", label: "S 10.20.5.0/24 via 10.1.1.9" },
          { id: "default", label: "S* 0.0.0.0/0 via 203.0.113.1" },
          { id: "local", label: "L 10.1.1.1/32, delivered to the router itself" },
        ],
        answer: { d1: "ospf", d2: "static24", d3: "default", d4: "local" },
        explanation:
          "Lessons 2, 3 and 5: 10.20.9.9 is outside the /24 but inside the /16, 10.20.5.9 matches the /24, a destination only the default route matches goes to the gateway of last resort, and the router's own address matches its /32 local route, so it is not forwarded.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 4,
        prompt: "Put the router's decision steps for one destination in order.",
        items: [
          { id: "metric", label: "Among the routes from the winning source, choose the lowest metric" },
          { id: "ad", label: "Among routes to that exact prefix, choose the lowest administrative distance" },
          { id: "ecmp", label: "If metrics are still equal, install and share traffic across all of them" },
          { id: "prefix", label: "Keep only the matching routes with the longest prefix length" },
        ],
        answer: ["prefix", "ad", "metric", "ecmp"],
        explanation:
          "Lessons 3 and 4: longest prefix comes first, then administrative distance between sources offering the same prefix, then metric within the winning protocol, and equal metrics give equal-cost multipath.",
      },
      {
        id: "ad",
        kind: "single",
        lesson: 4,
        prompt: "The static route has administrative distance 1 and OSPF has 110. Is that why the static /24 won?",
        options: [
          { id: "a", label: "Yes, the lower distance of 1 always beats OSPF." },
          { id: "b", label: "No, the prefixes differ, so distance was never compared. It only breaks ties between routes to the same prefix." },
          { id: "c", label: "Yes, because a metric of 0 beats a metric of 30." },
          { id: "d", label: "No, the static route won because it is connected." },
        ],
        answer: "b",
        explanation:
          "Lessons 3 and 4: administrative distance ranks sources for the exact same prefix. Here the /24 and the /16 are different prefixes, so the longer one wins first. Expecting distance to override longest prefix match is the mistake the lessons warn about.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 3,
        prompt: "The test router is no longer needed. What fixes the Northgate workstation without changing anything else?",
        options: [
          { id: "a", label: "Remove ip route 10.20.5.0 255.255.255.0 10.1.1.9, so 10.20.5.9 falls back to the OSPF /16." },
          { id: "b", label: "Raise the OSPF metric so it is lower than the static route." },
          { id: "c", label: "Add a second default route towards the WAN router." },
          { id: "d", label: "Lower the OSPF administrative distance to 0." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a more specific route overrides a summary and draws traffic off its normal path. Removing the stale /24 lets the /16 learned over the WAN handle 10.20.5.9. Metrics and distances cannot beat a longer prefix.",
      },
      {
        id: "floating",
        kind: "single",
        lesson: 4,
        prompt: "The backup static route ip route 10.20.0.0 255.255.0.0 10.1.1.4 130 does not appear in the table. Why, and is that a mistake?",
        options: [
          { id: "a", label: "It is a floating static route: distance 130 loses to OSPF's 110 for the same prefix, so it stays hidden until the OSPF route disappears." },
          { id: "b", label: "It is a mistake, because every configured static route must always appear in the table." },
          { id: "c", label: "It is hidden because 10.1.1.4 is not a valid address." },
          { id: "d", label: "It is hidden because static routes are always lower priority than OSPF." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a static route with a higher administrative distance than the dynamic route is a simple backup path. Distance 130 is above OSPF's 110 and would appear only if OSPF lost the prefix. A default static route has distance 1, which is why the other static routes do appear.",
      },
      {
        id: "connected",
        kind: "single",
        lesson: 5,
        prompt: "ip route 10.40.0.0 255.255.0.0 10.1.2.2 is configured but not in the table. What explains it?",
        options: [
          { id: "a", label: "Gi0/2 is down/down, so its connected route for 10.1.2.0/24 is gone and the next hop 10.1.2.2 is unreachable." },
          { id: "b", label: "OSPF has a better route to 10.40.0.0/16." },
          { id: "c", label: "Static routes are not allowed for /16 prefixes." },
          { id: "d", label: "The default route hides it." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a connected route exists only while the interface is up/up, and a static route needs a reachable next hop. With Gi0/2 down, the route is not installed. The cable, the other end and the interface status are the first things to check.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "advanced-ospf",
    slug: "scale-ospf-for-a-larger-company",
    ticket: {
      id: "NET-26001",
      title: "Scale OSPF for a Larger Company",
      priority: "High",
      from: "Priya Nair, head of infrastructure",
      request:
        "Northwind Logistics has grown to 70 routers, all in OSPF area 0. Every time a warehouse link flaps, every router recalculates and the core slows down. The routing tables are also full of warehouse subnets and internet routes the branches never need. Redesign the network into areas, tell us which kind of area each one should be, and what to summarize and secure.",
      requirements: [
        "Use the evidence on this page: Priya's note, the address plan and the output from the core router.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "plan",
        title: "Address plan and sites",
        kind: "table",
        body:
          "Site | Addresses | Notes\nHQ and data centre | 10.0.0.0/16 | Core routers R1 and R2\nWarehouse region (12 routers) | 10.1.0.0/24 to 10.1.3.0/24 | Dual-homed to the core through ABR R3\nBranch offices (30 routers) | 10.2.0.0/16 | Each branch has one exit, through ABR R4; no router there redistributes anything\nPartner extranet | 172.16.0.0/16 | Learned by static routes on R5, which sits in the warehouse region",
      },
      {
        id: "db",
        title: "R1: show ip ospf database (trimmed)",
        kind: "log",
        body:
          "R1# show ip ospf database\n            OSPF Router with ID (1.1.1.1) (Process ID 1)\n\n                Router Link States (Area 0)\nLink ID  ADV Router  Age  Seq#  Checksum Link count\n1.1.1.1  1.1.1.1     312  0x80000044  0x00A1B2 5\n... 69 more router LSAs ...\n\n                Summary Net Link States (Area 0)\n... 214 type 3 LSAs ...\n\n                Type-5 AS External Link States\n172.16.0.0  5.5.5.5   88  0x80000003  0x00C4D1  0",
      },
      {
        id: "route",
        title: "A branch router: show ip route ospf (trimmed)",
        kind: "log",
        body:
          "BR12# show ip route ospf\nO IA  10.1.0.0/24 [110/34] via 10.2.0.1\nO IA  10.1.1.0/24 [110/34] via 10.2.0.1\nO IA  10.1.2.0/24 [110/34] via 10.2.0.1\nO IA  10.1.3.0/24 [110/34] via 10.2.0.1\nO E2  172.16.0.0/16 [110/20] via 10.2.0.1\n... 200 more lines ...",
      },
      {
        id: "audit",
        title: "Security review note",
        kind: "email",
        body:
          "Subject: OSPF audit\n\nAny device plugged into a core link can form an OSPF adjacency, and the audit tool captured the current setup: area 0 uses a plain password, shown in clear text in a packet capture. Please fix that as part of the redesign.\nThanks, Priya",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Why does a flapping warehouse link slow every router in the core today?",
        options: [
          { id: "a", label: "Every router in one area holds the same database, so any link change makes all of them run SPF again" },
          { id: "b", label: "OSPF floods link changes through every area but runs SPF only on the ABR" },
          { id: "c", label: "Area 0 is always limited to 30 routers" },
          { id: "d", label: "The warehouse routers use E2 routes, which flap more" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: every router in an area has an identical LSDB and runs SPF on it. A change inside an area makes every router in that area recalculate, and other areas do not rerun SPF for it, which is why splitting the network into areas contains the damage.",
      },
      {
        id: "design",
        kind: "table",
        lesson: 1,
        prompt: "Choose where each part of the network should sit.",
        columns: ["Part of the network", "Area"],
        rows: [
          { id: "core", label: "HQ and data centre core links", cells: [{ id: "core", column: "Area" }] },
          { id: "wh", label: "Warehouse region routers", cells: [{ id: "wh", column: "Area" }] },
          { id: "br", label: "Branch office routers", cells: [{ id: "br", column: "Area" }] },
        ],
        options: [
          { id: "a0", label: "Area 0, the backbone" },
          { id: "a1", label: "Area 1, connected to area 0 through ABR R3" },
          { id: "a2", label: "Area 2, connected to area 0 through ABR R4" },
          { id: "a3", label: "A new area with no link to area 0" },
        ],
        answer: { core: "a0", wh: "a1", br: "a2" },
        explanation:
          "Lesson 1: area 0 is the centre and every other area connects to it through an ABR. Following the addressing plan (10.1.0.0 for the warehouses, 10.2.0.0 for the branches) gives each area a block it can summarize. An area with no connection to area 0 cannot exchange routes.",
      },
      {
        id: "lsa",
        kind: "table",
        lesson: 2,
        prompt: "Match each piece of evidence to the LSA type that carries it.",
        columns: ["What the router learned", "LSA type"],
        rows: [
          { id: "ia", label: "BR12 learns 10.1.0.0/24 from another area", cells: [{ id: "ia", column: "LSA type" }] },
          { id: "ext", label: "R1 learns 172.16.0.0/16 from the router that has the static routes", cells: [{ id: "ext", column: "LSA type" }] },
          { id: "asbr", label: "R4 tells the branch area how to reach R5, the router with the static routes", cells: [{ id: "asbr", column: "LSA type" }] },
          { id: "links", label: "R1 lists its own links and their costs within its area", cells: [{ id: "links", column: "LSA type" }] },
        ],
        options: [
          { id: "t1", label: "Type 1, router LSA" },
          { id: "t3", label: "Type 3, summary LSA" },
          { id: "t4", label: "Type 4, ASBR summary LSA" },
          { id: "t5", label: "Type 5, external LSA" },
          { id: "t7", label: "Type 7, NSSA external LSA" },
        ],
        answer: { ia: "t3", ext: "t5", asbr: "t4", links: "t1" },
        explanation:
          "Lesson 2: an ABR creates type 3 LSAs for prefixes from another area (the O IA routes) and type 4 LSAs so other areas can find the ASBR. The ASBR's static routes become type 5 LSAs shown as O E2, and each router's own links are in its type 1 LSA, which never leaves the area.",
      },
      {
        id: "branchtype",
        kind: "single",
        lesson: 3,
        prompt: "Branch routers have one exit, none of them redistributes anything, and they only need their own routes plus a way out. What type should the branch area be to shrink their tables the most?",
        options: [
          { id: "a", label: "A totally stubby area: area 2 stub no-summary on the ABR, and stub on every router inside" },
          { id: "b", label: "An NSSA, because the branches are small" },
          { id: "c", label: "A normal area with area 2 stub only on the ABR" },
          { id: "d", label: "Area 0 as a stub area" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a stub area blocks type 4 and 5 LSAs, and no-summary on the ABR also blocks type 3 LSAs, so the branches keep only their own routes and a default route. Every router in the area must be set the same, or adjacencies fail. An NSSA is for an area that contains a redistributing router, and area 0 cannot be a stub.",
      },
      {
        id: "nssa",
        kind: "single",
        lesson: 3,
        prompt: "R5 sits in the warehouse area and redistributes the partner extranet. What area type lets the warehouse area stop receiving other external routes and still carry R5's routes?",
        options: [
          { id: "a", label: "An NSSA, where R5's routes travel as type 7 LSAs and the ABR converts them to type 5" },
          { id: "b", label: "A stub area, because stub areas allow an ASBR" },
          { id: "c", label: "A totally stubby area, which allows type 5 LSAs from inside" },
          { id: "d", label: "Area 0" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a stub area cannot contain an ASBR. A not-so-stubby area blocks type 5 LSAs from outside but lets an internal ASBR send type 7 LSAs, which the ABR converts to type 5 for the rest of OSPF. It does not get a default route automatically, so add default-information-originate on the ABR.",
      },
      {
        id: "summary",
        kind: "single",
        lesson: 4,
        prompt: "Which command on ABR R3 hides warehouse link flaps from the backbone by advertising the whole warehouse block as one route?",
        options: [
          { id: "a", label: "area 1 range 10.1.0.0 255.255.252.0" },
          { id: "b", label: "summary-address 10.1.0.0 255.255.252.0" },
          { id: "c", label: "area 0 range 10.1.0.0 255.255.252.0" },
          { id: "d", label: "area 1 range 10.1.0.0 255.255.0.0" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: inter-area summarization uses area range on the ABR, and the area number is the area the routes come from, area 1 here. Four contiguous /24 networks from 10.1.0.0 fit 10.1.0.0/22. summary-address is for external routes on an ASBR, and a /16 would cover far more than the warehouses own.",
      },
      {
        id: "ext",
        kind: "multi",
        lesson: 4,
        prompt: "Which statements about summarization on this network are true? Pick all that apply.",
        options: [
          { id: "abr", label: "Inter-area summaries are configured on the ABR" },
          { id: "asbr", label: "External routes such as 172.16.0.0/16 are summarized on the ASBR with summary-address" },
          { id: "discard", label: "The ABR installs a discard route to Null0 for the summary" },
          { id: "auto", label: "OSPF summarizes on its own once areas are created" },
          { id: "any", label: "An area range can be configured on any router in the area" },
        ],
        answer: ["abr", "asbr", "discard"],
        explanation:
          "Lesson 4: summarization happens only at area borders, on an ABR for inter-area routes and on an ASBR for external routes, and the ABR adds a discard route so traffic for unused addresses in the block does not loop. OSPF never summarizes automatically.",
      },
      {
        id: "auth",
        kind: "single",
        lesson: 5,
        prompt: "The audit found a clear-text password in packet captures. What should replace it on the core links?",
        options: [
          { id: "a", label: "Cryptographic authentication with a shared key on both ends of each link, with HMAC-SHA where supported" },
          { id: "b", label: "A longer simple password" },
          { id: "c", label: "Authentication on one router only, to avoid an outage" },
          { id: "d", label: "No authentication, because passive interfaces are enough" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a simple password is sent in clear text in every OSPF packet. Cryptographic authentication adds a digest calculated from a shared key and never sends the key. Both neighbours must use the same type, key ID and key, or the adjacency does not form. It authenticates neighbours; it does not encrypt routing data.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "first-hop-redundancy",
    slug: "make-the-default-gateway-survive-a-failure",
    ticket: {
      id: "NET-32001",
      title: "Make the Default Gateway Survive a Failure",
      priority: "High",
      from: "Marcus Bell, IT manager",
      request:
        "When the core router CORE1 rebooted for a software update on Tuesday, every user on VLAN 10 lost the network for the whole reboot, even though CORE2 was running next to it. We want the gateway to fail over automatically, to prefer CORE1, and to move to CORE2 if CORE1's uplink fails. Please review what we have, design it, and tell us how to prove it works.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the DHCP scope, the router interfaces and the HSRP output.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Tuesday's outage\n\nVLAN 10 is 10.10.10.0/24. CORE1 is 10.10.10.2 and CORE2 is 10.10.10.3. Both are Cisco IOS XE and both reach the rest of the company. During the reboot every PC lost the network until CORE1 came back, and we had to wait.\nThanks, Marcus",
      },
      {
        id: "dhcp",
        title: "DHCP scope for VLAN 10",
        kind: "table",
        body:
          "Setting | Value\nNetwork | 10.10.10.0/24\nRange | 10.10.10.50 to 10.10.10.200\nDefault gateway | 10.10.10.2\nDNS servers | 10.20.0.10, 10.20.0.11",
      },
      {
        id: "config",
        title: "A trial configuration someone tried on both routers",
        kind: "log",
        body:
          "CORE1:\ninterface Vlan10\n ip address 10.10.10.2 255.255.255.0\n standby version 1\n standby 10 ip 10.10.10.1\n standby 10 priority 110\n\nCORE2:\ninterface Vlan10\n ip address 10.10.10.3 255.255.255.0\n standby version 2\n standby 10 ip 10.10.10.1",
      },
      {
        id: "show",
        title: "show standby brief on each router",
        kind: "log",
        body:
          "CORE1# show standby brief\nInterface   Grp  Pri P State   Active   Standby  Virtual IP\nVl10        10   110   Active  local    unknown  10.10.10.1\n\nCORE2# show standby brief\nInterface   Grp  Pri P State   Active   Standby  Virtual IP\nVl10        10   100   Active  local    unknown  10.10.10.1",
      },
    ],
    parts: [
      {
        id: "gateway",
        kind: "single",
        lesson: 1,
        prompt: "Why did every PC lose the network when CORE1 rebooted, even though CORE2 was up?",
        options: [
          { id: "a", label: "The DHCP scope hands out CORE1's real address as the default gateway, so hosts have a single point of failure" },
          { id: "b", label: "CORE2 was not running a routing protocol" },
          { id: "c", label: "The PCs choose a new gateway on their own after a few seconds" },
          { id: "d", label: "The virtual IP 10.10.10.1 was already in use" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: hosts do not run routing protocols and do not move to another router on their own. The default gateway must be the shared virtual address, never one router's real address, or the redundancy does nothing for that host.",
      },
      {
        id: "dhcpfix",
        kind: "single",
        lesson: 1,
        prompt: "What should the DHCP scope hand out as the default gateway once the group is in place?",
        options: [
          { id: "a", label: "10.10.10.1, the virtual IP" },
          { id: "b", label: "10.10.10.2, because CORE1 is preferred" },
          { id: "c", label: "10.10.10.3, because CORE2 has been quiet" },
          { id: "d", label: "Both 10.10.10.2 and 10.10.10.3 as two gateways" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: hosts use the virtual IP, and one router at a time answers for it. Leases already issued keep working through a failover because the virtual IP and MAC do not change, though existing clients pick up the new gateway only when they renew or are changed.",
      },
      {
        id: "protocol",
        kind: "single",
        lesson: 3,
        prompt: "CORE1 and CORE2 are both Cisco. A vendor-neutral switch will join the VLAN next year. Which protocol choices are correct?",
        options: [
          { id: "a", label: "HSRP works for the two Cisco routers now, and VRRP is the open standard to use if a different vendor must join the group" },
          { id: "b", label: "VRRP is Cisco proprietary and HSRP is the open standard" },
          { id: "c", label: "HSRP works the same on every vendor's devices" },
          { id: "d", label: "VRRP uses UDP port 1985" },
        ],
        answer: "a",
        explanation:
          "Lessons 2 and 3: HSRP is Cisco proprietary and VRRP (RFC 5798) is the open standard, so VRRP is the choice for a mixed-vendor network. HSRP hellos use UDP port 1985, while VRRP advertisements use IP protocol 112.",
      },
      {
        id: "version",
        kind: "single",
        lesson: 2,
        prompt: "In the trial configuration, show standby brief says both routers are Active and neither sees a standby. What is the cause?",
        options: [
          { id: "a", label: "CORE1 runs HSRP version 1 and CORE2 runs version 2, so they never see each other's hellos and both become active" },
          { id: "b", label: "Priority 110 is too high for HSRP" },
          { id: "c", label: "The group number should be 1 on one router and 10 on the other" },
          { id: "d", label: "HSRP requires the real addresses to be in different subnets" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: both routers in a group must use the same version. Version 1 and 2 hellos go to different multicast addresses, so each router thinks it is alone and becomes active.",
      },
      {
        id: "preempt",
        kind: "single",
        lesson: 4,
        prompt: "Marcus wants CORE1 to be active whenever it is healthy. CORE1 reboots and CORE2 becomes active. After CORE1 comes back, what is needed for CORE1 to take the role back?",
        options: [
          { id: "a", label: "standby 10 preempt on CORE1, with a preempt delay so its routing table has time to fill first" },
          { id: "b", label: "Nothing, because HSRP preempts by default" },
          { id: "c", label: "A lower priority on CORE1" },
          { id: "d", label: "standby 10 preempt on CORE2 only" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: HSRP preemption is off by default, so a higher-priority router that boots later does not take over. Add preempt, and use a delay such as preempt delay minimum 60 so the returning router is ready before traffic moves to it. VRRP preempts by default.",
      },
      {
        id: "tracking",
        kind: "single",
        lesson: 4,
        prompt: "CORE1 is priority 110, CORE2 is 100 with preempt, and CORE1 tracks its uplink. CORE1's uplink fails while its VLAN 10 interface stays up. What decrement makes CORE2 take over?",
        options: [
          { id: "a", label: "A decrement of 20 or more, so CORE1 falls to 90 or less, below CORE2's 100" },
          { id: "b", label: "A decrement of 5, because any decrease triggers a change" },
          { id: "c", label: "No decrement is needed, because the active router steps down when it loses an uplink" },
          { id: "d", label: "A decrement of 10 with CORE2 left at priority 100, which leaves them tied" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: for tracking to work, the decrement must drop the active router below the standby, and the standby needs preempt to take over. A decrement of 10 from 110 leaves CORE1 at 100, tied with CORE2, so the tie is settled by the higher real IP address, not by your design.",
      },
      {
        id: "design",
        kind: "table",
        lesson: 4,
        prompt: "Choose the setting that completes the design for each router.",
        columns: ["Router", "Setting"],
        rows: [
          { id: "core1", label: "CORE1: preferred active router for VLAN 10", cells: [{ id: "core1", column: "Setting" }] },
          { id: "core2", label: "CORE2: backup that must take over when CORE1's uplink fails", cells: [{ id: "core2", column: "Setting" }] },
        ],
        options: [
          { id: "c1", label: "Priority 110, preempt with a delay, and track the uplink with a decrement of 20" },
          { id: "c2", label: "Default priority 100 and preempt" },
          { id: "c3", label: "Priority 90 and no preempt" },
          { id: "c4", label: "Priority 255 and no tracking" },
        ],
        answer: { core1: "c1", core2: "c2" },
        explanation:
          "Lesson 4: the preferred router gets the higher priority, preempt and tracking that pushes it below the standby when its uplink fails, and the standby needs preempt to take over. A router without preempt will not take the role even when its priority is higher.",
      },
      {
        id: "test",
        kind: "order",
        lesson: 5,
        prompt: "Put the failover test in the order the lesson gives, using a maintenance window.",
        items: [
          { id: "fail", label: "Shut the tracked uplink on CORE1 and watch the ping and the new state on CORE2" },
          { id: "start", label: "Record the starting state on both routers with show standby brief, and start a continuous ping from a PC to an address beyond the gateway" },
          { id: "restore", label: "Restore the uplink, confirm CORE1 takes the active role back as intended, and write down the failover time and results" },
          { id: "arp", label: "Check on the PC that the gateway and its MAC address are unchanged" },
        ],
        answer: ["start", "fail", "arp", "restore"],
        explanation:
          "Lesson 5: verify the starting state, cause the failure, watch the takeover, then restore and check the final state. Real traffic proves the result, not only show output, and the virtual MAC should not change for the host.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "site-surveys-and-planning",
    slug: "plan-wi-fi-for-a-warehouse",
    ticket: {
      id: "NET-38001",
      title: "Plan Wi-Fi for a Warehouse",
      priority: "High",
      from: "Tomas Reyes, warehouse operations manager",
      request:
        "We are opening a new 12,000 square metre warehouse with tall metal shelving and handheld scanners that must not drop while pickers walk the aisles. Plan the survey, the channels and the power, find what will interfere, and tell us what to write down before sign-off.",
      requirements: [
        "Use the evidence on this page: Tomas's brief, the site facts and the draft plan from the last contractor.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "brief",
        title: "Tomas's brief",
        kind: "email",
        body:
          "Subject: New warehouse Wi-Fi\n\nPickers use 5 GHz handheld scanners with one antenna each, and they walk the long aisles all day. Scanners must roam without dropping a session. Office staff use laptops. The building is not stocked yet; the racking goes in next month and will be full of stock by March.\nThanks, Tomas",
      },
      {
        id: "site",
        title: "Site facts",
        kind: "table",
        body:
          "Item | Value\nFloor area | 12,000 square metres\nCeiling height | 9 m\nRacking | full-height metal shelving, long aisles\nScanners | 60 now, 120 planned, 5 GHz, one antenna, about 12 dBm transmit power\nTargets | -67 dBm signal and 25 dB SNR in every aisle, roaming without dropped sessions\nKnown noise | a microwave oven in the break room, a neighbour's wireless camera on 2.4 GHz",
      },
      {
        id: "draft",
        title: "Draft plan from the last contractor",
        kind: "log",
        body:
          "Plan: 12 APs at maximum power (23 dBm), 2.4 GHz on channels 1, 3, 6, 9 and 11 at 40 MHz, 5 GHz at 80 MHz. Placement from a predictive survey run on the empty building with default wall values. No post-deployment survey budgeted. Plan kept in the contractor's email.",
      },
    ],
    parts: [
      {
        id: "capacity",
        kind: "single",
        lesson: 1,
        prompt: "Which statement describes the design goal best?",
        options: [
          { id: "a", label: "Meet coverage and capacity: a usable signal in every aisle and enough airtime for 120 scanners to work at once" },
          { id: "b", label: "Meet coverage only: if every aisle shows full signal bars, the design is done" },
          { id: "c", label: "Raise AP power until the whole building shows -50 dBm" },
          { id: "d", label: "Plan for the number of staff rather than the number of devices" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: coverage and capacity are separate goals. Wi-Fi is shared and half duplex, so airtime is the scarce resource, and you plan for devices, not people, with the weakest device in mind.",
      },
      {
        id: "weakest",
        kind: "single",
        lesson: 1,
        prompt: "Whose radio should you design and survey for?",
        options: [
          { id: "a", label: "The one-antenna scanner, because the weakest device that has to work sets the limit" },
          { id: "b", label: "The office laptops, because they have the strongest radios" },
          { id: "c", label: "The AP, because it transmits at the highest power" },
          { id: "d", label: "Any device, because radios are all the same" },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 2: a laptop with a strong adapter makes a weak scanner's coverage look better than it is. Survey with the client you will support, or one with similar radios and antennas.",
      },
      {
        id: "survey",
        kind: "table",
        lesson: 2,
        prompt: "Match each survey step to the type of survey that fits.",
        columns: ["Step", "Survey type"],
        rows: [
          { id: "early", label: "Place APs on the floor plan and see a heat map before anything is bought", cells: [{ id: "early", column: "Survey type" }] },
          { id: "stick", label: "Put a real AP on a pole at the planned height and walk the aisles", cells: [{ id: "stick", column: "Survey type" }] },
          { id: "energy", label: "Find non-Wi-Fi energy such as the break-room microwave", cells: [{ id: "energy", column: "Survey type" }] },
          { id: "after", label: "Confirm the targets are met after the APs are installed", cells: [{ id: "after", column: "Survey type" }] },
        ],
        options: [
          { id: "predictive", label: "Predictive survey" },
          { id: "stickk", label: "AP-on-a-stick survey" },
          { id: "spectrum", label: "Spectrum survey" },
          { id: "post", label: "Post-deployment survey" },
          { id: "none", label: "No survey needed" },
        ],
        answer: { early: "predictive", stick: "stickk", energy: "spectrum", after: "post" },
        explanation:
          "Lesson 2: a predictive survey is software on a floor plan; an AP-on-a-stick survey tests a proposed layout with a real AP; a spectrum survey shows energy that is not Wi-Fi; a post-deployment survey validates the install. Because the warehouse will be stocked, survey again once the racking is full.",
      },
      {
        id: "draftflaws",
        kind: "multi",
        lesson: 2,
        prompt: "What is wrong with the draft plan's survey and placement? Choose all that apply.",
        options: [
          { id: "empty", label: "It was predicted on the empty building with default wall values, but full metal shelving and stock change the signal" },
          { id: "nopost", label: "There is no post-deployment survey to prove the targets were met" },
          { id: "laptop", label: "Nothing says it was checked with a device like the scanners" },
          { id: "fine", label: "Nothing, because a predictive survey is always exact" },
          { id: "email", label: "Keeping the plan in one contractor's email makes it hard for the team to find and maintain" },
        ],
        answer: ["empty", "nopost", "laptop", "email"],
        explanation:
          "Lessons 2 and 5: a predictive survey is only as good as the plan and the wall and shelf values, you survey in the conditions users will have, and a post-deployment survey is how you find gaps. A design only in someone's inbox is a risk.",
      },
      {
        id: "channels",
        kind: "multi",
        lesson: 3,
        prompt: "Which changes to the contractor's channel and power plan are right? Choose all that apply.",
        options: [
          { id: "ch", label: "Use only channels 1, 6 and 11 on 2.4 GHz, at 20 MHz, or turn most 2.4 GHz radios off" },
          { id: "power", label: "Lower AP power toward what the scanners can answer (they transmit near 12 dBm) so cells are smaller and channels can be reused" },
          { id: "width", label: "Use 20 MHz on 5 GHz in this dense space, not 80 MHz, so there are enough channels to reuse" },
          { id: "max", label: "Keep every AP at maximum power so coverage is certain" },
          { id: "keep", label: "Keep channels 3 and 9 on 2.4 GHz because they are not in use yet" },
        ],
        answer: ["ch", "power", "width"],
        explanation:
          "Lesson 3: only 1, 6 and 11 avoid overlap on 2.4 GHz, power is asymmetric (a client can hear an AP it cannot answer), and narrower channels give more channels for reuse in dense spaces. Maximum power makes big cells, more co-channel contention and weaker answers from the scanners.",
      },
      {
        id: "interference",
        kind: "table",
        lesson: 4,
        prompt: "Match each problem to the right first response.",
        columns: ["Problem", "First response"],
        rows: [
          { id: "micro", label: "Noise on 2.4 GHz every lunchtime, from the break-room microwave", cells: [{ id: "micro", column: "First response" }] },
          { id: "metal", label: "Signal reflects off the metal shelving and arrives by many paths", cells: [{ id: "metal", column: "First response" }] },
          { id: "weak", label: "A far corner has -82 dBm and no sign of interference", cells: [{ id: "weak", column: "First response" }] },
        ],
        options: [
          { id: "move", label: "Move the source, or move the scanners and APs to 5 GHz, then measure again" },
          { id: "aim", label: "Place APs so shelves are not between AP and client, and use directional antennas down the aisles" },
          { id: "coverage", label: "Treat it as a coverage gap: move or add an AP, not a channel change" },
          { id: "ignore", label: "Ignore it: radio always works eventually" },
        ],
        answer: { micro: "move", metal: "aim", weak: "coverage" },
        explanation:
          "Lesson 4: remove or move the source first, or move to a quieter band. Metal causes multipath and blocking, so placement and directional antennas matter. Weak signal with no raised noise is a coverage problem, not interference.",
      },
      {
        id: "doc",
        kind: "multi",
        lesson: 5,
        prompt: "What must the written design contain before sign-off? Choose all that apply.",
        options: [
          { id: "req", label: "Requirements and targets: devices, applications, -67 dBm signal and 25 dB SNR, roaming" },
          { id: "plan", label: "A channel and power plan for every radio, with the reason for any manual choice" },
          { id: "net", label: "The network side: SSIDs, VLANs and subnets, switch ports and PoE needs" },
          { id: "accept", label: "Acceptance tests, assumptions and risks, and an as-built record after install" },
          { id: "pass", label: "The Wi-Fi password of the guest network in plain text, in the shared document" },
        ],
        answer: ["req", "plan", "net", "accept"],
        explanation:
          "Lesson 5: a design document records requirements, floor plans and heat maps, the channel and power plan, the network side, survey results, assumptions and acceptance tests, and an as-built record. Secrets do not belong in a shared design document.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the project steps in order.",
        items: [
          { id: "post", label: "Run a post-deployment survey and fix gaps" },
          { id: "stick", label: "Test the proposed layout with an AP-on-a-stick survey" },
          { id: "predict", label: "Build a predictive survey from the floor plan and requirements" },
          { id: "install", label: "Install the APs, then update the document with the as-built record" },
          { id: "req", label: "Write the requirements and targets" },
        ],
        answer: ["req", "predict", "stick", "install", "post"],
        explanation:
          "Lessons 2 and 5: requirements come first, then a predictive design, then a real-AP test before cables are run, then installation with an as-built record, and a post-deployment survey to prove it. Repeat the survey once the racking is full of stock.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "vpns",
    slug: "connect-a-branch-with-a-site-to-site-vpn",
    ticket: {
      id: "NET-43001",
      title: "Connect a Branch with a Site-to-Site VPN",
      priority: "High",
      from: "Tomas Reyes, IT Manager",
      request:
        "The Northgate branch (10.2.0.0/16) should reach the file server at headquarters (10.1.5.20) over an IPsec tunnel across the internet. I configured both routers last night. Staff at the branch still cannot open the server. Work out which stage of the tunnel is failing and what to change, then help me with the checks and the remote access question that came with it.",
      requirements: [
        "Use the evidence on this page: Tomas's note, the two router configurations, the branch security associations and the NAT list.",
        "Complete all eleven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Tomas's note",
        kind: "email",
        body:
          "Subject: Branch VPN still down\n\nThe branch router is R-BRANCH (public address 198.51.100.2) and headquarters is R-HQ (203.0.113.2). Both can ping each other's public address and the firewall in front allows the VPN. I used the same ISAKMP policy and pre-shared key on both. When a branch laptop opens \\\\10.1.5.20 it just times out. Marta also wants two finance staff to work from home next month, so I need a plan for that too.\nTomas",
      },
      {
        id: "branch-config",
        title: "R-BRANCH configuration (extract)",
        kind: "log",
        body:
          "crypto isakmp policy 10\n encryption aes 256\n hash sha256\n authentication pre-share\n group 14\n!\ncrypto isakmp key Use-A-Long-Random-Key address 203.0.113.2\n!\ncrypto ipsec transform-set TS-AES esp-aes 256 esp-sha256-hmac\n mode tunnel\n!\nip access-list extended VPN-TRAFFIC\n permit ip 10.2.0.0 0.0.255.255 10.1.0.0 0.0.255.255\n!\ncrypto map BRANCH-MAP 10 ipsec-isakmp\n set peer 203.0.113.2\n set transform-set TS-AES\n match address VPN-TRAFFIC\n!\ninterface GigabitEthernet0/1\n description Internet\n crypto map BRANCH-MAP",
      },
      {
        id: "hq-config",
        title: "R-HQ configuration (extract)",
        kind: "log",
        body:
          "crypto isakmp policy 10\n encryption aes 256\n hash sha256\n authentication pre-share\n group 14\n!\ncrypto isakmp key Use-A-Long-Random-Key address 198.51.100.2\n!\ncrypto ipsec transform-set TS-AES esp-aes 256 esp-sha256-hmac\n mode tunnel\n!\nip access-list extended VPN-TRAFFIC\n permit ip 10.1.0.0 0.0.0.255 10.2.0.0 0.0.255.255\n!\ncrypto map HQ-MAP 10 ipsec-isakmp\n set peer 198.51.100.2\n set transform-set TS-AES\n match address VPN-TRAFFIC\n!\ninterface GigabitEthernet0/1\n description Internet\n crypto map HQ-MAP",
      },
      {
        id: "sa",
        title: "R-BRANCH: show crypto isakmp sa",
        kind: "log",
        body:
          "IPv4 Crypto ISAKMP SA\ndst             src             state          conn-id status\n203.0.113.2     198.51.100.2    QM_IDLE           1001 ACTIVE",
      },
      {
        id: "nat",
        title: "R-BRANCH internet NAT list",
        kind: "log",
        body:
          "ip access-list extended NAT-INSIDE\n permit ip 10.2.0.0 0.0.255.255 any\n!\nip nat inside source list NAT-INSIDE interface GigabitEthernet0/1 overload",
      },
    ],
    parts: [
      {
        id: "stage",
        kind: "single",
        lesson: 5,
        prompt: "The branch router shows the ISAKMP security association in QM_IDLE. Which stage has not worked yet?",
        options: [
          { id: "reach", label: "Reachability: the two public addresses cannot reach each other." },
          { id: "p1", label: "Phase 1: the peers never authenticated each other." },
          { id: "p2", label: "Phase 2 and the traffic that should use the tunnel." },
          { id: "none", label: "Nothing: QM_IDLE means the whole tunnel is working." },
        ],
        answer: "p2",
        explanation:
          "Lesson 5: work in order. The peers can reach each other and QM_IDLE shows phase 1 is established with IKEv1, so the failure is in phase 2 or in the traffic that is supposed to use the tunnel.",
      },
      {
        id: "mismatch",
        kind: "single",
        lesson: 3,
        prompt: "Compare the two VPN-TRAFFIC access lists. What is wrong?",
        options: [
          { id: "mirror", label: "R-HQ's list is not a mirror image of R-BRANCH's: it covers only 10.1.0.0/24, not 10.1.0.0/16." },
          { id: "key", label: "The pre-shared keys are different on the two routers." },
          { id: "group", label: "The two routers use different Diffie-Hellman groups." },
          { id: "map", label: "R-HQ's crypto map has a different name from R-BRANCH's, so the peers cannot match." },
        ],
        answer: "mirror",
        explanation:
          "Lesson 3: the two sites must write mirrored lists, so the source of one is the destination of the other. The branch protects 10.2.0.0/16 to 10.1.0.0/16, but headquarters offers only 10.1.0.0/24 to 10.2.0.0/16, so phase 2 cannot match. The keys, group and policy are the same on both routers, and crypto map names are local to each router.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 3,
        prompt: "Which line should replace the permit line in R-HQ's VPN-TRAFFIC list?",
        options: [
          { id: "a", label: "permit ip 10.1.0.0 0.0.255.255 10.2.0.0 0.0.255.255" },
          { id: "b", label: "permit ip 10.2.0.0 0.0.255.255 10.1.0.0 0.0.255.255" },
          { id: "c", label: "permit ip any 10.2.0.0 0.0.255.255" },
          { id: "d", label: "permit ip 10.1.0.0 0.0.0.255 10.2.0.0 0.0.0.255" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: headquarters must mirror the branch list, so its source is 10.1.0.0/16 and its destination is 10.2.0.0/16. Copying the branch line word for word is not a mirror, and any or narrower ranges would not match the other side.",
      },
      {
        id: "nat",
        kind: "single",
        lesson: 3,
        prompt: "R-BRANCH also translates branch traffic to its public address for the internet. What must be added so the VPN traffic is not translated?",
        options: [
          { id: "deny", label: "In NAT-INSIDE, put a deny for 10.2.0.0/16 to 10.1.0.0/16 before the permit line." },
          { id: "permit", label: "In NAT-INSIDE, add a permit for 10.1.0.0/16 to 10.2.0.0/16 after the existing line." },
          { id: "off", label: "Remove the NAT overload command, so no branch traffic is translated." },
          { id: "map", label: "Apply the crypto map to the branch LAN interface as well." },
        ],
        answer: "deny",
        explanation:
          "Lesson 3: if the router translates 10.2.0.0/16 to its public address before encryption, the traffic no longer matches the VPN rule. Add a NAT exemption for traffic between the sites, placed before the permit that matches everything else. Removing NAT would break the branch's internet access, and the crypto map belongs on the internet-facing interface only.",
      },
      {
        id: "ports",
        kind: "table",
        lesson: 2,
        prompt: "Match each job to the port or protocol the firewall in front of the VPN device must allow.",
        columns: ["Job", "Port or protocol"],
        rows: [
          { id: "ike", label: "IKE negotiation of keys", cells: [{ id: "ike", column: "Port or protocol" }] },
          { id: "natt", label: "IKE and ESP when a NAT device sits between the peers", cells: [{ id: "natt", column: "Port or protocol" }] },
          { id: "esp", label: "ESP, the protocol that carries the protected data", cells: [{ id: "esp", column: "Port or protocol" }] },
          { id: "ah", label: "Authentication Header, which gives integrity without encryption", cells: [{ id: "ah", column: "Port or protocol" }] },
        ],
        options: [
          { id: "udp500", label: "UDP 500" },
          { id: "udp4500", label: "UDP 4500" },
          { id: "p50", label: "IP protocol 50" },
          { id: "p51", label: "IP protocol 51" },
          { id: "tcp443", label: "TCP 443" },
        ],
        answer: { ike: "udp500", natt: "udp4500", esp: "p50", ah: "p51" },
        explanation:
          "Lesson 2: IKE uses UDP port 500, ESP is IP protocol 50 and Authentication Header is IP protocol 51. Plain ESP has no port numbers for NAT to translate, so with NAT in the path the traffic is wrapped in UDP port 4500. TCP 443 is what an SSL/TLS remote access VPN uses.",
      },
      {
        id: "counters",
        kind: "single",
        lesson: 5,
        prompt:
          "After the fixes, show crypto ipsec sa on R-BRANCH shows #pkts encaps rising but #pkts decaps stuck at 0. Where do you look next?",
        options: [
          { id: "far", label: "At the far end: the branch is sending, but nothing is coming back through the tunnel (R-HQ's routing, NAT and firewall)." },
          { id: "local", label: "At the branch laptops: traffic is not reaching R-BRANCH at all." },
          { id: "phase1", label: "At phase 1: encaps only rises when phase 1 has failed." },
          { id: "key", label: "At the pre-shared key, which is the only thing that stops decryption." },
        ],
        answer: "far",
        explanation:
          "Lesson 5: if encaps rises and decaps stays at zero, the local router sends but hears nothing back, so look at the far end. If neither counter rose, the traffic would not be matching the rule or not reaching the router.",
      },
      {
        id: "test",
        kind: "single",
        lesson: 5,
        prompt: "Which test proves the tunnel carries branch traffic to the headquarters server?",
        options: [
          { id: "src", label: "ping 10.1.5.20 source GigabitEthernet0/0, using the branch LAN interface as the source." },
          { id: "plain", label: "ping 10.1.5.20 with no source, so the router uses its public address." },
          { id: "peer", label: "ping 203.0.113.2, headquarters' public address." },
          { id: "dbg", label: "Leave debug crypto isakmp running all day and wait for a message." },
        ],
        answer: "src",
        explanation:
          "Lesson 5: test with a source address from the protected range, because a ping from the router's public interface does not match the tunnel rule. A ping to the peer's public address only shows reachability, and debugging should be brief and turned off with undebug all.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the checks in the order the lessons recommend for a tunnel that is down.",
        items: [
          { id: "route", label: "Routing, NAT exemption and firewall rules for the decrypted traffic" },
          { id: "p2", label: "Phase 2: transform set, mirrored access lists and PFS" },
          { id: "reach", label: "The two public addresses reach each other, and UDP 500, UDP 4500 and ESP are allowed" },
          { id: "p1", label: "Phase 1: encryption, hash, DH group, authentication and the pre-shared key" },
        ],
        answer: ["reach", "p1", "p2", "route"],
        explanation:
          "Lesson 5: check reachability and the firewall first, then phase 1, then phase 2, and finally routing and NAT. Each stage depends on the one before it, and changing one thing at a time keeps you from losing track of what fixed it.",
      },
      {
        id: "mss",
        kind: "single",
        lesson: 5,
        prompt: "Once the tunnel is up, small pings work, but copying large files to the server stalls. What is the likely cause and fix?",
        options: [
          { id: "mtu", label: "Tunnel headers make packets bigger than the path allows; lower the TCP MSS on the tunnel and test again." },
          { id: "psk", label: "The pre-shared key is too short; lengthen it on both routers." },
          { id: "acl", label: "The access lists are not mirrored; rewrite them." },
          { id: "group", label: "The Diffie-Hellman group is wrong; change it on one side." },
        ],
        answer: "mtu",
        explanation:
          "Lesson 5: large packets fail while small ones work when the tunnel's extra headers push packets past the path's MTU. Lower the TCP maximum segment size on the tunnel and test again. A key, group or access list problem would stop the tunnel from forming at all, not only for big packets.",
      },
      {
        id: "remote",
        kind: "multi",
        lesson: 4,
        prompt: "Marta's two finance staff will connect from home to the finance servers. Which choices follow the lessons? Choose all that apply.",
        options: [
          { id: "mfa", label: "Require multi-factor authentication, not only a password, on the gateway." },
          { id: "least", label: "Give the finance group access only to the finance servers and ports it needs." },
          { id: "patch", label: "Apply vendor security updates to the VPN gateway promptly." },
          { id: "pool", label: "Choose a VPN address pool that does not overlap networks users have at home, such as 192.168.1.0/24." },
          { id: "wide", label: "Give every VPN user the same wide access to the whole network, to keep rules simple." },
          { id: "pw", label: "Allow password-only logins, because the gateway is only used by two people." },
        ],
        answer: ["mfa", "least", "patch", "pool"],
        explanation:
          "Lesson 4: a stolen password on a VPN gives an outsider a way into the network, so use MFA. Treat VPN users as less trusted, give groups only what they need, patch the gateway because it faces the internet, and avoid a pool that overlaps a home network. Wide access and password-only logins are listed as common mistakes.",
      },
      {
        id: "ikev2",
        kind: "table",
        lesson: 6,
        prompt: "The team plans to move to IKEv2. Match each notification to the first thing to look at.",
        columns: ["Notification", "Look at"],
        rows: [
          { id: "np", label: "NO_PROPOSAL_CHOSEN", cells: [{ id: "np", column: "Look at" }] },
          { id: "ke", label: "INVALID_KE_PAYLOAD", cells: [{ id: "ke", column: "Look at" }] },
          { id: "auth", label: "AUTHENTICATION_FAILED", cells: [{ id: "auth", column: "Look at" }] },
          { id: "ts", label: "TS_UNACCEPTABLE", cells: [{ id: "ts", column: "Look at" }] },
        ],
        options: [
          { id: "algs", label: "Encryption, integrity and group proposals on both sides" },
          { id: "dh", label: "The Diffie-Hellman group, so both sides use the same one" },
          { id: "id", label: "The pre-shared key, certificate and identity values" },
          { id: "sel", label: "Traffic selectors, which should mirror each other" },
        ],
        answer: { np: "algs", ke: "dh", auth: "id", ts: "sel" },
        explanation:
          "Lesson 6: every failure maps to a step. NO_PROPOSAL_CHOSEN means no shared algorithm combination, INVALID_KE_PAYLOAD points at the Diffie-Hellman group, AUTHENTICATION_FAILED is about the key, certificate or identity, and TS_UNACCEPTABLE is about traffic selectors, which should mirror each other at both ends.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "ospf",
    slug: "bring-up-ospf-across-three-sites",
    ticket: {
      id: "NET-25001",
      title: "Bring Up OSPF Across Three Sites",
      priority: "High",
      from: "Marta Okafor, Operations Manager",
      request:
        "Headquarters, East and West are joined by hand-written static routes, and every new subnet means a night of edits. Tomas started moving the three routers to OSPF area 0. East will not finish forming its neighbor with headquarters, and West will not form one at all. Work out what is wrong and what Tomas should change, then confirm the design choices he has left.",
      requirements: [
        "Use the evidence on this page: Marta's note, the neighbor tables, the interface MTUs, the West configuration and the link speeds.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: OSPF pilot, three sites\n\nHi,\nThe three routers are HQ-R1 (headquarters), BR-E (East) and BR-W (West). HQ-R1 and BR-E share link 10.1.1.0/30 on Gi0/0. HQ-R1 and BR-W share 10.1.2.0/30 on Gi0/1. BR-E and BR-W share 10.1.3.0/30. The headquarters server-room segment is shared by HQ-R1, HQ-R2 and a firewall that also speaks OSPF. Tomas says East shows a neighbor that never gets all the way up, and West shows nothing. All addresses here are private or documentation ranges.\nThanks, Marta",
      },
      {
        id: "neighbors",
        title: "HQ-R1: show ip ospf neighbor",
        kind: "log",
        body:
          "HQ-R1# show ip ospf neighbor\nNeighbor ID     Pri   State           Dead Time   Address         Interface\n192.0.2.2         1   EXSTART/DR      00:00:33    10.1.1.2        GigabitEthernet0/0\n\nHQ-R1# show ip ospf interface brief\nInterface  PID  Area  IP Address/Mask    Cost  State  Nbrs F/C\nGi0/0      1    0     10.1.1.1/30        1     BDR    0/1\nGi0/1      1    0     10.1.2.1/30        1     DR     0/0",
      },
      {
        id: "log",
        title: "Log message on HQ-R1",
        kind: "log",
        body:
          "%OSPF-4-ERRRCV: Received invalid packet: mismatched area ID, from backbone area must be virtual-link but not found from 10.1.2.2, GigabitEthernet0/1",
      },
      {
        id: "mtu",
        title: "MTU on both ends of the East link",
        kind: "table",
        body:
          "Router | Interface | MTU\nHQ-R1 | Gi0/0 | 1500\nBR-E | Gi0/0 | 1400",
      },
      {
        id: "west",
        title: "BR-W: OSPF configuration",
        kind: "log",
        body:
          "BR-W# show running-config | section ospf\nrouter ospf 1\n router-id 192.0.2.3\n passive-interface default\n no passive-interface GigabitEthernet0/0\n network 10.1.2.0 0.0.0.3 area 1\n network 192.168.30.0 0.0.0.255 area 0",
      },
      {
        id: "segment",
        title: "Headquarters server-room segment",
        kind: "table",
        body:
          "Router | Router ID | Priority on the segment\nHQ-R1 | 192.0.2.1 | 1\nHQ-R2 | 192.0.2.4 | 1\nFW-HQ | 192.0.2.9 | 0",
      },
      {
        id: "speeds",
        title: "Link speeds between the sites",
        kind: "table",
        body:
          "Link | Speed\nHQ-R1 to BR-W direct (Gi0/1) | 100 Mb/s\nHQ-R1 to BR-E (Gi0/0) | 1 Gb/s\nBR-E to BR-W (Gi0/1) | 1 Gb/s",
      },
    ],
    parts: [
      {
        id: "rid",
        kind: "single",
        lesson: 1,
        prompt:
          "BR-E has Loopback0 192.0.2.2, Gi0/0 10.1.1.2 and Gi0/1 192.168.20.1, and no router-id command in its OSPF process. All interfaces are up. What router ID does it use?",
        options: [
          { id: "a", label: "192.0.2.2, because the highest active loopback address is used before any physical interface" },
          { id: "b", label: "192.168.20.1, because it is the highest address on the router" },
          { id: "c", label: "10.1.1.2, because it is the interface that forms the neighbor" },
          { id: "d", label: "0.0.0.0, because OSPF will not start without a router-id command" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: IOS uses the router-id command if there is one, then the highest IP address on an active loopback, then the highest on an active physical interface. Set it by hand so it never changes after a reboot.",
      },
      {
        id: "symptoms",
        kind: "table",
        lesson: 2,
        prompt: "Match each symptom to its cause.",
        columns: ["Cause"],
        rows: [
          { id: "exstart", label: "East neighbor on HQ-R1 sits in EXSTART and never reaches FULL", cells: [{ id: "exstart", column: "Cause" }] },
          { id: "area", label: "West neighbor never appears, and HQ-R1 logs a mismatched area ID", cells: [{ id: "area", column: "Cause" }] },
          { id: "twoway", label: "Two DROther routers on one Ethernet segment show 2-WAY for each other", cells: [{ id: "twoway", column: "Cause" }] },
          { id: "passive", label: "A link interface is passive, so no Hellos leave it and no neighbor forms", cells: [{ id: "passive", column: "Cause" }] },
        ],
        options: [
          { id: "mtu", label: "Interface MTU mismatch" },
          { id: "areamm", label: "Area ID mismatch on the link" },
          { id: "normal", label: "Normal, only the DR and BDR go to FULL" },
          { id: "pass", label: "Passive interface" },
          { id: "timers", label: "Hello and dead timer mismatch" },
        ],
        answer: { exstart: "mtu", area: "areamm", twoway: "normal", passive: "pass" },
        explanation:
          "Lesson 2: ExStart or Exchange that never completes points at MTU, a different area on the two ends stops Hellos being accepted, 2-Way between two non-DR routers is correct, and a passive interface sends no Hellos at all.",
      },
      {
        id: "dr",
        kind: "single",
        lesson: 3,
        prompt:
          "HQ-R1, HQ-R2 and FW-HQ all start OSPF on the server-room segment at the same moment. Using the priorities and router IDs in the evidence, which router becomes the DR?",
        options: [
          { id: "r2", label: "HQ-R2: priorities tie at 1 between it and HQ-R1, so the higher router ID, 192.0.2.4, wins" },
          { id: "fw", label: "FW-HQ: it has the highest router ID, 192.0.2.9" },
          { id: "r1", label: "HQ-R1: the lowest router ID wins" },
          { id: "none", label: "No DR is elected on Ethernet" },
        ],
        answer: "r2",
        explanation:
          "Lesson 3: highest priority wins, then highest router ID. FW-HQ has priority 0 so it can never be DR or BDR. HQ-R2 becomes DR and HQ-R1 the BDR.",
      },
      {
        id: "late",
        kind: "single",
        lesson: 3,
        prompt:
          "Next month a new core router with priority 200 is plugged into that segment while HQ-R2 is DR and HQ-R1 is BDR. What happens?",
        options: [
          { id: "a", label: "Nothing changes until the DR or BDR fails or OSPF restarts, because the election is not pre-emptive" },
          { id: "b", label: "The new router becomes DR at once because its priority is highest" },
          { id: "c", label: "The new router becomes BDR at once and HQ-R1 drops to DROther" },
          { id: "d", label: "The segment re-elects every hour so the highest priority is always DR" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the election is not pre-emptive. A higher-priority router that joins later waits until the current DR or BDR fails, or until OSPF is restarted on the routers.",
      },
      {
        id: "cost",
        kind: "table",
        lesson: 4,
        prompt:
          "Look at the link speeds. From HQ-R1, work out the cost of each path to the West LAN. Count only the outgoing interface on each hop and ignore the West LAN's own cost, which is the same on both paths.",
        columns: ["Path cost"],
        rows: [
          { id: "d1", label: "Direct to BR-W (100 Mb/s), default reference bandwidth of 100 Mb/s", cells: [{ id: "d1", column: "Path cost" }] },
          { id: "v1", label: "Via BR-E (1 Gb/s then 1 Gb/s), default reference bandwidth", cells: [{ id: "v1", column: "Path cost" }] },
          { id: "d2", label: "Direct to BR-W after setting reference bandwidth 10000 on every router", cells: [{ id: "d2", column: "Path cost" }] },
          { id: "v2", label: "Via BR-E after setting reference bandwidth 10000 on every router", cells: [{ id: "v2", column: "Path cost" }] },
        ],
        options: [
          { id: "c1", label: "1" },
          { id: "c2", label: "2" },
          { id: "c10", label: "10" },
          { id: "c20", label: "20" },
          { id: "c100", label: "100" },
          { id: "c200", label: "200" },
        ],
        answer: { d1: "c1", v1: "c2", d2: "c100", v2: "c20" },
        explanation:
          "Lesson 4: cost is the reference bandwidth divided by the interface bandwidth, never less than 1. With the default 100 Mb/s reference, both 100 Mb/s and 1 Gb/s cost 1, so the slow direct link (1) beats the fast path through East (2). With 10000, the 100 Mb/s link costs 100 and each 1 Gb/s hop costs 10, so the fast path (20) wins. Set the same value on every router.",
      },
      {
        id: "config",
        kind: "multi",
        lesson: 5,
        prompt:
          "Which changes fix the BR-W configuration so its link to headquarters joins area 0 safely and its LAN stays quiet? Pick all that apply.",
        options: [
          { id: "area0", label: "Put the link in area 0: network 10.1.2.0 0.0.0.3 area 0 (and remove the area 1 statement)" },
          { id: "passive", label: "Keep passive-interface default and no passive-interface GigabitEthernet0/0, so only the router link sends Hellos" },
          { id: "refbw", label: "Add auto-cost reference-bandwidth 10000 to match the other routers" },
          { id: "mask", label: "Write the statement with a subnet mask: network 10.1.2.0 255.255.255.252 area 0" },
          { id: "mtuign", label: "Add ip ospf mtu-ignore on Gi0/0 so the neighbor forms" },
          { id: "unpassive", label: "Remove passive-interface default so every interface sends Hellos" },
        ],
        answer: ["area0", "passive", "refbw"],
        explanation:
          "Lesson 5: both ends of a link must be in the same area, the network command takes a wildcard mask (0.0.0.3 for a /30), passive-interface default with no passive-interface on router links is the safer default, and the reference bandwidth must be the same on every router. mtu-ignore is not the fix for an area mismatch.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 6,
        prompt: "Put the OSPF troubleshooting steps for the West link in the order you should do them.",
        items: [
          { id: "route", label: "Check show ip route ospf for the remote LANs" },
          { id: "ping", label: "Ping the link address of the other router" },
          { id: "ending", label: "Ping end to end from a LAN address to a LAN address at the other site" },
          { id: "neighbor", label: "Check show ip ospf neighbor and the neighbor state" },
          { id: "iface", label: "Check show ip ospf interface brief for the area and whether the interface is passive" },
          { id: "db", label: "Check show ip ospf database for the other router's LSAs" },
        ],
        answer: ["ping", "iface", "neighbor", "db", "route", "ending"],
        explanation:
          "Lesson 6: work from the bottom: link, OSPF on the interface, neighbor, database, routing table, then test end to end. Change one thing at a time and do not stop at seeing the neighbor.",
      },
      {
        id: "mtufix",
        kind: "single",
        lesson: 7,
        prompt:
          "HQ-R1 and BR-E show EXSTART and the MTU table shows 1500 and 1400. What is the right fix?",
        options: [
          { id: "a", label: "Make the interface (or IP) MTU the same on both ends, then confirm the neighbor reaches FULL" },
          { id: "b", label: "Add ip ospf mtu-ignore on both and leave it, since the neighbor then forms" },
          { id: "c", label: "Change the hello interval on BR-E to match HQ-R1" },
          { id: "d", label: "Move the link into a different area" },
        ],
        answer: "a",
        explanation:
          "Lesson 7: an MTU mismatch stops the database exchange in ExStart or Exchange. Fix the cause by making both ends match. mtu-ignore only hides it, and large packets are still dropped or fragmented.",
      },
      {
        id: "nettype",
        kind: "single",
        lesson: 7,
        prompt:
          "Tomas wants the two-router link between HQ-R1 and BR-E to skip the DR election. He sets ip ospf network point-to-point on HQ-R1 only. What is true?",
        options: [
          { id: "a", label: "That is a network type mismatch: the type must be set the same on both ends of the link" },
          { id: "b", label: "It works, because only one end needs the point-to-point setting" },
          { id: "c", label: "It is wrong, because Ethernet links can never be point-to-point" },
          { id: "d", label: "It changes the area of the link" },
        ],
        answer: "a",
        explanation:
          "Lesson 7: set ip ospf network point-to-point on both ends of a two-router Ethernet link. Changing one end creates a mismatch. Broadcast against point-to-point share timers, so the adjacency may still reach FULL but the two ends disagree on how the link is described.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "access-control-lists",
    slug: "restrict-access-to-finance-servers",
    ticket: {
      id: "NET-41001",
      title: "Restrict Access to Finance Servers",
      priority: "High",
      from: "Marcus Bell, IT manager",
      request:
        "Only finance staff should reach the finance servers. A contractor laptop on the visitor VLAN opened the finance web page during an audit test, which should not be possible. Review the trial access list, write a correct one, place it and tell us how to prove it works without locking anyone out.",
      requirements: [
        "Use the evidence on this page: the addressing table, the trial access list and the test results.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "addressing",
        title: "Addressing on the core router",
        kind: "table",
        body:
          "Network | Subnet | Router interface\nFinance staff | 10.20.40.0/22 (10.20.40.0 to 10.20.43.255) | Gi0/1\nVisitor and contractor | 10.20.80.0/24 | Gi0/2\nFinance servers | 10.30.8.16/28 (10.30.8.16 to 10.30.8.31) | Gi0/3\n\nFinance servers listen on TCP 443 (web) and TCP 1433 (database). Marcus keeps a console cable and a change window on Saturday night.",
      },
      {
        id: "trial",
        title: "Trial access list and results",
        kind: "log",
        body:
          "ip access-list extended TO-FINANCE\n 10 permit ip any any\n 20 permit tcp 10.20.40.0 255.255.252.0 10.30.8.16 0.0.0.15 eq 443\n 30 deny ip any 10.30.8.16 0.0.0.15\n!\ninterface GigabitEthernet0/3\n ip access-group TO-FINANCE out\n\nTest: contractor laptop 10.20.80.9 opened https://10.30.8.20 (allowed).\nshow access-lists TO-FINANCE:\n    10 permit ip any any (3120 matches)\n    20 permit tcp 10.20.40.0 255.255.252.0 10.30.8.16 0.0.0.15 eq 443 (0 matches)\n    30 deny ip any 10.30.8.16 0.0.0.15 (0 matches)",
      },
      {
        id: "second",
        title: "Another switch, same intent: a finance user is blocked",
        kind: "log",
        body:
          "Finance user 10.20.41.15 cannot open https://10.30.8.20.\nshow access-lists TO-FINANCE-B:\n    10 deny ip any 10.30.8.16 0.0.0.15 (48 matches)\n    20 permit tcp 10.20.40.0 0.0.3.255 10.30.8.16 0.0.0.15 eq 443 (0 matches)\n    30 permit ip any any (212 matches)",
      },
    ],
    parts: [
      {
        id: "wildcard",
        kind: "single",
        lesson: 3,
        prompt: "What wildcard mask matches the finance staff subnet 10.20.40.0/22?",
        options: [
          { id: "a", label: "0.0.3.255" },
          { id: "b", label: "255.255.252.0" },
          { id: "c", label: "0.0.0.255" },
          { id: "d", label: "0.0.252.0" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: subtract each octet of the subnet mask from 255. 255.255.252.0 becomes 0.0.3.255, which matches 10.20.40.0 through 10.20.43.255. 255.255.252.0 is the subnet mask, which is the mistake in the trial list.",
      },
      {
        id: "masks",
        kind: "table",
        lesson: 3,
        prompt: "Match each address to the right way to write it in an access list.",
        columns: ["Match", "Write it as"],
        rows: [
          { id: "staff", label: "The finance staff subnet 10.20.40.0/22", cells: [{ id: "staff", column: "Write it as" }] },
          { id: "servers", label: "The finance server range 10.30.8.16/28", cells: [{ id: "servers", column: "Write it as" }] },
          { id: "one", label: "Only the finance web server 10.30.8.20", cells: [{ id: "one", column: "Write it as" }] },
          { id: "all", label: "Any address", cells: [{ id: "all", column: "Write it as" }] },
        ],
        options: [
          { id: "w22", label: "10.20.40.0 0.0.3.255" },
          { id: "w28", label: "10.30.8.16 0.0.0.15" },
          { id: "host", label: "host 10.30.8.20" },
          { id: "any", label: "any" },
          { id: "wrong", label: "10.30.8.16 255.255.255.240" },
        ],
        answer: { staff: "w22", servers: "w28", one: "host", all: "any" },
        explanation:
          "Lesson 3: a wildcard mask has 0 bits that must match and 1 bits that are ignored. A /28 leaves 4 bits free, so the wildcard is 0.0.0.15. host and any are shortcuts for 0.0.0.0 and 255.255.255.255. 255.255.255.240 is a subnet mask, not a wildcard.",
      },
      {
        id: "flaws",
        kind: "multi",
        lesson: 4,
        prompt: "What is wrong with the trial list? Choose all that apply.",
        options: [
          { id: "first", label: "Line 10, permit ip any any, is first, so the lines below it can never match" },
          { id: "mask", label: "Line 20 uses a subnet mask (255.255.252.0) where a wildcard mask is needed" },
          { id: "port", label: "Only TCP 443 is permitted, so the database port 1433 that finance applications need is missing" },
          { id: "implicit", label: "The implicit deny at the end of the list is the cause, because it blocks the contractor" },
          { id: "counters", label: "Zero matches on lines 20 and 30 and 3,120 on line 10 show that line 10 is catching everything" },
        ],
        answer: ["first", "mask", "port", "counters"],
        explanation:
          "Lesson 4 and lesson 5: the first match wins, so a broad permit above narrower lines makes them unreachable, and the counters show it. Lesson 3: a subnet mask is not a wildcard. Lesson 2: services are matched by port. The implicit deny is not the problem here; it is never reached because line 10 permits everything.",
      },
      {
        id: "kind",
        kind: "single",
        lesson: 2,
        prompt: "Why does this requirement need an extended list rather than a standard one?",
        options: [
          { id: "a", label: "A standard list matches only the source address, but this rule needs a destination and ports (TCP 443 and 1433)" },
          { id: "b", label: "Extended lists are always faster than standard lists" },
          { id: "c", label: "Standard lists cannot be applied to an interface" },
          { id: "d", label: "Standard lists use wildcard masks and extended lists do not" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: standard lists match only the source IP address; extended lists match protocol, source, destination and ports. 'Finance staff may reach only these two ports on the finance servers' needs an extended list. Both kinds use wildcard masks.",
      },
      {
        id: "placement",
        kind: "single",
        lesson: 4,
        prompt: "Which rule of thumb for placement is correct?",
        options: [
          { id: "a", label: "Place extended lists close to the source, and standard lists close to the destination" },
          { id: "b", label: "Place standard lists close to the source, so they stop traffic early" },
          { id: "c", label: "Place every list on the router's loopback interface" },
          { id: "d", label: "Placement does not matter if the lines are right" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: extended lists are precise and stop unwanted traffic before it uses the network; a standard list near the source would block that source from everything else along the path. Direction matters too: in is checked before routing, out after it. Applying the list outbound on the server interface, as the trial does, also works and protects the servers even if other paths are added.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 4,
        prompt: "Put the correct entries in order.",
        items: [
          { id: "denyall", label: "deny ip any 10.30.8.16 0.0.0.15" },
          { id: "sql", label: "permit tcp 10.20.40.0 0.0.3.255 10.30.8.16 0.0.0.15 eq 1433" },
          { id: "permitrest", label: "permit ip any any" },
          { id: "web", label: "permit tcp 10.20.40.0 0.0.3.255 10.30.8.16 0.0.0.15 eq 443" },
        ],
        answer: ["web", "sql", "denyall", "permitrest"],
        explanation:
          "Lesson 4: put the most specific entries first and the general ones last. The two permits for finance staff come first, then the deny for everyone else to the finance servers, then permit ip any any so the rest of the network keeps working. The first match wins.",
      },
      {
        id: "troubleshoot",
        kind: "single",
        lesson: 5,
        prompt:
          "On the other switch, a finance user is blocked. The counters show 48 matches on the deny at line 10 and none on the permit at line 20. What is the fix?",
        options: [
          { id: "a", label: "The deny is above the permit: remove line 10 and add it back below line 20 (for example as sequence 25), then retest and check the counter on line 20" },
          { id: "b", label: "Reload the router and hope for the best" },
          { id: "c", label: "Add permit ip any any at the very top" },
          { id: "d", label: "Change the wildcard on line 20 to 0.0.0.0" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: read the counters, find the entry that is matching, and check the order. Named lists use sequence numbers, so you can delete line 10 and add the deny back at 25. Change one thing, then repeat the same test and confirm the counter on the permit increases.",
      },
      {
        id: "safe",
        kind: "multi",
        lesson: 4,
        prompt: "Which steps make the change safe? Choose all that apply.",
        options: [
          { id: "console", label: "Keep a console or out-of-band way in, and make the change in the Saturday night window" },
          { id: "reload", label: "Use a timed rollback such as reload in 10 before the risky change, and cancel it with reload cancel once the test works" },
          { id: "remark", label: "Add remark lines and a change record so the next engineer knows which rule serves which requirement" },
          { id: "test", label: "Test from a finance PC and from the contractor laptop, not from the router itself, and read the counters" },
          { id: "peak", label: "Make the change at 9 am on Monday so the most people can report problems" },
        ],
        answer: ["console", "reload", "remark", "test"],
        explanation:
          "Lessons 4 and 5: keep a way in, schedule a quiet window, have a rollback, document the intent, and test with real traffic. Traffic that the router generates itself is not filtered by an outbound list on the same router, so a ping from the router gives a misleading result.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "segmentation-and-zero-trust",
    slug: "contain-a-breach-with-segmentation",
    ticket: {
      id: "NET-4601",
      title: "Contain a Breach with Segmentation",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "Last month a phishing email infected one sales laptop, and within an hour the attacker had scanned the finance database and the door controllers from it. Everything sits in one network, 10.10.0.0/16. Please redesign it so one breach cannot spread, and show me the plan before anything is switched on.",
      requirements: [
        "Use the incident note, the system list and the proposed firewall rules on this page.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "incident",
        title: "Incident note",
        kind: "note",
        body:
          "Source of the scan: sales laptop 10.10.20.57.\nReached from the laptop: file server 10.10.40.10 (expected), finance database 10.10.40.30 on TCP 1433 (not expected), door controllers 10.10.60.5 to 10.10.60.9 on TCP 80 (not expected), switch management interfaces on TCP 22 (not expected).\nEvery device is on one flat network with no rules between hosts.",
      },
      {
        id: "systems",
        title: "System list",
        kind: "table",
        body:
          "System | Address | Notes\nStaff laptops | 10.10.20.0/24 | Users sign in with email and the web\nPublic web server | 172.16.50.10 | Must be reachable from the internet on TCP 443\nApp server | 10.10.40.20 | Listens on TCP 8443 for the web server\nFinance database | 10.10.40.30 | Holds payroll and invoices\nDoor controllers | 10.10.60.5 to 10.10.60.9 | Talk only to the security server\nSwitch and firewall management | 10.0.99.0/24 | Administrators only",
      },
      {
        id: "acl",
        title: "Rules proposed for the web server's zone",
        kind: "log",
        body:
          "ip access-list extended DMZ-IN\n permit tcp host 172.16.50.10 host 10.10.40.20 eq 8443\n deny   ip 172.16.50.0 0.0.0.255 10.0.0.0 0.255.255.255 log\n permit ip 172.16.50.0 0.0.0.255 any\n!\ninterface Vlan50\n ip address 172.16.50.1 255.255.255.0\n ip access-group DMZ-IN in",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Why could one infected laptop see the finance database and the door controllers?",
        options: [
          { id: "flat", label: "The network is flat: no control point sits between the zones, so any host can try any other host." },
          { id: "vlan", label: "There were too many VLANs, and VLANs let traffic through by default." },
          { id: "wifi", label: "The laptop was on Wi-Fi, and Wi-Fi always bypasses firewalls." },
          { id: "password", label: "The finance database password was weak, which is the only way a scan can reach it." },
        ],
        answer: "flat",
        explanation:
          "Lesson 1: in a flat network any device can try to reach any other, so the first compromised machine gets a view of everything. Segmentation adds a control point between zones so lateral movement meets rules.",
      },
      {
        id: "zones",
        kind: "table",
        lesson: 5,
        prompt: "Put each system in the zone it belongs to, grouping by risk and function.",
        columns: ["Zone"],
        rows: [
          { id: "laptops", label: "Staff laptops", cells: [{ id: "laptops", column: "Zone" }] },
          { id: "web", label: "Public web server", cells: [{ id: "web", column: "Zone" }] },
          { id: "db", label: "Finance database", cells: [{ id: "db", column: "Zone" }] },
          { id: "doors", label: "Door controllers", cells: [{ id: "doors", column: "Zone" }] },
          { id: "mgmt", label: "Switch and firewall management", cells: [{ id: "mgmt", column: "Zone" }] },
        ],
        options: [
          { id: "users", label: "User devices" },
          { id: "dmz", label: "DMZ" },
          { id: "data", label: "Database servers" },
          { id: "iot", label: "IoT and operational technology" },
          { id: "management", label: "Management" },
          { id: "guest", label: "Guest" },
        ],
        answer: { laptops: "users", web: "dmz", db: "data", doors: "iot", mgmt: "management" },
        explanation:
          "Lesson 5: define zones by risk and function (user devices, servers, databases, DMZ, management, guest, IoT and OT). Only the web server must face the internet, so it alone goes in the DMZ, and databases never do (lesson 2).",
      },
      {
        id: "picture",
        kind: "label",
        lesson: 2,
        prompt: "Label the three numbered spots on the proposed design.",
        diagram: {
          title: "A firewall with three interfaces between the internet and the company",
          nodes: [
            { id: "net", label: "Internet", x: 10, y: 50 },
            { id: "fw", label: "Firewall with three interfaces", x: 45, y: 50 },
            { id: "web", label: "Web server 172.16.50.10", x: 85, y: 18 },
            { id: "app", label: "App server and finance database", x: 85, y: 82 },
          ],
          links: [
            ["net", "fw"],
            ["fw", "web"],
            ["fw", "app"],
          ],
          spots: [
            { id: "s1", x: 85, y: 34 },
            { id: "s2", x: 85, y: 66 },
            { id: "s3", x: 45, y: 34 },
          ],
        },
        options: [
          { id: "dmz", label: "DMZ (screened subnet) for internet-facing systems" },
          { id: "inside", label: "Inside network, not reachable directly from the internet" },
          { id: "control", label: "Control point that enforces the rules between zones" },
          { id: "mgmt", label: "Management network for jump hosts" },
        ],
        answer: { s1: "dmz", s2: "inside", s3: "control" },
        explanation:
          "Lesson 2: a DMZ sits between the internet and the inside. Internet users reach specific services in it, it reaches only named servers inside, and the inside cannot be reached from the internet directly. The firewall is the control point that applies those rules.",
      },
      {
        id: "dmzrules",
        kind: "multi",
        lesson: 2,
        prompt: "Which rules belong in the DMZ policy? Choose all that apply.",
        options: [
          { id: "web", label: "Internet to the web server on TCP 443 only" },
          { id: "app", label: "Web server to the app server 10.10.40.20 on TCP 8443 only" },
          { id: "jump", label: "Administrators to the DMZ through a jump host" },
          { id: "any", label: "Web server to the whole inside network on any port, because the app needs it" },
          { id: "db", label: "A copy of the finance database in the DMZ so the web server answers faster" },
          { id: "join", label: "Join the web server to the internal domain and reuse the admin passwords" },
        ],
        answer: ["web", "app", "jump"],
        explanation:
          "Lesson 2: the internet reaches only the published port, the DMZ reaches only named inside servers and ports, and administration goes through a jump host. Broad DMZ-to-inside rules, databases in the DMZ and shared credentials are the lesson's common mistakes.",
      },
      {
        id: "micro",
        kind: "single",
        lesson: 3,
        prompt:
          "Three web servers and two databases share one subnet. Which control stops a compromised web server from trying the databases on every port and the other web servers?",
        options: [
          { id: "hostfw", label: "Default-deny policy on each workload: a database accepts TCP 5432 only from the web servers, and a web server accepts TCP 443 only from the load balancer." },
          { id: "perimeter", label: "A stronger firewall at the internet edge, because it sees all traffic between the servers." },
          { id: "bigger", label: "A larger subnet mask so the servers are further apart." },
          { id: "banner", label: "A login banner on every server." },
        ],
        answer: "hostfw",
        explanation:
          "Lesson 3: perimeter firewalls rarely see east-west traffic, so microsegmentation applies rules at the workload with host firewalls, tags or security groups, with default deny as the baseline.",
      },
      {
        id: "zt",
        kind: "single",
        lesson: 4,
        prompt:
          "A contractor needs the reporting web application, and only that. Which access design follows zero trust principles?",
        options: [
          { id: "ztna", label: "Sign in with multi-factor authentication from a managed device, then allow a connection to that one application for the session." },
          { id: "vpn", label: "A VPN that gives the contractor an internal address, because the internal network is trusted." },
          { id: "shared", label: "A shared account for all contractors, so access is easy to revoke at once." },
          { id: "product", label: "Buy a product labelled zero trust and give it every contractor." },
        ],
        answer: "ztna",
        explanation:
          "Lesson 4: location is not trust. Verify identity and device health explicitly, grant least privilege to one resource, and assume breach. ZTNA connects a user to a named application instead of placing them on the network.",
      },
      {
        id: "backup",
        kind: "single",
        lesson: 5,
        prompt:
          "In log-only mode for two weeks, the firewall logs show an unlisted backup job using TCP 10000 to the file server. What do you do?",
        options: [
          { id: "owner", label: "Confirm the job with its owner, add a specific rule for it with that owner recorded, then enforce." },
          { id: "ignore", label: "Ignore it and enforce, because it was not in the first flow matrix." },
          { id: "anyany", label: "Add an any-any permit until the weekend so nothing breaks." },
          { id: "stop", label: "Cancel the whole segmentation project." },
        ],
        answer: "owner",
        explanation:
          "Lesson 5: monitor before blocking. Log-only mode exists to find flows nobody listed. Add each real flow with an owner, so a rule is never left that nobody dares remove.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the segmentation project in the order you should run it.",
        items: [
          { id: "nmap", label: "Test from a staff laptop with a scan that blocked traffic is blocked and needed traffic works" },
          { id: "logonly", label: "Apply the rules in log-only mode and review what would be blocked" },
          { id: "inventory", label: "List systems with owners, purposes and the data they hold" },
          { id: "enforce", label: "Enforce one zone at a time in a quiet window, with a rollback ready" },
          { id: "matrix", label: "Define zones and write the flow matrix of allowed traffic" },
          { id: "flows", label: "Map real flows from flow data and logs" },
        ],
        answer: ["inventory", "flows", "matrix", "logonly", "enforce", "nmap"],
        explanation:
          "Lesson 5: inventory first, map the flows, define zones and the matrix, monitor before blocking, enforce in stages with a rollback, and test from the attacker's side.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "bgp-fundamentals",
    slug: "connect-to-two-internet-providers",
    ticket: {
      id: "NET-28001",
      title: "Connect to Two Internet Providers",
      priority: "High",
      from: "Marta Okafor, Operations Manager",
      request:
        "Last month a single provider outage took the company offline for a morning. We have ordered a second internet link. Tomas has to bring up BGP with both providers so our address block is reachable through either one. We want ISP-A to carry our traffic in normal times and ISP-B to be the backup, and we must never carry one provider's traffic to the other. The ISP-B session will not come up. Work through the design and the fault.",
      requirements: [
        "Use the evidence on this page: Marta's note, the BGP summary, the neighbor detail, the access list and the route table.",
        "Complete all twelve parts. A part counts only when your answer is correct; you can try again as often as you like.",
        "This lab uses documentation ASNs (64496 to 64511) and documentation address blocks, as the lessons do.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: Second internet provider\n\nOur AS number is 64500 and our address block is 198.51.100.0/24. ISP-A is AS 64501; its router is 203.0.113.1 on our link 203.0.113.0/30. ISP-B is AS 64502; its router is 192.0.2.1 on our link 192.0.2.0/30. Our two edge routers are EDGE-1 (to ISP-A) and EDGE-2 (to ISP-B) and they peer with each other inside our network. A core router also needs the routes. The ISP-B side was done yesterday and is not working.\nThanks, Marta",
      },
      {
        id: "summary",
        title: "EDGE-2: show ip bgp summary",
        kind: "log",
        body:
          "EDGE-2# show ip bgp summary\nBGP router identifier 192.0.2.10, local AS number 64500\n\nNeighbor        V    AS MsgRcvd MsgSent   TblVer  InQ OutQ Up/Down  State/PfxRcd\n192.0.2.1       4 64502       0       0        1    0    0 never    Active\n10.0.0.1        4 64500      52      55       12    0    0 00:41:12        3",
      },
      {
        id: "detail",
        title: "EDGE-2: ping and neighbor detail",
        kind: "log",
        body:
          "EDGE-2# ping 192.0.2.1\n!!!!!\nSuccess rate is 100 percent (5/5)\n\nEDGE-2# show ip bgp neighbors 192.0.2.1\nBGP neighbor is 192.0.2.1, remote AS 64502, external link\n  BGP state = Active\n  Connections established 0; dropped 0\n  Last reset never\n\nEDGE-2# show ip access-lists FROM-ISP-B\nExtended IP access list FROM-ISP-B\n    10 permit icmp any any\n    20 deny ip any any\n(applied inbound on GigabitEthernet0/1)",
      },
      {
        id: "core",
        title: "Core router: show ip bgp 203.0.113.128/25",
        kind: "log",
        body:
          "CORE# show ip bgp 203.0.113.128/25\nBGP routing table entry for 203.0.113.128/25\n  64501 64496\n    203.0.113.1 (inaccessible) from 10.0.0.2 (192.0.2.11)\n      Origin IGP, localpref 100, valid, internal\n\nCORE# show ip route 203.0.113.128\n% Network not in table",
      },
      {
        id: "paths",
        title: "EDGE-1: show ip bgp 203.0.113.128/25 (a SaaS prefix reached through both providers)",
        kind: "table",
        body:
          "Path | Learned from | Weight | Local pref | AS path | Origin\nvia ISP-A | 203.0.113.1 | 0 | 100 | 64501 64496 | IGP\nvia ISP-B | 10.0.0.2 (EDGE-2, iBGP) | 0 | 100 | 64502 64503 64496 | IGP",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt:
          "Why does this company need BGP when a company with one provider can use a static default route?",
        options: [
          { id: "a", label: "It has more than one provider and wants its own address block announced through both, with policy over which is used" },
          { id: "b", label: "BGP finds the fastest path through the office LAN better than OSPF" },
          { id: "c", label: "BGP discovers its neighbors automatically, so there is nothing to configure" },
          { id: "d", label: "Static routes cannot carry traffic to the internet" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: BGP is for connecting separate networks under policy. You need it when you have several providers and want your own block announced through both. BGP peers are configured by hand and run over TCP port 179.",
      },
      {
        id: "loop",
        kind: "single",
        lesson: 2,
        prompt:
          "EDGE-1 receives a route from ISP-A with the AS path 64501 64510 64500. What does it do with it?",
        options: [
          { id: "a", label: "Rejects it, because the path already contains its own ASN 64500, which means a loop" },
          { id: "b", label: "Installs it, because shorter paths are always better" },
          { id: "c", label: "Installs it and removes 64500 from the path" },
          { id: "d", label: "Sends it to ISP-B so the loop can be broken there" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a BGP router rejects any route whose AS_PATH already contains its own ASN. This is how BGP prevents loops between autonomous systems.",
      },
      {
        id: "types",
        kind: "table",
        lesson: 3,
        prompt: "Classify each BGP session.",
        columns: ["Session type"],
        rows: [
          { id: "ispa", label: "EDGE-1 (AS 64500) to ISP-A (AS 64501)", cells: [{ id: "ispa", column: "Session type" }] },
          { id: "inside", label: "EDGE-1 (AS 64500) to EDGE-2 (AS 64500)", cells: [{ id: "inside", column: "Session type" }] },
          { id: "ispb", label: "EDGE-2 (AS 64500) to ISP-B (AS 64502)", cells: [{ id: "ispb", column: "Session type" }] },
        ],
        options: [
          { id: "ebgp", label: "eBGP (different ASes)" },
          { id: "ibgp", label: "iBGP (same AS)" },
          { id: "igp", label: "An interior routing protocol, not BGP" },
        ],
        answer: { ispa: "ebgp", inside: "ibgp", ispb: "ebgp" },
        explanation:
          "Lesson 3: peers in different ASes use eBGP (administrative distance 20 on Cisco IOS), peers in the same AS use iBGP (200).",
      },
      {
        id: "nexthop",
        kind: "single",
        lesson: 3,
        prompt:
          "The core router has the SaaS route in its BGP table, marked inaccessible, with next hop 203.0.113.1, and nothing in its routing table. What is the usual fix?",
        options: [
          { id: "a", label: "Set next-hop-self on the edge routers for their iBGP neighbors, or carry the edge link in the IGP, so the core can reach the next hop" },
          { id: "b", label: "Lower the administrative distance of iBGP to 20" },
          { id: "c", label: "Add ebgp-multihop on the core router" },
          { id: "d", label: "Reset the session to ISP-A" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: an iBGP router does not change the next hop, so the core receives the provider's own address, which it cannot reach. next-hop-self on the edge, or advertising the edge link in the IGP, fixes that.",
      },
      {
        id: "prefer",
        kind: "table",
        lesson: 4,
        prompt: "For each setting, what makes a value better when BGP chooses a path?",
        columns: ["Preferred value"],
        rows: [
          { id: "lp", label: "LOCAL_PREF", cells: [{ id: "lp", column: "Preferred value" }] },
          { id: "med", label: "MED", cells: [{ id: "med", column: "Preferred value" }] },
          { id: "aspath", label: "AS_PATH length", cells: [{ id: "aspath", column: "Preferred value" }] },
          { id: "weight", label: "Weight (Cisco only)", cells: [{ id: "weight", column: "Preferred value" }] },
        ],
        options: [
          { id: "higher", label: "Higher" },
          { id: "lower", label: "Lower" },
          { id: "shorter", label: "Shorter" },
          { id: "longer", label: "Longer" },
        ],
        answer: { lp: "higher", med: "lower", aspath: "shorter", weight: "higher" },
        explanation:
          "Lesson 4: higher local preference and higher weight win, lower MED wins, and a shorter AS_PATH wins. LOCAL_PREF stays inside your AS and is the main tool for choosing an exit.",
      },
      {
        id: "policy",
        kind: "multi",
        lesson: 5,
        prompt:
          "Marta wants ISP-A used normally and ISP-B as a backup, in both directions, without becoming a transit network. Which changes do that? Pick all that apply.",
        options: [
          { id: "lp", label: "Set a higher local preference, such as 200, on routes received from ISP-A with a route map applied in" },
          { id: "prepend", label: "Prepend our ASN a few times on the 198.51.100.0/24 announcement sent to ISP-B" },
          { id: "filter", label: "Apply an outbound filter on both providers that permits only 198.51.100.0/24" },
          { id: "lpout", label: "Set local preference 200 on what we send to ISP-A, and expect ISP-A to follow it" },
          { id: "prependA", label: "Prepend our ASN toward ISP-A so ISP-A is the backup" },
          { id: "all", label: "Advertise every route learned from each provider to the other, for redundancy" },
        ],
        answer: ["lp", "prepend", "filter"],
        explanation:
          "Lesson 5: local preference steers outbound traffic, because every router in your AS follows it. Prepending toward the provider you want used less makes your path look longer to the networks outside, which influences inbound traffic. An outbound filter stops you becoming a transit network. Local preference is never sent to an eBGP neighbor, and prepending toward ISP-A would do the opposite of what is wanted.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 6,
        prompt:
          "The ping to 192.0.2.1 works but the ISP-B session is stuck in Active with no connections established. What is the most likely cause?",
        options: [
          { id: "a", label: "The inbound access list on Gi0/1 allows only ICMP, so TCP port 179 never reaches the router" },
          { id: "b", label: "A wrong remote-as, which would show as a NOTIFICATION and not leave the session in Active" },
          { id: "c", label: "A hold time mismatch, which the routers settle by using the lower value" },
          { id: "d", label: "The iBGP rule that routes are not passed between iBGP peers" },
        ],
        answer: "a",
        explanation:
          "Lesson 6: Active means the router is trying to open the TCP connection and has not managed. If the neighbor address answers a ping, a filter on TCP port 179 is the next suspect. The access list denies everything except ICMP.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 6,
        prompt: "A provider route is missing from EDGE-2's routing table. Put the checks in order.",
        items: [
          { id: "table", label: "Is the route in the BGP table, and is it the best path?" },
          { id: "sent", label: "Is the neighbor sending it (the PfxRcd count and the received routes)?" },
          { id: "installed", label: "Was it installed in the routing table, or beaten by a source with a lower administrative distance?" },
          { id: "policy", label: "Did our inbound policy reject it?" },
        ],
        answer: ["sent", "policy", "table", "installed"],
        explanation:
          "Lesson 6: check whether the neighbor is sending the route, then whether your inbound policy rejected it, then whether it is in the BGP table and best, then whether it was installed in the routing table.",
      },
      {
        id: "bestpath",
        kind: "single",
        lesson: 7,
        prompt:
          "Look at the SaaS prefix on EDGE-1. Before any policy change, which path is best and why?",
        options: [
          { id: "a", label: "Via ISP-A, because weight and local preference tie and its AS path is shorter (2 against 3)" },
          { id: "b", label: "Via ISP-B, because iBGP routes are preferred" },
          { id: "c", label: "Via ISP-B, because it has the longer AS path and so more information" },
          { id: "d", label: "Both are installed, because BGP always load-shares between providers" },
        ],
        answer: "a",
        explanation:
          "Lesson 7: BGP stops at the first rule that picks a winner. Weight and local preference tie, a locally originated route is not involved, so the shortest AS path wins. By default BGP installs one best path.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 7,
        prompt: "Put the best-path rules in the order Cisco IOS applies them.",
        items: [
          { id: "med", label: "Lowest MED (from the same neighboring AS)" },
          { id: "lp", label: "Highest local preference" },
          { id: "origin", label: "Lowest origin code (IGP before EGP before incomplete)" },
          { id: "weight", label: "Highest weight" },
          { id: "aspath", label: "Shortest AS path" },
        ],
        answer: ["weight", "lp", "aspath", "origin", "med"],
        explanation:
          "Lesson 7: weight, local preference, locally originated, AS path length, origin, then MED. A longer path can still win if it has a higher weight or local preference, because those steps come first.",
      },
      {
        id: "outfilter",
        kind: "single",
        lesson: 8,
        prompt:
          "Which outbound prefix list stops the company becoming a transit network between its two providers?",
        options: [
          { id: "a", label: "permit 198.51.100.0/24 (and nothing else)" },
          { id: "b", label: "permit 0.0.0.0/0 le 32" },
          { id: "c", label: "permit 203.0.113.0/24 le 32" },
          { id: "d", label: "deny 198.51.100.0/24, permit everything else" },
        ],
        answer: "a",
        explanation:
          "Lesson 8: a customer that is not a transit provider should advertise only its own prefixes. A prefix list that permits 0.0.0.0/0 le 32 matches everything and so filters nothing, and the implicit deny at the end drops the rest.",
      },
      {
        id: "infilter",
        kind: "multi",
        lesson: 8,
        prompt: "Which protections belong on the inbound side of each provider session? Pick all that apply.",
        options: [
          { id: "private", label: "Reject private ranges such as 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16" },
          { id: "long", label: "Reject IPv4 prefixes longer than /24" },
          { id: "maxp", label: "Set a maximum-prefix limit sized to what the provider really sends" },
          { id: "trust", label: "Accept everything, because the provider already filters" },
          { id: "outonly", label: "Filter outbound only, since inbound filters protect nobody" },
          { id: "tiny", label: "Set maximum-prefix to 1 so any change shuts the session" },
        ],
        answer: ["private", "long", "maxp"],
        explanation:
          "Lesson 8: filter both directions. An inbound filter protects you from prefixes that should never be on the internet, such as private ranges and very long prefixes, and a sensible maximum-prefix limits the damage if a neighbor leaks a full table. A limit set too low shuts the session on normal growth.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "vrfs-and-path-isolation",
    slug: "connect-an-acquired-company-with-overlapping-addresses",
    ticket: {
      id: "NET-31001",
      title: "Acquired Company Overlaps Our 10.20.0.0/16",
      priority: "High",
      from: "Marta Okafor, Operations Manager",
      request:
        "We bought a small company and its office network uses the same 10.20.0.0/16 range as headquarters. Until it can be renumbered, its staff must reach our shared DNS server and its DHCP and time services, and nothing else of ours. Tomas started on HQ-R1 with VRFs and found several things behaving oddly. Work out what is wrong and what the design should be.",
      requirements: [
        "Use the evidence on this page: Marta's note, the VRF interface list, the failed tests and the service settings.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
        "Only private and documentation addresses are used.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: Acquired office\n\nHQ-R1 now has three tables. VRF HQ holds our 10.20.0.0/16. VRF ACQ holds the acquired office's 10.20.0.0/16. The global table holds the shared services: DNS at 192.0.2.53, DHCP at 192.0.2.67, NTP at 192.0.2.123 and syslog at 192.0.2.99. The router's management interface Gi0/0 is going into a VRF called MGMT with address 192.0.2.10/24 and gateway 192.0.2.1. Until the acquired office is renumbered, it will reach the shared services through a translated range, 10.60.0.0/24, which is unique across the company.\nThanks, Marta",
      },
      {
        id: "vrfif",
        title: "HQ-R1: show ip vrf interfaces",
        kind: "log",
        body:
          "HQ-R1# show ip vrf interfaces\nInterface              IP-Address      VRF                  Protocol\nGi0/0                  192.0.2.10      MGMT                 up\nGi0/1                  10.20.1.1       HQ                   up\nGi0/2                  unassigned      ACQ                  up\n\nTomas typed these on Gi0/2, in this order:\n interface GigabitEthernet0/2\n  ip address 10.20.1.1 255.255.255.0\n  vrf forwarding ACQ",
      },
      {
        id: "route",
        title: "Looking for the acquired office route",
        kind: "log",
        body:
          "HQ-R1# show ip route 10.20.1.0\n% Network not in table\n\nTomas fixed Gi0/2 and the ACQ network is up. He now says the route is missing from the router.",
      },
      {
        id: "tests",
        title: "The failed DNS test",
        kind: "log",
        body:
          "HQ-R1# ping 192.0.2.53\n!!!!!\nSuccess rate is 100 percent (5/5)\n\nHQ-R1# ping vrf ACQ 192.0.2.53 source 10.60.0.1\n.....\nSuccess rate is 0 percent (0/5)\n\nHQ-R1# show ip route vrf ACQ 192.0.2.53\nRouting entry for 192.0.2.53/32\n  Known via \"static\", distance 1, metric 0\n  Routing Descriptor Blocks:\n  * directly connected, via GigabitEthernet0/3\n\nHQ-R1# show ip route 10.60.0.0\n% Network not in table",
      },
      {
        id: "mgmt",
        title: "Tomas's management complaint",
        kind: "email",
        body:
          "Subject: Cannot ping the jump host\n\nI can SSH into HQ-R1 from the admin network, but from the router 'ping 192.0.2.50' (the jump host) fails. Gi0/0 is up in the MGMT VRF and has its address.",
      },
      {
        id: "services",
        title: "Service settings Tomas planned",
        kind: "table",
        body:
          "Service | Server | Where the server lives\nNTP | 192.0.2.123 | reached through VRF MGMT\nSyslog | 192.0.2.99 | reached through VRF MGMT\nDHCP relay on Gi0/2 (ACQ) | 192.0.2.67 | in the global table",
      },
    ],
    parts: [
      {
        id: "addrlost",
        kind: "single",
        lesson: 1,
        prompt:
          "Gi0/2 shows its address as unassigned after Tomas typed the commands shown. Why?",
        options: [
          { id: "a", label: "Applying vrf forwarding after the address removed the address, so he must re-enter the address after the VRF" },
          { id: "b", label: "Two VRFs cannot use the same address, so the router deleted it" },
          { id: "c", label: "The interface needs a route distinguisher first" },
          { id: "d", label: "The interface is shut down, which clears its address" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: put an interface in its VRF before giving it an IP address. Applying the VRF removes any address already on the interface. Two VRFs can hold the same address, which is the point of this design.",
      },
      {
        id: "whichtable",
        kind: "single",
        lesson: 1,
        prompt:
          "show ip route 10.20.1.0 says the network is not in the table, yet the acquired office is up. What is the right check?",
        options: [
          { id: "a", label: "show ip route vrf ACQ 10.20.1.0, because the global table never shows VRF routes" },
          { id: "b", label: "Reload the router so the VRF routes appear in the global table" },
          { id: "c", label: "Leak 10.20.0.0/16 into the global table first" },
          { id: "d", label: "show vlan brief" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: show ip route with no VRF reads only the global table. A route that exists in a VRF is not shown there, so look in the VRF that holds it.",
      },
      {
        id: "design",
        kind: "single",
        lesson: 2,
        prompt:
          "What is the right way to let the acquired office use the shared DNS server while both networks keep 10.20.0.0/16?",
        options: [
          { id: "a", label: "Keep ACQ and HQ in separate VRFs, translate the acquired clients to the unique 10.60.0.0/24, and leak only the specific routes the DNS traffic needs, in both directions" },
          { id: "b", label: "Leak the whole 10.20.0.0/16 from ACQ into the HQ VRF so everything can talk" },
          { id: "c", label: "Put both offices in one VRF and let the router pick the right 10.20.0.0/16" },
          { id: "d", label: "Leak a default route from the global table into ACQ so it can reach everything" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a table cannot hold two different routes for one prefix, so the overlapping range cannot be leaked without translating one side first or renumbering. Leak the smallest set of prefixes, and make every leak two-way.",
      },
      {
        id: "leaks",
        kind: "table",
        lesson: 2,
        prompt: "For each route, say where it belongs.",
        columns: ["Where it goes"],
        rows: [
          { id: "dns", label: "Host route to 192.0.2.53/32, so ACQ can reach DNS", cells: [{ id: "dns", column: "Where it goes" }] },
          { id: "back", label: "Return route to 10.60.0.0/24, the translated ACQ clients, so DNS replies get back", cells: [{ id: "back", column: "Where it goes" }] },
          { id: "default", label: "A default route 0.0.0.0/0 leaked into ACQ so it can reach everything", cells: [{ id: "default", column: "Where it goes" }] },
          { id: "overlap", label: "A route for 10.20.0.0/16 leaked between HQ and ACQ", cells: [{ id: "overlap", column: "Where it goes" }] },
        ],
        options: [
          { id: "acq", label: "In the ACQ table, pointing at the global table" },
          { id: "global", label: "In the global table, pointing back at ACQ" },
          { id: "none", label: "Nowhere: do not leak it" },
          { id: "hq", label: "In the HQ table" },
        ],
        answer: { dns: "acq", back: "global", default: "none", overlap: "none" },
        explanation:
          "Lesson 2: the DNS host route goes in the ACQ table and the return route goes in the global table, so the leak works in both directions. A leaked default route gives the other VRF far more reach than intended, and the overlapping range cannot be leaked at all.",
      },
      {
        id: "mgmtping",
        kind: "single",
        lesson: 3,
        prompt:
          "Tomas can SSH to HQ-R1 but ping 192.0.2.50 from the router fails. Gi0/0 is up in VRF MGMT. What is the fix?",
        options: [
          { id: "a", label: "Name the VRF: ping vrf MGMT 192.0.2.50, and make sure the MGMT VRF has a default route to 192.0.2.1" },
          { id: "b", label: "Move Gi0/0 back into the global table" },
          { id: "c", label: "Give the MGMT interface an address in 10.20.0.0/16" },
          { id: "d", label: "Add a leak from ACQ to the global table" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: ping, ssh and copy look in the global table unless you name the VRF. The MGMT interface also needs a default route inside that VRF. A typical ticket 'I can SSH but the ping fails' is a ping that used the wrong table.",
      },
      {
        id: "keyword",
        kind: "table",
        lesson: 4,
        prompt: "How should each service be pointed at its server?",
        columns: ["Setting"],
        rows: [
          { id: "ntp", label: "NTP to 192.0.2.123", cells: [{ id: "ntp", column: "Setting" }] },
          { id: "dhcp", label: "DHCP relay on the ACQ interface to 192.0.2.67", cells: [{ id: "dhcp", column: "Setting" }] },
          { id: "syslog", label: "Syslog to 192.0.2.99", cells: [{ id: "syslog", column: "Setting" }] },
        ],
        options: [
          { id: "mgmt", label: "Name the MGMT VRF: ntp server vrf MGMT, logging host ... vrf MGMT" },
          { id: "global", label: "Helper address in the global table: ip helper-address global 192.0.2.67" },
          { id: "auto", label: "Nothing: the service follows the interface's VRF automatically" },
        ],
        answer: { ntp: "mgmt", dhcp: "global", syslog: "mgmt" },
        explanation:
          "Lesson 4: a service does not use a VRF unless you tell it to. NTP and syslog reached through the management VRF name that VRF, and a DHCP relay on a VRF interface needs to know which table holds the server, here the global table.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the checks for 'ACQ cannot reach DNS' in a sensible order.",
        items: [
          { id: "back", label: "Check the return route in the global table for the translated range" },
          { id: "ping", label: "Ping from inside the VRF, with a source address: ping vrf ACQ 192.0.2.53 source 10.60.0.1" },
          { id: "vrf", label: "Confirm which VRF each interface is in with show ip vrf interfaces" },
          { id: "route", label: "Check the route to the target in the source VRF" },
          { id: "retest", label: "Add the missing route and retest" },
        ],
        answer: ["vrf", "route", "ping", "back", "retest"],
        explanation:
          "Lesson 5: work out which VRF each end is in, check the route in the source VRF, test with the VRF and a source address, then check the return route in the other table before changing anything. Retest after the fix.",
      },
      {
        id: "oneway",
        kind: "single",
        lesson: 5,
        prompt:
          "In the failed test, the ACQ table has a route to 192.0.2.53 and a ping with the VRF and source still fails. The global table has no route to 10.60.0.0. What is wrong?",
        options: [
          { id: "a", label: "The leak is one-way: DNS replies have no return route to 10.60.0.0/24, so add one in the global table" },
          { id: "b", label: "The ping should have been run without vrf" },
          { id: "c", label: "Replace the host route with a default route in ACQ" },
          { id: "d", label: "Remove the HQ VRF so the tables merge" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: the packet arrives but the reply is lost because the other table has no way back. Add the specific return route rather than leaking more routes, which would weaken the isolation.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "wireless-security",
    slug: "secure-the-company-wi-fi",
    ticket: {
      id: "NET-3701",
      title: "Secure the Company Wi-Fi",
      priority: "High",
      from: "Priya Raman, Head of Finance",
      request:
        "Everyone at Brightwater uses one Wi-Fi password and it is written on the whiteboard. A contractor who left in March can still join. Our auditor asked how we know who is on the network and whether strangers' access points are plugged into it. Please fix the staff Wi-Fi, deal with anything suspicious, and keep guests away from our systems.",
      requirements: [
        "Use the evidence on this page: Priya's note, the access point survey and the switch lookup.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Wi-Fi audit findings\n\nThe auditor's findings: (1) staff SSID \"Brightwater\" uses WPA2-Personal with one shared passphrase, (2) we cannot show who connected, (3) there is no list of approved access points, and (4) guests use the same SSID as staff. We have a Windows server that could run RADIUS and a directory of all staff accounts.\nPriya",
      },
      {
        id: "survey",
        title: "Access point survey from the controller",
        kind: "table",
        body:
          "BSSID | SSID | Channel | Signal | On approved list\naa:aa:aa:00:00:01 | Brightwater | 36 | -48 dBm | Yes\naa:aa:aa:00:00:02 | Brightwater | 149 | -52 dBm | Yes\n9c:3d:cf:11:22:33 | Brightwater | 6 | -41 dBm | No\n44:55:66:77:88:99 | CafeNextDoor | 11 | -78 dBm | No\n9c:3d:cf:11:22:34 | TP-Office | 1 | -45 dBm | No",
      },
      {
        id: "switch",
        title: "Switch lookup for the unknown BSSIDs",
        kind: "log",
        body:
          "SW-FIN-2# show mac address-table address 9c3d.cf11.2233\nVlan  Mac Address       Type     Ports\n10    9c3d.cf11.2233    DYNAMIC  Gi1/0/14\n\nSW-FIN-2# show mac address-table address 4455.6677.8899\n(no entry)\n\nSW-FIN-2# show mac address-table address 9c3d.cf11.2234\n(no entry)",
      },
    ],
    parts: [
      {
        id: "weakness",
        kind: "single",
        lesson: 2,
        prompt: "What is the main problem with the shared passphrase on the staff SSID?",
        options: [
          { id: "a", label: "Everyone holds the same secret, so users cannot be told apart and a leaver who knows it can still join" },
          { id: "b", label: "WPA2 cannot encrypt traffic at all" },
          { id: "c", label: "The passphrase is too long for the access points to accept" },
          { id: "d", label: "Personal mode needs a RADIUS server, which is missing" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: with a shared passphrase you cannot tell users apart, and removing a leaver means changing the passphrase everywhere. WPA2 does encrypt, and Personal mode needs no extra server.",
      },
      {
        id: "mode",
        kind: "single",
        lesson: 2,
        prompt: "Which design fits the staff network best, given the Windows server and the staff directory?",
        options: [
          { id: "a", label: "WPA2 or WPA3 Enterprise with 802.1X and RADIUS, so each person signs in with their own account" },
          { id: "b", label: "Keep WPA2-Personal but hide the SSID" },
          { id: "c", label: "Keep the passphrase and change it every year" },
          { id: "d", label: "Use an open SSID with a captive portal" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: Enterprise mode gives each user their own credentials and keys, lets you disable one account without touching the rest, and gives accounting of who connected. A captive portal does not encrypt anything (lesson 5).",
      },
      {
        id: "roles",
        kind: "table",
        lesson: 3,
        prompt: "Match each part of the 802.1X sign-in to its role.",
        columns: ["Component", "Role"],
        rows: [
          { id: "laptop", label: "A staff laptop", cells: [{ id: "laptop", column: "Role" }] },
          { id: "ap", label: "The access point", cells: [{ id: "ap", column: "Role" }] },
          { id: "server", label: "The RADIUS server", cells: [{ id: "server", column: "Role" }] },
        ],
        options: [
          { id: "supp", label: "Supplicant: the client that wants access" },
          { id: "auth", label: "Authenticator: enforces access and relays the request, without knowing the credentials" },
          { id: "as", label: "Authentication server: checks the credentials and answers accept or reject" },
          { id: "ca", label: "Rogue AP: a device nobody approved" },
        ],
        answer: { laptop: "supp", ap: "auth", server: "as" },
        explanation:
          "Lesson 3: the supplicant is the client, the authenticator (the AP or controller) controls access and wraps EAP in RADIUS, and the authentication server decides.",
      },
      {
        id: "classify",
        kind: "table",
        lesson: 4,
        prompt: "Use the survey and the switch lookup to classify each unapproved access point.",
        columns: ["BSSID", "Classification"],
        rows: [
          { id: "b1", label: "9c:3d:cf:11:22:33 (Brightwater, strong signal)", cells: [{ id: "b1", column: "Classification" }] },
          { id: "b2", label: "44:55:66:77:88:99 (CafeNextDoor)", cells: [{ id: "b2", column: "Classification" }] },
          { id: "b3", label: "9c:3d:cf:11:22:34 (TP-Office)", cells: [{ id: "b3", column: "Classification" }] },
        ],
        options: [
          { id: "rogue", label: "Rogue on the wired network: its MAC is on a switch port, and it copies our SSID" },
          { id: "neighbour", label: "Neighbour: visible but not on our wired network" },
          { id: "approved", label: "Approved access point" },
        ],
        answer: { b1: "rogue", b2: "neighbour", b3: "neighbour" },
        explanation:
          "Lesson 4: a rogue is more serious when its MAC address appears on your wired network, and an AP that copies your SSID can also be an evil twin. The other two are not on any switch port, so they are neighbours that mostly cause interference.",
      },
      {
        id: "response",
        kind: "order",
        lesson: 4,
        prompt: "Put the response to the rogue AP in a sensible order.",
        items: [
          { id: "prevent", label: "Add 802.1X or port security on access ports and disable unused ports" },
          { id: "port", label: "Note the switch port from the MAC lookup (Gi1/0/14) and disable it" },
          { id: "record", label: "Find the device, then record what happened" },
          { id: "list", label: "Check the BSSID against the approved list and search the switches for its MAC address" },
        ],
        answer: ["list", "port", "record", "prevent"],
        explanation:
          "Lesson 4: compare against the approved list, search the switches for the MAC, note and disable the port, find the device and record it, then prevent it happening again on the wired side. Containment by deauthentication is not chosen: it interferes with others and needs approval first.",
      },
      {
        id: "guest",
        kind: "multi",
        lesson: 5,
        prompt: "Which measures keep guests away from staff systems? Choose every correct one.",
        options: [
          { id: "ssid", label: "A separate guest SSID" },
          { id: "vlan", label: "A separate guest VLAN and subnet" },
          { id: "fw", label: "Firewall rules that allow DHCP, DNS and the internet and deny the private ranges" },
          { id: "client", label: "Client isolation on the guest SSID" },
          { id: "portal", label: "A captive portal alone, with guests on the staff VLAN" },
        ],
        answer: ["ssid", "vlan", "fw", "client"],
        explanation:
          "Lesson 5: isolation works in layers: separate SSID, separate VLAN, firewall rules and client isolation. A captive portal controls access but does not isolate or encrypt anything.",
      },
      {
        id: "test",
        kind: "single",
        lesson: 5,
        prompt: "From a laptop on the guest SSID, which result shows the isolation works?",
        options: [
          { id: "a", label: "Connections to a staff file server and an AP management address fail, and a connection to the internet on port 443 succeeds" },
          { id: "b", label: "All three connections succeed" },
          { id: "c", label: "Only the internet connection fails" },
          { id: "d", label: "No test is needed after the firewall is configured" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: guests need the internet and nothing else, so internal addresses must fail and the internet must succeed. Isolation that was never tested is only a belief, so repeat the test after every change.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "voice-and-video-networks",
    slug: "prepare-the-network-for-a-new-phone-system",
    ticket: {
      id: "NET-5501",
      title: "Prepare the Network for a New Phone System",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "We are replacing the old phones with IP phones and a SIP phone system in four weeks. Please check that the network is ready: capacity, firewall, branch links, desk ports and power. Then give the phone vendor a short list of what must be fixed first.",
      requirements: [
        "Use the vendor's pilot notes, the firewall log, the branch measurements and the switch excerpt on this page.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "pilot",
        title: "Phone vendor pilot notes",
        kind: "email",
        body:
          "From: Tomasz Kowal, phone vendor\nTo: Priya Raman\n\nHeadquarters will have 20 simultaneous calls at peak, using G.711 with 20 ms packets. The phone system (SIP server) is at 10.20.30.5. In the pilot, phones registered and calls rang and connected, but the person who answered could not hear the caller. Some wireless softphone users on floor 3 also reported choppy audio at lunchtime.\n\nThe phone system uses UDP ports 16384 to 16482 for audio.",
      },
      {
        id: "fwlog",
        title: "Firewall log during a pilot call (example values)",
        kind: "log",
        body:
          "10:02:11 permit udp 10.20.12.41:5060 -> 10.20.30.5:5060\n10:02:11 permit udp 10.20.30.5:5060 -> 10.20.12.41:5060\n10:02:13 deny   udp 10.20.12.41:16390 -> 10.20.30.5:16410\n10:02:13 deny   udp 10.20.30.5:16410 -> 10.20.12.41:16390\n10:02:15 deny   udp 10.20.12.41:16390 -> 10.20.30.5:16410",
      },
      {
        id: "paths",
        title: "Branch call report, one-way delay and packet loss from the phone system's call reports",
        kind: "table",
        body:
          "Branch | One-way delay | Packet loss\nEast | 40 ms | 0.1%\nNorth | 95 ms | 0.5%\nWest | 180 ms | 0.2%\nSouth | 60 ms | 2.5%",
      },
      {
        id: "port",
        title: "Excerpt from SW-FLOOR1, desk 12 (example values)",
        kind: "log",
        body:
          "interface GigabitEthernet1/0/12\n description Desk 12 phone and PC\n switchport mode access\n switchport access vlan 10\n spanning-tree portfast\n power inline never\n!\nshow power inline (summary)\nAvailable: 370.0 W   Used: 0.0 W",
      },
    ],
    parts: [
      {
        id: "capacity",
        kind: "single",
        lesson: 1,
        prompt:
          "Headquarters needs 20 simultaneous G.711 calls at 20 ms packets. About how much bandwidth does that need in each direction at the IP layer, before headroom?",
        options: [
          { id: "codec", label: "About 1.3 Mbps, because 20 calls at 64 kbps is the codec rate" },
          { id: "ip", label: "About 1.6 Mbps, because each call is about 80 kbps per direction once the RTP, UDP and IP headers are added" },
          { id: "small", label: "About 160 kbps, because voice packets are tiny" },
          { id: "double", label: "About 3.2 Mbps, because each call needs the rate in both directions added together" },
        ],
        answer: "ip",
        explanation:
          "Lesson 1: each packet carries 160 bytes of audio plus 40 bytes of headers, so a G.711 call is about 80 kbps per direction at the IP layer. Twenty calls is about 1.6 Mbps each way. Plan with the full figure, not the codec rate, and leave headroom for signaling and framing.",
      },
      {
        id: "ports",
        kind: "table",
        lesson: 2,
        prompt: "The firewall team asks what to open. Match each flow to what it uses.",
        columns: ["Uses"],
        rows: [
          { id: "sip", label: "SIP signaling in the clear", cells: [{ id: "sip", column: "Uses" }] },
          { id: "siptls", label: "SIP signaling with TLS", cells: [{ id: "siptls", column: "Uses" }] },
          { id: "rtp", label: "The audio itself (RTP)", cells: [{ id: "rtp", column: "Uses" }] },
        ],
        options: [
          { id: "p5060", label: "Port 5060, UDP or TCP" },
          { id: "p5061", label: "Port 5061" },
          { id: "range", label: "A UDP port range set on the phone system" },
          { id: "p4789", label: "UDP 4789" },
          { id: "p443", label: "TCP 443 only" },
        ],
        answer: { sip: "p5060", siptls: "p5061", rtp: "range" },
        explanation:
          "Lesson 2: SIP commonly uses port 5060 for UDP or TCP and 5061 for TLS. RTP uses a range of UDP ports chosen by the phone system, so the firewall must allow the range your system is set to use. UDP 4789 is VXLAN, which has nothing to do with calls.",
      },
      {
        id: "oneway",
        kind: "single",
        lesson: 2,
        prompt: "Phones register and calls ring and connect, but the person who answers hears nothing. What does the firewall log show, and what is the fix?",
        options: [
          { id: "codec", label: "The caller's codec is wrong. Change every phone to G.729." },
          { id: "sip", label: "SIP port 5060 is blocked. Open it." },
          { id: "rtp", label: "Signaling on 5060 is permitted but the audio on UDP 16384 to 16482 is denied in both directions. Allow that range between the phones and the phone system." },
          { id: "vlan", label: "The phones are missing a voice VLAN, which stops registration. Add one." },
        ],
        answer: "rtp",
        explanation:
          "Lesson 2: signaling and audio are separate flows. The log shows 5060 permitted and the RTP ports denied, which is why registration and ringing work while the audio does not. A registered phone is not proof that audio will work.",
      },
      {
        id: "measure",
        kind: "multi",
        lesson: 3,
        prompt:
          "Using the design targets in the lessons (about 150 ms one-way delay and under 1% packet loss), which branches are ready for voice over their current links? Choose all that apply.",
        options: [
          { id: "east", label: "East" },
          { id: "north", label: "North" },
          { id: "west", label: "West" },
          { id: "south", label: "South" },
        ],
        answer: ["east", "north"],
        explanation:
          "Lesson 3: conversation becomes awkward past about 150 ms one way, and about 1% loss or more is noticeable as clipped or robotic audio. West has 180 ms of delay and South has 2.5% loss, so both need their links or queues fixed before go-live.",
      },
      {
        id: "buffer",
        kind: "single",
        lesson: 3,
        prompt:
          "South's loss is caused by its WAN link filling at midday. A colleague proposes enlarging the phones' jitter buffers. What is the right reply?",
        options: [
          { id: "fix", label: "A bigger buffer only adds delay and hides the symptom. Fix the congestion, for example by giving voice its own queue, and then re-measure." },
          { id: "bigger", label: "Do it. A bigger jitter buffer removes packet loss as well as jitter." },
          { id: "ping", label: "Skip measuring. A bandwidth test of the link is enough proof that voice will work." },
          { id: "average", label: "Look only at the daily average. Voice is damaged by average use, not by the busiest moments." },
        ],
        answer: "fix",
        explanation:
          "Lesson 3: a bigger buffer hides more jitter but adds delay, and it does not bring back packets that never arrived. Voice is damaged by the worst moments, so fix the congestion and measure again during the busy period.",
      },
      {
        id: "portfault",
        kind: "multi",
        lesson: 4,
        prompt: "Which lines or settings in the SW-FLOOR1 desk 12 excerpt stop a PoE phone from working properly? Choose all that apply.",
        options: [
          { id: "novoice", label: "There is no switchport voice vlan, so the phone has no voice VLAN" },
          { id: "never", label: "power inline never, so the port supplies no power to the phone" },
          { id: "data", label: "switchport access vlan 10 for the desk computer's data traffic" },
          { id: "portfast", label: "spanning-tree portfast on an access port" },
        ],
        answer: ["novoice", "never"],
        explanation:
          "Lesson 4: a phone port needs the data VLAN as the access VLAN and a separate voice VLAN, for example switchport voice vlan 150, and it needs power inline auto to supply PoE. VLAN 10 for the computer and portfast on an access port are both normal.",
      },
      {
        id: "rollout",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps for adding voice to the floor 1 switch in a sensible order.",
        items: [
          { id: "test", label: "Make a test call from the pilot phone and confirm audio in both directions" },
          { id: "ports", label: "Configure the access ports with switchport voice vlan and power inline auto" },
          { id: "budget", label: "Add up the phones against the switch's PoE power budget" },
          { id: "vlan", label: "Create the voice VLAN with its own subnet, DHCP scope and a route to the phone system" },
          { id: "verify", label: "Check show interfaces switchport and show power inline for the pilot ports" },
        ],
        answer: ["budget", "vlan", "ports", "verify", "test"],
        explanation:
          "Lesson 4: check the power budget first, give the voice VLAN its own DHCP scope and a route to the phone system, configure the ports, confirm the VLAN and power with the show commands, and finish with a real call. The voice VLAN needs its own scope and route or the phones cannot reach the phone system.",
      },
      {
        id: "poe",
        kind: "single",
        lesson: 4,
        prompt:
          "SW-FLOOR1 has a 370 W PoE budget. The plan adds 20 phones at up to 15.4 W each and 6 wireless access points at up to 30 W each. What do you conclude?",
        options: [
          { id: "fine", label: "It fits, because 20 phones at 15.4 W is only 308 W" },
          { id: "over", label: "The maximum comes to 488 W, above the 370 W budget, so some ports may be refused power. Check the real draw, add a switch or choose a larger budget." },
          { id: "ignore", label: "The budget does not matter, because PoE power comes from the cable and not from the switch" },
          { id: "vlan", label: "The only fix is to move the access points into the voice VLAN" },
        ],
        answer: "over",
        explanation:
          "Lesson 4: a switch has a total power budget, and ports can be refused power once it is used up. Phones at 308 W plus access points at 180 W is 488 W in the worst case. Add up every device on the switch, including access points and cameras.",
      },
      {
        id: "symptoms",
        kind: "table",
        lesson: 5,
        prompt: "Match each complaint to its most likely cause.",
        columns: ["Likely cause"],
        rows: [
          { id: "choppy", label: "Choppy, robotic audio", cells: [{ id: "choppy", column: "Likely cause" }] },
          { id: "drop", label: "Calls drop after a fixed time", cells: [{ id: "drop", column: "Likely cause" }] },
          { id: "echo", label: "Echo on calls", cells: [{ id: "echo", column: "Likely cause" }] },
        ],
        options: [
          { id: "loss", label: "Packet loss or heavy jitter, such as congestion or a bad cable" },
          { id: "timeout", label: "A firewall or NAT session timing out" },
          { id: "device", label: "A device in the path, such as an analogue gateway or a speakerphone" },
          { id: "vlan", label: "A wrong data VLAN on the desk computer" },
        ],
        answer: { choppy: "loss", drop: "timeout", echo: "device" },
        explanation:
          "Lesson 5: choppy or robotic audio points to loss or jitter, calls that drop after a fixed time often point to a firewall or NAT session timeout, and echo usually comes from a device in the path rather than from IP itself.",
      },
      {
        id: "wireless",
        kind: "single",
        lesson: 5,
        prompt:
          "Wireless softphone users on floor 3 report choppy audio at lunchtime, but a wired PC test call on floor 3 sounds fine. How do you test next?",
        options: [
          { id: "wired", label: "Close the ticket, because the wired test proved the network is fine" },
          { id: "wifi", label: "Test over the same Wi-Fi, in the busy period. Check coverage, roaming and retries, then capture a call and read the RTP stream's loss and jitter." },
          { id: "buffer", label: "Change the codec, the jitter buffer and the QoS settings at once so one of them works" },
          { id: "provider", label: "Raise a ticket with the internet provider first" },
        ],
        answer: "wifi",
        explanation:
          "Lesson 5: test the way the complaint happens. A wired PC does not show Wi-Fi problems, and changing several things at once hides which one helped. Capture a call and read loss and jitter for each stream, and re-test during the busy period after each change.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "intrusion-detection-and-prevention",
    slug: "tune-a-noisy-intrusion-prevention-system",
    ticket: {
      id: "NET-4801",
      title: "Tune a Noisy Intrusion Prevention System",
      priority: "High",
      from: "Marcus Bell, Security Operations Lead",
      request:
        "The new IPS went inline at the internet edge three weeks ago with every rule set to block. Since then it has blocked the nightly vulnerability scanner and a customer's order uploads, and the analysts see about 12,000 alerts a day, so nobody reads them. The board wants the protection kept. Please review the evidence and tell me how to tune it without opening gaps.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the alert counts, the rule list and the placement notes.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Note from Marcus",
        kind: "email",
        body:
          "Hi,\nThe quickest fix looks like disabling the five loudest rules. Our analyst Ayo says that will leave a hole, and I trust her more than the vendor. The IPS sits inline at the edge with fail-closed set; last week a power fault on it took the whole internet link down for 40 minutes. HOME_NET is still the vendor default.\nThanks,\nMarcus",
      },
      {
        id: "counts",
        title: "Alerts by rule (last 24 hours)",
        kind: "table",
        body:
          "Rule | Alerts | Main source | Cause\n2010937 port-scan-like connections | 9,000 | 10.20.5.15 (nightly scanner) | Scheduled vulnerability scan\n2010938 web server probing | 500 | many external addresses | Internet background scanning, no impact\n3000412 SQL injection pattern in a form upload | 40 | one customer's IP | Orders contain SQL words in product text\n4000301 Windows SMB exploit | 12 | none seen internally | The company has no Windows file servers\n5000115 database login failures | 3 | 172.16.50.20 | Real: an application using an old password",
      },
      {
        id: "placement",
        title: "Placement and settings notes",
        kind: "note",
        body:
          "The IPS is inline in the edge firewall path. A second sensor is a passive one on a SPAN port at the data centre switch. HOME_NET is set to \"any\". Local rules use sids starting at 1000000. There are no written notes about earlier rule changes.",
      },
      {
        id: "log",
        title: "Sample alert (rule 3000412)",
        kind: "log",
        body:
          "02:14 3000412 SQL injection pattern 198.51.100.77 -> 172.16.50.10:443 action=dropped\nWeb server log, same time: POST /upload/order 200 (order accepted before the IPS reset)\nCustomer ticket: \"our order upload fails about one time in ten\"",
      },
    ],
    parts: [
      {
        id: "mode",
        kind: "single",
        lesson: 1,
        prompt: "What should the team do with the rules that are noisy or likely to hit real traffic, while it tunes?",
        options: [
          { id: "a", label: "Return them to alert-only mode, tune them, and move only the reliable rules back to blocking" },
          { id: "b", label: "Leave everything on block so attacks are stopped while the team learns" },
          { id: "c", label: "Remove the IPS from the path altogether" },
          { id: "d", label: "Switch the sensor to fail-open and leave every rule on block" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: false positives cost more in prevention mode, because an inline sensor can block real customers. The sensible path is to watch in alert-only mode first and move only the most reliable rules to blocking.",
      },
      {
        id: "failure",
        kind: "single",
        lesson: 1,
        prompt: "A power fault on the inline IPS took down the whole internet link. What is the design choice that caused this, and the usual alternative?",
        options: [
          { id: "a", label: "It was set to fail-closed, so traffic stopped when it failed; fail-open or a bypass lets traffic continue unchecked, which trades protection for availability" },
          { id: "b", label: "It was set to fail-open, so traffic stopped when it failed" },
          { id: "c", label: "An IPS never affects traffic, so the cause must be the firewall" },
          { id: "d", label: "Passive sensors cause the same outage" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: an inline sensor is a possible point of failure. Fail-closed stops traffic, which protects but causes an outage; fail-open lets traffic continue unchecked. Lesson 3 adds that a bypass should be planned for links that cannot tolerate an outage.",
      },
      {
        id: "causes",
        kind: "table",
        lesson: 4,
        prompt: "For each noisy rule, pick the narrowest sensible fix.",
        columns: ["Fix"],
        rows: [
          { id: "scan", label: "2010937: 9,000 alerts, all from the nightly scanner at 10.20.5.15", cells: [{ id: "scan", column: "Fix" }] },
          { id: "probe", label: "2010938: 500 alerts from many external addresses probing the web server", cells: [{ id: "probe", column: "Fix" }] },
          { id: "smb", label: "4000301: Windows SMB exploit, no Windows file servers exist", cells: [{ id: "smb", column: "Fix" }] },
          { id: "db", label: "5000115: database login failures from an application with an old password", cells: [{ id: "db", column: "Fix" }] },
        ],
        options: [
          { id: "suppress", label: "Suppress the rule for that one source address" },
          { id: "threshold", label: "Threshold: one alert per source per hour" },
          { id: "disable", label: "Disable or remove the rule, because it covers a product not in use" },
          { id: "fixcause", label: "Fix the cause: update the application's password" },
        ],
        answer: { scan: "suppress", probe: "threshold", smb: "disable", db: "fixcause" },
        explanation:
          "Lesson 4: pick the narrowest fix. Suppress for one known-good source, threshold real but not actionable noise, disable only a rule for something you do not run, and fix the cause when the alert shows a real problem.",
      },
      {
        id: "disable",
        kind: "single",
        lesson: 4,
        prompt: "Marcus wants to disable the five loudest rules. What is wrong with that plan?",
        options: [
          { id: "a", label: "Disabling removes a rule everywhere, which is the widest gap; each rule has a different cause, so use the narrowest fix for each and keep notes" },
          { id: "b", label: "Nothing, loud rules are always the least useful" },
          { id: "c", label: "Disabled rules still alert, so it would not reduce the noise" },
          { id: "d", label: "The vendor does not allow any rule to be disabled" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: suppress, threshold and disable are different. Disabling is the widest gap, and the lesson warns against disabling a rule only because it is loud without finding out why.",
      },
      {
        id: "tune",
        kind: "multi",
        lesson: 4,
        prompt: "Which other tuning steps should be done? Pick all that apply.",
        options: [
          { id: "home", label: "Set HOME_NET to the company's real address ranges instead of \"any\"" },
          { id: "notes", label: "Write down each change, who approved it and when it will be reviewed" },
          { id: "test", label: "Replay known attack traffic in a lab to confirm important rules still fire" },
          { id: "drop", label: "Suppress rule 3000412 for the whole internet so customers can upload" },
          { id: "stop", label: "Stop updating rule sets so the tuning is not undone" },
        ],
        answer: ["home", "notes", "test"],
        explanation:
          "Lesson 4: set variables such as HOME_NET correctly, record each change, and test after tuning. Suppressing a rule for the whole internet is the widest gap. Rule sets still need regular updates (lesson 2).",
      },
      {
        id: "triage",
        kind: "order",
        lesson: 5,
        prompt: "An alert for rule 3000412 arrives. Put the analyst's response into order.",
        items: [
          { id: "feedback", label: "Feed what you learned back into the rule: tune it or add a local rule" },
          { id: "context", label: "Check the web server log and the customer's ticket to see whether the request was real" },
          { id: "triage", label: "Read the alert: rule, source, destination, time and matching payload" },
          { id: "decide", label: "Decide true or false positive, and record why" },
          { id: "evidence", label: "Save the alert and logs before changing anything" },
        ],
        answer: ["triage", "context", "decide", "evidence", "feedback"],
        explanation:
          "Lesson 5: triage the alert, gather context, decide whether it is real, keep evidence, then close the loop by feeding the result back into tuning. In this case the order was a normal customer upload, so the rule needs narrowing.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "dmvpn-and-overlay-vpn-designs",
    slug: "fix-branches-that-cannot-reach-each-other-over-dmvpn",
    ticket: {
      id: "NET-4401",
      title: "Spoke-to-Spoke Traffic Hairpins Through the Hub",
      priority: "High",
      from: "Dana Whitfield, Network Operations Lead",
      request:
        "Branches Leeds and Bristol exchange big files all day, and the traffic goes through the hub in London instead of directly between them. The hub link is saturated, and large transfers stall even though ping works. We run DMVPN with a hub at 203.0.113.2. Please find out why the spokes are not building direct tunnels and why large packets stall, and tell me exactly what to change.",
      requirements: [
        "Use the evidence on this page: Dana's note, the hub and spoke tunnel configuration, the DMVPN table and the ping tests.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Leeds to Bristol goes via London\n\nHi,\nWe built the DMVPN last quarter and it has run fine for small things. But the Leeds spoke (172.16.0.11) and the Bristol spoke (172.16.0.12) never talk directly. A traceroute from Leeds to Bristol shows the hub, 172.16.0.1, as the first hop every time. Also, copying a 50 MB file from Leeds to Bristol hangs after a few seconds, while ping and DNS work. Our firewall at the hub drops all ICMP to keep the logs quiet.\nThanks,\nDana",
      },
      {
        id: "hubconf",
        title: "Hub tunnel configuration (HUB-LON)",
        kind: "log",
        body:
          "interface Tunnel0\n ip address 172.16.0.1 255.255.255.0\n ip nhrp network-id 1\n ip nhrp map multicast dynamic\n tunnel source GigabitEthernet0/0\n tunnel mode gre multipoint\n tunnel protection ipsec profile VPN-PROFILE\n!\nrouter bgp 65001\n network 10.0.0.0 mask 255.255.0.0",
      },
      {
        id: "spokeconf",
        title: "Spoke tunnel configuration (SPOKE-LDS)",
        kind: "log",
        body:
          "interface Tunnel0\n ip address 172.16.0.11 255.255.255.0\n ip nhrp network-id 1\n ip nhrp nhs 172.16.0.1 nbma 203.0.113.2 multicast\n tunnel source GigabitEthernet0/0\n tunnel mode gre multipoint\n tunnel protection ipsec profile VPN-PROFILE",
      },
      {
        id: "dmvpn",
        title: "show dmvpn on SPOKE-LDS",
        kind: "log",
        body:
          "Peer NBMA Addr  Peer Tunnel Add  State  Attrb\n203.0.113.2     172.16.0.1       UP     S\n\nNo dynamic entries: no spoke-to-spoke tunnels have ever been built.",
      },
      {
        id: "pings",
        title: "Ping tests from SPOKE-LDS to a Bristol host (10.3.0.10)",
        kind: "log",
        body:
          "SPOKE-LDS# ping 10.3.0.10 size 100 df-bit\nSuccess rate is 100 percent (5/5)\n\nSPOKE-LDS# ping 10.3.0.10 size 1400 df-bit\nSuccess rate is 100 percent (5/5)\n\nSPOKE-LDS# ping 10.3.0.10 size 1450 df-bit\nSuccess rate is 0 percent (0/5)\n\nTunnel0: ip mtu is 1476 (the default). No ip tcp adjust-mss is set.",
      },
    ],
    parts: [
      {
        id: "symptom",
        kind: "single",
        lesson: 2,
        prompt: "What do the empty dynamic section of show dmvpn and the traceroute through 172.16.0.1 tell you?",
        options: [
          { id: "a", label: "The network behaves like phase 1: spoke-to-spoke traffic is forwarded through the hub and no direct tunnels are built." },
          { id: "b", label: "The IPsec profile is wrong, because the hub tunnel is the only one that is UP." },
          { id: "c", label: "The underlay is down between Leeds and Bristol." },
          { id: "d", label: "BGP has failed, because DMVPN needs BGP to build tunnels." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: in phase 1 all spoke traffic, including spoke-to-spoke, goes through the hub. Direct tunnels appear as dynamic entries in show dmvpn only when a phase 2 or phase 3 design triggers them. The spoke-to-hub tunnel is UP, so IPsec and the underlay work.",
      },
      {
        id: "phase",
        kind: "single",
        lesson: 2,
        prompt: "Dana wants the hub to keep sending only summaries, so the design can grow to fifty branches. Which phase should you move the network to?",
        options: [
          { id: "p1", label: "Stay in phase 1 and add more hub bandwidth" },
          { id: "p2", label: "Phase 2, because spokes build direct tunnels and the hub still summarizes routes" },
          { id: "p3", label: "Phase 3, because the hub redirects and the spokes install shortcuts while the hub can send summaries" },
          { id: "p4", label: "Replace DMVPN with a separate GRE tunnel from every spoke to every other spoke" },
        ],
        answer: "p3",
        explanation:
          "Lesson 2: phase 2 needs the original spoke as next hop, so the hub cannot summarize and the design is limited. Phase 3 lets the hub send an NHRP redirect, the spokes build a direct tunnel and install a shortcut, and the hub can send summaries or a default route. That scales much better.",
      },
      {
        id: "commands",
        kind: "table",
        lesson: 2,
        prompt: "For phase 3, pick the missing command for each device. The hub config and the spoke config each lack one NHRP line.",
        columns: ["Device", "Command to add under interface Tunnel0"],
        rows: [
          { id: "hub", label: "HUB-LON (hub)", cells: [{ id: "hub", column: "Command to add under interface Tunnel0" }] },
          { id: "lds", label: "SPOKE-LDS (spoke)", cells: [{ id: "lds", column: "Command to add under interface Tunnel0" }] },
        ],
        options: [
          { id: "redirect", label: "ip nhrp redirect" },
          { id: "shortcut", label: "ip nhrp shortcut" },
          { id: "nhs", label: "ip nhrp nhs 172.16.0.11" },
          { id: "netid", label: "ip nhrp network-id 2" },
        ],
        answer: { hub: "redirect", lds: "shortcut" },
        explanation:
          "Lesson 2: the hub needs ip nhrp redirect so it tells spokes a better path exists, and each spoke needs ip nhrp shortcut so it installs the direct route. A different network ID would stop the spoke and the hub sharing one NHRP cloud, and a spoke is never the next hop server for the hub.",
      },
      {
        id: "design",
        kind: "multi",
        lesson: 3,
        prompt: "The company is also deciding how to protect traffic on these tunnels. Which statements are true for this design? Pick all that apply.",
        options: [
          { id: "rb", label: "A route-based design applies IPsec to anything the routing table sends out the tunnel interface" },
          { id: "dyn", label: "A route-based tunnel can carry a routing protocol, which a policy-based tunnel cannot" },
          { id: "acl", label: "A policy-based VPN needs mirrored access lists at both ends, and a mismatch can leave a tunnel that is up but passes nothing" },
          { id: "gre", label: "GRE alone is private enough for the internet" },
          { id: "pb", label: "A policy-based VPN is the best fit for fifty branches that reach each other" },
        ],
        answer: ["rb", "dyn", "acl"],
        explanation:
          "Lesson 3: route-based VPNs use a tunnel interface, so routes, multicast and failover work, while policy-based VPNs need an access list per pair of subnets that must mirror at both ends. Lesson 1: GRE carries no security by itself, so add IPsec.",
      },
      {
        id: "mtu",
        kind: "single",
        lesson: 5,
        prompt: "Pings of 1400 bytes pass with the DF bit set and 1450 fail, yet the 50 MB copy stalls. What explains the stall, and what should you check first?",
        options: [
          { id: "a", label: "The tunnel overhead leaves a usable size near 1400 bytes, and the hub firewall drops the ICMP fragmentation needed messages, so path MTU discovery fails. Lower ip mtu and set the TCP MSS to match." },
          { id: "b", label: "BGP is down, so large packets have no route" },
          { id: "c", label: "The NHRP network ID differs, so only small packets can cross" },
          { id: "d", label: "The spoke's CPU cannot handle files over 10 MB" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: GRE over IPsec reduces the usable payload to about 1400 bytes, and path MTU discovery relies on ICMP type 3 code 4. When a firewall drops ICMP, the sender never learns to send smaller packets, so connections hang while small pings and DNS still work.",
      },
      {
        id: "fix",
        kind: "table",
        lesson: 5,
        prompt: "Set the tunnel values on every device. The largest packet that passes is 1400 bytes, and TCP needs 40 bytes for its IP and TCP headers.",
        columns: ["Setting", "Value to configure"],
        rows: [
          { id: "ipmtu", label: "ip mtu on Tunnel0", cells: [{ id: "ipmtu", column: "Value to configure" }] },
          { id: "mss", label: "ip tcp adjust-mss on Tunnel0", cells: [{ id: "mss", column: "Value to configure" }] },
        ],
        options: [
          { id: "1400", label: "1400" },
          { id: "1360", label: "1360" },
          { id: "1500", label: "1500" },
          { id: "1440", label: "1440" },
        ],
        answer: { ipmtu: "1400", mss: "1360" },
        explanation:
          "Lesson 5: set the tunnel MTU to the largest size that passes, 1400, and clamp the TCP MSS to the MTU minus 40 bytes, so 1360. Setting the MSS to 1400 would let TCP segments grow past the MTU, and 1500 or 1440 would not fit in the tunnel. Make the same change on the other end and use a change window.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "ipv6-routing",
    slug: "route-ipv6-between-sites",
    ticket: {
      id: "NET-33001",
      title: "Route IPv6 Between Sites",
      priority: "Normal",
      from: "Marta Okafor, Operations Manager",
      request:
        "Headquarters and the Lakeview depot both have IPv6 addresses now, and IPv6 works inside each site, but nothing crosses the WAN link. The new order app also feels slow for people at Lakeview, and we want IPv6 to our internet provider by the end of the quarter. Work out why IPv6 stops at the site edge, fix the plan site by site and make sure we do not break anything on the way.",
      requirements: [
        "Use the evidence on this page: Marta's note, the router configurations, the test results, the OSPFv3 and BGP drafts and the edge access list.",
        "Complete all eleven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: IPv6 between sites\n\nHi,\nHeadquarters (router R1) uses 2001:db8:1::/48 and Lakeview (router R2) uses 2001:db8:2::/48. The WAN link between R1 and R2 is 2001:db8:12::/64, with R1 at ::1 and R2 at ::2. The order app, app.example.com, has an IPv4 address and an IPv6 address at headquarters (2001:db8:1:10::25). People at Lakeview say it \"hangs for a few seconds, then works\".\nWe will later replace the static routes with OSPFv3 and connect headquarters to our provider over IPv6.\nMarta",
      },
      {
        id: "config",
        title: "Router configuration (excerpts)",
        kind: "log",
        body:
          "R1:\nipv6 unicast-routing\ninterface GigabitEthernet0/0\n ipv6 address 2001:db8:1:10::1/64\ninterface GigabitEthernet0/1\n description WAN to R2\n ipv6 address 2001:db8:12::1/64\nipv6 route 2001:db8:2::/48 fe80::2\n\nR2:\ninterface GigabitEthernet0/0\n ipv6 address 2001:db8:2:10::1/64\ninterface GigabitEthernet0/1\n description WAN to R1\n ipv6 address 2001:db8:12::2/64\n(no ipv6 route commands)\n\nLakeview hosts have manual IPv6 addresses and a manual gateway of 2001:db8:2:10::1.",
      },
      {
        id: "tests",
        title: "Test results",
        kind: "log",
        body:
          "R1# show ipv6 route static\n(empty: when the route ipv6 route 2001:db8:2::/48 fe80::2 was entered, IOS reported that the interface must be named, so the route is not installed)\n\nAfter someone corrected the R1 route with the interface and a global next hop:\nR1# ping 2001:db8:2:10::25 source GigabitEthernet0/0\nSuccess rate is 0 percent (0/5)\nR1# traceroute 2001:db8:2:10::25\n 1  2001:db8:12::2   2 msec\n 2  *  *  *\n\nFrom a Lakeview host: ping 2001:db8:1:10::25 times out. R2 shows no route to 2001:db8:1::/48.\n\nR1# show ipv6 route 2001:db8:2:10::25 (routes known to R1 at the time):\n::/0 via 2001:db8:13::2\n2001:db8:2::/48 via 2001:db8:12::2\n2001:db8:2:10::/64 via 2001:db8:12::2",
      },
      {
        id: "ospfv3",
        title: "Draft OSPFv3 configuration for R2",
        kind: "note",
        body:
          "R2 has no IPv4 addresses on its interfaces.\n\nrouter ospfv3 1\n network 2001:db8:12::/64 area 0\n\nR1 will use the same process number and area 0. The R1 route toward the backup link is currently a floating static route that must stay out of the table while OSPFv3 works.\nR1's OSPFv3 route to Lakeview will show next hop FE80::2.",
      },
      {
        id: "dual",
        title: "Lakeview user test of the order app",
        kind: "log",
        body:
          "C:\\> ping -4 app.example.com\nReply from 192.0.2.25: bytes=32 time=18ms\nC:\\> ping -6 app.example.com\nRequest timed out. (x4)\n\nDNS: app.example.com has an A record and an AAAA record.\nIn a browser the page shows after about four seconds.",
      },
      {
        id: "bgp",
        title: "Draft BGP configuration for the provider link",
        kind: "note",
        body:
          "R1 has only IPv6 addresses on the provider link.\n\nrouter bgp 64500\n neighbor 2001:db8:ffff::2 remote-as 64501\n address-family ipv6 unicast\n  network 2001:db8:100::/48\n\nR1's routing table has no route for 2001:db8:100::/48. The provider is at 2001:db8:ffff::2.",
      },
      {
        id: "acl",
        title: "Edge access list proposed by the security team",
        kind: "note",
        body:
          "ipv6 access-list EDGE-IN\n deny icmp any any\n permit tcp any any eq 443\n deny ipv6 any any\n\n\"ICMP is how attackers scan us, so block it all.\"",
      },
    ],
    parts: [
      {
        id: "forward",
        kind: "single",
        lesson: 1,
        prompt: "R2 has IPv6 addresses on both interfaces, but it does not forward IPv6 packets between them. What is missing?",
        options: [
          { id: "a", label: "A default route to the internet." },
          { id: "b", label: "The global command ipv6 unicast-routing, which is off by default." },
          { id: "c", label: "An IPv6 address of the form fe80::/64 on the WAN interface." },
          { id: "d", label: "The command no shutdown on the loopback interface." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: IPv6 forwarding is off by default on a Cisco router. Without ipv6 unicast-routing the router has addresses but does not forward IPv6 or send router advertisements, so R2 must have it before any route can help.",
      },
      {
        id: "longest",
        kind: "single",
        lesson: 1,
        prompt: "R1 has three routes, listed in the tests. Which does it use for a packet to 2001:db8:2:10::25?",
        options: [
          { id: "a", label: "::/0 via 2001:db8:13::2, because the default route is the most general." },
          { id: "b", label: "2001:db8:2::/48 via 2001:db8:12::2, because it was learned first." },
          { id: "c", label: "2001:db8:2:10::/64 via 2001:db8:12::2, because the longest matching prefix wins." },
          { id: "d", label: "None of them, because IPv6 needs an IPv4 route first." },
        ],
        answer: "c",
        explanation:
          "Lesson 1: the lookup rule is the same as IPv4: the longest matching prefix wins, so the /64 beats the /48, which beats ::/0.",
      },
      {
        id: "linklocal",
        kind: "single",
        lesson: 2,
        prompt: "R1's route ipv6 route 2001:db8:2::/48 fe80::2 is not installed. What fixes it?",
        options: [
          { id: "a", label: "Name the outgoing interface with the link-local next hop, or use R2's global address 2001:db8:12::2 as the next hop." },
          { id: "b", label: "Change fe80::2 to fe80::1." },
          { id: "c", label: "Replace the route with an IPv4 static route." },
          { id: "d", label: "Add distance 200 so it takes effect." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a link-local next hop is only unique on one link, so the command must also say which interface to use. A global next hop avoids the problem because the router can resolve it in its table.",
      },
      {
        id: "return",
        kind: "single",
        lesson: 2,
        prompt: "With R1's route fixed, the traceroute reaches R2 and then times out. What is the next fix?",
        options: [
          { id: "a", label: "Add ipv6 route 2001:db8:1::/48 2001:db8:12::1 on R2, so replies have a route back to headquarters." },
          { id: "b", label: "Add a second route to 2001:db8:2::/48 on R1." },
          { id: "c", label: "Increase the hop limit on R1." },
          { id: "d", label: "Disable IPv6 on the Lakeview hosts." },
        ],
        answer: "a",
        explanation:
          "Lesson 2 and Lesson 5: a static route only sends traffic one way, and a missing return route looks the same as a missing forward route, with replies that never arrive. R2 shows no route to 2001:db8:1::/48, so that is what to add.",
      },
      {
        id: "floating",
        kind: "table",
        lesson: 2,
        prompt: "Choose the administrative distance for each route so the backup stays out of the table until OSPFv3 fails.",
        columns: ["Distance"],
        rows: [
          { id: "ospf", label: "OSPFv3 route (primary)", cells: [{ id: "ospf-d", column: "Distance" }] },
          { id: "stat", label: "Ordinary static route with no distance given", cells: [{ id: "stat-d", column: "Distance" }] },
          { id: "float", label: "Floating static backup through the second link", cells: [{ id: "float-d", column: "Distance" }] },
        ],
        options: [
          { id: "d1", label: "1" },
          { id: "d110", label: "110" },
          { id: "d200", label: "200" },
        ],
        answer: { "ospf-d": "d110", "stat-d": "d1", "float-d": "d200" },
        explanation:
          "Lesson 2 and Lesson 3: static routes default to 1, OSPF is 110, and a floating static route must be higher than the primary, for example 200, so it is only used when the OSPFv3 route disappears. A distance below 110 would make the backup the permanent route.",
      },
      {
        id: "ospfv3",
        kind: "multi",
        lesson: 3,
        prompt: "R2 has no IPv4 addresses and the draft uses a network statement. Which changes make OSPFv3 work on R2?",
        options: [
          { id: "rid", label: "Set a router ID by hand with router-id, because the router has no IPv4 address to take one from." },
          { id: "intf", label: "Enable OSPFv3 on each interface, for example ospfv3 1 ipv6 area 0, instead of using a network statement." },
          { id: "uni", label: "Turn on ipv6 unicast-routing." },
          { id: "net", label: "Add more network statements, one for every interface." },
          { id: "v2", label: "Use ip ospf 1 area 0 on the interfaces, since that carries IPv6 too." },
        ],
        answer: ["rid", "intf", "uni"],
        explanation:
          "Lesson 3: OSPFv3 is enabled on the interface and has no network command, the router ID is still a 32-bit number that you must set when there is no IPv4 address, and forwarding must be on. OSPFv2 is IPv4 only.",
      },
      {
        id: "nexthop",
        kind: "single",
        lesson: 3,
        prompt: "R1's OSPFv3 route to Lakeview shows next hop FE80::2. Why is the next hop a link-local address?",
        options: [
          { id: "a", label: "OSPFv3 neighbors form and exchange routes over link-local addresses, so the next hop is the neighbor's link-local address." },
          { id: "b", label: "R2 has no global address, so only a link-local address exists." },
          { id: "c", label: "It is a configuration error; OSPFv3 should show a global address." },
          { id: "d", label: "FE80::2 is the multicast group for all OSPF routers." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: OSPFv3 runs per link and forms neighbors over the link-local address, so it can work even without a shared global prefix, and the next hop shown for its routes is the neighbor's link-local address. The multicast groups are FF02::5 and FF02::6.",
      },
      {
        id: "slow",
        kind: "single",
        lesson: 4,
        prompt: "Lakeview users wait about four seconds for the order app. What explains it, and what is the right fix?",
        options: [
          { id: "a", label: "Clients try IPv6 first because the name has an AAAA record, the IPv6 path is broken, and they fall back to IPv4 after a delay; fix the IPv6 route." },
          { id: "b", label: "IPv4 is slow because it has no AAAA record; add one." },
          { id: "c", label: "Remove the AAAA record permanently so nobody uses IPv6." },
          { id: "d", label: "Block IPv6 on every Lakeview host." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: hosts with both records usually prefer IPv6 and fall back to IPv4 when it is slow (Happy Eyeballs), so a broken IPv6 path makes a service feel slow rather than down. The fault is the IPv6 path, which the earlier parts fix.",
      },
      {
        id: "icmp",
        kind: "multi",
        lesson: 4,
        prompt: "The security team wants to deny all ICMPv6 at the edge. What would that break?",
        options: [
          { id: "nd", label: "Neighbor Discovery, which IPv6 uses instead of ARP." },
          { id: "ptb", label: "Packet Too Big messages, which IPv6 uses to find the path MTU." },
          { id: "v4", label: "IPv4 ping, which also uses ICMPv6." },
          { id: "dns", label: "DNS lookups over UDP, which depend on ICMPv6 echo replies." },
        ],
        answer: ["nd", "ptb"],
        explanation:
          "Lesson 4: ICMPv6 carries Neighbor Discovery and Packet Too Big, so blocking all of it breaks address resolution and path MTU discovery. Allow the ICMPv6 that IPv6 needs and filter the rest.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the troubleshooting steps for \"IPv6 stops at the WAN\" in order.",
        items: [
          { id: "ret", label: "Check that the far router has a route back to the source prefix" },
          { id: "host", label: "Check the host's global address and default gateway" },
          { id: "proto", label: "Check the routing protocol's neighbors with show ospfv3 neighbor" },
          { id: "table", label: "Check the routing table for the destination with show ipv6 route" },
          { id: "intf", label: "Check the router interfaces with show ipv6 interface brief" },
        ],
        answer: ["host", "intf", "table", "ret", "proto"],
        explanation:
          "Lesson 5: start at the host, then the router interfaces, then the routing table for the destination, then the return path, and then the protocol, changing one thing at a time. That order found each of the faults in this ticket.",
      },
      {
        id: "bgp",
        kind: "multi",
        lesson: 6,
        prompt: "Which faults are in the draft BGP configuration for the provider link?",
        options: [
          { id: "act", label: "The neighbor is not activated under the IPv6 address family, so no IPv6 routes are exchanged." },
          { id: "rid", label: "R1 has no IPv4 address, so it needs bgp router-id set by hand." },
          { id: "net", label: "The network command advertises 2001:db8:100::/48, which is not in the routing table, so nothing is advertised until a route such as ipv6 route 2001:db8:100::/48 Null0 exists." },
          { id: "transport", label: "BGP cannot run over an IPv6 address." },
        ],
        answer: ["act", "rid", "net"],
        explanation:
          "Lesson 6: a neighbor must be activated under each address family, a router with only IPv6 addresses needs a manual BGP router ID, and network advertises only a prefix that is already in the routing table. BGP sessions can run over IPv6 addresses.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "network-security-fundamentals",
    slug: "assess-a-small-network-s-weaknesses",
    ticket: {
      id: "NET-4001",
      title: "Assess a Small Network's Weaknesses",
      priority: "Normal",
      from: "Dr. Helen Marsh, owner of Marsh Dental",
      request:
        "Our insurer asked how exposed our network is. We have a file server with patient records, six PCs, guest Wi-Fi in the waiting room and one internet router. I do not know where to start. Please tell me what the biggest risks are, what to fix first, and what we should write down.",
      requirements: [
        "Use the evidence on this page: Dr. Marsh's note, the authorised scan and the equipment list.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dr. Marsh's note",
        kind: "email",
        body:
          "Subject: Insurance questionnaire\n\nThe records are only useful if they are correct and there when we open at 8. The waiting room Wi-Fi uses the same network as the front desk PCs. The router password is still the one it came with. Nobody has updated the router since we bought it. We have no written rules, and the nightly backup has never been restored.\nHelen",
      },
      {
        id: "scan",
        title: "Authorised scan of the router's outside address, 192.0.2.10",
        kind: "log",
        body:
          "nmap -sV 192.0.2.10\n\nPORT    STATE SERVICE VERSION\n22/tcp  open  ssh     OpenSSH 9.6\n23/tcp  open  telnet\n80/tcp  open  http    (router web management)\n3389/tcp closed ms-wbt-server",
      },
      {
        id: "equipment",
        title: "Equipment list",
        kind: "table",
        body:
          "Item | Detail\nFile server | Patient records, 192.168.1.10\nFront desk PCs | 192.168.1.20 to 192.168.1.25\nWaiting room Wi-Fi | Same subnet, 192.168.1.0/24\nSwitch ports | 24 ports, 10 in use, the rest active and unlabelled\nBackup | Nightly to a disk in the server room, never restored",
      },
    ],
    parts: [
      {
        id: "cia",
        kind: "table",
        lesson: 1,
        prompt: "Match each problem to the goal it threatens.",
        columns: ["Problem", "Goal threatened"],
        rows: [
          { id: "leak", label: "A guest could read patient records", cells: [{ id: "leak", column: "Goal threatened" }] },
          { id: "edit", label: "Someone alters a record without being noticed", cells: [{ id: "edit", column: "Goal threatened" }] },
          { id: "down", label: "The router fails and the office cannot open the system at 8", cells: [{ id: "down", column: "Goal threatened" }] },
        ],
        options: [
          { id: "c", label: "Confidentiality" },
          { id: "i", label: "Integrity" },
          { id: "a", label: "Availability" },
        ],
        answer: { leak: "c", edit: "i", down: "a" },
        explanation:
          "Lesson 1: confidentiality is about who can read the data, integrity is about unauthorised or undetected changes, and availability is about the system working when people need it.",
      },
      {
        id: "priority",
        kind: "single",
        lesson: 1,
        prompt: "Dr. Marsh says the records must be correct and there at 8 a.m. Which two goals matter most for the file server, alongside confidentiality?",
        options: [
          { id: "a", label: "Integrity and availability" },
          { id: "b", label: "Only availability" },
          { id: "c", label: "Authentication and accounting" },
          { id: "d", label: "None, because it is a small office" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: priorities differ by system. Patient records need confidentiality and integrity, and the office needs them available to work, so all three apply and the size of the office does not change that.",
      },
      {
        id: "findings",
        kind: "multi",
        lesson: 4,
        prompt: "Which items in the scan and the notes are findings to fix? Choose every correct one.",
        options: [
          { id: "telnet", label: "Telnet (port 23) is open on the router's outside address" },
          { id: "http", label: "Router web management (port 80) is reachable from the internet" },
          { id: "default", label: "The router still has its default password" },
          { id: "rdp", label: "Port 3389 is closed on the outside address" },
          { id: "ports", label: "Unused switch ports are active and unlabelled" },
        ],
        answer: ["telnet", "http", "default", "ports"],
        explanation:
          "Lessons 2 and 4: Telnet sends passwords in clear text, management should never be open to the internet, default credentials must be changed and unused ports should be shut down. A closed port is the result you want, not a finding.",
      },
      {
        id: "vuln",
        kind: "table",
        lesson: 2,
        prompt: "Name the weakness in each case.",
        columns: ["Situation", "Kind of weakness"],
        rows: [
          { id: "def", label: "Router password is the factory one", cells: [{ id: "def", column: "Kind of weakness" }] },
          { id: "patch", label: "Router firmware never updated", cells: [{ id: "patch", column: "Kind of weakness" }] },
          { id: "flat", label: "Guests and the file server share one subnet", cells: [{ id: "flat", column: "Kind of weakness" }] },
        ],
        options: [
          { id: "cred", label: "Default credentials" },
          { id: "unpatched", label: "Unpatched software with known vulnerabilities" },
          { id: "seg", label: "No segmentation: one infected device can reach everything" },
          { id: "dos", label: "A denial of service attack" },
        ],
        answer: { def: "cred", patch: "unpatched", flat: "seg" },
        explanation:
          "Lessons 2 to 4: default credentials, unpatched equipment and flat networks are among the most common weaknesses. A denial of service is a threat, not a weakness in these items.",
      },
      {
        id: "rank",
        kind: "order",
        lesson: 5,
        prompt: "Rank the fixes from most urgent to least urgent, by risk.",
        items: [
          { id: "policy", label: "Write the remote access and incident response policies" },
          { id: "outside", label: "Close Telnet and web management on the outside address and change the router password" },
          { id: "guest", label: "Put guest Wi-Fi on its own VLAN with rules keeping it away from the server" },
          { id: "restore", label: "Test a restore of the nightly backup" },
        ],
        answer: ["outside", "guest", "restore", "policy"],
        explanation:
          "Lesson 5 says to rank gaps by risk. Services open to the internet with a default password can be used by anyone right now, so they come first. Segmentation (lesson 3) and a tested restore (lesson 1) follow, and the written policies, which make the rest repeatable, come after.",
      },
      {
        id: "layers",
        kind: "single",
        lesson: 3,
        prompt: "Which design gives the patient records real defence in depth?",
        options: [
          { id: "a", label: "Edge firewall, a server VLAN rule allowing only staff, a host firewall, file permissions and a tested backup" },
          { id: "b", label: "One expensive firewall at the edge and an open inside" },
          { id: "c", label: "Two controls that both depend on the same shared password" },
          { id: "d", label: "Hiding the guest Wi-Fi name" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: use several independent layers, covering the edge, the network, the host, the data and recovery. Two controls that fail for the same reason count as one layer, and a strong edge with a flat inside falls to one stolen laptop.",
      },
      {
        id: "policy",
        kind: "single",
        lesson: 5,
        prompt: "Which written rule is a good one for the practice?",
        options: [
          { id: "a", label: "Remote access only through the company VPN with a second factor, granted by the IT manager and removed on the day someone leaves" },
          { id: "b", label: "Staff should be careful with passwords" },
          { id: "c", label: "Rules apply except when someone is in a hurry" },
          { id: "d", label: "Exceptions are allowed whenever the owner agrees, with nothing written down" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a policy must be enforceable and measurable, with an owner, and exceptions need a reason and an end date. \"Be careful\" cannot be checked.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "network-attacks-and-mitigation",
    slug: "respond-to-a-man-in-the-middle-attack",
    ticket: {
      id: "NET-5001",
      title: "Respond to a Man-in-the-Middle Attack",
      priority: "High",
      from: "Dana Whitfield, Office Manager",
      request:
        "Since about 9:15 this morning, people on the second floor see certificate warnings on sites that worked yesterday, and the internet feels slow. Please confirm whether someone is intercepting our traffic, shut it down, and tell me what to change so it cannot happen again.",
      requirements: [
        "Use the evidence on this page: Dana's note, the ARP table from a second-floor PC, the switch MAC table and the switch log.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Strange warnings on floor 2\n\nHi,\nSeveral people on floor 2 get a red warning page for sites like our bank, then it goes away if they click Continue. Two of them clicked Continue. Everything on floor 1 is normal. The gateway for VLAN 20 is 10.20.0.1. Please check before anyone logs in to anything else today.\nThanks,\nDana",
      },
      {
        id: "arp",
        title: "arp -a on a floor 2 PC",
        kind: "log",
        body:
          "Interface: 10.20.0.54\n  Internet Address   Physical Address     Type\n  10.20.0.1          00-50-56-aa-bb-01    dynamic\n  10.20.0.23         00-50-56-aa-bb-01    dynamic\n  10.20.0.40         00-1b-21-3c-4d-5e    dynamic\n\nThe router's own interface MAC address is 00-1a-2b-3c-4d-01.",
      },
      {
        id: "mac",
        title: "Switch MAC address table (VLAN 20)",
        kind: "table",
        body:
          "Vlan | Mac Address | Port | Notes\n20 | 001a.2b3c.4d01 | Gi1/0/48 | uplink to the router\n20 | 0050.56aa.bb01 | Gi1/0/17 | wall socket in a meeting room\n20 | 001b.213c.4d5e | Gi1/0/9 | printer\n20 | 5c0a.1234.5678 | Gi1/0/21 | reception PC",
      },
      {
        id: "log",
        title: "Switch log (excerpt)",
        kind: "log",
        body:
          "09:14:31 %LINK-3-UPDOWN: Interface GigabitEthernet1/0/17, changed state to up\n09:14:52 %SW_MATM-4-MACFLAP_NOTIF: Host 0050.56aa.bb01 in vlan 20 is flapping between port Gi1/0/17 and port Gi1/0/48\n\nConfiguration notes: ip dhcp snooping vlan 10 and ip arp inspection vlan 10 only. Gi1/0/17 is an access port in VLAN 20 with no port security.",
      },
    ],
    parts: [
      {
        id: "confirm",
        kind: "single",
        lesson: 2,
        prompt: "Which finding in the evidence confirms the attack rather than just suggesting it?",
        options: [
          { id: "a", label: "The gateway 10.20.0.1 and the host 10.20.0.23 share MAC address 00-50-56-aa-bb-01, which is not the router's MAC address, so the PC's ARP cache is poisoned." },
          { id: "b", label: "Users on floor 1 see no warnings." },
          { id: "c", label: "The internet feels slow." },
          { id: "d", label: "The printer has a MAC address that starts with 001b." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: two IP addresses with the same MAC address, one of them the gateway, is the sign of a poisoned cache, and here the gateway's MAC is not the router's own. Slowness and certificate warnings are symptoms that could have other causes.",
      },
      {
        id: "locate",
        kind: "single",
        lesson: 2,
        prompt: "Where is the attacker's device connected?",
        options: [
          { id: "a", label: "Gi1/0/17, the wall socket in a meeting room, where MAC 0050.56aa.bb01 was learned" },
          { id: "b", label: "Gi1/0/48, the uplink to the router" },
          { id: "c", label: "Gi1/0/9, the printer port" },
          { id: "d", label: "Gi1/0/21, the reception PC" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: look up the suspicious MAC address with show mac address-table. It sits on an access port that should only hold a laptop, and the DAI messages in the log name the same port.",
      },
      {
        id: "cause",
        kind: "multi",
        lesson: 1,
        prompt: "Which gaps let this happen? Pick all that apply.",
        options: [
          { id: "dai", label: "Dynamic ARP Inspection is on for VLAN 10 only, not VLAN 20" },
          { id: "snoop", label: "DHCP snooping is not protecting VLAN 20 with a binding table" },
          { id: "socket", label: "A live wall socket in a meeting room is open to anyone who plugs in" },
          { id: "tls", label: "The bank's website uses TLS" },
          { id: "gw", label: "The gateway is a router and not a firewall" },
        ],
        answer: ["dai", "snoop", "socket"],
        explanation:
          "Lessons 1 and 5: DAI and DHCP snooping must cover the VLAN to be checked, and an open access port lets an attacker onto it. TLS is the reason users see warnings, which is the protection working, not a gap.",
      },
      {
        id: "triage",
        kind: "order",
        lesson: 5,
        prompt: "Put the response in the order the lessons recommend.",
        items: [
          { id: "fix", label: "Turn on DHCP snooping and DAI for VLAN 20 and restrict the port" },
          { id: "clear", label: "Clear the ARP caches on the affected PCs and check the gateway MAC is correct" },
          { id: "shut", label: "Shut down port Gi1/0/17" },
          { id: "record", label: "Record the MAC address, port, time and log lines in the ticket" },
          { id: "tell", label: "Tell the two people who clicked Continue to change their passwords and report it" },
        ],
        answer: ["record", "shut", "clear", "fix", "tell"],
        explanation:
          "Lesson 5: note what you saw, contain the port, then confirm the hosts relearn the correct gateway MAC, and then fix the cause. Anyone who clicked through the warning may have exposed credentials, so they need to be told and the incident process followed.",
      },
      {
        id: "commands",
        kind: "table",
        lesson: 2,
        prompt: "Match each step to the command that does it.",
        columns: ["Command"],
        rows: [
          { id: "find", label: "Find the port that learned the attacker's MAC address", cells: [{ id: "find", column: "Command" }] },
          { id: "contain", label: "Stop the attack from that port", cells: [{ id: "contain", column: "Command" }] },
          { id: "flush", label: "Make a Linux host relearn its neighbours", cells: [{ id: "flush", column: "Command" }] },
        ],
        options: [
          { id: "mac", label: "show mac address-table address 0050.56aa.bb01" },
          { id: "shut", label: "interface GigabitEthernet1/0/17, then shutdown" },
          { id: "neigh", label: "ip neighbour flush all" },
          { id: "trunk", label: "show interfaces trunk" },
        ],
        answer: { find: "mac", contain: "shut", flush: "neigh" },
        explanation:
          "Lesson 2: the MAC table locates the device, shutdown on its port contains it, and ip neighbour flush all (or arp -d * on Windows) clears the false entries once the attacker is gone.",
      },
      {
        id: "prevent",
        kind: "multi",
        lesson: 1,
        prompt: "Which changes stop this attack from working again? Pick all that apply.",
        options: [
          { id: "snoopvlan", label: "Add VLAN 20 to ip dhcp snooping vlan and ip arp inspection vlan, trusting only the uplink" },
          { id: "static", label: "Give printers and servers with static addresses a static ARP inspection entry or trusted port" },
          { id: "unused", label: "Shut down unused ports and turn on port security or 802.1X on user ports" },
          { id: "cc", label: "Tell users to click Continue on certificate warnings if the site looks right" },
          { id: "trustall", label: "Mark every port trusted so DAI never drops anything" },
        ],
        answer: ["snoopvlan", "static", "unused"],
        explanation:
          "Lessons 1 and 5: DHCP snooping and DAI with only the uplink trusted, entries for static hosts so they are not dropped, and tighter access ports remove the gap. Clicking through warnings and trusting every port both remove the protection.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "wireless-troubleshooting",
    slug: "fix-wi-fi-that-drops-when-users-walk",
    ticket: {
      id: "NET-39001",
      title: "Fix Wi-Fi That Drops When Users Walk",
      priority: "High",
      from: "Marta Okafor, Operations Manager",
      request:
        "Calls on our warehouse handsets freeze or drop whenever someone walks from Packing to Dispatch. It started after the wireless settings were changed last month. Work out why roaming fails, decide the fix and show how you would prove it works. There are two smaller Wi-Fi complaints in Dispatch as well; please say what each one is, so we do not fix the wrong thing.",
      requirements: [
        "Use the evidence on this page: Marta's note, the controller record, the AP settings, the packet capture, the laptop output, the 2.4 GHz scan and the test results.",
        "Complete all eleven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: Handsets drop calls between Packing and Dispatch\n\nHi,\nAt the Harbour Street depot our 12 warehouse handsets (Wi-Fi phones) use the SSID Warehouse-Voice, which is 5 GHz only and uses WPA2-Enterprise. Calls are fine while standing in Packing or in Dispatch. Every time someone walks from Packing to Dispatch the call freezes for several seconds or drops. Every handset does it, and it started after someone raised the AP power last month to get \"more coverage\". The office floor upstairs, on other APs, has no problem.\nTwo other things in Dispatch: video calls on laptops are choppy at busy times, and the shift supervisor's old laptop cannot see Warehouse-Voice at all, though it connects to Dispatch-Staff.\nWe have a wired test laptop and a spare handset you can use.\nMarta",
      },
      {
        id: "controller",
        title: "Controller client record (shortened)",
        kind: "log",
        body:
          "Handset H-14, MAC aaaa.bbbb.cccc, standing at the Dispatch door\nSSID: Warehouse-Voice   VLAN: 20   Radio: 5 GHz\nConnected AP: AP-Pack   Channel: 36   Signal at AP-Pack: -78 dBm   SNR: 17 dB\nSignal heard by AP-Disp (not connected to it): -52 dBm\nRoams in the last hour: 0\nHandset still on AP-Pack after 40 seconds at the door.",
      },
      {
        id: "aps",
        title: "AP settings",
        kind: "table",
        body:
          "Setting          AP-Pack            AP-Disp\nSSID             Warehouse-Voice    Warehouse-Voice\nSecurity         WPA2-Enterprise    WPA2-Enterprise\nVLAN             20                 30\n5 GHz channel    36                 44\nChannel width    20 MHz             20 MHz\nTransmit power   Highest level      Highest level\n802.11k          Off                Off\n802.11v          Off                Off\n802.11r          Enabled            Disabled",
      },
      {
        id: "capture",
        title: "Packet capture at the Dispatch door",
        kind: "log",
        body:
          "Monitor-mode adapter on channel 44, placed at the Dispatch door while a colleague walked the route.\nHandset MAC aa:bb:cc:dd:ee:ff. AP-Disp BSSID 02:00:5e:00:00:44.\n\nNo.  Time(s)  Source              Destination         Info                                    Signal    Retry\n41   0.000    aa:bb:cc:dd:ee:ff   02:00:5e:00:00:44   Reassociation Request                   -51 dBm   0\n42   0.002    02:00:5e:00:00:44   aa:bb:cc:dd:ee:ff   Reassociation Response, status: nonzero  -51 dBm   0\n43   0.020    aa:bb:cc:dd:ee:ff   02:00:5e:00:00:44   Deauthentication                        -51 dBm   0\n\nNo other frames from the handset on this channel.",
      },
      {
        id: "laptop",
        title: "Supervisor's laptop",
        kind: "log",
        body:
          "C:\\> netsh wlan show drivers   (shortened)\n    Driver                : Example 802.11n Wireless Adapter\n    Radio types supported : 802.11n 802.11g 802.11b\n\nC:\\> netsh wlan show networks mode=bssid   (shortened)\nSSID 1 : Dispatch-Staff\n    Radio type : 802.11n   Channel : 6\nWarehouse-Voice is not in the list.",
      },
      {
        id: "scan",
        title: "2.4 GHz scan in Dispatch",
        kind: "table",
        body:
          "Heard on 2.4 GHz at a Dispatch desk (shortened):\nChannel 6:  Dispatch-Staff -58 dBm, Dispatch-Guest -58 dBm, Packing-Staff -61 dBm, Office-Staff -63 dBm, Lobby-Guest -65 dBm\nChannel 11: Cafe-Next-Door -80 dBm\nChannel 1:  nothing\n\nController, 2.4 GHz radio in Dispatch: channel utilization 86%, retry rate 9%. Noise floor -94 dBm, steady all day. Dispatch-Staff, Dispatch-Guest, Packing-Staff, Office-Staff and Lobby-Guest are our own SSIDs, broadcast by our own APs.",
      },
      {
        id: "tests",
        title: "Test results",
        kind: "log",
        body:
          "Wireless test laptop, 5 GHz, standing in Dispatch (link speed shown: 866 Mbps)\niperf3 to 192.168.10.50: download 310 Mbps, upload 290 Mbps\n\nping -n 100 192.168.10.1 from the same laptop, walking from Packing to Dispatch:\n  Minimum = 2 ms, Maximum = 420 ms, Average = 31 ms, 4 lost (4% loss)\n\nping -n 100 192.168.10.1 from the wired test laptop on the same VLAN:\n  Minimum = 1 ms, Maximum = 2 ms, Average = 1 ms, 0 lost (0% loss)",
      },
    ],
    parts: [
      {
        id: "scope",
        kind: "single",
        lesson: 1,
        prompt: "From Marta's note, where should the investigation start?",
        options: [
          { id: "a", label: "One handset's driver and power settings, because a client fault is the most common." },
          { id: "b", label: "The move between AP-Pack and AP-Disp: every handset fails at the same place and the same action, while other areas are fine." },
          { id: "c", label: "DHCP, DNS and the RADIUS server, because shared services break for everyone everywhere." },
          { id: "d", label: "The 2.4 GHz band, because it is the most crowded." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: scope decides where to look. Many clients in one place doing one thing point at the APs and the roam between them, not at one client or at shared services that would fail everywhere. Warehouse-Voice is also 5 GHz only, so 2.4 GHz is not involved.",
      },
      {
        id: "sticky",
        kind: "single",
        lesson: 2,
        prompt: "The handset is at the Dispatch door, hears AP-Disp far better than AP-Pack, yet stays on AP-Pack. What explains it?",
        options: [
          { id: "a", label: "AP-Disp is down, because a working AP would have taken the client already." },
          { id: "b", label: "The handset is a sticky client: it chooses when to roam, waits for a very weak signal, and the high AP power makes AP-Pack still sound acceptable." },
          { id: "c", label: "The handset has not authenticated, because -78 dBm is too weak to log in." },
          { id: "d", label: "This is normal, because a client must stay on its first AP until the call ends." },
        ],
        answer: "b",
        explanation:
          "Lesson 2: the client decides when to roam, and sticky clients hold on to a weak AP while a much better one is in range, often because high AP power keeps the old AP sounding fine. The controller hears the handset at AP-Disp at -52 dBm, so AP-Disp is working.",
      },
      {
        id: "standards",
        kind: "table",
        lesson: 2,
        prompt: "Match each fast-roaming standard to what it does.",
        columns: ["What it does"],
        rows: [
          { id: "k", label: "802.11k", cells: [{ id: "k-c", column: "What it does" }] },
          { id: "v", label: "802.11v", cells: [{ id: "v-c", column: "What it does" }] },
          { id: "r", label: "802.11r", cells: [{ id: "r-c", column: "What it does" }] },
        ],
        options: [
          { id: "fast", label: "Lets the client set up its keys with the next AP before it moves" },
          { id: "list", label: "Gives the client a list of nearby APs, so it need not scan every channel" },
          { id: "lower", label: "Makes the client roam at a lower signal level" },
          { id: "suggest", label: "Lets the network suggest that the client move to a better AP" },
        ],
        answer: { "k-c": "list", "v-c": "suggest", "r-c": "fast" },
        explanation:
          "Lesson 2: 802.11k gives the neighbor report, 802.11v lets the network suggest a move (BSS transition management) and 802.11r (Fast BSS Transition) sets up the keys in advance, which matters most on 802.1X networks where a full re-authentication can drop a call. None of them changes the client's own threshold.",
      },
      {
        id: "differences",
        kind: "multi",
        lesson: 2,
        prompt: "Which differences between AP-Pack and AP-Disp can stop a roam from working?",
        options: [
          { id: "vlan", label: "Warehouse-Voice is on VLAN 20 on AP-Pack and VLAN 30 on AP-Disp." },
          { id: "ft", label: "802.11r is enabled on AP-Pack and disabled on AP-Disp." },
          { id: "chan", label: "The two APs use different 5 GHz channels, 36 and 44." },
          { id: "name", label: "The two APs have different names." },
        ],
        answer: ["vlan", "ft"],
        explanation:
          "Lesson 2: the same SSID must map to the same VLAN wherever a user can roam, or the client's address stops being valid, and the roaming settings must match on neighbouring APs. Different channels and names are normal for neighbouring APs.",
      },
      {
        id: "capture",
        kind: "single",
        lesson: 6,
        prompt: "What does the capture show?",
        options: [
          { id: "a", label: "The handset is too far from any AP: the signal is weak and most frames are retried." },
          { id: "b", label: "The capture adapter was on the wrong channel, so frames are missing." },
          { id: "c", label: "The roam failed at AP-Disp: the AP answered the reassociation request with a nonzero status code and the handset then deauthenticated, so AP-Disp's settings need checking." },
          { id: "d", label: "The handset reached AP-Disp but DHCP did not answer." },
        ],
        answer: "c",
        explanation:
          "Lesson 6: a nonzero status code in the reassociation response means the AP refused the request, and the handset then sent a deauthentication frame. The signal is a strong -51 dBm with no retries, the frames were captured, and no IP stage was reached, so the next step is to compare the AP settings, such as 802.11r and the VLAN.",
      },
      {
        id: "filter",
        kind: "single",
        lesson: 6,
        prompt: "You want the capture to show only the connection steps: authentication, association, reassociation, disassociation and deauthentication. Which display filter does that?",
        options: [
          { id: "a", label: "wlan.fc.retry == 1" },
          { id: "b", label: "wlan.fc.type_subtype in {0 1 2 3 10 11 12}" },
          { id: "c", label: "wlan.addr == aa:bb:cc:dd:ee:ff" },
          { id: "d", label: "tcp.port == 5201" },
        ],
        answer: "b",
        explanation:
          "Lesson 6: the management frame subtypes 0 to 3, 10, 11 and 12 are association, reassociation, disassociation, authentication and deauthentication. The retry filter shows retransmissions, the address filter shows every frame of one device, and port 5201 is iperf3.",
      },
      {
        id: "plan",
        kind: "multi",
        lesson: 2,
        prompt: "Which changes belong in the fix plan for the roaming problem?",
        options: [
          { id: "power", label: "Lower the AP transmit power so the cells are smaller and the handsets leave a weak AP sooner." },
          { id: "kv", label: "Enable 802.11k and 802.11v so the handsets get a neighbor list and a suggestion to move." },
          { id: "vlan", label: "Put Warehouse-Voice on the same VLAN on both APs." },
          { id: "ft", label: "Make the 802.11r setting the same on both APs and test it with the handset model." },
          { id: "more", label: "Raise the power on both APs further, so the handsets always have strong signal." },
          { id: "untested", label: "Enable 802.11r on every AP at once and skip testing, because newer is better." },
          { id: "ssids", label: "Give each AP its own SSID, so the handsets choose the closer name." },
        ],
        answer: ["power", "kv", "vlan", "ft"],
        explanation:
          "Lesson 2: smaller cells, neighbor lists and network suggestions help clients roam, the SSID must keep one VLAN, and 802.11r should be consistent and tested with the real devices because some clients mishandle it. More power makes clients stick longer and different SSIDs stop roaming entirely.",
      },
      {
        id: "verify",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps for proving the fix in order.",
        items: [
          { id: "walk", label: "Walk the real route with the real handset while a call or a continuous ping runs" },
          { id: "compare", label: "Compare the lost replies with the baseline" },
          { id: "base", label: "Record a baseline of the lost replies and delays on the route before changing anything" },
          { id: "change", label: "Make one change and write it down" },
          { id: "count", label: "Count the lost replies and note where the BSSID changes at each roam" },
        ],
        answer: ["base", "change", "walk", "count", "compare"],
        explanation:
          "Lesson 1 and Lesson 5: record a baseline so a fix can be judged, change one thing at a time, test with the real device on the real route as lesson 2 advises, count what was lost at each roam, then compare. Revert any change that did not help.",
      },
      {
        id: "client",
        kind: "single",
        lesson: 3,
        prompt: "The supervisor's laptop cannot see Warehouse-Voice. What is the right response?",
        options: [
          { id: "a", label: "Reboot AP-Disp, because the AP is not broadcasting." },
          { id: "b", label: "Forget the network profile and reconnect, because a stale profile hides 5 GHz networks." },
          { id: "c", label: "Treat it as a client limit: the adapter supports only 802.11n and 2.4 GHz, so replace it or add a dual-band adapter, and leave the network alone." },
          { id: "d", label: "Update the AP firmware, because old firmware hides the 5 GHz SSID." },
        ],
        answer: "c",
        explanation:
          "Lesson 3: netsh wlan show drivers lists the radio types a device supports, and this adapter has no 5 GHz support, so it cannot see a 5 GHz-only SSID. Rebooting the AP for one laptop is a listed mistake, and other devices on the same AP are fine.",
      },
      {
        id: "contention",
        kind: "single",
        lesson: 4,
        prompt: "Video calls on laptops in Dispatch are choppy at busy times. What does the 2.4 GHz scan show, and what is the fix?",
        options: [
          { id: "a", label: "A microwave or another non-Wi-Fi source; use a spectrum analyzer to find it." },
          { id: "b", label: "Co-channel contention between our own APs on channel 6; use channels 1, 6 and 11 across the APs, remove unused SSIDs and low data rates, and move capable clients to 5 GHz." },
          { id: "c", label: "Adjacent-channel interference; move the APs to channels 3 and 8 so they sit apart." },
          { id: "d", label: "Too little channel width; widen the 2.4 GHz channel to 40 MHz." },
        ],
        answer: "b",
        explanation:
          "Lesson 4: many strong APs on one channel take turns, which gives high utilization and retries with a steady noise floor, and that is contention, not a non-Wi-Fi source. The fix is the 1, 6 and 11 plan, fewer SSIDs and rates, and more use of 5 GHz. Channels 3 and 8 overlap neighbours, and wider channels leave fewer non-overlapping ones.",
      },
      {
        id: "measure",
        kind: "single",
        lesson: 5,
        prompt: "The laptop downloads at 310 Mbps and shows an 866 Mbps link speed, but the handsets' calls fail. What do the test results show?",
        options: [
          { id: "a", label: "The wireless link is healthy, because the link speed is 866 Mbps." },
          { id: "b", label: "The wired network is at fault, because downloads are fast on Wi-Fi." },
          { id: "c", label: "Throughput is fine, but while walking the delay swings from 2 to 420 ms with 4% loss, while the wired laptop shows none, so the roam is the problem and calls depend on latency and loss." },
          { id: "d", label: "An internet speed test would settle it, because it measures the same path." },
        ],
        answer: "c",
        explanation:
          "Lesson 5: link speed is not throughput, calls care about latency, jitter and loss rather than download speed, and a large swing between minimum and maximum points to roaming, retries or contention. The wired laptop on the same VLAN is clean, so the wireless side is the cause. An internet speed test also measures the internet.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "firewalls",
    slug: "build-a-firewall-policy-from-scratch",
    ticket: {
      id: "NET-42001",
      title: "Build a Firewall Policy from Scratch",
      priority: "High",
      from: "Marta Okafor, Operations Manager",
      request:
        "We are replacing the old edge router with a new firewall (FW1) this weekend. The old router used one long access list that nobody dares to touch. Build the policy for FW1 so it allows only what the business needs, check the draft configuration for mistakes before cutover, and clean up the old rules rather than copying them across.",
      requirements: [
        "Use the evidence on this page: Marta's note, the draft FW1 configuration, the draft rule order, the old rule export, the high availability notes and the decryption plan.",
        "Complete all eleven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marta's note",
        kind: "email",
        body:
          "Subject: New firewall, what the business needs\n\nHi,\nFW1 will have three zones: INSIDE (staff network 192.168.10.0/24), DMZ (192.168.20.0/24) and OUTSIDE (the internet). Our public web server is at 192.168.20.10 and customers reach it over HTTPS (TCP 443) at our public address 203.0.113.2.\nStaff need to browse the web (HTTP and HTTPS) and use DNS. The label printer at 192.168.10.99 must never reach the internet. Finance (a user group in Active Directory) needs a cloud accounting service, and nobody else does.\nThe DMZ should not need to reach the staff network at all.\nA second firewall, FW2, will be added next week for high availability.\nMarta",
      },
      {
        id: "config",
        title: "Draft FW1 configuration (excerpt)",
        kind: "log",
        body:
          "zone security INSIDE\nzone security OUTSIDE\nzone security DMZ\n!\ninterface GigabitEthernet0/0\n description staff network\n zone-member security INSIDE\ninterface GigabitEthernet0/1\n description internet\n zone-member security OUTSIDE\ninterface GigabitEthernet0/2\n description DMZ\n zone-member security DMZ\n!\n(no zone-pair commands have been entered yet)\n\nSource NAT (overload) for 192.168.10.0/24 on GigabitEthernet0/1 was copied unchanged from the old router.\n\nTest after loading this draft:\nFrom a staff PC: ping 198.51.100.10 -> timed out\nFrom a staff PC: browsing to any site -> times out\nFrom the internet: https to 203.0.113.2 -> times out",
      },
      {
        id: "policy",
        title: "Draft INSIDE-to-OUTSIDE policy, in the order entered",
        kind: "table",
        body:
          "Rule | Match | Action\n1 | source 192.168.10.0/24, any destination, HTTP, HTTPS, DNS | inspect\n2 | source 192.168.10.99, any destination, any service | drop\n3 | everything else | drop\n\nThere is no rule for traffic from OUTSIDE into INSIDE. A staff PC at 192.168.10.5 opened a page at 198.51.100.10 over HTTPS when the firewall was on a test bench with the zone pair for rule 1 only, and the page loaded.\nA test from the printer, 192.168.10.99, also reached 198.51.100.10 on port 443.",
      },
      {
        id: "nat",
        title: "Published web server (draft)",
        kind: "log",
        body:
          "ip nat inside source static tcp 192.168.20.10 443 203.0.113.2 443\n\nFW1# show ip nat translations\nPro Inside global       Inside local        Outside local   Outside global\ntcp 203.0.113.2:443     192.168.20.10:443   ---             ---\n\nFrom the internet, https to 203.0.113.2 times out. FW1 has a zone pair INSIDE-TO-OUTSIDE only; it has no zone pair that begins in OUTSIDE.\nThe security team's first suggestion was to allow any source to any destination on any port from OUTSIDE to DMZ \"so it works\".",
      },
      {
        id: "export",
        title: "Old router rules and hit counts (last 120 days)",
        kind: "table",
        body:
          "Rule | Purpose and owner | Hits\n20 | permit 198.51.100.7 to 192.168.20.10 TCP 21, supplier file transfer, owner Dara Singh (Finance) | 0\n31 | permit tcp 192.168.10.0/24 any eq 443, staff browsing, owner IT | 2,418,000\n44 | permit ip any any, comment \"temporary test\", no owner | 31,094\n\nThe configuration has not been backed up since last month.",
      },
      {
        id: "ha",
        title: "High availability notes for FW1 and FW2",
        kind: "note",
        body:
          "Design: active/standby, state synchronization on, configuration synchronization on.\nThe pair is connected by one cable, used for heartbeats and state sync.\nFW1 runs the current software release. FW2 arrived with the release before it, and nobody plans to upgrade it before cutover.\nThe outside and inside interfaces are monitored. Both units are on the same licence.\nA manual failover has not been tried because \"the vendor tested it\".",
      },
      {
        id: "tls",
        title: "Plan for TLS decryption",
        kind: "note",
        body:
          "Plan from the security team:\n1. Turn on outbound TLS decryption for all staff on the first Monday after cutover.\n2. Decrypt every web category, including banking and health care.\n3. Do not bother deploying the firewall's signing certificate; users can click through the warning.\n4. The payroll application (which pins its server certificate) will be decrypted like everything else.\nA written policy approved by management does not exist yet.",
      },
    ],
    parts: [
      {
        id: "stateful",
        kind: "single",
        lesson: 1,
        prompt:
          "The draft policy has no rule for traffic from the internet into the staff network, yet the web page loaded for the staff PC. Why did the reply get back in?",
        options: [
          { id: "a", label: "FW1 recorded the allowed connection in its state table, and packets belonging to it are allowed back in." },
          { id: "b", label: "Default deny allows any packet whose source port is 443." },
          { id: "c", label: "Zones always allow traffic from OUTSIDE to INSIDE." },
          { id: "d", label: "Source NAT opens a permanent path for the whole internet." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a stateful firewall adds an entry when the first packet of an allowed connection arrives, and packets that match an entry in either direction are allowed. A packet from outside that matches no entry is checked against the rules and normally dropped.",
      },
      {
        id: "zonepair",
        kind: "single",
        lesson: 2,
        prompt: "After the draft was loaded, staff cannot browse at all. What is the cause?",
        options: [
          { id: "a", label: "Traffic between zones is denied until a zone pair with a policy exists, and no zone pair has been created." },
          { id: "b", label: "The inside interface needs to be placed in the self zone." },
          { id: "c", label: "Source NAT must be removed before zones can work." },
          { id: "d", label: "Traffic inside a zone is blocked by default, so staff PCs cannot talk to each other." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: an interface in a zone cannot exchange traffic with an interface in another zone until a zone pair with a policy exists. The NAT was copied unchanged and is not the problem.",
      },
      {
        id: "pairs",
        kind: "table",
        lesson: 2,
        prompt: "Choose the policy each direction needs, using Marta's requirements.",
        columns: ["Policy"],
        rows: [
          { id: "io", label: "INSIDE to OUTSIDE", cells: [{ id: "io-p", column: "Policy" }] },
          { id: "od", label: "OUTSIDE to DMZ", cells: [{ id: "od-p", column: "Policy" }] },
          { id: "di", label: "DMZ to INSIDE", cells: [{ id: "di-p", column: "Policy" }] },
          { id: "oi", label: "OUTSIDE to INSIDE", cells: [{ id: "oi-p", column: "Policy" }] },
        ],
        options: [
          { id: "web", label: "Inspect HTTP, HTTPS and DNS" },
          { id: "https", label: "Inspect HTTPS to the web server only" },
          { id: "none", label: "No zone pair (traffic is dropped)" },
          { id: "any", label: "Allow any service" },
        ],
        answer: { "io-p": "web", "od-p": "https", "di-p": "none", "oi-p": "none" },
        explanation:
          "Lesson 2: traffic between zones is denied unless a policy permits it, each direction is written on its own, and rules from the DMZ to the inside should be few or none so a compromised public server cannot move into the user network. Lesson 3 adds that a rule should name the service, not use any.",
      },
      {
        id: "order",
        kind: "single",
        lesson: 3,
        prompt: "The label printer at 192.168.10.99 still reaches the internet. What is wrong with the draft INSIDE-to-OUTSIDE policy?",
        options: [
          { id: "a", label: "Rule 1 matches the printer first, so rule 2 never matches. Rule 2, which is more specific, must come above rule 1." },
          { id: "b", label: "Rule 3 should be removed, because default deny is not needed." },
          { id: "c", label: "Rule 2 should use inspect instead of drop." },
          { id: "d", label: "The printer needs its own zone before any rule can block it." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: rules are checked from the top and the first match wins, so a specific rule goes above a general one. Rule 1 is a broad allow that already catches the printer, so the drop in rule 2 is shadowed.",
      },
      {
        id: "dropreject",
        kind: "single",
        lesson: 3,
        prompt: "Which action should the final default-deny rule use for traffic arriving from the internet, and why?",
        options: [
          { id: "a", label: "Drop, because discarding silently gives an outsider less information than an error reply." },
          { id: "b", label: "Reject, because a reset tells scanners which ports are closed and speeds them up." },
          { id: "c", label: "Permit, because the NAT already protects the servers." },
          { id: "d", label: "Reject, because dropped packets can never be logged." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a drop discards the packet silently, so an outsider learns less, while a reject sends back an error and makes internal failures show up faster. Dropped packets can still be logged.",
      },
      {
        id: "nat",
        kind: "single",
        lesson: 4,
        prompt: "The static NAT entry exists, but customers cannot reach the web server. What is the right fix?",
        options: [
          { id: "a", label: "Add a zone pair from OUTSIDE to DMZ whose policy inspects only TCP 443 to 192.168.20.10." },
          { id: "b", label: "Add a zone pair from OUTSIDE to DMZ that allows any service, so it works for every future server." },
          { id: "c", label: "Remove the static NAT, because translation already opens the port." },
          { id: "d", label: "Add a second static NAT entry for TCP 80." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: translation does not decide who is allowed through, so a published server needs a matching allow in the zone policy, and the allow should be no wider than needed. Lesson 3: name the destination and port instead of any.",
      },
      {
        id: "ngfw",
        kind: "single",
        lesson: 5,
        prompt: "Finance needs a cloud accounting service and nobody else does. Which rule fits the requirement best on a next-generation firewall?",
        options: [
          { id: "a", label: "Allow user group Finance to the application cloud-accounting from INSIDE to OUTSIDE." },
          { id: "b", label: "Allow every staff address to TCP 443 on any destination." },
          { id: "c", label: "Allow only the addresses of Finance's current desks to TCP 443 on any destination." },
          { id: "d", label: "Allow the application cloud-accounting for any user." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: port 443 no longer identifies an application, so a next-generation firewall can match the application and, using a directory, a user group, which is more exact than a list of addresses. Lesson 8 adds that identity-based logs are easier to investigate than address-based ones.",
      },
      {
        id: "stale",
        kind: "single",
        lesson: 6,
        prompt: "Rule 20 on the old router had no hits in 120 days. What should happen to it?",
        options: [
          { id: "a", label: "Ask its owner, Dara Singh, whether it is still needed; if not, back up the configuration and disable it before deleting it later." },
          { id: "b", label: "Delete it now, because a rule with no hits is always unused." },
          { id: "c", label: "Copy it to FW1 unchanged in case it is needed." },
          { id: "d", label: "Keep it forever, because removing a rule is never safe." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: a rule with no hits is a candidate for removal, but check with its owner first, because some rules cover rare events. Back up before changing and disable before you delete.",
      },
      {
        id: "cleanup",
        kind: "order",
        lesson: 6,
        prompt: "Put the review of the old rule base in order.",
        items: [
          { id: "delete", label: "After a waiting period, delete the disabled rules and record the change" },
          { id: "owners", label: "Ask each owner whether a flagged rule is still needed" },
          { id: "disable", label: "Back up the configuration and disable the approved rules" },
          { id: "export", label: "Export the rule base and its hit counts" },
          { id: "flag", label: "List rules with no hits in 90 days, rules with any and rules without an owner" },
        ],
        answer: ["export", "flag", "owners", "disable", "delete"],
        explanation:
          "Lesson 6: export, list the suspects, ask the owners, back up and disable, then wait and delete with a record of what was removed and why. Rule 44, with no owner and ip any any, is on the list at the second step.",
      },
      {
        id: "ha",
        kind: "multi",
        lesson: 7,
        prompt: "Which problems are there in the high availability plan?",
        options: [
          { id: "link", label: "One cable carries heartbeats and state sync, so a single fault can cause split brain." },
          { id: "version", label: "FW2 runs a different software release from FW1." },
          { id: "test", label: "No manual failover has been tested." },
          { id: "sync", label: "Configuration synchronization is on, which is a fault because both units should be set up by hand." },
          { id: "idle", label: "Active/standby leaves one unit idle, so the design must be active/active." },
        ],
        answer: ["link", "version", "test"],
        explanation:
          "Lesson 7: use more than one HA link to reduce the risk of split brain, keep both units on the same version, and test a failover before you need it. Configuration and state sync are meant to be on, and active/standby is the simplest and easiest design to troubleshoot.",
      },
      {
        id: "tls",
        kind: "multi",
        lesson: 8,
        prompt: "Which changes make the decryption plan safe to start?",
        options: [
          { id: "cert", label: "Deploy the firewall's signing certificate to managed devices before turning decryption on." },
          { id: "exempt", label: "Exempt banking and health care categories." },
          { id: "pinned", label: "Add an exception for the payroll application that pins its certificate." },
          { id: "pilot", label: "Start with a small group, read the logs and widen the scope as problems are fixed, under a written policy approved by management." },
          { id: "all", label: "Decrypt everyone on the first Monday so that problems show up quickly." },
          { id: "click", label: "Tell users to click through certificate warnings." },
        ],
        answer: ["cert", "exempt", "pinned", "pilot"],
        explanation:
          "Lesson 8: deploy the certificate, leave out sensitive categories and applications that use certificate pinning, and roll out to a small group first with a written policy. Decrypting everyone at once and teaching users to ignore warnings are the common mistakes listed in the lesson.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "wlan-architecture",
    slug: "deploy-wi-fi-for-a-new-office",
    ticket: {
      id: "NET-36001",
      title: "Deploy Wi-Fi for a New Office",
      priority: "Normal",
      from: "Priya Nair, Office Manager",
      request:
        "Tidewell Architects is moving into a new open-plan floor in three weeks and we need Wi-Fi that just works for staff, for the printers and for visitors. Nobody wants to log in to eight separate access points, and the last office had a guest network that could see our file server. Please choose how the Wi-Fi is managed, plan the networks and VLANs, place the access points, and sort out the problems the installer has already hit.",
      requirements: [
        "Use the evidence on this page: Priya's note, the access point list, the switch and controller findings, the network plan and the guest firewall rules.",
        "Complete all eleven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: New office Wi-Fi\n\nHi,\nThe floor is one open-plan area of 20 m by 30 m with about 60 staff, plus a meeting room for 40 people. About ten visitors a day need internet access. We have a small IT team in the server room and no budget line for a yearly cloud licence. The office is one site only.\nWe want one place to set up the networks, automatic channel and power choices, and smooth roaming for people who walk between desks and the meeting room.\nThe departments (Reception, Sales, Finance and Warehouse Admin) each asked for their own Wi-Fi name. Printers and scanners also need Wi-Fi.\nPriya",
      },
      {
        id: "aps",
        title: "Installer's access point findings",
        kind: "log",
        body:
          "AP-F1-03: the web page shows only a status screen. Settings I typed in earlier disappeared after the AP was connected to the network.\n\nAP-F1-05: cabled, powered, link up. DHCP gave it 10.20.99.45 in the AP management VLAN. It does not appear in the controller's show ap summary. DHCP has no option 43 for the controller, and there is no DNS name for it. The firewall between 10.20.99.0/24 and the controller at 10.20.50.10 allows only TCP 443 and ICMP.",
      },
      {
        id: "poe",
        title: "Switch port and AP datasheet",
        kind: "log",
        body:
          "Switch port GigabitEthernet1/0/12 (AP-F1-04): PoE standard 802.3af, up to 15.4 W at the switch.\nAP datasheet: runs every radio at full capability only with 802.3at (PoE+), 30 W. On less power it boots but turns off a radio.\nObserved: AP-F1-04 is up, but only one of its radios is working.",
      },
      {
        id: "plan",
        title: "Network plan (draft)",
        kind: "table",
        body:
          "Network                     VLAN  Subnet\nStaff laptops and phones    10    10.20.10.0/24\nPrinters and scanners       20    10.20.20.0/24\nVisitors                    30    10.20.30.0/24\nAP management addresses     99    10.20.99.0/24\n\nThe design uses local switching: client traffic leaves the AP on the switch port. SSIDs: Staff (802.1X), Devices (printers) and Guest.",
      },
      {
        id: "trunk",
        title: "Switch port for AP-F1-01 (current)",
        kind: "log",
        body:
          "interface GigabitEthernet1/0/10\n description AP-F1-01\n switchport mode trunk\n switchport trunk native vlan 99\n switchport trunk allowed vlan 10,20,99\n spanning-tree portfast trunk\n\nSymptom: phones joined to Guest connect to the radio but never receive an IP address. Staff and Devices work.",
      },
      {
        id: "guestfw",
        title: "Guest firewall rules (draft, for VLAN 30)",
        kind: "note",
        body:
          "Rules to build on the firewall protecting VLAN 30 (10.20.30.0/24):\n- Allow 10.20.30.0/24 to any (internet)\n- Allow 10.20.30.0/24 to the DHCP and DNS servers (UDP 67/68, UDP/TCP 53)\n- Deny 10.20.30.0/24 to 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16\n\nThe file server is at 10.20.10.5.",
      },
    ],
    parts: [
      {
        id: "arch",
        kind: "single",
        lesson: 2,
        prompt: "Which way of managing the access points fits this office?",
        options: [
          { id: "a", label: "Autonomous APs, each configured by hand on its own page." },
          { id: "b", label: "Cloud-managed APs, because every site should use a vendor's cloud." },
          { id: "c", label: "A wireless LAN controller that holds the configuration for all the APs, with a second controller as a backup." },
          { id: "d", label: "A single controller with no backup, because the office is small." },
        ],
        answer: "c",
        explanation:
          "Lesson 2: autonomous APs suit one or two APs and drift apart beyond that. Cloud suits many small sites with little IT staff and has a recurring licence, which Priya ruled out. A controller gives one place for SSIDs, automatic channel and power (RRM) and roaming for a single large site, and large networks run controllers in pairs because one controller is a single point of failure.",
      },
      {
        id: "aptype",
        kind: "single",
        lesson: 1,
        prompt: "AP-F1-03 shows only a status page and loses the settings typed into it once connected. What is it, and what does that mean?",
        options: [
          { id: "a", label: "It is a lightweight AP: it takes its configuration from the controller, so change settings on the controller." },
          { id: "b", label: "It is faulty hardware and should be returned." },
          { id: "c", label: "It is an autonomous AP that failed to save; set the settings again and save." },
          { id: "d", label: "It is in sniffer mode, which clears settings on every reboot." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a lightweight AP has almost no configuration of its own. It finds a controller, downloads its configuration and works under it, so configuring it on its own is a common mistake and its settings are replaced when it joins.",
      },
      {
        id: "join",
        kind: "multi",
        lesson: 2,
        prompt: "AP-F1-05 has an address but never joins the controller. Which fixes are needed?",
        options: [
          { id: "udp", label: "Allow UDP ports 5246 and 5247 (CAPWAP control and data) between the AP's VLAN and the controller." },
          { id: "disc", label: "Give the AP a way to discover the controller, for example DHCP option 43 or a DNS entry." },
          { id: "mon", label: "Change the AP to monitor mode." },
          { id: "v30", label: "Add VLAN 30 to the AP's switch port." },
          { id: "tcp", label: "Allow more TCP 443 traffic, because CAPWAP runs over HTTPS." },
        ],
        answer: ["udp", "disc"],
        explanation:
          "Lesson 2: an AP that is missing from show ap summary has not joined, so check DHCP, routing and UDP ports 5246 and 5247. A lightweight AP also needs a discovered controller, for example through DHCP option 43 or DNS. Lesson 1 gives CAPWAP on UDP 5246 and 5247, not TCP 443.",
      },
      {
        id: "poe",
        kind: "single",
        lesson: 1,
        prompt: "Only one radio on AP-F1-04 works. What is the cause and the fix?",
        options: [
          { id: "a", label: "The SSIDs are mapped to the wrong VLAN; renumber the VLANs." },
          { id: "b", label: "The port gives only 802.3af power (15.4 W) and the AP needs PoE+ (30 W); move it to a PoE+ capable port." },
          { id: "c", label: "The AP is in FlexConnect mode, which disables a radio; change it to local mode." },
          { id: "d", label: "The cable is over 100 m, so the second radio cannot start." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: 802.3af provides up to 15.4 W and 802.3at (PoE+) 30 W, and an AP on a port that cannot supply enough power boots but turns off a radio or runs reduced. Check with show power inline and use a port that gives the power the AP needs.",
      },
      {
        id: "ssids",
        kind: "single",
        lesson: 3,
        prompt: "Four departments each want their own Wi-Fi name. What is the best answer?",
        options: [
          { id: "a", label: "Create an SSID for each department, plus Devices and Guest, so six SSIDs on every AP." },
          { id: "b", label: "Keep three SSIDs (Staff, Devices, Guest) and use authentication and VLAN assignment, not extra names, if departments need different treatment." },
          { id: "c", label: "Use one SSID for everyone, including visitors and printers, to save airtime." },
          { id: "d", label: "Give the departments the same SSID name with different security settings." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: every SSID sends its own beacons at a low data rate and costs airtime, so three or four per AP is a sensible limit. Creating a name for every group is a common mistake; use authentication and VLAN assignment instead, and never give two SSIDs the same name with different security.",
      },
      {
        id: "vlans",
        kind: "table",
        lesson: 3,
        prompt: "Map each network in the plan to its VLAN.",
        columns: ["VLAN"],
        rows: [
          { id: "staff", label: "Staff SSID", cells: [{ id: "staff-v", column: "VLAN" }] },
          { id: "dev", label: "Devices SSID (printers and scanners)", cells: [{ id: "dev-v", column: "VLAN" }] },
          { id: "guest", label: "Guest SSID", cells: [{ id: "guest-v", column: "VLAN" }] },
          { id: "mgmt", label: "AP management addresses (no SSID)", cells: [{ id: "mgmt-v", column: "VLAN" }] },
        ],
        options: [
          { id: "v1", label: "VLAN 1" },
          { id: "v10", label: "VLAN 10" },
          { id: "v20", label: "VLAN 20" },
          { id: "v30", label: "VLAN 30" },
          { id: "v99", label: "VLAN 99" },
        ],
        answer: { "staff-v": "v10", "dev-v": "v20", "guest-v": "v30", "mgmt-v": "v99" },
        explanation:
          "Lesson 3: each SSID is mapped to its own VLAN, so staff, devices and guests are treated differently by the firewall, and the AP's own addresses live in a management VLAN. Reusing the default VLAN 1 or putting guests and staff together are the mistakes the lesson warns about.",
      },
      {
        id: "trunk",
        kind: "single",
        lesson: 3,
        prompt: "Guest phones connect to AP-F1-01's radio but get no IP address. What is the fix?",
        options: [
          { id: "a", label: "Change the native VLAN to 1." },
          { id: "b", label: "Move the Guest SSID onto VLAN 10 so it uses an allowed VLAN." },
          { id: "c", label: "Change the port to access mode in VLAN 30." },
          { id: "d", label: "Add VLAN 30 to the trunk's allowed list: switchport trunk allowed vlan 10,20,30,99." },
        ],
        answer: "d",
        explanation:
          "Lesson 3: with local switching the AP's port is an 802.1Q trunk that must carry every VLAN the AP serves. Forgetting a VLAN on the allowed list gives clients a connection to the radio but no IP address. Verify with show interfaces trunk. Guests on the staff VLAN or the default VLAN 1 are mistakes.",
      },
      {
        id: "place",
        kind: "single",
        lesson: 4,
        prompt: "What is the best starting plan for the 20 m by 30 m floor and the meeting room?",
        options: [
          { id: "a", label: "Two high-power APs in the corners of the floor, to reach everywhere." },
          { id: "b", label: "One AP in the comms room at full power, because the cables are already there." },
          { id: "c", label: "One AP per desk, for the best signal." },
          { id: "d", label: "About four to six ceiling-mounted APs across the 600 m² floor plus extra capacity for the 40-person meeting room, then walk the floor to measure and adjust." },
        ],
        answer: "d",
        explanation:
          "Lesson 4: plan for capacity as well as coverage, about one AP per 100 to 150 m² for office use, with higher density for conference rooms. Mount on the ceiling in the open, not in closets or corners, and use a survey or measurement to confirm the starting plan. Coverage that ignores capacity and high power are the mistakes.",
      },
      {
        id: "guestorder",
        kind: "order",
        lesson: 5,
        prompt: "Put the guest firewall rules for VLAN 30 in the order they must be evaluated.",
        items: [
          { id: "inet", label: "Allow 10.20.30.0/24 to any (internet)" },
          { id: "dhcp", label: "Allow 10.20.30.0/24 to the DHCP and DNS servers (UDP 67/68, UDP/TCP 53)" },
          { id: "deny", label: "Deny 10.20.30.0/24 to 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16" },
        ],
        answer: ["dhcp", "deny", "inet"],
        explanation:
          "Lesson 5: allow DHCP and DNS, then deny the private ranges, then allow the internet. The deny rule must sit above the allow-all rule, or it is never reached and guests can reach 10.20.10.5.",
      },
      {
        id: "guestset",
        kind: "multi",
        lesson: 5,
        prompt: "Which settings keep the Guest network from becoming a way into the office?",
        options: [
          { id: "vlan", label: "A separate Guest VLAN and subnet with no route to internal servers." },
          { id: "iso", label: "Client isolation, so guest devices cannot reach each other." },
          { id: "rate", label: "A rate limit per client or per SSID." },
          { id: "portal", label: "A captive portal alone, because it blocks access to internal servers." },
          { id: "dns", label: "The internal DNS server for guests, so names always resolve." },
        ],
        answer: ["vlan", "iso", "rate"],
        explanation:
          "Lesson 5: guests get their own VLAN and subnet with access lists, client isolation so devices cannot reach each other, and a rate limit so one person cannot take the internet link. A captive portal controls access and records agreement but does not isolate guests, and an internal DNS server can reveal internal names.",
      },
      {
        id: "verify",
        kind: "single",
        lesson: 5,
        prompt: "From a laptop on the Guest SSID, which test results show the guest rules work?",
        options: [
          { id: "a", label: "Test-NetConnection 10.20.10.5 -Port 445 succeeds, and example.com on port 443 fails." },
          { id: "b", label: "Test-NetConnection 10.20.10.5 -Port 445 fails, and example.com on port 443 succeeds." },
          { id: "c", label: "Both tests succeed, because guests need to reach everything." },
          { id: "d", label: "Both tests fail, because that proves guests are blocked." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: joining the guest SSID and trying an internal address and an internet address proves the rule. The internal address must fail and the internet must succeed. Test on every site where guests connect.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "cloud-networking",
    slug: "build-a-cloud-network-for-a-new-app",
    ticket: {
      id: "NET-6101",
      title: "Build a Cloud Network for a New App",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "A new customer portal launches in the cloud next month. Please design its network with the right isolation and access: address range, subnets, firewall rules, a link to the shared services network, and a check that traffic really takes the path we expect.",
      requirements: [
        "Use the address inventory, the portal design, the security group rules and the route table on this page. All names and addresses are examples.",
        "Complete all eleven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "ranges",
        title: "Address inventory (example values)",
        kind: "table",
        body:
          "Network | Range\nOffice | 10.0.0.0/16\nData center | 10.10.0.0/16\nShared services (cloud) | 10.30.0.0/16\nNew customer portal | not yet chosen",
      },
      {
        id: "design",
        title: "Portal design notes",
        kind: "note",
        body:
          "Three tiers: an internet-facing load balancer, application servers, and a PostgreSQL database (port 5432).\nThe application servers must download patches, but nobody on the internet may start a connection to them.\nThe database must have no route to the internet.\nThe portal must use two availability zones.\nThe portal must reach the shared services network, which holds the company's logging and identity systems.",
      },
      {
        id: "sg",
        title: "Security group app-sg as built (example values)",
        kind: "table",
        body:
          "Direction | Port | Source\nInbound | 8080 | 0.0.0.0/0\nInbound | 22 | 0.0.0.0/0\nOutbound | all | 0.0.0.0/0\n\nThe load balancer's target health checks (port 8080) are failing.",
      },
      {
        id: "routes",
        title: "Effective routes of an application subnet, 10.20.11.0/24 (example values)",
        kind: "table",
        body:
          "Destination | Next hop\n10.20.0.0/16 | local\n10.20.21.0/24 | None\n0.0.0.0/0 | NAT gateway\n\nThe database subnet is 10.20.21.0/24. The application servers cannot reach the database, and the security groups allow it.",
      },
    ],
    parts: [
      {
        id: "cidr",
        kind: "single",
        lesson: 1,
        prompt: "Which address range should the new portal's network use?",
        options: [
          { id: "default", label: "10.0.0.0/16, because it is the wizard's default" },
          { id: "dc", label: "10.10.0.0/20, because it is small and tidy" },
          { id: "free", label: "10.20.0.0/16, because it overlaps nothing in the inventory and leaves room to grow" },
          { id: "shared", label: "10.30.4.0/24, because the shared services network already exists" },
        ],
        answer: "free",
        explanation:
          "Lesson 1: the range cannot overlap any network you will later connect to, including the office, the data center and other cloud networks. 10.0.0.0/16 is the office, 10.10.0.0/20 is inside the data center range and 10.30.4.0/24 is inside the shared services range. Changing the range later is painful.",
      },
      {
        id: "tiers",
        kind: "table",
        lesson: 2,
        prompt: "Place each tier in the right kind of subnet.",
        columns: ["Subnet"],
        rows: [
          { id: "lb", label: "Internet-facing load balancer", cells: [{ id: "lb", column: "Subnet" }] },
          { id: "app", label: "Application servers (need patches, no inbound from the internet)", cells: [{ id: "app", column: "Subnet" }] },
          { id: "db", label: "PostgreSQL database", cells: [{ id: "db", column: "Subnet" }] },
        ],
        options: [
          { id: "public", label: "Public subnet, with a route to an internet gateway" },
          { id: "natpriv", label: "Private subnet, with a route to a NAT gateway for outbound traffic" },
          { id: "isolated", label: "Private subnet, with no route to the internet" },
        ],
        answer: { lb: "public", app: "natpriv", db: "isolated" },
        explanation:
          "Lesson 2: a public subnet has a route to an internet gateway for 0.0.0.0/0. A private subnet reaches the internet only through a NAT gateway, which allows outbound connections and their replies but nobody on the internet can start a connection in. The database needs no internet route at all.",
      },
      {
        id: "usable",
        kind: "single",
        lesson: 2,
        prompt: "How many usable addresses does a /24 subnet give in AWS or Azure?",
        options: [
          { id: "254", label: "254" },
          { id: "251", label: "251, because the provider reserves five" },
          { id: "256", label: "256" },
          { id: "250", label: "250, because the provider reserves six" },
        ],
        answer: "251",
        explanation:
          "Lesson 2: AWS and Azure reserve five addresses in every subnet, so a /24 gives 251 usable addresses, not 254.",
      },
      {
        id: "zones",
        kind: "multi",
        lesson: 2,
        prompt: "Which choices let the portal survive the loss of one availability zone? Choose all that apply.",
        options: [
          { id: "subnets", label: "A second pair of subnets in the second zone for each tier" },
          { id: "nat", label: "A NAT gateway in each zone, with each private subnet routing to the one in its own zone" },
          { id: "lbzones", label: "A load balancer that spreads over both zones" },
          { id: "onenat", label: "One NAT gateway and one balancer in zone A, since the managed services never fail" },
        ],
        answer: ["subnets", "nat", "lbzones"],
        explanation:
          "Lessons 2 and 5: put a pair of subnets in a second zone, and use a load balancer and NAT gateways in each zone. One balancer or one NAT gateway in one zone is not highly available, even if the rest is spread out.",
      },
      {
        id: "sgrules",
        kind: "table",
        lesson: 3,
        prompt: "Choose the source each tier's security group should allow in.",
        columns: ["Allowed source"],
        rows: [
          { id: "lbsg", label: "Load balancer, port 443", cells: [{ id: "lbsg", column: "Allowed source" }] },
          { id: "appsg", label: "Application servers, port 8080", cells: [{ id: "appsg", column: "Allowed source" }] },
          { id: "dbsg", label: "Database, port 5432", cells: [{ id: "dbsg", column: "Allowed source" }] },
        ],
        options: [
          { id: "any", label: "0.0.0.0/0" },
          { id: "lbref", label: "The load balancer's security group" },
          { id: "appref", label: "The application tier's security group" },
          { id: "office", label: "The office range, 10.0.0.0/16" },
        ],
        answer: { lbsg: "any", appsg: "lbref", dbsg: "appref" },
        explanation:
          "Lesson 3: open only the ports and sources a tier needs, and reference other security groups instead of addresses so the rule keeps working as instances come and go. 0.0.0.0/0 is for public web ports only, which is the load balancer's 443.",
      },
      {
        id: "ssh",
        kind: "multi",
        lesson: 3,
        prompt: "Which rules in app-sg as built need to change? Choose all that apply.",
        options: [
          { id: "ssh", label: "Inbound 22 from 0.0.0.0/0, which exposes SSH to the whole internet" },
          { id: "p8080", label: "Inbound 8080 from 0.0.0.0/0, which should come from the load balancer's security group only" },
          { id: "out", label: "Outbound all to 0.0.0.0/0, which is the default for a new group and may stay while patches are downloaded" },
        ],
        answer: ["ssh", "p8080"],
        explanation:
          "Lesson 3: do not open SSH or RDP to 0.0.0.0/0. Use a bastion, a VPN, or the provider's session-based access. Port 8080 should reference the load balancer's group. The default outbound rule is normal.",
      },
      {
        id: "health",
        kind: "single",
        lesson: 5,
        prompt: "The load balancer's health checks on port 8080 are failing and its targets receive no traffic. What is wrong?",
        options: [
          { id: "sg", label: "The checks come from the load balancer, so the application servers' security group must allow it. Check the rules for the balancer's group, not just the address range." },
          { id: "nat", label: "The NAT gateway is blocking health checks." },
          { id: "public", label: "The application servers must move into a public subnet." },
          { id: "ephemeral", label: "The health check must use a port of 22." },
        ],
        answer: "sg",
        explanation:
          "Lesson 5: targets that fail their checks stop receiving traffic, and the check must be allowed by the targets' security rules. The rule should name the balancer's security group as the source. The servers should stay in private subnets.",
      },
      {
        id: "nacl",
        kind: "single",
        lesson: 3,
        prompt:
          "A teammate adds a custom network ACL on the web subnet that allows inbound 443 but has no outbound rules for replies. Users' connections hang. Why?",
        options: [
          { id: "stateless", label: "Network ACLs are stateless. Allow the return traffic, including the high-numbered ephemeral ports clients use, or leave the default allow-all NACL." },
          { id: "stateful", label: "Network ACLs are stateful, so the replies are fine and the fault is in the DNS." },
          { id: "sg", label: "A security group is blocking replies, since security groups are stateless." },
          { id: "deny", label: "NACLs only have deny rules, so the allow rule is ignored." },
        ],
        answer: "stateless",
        explanation:
          "Lesson 3: a network ACL is stateless, with numbered allow and deny rules checked lowest first. You must allow the return traffic yourself, including ephemeral ports. Security groups are the stateful ones.",
      },
      {
        id: "peering",
        kind: "single",
        lesson: 4,
        prompt:
          "The portal network is peered with the shared services network (10.30.0.0/16), but the application servers cannot reach it. What is still missing?",
        options: [
          { id: "routes", label: "A route to 10.30.0.0/16 through the peering in each side's route table, and security rules allowing the other network's range" },
          { id: "same", label: "Nothing. A peering adds routes and security rules on its own." },
          { id: "overlap", label: "Give the portal the same range as shared services so the peering works." },
          { id: "internet", label: "Send the traffic over the internet gateway instead." },
        ],
        answer: "routes",
        explanation:
          "Lesson 4: creating a peering is not enough. You add routes on both sides, and a peering does not skip security groups, so the other network's range must be allowed explicitly. Peered networks must not overlap.",
      },
      {
        id: "mesh",
        kind: "single",
        lesson: 4,
        prompt:
          "The company expects ten cloud networks that all need to talk to each other, with central inspection. Which design fits?",
        options: [
          { id: "hub", label: "A transit hub. Peering all ten needs 45 connections, and peering is not transitive." },
          { id: "chain", label: "Peer the networks in a chain, A to B to C, because traffic passes through each one." },
          { id: "mesh", label: "A full peering mesh of 10 connections" },
          { id: "single", label: "Merge them into one network with overlapping ranges" },
        ],
        answer: "hub",
        explanation:
          "Lesson 4: n networks in a full mesh need n(n-1)/2 connections, so ten need 45, and peering is not transitive, so traffic cannot pass through a middle network. A transit hub does allow traffic between networks and gives one place to inspect it.",
      },
      {
        id: "effective",
        kind: "single",
        lesson: 6,
        prompt:
          "Using the effective routes, why can the application subnet not reach the database subnet 10.20.21.0/24, even though the security groups allow it?",
        options: [
          { id: "specific", label: "The more specific 10.20.21.0/24 route with next hop None beats the local /16 route, so the traffic is dropped. Remove or correct that route." },
          { id: "local", label: "The local route is missing, so add one for 10.20.0.0/16." },
          { id: "nat", label: "The default route goes to the NAT gateway, which wins over every other route." },
          { id: "sg", label: "The security groups must be wrong, since routes never cause drops." },
        ],
        answer: "specific",
        explanation:
          "Lesson 6: the most specific prefix wins, so the /24 beats the /16 and the default route. A next hop of None is a blackhole, so the traffic is dropped. Routing is not permission, but a missing or wrong route means the traffic never arrives, so read the effective routes before debugging security groups.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "network-access-control",
    slug: "keep-unknown-devices-off-the-network",
    ticket: {
      id: "NET-4501",
      title: "Keep Unknown Devices Off the Network",
      priority: "High",
      from: "Dana Whitfield, Head of IT Operations",
      request:
        "A contractor plugged a personal laptop into a meeting room jack last week and got a staff address. Auditors want authentication before any device connects. We have about 200 people on two floors, laptops that can do 802.1X, plus printers, phones and cameras that cannot. I am nervous about locking people out. Please review the evidence and tell me how to design and roll it out.",
      requirements: [
        "Use the evidence on this page: Dana's note, the device inventory, the pilot log and the draft port configuration.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Note from Dana",
        kind: "email",
        body:
          "Hi,\nThe auditors want every device authenticated. My plan is to enable 802.1X in closed mode on every access port on Monday morning and add an exception for anything that breaks. We have one RADIUS server at 192.0.2.10. The printers can't log in, so I was going to put them in the staff VLAN, VLAN 20, so they keep working.\nThanks,\nDana",
      },
      {
        id: "inventory",
        title: "Device inventory (from MAC tables and DHCP logs)",
        kind: "table",
        body:
          "Device type | Count | Can run 802.1X?\nCompany laptops | 170 | Yes, with a certificate\nNetwork printers | 12 | No\nDesk phones | 60 | No\nIP cameras | 14 | No\nContractor and visitor laptops | about 15 a day | No certificate\nAccess points | 9 | Not yet checked",
      },
      {
        id: "pilot",
        title: "Pilot log (IT floor, 20 ports, open mode, five days)",
        kind: "log",
        body:
          "Result of 802.1X: 31 laptops authenticated, 3 failed (certificate expired).\nMAB: 4 printers and 6 phones matched the device list; 2 phones were not in the list.\nThe laptop that failed with an expired certificate was still given a session because the port is in open mode.\nNo contractor devices seen on the IT floor.",
      },
      {
        id: "config",
        title: "Draft port configuration",
        kind: "log",
        body:
          "interface range GigabitEthernet1/0/1 - 48\n switchport mode access\n switchport access vlan 20\n authentication port-control auto\n dot1x pae authenticator\n! no mab, no authentication open, no guest handling",
      },
    ],
    parts: [
      {
        id: "roles",
        kind: "table",
        lesson: 1,
        prompt: "Name the role each part plays in the design.",
        columns: ["Role"],
        rows: [
          { id: "laptop", label: "A company laptop asking for access", cells: [{ id: "laptop", column: "Role" }] },
          { id: "switch", label: "The access switch the jack is wired to", cells: [{ id: "switch", column: "Role" }] },
          { id: "radius", label: "The RADIUS server at 192.0.2.10", cells: [{ id: "radius", column: "Role" }] },
        ],
        options: [
          { id: "supp", label: "Supplicant" },
          { id: "auth", label: "Authenticator" },
          { id: "server", label: "Authentication server" },
          { id: "ca", label: "Certificate authority" },
        ],
        answer: { laptop: "supp", switch: "auth", radius: "server" },
        explanation:
          "Lesson 1: the supplicant asks for access, the authenticator (the switch or access point) enforces the decision, and the authentication server, usually RADIUS, holds the policy. The switch does not decide alone.",
      },
      {
        id: "method",
        kind: "single",
        lesson: 2,
        prompt: "For the 170 company laptops, which authentication method best fits the auditors' requirement?",
        options: [
          { id: "a", label: "802.1X with EAP-TLS, using a certificate on the laptop and one on the server" },
          { id: "b", label: "MAC authentication bypass, because every laptop has a MAC address" },
          { id: "c", label: "A shared password printed on the meeting room wall" },
          { id: "d", label: "Leave the ports open and rely on the firewall" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: EAP-TLS uses certificates on both sides and is the strongest and most common choice for company devices. Lesson 3: MAB only proves that a device used a known address, which is easy to copy.",
      },
      {
        id: "mab",
        kind: "multi",
        lesson: 3,
        prompt: "Dana wants to put the printers in the staff VLAN so they keep working. Which statements about the right design are true? Pick all that apply.",
        options: [
          { id: "fallback", label: "Printers, phones and cameras use MAB as a fallback after 802.1X times out" },
          { id: "vlan", label: "MAB devices go in their own VLAN, or get an access list that allows only what they need, such as the print server" },
          { id: "list", label: "The RADIUS server checks each MAC address against a maintained device list, not any address" },
          { id: "staff", label: "Putting MAB devices in the staff VLAN is fine because they are all company-owned" },
          { id: "proof", label: "A MAB success proves the device is the printer it claims to be" },
        ],
        answer: ["fallback", "vlan", "list"],
        explanation:
          "Lesson 3: MAB is a fallback for devices without a supplicant, and it is weaker than 802.1X because a MAC address can be spoofed. So limit what those devices reach, keep the device list current, and never treat MAB as proof of identity.",
      },
      {
        id: "posture",
        kind: "single",
        lesson: 4,
        prompt: "A laptop authenticates with a valid certificate but its operating system is three months behind on updates. What is the best policy outcome?",
        options: [
          { id: "a", label: "Place it in a remediation VLAN that reaches only the update servers, then move it to the staff VLAN after it reports compliant" },
          { id: "b", label: "Block the port completely and ask the user to call the help desk" },
          { id: "c", label: "Give it full staff access because its certificate is valid" },
          { id: "d", label: "Place it in the remediation VLAN with access to the file servers so it can keep working" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a non-compliant device can be moved to a remediation VLAN where it can reach only the update servers, so it can fix itself. A remediation VLAN that reaches too much becomes a back door, and one that reaches nothing leaves users stuck.",
      },
      {
        id: "plan",
        kind: "order",
        lesson: 5,
        prompt: "Put the rollout into the order Dana should follow, instead of closed mode everywhere on Monday.",
        items: [
          { id: "closed", label: "Switch the pilot floor to closed mode, one area at a time, with a tested rollback" },
          { id: "second", label: "Repeat in open mode on the second floor and fix the failures it shows" },
          { id: "inv", label: "Inventory the devices and split them into 802.1X laptops and MAB devices" },
          { id: "radius", label: "Add a second RADIUS server and test failover during a quiet hour" },
          { id: "open", label: "Enable 802.1X and MAB in open mode on the IT floor and read the logs daily" },
        ],
        answer: ["inv", "open", "radius", "second", "closed"],
        explanation:
          "Lesson 5: start with visibility, then open mode on one area, then make the server resilient, expand in open mode, and move to closed mode one area at a time. Closed mode everywhere on the first day is the mistake the lesson warns about.",
      },
      {
        id: "vlan",
        kind: "single",
        lesson: 6,
        prompt: "After the pilot, the RADIUS server returns VLAN 30 for the printers, but the printers get no address. The access switch has VLANs 20 and 99 only. What is the most likely cause?",
        options: [
          { id: "a", label: "VLAN 30 does not exist on the access switch, so the dynamic assignment cannot be applied" },
          { id: "b", label: "The printers need a new MAC address" },
          { id: "c", label: "802.1X cannot place a device in any VLAN other than the one configured on the port" },
          { id: "d", label: "RADIUS accounting is switched off" },
        ],
        answer: "a",
        explanation:
          "Lesson 6: the VLAN the server returns must exist on the switch, otherwise authorization fails or the port falls back to a default. Check with show authentication sessions interface and compare it with the policy that matched.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "quality-of-service",
    slug: "fix-choppy-voice-calls",
    ticket: {
      id: "NET-5401",
      title: "Fix Choppy Voice Calls",
      priority: "High",
      from: "Dana Ortiz, Branch Manager",
      request:
        "Calls from our branch break up every afternoon when the nightly-backup upload is started early. Customers hear gaps and robot voices. Our internet is 'up' and the speed test looks fine. Please work out what is wrong and plan a fix that protects calls without buying a bigger line.",
      requirements: [
        "Use the evidence on this page: Dana's note, the traffic table, the router counters and the provider notes.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Note from Dana",
        kind: "email",
        body:
          "Hi,\nCalls are fine in the morning. Around 2 pm the head office backup starts uploading and calls fall apart until it finishes. IT suggested a faster line, but the quote is double. Can you fix it another way?\nThanks,\nDana",
      },
      {
        id: "traffic",
        title: "Traffic at the branch",
        kind: "table",
        body:
          "Traffic | Marking seen at the router | Notes\nIP phone voice | DSCP 46 (EF) | Managed phones\nPhone signaling | DSCP 24 (CS3) | Managed phones\nOffice applications | DSCP 0 | Cloud accounting and email\nBackup upload | DSCP 0 | Started from a file server, no marking\nStaff laptops | Various, some set to 46 | Behind the phones' PC ports",
      },
      {
        id: "counters",
        title: "WAN router counters at 2:20 pm",
        kind: "log",
        body:
          "GigabitEthernet0/0/1 (handoff port, 1 Gbps), service-policy output: none\nOutput queue: 38/40, output drops: 61204\nWAN service contracted by the provider: 100 Mbps\nOutbound rate in the last 5 minutes: 98 Mbps average, bursts to port speed",
      },
      {
        id: "provider",
        title: "Provider notes",
        kind: "note",
        body:
          "The provider sells three classes on this service: real-time, business and best effort. Real-time takes EF and AF41. Business takes CS3 and AF21. Everything else is best effort. Traffic above the contracted rate is dropped at the provider edge.",
      },
    ],
    parts: [
      {
        id: "cause",
        kind: "single",
        lesson: 1,
        prompt: "What is the underlying problem?",
        options: [
          { id: "a", label: "Congestion at the WAN edge: the backup fills the link and voice waits in the same queue with no policy" },
          { id: "b", label: "A faulty cable, because the interface shows output drops" },
          { id: "c", label: "The speed test is wrong, so the line is slower than the contract" },
          { id: "d", label: "The IP phones are set to the wrong codec" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: QoS matters only when a queue builds up. Output drops at a busy hour with no policy on the interface are evidence of congestion, not a fault, and voice cannot wait behind a bulk transfer.",
      },
      {
        id: "classes",
        kind: "table",
        lesson: 2,
        prompt: "Choose the DSCP marking each class should carry in the policy.",
        columns: ["DSCP"],
        rows: [
          { id: "voice", label: "Voice media", cells: [{ id: "voice", column: "DSCP" }] },
          { id: "signaling", label: "Call signaling", cells: [{ id: "signaling", column: "DSCP" }] },
          { id: "data", label: "Office applications", cells: [{ id: "data", column: "DSCP" }] },
          { id: "backup", label: "Backup upload", cells: [{ id: "backup", column: "DSCP" }] },
        ],
        options: [
          { id: "ef", label: "EF (46)" },
          { id: "cs3", label: "CS3 (24)" },
          { id: "af21", label: "AF21 (18)" },
          { id: "cs1", label: "CS1 (8), low priority" },
          { id: "af41", label: "AF41 (34)" },
        ],
        answer: { voice: "ef", signaling: "cs3", data: "af21", backup: "cs1" },
        explanation:
          "Lessons 2 and 5: EF for voice media, CS3 for signaling, AF21 for transactional business data, and a low-priority class such as CS1 for backups, so the provider's classes can be matched on it.",
      },
      {
        id: "trust",
        kind: "single",
        lesson: 2,
        prompt: "Some staff laptops mark their own traffic as 46. Where should the trust boundary be, and what should happen?",
        options: [
          { id: "a", label: "On the switch port where the phone connects: trust the managed phone's marking and re-mark or ignore what the laptop behind it sends" },
          { id: "b", label: "Trust every device, because users know their own traffic best" },
          { id: "c", label: "Only on the provider's router, after the traffic has left the site" },
          { id: "d", label: "Nowhere; DSCP values are always honoured as sent" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: trust markings only from sources you control, such as managed phones. Without a boundary anyone could promote their own traffic and crowd out the real voice.",
      },
      {
        id: "shape",
        kind: "single",
        lesson: 4,
        prompt: "The handoff port runs at 1 Gbps but the contract is 100 Mbps. How should the queuing policy be applied on the WAN router?",
        options: [
          { id: "a", label: "Shape outbound traffic to 100 Mbps and apply the queuing policy beneath the shaper, so the queue builds in your router" },
          { id: "b", label: "Shape to 1 Gbps, the port speed" },
          { id: "c", label: "Police voice at 100 Mbps and shape nothing else" },
          { id: "d", label: "Apply the policy inbound on the handoff interface" },
        ],
        answer: "a",
        explanation:
          "Lessons 4 and 6: shaping to the port speed leaves the provider to drop the excess with no regard for your classes. Shape to the contracted rate with the queuing policy as a child, and apply it outbound, since queuing acts on traffic leaving the interface.",
      },
      {
        id: "queue",
        kind: "table",
        lesson: 3,
        prompt: "Choose the queuing treatment for each class in the child policy.",
        columns: ["Treatment"],
        rows: [
          { id: "voice", label: "Voice (EF)", cells: [{ id: "voice", column: "Treatment" }] },
          { id: "signaling", label: "Signaling (CS3)", cells: [{ id: "signaling", column: "Treatment" }] },
          { id: "data", label: "Office applications (AF21)", cells: [{ id: "data", column: "Treatment" }] },
          { id: "backup", label: "Backup (CS1)", cells: [{ id: "backup", column: "Treatment" }] },
        ],
        options: [
          { id: "priority", label: "Priority queue, limited to a share of the link" },
          { id: "bw-small", label: "Guaranteed small bandwidth share" },
          { id: "bw-big", label: "Guaranteed larger bandwidth share" },
          { id: "low", label: "Low-priority class, capped while others need the link" },
          { id: "drop", label: "Drop all of it" },
        ],
        answer: { voice: "priority", signaling: "bw-small", data: "bw-big", backup: "low" },
        explanation:
          "Lesson 3: voice goes in the strict priority queue (LLQ), limited to a share so it cannot starve the rest; other classes get guaranteed shares, and bulk traffic gets what is left. Dropping the backup would solve nothing, since it must still finish.",
      },
      {
        id: "verify",
        kind: "order",
        lesson: 6,
        prompt: "Put these checks in a sensible order to prove the design works end to end.",
        items: [
          { id: "call", label: "Run a test call during a large transfer and compare with the baseline" },
          { id: "baseline", label: "Record baseline delay, jitter, loss and per-class counters before the change" },
          { id: "capture", label: "Capture packets at the far site and confirm voice still arrives as EF" },
          { id: "provider", label: "Confirm the provider's class definitions and DSCP mapping in the contract" },
        ],
        answer: ["baseline", "provider", "capture", "call"],
        explanation:
          "Lessons 5 and 6: measure a baseline first, confirm the provider's mapping, check that markings survive to the far site, and only then judge the result with a test call under load.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "infrastructure-as-code-and-apis",
    slug: "manage-switch-configs-as-code",
    ticket: {
      id: "NET-7301",
      title: "Manage Switch Configs as Code",
      priority: "High",
      from: "Dana Whitfield, Infrastructure Manager",
      request:
        "Last Friday's outage came from one access switch with a different NTP setting from its neighbours. Somebody fixed it by hand at 2 a.m. and nobody wrote it down. I want switch configuration kept in Git and pushed with Ansible, with checks before and after every change. Please review the evidence, then show you can run the process safely.",
      requirements: [
        "Use the evidence on this page: Dana's note, the Ansible dry run, the RESTCONF request and the repository file list.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Friday's outage\n\nHi,\nSW-A2 had been given a different NTP server by hand during the outage, and the standard in our repository still says 192.0.2.124 for every access switch. Nobody reviewed the manual change. I would like a process where the repository is the truth, changes are reviewed, and a failed change is easy to undo.\n\nWe use Cisco IOS XE access switches (sw-a1, sw-a2) with SSH, plus RESTCONF on a few of them. Dana",
      },
      {
        id: "dryrun",
        title: "Ansible dry run: ansible-playbook -i inventory.yml ntp.yml --check --diff",
        kind: "log",
        body:
          "PLAY [Standard NTP settings] ***\n\nTASK [Configure NTP servers] ***\nok: [sw-a1]\nchanged: [sw-a2]\n--- before\n+++ after\n@@ -1,2 +1,2 @@\n ntp server 192.0.2.123\n-ntp server 192.0.2.77\n+ntp server 192.0.2.124\n\nPLAY RECAP ***\nsw-a1 : ok=1 changed=0\nsw-a2 : ok=1 changed=1",
      },
      {
        id: "restconf",
        title: "RESTCONF request drafted by a colleague",
        kind: "log",
        body:
          "curl -s -X PUT -u \"$USER:$PASS\" \\\n  -H \"Content-Type: application/json\" \\\n  -d '{\"interface\": {\"name\": \"GigabitEthernet1\", \"description\": \"Uplink to CORE-1\"}}' \\\n  https://192.0.2.10/restconf/data/ietf-interfaces:interfaces/interface=GigabitEthernet1\n\nGoal: change only the description of GigabitEthernet1.",
      },
      {
        id: "files",
        title: "Files in the proposed repository",
        kind: "table",
        body:
          "File | Contents\ninventory.yml | Hostnames and 192.0.2.x management addresses of the switches\nntp.yml | The playbook shown above\ngroup_vars/switches.yml | The standard NTP servers\nvault-password.txt | The Ansible Vault password in plain text\nbackups/sw-a1.cfg | A saved running configuration including enable secret and SNMP community",
      },
    ],
    parts: [
      {
        id: "drift",
        kind: "single",
        lesson: 5,
        prompt: "What does the dry run show about sw-a2?",
        options: [
          { id: "a", label: "Configuration drift: sw-a2 has an NTP server that is not in the intended state, and Ansible would correct it." },
          { id: "b", label: "A syntax error in the playbook, because the task shows a change" },
          { id: "c", label: "Nothing at all, because --check never reports differences" },
          { id: "d", label: "That the switch is down and unreachable" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: drift is the difference between the intended state in the repository and the actual state read from the device. Check mode with --diff shows it without changing anything: sw-a1 matches, sw-a2 does not.",
      },
      {
        id: "idempotent",
        kind: "single",
        lesson: 3,
        prompt: "After the real run corrects sw-a2, the playbook is run a second time. What should a well-behaved module report?",
        options: [
          { id: "a", label: "changed on both switches, because the task always rewrites the lines" },
          { id: "b", label: "ok with no change on both switches, because the result is already what the task describes" },
          { id: "c", label: "A failure, because the configuration already exists" },
          { id: "d", label: "changed on sw-a1 only" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: modules aim to be idempotent, so the same task run twice leaves the same result and the second run reports no change. Raw command modules are not always idempotent, so check what each module does.",
      },
      {
        id: "secrets",
        kind: "multi",
        lesson: 4,
        prompt: "Which files in the proposed repository must not be committed as they are? Choose all that apply.",
        options: [
          { id: "vault", label: "vault-password.txt, the Ansible Vault password in plain text" },
          { id: "backup", label: "backups/sw-a1.cfg, with the enable secret and SNMP community still in it" },
          { id: "inventory", label: "inventory.yml, which lists hostnames and management addresses" },
          { id: "playbook", label: "ntp.yml, the playbook of tasks" },
        ],
        answer: ["vault", "backup"],
        explanation:
          "Lesson 4: keep playbooks, templates and inventory in the repository, and keep configuration backups only with secrets removed. A secret that is committed stays in the history, so it would have to be changed. Lesson 3: use Ansible Vault or a secrets store, never a plain-text password.",
      },
      {
        id: "method",
        kind: "table",
        lesson: 6,
        prompt: "Match each RESTCONF method to what it does to the target resource.",
        columns: ["What it does"],
        rows: [
          { id: "get", label: "GET", cells: [{ id: "get", column: "What it does" }] },
          { id: "put", label: "PUT", cells: [{ id: "put", column: "What it does" }] },
          { id: "patch", label: "PATCH", cells: [{ id: "patch", column: "What it does" }] },
          { id: "delete", label: "DELETE", cells: [{ id: "delete", column: "What it does" }] },
        ],
        options: [
          { id: "read", label: "Reads the data without changing it" },
          { id: "replace", label: "Replaces the target resource, so fields left out can be removed" },
          { id: "merge", label: "Merges the supplied fields into the resource" },
          { id: "remove", label: "Removes the resource" },
        ],
        answer: { get: "read", put: "replace", patch: "merge", delete: "remove" },
        explanation:
          "Lesson 6: GET reads, PUT replaces, PATCH merges only what you send, and DELETE removes. Choosing between replace and merge is how a change either touches one field or wipes the others.",
      },
      {
        id: "request",
        kind: "single",
        lesson: 6,
        prompt:
          "The drafted request should change only the description of GigabitEthernet1. What is wrong with it, and what is the right fix?",
        options: [
          { id: "a", label: "It uses PUT and plain application/json with no module prefix. Use PATCH, application/yang-data+json and the body key ietf-interfaces:interface." },
          { id: "b", label: "Nothing is wrong, because PUT is the safe way to change one field" },
          { id: "c", label: "It should use DELETE first and then POST, because the description cannot be changed in place" },
          { id: "d", label: "It should be sent over plain HTTP so the content type is not checked" },
        ],
        answer: "a",
        explanation:
          "Lesson 6: PUT replaces the target and can remove settings that were left out, PATCH merges only the fields you send. RESTCONF needs the application/yang-data+json content type (plain application/json can give a 415 error) and the module prefix in the body, such as ietf-interfaces:interface.",
      },
      {
        id: "codes",
        kind: "table",
        lesson: 6,
        prompt: "Match each RESTCONF reply to what it tells you.",
        columns: ["Meaning"],
        rows: [
          { id: "r204", label: "204 No Content", cells: [{ id: "r204", column: "Meaning" }] },
          { id: "r401", label: "401", cells: [{ id: "r401", column: "Meaning" }] },
          { id: "r404", label: "404", cells: [{ id: "r404", column: "Meaning" }] },
          { id: "r409", label: "409", cells: [{ id: "r409", column: "Meaning" }] },
        ],
        options: [
          { id: "ok", label: "The change was accepted and there is nothing to send back" },
          { id: "auth", label: "Authentication failed" },
          { id: "path", label: "The path does not exist on the device" },
          { id: "conflict", label: "The request conflicts with the current state" },
        ],
        answer: { r204: "ok", r401: "auth", r404: "path", r409: "conflict" },
        explanation:
          "Lesson 6: 200 and 204 mean success, 401 means authentication failed, 404 means the path does not exist and 409 means a conflict with current state. Lesson 1: never ignore the status code and assume the change worked.",
      },
      {
        id: "flow",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps for changing the NTP standard on all access switches in a sensible order.",
        items: [
          { id: "deploy", label: "Deploy to one or two switches first, then the rest, with a person approving the production step" },
          { id: "branch", label: "Create a branch and edit group_vars/switches.yml with a clear commit message" },
          { id: "verify", label: "Run the post-change check, such as show ntp status, and compare with what you expected" },
          { id: "review", label: "Open a pull request so a colleague reviews it and the automatic checks run" },
          { id: "dryrun", label: "Run the playbook in check mode with --diff and read what would change" },
        ],
        answer: ["branch", "review", "dryrun", "deploy", "verify"],
        explanation:
          "Lessons 3 to 5: make the change on a branch, have it reviewed with automatic checks, preview it with --check --diff, deploy to a few devices with a way back, and then validate the result on the devices. The repository stays the source of truth.",
      },
      {
        id: "after",
        kind: "single",
        lesson: 5,
        prompt: "Three weeks later the scheduled drift check reports that sw-a3 differs from the repository. What is the right response?",
        options: [
          { id: "a", label: "Decide which side is wrong: correct the device, or, if the manual change was right, update the code through a reviewed change. Never ignore the difference." },
          { id: "b", label: "Turn the scheduled check off, because it is noisy" },
          { id: "c", label: "Always overwrite the device without asking, because the repository is never wrong" },
          { id: "d", label: "Always copy the device's configuration over the repository, because the device is the live truth" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: alert on drift, then decide. Either the device is wrong and gets corrected, or the code is wrong and gets updated. Engineers who keep changing devices by hand make the repository wrong, so the check has to keep running.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "load-balancing",
    slug: "keep-a-web-app-up-during-traffic-spikes",
    ticket: {
      id: "NET-5701",
      title: "Keep a Web App Up During Traffic Spikes",
      priority: "High",
      from: "Priya Nair, E-commerce Manager",
      request:
        "The company website goes down every time we run a sale. It runs on one server today. We have two more servers ready, one of them newer and stronger. I want sales to stay up, patching to stop causing downtime, and customers' baskets not to vanish. Please design the load balancing and tell me what to verify.",
      requirements: [
        "Use the evidence on this page: Priya's note, the servers, the sale-night log and the app notes.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Note from Priya",
        kind: "email",
        body:
          "Hi,\nLast sale the site fell over within ten minutes and stayed down. We bought two more servers. The site takes payments, so security matters. Marketing wants the next sale in three weeks.\nThanks,\nPriya",
      },
      {
        id: "servers",
        title: "Servers",
        kind: "table",
        body:
          "Server | Address | Capacity | Notes\nweb1 | 10.0.50.11 | 4 cores | existing\nweb2 | 10.0.50.12 | 4 cores | new\nweb3 | 10.0.50.13 | 8 cores | new, stronger\nVIP planned | 10.0.50.10 | | www.example.com will point here",
      },
      {
        id: "log",
        title: "Sale-night log",
        kind: "log",
        body:
          "20:02 web1 CPU 100%, requests queue\n20:09 web1 process crashed, port 443 still open for 40 s, then closed\n20:10 site unreachable\nTest from the lab: curl -s -o /dev/null -w \"%{http_code}\" http://10.0.50.11/health prints 503 while the database is down, even though port 80 accepts connections.",
      },
      {
        id: "app",
        title: "App notes from the developers",
        kind: "note",
        body:
          "The basket is stored in memory on the server that created it. Checkout requests vary a lot in length, from 50 ms to 20 s. The certificate for www.example.com must be managed in one place. Developers want the real client address in their logs. The internal network is shared with other teams.",
      },
    ],
    parts: [
      {
        id: "design",
        kind: "single",
        lesson: 1,
        prompt: "What is the basic fix for the sale-night outage?",
        options: [
          { id: "a", label: "Put a load balancer with a VIP in front of a pool of the three web servers, and point www.example.com at the VIP" },
          { id: "b", label: "Point www.example.com at web3 only, because it is the strongest" },
          { id: "c", label: "Give each customer a different server address to type in" },
          { id: "d", label: "Buy a bigger single server and keep one address" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: clients connect to one VIP and the balancer spreads requests over the pool, removing both the capacity limit and the single point of failure of one server. To add capacity later, add servers to the pool.",
      },
      {
        id: "method",
        kind: "table",
        lesson: 2,
        prompt: "Choose the balancing feature that fits each need.",
        columns: ["Feature"],
        rows: [
          { id: "strong", label: "web3 has twice the cores of the other two", cells: [{ id: "strong", column: "Feature" }] },
          { id: "uneven", label: "Checkout requests last anywhere from 50 ms to 20 s", cells: [{ id: "uneven", column: "Feature" }] },
          { id: "basket", label: "The basket lives in the memory of one server", cells: [{ id: "basket", column: "Feature" }] },
          { id: "paths", label: "Requests for /api should go to a separate pool", cells: [{ id: "paths", column: "Feature" }] },
        ],
        options: [
          { id: "weight", label: "Weighted distribution" },
          { id: "least", label: "Least connections" },
          { id: "persist", label: "Persistence (sticky sessions)" },
          { id: "l7", label: "Layer 7 routing by URL path" },
          { id: "rr", label: "Plain round robin" },
        ],
        answer: { strong: "weight", uneven: "least", basket: "persist", paths: "l7" },
        explanation:
          "Lesson 2: a weight gives a stronger server a larger share, least connections suits requests of different lengths, persistence keeps a client on the server that holds its session, and a layer 7 balancer can route by URL path.",
      },
      {
        id: "health",
        kind: "single",
        lesson: 3,
        prompt: "In the lab, web1's port 80 accepts connections but /health returns 503. Which health check should the pool use, and why?",
        options: [
          { id: "a", label: "An HTTP check on /health with failure and success thresholds, because a TCP connect only proves the port is open, not that the application works" },
          { id: "b", label: "A TCP connect on port 80, because it is the fastest" },
          { id: "c", label: "No health check, since the balancer can tell when a server is down" },
          { id: "d", label: "A ping check, because an answering host is a healthy application" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a TCP connect would keep sending customers to a server whose application is failing. An HTTP check on a path such as /health proves the application answers, and thresholds avoid flapping on one lost probe.",
      },
      {
        id: "tls",
        kind: "multi",
        lesson: 4,
        prompt: "The site takes payments and the internal network is shared. Which choices fit the TLS design? Pick all that apply.",
        options: [
          { id: "term", label: "Terminate TLS on the balancer so the certificate is managed in one place" },
          { id: "reenc", label: "Re-encrypt to the servers (bridging), because plain HTTP on a shared internal network is exposed" },
          { id: "xff", label: "Pass the real client address in a header such as X-Forwarded-For for the developers' logs" },
          { id: "plain", label: "Send plain HTTP to the servers, because the internal network is always safe" },
          { id: "pass", label: "Use passthrough, which still lets the balancer route by URL path" },
        ],
        answer: ["term", "reenc", "xff"],
        explanation:
          "Lesson 4: termination centralises the certificate, bridging keeps traffic encrypted between devices, and after termination servers see only the balancer's address unless it passes X-Forwarded-For. Passthrough cannot read the request, so it cannot route by path.",
      },
      {
        id: "patch",
        kind: "order",
        lesson: 3,
        prompt: "Put the steps to patch one web server without dropping customers in the order you would do them.",
        items: [
          { id: "return", label: "Return the server to the pool once its health check passes" },
          { id: "patch", label: "Patch and restart the server" },
          { id: "wait", label: "Wait for the existing connections to finish" },
          { id: "drain", label: "Start draining it, so new connections go to the other servers" },
          { id: "verify", label: "Check that /health returns 200 on the patched server" },
        ],
        answer: ["drain", "wait", "patch", "verify", "return"],
        explanation:
          "Lesson 3: connection draining lets existing sessions finish while new ones go elsewhere, so the server is only patched when idle, and it should rejoin the pool only after a passing health check.",
      },
      {
        id: "ha",
        kind: "single",
        lesson: 5,
        prompt: "With one balancer in front of the pool, what is still a single point of failure and how do you remove it?",
        options: [
          { id: "a", label: "The balancer itself: deploy an active-standby pair sharing the VIP, with synced configuration, heartbeats and a second heartbeat path to avoid split brain" },
          { id: "b", label: "Nothing, because a load balancer cannot fail" },
          { id: "c", label: "The pool; add a third balancer with a different VIP and give customers the address" },
          { id: "d", label: "The VIP; replace it with the address of web1" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: if the only balancer fails, everything behind it is unreachable. A pair shares the VIP, the standby takes over when heartbeats stop, and a second heartbeat path prevents both units claiming the VIP.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "data-center-interconnect-and-resiliency",
    slug: "test-the-disaster-recovery-network-failover",
    ticket: {
      id: "NET-6001",
      title: "Prove the Network Survives the Loss of the Primary Data Center",
      priority: "High",
      from: "Marcus Webb, Chief Information Officer",
      request:
        "The board asked for evidence that the company keeps running if the Dallas data center is lost. We have a second site in Denver. I want a failover test planned and run, and a list of what broke. Here is what we know about the setup. Tell me what the test must cover and how to run it safely.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the design summary, the last test log and the business targets.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Note from Marcus",
        kind: "email",
        body:
          "Hi,\nThe sites are linked and the servers are copied to Denver. Nobody has ever tested a failover. Sales is nervous about downtime and Finance wants it done this month. Can we just switch Dallas off on a Saturday and see?\nThanks,\nMarcus",
      },
      {
        id: "design",
        title: "Design summary",
        kind: "table",
        body:
          "Item | Dallas (primary) | Denver (standby)\nPublic prefix 203.0.113.0/24 | Advertised with BGP, local preference 200 | Advertised with BGP, local preference 100\nBFD | Not enabled | Not enabled\nDNS for shop.example.com | TTL 86400 (1 day) | Same record\nDirectory, NTP, certificate services | Running | Not deployed\nVLAN 40 (app servers) | Stretched to Denver | Stretched to Denver\nData replication | Asynchronous to Denver every 15 minutes | \nDCI | One leased circuit via one provider | Same circuit",
      },
      {
        id: "last",
        title: "Last unplanned outage (summary)",
        kind: "log",
        body:
          "A fibre cut took the single DCI circuit down. BGP took about 90 seconds to notice. Two hours later users still could not log in at Denver because the directory servers existed only in Dallas. Existing sessions on the firewalls dropped.",
      },
      {
        id: "targets",
        title: "Business targets",
        kind: "note",
        body:
          "Shop and payments: RTO 30 minutes, RPO 15 minutes. Internal reporting: RTO 8 hours, RPO 24 hours.",
      },
    ],
    parts: [
      {
        id: "gaps",
        kind: "multi",
        lesson: 4,
        prompt: "Which findings from the evidence would stop the failover from meeting the shop's targets? Pick all that apply.",
        options: [
          { id: "dir", label: "Directory, NTP and certificate services exist only in Dallas, so Denver cannot authenticate users" },
          { id: "bfd", label: "BFD is not enabled, so BGP takes about 90 seconds to notice a dead neighbour" },
          { id: "ttl", label: "A one-day DNS TTL means clients keep the old answer long after a change" },
          { id: "single", label: "One circuit through one provider is one failure, so a single cut separates the sites" },
          { id: "rpo", label: "Replication every 15 minutes is fine, so it is not a finding for the shop's 15-minute RPO" },
        ],
        answer: ["dir", "bfd", "ttl", "single"],
        explanation:
          "Lessons 2 and 4: dependencies must exist at the surviving site, BFD speeds up failure detection, DNS failover is only as fast as the TTL, and two circuits that share a path or provider are one failure. Asynchronous replication every 15 minutes can lose up to the full interval, so it only just matches the stated RPO and leaves no margin, but it is not what stops failover.",
      },
      {
        id: "steer",
        kind: "single",
        lesson: 4,
        prompt: "Both sites advertise the shop's prefix by BGP. How does traffic move to Denver when Dallas is lost?",
        options: [
          { id: "a", label: "Dallas's advertisement disappears and traffic follows the remaining route from Denver, whose lower local preference only matters while both exist" },
          { id: "b", label: "Denver must be reconfigured by hand with a higher local preference first" },
          { id: "c", label: "Traffic never moves automatically, since BGP cannot withdraw routes" },
          { id: "d", label: "The firewall connection tables move traffic" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: with both sites advertising a prefix, traffic goes to the preferred one. When that site fails its advertisement is withdrawn and traffic moves to the other.",
      },
      {
        id: "l2",
        kind: "single",
        lesson: 3,
        prompt: "VLAN 40 is stretched between the sites. What is the main risk, and what do you recommend?",
        options: [
          { id: "a", label: "A loop or broadcast storm in one site can affect the other because they share a failure domain; use routed Layer 3 with per-site subnets and fail over by DNS or a load balancer, or stretch only the VLANs that truly need it" },
          { id: "b", label: "No risk, because stretched VLANs are isolated by the DCI" },
          { id: "c", label: "Stretching improves resilience, so stretch every VLAN" },
          { id: "d", label: "The risk is only that the VLAN number is too low" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: stretching Layer 2 carries BUM traffic across the DCI and joins the sites' failure domains. Prefer routed Layer 3 between sites, and if you must stretch, do it narrowly.",
      },
      {
        id: "scope",
        kind: "single",
        lesson: 5,
        prompt: "Marcus asks if you can switch off Dallas on a Saturday and see. What should the first test be?",
        options: [
          { id: "a", label: "Agree a measurable scope and approval first, capture a baseline, and start with a small, reversible test such as shutting a BGP session or the DCI interface, with a rollback point" },
          { id: "b", label: "Pull the power on the whole Dallas site, because that is the most realistic" },
          { id: "c", label: "Test with no announcement so the team's reactions are honest" },
          { id: "d", label: "Skip the test and trust the design diagram" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a real failover test can cause an outage, so agree scope, approval and a window, capture the baseline, simulate the failure the way it really happens and start small. A whole-site power loss needs far more preparation.",
      },
      {
        id: "run",
        kind: "order",
        lesson: 5,
        prompt: "Put the test steps in order.",
        items: [
          { id: "fail", label: "Trigger the failure and note the start time" },
          { id: "time", label: "Time when monitoring noticed, when traffic moved and when the shop worked" },
          { id: "baseline", label: "Capture the baseline: routes, BGP neighbours, DNS answers and key metrics" },
          { id: "check", label: "Test the shop from outside the site as a user, not from a dashboard inside" },
          { id: "write", label: "Roll back, then write up what worked, what failed, and actions with owners and dates" },
          { id: "approve", label: "Get approval, a window and a rollback point agreed with the people affected" },
        ],
        answer: ["approve", "baseline", "fail", "time", "check", "write"],
        explanation:
          "Lesson 5: approval and a window come first, then the baseline, then the failure with timing, a user-side check, and finally the write-up with actions. Repeat the test after the fixes.",
      },
      {
        id: "pass",
        kind: "multi",
        lesson: 5,
        prompt: "After the test, which results should count as a pass for the shop? Pick all that apply.",
        options: [
          { id: "app", label: "Users reach the shop at Denver and complete a checkout end to end" },
          { id: "rto", label: "The measured recovery time is within the 30-minute RTO, with detection and failover times recorded" },
          { id: "rpo", label: "The data at Denver is no older than the 15-minute RPO" },
          { id: "routes", label: "The routes moved, so it passes whatever the application does" },
          { id: "quiet", label: "The test ran only at a quiet time, so no one needs to check under load" },
        ],
        answer: ["app", "rto", "rpo"],
        explanation:
          "Lessons 1 and 5: judge the result against the business RTO and RPO and check the application from the user's side. Moved routes alone are not a pass, and a quiet-period-only test misses what happens under load.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "the-senior-network-engineer",
    slug: "write-the-design-review-for-a-core-refresh",
    ticket: {
      id: "NET-7601",
      title: "Write the Design Review for the Core Refresh",
      priority: "High",
      from: "Hannah Brooks, Head of IT",
      request:
        "Our two headquarters core switches reach end of support next year, and leadership wants a recommendation at the next planning meeting. Two vendors have answered our request for proposals. Please review the evidence and build the pieces of the design review: how the vendors score, what the real cost includes, what the decision record says and how the refresh is planned.",
      requirements: [
        "Use the evidence on this page: Hannah's note, the weighted scoring table, the quote summary and the hardware inventory.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Hannah's note",
        kind: "email",
        body:
          "Subject: Core switch recommendation\n\nHi,\nLeadership meets in six weeks. They will read the summary and the cost, and Imran's team will read the detail. I want to see the options we rejected and what we have not yet verified, not only the winner. We also have a junior engineer, Leo, who is writing his first change review for the migration. Hannah",
      },
      {
        id: "scoring",
        title: "Weighted scoring (scores out of 10, weights add to 100)",
        kind: "table",
        body:
          "Criterion | Weight | Vendor A | Vendor B\nFeatures | 30 | 8 | 7\nSupport quality | 25 | 7 | 9\nTotal cost | 30 | 6 | 8\nRoadmap | 15 | 8 | 7",
      },
      {
        id: "quote",
        title: "Quote summary",
        kind: "table",
        body:
          "Item | Vendor A | Vendor B\nPurchase price | Lower | Higher\nLicences and support over the lifetime | Not in the quote | Included for 5 years\nPower and cooling | Not stated | Not stated\nMigration and training effort | Not stated | Not stated\nProof of concept in our lab | Not done | Not done",
      },
      {
        id: "inventory",
        title: "Hardware inventory excerpt",
        kind: "table",
        body:
          "Device | Role | End of support\nACC-SW-04 | Access switch, floor 2 | Already passed\nCORE-1 and CORE-2 | Headquarters core | Next year\nACC-SW-09 | Access switch, floor 4 | In four years",
      },
    ],
    parts: [
      {
        id: "first",
        kind: "single",
        lesson: 2,
        prompt: "Before talking to more vendors about products, what should the design review start from?",
        options: [
          { id: "a", label: "The requirements: capacity, availability, security, budget, timeline and who will run it" },
          { id: "b", label: "The product each vendor's salesperson recommends" },
          { id: "c", label: "The cheapest purchase price on the market" },
          { id: "d", label: "The brand the team used at its previous employer" },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 2: a design is only good against its requirements, and listing them first stops sales presentations from setting the agenda.",
      },
      {
        id: "scores",
        kind: "table",
        lesson: 2,
        prompt: "Multiply each score by its weight and add the results. Pick each vendor's overall score.",
        columns: ["Weighted total"],
        rows: [
          { id: "va", label: "Vendor A", cells: [{ id: "va", column: "Weighted total" }] },
          { id: "vb", label: "Vendor B", cells: [{ id: "vb", column: "Weighted total" }] },
        ],
        options: [
          { id: "715", label: "715" },
          { id: "780", label: "780" },
          { id: "29", label: "29" },
          { id: "31", label: "31" },
        ],
        answer: { va: "715", vb: "780" },
        explanation:
          "Lesson 2: Vendor A is 8x30 + 7x25 + 6x30 + 8x15 = 240 + 175 + 180 + 120 = 715. Vendor B is 7x30 + 9x25 + 8x30 + 7x15 = 210 + 225 + 240 + 105 = 780. Adding the raw scores (29 and 31) ignores the weights. Use the number to start the discussion, not to end it.",
      },
      {
        id: "tco",
        kind: "multi",
        lesson: 2,
        prompt: "Vendor A has the lower purchase price. Which items must be added before the two quotes can be compared fairly as total cost of ownership? Choose all that apply.",
        options: [
          { id: "lic", label: "Licences and support over the whole lifetime" },
          { id: "power", label: "Power and cooling" },
          { id: "migrate", label: "Migration effort and training" },
          { id: "logo", label: "How attractive the vendor's brochure is" },
        ],
        answer: ["lic", "power", "migrate"],
        explanation:
          "Lesson 2: hardware is only part of the cost. Add licences, support, power, training and the effort of migration over the whole lifetime. The quote summary shows Vendor A leaves most of these out, so its lower purchase price is not yet a lower cost.",
      },
      {
        id: "process",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps of a defensible vendor choice in order.",
        items: [
          { id: "poc", label: "Run a proof of concept in the lab with the shortlisted vendors" },
          { id: "score", label: "Score the answers with weighted criteria and compare total cost of ownership" },
          { id: "rfp", label: "Send the same request for proposals to each vendor" },
          { id: "recommend", label: "Write the recommendation with the alternatives, risks and unknowns" },
          { id: "req", label: "List the requirements" },
        ],
        answer: ["req", "rfp", "score", "poc", "recommend"],
        explanation:
          "Lessons 1 and 2: requirements first, then the same questions to every vendor, then weighted scoring and total cost, a proof of concept to test the claims, and finally a written recommendation that includes the alternatives and unknowns. Neither vendor has had a proof of concept yet, which belongs in the risks.",
      },
      {
        id: "adr",
        kind: "multi",
        lesson: 1,
        prompt: "Which parts belong in an architecture decision record for the core switch choice? Choose all that apply.",
        options: [
          { id: "title", label: "A title that names the decision" },
          { id: "context", label: "The context: why a decision is needed" },
          { id: "decision", label: "The decision itself" },
          { id: "conseq", label: "The consequences, including the cost and what is given up" },
          { id: "chat", label: "A transcript of every meeting about the decision" },
        ],
        answer: ["title", "context", "decision", "conseq"],
        explanation:
          "Lesson 1: an ADR is a short document with a title, context, decision and consequences, kept with the project so later engineers know why. It records one decision; it is not a transcript.",
      },
      {
        id: "refresh",
        kind: "table",
        lesson: 3,
        prompt: "Use the inventory to choose the action for each device.",
        columns: ["Action"],
        rows: [
          { id: "acc04", label: "ACC-SW-04, support already passed", cells: [{ id: "acc04", column: "Action" }] },
          { id: "core", label: "CORE-1 and CORE-2, support ends next year", cells: [{ id: "core", column: "Action" }] },
          { id: "acc09", label: "ACC-SW-09, support ends in four years", cells: [{ id: "acc09", column: "Action" }] },
        ],
        options: [
          { id: "now", label: "Replace now" },
          { id: "fund", label: "Start a funded plan with a migration and rollback plan this year" },
          { id: "later", label: "Schedule it in the rolling refresh" },
          { id: "ignore", label: "Leave it until support ends" },
        ],
        answer: { acc04: "now", core: "fund", acc09: "later" },
        explanation:
          "Lesson 3: equipment already past support gets no security fixes and goes first, the core needs a funded plan started a year or more before end of support, and later devices are scheduled over the coming years so cost and workload are smoothed.",
      },
      {
        id: "review",
        kind: "single",
        lesson: 4,
        prompt: "Leo's change names a VLAN in a way that breaks the team naming standard. Which review comment is best?",
        options: [
          { id: "a", label: "Nice clean config. One suggestion: this VLAN name does not follow our naming standard, so monitoring and scripts will miss it. Can you rename it to match?" },
          { id: "b", label: "Wrong name. Fix it." },
          { id: "c", label: "I have renamed it for you, since it is faster than explaining." },
          { id: "d", label: "Standards are only guidelines, so leave it and see what happens." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: review kindly and specifically. Say what is good, point out the issue and explain why. Doing the work yourself teaches nothing, and a bare rule gets worked around.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "sd-wan",
    slug: "move-branches-to-sd-wan",
    ticket: {
      id: "NET-53001",
      title: "Move Branches to SD-WAN",
      priority: "High",
      from: "Priya Nair, head of IT",
      request:
        "Our private MPLS circuits are expensive and the contracts end next year. We want to move 12 branches to SD-WAN without hurting voice calls or the cloud office apps. Review the plan the vendor sent, decide how to roll it out and tell us how we will know each site is done.",
      requirements: [
        "Use the evidence on this page: Priya's brief, the branch survey and the vendor's draft plan.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "survey",
        title: "Branch survey",
        kind: "table",
        body:
          "Item | Finding\nBranches | 12, each with one MPLS circuit and one business broadband link\nHead office LAN | 10.10.0.0/16\nBranch LANs | 10.20.1.0/24 to 10.20.12.0/24, except Branch 9 which uses 10.10.9.0/24\nApplications | Voice and video calls, cloud office apps, nightly backups to head office\nInternet access today | All branch internet traffic goes through the head office firewall\nContracts | MPLS contracts end in 12 months",
      },
      {
        id: "vendor",
        title: "Vendor's draft plan",
        kind: "note",
        body:
          "1. Convert all 12 branches in one weekend.\n2. Cancel every MPLS circuit on the same weekend to save cost.\n3. Send all internet traffic out locally at each branch.\n4. Use one policy for all applications: use whichever link has the lowest delay.\n5. Success will be judged by whether staff say the network feels fast.",
      },
      {
        id: "voice",
        title: "Branch 4: voice complaint",
        kind: "log",
        body:
          "Branch 4 reports choppy video calls. Email and web pages are fine.\nController view: MPLS tunnel up, loss 0%, delay 38 ms.\nController view: broadband tunnel up, loss 4%, jitter high.\nVoice policy: preferred link broadband, fail over only if the link goes down.\nPing from the edge out of the broadband link: loss starts at the provider's first hop.",
      },
    ],
    parts: [
      {
        id: "problem",
        kind: "single",
        lesson: 1,
        prompt: "Which problem does SD-WAN mainly solve for this company?",
        options: [
          { id: "a", label: "It lets branches use cheaper links well and send trusted cloud traffic out locally, with policy managed centrally" },
          { id: "b", label: "It makes a poor internet link fast without any other change" },
          { id: "c", label: "It removes the need for any security at the branch" },
          { id: "d", label: "It is a single routing protocol that replaces OSPF everywhere" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: SD-WAN gives direct internet breakout, uses several links at once and manages policy centrally. It does not make a poor link good, it is not a single protocol, and local breakout needs its own security.",
      },
      {
        id: "layers",
        kind: "table",
        lesson: 4,
        prompt: "Match each item to the layer it belongs to.",
        columns: ["Item", "Layer"],
        rows: [
          { id: "pub", label: "The branch's broadband address from the provider", cells: [{ id: "pub", column: "Layer" }] },
          { id: "lan", label: "The branch LAN 10.20.4.0/24 carried between sites", cells: [{ id: "lan", column: "Layer" }] },
          { id: "tun", label: "The encrypted tunnel between two edge devices", cells: [{ id: "tun", column: "Layer" }] },
          { id: "ctl", label: "Templates and policies written once and pushed to every site", cells: [{ id: "ctl", column: "Layer" }] },
        ],
        options: [
          { id: "under", label: "Underlay" },
          { id: "over", label: "Overlay" },
          { id: "mgmt", label: "Controller" },
          { id: "none", label: "None of these: it is outside the SD-WAN design" },
        ],
        answer: { pub: "under", lan: "over", tun: "over", ctl: "mgmt" },
        explanation:
          "Lessons 2 and 4: the underlay is the real links and their provider addresses. The overlay is the tunnels and the private site addresses inside them. The controller is where templates and policy are defined.",
      },
      {
        id: "flaws",
        kind: "multi",
        lesson: 5,
        prompt: "What is wrong with the vendor's draft plan? Choose all that apply.",
        options: [
          { id: "all", label: "Converting all 12 branches in one weekend leaves no pilot and no way back" },
          { id: "cancel", label: "Cancelling every MPLS circuit on the same weekend removes the old network before the new one is proven" },
          { id: "breakout", label: "Local breakout everywhere has no plan for protecting each branch" },
          { id: "one", label: "One lowest-delay policy for every application ignores what voice, backups and cloud apps each need" },
          { id: "feel", label: "Judging success by how fast the network feels gives no before-and-after measurements" },
          { id: "twelve", label: "Twelve branches is too many for any SD-WAN design" },
        ],
        answer: ["all", "cancel", "breakout", "one", "feel"],
        explanation:
          "Lessons 3 and 5: move in stages, keep the old circuits and a rollback until each site has run well, add security for local breakout, write per-application policy and judge success with measurements. Twelve branches is a normal size.",
      },
      {
        id: "subnet",
        kind: "single",
        lesson: 4,
        prompt: "Branch 9 uses 10.10.9.0/24, which sits inside the head office range 10.10.0.0/16. What should be done before it joins the overlay?",
        options: [
          { id: "a", label: "Readdress Branch 9 to a free range such as 10.20.9.0/24, because overlapping subnets break routing between sites" },
          { id: "b", label: "Nothing, because tunnels hide overlapping addresses" },
          { id: "c", label: "Turn off encryption on the Branch 9 tunnel" },
          { id: "d", label: "Add a second controller" },
        ],
        answer: "a",
        explanation:
          "Lessons 4 and 5: overlapping site subnets break routing between sites, and the survey step exists to find them. Fix the addressing, or plan a translation, before the cutover.",
      },
      {
        id: "policy",
        kind: "table",
        lesson: 3,
        prompt: "Match each application to a sensible path policy.",
        columns: ["Application", "Policy"],
        rows: [
          { id: "voice", label: "Voice and video calls", cells: [{ id: "voice", column: "Policy" }] },
          { id: "cloud", label: "Cloud office apps", cells: [{ id: "cloud", column: "Policy" }] },
          { id: "backup", label: "Nightly backups to head office", cells: [{ id: "backup", column: "Policy" }] },
        ],
        options: [
          { id: "quality", label: "Best-performing link, moving away when delay, jitter or loss pass the thresholds" },
          { id: "local", label: "Local internet breakout, with the head office path as the fallback" },
          { id: "cheap", label: "Cheapest link, any link is acceptable" },
          { id: "never", label: "Block the application" },
        ],
        answer: { voice: "quality", cloud: "local", backup: "cheap" },
        explanation:
          "Lesson 3: voice needs low delay and loss, cloud apps benefit from direct breakout, and backups need bandwidth but tolerate delay, so they can use the cheapest link.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the rollout in a sensible order.",
        items: [
          { id: "lab", label: "Build the controller, templates and policies in a lab" },
          { id: "audit", label: "Audit sites, links, applications and addressing, and choose success tests" },
          { id: "pilot", label: "Convert two branches, including a hard one, and keep their MPLS links" },
          { id: "rest", label: "Convert the remaining branches a few at a time, checking each first" },
          { id: "cancel", label: "Reduce or cancel circuits only after agreed stable operation" },
        ],
        answer: ["audit", "lab", "pilot", "rest", "cancel"],
        explanation:
          "Lesson 5: audit first, design and test in a lab, pilot, convert in stages and only then cancel circuits. Keep the old links and a rollback until each site has proven itself.",
      },
      {
        id: "branch4",
        kind: "single",
        lesson: 6,
        prompt: "Branch 4 has choppy video calls. What is the first fix?",
        options: [
          { id: "a", label: "The voice policy only fails over when a link is down, so change it to move voice away when loss or jitter pass the threshold, and open a provider ticket for the broadband loss" },
          { id: "b", label: "Replace the head office firewall" },
          { id: "c", label: "Reload every edge device in the company" },
          { id: "d", label: "Move all traffic from Branch 4 onto the broadband link" },
        ],
        answer: "a",
        explanation:
          "Lessons 3 and 6: the controller shows 4% loss on broadband while MPLS is clean, and the policy reacts only to up or down. Fix the policy thresholds, and give the provider the measurements, since the loss starts at their first hop.",
      },
      {
        id: "done",
        kind: "multi",
        lesson: 5,
        prompt: "Which success criteria should each site pass before it counts as done? Choose all that apply.",
        options: [
          { id: "voice", label: "Voice calls measured clear against the thresholds, compared with the baseline taken before the move" },
          { id: "cloud", label: "Cloud apps load directly through local breakout, with the branch protection in place" },
          { id: "fail", label: "Failover tested by unplugging the main link" },
          { id: "back", label: "The old router configuration and link kept until the agreed stable period ends" },
          { id: "feel", label: "Staff say it feels fine, with no measurements" },
        ],
        answer: ["voice", "cloud", "fail", "back"],
        explanation:
          "Lesson 5: a site is done when measured tests pass, including a failover test, and the way back is kept. Feelings alone are not a success test.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "cloud-networking-at-scale",
    slug: "consolidate-cloud-networks-behind-a-transit-hub",
    ticket: {
      id: "NET-6301",
      title: "Consolidate Fifteen Cloud Networks Behind a Transit Hub",
      priority: "High",
      from: "Marcus Webb, Chief Information Officer",
      request:
        "Teams have built fifteen separate cloud networks over the last two years and they cannot reach the shared DNS, directory or monitoring services. The cloud bill also has a large NAT line nobody can explain. I want one hub-and-spoke design with controlled egress. Use the evidence on this page and tell me what to build, in what order, and what to watch.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the network inventory, the cost summary and the cluster note.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Note from Marcus",
        kind: "email",
        body:
          "Hi,\nEvery team picked its own network and some of them peer with each other. Shared services live in one network that only five of the others can reach. Production must not reach development, but both need the shared services and the office. I would like the simplest design that will still work when we reach twenty-five networks.\nThanks,\nMarcus",
      },
      {
        id: "inventory",
        title: "Network inventory (excerpt)",
        kind: "table",
        body:
          "Network | Range | Environment | Peered with\nshared | 10.0.0.0/16 | Shared | prod-a, prod-b, dev-a, dev-b, pay\nprod-a | 10.1.0.0/16 | Production | shared\nprod-b | 10.2.0.0/16 | Production | shared\ndev-a | 10.1.0.0/16 | Development | shared\ndev-b | 10.3.0.0/16 | Development | shared\npay | 10.4.0.0/16 | Production | shared\n(nine more networks, none peered with anything)",
      },
      {
        id: "cost",
        title: "Cost summary for last month",
        kind: "note",
        body:
          "NAT gateway data processed: 24 TB. Flow logs grouped by destination show about 80 percent of it goes to the provider's object storage and to the container registry. The remaining traffic goes to software update sites and partner APIs. Interface endpoints for storage and the registry would cost far less than the NAT processing charge for the same traffic.",
      },
      {
        id: "cluster",
        title: "Note from the platform team",
        kind: "note",
        body:
          "We run a Kubernetes cluster in prod-b. Pods get addresses from the prod-b subnets. A pod calling the shared directory by name gets a timeout, but the same call from a VM in prod-b works. The service for the directory client shows no endpoints.",
      },
    ],
    parts: [
      {
        id: "design",
        kind: "single",
        lesson: 1,
        prompt: "Which design should the company build for fifteen networks that must grow to twenty-five?",
        options: [
          { id: "a", label: "A transit hub in each region with every spoke attached once, and the office circuit attached to the same hub" },
          { id: "b", label: "A full mesh of peerings between all networks, since direct is fastest" },
          { id: "c", label: "Peer every network with the shared network and rely on it to pass traffic along" },
          { id: "d", label: "One enormous network for everything, and delete the others" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a full mesh of fifteen networks needs 105 peerings and grows fast, and peering is not transitive in most clouds, so peering everything with the shared network does not let spokes reach each other or the office. Hub-and-spoke with a transit service gives each spoke one attachment.",
      },
      {
        id: "overlap",
        kind: "single",
        lesson: 1,
        prompt: "Look at the inventory. What must be fixed before dev-a and prod-a can both join the hub?",
        options: [
          { id: "a", label: "They both use 10.1.0.0/16, so one must be re-addressed to a unique range first" },
          { id: "b", label: "Nothing, because the transit service translates overlapping addresses automatically" },
          { id: "c", label: "Only the peering with shared needs to be deleted" },
          { id: "d", label: "They need public addresses" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: two networks with the same range cannot be peered or routed together. Plan unique ranges for all networks before attaching them, and fix the overlap early.",
      },
      {
        id: "routes",
        kind: "table",
        lesson: 1,
        prompt: "Plan the route domains. For each attachment, pick which route table it belongs to.",
        columns: ["Route table"],
        rows: [
          { id: "prod", label: "Production spokes (prod-a, prod-b, pay)", cells: [{ id: "prod-t", column: "Route table" }] },
          { id: "dev", label: "Development spokes (dev-a, dev-b)", cells: [{ id: "dev-t", column: "Route table" }] },
          { id: "shared", label: "Shared services spoke and the office circuit", cells: [{ id: "shared-t", column: "Route table" }] },
        ],
        options: [
          { id: "p", label: "Production table: sees production spokes, shared and the office" },
          { id: "d", label: "Development table: sees development spokes, shared and the office" },
          { id: "s", label: "Shared table: sees every spoke" },
          { id: "n", label: "No table: leave the attachment unrouted" },
        ],
        answer: { "prod-t": "p", "dev-t": "d", "shared-t": "s" },
        explanation:
          "Lesson 1: separate route domains keep production and development apart while both still reach the shared hub. The shared services and office attachments must be able to reply to every spoke, so they see all of them. Test it with a ping from a spoke to shared DNS, then confirm that production to development fails as intended.",
      },
      {
        id: "dns",
        kind: "single",
        lesson: 2,
        prompt: "Marcus wants the storage account reached privately from every spoke. What makes the private endpoint actually get used?",
        options: [
          { id: "a", label: "The storage account's normal name must resolve to the endpoint's private IP from every spoke and from the office, using a private DNS zone linked to the networks or a central resolver in the hub" },
          { id: "b", label: "Creating the endpoint is enough, because routes are added automatically" },
          { id: "c", label: "Turn off public access first, then fix DNS if anything breaks" },
          { id: "d", label: "Link the private DNS zone to a single spoke only, because zones are shared by all networks" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: DNS decides which address a client uses. Without the right private answer, clients keep going to the public address. A zone linked to one spoke does not help the others, and public access should be turned off only after testing from the VM and from the internet.",
      },
      {
        id: "nat",
        kind: "multi",
        lesson: 3,
        prompt: "Using the cost summary, which actions would reduce the NAT bill and the risk? Pick all that apply.",
        options: [
          { id: "ep", label: "Add endpoints for object storage and the container registry, and update the route tables, so that traffic skips the NAT gateway" },
          { id: "alert", label: "Add an alert for a sudden rise in outbound bytes" },
          { id: "allow", label: "Control egress from the hub with an allow list or proxy for the update sites and partner APIs, and log the flows" },
          { id: "more", label: "Add a NAT gateway in every spoke without looking at the traffic, because duplicates are free" },
          { id: "all", label: "Allow all outbound traffic from every server so nothing breaks" },
        ],
        answer: ["ep", "alert", "allow"],
        explanation:
          "Lesson 3: reaching the provider's own services through endpoints removes that traffic from the NAT bill, an alert means the first sign is not the invoice, and a hub allow list with flow logs reduces data theft risk. NAT gateways also charge by the hour, so duplicating them multiplies cost.",
      },
      {
        id: "k8s",
        kind: "single",
        lesson: 5,
        prompt: "A pod in prod-b cannot reach the directory by name, though a VM in prod-b can. Which is the best next check, in line with the platform team's note?",
        options: [
          { id: "a", label: "Check the service's endpoints and cluster DNS first, then any NetworkPolicy, then the cloud rules, before blaming the application or the transit hub" },
          { id: "b", label: "Delete the transit hub and rebuild it" },
          { id: "c", label: "Blame the application, because VMs work" },
          { id: "d", label: "Open every NodePort to the internet to rule out the firewall" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a service with no endpoints and a name that fails inside a pod points to the cluster layer first. Check that the pod is running, that the service has endpoints, that DNS resolves from inside a pod and that no network policy blocks it.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "vxlan-evpn-fabrics",
    slug: "fix-hosts-that-cannot-reach-each-other-across-racks",
    ticket: {
      id: "NET-59001",
      title: "Hosts in Rack 4 Can't Reach Hosts in Rack 9 on the Same VLAN",
      priority: "High",
      from: "Dana Whitfield, Network Operations Lead",
      request:
        "Since Leaf-09 was replaced on Friday, web-04 in rack 4 cannot reach db-09 in rack 9, although both are in VLAN 10 of tenant TENANT-A. Please find out what the replacement leaf is missing, say what the fabric should look like when it is right, and give me the order of the fix so the night engineer can apply it.",
      requirements: [
        "Use the evidence on this page: Dana's note, the Leaf-09 configuration and the checks from Leaf-04.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Rack 4 to rack 9 is broken\n\nHi,\nweb-04 (192.168.10.11) is on Leaf-04 and db-09 (192.168.10.91) is on Leaf-09. Both are in VLAN 10, which the fabric carries as VNI 10010 in the TENANT-A VRF. web-04 still reaches hosts on Leaf-06 without trouble. db-09 cannot reach anything outside its own rack, not even the gateway at 192.168.10.1. db-09 is cabled to Leaf-09 and Leaf-10 with one two-port bundle. Leaf-09 was swapped after a hardware fault on Friday and configured from a template by the contractor.\nThanks, Dana",
      },
      {
        id: "addresses",
        title: "Fabric addresses",
        kind: "table",
        body:
          "Device | VTEP loopback0\nSpine-01 | 10.0.0.1\nSpine-02 | 10.0.0.2\nLeaf-04 | 10.0.0.14\nLeaf-06 | 10.0.0.16\nLeaf-09 | 10.0.0.19\nLeaf-10 | 10.0.0.20",
      },
      {
        id: "underlay",
        title: "Underlay checks from Leaf-04",
        kind: "log",
        body:
          "Leaf-04# show ip route 10.0.0.19\n10.0.0.19/32, ubest/mbest: 2/0\n    *via 10.1.1.0, Eth1/49, [110/81], ospf-UNDERLAY, intra\n    *via 10.1.2.0, Eth1/50, [110/81], ospf-UNDERLAY, intra\n\nLeaf-04# ping 10.0.0.19 packet-size 9000 df-bit source-interface loopback0\n9008 bytes from 10.0.0.19: icmp_seq=0 ttl=253 time=0.9 ms\n5 packets transmitted, 5 packets received, 0.00% packet loss\n\nLeaf-04# show bgp l2vpn evpn summary\nNeighbor    V    AS MsgRcvd MsgSent State/PfxRcd\n10.0.0.1    4 65000     812     790 12\n10.0.0.2    4 65000     809     788 12",
      },
      {
        id: "leaf04",
        title: "EVPN view from Leaf-04",
        kind: "log",
        body:
          "Leaf-04# show nve peers\nInterface Peer-IP    State LearnType\nnve1      10.0.0.16  Up    CP\n\nLeaf-04# show bgp l2vpn evpn route-type 2\n   Network                      Next Hop\n*>i [2]:[0]:[0]:[48]:[5254.0016.0006]:[32]:[192.168.10.61]/272   10.0.0.16\n*>i [2]:[0]:[0]:[48]:[5254.0016.0007]:[32]:[192.168.10.62]/272   10.0.0.16\n(no route has next hop 10.0.0.19 or 10.0.0.20)",
      },
      {
        id: "leaf09",
        title: "Leaf-09 configuration",
        kind: "log",
        body:
          "Leaf-09# show running-config vlan 10\nvlan 10\n  name SERVERS-A\n\nLeaf-09# show running-config interface nve1\ninterface nve1\n  no shutdown\n  host-reachability protocol bgp\n  source-interface loopback0\n  member vni 50001 associate-vrf\n\nLeaf-09# show running-config | include anycast\nfabric forwarding anycast-gateway-mac 0000.2222.3334\n\nLeaf-09# show running-config interface Vlan10\ninterface Vlan10\n  no shutdown\n  vrf member TENANT-A\n  ip address 192.168.10.9/24\n\n--- For comparison, on Leaf-04 ---\nvlan 10\n  name SERVERS-A\n  vn-segment 10010\nfabric forwarding anycast-gateway-mac 0000.2222.3333\ninterface Vlan10\n  vrf member TENANT-A\n  ip address 192.168.10.1/24\n  fabric forwarding mode anycast-gateway\ninterface nve1\n  member vni 10010\n    suppress-arp\n    ingress-replication protocol bgp\n  member vni 50001 associate-vrf",
      },
      {
        id: "segment",
        title: "db-09 bundle on both leaves",
        kind: "log",
        body:
          "Leaf-09# show running-config interface port-channel10\ninterface port-channel10\n  switchport mode trunk\n  switchport trunk allowed vlan 10\n  ethernet-segment 1\n    system-mac 0000.aaaa.bbbb\n\nLeaf-10# show running-config interface port-channel10\ninterface port-channel10\n  switchport mode trunk\n  switchport trunk allowed vlan 10\n  ethernet-segment 1\n    system-mac 0000.aaaa.cccc",
      },
    ],
    parts: [
      {
        id: "underlay",
        kind: "multi",
        lesson: 1,
        prompt: "Which observations show the underlay is healthy and is not why rack 4 cannot reach rack 9?",
        options: [
          { id: "session", label: "Both EVPN BGP sessions on Leaf-04 are established, so EVPN must be working." },
          { id: "ecmp", label: "Leaf-04 has two equal-cost routes to Leaf-09's loopback, one through each spine." },
          { id: "gateway", label: "web-04 can reach its own gateway on Leaf-04." },
          { id: "df", label: "A 9000-byte ping with the don't-fragment bit set from Leaf-04 loopback to 10.0.0.19 succeeds." },
          { id: "vlan", label: "VLAN 10 exists on Leaf-09." },
        ],
        answer: ["ecmp", "df"],
        explanation:
          "Lesson 1: the underlay's job is to make every VTEP loopback reachable from every other, with equal-cost routes over the spines and an MTU big enough for the VXLAN header. Both are shown here. Lesson 2 warns that an established BGP session does not prove EVPN is working, and a local gateway or a VLAN on a switch says nothing about the path between racks.",
      },
      {
        id: "routes",
        kind: "single",
        lesson: 2,
        prompt: "Leaf-04 has no entry for db-09's MAC address. Which EVPN route should Leaf-09 have sent to tell it?",
        options: [
          { id: "t5", label: "A type 5 IP prefix route for 192.168.10.0/24." },
          { id: "t3", label: "A type 3 inclusive multicast route, which carries the host's MAC address." },
          { id: "t2", label: "A type 2 MAC/IP advertisement saying the MAC and IP are behind VTEP 10.0.0.19 in VNI 10010." },
          { id: "ospf", label: "An OSPF route to 10.0.0.19, which carries the MAC addresses behind the switch." },
        ],
        answer: "t2",
        explanation:
          "Lesson 2: a type 2 route tells the other leaves that a MAC (and optionally IP) address is behind a VTEP. A type 3 route only announces that a VTEP is a member of the VNI, and a type 5 route carries a prefix. Leaf-04's underlay route to 10.0.0.19 already exists.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 2,
        prompt: "What best explains why Leaf-04 sees no routes with next hop 10.0.0.19 or 10.0.0.20 for VNI 10010?",
        options: [
          { id: "mtu", label: "The fabric links use the default 1500-byte MTU, so large frames are dropped." },
          { id: "rt", label: "The route targets on Leaf-04 do not match the spines'." },
          { id: "map", label: "Leaf-09 has no VLAN 10 to VNI 10010 mapping and no member vni 10010 under nve1, so it does not take part in the VNI." },
          { id: "mac", label: "Leaf-09 uses a different anycast gateway MAC from the other leaves, so it cannot send type 2 routes." },
        ],
        answer: "map",
        explanation:
          "Lesson 2: a VLAN must be mapped to a VNI, and the VNI must be configured on the leaf's NVE interface, or the leaf takes no part in it. Leaf-09 has VLAN 10 without vn-segment 10010 and lists only VNI 50001. The ping shows MTU is fine, the type 2 routes from Leaf-06 are imported on Leaf-04, and the gateway MAC does not stop type 2 routes.",
      },
      {
        id: "gateway",
        kind: "multi",
        lesson: 3,
        prompt: "db-09 cannot reach even 192.168.10.1. Which changes does Leaf-09's gateway configuration need?",
        options: [
          { id: "ip", label: "Give interface Vlan10 the address 192.168.10.1/24, the same as every other leaf." },
          { id: "mode", label: "Add fabric forwarding mode anycast-gateway to interface Vlan10." },
          { id: "hsrp", label: "Add an HSRP group on Leaf-09 and Leaf-10 so one of them answers for 192.168.10.1." },
          { id: "mac", label: "Set the fabric anycast gateway MAC to 0000.2222.3333, the value used on the other leaves." },
          { id: "keep", label: "Keep the different MAC on Leaf-09, so its replies can be told apart in a capture." },
        ],
        answer: ["ip", "mode", "mac"],
        explanation:
          "Lesson 3: every leaf holds the same gateway IP and the same virtual MAC, and the SVI must be put in anycast-gateway mode. Leaf-09 has its own address, no anycast mode and a different MAC. HSRP is not needed and conflicts with the anycast gateway, and a different MAC on one leaf breaks host mobility and ARP for the subnet.",
      },
      {
        id: "route",
        kind: "single",
        lesson: 4,
        prompt:
          "After the fix, web-04 in VLAN 10 must reach app-09 at 192.168.20.21 in VLAN 20 of TENANT-A, which exists only on Leaf-09. Both leaves already have VNI 50001 associated with the VRF. What carries the traffic?",
        options: [
          { id: "stretch", label: "Stretch VLAN 20 to Leaf-04 so both hosts share one subnet." },
          { id: "all", label: "Configure VLAN 20 and VNI 10020 on every leaf, so the ingress leaf can bridge to the host." },
          { id: "firewall", label: "Send the traffic to the border leaf, because only a border leaf can route between subnets." },
          { id: "l3vni", label: "Leaf-04 routes it into L3VNI 50001, and Leaf-09 routes it again and bridges it to app-09." },
        ],
        answer: "l3vni",
        explanation:
          "Lesson 4: with symmetric IRB the ingress leaf routes into the tenant's L3VNI and the egress leaf routes the packet again into the destination VLAN, so a leaf needs only the subnets of its own hosts plus the L3VNI. Configuring every subnet on every leaf is the asymmetric design that scales poorly.",
      },
      {
        id: "esi",
        kind: "single",
        lesson: 5,
        prompt: "db-09 is dual-homed to Leaf-09 and Leaf-10. What is wrong with its bundle?",
        options: [
          { id: "vpc", label: "It must use vPC, because EVPN multihoming needs a peer link between the two leaves." },
          { id: "same", label: "Nothing, because ethernet-segment 1 is the same on both leaves." },
          { id: "esi", label: "The two leaves use different system-mac values, so they advertise different ESIs and the fabric sees two separate servers." },
          { id: "vlan", label: "Trunking VLAN 10 on the bundle is wrong, because multihomed ports must be access ports." },
        ],
        answer: "esi",
        explanation:
          "Lesson 5: both leaves must give the bundle the same ESI, so the fabric treats the two ports as one server connection, elects a designated forwarder and can use aliasing. Different system-mac values make two ESIs. The segment number alone does not decide the ESI, and a trunk is fine.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the fix for Leaf-09 in the order the night engineer should apply and check it.",
        items: [
          { id: "ping", label: "Ping db-09 from web-04 and from a host on Leaf-06" },
          { id: "type2", label: "On Leaf-04, check that type 2 routes now arrive with next hop 10.0.0.19" },
          { id: "map", label: "Under vlan 10 on Leaf-09, add vn-segment 10010" },
          { id: "gw", label: "Correct the anycast gateway MAC and Vlan10 address and mode, then check show nve vni" },
          { id: "nve", label: "Under interface nve1, add member vni 10010 with suppress-arp and ingress-replication protocol bgp" },
        ],
        answer: ["map", "nve", "gw", "type2", "ping"],
        explanation:
          "Lesson 2: map the VLAN to the VNI, add the VNI to the NVE interface, then (lesson 3) bring the gateway in line with the other leaves and confirm with show nve vni. Only then look for the type 2 routes on a remote leaf, and test the end-to-end ping last, so a failure is easy to place.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "network-virtualization",
    slug: "extend-networks-between-data-centers",
    ticket: {
      id: "NET-5801",
      title: "Extend Networks Between Data Centers",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "We are moving some applications between our two data centers, and we cannot readdress them. Plan an overlay that stretches the application networks between DC-A and DC-B, and work out why the first test stalled.",
      requirements: [
        "Use the design notes, the VNI plan, the test results and the switch excerpt on this page.",
        "Complete all eleven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "notes",
        title: "Design notes from the platform team",
        kind: "note",
        body:
          "The two data centers are joined by a routed link. There is no layer 2 link between them, and we do not want one.\nApplication network 192.168.50.0/24 uses VLAN 50 in both data centers. VM A (192.168.50.10) is in DC-A and VM B (192.168.50.20) is in DC-B. They must reach each other without changing either address.\nVTEPs: leaf switch at DC-A 10.0.0.1, leaf switch at DC-B 10.0.0.2 (example underlay addresses).\nThe underlay link MTU is 1500 bytes.",
      },
      {
        id: "vni",
        title: "VNI plan for the second application network, 192.168.60.0/24 (example values)",
        kind: "table",
        body:
          "Site | VLAN | VNI\nDC-A leaf | 60 | 10060\nDC-B leaf | 60 | 10061\n\nAfter the move, the VMs on 192.168.60.0/24 in the two data centers cannot reach each other.",
      },
      {
        id: "tests",
        title: "First test between VM A and VM B",
        kind: "log",
        body:
          "ping 192.168.50.20            -> replies, 4 of 4\nping -s 1472 192.168.50.20    -> no replies (don't-fragment set)\nfile copy of 200 MB           -> starts, then stalls\nUnderlay: ping 10.0.0.2 from 10.0.0.1 -> replies, 4 of 4",
      },
      {
        id: "trunk",
        title: "New host esx-b4 and its switch port (example values)",
        kind: "log",
        body:
          "Virtual switch port group APP-70: VLAN ID 70\nPhysical switch port Gi1/0/9 facing esx-b4:\n switchport mode trunk\n switchport trunk allowed vlan 10,50\n\nVM app-70 on esx-b4: has an address in 192.168.70.0/24, cannot reach its gateway.",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 2,
        prompt: "Why build an overlay between the data centers instead of extending VLAN 50 over a layer 2 link?",
        options: [
          { id: "overlay", label: "An overlay wraps the layer 2 traffic in packets that the routed underlay carries, so the segment stretches without a layer 2 link and the VM addresses stay the same." },
          { id: "encrypt", label: "An overlay encrypts the traffic, so no other protection is needed." },
          { id: "readdress", label: "An overlay changes each VM's address to match the data center it is in." },
          { id: "mtu", label: "An overlay removes the need to think about the underlay." },
        ],
        answer: "overlay",
        explanation:
          "Lesson 2: the underlay only has to route ordinary IP packets, and the overlay's traffic is encapsulated inside them. Encapsulation hides addresses from the underlay's routing but does not encrypt, and the underlay still has to work.",
      },
      {
        id: "vxlan",
        kind: "table",
        lesson: 3,
        prompt: "Match each VXLAN term to its meaning.",
        columns: ["Meaning"],
        rows: [
          { id: "vni", label: "VNI", cells: [{ id: "vni", column: "Meaning" }] },
          { id: "vtep", label: "VTEP", cells: [{ id: "vtep", column: "Meaning" }] },
          { id: "port", label: "UDP 4789", cells: [{ id: "port", column: "Meaning" }] },
        ],
        options: [
          { id: "id", label: "The 24-bit identifier of a VXLAN segment" },
          { id: "endpoint", label: "The device that adds and removes the VXLAN encapsulation" },
          { id: "dest", label: "The IANA-assigned destination port of the outer packet" },
          { id: "vlan", label: "A 12-bit VLAN tag with about 4,094 usable values" },
        ],
        answer: { vni: "id", vtep: "endpoint", port: "dest" },
        explanation:
          "Lesson 3: a VNI is 24 bits, about 16 million segments, compared with 4,094 usable VLAN IDs. A VTEP encapsulates frames into the overlay and removes the wrapping on the way out, and the outer packet is UDP with destination port 4789.",
      },
      {
        id: "vnifault",
        kind: "single",
        lesson: 3,
        prompt:
          "The underlay ping works, but the VMs on 192.168.60.0/24 cannot reach each other across the data centers. What is wrong with the VNI plan, and what is the fix?",
        options: [
          { id: "mismatch", label: "VLAN 60 maps to VNI 10060 at DC-A but 10061 at DC-B. Map it to the same VNI at both ends." },
          { id: "vlan", label: "Both sites use VLAN 60. Use a different VLAN ID at each site." },
          { id: "ip", label: "The VMs share one subnet. Give each data center its own subnet." },
          { id: "port", label: "The VNI must equal the VLAN ID, so change both to 60." },
        ],
        answer: "mismatch",
        explanation:
          "Lesson 3: traffic in different VNIs is isolated, so the same segment must use the same VNI on both VTEPs. Mapping a VLAN to different VNIs on the two ends is a common mistake. The VLAN ID is only locally significant, and sharing one subnet across both sites is the whole point of the overlay.",
      },
      {
        id: "mtu",
        kind: "single",
        lesson: 3,
        prompt:
          "Small pings work, but a 1,472-byte ping with don't-fragment set fails and a large file copy stalls. What is the cause and the fix?",
        options: [
          { id: "mtu", label: "VXLAN adds about 50 bytes to each frame and the underlay MTU is only 1500. Raise the underlay MTU to about 1550 or more, or use jumbo frames." },
          { id: "firewall", label: "A firewall blocks pings of any size. Open ICMP." },
          { id: "vtep", label: "The VTEPs are unreachable. Fix the underlay routing." },
          { id: "buffer", label: "The jitter buffer is too small. Enlarge it." },
        ],
        answer: "mtu",
        explanation:
          "Lesson 3: with a 1,500-byte inner packet the underlay needs an MTU of about 1,550 bytes or more, and many data centers use jumbo frames such as 9,000. Leaving it at 1,500 makes large transfers stall while small pings work. The underlay ping already works, so reachability is not the problem.",
      },
      {
        id: "needs",
        kind: "multi",
        lesson: 2,
        prompt: "What must the underlay provide for the overlay between DC-A and DC-B to work? Choose all that apply.",
        options: [
          { id: "reach", label: "IP reachability between the two VTEPs, 10.0.0.1 and 10.0.0.2" },
          { id: "udp", label: "UDP 4789 not blocked between the VTEPs" },
          { id: "mtu", label: "An MTU large enough for the extra header bytes" },
          { id: "l2", label: "A layer 2 link carrying VLAN 50 between the sites" },
        ],
        answer: ["reach", "udp", "mtu"],
        explanation:
          "Lessons 2 and 3: the underlay only needs to route IP between the endpoints, pass UDP 4789 and carry the larger frames. A layer 2 link is exactly what the overlay replaces.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "After a change, two VMs in the same VNI cannot talk. Put the checks in a sensible order.",
        items: [
          { id: "mtu", label: "Check the underlay MTU against the encapsulated frame size" },
          { id: "udp", label: "Check that UDP 4789 is not blocked between the VTEPs" },
          { id: "underlay", label: "Ping from one VTEP to the other across the underlay" },
          { id: "vni", label: "Check that both ends map the VLAN to the same VNI, for example with show nve vni" },
          { id: "peers", label: "Check show nve peers lists the remote VTEP" },
        ],
        answer: ["underlay", "vni", "peers", "udp", "mtu"],
        explanation:
          "Lessons 2 and 3: test the underlay first, because the overlay cannot work without it. Then confirm the VNI on both ends, that the VTEPs see each other, that UDP 4789 gets through, and that the MTU is large enough.",
      },
      {
        id: "secure",
        kind: "single",
        lesson: 3,
        prompt: "The security team asks whether the traffic between the data centers is now encrypted. What is the right answer?",
        options: [
          { id: "no", label: "No. VXLAN does not encrypt. If confidentiality is needed, add IPsec or MACsec." },
          { id: "yes", label: "Yes. Encapsulation in UDP hides the data from the underlay." },
          { id: "vni", label: "Yes. The VNI works as an encryption key." },
          { id: "port", label: "Yes. Port 4789 is an encrypted port." },
        ],
        answer: "no",
        explanation:
          "Lessons 2 and 3: an overlay hides addresses from the underlay's routing, but it does not protect the contents. Use IPsec or MACsec where confidentiality is needed.",
      },
      {
        id: "trunk",
        kind: "single",
        lesson: 1,
        prompt: "VM app-70 on the new host esx-b4 cannot reach its gateway. What is wrong, and what is the fix?",
        options: [
          { id: "trunk", label: "The port group uses VLAN 70, but the physical trunk allows only VLANs 10 and 50. Allow VLAN 70 on the trunk." },
          { id: "access", label: "The uplink should be an access port, because trunks cannot carry VM traffic." },
          { id: "stp", label: "The virtual switch must run Spanning Tree Protocol first." },
          { id: "mac", label: "The VM's MAC address is the same as its gateway's." },
        ],
        answer: "trunk",
        explanation:
          "Lesson 1: the physical switch port facing a host must be a trunk that allows the same VLANs as the virtual switch. Configuring a VLAN on the virtual switch but not on the physical trunk is the classic mistake. Putting the uplink on an access port when the virtual switch sends tags is another.",
      },
      {
        id: "firewall",
        kind: "single",
        lesson: 4,
        prompt:
          "A virtual firewall was deployed in DC-A to inspect traffic between two application VMs, yet they share a virtual switch and VLAN. What happens, and what is the fix?",
        options: [
          { id: "bypass", label: "Their traffic never reaches the firewall. Place the VMs in separate segments so the traffic is routed through it, and test the firewall's throughput." },
          { id: "fine", label: "It is inspected, because all VM traffic passes the firewall." },
          { id: "ha", label: "It works, but only because virtual appliances need no patching." },
          { id: "chain", label: "Service chaining is impossible with virtual appliances." },
        ],
        answer: "bypass",
        explanation:
          "Lesson 4: VMs on the same virtual switch and VLAN exchange frames without leaving the host, so a virtual firewall placed beside them is bypassed. Steer traffic through it, and remember that a virtual appliance still needs sizing, patching and monitoring.",
      },
      {
        id: "planes",
        kind: "table",
        lesson: 5,
        prompt: "Match each job to the plane that does it.",
        columns: ["Plane"],
        rows: [
          { id: "forward", label: "Forwarding packets", cells: [{ id: "forward", column: "Plane" }] },
          { id: "tables", label: "Building routing and forwarding tables", cells: [{ id: "tables", column: "Plane" }] },
          { id: "config", label: "Configuring and monitoring devices", cells: [{ id: "config", column: "Plane" }] },
        ],
        options: [
          { id: "data", label: "Data plane" },
          { id: "control", label: "Control plane" },
          { id: "mgmt", label: "Management plane" },
          { id: "south", label: "Southbound interface" },
        ],
        answer: { forward: "data", tables: "control", config: "mgmt" },
        explanation:
          "Lesson 5: the data plane forwards, the control plane decides how by building tables, and the management plane is how administrators configure and monitor. A southbound interface is how a controller talks to devices, not a plane.",
      },
      {
        id: "drift",
        kind: "single",
        lesson: 5,
        prompt: "An engineer fixes a problem by typing a change directly on a leaf switch that a controller manages. What is the risk, and what is the right approach?",
        options: [
          { id: "controller", label: "The controller may overwrite the change, or the configuration drifts out of sync. Make the change through the controller." },
          { id: "none", label: "There is no risk. Controllers never reprogram devices." },
          { id: "faster", label: "The change is safer, because device changes beat the controller's intent." },
          { id: "token", label: "The fix is to put the API token in a shared script." },
        ],
        answer: "controller",
        explanation:
          "Lesson 5: changing a managed device by hand lets the controller overwrite the change or leaves the two out of sync. Keep tokens out of scripts and shared files, and protect the controller with redundancy and backups.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "packet-analysis",
    slug: "find-the-cause-of-slow-application-responses",
    ticket: {
      id: "NET-6601",
      title: "Find the Cause of Slow Application Responses",
      priority: "High",
      from: "Priya Nair, Head of Application Support",
      request:
        "The order-entry app takes about eight seconds to answer for the Riverside office, and the developers say it is the network. I need evidence either way before this goes to a vendor. Two captures were taken at the same time: one on a Riverside desktop and one on the app server. Read the notes below and tell me where the delay is.",
      requirements: [
        "Use the evidence on this page: Priya's note, the capture summary, the server-side capture and the DNS excerpt.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Note from Priya",
        kind: "email",
        body:
          "Hi,\nUsers in Riverside wait about eight seconds after pressing Save. Head office users are fine. Both clocks were synchronised with NTP before we captured. The desktop is 198.51.100.25 and the app server is 192.0.2.10. Please do not blame the network without proof, and do not send me the capture files: they contain order data.\nThanks,\nPriya",
      },
      {
        id: "summary",
        title: "Client capture, stream 4 (timings)",
        kind: "table",
        body:
          "Step | Time after first packet\nSYN sent by client | 0.000 s\nSYN-ACK received | 0.021 s\nACK and HTTPS request sent | 0.022 s\nFirst byte of reply received | 7.540 s\nPacket retransmissions in the stream | 0\nZero window packets | 0",
      },
      {
        id: "server",
        title: "Server capture, same stream (timings)",
        kind: "table",
        body:
          "Step | Time after first packet\nSYN received from client | 0.010 s\nRequest received | 0.032 s\nFirst byte of reply sent | 7.531 s\n(The server capture started 10 ms after the client capture because of how the two files were opened; the clocks agree.)",
      },
      {
        id: "dns",
        title: "DNS excerpt from the client capture",
        kind: "log",
        body:
          "t=0.000 query app.example.test (resolver 192.0.2.53)\nt=0.004 response NOERROR\n\nThe same lookup on the first page load of the day took 3.0 s because the first resolver in the DHCP options, 192.0.2.99, never answered, and the client fell back to the second.",
      },
    ],
    parts: [
      {
        id: "points",
        kind: "single",
        lesson: 6,
        prompt: "Why did the team capture at the client and the server at the same time rather than only at the client?",
        options: [
          { id: "a", label: "One capture shows one point on the path; comparing two shows whether a packet was lost or delayed between them or only later at the server" },
          { id: "b", label: "A capture at the client alone shows everything the server did" },
          { id: "c", label: "Two captures are needed because Wireshark cannot read one file" },
          { id: "d", label: "The server capture proves the client's clock is correct" },
        ],
        answer: "a",
        explanation:
          "Lesson 6: a capture is a view from one point. A packet seen at the client but not at the server was lost or blocked in between, and one seen at both with a long gap was delayed in between. A single capture cannot say which side is at fault.",
      },
      {
        id: "network",
        kind: "single",
        lesson: 3,
        prompt: "Look at the client capture. What does the handshake tell you about the network?",
        options: [
          { id: "a", label: "The round trip is about 21 ms, so the network path is healthy" },
          { id: "b", label: "The round trip is 7.5 seconds, so the network is slow" },
          { id: "c", label: "Nothing, because the handshake does not measure round-trip time" },
          { id: "d", label: "The handshake failed, because there was no RST" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the time between SYN and SYN-ACK is a good first measure of round-trip time. 21 ms is fine, so the long wait comes later.",
      },
      {
        id: "gap",
        kind: "table",
        lesson: 3,
        prompt: "Use both captures to place the delay. For each interval, pick what it shows.",
        columns: ["What it shows"],
        rows: [
          { id: "hs", label: "Client SYN to SYN-ACK (0.000 to 0.021 s)", cells: [{ id: "hs-c", column: "What it shows" }] },
          { id: "srv", label: "Request received by the server (0.032 s) to first reply byte sent (7.531 s)", cells: [{ id: "srv-c", column: "What it shows" }] },
          { id: "req", label: "Request sent by the client (0.022 s) to request received by the server (0.032 s)", cells: [{ id: "req-c", column: "What it shows" }] },
        ],
        options: [
          { id: "net", label: "Normal network delay" },
          { id: "app", label: "Time spent inside the server or application" },
          { id: "loss", label: "Packet loss on the path" },
        ],
        answer: { "hs-c": "net", "srv-c": "app", "req-c": "net" },
        explanation:
          "Lessons 3 and 6: the handshake and the request cross the network in milliseconds. The request was in the server's hands for seven and a half seconds before the first reply byte left it, so the delay is in the server or application. Both captures agree because the clocks were synchronised.",
      },
      {
        id: "flags",
        kind: "multi",
        lesson: 4,
        prompt: "Which findings in the client capture rule out the usual network causes? Pick all that apply.",
        options: [
          { id: "retx", label: "No retransmissions in the stream, so no packet loss to repeat" },
          { id: "zero", label: "No zero window packets, so the receiver buffers were not the limit" },
          { id: "rst", label: "A normal reply started, with no RST or repeated SYN from the client" },
          { id: "hs", label: "The 21 ms handshake would not be this fast if the server were overloaded" },
          { id: "loss", label: "The server capture started 10 ms later, which proves packets were lost" },
        ],
        answer: ["retx", "zero", "rst"],
        explanation:
          "Lesson 4: retransmissions point to loss, a zero window points to a slow receiver, and resets or repeated SYNs point to a refusal or a drop. None appear here. A fast handshake says nothing about server load, and a 10 ms difference in when the files were started is not loss.",
      },
      {
        id: "dns",
        kind: "single",
        lesson: 5,
        prompt: "The DNS excerpt shows a 3 second lookup on the first page of the day. What is the right conclusion?",
        options: [
          { id: "a", label: "A real but separate problem: the dead first resolver in the DHCP options adds a 3 s delay on a first lookup, and it should be removed, but it does not explain the 7.5 s wait after the handshake" },
          { id: "b", label: "It explains the whole eight seconds, so close the ticket" },
          { id: "c", label: "It proves the application is at fault" },
          { id: "d", label: "NXDOMAIN means the application name does not exist" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: the order of events is DNS, handshake, request, response, and each step has its own timing. The lookup in this stream took 4 ms, so the dead resolver is a side issue to fix in DHCP options. It does not explain the delay inside the stream.",
      },
      {
        id: "report",
        kind: "single",
        lesson: 1,
        prompt: "How should the evidence go to Priya and the vendor?",
        options: [
          { id: "a", label: "Send a short summary with the timings and the finding, and keep the capture files restricted, since they can contain order data and credentials" },
          { id: "b", label: "Email both capture files to the vendor so they can see everything" },
          { id: "c", label: "Say the network is fine without any numbers" },
          { id: "d", label: "Post the captures on the shared drive for the whole company" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: capture files can contain passwords and personal data, so share the findings and the timings, and keep the files themselves restricted. Priya also asked for proof, so include the numbers that place the delay.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "wan-technologies",
    slug: "choose-wan-links-for-new-branches",
    ticket: {
      id: "NET-5101",
      title: "Choose WAN Links for New Branches",
      priority: "Normal",
      from: "Helen Park, Operations Director",
      request:
        "We are opening three sites this quarter: a clinic, a small shop and a remote depot. The quotes are in, and procurement wants the cheapest option for each. I would like each site to get a link that fits what it does, with a backup where one is needed, and I want to know what to check before we sign. Please review the evidence and recommend.",
      requirements: [
        "Use the evidence on this page: Helen's note, the site needs, the provider quotes and the failover test.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Note from Helen",
        kind: "email",
        body:
          "Hi,\nProcurement picked the cheapest quote for all three sites: consumer broadband, one link each. Two quotes come from different providers, ISP A and ISP B, and for the clinic they suggested ordering both to be safe. I also want the main office to stay on MPLS.\nThanks,\nHelen",
      },
      {
        id: "needs",
        title: "Site needs",
        kind: "table",
        body:
          "Site | Users | Uses | Cost of an hour offline\nClinic | 25 | Voice, video visits, patient system in the cloud | High\nSmall shop | 5 | Card payments, email | Medium\nRemote depot | 3 | Email, no cable available | Low, owner agrees a day offline is acceptable",
      },
      {
        id: "quotes",
        title: "Provider quotes",
        kind: "table",
        body:
          "Quote | Type | Speed down / up | SLA | Notes\nA1 | Consumer broadband (cable) | 500 / 20 Mbps | None | \"Up to\" speeds, slows in the evening\nA2 | Dedicated internet access on fibre | 200 / 200 Mbps | 99.9% availability, 4-hour repair | Higher monthly price\nB1 | Business fibre broadband | 300 / 100 Mbps | 99.5% availability | Uses the same street cable duct as ISP A fibre\nC1 | LTE with 50 GB data cap | variable | None | Carrier-grade NAT\nD1 | MPLS VPN | 100 / 100 Mbps | 99.95% availability | Quoted for each site, high price",
      },
      {
        id: "test",
        title: "Failover test (head office, last month)",
        kind: "log",
        body:
          "Primary link unplugged: backup route took over in 8 seconds.\nProvider fault beyond the first router (interface stayed up): no failover, site offline until the engineer disabled the interface by hand.\nBackup LTE link carried voice with heavy delay after the failover.",
      },
    ],
    parts: [
      {
        id: "types",
        kind: "table",
        lesson: 1,
        prompt: "Match each quote to the kind of WAN service it is.",
        columns: ["Type"],
        rows: [
          { id: "a1", label: "A1: 500 / 20 Mbps cable, \"up to\", no SLA", cells: [{ id: "a1", column: "Type" }] },
          { id: "a2", label: "A2: 200 / 200 Mbps fibre, 99.9% SLA, 4-hour repair", cells: [{ id: "a2", column: "Type" }] },
          { id: "d1", label: "D1: provider joins the sites into a private network", cells: [{ id: "d1", column: "Type" }] },
        ],
        options: [
          { id: "broadband", label: "Best-effort internet broadband, asymmetric" },
          { id: "dia", label: "Dedicated internet access, symmetric with an SLA" },
          { id: "mpls", label: "MPLS VPN, shared provider service" },
          { id: "leased", label: "Leased point-to-point line" },
        ],
        answer: { a1: "broadband", a2: "dia", d1: "mpls" },
        explanation:
          "Lessons 1 to 3: consumer cable is best effort with slow upload and no SLA, dedicated internet access is a business service with an agreed speed and SLA, and an MPLS VPN is a shared provider service that joins your sites into one private network.",
      },
      {
        id: "clinic",
        kind: "single",
        lesson: 5,
        prompt: "Which main link best fits the clinic, with voice, video visits and a high cost of downtime?",
        options: [
          { id: "a", label: "A2, dedicated internet access on fibre, because upload, delay and the SLA matter more than the headline speed" },
          { id: "b", label: "A1, because it has the highest download speed and the lowest price" },
          { id: "c", label: "C1, cellular, because it needs no cable" },
          { id: "d", label: "D1, MPLS, because it is encrypted by default" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: voice and video suffer from delay and jitter more than from low bandwidth, and a clinic needs strong reliability. A1 has weak upload and no SLA, cellular varies with signal, and lesson 2 warns that MPLS is not encrypted by default.",
      },
      {
        id: "diverse",
        kind: "single",
        lesson: 4,
        prompt: "For the clinic's backup, procurement suggests quote B1 from ISP B. What should Helen check before ordering?",
        options: [
          { id: "a", label: "That B1 reaches the building by a different physical route; it shares a street duct with ISP A, so one dig could break both links" },
          { id: "b", label: "Nothing, two providers always means two independent paths" },
          { id: "c", label: "Only that B1 is cheaper than A2" },
          { id: "d", label: "That both quotes come from the same provider, so one fault call covers both" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: two providers can still share the same cable or upstream equipment, so ask about physically diverse routes. Lesson 5 adds that a backup that is technically up but not usable is no backup.",
      },
      {
        id: "failover",
        kind: "single",
        lesson: 4,
        prompt: "In the test, a fault beyond the first router did not trigger failover because the interface stayed up. What is the fix?",
        options: [
          { id: "a", label: "Add an IP SLA probe to a provider address with a tracked primary default route and a floating static backup route" },
          { id: "b", label: "Shorten the cable to the router" },
          { id: "c", label: "Raise the administrative distance of the primary route" },
          { id: "d", label: "Remove the backup route so only one path exists" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a fault further away leaves the interface up, so the router needs a check such as IP SLA tracking. The backup is a floating static route with a higher administrative distance, used only when the tracked route is removed.",
      },
      {
        id: "plan",
        kind: "table",
        lesson: 5,
        prompt: "Pick the right main link and backup for each site, using the site needs.",
        columns: ["Main link", "Backup"],
        rows: [
          { id: "clinic", label: "Clinic (25 users, voice, video)", cells: [{ id: "clinic-main", column: "Main link" }, { id: "clinic-backup", column: "Backup" }] },
          { id: "shop", label: "Small shop (5 users, card payments)", cells: [{ id: "shop-main", column: "Main link" }, { id: "shop-backup", column: "Backup" }] },
          { id: "depot", label: "Remote depot (3 users, no cable)", cells: [{ id: "depot-main", column: "Main link" }, { id: "depot-backup", column: "Backup" }] },
        ],
        options: [
          { id: "dia", label: "Dedicated internet access on fibre" },
          { id: "bb", label: "Business broadband" },
          { id: "lte", label: "Cellular (LTE or 5G)" },
          { id: "diverse", label: "Second provider on a diverse route" },
          { id: "none", label: "None, risk accepted by the owner" },
          { id: "mpls", label: "MPLS VPN" },
        ],
        answer: {
          "clinic-main": "dia",
          "clinic-backup": "diverse",
          "shop-main": "bb",
          "shop-backup": "lte",
          "depot-main": "lte",
          "depot-backup": "none",
        },
        explanation:
          "Lesson 5: critical sites get dedicated or business fibre with a diverse second link, small sites that take payments get broadband with cellular backup, and a remote site with no cable and low need can use cellular alone if the owner accepts the risk.",
      },
      {
        id: "checks",
        kind: "multi",
        lesson: 3,
        prompt: "Before signing the cellular and broadband quotes, which checks does the evidence call for? Pick all that apply.",
        options: [
          { id: "cap", label: "Whether the 50 GB data cap on C1 can carry a site's traffic for a month, including backup use" },
          { id: "cgnat", label: "That carrier-grade NAT on C1 blocks inbound connections, so a service hosted at that site or some VPN types need another plan" },
          { id: "measure", label: "Measure delay, loss and jitter at different times of day, not a single speed test" },
          { id: "total", label: "Compare total cost, including installation, equipment and contract length, not the headline price" },
          { id: "up", label: "Ignore upload speed, because download is what people notice" },
        ],
        answer: ["cap", "cgnat", "measure", "total"],
        explanation:
          "Lesson 3: check data caps, carrier-grade NAT and measure delay, loss and jitter over the day. Lesson 5: compare total cost of ownership. Lesson 1 warns that upload speed matters for backups and calls leaving the site.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "secure-network-device-management",
    slug: "harden-the-network-devices",
    ticket: {
      id: "NET-4901",
      title: "Harden the Network Devices",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "The external audit found default passwords and Telnet on our network devices. Please harden every device and its management access, and prove to the auditors that it stays that way.",
      requirements: [
        "Use the audit extract, the switch configuration and the compliance report on this page.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "audit",
        title: "Audit finding",
        kind: "note",
        body:
          "Finding 1: devices accept Telnet, and a scan of the management network 10.0.99.0/24 found TCP 23 open on 14 of 20 devices.\nFinding 2: one shared administrator password is used on all devices.\nFinding 3: SNMP answers to the community string public from any address.\nFinding 4: nobody can say who changed a configuration last month.",
      },
      {
        id: "config",
        title: "Excerpt from SW-FLOOR2 (all example values)",
        kind: "log",
        body:
          "hostname SW-FLOOR2\nservice password-encryption\nenable password cisco\nusername admin password 7 0822455D0A16\nip ssh version 2\nno ip http secure-server\nip http server\nsnmp-server community public RO\nlogging host 10.0.99.20\n!\nline vty 0 15\n transport input all\n login local",
      },
      {
        id: "compliance",
        title: "Compliance report, sw-floor2",
        kind: "table",
        body:
          "Rule | Result\nip ssh version 2 | PASS\nno ip http server | FAIL (found: ip http server)\nlogging host 10.0.99.20 | PASS\ntransport input ssh (vty) | FAIL (found: transport input all)",
      },
    ],
    parts: [
      {
        id: "findings",
        kind: "multi",
        lesson: 1,
        prompt: "Which lines in the SW-FLOOR2 excerpt are hardening problems? Choose all that apply.",
        options: [
          { id: "enable", label: "enable password cisco" },
          { id: "snmp", label: "snmp-server community public RO" },
          { id: "http", label: "ip http server" },
          { id: "vty", label: "transport input all" },
          { id: "ssh", label: "ip ssh version 2" },
          { id: "log", label: "logging host 10.0.99.20" },
        ],
        answer: ["enable", "snmp", "http", "vty"],
        explanation:
          "Lesson 1 and lesson 3: enable password is stored readably and cisco is a default, public is a default SNMP community, the HTTP server should be off unless needed, and transport input all includes Telnet. SSH version 2 and central logging are the desired state.",
      },
      {
        id: "type7",
        kind: "single",
        lesson: 1,
        prompt: "A colleague says the passwords are safe because service password-encryption is on. What is the right reply?",
        options: [
          { id: "weak", label: "It only applies a weak, reversible type 7 encoding. Store secrets with enable secret and secret-type user passwords, such as scrypt where supported." },
          { id: "strong", label: "It uses strong hashing, so the configuration can be posted safely in tickets." },
          { id: "both", label: "It makes enable password as safe as enable secret." },
          { id: "banner", label: "It replaces the need for a login banner and a lockout." },
        ],
        answer: "weak",
        explanation:
          "Lesson 1: service password-encryption stops shoulder-surfing and nothing more, because type 7 is reversible. Use enable secret and secret-type account passwords, and never post configurations with type 7 values.",
      },
      {
        id: "ports",
        kind: "table",
        lesson: 2,
        prompt: "Match each AAA service to the port it uses.",
        columns: ["Port"],
        rows: [
          { id: "tacacs", label: "TACACS+", cells: [{ id: "tacacs", column: "Port" }] },
          { id: "radauth", label: "RADIUS authentication", cells: [{ id: "radauth", column: "Port" }] },
          { id: "radacct", label: "RADIUS accounting", cells: [{ id: "radacct", column: "Port" }] },
        ],
        options: [
          { id: "t49", label: "TCP 49" },
          { id: "u1812", label: "UDP 1812" },
          { id: "u1813", label: "UDP 1813" },
          { id: "u161", label: "UDP 161" },
          { id: "t22", label: "TCP 22" },
        ],
        answer: { tacacs: "t49", radauth: "u1812", radacct: "u1813" },
        explanation:
          "Lesson 2: TACACS+ uses TCP port 49, and RADIUS uses UDP 1812 for authentication and 1813 for accounting (older systems use 1645 and 1646). UDP 161 is SNMP and TCP 22 is SSH.",
      },
      {
        id: "aaa",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps in the order that turns on central sign-in without locking everyone out of a remote session.",
        items: [
          { id: "second", label: "Open a second session and confirm you can sign in with a central account and with the break-glass account" },
          { id: "authn", label: "Configure aaa authentication login default group TACACS-SERVERS local, with the local fallback last" },
          { id: "local", label: "Create the break-glass local account with a strong password" },
          { id: "servers", label: "Define both TACACS+ servers and the server group" },
          { id: "save", label: "Only then close the first session and save the configuration" },
        ],
        answer: ["local", "servers", "authn", "second", "save"],
        explanation:
          "Lesson 2: keep a fallback account, then configure servers, then authentication with a local fallback, and test in a second session before closing the one you used. A mistake with no fallback locks everyone out.",
      },
      {
        id: "protocols",
        kind: "table",
        lesson: 3,
        prompt: "Replace each insecure management protocol with the secure one the lessons teach.",
        columns: ["Use instead"],
        rows: [
          { id: "telnet", label: "Telnet", cells: [{ id: "telnet", column: "Use instead" }] },
          { id: "http", label: "HTTP web interface", cells: [{ id: "http", column: "Use instead" }] },
          { id: "snmp", label: "SNMP v2c with public", cells: [{ id: "snmp", column: "Use instead" }] },
          { id: "tftp", label: "TFTP configuration backups", cells: [{ id: "tftp", column: "Use instead" }] },
        ],
        options: [
          { id: "ssh", label: "SSH version 2" },
          { id: "https", label: "HTTPS, or turn the web interface off" },
          { id: "v3", label: "SNMPv3 with authentication and encryption (priv)" },
          { id: "scp", label: "SCP or SFTP" },
          { id: "ftp", label: "FTP" },
        ],
        answer: { telnet: "ssh", http: "https", snmp: "v3", tftp: "scp" },
        explanation:
          "Lesson 3: use SSH, HTTPS (or no web interface), SNMPv3 and SCP or SFTP. FTP sends data unprotected, like TFTP.",
      },
      {
        id: "telnetopen",
        kind: "single",
        lesson: 3,
        prompt: "SSH version 2 is already on, yet a new scan still finds TCP 23 open on SW-FLOOR2. Why, and what fixes it?",
        options: [
          { id: "vty", label: "The VTY lines still say transport input all. Set transport input ssh and add an access-class that allows only the management network." },
          { id: "ssh", label: "Enabling SSH reopens Telnet. Disable SSH again." },
          { id: "cdp", label: "CDP is listening on port 23. Turn CDP on." },
          { id: "reload", label: "The scan is wrong, because Telnet cannot be on while SSH is on." },
        ],
        answer: "vty",
        explanation:
          "Lesson 3: enabling SSH does not turn Telnet off. Restrict the VTY lines with transport input ssh and filter who may connect with an access-class. A scan of the management network with nmap shows what still answers.",
      },
      {
        id: "copp",
        kind: "single",
        lesson: 4,
        prompt: "The proposal is a CoPP policy that drops any control plane traffic over a low rate, including OSPF. What is the safe way to proceed?",
        options: [
          { id: "measure", label: "Start in a mode that only counts, read show policy-map control-plane to learn normal rates, let routing traffic transmit even when exceeded, then enforce." },
          { id: "enforce", label: "Enforce it everywhere at once, because dropping extra packets is always safe." },
          { id: "same", label: "Use one rate limit for every traffic type to keep the policy simple." },
          { id: "firewall", label: "Skip it, because a firewall in front of the device protects its control plane from internal threats." },
        ],
        answer: "measure",
        explanation:
          "Lesson 4: test first. Dropping routing hellos or management traffic with an untested policy can bring neighbours down, so count, measure real rates per class, then enforce.",
      },
      {
        id: "grep",
        kind: "single",
        lesson: 5,
        prompt: "Which command lists the backed-up configurations that still allow Telnet?",
        options: [
          { id: "l", label: "grep -l \"transport input.*telnet\\|transport input all\" backups/*.cfg" },
          { id: "L", label: "grep -L \"transport input.*telnet\\|transport input all\" backups/*.cfg" },
          { id: "ssh", label: "grep -l \"ip ssh version 2\" backups/*.cfg" },
          { id: "ls", label: "ls backups/*.cfg" },
        ],
        answer: "l",
        explanation:
          "Lesson 5: grep -l lists files that contain the pattern. grep -L lists the files that do not, which is the opposite list. Results go to a ticket queue with an owner and a due date for each device.",
      },
      {
        id: "exception",
        kind: "single",
        lesson: 6,
        prompt: "An old switch cannot support SSH version 2 and fails the compliance rule. What is the right handling?",
        options: [
          { id: "exception", label: "Record an exception with a reason, an owner and an expiry date, and plan the replacement." },
          { id: "delete", label: "Delete the rule so every device passes." },
          { id: "hide", label: "Leave it failing without a record, so the report stays short." },
          { id: "auto", label: "Push the fix to every device automatically, including that one." },
        ],
        answer: "exception",
        explanation:
          "Lesson 6: a device that must break a rule gets a documented exception with a reason, an owner and an expiry. An undocumented failure is a finding, while a documented exception is a managed risk.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "network-automation-with-python",
    slug: "automate-a-configuration-audit",
    ticket: {
      id: "NET-7201",
      title: "Automate a Configuration Audit",
      priority: "Normal",
      from: "Hana Kowalski, Network Operations Lead",
      request:
        "Every quarter someone logs in to all 50 access switches to check NTP, logging and the software version, and last quarter two switches were missed. I want a script that does the audit and tells us only about the switches that differ. Review the draft below with me and get the design right before it runs on the real network.",
      requirements: [
        "Use the evidence on this page: Hana's note, the company standard, the draft script and its run output.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Note from Hana",
        kind: "email",
        body:
          "Hi,\nThe 50 switches are in the list in inventory.csv, addresses 192.0.2.11 to 192.0.2.60. They are all Cisco IOS. The audit should only read, because the change window for fixes is separate. Our service account is in the secrets store and is loaded into the environment as NET_USER and NET_PASS when the job starts. I do not want the report to be 50 lines of 'OK'.\nThanks,\nHana",
      },
      {
        id: "standard",
        title: "Company standard for access switches",
        kind: "table",
        body:
          "Setting | Required value\nNTP server | 192.0.2.123\nLogging host | 192.0.2.124\nSoftware version | 17.9.4\nPassword encryption | service password-encryption present",
      },
      {
        id: "draft",
        title: "Draft script (excerpt)",
        kind: "log",
        body:
          "for ip in switches:\n    device = {\"device_type\": \"cisco_ios\", \"host\": ip,\n              \"username\": \"netadmin\", \"password\": \"Winter2026!\"}\n    conn = ConnectHandler(**device)\n    out = conn.send_command(\"show running-config | include ntp server\")\n    print(ip, out)\n\n(There is no error handling, no comparison with the standard, and the account details are typed into the file, which is committed to the team's repository.)",
      },
      {
        id: "run",
        title: "Output of a trial run on three lab switches",
        kind: "log",
        body:
          "192.0.2.11 ntp server 192.0.2.123\n192.0.2.12 ntp server 192.0.2.123\nTraceback (most recent call last):\n  ...\nnetmiko.exceptions.NetmikoTimeoutException: TCP connection to device failed.\n\n(The script stopped at the third switch, 192.0.2.13, which was powered off for maintenance. The remaining switches were never checked.)",
      },
    ],
    parts: [
      {
        id: "first",
        kind: "single",
        lesson: 1,
        prompt: "Why is a read-only audit the right first thing to automate?",
        options: [
          { id: "a", label: "It cannot change a device, so a mistake in the script cannot break the network, and it builds confidence before any configuration is pushed" },
          { id: "b", label: "Read-only scripts do not need SSH access" },
          { id: "c", label: "Changes cannot be automated safely at all" },
          { id: "d", label: "An audit does not need to be repeated, so it only runs once" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: start with read-only tasks such as collecting show output and auditing settings. They cannot break anything, and a script that runs every quarter is also a better record than a one-off manual check.",
      },
      {
        id: "problems",
        kind: "multi",
        lesson: 3,
        prompt: "Which problems in the draft script need fixing before it is run against 50 switches? Pick all that apply.",
        options: [
          { id: "pw", label: "The username and password are typed into a file that is committed to the repository" },
          { id: "err", label: "A switch that is down raises an exception that stops the whole run" },
          { id: "cmp", label: "It prints raw output and never compares it with the standard" },
          { id: "type", label: "It uses the device type cisco_ios, which is wrong for Cisco IOS switches" },
          { id: "ssh", label: "It uses SSH instead of Telnet" },
        ],
        answer: ["pw", "err", "cmp"],
        explanation:
          "Lessons 3 and 4: credentials come from the environment or a secrets store, a failure on one device must be caught so the others still run, and an audit compares actual values with the expected ones. cisco_ios is the correct Netmiko device type, and SSH is the right protocol.",
      },
      {
        id: "creds",
        kind: "single",
        lesson: 2,
        prompt: "Hana's service account is already loaded into the environment as NET_USER and NET_PASS. How should the script get the credentials?",
        options: [
          { id: "a", label: "Read them with os.environ[\"NET_USER\"] and os.environ[\"NET_PASS\"] in the script" },
          { id: "b", label: "Keep the password in a variable at the top of the script, but add a comment saying not to share it" },
          { id: "c", label: "Put the password in inventory.csv next to each address" },
          { id: "d", label: "Ask each engineer to type the password into the script before every run" },
        ],
        answer: "a",
        explanation:
          "Lessons 2 and 3: keep secrets out of files you save in version control, and read them from environment variables or a secrets store.",
      },
      {
        id: "flow",
        kind: "order",
        lesson: 3,
        prompt: "Put the steps of the fixed script in the order it should run them for each switch.",
        items: [
          { id: "report", label: "Add the switch to the report only if a value differs from the standard" },
          { id: "connect", label: "Connect over SSH with Netmiko, using credentials from the environment, and catch a timeout or login failure" },
          { id: "compare", label: "Compare each value with the company standard" },
          { id: "parse", label: "Turn the output into values the code can read" },
          { id: "send", label: "Send the show commands with send_command" },
        ],
        answer: ["connect", "send", "parse", "compare", "report"],
        explanation:
          "Lessons 3 and 4: connect (handling failure), run the show commands, parse the text into data, compare the data with the standard, and report only the differences.",
      },
      {
        id: "table",
        kind: "table",
        lesson: 4,
        prompt: "For each audit finding, pick how the script should treat it.",
        columns: ["Treatment"],
        rows: [
          { id: "match", label: "SW-A1 reports NTP server 192.0.2.123 (matches the standard)", cells: [{ id: "match-c", column: "Treatment" }] },
          { id: "wrong", label: "SW-A2 reports NTP server 192.0.2.99 (standard is 192.0.2.123)", cells: [{ id: "wrong-c", column: "Treatment" }] },
          { id: "down", label: "SW-A3 did not answer, so no output at all", cells: [{ id: "down-c", column: "Treatment" }] },
        ],
        options: [
          { id: "skip", label: "Leave it out of the report" },
          { id: "diff", label: "Report it as a difference from the standard" },
          { id: "fail", label: "Report it as a switch that could not be checked, so it is not assumed to be fine" },
        ],
        answer: { "match-c": "skip", "wrong-c": "diff", "down-c": "fail" },
        explanation:
          "Lessons 1 and 4: Hana does not want fifty lines of OK, so matches stay out. A wrong value is a difference. A switch that could not be reached is neither fine nor wrong; list it separately, as the failed hosts in lesson 6, or the report would look healthy while switches were missed, which is exactly what happened last quarter.",
      },
      {
        id: "scale",
        kind: "single",
        lesson: 6,
        prompt: "The audit works on three lab switches. How should it be rolled out to the 50 real ones?",
        options: [
          { id: "a", label: "Keep it read-only, run it first on a filtered group or one site, check the failed hosts list, then run it on the full inventory, with Nornir if the run is slow one switch at a time" },
          { id: "b", label: "Run it on all 50 at once and fix problems as they appear" },
          { id: "c", label: "Add configuration commands to it so it fixes the differences as it finds them" },
          { id: "d", label: "Run it only on the switches that are already compliant" },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 6: test on a small filtered group first, keep read-only checks separate from configuration tasks, look at which hosts failed before trusting the report, and use a framework like Nornir to run across the inventory in parallel.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "mpls-and-provider-networks",
    slug: "troubleshoot-a-carrier-mpls-circuit",
    ticket: {
      id: "NET-5201",
      title: "Branch Circuit Is Up but Routes Never Arrive From the Provider",
      priority: "High",
      from: "Tomas Reyes, network engineer",
      request:
        "The new MPLS circuit at the Eastside branch has been up since Tuesday, but headquarters never learns the branch network 10.2.0.0/24. The provider says their side is fine. Work out what they hand off and what our branch router actually sends.",
      requirements: [
        "Use the provider handoff sheet and the branch router output on this page.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "handoff",
        title: "Provider handoff sheet (circuit CKT-EXAMPLE-0042)",
        kind: "table",
        body:
          "Item | Value\nService | MPLS L3VPN, one VRF for the company\nPE address | 192.0.2.1/30\nCE address | 192.0.2.2/30\nPE-CE routing | eBGP, provider AS 65000, customer AS 65001\nPrefixes accepted from the customer | 10.2.0.0/24 only\nPrefix limit | 10 per session\nOther sites | Provider advertises headquarters 10.1.0.0/16",
      },
      {
        id: "bgp",
        title: "Eastside CE router output",
        kind: "log",
        body:
          "CE-EASTSIDE# show ip bgp summary\nNeighbor     V   AS  MsgRcvd MsgSent State/PfxRcd\n192.0.2.1    4 65000      52      49 1\n\nCE-EASTSIDE# show ip bgp neighbors 192.0.2.1 advertised-routes\n\nTotal number of prefixes 0\n\nCE-EASTSIDE# show ip route 10.2.0.0\nRouting entry for 10.2.0.0/24\n  Known via \"connected\", distance 0, metric 0\n  directly connected, via GigabitEthernet0/2",
      },
      {
        id: "config",
        title: "Eastside CE BGP configuration",
        kind: "log",
        body:
          "router bgp 65001\n neighbor 192.0.2.1 remote-as 65000\n neighbor 192.0.2.1 password <shared secret from the provider>\n network 10.2.0.0 mask 255.255.0.0",
      },
      {
        id: "trace",
        title: "Traceroute from the Northside branch (working circuit) to headquarters",
        kind: "log",
        body:
          "C:\\> tracert 10.1.0.20\n\n  1    <1 ms  10.3.0.1\n  2    21 ms  192.0.2.1\n  3    24 ms  10.1.0.20\n\nTrace complete.",
      },
    ],
    parts: [
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the checks in the order you should run them before opening a provider ticket.",
        items: [
          { id: "ticket", label: "Open a ticket with the circuit ID, the commands you ran and their output" },
          { id: "advert", label: "Check what the CE advertises and compare it with the allowed prefixes" },
          { id: "layer", label: "Check the interface and line protocol of the handoff port" },
          { id: "bgp", label: "Check the BGP session state with show ip bgp summary" },
          { id: "ping", label: "Ping the provider's PE address" },
        ],
        answer: ["layer", "ping", "bgp", "advert", "ticket"],
        explanation:
          "Lesson 5: work up from the physical handoff: line protocol, a ping to the PE, the routing session, then what you advertise against what the document allows, and only then open a ticket that includes your evidence.",
      },
      {
        id: "established",
        kind: "single",
        lesson: 3,
        prompt: "The BGP session is established and the circuit is up. Which output tells you whether the branch announces anything?",
        options: [
          { id: "advertised", label: "show ip bgp neighbors 192.0.2.1 advertised-routes" },
          { id: "summary", label: "show ip bgp summary, because State/PfxRcd shows what we send" },
          { id: "ping", label: "A ping to 192.0.2.1, because a reply proves routes are exchanged" },
          { id: "trace", label: "The traceroute, because it lists the provider's core routers" },
        ],
        answer: "advertised",
        explanation:
          "Lesson 3: circuit up does not mean routes exchanged. The provider sees only what the CE advertises, so an empty advertised-routes list means the CE announces nothing. State/PfxRcd counts routes received from the provider.",
      },
      {
        id: "why",
        kind: "single",
        lesson: 3,
        prompt: "Why is the advertised list empty even though the router has the network statement?",
        options: [
          { id: "nomatch", label: "The network statement is 10.2.0.0/16, but the routing table has only the connected 10.2.0.0/24, so BGP has no exact route to announce." },
          { id: "as", label: "The provider's AS number is wrong, which stops every announcement." },
          { id: "limit", label: "The prefix limit of 10 was exceeded, so the session sends nothing." },
          { id: "label", label: "MPLS labels are missing on the CE, which stops BGP." },
        ],
        answer: "nomatch",
        explanation:
          "Lesson 3: a BGP network statement needs a matching route in the routing table. The connected route is /24 and the statement says /16, so nothing matches and nothing is announced.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 3,
        prompt: "Which change on the CE fixes it in line with what was ordered?",
        options: [
          { id: "match", label: "Change the statement to network 10.2.0.0 mask 255.255.255.0, which matches the connected route and the order." },
          { id: "null", label: "Keep the /16 and add ip route 10.2.0.0 255.255.0.0 Null0, so the /16 is announced." },
          { id: "as", label: "Change the neighbor to remote-as 65001." },
          { id: "reset", label: "Ask the provider to reset the circuit." },
        ],
        answer: "match",
        explanation:
          "Lesson 3: announce the prefix with the mask that was ordered. A /16 through a Null0 route would now be announced, but the provider accepts only 10.2.0.0/24 and would filter it, so headquarters would still never learn the branch.",
      },
      {
        id: "roles",
        kind: "table",
        lesson: 1,
        prompt: "Match each router to what it does with a label.",
        columns: ["Label operation"],
        rows: [
          { id: "ingress", label: "Ingress PE (first provider router)", cells: [{ id: "ingress", column: "Label operation" }] },
          { id: "core", label: "P router in the core", cells: [{ id: "core", column: "Label operation" }] },
          { id: "php", label: "Penultimate-hop router", cells: [{ id: "php", column: "Label operation" }] },
        ],
        options: [
          { id: "push", label: "Pushes a label onto the customer's packet" },
          { id: "swap", label: "Swaps the incoming label for an outgoing one" },
          { id: "pop", label: "Pops the outer label" },
          { id: "encrypt", label: "Encrypts the packet" },
        ],
        answer: { ingress: "push", core: "swap", php: "pop" },
        explanation:
          "Lesson 1: the ingress PE pushes a label, P routers swap it without reading the IP header, and the penultimate router pops the outer label (penultimate hop popping). Labels give separation, not encryption.",
      },
      {
        id: "rdrt",
        kind: "table",
        lesson: 2,
        prompt: "Match each item of an MPLS L3VPN to its job.",
        columns: ["Job"],
        rows: [
          { id: "rd", label: "Route distinguisher (RD)", cells: [{ id: "rd", column: "Job" }] },
          { id: "rt", label: "Route target (RT)", cells: [{ id: "rt", column: "Job" }] },
          { id: "vpnv4", label: "VPNv4 address family", cells: [{ id: "vpnv4", column: "Job" }] },
          { id: "ext", label: "send-community extended", cells: [{ id: "ext", column: "Job" }] },
        ],
        options: [
          { id: "unique", label: "Makes overlapping customer prefixes unique in BGP" },
          { id: "import", label: "Decides which VRFs import a route" },
          { id: "carry", label: "Carries RD-prefixed customer routes between PEs" },
          { id: "carrying", label: "Lets the route targets travel with the routes" },
          { id: "ldp", label: "Distributes MPLS labels between neighbours" },
        ],
        answer: { rd: "unique", rt: "import", vpnv4: "carry", ext: "carrying" },
        explanation:
          "Lesson 2: the RD makes prefixes unique but does not control sharing, the RT controls import, VPNv4 carries the routes between PEs with MP-BGP, and without extended communities the RTs are not carried so nothing is imported. LDP is a separate protocol.",
      },
      {
        id: "trace",
        kind: "single",
        lesson: 1,
        prompt: "The traceroute shows only one hop between the branch and headquarters, although the provider has several routers in between. What does that tell you?",
        options: [
          { id: "hidden", label: "Nothing is broken. Providers often hide the core, for example with no mpls ip propagate-ttl, so a customer sees one hop." },
          { id: "loss", label: "Packets are skipping routers, so the provider core is faulty." },
          { id: "encrypt", label: "The traffic is encrypted, and encryption removes hops." },
          { id: "down", label: "The circuit is down and the trace is cached." },
        ],
        answer: "hidden",
        explanation:
          "Lesson 1: a missing hop in a customer traceroute does not mean something is broken, because the provider may hide its core. MPLS does not mean encryption either.",
      },
      {
        id: "service",
        kind: "table",
        lesson: 4,
        prompt: "The company is also pricing a layer 2 service. Match each carrier Ethernet service to what it gives.",
        columns: ["What it gives"],
        rows: [
          { id: "eline", label: "E-Line", cells: [{ id: "eline", column: "What it gives" }] },
          { id: "elan", label: "E-LAN", cells: [{ id: "elan", column: "What it gives" }] },
          { id: "etree", label: "E-Tree", cells: [{ id: "etree", column: "What it gives" }] },
        ],
        options: [
          { id: "p2p", label: "Point-to-point, like one long cable" },
          { id: "multi", label: "Multipoint, where all sites share one segment" },
          { id: "rooted", label: "Rooted multipoint, where leaves reach the hub but not each other" },
          { id: "l3", label: "A routed VRF per customer" },
        ],
        answer: { eline: "p2p", elan: "multi", etree: "rooted" },
        explanation:
          "Lesson 4: E-Line is point-to-point (VPWS), E-LAN is multipoint (VPLS) where many sites share one segment, and E-Tree is a rooted multipoint with a hub and leaves that cannot talk to each other.",
      },
      {
        id: "ticket",
        kind: "multi",
        lesson: 5,
        prompt: "If a provider ticket were still needed, what should it include? Choose all that apply.",
        options: [
          { id: "id", label: "The circuit ID" },
          { id: "cmds", label: "The commands you ran and their output" },
          { id: "adv", label: "The prefix you advertise compared with the prefix the order allows" },
          { id: "down", label: "A one-line message saying the circuit is down" },
          { id: "guess", label: "A guess about the provider's core configuration" },
        ],
        answer: ["id", "cmds", "adv"],
        explanation:
          "Lesson 5: a useful ticket carries the circuit ID, the tests and their output, and the comparison with the handoff document. \"The circuit is down\" with no tests is the lesson's first common mistake.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "data-center-networking",
    slug: "design-a-small-data-center-network",
    ticket: {
      id: "NET-5601",
      title: "Design a Small Data Center Network",
      priority: "High",
      from: "Tomas Ibarra, Head of Infrastructure",
      request:
        "We are fitting out a new server room for virtual machines, a distributed storage cluster and the online store. I need a network that can grow without a redesign and keeps running when a link, a switch or a power feed fails. A colleague drafted a design, but I am not sure it is right. Please review the evidence and answer each part of the design review.",
      requirements: [
        "Use the evidence on this page: Tomas's note, the traffic measurement, the draft design and the cable list.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Tomas's note",
        kind: "email",
        body:
          "Subject: New server room\n\nHi,\nThe room has six racks to start and room for more. We expect the storage cluster to replicate between racks all day, and the online store calls several internal services for every customer order. The firewall pair at the edge protects us from the internet. The room has two power feeds from separate circuits. Tomas",
      },
      {
        id: "traffic",
        title: "Traffic measured in the old server room (one busy hour)",
        kind: "table",
        body:
          "Direction | Share of traffic\nNorth-south (to and from the internet and users) | 20 percent\nEast-west (between servers in the room) | 80 percent",
      },
      {
        id: "draft",
        title: "Draft design",
        kind: "note",
        body:
          "1. Two spine switches and four leaf switches; every leaf connects to both spines.\n2. The two busiest storage servers connect directly to a spine switch to save a hop.\n3. Leaf 1 and leaf 2 are cabled together for extra bandwidth.\n4. Each server has two network cards, both plugged into the same leaf switch.\n5. Both power supplies of each switch plug into the same power distribution unit.\n6. Routing between leaves and spines uses BGP with maximum-paths 2.",
      },
      {
        id: "cables",
        title: "Cable runs to choose media for",
        kind: "table",
        body:
          "Run | Distance\nServer to the top-of-rack leaf in the same rack | 3 m\nLeaf to spine, between rows in the same room | 30 m\nLeaf to a cabinet in another building on the campus | 5 km",
      },
    ],
    parts: [
      {
        id: "design",
        kind: "single",
        lesson: 3,
        prompt: "Given the measured traffic, which design suits this room best?",
        options: [
          { id: "a", label: "Spine-leaf, because 80 percent of traffic is east-west and every pair of leaves is the same short distance apart" },
          { id: "b", label: "Three-tier, because the traffic mostly goes up to the core and out to the internet" },
          { id: "c", label: "A single large layer 2 domain across all racks, because internal traffic is trusted" },
          { id: "d", label: "Size only the internet link, because internal capacity does not matter" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: east-west traffic often far exceeds north-south, and spine-leaf suits it because traffic between any two leaves takes the same short path (leaf, spine, leaf). Measure rather than guess: here the measurement shows 80 percent east-west.",
      },
      {
        id: "flaws",
        kind: "multi",
        lesson: 2,
        prompt: "Which numbered items in the draft design break the design rules for this room? Choose all that apply.",
        options: [
          { id: "f2", label: "Item 2: servers connected directly to a spine" },
          { id: "f3", label: "Item 3: leaf 1 and leaf 2 cabled together" },
          { id: "f4", label: "Item 4: both server network cards in the same leaf" },
          { id: "f5", label: "Item 5: both power supplies on one power distribution unit" },
          { id: "f1", label: "Item 1: every leaf connected to both spines" },
          { id: "f6", label: "Item 6: BGP with maximum-paths 2 between leaves and spines" },
        ],
        answer: ["f2", "f3", "f4", "f5"],
        explanation:
          "Lessons 2 and 4: servers connect to leaves, never to spines, and leaves do not link to each other, because that breaks the uniform path length. Dual-homing both cards to one switch leaves that switch a single point of failure, and redundant devices must not share one power feed. Items 1 and 6 are exactly how a spine-leaf fabric uses all its equal-cost paths.",
      },
      {
        id: "paths",
        kind: "table",
        lesson: 2,
        prompt: "For the 2-spine, 4-leaf fabric in item 1, pick the number for each row.",
        columns: ["Number"],
        rows: [
          { id: "links", label: "Leaf-to-spine links in the fabric", cells: [{ id: "links", column: "Number" }] },
          { id: "paths", label: "Equal-cost paths between two leaves", cells: [{ id: "paths", column: "Number" }] },
          { id: "left", label: "Paths left between two leaves after one spine fails", cells: [{ id: "left", column: "Number" }] },
        ],
        options: [
          { id: "n1", label: "1" },
          { id: "n2", label: "2" },
          { id: "n6", label: "6" },
          { id: "n8", label: "8" },
        ],
        answer: { links: "n8", paths: "n2", left: "n1" },
        explanation:
          "Lesson 2: every leaf links to every spine, so 4 leaves times 2 spines gives 8 links. Each leaf has one path through each spine, so two between any pair of leaves. If a spine fails, one path remains and the fabric keeps running at reduced capacity.",
      },
      {
        id: "oversub",
        kind: "single",
        lesson: 1,
        prompt: "A leaf has 48 server ports at 10 Gbps and four uplinks at 40 Gbps. What is its oversubscription ratio?",
        options: [
          { id: "a", label: "3:1, since 480 Gbps of server capacity shares 160 Gbps of uplink" },
          { id: "b", label: "12:1, since 48 ports share 4 uplinks" },
          { id: "c", label: "1:3, since the uplinks are faster than the server ports" },
          { id: "d", label: "1:1, since every port has a cable" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: oversubscription is the ratio of downstream capacity to upstream capacity. Compare capacities, not port counts: 48 x 10 = 480 Gbps down and 4 x 40 = 160 Gbps up, which is 3:1.",
      },
      {
        id: "media",
        kind: "table",
        lesson: 5,
        prompt: "Choose the cabling for each run.",
        columns: ["Media"],
        rows: [
          { id: "server", label: "Server to the top-of-rack leaf, 3 m", cells: [{ id: "server", column: "Media" }] },
          { id: "row", label: "Leaf to spine between rows, 30 m", cells: [{ id: "row", column: "Media" }] },
          { id: "campus", label: "Leaf to a cabinet in another building, 5 km", cells: [{ id: "campus", column: "Media" }] },
        ],
        options: [
          { id: "dac", label: "Direct attach copper (DAC)" },
          { id: "mm", label: "Multimode fibre, with transceivers that match it" },
          { id: "sm", label: "Single-mode fibre" },
          { id: "cat", label: "Cat 6A twisted pair" },
        ],
        answer: { server: "dac", row: "mm", campus: "sm" },
        explanation:
          "Lesson 5: DAC suits runs of a few metres inside or between adjacent racks, multimode fibre suits shorter links inside a building, and single-mode reaches kilometres. Cat 6A is limited to 100 m for 10GBASE-T, and the transceivers at each end must match the fibre type and the standard.",
      },
      {
        id: "optics",
        kind: "order",
        lesson: 5,
        prompt: "A leaf-to-spine link shows errors. Put the checks in a sensible order, before anyone replaces a switch.",
        items: [
          { id: "replace", label: "Replace the transceiver or the fibre patch cord if the light level is still out of range" },
          { id: "clean", label: "Clean the fibre connectors at both ends and reconnect them" },
          { id: "read", label: "Read the light levels with show interfaces transceiver" },
          { id: "switch", label: "Replace the switch only if the link is still bad with known-good optics and cabling" },
        ],
        answer: ["read", "clean", "replace", "switch"],
        explanation:
          "Lesson 5: read the transmit and receive power first; a low receive power points to a dirty connector, a bad patch cord or a broken fibre. Dust is a common cause, so clean the connectors before swapping parts, and replace the switch last.",
      },
      {
        id: "test",
        kind: "single",
        lesson: 4,
        prompt: "How should the team prove, before go-live, that a server survives the loss of one leaf switch?",
        options: [
          { id: "a", label: "Dual-home the server across two leaves with link aggregation, then in a maintenance window unplug one link and confirm traffic continues with at most a brief interruption" },
          { id: "b", label: "Trust the design on paper, because redundancy that is drawn always works" },
          { id: "c", label: "Plug both cards into the same leaf, and test by reading the bond status once" },
          { id: "d", label: "Test only in production after an outage actually happens" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: dual-home servers to two different switches, using link aggregation across both (MLAG or an equivalent), and rehearse the failure. Redundancy that has never been tested may not work, and checking the bond (for example cat /proc/net/bonding/bond0) shows the member links' state.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "incident-leadership-and-major-outages",
    slug: "run-the-bridge-call-headquarters-is-down",
    ticket: {
      id: "NET-6901",
      title: "Run the Bridge Call: Headquarters Is Down",
      priority: "Critical",
      from: "Priya Raman, IT Director",
      request:
        "Headquarters lost all connectivity at 09:12 and the reports coming in disagree. Please lead the incident: set up the response, keep the executive team informed, restore service and open the carrier ticket. Afterwards, plan the review.",
      requirements: [
        "Use the alarm summary, the bridge call chat and the circuit record on this page. All names, times and IDs are examples.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "alarms",
        title: "Alarm summary (example)",
        kind: "log",
        body:
          "09:12 HQ-EDGE1 Gi0/0/0 line protocol down\n09:12 HQ-EDGE1 BGP neighbor 192.0.2.1 Down (interface down)\n09:13 Branch sites: all reachable, internet and data centre fine\n09:14 Help desk: 31 calls, all from headquarters (about 400 staff)\n09:20 Front desk: card payments work offline, no new online bookings",
      },
      {
        id: "chat",
        title: "Bridge call chat (example)",
        kind: "note",
        body:
          "Sam (WAN): I am on HQ-EDGE1 now. I think it is the fibre.\nAlex (service desk): The CEO asked me for a time for a fix.\nJo (network): I am also about to restart HQ-EDGE1 to see if it clears.\nMarcus (director): Who is running this? I want an update at 09:45.\nPriya (IT Director): Nobody is in charge yet. We need to fix that.",
      },
      {
        id: "circuit",
        title: "Circuit record (example IDs)",
        kind: "table",
        body:
          "Item | Value\nPrimary circuit ID | CKT-48210\nCarrier support | 0800 555 0100 (example), account ACC-7731\nSite | 1 Example Street, HQ\nBackup | LTE router HQ-LTE1, installed, last tested 14 months ago\nSLA | Severity 1: 4 hour repair target",
      },
    ],
    parts: [
      {
        id: "roles",
        kind: "table",
        lesson: 1,
        prompt: "Assign the roles. For each person, choose the role that fits the bridge call.",
        columns: ["Role"],
        rows: [
          { id: "priya", label: "Priya Raman", cells: [{ id: "priya", column: "Role" }] },
          { id: "sam", label: "Sam (WAN engineer)", cells: [{ id: "sam", column: "Role" }] },
          { id: "alex", label: "Alex (service desk)", cells: [{ id: "alex", column: "Role" }] },
          { id: "jo", label: "Jo (network engineer)", cells: [{ id: "jo", column: "Role" }] },
        ],
        options: [
          { id: "ic", label: "Incident commander" },
          { id: "tech", label: "Technical lead" },
          { id: "comms", label: "Communications lead" },
          { id: "scribe", label: "Scribe" },
        ],
        answer: { priya: "ic", sam: "tech", alex: "comms", jo: "scribe" },
        explanation:
          "Lesson 1: the commander coordinates and decides without typing on devices, the technical lead investigates and changes, the communications lead speaks to stakeholders, and the scribe records the timeline. Putting Jo, who wanted to restart the router, on the timeline also stops two people changing the same device.",
      },
      {
        id: "declare",
        kind: "single",
        lesson: 1,
        prompt: "What should Priya say first when she takes command?",
        options: [
          { id: "a", label: "Declare a severity 1, say she is incident commander, name the roles, state the impact since 09:12 and give the time of the next update" },
          { id: "b", label: "Ask everybody to try fixing whatever they think is wrong and report back" },
          { id: "c", label: "Log in to HQ-EDGE1 herself so she can see the fault first-hand" },
          { id: "d", label: "Wait until the cause is known before announcing anything" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: declaring the incident starts the process and tells everyone who is in charge. The commander does not debug, and a bridge call opens with the roles, the impact and the next checkpoint.",
      },
      {
        id: "scope",
        kind: "multi",
        lesson: 3,
        prompt: "Which facts in the alarm summary narrow the scope? Choose all that apply.",
        options: [
          { id: "a", label: "Only headquarters is affected; branches, internet and the data centre are fine" },
          { id: "b", label: "The WAN interface on HQ-EDGE1 shows line protocol down" },
          { id: "c", label: "The BGP neighbour went down at the same moment as the interface" },
          { id: "d", label: "Sam thinks it is the fibre" },
          { id: "e", label: "31 calls arrived in two minutes" },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: scope is one site, one interface and a BGP session that dropped with it, which points at the circuit and not at configuration. A guess is not evidence, and a count of calls shows impact, not scope.",
      },
      {
        id: "triage",
        kind: "order",
        lesson: 3,
        prompt: "Put Priya's decisions in the order the triage lesson recommends.",
        items: [
          { id: "backup", label: "Fail over to the LTE backup link and confirm staff can reach the data centre" },
          { id: "logs", label: "Save the interface status and logging output from HQ-EDGE1 before anything is restarted" },
          { id: "changes", label: "Check the change calendar and carrier maintenance notices" },
          { id: "carrier", label: "Open the carrier ticket for the circuit" },
          { id: "review", label: "Leave the deeper root cause analysis for the review" },
        ],
        answer: ["changes", "logs", "backup", "carrier", "review"],
        explanation:
          "Lesson 3: ask what changed, keep the evidence, then mitigate, because service comes before understanding. Chase the carrier once service is back, and leave the deeper analysis for the review. Restarting the router first would have cleared the logs.",
      },
      {
        id: "restart",
        kind: "single",
        lesson: 3,
        prompt: "Jo is about to restart HQ-EDGE1 \"to see if it clears\" and Sam is about to change the BGP configuration. What does the commander do?",
        options: [
          { id: "a", label: "Let both go ahead at once to save time" },
          { id: "b", label: "Hold both, save the logs, and allow one change at a time with the technical lead owning it and the scribe recording it" },
          { id: "c", label: "Restart the router straight away because the interface is already down" },
          { id: "d", label: "Tell them to stop and not touch anything until the carrier replies" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: change one thing at a time and keep evidence before a reboot. Lesson 1: changes are tracked by one technical lead. Making no change at all would leave staff down when a backup link is available.",
      },
      {
        id: "update",
        kind: "single",
        lesson: 2,
        prompt: "Alex sends the 09:45 update to the executive team. Which message is best?",
        options: [
          { id: "a", label: "09:45 update. Headquarters has had no network connectivity since 09:12 and about 400 staff are affected. Card payments at the front desk are working offline. We are investigating the carrier circuit. Next update 10:15, sooner if anything changes." },
          { id: "b", label: "BGP is down on HQ-EDGE1 because the fibre is cut. We expect to fix it within the hour." },
          { id: "c", label: "No update yet. We will tell you when we know the cause." },
          { id: "d", label: "Sam, Jo and Priya are all working on it and are checking the router, the carrier and the backup link." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: say what is known, who is affected and when you will report again, in plain language and without guessing the cause or promising a fix time. Silence and technical detail both fail the audience.",
      },
      {
        id: "carrier",
        kind: "multi",
        lesson: 4,
        prompt: "Priya's team has proved the router interface and the optic are fine. Which details should the carrier call start with? Choose all that apply.",
        options: [
          { id: "a", label: "Circuit ID CKT-48210, account ACC-7731 and the site address" },
          { id: "b", label: "The fault began at 09:12 and what your own checks showed" },
          { id: "c", label: "Severity 1: the site is fully down and about 400 staff are affected" },
          { id: "d", label: "A request for the ticket number, an estimated time to repair and the time of the next update" },
          { id: "e", label: "Who on your team caused the problem" },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 4: have the circuit ID and account ready, show your own checks first, state severity and impact, and ask for a ticket number, a repair estimate and the next update. Blame is not useful on a carrier call.",
      },
      {
        id: "review",
        kind: "table",
        lesson: 5,
        prompt: "After service is restored, sort each item from the incident into the right section of the blameless review.",
        columns: ["Section"],
        rows: [
          { id: "single", label: "Headquarters depended on one carrier circuit", cells: [{ id: "single", column: "Section" }] },
          { id: "backup", label: "The LTE backup took over within minutes", cells: [{ id: "backup", column: "Section" }] },
          { id: "test", label: "Test the LTE backup quarterly. Owner: network team. Due: end of next quarter.", cells: [{ id: "test", column: "Section" }] },
          { id: "alert", label: "The carrier loss alert reached the team late", cells: [{ id: "alert", column: "Section" }] },
        ],
        options: [
          { id: "factor", label: "Contributing factor" },
          { id: "well", label: "What went well" },
          { id: "action", label: "Action item" },
          { id: "blame", label: "Person to blame" },
        ],
        answer: { single: "factor", backup: "well", test: "action", alert: "factor" },
        explanation:
          "Lesson 5: a review lists several contributing factors across design and detection, keeps what worked, and ends with actions that have an owner and a due date. Naming a person is not part of it.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "troubleshooting-methodology",
    slug: "work-a-network-outage-ticket",
    ticket: {
      id: "NET-67001",
      title: "Work a Network Outage Ticket",
      priority: "Critical",
      from: "Hugo Brandt, Floor 4 Operations Lead",
      request:
        "Nobody on floor 4 has had network access since 08:30. Printers and the shared drive are gone too. Please get the floor working and leave notes my team and yours can read afterwards. Work it methodically: we do not want a second outage from a hurried fix.",
      requirements: [
        "Use the evidence on this page: Hugo's ticket, the change record, the tests run from the floor and the switch output.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "ticket",
        title: "Hugo's ticket and the first calls",
        kind: "email",
        body:
          "Subject: Floor 4 is down\n\nStarted around 08:30 when people arrived. Floor 4 laptops show \"no internet\" and cannot open the shared drive. Floors 2 and 3 are fine. Wi-Fi on floor 4 works for phones. Wired desks on floor 4 are all affected, including Aisha's. Everything worked on Friday.\nHugo",
      },
      {
        id: "change",
        title: "Change record",
        kind: "table",
        body:
          "Change | When | What\nCHG-2087 | Sunday 19:00 to 21:00 | Replace access switch ldn-sw-access-04 (floor 4) with a new unit. Configuration restored from the template. Verified: switch pings.\nCHG-2090 | Monday 07:00 | Update the guest Wi-Fi password (not related)",
      },
      {
        id: "tests",
        title: "Tests from a floor 4 desk (VLAN 40, 10.30.40.0/24)",
        kind: "log",
        body:
          "C:\\> ipconfig\n   IPv4 Address . . . : 10.30.40.57\n   Subnet Mask . . . . : 255.255.255.0\n   Default Gateway . . : 10.30.40.1\n\nC:\\> ping 10.30.40.1\nRequest timed out.\nRequest timed out.\nRequest timed out.\nRequest timed out.\n\nSame test from a laptop on VLAN 30 plugged into the same switch:\nC:\\> ping 10.30.30.1\nReply from 10.30.30.1: bytes=32 time=1ms TTL=255",
      },
      {
        id: "switch",
        title: "ldn-sw-access-04",
        kind: "log",
        body:
          "ldn-sw-access-04# show vlan brief\nVLAN Name      Status   Ports\n30   staff     active   Gi1/0/13-24\n40   floor4    active   Gi1/0/25-36\n\nldn-sw-access-04# show interfaces trunk\nPort      Mode  Encapsulation  Status    Native vlan\nGi1/0/48  on    802.1q         trunking  1\n\nPort      Vlans allowed on trunk\nGi1/0/48  30\n\nPort      Vlans allowed and active in management domain\nGi1/0/48  30\n\nPort      Vlans in spanning tree forwarding state and not pruned\nGi1/0/48  30",
      },
    ],
    parts: [
      {
        id: "statement",
        kind: "single",
        lesson: 1,
        prompt: "Which is the best problem statement to put at the top of the ticket?",
        options: [
          { id: "a", label: "The network is down on floor 4" },
          { id: "b", label: "Wired desks on floor 4 have had no connectivity since 08:30 today, including the gateway; floors 2 and 3 and floor 4 Wi-Fi work; everything worked on Friday" },
          { id: "c", label: "The new switch on floor 4 is faulty and must be replaced again" },
          { id: "d", label: "Aisha's laptop cannot reach the internet" },
        ],
        answer: "b",
        explanation:
          "Lesson 1: a useful statement names who is affected, what fails, since when and what still works. \"The network is down\" is a report, and a cause such as \"the new switch is faulty\" is a theory that has not been tested yet.",
      },
      {
        id: "scope",
        kind: "table",
        lesson: 1,
        prompt: "Scope the impact. What does each observation point toward?",
        columns: ["Observation", "Points toward"],
        rows: [
          { id: "floors", label: "Floors 2 and 3 are unaffected", cells: [{ id: "floors", column: "Points toward" }] },
          { id: "wifi", label: "Floor 4 phones on Wi-Fi still work", cells: [{ id: "wifi", column: "Points toward" }] },
          { id: "all", label: "Every wired desk on floor 4 fails, not one", cells: [{ id: "all", column: "Points toward" }] },
        ],
        options: [
          { id: "notcore", label: "Not a fault in the core or a shared service such as DNS for the whole company" },
          { id: "notwifi", label: "Not the internet or core, so look at the wired path of floor 4 (switch, uplink, VLAN)" },
          { id: "shared", label: "Something shared by all wired desks on the floor, not one cable or laptop" },
          { id: "user", label: "A single user's laptop" },
        ],
        answer: { floors: "notcore", wifi: "notwifi", all: "shared" },
        explanation:
          "Lesson 1: the size of the affected group points to the cause: one cable, a switch, a router or a shared service. Everyone wired on floor 4 and nobody elsewhere points at what floor 4 wired desks share.",
      },
      {
        id: "method",
        kind: "single",
        lesson: 2,
        prompt: "A desk on floor 4 has the right address, mask and gateway. Using divide and conquer, what is the best first test?",
        options: [
          { id: "a", label: "Check the website the user wants to open" },
          { id: "b", label: "Ping the default gateway 10.30.40.1 by IP address" },
          { id: "c", label: "Replace the patch cable first, because the problem must be physical" },
          { id: "d", label: "Ping a website by name, so that name resolution is tested at the same time" },
        ],
        answer: "b",
        explanation:
          "Lesson 2: start in the middle with a ping to the default gateway. If it fails, work down (link, VLAN, address); if it works, work up. Testing by name mixes a DNS fault with a connectivity fault, and the working VLAN 30 laptop on the same switch already suggests the cable is not the problem.",
      },
      {
        id: "compare",
        kind: "single",
        lesson: 3,
        prompt: "The VLAN 30 laptop reaches its gateway through the same switch and uplink, but the VLAN 40 desk does not. What does that comparison tell you?",
        options: [
          { id: "a", label: "The uplink and switch are working for VLAN 30, so look for what is different about VLAN 40 on the path" },
          { id: "b", label: "The core router is down" },
          { id: "c", label: "Both VLANs are broken, because the same switch is involved" },
          { id: "d", label: "The VLAN 40 desks all have a duplicate IP address" },
        ],
        answer: "a",
        explanation:
          "Lessons 2 and 3: a working host on the same switch is a baseline, and the difference between it and the failing host is often the cause. The shared switch and trunk work for VLAN 30, so the fault is specific to VLAN 40.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 4,
        prompt: "Write the hypothesis as a prediction and read the evidence. Which is the best-supported cause?",
        options: [
          { id: "a", label: "The access ports Gi1/0/25-36 are in the wrong VLAN" },
          { id: "b", label: "VLAN 40 exists on the new switch but is missing from the allowed list of trunk Gi1/0/48, so its traffic never reaches the gateway" },
          { id: "c", label: "The trunk is down, because it shows trunking" },
          { id: "d", label: "The guest Wi-Fi password change on Monday broke wired access" },
        ],
        answer: "b",
        explanation:
          "Lesson 4: a good hypothesis predicts what you will see. If VLAN 40 is not allowed on the trunk, VLAN 40 hosts fail while VLAN 30 hosts work, which matches. The ports are in VLAN 40 and the trunk is up, and CHG-2090 is unrelated.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 4,
        prompt: "Put the work in the order the lessons recommend, from the first step to the last.",
        items: [
          { id: "verify", label: "Test from a floor 4 desk and ask the user to confirm it works" },
          { id: "readonly", label: "Run read-only checks: show vlan brief and show interfaces trunk" },
          { id: "define", label: "Write the problem statement and check the change record" },
          { id: "document", label: "Update the ticket with cause, fix and follow-up" },
          { id: "save", label: "Save the configuration and note how to roll back" },
          { id: "change", label: "Make the single change to the trunk's allowed list" },
        ],
        answer: ["define", "readonly", "save", "change", "verify", "document"],
        explanation:
          "Lessons 1 and 4: understand the problem, test with read-only commands first, save the configuration and write the rollback before changing anything, make one change, verify the original symptom is gone and confirm with the user, then document.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 4,
        prompt: "Which command adds VLAN 40 to the trunk without disturbing the VLANs already carried?",
        options: [
          { id: "a", label: "interface GigabitEthernet1/0/48, then: switchport trunk allowed vlan 40" },
          { id: "b", label: "interface GigabitEthernet1/0/48, then: switchport trunk allowed vlan add 40" },
          { id: "c", label: "interface GigabitEthernet1/0/48, then: shutdown, then no shutdown" },
          { id: "d", label: "interface GigabitEthernet1/0/48, then: switchport trunk native vlan 40" },
        ],
        answer: "b",
        explanation:
          "Lesson 4: the command is add, not a bare list. Without add, the new list replaces the old one and removes VLAN 30 from the trunk, which would turn one fault into another. Bouncing the interface changes nothing about the allowed list.",
      },
      {
        id: "note",
        kind: "table",
        lesson: 5,
        prompt: "Sort these lines into the right section of the closing ticket note.",
        columns: ["Line", "Section"],
        rows: [
          { id: "cause", label: "VLAN 40 was missing from the trunk Gi1/0/48 allowed list after CHG-2087", cells: [{ id: "cause", column: "Section" }] },
          { id: "fix", label: "Added VLAN 40 to the allowed list at 09:40 with switchport trunk allowed vlan add 40 and saved the configuration", cells: [{ id: "fix", column: "Section" }] },
          { id: "checked", label: "Floor 4 desks reach the gateway and the shared drive; floors 2 and 3 unaffected", cells: [{ id: "checked", column: "Section" }] },
          { id: "follow", label: "Add a trunk VLAN check to the switch replacement checklist", cells: [{ id: "follow", column: "Section" }] },
        ],
        options: [
          { id: "cause", label: "Cause (root cause)" },
          { id: "fix", label: "Fix" },
          { id: "checked", label: "Checked (verification)" },
          { id: "follow", label: "Follow-up" },
        ],
        answer: { cause: "cause", fix: "fix", checked: "checked", follow: "follow" },
        explanation:
          "Lesson 5: a good ticket update states the symptom, scope, cause, fix and how you verified it. Recording the root cause (the change that left VLAN 40 off the trunk), not only \"fixed\", is what lets someone prevent a repeat, and the follow-up describes the process gap without blaming a person.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "network-design-and-capacity-planning",
    slug: "design-the-network-for-a-growing-company",
    ticket: {
      id: "NET-7501",
      title: "Design the Network for a Growing Company",
      priority: "High",
      from: "Tomas Rivera, Director of Operations",
      request:
        "We are going from 120 to about 250 staff across three sites over the next two years, and the CEO wants a network that does not fall over when we do. Use the requirements and the usage figures below to make the design choices, and be ready to justify each one to the board.",
      requirements: [
        "Use the evidence on this page: Tomas's note, the requirements table, the site and usage figures, and the current outage history.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Note from Tomas",
        kind: "email",
        body:
          "Hi,\nThe three sites are Headquarters, Riverside and Lakeside. Most staff are at Headquarters, where the servers also are. The order system must stay up in business hours, and a day-long outage costs us more than anything else we could buy. We have one internet line at each site today. I want a design document at the end of this that I can hand to the board without a lecture.\nThanks,\nTomas",
      },
      {
        id: "reqs",
        title: "Requirements gathered from the department heads",
        kind: "table",
        body:
          "Requirement | Source | Measure\nOrder system available in business hours | Operations | 99.9% a month\nVoice calls must be clear | Sales | Voice not delayed by large downloads\nCover two years of growth | Finance | About 250 staff\nStaff reach the servers from every site | Everyone | Under 50 ms to the servers\nNew sites should be easy to add | Operations | Same design repeated",
      },
      {
        id: "sites",
        title: "Sites and current traffic",
        kind: "table",
        body:
          "Site | Staff now | Staff in 2 years | Busy-hour traffic to servers now\nHeadquarters | 80 | 150 | 180 Mbps\nRiverside | 25 | 60 | 40 Mbps\nLakeside | 15 | 40 | 22 Mbps\n\nWAN circuits today: Riverside 100 Mbps, Lakeside 50 Mbps. Traffic has grown about 30% a year for two years.",
      },
      {
        id: "outages",
        title: "Single points of failure found in the current network",
        kind: "log",
        body:
          "HQ: one core switch carries every VLAN and the server connections.\nHQ: one internet line, no backup.\nRiverside: one switch and one WAN circuit to HQ.\nLast year: the HQ core switch's power supply failed; the whole company was offline for 9 hours until a replacement arrived.",
      },
    ],
    parts: [
      {
        id: "reqs",
        kind: "single",
        lesson: 1,
        prompt: "Which requirement is the one the design must be able to prove with a number, and why?",
        options: [
          { id: "a", label: "The order system's 99.9% a month, because it is measurable and tied to a cost to the business, so redundancy can be justified against it" },
          { id: "b", label: "New sites should be easy to add, because it has no measure" },
          { id: "c", label: "Whichever requirement the vendor prefers" },
          { id: "d", label: "Cover two years of growth, because Finance wrote it" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: turn each requirement into something you can measure, such as an availability target, and tie it to the business impact. That is what lets you justify spending on redundancy.",
      },
      {
        id: "layers",
        kind: "table",
        lesson: 2,
        prompt: "Place each device or function in the layer of the hierarchical design where it belongs.",
        columns: ["Layer"],
        rows: [
          { id: "pc", label: "Switches that staff desks and phones plug into", cells: [{ id: "pc-c", column: "Layer" }] },
          { id: "agg", label: "Switches that gather the access switches in each building and apply policy between VLANs", cells: [{ id: "agg-c", column: "Layer" }] },
          { id: "core", label: "A fast backbone that connects the buildings and the server area", cells: [{ id: "core-c", column: "Layer" }] },
        ],
        options: [
          { id: "access", label: "Access layer" },
          { id: "dist", label: "Distribution layer" },
          { id: "core", label: "Core layer" },
        ],
        answer: { "pc-c": "access", "agg-c": "dist", "core-c": "core" },
        explanation:
          "Lesson 2: the access layer connects endpoints, the distribution layer aggregates access switches and applies policy and routing between VLANs, and the core moves traffic quickly between distribution blocks and the servers. A small site can collapse distribution and core into one layer, but only if it is built as a pair.",
      },
      {
        id: "spof",
        kind: "multi",
        lesson: 3,
        prompt: "Which changes remove the single points of failure that caused last year's outage and protect the order system? Pick all that apply.",
        options: [
          { id: "core", label: "Replace the single HQ core switch with a pair, with each server and access switch connected to both" },
          { id: "isp", label: "Add a second internet line from a different provider at Headquarters, with automatic failover" },
          { id: "wan", label: "Add a second WAN path from each site to Headquarters, ideally over a different carrier" },
          { id: "psu", label: "Buy a faster single core switch with a longer warranty" },
          { id: "label", label: "Label the cables more clearly" },
        ],
        answer: ["core", "isp", "wan"],
        explanation:
          "Lesson 3: redundancy means removing each single point of failure with a second, independent path or device. A faster single switch is still one failure, and labels help recovery but do not give a second path.",
      },
      {
        id: "capacity",
        kind: "single",
        lesson: 4,
        prompt: "Riverside's busy-hour traffic is 40 Mbps on a 100 Mbps circuit, growing 30% a year, and staff will go from 25 to 60. What should the design do about the circuit?",
        options: [
          { id: "a", label: "Plan the next circuit size from the growth: 40 Mbps at 30% a year is about 68 Mbps in two years from traffic growth alone, and about 97 Mbps once you keep the usual 70% headroom, before counting the staff increase, so a 100 Mbps circuit will not last and a larger one should be planned" },
          { id: "b", label: "Keep 100 Mbps, because 40 Mbps is below it and nothing will change" },
          { id: "c", label: "Choose the smallest circuit available, because Riverside is a small site" },
          { id: "d", label: "Wait for users to complain, then buy more" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: plan from the busy-hour peak, apply the growth rate, and divide by the headroom threshold (about 70%) so bursts and failover still fit. 40 Mbps x 1.3 x 1.3 is about 68 Mbps, and 68 / 0.7 is about 97 Mbps, already at the limit of a 100 Mbps circuit before the staff increase is counted.",
      },
      {
        id: "doc",
        kind: "order",
        lesson: 5,
        prompt: "Put the sections of the design document in the order the board will most easily follow them.",
        items: [
          { id: "design", label: "The design in layers, with diagrams" },
          { id: "summary", label: "A one-page summary: purpose, main decisions and cost" },
          { id: "plan", label: "The implementation plan, risks and open questions" },
          { id: "reqs", label: "The requirements and assumptions each decision links to" },
          { id: "why", label: "The reasons for each choice and the alternatives rejected" },
        ],
        answer: ["summary", "reqs", "design", "why", "plan"],
        explanation:
          "Lesson 5: start with a one-page summary because many readers read nothing else, then the requirements and assumptions, then the design in layers, then the reasons and alternatives, and finish with the implementation plan, risks and open questions.",
      },
      {
        id: "domains",
        kind: "single",
        lesson: 6,
        prompt: "Tomas asks, \"If the Riverside switch fails, what do we lose?\" What kind of analysis answers that, and what should the design aim for?",
        options: [
          { id: "a", label: "Failure domain analysis: list what each device or link takes down when it fails, and keep each failure domain small, so one switch affects one area and not the whole company" },
          { id: "b", label: "Speed testing the Riverside link" },
          { id: "c", label: "Naming the busiest switch in the network" },
          { id: "d", label: "A cost analysis, because cheaper switches fail less" },
        ],
        answer: "a",
        explanation:
          "Lesson 6: a failure domain is everything that fails together. The design should show what each failure affects and keep those domains small, so the 9-hour company-wide outage cannot repeat.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "network-monitoring",
    slug: "set-up-monitoring-before-the-next-outage",
    ticket: {
      id: "NET-64001",
      title: "Set Up Monitoring Before the Next Outage",
      priority: "High",
      from: "Priya Nair, Head of IT Operations",
      request:
        "Last Tuesday the Eastside branch could barely use the order system for two hours, and we heard about it from the branch manager, not from our tools. Our only monitor pings the branch router and it never went red. Please design the monitoring so we know first: what to check, how to collect it, when to alert and how to plan the next upgrade.",
      requirements: [
        "Use the evidence on this page: Priya's note, the branch facts, the SNMP configuration on the branch router and the usage history.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: We found out from a customer-facing manager again\n\nLast Tuesday from about 14:00 to 16:00 the Eastside branch said the order system was crawling. The branch router EAST-R1 answered our ping the whole time, so the monitor stayed green. Afterwards we found the WAN link was full because a photo sync job was uploading to the internet. We are a team of five for about 12 switches, 3 routers and 2 firewalls. We already run nothing else for monitoring.\nPriya",
      },
      {
        id: "branch",
        title: "Eastside branch facts",
        kind: "table",
        body:
          "Item | Value\nBusiness need | Staff can reach the order system at headquarters\nBranch router | EAST-R1, 192.0.2.1\nWAN link | EAST-R1 Gi0/0/1, 200 Mbps\nMonitoring server | 192.0.2.50, in the headquarters server room\nDNS server for the branch | 192.0.2.53\nSyslog collector | 192.0.2.50",
      },
      {
        id: "snmp",
        title: "What is configured on EAST-R1 today",
        kind: "log",
        body:
          "snmp-server community public RO\nsnmp-server community private RW\nsnmp-server host 192.0.2.50 version 2c public\n\nEAST-R1# show snmp\nChassis: FTX0000EXAMPLE\n0 SNMP packets input\n0 SNMP packets output",
      },
      {
        id: "history",
        title: "WAN outbound usage on Gi0/0/1 (95th percentile per month, Mbps)",
        kind: "table",
        body:
          "Month | 95th percentile outbound\nSeptember | 90\nOctober | 96\nNovember | 102\nDecember | 108\n\nPlanning limit: 75 percent of 200 Mbps. A circuit upgrade takes about 12 weeks to be delivered.",
      },
    ],
    parts: [
      {
        id: "checks",
        kind: "multi",
        lesson: 1,
        prompt: "Start from what the business needs. Which checks belong in the first monitoring set for the branch? Choose every correct one.",
        options: [
          { id: "ping", label: "Ping of EAST-R1, to show whether the router is reachable" },
          { id: "util", label: "State and utilization of the WAN interface Gi0/0/1" },
          { id: "errors", label: "Error and discard counters on the WAN interface" },
          { id: "dns", label: "A DNS query answered by 192.0.2.53 from inside the branch" },
          { id: "syslog", label: "Syslog from EAST-R1, to catch link and neighbour changes" },
          { id: "everything", label: "Every value the router offers, polled every ten seconds" },
        ],
        answer: ["ping", "util", "errors", "dns", "syslog"],
        explanation:
          "Lesson 1: a small branch set covers reachability, load, link health, a key service and events. Ping alone is what failed last Tuesday, because a device can answer ping while its uplink is saturated. Collecting everything and looking at nothing is a listed mistake.",
      },
      {
        id: "snmp-fix",
        kind: "multi",
        lesson: 2,
        prompt: "Review the SNMP configuration. Which changes should you make? Choose every correct one.",
        options: [
          { id: "v3", label: "Move to an SNMPv3 user with authentication and encryption (authPriv)" },
          { id: "communities", label: "Remove the default communities public and private" },
          { id: "readonly", label: "Give the monitoring user a read-only view, with no write access" },
          { id: "acl", label: "Allow only the monitoring server 192.0.2.50 to query the router, with an access list" },
          { id: "rw", label: "Keep the RW community so the monitor can fix problems itself" },
          { id: "v2c", label: "Keep version 2c because the community string works like a password" },
        ],
        answer: ["v3", "communities", "readonly", "acl"],
        explanation:
          "Lesson 2: the defaults public and private and write access are listed mistakes, and v1 and v2c send the community string in clear text. Use SNMPv3 authPriv, read-only access, and an access list so only the monitoring server can query the device.",
      },
      {
        id: "snmp-table",
        kind: "table",
        lesson: 2,
        prompt: "Match each need to the SNMP feature that fits it best.",
        columns: ["Need", "Feature"],
        rows: [
          { id: "linkdown", label: "Learn within seconds that a WAN link went down", cells: [{ id: "linkdown", column: "Feature" }] },
          { id: "slow", label: "Notice that a device has quietly stopped answering", cells: [{ id: "slow", column: "Feature" }] },
          { id: "rate", label: "Turn the always-increasing interface byte counter into a rate", cells: [{ id: "rate", column: "Feature" }] },
          { id: "fast", label: "Count traffic correctly on a 10 Gbps link", cells: [{ id: "fast", column: "Feature" }] },
        ],
        options: [
          { id: "trap", label: "A trap or inform sent by the device (UDP 162)" },
          { id: "poll", label: "Regular polling by the manager (UDP 161)" },
          { id: "diff", label: "Poll twice and divide the difference by the time between polls" },
          { id: "hc", label: "The 64-bit counters (ifHCInOctets and ifHCOutOctets)" },
        ],
        answer: { linkdown: "trap", slow: "poll", rate: "diff", fast: "hc" },
        explanation:
          "Lesson 2: traps give speed, and polling finds slow changes and missing devices, so use both. A counter only goes up, so a rate needs two polls and the time between them, and a 32-bit counter wraps far too quickly on fast links.",
      },
      {
        id: "threshold",
        kind: "single",
        lesson: 3,
        prompt: "Which alert rule for the 200 Mbps WAN link is least likely to page the team for nothing and still catch last Tuesday?",
        options: [
          { id: "a", label: "Alert on any single sample above 50 percent, and clear it at 49 percent" },
          { id: "b", label: "Alert when utilization stays above 85 percent for 10 minutes, and clear it below 75 percent" },
          { id: "c", label: "Alert the moment utilization reaches 85 percent, and clear it the moment it drops below 85 percent" },
          { id: "d", label: "Use one fixed 85 percent rule for every interface in the company, whatever its speed or role" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: a duration ignores brief spikes such as a one-minute backup, and different raise and clear limits (hysteresis) stop a value hovering at the limit from flapping. The photo sync filled the link for two hours, so a ten-minute rule catches it.",
      },
      {
        id: "route",
        kind: "table",
        lesson: 3,
        prompt: "Decide how each condition should be handled by the alerting.",
        columns: ["Condition", "Handling"],
        rows: [
          { id: "internet", label: "The only internet link at headquarters is down", cells: [{ id: "internet", column: "Handling" }] },
          { id: "psu", label: "One of two redundant power supplies in a switch failed", cells: [{ id: "psu", column: "Handling" }] },
          { id: "behind", label: "A core switch is down and 40 devices behind it are unreachable", cells: [{ id: "behind", column: "Handling" }] },
          { id: "forecast", label: "A forecast says the WAN link will pass its planning limit in 90 days", cells: [{ id: "forecast", column: "Handling" }] },
        ],
        options: [
          { id: "page", label: "Page the on-call engineer now" },
          { id: "ticket", label: "Open a ticket to look at during working hours" },
          { id: "suppress", label: "Suppress the 40 downstream alerts so the one cause stands out" },
          { id: "ignore", label: "Do not alert at all" },
        ],
        answer: { internet: "page", psu: "ticket", behind: "suppress", forecast: "ticket" },
        explanation:
          "Lesson 3: pages are for what needs action now, such as the only internet link being down. A redundant power supply can wait until tomorrow, dependency awareness suppresses the devices behind a failed core switch, and lesson 6 sends a capacity forecast to a ticket so someone plans the upgrade in working hours.",
      },
      {
        id: "baseline",
        kind: "single",
        lesson: 4,
        prompt: "At 02:00 on a Wednesday the branch WAN link shows 70 percent outbound. The baseline for that hour is 5 percent and no static threshold has fired. What does this tell you?",
        options: [
          { id: "a", label: "Nothing, because 70 percent is below the 85 percent threshold" },
          { id: "b", label: "That the link should be upgraded straight away" },
          { id: "c", label: "That the traffic is abnormal for that time, so check the flow data for who is sending it" },
          { id: "d", label: "That the monitoring graph is wrong, because nothing runs at night" },
        ],
        answer: "c",
        explanation:
          "Lesson 4: without a baseline 70 percent means nothing, but against the usual 5 percent for that hour it is abnormal even though it is below any static threshold. Flow data (top talkers) shows which host is sending, which is how a misconfigured sync job gets found.",
      },
      {
        id: "tool",
        kind: "single",
        lesson: 5,
        prompt: "Priya's team of five has no existing monitoring stack. Which choice fits best?",
        options: [
          { id: "a", label: "Choose the tool with the longest feature list, whoever maintains it" },
          { id: "b", label: "Run the monitoring server on the branch network it is meant to watch, to keep it close" },
          { id: "c", label: "A network-focused open-source tool such as LibreNMS that discovers devices by SNMPv3, hosted at headquarters on separate hardware from the devices it watches" },
          { id: "d", label: "Poll every device with ping from one place and add nothing else" },
        ],
        answer: "c",
        explanation:
          "Lesson 5: the choice depends on network size, team skills and who will maintain it; a small company with a dozen switches suits a tool like LibreNMS. Do not run monitoring on the same network and hardware it watches, and avoid choosing by feature list alone.",
      },
      {
        id: "capacity",
        kind: "single",
        lesson: 6,
        prompt: "Use the usage history. The link grows about 6 Mbps a month, the planning limit is 150 Mbps (75 percent of 200) and an upgrade takes about 12 weeks. By when must the upgrade be ordered?",
        options: [
          { id: "a", label: "In about 7 months, when the 95th percentile reaches the planning limit" },
          { id: "b", label: "Within about 4 months: the limit is reached in about 7 months, and the order needs about 3 months of delivery time" },
          { id: "c", label: "In about 15 months, when the link is physically full at 200 Mbps" },
          { id: "d", label: "Never, because the monthly average is well below 200 Mbps" },
        ],
        answer: "b",
        explanation:
          "Lesson 6: room left is 150 - 108 = 42 Mbps, and 42 / 6 = 7 months to reach the planning limit. Subtract the lead time (12 weeks, about 3 months), so the order goes in within about 4 months. Planning against the physical limit leaves no headroom for failover or delivery delays.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "network-documentation",
    slug: "document-an-inherited-network",
    ticket: {
      id: "NET-70001",
      title: "Document an Inherited Network",
      priority: "Normal",
      from: "Ruth Castellano, IT Director",
      request:
        "Our only network engineer left last month and nothing is written down. You start this week. Before you change anything I need the records the team will depend on: diagrams, the address plan, configuration standards and runbooks, and a way to keep them correct.",
      requirements: [
        "Use the evidence on this page: Ruth's note, the address spreadsheet, the configuration sample and the draft runbook.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Ruth's note",
        kind: "email",
        body:
          "Subject: Please make this survivable\n\nThere are 14 switches, a head office, and branches in two other towns that join us by VPN. All I found is a spreadsheet of addresses on the old engineer's desktop and a runbook he started. Please make sure that when you are on holiday somebody else can fix a failed switch at 3 a.m.\nRuth",
      },
      {
        id: "plan",
        title: "The address spreadsheet as found",
        kind: "table",
        body:
          "Subnet | Use | Notes\n10.20.0.0/24 | Head office users | DHCP range .10 to .250; printers static at .200 to .220\n10.20.1.0/24 | Head office servers | Sized for today's 6 servers\n192.168.1.0/24 | Branch 1 users | -\n192.168.1.0/24 | Branch 2 users | -\n10.20.8.0/24 | Network management | -",
      },
      {
        id: "config",
        title: "Sample from one access switch",
        kind: "log",
        body:
          "hostname Switch-Floor-2\nip domain-name example.net\nlogging host 10.20.8.20\nip http server\nip ssh version 2\nline vty 0 15\n transport input telnet\n login local\n\nThe standard asks for names like ldn-sw-access-03, an NTP server, no http server, and SSH only.",
      },
      {
        id: "runbook",
        title: "The old engineer's draft runbook: Fail over to the backup WAN link",
        kind: "note",
        body:
          "Check the link. If it is down, restart the router and try again. Log in with admin / Winter2026! and add the backup route. Should be fine after that.",
      },
    ],
    parts: [
      {
        id: "diagrams",
        kind: "table",
        lesson: 1,
        prompt: "Decide which diagram answers each question.",
        columns: ["Question", "Diagram"],
        rows: [
          { id: "port", label: "Which port on which switch does the cable in rack 3 go to?", cells: [{ id: "port", column: "Diagram" }] },
          { id: "gateway", label: "Which router interface is the gateway for VLAN 20?", cells: [{ id: "gateway", column: "Diagram" }] },
          { id: "move", label: "Which cables must be moved to relocate the print room?", cells: [{ id: "move", column: "Diagram" }] },
        ],
        options: [
          { id: "physical", label: "Physical diagram (devices, ports, cables, locations)" },
          { id: "logical", label: "Logical diagram (VLANs, subnets, gateways, traffic paths)" },
          { id: "neither", label: "Neither: this needs a spreadsheet only" },
        ],
        answer: { port: "physical", gateway: "logical", move: "physical" },
        explanation:
          "Lesson 1: a physical diagram shows what is plugged into what, used to trace a fault to a cable or plan a move. A logical diagram shows VLANs, subnets and gateways, used to reason about reachability. One giant diagram that mixes both cannot be read.",
      },
      {
        id: "build",
        kind: "order",
        lesson: 1,
        prompt: "You inherit a switch closet with no diagrams. Put the steps in a sensible order.",
        items: [
          { id: "label", label: "Label devices, interfaces at both ends and subnets, then record the date and owner" },
          { id: "logical", label: "Draw the logical view from show ip interface brief and show vlan brief" },
          { id: "neighbours", label: "Collect neighbours and uplinks with show cdp neighbors and show lldp neighbors" },
          { id: "compare", label: "Compare the two views, for example against show interfaces trunk" },
        ],
        answer: ["neighbours", "logical", "compare", "label"],
        explanation:
          "Lesson 1: build the diagram from the devices, not from memory. Neighbour tables show what is really connected, the interface and VLAN tables give the logical view, comparing them with the trunk list catches errors, and a diagram without a last-verified date and owner cannot be trusted.",
      },
      {
        id: "plan-problems",
        kind: "multi",
        lesson: 2,
        prompt: "Which are real problems with the address spreadsheet? Choose every correct one.",
        options: [
          { id: "overlap", label: "The printers (.200 to .220) sit inside the DHCP range (.10 to .250)" },
          { id: "dup", label: "Two branches use 192.168.1.0/24, which collides when they are joined by VPN" },
          { id: "size", label: "The server subnet is sized for exactly today's servers, with no room to grow" },
          { id: "private", label: "The plan uses private RFC 1918 ranges" },
          { id: "owner", label: "The only copy is a spreadsheet with no named owner or assignment dates" },
        ],
        answer: ["overlap", "dup", "size", "owner"],
        explanation:
          "Lesson 2: static and dynamic ranges must not overlap, 192.168.1.0/24 everywhere collides over VPN, subnets sized exactly to today's need force renumbering, and records need one owner and dates. Using RFC 1918 private ranges is correct.",
      },
      {
        id: "assign",
        kind: "single",
        lesson: 2,
        prompt: "A colleague wants to give a new printer 10.20.4.50. What do you do before assigning it?",
        options: [
          { id: "a", label: "Assign it, because nobody has used that number in memory" },
          { id: "b", label: "Look it up in the plan, then check that nothing answers with show ip arp 10.20.4.50 and ping 10.20.4.50" },
          { id: "c", label: "Run a ping only, because an unanswered ping proves the address is free" },
          { id: "d", label: "Pick another address at random and skip the record" },
        ],
        answer: "b",
        explanation:
          "Lesson 2: check the record first, then confirm nothing answers. An ARP entry or a reply means something already uses the address. Handing out an address from memory is a listed mistake, and the new assignment must then be written into the plan.",
      },
      {
        id: "drift",
        kind: "multi",
        lesson: 3,
        prompt: "Compare the sample configuration with the standard. Which lines are deviations that should be corrected through the normal change process? Choose every correct one.",
        options: [
          { id: "name", label: "hostname Switch-Floor-2 does not follow the naming convention" },
          { id: "telnet", label: "The vty lines accept Telnet instead of SSH only" },
          { id: "http", label: "ip http server is enabled" },
          { id: "ntp", label: "There is no NTP server line" },
          { id: "domain", label: "ip domain-name example.net is set" },
        ],
        answer: ["name", "telnet", "http", "ntp"],
        explanation:
          "Lesson 3: a baseline sets hostname convention, NTP, secure management (SSH, no unused services). Differences from it are drift. The domain name is part of the baseline, not a deviation.",
      },
      {
        id: "runbook",
        kind: "multi",
        lesson: 4,
        prompt: "What must change in the draft runbook before someone follows it at 3 a.m.? Choose every correct one.",
        options: [
          { id: "trigger", label: "State the trigger, for example primary WAN down for more than 5 minutes, and who may run it" },
          { id: "steps", label: "Number exact commands and the output to expect, not \"check the link\"" },
          { id: "verify", label: "Add how to verify it worked and how to roll it back" },
          { id: "vault", label: "Remove the password and point to the password vault" },
          { id: "escalate", label: "Add an escalation path by role and when to use it" },
          { id: "manual", label: "Merge it into one long manual covering every task" },
        ],
        answer: ["trigger", "steps", "verify", "vault", "escalate"],
        explanation:
          "Lesson 4: a runbook is one focused job with a trigger, exact numbered steps, verification, rollback and escalation. Never put a password in it, and test it by having someone who did not write it follow it.",
      },
      {
        id: "current",
        kind: "multi",
        lesson: 5,
        prompt: "Which habits keep the documentation correct once it is written? Choose every correct one.",
        options: [
          { id: "checklist", label: "Put \"documentation updated\" on the change checklist, so a change is not finished until records match" },
          { id: "owner", label: "Give each document a named owner and a last-reviewed date" },
          { id: "audit", label: "Audit a sample against the live network every quarter" },
          { id: "offline", label: "Keep a copy that can be opened when the network is down" },
          { id: "later", label: "Update documents later, when there is time" },
        ],
        answer: ["checklist", "owner", "audit", "offline"],
        explanation:
          "Lesson 5: tie updates to change management, give each record an owner, audit against the live network on a schedule, and keep a copy available during an outage. Updating later means never, and wrong documentation is worse than none.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "hybrid-connectivity",
    slug: "connect-the-office-to-the-cloud",
    ticket: {
      id: "NET-62001",
      title: "Connect the Office to the Cloud",
      priority: "High",
      from: "Dana Whitfield, Network Operations Lead",
      request:
        "The new order system goes live in a cloud network in three weeks, and the office and the data centre need private access to it. Please choose how we connect, find out why the first tunnel will not come up, and then why traffic still fails once it is up. I need the fix and the order of the checks written down for the night engineer.",
      requirements: [
        "Use the evidence on this page: Dana's note, the address plan, the tunnel and routing output.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Cloud link for the order system\n\nHi,\nthe order system moves to a cloud network on 11 January. We need the office and, later, the data centre to reach it privately. A dedicated circuit from our provider takes about eight weeks to deliver, and finance has said that anything carrying customer data must be encrypted in transit. The cloud team has already built the network and is waiting for us. The office router sits behind a NAT device at the edge, and one outage in the first month is acceptable but a total loss of the link is not.\nThanks, Dana",
      },
      {
        id: "plan",
        title: "Address plan",
        kind: "table",
        body:
          "Network | Range\nOffice | 192.168.0.0/16\nData centre | 10.10.0.0/16\nCloud network (as built) | 10.10.0.0/16\nOrder app subnet (as built) | 10.10.11.0/24",
      },
      {
        id: "tunnel",
        title: "First tunnel attempt",
        kind: "log",
        body:
          "Provider console (connection to the office router)\nTunnel 1: DOWN   IKE version 2, AES-256, SHA-256, DH group 14\nTunnel 2: DOWN   (no customer gateway answers)\n\nOffice-R1# show crypto ikev2 sa\n(no IKEv2 SAs)\nOffice-R1# show running-config | section ikev2\ncrypto ikev2 proposal CLOUD-PROP\n encryption aes-cbc-256\n integrity sha256\n group 5\ncrypto ikev2 policy CLOUD-POL\n proposal CLOUD-PROP\n (only the tunnel to the first provider endpoint is configured)\n\nEdge firewall rules from outside to the router's NAT address\npermit udp any any eq 500\npermit esp any any\ndeny ip any any log",
      },
      {
        id: "after",
        title: "After the tunnel came up",
        kind: "log",
        body:
          "Office-R1# show ip bgp summary\nNeighbor      V   AS  Up/Down  State/PfxRcd\n169.254.10.1  4 64512  00:41:07  1\n\nOffice-R1# show ip route 10.20.0.0\nB   10.20.0.0/16 [20/0] via 169.254.10.1\n\nOffice-R1# ping 10.20.11.15\n!!!!!   (5/5 success)\nOffice-R1# ping 10.20.11.15 size 1450 df-bit\n.....   (0/5)\n\nFrom the file server at 192.168.10.5: ping 10.20.11.15 times out, and a large copy to the order app stalls after a few seconds.\n\nCloud route table rtb-app (subnet 10.20.11.0/24)\nDestination    Target\n10.20.0.0/16   local\n0.0.0.0/0      nat-gateway\n\nSecurity group sg-app, inbound\nTCP 445 from 10.20.0.0/16\nICMP from 10.20.0.0/16",
      },
    ],
    parts: [
      {
        id: "design",
        kind: "single",
        lesson: 1,
        prompt: "Which design meets the go-live date, the encryption rule and the need for a backup?",
        options: [
          { id: "wait", label: "Order the dedicated circuit and delay go-live for eight weeks, because a VPN is never suitable for business traffic." },
          { id: "vpn", label: "Start with a site-to-site VPN with both tunnels now, and add the dedicated link later with the VPN kept as its backup." },
          { id: "single", label: "Build one VPN tunnel now and one dedicated circuit later, and drop the VPN once the circuit is live." },
          { id: "open", label: "Publish the order system on the internet and secure it with passwords, so no link is needed." },
        ],
        answer: "vpn",
        explanation:
          "Lesson 1: a VPN is quick to set up, so it meets the date, and it is encrypted. A dedicated link gives steadier latency and takes longer to order, and the common pattern is a dedicated link as the main path with a VPN as the backup. A single connection with no backup is a common mistake.",
      },
      {
        id: "overlap",
        kind: "single",
        lesson: 1,
        prompt: "The cloud network was built as 10.10.0.0/16, the same as the data centre. Which range should the cloud team rebuild it with?",
        options: [
          { id: "dc", label: "10.10.64.0/18, a part of the data centre range, so the two stay close together." },
          { id: "office", label: "192.168.50.0/24, because the office has plenty of room left." },
          { id: "keep", label: "Keep 10.10.0.0/16 and use NAT on both sides to hide the overlap." },
          { id: "new", label: "10.20.0.0/16, a range that does not overlap the office or the data centre." },
        ],
        answer: "new",
        explanation:
          "Lesson 1: the on-premises and cloud ranges must be different, or routing cannot tell them apart, and the overlap should be found before the cloud network is built. A range that sits inside the data centre or office ranges is still an overlap.",
      },
      {
        id: "vpnfix",
        kind: "multi",
        lesson: 2,
        prompt: "Which changes bring both tunnels up?",
        options: [
          { id: "dh", label: "Change the router's IKEv2 group from 5 to 14 so the proposal matches the provider's." },
          { id: "second", label: "Configure the second tunnel to the other provider endpoint as well." },
          { id: "nat", label: "Allow UDP 4500 from outside to the router's NAT address, as well as UDP 500 and ESP." },
          { id: "plain", label: "Turn off encryption on the router so the two sides cannot disagree about it." },
          { id: "key", label: "Make the pre-shared key longer on the router only." },
        ],
        answer: ["dh", "second", "nat"],
        explanation:
          "Lesson 2: both sides must agree on the IKE settings, so group 5 against 14 keeps the tunnel down. The router is behind NAT, so IPsec also needs UDP 4500. Both of the provider's tunnels should be configured so one can fail. Encryption is required, and a key must match on both ends.",
      },
      {
        id: "mss",
        kind: "single",
        lesson: 2,
        prompt: "Small pings work, but a 1450-byte DF ping fails and big file copies stall. What is the right fix?",
        options: [
          { id: "mss", label: "Lower the TCP maximum segment size on the tunnel to the provider's recommended value, around 1,350 bytes." },
          { id: "jumbo", label: "Raise the MTU on the tunnel interface above 1500, so it is bigger than the packets." },
          { id: "drop", label: "Block ICMP at the edge so the failing pings stop being sent." },
          { id: "bgp", label: "Reset the BGP session, because large packets are lost when the session is old." },
        ],
        answer: "mss",
        explanation:
          "Lesson 2: IPsec adds overhead, so lower the TCP MSS on the tunnel so packets are not fragmented or dropped. Lesson 5 adds that ping working is not proof the MTU is right. The lesson's fix is a lower MSS on the tunnel, not a bigger MTU.",
      },
      {
        id: "return",
        kind: "multi",
        lesson: 4,
        prompt: "The tunnel is up and BGP is established, but the file server cannot reach 10.20.11.15. Which two things are missing on the cloud side?",
        options: [
          { id: "static", label: "A static route for 10.20.0.0/16 on Office-R1, which already has the BGP route." },
          { id: "route", label: "A route for the office range 192.168.0.0/16 in rtb-app pointing at the VPN gateway, for example by turning on route propagation." },
          { id: "sg", label: "A rule in sg-app that allows the office range 192.168.0.0/16." },
          { id: "reset", label: "A restart of the BGP session, so it re-sends the prefix." },
          { id: "default", label: "An advertised default route 0.0.0.0/0 from the office." },
        ],
        answer: ["route", "sg"],
        explanation:
          "Lesson 4: the cloud route table needs a route back to the on-premises ranges through the gateway, and lesson 5 adds that the security rules must allow the other side's ranges. The office router already has the cloud route, and advertising a default route by accident would pull internet traffic through the link.",
      },
      {
        id: "prefer",
        kind: "single",
        lesson: 4,
        prompt: "When the dedicated link arrives, how should the data centre make sure the VPN is used only as the backup?",
        options: [
          { id: "equal", label: "Advertise the same prefixes with the same preference on both, so traffic is shared." },
          { id: "static", label: "Use static routes on both, because they are removed automatically when a link fails." },
          { id: "prepend", label: "Use BGP on both and make the VPN less preferred, for example by prepending its AS path or lowering its local preference." },
          { id: "shut", label: "Shut the VPN down once the circuit is up and bring it back by hand." },
        ],
        answer: "prepend",
        explanation:
          "Lesson 4: with both a dedicated link and a VPN, make the dedicated link preferred by lengthening the AS path on the backup or setting local preference. BGP withdraws routes when a session drops, so traffic moves to the backup, while a static route stays after a failure. Equal preferences let the backup carry traffic while the main link is healthy.",
      },
      {
        id: "encrypt",
        kind: "single",
        lesson: 3,
        prompt: "Finance says the data centre's dedicated circuit is private, so customer data needs no further protection on it. What is the right reply?",
        options: [
          { id: "ipsec", label: "A dedicated circuit is private but not encrypted by default, so add IPsec over it or use MACsec or another provider option." },
          { id: "agree", label: "Agree, because a private circuit never crosses the internet and is therefore encrypted." },
          { id: "tls", label: "Agree, because BGP sessions are encrypted on a dedicated link." },
          { id: "public", label: "Move the traffic to the public virtual interface, which the provider encrypts." },
        ],
        answer: "ipsec",
        explanation:
          "Lesson 3: a dedicated circuit is private, not encrypted. Where policy needs encryption, add an IPsec VPN over the link or use MACsec or another option the provider offers.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the checks for a hybrid connection that is not working in the order the night engineer should do them.",
        items: [
          { id: "names", label: "Check DNS for names, and MTU and MSS if small packets work and large ones fail" },
          { id: "security", label: "Check cloud security groups and on-premises firewalls for the source and destination" },
          { id: "link", label: "Check that the tunnel or circuit is up" },
          { id: "routes", label: "Check the route tables on both sides and the prefixes each side advertises" },
          { id: "bgp", label: "Check that the BGP session is established and prefixes are received" },
        ],
        answer: ["link", "bgp", "routes", "security", "names"],
        explanation:
          "Lesson 5: work from the bottom up: the circuit or tunnel first, then the BGP session and the routes in both directions, then the security rules, and then names and MTU. Test from both ends so you see both halves of the path.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "network-observability-and-streaming-telemetry",
    slug: "redesign-alerting-so-the-night-shift-can-sleep",
    ticket: {
      id: "NET-65001",
      title: "Redesign the Alerts That Page the Night Shift",
      priority: "High",
      from: "Dana Whitfield, Network Operations Lead",
      request:
        "Our on-call engineer got more than four hundred pages last week and still slept through the one that mattered: the branch WAN link was down for 40 minutes on Thursday night. Please work out what we should measure and how, decide which alerts deserve a page, and give me the order to roll the changes out.",
      requirements: [
        "Use the evidence on this page: Dana's note, last week's alert report and the Thursday logs.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: The page nobody saw\n\nHi,\nThe branch WAN link dropped for 40 minutes on Thursday night. The page for it arrived among hundreds of others and the on-call engineer silenced the phone. Our contract with the branch promises 99.99 percent availability over a 30 day month. We poll every switch with SNMP every five minutes, and a two-minute flap on the core uplink last month never showed on a graph. Finance also asked why the WAN is at 90 percent every afternoon and who is using it. Most devices are new enough for gNMI, but a few old switches are not.\nThanks, Dana",
      },
      {
        id: "report",
        title: "Alert report for last week",
        kind: "table",
        body:
          "Alert | Pages | Acted on\nCPU above 80% on one access switch (single poll) | 214 | 0\nPing to branch gateway failed (one probe) | 96 | 4\nDevice unreachable (behind Dist-2 uplink) | 181 | 1\nInput errors on an access port above 10 per second for 10 minutes | 31 | 9\nBranch order system login test failed three times in a row | 2 | 2\nBranch WAN link down | 1 | 0",
      },
      {
        id: "logs",
        title: "Thursday night logs",
        kind: "log",
        body:
          "Collector (timestamps as the devices wrote them)\nBranch-R1  02:14:07  %LINK-3-UPDOWN: Interface Gi0/0, changed state to down\nBranch-R1  02:14:09  %BGP-5-ADJCHANGE: neighbor 192.0.2.1 Down\nDist-2     04:15:32  %SYS-5-CONFIG_I: Configured from console by admin on vty0 (198.51.100.77)\nCore-1     02:54:40  %LINK-3-UPDOWN: Interface Gi0/0, changed state to up\n\nNotes: the collector receives these over UDP 514 from any address. Branch-R1's clock is not set by NTP and is about two hours behind. Syslog on the old switches is sent at debug level.",
      },
    ],
    parts: [
      {
        id: "telemetry",
        kind: "single",
        lesson: 1,
        prompt: "The core uplink flapped for two minutes and the five-minute SNMP poll missed it. What is the right change for the core switches that support it?",
        options: [
          { id: "poll", label: "Poll every second with SNMP on every switch." },
          { id: "stream", label: "Subscribe over gNMI with TLS to the interface state paths, sampled every few seconds or on change, and keep SNMPv3 for the old switches." },
          { id: "replace", label: "Replace SNMP everywhere at once and remove it from the old switches too." },
          { id: "insecure", label: "Use gNMI with --insecure in production, because it is quicker to set up." },
        ],
        answer: "stream",
        explanation:
          "Lesson 1: streaming telemetry pushes data at short intervals or on change, so a two-minute flap is not missed. Keep SNMP for older devices and move gradually, and use TLS in production, since --insecure is for a lab only. Polling every second with SNMP is heavy on the device.",
      },
      {
        id: "flows",
        kind: "single",
        lesson: 2,
        prompt: "Finance asks who is using the WAN link at 90 percent in the afternoon. What gives that answer?",
        options: [
          { id: "counters", label: "Interface byte counters on the WAN router, which show who is using the link." },
          { id: "flows", label: "Flow records (NetFlow or IPFIX) exported from the WAN router, shown as a top-talkers view." },
          { id: "syslog", label: "Syslog severity levels from the WAN router." },
          { id: "probe", label: "A synthetic ping to the branch gateway." },
        ],
        answer: "flows",
        explanation:
          "Lesson 2: counters tell you how much traffic crossed a link, but flow records tell you who was talking to whom, so top talkers come from exported flows. They hold metadata, not payload, so they show who connected and not what was said.",
      },
      {
        id: "synthetic",
        kind: "multi",
        lesson: 3,
        prompt: "Which synthetic monitoring choices would have caught the Thursday outage and the order system's user experience?",
        options: [
          { id: "dc", label: "Run every test only from inside the data centre." },
          { id: "branch", label: "Run tests from the branch, a cloud region and the internet, where users are." },
          { id: "login", label: "Add a scripted login to the order system, not only a ping." },
          { id: "single", label: "Alert on the first failed probe, so no outage is missed." },
          { id: "several", label: "Require several failures in a row before alerting." },
        ],
        answer: ["branch", "login", "several"],
        explanation:
          "Lesson 3: test from where users are, use transactions that match the real service, and require several failures in a row so one lost probe is not treated as an outage. A test inside the data centre says little about a remote user's experience.",
      },
      {
        id: "sla",
        kind: "single",
        lesson: 3,
        prompt: "The branch contract promises 99.99 percent availability over a 30 day month, and the WAN link was down for 40 minutes. Is the promise broken?",
        options: [
          { id: "ok", label: "No, because 99.9 percent allows about 43 minutes of downtime, so 40 minutes is within it." },
          { id: "broken", label: "Yes, because 99.99 percent allows only about 4 minutes of downtime in 30 days." },
          { id: "never", label: "No, because an SLA only applies to planned maintenance." },
          { id: "unknown", label: "It cannot be said, because downtime is not measurable." },
        ],
        answer: "broken",
        explanation:
          "Lesson 3: 99.9 percent allows about 43 minutes in a 30 day month and 99.99 percent about 4 minutes, so a 40 minute outage breaks a 99.99 percent promise. Define clearly what counts as up and how it is measured, and promise only what monitoring can measure.",
      },
      {
        id: "logs",
        kind: "multi",
        lesson: 4,
        prompt: "The Thursday logs cannot be lined up and the collector accepts anything. Which changes fix that?",
        options: [
          { id: "ntp", label: "Set NTP on every device, with a consistent time zone, preferably UTC." },
          { id: "tcp", label: "Send syslog over TCP or TLS where the device supports it, instead of UDP." },
          { id: "source", label: "Allow only the network devices to send to the collector, with a firewall rule." },
          { id: "debug", label: "Keep debug level logging on every device, so nothing is missed." },
          { id: "local", label: "Keep the logs on each device only, so a central system cannot lose them." },
        ],
        answer: ["ntp", "tcp", "source"],
        explanation:
          "Lesson 4: correlation depends on agreeing timestamps, so every device needs NTP. TCP or TLS is better than UDP, which can lose messages, and the collector should accept data only from the devices. Debug level everywhere fills the SIEM with noise, and local logs can be lost in a reboot or wiped by an attacker.",
      },
      {
        id: "triage",
        kind: "table",
        lesson: 5,
        prompt: "Decide what each alert from the report should become.",
        columns: ["Alert", "What it should become"],
        rows: [
          { id: "cpu", label: "CPU above 80% on one access switch (single poll)", cells: [{ id: "cpu", column: "What it should become" }] },
          { id: "login", label: "Branch order system login test failed three times in a row", cells: [{ id: "login", column: "What it should become" }] },
          { id: "errors", label: "Input errors above 10 per second for 10 minutes on an access port", cells: [{ id: "errors", column: "What it should become" }] },
          { id: "unreach", label: "181 device unreachable alerts behind one failed Dist-2 uplink", cells: [{ id: "unreach", column: "What it should become" }] },
        ],
        options: [
          { id: "page", label: "A page to the on-call engineer" },
          { id: "ticket", label: "A ticket for business hours" },
          { id: "dash", label: "Dashboard only, no alert" },
          { id: "group", label: "Grouped into one incident for the failed uplink" },
        ],
        answer: { cpu: "dash", login: "page", errors: "ticket", unreach: "group" },
        explanation:
          "Lesson 5: page when users are affected, such as the login test failing repeatedly, and keep causes like one high CPU reading on a dashboard. A condition that needs work but not at night is a ticket, and one failed uplink behind hundreds of alerts should be grouped by dependency into one incident.",
      },
      {
        id: "fatigue",
        kind: "single",
        lesson: 5,
        prompt: "Last week's report shows 214 pages that nobody acted on. What should happen first?",
        options: [
          { id: "mute", label: "Let the on-call engineer mute the phone at night, because most pages are noise." },
          { id: "more", label: "Add more people to the rotation, so the pages are shared." },
          { id: "review", label: "Review alerts by volume against how many were acted on, delete or tune the noisy ones, and give each remaining page an owner and a runbook." },
          { id: "lower", label: "Lower every threshold, so real problems are caught earlier." },
        ],
        answer: "review",
        explanation:
          "Lesson 5: a flood of low-value alerts makes people miss real ones, so count alerts per week, see which were acted on, and delete or tune the rest. Every page needs an action, and each alert needs an owner and a runbook. Lower thresholds make the noise worse.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the alert redesign in the order Dana should roll it out.",
        items: [
          { id: "review", label: "Review the alerts again after a month and remove or tune the noisy ones" },
          { id: "runbook", label: "Give every remaining page an owner and a runbook that says what to check first" },
          { id: "export", label: "Export last week's alerts with how many were acted on" },
          { id: "tune", label: "Add durations and group alerts behind the same failed device" },
          { id: "sort", label: "Sort each alert into page, ticket or dashboard only" },
        ],
        answer: ["export", "sort", "tune", "runbook", "review"],
        explanation:
          "Lesson 5: start from the numbers, decide which level each alert deserves, add durations and grouping, give each page a runbook, and then review regularly. The review at the end is what keeps alert fatigue from coming back.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "advanced-troubleshooting",
    slug: "solve-an-intermittent-outage",
    ticket: {
      id: "NET-68001",
      title: "Solve an Intermittent Outage",
      priority: "High",
      from: "Dana Whitfield, Network Operations Lead",
      request:
        "The Millbrook branch loses connectivity two or three times a day for about a minute. Everything works when anyone looks. The provider says their line tests clean. Please read the evidence we collected, rule out what it is not, name what it is, and give me the order of work so the ticket is closed on proof and not on a quiet afternoon.",
      requirements: [
        "Use the evidence on this page: Dana's note, the ping log, the router and switch output and the path checks.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Millbrook keeps dropping\n\nHi,\nMillbrook staff lose the cloud accounting system and VoIP phones for about a minute, two or three times a day, then it comes back by itself. Nobody has changed anything that we know of. We left a timestamped ping running from the Millbrook branch router to head office (10.10.0.1) for two days and turned on timestamps and NTP on both routers. The WAN link to head office is a fibre circuit on GigabitEthernet0/1. The branch LAN is behind a switch with the PCs on GigabitEthernet1/0/12 to 1/0/30.\nThanks, Dana",
      },
      {
        id: "ping",
        title: "Timestamped ping from the branch router (lost replies only)",
        kind: "log",
        body:
          "Day 1  09:14:07 - 09:15:02  no reply (55 seconds)\nDay 1  12:41:33 - 12:42:21  no reply (48 seconds)\nDay 1  15:02:50 - 15:03:41  no reply (51 seconds)\nDay 2  09:13:58 - 09:14:51  no reply (53 seconds)\nDay 2  14:58:20 - 14:59:09  no reply (49 seconds)\nAll other replies: 0% loss, 11 ms average.",
      },
      {
        id: "router",
        title: "Branch router log, both days (NTP synchronised)",
        kind: "log",
        body:
          "Day 1 09:14:06 %LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down\nDay 1 09:14:06 %OSPF-5-ADJCHG: Process 1, Nbr 10.10.0.1 on GigabitEthernet0/1 from FULL to DOWN, Neighbor Down: Interface down\nDay 1 09:14:58 %LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to up\nDay 1 09:15:01 %OSPF-5-ADJCHG: Process 1, Nbr 10.10.0.1 on GigabitEthernet0/1 from LOADING to FULL, Loading Done\nDay 1 12:41:32 %LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down\nDay 1 12:42:19 %LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to up\nDay 1 15:02:49 %LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down\nDay 1 15:03:39 %LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to up\nDay 2 09:13:57 %LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down\nDay 2 09:14:49 %LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to up\n(no other ADJCHG, UPDOWN or MACFLAP messages in two days)",
      },
      {
        id: "interface",
        title: "Branch router interface and optic",
        kind: "log",
        body:
          "Branch# show interfaces GigabitEthernet0/1 | include line protocol|resets|flaps|errors|CRC|drops\nGigabitEthernet0/1 is up, line protocol is up\n  Input queue: 0/75/0/0 (size/max/drops/flushes); Total output drops: 0\n     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored\n     5 interface resets\n\nBranch# show interfaces transceiver detail\nGigabitEthernet0/1   Rx power -26.4 dBm  (low alarm threshold -24.0 dBm)\n                     Tx power  -2.1 dBm  (low alarm threshold  -9.0 dBm)\nThe same check on the head office router's end of the circuit: Rx power -5.3 dBm.",
      },
      {
        id: "lan",
        title: "Branch LAN switch",
        kind: "log",
        body:
          "Switch# show interfaces status err-disabled\n(no ports)\nSwitch# show interfaces GigabitEthernet1/0/12 | include errors|CRC|drops\n  Total output drops: 0\n  0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored\nSwitch# show logging | include MACFLAP\n(no messages)\nSwitch# show interfaces trunk\nGi1/0/48  allowed vlans 10,20,30  active 10,20,30",
      },
      {
        id: "paths",
        title: "Path checks while the link was up",
        kind: "log",
        body:
          "Branch# ping 10.10.0.1 size 1500 df-bit\n!!!!!  Success rate is 100 percent\n\nBranch# traceroute 10.10.0.1\n 1 10.1.1.1 4 msec\n 2 10.10.0.1 6 msec\n\nHeadOffice# traceroute 10.20.0.1\n 1 10.1.1.2 5 msec\n 2 10.20.0.1 7 msec\n\nBranch# show ip route 10.10.0.1\nRouting entry for 10.10.0.0/24\n  Known via \"ospf 1\", distance 110, metric 2\n  * 10.1.1.1, via GigabitEthernet0/1",
      },
    ],
    parts: [
      {
        id: "routing",
        kind: "multi",
        lesson: 1,
        prompt: "Which observations show that routing is not the original cause of the outages? Pick all that apply.",
        options: [
          { id: "route", label: "While the link is up the branch has a specific OSPF route to 10.10.0.0/24 and a return route exists on both ends" },
          { id: "after", label: "Each OSPF neighbour DOWN message says 'Interface down' and follows the link-down message by a moment, so it is a result of the link failing" },
          { id: "full", label: "The neighbour returns to FULL on its own each time the link comes back, with no timer or area mismatch" },
          { id: "static", label: "A static route is overriding the OSPF route" },
          { id: "stuck", label: "The neighbour is stuck in EXSTART between outages" },
        ],
        answer: ["route", "after", "full"],
        explanation:
          "Lesson 1: look up the route and check both directions, then read why an adjacency drops. Here the route is the OSPF route (distance 110), the neighbour drops with 'Interface down' and recovers to FULL, so the adjacency follows the physical event and is not a mismatch.",
      },
      {
        id: "switching",
        kind: "multi",
        lesson: 2,
        prompt: "Which observations show that the branch LAN switch is not the cause? Pick all that apply.",
        options: [
          { id: "err", label: "No ports are err-disabled and there are no MAC flapping messages" },
          { id: "crc", label: "The access port shows zero CRC and input errors, so cabling, duplex and loops on the LAN side are not indicated" },
          { id: "trunk", label: "The trunk to the router allows and carries VLANs 10, 20 and 30" },
          { id: "loop", label: "A loop is flooding the switch with traffic" },
          { id: "duplex", label: "A duplex mismatch is causing late collisions on the uplink" },
        ],
        answer: ["err", "crc", "trunk"],
        explanation:
          "Lesson 2: the checks for a switching fault are port state, error counters, MAC table behaviour and trunks. All of them are clean, and the outages hit every user at once, which fits a failure upstream of the switch.",
      },
      {
        id: "mtu",
        kind: "single",
        lesson: 3,
        prompt: "A full-size ping with the DF bit set succeeds while the link is up. What does that tell Dana about an MTU or fragmentation problem?",
        options: [
          { id: "a", label: "It is not the cause: full-size packets pass, and an MTU fault would drop only large packets while small ones, like the ping replies, kept working during the outages" },
          { id: "b", label: "It proves MTU is the cause, because the ping needed the DF bit" },
          { id: "c", label: "It shows ICMP is blocked, so PMTUD is broken" },
          { id: "d", label: "It shows the tunnel overhead must be clamped with ip tcp adjust-mss" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: an MTU problem has a distinctive pattern, where small packets work and large ones disappear. Here all traffic stops, including small pings, and large packets pass when the link is up, so MTU is ruled out.",
      },
      {
        id: "asym",
        kind: "single",
        lesson: 4,
        prompt: "The two traceroutes use the same two hops in each direction. What does that rule out?",
        options: [
          { id: "a", label: "Asymmetric routing through a stateful device: the forward and return paths match, so there is no session being dropped on a different path" },
          { id: "b", label: "Every fault on the WAN link" },
          { id: "c", label: "A physical fault on the circuit" },
          { id: "d", label: "The need to check the route on both ends" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: asymmetric routing is found by tracing both ways and comparing hops. Matching paths rule that out, but they say nothing about the physical circuit, which is where the evidence points.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 5,
        prompt: "Which conclusion do the timestamped logs, counters and optic readings support, and what is the right first action?",
        options: [
          { id: "a", label: "The fibre link itself is flapping: every outage starts with GigabitEthernet0/1 going down, and the received optical power is below its alarm threshold at the branch end only, so clean and test the fibre and connectors and replace the optic if needed, and give the provider the times and readings" },
          { id: "b", label: "OSPF timers are wrong, so change the hello and dead timers on both routers at once" },
          { id: "c", label: "The LAN switch is looping, so power-cycle it every morning" },
          { id: "d", label: "The link is congested, so buy more bandwidth" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: correlate events by time across devices and look for flapping hardware. Link-down messages precede each ping gap by a second, the five resets match, and the transceiver shows Rx power of -26.4 dBm against a -24.0 dBm low alarm, while the head office end reads -5.3 dBm, which points at the receive side of this link.",
      },
      {
        id: "bursts",
        kind: "single",
        lesson: 6,
        prompt: "The interface shows 0 output drops and the outages last about a minute. What does that say about microbursts and buffer drops?",
        options: [
          { id: "a", label: "They are not the cause: microbursts show as rising output drops with a low average, and here the counter is zero and the whole link goes down, so QoS or deeper buffers would not help" },
          { id: "b", label: "They are the cause, because the average utilization graph is flat" },
          { id: "c", label: "They are the cause, because 5 interface resets means the buffer overflowed" },
          { id: "d", label: "They cannot be checked on this platform" },
        ],
        answer: "a",
        explanation:
          "Lesson 6: a microburst shows as output drops growing while average use stays low. Zero drops, plus the link going fully down for a minute, point to a physical event, not congestion.",
      },
      {
        id: "plan",
        kind: "order",
        lesson: 5,
        prompt: "Put the work in the order Dana should follow so the ticket is closed on proof.",
        items: [
          { id: "monitor", label: "Keep the timestamped ping and log capture running for several days and close the ticket only when no outage has happened over an agreed period" },
          { id: "evidence", label: "Send the provider and the vendor the exact times, the link-down log and the optic readings" },
          { id: "clean", label: "Clean and reseat the fibre connectors and test the fibre, changing one thing at a time" },
          { id: "swap", label: "If the readings do not recover, replace the optic, still changing only one thing before checking again" },
          { id: "capture", label: "Confirm NTP and timestamps on both routers and record the baseline counters" },
        ],
        answer: ["capture", "evidence", "clean", "swap", "monitor"],
        explanation:
          "Lesson 5: make timestamps trustworthy first, hand over the correlated evidence, then narrow it down by changing one factor at a time and waiting long enough to know if the fault returns. A single quiet day proves nothing.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "network-change-management",
    slug: "plan-a-core-switch-replacement",
    ticket: {
      id: "NET-71001",
      title: "Plan a Core Switch Replacement",
      priority: "High",
      from: "Dana Whitfield, Network Operations Lead",
      request:
        "CORE-1 is failing and has to be replaced with CORE-1B this weekend. The first draft plan was written in a hurry by a colleague. Please review it, then give me the shape of the change request, the window, the rollback and the checks, so the night engineer can run it without calling me.",
      requirements: [
        "Use the evidence on this page: Dana's note, the draft plan, the business calendar and the draft rollback.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: CORE-1 replacement\n\nHi,\nCORE-1 has been rebooting itself every few days and the vendor has agreed to replace it. The spare, CORE-1B, is racked next to it and has been tested on the bench. Everything at head office goes through CORE-1: the access switches, the firewall and the links to the three branches. We have an out-of-band console server in the rack. Backups of the old configs are stored on CORE-1's own flash. Please do not make this one of those weekends where everyone is surprised on Monday.\nThanks, Dana",
      },
      {
        id: "calendar",
        title: "Business calendar",
        kind: "table",
        body:
          "Date | Event\nSat 12 Dec | Warehouse stock count (needs the file server, 08:00 to 16:00)\nSat 19 Dec | Quiet\nSat 26 Dec to Sun 3 Jan | Finance year-end change freeze\nMon 21 Dec | Month-end billing run from 06:00",
      },
      {
        id: "draft",
        title: "Draft plan from the first colleague",
        kind: "note",
        body:
          "Change: replace the core switch\nReason: it is old\nWindow: Saturday 19 December, start 20:00, no end time set\nSteps: 1. Unplug the cables from CORE-1. 2. Plug them into CORE-1B. 3. Paste the config from my notes. 4. Check it works.\nImpact: none expected\nRollback: put the cables back\nApprover: me\nNotifications: none needed, it is a weekend",
      },
      {
        id: "trunk",
        title: "One line from the pasted notes",
        kind: "log",
        body:
          "interface GigabitEthernet1/0/48\n switchport mode trunk\n switchport trunk allowed vlan 20\n! existing uplink to the branches carries VLANs 10, 20 and 30",
      },
      {
        id: "rollback",
        title: "Draft rollback",
        kind: "note",
        body:
          "1. If anything is wrong, reconnect the cables to CORE-1.\n2. Save to startup config once the new switch is up.\nBackups: running-config copy on CORE-1 flash.",
      },
    ],
    parts: [
      {
        id: "type",
        kind: "single",
        lesson: 1,
        prompt: "What type of change is replacing the core switch this weekend, and how much process does it need?",
        options: [
          { id: "a", label: "A normal change: high impact because everything at head office depends on it, so it goes through full review and approval" },
          { id: "b", label: "A standard change: it is repeatable, so it is pre-approved" },
          { id: "c", label: "An emergency change: it is late, so review can wait until afterwards" },
          { id: "d", label: "No change: it is a like-for-like swap, so no record is needed" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: weight the process by risk, which is impact times likelihood. A core switch has a large impact. Using the emergency path for work that was merely late is one of the listed mistakes, and nothing is outage-fixing right now.",
      },
      {
        id: "request",
        kind: "multi",
        lesson: 2,
        prompt: "Which problems in the draft plan must be fixed before it can be a reviewable change request? Pick all that apply.",
        options: [
          { id: "steps", label: "The steps are vague ('paste the config', 'check it works'); they need the exact commands in order" },
          { id: "impact", label: "'Impact: none expected' is wrong: the file server, firewall and branch links depend on CORE-1, so the services and the duration must be listed" },
          { id: "trunk", label: "The pasted trunk line replaces the allowed list with VLAN 20 only and would cut off VLANs 10 and 30; a peer reviewer should catch it and the command should keep all three VLANs" },
          { id: "approver", label: "The author is the only approver; a second engineer must review and someone with authority must approve" },
          { id: "reason", label: "The reason is fine as it is" },
        ],
        answer: ["steps", "impact", "trunk", "approver"],
        explanation:
          "Lesson 2: a request states what and why, lists the exact steps, states impact for dependent services, names the approver and gets peer review. 'switchport trunk allowed vlan 20' replaces the whole list, which is exactly what a reviewer is there to catch. 'It is old' is not a reason a reviewer can assess.",
      },
      {
        id: "window",
        kind: "single",
        lesson: 3,
        prompt: "Which window is best for the replacement?",
        options: [
          { id: "a", label: "Saturday 19 December 20:00 to 02:00, with a rollback decision point written in, because it is quiet, before the freeze and the billing run, and long enough for the rollback" },
          { id: "b", label: "Saturday 12 December 08:00, because the warehouse count is the best test of the new switch" },
          { id: "c", label: "Saturday 26 December, after the other weekend, with no end time" },
          { id: "d", label: "Sunday 20 December from 03:00 to 08:00 so it can run into Monday's billing run if needed" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: choose a quiet time using the business calendar, avoid freezes and busy periods, and make the window long enough to include verification and rollback, with a decision point. A window with no end time has no point at which to stop.",
      },
      {
        id: "prep",
        kind: "multi",
        lesson: 3,
        prompt: "Which preparations should be done before the window opens? Pick all that apply.",
        options: [
          { id: "backup", label: "Save the running configuration and the show outputs somewhere outside CORE-1, not only on its own flash" },
          { id: "tell", label: "Tell users, the service desk, application owners and the branches what is affected, when, and who to contact" },
          { id: "monitor", label: "Put the affected devices into maintenance mode in monitoring, so a real fault is still noticed" },
          { id: "silence", label: "Switch monitoring off completely for the weekend" },
          { id: "skip", label: "Skip notifying the service desk, because it is a weekend" },
        ],
        answer: ["backup", "tell", "monitor"],
        explanation:
          "Lesson 3: back up before you start, tell everyone affected in advance, and silence monitoring noise deliberately in a maintenance mode, not by turning monitoring off. Backups kept only on the device being replaced do not exist when you need them.",
      },
      {
        id: "rollback",
        kind: "multi",
        lesson: 4,
        prompt: "Which changes would turn the draft rollback into a real plan? Pick all that apply.",
        options: [
          { id: "trigger", label: "Write the trigger in advance, for example: if a check fails and cannot be fixed within 15 minutes of the decision point, roll back" },
          { id: "offbox", label: "Store the saved configuration where it can be reached with the network down, such as on a console laptop, and not only on CORE-1" },
          { id: "oob", label: "Keep out-of-band console access to both switches during the work" },
          { id: "save", label: "Do not save to startup until the change is verified, so a reload is still a way back" },
          { id: "cables", label: "Keep 'put the cables back' as the entire plan" },
        ],
        answer: ["trigger", "offbox", "oob", "save"],
        explanation:
          "Lesson 4: write the trigger before the change, keep the old configuration where you can reach it even if the network is down, keep a second path in, and do not save to startup too early. 'Undo the change' alone is not a plan, and it leaves the order of the steps to chance.",
      },
      {
        id: "mop",
        kind: "order",
        lesson: 6,
        prompt: "Put the main parts of the method of procedure in the order the night engineer will run them.",
        items: [
          { id: "verify", label: "Post-change checks from a real client: VLANs 10, 20 and 30 forwarding, the branch links up, and results compared with the saved before outputs" },
          { id: "gonogo", label: "Go/no-go decision by phone with the change lead, before the point of no return" },
          { id: "pre", label: "Pre-conditions: backup saved off the device, show outputs saved, spare staged and tested, approvals and notices in place" },
          { id: "swap", label: "Move the cables and load the reviewed configuration, one command per step with the expected output after each" },
          { id: "close", label: "Close the record, end maintenance mode, and update diagrams and documentation" },
        ],
        answer: ["pre", "gonogo", "swap", "verify", "close"],
        explanation:
          "Lessons 5 and 6: start with pre-conditions, put a go or no-go decision before the point of no return, run one action per step with a check, verify from the user's side against the baseline, and close the loop by ending maintenance mode and updating the documents.",
      },
    ],
  },
  {
    path: "network-engineering",
    module: "network-source-of-truth-and-ci-cd",
    slug: "turn-the-switch-audit-into-a-pipeline",
    ticket: {
      id: "NET-74001",
      title: "Turn the Switch Audit Into a Pipeline",
      priority: "Normal",
      from: "Dana Whitfield, Network Operations Lead",
      request:
        "Last month's audit of the branch access switches found that no two of them match what the diagrams say. We want to stop fixing them by hand. A colleague has sketched a pipeline that renders configs from data and pushes them. Please review the sketch, find what would hurt us, and tell me the shape the pipeline should have before anything is merged.",
      requirements: [
        "Use the evidence on this page: the audit summary, the site data, the template, the diff output and the draft pipeline.",
        "Complete all five parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "audit",
        title: "Audit summary",
        kind: "table",
        body:
          "Switch | Management IP in diagram | Management IP on device | VLANs on device\nsw-branch01 | 10.10.1.11 | 10.10.1.11 | 10, 20\nsw-branch02 | 10.10.1.12 | 10.10.1.21 | 10, 20, 30\nsw-branch03 | 10.10.1.13 | 10.10.1.13 | 10, 20 (VLAN 30 allowed on the trunk but not created)\nThe diagrams, a spreadsheet and the monitoring tool each hold their own copy of the management addresses.",
      },
      {
        id: "data",
        title: "Data file for sw-branch02",
        kind: "log",
        body:
          "hostname: sw-branch02\nmgmt_ip: 10.10.1.12\nvlans:\n  - {id: 10, name: STAFF}\n  - {id: 20, name: VOICE}\n  - {id: 20, name: GUEST}\n  - {id: 4096, name: TEST}",
      },
      {
        id: "template",
        title: "Template and renderer",
        kind: "log",
        body:
          "access-switch.j2\nhostname {{ hostname }}\n{% for v in vlans %}\nvlan {{ v.id }}\n name {{ v.name }}\n{% endfor %}\ninterface Vlan1\n ip address {{ mgmt_ip }} 255.255.255.0\nusername admin secret Winter2020!\nline vty 0 4\n transport input telnet ssh\n\nrender.py\nenv = Environment(loader=FileSystemLoader(\".\"))   # default settings",
      },
      {
        id: "diff",
        title: "Diff of rendered config against the running config of sw-branch02",
        kind: "log",
        body:
          "--- running.cfg\n+++ rendered.cfg\n@@ hostname sw-branch02\n-interface GigabitEthernet1/0/1\n- description Reception PC\n- switchport access vlan 10\n- (38 more interface lines removed)\n-ntp server 10.10.0.5\n-logging host 10.10.0.6\n+username admin secret Winter2020!\n+line vty 0 4\n+ transport input telnet ssh",
      },
      {
        id: "pipeline",
        title: "Draft pipeline",
        kind: "log",
        body:
          "on: push to main\njobs:\n  deploy:\n    steps:\n      - run: python render.py --all\n      - run: python push.py --all --user admin --password Winter2020!\n(no tests, no diff step, no approval, no verification, everyone can push to main)",
      },
    ],
    parts: [
      {
        id: "sot",
        kind: "multi",
        lesson: 1,
        prompt: "What should the team do about the disagreeing management addresses? Pick all that apply.",
        options: [
          { id: "one", label: "Record each management address once in the source of truth, and let configs, monitoring and documentation read it from there" },
          { id: "drift", label: "Treat the device as drifted where it differs from the intended state, and decide for each case whether the record or the device is wrong before fixing one of them" },
          { id: "first", label: "Update the source of truth first when something changes, then touch the device" },
          { id: "sheet", label: "Keep the spreadsheet as a second source and update both by hand" },
          { id: "free", label: "Store the VLANs as free text such as 'vlan 20 or so'" },
        ],
        answer: ["one", "drift", "first"],
        explanation:
          "Lesson 1: one record per fact, intended state versus actual state (drift), and the change process updates the source of truth first. Several hand-kept copies and free text are what let the diagrams and devices disagree.",
      },
      {
        id: "template",
        kind: "multi",
        lesson: 2,
        prompt: "Which problems in the template and renderer must be fixed? Pick all that apply.",
        options: [
          { id: "strict", label: "The renderer uses default settings, so a missing variable renders as empty text; set StrictUndefined so it fails instead" },
          { id: "secret", label: "A password is written into the template; secrets belong in a secrets manager, not in a file" },
          { id: "telnet", label: "The template allows telnet on the vty lines, which sends everything unencrypted" },
          { id: "loop", label: "Using a for loop for VLANs is a mistake and every VLAN should be typed out" },
          { id: "git", label: "Templates should stay outside Git so they cannot be changed by mistake" },
        ],
        answer: ["strict", "secret", "telnet"],
        explanation:
          "Lesson 2: templates need guard rails such as StrictUndefined, and a template is code that is reviewed. Lesson 3 adds that secrets never go in Git, and lesson 4 gives a rendered-config rule that no line allows telnet. The for loop is the right use of Jinja2.",
      },
      {
        id: "git",
        kind: "multi",
        lesson: 3,
        prompt: "Which changes to the repository workflow does the draft need? Pick all that apply.",
        options: [
          { id: "branch", label: "Changes are made on a branch and merged through a pull request, with main protected against direct pushes" },
          { id: "review", label: "A reviewer reads the diff and the checks must pass before the merge is allowed" },
          { id: "small", label: "Keep pull requests small, for example one VLAN at one site, with the change ticket in the commit message" },
          { id: "push", label: "Allow direct pushes to main when it is urgent" },
          { id: "vault", label: "Move the admin password into the CI system's secret store, and rotate it because it is already in the history" },
        ],
        answer: ["branch", "review", "small", "vault"],
        explanation:
          "Lesson 3: use branches and pull requests, protect main, review the diff, keep changes small, and keep secrets out of Git. A password that has been committed stays in history, so it should be treated as exposed.",
      },
      {
        id: "validation",
        kind: "multi",
        lesson: 4,
        prompt: "Which automatic checks would have stopped the problems in sw-branch02's data and diff? Pick all that apply.",
        options: [
          { id: "dup", label: "A test that no VLAN ID appears twice at one site (ID 20 is used for two names)" },
          { id: "range", label: "A test that every VLAN ID is between 1 and 4094 (4096 is not valid)" },
          { id: "diffcheck", label: "A diff step against the running config, read by a person, which shows 40 interface lines and the NTP and logging lines would be removed" },
          { id: "rule", label: "A rule on the rendered config that fails on telnet or a plain-text password" },
          { id: "syntax", label: "A YAML syntax check alone, because the file is valid YAML" },
        ],
        answer: ["dup", "range", "diffcheck", "rule"],
        explanation:
          "Lesson 4: add schema, policy and rendered-config checks, and diff against the running config. A syntax check alone passes this file even though it holds a duplicate ID and an invalid one. The diff also shows the template is missing interface, NTP and logging configuration.",
      },
      {
        id: "pipeline",
        kind: "order",
        lesson: 5,
        prompt: "Put the stages of a safe pipeline in order.",
        items: [
          { id: "deploy-rest", label: "Deploy to the remaining sites, a few at a time, with the same verification" },
          { id: "tests", label: "Run the tests and the validation checks, and stop on any failure" },
          { id: "pilot", label: "Deploy to one low-risk pilot site and run verification such as neighbours up and a ping to the gateway" },
          { id: "render", label: "Render the configs and show the diff against the running configs" },
          { id: "approval", label: "Wait for approval after the diff is read" },
        ],
        answer: ["tests", "render", "approval", "pilot", "deploy-rest"],
        explanation:
          "Lesson 5: check and test first, render and show the diff, wait for approval, deploy to a pilot and verify, then deploy gradually. If the pilot fails, revert the commit and run the pipeline again, so rollback is a plan and not a hope.",
      },
    ],
  },
];
