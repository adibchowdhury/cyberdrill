# Module 24: Dynamic Routing Concepts

Static routes work until the network grows. Every new subnet means a change on every router, and a failed link means someone must notice and reroute by hand. A dynamic routing protocol lets routers share what they know, build their own tables and repair them when the topology changes. This module explains why dynamic routing exists, how the two main families work, what convergence is, where interior and exterior protocols fit, and how to choose. Examples use Cisco IOS and IOS XE output; the ideas apply to every vendor.

## Lesson 1: Why dynamic routing

In Module 23 you told each router where to send traffic by typing static routes. That works well for a small network, and this lesson starts from the point where it stops working. By the end you should be able to explain what a routing protocol does, name the steps it follows, say what it costs, and decide when a network needs one and when a static route is enough.

### Where static routing runs out

Take a company with a head office router R1, a regional router R2 and a branch router R3 connected in a line. R3 has a LAN, `10.5.0.0/16`. For users at the head office to reach it, R1 needs a static route to `10.5.0.0/16` through R2, and R2 needs one through R3. For replies to come back, R3 needs a route to the head office subnets through R2, and R2 needs routes to them through R1. With three routers and a few subnets, that is a handful of lines.

Now the company adds four more branches, each with two subnets, and a second link between R1 and R3 for resilience. Every router needs a route to every other subnet, and the number of routes you have to type grows much faster than the number of routers. Each line is a chance for a typo. Worse, when the link between R2 and R3 fails, nothing changes by itself: R1 keeps sending traffic toward R2 for a network it can no longer reach, and traffic that could have used the second link is lost until somebody notices, finds the fault and edits the routes.

The cost of static routing therefore grows with the size of the network and with the number of things that can go wrong, and nothing in it reacts to a failure.

### What a routing protocol does

A **routing protocol** is a set of rules by which routers talk to each other and build routing tables without anyone typing the routes. Whatever the protocol, the work follows the same four steps.

1. **Discover neighbours.** Each router sends small messages out of the interfaces you enable the protocol on, and another router running the same protocol answers. The two become **neighbours**, and when they agree to exchange routes the relationship is an **adjacency**.
2. **Exchange information.** The neighbours tell each other about networks they can reach: their own connected networks first, then what they have learned from others.
3. **Choose the best paths.** If a router hears about the same network from several neighbours, it compares them using the protocol's **metric**, a number that says how good a path is, such as hop count or a cost based on bandwidth. The best path goes into the routing table.
4. **React to change.** When a link or router fails, or a new network appears, the routers that notice tell their neighbours, and the news spreads until every router has adjusted.

Go back to the three routers. With a protocol running on all of them, R3 announces `10.5.0.0/16` to R2, R2 passes it on to R1, and nobody typed a route. If you add a branch, you enable the protocol on its router and every other router learns about it within seconds. If the link fails and a second path exists, the routers work out the other way round without human help.

### The costs

Dynamic routing is not free. The messages use bandwidth, and building and recalculating tables uses CPU and memory on every router. More importantly, a protocol trusts what its neighbours say. If an attacker or a misconfigured device sends false routes and the router accepts them, it can be steered into sending traffic to the wrong place, or into a black hole where it disappears. For this reason routing protocols are secured with authentication between neighbours (Lesson 5) and are not run on interfaces that face users or the internet.

There is also a skill cost. When something goes wrong, the fault might be in how routers talk to each other, so the person troubleshooting needs to understand the protocol. A static route is easy to read. A routing protocol takes training.

### How dynamic routes join the table

The routes that a protocol learns do not replace everything else. They are installed into the same routing table as connected and static routes (Module 22). When two sources offer a route to the same prefix, the router prefers the source with the lower **administrative distance**, a number that rates how much the router trusts each source. A static route has distance 1, and an OSPF route has 110, so a forgotten static route to the same prefix will quietly beat the protocol's route.

Static and dynamic routing therefore work well together. A common design uses a protocol in the core of the network, where there are many routers and several paths, and static routes at the edges: a small branch with a single link to the head office needs only a default route pointing there, and the head office learns about the branch from a static route that it passes into the protocol.

### Reading the result

Two commands show what a router is running and what it has learned:

