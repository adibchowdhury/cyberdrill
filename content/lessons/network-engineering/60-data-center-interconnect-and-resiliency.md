# Module 60: Data Center Interconnect and Resiliency

Large organizations run more than one data center so that the loss of a building, a power feed or a provider does not stop the business. This module covers how two sites share the work, how they are linked, why stretching Layer 2 between them is risky, how traffic moves when one site fails, and how to prove all of it with a test. Addresses, AS numbers and names are invented examples from documentation ranges.

## Lesson 1: Active/active vs active/standby sites

A single data center, however well built, sits in one building on one power grid with a handful of network providers. A fire, a flood, a failed cooling system or a cut fiber can take all of it away at once, and with it every application that runs there. Organizations that cannot accept that risk run a second data center. The next question is how the two sites share the work, and the answer shapes the network, the cost and how a failure feels to users. By the end of this lesson you should be able to explain the two main models, the two numbers that drive the choice, and the problems that data and the link between the sites create.

### Two ways to use a second site

In an **active/standby** design, one site serves all users. The other site, the standby, holds copies of the data and a set of servers that are ready but idle, often a smaller set than the primary's. When the primary fails, the standby is promoted: databases are switched to accept writes, applications are started and users are pointed at the standby. This is simpler and cheaper, because the standby needs less equipment and the applications do not have to be built for two live sites. The drawbacks are that failover takes minutes to hours, and that a standby which is never used in daily operation tends to drift out of date, which is how plans fail on the day they are needed.

In an **active/active** design, both sites serve users at the same time. Losing one site removes half the capacity but does not start from zero, so recovery is quicker and the second site is proven every day because real traffic uses it. The price is complexity. Applications and data stores must tolerate being live in two places at once, and the network must steer users to a site and keep working when one disappears.

Be wary of the label. An online shop might run its web servers active/active but its order database in only one place. The service is then active/active at the web tier and active/standby where it matters most, and the failover time is set by the database.

### Two numbers decide the design

Two figures, agreed with the business before the design starts, drive these choices. The **recovery time objective (RTO)** is how long the business can be without the service. The **recovery point objective (RPO)** is how much recent data it can afford to lose, measured as time. An RTO of 15 minutes means the service must be back within a quarter of an hour. An RPO of 30 seconds means that after recovery, at most the last 30 seconds of changes may be missing.

Designs follow from these numbers, not the reverse. An RTO of 24 hours can be met with an active/standby site and restored backups. An RTO of one minute needs active/active and automated steering of traffic. Asking for tighter numbers than the business needs only adds cost.

### Capacity: paying for the spare

If each site must carry the whole load alone, you are buying twice the capacity you use on a normal day. Many organizations accept degraded service during a failure instead. They size each site for, say, 70 percent of peak load, and agree which features switch off, or which batch jobs wait, when only one site is left. Whatever you choose, write it down. A site that is quietly 90 percent loaded in normal times cannot absorb a failed neighbour's traffic, and the failure becomes a second outage.

### Data replication and distance

Servers can be rebuilt, but data has to be copied continuously. There are two methods. With **synchronous replication**, a write is confirmed to the application only after both sites have stored it. The RPO is close to zero, but every write waits for a round trip between the sites. Light in fiber travels about 100 km in half a millisecond, so two sites 800 km apart add about 8 ms to each write before any equipment delay, and a busy database slows down noticeably. Synchronous replication is therefore used between sites that are close together.

With **asynchronous replication**, the write is confirmed locally and copied to the other site afterwards. It works over any distance and does not slow the application, but if the primary fails, the changes not yet copied are lost, which is the RPO. The distance between the sites, and the replication method that the distance allows, set a hard limit on how small the RPO can be.

### Split brain and the witness

Suppose the link between the sites fails while both sites stay up. Each site sees that the other has gone quiet and may decide it is the sole survivor and start accepting writes. Now both hold different versions of the data, and reconciling them can be painful or impossible. This is **split brain**. The standard defence is a third party, a **witness** or quorum device placed in a third location, that both sites can reach. A site continues only if it can reach the witness, or a majority of the voters, and the other site stops. The witness must not share a failure with either site, or it protects nothing.

