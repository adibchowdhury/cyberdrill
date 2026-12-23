# Module 27: EIGRP and IS-IS Awareness

OSPF and BGP carry most of the networks you will build, but two other routing protocols turn up often enough that you must be able to read them. **EIGRP** is common in older enterprise networks, especially ones built on Cisco equipment, and it is the protocol you are most likely to inherit. **IS-IS** is rare in company networks but runs inside many service provider backbones and data center fabrics. This module is about awareness: how each protocol decides on a path, what the main settings do, where you will meet them and how to move away from EIGRP. Examples use Cisco IOS and IOS XE with documentation and private addresses.

## Lesson 1: EIGRP DUAL, successors and feasibility

Imagine you take over the network of a company with a head office and several branches, and the previous engineer left no notes. You log in to a router and find that it is not running OSPF. It is running EIGRP, a protocol you have not studied yet. By the end of this lesson you will be able to read an EIGRP topology table, explain why one route is the best and another is a safe backup, and understand why some failures are repaired instantly while others make the router stop and ask its neighbors for help.

### What kind of protocol EIGRP is

**EIGRP** (Enhanced Interior Gateway Routing Protocol) was created by Cisco, and the base protocol was later published as an informational document, RFC 7868, so other vendors can read how it works. You met two families of routing protocol earlier in this path. A distance vector protocol makes each router tell its neighbors "I can reach this network at this cost", and nobody sees the whole map. A link-state protocol such as OSPF floods a description of every link, so every router builds the same map and computes paths itself. EIGRP sits between the two. Routers still learn routes from neighbors, as in a distance vector protocol, but each router also keeps every neighbor's offer in a table and runs an algorithm called **DUAL** (Diffusing Update Algorithm) that guarantees the paths it picks cannot form loops.

Throughout this lesson, follow one example. Router R1 sits in a branch office and needs to reach the head office network 10.20.0.0/16. R1 has two neighbors that can reach it: R2 at 10.10.1.2 over a Gigabit Ethernet link, and R3 at 10.10.2.2 over a slower 100 Mbps link.

### How routers become neighbors and keep their tables fresh

Before routes can be shared, two routers must become **neighbors**. Each router sends small Hello packets out of the interfaces where EIGRP is enabled, to the multicast address 224.0.0.10. EIGRP does not use TCP or UDP. It travels directly inside IP packets, as IP protocol number 88. Two routers form a neighbor relationship (an adjacency) only if they agree on the **autonomous system number** (a number you choose, such as 100, that marks which routers belong to the same EIGRP network), they are on the same subnet, and their metric weights, called **K values**, match.

After neighbors exchange their full routes once, they stay quiet. EIGRP sends **partial updates**, which mention only what changed, and only when something changes. Hellos keep flowing so each router can tell that a neighbor is still alive. This is the opposite of old protocols such as RIP, which resend the whole table on a timer, and it is one reason EIGRP uses little bandwidth.

A router keeps three tables. The **neighbor table** lists the adjacent routers. The **topology table** holds every route that every neighbor has offered, including the ones that lose. The **routing table** holds only the single best route per destination (or several, when they tie). The topology table is the part that makes EIGRP special, because it lets the router prepare backups before anything fails.

### How EIGRP measures a path

Every path needs a number to compare with others, called the **metric**. By default EIGRP's classic metric uses two things: the **lowest bandwidth** on the path and the **total delay** along it. Delay is the sum of the configured delay values of every outgoing interface. The router converts both into one number. The bandwidth term is 10,000,000 divided by the lowest bandwidth in kilobits per second, and the delay term is the total delay in tens of microseconds. The two are added and multiplied by 256. Load and reliability could be included through the K values, but the defaults turn them off, and Cisco advises against changing them because that can cause loops.

Work out the example. A Gigabit link has a bandwidth of 1,000,000 kbps, so its bandwidth term is 10, and a delay of 10 microseconds, which is 1 in tens of microseconds. R2's own link to the head office network is a Gigabit link, so R2 calculates 256 × (10 + 1) = 2816. The other path, through R3, is slower. R3 reaches the head office over Gigabit too, so R3 also reports 2816, but R1's link to R3 is 100 Mbps. Its bandwidth is 100,000 kbps, so the bandwidth term is 100, and its delay is 100 microseconds, which is 10, giving a total delay of 11 along that path. The metric is 256 × (100 + 11) = 28,416.