```
R1# show ip protocols
R1# show ip route
```

`show ip protocols` lists the routing protocols configured on the router, the networks they cover, their timers and where updates come from. In `show ip route`, the first letter of each line says where the route came from: `C` connected, `L` local, `S` static, `R` RIP, `D` EIGRP, `O` OSPF and `B` BGP. A line such as `O 10.5.0.0/16 [110/20] via 10.1.1.2` therefore tells you that OSPF supplied the route and that the next hop is `10.1.1.2`. If the first letter is not the one you expected, you have found the source of a surprising path before you have read anything else.

### In practice

- Two routers with one link between them, each with one LAN, rarely need a protocol. Two static routes (or a default route on the smaller site) do the job. A network with many routers and redundant paths almost always does.
- A new branch is opened. You enable the routing protocol on its WAN and LAN interfaces and the head office learns the branch's subnets automatically. With static routes you would edit every router on the path.
- After enabling a protocol, a user subnet still goes the wrong way. `show ip route` shows an `S` entry for that prefix. An old static route with a lower distance is hiding the protocol's route, so you remove it.

### Common mistakes

- Moving everything to a routing protocol when a single default route would do.
- Running a protocol on interfaces that face users or the internet, where it should not send or accept updates.
- Forgetting that a dynamic route can be replaced by a static one with a lower administrative distance, so a leftover static route can hide the protocol's route.

### Key ideas

- Static routing takes work in proportion to the size of the network and does not react to failures.
- A routing protocol discovers neighbours, exchanges information, chooses best paths with a metric and updates the table when something changes.
- Dynamic routing costs bandwidth, CPU, memory, security effort and skill.
- Dynamic routes compete with static and connected routes by administrative distance, and static and dynamic routing are often combined.

### Key terms

- **Routing protocol**: a protocol routers use to share routes and choose paths.
- **Neighbour**: a directly connected router that exchanges routing information.
- **Adjacency**: the relationship formed between two neighbours that agree to exchange routes.
- **Metric**: the value a protocol uses to rank paths.

## Lesson 2: Distance vector vs link state

Almost every routing protocol belongs to one of two families, and the difference between them explains most of what you will see in their behaviour: how fast they react, how much they cost, and how they fail. The families differ in what a router tells its neighbours and how it builds its table. By the end of this lesson you should be able to describe both, name the protocols in each, and read a route from either to see how it was learned.

### Distance vector: routing by rumour

A **distance vector** protocol works the way people give directions when they only know their own street. Each router tells its neighbours what is in its routing table: for each network, a distance and a direction. The router never sees the whole map. It knows that "network `10.5.0.0/16` is 2 hops away, through R2", and it trusts that R2 is right.

Think of the three routers again. R3 tells R2 about its LAN, which is directly attached. R2 adds a distance of one and passes the information to R1. R1 therefore learns about the network with a distance of 2 and a direction, toward R2. It does not know that R3 exists at all, only that something through R2 is two steps away. This is why distance vector routing is also called "routing by rumour": each router believes its neighbours.

**RIP** (Routing Information Protocol) is the classic example. Its metric is hop count. A path of up to 15 hops is usable, and 16 means unreachable, which limits RIP to small networks. A RIP router sends its whole table to its neighbours every 30 seconds, whether anything changed or not. RIPv2 (RFC 2453) added subnet masks and sends its updates to the multicast address 224.0.0.9. RIPng (RFC 2080) carries IPv6.

**EIGRP** is Cisco's advanced distance vector protocol. It still shares routes with neighbours rather than a full map, but it uses a richer metric (bandwidth and delay by default) and an algorithm called DUAL that guarantees loop-free paths and keeps backup paths ready. Cisco published it as an informational RFC (7868), but in practice it is mostly found on Cisco equipment.

### Link state: everyone draws the same map

A **link state** protocol works the other way. A router does not describe its table; it describes its own links: which interfaces it has, what they are connected to and what each link costs. This description is flooded to every router in the area, and each router stores all the descriptions it receives in a **link-state database**. Since all routers hold the same database, they all have the same map of the network.

