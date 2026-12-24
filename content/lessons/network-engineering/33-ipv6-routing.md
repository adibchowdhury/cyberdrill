# Module 33: IPv6 Routing

IPv6 hosts can talk inside their own site long before the sites can talk to each other. The reason is almost always the same: the routers forward IPv4 but nobody told them to forward IPv6. IPv6 routing works like IPv4 routing (a table of prefixes, longest match wins, a next hop for each), but it has its own routing table, its own commands and its own version of OSPF. This module covers reading the IPv6 routing table, static routes, OSPFv3, running both address families together, and troubleshooting. Examples use Cisco IOS and IOS XE with documentation addresses from `2001:db8::/32`.

## Lesson 1: IPv6 routing tables

You have just configured IPv6 addresses on two routers in a company network, a head office and a branch. Each router can ping its own interfaces, and the PCs in each office get addresses automatically, yet a PC at the branch cannot reach a server at head office. Nothing is broken in the cables. The routers simply have not been told to carry IPv6 traffic between networks, and they do not know where the other office's prefixes are. In this lesson you will learn what is in an IPv6 routing table, how the router uses it, and the one command that most often explains why nothing is forwarded.

### Two address families, two tables

A router keeps a separate routing table for each address family. The IPv4 table lists IPv4 prefixes and the IPv6 table lists IPv6 prefixes, and neither helps with the other's packets. An IPv6 packet is looked up only in the IPv6 table. This matters for troubleshooting: if an IPv6 ping fails, reading the IPv4 table tells you nothing. On the router you use `show ip route` for IPv4 and `show ipv6 route` for IPv6. The same split applies to ping, traceroute and the neighbor tables, so name the address family whenever you report a result.

### Forwarding is switched off until you turn it on

On a Cisco router, IPv6 **forwarding** is off by default. The router can have IPv6 addresses on its interfaces and can ping them, but it does not pass IPv6 packets from one interface to another. The global command `ipv6 unicast-routing` turns forwarding on. It also makes the router send **router advertisements** (RAs), the small messages with which a router tells the hosts on a link which prefix to use and that it can act as their gateway. Without the command, hosts on the LAN get no RAs and cannot configure addresses automatically. This single missing line is the most common reason a new IPv6 network does not work.

### How the lookup works

The rule is the same as for IPv4: the **longest matching prefix** wins. Imagine a router holds three routes: `2001:db8:2::/48`, `2001:db8:2:10::/64` and `::/0`. A packet for `2001:db8:2:10::25` matches all three, since every route covers it, but the /64 is the most specific, so the router uses that route. A packet for `2001:db8:2:99::5` matches the /48 and `::/0` only, so it uses the /48. A packet for an address outside the company matches only `::/0`. That last route is the IPv6 **default route**, the entry of last resort, and it is written `::/0`, the IPv6 form of IPv4's `0.0.0.0/0`.

### What a router puts in the table by itself

When you give an interface an IPv6 address and bring it up, the router adds two entries without being asked. The first is a **connected** route, shown with the code `C`, for the whole prefix of the interface: it says the prefix is directly reachable on that link. The second is a **local** route, code `L`, for the router's own address as a `/128`, which means "this exact address belongs to me, so deliver packets for it to my own software". Every IPv6 address you configure therefore adds a pair, and a router with many interfaces has a table that is half local routes. This differs from older IPv4 output, where local routes were not shown.

### Link-local next hops

Every IPv6 interface also has a **link-local address**, in the range `fe80::/10`. It is valid only on the one link where it is configured, so the same `fe80::1` can exist on every link of the same router. Routers use link-local addresses for conversations with direct neighbors, and as next hops in routes learned from routing protocols. Because the same address can exist on several links, a route that uses a link-local next hop must also say which interface to use.

Hosts use the same idea. An RA is always sent from the router's link-local address, and a host takes that source as its default gateway. When you look at a host's configuration and see a gateway beginning with `fe80::`, that is normal, and not a mistake.

### What the host's gateway does not give the router

A host that receives an RA now knows where to send packets for other networks, but the router still has to know where to forward them. The RA gives the host a route to its router. It does not give the router a route to the rest of the network. Each router needs its own routes for every prefix beyond its directly connected ones, from static routes or a routing protocol. The distances used to rank sources are the same as in IPv4: connected 0, static 1, OSPF 110.

### In practice

Enable forwarding and look at the table:

```text
R1(config)# ipv6 unicast-routing
R1(config)# interface GigabitEthernet0/0
R1(config-if)# ipv6 address 2001:db8:1:10::1/64
R1(config-if)# no shutdown
R1# show ipv6 route
C   2001:db8:1:10::/64 [0/0]
     via GigabitEthernet0/0, directly connected
L   2001:db8:1:10::1/128 [0/0]
     via GigabitEthernet0/0, receive
```

