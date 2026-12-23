# Module 3: Ethernet and Switching Basics

Almost every wired network runs on Ethernet, and switches are the devices you will configure and troubleshoot most. This module explains Ethernet frames and MAC addresses, how switches learn where devices are, broadcasts, ARP and the speed and duplex settings behind many "slow network" tickets. The running example is a small office: a switch connects Priya's laptop, a file server and a printer, and the switch is cabled to the office router.

## Lesson 1: Ethernet frames and MAC addresses

Imagine Priya's laptop wants to send a file to the server on the same desk-side switch. The cable carries nothing but electrical or light signals, so something has to say where the data starts, who it is for and who sent it. Ethernet is the standard that solves this for wired local networks, and it does it with two ideas: every network card has an address, and every piece of data travels inside a labelled envelope called a frame. By the end of this lesson you should be able to read a MAC address, name the parts of a frame and explain why MAC addresses stop mattering once traffic leaves the local network.

### What a MAC address is

Every Ethernet network card, wired or wireless, has a **MAC address** (media access control address). It is 48 bits long, which is 6 bytes, and people write it as twelve hexadecimal digits grouped in pairs. Hexadecimal uses the digits 0 to 9 and the letters a to f, so one pair describes one byte. Priya's laptop might have the address `00-15-5D-0A-14-2C`. Windows writes it with hyphens, Linux and most network gear use colons (`00:15:5d:0a:14:2c`), and Cisco devices group it in threes with dots (`0015.5d0a.142c`). All three spellings are the same address.

The address is split in half. The first three bytes are the **OUI** (organizationally unique identifier), a number the IEEE hands to a manufacturer. In our example `00:15:5d` belongs to Microsoft, which tells you the laptop is probably a Hyper-V virtual machine. The last three bytes are chosen by the manufacturer so that no two cards it builds share an address. Looking up an OUI in a public registry is a quick way to guess what an unknown device on your network is.

Two bits in the first byte have special meanings. If the lowest bit of the first byte is 1, the address is a group address (multicast or broadcast) and never belongs to a single card. If the second-lowest bit is 1, the address is **locally administered**, meaning software set it rather than the manufacturer. Phones and laptops now do this on purpose: they invent a random MAC address for each Wi-Fi network so they cannot be tracked. A virtual machine does the same thing with an address assigned by the hypervisor.

### What a frame contains

Data on Ethernet is sent in chunks called **frames**. Follow the fields in the diagram from left to right; the order is the order the bits travel on the wire.

{{visual:ethernet-frame}}

The frame starts with the **destination MAC address**, six bytes saying who should receive it. Putting the destination first is deliberate: a device can read the first few bytes and decide at once whether the frame is meant for it. Next comes the **source MAC address**, six bytes saying who sent it, so the receiver knows where to reply and a switch can learn where the sender is (the next lesson uses this). Then comes the **EtherType**, two bytes naming the protocol carried inside. The value `0x0800` means IPv4, `0x86DD` means IPv6 and `0x0806` means ARP, which you will meet in lesson 4.

After that comes the **payload**, the data being carried, usually an IP packet. The payload is between 46 and 1,500 bytes. If a program has less than 46 bytes to send, the card pads the frame so that every frame reaches the 64-byte minimum that Ethernet needs; if it has more than 1,500 bytes, the data is split across several frames. The last field is the **FCS** (frame check sequence), four bytes holding a checksum the sender computes from the rest of the frame. The receiver recomputes it. If the answers differ, the frame was damaged on the way, so the receiver silently discards it. Higher layers, such as TCP, notice the missing data and ask for it again. Counters of discarded frames show up as "CRC errors" on a switch, which is why they are the first thing to check on a flaky cable.

### Unicast, broadcast and why MAC addresses stay local

Most frames are **unicast**: one sender, one receiver, with the receiver's MAC address as destination. Sometimes a device needs to reach everyone on the local network at once, for example when it is looking for a neighbor it has never spoken to. For that, it uses the **broadcast address** `FF:FF:FF:FF:FF:FF`, which has every bit set to 1. Every device that receives such a frame must read it.

MAC addresses only work on one local link. Suppose Priya opens a website: her laptop does not put the web server's MAC address in the frame, because it does not know it and could not reach it directly. Instead the destination MAC is the office router's address. The router removes the frame, reads the IP packet inside, and builds a brand new frame for the next link with new source and destination MAC addresses. Frames are rewritten at every router; the IP addresses stay the same all the way. The consequence for troubleshooting is simple: a MAC address tells you who is on this segment, and an IP address tells you where a packet is ultimately going.