Each router then runs the **shortest path first** (SPF) algorithm, also called Dijkstra's algorithm, on that map, with itself as the starting point. It calculates the best path to every network and puts the result in its routing table. No router depends on the opinion of its neighbours about distant networks, because it can see the whole picture.

**OSPF** and **IS-IS** are the link state protocols you will meet. OSPF is defined for IPv4 in RFC 2328 and for IPv6 in RFC 5340. Its metric is called **cost**, normally based on the bandwidth of the interface, so a fast link has a low cost and a slow link a high one. A link state router keeps more data and does more calculation than a distance vector router, and in large networks OSPF divides the topology into areas so that each router holds only part of the map (Module 25).

### Comparing the two

| | Distance vector | Link state |
| --- | --- | --- |
| What routers share | their routing table: distance and direction | the state of their own links |
| View of the network | only what neighbours report | a full map of the area |
| Examples | RIP, EIGRP | OSPF, IS-IS |
| Memory and CPU | low | higher |
| Convergence | slower, can form loops | faster, loop-free map |
| Metric | hops (RIP), bandwidth and delay (EIGRP) | cost, based on bandwidth |

Because the metrics differ, you can only compare routes from the same protocol. A RIP metric of 2 means two hops and an OSPF cost of 20 means something about bandwidth. They cannot be compared with each other, in the same way that a distance in kilometres and a price in euros cannot be compared. Each protocol builds its metric from different ingredients and for different purposes. If a router learns the same prefix from RIP and from OSPF, the administrative distance decides which one wins (Module 22), and the metric then ranks paths inside the winning protocol.

### Seeing the difference on the router

The two families leave different traces. In RIP, you can inspect the table that the router learned from neighbours:

```
R1# show ip rip database
```

In OSPF, you inspect the neighbours and the shared database:

```
R1# show ip ospf neighbor
R1# show ip ospf database
```

The routes in the routing table also look different. For the LAN at the branch, RIP shows a hop count with administrative distance 120:

```
R    10.5.0.0/16 [120/2] via 10.1.1.2, 00:00:12, GigabitEthernet0/0
```

Read it from left to right: `R` means learned by RIP, `[120/2]` is the administrative distance and the metric (2 hops), `via 10.1.1.2` is the next hop, then the age of the route and the interface. The OSPF version shows a cost and the distance 110:

```
O    10.5.0.0/16 [110/20] via 10.1.1.2, 00:03:41, GigabitEthernet0/0
```

Here the cost is 20, the sum of the costs of the links on the path. Hop count treats a 10 Mb/s link and a 10 Gb/s link as equal, so RIP can choose a slow path with fewer hops over a fast path with more. A bandwidth-based cost avoids that.

### In practice

- A lab engineer enables RIP on three routers. `show ip route` on R1 shows `R` routes with metrics 1 and 2, the hop counts to the other networks.
- You migrate to OSPF. `show ip ospf neighbor` should list every directly connected router in the state `FULL` (on a shared Ethernet segment, two routers that are neither the DR nor the BDR stay in `2-WAY` with each other, which is normal; Module 25 explains why). If a neighbour is missing, no routes will come from it.
- A colleague says the two protocols chose "the same metric". Explain that RIP counts hops and OSPF adds up costs, so the numbers cannot be compared.

### Common mistakes

- Believing RIP is wrong for everything. It is simple and fine for a very small network, but its 15-hop limit and slow convergence rule it out for larger ones.
- Comparing metrics from different protocols. A RIP metric of 2 and an OSPF cost of 20 mean nothing next to each other. Administrative distance decides between protocols; the metric decides inside one protocol.
- Assuming link state means every router floods everything everywhere. OSPF limits flooding by dividing a network into areas (Module 25).

### Key ideas

- Distance vector routers share their routing tables, as distance and direction, and know only what their neighbours tell them.
- Link state routers share the state of their own links, build the same map and each run SPF to find the best paths.
- RIP (hop count) and EIGRP are distance vector. OSPF and IS-IS are link state.
- Distance vector is light and simple but converges slowly. Link state needs more memory and CPU but converges faster.
- Metrics from different protocols cannot be compared. Administrative distance decides between them.

### Key terms

