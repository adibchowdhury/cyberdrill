# Module 19: Spanning Tree Protocol

Redundant links keep a switched network alive when a cable or switch fails. They also create loops, and a loop in a Layer 2 network can take down every device on it within seconds. Spanning Tree Protocol (STP) lets you build the redundancy and still keep the network loop free. This module covers why loops are dangerous, how switches elect a root and build a loop-free tree, port roles and states, the faster Rapid Spanning Tree Protocol, and the features that protect the tree from bad cables and rogue switches.

## Lesson 1: Why switching loops are dangerous

Marlow Logistics has an office with three switches: DIST1 in the comms cupboard, and ACC1 and ACC2 on the two floors. A single cable from DIST1 to each floor would work, but if that cable were cut, a whole floor would lose the network. So the IT team adds a cable between ACC1 and ACC2 as well. Every switch now has two ways to reach every other switch, which is what you want from redundancy. It is also the shape that can destroy the network in seconds. This lesson explains why, so that you can recognise a switching loop when you see one and understand what the rest of the module is protecting you from.

### How a switch decides where to send a frame

Module 3 showed that a switch keeps a **MAC address table**, which records which port each MAC address was last seen on. When a frame arrives, the switch does two things. It notes the frame's source MAC address and the port it came in on, and it looks up the destination MAC address. If the destination is in the table, the frame goes out of that one port. If the destination is a broadcast address, a multicast address, or an address the switch has not learned yet, the switch **floods** the frame: it sends a copy out of every port except the one the frame arrived on.

Flooding is how a network finds its way at the start. A PC that wants to reach its default gateway sends an ARP request to the broadcast address, and every switch passes it everywhere until the gateway answers. In a network shaped like a tree, with exactly one path between any two switches, flooding is harmless: each frame spreads outwards and stops at the edges.

### What happens when the shape contains a circle

Now watch one broadcast in the Marlow network when all three switches are joined in a triangle. A PC on ACC1 sends an ARP request. ACC1 floods it out of its two uplinks, one to DIST1 and one to ACC2. DIST1 receives its copy and floods it out of every port except the one it came in on, which includes the link to ACC2. ACC2 receives a copy from ACC1 and a copy from DIST1, and floods each one out of its other ports. Those copies head back towards the other switches, which flood them again, and so on, round and round the triangle in both directions.

Follow the frames in the diagram and notice that nothing ever removes them. Each trip around the loop leaves copies behind at every switch, and every switch keeps sending the copies it receives.

{{visual:switch-loop-storm}}

An IP packet would not survive this. Module 8 described the **time to live (TTL)** field in an IP packet, which every router reduces by one, discarding the packet when it reaches zero. An Ethernet frame has no such field. Nothing in the frame says how many switches it has passed through, so nothing tells a switch to drop it. A frame caught in a loop circles until the loop is broken or the devices give up.

Worse, the number of copies grows. Each time a flooded frame reaches a switch that has two other ports, one frame turns into two. The count doubles on every lap, so a single ARP request becomes thousands of frames a second, then millions. This runaway growth is called a **broadcast storm**. The links fill up with looping copies, the switch processors spend all their time forwarding them, and legitimate traffic cannot get a turn.

### The other damage a loop does

A broadcast storm is the obvious symptom, but two quieter problems come with it. The first is **MAC address table instability**, often called MAC flapping. The PC on ACC1 has one MAC address, and DIST1 should always see it arriving on the port facing ACC1. In a loop, copies of the PC's frames also arrive from the direction of ACC2. DIST1 sees the same source address on a different port, assumes the PC has moved and rewrites its table, then does it again a moment later when the next copy arrives. While the entry points the wrong way, unicast frames for that PC are sent in the wrong direction and are lost.

The second is **duplicate frames**. A destination host may receive the same frame several times, arriving by different paths. Some applications cope, and some, such as ones that count or order messages, break in confusing ways.

What users notice is simple: everything stops. Every device on the affected VLAN loses connectivity at once, link lights blink constantly, and the switches become slow even to log in to. Because the cause is a physical circle, the loop usually does not clear by itself. It stays until someone unplugs a cable.

### The goal: redundancy without the loop

The obvious answer would be to remove the extra cable, but then a single failure takes a floor offline. What the Marlow team wants is a network that acts as a tree most of the time, with exactly one active path between any two switches, yet can bring the spare cable into use if a failure breaks the tree. The **Spanning Tree Protocol (STP)**, defined in IEEE 802.1D, does exactly that. The switches talk to each other, agree on which links should be active, and deliberately block the rest. A blocked link is not broken: it is held in reserve, and the switches switch it on again if an active link fails. The next three lessons explain how they agree, starting with who takes charge.

### In practice

Loops are rarely designed. They happen when someone makes an innocent change:

- A user plugs both ends of one patch cable into two wall sockets that feed the same switch.
- A small unmanaged desktop switch under a desk is connected to two wall ports, or two of its own ports are joined by a cable.
- A new uplink is added between two switches in a rush, with spanning tree turned off or misconfigured.

