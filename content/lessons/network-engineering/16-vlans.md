# Module 16: VLANs

A switch with no configuration puts every port in one broadcast domain. That is fine for a small office, but it means Finance, staff laptops, printers and guest devices all share the same broadcasts and can all reach each other directly. A virtual LAN (VLAN) lets you split one physical switch into several separate logical switches. This module covers why VLANs exist, how to create them and assign access ports, how IP phones fit in with voice VLANs, the design habits that keep a VLAN network manageable, and how to verify that every port is where you think it is.

## Lesson 1: Why VLANs exist

Before VLANs, separating two groups of users meant buying separate switches and running separate cables. VLANs do the same job in software.

### Key ideas
- A **VLAN** is a separate Layer 2 broadcast domain on a switch. A broadcast sent by a host in one VLAN is delivered only to ports in that same VLAN.
- Each VLAN has a **VLAN ID** (VID). IEEE 802.1Q uses a 12-bit field, so IDs run from 0 to 4095, but 0 and 4095 are reserved and the usable range is **1 to 4094**. On Cisco switches, 1 to 1005 is the "normal range" and 1006 to 4094 is the "extended range".
- Every VLAN is normally its own **IP subnet**. VLAN 10 might be `10.10.10.0/24` and VLAN 20 `10.10.20.0/24`. Hosts in different VLANs cannot talk at Layer 2, so traffic between them must go through a router or a Layer 3 switch. That routing is covered in Module 18 (Inter-VLAN Routing).
- VLANs give you three things:
  - **Smaller broadcast domains**: less broadcast noise, as covered in Module 3 (Ethernet and Switching Basics).
  - **Separation**: Finance and guests cannot reach each other unless you allow it at a router or firewall.
  - **Flexibility**: a user's VLAN depends on which port they plug into, not on which switch or floor they are on.
- VLAN separation is a way to divide the network, not a security control by itself. The rules that decide what may cross between VLANs are firewall or access-list rules you add later (Module 21 covers switch security).
- A port that carries one VLAN is an **access port**. A link that carries several VLANs between switches is a **trunk**, which is the subject of Module 17.

### In practice
- A switch ships with all ports in **VLAN 1**, the default VLAN. Show the VLANs on a Cisco switch:

```
Switch# show vlan brief
```

A new switch lists VLAN 1 (`default`) with all the ports, plus VLANs 1002 to 1005, which are legacy reserved IDs that cannot be deleted.

- Think of the plan before touching the switch. Write down each group, its VLAN ID, name and subnet:

```
VLAN 10  FINANCE  10.10.10.0/24
VLAN 20  STAFF    10.10.20.0/24
VLAN 30  GUEST    10.10.30.0/24
```

### Common mistakes
- Believing that VLANs alone make a network secure. Without access rules at the point where VLANs are routed together, traffic between them is usually allowed.
- Putting two VLANs in the same subnet, or one VLAN across two subnets. Keep one VLAN to one subnet.
- Expecting a host in VLAN 10 to ping a host in VLAN 20 with no router. They are on separate Layer 2 networks.

### Key terms
- **VLAN**: a logical Layer 2 broadcast domain on a switch.
- **VLAN ID (VID)**: the number, 1 to 4094, that identifies a VLAN.
- **802.1Q**: the IEEE standard for VLAN tagging on Ethernet.
- **Broadcast domain**: the set of devices that receive each other's broadcasts.

## Lesson 2: Create VLANs and assign access ports

Creating a VLAN is two jobs: define it on the switch, then put ports into it.

### Key ideas
- On Cisco IOS you create a VLAN in global configuration with `vlan <id>` and give it a name with `name`. Names are for people, so make them meaningful.
- An **access port** belongs to exactly one VLAN and sends and receives ordinary, **untagged** Ethernet frames. The device plugged in (a PC or printer) does not know about VLANs at all. The switch adds the VLAN identity internally.
- Two commands make an access port: `switchport mode access` and `switchport access vlan <id>`. Setting the mode explicitly stops the port from negotiating a trunk with whatever is plugged in.
- Each port is in one VLAN at a time. A port does not appear in `show vlan brief` for a VLAN until it is assigned.
- On Cisco switches the VLAN database is kept in `vlan.dat` in flash memory, separate from the startup configuration. On many newer platforms the `vlan` commands also appear in the running configuration. Either way, always save with `copy running-config startup-config`.
- If you assign a port to a VLAN that does not exist, behaviour depends on the platform and software version: some create the VLAN automatically, some leave the port without a working VLAN. Do not rely on either. Create the VLAN first.
- Deleting a VLAN with `no vlan <id>` does **not** move its ports. Those ports become inactive until you assign them to an existing VLAN.

### In practice
- Create the VLANs and assign two ports to each:

```
Switch# configure terminal
Switch(config)# vlan 10
Switch(config-vlan)# name FINANCE
Switch(config-vlan)# vlan 20
Switch(config-vlan)# name STAFF
Switch(config-vlan)# exit
Switch(config)# interface range GigabitEthernet1/0/1 - 2
Switch(config-if-range)# switchport mode access
Switch(config-if-range)# switchport access vlan 10
Switch(config-if-range)# exit
Switch(config)# interface range GigabitEthernet1/0/3 - 4
Switch(config-if-range)# switchport mode access
Switch(config-if-range)# switchport access vlan 20
Switch(config-if-range)# end
Switch# copy running-config startup-config
```

- Port names depend on the model. Run `show interfaces status` to see yours.
- The same idea on Junos (ELS software) uses a named VLAN and `ethernet-switching`:

```
set vlans FINANCE vlan-id 10
set interfaces ge-0/0/1 unit 0 family ethernet-switching interface-mode access
set interfaces ge-0/0/1 unit 0 family ethernet-switching vlan members FINANCE
```

### Common mistakes
- Forgetting `switchport mode access`, leaving the port in dynamic mode where it may negotiate a trunk.
- Assigning a port to a VLAN, then forgetting to give that VLAN an IP subnet or DHCP scope, so the device gets no address (see Module 10).
- Deleting a VLAN that still has ports in it and then wondering why those users have no network.
- Not saving, and losing the VLANs at the next reload.

### Key terms
- **Access port**: a switch port that carries one VLAN, untagged.
- **VLAN database**: the list of VLANs the switch knows about.
- **Inactive port**: a port assigned to a VLAN that does not exist.
- **`switchport mode access`**: the command that fixes a port as an access port.

## Lesson 3: Voice VLANs

An office desk often has one wall socket and two devices: an IP phone and a PC plugged into the back of the phone. The phone and the PC should not be in the same VLAN, but there is only one cable to the switch.

### Key ideas
- A **voice VLAN** is a second VLAN configured on an access port, used only for the phone. The port carries the data VLAN untagged and the voice VLAN **tagged** with 802.1Q.
- The phone has a small built-in switch. It tags its own voice traffic with the voice VLAN ID and passes the PC's traffic through untagged, so the PC stays in the data VLAN.
- The switch tells the phone which VLAN to use through **CDP** (Cisco) or **LLDP-MED** (the standards-based option). The phone learns the voice VLAN ID automatically, with no manual configuration on the phone.
- Separate voice and data VLANs let you treat voice differently: its own subnet, its own DHCP scope (often with an option that points the phone at its call server), and **quality of service** (QoS) so calls are not choppy when someone downloads a large file.
- A port with a voice VLAN is still an access port. It is not configured as a trunk, even though two VLANs pass over it.
- Power is a separate matter: most IP phones draw power from the switch with **Power over Ethernet** (PoE, IEEE 802.3af and 802.3at), which does not depend on VLANs (Module 4 covers PoE).

### In practice
- Add a voice VLAN to a port that already has a data VLAN:

```
Switch(config)# vlan 150
Switch(config-vlan)# name VOICE
Switch(config-vlan)# exit
Switch(config)# interface GigabitEthernet1/0/5
Switch(config-if)# switchport mode access
Switch(config-if)# switchport access vlan 20
Switch(config-if)# switchport voice vlan 150
```

- Check the result:

```
Switch# show interfaces GigabitEthernet1/0/5 switchport
```

Look for `Access Mode VLAN: 20` and `Voice VLAN: 150`. A port with a voice VLAN may not be listed under VLAN 150 in `show vlan brief`; the switchport output is the reliable place to look.
- Verify that the phone registered. Confirm its MAC address is learned in the voice VLAN:

```
Switch# show mac address-table interface GigabitEthernet1/0/5
```

You should see two MAC addresses: the phone in VLAN 150 and the PC in VLAN 20.

### Common mistakes
- Forgetting to create the voice VLAN and its DHCP scope, so phones power up and find no call server.
- Using the same VLAN for phones and PCs, which removes the point of the separation and the QoS.
- Turning off CDP or LLDP on the port, so the phone never learns its VLAN.
- Treating a voice port as a trunk. It is an access port with an extra voice VLAN.

### Key terms
- **Voice VLAN**: a VLAN used for IP phone traffic on an access port.
- **LLDP-MED**: the standards-based protocol (IEEE 802.1AB with media extensions) that tells a phone which VLAN to use.
- **CDP**: Cisco Discovery Protocol, a Cisco-proprietary neighbour protocol that does the same job.
- **PoE**: power delivered to a device over the Ethernet cable.

## Lesson 4: VLAN design best practices

A VLAN network that was added to one port at a time becomes hard to understand. A few habits keep it readable.

