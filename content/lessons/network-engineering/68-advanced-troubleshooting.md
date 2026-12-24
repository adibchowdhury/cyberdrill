# Module 68: Advanced Troubleshooting

Some faults do not show up as a simple "down". A route points the wrong way, a switch port drops frames, large packets vanish, replies come back on a different path, or a link fails twice a day and works when you look. This module applies the troubleshooting method from the previous module to routing, switching, packet size, asymmetric paths, intermittent faults and very short traffic bursts. The lessons follow a fictional retail company, Tamarind, with a head office, a data centre and several branch shops. Addresses and device names are invented examples from private and documentation ranges. Commands shown are Cisco IOS unless marked otherwise, and their exact output varies by platform and software version, so check your platform's documentation before relying on a command.

## Lesson 1: Routing troubleshooting

At 09:00 the Tamarind branch in the harbour district cannot reach the stock server at 10.20.30.40 in the data centre. The branch router is up, its WAN link shows up, and other branches work. This lesson shows how to find out which of three things is wrong: the router has no route, it has the wrong route, or the reply has no way back. By the end you should be able to follow a packet's journey through routing tables, and name the reason a route is missing or unexpected.

### How a router chooses a route

A router forwards each packet by looking up the destination address in its routing table. Several entries can match one address. A table that holds 10.20.0.0/16, 10.20.30.0/24 and a default route 0.0.0.0/0 matches 10.20.30.40 three times, and the router uses the **longest prefix match**: the entry with the longest mask, here the /24, wins. This decision happens at forwarding time and is not affected by how the routes were learned. So `show ip route 10.20.30.40` is the most useful first command, because it asks the router the same question the packet asks and shows which entry will carry it, and which next hop it uses. If it prints "% Network not in table" and no default route exists, the packet is dropped.

A second rule applies when the same prefix is offered by more than one source, such as OSPF and a static route for the same /24. Each source has a default **administrative distance**, a number that ranks how much the router trusts it, where lower wins. Cisco's table gives connected 0, static 1, external BGP 20, internal EIGRP 90, OSPF 110, RIP 120 and internal BGP 200. Only one route to that exact prefix is installed. A forgotten static route, with distance 1, therefore beats the same prefix learned from OSPF, and the router keeps using the old path even after the dynamic protocol has found a better one. Administrative distance never overrides longest prefix match: a /24 from OSPF still beats a /16 static route for an address inside the /24.

### Check both directions

A packet that reaches the stock server proves only half of the path. The server must have a route back to the branch's network, 10.60.0.0/24, and every router on the way back must have one too. If the return route is missing, the symptom is that connections start and then time out: the branch sends, the server never gets an answer to the sender. So always check the route on both ends, and in the middle if the path is long. Run `show ip route 10.60.0.10` on the data centre router as well, and look at the next hop it names.

### When the route is missing: check the neighbour

If a router should have learned a route from OSPF and has not, the next question is whether it has a working **adjacency**, a relationship with its neighbour in which the two exchange routing information. `show ip ospf neighbor` lists neighbours and their states. A healthy neighbour is in FULL. On a broadcast network, such as Ethernet with a designated router (DR), two routers that are neither the DR nor the backup stay in 2-WAY with each other, and Cisco's documentation notes that this is normal. On a point-to-point link, staying in 2-WAY is a problem.

### Stuck states point to causes

The state a neighbour is stuck in tells you where to look. In **INIT**, the router has received a hello from the neighbour, but the neighbour's hellos do not list the router, so communication is working in one direction only. Look for a firewall or access list blocking one direction, or a fault on the neighbour. In **EXSTART** or **EXCHANGE**, the routers are trying to exchange their database descriptions, and a common cause is a mismatch of interface MTU between the two ends, so the large packets are dropped. If the neighbour never appears at all, compare the settings that must match: the hello and dead timers, the area ID, the subnet and mask on a broadcast link, the authentication and the network type. An access list that blocks OSPF, which uses IP protocol 89, prevents it too.

Change one end at a time. If both ends are altered together, a mismatch can be hidden by a second mismatch, and you never learn which setting was wrong.

### In practice

Start at the branch router and ask what it knows:

```text
show ip route 10.20.30.40
show ip ospf neighbor
show ip interface brief
traceroute 10.20.30.40
```

