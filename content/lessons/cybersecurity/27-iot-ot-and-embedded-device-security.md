# Module 27: IoT, OT and Embedded Device Security

Offices and factories are full of small computers that nobody thinks of as computers: IP cameras, printers, smart displays, badge readers, building controllers and machines on a production line. They run real operating systems and talk on the network, but they rarely get patched, cannot run security agents and are often installed by someone outside IT. This module explains what these devices are, why they are hard to secure, the weaknesses attackers use, how to find them and isolate them, how to maintain and monitor them, and why operational technology needs extra care. It is about defending devices you own or are responsible for.

## Lesson 1: What IoT, OT and ICS devices are and why they are hard to secure

Not every networked device is a laptop or a server. Three overlapping groups matter to a defender.

### Key ideas
- **IoT (Internet of Things)** devices are everyday things with a network connection: cameras, smart displays, thermostats, badge readers, printers and sensors.
- **OT (operational technology)** is the hardware and software that monitors or controls physical processes, such as heating and cooling, lifts, water treatment, power and manufacturing.
- **ICS (industrial control systems)** are a kind of OT. Typical parts are **PLCs** (programmable logic controllers that run a machine), **HMIs** (human-machine interfaces, the screens operators use) and **SCADA** systems that supervise many sites.
- An **embedded device** is a computer built into a product, usually with fixed firmware and no way for the user to install software.
- These devices are hard to secure for common reasons: they cannot run endpoint agents, they have weak or fixed credentials, updates are rare or manual, vendors stop supporting them, and they often stay in service for ten years or more.
- Many were designed for closed networks and trust anyone who can reach them. Industrial protocols such as Modbus were created without authentication.
- Ownership is unclear. Facilities, a vendor or a department may buy and install a device without IT knowing, so nobody patches it.
- The impact differs from IT: a compromised camera exposes video, but a compromised controller can affect equipment and people.

### In practice
- When a new device type appears, ask four questions: who owns it, what does it talk to, what credentials does it use and how is it updated?
- A defender's first aim with these devices is not to install security on them but to **control what can reach them and what they can reach**.
- The 2016 Mirai botnet is a well-known example of the risk. It took over large numbers of internet-facing cameras and routers that still had factory-default logins, then used them for denial-of-service attacks.

### Common mistakes
- Treating IoT devices as harmless because they are "just a printer".
- Assuming a device is safe because it is on the internal network.
- Letting each department buy connected devices with no IT review.
- Applying normal IT assumptions to OT, such as rebooting freely to patch.

### Key terms
- **IoT**: everyday devices with a network connection.
- **OT**: technology that monitors or controls physical processes.
- **ICS / PLC / HMI / SCADA**: industrial control systems and their controllers, operator screens and supervisory software.
- **Embedded device**: a computer built into a product with fixed firmware.

## Lesson 2: Common weaknesses: default credentials, old firmware, open services

Attackers do not need clever techniques against most of these devices. The same few weaknesses appear again and again, which also makes them easy to check for.

### Key ideas
- **Default credentials**: devices ship with a known username and password, such as `admin` / `admin`, printed in public manuals. Anyone who can reach the login page can try them.
- **Old firmware**: **firmware** is the software built into a device. Known vulnerabilities, listed in public databases such as the CVE list and CISA's Known Exploited Vulnerabilities catalogue, stay open for years if the device is never updated.
- **Unnecessary open services**: many devices expose **Telnet** (an unencrypted remote login on port 23), FTP, an old web interface over HTTP, or SNMP with a default community string such as `public`. Each is another way in.
- **Unencrypted protocols** let anyone on the path read or change the traffic, including passwords.
- **Exposure to the internet**: a device that is reachable from outside, through a port forward or UPnP (a protocol that lets devices open firewall ports automatically), can be found by search engines that index internet-connected devices, such as Shodan.
- **Hard-coded or shared credentials** built into firmware cannot be changed by the owner at all.
- **Weak supply chain and no support**: a vendor may be unreachable, may never publish fixes or may stop supporting a product.
- NIST's guidance for manufacturers (NISTIR 8259) lists what a secure device should offer, such as a way to update software, a way to change credentials and the ability to turn off unneeded services. It is a useful checklist when choosing what to buy.