Two names matter here. The **reported distance** (also called advertised distance) is the metric a neighbor says it has to the destination, measured from the neighbor's side. The **feasible distance** is the total metric from this router, which is the reported distance plus the cost of the link to that neighbor. In the example, R2 reports 2816, and R1 adds its own Gigabit link, so the feasible distance via R2 is 256 × (10 + 2) = 3072. Via R3 the reported distance is also 2816, and the feasible distance is 28,416.

### Successors and feasible successors

The neighbor offering the lowest feasible distance is the **successor**, and its route goes into the routing table. Here that is R2, with 3072. R3 is not the successor, but should R1 treat it as a backup? Not automatically. A backup is only safe if it cannot send traffic back through R1 itself, because that would create a loop. DUAL tests this with the **feasibility condition**: a neighbor qualifies as a **feasible successor** only if its **reported distance is lower than the feasible distance of the current successor**. R3 reports 2816, which is lower than 3072, so the condition holds. The reasoning is that R3 is already closer to the destination than R1 is, so its path to the destination cannot run through R1. Now suppose a third neighbor reported 4000. That is higher than 3072, so it fails the test, even though its route might actually be fine. DUAL ignores it as a backup, because it cannot prove the path is loop free.

This is why EIGRP can converge so fast. If the link to R2 fails, R1 already holds a proven loop-free alternative in its topology table. It switches to R3 immediately, with no questions asked and no recalculation. Users notice nothing, or at most a short pause.

### When no safe backup exists

If the successor fails and there is no feasible successor, R1 cannot trust any remaining path. The route goes **active**, which means R1 sends a **query** to all its neighbors: "I lost my route to 10.20.0.0/16; do you have one?" Each neighbor either answers or asks its own neighbors in turn. The route is back to **passive**, the normal calm state, once every neighbor has replied. While the route is active, traffic to that destination may be dropped.

Waiting for replies can take long in a big network. Cisco implements an active timer of three minutes. If a neighbor still has not answered, the route is called **stuck in active** and the router resets the neighbor relationship, which disrupts traffic through that neighbor. Lesson 2 shows how to stop queries travelling so far.

### Administrative distance and load sharing

When the same destination comes from different routing sources, the router prefers the one with the lowest **administrative distance**. EIGRP uses **90** for internal routes, **170** for external routes that were redistributed into EIGRP from another source, and **5** for the summary routes a router creates for itself. EIGRP also shares traffic over paths with equal metric. With the `variance` command it can share over unequal paths too, but only over feasible successors, so loop freedom is kept.

Named mode, a newer configuration style, uses "wide" 64-bit metrics that treat very fast links more accurately. The ideas in this lesson are the same, and only the numbers are larger.

### In practice

A basic classic-mode configuration on R1, with user-facing interfaces kept quiet:

```
router eigrp 100
 network 10.10.0.0 0.0.255.255
 passive-interface default
 no passive-interface GigabitEthernet0/0
 no passive-interface GigabitEthernet0/1
```

The `network` command takes a **wildcard mask** (the inverse of a subnet mask), so `0.0.255.255` means "any interface whose address starts with 10.10". `passive-interface default` stops Hellos everywhere, and the `no passive-interface` lines turn them back on only for the router-facing links.

Check the neighbors first:

```
R1# show ip eigrp neighbors
H   Address        Interface   Hold  Uptime    SRTT  RTO   Q   Seq
0   10.10.1.2      Gi0/0       13    02:14:07  1     100   0   45
1   10.10.2.2      Gi0/1       12    02:14:05  2     100   0   31
```

If a neighbor is missing, the problem is almost always the autonomous system number, the subnet, K values or a passive interface. Then read the topology table:

```
R1# show ip eigrp topology
P 10.20.0.0/16, 1 successors, FD is 3072
        via 10.10.1.2 (3072/2816), GigabitEthernet0/0
        via 10.10.2.2 (28416/2816), GigabitEthernet0/1
```

`P` means passive. Each `via` line shows the feasible distance first and the reported distance after the slash. The first neighbor has the lowest total, so it is the successor. The second has a reported distance of 2816, lower than 3072, so it is a feasible successor. To see every path including those that fail the condition, use `show ip eigrp topology all-links`. To see routes currently in trouble, use `show ip eigrp topology active`; a route that stays there for long is the sign of stuck in active.

