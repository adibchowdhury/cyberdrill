# Module 5: IPv4 Addressing

IP addresses are how devices find each other across networks, and IPv4 is still what most networks run on. This module explains how an IPv4 address is built, how the network and host parts are separated, which ranges are private or special, and how hosts decide where to send traffic.

## Lesson 1: IPv4 address structure

An **IPv4 address** is a 32-bit number that identifies a device's interface on a network. It is written as four decimal numbers separated by dots, called **dotted decimal**: `10.0.10.20`.

{{visual:ipv4-binary}}

### Key ideas
- 32 bits are split into four **octets** of 8 bits each. Each octet ranges from 0 to 255.
- Each octet is really binary: `10.0.10.20` is `00001010.00000000.00001010.00010100`. You need binary to understand subnetting.
- Bit values in an octet, left to right: 128, 64, 32, 16, 8, 4, 2, 1. Add the bits that are on: `11000000` = 128 + 64 = 192.
- An address belongs to an **interface**, not a whole device. A router with three interfaces has three addresses.
- IPv4 has about 4.3 billion addresses, which ran out long ago. NAT and IPv6 exist because of this.

### In practice
- See addresses on Windows: `ipconfig`; PowerShell: `Get-NetIPAddress -AddressFamily IPv4`; Linux: `ip -4 addr`.
- Practice converting between binary and decimal until it is quick. It makes every subnetting question easier.

### Common mistakes
- Writing invalid octets such as 256 or above.
- Assuming a device has only one IP address.

### Key terms
- **Octet**: 8 bits of an IPv4 address.
- **Dotted decimal**: the standard written form of IPv4 addresses.

## Lesson 2: Network and host portions

Every IPv4 address has two parts: the **network portion**, shared by all devices on the same subnet, and the **host portion**, unique to each device. The **subnet mask** decides where one ends and the other begins.

{{visual:network-host-split}}

### Key ideas
- In `192.168.1.25` with mask `255.255.255.0` (`/24`), the first 24 bits (`192.168.1`) are the network and the last 8 bits (`.25`) are the host.
- Devices on the **same network** talk directly (through switches). Devices on **different networks** need a router.
- The **network address** has all host bits set to 0 (`192.168.1.0`) and names the subnet. The **broadcast address** has all host bits set to 1 (`192.168.1.255`). Neither can be assigned to a device.
- Usable hosts = 2^(host bits) − 2. A /24 has 8 host bits: 256 − 2 = 254 usable addresses.
- Old **classful** addressing (Class A, B, C) fixed the mask by the first octet. It is obsolete, but you will still hear the terms.

### In practice
- To check whether two hosts are on the same subnet, compare their network portions using the mask.
- A host with the right IP but the wrong mask may reach some local devices and not others.

### Common mistakes
- Assigning the network or broadcast address to a device.
- Assuming every network is a /24.

### Key terms
- **Network / host portion**: shared / unique part of an address.
- **Network address / broadcast address**: the first / last address of a subnet.

## Lesson 3: Private, public and special addresses

Not all IPv4 addresses can be used everywhere. Some ranges are **private** (for internal networks), some are **public** (routable on the internet), and some are reserved for special purposes. Recognizing them on sight is a basic skill.

{{visual:address-classifier}}

### Key ideas
- **Private ranges** (RFC 1918), usable by anyone internally and not routed on the internet:
  - `10.0.0.0/8`
  - `172.16.0.0/12` (172.16.0.0 to 172.31.255.255)
  - `192.168.0.0/16`
- **Public addresses** are assigned by providers and registries and must be unique worldwide.
- **NAT** translates private addresses to a public address when traffic leaves for the internet.
- Special ranges:
  - `127.0.0.0/8`: **loopback** (the device itself, usually 127.0.0.1).
  - `169.254.0.0/16`: **APIPA / link-local**, self-assigned when DHCP fails.
  - `100.64.0.0/10`: shared address space used by providers for carrier-grade NAT.
  - `224.0.0.0/4`: **multicast**.
  - `0.0.0.0`: "this host" or "any", and `255.255.255.255`: local broadcast.

