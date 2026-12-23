# Module 25: OSPF

Open Shortest Path First (OSPF) is the most widely used open-standard interior routing protocol in enterprise networks. It is a link state protocol: every router describes its own links, floods that description to the others, and each one runs the shortest path first calculation on the same map. This module covers how OSPF works, how neighbours form, how a designated router is chosen, how cost drives path selection, and how to configure and troubleshoot a single area. Examples use Cisco IOS and IOS XE; the concepts match OSPFv2 (RFC 2328) on every vendor.

## Lesson 1: How OSPF works

Ridgeway Housing Association has three sites, each with a router. R1 is at head office, and R2 and R3 serve two neighbourhood offices. At the start, the three routers know only their own connected networks, and a clerk at one office cannot reach a server at another. You could type static routes on every router, but each new office would mean editing every other router, and a failed link would mean someone has to notice and change the routes by hand. OSPF solves this by letting the routers tell each other about the networks they own and work out the best paths themselves. This lesson explains how, so that you can follow what the routers are doing before you configure or troubleshoot anything.

### The idea: share facts, then everyone draws the same map

Some routing protocols work by gossip: a router tells its neighbours "I can reach network X in 3 hops" and the neighbours pass the rumour on. OSPF is a **link state** protocol and works differently. Each router describes only its own surroundings, which are the interfaces it has, the networks they connect to and the cost of each, and sends that description to every router in the area. When all routers hold all the descriptions, each of them can draw the same map of the network and calculate paths on it. Nobody has to trust a neighbour's opinion about a distant network, because everyone sees the facts.

A single description of this kind is a **link-state advertisement**, or **LSA**. A router's collection of LSAs is its **link-state database**, or **LSDB**. Routers in the same area hold identical databases, which is the central rule of OSPF: if two routers disagree about the map, they are not working from the same facts, and routing will be wrong.

### How a path is chosen: the SPF calculation

Each router then runs the **SPF** (shortest path first) algorithm on its database. SPF, also known as Dijkstra's algorithm, starts from the router itself and finds the lowest-cost route to every other network, building a **shortest path tree** with the router at the root. The router puts the results in its routing table. Because every router runs the same calculation on the same map, but from a different starting point, they each get the routes that are correct for them. R1's tree has R1 at the root. R2's tree has R2 at the root. Both come from one LSDB.

When something changes, such as a link failing, the router next to the failure sends a new LSA. The LSA is flooded to everyone, each router updates its database, and each runs SPF again. This is why OSPF recovers by itself.

### Getting to know neighbours: the packets OSPF uses

OSPF does not use TCP or UDP. It runs directly over IP, as IP protocol number 89, and it uses five packet types:

| Packet | What it is for |
| --- | --- |
| Hello | Finds neighbours and keeps the relationship alive |
| Database Description (DBD) | Lists the LSAs a router holds, without their contents |
| Link State Request (LSR) | Asks for specific LSAs that a router is missing |
| Link State Update (LSU) | Carries full LSAs |
| Link State Acknowledgment (LSAck) | Confirms that LSAs arrived |

A router sends **Hello** packets out of every OSPF interface, to the multicast address 224.0.0.5, which means "all OSPF routers". When two routers on a link agree on certain settings, they become neighbours. Neighbours that go on to exchange their databases become **adjacent**. Lesson 2 covers that process step by step. Notice that Hello is not a one-off. Routers keep sending Hellos for as long as the link is up, and a neighbour whose Hellos stop arriving is declared down. The Hello is therefore both the introduction and the heartbeat, and most OSPF faults you will diagnose are settings that make one side stop trusting the other's Hello.

### Areas keep large networks manageable

In a small network, every router can hold every LSA. As the network grows, databases get large and every change forces every router to recalculate. OSPF divides a large network into **areas**. Routers in one area share one database and know the detail of that area only. **Area 0** is the **backbone**, and every other area connects to it. A router with interfaces in more than one area is an **area border router (ABR)**, and it passes summarised information between areas. A router that brings routes in from outside OSPF, such as a static default route or another protocol, is an **autonomous system boundary router (ASBR)**.

Ridgeway is small enough to need only area 0, and this module concentrates on that single-area design. The areas exist so that you recognise the terms when you meet a larger network.

### The LSA types you will see

Several LSA types carry different information. You mostly need to know the first five: type 1 (router LSA) describes a router's own links and is flooded inside its area; type 2 (network LSA) is created by the designated router for a shared segment (Lesson 3); type 3 (summary LSA) is created by an ABR to describe networks in one area to another; type 4 tells routers where an ASBR is; and type 5 carries external routes injected by an ASBR. LSAs are also refreshed regularly, by default every 30 minutes, and each carries a sequence number so that routers can tell new versions from old ones.

### Every router needs an identity: the router ID

OSPF identifies each router by a 32-bit **router ID**, written like an IPv4 address, for example 192.0.2.1. It does not need to be an address that exists on an interface, but it must be unique in the network. On Cisco IOS the router ID is chosen in this order: the `router-id` command if you set one, otherwise the highest IP address on an active loopback interface, otherwise the highest IP address on an active physical interface. Because the automatic choices can change when an interface goes down or an address is added, it is better to set it by hand.

### In practice

Check whether OSPF is running and what the router ID is:

```
R1# show ip protocols
R1# show ip ospf
```

The first command lists the routing protocols active on the router, with their networks and sources of routing information. The second shows OSPF's own details, including the router ID, the area list and the timers. To look at the database, use:

```
R1# show ip ospf database
```

