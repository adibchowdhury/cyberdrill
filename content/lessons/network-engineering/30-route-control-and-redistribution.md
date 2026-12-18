# Module 30: Route Control and Redistribution

Routing protocols decide what to advertise on their own, and sometimes that is not what you want. After a company buys another, two networks that run different protocols must exchange routes. A branch router should not tell the core about every internal prefix. This module covers the tools that give you control: prefix lists to describe a set of routes, route maps to match and change them, redistribution to move routes between protocols, filtering to stop routes that should not travel, and the safeguards that prevent loops. Examples use Cisco IOS and IOS XE with documentation and private addresses. The ideas apply to every vendor, although the syntax differs.

## Lesson 1: Prefix lists

Before you can filter or change routes, you need a precise way to say which routes you mean. A prefix list matches a route by its network address and its prefix length.

### Key ideas
- A **prefix list** is an ordered list of `permit` and `deny` entries. Each entry matches a network and, optionally, a range of prefix lengths. Entries are checked in sequence order, and the first match decides.
- A prefix list ends with an **implicit deny**. A route that matches no entry is denied. A list with no `permit` entry matches nothing.
- `ip prefix-list NAME permit 10.1.0.0/16` matches **exactly** `10.1.0.0/16`, no more and no less.
- **`ge`** (greater than or equal) and **`le`** (less than or equal) set a range of lengths. `10.1.0.0/16 le 24` matches `10.1.0.0/16` and any longer prefix inside it up to `/24`. `10.0.0.0/8 ge 16 le 24` matches prefixes inside `10.0.0.0/8` that are between `/16` and `/24` long.
- Two special entries are worth knowing. `0.0.0.0/0` matches only the **default route**. `0.0.0.0/0 le 32` matches **every** route.
- Sequence numbers can be left to count automatically, in steps of 5. Give them space so you can insert a line later.
- Prefix lists replaced most uses of standard access lists for routes. They match the prefix length as well as the address, and each line can be edited on its own.
- A prefix list does nothing alone. It is used by something else: a route map, a distribute list, or a BGP neighbor statement.

### In practice
- Permit only the company's two internal blocks, any length up to `/24`:

```
ip prefix-list INTERNAL seq 5 permit 10.1.0.0/16 le 24
ip prefix-list INTERNAL seq 10 permit 10.2.0.0/16 le 24
```

- Match only the default route:

```
ip prefix-list DEFAULT-ONLY seq 5 permit 0.0.0.0/0
```

- Check the list and how often each line matched:

```
R1# show ip prefix-list INTERNAL
ip prefix-list INTERNAL: 2 entries
   seq 5 permit 10.1.0.0/16 le 24 (hit count: 14, refcount: 1)
   seq 10 permit 10.2.0.0/16 le 24 (hit count: 9, refcount: 1)
```

- Test a prefix against a list before you apply it:

```
R1# show ip prefix-list INTERNAL 10.1.5.0/24
```

### Common mistakes
- Writing `permit 10.1.0.0/16` and expecting the `/24` subnets inside it to match. Without `le`, only the `/16` itself matches.
- Using `le 32` when you meant a tighter range, and permitting routes you wanted to stop.
- Forgetting the implicit deny, so a list with only `deny` lines blocks everything.
- Reusing sequence numbers so tightly that there is no room to insert a new line.

### Key terms
- **Prefix list**: an ordered filter that matches routes by prefix and prefix length.
- **`ge` / `le`**: keywords that set the shortest and longest prefix length a line accepts.
- **Implicit deny**: the hidden final rule that rejects anything not matched.
- **Hit count**: how many times a line has matched, shown by `show ip prefix-list`.

## Lesson 2: Route maps

A prefix list answers "is this the route I mean?" A route map goes further: it can match a route by several properties and then change it.

