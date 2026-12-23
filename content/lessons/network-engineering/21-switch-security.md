# Module 21: Switch Security

The access layer is where anyone with a cable or a Wi-Fi-to-wired port can reach your network. A rogue laptop, a cheap hub, a device answering DHCP requests it should not, or a host lying about whose address it owns can all cause outages or let an attacker listen in. This module covers the switch features that limit who can connect and what they can say: port security, DHCP snooping, Dynamic ARP Inspection, storm control, and securing unused ports. Commands are Cisco IOS and IOS XE; other vendors have equivalents under different names.

## Lesson 1: Port security

Imagine a meeting room with a network socket in the wall. Anyone can walk in, plug in a laptop and be on the company network within seconds. Most of the time the person is a visitor who only wants to charge their phone, or an employee who has brought a small switch to connect two devices. Occasionally it is someone who should not be there at all. Port security is the first feature a switch offers against this. It limits which devices may use a port, by MAC address. By the end of this lesson you should be able to explain how the switch decides that a device is not allowed, choose between the three violation modes, configure a port and recover it when it shuts itself down.

### How the switch recognises a device

Every frame that enters a switch port carries the sender's MAC address in its source field. A switch already reads this address to build its MAC address table (Module 3). Port security uses the same information for a second purpose: it keeps a short list of addresses that are allowed on a particular port and compares every new source address against it.

You control the size of the list with a **maximum**. The default maximum is 1, which means one device per port. If you set it to 2, the port may learn two addresses, and so on. The addresses in the list are called **secure** addresses, and there are three ways to fill the list.

- **Static**: you type the exact MAC address into the configuration. Nothing else is ever allowed. This is precise but laborious, so it is used on a few important ports.
- **Dynamic**: the switch learns addresses as devices send frames, up to the maximum. They are held only in memory, so after a reload the list starts empty and the port learns again.
- **Sticky**: the switch learns addresses as above, and then writes them into the running configuration as if you had typed them. If you save the configuration, they survive a reload. This is the practical option for desk ports, because nobody has to look up addresses by hand.

A common way to use it is to turn on sticky learning, let the staff connect their computers normally, and from then on only those computers work on those ports.

### What counts as a violation

A **violation** happens in two cases. The first is that a new source address appears and the list is already full, for example a second laptop is plugged in behind a port whose maximum is 1. The second is that an address which is secured on one port shows up on another secure port in the same VLAN, which suggests that a device has been moved or that someone is copying an address.

What the switch does next depends on the **violation mode** you picked.

| Mode | Unknown frames | Log message and counter | Port state |
| --- | --- | --- | --- |
| `protect` | dropped | none | stays up |
| `restrict` | dropped | yes, violations are counted | stays up |
| `shutdown` | all traffic stops | yes | **err-disabled** |

`shutdown` is the default. An **err-disabled** port is one the switch has turned off because it detected an error. It shows no link, forwards nothing, and stays that way until someone recovers it. This mode is the loudest and the safest, but it means an innocent mistake, such as a visitor's laptop, takes the legitimate user offline as well. `restrict` is a good middle path: the known device keeps working while the unknown one is blocked and you can see in the log that it happened. `protect` blocks quietly and gives you nothing to look at, so it is rarely the best choice.

### A realistic example

An office has a desk with a PC and, behind it, an IP phone that the PC is plugged into. The access port serving that desk will see two source addresses, the phone's and the PC's. With the default maximum of 1, the first time the phone and the PC both send traffic, the second address is a violation and the port err-disables. So the configuration needs to match the real desk:

```
SW1(config)# interface GigabitEthernet1/0/10
SW1(config-if)# switchport mode access
SW1(config-if)# switchport port-security
SW1(config-if)# switchport port-security maximum 2
SW1(config-if)# switchport port-security mac-address sticky
SW1(config-if)# switchport port-security violation restrict
```

Read it line by line. `switchport mode access` makes the port a plain access port, which is required first because port security works only on static access or trunk ports, not on a port left in a dynamic mode such as the default `dynamic auto`. `switchport port-security` turns the feature on. `maximum 2` allows two addresses. `mac-address sticky` makes the switch remember what it learns. `violation restrict` chooses the mode. Cisco's guidance for a port with a voice VLAN (Module 16) is the same count: one address for the phone and one for a single PC. With several PCs behind the phone, allow one address per PC plus one for the phone.

### Checking and recovering

Three commands show what is happening. `show port-security interface <port>` displays the maximum, the violation mode, the number of secure addresses and the violation count for one port. `show port-security address` lists every secure address on the switch. `show interfaces status err-disabled` lists the ports the switch has shut down, with the reason.

To recover an err-disabled port, first find out what caused the violation. Then turn the port off and on again:

```
SW1(config)# interface GigabitEthernet1/0/10
SW1(config-if)# shutdown
SW1(config-if)# no shutdown
```