- **Distance vector**: a protocol family where routers share routes with distance and direction.
- **Link state**: a protocol family where routers share link information and compute paths themselves.
- **Metric**: the value a protocol uses to rank paths (hops, cost, bandwidth and delay).
- **SPF algorithm**: the calculation a link state router runs on its database to find shortest paths.

## Lesson 3: Convergence

A network engineer's most frequent question about a routing design is "what happens when something breaks?" The answer is a matter of time: how long the network takes to notice, tell the right routers and settle on new paths. That period is called convergence, and during it packets may be lost or sent in circles. By the end of this lesson you should be able to explain what convergence time consists of, why detecting a failure is often the slowest part, how distance vector protocols can go wrong while converging, and why faster is not always better.

### What converged means

A network is **converged** when every router's routing table agrees with the real topology. The routers have all heard about every network, and their best paths are consistent with each other. After a change, such as a link failing, some routers know about it and others do not. While they disagree the network is not converged, and one router can send a packet toward a neighbour that still thinks the old path works. If the two routers disagree about where the packet should go next, it can bounce between them until its time-to-live runs out.

**Convergence time** is how long it takes to get back to a consistent state. It has four parts that happen one after another: detecting the failure, telling the neighbours, recalculating the best paths, and installing the new route in the table. For the three-router example: the link between R2 and R3 fails, R2 detects it, tells R1, R1 recalculates, and finally R1 installs the new path through a second link, if one exists.

### Detection is often the slowest part

The router first has to notice that something is wrong. If a cable is unplugged and the router's interface goes down, the router knows within milliseconds. But a failure in the middle of a path often gives no such signal: a switch in between stays up while the router behind it dies, or a provider link keeps its link light while traffic is lost. In those cases the only way to know is that something stops arriving, and the router has to wait for a timer to run out.

Timers differ between protocols. OSPF sends a hello every 10 seconds by default on Ethernet links and declares a neighbour dead after 40 seconds (the dead interval, four times the hello) without hearing from it. RIP marks a route invalid after 180 seconds without an update. These are long times for a business that depends on its network.

There are two ways to shorten the wait. You can lower the timers, which makes the protocol detect failures faster at the price of more traffic and more sensitivity. Or you can use **BFD** (Bidirectional Forwarding Detection, RFC 5880), a small protocol whose only job is to check that a neighbour is alive by sending very frequent short packets, which detects a failure in well under a second. The routing protocol is then told at once instead of waiting for its own timers.

### Counting to infinity

Distance vector protocols have a specific problem during convergence. Imagine that R3's LAN fails. R2 notices and removes the route. But before R2 tells R1, R1 sends its regular update to R2: "I can reach `10.5.0.0/16` in 2 hops", which R1 learned from R2 in the first place. R2 believes it, since it has just lost its own route, and installs a route through R1 with 3 hops. Now R1 hears from R2 that it is 3 hops away and raises its own to 4. They keep telling each other and raising the number until it reaches the maximum, 16 in RIP. This is **counting to infinity**, and it can last minutes while traffic loops between the two routers.

Distance vector protocols include rules to prevent it. **Split horizon** says that a router must not advertise a route out of the interface it learned it on, which would have stopped R1 from sending the route back to R2. **Route poisoning** says that when a route fails, the router advertises it with the unreachable metric instead of just dropping it, so that neighbours remove it at once. **Hold-down timers** make a router ignore news about a recently failed route for a period, so that a stale update does not bring it back.

Link state protocols do not have this problem, because every router calculates from the same map, so there is no one to repeat a rumour. They still need time to flood the change to all routers and run SPF. A link that goes up and down repeatedly (a flapping link) is a special problem, because it causes the flood-and-recalculate cycle over and over and can hurt stability across the whole area.

### Faster is not always better

Reducing timers and using fast detection shortens convergence, but there is a limit. A very sensitive setup on an unreliable link will declare the link dead at every short loss, and routes will appear and disappear continuously. This is worse than waiting a few seconds. The aim is a network that reacts fast to real failures and calmly to small glitches. Redundant paths help as well: if a second path already exists in the table, a router can switch to it as soon as it detects the failure, without waiting for anything to be learned.

### Measuring it

You can see the effect in a lab. Start a long ping through a link and then shut that link down:

```
R1# ping 10.5.0.1 repeat 1000
```

