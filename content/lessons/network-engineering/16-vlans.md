# Module 16: VLANs

A switch with no configuration puts every port in one broadcast domain. That is fine for a small office, but it means Finance, staff laptops, printers and guest devices all share the same broadcasts and can all reach each other directly. A virtual LAN (VLAN) lets you split one physical switch into several separate logical switches. This module covers why VLANs exist, how to create them and assign access ports, how IP phones fit in with voice VLANs, the design habits that keep a VLAN network manageable, and how to verify that every port is where you think it is. One example runs through all five lessons: Harbour Street Dental, an invented clinic with Finance, front-desk and clinical staff, guest Wi-Fi and IP phones, all sharing a few switches.

## Lesson 1: Why VLANs exist

Harbour Street Dental has one 24-port switch on each floor, and every cable plugs into it. The finance manager's PC, the dentists' workstations, the reception printers, the waiting-room guest Wi-Fi and the phones all share it. The practice owner asks two questions: why can a visitor's phone see the finance manager's PC on the network, and why does the network feel slow on Monday mornings? Both have the same cause, and the same fix: VLANs. This lesson explains what a VLAN is, what problem it solves and what it does not. By the end you should be able to explain why a company splits one switch into several VLANs, and what a VLAN does and does not protect.

### The problem with one flat network

A switch with no configuration puts every port into the same **broadcast domain**: the set of devices that receive each other's broadcasts. Module 3 explained that a switch learns which MAC address lives on which port and sends ordinary frames only where they need to go. Broadcasts are different. A computer that asks "who has this IP address?" with an ARP broadcast sends the frame to every port, and every device reads it. A DHCP Discover is a broadcast too.

On a small network this is fine. As devices multiply, the broadcasts add up and every device wastes effort reading messages that are not for it. There is also a deeper issue than noise. In one broadcast domain, every device can reach every other device directly at Layer 2. A guest laptop can try to connect to the finance PC without anything in between to stop it.

Before VLANs, the answer was physical. You bought one switch for finance, another for guests and a third for staff, and ran separate cables. That works, but it is expensive, and it is rigid. If the finance manager moves to the other side of the building, you must run new cable to a different switch.

### What a VLAN does

A **VLAN**, or virtual LAN, does the same job in software. It divides one physical switch into several logical switches, each its own broadcast domain. The switch keeps track of which VLAN each port belongs to. When a host in the Finance VLAN broadcasts, the switch delivers it only to the other ports in the Finance VLAN, and never to a port in the Guest VLAN. For the devices, it looks as if they are on separate switches.

Each VLAN is identified by a **VLAN ID**, or VID. The IEEE 802.1Q standard stores the ID in a 12-bit field, so the values run from 0 to 4095, but 0 and 4095 are reserved. The usable range is **1 to 4094**. On Cisco switches, 1 to 1005 is called the normal range and 1006 to 4094 the extended range. VLAN 1 is the default, and the switch ships with every port in it.

This gives you three benefits. Broadcast domains get smaller, so there is less noise. Groups are separated, so Finance and guests cannot reach each other at Layer 2. And you gain flexibility: which VLAN a user is in depends on which port they plug into, not on which floor or switch it is on. Moving a person between VLANs is a configuration change, not a cabling job.

### VLANs and subnets

Each VLAN is normally its own **IP subnet**. At Harbour Street Dental, the Finance VLAN, number 10, might use `10.10.10.0/24`, and the Staff VLAN, number 20, `10.10.20.0/24`. The VLAN separates the devices at Layer 2, and the subnet gives them separate IP ranges to match. Keep the rule of one VLAN to one subnet: two VLANs sharing one subnet, or one VLAN spread over two subnets, produces confusing faults.

Because hosts in different VLANs are on different Layer 2 networks, they cannot communicate directly, even when they are plugged into the same switch. A PC in VLAN 10 that pings a PC in VLAN 20 sends its traffic to its default gateway, and a router or a Layer 3 switch has to carry it across. Module 18 covers that routing, which is called inter-VLAN routing. Until you set it up, the VLANs cannot talk at all, which is exactly the point.

### What a VLAN is not

