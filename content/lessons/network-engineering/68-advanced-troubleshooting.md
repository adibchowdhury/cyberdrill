# Module 68: Advanced Troubleshooting

Some faults do not show up as a simple "down". A route points the wrong way, a switch port drops frames, large packets vanish, replies come back on a different path, or a link fails twice a day and works when you look. This module applies the troubleshooting method to routing, switching, MTU, asymmetric paths and intermittent faults. Addresses and device names are invented examples from private and documentation ranges. Commands shown are Cisco IOS unless marked otherwise.

## Lesson 1: Routing troubleshooting

Most routing faults come down to one of three things: the router has no route, it has the wrong route, or the return path is missing.

### Key ideas
- **Look up the route for the exact destination.** `show ip route 10.20.30.40` shows which route the router will actually use. A router always picks the longest matching prefix, so a specific /24 beats a default route.
- **Check both directions.** A packet can reach the destination and the reply can be lost because the destination has no route back. Check the route on both ends.
- **Routes from different sources compete.** When two protocols offer the same prefix, the lower administrative distance wins (connected 0, static 1, OSPF 110 by default). A forgotten static route can override a dynamic one.
- **Check the neighbour, not only the route.** If a route is missing, find out whether the routing protocol adjacency is up. `show ip ospf neighbor` should show FULL (or 2-WAY with other non-DR routers on a broadcast network).
- **Know why adjacencies fail.** Common OSPF causes: mismatched hello or dead timers, different area IDs, mismatched subnet or mask on a broadcast link, authentication mismatch, an access list blocking the protocol, and MTU mismatch.
- **Read the stuck state.** A neighbour stuck in INIT means hellos arrive one way only. A neighbour stuck in EXSTART or EXCHANGE often points to an MTU mismatch between the two interfaces.

### In practice
A branch cannot reach 10.20.30.40. Start at the branch router:

```text
show ip route 10.20.30.40
show ip ospf neighbor
show ip interface brief
traceroute 10.20.30.40
```

If `show ip route` says "% Network not in table" and the OSPF neighbour is missing, compare the two ends of the link:

```text
show ip ospf interface GigabitEthernet0/0
```

The output lists the area, hello and dead timers and network type. Fix the mismatch on the router that is wrong, then confirm the neighbour reaches FULL and the route appears.

### Common mistakes
- Checking only the path to the destination and forgetting the return path.
- Assuming a route exists because the protocol is configured.
- Leaving an old static route in place after moving to a dynamic protocol.
- Changing timers on both ends at once, so the real mismatch is never identified.

### Key terms
- **Longest prefix match**: the rule that the most specific matching route wins.
- **Administrative distance**: a ranking of how trusted a route's source is; lower wins.
- **Adjacency**: a working relationship between two routing protocol neighbours.
- **Return path**: the route the reply takes back to the sender.

## Lesson 2: Switching troubleshooting

Switch faults are usually local: a bad port, a wrong VLAN, a trunk that does not carry a VLAN, a loop, or a table that has the wrong entry.

### Key ideas
- **Start with the port.** `show interfaces status` shows whether each port is connected, which VLAN it is in, and its speed and duplex. A port can be `notconnect`, `err-disabled`, or connected in the wrong VLAN.
- **Read the error counters.** In `show interfaces <port>`, rising CRC and input errors suggest a bad cable, connector or transceiver. Late collisions point to a duplex mismatch, where one end is half duplex and the other full.
- **Find where the MAC address is.** `show mac address-table address <mac>` shows which port a device is learned on, and whether it is in the VLAN you expect.
- **Check trunks.** `show interfaces trunk` lists the allowed and active VLANs. A VLAN missing from the allowed list cuts off every host in it beyond that trunk.
- **Recognise a loop.** Signs are very high switch CPU, links at full utilisation, and MAC address flapping messages in the log. Find which ports the flapping address moves between, then look at spanning tree.
- **Use spanning tree.** `show spanning-tree vlan 10` shows the root bridge and each port's role. A root bridge you did not choose, or frequent topology changes, point to a design or cabling fault.
- **Err-disabled ports** shut themselves after a protection feature triggers, such as port security or BPDU guard. Fix the cause before re-enabling the port.

### In practice
A user's PC has a link light but no network. Check from the access switch:

```text
show interfaces status
show interfaces GigabitEthernet1/0/12
show mac address-table interface GigabitEthernet1/0/12
show interfaces status err-disabled
```

If the port is err-disabled by BPDU guard, a switch or hub has probably been plugged in. Remove it first. Then restore the port:

```text
configure terminal
 interface GigabitEthernet1/0/12
  shutdown
  no shutdown
 end
```

### Common mistakes
- Re-enabling an err-disabled port without finding what triggered it.
- Hard-coding speed and duplex on one end only, which can cause a mismatch.
- Blaming the cable when counters show the errors are not increasing.
- Clearing counters and forgetting to note when, so the numbers can no longer be compared.

### Key terms
- **Duplex mismatch**: one end using half duplex and the other full, causing collisions and slow transfers.
- **CRC error**: a frame that failed its integrity check, often from a bad cable or interface.
- **MAC flapping**: the same MAC address being learned on different ports in quick succession.
- **Err-disabled**: a port shut down automatically by the switch because of a detected violation.

