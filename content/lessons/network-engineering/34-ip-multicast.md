# Module 34: IP Multicast

Most traffic is **unicast**: one sender, one receiver. Some traffic is for many receivers at once: a video stream to a whole floor, market data to a trading desk, a software update to a thousand machines. Sending one copy per receiver wastes bandwidth. **Multicast** sends a single copy and lets the network duplicate it only where receivers are. This module covers how hosts ask for a stream (IGMP), how routers build the delivery tree (PIM and the rendezvous point), the simpler source-specific model, how multicast behaves in VXLAN and wireless networks, and how to troubleshoot a stream that reaches one floor and not another. Examples use Cisco IOS and IOS XE with documentation and private addresses.

## Lesson 1: IGMP and IGMP snooping

A multicast stream is useful only to hosts that want it. The host has to tell the network. On IPv4 it does that with **IGMP**.

### Key ideas
- A multicast **group** is an IPv4 address in `224.0.0.0/4` (`224.0.0.0` to `239.255.255.255`). A sender sends to the group address, and every host that joined the group receives it. The sender does not need to join.
- Some ranges have a special meaning. `224.0.0.0/24` is **link-local** and is never routed (for example `224.0.0.5` and `224.0.0.6` for OSPF, `224.0.0.10` for EIGRP). `232.0.0.0/8` is for **source-specific multicast**. `239.0.0.0/8` is **administratively scoped**, the private space for your own groups, like RFC 1918 for unicast.
- **IGMP** (Internet Group Management Protocol) runs between a host and its local router. A host sends a **membership report** to join a group, and a router sends **queries** to ask which groups are still wanted. IGMP version 2 is common. **IGMPv3** adds the ability to name the source, which source-specific multicast needs.
- On each LAN segment one router is the **IGMP querier**. It sends general queries about every 125 seconds. Hosts reply, and the router keeps a list of groups with at least one member. When the last member leaves or stops answering, the router stops forwarding that group onto the segment.
- On Ethernet, a multicast IP address maps to a multicast MAC address that starts `01:00:5e`, followed by the lower 23 bits of the IP address. Multicast frames are **flooded** like broadcasts by a plain switch, because the destination MAC never appears as a source.
- **IGMP snooping** fixes that. A switch listens to IGMP reports and queries and builds a table of which ports lead to members. It then sends the stream only to those ports and to the port that leads to the router.
- Snooping depends on a **querier**. If no device on the VLAN sends queries, members never get asked to refresh, and the snooping table entries age out. The stream then stops for them, usually after a few minutes. In a VLAN with no multicast router (a pure layer 2 VLAN), configure a **snooping querier** on the switch.
- Snooping is on by default on many switches, per VLAN. Link-local groups (`224.0.0.x`) are always flooded and do not use snooping.

### In practice
- Check which groups a router knows about on an interface:

```
R1# show ip igmp groups
Group Address    Interface    Uptime    Expires   Last Reporter
239.10.10.1      Vlan20       00:14:52  00:02:10  10.20.0.55
```

- Check the querier and IGMP version on an interface:

```
R1# show ip igmp interface Vlan20
```

- Check what a switch learned with snooping:

```
SW1# show ip igmp snooping groups
SW1# show ip igmp snooping querier
```

- In a VLAN with no multicast router, enable a querier on the switch:

```
ip igmp snooping querier
ip igmp snooping vlan 30 querier
ip igmp snooping vlan 30 querier address 10.30.0.2
```

  Exact commands vary by platform, so check the documentation for your switch model.

### Common mistakes
- Turning on snooping in a VLAN with no querier, so streams work for a few minutes and then stop.
- Using a group address in `224.0.0.0/24` for an application. Those are link-local and are not routed.
- Picking a group address whose lower 23 bits match another group. Thirty-two IP groups map to each MAC address, so unrelated groups can share a MAC and be flooded together.
- Expecting multicast to cross a router with only IGMP configured. Routing it takes PIM.

### Key terms
- **Multicast group**: an IP address in `224.0.0.0/4` that receivers join.
- **IGMP**: the protocol hosts use to join and leave groups on the local segment.
- **Querier**: the device that asks which groups are still wanted.
- **IGMP snooping**: a switch feature that limits multicast to ports with members.
- **Link-local multicast**: groups in `224.0.0.0/24` that stay on one segment.

## Lesson 2: PIM sparse mode and the RP

IGMP only covers one segment. To carry a stream between routers, they need a protocol that builds the path from source to receivers. That protocol is **PIM** (Protocol Independent Multicast). It is "independent" because it uses the existing unicast routing table and does not run its own topology.

