# Module 56: Data Center Networking

A data center network connects servers to each other and to the outside world. It has different demands from an office network: very high port counts, short cables, fast links and a lot of traffic that never leaves the building. This module covers the traditional three-tier design, the spine-leaf design that has largely replaced it in new builds, the difference between east-west and north-south traffic, how redundancy is built in, and cabling. Vendors use different feature names, so the ideas here are general. Check your vendor's documentation for details. Addresses and names are invented examples.

## Lesson 1: Traditional three-tier design

Picture a company with twenty racks of servers in one room. Every server needs a network port, every rack needs a way to reach the others, and the whole room needs a way out to the internet and to the offices. If you wired every server to one giant switch, you would run out of ports and a single failure would stop everything. So network designers build in layers. By the end of this lesson you should be able to describe the three-tier design, say what each layer does, and explain why it worked well for years and where it starts to hurt.

### Why the network is built in layers

A **switch** is a device that forwards traffic between the computers plugged into it, using the hardware address of each network card. One switch only has so many ports, commonly 24 or 48. To connect hundreds of servers you need many switches, and those switches must be connected to each other. The question is how. Connecting each switch to every other switch needs too many cables. Chaining them in a line makes the traffic at one end cross every switch in between.

The classic answer is a hierarchy, the same idea as a company with teams, departments and a head office. Small groups connect to a middle layer, and the middle layer connects to the top. This design is called **three-tier**, and it was the standard for both office and data center networks for many years. Picture it as you read: servers at the bottom, a core at the top, and aggregation in between.

### The three layers and what each one does

The **access layer** is where servers plug in. A rack usually has one or two access switches, often mounted at the top of the rack so cables stay short. The access switch does the simplest job: take a frame from a server and send it to the right port, or send it upward if the destination is somewhere else.

The **aggregation layer**, also called the distribution layer, collects the uplinks from many access switches. Think of one aggregation pair serving a row of racks. It is also where the network traditionally moved from layer 2 to layer 3. Layer 2 means forwarding by hardware address inside one network segment, called a VLAN (virtual LAN, a logical segment of the network). Layer 3 means routing between segments by IP address. Below the aggregation switches, servers shared VLANs. At the aggregation layer, a router interface or a switch doing routing sent traffic between VLANs. Firewalls and load balancers, which share requests across several servers, were typically attached here too, because all the traffic for a block of racks passed through that point.

The **core layer** joins the aggregation blocks to each other and to the outside network. Its job is raw speed. A core switch does little more than move packets very fast, so you keep other features off it.

To survive a failure, every switch connects to two switches in the layer above. That raises a problem you may have met in earlier modules: if there are two paths between switches, frames can loop forever. **Spanning Tree Protocol (STP)** prevents this by switching off, or "blocking", enough links to leave a loop-free tree. The blocked link waits unused and takes over only if an active link fails. That is how this design stays safe, and it is also its first weakness.

### Following a packet through the tiers

Take one example through the lesson. A web server in rack A, with the address 10.20.1.10, needs to query a database in rack F, with the address 10.20.6.15. The two racks are on different access switches and in different VLANs. The packet leaves the web server and reaches the rack A access switch. Because the destination is in another VLAN, it goes up to the aggregation pair for rack A's row, where it is routed. If rack F sits under a different aggregation pair, the packet goes up again to the core, crosses to the other aggregation pair, goes down to the rack F access switch and finally to the database. The reply makes the same trip back.

That is five switches and six links for two machines that might be a few metres apart. Each hop adds a small delay, and each uplink on the way is shared with all the other traffic using it.

### Where the design runs out of room

The three-tier design has three weaknesses, and understanding them explains why newer designs exist.

The first is **oversubscription**. An access switch with 48 server ports of 10 gigabits each could, in theory, send 480 Gbit/s upward, but it may have only four 40 Gbit/s uplinks, which is 160. The ratio, 3 to 1, is its oversubscription ratio. Designers accept some oversubscription because servers rarely all transmit at full speed at once. The risk comes when the traffic pattern changes and many servers talk across the uplinks together.

The second is **wasted capacity**. STP blocks links on purpose, so you pay for cables and ports that carry nothing until a failure happens. The third is the **failure domain**: the set of devices affected when one thing breaks. If a VLAN is stretched across many racks so that virtual machines can move between them, one loop or one misbehaving server that floods broadcasts can disturb every rack in that VLAN.

None of this makes three-tier wrong. It is well understood, cheap to run for modest sites, and it suits traffic that mostly goes between servers and the outside world. It is simply less suited to traffic between servers, which is the subject of Lesson 3.

