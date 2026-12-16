# Module 32: WLAN Architecture

Module 31 covered the radio. This module covers the network around it: how access points (APs) are managed, how they connect to the wired network, and how each Wi-Fi network name maps onto a VLAN. A small office can run on one AP. A campus of hundreds needs a design, because every AP has to be configured, kept on the right channel and power, patched and watched. The architecture you pick decides how much of that work is automatic. Examples use private addresses and invented names; vendor commands are Cisco examples and other vendors differ, so check their documentation.

## Lesson 1: Access points and their roles

An access point connects wireless clients to the wired network. What else it does depends on how it is managed.

### Key ideas
- An AP is a bridge between two media. It receives 802.11 frames from clients over radio and puts them on an Ethernet port, and the reverse. It is not a router: clients on its Wi-Fi are in the same Layer 2 network as the wired port, usually a VLAN.
- An **autonomous AP** holds its own full configuration (SSIDs, security, radio settings) and works alone. Each one is configured and updated separately, so ten APs means ten configurations to keep in step.
- A **lightweight AP** has almost no configuration of its own. It finds a **wireless LAN controller (WLC)**, downloads its configuration and works under that controller's control. The protocol between them in most enterprise designs is **CAPWAP** (RFC 5415), which uses UDP ports 5246 for control and 5247 for data.
- A **cloud-managed AP** is similar, but its management service runs on the internet, run by the vendor. The AP reaches it over its normal uplink.
- Most enterprise APs get power over the Ethernet cable using **PoE** (Power over Ethernet): 802.3af provides up to 15.4 W at the switch, 802.3at (PoE+) 30 W, and 802.3bt up to 60 W or 90 W. Newer, faster APs often need PoE+ or more to run every radio at full capability.
- An AP can run in different modes. On Cisco controllers, **local** mode serves clients, **FlexConnect** serves clients and can keep working if the controller is unreachable, **monitor** only scans for rogue devices and interference, and **sniffer** captures packets for analysis.
- An AP has one wired uplink for management and client traffic and one or more radios (commonly 2.4 GHz and 5 GHz, with 6 GHz on newer models). Each radio on each band is its own cell with its own channel.

### In practice
Check which kind of AP you have before you touch it. A lightweight AP shows almost nothing on its own web page, because it takes everything from the controller. An autonomous AP has a full management interface.

On the switch, confirm that the AP is connected and powered:

```text
Switch# show power inline gigabitEthernet 1/0/10
Switch# show cdp neighbors gigabitEthernet 1/0/10 detail
```

`show power inline` shows the watts the port gives the AP. CDP (or LLDP) shows the AP's name and model, which helps you find the right cable.

### Common mistakes
- Treating an AP as a router and giving clients a different subnet from the wired VLAN without any routing.
- Using a PoE switch port that cannot supply enough power. The AP boots but turns off a radio or runs in a reduced mode.
- Configuring a lightweight AP on its own and wondering why settings reset when it joins the controller.
- Not labelling the AP with its name and switch port.

### Key terms
- **Access point (AP)**: the device that bridges Wi-Fi clients to the wired network.
- **Autonomous AP**: an AP that holds its own configuration.
- **Lightweight AP**: an AP managed by a controller.
- **CAPWAP**: the protocol a lightweight AP uses to talk to its controller.
- **PoE**: power delivered over the Ethernet cable.

## Lesson 2: Controller-based and cloud-managed Wi-Fi

There are three common ways to manage many APs. Each trades control, cost and dependence on a connection.

### Key ideas
- **Autonomous**: each AP is configured on its own. It suits one or two APs. Beyond that, settings drift, and nothing coordinates channels or power between APs.
- **Controller-based**: a WLC manages all the APs. You set up an SSID once and every AP gets it. The controller also chooses channels and power automatically (radio resource management, RRM), supports **roaming** between APs and gives one place to see all clients and problems. The controller can be a physical appliance, a virtual machine, or built into a switch or an AP (an **embedded** controller for small sites).
- **Cloud-managed**: the controller functions run in a vendor's cloud and you manage through a web dashboard. APs are added by serial number and configure themselves when they connect. There is usually a recurring licence, and the APs may stop being manageable, or stop working in some designs, when a licence expires.
- A useful way to think about a controller: the **control plane** (configuration, authentication decisions, RRM) and the **data plane** (the client traffic itself). In a controller design the data plane can be **tunnelled** to the controller over CAPWAP, so all client traffic goes through it. In a cloud design client traffic normally goes straight from the AP to the local network, and only management traffic goes to the cloud.
- Tunnelling to a central controller makes roaming easy and policy central, but the controller becomes a traffic bottleneck and a single point of failure, so large networks run controllers in pairs.
- **Local switching** (Cisco FlexConnect) puts client traffic straight on the local switch at a branch, and uses the controller only for management. It lets a branch keep working over a slow or broken WAN link.
- The choice depends on size, number of sites, staff and budget: autonomous for a handful of APs, a controller for a single large site or a campus, cloud for many small sites with little local IT staff.