The first command shows whether and how the router can reach the server. The second shows the OSPF neighbours and their states. The third lists each interface with its IP address and whether it is up. The fourth shows each router along the way and where the path stops. If `show ip route` says "% Network not in table" and the OSPF neighbour is missing, compare the two ends of the link:

```text
show ip ospf interface GigabitEthernet0/0
```

The output lists the area, hello and dead timers and network type for that interface. Run the same command on the neighbour and compare each value. Fix the router that is wrong, then confirm the neighbour reaches FULL and the route appears. If the neighbour is FULL and the route is still missing, the problem is further away, so repeat the same checks one router closer to the server.

### Common mistakes

- Checking only the path to the destination and forgetting the return path.
- Assuming a route exists because the protocol is configured.
- Leaving an old static route in place after moving to a dynamic protocol.
- Changing timers on both ends at once, so the real mismatch is never identified.

### Key ideas

- A router uses the longest matching prefix. `show ip route <address>` shows which entry it will use.
- When sources offer the same prefix, the lowest administrative distance wins.
- Replies need routes back. Check both ends.
- A missing route often means a missing adjacency. The neighbour state shows where to look.
- Change one thing at a time.

### Key terms

- **Longest prefix match**: the rule that the most specific matching route wins.
- **Administrative distance**: a ranking of how trusted a route's source is. Lower wins.
- **Adjacency**: a working relationship between two routing protocol neighbours.
- **Return path**: the route the reply takes back to the sender.

## Lesson 2: Switching troubleshooting

At the Tamarind head office, a new employee plugs a PC into the wall socket by the window and gets a link light but no network. Switch faults like this are usually local: a bad port, a wrong VLAN, a trunk that does not carry the VLAN, a loop, or a wrong entry in a table. This lesson walks through the checks in the order that finds most faults fastest. By the end you should be able to find a device on a switch, read the main error counters, and explain why a port shut itself down.

### Start with the port

The first command on a switch is `show interfaces status`. It lists every port with its state, VLAN, speed and duplex. A port can be `notconnect`, meaning no device is detected, which points to a cable, a wall socket or a device that is off. It can be `connected` but in the wrong VLAN, which gives the user a working link and the wrong network, a common result of a port being patched into the wrong place. It can be `err-disabled`, meaning the switch shut it down itself because a protection feature found a violation. Check this list before looking at anything deeper, because it settles whether the problem is physical, a configuration, or a switch decision.

### Read the counters

Run `show interfaces <port>` and look at the counters, which count events since the last clear. Rising **CRC** errors, frames whose integrity check failed on arrival, and input errors suggest a bad cable, connector or transceiver. Cisco's guidance on duplex mismatches describes another pattern: late collisions, which appear on a half-duplex side, along with runts, frames shorter than 64 bytes, on the full-duplex side. In that case one end is set to half duplex and the other to full. Cisco's advice is that both sides of a link must have auto-negotiation on, or both must have it off, and it recommends leaving it on for standards-compliant devices. Hard-coding the speed on one end disables auto-negotiation for speed and duplex on that port, so the other end may settle on half duplex. Watch how fast the counters grow, not their size: 500 errors on a port that has been up for a year is nothing, while 500 in a minute is a fault.

### Find a device on the switch

A switch learns which port each MAC address lives behind, and keeps this in its MAC address table. `show mac address-table address <mac>` tells you where a device is and in which VLAN. If the PC's address is not in the table, the switch has seen no frames from it, so the problem is at or before the port. If the address is on the wrong port or in the wrong VLAN, that explains why other devices cannot reach it.

### Check the trunks

A **trunk** carries several VLANs over one link between switches. `show interfaces trunk` lists which VLANs are allowed and which are active. If VLAN 10 is missing from the allowed list on one trunk, every host in VLAN 10 beyond that trunk is cut off, while hosts in other VLANs work normally. The cause is usually a recent change: someone replaced the allowed list with a command that named only the new VLAN, or a new VLAN was created on one switch but never added to the trunk. Check both ends of the trunk, because the allowed list is set on each side separately, and a VLAN allowed on one side and not the other is cut off just the same. This pattern, one VLAN gone while the rest are healthy, points straight at a trunk.

### Loops and spanning tree

