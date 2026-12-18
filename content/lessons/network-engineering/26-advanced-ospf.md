# Module 26: Advanced OSPF

A single OSPF area works well for a small network. As the network grows, every router holds every link in one database and every change makes every router recalculate. This module covers how to split OSPF into areas, which LSA types carry which information, how stub and NSSA areas shrink the database, how to summarize routes at area borders, and how to authenticate OSPF messages. Examples use Cisco IOS and IOS XE with OSPFv2 (RFC 2328); the ideas apply to every vendor.

## Lesson 1: Multi-area OSPF design

Module 25 used a single area. Multi-area OSPF splits one large network into several smaller ones so that each router has less to store and less to recompute.

### Key ideas
- Every router in an area has an identical LSDB, and the SPF calculation runs on that database. A link going up or down inside an area makes every router in that area run SPF. Other areas do not rerun SPF for it.
- **Area 0**, the backbone, is the centre. Every other area must connect to it through an **area border router (ABR)**. Traffic between two non-backbone areas always passes through area 0.
- An ABR keeps one LSDB for each area it belongs to. It does not forward the detailed topology of one area into another. It tells the other area which prefixes are reachable and at what cost, much like a distance vector protocol would.
- Routes learned from another area are called **inter-area routes**. They show as `O IA` in the routing table. Routes inside your own area show as `O`.
- Area 0 must be **contiguous**. If it is split into pieces, the pieces cannot exchange routes. A **virtual link** can join a disconnected area or backbone piece across a transit area, but treat it as a temporary repair, not a design.
- Good area design follows the addressing plan. If each area uses its own block of addresses (for example `10.1.0.0/16` for area 1 and `10.2.0.0/16` for area 2), the ABR can summarize that block as one route. Random addressing makes this impossible.
- Common boundaries are geography (a campus or a region) or function (data centre, branch offices). There is no fixed rule for how many routers belong in an area; it depends on the platform and how often the network changes. Small and medium networks often run happily in one area.

### In practice
- An ABR has interfaces in area 0 and at least one other area:

```
router ospf 1
 router-id 1.1.1.1
 network 10.0.0.0 0.0.0.255 area 0
 network 10.1.0.0 0.0.255.255 area 1
```

- On any router, list the ABRs and ASBRs it knows about, and the areas each interface belongs to:

```
R3# show ip ospf border-routers
R3# show ip ospf interface brief
```

- Routes from other areas show with `O IA`:

```
R3# show ip route ospf
O IA  10.1.1.0/24 [110/20] via 10.0.0.1, 00:03:12, GigabitEthernet0/0
```

### Common mistakes
- Creating an area with no connection to area 0, then wondering why its routes do not appear elsewhere.
- Assigning addresses without a plan, so no area can be summarized.
- Putting every router in its own area. More areas add ABRs and more places to fail.
- Fixing a broken design with virtual links and leaving them in place for years.

### Key terms
- **ABR**: area border router; connects one or more areas to area 0.
- **Backbone area**: area 0, which all other areas connect to.
- **Inter-area route**: a route learned from another OSPF area, shown as `O IA`.
- **Virtual link**: a logical area 0 connection built across a transit area.

## Lesson 2: LSA types

The LSDB is built from LSAs, and each type has a different job and a different reach. Reading the database is a core troubleshooting skill.

{{visual:ospf-lsa-types-areas}}

### Key ideas
- **Type 1, router LSA**: every router creates one for each area it is in. It lists the router's links and their costs. It stays inside its area.
- **Type 2, network LSA**: created by the designated router on a broadcast network. It lists the routers attached to that segment. It stays inside its area.
- **Type 3, summary LSA**: created by an ABR. It advertises a prefix from one area into another, with a cost. This is what produces `O IA` routes. Despite the name, it is not necessarily summarized.
- **Type 4, ASBR summary LSA**: created by an ABR. It tells other areas how to reach an ASBR.
- **Type 5, external LSA**: created by an ASBR for a route that came from outside OSPF (static, another protocol, a default route). It floods through every area except stub-type areas. It shows as `O E2` by default, or `O E1`.
- **Type 7, NSSA external LSA**: the same job as type 5, but used inside a not-so-stubby area. The ABR converts it to type 5 when it leaves the area.
- **E2** external routes (the default) keep the cost the ASBR gave them, so the path cost inside OSPF is ignored. **E1** routes add the internal cost to reach the ASBR, which gives a better comparison when there are several exits.
- Within an area, routers learn the full topology (types 1 and 2). From other areas, they learn only prefixes and costs (type 3) and where the ASBR is (type 4).