### Common mistakes

- Using a different autonomous system number on one router, so no adjacency forms and the logs say little.
- Forgetting that a `network` statement uses a wildcard mask, and enabling EIGRP on interfaces you did not mean to.
- Leaving user-facing interfaces active instead of passive, so they send Hellos where there are no routers.
- Assuming every backup is a feasible successor. A path that fails the condition is not used until DUAL recalculates.
- Mixing K values on the two ends of a link, which stops the neighbors forming.

### Key ideas

- EIGRP is an advanced distance vector protocol: neighbors share routes, and DUAL picks loop-free paths.
- Neighbors use Hellos to 224.0.0.10 over IP protocol 88, and need the same autonomous system number and K values.
- After the first exchange, only changes are sent.
- The metric combines the lowest bandwidth and total delay by default.
- The successor has the lowest feasible distance. A feasible successor has a reported distance lower than that feasible distance, so it is a safe, ready backup.
- With no feasible successor the route goes active and queries neighbors, and can become stuck in active.
- Administrative distances are 90, 170 and 5.

### Key terms

- **DUAL**: the algorithm EIGRP uses to choose loop-free paths and find backups.
- **Neighbor table, topology table, routing table**: the neighbors, every offered route, and the best routes.
- **Reported distance**: the metric a neighbor advertises to a destination.
- **Feasible distance**: the lowest total metric from this router to a destination.
- **Successor**: the neighbor with the best path, installed in the routing table.
- **Feasible successor**: a backup neighbor whose reported distance is lower than the successor's feasible distance.
- **Active, passive**: a route being recalculated, and a route that is stable.
- **Stuck in active**: a route whose queries went unanswered for too long.

## Lesson 2: EIGRP stub and summarization

In a large EIGRP network, the cost of a failure is not the failure itself but how far the questions travel. This lesson shows the two tools that keep that cost small: **stub** routers and **summarization**. You will be able to decide where each belongs and recognise what each looks like on a router.

### Why queries cause trouble

Recall from lesson 1 that when a route has no feasible successor, the router sends a query to every neighbor. A neighbor that does not know another way asks its own neighbors, and so on. The queries spread outward until each router has answered. Picture a company with a head office, two regional hubs and 300 branches, each branch connected by two links. One flapping link at the head office can send queries to a large part of the network, and a single slow or dead branch can hold up the answer, leaving the route stuck in active.

Most of that effort is wasted. A branch router has no useful answer to give the head office about a head office network, because it is a dead end and reaches everything through the hub anyway. Two tools remove the waste, and they work in different ways: one stops queries being sent to places that cannot help, and the other hides detail so that fewer problems become visible in the first place.

### Stub routers

A **stub** router tells its neighbors, "do not send me queries, because I am not a path to anywhere else." The hub that learns this simply leaves the branch out when it asks questions. The query stops at the hub, so the branch's links and slowness cannot hold up a repair elsewhere. You configure the stub on the **branch** router, never on the hub:

```
router eigrp 100
 eigrp stub connected summary
```

`connected summary` is the default if you type only `eigrp stub`. It means the branch advertises its directly connected networks and any summaries it has created. Other options are `static` (advertise static routes) and `redistributed` (advertise routes redistributed in), and you can combine these with `connected` and `summary`. Once you name any of them, only the route types you named are advertised. The option `receive-only` (advertise nothing, only listen) cannot be combined with any other.

There is one condition: a stub must never be a transit path. If branch B also has a link to branch C, and traffic between the hub and C is meant to cross B, then B is not a stub. Marking it as one makes the hub ignore B as a path, and the traffic has nowhere to go. A stub is a dead end by design.

### Summarization

**Summarization** replaces many specific routes with one broader route. A distribution router that knows 10.20.0.0/24, 10.20.1.0/24 and so on up to 10.20.255.0/24 can tell the core simply "10.20.0.0/16 is through me." The core stores one entry, and, importantly, when one subnet inside the block goes up and down, the core hears nothing, because the summary stays valid as long as at least one more specific route remains behind it. Updates and queries stop at the summarizing router.

EIGRP summarizes **on an interface**, and the summary is advertised out of that interface. You can do it at almost any point, which is more flexible than OSPF, where summaries are made only at area borders or boundary routers. In classic mode the command is:

