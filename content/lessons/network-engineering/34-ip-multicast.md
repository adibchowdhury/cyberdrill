# Module 34: IP Multicast

Most traffic is **unicast**: one sender, one receiver. Some traffic is for many receivers at once: a video stream to a whole floor, market data to a trading desk, a software update to a thousand machines. Sending one copy per receiver wastes bandwidth. **Multicast** sends a single copy and lets the network duplicate it only where receivers are. This module covers how hosts ask for a stream (IGMP), how routers build the delivery tree (PIM and the rendezvous point), the simpler source-specific model, how multicast behaves in VXLAN and wireless networks, and how to troubleshoot a stream that reaches one floor and not another. Examples use Cisco IOS and IOS XE with documentation and private addresses.

## Lesson 1: IGMP and IGMP snooping

Northwind Logistics has a video server at `10.1.1.50` that sends the live feed of the loading-bay cameras. Forty people across floors 2 and 3 want to watch it. If the server sent each viewer a private copy, it would transmit forty streams, and the link out of the server would carry forty times the traffic of the picture itself. Multicast sends one stream and lets the network copy it only where someone is watching. A multicast stream is useful only to hosts that want it, so the hosts have to tell the network. On IPv4 they do that with **IGMP**. By the end of this lesson you should be able to explain how a host joins a group, how a switch limits where the stream goes, and why one missing device can make a stream die after a few minutes.

### Groups: addressing a set of listeners

In multicast the sender does not address any individual. It sends to a **group address**, an IPv4 address in `224.0.0.0/4`, which means `224.0.0.0` to `239.255.255.255`. Any host that has **joined** that group receives the traffic. The sender does not need to join, and it neither knows nor cares how many hosts are listening. Northwind's cameras use the group `239.10.10.1`.

Some parts of the range have a fixed meaning, and choosing an address carelessly causes trouble:

| Range | Use |
| --- | --- |
| `224.0.0.0/24` | Link-local: never routed beyond one segment. Used by protocols, for example `224.0.0.5` and `224.0.0.6` for OSPF and `224.0.0.10` for EIGRP |
| `232.0.0.0/8` | Source-specific multicast, covered in lesson 3 |
| `239.0.0.0/8` | Administratively scoped: private space for your own groups, like RFC 1918 for unicast |

For an in-house application such as the camera feed, take addresses from `239.0.0.0/8`.

### How a host joins: IGMP

IGMP, the Internet Group Management Protocol, runs between a host and the router on its own network segment. When the loading-bay viewer starts, the host sends a **membership report** saying "I want group `239.10.10.1`". The router now knows it must deliver that group onto this segment.

The router also has to learn when nobody wants the stream any more, and hosts disappear without warning. So one router on each segment acts as the **IGMP querier** and asks regularly, in a **general query**, "which groups does anyone still want?". Hosts that still want a group answer with a report, and the router keeps a list of groups that have at least one member. A host that leaves politely sends a leave message, and the router checks whether anyone else still wants the group. If a group's members stop answering, the router stops forwarding that group onto the segment. The standard default query interval is 125 seconds (RFC 3376), but Cisco IOS routers send queries every 60 seconds by default, so check the interval on your own device. IGMP version 2 is the default on Cisco IOS interfaces; **IGMPv3** adds the ability to name the source, which lesson 3 uses.

### From a group address to an Ethernet address

On Ethernet, a frame needs a destination MAC address. Multicast maps the group address onto one by a fixed rule: the MAC starts with `01:00:5e`, and the lower 23 bits of the IP address fill the rest. A group address has 28 variable bits, so 5 bits are lost, and 32 different IP groups share each MAC address. That is the reason to avoid choosing groups carelessly: two unrelated groups can end up with the same MAC and be delivered together.

Now consider what an ordinary switch does with such a frame. It learns where a MAC address lives by watching source addresses, and a multicast MAC never appears as a source. So the switch has never learned it and treats the frame like an unknown destination: it floods it out of every port in the VLAN. The stream reaches every device on the floor, whether it asked or not.