### In practice

Priya reports that her laptop cannot reach the file server, and you need to find her laptop on the switch. First get its MAC address. On Windows, run `getmac` for a list of adapters or `ipconfig /all` and read the line named "Physical Address". On Linux, `ip link` prints the address after the word `link/ether`. Then ask the switch where it has seen that address:

```
switch# show mac address-table address 0015.5d0a.142c
 Vlan    Mac Address       Type        Ports
 ----    -----------       --------    -----
   10    0015.5d0a.142c    DYNAMIC     Gi1/0/7
```

The output says the laptop is reachable through port `Gi1/0/7` on VLAN 10, so you know which wall socket or patch panel position to check. If the address is missing, the switch has not heard from the laptop, which points at the cable, the port or the laptop itself.

### Common mistakes

- Treating a MAC address as a security control. Anyone can change the MAC address their card presents, so an allow-list of MAC addresses only stops accidents, not attackers.
- Forgetting that virtual machines and phones may use virtual or randomized MAC addresses. An unexpected "new device" with the locally administered bit set may be a known phone, not an intruder.
- Searching for a remote server's MAC address on your own network. Frames to remote servers use the router's MAC, so the server's address never appears here.

### Key ideas

- A MAC address is a 48-bit address burned into or assigned to a network card, written as six pairs of hex digits.
- The first three bytes (the OUI) identify the manufacturer; the rest identify the card.
- A frame carries destination MAC, source MAC, EtherType, a payload of 46 to 1,500 bytes and an FCS that detects damage.
- The broadcast address `FF:FF:FF:FF:FF:FF` reaches every device on the local network.
- MAC addresses are used only on one link; routers build a new frame for each link.

### Key terms

- **Ethernet**: the standard for wired local networks.
- **MAC address**: a 48-bit link-layer address.
- **OUI**: the manufacturer's part of a MAC address.
- **Frame**: the unit of data sent on an Ethernet link.
- **EtherType**: the field naming the protocol inside the frame.
- **FCS**: the checksum at the end of a frame that detects damage.
- **Broadcast**: a frame addressed to every device on the local network.

## Lesson 2: How a switch learns and forwards

A switch is the device that makes a wired office network practical: Priya's laptop, the file server and the printer all plug into it, and it passes frames between them. This lesson explains how it knows which port leads to which device, with nobody typing that information in. After it, you should be able to describe learning, forwarding and flooding, read a MAC address table and recognise symptoms that point to a loop.

### The problem a switch solves

The older device was the **hub**. A hub repeated every incoming signal out of every other port. That works, but every device sees every conversation, and two devices talking at the same time corrupt each other. A switch fixes both problems by sending each frame only toward the device it is meant for. To do that it needs to know which MAC address is reachable through which port, and rather than relying on an administrator, it works this out by watching traffic.

### The MAC address table

The switch keeps a **MAC address table** (also called the CAM table, after the fast memory it is stored in). Each row has a MAC address, a VLAN, and a port. When the switch is first powered on, the table is empty. Everything it learns comes from the frames it sees, and the table is built from the source address field you read about in lesson 1.

Take our office. The laptop is on port 1, the server on port 2 and the printer on port 3. Priya's laptop sends the first frame to the server's MAC address. It arrives on port 1, so the switch records "laptop MAC is on port 1". This is **learning**: the switch always looks at the **source** address and the port the frame came in on, and stores or refreshes that pair.

### Forwarding and flooding

Next the switch looks at the **destination** address and searches the table. There are three outcomes.

If the destination is in the table and on a different port, the switch performs **forwarding**: it sends the frame out of that one port only. The printer never sees it. If the destination is on the same port the frame arrived on, the switch drops the frame, because the receiver already heard it on that segment. If the destination is not in the table, which is true for the server's MAC address right now, the switch cannot know where it is, so it **floods** the frame: it sends a copy out of every port except the one it arrived on. Broadcasts and multicasts are flooded in the same way.

Flooding sounds wasteful, but it solves itself. The server receives the frame and replies. The reply arrives on port 2, with the server's MAC as source, and the switch learns "server MAC is on port 2". From then on, every frame between laptop and server travels only through ports 1 and 2.

{{visual:switch-mac-learning}}

Follow the diagram step by step: watch the table gain a row after each first frame, and notice that the first frame to an unknown destination is the only one that goes everywhere.

### Aging