## Lesson 3: MTU and fragmentation problems

An MTU problem has a distinctive pattern: small packets work, large ones silently disappear.

{{visual:pmtud-black-hole}}

### Key ideas
- **MTU** is the largest IP packet a link can send without fragmenting. Ethernet's standard is 1500 bytes.
- **Path MTU discovery (PMTUD)** finds the smallest MTU on the path. Senders set the Don't Fragment (DF) bit. A router that cannot forward such a packet drops it and sends back an ICMP "fragmentation needed" message (type 3, code 4). IPv6 routers never fragment; they send ICMPv6 "Packet Too Big".
- **Blocked ICMP creates a black hole.** If a firewall drops those ICMP messages, the sender never learns the right size and large packets vanish.
- **The classic symptom.** Ping works, the TCP handshake works, a small web page loads, but a large download or a TLS session stalls. Small packets fit; full-size ones do not.
- **Tunnels and VPNs add overhead.** A GRE tunnel over IPv4 adds 24 bytes, so a 1500-byte path leaves 1476 for the inner packet. IPsec adds more, depending on the mode and algorithms.
- **Fixes.** Allow the needed ICMP, set a matching lower MTU on the tunnel, or clamp the TCP MSS so hosts send smaller segments.

### In practice
Test the path with the DF bit set. An ICMP payload of 1472 bytes plus 8 bytes of ICMP header and 20 bytes of IP header equals 1500:

```text
# Windows
ping -f -l 1472 10.20.30.40

# Linux
ping -M do -s 1472 10.20.30.40

# Cisco IOS
ping 10.20.30.40 size 1500 df-bit
```

If 1472 fails and a smaller size such as 1372 works, reduce the size until it succeeds to find the path limit. On a router interface facing a tunnel, you can clamp the MSS. For IPv4 the MSS is the MTU minus 40 bytes of IP and TCP headers:

```text
interface Tunnel0
 ip mtu 1400
 ip tcp adjust-mss 1360
```

### Common mistakes
- Testing with a default ping, which is too small to reveal the problem.
- Forgetting the 28 bytes of headers when sizing a ping.
- Blocking all ICMP on a firewall.
- Changing the MTU on one side of a link only.

### Key terms
- **MTU**: maximum transmission unit, the largest packet a link carries.
- **MSS**: maximum segment size, the largest TCP payload in one segment.
- **PMTUD**: path MTU discovery, using ICMP feedback to find the smallest MTU on a path.
- **DF bit**: the Don't Fragment flag in the IP header.

## Lesson 4: Asymmetric routing

In asymmetric routing, the forward and return paths differ. Routers do not mind. Stateful devices on the path often do.

{{visual:asymmetric-firewall}}

### Key ideas
- **It is normal on its own.** Internet traffic is often asymmetric, because each network chooses its own best path.
- **It breaks stateful devices.** A firewall or NAT device that sees the outbound packet but not the reply has no matching session and drops the reply.
- **Common causes.** Two internet links or two routers with different metrics, policy-based routing, equal-cost multipath, redundant firewalls without session sharing, and different return routes advertised by a partner.
- **The symptom.** Connections fail or reset although routes look correct, a one-way ping works, or only some flows break.
- **Find it by tracing both ways.** Run a traceroute from each end and compare the hops. Check the route to each source on every device in between.
- **Fix it by making paths match or sharing state.** Align metrics, preference or policy, use a single firewall pair that shares sessions, or adjust return routing so replies pass the same device.

### In practice
From a branch host, traceroute shows the forward path through router R1. The server's own traceroute back to the host goes through R2. Check which router the server prefers:

```text
show ip route 10.1.1.25
show ip bgp 10.1.1.0/24
```

If R1 and R2 both advertise the branch network, change the preference so the intended router wins, for example a lower metric or a higher local preference. After the change, run the traceroute from both ends again to confirm they match.

### Common mistakes
- Treating asymmetry as a fault when no stateful device is involved.
- Tracing one direction only.
- Fixing the symptom by loosening firewall rules instead of fixing the path.
- Forgetting that NAT can hide the real source from the far end.

### Key terms
- **Asymmetric routing**: forward and return packets taking different paths.
- **Stateful inspection**: a firewall tracking connections and allowing replies to known sessions.
- **Equal-cost multipath (ECMP)**: spreading traffic across several routes of equal cost.
- **Policy-based routing**: choosing a path by rules other than the destination address.

## Lesson 5: Intermittent faults

Intermittent faults are hard because the evidence is gone when you arrive. The skill is to capture it while it happens.