Each reply shows as `!` and each loss as `.`. The run of dots is the convergence gap. To see the timers a protocol is using, run:

```
R1# show ip ospf interface GigabitEthernet0/0
R1# show ip protocols
```

The first shows the hello and dead intervals for that interface. The second shows the timers for RIP and the other protocols. Reading them before a test tells you what gap to expect, so you can tell whether the dots you counted are normal or a sign that something else is slowing the recovery.

### In practice

- Before a maintenance window you test failover. You run a continuous ping across the primary link, shut the link, and count the dots. Three lost replies tell you it took about three seconds. You note the result in the change record.
- The business wants failover in under a second. You find that the OSPF dead interval of 40 seconds is too slow for a path through a provider's switch, and add BFD to the OSPF neighbour.
- A link keeps flapping and the routing table keeps changing. You do not tune the protocol first. You fix the cable or transceiver, because the problem is the link.

### Common mistakes

- Measuring convergence only once. Test link failure, router failure and recovery, because each behaves differently.
- Shortening timers on one router only. OSPF hello and dead intervals must match between neighbours or the adjacency will not form.
- Assuming a link coming back up is harmless. Recovery can trigger recalculations and brief disruption too.

### Key ideas

- A network is converged when every router's table matches the real topology. Convergence time is how long it takes to get there after a change.
- Convergence time is detection, notification, recalculation and installation. Detection by timers is often the longest.
- BFD and shorter timers speed up detection, and a ready backup path speeds up the switch.
- Distance vector protocols can count to infinity. Split horizon, route poisoning and hold-down timers prevent it.
- Faster is not always better: aggressive timers on an unstable link make the network flap.

### Key terms

- **Convergence**: the state in which all routers have consistent, current routing information.
- **Split horizon**: a loop-prevention rule that stops a route being advertised back where it came from.
- **Route poisoning**: advertising a failed route as unreachable.
- **BFD**: a fast, lightweight protocol that detects link or neighbour failure.

## Lesson 4: Interior vs exterior protocols

Up to now every protocol in this module has been used inside one company's network. The internet, however, is made of thousands of networks owned by different organisations, and they have to exchange routes as well. They do not trust each other, they do not want to reveal their internal design, and each has its own rules about who may use its links. A different kind of protocol is used for this. By the end of this lesson you should be able to say what an autonomous system is, tell interior from exterior protocols, and recognise the default administrative distances you will meet on Cisco devices.

### Autonomous systems

An **autonomous system** (AS) is a network, or a group of networks, run by one organisation with one routing policy. A university, an internet service provider and a large company can each be an AS. Each AS that connects to the internet is identified by an **AS number**. The internet is the interconnection of all of these systems.

The line around an AS is a line of control. Inside it, one team decides what protocol to run, which links are preferred and what the metrics mean. Between ASes, nobody controls both sides, so the rules must allow each side to decide what it will accept and what it will announce.

### Interior gateway protocols

A protocol that routes inside one AS is an **interior gateway protocol** (IGP). RIP, EIGRP, OSPF and IS-IS are all IGPs. Their goals are fast convergence and finding the best path using a metric that all routers share. They work well because everything inside the AS is under one administration, so all routers can be configured to trust each other and use the same rules. An IGP also reveals the whole internal layout to every router that runs it: all the subnets, the links between them and their costs. That is acceptable between your own routers and not something you would hand to another company, which is a second reason a different protocol is needed at the boundary. In the three-router example, R1, R2 and R3 would run one IGP, and none of its messages would ever leave the company.

### Exterior gateway protocols

A protocol that routes between ASes is an **exterior gateway protocol** (EGP). The only one in use today is **BGP**, the Border Gateway Protocol (RFC 4271). BGP has different goals. It does not find the shortest path according to a single metric, because organisations do not agree on a metric. It carries **path attributes**, pieces of information such as the list of ASes a route has passed through, and lets each organisation apply its own policy: prefer this provider, never use that one, announce these networks and not those. It is also built for stability and for the size of the internet, where a change in one place must not cause a storm of recalculation everywhere else, and where the global routing table holds around a million prefixes.