### In practice
A company has one head office with 60 APs and 12 small shops. A good design is a pair of controllers at the head office for the campus and either FlexConnect from those controllers or a cloud-managed system for the shops. Whatever the choice, record which AP is in which place and where it gets management from.

On a Cisco IOS XE controller, these commands show the state of the APs and the networks:

```text
WLC# show ap summary
WLC# show wlan summary
WLC# show wireless client summary
```

`show ap summary` lists each AP, its model, IP address and whether it has joined. An AP that does not appear has not joined the controller, so check DHCP, routing and ports 5246 and 5247 (UDP).

### Common mistakes
- Choosing autonomous APs because they are cheap, then running out of time to manage them as the network grows.
- Forgetting the cloud licence renewal date.
- Sending all branch traffic through a central controller over a slow WAN when local switching would do.
- Running a single controller with no backup.
- Not giving APs a way to find the controller. A lightweight AP needs an IP address from DHCP, then a discovered controller, for example through DHCP option 43 or DNS.

### Key terms
- **WLC**: wireless LAN controller, the device that manages lightweight APs.
- **RRM**: radio resource management, automatic channel and power choices.
- **Control plane / data plane**: management decisions versus the user traffic itself.
- **Tunnelling**: wrapping client traffic and sending it to the controller.
- **FlexConnect**: Cisco's local switching mode for branch APs.

## Lesson 3: SSIDs and VLAN mapping

An SSID is the name users see. The VLAN behind it decides where their traffic goes.

### Key ideas
- An **SSID** (service set identifier) is the Wi-Fi network name, up to 32 bytes. A **BSSID** is the identifier of one radio of one AP for one SSID, and it looks like a MAC address. One SSID can have many BSSIDs, one for each AP radio that broadcasts it.
- Clients choose an SSID, not an AP. If many APs broadcast the same SSID with the same security settings, the client sees one network and can roam between them. That group of APs is an **extended service set (ESS)**.
- On the wired side, each SSID is mapped to a VLAN. A device that joins `Staff` is placed in the staff VLAN, and one that joins `Guest` is placed in the guest VLAN. This is where the policy starts: the firewall or a router with access lists treats VLANs differently.
- An AP can broadcast several SSIDs from one radio, each mapped to its own VLAN, so one AP can serve staff, guests and devices at once.
- Each SSID costs airtime. Every SSID sends its own beacon frames, usually at the lowest data rate, so more SSIDs mean less capacity for real traffic. Three or four SSIDs per AP is a sensible limit, even when the hardware allows more.
- The switch port for an AP must carry every VLAN the AP serves. In **local switching** (autonomous or FlexConnect), the port is an **802.1Q trunk** with the SSIDs' VLANs allowed. The AP's own management address lives in a native or management VLAN.
- In a design where client traffic is tunnelled to a controller (local mode), the AP's port needs only an **access** port in the AP's management VLAN, because the client VLANs exist at the controller.
- The AP does not do DHCP for clients unless it is set up to. Each VLAN needs a DHCP scope and a gateway on the wired network.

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

Then verify that the VLANs are really allowed on the link:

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

### Key terms
- **SSID**: the Wi-Fi network name.
- **BSSID**: the identifier of one SSID on one AP radio.
- **ESS**: a set of APs sharing one SSID so that clients can roam.
- **VLAN mapping**: tying an SSID to a VLAN.
- **Trunk**: a link carrying several VLANs, tagged with 802.1Q.

## Lesson 4: AP placement basics

Good design starts with where the APs go. Placement problems are hard to fix later with settings.

### Key ideas
- Design for **capacity** and **coverage**. Coverage means a usable signal everywhere. Capacity means enough airtime for the number of users and the work they do. Offices with many people usually need more APs with lower power, not fewer APs at full power.
- Mount APs on the **ceiling** where possible, in the open, pointing the radio's pattern down at the users. Avoid closets, ceiling spaces above metal ducts, behind metal cabinets and tucked into corners.
- Aim for a signal of about **-67 dBm or better** wherever users work, with enough overlap between cells for roaming. Many designs allow roughly 15 to 20 per cent overlap between neighbouring cells, but follow your vendor's guide.
- Neighbouring APs on the same channel share airtime. Plan channels so that adjacent cells do not use the same one. On 2.4 GHz use the non-overlapping channels 1, 6 and 11, and on 5 GHz use more channels, as covered in Module 31.
- More power is not better. A high-power AP is heard far away but the client's weaker radio cannot answer, and it interferes with other cells. Controllers adjust power with RRM, and on autonomous APs you set it by hand.
- Walls, lifts, kitchens, glass and large metal objects change coverage. Warehouses with metal racking and high ceilings, and open-plan offices, are very different designs.
- Each AP needs a cable run (up to 100 m for twisted pair), a PoE port and a patch panel label. Cable and switch ports are often the real limit on where an AP can go.
- A predictive plan made on screen is a start. A **site survey** after installation checks it against reality (Module 34 covers this).