### How users reach the right site

Users find the right site through a mechanism that can change quickly, because a fixed address in the application would tie them to one building. Options are DNS and global server load balancing, which answer with the address of a healthy site, anycast addresses announced from both sites, or BGP route advertisements that move a prefix between sites. Each has a different speed and a different failure mode: DNS depends on caches expiring, anycast and BGP depend on routing converging, and all of them depend on health checks that decide when a site counts as down. Lesson 4 returns to these as failover tools.

### In practice

An online shop runs its web tier active/active across two sites, behind a global load balancer that answers DNS queries with the address of the nearest healthy site. Its order database is active/standby with asynchronous replication, because the sites are 800 km apart. The business accepted an RPO of about 30 seconds and an RTO of 15 minutes for the database, and the network design follows from those numbers: the replication link must have enough bandwidth to keep the lag under 30 seconds at the busiest hour, and the failover steps for the database must complete in under 15 minutes, including the time to notice the failure.

### Common mistakes

- Calling a design active/active when the database can only run in one place.
- Building two sites and never checking that the second can actually carry the load.
- Choosing synchronous replication between sites far enough apart that the round trip slows every transaction.
- Forgetting the witness, so a link failure creates two sites that both think they are in charge.

### Key ideas

- Active/standby uses one site at a time and is simpler, with slower recovery. Active/active uses both at once and recovers faster, with more complexity.
- RTO and RPO are set by the business and decide the design.
- Capacity planning decides whether one site can carry the whole load or only a degraded service.
- Synchronous replication gives a near-zero RPO but is limited by distance. Asynchronous replication works at any distance and can lose recent changes.
- A witness in a third location stops both sites claiming to be the survivor.

### Key terms

- **RTO**: recovery time objective, how long the service may be down.
- **RPO**: recovery point objective, how much recent data may be lost.
- **Active/active**: both sites serve users at once.
- **Active/standby**: one site serves, the other waits.
- **Split brain**: two sites each acting as the sole survivor.
- **Witness**: a third-party device or site that decides which site continues.

## Lesson 2: DCI options: EVPN multi-site, dark fiber and DWDM awareness

Two sites that share work need a link between them, and the link is the most expensive and most failure-prone part of the design. **Data center interconnect (DCI)** is the name for the links and protocols that connect data centers. The options differ in who owns the transport, which layer they carry and how much of one site's trouble can reach the other. After this lesson you should be able to describe the main options, say when each suits a design, and ask the right questions about the physical path.

### Owning the glass: dark fiber

The most direct option is **dark fiber**, which means unused optical fiber that you lease or own and light with your own optics. You decide the speed by choosing the transceivers, you control latency, and nobody else shares the path. It is the simplest to reason about, because it behaves like a very long cable. Its limits are availability, cost and distance: fiber may not exist between your sites, leasing is a long-term commitment, and an optic can reach only a certain distance before the signal needs amplifying. Standard optics are specified for distances from a few hundred meters to tens of kilometers, and longer spans need amplification.

### Many circuits on one fiber: DWDM

Fiber is expensive to lay, so carriers place many signals on one pair using **dense wavelength division multiplexing (DWDM)**. Each signal travels on its own wavelength, which is a color of light, and a single pair can carry dozens of wavelengths, each able to run at 100 Gbps or more. Special equipment combines the wavelengths at one end and separates them at the other, and amplifiers along the way extend the reach to hundreds or thousands of kilometers.

A network engineer usually does not operate the optical layer, but must understand what it means for a design. A "circuit" you buy may be one wavelength on a shared system, and two circuits from one provider may ride the same fiber in the same duct. The optical path, not your router, may be where the failure happens, and the router sees only that the link went down.

### Buying a service

Instead of owning the glass, many organizations buy a service from a carrier: an Ethernet private line or a pseudowire, which carries layer 2 frames between sites, or an MPLS layer 3 VPN, which routes between them. You get a handoff port and an agreement on bandwidth, latency and availability, and the carrier looks after the transport. The trade-off is less control and the need to check what the contract promises, including how fast the carrier repairs faults and what happens to the service when the carrier does maintenance. Ask also whether the circuit is delivered over a path that can reroute, because a protected path may switch in milliseconds while an unprotected one stays down until a technician arrives.

