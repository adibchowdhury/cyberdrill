# Module 70: Network Documentation

A network that only one person understands is a risk. When that person is away, or leaves, every fault takes longer to fix and every change is a guess. This module covers the records a network team keeps: diagrams, an IP address plan, configuration standards, runbooks, and the habits that keep them correct. One example carries through it: a small company called Example Ltd, with a head office, a branch in London and a network that has grown without a plan. Addresses and device names are invented examples from private and documentation ranges. Commands shown are Cisco IOS unless marked otherwise.

## Lesson 1: Physical and logical diagrams

Imagine you are handed the keys to a wiring closet and told that the second floor has lost its network. You open the door and see forty cables going into two switches. Which cable goes where? Which switch carries which VLAN? A diagram answers questions like these in seconds, and no diagram at all means tracing each cable by hand. This lesson explains the two kinds of diagram a network team keeps, what each one is for, what to put in it, and how to build one from the devices themselves instead of from memory. By the end you should be able to draw both views for a small closet.

### Why one diagram is not enough

A single drawing cannot answer every question, because the questions are of two different kinds. "Which port is the cable to the core switch plugged into, and in which rack?" is about things you can touch. "Can the guest VLAN reach the servers?" is about how traffic is allowed to flow, and the answer does not depend on where any box sits. Putting both kinds of answer on one sheet gives a picture that is crowded and answers neither well. Teams therefore keep a physical diagram and a logical diagram, and look at each for its own purpose.

### The physical diagram: what is plugged into what

A **physical diagram** records devices, ports, cables and locations. For each device it shows the building, room and rack, and often the position in the rack. For each link it shows the interface at both ends and the cable type, such as copper or fibre. You use it to trace a fault to a particular cable, to find a device when someone says "the switch in the second floor cupboard", and to plan a move without unplugging the wrong thing.

For Example Ltd, one line of the physical record might read: `SW-A1 Gi1/0/48 <-> CORE-1 Gi1/0/12, fibre, head office comms room, rack 2`. A reader can walk to rack 2, find the port and know what the cable carries.

### The logical diagram: how traffic flows

A **logical diagram** records addressing and paths. It shows VLANs, subnets, routers, default gateways, routing domains, firewalls and the links between them, and it ignores where the boxes physically are. From it you can reason about reachability: the guest VLAN is subnet 10.20.30.0/24, its gateway is the firewall, and the firewall has no rule to the server subnet, so guests cannot reach the servers. Two devices in the same room can look far apart on a logical diagram, and two devices in different countries can look adjacent.

### Layers of detail and good labels

A diagram that tries to show every device in every site is unreadable, so work in layers. A top page shows the whole organisation on one sheet: sites, the WAN links between them and the internet connection. Separate pages then show each site, the data centre and the wireless network at the level where ports and VLANs are visible. A reader zooms from the overview to the detail by turning pages, not by squinting.

Labels do the real work. Give every device its hostname, every link the interface names at both ends, and every subnet its prefix and VLAN ID. Add a legend that explains line styles and colours, for example a thick line for a trunk and a dashed line for a wireless bridge. A symbol nobody can interpret is decoration.

### Build the diagram from the devices

A diagram drawn from memory records what someone believed, and beliefs drift from what is true. Instead, ask the devices. **CDP** (Cisco Discovery Protocol) and **LLDP** (Link Layer Discovery Protocol) let neighbouring devices announce their name, address and port. CDP is Cisco-specific. LLDP is the IEEE 802.1AB standard and works across vendors. On a Cisco device, `show cdp neighbors detail` and `show lldp neighbors detail` list what each neighbour says about itself. Both protocols must be switched on, and LLDP is off by default on many Cisco platforms until you enter `lldp run`. Neighbours that run neither will not appear, so you cross-check with the MAC address table. Devices such as unmanaged switches, simple printers and some access points announce nothing, and the diagram should still show them, with a note that they were found by tracing the cable.

### Date it and give it an owner

