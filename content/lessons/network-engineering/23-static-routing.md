# Module 23: Static Routing

A static route is a path you type in by hand. It does not adapt, it does not advertise itself, and it costs almost nothing to run, which is why small branches, stub networks and backup links still rely on it. This module covers how to configure static routes, default routes, floating static routes for backup, summary routes, and how to troubleshoot all of them, and it ends with tying a route to a live reachability test. Examples use Cisco IOS and IOS XE; other platforms use different syntax for the same ideas.

## Lesson 1: Configure static routes

A router can forward a packet only to networks it has a route for. Networks attached directly to its own interfaces get a route automatically, but every other network has to be learned somehow. A dynamic routing protocol learns them from neighbouring routers. The simpler method is a **static route**: you tell the router, in one line of configuration, that to reach a given network it should hand packets to a particular neighbour. After this lesson you can write that line for IPv4 and IPv6, choose between its three forms, and explain why the router sometimes refuses to install it.

### The problem a static route solves

Take a small company, Brightway Dental, as the example for this whole module. Its branch router BR1 has a LAN of 10.1.2.0/24 on GigabitEthernet0/1. A point-to-point link, 10.1.1.0/30, joins BR1 (10.1.1.1) to the head office router HQ1 (10.1.1.2). Behind HQ1 sit the head office networks, all inside 10.2.0.0/16.

BR1 knows about 10.1.2.0/24 and 10.1.1.0/30 because it is attached to them. It has never heard of 10.2.0.0/16. A branch user who opens the head office file server at 10.2.5.9 sends a packet to BR1, and BR1 finds nothing in its table that matches, so it drops the packet and returns an ICMP destination unreachable message. The static route fixes that by adding the missing entry by hand: for 10.2.0.0/16, send to 10.1.1.2.

### The command and what each part means

On Cisco IOS the command is `ip route`, followed by the destination network, its subnet mask, and where to send the packets:

```
ip route <network> <mask> <next-hop-ip | exit-interface> [distance]
```

The **destination network and mask** say which addresses the route covers. 10.2.0.0 with mask 255.255.0.0 covers every address from 10.2.0.0 to 10.2.255.255. The mask must match the network address: the router checks that the network contains no host bits.

The third part is the **next hop**, the neighbouring router's address, here 10.1.1.2. The optional last number is the administrative distance, which you met in the routing fundamentals module. Without it, a static route gets an administrative distance of 1. That is the lowest value of any route source except a directly connected network, so a static route beats every dynamic protocol's route to the same prefix unless you deliberately raise the number.

The IPv6 form has the same shape but uses prefix-length notation, `ipv6 route 2001:db8:2::/48 2001:db8:1::2`. IPv6 forwarding must be switched on first with `ipv6 unicast-routing`, or the router will accept the command but will not forward IPv6 packets.

### Three ways to name the exit

You can tell the router where to send packets in three ways, and they behave differently.

A **next-hop route** names only the neighbour's IP address. The router has to work out which interface leads to that neighbour, so it performs a second search of its routing table for 10.1.1.2 and finds the connected route for 10.1.1.0/30. This second search is called a **recursive lookup**. It costs little, and it means the route keeps working if you move the neighbour to a different interface of the same subnet.

An **exit-interface route** names only the outgoing interface, for example `GigabitEthernet0/0`. There is no recursion, because the interface is already known. On a point-to-point serial link that is fine, since only one device can be on the other end. On Ethernet it causes a quiet problem: Ethernet needs the destination's MAC address, and the router has no next-hop address to ask about, so it treats every destination in 10.2.0.0/16 as if it were directly attached and sends a separate ARP request for each address it needs. This works only if the neighbour answers on behalf of other hosts (proxy ARP), and it grows the ARP table with one entry per destination.

A **fully specified** route names both, as in `ip route 10.2.0.0 255.255.0.0 GigabitEthernet0/0 10.1.1.2`. The router gets its exit interface without recursion and ARPs only for the next hop. Use the fully specified form on Ethernet when you want both certainty and efficiency, and the plain next-hop form for everyday work.

### When a static route is installed

