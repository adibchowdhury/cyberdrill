# Module 29: IoT, OT and Embedded Device Security

Offices and factories are full of small computers that nobody thinks of as computers: IP cameras, printers, smart displays, badge readers, building controllers and machines on a production line. They run real operating systems and talk on the network, but they rarely get patched, cannot run security agents and are often installed by someone outside IT. This module explains what these devices are, why they are hard to secure, the weaknesses attackers use, how to find them and isolate them, how to maintain and monitor them, and why operational technology needs extra care. It is about defending devices you own or are responsible for.

The lessons follow one made-up company, Brightwater Packaging, which has an office and a small packing line. Its devices and addresses are examples, not real systems.

## Lesson 1: What IoT, OT and ICS devices are and why they are hard to secure

Until now this path has mostly dealt with laptops, servers and the accounts people use on them. Those machines share a useful trait: you can install software on them, so you can add an antivirus, a logging tool or a patch agent. Many of the networked things in a building are not like that. After this lesson you should be able to name the main kinds of non-traditional device, explain why the usual security tools do not fit them, and describe what a defender does instead.

### Three kinds of device that are not laptops

Picture the Brightwater Packaging site. In the office there are 14 IP cameras, a networked label printer and a badge reader on the front door. On the packing line, a small controller counts boxes and tells a conveyor belt when to stop. Each of these is a computer, but they fall into different groups.

The **Internet of Things (IoT)** is the name for everyday objects that have a network connection: cameras, printers, smart displays, thermostats, badge readers and sensors. They exist to do one job and happen to be on the network.

**Operational technology (OT)** is hardware and software that watches or controls physical processes: heating and cooling, lifts, water treatment, power distribution and manufacturing. The difference from IoT is what a failure means. A printer that stops costs someone a delay. A controller that misbehaves can damage equipment or hurt people.

**Industrial control systems (ICS)** are the kind of OT used in industry. Their usual parts are a **PLC** (programmable logic controller), a rugged computer that runs a machine by reading sensors and switching motors or valves; an **HMI** (human-machine interface), the screen an operator uses to see and adjust the process; and **SCADA** (supervisory control and data acquisition), software that gathers data from many controllers, often across several sites. At Brightwater, the box-counting controller is a PLC, and the touchscreen beside the conveyor is an HMI.

All of these are usually **embedded devices**: a computer built into a product, running **firmware**, which is software stored in the device itself and normally changed only by the manufacturer's update. The owner cannot install programs on it the way they would on a laptop.

### Why the usual defences do not fit

On a laptop you might install an endpoint agent, apply monthly patches and sign in with a personal account. Each of these fails on a typical embedded device, for reasons that repeat across almost every product.

First, there is nowhere to put an agent. The firmware is closed and the vendor does not allow extra software. Second, credentials are often weak or fixed. Many cameras ship with the same username and password on every unit, and some have a login built into the firmware that the owner cannot change. Third, updates are rare and manual. Someone has to download a file from the vendor and upload it to each device, and many owners never do. Fourth, support ends. A vendor may stop issuing fixes after a few years, but the device stays in service for ten years or more, because a conveyor controller costs a lot and works fine.

Age also explains a fifth problem. Many industrial devices were designed for closed networks, where only trusted equipment was ever connected. Modbus, a protocol from the 1970s that is still widely used to read and write values in controllers, has no login at all: any machine that can reach the controller can send it a command, and the controller obeys. When such a device is later connected to an office network, a design that assumed a locked room is suddenly exposed.

The last problem is organisational. The facilities team may buy the cameras, the vendor may install the building controller, and a department may plug in a smart display. IT may never hear about it, so nobody patches it, and nobody is listed as its owner.

### What a defender does instead

If you cannot secure the device itself, you control the world around it. The first aim is not to install security on the device but to decide **what can reach it and what it can reach**. A camera should accept connections from the recording server and talk to nothing else. If it is compromised, the damage then stays small.

For any new device type, ask four questions before it goes on the network. Who owns it and will answer when something is wrong? What does it need to talk to? What credentials does it use, and can they be changed? How is it updated, and until when will the vendor supply updates? The answers decide how the device is placed, watched and eventually replaced, which the next lessons cover step by step.

The impact also differs between categories, and that shapes how careful you must be. A hijacked camera exposes video and can be used as a stepping stone. A hijacked controller can change what a physical machine does. Keep that gap in mind, because lesson 5 shows how it changes the rules for testing and patching.