### In practice
- A user's PC showing `169.254.x.x` could not reach a DHCP server. Start troubleshooting DHCP and layer 2, not DNS.
- `ping 127.0.0.1` tests the local TCP/IP stack only, not the network.

### Common mistakes
- Using a public range internally because it "looked free". It breaks access to whoever actually owns it.
- Treating a 169.254 address as a real configuration.

### Key terms
- **RFC 1918**: the standard defining private IPv4 ranges.
- **APIPA**: automatic private addressing when DHCP fails.
- **Loopback**: an address that refers to the device itself.

## Lesson 4: Subnet masks and default gateways

A host needs three things to communicate beyond its own network: an **IP address**, a **subnet mask** and a **default gateway**. The mask decides what is local; the gateway is where everything else goes.

{{visual:local-or-gateway}}

### Key ideas
- The mask can be written in **dotted decimal** (`255.255.255.0`) or **prefix length** (`/24`). Both mean the same thing.
- Common masks: `/8` = 255.0.0.0, `/16` = 255.255.0.0, `/24` = 255.255.255.0, `/25` = 255.255.255.128, `/26` = 255.255.255.192, `/27` = 255.255.255.224, `/28` = 255.255.255.240, `/30` = 255.255.255.252.
- For every packet, the host checks: is the destination on my subnet? If yes, deliver directly (ARP for the destination). If not, send it to the **default gateway** (ARP for the gateway).
- The default gateway must be **on the same subnet** as the host.
- Hosts also need **DNS server** addresses to resolve names, but DNS is not needed to send packets to an IP address.

### In practice
- Windows: `ipconfig` shows address, mask and gateway. `route print` shows the full routing table, including the default route `0.0.0.0/0`.
- Linux: `ip route` shows `default via 10.0.10.1`.
- Classic symptom of a missing or wrong gateway: the host can reach local devices but nothing on other networks.

### Common mistakes
- Setting a gateway that is not in the host's subnet.
- A wrong mask that makes the host think a remote network is local, so it never sends that traffic to the gateway.

### Key terms
- **Subnet mask / prefix length**: two ways to write the network size.
- **Default gateway**: the router for off-subnet traffic.
- **Default route**: `0.0.0.0/0`, the route used when nothing more specific matches.

## Lesson 5: Unicast, broadcast and multicast

IPv4 traffic is sent to one, all or a group of receivers. Knowing which type you are looking at explains a lot of behavior on a network, from DHCP to video streaming.

{{visual:traffic-types}}

### Key ideas
- **Unicast**: one sender to one receiver. Almost all traffic: web, file shares, email.
- **Broadcast**: one sender to every host on the local subnet. Used by ARP and DHCP discovery. Routers do not forward broadcasts by default.
- **Multicast**: one sender to a group of interested receivers (`224.0.0.0/4`). Used by routing protocols (for example OSPF on 224.0.0.5), streaming and some discovery protocols. Switches and routers need extra features (such as IGMP snooping) to deliver it efficiently.
- **Anycast**: the same address on several devices, with traffic reaching the nearest one. Common for public DNS services.

### In practice
- DHCP works on a single subnet without extra setup because clients broadcast. Across subnets, routers need a **DHCP relay** (covered in the DHCP module).
- Heavy multicast traffic flooding every switch port often means IGMP snooping is off.

### Common mistakes
- Expecting a broadcast-based service to work across a router without a relay.
- Confusing a subnet's broadcast address with the limited broadcast 255.255.255.255.

### Key terms
- **Unicast / broadcast / multicast / anycast**: one-to-one / one-to-all / one-to-group / one-to-nearest.
- **IGMP snooping**: a switch feature that limits multicast to interested ports.