If you skip the investigation and the offending device is still plugged in, the port simply trips again. IOS can also recover such ports automatically after a timer (`errdisable recovery cause psecure-violation`), which suits remote sites but hides repeated problems, so use it deliberately.

### What port security can and cannot do

MAC addresses are easy to change in software. A person who wants to get past port security only has to copy the address of a legitimate device, so it will not stop a determined attacker. What it does well is stop accidents and casual use: the unmanaged switch someone brought from home, a second laptop on a desk, or a guest who plugs into the wrong socket. Where you need to know that the device or the user really is who they claim, use 802.1X authentication on top of it.

### In practice

- You secure the desk ports on a floor. You set `maximum 2`, `mac-address sticky` and `violation restrict`, let the staff work for a day, then run `show port-security address` to confirm that each port holds the two expected addresses. You save the configuration with `copy running-config startup-config` so the sticky addresses survive a reload.
- A user reports that the port is dead. `show interfaces status err-disabled` lists it with the reason `psecure-violation`. You find a small desktop switch under the desk, remove it, and run `shutdown` then `no shutdown` on the port.
- A user replaces a broken PC. The old PC's sticky address still holds the single slot, so the new PC is a violation. You remove the old entry from the port (`clear port-security sticky interface <port>`) and let the port learn the new address.

### Common mistakes

- Leaving the default maximum of 1 on a port with an IP phone and a PC behind it, so the first boot err-disables the port.
- Forgetting to run `copy running-config startup-config` after sticky addresses are learned, so they vanish at the next reload.
- Recovering an err-disabled port without finding the device that caused it. The port will simply trip again.
- Treating port security as strong authentication.

### Key ideas

- Port security allows only a limited number of source MAC addresses on a port, set by the maximum (default 1).
- Secure addresses are static, dynamic or sticky. Sticky addresses are learned and saved in the configuration.
- A violation triggers the violation mode: `protect` drops silently, `restrict` drops and logs, `shutdown` err-disables the port.
- MAC addresses can be forged, so port security stops accidents and casual use but not a determined attacker.

### Key terms

- **Port security**: a feature that limits the MAC addresses allowed on a switch port.
- **Sticky MAC address**: a learned address saved into the running configuration.
- **Violation mode**: what the port does when a rule is broken: protect, restrict or shutdown.
- **Err-disabled**: a port shut down by the switch because of an error or violation.

## Lesson 2: DHCP snooping

When a laptop joins a network it asks for its settings with a DHCP broadcast (Module 10), and the first server to answer wins. The answer includes a default gateway and a DNS server. This is convenient, and it is also a weakness: the client has no way to tell whether the server that answered is the real one. Anyone who plugs in a device that answers DHCP, a home router for instance, can hand out a wrong gateway or DNS server and redirect or break the traffic of every client that listens to it. DHCP snooping stops this by letting the switch decide which ports are allowed to send server replies. By the end of this lesson you should be able to explain how the trusted and untrusted model works, what the binding table is for and configure snooping safely.

### The problem in a concrete case

An office network uses VLAN 10 with the real DHCP server at `10.10.30.10`. A staff member plugs a small wireless router into a wall socket to get better Wi-Fi at their desk. The router has a DHCP server turned on by default, and it answers requests with `192.168.0.1` as the gateway. Some laptops in the area get the real server's answer and some get the little router's, depending on who answers first. The ones with the wrong answer cannot reach anything, and the help desk spends the morning looking for a fault that does not exist in the real server.

A deliberate attacker uses the same trick with worse intent: their machine answers with itself as the gateway and DNS server, then passes the traffic on, reading it on the way through. That is a man-in-the-middle attack.

### Trusted and untrusted ports

DHCP snooping works by classifying every port in the protected VLANs as **trusted** or **untrusted**. The rule is short. DHCP messages that only a server should send, namely Offer, ACK and NAK (Module 10), are allowed in on trusted ports and dropped on untrusted ports. Client messages, such as Discover and Request, are allowed everywhere.

Once snooping is on, every port is untrusted by default. You mark as trusted only the ports that lead toward the legitimate DHCP server: the uplink to the distribution switch, or the port the server itself is plugged into. Every access port, including the one with the home router behind it, stays untrusted, so the rogue replies are discarded at the switch and never reach the clients. The real server's replies arrive over the trusted uplink and are delivered as normal.

Follow the diagram below. The client's request reaches the real server through its trusted port and the offer comes back, while the rogue server's offer, sent from an untrusted port, is dropped at the switch. The forged ARP packet in the same picture is the subject of Lesson 3.

{{visual:switch-snooping-dai}}

### The binding table

