# Module 44: DMVPN and Overlay VPN Designs

A site-to-site VPN between two offices is simple. A company with fifty branches needs a design: how the tunnels are built, how branches reach each other, how routes are exchanged and how big a packet can be once it is wrapped. This module covers GRE tunnels, the three phases of Dynamic Multipoint VPN (DMVPN), the difference between route-based and policy-based VPNs, running BGP over IPsec, and the MTU problems that tunnels cause. Examples use Cisco IOS syntax and invented networks. Public addresses come from the documentation ranges (`198.51.100.0/24` and `203.0.113.0/24`) and private ranges are used inside the tunnels. Other vendors use different syntax for the same ideas, so check your product's documentation before you type a command on a real device.

## Lesson 1: GRE and GRE over IPsec

Generic Routing Encapsulation (GRE, defined in RFC 2784) wraps almost any protocol inside IP. It makes a tunnel that behaves like a point-to-point link, which routers can run routing protocols across. GRE by itself does no encryption.

### Key ideas
- **GRE is IP protocol 47.** The original packet gets a 4-byte GRE header and a new outer IP header with the tunnel source and destination. That adds about 24 bytes per packet.
- **A GRE tunnel is a virtual interface.** It has its own IP address, can be placed in the routing table and can carry OSPF, EIGRP or BGP. Plain IPsec tunnels of the older kind could not carry multicast routing protocols, which is why GRE is often added.
- **GRE carries no security.** Anyone on the path can read and alter the contents. Add IPsec to protect it.
- **GRE over IPsec encrypts the GRE packet.** Because the endpoints are the same two addresses, IPsec is usually used in transport mode, which saves the extra outer header that tunnel mode would add.
- **The tunnel needs a working underlay.** The underlay is the ordinary network that carries the outer packets. If the underlay cannot reach the tunnel destination, the tunnel goes down.
- **Keepalives are limited.** A GRE interface stays up even when the far end is gone unless a keepalive is set or a routing protocol notices the loss.

### In practice
Headquarters has a router at `203.0.113.2` and a branch has a router at `198.51.100.2`. A GRE tunnel uses `172.16.0.0/30` inside:

```text
interface Tunnel0
 ip address 172.16.0.1 255.255.255.252
 tunnel source 203.0.113.2
 tunnel destination 198.51.100.2
```

The branch has the mirror image, with the addresses reversed. After this, `show interfaces Tunnel0` reports the interface up and the routers can form an OSPF neighbor across `172.16.0.0/30`. To protect it, add an IPsec profile and apply it to the tunnel with `tunnel protection ipsec profile VPN-PROFILE`. The profile names the transform set and the key settings from the VPN module.

### Common mistakes
- Using GRE across the internet with no IPsec and assuming it is private.
- Using a tunnel destination that is only reachable through the tunnel itself. This causes recursive routing and the tunnel flaps.
- Forgetting that the tunnel interface lowers the usable packet size.
- Letting two branches use the same tunnel network.

### Key terms
- **GRE**: a tunneling protocol that wraps other protocols in IP.
- **Underlay**: the real network that carries the outer packets.
- **Overlay**: the virtual network built on top, such as the tunnels.
- **Tunnel interface**: a virtual interface that represents a tunnel.
- **Transport mode**: IPsec mode that protects the payload but keeps the original IP header.

## Lesson 2: DMVPN phases

A hub-and-spoke network with a GRE tunnel from the hub to each of fifty branches needs a hub configuration entry for each branch. DMVPN removes that by using one multipoint GRE interface on the hub, plus the Next Hop Resolution Protocol (NHRP, RFC 2332) to find tunnel endpoints at run time.

### Key ideas
- **Three parts work together.** Multipoint GRE (mGRE) lets one interface build many tunnels. NHRP maps tunnel addresses to the real (NBMA) addresses. IPsec protects the traffic.
- **Spokes register with the hub.** Each spoke tells the hub its real address, so the hub learns where every spoke is, even if the spoke's address changes.
- **Phase 1: spokes talk only through the hub.** Each spoke uses a point-to-point GRE tunnel to the hub. All traffic, including spoke-to-spoke, goes through the hub. It is simple, and the hub can summarize routes.
- **Phase 2: spokes build direct tunnels.** Spokes use mGRE, ask the hub with NHRP who owns a tunnel address, and build a direct spoke-to-spoke tunnel. The routing protocol must keep the original spoke as the next hop. The hub therefore cannot summarize routes, which limits how large the network grows.
- **Phase 3: the hub redirects.** The hub sends an NHRP redirect when it forwards traffic between two spokes. The spokes then build a direct tunnel and install a shortcut. The hub can send summaries or even only a default route, which scales much better.
- **The phase is a configuration choice.** It is set by tunnel modes, NHRP commands and the routing protocol settings.

### In practice
A phase 3 hub tunnel looks like this:

```text
interface Tunnel0
 ip address 172.16.0.1 255.255.255.0
 ip nhrp network-id 1
 ip nhrp map multicast dynamic
 ip nhrp redirect
 tunnel source GigabitEthernet0/0
 tunnel mode gre multipoint
 tunnel protection ipsec profile VPN-PROFILE
```