The `C` line is the connected prefix and the `L` line is the router's own address. The numbers in brackets are the administrative distance and the metric. Useful checks:

```text
R1# show ipv6 interface brief
R1# show ipv6 route 2001:db8:2:10::25
R1# show ipv6 neighbors
```

`show ipv6 interface brief` lists each interface with its link-local and global addresses and its state. `show ipv6 route` with an address shows which route a packet to that address would use. `show ipv6 neighbors` is the IPv6 equivalent of the ARP table: it lists the neighbors the router has learned through Neighbor Discovery, with their MAC addresses.

### Common mistakes

- Configuring IPv6 addresses and forgetting `ipv6 unicast-routing`.
- Reading the IPv4 table to diagnose an IPv6 problem.
- Expecting a link-local next hop to work without naming the outgoing interface.
- Assuming IPv6 needs no default route because "the hosts get one automatically". The RA only gives the host a route to its router, not the router a route to the rest of the network.

### Key ideas

- Each address family has its own routing table and commands.
- IPv6 forwarding is off until `ipv6 unicast-routing` is entered, and the same command starts router advertisements.
- The longest matching prefix wins, and the IPv6 default route is `::/0`.
- Each address creates a connected route and a `/128` local route.
- Link-local addresses are the next hops between neighbors, so routes using them name an interface.

### Key terms

- **`ipv6 unicast-routing`**: the global command that enables IPv6 forwarding on a Cisco router.
- **Link-local address**: an `fe80::/10` address valid on one link only; used for neighbor discovery and next hops.
- **`::/0`**: the IPv6 default route.
- **Router advertisement (RA)**: a message a router sends so hosts can configure an address and find their gateway.
- **Neighbor Discovery (ND)**: the ICMPv6 mechanism that replaces ARP and also carries router advertisements.

## Lesson 2: IPv6 static routes

The head office and the branch from lesson 1 now both have forwarding enabled, but the head office router does not yet know that the branch prefix `2001:db8:2::/48` is reached through the branch router. A **static route** is the simplest fix: you write the route into the router by hand. Static routes suit small sites, stub networks that have only one way out, and backup paths. By the end of this lesson you will be able to write all three forms of IPv6 static route, add a floating backup and avoid the mistake that leaves a route working in one direction only.

### The command and its three forms

The syntax is `ipv6 route <prefix>/<length> <next hop or interface> [distance]`. What you put after the prefix decides how the router resolves it, and there are three forms.

The first names only an **interface**, for example `ipv6 route 2001:db8:2::/48 Serial0/0/0`. It suits a point-to-point link, where there is only one device at the other end, so the router needs nothing else.

The second names a **global next hop**, the address of the neighbor on the way: `ipv6 route 2001:db8:2::/48 2001:db8:12::2`. This is a **recursive** route. The router must look up `2001:db8:12::2` in its own table to find which interface leads there, and then send the packet that way. It works on any kind of link and is the form you will use most.

The third uses a **link-local next hop together with the interface**: `ipv6 route 2001:db8:2::/48 GigabitEthernet0/1 fe80::2`. The interface is required because `fe80::2` could exist on every link of the router, so the address alone does not say where to send the packet. IOS refuses the command without it.

### Pointing at an interface on Ethernet

Be careful with the first form on an Ethernet link, where many devices share the segment. If you name only the interface, the router treats every destination as directly attached to that link and must run Neighbor Discovery for every single destination address it forwards to. That is slow and fills the neighbor table. On Ethernet, always name a next hop. The only exception is a link where the other end is the only possible neighbor, and even there a next hop costs nothing and avoids surprises when someone later adds a device to the segment. Interface-only routes make most sense on serial or tunnel links, which have exactly one peer.

### Default routes

A **default route** sends everything not matched by a more specific route to one place. It is written `ipv6 route ::/0 <next hop>`. A branch with a single uplink is the classic user: it needs a default route toward head office instead of a long list of prefixes. A stub site has nothing else to decide, so one default route is enough. A default route also carries a risk: it sends traffic for any unknown destination to the next hop, including mistyped addresses and traffic that should have been dropped locally, so on a router with several exits you should prefer specific routes and keep the default for the real last resort.

### Choosing a prefix length

A static route can name a whole site, as the /48 in the example, or a single LAN, such as a /64. Use the shortest prefix that is still correct. One /48 route replaces dozens of /64 routes and survives the branch adding another VLAN. But a route that is broader than the truth is dangerous. If the branch really owns only two /64 networks, a /48 route attracts traffic for the other addresses in the /48, which then goes to the branch and is dropped. Match the route to how the addresses are really allocated.