While it filters, the switch also learns. Each time a client completes a lease, the switch records an entry in the **DHCP snooping binding table**: the client's MAC address, the IP address it was given, the VLAN, the port it was seen on and the lease time. This table is a record of which address legitimately belongs to which port.

On its own, the table is useful for troubleshooting, because it tells you which port a given address is on. Its real value is that other security features rely on it. Dynamic ARP Inspection (Lesson 3) checks ARP packets against it, and IP Source Guard can drop packets whose source address does not match it. Treat DHCP snooping as the foundation: it is turned on first because the other features depend on what it learns.

### Other checks that come with snooping

Snooping also checks that the client hardware address inside a DHCP request matches the source MAC address in the Ethernet frame on an untrusted port. This check is on by default and defeats a simple DHCP starvation attack, in which a machine sends hundreds of requests with made-up MAC addresses to use up the whole address pool so that real clients get nothing. A **rate limit** on untrusted ports adds a second defence. For example `ip dhcp snooping limit rate 15` allows 15 DHCP packets per second on a port, and the switch err-disables the port if the rate is exceeded. Fifteen is far more than any normal client needs.

### Configuring it

Snooping is enabled globally and then for each VLAN you want to protect. A typical access switch, where the DHCP server is reached through the uplink:

```
SW1(config)# ip dhcp snooping
SW1(config)# ip dhcp snooping vlan 10,20
SW1(config)# interface GigabitEthernet1/0/48
SW1(config-if)# description Uplink to distribution
SW1(config-if)# ip dhcp snooping trust
SW1(config-if)# exit
SW1(config)# interface range GigabitEthernet1/0/1 - 24
SW1(config-if-range)# ip dhcp snooping limit rate 15
```

Read the commands in order. `ip dhcp snooping` turns the feature on for the switch, and `ip dhcp snooping vlan` chooses which VLANs it protects. `ip dhcp snooping trust` goes on the uplink only. The rate limit goes on the access ports. Check the result with `show ip dhcp snooping`, which lists the VLANs, the trusted ports and the rate limits, and `show ip dhcp snooping binding`, which shows the entries that have been learned so far.

### Two things to plan for

First, the binding table lives in memory. If the switch reloads, the table is empty until clients renew their leases, and any feature that depends on it will drop legitimate traffic in the meantime. Many platforms let you store the table in a file with `ip dhcp snooping database`, so that it is reloaded at startup. Decide on this before you rely on Dynamic ARP Inspection.

Second, DHCP relay (Module 10) adds a field called option 82 to requests it forwards. On Cisco switches, snooping can add this option itself, and a switch with snooping that receives a packet carrying option 82 on an untrusted port will drop it. If your network relays DHCP through a router or Layer 3 switch, check your platform's guidance. Many designs turn off the insertion with `no ip dhcp snooping information option` on the access switches.

### In practice

- You protect VLANs 10 and 20 on an access switch: enable snooping globally, enable it for the two VLANs, trust the uplink, and add the rate limit on the access ports. You test with a laptop that gets an address, then `show ip dhcp snooping binding` shows its entry with the port.
- A user complains that a PC has the wrong gateway. You look at the snooping log and statistics, find replies dropped on an access port, and track down the home router under the desk.
- After you turn snooping on, nobody gets an address. You find that the uplink was never trusted, so the real server's replies were dropped. You add `ip dhcp snooping trust` to the uplink and clients recover on their next request.

### Common mistakes

- Turning snooping on without trusting the uplink. Every client then fails to get an address, because the real server's replies are dropped.
- Enabling it globally but not on the VLAN, so nothing is protected.
- Forgetting that the binding table is held in memory. On many platforms you should configure a database agent (`ip dhcp snooping database`) if you need the table to survive a reload, especially when DAI depends on it. Clients with static IP addresses are not in the table (Lesson 3).

### Key ideas

- DHCP snooping lets only trusted ports send DHCP server messages (Offer, ACK, NAK). Replies on untrusted ports are dropped.
- Ports are untrusted by default once snooping is on, so the uplink and the port to the real server must be trusted.
- The binding table records MAC address, IP address, VLAN, port and lease time, and other features such as Dynamic ARP Inspection use it.
- A rate limit and MAC address verification protect against DHCP starvation.
- Enable snooping globally and then for each VLAN.

### Key terms

- **DHCP snooping**: a switch feature that filters DHCP messages and records leases.
- **Trusted port**: a port allowed to send DHCP server messages.
- **Binding table**: the switch's list of MAC, IP, VLAN and port from DHCP leases.
- **Rogue DHCP server**: an unauthorised device answering DHCP requests.

## Lesson 3: Dynamic ARP inspection

