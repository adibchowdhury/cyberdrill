# Module 30: Route Control and Redistribution

Routing protocols decide what to advertise on their own, and sometimes that is not what you want. After a company buys another, two networks that run different protocols must exchange routes. A branch router should not tell the core about every internal prefix. This module covers the tools that give you control: prefix lists to describe a set of routes, route maps to match and change them, redistribution to move routes between protocols, filtering to stop routes that should not travel, and the safeguards that prevent loops. Examples use Cisco IOS and IOS XE with documentation and private addresses. The ideas apply to every vendor, although the syntax differs.

## Lesson 1: Prefix lists

Suppose your company has just bought a smaller firm. Its network uses the private block 172.20.0.0/16, yours uses 10.1.0.0/16 and 10.2.0.0/16, and you now have to join them. Before you can say "advertise only the other firm's routes" or "never accept a default route from them", you need a precise way to describe a group of routes. That is the job of a **prefix list**. After this lesson you will be able to write one, predict exactly which routes it matches, and test it before using it.

### What a route looks like to a filter

A route has two parts that matter for filtering: the **network address** and the **prefix length**, such as 10.1.5.0 and /24. The prefix length says how many bits of the address identify the network, so /24 is a smaller block than /16. Two routes can start with the same address and still be different routes: 10.1.0.0/16 covers 65,536 addresses, while 10.1.0.0/24 is one small subnet inside it. A good filter has to tell them apart, and that is why older filters based on access lists, which look at addresses but are clumsy about lengths, have mostly been replaced by prefix lists for this work.

### How a prefix list is read

A prefix list is an ordered list of lines, each marked `permit` or `deny`. The router checks a route against the lines in order of their **sequence numbers**, and the first line that matches decides the outcome. If no line matches, the route is denied, because every prefix list ends with a hidden **implicit deny**. This has a trap: a list that contains only `deny` lines blocks everything, since nothing ever permits a route. If you want "block this one route, allow the rest", you need an explicit permit line at the end.

Leave gaps between sequence numbers: write your own in steps of 5 (5, 10, 15 and so on). When you later need a line between 5 and 10, you can add it as 7 without retyping the list.

### Matching exactly, or a range

A plain line matches one route and nothing else. `ip prefix-list INTERNAL seq 5 permit 10.1.0.0/16` matches the route 10.1.0.0/16 only. The /24 subnets inside it, such as 10.1.5.0/24, do not match, which surprises many beginners.

To match a range of lengths, add **`ge`** (greater than or equal) and **`le`** (less than or equal). They set the shortest and longest prefix length the line accepts, counted inside the block you wrote. `10.1.0.0/16 le 24` matches 10.1.0.0/16 and any longer prefix inside it up to /24, so 10.1.5.0/24 matches and 10.1.5.0/25 does not. `10.0.0.0/8 ge 16 le 24` matches only prefixes inside 10.0.0.0/8 that are between /16 and /24 long. If you give `le` alone, the lower end is the length you wrote; if you give `ge` alone, the upper end is /32.

Two special lines are worth remembering. `0.0.0.0/0` with no `ge` or `le` matches only the **default route**, the route of last resort. `0.0.0.0/0 le 32` matches every route. These two lines appear in many real filters: the first to find a default route, the second as a catch-all permit at the end.

### Working through an example

Take the list INTERNAL with two lines: `permit 10.1.0.0/16 le 24` and `permit 10.2.0.0/16 le 24`. Test four routes in your head. The route 10.1.5.0/24 is inside 10.1.0.0/16 and its length, 24, is not above the limit, so line 5 permits it. The route 10.2.0.0/16 itself matches line 10. The route 10.1.5.128/25 is inside the block but longer than /24, so no line matches and the implicit deny rejects it. The route 172.20.0.0/16 is outside both blocks, so it is rejected too. Doing this by hand before you type the command catches most mistakes, and `show ip prefix-list` with a prefix confirms your answer.

### Where a prefix list is used

A prefix list does nothing on its own. It is a definition that other features refer to. A **route map** (next lesson) uses it to pick routes to change. A **distribute list** (lesson 4) uses it to filter what a routing process sends or receives. A BGP neighbor can use it to limit what is accepted from a provider. Because the same list can serve several of these, give it a name that says what it describes, such as INTERNAL or ACQUIRED, not where it is used.