Each line is an LSA, listed by type, advertising router and age. OSPF routes appear in the routing table with the code `O`, and `O IA` for routes from another area and `O E1` or `O E2` for external routes. Their administrative distance is 110. Set the router ID by hand so it never depends on which interface is up, and use a loopback address for the purpose, since a loopback does not go down with a cable.

### Common mistakes

- Letting the router ID be chosen automatically, then having it change after a reboot or an interface change.
- Giving two routers the same router ID. They will flap, and the databases will be inconsistent.
- Creating an area that does not connect to area 0 and expecting routes to cross.
- Thinking OSPF uses TCP or UDP port numbers. It does not, so a firewall must permit IP protocol 89 instead.

### Key ideas

- OSPF is a link state protocol: each router floods LSAs describing its own links, and every router in an area holds the same database.
- Each router runs SPF on that database to build a tree with itself at the root and installs the best routes.
- OSPF runs directly over IP (protocol 89) and uses Hello, DBD, LSR, LSU and LSAck packets.
- Areas keep databases small. Area 0 is the backbone, ABRs join areas and ASBRs bring in outside routes.
- Every router needs a unique router ID, best set by hand.

### Key terms

- **LSA**: a link-state advertisement, one piece of the topology information OSPF floods.
- **LSDB**: the link-state database, the set of LSAs a router holds.
- **SPF**: the shortest path first calculation that turns the database into routes.
- **Area**: a group of routers that share one LSDB.
- **ABR**: a router connected to more than one area.
- **ASBR**: a router that injects routes from outside OSPF.
- **Router ID**: the 32-bit number that uniquely identifies a router in OSPF.

## Lesson 2: Neighbors and adjacencies

When R2 at Ridgeway is first plugged into the head office switch, it knows nothing about R1. For OSPF to work, the two routers must find each other, check that they are compatible and copy each other's databases, in that order. This lesson follows that process state by state, so that when a neighbour is stuck you can say which step failed and why. By the end you should be able to read `show ip ospf neighbor` and name the setting to check.

### Two relationships, not one

OSPF separates two ideas that are easy to mix up. Routers become **neighbours** when they have heard each other's Hellos and agreed that they are compatible. Neighbours become **adjacent** when they have gone on to synchronise their databases. Only adjacent routers send each other routing information. Not every pair of neighbours becomes adjacent, as Lesson 3 explains, but every adjacency begins as a neighbour relationship. Keeping the two words apart helps when you read output: a router can be a neighbour and still not have a single route from the other, because the exchange of databases that makes routes possible has not finished.

### The states a neighbour passes through

Follow the states in the diagram as you read. They run in order, and each one tells you how far two routers got.

{{visual:ospf-neighbor-states}}

**Down** is the starting state, with no Hellos received. R1 and R2 are connected, and R1 sends a Hello. When R2 receives it, R2 records R1 and moves to **Init**: it has heard R1, but R1 has not yet said that it has heard R2. R2 then sends its own Hello, and this one includes R1's router ID in a list of neighbours it has seen. When R1 receives a Hello that lists R1 itself, it knows the other side hears it too, and the state becomes **2-Way**. Two-way communication is now confirmed. On a link between two routers, the next step starts automatically. On a shared Ethernet segment, only some pairs continue, as Lesson 3 explains.

The routers now start to swap databases. In **ExStart** they decide which of them leads, the router with the higher router ID, and they agree on a starting sequence number. In **Exchange** they send Database Description packets that list the LSAs they hold, with headers only and not contents. Each router compares the list with its own database. In **Loading** it sends Link State Requests for the LSAs it is missing, and the other side replies with Link State Updates. When the databases match, the state is **Full**, and the routers are adjacent. Each runs SPF on the shared database.

### What must match before routers agree

Not every pair of routers that hear each other become neighbours. The Hello carries settings, and routers check them against their own. Both ends of the link must have the same **area ID**, the same **hello and dead intervals**, matching **authentication**, and the same area type flags (such as stub). On a broadcast network such as Ethernet, they must also be on the same subnet with the same mask. Their router IDs must differ. A router that finds a mismatch simply ignores the Hello, which is why mismatches produce neighbours that never appear, with no error message on the router.

The default timers are a hello of 10 seconds and a dead interval of 40 seconds on broadcast and point-to-point networks, and 30 and 120 on non-broadcast networks. The **dead interval** is how long a router waits without hearing a Hello before it declares the neighbour down. If you change the hello interval on IOS, the dead interval is automatically reset to four times the new hello, but the neighbour still has its old values, so the two no longer match.

### MTU: a mismatch that appears late

One setting is not in the Hello. The MTU, the largest packet an interface can send, is carried in the Database Description packets. If the two interfaces have different MTUs, the routers get through Hello and 2-Way without trouble and then stick in ExStart or Exchange, because the larger side's database packets are too big for the smaller side. The signature, a neighbour that gets as far as ExStart and never reaches Full, matters, and Lesson 7 returns to it.

### Two-way is sometimes the final state

On an Ethernet segment with three or more routers, two routers that are neither the designated router nor the backup (the next lesson) stay at 2-Way with each other. That is normal: they do not need to exchange databases directly, because both are adjacent to the DR and BDR. The two DROthers still receive everything through the DR, so their databases are identical to everyone else's. If you see 2-Way and the routes are all present, nothing is wrong. Only when 2-Way appears with a router that should be the DR or BDR, and routes are missing, should you suspect a problem.

### Interfaces that should not form neighbours