### In practice
- Check your own devices for open services with Nmap, only on networks you are authorised to scan. This finds the management ports of devices on one subnet:

```bash
nmap -sV -p 21,22,23,80,443,554,8080 192.168.50.0/24
```

- Any result showing port 23 open on a camera or printer is a finding to fix by disabling Telnet or moving the device behind a restriction.
- Change factory credentials on installation, and store the new unique password in the password manager rather than reusing one across devices.
- Block inbound port forwards to these devices at the firewall, and disable UPnP on the router.
- Search for a device's model in the vendor's security advisories and in the CVE list before deploying it.

### Common mistakes
- Leaving the default login in place because the device "is only on the LAN".
- Using one shared password for every camera.
- Scanning production OT equipment aggressively without permission, which can crash fragile devices (see lesson 5).
- Never checking whether the vendor still issues updates.

### Key terms
- **Default credentials**: the factory username and password for a device.
- **Firmware**: software built into a device's hardware.
- **UPnP**: a protocol that lets devices open ports on a router automatically.
- **Shodan**: a search engine that indexes internet-connected devices.

## Lesson 3: Inventory and isolating devices on their own network segment

You cannot protect devices you do not know about, and for devices that cannot protect themselves, the network does the work.

### Key ideas
- An **asset inventory** records every device: what it is, make and model, firmware version, location, IP and MAC address, owner, purpose and how it is managed.
- **Discovery** combines sources: DHCP leases, the switch's MAC address table, ARP tables, a network scan and, best of all, physical walk-rounds and purchasing records. A MAC address prefix (the OUI) identifies the maker.
- **Segmentation** puts devices that share a risk profile on their own network, usually a **VLAN** (a virtual LAN on the switch) with its own subnet, so a compromised camera cannot reach file servers or laptops.
- Control traffic between segments with a firewall or router **access control list (ACL)**. Use **default deny**: allow only what the device needs, such as camera streams to the recording server, and nothing to the user network.
- Block these devices from initiating connections to the internet unless they need a vendor cloud service, and then allow only that destination.
- Where a device supports it, use **802.1X** or MAC-based port security so an unknown device cannot simply plug in. MAC addresses can be spoofed, so treat that as a speed bump, not as proof of identity.
- Segmentation limits the blast radius but does not fix the device's weaknesses.

### In practice
- List devices seen on the network from a Linux host on the same subnet, in a lab or your own network:

```bash
sudo nmap -sn 192.168.50.0/24
ip neigh show
```

- On a Cisco switch, put a camera port into its own VLAN (VLAN 50 is an example number):

```text
vlan 50
 name IOT-CAMERAS
interface GigabitEthernet0/12
 switchport mode access
 switchport access vlan 50
```

- Then permit only the traffic the cameras need. This ACL, applied to the camera VLAN's interface, allows video to one recording server and blocks the rest of the internal network:

```text
ip access-list extended IOT-CAMERAS-IN
 permit tcp 192.168.50.0 0.0.0.255 host 192.168.10.20 eq 443
 permit udp 192.168.50.0 0.0.0.255 any eq 123
 deny   ip 192.168.50.0 0.0.0.255 192.168.0.0 0.0.255.255
 deny   ip any any log
```

- Document each rule with the device it serves, so a later admin knows why it exists.

### Common mistakes
- Building the inventory once and never updating it.
- Creating the VLAN but allowing all traffic between it and the user network.
- Forgetting that DNS and time (NTP) must be allowed or the devices stop working.
- Trusting a device's reported name or MAC address as proof of what it is.

### Key terms
- **Asset inventory**: the maintained list of devices and their details.
- **VLAN**: a virtual network created on a switch to separate traffic.
- **ACL**: an ordered list of rules that permit or deny traffic.
- **Default deny**: block everything except what is explicitly allowed.

## Lesson 4: Patching and monitoring devices that cannot run agents

Without an agent, you cannot ask the device what is wrong. You manage the risk from the outside and watch the traffic.