Devices move. If someone unplugs the printer and plugs it into a different switch, the old table row would send frames into a dead port. To prevent that, every row has a timer which restarts each time the switch sees a frame from that address. If the timer runs out, the row is deleted. This is **aging**, and the usual default is 300 seconds on Cisco switches, which an administrator can change. A deleted row is not a problem; the next frame from the device is simply learned again. The table also has a finite size, so aging keeps it from filling up with devices that have left.

Switches make all of these decisions in dedicated hardware and forward most frames without changing them, so a modern switch can forward at the full speed of every port at once. That speed is the reason switches replaced hubs.

### Reading the table when something is wrong

The table tells you where the switch thinks a device is, which is exactly what you need to check cabling. A device whose address appears on an **uplink** port, the port that connects to another switch, is connected somewhere further down the line, not directly to this switch. A device that never appears has not sent a frame since its row aged out, or its link is down. A single MAC address that keeps moving between two ports, so the switch relearns it every few seconds, usually means a switching loop or two devices with the same address. Most switches log a message about this ("MAC flapping").

### In practice

To see everything the switch has learned, run `show mac address-table`. To look at one device, add its address: `show mac address-table address 0015.5d0a.142c`. The table you saw in lesson 1 might look like this on our office switch:

```
switch# show mac address-table
 Vlan    Mac Address       Type        Ports
   10    0015.5d0a.142c    DYNAMIC     Gi1/0/1
   10    0015.5d0a.2001    DYNAMIC     Gi1/0/2
   10    7c2f.80aa.1b40    DYNAMIC     Gi1/0/24
```

`DYNAMIC` means the row was learned and will age out. The row on `Gi1/0/24` is the only one reaching the router, so every frame destined for another network leaves through that port.

### Common mistakes

- Expecting a newly connected device to be in the table before it sends anything. Until it transmits, the switch has not learned it, and the first frames towards it are flooded.
- Ignoring a MAC address that keeps jumping between two ports. It often means a loop or a duplicate address, and a loop can take the whole network down.
- Assuming a switch encrypts or hides traffic. Flooded frames, broadcasts and frames to unknown destinations are seen by every port.

### Key ideas

- A switch learns by reading the source MAC address and the arrival port of every frame.
- It forwards by looking up the destination MAC; known destinations get the frame on one port only.
- Unknown unicast, broadcast and multicast frames are flooded out of every port except the one they arrived on.
- Entries age out (commonly after 300 seconds) so the table follows devices that move.
- The table is the main tool for finding which port a device is on.

### Key terms

- **Switch**: a device that forwards frames between ports using a MAC address table.
- **MAC address table**: the switch's record of MAC-to-port mappings.
- **Learning**: recording the source MAC address and arrival port of a frame.
- **Flooding**: sending a frame out of all ports except the one it arrived on.
- **Aging time**: how long an unused entry stays in the table.
- **Uplink**: a port that connects to another switch or router.

## Lesson 3: Collision and broadcast domains

As a network grows from a handful of devices to hundreds, two questions decide whether it stays pleasant to use: how many devices can disturb each other's transmissions, and how many devices must listen to each other's announcements. The terms **collision domain** and **broadcast domain** answer those questions. After this lesson you should be able to count both on a diagram, explain why routers and VLANs divide a network and recognise a broadcast storm.

### Collision domains: who can interfere with whom

On the oldest Ethernet networks, all devices shared one cable, and later one hub. Only one device could transmit at a time. If two transmitted together, their signals overlapped and both frames were destroyed, which is a **collision**. Ethernet handled this with a rule called CSMA/CD (carrier sense multiple access with collision detection): a device listens first, sends if the wire is quiet, and if it detects a collision it stops, waits a random short time and tries again. The group of devices whose transmissions could collide is a **collision domain**.

A hub repeats everything to every port, so all its ports share one collision domain. The busier it gets, the more collisions occur, and the slower everyone becomes. A switch ends this. Each switch port is its own collision domain, because the switch handles the traffic of each port separately instead of repeating it everywhere. Add full duplex, where a device sends and receives on separate wire pairs at the same time (lesson 5), and nothing can collide at all. On a modern switched network, collisions are therefore a sign of a fault, not normal behavior.

### Broadcast domains: who must listen to whom

A broadcast is a frame addressed to `FF:FF:FF:FF:FF:FF`, and every device that receives it must process it. The set of devices that receive each other's broadcasts is a **broadcast domain**. A switch does nothing to shrink it: it floods broadcasts out of all ports, so one switch, or several switches cabled together, form a single broadcast domain by default.

Count the domains in a simple building. One switch connects 40 office computers and a router. All 40 computers and the router's inside port are in one broadcast domain, and a broadcast from any of them reaches all the others. A router, however, does not forward broadcasts. A router connects separate networks, and a broadcast is a message for the local network only. So each router interface sits at the edge of a broadcast domain. If the building had a second floor behind another router interface, it would be a second broadcast domain, with its own broadcasts.