A user-facing LAN interface needs to be advertised in OSPF, so other routers can reach the network, but there is no point sending Hellos towards PCs, and an unknown device on that segment could try to join. A **passive interface** advertises its network but sends no Hellos, so no neighbour forms. Use it on every interface that does not lead to another router. OSPF also supports authentication, for example with HMAC-SHA keys in newer IOS releases, so that a rogue device without the key cannot join the area.

### In practice

List neighbours and their states:

```
R1# show ip ospf neighbor

Neighbor ID     Pri   State           Dead Time   Address         Interface
192.0.2.2         1   FULL/BDR        00:00:36    10.1.1.2        GigabitEthernet0/0
192.0.2.3         1   FULL/DR         00:00:31    10.1.1.3        GigabitEthernet0/0
```

Read it left to right: the neighbour's router ID, its priority, the state and the role of the neighbour on the segment, how long until the dead timer expires (it resets every time a Hello arrives, so it should keep returning to about 40 seconds), the neighbour's address and the local interface. To see an interface's area, timers and network type, use:

```
R1# show ip ospf interface GigabitEthernet0/0
```

Watch adjacencies change live while you fix a fault with `debug ip ospf adj`, and turn debugging off afterwards with `undebug all`, because debug output can overload a busy router.

### Common mistakes

- Stopping the investigation at Init or 2-Way and assuming it is broken. 2-Way between two non-DR routers is correct.
- Changing the hello interval on one side only. The other router still has its old timers, so the two no longer match.
- Putting the link in different areas on each end.
- Ignoring MTU when a neighbour sticks in ExStart.

### Key ideas

- Routers become neighbours after seeing each other's Hellos and agreeing on settings, and adjacent after they synchronise databases.
- The states run Down, Init, 2-Way, ExStart, Exchange, Loading and Full.
- Area ID, timers, authentication, area type and (on broadcast links) subnet must match, and router IDs must differ.
- A neighbour stuck in ExStart or Exchange points at an MTU mismatch.
- Use passive interfaces on links with no OSPF neighbours, and authenticate OSPF.

### Key terms

- **Neighbour**: a router on the same link that has seen and agreed with this router's Hello.
- **Adjacency**: a neighbour relationship in which the routers exchange databases (state Full).
- **Hello interval**: how often Hellos are sent.
- **Dead interval**: how long without a Hello before the neighbour is declared down.
- **Passive interface**: an interface that is advertised but sends no Hellos.

## Lesson 3: DR and BDR elections

The three Ridgeway routers sit on the same switch at head office, on the segment 10.1.1.0/24, and each hears the other two. If every pair formed a full adjacency, three routers would need three adjacencies, which is manageable. With ten routers it would be 45, each exchanging databases and each flooding every change to all the others. This lesson explains how OSPF avoids that on shared segments by electing one router to act as the centre, and how to choose which router it is. By the end you should be able to predict the winner of an election and explain what the roles mean in the neighbour table.

### The problem on a shared segment

On a **broadcast** network, such as Ethernet, many routers share one segment and can all talk to each other. Full adjacencies between every pair would number n(n-1)/2 for n routers, so the work grows quickly as routers are added. Every topology change would be sent over every adjacency, and the same LSA would arrive many times. Each adjacency also costs memory and processing on the router, because it keeps its own state and its own retransmission timers. A segment with many routers could therefore spend more effort keeping adjacencies alive than carrying traffic.

### The solution: a designated router

OSPF elects a **designated router (DR)** and a **backup designated router (BDR)** on each broadcast segment. Every other router, called a **DROther**, forms a Full adjacency only with the DR and the BDR. The DR acts as the point where information is collected and handed out. A DROther sends its updates to the multicast address 224.0.0.6, which means "all DRouters", and only the DR and BDR listen. The DR then floods the updates to everyone on 224.0.0.5. The BDR does nothing visible but stays in step, ready to take over if the DR fails. The DR also creates the type 2 LSA that describes the segment.

### How the winner is chosen

The election uses two values, in this order. First, the router with the highest **interface priority** wins. The default priority is 1, and you can set it from 0 to 255 per interface. Second, if priorities tie, the router with the highest **router ID** wins. The best candidate becomes the DR and the runner-up becomes the BDR. A priority of **0** means the router is never a candidate.

At Ridgeway all three routers have priority 1, so the highest router ID wins. R3 has 192.0.2.3, so R3 becomes the DR and R2 (192.0.2.2) becomes the BDR. R1 has the lowest ID, 192.0.2.1, so it is a DROther. That is exactly what R1's neighbour table showed in Lesson 2: FULL/DR for R3 and FULL/BDR for R2. If there were a fourth router that was also a DROther, R1 would show 2-Way with it, which is normal.

### The election is not pre-emptive

A detail that surprises people: once a DR and BDR exist, a router with a higher priority that joins later does not take over. It waits until the DR fails. When the DR fails, the BDR is promoted to DR immediately, and a new BDR is elected. If R1's priority were raised to 100 now, nothing would change until R3 failed or the OSPF process was restarted on the routers. This stability avoids needless disruption, but it means that to choose the DR deliberately, you must set the priorities before the routers start, or restart OSPF afterwards. The router that is DR at any time is the one that was elected first, not necessarily the best.

### When no election is needed

On a **point-to-point** link, there are only two routers, so there is no DR or BDR and no election. Serial links running PPP or HDLC default to this type. Ethernet defaults to broadcast, though. For two routers connected by a dedicated Ethernet cable, a DR election is wasted effort, and setting the network type to point-to-point on both ends skips it and brings the adjacency up more quickly. When the election runs, the routers wait through a **wait timer**, equal to the dead interval, to hear whether a DR already exists, so a broadcast-type link of two routers can take 40 seconds before the neighbours reach Full. On a point-to-point link that wait does not apply.

