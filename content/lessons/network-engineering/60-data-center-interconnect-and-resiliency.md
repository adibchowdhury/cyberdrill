# Module 60: Data Center Interconnect and Resiliency

Large organizations run more than one data center so that the loss of a building, a power feed or a provider does not stop the business. This module covers how two sites share the work, how they are linked, why stretching Layer 2 between them is risky, how traffic moves when one site fails, and how to prove all of it with a test. Addresses, AS numbers and names are invented examples from documentation ranges.

## Lesson 1: Active/active vs active/standby sites

Two sites can share a workload in two broad ways. The choice shapes the network, the cost and how a failure feels to users.

### Key ideas
- **Active/standby.** One site serves users. The other holds copies of the data and a ready, often smaller, set of servers. On failure the standby is promoted. It is simpler and cheaper, but failover takes minutes to hours and the standby is rarely exercised.
- **Active/active.** Both sites serve users at the same time. Losing one site halves capacity but does not start from zero, so recovery is faster. It needs applications and data stores designed for it, and it costs more.
- **RTO and RPO.** The recovery time objective (RTO) is how long the business can be without the service. The recovery point objective (RPO) is how much recent data it can afford to lose. They set the design, not the other way round.
- **Capacity.** If each site must carry the whole load alone, you are paying for 200 percent of the capacity you use. Many designs accept degraded service during a failure instead.
- **Data replication.** Synchronous replication confirms a write at both sites, so RPO is near zero, but every write waits for the round trip between them. That is why it is limited to short distances. Asynchronous replication confirms locally and copies later, so it works over any distance but can lose the last few seconds or minutes.
- **Split brain.** If the link between sites fails while both stay up, each may decide it is the only survivor and accept writes. Designs use a third place, a witness or quorum, to decide who continues.
- **Steering users.** Users reach the right site through DNS or global server load balancing, anycast addresses, or BGP route advertisements.

### In practice
An online shop runs its web tier active/active across two sites, behind a global load balancer that answers DNS queries with the address of the nearest healthy site. Its order database is active/standby with asynchronous replication, because the two sites are 800 km apart. The business accepted an RPO of about 30 seconds and an RTO of 15 minutes for the database, and the network design follows from those numbers.

### Common mistakes
- Calling a design active/active when the database can only run in one place.
- Building two sites and never checking that the second can actually carry the load.
- Choosing synchronous replication between sites far enough apart that the round trip slows every transaction.
- Forgetting the witness, so a link failure creates two sites that both think they are in charge.

### Key terms
- **RTO / RPO**: the time to recover, and the data loss the business accepts.
- **Active/active**: both sites serve users at once.
- **Active/standby**: one site serves, the other waits.
- **Split brain**: two sites each acting as the sole survivor.

## Lesson 2: DCI options: EVPN multi-site, dark fiber and DWDM awareness

Data center interconnect (DCI) is the set of links and protocols that connect two or more data centers. The options differ in who owns the transport and what layer they carry.

### Key ideas
- **Dark fiber.** You lease or own fiber between sites and light it with your own optics. You control capacity and latency, and it is the simplest to reason about. It is limited by availability, cost and the distance the optics can reach.
- **DWDM awareness.** Dense wavelength division multiplexing puts many separate wavelengths on one fiber pair, each able to carry its own signal such as 100 Gbps. A network engineer usually does not run the optical layer, but should know that a "single circuit" may be one wavelength on shared glass, and that the optical path, not the router, may be where a failure happens.
- **Provider services.** Carriers sell Layer 2 circuits (Ethernet private line or a pseudowire), MPLS Layer 3 VPNs and similar. You get a handoff and an agreement on bandwidth and availability instead of owning the glass.
- **EVPN multi-site.** With VXLAN EVPN fabrics in each site, a multi-site design connects the fabrics through border gateways. Each site keeps its own underlay and failure domain, and the gateways exchange EVPN routes and re-encapsulate traffic between sites. Layer 2 and Layer 3 services can span sites while the control plane stays separate in each.
- **Routed DCI.** The simplest design is a plain Layer 3 link with a routing protocol, most often BGP. Applications use different subnets at each site.
- **Encryption.** Traffic between buildings may cross provider equipment. MACsec encrypts a Layer 2 link, IPsec encrypts at Layer 3.
- **Diversity.** Two circuits that share one conduit or one provider are one failure. Ask for separate physical paths and separate providers where the budget allows.

