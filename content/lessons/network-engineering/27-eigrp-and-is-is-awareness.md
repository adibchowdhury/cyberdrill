# Module 27: EIGRP and IS-IS Awareness

OSPF and BGP carry most of the networks you will build, but two other routing protocols turn up often enough that you must be able to read them. **EIGRP** is common in older enterprise networks, especially ones built on Cisco equipment, and it is the protocol you are most likely to inherit. **IS-IS** is rare in company networks but runs inside many service provider backbones and data center fabrics. This module is about awareness: how each protocol decides on a path, what the main settings do, where you will meet them and how to move away from EIGRP. Examples use Cisco IOS and IOS XE with documentation and private addresses.

## Lesson 1: EIGRP DUAL, successors and feasibility

**EIGRP** (Enhanced Interior Gateway Routing Protocol) is an advanced distance vector protocol. Its routers share routes with their neighbors, like a distance vector protocol, but they also keep a table of every neighbor's offer and use an algorithm called **DUAL** (Diffusing Update Algorithm) to choose paths that cannot loop.

### Key ideas
- Routers become **neighbors** by exchanging Hello packets on multicast address `224.0.0.10`. EIGRP runs directly over IP as protocol number **88**, not over TCP or UDP. Neighbors must use the same **autonomous system number** and compatible K values to form an adjacency.
- After the first full exchange, EIGRP sends **partial, triggered updates** only when something changes. It does not flood the whole table on a timer.
- Three tables matter. The **neighbor table** lists adjacent routers. The **topology table** holds every route each neighbor has offered. The **routing table** holds only the best routes.
- Each path has two distances. The **reported distance** (also called advertised distance) is the metric the neighbor says it has to the destination. The **feasible distance** is the total metric from this router, which is the reported distance plus the cost of the link to that neighbor.
- The **successor** is the neighbor with the lowest feasible distance. It goes in the routing table.
- A **feasible successor** is a backup neighbor that passes the **feasibility condition**: its reported distance must be **lower than the feasible distance of the current successor**. That rule guarantees that the backup path does not run back through this router, so it is loop free.
- When the successor fails and a feasible successor exists, the router switches to it at once, with no query and no recalculation. This is why EIGRP can converge quickly.
- When the successor fails and **no** feasible successor exists, the route goes **active**. The router sends a **query** to its neighbors and waits for replies. If replies never arrive, the route can become **stuck in active**, and the neighbor relationship can be reset.
- The classic metric uses **bandwidth** (the lowest on the path) and **delay** (the sum along the path) by default. Load and reliability are off by default. Newer "wide" metrics, used in named mode, handle faster links better.
- EIGRP has three administrative distances: **90** for internal routes, **170** for external routes redistributed into it and **5** for summary routes it generates.
- EIGRP can balance traffic across paths of equal cost, and with the `variance` setting across unequal-cost paths that are feasible successors. EIGRP was originally Cisco proprietary. Cisco published the base protocol as an informational RFC (RFC 7868), so other vendors can read how it works.

### In practice
- A basic EIGRP configuration on IOS in named mode:

```
router eigrp CORP
 address-family ipv4 unicast autonomous-system 100
  network 10.10.0.0 0.0.255.255
  af-interface default
   passive-interface
  exit-af-interface
  af-interface GigabitEthernet0/0
   no passive-interface
  exit-af-interface
```

- Check the neighbors:

```
R1# show ip eigrp neighbors
H   Address        Interface   Hold  Uptime    SRTT  RTO   Q   Seq
0   10.10.1.2      Gi0/0       13    02:14:07  1     100   0   45
```

- Read the topology table. Each entry shows the feasible distance (`FD`) and, for each path, its cost through that neighbor and the reported distance:

```
R1# show ip eigrp topology
P 10.20.0.0/16, 1 successors, FD is 3072
        via 10.10.1.2 (3072/2816), GigabitEthernet0/0
        via 10.10.2.2 (5120/2816), GigabitEthernet0/1
```

  In this example, both neighbors report 2816. The first has the lowest total, 3072, so it is the successor. The second is a feasible successor because its reported distance, 2816, is lower than 3072.