### What runs over the link

The link carries either routed or switched traffic. The simplest design is **routed DCI**: a layer 3 link with a routing protocol, most often BGP, and different subnets at each site. Applications find each other by name. Faults stay inside their own site, because routers do not forward broadcasts. It is the design to prefer unless something requires otherwise.

When layer 2 and layer 3 services must span sites, **EVPN multi-site** is the modern approach. Each site is its own VXLAN EVPN fabric, which you met earlier in this path, with its own underlay and its own control plane. A pair of **border gateways** in each site connects to the other site. The gateways exchange EVPN routes and re-encapsulate traffic as it passes between fabrics. Because each site keeps its own underlay and failure domain, a loop or a flood in one fabric does not travel unchecked into the other.

### Encryption and diversity

Traffic between buildings may cross a provider's equipment or a public route, so it is worth protecting. **MACsec** encrypts a layer 2 link hop by hop at line rate, and **IPsec** encrypts at layer 3 and can run over any IP path, including the internet. Even when you own the fiber, encryption protects against a tap at a splice point and satisfies many compliance rules.

Redundancy needs real diversity. Two circuits that run through the same conduit, or from the same provider on the same route, fail together when a digger cuts the duct. Ask for the physical route of each circuit, and for separate paths and separate providers where the budget allows. Ask the provider in writing whether the circuits share any ducts, buildings or equipment.

### In practice

Two sites 40 km apart lease two dark fiber pairs on different routes and run 100 Gbps optics over them. Each site is a VXLAN EVPN fabric, and a pair of border gateways in each site connects to the other over those links. A backup IPsec tunnel over the internet carries only routing and management traffic if both fiber paths fail. The design review includes a diagram showing each circuit's physical route, so that nobody believes two circuits are independent when they run through the same street.

Latency is a design input too. Light travels about 1 ms round trip per 100 km of fiber, so at 40 km the round trip adds 0.4 ms from the glass alone. Measure the real figure with a ping across the link once it is live, and compare it with the provider's stated latency.

### Common mistakes

- Treating two circuits from one provider as redundant without checking that they use different physical paths.
- Extending a single flat fabric across sites so that one fault can affect both.
- Ignoring latency: light travels about 1 ms of round-trip time per 100 km of fiber, before any equipment delay.
- Leaving DCI traffic unencrypted because "it is our own fiber".

### Key ideas

- Dark fiber gives control and simplicity at the cost of availability, price and reach. DWDM puts many wavelengths on one fiber pair, so a circuit may share glass with others.
- Provider services trade control for convenience and need a clear contract.
- Routed DCI with BGP is the simplest and keeps faults contained. EVPN multi-site connects separate fabrics through border gateways and keeps each site's control plane separate.
- MACsec and IPsec protect traffic between buildings.
- Diversity means separate physical paths, not just separate circuit numbers.

### Key terms

- **DCI**: links and protocols that connect data centers.
- **Dark fiber**: unlit fiber you light with your own optics.
- **DWDM**: carrying many wavelengths over one fiber pair.
- **Border gateway**: a device that connects an EVPN fabric to other sites.
- **MACsec**: layer 2 encryption on a link.

## Lesson 3: Stretching L2 and why to avoid it

Suppose a database cluster needs its servers to share one subnet, or a legacy application has an IP address written into its configuration. Moving a server to the second site and keeping its address seems to require the VLAN to exist at both sites. Stretching a VLAN or subnet across the DCI link makes this possible, and it looks convenient. The price is that two separate failure domains become one. This lesson explains what a stretched layer 2 network carries, what can go wrong, how to reduce the risk when you cannot avoid it, and what to do instead.

### What a stretched VLAN really carries