### In practice

You rarely rebuild a three-tier network from scratch, but you often have to work inside one. To see how many routed hops sit between two servers, use a trace from one of them:

```text
traceroute 10.20.6.15
```

Each numbered line is a router, or a switch acting as one, that the packet crossed. If both servers share a VLAN there is nothing to trace, because they are in the same segment. A trace that shows three or four hops for two servers in neighbouring racks tells you traffic is climbing to the aggregation or core layer. When an access uplink looks busy, compare its utilisation with its oversubscription ratio before deciding whether to add links or move servers.

### Common mistakes

- Treating the old design as wrong. It works for many sites, and the right choice depends on the traffic.
- Stretching a layer 2 VLAN across many racks without limits, which widens the failure domain.
- Ignoring oversubscription at the uplinks. If 48 server ports share a few uplinks, heavy traffic can exceed what they can carry.
- Assuming links blocked by STP are lost bandwidth that no design can recover. Other designs use them.

### Key ideas

- Three-tier networks have access, aggregation and core layers, and each switch connects to two switches above it.
- Layer 3 routing, firewalls and load balancers traditionally sit at the aggregation layer.
- STP blocks redundant links to prevent loops, so spare capacity sits unused.
- Traffic between racks may climb to the aggregation or core layer and come back down.
- Oversubscription and large layer 2 failure domains are the main limits.

### Key terms

- **Access layer**: the switches servers connect to.
- **Aggregation layer**: the layer that joins access switches together.
- **Core layer**: the high-speed backbone between blocks.
- **Oversubscription**: the ratio of downstream capacity to upstream capacity on a switch.
- **Failure domain**: the set of devices affected by one fault.

## Lesson 2: Spine-leaf architecture

Lesson 1 ended with two complaints: the path between servers depends on where they sit, and spanning tree leaves paid-for links idle. Spine-leaf is a design that answers both. Almost every new data center network is built this way, so after this lesson you should be able to draw a spine-leaf fabric, count its links, and explain how traffic spreads across them.

### The two layers and the rule that joins them

A spine-leaf network has only two layers. **Leaf switches** are the ones servers plug into. They do the job of the old access layer and are usually mounted at the top of each rack, which is why they are also called **top-of-rack (ToR)** switches. **Spine switches** sit above them and have exactly one job: connect leaves to each other. No server ever plugs into a spine.

One rule defines the whole design: every leaf connects to every spine. Leaves do not connect to other leaves, and spines do not connect to other spines. The set of switches and links that results is called a **fabric**, because from the servers' point of view it behaves like one big network with many ports.

Count the links for a small example. With 2 spines and 4 leaves, each leaf has 2 uplinks, one per spine, so the fabric has 4 times 2 which is 8 links. Add a fifth leaf and you add 2 links. Add a third spine and every leaf gains one more uplink.

### Why every path is the same length

Now repeat the experiment from Lesson 1. A web server in rack A, 10.20.1.10, talks to a database in rack F, 10.20.6.15. The servers are under two different leaves. The packet goes from the web server to its leaf, up to any spine, down to the database's leaf and to the database. That is three switches: leaf, spine, leaf. It would be the same three switches for any other pair of servers in different racks. Two servers under the same leaf do not even reach a spine.

This is the practical benefit: the delay between any two racks is the same, so you do not need to think about which rack a service belongs in. Capacity is also easy to reason about, because every leaf has the same uplinks.

### Using every link with ECMP

In Lesson 1, STP kept links idle. A spine-leaf fabric avoids that by routing at layer 3 between leaves and spines instead of switching at layer 2. Each leaf-to-spine link is a routed link with its own IP addresses, and the leaves and spines learn routes from a routing protocol. Large designs often use BGP, the protocol that runs the internet, for this, and link-state protocols such as OSPF are an alternative. RFC 7938, an industry description of large data center routing, explains the BGP approach.

Routing gives each leaf a useful property. To reach a network behind another leaf, a leaf learns one route through each spine, and those routes have the same cost. **Equal-cost multipath (ECMP)** lets the leaf keep all of them and send traffic over all of them at once. Nothing is blocked, because there are no layer 2 loops to prevent.

How does the leaf choose a path for a given packet? It does not split packets one by one, which would deliver them out of order and upset many applications. Instead it computes a hash, a number calculated from fields in the packet header such as the source and destination addresses and the port numbers. All packets of one connection share the same fields and so the same hash, and therefore the same path. Different connections hash to different spines, which spreads the load. Follow the paths in the diagram and note that two connections between the same pair of servers can take different spines.