### Key ideas
- A **route map** is a list of numbered **statements**. Each statement has an action (`permit` or `deny`), optional **match** conditions, and optional **set** actions. Statements are checked in sequence order.
- If a statement's conditions match, its action applies and no later statement is checked. With `permit`, the `set` actions are applied. With `deny`, the route is rejected.
- A route map has an **implicit deny** at the end, as a prefix list does. A route that matches no statement is rejected.
- A `permit` statement with no `match` lines matches **everything**. It is the usual last line that lets everything else through.
- Matching logic: when one statement has **several different `match` lines**, all must be true (AND). When one `match` line lists **several values**, any one can be true (OR).
- Common `match` clauses: `ip address prefix-list` (the prefix), `tag` (a marker on the route), `interface` (the exit interface), `metric` and `route-type`.
- Common `set` clauses: `metric`, `metric-type`, `tag`, and for BGP, `local-preference` and `as-path prepend` as in module 28.
- Route maps are used in several places: when **redistributing**, as a BGP policy on a neighbor, and for **policy-based routing**, where a `deny` has a different meaning (use normal routing). In this module the use is routing policy.

### In practice
- Allow internal prefixes through, and set a tag on them:

```
route-map FROM-BRANCH permit 10
 match ip address prefix-list INTERNAL
 set tag 100
route-map FROM-BRANCH deny 20
```

- The final `deny 20` is optional because of the implicit deny, but writing it makes the intent plain.
- Read the route map's match and set clauses. The packet counter at the end only counts packets handled by policy-based routing, so it means nothing for redistribution or BGP policy:

```
R1# show route-map FROM-BRANCH
route-map FROM-BRANCH, permit, sequence 10
  Match clauses:
    ip address prefix-lists: INTERNAL
  Set clauses:
    tag 100
```

- To confirm a route map is doing its job, check `show ip prefix-list detail` (it shows hit counts per entry) and `show ip route` for the routes that should or should not appear.

### Common mistakes
- Leaving off the final `permit` and finding that everything else was silently dropped.
- Confusing AND with OR when a route map has several `match` lines.
- Naming a prefix list or route map that does not exist. A route map that refers to a missing list behaves differently by platform and software version, so check with `show route-map`.
- Using `deny` in a policy-routing route map and expecting the traffic to be dropped.

### Key terms
- **Route map**: an ordered set of match and set statements that filters and changes routes.
- **Match**: a condition a route must meet for a statement to apply.
- **Set**: an action that changes the route when its statement matches.
- **Tag**: a number attached to a route as a marker that other routers or route maps can test.

## Lesson 3: Redistribution between protocols

Two protocols do not exchange routes with each other. A router running both can take routes from one and advertise them into the other. This is redistribution.

### Key ideas
- **Redistribution** takes routes from a **source** (another protocol, static routes, or connected networks) and advertises them into the **destination** protocol, on a router that runs both. That router is the **boundary router**.
- It happens **one direction at a time**. Redistributing OSPF into EIGRP does not put EIGRP routes into OSPF. For a two-way exchange, configure both.
- Different protocols use different metrics. OSPF uses cost, EIGRP uses bandwidth and delay, and RIP uses hop count. They cannot be compared, so when you redistribute you must give the routes a **seed metric** (starting metric) that the destination protocol understands.
- Routes that are redistributed become **external routes** in the destination. They show as `O E2` or `O E1` in OSPF and `D EX` in EIGRP.
- OSPF has two external types. **Type 2 (E2)** keeps the same metric as it crosses the OSPF network, which is the default. **Type 1 (E1)** adds the internal cost to reach the boundary router, so routers close to a different boundary can pick the nearer exit.
- On Cisco IOS the `subnets` keyword is needed when redistributing into OSPF. Without it, only classful networks are redistributed and most subnets are missed.
- EIGRP needs a metric given in the command or by `default-metric`. The five values are bandwidth in kilobits per second, delay in tens of microseconds, reliability, load and MTU.
- **Administrative distance** applies to redistributed routes too. On Cisco IOS an external EIGRP route has a distance of **170**, an internal one 90, and OSPF 110. If the same prefix is available from two sources, the lower distance wins, whatever the metric.
- Redistributing **connected** or **static** routes is how a router announces networks that are not running the protocol, such as a link to a provider.

