# Module 27: BGP Fundamentals

OSPF and the other protocols in earlier modules run inside one organization, where you control every router. The internet is thousands of separately owned networks, and none of them trusts the others to run their routers. The protocol that joins them is the **Border Gateway Protocol (BGP)**. This module explains what BGP is for, what an autonomous system is, how routers form BGP sessions inside and between autonomous systems, how a router picks one path out of several, and how you steer traffic when you connect to two providers. Examples use Cisco IOS and IOS XE syntax with BGP version 4 (RFC 4271). Other vendors use different commands for the same ideas. Addresses and AS numbers are from the ranges reserved for documentation and private use.

## Lesson 1: What BGP is for

An interior routing protocol such as OSPF finds the *shortest* path inside a network you run. Between organizations, the question is different: not "which path is shortest?" but "which paths am I willing to use, and which of my own routes will I tell others about?"

### Key ideas
- BGP is the **exterior gateway protocol** of the internet. It is the only protocol used between providers, and it also carries internet routes to the edge of enterprise networks.
- Interior protocols (OSPF, EIGRP, IS-IS) run inside an organization and choose paths by cost. BGP runs *between* organizations and chooses paths by **policy**: who is a customer, who is a provider, which link is cheaper or faster.
- BGP is a **path vector** protocol. Each route carries the list of networks it has passed through, and the router chooses among those routes using rules and attributes, not a single metric.
- BGP sessions run over **TCP port 179**. Neighbors are configured by hand: there is no automatic discovery like OSPF's hello messages. That is deliberate, because you decide who you exchange routes with.
- BGP is built for scale and stability, not speed. It sends incremental updates, and it converges more slowly than an interior protocol. The global IPv4 routing table holds on the order of a million prefixes.
- Two common reasons a company needs BGP:
  - **Multihoming**: connecting to two or more providers for redundancy, and controlling which is preferred.
  - Running its own address space and AS number, such as a large enterprise, a data centre or a hosting company.
- Many networks do **not** need BGP. A branch with a single provider normally uses a default route (Module 23). BGP adds work and risk, so use it when you have a reason.

### In practice
- A minimal view of where BGP sits: your edge router speaks OSPF toward the inside and BGP toward the provider.

```text
Inside network  <-- OSPF -->  Edge router  <-- BGP -->  Provider
```

- Check whether BGP is running and what it has learned:

```text
Edge# show ip bgp summary
Edge# show ip route bgp
```

- BGP routes show with a `B` in the routing table.

### Common mistakes
- Using BGP when a default route to a single provider would do.
- Expecting BGP to find the "fastest" path. It picks the path your policy and its rules prefer, which is often not the lowest latency.
- Assuming neighbors are found automatically. Both sides must be configured.
- Treating BGP as an interior protocol. Redistributing the full internet table into OSPF overwhelms most routers.

### Key terms
- **BGP**: the protocol used to exchange routes between autonomous systems.
- **Path vector**: a routing method where each route carries the list of networks it has crossed.
- **Multihoming**: connecting one network to two or more providers.
- **Prefix**: a network address and length, such as `203.0.113.0/24`.

## Lesson 2: Autonomous systems

BGP does not think in routers. It thinks in **autonomous systems**: a group of networks under one administration that presents one routing policy to the outside.

### Key ideas
- An **autonomous system (AS)** is identified by an **autonomous system number (ASN)**. Public ASNs are assigned by the regional internet registries (such as ARIN, RIPE NCC and APNIC) under IANA.
- ASNs were 16 bits (1 to 65535) and are now 32 bits (RFC 6793). They are written as plain numbers, for example `64496`.
- Some ranges are reserved:
  - **Private ASNs**: 64512 to 65534 (16-bit) and 4200000000 to 4294967294 (32-bit), set aside by RFC 6996. They are used inside an organization or between a customer and provider. They must not appear in the public internet table.
  - **Documentation ASNs**: 64496 to 64511 (RFC 5398), used in examples like this module.
- An AS usually owns **provider-independent** address space and announces it. Addresses assigned by a provider belong to the provider, and normally go away if you leave.
- Each prefix that BGP carries has an **AS_PATH**: the list of ASNs the announcement has crossed. A router that sees its *own* ASN in the path discards the route. This is how BGP prevents loops.
- Types of relationship: a **customer** pays a **provider** for transit; **peers** exchange only each other's and their customers' routes, usually at no cost. These agreements, not technical metrics, shape the routes you see.

### In practice
- Scenario used in this module: your company is AS 65001 (private, for the lab) with the prefix `203.0.113.0/24`. It connects to ISP A (AS 64496) and ISP B (AS 64497).

```text
              AS 64496 (ISP A)
             /
AS 65001 ---
 203.0.113.0/24 \
              AS 64497 (ISP B)
```