### IGMP snooping and its querier

**IGMP snooping** is the fix. The switch listens in on the IGMP reports and queries that pass through it and builds a table of which ports lead to members of which groups. It then sends each stream only to those ports, plus the port that leads to the router. Snooping is usually enabled per VLAN, and on many switches it is on by default. Groups in `224.0.0.0/24` are reserved for routing protocols and other network control traffic, so do not expect snooping to limit them.

Snooping has one dependency that catches people out: it needs a **querier**. The switch's table entries expire unless members keep answering queries, and members only answer when asked. If no device on the VLAN sends queries, entries age out and the stream stops for everyone, usually after a few minutes. In a VLAN that has a multicast router, the router is the querier. In a purely layer 2 VLAN with no router, you configure a **snooping querier** on the switch.

### In practice

Check which groups a router knows about on an interface, and who is the querier:

```
R1# show ip igmp groups
Group Address    Interface    Uptime    Expires   Last Reporter
239.10.10.1      Vlan20       00:14:52  00:02:10  10.20.0.55
R1# show ip igmp interface Vlan20
```

The `Expires` column counts down to the next refresh. On the switch, see what snooping learned:

```
SW1# show ip igmp snooping groups
SW1# show ip igmp snooping querier
```

In a VLAN with no multicast router, enable a querier on the switch. Exact commands vary by platform, so check the documentation for your switch model:

```
ip igmp snooping querier
ip igmp snooping vlan 30 querier
ip igmp snooping vlan 30 querier address 10.30.0.2
```

### Common mistakes

- Turning on snooping in a VLAN with no querier, so streams work for a few minutes and then stop.
- Using a group address in `224.0.0.0/24` for an application. Those are link-local and are not routed.
- Picking a group address whose lower 23 bits match another group. Thirty-two IP groups map to each MAC address, so unrelated groups can share a MAC and be flooded together.
- Expecting multicast to cross a router with only IGMP configured. Routing it takes PIM.

### Key ideas

- A multicast group is an address in `224.0.0.0/4`. Senders send to the group and receivers join it; use `239.0.0.0/8` for private applications.
- IGMP runs between a host and its router. Hosts send reports to join, and a querier asks regularly which groups are still wanted.
- A multicast IP address maps to a MAC address beginning `01:00:5e`, with 32 groups sharing each MAC.
- A plain switch floods multicast; IGMP snooping limits it to ports with members and the router port.
- Snooping needs a querier, from a router or from a snooping querier on the switch, or the stream stops after the entries expire.

### Key terms

- **Multicast group**: an IP address in `224.0.0.0/4` that receivers join.
- **IGMP**: the protocol hosts use to join and leave groups on the local segment.
- **Querier**: the device that asks which groups are still wanted.
- **IGMP snooping**: a switch feature that limits multicast to ports with members.
- **Link-local multicast**: groups in `224.0.0.0/24` that stay on one segment.

## Lesson 2: PIM sparse mode and the RP

IGMP only covers one network segment. Northwind's video server sits in the data center and the viewers sit on floors 2 and 3, behind several routers. To carry the stream between routers, they need a protocol that builds the path from source to receivers. That protocol is **PIM**, Protocol Independent Multicast. It is "independent" because it does not run its own topology: it uses whatever the unicast routing table already says. By the end of this lesson you should be able to explain how routers build a multicast tree, what the rendezvous point does, and why a missing route can stop a stream.

### What PIM routers do

PIM routers find each other by sending Hello messages to `224.0.0.13` on every interface where PIM is enabled, and PIM itself travels as IP protocol number 103. Once neighbors exist, they exchange **join** and **prune** messages: a join says "send this stream toward me", and a prune says "stop". The result is a **multicast tree** with the source at the root and the receivers at the leaves. Each router on the tree keeps an **outgoing interface list**, the interfaces it must copy the stream to.