It is tempting to think that putting guests in their own VLAN makes the network secure. It does not, on its own. A VLAN is a way to divide the network. The rules about what may cross between VLANs are firewall or access-list rules that you add where the VLANs are routed together. If you route the Guest VLAN to the Finance VLAN and add no rules, traffic flows freely. Module 21 covers securing the switches themselves. Think of the VLAN as the wall between rooms, and the access rules as the locked door.

A port that belongs to one VLAN is called an **access port**. A link that carries several VLANs at once, usually between two switches, is a **trunk**, which Module 17 covers. For now, think of every port as belonging to exactly one VLAN.

### In practice

Show the VLANs on a Cisco switch:

```text
Switch# show vlan brief
```

A new switch lists VLAN 1, named `default`, with all the ports in it, plus VLANs 1002 to 1005. Those four are legacy IDs from older technologies, reserved on Cisco switches and not deletable. Before you touch the switch, write down the plan: each group, its VLAN ID, name and subnet.

```text
VLAN 10  FINANCE  10.10.10.0/24
VLAN 20  STAFF    10.10.20.0/24
VLAN 30  GUEST    10.10.30.0/24
```

A written plan is what you will compare the switch against when something goes wrong.

### Common mistakes

- Believing that VLANs alone make a network secure. Without access rules where VLANs are routed together, traffic between them is usually allowed.
- Putting two VLANs in the same subnet, or one VLAN across two subnets. Keep one VLAN to one subnet.
- Expecting a host in VLAN 10 to ping a host in VLAN 20 with no router. They are on separate Layer 2 networks.
- Forgetting that the planning is the real work. Typing the commands takes minutes, and fixing a poor plan takes weeks.

### Key ideas

- A VLAN is a separate Layer 2 broadcast domain on a switch. A broadcast reaches only ports in the same VLAN.
- VLAN IDs run from 1 to 4094. Cisco calls 1 to 1005 the normal range and 1006 to 4094 the extended range.
- Each VLAN is normally its own IP subnet, and traffic between VLANs must go through a router or Layer 3 switch.
- VLANs give smaller broadcast domains, separation and flexibility. They are not a security control by themselves.
- An access port carries one VLAN. A trunk carries several (Module 17).

### Key terms

- **VLAN**: a logical Layer 2 broadcast domain on a switch.
- **VLAN ID (VID)**: the number, 1 to 4094, that identifies a VLAN.
- **802.1Q**: the IEEE standard for VLAN tagging on Ethernet.
- **Broadcast domain**: the set of devices that receive each other's broadcasts.

## Lesson 2: Create VLANs and assign access ports

The plan from Lesson 1 exists only on paper. The switch at Harbour Street Dental still has every port in VLAN 1, and the finance manager's PC can still be reached by everything. Making the plan real takes two jobs: define each VLAN on the switch, then put the right ports into it. This lesson shows both, explains what the device at the other end of the cable sees, and describes the ways the job goes wrong. By the end you should be able to create VLANs, assign ports, save the configuration and explain why a port ends up inactive.

### Creating a VLAN

On Cisco IOS, you create a VLAN in global configuration mode with the command `vlan` followed by the ID, and give it a name with `name`. Names are for humans: the switch does not need them to work, but a person who reads `FINANCE` in a list understands it and a person who reads `VLAN0010` has to look it up. Choose meaningful names and use them the same way on every switch.

A VLAN that has been created but has no ports is allowed. It exists in the switch's **VLAN database**, which is the list of VLANs the switch knows about. On Cisco switches that database has traditionally been stored in a file called `vlan.dat` in flash memory, separate from the startup configuration. On many newer platforms the `vlan` commands also appear in the running configuration. Either way, the habit is the same: after changing anything, save with `copy running-config startup-config`, otherwise a reload loses your work.

### Access ports and what the device sees

A port that belongs to one VLAN is an **access port**. The device plugged into it, such as a PC or a printer, sends and receives ordinary Ethernet frames and does not know that VLANs exist. The frames are **untagged**. The switch keeps track of the VLAN internally, so a frame that arrives on a port assigned to VLAN 10 is treated as belonging to VLAN 10, and is delivered only to other ports in VLAN 10. When it leaves toward a PC, the frame is again plain Ethernet.