Before a host can send a packet to another host on its network, it needs the other host's MAC address. It asks with an ARP request, a broadcast saying "who has 10.10.10.1?" (Module 3), and the owner replies with its MAC address. The hosts keep the answers in an ARP cache. The weakness is that ARP has no authentication at all: a host accepts a reply even if it never sent a request, and any machine on the VLAN can send one. Dynamic ARP Inspection (DAI) closes that gap by checking ARP packets against records the switch trusts. By the end of this lesson you should be able to explain what ARP spoofing is, how DAI decides that a packet is false and how to deploy it without cutting off your own servers.

### How ARP spoofing works

Suppose a PC at `10.10.10.21` sends all its outside traffic to the gateway `10.10.10.1`, whose MAC address it holds in its ARP cache. An attacker on the same VLAN sends the PC an ARP reply saying "`10.10.10.1` is at my MAC address". The PC believes it and overwrites the cache entry. From then on the PC sends its traffic for the gateway to the attacker. The attacker usually makes the same false claim to the gateway in the other direction, so both sides talk through the attacker, who forwards the packets after reading them. This is **ARP spoofing**, and it is a man-in-the-middle attack that a switch cannot notice by itself, because the frames are well formed.

### What DAI checks

DAI sits in the switch and examines every ARP request and reply that arrives on an untrusted port. In each ARP packet there is a claim: this IP address belongs to this MAC address. DAI checks the claim against a valid record and drops the packet, and logs it, if there is no match.

The usual source of valid records is the **DHCP snooping binding table** from Lesson 2. It already knows that `10.10.10.21` was leased to the PC's MAC address on port 10. An ARP reply on port 12 that says `10.10.10.1` belongs to a different MAC address does not match any binding, so it is dropped.

Like snooping, DAI uses **trusted** and **untrusted** ports. ARP packets arriving on a trusted port are not inspected. Links between switches are normally trusted, since the switch at the other end does its own inspection, and access ports are untrusted. Because it depends on the binding table, DAI should only be turned on for a VLAN where snooping is already working and has had time to learn. With an empty table, even valid hosts are dropped.

### Hosts that are not in the binding table

A binding exists only for devices that got their address through DHCP. Servers, printers and routers with static addresses never made a DHCP request, so DAI would treat their ARP packets as false. You deal with these by writing an **ARP access list**: a manual list of valid IP and MAC pairs that DAI consults. For a server at `192.168.10.50`:

```
SW1(config)# arp access-list STATIC-HOSTS
SW1(config-arp-nac)# permit ip host 192.168.10.50 mac host 0050.7966.6800
SW1(config-arp-nac)# exit
SW1(config)# ip arp inspection filter STATIC-HOSTS vlan 10
```

The ACL is checked before the binding table. Another way to handle static devices, and often simpler, is to give them a DHCP reservation (Module 10) so that they appear in the binding table like everything else.

### Extra validation and rate limits

DAI can also compare the ARP packet's contents with the Ethernet header it came in. The command `ip arp inspection validate` accepts three checks: `src-mac` (the sender MAC in the ARP body must match the Ethernet source), `dst-mac` (the target MAC in a reply must match the Ethernet destination) and `ip` (the addresses must not be invalid ones such as 0.0.0.0 or multicast). Give all the checks you want in one command, because a later command replaces an earlier one instead of adding to it.

Finally, DAI limits the rate of ARP packets so that a flood cannot overload the switch's CPU. On untrusted interfaces the default limit on many Cisco platforms is 15 packets per second, and a port that exceeds it is err-disabled, as in Lesson 1. That is plenty for a PC. A router, a scanner or a busy server can send far more ARP traffic legitimately, so raise the limit on such ports with `ip arp inspection limit rate <pps>`, or trust the port.

### Putting it together

Enable DAI on the VLANs where snooping already runs, and trust the uplink:

```
SW1(config)# ip arp inspection vlan 10,20
SW1(config)# ip arp inspection validate src-mac dst-mac ip
SW1(config)# interface GigabitEthernet1/0/48
SW1(config-if)# ip arp inspection trust
```

The first command turns inspection on for the two VLANs, the second chooses the extra checks, and the last two lines trust the link toward the rest of the network so that its ARP traffic is not inspected twice. The three show commands tell you what it is doing: `show ip arp inspection` for the overall settings, `show ip arp inspection vlan 10` for one VLAN, and `show ip arp inspection statistics` for the forwarded and dropped counts per VLAN. A growing drop count on a VLAN where nobody should be spoofing usually means a static device you forgot to add to the ARP ACL.

### In practice

- You add DAI to a floor switch that has run snooping for a week. You confirm with `show ip dhcp snooping binding` that all the desk PCs are listed, enable DAI on VLAN 10, trust the uplink, and watch `show ip arp inspection statistics` for drops.
- Minutes after enabling it, the label printer stops printing. The statistics show drops on its port. The printer has a static address and is not in the binding table, so you add it to the ARP ACL (or give it a DHCP reservation).
- A port with a vulnerability scanner keeps going err-disabled. The scanner sends many ARP requests. You raise the rate limit on that port instead of turning inspection off.