- Look at the whole picture, including the routes that are stuck:

```
R1# show ip eigrp topology all-links
R1# show ip eigrp topology active
```

### Common mistakes
- Using the wrong autonomous system number on one router, so no adjacency forms and nothing in the logs explains why.
- Forgetting that a `network` statement uses a wildcard mask, and enabling EIGRP on interfaces you did not mean to.
- Leaving interfaces that face users as active rather than passive, so they send Hellos where there are no routers.
- Assuming every backup path is a feasible successor. A path that fails the feasibility condition is not used until DUAL recalculates.
- Mixing different K values on the two ends of a link, which prevents the neighbors from forming.

### Key terms
- **DUAL**: the algorithm EIGRP uses to choose loop-free paths and find backups.
- **Successor**: the neighbor with the best path to a destination, installed in the routing table.
- **Feasible successor**: a backup neighbor whose reported distance is lower than the feasible distance of the successor.
- **Reported distance**: the metric a neighbor advertises to a destination.
- **Feasible distance**: the lowest total metric from this router to a destination.
- **Stuck in active**: a route whose queries went unanswered for too long.

## Lesson 2: EIGRP stub and summarization

In a large EIGRP network, the cost of a failure is not the failure itself. It is how far the queries travel. Two tools keep that cost small: **stub** routers and **summarization**.

### Key ideas
- When a route goes active, the router queries all its neighbors. Each neighbor queries its own neighbors and so on. In a big network with many branch routers, that can touch thousands of devices and take a long time.
- A **stub** router tells its neighbors: "do not send me queries, because I am not a transit path." A hub that knows its branch is a stub does not query it. The query stops there.
- `eigrp stub connected summary` is the usual setting for a branch. The router advertises its directly connected networks and summaries. Other options are `static`, `redistributed` and `receive-only`. Configure the stub **on the branch router**, not the hub.
- A stub branch should never carry traffic between two other sites. If it is a transit path, it is not a stub.
- **Summarization** replaces many specific routes with one. A summary hides the details behind it, so a failure of one subnet inside the summary does not cause updates or queries outside it.
- A summary route is configured **on an interface**, and it is advertised out of that interface. EIGRP can summarize at any point, unlike OSPF, which summarizes only at area borders or boundary routers.
- When a router makes a summary, it also creates a **discard route** to `Null0` for that range with administrative distance 5. This stops packets for a missing subnet inside the summary from looping to a default route. Its small AD means it wins over most other routes for that range.
- Summarize on boundaries in the hierarchy: toward the core from each distribution block, or toward the data center. Choose summaries that match real address blocks. Summaries that do not line up with the addressing plan cause black holes.
- **Classic autosummary** was on by default in very old releases and summarized at classful boundaries. Modern releases have it off. Check, because an unexpected autosummary breaks discontiguous networks.

### In practice
- A branch router limits queries by acting as a stub:

```
router eigrp CORP
 address-family ipv4 unicast autonomous-system 100
  eigrp stub connected summary
```

- A distribution router sends a single summary to the core out of its uplink:

```
router eigrp CORP
 address-family ipv4 unicast autonomous-system 100
  af-interface GigabitEthernet0/2
   summary-address 10.20.0.0 255.255.0.0
  exit-af-interface
```

- On the router that creates the summary, the routing table shows the discard route:

```
R2# show ip route 10.20.0.0 255.255.0.0
D   10.20.0.0/16 is a summary, 00:12:41, Null0
```

- Confirm the stub is seen by the hub:

```
R1# show ip eigrp neighbors detail
  Stub Peer Advertising (CONNECTED SUMMARY) Routes
```