```
interface GigabitEthernet0/2
 ip summary-address eigrp 100 10.20.0.0 255.255.0.0
```

The summarizing router also adds a **discard route** for the summary to the null interface `Null0`, with administrative distance 5. It exists to prevent loops. Suppose a packet arrives for 10.20.99.9, a subnet that is currently down. Without the discard route, the router might send the packet toward a default route, back toward the core, which sends it back again. With the discard route, the router drops it right away. Its very low distance means it wins over any other route for that exact range.

Choose summaries that match real address blocks in your design, and place them where the hierarchy changes: from each distribution block toward the core, or from a data center toward the campus. A summary that covers addresses behind a different router attracts their traffic and drops it into `Null0`. That is a black hole, and it is why the address plan has to be tidy before summarization.

### Automatic summarization

Very old releases summarized automatically at classful boundaries (a **classful** boundary is the old class A, B or C network edge). That breaks networks where subnets of the same major network sit in different places. Modern releases have it off by default, and best practice is to configure `no auto-summary` explicitly on older code. Check with `show ip protocols` rather than assuming. The symptom of an unexpected autosummary is that a remote site can reach some subnets of a major network but not others, because each router advertises one big classful route and the traffic goes to the wrong place.

### In practice

A branch limits queries by acting as a stub, and the hub confirms it:

```
R1# show ip eigrp neighbors detail
...
  Stub Peer Advertising (CONNECTED SUMMARY) Routes
  Suppressing queries
```

`Suppressing queries` is the line you are looking for: it tells you the hub will not query that branch.

On the router that creates the summary, the routing table shows both the summary and its discard route:

```
R2# show ip route 10.20.0.0 255.255.0.0
D   10.20.0.0/16 is a summary, 00:12:41, Null0
```

Read it as "this router originates the summary, and anything inside it without a more specific route is dropped here". If users report a black hole after a change, look first for a summary that covers more than it should.

### Common mistakes

- Making a branch a stub when it also connects a second path between other sites.
- Configuring `eigrp stub` on the hub instead of the branch.
- Summarizing a range that includes addresses behind another router.
- Not summarizing at all, so every flapping subnet at a branch triggers work in the core.
- Relying on automatic summarization behavior without checking the release.

### Key ideas

- Queries spread through the network and can leave routes stuck in active.
- A stub branch tells the hub not to query it; configure it on the branch, and only when the branch is not a transit path.
- Summarization hides detail, so failures inside the block stay local.
- EIGRP summarizes on an interface and can do it anywhere.
- A summary creates a `Null0` discard route with distance 5, which prevents loops and creates a black hole if the summary is too wide.

### Key terms

- **Stub router**: an EIGRP router that tells neighbors not to query it.
- **Query scope**: how far queries travel when a route goes active.
- **Summary route**: one route that represents a range of more specific routes.
- **Discard route**: the `Null0` route a router adds for its own summary, with distance 5.
- **Autosummary**: summarizing at classful boundaries, off by default in modern releases.

## Lesson 3: IS-IS levels, NETs and TLVs

If you know OSPF, learning **IS-IS** (Intermediate System to Intermediate System) is mostly a matter of meeting a familiar idea in unfamiliar clothing. It is a link-state protocol: routers flood a description of their links, each builds the same map and each runs the shortest path first algorithm. Its names and addressing look strange at first, because it began as a protocol for the OSI network suite. By the end of this lesson you will be able to read an IS-IS address, say what level a router is in, and explain how IS-IS differs from OSPF.

### A protocol that does not run over IP

OSPF messages are carried inside IP packets. IS-IS messages are not. They are carried directly in layer 2 frames, using the OSI way of packaging, and the integrated version of IS-IS (RFC 1195) was extended to advertise IP routes inside those messages. It still carries IPv4 and IPv6 routes today. The practical effects are that IS-IS neighbors form even if the IP addresses on a link are wrong, and that you cannot reach IS-IS with an ordinary IP packet. This does not remove the need to authenticate it, because anyone attached to the same link can speak layer 2.

### Naming a router: the NET

Because of its OSI origin, every IS-IS router has an OSI-style address called a **NET** (Network Entity Title). It is written in hexadecimal, such as `49.0001.0100.0000.0001.00`, and has three parts that you read left to right and from the right:

