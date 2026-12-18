# Module 22: Routing Fundamentals

Switches move frames inside one network. Routers move packets between networks, and every one of them does it by looking up a destination in a table. If you can read that table and predict the router's choice, you can explain almost any "why did traffic go there?" ticket. This module covers how a router decides, how to read a routing table, longest prefix match, administrative distance and metrics, and the connected and local routes every router builds on its own. Examples use Cisco IOS and IOS XE; other platforms show the same ideas in different formats.

## Lesson 1: How routers make decisions

A router forwards each packet independently. It does not remember a conversation or know the whole path: it only picks the next hop.

### Key ideas
- A router receives a frame, strips the Layer 2 header, reads the **destination IP address**, finds the best match in its **routing table** and forwards the packet out the matching interface towards the **next hop**.
- It then builds a new Layer 2 header for the next link. The IP addresses stay the same (apart from NAT), but the MAC addresses change at every hop. The TTL (hop limit in IPv6) drops by 1.
- If no route matches and there is no default route, the router drops the packet and normally sends back an ICMP "destination unreachable".
- Routes come from three places: networks **directly connected** to the router's interfaces, **static routes** an administrator types in, and **dynamic routing protocols** such as OSPF or BGP.
- The routing table (the RIB) holds the best routes. The forwarding hardware uses a copy of it, such as Cisco Express Forwarding (CEF), to forward quickly.

### In practice
- To see the path a packet takes, trace it:

```
C:\> tracert 10.20.0.10
$ traceroute 10.20.0.10
```

- To ask a Linux host which route it would use for one destination, or to print a Windows host's whole routing table:

```
$ ip route get 10.20.0.10
C:\> route print
```

- On a Cisco router, ask directly what it would do with one address:

```
R1# show ip route 10.20.0.10
```

### Common mistakes
- Thinking a router knows the full path. It only knows the next hop; each router along the way decides again.
- Forgetting that routing is per direction. The reply can take a different path from the request, which breaks stateful firewalls and confuses troubleshooting.
- Checking only one router. A packet can fail on any hop, and the return route must exist too.

### Key terms
- **Routing table (RIB)**: the list of known networks and how to reach them.
- **Next hop**: the neighbouring router a packet is handed to.
- **Default route**: the route used when nothing more specific matches, written 0.0.0.0/0 for IPv4.
- **Hop**: one router the packet passes through.

## Lesson 2: Reading a routing table

A routing table is dense but regular. Once you know the columns, you can read one in seconds.

### Key ideas
- Each entry shows a **code** for where the route came from, the destination **prefix**, then, in square brackets, the **administrative distance and metric**, the **next hop** and the **exit interface**.
- Common IOS codes: `C` connected, `L` local, `S` static, `O` OSPF, `D` EIGRP, `B` BGP, `R` RIP, `*` the candidate default route.
- The header line "Gateway of last resort" tells you the default route's next hop, or says it is not set.
- A prefix with several next hops of equal cost is **equal-cost multipath** (ECMP): the router shares traffic across them.

### In practice
- A short IPv4 table on a branch router:

```
R1# show ip route
Codes: L - local, C - connected, S - static, O - OSPF

Gateway of last resort is 10.1.1.254 to network 0.0.0.0

S*    0.0.0.0/0 [1/0] via 10.1.1.254
      10.0.0.0/8 is variably subnetted, 4 subnets, 3 masks
C        10.1.1.0/24 is directly connected, GigabitEthernet0/0
L        10.1.1.1/32 is directly connected, GigabitEthernet0/0
O        10.2.0.0/16 [110/20] via 10.1.1.2, 00:12:40, GigabitEthernet0/0
S        10.2.5.0/24 [1/0] via 10.1.1.3
```

- Read the `O` line left to right: learned by OSPF, destination 10.2.0.0/16, administrative distance 110, metric 20, next hop 10.1.1.2, learned 12 minutes 40 seconds ago, out GigabitEthernet0/0.
- Useful filters: `show ip route ospf`, `show ip route static`, `show ip route 10.2.5.9` and `show ip route | include 10.2`. On Linux, `ip route show`. On Windows, `route print -4`.

### Common mistakes
- Reading the numbers in brackets as "cost" only. The first number is the administrative distance and the second is the metric.
- Ignoring the age of a dynamic route. A route that keeps resetting to seconds old means a flapping link.
- Assuming a missing route means a bad router. Check whether the neighbour is up and sending it.

### Key terms
- **Prefix**: a network written as address and length, like 10.2.0.0/16.
- **Gateway of last resort**: the router's default route.
- **ECMP**: using several equal-cost paths at once.
- **Route source code**: the letter showing how a route was learned.