### Common mistakes
- Making a branch a stub when it also connects a second WAN link, so it becomes a transit path and is cut off from traffic it should carry.
- Configuring `eigrp stub` on the hub instead of the branch.
- Summarizing a range that includes addresses behind a different router, which attracts traffic that then falls into `Null0`.
- Not summarizing at all, so every flapping subnet at a branch triggers work in the core.
- Forgetting that autosummary behavior depends on the release.

### Key terms
- **Stub router**: an EIGRP router that tells neighbors not to query it.
- **Query scope**: how far queries travel when a route goes active.
- **Summary route**: one route that represents a range of more specific routes.
- **Discard route**: the `Null0` route a router adds for its own summary, with administrative distance 5.
- **Autosummary**: summarizing at classful boundaries, off by default in modern releases.

## Lesson 3: IS-IS levels, NETs and TLVs

**IS-IS** (Intermediate System to Intermediate System) is a link-state protocol like OSPF. It was designed for the OSI network protocols, but it was extended to carry IP routes, and it is now used only for IP in most networks. If you know OSPF, you already know the main idea: routers flood a description of their links, each router builds the same map and each runs the shortest path first algorithm.

### Key ideas
- IS-IS does not run over IP. It runs **directly over layer 2**, using its own protocol, CLNS (Connectionless Network Service). It still carries IPv4 and IPv6 routes. That makes it harder to attack with ordinary IP packets, and it means IS-IS keeps working if IP addressing is wrong on a link.
- A router is identified by a **NET** (Network Entity Title), a hexadecimal address such as `49.0001.0100.0000.0001.00`. It has three parts. The **area ID** is everything at the front (`49.0001`). The **system ID** is a fixed six bytes (`0100.0000.0001`) and must be unique in the domain. The last byte is the **NSEL**, always `00` for a router.
- The `49` prefix is a private range for address format, like RFC 1918 for IP. Many engineers encode the router's loopback address into the system ID so the NET is easy to read.
- IS-IS has **two levels**. **Level 1** routers know the topology of their own area only and use a default route toward the nearest Level 2 router. **Level 2** routers form the backbone between areas. A **Level 1/2** router sits on the boundary and joins both.
- Compare this with OSPF. In OSPF, area borders are **on the router**, which belongs to several areas through different interfaces. In IS-IS, an **area border is on the link** between routers, and the router itself belongs to only one area. The backbone is a continuous chain of Level 2 capable routers, and it does not have to be a single area.
- On broadcast networks IS-IS elects a **Designated Intermediate System** (DIS). It has no backup DIS, and a new one can take over at any time if a better priority appears.
- Information is carried in **TLVs** (type, length, value). A TLV is a block of data in a flooded packet, each with a code, a length and the payload. Because new information is added as new TLVs, IS-IS is easy to extend without changing the protocol. This is how IPv6 and traffic engineering information were added later.
- The original IS-IS metric was a 6-bit **narrow** metric, with a maximum of 63 per link. The **wide** metric uses 24 bits per link and is needed in any larger network. Most modern networks use wide metrics only.
- IS-IS Hello packets, link-state packets (**LSPs**) and sequence number packets (**CSNP** and **PSNP**) keep the databases synchronized.

### In practice
- A single-area, Level 2 only configuration in IOS XE:

```
router isis CORE
 net 49.0001.0100.0000.0001.00
 is-type level-2-only
 metric-style wide
!
interface GigabitEthernet0/0
 ip router isis CORE
 isis network point-to-point
```

- Point-to-point links should use `isis network point-to-point`. That skips the DIS election and speeds up adjacency.
- Check neighbors and the database:

```
R1# show isis neighbors
Tag CORE:
System Id      Type Interface  IP Address   State Holdtime Circuit Id
R2             L2   Gi0/0      10.0.0.2     UP    24       00
R1# show isis database
```

- Look at a single router's TLVs in detail:

```
R1# show isis database R2.00-00 detail
```