| Part | Example | Meaning |
| --- | --- | --- |
| Area ID | `49.0001` | Everything at the front. Routers in one area share it. |
| System ID | `0100.0000.0001` | Six bytes that identify this router. Must be unique in the whole domain. |
| NSEL | `00` | The last byte. Always `00` for a router. |

The prefix `49` marks a private address format, like the private ranges in IP. Many engineers write the router's loopback address into the system ID, so 10.0.0.1 becomes `0100.0000.0001`, which makes a NET easy to recognise. Whatever scheme you choose, write it down and use it everywhere, because the system ID is the only thing that tells two routers apart in the database, and a duplicate is hard to spot by eye.

### Two levels instead of areas around a backbone

IS-IS divides a network into **levels**. A **Level 1** router knows the full topology of its own area only. For anything outside, it follows a default route toward the nearest router that is also in Level 2. A **Level 2** router forms the backbone that links areas and knows the routes between them. A **Level 1/2** router sits on the border and does both, which is the default type on Cisco routers, so you often set the type explicitly.

Here is the main difference from OSPF. In OSPF the router is the border: it can have some interfaces in area 0 and others in another area. In IS-IS the **border is the link**. A router belongs to only one area, and a link between two routers in different areas is the area border. The backbone is not a special area number but a continuous chain of Level 2 capable routers.

### Sharing the map

IS-IS routers say hello, form adjacencies and flood **link-state packets** (**LSPs**), each describing one router and its links. To keep databases identical, they also exchange summaries of what they hold, called **CSNPs** (complete sequence number packets) and **PSNPs** (partial ones used to request or acknowledge). On a shared Ethernet segment, routers elect a **DIS** (Designated Intermediate System) that represents the segment. Unlike the OSPF designated router, there is no backup, and a router with higher priority that appears later takes over immediately. That is another reason to configure point-to-point links as point-to-point and avoid the election.

### TLVs: why IS-IS is easy to extend

All information inside an LSP is packed in **TLVs**: blocks with a type, a length and a value. A router that does not understand a type can skip it using the length. When engineers needed IPv6 routes, or traffic engineering data, they added new TLV types without changing the protocol, and old routers kept working. That extensibility is a major reason providers favor IS-IS. For you, a TLV matters mainly when you read the database: the `detail` output lists each TLV a router advertises, such as its IP prefixes, its neighbors and its hostname, so you can see exactly what a given router is claiming about the network.

### Metrics

The original metric was **narrow**: 6 bits per link, so a link can cost at most 63. That is too small for large networks. The **wide** metric uses 24 bits per link and is needed for any serious design, and modern networks use wide only. On Cisco IOS the default is narrow, so you set wide yourself. Set the same style on every router in the domain, because a router using narrow metrics cannot fully read wide ones, and mixing them leads to missing or wrong routes. The path cost is simply the sum of the link costs, as in OSPF, and the default cost of an interface is 10 unless you change it.

### Putting it together on a small network

Take three routers. R1 and R2 are in area 49.0001 and are both Level 1/2. R3 is in area 49.0002 and is Level 1/2 too. The link between R2 and R3 crosses from one area to another, so it is the area border, and R2 and R3 form a Level 2 adjacency over it. R1 and R2, in the same area, form both Level 1 and Level 2 adjacencies. If you made R1 `level-1-only`, it would learn only the routes of area 49.0001 and would use R2 as its way out, much like a branch router using a default route. This is how IS-IS scales: most routers know only their own area, and only the backbone routers know the whole network.

When something does not work, the checks are short. Is the NET correct and unique? Do the two ends of the link agree on a level? Is the interface enabled for IS-IS? Is the metric style the same? Those four questions solve most missing adjacencies and missing routes.

### In practice

A router in a single-area, Level 2 only network:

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

The `net` line gives the router its identity. `ip router isis CORE` enables IS-IS on an interface, as `network` does for other protocols. `isis network point-to-point` skips the DIS election and brings the adjacency up faster.

Check the neighbors and the database:

```
R1# show isis neighbors
Tag CORE:
System Id      Type Interface  IP Address   State Holdtime Circuit Id
R2             L2   Gi0/0      10.0.0.2     UP    24       00
R1# show isis database
R1# show isis database R2.00-00 detail
```

`Type` shows which level formed the adjacency. The `detail` form prints the TLVs inside one router's LSP, which tells you what that router is advertising.

