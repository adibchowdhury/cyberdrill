# Module 23: Static Routing

A static route is a path you type in by hand. It does not adapt, it does not advertise itself, and it costs almost nothing to run, which is why small branches, stub networks and backup links still rely on it. This module covers how to configure static routes, default routes, floating static routes for backup, summary routes, and how to troubleshoot all of them. Examples use Cisco IOS and IOS XE; other platforms use different syntax for the same ideas.

## Lesson 1: Configure static routes

A static route tells the router: to reach this prefix, send packets to this next hop or out this interface.

### Key ideas
- The IOS syntax is `ip route <network> <mask> <next-hop-ip | exit-interface> [distance]`. The IPv6 form is `ipv6 route <prefix>/<length> <next-hop | interface>`, and IPv6 routing must first be enabled with `ipv6 unicast-routing`.
- A **next-hop route** names the neighbour's IP address. The router must already have a route to that address (usually a connected one), and does a second **recursive lookup** to find the exit interface.
- An **exit-interface route** names only the interface. On a point-to-point serial link this is fine. On Ethernet it makes the router ARP for every destination address, so it is better to name the next hop, or both.
- A **fully specified** static route names the interface and the next hop. It avoids the recursive lookup and the extra ARP on Ethernet.
- A static route has an administrative distance of 1 by default, so it beats every dynamic protocol unless you change it (Module 22).
- A static route is installed only if its next hop is reachable. If the interface goes down, the route is removed from the table.

### In practice
- Reach headquarters networks 10.2.0.0/16 through the router at 10.1.1.2:

```
R1(config)# ip route 10.2.0.0 255.255.0.0 10.1.1.2
R1# show ip route static
S        10.2.0.0/16 [1/0] via 10.1.1.2
```

- A fully specified route:

```
R1(config)# ip route 10.2.0.0 255.255.0.0 GigabitEthernet0/0 10.1.1.2
```

- The IPv6 equivalent, using documentation addresses:

```
R1(config)# ipv6 unicast-routing
R1(config)# ipv6 route 2001:db8:2::/48 2001:db8:1::2
```

- Remove a route by repeating the command with `no` in front.

### Common mistakes
- Configuring only one direction. The far router also needs a route back to your network, or replies are lost.
- Typing the wrong mask or network address, so the route covers more or less than intended.
- Using an exit-interface-only route on Ethernet and then wondering why ARP traffic is heavy.
- Pointing a route at a next hop that no connected network covers, so the route never installs.

### Key terms
- **Static route**: a route configured by an administrator.
- **Recursive lookup**: finding the exit interface for a next hop by searching the table a second time.
- **Fully specified static route**: one that names both the exit interface and the next hop.

## Lesson 2: Default routes

A default route is the "everything else" entry. It lets a router with a small table send unknown destinations to one upstream device.

### Key ideas
- An IPv4 default route is the static route `0.0.0.0/0`. An IPv6 default route is `::/0`.
- It has the shortest possible prefix, so longest prefix match uses it only when nothing more specific matches.
- A **stub network** has one way out. A branch with one link to headquarters or the internet needs just its connected networks plus one default route.
- Internet edge routers usually point a default route at the ISP. The ISP does not give you a table of every internet prefix unless you ask for a full BGP feed (Module 28).

### In practice
- Send everything unknown to the ISP router:

```
R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
R1# show ip route
Gateway of last resort is 203.0.113.1 to network 0.0.0.0
S*    0.0.0.0/0 [1/0] via 203.0.113.1
```

- IPv6:

```
R1(config)# ipv6 route ::/0 2001:db8:ffff::1
```

- On a Windows or Linux host the default gateway is the host's own default route: `route print` or `ip route show default`.

### Common mistakes
- Setting a default route on both ends of a link so that packets for an unknown network bounce between the two routers until the TTL runs out.
- Forgetting that the default route does not replace routes to internal networks. A branch still needs a route for headquarters if it is not reached through the same upstream.
- Reading the `*` in `S*` as an error. It marks the candidate default route.