A multicast stream is carried in UDP, so there is no retransmission. A lost packet is not recovered, and loss shows up as glitches or gaps in the picture.

### RPF: how multicast avoids loops

Unicast loops are stopped by the TTL, but a multicast packet is copied at every branch, so a loop would multiply it. PIM uses **reverse path forwarding**, RPF. A router accepts a multicast packet only if it arrives on the interface that the unicast routing table would use to reach the **source**. A packet arriving on any other interface is dropped. This makes RPF the first thing to check when a stream is missing: if the unicast route to the source points out one interface and the stream arrives on another, or if there is no route to the source at all, the stream is silently discarded.

### Sparse mode and the rendezvous point

The normal mode today is **sparse mode**, PIM-SM. It assumes receivers are few and spread out, so nothing is forwarded until a receiver asks for it. An older alternative, dense mode, flooded everywhere and then pruned, and is rarely used now.

The difficulty in sparse mode is that a receiver asks for a group without knowing who is sending to it, and a source sends without knowing who is listening. They need a meeting point, called the **rendezvous point**, the RP. The process runs in a fixed order:

1. A receiver joins `239.10.10.1` using IGMP.
2. The last-hop router, the one nearest the receiver, sends a **(\*,G) join** toward the RP. The star means "any source"; G is the group. Each router on the way records the join, building a **shared tree** rooted at the RP.
3. The source starts sending. Its first-hop router, the one nearest the source, **registers** with the RP by wrapping the packets in unicast Register messages.
4. The RP sends a join toward the source, so the stream starts to flow natively, and tells the first-hop router to stop registering.
5. The stream flows from the source to the RP and down the shared tree to the receiver.

### Switching to the shortest path

The path through the RP may be longer than the direct route from source to receiver. So once the last-hop router sees traffic arriving, it sends an **(S,G) join** straight toward the source, where S is the source's address. The stream then switches to the **shortest path tree**, and the router sends a prune toward the RP for the shared tree. The `show ip mroute` command lists both kinds of entry, and a router that has switched shows a `(*,G)` line and an `(S,G)` line for the same group.

The reason for this two-stage design is cost. Building a tree rooted at the RP is cheap and needs no knowledge of the source, so the stream can start quickly. Moving to the shortest path afterwards then fixes the route, so a viewer on floor 3 does not keep receiving the stream by way of a distant core router when the source is two hops away. If you ever see both a `(*,G)` and an `(S,G)` entry, the network is working as designed, and if you see only a `(*,G)` entry with no stream, the source is probably not reaching the RP.

### Choosing and protecting the RP

Every router must agree on which RP serves which group. There are three common methods. **Static RP** configures the same address on every router, which is simple and predictable. **Auto-RP** is Cisco's older dynamic method. **BSR**, the bootstrap router, is the standards-based dynamic method. For resilience, **anycast RP** shares one address between two or more RPs and uses MSDP or PIM to keep them in step.

Put the RP address on a **loopback** and advertise it in your routing protocol, so it does not depend on one physical interface. The RP is a single point of failure unless you design redundancy.

### In practice

Enable multicast routing, PIM on the routed interfaces and a static RP on every router. The RP here is the loopback `10.255.0.1` on the core:

```
ip multicast-routing
ip pim rp-address 10.255.0.1
!
interface GigabitEthernet0/0
 ip pim sparse-mode
interface Vlan20
 ip pim sparse-mode
```

Check neighbors and the RP mapping:

```
R1# show ip pim neighbor
R1# show ip pim rp mapping
```

Look at the multicast routing table. A `(*, G)` line shows the shared tree and an `(S, G)` line shows the source tree:

```
R1# show ip mroute 239.10.10.1
(*, 239.10.10.1), 00:03:11/00:02:49, RP 10.255.0.1, flags: S
  Incoming interface: GigabitEthernet0/1, RPF nbr 10.0.0.1
  Outgoing interface list:
    Vlan20, Forward/Sparse, 00:03:11/00:02:49
(10.1.1.50, 239.10.10.1), 00:02:03/00:01:27, flags: T
```

