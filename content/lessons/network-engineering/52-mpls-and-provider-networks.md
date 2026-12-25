# Module 52: MPLS and Provider Networks

Many companies buy their wide area network from a carrier instead of building it. The carrier sells an "MPLS circuit" or an Ethernet service, hands off a cable at each site, and runs the network in between. Engineers on the customer side rarely configure the carrier's routers, but they must understand what the carrier does, what it promises and what it sees, or they cannot troubleshoot a branch that is "up" but silent. This module follows an invented company, Harbor Foods, with a headquarters and several branch offices joined by a carrier called ExampleNet. It covers MPLS labels and the forwarding plane, MPLS L3VPN with route distinguishers and route targets, CE-PE routing, L2VPN and carrier Ethernet, and how to read a handoff and a service level agreement. Examples use Cisco IOS-style syntax with private and documentation addresses (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`, and private ASNs such as 65001). Other vendors use different commands, so check your documentation.

## Lesson 1: Labels, LDP and the forwarding plane

Harbor Foods has a headquarters and twelve branches, and ExampleNet's network carries the traffic between them. Inside a large carrier network there may be hundreds of routers between two of Harbor's offices. If every one of them had to read the destination IP address, search a table of hundreds of thousands of routes and decide where to send each packet, the network would be slow and expensive. MPLS, Multiprotocol Label Switching, is the technique carriers use to avoid this. By the end of this lesson you should be able to describe what a label is, follow a packet through a provider core, and read the commands that show whether labels are working.

### The idea: forward by label, not by address

Ordinary IP forwarding works like a postal sorting office in which every clerk reads the full address on every parcel. MPLS works more like a shipping container with a coloured tag on it: the first depot reads the address once, attaches a tag, and every later depot just reads the tag and sends the container onward. The tag is a **label**, a number of 20 bits (RFC 3032) that has meaning only on one link between two routers. Each router keeps a small table that says "if a packet arrives with label 24 on this interface, send it out of that interface with label 31". Looking up an exact label is simpler and faster than finding the longest matching IP prefix, though on modern hardware the speed difference matters less than it used to. What matters more to a carrier is that the label lets it separate customers' traffic and steer it, as the next lessons show.

The label travels in a short **MPLS header** of 32 bits placed between the layer 2 header (for example Ethernet) and the IP header. As well as the 20-bit label it carries three bits that mark the traffic class (used for quality of service; RFC 3032 called this field EXP, and RFC 5462 renamed it Traffic Class), one **bottom-of-stack** bit, and an 8-bit time to live (TTL) that works like the IP TTL.

### The roles of the routers

Three kinds of router appear in every provider network. The **customer edge (CE)** router belongs to the customer, in our example Harbor's router at a branch. The **provider edge (PE)** router belongs to the carrier and connects to customers. In between sit the **P** routers, the core of the carrier network, which connect only to other provider routers. A P router is also called a **label switching router (LSR)**, because all it does is switch labels.

When a packet from Harbor's branch arrives at the ingress PE, that router looks up the destination as usual and **pushes** a label onto the packet. Each P router along the way **swaps** the incoming label for an outgoing label, using its table, without ever reading the IP header. Near the far end, the label is **popped** off, and the egress PE delivers the plain IP packet to the next CE. To save work, the second-to-last router pops the label, so the last router does one lookup instead of two. This is **penultimate hop popping**. The last router advertises a special value, the implicit null label (value 3), to tell its neighbour to do this.

### How routers learn labels

Labels have to come from somewhere. Each provider router first runs an ordinary routing protocol, called the **IGP** (interior gateway protocol), such as OSPF or IS-IS, so that every router knows how to reach every other router's loopback address. Then a **label distribution protocol** lets neighbours tell each other which label to use for each prefix. The most common is **LDP**, which uses port 646, with UDP for finding neighbours and TCP for the session itself (RFC 5036). Labels can also be distributed by BGP or by segment routing, which later modules touch on.

