# Module 26: Advanced OSPF

A single OSPF area works well for a small network. As the network grows, every router holds every link in one database and every change makes every router recalculate. This module covers how to split OSPF into areas, which LSA types carry which information, how stub and NSSA areas shrink the database, how to summarize routes at area borders, and how to authenticate OSPF messages. Examples use Cisco IOS and IOS XE with OSPFv2 (RFC 2328); the ideas apply to every vendor.

## Lesson 1: Multi-area OSPF design

Module 25 ran OSPF in a single area, where every router learns the exact shape of the whole network. That is fine for ten routers and painful for two hundred. This lesson explains why large networks are divided into areas, how the areas are connected, and how to decide where the boundaries go. By the end you should be able to sketch a multi-area design for a growing company and read the `O IA` routes it produces.

### Why one big area stops scaling

Imagine a company, Northwind Traders, with a head office and forty branch offices. Every router runs OSPF in one area. Each router keeps a **link-state database (LSDB)**: a complete map of every router and link in the area. From that map it runs the **SPF algorithm** (shortest path first) to build its routing table. Two costs grow with the size of the network. The first is memory: the database holds an entry for every router and every segment, so it grows as the network grows. The second, and usually the bigger problem, is churn. When a branch link flaps, that router floods an update to every router in the area, and every one of them reruns SPF. With a few hundred routers and one unstable link, the whole network spends its processing time recalculating, and routing can become slow to converge.

The fix is to break the map into smaller maps. In OSPF the smaller maps are called **areas**. A router only holds the detailed map of the areas it belongs to, and a change inside one area triggers SPF only for routers in that area.

### The backbone and the area border router

OSPF does not let you connect areas in any shape you like. One area has the special number 0 and is called the **backbone area**. Every other area must attach to area 0, and traffic between two ordinary areas always crosses it. The shape is a hub with spokes: area 0 in the middle, areas 1, 2 and 3 around it.

The router that sits on the edge, with some interfaces in area 0 and others in another area, is the **area border router (ABR)**. In Northwind's network, R2 has one interface in area 0 towards the head office core and another in area 1 towards the northern branches. R2 keeps a separate LSDB for each area it belongs to and runs SPF separately on each.

What does R2 tell area 0 about area 1? Not the detailed map. It sends a list of the prefixes that exist in area 1 together with the cost to reach each one. A router in area 0 therefore knows that `10.1.1.0/24` exists and costs 20 to reach through R2, but it has no idea which routers or links lie behind it. This resembles how a distance vector protocol works, and it is exactly what hides the churn: if a link flaps inside area 1 but the prefix stays reachable, nothing visible changes outside the area.

### How routes look from the other side

A route to a prefix inside your own area appears in the routing table with the code `O`. A route learned from another area appears as `O IA`, for "inter-area". When R3, a router in area 0, looks at its table it sees `O IA 10.1.1.0/24 [110/20]`. The first number, 110, is the administrative distance of OSPF, and 20 is the total cost, which is the cost to the ABR plus the cost the ABR advertised.

Picture what happens when a link fails inside area 1. R2 and the other routers in area 1 recalculate their maps, and R2 may update what it tells area 0. Routers in area 2 run no full SPF for this event, because they only need to know whether a prefix is still reachable, and that usually has not changed.

### Keeping the backbone connected

Area 0 must be **contiguous**: it has to be one connected piece. If a failure or a bad design splits it into two pieces, each piece can still reach its own areas but routes stop flowing between the pieces, because inter-area traffic is only exchanged through area 0. A **virtual link** is an OSPF feature that builds a logical area 0 connection across a transit area. It can join a remote area that has no physical link to area 0, or stitch a split backbone together. It works, but it depends on a non-backbone area staying healthy, and it hides a design problem. Treat a virtual link as a repair to use during a migration, not as part of the plan.

### Choosing where the boundaries go

Areas are a design decision, and the best guide is the addressing plan. If every area uses its own block of addresses, for example `10.1.0.0/16` for area 1 and `10.2.0.0/16` for area 2, each ABR can later advertise that whole block as one route (Lesson 4). If addresses are scattered, the area boundaries cannot be summarized and you get little benefit.