Check the RPF result for a source:

```
R1# show ip rpf 10.1.1.50
```

### Common mistakes

- Forgetting `ip pim sparse-mode` on one interface in the path, so the join stops there.
- Configuring a different RP on two routers, so they build separate trees.
- Having no unicast route to the RP or to the source, so RPF fails.
- Putting the RP on a physical interface address of a router that may be shut down.
- Expecting multicast to work with PIM in the middle but not on the router next to the receivers.

### Key ideas

- PIM builds multicast trees from the unicast routing table; neighbors use Hellos to `224.0.0.13` and IP protocol 103.
- RPF accepts a packet only on the interface that leads back to its source, which prevents loops and is a common reason streams vanish.
- In sparse mode nothing flows until a receiver joins. Receivers join the shared tree toward the RP with a (\*,G) join; sources register with the RP.
- The last-hop router can switch to the shortest path tree with an (S,G) join and prune the shared tree.
- All routers must agree on the RP, which should sit on a loopback and be made resilient.

### Key terms

- **PIM**: the routing protocol that builds multicast trees from the unicast table.
- **RPF**: the check that a packet arrived on the interface that leads back to its source.
- **Rendezvous point (RP)**: the router where sources and receivers meet in sparse mode.
- **Shared tree, (\*,G)**: the tree rooted at the RP for any source of a group.
- **Shortest path tree, (S,G)**: the tree from one source straight to receivers.
- **Anycast RP**: two or more RPs sharing one address for resilience.

## Lesson 3: Source-specific multicast

Look again at the sparse mode process in lesson 2. All of its extra machinery, the RP, the shared tree and the register step, exists for one reason: a receiver asks for a group without knowing who sends to it. In many real networks that is not true. Northwind's viewers know the camera feed comes from `10.1.1.50`, and the stream always comes from exactly that server. If the receiver already knows the source, the RP is unnecessary. That is **source-specific multicast**, SSM. By the end of this lesson you should be able to explain what a channel is, what SSM removes from the design, and when to choose it.

### From groups to channels

In the model of the last lesson, a receiver asks for "group `239.10.10.1`" and gets traffic from whoever sends to it. In SSM a receiver asks for a **channel**: a specific source and group together, written `(S,G)`. A viewer asks for "source `10.1.1.50`, group `232.10.10.1`". Only traffic from that source for that group is delivered to it.

This has a useful consequence. Two different sources can send to the same group address without interfering, because the channel is the pair, not the group alone. A receiver listening to `(10.1.1.50, 232.10.10.1)` never sees traffic from `(10.2.2.60, 232.10.10.1)`.

Think of it as the difference between tuning in to a radio frequency and subscribing to one named station. The frequency, the group, can carry whoever happens to transmit on it. The named station, the channel, is exactly one broadcaster, and nobody else on that frequency is heard. Because each router tracks channels and not just groups, SSM needs slightly more state per stream, but in return it needs no coordination between routers about where a meeting point is.

### What the host must support: IGMPv3

A host has to name the source in its membership report, and the old IGMP cannot. IGMP version 2 reports carry only a group address. **IGMPv3** adds a source list. So SSM needs IGMPv3 on the receivers and on the router interfaces facing them. For hosts that cannot use IGMPv3, Cisco IOS documents workarounds (IGMP v3lite and URD), but they are extra work to configure and maintain, so they are best avoided in a new design.

The choice of the source is also made by the **application or client**, not by the network. The host's software must be written to ask for a channel. Check this before you plan an SSM design, because a viewer program that only knows "group address" cannot use it.

The default SSM range is `232.0.0.0/8`. Routers treat joins for these groups specially, as RFC 4607 specifies.

### What SSM takes away

Because the receiver names the source, the last-hop router can build the shortest path tree toward that source immediately. There is **no RP**, no shared tree and no register process. Compare this with lesson 2, where five steps and a meeting point were needed before the first packet arrived: in SSM the join goes straight toward `10.1.1.50`, and the stream follows the same route back. Several things get simpler at once:

- The RP is no longer a single point of failure, because there is none.
- The configuration shrinks: one command per router instead of an RP design.
- A whole class of misbehavior disappears. In sparse mode any host can send into a group and receivers get it. In SSM, only traffic from the named source reaches the receivers, so a stray or malicious sender is ignored.

Security is a real advantage. In sparse mode, any host that sends to `239.10.10.1` can inject traffic into Northwind's camera feed, because receivers accept the group from whoever sends. With SSM, a router forwards only traffic from the source in the channel, so a stray host sending to the same group address reaches nobody. SSM does not authenticate the source, so it is no substitute for filtering, but it removes the easiest abuse.

### When SSM fits and when it does not

SSM suits applications where the receivers know the source: a company's video service, IPTV and a set of known data publishers. It suits streams with a single, stable source far better than applications where the sender can be anyone, such as a conference call with many speakers, or a service whose source address changes. In those cases the receivers cannot name a source in advance.

A network does not have to choose one model. It can run SSM for `232.0.0.0/8` and sparse mode with an RP for the rest, so each application uses the model it fits. The routers must agree on which groups are SSM: an SSM range configured on only some of them means the rest still build shared trees for those groups and look for an RP that does not exist. Northwind's camera feed is a good SSM case, because its single encoder at `10.1.1.50` never changes, while a video conference between offices, where any participant may send, needs the any-source model.

### In practice

Enable SSM on the routers with the default range, PIM on the interfaces, and IGMPv3 on the receiver-facing interfaces:

```
ip multicast-routing
ip pim ssm default
!
interface Vlan20
 ip pim sparse-mode
 ip igmp version 3
```

A receiver joins the channel `(10.1.1.50, 232.10.10.1)`. Check what the router recorded:

```
R1# show ip igmp groups 232.10.10.1 detail
R1# show ip mroute 232.10.10.1
(10.1.1.50, 232.10.10.1), 00:01:12/00:02:18, flags: sTI
```

The lowercase `s` flag marks an SSM group; the flags legend printed above your own `show ip mroute` output explains the others, so read it rather than guess. With SSM only source-specific trees are built, so there is no `(*,G)` entry for an SSM group. If a stream starts working only when the host runs a particular player or setting, check which IGMP version the host uses.

### Common mistakes

- Using a group outside `232.0.0.0/8` and expecting SSM behavior with no further configuration.
- Leaving a receiver interface on IGMPv2, so the router never sees the source.
- Having some routers know the SSM range and others not, so part of the network builds a shared tree.
- Using SSM for an application where the source address changes, so receivers cannot name it.
- Forgetting that firewalls and access lists must allow IGMPv3 and PIM as well as the stream.

### Key ideas

- In SSM a receiver asks for a channel, a specific source and group `(S,G)`.
- SSM needs IGMPv3, and the application must choose the source.
- The default range is `232.0.0.0/8`; there is no RP, shared tree or register process.
- Two sources can use the same group without interfering.
- SSM fits known, stable sources; sparse mode with an RP fits applications where the sender can be anyone. A network can run both.

### Key terms

- **SSM**: source-specific multicast, where receivers join a named source and group.
- **Channel**: a source and group pair, `(S,G)`.
- **IGMPv3**: the IGMP version that allows a host to name a source.
- **`232.0.0.0/8`**: the default IPv4 range for SSM.

## Lesson 4: Multicast in VXLAN and wireless

Multicast was designed for wired networks, where every receiver is on a switch port and every link has plenty of room. Two modern environments change how it behaves: overlay fabrics such as VXLAN in the data center, and Wi-Fi. By the end of this lesson you should be able to explain why each needs special thought, and which settings to look at when a stream misbehaves in either.

### VXLAN and the traffic it must copy

