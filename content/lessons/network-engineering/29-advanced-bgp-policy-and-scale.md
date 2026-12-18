# Module 29: Advanced BGP: Policy and Scale

Module 28 covered how a BGP session works and how to steer traffic with a few attributes. This module is about running BGP in a larger network and at a real internet edge: scaling iBGP inside one autonomous system, tagging routes with communities, connecting to more than one provider, protecting yourself from bad routes, and making failures converge quickly. Examples use Cisco IOS and IOS XE syntax with documentation addresses (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`) and documentation AS numbers (`64496` to `64511`), with private AS numbers (`65001` and above) where an example needs more.

## Lesson 1: Route reflectors and confederations

Inside one autonomous system, iBGP has a rule that makes it hard to scale. Route reflectors and confederations are the two ways around it.

### Key ideas
- A router that learns a route from an iBGP peer does not advertise it to another iBGP peer. This stops loops inside the AS, because the AS_PATH does not change between iBGP peers.
- The result is that every iBGP router must peer with every other one: a **full mesh**. Ten routers need 45 sessions, and fifty need 1,225. The formula is n × (n − 1) / 2.
- A **route reflector (RR)**, defined in RFC 4456, is an iBGP router allowed to break the rule. Its iBGP peers are either **clients** or **non-clients**. A client peers only with the reflector.
- The reflecting rules are:
  - a route learned from an eBGP peer goes to all clients and all non-clients;
  - a route learned from a client goes to all other clients and to non-clients;
  - a route learned from a non-client goes to clients only.
- The reflector does not change the **next hop**. Every router still needs an IGP route to the next hop, so iBGP depends on the IGP being healthy.
- Loop prevention uses two attributes added by the reflector: **ORIGINATOR_ID** (the router that first injected the route) and **CLUSTER_LIST** (the clusters the route passed through). A router drops a route that contains its own ID.
- A reflector and its clients form a **cluster**. Networks usually run two reflectors for redundancy. They are often given the same **cluster ID**, so each one discards routes the other has reflected.
- A reflector chooses one best path and reflects only that. Clients therefore see fewer paths than they would in a full mesh, and different reflectors can make different choices.
- A **confederation** (RFC 5065) splits one AS into smaller **member** autonomous systems. Inside each member AS you still need a full mesh or a reflector. Between members, the routers use special eBGP sessions that preserve the next hop and local preference. The outside world sees one AS.
- Route reflectors are more common today, because they are simpler to add to an existing network. Confederations appear in very large networks and after mergers.

### In practice
- A reflector with two clients. Under the IPv4 unicast address family, `route-reflector-client` marks a neighbor:

```text
RR1(config)# router bgp 64500
RR1(config-router)# neighbor 10.0.0.2 remote-as 64500
RR1(config-router)# neighbor 10.0.0.3 remote-as 64500
RR1(config-router)# address-family ipv4
RR1(config-router-af)# neighbor 10.0.0.2 route-reflector-client
RR1(config-router-af)# neighbor 10.0.0.3 route-reflector-client
```

- The clients need no special command. They peer with the reflector as with any iBGP neighbor.
- Set a cluster ID when two reflectors serve the same clients:

```text
RR1(config-router)# bgp cluster-id 10.0.0.100
```

- A confederation member (sub-AS `65001`) that belongs to the public AS `64500`:

```text
R1(config)# router bgp 65001
R1(config-router)# bgp confederation identifier 64500
R1(config-router)# bgp confederation peers 65002
```

- See what a reflector did to a route. The detailed output shows `Originator` and `Cluster list` lines:

```text
RR1# show ip bgp 198.51.100.0/24
```

### Common mistakes
- Configuring a reflector and forgetting the IGP route to the next hop. The route appears in the BGP table but is not usable.
- Making a client peer with another iBGP router as well, so routes arrive by two paths and the design stops being predictable.
- Giving two redundant reflectors different cluster IDs without meaning to, which multiplies the number of copies of every route.
- Placing a single reflector, and losing every client when it fails.
- Mixing up the public AS number and the member AS number in a confederation.

### Key terms
- **Full mesh**: a design where every iBGP router peers with every other.
- **Route reflector**: an iBGP router allowed to advertise routes learned from one iBGP peer to another.
- **Client**: a router that gets routes through a reflector instead of through a full mesh.
- **Cluster ID**: a number identifying a reflector cluster, used to stop reflection loops.
- **Confederation**: a design that splits one AS into member autonomous systems that appear as one AS to the outside.

## Lesson 2: Communities, large communities and provider policy

A community is a tag attached to a route. It lets one network ask another to treat the route in a particular way, without a separate configuration for every prefix.

### Key ideas
- A **BGP community** (RFC 1997) is an optional attribute holding one or more 32-bit values. By convention each is written `ASN:value`, such as `64496:80`. The ASN says whose policy it belongs to. The value means whatever that network says it means.
- A router can **set**, **add**, **match** and **remove** communities in a route map. Communities do not do anything by themselves. They work because routers are configured to act on them.
- **Well-known communities** have meaning on every router:
  - `no-export`: do not advertise outside the AS (or confederation);
  - `no-advertise`: do not advertise to any peer;
  - `local-AS` (also `no-export-subconfed`): do not advertise outside the local sub-AS of a confederation.
- Providers publish **customer communities** and use them as controls. Typical examples, though each provider's list is different:
  - set the local preference they give your route, so you can mark a backup path;
  - prepend your AS toward certain peers;
  - not advertise your route to a region or a particular peer;
  - request that a prefix be dropped during an attack (a **blackhole** community, RFC 7999 defines `65535:666`).
- A provider can also **tag** the routes it sends you, for example by where they were learned (customer, peer or transit, or country). You can then match those tags in your own policy.
- **Large communities** (RFC 8092) hold three 32-bit values, written `global:local1:local2`, such as `64496:1:100`. They exist because a standard community has room for only a 16-bit ASN, which is a problem with 32-bit AS numbers. The three fields also let a provider express an action and a target, for example `64496:100:64501`.
- Communities are not sent to a neighbor unless you ask. On Cisco IOS you need `neighbor <address> send-community`.
- Communities are only as trustworthy as the policy that checks them. A provider should accept action communities only from the customers allowed to use them.

### In practice
- Tag the routes you send to a provider's backup link so the provider lowers their preference. The provider documents `64496:80` as local preference 80:

```text
R1(config)# route-map TO-BACKUP permit 10
R1(config-route-map)# set community 64496:80
R1(config)# router bgp 64500
R1(config-router)# neighbor 203.0.113.2 remote-as 64496
R1(config-router)# address-family ipv4
R1(config-router-af)# neighbor 203.0.113.2 send-community
R1(config-router-af)# neighbor 203.0.113.2 route-map TO-BACKUP out
```

- Match a community you receive and change its local preference:

```text
R1(config)# ip community-list standard CUST permit 64496:100
R1(config)# route-map FROM-ISP permit 10
R1(config-route-map)# match community CUST
R1(config-route-map)# set local-preference 200
R1(config)# route-map FROM-ISP permit 20
```

- Keep a route inside your AS by adding the well-known community:

```text
R1(config-route-map)# set community no-export additive
```

- See communities on a route with `show ip bgp 198.51.100.0/24`. Display the `ASN:value` form with `ip bgp-community new-format`.
- Check your platform's documentation for large community support and syntax before you rely on it. Support differs between software versions and vendors.

### Common mistakes
- Setting a community but not configuring `send-community`, so the neighbor never sees it.
- Replacing existing communities when you meant to add one. Use `additive`.
- Copying a provider's community values from another provider. Each provider defines its own.
- Accepting a blackhole or action community from anyone, which lets a mistake or an attacker drop real traffic.
- Using a standard community that has no room for a 32-bit AS number.

### Key terms
- **Community**: a tag on a route that other routers can match and act on.
- **Well-known community**: a community with the same meaning on all routers, such as `no-export`.
- **Large community**: a community made of three 32-bit values.
- **Action community**: a community a provider acts on, such as one that sets local preference.
- **Blackhole community**: a community that asks a provider to discard traffic for a prefix.

## Lesson 3: Multihoming designs and provider-independent space

Multihoming means connecting a network to more than one provider so that one failure does not cut it off from the internet.

### Key ideas
- **Single-homed**: one link to one provider. A static default route is usually enough.
- **Dual-homed to one provider**: two links to one provider, often to two of its routers. This protects against a link or router failure, but not against a failure inside the provider.
- **Multihomed**: links to two or more providers. This is the design that needs BGP, and the one most improved by an AS number and your own address block.
- **Provider-assigned (PA)** address space belongs to the provider. If you advertise it through a second provider, that provider's filters may reject it, and you must renumber if you leave. **Provider-independent (PI)** space is assigned to you by a regional internet registry, so you can announce it through any provider. You also need a public AS number.
- What you **receive** from each provider is a choice:
  - **default route only**: simplest and lightest, but you cannot pick the best exit per destination;
  - **default plus customer routes**: the provider's own customers' prefixes plus a default;
  - **full table**: every internet route. It lets you choose a path per destination but needs a router with enough memory. Check the current size before you buy the router; the table is large and still growing.
- What you **advertise** needs care. Advertise only your own prefixes. If you also pass one provider's routes to the other, you become a **transit** network for them, and their traffic crosses your links.
- Steering **outbound** traffic is within your control: set **local preference** on routes learned from the preferred provider.
- Steering **inbound** traffic is only a request, because other networks decide. The tools are **AS-path prepending**, advertising **more-specific prefixes** through the preferred link, and provider communities (lesson 2). Longest-prefix match beats any attribute, so more-specifics are the strongest inbound lever.
- A design with two providers needs more than a configuration: a single router is a single point of failure, and two providers sharing one fibre path or one exchange point are less independent than they look.

### In practice
- Prefer provider A for outbound traffic and keep provider B as backup:

```text
R1(config)# route-map FROM-A permit 10
R1(config-route-map)# set local-preference 200
R1(config)# route-map FROM-B permit 10
R1(config-route-map)# set local-preference 100
R1(config)# router bgp 64500
R1(config-router)# neighbor 203.0.113.1 remote-as 64496
R1(config-router)# neighbor 198.51.100.1 remote-as 64497
R1(config-router)# address-family ipv4
R1(config-router-af)# neighbor 203.0.113.1 route-map FROM-A in
R1(config-router-af)# neighbor 198.51.100.1 route-map FROM-B in
```

- Never become a transit network. Allow only routes that originated in your AS (an empty AS_PATH) out to the providers:

```text
R1(config)# ip as-path access-list 10 permit ^$
R1(config)# route-map TO-ISP permit 10
R1(config-route-map)# match as-path 10
R1(config)# router bgp 64500
R1(config-router)# address-family ipv4
R1(config-router-af)# neighbor 203.0.113.1 route-map TO-ISP out
R1(config-router-af)# neighbor 198.51.100.1 route-map TO-ISP out
```

- Make inbound traffic prefer provider A by prepending your AS on the announcement to provider B:

```text
R1(config)# route-map TO-B permit 10
R1(config-route-map)# set as-path prepend 64500 64500 64500
```

- Confirm what each provider sends and what you send back:

```text
R1# show ip bgp summary
R1# show ip bgp neighbors 203.0.113.1 received-routes
R1# show ip bgp neighbors 203.0.113.1 advertised-routes
```

(`received-routes` needs `neighbor ... soft-reconfiguration inbound`; without it, use `routes` for the accepted ones.)

### Common mistakes
- Advertising everything you learn from one provider to the other, which makes your network a transit.
- Advertising a PA prefix to a second provider that does not expect it, so it is filtered.
- Expecting AS-path prepending to move inbound traffic by a set amount. It is a hint, and other networks may ignore it.
- Taking a full table on a router that cannot hold it.
- Counting two links as redundant when they share a cable, a building or one provider's router.

### Key terms
- **Multihoming**: connecting a network to more than one provider.
- **Provider-independent (PI) space**: address space assigned to you by a registry, not by a provider.
- **Provider-assigned (PA) space**: address space assigned by a provider that you hold only while you are its customer.
- **Transit**: carrying traffic between two other networks across your own.
- **AS-path prepending**: adding extra copies of your AS number to make a path look longer.

## Lesson 4: Prefix hygiene with max-prefix, bogon filters and RPKI

BGP trusts what its neighbors tell it. A leak or a hijack can send traffic to the wrong place for hours, so every session needs limits and filters.

### Key ideas
- A **route leak** is a route advertised beyond its intended scope, such as a customer passing one provider's routes to another. A **hijack** is an advertisement of someone else's prefix. Both can send traffic through the wrong network, and either can be an accident.
- **Maximum prefix** limits how many routes a neighbor may send. When the limit is passed, the router logs a warning, or ends the session. It protects the router's memory and stops a peer that leaks a full table to you.
- **Bogons** are prefixes that should never appear on the public internet: private space (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), loopback, link-local, documentation ranges and other reserved blocks. Filter them from every peer. Accept a default route only when you asked for one.
- Filter by **length**. A common convention is to accept nothing longer than `/24` for IPv4 and `/48` for IPv6, because many networks drop longer prefixes.
- Filter by **ownership**: from a customer, accept only the prefixes they are entitled to announce. Build the list from the registry's data or have the customer register their routes.
- **RPKI** (Resource Public Key Infrastructure, RFC 6480) lets the holder of a prefix publish a signed **Route Origin Authorization (ROA)**: this prefix, up to this length, may be originated by this AS (RFC 6482).
- A router does not check signatures itself. It talks to a **validator** over the RPKI-to-Router protocol (RFC 8210) and gets a list of validated ROAs. Each received route is then marked **valid**, **invalid** or **not found** (RFC 6811).
- Policy follows the state. The usual advice is to **reject invalid** routes and accept valid and not-found ones, because many prefixes still have no ROA.
- Origin validation only checks who originated the route. It does not prove the whole AS path is genuine. Other work on path validation is still developing.
- The industry's MANRS programme collects these practices (filtering, anti-spoofing, coordination and global validation) into a baseline for network operators.

### In practice
- Limit a neighbor to 1,000 prefixes, warn at 80 percent and restart the session after five minutes if it goes over:

```text
R1(config)# router bgp 64500
R1(config-router)# address-family ipv4
R1(config-router-af)# neighbor 203.0.113.1 maximum-prefix 1000 80 restart 5
```

- Reject bogons and over-long prefixes with a prefix list:

```text
R1(config)# ip prefix-list BOGONS seq 5 deny 10.0.0.0/8 le 32
R1(config)# ip prefix-list BOGONS seq 10 deny 172.16.0.0/12 le 32
R1(config)# ip prefix-list BOGONS seq 15 deny 192.168.0.0/16 le 32
R1(config)# ip prefix-list BOGONS seq 20 deny 0.0.0.0/0
R1(config)# ip prefix-list BOGONS seq 25 deny 0.0.0.0/0 ge 25
R1(config)# ip prefix-list BOGONS seq 100 permit 0.0.0.0/0 le 24
```

- Point the router at a validator and drop invalid routes (check the exact commands for your IOS version):

```text
R1(config)# router bgp 64500
R1(config-router)# bgp rpki server tcp 192.0.2.50 port 323 refresh 600
R1(config)# route-map FROM-ISP deny 10
R1(config-route-map)# match rpki invalid
R1(config)# route-map FROM-ISP permit 20
```

- Review the results with `show ip bgp rpki table` and `show ip bgp rpki servers`.
- A route you originate yourself should have a ROA too. Create one with your registry before you advertise a new prefix.

### Common mistakes
- Not setting `maximum-prefix`, so one leaking neighbor fills the table.
- Setting it too tight, so normal growth ends the session.
- Rejecting a prefix with no ROA. Not-found is normal for networks that have not published one.
- Publishing a ROA with a wrong maximum length or AS number, so your own route becomes invalid.
- Treating RPKI as a complete defence. It checks the origin, not the whole path.

### Key terms
- **Route leak**: an announcement spreading further than its owner intended.
- **Prefix hijack**: an announcement of someone else's address space.
- **Bogon**: a prefix that should not appear on the public internet.
- **RPKI**: the system of signed records that ties address space to the networks allowed to originate it.
- **ROA**: a Route Origin Authorization, which names the prefix, its maximum length and the permitted origin AS.

## Lesson 5: BGP convergence with BFD, timers and graceful restart

When a link fails, BGP is slow to notice and slow to settle. This lesson covers the settings that make failure detection faster, and the feature that avoids a disruption when a router only restarts its control plane.

### Key ideas
- BGP detects a dead neighbor with the **hold timer**. Cisco IOS defaults are a **keepalive** of 60 seconds and a hold time of 180, so a silent failure can take up to three minutes to notice. The two sides negotiate to the lower hold time.
- On a **directly connected eBGP** link, `bgp fast-external-fallover` (on by default) resets the session as soon as the interface goes down. It does not help when the link stays up but the far end fails, such as across a switch or a provider's network.
- **Bidirectional Forwarding Detection (BFD, RFC 5880)** is a lightweight protocol that runs between two neighbors and checks the forwarding path. Packets go every few hundred milliseconds. Missing a set number in a row means failure, so detection takes well under a second. BGP is told and tears down the session at once.
- BFD does not replace BGP. It is a failure detector for the routing protocols above it, including OSPF.
- **Shorter BGP timers** are the alternative. Setting keepalive to 10 and hold to 30 speeds detection a little, at the cost of more traffic, and some providers set a minimum. BFD is the better answer.
- After detecting a failure, BGP still needs time to withdraw routes, recalculate and advertise. The **minimum route advertisement interval** limits how often updates go out to a neighbor: Cisco defaults are 30 seconds for eBGP and 0 for iBGP. Lowering it speeds convergence but increases update churn.
- Large changes slow down further when a router has to process a full table. Planning for this means enough CPU and memory, and not running more than needed in one router.
- **Graceful restart (RFC 4724)** helps when a router restarts its BGP process but keeps forwarding, as many routers with separate control and forwarding planes can. Its peers mark the routes **stale**, keep using them for a time, and wait for the router to return. If it returns in time, no traffic is lost.
- Graceful restart and BFD pull in opposite directions. BFD declares a neighbor dead quickly, while graceful restart tries to keep it alive. Decide which matters for each link. Graceful restart suits a router with a redundant control plane that keeps forwarding. BFD suits a path where a quick failover to another link is better.
- **Route flap damping** was once used to calm unstable routes. Current guidance (RFC 7196) is to avoid it or use gentle settings, because the penalty can suppress legitimate routes for a long time.

### In practice
- Enable BFD on an interface and tie BGP to it:

```text
R1(config)# interface GigabitEthernet0/0
R1(config-if)# bfd interval 300 min_rx 300 multiplier 3
R1(config)# router bgp 64500
R1(config-router)# neighbor 203.0.113.1 fall-over bfd
```

- With these values, three missed packets at 300 milliseconds each mean about 900 milliseconds to detect the failure. The other router needs BFD enabled with compatible settings.
- Check BFD and the BGP session:

```text
R1# show bfd neighbors
R1# show ip bgp summary
R1# show ip bgp neighbors 203.0.113.1 | include BFD
```

- Change timers for one neighbor (keepalive 10, hold 30):

```text
R1(config-router)# neighbor 203.0.113.1 timers 10 30
```

- Turn on graceful restart for the process, and see what a neighbor negotiated:

```text
R1(config-router)# bgp graceful-restart
R1# show ip bgp neighbors 203.0.113.1 | include Graceful
```

- Test the result. Shut the link, time how long the failover takes, and write the number down so you can compare it with the change you make next.

### Common mistakes
- Relying on the default hold time on a link where a failure will not bring the interface down.
- Enabling BFD on one router only. Both ends must run it.
- Setting BFD intervals so tight that a busy CPU or a short link blip tears sessions down.
- Using graceful restart and BFD together without deciding which behavior you want.
- Lowering timers on a link where the provider requires its own values.
- Turning on route flap damping because it sounds safe.

### Key terms
- **Hold time**: the time BGP waits without a message before it declares the neighbor dead.
- **Keepalive**: the periodic message that shows a BGP neighbor is still there.
- **BFD**: Bidirectional Forwarding Detection, a fast protocol for finding failed forwarding paths.
- **Graceful restart**: a feature that lets neighbors keep forwarding on stale routes while a router restarts its BGP process.
- **Route flap damping**: a method of suppressing routes that keep changing.
