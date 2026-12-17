# Module 62: Network Design and Capacity Planning

Good network design starts before any device is ordered. A designer finds out what the business needs, chooses a structure that can grow, removes single points of failure, estimates how much capacity will be needed, and writes the reasoning down. This module follows that order. Addresses and device names are invented examples from private and documentation ranges. Commands shown are Cisco IOS unless marked otherwise.

## Lesson 1: Gather requirements

A design is only correct for a stated set of requirements. If nobody wrote the requirements down, nobody can say whether the design is right.

### Key ideas
- **Start with the business, not the hardware.** Ask what the company does, how many people work at each site, which applications they depend on, and what an hour of downtime costs.
- **Separate requirements from wishes.** A requirement can be tested ("the finance VLAN must be unreachable from guest Wi-Fi"). A wish cannot ("the network should be fast").
- **Functional requirements** say what the network must do: connect three sites, give guests internet only, carry voice and video, reach cloud services.
- **Non-functional requirements** say how well: availability targets, acceptable latency, security and compliance rules, budget, and the skills of the team who will run it.
- **Record constraints.** Existing cabling, leased circuits with fixed terms, building rules, vendor standards and deadlines all limit the design.
- **Count users, devices and growth.** Include phones, printers, cameras, badge readers and other IoT devices, and plan for the headcount in two to three years, not today.
- **Get sign-off.** Have the business owner confirm the requirements in writing before design begins.

### In practice
A company will double in size across three sites. A requirements table might start like this:

| Item | Today | In 3 years |
|---|---|---|
| Staff at head office | 120 | 250 |
| Staff at each branch | 30 | 60 |
| Wired and wireless devices per person | 3 | 4 |
| Availability target (head office) | 99.9% | 99.95% |
| Voice and video | Branch to head office | All sites |

A 99.9% yearly target allows about 8.8 hours of downtime a year. 99.95% allows about 4.4 hours. Stating this makes the cost of redundancy a business decision rather than a technical preference.

### Common mistakes
- Designing from a list of products instead of a list of needs.
- Accepting "make it highly available" without a number.
- Forgetting devices that are not people, such as cameras and sensors.
- Skipping security and compliance requirements until the end.

### Key terms
- **Requirement**: a testable statement of what the network must do or how well.
- **Constraint**: a fixed limit such as budget, cabling or deadline.
- **Availability**: the share of time a service works, often written as a percentage.
- **Stakeholder**: anyone who depends on or pays for the network.

## Lesson 2: Hierarchical network design

A hierarchy splits a network into layers with clear jobs. Each layer can then be sized, secured and fixed on its own.

### Key ideas
- **Three layers.** The **access** layer connects users and devices. The **distribution** layer aggregates access switches and applies policy such as inter-VLAN routing, filtering and summarisation. The **core** layer moves traffic between distribution blocks as fast and reliably as possible.
- **Collapsed core.** A small or medium site often merges distribution and core into one pair of switches. The jobs still exist; only the boxes are shared.
- **Spine-leaf** is the usual choice inside data centres. Every leaf switch connects to every spine switch, so any two servers are the same number of hops apart.
- **Modules.** Build each site, building or floor as a repeatable block. When the company grows, add another block instead of redesigning.
- **Keep Layer 2 domains small.** Large VLANs spread broadcasts and spanning tree problems. Routing at the distribution layer keeps faults local.
- **Summarise.** Give each block a contiguous address range so the distribution layer can advertise one summary route. Smaller routing tables converge faster.
- **Separate by function.** Put guests, users, servers, voice and management in different VLANs and subnets, and control traffic between them.
- **Plan the WAN edge.** Each branch normally has an internet circuit and a link to the head office or cloud, such as a VPN or a private circuit.

### In practice
For the growing company, a head office with a collapsed core and branches that each use one router and one access switch stack could use this plan:

```text
Head office   10.20.0.0/18   (core pair, access per floor)
Branch 1      10.20.64.0/20
Branch 2      10.20.80.0/20
Reserved      10.20.96.0/19  (future sites)
```

Each block is a clean binary boundary, so the head office can advertise one route to the branches and each branch one route back. Check the result on a router with:

```text
show ip route 10.20.0.0 255.255.192.0
show ip protocols
```

### Common mistakes
- Connecting every access switch to every other switch instead of to the distribution layer.
- Stretching one VLAN across the whole company.
- Assigning address space site by site with no summary boundary.
- Copying a data centre design for an office, or the reverse.

### Key terms
- **Access, distribution, core**: the three layers of the classic hierarchy.
- **Collapsed core**: distribution and core combined on one pair of devices.
- **Spine-leaf**: a data centre design where every leaf connects to every spine.
- **Summarisation**: advertising one route that covers many smaller ones.

## Lesson 3: Redundancy and high availability

Every part of a network eventually fails. Redundancy means the network keeps working when it does, and the design says which failures it survives.

### Key ideas
- **Find single points of failure.** Walk the path from a user to the service and ask for each device, link, power feed and provider: what happens if this one fails?
- **Dual connections at every layer.** Connect each access switch to two distribution switches, and each distribution switch to two core devices. Use separate line cards, separate power circuits, and where possible separate cable routes.
- **Link aggregation.** IEEE 802.1AX (LACP) bundles links into one logical link that survives the loss of a member. Switch stacking or multi-chassis features let the two ends of a bundle sit on two different switches.
- **First-hop redundancy.** Hosts have one default gateway address. HSRP, VRRP (RFC 5798) or GLBP let two routers share a virtual address so that one can take over.
- **Dynamic routing finds another path.** OSPF or BGP reroute around a failed link on their own. Tune timers and use BFD (RFC 5880) when failure detection must be faster than routing protocol timers.
- **Two internet providers.** Dual-homing a site protects against a provider outage, but only if the two circuits do not share a physical path or an upstream provider.
- **Spanning tree still matters.** Redundant Layer 2 links create loops, so keep Rapid PVST+ or MST running, and protect edge ports with PortFast and BPDU guard.
- **Test failures on purpose.** A redundant design that has never been failed over is a guess.