{{visual:broadcast-domains}}

In the diagram, look for the boundaries. Every switch port is the edge of a collision domain, while only the router ports mark the edge of a broadcast domain. The last piece, the **VLAN**, can move that boundary without new cables: it lets you tell one switch to behave as several separate switches, each with its own broadcast domain. Module 16 teaches VLANs in detail; for now, read a VLAN as "a broadcast domain defined by configuration".

### Why large broadcast domains cause trouble

Broadcasts are not rare. A computer broadcasts to find neighbors (ARP, lesson 4), to find a DHCP server when it joins the network, and, depending on the operating system and software, to announce itself or look for printers and shared services. Each broadcast interrupts every device in the domain, even those that do not care about it, because the network card cannot know that until it passes the frame to the processor. In a domain of 40 devices this is invisible. In a flat network of several hundred devices, broadcasts can use noticeable bandwidth and processor time, especially on weak devices such as printers and cameras.

Size is also about blast radius. When something misbehaves, all devices in the domain feel it. The worst case is a **broadcast storm**. If two switches are cabled together twice, creating a loop, a broadcast flooded out of one cable arrives back through the other and is flooded again, and again, with nothing in the frame to make it stop (unlike an IP packet, an Ethernet frame has no time-to-live). The copies multiply until they fill every link and the switches' processors, and the whole domain stops working. Protocols such as Spanning Tree, taught later, exist to prevent this; for now, remember that a loop plus a broadcast equals an outage.

### How you divide a network

You split a large broadcast domain by putting a router, or a layer 3 switch, between the halves, which gives each half its own subnet. In practice you usually do it with VLANs: one for staff computers, one for servers, one for printers and cameras, one for guests. That also lets you apply different security rules between them, since traffic between VLANs must pass through a router where it can be filtered. The cost is a little more planning: each VLAN needs its own subnet, and the router must be configured to connect them.

### In practice

A ticket says the whole second floor is slow every morning around 9:00, and every device has a link light. On the floor switch, the interface counters show broadcast packets climbing. On Cisco gear, `show interfaces Gi1/0/5` lists "input" counters including broadcasts, and a port whose broadcast count is a large share of its traffic is worth a look. The fix is rarely a bigger switch. It is finding the noisy device or the loop, and, when the flat network is simply too big, moving groups of devices into VLANs and subnets.

If the entire domain drops at once, every switch port lights up with traffic, and the CPU of the switches is high, suspect a loop. Unplug the most recently added cable first.

### Common mistakes

- Thinking switches stop broadcasts. They forward them to every port in the VLAN. Only routers (and VLAN boundaries) stop them.
- Building one giant subnet for a whole building "because it's simpler". It works until the first loop or noisy device, and then every user is affected.
- Counting collision domains on a modern switched network and finding collisions. If you see collisions on a switch port, suspect a duplex mismatch (lesson 5).

### Key ideas

- A collision domain is the group of devices whose transmissions can collide; every switch port is its own, and full duplex removes collisions entirely.
- A broadcast domain is the group that receives each other's broadcasts; a switch does not divide it, a router or a VLAN boundary does.
- Every device must process every broadcast, so large flat networks waste bandwidth and processor time.
- A loop makes broadcasts circulate forever, producing a broadcast storm that takes the domain down.
- Divide big networks into VLANs and subnets to limit noise and the effect of faults.

### Key terms

- **Collision domain**: the set of devices whose simultaneous transmissions can collide.
- **Broadcast domain**: the set of devices that receive each other's broadcasts.
- **Hub**: a device that repeats every signal to all ports.
- **VLAN**: a broadcast domain created by switch configuration.
- **Broadcast storm**: broadcasts multiplying out of control, usually because of a loop.

## Lesson 4: ARP: finding a MAC from an IP

People and applications use IP addresses, such as `10.0.10.20`. But an Ethernet frame has no field for an IP address; it needs the MAC address of the next device. Somebody has to translate. On IPv4 networks that job belongs to the **Address Resolution Protocol (ARP)**. After this lesson you should be able to describe the ARP exchange, explain what a host does when the destination is on a different network, read an ARP cache and use it to find common faults.

### The problem

Priya's laptop has the address `10.0.10.57`, and the file server is `10.0.10.20`. Both are on the same subnet, which is a group of addresses that share the same network part (Module 5 teaches this fully). The laptop's software asks the network layer to deliver data to `10.0.10.20`. The network layer hands the data to Ethernet, and Ethernet needs a destination MAC address. The laptop does not have one. It cannot guess, because a MAC address has no relationship to an IP address.