## Lesson 3: Longest prefix match

When more than one route matches a destination, the router always picks the most specific one.

{{visual:longest-prefix-match}}

### Key ideas
- A route matches when the destination address falls inside its prefix. The router chooses the matching route with the **longest prefix length** (the largest mask). This rule comes first, before administrative distance or metric.
- A /32 beats a /24, which beats a /16, which beats the default route 0.0.0.0/0. The default route matches everything but loses to anything more specific.
- Take the table above and send a packet to 10.2.5.9. It matches 10.2.0.0/16 (OSPF), 10.2.5.0/24 (static) and 0.0.0.0/0. The /24 is longest, so the static route wins. Even if the /24 had come from OSPF and the /16 from a static route, the /24 would still win, because prefix length is checked first.
- Send to 10.2.9.9 instead: only the /16 and the default match, so OSPF is used.
- Send to 8.8.8.8: only the default route matches.

### In practice
- Work it out on paper: write the destination in binary, or simply ask whether it falls inside each prefix, then take the longest. For 10.2.5.9, 10.2.5.0/24 covers 10.2.5.0 to 10.2.5.255, so it matches.
- Confirm with the router: `show ip route 10.2.5.9` prints the route actually chosen.
- Longest match is how a more specific route can override a summary, or hijack traffic. Adding a /24 for part of a /16 sends only that /24 somewhere else.

### Common mistakes
- Choosing by administrative distance when the prefixes differ. Distance only breaks ties between routes to the **same** prefix.
- Forgetting the default route also matches. A stray 0.0.0.0/0 can hide a missing specific route, so traffic leaves by the wrong exit instead of failing.
- Misreading a mask and thinking a /23 covers a range it does not. Check the boundaries.

### Key terms
- **Longest prefix match**: choosing the matching route with the longest mask.
- **Specific route**: a route with a long prefix covering few addresses.
- **Summary route**: a short-prefix route covering many networks.
- **Route hijack**: traffic drawn off its normal path by a more specific route.

## Lesson 4: Administrative distance and metrics

Two different numbers decide between routes that match equally well. Do not mix them up.

### Key ideas
- **Administrative distance (AD)** ranks how much a router trusts a route **source**. Lower is more trusted. The router uses it when two sources offer a route to the exact same prefix.
- **Metric** ranks paths **within one routing protocol**. Lower is better. OSPF uses cost based on bandwidth, RIP uses hop count, EIGRP uses a composite of bandwidth and delay, BGP uses path attributes instead of a single number.
- Metrics from different protocols cannot be compared, which is why AD exists.
- Default Cisco administrative distances:

| Source | AD |
|---|---|
| Connected interface | 0 |
| Static route | 1 |
| eBGP | 20 |
| EIGRP (internal) | 90 |
| OSPF | 110 |
| IS-IS | 115 |
| RIP | 120 |
| EIGRP (external) | 170 |
| iBGP | 200 |

- Order of decision for one destination: longest prefix first, then lowest AD among routes to that prefix, then lowest metric within the winning protocol. Equal metrics give ECMP.
- A **floating static route** is a static route with a higher AD than a dynamic route, so it stays out of the table until the dynamic route disappears. It is a simple backup path.

### In practice
- Set an AD on a static route as its last argument:

```
R1(config)# ip route 10.2.0.0 255.255.0.0 10.1.1.4 130
```

- With OSPF at 110, this static route (AD 130) is hidden while OSPF has the prefix and appears when OSPF loses it.
- Other vendors use different numbers: Juniper calls it "preference" and uses different defaults, so check the platform before relying on a number.

### Common mistakes
- Comparing an OSPF metric with a RIP metric. They mean different things.
- Giving a floating static an AD lower than the dynamic protocol, so it replaces the preferred route immediately.
- Expecting AD to override longest prefix match. It does not.

### Key terms
- **Administrative distance**: how trusted a route source is. Lower wins.
- **Metric**: a protocol's measure of path quality. Lower wins.
- **Floating static route**: a backup static route with a higher AD.
- **Equal-cost multipath**: several best paths with the same metric.

## Lesson 5: Directly connected and local routes

Every router starts with routes it creates itself, and everything else is built on them.

### Key ideas
- When an interface has an IP address and is **up/up** (line protocol and interface both up), the router adds a **connected** route (`C`) for that subnet, with AD 0.
- Modern IOS and IOS XE also add a **local** route (`L`), a /32 for the interface's own address. This tells the router that packets for this address are for itself, not to be forwarded.
- If the interface goes down, both routes disappear. Static routes using it as the exit also leave the table.
- A static route needs a reachable next hop. If the router has no connected route covering the next-hop address, the static route is not installed.
- The same ideas apply to IPv6: connected routes are marked `C` and local routes `L` with /128 prefixes.