Every diagram needs a "last verified" date and the name of the role responsible for it. A reader who sees "verified 14 December" knows how far to trust it. A diagram with no date might be right, or might be three years old, and a reader cannot tell which. Store it where the team can reach it, not only on one person's laptop. When someone changes the network and the diagram together, they update the date, so the date also tells you how recently anyone looked at it. If a diagram has not been verified for a year, treat it as a lead to follow, not as a fact.

### In practice

You inherit the second-floor closet. Walk it with the neighbour and interface tables:

```text
show cdp neighbors
show lldp neighbors
show interfaces status
show interfaces trunk
```

`show cdp neighbors` and `show lldp neighbors` list each neighbour with the local port it is on. `show interfaces status` shows every port with its description, VLAN and speed. `show interfaces trunk` lists the trunk ports and the VLANs they carry. Record each uplink as `SW-A1 Gi1/0/48 <-> CORE-1 Gi1/0/12`. Then build the logical view from `show ip interface brief` and `show vlan brief`: which VLAN lives on which subnet, and which device is its gateway. Compare the two views. If the logical diagram puts a VLAN beyond a trunk, `show interfaces trunk` should list it as allowed. If it does not, either the diagram or the network is wrong, and you have found something worth fixing.

### Common mistakes

- Drawing one giant diagram that mixes physical and logical detail.
- Leaving out port numbers, so a cable cannot be traced.
- Copying an old diagram instead of checking the live network.
- Storing the only copy on one person's laptop.

### Key ideas

- A physical diagram answers "what is plugged into what, and where". A logical diagram answers "how can traffic flow".
- Layers of detail keep each page readable: an overview, then a page per site or function.
- Label hostnames, both ends of every link, and every subnet with its prefix and VLAN. Add a legend.
- Build diagrams from neighbour tables and device output, then date them and name an owner.

### Key terms

- **Physical diagram**: a record of devices, ports, cables and locations.
- **Logical diagram**: a record of subnets, VLANs, gateways and traffic paths.
- **CDP and LLDP**: protocols that let neighbouring devices announce themselves (CDP is Cisco-specific, LLDP is the IEEE 802.1AB standard).
- **Legend**: the key that explains symbols, colours and line styles.
- **Trunk**: a link that carries several VLANs at once.

## Lesson 2: IP address management

Example Ltd's London branch is told to join the head office network over a VPN. Both sites turn out to use 192.168.1.0/24, because that is what the router gave out of the box. Nothing can be routed between two networks that claim the same addresses, and one of them has to be renumbered while people are working. An IP address plan prevents this. It is the most important single record in a network: without it, people hand out addresses that overlap, and nobody knows what a given address belongs to. This lesson covers how to plan address space, what to record for each allocation, and how to check an address before you use it.

### Plan blocks, not single addresses

The first rule is to allocate in blocks. Instead of choosing an address for each device as it arrives, give each site, function or VLAN a whole prefix, carved from a larger block that you hold in reserve. A block per function makes an address meaningful at a glance: anyone who sees 10.20.4.15 in a log can tell from the plan that it is a head office server.

Blocks also keep routing tables short. If all the branch sites sit inside 10.20.16.0/20, the head office router can advertise one summary route for the lot, instead of one route for every branch subnet. Representing several prefixes with one shorter prefix like this is **summarisation**, and it only works if the addresses were allocated in contiguous blocks from the start.

### Leave room, and choose ranges that will not collide

Renumbering a live network is painful, so leave room to grow. Give each site more space than it needs today, and keep a reserve of unallocated blocks. A /24 holds 254 usable hosts, which feels generous for a 60-person office until guest Wi-Fi, phones and printers arrive.

For internal addressing, RFC 1918 reserves three private IPv4 ranges: 10.0.0.0/8, 172.16.0.0/12 (172.16.0.0 to 172.31.255.255) and 192.168.0.0/16. These addresses are not routed on the public internet. The trap is in the choice of which part to use. 192.168.1.0/24 and 192.168.0.0/24 are the defaults of countless home and small-office routers, so they are the most likely to collide when sites are joined by VPN, or when a staff member connects from home. A less obvious slice of 10.0.0.0/8, such as 10.20.0.0/16, is far less likely to be in use at the other end.