Ethernet frames have no hop count, so a loop in the topology makes frames circulate until the links fill. Signs include very high switch CPU, links at full utilisation, and log messages about MAC address flapping, where the same address is learned on different ports in quick succession. Find which ports the flapping address moves between, because the loop passes through them. Then look at spanning tree, the protocol that blocks redundant links to prevent loops. `show spanning-tree vlan 10` shows the root bridge and each port's role. A root bridge you did not choose, or frequent topology changes, points to a cabling or design fault.

### Err-disabled ports

A switch can protect itself by shutting a port. **BPDU guard**, for example, disables a port configured with PortFast if it receives a spanning tree message, as Cisco's documentation notes, because a switch plugged into a user port could disturb the topology. Port security does the same when a port sees more MAC addresses than allowed. Always find the cause before bringing the port back, since re-enabling it with the cause still present only repeats the shutdown. With a switch found plugged into a user port, remove the switch, then reset the port. With port security, find out whether the extra MAC address belongs to a legitimate new device before allowing it. Platforms can also recover err-disabled ports automatically after a delay, which is convenient but can hide a repeating fault, so read the log to see how often the port shuts.

### In practice

A PC has a link light but no network. Check from the access switch:

```text
show interfaces status
show interfaces GigabitEthernet1/0/12
show mac address-table interface GigabitEthernet1/0/12
show interfaces status err-disabled
```

The first shows the port's state and VLAN. The second shows the counters. The third shows which MAC addresses the switch has learned on that port, and the fourth lists ports shut down by the switch, with the reason. If the reason is BPDU guard, a switch or hub has probably been plugged in, so remove it first. Then restore the port:

```text
configure terminal
 interface GigabitEthernet1/0/12
  shutdown
  no shutdown
 end
```

The `shutdown` and `no shutdown` pair resets the port. Confirm with `show interfaces status` that it is now connected and in the right VLAN.

### Common mistakes

- Re-enabling an err-disabled port without finding what triggered it.
- Hard-coding speed and duplex on one end only, which can cause a mismatch.
- Blaming the cable when the error counters are not increasing.
- Clearing counters and forgetting to note when, so the numbers cannot be compared later.

### Key ideas

- Begin with the port: state, VLAN, speed and duplex.
- Rising CRC errors suggest the physical layer. Late collisions and runts suggest a duplex mismatch.
- The MAC address table shows where a device is and in which VLAN.
- A VLAN missing from a trunk's allowed list cuts off only that VLAN.
- A loop shows as high CPU and MAC flapping. Err-disabled ports need their cause found first.

### Key terms

- **Duplex mismatch**: one end using half duplex and the other full, causing collisions and slow transfers.
- **CRC error**: a frame that failed its integrity check, often from a bad cable or interface.
- **MAC flapping**: the same MAC address being learned on different ports in quick succession.
- **Err-disabled**: a port shut down automatically by the switch because of a detected violation.

## Lesson 3: MTU and fragmentation problems

Tamarind connects its branches to the data centre with GRE tunnels, which wrap each packet in another one. After a new tunnel goes live at one branch, staff can log into the point-of-sale system and see its menu, but printing a daily report hangs. Ping works. This is the signature of a packet size problem: small packets work and large ones silently disappear. This lesson explains why, how to confirm it, and the three standard fixes. By the end you should be able to find a path's size limit with ping and fix a tunnel that drops big packets.

### What MTU is

The **MTU** (maximum transmission unit) of a link is the largest IP packet it can carry in one piece. Standard Ethernet allows 1500 bytes. A sender that wants to transmit more splits the data across several packets, and the **MSS** (maximum segment size) is the largest amount of TCP data that goes in one of them. Hosts agree an MSS when a TCP connection starts, normally from their own MTU, which is 40 bytes smaller than the MTU because the IP and TCP headers take 20 bytes each. The MSS is announced in the TCP handshake, once, by each side, and the smaller of the two is used. This is the property the third fix relies on: if a router rewrites the MSS in the handshake, both hosts will size their segments to fit the tunnel before any large packet is sent. A 1500-byte MTU therefore gives an MSS of 1460.

### Path MTU discovery