### Common mistakes

- Giving two routers the same system ID, which causes confusing database flapping.
- Using incompatible levels on the two ends of a link, such as `level-1-only` against `level-2-only`, so no adjacency forms.
- Leaving the default narrow metric, then finding it cannot describe a long or fast path.
- Expecting a router to be in two areas, as in OSPF.
- Leaving a point-to-point link as a broadcast network, which adds a needless DIS.

### Key ideas

- IS-IS is link-state, like OSPF, but runs at layer 2 rather than inside IP.
- A NET has an area ID, a six-byte system ID and an NSEL of `00`.
- Level 1 is inside an area, Level 2 is the backbone, and Level 1/2 joins them. The border is on a link.
- The DIS has no backup. Use point-to-point links to avoid it.
- TLVs make IS-IS easy to extend. Use wide metrics.

### Key terms

- **NET**: the area and system address of an IS-IS router.
- **System ID**: the unique six-byte identifier inside a NET.
- **Level 1, Level 2**: routing inside an area, and the backbone between areas.
- **DIS**: the router that represents a broadcast segment, with no backup.
- **TLV**: a type, length, value block that carries information in IS-IS packets.
- **LSP**: the link-state packet IS-IS floods to describe a router and its links.

## Lesson 4: Where IS-IS shows up

You may never configure IS-IS in an office network, yet you are likely to meet it in provider and data center settings. Knowing why it is chosen helps you read those designs without panic. After this lesson you will know where to expect it, what job it does there and how to start looking at it on an unfamiliar device.

### Why service providers use it

A provider backbone has a few hundred or thousand routers and needs a protocol that scales in one large domain, stays stable and can be extended. IS-IS fits. Because it does not depend on IP to carry its own messages, the routing system does not depend on the very addresses it is distributing. Because new information is added as TLVs, features arrive without redesigning the protocol. Many providers therefore run it as the **underlay**: the routed network that carries the loopback and link addresses on which everything else depends.

On top of that underlay, the provider runs services. Typically each router has a loopback address, IS-IS carries those loopbacks everywhere, and BGP sessions run between the loopbacks to carry customer routes. The first rule of troubleshooting follows directly: if a BGP session between two loopbacks is down, check whether IS-IS still has a route to the other loopback.

### Segment routing and traffic engineering

IS-IS can also advertise **segment identifiers**, which let the first router choose a path and encode it as a list of labels or addresses. This is called **segment routing**. OSPF supports it too, so providers pick one or the other, but the TLV design makes IS-IS a natural carrier for it. In older MPLS networks, a path was built by a separate signalling protocol that every router along the way had to take part in. With segment routing the first router writes the path into the packet as a short list of segments, such as "go to router D, then to router F", and every router along the way just follows the list. That removes state from the middle of the network, which is attractive for large providers, and the routing protocol only needs to tell everyone which segment identifier belongs to which router.

### Data center fabrics

Many data centers use a **leaf-and-spine** layout: every leaf switch connects to every spine switch, and servers attach to leaves. These fabrics need a simple routed underlay that carries loopbacks and link addresses. Some designs use eBGP for it, and some use IS-IS, for example in some vendor fabrics such as Cisco ACI, where it runs inside the fabric. On top of the underlay, an **overlay** such as VXLAN EVPN carries tenant traffic. A failure in the underlay breaks the overlay, but the fix lives in the underlay. Consider a fabric with four leaf switches and two spines. Each leaf has a loopback address that the overlay uses as its tunnel endpoint. If the link between leaf 3 and spine 1 fails, IS-IS notices within moments and every router recomputes its paths, so traffic to leaf 3 uses spine 2. If leaf 3 loses both uplinks, its loopback disappears from the database, and tenants behind it lose connectivity. Reading the IS-IS neighbor list therefore tells you quickly which leaf is cut off.

### Older layer 2 technologies built on IS-IS

Shortest Path Bridging (IEEE 802.1aq), TRILL and Cisco FabricPath each used IS-IS to share layer 2 topology so switches could use many paths without spanning tree blocking links. Most new designs prefer VXLAN with an IP underlay. You will mostly meet these three in older data centers. The idea behind them is worth knowing because it explains why IS-IS was chosen. Classic Ethernet bridging cannot carry loops, so spanning tree blocks redundant links and wastes capacity. A link-state protocol already knows every path and can compute loop-free shortest paths for every pair of switches. If switches run IS-IS among themselves and add a header with a hop count, they can use all links at once. Newer designs reach the same goal differently, by routing at layer 3 down to the leaf and tunnelling layer 2 across it with VXLAN, which is why these older technologies have faded.