### Key terms
- **Default route**: the route of last resort, 0.0.0.0/0 or ::/0.
- **Gateway of last resort**: the next hop of the chosen default route.
- **Stub network**: a network with a single exit path.

## Lesson 3: Floating static routes for backup

A floating static route sits in the configuration but not in the routing table until the better route disappears.

### Key ideas
- A floating static route is a static route with an **administrative distance higher** than the route it backs up. Routers keep only the lowest-AD route per prefix, so the floating route stays hidden.
- To back up a primary static default route (AD 1), give the backup an AD such as 250. To back up an OSPF route (AD 110), choose a value above 110, such as 130.
- If the primary link's interface goes down, the primary route is removed and the floating route is installed. When the primary returns, the floating route disappears again.
- An interface going down is not the only failure. If the link stays up but the far router fails, the static route stays installed and traffic is lost. Link failure detection and tracking cover this.
- On Cisco routers, **IP SLA** can probe an address and a **track** object can tie a static route to the result, so the route is removed when the probe fails.

### In practice
- Primary default route over the main ISP, backup over a second link:

```
R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
R1(config)# ip route 0.0.0.0 0.0.0.0 198.51.100.1 250
R1# show ip route static
S*    0.0.0.0/0 [1/0] via 203.0.113.1
```

- Only the primary route appears. After the primary interface fails, the same command shows the route through 198.51.100.1 with `[250/0]`.
- Tie the primary route to a reachability probe so a dead next hop also triggers failover:

```
R1(config)# ip sla 1
R1(config-ip-sla)# icmp-echo 203.0.113.1
R1(config-ip-sla-echo)# frequency 10
R1(config)# ip sla schedule 1 life forever start-time now
R1(config)# track 1 ip sla 1 reachability
R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1 track 1
```

### Common mistakes
- Giving the backup the same AD as the primary, so both are installed and traffic is shared instead of reserved for failure.
- Setting a backup AD lower than a dynamic protocol you meant it to back up, so the static route wins all the time.
- Testing failover by unplugging only the local cable. Also test the case where the remote device fails and the local interface stays up.
- Forgetting the return path. The remote side needs its own backup route too.

### Key terms
- **Floating static route**: a static route with a raised AD that acts as a backup.
- **IP SLA**: a Cisco feature that sends probes to measure reachability and performance.
- **Track object**: a tracked state, such as probe success, that a static route can depend on.

## Lesson 4: Summary static routes

A summary route replaces several specific routes with one shorter prefix. It keeps tables small and configuration short.

### Key ideas
- **Route summarization** (also called aggregation) uses a shorter mask to cover a block of contiguous networks. Four /24 networks starting at 10.2.0.0 are covered by 10.2.0.0/22.
- The summary must cover exactly the networks you want, which means the block must start on the right boundary. Check it with binary or the subnetting skills from Module 6.
- Longest prefix match still wins. If a more specific route exists elsewhere, it is used for its own prefix, and the summary handles the rest.
- A summary can include addresses that do not exist yet. Traffic to those addresses follows the summary and may loop or be dropped at the far router, so many designs add a **null route** for the summary on the router that owns it.
- A null route sends matching packets to the special `Null0` interface, which silently discards them. It acts as a safe sink for unused space.

### In practice
- Instead of four routes to 10.2.0.0/24 through 10.2.3.0/24:

```
R1(config)# ip route 10.2.0.0 255.255.252.0 10.1.1.2
```

- On the router at the other end that owns the block, a discard route for the summary:

```
R2(config)# ip route 10.2.0.0 255.255.252.0 Null0
```

- A more specific connected network, such as 10.2.1.0/24 on R2, still wins locally. The null route catches only addresses with no more specific match.
- Check what a summary covers: 255.255.252.0 is a /22, so the third octet increments in blocks of 4 (0 to 3).

### Common mistakes
- Summarizing a block that includes networks that live somewhere else, which pulls their traffic to the wrong router.
- Using a mask that does not fall on a block boundary, such as 10.2.1.0/22, which the router rejects or interprets as a different network.
- Leaving out the null route and creating a routing loop for unused addresses.