The result is a **label switched path (LSP)**: a one-way path through the core that follows the IGP's best route to the egress PE's loopback, with a label bound to it at each hop. LDP follows the IGP, which has an important consequence: if the IGP has no route to a loopback, LDP has no label for it, and traffic to that PE cannot cross the core.

### Label stacks and why they matter

A packet can carry more than one label at a time, called a **label stack**. The outermost label gets the packet across the core to the egress PE, and an inner label tells that egress PE what to do with the packet, for example which customer's VPN it belongs to. The core never looks at the inner label, which is why it needs to know nothing about customers. Lesson 2 builds on this.

Finally, notice the split between planes (lesson 1 of module 49 introduced them). The IGP and LDP are the control plane: they build tables. The label forwarding information base, the **LFIB**, is the data plane table the hardware uses to forward packets at full speed.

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

### Key ideas
- A label is a 20-bit value in a 32-bit header between layer 2 and IP. It has meaning only on one link.
- The ingress PE pushes a label, P routers swap it, and the last hop pops it. The penultimate router normally pops it.
- LDP shares labels between neighbours and follows the IGP's routes.
- An LSP is the path of labels through the core. Packets can carry a stack of labels.
- The IGP and LDP build tables (control plane). The LFIB forwards (data plane).

### Key terms
- **MPLS**: a forwarding method that uses labels instead of IP lookups in the core.
- **LSR / P router**: a router that swaps labels in the provider core.
- **PE router**: a provider router that connects to customers.
- **CE router**: the customer's router that connects to the provider.
- **LDP**: Label Distribution Protocol, which shares labels between neighbours.
- **LFIB**: the table that forwards labelled packets.

## Lesson 2: MPLS L3VPN with RD, RT and VPNv4

Harbor Foods does not want its branch networks mixed with those of ExampleNet's other customers, and it does not want to build and manage a private link between every pair of offices. An MPLS layer 3 VPN gives each customer a private routed network across the carrier's shared core. This lesson explains how the carrier keeps customers separate even when they use the same addresses, how routes are shared between a customer's sites, and what the route distinguisher and route target each do. By the end you should be able to read a basic PE configuration and say why a prefix is missing at a far site.

### Keeping customers apart: the VRF

Two customers can easily use the same private addresses. Harbor's branch might use `10.1.0.0/16`, and so might a gym chain that also buys from ExampleNet. A single routing table cannot hold both. The solution is the **VRF** (virtual routing and forwarding instance), a separate routing table inside one router. Each customer attaches to the PE through an interface placed in that customer's VRF, so Harbor's packets are looked up only in Harbor's table. Harbor and the gym chain can both have `10.1.0.0/16`, and neither sees the other's routes.

The PE learns Harbor's routes from Harbor's CE (lesson 3 covers how) and puts them in Harbor's VRF. It then has to tell the other PEs that serve Harbor's other sites. For this, PEs run **MP-BGP**, multiprotocol BGP, between their loopback addresses. BGP as first defined carries only IPv4 routes, so the multiprotocol extension (RFC 4760) adds a new address family, **VPNv4**, that carries customer routes with extra information attached. (VPNv6 does the same for IPv6.) This is described in RFC 4364.

### The route distinguisher keeps routes unique

If Harbor's `10.1.0.0/16` and the gym chain's `10.1.0.0/16` are sent into the same BGP process, BGP will treat them as one route and keep only the best, which breaks both customers. The **route distinguisher (RD)** fixes that. It is an 8-byte value added to the front of the prefix before it enters BGP, for example `65000:100:10.1.0.0/16` for Harbor and `65000:200:10.1.0.0/16` for the gym chain. BGP now sees two different routes. The RD does exactly this and nothing else: it makes prefixes unique. It does not decide who receives the route. Many engineers get this wrong, so repeat it: the RD is about uniqueness, not about sharing.

### The route target decides who gets the route