Compared with an access list, a prefix list lets you edit a single line without deleting the list, and its `ge` and `le` keywords express length ranges directly. For routes, prefer it.

### In practice

Permit only the company's two internal blocks, with any length up to /24:

```
ip prefix-list INTERNAL seq 5 permit 10.1.0.0/16 le 24
ip prefix-list INTERNAL seq 10 permit 10.2.0.0/16 le 24
```

Match only the default route:

```
ip prefix-list DEFAULT-ONLY seq 5 permit 0.0.0.0/0
```

Check a list and how often each line matched. The hit count tells you whether a line is doing anything, and `refcount` shows how many features refer to the list:

```
R1# show ip prefix-list INTERNAL
ip prefix-list INTERNAL: 2 entries
   seq 5 permit 10.1.0.0/16 le 24 (hit count: 14, refcount: 1)
   seq 10 permit 10.2.0.0/16 le 24 (hit count: 9, refcount: 1)
```

Test a prefix against a list before you apply it. The router prints the line that matches, or nothing if none does, which means the implicit deny would apply:

```
R1# show ip prefix-list INTERNAL 10.1.5.0/24
```

### Common mistakes

- Writing `permit 10.1.0.0/16` and expecting the /24 subnets inside it to match. Without `le`, only the /16 itself matches.
- Using `le 32` when you meant a tighter range, and permitting routes you wanted to stop.
- Forgetting the implicit deny, so a list with only `deny` lines blocks everything.
- Numbering lines 1, 2, 3 so there is no room to insert a new line.

### Key ideas

- A prefix list matches routes by network address and prefix length.
- Lines are checked in sequence order, the first match decides, and an implicit deny ends the list.
- A plain line matches exactly one prefix; `ge` and `le` set a range of lengths.
- `0.0.0.0/0` is only the default route; `0.0.0.0/0 le 32` is every route.
- A prefix list must be referred to by a route map, distribute list or neighbor statement to have any effect.

### Key terms

- **Prefix list**: an ordered filter that matches routes by prefix and prefix length.
- **`ge` / `le`**: keywords that set the shortest and longest prefix length a line accepts.
- **Implicit deny**: the hidden final rule that rejects anything not matched.
- **Hit count**: how many times a line has matched, shown by `show ip prefix-list`.

## Lesson 2: Route maps

A prefix list answers one question: "is this the route I mean?" Often you need more. You want to match a route and then do something to it: mark it, change its metric, or let it through while blocking its neighbors. A **route map** does this. It is the control tool you will use more than any other in this module, because redistribution, BGP policy and policy-based routing all depend on it. By the end you will be able to read a route map, predict what happens to a given route, and avoid its most common trap.

### How a route map is built

A route map is a list of numbered **statements** that share a name. Each statement has an action, `permit` or `deny`, optional **match** conditions that say which routes it applies to, and optional **set** actions that say what to change. The statements are checked in sequence order, like prefix list lines. When a route meets the conditions of a statement, that statement's action applies and no later statement is looked at.

What the action means depends on it being `permit` or `deny`. With `permit`, the route is accepted, and the statement's `set` actions are applied to it. With `deny`, the route is rejected, and any `set` lines are ignored. A route that matches no statement is rejected too, because a route map, like a prefix list, ends with an **implicit deny**.

This leads to the most common mistake. If you write one statement that permits the routes you want to change, every other route falls through to the implicit deny and silently disappears. To let everything else pass unchanged, add a last statement with the action `permit` and no match lines. A statement with no `match` matches every route.

### Matching more than one thing

A statement can have several `match` lines, and the logic is easy to forget. When a statement has **several different match lines**, a route must satisfy **all** of them (AND). When one `match` line lists **several values**, a route needs to match **any one** of them (OR). For example, a statement with `match ip address prefix-list INTERNAL` and `match tag 100` applies only to routes that are in INTERNAL and also carry tag 100. A statement with a single line `match tag 100 200` applies to routes with tag 100 or tag 200.

The match clauses you will use most are `ip address prefix-list` (the prefix), `tag` (a marker attached to the route), `interface` (the interface the route points out of), `metric` and `route-type` (for example internal or external in OSPF). The `set` clauses you will use most are `metric`, `metric-type`, `tag` and, for BGP, `local-preference` and `as-path prepend`, which you met in the BGP module.

