# Module 28: Route Control and Redistribution

Routing protocols decide which routes to learn, but you often need to decide which routes a router is *allowed* to learn or share. This module covers the tools for that control: prefix lists to match addresses, route maps to match and change routes, redistribution to move routes from one routing source into another, and the filters and tags that keep it safe. The scenario is a merger, where your OSPF network must exchange routes with a company that runs EIGRP, a Cisco-developed protocol described in RFC 7868. Examples use Cisco IOS and IOS XE syntax; other vendors call these tools routing policies and use different commands for the same ideas. Addresses are from private ranges.

## Lesson 1: Prefix lists

Before a router can filter routes, it needs a way to describe which routes it means. An access list can match addresses, but a **prefix list** is built for routes: it matches both the network address and the prefix length.

### Key ideas
- A prefix list is an ordered list of `permit` and `deny` entries, each with a sequence number. The router reads them from the lowest number up and stops at the first match.
- At the end of every prefix list is an **implicit deny**: a route that matches no entry is denied.
- By default an entry matches one prefix **exactly**. `10.1.0.0/16` matches only `10.1.0.0/16`.
- The keywords `ge` (greater than or equal to) and `le` (less than or equal to) set a range of prefix lengths:
  - `10.0.0.0/8 le 24` matches any prefix inside `10.0.0.0/8` with a length from 8 to 24.
  - `10.0.0.0/8 ge 24 le 24` matches only the `/24`s inside `10.0.0.0/8`.
  - `0.0.0.0/0` alone matches only the default route. `0.0.0.0/0 le 32` matches every route.
- Give entries sequence numbers in steps of 5 or 10 so you can insert one later.
- Prefix lists do nothing on their own. They are used by something else: a route map, a BGP neighbor, or a distribute list (Lesson 4).

### In practice
- Permit the company's internal ranges, and allow nothing else:

```text
ip prefix-list ALLOW-INTERNAL seq 5 permit 10.10.0.0/16 le 24
ip prefix-list ALLOW-INTERNAL seq 10 permit 10.20.0.0/16 le 24
```

- Match only the default route:

```text
ip prefix-list DEFAULT-ONLY seq 5 permit 0.0.0.0/0
```

- Check the list, and see how many times each entry has matched:

```text
Router# show ip prefix-list ALLOW-INTERNAL
ip prefix-list ALLOW-INTERNAL: 2 entries
   seq 5 permit 10.10.0.0/16 le 24
   seq 10 permit 10.20.0.0/16 le 24
```

### Common mistakes
- Forgetting the implicit deny, so a list with only `deny` entries blocks everything.
- Writing `10.0.0.0/8` and expecting it to match every route inside the range. Without `le` it matches only the `/8`.
- Using `ge` and `le` values that do not make sense. The prefix length must be less than `ge`, and `ge` must be less than or equal to `le`.
- Using an access list to match routes when a prefix list is clearer and easier to read.

### Key terms
- **Prefix list**: an ordered list that permits or denies routes by network address and prefix length.
- **Implicit deny**: the unwritten deny at the end of a list.
- **ge / le**: keywords that set the lowest and highest prefix length to match.
- **Sequence number**: the number that sets the order of entries.

## Lesson 2: Route maps

A prefix list answers yes or no. A **route map** can also *change* the route: it decides which routes it applies to, and then what to do to them.

### Key ideas
- A route map has a name and one or more **clauses**. Each clause has a sequence number, an action (`permit` or `deny`), `match` conditions and `set` actions.
- The router checks clauses from lowest sequence number up. For each route:
  - If the route matches the clause and the action is `permit`, the `set` actions are applied and processing stops.
  - If it matches and the action is `deny`, the route is rejected.
  - If it does not match, the next clause is checked.
- A route map has an **implicit deny** at the end too. A route matching no clause is rejected. End with a `permit` clause with no `match` to allow everything else.
- A clause with no `match` line matches every route.
- Common `match` conditions: `match ip address prefix-list <name>`, `match tag <value>`, `match interface <name>`, `match metric <value>`.
- Common `set` actions: `set metric`, `set metric-type`, `set tag`, `set local-preference` and `set as-path prepend` (the last two apply to BGP).
- Route maps are used in redistribution (Lesson 3), in BGP policy (Module 27) and elsewhere. In policy-based routing, a route map matches *traffic* with an access list, not routes.

### In practice
- Allow only the internal ranges, give them a tag and a metric, and drop the rest:

```text
route-map FROM-PARTNER permit 10
 match ip address prefix-list ALLOW-INTERNAL
 set tag 200
 set metric 50
```

- Deny one network, and permit everything else:

```text
ip prefix-list LAB seq 5 permit 10.20.99.0/24
!
route-map NO-LAB deny 10
 match ip address prefix-list LAB
route-map NO-LAB permit 20
```

- See the result:

```text
Router# show route-map NO-LAB
route-map NO-LAB, deny, sequence 10
  Match clauses:
    ip address prefix-lists: LAB
route-map NO-LAB, permit, sequence 20
  Match clauses:
  Set clauses:
```

### Common mistakes
- Leaving off the final catch-all `permit` clause and accidentally dropping every other route.
- Defining a route map and never applying it. It does nothing until a redistribute command, neighbor or other feature uses it.
- Spelling a prefix list or route map name differently in the command that uses it, so it refers to a list that does not exist. Check with `show` after a change.
- Using a `deny` clause and expecting the `set` actions in it to run. They do not.

### Key terms
- **Route map**: a named, ordered set of match and set rules for routes.
- **Clause**: one numbered entry of a route map.
- **Match**: the condition that selects the routes a clause applies to.
- **Set**: the action that changes an attribute of the matched routes.

## Lesson 3: Redistribution between protocols

Each routing protocol keeps its own table of routes. **Redistribution** is how a router takes routes learned from one source and advertises them into another. It is needed after a merger, with a migration from one protocol to another, and when you want static or connected routes advertised.

### Key ideas
- Redistribution happens on a router that runs both protocols. It is configured under the receiving protocol: you ask the receiving protocol to bring in routes from the source.
- Only routes that are **already in the routing table** from the source are redistributed. If the router does not have a route from OSPF, it cannot hand it to EIGRP.
- Metrics do not translate. OSPF uses cost, EIGRP a composite of bandwidth and delay, RIP a hop count. You must give redistributed routes a **seed metric**, or a default is used:
  - OSPF gives redistributed routes a default metric of 20 (1 for BGP routes) and marks them **external**. The default type is **E2**, which keeps the same cost across the area. E1 adds the internal cost as the route is carried. They show as `O E2` and `O E1`.
  - EIGRP does not use a default seed metric for routes from another protocol (other than from another EIGRP process), so you must set one with `metric` or `default-metric`.
  - RIP also needs a metric. Without one the routes are considered unreachable.
- OSPF redistribution needs the `subnets` keyword, or only classful networks are redistributed.
- Redistributed routes get a different **administrative distance**. In Cisco IOS an internal EIGRP route has 90, OSPF 110, and an external EIGRP route 170.
- `redistribute connected` and `redistribute static` bring in directly connected networks and static routes. They are the usual way to advertise a network that has no `network` statement.
- Use a route map on the redistribution to control which routes pass and to set their metric and tag.

### In practice
- Redistribute the partner's EIGRP routes into OSPF, with the filter from Lesson 2:

```text
router ospf 1
 redistribute eigrp 100 subnets route-map FROM-PARTNER
```

- Redistribute OSPF into EIGRP. The metric values are bandwidth in kilobits per second, delay in tens of microseconds, reliability, load and MTU:

```text
router eigrp 100
 redistribute ospf 1 metric 100000 100 255 1 1500
```

- Check the result on a router inside OSPF. The `E2` routes came from outside:

```text
Router# show ip route ospf
O E2  10.20.1.0/24 [110/50] via 10.0.0.2, 00:02:10, GigabitEthernet0/0
Router# show ip ospf database external
Router# show ip protocols
```

### Common mistakes
- Redistributing without a metric, so EIGRP or RIP routes are never installed.
- Leaving out `subnets` in OSPF, so only a few routes arrive.
- Redistributing everything, including routes you did not intend to share. Always filter.
- Redistributing a large table into a protocol that cannot cope with its size, such as the full internet table into OSPF.
- Forgetting that a route first has to exist in the routing table of the redistributing router.

### Key terms
- **Redistribution**: advertising routes learned by one routing source into another.
- **Seed metric**: the starting metric given to a redistributed route.
- **E1 / E2**: the two types of OSPF external route, differing in how the metric is carried.
- **Autonomous system boundary router (ASBR)**: an OSPF router that injects external routes.

## Lesson 4: Route filtering

Filtering controls which routes a router accepts from a neighbor and which it advertises to one. It protects your network from bad information, and keeps private networks private.

### Key ideas
- Filtering can happen in two places:
  - **Inbound**: routes you receive. A filtered route is not used.
  - **Outbound**: routes you send. A filtered route is not told to the neighbor.
- A **distribute list** applies a prefix list (or access list) to a routing protocol, inbound or outbound, on one interface or for the whole process:
  - `distribute-list prefix <name> in [interface]`
  - `distribute-list prefix <name> out [interface]`
- OSPF behaves differently from distance vector protocols, because every router in an area must have the same database. An inbound distribute list in OSPF stops a route from being installed in the **local** routing table but does not stop it reaching neighbors. To control what leaves an area, filter at the ABR (`area <id> filter-list prefix ...` or `area range ... not-advertise`), and to control what is injected from outside, filter at the ASBR with the redistribution route map.
- In EIGRP and RIP, distribute lists filter what is sent or received, which is what most people expect.
- For BGP, filtering is attached to a neighbor with `neighbor <ip> prefix-list <name> in|out` or a route map (Module 27).
- Typical filtering goals:
  - Do not accept your own prefixes back from a partner.
  - Do not advertise private or lab networks to a partner.
  - Accept only the specific prefixes the partner is expected to send.