### The ARP exchange

The laptop solves this by asking everyone. It sends an **ARP request** as a broadcast frame, with `FF:FF:FF:FF:FF:FF` as destination, whose contents mean: "Who has 10.0.10.20? Tell 10.0.10.57." The EtherType is `0x0806`, the code for ARP. The switch floods the broadcast out of every port, so every device in the broadcast domain receives it.

Almost every device ignores it, because the question names an address that is not theirs. The server, whose address it is, answers. Because it learned the laptop's MAC address from the request, it sends an **ARP reply** straight back as a unicast frame: "10.0.10.20 is at 00:15:5d:0a:20:01." The laptop stores the answer, then sends the real data, now with the correct destination MAC address.

{{visual:arp-exchange}}

Follow the two arrows in the diagram: the first goes to everyone, and the second only returns to the asker. This ties back to lesson 2: the broadcast request taught the switch where the laptop is, and the reply taught it where the server is.

### The ARP cache

Asking everyone each time would be wasteful, so each host keeps an **ARP cache**, a short-term table of IP-to-MAC pairs it has learned. Entries expire after a while; the lifetime varies by operating system and is typically seconds to minutes. When the entry is gone, the host asks again. The table is also why a replaced device can seem to "fail" for a while: other hosts still hold the old MAC address for that IP until their entry expires or is cleared.

### Destinations on other networks

ARP only works on the local network, because the broadcast does not cross a router. So what happens when the laptop wants to reach `203.0.113.10`, a web server far away? The laptop compares the destination with its own subnet, sees that it is outside, and decides to use its **default gateway**, the router's address, say `10.0.10.1`. It ARPs for the gateway's MAC address (not the web server's), then sends the frame to the router. The IP packet still carries the server's IP address. This is why the ARP cache on a workstation shows only local neighbors and the gateway. The same happens in reverse: when the server replies to the laptop, the reply also needs a MAC address, and the server already has the laptop's from the request, so the second exchange needs no new broadcast.

### Gratuitous ARP and ARP spoofing

Sometimes a device announces its own address without being asked: a **gratuitous ARP**, a request or reply whose sender and target are the same address. Devices send one when they start up, to check that nobody else has their address, and when they take over an address, such as the standby router in a failover pair, so other devices update their caches right away.

ARP has a weakness: it has no authentication. Any host can send a reply, and hosts generally accept it. In **ARP spoofing** (or ARP poisoning), an attacker on the local network sends replies claiming that the gateway's IP address belongs to the attacker's MAC address, and the victims' traffic starts flowing through the attacker. For defenders, the lesson is to recognize it: the same IP address suddenly maps to a new MAC address, or the gateway's MAC address changes on many hosts at once. Managed switches can help defend against it with a feature called Dynamic ARP Inspection, which checks ARP messages against trusted bindings.

### In practice

View the ARP cache on Windows or Linux with `arp -a`, or in PowerShell with `Get-NetNeighbor`. Linux also has `ip neigh`. On a switch or router, `show ip arp` lists them:

```
C:\> arp -a
Interface: 10.0.10.57 --- 0x5
  Internet Address      Physical Address      Type
  10.0.10.1             00-1b-54-7c-aa-01     dynamic
  10.0.10.20            00-15-5d-0a-20-01     dynamic
```

If the laptop cannot reach anything outside the subnet and the gateway's entry is missing or shows "incomplete" (Linux's wording for a request nobody answered), the gateway never replied. That points to a layer 2 problem: the wrong VLAN, a bad cable or the gateway being down. After a device is replaced and its neighbors still use the old address, clear the stale entries: `arp -d *` in an administrator Command Prompt on Windows, or `ip neigh flush all` on Linux.

Duplicate IP addresses show up here too. If two different MAC addresses answer for the same IP, the cache keeps changing, and Windows may report an address conflict.

### Common mistakes

- Looking for a remote server's MAC address in the ARP cache. You will only find the gateway's.
- Missing a duplicate IP address. Two MAC addresses answering for one IP is the classic sign, with symptoms that come and go.
- Assuming ARP is encrypted or checked. It is not, so on untrusted networks treat unexpected changes in it as a warning.

### Key ideas

- ARP turns an IPv4 address on the local network into a MAC address.
- The request is a broadcast; the reply is a unicast from the owner.
- Answers are kept briefly in the ARP cache.
- For another network, a host ARPs for its default gateway and sends the packet there.
- Gratuitous ARP announces an address; ARP spoofing abuses the lack of authentication.

