# Module 22: Routing Fundamentals

Switches move frames inside one network. Routers move packets between networks, and every one of them does it by looking up a destination in a table. If you can read that table and predict the router's choice, you can explain almost any "why did traffic go there?" ticket. This module covers how a router decides, how to read a routing table, longest prefix match, administrative distance and metrics, and the connected and local routes every router builds on its own. Examples use Cisco IOS and IOS XE; other platforms show the same ideas in different formats.

## Lesson 1: How routers make decisions

Northgate Veterinary Group has a head office and a branch clinic. A receptionist at the branch opens the booking system, which lives on a server at head office at 10.20.0.10. Her PC is on 10.1.1.0/24. Between the two sites sit several routers, and none of them has ever heard of her or of the booking system. Yet the request arrives and the answer comes back in a fraction of a second. This lesson explains what a router does with each packet, so that you can follow a packet from the PC to the server and say where it would stop if something were wrong.

### A router looks at the destination and nothing else

A router has interfaces, each connected to a different network. When a frame arrives on one interface, the router does not forward it as a switch would. It first removes the Layer 2 header, because that header was addressed to the router itself and only made sense on that one link. What remains is the IP packet. The router reads the **destination IP address** in the packet header, which here is 10.20.0.10, and looks for it in its **routing table**.

The routing table is a list of networks the router knows about, with, for each one, where to send packets that belong to it. If the router finds a match, it sends the packet out of the matching interface, usually towards a neighbouring router called the **next hop**. A router never needs to know the whole path. It only needs to know the next step. The next router repeats the exercise with its own table, and so on, until the packet reaches a router that is directly connected to the destination network.

### What changes at every hop and what does not

Before sending the packet on, the router has to wrap it in a new Layer 2 header for the next link: its own MAC address as the source and the next hop's MAC address as the destination. Module 3 covered ARP, the protocol that finds that MAC address. So the MAC addresses change at every router, because each link has its own frames. The IP addresses stay the same from end to end, apart from NAT, which Module 11 covers. The router also lowers the packet's **TTL** (the hop limit in IPv6) by 1. If the TTL reaches zero, the router discards the packet, which is what stops a routing loop from circling forever.

If no route matches the destination and there is no **default route**, the router has no idea where to send the packet. It drops it and normally sends an ICMP "destination unreachable" message back to the sender. A default route is a catch-all entry, written 0.0.0.0/0 for IPv4, that matches every destination. Lesson 3 explains why it only gets used when nothing better matches.

### Each router decides alone, in each direction

Two facts follow from this design, and both matter when you troubleshoot. First, every router makes its own decision. The branch router may send the packet towards the head office through router A, while router A has a different idea and sends it elsewhere. A failure on any hop looks like a failure of the whole path, so you often have to check more than one router.

Second, routing is **per direction**. The request from the PC and the reply from the server are separate packets, each routed independently. The reply needs its own route back to 10.1.1.0/24. A very common cause of "ping fails, but the route is there" is that the far router has no route back. Stateful firewalls add a further wrinkle, because they expect to see both directions through the same device, and a reply that takes a different path may be dropped.

### Where routes come from

A router's table is filled from three sources. **Directly connected** networks are the ones on the router's own interfaces, which the router adds by itself. **Static routes** are entries an administrator types in. **Dynamic routing protocols** such as OSPF and BGP let routers tell each other about the networks they know, so that tables fill and repair themselves. The rest of this module concentrates on how the router chooses when several entries could apply, and the modules that follow cover the protocols.

There are two copies of this information on a modern router. The routing table, also called the **RIB** (routing information base), holds the best routes and is what you read with `show ip route`. For speed, the forwarding hardware keeps its own optimised copy, which on Cisco devices is built by Cisco Express Forwarding (CEF). Lesson 6 explains that part. For now, treat the routing table as the router's brain.

### In practice

The quickest way to follow a packet is to trace it. Each router that handles the packet reveals itself, so you see the path:

```
C:\> tracert 10.20.0.10
$ traceroute 10.20.0.10
```

The line where the trace stops, or starts showing `*` for every reply, is where to look first. To ask a host which route it would use, use `ip route get` on Linux, or print Windows' whole table:

```
$ ip route get 10.20.0.10
C:\> route print
```

On a Cisco router, ask directly what the router would do with one address:

```
R1# show ip route 10.20.0.10
```