Typing a static route does not guarantee that it appears in the routing table. A router installs a next-hop route only when it can resolve the next hop through another route that is itself usable. If the interface toward 10.1.1.2 is down, the connected route 10.1.1.0/30 disappears from the table, the next hop can no longer be resolved, and the static route is withdrawn with it. When the interface returns, the route comes back without any action from you. This behaviour is useful, because the router stops sending traffic into a link that is known to be dead. Be aware that the next hop can be resolved by any usable route, not only a connected one. If a broader static route, such as a default route, still covers the next hop's address after its own link fails, the router keeps the route installed and keeps recursing through the other path, which surprises people who expect it to disappear. For that reason, give an Ethernet route the exit interface as well, as in the fully specified form below. It also means that a route can be present in `show running-config` yet absent from `show ip route`, and the second is the one that matters.

A static route is also **one-directional**. It tells BR1 how to reach head office, nothing more. When the file server replies to 10.1.2.x, HQ1 needs its own route to 10.1.2.0/24 pointing at 10.1.1.1. Forgetting this is the most common reason that a freshly built static route "does not work": packets arrive, but replies have nowhere to go. Static routing always means configuring both ends.

### In practice

Reach the head office networks from BR1 through HQ1:

```
BR1(config)# ip route 10.2.0.0 255.255.0.0 10.1.1.2
BR1# show ip route static
S        10.2.0.0/16 [1/0] via 10.1.1.2
```

The `S` means static. In `[1/0]`, the 1 is the administrative distance and the 0 is the metric, which static routes do not use. Add the matching return route on HQ1:

```
HQ1(config)# ip route 10.1.2.0 255.255.255.0 10.1.1.1
```

The fully specified form for an Ethernet link, and the IPv6 equivalent using documentation addresses:

```
BR1(config)# ip route 10.2.0.0 255.255.0.0 GigabitEthernet0/0 10.1.1.2
BR1(config)# ipv6 unicast-routing
BR1(config)# ipv6 route 2001:db8:2::/48 2001:db8:1::2
```

To remove a route, repeat the exact command with `no` in front of it. Save the configuration with `copy running-config startup-config` so that the route survives a reload.

### Common mistakes

- Configuring only one direction. The far router also needs a route back to your network, or replies are lost.
- Typing the wrong mask or network address, so the route covers more or less than intended.
- Using an exit-interface-only route on Ethernet and then wondering why ARP traffic is heavy.
- Pointing a route at a next hop that no connected network covers, so the route never installs.

### Key ideas

- A static route is a manually configured entry: to reach this prefix, use this next hop or interface.
- The IOS form is `ip route <network> <mask> <next-hop | interface> [distance]`; IPv6 uses `ipv6 route <prefix>/<length>` and needs `ipv6 unicast-routing`.
- A next-hop route needs a recursive lookup, an exit-interface route makes Ethernet ARP for every destination, and a fully specified route avoids both.
- A static route has administrative distance 1 by default and is installed only while its next hop is reachable.
- Static routes are one-way: configure the return route on the far router.

### Key terms

- **Static route**: a route configured by an administrator.
- **Next hop**: the neighbouring router's address to which packets are handed.
- **Recursive lookup**: finding the exit interface for a next hop by searching the table a second time.
- **Fully specified static route**: one that names both the exit interface and the next hop.

## Lesson 2: Default routes

A router cannot hold a route for every network in the world, and a small router has no reason to try. Most of the time a branch router needs to know only two things: which networks are its own, and where everything else goes. The **default route** is the entry that expresses the second. After this lesson you can configure one for IPv4 and IPv6, explain why it is written as all zeros, and recognise the situations where it helps and where it causes loops.

### Why "everything else" needs one entry

Return to BR1 from the previous lesson. Suppose Brightway's staff also browse the internet through HQ1, which has a link to an internet provider. BR1 could in principle hold one static route for each of the hundreds of thousands of networks on the internet, but that is impossible to maintain and pointless, because all of them are reached the same way: through HQ1.

A default route replaces all those entries with one: if no more specific route matches, send the packet to this next hop. A network with a single way out, which this lesson's branch is, is called a **stub network**. A stub router needs only its connected networks and a default route.

### Why it is written as 0.0.0.0/0

The router chooses among routes using **longest prefix match**: when several routes match a destination, it uses the one with the most bits in its prefix, which is the most specific. A /24 beats a /16, and a /16 beats a /8.

