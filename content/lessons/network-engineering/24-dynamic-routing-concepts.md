# Module 24: Dynamic Routing Concepts

Static routes work until the network grows. Every new subnet means a change on every router, and a failed link means someone must notice and reroute by hand. A dynamic routing protocol lets routers share what they know, build their own tables and repair them when the topology changes. This module explains why dynamic routing exists, how the two main families work, what convergence is, where interior and exterior protocols fit, and how to choose. Examples use Cisco IOS and IOS XE output; the ideas apply to every vendor.

## Lesson 1: Why dynamic routing

A routing protocol is a conversation between routers: "here are the networks I can reach, and how far away they are."

### Key ideas
- Static routing scales with effort, not with the network. With N routers, adding one subnet can mean touching many devices, and one typo can break reachability.
- A **routing protocol** has routers discover neighbours, exchange information about networks, choose the best path and update the table when something changes.
- Dynamic routing adapts to failures on its own. If a link dies, routers withdraw the affected routes and use another path if one exists.
- It costs resources. Protocols use CPU, memory and bandwidth for updates, and they must be secured, because a router that accepts a false update can be steered into sending traffic the wrong way.
- Static and dynamic routing are often combined: static routes at stub sites and for default routes, a dynamic protocol in the core.
- Dynamic protocols learn routes from neighbours and install them in the routing table, where they compete with static and connected routes by administrative distance (Module 22).

### In practice
- Show which protocols are running and which routes they supplied:

```
R1# show ip protocols
R1# show ip route
```

- In `show ip route`, the first letter is the source: `C` connected, `S` static, `R` RIP, `D` EIGRP, `O` OSPF, `B` BGP.
- A network with two or three routers and one path between sites rarely needs a dynamic protocol. A network with many routers and redundant paths almost always does.

### Common mistakes
- Moving everything to a routing protocol when a single default route would do.
- Running a protocol on interfaces that face users or the internet, where it should not send or accept updates.
- Forgetting that a dynamic route can be replaced by a static one with a lower administrative distance, so a leftover static route can hide the protocol's route.

### Key terms
- **Routing protocol**: a protocol routers use to share routes and choose paths.
- **Neighbour**: a directly connected router that exchanges routing information.
- **Adjacency**: the relationship formed between two neighbours that agree to exchange routes.

## Lesson 2: Distance vector vs link state

The two main families differ in what a router tells its neighbours and how it builds its table.

### Key ideas
- A **distance vector** protocol shares its routing table: for each network, a distance and a direction (the next hop). Routers learn about distant networks only from what their neighbours say, which is why it is called "routing by rumour".
- **RIP** is the classic distance vector protocol. Its metric is hop count, 15 is the maximum usable value and 16 means unreachable. It sends its table to neighbours every 30 seconds. RIPv2 (RFC 2453) adds subnet masks and uses multicast address 224.0.0.9; RIPng (RFC 2080) carries IPv6.
- A **link state** protocol shares the state of each router's own links. Every router floods this information, builds the same map of the area (the link-state database) and runs the **shortest path first (SPF)** algorithm, also called Dijkstra's algorithm, to calculate its best paths.
- **OSPF** (RFC 2328 for IPv4, RFC 5340 for IPv6) and **IS-IS** are link state protocols. OSPF's metric is **cost**, normally based on interface bandwidth.
- **EIGRP** is Cisco's advanced distance vector protocol. It uses a composite metric (bandwidth and delay by default) and a loop-free algorithm called DUAL. Cisco published it as informational RFC 7868, but it is still mostly found in Cisco networks.
- Distance vector protocols are simple and light but converge more slowly and can form loops. Link state protocols use more memory and CPU but converge faster and give every router a full picture.

### In practice
- Compare what each family shows:

```
R1# show ip rip database
R1# show ip ospf neighbor
R1# show ip ospf database
```

- A RIP route in the table shows hops as its metric, with administrative distance 120:

```
R    10.5.0.0/16 [120/2] via 10.1.1.2, 00:00:12, GigabitEthernet0/0
```

- An OSPF route shows cost, with administrative distance 110:

```
O    10.5.0.0/16 [110/20] via 10.1.1.2, 00:03:41, GigabitEthernet0/0
```

- Hop count treats a 10 Mb/s link and a 10 Gb/s link as equal. Bandwidth-based costs do not.

### Common mistakes
- Believing RIP is wrong for everything. It is simple and fine for a very small network, but its 15-hop limit and slow convergence rule it out for larger ones.
- Comparing metrics from different protocols. A RIP metric of 2 and an OSPF cost of 20 mean nothing next to each other. Administrative distance decides between protocols; the metric decides inside one protocol.
- Assuming link state means every router floods everything everywhere. OSPF limits flooding by dividing a network into areas (Module 25).

### Key terms
- **Distance vector**: a protocol family where routers share routes with distance and direction.
- **Link state**: a protocol family where routers share link information and compute paths themselves.
- **Metric**: the value a protocol uses to rank paths (hops, cost, bandwidth and delay).
- **SPF algorithm**: the calculation a link state router runs on its database to find shortest paths.

## Lesson 3: Convergence

Convergence is the time it takes for all routers to agree on the topology after a change.

### Key ideas
- A network is **converged** when every router's table reflects the current topology. While it is not, packets can be dropped or looped.
- **Convergence time** is the sum of detecting the failure, telling the neighbours, recalculating and installing the new route.
- Detection is often the slowest part. A protocol that relies on timers waits for them to expire. OSPF's default dead interval on broadcast networks is 40 seconds (four times the 10 second hello). RIP waits 180 seconds before marking a route invalid. Faster detection comes from lower timers or from features such as **BFD** (Bidirectional Forwarding Detection, RFC 5880), which spots a failed link in well under a second.
- Distance vector protocols can suffer from **counting to infinity**: two routers keep telling each other they can reach a lost network, increasing the metric each time. Loop-prevention features limit this: **split horizon** (do not advertise a route out the interface it was learned on), **route poisoning** (advertise a failed route with an unreachable metric) and **hold-down timers**.
- Link state protocols avoid this because every router calculates paths from the same map. They still need time to flood the change and run SPF, and a flapping link that triggers constant recalculation can hurt stability.
- Faster is not always better. Aggressive timers on an unstable link make the network flap instead of settle.

### In practice
- Watch convergence in a lab by pinging continuously through a link and then shutting that link:

```
R1# ping 10.5.0.1 repeat 1000
```

- Dropped replies (`.`) between successful ones (`!`) show the convergence gap.
- Check the timers a protocol is using:

```
R1# show ip ospf interface GigabitEthernet0/0
R1# show ip protocols
```

- Redundant paths matter. If a second path already exists, a router can switch to it as soon as it detects the failure.

### Common mistakes
- Measuring convergence only once. Test link failure, router failure and recovery, because each behaves differently.
- Shortening timers on one router only. OSPF hello and dead intervals must match between neighbours or the adjacency will not form.
- Assuming a link coming back up is harmless. Recovery can trigger recalculations and brief disruption too.

### Key terms
- **Convergence**: the state in which all routers have consistent, current routing information.
- **Split horizon**: a loop-prevention rule that stops a route being advertised back where it came from.
- **Route poisoning**: advertising a failed route as unreachable.
- **BFD**: a fast, lightweight protocol that detects link or neighbour failure.

## Lesson 4: Interior vs exterior protocols

Routing protocols are grouped by whether they work inside one organisation's network or between organisations.