### In practice
- Show the whole database, then a single type:

```
R3# show ip ospf database
R3# show ip ospf database router
R3# show ip ospf database network
R3# show ip ospf database summary
R3# show ip ospf database asbr-summary
R3# show ip ospf database external
R3# show ip ospf database nssa-external
```

- The output is grouped by area. Router and network LSAs are listed per area; summary and external LSAs show where a prefix came from. The `Adv Router` column shows which router originated each LSA.
- To get external routes into OSPF, an ASBR redistributes them:

```
router ospf 1
 redistribute static subnets
```

The router becomes an ASBR and creates type 5 LSAs. Without `subnets`, IOS redistributes only classful networks.

### Common mistakes
- Expecting type 1 and 2 detail to cross an ABR. It never does.
- Not knowing what a type 3 LSA is, then being unable to read why a route is `O IA`.
- Treating `O E2` costs as if they included the internal path. By default they do not.
- Forgetting that a type 5 LSA is useless in another area without a type 4 LSA to find the ASBR.

### Key terms
- **LSA type 3**: an ABR's advertisement of a prefix into another area.
- **ASBR**: autonomous system boundary router; injects external routes into OSPF.
- **E1 / E2**: external route types; E2 ignores the internal cost, E1 adds it.
- **Type 7 LSA**: an external route created inside an NSSA.

## Lesson 3: Stub and NSSA areas

A branch area with one exit does not need to know every external route. Stub-type areas drop the extra LSAs and replace them with a default route.

### Key ideas
- A **stub area** blocks type 4 and type 5 LSAs. The ABR sends a default route (`0.0.0.0/0`) into the area as a type 3 LSA, and routers use it for anything not known.
- A **totally stubby area** is a Cisco feature that also blocks type 3 LSAs, so the area learns only its own routes and a default. The `no-summary` keyword on the ABR turns a stub into a totally stubby area.
- A **not-so-stubby area (NSSA)** blocks type 5 LSAs but allows an ASBR inside the area. The ASBR's routes are carried as type 7 LSAs, and the ABR converts them to type 5 for the rest of OSPF. The routes show as `O N1` or `O N2` inside the area.
- An NSSA does not automatically get a default route. Add `default-information-originate` on the ABR, or use `no-summary` to make a totally stubby NSSA.
- Stub status is announced in the Hello packet. **Every router in the area must be configured the same**, or the neighbours will not form.
- Area 0 cannot be a stub. A stub area cannot contain an ASBR, and a virtual link cannot cross it.
- A stub area is a good fit for a small branch or a leaf network with one or two exits. A stub area is a poor fit where routers need to choose between several exits using external route detail.

### In practice
- Make area 1 a stub. This command goes on the ABR and on every router inside area 1:

```
router ospf 1
 area 1 stub
```

- Make it totally stubby by adding `no-summary` on the ABR only:

```
router ospf 1
 area 1 stub no-summary
```

- Make area 2 an NSSA, and have the ABR send a default route into it:

```
router ospf 1
 area 2 nssa default-information-originate
```

- Check the result on a router inside the area. A default route learned from the ABR appears as `O*IA`:

```
R5# show ip route ospf
O*IA  0.0.0.0/0 [110/2] via 10.1.0.1, 00:00:41, GigabitEthernet0/0
R5# show ip ospf
```

`show ip ospf` lists the area type.

### Common mistakes
- Setting stub on only some of the routers in an area. The mismatch stops adjacencies.
- Trying to make area 0 a stub.
- Making an area a stub when it contains a router that redistributes routes. Use an NSSA instead.
- Expecting a default route in an NSSA without asking for one.

### Key terms
- **Stub area**: an area that blocks external LSAs and uses a default route instead.
- **Totally stubby area**: a stub area that also blocks inter-area routes.
- **NSSA**: an area that blocks type 5 LSAs but lets an internal ASBR send type 7 LSAs.
- **no-summary**: the keyword that stops type 3 LSAs entering a stub area or NSSA.

## Lesson 4: Route summarization in OSPF

Summarization replaces many specific routes with one. It makes routing tables smaller and hides changes from the rest of the network.