### In practice
For a 20 m by 30 m open office with about 60 users, start with a plan on the floor drawing: one AP per roughly 100 to 150 m² for office use, higher density for conference rooms. Mark each AP, give it a name (for example `AP-F1-01`) and note its port. Then mount the APs temporarily, walk the floor with a laptop and measure the signal on both bands:

```powershell
netsh wlan show interfaces
```

Record the signal and the channel at each spot and adjust before drilling permanent mounts. Treat the area per AP as a starting point and confirm it with measurements.

### Common mistakes
- Placing APs where cables are easy, such as the comms room, instead of where users are.
- Setting every AP to the same channel and the maximum power.
- Counting coverage but not capacity, so a conference room with 40 people has one AP.
- Mounting APs on metal or above metal grids.
- Not allowing for the 100 m cable limit.

### Key terms
- **Coverage**: the area with a usable signal.
- **Capacity**: the amount of traffic the APs can carry.
- **Cell**: the area one AP radio serves.
- **Co-channel interference**: neighbouring cells sharing a channel and competing for airtime.
- **Overlap**: the shared edge of two cells that makes roaming smooth.

## Lesson 5: Guest networks

Visitors need internet access, and that access must not become a way into your network.

### Key ideas
- A guest network is a separate SSID mapped to its own **VLAN and subnet**, with no route to internal servers. The simplest rule: guests may reach the internet, and nothing private.
- The firewall or router enforces it with access lists or firewall rules: allow DHCP and DNS, allow web and other internet traffic, and deny traffic to your private address ranges (10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16).
- Many designs add a **captive portal**: a web page shown on first connection, to accept terms, enter a voucher or a sponsor's approval. The portal controls access and records who agreed, but it does not encrypt the traffic.
- Turn on **client isolation** (peer-to-peer blocking), so guest devices cannot reach each other. A phone in the guest network should not be able to scan a visitor's laptop.
- Limit the damage a guest can do: set a **rate limit** per client or per SSID, so one person streaming video cannot take the office's internet link, and a short session timeout.
- In a controller design with several sites or a DMZ, guest traffic is often tunnelled to an **anchor controller** in the DMZ, so it never touches the internal switches.
- An open guest SSID has no encryption. Better options are a shared passphrase (WPA2 or WPA3 Personal) with a regularly changed key, or **Enhanced Open** (OWE) where supported. Module 33 covers wireless security.
- Staff devices must not join the guest network by habit. Keep staff on an authenticated SSID, and monitor which SSID each device uses.
- Keep legal and policy needs in mind: terms of use, logging and data retention depend on the country and the organisation, so ask your policy owner.

### In practice
The guest rules on the firewall protecting the guest VLAN 30 (10.20.30.0/24) read like this, in plain order:

```text
1. Allow  10.20.30.0/24 -> DHCP and DNS servers (UDP 67/68, UDP/TCP 53)
2. Deny   10.20.30.0/24 -> 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16
3. Allow  10.20.30.0/24 -> any (internet)
```

The deny rule sits above the allow-all, and the order matters. Test it by joining the guest SSID and trying to reach an internal address:

```powershell
Test-NetConnection 10.20.10.5 -Port 445
Test-NetConnection example.com -Port 443
```

The first must fail, and the second must succeed. Test on every site where guests connect.

### Common mistakes
- Putting guests on the staff VLAN and relying on a different password.
- A deny rule below the allow-all rule, so it is never reached.
- Allowing the guest DNS server to be the internal one, which can reveal internal names.
- No rate limit, so guests slow the business.
- Forgetting that a captive portal alone does not isolate guests from the internal network.

### Key terms
- **Guest network**: a separate, restricted network for visitors.
- **Captive portal**: a web page that visitors must complete before they get access.
- **Client isolation**: blocking wireless clients from reaching each other.
- **Rate limit**: a cap on the bandwidth a client or SSID may use.
- **Anchor controller**: a controller in the DMZ that terminates guest traffic.
