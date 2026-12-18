# Module 3: Ethernet and Switching Basics

Almost every wired network runs on Ethernet, and switches are the devices you will configure and troubleshoot most. This module explains Ethernet frames and MAC addresses, how switches learn where devices are, broadcasts, ARP and the speed and duplex settings behind many "slow network" tickets.

## Lesson 1: Ethernet frames and MAC addresses

**Ethernet** is the standard for wired local networks. Devices on an Ethernet network are identified by **MAC addresses**, and data travels on each link inside **Ethernet frames**.

{{visual:ethernet-frame}}

### Key ideas
- A **MAC address** is a 48-bit hardware address, written as six pairs of hex digits: `00-15-5D-0A-14-2C` (Windows style) or `00:15:5d:0a:14:2c` (Linux and network gear). Cisco devices write it as `0015.5d0a.142c`.
- The first half is the **OUI**, which identifies the manufacturer. Looking it up often tells you what kind of device you are dealing with.
- An Ethernet frame contains: destination MAC, source MAC, **EtherType** (which protocol is inside, for example IPv4), the payload (46 to 1,500 bytes normally) and the **FCS** error check.
- **Broadcast** frames go to `FF:FF:FF:FF:FF:FF`, meaning every device on the local network.
- MAC addresses only matter on the local link. They are not used to route across networks.

### In practice
- Find a Windows machine's MAC: `getmac` or `ipconfig /all` (Physical Address). Linux: `ip link`.
- Find which switch port a device is on by looking up its MAC in the switch's MAC address table.

### Common mistakes
- Treating a MAC address as a security control. MAC addresses are easily changed (spoofed).
- Forgetting that virtual machines and phones may use randomized or virtual MAC addresses.

### Key terms
- **MAC address**: a 48-bit link-layer address.
- **OUI**: the manufacturer's part of a MAC address.
- **EtherType**: the field naming the protocol inside the frame.

## Lesson 2: How a switch learns and forwards

A switch's job is to deliver each frame only to the port where the destination device is. It does this by **learning** which MAC addresses live on which ports and keeping them in a **MAC address table**.

{{visual:switch-mac-learning}}

### Key ideas
- **Learning**: when a frame arrives, the switch records the **source** MAC address and the port it came in on.
- **Forwarding**: the switch looks up the **destination** MAC. If it knows the port, it sends the frame only there.
- **Flooding**: if the destination is unknown, or the frame is a broadcast, the switch sends it out of every port except the one it arrived on.
- **Aging**: entries that are not seen for a while (commonly 300 seconds) are removed, so the table stays current when devices move.
- Switches forward frames without changing them, at very high speed in hardware.

### In practice
- View the table on a typical network switch: `show mac address-table`. Find one device: `show mac address-table address 0015.5d0a.142c`.
- If a device's MAC appears on an uplink port instead of an access port, it is connected to another switch further down the line.

### Common mistakes
- Expecting a newly connected device to be reachable before it has sent any traffic. Until it does, the switch has not learned it (the first frames are flooded).
- Ignoring a MAC address that keeps jumping between two ports. That often means a loop or a duplicate address.

### Key terms
- **MAC address table**: the switch's record of MAC-to-port mappings.
- **Flooding**: sending a frame out of all ports.
- **Aging time**: how long an unused entry stays in the table.

## Lesson 3: Collision and broadcast domains

Two terms describe how far certain traffic spreads on a network: **collision domains** and **broadcast domains**. Understanding them explains why networks are divided and why very large flat networks become slow.

{{visual:broadcast-domains}}

### Key ideas
- A **collision domain** is where two devices transmitting at once would interfere. Old hubs put every device in one collision domain. On a modern switch, **each port is its own collision domain**, and with full duplex, collisions do not happen at all.
- A **broadcast domain** is the set of devices that receive each other's broadcasts. A switch forwards broadcasts to all its ports, so by default **a whole switched network is one broadcast domain**.
- **Routers separate broadcast domains**: broadcasts do not cross a router.
- **VLANs** split one switch into several broadcast domains (covered in Module 16).
- Every broadcast must be processed by every device in the domain. Very large broadcast domains waste bandwidth and CPU.

