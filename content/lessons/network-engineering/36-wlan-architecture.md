# Module 36: WLAN Architecture

Module 35 covered the radio. This module covers the network around it: how access points (APs) are managed, how they connect to the wired network, and how each Wi-Fi network name maps onto a VLAN. A small office can run on one AP. A campus of hundreds needs a design, because every AP has to be configured, kept on the right channel and power, patched and watched. The architecture you pick decides how much of that work is automatic. Examples use private addresses and invented names; vendor commands are Cisco examples and other vendors differ, so check their documentation.

## Lesson 1: Access points and their roles

A laptop has a radio, but the servers, printers and internet link it needs are on the wired network. Something has to sit between the two. That something is the access point, and in a company it is rarely just a box you plug in: how it is managed, powered and wired decides how much work it creates for you. By the end of this lesson you should be able to say what an AP does and does not do, tell the three management styles apart, and explain how an AP gets its power and what the modes of a managed AP are for.

### What an access point does

An **access point** is a bridge between two kinds of medium. On one side it talks 802.11, the Wi-Fi standard, to laptops and phones through radio. On the other side it has an Ethernet port. When a laptop sends a frame, the AP receives it by radio, takes it out of its Wi-Fi wrapping and puts it on the cable. Traffic coming the other way is wrapped and sent by radio. The AP does this at Layer 2 of the OSI model, the layer of MAC addresses and switches.

That detail is easy to get wrong, because home equipment blurs it. The box in a home is a router, a switch and an AP in one case. An enterprise AP is only the third part. It does not hand out addresses to clients and does not route between networks. A phone that joins the Wi-Fi network called `Staff` is in the same Layer 2 network as the Ethernet port the AP is plugged into, normally a VLAN. If that VLAN has a DHCP server and a gateway on the wired side, the phone gets an address and can reach the internet. If it does not, the phone connects to the radio and then has nowhere to go.

An AP usually has more than one radio, one for each frequency band. A common model has a 2.4 GHz radio and a 5 GHz radio, and newer models add 6 GHz, as Module 35 described. Each radio on each band is its own cell, with its own channel, its own set of connected clients and its own share of airtime. When this module says "an AP", it means the whole device with all of its radios and its single wired uplink.

### Three ways to manage APs

Suppose a company has a head office with 40 APs. Every AP needs the same network names, the same security settings and sensible channels. There are three ways to get that.

The first is the **autonomous AP**. It stores its own complete configuration and works alone, as a home AP does. You sign in to each one, set it up, and update it separately. With two APs that is fine. With 40, a setting changed on 39 of them and forgotten on the last is a problem you will meet, and nothing coordinates channels between neighbours.

The second is the **lightweight AP**. It keeps almost no configuration. When it is plugged in, it gets an IP address from DHCP, looks for a **wireless LAN controller (WLC)**, which is a device or program that manages many APs, and downloads its configuration from it. You configure the network once, on the controller, and every AP receives it. The conversation between AP and controller uses **CAPWAP**, a standard protocol described in RFC 5415, over UDP: port 5246 carries the control messages and port 5247 carries the data. This is also why a lightweight AP has almost nothing to show on its own web page.

The third is the **cloud-managed AP**. It works like a lightweight AP, but the controller is a service on the internet run by the vendor. You add the AP to a web dashboard by its serial number, and when it is plugged in it finds the service through its normal internet connection and configures itself. Lesson 2 compares these three styles for different sizes of network.

### How a lightweight AP finds its controller

A lightweight AP needs to know where the controller is, and nobody has typed that address into it. RFC 5415 lists several ways to find out. The AP can use a controller address it was given earlier, ask the network through DHCP, which can carry the controller's address in an option, or look up a DNS service (SRV) record. The DNS method builds a name such as `_capwap-control._udp.example.com`, using a domain suffix the AP already knows, and asks DNS which controller offers the CAPWAP control service. The record may also name a non-default control port, and the data port is the next number up. Once the AP has a candidate, it sends a discovery request, the controllers answer, and the AP picks one and joins. On a Cisco network the DHCP method usually uses **option 43**, a vendor-specific field in the DHCP reply that holds the controller's address.

This is why "the AP will not join" is so often a plain network fault. The AP needs a working DHCP address first, then a route to the controller, then UDP 5246 and 5247 allowed along the way. If any one of those is missing the AP stays unmanaged, and nothing on the AP itself tells a beginner why.