If the output says "% Network not in table", the router has no route and no default route for that address, and the packet is being dropped there.

### Common mistakes

- Thinking a router knows the full path. It only knows the next hop; each router along the way decides again.
- Forgetting that routing is per direction. The reply can take a different path from the request, which breaks stateful firewalls and confuses troubleshooting.
- Checking only one router. A packet can fail on any hop, and the return route must exist too.
- Expecting MAC addresses to survive the trip. They are replaced at every router.

### Key ideas

- A router reads the destination IP address, finds the best match in its routing table and forwards the packet to the next hop.
- It builds a new Layer 2 header at every hop and lowers the TTL by 1. IP addresses stay the same apart from NAT.
- With no matching route and no default route, the packet is dropped and an ICMP unreachable is normally sent.
- Routes come from connected networks, static routes and dynamic routing protocols.
- Each router decides on its own, and each direction is routed separately.

### Key terms

- **Routing table (RIB)**: the list of known networks and how to reach them.
- **Next hop**: the neighbouring router a packet is handed to.
- **Default route**: the route used when nothing more specific matches, written 0.0.0.0/0 for IPv4.
- **Hop**: one router the packet passes through.
- **TTL**: the counter in an IP packet that routers reduce by 1, discarding the packet at zero.

## Lesson 2: Reading a routing table

Back at Northgate, the branch router R1 has a routing table that decides where every packet from the clinic goes. A table can be hundreds of lines on a bigger router, but each line follows the same pattern. This lesson teaches the pattern, so that you can open any table, pick out the line that matters for one destination and say where that route came from. By the end you should be able to read each part of a line without guessing.

### A table is a list of prefixes and directions

Every line in a routing table answers one question: "To reach this network, where do I send the packet?" The network is written as a **prefix**: an address and a length, such as 10.2.0.0/16. The /16 means that the first 16 bits are the fixed part, so the entry covers every address from 10.2.0.0 to 10.2.255.255. The rest of the line gives the next hop, or the interface the network is attached to.

A line also records where the router learned the route, using a letter code at the start. On Cisco IOS the common codes are:

| Code | Meaning |
| --- | --- |
| C | Connected network |
| L | Local address of the router itself |
| S | Static route |
| O | OSPF |
| D | EIGRP |
| B | BGP |
| R | RIP |
| * | Candidate default route |

The table is introduced by a legend of these codes, and below it a line starting "Gateway of last resort" names the next hop of the default route, or says it is not set.

### The line in detail

Here is R1's table. R1's interface GigabitEthernet0/0 has the address 10.1.1.1/24 and connects to a segment shared with the head office router (10.1.1.2), a second router (10.1.1.3) and the internet gateway (10.1.1.254).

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

Take the `O` line and read it from left to right. `O` says OSPF learned it. `10.2.0.0/16` is the destination prefix. In the square brackets, `110` is the **administrative distance**, which says how much the router trusts OSPF, and `20` is the **metric**, OSPF's own score for this path. The next two numbers are the next hop, `10.1.1.2`, and the age of the route, 12 minutes and 40 seconds. The last item, `GigabitEthernet0/0`, is the interface the packet leaves by. Lesson 4 explains the two bracketed numbers properly.

The static route on the last line has a different shape: `[1/0]`, because a static route has a distance of 1 and a metric of 0, and no age, because someone typed it in and it never expires. The `S*` default route on the first line is a static route marked as the candidate default with an asterisk, and the "Gateway of last resort" line repeats it.

### Reading the connected lines

Two lines in the example, `C` and `L`, come from R1's own interface and are explained in Lesson 5. For now, note that `C 10.1.1.0/24` means "this whole subnet is directly attached to me", so for any address in that range R1 does not need a next hop and simply asks ARP for the host. The `L 10.1.1.1/32` line marks R1's own address, so packets addressed to the router itself are kept and not forwarded.

The line "10.0.0.0/8 is variably subnetted, 4 subnets, 3 masks" is only a heading. It tells you that several prefixes within 10.0.0.0/8 follow, with different lengths (/8 here is the classful parent, /24, /16 and /32 are the real entries). It is not a route in its own right.

### Equal-cost multipath in the table