### In practice
- A network of hundreds of devices on one flat subnet often suffers from broadcast noise (ARP, DHCP, discovery protocols). Splitting it into VLANs and subnets fixes this.
- A broadcast storm, usually caused by a switching loop, can bring a whole broadcast domain down at once.

### Common mistakes
- Thinking switches stop broadcasts. They forward them everywhere in the VLAN.
- Building one giant subnet for a whole building "because it's simpler".

### Key terms
- **Collision domain**: where simultaneous transmissions can collide.
- **Broadcast domain**: where broadcasts reach.
- **Broadcast storm**: broadcasts multiplying out of control.

## Lesson 4: ARP: finding a MAC from an IP

Hosts know the **IP address** they want to reach, but frames need a **MAC address**. The **Address Resolution Protocol (ARP)** bridges the two on IPv4 networks.

{{visual:arp-exchange}}

### Key ideas
- When a host needs to send to an IP on its own subnet, it **broadcasts an ARP request**: "Who has 10.0.10.20? Tell 10.0.10.57."
- The owner replies directly (**unicast ARP reply**) with its MAC address.
- The result is stored in the **ARP cache** for a short time so the host does not ask every time.
- For destinations on **other** networks, the host ARPs for its **default gateway's** MAC, then sends the packet to the gateway.
- A **gratuitous ARP** is an unsolicited announcement, used when a device comes online or takes over an address (for example, in gateway failover).
- ARP has no authentication, which makes **ARP spoofing** possible: an attacker answers with their own MAC to intercept traffic.

### In practice
- View the ARP cache: `arp -a` (Windows, Linux) or `Get-NetNeighbor` (PowerShell), `show ip arp` on network gear.
- No ARP entry for the gateway usually means a layer 2 problem: wrong VLAN, bad cable or the gateway is down.
- Clear a stale entry after replacing a device: `arp -d *` (Windows, as admin).

### Common mistakes
- Looking for a remote server's MAC in the ARP cache. You will only find the gateway's.
- Missing a duplicate IP address. Two different MACs answering for one IP is a classic sign.

### Key terms
- **ARP**: maps IPv4 addresses to MAC addresses.
- **ARP cache**: recent IP-to-MAC mappings.
- **ARP spoofing**: forging ARP replies to redirect traffic.

## Lesson 5: Duplex, speed and autonegotiation

Each Ethernet link runs at a **speed** (10 Mbps up to 100 Gbps and beyond) and a **duplex** mode. Both ends must agree. When they do not, the link may come up but perform terribly, a classic hard-to-spot problem.

{{visual:duplex-mismatch}}

### Key ideas
- **Full duplex**: send and receive at the same time. Standard on all modern switched links.
- **Half duplex**: only one direction at a time, with collision detection. Legacy.
- **Autonegotiation** lets both ends agree on the best speed and duplex automatically. It should be enabled on both ends, or both ends should be set manually to the same values.
- A **duplex mismatch** (one end full, the other half) still passes traffic, but with heavy errors: late collisions on the half-duplex side, CRC errors on the other, and painfully slow transfers.
- A link that negotiates a lower speed than expected (for example 100 Mbps instead of 1 Gbps) often points to a damaged cable or a bad pair.

### In practice
- Windows: `Get-NetAdapter | Select-Object Name, LinkSpeed, FullDuplex`.
- Linux: `ethtool eth0`.
- Network gear: `show interfaces status` (speed and duplex per port) and `show interfaces <port>` (error counters such as CRC and collisions).

### Common mistakes
- Hard-setting speed and duplex on one end only. The other end, still on auto, falls back to half duplex: an instant mismatch.
- Replacing the computer when the cable is negotiating at 100 Mbps.

### Key terms
- **Full / half duplex**: simultaneous / one-direction-at-a-time transmission.
- **Autonegotiation**: automatic speed and duplex agreement.
- **CRC error**: a frame that failed its error check.

