# Module 44: DMVPN and Overlay VPN Designs

A site-to-site VPN between two offices is simple. A company with fifty branches needs a design: how the tunnels are built, how branches reach each other, how routes are exchanged and how big a packet can be once it is wrapped. This module covers GRE tunnels, the three phases of Dynamic Multipoint VPN (DMVPN), the difference between route-based and policy-based VPNs, running BGP over IPsec, and the MTU problems that tunnels cause. Examples use Cisco IOS syntax and invented networks. Public addresses come from the documentation ranges (`198.51.100.0/24` and `203.0.113.0/24`) and private ranges are used inside the tunnels. Other vendors use different syntax for the same ideas, so check your product's documentation before you type a command on a real device.

## Lesson 1: GRE and GRE over IPsec

Headquarters and a branch office each have a router with a public address on the internet. The offices use private addresses (`10.1.0.0/16` at headquarters, `10.2.0.0/16` at the branch), and the internet will not carry packets for private addresses. Both offices also run a routing protocol, such as OSPF, and want their routers to exchange routes directly. You need something that makes the two routers look as if a cable connected them. By the end of this lesson you will be able to explain how Generic Routing Encapsulation (GRE) does that, why it is not private by itself, and how adding IPsec fixes it.

### Tunnels, underlay and overlay

A tunnel carries one packet inside another. The router takes the original packet, puts it inside a new packet addressed to the router at the other end, and sends that across the internet. The far router removes the outer packet and forwards the original one. The internet only ever sees the outer packet, so it never needs to know about `10.2.0.0/16`.

Two words describe the layers. The **underlay** is the real network that carries the outer packets, here the internet between `203.0.113.2` and `198.51.100.2`. The **overlay** is the virtual network built on top, here the tunnel and the private addresses inside it. If the underlay cannot deliver a packet between the two public addresses, the overlay cannot work, so a broken tunnel is always worth checking from the bottom up.

### How GRE wraps a packet

GRE, defined in RFC 2784, is the encapsulation most often used for this job. The router adds a GRE header of at least 4 bytes, whose main field says what kind of packet is inside, and then a new outer IPv4 header whose protocol number is 47 (GRE travels directly inside IP, not inside TCP or UDP). The outer header carries the **tunnel source** and **tunnel destination**, which are the public addresses of the two routers. The two headers together add 24 bytes to every packet, a figure that matters in the last lesson of this module.

GRE can carry almost any protocol, which makes it more flexible than it sounds. In particular it can carry multicast and broadcast traffic, which is what routing protocols such as OSPF and EIGRP use to find their neighbors. Many older IPsec tunnels could not carry multicast, and that is why GRE became the common way to connect sites that need to run a routing protocol between them.

On a router, a GRE tunnel is a virtual **tunnel interface** with its own IP address. The routers use the inner tunnel addresses (for example `172.16.0.1` and `172.16.0.2` on a `/30`) as if they were the two ends of a point-to-point cable. Routing protocols run across it, and static routes can point at it.

### Why GRE alone is not private

GRE has no encryption and no authentication. Anyone who can see the packets on the path between the routers can read the contents of the tunnel, and anyone who can inject packets that carry the right addresses can send traffic into it. Calling something a tunnel does not make it a secure channel. A GRE tunnel across the internet that is not protected by anything else is closer to a postcard than to a sealed envelope.

The usual fix is to run IPsec over GRE. The router first builds the GRE packet, then IPsec encrypts and authenticates that whole packet using ESP (Encapsulating Security Payload). This design is called GRE over IPsec. Because the two GRE endpoints are also the two IPsec endpoints, IPsec can use **transport mode**, which keeps the outer IP header that GRE already added and only protects what follows it. Tunnel mode would add a second outer IP header and waste 20 more bytes on every packet. Cisco's DMVPN documentation recommends transport mode for this reason.

The pieces of the IPsec side come from the VPN module: a transform set or proposal that names the encryption and integrity algorithms, and an IPsec profile that groups the settings so you can attach them to an interface. Attaching the profile to the tunnel interface is what tells the router to encrypt everything the tunnel carries.

### Keeping a tunnel honest

A GRE interface has a weakness. It is only a virtual interface, so it can stay "up" while the router at the far end has failed, because nothing on the interface notices that nobody is answering. Traffic is then sent into a tunnel that goes nowhere. Two things fix this. A **keepalive** on the tunnel interface makes the router send small probe packets and mark the interface down if they are not answered. A routing protocol running across the tunnel does the same job in a different way, since the neighbor relationship drops when the far router stops responding.