### Power and modes

An AP is usually on the ceiling, a long way from a power socket. **Power over Ethernet (PoE)** solves this by sending power along the same twisted-pair cable that carries the data. The switch, which supplies the power, and the AP agree on how much is needed when the cable is connected. Three standards matter. 802.3af provides up to 15.4 W at the switch port, 802.3at (also called PoE+) provides 30 W, and 802.3bt provides 60 W or 90 W. A modern AP with several busy radios can need PoE+ or more to run everything at full capability. If the port gives too little, the AP may still boot but switch off a radio or reduce what it does, which looks like a mysterious performance problem.

Managed APs can also run in different **modes**. Using Cisco's names as the example, **local** mode is the normal one, where the AP serves clients under the controller's control. **FlexConnect** mode also serves clients but can carry on working if the link to the controller is lost, which suits branch offices. **Monitor** mode serves no clients and only listens, to look for rogue devices and interference. **Sniffer** mode captures packets and sends them to an analysis tool. Other vendors have similar modes under other names.

### In practice

Check which kind of AP you have before you touch it. A lightweight AP shows almost nothing on its own web page, because it takes everything from the controller. An autonomous AP has a full management interface.

On the switch, confirm that the AP is connected and powered:

```text
Switch# show power inline gigabitEthernet 1/0/10
Switch# show cdp neighbors gigabitEthernet 1/0/10 detail
```

`show power inline` shows whether the port is supplying power and how many watts the AP is drawing. CDP (Cisco Discovery Protocol; LLDP is the vendor-neutral equivalent) shows the AP's name and model as the AP announces them, which helps you find the right cable in a ceiling full of identical ones.

If an AP is powered but has not joined, work through the chain: did it get an address, can it reach the controller, and are UDP 5246 and 5247 allowed between them? The controller's `show ap summary` command, in the next lesson, shows whether it ever arrived.

### Common mistakes

- Treating an AP as a router and giving clients a different subnet from the wired VLAN without any routing.
- Using a PoE switch port that cannot supply enough power. The AP boots but turns off a radio or runs in a reduced mode.
- Configuring a lightweight AP on its own and wondering why settings reset when it joins the controller.
- Not labelling the AP with its name and switch port.

### Key ideas

- An AP bridges Wi-Fi clients to the wired network at Layer 2. It is not a router, and its clients share a Layer 2 network, normally a VLAN, with its wired port.
- Autonomous APs hold their own configuration; lightweight APs take it from a controller using CAPWAP (UDP 5246 and 5247); cloud-managed APs take it from a vendor's internet service.
- A lightweight AP needs an address, a way to discover the controller and an open path to it before it can join.
- PoE powers the AP over the data cable, and the standard used decides how many watts it gets.
- Modes such as local, FlexConnect, monitor and sniffer give a managed AP different jobs.

### Key terms

- **Access point (AP)**: the device that bridges Wi-Fi clients to the wired network.
- **Autonomous AP**: an AP that holds its own configuration.
- **Lightweight AP**: an AP managed by a controller.
- **Wireless LAN controller (WLC)**: the device that manages lightweight APs.
- **CAPWAP**: the protocol a lightweight AP uses to talk to its controller.
- **PoE**: power delivered over the Ethernet cable.
- **FlexConnect**: a Cisco AP mode that keeps serving clients if the controller is unreachable.

## Lesson 2: Controller-based and cloud-managed Wi-Fi

Lesson 1 listed three ways to manage APs. This lesson explains what each one costs and gives you, so that you can choose between them for a real site. The question to keep in mind is: what does the business have to do by hand, what happens when a link fails, and where does the traffic of the users actually go?

### What a controller adds

Take a company with a head office of 60 APs. Without a controller, each AP picks its own channel and power. Two neighbours may pick the same channel and fight over airtime. A phone walking down a corridor holds on to the first AP it joined until the signal is poor, because nobody tells it about the next one.

A controller fixes this by seeing the whole network. You define a network name once and every AP gets it. The controller also runs **radio resource management (RRM)**, which listens to what every AP hears and then adjusts channels and transmit power across the building so that neighbours do not collide. It tracks every client and helps with **roaming**, the hand-over of a moving device from one AP to the next without losing its session. And it gives one place to look when a user says the Wi-Fi is bad. The controller may be a physical appliance, a virtual machine, or software built into a switch or even into one of the APs, which is called an **embedded** controller and suits small sites.

