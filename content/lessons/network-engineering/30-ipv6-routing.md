# Module 30: IPv6 Routing

IPv6 hosts can talk inside their own site long before the sites can talk to each other. The reason is almost always the same: the routers forward IPv4 but nobody told them to forward IPv6. IPv6 routing works like IPv4 routing (a table of prefixes, longest match wins, a next hop for each), but it has its own routing table, its own commands and its own version of OSPF. This module covers reading the IPv6 routing table, static routes, OSPFv3, running both address families together, and troubleshooting. Examples use Cisco IOS and IOS XE with documentation addresses from `2001:db8::/32`.

## Lesson 1: IPv6 routing tables

A router keeps a separate routing table for each address family. Nothing in the IPv4 table helps an IPv6 packet, and the reverse is also true.

### Key ideas
- **IPv6 forwarding is off by default on a Cisco router.** The command `ipv6 unicast-routing` turns it on. Without it the router still has IPv6 addresses on its interfaces, but it does not forward IPv6 packets between them and does not send router advertisements (RAs).
- The lookup rule is the same as in IPv4: the **longest matching prefix** wins. `2001:db8:2:10::/64` beats `2001:db8:2::/48`, which beats `::/0`.
- The IPv6 **default route** is `::/0`.
- Every IPv6 interface with an address gets two entries: a **connected** route for the prefix (code `C`) and a **local** route for the router's own address as a `/128` (code `L`).
- Routers use **link-local addresses** (`fe80::/10`) as next hops. A link-local address is only unique on one link, so the route must also say which interface to use.
- Routers send RAs once forwarding is on. Hosts use the RA's source link-local address as their default gateway, so a host's gateway is often an `fe80::` address, not a global one.
- The administrative distances are the same as IPv4: connected 0, static 1, OSPF 110.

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

Useful checks:

```text
R1# show ipv6 interface brief
R1# show ipv6 route 2001:db8:2:10::25
R1# show ipv6 neighbors
```

`show ipv6 neighbors` is the IPv6 equivalent of the ARP table. It lists the neighbors learned by Neighbor Discovery.

### Common mistakes
- Configuring IPv6 addresses and forgetting `ipv6 unicast-routing`.
- Reading the IPv4 table to diagnose an IPv6 problem.
- Expecting a link-local next hop to work without naming the outgoing interface.
- Assuming IPv6 needs no default route because "the hosts get one automatically". The RA only gives the host a route to its router, not the router a route to the rest of the network.

### Key terms
- **`ipv6 unicast-routing`**: the global command that enables IPv6 forwarding on a Cisco router.
- **Link-local address**: an `fe80::/10` address valid on one link only; used for neighbor discovery and next hops.
- **`::/0`**: the IPv6 default route.
- **Neighbor Discovery (ND)**: the ICMPv6 mechanism that replaces ARP and also carries router advertisements.

## Lesson 2: IPv6 static routes

Static IPv6 routes are written by hand, just like IPv4 static routes. They suit small sites, stub networks and backup paths.

### Key ideas
- The syntax is `ipv6 route <prefix>/<length> <next hop or interface> [distance]`.
- There are three forms:
  - **Interface only**, for point-to-point links: `ipv6 route 2001:db8:2::/48 Serial0/0/0`.
  - **Global next hop**: `ipv6 route 2001:db8:2::/48 2001:db8:12::2`. The router looks up the next hop in its table (a recursive lookup).
  - **Link-local next hop with interface**: `ipv6 route 2001:db8:2::/48 GigabitEthernet0/1 fe80::2`. The interface is required because the same `fe80::2` could exist on every link.
- A **default route** is `ipv6 route ::/0 <next hop>`.
- A **floating static route** is a backup: give it a higher administrative distance than the primary route, for example `200` against OSPF's `110`. It stays out of the table until the primary route disappears.
- A static route only sends traffic one way. The other site needs a route back to your prefix, or replies never arrive.

### In practice
Site A (R1) reaches Site B (`2001:db8:2::/48`) across a link where R2's address is `2001:db8:12::2`:

```text
R1(config)# ipv6 route 2001:db8:2::/48 2001:db8:12::2
R1(config)# ipv6 route ::/0 2001:db8:13::2 200
R1# show ipv6 route static
S   2001:db8:2::/48 [1/0]
     via 2001:db8:12::2
```

