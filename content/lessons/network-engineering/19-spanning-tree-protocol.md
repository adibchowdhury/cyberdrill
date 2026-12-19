# Module 19: Spanning Tree Protocol

Redundant links keep a switched network alive when a cable or switch fails. They also create loops, and a loop in a Layer 2 network can take down every device on it within seconds. Spanning Tree Protocol (STP) lets you build the redundancy and still keep the network loop free. This module covers why loops are dangerous, how switches elect a root and build a loop-free tree, port roles and states, the faster Rapid Spanning Tree Protocol, and the features that protect the tree from bad cables and rogue switches.

## Lesson 1: Why switching loops are dangerous

Two switches joined by two cables form a loop. Nothing in an Ethernet frame stops it from circling that loop forever.

{{visual:switch-loop-storm}}

### Key ideas
- An Ethernet frame has **no time to live (TTL)**. An IP packet's TTL (Module 8) is reduced at every router and the packet is dropped at zero. A frame has no such counter, so a looping frame can circle until the loop is broken.
- Switches flood broadcasts, multicasts and frames for unknown destinations out of every port except the one they arrived on (Module 3). In a loop, each switch keeps flooding the copies it receives from the other, so one broadcast becomes thousands. This is a **broadcast storm**.
- A loop also causes **MAC address table instability**. The same source MAC address arrives on different ports as copies circle, so the switch keeps rewriting the entry and unicast frames go to the wrong place.
- Frames can also arrive at a host as **duplicates**, which breaks some applications.
- The result looks like an outage: CPU on switches climbs to 100%, links run at full speed carrying only looping copies, and normal traffic cannot get through. A loop usually stays until someone unplugs a cable.
- Redundancy is still worth having. **Spanning Tree Protocol (STP)**, defined in IEEE 802.1D, keeps the redundant links but blocks some of them until they are needed, so the active topology is a tree with no loops.

### In practice
- Common causes of a loop: someone plugs both ends of one patch cable into the same switch, a small unmanaged switch under a desk is connected to two wall ports, or a new uplink is added without planning.
- Signs of a storm: every user complains at once, link lights blink constantly, `show processes cpu` shows very high CPU, and `show interfaces` counters on several ports climb very fast.
- First response: find the ports with the highest broadcast counts and shut down or unplug the suspect link. Then work out why STP did not stop the loop (Lesson 5).

### Common mistakes
- Disabling STP to "fix" a slow network. Without it, any accidental loop becomes an outage.
- Assuming a loop needs two switches. One cable between two ports of the same switch, or a cheap unmanaged switch with a cable looped back, is enough.
- Believing routers are affected the same way. Routed links are protected by TTL; the danger is specific to switched (Layer 2) networks.

### Key terms
- **Switching loop**: a path in a Layer 2 network that lets frames circle back to where they started.
- **Broadcast storm**: a flood of broadcast and flooded frames that grows because of a loop.
- **MAC table instability** (also called MAC flapping): a MAC address moving between ports as looped copies arrive.
- **STP**: Spanning Tree Protocol, IEEE 802.1D, which blocks redundant links to prevent loops.

## Lesson 2: How spanning tree elects a root

STP first chooses one switch to be the centre of the tree. Every other switch then works out its best path to that switch.

