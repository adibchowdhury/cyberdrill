# Module 25: OSPF

Open Shortest Path First (OSPF) is the most widely used open-standard interior routing protocol in enterprise networks. It is a link state protocol: every router describes its own links, floods that description to the others, and each one runs the shortest path first calculation on the same map. This module covers how OSPF works, how neighbours form, how a designated router is chosen, how cost drives path selection, and how to configure and troubleshoot a single area. Examples use Cisco IOS and IOS XE; the concepts match OSPFv2 (RFC 2328) on every vendor.

## Lesson 1: How OSPF works

OSPF turns a network into a shared map and lets every router work out its own best paths from it.

### Key ideas
- OSPF runs directly over IP as protocol number 89. It does not use TCP or UDP.
- Routers send **Hello** packets to find neighbours. Hellos use the multicast address 224.0.0.5 (all OSPF routers). Routers that become **adjacent** then exchange their databases.
- Each router describes its links in **link-state advertisements (LSAs)**. The collection of LSAs is the **link-state database (LSDB)**. Every router in an area holds an identical copy.
- Each router runs the **SPF algorithm** on its LSDB to build a shortest path tree with itself as the root, then installs the best routes in its routing table.
- Five packet types do the work: Hello, Database Description (DBD), Link State Request (LSR), Link State Update (LSU) and Link State Acknowledgment (LSAck).
- Large networks are divided into **areas**. **Area 0** is the **backbone**, and every other area connects to it. A router with interfaces in more than one area is an **area border router (ABR)**. A router that injects routes from outside OSPF is an **autonomous system boundary router (ASBR)**.
- Areas keep the LSDB small and limit how far a change forces recalculation. A small network can use area 0 alone.
- Common LSA types: type 1 (router LSA, describes a router's links, flooded within the area), type 2 (network LSA, created by the DR), type 3 (summary LSA, sent by an ABR between areas), type 4 (tells where an ASBR is) and type 5 (external routes from an ASBR).
- Every router needs a unique 32-bit **router ID**, written like an IPv4 address. IOS picks it in this order: the `router-id` command, the highest IP address on an active loopback, then the highest IP address on an active physical interface.

### In practice
- Check whether OSPF is running and what its router ID is:

```
R1# show ip protocols
R1# show ip ospf
```

- Inspect the database:

```
R1# show ip ospf database
```

- OSPF routes appear in the routing table with the letter `O` (`O IA` for routes from another area, `O E1` and `O E2` for external routes) and administrative distance 110.
- Set the router ID by hand so it never depends on which interface is up. A loopback address is a common choice.

### Common mistakes
- Letting the router ID be chosen automatically, then having it change after a reboot or interface change.
- Giving two routers the same router ID. They will flap and the LSDB will be inconsistent.
- Creating an area that does not connect to area 0 and expecting routes to cross.

### Key terms
- **LSA**: a link-state advertisement, one piece of the topology information OSPF floods.
- **LSDB**: the link-state database, the set of LSAs a router holds.
- **Area**: a group of routers that share one LSDB.
- **ABR**: a router connected to more than one area.
- **Router ID**: the 32-bit number that uniquely identifies a router in OSPF.

## Lesson 2: Neighbors and adjacencies

Two routers become neighbours when they agree on a few settings, and adjacent when they have synchronised their databases.

{{visual:ospf-neighbor-states}}

### Key ideas
- A router that hears a Hello from another router moves through neighbour states: **Down**, **Init**, **2-Way**, **ExStart**, **Exchange**, **Loading** and **Full**.
- **Init** means a Hello was received, but the sender has not yet seen this router in its own Hello. **2-Way** means both see each other. **ExStart** and **Exchange** decide who leads and swap database summaries. **Loading** requests the LSAs a router is missing. **Full** means the databases match.
- For two routers to become neighbours on a link, these must match: the **area ID**, the **hello and dead intervals**, the **authentication** settings, the area type flags (stub and similar), and the subnet and mask on a broadcast network. The two routers also need different router IDs.
- Default timers: hello 10 seconds and dead 40 seconds on broadcast and point-to-point networks; hello 30 and dead 120 on non-broadcast networks. The dead interval is how long a router waits without a Hello before declaring the neighbour down.
- A mismatched **MTU** lets the routers start but stops them in ExStart or Exchange. Database packets are too large for one side.
- On Ethernet segments, routers that are not the DR or BDR stay at **2-Way** with each other. That is normal; they reach Full only with the DR and BDR.
- A **passive interface** advertises its network into OSPF but sends no Hellos, so no neighbour forms. Use it on links to users.
- OSPF supports authentication. Use it (for example with HMAC-SHA keys in newer IOS releases) so a rogue device cannot join the area.

### In practice
- List neighbours and their state:

```
R1# show ip ospf neighbor

Neighbor ID     Pri   State           Dead Time   Address         Interface
192.0.2.2         1   FULL/DR         00:00:36    10.1.1.2        GigabitEthernet0/0
```

- Look at one interface's area, timers and network type:

```
R1# show ip ospf interface GigabitEthernet0/0
```

- Watch adjacency changes live while you fix a problem:

```
R1# debug ip ospf adj
```

- Turn debugging off afterwards with `undebug all`. Debug output can overload a busy router.

### Common mistakes
- Stopping the investigation at Init or 2-Way and assuming it is broken. 2-Way between two non-DR routers is correct.
- Changing the hello interval on one side only. On IOS, setting a hello interval also resets the dead interval to four times that value, but the other router still has its old timers, so the two no longer match.
- Putting the link in different areas on each end.
- Ignoring MTU when a neighbour sticks in ExStart.

### Key terms
- **Neighbour**: a router on the same link that has seen and agreed with this router's Hello.
- **Adjacency**: a neighbour relationship in which the routers exchange databases (state Full).
- **Hello interval**: how often Hellos are sent.
- **Dead interval**: how long without a Hello before the neighbour is declared down.
- **Passive interface**: an interface that is advertised but sends no Hellos.

## Lesson 3: DR and BDR elections

On a shared segment, OSPF elects one router to be the centre of the exchange so the others do not all have to talk to each other.

### Key ideas
- On a **broadcast** network such as Ethernet, every router forming a full adjacency with every other router would be wasteful: with n routers, that is n(n-1)/2 adjacencies.
- OSPF instead elects a **designated router (DR)** and a **backup designated router (BDR)**. Every other router, a **DROther**, forms a Full adjacency only with the DR and BDR.
- A DROther sends updates to the multicast address 224.0.0.6 (all DRouters). The DR then floods them to everyone on 224.0.0.5.
- Election order: the highest **interface priority** wins (default 1). If priorities tie, the highest **router ID** wins. A priority of **0** means the router can never be DR or BDR.
- The election is **not pre-emptive**. If a router with a higher priority joins later, the existing DR and BDR keep their roles until one of them fails. The BDR then becomes DR and a new BDR is elected.
- No election happens on a **point-to-point** link, where there are only two routers. Setting an Ethernet link between two routers to the point-to-point network type avoids the election and speeds up bringing up the adjacency.
- Interfaces on Ethernet default to the **broadcast** network type; serial links using PPP or HDLC default to point-to-point.

### In practice
- See each router's role on an interface:

```
R1# show ip ospf interface GigabitEthernet0/0
```

- The output includes the network type, the priority, the DR and BDR addresses, and the state, for example `State DROTHER`.
- Pick the DR on purpose by raising a router's priority before the routers start, then restart OSPF on them if needed:

```
R2(config)# interface GigabitEthernet0/0
R2(config-if)# ip ospf priority 100
```

- Make a router ineligible, for example an edge router that should never be the DR:

```
R3(config-if)# ip ospf priority 0
```

- For a two-router Ethernet link:

```
R1(config-if)# ip ospf network point-to-point
```

### Common mistakes
- Expecting a new high-priority router to take over the DR role at once. It will not until the DR fails or the OSPF process restarts on the routers.
- Setting point-to-point on only one end. Both ends must use the same network type.
- Letting a small, underpowered router become the DR on a busy segment.

### Key terms
- **DR**: the designated router that every other router on a broadcast segment forms an adjacency with.
- **BDR**: the backup designated router, ready to take over.
- **DROther**: a router that is neither DR nor BDR.
- **Priority**: the per-interface value (0 to 255) used to decide the election.

## Lesson 4: OSPF cost and path selection

OSPF picks the path with the lowest total cost to each network.

### Key ideas
- Each OSPF interface has a **cost**. The cost of a path is the sum of the costs of the outgoing interfaces along the path, from the router doing the calculation to the destination.
- On Cisco IOS, the default cost is the **reference bandwidth** divided by the interface bandwidth. The default reference bandwidth is 100 Mb/s, and the result is never less than 1.
- With the default, a 10 Mb/s link costs 10, and Fast Ethernet (100 Mb/s), Gigabit Ethernet and 10 Gigabit Ethernet all cost **1**. OSPF cannot tell them apart.
- Fix this by raising the reference bandwidth on every router in the network to the same value, for example 100000 for 100 Gb/s:

```
R1(config-router)# auto-cost reference-bandwidth 100000
```

- Or set the cost of an interface directly. It overrides the calculated value:

```
R1(config-if)# ip ospf cost 10
```

- If several paths have the same lowest cost, OSPF installs all of them and shares traffic across them. This is **equal-cost multipath (ECMP)**.
- Within OSPF, route types have a preference: intra-area routes first, then inter-area, then external routes. A route with a higher cost can still win if it is a better type.
- Cost is the OSPF metric only. Between protocols, administrative distance decides (OSPF is 110 by default).
- The `bandwidth` command on an interface changes the value OSPF uses for the cost, but does not change the real speed. Prefer `ip ospf cost` for clarity.

### In practice
- See the cost of each interface:

```
R1# show ip ospf interface brief
```

- Read a route's metric and next hop:

```
R1# show ip route 10.5.0.0

Routing entry for 10.5.0.0/24
  Known via "ospf 1", distance 110, metric 3, type intra area
```

- Work out a path's cost by adding the interface costs along the way, then compare it to what the router shows. If the router chose a different path, find the interface where your assumption was wrong.

### Common mistakes
- Leaving the default reference bandwidth on a network with Gigabit and faster links, so a 1 Gb/s link and a 10 Gb/s link look equal.
- Setting a different reference bandwidth on some routers only. Costs then disagree and paths become inconsistent. Make it the same everywhere.
- Adding the cost of the incoming interface instead of the outgoing one.

### Key terms
- **Cost**: the OSPF metric for an interface, lower is better.
- **Reference bandwidth**: the value divided by an interface's bandwidth to calculate its cost.
- **ECMP**: equal-cost multipath, using several equal-cost paths at once.
- **Intra-area route**: a route to a destination in the same area.

## Lesson 5: Configure single-area OSPF

A single-area OSPF network, all in area 0, is the simplest design and a good place to start.

### Key ideas
- Start the process with a **process ID**, which is only local to the router and does not need to match its neighbours.
- Tell OSPF which interfaces to run on in one of two ways. The `network` command uses a **wildcard mask** (the inverse of a subnet mask); any interface whose address falls in the range joins that area. The interface command `ip ospf <process> area <area>` enables OSPF on one interface directly.
- OSPF advertises the network of every enabled interface, including passive ones.
- Set a router ID, make user-facing interfaces passive, and set the same reference bandwidth everywhere.
- Default routes: a router that has a route to the internet can tell the others with `default-information originate`.

### In practice
- A router with a link to the other routers and a LAN:

```
R1(config)# router ospf 1
R1(config-router)# router-id 192.0.2.1
R1(config-router)# auto-cost reference-bandwidth 10000
R1(config-router)# passive-interface default
R1(config-router)# no passive-interface GigabitEthernet0/0
R1(config-router)# network 10.1.1.0 0.0.0.3 area 0
R1(config-router)# network 192.168.10.0 0.0.0.255 area 0
```

- The same result with interface commands:

```
R1(config)# interface GigabitEthernet0/0
R1(config-if)# ip ospf 1 area 0
R1(config)# interface GigabitEthernet0/1
R1(config-if)# ip ospf 1 area 0
```

- `passive-interface default` makes every interface passive, then `no passive-interface` re-enables only the links to other routers. This is the safer default.
- Verify:

```
R1# show ip ospf neighbor
R1# show ip route ospf
R1# ping 192.168.20.1 source GigabitEthernet0/1
```

- Advertise a default route from the edge router:

```
R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
R1(config)# router ospf 1
R1(config-router)# default-information originate
```

- Save the configuration with `copy running-config startup-config`.

### Common mistakes
- Using a subnet mask instead of a wildcard mask in the `network` command. `0.0.0.255` is correct for a /24; `255.255.255.0` is not.
- A `network` statement that does not match the interface address, so OSPF never starts on it.
- Forgetting `no passive-interface` on the link to the neighbour, so no Hellos are sent.
- Using a different area on one end of a link.
- Not saving the configuration.

### Key terms
- **Process ID**: a number identifying an OSPF process on one router; it does not need to match other routers.
- **Wildcard mask**: a mask where 0 bits must match and 1 bits are ignored.
- **`passive-interface`**: stops Hellos on an interface while still advertising its network.
- **`default-information originate`**: advertises a default route into OSPF.

## Lesson 6: Troubleshoot OSPF neighbors

When routes are missing, work from the bottom: link, neighbour, database, routing table.

### Key ideas
- Follow one order every time. First, can the two routers ping each other's link addresses? Then: is OSPF enabled on the interface, and is it passive? Do the neighbours appear, and in what state? Does the database contain the routes? Do the routes reach the table?
- No neighbour at all usually means one of: the interface is down, OSPF is not enabled on it, it is passive, an access list blocks OSPF (protocol 89) or the multicast Hellos, or the addresses are in different subnets.
- A neighbour stuck in **Init** means this router hears the other but the other does not hear it: an access list, a one-way link or a mismatched authentication setting.
- A neighbour that never leaves **ExStart** or **Exchange** points at an **MTU mismatch**.
- Neighbours that flap point at timer mismatches, an unstable link or duplicate router IDs.
- Neighbours that are Full but a route is missing means the problem is not the adjacency: check the `network` statements, area types, summarisation and filtering.
- A route in the database that does not reach the routing table can be beaten by a route from a source with a lower administrative distance.

### In practice
- A quick checklist:

```
R1# show ip ospf interface brief
R1# show ip ospf neighbor
R1# show ip ospf interface GigabitEthernet0/0
R1# show ip protocols
R1# show running-config | section ospf
R1# show ip ospf database
R1# show ip route ospf
```

- Compare the output on both routers: area, hello and dead timers, network type, MTU, and the subnet and mask.
- Fix an MTU mismatch by making the two interface MTUs equal. The `ip ospf mtu-ignore` command hides the problem and is better avoided.
- When the cause is a mismatch, correct the setting and wait for a Hello. The neighbour state should reach Full within a few seconds.
- Write down what you found, what you changed and how you checked it. The ticket in this module's project asks for this.

### Common mistakes
- Changing several things at once, so you cannot tell which fixed it.
- Leaving a debug command running.
- Ignoring the second router. Many faults appear in the configuration on the other side.
- Declaring it fixed after seeing the neighbour but not testing end-to-end reachability.

### Key terms
- **Init**: a neighbour state meaning Hellos arrive from the other router, but it has not listed this router yet.
- **ExStart**: the state where routers decide who leads the database exchange.
- **MTU mismatch**: interfaces at the two ends disagree on the largest packet size.
- **`mtu-ignore`**: a command that skips the MTU check in database exchange, usually hiding the real problem.

## Lesson 7: OSPF network types and MTU mismatch

OSPF behaves differently depending on the **network type** of each interface, and two routers must agree on it. An **MTU mismatch** is a separate fault with a recognisable signature.

### Key ideas
- The network type tells OSPF how to find neighbors and whether to elect a DR and BDR. The main types are:
  - **Broadcast**: the default on Ethernet. Hellos go to the multicast address `224.0.0.5`, and a DR and BDR are elected. Default timers are Hello 10 seconds and Dead 40 seconds.
  - **Point-to-point**: the default on serial links running HDLC or PPP. There is no election. Timers are Hello 10 and Dead 40.
  - **Non-broadcast (NBMA)**: for networks that cannot broadcast, such as old Frame Relay. A DR is elected, neighbors must be configured by hand, and the default timers are Hello 30 and Dead 120.
  - **Point-to-multipoint**: treats the network as a set of point-to-point links. There is no election. The default timers are Hello 30 and Dead 120.
- OSPF also treats a **loopback** interface specially: it advertises the address as a `/32` host route, whatever mask is configured, unless you set the type to point-to-point.
- Two routers on one Ethernet link, with nothing else attached, gain nothing from a DR election. Setting `ip ospf network point-to-point` on both ends skips the election and brings the adjacency up faster. Both ends must be changed.
- A **network type mismatch** is a fault. If the types give different Hello and Dead timers (for example broadcast at 10/40 on one side and point-to-multipoint at 30/120 on the other), the routers ignore each other's Hellos and no neighbor forms. If the timers happen to match (broadcast against point-to-point), the neighbors may still reach Full but disagree on how the link is described, so some routes can be missing or wrong. Always compare the type on both ends.
- Each **database description (DBD)** packet carries the sender's **interface MTU**. A router that receives a DBD advertising a larger MTU than its own interface can accept rejects it (RFC 2328, section 10.6). The two routers never finish the database exchange.
- The signature is a neighbor that keeps cycling through **ExStart** and **Exchange** and never reaches Full. `show ip ospf neighbor` shows the state, and the logs may show the adjacency going down with "too many retransmissions".
- OSPF uses the interface's **IP MTU**. On Cisco IOS that is the value set by the `ip mtu` command, which defaults to the interface MTU. A tunnel, a jumbo-frame interface or a VLAN on a provider link are common reasons for two ends to differ (see module 3, lesson 6).

### In practice
- Check the network type, timers and state of one interface:

```text
R1# show ip ospf interface GigabitEthernet0/0
GigabitEthernet0/0 is up, line protocol is up
  Internet Address 10.1.1.1/30, Area 0
  Process ID 1, Router ID 192.0.2.1, Network Type BROADCAST, Cost: 1
  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5
```

- Change a two-router Ethernet link to point-to-point on both routers:

```text
R1(config)# interface GigabitEthernet0/0
R1(config-if)# ip ospf network point-to-point
```

- Diagnose an MTU mismatch by comparing the MTU on both ends:

```text
R1# show ip ospf neighbor
Neighbor ID     Pri   State           Dead Time   Address         Interface
192.0.2.2         1   EXSTART/DR      00:00:36    10.1.1.2        GigabitEthernet0/0
R1# show interfaces GigabitEthernet0/0 | include MTU
R2# show interfaces GigabitEthernet0/0 | include MTU
```

- To see the exact message, `debug ip ospf adj` reports "Nbr ... has larger interface MTU" on the router with the smaller MTU. Turn debugging off with `undebug all` as soon as you have the answer.
- Fix the mismatch by making both ends the same, using the interface MTU or `ip mtu`. The interface command `ip ospf mtu-ignore` turns the check off. It lets the adjacency form, but traffic larger than the smaller MTU will still be dropped or fragmented, so use it only as a short-term measure.

### Common mistakes
- Changing the network type on one router only, which creates a mismatch instead of fixing one.
- Treating a neighbor stuck in ExStart as a Hello or authentication problem. Those faults stop a neighbor before this state.
- Hiding an MTU mismatch with `ip ospf mtu-ignore` and not fixing the cause.
- Assuming a loopback advertises its configured mask. OSPF advertises `/32` unless the type is changed.
- Using broadcast on every link by default and never considering point-to-point for two-router links.

### Key terms
- **Network type**: the OSPF interface setting that decides how neighbors are found and whether a DR is elected.
- **Point-to-point (OSPF)**: a network type with no DR and BDR, used for links between exactly two routers.
- **Non-broadcast multi-access (NBMA)**: a network type for multi-access networks that cannot broadcast, where neighbors are configured by hand.
- **DBD**: the database description packet, which lists LSAs during the exchange and carries the sender's interface MTU.
- **`ip ospf mtu-ignore`**: an interface command that disables the MTU check in database exchange.