A route with a prefix length of 0 requires zero bits to match, so it matches every address, and it is always the least specific route in the table. That is exactly what makes it a fallback. It is written 0.0.0.0 with mask 0.0.0.0 in IPv4, and `::/0` in IPv6. Because longest prefix match tries the specific routes first, adding a default route can never override the routes you already have. It only catches the packets that would otherwise be dropped.

### Configuring and reading it

The command is the static-route command with all zeros as the destination:

```
BR1(config)# ip route 0.0.0.0 0.0.0.0 10.1.1.2
```

The router then reports a **gateway of last resort**, the next hop it uses when nothing else matches. In `show ip route` the default route is marked `S*`: S for static, and the asterisk marks it as a candidate default. If no default route is installed, the output instead says `Gateway of last resort is not set`.

The same idea applies on hosts. The "default gateway" you type into a PC or server network settings is nothing more than that host's own default route: the PC has a handful of routes (its own subnet, itself, loopback) and one default pointing at the local router. `route print` on Windows and `ip route show default` on Linux show it.

### Where default routes belong, and where they cause trouble

An internet edge router normally has a default route pointing at the provider. The provider does not send you a table of every internet prefix unless you arrange a full BGP feed (covered in the BGP module), so a default route is how nearly every small and mid-sized site reaches the internet.

The danger is a default route at both ends of one link. If R1 and R2 each have a default route pointing at the other, a packet for a destination neither router knows is sent back and forth between them, losing one from its TTL (time to live, the hop limit in the IP header) at every pass, until the TTL reaches zero and the packet is discarded. The traffic is wasted and the link can fill. The safe pattern is a default route that points toward the rest of the network, with specific routes pointing back toward the stub.

Another point to remember: a default route does not replace routes to internal networks that are reached through a different neighbour. If BR1 had a second link to a different site, it would still need a route for that site's networks, because a default route points in only one direction.

Follow one packet to see the whole mechanism. A branch user opens a web page on a server whose address is 198.51.100.40. The PC does not have a route for that address, so its own default route sends the packet to BR1. BR1 searches its table: its connected networks do not match, and neither does any specific static route, so the only matching entry is 0.0.0.0/0. BR1 forwards the packet to 10.1.1.2, HQ1 repeats the search, and eventually a router that has a real route for that network delivers it. No router on the way needed the full picture; each needed only to know the next hop closer to the destination.

When not to use a default route: on a router with several exits, one default route cannot express "this traffic goes to provider A and that traffic to provider B". There you need specific routes, a routing protocol, or policy routing. A default route is for the case where one direction is correct for everything not otherwise listed.

### In practice

Send everything unknown at the ISP router, then read the result:

```
R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
R1# show ip route
Gateway of last resort is 203.0.113.1 to network 0.0.0.0
S*    0.0.0.0/0 [1/0] via 203.0.113.1
```

The IPv6 equivalent, with a documentation address:

```
R1(config)# ipv6 route ::/0 2001:db8:ffff::1
```

Check where a host would send packets that are not for its own subnet:

```
C:\> route print
$ ip route show default
default via 10.1.2.1 dev eth0
```

If a user reports that internal servers work but the internet does not, `show ip route 0.0.0.0` on the edge router tells you in one command whether the default route is installed, and `ping` to its next hop tells you whether it is reachable.

### Common mistakes

- Setting a default route on both ends of a link so that packets for an unknown network bounce between the two routers until the TTL runs out.
- Forgetting that the default route does not replace routes to internal networks. A branch still needs a route for headquarters if it is not reached through the same upstream.
- Reading the `*` in `S*` as an error. It marks the candidate default route.

### Key ideas

- A default route matches every destination because its prefix length is 0, so it is used only when no more specific route matches.
- It is `0.0.0.0/0` in IPv4 and `::/0` in IPv6, configured with the ordinary static-route command.
- A stub network has one exit, so connected networks plus one default route are enough.
- A host's default gateway is its default route.
- Never point default routes at each other across one link.

### Key terms

- **Default route**: the route of last resort, 0.0.0.0/0 or ::/0.
- **Gateway of last resort**: the next hop of the chosen default route.
- **Stub network**: a network with a single exit path.
- **Longest prefix match**: the rule that the most specific matching route wins.