**VXLAN** is a technique that carries layer 2 segments over a routed network by wrapping each Ethernet frame in a UDP packet. The routed network that carries the packets is called the **underlay**, and the layer 2 segments built on top of it are the **overlay**. Each segment has an identifier, a VNI. A device at the edge of the fabric, called a VTEP (VXLAN tunnel endpoint), wraps the frames of its local hosts when they enter the tunnel and unwraps them at the other end, so hosts on different VTEPs behave as if they were on one switch.

A layer 2 segment has to behave like one: a broadcast sent by one host must reach every other host in the segment, even if they sit on different VTEPs across the fabric. The same applies to frames to unknown destinations, and to multicast. This group is called **BUM traffic**: broadcast, unknown unicast and multicast. The fabric must copy BUM traffic to every VTEP in the segment, and there are two ways to do it.

### Two ways to replicate BUM traffic

With **multicast in the underlay**, each VNI maps to a multicast group. A VTEP sends BUM traffic to that group, and the underlay replicates it using PIM. This scales well, but you must run PIM in the underlay and design its RPs.

With **ingress replication**, also called head-end replication, the sending VTEP makes one unicast copy for each remote VTEP that needs it. The underlay then needs no multicast at all, which makes it simpler to run. The cost is bandwidth and CPU on the sending device, which grow with the number of remote devices.

### Tenant multicast is a separate feature

Do not mix up BUM replication with **tenant multicast**: applications inside the overlay that use multicast themselves, such as Northwind's camera feed running across a data center fabric. The fabric treats such a stream as ordinary BUM traffic unless it supports tenant multicast, which many fabrics offer through features such as IGMP snooping in the overlay and tenant routed multicast. Check what your platform supports before promising it. A fabric that replicates BUM traffic correctly may still flood every tenant stream to every VTEP.

### Why wireless treats multicast differently

On a wired Ethernet link a frame is delivered reliably. On Wi-Fi, unicast frames are acknowledged, and the access point adapts the speed to each client's signal. Multicast and broadcast frames get neither. A multicast frame is sent without an acknowledgment, and Cisco's documentation says it is not retransmitted at the MAC layer. It is sent at one of the configured mandatory data rates, often a low **basic data rate**, so that even the farthest client can decode it. A high-bitrate video stream sent that way occupies the radio channel for a long time per packet, and the airtime is shared by every client on that access point, so one stream can slow everyone down.

Many wireless controllers offer **multicast-to-unicast** conversion. The access point turns one multicast frame into a separate unicast frame for each interested client. Each copy is a unicast frame, which is acknowledged and can use a higher rate, so delivery is more reliable. Cisco's Catalyst 9800 documentation notes that its multicast-to-unicast mode is limited to certain platforms, so check yours. The cost is that airtime use grows with every client, so it fits small groups and not hundreds of viewers. Controllers also decide how multicast reaches the access points over the CAPWAP tunnel, either as repeated unicast copies or by using multicast on the wired side, which the wired network must then support.

### Roaming and design rule

A wireless client moves between access points and may need to rejoin its groups after moving. IGMP snooping features on the controller help keep the membership right, but a roam can still cause a short gap. Transfers between access points are not instant, and the client's IGMP report may have to reach the new access point's controller before the stream arrives, so viewers can see a short freeze when they walk between floors. The design rule that follows is simple: keep high-bitrate multicast on wired links wherever you can, and use wireless for small, low-rate streams or for clients that have a unicast alternative.

### In practice

Check how a VXLAN device replicates BUM traffic for each segment (Cisco NX-OS style):

```
leaf1# show nve vni
```

The output shows whether each VNI uses a multicast group or ingress replication. If the underlay uses multicast, confirm PIM neighbors and RP mappings as in any other multicast network:

```
leaf1# show ip pim neighbor
leaf1# show ip pim rp
```

On a wireless controller, look at the multicast settings. Names differ by vendor, but look for multicast mode, multicast-to-unicast and IGMP snooping. Confirm that the VLAN used by the stream is allowed on the access point's trunk, test with a few clients before a launch, and watch airtime utilization on the access point while the stream runs.