The second trap is **recursive routing**. The tunnel destination is reached across the underlay, but if the router learns a route to that destination through the tunnel itself, it tries to send the outer packet into the tunnel it is trying to build. The tunnel then collapses and reforms over and over, and IOS logs a message that the tunnel was disabled because of recursive routing. Avoid it by making sure the route to the tunnel destination always uses the real underlay interface, usually with a static route or default route that points at the internet and with the tunnel's inside networks never advertised into the underlay.

### In practice

Headquarters has a router at `203.0.113.2` and a branch has a router at `198.51.100.2`. A GRE tunnel uses `172.16.0.0/30` inside. On the headquarters router:

```text
interface Tunnel0
 ip address 172.16.0.1 255.255.255.252
 tunnel source 203.0.113.2
 tunnel destination 198.51.100.2
```

The branch router has the mirror image, with the two public addresses reversed and the inside address `172.16.0.2`. Run `show interfaces Tunnel0` and look for `line protocol is up` and for the line that names the tunnel source, destination and the protocol, `GRE/IP`. Once both ends are up, the routers can form an OSPF neighbor relationship across `172.16.0.0/30`.

To protect the tunnel, define an IPsec profile and apply it with `tunnel protection ipsec profile VPN-PROFILE` under the tunnel interface. Confirm with `show crypto ipsec sa` that the packets encrypted and decrypted counters both increase when you send traffic. If only the encrypted counter rises, the packets leave but nothing useful comes back, which points at the far end or the path between.

### Common mistakes

- Using GRE across the internet with no IPsec and assuming it is private.
- Using a tunnel destination that is only reachable through the tunnel itself. This causes recursive routing and the tunnel flaps.
- Forgetting that the tunnel interface lowers the usable packet size.
- Letting two branches use the same tunnel network.

### Key ideas

- GRE wraps another protocol in IP protocol 47 and adds about 24 bytes, a 4-byte GRE header and a new 20-byte IP header.
- A GRE tunnel is a virtual interface that can carry routing protocols, including multicast.
- GRE has no encryption. GRE over IPsec protects it, usually in transport mode because the endpoints are the same.
- The underlay must reach the tunnel destination without using the tunnel.
- Keepalives or a routing protocol are needed to notice that the far end is gone.

### Key terms

- **GRE**: a tunneling protocol that wraps other protocols in IP.
- **Underlay**: the real network that carries the outer packets.
- **Overlay**: the virtual network built on top, such as the tunnels.
- **Tunnel interface**: a virtual interface that represents a tunnel.
- **Transport mode**: IPsec mode that protects the payload but keeps the original IP header.

## Lesson 2: DMVPN phases

Headquarters now needs to connect fifty branches. With plain GRE over IPsec, the hub router needs a separate tunnel interface for every branch, each with its own address range, its own IPsec settings and its own routing neighbor. Adding the fifty-first branch means editing the hub. Branch addresses that come from a cable or DSL provider can change without warning, and a tunnel that names the branch's address as its destination breaks when that happens. And if two branches need to talk to each other, their traffic goes up to headquarters and back down, even when they are in the same city. By the end of this lesson you will understand how DMVPN removes these problems and what the three phases change.

### The three parts of DMVPN

Dynamic Multipoint VPN combines three technologies that each solve one of those problems. **Multipoint GRE (mGRE)** lets a single tunnel interface build tunnels to many peers instead of one. The hub needs only one tunnel interface, however many branches there are, and the interface has no fixed tunnel destination.

An mGRE interface then needs some way to find out which public address to put on each outer packet. That is the job of **NHRP**, the Next Hop Resolution Protocol, defined in RFC 2332. NHRP was designed for networks where devices share one subnet but cannot reach each other directly, which RFC 2332 calls non-broadcast multi-access (NBMA) networks. The tunnel behaves like that: every router has an address in `172.16.0.0/24`, yet the routers can only reach each other by their real public addresses. NHRP keeps the table that links the two, the tunnel address and its **NBMA address**, which is the real underlay address. The third part is **IPsec**, which encrypts everything as in lesson 1.

### How spokes and the hub find each other