### Key ideas
- **Firmware updates** need a process: subscribe to the vendor's security advisories, record each device's version, test on one device first, schedule a maintenance window and keep a way to roll back, since a failed update can leave a device unusable.
- Only install firmware downloaded from the vendor's official site, and check the published hash or digital signature if the vendor provides one.
- When no patch exists or one is not possible, use **compensating controls**: isolate the device further, disable unused services, restrict who can manage it, and plan its replacement.
- Set an **end-of-life** rule for the purchase: a device the vendor no longer updates is retired on a date.
- **Credential management** means unique, strong passwords per device, stored in a password manager or vault and changed when staff who knew them leave.
- **Monitoring from the network** compensates for having no agent. Watch for a device talking to new destinations, using new ports, moving unusual volumes or starting to scan other hosts. A camera should talk to one recording server, not to the internet.
- Sources include firewall logs, DNS logs, NetFlow data and a network sensor on a mirror (SPAN) port, running a tool such as Zeek or Suricata.
- Send device logs, where they exist, to the central log collector. Many devices can send **syslog**.
- Know a device's normal behaviour first. A **baseline** turns "unusual" into something you can alert on.

### In practice
- Record, for each device, the firmware version and the next review date, in the inventory.
- A simple firewall-log search for a camera VLAN reaching the internet might look like this on a Linux log collector:

```bash
grep 'SRC=192.168.50.' /var/log/firewall.log | grep -v 'DST=192.168.10.20' | head
```

- Any camera traffic that is not to the recording server is worth investigating.
- Subscribe to CISA advisories and to the vendor's notification list, and check the CISA Known Exploited Vulnerabilities catalogue for the models you own.

### Common mistakes
- Updating every device at once without testing.
- Using firmware from a forum or unofficial mirror.
- Assuming "no agent" means "no monitoring".
- Not planning replacement, so an unsupported device lives on for a decade.

### Key terms
- **Compensating control**: a protection used when the preferred fix is not possible.
- **End-of-life (EOL)**: the date the vendor stops supporting a product.
- **SPAN port**: a switch port that receives a copy of other ports' traffic.
- **Baseline**: a record of normal behaviour to compare against.

## Lesson 5: OT safety and availability priorities, and when to call specialists

In an office, security usually puts confidentiality first. In operational technology, the priorities are different, and the first one is people.

### Key ideas
- In IT the usual order is confidentiality, integrity, availability. In OT the order is commonly reversed: **safety** and **availability** come first, because a stopped process can cause danger, damage or a stopped factory.
- Never do something to an OT system just because it is routine in IT. A vulnerability scan, an unplanned reboot or an automatic patch can halt a process or crash a controller that was not built to cope.
- OT systems have maintenance windows that may come once or twice a year, and changes need approval from the plant or operations team.
- The **Purdue model** describes layers of an industrial network from the physical process up to the business network. The key lesson is that the corporate IT network and the control network should be separated, with a controlled boundary, often called a demilitarised zone (DMZ), between them.
- IEC 62443 is the main international standard family for industrial security, and NIST SP 800-82 is NIST's guide to OT security. Both are good starting points for a reading list.
- **Passive monitoring** (listening to a mirrored copy of traffic) is preferred to active scanning in OT, because it adds no load to the devices.
- Remote access to OT should be tightly controlled: multi-factor authentication, a jump host, logging, and approval for each session.
- A security person is not the expert on a plant's process. Engineers and the vendor are. Security supports them and does not override them.

### In practice
- Before touching anything in a plant or building system, find the owner, ask what is safe to do and get written agreement on the plan.
- Call specialists when you meet: a safety system, a medical device, a process you do not understand, a vendor-managed controller or any sign of an active compromise on OT equipment. Escalate to the incident response lead and to the operations owner together.
- Follow your incident response plan, and agree in advance who can authorise taking an OT system offline.

### Common mistakes
- Running an active scanner across the control network without agreement.
- Pushing IT patches to controllers on the IT schedule.
- Connecting the control network to the corporate network for convenience.
- Acting alone on a suspected OT compromise instead of involving operations.

### Key terms
- **Safety**: protection of people and equipment from harm, the first OT priority.
- **Purdue model**: a layered reference model for industrial networks.
- **DMZ**: a controlled buffer zone between two networks.
- **Passive monitoring**: observing copied traffic without sending any.