### Key ideas
- PIM routers become neighbors by sending Hellos to `224.0.0.13` on each PIM-enabled interface. PIM runs as IP protocol number 103.
- **RPF** (reverse path forwarding) stops loops. A router accepts a multicast packet only if it arrives on the interface the unicast table would use to reach the **source**. A packet on any other interface is dropped. When a stream is missing, an RPF failure is one of the first things to check.
- **Sparse mode** (PIM-SM) assumes receivers are few and spread out. Nothing is forwarded until a receiver asks for it. This is the normal mode for modern networks. An old alternative, dense mode, flooded everywhere and then pruned, and is rarely used.
- Sparse mode uses a meeting point called the **rendezvous point** (RP). Receivers' routers send a **(\*,G) join** toward the RP, which builds a **shared tree** rooted at the RP. A source's first-hop router **registers** with the RP so the RP knows the source exists. Traffic flows from the source to the RP, and from the RP down the shared tree to receivers.
- The shared path may be longer than the best path. So once the last-hop router sees traffic, it can send an **(S,G) join** straight toward the source, and the stream switches to the **shortest path tree**. After that, it sends a prune toward the RP.
- **(\*,G)** means any source for group G. **(S,G)** means source S for group G. The `show ip mroute` command lists these entries.
- Every router must agree on which RP serves which group. There are three common methods. **Static RP** configures the same address on every router, and it is simple and predictable. **Auto-RP** is Cisco's older dynamic method. **BSR** (bootstrap router) is the standards-based dynamic method. Anycast RP with MSDP shares load and gives resilience across two or more RPs.
- Put the RP address on a **loopback** and advertise it in the routing protocol, so it does not depend on one physical interface. The RP is a single point of failure unless you design redundancy.
- A multicast stream is UDP. There is no retransmission, so loss shows up as picture glitches or gaps.

### In practice
- Enable multicast routing, PIM on the routed interfaces and a static RP on every router:

```
ip multicast-routing
ip pim rp-address 10.255.0.1
!
interface GigabitEthernet0/0
 ip pim sparse-mode
interface Vlan20
 ip pim sparse-mode
```

- Check neighbors and the RP mapping:

```
R1# show ip pim neighbor
R1# show ip pim rp mapping
```

- Look at the multicast routing table. A `(*, G)` line shows the shared tree and an `(S, G)` line shows the source tree:

```
R1# show ip mroute 239.10.10.1
(*, 239.10.10.1), 00:03:11/00:02:49, RP 10.255.0.1, flags: S
  Incoming interface: GigabitEthernet0/1, RPF nbr 10.0.0.1
  Outgoing interface list:
    Vlan20, Forward/Sparse, 00:03:11/00:02:49
(10.1.1.50, 239.10.10.1), 00:02:03/00:01:27, flags: T
```

- Check the RPF result for a source:

```
R1# show ip rpf 10.1.1.50
```

### Common mistakes
- Forgetting `ip pim sparse-mode` on one interface in the path, so the join stops there.
- Configuring a different RP on two routers, so they build separate trees.
- Having no unicast route to the RP or to the source, so RPF fails.
- Putting the RP on a physical interface address of a router that may be shut down.
- Expecting multicast to work with PIM in the middle but not on the router next to the receivers.

### Key terms
- **PIM**: the routing protocol that builds multicast trees from the unicast table.
- **RPF**: the check that a packet arrived on the interface that leads back to its source.
- **Rendezvous point (RP)**: the router where sources and receivers meet in sparse mode.
- **Shared tree, (\*,G)**: the tree rooted at the RP for any source of a group.
- **Shortest path tree, (S,G)**: the tree from one source straight to receivers.
- **Anycast RP**: two or more RPs sharing one address for resilience.

## Lesson 3: Source-specific multicast

The shared tree and the RP exist because a receiver in sparse mode asks for a group without knowing who sends it. If the receiver already knows the source, the RP is unnecessary. That is **source-specific multicast** (SSM).

### Key ideas
- In SSM a receiver asks for a **channel**: a specific source and group together, written `(S,G)`. It joins the exact stream, not "anyone sending to this group".
- SSM needs **IGMPv3**. IGMPv2 hosts cannot name a source. For hosts that only support IGMPv2 there is a mapping feature, but it is extra work.
- The default SSM range is `232.0.0.0/8`. Routers build the shortest path tree toward the source at once. There is **no RP**, no shared tree and no register process.
- That removes the RP as a single point of failure, simplifies the design and avoids a class of attacks where any host can send into a group. Only traffic from the named source reaches receivers.
- Two sources can use the same group address in SSM without interfering, because the channel is the pair `(S,G)`, not the group alone.
- SSM suits applications where the receivers know the source. Examples are a company's video service, IPTV and a set of known data publishers. It suits streams with a single known source better than applications where the sender can be anyone, such as a conference with many speakers.
- A network can run both: SSM for `232.0.0.0/8` and sparse mode with an RP for the rest.
- SSM needs the **application or client** to choose the source. The host's software must support it, so check this before you plan.

