# Module 75: Network Design and Capacity Planning

A good network is designed before it is built. Design turns what the business needs into a structure that can grow, survive failures and carry its traffic, and records the reasons so others can follow them. This module covers requirements, hierarchical design, redundancy, capacity planning and the design document. Addresses and figures are invented examples from private ranges. Commands are Cisco IOS unless marked otherwise.

## Lesson 1: Gather requirements

Design starts with questions, not equipment. A network that is technically excellent but does not match what the business does is a failure.

### Key ideas
- **Separate business, technical and operational requirements.** Business: what the organisation must do, the budget, the deadline. Technical: users, applications, locations, bandwidth, security. Operational: who runs it, what skills they have, what support hours are needed.
- **Ask for numbers.** "Fast" and "reliable" mean nothing. Ask how many users and devices, which applications, how much data, how long an outage the business can accept and how much work can be lost.
- **Define availability as a target.** 99.9% allows about 8.8 hours of downtime a year, 99.99% about 53 minutes and 99.999% about 5 minutes. Each extra nine costs much more.
- **Identify constraints.** Existing cabling, buildings, power, regulations (such as payment card or health data rules), budget and staff skills all limit the design.
- **Rank the requirements.** Mark each as must have, should have or nice to have, so trade-offs are clear when money runs short.
- **Record assumptions and get sign-off.** Write down what you assumed, and have the stakeholders agree to the requirements before design starts.
- **Plan for change.** Ask about growth: new sites, new staff, cloud moves and new applications over the next three to five years.

### In practice
A requirements summary for a 120-person office moving to a new floor:

| Requirement | Detail |
|---|---|
| Users and devices | 120 staff, about 300 devices including phones and printers |
| Applications | Cloud email and storage, video meetings, an on-premises file server, VoIP |
| Availability | 99.9% in working hours; one hour to restore after a failure |
| Security | Guest Wi-Fi separate from staff; staff network access controlled by role |
| Growth | 30% more staff within three years |
| Constraints | Cat6A cabling already installed; budget fixed; two part-time network staff |

Ask follow-up questions of each owner. For video meetings: how many at once, and at what quality? For the file server: how large are the files and when are the peaks? The answers become numbers in the design.

### Common mistakes
- Choosing products before the requirements are known.
- Accepting vague goals such as "it must never go down".
- Ignoring the people who will run the network.
- Forgetting growth, so the design is full on the day it opens.

### Key terms
- **Requirement**: a stated need the design must meet.
- **Constraint**: a limit on the design, such as budget or space.
- **Availability**: the share of time a service works as required.
- **Stakeholder**: a person or group with an interest in the network.

## Lesson 2: Hierarchical network design

A hierarchical design splits a network into layers with clear jobs. Each layer is simple, so the whole network is easier to build, grow and fix.

### Key ideas
- **Access layer.** Where end devices connect: switch ports, wireless access points, phones. It provides port security, VLAN membership and PoE (power over Ethernet).
- **Distribution layer.** Joins access switches together, applies policy and sets the boundary of each switching domain. It often holds the default gateways, summarises routes and enforces ACLs.
- **Core layer.** A fast backbone that moves traffic between distribution blocks. It should do little else, and it should not be slowed by policy work.
- **Collapsed core.** A small or medium site can merge the core and distribution into one layer: a two-tier design. Use three tiers only when the size justifies them.
- **Spine-leaf for data centres.** Every leaf switch connects to every spine switch. Traffic crosses at most one spine, so server-to-server paths are short and equal, and routing uses equal-cost multipath (ECMP).
- **Modular blocks.** Repeat a standard access-distribution block per building or floor. Growth means adding another block, not redesigning.
- **Summarise and use routing at the edges.** Keep layer 2 domains small, route between blocks, and summarise addresses at the distribution layer so a failure stays local.

### In practice
A two-tier design for the office: two distribution/core switches, with an access switch per floor wired to both:

```text
                +---------+      +---------+
                |  CORE-1 |======|  CORE-2 |
                +----+----+      +----+----+
                     |  \        /   |
                     |   \      /    |
                +----+----+  +--+-----+--+
                | SW-F1   |  |  SW-F2    |
                +---------+  +-----------+
```