{{visual:spine-leaf-ecmp}}

The side effect to remember: because the choice is made per connection, one very large transfer uses one path and cannot use the combined bandwidth of all of them. ECMP shines when many connections run together, as they do in a busy data center.

### Growing and failing gracefully

To add server ports, add a leaf and connect it to every spine. To add bandwidth between leaves, add a spine. Neither change needs a redesign. The limit comes from the number of ports on a spine, because each spine needs one port per leaf, so choose spine switches with room to grow.

Failure is also gentle. If a spine fails in the 2-spine example, each leaf still has one working uplink, so the fabric stays up with half the capacity. In a fabric with 4 spines, losing one removes a quarter. This is a strong reason to build more, smaller spines, rather than two large ones.

Layer 2 reach is still sometimes needed, for example when a virtual machine must keep its IP address while moving to another rack. Designs then run an overlay such as VXLAN over the routed fabric. A later module covers it, and for now just note that the routed fabric underneath stays small and stable.

### In practice

A leaf's routing configuration decides whether ECMP actually happens. This fragment is typical of the style used on several vendors' switches, though the exact words vary:

```text
router bgp 65101
 neighbor 10.0.0.1 remote-as 65000
 neighbor 10.0.0.3 remote-as 65000
 maximum-paths 2
```

The leaf has AS number 65101, and both spines share the AS number 65000, as in the RFC 7938 approach. The two `neighbor` lines are the routed links to spine 1 and spine 2. `maximum-paths 2` tells the leaf it may install two equal routes at once. Without it, many platforms keep only one, and half your uplinks would sit idle even though everything is cabled correctly. After configuring it, check the routing table for a remote subnet: it should list two next hops, one per spine. Addresses and AS numbers here are examples, and the syntax on your platform may differ.

### Common mistakes

- Connecting servers directly to spines.
- Linking leaves to each other, which breaks the uniform path length.
- Buying too few spine ports and leaving no room to add leaves.
- Forgetting that ECMP spreads traffic by flow, so one large flow still uses a single path.

### Key ideas

- Leaves connect to servers, spines connect leaves, and every leaf connects to every spine.
- Any two servers on different leaves are three switches apart, always.
- Routed links with ECMP use all uplinks at once, with no blocked links.
- ECMP chooses a path per connection using a hash, so a single flow stays on one path.
- Capacity grows by adding leaves or spines, and a lost spine only reduces capacity.

### Key terms

- **Leaf**: a switch that servers connect to in a spine-leaf fabric.
- **Spine**: a switch that connects leaves to each other.
- **Fabric**: the set of switches and links that together act as one network.
- **ECMP**: using several equal-cost paths at the same time.
- **Top-of-rack (ToR)**: a switch placed at the top of each server rack.

## Lesson 3: East-west vs north-south traffic

Network designers describe traffic by direction because direction decides what the network must be good at. A design that suits a flow of traffic out to the internet may perform badly for traffic between servers. This lesson explains the two directions, why the balance has shifted, and what that means for design, capacity and security. Afterwards you should be able to look at an application and predict which kind of traffic will dominate.

### Two directions on a diagram

Network diagrams are usually drawn with the outside world at the top and servers at the bottom. Traffic that goes up and down the page, entering or leaving the data center, is **north-south traffic**. A user in an office loading a web page from your servers is north-south. So is a server downloading an operating system update.

Traffic that goes sideways, between servers inside the data center, is **east-west traffic**. A web server asking a database for a record is east-west. So is a database copying changes to a backup database in another rack, or a storage system moving data between disks.

In the old days, a typical application was one server answering users, and most traffic was north-south. The three-tier design from Lesson 1 matched that: everything climbed toward the core and out.

### Why east-west traffic grew

Several changes made servers talk to each other far more. Virtualisation lets one physical server host many virtual machines, and those machines often belong to different tiers of one application, so they are spread across racks. Applications are now often split into many small services, called microservices, that call each other. Storage and databases are often spread over many servers that copy data between themselves so a failure does not lose it. A large amount of data work, such as analysing logs or training a model, moves data between servers and never touches the outside.

Take the online store example through the lesson. One customer clicks a product. That is a single north-south request arriving at the web tier. To build the page, the web tier calls a product service, a pricing service, a stock service and a database, each of which may call others and each of which sends a reply. One inbound request becomes ten or more internal ones. Multiply by thousands of customers and the internal traffic is many times larger than the traffic crossing the internet link. The exact ratio is different for every site, which is why you measure it and do not borrow a number.