### In practice
- Enable SSM on the routers with the default range and IGMPv3 on the receiver interfaces:

```
ip multicast-routing
ip pim ssm default
!
interface Vlan20
 ip pim sparse-mode
 ip igmp version 3
```

- A receiver joins channel `(10.1.1.50, 232.10.10.1)`. Check what the router recorded:

```
R1# show ip igmp groups 232.10.10.1 detail
R1# show ip mroute 232.10.10.1
(10.1.1.50, 232.10.10.1), 00:01:12/00:02:18, flags: sTI
```

  There is no `(*,G)` entry for an SSM group.
- If a stream starts working only when the host runs a particular player or setting, check which IGMP version the host uses.

### Common mistakes
- Using a group outside `232.0.0.0/8` and expecting SSM behavior with no further configuration.
- Leaving a receiver interface on IGMPv2, so the router never sees the source.
- Having some routers know the SSM range and others not, so part of the network builds a shared tree.
- Using SSM for an application where the source address changes, so receivers cannot name it.
- Forgetting that firewalls and access lists must allow IGMPv3 and PIM as well as the stream.

### Key terms
- **SSM**: source-specific multicast, where receivers join a named source and group.
- **Channel**: a source and group pair, `(S,G)`.
- **IGMPv3**: the IGMP version that allows a host to name a source.
- **`232.0.0.0/8`**: the default IPv4 range for SSM.

## Lesson 4: Multicast in VXLAN and wireless

Multicast was designed for wired networks where every receiver is on a switch port. Two modern environments change how it behaves: overlay fabrics such as VXLAN, and Wi-Fi.

### Key ideas
- **VXLAN and BUM traffic.** A VXLAN overlay carries layer 2 segments over a routed underlay. Broadcast, unknown unicast and multicast traffic (BUM) has to reach every endpoint in the segment. There are two approaches. With **multicast in the underlay**, each VXLAN segment maps to a multicast group, and the underlay replicates BUM traffic using PIM. With **ingress replication** (also called head-end replication), the sending device makes one unicast copy for each remote device, and the underlay needs no multicast.
- Ingress replication is simpler to run because the underlay is only unicast. It costs more bandwidth and CPU on the sending device when there are many remote devices. Multicast in the underlay scales better, but you must run PIM there and design its RPs.
- **Tenant multicast** is a different matter from BUM. Applications inside the overlay that use multicast, such as a video stream, need the fabric to support it. Many fabrics offer this through features such as IGMP snooping in the overlay and tenant routed multicast. Check what your platform supports before promising it.
- **Wireless and multicast.** On Wi-Fi, a multicast or broadcast frame is sent without an acknowledgment and, by default, at a low **basic data rate** so every client can hear it. A high-bitrate video stream sent to many clients can use a lot of airtime and slow everyone on that access point.
- Many wireless controllers offer **multicast-to-unicast** conversion. The access point turns one multicast frame into unicast frames for each interested client. This is reliable and can use a higher rate, but it costs more airtime as the number of clients grows. Choose it for small groups.
- Wireless controllers can also send multicast to access points inside a CAPWAP tunnel, either as multiple unicast copies or by using multicast on the wired side. Check the setting, because the wired network must support it if you choose multicast.
- Roaming clients must rejoin groups when they move. A wireless IGMP snooping feature in the controller helps keep membership correct.
- Design rule: keep high-bitrate multicast on wired links where you can. Use wireless for small, low-rate streams or for clients with unicast alternatives.

### In practice
- Check how a VXLAN device replicates BUM traffic for a segment (Cisco NX-OS style):

```
leaf1# show nve vni
```

  The output shows whether each VNI uses a multicast group or ingress replication.
- In an underlay that uses multicast, confirm PIM neighbors and RP mappings as in any other multicast network:

```
leaf1# show ip pim neighbor
leaf1# show ip pim rp
```

- On a wireless controller, look at the multicast settings. Names differ by vendor, but look for multicast mode, multicast-to-unicast and IGMP snooping. Confirm that the VLAN used by the stream is allowed on the access point's trunk.
- Test with a few clients before a launch. Watch airtime utilization on the access point while the stream runs.

