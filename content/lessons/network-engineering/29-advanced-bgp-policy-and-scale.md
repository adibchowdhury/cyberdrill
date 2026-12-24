# Module 29: Advanced BGP: Policy and Scale

Module 28 covered how a BGP session works and how to steer traffic with a few attributes. This module is about running BGP in a larger network and at a real internet edge: scaling iBGP inside one autonomous system, tagging routes with communities, connecting to more than one provider, protecting yourself from bad routes, and making failures converge quickly. Examples use Cisco IOS and IOS XE syntax with documentation addresses (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`) and documentation AS numbers (`64496` to `64511`), with private AS numbers (`65001` and above) where an example needs more.

## Lesson 1: Route reflectors and confederations

A small company can run BGP between its own routers without thinking about scale. A large network cannot, because of one rule inside iBGP that makes the number of sessions grow much faster than the number of routers. This lesson explains the rule, then the two designs that remove the problem: route reflectors and confederations. By the end you should be able to say why a big autonomous system cannot simply peer everything with everything, and configure a reflector with its clients.

### The rule that causes the problem

Module 28 introduced two kinds of BGP session. An **eBGP** session joins routers in different autonomous systems (ASes). An **iBGP** session joins routers inside the same AS, so they can share the routes they learned from the outside. Take Example Corp, AS 64500, with an edge router R1 that learns the prefix `198.51.100.0/24` from an internet provider. R1 must pass that route to the other routers in the AS, so that they know where to send traffic for it.

Here is the catch. When a router learns a route from an iBGP peer, it does not pass it on to another iBGP peer. BGP prevents loops by checking the AS_PATH, the list of ASes a route has crossed, and rejecting a route that already contains its own AS number. Inside one AS the AS_PATH does not change, so that check cannot catch a loop between iBGP routers. The protocol therefore forbids the loop in the first place: an iBGP router only advertises routes it learned from eBGP or created itself.

The consequence is that R1 has to tell every other router directly. Each router needs its own iBGP session with every other router. That is a **full mesh**. Count the sessions: with n routers there are n × (n − 1) / 2. Four routers need 6 sessions, ten need 45, and fifty need 1,225. Every new router means configuring a session on all the existing ones, and every session uses memory and CPU. Past a few routers, that stops being workable.

### Route reflectors: one router allowed to break the rule

A **route reflector (RR)**, defined in RFC 4456, is an iBGP router that is allowed to pass iBGP routes along. Instead of every router peering with every other, you choose one or two reflectors and have the rest peer only with them. A router that peers with a reflector like this is its **client**. Peers of the reflector that are not clients are **non-clients**, which are ordinary iBGP routers, often other reflectors. A reflector and its clients make up a **cluster**.

Return to Example Corp. R1 is the edge router and R2, R3 and R4 are the other routers. Make a fifth router, RR1, the reflector, with all four as clients. Now there are only four iBGP sessions instead of ten. When R1 sends RR1 the route for `198.51.100.0/24`, RR1 reflects it to R2, R3 and R4. Adding a sixth router means one new session, on the reflector.

What the reflector may pass on depends on where the route came from:

| The reflector learned the route from | It sends it to |
| --- | --- |
| an eBGP peer | all clients and all non-clients |
| a client | all other clients and all non-clients |
| a non-client | clients only |

The last row is the one that keeps the rule alive for non-clients: a route that came from a non-client was already sent to every other non-client by its own router, so only the clients, which do not peer with those routers, need it.

Two details are easy to miss. First, a reflector does **not** change the next hop. R2 will receive the route with R1's address as the next hop, so R2 must be able to reach R1 through the IGP (the routing protocol inside the AS, such as OSPF). If the IGP route is missing, the route sits in the BGP table and cannot be used. Second, a reflector picks one best path for each prefix and reflects only that one. A client therefore sees fewer paths than it would in a full mesh, and two reflectors in different places may choose different best paths.

Reflection could create loops, so the reflector adds two attributes. **ORIGINATOR_ID** carries the router ID of the router that first injected the route into the AS. **CLUSTER_LIST** lists the clusters the route has passed through. A router that sees its own ID as the originator, or its own cluster in the list, discards the route.

A single reflector is a single point of failure, so networks usually run two for each set of clients, with every client peering with both. Giving the two reflectors the same **cluster ID** means each one recognizes the copy of a route the other has reflected and drops it, which avoids every route arriving twice. By default a reflector uses its own router ID as the cluster ID, so the two would differ unless you set one. (RFC 4456 describes the shared cluster ID as the way to let reflectors in one cluster discard each other's routes.)

### Confederations: splitting the AS into smaller ones

A **confederation**, defined in RFC 5065, takes a different approach. You divide the AS into several **member ASes**, each using a private AS number such as 65001 or 65002. Inside each member AS you still use a full mesh or a reflector. Between members, the routers run a special form of eBGP that keeps the next hop and local preference, so the members act as one network. Outside, your neighbors see only the public AS number, 64500, because the member numbers are removed before routes leave.

Reflectors are more common today because you can add one to a network that already exists, by changing a few routers. A confederation means renumbering parts of the network into new ASes, so you tend to see it in very large networks and in the years after two companies merge, where each company's network becomes a member AS.

### In practice

Configure RR1 so that R2 and R3 are its clients. The `route-reflector-client` command goes under the address family, because reflection is a per-address-family setting:

```text
RR1(config)# router bgp 64500
RR1(config-router)# neighbor 10.0.0.2 remote-as 64500
RR1(config-router)# neighbor 10.0.0.3 remote-as 64500
RR1(config-router)# address-family ipv4
RR1(config-router-af)# neighbor 10.0.0.2 route-reflector-client
RR1(config-router-af)# neighbor 10.0.0.3 route-reflector-client
```

The clients need nothing special. They configure RR1 as an ordinary iBGP neighbor. If a second reflector serves the same clients, give both the same cluster ID:

```text
RR1(config-router)# bgp cluster-id 10.0.0.100
```

To see what a reflector did to a route, display the detail of a prefix. The output contains `Originator` and `Cluster list` lines:

```text
RR1# show ip bgp 198.51.100.0/24
```

For a confederation, R1 in member AS 65001, which belongs to the public AS 64500, needs the public number and the list of neighboring member ASes:

```text
R1(config)# router bgp 65001
R1(config-router)# bgp confederation identifier 64500
R1(config-router)# bgp confederation peers 65002
```

### Common mistakes

- Configuring a reflector and forgetting the IGP route to the next hop, so the route appears in the BGP table but is not usable.
- Making a client peer with another iBGP router as well as the reflector, so routes arrive by two paths and the result becomes hard to predict.
- Giving two redundant reflectors different cluster IDs without meaning to. Each reflector then accepts the copy the other reflected, so every route arrives more than once.
- Using a single reflector, and losing every client's routes when it fails.
- Mixing up the public AS number and the member AS number in a confederation.

### Key ideas

- A router does not pass a route learned from one iBGP peer to another iBGP peer, so plain iBGP needs a full mesh of n × (n − 1) / 2 sessions.
- A route reflector may reflect routes between its clients and non-clients, which cuts the number of sessions.
- A reflector does not change the next hop, and passes on only its single best path.
- ORIGINATOR_ID and CLUSTER_LIST prevent loops; redundant reflectors share a cluster ID.
- A confederation splits one AS into member ASes that appear as one AS to the outside.

### Key terms

- **Full mesh**: a design where every iBGP router peers with every other.
- **Route reflector**: an iBGP router allowed to advertise routes learned from one iBGP peer to another.
- **Client**: a router that gets routes through a reflector instead of through a full mesh.
- **Cluster ID**: a number identifying a reflector cluster, used to stop reflection loops.
- **Confederation**: a design that splits one AS into member autonomous systems that appear as one AS to the outside.

## Lesson 2: Communities, large communities and provider policy

Imagine you have two links to the same provider and you want the provider to use one only as a backup. You cannot log in to the provider's routers. BGP communities solve this: you attach a small tag to your routes, and the provider's routers act on the tag. This lesson explains what communities are, which ones every router understands, how providers use them as controls, and how to set and match them in configuration.

### A tag attached to a route

A **BGP community** is an optional attribute on a route that holds one or more 32-bit values. By convention each value is written as two numbers with a colon, `ASN:value`, for example `64496:80`. The first number is the AS whose policy the tag belongs to, and the second is whatever that AS decides it means. A community does nothing by itself. It works only because some router has been configured to look for it and act on it, usually in a route map. Routers can **set** a community (replace the existing ones), **add** to them, **match** them and **remove** them.

Communities are not sent to a neighbor by default. On Cisco IOS you must add `neighbor <address> send-community`, and forgetting it is the most common reason a tag never has an effect.

### Well-known communities

A few values mean the same on every router that supports communities, so you can use them without agreeing anything with a neighbor:

| Name | Meaning |
| --- | --- |
| `no-export` | do not advertise outside this AS (or confederation) |
| `no-advertise` | do not advertise to any BGP peer |
| `local-AS` (also called `no-export-subconfed`) | do not advertise outside the local member AS of a confederation |

For example, if you send a provider a route tagged `no-export`, the provider keeps it for its own use but does not pass it to its other neighbors. This is handy when you want a provider to use a route for its own customers only. Keep in mind that these tags are still requests carried in the route: the receiving router honors them because its software is built to, and a router that strips communities on the way will silently lose the instruction. If a well-known community seems to have no effect, check whether the neighbor is actually receiving it before you suspect anything else.

### Provider policy communities

Most providers publish a list of communities their customers can attach. Each provider has its own list, so you must read it. Typical actions are:

- set the local preference the provider gives your route, so you can mark a backup path;
- prepend the provider's AS number toward certain peers, making the path look longer to them;
- not advertise your route to a region or to a particular peer;
- discard traffic for a prefix during an attack, using a **blackhole** community. RFC 7999 defines a standard one, `65535:666`.

This saves both sides work. Without communities, you would have to email the provider's engineers for every change, and they would have to edit their configuration by hand. With them, you change a tag on your own router and the provider's existing policy does the rest, usually within the minutes it takes BGP to propagate.

Providers also tag the routes they send to you, for example by where the route was learned: from a customer, a peer or an upstream provider, or from a certain country. You can match those tags in your own route maps, for example to prefer customer routes.

Take Example Corp (AS 64500) with the provider ISP-A (AS 64496). ISP-A documents that `64496:80` sets local preference 80 on routes it receives from customers, below its default of 100. Example Corp sends that tag on the routes it announces over its backup link, and ISP-A then prefers the main link, with nobody at ISP-A changing anything.

### Large communities

The classic community has a problem: it has room for only a 16-bit AS number, and since AS numbers became 32-bit, some networks have no `ASN:value` that fits. **Large communities** (RFC 8092) hold three 32-bit values, written `global:local1:local2`, such as `64496:1:100`. The first field is the AS number that owns the policy. The other two fields let a provider express an action and a target, for example action 100 aimed at AS 64501 as `64496:100:64501`. Support for large communities depends on the software version and vendor, so check your platform's documentation before relying on them.

### Trust

A community is only a request, and nothing in the attribute proves who wrote it. If a provider accepted action communities, such as blackhole, from any customer for any prefix, a mistake or an attacker could make it drop real traffic for a network that never asked. So a provider should accept an action only from customers entitled to use it, and only for prefixes that customer owns, and a careful customer checks the same thing in the other direction before trusting a tag it receives.

### In practice

Tag the routes sent to the provider over the backup link so ISP-A lowers its preference. The route map sets the community, and `send-community` makes the router include it:

```text
R1(config)# route-map TO-BACKUP permit 10
R1(config-route-map)# set community 64496:80
R1(config)# router bgp 64500
R1(config-router)# neighbor 203.0.113.2 remote-as 64496
R1(config-router)# address-family ipv4
R1(config-router-af)# neighbor 203.0.113.2 send-community
R1(config-router-af)# neighbor 203.0.113.2 route-map TO-BACKUP out
```

To act on a community you receive, first list it in a community list, then match it in a route map. This raises the local preference for routes the provider tagged `64496:100`:

```text
R1(config)# ip community-list standard CUST permit 64496:100
R1(config)# route-map FROM-ISP permit 10
R1(config-route-map)# match community CUST
R1(config-route-map)# set local-preference 200
R1(config)# route-map FROM-ISP permit 20
```

The last line is a second sequence with no match, so every other route passes unchanged. Without it, the route map's implicit deny would drop them.

To keep a route inside your AS, add the well-known community. The word `additive` keeps communities already on the route; without it the command replaces them:

```text
R1(config-route-map)# set community no-export additive
```

See a route's communities with `show ip bgp 198.51.100.0/24`. The `ASN:value` form displays only after `ip bgp-community new-format` is set.

### Common mistakes

- Setting a community but not configuring `send-community`, so the neighbor never sees it.
- Replacing existing communities when you meant to add one. Use `additive`.
- Copying one provider's community values for another provider. Each provider defines its own.
- Accepting a blackhole or action community from anyone, which lets a mistake or an attacker drop real traffic.
- Ending a route map that should only modify some routes without a final permit sequence, so everything else is denied.

### Key ideas

- A community is a tag on a route that other routers can match and act on, written `ASN:value`.
- Communities have no effect unless a router is configured to act on them and you send them with `send-community`.
- `no-export`, `no-advertise` and `local-AS` are understood everywhere.
- Providers publish their own action communities, and tag routes they send you.
- Large communities carry three 32-bit values so 32-bit AS numbers fit.

### Key terms

- **Community**: a tag on a route that other routers can match and act on.
- **Well-known community**: a community with the same meaning on all routers, such as `no-export`.
- **Large community**: a community made of three 32-bit values.
- **Action community**: a community a provider acts on, such as one that sets local preference.
- **Blackhole community**: a community that asks a provider to discard traffic for a prefix.

## Lesson 3: Multihoming designs and provider-independent space

If a company has one internet provider and that provider has an outage, the company is offline. Multihoming means connecting to more than one provider so that one failure does not cut you off. This lesson walks through the choices, from a single link to two providers, and shows how to control which provider carries your traffic in each direction.

### From one link to two providers

Start with the simplest case, **single-homed**: one link to one provider. A static default route is usually enough, because every packet that does not belong inside your network goes the same way. There is nothing for BGP to decide, and no way to be reached if the provider's link fails.

The next step is **dual-homed to one provider**: two links, often to two different routers of the same provider. A link or router failure no longer breaks you, but a failure inside the provider still does.

**Multihomed** means links to two or more providers. This is where BGP becomes necessary, because now there is a real choice about where each packet should go and the network has to notice when a provider fails. We will follow Example Corp (AS 64500), which has ISP-A (AS 64496) at `203.0.113.1` and ISP-B (AS 64497) at `198.51.100.1`.

### Whose addresses you use

To be reachable through both providers, Example Corp must announce its own address block to both. Where the block comes from matters. **Provider-assigned (PA)** space belongs to the provider and you hold it only while you are its customer. If you announce it through a second provider, that provider's filters may reject it because it belongs to someone else, and if you leave the first provider you must renumber. **Provider-independent (PI)** space is assigned to you directly by a regional internet registry, so you can announce it through any provider. A multihomed network also needs its own public AS number.

### What you receive and what you advertise

For routes you **receive** from each provider there are three options:

- a **default route only**: the simplest and lightest, but the provider decides every destination's path;
- a **default route plus the provider's customer routes**, so traffic to those customers takes the short way;
- a **full table**, every route on the internet. It lets you choose the best exit for each destination, but the router needs enough memory, and the table is large and still growing, so check the current size before buying hardware.

Which option fits depends on the router and the goal. A small office with two providers is usually fine with defaults, and picks the preferred provider with local preference. A network that needs the shortest path to each destination, or that sells services, may take full tables and accept the cost.

For routes you **advertise**, be careful. Advertise only your own prefixes. If you also pass the routes learned from ISP-A to ISP-B, you become a **transit** network between them: ISP-B will send traffic for ISP-A's customers through your links, which you did not intend and may not be paid for.

### Steering traffic out and in

Traffic leaving your network is under your control. You decide which provider's route wins by setting **local preference** on routes as they arrive: higher wins. Setting 200 on ISP-A's routes and 100 on ISP-B's makes ISP-A the preferred exit and ISP-B the backup.

Traffic entering your network is different, because other networks make the choice. You can only influence them, with three tools. **AS-path prepending** adds extra copies of your AS number to the announcement sent to ISP-B, so paths through it look longer and distant networks tend to prefer ISP-A. It is a hint, and a network that sets a high local preference on ISP-B's routes will ignore it. Provider **communities** (lesson 2) can ask a provider to lower its preference. The effect is limited, because the other network decides. The strongest tool is advertising **more-specific prefixes** through the preferred link: routers always prefer the longest matching prefix before they compare any attribute. If you announce `192.0.2.0/24` to both providers and also `192.0.2.0/25` and `192.0.2.128/25` to ISP-A only, traffic for those halves enters through ISP-A, while the /24 keeps your backup path alive.

### Redundancy that is real

Two providers do not guarantee independence, and a design is only as redundant as its weakest shared part. A single edge router is still one device that can fail. Two circuits that share a duct, a building or one exchange point can both be cut by one event. Ask where each path runs before you count it as separate. Ask the providers whether their circuits use different physical routes, whether they buy capacity from the same upstream, and whether your two routers sit in different rooms with separate power. Then test it: pull one link on purpose during a maintenance window and watch that traffic moves and returns. A design that has never been tested is a guess.

### In practice

Prefer ISP-A for outbound traffic. The route maps raise or lower local preference on the routes received from each neighbor:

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

Prevent transit. An AS-path access list with `^$` matches an empty AS_PATH, which means a route that originated in your own AS (or arrived from your own iBGP routers). Only those routes may go out:

```text
R1(config)# ip as-path access-list 10 permit ^$
R1(config)# route-map TO-ISP permit 10
R1(config-route-map)# match as-path 10
R1(config)# router bgp 64500
R1(config-router)# address-family ipv4
R1(config-router-af)# neighbor 203.0.113.1 route-map TO-ISP out
R1(config-router-af)# neighbor 198.51.100.1 route-map TO-ISP out
```

Make inbound traffic prefer ISP-A by prepending on the announcement to ISP-B (this route map would be applied outbound on that neighbor):

```text
R1(config)# route-map TO-B permit 10
R1(config-route-map)# set as-path prepend 64500 64500 64500
```

Check what each provider sends and what you send back. `received-routes` shows what the neighbor sent before your inbound policy, and it only works if `neighbor ... soft-reconfiguration inbound` is configured. Without it, use `routes` to see what you accepted:

```text
R1# show ip bgp summary
R1# show ip bgp neighbors 203.0.113.1 received-routes
R1# show ip bgp neighbors 203.0.113.1 advertised-routes
```

### Common mistakes

- Advertising everything learned from one provider to the other, which makes your network a transit.
- Advertising a PA prefix to a second provider that does not expect it, so it is filtered.
- Expecting AS-path prepending to move inbound traffic by a set amount. It is a hint that other networks may ignore.
- Taking a full table on a router that cannot hold it.
- Counting two links as redundant when they share a cable, a building or one provider router.

### Key ideas

- Single-homed needs no BGP; multihoming across providers does.
- PI space and your own AS number let you announce through any provider; PA space stays with its provider.
- Receive a default, a default plus customer routes, or a full table, depending on how much choice you need and how much your router can hold.
- Advertise only your own prefixes to avoid becoming a transit.
- Outbound traffic is steered with local preference. Inbound traffic is influenced with prepending, communities and more-specific prefixes, of which more-specifics are strongest.

### Key terms

- **Multihoming**: connecting a network to more than one provider.
- **Provider-independent (PI) space**: address space assigned to you by a registry, not by a provider.
- **Provider-assigned (PA) space**: address space assigned by a provider that you hold only while you are its customer.
- **Transit**: carrying traffic between two other networks across your own.
- **AS-path prepending**: adding extra copies of your AS number to make a path look longer.

## Lesson 4: Prefix hygiene with max-prefix, bogon filters and RPKI

BGP works because neighbors believe each other. A neighbor that announces your address block, by mistake or on purpose, can pull your traffic toward itself. This lesson shows the limits and filters every session needs, and how RPKI lets a router check whether a network is allowed to originate a prefix. By the end you should be able to describe the standard defenses and apply them to a session.

### Leaks and hijacks

Two kinds of bad announcement cause most damage. A **route leak** is a route that spreads further than its owner intended. For example, a customer with two providers passes the routes it learned from one provider to the other, and suddenly a large share of internet traffic flows through a small customer link that cannot carry it. A **prefix hijack** is an announcement of someone else's address space, so traffic meant for the real owner goes to the announcer. Both are often accidents, such as a wrong route map or a typo in a prefix, and both can last for hours because the routes spread automatically. The defense is to accept from each neighbor only what that neighbor should be sending. That idea explains every control in the rest of this lesson: a limit on how much, a filter on what, and a check on who.

### Limit what a neighbor can send

The first control is **maximum prefix**. You set how many routes a neighbor may send. If the limit is exceeded, the router logs a warning, or ends the session, depending on the option. This protects your router's memory and stops a neighbor that leaks a full table to you from flooding your network. A sensible limit is above the neighbor's normal count with room to grow, because a limit that is too tight will end the session during normal growth. Review the numbers now and then. If ISP-A normally sends 900 routes and you set 1,000, a small growth will end the session on a busy day. Leave generous headroom above the normal count, and set the warning threshold so that you hear about growth early. (On Cisco IOS the warning threshold defaults to 75 percent of the limit.)

### Filter what should never appear

**Bogons** are prefixes that should never appear on the public internet: private space (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), loopback, link-local, documentation ranges and other reserved blocks. Reject them from every neighbor. Also reject a default route unless you asked the neighbor for one.

Filter by length too. A common convention is to accept nothing longer than `/24` in IPv4 or `/48` in IPv6, because many networks drop longer prefixes, so announcing them gains nothing and only adds to the table.

For customers, filter by ownership: accept only the prefixes the customer is entitled to announce. The list comes from the customer's registrations with the registry, or from asking them for it.

### RPKI: checking who may originate a prefix

Filters need a list somebody maintains, and lists go stale or contain mistakes. **RPKI** (Resource Public Key Infrastructure, RFC 6480) provides cryptographic proof. The holder of an address block publishes a signed record called a **Route Origin Authorization (ROA)**, described in RFC 6482. It says: this prefix, up to this maximum length, may be originated by this AS. For Example Corp it might say `203.0.113.0/24`, maximum length 24, origin AS 64500.

Your router does not check signatures itself. It connects to a **validator**, a server that downloads and checks the signed records, using the RPKI-to-Router protocol (RFC 8210). The validator gives the router a list of valid ROAs. The router then compares each received route with the list (RFC 6811) and gives it one of three states:

| State | Meaning |
| --- | --- |
| valid | a ROA covers the prefix, and the origin AS and length match |
| invalid | a ROA covers the prefix, but the origin AS or the length does not match |
| not found | no ROA covers the prefix |

Note why a route is invalid, because there are two reasons. If the origin AS in the route is not the one the ROA names, someone else is announcing your block. If the origin is right but the prefix is longer than the ROA's maximum length, the announcement is more specific than you authorized, which also stops a hijacker from announcing a small slice of your space. The usual advice is to reject **invalid** routes and accept the other two, because many prefixes still have no ROA, and rejecting not-found would cut off much of the internet. Origin validation has a limit: it checks only who started the route, not whether the AS path is genuine, so someone can still forge a path that ends in the right AS. Other mechanisms for path validation are still under development.

Operators agree on a baseline of good practice in the MANRS programme, which covers filtering, anti-spoofing, coordination and global validation.

### In practice

Limit ISP-A to 1,000 prefixes. The router warns at 80 percent, and if the limit is passed it ends the session and tries again after five minutes:

```text
R1(config)# router bgp 64500
R1(config-router)# address-family ipv4
R1(config-router-af)# neighbor 203.0.113.1 maximum-prefix 1000 80 restart 5
```

A prefix list can reject bogons and prefixes longer than /24. The sequences are read in order, and the first match wins. This list is a short example, not the complete bogon list, so build the full one from a maintained source:

```text
R1(config)# ip prefix-list BOGONS seq 5 deny 10.0.0.0/8 le 32
R1(config)# ip prefix-list BOGONS seq 10 deny 172.16.0.0/12 le 32
R1(config)# ip prefix-list BOGONS seq 15 deny 192.168.0.0/16 le 32
R1(config)# ip prefix-list BOGONS seq 20 deny 0.0.0.0/0
R1(config)# ip prefix-list BOGONS seq 25 deny 0.0.0.0/0 ge 25
R1(config)# ip prefix-list BOGONS seq 100 permit 0.0.0.0/0 le 24
```

Sequence 20 denies the default route, sequence 25 denies anything longer than /24, and sequence 100 permits everything else up to /24. Apply it with `neighbor 203.0.113.1 prefix-list BOGONS in`.

Point the router at a validator and drop invalid routes. The exact commands vary by IOS version, so check yours:

```text
R1(config)# router bgp 64500
R1(config-router)# bgp rpki server tcp 192.0.2.50 port 323 refresh 600
R1(config)# route-map FROM-ISP deny 10
R1(config-route-map)# match rpki invalid
R1(config)# route-map FROM-ISP permit 20
```

Review the results with `show ip bgp rpki table` and `show ip bgp rpki servers`. Do the same for your own prefixes: before you announce a new one, create its ROA with your registry, otherwise networks that reject invalid routes may reject yours.

### Common mistakes

- Not setting `maximum-prefix`, so one leaking neighbor fills the table.
- Setting it too tight, so normal growth ends the session.
- Rejecting a prefix with no ROA. Not found is normal for networks that have not published one.
- Publishing a ROA with a wrong maximum length or AS number, so your own route becomes invalid.
- Treating RPKI as a complete defense. It checks the origin, not the whole path.

### Key ideas

- A leak spreads a route too far; a hijack announces someone else's prefix.
- `maximum-prefix` limits what a neighbor may send, and filters reject bogons, default routes and over-long prefixes.
- A ROA binds a prefix and maximum length to an origin AS, and a validator feeds the checked list to the router.
- Routes are valid, invalid or not found; reject invalid and accept the rest.
- Origin validation does not prove the whole path.

### Key terms

- **Route leak**: an announcement spreading further than its owner intended.
- **Prefix hijack**: an announcement of someone else's address space.
- **Bogon**: a prefix that should not appear on the public internet.
- **RPKI**: the system of signed records that ties address space to the networks allowed to originate it.
- **ROA**: a Route Origin Authorization, which names the prefix, its maximum length and the permitted origin AS.

## Lesson 5: BGP convergence with BFD, timers and graceful restart

When a link fails, how long does it take for traffic to move to the backup? For BGP the honest answer is often minutes, and a business that depends on the internet link may not accept that. This lesson explains why BGP is slow to notice and settle, and the tools that speed it up: BFD, shorter timers and tuned update intervals. It also covers graceful restart, which does the opposite job: it keeps traffic flowing while a router restarts.

### Why BGP notices failures slowly

A BGP neighbor is declared dead when no message arrives for the **hold time**. Neighbors exchange small **keepalive** messages to show they are still there. On Cisco IOS the defaults are a keepalive of 60 seconds and a hold time of 180 seconds, and the two sides use the lower hold time they offer. A neighbor that fails silently can therefore carry traffic into a black hole for up to three minutes.

There is one shortcut. On a directly connected eBGP link, `bgp fast-external-fallover` (on by default) resets the session as soon as the interface goes down, with no waiting for the hold time. It does not help when the link stays up but the far end fails, for example when a switch or a provider's network sits between the two routers and the cable stays lit.

### BFD: a fast failure detector

**Bidirectional Forwarding Detection (BFD)**, described in RFC 5880, is a lightweight protocol that runs between two neighboring routers and checks that traffic can flow between them. It sends a tiny packet every few hundred milliseconds, and if a set number in a row are missed, it declares the path down. A routing protocol registered with BFD, such as BGP or OSPF, is told at once and tears down its session. Detection takes well under a second instead of minutes. BFD does not replace BGP. It is only a failure detector that other protocols use.

Example Corp's R1 has a link to ISP-A over a switch, so a failure beyond the switch will not bring R1's interface down. With the BFD interval at 300 milliseconds and a multiplier of 3, three missed packets, about 900 milliseconds, mean failure. Both routers must run BFD with compatible settings, so BFD with a provider needs their cooperation.

### Shorter timers and update intervals

The alternative to BFD is to shorten the BGP timers: a keepalive of 10 and a hold time of 30 seconds detect failure in half a minute. This costs more control traffic, some providers require their own values, and it is still far slower than BFD, so it is the second choice.

After detecting a failure, BGP still has to withdraw the routes, recalculate and tell its neighbors, and a **minimum route advertisement interval** limits how often updates go out. Cisco defaults are 30 seconds for eBGP and 0 for iBGP neighbors. Lowering it speeds convergence but produces more update churn, which a router with a full table may struggle to absorb, so change it only where the extra speed is worth it. A router holding a full internet table also takes time to process a big change, so convergence also depends on having enough CPU and memory.

### Graceful restart: keeping traffic flowing

A different problem is a router that restarts its BGP process but keeps forwarding packets, as many routers with separate control and forwarding planes can do. Without help, its neighbors would see the session drop, withdraw its routes and send traffic elsewhere for no reason. **Graceful restart**, defined in RFC 4724, lets the neighbors mark the router's routes as **stale**, keep using them for a limited time, and wait for the session to come back. If the router returns in time, no traffic is lost.

Graceful restart and BFD pull in opposite directions. BFD declares a neighbor dead quickly, while graceful restart tries to keep it alive. Decide which matters on each link. Graceful restart suits a router with a redundant control plane that really keeps forwarding. BFD suits a path where a fast switch to another link is better than waiting.

### Route flap damping

**Route flap damping** was once used to calm routes that kept changing, by suppressing a route that flapped too often. The original settings turned out to punish well-connected networks. A link bounce makes many routers send many updates, and that burst can make a well-behaved route look unstable, so a legitimate route stays suppressed long after the problem is fixed and a short outage becomes a long one. Many operators therefore turned damping off. RFC 7196 recommends changing a few of the constants, mainly a much higher suppress threshold, so damping catches only long-lasting churn. If you use it at all, use those gentler values, and do not apply it to routes that matter more than the instability does.

### In practice

Enable BFD on the interface and tie the BGP neighbor to it:

```text
R1(config)# interface GigabitEthernet0/0
R1(config-if)# bfd interval 300 min_rx 300 multiplier 3
R1(config)# router bgp 64500
R1(config-router)# neighbor 203.0.113.1 fall-over bfd
```

Check BFD and the BGP session. The BFD table shows whether the neighbor is up, and the BGP detail shows whether BFD is in use:

```text
R1# show bfd neighbors
R1# show ip bgp summary
R1# show ip bgp neighbors 203.0.113.1 | include BFD
```

Change the timers for one neighbor, keepalive 10 and hold time 30:

```text
R1(config-router)# neighbor 203.0.113.1 timers 10 30
```

Turn on graceful restart for the BGP process and see what a neighbor negotiated:

```text
R1(config-router)# bgp graceful-restart
R1# show ip bgp neighbors 203.0.113.1 | include Graceful
```

Then test. Shut the link, time how long the failover takes, and write the number down so you can compare it with the next change you make.

### Common mistakes

- Relying on the default hold time on a link where a failure will not bring the interface down.
- Enabling BFD on one router only. Both ends must run it.
- Setting BFD intervals so tight that a busy CPU or a short link blip tears down sessions.
- Using graceful restart and BFD together without deciding which behavior you want.
- Lowering timers on a link where the provider requires its own values.
- Turning on route flap damping because it sounds safe.

### Key ideas

- BGP's default hold time of 180 seconds means a silent failure takes up to three minutes to notice.
- BFD detects a failed path in under a second and tells BGP to drop the session.
- Shorter timers and a shorter advertisement interval help, at the cost of more traffic.
- Graceful restart keeps traffic flowing on stale routes while a router restarts; it conflicts with BFD's fast failure detection.
- Route flap damping with its old settings harms well-behaved routes; RFC 7196 recommends gentler values.

### Key terms

- **Hold time**: the time BGP waits without a message before it declares the neighbor dead.
- **Keepalive**: the periodic message that shows a BGP neighbor is still there.
- **BFD**: Bidirectional Forwarding Detection, a fast protocol for finding failed forwarding paths.
- **Graceful restart**: a feature that lets neighbors keep forwarding on stale routes while a router restarts its BGP process.
- **Route flap damping**: a method of suppressing routes that keep changing.