### What this means for the design

If most traffic is east-west, the path between servers matters more than the path to the internet. In a three-tier network, traffic between racks under different aggregation pairs climbs to the core and back, and those shared uplinks become the bottleneck. Spine-leaf suits east-west traffic because every pair of leaves is the same short distance apart, with several equal paths between them.

Capacity planning changes too. In a three-tier network you would size the core for the sum of what leaves each block. In a fabric, you size the spine layer for the traffic between racks, and a useful question is how much a rack can send to other racks at its busiest. If each rack's servers could together send 100 Gbit/s but the leaf has only 40 Gbit/s of uplinks, then racks are limited to that figure when they talk to each other, however fast the servers are.

The north-south traffic does not disappear. It enters and leaves the fabric through a **border leaf**, a leaf that connects not to servers but to the firewalls, routers and internet or WAN links. Keeping the external connection on dedicated leaves stops outside traffic from being mixed up with the server-facing ports and lets you scale it separately.

### Security follows the traffic

Where traffic flows decides where you can inspect it. If a firewall pair at the edge is the only control, it sees all north-south traffic and none of the east-west traffic. That leaves a gap. If an attacker compromises one web server, they can then talk to every other server in the same segment without the firewall noticing.

There are two common answers. One is to send east-west traffic through firewalls too, but a single pair then becomes the bottleneck Lesson 1 warned about. The other is **microsegmentation**: placing fine-grained rules between workloads, for example allowing the web tier to reach the database tier on its database port only, and blocking the web servers from talking to each other. Rules are enforced at the leaf, on the host, or by a virtual firewall, close to the workload. A later module covers it in depth. The principle for now is that "inside the data center" does not mean "trusted".

### In practice

To find out which direction dominates in your site, measure. Interface counters show how much traffic a port carries. On many switches a command like this shows recent rates for a port:

```text
show interfaces Ethernet1/49 | include rate
```

The command and the output format vary by vendor. Compare the rates on server-facing ports with the rates on the border leaf's links to the internet. If the sum of server traffic is far higher than what crosses the border, east-west dominates. For more detail, **flow records** such as NetFlow or IPFIX, summaries of each conversation between two hosts, tell you which servers talk most. Review them before you decide where to add capacity or where to put segmentation rules.

### Common mistakes

- Sizing only the internet link and ignoring internal capacity.
- Sending all internal traffic through one pair of firewalls, creating a bottleneck.
- Assuming "internal" means "trusted".
- Copying another company's ratio instead of measuring your own.

### Key ideas

- North-south traffic crosses the data center boundary, and east-west traffic stays inside.
- Virtualisation, microservices and distributed storage make east-west traffic grow.
- One user request can cause many internal requests.
- Spine-leaf gives equal, short paths between racks, which suits east-west traffic.
- Segmentation between workloads covers traffic an edge firewall never sees.

### Key terms

- **North-south traffic**: traffic entering or leaving the data center.
- **East-west traffic**: traffic between servers inside the data center.
- **Microsegmentation**: fine-grained rules between workloads, not just at the edge.
- **Border leaf**: a leaf that connects the fabric to external networks.
- **Flow record**: a summary of a conversation between two hosts, such as NetFlow or IPFIX data.

## Lesson 4: Redundancy in the data center

A data center exists to keep services running, so it is built on the assumption that things break. Cables get pulled out by mistake, switches fail, power feeds drop. The skill is making sure no single failure stops anything. This lesson works from the server outward, covering links, switches, gateways, power and external connections, and ends with how to prove it works.

### Single points of failure

A **single point of failure** is one component whose loss stops a service. To find them, take a server and ask what happens if each thing it depends on disappears. If the one cable from the server to its switch is unplugged, the server is cut off. If the switch fails, every server on it is cut off. If the power circuit feeding both the switch and the server trips, both go down together. Redundancy means having a second path or component for each of those, and making sure the two do not share a cause of failure.

### Connecting servers twice

The first step is to give each server two network connections, going to two different switches. Plugging two cables into two ports on the same switch only protects against a cable fault. The switch is still a single point of failure.

Two links can be combined into one logical link with **link aggregation**, standardised as IEEE 802.1AX and negotiated using LACP, the Link Aggregation Control Protocol. The server and switch exchange messages to agree which links to bundle, and traffic is spread across them. If one link fails, the bundle continues on the other.

