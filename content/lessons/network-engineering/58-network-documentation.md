# Module 58: Network Documentation

A network that only one person understands is a risk. When that person is away, or leaves, every fault takes longer to fix and every change is a guess. This module covers the records a network team keeps: diagrams, an IP address plan, configuration standards, runbooks, and the habits that keep them correct. Addresses and device names are invented examples from private and documentation ranges. Commands shown are Cisco IOS unless marked otherwise.

## Lesson 1: Physical and logical diagrams

A diagram answers a question quickly. One diagram cannot answer every question, so teams keep more than one, each with a clear purpose.

### Key ideas
- **A physical diagram shows what is plugged into what.** It lists devices, ports, cable types, rack locations and the building or room each one is in. Use it to trace a fault to a cable or to plan a move.
- **A logical diagram shows how traffic flows.** It shows VLANs, subnets, routers, gateways, routing domains and firewalls, without caring where the boxes sit. Use it to reason about reachability.
- **Use layers of detail.** A high-level overview fits on one page, with separate pages for each site, the data centre, the WAN and the wireless network. A diagram with every device on one sheet cannot be read.
- **Label what matters.** Give every device its hostname, every link its interface names at both ends, and every subnet its prefix and VLAN ID. Add a legend for line styles and colours.
- **Build it from the devices.** Neighbour discovery shows what is really connected. On Cisco devices `show cdp neighbors detail` and `show lldp neighbors detail` list the neighbour name, address and ports (when CDP or LLDP is enabled).
- **Record the date and the owner.** A diagram without a "last verified" date cannot be trusted.

### In practice
You inherit a switch closet. Walk it with the neighbour tables:

```text
show cdp neighbors
show lldp neighbors
show interfaces status
show interfaces trunk
```

Record each uplink as `SW-A1 Gi1/0/48 <-> CORE-1 Gi1/0/12`. Then draw the logical view from `show ip interface brief` and `show vlan brief`: which VLAN lives on which subnet, and which device is its gateway. Compare the two views: if the logical diagram shows a VLAN beyond a trunk, `show interfaces trunk` should list it as allowed.

### Common mistakes
- Drawing one giant diagram that mixes physical and logical detail.
- Leaving out port numbers, so a cable cannot be traced.
- Copying an old diagram instead of checking the live network.
- Storing the only copy on one person's laptop.

### Key terms
- **Physical diagram**: a record of devices, ports, cables and locations.
- **Logical diagram**: a record of subnets, VLANs, gateways and traffic paths.
- **CDP and LLDP**: protocols that let neighbouring devices announce themselves (CDP is Cisco-specific, LLDP is the IEEE 802.1AB standard).
- **Legend**: the key that explains symbols, colours and line styles.

## Lesson 2: IP address management

An IP address plan is the most important single record in a network. Without it, people hand out addresses that overlap, and nobody knows what a given address belongs to.

### Key ideas
- **Plan blocks, not single addresses.** Give each site, function or VLAN a prefix from a larger summary block. Summarised blocks keep routing tables short and make an address meaningful at a glance.
- **Leave room to grow.** Allocate each site more space than it needs today, and keep a reserve of unallocated blocks. Renumbering a live network is painful.
- **Use private ranges from RFC 1918.** These are 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16. Pick ranges that will not overlap with a partner network or a VPN you may join later.
- **Record every allocation.** For each subnet note the prefix, VLAN ID, purpose, gateway, DHCP range, owner and the date it was assigned. For static addresses record the device and what it does.
- **Separate static from dynamic.** Reserve a fixed part of each subnet for infrastructure such as routers, printers and servers, and give the rest to DHCP. Do not let static and DHCP ranges overlap.
- **Use IPAM for scale.** An IP address management (IPAM) tool keeps the plan as a database, can detect conflicts and can integrate with DNS and DHCP. For a small network a well-kept spreadsheet works, but only if one person owns it.
- **Plan IPv6 too.** A site usually receives a /48 (a common allocation), and each VLAN gets a /64, which is what SLAAC requires.

### In practice
A plan for a small company using 10.20.0.0/16:

| Block | Use |
|---|---|
| 10.20.0.0/22 | Head office users, VLANs 10 to 13 |
| 10.20.4.0/24 | Head office servers, VLAN 20 |
| 10.20.8.0/24 | Network management, VLAN 99 |
| 10.20.16.0/20 | Branch sites, one /24 each |
| 10.20.64.0/18 | Reserved for growth |

Check an address before you assign it. Look it up in the plan, then confirm nothing answers on it:

```text
show ip arp 10.20.4.50
ping 10.20.4.50
```

An ARP entry or a reply means something already uses it.

### Common mistakes
- Handing out an address from memory without checking the record.
- Choosing 192.168.1.0/24 everywhere, which collides when sites are joined by VPN.
- Allocating each subnet exactly as large as today's need.
- Recording the plan in several places that disagree.

### Key terms
- **IPAM**: IP address management, tracking prefixes and addresses in one place.
- **Summarisation**: representing several prefixes with one shorter prefix.
- **RFC 1918**: the standard that defines the private IPv4 ranges.
- **Reservation**: an address kept for a specific device, either static or tied to its MAC in DHCP.

## Lesson 3: Configuration standards