The usual boundaries follow the shape of the organisation: a region, a campus, or a function such as the data centre. There is no magic number of routers per area; it depends on router memory and processing power and on how often links change. Many small and medium networks run happily in one area, and adding areas has a cost: more ABRs, more LSAs, and more places for a misconfiguration. Add areas when the size or the instability of the network demands it, not because the feature exists.

### In practice

An ABR is simply a router with interfaces in more than one area, including area 0. R2's configuration:

```
router ospf 1
 router-id 2.2.2.2
 network 10.0.0.0 0.0.0.255 area 0
 network 10.1.0.0 0.0.255.255 area 1
```

The `network` command matches interface addresses against the address and wildcard mask, and puts every matching interface into the named area. Here the first line puts interfaces in `10.0.0.0/24` into the backbone, and the second puts interfaces anywhere in `10.1.0.0/16` into area 1.

On any router, list the ABRs and ASBRs it knows about, and check which area each interface is in:

```
R3# show ip ospf border-routers
R3# show ip ospf interface brief
```

Routes from other areas show with `O IA`:

```
R3# show ip route ospf
O IA  10.1.1.0/24 [110/20] via 10.0.0.2, 00:03:12, GigabitEthernet0/0
```

Read this as: the prefix is in another area (`IA`), the cost is 20, and the next hop is 10.0.0.2, which is R2 the ABR.

### Common mistakes

- Creating an area with no connection to area 0, then wondering why its routes do not appear elsewhere.
- Assigning addresses without a plan, so no area can be summarized.
- Putting every router in its own area. More areas add ABRs and more places to fail.
- Fixing a broken design with virtual links and leaving them in place for years.

### Key ideas

- Each area has its own LSDB and its own SPF runs, so a change inside an area stays inside it.
- Area 0 is the backbone. Every other area attaches to it through an ABR, and inter-area traffic crosses it.
- An ABR sends other areas prefixes and costs, not the detailed topology. Those routes show as `O IA`.
- Area 0 must be contiguous. A virtual link is a temporary repair.
- Plan areas around the addressing so each can be summarized.

### Key terms

- **ABR**: area border router; connects one or more areas to area 0.
- **Backbone area**: area 0, which all other areas connect to.
- **Inter-area route**: a route learned from another OSPF area, shown as `O IA`.
- **Virtual link**: a logical area 0 connection built across a transit area.

## Lesson 2: LSA types

You have seen that routers in an area share a database and that ABRs pass prefixes between areas. The database is made of **link-state advertisements (LSAs)**, and OSPF defines several types. Each type has a different author, content and reach. This lesson explains what each type carries so you can read the database when a route is missing or looks wrong.

### The two LSAs that describe an area

Inside an area, routers need the full map. Two LSA types draw it. A **type 1 router LSA** is created by every router, once per area it belongs to. It lists the router's links in that area, with the cost of each, and what is on the other end. A **type 2 network LSA** appears on multi-access networks such as Ethernet segments. When several routers share a segment, one of them is elected the **designated router (DR)**, which speaks for the segment. The DR creates the type 2 LSA, which lists every router attached to that segment, so that the segment itself can appear on the map as a node.

Types 1 and 2 are flooded only inside their own area. This is the point of areas: the detailed map never leaves the place it describes. A router in area 1 knows exactly how area 1 is wired, and a router in area 2 knows nothing about it.

### How an ABR describes one area to another

An ABR needs a way to tell area 0 which prefixes exist in area 1. It does this with a **type 3 summary LSA**. For each prefix it knows in one area, the ABR originates a type 3 LSA into the other areas it connects, carrying the prefix, the mask, and the cost from the ABR. A router that receives it adds the cost of reaching the ABR and installs an `O IA` route. The name "summary" is misleading: unless you configure summarization (Lesson 4), the ABR creates one type 3 LSA per prefix, with no reduction.

Type 3 describes a destination but not how to reach routers outside the area. That matters for the next group.

### Routes from outside OSPF

Many networks have routes that OSPF did not learn itself: a static default route to the internet, or routes from another protocol. A router that injects them into OSPF is an **autonomous system boundary router (ASBR)**. It originates a **type 5 external LSA** for each one, and this flood reaches every area except the stub-type areas of Lesson 3.

