# Module 21: Switch Security

The access layer is where anyone with a cable or a Wi-Fi-to-wired port can reach your network. A rogue laptop, a cheap hub, a device answering DHCP requests it should not, or a host lying about whose address it owns can all cause outages or let an attacker listen in. This module covers the switch features that limit who can connect and what they can say: port security, DHCP snooping, Dynamic ARP Inspection, storm control, and securing unused ports. Commands are Cisco IOS and IOS XE; other vendors have equivalents under different names.

## Lesson 1: Port security

Port security limits which devices may use a switch port, by MAC address. It works on access ports (and static trunks only with care) and stops an unknown device from simply plugging in.

### Key ideas
- Port security counts the **source MAC addresses** seen on a port and compares them with a **maximum** you set. The default maximum is 1.
- Addresses can be **static** (typed in), **dynamic** (learned, lost on reload), or **sticky** (learned, then saved into the running configuration so they survive a reload once you save it).
- A **violation** happens when a new MAC would exceed the maximum, or when an address secured on one port appears on another. The port then acts according to its **violation mode**:
  - `protect`: drops frames from unknown addresses silently. No log, no counter.
  - `restrict`: drops those frames, logs a message and counts the violation. The port stays up.
  - `shutdown` (the default): the port goes to the **err-disabled** state and stops forwarding until it is recovered.
- Port security is a speed bump, not a lock. MAC addresses can be changed in software, so it stops accidents and casual plugging in, not a determined attacker. Pair it with 802.1X where you need real device authentication.

### In practice
- A basic configuration on an access port:

```
SW1(config)# interface GigabitEthernet1/0/10
SW1(config-if)# switchport mode access
SW1(config-if)# switchport port-security
SW1(config-if)# switchport port-security maximum 2
SW1(config-if)# switchport port-security mac-address sticky
SW1(config-if)# switchport port-security violation restrict
```

- A port needs `switchport mode access` (or a static trunk) first: port security cannot be enabled on a dynamic-desirable port.
- Check the result and recover a port that went err-disabled:

```
SW1# show port-security interface GigabitEthernet1/0/10
SW1# show port-security address
SW1# show interfaces status err-disabled
SW1(config)# interface GigabitEthernet1/0/10
SW1(config-if)# shutdown
SW1(config-if)# no shutdown
```

- Set the maximum to match reality. A desk with a phone and a PC behind it needs 2 (or more if the phone is on a voice VLAN and counted separately; check your platform).

### Common mistakes
- Leaving the default maximum of 1 on a port with an IP phone and a PC behind it, so the first boot err-disables the port.
- Forgetting to run `copy running-config startup-config` after sticky addresses are learned, so they vanish at the next reload.
- Recovering an err-disabled port without finding the device that caused it. The port will simply trip again.
- Treating port security as strong authentication.

### Key terms
- **Port security**: a feature that limits the MAC addresses allowed on a switch port.
- **Sticky MAC address**: a learned address saved into the running configuration.
- **Violation mode**: what the port does when a rule is broken: protect, restrict or shutdown.
- **Err-disabled**: a port shut down by the switch because of an error or violation.

## Lesson 2: DHCP snooping

A rogue DHCP server can hand out a wrong default gateway or DNS server and quietly redirect every client's traffic. DHCP snooping stops this by deciding which ports may send server replies.

### Key ideas
- DHCP snooping classifies ports as **trusted** or **untrusted**. DHCP server messages (Offer, ACK, NAK) are allowed only from **trusted** ports, such as the uplink toward the real DHCP server. Server messages arriving on an untrusted port are dropped.
- Access ports are untrusted by default once snooping is on. Uplinks and the port to the legitimate DHCP server must be set to trusted.
- The switch builds the **DHCP snooping binding table**: for each lease it records the client MAC address, IP address, VLAN, port and lease time. Other features, notably Dynamic ARP Inspection (Lesson 3) and IP Source Guard, use this table.
- Snooping also drops requests where the client MAC in the DHCP payload does not match the Ethernet source MAC on an untrusted port (the **MAC address verification** check, on by default), which defeats a simple DHCP starvation attack. A related feature, a **rate limit** on untrusted ports, slows floods of requests.
- Snooping is enabled globally and then **per VLAN**.