### Choosing the DR on purpose

The DR does extra work, so it should be a capable router that is reliably up. A small branch router should not be the DR on a busy segment. Give the preferred DR and BDR a higher priority, and give routers that must never take the role a priority of 0. At Ridgeway, the head office routers are better placed than the neighbourhood office routers, because they have faster links and more memory, and a failure at a small office should not disturb the segment that everyone shares. A common arrangement is to give the two best routers priorities such as 200 and 100 and leave the rest at the default or set them to 0.

### In practice

See a router's role on an interface:

```
R1# show ip ospf interface GigabitEthernet0/0
```

The output includes the network type, the cost, the priority, the DR and BDR addresses and the router's own state, for example `State DROTHER`. To raise a router's priority:

```
R2(config)# interface GigabitEthernet0/0
R2(config-if)# ip ospf priority 100
```

And to make an edge router ineligible:

```
R1(config-if)# ip ospf priority 0
```

Remember that changing the priority on a running network has no effect until the next election. For a two-router Ethernet link, use `ip ospf network point-to-point` on both ends.

### Common mistakes

- Expecting a new high-priority router to take over the DR role at once. It will not until the DR fails or the OSPF process restarts on the routers.
- Setting point-to-point on only one end. Both ends must use the same network type.
- Letting a small, underpowered router become the DR on a busy segment.
- Reading 2-Way between two DROthers as a fault.

### Key ideas

- On broadcast segments, routers form Full adjacencies only with the DR and BDR, which keeps the number of adjacencies and the flooding small.
- DROthers send to 224.0.0.6, and the DR floods to 224.0.0.5.
- The highest priority wins, then the highest router ID. Priority 0 means never.
- The election is not pre-emptive, so set priorities before the routers start.
- Point-to-point links have no election.

### Key terms

- **DR**: the designated router that every other router on a broadcast segment forms an adjacency with.
- **BDR**: the backup designated router, ready to take over.
- **DROther**: a router that is neither DR nor BDR.
- **Priority**: the per-interface value (0 to 255) used to decide the election.
- **Broadcast network**: a shared segment, such as Ethernet, where many routers can talk to each other.

## Lesson 4: OSPF cost and path selection

The Ridgeway network gets a second path between R1 and R3: besides the shared segment at 1 Gb/s, a direct Fast Ethernet link (100 Mb/s) between them, as a backup. The team expects traffic to use the fast path and the slow one only if the fast one fails. After turning OSPF on, they find R1 sending traffic across both. This lesson explains how OSPF measures a path, why the default settings can hide the difference between fast and slow links, and how to fix it. By the end you should be able to work out a path's cost by hand and make OSPF prefer the link you intend.

### Cost is OSPF's measure of a path

Each OSPF interface has a **cost**, a number representing how undesirable it is to send traffic out of that interface. Lower is better. The cost of a path is the sum of the costs of the outgoing interfaces along the path, from the router doing the calculation to the destination network. A router adds the cost of the interface it sends out of, and so on at each hop, including the interface that connects the destination network to the last router. OSPF chooses the path with the lowest total.

On Cisco IOS, the cost of an interface is calculated by dividing a **reference bandwidth** by the interface bandwidth. The default reference bandwidth is 100 Mb/s, and the result can never be less than 1. A 10 Mb/s link costs 10. A 100 Mb/s link costs 1, and so does a 1 Gb/s link, because 100 divided by 1000 is less than 1 and is raised to 1. The same applies to 10 Gb/s.

### The default hides your fast links

That is the cause of the Ridgeway problem. With the default reference, the gigabit shared segment and the Fast Ethernet backup both cost 1. From R1 to R3's LAN 192.168.30.0/24, both paths add up to 2 (the outgoing link plus R3's LAN interface), so OSPF sees two equal-cost paths and shares traffic across them. The slow link carries half of the traffic, exactly what the team did not want.

The fix is to raise the reference bandwidth so that fast links also cost more than 1, and to do it identically on every router. Using 100000, which is 100 Gb/s expressed in Mb/s, a 100 Mb/s link costs 1000, a 1 Gb/s link costs 100 and a 10 Gb/s link costs 10. Now R1's cost to the LAN is 100 + 100 = 200 by way of the gigabit segment and 1000 + 100 = 1100 by way of the Fast Ethernet link, so the gigabit path wins and the slow link is held in reserve.

```
R1(config)# router ospf 1
R1(config-router)# auto-cost reference-bandwidth 100000
```

The number is in Mb/s. Because every router calculates costs only for its own interfaces, if one router has a different reference bandwidth, its costs are not comparable with its neighbours' costs, and paths become inconsistent. Set the same value on every router in the network (IOS prints a warning to remind you).

### Setting a cost by hand

You can also set the cost of one interface directly. It overrides the calculated value:

```
R1(config)# interface FastEthernet0/1
R1(config-if)# ip ospf cost 500
```

Explicit costs are useful for steering traffic where the bandwidth is not the full story, such as a cheap link that you want to use only as a backup. Do not use the `bandwidth` command for this. It changes the number OSPF uses in its calculation, but it also affects other things, such as the utilisation figures that monitoring tools report, and it does not change the real speed of the link.

### Equal costs and route types

If several paths have the same lowest total cost, OSPF installs all of them and shares traffic across them, which is **equal-cost multipath (ECMP)**. That is sometimes what you want and sometimes, as above, a symptom of a design problem.