Sometimes a prefix shows two or more next hops under one line. That means the router found several routes with the same distance and the same metric and installed all of them. It shares traffic between them, a behaviour called **equal-cost multipath**, or ECMP. Lesson 6 covers how the sharing works. When you read such a table, remember that the extra lines belong to the prefix above them and are not separate routes, and that losing one of the next hops does not remove the prefix, only a path to it.

### Reading a table to answer a question

A table is most useful when you read it with a question in mind. Suppose the receptionist at the branch reports that she cannot reach 10.2.5.9. Start by finding every line whose prefix could contain that address: the default route, the /16 and the /24. Then note which one the router would use (Lesson 3 gives the rule) and read its next hop. Here that is 10.1.1.3, a static route. You have already learned something useful. Traffic for this address does not go to head office through OSPF at all. It goes to a router that someone configured by hand, so the next question is whether that router is up and whether it has a route onward. The table has turned a vague complaint into a specific thing to check.

Also look at what is absent. If the same table had no line for 10.2.0.0/16 and a static default route, traffic for head office would silently take the default route towards the internet gateway, and the symptom would be a timeout instead of an error. Knowing what the table should contain is as important as reading what it does.

### In practice

You rarely read a whole table. Use filters to find what matters:

```
R1# show ip route 10.2.5.9
R1# show ip route ospf
R1# show ip route static
R1# show ip route | include 10.2
```

The first form asks the router to explain its decision for one destination. It prints the matching route, its source, the metric and the next hop, so it is the best starting point for a ticket that says "users cannot reach 10.2.5.9". On a Linux host, `ip route show` lists the table, and on Windows `route print -4` shows the IPv4 table.

Look at the age of dynamic routes, too. An OSPF route that always shows a few seconds has been relearned repeatedly, which means a neighbour or link is flapping. If an expected prefix is missing completely, check whether the neighbour that should advertise it is up before blaming the router you are logged into.

### Common mistakes

- Reading the numbers in brackets as "cost" only. The first number is the administrative distance and the second is the metric.
- Ignoring the age of a dynamic route. A route that keeps resetting to seconds old means a flapping link.
- Assuming a missing route means a bad router. Check whether the neighbour is up and sending it.
- Treating the "variably subnetted" heading as a route.

### Key ideas

- Each line gives a source code, a prefix, the administrative distance and metric in brackets, the next hop and the exit interface.
- Codes: `C` connected, `L` local, `S` static, `O` OSPF, `D` EIGRP, `B` BGP, `R` RIP, and `*` for the candidate default route.
- "Gateway of last resort" names the default route's next hop.
- Several next hops under one prefix means equal-cost multipath.
- `show ip route <address>` is the quickest way to see the router's decision for one destination.

### Key terms

- **Prefix**: a network written as address and length, like 10.2.0.0/16.
- **Gateway of last resort**: the router's default route.
- **Administrative distance**: the trust ranking of a route's source, the first number in the brackets.
- **Metric**: the protocol's score for a path, the second number in the brackets.
- **ECMP**: using several equal-cost paths at once.
- **Route source code**: the letter showing how a route was learned.

## Lesson 3: Longest prefix match

A table often holds several routes that all cover the same destination. The head office network is a /16, one site inside it has been given its own /24, and the default route covers everything. When a packet arrives, which one does the router use? This lesson teaches the rule that decides, which is the single most useful idea for working out "why did the traffic go there". By the end you should be able to take any destination and any table and say which route wins before you ever run a command.

### The rule: the most specific match wins

A route **matches** a destination when the destination address falls inside the route's prefix. 10.2.5.9 is inside 10.2.0.0/16, which covers 10.2.0.0 to 10.2.255.255. It is also inside 10.2.5.0/24, which covers 10.2.5.0 to 10.2.5.255, and inside the default route 0.0.0.0/0, which covers everything. Three routes match. The router picks the one with the **longest prefix length**, meaning the largest mask, because it describes the destination most precisely. This is the **longest prefix match**.

You can think of the prefixes as increasingly narrow filters. The /16 says "this packet is somewhere in 65,536 addresses". The /24 says "it is in these 256". A /32 would say "it is exactly this host". The more narrowly a route describes the destination, the more the router trusts it to be the right place to send the packet. A /32 beats a /24, which beats a /16, which beats the default route. The default route matches everything, but with a length of 0 it loses to anything more specific, and so it is used only as the last resort.

Follow the example in the diagram: the destination is compared with each prefix, and the longest match is highlighted.