### Floating static routes for backup

A **floating static route** is a backup that stays hidden until it is needed. You give it a higher administrative distance than the route you want to prefer. A static route has distance 1 by default, and OSPF has 110. If the primary route comes from OSPF, give the backup a distance of 200: while OSPF's route is present, the router compares 110 against 200 and picks OSPF, and the floating route sits unused. If OSPF's route disappears, the floating route is the best remaining and enters the table. If you set the backup's distance lower than the primary's by mistake, the backup becomes the best route and is used all the time.

### Routes work in one direction

A static route only controls where your router sends packets. For a conversation to work, the far router also needs a route back to your prefix, because replies are packets too. A forgotten return route looks exactly like a forgotten forward route: the ping simply times out. When you add a static route on one router, ask immediately which route the other side needs. In the example, the head office router needs a route to the branch's /48, and the branch router needs a route to head office's /48 or a default route that covers it. Write both commands in your change plan before you start, and test from both ends once they are in.

### In practice

Site A (R1) reaches Site B (`2001:db8:2::/48`) across a link where R2's address is `2001:db8:12::2`. A floating default route uses a backup link:

```text
R1(config)# ipv6 route 2001:db8:2::/48 2001:db8:12::2
R1(config)# ipv6 route ::/0 2001:db8:13::2 200
R1# show ipv6 route static
S   2001:db8:2::/48 [1/0]
     via 2001:db8:12::2
S   ::/0 [200/0]
     via 2001:db8:13::2
```

The `S` code means a static route, and `[1/0]` shows its distance and metric. The second command is a default route through the backup link with distance 200. In this small example R1 has no other default route, so it is installed and shown as `[200/0]`. On a router that also learns a default route from OSPF (distance 110), the floating route would be absent from the output until the OSPF route disappeared. On R2, add the return route:

```text
R2(config)# ipv6 route 2001:db8:1::/48 2001:db8:12::1
```

Test with a source address from the right subnet. Without `source`, a router uses the address of the exit interface, which hides return-route problems:

```text
R1# ping 2001:db8:2:10::25 source GigabitEthernet0/0
```

### Common mistakes

- Using a link-local next hop without an interface; IOS rejects the command or asks for the interface.
- Pointing the route at an interface on a multi-access link such as Ethernet without a next hop. The router then tries Neighbor Discovery for every destination.
- Forgetting the return route.
- Setting a floating route's distance below the primary route's distance, so the backup is always used.

### Key ideas

- The command is `ipv6 route prefix/length next-hop-or-interface [distance]`.
- Use an interface for point-to-point links, a global next hop in general, and a link-local next hop only with its interface.
- A default route is `::/0`.
- A floating static route has a higher distance than the primary and appears only when the primary disappears.
- Both ends need routes, or replies are lost.

### Key terms

- **Recursive static route**: a route whose next hop must itself be resolved through the routing table.
- **Floating static route**: a static route with a high administrative distance, used only as a backup.
- **Administrative distance**: the trust ranking used when two sources offer a route to the same prefix.
- **Return route**: the route the far end needs to send replies back to the source prefix.

## Lesson 3: OSPFv3

Static routes are fine for two sites. With twenty, every new prefix means editing every router, and a failed link means nobody reroutes until you notice. A routing protocol solves this, and for IPv6 inside a company the usual choice is **OSPFv3**, the IPv6 version of OSPF, defined in RFC 5340. If you know OSPF from earlier modules, most ideas carry over: areas, a link-state database, shortest path first calculation, cost and designated routers. This lesson explains what changed, so you can configure it without hunting for a `network` command that no longer exists.

### What stays the same

Before the differences, keep in mind that your OSPF knowledge is the biggest asset here. Troubleshooting follows the same order as before: neighbors first, then the database, then the routes. OSPFv3 routers still form **neighbors** by exchanging Hello packets, still flood descriptions of their links (LSAs) so every router in an area builds the same map, and still run the shortest path first algorithm to compute routes. Costs come from interface bandwidth, and the administrative distance is still 110. The default timers are the same as for OSPFv2: Hello every 10 seconds and dead interval of 40 on broadcast links. Hello timers, dead timers, area and network type must still match between neighbors, and a mismatch still keeps them from forming. The router ID is still a 32-bit number written like an IPv4 address.

### What changed