A packet crosses many links, and one may have a smaller MTU than the sender's. **Path MTU discovery** (PMTUD) finds the smallest MTU on the whole path. The sender sets the **DF** (Don't Fragment) bit in the IP header of its packets. A router that cannot forward a DF packet because the next link is too small drops it and returns an ICMP message, type 3 code 4, "fragmentation needed and DF set", which contains the MTU of the next link, as RFC 1191 describes. The sender lowers its packet size and tries again. IPv6 works the same way in principle, though routers never fragment, and the message is ICMPv6 "Packet Too Big", defined in RFC 8201. The minimum link MTU for IPv6, 1280 bytes, comes from RFC 8200.

### Why a black hole forms

This system depends on the ICMP message reaching the sender. If a firewall on the way blocks it, the sender never learns that its packets are too big. It keeps sending them, the router keeps dropping them, and the connection hangs. The TCP handshake succeeds, because its packets are tiny, and small pages load, but a large download or a TLS session that sends a big packet stalls. RFC 8201 calls the result a "black-hole connection", and Cisco's guidance says that overly broad ICMP filtering is a common cause. Follow this in the diagram: the large packet leaves the sender, is dropped at the narrow link, and the ICMP reply is stopped before it gets back.

{{visual:pmtud-black-hole}}

### Tunnels shrink the MTU

Every tunnel adds a header. GRE adds 24 bytes, so on a 1500-byte path only 1476 bytes are left for the inner packet. IPsec adds more, up to about 58 bytes by Cisco's estimate depending on the mode and algorithms, and a GRE tunnel with IPsec on top adds the two together. A 1500-byte packet from a user's PC cannot fit in the tunnel, so it must be fragmented or dropped. Hosts do not know about the tunnel, so unless PMTUD works, they keep sending full-size packets. They only find out when a packet is dropped and the ICMP message returns, and if the tunnel's own interface MTU is left at the default, the router may fragment the packet inside the tunnel instead, which works but slows the transfer. A router that fragments does the work in its CPU, so a busy tunnel with many large packets can lose a lot of throughput. That is why it is better for the hosts to send smaller packets in the first place. This is why Tamarind's new tunnel breaks only large transfers.

### The three fixes

In order of preference, first make PMTUD work by allowing the needed ICMP messages through firewalls on the path, since that fixes the cause for every protocol. Second, set the tunnel's MTU explicitly, so the router itself knows the limit and returns the correct ICMP message. Cisco's guidance for a GRE tunnel with IPsec is `ip mtu 1400`, a value low enough to cover both IPsec transport mode and tunnel mode on a 1500-byte link. Third, **clamp the MSS** with `ip tcp adjust-mss`, which rewrites the MSS in the TCP handshake so that hosts send smaller segments in the first place. Raising the tunnel MTU to match the physical link is not a good fix: Cisco warns that fragmented IPsec packets are reassembled and process-switched by the router's CPU, which can cut throughput sharply.

### In practice

Test the path with the DF bit set. An ICMP payload of 1472 bytes plus 8 bytes of ICMP header and 20 bytes of IP header makes a 1500-byte packet:

```text
# Windows
ping -f -l 1472 10.20.30.40

# Linux
ping -M do -s 1472 10.20.30.40

# Cisco IOS
ping 10.20.30.40 size 1500 df-bit
```

`-f` on Windows and `-M do` on Linux set the DF bit, and `-l` and `-s` set the payload size, not the packet size. If 1472 fails with "needs to be fragmented" or no reply, and a smaller size such as 1372 works, lower the size until it succeeds to find the limit. Add 28 bytes to the largest payload that works and you have the path MTU. On the router interface facing the tunnel, set the MTU and clamp the MSS. For IPv4 the MSS is the MTU minus 40 bytes:

```text
interface Tunnel0
 ip mtu 1400
 ip tcp adjust-mss 1360
```

`ip mtu 1400` tells the router to treat 1400 as the largest packet it will send into the tunnel. `ip tcp adjust-mss 1360` rewrites the MSS in TCP handshakes passing through to 1360. Repeat the ping test afterwards and confirm that the report now prints.

### Common mistakes

- Testing with a default ping, which is too small to reveal the problem.
- Forgetting the 28 bytes of headers when sizing a ping.
- Blocking all ICMP on a firewall.
- Changing the MTU on one side of a link only.

