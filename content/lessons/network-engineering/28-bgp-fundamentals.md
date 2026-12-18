# Module 28: BGP Fundamentals

OSPF and the other interior protocols you have met run inside one organization. The internet is thousands of separately run networks, and they use one protocol to tell each other which addresses they can reach: the Border Gateway Protocol, BGP (version 4, RFC 4271). This module covers what BGP is for, how autonomous systems are identified, the difference between eBGP and iBGP, the path attributes that drive route selection, how to influence traffic in each direction, and how to troubleshoot a BGP session. Examples use Cisco IOS and IOS XE syntax with documentation addresses (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`) and documentation AS numbers (`64496` to `64511`). The ideas apply to every vendor.

## Lesson 1: What BGP is for

An interior routing protocol finds the fastest path inside one network. BGP does a different job: it exchanges reachability between networks that are run by different people, and it lets each of them decide what to accept and what to send.

### Key ideas
- OSPF and EIGRP are **interior gateway protocols (IGPs)**. They work inside one administrative domain and choose paths mostly by cost. BGP is the **exterior gateway protocol** in use today. It connects domains, and it chooses paths mostly by **policy**: business agreements, preferred providers, and cost of transit.
- BGP is a **path vector** protocol. Each route carries the list of autonomous systems it has crossed. That list lets a router detect loops and compare paths.
- BGP does not discover neighbors. You configure each **peer** by hand, and the two routers form a **TCP** session on port 179. TCP supplies reliability, so BGP does not have to resend routes itself. After the first full exchange, peers send only changes.
- BGP uses four message types: **OPEN** (set up the session and agree on parameters), **UPDATE** (advertise or withdraw routes), **KEEPALIVE** (prove the peer is still there) and **NOTIFICATION** (report an error and close the session).
- BGP changes slowly by design. It carries a very large number of routes and it is meant to be stable, so it is not used to find the fastest route through a campus. Convergence takes longer than OSPF.
- A typical enterprise uses BGP at the **internet edge**, to connect to one or more providers, and sometimes to connect data centres or large sites over a private WAN. Most small networks never need it: with one provider, a static default route toward that provider is simpler.
- You need BGP when you have **more than one provider** and want your own address block announced through both, or when you must exchange routes with a provider or partner under policy.

### In practice
- A router that runs BGP keeps a separate table, the BGP table, beside the routing table. Look at the sessions and then the table:

```
R1# show ip bgp summary
R1# show ip bgp
```

- BGP gives the best route in its table to the routing table, which also holds OSPF, connected and static routes. The routing table then picks among protocols by administrative distance, as in module 22.

```
R1# show ip route bgp
B     192.0.2.0/24 [20/0] via 203.0.113.2, 00:05:41
```

- The `B` marks a BGP route. The `20` is the administrative distance of an external BGP route.

### Common mistakes
- Using BGP where a static default route would do. More moving parts means more to break.
- Expecting BGP to find the lowest-latency path. It follows policy and attribute rules, not speed.
- Expecting a neighbor to appear on its own. If you do not configure both ends, no session starts.
- Treating BGP like OSPF and expecting changes to propagate within seconds.

### Key terms
- **BGP**: the Border Gateway Protocol, which exchanges reachability between autonomous systems.
- **IGP**: interior gateway protocol, such as OSPF, used inside one domain.
- **Path vector**: a routing method where each route carries the list of networks it crossed.
- **Peer (neighbor)**: a router you have configured to form a BGP session with.

## Lesson 2: Autonomous systems

BGP routes between autonomous systems, so the first thing to understand is what one is and how it is numbered.

### Key ideas
- An **autonomous system (AS)** is a set of networks and routers under one administrative control that presents one routing policy to the internet. Internet service providers, large companies, universities and cloud providers each run one or more.
- Every AS has an **autonomous system number (ASN)**. Numbers were originally 16 bits (1 to 65535). RFC 6793 extended them to 32 bits, so there are now many more. Routers write 32-bit numbers either as one number or in `asdot` form, such as `1.10`.
- Public ASNs are assigned by the regional internet registries, the same organizations that hand out public address blocks. You apply for one when you need to connect to several providers.
- Some ranges are reserved. **Private ASNs** (`64512` to `65534`, and `4200000000` to `4294967294`, RFC 6996) are for use inside a private network or between a customer and one provider. They must not appear on the public internet. **Documentation ASNs** (`64496` to `64511`, RFC 5398) are for examples and lab work, which is why this module uses them.
- A route's **AS_PATH** lists the ASNs it passed through, with the most recent AS first. When a router advertises a route to an eBGP peer, it adds its own ASN to the front of the list.
- A BGP router rejects any route whose AS_PATH already contains its own ASN. This is how BGP prevents loops between autonomous systems.
- Within AS_PATH, **path length** is simply the number of ASNs. A shorter list is preferred when other things are equal.

### In practice
- A company with ASN `64500` buys internet from provider A (`64496`) and provider B (`64497`). A distant network (here router R9 in AS `64510`) sees the company's prefix `198.51.100.0/24` with a path such as `64496 64500` or `64497 64500`:

```
R9# show ip bgp 198.51.100.0/24
BGP routing table entry for 198.51.100.0/24
  64496 64500
    203.0.113.2 from 203.0.113.2 (192.0.2.1)
```

- Start BGP on a router by naming the local ASN, and set a stable router ID:

```
router bgp 64500
 bgp router-id 1.1.1.1
```

- Only one BGP process can run on a router. Its ASN is the AS the router belongs to.

### Common mistakes
- Using a private ASN where a public one is needed, such as peering with two providers, because the providers then cannot present your routes properly to the internet.
- Mixing up the local ASN in `router bgp` with the neighbor's ASN in `remote-as`.
- Believing that two routers in the same office must share an ASN. They share one only if they share one administration and policy.

### Key terms
- **Autonomous system (AS)**: a group of networks under one administration and routing policy.
- **ASN**: the number that identifies an autonomous system.
- **AS_PATH**: the attribute listing the autonomous systems a route has crossed.
- **Private ASN**: an ASN reserved for use that is not visible on the public internet.

## Lesson 3: eBGP and iBGP

A BGP session is one of two kinds, depending on whether the two peers are in the same AS. The rules differ, and mixing them up is the most common source of confusing BGP behavior.

### Key ideas
- **eBGP (external BGP)**: peers are in **different** ASes. Your edge router peers with the provider this way. The administrative distance is 20 on Cisco IOS.
- **iBGP (internal BGP)**: peers are in the **same** AS. You use it to carry routes learned at the edge across your own network. The administrative distance is 200 on Cisco IOS.
- eBGP peers are normally directly connected. By default an eBGP packet has a TTL of 1, so a peer that is more than one hop away needs `ebgp-multihop`. iBGP peers can be any distance apart, because they reach each other through the IGP.
- **Next hop.** An eBGP router sets the next hop to itself when it advertises a route. An iBGP router does **not** change it. A router inside your network may therefore receive a route whose next hop is the provider's address, which it cannot reach. The usual fix is `next-hop-self` on the edge router, or advertising the edge link in your IGP.
- **AS_PATH.** eBGP adds the local ASN to AS_PATH. iBGP does not, because the route has not left the AS.
- **The iBGP rule.** A route learned from an iBGP peer is **not** passed to other iBGP peers. This prevents loops, because AS_PATH is no help inside one AS. The result is that every iBGP router must peer with every other one, a **full mesh**. Large networks avoid that with **route reflectors** or **confederations**. Both are beyond this module.
- iBGP does not replace your IGP. The IGP still carries the addresses of the routers themselves, and BGP carries the outside routes on top.
- Peering between **loopback** interfaces is common for iBGP because the session survives the loss of one physical link. It needs `update-source`, so the session uses the loopback as its source address.

### In practice
- An eBGP session to a provider, and advertising your own prefix:

```
router bgp 64500
 bgp router-id 1.1.1.1
 neighbor 203.0.113.2 remote-as 64496
 network 198.51.100.0 mask 255.255.255.0
!
ip route 198.51.100.0 255.255.255.0 Null0
```

- The `network` command does not create a route. It advertises one that is already in the routing table, with the same prefix and mask. The static route to `Null0` provides that entry when the real addresses are behind other routers.
- An iBGP session between two loopbacks inside the company:

```
router bgp 64500
 neighbor 10.255.0.2 remote-as 64500
 neighbor 10.255.0.2 update-source Loopback0
 neighbor 10.255.0.2 next-hop-self
```

- Confirm a session type:

```
R1# show ip bgp neighbors 203.0.113.2 | include BGP state|external|internal
  BGP neighbor is 203.0.113.2,  remote AS 64496, external link
  BGP state = Established, up for 00:12:09
```

### Common mistakes
- Forgetting `next-hop-self` on iBGP, so internal routers hold routes whose next hop they cannot reach and do not use them.
- Forgetting the iBGP full mesh rule and wondering why a router three hops inside does not see a route.
- Advertising a `network` with no matching entry in the routing table. Nothing is announced.
- Peering eBGP between loopbacks without `ebgp-multihop` and without a route to the neighbor's loopback.
- Assuming iBGP prevents the need for an IGP.

### Key terms
- **eBGP**: BGP between peers in different autonomous systems.
- **iBGP**: BGP between peers in the same autonomous system.
- **Next hop**: the address a router must send traffic to in order to reach a prefix.
- **Full mesh**: every iBGP router peering with every other iBGP router.
- **Route reflector**: a router that is allowed to pass iBGP routes to other iBGP peers, replacing the full mesh.

## Lesson 4: BGP path attributes

A BGP route is a prefix plus a set of **path attributes**. Those attributes are the inputs to the choice of best path, so knowing them is the key to understanding BGP behavior.

### Key ideas
- Attributes fall into four groups, defined in RFC 4271:
  - **Well-known mandatory**: every UPDATE must carry them. These are `ORIGIN`, `AS_PATH` and `NEXT_HOP`.
  - **Well-known discretionary**: all routers understand them, but they are not always present. `LOCAL_PREF` and `ATOMIC_AGGREGATE` are examples.
  - **Optional transitive**: a router that does not understand it still passes it on. `COMMUNITY` and `AGGREGATOR` are examples.
  - **Optional non-transitive**: a router that does not understand it drops it. `MULTI_EXIT_DISC` (MED) is an example.
- **AS_PATH**: the list of ASNs crossed. Shorter is better.
- **NEXT_HOP**: the address to forward to.
- **ORIGIN**: how the route entered BGP. `i` means it came from a `network` statement (IGP), `e` means the obsolete EGP, and `?` means incomplete, which usually means redistributed. Lower is better in the order `i`, `e`, `?`.
- **LOCAL_PREF**: a number that stays **inside your AS**. It is sent to iBGP peers and never to eBGP peers. **Higher is better.** The default on Cisco IOS is 100. It is the main tool for choosing which exit to use.
- **MED**: a number sent to a neighbor AS to suggest which of several entry points to use. **Lower is better.** It is compared by default only between routes from the same neighboring AS.
- **COMMUNITY**: a tag on a route. Providers publish communities that mean things like "do not advertise to peers" or "set local preference to 80." Communities attach policy without editing every router.
- **Weight** is a Cisco-only setting, not a BGP attribute. It is local to one router and is never sent to another. Higher is better. The default is 0, or 32768 for routes the router originated itself.
- A Cisco router chooses one **best path** per prefix. The first deciding steps, in order, are:
  1. Highest weight.
  2. Highest local preference.
  3. Routes originated by this router.
  4. Shortest AS_PATH.
  5. Lowest origin code (`i` before `e` before `?`).
  6. Lowest MED.
  7. An eBGP path over an iBGP path.
  8. The lowest IGP cost to the next hop.
  9. Tie-breakers, ending with the lowest router ID.
- Vendors follow RFC 4271 closely but add their own steps. Junos has no weight, for example. Check your platform's documentation for its full list.
- BGP only advertises its **best** path for a prefix to its peers, not every path it has learned.

### In practice
- Look at one prefix and the attributes of each path to it. The `>` marks the best path:

```
R1# show ip bgp
     Network          Next Hop     Metric LocPrf Weight Path
 * i 192.0.2.0/24     10.255.0.2        0    100      0 64497 64496 i
 *>  192.0.2.0/24     203.0.113.2       0             0 64496 i
```

- Detail for one prefix, including the reason one path lost:

```
R1# show ip bgp 192.0.2.0/24
```

- Many networks accept a **default route** from each provider instead of the full internet table. That keeps memory use small and leaves the attribute choice to a few routes.

### Common mistakes
- Setting MED and expecting it to change how your own AS exits. MED influences a neighbor's choice into your network.
- Believing weight can be sent to other routers. It never leaves the router where it is set.
- Comparing AS_PATH length and forgetting that LOCAL_PREF is checked first, so a longer path with a higher LOCAL_PREF wins.
- Assuming a router can tell its peers about all the paths it knows. It sends only the best one.

### Key terms
- **Path attribute**: a piece of information attached to a BGP route that is used in best-path selection.
- **LOCAL_PREF**: an attribute, shared inside one AS, that chooses the exit. Higher wins.
- **MED**: an attribute sent to a neighbor AS to suggest an entry point. Lower wins.
- **Community**: a tag attached to a route to signal policy.
- **Weight**: a Cisco-only, router-local preference. Higher wins.

## Lesson 5: Influence inbound and outbound traffic

With two providers, you will want to say which one carries traffic out, and which one brings it in. The two directions use different tools, and only one of them is under your full control.

### Key ideas
- **Outbound traffic** (leaving your network) is decided by **your** routers. You have full control. The standard tool is **LOCAL_PREF**: give the preferred provider's routes a higher value, and every router in the AS follows. For one router only, weight does the same.
- **Inbound traffic** (entering your network) is decided by **other** networks, using the routes you advertise. You can only **influence** it, by changing what the world sees.
- Ways to influence inbound traffic, from simple to complex:
  - **AS-path prepending**: repeat your own ASN several times in the AS_PATH you send to the provider you want used less. The path looks longer, so networks that compare path length prefer the other one.
  - **MED**: suggest to a neighbor with several links to you which link to enter by. It matters only if the provider honors it.
  - **Communities**: ask the provider, using its published communities, to lower its local preference for your routes on a link.
  - **More specific prefixes**: advertise two halves of your block, such as two `/25` prefixes, with each half preferred through a different link. Longest-prefix match wins before any attribute, so each half takes the link that advertises it. Many networks filter prefixes longer than `/24`, so a `/25` is not reliably accepted on the internet.
- Policy is applied with **route maps**, attached to a neighbor in the `in` direction (routes you receive) or the `out` direction (routes you send).
- After you change a policy, existing routes are not re-evaluated automatically. Request a **soft reset** to reapply it without dropping the session.
- **Do not become a transit network.** If you are connected to two providers and advertise everything you learn from one to the other, they will send each other's traffic through your link. Filter your outbound advertisements so that you announce only your own prefixes.

### In practice
- Prefer provider A for outbound traffic by raising LOCAL_PREF on routes learned from it:

```
route-map FROM-ISP-A permit 10
 set local-preference 200
!
router bgp 64500
 neighbor 203.0.113.2 route-map FROM-ISP-A in
```

- Make provider B less attractive for inbound traffic by prepending your ASN to what you send to it:

```
route-map TO-ISP-B permit 10
 set as-path prepend 64500 64500 64500
!
router bgp 64500
 neighbor 203.0.113.6 route-map TO-ISP-B out
```

- Announce only your own prefix to the providers, using a prefix list:

```
ip prefix-list MY-PREFIXES seq 5 permit 198.51.100.0/24
!
route-map TO-ISP-A permit 10
 match ip address prefix-list MY-PREFIXES
!
router bgp 64500
 neighbor 203.0.113.2 route-map TO-ISP-A out
```

- Apply a changed policy without resetting the session, then check the result:

```
R1# clear ip bgp 203.0.113.2 soft in
R1# clear ip bgp 203.0.113.6 soft out
R1# show ip bgp
```

### Common mistakes
- Prepending toward the provider you want to **use** more. A longer path makes it less attractive, not more.
- Expecting inbound control to be exact. A provider with a higher LOCAL_PREF for your routes on one link ignores your prepending.
- Forgetting the filter that stops transit, and quietly carrying a provider's traffic.
- Editing a route map and wondering why nothing changed. The policy applies only after a soft reset or the next UPDATE.
- Splitting a prefix smaller than `/24` and assuming the internet will accept it.

### Key terms
- **Route map**: a rule set that matches routes and changes their attributes.
- **AS-path prepending**: repeating your ASN in AS_PATH to make a route less attractive.
- **Prefix list**: a filter that matches routes by prefix and length.
- **Soft reset**: reapplying BGP policy without ending the session.
- **Transit**: carrying traffic between two other networks. A customer should not offer it by accident.

## Lesson 6: Troubleshoot BGP sessions

Most BGP faults fall into two stages. First, the session does not come up. Second, the session is up but a route is missing or not chosen. Work in that order.

### Key ideas
- A session passes through states: **Idle**, **Connect**, **Active**, **OpenSent**, **OpenConfirm** and **Established**. Only Established carries routes.
- **Active** does not mean working. It means the router is actively trying to open the TCP connection and has not succeeded. A session stuck in Idle or Active is a connection problem.
- **OpenSent** or **OpenConfirm** stuck for a while, or a session that bounces, points at a problem in the OPEN message or at timers.
- Common reasons a session does not come up:
  - **No reachability** to the neighbor address, or a wrong neighbor address.
  - An **access list or firewall** blocking TCP port 179 in either direction.
  - A **wrong `remote-as`**. The peer replies with a NOTIFICATION and the session closes.
  - **Neighbor statements are not mirrored**. Each side needs to point at the other's address.
  - eBGP peers **more than one hop away** with no `ebgp-multihop`.
  - Peering between loopbacks without **`update-source`**, so the packet comes from the wrong address.
  - A **password mismatch** when TCP MD5 authentication is set on one side only or differently on each.
  - An **unacceptable hold time**. Routers negotiate the lower of the two configured values, so a mismatch alone does not break the session, but a value of 1 or 2 seconds is rejected (RFC 4271). The Cisco default is 180 seconds, with keepalives every 60 seconds.
- Once the session is Established, the number in the **PfxRcd** column is how many prefixes the neighbor sent you.
- If a route is missing, check in order: is the neighbor sending it, did your inbound policy reject it, is it in the BGP table, is it the best path, and was it installed in the routing table? A route is not installed if another source has a lower administrative distance.
- A route you advertise might not appear at the neighbor. Check that the `network` prefix and mask match a routing table entry exactly, and that your outbound policy permits it.
- A BGP route can be in the table but unused when its **next hop is unreachable**. That is the classic iBGP symptom.

### In practice
- Start with the session summary. A number in the last column means Established. A state name means it is not:

```
R1# show ip bgp summary
Neighbor        V   AS MsgRcvd MsgSent TblVer InQ OutQ Up/Down  State/PfxRcd
203.0.113.2     4 64496      45      47      9   0    0 00:12:09          3
203.0.113.6       4 64497       0       0      1   0    0 never    Active
```

- Test reachability and the TCP port from the router:

```
R1# ping 203.0.113.6
R1# telnet 203.0.113.6 179
```

- Read why a session is failing:

```
R1# show ip bgp neighbors 203.0.113.6
R1# debug ip bgp events
```

- Use debug commands sparingly on a busy router, and turn them off when finished with `undebug all`.
- Check what you send and what you receive from one neighbor:

```
R1# show ip bgp neighbors 203.0.113.2 advertised-routes
R1# show ip bgp neighbors 203.0.113.2 routes
```

- If the neighbor's next hop is unreachable, test the route's next-hop address with `show ip route <next-hop>` and fix the IGP or add `next-hop-self`.

### Common mistakes
- Reading `Active` as "active and fine."
- Changing BGP settings before confirming that a plain `ping` and the TCP connection work.
- Blaming BGP for a missing route that was filtered by your own inbound route map.
- Leaving `debug` on in production.
- Forgetting that the other side is run by someone else, and that a session fault might be on their end. Check with the provider before changing your side repeatedly.

### Key terms
- **Established**: the BGP state in which the session is up and exchanging routes.
- **Active**: the BGP state in which the router is still trying to open the TCP connection.
- **NOTIFICATION**: the BGP message that reports an error and closes the session.
- **Hold time**: how long a router waits without a message before declaring the peer down.
- **PfxRcd**: the number of prefixes received from a neighbor, shown once the session is up.