Cost also is not the only thing OSPF compares. Routes have a type, and the type is checked before the cost: routes inside the router's own area (intra-area) are preferred to routes from another area (inter-area), and both are preferred to external routes. A route with a higher cost can therefore win if it is a better type.

Remember that cost is only OSPF's own metric. When OSPF competes with another source, such as a static route to the same prefix, administrative distance decides (OSPF is 110 by default), as Module 22 explained.

### In practice

See each interface's cost:

```
R1# show ip ospf interface brief
Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C
Gi0/0        1     0               10.1.1.1/24        100   DROTH 2/2
Fa0/1        1     0               10.1.3.1/30        1000  P2P   1/1
Gi0/1        1     0               192.168.10.1/24    100   DR    0/0
```

Then read what the router chose for a destination:

```
R1# show ip route 192.168.30.0
Routing entry for 192.168.30.0/24
  Known via "ospf 1", distance 110, metric 200, type intra area
```

Work out the cost of the path by hand by adding the outgoing interface costs, and compare the result with the metric (here 100 + 100 = 200). If the router chose a different path from the one you expected, find the interface where your assumption was wrong.

### Common mistakes

- Leaving the default reference bandwidth on a network with gigabit and faster links, so a 1 Gb/s link and a 10 Gb/s link look equal.
- Setting a different reference bandwidth on some routers only. Costs then disagree and paths become inconsistent. Make it the same everywhere.
- Adding the cost of the incoming interface instead of the outgoing one.
- Using `bandwidth` to change OSPF cost when `ip ospf cost` states the intention directly.

### Key ideas

- Cost is the OSPF metric. A path's cost is the sum of the outgoing interface costs, and the lowest total wins.
- IOS calculates interface cost as reference bandwidth divided by bandwidth, with a minimum of 1. The default reference is 100 Mb/s, so Fast Ethernet and faster all cost 1.
- Set `auto-cost reference-bandwidth` to the same higher value on every router, or set `ip ospf cost` on interfaces directly.
- Equal-cost paths are used together.
- Route type (intra-area, inter-area, external) is compared before cost.

### Key terms

- **Cost**: the OSPF metric for an interface, lower is better.
- **Reference bandwidth**: the value divided by an interface's bandwidth to calculate its cost.
- **ECMP**: equal-cost multipath, using several equal-cost paths at once.
- **Intra-area route**: a route to a destination in the same area.

## Lesson 5: Configure single-area OSPF

Ridgeway's three routers are cabled and addressed, and they need OSPF. A single-area design, with every router in area 0, is the simplest and the right place to start. This lesson builds the configuration for R1 one decision at a time, explains what each command does, and shows how to confirm that it works. By the end you should be able to configure OSPF on a router from a diagram, using either of the two ways of enabling it on interfaces.

### The pieces of the configuration

First, you start an OSPF process with a **process ID**, such as `router ospf 1`. The number is only local to the router. It lets one router run several OSPF processes, and it does not need to match the neighbours' numbers, although using the same one everywhere keeps the configuration easy to read.

Second, you set the **router ID** by hand, as Lesson 1 recommended, so that it never changes when an interface does.

Third, you tell OSPF which interfaces to run on and which area they belong to. There are two ways to do it. The `network` command takes an address and a **wildcard mask**, and any interface whose address falls within that range joins the area. A wildcard mask is the inverse of a subnet mask: a 0 bit means "this bit must match" and a 1 bit means "ignore it", so `0.0.0.255` matches any address in a /24. The second way is the interface command `ip ospf <process> area <area>`, which enables OSPF on that one interface directly and leaves no doubt about which interfaces take part.

OSPF advertises the network of every interface it is enabled on, including passive ones. That is how R1's LAN reaches the other routers without any Hellos being sent onto it.

### The configuration for R1

R1 has the shared head office segment on GigabitEthernet0/0 (10.1.1.1/24) and a user LAN on GigabitEthernet0/1 (192.168.10.1/24):

```
R1(config)# router ospf 1
R1(config-router)# router-id 192.0.2.1
R1(config-router)# auto-cost reference-bandwidth 100000
R1(config-router)# passive-interface default
R1(config-router)# no passive-interface GigabitEthernet0/0
R1(config-router)# network 10.1.1.0 0.0.0.255 area 0
R1(config-router)# network 192.168.10.0 0.0.0.255 area 0
```

Read it line by line. The first creates the process. The second sets the router ID. The third makes the cost calculation sensible for gigabit links, and it must be the same on R2 and R3. `passive-interface default` makes every interface passive, which is the safer default: new interfaces cannot form neighbours by accident. `no passive-interface GigabitEthernet0/0` then turns Hellos back on for the one link that leads to other routers. The last two lines enable OSPF on the two networks. The LAN stays passive, so its network is advertised but no Hellos leave it.

The same result using interface commands is:

```
R1(config)# interface GigabitEthernet0/0
R1(config-if)# ip ospf 1 area 0
R1(config)# interface GigabitEthernet0/1
R1(config-if)# ip ospf 1 area 0
```

Both approaches work. Choose one per router and stick to it, because mixing them makes it hard to see which interfaces take part. A `network` statement is also less precise than it looks. It matches interfaces by address, not by name, so `network 10.1.1.0 0.0.0.255 area 0` enables OSPF on every interface of the router whose address lies anywhere in 10.1.1.0 to 10.1.1.255. The wildcard mask is worked out from the subnet mask by subtracting each octet from 255, so a /30 (255.255.255.252) becomes 0.0.0.3, and a single address uses 0.0.0.0. When in doubt, `show ip ospf interface brief` lists the interfaces OSPF actually took, which is the true answer.