### Key terms

- **ARP**: maps IPv4 addresses to MAC addresses on a local network.
- **ARP cache**: recent IP-to-MAC mappings.
- **Default gateway**: the router a host uses for destinations outside its subnet.
- **Gratuitous ARP**: an unsolicited ARP announcement of an address.
- **ARP spoofing**: forging ARP replies to redirect traffic.

## Lesson 5: Duplex, speed and autonegotiation

A user says the network is "up but crawling": the link light is on, pings work, yet copying a file takes ten times as long as it should. Among the usual causes is a disagreement between the two ends of one cable about speed or duplex. This lesson explains what those two settings are, how the ends normally agree on them, and how a mismatch produces its distinctive error pattern. After it, you should be able to read the settings on a host and a switch port and recognise a mismatch from the counters.

### Speed and duplex

Every Ethernet link runs at one **speed**, such as 10 Mbps, 100 Mbps, 1 Gbps, 10 Gbps and up. The two ends must use the same one, or no signal is understood. The second setting is **duplex**, which says whether the link can carry traffic in both directions at once.

In **full duplex**, each end can send and receive at the same time, because twisted-pair cable uses separate wires for each direction. Every modern switched link works this way, and there are no collisions. In **half duplex**, the two ends take turns on a shared path, and a device that starts sending while the other end is sending causes a collision (lesson 3). Half duplex is left over from hubs and old equipment.

Our office has Priya's laptop connected to a switch port. Both ends must settle on, say, 1 Gbps and full duplex.

### How the ends agree: autonegotiation

Instead of asking an administrator to configure both ends, Ethernet defines **autonegotiation**. When a cable is connected, each end sends a burst of short pulses that lists what it can do: speeds and duplex modes, in an agreed order of preference. Each end compares its list with the other's and both pick the best option they have in common, for example 1 Gbps full duplex. This takes a moment, which is why a port can take a second or two to come up after you plug in a cable.

For gigabit over copper (1000BASE-T), autonegotiation is mandatory, so you should leave it on. For older 10/100 ports, administrators sometimes switched it off and typed the speed and duplex on each side. That is allowed, but it carries a trap, described next.

### What a duplex mismatch looks like

A **duplex mismatch** means one end is full duplex and the other is half duplex. The link does not go down. Both ends agree on the speed, so the link light is on and small tests such as ping work, which is why the problem hides so well.

The trouble starts under load. The full-duplex end sends whenever it likes, without listening first. The half-duplex end expects to wait for quiet and to detect collisions. When both send, the half-duplex end sees a collision, often after it has already sent most of its frame (a **late collision**), and stops. The full-duplex end, which does not wait for quiet, sends over the top of what the other end is sending, and the half-duplex end ends up with damaged frames that fail the error check (FCS and alignment errors), while the full-duplex end receives frames cut short, which it counts as runts (frames that are too short). Dropped frames force TCP to resend, and TCP slows down every time it loses data, so throughput collapses to a small fraction of what the link should deliver.

### How a mismatch happens

The usual cause is a configuration mistake: one end is set by hand to, say, 100 Mbps full duplex, and the other end is left on automatic. An end on automatic that hears no negotiation pulses can still detect the speed from the signal (called parallel detection), but it cannot detect the duplex, so it assumes half duplex. Now one end is full and the other is half. Cisco's guidance is that both sides of a link should have autonegotiation on, or both should have it off; the mistake is mixing the two.

A different problem looks similar but is not a mismatch: a link negotiates at 100 Mbps when it should have reached 1 Gbps. Gigabit over copper uses all four wire pairs, and Fast Ethernet uses only two. A cable with a damaged conductor, a poor connector or a wall socket wired incorrectly may carry 100 Mbps and still fail at 1 Gbps. The ends honestly agree on the highest speed that works, so look at the cable before the computer.

### Reading the evidence

Check both ends, because the symptoms differ on each side, and the diagram shows why.

{{visual:duplex-mismatch}}

Follow the two ends in the diagram and notice that each one blames the other: one sees collisions and the other sees damaged frames. Cisco's troubleshooting guidance describes it this way: the half-duplex side reports late collisions and a rising count of FCS and alignment errors, and the full-duplex side reports runts. Seeing late collisions and FCS errors on one port and runts on its neighbor is a strong sign of a mismatch. Error counters that keep rising are the point: a few old errors are history, and rising ones are the fault. Note the counter values, generate some load such as a large file copy, and read them again to see which ones moved.

