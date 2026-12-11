# Module 1: How Networks Work

Everything in network engineering builds on a few basic ideas: what a network is, how data is broken up and sent, and what each device along the way does. This module gives you that mental model, so every later topic has something to attach to.

## Lesson 1: What a network is and why it exists

A **network** is two or more devices connected so they can share data and resources. Businesses run on networks: email, file shares, printers, phone systems, cloud apps and the internet itself all depend on devices being able to talk to each other reliably.

{{visual:network-request-path}}

### Key ideas
- **Hosts** (also called endpoints or nodes) are the devices that send and receive data: computers, phones, servers, printers, cameras.
- **Clients** request services; **servers** provide them. A laptop opening a website is a client; the web server answering is a server. One device can be both.
- Networks let organizations **share resources** (files, printers, internet access), **communicate** (email, chat, voice) and **centralize** services (authentication, backups, applications).
- Every network needs agreed rules called **protocols** so devices from different vendors understand each other.

### In practice
- When a user says "the network is down", your first job is to find out what they actually cannot do: reach a website, open a share, print, or connect at all. Each points to a different part of the network.
- See your own computer's network connection: `ipconfig` on Windows, `ip addr` on Linux.

### Common mistakes
- Treating "the network" as one thing. It is many devices and services, and usually only one part has failed.
- Assuming a server problem is a network problem (or the other way round) without testing.

### Key terms
- **Host / endpoint**: a device that sends or receives data.
- **Client / server**: requester / provider of a service.
- **Protocol**: an agreed set of communication rules.

## Lesson 2: LANs, WANs and the internet

Networks are described by the area they cover. The two you will work with every day are **local area networks (LANs)** inside a building or campus, and **wide area networks (WANs)** that connect locations over long distances.

{{visual:lan-wan-map}}

### Key ideas
- **LAN**: a network in one location, such as an office floor or a whole building. Fast, owned and managed by the organization, usually built with switches and Wi-Fi.
- **WAN**: connects LANs across cities or countries, usually over links rented from a service provider (fiber circuits, MPLS, broadband, cellular).
- **The internet** is the largest WAN: a global network of networks run by many providers, connected through shared routing.
- Other terms you will hear: **WLAN** (wireless LAN), **MAN** (metropolitan area network, city-wide), **campus network** (several buildings), and **data center network**.

### In practice
- A company with a headquarters and three branches has four LANs joined by a WAN, plus an internet connection at one or more sites.
- When a branch cannot reach headquarters but can reach the internet, suspect the WAN link or the routing over it, not the LAN.

### Common mistakes
- Expecting WAN links to be as fast as the LAN. WAN bandwidth is usually far lower and costs much more.
- Forgetting that the internet path is outside your control: you can troubleshoot up to your provider's edge, then you need the provider.

### Key terms
- **LAN / WAN**: local / wide area network.
- **WLAN**: a wireless LAN.
- **Service provider**: the company supplying WAN or internet links.

## Lesson 3: Packets, frames and how data is split up

Data is never sent across a network as one big piece. It is broken into small units, each with addressing information attached, sent separately, and reassembled at the destination. This is called **packet switching**, and it is what lets many conversations share the same links.

{{visual:packetization}}

### Key ideas
- An application's data is split into pieces. Each piece is wrapped with **headers** that say where it came from, where it is going and how to put it back together.
- A **packet** is the unit at the network (IP) layer; it carries source and destination IP addresses.
- A **frame** is the unit on a local link (Ethernet or Wi-Fi); it carries source and destination MAC addresses and wraps the packet.
- Packets from one conversation can take different paths and arrive out of order. Higher-level protocols (such as TCP) put them back in order and resend missing ones.
- Each link has a maximum size it can carry, the **MTU** (1,500 bytes for standard Ethernet).

### In practice
- Large file transfers become thousands of packets. If a few are lost, only those are resent, not the whole file.
- A packet capture tool shows these units one by one, which is how engineers see exactly what is happening on the wire.

### Common mistakes
- Using "packet" and "frame" interchangeably in troubleshooting. Frames are local to one link; packets travel end to end.
- Ignoring MTU. When a path cannot carry full-size packets, some applications fail in confusing ways.

### Key terms
- **Packet switching**: sending data as independent packets.
- **Header**: control information added to data.
- **MTU**: the largest unit a link can carry.

## Lesson 4: Bandwidth, latency and throughput

When users say the network is "slow", they could mean several different things. Engineers separate them into **bandwidth**, **latency**, **throughput**, **jitter** and **packet loss**, because each has different causes and fixes.

{{visual:bandwidth-latency}}

### Key ideas
- **Bandwidth**: the maximum capacity of a link, in bits per second (Mbps, Gbps).
- **Throughput**: what you actually get, always lower than bandwidth because of overhead, congestion and the slowest link on the path.
- **Latency**: how long data takes to travel, in milliseconds. Distance, the number of hops and queuing all add latency.
- **Jitter**: variation in latency. It matters most for voice and video.
- **Packet loss**: packets that never arrive. Even small amounts hurt performance badly.
- Networks are measured in **bits**, files in **bytes**. 100 Mbps is about 12.5 MB per second (divide by 8).

### In practice
- Measure latency with `ping`: the "time=" value is the round-trip time in milliseconds.
- A link that is fine for file transfers (bandwidth) can still be bad for calls (latency and jitter).
- When a user reports their 1 Gbps connection only downloads at 100 MB/s, that is normal: 100 MB/s is 800 Mbps.

### Common mistakes
- Buying more bandwidth to fix a latency problem. A faster link does not shorten the distance.
- Comparing a speed test in megabytes with a contract in megabits.

### Key terms
- **Bandwidth / throughput**: capacity / actual rate achieved.
- **Latency / jitter**: delay / variation in delay.
- **Packet loss**: packets that do not arrive.

## Lesson 5: Network devices and what each one does

Every network is built from a small set of device types. Knowing what each does, and at which layer it works, tells you where to look when something breaks.

{{visual:device-roles}}

### Key ideas
- **Switch**: connects devices within a LAN and forwards frames using MAC addresses.
- **Router**: connects different networks and forwards packets using IP addresses. Your default gateway is a router.
- **Firewall**: filters traffic between networks according to security rules.
- **Wireless access point (AP)**: connects Wi-Fi devices to the wired network.
- **Wireless LAN controller**: centrally manages many access points.
- **Modem / ONT**: connects to the service provider's line (cable, DSL, fiber).
- **Load balancer**: spreads traffic across several servers.
- Many devices combine roles: a home or small-office router is usually a router, switch, firewall and access point in one box.

### In practice
- When one computer cannot connect, start at the switch port it plugs into. When a whole site cannot reach the internet, look at the router, firewall and provider link.
- Label devices and keep a diagram showing how they connect. You will need it during every outage.

### Common mistakes
- Calling every network box a "router". Knowing the device's real role speeds up troubleshooting.
- Forgetting the small unmanaged switch hidden under a desk, a common cause of mysterious problems.

### Key terms
- **Switch / router**: forwards by MAC within a LAN / by IP between networks.
- **Default gateway**: the router a host sends off-network traffic to.
- **Access point**: bridges Wi-Fi clients to the wired LAN.