### Common mistakes

- Enabling DAI before DHCP snooping has built its table, which drops legitimate ARP traffic.
- Forgetting static-address devices (printers, servers, routers), which are not in the binding table.
- Not trusting the inter-switch links.
- Leaving the default rate limit on a port that legitimately sends many ARP packets, such as a router or a scanner.

### Key ideas

- ARP is unauthenticated, so any host can claim any IP address. This is how ARP spoofing sits an attacker between a host and its gateway.
- DAI checks the IP-to-MAC claim in each ARP packet on untrusted ports against the DHCP snooping binding table or an ARP ACL, and drops packets that do not match.
- Uplinks between switches are normally trusted. Access ports are untrusted.
- DAI depends on snooping. Static devices need an ARP ACL or a DHCP reservation.
- Rate limits err-disable a port that sends too many ARP packets.

### Key terms

- **ARP spoofing**: sending false ARP replies to attach your MAC address to someone else's IP.
- **Dynamic ARP Inspection (DAI)**: a feature that validates ARP packets against trusted records.
- **ARP ACL**: a manual list of valid IP and MAC pairs used by DAI.

## Lesson 4: Storm control

On a healthy network, broadcasts are a small part of the traffic: ARP requests, DHCP discovers and a few more. A switch floods every broadcast out of all ports in the VLAN, which is harmless at low volume. A switching loop (Module 19) or a faulty network card can change that very fast. A broadcast that goes round a loop is copied at every switch it passes, so the volume grows until the links are full and the switch CPUs cannot keep up, and the whole VLAN stops working. Storm control is a limit on how much of this kind of traffic a port will accept. By the end of this lesson you should be able to explain what it measures, what it does when the limit is reached and how to choose a sensible threshold.

### What storm control measures

Storm control watches three kinds of traffic that a switch forwards to many ports at once. **Broadcast** frames go to every device in the VLAN. **Multicast** frames go to a group of devices that have joined it. **Unknown unicast** frames are addressed to one device, but the switch has not learned where that device is and so floods the frame everywhere. All three can be multiplied by a loop or sent in bulk by a broken device.

You set a **threshold** for each kind per port. Depending on the platform it is a percentage of the port's bandwidth, a number of packets per second or a number of bits per second. A level of 5.00 on a gigabit port with a percentage threshold means the port accepts broadcasts up to about 5 per cent of the link speed in each measurement interval, which is far more than any healthy network produces. When the measured traffic goes above the threshold, the switch acts.

### What the switch does when the limit is reached

By default, the switch **drops the excess** traffic of that type for the rest of the interval, and the normal traffic goes on flowing. The port stays up, which lets the network keep working, but the dropped frames can make some applications behave strangely.

Two other actions can be configured on Cisco switches. The `trap` action sends an SNMP trap (Module 12), so that your monitoring system alerts you. The `shutdown` action puts the port into the err-disabled state, as in Lesson 1, which cuts off the source of the storm completely. Shutdown is stronger, and you must recover the port yourself or through an automatic recovery timer. Choose it on access ports, where the source is a single device, and think carefully before using it on an uplink, where it would disconnect many users.

### What it is not

Storm control is a limiter, not a cure. The underlying problem, usually a loop, is stopped by spanning tree (Module 19) and found by looking at the topology and the cables. Storm control only prevents the loop from taking down the whole switch while you look. If your log shows storm-control messages, treat them as a symptom: a port is receiving far more broadcasts than normal, and you need to find out why. Ask which device is on that port, whether it was working a moment ago, and whether a cable was moved recently. A storm that appears on only one access port usually points at the device behind it. A storm that appears on several ports at once usually points at a loop.

### Choosing the threshold

The level must sit above your normal peak but well below a real storm, and finding it takes some measurement. If you set it too low, you drop legitimate traffic and users report random, hard-to-explain problems. Think about what produces legitimate bursts: after a power cut, hundreds of PCs start at once and each sends ARP and DHCP broadcasts. A network that carries multicast video, or a platform with many routing protocols that use multicast, needs a much higher multicast level than a plain office network, or none at all.

A practical approach is to look at the counters under normal load, for example with `show interfaces <port> counters` on many platforms, note the highest broadcast and multicast rates over a busy day, and set the level at a comfortable multiple of that. Platforms also allow a rising and falling level, so that the filter turns on at the rising level and off at the lower one.

### Configuring it

```
SW1(config)# interface range GigabitEthernet1/0/1 - 24
SW1(config-if-range)# storm-control broadcast level 5.00
SW1(config-if-range)# storm-control multicast level 10.00
SW1(config-if-range)# storm-control action trap
```