### Control plane and data plane

Two jobs are mixed together in any wireless network, and it helps to name them. The **control plane** is the decision making: configuration, who may join, which channel each AP uses. The **data plane** is the user traffic itself: the web page, the file, the video call.

In a controller design the control plane always goes to the controller. The interesting choice is the data plane. In the first approach the AP wraps each client's frames in a CAPWAP tunnel and sends them to the controller, which puts them on the wired network. Every client's traffic passes through one place, so policy is simple to apply and roaming is easy, because the client's point of entry to the network does not change as it moves between APs. The cost is that the controller becomes a bottleneck and a single point of failure, which is why large networks run controllers in pairs.

In the second approach, called **local switching**, the AP puts client traffic directly on its own switch and uses the controller for management only. Cisco calls this FlexConnect. It is the better fit for a small shop connected to head office over a slow or unreliable WAN link: staff can still reach the printer and local servers even when the link to the controller is down. Without it, every packet to the printer next door would travel to the head office and back, and would fail altogether if the link broke.

### Cloud-managed Wi-Fi

In a cloud-managed system the controller functions run in the vendor's data centre. You manage everything through a dashboard in a web browser. A new AP is claimed by its serial number, and the AP configures itself once it has an internet connection. The client traffic normally goes straight from the AP onto the local network, and only management traffic travels to the cloud.

This suits a company with many small sites and little technical staff on the ground. A shop manager plugs in the AP, and the administrator at head office has already prepared its configuration. The trade-offs are a recurring licence and a dependency on the vendor. In many systems, if the licence expires the dashboard stops working for those APs, and in some designs the APs themselves stop working, so the renewal date belongs in a calendar.

### Choosing

Putting this together, a sensible rule of thumb is to use autonomous APs for a handful of devices that will not grow, a controller for one large site or a campus, and cloud management for many small sites. A mixed design is common. A company with a head office of 60 APs and 12 small shops could place a pair of controllers at head office for the campus and manage the shops either through FlexConnect from those controllers or through a cloud service. Whatever you choose, record which AP is at which place and where it gets its management from, because the first question during an outage is "who manages this AP?".

### In practice

On a Cisco IOS XE controller, these commands show the state of the APs and the networks:

```text
WLC# show ap summary
WLC# show wlan summary
WLC# show wireless client summary
```

`show ap summary` lists each AP, its model, its IP address and whether it has joined. `show wlan summary` lists the Wi-Fi networks configured, and `show wireless client summary` lists the connected clients. An AP that does not appear in the first list has not joined the controller, so check DHCP, routing and UDP ports 5246 and 5247 in that order.

Before a branch is built, decide whether its traffic should go through the controller or stay local. If the answer is "stay local", confirm that the branch AP's switch port is configured for that, as the next lesson shows.

### Common mistakes

- Choosing autonomous APs because they are cheap, then running out of time to manage them as the network grows.
- Forgetting the cloud licence renewal date.
- Sending all branch traffic through a central controller over a slow WAN when local switching would do.
- Running a single controller with no backup.
- Not giving APs a way to find the controller. A lightweight AP needs an IP address from DHCP, then a discovered controller, for example through DHCP option 43 or DNS.

### Key ideas

- A controller configures all APs from one place, tunes channels and power with RRM, and supports roaming.
- The control plane (decisions) goes to the controller; the data plane (user traffic) either tunnels to it or is switched locally.
- Tunnelling gives central policy and easy roaming but concentrates traffic, so controllers are paired. Local switching keeps a branch working when the WAN fails.
- Cloud-managed Wi-Fi suits many small sites, at the price of a licence and a vendor dependency.
- Choose by size, number of sites, staff and budget, and record where each AP is managed from.

### Key terms

- **WLC**: wireless LAN controller, the device that manages lightweight APs.
- **RRM**: radio resource management, automatic channel and power choices.
- **Roaming**: moving from one AP to another without losing the session.
- **Control plane / data plane**: management decisions versus the user traffic itself.
- **Tunnelling**: wrapping client traffic and sending it to the controller.
- **Local switching**: putting client traffic straight onto the AP's local switch.
- **Embedded controller**: controller software that runs inside a switch or an AP.