There is a catch. A router in area 2 receives a type 5 LSA that says "prefix 203.0.113.0/24 is reachable via the ASBR 1.1.1.1", but the ASBR is in area 0 and area 2 has no map of area 0. It needs a way to find the ASBR. That is the **type 4 ASBR summary LSA**: the ABR originates it into other areas, and it says "the ASBR with this router ID is this far away through me". Without it, the external routes cannot be used.

External routes come in two flavours, shown in the table.

| Type | Code | Cost used |
| --- | --- | --- |
| E2 (default) | `O E2` | Only the cost the ASBR gave it; the internal path cost is ignored |
| E1 | `O E1` | The ASBR's cost plus the internal cost to reach the ASBR |

E2 is simple and stable, since the metric never changes with the internal topology. E1 is better when there are several ASBRs offering the same prefix, because the router can prefer the nearer exit.

Redistribution is how most networks learn their default route to the internet, so you will meet type 5 LSAs constantly. The ASBR is often the edge router that holds the static default route, and it advertises it to everyone else with `default-information originate`. The last LSA type in this lesson is the **type 7 NSSA external LSA**. It does the job of type 5 inside a not-so-stubby area (Lesson 3), and the ABR converts it into a type 5 when it leaves the area.

### Seeing the layers in the diagram

The diagram shows each LSA type and how far it travels. Follow type 1 and 2 first: they stop at the area edge. Then follow type 3 across the ABR into the next area, and type 5 spreading through all the areas.

{{visual:ospf-lsa-types-areas}}

Notice what the table of types means for troubleshooting. If a route is missing in area 2, you can ask which layer failed: did the ABR create the type 3 LSA, did the type 4 LSA arrive so the ASBR can be found, or was a type 5 LSA ever originated? Each question points at a different router and a different command. The practical result is this. Inside an area, a router knows the full topology. From other areas it knows only prefixes and costs (type 3) and where the ASBRs are (type 4). From outside the OSPF domain it learns external prefixes (type 5 or 7).

### In practice

Show the whole database, then a single type at a time:

```
R3# show ip ospf database
R3# show ip ospf database router
R3# show ip ospf database network
R3# show ip ospf database summary
R3# show ip ospf database asbr-summary
R3# show ip ospf database external
R3# show ip ospf database nssa-external
```

The output is grouped by area. Each entry shows a Link ID, the `Adv Router` (the router that originated the LSA) and its age. To find out why a route is `O IA`, check `show ip ospf database summary` for the prefix and read the `Adv Router`, which is the ABR that advertised it.

To get external routes into OSPF, an ASBR redistributes them:

```
router ospf 1
 redistribute static subnets
```

The router becomes an ASBR and originates type 5 LSAs. The `subnets` keyword is needed, or IOS redistributes only classful networks. On IOS, a redistributed route starts with metric 20 and type E2 unless you set otherwise.

### Common mistakes

- Expecting type 1 and 2 detail to cross an ABR. It never does.
- Not knowing what a type 3 LSA is, then being unable to read why a route is `O IA`.
- Treating `O E2` costs as if they included the internal path. By default they do not.
- Forgetting that a type 5 LSA is useless in another area without a type 4 LSA to find the ASBR.

### Key ideas

- Types 1 and 2 describe an area's topology and never leave it.
- Type 3 is how an ABR advertises a prefix and cost into another area, producing `O IA` routes.
- Type 5 is an external route from an ASBR; type 4 tells other areas where the ASBR is.
- E2 ignores the internal cost; E1 adds it.
- Type 7 is the NSSA version of type 5.

### Key terms

- **LSA type 3**: an ABR's advertisement of a prefix into another area.
- **ASBR**: autonomous system boundary router; injects external routes into OSPF.
- **E1 / E2**: external route types; E2 ignores the internal cost, E1 adds it.
- **Type 7 LSA**: an external route created inside an NSSA.

## Lesson 3: Stub and NSSA areas