### Key ideas

- MTU is the largest packet a link carries. MSS is the largest TCP payload and is 40 bytes smaller for IPv4.
- PMTUD relies on ICMP "fragmentation needed" or "Packet Too Big" messages.
- Blocking those messages creates a black hole: small packets work and large ones vanish.
- Tunnels add headers, which lowers the usable MTU.
- Fix by allowing ICMP, setting the tunnel MTU, or clamping the MSS.

### Key terms

- **MTU**: maximum transmission unit, the largest packet a link carries.
- **MSS**: maximum segment size, the largest TCP payload in one segment.
- **PMTUD**: path MTU discovery, using ICMP feedback to find the smallest MTU on a path.
- **DF bit**: the Don't Fragment flag in the IP header.

## Lesson 4: Asymmetric routing

Tamarind's data centre has two routers, R1 and R2, each connected to a different WAN provider and each in front of a firewall. A branch can reach a web server, the connection starts, and then it resets, even though every routing table looks right. The cause is that the request goes in through one router and the reply comes back through the other. This lesson explains asymmetric routing, why routers do not care but firewalls do, and how to find and fix it. By the end you should be able to tell when asymmetry is a fault, and compare the forward and return paths.

### What asymmetric routing is

In **asymmetric routing**, packets of one conversation take different paths in each direction. The branch's request goes out through R1, while the server's reply is sent to R2. A router decides each packet alone from its table, so it forwards both without complaint. Asymmetry is also normal and harmless on its own. Across the internet, each network chooses its own best path, so traffic to a site and the replies from it often cross different providers. It matters only when something on the path needs to see both directions.

### Why stateful devices break

A **stateful** device, such as a firewall or a NAT device, keeps a table of connections. When the request passes through, it records the connection, and when the reply arrives, it recognises it as an answer to a known request and allows it. If the request went through the firewall behind R1 and the reply reaches the firewall behind R2, that second firewall has no record of the connection and treats the reply as unsolicited traffic, so it drops it. NAT has the same problem, since the device that rewrote the address on the way out is not there to restore it on the way back. Follow the two paths in the diagram and note where the firewall sees only one half of the conversation.

{{visual:asymmetric-firewall}}

### Where it comes from

Typical causes are two internet links or two routers whose metrics make different choices for each direction, policy-based routing that sends some traffic out one link, equal-cost multipath that spreads packets across paths, redundant firewalls that do not share their session tables, and a partner network that advertises a different return route. A frequent trigger is a change: adding a second WAN link, or changing a BGP preference on one router, turns a symmetric design into an asymmetric one without anyone noticing.

### Symptoms

Look for connections that fail or reset though routes appear correct, a ping that works in one direction only, and failures that affect only some flows, such as those that happen to be hashed to a particular path. Because the fault depends on which path each packet takes, it may come and go, which makes it look intermittent. When a firewall pair does not share sessions, about half of the connections may fail, which people describe as flaky. A useful clue is that traffic captured on the server shows the request arriving, and the reply leaving, but the client never receives it.

### Find it by tracing both ways

To find the paths, run a traceroute from each end and compare the hops. A traceroute shows only the forward path from the host that runs it, so the branch's traceroute shows the way to the server, and a traceroute from the server shows the way back. Where they differ, look at the routing table of each device in between for the route to the source address. Remember that a traceroute can be misleading in networks with load balancing, since each probe may take a different path, so run it more than once and compare the results. Also check whether NAT hides the real source address, because the return route is chosen from the address the server sees, not the address the branch host has. Check the route to the branch network on both R1 and R2, and find out which one the server prefers.

### Fix it by matching the paths or sharing the state

There are two kinds of fix. The first is to make both directions use the same path, by aligning the routing metrics, BGP preferences or policy so that traffic and its replies pass the same device. The second is to let either path work: use a firewall pair that shares its session table, so that either one recognises the reply, or design so that both directions are forced through a single device. Loosening firewall rules to accept unmatched replies hides the symptom and removes a protection, so treat it only as a last resort.

### In practice

From a branch host, traceroute shows the forward path through R1. The server's own traceroute back to the host goes through R2. Check which router the server prefers:

```text
show ip route 10.1.1.25
show ip bgp 10.1.1.0/24
```