### Key ideas
- Switches exchange **bridge protocol data units (BPDUs)**. These are sent to the multicast MAC address `01:80:C2:00:00:00` (Cisco's per-VLAN versions use `01:00:0C:CC:CC:CD`) and are never forwarded as ordinary traffic. By default a BPDU is sent every 2 seconds (the **hello timer**).
- Each switch has a **bridge ID** made of a priority and its MAC address. The default priority is 32768. The priority is a multiple of 4096, because 12 bits of the priority field carry the VLAN ID (the system ID extension) in per-VLAN versions of STP.
- The switch with the **lowest bridge ID** becomes the **root bridge**. With equal priorities, the lowest MAC address wins. Because MAC addresses are fixed, the oldest switch can become root by accident.
- Every non-root switch finds its **root port**, the port with the lowest **root path cost** to the root. Path cost is the sum of the costs of the links on the way, and faster links cost less. With the common short values, 10 Mb/s costs 100, 100 Mb/s costs 19, 1 Gb/s costs 4 and 10 Gb/s costs 2.
- Ties are broken by the lowest sender bridge ID, then the lowest sender port ID.
- Cisco IOS runs a separate tree for each VLAN by default (**PVST+**), so different VLANs can have different roots and use different links.
- The root should be chosen on purpose. Put it at the centre of the network, usually a distribution or core switch, and choose a second switch as a backup root.

### In practice
- Show the current root and this switch's role for VLAN 10:

```
SW1# show spanning-tree vlan 10
```

The output lists the root's bridge ID, whether "This bridge is the root", and each port's role, state and cost.

- Choose the root by lowering the priority of the switch you want:

```
CORE1(config)# spanning-tree vlan 10,30 priority 4096
CORE2(config)# spanning-tree vlan 10,30 priority 8192
```

- The shortcut `spanning-tree vlan 10 root primary` sets the priority low enough to become root at the time you enter it (24576, or 4096 below the current root's priority if that is lower). It is not re-evaluated later, so setting a fixed priority is more predictable. `root secondary` sets 28672.
- On Junos (EX series), enable RSTP and set the priority with `set protocols rstp bridge-priority 4k`.

### Common mistakes
- Leaving every switch at the default priority. The root is then whichever switch has the lowest MAC address, often an old access switch at the edge. Traffic then crosses the network by odd paths.
- Setting the same low priority on every switch, which brings the election back to MAC addresses.
- Forgetting that a new switch with a low priority, plugged in by someone, can take over as root. Lesson 5 shows how to prevent that.

### Key terms
- **BPDU**: bridge protocol data unit, the STP message switches exchange.
- **Bridge ID**: priority plus MAC address, used to elect the root.
- **Root bridge**: the switch with the lowest bridge ID; the reference point of the tree.
- **Root path cost**: the total cost of the path from a switch to the root.
- **PVST+**: Cisco's Per-VLAN Spanning Tree Plus, one tree per VLAN.

## Lesson 3: Port roles and states

After the election, each port gets a role. The role decides whether the port forwards frames or blocks them.

{{visual:stp-root-and-blocking}}

### Key ideas
- A **root port** is the single port on a non-root switch that has the best path to the root. It forwards traffic. The root bridge has no root port.
- A **designated port** is the port on each network segment that offers the best path to the root for that segment. It forwards traffic. All ports on the root bridge are designated.
- Every other port is blocked from forwarding to prevent a loop. In 802.1D this is simply a **blocking** port. RSTP gives these ports two roles: an **alternate port** (a backup path to the root through another switch) and a **backup port** (a redundant connection to the same segment, uncommon today).
- Classic 802.1D ports move through states: **blocking** (receives BPDUs only), **listening** (builds the topology, no MAC learning), **learning** (builds the MAC table, no forwarding) and **forwarding**. A disabled port does nothing.
- Classic timers are a 15-second **forward delay** in each of listening and learning, and a 20-second **max age** before a lost BPDU is treated as a failure. A blocked port can take 30 seconds to forward, and up to about 50 seconds after an indirect failure.
- The result is a tree: one root, a forwarding path from each switch to it, and every redundant link blocked on exactly one end.

### In practice
- Read the roles from `show spanning-tree`:

```
SW2# show spanning-tree vlan 10
Interface   Role Sts Cost  Prio.Nbr Type
Gi0/1       Root FWD 4     128.1    P2p
Gi0/2       Altn BLK 4     128.2    P2p
Fa0/5       Desg FWD 19    128.5    P2p
```

- `Root FWD` is the path to the root. `Altn BLK` is the spare link, blocked until the root port fails. `Desg FWD` leads to a downstream device.
- To steer traffic, change a port's cost on that VLAN: `spanning-tree vlan 10 cost 2`. Changing costs and priorities lets you split VLANs across two uplinks so both carry traffic.
- Link failures show up in the log as port state changes. If a forwarding port keeps flapping, look at the cable before looking at STP.

### Common mistakes
- Treating a blocked port as faulty. Blocking is the normal, intended state for a redundant link.
- Reading the wrong VLAN. In PVST+ each VLAN has its own roles, so check the VLAN you are troubleshooting.
- Expecting a blocked uplink to carry traffic. Unless you balance VLANs across links, half your uplink capacity sits idle by design.

### Key terms
- **Root port**: the best path from a non-root switch toward the root.
- **Designated port**: the forwarding port for a segment.
- **Alternate port**: an RSTP blocked port that provides a backup path to the root.
- **Forward delay**: the time spent in each of the listening and learning states, 15 seconds by default.
- **Max age**: how long a switch keeps BPDU information before treating it as lost, 20 seconds by default.

## Lesson 4: Rapid spanning tree

The 30 to 50 second wait of classic STP is too slow for modern networks. Rapid Spanning Tree Protocol (RSTP) reaches the same loop-free result in seconds or less.

### Key ideas
- **RSTP** is IEEE 802.1w, now part of 802.1D-2004. It is backward compatible with 802.1D, but a port talking to an old switch falls back to the slow behaviour.
- RSTP has three states: **discarding**, **learning** and **forwarding**. Blocking, listening and disabled are merged into discarding.
- Roles are the same as before, plus alternate and backup. An alternate port already has a known path to the root, so when the root port fails it can take over almost immediately.
- Between two switches on point-to-point links, a **proposal and agreement** handshake lets a port move to forwarding without waiting for timers.
- Switches send their own BPDUs every hello interval, and a neighbour is treated as lost after three missed hellos (6 seconds by default). Classic STP waits for max age.
- **Edge ports** (ports with no switch behind them) go straight to forwarding. Cisco calls these PortFast ports.
- Cisco's **Rapid PVST+** runs RSTP per VLAN and is the usual choice on Cisco switches. **MSTP** (IEEE 802.1s, now part of 802.1Q) groups many VLANs into a few trees to save work on large networks.

### In practice
- Turn on Rapid PVST+ on every switch in the network:

```
SW1(config)# spanning-tree mode rapid-pvst
```

- Check the mode with `show spanning-tree summary`. Mixed modes still work, but the switch falls back to slower behaviour where it meets an old neighbour.
- On Junos switches, RSTP is configured under `protocols`, for example:

```
set protocols rstp interface ge-0/0/1
set protocols rstp bridge-priority 4k
```

- Rapid convergence needs links to be full duplex, which RSTP treats as point-to-point. A half-duplex link is treated as shared and converges slowly. You can set this by hand with `spanning-tree link-type point-to-point` when needed.

### Common mistakes
- Staying on the default mode of an older switch and wondering why failover takes half a minute.
- Mixing in a switch that only supports 802.1D and not realising it slows down its neighbours.
- Expecting RSTP to remove all outages. Traffic is lost briefly while the tree recalculates, and hosts may need a moment to relearn their MAC addresses.

### Key terms
- **RSTP**: Rapid Spanning Tree Protocol, IEEE 802.1w.
- **Rapid PVST+**: Cisco's per-VLAN version of RSTP.
- **MSTP**: Multiple Spanning Tree Protocol, which maps groups of VLANs to a small number of trees.
- **Edge port**: a port connected to an end device that can forward at once.
- **Proposal and agreement**: the RSTP handshake that moves a port to forwarding quickly.

## Lesson 5: PortFast, BPDU Guard and root protection

STP trusts every BPDU it receives. Several features limit that trust where it should not be given.

### Key ideas
- **PortFast** puts an access port into forwarding right away, without the listening and learning delay. Without it, a PC can wait around 30 seconds for a link, enough to cause DHCP timeouts at boot. Use it only on ports that connect to end devices, never to other switches.
- **BPDU Guard** shuts down a PortFast port if a BPDU arrives on it. A BPDU there means a switch (or a looped cable) has been plugged into a port that was meant for a single host. The port goes into the **err-disabled** state.
- An err-disabled port stays down until an administrator re-enables it (shut and no shut), or until you configure automatic recovery with `errdisable recovery`.
- **Root Guard** stops a port from accepting a better BPDU that would make the switch behind it the root. If a superior BPDU arrives, the port goes into a root-inconsistent state and blocks until the BPDUs stop. Apply it on ports facing switches that must never become root.
- **Loop Guard** protects against a link that stops delivering BPDUs in one direction. Without it, a blocked port could start forwarding and create a loop. It is a good additional protection on point-to-point switch links.
- Together these features turn STP from a protocol that assumes good behaviour into one that protects the network from mistakes.

### In practice
- Protect access ports on a Cisco switch:

```
SW1(config)# interface range FastEthernet0/1 - 24
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# spanning-tree portfast
SW1(config-if-range)# spanning-tree bpduguard enable
```

- Or enable both on every access port at once with the global commands `spanning-tree portfast default` and `spanning-tree portfast bpduguard default`. This applies to access ports, not trunks.
- Protect the edge of the core from a rogue root:

```
CORE1(config)# interface GigabitEthernet0/10
CORE1(config-if)# spanning-tree guard root
```

- Let err-disabled ports recover automatically after five minutes:

```
SW1(config)# errdisable recovery cause bpduguard
SW1(config)# errdisable recovery interval 300
```

- Check what happened with `show interfaces status err-disabled` and `show spanning-tree inconsistentports`. On Junos switches, the equivalent edge protection is `set protocols rstp interface ge-0/0/1 edge` with `bpdu-block-on-edge`.
- For the module's ticket, the likely order of work is: find the loop by looking for the busiest ports, remove the offending cable, find out why STP did not catch it (PortFast without BPDU Guard, or STP turned off), then add BPDU Guard and set the root deliberately.

### Common mistakes
- Enabling PortFast on a port that connects to another switch. If that cable is part of a loop, the loop forms before STP can react.
- Using PortFast without BPDU Guard, which removes the safety net.
- Re-enabling an err-disabled port without finding out what was plugged in.
- Applying Root Guard on the wrong side of a link, which blocks the legitimate path to the real root.

### Key terms
- **PortFast**: a Cisco feature that moves an edge port straight to forwarding.
- **BPDU Guard**: shuts down an edge port that receives a BPDU.
- **Err-disabled**: a port state in which the switch has shut a port down because of a violation.
- **Root Guard**: stops a port from letting a rogue switch become the root.
- **Loop Guard**: prevents loops caused by a link that stops receiving BPDUs.


## Lesson 6: MST and multi-vendor spanning tree

Per-VLAN spanning tree works on small networks, but with hundreds of VLANs it wastes switch CPU and makes it hard to see which links carry what. Multiple Spanning Tree maps many VLANs onto a few trees, and it is the standard way to run spanning tree between different vendors.

### Key ideas
- **Per-VLAN spanning tree** runs a separate tree for every VLAN. Cisco's **PVST+** and **Rapid PVST+** do this. It allows load balancing, but the work grows with the number of VLANs.
- **MST** (Multiple Spanning Tree, IEEE 802.1s, now part of 802.1Q) groups VLANs into **instances**. Each instance has its own tree, so a switch runs only a handful of trees however many VLANs exist.
- Instance 0, the **IST** (internal spanning tree), always exists and carries every VLAN not mapped to another instance. It is also the instance that talks to the outside world.
- For switches to share the same MST trees, three things must match exactly: the **region name**, the **revision number** and the **VLAN-to-instance mapping**. Switches that differ in any of these see each other as being in a different region.
- Between regions, MST appears as a single virtual switch, and the **CST** (common spanning tree) connects the regions together.
- MST is built on RSTP, so it converges as quickly as Rapid spanning tree.
- Because MST is an IEEE standard, it is the usual choice when Cisco, Juniper, Arista and other vendors share a spanning tree domain. Cisco's PVST+ is proprietary, although other vendors often interoperate with it in limited ways, and that behaviour should be checked in the vendor documentation.

### In practice
- Configure MST on a Cisco switch with two instances so that odd and even VLANs use different root bridges:

```
SW1(config)# spanning-tree mode mst
SW1(config)# spanning-tree mst configuration
SW1(config-mst)# name CAMPUS1
SW1(config-mst)# revision 1
SW1(config-mst)# instance 1 vlan 10,30
SW1(config-mst)# instance 2 vlan 20,40
SW1(config-mst)# exit
SW1(config)# spanning-tree mst 1 root primary
SW1(config)# spanning-tree mst 2 root secondary
```

- Make the other core switch the opposite: primary for instance 2 and secondary for instance 1. Traffic from the two VLAN groups then uses different paths.
- Check the result with `show spanning-tree mst configuration` and `show spanning-tree mst`. A boundary port in the output points to a neighbour in a different region, usually a sign of a mismatched name, revision or mapping.
- Plan the VLAN-to-instance map once and apply it to every switch in the region. Changing it later causes a brief reconvergence across the region, so make the change in a maintenance window.
- When connecting to a PVST+ network, MST interoperates at the boundary, but the MST region must be the root bridge for all VLANs or none, otherwise ports can be blocked as inconsistent. Plan the root placement before the migration.

### Common mistakes
- Using different region names or revision numbers on switches that should share a region, which silently splits the network into separate regions.
- Forgetting to map a VLAN, so it ends up in instance 0 without anyone intending it.
- Mixing PVST+ and MST without deciding where the root bridge belongs.
- Treating MST as a separate protocol from RSTP. It uses the same port roles and fast convergence.

### Key terms
- **MST**: Multiple Spanning Tree, which maps many VLANs onto a few spanning tree instances.
- **Instance**: one spanning tree that carries a group of VLANs.
- **Region**: the set of switches sharing the same MST name, revision and VLAN mapping.
- **IST**: instance 0, which carries unmapped VLANs and connects to other regions.
- **PVST+**: Cisco's per-VLAN version of spanning tree.