{{visual:longest-prefix-match}}

### Working through R1's table

Use the table from Lesson 2, which has 0.0.0.0/0 (static), 10.2.0.0/16 (OSPF) and 10.2.5.0/24 (static via 10.1.1.3), and send three packets.

For 10.2.5.9, all three routes match. The /24 is the longest, so R1 sends the packet to 10.1.1.3. For 10.2.9.9, the /24 does not contain it, because the /24 stops at 10.2.5.255. Only the /16 and the default route match, so the /16 wins and the packet goes to 10.1.1.2, the OSPF next hop. For 8.8.8.8, nothing but the default route matches, so the packet goes to the internet gateway at 10.1.1.254.

This is the rule working as intended. A summary route such as the /16 describes a whole region, and a specific route carves out an exception for part of it without affecting the rest.

### Longest match comes before everything else

An important point is that prefix length is checked first, before the distance or the metric. In the example above the /24 is a static route and the /16 comes from OSPF. Swap their sources and the /24 would still win, even when it was learned from the less trusted protocol. Administrative distance and metric, covered in the next lesson, only choose between routes to the same prefix. Beginners most often go wrong here, by comparing the numbers in the brackets across prefixes of different lengths.

### Using the rule

Longest prefix match is how the same table can both summarise and make exceptions. If head office advertises 10.2.0.0/16 but one office has moved to a different provider, adding a /24 for that office sends only its traffic the new way. Used carelessly, the same mechanism can steer traffic off its normal path by accident, a stray more-specific route being the cause of many "traffic goes the wrong way" tickets. Anyone able to add a more specific route for a prefix can draw its traffic off the intended path, which is also how route hijacking works on the internet.

The default route is a similar trap in the opposite direction. Because it matches everything, a router with a default route does not fail for a destination whose specific route has gone missing. The packet leaves by the default route instead, often to the wrong place, and the symptom is odd behaviour, not a clean "unreachable" message.

### Checking a prefix by hand

Longest prefix match is easy when the prefix ends on a dotted boundary, such as /8, /16 or /24, and harder when it does not. The method that never fails is to find the range a prefix covers. A prefix of length /n leaves 32 minus n bits free. For 10.2.4.0/22 that is 10 free bits, so the prefix covers 1,024 addresses starting at 10.2.4.0. The third number counts in blocks of 4 (4, 8, 12 and so on), so the range is 10.2.4.0 to 10.2.7.255. A destination of 10.2.6.50 is inside it, and 10.2.8.50 is not. Do the same for each route and compare the lengths. Subnetting in Module 6 gives you the full method.

Remember also that the router performs this match in hardware at very high speed, and it does it again for every packet, so a change to the table takes effect on the next packet. A route added at 10:00:00 affects traffic at 10:00:01.

### In practice

You can work out a match on paper. For each route, ask whether the destination falls inside its range, then take the longest. To check whether 10.2.5.9 is inside 10.2.5.0/24, note that the /24 fixes the first three numbers, 10.2.5, and lets the last one vary from 0 to 255. For a prefix that is not on a dotted boundary, such as 10.2.4.0/23, write the boundaries: it covers 10.2.4.0 to 10.2.5.255, because a /23 spans two /24 networks.

Then confirm with the router:

```
R1# show ip route 10.2.5.9
Routing entry for 10.2.5.0/24
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.1.1.3
```

The first line shows the route the router actually chose. If you expected the /16 and see the /24, a more specific route exists and the table is working as designed.

### Common mistakes

- Choosing by administrative distance when the prefixes differ. Distance only breaks ties between routes to the **same** prefix.
- Forgetting the default route also matches. A stray 0.0.0.0/0 can hide a missing specific route, so traffic leaves by the wrong exit instead of failing.
- Misreading a mask and thinking a /23 covers a range it does not. Check the boundaries.
- Expecting a route to be used for a destination outside its prefix, just because it comes from a trusted source.

### Key ideas

- A route matches when the destination falls inside its prefix, and the router uses the match with the longest prefix length.
- The default route has length 0, so it loses to every other match and is the last resort.
- Prefix length is decided first. Administrative distance and metric only matter between routes to the same prefix.
- A more specific route overrides a summary for part of its range.
- `show ip route <address>` tells you which route won.

### Key terms