On an access switch, the two uplinks are bundled or run as separate routed links, and the access ports get a standard template:

```text
interface range GigabitEthernet1/0/1 - 24
 switchport mode access
 switchport access vlan 20
 spanning-tree portfast
 spanning-tree bpduguard enable
```

Giving each layer a standard configuration is what makes the network repeatable.

### Common mistakes
- Plugging servers or the internet edge into access switches because there was a free port.
- Putting policy work on the core.
- Building one large layer 2 domain across the whole site.
- Building three tiers for a network that needs two.

### Key terms
- **Access, distribution and core layers**: the three roles in a hierarchical design.
- **Collapsed core**: a design that merges core and distribution.
- **Spine-leaf**: a data centre design where every leaf connects to every spine.
- **ECMP**: equal-cost multipath, sharing traffic across several routes of equal cost.

## Lesson 3: Redundancy and high availability

Redundancy means having a second path or device ready, so one failure does not stop the service. It removes single points of failure, but only if it is designed, tested and monitored.

### Key ideas
- **Find the single points of failure.** For each device, link, power feed and provider, ask what happens if it fails. Fix the ones the availability target cannot accept.
- **Redundant links.** Connect each access switch to two upstream switches. Bundle parallel links with LACP (IEEE 802.1AX) so they act as one logical link that survives one member failing.
- **Loop prevention.** Redundant layer 2 paths create loops, so use Rapid Spanning Tree (802.1w), or avoid layer 2 loops by routing between switches.
- **First-hop redundancy.** Hosts have one default gateway address. HSRP (Cisco), VRRP (RFC 5798) or GLBP share a virtual gateway address between two routers, so the host does not notice a failure.
- **Redundant power and paths.** Two power supplies on separate circuits, and cable routes that do not share one conduit.
- **Redundant internet and WAN.** Two providers, ideally over different physical routes, with routing or SD-WAN to switch between them.
- **Fast failure detection.** Routing protocols can use BFD (bidirectional forwarding detection, RFC 5880) to notice a dead link in milliseconds instead of waiting for timers.
- **Test failure on purpose.** An untested failover is a guess. Test in a maintenance window, then repeat after changes.
- **Redundancy costs.** Each extra component adds cost and complexity. Match it to the availability requirement.

### In practice
A basic VRRP setup on a distribution switch pair for VLAN 20 (IOS, address `10.20.20.0/24`):

```text
! CORE-1
interface Vlan20
 ip address 10.20.20.2 255.255.255.0
 vrrp 20 ip 10.20.20.1
 vrrp 20 priority 110
 vrrp 20 preempt

! CORE-2
interface Vlan20
 ip address 10.20.20.3 255.255.255.0
 vrrp 20 ip 10.20.20.1
 vrrp 20 priority 100
```

Hosts use `10.20.20.1` as the gateway. CORE-1 answers for it while it is healthy, and CORE-2 takes over if it stops. Check with `show vrrp brief`. To check the bundle of two uplinks:

```text
show etherchannel summary
show spanning-tree vlan 20
```

Then pull one cable and watch that traffic recovers within the time the requirements allow.

### Common mistakes
- Two links that share one switch, one power circuit or one cable path.
- Redundancy that is never tested, so the first failure is also the first test.
- Both gateway routers claiming the same role, or mismatched priorities that make the wrong router active.
- Forgetting that the redundant path needs enough capacity to carry the whole load alone.

### Key terms
- **Single point of failure**: one component whose failure stops the service.
- **LACP**: a standard protocol for bundling links into one logical link.
- **First-hop redundancy**: sharing a gateway address between routers (HSRP, VRRP).
- **Failover**: switching to the standby path or device after a failure.

## Lesson 4: Capacity planning

Capacity planning makes sure the network has enough bandwidth and device capability, today and as it grows. It uses measurements and forecasts, not guesses.