### Sharing a default route

If R1 has a route to the internet, it can tell the other routers. First give it a default route, then ask OSPF to advertise it:

```
R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
R1(config)# router ospf 1
R1(config-router)# default-information originate
```

The routers then learn 0.0.0.0/0 as an external route, so the branches do not need their own static defaults. R1 becomes an ASBR for this route, since it brings a route in from outside OSPF. By default OSPF advertises the default route only while the router itself has one, so if R1's uplink route is removed, the branches lose their default too, which is the behaviour you want.

### Checking that it works

Before you rely on the configuration, verify in the order the protocol works: neighbours first, then routes, then traffic.

```
R1# show ip ospf neighbor
R1# show ip route ospf
R1# ping 192.168.20.1 source GigabitEthernet0/1
```

The neighbour table should show R2 and R3 as Full, and the routing table should list the other routers' LANs with the code `O`. The ping, sent from R1's own LAN address towards R2's LAN, tests the whole path in both directions, since R2 must have a route back to R1's LAN to reply. A ping sourced from the router's own interface proves less, because the reply address would be a connected one. Finally, save the configuration with `copy running-config startup-config`, or it is lost at the next reload.

### In practice

A ticket asks you to add a fourth office, R4, to the Ridgeway network. Give R4 the same shape as the others: a unique router ID, the same reference bandwidth, passive interfaces by default and area 0 on its two networks.

```
R4(config)# router ospf 1
R4(config-router)# router-id 192.0.2.4
R4(config-router)# auto-cost reference-bandwidth 100000
R4(config-router)# passive-interface default
R4(config-router)# no passive-interface GigabitEthernet0/0
R4(config-router)# network 10.1.1.0 0.0.0.255 area 0
R4(config-router)# network 192.168.40.0 0.0.0.255 area 0
```

After saving, check R4's neighbours with `show ip ospf neighbor` and expect R1, R2 and R3 to be listed, with the DR and BDR as Full and the other as 2-Way. Then look at R1 with `show ip route ospf` and confirm that 192.168.40.0/24 appears with the code `O`. Finally, ping from R1's LAN to R4's LAN. If the neighbour is missing, Lesson 6 gives the method. If R4 does not become the DR, that is expected: its priority is 1, and the election is not pre-emptive.

Write the change down in the ticket: the configuration lines, the commands that proved it and the ping result.

### Common mistakes

- Using a subnet mask instead of a wildcard mask in the `network` command. `0.0.0.255` is correct for a /24, and `255.255.255.0` is not.
- A `network` statement that does not match the interface address, so OSPF never starts on it.
- Forgetting `no passive-interface` on the link to the neighbour, so no Hellos are sent.
- Using a different area on one end of a link.
- Not saving the configuration.

### Key ideas

- Start a process, set the router ID, enable OSPF on interfaces with `network` and a wildcard mask or with `ip ospf <process> area <area>`.
- The process ID is local and need not match neighbours.
- Make user-facing interfaces passive. `passive-interface default` followed by `no passive-interface` on router links is the safe pattern.
- Set the same reference bandwidth on every router.
- `default-information originate` shares a default route.
- Verify neighbours, then routes, then end-to-end traffic, and save the configuration.

### Key terms

- **Process ID**: a number identifying an OSPF process on one router; it does not need to match other routers.
- **Wildcard mask**: a mask where 0 bits must match and 1 bits are ignored.
- **`passive-interface`**: stops Hellos on an interface while still advertising its network.
- **`default-information originate`**: advertises a default route into OSPF.

## Lesson 6: Troubleshoot OSPF neighbors

On Monday morning, the Ridgeway ticket arrives: users at the second neighbourhood office cannot reach the finance server at head office, and R3 shows no OSPF routes. This lesson gives you a method for faults like this one, so that you start at the right place and change one thing at a time. By the end you should be able to work from the symptom to the setting that is wrong, using the neighbour state as your guide.

### Work from the bottom up

OSPF faults are easier to find when you check in the same order each time, from the cable upwards. The order follows the way an adjacency forms:

1. Can the two routers ping each other's link addresses? If not, the problem is below OSPF: the interface, the cable, the VLAN or the addressing.
2. Is OSPF enabled on the interface, and is the interface passive?
3. Do neighbours appear, and in what state?
4. If they are Full, does the database contain the routes?
5. Do those routes reach the routing table?

Each step either clears a layer or points you at the fault. A ping between the link addresses is the cheapest test there is, and it settles a surprising number of tickets. It also catches access lists, since OSPF packets are not ICMP, so a ping that works while no neighbour forms suggests that something is treating OSPF differently from ordinary traffic, such as a filter that permits ICMP but not IP protocol 89. Do not skip ahead to the database when no neighbour exists. The order also protects you from a common trap: a missing route looks like a routing problem, so people start on the routing table. But a routing table can only be as good as the database, and the database as good as the adjacency, so starting at the top tends to mean hours spent in the wrong place.

### What the neighbour state tells you

The state is the best clue, because each failure stops a neighbour at a different point.

**No neighbour at all** means the Hellos never got through, or were ignored. The usual causes are: the interface is down, OSPF is not enabled on it, it is passive, an access list blocks OSPF (IP protocol 89) or the multicast Hellos, the two ends are in different subnets, or a Hello setting does not match, such as the area, the timers or the authentication. Because a router silently ignores a Hello with settings it does not accept, "no neighbour" is the most common and least informative result.

**Stuck in Init** means this router receives the other's Hellos, but the other does not receive its. Something blocks traffic in one direction: an access list, a one-way link fault or mismatched authentication.