### In practice
Two sites 40 km apart lease two dark fiber pairs on different routes and run 100 Gbps optics over them. Each site is a VXLAN EVPN fabric, and a pair of border gateways in each site connects to the other site over those links. A backup IPsec tunnel over the internet carries only routing and management traffic if both fiber paths fail. The diagram on the design review shows each circuit's physical route, so that nobody believes two circuits are independent when they run through the same street.

### Common mistakes
- Treating two circuits from one provider as redundant without checking that they use different physical paths.
- Extending a single flat fabric across sites so that one fault can affect both.
- Ignoring latency: light travels about 1 ms of round-trip time per 100 km of fiber, before any equipment delay.
- Leaving DCI traffic unencrypted because "it is our own fiber".

### Key terms
- **DCI**: links and protocols that connect data centers.
- **DWDM**: carrying many wavelengths over one fiber pair.
- **Border gateway**: a device that connects an EVPN fabric to other sites.
- **MACsec**: Layer 2 encryption on a link.

## Lesson 3: Stretching L2 and why to avoid it

Stretching a VLAN or subnet across sites lets a server keep its IP address when it moves between them. It looks convenient, and it joins two failure domains into one.

### Key ideas
- **What stretches.** A stretched Layer 2 network carries broadcast, unknown unicast and multicast (BUM) traffic across the DCI link. A broadcast storm, loop or misbehaving host in one site can now affect the other.
- **Spanning tree.** A spanning tree topology spanning two sites means a reconvergence in one site can disturb the other. Loops over the DCI link are among the most damaging outages a data center can have.
- **Traffic tromboning.** If a server moves to site B but its default gateway is still in site A, every packet crosses the DCI link twice. Distributed anycast gateways in an EVPN fabric avoid this by giving each site the same gateway address locally.
- **Containing the damage.** EVPN can suppress ARP flooding by answering from learned entries, filter BUM traffic at the border gateways, and use storm control. These reduce the risk but do not remove the shared failure domain.
- **Why people still do it.** Some clusters need a shared subnet, some legacy applications have fixed addresses, and live migration of virtual machines is easier without an address change.
- **The alternative.** Use routed Layer 3 between sites, give each site its own subnets, and make applications find each other by name through DNS or a load balancer. Fail over by changing what the name points to.
- **Stretch narrowly.** If you must stretch, limit it to the specific VLANs that need it, never every VLAN.

### In practice
A team stretched one VLAN between two sites for a legacy database cluster. Verify what actually crosses by checking the EVPN fabric on a Cisco NX-OS border gateway:

```text
show nve vni
show bgp l2vpn evpn summary
show l2route evpn mac all
```

The VNI list shows which VLANs are extended. The team found 40 VLANs stretched where two were needed. They removed the other 38 from the multi-site configuration and enabled ARP suppression and storm control on the remaining ones.

### Common mistakes
- Stretching every VLAN "just in case".
- Leaving the default gateway in one site so that moved servers trombone traffic.
- Running a single spanning tree instance across both sites.
- Treating a stretched subnet as a disaster recovery plan, when it makes a single fault spread to both.

### Key terms
- **BUM traffic**: broadcast, unknown unicast and multicast frames.
- **Tromboning**: traffic taking a long detour through a distant gateway.
- **Anycast gateway**: the same gateway address answered locally at every site.
- **Failure domain**: the set of things one fault can take down.

## Lesson 4: Disaster recovery network failover

The network part of a failover is moving the users' traffic and keeping the supporting services reachable. The servers are only half of it.