A VLAN is a single broadcast domain, which you met in the switching modules: a broadcast sent by one host reaches every host in the VLAN. When the VLAN is stretched, the DCI link carries all the traffic that a layer 2 network floods, collectively called **BUM traffic**, for broadcast, unknown unicast and multicast. Examples are ARP requests, frames for a destination that no switch has learned yet, and discovery protocols.

This means a fault in one site is no longer local. A host stuck in a loop of broadcasts, a mis-patched cable that forms a switching loop, or a failing network card that floods frames now sends that noise across the DCI link into the other site. A layer 2 loop is among the most damaging outages a data center can have, because broadcast frames multiply until they saturate every link in the domain, and the loop can take down both sites at the same moment that you needed one of them to survive.

### Spanning tree across two sites

Classic layer 2 networks prevent loops with spanning tree, which blocks redundant links. If one spanning tree covers both sites, a topology change in site A, such as a link flapping, can make switches in site B flush their address tables and re-learn, which causes a burst of flooding and short outages. Running a single spanning tree instance across a DCI link ties both sites' stability together. The usual rule is to keep spanning tree local to each site, and to carry the stretched VLAN over a technology such as EVPN that does not extend spanning tree across the link.

### Traffic tromboning

A second problem concerns the default gateway, the router that a server uses to leave its subnet. Imagine a server moves from site A to site B but its gateway still lives in site A. Every packet that the server sends to another subnet must cross the DCI link to reach the gateway, and then return across it to a destination that may be in site B. Traffic takes a long detour out and back, like the slide of a trombone, and the link carries every flow twice. This is **tromboning**. It adds latency and consumes DCI bandwidth.

An EVPN fabric avoids it with a **distributed anycast gateway**: every leaf switch, at both sites, answers for the same gateway IP address and MAC address locally. A server uses its local gateway wherever it is, and traffic leaves the site closest to it.

### Reducing the risk when you must stretch

EVPN also contains some of the damage. With ARP suppression, a leaf answers ARP requests from entries it has already learned, so ARP broadcasts are not flooded across the DCI. Storm control, which Cisco applies on fabric and DCI interfaces, rate-limits BUM traffic so a runaway host cannot flood without limit, and multi-site designs replicate BUM traffic across the DCI by ingress replication rather than extending the multicast of one site into the other. These measures help, but none removes the basic fact that the stretched VLAN is one shared failure domain.

### Why people still do it, and what to do instead

There are real reasons. Some clusters need a shared subnet to hold a floating address. Some legacy applications cannot change their address. Live migration of a virtual machine between sites is easier if the address stays the same. If you must stretch, stretch only the specific VLANs that need it, and never all of them.

The alternative is **routed layer 3 between sites**. Each site has its own subnets, and applications find each other by name through DNS or a load balancer rather than by a fixed address. To fail over, you change what the name points to. A fault in one site stays in that site, and the DCI link carries only routed traffic. This takes work: applications must be able to cope with a new address, and DNS TTLs and cached answers must be managed, which lesson 4 covers. But it keeps the two sites independent, which is what a disaster recovery design is for.

### In practice

A team stretched one VLAN between two sites for a legacy database cluster, and over time more VLANs were added "just in case". To see what actually crosses, they checked the EVPN fabric on a Cisco NX-OS border gateway:

```text
show nve vni
show bgp l2vpn evpn summary
show l2route evpn mac all
```

`show nve vni` lists the VXLAN network identifiers and their state: layer 2 VNIs correspond to VLANs extended by the fabric, and layer 3 VNIs to routing instances (VRFs). `show bgp l2vpn evpn summary` shows the EVPN BGP sessions to the other site and whether they are established. `show l2route evpn mac all` lists the MAC addresses the fabric has learned, and where they live. The output of the first command showed 40 extended VLANs, where only two were needed. The team removed the other 38 from the multi-site configuration, and turned on ARP suppression and storm control for the remaining two. Command names and output differ on other platforms, so check your vendor's documentation.

### Common mistakes

- Stretching every VLAN "just in case".
- Leaving the default gateway in one site so that moved servers trombone traffic.
- Running a single spanning tree instance across both sites.
- Treating a stretched subnet as a disaster recovery plan, when it makes a single fault spread to both.

