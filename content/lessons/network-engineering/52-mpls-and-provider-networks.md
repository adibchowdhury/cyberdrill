# Module 52: MPLS and Provider Networks

Many companies buy their wide area network from a carrier instead of building it. The carrier sells an "MPLS circuit" or an Ethernet service, hands off a cable at each site, and runs the network in between. Engineers on the customer side rarely configure the carrier's routers, but they must understand what the carrier does, what it promises and what it sees, or they cannot troubleshoot a branch that is "up" but silent. This module covers MPLS labels and the forwarding plane, MPLS L3VPN with route distinguishers and route targets, CE-PE routing, L2VPN and carrier Ethernet, and how to read a handoff and a service level agreement. Examples use Cisco IOS-style syntax with private and documentation addresses (`198.51.100.0/24`, `203.0.113.0/24`, and private ASNs such as 65001). Other vendors use different commands, so check your documentation.

## Lesson 1: Labels, LDP and the forwarding plane

Multiprotocol Label Switching (MPLS) forwards packets by short labels instead of looking up the destination IP address at every router.

### Key ideas
- **A label is a 20-bit value in a small header.** The MPLS header (32 bits) sits between the layer 2 header and the IP header. It holds the label, 3 traffic class bits, a bottom-of-stack bit and a time to live (TTL).
- **Routers in the core are label switching routers (LSRs).** They look at the incoming label, swap it for an outgoing label and send the packet on, without reading the IP header.
- **Provider edge (PE) routers sit at the boundary.** The ingress PE **pushes** a label onto a packet from a customer. Core routers (**P** routers) **swap** it. The last hop, or the router before it, **pops** it. Customer devices are **CE** (customer edge) routers.
- **Labels have local meaning.** Each link has its own label for each destination. Neighbours exchange them with a label distribution protocol. The most common is **LDP**, which uses TCP and UDP port 646. Labels can also be distributed by BGP and by segment routing.
- **The path is a label switched path (LSP).** It follows the IGP's best route inside the provider, such as OSPF or IS-IS, with a label bound to each prefix.
- **Penultimate hop popping (PHP).** The second-to-last router removes the outer label, so the last router does not have to do two lookups.
- **Labels can stack.** A packet can carry several labels. An outer label gets the packet across the provider core. An inner label identifies a customer VPN or service at the far PE.
- **The control plane and the data plane are separate.** The IGP and LDP build tables. The label forwarding information base (LFIB) forwards packets at line rate.

### In practice
On a provider-style Cisco router, check that LDP is up and labels exist:

```text
show mpls interfaces
show mpls ldp neighbor
show mpls forwarding-table
show mpls ldp bindings
```

`show mpls ldp neighbor` should list each core neighbour as operational. In `show mpls forwarding-table`, the outgoing label column shows `Pop Label` for the last hop and a number for a swap.

A traceroute through an MPLS core can show labels in its output on some platforms. Many providers hide the core with `no mpls ip propagate-ttl`, so a customer sees one hop where the provider has many. A missing hop in a traceroute does not mean something is broken.

### Common mistakes
- Assuming MPLS means encryption. Labels give separation, not confidentiality.
- Forgetting that LDP follows the IGP. If the route is missing, there is no label.
- Using a loopback for LDP peering without making sure the loopback is reachable.
- Expecting a customer traceroute to show the provider's core.
- Mixing up the labels' local meaning, and trying to compare label numbers on different routers.

### Key terms
- **MPLS**: a forwarding method that uses labels instead of IP lookups in the core.
- **LSR / P router**: a router that swaps labels in the provider core.
- **PE router**: a provider router that connects to customers.
- **CE router**: the customer's router that connects to the provider.
- **LDP**: Label Distribution Protocol, which shares labels between neighbours.
- **LFIB**: the table that forwards labelled packets.

## Lesson 2: MPLS L3VPN with RD, RT and VPNv4

An MPLS layer 3 VPN gives each customer a private routed network over the provider's shared core.