### In practice

On Windows, show the adapter's current speed and duplex:

```
PS C:\> Get-NetAdapter | Select-Object Name, LinkSpeed, FullDuplex
Name      LinkSpeed  FullDuplex
----      ---------  ----------
Ethernet  100 Mbps   True
```

On Linux, `ethtool eth0` prints `Speed:`, `Duplex:` and `Auto-negotiation:` lines. On Cisco switches, `show interfaces status` lists speed and duplex for every port in one table, which is how you spot the one port at 100 Mbps among gigabit ports. `show interfaces Gi1/0/7` adds the counters: look at `CRC`, `runts` and `late collision`.

In the output above, the laptop negotiated 100 Mbps. Before you replace anything, swap the patch cable, try another wall socket and check again. If the speed returns to 1 Gbps, the cable was the fault.

To fix a mismatch, set both ends to automatic. If you must hard-set one end, hard-set the other the same way, and write it down.

### Common mistakes

- Hard-setting speed and duplex on one end only. The other end, still on automatic, falls back to half duplex: an instant mismatch.
- Replacing the computer when the cable is negotiating at 100 Mbps.
- Judging a link by the light alone. A green light means a signal exists, not that the link is healthy.
- Clearing counters and forgetting to look again. The counters must be rising under load before you conclude anything.

### Key ideas

- Speed and duplex must match at both ends of a link.
- Full duplex sends and receives at the same time; half duplex takes turns and can collide.
- Autonegotiation lets both ends agree on the best shared setting; keep it on, or fix both ends the same.
- A mismatch leaves the link up but produces late collisions and FCS errors on the half-duplex side, runts on the full-duplex side, and very slow transfers.
- A lower speed than expected usually means damaged cable or connectors.

### Key terms

- **Speed**: the bit rate the link runs at, for example 1 Gbps.
- **Full duplex / half duplex**: sending and receiving at the same time, or taking turns.
- **Autonegotiation**: the automatic agreement on speed and duplex.
- **Duplex mismatch**: the two ends disagree about duplex.
- **CRC error**: a frame that failed its error check.
- **Late collision**: a collision detected after the first part of a frame has been sent.

## Lesson 6: MTU, jumbo frames and baby giants

Every link has a limit on how big a packet can be. When a packet is larger than a link's limit, it is split up, rejected or silently lost, and the symptom, where small things work and big things hang, confuses many people. This lesson explains the limit, what changes it, and how to find where a path is breaking. After it, you should be able to measure the usable size on a path, explain why blocking ICMP causes hangs and decide when jumbo frames are appropriate.

### What the MTU is

The limit is the **MTU** (maximum transmission unit): the largest IP packet a link will carry, not counting the Ethernet header and trailer. On standard Ethernet, it is **1,500 bytes**. Add the 14-byte Ethernet header and the 4-byte FCS, and the largest standard frame on the wire is 1,518 bytes, or 1,522 bytes with an 802.1Q VLAN tag, which adds four bytes.

The reason for a limit is practical. A frame occupies the cable until it finishes, so a huge frame would make everyone else wait, and a single damaged bit would force the sender to repeat a huge amount of data. 1,500 bytes was a compromise that has stayed.

### What happens when a packet is too big

Suppose Priya's laptop sends data to a server across the internet, and one link in the middle has a smaller MTU than the laptop's. A router at that link has three choices.

If the packet is IPv4 and does not have the **Don't Fragment (DF)** bit set, the router may **fragment** it, splitting it into smaller packets that the destination reassembles. That costs processing time, and many networks avoid it. If the DF bit is set, the router drops the packet and returns an ICMP error to the sender: type 3 (destination unreachable), code 4, "fragmentation needed and DF set". That message includes the next link's MTU. IPv6 routers never fragment packets; the router drops it and sends an ICMPv6 "Packet Too Big" message (type 2).

Most modern traffic sets DF and relies on this error. The sender reads the message, lowers its packet size and retries. This process is called **Path MTU Discovery**. It works well, until a firewall blocks the ICMP messages. Then the sender never learns the limit, its big packets vanish and small ones go through. The result is a connection that opens, because the handshake packets are small, and then freezes when the real data starts. Web pages that are mostly text load, but uploads hang.

### Why tunnels shrink the MTU

Anything that adds a header uses up part of the 1,500 bytes. A VPN or GRE tunnel wraps each packet inside another, and PPPoE, which some broadband lines use, adds 8 bytes, which commonly leaves an MTU of 1,492. For TCP, the two ends agree on a **MSS** (maximum segment size) during the handshake, which is the largest TCP payload per packet. With a 1,500-byte MTU, the IPv4 header (20 bytes) and the TCP header (20 bytes) leave an MSS of 1,460. Many routers can rewrite the MSS in the handshake ("MSS clamping") so that traffic through a tunnel stays small enough, which is a common fix when Path MTU Discovery is blocked.