### Working through an example

Follow a route through FROM-BRANCH, shown below in the practice section. The statement at sequence 10 matches the prefix list INTERNAL and sets tag 100. A route 10.1.5.0/24 is in the list, so statement 10 permits it and the router attaches tag 100. A route 192.168.50.0/24 is not in the list, so statement 10 does not apply, and the router moves to statement 20, which denies it. Because statements are checked in order, you can put a narrow exception before a broad rule: a `deny 10` for one prefix, then a `permit 20` with no match for everything else. Reordering the two would make the exception unreachable, because the broad permit would match first.

### A tag is a label you put on a route

A **tag** is a number, with no meaning of its own, that you attach to a route. Other routers, or other route maps on the same router, can test for it. Think of it as a sticky note: "this came from the EIGRP side". Tags cost nothing and travel with the route through OSPF and EIGRP, so a second router that receives the route can read the label the first one wrote. A tag does not change how the route is used by itself. It only matters when something tests it, which is why tags and route maps always appear together. Lesson 5 uses them to stop loops, and you can also use them to mark routes by origin, such as every route learned from a particular branch, so that a later filter can treat them as a group.

### One tool, several jobs

The same route map syntax is used when you **redistribute** routes, when you apply policy to a **BGP** neighbor and for **policy-based routing** in lesson 6. In policy-based routing a `deny` statement means "route this packet normally", which is the opposite of rejecting a route, so always check which job a route map is doing before you reason about it. A route map with a single permit statement may be harmless as a filter on a redistribution and still change forwarding when applied to an interface as a policy. In the early lessons of this module, its job is filtering and changing routes, and the way you name it should say so: FROM-BRANCH tells the next engineer more than RM1.

### In practice

Let internal prefixes through and tag them 100, and refuse the rest:

```
route-map FROM-BRANCH permit 10
 match ip address prefix-list INTERNAL
 set tag 100
route-map FROM-BRANCH deny 20
```

The final `deny 20` is optional because of the implicit deny, but writing it makes the intent plain to the next engineer.

Read the route map back. The match and set clauses are what you need to confirm. The policy match counters at the end count only packets handled by policy-based routing, so they mean nothing for redistribution or BGP policy:

```
R1# show route-map FROM-BRANCH
route-map FROM-BRANCH, permit, sequence 10
  Match clauses:
    ip address prefix-lists: INTERNAL
  Set clauses:
    tag 100
```

To confirm the route map is doing its job, check the hit counts in `show ip prefix-list detail`, then use `show ip route` to see whether the routes that should appear do, and those that should not are absent.

### Common mistakes

- Leaving off the final `permit` and finding that everything else was silently dropped.
- Confusing AND with OR when a route map has several match lines.
- Referring to a prefix list or route map that does not exist. Behavior differs by platform and software version, so check with `show route-map`.
- Using `deny` in a policy-routing route map and expecting the traffic to be dropped.

### Key ideas

- A route map is an ordered list of statements, each with an action, match conditions and set actions.
- The first matching statement wins, and an implicit deny ends the list.
- Different match lines combine with AND; several values on one line combine with OR.
- A statement with no match lines matches everything, which makes it the usual catch-all.
- Tags are labels that route maps can set and test.

### Key terms

- **Route map**: an ordered set of match and set statements that filters and changes routes.
- **Match**: a condition a route must meet for a statement to apply.
- **Set**: an action that changes the route when its statement matches.
- **Tag**: a number attached to a route as a marker that other routers or route maps can test.

## Lesson 3: Redistribution between protocols

Now return to the acquired company. Your network runs OSPF and theirs runs EIGRP. Each side's routers know only their own routes, and a user in your head office cannot reach a server on the other side because no router tells the other protocol about it. You could replace one protocol everywhere, but that is a long project. In the meantime, one router can run both protocols and pass routes from one to the other. This is **redistribution**. By the end of this lesson you will be able to configure it in both directions, give routes the starting values they need and read the results.

### What redistribution does

A router that runs two routing protocols keeps a separate set of routes for each. Redistribution tells the router to take the routes learned from a **source**, which can be another protocol, static routes or directly connected networks, and advertise them into a **destination** protocol. The router that does this is called the **boundary router**, since it sits on the border between the two worlds.