### A real example of the risk

In 2016 a botnet called Mirai showed what neglected devices can do. It scanned the internet for cameras, home routers and similar equipment that accepted Telnet, then tried a short list of factory-default usernames and passwords. It took over large numbers of devices and used them to flood targets with traffic in denial-of-service attacks. No flaw in the devices needed discovering; the owners had simply never changed the factory login. The next lesson lists these weaknesses so you can check for them.

### In practice

- Start a device register with the four questions above. Even a spreadsheet with owner, purpose, credentials location and update method is better than nothing.
- When the facilities manager says they bought new smart displays, ask for the model and the vendor's support period before they are installed, not after.
- When an alert mentions an unfamiliar device, look up its owner first, because the owner knows what normal looks like.

### Common mistakes

- Treating IoT devices as harmless because they are "just a printer". A compromised printer is a computer inside your network.
- Assuming a device is safe because it is on the internal network. Anything that can reach it can try to use it.
- Letting each department buy connected devices with no IT review.
- Applying normal IT assumptions to OT, such as rebooting freely to patch.

### Key ideas

- IoT devices are everyday objects with a network connection. OT monitors or controls physical processes. ICS is OT used in industry, made of PLCs, HMIs and SCADA.
- Embedded devices run fixed firmware, so you cannot install an agent on them.
- They are hard to secure because of weak or fixed credentials, rare updates, short vendor support, long service life, protocols without authentication and unclear ownership.
- The defender's main tool is control of what can reach the device and what it can reach.
- A failure in OT can affect equipment and people, not just data.

### Key terms

- **IoT**: everyday devices with a network connection.
- **OT**: technology that monitors or controls physical processes.
- **ICS**: industrial control systems, the OT used in industry.
- **PLC**: a rugged controller that runs a machine from sensor readings.
- **HMI**: the screen an operator uses to see and adjust a process.
- **SCADA**: software that supervises many controllers, often across sites.
- **Embedded device**: a computer built into a product, running fixed firmware.
- **Firmware**: software stored in a device and changed only by an update.

## Lesson 2: Common weaknesses: default credentials, old firmware, open services

Attackers rarely need clever techniques against these devices. A short list of weaknesses appears again and again, which has one useful side effect for you: they are easy to look for. By the end of this lesson you should recognise each weakness, know how it is abused, and be able to check your own devices for it.

### Credentials the vendor chose for you

Most devices leave the factory with a standard administrator login such as `admin` with the password `admin`, or a blank password. The login is printed in the public manual, so anyone can look it up. Anyone who can reach the device's login page can try it, and if the owner never changed it, it works.

Some devices are worse: the vendor built a **hard-coded credential** into the firmware, a login the owner cannot see or change. If it leaks, every device of that model is open until the vendor ships a fix. Sharing is a milder form of the same mistake. If every one of Brightwater's 14 cameras uses the same password, then learning it from one camera opens all of them.

The fix has three parts. Change the factory login when you install the device. Give each device its own strong password and keep it in a password manager. When a device offers no way to change a fixed login, treat it as permanently exposed and rely on the network controls from lesson 3.

### Old firmware and known vulnerabilities

A **vulnerability** is a flaw an attacker can use. When researchers or vendors find one, it receives a **CVE** number, a public identifier such as `CVE-2021-12345` that lets everyone refer to the same flaw. CISA, the United States cybersecurity agency, also publishes the **Known Exploited Vulnerabilities (KEV) catalogue**, a list of flaws that attackers are confirmed to be using right now.

The trouble is time. A flaw announced today in a camera's firmware stays open until somebody installs the fixed version, and for many embedded devices that never happens. Years later, the flaw is documented in detail and automated tools look for it. Before you buy a device, search its model in the vendor's security advisories and in the CVE list. If the vendor has never published an advisory, that can mean the product is secure, or it can mean nobody is looking, so ask what the update policy is.

### Services that should not be listening

A **service** is a program that waits for connections on a numbered **port**. Devices often switch on far more than they need. The ones to look for are these.