### Record every allocation

A plan is a record, not a feeling. For each subnet note the prefix, VLAN ID, purpose, default gateway, DHCP range, owner and the date it was assigned. For static addresses record which device holds each one and what it does. Without this, the day arrives when two people give the same address to different printers, and the symptom, intermittent loss of connection, is miserable to diagnose.

Separate static from dynamic addresses inside each subnet. Reserve a fixed part for infrastructure that must always be at the same address, such as routers, printers and servers, and give the rest to DHCP. If the DHCP range and the static addresses overlap, DHCP will sooner or later hand a static device's address to a laptop. A DHCP **reservation** is a middle route: the DHCP server always gives one device the same address, tied to its MAC address.

### Use a tool when the spreadsheet stops working

For a small network a well-kept spreadsheet is enough, provided one person owns it and everyone else asks that person to change it. As a network grows, an **IPAM** (IP address management) tool is better. It keeps the plan as a database, shows which addresses are really in use, detects conflicts and can integrate with DNS and DHCP so that a record in one place appears in the others. The tool is not the value; the single, trusted record is.

### Plan IPv6 as well

IPv6 allocation is simpler to think about but easy to get wrong. A /48 is a common size for a site's allocation, though providers also hand out other sizes (RFC 6177 leaves the choice to the operators and says a site should get at least one /64, and usually much more). Each VLAN gets a /64 from the site's block, and a /48 holds 65,536 of them. The /64 is not a matter of taste: stateless address autoconfiguration (SLAAC) requires a 64-bit interface identifier, so a smaller subnet breaks it. Record IPv6 prefixes in the same plan as IPv4, so that one record shows both. Keeping the numbering parallel helps: if VLAN 20 is 10.20.4.0/24 in IPv4, give its IPv6 subnet the matching number in the site's /48, so that a person who knows one can guess the other. The addresses for infrastructure are still recorded individually, because no one can guess them.

### In practice

A plan for Example Ltd using 10.20.0.0/16:

| Block | Use |
|---|---|
| 10.20.0.0/22 | Head office users, VLANs 10 to 13 |
| 10.20.4.0/24 | Head office servers, VLAN 20 |
| 10.20.8.0/24 | Network management, VLAN 99 |
| 10.20.16.0/20 | Branch sites, one /24 each |
| 10.20.64.0/18 | Reserved for growth |

Before you assign 10.20.4.50 to a new server, look it up in the plan, then confirm nothing answers on it:

```text
show ip arp 10.20.4.50
ping 10.20.4.50
```

`show ip arp` lists the entries in the router's ARP cache, the table that maps an IP address to a MAC address. An ARP entry or a ping reply means something already uses the address. No reply does not prove it is free, since a host can be switched off or block pings, which is why the plan comes first and the check second.

### Common mistakes

- Handing out an address from memory without checking the record.
- Choosing 192.168.1.0/24 everywhere, which collides when sites are joined by VPN.
- Allocating each subnet exactly as large as today's need.
- Recording the plan in several places that disagree.

### Key ideas

- Allocate prefixes to sites and functions from a larger block, so an address has meaning and routes can be summarised.
- Leave room to grow, and avoid the common home-router ranges when choosing private space.
- Record prefix, VLAN, purpose, gateway, DHCP range, owner and date for every subnet, and every static address.
- Keep static and DHCP ranges apart. Use IPAM when a spreadsheet no longer scales.
- Give each IPv6 VLAN a /64.

### Key terms

- **IPAM**: IP address management, tracking prefixes and addresses in one place.
- **Summarisation**: representing several prefixes with one shorter prefix.
- **RFC 1918**: the standard that defines the private IPv4 ranges.
- **Reservation**: an address kept for a specific device, either static or tied to its MAC in DHCP.
- **SLAAC**: stateless address autoconfiguration, the IPv6 method by which a host builds its own address from a /64 prefix.

## Lesson 3: Configuration standards