It works in one direction at a time. Redistributing EIGRP into OSPF makes the OSPF side learn the EIGRP routes. It does not make the EIGRP side learn the OSPF routes. For two-way reachability, configure both directions, and then read lesson 5 on avoiding loops.

### Why you must supply a metric

Protocols measure distance in different units. OSPF uses a **cost** based on bandwidth. EIGRP combines bandwidth and delay. RIP counts hops. A number from one is meaningless in another, so when a route crosses the border, the destination protocol needs a starting number, called the **seed metric**. Into OSPF, a route gets a seed metric of 20 if you give none, according to Cisco's `redistribute` reference. Into EIGRP you must supply one with the `metric` keyword or with the `default-metric` command. The five values are bandwidth in kilobits per second, delay in tens of microseconds, reliability, load and MTU, in that order. If you omit them, the routes are not advertised and nothing tells you why, apart from their absence.

### Walking through one redistribution

Take the acquired company's route 172.20.0.0/16, which lives in EIGRP. The boundary router R1 has the line `redistribute eigrp 100 subnets metric 20 metric-type 1` under OSPF. R1 looks at its EIGRP routes, takes 172.20.0.0/16, gives it the seed cost 20 and floods it into OSPF as a Type 1 external. A router two hops away in OSPF sees the route with a cost of 20 plus the cost of the path to R1, so 40 if the path costs 20. It installs it as `O E1`. The router does not know EIGRP exists, and it does not need to. If R1 fails, the route disappears from OSPF after the usual timers, which is why one boundary router is a single point of failure.

### How redistributed routes are marked

Routes that enter a protocol by redistribution are **external routes**, and routers show them differently. In OSPF they appear as `O E2` or `O E1`, and in EIGRP as `D EX`. OSPF has two external types. **Type 2** keeps the seed metric unchanged as the route crosses the OSPF network, so every router sees the same number. This is the default. **Type 1** adds the internal cost of reaching the boundary router, so routers see a higher cost the farther they are, which lets them choose the nearer of two boundary routers. Use Type 1 when you have several boundary routers and want the closest exit.

On Cisco IOS, redistributing into OSPF needs the `subnets` keyword. Without it, only classful networks are redistributed, and most of your subnets are missed.

### Who wins when two protocols know the same prefix

When two sources offer the same prefix, the router does not compare their metrics. It compares **administrative distance**, a ranking of how much the router trusts each source, and the lowest value wins. On Cisco IOS, internal EIGRP is 90, OSPF is 110 and external EIGRP is 170. So if the same prefix is available as an external EIGRP route and as an OSPF route, the OSPF route wins, whatever the metric. Remember this when a redistributed route seems to be ignored: the original may simply be preferred. It also explains why `show ip route` for the same prefix can show different sources on different routers.

Redistributing connected or static routes is also the way to announce networks that do not run the protocol, such as the link to an internet provider.

### In practice

Redistribute EIGRP routes into OSPF as Type 1 externals, with a seed cost of 20:

```
router ospf 1
 redistribute eigrp 100 subnets metric 20 metric-type 1
```

Redistribute OSPF routes into EIGRP. The metric gives bandwidth 10000 kb/s, delay 100 (in tens of microseconds), reliability 255, load 1 and MTU 1500:

```
router eigrp 100
 redistribute ospf 1 metric 10000 100 255 1 1500
```

See the result. In OSPF the routes appear as external, and in EIGRP as `D EX`:

```
R2# show ip route ospf
O E1  10.50.0.0/16 [110/40] via 10.0.0.1, 00:02:10, GigabitEthernet0/0
R3# show ip route eigrp
D EX  10.60.0.0/16 [170/2560512] via 10.0.1.1, 00:01:47, GigabitEthernet0/1
```

The two numbers in brackets are the administrative distance and the metric. Confirm what a router is redistributing:

```
R1# show ip protocols
```

### Common mistakes

- Redistributing into OSPF without `subnets`, and seeing only some routes arrive.
- Redistributing into EIGRP or RIP without a metric, so the routes are never advertised.
- Expecting redistribution to be two-way after configuring one direction.
- Redistributing a protocol into itself, for example BGP into BGP.
- Ignoring administrative distance, which can make the redistributed route lose to the original.