Not every area needs the whole picture. A branch with a single exit to the rest of the network has only one possible answer for any destination it does not know: send it out of the one exit. Stub-type areas use that fact to drop LSAs the branch will never use and shrink its database and routing table. This lesson covers the three variants and how to choose one.

### The problem with small routers in big networks

Suppose Northwind's area 1 is a set of small branch routers with modest memory, and area 0 has an ASBR that redistributes four thousand external routes. Without any special configuration, every one of those routes arrives in area 1 as a type 5 LSA, and each branch router installs them all. The branch routers have a single path out anyway, so that detail is wasted. The fix is to stop external LSAs at the ABR and give the area a default route instead. The branch routers lose nothing they could have used, since every external destination is reached by the same exit, and they gain a smaller database, faster SPF runs and a routing table that fits on one screen. Each variant below removes a little more.

### Stub areas

In a **stub area**, the ABR does not let type 4 or type 5 LSAs in. In their place it sends a default route, `0.0.0.0/0`, into the area as a type 3 LSA. A branch router that gets a packet for an unknown destination sends it to the ABR, which knows where to go. Inter-area routes (type 3) still enter, so the branch router still knows the specific prefixes in area 0 and area 2.

Stub status is advertised in the options field of every Hello packet (the E-bit for stub areas, and the N-bit for NSSAs), and two routers form an adjacency only if their options agree. So **every router in the area must be configured the same way**, or neighbours will not come up. This is the most common stub-area fault.

There are limits. Area 0 can never be a stub, because the backbone has to carry everything. An ASBR cannot be inside a stub area, because external LSAs are not allowed there, and a virtual link cannot cross one.

### Totally stubby areas

A **totally stubby area** is a Cisco extension that goes further and blocks type 3 LSAs as well. The router then knows only its own area's routes and a default route. Its routing table is tiny, and area 0 can change without the branch noticing. The ABR needs `no-summary` added to the stub command. Routers inside the area do not need it, because it only affects what the ABR sends. The trade-off is that a router in a totally stubby area has no specific knowledge of other areas at all. It sends everything it does not own to the ABR, which is fine with a single exit and wrong if the area has two ABRs and you want traffic to pick the nearer one by cost.

### Not-so-stubby areas

What if the branch has its own internet connection, so one of its routers needs to redistribute a route? A stub area forbids that. A **not-so-stubby area (NSSA)** allows it. It blocks type 5 LSAs from entering, like a stub, but permits an ASBR inside. The ASBR's routes are originated as type 7 LSAs, which flood through the NSSA, and the ABR converts them to type 5 when they leave to the rest of OSPF. Routers inside see these as `O N1` or `O N2`.

The standard for NSSAs, RFC 3101, says an NSSA border router originates a default route into the area: a type 3 LSA when summary routes are not imported (the `no-summary` case, a totally stubby NSSA), and a type 7 LSA otherwise. On Cisco IOS you ask for the type 7 default on the ABR with `default-information-originate`, and `no-summary` brings a default with it. Check on your router that a default arrives before you rely on it.

| Area type | Type 3 allowed | Type 5 allowed | ASBR inside | Default route from ABR |
| --- | --- | --- | --- | --- |
| Normal | Yes | Yes | Yes | No |
| Stub | Yes | No | No | Yes |
| Totally stubby | No (except default) | No | No | Yes |
| NSSA | Yes | No (type 7 instead) | Yes | Type 7 default on Cisco only if requested; type 3 with `no-summary` |

### Choosing between them

Use a stub or totally stubby area for a leaf network with one or two exits and no local redistribution. Use an NSSA when the same small network must inject routes of its own. Avoid stub areas where routers must choose between several exits using external route detail, because a default route hides that information. Ask one question before you decide: does any router in this area need to know about a specific external or inter-area prefix to make a good choice? If the answer is no, a stub-type area saves memory, shortens SPF runs and keeps the routing table readable. If it is yes, leave the area normal.

### In practice

Make area 1 a stub. This command goes on the ABR and on every router inside area 1:

```
router ospf 1
 area 1 stub
```

Make it totally stubby by adding `no-summary` on the ABR only:

```
router ospf 1
 area 1 stub no-summary
```

Make area 2 an NSSA, and have the ABR send a default route into it. Again, every router in the area needs the `nssa` keyword:

```
router ospf 1
 area 2 nssa default-information-originate
```

Check the result on a router inside the area. A default route learned from the ABR appears as `O*IA`:

```
R5# show ip route ospf
O*IA  0.0.0.0/0 [110/2] via 10.1.0.1, 00:00:41, GigabitEthernet0/0
R5# show ip ospf
```

`show ip ospf` lists the type of each area the router is in.

### Common mistakes

- Setting stub on only some of the routers in an area. The mismatch stops adjacencies.
- Trying to make area 0 a stub.
- Making an area a stub when it contains a router that redistributes routes. Use an NSSA instead.
- Expecting a type 7 default route in an NSSA on Cisco IOS without asking for one with `default-information-originate`.

### Key ideas

- Stub areas replace external LSAs with a default route to shrink the database.
- Totally stubby areas also block inter-area routes; `no-summary` on the ABR does this.
- An NSSA allows a local ASBR by carrying its routes as type 7 LSAs, which the ABR converts to type 5.
- Area type is part of the Hello, so all routers in the area must agree.
- Area 0 is never a stub.

### Key terms

- **Stub area**: an area that blocks external LSAs and uses a default route instead.
- **Totally stubby area**: a stub area that also blocks inter-area routes.
- **NSSA**: an area that blocks type 5 LSAs but lets an internal ASBR send type 7 LSAs.
- **no-summary**: the keyword that stops type 3 LSAs entering a stub area or NSSA.

## Lesson 4: Route summarization in OSPF

Areas keep detail out of the routers' maps, but by default the ABR still advertises every prefix from an area into the next one. A network with 500 branch prefixes still gets 500 type 3 LSAs in the backbone. Summarization fixes this: replace many specific routes with one that covers them all. The result is smaller routing tables and a network that stays calm when something small changes.

### What summarization does

Consider area 1 with four networks: `10.1.0.0/24`, `10.1.1.0/24`, `10.1.2.0/24` and `10.1.3.0/24`. Without summarization, the ABR R2 advertises four type 3 LSAs into area 0. With summarization it advertises one, `10.1.0.0/22`, which covers all four. Routers in area 0 need one route instead of four. Multiply that by a network with dozens of areas and the difference between a backbone with thousands of type 3 LSAs and one with a few dozen becomes clear.

The bigger benefit is stability. Suppose `10.1.2.0/24` flaps up and down. With no summary, R2 withdraws and re-advertises a type 3 LSA each time and every router in area 0 and beyond processes it. With the summary, the summary stays advertised as long as at least one component route is reachable, so the instability stays inside area 1. Only the routers in area 1 notice the flap and rerun SPF. Everyone else sees a stable route, which is why summarization is as much about reliability as about table size.

### Where OSPF can summarize

OSPF is different from protocols such as EIGRP: it can summarize only at area borders. Inter-area routes are summarized on the **ABR**, with the `area range` command. External routes are summarized on the **ASBR**, with `summary-address`. A router in the middle of an area cannot summarize anything, because everything in an area must see identical LSAs. Nothing is summarized unless you configure it. The reason for the restriction is how link-state works: all routers in an area hold the same database, so there is nowhere inside the area to hide detail. The border is the only place where one area's map turns into a list of prefixes for another, so that is where you can choose to turn many prefixes into one.

### Making the numbers work

A summary is only clean when the addresses were planned for it. Four contiguous `/24` networks starting on the right boundary combine into a `/22`, as you saw when you learned subnetting. `10.1.0.0/22` covers `10.1.0.0` to `10.1.3.255`, and `10.1.1.0/24` through `10.1.3.0/24` all fall inside. By contrast, networks scattered around `10.1.0.0` and `10.1.9.0` can only be covered by something so large that it includes addresses that do not belong to the area.

That second case is dangerous. If the summary includes address space that lives in a different area, the summary draws traffic for those addresses towards the wrong ABR, and it may be dropped. Make the summary match what the area owns, no more. A good habit is to write down the address block of each area in the design document before configuring anything, then derive the `area range` lines from that list. If a new subnet appears that does not fit inside its area's block, you will notice at once instead of months later.