The **route target (RT)** is a BGP extended community, a tag attached to the route. Each VRF has an **export** list, the RTs it attaches to routes it sends out, and an **import** list, the RTs it accepts. A PE installs an incoming VPNv4 route in a VRF only if the route carries an RT that the VRF imports. If Harbor's HQ VRF and branch VRFs all export and import `65000:100`, every site learns every other site's routes, which is a full mesh. If branches import only the HQ's RT, and the HQ imports the branches' RT, you get a hub-and-spoke where branches reach HQ but not each other. A shared-services VRF can export to many customers without those customers learning each other's routes. So the RTs shape the topology.

### Two labels carry the packet

When Harbor's branch sends a packet to HQ, the ingress PE pushes two labels. The inner label, advertised in BGP together with the route, identifies the VRF or interface at the egress PE. The outer label, learned by LDP, carries the packet across the core to the egress PE's loopback. The core's P routers only know the routes and labels for PE loopbacks. They hold no customer routes at all, which is why one carrier network can serve thousands of customers.

### Following one packet from branch to headquarters

Put the pieces together with Harbor's branch at `10.2.0.0/16` and headquarters at `10.1.0.0/16`, both in the HARBOR VRF. A computer at the branch, `10.2.0.15`, sends a packet to a server at `10.1.0.20`. The branch CE sends it to ExampleNet's PE, which receives it on an interface in the HARBOR VRF and looks up `10.1.0.20` in that VRF's table only. The lookup finds a route learned from the HQ-side PE over VPNv4, together with the inner VPN label that PE advertised and the loopback of that PE as next hop. The ingress PE pushes the inner label, then pushes the outer label that LDP gave it for that loopback, and sends the packet into the core. The P routers swap only the outer label. At the egress PE the outer label is gone (the penultimate router popped it), the inner label says "deliver into the HARBOR VRF, out of the interface toward the HQ CE", and the PE removes it and sends the plain IP packet on. If you picture the two labels as an envelope inside an envelope, the core only ever opens the outer one.

### In practice
A condensed PE configuration for customer Harbor Foods (provider ASN 65000 is a private number used here for illustration):

```text
ip vrf HARBOR
 rd 65000:100
 route-target export 65000:100
 route-target import 65000:100
!
interface GigabitEthernet0/1
 ip vrf forwarding HARBOR
 ip address 192.0.2.1 255.255.255.252
!
router bgp 65000
 neighbor 203.0.113.12 remote-as 65000
 neighbor 203.0.113.12 update-source Loopback0
 address-family vpnv4
  neighbor 203.0.113.12 activate
  neighbor 203.0.113.12 send-community extended
```

The VRF block sets the RD and the RTs. The interface is moved into the VRF with `ip vrf forwarding`, which removes any existing IP address from it, so give the address after it. The BGP block peers with the other PE at `203.0.113.12` and activates it for VPNv4, with `send-community extended` so the RTs are carried. Newer software also accepts the `vrf definition` form.

Verify:

```text
show ip vrf
show ip route vrf HARBOR
show bgp vpnv4 unicast all summary
show bgp vpnv4 unicast vrf HARBOR
```

If a customer prefix is in the VRF on one PE but missing on another, check the export RT on the first PE, the import RT on the second, and the VPNv4 session between them.

### Common mistakes
- Thinking the RD controls route sharing. The RT does.
- Forgetting `send-community extended`, so RTs are not carried and nothing is imported.
- Using different RDs and RTs on purpose, then forgetting why.
- Looking in the global routing table instead of the VRF.
- Overlapping customer addresses and no one noticing until two VRFs are merged by a shared RT.

### Key ideas
- A VRF is a separate routing table per customer on the PE, so customers can reuse addresses.
- PEs exchange customer routes over MP-BGP in the VPNv4 address family.
- The RD makes a prefix unique. The RT decides which VRFs import it.
- Packets carry an outer transport label and an inner VPN label. P routers know no customer routes.
- RT design creates full-mesh, hub-and-spoke or shared-services topologies.