### In practice
- A typical configuration on an access switch (the DHCP server is reached through the uplink):

```
SW1(config)# ip dhcp snooping
SW1(config)# ip dhcp snooping vlan 10,20
SW1(config)# interface GigabitEthernet1/0/48
SW1(config-if)# description Uplink to distribution
SW1(config-if)# ip dhcp snooping trust
SW1(config)# interface range GigabitEthernet1/0/1 - 24
SW1(config-if-range)# ip dhcp snooping limit rate 15
```

- Inspect the result:

```
SW1# show ip dhcp snooping
SW1# show ip dhcp snooping binding
```

- If a router or Layer 3 switch relays DHCP and adds option 82 on a switch that has snooping on, check the platform guidance: some platforms drop relayed packets that carry option 82 on untrusted ports.

### Common mistakes
- Turning snooping on without trusting the uplink. Every client then fails to get an address, because the real server's replies are dropped.
- Enabling it globally but not on the VLAN, so nothing is protected.
- Forgetting that the binding table is held in memory. On many platforms you should configure a database agent (`ip dhcp snooping database`) if you need the table to survive a reload, especially when DAI depends on it. Clients with static IP addresses are not in the table (Lesson 3).

### Key terms
- **DHCP snooping**: a switch feature that filters DHCP messages and records leases.
- **Trusted port**: a port allowed to send DHCP server messages.
- **Binding table**: the switch's list of MAC, IP, VLAN and port from DHCP leases.
- **Rogue DHCP server**: an unauthorised device answering DHCP requests.

## Lesson 3: Dynamic ARP inspection

ARP has no authentication. Any host can claim any IP address, which lets an attacker sit between a client and its gateway (ARP spoofing). Dynamic ARP Inspection (DAI) checks ARP packets against trusted records.

### Key ideas
- DAI intercepts ARP requests and replies on untrusted ports and checks that the IP-to-MAC pairing in each packet matches a valid record. The usual source is the **DHCP snooping binding table**. For hosts with static addresses you can use an **ARP access list** instead.
- A packet that does not match is dropped and logged.
- Like snooping, DAI uses **trusted** and **untrusted** ports. ARP packets on trusted ports are not inspected. Uplinks between switches are normally trusted; access ports are untrusted.
- DAI depends on snooping. Without a populated binding table, valid hosts are dropped, because the switch cannot confirm their pairing.
- Optional extra checks, set with `ip arp inspection validate`, compare the source MAC, destination MAC and IP address in the ARP packet with the Ethernet header.
- DAI can be rate-limited. A port that exceeds the limit (15 packets per second by default on untrusted interfaces on many Cisco platforms) is put in the err-disabled state, so check the limit before you enable it on a busy server port.

### In practice
- Enable DAI on the VLANs where snooping is already running:

```
SW1(config)# ip arp inspection vlan 10,20
SW1(config)# ip arp inspection validate src-mac dst-mac ip
SW1(config)# interface GigabitEthernet1/0/48
SW1(config-if)# ip arp inspection trust
```

- For a server with a static address, add an ARP ACL:

```
SW1(config)# arp access-list STATIC-HOSTS
SW1(config-arp-nac)# permit ip host 192.0.2.50 mac host 0050.7966.6800
SW1(config)# ip arp inspection filter STATIC-HOSTS vlan 10
```

- Check what DAI sees: `show ip arp inspection`, `show ip arp inspection vlan 10` and `show ip arp inspection statistics`.

### Common mistakes
- Enabling DAI before DHCP snooping has built its table, which drops legitimate ARP traffic.
- Forgetting static-address devices (printers, servers, routers), which are not in the binding table.
- Not trusting the inter-switch links.
- Leaving the default rate limit on a port that legitimately sends many ARP packets, such as a router or a scanner.

### Key terms
- **ARP spoofing**: sending false ARP replies to attach your MAC address to someone else's IP.
- **Dynamic ARP Inspection (DAI)**: a feature that validates ARP packets against trusted records.
- **ARP ACL**: a manual list of valid IP and MAC pairs used by DAI.