When a storm hits, the signs are consistent: every user complains at once, the link lights on busy ports flicker constantly, and the switch is slow to respond. On the switch you can confirm it:

```
SW1# show processes cpu | include CPU
CPU utilization for five seconds: 96%/88%; one minute: 94%; five minutes: 91%
```

A switch that normally idles at a few per cent and now sits near 100% is a strong hint. The `show interfaces` counters tell you where the storm lives: the ports with broadcast and multicast counts climbing fastest are the ones in the loop. The first response is to shut down or unplug the busiest suspect link, which ends the storm. Only after that do you ask why STP did not prevent the loop, which Lesson 5 helps you answer.

### Common mistakes

- Disabling spanning tree to "fix" a slow network. With it off, any accidental loop becomes an outage.
- Assuming a loop needs two switches. One cable between two ports of the same switch is enough, as is a cheap unmanaged switch with a cable looped back into itself.
- Believing routers suffer the same way. Routed links are protected by TTL, so the danger is specific to switched (Layer 2) networks.

### Key ideas

- An Ethernet frame has no time to live, so a frame caught in a loop is never discarded.
- Switches flood broadcasts, multicasts and frames for unknown destinations, so in a loop every copy is flooded again and the number of copies grows each lap: a broadcast storm.
- Loops also cause MAC table instability and duplicate frames.
- The visible result is an outage that usually lasts until someone removes a cable.
- STP keeps redundant links but blocks some of them, so the active network is a loop-free tree.

### Key terms

- **Switching loop**: a path in a Layer 2 network that lets frames circle back to where they started.
- **Flooding**: sending a frame out of every port except the one it arrived on.
- **Broadcast storm**: a flood of broadcast and flooded frames that grows because of a loop.
- **MAC table instability** (also called MAC flapping): a MAC address moving between ports as looped copies arrive.
- **STP**: Spanning Tree Protocol, IEEE 802.1D, which blocks redundant links to prevent loops.

## Lesson 2: How spanning tree elects a root

STP has to turn the Marlow triangle into a tree, and a tree needs a trunk to hang from. So the first thing the switches do is agree on one switch to be the centre of the tree, called the **root bridge**. Every other switch then works out its best path to that root and blocks any link that would create a loop. By the end of this lesson you should be able to explain how the election works, calculate which port each switch uses to reach the root, and set the root on purpose instead of by accident.

### How switches talk: BPDUs