### In practice
First-hop redundancy on a pair of distribution switches using HSRP:

```text
interface Vlan10
 ip address 10.20.10.2 255.255.255.0
 standby version 2
 standby 10 ip 10.20.10.1
 standby 10 priority 110
 standby 10 preempt
```

Hosts use 10.20.10.1 as their gateway. Check which device is active with `show standby brief`. Then shut the active uplink during a maintenance window and watch the standby device take over.

### Common mistakes
- Buying two of everything but putting both on the same power feed or in the same rack.
- Redundant internet circuits that enter the building through the same duct.
- Assuming a failover works because the configuration looks right.
- Ignoring capacity: if one link fails, the survivor must carry the full load.

### Key terms
- **Single point of failure**: one component whose loss stops the service.
- **HSRP, VRRP**: protocols that share a virtual gateway address between routers.
- **LACP**: the IEEE 802.1AX protocol that negotiates link aggregation.
- **BFD**: Bidirectional Forwarding Detection, fast failure detection between neighbours.
- **Failover**: switching to the backup component when the primary fails.

## Lesson 4: Capacity planning

Capacity planning answers one question: will the network still be big enough when the company has grown? It uses measurements, not guesses.

### Key ideas
- **Measure the present.** Collect utilisation per link over weeks, using SNMP counters, NetFlow or IPFIX, and a monitoring system (see Module 54). Look at peaks and the 95th percentile, not only the average.
- **Know what is limiting you.** Links are one limit. Others are firewall throughput, switch backplane, routing and MAC table sizes, wireless airtime, DHCP pool sizes and licensed bandwidth on WAN circuits.
- **Forecast growth.** Take the measured trend and add known changes: new staff, new applications such as video, cloud migrations and backups. State your assumptions.
- **Plan for the failure case.** Size links so that after one failure the remaining paths still stay under a safe level, often 70 to 80 percent.
- **Allow for oversubscription.** Access switches normally have more downlink than uplink bandwidth. A common planned ratio is around 20:1 at access and lower toward the core, but the right ratio depends on the traffic.
- **Set thresholds and review dates.** Decide the utilisation at which an upgrade is ordered, taking circuit lead times into account, and review the forecast every quarter.
- **Account for addresses.** Subnets also have a capacity. A /24 holds 254 usable hosts, so 200 devices with growth need a larger block.

### In practice
Interface counters show the current load. On Cisco IOS:

```text
show interfaces GigabitEthernet0/1 | include rate
show interfaces GigabitEthernet0/1 counters
```

Suppose a branch uplink has a 95th percentile of 400 Mbps on a 1 Gbps link, and the branch will double in size. Doubling gives 800 Mbps, which is 80 percent of the link on a normal day and nothing left if a second link fails. The plan: upgrade to 2 Gbps or add a second path, and order it while utilisation is still around 60 percent.

### Common mistakes
- Planning from average utilisation, which hides busy hours.
- Forgetting that one link must carry everything after a failure.
- Ignoring non-link limits such as firewall throughput.
- Producing a forecast once and never revisiting it.

### Key terms
- **Utilisation**: the share of a link's capacity in use.
- **95th percentile**: the value below which 95 percent of samples fall, a common billing and planning measure.
- **Oversubscription**: the ratio of downstream to upstream bandwidth.
- **NetFlow and IPFIX**: flow records that show who talks to whom and how much.
- **Headroom**: spare capacity kept for growth and failures.

## Lesson 5: Write a network design document

A design that exists only in the designer's head cannot be reviewed, built or supported. The design document is the record of what you decided and why.

### Key ideas
- **Audience first.** Executives want the summary, cost and risk. Engineers want addresses, devices and configurations. Write a short summary for the first group and detailed sections for the second.
- **Typical structure.** Purpose and scope, requirements and constraints, current state, proposed design, addressing plan, redundancy and failure analysis, security, capacity forecast, implementation plan, risks, cost and open questions.
- **Justify every choice.** For each major decision, note the options considered and the reason this one won. Reviewers can then challenge the reasoning rather than guess at it.
- **Include diagrams.** Use both a physical and a logical diagram (Module 58), and an address plan table.
- **State assumptions and risks.** Say what you assumed about growth or traffic, and what could make the design wrong.
- **Tie back to requirements.** A traceability table that links each requirement to the part of the design that meets it shows nothing was missed.
- **Plan the change.** Add a build order, a rollback plan and test steps, following your change management process (Module 59).
- **Keep it alive.** Store it in version control or a document system with an owner, a version number and a review date.

### In practice
An excerpt of a justification entry:

| Decision | Options | Choice and reason |
|---|---|---|
| Branch WAN | Private circuit; internet VPN | Internet VPN with two providers: lower cost, meets the 99.9% branch target, and allows an upgrade to SD-WAN later |
| Head office core | Three-tier; collapsed core | Collapsed core: fewer than 300 users, and one pair of switches meets the capacity forecast |

Close the document with an approvals section where the business owner and the security lead sign.

### Common mistakes
- Listing what was chosen without saying why.
- Writing for one reader when the document has several.
- Leaving out risks, costs and the rollback plan.
- Finishing the document at go-live and never updating it.

### Key terms
- **Design document**: the written record of a network's requirements, design and reasoning.
- **Traceability**: a link from each requirement to the design element that meets it.
- **Assumption**: something taken as true without proof, which must be stated.
- **Rollback plan**: the steps that return the network to its previous working state.