Normally a bundle must end on a single switch. To spread it over two switches, the pair of switches presents itself to the server as one logical switch. This is called **multi-chassis link aggregation (MLAG)**, and vendors use their own names, such as vPC. The two switches share information over a link between them so the server sees nothing unusual. Each link is active, so you get the bandwidth of both in normal operation.

### Redundant paths and fast detection

Inside a spine-leaf fabric, every leaf has several uplinks, so a failed link or spine only removes one path. Routing protocols notice the loss and stop using that path. How quickly depends on how failure is detected. Routing protocols send periodic hello messages, and declaring a neighbour dead after missing several can take seconds. **Bidirectional Forwarding Detection (BFD)**, defined in RFC 5880, is a lightweight protocol that sends very frequent small packets between two devices, so a broken link can be detected in a fraction of a second and handed to the routing protocol.

Servers also need a default gateway, the router address they send off-subnet traffic to. If that address belongs to one router, its failure strands the subnet. **VRRP**, the Virtual Router Redundancy Protocol (RFC 5798), lets two or more routers share one virtual gateway address. One is master and answers for the address, and if it stops sending its advertisements, a backup takes over without the servers changing anything. Cisco's similar protocol is HSRP. In fabrics where every leaf acts as the gateway for its own servers, a failed leaf only affects its own rack, which is part of the appeal.

### Power, cooling and outside links

Network redundancy is worthless if both devices lose power together. Each switch should have two power supplies, fed from two separate power circuits, ideally through separate power distribution units, the strips that deliver power inside a rack. Cooling is similar: if a cooling failure overheats a room, all the redundant devices in it shut down together.

The same thinking applies outside the building. Use more than one provider for the internet or WAN, and ask where the circuits physically enter. Two providers whose cables share one trench are one failure, not two.

### Proving it works

Redundancy that has never been tested is an assumption. The test must be planned, since a real failure at the wrong moment is the worst way to learn. Plan it in a maintenance window, with the people who own the affected services told in advance: unplug one link of a pair, and watch traffic. Then restore it, and repeat with a switch or a power feed. Measure how long traffic is interrupted, since the answer might be milliseconds or a minute. Fix anything that breaks. A failed test is a good result, because you found the weakness while you were ready for it. Also test for the opposite problem, where both sides think they are in charge, for example both VRRP routers claiming to be master because the link between them failed.

### In practice

A Linux server with two network cards bonded together, a team of links acting as one, is a common setup. To check it:

```bash
cat /proc/net/bonding/bond0
```

The output starts with the bonding mode, such as `IEEE 802.3ad Dynamic link aggregation` for LACP, then lists each member interface with its `MII Status`, which should be `up`. In LACP mode it also shows partner information, so you can confirm the switch agrees. On the switch, a command like `show port-channel summary` shows the state of each bundle, though the name varies by vendor. If one member is down or not bundled, you have lost redundancy even though the server still works, so alert on that state and do not wait for the second failure.

### Common mistakes

- Dual-homing servers to two ports on the same switch, so the switch is still a single point of failure.
- Redundant devices that share one power circuit.
- Making both links active without checking that the server and switch agree on the aggregation mode.
- Never rehearsing a failure.

### Key ideas

- Look for single points of failure by asking what each failure would stop.
- Connect servers to two switches, using LACP link aggregation and MLAG.
- Routing over several uplinks recovers from failure, and BFD speeds up detection.
- VRRP or distributed gateways keep the default gateway available.
- Power, cooling and provider routes need redundancy too, and every design needs testing.

### Key terms

- **LACP**: Link Aggregation Control Protocol, which bundles links into one logical link.
- **MLAG**: link aggregation across two switches that act as one.
- **BFD**: a fast protocol for detecting that a link or path has failed.
- **VRRP**: a protocol that lets routers share a virtual gateway address.
- **Single point of failure**: one component whose failure stops the service.

## Lesson 5: Data center cabling

The cables are the one part of a network you cannot reconfigure from a keyboard. Switches get replaced every few years, but the cable pathways may stay for a decade or more, so mistakes are expensive. This lesson explains the media used, how pluggable optics fit in, where switches are placed, and how to keep the cabling manageable and healthy.

### Copper: cheap and short

Copper cabling carries electrical signals. **Twisted pair**, the familiar network cable with an RJ45 plug, runs up to 100 metres for most speeds. For 10 gigabit Ethernet over twisted pair (10GBASE-T) you need Category 6A cable to reach the full 100 metres, because lower categories reach less. Inside a rack, though, most links are short, and an alternative is cheaper and uses less power: **direct attach copper (DAC)**. A DAC cable is a thick copper cable with transceivers permanently attached to both ends. It is typically used for runs of a few metres, such as server to top-of-rack switch. Because the ends are fixed, you cannot change the speed or swap the module later, so you pick the length and speed you need and plug it in.