The first command shows which next hop the router would use to reach the branch host. The second shows the BGP paths for the branch network and which one is marked best, with its local preference and path length. If R1 and R2 both advertise the branch network, change the preference so the intended router wins, for example a lower metric or a higher local preference on R1's routes. After the change, run the traceroute from both ends again to confirm the paths match, and test the failing connection.

### Common mistakes

- Treating asymmetry as a fault when no stateful device is involved.
- Tracing one direction only.
- Fixing the symptom by loosening firewall rules instead of fixing the path.
- Forgetting that NAT can hide the real source from the far end.

### Key ideas

- Asymmetric routing means the forward and return paths differ. It is normal in itself.
- Stateful firewalls and NAT devices drop replies they have no session for.
- Common causes are multiple links, differing metrics, policy routing, ECMP and unsynchronised firewalls.
- Trace in both directions and compare the routes to each source on every device.
- Fix by aligning the paths or sharing session state.

### Key terms

- **Asymmetric routing**: forward and return packets taking different paths.
- **Stateful inspection**: a firewall tracking connections and allowing replies to known sessions.
- **Equal-cost multipath (ECMP)**: spreading traffic across several routes of equal cost.
- **Policy-based routing**: choosing a path by rules other than the destination address.

## Lesson 5: Intermittent faults

The Tamarind shop at the retail park loses its network "a few times a day", staff say, for about a minute each time. By the time anyone from the network team looks, everything is fine. Intermittent faults are hard because the evidence has gone by the time you arrive. The skill is to arrange to capture the evidence while it happens. By the end you should be able to build a timeline of an intermittent fault, collect the right records and narrow the cause without guessing.

### Find the pattern first

Before collecting anything, write down what is known: the times of each outage, who was affected, which services failed and which kept working. Look for regularities. Does it happen at the same time of day, after a certain event, or only on one device or one VLAN? Staff memory is weak evidence, since "this morning" covers hours, but a note such as "09:14, the card machines and the phones, both" is useful. If all services failed together, suspect the link or the router. If only one failed, suspect that service or the path to it.

### Compare against what else happens

Many intermittent faults are triggered by something that runs on a schedule. Backups and large scheduled transfers fill links, DHCP leases expire and renew, spanning tree recalculates after a topology change, air-conditioning or power cycles on and off in a cabinet, and heavy periods such as the lunchtime rush add load. Ask what else happens at 09:14 and compare the times of the faults against those schedules. A match is a strong lead and costs almost nothing to check. Write the schedules in a list next to the outage times, and look for the same minute, or the same gap between events: a fault every 24 hours points at a daily job, while one every 30 minutes might point at a timer such as a lease or a monitoring poll.

### Collect evidence continuously

Since you cannot be there when it happens, set up records that are always running. Keep a long-running ping with timestamps to a target beyond the suspect link, so it shows when packets are lost and for how long. Make sure devices timestamp their logs, so a log line reads "09:14:03.211" and not "5 minutes ago". Record interface counters and keep graphs, because the picture of what changed at 09:14 may be on a dashboard already. A log entry at 09:14 is worth more than a memory of "this morning".

### Read the logs on every device in the path

Faults leave marks on more than one device. Look for link up and down messages, routing neighbour changes, spanning tree changes, and MAC flapping messages. If the WAN interface goes down at the same moment as each outage, the fault is on that link or at the provider. If the link stays up but an OSPF neighbour drops, hello packets are being lost on the path, so look at the path between the routers and at anything that could drop packets, such as a congested link. A good habit is to line the logs up in a single timeline, with one row per device and one column per minute, and mark each event. The first device to log something is often nearest the cause, since the others reacted to it. If nothing logs at the time, the fault may be beyond your equipment, and the next step is a ping that crosses the provider's network.

### Look for failing hardware

A faulty cable, connector or optical transceiver can make a link flap, going down and up repeatedly. On supported switches `show interfaces transceiver detail` shows optical power levels, and a transmit or receive level near the limit, or one that changes over time, suggests a dying optic or a dirty fibre end. Repeated link resets and rising error counters on one interface also point to the physical layer. Replace one component at a time, starting with the cheapest, such as the patch cable.

### Make the clocks agree