OSPFv3 runs **per link**, not per subnet. In OSPFv2, two routers had to share a subnet to become neighbors. In OSPFv3, neighbors speak to each other using their link-local addresses, so two routers can become neighbors even if they have no global prefix in common. Hellos go to the multicast group `FF02::5` (all OSPF routers) and `FF02::6` (the designated router and its backup), and OSPF travels directly in IPv6 packets as protocol number 89.

You **enable OSPFv3 on the interface**, with an interface command, not with `network` statements. Any prefix configured on an interface that is enabled is advertised, which is why you no longer match addresses with wildcard masks.

Because IPv6 routers do not need IPv4 addresses, the router ID needs care. OSPFv3 still uses a 32-bit ID, and if the router has no IPv4 address to borrow, you must set one by hand with `router-id`, or the process does not start. People choose a value that looks like an IPv4 address, such as 1.1.1.1, and keep a list so no two routers share one.

OSPFv3 also changes how prefixes are described. Router and network LSAs now describe topology only, and addresses move into two new types: the **Link LSA**, flooded on one link, which carries the link-local address and the prefixes on that link, and the **Intra-Area-Prefix LSA**, which carries the prefixes of the router or network for the whole area. You only need to recognise the names when you read database output. Authentication also moved: OSPFv3 has no authentication field inside the OSPF packet. RFC 4552 defines authentication with IPsec headers, configured on the interface instead of as a key in the OSPF process. RFC 7166 later added a second method, an authentication trailer added to the end of each OSPFv3 packet, which is simpler to set up. Which methods you can use depends on the platform and software version, so check before promising either.

### Why per-link operation helps

Think about what the change means in a real network. In OSPFv2, if you renumbered a link or added a second prefix to it, you had to check that the `network` statements still matched, and a mismatched mask silently left the interface out. In OSPFv3, the neighbor relationship does not depend on global prefixes at all. Two routers can form a neighbor relationship over a link that has only link-local addresses, and the prefixes are advertised separately. When you renumber a site, the adjacency stays up while the prefixes change underneath it. This is one reason IPv6 renumbering is less disruptive for the routing protocol than for IPv4.

### Configuring it with address families

Modern IOS and IOS XE configure OSPFv3 with **address families**: a block inside the process for IPv6, and, if you want, another for IPv4, so one process can carry both (RFC 5838). That is the style used below. The older syntax, `ipv6 router ospf 1` with `ipv6 ospf 1 area 0` on each interface, still appears on older routers, and the two should not be mixed for the same process. When you inherit a router, run `show running-config | section ospf` to see which style it uses before you change anything, and keep to it.

### In practice

Address-family configuration on R1, with the LAN interface passive:

```text
R1(config)# router ospfv3 1
R1(config-router)# router-id 1.1.1.1
R1(config-router)# address-family ipv6 unicast
R1(config-router-af)# passive-interface GigabitEthernet0/0
R1(config-router-af)# exit-address-family
R1(config-router)# exit
R1(config)# interface GigabitEthernet0/1
R1(config-if)# ospfv3 1 ipv6 area 0
R1(config)# interface GigabitEthernet0/0
R1(config-if)# ospfv3 1 ipv6 area 0
```

The user-facing LAN (`Gi0/0`) is passive: its prefix is advertised, but no Hellos are sent, so no device there can become a neighbor. Passive interfaces are good practice on every LAN that has users and no other routers, because they also stop a stray device from joining the routing domain. The `ospfv3 1 ipv6 area 0` line on an interface is what enables the process and puts the interface in area 0. Verify:

```text
R1# show ospfv3 neighbor
R1# show ospfv3 interface brief
R1# show ipv6 route ospf
O   2001:db8:2:10::/64 [110/2]
     via FE80::2, GigabitEthernet0/1
```

Cisco documents this interface command with the keywords in two orders: `ospfv3 1 ipv6 area 0` as written here, and `ospfv3 1 area 0 ipv6` in newer guides. Check which one your software release accepts. Older images use `show ipv6 ospf neighbor` and `show ipv6 ospf interface brief`. The next hop for OSPF routes is the neighbor's link-local address, which is why the interface is shown next to it.

### Common mistakes

- Forgetting the router ID on a router with no IPv4 address, so the process stays down.
- Looking for a `network` command. It does not exist in OSPFv3.
- Enabling OSPFv3 on the interface but not enabling `ipv6 unicast-routing`.
- Mixing old and new syntax for the same process.
- Expecting OSPFv2 to carry IPv6 routes. OSPFv2 is IPv4 only.

### Key ideas

- OSPFv3 keeps the OSPF design but runs per link, using link-local addresses.
- It is enabled on interfaces, not with `network` statements.
- The router ID is a 32-bit number set by hand if no IPv4 address exists.
- Hellos use `FF02::5` and `FF02::6`; protocol number 89; authentication uses IPsec or an authentication trailer.
- Address families let one process carry IPv6 and IPv4.