- **Longest prefix match**: choosing the matching route with the longest mask.
- **Specific route**: a route with a long prefix covering few addresses.
- **Summary route**: a short-prefix route covering many networks.
- **Route hijack**: traffic drawn off its normal path by a more specific route.

## Lesson 4: Administrative distance and metrics

Suppose R1 hears about 10.2.0.0/16 from two places at once: from OSPF, and from a static route someone added years ago. The prefix is identical, so longest prefix match cannot choose. Two other numbers settle it, the administrative distance and the metric, and they do different jobs. This lesson explains what each one measures, the order in which the router uses them, and how to use the difference to build a backup path. By the end you should be able to say why a particular route beat another to the same prefix.

### Who do you trust: administrative distance

Different sources of routes are not equally reliable. A route to a directly connected network is certain, because the router is attached to it. A route an administrator typed in is deliberate. A route learned from a neighbouring router could be out of date or wrong. The **administrative distance (AD)** ranks sources by how much the router trusts them. It is a number from 0 to 255, and lower is more trusted. When two sources offer a route to the exact same prefix, the router installs the one with the lower AD and ignores the other.

The default Cisco values are:

| Source | AD |
| --- | --- |
| Connected interface | 0 |
| Static route | 1 |
| eBGP | 20 |
| EIGRP (internal) | 90 |
| OSPF | 110 |
| IS-IS | 115 |
| RIP | 120 |
| EIGRP (external) | 170 |
| iBGP | 200 |

So in the case above the static route (AD 1) beats the OSPF route (AD 110), and R1 uses the static route even though OSPF may know a better path. This is why forgotten static routes cause surprises.

### How good is the path: metric

Once the source is decided, the **metric** ranks the paths offered by one routing protocol. Each protocol measures its own way. OSPF uses a cost based on link bandwidth, with faster links costing less. RIP counts hops, the number of routers to cross. EIGRP combines bandwidth and delay. BGP does not use a single number and instead compares several attributes in a fixed order. In every case, lower is better.

Metrics from different protocols mean different things, so they cannot be compared. An OSPF cost of 20 and a RIP hop count of 3 say nothing about each other. That is exactly why administrative distance exists: it ranks the sources first, so that the router never compares incompatible metrics.

### The full order of decision

Put the three rules together and you have the full sequence for one destination. The order matters, because each step only applies to the routes that survived the one before it:

1. Find every route that matches, and take the **longest prefix**.
2. Among the routes to that prefix, take the one with the **lowest administrative distance**.
3. Within the winning source, take the route with the **lowest metric**.
4. If several routes tie on metric, install them all and share the traffic (equal-cost multipath).

This sequence explains most routing puzzles. When a route you expected is missing from the table, work down the list and see where it lost.

Apply it to Northgate. R1 learns 10.2.0.0/16 from OSPF with a metric of 20, and also has a static route for 10.2.5.0/24. For a packet to 10.2.5.9, step 1 chooses the /24, and steps 2 and 3 are not needed because only one route has that prefix. For a packet to 10.2.9.9, only the OSPF route has a matching prefix, so again the later steps do not apply. Now suppose OSPF also learned 10.2.0.0/16 from a second neighbour with a metric of 30. Both are OSPF, so AD is equal, and the metric of 20 beats 30. If both had a metric of 20, the router would install both and share the traffic.

Now compare what happens if an administrator adds a static route for 10.2.0.0/16 for testing and forgets it. Step 2 compares AD 1 against 110, the static route wins, and OSPF's route disappears from the table, although OSPF is still running and still knows its path. The router now sends head office traffic wherever that old static route points. This is one of the most common causes of routing that "does not follow the protocol".

### Distance is a local decision

Administrative distance is never sent to neighbours. Each router applies its own values to the routes it receives, so two routers in the same network can rank sources differently if their settings differ. The defaults are only defaults: you can change the distance of a protocol on a router, or of a single static route as you will see below. Many networks do change them on purpose, but a changed value is invisible in the protocol, so a table that no longer behaves the way the standard numbers predict is a reason to read the configuration of the router in front of you, not the neighbour's.

### Floating static routes: using distance on purpose

Because a higher AD means less trusted, you can add a route that stays hidden until it is needed. A **floating static route** is a static route given an AD higher than the dynamic protocol's. While OSPF provides the prefix, the router prefers OSPF and the static route is not installed. If OSPF loses the prefix, perhaps because a link failed, the static route is installed immediately and the traffic switches to it. It is a simple backup, for example a cheaper secondary link.