Correlation works only when timestamps are right. If the router's clock is six minutes slow, its log lines do not match the ping log on the PC. Synchronise devices with NTP, so that events from several devices can be lined up and compared. Do this before the next outage, not during it. The simplest check is `show clock` on each device next to one trusted source, and `show ntp status` to confirm that the device is synchronised. Use UTC or one agreed time zone everywhere, so a log from the head office and a log from a shop in another time zone can be compared without arithmetic. A branch router with no NTP configured will drift by seconds every day, and after a month its logs are useless for correlation.

### Change one thing at a time

When you think you have found the cause, change one component and then wait long enough to know whether the fault returns. If the fault occurs about twice a day, a quiet afternoon proves nothing, so wait several days, or the length of the longest cycle you have found. Changing several things at once might fix it, but you will never know which change did, and you may leave unneeded changes behind. Keep a record of each change and its time, and leave the long ping running until the evidence is clear.

### In practice

A branch loses connectivity a few times a day. Turn on millisecond timestamps for log messages and look for the usual events:

```text
service timestamps log datetime msec
show logging | include UPDOWN|ADJCHANGE|MACFLAP
show interfaces GigabitEthernet0/1 | include resets|flaps|errors
```

The first line makes every log line carry the date and time to the millisecond. The second searches the log for interface up and down events (UPDOWN), routing neighbour changes (ADJCHANGE) and MAC flapping, and the third shows how often the WAN interface has reset and how many errors it has. From a Linux host, run a continuous, timestamped ping and save it:

```bash
ping -D 10.20.30.40 | tee branch-ping.log
```

`-D` prints a timestamp at the start of each line, and `tee` shows the output on screen while also writing it to the file. Match the missing replies to the log times. If the log shows the WAN interface going down at the same moment as each outage, take the exact times and the counter output to the provider.

### Common mistakes

- Waiting for the fault to happen instead of arranging to capture it.
- Relying on devices whose clocks are not synchronised.
- Changing several things at once, so a quiet week proves nothing.
- Closing the ticket after one quiet day.

### Key ideas

- Write down the times, the affected users and services, and look for a pattern.
- Compare the times against schedules such as backups, lease renewals and busy periods.
- Collect evidence continuously, with timestamps, long pings, logs and counters.
- Line up the logs of every device in the path, with synchronised clocks.
- Change one thing at a time and wait long enough to be sure.

### Key terms

- **Intermittent fault**: a problem that comes and goes without an obvious pattern.
- **Link flap**: an interface repeatedly going down and up.
- **Baseline**: a record of normal behaviour used for comparison.
- **Correlation**: lining up events from different sources by time to find a shared cause.

## Lesson 6: Microbursts and buffer drops

Tamarind's file server answers requests from forty workstations at the head office, and users complain of slow transfers every few minutes and dropped voice calls. Yet the monitoring graph shows the server's link at 15 percent. One possible cause is a microburst: traffic that arrives in a few milliseconds faster than an interface can send it. This lesson explains why the graph hides it, how a buffer overflows, and how to prove it from counters. By the end you should be able to tell congestion drops from error drops, and choose a fix.

### Why averages hide the problem

A **microburst** is a very short surge of traffic, lasting from microseconds to a few milliseconds, that fills an interface's output buffer. Most monitoring tools read interface counters every 30 seconds or five minutes, and the graph shows the average over that time. If the link carries a full line rate for 5 milliseconds every second, the average is half a percent, and the graph looks idle. The surge was real, though, and anything that did not fit was lost. So the evidence from a graph is "no congestion on average", which says nothing about the moments that hurt users.

### How a buffer overflows

A switch port sends frames at its line rate, and while it is busy, waiting frames sit in a **buffer**, a small amount of memory. The buffer is a short queue, not storage. When frames arrive faster than the port can send them for long enough, the buffer fills, and the switch drops the frames that do not fit. This happens when several fast inputs send to one slower or shared output at once. Tamarind's server on a 10 Gbps port answers a request from a 1 Gbps workstation in a short burst at ten times the rate the workstation port can carry. Another case is **incast**, where many hosts reply to one receiver at the same moment, such as forty workstations answering a broadcast request, which makes a wave of frames arrive together at one port. Switches differ in how much buffer each port gets and whether it is shared between ports, so the same traffic may overflow one model and not another, so check your platform's documentation for how its buffers are shared.