### Key ideas
- **Establish a pattern.** Note the times, the affected users and the services involved. Does it happen at the same time of day, after a certain event, or on one device?
- **Compare against changes and schedules.** Backups, scheduled tasks, lease expiry, spanning tree changes, power or air-conditioning cycles and busy periods are frequent triggers.
- **Collect evidence continuously.** Keep a long-running ping with timestamps, device logs with a timestamp service, interface counters, and monitoring graphs. A log entry at 09:14 is worth more than a memory of "this morning".
- **Check logs on every device in the path.** Link up and down messages, routing neighbour changes, spanning tree changes and MAC flapping all show up there.
- **Look for flapping hardware.** A faulty cable, connector or optic can cause link flaps. `show interfaces transceiver detail` on supported switches shows optical power levels.
- **Make timestamps trustworthy.** Time-synchronised devices (NTP) let you line up events from several devices.
- **Narrow it down one factor at a time.** Swap one component, then wait long enough to know if the fault returns.

### In practice
A branch loses connectivity a few times a day. Turn on timestamps and a long ping, then compare:

```text
service timestamps log datetime msec
show logging | include UPDOWN|ADJCHANGE|MACFLAP
show interfaces GigabitEthernet0/1 | include resets|flaps|errors
```

```bash
ping -D 10.20.30.40 | tee branch-ping.log
```

If the log shows the WAN interface going down at the same moment as each outage, the fault is on that link or its provider. If the link stays up but an OSPF neighbour drops, look at hello loss and the path between. Record the exact times and send them to the provider, with the counter output.

### Common mistakes
- Waiting for the fault to happen instead of arranging to capture it.
- Relying on devices whose clocks are not synchronised.
- Changing several things at once, so a quiet week proves nothing.
- Closing the ticket after one quiet day.

### Key terms
- **Intermittent fault**: a problem that comes and goes without an obvious pattern.
- **Link flap**: an interface repeatedly going down and up.
- **Baseline**: a record of normal behaviour used for comparison.
- **Correlation**: lining up events from different sources by time to find a shared cause.

## Lesson 6: Microbursts and buffer drops

Users report slow applications and dropped calls, yet the monitoring graph shows the link at 20 percent. One cause is a microburst: traffic that arrives in a few milliseconds faster than an interface can send it.

### Key ideas
- **What a microburst is.** A very short surge, from microseconds to a few milliseconds, that fills an interface's output buffer. Graphs polled every 30 seconds or five minutes average it away, so the link looks nearly idle.
- **Why buffers overflow.** Several fast inputs can send to one slower or shared output at once. Examples are 10 Gbps servers answering a 1 Gbps uplink, many hosts replying to one request together (incast), and a burst that follows a pause in a sender's window. The switch holds frames in a buffer, and when the buffer is full it drops the excess.
- **Where the evidence is.** Look for output drops on the interface, and queue drops in each queue if QoS is configured. Rising drops with low average utilization point to bursts.
- **Do not confuse it with other drops.** Input errors, CRC errors and runts point to cabling, optics or duplex problems (lesson 5). Output drops point to congestion. Counters that never change point elsewhere.
- **TCP reacts to drops.** Lost segments are retransmitted and the sender slows down, so applications feel slow. Real-time traffic such as voice cannot wait for a retransmit.
- **Measure at a finer interval.** Poll counters every few seconds, use streaming telemetry where the platform supports it, or use a platform feature that records buffer or queue depth. The tools and commands differ by vendor, so check the platform's documentation.
- **Fixes.** Move the receiver to a faster link or bundle links, spread traffic across more paths, use QoS so important traffic gets its own queue, shape senders to the receiver's rate, or buy a platform with deeper buffers. Larger buffers are not always better: they can add delay.

### In practice
A file server on a 10 Gbps port answers requests from 40 workstations on 1 Gbps ports. Users complain of slow transfers every few minutes, yet the server uplink graph peaks at 15 percent. On the switch port toward one workstation:

```text
show interfaces GigabitEthernet1/0/12 | include rate|drops|errors
  Input queue: 0/75/0/0 (size/max/drops/flushes); Total output drops: 48213
     5 minute output rate 41000 bits/sec, 36 packets/sec
     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored
```

The output rate is tiny, there are no input errors, but output drops keep rising. Take the counter twice, 60 seconds apart, to see the rate of change:

```text
show interfaces GigabitEthernet1/0/12 | include output drops
show interfaces GigabitEthernet1/0/12 | include output drops
```

If the number climbs by hundreds each minute, the port buffer is overflowing during bursts. The server sends in short fast bursts to a 1 Gbps port. Options are to give the workstation port a QoS policy that protects voice and critical traffic, shape or pace the server's traffic, or move heavy receivers to faster ports. Check the result by watching the drop counter, not the average graph.

On a router with a QoS policy attached, `show policy-map interface GigabitEthernet0/0/1` lists drops per class, so you can see which traffic class loses packets.

### Common mistakes
- Trusting a five-minute utilization graph and concluding there is no congestion.
- Reading a single counter value instead of how fast it is growing.
- Treating CRC or input errors as congestion, or the reverse.
- Adding bandwidth on a core link when the drops are on one access port.
- Raising buffer sizes without checking the added delay on voice and interactive traffic.

### Key terms
- **Microburst**: a very brief traffic surge that overflows a buffer while average utilization stays low.
- **Output drop**: a frame discarded because an interface's output queue was full.
- **Incast**: many senders replying to one receiver at the same moment.
- **Buffer**: memory in a switch or router that holds frames waiting to be sent.