### Key ideas

- A boundary router runs both protocols and redistributes in one direction per command.
- Routes need a seed metric because protocol metrics cannot be compared.
- Redistributed routes are external: `O E1`, `O E2`, `D EX`.
- Into OSPF use `subnets`; into EIGRP give a metric.
- Administrative distance, not metric, decides between protocols.

### Key terms

- **Redistribution**: advertising routes learned from one source into another routing protocol.
- **Boundary router**: a router that runs both protocols and does the redistributing.
- **Seed metric**: the starting metric a redistributed route is given in its new protocol.
- **External route**: a route that entered a protocol by redistribution (`O E1`, `O E2`, `D EX`).
- **Administrative distance**: the ranking of how much a router trusts each route source; lower wins.

## Lesson 4: Route filtering

Redistribution brings in everything the source protocol knows, including routes you never meant to share: an old default route from the acquired network, test subnets, or a prefix that overlaps your own. A router that accepts all of them can send traffic to the wrong place. **Filtering** lets only the right routes through. In this lesson you will learn where to filter, which tool fits which job, and why a filter that works in one protocol does nothing in another.

### Why filter

There are four common reasons. You may want to keep internal detail private, so a branch does not tell the core about each of its small subnets. You may want to stop bad or unexpected routes, such as a wrong default route that would send all internet traffic to a branch. You may want to keep routing tables small. And you may want protection against mistakes: an engineer who accidentally advertises 10.0.0.0/8 should not break the whole network. Filters are a second line of defence against human error.

### A worked example of what goes wrong

Return to the acquired company. Its EIGRP network has a router that advertises a default route, 0.0.0.0/0, toward its own internet connection, and also a lab subnet, 172.20.99.0/24, that is not meant to leave the building. Redistribute everything from EIGRP into OSPF, and your whole network now learns a second default route, which some routers may prefer, and a lab subnet that overlaps nothing but should not be reachable. Nobody is attacked and no device fails. Traffic just starts leaving through the wrong internet connection. Problems like this are quiet, which is the reason to decide what may cross the border before you turn redistribution on, not after a user complains.

### Filtering at redistribution

The most precise place to filter is on the `redistribute` command itself, with a route map. The route map decides which routes enter the destination protocol, and it can mark them with a tag or a metric at the same time. This is how you say "of everything EIGRP knows, bring only the acquired company's block into OSPF". Do this first, because routes that never enter a protocol cannot cause trouble. It also gives you one place to read when someone asks which routes cross the border.

### Choosing the right place

A short rule helps. If you control the boundary router, filter on the `redistribute` command, because it keeps unwanted routes out of the destination protocol entirely. If routes arrive from a neighbor you do not control, such as an internet provider, filter on the neighbor with a distribute list or, for BGP, a neighbor policy. If you must make an OSPF-wide change, do it where the routes enter OSPF. Filtering close to the source means every router behind it benefits from one change instead of many.

### Distribute lists

A **distribute list** filters the routes that a routing process sends or receives. It refers to a prefix list or access list, and applies in the `in` direction (routes arriving) or `out` direction (routes leaving), either to the whole process or to one interface. Read `in` and `out` from the router's point of view: `in` is what comes to it from a neighbor.

Here the protocol family matters. EIGRP and RIP are distance vector protocols, in which each router tells its neighbors what it knows, so a distribute list `out` really does stop a neighbor hearing about a route. OSPF is link-state: every router in an area holds the same database of descriptions called LSAs, and a router cannot hide a route from others in the area by not installing it. An OSPF distribute list `in` blocks a route from the **local** routing table only. The LSAs are still flooded and neighbors still use them. To control what other OSPF routers see, filter where routes enter OSPF, through redistribution, or at an area border router.

### Summarizing is also filtering

Advertising one summary route instead of many specific ones hides the detail and shrinks the table at the same time. Module 26 showed how OSPF does this at area borders. When you can summarize cleanly, do so, because a summary needs no list to keep up to date: new subnets inside the block are covered without any change. The price is that a summary can attract traffic for addresses that do not exist, so make sure the block matches your address plan.

### Mind the default route