### Key ideas
- **Withdraw and advertise.** If both sites advertise a prefix with BGP, traffic goes to the preferred one. When that site fails, its advertisement disappears and traffic moves to the other. Preference comes from local preference, AS-path prepending or advertising a more specific prefix from the primary site.
- **Fast failure detection.** BGP can take tens of seconds to notice a dead neighbour. BFD (Bidirectional Forwarding Detection) detects a failed link in well under a second and tells BGP at once.
- **DNS.** A failover that changes a DNS answer is only as fast as the record's TTL and the clients that cache it. Lower the TTL before planned changes, and remember some clients ignore it.
- **Dependencies.** The recovered applications need DNS, directory services, time (NTP), certificates, authentication and logging at the surviving site. A site that holds copies of the servers but cannot resolve names is not recovered.
- **Firewalls and state.** Firewall connection tables are normally not shared between sites, so existing sessions break at failover and clients reconnect. Rules and NAT must exist at both sites and be kept in sync.
- **Addressing.** Decide beforehand whether the DR site uses the same addresses, which needs routing changes, or different ones, which needs DNS and application changes.
- **Failback.** Returning to the primary site is a second change with its own risk. Plan it, and do it in a window, not automatically the moment the primary comes back.
- **Runbook.** Write who decides to fail over, the exact steps, how to verify each step and how to undo it.

### In practice
The primary site advertises 198.51.100.0/24 with a local preference of 200 and the DR site advertises the same prefix with 100. On a Cisco IOS XE router at the primary, BFD is enabled on the BGP session so a dead link is noticed quickly:

```text
router bgp 64500
 neighbor 203.0.113.2 remote-as 64501
 neighbor 203.0.113.2 fall-over bfd
```

When the primary site is lost, the DR site's advertisement wins, and users' traffic arrives there after BGP reconverges. The runbook then lists the checks for DNS, authentication and the load balancer, in that order.

### Common mistakes
- Testing server recovery but not the routing and DNS that send users to it.
- Setting BGP timers or DNS TTLs so long that failover takes far longer than the RTO.
- Forgetting that firewall rules or NAT entries exist only at the primary site.
- Failing back automatically so the service flaps between sites.

### Key terms
- **BFD**: a protocol for fast link failure detection.
- **TTL (DNS)**: how long a resolver may cache an answer.
- **Failback**: returning service to the primary site after recovery.
- **Runbook**: the written, step-by-step procedure for a task.

## Lesson 5: Test a site failover

A failover plan that has never been tested is a guess. A test shows what actually breaks while the cost of finding out is still small.

### Key ideas
- **Agree the scope first.** Decide whether you are failing over one application, one site's network or the whole site. Start small and grow. Record the goal in measurable terms, such as "users reach the shop at site B within 15 minutes with no manual DNS changes".
- **Get approval and a window.** A real failover test can cause an outage. Use the change process, tell the people affected, and agree a point at which you stop and roll back.
- **Prepare the evidence.** Before you start, capture the baseline: routing tables, BGP neighbours, DNS answers, the user path and key metrics. Without a "before" you cannot show what changed.
- **Simulate the failure the way it really happens.** Shutting down a BGP session or a DCI interface tests the network response. Pulling power to a whole site is a larger test that needs more preparation.
- **Time everything.** Note when the failure started, when monitoring noticed it, when traffic moved and when the service worked. These are your measured RTO and detection time.
- **Check from the user's side.** Test from outside the site, because a green dashboard inside the data center does not prove users can get in.
- **Write it up.** List what worked, what failed, what was manual, and the actions with owners and dates. Repeat the test after fixes and on a schedule.

### In practice
In a maintenance window, shut down the BGP session to the primary site's provider and watch the routes move. On the primary edge router:

```text
router bgp 64500
 neighbor 203.0.113.2 shutdown
```

Then verify from the DR side and from an outside test host:

```text
show ip bgp summary
show ip route 198.51.100.0
```

```bash
ping -c 5 198.51.100.10
mtr -r -c 20 198.51.100.10
dig +short shop.example.com
```

The routing table should show the prefix learned from the DR site, the ping should answer and the path in `mtr` should end at DR. When the checks are done, remove the `shutdown` and confirm the primary comes back as expected. The report records that traffic moved in 40 seconds but the application login failed for ten minutes because the DR site could not reach the directory service: a finding that only a test would reveal.

### Common mistakes
- Running a test with no rollback step or no one watching.
- Counting a failover as a pass because the routes moved, without checking the application end to end.
- Testing only in a quiet period and never under realistic load.
- Fixing the findings but never repeating the test.

### Key terms
- **Failover test**: a controlled exercise that proves recovery works.
- **Baseline**: the recorded normal state used for comparison.
- **Rollback**: the steps that return the system to its earlier state.
- **Game day**: a planned exercise where a team practises responding to a failure.