**Stuck in ExStart or Exchange** points at an MTU mismatch, covered further in Lesson 7. The routers got as far as the database exchange, so the Hello settings are fine.

**Flapping**, a neighbour that goes up and down, points at timer mismatches that work only now and then, an unstable physical link or duplicate router IDs.

**Full, but a route is missing** means the adjacency is not the problem. Look at the `network` statements on the router that should advertise it, the area types, summarisation and filtering. A route that is in the database but not in the routing table can be beaten by another source with a lower administrative distance, such as a forgotten static route, as Module 22 showed. When this happens, `show ip route <prefix>` names the source that won, and the OSPF route is simply absent.

### The Ridgeway ticket, step by step

Start on R3, the router with no routes. The first command shows whether it has any neighbours:

```
R3# show ip ospf neighbor
R3#
```

The empty output means no neighbour exists. Check the interface:

```
R3# show ip ospf interface brief
Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C
Gi0/0        1     0               10.1.1.3/24        100   DR    0/0
```

OSPF is running on Gi0/0 in area 0 and the interface is up, so step 2 passes. It still has no neighbours, so compare the timers and settings with R1's:

```
R3# show ip ospf interface GigabitEthernet0/0
  Timer intervals configured, Hello 5, Dead 20, Wait 20, Retransmit 5
R1# show ip ospf interface GigabitEthernet0/0
  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5
```

There is the fault. Someone set `ip ospf hello-interval 5` on R3, and R1 ignores R3's Hellos because its hello and dead values differ. Remove the line on R3 (`no ip ospf hello-interval`), and within a few seconds `show ip ospf neighbor` lists R1 and R2 as Full. Then confirm the whole path with a ping from the office LAN to the finance server, because seeing the neighbour does not prove that traffic flows. Before you close the ticket, also check R3's table with `show ip route ospf`: the head office LAN and the finance server's subnet should now appear with the code `O`. If the neighbour is Full and the routes are still missing, you have moved to step 4 of the order, and the next place to look is the database.

### In practice

A quick checklist to run on both routers:

```
R1# show ip ospf interface brief
R1# show ip ospf neighbor
R1# show ip ospf interface GigabitEthernet0/0
R1# show ip protocols
R1# show running-config | section ospf
R1# show ip ospf database
R1# show ip route ospf
```

Compare the output on the two routers, side by side: area, hello and dead timers, network type, MTU, and the subnet and mask. The mismatch is almost always visible in one of those lines. When the cause is a mismatch, correct the setting on the router that is wrong and wait for a Hello, and the neighbour should reach Full within seconds.

Fix an MTU mismatch by making the two interface MTUs equal. The `ip ospf mtu-ignore` command hides the problem and is better avoided. Finally, write down what you found, what you changed and how you checked it. The ticket in this module's project asks for exactly that.

### Common mistakes

- Changing several things at once, so you cannot tell which fixed it.
- Leaving a debug command running.
- Looking at only one router. Many faults are in the configuration on the other side.
- Declaring it fixed after seeing the neighbour but not testing end-to-end reachability.

### Key ideas

- Check in the same order every time: link, OSPF on the interface, neighbour state, database, routing table.
- No neighbour usually means a blocked or ignored Hello, such as a mismatch in area, timers or authentication, a passive interface or an access list.
- Init means Hellos arrive in one direction only. ExStart or Exchange points at MTU. Flapping points at timers, links or duplicate router IDs.
- Full neighbours with a missing route point at advertisement, filtering or a lower administrative distance.
- Change one thing at a time and test end to end.

### Key terms

- **Init**: a neighbour state meaning Hellos arrive from the other router, but it has not listed this router yet.
- **ExStart**: the state where routers decide who leads the database exchange.
- **MTU mismatch**: interfaces at the two ends disagree on the largest packet size.
- **`mtu-ignore`**: a command that skips the MTU check in database exchange, usually hiding the real problem.

## Lesson 7: OSPF network types and MTU mismatch

R1 and R3 at Ridgeway are joined by a dedicated Fast Ethernet cable, with nothing else on it. Out of the box, OSPF treats that cable as a shared Ethernet segment and elects a DR on a link with two routers on it. A few weeks later, the provider changes a circuit, one end of the link ends up with a different MTU, and the neighbour sticks. Both situations come from settings that the Hello and database exchange depend on. This lesson explains the OSPF network types, what goes wrong when two ends disagree, and how an MTU mismatch shows itself. By the end you should be able to choose the right type for a link and recognise a mismatch from its symptoms.

### What a network type controls

Every OSPF interface has a **network type**, which tells OSPF two things: how to find neighbours, and whether to elect a DR and BDR. It also sets the default timers. Routers on a link must agree on it. The main types are:

| Type | Used on | DR/BDR | Neighbours found | Default Hello / Dead |
| --- | --- | --- | --- | --- |
| Broadcast | Ethernet (the default) | Yes | Multicast Hello to 224.0.0.5 | 10 / 40 |
| Point-to-point | Serial links with HDLC or PPP, and Ethernet links you configure | No | Multicast Hello | 10 / 40 |
| Non-broadcast (NBMA) | Multi-access networks that cannot broadcast, such as old Frame Relay | Yes | Neighbours configured by hand | 30 / 120 |
| Point-to-multipoint | Hub-and-spoke networks, treated as many point-to-point links | No | Multicast Hello | 30 / 120 |

For the dedicated cable between R1 and R3, the point-to-point type is the right choice. With only two routers on the link, a DR election gains nothing and costs a few seconds while the routers wait for it, so `ip ospf network point-to-point` skips the election and brings the adjacency up faster. As in Lesson 3, both ends must be changed.