| Service | Port | Why it is a problem |
| --- | --- | --- |
| Telnet | 23/TCP | Remote login with no encryption, so the password crosses the network in readable form. Rarely needed today. |
| FTP | 21/TCP | File transfer that also sends passwords in readable form. |
| HTTP web interface | 80/TCP | The management page works, but passwords and settings are readable on the path. HTTPS on 443 is the safer form. |
| SNMP | 161/UDP | A protocol for reading device status. Versions 1 and 2c use a shared "community string" that is often left as `public`, and anyone who knows it can read, and sometimes change, settings. |
| RTSP | 554/TCP | The standard way cameras stream video. Sometimes open with no login at all. |

Each open service is another way in, and a device that does not need a service should have it turned off. Unencrypted protocols also let anyone positioned between you and the device read or change the traffic, including the passwords. SNMP deserves a special mention: version 3 adds real authentication and encryption, so if a device supports it, use version 3 and drop the community string. Which services a device really needs is something you learn from its manual and from the vendor, so ask before switching things off, and test that the device still does its job afterwards.

### Devices facing the internet

The worst case is a device that can be reached from the internet. This happens when someone sets up a **port forward** on the router so they can watch their cameras from home, or when the device uses **UPnP**, a protocol that lets devices ask the router to open ports for them automatically, without the owner noticing. Search engines such as **Shodan** continuously scan the internet and index what answers, including cameras and industrial controllers, so an exposed device is found quickly by anyone who looks. Mirai found its victims this way.

### Choosing better devices

NIST publishes guidance for manufacturers of IoT products: NISTIR 8259, Foundational Cybersecurity Activities for IoT Product Manufacturers (revised in April 2026), and NISTIR 8259A, the IoT Device Cybersecurity Capability Core Baseline. Their themes also make a useful buying checklist: can the device be identified, can its settings be changed, does it protect its data, can access be limited, can its software be updated, and can it report on its own state? A product that fails the update or credential questions will cost you more later. Put these questions into purchasing, because it is far cheaper to refuse a poorly designed device before it is installed than to defend it for ten years. Ask the vendor how it handles reports of new flaws, how long it promises updates, and whether the device can run without any connection to the vendor's cloud. Their answers tell you as much as the data sheet. A written answer also gives you something to point to later if the vendor drops support earlier than promised.

### In practice

- Check your own devices for open services with Nmap, a tool that tries ports and reports which answer. Run it only against networks you are authorised to scan. This command checks the management ports on the camera subnet:

```bash
nmap -sV -p 21,22,23,80,443,554,8080 192.168.50.0/24
```

`-sV` asks each open port what software it runs, and `-p` lists the ports to test. A result for one camera might look like this:

```text
Nmap scan report for 192.168.50.23
PORT     STATE  SERVICE  VERSION
21/tcp   closed ftp
22/tcp   closed ssh
23/tcp   open   telnet   BusyBox telnetd
80/tcp   open   http     lighttpd 1.4.35
443/tcp  closed https
554/tcp  open   rtsp
8080/tcp closed http-proxy
```

This camera offers Telnet and an HTTP-only web page and has no HTTPS. Disable Telnet in its settings, or if that is impossible, block port 23 to it on the network.
- Block inbound port forwards to these devices at the firewall and turn UPnP off on the router.
- Search each model in the vendor's advisories and the CVE list before deployment.

### Common mistakes

- Leaving the default login in place because the device "is only on the LAN".
- Using one shared password for every camera.
- Scanning production OT equipment aggressively without permission, which can crash fragile devices (lesson 5 explains why).
- Never checking whether the vendor still issues updates.

### Key ideas

- Factory logins are public, so unchanged defaults are the most common way in. Hard-coded logins cannot be changed by the owner at all.
- A CVE number identifies a known flaw. The KEV catalogue lists the ones attackers are using. Old firmware leaves them open.
- Telnet, FTP, plain HTTP and SNMP with a default community string are services to switch off or restrict.
- A device reachable from the internet, through a port forward or UPnP, is found quickly by search engines such as Shodan.
- Scan only what you are authorised to scan. NIST's IoT guidance (NISTIR 8259 and 8259A) is a good source for a buying checklist.

### Key terms

- **Default credentials**: the factory username and password for a device.
- **Hard-coded credential**: a login built into firmware that the owner cannot change.
- **CVE**: a public identifier for one known vulnerability.
- **KEV catalogue**: CISA's list of vulnerabilities known to be exploited.
- **UPnP**: a protocol that lets devices open ports on a router automatically.
- **Shodan**: a search engine that indexes internet-connected devices.