Example Ltd has eight switches. Seven send their logs to a central server and keep time from the same source. The eighth does neither, because the engineer who installed it did not know that was expected. When something goes wrong on it, the log that would explain it was never kept, and its clock is wrong by an hour. A configuration standard says how every device of a kind is configured, which makes devices predictable: anyone can read a configuration and know what to expect, and anything unusual stands out. This lesson covers what a standard contains, how templates enforce it, and how to notice when a device has strayed from it.

### Naming that tells you something

Start with names, because they appear in every log, diagram and ticket. A good hostname shows role and location, for example `nyc-core-01` or `ldn-sw-access-03`. A reader seeing `ldn-sw-access-03` in an alert knows it is the third access switch in London without opening any document, and sorting a list of names groups devices by site and role for free. Choose names that survive change: avoid putting a model or a person's name in a hostname, since both stop being true. Pick one pattern, write it down, and use lowercase with no spaces. The same pattern applies to VLAN names and interface descriptions. If every engineer invents their own scheme, the names become noise.

### A baseline for each type of device

A **baseline** is the minimum configuration that every device of a type must have. For a switch, it usually covers the hostname and domain name, the time zone and NTP servers, logging to a central server, the settings for monitoring (SNMP or telemetry), a login banner, and management access that is limited to a management network. Defining this once is what stops the eighth switch from being the odd one out. Write the baseline as a list of required settings with the reason for each, so that an engineer facing an unusual device can decide what the intent is when a setting does not fit.

### Secure by default

The baseline is also where security is made routine. Disable services nobody uses, and shut down unused ports. Use SSH version 2 for remote access and turn Telnet off, since Telnet sends everything, including passwords, as readable text. Prefer individual accounts with central authentication over one shared password, so that you can tell who did what.

Be careful with how passwords are stored. On Cisco IOS, `service password-encryption` only applies a reversible type 7 encoding to passwords that would otherwise appear in plain text. It deters a casual glance at the screen and nothing more, because tools to reverse it are freely available. Use a strong one-way hash for secrets instead: type 9 uses scrypt. On current IOS you ask for it with the `algorithm-type scrypt` keyword, for example `username admin privilege 15 algorithm-type scrypt secret <password>` for a local account. Check which types your IOS version supports.

### Describe every used port

Every used interface gets a description that says what is connected, for example `description to CORE-1 Gi1/0/12`. The description appears in `show interfaces status`, so anyone looking at the switch sees what each port is for. It also lets the diagram and the device agree: if the description and the diagram disagree, one of them is wrong, and that is useful to know. Put the remote device and port in the description, in the same format on every device, so that a script can read them and check them against the neighbour table. A description of "uplink" says almost nothing, while "to CORE-1 Gi1/0/12" says exactly where to look.

### Write it once as a template

Copying a configuration from one switch to another and editing it by hand is how mistakes get in: a forgotten hostname change, an old management address left behind. A **template** is the baseline written once, with variables for the parts that differ, such as hostname, management address and VLAN list. A script or an automation tool fills in the variables for each device. When the standard changes, you change the template and reapply it, and every device follows. Keep the template in version control, so that you can see who changed a line, when, and why, and so that a bad change can be reverted. Do this even if you only apply it by hand at first, because the template is then the single place where the standard exists.

### Keep backups and detect drift

Save every device's running configuration after each change, in a place with history, so that you can see what changed and when. Compare each device's current configuration with its last saved version and with the template. **Drift** is any difference between a device's actual configuration and its standard. Some drift is deliberate and recorded, and some is a forgotten fix made at 2 a.m. Finding it is the point of the comparison, and each case is either brought back to the standard or written into the standard.

### In practice

A baseline fragment for an access switch (Cisco IOS):

```text
hostname ldn-sw-access-03
ip domain-name example.net
service password-encryption
ntp server 10.20.8.10
logging host 10.20.8.20
no ip http server
ip ssh version 2
line vty 0 15
 transport input ssh
 login local
```