## Lesson 3: Floating static routes for backup

Many sites have two ways out: a main link and a cheaper or slower backup, such as a mobile data connection. The problem is how to make the router use the main link all the time and the backup only when the main one fails. Static routes can do this with no routing protocol at all, by exploiting a rule you already know: the router installs only the best route to each prefix. After this lesson you can build a backup route, choose its administrative distance, and explain what it can and cannot detect.

### How a backup route stays out of the way

When two routes to the same prefix come from different sources, the router compares their **administrative distance**, a number that says how much it trusts the source. The lower number wins, and only the winner is placed in the routing table. The loser is not forgotten: it stays in the configuration, and the router promotes it if the winner disappears.

A **floating static route** uses this on purpose. You configure two static routes to the same destination. The primary one keeps the default administrative distance of 1. The backup is given a higher number, for example 250. While the primary is installed, the backup is hidden. If the primary is withdrawn, because its interface went down, the backup becomes the best remaining route and "floats" into the table. When the primary returns, it wins again, and the backup sinks out of sight.

### Choosing the backup's distance

The number must be higher than whatever it backs up, and the number can be anything from 1 to 255. A backup for a static default route (distance 1) can use any larger value, and 250 is a common convention because it is plainly "last". When the primary route is learned by a dynamic protocol instead, the backup has to be above that protocol's distance. OSPF routes have a distance of 110, so a static backup for an OSPF route needs a value above 110, such as 130. If you chose 90 by mistake, the static route would beat OSPF permanently and the "backup" would carry all the traffic.

A value of 250 is also higher than every dynamic protocol's default distance, so a 250 backup never beats a route learned dynamically, which is usually what you want from a last resort.

### What the router notices, and what it does not

A floating route reacts to one kind of failure: the router's own interface or the next hop's connected route disappearing. A pulled cable or a switch that loses power on the other end of the link takes the interface down on most Ethernet links, the connected route is withdrawn, the primary static route goes with it, and the floating route installs within moments.

Many real failures do not look like that. If the provider's equipment beyond the first hop fails, your Ethernet link to the provider stays up, so the interface stays up, the primary route stays in the table, and packets are sent into a link that goes nowhere. The router believes everything is fine. To catch this, you tie the primary route to an active test of reachability, covered in the last lesson of this module. Until you do, treat a floating static route as protection against local link failure only.

### Return traffic

Switching your outbound path does not move the replies. The router at the far end of the backup link, usually the provider or the head office, must also know that your networks are now reachable through it. A floating route protects the outbound direction only, and a complete failover design includes a matching arrangement on the other side. Test it from the user's point of view: after you fail the primary, can a user reach something on the far side and get an answer?

Consider the sequence in time. At 09:00 the primary link works and BR1 sends all internet traffic through 203.0.113.1. At 09:15 the cable to that provider is damaged. The port loses its link signal within moments, the connected route for the provider's subnet leaves the table, and the primary static route, whose next hop can no longer be resolved, leaves with it. The router now looks for the next best route to 0.0.0.0/0 and finds the floating route through 198.51.100.1. Packets sent after that moment use the backup, and existing connections have to be re-established by the applications, because the source address or provider has changed. When the cable is repaired, the primary returns and traffic moves back by itself.

Floating static routes suit small sites with a fixed, predictable pair of paths. When many sites and many paths exist, a routing protocol detects failures and picks routes with much less hand work, and it is the better tool.

### In practice

A primary default route over the main provider, with a backup over a second link:

```
R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
R1(config)# ip route 0.0.0.0 0.0.0.0 198.51.100.1 250
R1# show ip route static
S*    0.0.0.0/0 [1/0] via 203.0.113.1
```

Only the primary appears. Now shut the primary interface in a maintenance window, or unplug its cable, and run the same command again:

```
R1# show ip route static
S*    0.0.0.0/0 [250/0] via 198.51.100.1
```

The distance has changed to 250, which proves the backup is the one in use. Restore the primary and confirm that the table returns to `[1/0]`. A backup you have never seen take over is a backup you do not yet have.

### Common mistakes