The router that creates a summary also installs a **discard route**: a route for the summary prefix pointing to `Null0`, with administrative distance 110. If a packet arrives for an address inside the summary that has no more specific route, such as part of the block that is not yet in use, the discard route drops it. Without that route the packet could follow a default route and bounce back and forth between routers. Think of it as the router saying: I promised the rest of the network that I can deliver this whole block, so anything in it that I cannot place specifically goes nowhere instead of somewhere wrong.

### How the cost of a summary is chosen

An ABR advertising a summary must give it a cost. The standard behaviour (RFC 2328) is to use the largest cost among the more specific routes. This only matters when you have several ABRs advertising the same block and want to predict which one traffic prefers. If two ABRs both summarize area 1, the one whose most distant component is cheaper wins, which may not be the ABR that is closest to the specific destination. Check the summary's cost in the routing table of a router in area 0 before you rely on a particular path.

### In practice

Summarize area 1's routes into area 0 on the ABR:

```
router ospf 1
 area 1 range 10.1.0.0 255.255.252.0
```

The area number is the area the routes come from, not where they are going. Summarize external routes on the ASBR that redistributes them:

```
router ospf 1
 summary-address 172.16.0.0 255.255.0.0
```

Verify. In another area, the specific routes should be gone and the summary should be there:

```
R3# show ip route ospf
O IA  10.1.0.0/22 [110/21] via 10.0.0.2, 00:02:10, GigabitEthernet0/0
R2# show ip route 10.1.0.0
```

On the ABR, look for a route to the summary through `Null0`. That is the discard route.

### Common mistakes

- Configuring `area range` on a router that is not an ABR, or `summary-address` on one that is not an ASBR. Summarization only happens on those routers.
- Choosing a summary that is too large and covers networks that live in other areas.
- Using `area range` on the wrong area number. The area in the command is the area the routes come from.
- Not planning addresses, then finding that no clean summary exists.

### Key ideas

- Summarization replaces many routes with one, shrinking tables and hiding flapping links.
- OSPF summarizes only at area borders: `area range` on an ABR, `summary-address` on an ASBR.
- The summary must match the address block the area really owns.
- The router adds a discard route to `Null0` for the summary.
- It requires an addressing plan made in advance.

### Key terms

- **Summarization**: advertising one route in place of several more specific ones.
- **`area range`**: the command to summarize inter-area routes on an ABR.
- **`summary-address`**: the command to summarize external routes on an ASBR.
- **Discard route**: a route to `Null0` that the router adds for a summary.

## Lesson 5: OSPF authentication

OSPF routers accept routing information from any device that sends valid OSPF packets on a link. On a switch port in a meeting room, that is a risk: a laptop running routing software could become a neighbour and inject bad routes, redirecting traffic. Authentication lets a router prove it is allowed to take part. This lesson covers the methods, what each does and does not protect, and how to set it up.

### The risk it addresses

Without authentication, a rogue or misconfigured device on a link can form an adjacency and flood false LSAs. The result could be a black hole, where traffic disappears, or traffic redirected through the attacker's machine. Authentication does not hide your routes. It makes sure that OSPF packets come from a router that knows a shared secret. The problem is not only malicious: a lab router wired into a production switch with a different area or router ID can also disturb the network, and authentication stops that device from joining by accident. Switch ports in public places, shared offices and links to a service provider's equipment are where this matters most.

### The three authentication types

OSPFv2 defines three types, numbered in the packet header.

| Type | Name | Behaviour |
| --- | --- | --- |
| 0 | None | No check. The default. |
| 1 | Simple password | A password sent in clear text in every packet |
| 2 | Cryptographic | A digest calculated from a shared key is attached to each packet |

A simple password protects against accidents only. Anyone who captures a packet can read the password, so it will stop a technician plugging in a router with the wrong settings, not an attacker. It is configured per interface with `ip ospf authentication-key`, and you will meet it on older networks. Replace it with cryptographic authentication where you can.