### Key terms

- **OSPFv3**: the OSPF version for IPv6 (RFC 5340), enabled per interface.
- **Router ID**: the 32-bit identifier of an OSPF router, set manually if no IPv4 address exists.
- **`FF02::5` and `FF02::6`**: the link-local multicast groups for all OSPF routers and for DR and BDR.
- **Link LSA, Intra-Area-Prefix LSA**: the OSPFv3 LSAs that carry link-local addresses and prefixes.
- **Address family**: an OSPFv3 configuration block for IPv6 or IPv4 routes.

## Lesson 4: Dual-stack routing

Almost no network switches from IPv4 to IPv6 overnight. A company usually runs both at once, so that old systems keep working while new ones adopt IPv6. This is called **dual stack**: every host and router has addresses for both, and each stack has its own routes. By the end of this lesson you will be able to describe two ways to route both stacks, explain why an IPv6 fault can hide behind a working IPv4 connection, and name the tests and firewall rules that each stack needs.

### Two networks on the same cables

Dual stack means two parallel networks sharing the same cables, switches and routers. Each has its own addresses, its own routing table, its own routing protocol state and its own firewall rules. They do not depend on each other. That independence is the whole point and the whole difficulty: a problem in one stack does not have to appear in the other. "The website opens but the IPv6 ping fails" is a normal dual-stack fault, not a contradiction. The consequence for your work is simple: always test both stacks, and say which one you tested. A ticket that says "the server is down" should be answered with two checks, one for each address family, before anyone changes a configuration.

### Two ways to route both stacks

The first is to run **OSPFv2 for IPv4 and OSPFv3 for IPv6** as two independent processes. Each protocol has its own neighbors, database and settings, so they must each be kept correct. This is the older approach, and it works everywhere.

The second is to run **OSPFv3 with both address families**, a single process whose IPv6 and IPv4 families each carry their own routes. You manage one process, and the neighbors are shared, but every device must support it. Pick one design, document it and use it everywhere. Mixed designs are where drift starts: someone changes the IPv4 timers and forgets the IPv6 ones.

### Planning the move to dual stack

Adding IPv6 to an existing IPv4 network is best done in steps. Give the core links IPv6 addresses and enable forwarding, so the routers can carry both. Run the routing protocol for IPv6 and confirm that every router has the prefixes of every site. Then enable IPv6 on a test VLAN, check that hosts get addresses from router advertisements, and only then roll out to users. At each step, the IPv4 service keeps working, which is why dual stack is safer than a cut-over. Keep an inventory: which VLANs have IPv6, which servers publish `AAAA` records, and which firewalls have IPv6 rules. Gaps in that inventory become outages later.

### Why a broken IPv6 path feels like a slow network

When a client looks up a name, DNS can return an `AAAA` record with an IPv6 address and an `A` record with an IPv4 address. Hosts generally prefer IPv6 when both exist (RFC 6724 describes how they choose). To avoid long delays when the IPv6 path is broken, clients use a method called **Happy Eyeballs** (RFC 8305): they try IPv6 first, and start IPv4 after a short delay if IPv6 has not answered. The user sees a page that loads a fraction of a second late rather than a clear failure. This hides IPv6 faults, so a service can be quietly broken over IPv6 for months. It also explains the complaint "the application is slow for some people", which can be only the ones whose IPv6 path is faulty.

### Security rules have two versions

A firewall rule or access list written for IPv4 does nothing for IPv6 traffic. If you add a rule that blocks a port on IPv4 and forget IPv6, the same service remains open on IPv6. The reverse is also possible: a default-deny rule applied to IPv6 only will cut it off. Review both whenever rules change.

One IPv6 specific rule: do not block all **ICMPv6**. IPv6 depends on it. Neighbor Discovery uses ICMPv6 to find MAC addresses and routers, and "Packet Too Big" messages are how a sender learns the path's maximum packet size. Blocking them for "security" breaks address resolution or makes some connections hang once they send a large packet. Allow what IPv6 needs and filter the rest. A reasonable starting set is Neighbor Discovery messages on the local link, Packet Too Big, and the echo messages that ping uses if you want people to be able to test. RFC 4890 lists the messages to allow, and you should review it before you write a policy.

### In practice

Add IPv4 to the same OSPFv3 process, so one process carries both:

```text
R1(config)# router ospfv3 1
R1(config-router)# address-family ipv4 unicast
R1(config-router-af)# exit-address-family
R1(config)# interface GigabitEthernet0/1
R1(config-if)# ip address 10.0.12.1 255.255.255.252
R1(config-if)# ospfv3 1 ipv4 area 0
```