## Lesson 3: Inventory and isolating devices on their own network segment

You cannot protect devices you do not know about, and for devices that cannot protect themselves, the network has to do the work. This lesson covers both halves: finding every device, then fencing them in. By the end you should be able to build a basic inventory, explain how a VLAN and an access list isolate a group of devices, and read the configuration that does it.

### You cannot protect what you have not listed

An **asset inventory** is a maintained list of every device with the details needed to manage it: what it is, make and model, firmware version, location, IP address, **MAC address** (the hardware address of its network port), owner, purpose and how it is updated. Without it, you cannot tell which devices a new vulnerability affects, or which ones are missing from your plans.

No single source finds everything, so combine several. The **DHCP server**, which hands out IP addresses, keeps a lease list of what has asked for one. The switch keeps a MAC address table of what is plugged into each port. A network scan finds what answers. The first three characters of a MAC address, called the **OUI**, identify the manufacturer, which helps you guess what an unknown device is. Finally, walk the building and check purchasing records, because devices that rarely talk are missed by every network tool. Brightwater's inventory might start with 14 cameras at 192.168.50.11 to .24, the label printer and the badge reader, all found this way.

### Fencing devices in with segmentation

**Segmentation** means splitting a network into separate parts and controlling traffic between them, which module 22 covered in general. For these devices, the usual tool is a **VLAN**, a virtual network created on a switch: ports in VLAN 50 behave as if they are on their own switch, with their own subnet, even though they share hardware with other ports. Put the cameras in VLAN 50 and give it the subnet 192.168.50.0/24. A camera that is compromised can now talk only to what the rules allow, not to file servers or laptops.

A VLAN on its own separates nothing, because the router can still pass traffic between VLANs. The rules come from an **access control list (ACL)**, an ordered list of permit and deny statements that a router or firewall checks from the top, stopping at the first match. Use **default deny**: allow only what the device needs, and drop everything else. A camera needs to send video to the recording server and ask for the time and DNS answers. It does not need to reach the user network, and it usually does not need the internet. If it truly needs a vendor cloud service, allow that one destination only.

If the switch supports **802.1X** (a standard that makes a device authenticate before it gets network access) or MAC-based port security, an unknown device cannot simply be plugged in. MAC addresses can be faked, so treat this as a speed bump, not proof of identity.

### Reading the configuration

The configuration below, in Cisco IOS syntax, creates the VLAN and puts one switch port into it. VLAN 50 is just the number chosen for this example.

```text
vlan 50
 name IOT-CAMERAS
interface GigabitEthernet0/12
 switchport mode access
 switchport access vlan 50
```

`switchport mode access` makes the port carry one VLAN only, and the last line assigns it to VLAN 50. Next comes the ACL. In an extended ACL the source and destination are written as an address and a **wildcard mask**, where `0.0.0.255` means "any value in the last number", so `192.168.50.0 0.0.0.255` covers the whole camera subnet.

```text
ip access-list extended IOT-CAMERAS-IN
 permit tcp 192.168.50.0 0.0.0.255 host 192.168.10.20 eq 443
 permit udp 192.168.50.0 0.0.0.255 host 192.168.10.5 eq 53
 permit udp 192.168.50.0 0.0.0.255 host 192.168.10.5 eq 123
 deny   ip 192.168.50.0 0.0.0.255 192.168.0.0 0.0.255.255
 deny   ip any any log
interface Vlan50
 ip access-group IOT-CAMERAS-IN in
```

Read the entries top to bottom. The first line sends video to the recording server at 192.168.10.20 over HTTPS. The next two allow DNS and NTP (time) to an internal server at 192.168.10.5, because devices that cannot look up names or set their clocks tend to fail in odd ways. The `deny` lines block the rest of the internal network and everything else, and `log` records each blocked attempt, which is useful evidence. Applying the list `in` on the `Vlan50` interface checks packets as they arrive from the cameras. Replies sent back to the cameras are not checked by this list, so who may start connections *into* the camera VLAN, such as administrators, is controlled separately.

### Limits of segmentation