### Key terms
- **L3VPN**: a layer 3 virtual private network across a provider.
- **VRF**: a separate routing table on a router.
- **RD**: route distinguisher, which makes a prefix unique in BGP.
- **RT**: route target, the community that decides which VRFs import a route.
- **VPNv4**: the BGP address family that carries RD-prefixed IPv4 routes.
- **MP-BGP**: BGP extended to carry more than plain IPv4 routes.

## Lesson 3: CE-PE routing and what the provider sees

A VPN is useful only if routes get into it. Harbor's branch router (CE) and ExampleNet's router (PE) must exchange routes across the handoff cable, and what they say to each other decides what the provider learns and what reaches the other sites. Many "the circuit is up but nothing works" faults live here. After this lesson you should be able to explain what a CE must announce and receive, configure a basic eBGP session with a provider, and find out why a branch prefix never reached headquarters.

### What flows across the handoff

A routing protocol runs on the link between CE and PE. Options are eBGP, OSPF, EIGRP or static routes, and eBGP is the most common for business circuits because it gives clear boundaries and room for policy. Two directions matter. In one, the CE tells the PE what is behind it: only prefixes the CE advertises enter the customer's VRF. If Harbor's branch does not advertise `10.2.0.0/16`, headquarters will never learn it, whatever state the circuit is in. In the other direction, the PE tells the CE what it can reach: other sites' prefixes, or just a default route, depending on the service. Read the service description to know which.

### eBGP between CE and PE

In eBGP the two routers belong to different autonomous systems (an AS is a network under one administration, identified by an AS number, ASN). The provider uses its own ASN (65000 in these examples), and the customer uses one too, often a private number such as 65001 that the provider assigns or approves. The session needs the right neighbour address, the right remote ASN and, usually, a shared password, and a mismatch in any of them keeps the session out of the `Established` state. Providers commonly also apply a prefix filter and a **prefix limit** to each customer session. Only the prefixes you ordered are accepted, and if you send more than the limit, the provider may shut the session down to protect itself.

A trap appears when a customer uses the same private ASN at every site. BGP prevents loops by refusing any route whose AS path already contains the receiving router's own ASN. A route from branch A to branch B travels with the path `65000 65001` (provider, then A's ASN). When branch B, also in ASN 65001, receives it, it sees its own ASN in the path and drops the route. There are two fixes. The provider configures **as-override** on the PE, which replaces the customer's ASN in the path with the provider's own. Or the customer configures **allowas-in** on the CE, which accepts its own ASN in the path. Use only one, and know which one the provider uses.

### Other protocols and redistribution

OSPF can be the PE-CE protocol, but it works differently from what you might expect. The provider backbone acts as a "super-backbone", and a route from one of your sites to another can arrive looking like an inter-area route even if both sites are in the same area. If two sites also have a direct backdoor link, the provider may need a **sham link**, a virtual OSPF link across the provider network, so that the MPLS path can win over the backdoor. Ask the provider before relying on OSPF.

At the CE, mistakes happen where routing protocols meet. The CE must advertise the branch LAN into the PE-CE protocol, and either redistribute or learn the provider's routes into the branch's internal routing, with filters so that routes learned from the provider are not sent straight back to it, which creates loops between sites. When one site has two circuits, use local preference, AS path prepending or MED to choose the preferred path, and test failover rather than assuming it.

### A worked fault: the branch prefix never arrives

Suppose Harbor's new branch router shows its BGP session to ExampleNet as `Established`, yet headquarters cannot reach `10.2.0.0/16`. Work from the branch outward. First, run `show ip bgp neighbors 192.0.2.1 advertised-routes` on the CE. If the list is empty, the `network` statement has no exact matching route, so nothing is announced. If the prefix is listed, it left the CE, and the next suspect is the provider's filter: the order may allow only `10.2.0.0/24`, and a `/16` is silently refused. If the provider confirms it received the prefix, the problem is on the headquarters side, where the CE may not accept or redistribute it. Each step rules out one router, so you can tell the provider exactly where the route stopped. That is far more useful in a ticket than "branch down".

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