- Look up a path on a router and read the AS_PATH. The rightmost number is the AS that originated the prefix:

```text
Edge# show ip bgp 192.0.2.0/24
  Path: 64496 64510 i
```

- In real life, a company that wants to multihome usually gets its own public ASN and address block from a registry. A private ASN is used when the provider agrees to remove it before announcing your routes to the internet.

### Common mistakes
- Confusing an AS with an area. An area is a division inside OSPF. An AS is a whole organization.
- Announcing a private ASN to the internet.
- Announcing address space you do not own. That can redirect or break other people's traffic, and has caused large outages.
- Forgetting that every ASN in a path is a network you rely on, but do not control.

### Key terms
- **Autonomous system (AS)**: a network or group of networks under one administration with one routing policy.
- **ASN**: the number that identifies an autonomous system.
- **AS_PATH**: the list of ASNs a route has passed through.
- **Transit**: a provider carrying a customer's traffic to the rest of the internet.

## Lesson 3: eBGP and iBGP

BGP runs in two modes, and the difference is simply whether the two routers are in the same AS.

### Key ideas
- **eBGP** (external BGP) is a session between routers in *different* ASes. It is how you talk to your provider.
- **iBGP** (internal BGP) is a session between routers in the *same* AS. It carries external routes to the other routers in your network.
- Defaults differ:
  - Cisco IOS gives eBGP routes an administrative distance of **20** and iBGP routes **200**. So the router prefers an external route to an internal one.
  - eBGP packets are sent with a TTL of 1, so neighbors must normally be directly connected. If you peer between loopbacks, add `ebgp-multihop`.
  - When a router sends a route over eBGP, it sets itself as the **next hop**. Over iBGP, it does **not** change the next hop.
- Two iBGP rules matter:
  - A route learned from an iBGP neighbor is not advertised to other iBGP neighbors. This prevents loops, but it means every iBGP router must peer with every other one (a **full mesh**), or you use a **route reflector** (RFC 4456) or confederations to avoid that.
  - Because the next hop is not changed, each iBGP router must be able to reach the eBGP router's next-hop address through your interior routing protocol. A BGP route whose next hop is unreachable is not used.
- BGP sessions go through states: **Idle**, **Connect**, **Active**, **OpenSent**, **OpenConfirm** and **Established**. Only `Established` carries routes. Four message types are used: OPEN, UPDATE, KEEPALIVE and NOTIFICATION.

### In practice
- An eBGP session to a provider, and advertising your own prefix:

```text
router bgp 65001
 bgp router-id 192.0.2.1
 neighbor 198.51.100.1 remote-as 64496
 neighbor 198.51.100.1 description ISP-A
 network 203.0.113.0 mask 255.255.255.0
```

- The `network` command advertises a prefix only if an **exactly matching** route is already in the routing table, for example a static route to `Null0` or a connected network.

```text
ip route 203.0.113.0 255.255.255.0 Null0
```

- An iBGP session to a second edge router in the same AS, with the next hop set so the inside can reach it:

```text
router bgp 65001
 neighbor 192.0.2.2 remote-as 65001
 neighbor 192.0.2.2 update-source Loopback0
 neighbor 192.0.2.2 next-hop-self
```

- Verify the session. A number in the last column is a count of prefixes received. A state name means the session is not up:

```text
Edge# show ip bgp summary
Neighbor        V   AS MsgRcvd MsgSent  Up/Down  State/PfxRcd
198.51.100.1    4 64496     120    115 01:12:30            850
```

### Common mistakes
- Forgetting that eBGP and iBGP treat the next hop differently, and ending with routes marked inaccessible.
- Not building a full mesh (or a route reflector), so some iBGP routers never learn routes.
- Advertising a prefix with `network` but having no matching route in the table, so nothing is announced.
- Accepting and re-advertising everything between two providers, which turns your network into a transit path for them. Use filters (Lesson 5).

### Key terms
- **eBGP**: BGP between routers in different autonomous systems.
- **iBGP**: BGP between routers in the same autonomous system.
- **Next hop**: the address a route says to send traffic to.
- **Route reflector**: an iBGP router that passes routes between iBGP clients so a full mesh is not needed.

## Lesson 4: BGP path attributes

When your router learns the same prefix from more than one neighbor, it needs a way to choose. BGP attaches **path attributes** to every route, and the router runs them through an ordered decision process.

### Key ideas
- Attributes fall into categories:
  - **Well-known mandatory** (every route has them): `ORIGIN`, `AS_PATH` and `NEXT_HOP`.
  - **Well-known discretionary**: `LOCAL_PREF` (used inside an AS) and a few others.
  - **Optional transitive**: passed along even if a router does not understand them, such as `COMMUNITY`.
  - **Optional non-transitive**: not passed along, such as `MED`.