### Key ideas
- **Start from measurements.** Use the monitoring data from Module 64: interface utilisation, peaks as well as averages, over weeks. SNMP counters and flow data (NetFlow or IPFIX) show how much traffic and where.
- **Plan for peak, not average.** A link at 20% average may be saturated for ten minutes each morning. Use a high percentile, such as the 95th, of busy-period samples.
- **Keep headroom.** A common rule is to plan upgrades when sustained peak utilisation reaches about 70%, so bursts and failover traffic still fit. The exact threshold is a policy choice.
- **Remember failover.** If two uplinks share the load and one fails, the other must carry everything. Size for the failure case when the service must survive it.
- **Oversubscription.** Access ports add up to more bandwidth than the uplink. A ratio of 48 × 1 Gbps ports to a 2 × 10 Gbps uplink is 48:20, about 2.4:1. Choose ratios by how heavily users really transmit.
- **Forecast growth.** Apply a growth rate from the requirements or from the trend, and check the result against the device limits: MAC and route table sizes, ACL entries, and CPU on firewalls with inspection enabled.
- **Consider each resource.** Bandwidth, ports, PoE power budget, IP address space, wireless airtime, and licences each run out separately.
- **Review regularly.** Repeat the plan each year, and after any big change in how people work.

### In practice
Sizing the office uplink. Measurements show a peak of 380 Mbps outbound to the internet, and growth of 30% over three years:

```text
peak now          = 380 Mbps
after growth      = 380 x 1.3 = 494 Mbps
planning target   = 494 / 0.70 = about 706 Mbps
```

A 1 Gbps internet connection meets the target; 500 Mbps does not. Switch uplink utilisation can be read from the device:

```text
show interfaces TenGigabitEthernet1/1/1 | include rate
show interfaces counters errors
show power inline
```

`show power inline` shows the PoE budget used: 24 phones at 7 W and 6 access points at 15.4 W need about 260 W, so a switch with a 370 W budget has room, but not for much more. Record the figures and the date.

### Common mistakes
- Planning from averages and missing the peak.
- Sizing for normal operation, so a single failure causes an overload.
- Ignoring non-bandwidth limits such as PoE budget or table sizes.
- Planning once and never reviewing.

### Key terms
- **Utilisation**: the share of a link's capacity in use.
- **Headroom**: spare capacity kept for bursts, growth and failures.
- **Oversubscription**: more access bandwidth than uplink bandwidth.
- **Baseline**: normal measured behaviour, used to spot change.

## Lesson 5: Write a network design document

A design document records what was decided and why. It lets reviewers check the design, builders implement it and future staff understand it.

### Key ideas
- **Start with a summary.** One page: the purpose, the scope, the main decisions and the cost. Many readers will read nothing else.
- **State the requirements and assumptions.** Link each design decision to a requirement, so a reviewer can see why it was made.
- **Describe the design in layers.** Topology (physical and logical diagrams, see Module 70), addressing and VLANs, routing, security, wireless, services such as DNS and DHCP, and management and monitoring.
- **Give the reasons and the alternatives.** Say what else was considered and why it was rejected. This stops the same argument returning.
- **Include capacity and redundancy.** Show the figures from lesson 4 and the failure scenarios from lesson 3, with the expected result of each.
- **Add the implementation plan.** Order of work, the change windows, the tests, the rollback and the people involved, matching the change process in Module 71.
- **List risks and open questions.** Be honest about what is uncertain and what could go wrong.
- **Version and review it.** Put the document under version control as Module 73 describes, with an owner, a version number and a date, and have it reviewed before work starts.

### In practice
A skeleton for the office design document:

```text
1. Summary
2. Requirements and assumptions
3. Design overview and diagrams
4. Addressing and VLANs (10.20.0.0/16 plan)
5. Switching, routing and redundancy
6. Security and access control
7. Wireless
8. Capacity plan
9. Monitoring and management
10. Implementation, test and rollback plan
11. Risks, open questions and decisions needed
12. Document history (version, date, author, reviewer)
```

For each decision, a short record keeps the reasons: "Decision: two-tier design with a collapsed core. Reason: 300 devices on three floors, availability target 99.9%. Alternative rejected: three-tier, because of cost and no need for a separate core. Consequence: a larger site would need a core layer."