`storm-control broadcast level 5.00` limits broadcast to 5 per cent of the port bandwidth. The multicast level is higher because some multicast is normal. `storm-control action trap` adds an SNMP trap when a storm is detected. Replace `trap` with `shutdown` if you want the port to be err-disabled instead. Check with `show storm-control`, which lists the configured levels and current state, and look in the log for storm control messages. The exact keywords and level formats differ between platforms and software versions, so type `?` on your own switch to see the choices it offers.

### In practice

- You are rolling out storm control on an access switch. You note the busiest broadcast rate in a week, set a level well above it, choose `trap` first, and see in the monitoring system whether the traps arrive in normal operation. After a quiet month with no false alarms you consider switching the action to `shutdown` for the access ports.
- A user plugs a cable between two wall sockets and creates a loop. The access port, configured with broadcast storm control and `shutdown`, goes err-disabled within seconds, the rest of the VLAN stays up, and the log message names the port.
- Video streams stutter after a change. The multicast level was set to the same low number as the broadcast level, so legitimate video was dropped. You raise it.

### Common mistakes

- Setting a threshold so low that normal traffic is dropped, which shows up as strange, random application problems.
- Applying a tight multicast limit on a network that carries multicast video or other legitimate multicast.
- Treating a storm-control log message as the problem, when it is the sign of one. Find the loop or the faulty device.

### Key ideas

- Storm control limits broadcast, multicast and unknown unicast traffic on a port against a threshold.
- When the threshold is exceeded the switch drops the excess traffic, and can also send a trap or err-disable the port.
- It limits damage, but spanning tree and good cabling prevent loops.
- Set levels above your measured normal peak, and use a higher multicast level where multicast is used.

### Key terms

- **Storm control**: a per-port limit on broadcast, multicast or unknown unicast traffic.
- **Broadcast storm**: broadcasts multiplying until they overwhelm the network.
- **Threshold**: the level at which storm control starts to act.

## Lesson 5: Secure unused ports

Every switch has ports that nobody is using: a wall socket in an empty office, the spare ports on a 48-port switch, the cable left in a meeting room. A port that is enabled but unused is an open door into the network. Anyone can plug in and, unless something else stops them, they land in the default VLAN with a working link. Securing unused ports costs very little, takes a template and is among the first things an auditor checks. By the end of this lesson you should be able to apply a standard to unused ports and to the trunks around them, and explain why each part is there.

### The idea: make an unused port useless

The goal is that a device plugged into a spare port gets nothing: no link, and if somebody turns the port on, no access to anything that matters. You achieve this with several measures stacked on top of each other, so that if one of them is undone, another still protects you.

First, **shut the port down administratively** with the `shutdown` command. A device plugged into it then gets no link light at all, and the port forwards nothing. This single step removes most of the risk.

Second, **move the port into an unused VLAN**. By default every port is in VLAN 1, and VLAN 1 carries control traffic of several protocols and often has more reach than you think. Create a separate VLAN for parked ports, for example VLAN 999 named UNUSED, put the port in it, give it no Layer 3 interface and do not allow it on any trunk (Module 17). If someone enables the port later, they end up in a dead-end VLAN, and cannot reach a gateway, a DHCP server or any other device.

Third, **turn off trunk negotiation**. Cisco's Dynamic Trunking Protocol (DTP) lets two ports agree to become a trunk, and a port left in a dynamic mode can be talked into trunking by a host that sends the right messages, which would give the host access to every VLAN (Module 17). Setting `switchport mode access` fixes the port as an access port and stops it negotiating, and `switchport nonegotiate` also stops it sending DTP messages.

### The trunks around the unused ports

The ports you leave unused are only half the picture, because trunks carry many VLANs and a mistake there affects all of them. Apply two rules to the trunks. Set the native VLAN to an unused VLAN, not VLAN 1, and make sure it matches at both ends (Module 17). And prune the allowed VLAN list so that a trunk carries only the VLANs that need to cross it. The result is that a VLAN you retire or park does not travel across the network by accident.

Finally, remove services that no one needs on edge ports. For example, CDP and LLDP announce the device model, software version and addresses to anything that is listening, which is useful between your own switches and unnecessary toward a wall socket. You can turn them off per interface with `no cdp enable` and `no lldp transmit` and `no lldp receive`. On active access ports, enable the protections from the earlier lessons and from Module 19: port security, DHCP snooping, DAI and BPDU guard.

### A template for unused ports

```
SW1(config)# vlan 999
SW1(config-vlan)# name UNUSED
SW1(config-vlan)# exit
SW1(config)# interface range GigabitEthernet1/0/13 - 24
SW1(config-if-range)# description UNUSED - shutdown
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 999
SW1(config-if-range)# switchport nonegotiate
SW1(config-if-range)# shutdown
```