## Lesson 6: MTU, jumbo frames and baby giants

Every link has a limit on how big a packet can be. That limit is the **MTU** (maximum transmission unit). On standard Ethernet it is **1500 bytes** of payload. When a packet is bigger than a link's MTU, the packet is split up, rejected or silently lost, and the symptom (small things work, big things hang) confuses many people.

### Key ideas
- **MTU** is the largest IP packet a link carries, not counting the Ethernet header and trailer. Standard Ethernet: 1500 bytes. The largest standard frame on the wire is 1518 bytes (14-byte header, 1500 payload, 4-byte FCS), or 1522 with an 802.1Q VLAN tag.
- **Jumbo frames** are frames with a payload larger than 1500 bytes, commonly up to about 9000. They cut per-packet overhead for bulk traffic such as storage and backups. Jumbo frames are not part of the original IEEE 802.3 standard, so support and the maximum size vary by vendor and model.
- **Baby giants** are frames only slightly over the standard size, typically up to about 1600 bytes. They appear when a protocol adds a header to a full 1500-byte packet, for example VLAN tagging, MPLS labels or other encapsulation. Many switches accept them; a port not set up for them counts them as oversize ("giant") errors and drops them.
- **Every device on the path must agree.** The MTU must be large enough on every host NIC, switch port and router interface in the path. One link left at 1500 breaks a jumbo-frame path.
- **IPv4 can fragment; IPv6 routers do not.** An IPv4 router may split a packet unless its **Don't Fragment (DF)** bit is set. Most modern traffic sets DF and relies on **Path MTU Discovery**: a router that cannot forward a packet sends back an ICMP "fragmentation needed" message (type 3, code 4). IPv6 uses an ICMPv6 "Packet Too Big" message instead. If a firewall blocks those ICMP messages, the sender never learns the limit and large transfers stall.
- **Tunnels shrink the usable MTU.** VPNs, GRE and PPPoE add headers. PPPoE, for example, commonly leaves a 1492-byte MTU. TCP copes by agreeing a smaller **MSS** (maximum segment size, the TCP payload) in the handshake: 1460 bytes on a 1500-byte MTU with no options.

### In practice
- Check the MTU on a host. Windows: `Get-NetIPInterface | Select-Object InterfaceAlias, NlMtu`. Linux: `ip link show eth0` (the `mtu` field).
- Find the real path limit with a ping that may not fragment. Windows: `ping -f -l 1472 192.0.2.10`. Linux: `ping -M do -s 1472 192.0.2.10`. A size of 1472 bytes plus 8 bytes of ICMP header plus 20 bytes of IP header makes a 1500-byte packet. If it fails and a smaller size works, something on the path has a smaller MTU.
- On a Cisco switch, `show interfaces <port>` prints the interface MTU, and its counters include **giants** (frames over the maximum) and CRC errors. Switch-wide frame-size settings differ between platforms (some use a `system mtu` or `system jumbomtu` command, and some need a reload), so check the documentation for the exact model before changing anything.
- Change one end at a time only in a lab or a maintenance window. Raising the MTU on a server while the switch port is still at 1500 means the server's large frames are dropped.

### Common mistakes
- Enabling jumbo frames on the hosts but not on every switch port and router interface between them.
- Blocking all ICMP on a firewall, which breaks Path MTU Discovery and makes large downloads hang while pings and small web pages still work.
- Mixing MTUs on one VLAN. Hosts in the same subnet must use the same MTU, or large frames between them are lost.

### Key terms
- **MTU**: the largest packet a link can carry; 1500 bytes on standard Ethernet.
- **Jumbo frame**: an Ethernet frame with a payload over 1500 bytes, commonly up to about 9000.
- **Baby giant**: a frame slightly larger than standard, usually caused by an added tag or header.
- **Path MTU Discovery**: finding the smallest MTU along a path using the DF bit and ICMP error messages.
- **MSS**: the largest TCP payload a host will send in one segment.