Switches cannot agree on anything unless they can exchange messages. STP uses a special frame called a **bridge protocol data unit**, or **BPDU**. A BPDU is sent to a reserved multicast MAC address, `01:80:C2:00:00:00`, which switches receive and process themselves instead of forwarding as ordinary traffic. (Cisco's per-VLAN versions use `01:00:0C:CC:CC:CD`.) By default the root bridge sends a BPDU every 2 seconds, called the **hello timer**, and the other switches pass the information on.

A BPDU carries, among other things, the **bridge ID** of the switch that believes it is the root and the cost of the path to it. Everything in this lesson is switches comparing those values, and the rule is always the same: lower is better.

### The bridge ID and the election

Every switch has a **bridge ID** made of two parts: a priority and the switch's own MAC address. The default priority is 32768, so on a network where nobody has configured anything the priorities are all equal. When priorities tie, the lower MAC address wins.

The **root bridge** is the switch with the lowest bridge ID. The election needs no referee. When a switch boots, it assumes it is the root and announces itself in its BPDUs. When it receives a BPDU that advertises a lower bridge ID, it stops claiming to be the root and starts passing along the better information. Within a few seconds the whole network has heard about the best candidate, and only one switch is still claiming the title.

There is one detail you will meet in configuration. Cisco switches run a separate spanning tree for every VLAN, a design called **PVST+** (Per-VLAN Spanning Tree Plus), which Lesson 4 returns to. To tell the trees apart, 12 bits of the priority field carry the VLAN number, leaving 4 bits for the priority itself. That is why configurable priorities come in steps of 4096: 0, 4096, 8192 and so on up to 61440. For VLAN 10 the bridge priority 32768 is shown as 32778, which is 32768 plus 10.

### Why an accidental root is a problem

MAC addresses are fixed when a switch is built, so on a default network the root is simply the switch with the lowest MAC address. Older hardware often has lower addresses, which means the root can end up being an ancient access switch in the corner rather than the powerful distribution switch. Because every path is measured towards the root, a badly placed root drags traffic over strange routes. Frames between two PCs on the same floor may travel across the building and back.

So choose the root on purpose. Put it at the centre of the network, usually a distribution or core switch, and choose a second switch as the backup root. In the Marlow network DIST1 is the root and ACC1 would be the backup.

### Finding each switch's best path to the root

Once the root is known, every other switch picks one **root port**: the port with the lowest **root path cost** to the root. Path cost is the sum of the costs of every link between the switch and the root. Faster links cost less, so the network prefers fast paths. The standard short cost values are:

| Link speed | STP port cost |
| --- | --- |
| 10 Mb/s | 100 |
| 100 Mb/s | 19 |
| 1 Gb/s | 4 |
| 10 Gb/s | 2 |

These are the short values from the original standard, and the examples in this module use them. Newer switches can use a long method that scales the costs up so that fast links stay distinguishable, and on the Catalyst 9300 it is the default: 1 Gb/s is 20,000, 10 Gb/s is 2,000 and 100 Mb/s is 200,000. Check which method your switch uses with `show spanning-tree`. The comparison works the same either way: lower is better.

The cost is added when a BPDU is received. The root sends its BPDU with a cost of 0. ACC1 receives it on its gigabit port to DIST1 and adds the cost of that port, 4, so ACC1's cost to the root is 4. ACC1 then sends its own BPDUs to ACC2 advertising "cost 4". ACC2 receives that on its port towards ACC1 and adds its own port cost, giving 8. ACC2 also hears the root's BPDU directly on its port to DIST1, at cost 4. It compares 4 with 8, picks the lower, and that port becomes its root port.

When two paths give exactly the same cost, ties are broken in order: the lower bridge ID of the sending switch wins, then the lower port ID of the sender. A tie-break by port ID is the last resort and usually means two parallel cables between the same pair of switches.

### In practice

Show the current root and this switch's role for VLAN 10:

```
ACC2# show spanning-tree vlan 10
VLAN0010
  Spanning tree enabled protocol rstp
  Root ID    Priority    4106
             Address     0c1a.2b00.0001
             Cost        4
             Port        1 (GigabitEthernet0/1)
             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    32778  (priority 32768 sys-id-ext 10)
             Address     0c1a.2b00.0003
```

Read it from the top. The Root ID block describes the root: priority 4106 (4096 plus VLAN 10), the root's MAC address, and the cost and port this switch uses to reach it. The line "This bridge is the root" appears instead when you run the command on the root itself. The Bridge ID block describes the local switch, which here still has the default priority.

Choose the root by lowering the priority on the switch you want:

```
DIST1(config)# spanning-tree vlan 10,30 priority 4096
ACC1(config)# spanning-tree vlan 10,30 priority 8192
```

The lowest value wins, so DIST1 becomes the root and ACC1 is next in line if DIST1 fails. The shortcut `spanning-tree vlan 10 root primary` sets the priority to 24576 when that is enough to make the switch the root. It does not guarantee a win if another switch already has a lower priority, so a fixed priority you chose is more predictable. `root secondary` sets 28672.

### Common mistakes

- Leaving every switch at the default priority, so the root is whichever switch has the lowest MAC address.
- Setting the same low priority on every switch, which sends the election back to MAC addresses.
- Forgetting that a new switch plugged in with a low priority can take over as root. Lesson 5 shows how to prevent that.
- Configuring the root for only some VLANs when the network carries many, so other VLANs still use an accidental root.

### Key ideas

- Switches exchange BPDUs, and in each BPDU lower values are better.
- The bridge ID is the priority plus the MAC address, and the lowest bridge ID wins the election and becomes the root bridge.
- Every other switch picks the port with the lowest root path cost as its root port. Faster links cost less.
- Ties are broken by the lowest sender bridge ID, then the lowest sender port ID.
- Set the root by lowering the priority on the switch you want, and choose a backup.

### Key terms

- **BPDU**: bridge protocol data unit, the STP message switches exchange.
- **Bridge ID**: priority plus MAC address, used to elect the root.
- **Root bridge**: the switch with the lowest bridge ID; the reference point of the tree.
- **Root port**: the port a non-root switch uses to reach the root.
- **Root path cost**: the total cost of the path from a switch to the root.
- **PVST+**: Cisco's Per-VLAN Spanning Tree Plus, one tree per VLAN.

## Lesson 3: Port roles and states

The election gave the Marlow network a root and every switch a root port, but the triangle still contains a loop. This lesson explains how each remaining port gets a role that decides whether it forwards frames or blocks them, and how a port moves from blocking to forwarding. By the end you should be able to read the output of `show spanning-tree` and say, for each port, why it is forwarding or blocked.

### Three roles that make a tree

Spanning tree gives every port one of a few **roles**. The first is the **root port**, which you met in the last lesson: on each non-root switch, the single port with the best path to the root. It forwards traffic. The root bridge itself has no root port, because it is the destination.

The second role is the **designated port**. Every network segment, meaning every cable between two switches, needs exactly one switch to be responsible for passing traffic between that segment and the root. The port that does so is the designated port for the segment, and it forwards traffic. The switch that wins is the one that offers the lowest root path cost, with ties broken by the lower bridge ID. Every port on the root bridge is a designated port, because the root has a cost of zero to itself.

The third role is the leftover. A port that is neither a root port nor a designated port does not forward. In classic 802.1D this is simply a **blocking** port. Rapid spanning tree, covered in Lesson 4, names such ports more precisely: an **alternate port** has a spare path to the root through another switch, and a **backup port** is a second connection from a switch to a segment it already serves, which is rare today.

### Working through the Marlow triangle

Apply those rules to the three Marlow switches, with DIST1 as the root and every link at gigabit speed (cost 4).

The DIST1 to ACC1 cable: DIST1 is the root, so its port is designated. ACC1's port on that cable has the lowest cost to the root, so it is ACC1's root port. Both forward. The DIST1 to ACC2 cable works the same way, so both ends forward.

The ACC1 to ACC2 cable is the interesting one. Both switches reach the root at cost 4, so both advertise 4 onto this segment. The tie goes to the lower bridge ID. ACC1 has the lower one, so ACC1's port is designated and forwards. ACC2's port is neither a root port (its root port is the one facing DIST1) nor designated, so it becomes the alternate port and blocks.

Follow the same logic in the diagram: the root at the centre, root and designated ports forwarding, and one blocked port breaking the only loop.

{{visual:stp-root-and-blocking}}

The result is a tree. It has one root, a forwarding path from every switch to the root, and every redundant link blocked at exactly one end. The blocked port still listens to BPDUs, so it knows at once if the information on that segment stops arriving.

### Port states: why a new link takes time

A port does not jump straight to forwarding, because that could create a loop before the switch has learned the tree. Classic 802.1D moves each port through states:

| State | Forwards frames | Learns MAC addresses | What it does |
| --- | --- | --- | --- |
| Blocking | No | No | Listens to BPDUs only |
| Listening | No | No | Takes part in the election, works out its role |
| Learning | No | Yes | Builds the MAC table, still does not forward |
| Forwarding | Yes | Yes | Normal operation |

A disabled port does nothing at all. The time spent in listening and learning is controlled by the **forward delay**, 15 seconds each by default. A blocked port therefore takes 30 seconds to reach forwarding after it is chosen. When a switch loses its BPDUs from a neighbour, it waits for the **max age** timer, 20 seconds by default, before deciding the information is gone. Adding that wait to the two forward-delay periods gives up to about 50 seconds for classic STP to recover from an indirect failure. Half a minute without a network is the reason Lesson 4 exists.

### What happens when a link fails

Walk through a failure to see the tree repair itself. Suppose the DIST1 to ACC2 cable is cut. ACC2's root port goes down, so ACC2 no longer has a path to the root on that port. The only other port with any information about the root is the blocked one towards ACC1, which has been hearing ACC1's BPDUs all along. ACC2 therefore chooses that port as its new root port, at a cost of 8, and moves it through listening and learning to forwarding. The second floor now reaches the root through ACC1, and the tree has healed. When the cable is replaced, the election runs again and the original layout returns. Nobody had to type anything, which is the point of the protocol.

Two other values can decide the result when costs tie. Each port has a **port priority**, 128 by default, and the sender's port priority and number are the last tie-break between two links to the same neighbour. You rarely change it, but it explains why, with two identical cables between the same pair of switches, the lower-numbered port is the one that forwards.

### In practice

On ACC2, the port roles for VLAN 10 look like this:

```
ACC2# show spanning-tree vlan 10
Interface           Role Sts Cost      Prio.Nbr Type
------------------- ---- --- --------- -------- --------------------
Gi0/1               Root FWD 4         128.1    P2p
Gi0/2               Altn BLK 4         128.2    P2p
Fa0/5               Desg FWD 19        128.5    P2p
```

`Root FWD` on Gi0/1 is the path to DIST1. `Altn BLK` on Gi0/2 is the spare link to ACC1, blocked until the root port fails. `Desg FWD` on Fa0/5 leads to a device downstream, such as a PC. The `Prio.Nbr` column is the port priority (128 by default) and the port number, used as the final tie-break.

To steer traffic, change a port's cost for a VLAN, for example `spanning-tree vlan 10 cost 2`. Together with root priorities, costs let you split VLANs across two uplinks so that both carry traffic. Link failures appear in the log as port state changes, and if a forwarding port keeps flapping, look at the cable and the transceiver before you look at STP.

### Common mistakes

- Treating a blocked port as faulty. Blocking is the normal, intended state for a redundant link.
- Reading the wrong VLAN. In PVST+ each VLAN has its own roles, so check the VLAN you are troubleshooting.
- Expecting a blocked uplink to carry traffic. Unless you balance VLANs across links, half your uplink capacity sits idle by design.
- Blaming STP for a 30-second outage when a port was simply coming up through the listening and learning states.

### Key ideas

- A root port is the best path to the root on a non-root switch. A designated port is the forwarding port for a segment. Everything else blocks.
- On a segment, the lowest root path cost wins the designated role, then the lowest bridge ID.
- The result is a tree: one forwarding path between any two switches, with redundant links blocked at one end.
- Classic ports pass through blocking, listening, learning and forwarding, using the 15-second forward delay and the 20-second max age.

### Key terms

- **Root port**: the best path from a non-root switch toward the root.
- **Designated port**: the forwarding port for a segment.
- **Alternate port**: an RSTP blocked port that provides a backup path to the root.
- **Backup port**: an RSTP blocked port that is a second connection to a segment the switch already serves.
- **Forward delay**: the time spent in each of the listening and learning states, 15 seconds by default.
- **Max age**: how long a switch keeps BPDU information before treating it as lost, 20 seconds by default.

## Lesson 4: Rapid spanning tree

At Marlow, a cable between DIST1 and ACC2 is accidentally cut by builders. With classic STP, ACC2's blocked port towards ACC1 needs its timers to run before it forwards, and for up to 50 seconds the second floor is offline. People on calls drop out, phones reboot and the help desk gets a rush of tickets. Rapid Spanning Tree Protocol (RSTP) reaches the same loop-free result in seconds or less. This lesson explains how it is faster, how to switch it on, and where it does not help.

### The same tree, without waiting for timers

RSTP is defined in IEEE 802.1w, now part of 802.1D-2004. It does not change the idea: it still elects a root, still picks root, designated and blocking ports, and the tree it builds is the same. What changes is how the switches decide to move ports to forwarding. Classic STP leans on timers, and RSTP uses direct conversations between neighbouring switches instead.

RSTP simplifies the states first. It has only three: **discarding**, **learning** and **forwarding**. The old blocking, listening and disabled states, none of which forward frames, are merged into discarding.

### Alternate ports and fast failover

The roles are the same as before, with the two blocked roles named properly. An alternate port is a blocked port that already knows a path to the root through another switch. That knowledge is the key to the speed. When ACC2's root port fails, it does not have to listen to anything or wait for a timer. It already has an alternate port, so it promotes that port to be the new root port and starts forwarding almost at once. In the Marlow failure, ACC2's port towards ACC1 takes over in a fraction of a second.

### Proposal and agreement

When a new link comes up, or when ports must move to forwarding after a change, RSTP uses a quick handshake between two switches. One switch sends a **proposal**: "I would like my port to be designated and forwarding on this link." The neighbour first makes sure it creates no loop on its other ports, by temporarily putting its non-edge designated ports into discarding. Then it sends an **agreement**, and the proposing port goes to forwarding without waiting out any timer. The handshake runs from the root outwards, switch by switch, so a whole network can settle in a few seconds. It only works on **point-to-point links**, meaning a full-duplex connection between exactly two switches. A half-duplex link is treated as a shared segment, and shared segments fall back on timers.

### Faster detection of failures

RSTP also detects trouble sooner. Every switch sends its own BPDUs each hello interval, not only the root, and a neighbour is considered lost after three missed hellos, which is 6 seconds by default. Classic STP waits for the 20-second max age. A directly failed link, where the port goes down, is noticed immediately. RSTP needs no timer for that. The difference matters for a failure that is not so clean. If a switch in the middle of the path dies but the cables stay lit, its neighbours still see a link, yet no BPDUs arrive. Classic STP takes 20 seconds to notice and then 30 more to reach forwarding. RSTP notices after three missed hellos, and because the alternate port already knows another path, it can start forwarding straight away.

### Edge ports

A port connected to a PC or printer has no switch behind it, so it cannot create a loop through a neighbouring switch. RSTP calls such a port an **edge port**, and it goes straight to forwarding. Cisco's name for the same idea is PortFast, covered in Lesson 5. If a BPDU does arrive on an edge port, the port stops being an edge port and joins normal spanning tree. This is the safe behaviour in the plain protocol: the port starts treating the neighbour as a switch, so it takes part in the election and cannot silently create a loop. Lesson 5 shows how to go further and shut the port instead.

There is a side effect of changes to know about. When a port that is not an edge port changes state, the switch tells its neighbours that the topology changed, and they clear the MAC addresses they learned on their other ports so stale entries disappear quickly. Edge ports do not cause this, which is another reason to mark every host port as an edge port: a PC being switched on and off should not make the whole network relearn its addresses.

### Which version to run

RSTP is backward compatible with 802.1D, but a port that hears the old protocol from a neighbour falls back to the slow behaviour on that link. On Cisco switches the usual choice is **Rapid PVST+**, which runs RSTP separately for each VLAN. **MSTP** (IEEE 802.1s, now part of 802.1Q), the subject of Lesson 6, groups many VLANs onto a few trees. Some older Cisco models default to PVST+, which uses the slow timers, while many newer models default to Rapid PVST+, so always check.

### In practice

Turn on Rapid PVST+ on every switch in the network:

```
ACC2(config)# spanning-tree mode rapid-pvst
```

Check the result with `show spanning-tree summary`:

```
ACC2# show spanning-tree summary
Switch is in rapid-pvst mode
Root bridge for: none
```

The first line confirms the mode. Mixed modes still work, but each switch falls back to slower behaviour where it meets an old neighbour. If the network is set to rapid-pvst and failover still takes half a minute, look for a switch somewhere on the path that is not in rapid mode, or for a link running at half duplex.

Rapid convergence relies on links being treated as point-to-point. A full-duplex link normally is. If a full-duplex link is not detected correctly, set it by hand:

```
ACC2(config-if)# spanning-tree link-type point-to-point
```

Do this only on links that really are full duplex between two switches.

### Common mistakes

- Staying on the default mode of an older switch and wondering why failover takes half a minute.
- Mixing in a switch that supports only 802.1D without realising that it slows down its neighbours.
- Setting link-type point-to-point on a shared or half-duplex connection, which can create a brief loop.
- Expecting RSTP to remove all outages. Traffic is lost briefly while the tree recalculates, and hosts may need a moment to relearn their MAC addresses.

### Key ideas

- RSTP builds the same tree as STP but moves ports to forwarding by neighbour agreement, not by timers.
- It has three states (discarding, learning, forwarding) and keeps the same roles, with alternate ports ready to take over at once.
- Proposal and agreement works on point-to-point (full-duplex) links.
- Neighbours are declared lost after three missed hellos, 6 seconds by default.
- Edge ports forward immediately. On Cisco switches use Rapid PVST+, and check the mode on every switch.

### Key terms

- **RSTP**: Rapid Spanning Tree Protocol, IEEE 802.1w.
- **Rapid PVST+**: Cisco's per-VLAN version of RSTP.
- **MSTP**: Multiple Spanning Tree Protocol, which maps groups of VLANs to a small number of trees.
- **Discarding**: the RSTP state in which a port does not forward frames or learn addresses.
- **Edge port**: a port connected to an end device that can forward at once.
- **Proposal and agreement**: the RSTP handshake that moves a port to forwarding quickly.
- **Point-to-point link**: a full-duplex link between exactly two switches.

## Lesson 5: PortFast, BPDU Guard and root protection

Spanning tree trusts every BPDU it receives and assumes every switch behaves. Real offices are not like that. A visitor plugs in a cheap switch, a user loops a cable, a contractor connects a laptop that runs a bridging tool. This lesson covers the features that limit trust in the places it should not be given, so that one mistake at a wall socket cannot break the network. By the end you should be able to explain what each feature prevents and configure them on a Cisco access switch.

### PortFast: skip the wait for hosts

A port that connects to a PC does not need the 30-second listening and learning journey from Lesson 3. There is no switch behind it, so no loop can come through it. Worse, the delay causes real problems: a PC that boots and asks for an address by DHCP may give up before its switch port is forwarding, and the user sees "no network" until they reconnect.

**PortFast** fixes this by putting an access port straight into forwarding when the link comes up. It is Cisco's name for what RSTP calls an edge port. Use it only on ports that connect to end devices, such as PCs, printers and phones, and never on a link to another switch.

### BPDU Guard: shut a port that should not hear BPDUs

PortFast has a weakness. If someone plugs a switch into a PortFast port, the port is already forwarding, and a loop can form before STP has any time to react. Remember the cause of the Lesson 1 storm: a cable looped back to the same switch.

**BPDU Guard** closes the gap. It watches a PortFast port, and if any BPDU arrives, which can only come from a switch (or a loop of the port's own traffic), it shuts the port down at once. The port goes into the **err-disabled** state, which is the switch's way of saying "I switched this port off because of a rule violation." It stays down until an administrator re-enables it with `shutdown` followed by `no shutdown`, or until automatic recovery is configured. PortFast and BPDU Guard belong together: the first gives speed and the second gives safety.

### Root Guard: stop a rogue switch from taking over

Remember the election: the lowest bridge ID wins. A new switch with the default MAC and a priority of 0 would take over as root, and the whole network would reorganise around the wrong switch, possibly in a visitor's meeting room. **Root Guard** is applied on ports that face switches which must never become root. If a better BPDU arrives on such a port, the port does not accept it. It moves to a **root-inconsistent** state, blocks traffic, and recovers by itself once the superior BPDUs stop.

At Marlow, Root Guard belongs on DIST1's ports facing the access switches. DIST1 is meant to be the root, so no access switch should ever offer a better BPDU. If one does, the guard blocks that port.

### Loop Guard: protection against silence

Normally a blocked port keeps hearing BPDUs from the designated port on the other end. Suppose the link develops a fault in one direction only, so the blocked port stops hearing BPDUs, even though the other side still sends. The blocked port concludes that nothing is on the segment, moves to forwarding, and creates a loop. **Loop Guard** prevents this. If a port that should be receiving BPDUs stops getting them, it goes into a loop-inconsistent state instead of forwarding, and it recovers when BPDUs return. It is a useful extra protection on switch-to-switch links.

Together these features turn STP from a protocol that assumes good behaviour into one that protects the network from mistakes.

### Where each feature goes

Each feature belongs on a particular kind of port, and putting it on the wrong kind causes outages. Think of the Marlow network in three zones. The user ports on ACC1 and ACC2 face PCs, printers and phones. They get PortFast and BPDU Guard, because no BPDU should ever arrive there. The uplinks from the access switches to DIST1 carry real BPDUs, so they must not have BPDU Guard, and they should have Loop Guard so that a one-way fault cannot turn a blocked port into a loop. The ports on DIST1 that face the access switches get Root Guard, because those switches must never become the root. The link between the two access switches needs thought: since either could in theory send a better BPDU, apply Root Guard only where the direction of authority is clear, which is on the distribution side.

A useful test before enabling any guard is to ask what BPDU you expect to hear on that port. If the answer is "none", use BPDU Guard. If it is "inferior ones only", use Root Guard. If it is "regular ones, and silence would be a fault", use Loop Guard.

### In practice

Protect the access ports on a Cisco switch, where users plug in:

```
ACC1(config)# interface range FastEthernet0/1 - 24
ACC1(config-if-range)# switchport mode access
ACC1(config-if-range)# spanning-tree portfast
ACC1(config-if-range)# spanning-tree bpduguard enable
```

The first command selects the interface range. `switchport mode access` makes the ports single-VLAN user ports, which PortFast is intended for. The last two enable PortFast and BPDU Guard on each port. The global commands `spanning-tree portfast default` and `spanning-tree portfast bpduguard default` enable both on all access ports at once.

Protect the root with Root Guard on the port facing a switch that must never become root:

```
DIST1(config)# interface GigabitEthernet0/10
DIST1(config-if)# spanning-tree guard root
```

After a BPDU Guard violation the port shows as err-disabled:

```
ACC1# show interfaces status err-disabled
Port      Name               Status       Reason               Err-disabled Vlans
Fa0/7                        err-disabled bpduguard
```

Find out what was plugged in before you bring the port back. Then run `shutdown` and `no shutdown`, or let the switch recover automatically after five minutes:

```
ACC1(config)# errdisable recovery cause bpduguard
ACC1(config)# errdisable recovery interval 300
```

To see ports blocked by Root Guard or Loop Guard, use `show spanning-tree inconsistentports`.

When you meet the Lesson 1 storm in a real ticket, the order of work is: find the loop by looking for the busiest ports, remove the offending cable, work out why STP did not catch it (PortFast without BPDU Guard, or STP turned off), then add BPDU Guard on the access ports and set the root deliberately.

### Common mistakes

- Enabling PortFast on a port that connects to another switch. If that cable is part of a loop, the loop forms before STP can react.
- Using PortFast without BPDU Guard, which removes the safety net.
- Re-enabling an err-disabled port without finding out what was plugged in.
- Applying Root Guard on the wrong side of a link, which blocks the legitimate path to the real root.

### Key ideas

- PortFast puts access ports straight into forwarding so hosts get a link at once. Use it only for end devices.
- BPDU Guard shuts down a PortFast port that receives a BPDU, putting it in err-disabled until you recover it.
- Root Guard blocks a port from accepting a better BPDU, so a rogue switch cannot become the root.
- Loop Guard stops a blocked port from forwarding when the BPDUs it expects stop arriving.

### Key terms

- **PortFast**: a Cisco feature that moves an edge port straight to forwarding.
- **BPDU Guard**: shuts down an edge port that receives a BPDU.
- **Err-disabled**: a port state in which the switch has shut a port down because of a violation.
- **Root Guard**: stops a port from letting a rogue switch become the root.
- **Root-inconsistent**: the blocking state of a port that received a superior BPDU while Root Guard was on.
- **Loop Guard**: prevents loops caused by a link that stops receiving BPDUs.

## Lesson 6: MST and multi-vendor spanning tree

Marlow grows to 40 switches and 200 VLANs. With Rapid PVST+, every switch now runs 200 separate spanning trees, and every one of them sends BPDUs and uses switch CPU and memory. Most of those trees are identical, because the VLANs use the same links. Multiple Spanning Tree (MST) fixes this by mapping many VLANs onto a few trees. It is also the standard way to run spanning tree between different vendors. By the end of this lesson you should be able to explain what an MST region is, configure one on a Cisco switch, and spot the mismatches that split a region in two.

### The cost of one tree per VLAN

Cisco's **PVST+** and **Rapid PVST+** run a separate spanning tree for each VLAN. That is flexible, because VLAN 10 can use one uplink and VLAN 20 another, which balances load. But the work grows with every VLAN, and in practice most networks need only two or three different forwarding layouts, not 200. The design is also proprietary to Cisco, which matters on a network with switches from several vendors. Marlow's 200 VLANs are really just two traffic groups, finance and operations, plus voice and guest, and 200 trees to describe four ideas is a waste. Each tree needs its own BPDUs on every trunk, its own root election and its own state on every port, so the load on the switch processors rises with every VLAN you add and a topology change recalculates all of them.

### Instances: a tree for a group of VLANs

**MST** (Multiple Spanning Tree) is defined in IEEE 802.1s, now part of 802.1Q. It groups VLANs into **instances**. Each instance runs one spanning tree, and every VLAN you assign to the instance follows that tree. Marlow could create instance 1 for VLANs 10 and 30 and instance 2 for VLANs 20 and 40. Each instance has its own root, so instance 1 uses DIST1 as root and instance 2 uses DIST2. A switch runs just two trees, however many VLANs exist, and traffic is still balanced across both uplinks.

Instance 0 is special. It is called the **IST**, the internal spanning tree. It always exists, and it carries every VLAN that you have not placed in another instance. It is also the instance that carries information to and from other regions.

MST is built on RSTP, so it uses the same port roles and converges as quickly as Rapid PVST+. You do not learn a new set of roles.

### Regions: switches must agree exactly

For switches to share instances, they must agree on what the instances mean. Three things must match exactly on every switch in the group: the **region name**, the **revision number** and the **VLAN-to-instance mapping**. Switches that match form an **MST region**. If any one of the three differs, the switches see each other as being in different regions, with no warning that the mapping is the cause. Treat those three settings like a password: copy them exactly.

Between regions, an MST region behaves like one big virtual switch. The **CST** (common spanning tree) connects the regions and any outside non-MST switches together, with the IST providing the region's view of it. The ports where a region meets another region or an outside switch are **boundary ports**.

### Why MST is the multi-vendor choice

Because MST is an IEEE standard, switches from Cisco, Juniper, Arista and others can all run it and join the same region. PVST+ is Cisco's own protocol. Some other vendors can interoperate with it in limited ways, and the exact behaviour differs, so always check the vendor documentation before relying on it.

In practice, this means that when Marlow adds a Juniper or Arista switch at a remote site, the safe plan is to run MST on all of them and agree one region name, revision and mapping. If the new switch supports only RSTP, it can still connect to an MST region through a boundary port, but then the region treats it as an outside bridge, and you lose the per-instance load balancing on that link. Choose the protocol for the whole spanning tree domain, not switch by switch.

### Joining MST to a PVST+ network

Many networks are migrated from PVST+ to MST in stages. At the boundary, the MST region and the PVST+ switches interoperate, with the MST region appearing as one bridge to the PVST+ side. The rule that causes trouble is root placement: the root bridge for all VLANs should be inside the MST region, or outside it for all VLANs. If the root is inside for some VLANs and outside for others, ports can be blocked as inconsistent. Decide where the root belongs before you migrate.

### In practice

Configure MST on a Cisco switch so that two groups of VLANs use different roots:

```
DIST1(config)# spanning-tree mode mst
DIST1(config)# spanning-tree mst configuration
DIST1(config-mst)# name MARLOW
DIST1(config-mst)# revision 1
DIST1(config-mst)# instance 1 vlan 10,30
DIST1(config-mst)# instance 2 vlan 20,40
DIST1(config-mst)# exit
DIST1(config)# spanning-tree mst 1 root primary
DIST1(config)# spanning-tree mst 2 root secondary
```

The first command turns on MST mode. Inside `spanning-tree mst configuration` you set the three things that define the region: the name, the revision and the instance mapping. The last two commands make DIST1 the root of instance 1 and the backup for instance 2. On DIST2 you enter the same region settings and do the opposite: primary for instance 2, secondary for instance 1.

Check the result:

```
DIST1# show spanning-tree mst configuration
Name      [MARLOW]
Revision  1     Instances configured 3
Instance  Vlans mapped
--------  ---------------------------------------------------------------
0         1-9,11-19,21-29,31-39,41-4094
1         10,30
2         20,40
```

Notice instance 0: it holds every VLAN you did not map. Run `show spanning-tree mst` to see roles and states per instance. If the output marks a port as a boundary port towards a neighbour you expected to be in the same region, compare the name, revision and mapping on both switches. A mismatch is the most likely cause.

Plan the VLAN-to-instance map once and apply it to every switch in the region. Changing it later forces the region to reconverge, so make changes in a maintenance window.

### Common mistakes

- Using different region names or revision numbers on switches that should share a region, which silently splits the network into regions.
- Forgetting to map a VLAN, so it ends up in instance 0 without anyone intending it.
- Mixing PVST+ and MST without deciding where the root bridge belongs.
- Treating MST as a separate protocol from RSTP. It uses the same port roles and fast convergence.

### Key ideas

- PVST+ runs one tree per VLAN, which is flexible but costs more as VLANs grow. MST groups VLANs into a few instances.
- Instance 0, the IST, always exists and carries every unmapped VLAN.
- Switches share instances only if the region name, revision and VLAN mapping all match exactly.
- MST is an IEEE standard built on RSTP, so it is the usual choice between vendors.
- Plan the root placement before joining MST to PVST+.

### Key terms

- **MST**: Multiple Spanning Tree, which maps many VLANs onto a few spanning tree instances.
- **Instance**: one spanning tree that carries a group of VLANs.
- **Region**: the set of switches sharing the same MST name, revision and VLAN mapping.
- **IST**: instance 0, which carries unmapped VLANs and connects to other regions.
- **CST**: the common spanning tree that joins regions together.
- **Boundary port**: a port where an MST region meets another region or an outside switch.
- **PVST+**: Cisco's per-VLAN version of spanning tree.