### In practice

The AD goes at the end of the static route command:

```
R1(config)# ip route 10.2.0.0 255.255.0.0 10.1.1.4 130
```

The command says: for 10.2.0.0/16, send traffic to 10.1.1.4, with administrative distance 130. With OSPF at 110, this route is hidden while OSPF has the prefix and appears when OSPF loses it. Check which routes the router knows with `show ip route 10.2.0.0 255.255.0.0`, which reports the winning source, and shows other candidates only by their absence from the table.

Other vendors use different numbers. Juniper calls the concept route "preference" and has different defaults, so check the platform before relying on a number. When a network mixes vendors, an OSPF route and a static route can swap priorities without anyone changing configuration.

### Common mistakes

- Comparing an OSPF metric with a RIP metric. They mean different things.
- Giving a floating static an AD lower than the dynamic protocol, so it replaces the preferred route immediately.
- Expecting AD to override longest prefix match. It does not.
- Forgetting an old static route (AD 1) that quietly beats a dynamic route to the same prefix.

### Key ideas

- Administrative distance ranks the source of a route, and lower is more trusted. It decides between routes to the same prefix from different sources.
- Metric ranks paths within one protocol, and lower is better. Metrics from different protocols cannot be compared.
- The router decides by longest prefix first, then lowest AD, then lowest metric, and equal metrics give ECMP.
- A floating static route has a higher AD than the dynamic protocol, so it works as a backup.

### Key terms

- **Administrative distance**: how trusted a route source is. Lower wins.
- **Metric**: a protocol's measure of path quality. Lower wins.
- **Floating static route**: a backup static route with a higher AD.
- **Equal-cost multipath**: several best paths with the same metric.

## Lesson 5: Directly connected and local routes

The routes in Lesson 2 that came from OSPF or from a static command all describe networks that are somewhere else. But R1 also knows about two networks without anyone telling it: the one it is plugged into, and itself. These are the first routes every router has, and the rest of the table is built on them. This lesson explains where the connected and local routes come from, why they appear and disappear, and why a static route needs one of them before it can work. By the end you should be able to explain a missing route by checking the interface.

### Where connected routes come from

When you give an interface an IP address and mask, the router works out which network the address belongs to. R1's GigabitEthernet0/0 has 10.1.1.1/24, so the network is 10.1.1.0/24. As soon as the interface is **up/up**, meaning that the physical interface is up and the line protocol is working too, the router adds a **connected** route (`C`) for that network. The administrative distance is 0, the most trusted source, because the router is physically attached to the network. For any address inside it, the router needs no next hop: it uses ARP to find the host's MAC address and delivers the packet directly.

If the interface goes down, the connected route is removed. Any static route that used that interface also leaves the table, since it can no longer be used. Routes reappear when the interface comes back.

### Where local routes come from

Modern IOS and IOS XE also add a **local** route (`L`) for the interface's own address, as a /32. R1 therefore has `L 10.1.1.1/32`. The local route has a particular job. By longest prefix match, a /32 is the most specific match possible, so a packet addressed to 10.1.1.1 matches it rather than the /24 connected route. The router then knows the packet is for itself and processes it, instead of trying to forward it. The same logic applies to ping, SSH and routing protocol traffic addressed to the router. IPv6 behaves the same way, with connected routes marked `C` and local routes `L` with a /128 prefix.

### Why static routes need a reachable next hop

A static route says "to reach 10.2.0.0/16, go through 10.1.1.2". For that to be usable, the router must know how to reach 10.1.1.2 itself. It finds out by looking up the next hop address in its own table, a step called recursion. In the usual case the answer is a connected route, as 10.1.1.2 lies inside the connected 10.1.1.0/24, so the router knows which interface to use and can ARP for the next hop. If the router has no route at all that covers the next hop, it does not install the static route. This is why a mistyped next hop address silently produces a missing route and not an error.

### What happens when the interface changes

Connected and local routes follow the interface's state exactly, and watching them is a quick way to see what the router believes. Take the interface down with `shutdown` and the `C` and `L` lines vanish at once, and so does every route that used that interface to go out, including static routes through 10.1.1.2. Bring it back with `no shutdown` and the lines return after the line protocol comes up, usually within seconds. Dynamic routes return only when the neighbours have re-established their relationships, which takes longer. So a table that is missing everything learned through one interface is a strong hint to look at that interface, and a table in which only the dynamic routes are missing points to the neighbour.