Two commands define an access port. `switchport mode access` fixes the port as an access port. `switchport access vlan 10` assigns it. The first command matters more than it looks. A port left in its default dynamic mode may negotiate a trunk with whatever is plugged in, and a port that becomes a trunk by accident carries far more than you intended. Set the mode explicitly on every user port.

A port is in one VLAN at a time, and it appears in the output of `show vlan brief` under the VLAN it belongs to. A port that has not been assigned stays in VLAN 1.

### What happens when VLANs and ports disagree

Order matters. If you assign a port to a VLAN that does not exist, the result depends on the platform and software version. Cisco's Catalyst 9300 documentation says the switch creates the missing VLAN, but other switches may refuse the command or leave the port without a working VLAN. Do not rely on either. Create the VLAN first, then assign ports.

Deleting a VLAN needs care too. The command `no vlan 10` removes the VLAN from the database, but it does **not** move the ports that were in it. Those ports become **inactive**: they remember the old VLAN number, they appear in no VLAN's list of ports, and the devices on them are cut off. If you ever see a port whose users have no network and the port is not listed in `show vlan brief`, check whether its VLAN still exists. Recreating the VLAN brings the ports back at once.

### Doing it for the clinic

The plan is Finance in VLAN 10 on ports 1 and 2, Staff in VLAN 20 on ports 3 and 4. The steps in order are to define both VLANs, then to configure the ports in groups, then to save. When you configure several ports the same way, `interface range` saves typing and avoids typing errors. Port names depend on the model, so run `show interfaces status` first to see what yours are called.

After the commands, the two finance PCs are in one broadcast domain and the two staff PCs are in another. A finance PC still needs an IP address from the right subnet and a DHCP scope for it (Module 10), otherwise it will receive nothing or fall back to a `169.254` address. A VLAN is only one layer of the answer; the addressing has to follow.

### In practice

Create the VLANs and assign two ports to each:

```text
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

The `vlan` and `name` lines define the VLANs. Each `interface range` block applies the same settings to two ports. The last line saves the result. On Junos switches that use ELS software, the same idea uses a named VLAN and the `ethernet-switching` family:

```text
set vlans FINANCE vlan-id 10
set interfaces ge-0/0/1 unit 0 family ethernet-switching interface-mode access
set interfaces ge-0/0/1 unit 0 family ethernet-switching vlan members FINANCE
```

### Common mistakes

- Forgetting `switchport mode access`, leaving the port in dynamic mode where it may negotiate a trunk.
- Assigning a port to a VLAN and forgetting to give that VLAN an IP subnet or DHCP scope, so the device gets no address.
- Deleting a VLAN that still has ports in it and then wondering why those users have no network.
- Not saving, and losing the VLANs at the next reload.

### Key ideas

- You create a VLAN with `vlan <id>` and `name`, then assign ports with `switchport mode access` and `switchport access vlan <id>`.
- An access port carries one VLAN and untagged frames. The device on it does not know about VLANs.
- Setting the mode explicitly stops a port from negotiating a trunk.
- Create the VLAN before assigning ports. Deleting a VLAN leaves its ports inactive rather than moving them.
- Save with `copy running-config startup-config`. A VLAN also needs an IP subnet and DHCP scope to be useful.

### Key terms

- **Access port**: a switch port that carries one VLAN, untagged.
- **VLAN database**: the list of VLANs the switch knows about.
- **Inactive port**: a port assigned to a VLAN that does not exist.
- **`switchport mode access`**: the command that fixes a port as an access port.

## Lesson 3: Voice VLANs

At Harbour Street Dental, each reception desk has one wall socket and two devices: an IP phone and the receptionist's PC, which is plugged into the back of the phone. The phone and the PC should not share a VLAN, since phone traffic needs its own treatment, but there is only one cable to the switch. This lesson explains the arrangement that solves this, a **voice VLAN**, how the phone learns about it, and why it is worth the extra setup. By the end you should be able to configure a port for a phone and a PC, and check that both devices ended up where they should.

### One cable, two VLANs

The idea is to give one access port a second VLAN, used only for the phone. The port carries the data VLAN **untagged**, as an ordinary access port does, and the voice VLAN **tagged** with an 802.1Q tag. The tag is a small field added to the frame that carries the VLAN ID, so the switch can tell apart traffic that shares one cable. The PC does not know about VLANs and sends untagged frames, which the switch places in the data VLAN. The phone has a small built-in switch. It sends its own voice traffic tagged with the voice VLAN ID, and passes the PC's untagged traffic straight through.

Follow a call. The receptionist lifts the handset. The phone sends voice frames carrying the tag for VLAN 150, and the switch delivers them in VLAN 150 toward the call server. At the same moment the PC browses in VLAN 20, untagged. One cable and one port carry both, and neither device sees the other's traffic.

A port with a voice VLAN is still an access port. It is not a trunk, even though two VLANs pass over it. The switch limits it to the data VLAN and the voice VLAN.

### How the phone learns its VLAN

You do not configure the voice VLAN ID on each phone by hand. The switch tells the phone, using a discovery protocol. **CDP**, Cisco Discovery Protocol, is the Cisco-proprietary one. **LLDP-MED** is the standards-based option: LLDP is defined in IEEE 802.1AB, and the MED extensions add information for media endpoints such as phones. When the phone starts, it listens, learns the voice VLAN ID from the switch, and starts tagging its traffic. If you turn off CDP or LLDP on the port, the phone never learns the VLAN, which is the usual reason a phone powers on and then finds no call server.

Power is a separate matter. Most IP phones draw power from the switch over the Ethernet cable, using **Power over Ethernet**, standardised as IEEE 802.3af and 802.3at (Module 4). PoE has nothing to do with VLANs, so a phone can be powered and still be in the wrong VLAN.

### Why a separate voice VLAN is worth it

Separating voice from data pays off in three ways. Phones get their own subnet, such as `10.10.150.0/24`, so their addressing is easy to read and to filter. They get their own DHCP scope, often with an option that points the phone to its call server (Module 10, option 150 for Cisco phones). And voice can receive **quality of service**, or QoS: a set of rules that mark voice packets and give them priority, so that a call stays clear while someone downloads a large file. QoS only works if the switch can tell voice from data, and a separate VLAN makes that simple.

It also helps security and fault finding. A phone problem is a VLAN 150 problem, and a PC problem is a VLAN 20 problem, so you know where to look. It also means a receptionist who unplugs the PC from the back of the phone loses only the PC, and a phone that is moved to another desk brings its voice configuration with it, because the port, not the phone, defines the VLANs. A last practical point is that the arrangement needs no special hardware beyond a phone with a built-in switch port, which nearly every desk phone has, so it adds no cabling to the wall socket.

### Checking that it worked

After configuring the port, check the port and the learned addresses. The switchport output shows both VLANs on the port. The MAC address table should show two addresses on the port: the phone in the voice VLAN and the PC in the data VLAN. If you see only one, either the phone has not started tagging or the PC is not connected through it. Use `show vlan brief` to confirm that VLAN 150 exists, since the voice VLAN must be present and active for the phone to use it, but rely on the switchport output to see the voice VLAN on the port.

### In practice

Add a voice VLAN to a port that already has a data VLAN:

```text
Switch(config)# vlan 150
Switch(config-vlan)# name VOICE
Switch(config-vlan)# exit
Switch(config)# interface GigabitEthernet1/0/5
Switch(config-if)# switchport mode access
Switch(config-if)# switchport access vlan 20
Switch(config-if)# switchport voice vlan 150
```

The first lines create the voice VLAN, and the interface lines make the port an access port in VLAN 20, with phone traffic in VLAN 150. Check the result:

```text
Switch# show interfaces GigabitEthernet1/0/5 switchport
```

Look for `Access Mode VLAN: 20` and `Voice VLAN: 150`. Then confirm the phone registered by looking at the MAC addresses learned on the port:

```text
Switch# show mac address-table interface GigabitEthernet1/0/5
```

You should see two MAC addresses: the phone in VLAN 150 and the PC in VLAN 20.

### Common mistakes

- Forgetting to create the voice VLAN and its DHCP scope, so phones power up and find no call server.
- Using the same VLAN for phones and PCs, which removes the point of the separation and the QoS.
- Turning off CDP or LLDP on the port, so the phone never learns its VLAN.
- Treating a voice port as a trunk. It is an access port with an extra voice VLAN.

### Key ideas

- A voice VLAN is a second VLAN on an access port, used only for the phone. Voice is tagged, data is untagged.
- The phone's built-in switch tags its own traffic and passes the PC's traffic through unchanged.
- The switch tells the phone the voice VLAN ID through CDP or LLDP-MED, so nothing is set by hand on the phone.
- A separate voice VLAN allows its own subnet, DHCP scope and QoS so calls stay clear.
- `switchport voice vlan` adds the voice VLAN. Check it with `show interfaces ... switchport` and the MAC address table.

### Key terms

- **Voice VLAN**: a VLAN used for IP phone traffic on an access port.
- **LLDP-MED**: the standards-based protocol (IEEE 802.1AB with media extensions) that tells a phone which VLAN to use.
- **CDP**: Cisco Discovery Protocol, a Cisco-proprietary neighbour protocol that does the same job.
- **PoE**: power delivered to a device over the Ethernet cable.

## Lesson 4: VLAN design best practices

Two years after Harbour Street Dental set up its VLANs, a new technician opens the switch and finds VLAN 7, VLAN 13, VLAN 42 and VLAN 100, with names like `NEW` and `TEST2`. Nobody remembers what they are for. Half the ports are still in VLAN 1. A VLAN network built one port at a time becomes hard to understand, and an unclear network is slow to fix and easy to break. This lesson gives you the habits that keep it readable and safer. By the end you should be able to lay out a VLAN plan for a small office and explain the reason behind each choice.

### Keep user traffic out of VLAN 1

VLAN 1 is the default: every port starts in it, and it carries some of the switch's own control traffic. That makes it a poor home for users. If every port is in VLAN 1, you have not really segmented anything, and a device plugged into an unused socket joins the main network. Keep user devices in other VLANs and use a dedicated **management VLAN** for reaching the switches and access points. You cannot delete VLAN 1, but you can stop using it.

### One VLAN, one subnet, one purpose

Give each VLAN a clear job and a matching subnet. A tidy scheme makes the VLAN ID part of the address: VLAN 10 is `10.10.10.0/24`, and VLAN 20 is `10.10.20.0/24`. Someone who reads an IP address then knows which VLAN it belongs to, without a lookup. Name every VLAN and keep a document that matches the switch. `FINANCE` helps; `VLAN0010` does not. A document that disagrees with the switch is worse than none, so update it in the same change as the configuration.

Separate by function and risk, not by floor. The typical groups are users, servers, voice, printers and IoT devices (cameras, sensors, smart displays), management and guests. Guests and untrusted devices get their own VLAN with no route to the internal networks. Devices that cannot be kept up to date, such as printers and cameras, are better away from the machines that hold your data. Beware of the opposite problem: dozens of tiny VLANs that nobody can explain. Each VLAN should have a reason you can state in one sentence.

### Park what you are not using

Unused wall sockets are an easy way into a network, because anyone can plug a device into one. The habit is to place unused access ports in a **parking VLAN**: an unused VLAN with no gateway, no routing and no DHCP scope, and then shut the ports down. A device plugged into a parked port lands nowhere useful. When you need the port, you put it into the right VLAN and enable it, which is a deliberate act that someone can review.

### Native VLAN and trunks

Module 17 covers trunks in detail, but one rule belongs in a design. On a trunk, frames of one VLAN, the **native VLAN**, cross untagged. It is VLAN 1 by default. Both ends of a trunk must agree on it. Cisco warns that a mismatch can cause spanning-tree loops, and Cisco switches that see a different native VLAN on the neighbour through CDP log a native VLAN mismatch warning. A common design practice is to choose an unused VLAN as the native VLAN on every trunk, so that nothing real travels untagged. Write the choice into the plan next to the other VLANs, so the next technician does not assume the default and change one end by mistake.

### Documenting the design

A design is only useful if the next person can read it. Keep one table, like the plan under In practice below, that lists every VLAN with its ID, name, subnet and purpose, plus a note of which ports or trunks carry it. Review it when you add or remove anything. The first thing an experienced engineer does on arriving at an unfamiliar switch is compare the table with `show vlan brief`, and every difference is either a mistake or a change nobody wrote down. A short habit, writing the change in the table before typing it on the switch, saves hours of guessing later and turns a change that fails into a change you can roll back.

### Size and growth

A `/24`, with 254 usable hosts, is a common size for one VLAN. Larger broadcast domains bring back the noise that VLANs were meant to remove, and they make faults harder to isolate. When you add a VLAN, remember what else it needs: an IP subnet, a gateway on the router or Layer 3 switch, a DHCP scope, and firewall rules. A new VLAN without them is a VLAN that cannot be used or, worse, one that can reach more than it should.

Use the same VLAN numbers and meanings across sites if you manage more than one. If VLAN 30 is guests in one office and printers in another, anyone working across both will make mistakes sooner or later.

### In practice

Move unused ports to a parking VLAN and shut them down:

```text
Switch(config)# vlan 999
Switch(config-vlan)# name PARKING
Switch(config-vlan)# exit
Switch(config)# interface range GigabitEthernet1/0/20 - 24
Switch(config-if-range)# switchport mode access
Switch(config-if-range)# switchport access vlan 999
Switch(config-if-range)# shutdown
```

The first lines create the parking VLAN. The interface block places five spare ports in it and disables them. A simple plan for the clinic might look like this:

```text
VLAN   Name        Subnet            Purpose
10     FINANCE     10.10.10.0/24     Finance staff
20     STAFF       10.10.20.0/24     Other employees
30     GUEST       10.10.30.0/24     Visitor Wi-Fi and wired guests
99     MGMT        10.10.99.0/24     Switch and AP management
150    VOICE       10.10.150.0/24    IP phones
999    PARKING     (none)            Unused ports
```

### Common mistakes

- Leaving every port in VLAN 1 and calling the network done.
- Using the same VLAN IDs with different meanings at different sites, which confuses everyone who works across them.
- Creating dozens of tiny VLANs that nobody can explain.
- Forgetting that every new VLAN needs an IP subnet, a gateway, a DHCP scope and firewall rules.

### Key ideas

- Do not use VLAN 1 for users. Use a dedicated management VLAN.
- One VLAN, one subnet, one purpose, with the VLAN ID reflected in the subnet. Name every VLAN and keep documentation matching the switch.
- Separate by function and risk: users, servers, voice, printers and IoT, management, guests.
- Park unused ports in an unrouted VLAN and shut them down.
- Choose an unused native VLAN and make both ends of each trunk agree. Keep VLANs to a sensible size, such as a `/24`.

### Key terms

- **Management VLAN**: the VLAN used to reach switches and access points.
- **Native VLAN**: the VLAN carried untagged on an 802.1Q trunk.
- **Parking VLAN**: an unrouted VLAN where unused ports are placed.
- **Segmentation**: splitting a network into separate parts to limit what can reach what.

## Lesson 5: Verify VLAN membership

On Thursday the finance manager at Harbour Street Dental reports that the new accounting PC cannot reach the file server. The port light is green, the cable is fine, and yet nothing works. Most VLAN faults look like this: the port is up, but it is in the wrong VLAN. This lesson gives you a small set of commands, in an order that finds the fault fast, and tells you what each answer means. By the end you should be able to confirm which VLAN a port, and the device on it, is really in, and to tell a VLAN fault from an addressing fault.

### Start with the port

The quickest check of a single port is `show interfaces <port> switchport`. It shows the port's **administrative mode**, the mode you configured, and its **operational mode**, the mode it is actually working in. The two can differ, for example when a port set to dynamic negotiation becomes a trunk. It shows the access VLAN, the voice VLAN and the native VLAN, and it is the most reliable single check. For a correctly configured finance port you expect `static access` for both modes and `Access Mode VLAN: 10 (FINANCE)`.

If the access VLAN shown is not the one you intended, you have found the misassignment. If it names a VLAN that does not exist, the port is inactive, as Lesson 2 described. To see exactly what someone configured, `show running-config interface <port>` prints the commands.

### Then look at the whole switch

`show vlan brief` lists every VLAN with its name, status and the access ports in it. It is the overview for the whole switch: you see at a glance which VLANs exist and which ports are in each. Remember its limits. Trunk ports do not appear in it, because they belong to many VLANs, so a missing port does not mean a missing link. Ports that are shut down still appear under their VLAN, so a quick glance can also tell you whether a spare port has been parked as intended. And it is not the place to look for a port's voice VLAN: use the switchport output for that.

### Follow the device by its MAC address

The switch knows which devices it has heard from, and in which VLAN. `show mac address-table vlan 10` lists the MAC addresses learned in VLAN 10 and the port each came from (Module 3 explained MAC learning). If the finance PC's MAC address shows up in a different VLAN, the port is configured wrongly. If it does not appear anywhere, the switch has not heard from the PC, which points to the cable, the port state or a PC that is not sending. To find a device when you only know its MAC address, search for it with `show mac address-table address` followed by the address, and the output names the VLAN and the port.

### From Layer 2 to a working network

A port in the correct VLAN is necessary but not enough. The device also needs an IP address in that VLAN's subnet, a default gateway on the router or Layer 3 switch, and a route back. Check these from the device. A ping to another host in the same VLAN tests Layer 2. A ping to the default gateway tests the VLAN's Layer 3 edge. A ping beyond the gateway tests routing.

A wrong VLAN has a typical symptom: the device gets an address from the wrong DHCP scope, or none at all and a `169.254.0.0/16` address (Module 10). That is because the DHCP broadcast stays inside whichever VLAN the port is in. If the finance PC gets a `10.10.20.x` address, it is in the Staff VLAN. If you move a port to another VLAN, remember that the device may keep its old address until its lease is renewed, so renew it, or the device will keep using an address from the old subnet and look broken.

Work through the clinic's case in this order. The accounting PC's port shows `Access Mode VLAN: 1`, so someone never assigned it, and the PC has been sitting in the default VLAN with no route to the file server. One command to assign the port, a lease renewal on the PC, and the fault is gone. The method is the same for every report of a PC that cannot connect, and it takes about a minute once you have done it a few times.

Finally, test from the right place. A test from a device in a different VLAN may fail only because of routing or filtering, and it says little about Layer 2. Test from a device in the same VLAN first.

### In practice

Check which ports are in each VLAN:

```text
Switch# show vlan brief
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Gi1/0/6, Gi1/0/7, Gi1/0/8
10   FINANCE                          active    Gi1/0/1, Gi1/0/2
20   STAFF                            active    Gi1/0/3, Gi1/0/4
```

The exact layout and port names vary by model and software version. Check one port in detail:

```text
Switch# show interfaces GigabitEthernet1/0/1 switchport
```

Confirm `Administrative Mode: static access`, `Operational Mode: static access` and `Access Mode VLAN: 10 (FINANCE)`. Find where a device is by its MAC address:

```text
Switch# show mac address-table address aaaa.bbbb.cccc
```

From a Windows PC in the VLAN, confirm the address and the gateway, then ping the gateway:

```powershell
ipconfig
ping 10.10.10.1
```

If `ipconfig` shows the wrong subnet, check the port's VLAN first. If it shows the right subnet and the gateway ping fails, the problem is beyond Layer 2.

### Common mistakes

- Looking only at the cable light. A port can be up and in the wrong VLAN.
- Searching `show vlan brief` for a trunk port. Trunks do not appear there.
- Moving a port to another VLAN and not renewing the device's DHCP lease, so it keeps an address from the old subnet.
- Testing from a device on a different VLAN and assuming the failure is Layer 2.

### Key ideas

- `show interfaces <port> switchport` is the most reliable single-port check: modes, access VLAN, voice VLAN and native VLAN.
- `show vlan brief` lists VLANs and their access ports, but not trunk ports.
- `show mac address-table vlan <id>` shows which devices the switch learned in a VLAN and on which port.
- A working VLAN needs an address in the right subnet, a gateway and a route back. A wrong VLAN often shows as a wrong or `169.254` address.
- Test within the VLAN first, then the gateway, then beyond it.

### Key terms

- **Operational mode**: the mode the port is actually working in, which may differ from the configured mode.
- **MAC address table**: the table the switch uses to forward frames to ports, learned per VLAN.
- **Default gateway**: the router address a host uses to reach other subnets.
- **Misassignment**: a port placed in the wrong VLAN.
