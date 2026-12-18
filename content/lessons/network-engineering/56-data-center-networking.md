# Module 56: Data Center Networking

A data center network connects servers to each other and to the outside world. It has different demands from an office network: very high port counts, short cables, fast links and a lot of traffic that never leaves the building. This module covers the traditional three-tier design, the spine-leaf design that has largely replaced it in new builds, the difference between east-west and north-south traffic, how redundancy is built in, and cabling. Vendors use different feature names, so the ideas here are general. Check your vendor's documentation for details. Addresses and names are invented examples.

## Lesson 1: Traditional three-tier design

For many years, data center and campus networks used three layers of switches, a design that is still common in older sites.

### Key ideas
- **Access layer.** Switches that servers connect to, often one or two per rack.
- **Aggregation (distribution) layer.** Switches that join many access switches, and where layer 3 routing, firewalls and load balancers were often attached. The boundary between layer 2 and layer 3 usually sat here.
- **Core layer.** Very fast switches or routers that connect the aggregation blocks and the outside network.
- **Redundancy.** Each switch connects to two switches in the layer above. Spanning Tree Protocol (STP) blocks some links to prevent loops, so the extra links carry no traffic until something fails.
- **Strengths.** It is well understood, and it suits traffic that mostly travels up to the core and out.
- **Limits.** Traffic between two servers on different access switches may climb up to the aggregation or core layer and back down, adding hops and delay. Blocked STP links waste capacity. Large layer 2 domains are risky, because a loop or broadcast storm can affect many servers.

### In practice
Picture a server in rack A talking to a database in rack F. In a three-tier design the packets go from the access switch up to aggregation, possibly across the core, down through another aggregation pair, and then to the access switch in rack F. Each extra layer adds delay, and if the paths pass through shared uplinks, they compete for the same bandwidth. You can see the path between two hosts with a trace:

```text
traceroute 10.20.6.15
```

The address is an example. Each line is a layer 3 hop, which shows the number of routed devices between servers.

### Common mistakes
- Treating the old design as wrong. It works for many sites, and the right choice depends on the traffic.
- Stretching a layer 2 VLAN across many racks without limits, which widens the failure domain.
- Ignoring oversubscription at the uplinks. If 48 server ports share a few uplinks, heavy traffic can exceed what they can carry.
- Assuming links blocked by STP are lost bandwidth that no design can recover. Other designs use them.

### Key terms
- **Access layer**: the switches servers connect to.
- **Aggregation layer**: the layer that joins access switches together.
- **Core layer**: the high-speed backbone between blocks.
- **Oversubscription**: the ratio of downstream capacity to upstream capacity on a switch.
- **Failure domain**: the set of devices affected by one fault.

## Lesson 2: Spine-leaf architecture

Spine-leaf is a two-layer design that gives every server the same short path to every other server.

{{visual:spine-leaf-ecmp}}

### Key ideas
- **Leaf switches** connect to servers, often as top-of-rack switches. They also connect to every spine.
- **Spine switches** connect to every leaf, and to nothing else in the fabric. They do not connect to servers.
- **Full mesh between layers.** Every leaf has a link to every spine. Leaves do not connect to each other and neither do spines.
- **Predictable paths.** Traffic between servers on different leaves always goes leaf, spine, leaf: the same number of hops, wherever the servers sit.
- **Equal-cost multipath (ECMP).** Because each leaf has several equal paths, one through each spine, a layer 3 routing protocol can use them all at once. No links are blocked.
- **Layer 3 to the leaf.** Many designs route between leaves and spines with a protocol such as BGP or OSPF, which keeps layer 2 failure domains small. Overlays such as VXLAN, covered in a later module, are used where layer 2 reach between racks is still needed.
- **Scaling.** To add server ports, add a leaf. To add bandwidth between leaves, add a spine. Neither change needs a redesign.

### In practice
A small fabric with 2 spines and 4 leaves has 8 leaf-to-spine links. Each leaf has 2 paths to any other leaf. If a spine fails, every leaf still has one path, and the fabric keeps running at reduced capacity. A leaf's uplink routing might look like this:

```text
router bgp 65101
 neighbor 10.0.0.1 remote-as 65000
 neighbor 10.0.0.3 remote-as 65000
 maximum-paths 2
```

The AS numbers and addresses are examples. The `maximum-paths 2` line allows the leaf to use both spines at once. The exact syntax and the choice of protocol vary by vendor and design.

### Common mistakes
- Connecting servers directly to spines.
- Linking leaves to each other, which breaks the uniform path length.
- Buying too few spine ports and leaving no room to add leaves.
- Forgetting that ECMP spreads traffic by flow, so one large flow still uses a single path.

### Key terms
- **Leaf**: a switch that servers connect to in a spine-leaf fabric.
- **Spine**: a switch that connects leaves to each other.
- **Fabric**: the set of switches and links that together act as one network.
- **ECMP**: using several equal-cost paths at the same time.
- **Top-of-rack (ToR)**: a switch placed at the top of each server rack.

## Lesson 3: East-west vs north-south traffic

Which direction traffic moves decides how the network should be built.

### Key ideas
- **North-south traffic** enters or leaves the data center, such as a user reaching a web application or a server downloading an update.
- **East-west traffic** moves between servers inside the data center, such as a web server calling an application server, a database replicating, or a storage system copying data.
- **The shift.** With virtualisation, microservices and distributed storage, a single user request can trigger many internal calls, so east-west traffic often far exceeds north-south traffic in modern data centers.
- **Why design matters.** A design that makes internal traffic cross a congested core or a firewall pair slows every application. Spine-leaf suits east-west traffic because every pair of leaves is the same short distance apart.
- **Security follows.** Traffic that stays inside can still be malicious. Segmentation between application tiers and workloads, rather than only a firewall at the edge, limits what an intruder can reach.
- **Measure, do not guess.** Flow records and interface counters show which direction dominates.