### Key ideas

- A stretched VLAN carries BUM traffic across the DCI link, so one site's loop or storm can reach the other.
- Spanning tree across two sites ties their stability together. Keep it local to each site.
- Tromboning happens when a moved server's gateway stays far away. A distributed anycast gateway removes it.
- ARP suppression, BUM replication control and storm control reduce the risk but do not remove the shared failure domain.
- Prefer routed layer 3 between sites and name-based failover. If you must stretch, stretch only the VLANs that need it.

### Key terms

- **BUM traffic**: broadcast, unknown unicast and multicast frames.
- **Tromboning**: traffic taking a long detour through a distant gateway.
- **Anycast gateway**: the same gateway address answered locally at every site.
- **Failure domain**: the set of things one fault can take down.
- **Storm control**: a limit on the rate of broadcast or unknown-unicast traffic on a port.

## Lesson 4: Disaster recovery network failover

When a site is lost, the servers at the other site can start only if users, and each other, can reach them. That is the network's part of failover: moving users' traffic to the surviving site and keeping the supporting services reachable. Servers are only half of recovery. This lesson follows one failure through the network, from detection to steering, and lists the dependencies that people forget.

### Steering traffic with BGP

Take a company with two sites that advertises its public prefix 198.51.100.0/24 to the internet with BGP, the routing protocol that connects networks. Both sites advertise the prefix, but they make one site more attractive. The primary site advertises it normally, and the DR site advertises it with its own AS number repeated several times in the path, which is called **AS-path prepending** and makes that path look longer, so routers elsewhere prefer the primary. Another method is to advertise a more specific prefix from the primary, such as two /25 halves, because routers always choose the most specific match. Some providers also offer BGP communities that let you set the preference inside their network. Traffic goes to the preferred site. A setting called **local preference** is often mentioned too, but it is honored only inside your own AS, so it steers your outgoing traffic and not what other networks send to you.

When the primary site fails, its advertisement disappears, and routers across the internet start using the path through the DR site. Nobody has to change an address or move a server's configuration at that moment, which is why BGP is the cleanest way to fail over a public service, provided the company owns provider-independent address space and has BGP sessions with its providers.

### Noticing the failure quickly

The speed of failover is set by how soon the failure is detected. BGP's own timers are slow: a neighbor is declared dead only after the hold time expires, which is 180 seconds by default in Cisco software (other platforms use other defaults) unless you shorten it. **BFD (Bidirectional Forwarding Detection, RFC 5880)** is a lightweight protocol that two systems use to send frequent small control packets, so a failed link or path can be detected much faster than with routing-protocol hellos. The detection time depends on the interval and multiplier you configure; Cisco's example of 50 ms with a multiplier of 5 gives a quarter of a second. When BFD declares the path down, it signals BGP, and BGP removes the routes learned through that neighbor.

### DNS failover and the cache

Some services fail over by changing a DNS answer rather than a route, as the global load balancing lesson showed. The change takes effect only as fast as the record's **TTL** and the clients that cache it. If a record has a TTL of one hour, users may keep going to a dead address for an hour. Lower the TTL before a planned failover test, and remember that some clients ignore low values, so test the real behavior. Raise it again afterwards, because a very short TTL multiplies the number of queries your DNS servers must answer.

### The things that must also be there

A DR site can have exact copies of the servers and still be useless. Applications depend on supporting services: DNS to resolve names, directory services to authenticate users, NTP for accurate time, a certificate authority and valid certificates, logging and monitoring, and often a license server. If the DR site cannot resolve names or sign anyone in, the application starts and nobody can use it. Make a list of every dependency for each application, and confirm that each one has a working instance at the surviving site, with its own data and its own address.

Firewalls need the same attention. Firewall connection tables are often not shared between sites, so existing sessions may break at failover and users have to reconnect; check what your firewall supports. Rules and NAT entries must exist at both sites, and be kept in sync, or the DR firewall will drop traffic that the primary allowed.

### Addressing and failback