### Common mistakes
- Giving two routers the same system ID, which causes confusing database flapping.
- Using different levels on two ends of a link so they never form an adjacency (for example `level-1-only` against `level-2-only`).
- Leaving the default narrow metric, then finding that a long path with many links cannot be expressed.
- Treating IS-IS area borders as if they were OSPF area borders and expecting a router to be in two areas.
- Leaving a broadcast type on a point-to-point link, which adds a needless DIS.

### Key terms
- **NET**: the area and system address of an IS-IS router.
- **System ID**: the unique six-byte identifier inside a NET.
- **Level 1, Level 2**: intra-area routing and the backbone between areas.
- **DIS**: the router that represents a broadcast segment, with no backup.
- **TLV**: a type, length, value block that carries information in IS-IS packets.
- **LSP**: the link-state packet IS-IS floods to describe a router and its links.

## Lesson 4: Where IS-IS shows up

You may never configure IS-IS in an office network, but you are likely to meet it in provider and data center environments. Knowing why it is chosen helps you read those designs.

### Key ideas
- **Service providers.** Many large ISP backbones use IS-IS as the internal routing protocol. It scales to large single-domain networks, it is stable and it is easy to extend. Providers run it as the **underlay** that carries the loopback addresses used by MPLS and BGP.
- **Why providers like it.** It runs without IP, so the routing plane does not depend on IP addressing. TLVs let it carry traffic engineering and segment routing information without major changes. It has a long history on large networks.
- **Segment routing.** IS-IS can advertise segment identifiers, which lets a router steer traffic along a chosen path using labels or IPv6 addresses. IS-IS and OSPF both support segment routing, and providers choose either.
- **Data center fabrics.** Some leaf-and-spine fabrics use IS-IS as the underlay, either on its own or in protocol designs built on it. Other fabrics use BGP in the underlay instead. In both cases the underlay only needs to carry loopback and link addresses, and an overlay such as VXLAN EVPN carries the tenant traffic.
- **Layer 2 technologies built on IS-IS.** Shortest Path Bridging (IEEE 802.1aq), TRILL and Cisco FabricPath each used IS-IS to share layer 2 topology. Most new designs use VXLAN with an IP underlay instead, so you will mostly see these in older networks.
- **Enterprise.** IS-IS is rare in enterprise networks. Staff are familiar with OSPF, support is widely available and tools expect it. A company that has IS-IS usually inherited it from a provider or a specific platform.
- **Operational view.** The skills transfer. Neighbors, link-state databases and SPF behave like OSPF. The main differences are the NET addressing, the two levels and TLV-based extension.
- **Awareness is the goal.** You do not need to memorize every command. You need to recognize an IS-IS network, find the neighbors and the database, and know whom to ask.

### In practice
- When you open an unfamiliar device, find out which protocols it runs:

```
R1# show ip protocols
R1# show isis neighbors
R1# show isis database
R1# show isis topology
```

- In a provider design, expect loopbacks carried in IS-IS and BGP running between them. If a BGP session between loopbacks is down, the first check is whether the IS-IS route to the remote loopback exists:

```
R1# show ip route 192.0.2.2 255.255.255.255
```

- In a fabric, expect only point-to-point links with IS-IS or BGP on every one of them. A drained or broken spine shows up as a missing adjacency.
- Capture which protocol each part of a network uses in a diagram, so the next engineer does not have to rediscover it.

### Common mistakes
- Assuming a provider network uses OSPF because it is the usual enterprise choice.
- Looking for IS-IS routes with IP tools only, and missing that adjacencies form at layer 2.
- Treating a fabric underlay and overlay as one thing. A failed underlay adjacency breaks the overlay, but the fix is in the underlay.
- Spending days learning every IS-IS feature when the job needs only basic troubleshooting.

### Key terms
- **Underlay**: the routed network that carries the loopbacks and links a fabric or provider overlay depends on.
- **Segment routing**: steering traffic along a path chosen at the source using segment identifiers.
- **Overlay**: the virtual network, such as VXLAN, that runs on top of the underlay.
- **SPB, TRILL, FabricPath**: older layer 2 technologies that used IS-IS to share topology.