- Giving the backup the same AD as the primary, so both are installed and traffic is shared instead of reserved for failure.
- Setting a backup AD lower than a dynamic protocol you meant it to back up, so the static route wins all the time.
- Testing failover by unplugging only the local cable. Also test the case where the remote device fails and the local interface stays up.
- Forgetting the return path. The remote side needs its own backup route too.

### Key ideas

- Only the lowest-distance route to a prefix is installed; the others wait in the configuration.
- A floating static route is a static route with a distance higher than the route it backs up.
- 250 backs up a static route; a backup for OSPF must exceed 110.
- It detects only interface-level failure; a dead path beyond a live link needs tracking.
- The far end needs its own return arrangement.

### Key terms

- **Floating static route**: a static route with a raised AD that acts as a backup.
- **Administrative distance**: the trust ranking of a route source; lower wins.
- **Failover**: the switch from the primary path to the backup when the primary fails.

## Lesson 4: Summary static routes

Every static route is a line someone has to write, review and keep correct. A head office might own sixteen or sixty small networks behind one router, and a branch that reaches them all through the same next hop does not need a separate line for each. A **summary route** covers a whole block of networks with one shorter prefix. After this lesson you can work out the summary for a block, configure it, and explain why the owner of the block adds a discard route for it.

### Summarizing by shortening the mask

Recall that a prefix length says how many leading bits identify the network. A shorter prefix covers a bigger block. Brightway's head office uses four contiguous /24 networks: 10.2.0.0/24, 10.2.1.0/24, 10.2.2.0/24 and 10.2.3.0/24. Without summarizing, BR1 needs four routes, each with the same next hop.

Look at the third octet in binary: 0 is 00000000, 1 is 00000001, 2 is 00000010 and 3 is 00000011. The first six bits are the same in all four. Combined with the 16 bits of the first two octets, that is 22 bits in common, so one prefix, 10.2.0.0/22, covers exactly these four networks. The mask for /22 is 255.255.252.0. The block size in the third octet is 4, which is 256 minus 252, so a /22 always begins on a multiple of four: 10.2.0.0, 10.2.4.0, 10.2.8.0 and so on.

### Rules for a correct summary

The summary has to be exact. First, the networks must be **contiguous**, with no gaps. Second, the block must begin on a boundary that fits the prefix length. 10.2.1.0/22 is not valid because 1 is not a multiple of 4, and IOS rejects it as an inconsistent address and mask. Third, the block should hold only networks that really sit behind that next hop. If 10.2.2.0/24 actually lives at a different site, a /22 summary through HQ1 would send its traffic to the wrong router.

Summaries do not break specific routes. Longest prefix match still applies, so if the branch also has a /24 route for 10.2.2.0 through another neighbour, packets for that network use the /24, and the summary handles the rest of the block. This lets you start with a summary and carve out exceptions.

### The null route for unused space

A summary may cover addresses that are not in use yet. Suppose only three of the four /24 networks exist at head office so far. BR1 sends a packet for 10.2.3.50 toward HQ1 because the summary says so. HQ1 has no route for 10.2.3.0/24, so it falls back to its default route and may send the packet straight back toward BR1, and the two routers pass it between them until the TTL expires.

The cure is a **null route**: on the router that owns the block, add a static route for the same summary that points at the special interface `Null0`. Packets sent to `Null0` are discarded silently and without cost, so the owner becomes a safe place for unused space to end. Because the null route is the least specific route that matches those addresses, it never interferes with the real networks, which have longer prefixes and win.

Here is a second worked example, because the arithmetic is where mistakes happen. Suppose the head office also owns 10.2.8.0/24, 10.2.9.0/24, 10.2.10.0/24 and 10.2.11.0/24. Is 10.2.8.0/22 a correct summary? The block size of a /22 in the third octet is 4, and 8 is a multiple of 4, so the block starts on a valid boundary. It covers 8, 9, 10 and 11, which is exactly the four networks. Now suppose the networks were 10.2.9.0/24 through 10.2.12.0/24. They are four consecutive networks, but 9 is not a multiple of 4, so no single /22 covers them. Any single prefix that includes all four must be a /20, 10.2.0.0/20, which spans 10.2.0.0 to 10.2.15.255: sixteen networks, twelve of which you do not own.