Cryptographic authentication does it properly. The sender calculates a message digest over the packet using a shared key, and attaches it. The receiver does the same calculation and compares. The key itself is never sent. The original method in RFC 2328 uses **MD5**. RFC 5709 added **HMAC-SHA** algorithms (HMAC-SHA-1, -256, -384 and -512), because of published concerns about the strength of MD5, and modern IOS XE supports them with key chains. The packet also carries a sequence number that rises, so a captured packet cannot be replayed. On IOS XE the key chain method is the one that supports HMAC-SHA, while the older `ip ospf message-digest-key` command supports MD5 only.

### What both sides must agree on

For two neighbours to form an adjacency, they must use the same authentication type, the same key ID and the same key. If they differ, each side drops the other's packets, and the neighbour never reaches `FULL`. Authentication can be configured on an interface or for the whole area. An interface setting overrides the area setting, which lets one link differ from the rest. A typical use is a mixed network where most links use a key chain and one link to an old router is left on MD5 until it is replaced. When an adjacency refuses to form, authentication is one of the first things to rule out, along with area ID, timers, subnet and MTU, because its failure looks the same as the others: the neighbour appears in INIT or never appears.

### What authentication does not do

It does not encrypt. The routing information is still visible to anyone who captures the traffic, and the digest only proves where the packet came from and that nobody changed it. OSPFv3, the IPv6 version, originally relied on IPsec alone (RFC 4552 describes using the AH and ESP headers), and RFC 7166 added an authentication trailer as an alternative. Use the strongest method your devices support and keep keys out of shared documents. Remember also that a key in the running configuration is visible to anyone who can read it, so restrict who can log in to the router and consider the `service password-encryption` setting, which only obscures type 7 passwords and is not strong protection.

### Changing keys safely

Changing a key on every router at once is hard, because the two ends of a link have to change together or the adjacency drops. A **key chain** helps. On IOS XE, once an interface uses a key chain, MD5 keys set with `ip ospf message-digest-key` on it are ignored. It holds several keys, each with its own start and end times, so both keys are valid during an overlap and the network moves from the old key to the new one without an outage. The routine is to add the new key to every router with a start time shortly in the future and an overlap with the old key, wait until it takes effect, check that every neighbour is still `FULL`, then remove the old key. This needs accurate clocks on the routers, so check NTP first.

### In practice

MD5 on one interface:

```
interface GigabitEthernet0/0
 ip ospf authentication message-digest
 ip ospf message-digest-key 1 md5 Str0ngK3y!
```

The first line turns cryptographic authentication on for this interface, and the second sets key ID 1 and the key. Both ends of the link need the same two lines.

Turn on cryptographic authentication for a whole area, then supply the key on each interface:

```
router ospf 1
 area 0 authentication message-digest
```

On recent IOS XE versions, a key chain can use an HMAC-SHA algorithm:

```
key chain OSPFKEYS
 key 1
  key-string Str0ngK3y!
  cryptographic-algorithm hmac-sha-256
interface GigabitEthernet0/0
 ip ospf authentication key-chain OSPFKEYS
```

Check what is configured and watch for failures:

```
R1# show ip ospf interface GigabitEthernet0/0
R1# debug ip ospf adj
```

A mismatch is reported as an authentication failure, and the neighbour stays out of `FULL`. Turn the debug off with `undebug all` when done.

### Common mistakes

- Using a simple password and thinking it is protected.
- Setting authentication on one end of a link only. Both ends must match.
- Enabling it for an area but missing one router or interface, which then cannot form an adjacency.
- Changing keys on every router at once with no plan. A key chain with overlapping lifetimes lets the network move to a new key without an outage.

### Key ideas

- Without authentication, any device speaking OSPF on a link can become a neighbour.
- A simple password is sent in clear text and only prevents accidents.
- Cryptographic authentication sends a digest, not the key. HMAC-SHA is stronger than MD5.
- Both ends must match in type, key ID and key.
- Authentication proves who sent a packet. It does not encrypt.

### Key terms

- **Authentication**: proving that a router is allowed to take part in OSPF.
- **MD5**: a message-digest method used by classic OSPF authentication.
- **HMAC-SHA**: a stronger keyed hash defined for OSPFv2 in RFC 5709.
- **Key chain**: a list of keys on a router that can be used to authenticate and rotated over time.