`ip domain-name` is needed, together with the hostname, before SSH keys can be generated. The fragment does not show the key itself: a device that acts as an SSH server also needs an RSA key pair, created with `crypto key generate rsa modulus 2048`, before `transport input ssh` is of any use. `ntp server` points the clock at the time source. `logging host` sends log messages to the central server. `no ip http server` turns off the unencrypted web interface. `transport input ssh` on the VTY lines, the virtual terminals used for remote login, refuses Telnet. `login local` checks the username and password configured on the device. Now compare it with what is running:

```text
show running-config | include ntp|logging|ssh
show archive config differences
```

The first command filters the configuration for the lines you care about. The second compares the running configuration with the archived copy, but only works once the configuration archive feature has been set up with the `archive` command. A device missing the NTP line has drifted from the standard and should be corrected through the normal change process.

### Common mistakes

- Writing a standard nobody can find, or that only exists in a person's head.
- Letting each engineer name devices their own way.
- Treating `service password-encryption` as strong security: its type 7 encoding is easily reversed.
- Fixing one device by hand and never updating the template.

### Key ideas

- A naming convention shows role and location, so any log line is readable.
- A baseline lists the settings every device of a type needs: time, logging, monitoring, banner and limited management access.
- Build security into the baseline: SSH not Telnet, individual accounts, strong secret hashing, unused services off.
- Describe every used port, and generate configuration from templates instead of copying by hand.
- Back up every change and compare against the standard to find drift.

### Key terms

- **Baseline**: the minimum configuration every device of a type must have.
- **Template**: a configuration written once with variables for what differs.
- **Drift**: the difference between a device's actual configuration and its standard.
- **Naming convention**: the pattern used to name devices, interfaces and VLANs.
- **VTY line**: a virtual terminal line used for remote login to a device.

## Lesson 4: Runbooks

At 3 a.m. the WAN link at Example Ltd's London branch goes down. The on-call engineer is half asleep, has never handled this particular fault, and the person who understands the backup link is on holiday. A **runbook** is a written procedure for a task or a fault that lets this engineer follow the right steps without relying on memory or on waking someone. This lesson explains what a good runbook contains, why exact steps matter, and why you must test one before you need it.

### One runbook, one job

A runbook covers one job. Typical examples are "Replace a failed access switch", "Fail over to the backup WAN link" and "Add a new VLAN". A short page that does one thing gets used, and it is easy to keep correct, since there are fewer places for a change to the network to make it wrong. A long manual that covers everything does not, because under pressure nobody reads forty pages to find the paragraph they need. If two jobs share steps, write the shared steps once and refer to them.

### Say when to use it and who may run it

Start with the **trigger**: the alert or symptom that tells you to use this runbook, such as "primary WAN down for more than five minutes". Then say who may run it and how long it should take. If some steps need extra access, such as the right to configure the router, say so at the top, so that the reader does not discover it halfway through. Say also what the runbook does not cover, and point to the one that does. The trigger stops people running a procedure for the wrong fault, and the time estimate tells the reader whether to expect ten minutes of work or two hours.

### Write exact steps

The steps are the heart of the runbook, and vague steps defeat its purpose. "Check the link" assumes the reader knows how. Instead, number each step, give the exact command, and state what correct output looks like: "run `show ip interface brief`; Gi0/0 should show down/down". The reader can then compare what they see with what they should see, and knows at once if something unexpected has happened. Where a step has a decision in it, write both branches: "if the route is absent, go to step 3; if present, go to step 4."

### Verification and rollback

Two parts are often forgotten. **Verification** says how to prove the procedure worked, in terms a user would recognise: "branch users reach the head office application". Without it, an engineer can complete every step and still leave the branch offline. **Rollback** says how to undo the change if it did not work, with the exact commands. Under pressure, deciding how to back out is the hardest part, and it is much easier when it was decided calmly beforehand. Give a point of no return where there is one: a step after which rollback means a longer outage, for example, so the reader knows to stop and check before they take it.

### Who to call