The same logic explains a common message when you configure an overlapping address. If you give a second interface 10.1.1.5/24 while the first already has 10.1.1.1/24, IOS reports that the address overlaps and refuses it. Two interfaces that both claim the same network would give the router two connected routes for it, and it would not know which one to use.

### What connected routes do not prove

A connected route proves that the interface is up and addressed. It does not prove that anything on the segment answers. The cable may lead to a switch port in the wrong VLAN, or the host may be off. Likewise, a route from R1 to a remote network is only half of the story: the remote router must have a route back to R1's network, or the reply has nowhere to go. A pair of routers that both have the forward route but only one of them has the return route is a classic cause of one-way connectivity.

### In practice

Check the interface, then the routes it created:

```
R1# show ip interface brief
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     10.1.1.1        YES manual up                    up
R1# show ip route connected
C        10.1.1.0/24 is directly connected, GigabitEthernet0/0
R1# show ip route local
L        10.1.1.1/32 is directly connected, GigabitEthernet0/0
```

`show ip interface brief` lists every interface with its address, and the Status and Protocol columns are the up/up you need. If a connected route is missing, check in order: is the interface up/up, does it have an address, is it in the right VRF (a separate routing table, if the router uses them), and does the cable or VLAN match the other side.

To add a missing remote route, point a static route at a neighbour that is on the connected network:

```
R1(config)# ip route 10.2.0.0 255.255.0.0 10.1.1.2
```

Then confirm it appears with `show ip route static`. If it does not, the next hop probably is not reachable, so check `show ip route 10.1.1.2`.

### Common mistakes

- Adding a static route to a next hop on a subnet the router has no route to.
- Putting overlapping subnets on two interfaces. IOS refuses the second address, and where it is allowed the routing becomes ambiguous.
- Assuming a connected network is reachable. The route only proves the interface is up, not that anything answers on it.
- Assuming the remote router has a route back. Pings fail when the reply has nowhere to go.

### Key ideas

- An addressed interface that is up/up creates a connected route with AD 0 for its subnet.
- IOS also creates a local /32 route (IPv6 /128) for the interface's own address, so packets for the router are kept, not forwarded.
- If the interface goes down, both routes and any static routes through it disappear.
- A static route is installed only if its next hop can be reached through a route in the table, usually a connected one.
- A connected route proves the interface is working, not that the far end is.

### Key terms

- **Connected route**: a route created automatically for an interface's own subnet.
- **Local route**: a /32 (or /128) route for the interface's own address.
- **Up/up**: both the physical interface and its line protocol are working.
- **Next-hop reachability**: the router must be able to reach the next-hop address before using a route through it.
- **VRF**: a separate routing table kept on the same router.

## Lesson 6: ECMP and CEF

The branch at Northgate gets a second link to head office, and now R1 has two equally good paths to 10.20.0.0/16. It would be wasteful to use only one and leave the other idle. Meanwhile, the router must forward millions of packets a second without consulting a large table slowly each time. This lesson explains how a router shares traffic across several equal paths and how Cisco Express Forwarding keeps forwarding fast. By the end you should be able to explain why one large download uses only one link, and why a route in the table does not always mean working forwarding.

### Equal-cost multipath

**ECMP** (equal-cost multipath) happens when the routing table holds several routes to the same prefix, from the same source, with the same metric. The router installs all of them, and the prefix then lists more than one next hop. In R1's case, two links to head office each give OSPF the same cost, so both are installed. The router shares traffic between them, and if one fails, the other carries everything.

ECMP is not limited to dynamic routing. Two static routes to the same prefix with the same administrative distance also share traffic. How many equal paths a router will use depends on the protocol and on configuration. OSPF and EIGRP support equal-cost multipath, and BGP needs multipath turned on. The `maximum-paths` command sets how many equal paths a router installs. The default number varies by platform and version, so check the documentation for yours.

### How traffic is shared: per flow