### Key ideas
- An **autonomous system (AS)** is a set of networks under one administrative control with a common routing policy. The internet is the interconnection of many ASes, each identified by an **AS number**.
- An **interior gateway protocol (IGP)** routes inside one AS. RIP, EIGRP, OSPF and IS-IS are IGPs. They aim for fast convergence and best paths.
- An **exterior gateway protocol (EGP)** routes between ASes. The only one used today is **BGP** (RFC 4271). It aims for control and stability: it carries policy and path attributes, not just a metric, and it scales to the whole internet routing table.
- BGP between different ASes is **eBGP** (administrative distance 20 on Cisco). BGP inside one AS is **iBGP** (administrative distance 200). Module 28 covers it in depth.
- A typical enterprise runs an IGP internally and BGP only at the internet edge, if at all. Many small sites use a static default route to the ISP instead.
- **Redistribution** passes routes from one protocol into another. It is needed when networks use different protocols, and it needs care (Module 30).

### In practice
- Common default administrative distances on Cisco devices:

| Source | Distance |
|---|---|
| Connected | 0 |
| Static | 1 |
| eBGP | 20 |
| EIGRP (internal) | 90 |
| OSPF | 110 |
| IS-IS | 115 |
| RIP | 120 |
| iBGP | 200 |

- Other vendors use different values and names. Juniper calls the equivalent value **preference**, and its defaults differ (for example, OSPF internal routes are 10). Always check the vendor's documentation.
- Private AS numbers exist for use without registration (64512 to 65534 for 16-bit numbers, RFC 6996). Lab and design examples use these.

### Common mistakes
- Thinking "interior" means "internal only". It means inside one AS; a large organisation can run several protocols and several ASes.
- Using BGP where an IGP would be simpler, or an IGP between organisations where no one controls the other side.
- Memorising distances without knowing they are defaults an administrator can change.

### Key terms
- **Autonomous system (AS)**: a network or group of networks under one administration and routing policy.
- **IGP**: an interior gateway protocol, used inside an AS.
- **EGP**: an exterior gateway protocol, used between ASes. Today that means BGP.
- **Redistribution**: injecting routes learned by one protocol into another.

## Lesson 5: Choosing a routing protocol

There is no best protocol. There is a best fit for the size, vendors, skills and goals of one network.

### Key ideas
- Start with the requirements: how many routers and sites, how fast it must recover, whether all equipment is one vendor, and what the team already knows.
- **RIP**: small, simple networks and labs. Limited by the 15-hop maximum and slow convergence. Rarely a first choice for new designs.
- **OSPF**: the common open standard for enterprise networks. Works across vendors, scales through areas and converges quickly. It needs more design effort than RIP.
- **EIGRP**: easy to configure and converges quickly, but proprietary in practice. A good fit for all-Cisco networks, a poor one for mixed vendors.
- **IS-IS**: a link state protocol common in service provider and large data centre networks. Less common in enterprises.
- **BGP**: for connecting to the internet, to other organisations and to providers, and increasingly inside large data centres. It is not a small-network default.
- Consider the whole life of the design: staff who can troubleshoot it, support in vendor equipment, support for IPv6 (OSPFv3, EIGRP for IPv6, RIPng) and room to grow.
- Whatever you choose, plan to secure it. Use authentication between neighbours and make interfaces that face users passive so they send no updates.

### In practice
- A short decision outline:

```
One path out, few sites        -> static routes, default route
Small, mixed gear, simple      -> RIPv2 (lab or very small only)
Multi-vendor enterprise        -> OSPF
All-Cisco enterprise           -> OSPF or EIGRP
Connection to an ISP, multiple -> BGP (with an IGP inside)
 providers or own address space
```

- Write the recommendation as a short justification: requirements, chosen protocol, reason, what was rejected and why. That is what the project ticket asks for.

### Common mistakes
- Picking the protocol you know best without checking it fits the requirements.
- Choosing a proprietary protocol and later adding another vendor's equipment.
- Treating the choice as permanent. Migrations are possible, but plan them as projects.
- Leaving updates open on every interface and every neighbour by default.

### Key terms
- **Passive interface**: an interface that is advertised but sends no routing updates.
- **Routing protocol authentication**: a shared secret or key that proves updates come from a trusted neighbour.
- **Scalability**: how well a design continues to work as the network grows.