The `network` statement advertises a prefix only if an exact matching route exists in the routing table. The static route to `Null0` makes sure there is one. In practice a real branch usually has the LAN already in the table, and the static route is only a safeguard for a prefix that is an aggregate of several smaller ones.

Check what is sent and received:

```text
show ip bgp summary
show ip bgp neighbors 192.0.2.1 advertised-routes
show ip bgp neighbors 192.0.2.1 routes
show ip route bgp
```

`show ip bgp summary` lists each neighbour's state and the number of prefixes received. If the session is `Established` but headquarters never learns the branch, check the `advertised-routes` output first. An empty list means the CE announces nothing.

### Common mistakes
- Assuming "circuit up" means "routes exchanged". Layer 1 and 2 can be fine while BGP is down.
- Having no matching route for a BGP `network` statement.
- Announcing a prefix with a different mask from the order, so the provider filters it.
- Forgetting AS path loop prevention when the customer uses one ASN at all sites.
- Redistributing provider routes back into BGP and creating loops between sites.
- Not asking for the provider's prefix limits.

### Key ideas
- The CE advertises its LAN to the PE, and the PE advertises other sites back, or only a default route.
- eBGP needs matching neighbour address, ASNs and password, and must respect the provider's prefix filter and limit.
- One ASN at every site causes BGP to drop routes as loops. Use as-override on the PE or allowas-in on the CE.
- OSPF as PE-CE has its own rules, such as the super-backbone and sham links.
- Redistribute carefully, and test failover when a site has two circuits.

### Key terms
- **PE-CE routing**: the routing protocol between provider and customer edge routers.
- **eBGP**: BGP between different autonomous systems.
- **as-override / allowas-in**: features that allow routes whose AS path repeats an ASN.
- **Prefix limit**: a maximum number of routes accepted before a session is shut.
- **Sham link**: an OSPF link across the provider used to prefer the MPLS path over a backdoor.

## Lesson 4: L2VPN and carrier Ethernet

Not every carrier sells routing. Some sell the equivalent of a very long Ethernet cable. Suppose Harbor's warehouse needs to be on the same layer 2 network as headquarters, because a legacy system relies on broadcasts, or because Harbor wants to run its own routing between sites. A layer 2 VPN gives that: the sites see each other as if they were on one segment, or at the two ends of one cable, and the customer does the routing. After this lesson you should be able to name the standard service types, explain what the provider does with your frames, and check a service for the faults that matter most: loops and MTU.

### What a layer 2 service is

In a layer 3 VPN (lessons 2 and 3) the provider routes your packets. In a layer 2 VPN (**L2VPN**) the provider carries your Ethernet frames across its network without looking at your IP addresses at all. The customer's switches or routers see the far site on the other end of an Ethernet link, so Harbor's routers at HQ and at the warehouse can form a routing neighbour relationship directly, exactly as if a cable ran between them. The provider does not read or change your IP packets, and it does not route them, which is the main difference from the previous two lessons.

### The standard service types

The industry body that defines carrier Ethernet, the MEF (formerly the Metro Ethernet Forum), uses three names that carriers also use in contracts. **E-Line** is a point-to-point service between two sites. The MPLS technology behind it is often called a virtual private wire service (VPWS). **E-LAN** is a multipoint service in which many sites share one segment, as if connected to one big switch. The MPLS technology is often called a virtual private LAN service (VPLS). **E-Tree** is a rooted multipoint service: one or more hub sites can talk to every leaf, but leaves cannot talk to each other. When you order, check which one you are buying, because the behaviour differs a great deal.

### What happens inside the provider

Inside the carrier, your frame is wrapped for the trip. The ingress PE adds labels and carries the frame to the egress PE across an MPLS **pseudowire**, an emulated wire made of an inner label that identifies the service and an outer label that crosses the core (newer networks may use EVPN instead). The egress PE removes the labels and delivers the original frame to the customer port at the other end. You never see any of this, but it explains the two main faults described at the end of this lesson, loops and frame size.