BGP between routers in different ASes is called **eBGP**, and between routers inside the same AS it is **iBGP**. Module 28 covers it in depth. For now remember where it sits: an enterprise typically runs an IGP across its own network and uses BGP only where it connects to the internet or to partners. Many small sites do not use BGP at all and have a static default route to their provider instead.

### Passing routes between protocols

A network sometimes runs two protocols at once, for example after buying another company that uses a different one, or where an IGP meets a BGP connection to a provider. Each protocol keeps its own table, and neither understands the other's messages, so a route learned by one is not known to the other until you pass it across. The routes learned by one protocol are injected into the other, which is called **redistribution**. It makes the networks reachable from both sides, but it can create loops and wrong metrics if done carelessly (Module 30).

### Default administrative distances

When a router learns the same prefix from different sources, administrative distance decides which route wins. These are the default values on Cisco devices:

| Source | Distance |
| --- | --- |
| Connected | 0 |
| Static | 1 |
| eBGP | 20 |
| EIGRP (internal) | 90 |
| OSPF | 110 |
| IS-IS | 115 |
| RIP | 120 |
| iBGP | 200 |

Other vendors use different values and names. Juniper calls the equivalent value **preference**, and its defaults differ from Cisco's, so never carry the numbers in this table over to another vendor's router. These are defaults, and an administrator can change them, so when a route behaves unexpectedly, read the actual values with `show ip route` instead of trusting the table.

Organisations that do not have a registered AS number can use private ones for internal use. The 16-bit private range is 64512 to 65534 (RFC 6996), and lab examples use these numbers.

### In practice

- You read a design document that says "OSPF in the data centre, eBGP to two providers". That is an IGP inside the AS and an EGP at the edge, which matches the usual pattern.
- A branch has a static default route to the provider and OSPF inside. The static route has distance 1, but it only matters for the default prefix, since OSPF routes are more specific.
- A router learns `10.5.0.0/16` from OSPF (110) and RIP (120). It installs the OSPF route. If you want RIP to win, you can change the distance, but you should first ask why two protocols carry the same route.

### Common mistakes

- Thinking "interior" means "internal only". It means inside one AS; a large organisation can run several protocols and several ASes.
- Using BGP where an IGP would be simpler, or an IGP between organisations where no one controls the other side.
- Memorising distances without knowing they are defaults an administrator can change.

### Key ideas

- An autonomous system is a network under one administration and routing policy, identified by an AS number.
- IGPs (RIP, EIGRP, OSPF, IS-IS) route inside an AS and aim for fast convergence and best paths.
- BGP is the exterior protocol between ASes. It carries policy and path attributes and scales to the internet.
- Redistribution passes routes between protocols and needs care.
- Administrative distance picks between protocols, and the defaults differ between vendors.

### Key terms

- **Autonomous system (AS)**: a network or group of networks under one administration and routing policy.
- **IGP**: an interior gateway protocol, used inside an AS.
- **EGP**: an exterior gateway protocol, used between ASes. Today that means BGP.
- **Redistribution**: injecting routes learned by one protocol into another.

## Lesson 5: Choosing a routing protocol

You now know the families, the main protocols and what happens when a network changes. The practical question is which one to use for a particular network. No protocol is best everywhere. There is a best fit for the size, the equipment, the skills and the goals of one network. By the end of this lesson you should be able to choose a protocol from a set of requirements, give the reason in a short written recommendation, and name the security steps that apply to whatever you choose.

### Start with the requirements

Before you compare protocols, collect the facts that decide the answer. How many routers and sites are there, and how many will there be in three years? How quickly must the network recover from a failure? Is all the equipment from one vendor, or a mix? Does the network need IPv6? And who will run it, and which protocols do they already know? A protocol that nobody on the team can troubleshoot is a risk, however good it looks on paper.

### The candidates

**Static routes** need no protocol at all. If a site has one way out, a default route to it is simple, safe and enough.

**RIP** suits tiny networks and labs. It is easy to configure, but the 15-hop limit and slow convergence rule it out for anything that is likely to grow. It is rarely chosen for a new design.

**OSPF** is the standard choice for enterprise networks. It is an open standard, so it works between vendors. It converges quickly and scales through areas (Module 25). The price is more design effort than RIP: you have to plan the areas and understand the neighbour states.