### Loopbacks are special

A loopback interface represents the router itself, not a network. OSPF therefore advertises a loopback address as a `/32` host route, whatever mask you configured on it, unless you change its type to point-to-point. If you give a loopback 192.0.2.1/24 and wonder why other routers see 192.0.2.1/32, this is the reason. For a router ID or management address this is what you want, because a single address needs only a host route. It is a surprise only if you expected the loopback to represent a whole subnet. In that case, set `ip ospf network point-to-point` on the loopback, and it will be advertised with its real mask.

### When the types do not agree

A **network type mismatch** is a configuration fault, and its effect depends on the timers. If the two types give different Hello and Dead values, for example broadcast (10 and 40) on one side and point-to-multipoint (30 and 120) on the other, the routers ignore each other's Hellos and no neighbour forms. This looks exactly like the timer mismatch in Lesson 6. If the timers happen to match, as with broadcast against point-to-point, the neighbours can reach Full but disagree on how the link is described: one side expects a DR and describes the segment with a network LSA, and the other does not. The result is routes that are missing or wrong, even though `show ip ospf neighbor` looks healthy. The lesson for troubleshooting is simple: always compare the network type on both ends, not only the state.

### MTU and the database exchange

The **MTU** is the largest packet an interface will send. Each Database Description (DBD) packet carries the sender's interface MTU. A router that receives a DBD advertising a larger MTU than its own interface can accept rejects the packet. This is specified in RFC 2328, section 10.6. The two routers never finish the exchange, because the one with the smaller MTU refuses the larger side's packets, and the adjacency fails.

The signature is distinctive. The neighbour passes Init and 2-Way, because the Hellos are fine, then keeps cycling through **ExStart** and **Exchange** and never reaches Full. The router log may show the adjacency going down with "too many retransmissions". Because the Hello settings all matched, looking at timers or areas is a waste of time here: the fault is in the packet size.

OSPF uses the interface's IP MTU. On Cisco IOS that is the value of `ip mtu`, which defaults to the interface MTU. Typical reasons for two ends to differ are a tunnel, a jumbo-frame interface at one end, and a provider circuit that adds its own overhead. Where the two ends really cannot be the same, the usual fix is to make the larger side smaller, not to ignore the check. The reason is that a mismatch is a sign that packets of one size cannot cross the link in full. If the check is turned off, OSPF itself may work, because most of its packets are small, but a large LSU or any application packet bigger than the smaller MTU will be dropped or fragmented. The fault then moves from a visible stuck neighbour to intermittent problems that are much harder to trace. Match the MTUs so that the problem stays visible and gets solved.

### In practice

Check the network type, timers and state of one interface:

```
R1# show ip ospf interface FastEthernet0/1
FastEthernet0/1 is up, line protocol is up
  Internet Address 10.1.3.1/30, Area 0
  Process ID 1, Router ID 192.0.2.1, Network Type BROADCAST, Cost: 1000
  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5
```

The network type is the third line. Change a two-router Ethernet link to point-to-point on both routers:

```
R1(config)# interface FastEthernet0/1
R1(config-if)# ip ospf network point-to-point
```

To diagnose an MTU mismatch, look for the stuck neighbour and then compare the MTU at both ends:

```
R1# show ip ospf neighbor
Neighbor ID     Pri   State           Dead Time   Address         Interface
192.0.2.3         1   EXSTART/DR      00:00:36    10.1.3.2        FastEthernet0/1
R1# show interfaces FastEthernet0/1 | include MTU
R3# show interfaces FastEthernet0/1 | include MTU
```

To see the exact message, `debug ip ospf adj` reports "Nbr ... has larger interface MTU" on the router with the smaller MTU. Turn debugging off with `undebug all` as soon as you have the answer. Fix the mismatch by making both ends the same, using the interface MTU or `ip mtu`. The interface command `ip ospf mtu-ignore` turns the check off. It lets the adjacency form, but traffic larger than the smaller MTU will still be dropped or fragmented, so use it only as a short-term measure.

### Common mistakes

- Changing the network type on one router only, which creates a mismatch instead of fixing one.
- Treating a neighbour stuck in ExStart as a Hello or authentication problem. Those faults stop a neighbour before this state.
- Hiding an MTU mismatch with `ip ospf mtu-ignore` and not fixing the cause.
- Assuming a loopback advertises its configured mask. OSPF advertises `/32` unless the type is changed.
- Using broadcast on every link by default and never considering point-to-point for two-router links.

### Key ideas

- The network type decides how neighbours are found, whether a DR is elected and the default timers. Both ends must agree.
- Use point-to-point on dedicated two-router Ethernet links to skip the election.
- A type mismatch either blocks the neighbour (different timers) or leaves a Full neighbour with wrong routes.
- A DBD packet carries the sender's MTU, and a larger MTU than the receiver can accept is rejected, so the neighbour sticks in ExStart or Exchange.
- Fix the MTU rather than using `mtu-ignore`.

### Key terms

- **Network type**: the OSPF interface setting that decides how neighbours are found and whether a DR is elected.
- **Point-to-point (OSPF)**: a network type with no DR and BDR, used for links between exactly two routers.
- **Non-broadcast multi-access (NBMA)**: a network type for multi-access networks that cannot broadcast, where neighbours are configured by hand.
- **DBD**: the database description packet, which lists LSAs during the exchange and carries the sender's interface MTU.
- **`ip ospf mtu-ignore`**: an interface command that disables the MTU check in database exchange.