### Jumbo frames and baby giants

At the other extreme, large transfers such as backups, storage traffic and cluster replication send enormous amounts of data, and 1,500-byte packets mean a lot of headers and a lot of work for every device. **Jumbo frames** carry a bigger payload, commonly up to about 9,000 bytes, which reduces overhead. Jumbo frames are not part of the original IEEE 802.3 standard, so the maximum size and the configuration differ between vendors and models. They are a good choice on a dedicated storage network where you control every device, and a poor choice where devices you do not control are in the path.

**Baby giants** are frames only slightly bigger than the standard maximum, typically up to about 1,600 bytes. They appear when a protocol adds its own header to a full 1,500-byte packet, for example VLAN tagging, MPLS labels or other encapsulation. A port that is not prepared for them counts them as oversize "giant" errors and drops them. Many switches accept baby giants by default.

The rule behind all of this: **every device on the path must agree**. The MTU must be large enough on every host network card, switch port and router interface the packets cross, and hosts in the same VLAN must use the same value. One link left at 1,500 breaks a jumbo-frame path.

### In practice

First, read the MTU on a host. On Windows, run `Get-NetIPInterface | Select-Object InterfaceAlias, NlMtu`. On Linux, `ip link show eth0` prints `mtu 1500`.

Next, measure what the path actually supports with a ping that is not allowed to fragment. A 1,500-byte packet holds a 20-byte IP header and an 8-byte ICMP header, so the data size that exactly fills it is 1,472 bytes:

```
C:\> ping -f -l 1472 192.0.2.10
Pinging 192.0.2.10 with 1472 bytes of data:
Reply from 192.0.2.10: bytes=1472 time=3ms TTL=62

C:\> ping -f -l 1473 192.0.2.10
Packet needs to be fragmented but DF set.
```

On Windows, `-f` sets the DF bit and `-l` sets the data size. On Linux, the equivalent is `ping -M do -s 1472 192.0.2.10`. If 1,472 works and 1,473 fails, the path has a 1,500-byte limit. If 1,472 fails but something smaller works, some link on the path has a smaller MTU: reduce the size until it succeeds, then add 28 to find the MTU.

On a Cisco switch, `show interfaces <port>` prints the MTU, and its counters include **giants**, frames over the maximum, and CRC errors. How a switch sets its frame size differs between platforms (on Catalyst 9300 switches, for example, `system mtu` sets the global value, from 1500 to 9198 bytes, with 1500 as the default), so check the documentation for the exact model before changing anything. Raise the MTU in a lab or a maintenance window: if you raise it on a server while the switch port is still at 1,500, the server's large frames are dropped.

### Common mistakes

- Enabling jumbo frames on the hosts but not on every switch port and router interface between them.
- Blocking all ICMP on a firewall, which breaks Path MTU Discovery and makes large transfers hang while pings and small web pages still work.
- Mixing MTUs on one VLAN. Hosts in the same subnet must use the same MTU, or large frames between them are lost.
- Forgetting the 28 bytes of headers when you test with ping, and concluding that the MTU is 1,472.

### Key ideas

- The MTU is the largest IP packet a link carries: 1,500 bytes on standard Ethernet.
- Oversize packets are fragmented (IPv4 without DF) or dropped with an ICMP message, which Path MTU Discovery uses to adjust.
- Blocked ICMP makes connections open and then hang on large data.
- Tunnels and PPPoE reduce the MTU; MSS clamping keeps TCP packets small enough.
- Jumbo frames (about 9,000 bytes) help bulk traffic only when every device on the path supports them.
- Test the path with ping and the do-not-fragment option, then add 28 bytes to the largest size that works.

### Key terms

- **MTU**: the largest packet a link can carry; 1,500 bytes on standard Ethernet.
- **Fragmentation**: splitting a packet into smaller pieces to fit a link.
- **DF bit**: the IPv4 flag that forbids routers to fragment a packet.
- **Path MTU Discovery**: finding the smallest MTU along a path using the DF bit and ICMP error messages.
- **Jumbo frame**: an Ethernet frame with a payload over 1,500 bytes, commonly up to about 9,000.
- **Baby giant**: a frame slightly larger than standard, usually caused by an added tag or header.
- **MSS**: the largest TCP payload a host will send in one segment.