## Lesson 3: SSIDs and VLAN mapping

Users see a list of Wi-Fi network names. Behind each name, you decide which VLAN, address range and rules their devices will get. This lesson follows a single phone as it joins a network called `Staff`, and then shows how the switch port must be set up for that to work. By the end you should be able to explain the relationship between SSIDs, BSSIDs and VLANs, and plan the mapping for a small company.

### SSID, BSSID and what the client sees

An **SSID** (service set identifier) is the name of a Wi-Fi network, up to 32 bytes long. It is what a user picks from the list. A **BSSID** identifies one network on one radio of one AP. It looks like a MAC address, and the access point makes one for every SSID on every radio. If ten APs all broadcast `Staff` on two bands, there is one SSID and twenty BSSIDs.

A client chooses an SSID, not an AP. If several APs broadcast the same SSID with the same security settings, the client treats them as one network and can move between them as the user walks about. That group of APs is an **extended service set (ESS)**. This is why you must keep the settings identical across the APs: two APs with the same name but different security look like the same network to a user and behave like two different ones.

### From name to VLAN

Wi-Fi is only the access medium. Once a frame is on the wire, it belongs to a VLAN, and the VLAN decides which addresses the device receives and which firewall rules apply. The mapping is set per SSID. A device that joins `Staff` is placed in the staff VLAN, and one that joins `Guest` is placed in the guest VLAN. One AP can broadcast several SSIDs, each mapped to its own VLAN, so one box can serve staff, guests and devices at the same time.

Follow our phone. It joins `Staff`. The AP puts its frames on VLAN 10. The phone broadcasts a DHCP request, which reaches the DHCP server of VLAN 10, and gets an address like 10.20.10.57 with the VLAN's gateway. Its traffic then crosses the firewall as traffic from the staff range. If the phone had joined `Guest`, the same steps would give it an address in VLAN 30 and a firewall policy that allows only the internet. The policy begins with the SSID, but it is enforced in the wired network.

The AP does not give out addresses unless you set it up to. Each VLAN therefore needs a DHCP scope and a gateway on the wired side, and a missing scope is one of the commonest reasons for "connected, no internet".

### The cost of each SSID

It is tempting to create an SSID for every team. Do not. Every SSID on a radio sends its own **beacon frames**, the regular announcements that tell clients the network exists, and beacons are sent at a low data rate, so they take a lot of airtime. Ten SSIDs can spend a surprising share of a radio's capacity on announcements before any user sends data. Three or four SSIDs per AP is a sensible limit even when the hardware allows many more. Where you need different treatment for different groups, use authentication to assign the VLAN after the user signs in, rather than a new SSID for each group.

### How the AP's switch port must be set up

The wired port must carry the VLANs that the AP serves. How depends on where the client traffic goes, which Lesson 2 described. If the AP switches client traffic locally, as an autonomous AP or a FlexConnect AP does, its port is an **802.1Q trunk**, a link that carries several VLANs with each frame tagged by its VLAN number. The trunk allows the SSIDs' VLANs. The AP's own management address lives in a management VLAN, often set as the **native VLAN**, the one whose frames are sent without a tag.

If client traffic is tunnelled to a controller, the client VLANs exist at the controller and not at the AP's switch. The port then needs only to be an **access** port, which carries one untagged VLAN, the AP's management VLAN. The AP reaches the controller and everything else rides inside the tunnel.

Here is how a missing VLAN looks in practice. You add a new SSID called `Devices` mapped to VLAN 20, but the trunk on the AP's port still allows only VLANs 10, 30 and 99. A scanner joins `Devices` without trouble, because the radio part works, and then sits waiting for an address that can never arrive: its DHCP request is dropped at the trunk. The Wi-Fi icon looks healthy, which is why the fault is so confusing. Whenever you add an SSID, work from the radio to the wire: the SSID, its VLAN, the AP's port, the DHCP scope and the gateway.

### In practice

Plan the mapping before building it. A table makes it easy to check:

```text
SSID        VLAN   Subnet            Notes
Staff       10     10.20.10.0/24     802.1X, full internal access
Devices     20     10.20.20.0/24     printers and scanners, limited access
Guest       30     10.20.30.0/24     internet only
(AP mgmt)   99     10.20.99.0/24     AP addresses
```