The hub is the only device whose address never changes, so it acts as the NHRP server (the Next Hop Server, or NHS). Each spoke is configured with the hub's tunnel address and public address. When a spoke boots, it brings up its tunnel to the hub and sends the hub an NHRP registration saying "tunnel address `172.16.0.11` is at public address `198.51.100.2`". The hub stores the pair. This registration is why the hub does not need any per-branch configuration, and why a branch whose public address changes simply registers again with the new one.

When a router needs to reach another spoke's tunnel address and has no entry for it, it sends an NHRP resolution request to the hub, which answers with the other spoke's public address. The first router can then build a tunnel directly to that address. The IPsec session between them is negotiated at that moment. This on-demand tunnel is the "dynamic" in DMVPN.

### Phase 1: everything through the hub

In phase 1 the hub uses mGRE, but each spoke uses an ordinary point-to-point GRE tunnel with the hub as its destination. A spoke has no way of building a tunnel to another spoke, so spoke-to-spoke traffic always crosses the hub. It is the simplest phase to understand and configure. The hub can summarize or even advertise only a default route to the spokes, which keeps spoke routing tables small. The cost is that the hub carries all branch-to-branch traffic.

### Phase 2: direct tunnels between spokes

In phase 2 the spokes also use mGRE. When a spoke wants to reach a network behind another spoke, it asks the hub with NHRP who owns the tunnel address of that spoke and builds a direct tunnel. For this to work, the spoke must learn the other spoke's tunnel address as the next hop of the route, so the hub has to pass routes on without changing the next hop. As a result, the hub cannot summarize the spokes' networks, and every spoke needs the full list of routes. With hundreds of spokes that becomes a burden, and this is the reason phase 2 is rarely chosen for new designs.

### Phase 3: the hub tells the spokes to take a shortcut

Phase 3 removes the restriction. The hub sends spokes only a summary or a default route, so the first packet between two spokes goes to the hub, which forwards it. The hub then sends an **NHRP redirect** back to the sending spoke, telling it that a shorter path exists. The spoke asks for the other spoke's public address, builds the direct tunnel, and installs a more specific route, a **shortcut**, in its own table. Later packets go straight to the other spoke. Routing tables stay small and traffic still takes the direct path.

Because the hub no longer has to preserve next hops, phase 3 scales much better and is the usual choice today. Which phase a network uses is not a setting by itself. It results from the tunnel modes, the NHRP commands and how the routing protocol is configured, and all the routers in one DMVPN should follow the same phase.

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

`ip nhrp network-id` identifies the NHRP domain on this interface (Cisco says the value is locally significant, but using the same number on every router is a sensible habit), `ip nhrp map multicast dynamic` lets the hub send routing-protocol multicast to every spoke that registers, and `ip nhrp redirect` makes the hub send the redirects described above. A spoke looks like this:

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

The `ip nhrp nhs` line names the hub by both its tunnel address and its public (NBMA) address, and `ip nhrp shortcut` lets the spoke act on redirects. Check the result with `show dmvpn`, which lists each peer, its state and whether the entry is static (the hub, from configuration) or dynamic (learned through NHRP). The `show ip nhrp` command lists the NHRP table. In a phase 3 network, the first packet between two spokes takes the hub path, and a dynamic entry for the other spoke then appears in `show dmvpn` while later packets go direct.

### Common mistakes

- Summarizing routes on the hub in a phase 2 design, which sends spoke traffic through the hub.
- Forgetting `ip nhrp redirect` on the hub or `ip nhrp shortcut` on a spoke in phase 3.
- Using different NHRP authentication strings on the hub and spokes, or forgetting that `ip nhrp network-id` is only locally significant on each router (it can differ between routers, though using one value across the network keeps things easy to follow).
- Having only one hub with no backup, so one failure disconnects everything.
- Mixing phase 1 spokes and phase 3 spokes in the same cloud without understanding the effect.

### Key ideas

- DMVPN combines mGRE (one interface, many tunnels), NHRP (tunnel address to public address) and IPsec.
- Spokes register with the hub, so the hub needs no per-branch configuration and spoke addresses may change.
- Phase 1 sends all traffic through the hub. Phase 2 builds direct tunnels but stops the hub summarizing. Phase 3 uses redirects and shortcuts so the hub can summarize.
- The phase follows from configuration and should be the same across the network.

### Key terms