A standard says how every device of a kind is configured. It makes devices predictable, so anyone can read a configuration and know what to expect.

### Key ideas
- **Naming convention.** Hostnames should show role and location, such as `nyc-core-01` or `ldn-sw-access-03`. Keep to one pattern, lowercase, with no spaces.
- **A baseline per device type.** Define the settings every device needs: hostname, domain name, time zone and NTP servers, logging to a central server, SNMP or telemetry settings, login banner, and management access limited to a management network.
- **Secure by default.** The baseline should disable unused services and ports, use SSH version 2 instead of Telnet, use individual accounts with central authentication where possible, and store passwords hashed or as type 8 or 9 secrets rather than plain text.
- **Interface descriptions.** Every used port gets a description naming what it connects to, for example `description to CORE-1 Gi1/0/12`. This makes the diagram and the device agree.
- **Templates and variables.** Write the baseline once as a template with variables for the parts that differ (hostname, management address, VLANs). This avoids copy-and-paste mistakes.
- **Keep backups and detect drift.** Save every device's running configuration after each change, and compare it with the last saved version. Unexpected differences are drift.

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

Compare it with what is running:

```text
show running-config | include ntp|logging|ssh
show archive config differences
```

A device missing the NTP line has drifted from the standard and should be corrected through the normal change process.

### Common mistakes
- Writing a standard nobody can find, or that only exists in a person's head.
- Letting each engineer name devices their own way.
- Treating `service password-encryption` as strong security: its type 7 encoding is easily reversed.
- Fixing one device by hand and never updating the template.

### Key terms
- **Baseline**: the minimum configuration every device of a type must have.
- **Template**: a configuration written once with variables for what differs.
- **Drift**: the difference between a device's actual configuration and its standard.
- **Naming convention**: the pattern used to name devices, interfaces and VLANs.

## Lesson 4: Runbooks

A runbook is a written procedure for a task or a fault. It lets someone follow the right steps at 3 a.m. without relying on memory.

### Key ideas
- **One runbook, one job.** Typical jobs are "Replace a failed access switch", "Fail over to the backup WAN link" and "Add a new VLAN". A short focused page is used; a long manual is not.
- **State when to use it.** Begin with the trigger (the alert or symptom), who may run it, and how long it should take.
- **Write exact steps.** Number every step, give the exact commands, and say what the correct output looks like. Do not write "check the link"; write the command and the expected result.
- **Include verification and rollback.** After the steps, say how to prove it worked. Also say how to undo it if it did not.
- **Say who to call.** Add an escalation path with the role, not just a name, and when to escalate.
- **Test the runbook.** Have someone who did not write it follow it in a lab or maintenance window. Every gap they find is a gap that would hurt in an outage.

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

A floating static route has a high administrative distance (250 here), so it is used only when the preferred route disappears.

### Common mistakes
- Writing steps from memory without running them.
- Leaving out the verification step.
- Including a password or key in the runbook; point to the password vault instead.
- Never testing it until a real outage.

### Key terms
- **Runbook**: a step-by-step procedure for a defined task or incident.
- **Trigger**: the condition that tells you to use a runbook.
- **Rollback**: the steps that return the network to its previous state.
- **Escalation**: passing a problem to a more senior or specialised person.

## Lesson 5: Keep documentation current

Documentation that is wrong is worse than none, because people trust it. Keeping it current is a process, not a one-off project.

### Key ideas
- **Tie updates to change management.** A change is not finished until the diagram, IP plan and configuration records are updated. Put "documentation updated" on the change checklist.
- **Give each record an owner.** One named role is responsible for each document, and each document shows when it was last reviewed.
- **Automate what a machine can collect.** Configuration backups, interface inventories, neighbour tables and address usage can be gathered by scripts or tools. Automated records stay current without anyone remembering.
- **Audit on a schedule.** Compare the documents with the live network every quarter, or after major changes. Check a sample: trace a cable, look up a subnet, test a runbook step.
- **Keep it findable.** Store documents in one agreed place with search, version history and access control. Keep a copy available when the network is down, because you cannot open a wiki that depends on the failed network.
- **Protect it.** A full network map and credentials-adjacent detail help an attacker. Restrict access to those who need it, and never store secrets in it.

### In practice
After adding VLAN 30 for guest Wi-Fi, the engineer completes this list:

```text
[x] Subnet 10.20.30.0/24 added to the IP plan with owner and date
[x] VLAN 30 added to the logical diagram and the trunk allow-lists
[x] Switch template updated, running configs backed up
[x] Runbook "Add a new VLAN" followed, and corrected where it was wrong
[x] Last-reviewed date updated on each document
```

Then a quarterly audit samples the network:

```text
show interfaces trunk
show vlan brief
```

If a VLAN exists on a switch but not in the plan, either remove it or document it.

### Common mistakes
- Updating documents "later", which means never.
- Having no owner, so everyone assumes someone else did it.
- Storing the only copy where it is unreachable during an outage.
- Auditing the document against itself instead of the live network.

### Key terms
- **Change management**: the process that approves, performs and records changes.
- **Audit**: a comparison of the records with the real network.
- **Source of truth**: the one record all others are checked against.
- **Last reviewed date**: the date someone confirmed the document is correct.