The second command is a floating default route through a backup link; it stays out of the table while a better route to `::/0` exists. On R2, add the return route:

```text
R2(config)# ipv6 route 2001:db8:1::/48 2001:db8:12::1
```

Test with a source address from the right subnet:

```text
R1# ping 2001:db8:2:10::25 source GigabitEthernet0/0
```

### Common mistakes
- Using a link-local next hop without an interface; IOS rejects the command or asks for the interface.
- Pointing the route at an interface on a multi-access link such as Ethernet without a next hop. The router then tries Neighbor Discovery for every destination.
- Forgetting the return route.
- Setting a floating route's distance below the primary route's distance, so the backup is always used.

### Key terms
- **Recursive static route**: a route whose next hop must itself be resolved through the routing table.
- **Floating static route**: a static route with a high administrative distance, used only as a backup.
- **Administrative distance**: the trust ranking used when two sources offer a route to the same prefix.

## Lesson 3: OSPFv3

OSPFv3 is the version of OSPF for IPv6, defined in RFC 5340. It keeps the ideas you know from OSPFv2 (areas, link-state database, SPF, cost, DR and BDR) but changes how it is configured and how it talks.

### Key ideas
- **It runs per link, not per subnet.** OSPFv3 neighbors form over the link-local address, so two routers can become neighbors even if they have no global prefix in common.
- **You enable it on the interface**, not with `network` statements.
- **The router ID is still a 32-bit number** written like an IPv4 address. If the router has no IPv4 address configured, you must set one by hand with `router-id`, or the process will not start.
- OSPFv3 sends hellos to the multicast groups `FF02::5` (all OSPF routers) and `FF02::6` (DR and BDR). It uses IP protocol number 89, as OSPFv2 does.
- Defaults match OSPFv2: hello 10 seconds and dead 40 seconds on broadcast links, cost from interface bandwidth, administrative distance 110. Hello, dead, area and network type must still match between neighbors.
- OSPFv3 has new LSA types for prefixes: the **Link LSA** (type 8) and the **Intra-Area-Prefix LSA** (type 9).
- Authentication uses IPsec rather than a field in the OSPF header (RFC 4552).
- Modern IOS and IOS XE configure OSPFv3 with **address families**, which can carry IPv6 and IPv4 in one process (RFC 5838). The older syntax is `ipv6 router ospf` with `ipv6 ospf 1 area 0` on each interface.

### In practice
Address-family configuration on R1:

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

The user-facing LAN (`Gi0/0`) is passive: its prefix is advertised, but no hellos are sent. Verify:

```text
R1# show ospfv3 neighbor
R1# show ospfv3 interface brief
R1# show ipv6 route ospf
O   2001:db8:2:10::/64 [110/2]
     via FE80::2, GigabitEthernet0/1
```

Older images use `show ipv6 ospf neighbor` and `show ipv6 ospf interface brief`. The next hop shown for OSPF routes is the neighbor's link-local address.

### Common mistakes
- Forgetting the router ID on a router with no IPv4 address, so the process stays down.
- Looking for a `network` command. It does not exist in OSPFv3.
- Enabling OSPFv3 on the interface but not enabling `ipv6 unicast-routing`.
- Mixing old and new syntax for the same process.
- Expecting OSPFv2 to carry IPv6 routes. OSPFv2 is IPv4 only.

### Key terms
- **OSPFv3**: the OSPF version for IPv6 (RFC 5340), enabled per interface.
- **Router ID**: the 32-bit identifier of an OSPF router, set manually if no IPv4 address exists.
- **`FF02::5` and `FF02::6`**: the link-local multicast groups for all OSPF routers and for DR and BDR.
- **Address family**: an OSPFv3 configuration block for IPv6 or IPv4 routes.

## Lesson 4: Dual-stack routing

Most networks run IPv4 and IPv6 at the same time, called **dual stack**. Every host and router has addresses for both, and each stack has its own routes.

### Key ideas
- Dual stack means two parallel networks on the same cables. Each has its own addresses, routing table, routing protocol state and firewall rules.
- **Two ways to route both:**
  - Run **OSPFv2 for IPv4 and OSPFv3 for IPv6** side by side, as two independent processes.
  - Run **OSPFv3 with both address families**, one process for both stacks, as long as every device supports it.
