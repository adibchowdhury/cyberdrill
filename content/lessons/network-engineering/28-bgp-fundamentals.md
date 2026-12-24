# Module 28: BGP Fundamentals

OSPF and the other interior protocols you have met run inside one organization. The internet is thousands of separately run networks, and they use one protocol to tell each other which addresses they can reach: the Border Gateway Protocol, BGP (version 4, RFC 4271). This module covers what BGP is for, how autonomous systems are identified, the difference between eBGP and iBGP, the path attributes that drive route selection, how to influence traffic in each direction, and how to troubleshoot a BGP session. Examples use Cisco IOS and IOS XE syntax with documentation addresses (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`) and documentation AS numbers (`64496` to `64511`). The ideas apply to every vendor.

## Lesson 1: What BGP is for

Sooner or later a growing company wants a second internet connection, so that one cable cut or one provider outage does not take the whole business offline. The moment it does, a question appears that OSPF and static routes cannot answer: how do the rest of the internet's routers learn that your addresses can now be reached through two different providers, and how do you choose which provider carries what? BGP is the protocol built for that job. By the end of this lesson you should be able to explain what BGP does that an interior protocol does not, describe how two BGP routers talk, and judge whether a network needs it at all.

Throughout this module we follow one example company, Northwind Logistics. Northwind owns the address block `198.51.100.0/24`, runs an edge router called R1, and buys internet service from two providers: ISP A and ISP B.

### Why an interior protocol is not enough

Protocols such as OSPF, which you met in module 25, are called **interior gateway protocols**, or **IGPs**. They work inside one **administrative domain**, meaning one organization that owns every router and can configure them all. Every router in an OSPF area shares the same map and agrees on one measure of distance, the cost. That works because one team controls all the routers and they all want the same thing: the fastest path.

Now stretch that idea across the internet. The routers belong to thousands of different companies, universities and providers. They do not trust each other's configuration. They do not share one idea of "best", because every network has its own business reasons: one provider is cheaper, another is a competitor, a third has a contract limit. No single owner could tell all those routers what to do, and a link-state protocol that floods every detail of every network everywhere would never scale. The internet needs a protocol that exchanges only the essential fact, "I can reach these addresses, and here is the route", and lets each network decide for itself what to accept and what to pass on.

That protocol is the **exterior gateway protocol** in use today, BGP. Where an IGP chooses mostly by cost, BGP chooses mostly by **policy**: rules a network's owner writes, such as "prefer provider A unless it is down" or "never send our traffic through that network".

### How two BGP routers talk

An IGP such as OSPF finds its neighbors automatically by sending hello messages on every link. BGP does not. You configure each **peer**, the other router you want to exchange routes with, by its IP address, and the other router's owner configures yours. If either side is missing, nothing happens. This is deliberate: BGP crosses organizational boundaries, and you do not want a stranger's router joining your routing just because it is plugged in.

Once both ends are configured, the two routers open a TCP connection on port 179. Because TCP already handles retransmission and ordering, BGP does not need its own reliability machinery. The two routers then exchange four kinds of message:

| Message | Purpose |
| --- | --- |
| OPEN | Starts the session. Each side states its AS number, its router ID (a 32-bit identifier for the router, explained in the next lesson) and a proposed hold time. |
| UPDATE | Advertises new routes or withdraws old ones. This is the message that carries your routing information. |
| KEEPALIVE | A tiny message that says "I am still here", sent regularly when there is nothing else to say. |
| NOTIFICATION | Reports an error and closes the session. |

After the OPEN messages are accepted, the routers send each other their full set of routes once. From then on they send only changes: a new route, a changed route, or a withdrawal. If a router hears nothing, not even a KEEPALIVE, for the length of the **hold time**, it decides the peer is gone, tears the session down and removes every route that came from that peer. On Cisco routers the default hold time is 180 seconds and keepalives go out every 60 seconds.

### Path vector: a route that remembers where it has been

OSPF routers know the whole map, so they can detect loops themselves. BGP routers do not see other networks' internals. Instead, each route carries a list of the networks it has passed through. This style is called **path vector**. A route to `192.0.2.0/24` that reached Northwind through ISP A might arrive carrying the path `64496 64510`, meaning "this passed through network 64496, and began in network 64510". The numbers identify networks; the next lesson explains them.

That list does two jobs. If a router sees its own network in the list, the route has looped back and it ignores it. And when a router hears the same destination from two peers, it can compare the lists, with a shorter list usually meaning fewer networks in between. The list is the beginning of BGP's route choice, which lesson 4 and lesson 7 build on.

### When you need BGP and when you do not

BGP changes slowly on purpose. It carries a very large number of routes, so it is built to be stable rather than fast, and it takes noticeably longer than OSPF to settle after a change. That makes it the wrong tool for finding the quickest path through a campus. It belongs at the **internet edge**, where your network meets providers, and sometimes on a large private WAN that joins big sites or data centres.

Most small networks never need it. With one provider, a **static default route** that points at the provider is simpler and just as correct: there is only one way out, so there is nothing to choose. You need BGP when you have more than one provider and want your own address block announced through both, or when you must exchange routes with a provider or partner under agreed policy. Northwind crosses that line the day ISP B is added: both providers must announce `198.51.100.0/24`, and Northwind wants a say in which one carries its traffic.

### In practice

A router that runs BGP keeps a separate BGP table beside the routing table. Look at the sessions first, then the table:

```
R1# show ip bgp summary
R1# show ip bgp
```

BGP hands its best route for each prefix to the routing table, which also holds OSPF, connected and static routes. The routing table then picks between sources by administrative distance, as you saw in module 22. A route the router learned over BGP from a provider is marked `B`:

```
R1# show ip route bgp
B     192.0.2.0/24 [20/0] via 203.0.113.2, 00:05:41
```

The `20` is the administrative distance of an external BGP route, and `203.0.113.2` is ISP A's router, the next hop.

### Common mistakes

- Using BGP where a static default route would do. More moving parts means more to break.
- Expecting BGP to find the lowest-latency path. It follows policy and attribute rules, not speed.
- Expecting a neighbor to appear on its own. If you do not configure both ends, no session starts.
- Treating BGP like OSPF and expecting changes to propagate within seconds.

### Key ideas

- IGPs such as OSPF work inside one administrative domain and choose mostly by cost. BGP is the exterior gateway protocol: it connects domains and chooses mostly by policy.
- BGP is a path vector protocol. Each route carries the list of networks it crossed, which lets a router detect loops and compare paths.
- Peers are configured by hand at both ends and talk over TCP port 179. After the first full exchange, only changes are sent.
- The four messages are OPEN, UPDATE, KEEPALIVE and NOTIFICATION.
- BGP is slow and stable by design. Use it at the internet edge or for large private WANs; a single provider is usually better served by a static default route.
- You need BGP for more than one provider with your own address block, or for policy exchange with a provider or partner.

### Key terms

- **BGP**: the Border Gateway Protocol, which exchanges reachability between autonomous systems.
- **IGP**: interior gateway protocol, such as OSPF, used inside one domain.
- **Path vector**: a routing method where each route carries the list of networks it crossed.
- **Peer (neighbor)**: a router you have configured to form a BGP session with.
- **Hold time**: how long a router waits without hearing from a peer before declaring the session dead.

## Lesson 2: Autonomous systems

The last lesson said a BGP route carries a list of networks it has crossed. This lesson explains what those networks are and how they are named. By the end you should be able to say what an autonomous system is, read an AS path, explain how BGP uses it to avoid loops, and start a BGP process on a router.

### What an autonomous system is

Picture the internet as a collection of separately run networks: Northwind's, ISP A's, ISP B's, a university's, a cloud provider's. BGP needs a name for "one of those networks", and the name is **autonomous system**, or **AS**. An autonomous system is a set of routers and networks under one administration that presents a single, consistent routing policy to the outside world. Internet service providers, large companies, universities and cloud platforms each run one or more.

The key word is policy, not size. A two-router company with a connection to two providers can be its own autonomous system, while a hundred-site corporation with one provider might not need to be, because it follows the provider's policy. Two routers in the same office share an AS only if they are managed together and follow one policy.

### Autonomous system numbers

Each AS is identified by an **autonomous system number**, the **ASN**. Originally ASNs were 16-bit numbers, from 1 to 65535. There are too few of those for today's internet, so RFC 6793 extended them to 32 bits. A 32-bit number is usually written as one plain number, but some documentation uses the **asdot** form with a dot, such as `1.10`, which means 1 × 65536 + 10 = 65546.

Public ASNs are handed out by the five regional internet registries, the same organizations that allocate public IP address blocks. You request one when you need to connect to several providers and be visible as a separate network. Some ranges are held back for special use:

| Range | Meaning | Defined in |
| --- | --- | --- |
| `64496` to `64511` | Documentation and examples (also `65536` to `65551`) | RFC 5398 |
| `64512` to `65534` | Private use (16-bit) | RFC 6996 |
| `4200000000` to `4294967294` | Private use (32-bit) | RFC 6996 |

A **private ASN** is for use inside a private network, or between a customer and a single provider that replaces it before announcing to the internet. It must never appear on the public internet. Because this module is about learning, its examples use documentation ASNs, which cannot clash with a real network: Northwind is `64500`, ISP A is `64496`, ISP B is `64497`, and a distant network that owns the example prefix `192.0.2.0/24` is `64510`.

### Reading the AS path

Every BGP route carries an attribute called **AS_PATH**, the ordered list of ASNs the route has passed through. The rule for building it is simple: a router adds its own ASN to the front of the list when it passes the route to an **external** peer, a peer in a different AS. So the list always reads from the most recent network back to the origin.

Follow `192.0.2.0/24` across the example. AS `64510` owns the block and announces it to ISP A with the path `64510`. When ISP A passes the route on to Northwind, it puts its own number on the front, so R1 receives the path `64496 64510`. If Northwind had a customer behind it, R1 would add `64500` when passing the route on, and the customer would see `64500 64496 64510`.

Now look the other way. A router, R9, in a distant network that is a customer of ISP A, sees Northwind's own block with the path below. The `show ip bgp` command with a prefix prints one entry per known path:

```
R9# show ip bgp 198.51.100.0/24
BGP routing table entry for 198.51.100.0/24
  64496 64500
    203.0.113.2 from 203.0.113.2 (192.0.2.1)
```

The line `64496 64500` says: the route was originated by `64500`, and the last network to hand it over was `64496`. The number of entries is the **path length**, and when two routes to the same destination are otherwise equal, the shorter one is preferred.

### How the AS path prevents loops

Because each router adds its number as the route leaves its AS, a route that returns to a network it has already crossed carries that network's number. The rule is: a BGP router rejects any route whose AS_PATH already contains its own ASN. Imagine R1 advertises `198.51.100.0/24` to ISP A with path `64500`. If the route somehow wandered through ISP B and back to Northwind, the path would be something like `64497 64496 64500`, and R1 would see `64500` in it and discard it.

This is how BGP stops loops without knowing anything about other networks' internal layout. It is also why the same ASN must never be used for two different networks that need to talk: each would reject the other's routes.

### Starting a BGP process

You tell a Cisco router it belongs to an AS by starting the BGP process with that ASN. Every BGP router also has a **router ID**, a 32-bit number written like an IPv4 address that identifies it in OPEN messages and in tie-breaks. By default the router picks the highest loopback address, or failing that the highest address of an active interface. Setting it by hand keeps it stable when interfaces change:

```
router bgp 64500
 bgp router-id 1.1.1.1
```

Only one BGP process can run on a router, so the ASN in `router bgp` is the AS the whole router belongs to. Nothing else happens yet: no peers are configured, so no session exists. The next lesson adds them.

### In practice

Northwind's contract with ISP A gives it the neighbor address `203.0.113.2` in AS `64496`. Two numbers appear in the configuration and it is easy to swap them: the local ASN is on the `router bgp` line, and the neighbor's ASN is on the `neighbor ... remote-as` line.

```
router bgp 64500
 bgp router-id 1.1.1.1
 neighbor 203.0.113.2 remote-as 64496
```

Check the result with `show ip bgp summary`, which prints a header line naming the local AS and router ID and then one row per neighbor, with the neighbor's ASN in the `AS` column.

### Common mistakes

- Using a private ASN where a public one is needed, such as when peering with two providers, because the providers cannot present your routes properly to the internet.
- Mixing up the local ASN in `router bgp` with the neighbor's ASN in `remote-as`.
- Believing that two routers in the same office must share an ASN. They share one only if they share one administration and policy.

### Key ideas

- An autonomous system is a group of networks under one administration and one routing policy. BGP routes between autonomous systems.
- Each AS has an ASN. ASNs began as 16-bit numbers and were extended to 32 bits. Public ones come from the regional registries; documentation and private ranges are reserved.
- AS_PATH lists the ASNs a route crossed, most recent first. A router adds its own ASN when it passes a route to an external peer.
- A router rejects any route whose AS_PATH contains its own ASN. That is how BGP prevents loops.
- `router bgp <asn>` starts the single BGP process on a router and names its AS.

### Key terms

- **Autonomous system (AS)**: a group of networks under one administration and routing policy.
- **ASN**: the number that identifies an autonomous system.
- **AS_PATH**: the attribute listing the autonomous systems a route has crossed.
- **Private ASN**: an ASN reserved for use that is not visible on the public internet.
- **Router ID**: a 32-bit identifier, written like an IPv4 address, that names a BGP router.

## Lesson 3: eBGP and iBGP

A BGP session is one of two kinds, depending on whether the two peers are in the same autonomous system. The rules differ between them, and mixing them up causes most of the confusing BGP behavior beginners meet. This lesson explains why both kinds exist, what changes between them, and the three problems that catch people out: the next hop, the full mesh and loopback peering. By the end you should be able to configure both kinds of session and predict what each does to a route.

### Two kinds of session

Return to Northwind, AS `64500`. Its edge router R1 connects to ISP A in AS `64496`. That session crosses an AS boundary, so it is **external BGP**, or **eBGP**. Now suppose Northwind adds a second edge router, R2, for ISP B, and both edge routers must share what they learned with each other and with the routers inside the company. Sessions between routers of the same AS are **internal BGP**, or **iBGP**.

Why have both? eBGP is how routes enter and leave your network. iBGP is how you carry the outside routes you learned at one edge across your own network, so that every router that needs them can have them. Cisco routers give them different administrative distances: 20 for eBGP and 200 for iBGP. The low eBGP value means a route learned directly from a neighboring network beats most internal sources, while the high iBGP value means an iBGP route loses to your IGP when both know a destination.

### Configuring an eBGP session

eBGP peers are normally directly connected, on the same link. By default an eBGP packet is sent with a time-to-live (TTL) of 1, so it cannot cross a router. A peer more than one hop away would need `ebgp-multihop`, which raises the TTL. iBGP has no such limit, because iBGP peers are reached through your own IGP.

Northwind's session to ISP A, plus the advertisement of its own block, looks like this:

```
router bgp 64500
 bgp router-id 1.1.1.1
 neighbor 203.0.113.2 remote-as 64496
 network 198.51.100.0 mask 255.255.255.0
!
ip route 198.51.100.0 255.255.255.0 Null0
```

The `neighbor` line points at ISP A's address and names its AS. Because `remote-as` differs from the local ASN, the router treats this as eBGP. The `network` command needs more explanation, because it does not do what it sounds like. It does not create a route and it does not enable BGP on an interface. It tells BGP to advertise a prefix, but only if an identical prefix, same address and same mask, already sits in the routing table. The static route to `Null0`, a built-in interface that discards traffic, is the usual way to put that entry in the table when the real addresses live on routers behind R1. Traffic for specific hosts still follows the more specific routes your IGP provides; the `Null0` route exists so that the aggregate can be announced.

### The next hop problem

Every BGP route has a **next hop**, the address a router must send traffic to in order to reach the prefix. The two session types treat it differently, and this is the first trap.

An eBGP router normally sets the next hop to itself when it advertises a route to an external peer. (RFC 4271 also allows a router to name another router on the same shared subnet instead, but you will not meet that in this module.) An iBGP router does **not** change the next hop. So when R1 learns `192.0.2.0/24` from ISP A with next hop `203.0.113.2` and passes it to R2 over iBGP, the next hop is still `203.0.113.2`, an address on the link between R1 and ISP A. R2 may have no route to that address, because the link is outside Northwind's IGP. A BGP route whose next hop is unreachable is not usable. R2 keeps it in the BGP table but will not put it in the routing table, so traffic for `192.0.2.0/24` has nowhere to go.

There are two common fixes. You can configure `next-hop-self` on R1's iBGP neighbor statement, which makes R1 advertise itself as the next hop, and R2 certainly can reach R1 through the IGP. Or you can include the edge link in your IGP as a passive interface, so every router knows how to reach `203.0.113.2`. Both work; `next-hop-self` is simpler and more common.

### The iBGP rule and the full mesh

AS_PATH protects eBGP against loops, because each AS adds its number. Inside one AS, the number does not change, so AS_PATH cannot detect a loop. BGP therefore uses a blunt rule: a route learned from an iBGP peer is **never passed to another iBGP peer**. A route learned from an eBGP peer can be passed to anyone, but an iBGP-learned one stops there.

The consequence is that every iBGP router must have a session with every other, a **full mesh**. If R1 peers with R2 and R2 peers with R3, R3 will not hear what R1 knows, because R2 may not forward it. With a handful of routers a full mesh is fine; it grows with the square of the number of routers, so large networks replace it with **route reflectors**, routers that are allowed to forward iBGP routes, or with **confederations**. Both are beyond this module.

iBGP also does not replace your IGP. The IGP carries the addresses of the routers themselves, such as loopbacks and links, and BGP carries the outside routes on top. BGP depends on the IGP to resolve every next hop.

### Peering between loopbacks

iBGP sessions are often built between **loopback** interfaces, virtual interfaces that stay up as long as the router does. A session between physical interfaces dies when that one link fails, even though other paths exist. A session between loopbacks survives, because the IGP finds another way to the loopback address. The catch is that the router would otherwise use the outgoing interface address as the source of its packets, and the neighbor would not recognize it. `update-source Loopback0` tells the router to use the loopback as the source.

### In practice

An iBGP session between R1 and R2 across Northwind, using loopbacks and `next-hop-self`:

```
router bgp 64500
 neighbor 10.255.0.2 remote-as 64500
 neighbor 10.255.0.2 update-source Loopback0
 neighbor 10.255.0.2 next-hop-self
```

R2 needs the mirror image, pointing at `10.255.0.1`. Confirm which type a session is:

```
R1# show ip bgp neighbors 203.0.113.2 | include BGP state|external|internal
  BGP neighbor is 203.0.113.2,  remote AS 64496, external link
  BGP state = Established, up for 00:12:09
```

`external link` confirms eBGP; an iBGP neighbor shows `internal link`.

### Common mistakes

- Forgetting `next-hop-self` on iBGP, so internal routers hold routes whose next hop they cannot reach and do not use them.
- Forgetting the iBGP full mesh rule and wondering why a router three hops inside does not see a route.
- Advertising a `network` with no matching entry in the routing table. Nothing is announced.
- Peering eBGP between loopbacks without `ebgp-multihop` and without a route to the neighbor's loopback.
- Assuming iBGP removes the need for an IGP.

### Key ideas

- eBGP joins different ASes and has administrative distance 20; iBGP joins routers in the same AS and has administrative distance 200.
- eBGP packets have TTL 1 by default, so `ebgp-multihop` is needed for peers more than one hop away. iBGP peers can be any distance apart.
- An eBGP router sets the next hop to itself when advertising; an iBGP router leaves it unchanged. `next-hop-self` fixes unreachable next hops.
- eBGP adds the local ASN to AS_PATH; iBGP does not.
- A route learned over iBGP is not passed to other iBGP peers, so iBGP needs a full mesh, or route reflectors or confederations.
- `network` advertises a prefix only if an exact match is in the routing table.
- iBGP over loopbacks survives link failures but needs `update-source`.

### Key terms

- **eBGP**: BGP between peers in different autonomous systems.
- **iBGP**: BGP between peers in the same autonomous system.
- **Next hop**: the address a router must send traffic to in order to reach a prefix.
- **Full mesh**: every iBGP router peering with every other iBGP router.
- **Route reflector**: a router that is allowed to pass iBGP routes to other iBGP peers, replacing the full mesh.

## Lesson 4: BGP path attributes

When R1 hears about `192.0.2.0/24` from both ISP A and, through R2, from ISP B, how does it decide? It compares the details attached to each route. A BGP route is a prefix plus a set of **path attributes**, and those attributes are the inputs to the choice of best path. This lesson names the attributes that matter, explains what each one means and who can change it, and ends with the way a Cisco router uses them to pick one winner. By the end you should be able to read a `show ip bgp` line and say what each column tells you.

### What a path attribute is

Think of a parcel with labels on it: where it came from, where it is going next, handling instructions. BGP routes carry labels like that. Each label is a path attribute, and every UPDATE message that advertises a prefix carries its attributes with it. RFC 4271 sorts attributes into four groups by two questions: must every router understand it, and does a router pass it on if it does not?

| Group | Behaviour | Examples |
| --- | --- | --- |
| Well-known mandatory | Every router understands it; every UPDATE carries it | ORIGIN, AS_PATH, NEXT_HOP |
| Well-known discretionary | Every router understands it; present only sometimes | LOCAL_PREF, ATOMIC_AGGREGATE |
| Optional transitive | A router that does not understand it still passes it on | COMMUNITY, AGGREGATOR |
| Optional non-transitive | A router that does not understand it drops it | MULTI_EXIT_DISC (MED) |

You do not need to memorize the table. What matters is that some attributes travel across the whole internet and some stay inside one AS, and that you can only change certain ones.

### Attributes that describe the route

Three attributes describe where a route came from and where to send traffic. You have met two of them.

**AS_PATH** is the list of ASNs the route crossed. Shorter is generally better, because fewer networks in between usually means fewer things to go wrong, although it says nothing about speed.

**NEXT_HOP** is the address to forward to, as lesson 3 explained.

**ORIGIN** records how the route first entered BGP. `i` means it was injected by a `network` statement, `e` is the obsolete EGP protocol, and `?` means "incomplete", which usually means the route was redistributed into BGP from somewhere else. When other things are equal, `i` beats `e`, which beats `?`. In practice almost everything shows `i`.

### Attributes that carry policy

The attributes below are the ones network engineers actually change, because they express business decisions.

**LOCAL_PREF**, local preference, is a number that stays **inside your AS**. It is sent to iBGP peers and never to eBGP peers. **Higher is better**, and the Cisco default is 100. It is the main tool for choosing which exit to use: set a higher value on routes learned from the provider you prefer, and every router in the AS follows.

**MED**, the multi-exit discriminator, is a number you send to a neighboring AS to suggest which of several links into your network it should use. **Lower is better.** It is only a suggestion, and by default routers compare MED only between routes that came from the same neighboring AS.

**COMMUNITY** is a tag attached to a route, written as numbers such as `64496:80`. A community has no meaning of its own. Providers publish what theirs mean, for example "do not advertise this to other peers" or "set local preference to 80 inside our network". Communities let you attach a policy request without editing every router. Cisco routers do not send communities to a neighbor unless you configure `neighbor ... send-community`.

Last, **weight** is a Cisco-only setting and is not a BGP attribute at all. It exists only on one router and is never sent to another. Higher is better. The default is 0, or 32768 for routes the router itself originated.

### How a router picks one best path

BGP may hold several paths to the same prefix, but it installs and advertises only one, the **best path**. A router compares paths with an ordered list of rules and stops at the first rule that picks a winner. The first rules, in order, are:

1. Highest weight.
2. Highest local preference.
3. Routes this router originated itself.
4. Shortest AS_PATH.
5. Lowest origin code, `i` before `e` before `?`.
6. Lowest MED.
7. An eBGP path over an iBGP path.
8. Lowest IGP cost to the next hop.
9. Tie-breakers, ending with the lowest router ID.

The order is not arbitrary. Weight and local preference come first because they are your own decisions about your own network, and a decision you made on purpose should beat anything the outside world says. AS path length comes after them because it is only a rough guess made from what other networks advertise: fewer networks in between usually, but not always, means a better route. Origin and MED are weaker hints still, and the lowest steps are there only to guarantee that two routers never end up undecided.

RFC 4271 defines the general decision process, but vendors add steps and use different names. Weight is a Cisco setting, so other platforms do not list it. Check your platform's documentation for its full list. Lesson 7 walks through this order in detail. One consequence is worth noticing now: a router tells its peers only about its best path, not every path it knows.

### In practice

Here is R1's view of the remote prefix, with the best path marked by `>`:

```
R1# show ip bgp
     Network          Next Hop        Metric LocPrf Weight Path
 *>  192.0.2.0/24     203.0.113.2          0             0 64496 64510 i
 * i                  10.255.0.2           0    100      0 64497 64510 i
```

The first column holds status codes: `*` means valid, `>` best, and `i` means learned over iBGP. Both paths have the AS path length 2, the same origin and MED, and the default local preference of 100, so the router falls through to step 7 and prefers the eBGP path from ISP A. To see every attribute of one prefix, ask for it directly:

```
R1# show ip bgp 192.0.2.0/24
```

Many networks accept only a **default route** from each provider rather than the full internet table. That keeps memory use small and leaves fewer routes for attributes to decide.

### Common mistakes

- Setting MED and expecting it to change how your own AS exits. MED influences a neighbor's choice into your network.
- Believing weight can be sent to other routers. It never leaves the router where it is set.
- Comparing AS_PATH length and forgetting that LOCAL_PREF is checked first, so a longer path with a higher LOCAL_PREF wins.
- Assuming a router can tell its peers about all the paths it knows. It sends only the best one.

### Key ideas

- A BGP route is a prefix plus path attributes, which are the inputs to best-path selection.
- AS_PATH (shorter wins), NEXT_HOP and ORIGIN (`i` before `e` before `?`) describe the route.
- LOCAL_PREF stays inside the AS and higher wins; it is the main tool for choosing an exit.
- MED is sent to a neighboring AS and lower wins; by default it is compared only between routes from the same neighboring AS.
- Communities are tags that request policy; weight is a Cisco-only, router-local setting where higher wins.
- A router picks one best path by rules in order, starting with weight and local preference, and advertises only that path.

### Key terms

- **Path attribute**: a piece of information attached to a BGP route that is used in best-path selection.
- **LOCAL_PREF**: an attribute, shared inside one AS, that chooses the exit. Higher wins.
- **MED**: an attribute sent to a neighbor AS to suggest an entry point. Lower wins.
- **Community**: a tag attached to a route to signal policy.
- **Weight**: a Cisco-only, router-local preference. Higher wins.

## Lesson 5: Influence inbound and outbound traffic

With two providers, Northwind wants to say two things: "send our outgoing traffic through ISP A, because it is cheaper" and "bring replies in through ISP A as well, and keep ISP B as the backup". Those sound like one request, but BGP treats them as two very different problems. By the end of this lesson you should be able to steer outbound traffic with local preference, nudge inbound traffic with prepending and its alternatives, apply policy with route maps, and avoid turning your network into a free transit path for your providers.

{{visual:bgp-inbound-outbound}}

### Two directions, two levels of control

Follow the diagram in both directions. **Outbound** traffic leaves Northwind, and the decision about which exit to use is made by Northwind's own routers. You have full control, because every router in your AS reads attributes you set.

**Inbound** traffic arrives from the rest of the internet, and the decision about which door to enter by is made by other people's routers, using the routes you advertise and their own policies. You cannot command them. You can only **influence** them by changing what you tell them. That asymmetry is the most important idea in this lesson: outbound is control, inbound is persuasion.

### Steering outbound traffic with local preference

The standard tool for outbound traffic is **LOCAL_PREF**, which you met in the last lesson. When R1 receives routes from ISP A, it applies an inbound policy that raises their local preference above the default of 100. R1 passes the routes to R2 over iBGP with that value attached, and since local preference is compared before AS path length, every router in the AS now sends outbound traffic via ISP A. If ISP A's session fails, its routes disappear and the ISP B routes, still at 100, take over without any change.

The policy is written as a **route map**, a list of numbered rules, each with conditions (`match`) and actions (`set`). You attach it to a neighbor in the `in` direction for routes you receive, or the `out` direction for routes you send. Weight can do the same thing on a single router, but it never leaves that router.

### Influencing inbound traffic

Four techniques exist, from simple to complex. None guarantees an outcome.

**AS-path prepending** means adding your own ASN several extra times to the AS_PATH on routes you send to the provider you want used less. The path through that provider now looks longer, so networks that compare path length favor the other route. Prepending toward the provider you want to **use less** makes that path less attractive.

**MED** lets you suggest to a neighbor with several links to you which link to enter through. It works only if the neighbor honors it.

**Communities** let you ask a provider, using its published values, to lower the local preference it gives your routes on a given link. This is often the most reliable method, because it acts on the provider's own decision.

**More specific prefixes** work differently, because they do not rely on any attribute. Routers always choose the longest matching prefix before comparing attributes. If Northwind advertises `198.51.100.0/25` through ISP A and `198.51.100.128/25` through ISP B, traffic for each half takes the link that advertises it, and each link backs up the other through the `/24`. The limit is that many networks filter out prefixes longer than `/24`, so a `/25` may not be accepted across the internet.

### Applying and refreshing policy

When you change a route map, routes already received are not re-evaluated by themselves. You ask for a **soft reset**, which reapplies policy without dropping the session. `soft in` asks the neighbor to resend its routes, using a BGP feature called route refresh that both sides must support. `soft out` resends yours. A hard reset tears down the session and loses traffic, so avoid it on a live link. If a neighbor does not support route refresh, `soft in` cannot ask it to resend; in that case you configure `neighbor ... soft-reconfiguration inbound`, which makes your router keep an unmodified copy of everything it received so it can reapply policy locally. The cost is extra memory for every prefix.

### Do not become a transit network

By default, an eBGP router passes routes learned from one eBGP peer to its other eBGP peers. If Northwind is connected to ISP A and ISP B and has no outbound filter, it announces ISP A's routes to ISP B and the reverse. The two providers might then send each other's traffic through Northwind's links, a service called **transit** that Northwind never agreed to and cannot carry. The cure is an outbound filter on each provider session so that Northwind announces only its own prefix.

### In practice

Prefer provider A for outbound traffic by raising LOCAL_PREF on routes learned from it:

```
route-map FROM-ISP-A permit 10
 set local-preference 200
!
router bgp 64500
 neighbor 203.0.113.2 route-map FROM-ISP-A in
```

Make provider B less attractive for inbound traffic by prepending, and at the same time announce only your own prefix, using a prefix list to match it:

```
ip prefix-list MY-PREFIXES seq 5 permit 198.51.100.0/24
!
route-map TO-ISP-B permit 10
 match ip address prefix-list MY-PREFIXES
 set as-path prepend 64500 64500 64500
!
router bgp 64500
 neighbor 203.0.113.6 route-map TO-ISP-B out
```

The route map has an implicit deny at the end, so anything that does not match the prefix list is not sent. Apply a changed policy and check the result:

```
R1# clear ip bgp 203.0.113.2 soft in
R1# clear ip bgp 203.0.113.6 soft out
R1# show ip bgp
```

### Common mistakes

- Prepending toward the provider you want to **use** more. A longer path makes it less attractive, not more.
- Expecting inbound control to be exact. A provider that gives your routes a higher LOCAL_PREF on one link ignores your prepending.
- Forgetting the filter that stops transit, and quietly carrying a provider's traffic.
- Editing a route map and wondering why nothing changed. The policy applies only after a soft reset or the next UPDATE.
- Splitting a prefix smaller than `/24` and assuming the internet will accept it.

### Key ideas

- Outbound traffic is decided by your routers, so you control it, usually with LOCAL_PREF.
- Inbound traffic is decided by other networks, so you can only influence it: prepending, MED, communities and more specific prefixes.
- Policy is a route map applied to a neighbor in the `in` or `out` direction.
- After a policy change, a soft reset reapplies it without dropping the session.
- Filter outbound advertisements so you announce only your own prefixes and do not become a transit network.

### Key terms

- **Route map**: a rule set that matches routes and changes their attributes.
- **AS-path prepending**: repeating your ASN in AS_PATH to make a route less attractive.
- **Prefix list**: a filter that matches routes by prefix and length.
- **Soft reset**: reapplying BGP policy without ending the session.
- **Transit**: carrying traffic between two other networks. A customer should not offer it by accident.

## Lesson 6: Troubleshoot BGP sessions

At some point a provider's engineer will tell you "we see nothing from you", or a user will report that one site on the internet is unreachable. Most BGP faults fall into two stages: the session does not come up, or the session is up but a route is missing or not chosen. Work in that order, because routes cannot flow over a session that is down. By the end of this lesson you should be able to read the session state, find the likely cause of a failed session, and trace a missing route step by step.

### Read the session state first

A session moves through states as it forms, and the state at which it is stuck is your first clue.

| State | What it means |
| --- | --- |
| Idle | The router is not trying yet, for example because it has no route to the neighbor, or the neighbor is administratively shut down |
| Connect | It is attempting the TCP connection |
| Active | The TCP attempt failed and it is trying again |
| OpenSent | TCP is up and it has sent its OPEN message |
| OpenConfirm | It has received the peer's OPEN and is waiting for a KEEPALIVE |
| Established | The session is up and routes are exchanged |

The word **Active** is misleading. It does not mean "working". It means the router is actively trying to open the TCP connection and has not succeeded. A session stuck in Idle, Connect or Active is a connection problem. A session stuck in OpenSent or OpenConfirm, or one that comes up and falls over repeatedly, points at the content of the OPEN message or at timers. Only Established carries routes.

### Why a session does not come up

Think of the session as a stack of three things that each have to work, in this order: IP reachability between the two addresses, a TCP connection on port 179, and then an acceptable OPEN message. Every cause below breaks one of those layers, and the state in the summary tells you roughly which. A session that never leaves Idle, Connect or Active has not got past the first two layers, so look at addresses, routing and filters. A session that reaches OpenSent has a working TCP connection, so the problem is inside the BGP conversation. When you work through the list, test the lower layers first, because a BGP setting cannot fix a missing route to the neighbor. The list below is ordered from the lowest layer up, so work through it before changing anything.

- **No reachability** to the neighbor address, or a wrong neighbor address. Test with `ping`.
- **A filter blocking TCP port 179**, an access list or firewall in either direction.
- **A wrong `remote-as`.** The peer receives your OPEN, sees the AS number it does not expect and answers with a NOTIFICATION that closes the session.
- **Statements that are not mirrored.** Each side must name the other's address, and the address must be the one the other side uses as its source.
- **An eBGP peer more than one hop away** without `ebgp-multihop`.
- **Loopback peering without `update-source`**, so the packets leave with the wrong source address.
- **A password mismatch**, when TCP MD5 authentication is set on one side only or differently on each.
- **An unacceptable hold time.** The routers use the smaller of the two proposed values, so a mismatch alone does not break the session, but RFC 4271 says the hold time must be zero or at least three seconds, so smaller values are rejected. The Cisco default is 180 seconds with keepalives every 60.

### When the session is up but a route is missing

Once the state is Established, the last column of the summary shows how many prefixes the neighbor sent you. If the number is zero or lower than expected, the route might be missing for one of several reasons, so check in order:

1. Is the neighbor sending it? Look at what the neighbor is advertising, or ask its owner.
2. Did your inbound policy reject it? A route map or prefix list on your side may be dropping it.
3. Is it in the BGP table?
4. Is it the best path, marked with `>`?
5. Was it installed in the routing table? A route is not installed if another source of the same prefix has a lower administrative distance, or if its next hop is unreachable.

Two details help here. Your router normally stores only the routes that survived your inbound policy, so a route your policy rejected will not appear in the BGP table at all. If you want to see what the neighbor really sent before filtering, enable `neighbor ... soft-reconfiguration inbound`, after which `show ip bgp neighbors <address> received-routes` lists the raw set. This tells you whether the neighbor never sent the route or your own filter threw it away, which are two very different conversations to have.

When a route you advertise does not appear at the neighbor, check the other direction: the `network` prefix and mask must match a routing table entry exactly, and your outbound policy must permit it.

### A worked example

Northwind's R1 shows the following after the ISP B link was cabled:

```
R1# show ip bgp summary
Neighbor        V    AS MsgRcvd MsgSent TblVer InQ OutQ Up/Down  State/PfxRcd
203.0.113.2     4 64496      45      47      9   0    0 00:12:09          3
203.0.113.6     4 64497       0       0      1   0    0 never    Active
```

ISP A is fine, with three prefixes received. ISP B has never sent a single message, and the state is Active, so TCP is failing. Start with the cheap checks:

```
R1# ping 203.0.113.6
R1# telnet 203.0.113.6 179
```

The ping and TCP tests separate the layers. If the ping fails, the problem is the link or the address. If ping works but the TCP connection to port 179 is refused or times out, the other end is not listening for this session, usually because ISP B has not configured our address yet or a filter blocks port 179. Then read the neighbor details:

```
R1# show ip bgp neighbors 203.0.113.6
```

This shows the state, the last error received, how many times the session has reset and why. A NOTIFICATION from the peer is the most useful line: it names the category of the error, such as an OPEN message error for a wrong AS number or a hold timer expiry for a session that went silent. A session that repeatedly comes up and falls over is called **flapping**. Flapping usually points at an unstable link, a hold timer that is too short for the path, or a neighbor that is crashing, so check the interface counters and the timers before blaming BGP. Debug output is a last resort on a busy router, and it must be turned off afterwards:

```
R1# debug ip bgp events
R1# undebug all
```

### In practice

To see what you send and what you receive from one neighbor:

```
R1# show ip bgp neighbors 203.0.113.2 advertised-routes
R1# show ip bgp neighbors 203.0.113.2 routes
```

The first lists the routes you announce after your outbound policy; the second lists the routes you accepted after your inbound policy. If a neighbor's routes show next hops that `show ip route <next-hop>` cannot resolve, fix the IGP or add `next-hop-self` as in lesson 3. Remember also that the other end of every session belongs to someone else. If everything on your side checks out, contact the provider before changing your configuration repeatedly.

### Common mistakes

- Reading `Active` as "active and fine."
- Changing BGP settings before confirming that a plain `ping` and the TCP connection work.
- Blaming BGP for a missing route that was filtered by your own inbound route map.
- Leaving `debug` on in production.
- Forgetting that the fault might be on the other side, run by someone else.

### Key ideas

- A session passes through Idle, Connect, Active, OpenSent, OpenConfirm and Established. Only Established carries routes.
- Active means the TCP connection is failing, not that the session works.
- Common causes of a failed session are reachability, port 179 filters, wrong `remote-as`, missing `ebgp-multihop` or `update-source`, passwords and bad hold times.
- With the session up, trace a missing route in order: sent, filtered, in the table, best, installed.
- `show ip bgp summary`, `show ip bgp neighbors`, `advertised-routes` and `routes` are the main tools.

### Key terms

- **Established**: the BGP state in which the session is up and exchanging routes.
- **Active**: the BGP state in which the router is still trying to open the TCP connection.
- **NOTIFICATION**: the BGP message that reports an error and closes the session.
- **Hold time**: how long a router waits without a message before declaring the peer down.
- **PfxRcd**: the number of prefixes received from a neighbor, shown once the session is up.

## Lesson 7: BGP best-path selection step by step

A BGP router often hears the same prefix from several neighbors. It installs only one path as best, using an ordered list of tie-breakers. Knowing the order tells you which attribute to change when you want traffic to move, and it tells you why a change you made had no effect. By the end of this lesson you should be able to take two paths to the same prefix, compare them rule by rule, say which one wins and why, and choose the right attribute to flip the result.

### Why the router needs an ordered list

Northwind's R1 knows two ways to reach the remote prefix `192.0.2.0/24`: through ISP A, and through ISP B. Both are valid, and R1 can only send each packet one way, so it must choose. A single score would be too crude, because the attributes mean different things and belong to different owners. Instead BGP applies a fixed order of questions. It compares the two paths on the first question. If one wins, the decision is made and the remaining questions are never asked. Only when the two are tied does it move to the next question. This is why the order matters more than the individual rules: an attribute high in the list overrides every attribute below it.

### Paths must be valid first

Before comparing, a path has to be usable. A path is ignored if its next hop is unreachable, if its AS_PATH already contains the local ASN, or if your own policy rejected it. The most common version of this is the iBGP next-hop problem from lesson 3: the route arrives, but its next hop cannot be resolved, so it is stored and never chosen. A path that fails these tests never reaches the comparison, which is why a route can sit in the table, marked without a `>`, and never win however good its attributes look. When a route you expect is not chosen, check validity before you compare attributes.

### The order of the decision

Here is the order on Cisco IOS for the steps you will meet most often. The sequence follows Cisco's published best-path algorithm.

| Step | Prefer | Notes |
| --- | --- | --- |
| 1 | Highest weight | Cisco-only, local to this router |
| 2 | Highest local preference | Shared across the AS, default 100 |
| 3 | A path this router originated | For example from a `network` statement |
| 4 | Shortest AS_PATH | Counts the number of ASNs |
| 5 | Lowest origin code | `i`, then `e`, then `?` |
| 6 | Lowest MED | Only between paths from the same neighboring AS, by default |
| 7 | eBGP over iBGP | |
| 8 | Lowest IGP metric to the next hop | |
| 9 | Oldest eBGP path, lowest router ID, lowest neighbor address | Final tie-breakers |

Other vendors use nearly the same list with different details, and weight is a Cisco feature that they do not share. Check your platform's documentation before relying on a step you have not seen it use. The bottom of the table needs one explanation. Step 9 begins with the oldest eBGP path, which means that when two external paths are otherwise identical, the router keeps the one it learned first. That avoids needless route changes, so a flapping provider cannot keep dragging your traffic back and forth. Only after that does the router fall back on the lowest router ID and finally the lowest neighbor address, which guarantees a single answer.

Two practical rules follow from the table. Weight and local preference, at the top, steer **outbound** traffic. Prepending and MED, lower down and only seen by other networks, influence what **other** networks choose, so they affect **inbound** traffic. And a path with a longer AS path can still win if it has a higher weight or local preference, because those steps come first.

### Walking through a real tie-break

Suppose R1 sees these two paths to `192.0.2.0/24`:

```
R1# show ip bgp 192.0.2.0/24
BGP routing table entry for 192.0.2.0/24, version 14
Paths: (2 available, best #1, table default)
  64496 64510
    203.0.113.2 from 203.0.113.2 (192.0.2.2)
      Origin IGP, metric 0, localpref 100, valid, external, best
  64497 64511 64510
    203.0.113.6 from 203.0.113.6 (192.0.2.3)
      Origin IGP, metric 0, localpref 100, valid, external
```

Go down the list. Weight: both 0, tie. Local preference: both 100, tie. Originated locally: neither, tie. AS path length: the first path has two ASNs, the second has three. The first wins at step 4, and the router stops. Origin, MED and the others were never consulted.

Now Northwind decides ISP B is cheaper and wants outbound traffic to use it. Changing MED or prepending would do nothing, because step 4 is the only place the paths differ and an attribute above it would override that. Raising the local preference on routes learned from ISP B to 200 changes the outcome at step 2, before AS path length is checked, so the ISP B path wins despite being longer. This is the practical use of the order: find the first step where your desired path can win, and change the attribute at that step.

### Using more than one path

By default, BGP installs one best path. **BGP multipath**, enabled with `maximum-paths`, lets the router install several equal paths and share traffic between them. They must tie on all the attributes above, including AS path length and the neighboring AS, so two paths to different providers rarely qualify. Without multipath, traffic does not split evenly across two ISPs on its own, and even with it, the router balances by flow, not by packet, so two busy flows can still land on the same link. In most designs with two different providers, the right goal is a preferred path with a working backup, not an even split.

### In practice

To prefer ISP B for outbound traffic, raise local preference on its routes with an inbound route map, then refresh the session:

```
route-map FROM-ISP-B permit 10
 set local-preference 200
!
router bgp 64500
 neighbor 203.0.113.6 route-map FROM-ISP-B in
```

```
R1# clear ip bgp 203.0.113.6 soft in
R1# show ip bgp 192.0.2.0/24
```

The second path should now show `localpref 200` and be marked `best`. To work out why a path lost, run `show ip bgp <prefix>` and compare the attributes of the paths from the top of the list down, stopping at the first difference.

### Common mistakes

- Changing AS-path length when a higher-priority attribute such as local preference already decides the result.
- Setting weight and expecting other routers in the AS to follow it. Weight never leaves the router.
- Comparing MED between paths from different neighboring ASes. By default BGP does not.
- Forgetting that local preference is carried only inside your AS and is not sent to eBGP neighbors.
- Expecting traffic to split evenly across two ISPs without configuring multipath.

### Key ideas

- BGP compares paths for the same prefix rule by rule and stops at the first rule that picks a winner.
- A path must be valid, with a reachable next hop and no loop, to be compared at all.
- The order starts with weight, then local preference, locally originated, AS path length, origin, MED, eBGP over iBGP and IGP metric.
- Weight and local preference affect outbound traffic; prepending and MED affect inbound.
- To change a result, change the attribute at the first step where the wanted path can win.
- Multipath needs equal paths and `maximum-paths`.

### Key terms

- **Best path**: the single path BGP selects for a prefix after the tie-breaking rules.
- **Weight**: a Cisco-only attribute, local to one router, that overrides other attributes when higher.
- **Local preference**: an attribute shared inside an AS to choose the preferred exit.
- **MED**: a hint sent to a neighboring AS about which entry point to prefer.
- **Multipath**: installing more than one equal BGP path in the routing table.

## Lesson 8: Filter what you advertise

Mistakes in BGP configuration have more than once sent traffic for large services to the wrong place for a while. The common cause is always the same: a network announced or accepted routes it should not have. This lesson teaches the safety control every BGP engineer owns, the filter. By the end you should be able to explain what to filter in each direction, write a prefix list and route map that do it, and limit the damage if a neighbor makes a mistake.

### Why an unfiltered session is dangerous

A BGP router sends and accepts whatever its policy allows. If the policy is empty, it allows everything. That has two consequences. A customer can announce prefixes that are not theirs, deliberately or by accident, and the provider may pass them on to the world. And a network connected to two providers may relay one provider's routes to the other, becoming an accidental transit path, as lesson 5 described. The announcement that spreads farther than intended is called a **route leak**. The internet is held together by trust between neighbors, and filters are how each network enforces its half.

You filter in **both directions** on every session. An **outbound filter** protects other people from your mistakes. An **inbound filter** protects you from theirs.

### The tools: prefix lists and route maps

A **prefix list** matches a network address together with a prefix length range. It is the best tool for "which prefixes", because it is fast to read and precise. Each line has a sequence number, `permit` or `deny`, a prefix, and optionally `ge` (greater than or equal) and `le` (less than or equal) to match a range of lengths. `10.0.0.0/8 le 32` matches `10.0.0.0/8` and every more specific prefix inside it. A prefix list ends with an implicit deny.

A **route map** combines matches with actions: permit or deny the route, and set attributes. It can refer to a prefix list, an **AS-path access list** (which matches the AS_PATH, for example only routes that began in the neighbor's AS), or a community. A route map also ends with an implicit deny, so a route that matches no clause is dropped. These two facts together explain most "my routes vanished" tickets.

### Filtering what you send

A customer network that is not a transit provider should advertise only its own prefixes. For Northwind that is `198.51.100.0/24` and nothing else:

```
ip prefix-list MY-PREFIXES seq 10 permit 198.51.100.0/24
!
route-map TO-ISP-A permit 10
 match ip address prefix-list MY-PREFIXES
!
router bgp 64500
 neighbor 203.0.113.2 route-map TO-ISP-A out
```

Everything not matched is dropped by the implicit deny at the end of the route map, so ISP A hears exactly one prefix. Without this filter, a route learned from ISP B would be passed to ISP A. The same prefix list can be reused on the session to ISP B, and it is worth repeating the check there, because a filter on only one of the two providers still leaves the other open to leaking.

### Filtering what you accept

Reject routes that should never appear on the public internet: the default route (unless you want it), private ranges, and very long prefixes. For IPv4, prefixes longer than `/24` are normally filtered by networks on the internet, so most engineers do the same:

```
ip prefix-list BAD-IN seq 10 deny 0.0.0.0/0
ip prefix-list BAD-IN seq 20 deny 10.0.0.0/8 le 32
ip prefix-list BAD-IN seq 30 deny 172.16.0.0/12 le 32
ip prefix-list BAD-IN seq 40 deny 192.168.0.0/16 le 32
ip prefix-list BAD-IN seq 50 permit 0.0.0.0/0 le 24
!
router bgp 64500
 neighbor 203.0.113.2 prefix-list BAD-IN in
 neighbor 203.0.113.2 maximum-prefix 1000 80
```

The list is read from the lowest sequence number down, and the first match decides. The first four lines reject the default route and the three private ranges. The last line permits any other prefix up to a length of `/24`.

### Limiting the damage with maximum-prefix

The `maximum-prefix` line caps how many prefixes a neighbor may send. If a neighbor suddenly sends far more than expected, for example a full internet table where you expected a handful, the router shuts the session down instead of loading them all. The `80` makes it log a warning at 80 percent of the limit. Choose the number from what the neighbor really sends, and review it as the provider grows, because a limit set too low will shut a healthy session.

### What providers add on their side

Many providers also check customer announcements against registry data, such as route objects in an internet routing registry, and some apply **RPKI** route origin validation, which checks whether the AS announcing a prefix is authorized to do so. The details differ by provider, so ask yours what it filters and what it needs from you. A provider that filters well will reject a prefix that is not registered to you, and an announcement of yours that is rejected this way usually means a registry record is missing or out of date, not that your BGP configuration is wrong.

### In practice

After any change, verify the effect rather than trusting the configuration:

```
R1# clear ip bgp 203.0.113.2 soft out
R1# clear ip bgp 203.0.113.2 soft in
R1# show ip bgp neighbors 203.0.113.2 advertised-routes
R1# show ip bgp neighbors 203.0.113.2 routes
```

Test a change on one neighbor first. A wrong outbound filter can withdraw your own prefixes and take your site off the internet, so make sure the advertised list still shows `198.51.100.0/24`.

### Common mistakes

- Peering with a provider or customer with no filters at all.
- Writing a prefix list that permits `0.0.0.0/0 le 32`, which matches everything and so filters nothing.
- Forgetting the implicit deny at the end of a route map or prefix list, and so dropping routes you meant to keep.
- Filtering outbound but not inbound, or the other way round.
- Setting a maximum-prefix limit so low that normal growth shuts the session down.

### Key ideas

- Filter both directions on every session: outbound protects others, inbound protects you.
- Prefix lists match prefixes and length ranges; route maps combine matches with actions. Both end with an implicit deny.
- A non-transit network should announce only its own prefixes.
- Inbound filters reject the default route, private space and prefixes longer than `/24`.
- `maximum-prefix` limits the damage from a neighbor's leak.
- Verify with `advertised-routes` and `routes`, and apply changes with a soft reset.

### Key terms

- **Prefix list**: a filter that matches a network address and a prefix length range.
- **Route map**: a rule set that matches routes and then permits, denies or modifies them.
- **Community**: a tag on a route that signals how it should be treated.
- **Maximum-prefix**: a limit on how many prefixes a neighbor may send.
- **Route leak**: an announcement that spreads farther than intended, such as a customer passing one ISP's routes to another.