### Key terms
- **Route summarization**: advertising or configuring one prefix that covers many.
- **Null route**: a route to `Null0` that discards matching traffic.
- **Contiguous**: addresses that form one unbroken block, with no gaps.

## Lesson 5: Troubleshoot static routing

Most static routing faults are one of a small set: no route, wrong route, no return route, or a route that is not installed.

### Key ideas
- Work in order: confirm Layer 1 and 2, confirm the interface and its IP, check the routing table, then test reachability hop by hop.
- A route in the configuration but not in the table means its next hop is not reachable or its interface is down. A route in both means the router believes it can use it.
- Always test the reverse path. A ping that fails is as often a missing return route as a missing forward one.
- A more specific route, or one with a lower AD, from another source can override your static route. The table shows what actually won.
- Suspect the next hop when the route is installed but traffic still fails: the neighbour may be down or may have no route onward.

### In practice
- Check what is configured and what is installed:

```
R1# show running-config | include ip route
R1# show ip route static
R1# show ip route 10.2.5.9
```

- Confirm the next hop and interface are up:

```
R1# show ip interface brief
R1# ping 10.1.1.2
```

- Test the path and see where it stops:

```
R1# traceroute 10.2.5.9
R1# ping 10.2.5.9 source GigabitEthernet0/1
```

- The `source` option makes the probe come from the LAN address, which shows whether the far side has a route back to the LAN.
- On the far router, run `show ip route 10.1.2.5` for the client's address to confirm the return route exists.

### Common mistakes
- Testing only from the router. A router's own ping uses the exit interface address, which may be routed even when the LAN is not.
- Fixing one end and not checking the other.
- Leaving a stale static route after a network change, so traffic follows an old next hop.
- Assuming "the route is configured" means "the route is used". Always read the table.

### Key terms
- **Return route**: the route the destination needs to send replies back.
- **Extended ping**: a ping that lets you choose the source address, size and count.
- **Next-hop reachability**: whether the router can reach the next hop address.

## Lesson 6: Static routes with IP SLA tracking

A floating static route only takes over when the primary interface goes down. If the link stays up but the provider path beyond it is broken, the router keeps sending traffic into a black hole. Tracking fixes this by tying the route to a real reachability test.

### Key ideas
- A route whose next hop is on a connected interface stays in the table as long as the interface is up. The router does not know whether the next hop or anything beyond it works.
- **IP SLA** is a Cisco IOS feature that sends regular probes, such as ICMP echoes, to a target and records success or failure.
- A **track object** watches an IP SLA operation. It is **up** when the probe works and **down** when it fails.
- A static route with the `track` keyword is installed only while its track object is up. When the probe fails, the route is removed and the floating backup route, with its higher administrative distance, is used.
- Probe a target that proves the path you care about, such as the provider's gateway or a reliable address beyond it, not just the router's own interface.
- When the probe succeeds again, the primary route returns and traffic moves back, because it has the lower administrative distance.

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

- The probe runs every 10 seconds. The backup route has an administrative distance of 250, so it is used only when the tracked route disappears.
- Check the pieces separately:

```
show ip sla statistics 10
show track 10
show ip route 0.0.0.0
```

- If you want to avoid flapping on a single lost probe, add a delay to the track object, for example `delay down 30 up 60`.
- Remember return traffic: the provider or remote side still needs to know the traffic can come back through the backup.

### Common mistakes
- Tracking an address on the directly connected link only, which proves nothing beyond the provider's equipment.
- Forgetting `ip sla schedule`, so the probe never runs and the track stays down.
- Configuring `track` on the backup route instead of the primary.
- Setting the probe too aggressively, so a brief loss causes flapping.
- Forgetting to test by breaking the path and reading the route table.

### Key terms
- **IP SLA**: a feature that sends probes to measure reachability and performance.
- **Track object**: an up or down state derived from an IP SLA result or an interface.
- **Tracked static route**: a route installed only while its track object is up.
- **Black hole**: a path that accepts traffic but delivers it nowhere.
- **Flapping**: a route or state that repeatedly changes between up and down.