That example shows the cost of summarizing too much. A summary that is wider than the real block attracts traffic for addresses that belong elsewhere or nowhere. In that case, two routes, such as 10.2.9.0/24 and 10.2.10.0/23 plus 10.2.12.0/24, are more accurate. The aim is the shortest prefix that still describes only what is really behind the next hop.

Do not summarize when the networks are spread across different next hops, when the block has gaps that belong to other sites, or when you plan to move individual networks later. A long list of precise routes is easier to keep correct than one clever summary that quietly hides a mistake.

### In practice

On BR1, replace four routes with one:

```
BR1(config)# ip route 10.2.0.0 255.255.252.0 10.1.1.2
```

On HQ1, which owns the block, add the discard route:

```
HQ1(config)# ip route 10.2.0.0 255.255.252.0 Null0
HQ1# show ip route 10.2.3.50
Routing entry for 10.2.0.0/22
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * directly connected, via Null0
```

A connected network such as 10.2.1.0/24 on HQ1 still wins for its own addresses. The null route catches only addresses with no more specific match. To check a summary before you type it, write the third octet in binary, or calculate the block size as 256 minus the mask octet.

### Common mistakes

- Summarizing a block that includes networks that live somewhere else, which pulls their traffic to the wrong router.
- Using a mask that does not fall on a block boundary, such as 10.2.1.0/22, which the router rejects or interprets as a different network.
- Leaving out the null route and creating a routing loop for unused addresses.

### Key ideas

- A shorter prefix covers a block of contiguous networks; four /24s starting at 10.2.0.0 become 10.2.0.0/22.
- The block must start on a boundary that fits the prefix length and contain only networks behind that next hop.
- Longest prefix match lets specific routes override a summary.
- The router that owns the block adds a route to `Null0` for it, so unused addresses are discarded instead of looping.

### Key terms

- **Route summarization**: advertising or configuring one prefix that covers many.
- **Null route**: a route to `Null0` that discards matching traffic.
- **Contiguous**: addresses that form one unbroken block, with no gaps.

## Lesson 5: Troubleshoot static routing

A static route is easy to write and just as easy to get subtly wrong, and because nothing negotiates it, nothing warns you. The way to troubleshoot is to follow the packet in the order the router does: is the interface up, is there a matching route, is the next hop reachable, and does the reply have a way back? After this lesson you can work through that order and name the cause from the symptom.

### The four usual faults

Almost every static routing problem is one of four. There is **no route**: the destination matches nothing, so the packet is dropped. There is a **wrong route**: a typo in the network, mask or next hop sends traffic elsewhere. There is a **route that is configured but not installed**: the next hop cannot be reached, so the entry never reaches the table. And there is a **missing return route**: the forward path works, but the far side cannot answer.

The most useful habit is to separate what you configured from what the router is using. `show running-config | include ip route` lists the commands you typed. `show ip route` lists the routes the router will actually use. If a route is in the first and not the second, the router rejected or withdrew it, and the next question is why: usually a down interface or an unreachable next hop. Another source may also have won: a route with a lower administrative distance, or a more specific prefix from a dynamic protocol, overrides a static route, and the table shows only the winner.

### A method that works

Begin at the bottom. Check that the interface toward the next hop is up and has the right IP address with `show ip interface brief`. Ping the next hop. If that fails, no static route can help: you have a Layer 1, Layer 2 or addressing problem, such as a bad cable, a VLAN mismatch or a mistyped neighbour address.

Next, ask the router what it would do with the destination: `show ip route 10.2.5.9` prints the entry that matches and the next hop or says "Network not in table". Check that the next hop is right and that nothing more specific sends the traffic somewhere else.

Then test the path. `traceroute` shows each hop in turn and stops where the packet dies. The last router that replied is the one before the problem. If the trace stops at HQ1, look at HQ1's table for the destination.

### The reverse path

When forward routes look right and pings still fail, suspect the return path. A ping needs two successful trips, and the reply is routed by the far device using its own table. An **extended ping**, which lets you choose the source address, shows this clearly. A plain `ping 10.2.5.9` from BR1 uses the address of the exit interface as its source, 10.1.1.1, a network HQ1 knows because it is directly connected. The same ping with `source GigabitEthernet0/1` uses 10.1.2.1, the branch LAN address, and succeeds only if HQ1 has a route back to 10.1.2.0/24. If the first works and the second fails, the problem is the missing return route on HQ1, and a user's PC will fail in the same way.