Decide beforehand whether the DR site uses the same addresses as the primary or different ones. The same addresses need routing changes, such as advertising the subnet from the DR site, but applications keep working unchanged. Different addresses need DNS and application changes, which take longer and can be missed.

Returning to the primary site, the **failback**, is a second change with its own risk. Do not let it happen automatically the moment the primary comes back. A site that returns while its data is stale or half-synchronised can cause a second outage, and a service that flaps between sites is worse than one that stays put. Plan the failback as a controlled change in a window, after data has been synchronised and checked.

### The runbook

Finally, write it all down in a **runbook**: who decides to fail over, the exact steps in order, how to verify each step, and how to undo it. The decision itself needs an owner, because during a real incident people hesitate, and the cost of waiting is measured in the RTO. Keep the runbook where it can be read even when the primary site is gone, and not only on a server at the site that has failed. Print it or store it with the on-call team, and review it after every test, because steps go out of date when systems change.

### In practice

The primary site advertises 198.51.100.0/24 normally and the DR site advertises the same prefix with its AS number prepended three times, so the primary path is preferred. On the Cisco IOS XE router at the primary, BFD is enabled on the BGP session so a dead link is noticed quickly:

```text
router bgp 64500
 neighbor 203.0.113.2 remote-as 64501
 neighbor 203.0.113.2 fall-over bfd
```

The first line enters BGP configuration for AS 64500, the second defines the neighbor at 203.0.113.2, and `fall-over bfd` tells BGP to drop the session as soon as BFD reports the path down. BFD also has to be configured on the interface, with its own timers, so check your platform's documentation. When the primary site is lost, the DR site's advertisement becomes the best path, and users' traffic arrives there after BGP reconverges. The runbook then lists the checks for DNS, authentication and the load balancer, in that order.

### Common mistakes

- Testing server recovery but not the routing and DNS that send users to it.
- Setting BGP timers or DNS TTLs so long that failover takes far longer than the RTO.
- Forgetting that firewall rules or NAT entries exist only at the primary site.
- Failing back automatically so the service flaps between sites.

### Key ideas

- BGP moves a prefix between sites. Preference comes from AS-path prepending, a more specific prefix or provider communities. Local preference only steers your own outbound traffic.
- BFD can detect failures in well under a second, depending on its timers, and signals BGP. BGP timers alone are slow.
- DNS failover is limited by TTL and client caches.
- The surviving site needs DNS, directory, time, certificates, firewalls and logging, not only application servers.
- Failback is a separate, planned change, and a runbook says who decides and what to do.

### Key terms

- **BFD**: a protocol for fast link failure detection.
- **TTL (DNS)**: how long a resolver may cache an answer.
- **AS-path prepending**: repeating an AS number in a BGP path to make that path less attractive.
- **Local preference**: a BGP setting that ranks paths inside one AS and does not leave it.
- **Failback**: returning service to the primary site after recovery.
- **Runbook**: the written, step-by-step procedure for a task.

## Lesson 5: Test a site failover

A failover plan that has never been tested is a guess. The routing may not move, the DR site may lack a dependency, or the people involved may not know the steps. A test finds those problems while the cost of finding them is small. This lesson explains how to plan and run a controlled failover test, what to measure, and how to turn the result into improvements. It is the lesson the project for this module asks you to put into practice.

### Decide what you are testing

Agree the scope first. A test can fail over one application, the network of one site, or the whole site. Start small and grow: a test that shuts down one routing session tells you much about the network and risks little, while pulling the power on a whole site needs much more preparation and approval. Write the goal in measurable terms, for example "users reach the shop at site B within 15 minutes, with no manual DNS changes". A goal like "check that DR works" cannot be passed or failed. Include what counts as success for each part: the route, the name resolution, the login and the business transaction.

### Get approval and prepare the way back

A real failover test can cause a real outage, so treat it as a change. Use the change process, tell everyone who will be affected, choose a window, and name the person who can call a stop. Agree in advance the point at which you stop and roll back, such as "if the application is not serving at site B 30 minutes after the failure, we undo the change". Have the rollback steps written and ready, and be sure that the people who must run them are present. Testing without a rollback plan turns a test into an incident.