- **DMVPN**: a VPN design using mGRE, NHRP and IPsec to build hub-and-spoke and spoke-to-spoke tunnels.
- **mGRE**: multipoint GRE, one tunnel interface to many peers.
- **NHRP**: the protocol that maps tunnel addresses to real addresses.
- **NBMA address**: the real (underlay) address of a tunnel endpoint.
- **Shortcut**: a direct route installed after NHRP resolves a spoke-to-spoke path.

## Lesson 3: Route-based vs policy-based VPN

Whatever the topology, every IPsec VPN has to answer one question for each packet: encrypt it or send it in the clear? The way a device answers decides how flexible the VPN is, how it behaves when you add a site, and whether it can carry a routing protocol. There are two answers in use, called policy-based and route-based. By the end of this lesson you will be able to explain each, say which suits a given design and recognize what goes wrong in each one.

### Policy-based VPN: a list decides

In a policy-based VPN the decision comes from an access list. The administrator writes a rule such as "traffic from `10.1.0.0/16` to `10.2.0.0/16` is protected". Packets that match, which are called **interesting traffic**, are encrypted and sent to the peer. Everything else goes out normally. On Cisco IOS the list is tied to the peer and the IPsec settings in a **crypto map**, which is then applied to the physical interface that faces the internet.

This is the original IPsec design, and it works well for a single, stable pair of sites. Its weakness is that the list is the whole design. Each pair of subnets needs a rule, and the peer needs the same rule with source and destination swapped. If the lists do not mirror each other exactly, the two sides disagree on what to protect and the tunnel may come up but pass nothing. As sites and subnets are added, the lists multiply. And because there is no interface, there is no good place to run a routing protocol or to make a backup path.

### Route-based VPN: the routing table decides

In a route-based VPN the router builds a tunnel interface and treats the VPN as an ordinary link. Whatever the routing table sends out that interface is encrypted, and nothing else needs a rule. To protect traffic for `10.2.0.0/16`, you add a route to `10.2.0.0/16` through the tunnel. The tunnel interface can be a GRE tunnel with IPsec added, as in lesson 1, or an IPsec **virtual tunnel interface (VTI)**, which applies IPsec directly to a tunnel without GRE.

Since the tunnel is an ordinary interface, everything you already know applies to it. You can run OSPF or BGP over it, send traffic over two tunnels at once, and let a floating static route take over when the main one fails. Adding a subnet at a site means a routing change, not a new matching list at both ends. This is why DMVPN and nearly all modern designs are route-based.

### Choosing between them

The difference between a GRE tunnel with IPsec and a VTI is the extra GRE header. A VTI leaves it out, which saves 4 bytes per packet, but it carries only IP traffic, whereas GRE can carry other protocols and multicast. Most modern networks only need IP, so both work, and the VTI is slightly leaner.

The choice often depends on the other end. Some firewalls, older devices and cloud VPN gateways support only policy-based tunnels, and some only route-based. Both ends of a tunnel have to agree on how they select traffic, so find out what the peer supports before you design. When your side is route-based and the peer is policy-based, the two have to agree on which traffic the tunnel protects. Many devices let you give the route-based side broad traffic selectors, such as the whole of your range to the whole of theirs, so that the peer's list matches. How this is done differs by vendor, so read the peer's guide before you promise a design.

### Routing traps in route-based designs

Route-based VPNs bring one trap that comes directly from how they work: the router will send into the tunnel anything the routing table points there. If you add a default route that points into the tunnel, the packets that build the tunnel, the outer packets sent to the peer's public address, can be captured by that route too, and the tunnel will fail. Make sure a more specific route to the peer's public address uses the real internet interface. The same care applies when you grow the network. Suppose a third site, with `10.3.0.0/16`, joins the two sites above. In a route-based design you build one more tunnel and add routes for the new range at each site, and the existing tunnels are untouched. In a policy-based design every site that must reach the new one needs a new rule, and the peers' lists must be edited in step, which is where most outages from this kind of change begin.

### In practice

A route-based VPN using a VTI and a static route:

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

`tunnel mode ipsec ipv4` is the line that makes this a VTI rather than GRE. Traffic to `10.2.0.0/16` leaves through `Tunnel1` and is encrypted. If the tunnel goes down, a floating static route (a second route with a higher administrative distance) or a routing protocol can move the traffic to another path. A policy-based version would need an access list from `10.1.0.0/16` to `10.2.0.0/16` in a crypto map, and the reverse list on the peer. Use `show ip route 10.2.0.0` to confirm that the route points at the tunnel, and `show crypto ipsec sa` to see the traffic counters.