The interface now runs OSPFv3 for IPv4 as well as IPv6. Test each stack separately from a Windows host and a Linux host:

```powershell
ping -4 app.example.com
ping -6 app.example.com
tracert -6 app.example.com
```

```bash
ping -6 -c 4 2001:db8:2:10::25
traceroute -6 2001:db8:2:10::25
ip -6 route
```

The `-4` and `-6` options force one stack. On the router, `show ip route` and `show ipv6 route` tell you which stack has the problem.

### Common mistakes

- Testing only IPv4 and calling the site healthy.
- Adding a firewall rule for IPv4 and leaving IPv6 wide open or fully blocked.
- Blocking all ICMPv6 "for security" and breaking address resolution and path MTU discovery.
- Changing the IPv4 design and forgetting the IPv6 one, so the two drift apart.

### Key ideas

- Dual stack runs IPv4 and IPv6 side by side, each with its own tables, routing state and rules.
- Route them with two OSPF processes or one OSPFv3 process with two address families.
- Clients prefer IPv6 and fall back to IPv4, so IPv6 faults can look like slowness.
- Firewall rules must exist for both stacks, and ICMPv6 must be allowed where IPv6 needs it.

### Key terms

- **Dual stack**: running IPv4 and IPv6 together on the same devices and links.
- **AAAA record**: the DNS record that maps a name to an IPv6 address.
- **Happy Eyeballs**: the client method that tries IPv6 and IPv4 and uses whichever answers first.
- **ICMPv6**: the control protocol IPv6 relies on for Neighbor Discovery and error messages.

## Lesson 5: Troubleshoot IPv6 routing

A user at the branch reports that the file server at head office cannot be reached over IPv6, though IPv4 works. The fastest way to find the fault is not to guess but to test in a fixed order, from the user outward, and stop at the first layer that fails. This lesson gives you that order for IPv6, the usual causes at each step and how to read the results.

### Start at the host

Check the host first: does it have a global address and a default gateway? On a host, the gateway is usually the router's link-local address, as lesson 1 explained. Can it ping that gateway? If not, the fault is on the local link: the VLAN, the cable, the router interface or a filter. Do not look at routing yet. Only when the host reaches its gateway does the routing deserve attention. Also check that the host has a global address from the right prefix: a host that has only a link-local address did not receive a router advertisement, which points back to `ipv6 unicast-routing` or a blocked ICMPv6 on that link. A ping to a remote address from such a host cannot work, however good the routing is.

### Check the router interfaces, then the table

On the router, confirm that the interfaces are up and have the right prefix with `show ipv6 interface brief`. A wrong prefix length or a mistyped address produces a route that exists but covers the wrong addresses. Then ask the table: `show ipv6 route <address>` for the destination shows which route a packet would use, if any. If there is none, you need a static route or a working routing protocol. If there is one, check it is the one you expect, since a more specific wrong route beats a correct broad one.

### Do not forget the way back

Now check the far router. Does it have a route back to the source prefix? A missing return route looks exactly like a missing forward route: the ping times out and nobody tells you why. When forward looks right, go to the other end and read its table for the source address. Use `show ipv6 route` with the address of the host that is trying to connect, not just the prefix you think it belongs to. If the far router has a route, check also that it points the right way, because a return route that points to the wrong next hop produces the same silent timeout as no route at all.

### Check the protocol if there is one

If OSPFv3 should supply the route, look at its neighbors with `show ospfv3 neighbor`. A missing neighbor has a small list of causes: the process has no router ID, the interface is not enabled in the process, the hello or dead timers differ, the area differs, the network types differ, or the MTU differs. A neighbor stuck in the `EXSTART` state usually means an MTU mismatch, because the routers start exchanging their databases and large packets are lost. Compare the MTU on both ends with `show ipv6 interface` or `show interface`, and make them agree. A neighbor that flaps between states points to unstable links or filtered Hellos instead.

### When Neighbor Discovery fails

IPv6 uses Neighbor Discovery instead of ARP. If a firewall or an access list blocks ICMPv6, a router cannot find the MAC address of the next hop. The sign is a missing entry, or an entry in the `INCMP` (incomplete) state, in `show ipv6 neighbors`. Other states are `REACH` for recently confirmed, `STALE` for not recently confirmed and `DELAY` and `PROBE` while the router checks. A `STALE` entry is normal and harmless. It only means the router has not needed that neighbor lately. A pile of `INCMP` entries for the same prefix often means that destination does not exist, or that a scan or misconfigured host is sending traffic to addresses nobody uses.