### In practice
- Redistribute EIGRP routes into OSPF as Type 1 externals with a seed cost of 20:

```
router ospf 1
 redistribute eigrp 100 subnets metric 20 metric-type 1
```

- Redistribute OSPF routes into EIGRP with a seed metric: bandwidth 10000 kb/s, delay 100 (units of 10 microseconds), reliability 255, load 1, MTU 1500:

```
router eigrp 100
 redistribute ospf 1 metric 10000 100 255 1 1500
```

- See the result. In OSPF the routes appear as external, and in EIGRP as `D EX`:

```
R2# show ip route ospf
O E1  10.50.0.0/16 [110/40] via 10.0.0.1, 00:02:10, GigabitEthernet0/0
R3# show ip route eigrp
D EX  10.60.0.0/16 [170/2560512] via 10.0.1.1, 00:01:47, GigabitEthernet0/1
```

- Confirm what a router is redistributing:

```
R1# show ip protocols
```

### Common mistakes
- Redistributing into OSPF without `subnets`, and seeing only some routes arrive.
- Redistributing into EIGRP or RIP without a metric, so the routes are never advertised.
- Expecting redistribution to be two-way after configuring one direction.
- Redistributing a protocol's routes into itself, for example BGP into BGP.
- Not accounting for administrative distance, which can make the redistributed route lose to the original.

### Key terms
- **Redistribution**: advertising routes learned from one source into another routing protocol.
- **Boundary router**: a router that runs both protocols and does the redistributing.
- **Seed metric**: the starting metric a redistributed route is given in its new protocol.
- **External route**: a route that entered a protocol by redistribution (`O E1`, `O E2`, `D EX`).

## Lesson 4: Route filtering

Redistribution can bring in more routes than you want. Filtering lets only the right ones travel.

### Key ideas
- You filter to keep **internal detail private**, to stop **bad or unexpected routes** (a wrong default route from an acquired network), to keep **routing tables small**, and to protect against **mistakes** such as an overlapping prefix.
- The place to filter matters. The most precise method is a **route map on the redistribute command**, which decides exactly which routes enter the destination protocol.
- A **distribute list** filters routes sent or received by a routing process. It refers to a prefix list or access list, and can be applied to all interfaces of the process or to one interface, in the `in` or `out` direction.
- **Link-state protocols behave differently.** An OSPF distribute list `in` blocks routes from being installed in the **local** routing table, but the LSAs are still flooded and neighbors still hold them. You cannot hide a route from other routers in the same area with a distribute list. Filter where routes enter OSPF (redistribution) or at an ABR instead.
- Distance-vector protocols such as EIGRP and RIP can filter what a router tells its neighbors, so a distribute list `out` is effective there.
- **Summarize** where you can. Advertising one summary route instead of many specifics both filters detail and shrinks the table. Module 26 showed this for OSPF.
- Prefer filtering by **prefix list** over broad matches. Be careful with the default route: most filters should state clearly whether `0.0.0.0/0` is allowed.
- After a change, look at both the protocol's table and the routing table. A route can be learned and then not installed.

### In practice
- Redistribute into OSPF only the acquired company's block, using a route map and prefix list:

```
ip prefix-list ACQUIRED seq 5 permit 172.20.0.0/16 le 24
!
route-map EIGRP-TO-OSPF permit 10
 match ip address prefix-list ACQUIRED
 set metric-type 1
!
router ospf 1
 redistribute eigrp 100 subnets route-map EIGRP-TO-OSPF
```

- Stop a router from installing a bad default route learned from an EIGRP neighbor:

```
ip prefix-list NO-DEFAULT seq 5 deny 0.0.0.0/0
ip prefix-list NO-DEFAULT seq 10 permit 0.0.0.0/0 le 32
!
router eigrp 100
 distribute-list prefix NO-DEFAULT in GigabitEthernet0/1
```