## Lesson 4: Storm control

A broadcast storm, whether from a loop or a faulty network card, can saturate links and CPUs. Storm control limits how much of a given kind of traffic a port will accept.

### Key ideas
- Storm control measures **broadcast, multicast and unknown unicast** traffic on a port against a **threshold**, given as a percentage of the port's bandwidth, in packets per second or in bits per second, depending on the platform.
- When the threshold is crossed in a measured interval, the switch **drops the excess** traffic for that type. Optionally it can **shut the port** (err-disable) or send an SNMP trap.
- It is a damage limiter, not a loop fix. A real loop is prevented by spanning tree (Module 19) and found by looking at the topology; storm control only stops the loop from taking the whole switch down.
- Set the threshold above your normal peak. Legitimate broadcast bursts (for example many hosts waking up after a power cut) should not trigger it.

### In practice
- A typical configuration on access ports:

```
SW1(config)# interface range GigabitEthernet1/0/1 - 24
SW1(config-if-range)# storm-control broadcast level 5.00
SW1(config-if-range)# storm-control multicast level 10.00
SW1(config-if-range)# storm-control action trap
SW1(config-if-range)# storm-control action shutdown
```

- Check it with `show storm-control` and look for the message `STORM_CONTROL` in the log. The available action keywords and level syntax differ between platforms, so confirm them with `?` on your switch.
- Measure your normal broadcast rate first, then set the level above it with room to spare.

### Common mistakes
- Setting a threshold so low that normal traffic is dropped, which shows up as strange, random application problems.
- Applying a tight multicast limit on a network that carries multicast video or other legitimate multicast.
- Treating a storm-control log message as the problem, when it is the sign of one. Find the loop or the faulty device.

### Key terms
- **Storm control**: a per-port limit on broadcast, multicast or unknown unicast traffic.
- **Broadcast storm**: broadcasts multiplying until they overwhelm the network.
- **Threshold**: the level at which storm control starts to act.

## Lesson 5: Secure unused ports

An empty wall socket connected to a live switch port is an open door. Securing unused ports is cheap, and it is the first thing an auditor checks.

### Key ideas
- Every port that is not in use should be **administratively shut down**, so a device plugged in gets no link at all.
- Put unused ports in an **unused VLAN** that has no Layer 3 interface and goes nowhere, and not in VLAN 1. This is a second layer of protection if someone re-enables a port.
- Turn off **dynamic trunking** with `switchport mode access` and `switchport nonegotiate` so that a host cannot negotiate a trunk with the switch (DTP, covered in Module 17).
- Set the **native VLAN** of trunks to an unused VLAN, and prune VLANs the trunk does not need.
- Disable unused services: for example, turn off CDP and LLDP on ports that face untrusted devices.
- Document the standard, then check it with a script or a configuration audit, because new ports and replaced switches drift from it.

### In practice
- A template for an unused range:

```
SW1(config)# vlan 999
SW1(config-vlan)# name UNUSED
SW1(config)# interface range GigabitEthernet1/0/13 - 24
SW1(config-if-range)# description UNUSED - shutdown
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 999
SW1(config-if-range)# switchport nonegotiate
SW1(config-if-range)# shutdown
```

- Check which ports are not connected with `show interfaces status` and look at the `notconnect` list. Compare it with what is actually patched.
- When a user needs a port, move it to its real VLAN, apply the standard access-port settings (port security, snooping and DAI inherit from VLAN or interface), then `no shutdown`.

### Common mistakes
- Shutting a port but leaving it in VLAN 1 with DTP enabled.
- Using VLAN 1 as the "unused" VLAN, when many control protocols still use it.
- Never reviewing: ports are patched during a project and never put back.
- Locking down the access layer but leaving the management interface open to the whole network.

### Key terms
- **Unused VLAN**: a dead-end VLAN for parked ports.
- **DTP**: Cisco's Dynamic Trunking Protocol, which can negotiate a trunk.
- **`switchport nonegotiate`**: stops the port sending DTP messages.
- **Hardening**: removing features, access and defaults you do not need.