A switch port for an AP that serves these VLANs locally:

```text
interface GigabitEthernet1/0/10
 description AP-Floor1-01
 switchport mode trunk
 switchport trunk native vlan 99
 switchport trunk allowed vlan 10,20,30,99
 spanning-tree portfast trunk
```

`switchport mode trunk` makes the port a trunk, `native vlan 99` makes untagged frames, the AP's management traffic, belong to VLAN 99, and `allowed vlan` lists the VLANs permitted on the link. `spanning-tree portfast trunk` lets the port start forwarding straight away instead of waiting through the spanning tree delay, which is safe because an AP is an end device, not another switch. Then verify that the VLANs are really allowed on the link:

```text
Switch# show interfaces trunk
Switch# show vlan brief
```

From a Windows laptop, see which SSIDs and BSSIDs it can hear:

```powershell
netsh wlan show networks mode=bssid
```

### Common mistakes

- Forgetting a VLAN on the trunk's allowed list. Clients on that SSID connect to the radio but receive no IP address.
- Using the same VLAN for guests and staff because it was quicker.
- Creating a new SSID for every group of users. Use authentication and VLAN assignment instead where possible.
- Giving two SSIDs the same name but different security settings. Clients will join the wrong one or fail to roam.
- Leaving the native VLAN as the default VLAN 1.

### Key ideas

- The SSID is the name users pick; a BSSID is that name on one radio of one AP; APs sharing an SSID form an ESS that clients can roam across.
- Each SSID is mapped to a VLAN, and policy is enforced on the wired side by the firewall or router.
- Every SSID costs airtime through its beacons, so keep the number small.
- With local switching, the AP's port is a trunk carrying the SSIDs' VLANs; with a tunnel to a controller, an access port in the management VLAN is enough.
- Each VLAN needs a DHCP scope and a gateway.

### Key terms

- **SSID**: the Wi-Fi network name.
- **BSSID**: the identifier of one SSID on one AP radio.
- **ESS**: a set of APs sharing one SSID so that clients can roam.
- **Beacon**: the regular frame in which an AP announces a network.
- **VLAN mapping**: tying an SSID to a VLAN.
- **Trunk**: a link carrying several VLANs, tagged with 802.1Q.
- **Native VLAN**: the VLAN whose frames cross a trunk without a tag.

## Lesson 4: AP placement basics

A perfect configuration cannot rescue an access point hidden behind a metal cabinet. Where APs are fixed decides most of what users experience, and it is the hardest thing to change later, because moving an AP means moving a cable. This lesson teaches how to think about placement: what you are trying to achieve, how to arrange cells so they help each other and do not interfere, and how to start a plan you can test.

### Coverage and capacity

A design has two goals that are easy to confuse. **Coverage** means a usable signal everywhere people work. **Capacity** means enough airtime for everyone who is there at once, doing what they actually do. The radio is shared, as Module 35 explained: while one device is transmitting on a channel, the others near it wait. A single AP can cover a large room and still be hopeless if forty people are all on video calls in it.

This changes how you think about power. The instinct is to fit fewer APs and turn them up. For a busy office it is usually better to fit more APs at lower power, so that each cell is small and serves fewer people. Think of it like checkouts in a shop: coverage is whether every customer can reach a till, capacity is how long the queue is.

### Where the signal needs to be

Signal strength is measured in dBm, a scale of negative numbers where closer to zero is stronger. A common design target is **-67 dBm or better** wherever users work, which is enough for voice and video to be reliable. Follow your vendor's guide for the exact figure, because requirements differ for voice, laptops and handheld scanners.

A cell is the area one AP radio serves. Neighbouring cells need to **overlap** a little at their edges, so a device walking between them always has a decent signal from the next AP before it loses the first. Many designs allow roughly 15 to 20 per cent overlap. Too little overlap leaves gaps and failed roams. Too much makes neighbours share airtime, because two APs on the same channel which can hear each other must take turns. That effect is **co-channel interference**, and it shows how placement and channel planning go together. On 2.4 GHz you plan with channels 1, 6 and 11, the only three that do not overlap, and on 5 GHz there are more channels, as Module 35 described. Give adjacent APs different channels, and repeat the pattern across the floor.

### What helps and what hurts