Finish by running `show ip route` for the client's address on the far router, to confirm that the return route points where you expect.

Work through a complete ticket. A branch user at 10.1.2.5 cannot reach the file server at 10.2.5.9. From BR1, `show ip route 10.2.5.9` shows the static route through 10.1.1.2, so the forward route exists. `ping 10.1.1.2` succeeds, so the next hop is alive. A plain ping to the server succeeds too, which tempts you to say the network is fine. The sourced ping from GigabitEthernet0/1 gets no reply. Only the source address differs, so the fault is on the way back: HQ1 has no route for 10.1.2.0/24 and probably sends the reply along its default route to the internet, where it is dropped.

The wording of failures gives clues. A line of `.` characters, a timeout, means the packet or its reply vanished and no one told you. A `U` in a ping, or "Destination host unreachable", means some router along the path had no route and said so. Because that message names the router that sent it, it points directly at the device to inspect. A traceroute that stops after one router tells you to inspect the next device on the path, or the return path from the last router that answered.

When nothing in the tables explains the symptom, look at things a route cannot fix: an access list or firewall on one side that blocks ICMP or the application, and the host's own default gateway setting. Prove the network first, then look at the filters.

### In practice

Check what is configured and what is installed:

```
BR1# show running-config | include ip route
BR1# show ip route static
BR1# show ip route 10.2.5.9
```

Confirm that the next hop is reachable:

```
BR1# show ip interface brief
BR1# ping 10.1.1.2
```

Test the path, then test the reverse path from the LAN address:

```
BR1# traceroute 10.2.5.9
BR1# ping 10.2.5.9 source GigabitEthernet0/1
```

On the far router, confirm the way back for a branch client:

```
HQ1# show ip route 10.1.2.5
```

A typical diagnosis: the plain ping succeeds, the sourced ping fails, and `show ip route 10.1.2.5` on HQ1 reports "Network not in table". The fix is one command on HQ1, `ip route 10.1.2.0 255.255.255.0 10.1.1.1`, and a repeat of the sourced ping.

### Common mistakes

- Testing only from the router. A router's own ping uses the exit interface address, which may be routed even when the LAN is not.
- Fixing one end and not checking the other.
- Leaving a stale static route after a network change, so traffic follows an old next hop.
- Assuming "the route is configured" means "the route is used". Always read the table.

### Key ideas

- Static faults are no route, wrong route, route not installed, or no return route.
- Compare the configuration with the routing table: the table shows what is used.
- Work upward from the interface and the next hop, then use `show ip route <address>` and `traceroute`.
- Use an extended ping with a LAN source address to test the return path.
- Check both ends every time.

### Key terms

- **Return route**: the route the destination needs to send replies back.
- **Extended ping**: a ping that lets you choose the source address, size and count.
- **Next-hop reachability**: whether the router can reach the next hop address.

## Lesson 6: Static routes with IP SLA tracking

Lesson 3 ended with a gap. A floating static route reacts only when the router's own interface goes down. If the provider's equipment fails while your cable and port stay up, the router keeps its primary route and sends traffic into a black hole while a perfectly good backup waits unused. This lesson closes the gap by making the route depend on a real test of the path. After it you can build that test, attach it to a route, and read its state.

### Why the router cannot tell

A static route to a next hop on a connected interface stays in the table as long as the interface is up. On Ethernet, "up" only means that the router's port has a link to the neighbouring device. It says nothing about whether that device is working, whether the provider's network beyond it is delivering, or whether the internet is reachable. To make the router notice, you have to ask the path a question periodically and act on the answer.

### The three pieces

Cisco IOS builds this from three parts that depend on each other.

An **IP SLA operation** is the probe. The simplest one, `icmp-echo`, sends a ping to a target address at a regular interval and records whether it succeeded. (SLA stands for service level agreement; the feature measures reachability and performance.) It does nothing until it is scheduled, with `ip sla schedule`, which says when it starts and how long it runs.

A **track object** is a named state, up or down, that follows something else. `track 10 ip sla 10 reachability` creates object 10, which is up while IP SLA operation 10 is succeeding and down when it fails.