and a spoke:

```text
interface Tunnel0
 ip address 172.16.0.11 255.255.255.0
 ip nhrp network-id 1
 ip nhrp nhs 172.16.0.1 nbma 203.0.113.2 multicast
 ip nhrp shortcut
 tunnel source GigabitEthernet0/0
 tunnel mode gre multipoint
 tunnel protection ipsec profile VPN-PROFILE
```

Check the result with `show dmvpn` and `show ip nhrp`. Static entries show the hub, and dynamic entries show the spoke-to-spoke tunnels that were built on demand. In a phase 3 network, a first packet between two spokes takes the hub path, and later packets go direct once the shortcut is installed.

### Common mistakes
- Summarizing routes on the hub in a phase 2 design, which sends spoke traffic through the hub.
- Forgetting `ip nhrp redirect` on the hub or `ip nhrp shortcut` on a spoke in phase 3.
- Using different NHRP network IDs or authentication on hub and spokes.
- Having only one hub with no backup, so one failure disconnects everything.
- Mixing phase 1 spokes and phase 3 spokes in the same cloud without understanding the effect.

### Key terms
- **DMVPN**: a VPN design using mGRE, NHRP and IPsec to build hub-and-spoke and spoke-to-spoke tunnels.
- **mGRE**: multipoint GRE, one tunnel interface to many peers.
- **NHRP**: the protocol that maps tunnel addresses to real addresses.
- **NBMA address**: the real (underlay) address of a tunnel endpoint.
- **Shortcut**: a direct route installed after NHRP resolves a spoke-to-spoke path.

## Lesson 3: Route-based vs policy-based VPN

An IPsec VPN must decide which traffic to protect. There are two ways to decide, and the choice shapes the whole design.

### Key ideas
- **Policy-based VPN matches traffic with an access list.** Packets that match the list, called interesting traffic, are encrypted. Everything else is sent in the clear. This is the original crypto-map method.
- **Route-based VPN uses a tunnel interface.** Any packet the routing table sends out the tunnel interface is encrypted. The interface can be a GRE tunnel or an IPsec virtual tunnel interface (VTI).
- **Route-based is flexible.** It supports dynamic routing, multicast, several paths and simple failover, because the tunnel is an ordinary interface that routes can use.
- **Policy-based needs matching lists at both ends.** Each pair of subnets needs a rule, and the lists must mirror each other. This grows hard to manage as sites are added, and a mismatch causes a tunnel that comes up and passes nothing.
- **Many firewalls and clouds support both.** Some cloud VPN gateways and older devices support only policy-based. Both ends must agree, so check what the peer supports before you design.
- **A VTI has no GRE header.** It saves the extra 4 bytes, but carries only IP, not other protocols, which suits most modern networks.

### In practice
A route-based VPN with a static route:

```text
interface Tunnel1
 ip address 172.16.1.1 255.255.255.252
 tunnel source 203.0.113.2
 tunnel destination 198.51.100.2
 tunnel mode ipsec ipv4
 tunnel protection ipsec profile VPN-PROFILE
!
ip route 10.2.0.0 255.255.0.0 Tunnel1
```

Traffic to `10.2.0.0/16` leaves through `Tunnel1` and is encrypted. If the tunnel goes down, a floating static route or a routing protocol can move the traffic to another path. A policy-based version would need an access list for `10.1.0.0/16` to `10.2.0.0/16` in a crypto map, plus the same list reversed on the peer.

### Common mistakes
- Using mirrored access lists that do not truly mirror, so the peers disagree about which traffic to protect.
- Expecting a policy-based tunnel to carry a routing protocol.
- Running route-based and policy-based VPNs to the same peer without planning the overlap.
- Forgetting that a default route into the tunnel can capture the packets that build the tunnel.

### Key terms
- **Policy-based VPN**: encryption chosen by matching traffic against a list.
- **Route-based VPN**: encryption applied to anything routed through a tunnel interface.
- **VTI**: a virtual tunnel interface that carries IPsec directly.
- **Interesting traffic**: traffic that matches the rule for protection.
- **Crypto map**: a legacy IOS construct that applies a policy-based VPN to an interface.

## Lesson 4: Routing over tunnels with BGP over IPsec

Once tunnels are route-based, the network can learn routes across them. Large enterprise and cloud designs often use BGP over IPsec because BGP scales, gives clear policy control and is the protocol cloud VPN gateways usually speak.

### Key ideas
- **BGP runs between tunnel addresses.** The two routers form a BGP session over the tunnel, using the addresses on the tunnel interface as neighbors.
- **eBGP is usual between organizations.** Each side has its own autonomous system number. Use private AS numbers (64512 to 65534) for internal designs and documentation.
- **BGP chooses the path by policy.** Local preference, AS path length and communities decide which tunnel carries traffic, so a primary and a backup tunnel are easy to define.
- **Routes are filtered at the edge.** Advertise only the prefixes you intend, and accept only the ones expected from the peer. A mistaken advertisement can pull traffic into the tunnel.
- **Fast failure needs help.** BGP keepalives are slow by default (the hold time is 180 seconds on Cisco IOS). A short hold time or BFD detects a dead tunnel faster, at the cost of more sensitivity.
- **The tunnel must carry the BGP port.** BGP uses TCP port 179. A filter on the underlay or the tunnel interface that drops it keeps the session down.
- **Overlapping addresses cause trouble.** Both sides must keep the tunnel networks and the internal prefixes unique.