The default route, 0.0.0.0/0, is the most dangerous route to accept by accident, because it attracts traffic that the router does not know a better path for. Most filters should say clearly whether it is allowed, and a comment in your documentation should say why. A filter that permits `le 32` without excluding the default will pass it. After any change, look at both the protocol's own table and the routing table: a route can be learned and then not installed, and checking only one can mislead you.

### In practice

Redistribute into OSPF only the acquired company's block, using a route map and prefix list:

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

Stop a router from installing a bad default route learned from an EIGRP neighbor. The first line denies the default; the second permits everything else:

```
ip prefix-list NO-DEFAULT seq 5 deny 0.0.0.0/0
ip prefix-list NO-DEFAULT seq 10 permit 0.0.0.0/0 le 32
!
router eigrp 100
 distribute-list prefix NO-DEFAULT in GigabitEthernet0/1
```

Verify the result:

```
R1# show ip route 172.20.0.0
R1# show ip protocols
```

`show ip protocols` lists the filters applied to each routing process, which helps when you inherit a router.

### Common mistakes

- Using a distribute list to hide an OSPF route from other routers. It only changes the local table.
- Filtering with a broad `le 32` entry, so unwanted routes still pass.
- Filtering on the wrong router or in the wrong direction.
- Forgetting that the default route may need an explicit rule.
- Changing a filter in production and not checking `show ip route` afterwards.

### Key ideas

- Filter to keep detail private, stop bad routes, shrink tables and guard against mistakes.
- A route map on `redistribute` is the most precise filter.
- A distribute list filters what a process sends or receives, and `in` and `out` are from the router's view.
- In OSPF a distribute list only affects the local routing table.
- Summarize where you can and always decide on the default route.

### Key terms

- **Distribute list**: a filter on the routes a routing process sends or receives.
- **Route filtering**: controlling which routes are allowed to be advertised, accepted or redistributed.
- **Summarization**: replacing several specific routes with one covering route.
- **Direction (`in` / `out`)**: whether a filter applies to routes received or routes sent.

## Lesson 5: Avoid redistribution loops

Redistribution at one router is easy to reason about. Redistribution at two routers, in both directions, can make a route leave a network and come back through the wrong door. This is one of the classic ways to build an outage that appears only when a link fails. In this lesson you follow a route as it travels, see where it goes wrong and learn the safeguard that fixes it.

{{visual:redistribution-loop-tags}}

### How a loop forms

Use the acquired-company example again, with two boundary routers, R1 and R2, each running OSPF and EIGRP, to give redundancy. A subnet 10.50.0.0/16 exists in OSPF. R1 redistributes it into EIGRP, so the EIGRP side now knows 10.50.0.0/16 as an external route. R2, also a boundary router, learns that route from EIGRP and, because it redistributes EIGRP into OSPF, advertises it back into OSPF. Now OSPF holds the same prefix twice: the original, and a copy that went through EIGRP, now marked external with a different metric.

Whether this causes damage depends on which copy a router prefers. Metrics from different protocols cannot be compared, and administrative distance, not metric, decides between protocols. An external EIGRP route has distance 170 and OSPF 110, so some routers hold the original, but a router that has lost the original, for example after a link fails, accepts the copy and sends traffic the long way, through the other network and back. The usual results are **suboptimal routing**, where traffic takes a longer path than needed, and a **routing loop**, where packets circle until they expire.

### The simplest safeguard: one boundary

If only one router redistributes, a route has no second place to re-enter. This is the easiest design to understand, and it is correct when the two networks are small or the connection is temporary. Its cost is a single point of failure: if that router, or its link into either network, fails, the two sides lose each other. Many networks accept the complexity of two boundary routers for exactly that reason. Decide which risk you prefer, an outage when one box fails or the work of tags and testing, and write the decision down.

### A walk through the failure

Imagine R1's link to the OSPF side fails while R2's still works. R1 withdraws the OSPF copy of 10.50.0.0/16 from its own tables. Without tags, R2's redistribution of EIGRP routes into OSPF could still be advertising the copy of 10.50.0.0/16 that came from R1's earlier redistribution. The prefix is now alive in OSPF only because it went around the loop: it left OSPF through R1 and came back through R2. A router sends traffic for 10.50.0.0/16 toward R2, R2 sends it into EIGRP toward R1, and R1 has no way left to deliver it. Packets circle until their time to live runs out. This situation can persist for as long as the copy keeps being refreshed, and it never shows up when you test with every link up.