When you find something wrong, change one thing and test again. Several changes together hide which one worked, and can add a second fault. Write down what you changed and the result of each test as you go, so that you can undo a change that did not help and so that the next engineer can follow your reasoning. If a fix needs a change on a router you do not own, such as the provider's, give its owner the exact evidence: the failing test, the route you expected and the one you saw.

### In practice

Work from one end to the other:

```text
R1# ping 2001:db8:12::2
R1# show ipv6 interface brief
R1# show ipv6 route 2001:db8:2:10::25
R1# show ospfv3 neighbor
R1# show ipv6 neighbors
R1# traceroute 2001:db8:2:10::25
```

Reading the results:

- The ping to the neighbor fails: the problem is on the link (address, VLAN, cable, access list).
- The ping works but there is no route to the destination: add a static route or fix OSPFv3.
- The route exists, the trace stops at a hop: that device is missing the next route or its return route.
- The route exists and the trace reaches the far router, but replies are lost: check the return route.

From a Linux host:

```bash
ip -6 addr show
ip -6 route show
ping -6 -c 3 fe80::1%eth0
```

The `%eth0` is needed because a link-local address means nothing without an interface.

### Common mistakes

- Changing several things at once, so you cannot tell which change helped.
- Assuming that OSPFv3 problems are the same as OSPFv2 problems. Check `ipv6 unicast-routing`, the router ID and the per-interface enable command first.
- Trusting a ping from the router's default source address; use `source` to test the real path.
- Ignoring the host and testing only the routers.

### Key ideas

- Test in order: host, router interfaces, routing table, return path, protocol.
- A missing return route looks the same as a missing forward route.
- For OSPFv3 check the router ID, interface enablement, timers, area, network type and MTU.
- Blocked ICMPv6 breaks Neighbor Discovery, shown as `INCMP` or no entry.
- Change one thing at a time.

### Key terms

- **Return route**: the route the far end needs to send replies back to the source prefix.
- **`EXSTART`**: an OSPF neighbor state where a database exchange cannot begin, often from an MTU mismatch.
- **`INCMP`**: an incomplete neighbor cache entry, where Neighbor Discovery got no answer.
- **`traceroute`**: the tool that lists each router on the path, using hop limit expiry in IPv6.

## Lesson 6: MP-BGP for IPv6 and the IPv6 internet edge

Inside the company, OSPFv3 carries your IPv6 routes. To reach the rest of the internet over IPv6, you need to exchange routes with an internet provider, and the protocol for that is BGP, which you met in module 28. This lesson shows that BGP carries IPv6 with the same machinery it uses for IPv4, and what you must set up differently at the edge. By the end you will be able to configure a basic IPv6 eBGP session, advertise your own prefix and explain the filters that belong on a real internet link.

### How BGP learned to carry IPv6

The original BGP only carried IPv4 routes. **Multiprotocol BGP** (MP-BGP, defined in RFC 4760) extended it to carry other kinds of route. Each kind belongs to an **address family**, such as IPv4 unicast or IPv6 unicast, and RFC 2545 defines how IPv6 is carried. Everything else you know about BGP still applies: autonomous system numbers, eBGP and iBGP, path attributes, best-path selection and filtering. Only the address family and the next hop differ. If you can configure an IPv4 session, you already know most of what this lesson asks. The new steps are choosing the IPv6 family, activating the neighbor in it and giving the router an ID that does not depend on IPv4.

### The session and the routes are separate

The TCP session between two BGP routers and the routes it carries are independent. A session can run over an IPv4 address or an IPv6 address, and either can carry IPv4 routes, IPv6 routes or both. Many networks run one session per protocol so that a fault in one does not disturb the other. If a session carries IPv6 routes over IPv4 transport, the router must be told which IPv6 next hop to advertise, because the IPv4 session address is not an IPv6 address.

The next hop of an IPv6 route is an IPv6 address. It can be a global address and, when the two routers share a link, also a link-local address, since the neighbor on the same link can reach that too.

### What the provider sends back

Compare the three things a provider may send. A **default route** is smallest: your router needs one route, and everything unknown goes to the provider. It is the right choice for a single-homed company. A **partial table** gives the provider's customers and a default for the rest. The **full table** is every prefix on the internet, well over a hundred thousand IPv6 routes, a number that keeps growing, which needs a router with enough memory. You need it only if you connect to two providers and want to choose the best exit per destination. Ask the provider which you will receive, and size your router for it.

### Router ID and the lack of an IPv4 address