### Key ideas
- OSPF can summarize only at area borders. **Inter-area summarization** is done on the ABR. **External summarization** is done on the ASBR.
- Without summarization, an ABR creates one type 3 LSA for every prefix in the area. A link that flaps inside the area causes a type 3 LSA to change in every other area.
- With a summary, a single type 3 LSA covers the whole block. Instability inside the area stays hidden because the summary stays up while at least one more-specific route is reachable.
- Summaries only work well if the addresses are planned. Four contiguous `/24` networks (`10.1.0.0/24` to `10.1.3.0/24`) can become one `10.1.0.0/22`. The block must start on the right boundary, as in Module 6.
- When an ABR creates a summary, IOS also installs a **discard route** for the summary to `Null0`, with administrative distance 110. This prevents traffic for missing parts of the block from looping.
- Summarizing a block that includes addresses that are not in that area can send traffic to the wrong place. Make the summary match what the area actually owns.
- OSPF does not summarize automatically. Without configuration, nothing is summarized.

### In practice
- Summarize area 1's routes into area 0 on the ABR:

```
router ospf 1
 area 1 range 10.1.0.0 255.255.252.0
```

- Summarize external routes on the ASBR that redistributes them:

```
router ospf 1
 summary-address 172.16.0.0 255.255.0.0
```

- Verify. In another area, the specific routes should be gone and the summary should be there:

```
R3# show ip route ospf
O IA  10.1.0.0/22 [110/21] via 10.0.0.1, 00:02:10, GigabitEthernet0/0
R1# show ip route 10.1.0.0
```

On the ABR, look for a route to the summary through `Null0`.

### Common mistakes
- Configuring `area range` on a router that is not an ABR, or `summary-address` on one that is not an ASBR. Summarization only happens on those routers.
- Choosing a summary that is too large and covers networks that live in other areas.
- Using `area range` on the wrong area number. The area in the command is the area the routes come from.
- Not planning addresses, then finding that no clean summary exists.

### Key terms
- **Summarization**: advertising one route in place of several more specific ones.
- **`area range`**: the command to summarize inter-area routes on an ABR.
- **`summary-address`**: the command to summarize external routes on an ASBR.
- **Discard route**: a route to `Null0` that the router adds for a summary.

## Lesson 5: OSPF authentication

By default, any device that sends valid OSPF packets to a link can become a neighbour and inject routes. Authentication makes a router prove it is allowed to take part.

### Key ideas
- OSPFv2 defines three authentication types: **none** (type 0), **simple password** (type 1) and **cryptographic** (type 2).
- A simple password is sent as clear text in every OSPF packet. Anyone who can capture traffic can read it, so it only guards against mistakes, such as plugging in a router with the wrong settings.
- **Cryptographic authentication** adds a message digest to each packet, calculated from a shared key. The key itself is never sent. The original RFC 2328 method uses **MD5**. RFC 5709 added HMAC-SHA authentication, which is stronger, and modern IOS supports it with key chains.
- Both neighbours must use the same type, key ID and key. If they differ, packets are dropped and no adjacency forms.
- Authentication can be turned on per interface, or for a whole area. An interface setting overrides the area setting.
- Authentication protects the OSPF process from untrusted neighbours. It does not encrypt the routing data. OSPFv3 does not have this built in, and relies on IPsec (RFC 4552) or on an authentication trailer (RFC 7166).
- Use the strongest method your devices support, and keep keys out of shared documents.

### In practice
- MD5 on one interface:

```
interface GigabitEthernet0/0
 ip ospf authentication message-digest
 ip ospf message-digest-key 1 md5 Str0ngK3y!
```

- Turn on cryptographic authentication for a whole area, then supply the key on each interface:

```
router ospf 1
 area 0 authentication message-digest
```

- On recent IOS XE versions, a key chain can use an HMAC-SHA algorithm:

```
key chain OSPFKEYS
 key 1
  key-string Str0ngK3y!
  cryptographic-algorithm hmac-sha-256
interface GigabitEthernet0/0
 ip ospf authentication key-chain OSPFKEYS
```

- Check what is configured and watch for failures:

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

### Key terms
- **Authentication**: proving that a router is allowed to take part in OSPF.
- **MD5**: a message-digest method used by classic OSPF authentication.
- **HMAC-SHA**: a stronger keyed hash defined for OSPFv2 in RFC 5709.
- **Key chain**: a list of keys on a router that can be used to authenticate and rotated over time.