Read the lines in order. The `interface range` line applies the same settings to ports 13 to 24 at once, which keeps the template short and consistent. The VLAN is created first so the port assignment has somewhere to go. The description tells the next engineer on purpose why the port is off. The mode, the VLAN and `nonegotiate` apply the protections that remain in force if the port is turned back on, and `shutdown` closes the door. Because every protection is applied separately, undoing the last one leaves the other three in place.

### Keeping it true

A standard applied once drifts. Ports are patched during a project and never put back, switches are replaced and the new ones come with factory settings, and someone opens a port for a quick test. To catch this, review the switches regularly. `show interfaces status` lists every port with a status: `notconnected` means no cable, `disabled` means shut down. Compare the list with what is actually patched, and check that every port that is not in use is either `disabled` or in the unused VLAN. Many organisations run a script or a configuration audit tool that checks for the template automatically.

When a user does need a port, the steps are the same each time: take the port out of the UNUSED state by putting it in the right access VLAN, apply the standard access-port settings (port security, a storm-control level and the rest), then `no shutdown`. Document the standard so that everyone who touches the switches follows the same one.

### In practice

- You are asked to harden a new switch before it goes live. You apply the template to all unused ports, set the native VLAN of the trunks to an unused VLAN, prune the trunk VLAN lists, and save the configuration.
- During an audit, `show interfaces status` shows four ports in `connected` state in VLAN 1 with nothing documented. You trace the cables, find a forgotten test setup, and shut the ports down after confirming with the owner.
- A user needs a socket in a spare office. You change the port from VLAN 999 to the user VLAN 10, remove the shutdown, and add the port-security and storm-control settings that all desk ports have.

### Common mistakes

- Shutting a port but leaving it in VLAN 1 with DTP enabled.
- Using VLAN 1 as the "unused" VLAN, when many control protocols still use it.
- Never reviewing: ports are patched during a project and never put back.
- Locking down the access layer but leaving the management interface open to the whole network.

### Key ideas

- Every unused port should be shut down, placed in a dead-end unused VLAN, and set to access mode with trunk negotiation off.
- Do not use VLAN 1 for parked ports, and keep the unused VLAN off all trunks.
- Trunks need an unused native VLAN and a pruned allowed list.
- Turn off services such as CDP and LLDP on ports that face untrusted devices.
- Check regularly, because configurations drift.

### Key terms

- **Unused VLAN**: a dead-end VLAN for parked ports.
- **DTP**: Cisco's Dynamic Trunking Protocol, which can negotiate a trunk.
- **`switchport nonegotiate`**: stops the port sending DTP messages.
- **Hardening**: removing features, access and defaults you do not need.

## Lesson 6: IPv6 first-hop security

Lessons 2 and 3 protected IPv4 with DHCP snooping and Dynamic ARP Inspection. IPv6 does not use ARP, and by default it does not use DHCP in the same way, so those tools do not cover it. A dual-stack network, with both IPv4 and IPv6 enabled, needs matching protection at the first hop, which is the access switch next to the host. Most operating systems have IPv6 turned on by default, so the exposure exists even where nobody planned an IPv6 network. By the end of this lesson you should be able to explain how an IPv6 host learns its router and its neighbours, how a false message can hijack that, and which switch features stop it.

### How IPv6 hosts find the network

Module 7 explained that an IPv6 host can configure itself without a DHCP server. Two groups of messages make this work, both carried by ICMPv6.

A router announces itself with a **Router Advertisement** (RA), ICMPv6 type 134. The RA tells hosts the router's address, the network prefix to use and whether to use DHCPv6 as well. Routers send RAs regularly, and a host that has just joined can ask for one at once with a Router Solicitation. A host that receives an RA builds its own address from the prefix, and takes the sender as its default router.

**Neighbor Discovery** (ND) does the job that ARP does in IPv4: finding the MAC address that belongs to an IPv6 address. A host sends a Neighbor Solicitation (type 135) asking who owns an address, and the owner answers with a Neighbor Advertisement (type 136) that carries its MAC address.

### What can go wrong

None of these messages is authenticated by default, so any device on the link can send them. A **rogue RA** claims to be a default router, and hosts that believe it send their traffic through the sender. An attacker uses this to intercept traffic, as in the man-in-the-middle attacks of the previous lessons. It also happens by accident: a laptop with Windows Internet Connection Sharing turned on, or a misconfigured virtual machine, can start sending RAs and send a whole VLAN to a device that does not know how to route. It can break IPv6 for every host on the segment within seconds.

False Neighbor Advertisements, called **ND spoofing**, work like ARP spoofing: an attacker claims another host's address so that traffic for that host comes to them. And a flood of Neighbor Solicitations for addresses that do not exist can fill the neighbour tables of the switch and routers. Finally, a rogue **DHCPv6 server** can hand out wrong DNS servers, the same problem as in Lesson 2.

### The switch features that stop it