BGP identifies each router with a 32-bit **router ID**, written like an IPv4 address and unique in the network. A router with only IPv6 addresses has no IPv4 address to borrow, so set `bgp router-id` yourself, or BGP does not start. RFC 2545 says the identifier should be derived from an IPv4 address even when the router carries IPv6 routes, so in a real network people give each router a loopback IPv4 address for this purpose and keep it unique. In a lab, any dotted number such as 192.0.2.1 works, provided it is different on every router. If two routers share an ID, their iBGP sessions fail.

### What you advertise and what you accept

At the internet edge you advertise your own prefix. A company usually has either a provider-independent prefix, assigned by a registry so that it can move between providers, or one assigned by its provider. A /48 is the typical size for a site. In return, the provider sends you a default route, a partial table or the full table of the internet, which module 29 compares.

Filtering matters as much as with IPv4. A common convention is to accept no prefix longer than a /48 and to reject **bogons**, prefixes that should never appear on the internet, such as unique local addresses in `fc00::/7`. The documentation prefix `2001:db8::/32` is also a bogon on a real link. This module's labs use it only because it is the prefix reserved for examples.

### Do not block ICMPv6 at the edge

For the reason lesson 4 gave, "Packet Too Big" messages must reach your hosts, or large transfers hang. RFC 4890 gives recommendations for which ICMPv6 messages to allow at a firewall. Neighbor Discovery stays on the local link and should never be forwarded off it, but Packet Too Big, Time Exceeded and Destination Unreachable messages must pass in both directions. A router edge filter that drops all ICMPv6 will make web pages load partly and then hang when a larger packet is sent, which is a confusing symptom, because small tests such as ping work.

### In practice

A basic eBGP session to a provider, carrying IPv6 unicast routes. `192.0.2.1` is the router ID, and `2001:db8:ffff::2` is the provider's address on the link:

```text
R1(config)# ipv6 unicast-routing
R1(config)# router bgp 64500
R1(config-router)# bgp router-id 192.0.2.1
R1(config-router)# no bgp default ipv4-unicast
R1(config-router)# neighbor 2001:db8:ffff::2 remote-as 64501
R1(config-router)# address-family ipv6 unicast
R1(config-router-af)# neighbor 2001:db8:ffff::2 activate
R1(config-router-af)# network 2001:db8:100::/48
```

`no bgp default ipv4-unicast` stops the router enabling the IPv4 family for the neighbor automatically. The `activate` line is what turns on IPv6 for the neighbor. The `network` command advertises a prefix only if that exact prefix already exists in the routing table, and a common way to make an aggregate exist is a static route to `Null0`, which silently drops traffic for any part of the prefix not otherwise reachable:

```text
R1(config)# ipv6 route 2001:db8:100::/48 Null0
```

Verify the session, the routes received and the routes installed:

```text
R1# show bgp ipv6 unicast summary
R1# show bgp ipv6 unicast
R1# show bgp ipv6 unicast neighbors 2001:db8:ffff::2 advertised-routes
R1# show ipv6 route bgp
```

The last column of the summary shows `Idle`, `Active` or `Connect` while the session is down. A number there means it is up and shows how many prefixes arrived. When the session is up but no traffic flows, check the same things as for IPv4: the route is in the table, the return route exists, the next hop is reachable and no access list blocks the path.

### Common mistakes

- Forgetting to `activate` the neighbor under the IPv6 address family. The session may come up, but no IPv6 routes are exchanged.
- Having no IPv4 address and no `bgp router-id`, so BGP never starts.
- Advertising a prefix with `network` that is not in the routing table, so nothing is advertised.
- Filtering all ICMPv6 at the edge and breaking path MTU discovery.
- Accepting prefixes longer than `/48` from a peer, or advertising your own too-long prefixes, and watching them be dropped by providers.

### Key ideas

- MP-BGP lets BGP carry address families other than IPv4 unicast, including IPv6 unicast.
- Session transport and the routes carried are independent.
- IPv6 next hops are IPv6 addresses; a router ID must be set by hand if there is no IPv4 address.
- Neighbors must be activated under the IPv6 family, and `network` needs a matching route.
- Filter long prefixes and bogons, but allow the ICMPv6 that IPv6 needs.

### Key terms

- **MP-BGP**: Multiprotocol BGP, the extension that lets BGP carry address families other than IPv4 unicast.
- **Address family**: a kind of route BGP carries, such as IPv4 unicast or IPv6 unicast.
- **`activate`**: the command that enables a neighbor for an address family.
- **Provider-independent (PI) prefix**: address space assigned to an organization by a registry rather than by a provider, so it can move between providers.
- **Router ID (BGP)**: a 32-bit identifier, written like an IPv4 address, that must be unique on each BGP router.
- **Bogon**: a prefix that should never appear in the public internet routing table.