### Common mistakes

- Assuming a VXLAN fabric supports tenant multicast because it supports BUM replication. They are different features.
- Enabling multicast in the underlay without planning an RP or PIM.
- Streaming high-bitrate video to a crowd of wireless clients at the lowest data rate.
- Turning on multicast-to-unicast for a large group, and exhausting airtime.
- Forgetting that wireless clients change access points and may not rejoin the group quickly.

### Key ideas

- VXLAN carries layer 2 over a routed underlay, and BUM traffic must reach every VTEP in a segment.
- BUM replication uses multicast in the underlay, which needs PIM, or ingress replication, which needs only unicast but costs the sender more.
- Tenant multicast is a separate fabric feature from BUM replication.
- Wi-Fi sends multicast without acknowledgment and at a low basic rate, so streams consume a lot of airtime.
- Multicast-to-unicast makes delivery reliable but costs airtime per client, so use it for small groups.
- Keep high-bitrate multicast on wired links.

### Key terms

- **BUM traffic**: broadcast, unknown unicast and multicast traffic.
- **Ingress replication**: the sending device copies BUM traffic once per remote device.
- **Underlay multicast**: using PIM in the transport network to replicate VXLAN BUM traffic.
- **Basic data rate**: the low rate at which Wi-Fi sends multicast and broadcast frames.
- **Multicast-to-unicast**: converting a multicast frame into per-client unicast frames on wireless.

## Lesson 5: Troubleshoot video that works on one floor only

A ticket arrives: the loading-bay camera feed plays on floor 2 but not on floor 3. Both floors share the same core and the same cameras. This is the situation multicast makes difficult, because the fault could be in the host, the switch, the router, the RP or the path between them. You will use the layers from this module in order, from the receiver back toward the source, and change one thing at a time. By the end you should be able to follow that method and find the common causes quickly.

### Define the problem exactly

Before you touch a device, pin down the facts. Which group address and which source? Which VLANs and switches serve floor 2 and floor 3? And does the stream fail from the start, or does it work and then stop after a few minutes? The last question is the most valuable. A stream that starts and dies after a few minutes points to IGMP membership expiring, which means snooping without a querier. A stream that never starts points at joins, PIM or RPF.

### Compare the working and failing floors

Floor 2 works and floor 3 does not. The difference between them is the answer, and it is nearly always one setting, not a redesign. Put the VLAN, the router interface, the switch configuration and the IGMP settings side by side. Start with the cheap, concrete differences: is floor 3's VLAN interface routed or only switched, is snooping on in one VLAN and off in the other, do both VLANs use the same IGMP version, are the access switches the same model and software? Write the answers down in two columns before you form a theory, because a theory formed first tends to hide the one difference that matters. In multicast, a difference you might dismiss in unicast, such as one VLAN having no routed interface, is often the entire cause.

### Walk from the receiver to the source

Each step below answers one question, and a "no" at any step means you have found the layer to fix. Do not skip ahead: a PIM problem found while the receiver never joined is a distraction.

1. **The receiver.** Check that the host joined the group. On the router for floor 3, `show ip igmp groups` shows the VLAN's members. If the group is missing, the host's report never arrived, was blocked or the host does not send it.
2. **Snooping and the querier.** If the floor 3 VLAN has IGMP snooping but no querier, members are not asked to refresh. Check `show ip igmp snooping querier` for the VLAN. A missing querier is a classic cause of "works at first, then stops", and of one VLAN failing where another works.
3. **PIM on the path.** Check that the VLAN interface or uplink has PIM sparse mode and that PIM neighbors are up. Look at `show ip mroute` for the group on the last-hop router. A `(*,G)` entry with an empty outgoing interface list means the router knows the group but has nowhere to send it.
4. **The RP and the source.** Check that every router uses the same RP (`show ip pim rp mapping`) and that the source's first-hop router sees the stream.
5. **RPF.** If the stream arrives on the wrong interface, the router drops it. Use `show ip rpf <source>` and compare the result to where traffic actually enters.
6. **Limits and policy.** Check TTL thresholds on the stream, multicast access lists or firewalls between floors, and any `ip multicast boundary` settings.