### Key ideas
- **Do not use VLAN 1 for users.** It is the default for every port and carries some switch control traffic. Keep user traffic in other VLANs and, for management, use a dedicated management VLAN.
- **One VLAN, one subnet, one purpose.** Plan an addressing scheme where the VLAN ID matches part of the subnet (VLAN 10 is `10.10.10.0/24`), so someone reading an address knows where it is.
- **Name every VLAN** and keep a document that matches the switch configuration. `FINANCE` helps; `VLAN0010` does not.
- **Separate by function and risk**, not by floor: users, servers, voice, printers and IoT devices, management and guests are the typical groups. Guests and untrusted devices get their own VLAN with no route to the internal networks.
- **Park unused ports.** Assign unused access ports to an unused "parking" VLAN that has no routing, and shut the ports down. That way a device plugged into a spare wall socket lands nowhere useful.
- The **native VLAN** is the VLAN whose frames cross a trunk untagged. It is 1 by default. Use a spare VLAN as the native VLAN and make both ends agree. A mismatch breaks traffic between the VLANs and Cisco switches log a `%CDP-4-NATIVE_VLAN_MISMATCH` message. Trunks are covered in Module 17.
- **Do not make VLANs too large.** A `/24` of 254 hosts is a common size for a VLAN. Larger broadcast domains bring back the problems VLANs were meant to solve.

### In practice
- Move unused ports to a parking VLAN and shut them down:

```
Switch(config)# vlan 999
Switch(config-vlan)# name PARKING
Switch(config-vlan)# exit
Switch(config)# interface range GigabitEthernet1/0/20 - 24
Switch(config-if-range)# switchport mode access
Switch(config-if-range)# switchport access vlan 999
Switch(config-if-range)# shutdown
```

- A simple plan for a small office might look like this:

```
VLAN   Name        Subnet            Purpose
10     FINANCE     10.10.10.0/24     Finance staff
20     STAFF       10.10.20.0/24     Other employees
30     GUEST       10.10.30.0/24     Visitor Wi-Fi and wired guests
99     MGMT        10.10.99.0/24     Switch and AP management
150    VOICE       10.10.150.0/24    IP phones
999    PARKING     (none)            Unused ports
```

### Common mistakes
- Leaving every port in VLAN 1 and calling the network "done".
- Using the same VLAN IDs with different meanings at different sites, which confuses everyone who works across them.
- Creating dozens of tiny VLANs that nobody can explain.
- Forgetting that every new VLAN needs an IP subnet, a gateway, a DHCP scope and firewall rules.

### Key terms
- **Management VLAN**: the VLAN used to reach switches and access points.
- **Native VLAN**: the VLAN carried untagged on an 802.1Q trunk.
- **Parking VLAN**: an unrouted VLAN where unused ports are placed.
- **Segmentation**: splitting a network into separate parts to limit what can reach what.

## Lesson 5: Verify VLAN membership

After any change, confirm that each port is in the VLAN you intended. Most VLAN faults are a port in the wrong VLAN.

### Key ideas
- `show vlan brief` lists each VLAN with its name, status and **access ports**. Ports that are trunks are not listed here.
- `show interfaces <port> switchport` shows the port's administrative mode, operational mode, access VLAN, voice VLAN and native VLAN. It is the most reliable single-port check.
- `show mac address-table vlan <id>` lists the MAC addresses the switch learned in that VLAN and the port each came from (Module 3 explained MAC learning). If the host's MAC is in the wrong VLAN, the port is configured wrongly.
- `show running-config interface <port>` shows exactly what was configured.
- A working VLAN also needs the end-to-end pieces: the device has an IP in the VLAN's subnet, a default gateway on the router or Layer 3 switch, and a route back. A ping inside the VLAN tests Layer 2. A ping to the gateway tests the VLAN's Layer 3 edge.
- A common symptom of a wrong VLAN is a device that gets an address from the wrong DHCP scope or none at all (see the `169.254.0.0/16` APIPA address in Module 10).

### In practice
- Check which ports are in each VLAN:

```
Switch# show vlan brief
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Gi1/0/6, Gi1/0/7, Gi1/0/8
10   FINANCE                          active    Gi1/0/1, Gi1/0/2
20   STAFF                            active    Gi1/0/3, Gi1/0/4
```

The exact layout and port names vary by model and software version.

- Check one port in detail:

```
Switch# show interfaces GigabitEthernet1/0/1 switchport
```

Confirm `Administrative Mode: static access`, `Operational Mode: static access` and `Access Mode VLAN: 10 (FINANCE)`.

- Find where a device is by its MAC address:

```
Switch# show mac address-table address aaaa.bbbb.cccc
```

- From a Windows PC in the VLAN, confirm the address and the gateway:

```powershell
ipconfig
ping 10.10.10.1
```

### Common mistakes
- Looking only at the cable light. A port can be up and in the wrong VLAN.
- Searching `show vlan brief` for a trunk port. Trunks do not appear there.
- Moving a port to another VLAN and not renewing the device's DHCP lease, so it keeps an address from the old subnet.
- Testing from a device on a different VLAN and assuming the failure is Layer 2.

### Key terms
- **Operational mode**: the mode the port is actually working in, which may differ from the configured mode.
- **MAC address table**: the table the switch uses to forward frames to ports, learned per VLAN.
- **Default gateway**: the router address a host uses to reach other subnets.
- **Misassignment**: a port placed in the wrong VLAN.