### The handoff, VLANs and loops

The handoff is often an Ethernet port, either as an access port or as an 802.1Q trunk. A service can be **port based**, where every frame that arrives is carried, or **VLAN based**, where only specific VLANs are carried. Ask whether the provider keeps your VLAN tags or changes them (VLAN translation), and whether it uses **Q-in-Q**, adding its own second tag to carry all your VLANs inside one of its own.

A layer 2 service joins layer 2 domains, and with them your problems. Broadcasts and unknown unicast traffic cross the provider, and your spanning tree and routing protocols run straight through. A loop through the provider can take down both sites, so decide where spanning tree is allowed and who is root. Many providers do not pass spanning-tree BPDUs unless asked. On an E-LAN service, the provider learns your MAC addresses and often caps how many it will hold. Where possible, put a routed boundary at each site so a layer 2 fault stays local.

### MTU

The **MTU** (maximum transmission unit) is the largest packet a link carries. Ethernet's usual payload is 1,500 bytes. Each tag and pseudowire header adds bytes to the frame, so the provider's equipment must accept frames larger than the standard. If it does not, a full-size packet is dropped while small ones, such as a ping, pass. That produces confusing faults: ping works, web pages stall, file transfers hang. Ask for the supported frame size, and test with a full-size packet that cannot be fragmented.

### A worked fault: ping works, files do not

Harbor's warehouse and headquarters are joined by an E-Line, with OSPF running across it. On the day the service goes live, the OSPF neighbours stick in `EXSTART`, and later a file copy between the sites hangs although small pings succeed. Both symptoms point at the frame size. OSPF's database exchange sends packets as large as the link allows, and if one side's MTU is larger than what the service carries, the larger packets vanish, leaving the neighbours stuck. A ping of `size 1500 df-bit` fails where a 100-byte ping passes, which confirms it. The remedy is to ask the provider what frame size the service supports and either have them raise it or lower the MTU on both of your interfaces to match. Setting the same value on both ends is also required for OSPF to leave `EXSTART`.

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

Many branches run a routing protocol across the E-Line, such as OSPF. If you see neighbours stuck in `EXSTART`, suspect a mismatched MTU on the two ends.

### Common mistakes
- Treating an L2 service like a routed one, and forgetting the loop risk.
- Not asking whether VLAN tags are preserved.
- Assuming 1,500-byte frames fit and finding out with a failing application.
- Running spanning tree across the provider with no plan for who is root.
- Expecting CDP or LLDP to work across the service.
- Ignoring MAC address limits on E-LAN.

### Key ideas
- An L2VPN carries Ethernet frames, so the customer routes between sites and the provider does not see IP.
- E-Line is point to point (VPWS), E-LAN is multipoint (VPLS) and E-Tree is hub and leaves.
- The provider wraps frames in a pseudowire. Ask whether VLAN tags are kept.
- Layer 2 spreads broadcasts and loops, so plan spanning tree and prefer a routed boundary.
- Added headers raise the frame size, so test the MTU with the don't-fragment bit.

### Key terms
- **L2VPN**: a layer 2 service across a provider network.
- **E-Line / VPWS**: a point-to-point Ethernet service.
- **E-LAN / VPLS**: a multipoint Ethernet service where sites share a segment.
- **Pseudowire**: an emulated wire carrying a layer 2 frame across a packet network.
- **Q-in-Q**: adding a second VLAN tag to carry customer VLANs through a provider.

## Lesson 5: Read a provider handoff and SLA

A new circuit arrives at Harbor's branch with a document from ExampleNet. When something breaks at 9 a.m. on a Monday, that document tells you what the provider owns, what you must fix, and what to say in the ticket. This lesson teaches you to read it. By the end you should be able to extract the facts you need from a handoff, translate an availability promise into minutes of downtime, explain what class of service and committed rate mean, and work through a "circuit up, routes missing" fault.

### What a handoff document contains