The first two steps are cheap and find the most. The host's join is the foundation: if the router for floor 3 has no entry in `show ip igmp groups` for `239.10.10.1`, nothing above it can work, and you should look at the host and the switch port before the routers. When the entry exists, the next suspect is the layer 2 path that carries it. Snooping silently depends on a querier, and a VLAN without a routed interface has none unless you configured one.

From the third step on, you are checking the routers. A useful habit is to look at the outgoing interface list in `show ip mroute`: if the floor 3 VLAN interface is missing from it, the router never heard or has forgotten the join, which sends you back to IGMP. If the interface is listed but the stream does not arrive, look upstream: is the packet count rising on the entry, and does `show ip rpf` agree with the interface the stream really arrives on? A counter that does not move tells you the stream is not reaching that router at all.

Last, remember that multicast fails quietly. Nothing logs an error when a packet is dropped by an RPF check, a multicast boundary or an access list, so you find those faults by comparing what should be there with what is, one hop at a time.

### Fix, then verify like a user

Make one change, then check `show ip igmp groups` and `show ip mroute` again and test a real player. Do not stop when the stream plays once: wait past the IGMP timeout, a few minutes, to confirm it stays up. Test from a wired client as well, because a laptop on Wi-Fi can fail for wireless reasons, as lesson 4 explained. If the stream plays for a while and then stops again, you have not fixed the real fault. Look at the time it takes to stop, and compare it with the querier interval and the group membership timeout shown in the IGMP output, because a failure that matches those numbers points straight back to membership expiring. Finally document the cause, for example "no IGMP querier on VLAN 30", so the next engineer who adds a floor does not repeat it.

### In practice

Floor 3's VLAN 30 has no multicast router on it, only layer 2 switches. Start at the access switch:

```
SW3# show ip igmp snooping vlan 30
SW3# show ip igmp snooping querier vlan 30
```

The output shows no querier. Floor 2's VLAN 20 has a routed interface with PIM, so the router there is the querier, which explains why it works. Fix it by putting `ip pim sparse-mode` on the VLAN 30 interface on the router so that it queries, or by configuring a snooping querier on the switch:

```
SW3(config)# ip igmp snooping querier
SW3(config)# ip igmp snooping vlan 30 querier
```

Verify. The group appears with a member, and the stream plays on a test client:

```
SW3# show ip igmp snooping groups vlan 30
R1# show ip mroute 239.10.10.1
```

Close the ticket with what was wrong, what you changed and how you tested it.

### Common mistakes

- Changing PIM or the RP when the fault is IGMP membership on one VLAN.
- Stopping after the stream plays once, and not waiting past the IGMP timeout to confirm it stays up.
- Testing only from a laptop on Wi-Fi, and blaming the network for wireless behavior.
- Fixing the symptom with a static group join and leaving the real problem in place.
- Skipping documentation, so the same fault returns when the next floor is added.

### Key ideas

- Define the problem first: group, source, VLANs, and whether the stream fails at once or after a few minutes.
- Compare the working floor with the failing one; the difference is the answer.
- Work from receiver to source: IGMP membership, snooping and querier, PIM and the outgoing interface list, the RP, RPF, then limits and policy.
- A stream that dies after a few minutes usually means no querier. A stream that never starts points at joins, PIM or RPF.
- Change one thing, verify past the IGMP timeout with a real client, and document the cause.

### Key terms

- **Last-hop router**: the router closest to the receivers.
- **First-hop router**: the router closest to the source.
- **Outgoing interface list**: the interfaces a multicast entry forwards to.
- **IGMP timeout**: the time after which membership expires if it is not refreshed.
- **Static join**: a configured group membership used for testing, not a fix.