### Key ideas
- **Each customer has a VRF on the PE.** A VRF is a separate routing table (see the VRFs module). Customer A and customer B can both use `10.1.0.0/16` and never mix.
- **The PE learns customer routes from the CE.** It places them in the customer's VRF, then exchanges them with other PEs using **MP-BGP** (multiprotocol BGP), in the **VPNv4** address family. VPNv6 carries IPv6.
- **The route distinguisher (RD) makes prefixes unique.** It is a 64-bit value added to the front of a customer prefix, for example `65000:100:10.1.0.0/16`. Two customers can then use the same prefix and BGP sees two different routes. The RD does not control who gets the route.
- **The route target (RT) controls who imports it.** It is a BGP extended community attached to a route. A VRF **exports** routes with an RT and **imports** routes that carry an RT it lists. If branch and headquarters VRFs import and export the same RT, they exchange routes.
- **Two labels are used.** The outer label gets the packet to the egress PE across the core. The inner (VPN) label, advertised by BGP, tells the egress PE which VRF or interface to use.
- **Core routers know nothing about customers.** P routers only need routes to PE loopbacks and labels for them. This is why the design scales.
- **RT design makes topologies.** A full mesh uses one shared RT. A hub-and-spoke uses different import and export RTs so spokes learn only the hub. A shared services VRF can export to many customers without them learning each other's routes.

### In practice
A condensed PE configuration for customer ACME (provider ASN 65000 is a private number used here for illustration):

```text
ip vrf ACME
 rd 65000:100
 route-target export 65000:100
 route-target import 65000:100
!
interface GigabitEthernet0/1
 ip vrf forwarding ACME
 ip address 192.0.2.1 255.255.255.252
!
router bgp 65000
 address-family vpnv4
  neighbor 203.0.113.12 activate
  neighbor 203.0.113.12 send-community extended
```

Verify:

```text
show ip vrf
show ip route vrf ACME
show bgp vpnv4 unicast all summary
show bgp vpnv4 unicast vrf ACME
```

If a customer prefix is in the VRF on one PE but missing on another, check the export RT on the first PE, the import RT on the second, and the VPNv4 session between them.

### Common mistakes
- Thinking the RD controls route sharing. The RT does.
- Forgetting `send-community extended`, so RTs are not carried and nothing is imported.
- Using different RDs and RTs on purpose, then forgetting why.
- Looking in the global routing table instead of the VRF.
- Overlapping customer addresses and no one noticing until two VRFs are merged by a shared RT.

### Key terms
- **L3VPN**: a layer 3 virtual private network across a provider.
- **VRF**: a separate routing table on a router.
- **RD**: route distinguisher, which makes a prefix unique in BGP.
- **RT**: route target, the community that decides which VRFs import a route.
- **VPNv4**: the BGP address family that carries RD-prefixed IPv4 routes.
- **MP-BGP**: BGP extended to carry more than plain IPv4 routes.

## Lesson 3: CE-PE routing and what the provider sees

The customer's router (CE) and the provider's router (PE) must exchange routes. The choice of protocol and its settings decides what the provider learns and what reaches the other sites.

### Key ideas
- **A routing protocol runs on the handoff.** Common choices are eBGP, OSPF, EIGRP or static routes. eBGP is the most common for business circuits, because it gives clear boundaries and policy.
- **The provider sees what you announce.** Only prefixes the CE advertises enter the customer's VRF. If the branch does not advertise `10.2.0.0/16`, headquarters will never learn it, whatever the circuit state.
- **The CE learns what the provider gives it.** The provider may advertise other sites' prefixes, or only a default route. Read the service description.
- **eBGP details matter.** The CE uses its own ASN (often a private one such as 65001) and the provider's ASN for the neighbour. Many providers use the same ASN at every site, so the **as-override** or **allowas-in** feature may be needed. A BGP session also fails if the neighbour address, ASN or password is wrong.
- **Filters and limits apply.** Providers often filter by prefix list and limit the number of prefixes per session, and may shut the session if the limit is exceeded. Your advertisement must match what was ordered.
- **OSPF as the PE-CE protocol works differently.** The provider backbone acts like a super-backbone, and routes between sites can appear as inter-area routes. Sites joined this way may need a "sham link" if there is also a backdoor link between them. Ask the provider before relying on OSPF.
- **Redistribution is where mistakes happen.** The CE must advertise its LAN into the PE-CE protocol, and redistribute or learn the provider's routes into the internal IGP, with filters to prevent loops between sites.
- **Two circuits at one site need policy.** Use local preference, AS path prepending or MED to pick the preferred path, and test failover.