- A problem in one stack does not have to appear in the other. "The website works but the IPv6 ping fails" is a normal dual-stack fault.
- Hosts that have both an `AAAA` and an `A` record for a name usually prefer IPv6 (RFC 6724 and the "Happy Eyeballs" method in RFC 8305, which falls back to IPv4 when IPv6 is slow). A broken IPv6 path can therefore make a service feel slow instead of down.
- Firewall and ACL rules need an IPv6 version too. An IPv4 rule does nothing for IPv6 traffic.
- Allow ICMPv6 that IPv6 needs to work, such as Neighbor Discovery and "Packet Too Big". Blocking all ICMPv6 breaks IPv6.

### In practice
Add IPv4 to the same OSPFv3 process:

```text
R1(config)# router ospfv3 1
R1(config-router)# address-family ipv4 unicast
R1(config-router-af)# exit-address-family
R1(config)# interface GigabitEthernet0/1
R1(config-if)# ip address 10.0.12.1 255.255.255.252
R1(config-if)# ospfv3 1 ipv4 area 0
```

Check both stacks from a Windows host and a Linux host:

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

`show ip route` and `show ipv6 route` on the router tell you which stack has the problem.

### Common mistakes
- Testing only IPv4 and calling the site healthy.
- Adding a firewall rule for IPv4 and leaving IPv6 wide open or fully blocked.
- Blocking all ICMPv6 "for security" and breaking address resolution and path MTU discovery.
- Changing the IPv4 design and forgetting the IPv6 one, so the two drift apart.

### Key terms
- **Dual stack**: running IPv4 and IPv6 together on the same devices and links.
- **AAAA record**: the DNS record that maps a name to an IPv6 address.
- **Happy Eyeballs**: the client method that tries IPv6 and IPv4 and uses whichever answers first.
- **ICMPv6**: the control protocol IPv6 relies on for Neighbor Discovery and error messages.

## Lesson 5: Troubleshoot IPv6 routing

Troubleshoot IPv6 the same way as IPv4: start at the host, then follow the path hop by hop. Test the layers in order: addresses, local gateway, remote prefix.

### Key ideas
- **Step 1, the host.** Does it have a global address and a default gateway? Can it ping its gateway's link-local address?
- **Step 2, the router interfaces.** Are they up, with the right prefix? `show ipv6 interface brief` shows both.
- **Step 3, the routing table.** Is there a route for the destination, and is it the one you expect? `show ipv6 route <address>`.
- **Step 4, the return path.** Does the far router have a route back to the source prefix? A missing return route looks exactly like a missing forward route: the ping times out.
- **Step 5, the protocol.** If OSPFv3 should supply the route, check neighbors with `show ospfv3 neighbor`.
- Typical OSPFv3 failures: the process has no router ID, the interface is not enabled in the process, hello or dead timers differ, the area does not match, the network types differ, or the MTU differs and the neighbor sticks in `EXSTART`.
- Typical static route failures: link-local next hop without an interface, wrong prefix length, and no return route.
- An ACL or firewall that blocks ICMPv6 can break neighbor discovery. The symptom is no neighbor entry in `show ipv6 neighbors` or a state of `INCMP`.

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
- The ping to the neighbor fails: the problem is on the link (address, VLAN, cable, ACL).
- The ping works but there is no route to the destination: add a static route or fix OSPFv3.
- The route exists, the trace stops at a hop: that device is missing the next route or its return route.
- The route exists and the trace reaches the far router, but replies are lost: check the return route.

From a Linux host:

```bash
ip -6 addr show
ip -6 route show
ping -6 -c 3 fe80::1%eth0
```

The `%eth0` is needed because a link-local address is only meaningful with an interface.

### Common mistakes
- Changing several things at once, so you cannot tell which change helped.
- Assuming that OSPFv3 problems are the same as OSPFv2 problems. Check `ipv6 unicast-routing`, the router ID and the per-interface enable command first.
- Trusting a ping from the router's default source address; use `source` to test the real path.
- Ignoring the host and testing only the routers.

### Key terms
- **Return route**: the route the far end needs to send replies back to the source prefix.
- **`EXSTART`**: an OSPF neighbor state where a database exchange cannot begin, often from an MTU mismatch.
- **`INCMP`**: an incomplete neighbor cache entry, where Neighbor Discovery got no answer.
- **`traceroute`**: the tool that lists each router on the path, using hop limit expiry in IPv6.