Mount APs on the **ceiling** wherever possible, in the open, so that the radio's pattern points down at the users. Antennas in most ceiling APs are designed for that direction. Avoid closets, space above metal ducts, spots behind metal cabinets and corners. The point of the AP is to be near the clients with a clear path.

Building materials change coverage in ways you cannot always see. Plasterboard barely matters. Brick, concrete, lifts, kitchens, glass with metal coating, and large metal objects such as server racks or warehouse shelving, block or reflect the signal. A warehouse with metal racking and high ceilings, an open-plan office and a hospital ward are all different designs, which is why a one-size rule never replaces a survey.

More power is also not better. A high-power AP can be heard from far away, but a phone has a much weaker transmitter and cannot answer back at that distance. The client then shows full bars but performs badly. A controller adjusts power with RRM, as Lesson 2 described; on autonomous APs you set it by hand. Keep the power of the AP in balance with what the client can do.

### Practical limits

Every AP needs a cable, and the cable decides where it can go. Twisted-pair Ethernet can run up to 100 m, and that limit includes patch cords. Each AP also needs a PoE port with enough power, as Lesson 1 described, and a patch panel label that matches the AP's name. Cable and switch ports are often the real constraint on where an AP can go, so check them early.

Finally, a plan drawn on a screen is only a prediction. A **site survey** after installation compares it against reality; Module 38 covers this in detail. For now treat any figure for the area per AP as a starting point that must be confirmed by measurement.

### In practice

For a 20 m by 30 m open office with about 60 users, start with a plan on the floor drawing: one AP per roughly 100 to 150 m² for office use, higher density for conference rooms. Mark each AP, give it a name (for example `AP-F1-01`) and note its port. Then mount the APs temporarily, walk the floor with a laptop and measure the signal on both bands:

```powershell
netsh wlan show interfaces
```

The output includes the network, the radio type, the channel and the signal as a percentage. Record the signal and the channel at each spot and adjust before drilling permanent mounts. Treat the area per AP as a starting point and confirm it with measurements.

### Common mistakes

- Placing APs where cables are easy, such as the comms room, instead of where users are.
- Setting every AP to the same channel and the maximum power.
- Counting coverage but not capacity, so a conference room with 40 people has one AP.
- Mounting APs on metal or above metal grids.
- Not allowing for the 100 m cable limit.

### Key ideas

- Plan for coverage (a usable signal everywhere) and capacity (enough airtime for the people present); busy areas need more, lower-power APs.
- Aim for about -67 dBm or better where people work, with modest overlap between neighbouring cells.
- Neighbours on the same channel share airtime, so plan channels, using 1, 6 and 11 on 2.4 GHz.
- Ceiling mounting in the open works best; metal, lifts and thick walls hurt.
- Cable length, PoE and labelling limit where APs can go, and a survey checks the plan.

### Key terms

- **Coverage**: the area with a usable signal.
- **Capacity**: the amount of traffic the APs can carry.
- **Cell**: the area one AP radio serves.
- **Co-channel interference**: neighbouring cells sharing a channel and competing for airtime.
- **Overlap**: the shared edge of two cells that makes roaming smooth.
- **Site survey**: measuring the real signal in a building to check a design.

## Lesson 5: Guest networks

Visitors expect internet access, and a business that provides it takes on a risk: a visitor's laptop, which you do not control, is now one cable away from your servers. A guest network is how you give the access and remove the risk. This lesson explains how to separate guests from the rest of the network, what a captive portal does and does not do, and how to limit what guests can use.

### Separation is the point

A guest network is a separate SSID mapped to its own VLAN and subnet, as Lesson 3 described, with no route to internal servers. The rule is simple: guests may reach the internet and nothing private. Having a different password on the same VLAN as the staff does not achieve this, because the device is still inside the same network, able to scan neighbours and reach file shares.

The separation is enforced by the firewall or a router with access lists, because that is where the VLANs meet. In plain words the rules are to allow guests to reach the DHCP and DNS they need, deny traffic to your private address ranges (10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16), and then allow everything else, which means the internet. The order is important, because the firewall reads the rules from the top and stops at the first match. If the broad allow comes first, the deny is never reached.

In a design with several sites, or where guests must be kept well away from the inside, guest traffic is often tunnelled to an **anchor controller** in the DMZ, a network zone outside the internal firewall. The guest frames then never touch the internal switches at all.