### In practice
A branch CE announcing its LAN to the provider with eBGP:

```text
router bgp 65001
 neighbor 192.0.2.1 remote-as 65000
 neighbor 192.0.2.1 password <shared secret from the provider>
 network 10.2.0.0 mask 255.255.0.0
!
ip route 10.2.0.0 255.255.0.0 Null0
```

The static route to `Null0` makes sure the `network` statement has a matching route in the routing table. In practice a real branch usually has the LAN already in the table.

Check what is sent and received:

```text
show ip bgp summary
show ip bgp neighbors 192.0.2.1 advertised-routes
show ip bgp neighbors 192.0.2.1 routes
show ip route bgp
```

If the session is `Established` but headquarters never learns the branch, check the `advertised-routes` output first. An empty list means the CE announces nothing.

### Common mistakes
- Assuming "circuit up" means "routes exchanged". Layer 1 and 2 can be fine while BGP is down.
- Having no matching route for a BGP `network` statement.
- Announcing a prefix with a different mask from the order, so the provider filters it.
- Forgetting AS path loop prevention when the provider uses one ASN at all sites.
- Redistributing provider routes back into BGP and creating loops between sites.
- Not asking for the provider's prefix limits.

### Key terms
- **PE-CE routing**: the routing protocol between provider and customer edge routers.
- **eBGP**: BGP between different autonomous systems.
- **as-override / allowas-in**: features that allow routes whose AS path repeats an ASN.
- **Prefix limit**: a maximum number of routes accepted before a session is shut.
- **Sham link**: an OSPF link across the provider used to prefer the MPLS path over a backdoor.

## Lesson 4: L2VPN and carrier Ethernet

Instead of routing between sites, some carriers sell a layer 2 service. The sites then share a broadcast domain or a straight link, and the customer does the routing.

### Key ideas
- **L2VPN carries Ethernet frames across the provider.** The customer's switches or routers see the other site as if it were on the same segment or on the end of a long cable.
- **Carrier Ethernet services have standard names (Metro Ethernet Forum).** **E-Line** is point-to-point, also called a virtual private wire service (VPWS). **E-LAN** is multipoint, also called a virtual private LAN service (VPLS), where many sites share one segment. **E-Tree** is a rooted multipoint with a hub and leaves that cannot talk to each other.
- **Inside the provider the frame is wrapped.** An MPLS pseudowire, a label stack, or newer EVPN technology carries the frame between PEs. Customers do not see this.
- **The handoff is often a trunk or an access port.** The service can be port based, where all frames pass, or VLAN based, where only specific VLANs are carried. Ask whether the provider keeps your 802.1Q tags, and whether VLAN translation is done.
- **The customer's spanning tree and routing protocols run through.** A loop through the provider can take down both sites, so decide where spanning tree is allowed. Many providers do not pass BPDUs or only pass them on request.
- **MTU is a common problem.** A pseudowire adds headers, so the provider must support a larger frame than 1,500 bytes of payload. Ask for the supported size. Jumbo frames and double tags need agreement.
- **Layer 2 grows broadcast domains across sites.** Broadcast and unknown unicast traffic cross the provider, and a fault in one site can affect another. Design a routed boundary where possible.
- **MAC learning may be limited.** E-LAN services learn customer MAC addresses, and providers often cap the number.

### In practice
When a provider delivers an E-Line, you can verify the service from the CE like any link:

```text
show interfaces GigabitEthernet0/2
show cdp neighbors
show lldp neighbors
show spanning-tree interface GigabitEthernet0/2
ping 10.2.0.2 size 1500 df-bit
```

A provider often does not pass CDP or LLDP, so an absent neighbour does not prove a fault. The ping with the don't-fragment bit tests the MTU. If a 1,500-byte packet fails but a small one passes, the service is not carrying full-size frames, or an 802.1Q tag leaves too little room.