### Record the starting point

Before you change anything, capture the **baseline**: routing tables, BGP neighbors, DNS answers, the path users take and key metrics such as response time and error counts. Take screenshots or save command output with timestamps. Without a "before", you cannot show what changed, and you cannot tell whether the system returned to normal after the test. The same commands you run to take the baseline are the ones you run again at the end, so choose them carefully and keep a list. Include the number of routes your routers hold, which neighbors are up, and which sessions the firewalls are tracking.

### Cause the failure the way it really happens

Choose a way of failing the system that matches a real failure. Shutting down a BGP session or a DCI interface tests the network's response, and is easy to reverse. Powering off a firewall pair or a core switch is closer to an equipment failure. Pulling power from a whole site is the largest test and belongs at the end of a series of smaller ones. Try to avoid telling the monitoring and support teams exactly what you will do and when, if the test is meant to measure how fast they notice, but do tell the owners of the change.

### Measure the times

Note the time at each step: when the failure was caused, when monitoring raised an alert, when traffic started to arrive at the other site, and when the service actually worked for users. The gaps between these times are your measured detection time and recovery time. Compare the recovery time with the RTO that the business agreed. A result of "traffic moved in 40 seconds, but logging in took ten minutes" is useful, because the second number is what users feel.

### Check from the user's side

A green dashboard inside the data center does not prove that users can get in. Test from outside, from a host on the internet or a branch office, and walk through a real task, such as signing in and placing an order. Check from more than one network, because routing and DNS can differ between them. Where possible, run the test under realistic load as well as in a quiet period, since a DR site that works for one tester may not carry a hundred users.

### Write it up and repeat

When the test is over, restore the original state and confirm it. Then write a short report: what worked, what failed, what was done by hand, how long each step took, and a list of actions, each with an owner and a date. The most valuable findings are usually surprises, such as a dependency nobody listed. Fix the findings and repeat the test, because a fix that is not tested is another guess. Repeat on a schedule, since networks and applications change continually. Teams sometimes call a planned exercise like this a **game day**.

### In practice

In a maintenance window, shut down the BGP session on the primary site's edge router to the provider, and watch the routes move:

```text
router bgp 64500
 neighbor 203.0.113.2 shutdown
```

The `shutdown` line stops that BGP session, so the primary's route disappears without anyone touching a cable. Then verify from the DR side and from an outside test host:

```text
show ip bgp summary
show ip route 198.51.100.0
```

```bash
ping -c 5 198.51.100.10
mtr -r -c 20 198.51.100.10
dig +short shop.example.com
```

`show ip bgp summary` lists the BGP neighbors and their state, and `show ip route 198.51.100.0` shows which path the router now uses for the prefix. `ping -c 5` sends five echo requests and shows whether the address answers. `mtr -r -c 20` runs a report of 20 probes along the path, so you can see where it ends, which should now be at the DR site. `dig +short` prints just the DNS answer. When the checks are done, remove the `shutdown` and confirm that the primary comes back as expected.

The report might record that traffic moved in 40 seconds, but the application login failed for ten minutes because the DR site could not reach the directory service. Only a test would reveal this, and the action is to add a directory server at the DR site and test again.

### Common mistakes

- Running a test with no rollback step or no one watching.
- Counting a failover as a pass because the routes moved, without checking the application end to end.
- Testing only in a quiet period and never under realistic load.
- Fixing the findings but never repeating the test.

### Key ideas

- A failover test proves recovery, and a plan that is not tested is a guess.
- Set a measurable goal, get approval, agree the stop point and have the rollback ready.
- Capture a baseline first, and simulate the failure the way it would really happen.
- Time each stage and compare recovery with the RTO. Check from the user's side, not only from inside.
- Write up the findings with owners and dates, fix them and test again, on a schedule.

### Key terms

- **Failover test**: a controlled exercise that proves recovery works.
- **Baseline**: the recorded normal state used for comparison.
- **Rollback**: the steps that return the system to its earlier state.
- **Game day**: a planned exercise where a team practices responding to a failure.