- The attributes used most often:
  - **AS_PATH**: the list of ASNs. A **shorter** path is preferred.
  - **LOCAL_PREF**: set inside your AS, shared with all iBGP routers, never sent to another AS. A **higher** value is preferred. The default is 100.
  - **MED** (multi-exit discriminator): a hint to a neighboring AS about which of several links it should use to reach you. A **lower** value is preferred. By default it is compared only between routes from the same neighboring AS.
  - **ORIGIN**: how the route entered BGP: IGP (`i`), EGP (`e`) or incomplete (`?`, for example redistributed). IGP is preferred over incomplete.
  - **COMMUNITY**: a tag on a route, used by providers and customers to attach policy actions.
- Cisco IOS also uses **weight**, a value local to one router (default 32768 for routes the router itself originates and 0 for others). Higher is preferred and it is checked first. Other vendors, such as Juniper, do not have it.
- Simplified Cisco **best path order**, checking each step only if the earlier ones tie:
  1. Highest weight
  2. Highest LOCAL_PREF
  3. Locally originated
  4. Shortest AS_PATH
  5. Lowest ORIGIN (IGP before incomplete)
  6. Lowest MED
  7. eBGP over iBGP
  8. Lowest IGP metric to the next hop
  9. Tie-breakers, ending with the lowest router ID
- The best path is the one shown with `>` in `show ip bgp`. Only the best path is installed in the routing table and advertised to neighbors. The full list of steps is longer, and other vendors order steps a little differently, so check your vendor's documentation.

### In practice
- Look at the BGP table. Each line is one path, `>` is the best one, and `*` marks a valid path:

```text
Edge# show ip bgp 192.0.2.0/24
BGP routing table entry for 192.0.2.0/24
  64496 64510
    198.51.100.1 from 198.51.100.1 (198.51.100.1)
      Origin IGP, localpref 100, valid, external, best
  64497 64511 64510
    198.51.100.5 from 198.51.100.5 (198.51.100.5)
      Origin IGP, localpref 100, valid, external
```

- Here ISP A wins at step 4: its AS_PATH is shorter (2 ASNs against 3).
- See the whole table in brief, or only the routes from one neighbor:

```text
Edge# show ip bgp
Edge# show ip bgp neighbors 198.51.100.1 routes
```

### Common mistakes
- Thinking the lowest latency or highest bandwidth wins. BGP never measures them.
- Expecting `LOCAL_PREF` to leave your AS. It stays inside.
- Changing the weight on one router and being surprised that other routers choose differently. Weight is local.
- Reading `MED` as a command. It is a request that the other network may ignore.

### Key terms
- **Path attribute**: information attached to a BGP route that helps routers choose among paths.
- **LOCAL_PREF**: an attribute that sets the preferred exit within an AS.
- **MED**: an attribute that suggests to a neighbor AS which entry point to use.
- **Community**: a tag attached to a route to trigger policy.

## Lesson 5: Influence inbound and outbound traffic

With two providers you now have a choice to make. **Outbound** traffic is traffic leaving your network, and you control it. **Inbound** traffic is how the rest of the internet reaches you, and you can only influence it.

### Key ideas
- **Outbound** (you choose the exit):
  - Raise **LOCAL_PREF** on routes learned from the provider you prefer. Because LOCAL_PREF is shared in iBGP, every router in your AS follows it.
  - Weight does the same on a single router only.
  - Without any change, the shortest AS_PATH wins, which may not be the link you want.
- **Inbound** (you ask the world to enter by a given link). These are requests, and other networks can ignore them:
  - **AS_PATH prepending**: add your own ASN several times to the routes you send to one provider, making that path look longer so others choose the other one.
  - **MED**: ask a single neighboring AS to prefer one of the links to you.
  - **More specific prefixes**: advertise two `/25`s over different links and the whole `/24` over both. Routers prefer the longest match, so the `/25` traffic follows its link. Providers often filter prefixes longer than `/24` for IPv4, so this works only within limits.
  - **Communities**: many providers publish communities that set a lower LOCAL_PREF or prepend on your behalf.
- Policy is applied with a **route map**, attached to a neighbor in the `in` or `out` direction. Apply a change by resetting the session softly: `clear ip bgp <neighbor> soft in` (or `soft out`), which avoids dropping the session.
- Protect the internet and yourself with **filters**. A customer should send only its own prefixes, and never pass one provider's routes to the other. Use a prefix list on `out`, and accept only what you expect on `in`. Without a filter, a misconfigured router can announce routes it does not own. IOS and IOS XE accept and send everything unless you configure otherwise.

### In practice
- Prefer ISP A for outbound traffic:

```text
route-map FROM-ISP-A permit 10
 set local-preference 200
!
router bgp 65001
 neighbor 198.51.100.1 route-map FROM-ISP-A in
```

- Make ISP B less attractive for inbound traffic by prepending your ASN, and allow only your own prefix out:

```text
ip prefix-list MY-PREFIXES seq 10 permit 203.0.113.0/24
!
route-map TO-ISP-B permit 10
 match ip address prefix-list MY-PREFIXES
 set as-path prepend 65001 65001 65001
!
router bgp 65001
 neighbor 198.51.100.5 route-map TO-ISP-B out
```

- Apply and check:

```text
Edge# clear ip bgp 198.51.100.5 soft out
Edge# show ip bgp neighbors 198.51.100.5 advertised-routes
Edge# show ip bgp 192.0.2.0/24
```

### Common mistakes
- Changing policy and not clearing the session softly, so the old routes stay in place.
- Prepending on the link you want people to use. Prepend the one you want to be a backup.
- Having no outbound filter, so your network becomes transit between two providers.
- Believing inbound control is exact. Providers and their peers have their own policies, and a prepend may have no effect.
- Using `clear ip bgp *` on a production router. It resets every session at once.

### Key terms
- **Route map**: a set of match and set rules that changes or filters routes.
- **Prepending**: repeating your own ASN in the AS_PATH to make a path less attractive.
- **Prefix list**: a filter that matches routes by address and length.
- **Soft reset**: asking a neighbor to resend or reapply routes without dropping the BGP session.

## Lesson 6: Troubleshoot BGP sessions

Most BGP problems come in two stages. First the session must be `Established`. Then the right prefixes must be sent and received. Work through them in that order.

### Key ideas
- Read the session state in `show ip bgp summary`:
  - **Idle**: no connection attempt is being made. Check the neighbor is configured, the interface is up, and the session is not `(Admin)` shut down. A route to the neighbor's address must exist.
  - **Active**: the router is *trying* to open the TCP connection and cannot. The name is misleading, because it means the attempt is failing. Check reachability to TCP 179, ACLs and firewalls in between, and the neighbor address.
  - **OpenSent / OpenConfirm**: TCP works but the BGP OPEN exchange is not finishing. Look for a wrong `remote-as`, a mismatched password, or two routers in the same AS using the same router ID.
  - **Established**: the session is up. The last column shows the number of prefixes received.
- Frequent causes of a session that will not come up:
  - Wrong `remote-as` (the logs show a NOTIFICATION about a bad peer AS).
  - eBGP neighbors not directly connected and no `ebgp-multihop`.
  - Peering between loopbacks without `update-source`, so the source address does not match what the other side expects.
  - A password configured on only one side (`neighbor <ip> password`).
  - Address or interface errors, and a missing route to the neighbor.
- When the session is up but a route is missing, follow the route:
  - Is it in the BGP table at the sender? `show ip bgp`.
  - Is it being advertised? `show ip bgp neighbors <ip> advertised-routes`.
  - Is it received? `show ip bgp neighbors <ip> routes`.
  - If it is in the BGP table but not in the routing table, check the next hop and whether another route (a lower administrative distance) is better.
- Do not leave debugging on in production. `debug ip bgp` on a router with a large table can overload it.

### In practice
- A first pass in the right order:

```text
Edge# show ip bgp summary
Edge# show ip bgp neighbors 198.51.100.1
Edge# ping 198.51.100.1
Edge# show ip route 198.51.100.1
Edge# show logging | include BGP
```

- Look for these fields in `show ip bgp neighbors`: `BGP state`, `Last reset` and its reason, `Connections established`, and the local and remote addresses of the TCP session.
- A typical Active diagnosis: the neighbor is reachable by ping but BGP will not connect. An access list on the link blocks TCP port 179, so allow it between the two peer addresses only.
- Test the policy as well as the session. After a change, confirm the best path moved as expected:

```text
Edge# show ip bgp 192.0.2.0/24
Edge# show ip route 192.0.2.0
Edge# traceroute 192.0.2.1
```

### Common mistakes
- Treating `Active` as healthy.
- Checking policy before checking that the session is up.
- Clearing the whole BGP table with `clear ip bgp *` to "refresh" it, which drops every session.
- Missing that a route was received but filtered by your own inbound policy. Filtered routes may not be shown unless soft reconfiguration or other options keep them.
- Not documenting the neighbor addresses, ASNs, and the provider's support contact before an outage.

### Key terms
- **Established**: the BGP state in which neighbors exchange routes.
- **Active**: the BGP state in which the router is trying to open a TCP connection.
- **NOTIFICATION**: a BGP message that reports an error and closes the session.
- **Hold timer**: the time after which a neighbor that sends nothing is considered down. The Cisco default is 180 seconds.