### Common mistakes

- Using mirrored access lists that do not truly mirror, so the peers disagree about which traffic to protect.
- Expecting a policy-based tunnel to carry a routing protocol.
- Running route-based and policy-based VPNs to the same peer without planning the overlap.
- Forgetting that a default route into the tunnel can capture the packets that build the tunnel.

### Key ideas

- A policy-based VPN encrypts traffic that matches an access list, tied to a crypto map. Both peers need matching lists.
- A route-based VPN encrypts whatever the routing table sends into a tunnel interface.
- Route-based tunnels support routing protocols, multiple paths and simple failover, so they suit growing networks.
- A VTI drops the GRE header and carries IP only.
- The peer's support often decides the choice, so check it first.

### Key terms

- **Policy-based VPN**: encryption chosen by matching traffic against a list.
- **Route-based VPN**: encryption applied to anything routed through a tunnel interface.
- **VTI**: a virtual tunnel interface that carries IPsec directly.
- **Interesting traffic**: traffic that matches the rule for protection.
- **Crypto map**: a legacy IOS construct that applies a policy-based VPN to an interface.

## Lesson 4: Routing over tunnels with BGP over IPsec

With a route-based VPN, headquarters and a branch can learn each other's networks through the tunnel instead of someone typing static routes. For two sites a static route is fine. With many sites, several tunnels per site or a cloud network on the other end, dynamic routing keeps the network working when something changes. Large enterprises and cloud providers often choose the Border Gateway Protocol (BGP) for this, and cloud VPN gateways usually speak it. By the end of this lesson you will understand why, and how to bring up and check a BGP session across a tunnel.

### Why BGP for tunnels

A routing protocol decides which prefixes each router tells its neighbors about and which it believes. OSPF and EIGRP work well inside one organization, but BGP is built for exchanging routes between separate networks and for controlling which routes are accepted and preferred. Inside one site, OSPF finds the best path automatically. Across tunnels, you often want to make that choice yourself. A branch, a cloud network and a partner are separate networks, even if the same company runs them. BGP gives a company a way to say exactly which prefixes it will send and accept, and which tunnel is preferred when two exist. It also scales to thousands of routes.

Each BGP network is an **autonomous system** with an AS number. Two routers in different autonomous systems use eBGP, external BGP. In our example headquarters is AS 65001 and the branch is AS 65002. These numbers come from the private range 64512 to 65534, defined for use inside a company, so they are safe for designs and documentation.

### The BGP session runs over the tunnel

BGP is carried over TCP port 179, and it needs the two routers to open a TCP connection to each other, the neighbors. In a tunnel design the neighbors are the two tunnel addresses (`172.16.1.1` and `172.16.1.2`), not the public addresses. The session is then carried inside the tunnel and is encrypted along with everything else. The routing information is therefore protected, and the underlay never learns about the internal prefixes. Using the public addresses would send BGP outside the tunnel in the clear, and the route to the peer's public address would also have to be learned from BGP, which causes the recursive routing problem from lesson 1.

### Deciding who may send what

BGP trusts its neighbors to advertise only what they should, and a mistake spreads quickly. If a branch advertises a default route or a prefix that belongs to someone else, the other routers may send traffic to it. For that reason BGP over a tunnel nearly always has filters in both directions. A **prefix list** states exactly which prefixes are allowed. Apply one outbound to say what you will advertise, and one inbound to say what you will accept, so that a misconfigured or compromised peer cannot attract traffic it should not receive.

When two tunnels reach the same site, you decide which is the main path and which is the backup. BGP offers several attributes for this. The simplest in an organization is **local preference**: a higher value makes a path preferred for traffic leaving your network. Give the primary tunnel's routes a higher local preference, and the backup takes over only when the primary's routes are withdrawn.

### Detecting a dead tunnel quickly

BGP learns that a neighbor is gone when the neighbor stops sending keepalive messages, and the time it waits is the hold time. On Cisco IOS the keepalive is 60 seconds and the hold time is 180 seconds by default, so a failed tunnel can keep attracting traffic for up to three minutes. You can shorten the timers with the `neighbor timers` command, or use **BFD** (Bidirectional Forwarding Detection), a lightweight protocol that routers use to test the path every fraction of a second and tell BGP at once when it fails. Faster detection also means a short network hiccup can bring the session down, so choose values that suit the link.