**EIGRP** is easy to configure and converges fast, but in practice belongs to Cisco networks. It is a good fit for a network that is entirely Cisco and likely to stay so, and a poor one for a mixed network.

**IS-IS** is a link state protocol common in service provider networks and some large data centres. It is rarely used in enterprise networks, so finding people who know it is harder.

**BGP** is for connecting to the internet, to providers and to other organisations, and increasingly inside very large data centres. It is not the default for a small network, and it normally runs on top of an IGP, not in place of one.

Think about IPv6 too, since a design that cannot carry it will need to be redone later. OSPFv3, EIGRP for IPv6 and RIPng carry IPv6 routes, and IS-IS can carry both IPv4 and IPv6.

### A decision outline

A simple way to apply the above:

```
One path out, few sites        -> static routes, default route
Small, mixed gear, simple      -> RIPv2 (lab or very small only)
Multi-vendor enterprise        -> OSPF
All-Cisco enterprise           -> OSPF or EIGRP
Connection to an ISP, multiple -> BGP (with an IGP inside)
 providers or own address space
```

This is a starting point, not a rule. Read each line as a question you ask in turn: is there only one way out, is the network small, are several vendors involved, is it all Cisco, does it connect to other organisations? The first line that fits is usually the simplest answer that meets the requirements. When two options are close, the tie-breaker is usually what the team knows and what the equipment supports, and the cost of changing later. A design that is slightly less elegant but that the whole team can troubleshoot at three in the morning is better than a clever one that only one person understands.

### Whatever you choose, secure it

Every protocol should be locked down. There are two basic steps. First, make the interfaces that face users, servers or the internet **passive**, so that the router advertises their networks but does not send routing updates out of them and does not form neighbours there. On Cisco IOS this is the `passive-interface` command under the routing process, for example `passive-interface GigabitEthernet0/1`. Without it, anyone who connects a device to a user port can try to speak the protocol to your routers.

Second, use **authentication** between neighbours. Routers then accept updates only from neighbours that share a key, so a false router cannot inject routes. OSPF, EIGRP, RIPv2 and BGP all support it, with different commands (later modules show them). Authentication does not protect against a trusted router that is misconfigured, but it stops outsiders.

### Writing the recommendation

In a real job you are asked to justify the choice, usually by a manager who does not know the protocols and wants to know why it costs what it costs. A good recommendation is short and has five parts: the requirements, the protocol you chose, why it fits, the alternatives you rejected, and the reason for each. For example: "Twelve sites, three Cisco and nine mixed, fast recovery needed, IPv6 planned. We recommend OSPF with a single backbone area and BFD for fast detection. EIGRP was rejected because the equipment is not all Cisco; RIP was rejected because of the hop limit and slow convergence." This is also the form that the project ticket for this module expects.

### In practice

- A new company has two offices connected by one provider link. You recommend a static route on each side. A protocol would add complexity with no benefit.
- A hospital group has 40 sites and equipment from three vendors, plus a requirement for IPv6. You choose OSPF, both OSPFv2 and OSPFv3, and use BFD on the WAN links.
- Before go-live, you run `show ip protocols` and check that user-facing interfaces are listed as passive, and that authentication is enabled on the neighbours.

### Common mistakes

- Picking the protocol you know best without checking it fits the requirements.
- Choosing a proprietary protocol and later adding another vendor's equipment.
- Treating the choice as permanent. Migrations are possible, but plan them as projects.
- Leaving updates open on every interface and every neighbour by default.

### Key ideas

- There is no best protocol, only the best fit for the size, vendors, skills and goals of a network.
- Static routes are enough where there is one path. OSPF is the usual multi-vendor enterprise choice, EIGRP suits all-Cisco networks, and BGP connects to the internet.
- Consider IPv6 support, the team's skills and room to grow.
- Secure whatever you choose with passive interfaces on user-facing links and authentication between neighbours.
- Write the choice down with the requirements, the reason and the rejected alternatives.

### Key terms

- **Passive interface**: an interface that is advertised but sends no routing updates.
- **Routing protocol authentication**: a shared secret or key that proves updates come from a trusted neighbour.
- **Scalability**: how well a design continues to work as the network grows.