Add an escalation path: whom to call, by role instead of name (the person in the role changes, the role does not), and when. "Escalate to the network lead if service is not restored in 30 minutes" tells a tired engineer when to stop trying alone. Contact details change, so point to the on-call schedule instead of copying numbers into the runbook. Also say what to tell the person you escalate to: which runbook you used, which step you reached, and what you saw, so that they do not have to begin again. Include the vendor support contract number's location, not the number itself, for faults that only the vendor can fix.

### Test it before you need it

A runbook written from memory almost always contains a gap: a missing step, a wrong interface name, a command that has changed. Ask someone who did not write it to follow it in a lab or a maintenance window. Each place they hesitate or guess is a gap that would have hurt in a real outage. Test again after any change to the network that the runbook covers, since a runbook that was right last year may not be right now.

### Keep secrets out of it

Never put passwords, keys or tokens into a runbook. It is shared widely, copied into tickets and often stored in a wiki. Instead, say where the credential lives: "the break-glass password is in the password vault under Network Emergency". The reader with the right access can fetch it, and the runbook leaks nothing. The same applies to SNMP community strings, pre-shared VPN keys and API tokens. If one has already been pasted into a runbook, treat it as exposed: remove it and change the secret, since the old pages may live on in copies and in the version history.

### In practice

An outline for "Fail over to the backup WAN link":

```text
Trigger:   Primary WAN down for more than 5 minutes
Owner:     Network on-call
Steps:
  1. show ip interface brief       (confirm Gi0/0 is down/down)
  2. show ip route 0.0.0.0         (confirm default route uses backup, or note if absent)
  3. If absent: configure the floating static route
       ip route 0.0.0.0 0.0.0.0 203.0.113.1 250
  4. ping 198.51.100.10 source 10.20.8.1
Verify:    Branch users reach the head office application
Rollback:  no ip route 0.0.0.0 0.0.0.0 203.0.113.1 250
Escalate:  Network lead if not restored in 30 minutes
```

The route in step 3 is a **floating static route**. Every route has an administrative distance, a number that says how much the router trusts its source; lower is preferred. A static route normally has a distance of 1, so giving this backup route 250 makes the router use it only when the preferred route disappears. Step 4 tests the path with a ping whose source is the management address, so you know the return path works too. Notice that each step says what to expect, and that the rollback is one line.

### Common mistakes

- Writing steps from memory without running them.
- Leaving out the verification step.
- Including a password or key in the runbook; point to the password vault instead.
- Never testing it until a real outage.

### Key ideas

- One runbook covers one job, in a short page that is used under pressure.
- It begins with the trigger, the owner and the expected time.
- Every step gives the exact command and what correct output looks like.
- Verification proves it worked. Rollback undoes it. An escalation path says whom to call and when.
- Test a runbook with someone who did not write it, and never store secrets in it.

### Key terms

- **Runbook**: a step-by-step procedure for a defined task or incident.
- **Trigger**: the condition that tells you to use a runbook.
- **Rollback**: the steps that return the network to its previous state.
- **Escalation**: passing a problem to a more senior or specialised person.
- **Administrative distance**: the number a router uses to rank routes from different sources; the lower number wins.

## Lesson 5: Keep documentation current

Six months after the London branch was tidied up, someone adds guest Wi-Fi on VLAN 30 and does not update the diagram. A year on, a new engineer trusts the diagram, assumes VLAN 30 does not exist, and reuses the number for something else. Two networks now share a VLAN ID on one trunk. Documentation that is wrong is worse than none, because people trust it. Keeping it current is a process, not a one-off project, and this lesson covers how to build that process: what to tie updates to, who owns what, what to automate, and how to check the records against the real network.

### Make documentation part of finishing a change

Documentation goes out of date because updating it is a separate job that nothing forces. The fix is to make it part of the change itself. In **change management**, the process that approves, performs and records changes, a change is not finished until the diagram, the IP plan and the configuration records are updated. Put "documentation updated" on the change checklist, next to "tested", and the update stops being optional. A reviewer who sees an unticked box sends the change back.

### Give every record an owner and a date