### Route tags stop the return trip

With two boundary routers you must stop each from sending routes back where they came from. Tags do this, using the route map tools from lesson 2:

1. When redistributing from A into B, **set a tag** on every route, for example tag 110.
2. When redistributing from B into A, **deny any route that carries that tag**, because it started in A.
3. Do the same in the other direction with a different tag, for example 100.

Every route now carries a note of its origin, and a boundary router refuses to send it home. Tags are carried through OSPF external LSAs and EIGRP external routes, so the second router sees the tag the first one set.

Tags are the main safeguard, but combine them with others. Use a **prefix list** so only the networks that belong to the other side are redistributed. Redistribute **summaries** instead of specific routes where you can. Set metrics deliberately, so the original route is preferred.

### Test the failure case

A design that works when every link is up can loop only when one fails. Test by shutting a link and checking the routing table and a traceroute afterwards. Write down where redistribution happens and why, because the next engineer cannot see it from the routing table alone. Check specifically for routes that have the tag of the wrong direction, and for prefixes that appear twice in the OSPF database with different advertising routers, because both are signs that something is returning. If the redistribution exists only because of a merger, plan to remove it, and put the removal date in the documentation so it is not forgotten. One protocol across the combined network is easier to run in the long term.

### In practice

Two boundary routers join OSPF and EIGRP. Each tags the routes it redistributes and refuses routes that carry the tag set by the other direction:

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

Routes that started in OSPF and entered EIGRP carry tag 110, and the other boundary router will not send them back into OSPF. Routes that started in EIGRP carry tag 100 and will not return to EIGRP.

Check that the tags are on the routes:

```
R2# show ip route 10.50.0.0
Routing entry for 10.50.0.0/16
  Route tag 110
```

Then test a failure by shutting a link and checking a path with traceroute:

```
R2# traceroute 10.50.1.1
```

### Common mistakes

- Redistributing in both directions at two routers with no tags or filters.
- Adding a tag in one direction and forgetting the matching `deny` in the other.
- Testing only the normal state, and finding the loop during an outage.
- Filtering with a prefix list that is too broad to stop the returning route.
- Leaving a temporary merger redistribution in place for years without documentation.

### Key ideas

- A loop forms when a route is redistributed from A into B at one router and back into A at another.
- The result is suboptimal routing or a routing loop, often only during a failure.
- One boundary router is simplest; two need tags.
- Set a tag going one way and deny it coming back, in both directions.
- Test failure cases and document where redistribution happens.

### Key terms

- **Redistribution loop**: a route that returns to its original protocol through a second boundary router.
- **Route tag**: a number attached to a route that route maps can match, used to mark where it came from.
- **Suboptimal routing**: traffic using a longer path than necessary because of how routes were learned.
- **Single point of redistribution**: using one boundary router so a route cannot re-enter.

## Lesson 6: Policy-based routing

Everything so far changed which routes a router learns. Sometimes the question is different. A company has a fast, expensive link to the head office and a cheap internet link, and the owner wants the guest Wi-Fi to use the cheap one while staff use the fast one. The routing table cannot express that, because it chooses a path by destination only, and guests and staff are going to the same websites. **Policy-based routing (PBR)** makes the forwarding decision from something else about the packet. After this lesson you will be able to build a policy, apply it in the right place and make it follow the health of the link.

### Normal routing and what PBR changes

Normal routing looks only at the **destination** address and picks the longest matching route. PBR can also look at the **source** address, the protocol, the port numbers or the packet size, and then choose a next hop for matching packets. It is built from tools you already have. An access list says which packets to match. A route map holds the `match` line that refers to it and a `set ip next-hop` action. The route map is applied to the **incoming interface** with `ip policy route-map`.

Because the policy runs on packets as they arrive, put it on the interface where the traffic enters the router, not where it leaves. In the example, that is the guest VLAN gateway interface. PBR does not affect traffic the router itself creates, unless you configure `ip local policy route-map`.

### What happens to packets that do not match