Segmentation limits how far an attacker can get from a compromised device, but it does not repair the device. A camera in its own VLAN still has its weak password and old firmware, and an attacker on the same VLAN can reach its neighbours. For devices that matter more, such as controllers, use even smaller segments. Think of segmentation as one layer among several. The device still needs a changed password, the update process from the next lesson, and monitoring, because the rules only help if someone notices when they are tested. A good habit is to review each segment's rules every few months, remove entries for devices that no longer exist, and confirm from the logs that nothing unexpected is being blocked or, worse, quietly allowed. Rules that nobody reviews slowly grow wider until the segment protects very little.

### In practice

- On a Linux host in the same subnet, in a lab or on your own network, list what answers and what the host already knows:

```bash
sudo nmap -sn 192.168.50.0/24
ip neigh show
```

`-sn` means "do not scan ports, only find hosts", and `ip neigh show` prints the table of addresses the host has recently talked to, with MAC addresses.
- Write a comment or ticket reference next to each ACL rule saying which device needs it. A later administrator will not dare to remove a rule whose purpose is unknown.
- After applying a new ACL, check that the devices still work: recordings continue, clocks stay correct, and the blocked lines in the log are traffic you expected to block.

### Common mistakes

- Building the inventory once and never updating it.
- Creating the VLAN but allowing all traffic between it and the user network.
- Forgetting DNS and time (NTP) so the devices stop working, and then loosening the rules too far to fix it.
- Trusting a device's reported name or MAC address as proof of what it is.

### Key ideas

- The inventory combines DHCP leases, switch tables, scans and a physical walk-round, because each source misses something.
- A VLAN separates a group of devices, and an ACL controls what may pass between that group and everything else.
- ACLs are read from the top and stop at the first match. Use default deny and allow only what each device needs.
- Segmentation limits the damage from a compromised device but does not fix the device.

### Key terms

- **Asset inventory**: the maintained list of devices and their details.
- **MAC address**: the hardware address of a network port.
- **VLAN**: a virtual network created on a switch to separate traffic.
- **ACL**: an ordered list of rules that permit or deny traffic.
- **Wildcard mask**: the part of an ACL address that says which bits may vary.
- **Default deny**: block everything except what is explicitly allowed.
- **802.1X**: a standard that makes a device authenticate before it joins the network.

## Lesson 4: Patching and monitoring devices that cannot run agents

On a laptop, an agent reports problems and installs fixes. A camera or a controller has no agent, so you cannot ask it what is wrong. You manage its risk from the outside, by planning its updates carefully and by watching what it does on the network. By the end of this lesson you should be able to describe a safe firmware update process, choose compensating controls when no update exists, and spot a misbehaving device from network data.

### Updating firmware without breaking the device

Firmware updates on embedded devices are riskier than laptop patches. A failed update can leave a device unusable, and many have no easy recovery. So updating needs a process rather than a habit.

First, know when updates exist. Subscribe to the vendor's security advisories and to CISA's advisories, and check the KEV catalogue for the models you own. Second, record each device's current firmware version in the inventory, otherwise an advisory cannot be matched to your devices. Third, test on one device first, ideally a spare, and watch it for a few days. Fourth, schedule a maintenance window and, if the device allows it, save its configuration and keep the old firmware file so you can roll back. Only then update the rest, in small groups.

The firmware file itself is a risk, because an attacker who can swap it can control the device. Download it only from the vendor's official site, and verify it if the vendor publishes a **hash**, a short fingerprint that changes if even one byte of the file changes. Compute the hash yourself and compare:

```bash
sha256sum camera-fw-2.4.1.bin
```

If the result differs from the value on the vendor's page, do not install the file. Some vendors instead sign their firmware with a digital signature, which the device checks on its own.

### When there is no patch

Sometimes the vendor has no fix, or the device cannot be updated without stopping a process. Then you apply **compensating controls**: protections used in place of the preferred fix. Isolate the device further in its own segment, turn off services it does not use, restrict who can manage it to one administration host, and plan its replacement. Write the risk down and name who accepted it, so it does not stay forgotten.

Set an **end-of-life (EOL)** rule at purchase: ask how long the vendor will supply fixes, and plan to retire the device by that date. A device that is out of support never gets better, and the risk grows each year.

### Managing the logins

Because the devices cannot use your normal sign-in system, their logins need their own care. Each device gets a unique, strong password, stored in a password manager or a vault. Change it when a staff member who knew it leaves, and keep a record of who has access. Where a device supports central sign-in or role-based accounts, use them, so one person's departure does not mean changing 14 passwords. Check also what a stored password is protecting: if the password manager is open to everyone in the department, the vault becomes the weak point. Limit it to the staff who really manage the devices, and review that list when people change jobs. Where you cannot change a login, write that down in the inventory as a known risk, so it is dealt with by the network controls and not forgotten.