### In office networks

IS-IS is rare in enterprises. Staff know OSPF, tools expect it, and support is easy to find. When a company does run IS-IS, it usually came with a provider relationship or a platform. The skills still transfer: neighbors, a link-state database and SPF behave as in OSPF. The differences are NET addressing, levels and TLVs.

A useful rule is to match the protocol to the people who will run it. A company with a small team and mixed equipment does best with OSPF, because documentation, training and tooling are everywhere. A provider with its own engineering group and a long-lived design can gain from IS-IS. Knowing this keeps you from proposing a change of protocol for its own sake when you inherit one.

Awareness is the goal. You do not need every IS-IS command. You need to recognise an IS-IS network, find its neighbors and database, and know when to escalate.

### In practice

When you open an unfamiliar device, find out which protocols it runs:

```
R1# show ip protocols
R1# show isis neighbors
R1# show isis database
R1# show isis topology
```

`show ip protocols` lists the running IP routing protocols. The three `show isis` commands list neighbors, the stored LSPs and the paths the router has computed.

In a provider design, if a BGP session between loopbacks is down, check the loopback route first:

```
R1# show ip route 192.0.2.2 255.255.255.255
```

If the route is missing, the problem is in IS-IS, not BGP. In a fabric, every link normally has an adjacency, so a broken spine shows as missing neighbors. Record in a diagram which protocol each part of the network uses, so the next engineer does not rediscover it.

### Common mistakes

- Assuming a provider network uses OSPF because it is the usual enterprise choice.
- Looking for IS-IS with IP tools only, such as ping, and missing that adjacencies form at layer 2.
- Treating a fabric's underlay and overlay as one thing.
- Spending days on every IS-IS feature when the job needs only basic checks.

### Key ideas

- IS-IS is common in provider backbones and some data center fabrics, rare in offices.
- It often serves as the underlay that carries loopbacks, with BGP or an overlay on top.
- TLVs let it carry segment routing and other extensions.
- Skills from OSPF transfer; the differences are NETs, levels and TLVs.

### Key terms

- **Underlay**: the routed network that carries the loopbacks and links an overlay depends on.
- **Overlay**: the virtual network, such as VXLAN, that runs on top of the underlay.
- **Segment routing**: steering traffic along a path chosen at the source using segment identifiers.
- **Leaf and spine**: a data center design where each leaf switch connects to every spine switch.
- **SPB, TRILL, FabricPath**: older layer 2 technologies that used IS-IS to share topology.

## Lesson 5: Migrating off EIGRP

Many organizations are moving from EIGRP to OSPF. The reasons are usually practical: a mixed-vendor network, a merger with a company that already runs OSPF, or a wish to use a protocol every vendor supports. A migration is a controlled change, not a weekend of retyping configuration. This lesson teaches a method that lets you switch protocols while the network keeps working, and lets you go back if something is wrong.

### Why the order matters

Think of changing the language everyone in a building speaks. You would not silence everybody and then teach a new language. You would teach it while the old one is still in use, check that people understand, and only then stop using the old one. A routing migration works the same way. The risk is not in the new protocol but in what the old protocol did that nobody wrote down. A summary that hides a flapping subnet, a stub setting that kept queries away from a weak branch link, a route filter added years ago to fix an incident: each of these is a behavior the network quietly relies on, and OSPF will not reproduce it unless you design it in.

### Decide why, then map what exists

Begin by writing down the goal. Good reasons are multi-vendor support, staff who already know OSPF, or a design that needs something EIGRP lacks. "It is old" is not a plan. Then document the current network: every router, link, summary, stub setting, redistribution point and route map. Use `show ip eigrp topology`, `show run | section eigrp` and the saved configurations. A network that nobody documented is the usual starting point, so expect surprises. Also list what depends on routing from outside the routers: monitoring that polls specific addresses, firewall rules that name subnets, and VPN or WAN providers who peer with you using EIGRP. Those people and systems must be told about the date and the plan.

### Design the target first