## Lesson 5: Migrating off EIGRP

Many organizations are moving from EIGRP to OSPF. The reasons are usually practical: a mixed-vendor network, a merger with a company that already runs OSPF, or a wish to use a protocol every vendor supports. A migration is a controlled change, not a weekend of retyping configuration.

### Key ideas
- **Decide why.** Write down the goal. Common reasons are multi-vendor support, a standard that new engineers already know, and a move to design patterns such as segment routing or an SD-WAN overlay. "It is old" is not a plan.
- **Map before you change.** Document every router, link, summary, stub setting, redistribution point and route map. Use `show ip eigrp topology` and the configuration files to build the map. A network nobody has documented is the usual starting point, so expect surprises.
- **Design the target first.** Choose OSPF areas, summarization points and addressing before you configure anything. EIGRP summarizes anywhere, but OSPF summarizes only at area borders, so the design may need changes.
- **Run both protocols side by side.** Enable OSPF on the same links while EIGRP stays in place. A route learned from EIGRP has administrative distance 90 and an OSPF route has 110, so EIGRP still wins and nothing changes for users. This is the safest way to build and check the OSPF database.
- **Verify OSPF before you switch.** Check that every router has the same neighbors, areas and routes as in EIGRP. Compare the routing tables prefix by prefix. Fix differences while EIGRP still carries the traffic.
- **Switch by preference, not by deletion.** Lower the OSPF administrative distance below 90, or raise EIGRP's above 110, one router or site at a time. Traffic moves to OSPF. If something breaks, set the distance back. Removing EIGRP is the last step, not the first.
- **Handle redistribution carefully.** If some parts of the network stay on EIGRP for a while, redistribute between the two protocols at as few boundary routers as possible. Use route tags and filters, as in the loop-avoidance module, so routes cannot return.
- **Migrate in phases.** Choose the least critical site first, then run a clear check list: neighbors up, routes present, applications working, monitoring quiet. Schedule changes in a maintenance window and keep a rollback plan.
- **Clean up.** After a stable period, remove the EIGRP configuration, the redistribution, the tags and any special static routes. Update documentation and monitoring. Leave no unused protocol running, because it is a hidden dependency and a security risk.

### In practice
- Enable OSPF alongside EIGRP on a branch router. Nothing changes yet, because EIGRP still has the lower distance:

```
router ospf 1
 router-id 10.255.0.11
 passive-interface default
 no passive-interface GigabitEthernet0/0
!
interface GigabitEthernet0/0
 ip ospf 1 area 0
```

- Compare what each protocol knows:

```
R1# show ip route eigrp
R1# show ip route ospf
R1# show ip ospf neighbor
```

- When ready, make OSPF win on this router by lowering its distance for internal routes below EIGRP's 90:

```
router ospf 1
 distance 80
```

- Check that routes now come from OSPF, and test the application path:

```
R1# show ip route 10.20.0.0
Routing entry for 10.20.0.0/16
  Known via "ospf 1", distance 80, metric 20
```

- To roll back, remove the `distance 80` line. EIGRP is still configured and still holds the routes.

### Common mistakes
- Removing EIGRP first and finding out what depended on it only when users call.
- Skipping the comparison step, so a missing summary or a missing stub behavior causes a surprise after the switch.
- Redistributing in both directions at several routers with no tags, which creates loops.
- Changing the distance on every router at once instead of one site at a time.
- Forgetting the leftover EIGRP configuration, so a future mistake can bring the old protocol back.

### Key terms
- **Administrative distance**: the preference between sources of routes. Lower wins.
- **Parallel run**: running both protocols on the same links while only the preferred one carries traffic.
- **Route tag**: a number that marks where a redistributed route came from.
- **Rollback plan**: the steps to return to the previous working state.
- **Cutover**: the moment traffic moves from the old protocol to the new one.