### BGP and DMVPN

In a DMVPN the hub has many BGP neighbors, one per spoke. Typing each one would bring back the per-branch configuration DMVPN set out to remove. IOS offers dynamic neighbors: you define a range of tunnel addresses and the hub accepts a BGP session from any spoke inside it. Whichever routing protocol you use, the DMVPN phase from lesson 2 still decides what the hub may do with routes, in particular whether it can summarize. In a phase 3 design the hub can advertise a summary or a default route to each spoke, while the spokes advertise their own local networks to the hub, so each router keeps a short routing table and still gets direct spoke-to-spoke paths through NHRP shortcuts.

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

The `neighbor ... remote-as` line names the peer and its AS number. The `network` statement injects `10.1.0.0/16` into BGP, but only if that exact prefix is already in the routing table. The two prefix lists allow only the expected route in each direction.

Check with `show ip bgp summary`. The last column shows the state or, once the session is up, the number of prefixes received. A neighbor stuck in `Active` usually means the TCP connection is not completing, so check the tunnel and whether TCP port 179 is blocked. A session that is `Established` but has zero prefixes received usually means a filter, a missing `network` statement or the wrong address family. Use `show ip route bgp` to see the routes BGP has installed.

### Common mistakes

- Forming the BGP session over the public addresses instead of the tunnel addresses, so it is not protected.
- Advertising the tunnel and public prefixes into BGP, which creates routing loops.
- Not filtering what the branch or cloud peer may send.
- Leaving the default timers on a link that needs fast failover.
- Forgetting that the underlay route to the peer must not be learned over the tunnel.

### Key ideas

- BGP suits tunnel designs because it scales and gives policy control. Cloud VPN gateways usually use it.
- The BGP session uses the tunnel addresses and TCP port 179 inside the tunnel.
- Filter both directions with prefix lists, so only expected routes are exchanged.
- Local preference chooses the primary and backup tunnel.
- Default timers are slow, with a hold time of 180 seconds on IOS. BFD or shorter timers speed up failure detection.

### Key terms

- **BGP over IPsec**: a BGP session carried inside an IPsec tunnel.
- **eBGP**: BGP between different autonomous systems.
- **Local preference**: a BGP attribute that prefers one outbound path over another.
- **Prefix list**: a filter that permits or denies routes by prefix.
- **BFD**: a fast protocol that detects a failed path in milliseconds to seconds.

## Lesson 5: MTU, MSS and tunnel troubleshooting

A tunnel comes up, the routing protocol is fine and ping works across it, yet staff say web pages hang and large file transfers stall. This is the classic tunnel problem and it comes from packet size. By the end of this lesson you will know why wrapping a packet can make it too big, how the network is supposed to cope, why that sometimes fails, and how to find and fix it.

### Why a tunnel makes packets too big

Every link has an **MTU**, the maximum transmission unit: the largest IP packet it can carry in one piece. Ethernet's is normally 1500 bytes. A host that sends a full 1500-byte packet into a GRE tunnel gives the router a problem: GRE adds 24 bytes, so the wrapped packet would be 1524 bytes, too big for the 1500-byte link toward the internet. IPsec adds more. ESP (Encapsulating Security Payload) adds a header, an initialization vector, padding, a trailer and an integrity check value, which together usually come to somewhere between 50 and 75 bytes depending on the algorithms and the mode. For GRE over IPsec the usable payload is therefore often around 1400 bytes.

The router has three choices: shrink the packets before wrapping them, fragment them, or drop them and tell the sender. A tunnel interface has its own, smaller MTU. By default the GRE tunnel MTU is 24 bytes less than the physical interface (1476 on a 1500-byte link), and with IPsec it can be lowered further. `show interfaces Tunnel0` shows the value.

### Path MTU discovery and why it breaks