In a route map used for filtering, a route that matches nothing is rejected. In PBR the meaning is reversed. A packet that matches no statement is **not dropped**: it is routed normally from the routing table. A `deny` statement does not discard the packet either; it means "do not apply the policy, route this one normally". This difference causes many failures, because engineers expect `deny` to block traffic. To block traffic, use an access list on the interface. The safe habit is to read a PBR route map as a list of exceptions to normal routing, never as a list of what is allowed.

### A walk through one packet

Follow a packet from a guest laptop at 10.40.1.20 to a website. It arrives on the guest gateway interface, where the policy is applied. The router tests it against the access list GUEST-NET: the source is inside 10.40.0.0/16, so it matches. The route map then sets the next hop to 203.0.113.2, and the router forwards the packet there without consulting the routing table for the destination. A packet from a staff laptop at 10.10.1.5 arrives on another interface that has no policy, or fails the match, and the router forwards it by the normal routing table, over the fast link. The routing table is the same for both. Only the decision made before it differs.

### Hop by hop, and the loop risk

Each router decides for itself. PBR works as intended only if the routers along the path agree. If the next router has a different policy, or none, it may send the packets back where they came from, forming a loop. Return traffic also follows the ordinary routing table, so it can take a different path than the outbound packets. This is acceptable for many designs, but surprising for firewalls that expect to see both directions of a conversation, and it breaks any device that tracks connections. When that matters, apply a matching policy on the return path, or make sure both directions pass through the same device.

### Keep the policy in step with the link

If the next hop is unreachable, the router may fall back to the routing table, depending on the platform and the exact configuration, and a failed link that still looks up may black-hole traffic. To make the policy follow the health of the link, tie the next hop to a **tracked object** with `set ip next-hop verify-availability`. Support for tracking in a policy depends on the platform and software release, so check yours. The tracked object can be, for example, a reachability check from an IP SLA probe, a small test that pings the next hop regularly. When the probe fails, the policy stops using that next hop.

### When not to use it

PBR is powerful and hard to see: the routing table does not show it, so engineers troubleshooting by reading routes will miss it. Keep policies few, document each and prefer a routing protocol, a VRF or an SD-WAN overlay when you find yourself writing many overlapping policies. Typical good uses are sending guest traffic over a cheaper link, sending one department through an inspection device, and moving backup traffic to a slow link so users keep the fast one. In each of these the rule is simple and the next hop is a single device you control, which keeps the policy easy to read.

### In practice

Send the guest network's traffic out the backup internet link at 203.0.113.2, and leave everything else on the normal route:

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

The access list says "any packet from the guest network". The route map sends matching packets to the backup link. The `ip policy` line turns it on for packets arriving on the guest gateway interface.

Make the policy follow the health of the link, using a tracked IP SLA probe:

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

Check what the policy is doing:

```
R1# show route-map GUEST-OUT
R1# show ip policy
R1# debug ip policy
```

`show route-map` shows the clauses and how many packets matched, and `show ip policy` lists which interfaces have a policy. Use `debug` only briefly and on a quiet device, because it prints a line for every packet.

If a policy seems to be ignored, confirm that it is applied on the interface where the traffic **enters** the router, that the access list matches the real source addresses and that the next hop is reachable.

### Common mistakes

- Applying the policy on the outgoing interface instead of the incoming one.
- Assuming a packet that matches no clause is dropped. It is routed normally.
- Setting a next hop with no tracking, so traffic keeps going to a failed link.
- Configuring PBR on one router and forgetting that the next router routes by its own table, so return traffic takes a different path.
- Building many overlapping policies that nobody can read, instead of fixing the routing design.

### Key ideas

- PBR chooses a next hop from source, protocol, ports or size, not only the destination.
- It uses an access list, a route map with `set ip next-hop`, and `ip policy route-map` on the incoming interface.
- Packets that match nothing, or match a `deny`, are routed normally.
- It is hop by hop, so policies must agree along the path.
- Track the next hop so the policy follows link health, and keep policies few.

### Key terms

- **Policy-based routing (PBR)**: choosing a next hop from packet properties other than the destination address.
- **`ip policy route-map`**: the interface command that applies a route map to arriving packets.
- **`set ip next-hop`**: the route map action that names the next hop for matching packets.
- **Local policy**: a policy applied to traffic generated by the router itself, with `ip local policy route-map`.
- **Tracked object**: a health check, such as an IP SLA probe, that tells a policy whether its next hop is usable.