### Common mistakes
- Writing a document after the network is built, from memory.
- Leaving out the reasons, so nobody can tell a decision from an accident.
- Making it so long that nobody reads it. Use diagrams and tables.
- Never updating it after changes, so it becomes untrue.

### Key terms
- **Design document**: the record of requirements, design decisions and plans for a network.
- **Assumption**: something taken to be true that has not been confirmed.
- **Decision record**: a short note of what was decided, why, and what was rejected.
- **Rollback plan**: the steps that restore the previous state if a change fails.

## Lesson 6: Failure domain analysis

A failure domain is the set of things that stop working when one component fails. Failure domain analysis asks, for every component in the design, "what breaks if this goes wrong, and how many users notice?" It turns the redundancy from lesson 3 into numbers a manager can read.

### Key ideas
- **Every component has a blast radius.** A failed access port affects one device. A failed access switch affects everyone plugged into it. A failed core switch or firewall can affect the whole site. List each component and the users, services and sites behind it.
- **Look for single points of failure.** A single point of failure (SPOF) is a component with no working alternative. Common ones are one firewall, one internet circuit, one DHCP or DNS server, one power feed, and one uplink between two switches.
- **Shared fate hides inside redundancy.** Two links are not independent if they share a cable duct, a patch panel, a power circuit, a line card or the same provider's upstream. A backhoe cuts both. Two firewalls in one rack on one power strip share fate.
- **Choose the size of each domain on purpose.** Smaller domains limit damage: separate VLANs and subnets contain broadcast storms, a routed access layer keeps spanning tree loops local, and separate sites keep an outage to one location. Smaller domains cost more to build and manage.
- **Analyse the failure case, not only the normal case.** For each failure, ask what still works, what is degraded (for example, half the bandwidth), what is lost, and how long recovery takes: automatic failover in seconds, or a person with a spare in hours.
- **Failures come in more than one kind.** Hardware, power, software bugs, misconfiguration, a bad change, an expired certificate or licence, and a flood of traffic all take things down. A change that goes wrong on both devices of a pair defeats the pair.
- **Rank by impact and likelihood.** Fix the cheap, likely and damaging ones first. Accept the rest knowingly, and write the acceptance down with the owner's name.
- **Test it.** A failover that has never been tried is a hope. Test in a maintenance window, record what happened, and repeat after major changes.

### In practice
A table for the office design, one row per failure, kept in the design document from lesson 5:

```text
Failure               Who is affected        Expected result              Recovery
Access switch (1 of 6)  Up to 48 devices on a floor   Those users offline   Replace from spare, about 30 min
One distribution uplink  Nobody                Half bandwidth, no outage    Replace optic, next business day
Core switch A         Nobody (collapsed core pair)   Failover in seconds   Replace, planned window
Both core switches    Whole site             Full outage                  Same power feed: SPOF, see below
Internet circuit      All internet users     Outage until backup circuit  Automatic failover to LTE
Power feed A          Core switch A, firewall A   Pair B carries load     None needed
```

The table shows a problem: both core switches and both firewalls are on one power circuit, so a single failure still takes everything down. The fix is to put each device of a pair on a different circuit, ideally on different UPS units. Tests on the running network confirm the design:

```text
show etherchannel summary
show spanning-tree summary
show standby brief
show ip route 0.0.0.0
```

Shut down one uplink or pull one power cable in the maintenance window, run these again, and confirm the traffic moved and how long it took. Record the result next to the expected one in the table.

### Common mistakes
- Counting devices instead of independent paths, so "redundant" links share a conduit, a power circuit or a line card.
- Analysing only hardware failure and forgetting a bad configuration change that reaches both devices of a pair.
- Making the analysis once and never testing it, so the first real failover is the first test.
- Building very large failure domains, such as one flat network for a whole site, because it was simpler at the start.

### Key terms
- **Failure domain**: the set of components, users and services affected when one component fails.
- **Single point of failure (SPOF)**: a component whose failure stops a service because there is no alternative.
- **Blast radius**: the extent of the damage from one failure or one bad change.
- **Shared fate**: two components that look independent but fail together because of something they share.