- Verify:

```
R1# show ip route 172.20.0.0
R1# show ip protocols
```

### Common mistakes
- Using a distribute list to hide an OSPF route from other routers. It only changes the local table.
- Filtering with a broad `le 32` entry, so unwanted routes still pass.
- Filtering on the wrong router or in the wrong direction. `in` is what arrives, and `out` is what leaves.
- Forgetting that the default route may need an explicit permit.
- Changing a filter in production and not checking `show ip route` afterwards.

### Key terms
- **Distribute list**: a filter on the routes a routing process sends or receives.
- **Route filtering**: controlling which routes are allowed to be advertised, accepted or redistributed.
- **Summarization**: replacing several specific routes with one covering route.
- **Direction (`in` / `out`)**: whether a filter applies to routes received or routes sent.

## Lesson 5: Avoid redistribution loops

Redistribution in one place is easy to reason about. Redistribution in two places, in both directions, can make a route leave a network and come back by the wrong door.

{{visual:redistribution-loop-tags}}

### Key ideas
- A **redistribution loop** occurs when a route is redistributed from protocol A into B at one router and then back into A at another. The route comes back as an external route with the wrong metric, and some routers pick a worse or looping path.
- Typical result: **suboptimal routing** (traffic takes a longer path through the other network) or a **routing loop** that drops traffic.
- Because metrics are not comparable and administrative distance decides between protocols, a copy that returns can win against the original.
- The simplest safeguard is to **redistribute at one point only**. With one boundary router there is no second place for a route to re-enter. The cost is a single point of failure.
- With two boundary routers, you need to stop routes from going back where they came from. **Route tags** do this:
  1. When redistributing from A into B, **set a tag** on every route.
  2. When redistributing from B into A, **deny any route that carries that tag**.
  3. Do the same in the other direction with a different tag.
- Other safeguards: filter by **prefix list** so only the networks that belong to the other side are redistributed, redistribute **summaries** instead of specifics, and **set metrics deliberately** so that the original route is preferred.
- **Test failure cases.** A design that works when everything is up can loop only when one link fails. Document where redistribution happens and why.
- Plan redistribution as a temporary measure in a merger when you can. Long term, one protocol across the combined network is easier to run.

### In practice
- Two boundary routers join OSPF and EIGRP. Each tags what it redistributes and refuses what carries the other direction's tag:

```
route-map OSPF-TO-EIGRP deny 10
 match tag 100
route-map OSPF-TO-EIGRP permit 20
 set tag 110
!
route-map EIGRP-TO-OSPF deny 10
 match tag 110
route-map EIGRP-TO-OSPF permit 20
 set tag 100
!
router eigrp 100
 redistribute ospf 1 metric 10000 100 255 1 1500 route-map OSPF-TO-EIGRP
router ospf 1
 redistribute eigrp 100 subnets route-map EIGRP-TO-OSPF
```

- Routes that started in OSPF and entered EIGRP carry tag 110. The other boundary router will not send them back into OSPF. Routes that started in EIGRP carry tag 100 and will not return to EIGRP.
- Check that tags are on the routes:

```
R2# show ip route 10.50.0.0
Routing entry for 10.50.0.0/16
  Route tag 110
```

- Test by shutting a link and checking that the routing table and a traceroute still look right:

```
R2# traceroute 10.50.1.1
```

### Common mistakes
- Redistributing in both directions at two routers with no tags or filters.
- Adding a tag in one direction and forgetting the matching `deny` in the other.
- Testing only the normal state, and finding the loop during an outage.
- Filtering with a prefix list that is too broad to stop the returning route.
- Leaving a temporary merger redistribution in place for years with no documentation.

### Key terms
- **Redistribution loop**: a route that returns to its original protocol through a second boundary router.
- **Route tag**: a number attached to a route that route maps can match, used to mark where it came from.
- **Suboptimal routing**: traffic using a longer path than necessary because of how routes were learned.
- **Single point of redistribution**: using one boundary router so a route cannot re-enter.