### What the drops do to applications

TCP treats a lost segment as a sign of congestion. The sender retransmits the lost data and slows down, so a file transfer that loses frames in every burst becomes much slower, even though the link is nearly idle on average. Real-time traffic such as voice suffers more, because a retransmitted voice packet arrives too late to be used, so the caller hears a gap or a clipped word. This explains the pattern users describe: voice breaks up and transfers feel slow, while the usual graphs are green.

### Where the evidence is

Look at the interface's counters for **output drops**, frames discarded because the output queue was full. If a QoS policy is attached, there are per-queue drop counters too. The key sign is rising drops with low average utilisation. Do not mix these with other kinds of drops: input errors, CRC errors and runts point to cabling, optics or duplex problems, as in Lesson 2, and counters that never change point somewhere else entirely. Read the rate of change, not the total, by taking the counter twice some time apart.

### Measure at a finer interval

To see bursts, measure faster than they happen. Poll counters every few seconds, use streaming telemetry where the platform supports it, as in the earlier module on observability, or use a platform feature that records buffer or queue depth. The tools and commands differ by vendor, so check the platform's documentation. A graph with one-second samples shows peaks that a five-minute graph flattens. Be careful with one limit: even one-second samples can still average a burst that lasts five milliseconds, so the drop counter remains the most reliable proof that bursts occurred, since it counts every lost frame whether or not any sample caught the surge. Use the finer graph to learn when bursts happen and how they line up with a job or a user action.

### Fixes and their cost

The fixes follow from the cause. Move the receiver to a faster link, or bundle several links together. Spread traffic across more paths. Use QoS so that important traffic such as voice gets its own queue and is not dropped behind a bulk transfer. Shape the sender, which paces its traffic to the receiver's rate before it reaches the switch. Or buy a platform with deeper buffers. More buffer is not simply better, because a deep queue adds delay, and a voice packet waiting behind a long queue is as useless as one that was dropped. Check the effect of any change by watching the drop counter, not the average graph.

### In practice

The file server answers 40 workstations on 1 Gbps ports. Users complain of slow transfers every few minutes, yet the server uplink graph peaks at 15 percent. On the switch port toward one workstation:

```text
show interfaces GigabitEthernet1/0/12 | include rate|drops|errors
  Input queue: 0/75/0/0 (size/max/drops/flushes); Total output drops: 48213
     5 minute output rate 41000 bits/sec, 36 packets/sec
     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored
```

The five-minute output rate is tiny and there are no input errors, but there are 48,213 output drops. This output shows an example format, and the exact layout varies by platform. To see whether drops are still happening, take the counter twice, 60 seconds apart:

```text
show interfaces GigabitEthernet1/0/12 | include output drops
show interfaces GigabitEthernet1/0/12 | include output drops
```

If the number climbs by hundreds each minute, the port buffer is overflowing during bursts. The server sends in short fast bursts to a 1 Gbps port. Options are to give the port a QoS policy that protects voice and critical traffic, to shape or pace the server's traffic, or to move heavy receivers to faster ports. On a router with a QoS policy attached, `show policy-map interface GigabitEthernet0/0/1` lists drops per traffic class, so you can see which traffic loses packets.

### Common mistakes

- Trusting a five-minute utilisation graph and concluding there is no congestion.
- Reading a single counter value instead of how fast it is growing.
- Treating CRC or input errors as congestion, or the reverse.
- Adding bandwidth on a core link when the drops are on one access port.
- Raising buffer sizes without checking the added delay on voice and interactive traffic.

### Key ideas

- A microburst is a very short surge that overflows a buffer while average utilisation stays low.
- Output drops with low average load point to bursts. Input errors point to the physical layer.
- Drops slow TCP and damage real-time traffic.
- Measure finely and read the rate of change of the drop counters.
- Fix by adding capacity, spreading traffic, using QoS or shaping. Larger buffers add delay.

### Key terms

- **Microburst**: a very brief traffic surge that overflows a buffer while average utilisation stays low.
- **Output drop**: a frame discarded because an interface's output queue was full.
- **Incast**: many senders replying to one receiver at the same moment.
- **Buffer**: memory in a switch or router that holds frames waiting to be sent.