A document that belongs to everyone belongs to no one. Name one role as responsible for each record: the IP plan, the site diagrams, the runbooks. Each document also shows its **last reviewed date**, the date someone confirmed it is correct. Set a review interval for each kind of document, such as six months for runbooks and a year for site overviews, and let the owner put the next review in their calendar. An owner who has left is a gap in the process, so assign a new one when someone changes role. Owners know whose job it is to fix an error, and readers know how far to trust what they read.

### Let machines collect what they can

People forget, and machines do not. Configuration backups, interface inventories, neighbour tables and address usage can all be collected by scripts or tools on a schedule. A nightly job that saves every running configuration and lists the differences from yesterday gives you a record of what changed without anyone remembering to write it. Automated records stay current, and they are the best source of truth for anything a device can report about itself. Use people for what machines cannot capture: why a change was made, and what a link is for.

### Audit against the real network

A document is correct only if it matches the network. Compare the records with the live network on a schedule, such as every quarter, and after major changes. An **audit** does not have to check everything. Take a sample: trace one cable from the diagram, look up three subnets in the plan, run one runbook step in a lab. Each mismatch is a record to fix, and a pattern of mismatches points to a gap in the process. Check the document against the network, not against another document, since two old documents can agree and both be wrong. The one record that all others are checked against is the **source of truth**; decide which it is for each kind of data.

### Keep it findable, and reachable in an outage

Store documents in one agreed place with search, version history and access control, so nobody has to ask which copy is current. Also keep a copy you can reach when the network is down. A wiki hosted on the network that has failed cannot be opened to read how to fix it, so keep an offline or separately hosted copy of the runbooks and diagrams an on-call engineer would need first. A printed binder in the comms room, or a synchronised copy on the on-call laptop, is crude and works. Whatever you choose, test that a person can really open it with the network down, and check that the copy is refreshed whenever the original changes.

### Protect it

A complete network map is also a map for an attacker: it shows which devices exist, how they connect and where the weak points are. Restrict access to the people who need it. Keep secrets out of documents completely, and refer to the vault instead. The aim is documentation that helps the team and tells an intruder little. Give read access to those who work on the network, and change access to the owners. Log who reads the most sensitive pages, and when a member of staff leaves, remove their access on the same day as their other accounts. An export of the whole wiki in an old email attachment is a leak that no access list can fix.

### In practice

After adding VLAN 30 for guest Wi-Fi, the engineer completes this list as part of the change:

```text
[x] Subnet 10.20.30.0/24 added to the IP plan with owner and date
[x] VLAN 30 added to the logical diagram and the trunk allow-lists
[x] Switch template updated, running configs backed up
[x] Runbook "Add a new VLAN" followed, and corrected where it was wrong
[x] Last-reviewed date updated on each document
```

Then a quarterly audit samples the live network and compares it with the records:

```text
show interfaces trunk
show vlan brief
```

`show vlan brief` lists the VLANs configured on the switch, and `show interfaces trunk` lists which of them each trunk carries. If a VLAN exists on a switch but not in the plan, either remove it, if it is a leftover, or document it, if it is real. In both cases the audit has turned a hidden surprise into a recorded fact.

### Common mistakes

- Updating documents "later", which means never.
- Having no owner, so everyone assumes someone else did it.
- Storing the only copy where it is unreachable during an outage.
- Auditing the document against itself instead of the live network.

### Key ideas

- Make "documentation updated" a required item on every change, so it is part of finishing the work.
- Give each record one owner and a last-reviewed date.
- Automate what devices can report, and keep people for the reasons and purposes.
- Audit a sample against the live network on a schedule, and fix every mismatch.
- Keep documents findable and reachable during an outage, and restrict who can read them.

### Key terms

- **Change management**: the process that approves, performs and records changes.
- **Audit**: a comparison of the records with the real network.
- **Source of truth**: the one record all others are checked against.
- **Last reviewed date**: the date someone confirmed the document is correct.
- **Configuration backup**: a saved copy of a device's configuration, taken on a schedule or after each change.