### Controlling who gets in

Many guest networks show a **captive portal**: a web page that appears when a visitor first connects. It can ask them to accept the terms of use, enter a voucher code, or wait for approval from the person they are visiting. It controls access and keeps a record of who agreed to what. It does not encrypt anything, and by itself it does not isolate guests from the internal network. People often confuse it with security. It is a gate for the user, not a wall for the network.

The Wi-Fi link itself also needs thought. An open guest SSID has no encryption, so anyone nearby can read the traffic that is not protected by something else, such as HTTPS. Better choices are a shared passphrase (WPA2 or WPA3 Personal) which you change regularly, or **Enhanced Open** (OWE, Opportunistic Wireless Encryption) where devices support it, which encrypts the radio link without a password. Module 37 covers wireless security in full.

Walk through one visit to see how the pieces fit. A visitor, Priya, opens her phone in the lobby and picks `Guest`. The phone joins the radio with the shared passphrase printed at reception. The AP puts her frames on VLAN 30, and she gets an address such as 10.20.30.88 from the guest DHCP scope. Her browser is caught by the captive portal, she accepts the terms, and the portal tells the firewall to let her through. From then on her traffic leaves the building through rule 3 in the example below. If she tries to open a share on 10.20.10.5, rule 2 drops it. At no step did the Wi-Fi password protect the internal network: the VLAN and the firewall did.

### Limiting what guests can do to each other and to you

Two more controls are standard. The first is **client isolation**, also called peer-to-peer blocking. It stops guest devices from talking to each other, so a visitor's phone cannot scan or attack another visitor's laptop in the same room. The AP simply refuses to pass frames between clients.

The second is a **rate limit**, a cap on the bandwidth each client or SSID may use. Without it, one visitor streaming video in the lobby can use the whole of the office's internet link, and your staff feel it. A short session timeout is also useful, so that connections from last month's visitors do not stay alive.

The other half of the problem is staff behaviour. If a staff device joins the guest network by habit because it is easier, it loses access to internal services and the guest network fills up. Keep staff on an authenticated SSID, and monitor which SSID each device is using. Finally, keep legal needs in mind: terms of use, logging and how long records are kept depend on the country and the organisation, so ask whoever owns your policies.

### In practice

The guest rules on the firewall protecting the guest VLAN 30 (10.20.30.0/24) read like this, in order:

```text
1. Allow  10.20.30.0/24 -> DHCP and DNS servers (UDP 67/68, UDP/TCP 53)
2. Deny   10.20.30.0/24 -> 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16
3. Allow  10.20.30.0/24 -> any (internet)
```

Rule 1 lets guests get an address and resolve names. Rule 2 blocks every private range, and rule 3 allows everything left, which is the internet. The deny rule sits above the allow-all, and the order matters. Test it by joining the guest SSID and trying to reach an internal address:

```powershell
Test-NetConnection 10.20.10.5 -Port 445
Test-NetConnection example.com -Port 443
```

`Test-NetConnection` tries to open a TCP connection to a host and port. The first, an internal file share, must fail, and the second must succeed. Test on every site where guests connect.

### Common mistakes

- Putting guests on the staff VLAN and relying on a different password.
- A deny rule below the allow-all rule, so it is never reached.
- Allowing the guest DNS server to be the internal one, which can reveal internal names.
- No rate limit, so guests slow the business.
- Forgetting that a captive portal alone does not isolate guests from the internal network.

### Key ideas

- A guest network has its own SSID, VLAN and subnet, and the firewall allows only DHCP, DNS and the internet.
- Rule order matters: the private-range deny must come before the allow-all.
- A captive portal records agreement to terms but does not encrypt or isolate; use a passphrase or Enhanced Open for the radio link.
- Client isolation and rate limits protect guests from each other and the business from guests.
- An anchor controller in the DMZ can keep guest traffic off the internal switches.

### Key terms

- **Guest network**: a separate, restricted network for visitors.
- **Captive portal**: a web page that visitors must complete before they get access.
- **Client isolation**: blocking wireless clients from reaching each other.
- **Rate limit**: a cap on the bandwidth a client or SSID may use.
- **Anchor controller**: a controller in the DMZ that terminates guest traffic.
- **Enhanced Open (OWE)**: encryption of an open Wi-Fi network without a password.