The **tracked static route** joins them: adding `track 10` to a static route makes the route eligible for the table only while object 10 is up. When the probe fails, the object goes down, the route is withdrawn, and the floating backup, with its higher distance, takes over. When the probe succeeds again, the primary comes back and wins, because its distance is lower.

### Choosing what to probe

The target decides what you learn. Pinging the router at the end of your own cable proves only that the link works, which is what the interface state already told you. Better to probe something beyond: the provider's gateway shows the first step of the path, and a reliable address further into the provider's network, or a service you depend on, proves more of it. Choose a target that is stable and that you are permitted to ping, because probes every few seconds are ongoing traffic. The `source-interface` option makes the probe leave through the interface being monitored, so the router does not answer it from the other link.

### Avoiding flapping

If a single lost ping flips the route, brief packet loss moves all your traffic back and forth. Two measures help. A longer probe interval gives the path more time between tests, and the track object can add a delay before changing state, as in `delay down 30 up 60`: wait 30 seconds before declaring down, and 60 before declaring up again. The longer wait on the way back avoids returning to a primary path that has only just recovered and may fail again. These settings trade speed for stability, so choose them according to how much outage the business can accept.

The return direction still matters. Moving your outbound traffic to the backup link does not change how replies find you, so the provider or remote router must also be able to send traffic back through the path now in use.

Here is the failure timeline with tracking. At 14:00 the provider's access equipment loses its upstream connection, but BR1's cable and port stay up. Without tracking, BR1 would carry on forwarding into the black hole. With tracking, the probe sent every 10 seconds receives no answer, IP SLA records the failures, and the track object changes to Down. The tracked primary route leaves the table, the floating backup is installed, and traffic flows through the second link. The outage lasts roughly the probe interval plus any configured delay, so a short frequency and a short delay make a faster failover, while longer ones are steadier.

Tracking is worth the extra configuration when a single provider link can fail upstream of your port, which is very common with business internet services. It is unnecessary on a link whose failure always shows up as an interface going down, such as a point-to-point fibre pair between two of your own devices. Where several tracked routes depend on the same target, one shared probe is better than many, since it keeps probe traffic low.

### In practice

Primary internet link through 203.0.113.1, backup through 198.51.100.1:

```
ip sla 10
 icmp-echo 203.0.113.1 source-interface GigabitEthernet0/0
 frequency 10
ip sla schedule 10 life forever start-time now
track 10 ip sla 10 reachability
ip route 0.0.0.0 0.0.0.0 203.0.113.1 track 10
ip route 0.0.0.0 0.0.0.0 198.51.100.1 250
```

The probe runs every 10 seconds. The primary route depends on the track object, and the backup, with distance 250, is used only when the primary leaves the table. Check each piece separately:

```
show ip sla statistics 10
show track 10
show ip route 0.0.0.0
```

The first shows whether the probes are succeeding, the second shows the track object as Up or Down, and the third shows which default route is in use. To test, make the probe target unreachable without touching the local interface, for example with an access list on the provider side or in a lab, and watch the three outputs change in that order.

### Common mistakes

- Tracking an address on the directly connected link only, which proves nothing beyond the provider's equipment.
- Forgetting `ip sla schedule`, so the probe never runs and the track stays down.
- Configuring `track` on the backup route instead of the primary.
- Setting the probe too aggressively, so a brief loss causes flapping.
- Forgetting to test by breaking the path and reading the route table.

### Key ideas

- A live interface does not prove a working path, so the router needs an active test.
- IP SLA sends the probe, a track object turns the result into up or down, and `track` on a static route installs the route only while the object is up.
- The backup stays a floating route with a higher distance.
- Probe an address that proves the path you care about, and use delays to avoid flapping.
- Verify with `show ip sla statistics`, `show track` and `show ip route`.

### Key terms

- **IP SLA**: a feature that sends probes to measure reachability and performance.
- **Track object**: an up or down state derived from an IP SLA result or an interface.
- **Tracked static route**: a route installed only while its track object is up.
- **Black hole**: a path that accepts traffic but delivers it nowhere.
- **Flapping**: a route or state that repeatedly changes between up and down.