### Fibre: distance and speed

**Fibre** carries light through thin glass strands, and handles higher speeds and longer distances than copper, with no electrical interference. There are two types, and they are not interchangeable.

**Multimode fibre** has a wider core, so light travels in several paths. It is used for shorter links, from tens to a few hundred metres depending on speed and fibre grade, and the equipment is cheaper. **Single-mode fibre** has a very thin core and a single path for the light, which carries signals kilometres. It is used between buildings and for long runs inside large sites. Leaf-to-spine links often use multimode in a small room and single-mode in a big one. The two are usually told apart by cable colour, though not reliably, so check the label and the specification.

### Transceivers: the pluggable part

Switch ports do not have the light source built in. Instead the port takes a **transceiver**, a small pluggable module that converts the switch's electrical signals to light, or to another form for copper, and back. Common sizes are SFP+ for 10 Gbit/s, SFP28 for 25, QSFP+ for 40 and QSFP28 for 100 Gbit/s. A larger module can carry several lanes, so a 40 or 100 Gbit/s module may be split into four lanes of 10 or 25 Gbit/s with a breakout cable.

The module determines which fibre it needs. A short-reach multimode module will not work over single-mode fibre, and the other way round. Both ends of the link must use the matching standard. Many switches also check that a module is on a list of supported types, so buying the wrong one can leave the port unusable.

### Where the switches go

Cabling layout follows switch placement. In **top-of-rack** designs, each rack has its own switch. Server cables are a metre or two, and only a few uplinks leave the rack, which suits spine-leaf. With **end-of-row** placement, one larger switch at the end of a row serves many racks, so every server needs a long cable back to it. That means more cable bulk, but fewer switches to manage. Neither is always right. A rack with a few lightly used servers may not justify its own switch, while a rack packed with servers almost always does. Pick based on your rack density and how many cables the paths can hold.

### Keeping it manageable

**Structured cabling** is a plan, not a product: fixed cables run between patch panels, and short patch cords connect equipment to those panels, so changes happen at the panel instead of by pulling long cables. Label both ends of every cable, and keep a record of which port connects to which. A scheme such as rack, position and port makes tracing a fault much faster.

Bunches of cable can block the air equipment needs for cooling, so route them neatly and keep airflow paths clear. Fibre must not be bent tighter than its minimum bend radius, which the manufacturer specifies, since tight bends lose light or break the glass. A fibre link has two strands, one for each direction, and the transmit strand at one end must reach the receive port at the other. Patch cords that are crossed the wrong way are a classic reason a new link will not come up, so when a link stays down, try swapping the two strands at one end before replacing hardware. Finally, keep connectors clean. A speck of dust on the end of a fibre can cause errors that look like a faulty switch, so clean them with approved tools before connecting, and put dust caps back.

### In practice

When a link shows errors, check the optics and fibre before replacing a switch. Many platforms can read the module's light levels:

```text
show interfaces transceiver
```

The output varies by platform, but it usually reports the transmit power and receive power in dBm, with the module's allowed range. If transmit power is normal but receive power at the far end is far below range, the fault lies between the ends: a dirty connector, a bad patch cord or a damaged fibre. Clean the connectors first, then swap the patch cord, and compare readings after each step. Good labels let you find the right cable in minutes.

### Common mistakes

- Mixing multimode and single-mode fibre in one link.
- Buying transceivers that the switch does not support.
- Leaving cables unlabelled or undocumented.
- Bending fibre tighter than its specified radius.

### Key ideas

- Use copper (twisted pair or DAC) for short runs and fibre for speed and distance.
- Multimode suits shorter links and single-mode suits long ones, and they cannot be mixed.
- Transceivers must match the port, the fibre and the other end.
- Top-of-rack switches keep server cables short, and end-of-row needs long runs.
- Labels, patch panels, clean connectors and correct bends keep a network maintainable.

### Key terms

- **DAC**: direct attach copper, a short cable with transceivers fixed to the ends.
- **Transceiver**: a pluggable module that turns electrical signals into light or another signal.
- **Multimode fibre**: fibre used for shorter distances, usually inside a building.
- **Single-mode fibre**: fibre used for long distances.
- **Structured cabling**: an organised, labelled system of cables and patch panels.