Several features, often sold together as the switch's IPv6 first-hop security suite, give the same protection that snooping and DAI provide in IPv4. They follow the same pattern: you tell the switch which ports face hosts and which face routers, and it filters accordingly.

| Feature | What it does |
| --- | --- |
| RA Guard | Drops Router Advertisements arriving on ports where no router should be (defined in RFC 6105) |
| DHCPv6 Guard | Drops DHCPv6 server messages arriving on host ports |
| IPv6 snooping | Watches ND and DHCPv6 traffic and builds a binding table of address, MAC address and port |
| IPv6 source guard | Uses that table to drop packets with a source address that the port has no right to use |

The binding table plays the part that the DHCP snooping table plays in IPv4, and the features that depend on it work the same way: if the table is empty or incomplete, valid hosts can be dropped.

### Configuring RA Guard

RA Guard is a policy that you attach to ports. The policy states the role of the device behind the port, host or router. Access ports get the host role, so any RA they receive is dropped. The port toward the real router gets the router role, so its RAs go through:

```
SW1(config)# ipv6 nd raguard policy HOST-PORT
SW1(config-nd-raguard)# device-role host
SW1(config-nd-raguard)# exit
SW1(config)# ipv6 nd raguard policy ROUTER-PORT
SW1(config-nd-raguard)# device-role router
SW1(config-nd-raguard)# exit
SW1(config)# interface GigabitEthernet1/0/10
SW1(config-if)# ipv6 nd raguard attach-policy HOST-PORT
SW1(config-if)# exit
SW1(config)# interface GigabitEthernet1/0/48
SW1(config-if)# ipv6 nd raguard attach-policy ROUTER-PORT
```

Snooping and DHCPv6 Guard follow the same pattern: define a policy (`ipv6 snooping policy`, `ipv6 dhcp guard policy`) and attach it to ports or VLANs. Names and syntax differ between vendors, models and software versions, and some platforms support only some of these features, so confirm them for your hardware. Useful checks are `show ipv6 neighbors binding`, `show ipv6 snooping policies` and `show ipv6 nd raguard policy`.

### Evasion and rollout

A clever attacker can try to hide a rogue RA so the switch fails to recognise it, for instance behind IPv6 extension headers or by splitting it into fragments. RFC 7113 describes this problem for RA Guard, and current platforms handle many of these cases, but behaviour varies, so read your platform's documentation instead of assuming the protection is complete.

Roll the features out carefully. Attach policies to a test VLAN first, watch the drop counters, confirm that the real router's RAs still reach hosts, and only then widen. A host that suddenly loses its default gateway after a change is the first sign of a policy on the wrong port. Also remember that turning IPv6 off on every host is not a dependable control, as updates and new devices bring it back. The protection that lasts is on the switch.

### In practice

- You review an access switch where `show ip dhcp snooping` and `show ip arp inspection` are configured. You add RA Guard with host policies on the access ports and a router policy on the uplink, then test from a laptop that its IPv6 default route still comes from the real router.
- A user in a meeting room gets no IPv6 connectivity after the change. The router-facing port was given the host policy by mistake, so the real RAs were dropped. You attach the router policy to the uplink.
- You find that a hypervisor host behind an access port legitimately forwards RAs for its virtual machines. You define a separate policy for that port and document why.

### Common mistakes

- Assuming DAI and DHCP snooping protect IPv6. They do not.
- Marking an uplink or a router-facing port as a host port, which drops the real router's RAs and breaks IPv6 for the whole VLAN.
- Using the router role on a host port "to make it work", which removes the protection.
- Enabling IPv6 snooping or binding-based features without letting the binding table fill, then wondering why valid hosts are dropped.
- Forgetting that a hypervisor or access point behind a port may legitimately forward RAs.

### Key ideas

- IPv6 hosts learn their router from Router Advertisements and find neighbours with Neighbor Discovery. Neither is authenticated.
- A rogue RA, ND spoofing and a rogue DHCPv6 server are the IPv6 equivalents of the IPv4 attacks in the earlier lessons.
- RA Guard, DHCPv6 Guard, IPv6 snooping and source guard apply the same trusted-port idea at the first hop.
- DHCP snooping and DAI protect only IPv4. A dual-stack network needs both sets of protections.

### Key terms

- **First hop**: the access switch port a host is plugged into, and the first place to filter.
- **Router Advertisement (RA)**: the ICMPv6 message by which a router announces itself and its prefixes.
- **Neighbor Discovery (ND)**: the IPv6 protocol that finds neighbours' MAC addresses, replacing ARP.
- **RA Guard**: a switch feature that drops RAs from ports not allowed to send them.
- **DHCPv6 Guard**: a feature that blocks DHCPv6 server messages on untrusted ports.
- **IPv6 snooping binding table**: the switch's record of which address, MAC and port belong together.