### In practice
Consider an online store. One customer request comes in from the internet (north-south), then the web tier calls a product service, a pricing service and a database (east-west), each with replies. A single inbound request may create ten or more internal ones. If you monitor the leaf uplinks:

```text
show interfaces Ethernet1/49 | include rate
```

you can compare the traffic on server-facing ports with that on the border links to the internet, to see the ratio for your site.

### Common mistakes
- Sizing only the internet link and ignoring internal capacity.
- Sending all internal traffic through one pair of firewalls, creating a bottleneck.
- Assuming "internal" means "trusted".
- Copying another company's ratio instead of measuring your own.

### Key terms
- **North-south traffic**: traffic entering or leaving the data center.
- **East-west traffic**: traffic between servers inside the data center.
- **Microsegmentation**: fine-grained rules between workloads, not just at the edge.
- **Border leaf**: a leaf that connects the fabric to external networks.
- **Flow record**: a summary of a conversation between two hosts, such as NetFlow or IPFIX data.

## Lesson 4: Redundancy in the data center

A data center must keep running when a cable, a switch or a power feed fails. Redundancy removes single points of failure at every layer.

### Key ideas
- **Dual-home servers.** Each server connects to two switches, usually with link aggregation (LACP, IEEE 802.1AX), so the loss of one link or switch does not cut it off.
- **Multi-chassis link aggregation.** Two switches act as one logical switch toward the server, which lets it use both links at the same time. Vendors call this MLAG, vPC and other names.
- **Redundant paths in the fabric.** Spine-leaf gives each leaf several uplinks. Layer 3 routing converges onto the remaining paths when one fails. Bidirectional Forwarding Detection (BFD) can find failed links faster than routing hellos alone.
- **Redundant gateways.** First-hop protocols such as VRRP (RFC 5798) or HSRP keep a default gateway alive. In fabrics with distributed gateways, every leaf can act as the gateway.
- **Power and cooling.** Each device has two power supplies fed from separate power circuits, and ideally separate power distribution units. Network redundancy does not help if both feeds share one failure.
- **Diverse external links.** Use more than one internet or WAN provider and have the circuits take different physical routes into the building.
- **Test the failures.** Redundancy that has never been tested may not work.

### In practice
A server with two network cards bonds them as one link to a pair of switches. On a Linux server you can check the bond:

```bash
cat /proc/net/bonding/bond0
```

This shows the bonding mode and the state of each member link, so you can see that both are up. On a switch, a command such as `show port-channel summary` shows the state of the aggregated links, though names differ by vendor. A good test is to unplug one link in a maintenance window and confirm that traffic continues with at most a brief interruption.

### Common mistakes
- Dual-homing servers to two ports on the same switch, so the switch is still a single point of failure.
- Redundant devices that share one power circuit.
- Making both links active without checking that the server and switch agree on the aggregation mode.
- Never rehearsing a failure.

### Key terms
- **LACP**: Link Aggregation Control Protocol, which bundles links into one logical link.
- **MLAG**: link aggregation across two switches that act as one.
- **BFD**: a fast protocol for detecting that a link or path has failed.
- **VRRP**: a protocol that lets routers share a virtual gateway address.
- **Single point of failure**: one component whose failure stops the service.

## Lesson 5: Data center cabling

Cabling is often the longest-lasting part of a data center and the hardest to change, so plan it first.

### Key ideas
- **Copper for short runs.** Twisted pair (Cat 6A) carries 10GBASE-T up to 100 m. Direct attach copper (DAC) cables, with transceivers fixed to each end, are inexpensive and often used for runs of a few metres inside or between adjacent racks.
- **Fibre for distance and speed.** Multimode fibre is used for shorter links, up to a few hundred metres depending on the speed and type. Single-mode fibre reaches kilometres and is used for longer runs. Both are common for leaf-to-spine links.
- **Transceivers.** Pluggable modules such as SFP+ (10G), SFP28 (25G), QSFP+ (40G) and QSFP28 (100G) let one switch port type support different media. The module at each end must match the fibre type and the standard.
- **Top-of-rack versus end-of-row.** Top-of-rack puts a switch in each rack, so server cables are short and only a few uplinks leave the rack. End-of-row puts larger switches at the end of a row and needs longer cable runs.
- **Structured cabling.** Patch panels, labelled cables and documented paths make changes safe and fast.
- **Cable management and airflow.** Neat cable runs keep air flowing through equipment. Respect the minimum bend radius of fibre.
- **Cleanliness.** Dust on a fibre connector causes errors, so clean connectors before connecting them.

### In practice
When a link shows errors, inspect the optics and the fibre before replacing a switch. On many platforms you can read the light levels from a module:

```text
show interfaces transceiver
```

Output varies by platform, and it commonly reports transmit and receive power. A receive power well below the module's specified range points to a dirty connector, a bad patch cord or a broken fibre. A label scheme such as `rack-position-port` on both ends of every cable makes tracing a fault quick.

### Common mistakes
- Mixing multimode and single-mode fibre in one link.
- Buying transceivers that the switch does not support.
- Leaving cables unlabelled or undocumented.
- Bending fibre tighter than its specified radius.

### Key terms
- **DAC**: direct attach copper, a short cable with transceivers fixed to the ends.
- **Transceiver**: a pluggable module that turns electrical signals into light or another signal.
- **Multimode fibre**: fibre used for shorter distances, usually inside a building.
- **Single-mode fibre**: fibre used for long distances.
- **Structured cabling**: an organised, labelled system of cables and patch panels.