You might expect the router to alternate packets between the links. Most platforms do not, because packets of the same conversation would arrive out of order when the two paths differ even slightly in delay, and TCP handles disordered packets badly. Instead, the router balances per **flow** or per destination: Cisco's CEF documentation says its default per-destination balancing uses source and destination packet information, so traffic between one pair of hosts always takes the same path. Many platforms also add the protocol and port numbers. The router feeds these fields into a hash that gives a number. The number picks the path. Every packet of one conversation has the same fields, so it always takes the same path and arrives in order.

The consequence is that many flows spread out roughly evenly, but a single large flow only ever uses one link. A single 10 GB backup between two servers uses one of the two links, and the other link sits idle. The balance comes from many users, not from speeding up one transfer. Two paths of different bandwidth do not share in proportion to speed under standard ECMP, because ECMP needs equal metrics. Unequal sharing needs extra features.

### What happens when one path fails

Because the router already holds both next hops, a failure is handled quickly. Say one of the two links to head office goes down. The interface goes down, the router removes the routes that used it, and the surviving next hop is now the only one for the prefix. Packets belonging to flows that used the failed link are sent over the other one from the next packet onwards, so users notice at most a short interruption. The cost is capacity. If both links were running at 70% and one fails, the other is asked to carry 140% and starts dropping packets, so equal paths are redundancy only if the surviving links can carry the full load.

### Cisco Express Forwarding

Reading the routing table for every packet would be slow, since the table is built for humans and protocols to work with. **CEF** (Cisco Express Forwarding) is the method Cisco routers and Layer 3 switches use to forward quickly. It builds two structures from the routing table. The **FIB** (forwarding information base) holds the same prefixes in a form designed for fast lookup, and the **adjacency table** holds the Layer 2 header details needed to reach each next hop, such as its MAC address. A packet is forwarded by one lookup in the FIB and one in the adjacency table, with no trip through the routing table. Other vendors use the same idea under different names, programming a forwarding table built from the routing table into hardware.

This design has a consequence you should remember. The routing table can be correct while forwarding fails. If a next hop has no adjacency, usually because ARP has not resolved its MAC address, packets to it cannot be forwarded properly. That is one reason ARP problems often show up as routing problems: the route is present, but the router cannot build the frame.

### In practice

To see equal-cost routes in the table, look for a prefix that lists several next hops, then ask CEF what it holds:

```
R1# show ip route 10.20.0.0
R1# show ip cef 10.20.0.0 255.255.0.0 detail
R1# show ip cef exact-route 10.1.1.10 10.20.0.5
```

The first shows the routing table entry and its next hops. The second shows the FIB entry for the prefix. The third, `exact-route`, shows which path a flow with that source and destination address would take. Use it to prove whether traffic is balanced, or to explain why a particular user always uses the same link.

To allow up to eight equal-cost OSPF paths:

```
R1(config)# router ospf 1
R1(config-router)# maximum-paths 8
```

CEF is on by default on modern IOS and IOS XE. Check with `show ip cef summary`. When a destination is reachable in the routing table but traffic still fails, look at `show ip cef` and `show adjacency` next, and check ARP with `show ip arp`.

On Linux, `ip route show` lists multipath routes in the `nexthop via ...` form, and the `fib_multipath_hash_policy` sysctl controls which packet fields the hash uses.

### Common mistakes

- Expecting perfectly even use of equal links. Flow hashing balances many flows, not bytes.
- Assuming unequal links share traffic. Standard ECMP needs equal metrics, and sending traffic in proportion to bandwidth needs extra features.
- Forgetting that a failed path is removed and the remaining paths carry the extra load, which can overload them.
- Treating a correct routing table as proof that forwarding works. The FIB and adjacency tables must also be correct.

### Key ideas

- ECMP installs several routes with the same prefix, source and metric, and shares traffic across them.
- Sharing is per flow, chosen by a hash of packet fields, so one flow stays on one path and arrives in order.
- Many flows balance well, but a single large flow uses one path.
- CEF builds a FIB and an adjacency table from the routing table so packets are forwarded quickly.
- A missing adjacency can break forwarding even when the route exists.

### Key terms

- **ECMP**: equal-cost multipath, using several equal-metric routes at once.
- **Per-flow load balancing**: choosing a path by hashing flow fields so a flow stays on one path.
- **CEF**: Cisco Express Forwarding, the fast forwarding method used on Cisco devices.
- **FIB**: the forwarding information base, built from the routing table.
- **Adjacency table**: next-hop Layer 2 rewrite information used by CEF.