- Check the filter by the result, not only the configuration: look at what the neighbor receives and what your routing table contains.

### In practice
- Accept only the partner's expected prefixes from an EIGRP neighbor on one interface:

```text
ip prefix-list PARTNER-IN seq 5 permit 10.20.0.0/16 le 24
!
router eigrp 100
 distribute-list prefix PARTNER-IN in GigabitEthernet0/1
```

- Keep a lab network out of what you send to the partner:

```text
ip prefix-list NO-LAB-OUT seq 5 deny 10.10.99.0/24
ip prefix-list NO-LAB-OUT seq 10 permit 0.0.0.0/0 le 32
!
router eigrp 100
 distribute-list prefix NO-LAB-OUT out GigabitEthernet0/1
```

- Verify:

```text
Router# show ip protocols
Router# show ip route eigrp
Router# show ip prefix-list NO-LAB-OUT
```

### Common mistakes
- Filtering a prefix list that ends without a catch-all `permit`, which drops every other route as well.
- Expecting an OSPF distribute list to stop a neighbor learning a route. It only affects the local routing table.
- Filtering on the wrong interface or in the wrong direction.
- Filtering only on one side and assuming it protects both. Filter on each router that needs it.
- Not checking the neighbor afterwards. A route can look filtered on your router and still arrive by another path.

### Key terms
- **Distribute list**: a filter that applies a prefix list or access list to routing updates.
- **Inbound filter**: a filter on routes received from a neighbor.
- **Outbound filter**: a filter on routes advertised to a neighbor.
- **ABR**: area border router, where OSPF routes can be filtered between areas.

## Lesson 5: Avoid redistribution loops

Redistribution in one direction at one router is simple. The danger starts when routes are redistributed **both ways**, or at **more than one** router. A route can then leave a protocol, return through another router, and be preferred over the original. That can cause routing loops or suboptimal paths.

### Key ideas
- With **mutual redistribution** at two points, a route that began in OSPF can be redistributed into EIGRP at router R1 and come back into OSPF at R2. R2 now holds the same destination from two protocols and chooses by administrative distance, not by whether the path is good. Traffic can take a poor route or loop between R1 and R2.
- Metrics are lost on every crossing, and administrative distance is only a local rule. Together these let a router prefer the wrong copy.
- Ways to prevent loops:
  - **Redistribute in one direction only**, and use a default route in the other. A small partner network does not need every route.
  - **Use a single redistribution point** where possible.
  - **Tag and filter**: on redistribution, set a tag that records where a route came from, and deny routes with the other protocol's tag at the next crossing.
  - **Filter with prefix lists** so only the networks that belong to each side are allowed in each direction.
  - **Summarize** at the boundary so there is less to redistribute.
- A **tag** is a number carried with the route and has no effect on routing by itself. Both OSPF external routes and EIGRP external routes can carry one.
- Always verify after the change: check the routing tables on routers on both sides, and trace the path.

### In practice
- Tag OSPF routes as they enter EIGRP, tag EIGRP routes as they enter OSPF, and refuse to pass back a route that came from the other side:

```text
route-map OSPF-TO-EIGRP deny 10
 match tag 100
route-map OSPF-TO-EIGRP permit 20
 set tag 200
!
route-map EIGRP-TO-OSPF deny 10
 match tag 200
route-map EIGRP-TO-OSPF permit 20
 set tag 100
!
router eigrp 100
 redistribute ospf 1 metric 100000 100 255 1 1500 route-map OSPF-TO-EIGRP
router ospf 1
 redistribute eigrp 100 subnets route-map EIGRP-TO-OSPF
```

- How it works: a route from OSPF enters EIGRP with tag 200, and `EIGRP-TO-OSPF` denies tag 200, so it can never return to OSPF. A route from EIGRP enters OSPF with tag 100, and `OSPF-TO-EIGRP` denies tag 100, so it can never return to EIGRP. Routes that began in each protocol have no tag and pass normally.
- Verify, and trace:

```text
Router# show ip route 10.20.1.0
Router# show ip ospf database external
Router# traceroute 10.20.1.10
```

- Test on the lab first. A loop in a live merger can take down both networks.

### Common mistakes
- Redistributing both ways at two routers with no tags or filters.
- Setting tags but never matching on them.
- Mixing up which tag belongs to which direction. Write the plan down first.
- Trusting administrative distance to sort it out.
- Forgetting that a failure at one redistribution point can change the behavior of the other.

### Key terms
- **Mutual redistribution**: redistributing routes in both directions between two protocols.
- **Route tag**: a number attached to a route so later policy can identify its origin.
- **Routing loop**: a state where packets circle between routers and never arrive.
- **Suboptimal routing**: traffic taking a longer or poorer path than necessary.