Choose OSPF areas, summary points and addressing before you configure anything. This step is where EIGRP habits cause trouble. EIGRP summarizes on any interface, but OSPF summarizes only at area borders (ABRs) or at routers that redistribute. A design with summaries in odd places may need areas redrawn. EIGRP stub branches have no direct OSPF equivalent either, so decide whether a branch becomes a totally stubby area or something else. A totally stubby area receives only a default route from the border router, which gives a branch the same small routing table and the same limited reach of updates that an EIGRP stub provided. Also compare metrics: EIGRP uses bandwidth and delay, OSPF uses interface cost based on bandwidth, so the paths that win may change unless you set OSPF costs to reproduce the paths you want.

### Run both side by side

Enable OSPF on the same links while EIGRP stays configured. An internal EIGRP route has administrative distance 90 and an OSPF route has 110, so EIGRP still wins and users notice nothing. This lets you build the OSPF database and compare. One caution: **external** EIGRP routes have distance 170, higher than OSPF's 110, so any destination that reaches the router as an external EIGRP route will switch to OSPF as soon as OSPF learns it. Check redistributed destinations first.

Compare prefix by prefix. Every router should have the same neighbors, and every destination should appear in both tables. Fix differences now, while EIGRP still carries the traffic.

### Switch by preference, not by deletion

The cutover is a change of preference. Lower the OSPF administrative distance below 90 on one router, or one site, at a time. That router starts using OSPF routes. If something breaks, set the distance back and traffic returns to EIGRP at once. Removing EIGRP is the last step, never the first.

If parts of the network stay on EIGRP for a while, redistribute between the two at as few boundary routers as possible and mark routes with **tags** so a route cannot return to the protocol it came from. Without tags, two redistribution points create a loop.

### Work in phases, then clean up

Start with the least critical site. For each phase, run the same checks: neighbors up, routes present, applications working, monitoring quiet. Use a maintenance window and keep a rollback plan, written before you start, with the exact commands that undo each step and a named person who decides when to use them. Agree in advance what counts as failure, such as a critical application unreachable for more than a few minutes, so nobody debates it at night. After each phase, wait long enough to catch problems that appear only at busy times, such as a backup job or the start of the working day, before you move on. After a stable period, remove the EIGRP configuration, redistribution, tags and special static routes, and update diagrams and monitoring. A forgotten protocol is a hidden dependency and a security risk: it keeps sending Hellos on interfaces where nobody expects them, and someone who connects a device there could join the routing domain.

### In practice

Enable OSPF next to EIGRP on a branch router. Nothing changes yet:

```
router ospf 1
 router-id 10.255.0.11
 passive-interface default
 no passive-interface GigabitEthernet0/0
!
interface GigabitEthernet0/0
 ip ospf 1 area 0
```

Compare what each protocol knows:

```
R1# show ip route eigrp
R1# show ip route ospf
R1# show ip ospf neighbor
```

When the comparison is clean, make OSPF win on this router by lowering its distance below EIGRP's 90:

```
router ospf 1
 distance 80
```

`distance 80` sets the distance for OSPF routes on this router, which also affects every other OSPF route there, so be sure that is what you want. Then check the result and test an application path:

```
R1# show ip route 10.20.0.0
Routing entry for 10.20.0.0/16
  Known via "ospf 1", distance 80, metric 20
```

To roll back, remove the `distance 80` line. EIGRP is still configured and still holds the routes.

### Common mistakes

- Removing EIGRP first and finding what depended on it when users call.
- Skipping the comparison, so a missing summary or stub behavior causes a surprise.
- Redistributing in both directions at several routers with no tags.
- Changing the distance on every router at once.
- Leaving old EIGRP configuration behind.

### Key ideas

- Decide why, map what exists and design the OSPF target first.
- Run OSPF beside EIGRP; EIGRP wins at distance 90 until you change preference, except external routes at 170.
- Move one site at a time by changing distance, and remove EIGRP last.
- Use tags and few boundary routers if both must coexist, then clean up.

### Key terms

- **Administrative distance**: the preference between sources of routes. Lower wins.
- **Parallel run**: running both protocols on the same links while only one carries traffic.
- **Route tag**: a number that marks where a redistributed route came from.
- **Rollback plan**: the steps to return to the previous working state.
- **Cutover**: the moment traffic moves from the old protocol to the new one.