The **handoff** is the physical and logical interface where the provider's service meets yours. The document lists the circuit ID (the provider's reference number for the service, which every ticket must quote), the physical interface and media (copper or fibre, speed and duplex), the VLAN if one is used, the IP addresses for the link, the routing protocol with the ASNs and password, and the prefixes you are allowed to announce.

It also marks the **demarc**, the demarcation point where the provider's responsibility ends and yours begins, often a box or a patch panel on the wall. A fault on the provider's side of it is theirs to fix. A fault on your side, such as a bad patch cable or a wrong setting on your router, is yours. Knowing which side you are on stops the common argument where each side blames the other.

Link addressing is usually a /30 or /31 subnet with two usable addresses, one for the PE and one for your CE. Note which is which. A ping to the PE's address proves the link works at layer 3, but not that routing works, and some PEs do not answer ping at all.

### How an SLA reads

The **SLA** (service level agreement) is a list of measured promises. Typical items are availability, which is the share of the month that the service is up, latency, jitter and packet loss between the provider's own routers, and the time to repair a fault. Read three things about each: how it is measured, what is excluded and what you get if the provider misses it. Planned maintenance and faults caused by the customer are usually excluded, and the remedy is normally a credit on the bill, not compensation for your lost business.

Turn availability percentages into time to see what they allow. In a 30-day month there are 43,200 minutes. An availability of 99.9 percent allows about 43 minutes of downtime, and 99.99 percent allows about 4 minutes. A promise that sounds nearly identical can be ten times stricter.

### Class of service and committed rate

Providers often sell **classes of service**: voice and critical traffic go in better queues than ordinary data. For this to work, you must mark your packets with DSCP values (a field in the IP header, covered in the quality of service module) that match the provider's classes. Traffic you leave unmarked may all fall into the default class, where it competes with everything else.

Bandwidth also needs care. The port speed and the rate you are guaranteed can differ: a 1 Gbps port may carry a 200 Mbps **committed information rate (CIR)**. Traffic above the CIR can be dropped or marked down by the provider's policer without warning. If you send faster than the CIR, you lose packets in the provider's network, where you cannot see it. Ask whether you must **shape** your traffic to the CIR on the CE, which means queuing the excess instead of letting the provider drop it.

### Using the document to troubleshoot

Evidence gets a ticket handled faster. A ticket that says "the circuit is down" invites a delay while the provider asks the questions you could have answered. A ticket with the circuit ID, the times, the symptoms and the commands you ran with their output lets the provider's engineer start at the right place. Keep the handoff documents somewhere the whole team can find, so an outage does not begin with a hunt for the circuit ID. Also record who at the provider you spoke to and the ticket number they gave, so the next person can follow the history.

### Measuring the service yourself

An SLA measures the provider's network between its own routers, but your experience runs from your CE to your CE. Both can be true at once: the provider meets its latency promise while your application is slow because of a policer or a missing DSCP marking. So take your own measurements before there is a problem. Record a baseline of ping time and loss between sites at quiet and busy hours, keep the interface counters, and note the committed rate. When a fault comes, you can show that latency doubled at 14:10 on a given date, which a provider can match against its own records. Without a baseline, "it feels slow" starts an argument you cannot win.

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

### Key ideas
- The handoff document lists circuit ID, interface, link addresses, routing details and allowed prefixes.
- The demarc is where responsibility changes, so test to find which side a fault is on.
- Read an SLA for how each measure is taken, what is excluded and the remedy. 99.9 percent is about 43 minutes a month, 99.99 percent about 4.
- Mark DSCP to use classes of service, and shape to the CIR on the CE.
- Put the circuit ID and your test results in every ticket.

### Key terms
- **Handoff**: the physical and logical interface where the provider's service meets the customer.
- **Demarc**: the point where provider responsibility ends.
- **SLA**: service level agreement, the measured promises in a contract.
- **CIR**: committed information rate, the bandwidth the provider guarantees.
- **DSCP**: the field in an IP header used to mark a class of service.
- **Circuit ID**: the provider's reference for a service, used in every ticket.