Hosts do not know the MTU of every link on the way to a server, so they find it out with **path MTU discovery (PMTUD)**, defined in RFC 1191. The sender sets the **DF (Don't Fragment)** bit in the IP header. A router whose next link is too small for such a packet drops it and sends back an ICMP message, "fragmentation needed" (type 3, code 4), which includes the smaller MTU. The sender lowers its packet size and tries again.

This only works if the ICMP message gets back. Many firewalls are configured to drop all ICMP, and then the sender never learns that its packets are too big. Small packets such as ping and DNS pass, because they fit. A page load or a download sends large packets that vanish, and the connection hangs with no error. This pattern, where small things work and large things fail, is the strongest sign of an MTU problem.

### Fixing it with MSS clamping

Most of the traffic that causes trouble is TCP, and TCP has its own control. When a TCP connection starts, each side announces its **MSS (maximum segment size)**, the largest chunk of data it will accept in one segment. The MSS is smaller than the MTU because the IP and TCP headers take space: with no options, 20 bytes each, so a 1500-byte MTU corresponds to an MSS of 1460. A router can rewrite the MSS in the handshake packets that pass through it, a technique called **MSS clamping**. If the tunnel's IP MTU is 1400, clamping the MSS to 1360 means both hosts send segments that fit, and nothing needs fragmenting or an ICMP message. Cisco's DMVPN configuration guide recommends exactly this pair, an IP MTU of 1400 with an MSS of 1360.

Fragmentation is the poorer alternative. The router splits large packets into pieces, which costs processing, and the pieces are often blocked or lost, and a packet with the DF bit set cannot be fragmented at all. UDP traffic such as voice has no MSS to clamp, so for it the right fix is a correct tunnel MTU and a working PMTUD.

On GRE tunnels there is one more detail. By default, a router does not run PMTUD on the GRE packets it creates. The command `tunnel path-mtu-discovery` turns it on, and then the router can learn about a smaller link on the underlay and lower the tunnel's MTU itself.

### Troubleshooting a tunnel in layers

When a tunnel does not work, check from the bottom up, so that each step rules out the one below. First, the underlay: can the two public addresses reach each other? Second, the IPsec security associations: has the negotiation finished, and do the encrypt and decrypt counters both increase? Third, the tunnel interface: is it up, with the right source and destination? Fourth, routing: does the route you expect point into the tunnel, and are neighbors up? Last, packet size. Checking MTU last avoids chasing size problems while the tunnel is down for a simpler reason.

### In practice

Find the real path size with a ping that forbids fragmentation. On a router:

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

On the router, `size` is the whole IP packet, so 1400 means a 1400-byte packet. On Linux and Windows the number is the payload, so add 28 bytes for the 20-byte IP header and the 8-byte ICMP header (1372 plus 28 equals 1400). The `-M do` and `-f` options set the DF bit. If a size fails with a "fragmentation needed" or a timeout, lower it and try again until you find the largest packet that passes. Then set the tunnel to match:

```text
interface Tunnel0
 ip mtu 1400
 ip tcp adjust-mss 1360
```

The MSS is the MTU minus 40 bytes for the IP and TCP headers (1400 minus 40 equals 1360). Then verify with `show dmvpn`, `show crypto ipsec sa` (look for encrypt and decrypt counters that both rise) and `show crypto isakmp sa`. For the case in this module's project, two branches reach each other through the hub, so check the DMVPN phase commands from lesson 2 as well as the MTU.

### Common mistakes

- Testing only with small pings and declaring the tunnel healthy.
- Blocking all ICMP on a firewall and breaking path MTU discovery.
- Setting the MSS on one end only.
- Lowering the MTU on the tunnel but not matching the MSS, so TCP still sends large segments.
- Changing MTU values on a live tunnel without a change window.

### Key ideas

- GRE adds 24 bytes and ESP roughly 50 to 75 more, so a 1500-byte packet no longer fits and 1400 is a common safe tunnel MTU.
- PMTUD relies on the DF bit and the ICMP "fragmentation needed" message. Firewalls that drop ICMP break it.
- The classic symptom is small packets working while large transfers hang.
- MSS clamping lowers the TCP segment size in the handshake, for example 1360 with an MTU of 1400.
- Test with a do-not-fragment ping, then troubleshoot the tunnel in layers from the underlay upward.

### Key terms

- **MTU**: the largest packet an interface can send without fragmenting.
- **MSS**: the largest TCP payload a host will send in one segment.
- **PMTUD**: the way a sender finds the smallest MTU on the path.
- **DF bit**: a flag that forbids fragmenting a packet.
- **Security association (SA)**: the agreed keys and rules for one direction of an IPsec tunnel.