Many branches run a routing protocol across the E-Line, such as OSPF. If you see neighbours stuck in `EXSTART`, suspect a mismatched MTU.

### Common mistakes
- Treating an L2 service like a routed one, and forgetting the loop risk.
- Not asking whether VLAN tags are preserved.
- Assuming 1,500-byte frames fit and finding out with a failing application.
- Running spanning tree across the provider with no plan for who is root.
- Expecting CDP or LLDP to work across the service.
- Ignoring MAC address limits on E-LAN.

### Key terms
- **L2VPN**: a layer 2 service across a provider network.
- **E-Line / VPWS**: a point-to-point Ethernet service.
- **E-LAN / VPLS**: a multipoint Ethernet service where sites share a segment.
- **Pseudowire**: an emulated wire carrying a layer 2 frame across a packet network.
- **Q-in-Q**: adding a second VLAN tag to carry customer VLANs through a provider.

## Lesson 5: Read a provider handoff and SLA

A carrier sends a document with the circuit. Knowing how to read it saves hours when something breaks, because it tells you what the provider owns and what you must fix.

### Key ideas
- **The handoff document says where responsibility changes.** It lists the circuit ID, the physical interface and media (copper or fibre, speed, duplex), the VLAN, the IP addresses for the link, the routing protocol with ASNs and passwords, and the prefixes allowed.
- **The demarc is the demarcation point.** It is where the provider's responsibility ends and yours begins, often a box or a patch panel. A fault on the provider side is theirs to fix, and on the customer side is yours.
- **Link addressing is often a /30 or /31.** Know which address is the PE and which is the CE. Pinging the PE side tests the link, but a PE may not answer ping if it is filtered.
- **The SLA is a list of promises with measures.** Typical items are availability (the share of the month the service is up), latency, jitter and packet loss between PEs, and time to repair. Read how each is measured, what is excluded (planned maintenance, customer-caused faults) and what credit you get.
- **Availability numbers translate to time.** 99.9 percent in a 30-day month allows about 43 minutes of downtime. 99.99 percent allows about 4 minutes.
- **Classes of service may be sold.** The provider can carry voice and critical traffic in better queues, if the customer marks packets with DSCP values that match the provider's classes. Unmarked traffic may all land in the default class.
- **Bandwidth is the port or the committed rate.** A 1 Gbps port can have a 200 Mbps committed rate (CIR). Traffic above that may be dropped or policed. Know whether you must shape traffic to the committed rate on the CE.
- **Escalation and evidence matter.** A ticket with the circuit ID, times, the symptoms and your tests is handled faster.

### In practice
A branch circuit is up, but headquarters never learns the branch prefix. Work through it using the handoff document:

1. Confirm the interface: speed, duplex and `line protocol` match the document.
2. Ping the PE address on the link.
3. Check the routing session: ASNs, neighbour address and password match.
4. Check what the CE advertises and what the document allows.
5. Compare the advertised prefix to the allowed prefix list.
6. If all matches, open a ticket that includes the circuit ID, the commands you ran and their output.

```text
show interfaces GigabitEthernet0/1 | include line protocol|duplex|rate
ping 192.0.2.1
show ip bgp summary
show ip bgp neighbors 192.0.2.1 advertised-routes
```

A common cause is that the branch announced `10.2.0.0/16` while the order allows `10.2.0.0/24`, so the provider filters it. The fix is on the CE side, or a change request to the provider.

### Common mistakes
- Opening a ticket with "the circuit is down" and no tests.
- Not reading the exclusions in the SLA.
- Assuming a ping to the PE proves routing works.
- Forgetting to mark DSCP, so voice does not get priority.
- Not shaping to the committed rate and losing packets in the provider's policer.
- Losing the handoff document, so each outage starts by hunting for the circuit ID.

### Key terms
- **Handoff**: the physical and logical interface where the provider's service meets the customer.
- **Demarc**: the point where provider responsibility ends.
- **SLA**: service level agreement, the measured promises in a contract.
- **CIR**: committed information rate, the bandwidth the provider guarantees.
- **DSCP**: the field in an IP header used to mark a class of service.
- **Circuit ID**: the provider's reference for a service, used in every ticket.