### In practice
On the headquarters router, AS 65001, with the branch on AS 65002:

```text
router bgp 65001
 neighbor 172.16.1.2 remote-as 65002
 address-family ipv4
  network 10.1.0.0 mask 255.255.0.0
  neighbor 172.16.1.2 activate
  neighbor 172.16.1.2 prefix-list BRANCH-IN in
  neighbor 172.16.1.2 prefix-list HQ-OUT out
!
ip prefix-list BRANCH-IN seq 5 permit 10.2.0.0/16
ip prefix-list HQ-OUT seq 5 permit 10.1.0.0/16
```

Check with `show ip bgp summary` and `show ip route bgp`. A neighbor stuck in `Active` usually means the tunnel or TCP port 179 is blocked. A session that is `Established` but has zero prefixes received usually means a filter, a missing `network` statement or the wrong address family.

### Common mistakes
- Forming the BGP session over the public addresses instead of the tunnel addresses, so it is not protected.
- Advertising the tunnel and public prefixes into BGP, which creates routing loops.
- Not filtering what the branch or cloud peer may send.
- Leaving the default timers on a link that needs fast failover.
- Forgetting that the underlay route to the peer must not be learned over the tunnel.

### Key terms
- **BGP over IPsec**: a BGP session carried inside an IPsec tunnel.
- **eBGP**: BGP between different autonomous systems.
- **Local preference**: a BGP attribute that prefers one outbound path over another.
- **Prefix list**: a filter that permits or denies routes by prefix.
- **BFD**: a fast protocol that detects a failed path in milliseconds to seconds.

## Lesson 5: MTU, MSS and tunnel troubleshooting

Every tunnel adds headers. A full-size 1500-byte packet no longer fits inside a 1500-byte link once it is wrapped. The result is the classic tunnel symptom: small things work, such as ping and DNS, but large downloads and some web pages stall.

### Key ideas
- **The overhead is real.** GRE adds about 24 bytes. IPsec ESP adds more, usually between 50 and 75 bytes depending on the algorithm and mode. Together, the usable payload through a GRE over IPsec tunnel is often about 1400 bytes.
- **MTU is the largest packet an interface can send.** A tunnel interface has an MTU lower than the underlay's. IOS often calculates it, and `show interfaces Tunnel0` shows it.
- **Path MTU discovery (PMTUD) depends on ICMP.** A sender sets the Don't Fragment bit. A router that cannot forward the packet returns ICMP "fragmentation needed" (type 3, code 4). If a firewall drops that ICMP, the sender never learns and the connection hangs.
- **MSS clamping fixes TCP at the source.** The maximum segment size (MSS) tells the peer the largest TCP payload to send. The router can lower the MSS in the TCP handshake so packets fit.
- **Fragmentation is a poor fix.** It costs CPU, and fragments are often blocked or lost. It does not help traffic with the DF bit set.
- **Troubleshoot in layers.** Check the underlay, then the IPsec security associations, then the tunnel interface, then routing, then MTU.

### In practice
Test the real path size with a ping that forbids fragmentation. On a router:

```text
ping 10.2.0.1 size 1400 df-bit
```

On a Linux host:

```bash
ping -M do -s 1372 10.2.0.1
```

On Windows:

```powershell
ping -f -l 1372 10.2.0.1
```

The sizes are the payload, so add 28 bytes for the IP and ICMP headers (1372 plus 28 equals 1400). Raise or lower the size until you find the largest packet that passes. Then set the tunnel and clamp TCP to match:

```text
interface Tunnel0
 ip mtu 1400
 ip tcp adjust-mss 1360
```

The MSS is the MTU minus 40 bytes of IP and TCP headers (1400 minus 40 equals 1360). Verify with `show dmvpn`, `show crypto ipsec sa` (look for encrypt and decrypt counters that both rise) and `show crypto isakmp sa`. For the case in this module's project, two branches reach each other through the hub, so check the DMVPN phase commands from lesson 2 as well as the MTU.

### Common mistakes
- Testing only with small pings and declaring the tunnel healthy.
- Blocking all ICMP on a firewall and breaking path MTU discovery.
- Setting the MSS on one end only.
- Lowering the MTU on the tunnel but not matching the MSS, so TCP still sends large segments.
- Changing MTU values on a live tunnel without a change window.

### Key terms
- **MTU**: the largest packet an interface can send without fragmenting.
- **MSS**: the largest TCP payload a host will send in one segment.
- **PMTUD**: the way a sender finds the smallest MTU on the path.
- **DF bit**: a flag that forbids fragmenting a packet.
- **Security association (SA)**: the agreed keys and rules for one direction of an IPsec tunnel.