### Watching the network instead

With no agent, the network is where you see the device. Its behaviour is narrow: a camera should talk to the recording server, the DNS and time servers, and nothing else. So the questions are simple. Is it contacting a new destination? Is it using a port it never used? Is it sending far more data than usual? Has it started trying to connect to other internal hosts, which is what scanning looks like?

Several sources help. Firewall logs show which connections were allowed or blocked. DNS logs show which names a device looks up, and a camera that suddenly asks for an unknown domain deserves a look. **NetFlow** data summarises each conversation (who, to whom, how many bytes) without keeping content, as module 26 explained. A network sensor connected to a **SPAN port**, a switch port that receives a copy of other ports' traffic, can run tools such as Zeek or Suricata, which a later module in this path teaches. Many devices can also send **syslog** messages, a standard format for log lines, to your central log collector, so enable that where it exists.

None of this works without a **baseline**, a record of what normal behaviour looks like. Watch the camera VLAN for a couple of weeks, note the usual destinations and volumes, and write them down. Once you know normal, "unusual" becomes something you can alert on.

### In practice

- Add two columns to the inventory: current firmware version and next review date. An advisory then takes minutes to match.
- On a Linux log collector, this search lists connections from the camera VLAN that did not go to the recording server:

```bash
grep 'SRC=192.168.50.' /var/log/firewall.log | grep -v 'DST=192.168.10.20' | head
```

The first `grep` keeps lines whose source is a camera, the second removes lines going to the recording server, and `head` shows the first few. Expect DNS and NTP lines to the internal server at 192.168.10.5. Anything else, such as a line with a public destination address, is a finding to investigate.
- Keep the advisory subscriptions in a shared mailbox rather than one person's inbox, so they survive staff changes.

### Common mistakes

- Updating every device at once without testing.
- Using firmware from a forum or unofficial mirror.
- Assuming "no agent" means "no monitoring".
- Not planning replacement, so an unsupported device lives on for a decade.

### Key ideas

- Update firmware by a process: advisories, version records, a test device, a maintenance window and a way back.
- Verify firmware by hash or signature and get it only from the vendor.
- When a patch is impossible, use compensating controls and plan retirement before end of life.
- Without an agent, watch the device from the network: firewall, DNS and flow logs, a sensor on a SPAN port and syslog.
- A baseline of normal behaviour is what lets you recognise abnormal behaviour.

### Key terms

- **Hash**: a short fingerprint of a file that changes if the file changes.
- **Compensating control**: a protection used when the preferred fix is not possible.
- **End-of-life (EOL)**: the date the vendor stops supporting a product.
- **NetFlow**: summary records of network conversations.
- **SPAN port**: a switch port that receives a copy of other ports' traffic.
- **Syslog**: a standard format and protocol for sending log messages.
- **Baseline**: a record of normal behaviour to compare against.

## Lesson 5: OT safety and availability priorities, and when to call specialists

In an office, security usually puts confidentiality first: stop the wrong people reading the data. In operational technology the priorities change, and the first one is people. This lesson explains why the rules differ, how industrial networks are laid out, and where a security person must stop and call someone who knows the process. After it you should be able to say why a routine IT action can be dangerous on a plant network.

### Why the priorities are reversed

IT security is often taught as three goals: **confidentiality** (only authorised people can read data), **integrity** (data is not changed improperly) and **availability** (systems work when needed). In an office the order is usually confidentiality first. In OT the order is commonly reversed: **safety** comes first, then availability, because a stopped process can be dangerous, damage equipment or halt a factory. Safety means protecting people and equipment from harm, and nothing in a security plan is allowed to override it.

The packing line at Brightwater shows why. If a controller reboots at the wrong moment, a conveyor might stop with products half-packed, or a machine might restart without warning near an operator. A leaked sensor reading matters much less than that.

### Why routine IT actions are risky

Several IT habits are harmful on OT. A **vulnerability scan** sends many unusual packets to find weaknesses. A modern server shrugs these off, but an older PLC may have a network stack that fails under the load, and the controller can hang or restart in the middle of a process. An unplanned reboot to finish a patch does the same. An automatic patch may be untested against the vendor's control software, so it can stop the line after the next restart.