### In practice
- Check an interface and the routes it created:

```
R1# show ip interface brief
R1# show ip route connected
R1# show ip route local
```

- If a connected route is missing, check in order: is the interface up/up, does it have an address, is it in the right VRF, and does the cable or VLAN match the other side.
- Add a missing remote route with a static route, using the connected neighbour as next hop:

```
R1(config)# ip route 10.2.0.0 255.255.0.0 10.1.1.2
```

### Common mistakes
- Adding a static route to a next hop on a subnet the router is not connected to.
- Putting overlapping subnets on two interfaces. IOS refuses the second address, and where it is allowed the routing becomes ambiguous.
- Assuming a connected network is reachable. The route only proves the interface is up, not that anything answers on it.
- Assuming the remote router has a route back. Pings fail when the reply has nowhere to go.

### Key terms
- **Connected route**: a route created automatically for an interface's own subnet.
- **Local route**: a /32 (or /128) route for the interface's own address.
- **Up/up**: both the physical interface and its line protocol are working.
- **Next-hop reachability**: the router must be able to reach the next-hop address before using a route through it.


## Lesson 6: ECMP and CEF

A router often has more than one equally good path to a destination, and it must forward packets millions of times a second. Equal-cost multipath spreads traffic across the good paths, and Cisco Express Forwarding makes the forwarding fast.

### Key ideas
- **ECMP** (equal-cost multipath) means the routing table holds several routes to the same prefix with the same metric. The router installs all of them and shares traffic across them.
- Most platforms balance **per flow**, not per packet. A hash of fields such as source and destination IP address, protocol and ports picks the path, so all packets of one conversation take the same path and arrive in order. Many flows spread out roughly evenly, but one large flow still uses only one path.
- Routing protocols decide which routes are eligible. OSPF and EIGRP can install several equal-cost paths, and BGP needs multipath turned on. On Cisco IOS the default maximum is commonly four paths, and the `maximum-paths` command changes it. Check the platform documentation for the exact default.
- Static routes can also be equal cost: two static routes to the same prefix with the same administrative distance share traffic.
- **CEF** (Cisco Express Forwarding) is how Cisco routers and Layer 3 switches forward. It builds a **FIB** (forwarding information base) from the routing table and an **adjacency table** holding the next hop's Layer 2 rewrite information. Packets are forwarded by looking up the FIB, without a per-packet trip through the slower routing table.
- If a next hop has no adjacency (no resolved MAC address), packets to it cannot be forwarded properly, which is one reason ARP problems show up as routing problems. Other vendors use the same idea under different names, with a forwarding table built from the routing table and programmed into hardware.

### In practice
- See equal-cost routes in the routing table: the prefix lists more than one next hop, one per line.

```
R1# show ip route 10.20.0.0
R1# show ip cef 10.20.0.0 255.255.0.0 detail
R1# show ip cef exact-route 10.1.1.10 10.20.0.5
```

- The `exact-route` command shows which path a flow with the given source and destination addresses would take, which is useful for proving whether traffic is balanced.
- Allow up to eight equal-cost OSPF paths:

```
R1(config)# router ospf 1
R1(config-router)# maximum-paths 8
```

- CEF is on by default on modern IOS and IOS XE. Verify with `show ip cef summary`, and look at `show ip cef` and `show adjacency` when a destination is reachable in the routing table but traffic still fails.
- On Linux, `ip route show` lists multipath routes using the `nexthop via ...` form, and the `fib_multipath_hash_policy` sysctl controls which fields the hash uses.

### Common mistakes
- Expecting perfectly even use of equal links. Flow hashing balances many flows, not bytes.
- Assuming unequal links share traffic. Standard ECMP needs equal metrics, and sending traffic in proportion to bandwidth needs extra features.
- Forgetting that a failed path is removed and the remaining paths carry the extra load, which can overload them.
- Treating a correct routing table as proof that forwarding works. The FIB and adjacency tables must also be correct.

### Key terms
- **ECMP**: equal-cost multipath, using several equal-metric routes at once.
- **Per-flow load balancing**: choosing a path by hashing flow fields so a flow stays on one path.
- **CEF**: Cisco Express Forwarding, the fast forwarding method used on Cisco devices.
- **FIB**: the forwarding information base, built from the routing table.
- **Adjacency table**: next-hop Layer 2 rewrite information used by CEF.