### Common mistakes
- Assuming a VXLAN fabric supports tenant multicast because it supports BUM replication. They are different features.
- Enabling multicast in the underlay without planning an RP or PIM.
- Streaming high-bitrate video to a crowd of wireless clients at the lowest data rate.
- Turning on multicast-to-unicast for a large group, and exhausting airtime.
- Forgetting that wireless clients change access points and may not rejoin the group quickly.

### Key terms
- **BUM traffic**: broadcast, unknown unicast and multicast traffic.
- **Ingress replication**: the sending device copies BUM traffic once per remote device.
- **Underlay multicast**: using PIM in the transport network to replicate VXLAN BUM traffic.
- **Basic data rate**: the low rate at which Wi-Fi sends multicast and broadcast frames.
- **Multicast-to-unicast**: converting a multicast frame into per-client unicast frames on wireless.

## Lesson 5: Troubleshoot video that works on one floor only

A ticket arrives: camera feeds play on floor 2 but not on floor 3. Both floors share the same core and the same cameras. You will use the layers from this module in order, from the receiver back toward the source, and change one thing at a time.

### Key ideas
- Begin by defining the problem exactly. Which group address and source? Which VLANs and switches serve floor 2 and floor 3? Is the stream missing from the start or does it stop after a few minutes? A stream that starts and then dies after a few minutes points to IGMP membership expiring.
- **Compare working and failing.** Floor 2 works and floor 3 does not, so the difference between them is the answer. Compare the VLAN, the router interface, the switch configuration and the IGMP settings side by side.
- **Layer 1: the receiver.** Check the host joined the group. On the router for floor 3, look at `show ip igmp groups` for the VLAN. If the group is missing, the host's report never arrived, was blocked or the host does not send it.
- **Layer 2: snooping and the querier.** If the floor 3 VLAN has IGMP snooping enabled but no querier, members will not be asked to refresh. Check `show ip igmp snooping querier` for the VLAN. A missing querier is a classic cause of "works at first, then stops" and of one VLAN failing where another works.
- **Layer 3: PIM.** Check that the VLAN interface or uplink has PIM sparse mode and that PIM neighbors are up on the path. Look at `show ip mroute` for the group on the last-hop router. A `(*,G)` entry with an empty outgoing interface list means the router knows the group but has nowhere to send it.
- **The RP and the source.** Check that every router uses the same RP (`show ip pim rp mapping`) and that the source's first-hop router sees the stream.
- **RPF.** If the stream arrives on the wrong interface, the router drops it. Use `show ip rpf <source>` and compare it to where traffic actually enters.
- **Limits and policy.** Check TTL thresholds on the stream, multicast access lists or firewalls between floors, and any `ip multicast boundary` settings.
- **Fix, then verify with a client.** Make the one change, check `show ip igmp groups` and `show ip mroute` again, and test a real player. Document the cause, for example "no IGMP querier on VLAN 30".

### In practice
- Floor 3's VLAN 30 has no multicast router on it, only layer 2 switches. Start at the access switch:

```
SW3# show ip igmp snooping vlan 30
SW3# show ip igmp snooping querier vlan 30
```

  The output shows no querier. Floor 2's VLAN 20 has an SVI with PIM, so the router there is the querier.
- Fix it with a querier on the VLAN. Either put `ip pim sparse-mode` on the VLAN 30 interface on the router so it queries, or configure a snooping querier on the switch:

```
SW3(config)# ip igmp snooping querier
SW3(config)# ip igmp snooping vlan 30 querier
```

- Verify. The group appears with a member, and the stream plays on a test client:

```
SW3# show ip igmp snooping groups vlan 30
R1# show ip mroute 239.10.10.1
```

- Close the ticket with what was wrong, what you changed and how you tested it.

### Common mistakes
- Changing PIM or the RP when the fault is IGMP membership on one VLAN.
- Stopping after the stream plays once, and not waiting past the IGMP timeout to confirm it stays up.
- Testing only from a laptop on Wi-Fi, and blaming the network for wireless behavior.
- Fixing the symptom with a static group join and leaving the real problem in place.
- Skipping documentation, so the same fault returns when the next floor is added.

### Key terms
- **Last-hop router**: the router closest to the receivers.
- **First-hop router**: the router closest to the source.
- **Outgoing interface list**: the interfaces a multicast entry forwards to.
- **IGMP timeout**: the time after which membership expires if it is not refreshed.
- **Static join**: a configured group membership used for testing, not a fix.