For this reason OT systems have **maintenance windows**, planned stops that may come only once or twice a year, and every change needs approval from the plant or operations team. Waiting months for a window is normal, and the compensating controls from lesson 4 cover the gap.

### How industrial networks are laid out

The **Purdue model** is a reference model that describes an industrial network in layers. The lowest layer, level 0, is the physical process itself: sensors and motors. Level 1 holds the controllers, such as PLCs. Level 2 holds the HMIs and local supervisory systems. Level 3 covers site operations, such as servers that collect production data. Above that sit the business networks at levels 4 and 5, which are the office network and the wider company.

The key lesson is that the corporate network and the control network should be separated, with a controlled boundary between them, usually a **demilitarised zone (DMZ)**: a small buffer network that holds only the systems that must talk to both sides, such as a server that passes production figures to the office. Nothing from the office should reach a controller directly. Connecting the two networks "just for convenience" removes the protection that the layout provides. IEC 62443, the main family of international standards for industrial security, describes this idea as **zones** and **conduits**: groups of equipment with similar needs, and the controlled paths between them. NIST SP 800-82 is NIST's guide to OT security, and both are good reading when you start in the field.

### Monitoring and remote access

Because scanning is risky, **passive monitoring** is preferred. A sensor listens to a mirrored copy of the traffic and sends nothing, so it adds no load. It can build a list of devices and show who talks to whom, which is what the inventory needs. If an active check is ever needed, agree it with the operations owner first, run it on a spare or in a maintenance window, and keep it gentle.

Remote access needs the same care. Vendors often need to reach their equipment to help. Require multi-factor authentication, send the connection through a **jump host** (a hardened intermediate server where sessions are logged), approve each session in advance and close access afterwards.

### Who knows best

A security person is not the expert on how a plant works. Engineers and the equipment vendor are. Security supports their work and does not override it. Before you touch anything, find the owner, ask what is safe, and get the plan agreed in writing. At Brightwater, the line supervisor knows which machines can be paused and for how long, and which must never stop mid-cycle; no scanner report tells you that. Asking is not a sign of weakness, it is how you avoid causing the incident you are trying to prevent. Good relationships with the operations team also pay off later: when you do need a change made quickly, they will trust you because you asked first, and you will find out about new equipment early instead of discovering it on a scan.

### When to call specialists

Stop and call for help when you meet a safety system, a medical device, a process you do not understand, a controller managed by a vendor, or any sign of an active compromise on OT equipment. Escalate to the incident response lead and the operations owner together, so the security response and the safe shutdown of the process are decided as one plan. Agree in advance who may authorise taking an OT system offline, because in an emergency that is not the time to find out.

### In practice

- A colleague proposes running a scan across the 10.20.0.0/24 control network to build an inventory. Instead, ask the operations owner for approval, and offer passive monitoring from a SPAN port, which gives the same list with no risk to the PLCs.
- During a vendor visit, give access through the jump host for the two hours agreed, review the session log afterwards and close the account.
- A strange login appears on the HMI. Do not switch it off yourself. Call the operations owner and the incident response lead, and follow the agreed plan.

### Common mistakes

- Running an active scanner across the control network without agreement.
- Pushing IT patches to controllers on the IT schedule.
- Connecting the control network to the corporate network for convenience.
- Acting alone on a suspected OT compromise instead of involving operations.

### Key ideas

- In OT, safety comes first and availability second, so the IT order of priorities is reversed.
- Scans, reboots and automatic patches can stop a process or crash a controller that was not built for them.
- The Purdue model and IEC 62443 separate corporate and control networks, with a DMZ between them.
- Prefer passive monitoring in OT, and control remote access with multi-factor authentication, a jump host and approval.
- Security supports the plant's engineers. When in doubt, or when a compromise is suspected, escalate to operations and incident response together.

### Key terms

- **Safety**: protection of people and equipment from harm, the first OT priority.
- **Maintenance window**: a planned period when changes to a system are allowed.
- **Purdue model**: a layered reference model for industrial networks.
- **DMZ**: a controlled buffer zone between two networks.
- **Passive monitoring**: observing copied traffic without sending any.
- **Jump host**: a hardened intermediate server through which remote sessions are made and logged.