## Lesson 6: Policy-based routing

Everything so far changed which routes a router learns. Sometimes the question is different: a particular kind of traffic must leave by a different path than the routing table would choose. **Policy-based routing (PBR)** makes the forwarding decision from something other than the destination address alone.

### Key ideas
- Normal routing looks only at the **destination** address and picks the longest matching route. **PBR** can also look at the **source** address, the protocol, the port numbers or the packet size, and then choose a next hop for matching packets.
- PBR is built from tools you already know. An **access list** (or prefix list for sources) says which packets to match. A **route map** holds the `match` and the `set ip next-hop` action. The route map is applied to the **incoming interface** with `ip policy route-map`.
- PBR acts on packets as they **arrive** on an interface. It does not affect traffic the router itself generates unless you configure `ip local policy route-map`.
- A route map has an implicit deny at the end. In PBR, a packet that matches no clause is **not dropped**. It is routed normally by the routing table. A `deny` clause also means "route this packet normally", not "discard it".
- Typical uses: send guest traffic out a cheaper internet link, send one department through a firewall or inspection device, or steer backup traffic over a slow link and leave the fast link for users.
- PBR is **hop by hop**. Each router decides on its own, and it only works if every router on the path has a matching policy. A different policy on the next router can send packets back, which creates a loop.
- If the next hop in a PBR rule is unreachable, the router may fall back to the routing table, depending on the platform. To make the policy follow the health of the link, tie the next hop to a tracked object, for example one driven by an IP SLA probe. Without that, PBR can keep sending traffic to a dead path.
- PBR is powerful but hard to see. The routing table does not show it. Document every policy and keep the number small. When a design needs many policies, a routing protocol, a VRF or an SD-WAN overlay is usually clearer.

### In practice
- Send the guest network's traffic out the backup internet link at `203.0.113.2` and leave everything else on the normal route:

```
ip access-list extended GUEST-NET
 permit ip 10.40.0.0 0.0.255.255 any
!
route-map GUEST-OUT permit 10
 match ip address GUEST-NET
 set ip next-hop 203.0.113.2
!
interface GigabitEthernet0/1
 description Guest VLAN gateway
 ip policy route-map GUEST-OUT
```

- Make the policy follow the health of the link, using a tracked IP SLA probe:

```
ip sla 10
 icmp-echo 203.0.113.2
 frequency 10
ip sla schedule 10 life forever start-time now
track 10 ip sla 10 reachability
!
route-map GUEST-OUT permit 10
 match ip address GUEST-NET
 set ip next-hop verify-availability 203.0.113.2 10 track 10
```

- Check what the policy is doing:

```
R1# show route-map GUEST-OUT
R1# show ip policy
R1# debug ip policy
```

Use `debug` only briefly and on a quiet device, because it prints a line for every packet.

- If a policy seems to be ignored, confirm that it is applied on the interface where the traffic **enters** the router, that the access list matches the real source addresses, and that the next hop is reachable.

### Common mistakes
- Applying the policy on the outgoing interface instead of the incoming one.
- Assuming a packet that matches no clause is dropped. It is routed normally.
- Setting a next hop with no tracking, so traffic keeps going to a failed link.
- Configuring PBR on one router and forgetting that the next router routes by its own table, so the return traffic takes a different path.
- Building many overlapping policies that nobody can read, instead of fixing the routing design.

### Key terms
- **Policy-based routing (PBR)**: choosing a next hop from packet properties other than the destination address.
- **`ip policy route-map`**: the interface command that applies a route map to arriving packets.
- **`set ip next-hop`**: the route map action that names the next hop for matching packets.
- **Local policy**: a policy applied to traffic generated by the router itself, with `ip local policy route-map`.
- **Tracked object**: a health check, such as an IP SLA probe, that tells a policy whether its next hop is usable.
