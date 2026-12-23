# Module 22: Network Segmentation and Zero Trust

Most damaging breaches do not stay on the first machine. An attacker lands on one laptop, then moves sideways to file servers, databases and domain controllers. The defender's job is to make that movement hard, slow and noisy. This module covers why flat networks fail, how VLANs, subnets and access control lists create zones, how a DMZ hosts public services safely, what zero trust actually means, and how microsegmentation controls traffic between workloads. It focuses on designing and auditing networks you are responsible for.

## Lesson 1: Why flat networks fail

Picture a small company, Lakeside Accounting, with forty staff laptops, a file server, a database server, a domain controller, two printers and a security camera, all plugged into the same switches and all using addresses in one range. On Tuesday morning one employee opens a booby-trapped attachment and an attacker gains control of that laptop. The question that decides how bad the week will be is simple: what can that laptop now reach? On a flat network the answer is everything. This lesson explains why, what attackers do with that freedom and how to measure it on a network you are responsible for. By the end you should be able to define lateral movement and blast radius, and produce a table of connections that should not exist.

### What "flat" means

A **flat network** has no internal boundaries. Users, servers, printers and cameras share one broadcast domain, meaning one group of devices that hear each other's local announcements, and one address range, with no firewall or filter between any two of them. It is the natural result of plugging things in and getting them working, and it is easy to build. Its weakness is that trust is implied by position: if you are on the network, you can talk to everything on it.

Look at the diagram and compare the two halves. On the flat network, an infected PC reaches a server and a camera directly. After segmentation, the same attempts stop at the firewall.

{{visual:flat-vs-segmented}}

### What attackers do next

The first machine an attacker controls is rarely the one they want. A receptionist's laptop holds little; the domain controller, which manages every account, and the database hold a great deal. So the attacker moves. This is **lateral movement**: going from system to system inside a network after the first foothold. MITRE ATT&CK, the public catalogue of attacker behaviour, lists Lateral Movement (TA0008) as its own tactic, which shows how routinely it appears in real intrusions.

To move sideways an attacker needs a path and a credential. The paths are usually ordinary services that exist for legitimate reasons: SMB file sharing on TCP port 445, Remote Desktop on TCP 3389 and remote management ports. Administrators need them, but a laptop in the sales team almost never does. On a flat network every pair of hosts can use them anyway.

### North-south and east-west

Network engineers describe traffic by direction. **North-south traffic** crosses the edge of the network, between inside and outside, such as a user browsing the web. **East-west traffic** moves between systems inside the network, such as a laptop talking to a file server. A perimeter firewall sees north-south traffic. On a flat network it never sees east-west traffic, because those packets travel between switches without passing it. That is why a strong edge firewall does not protect against an attacker who is already inside.

### Blast radius and detection

The **blast radius** is how much damage one incident can cause. Segmentation shrinks it by turning each zone into a boundary the attacker has to cross, and at each crossing there is a rule that can block and a log entry that can raise an alarm.

Flat networks also make detection harder. If every host legitimately talks to every other host, "normal" is wide, and one laptop scanning fifty servers hides in the crowd. When laptops are allowed to reach only the file server, a connection to the database stands out at once.

### Why devices you cannot protect make it worse

Some devices cannot run security software at all. A printer, a camera, a badge reader and a building controller run a vendor's firmware, rarely receive patches and often use default passwords. On a flat network they sit one hop from the file server. An attacker does not need to be clever about them: a camera with a known flaw is an ordinary, unmonitored foothold, and the network lets it talk to everything. This is the strongest practical argument for segmentation. You cannot make every device safe, but you can make sure an unsafe device can reach only the one thing it needs, such as its recorder.

### A first plan

A realistic first step does not rebuild the network. It picks the highest-value targets, usually the domain controller, the database and the backup server, and puts a filter in front of them that admits only the machines and ports that need them. Then it moves the devices that cannot defend themselves into their own zone. Each step removes paths an attacker could have used, and each one can be tested by repeating the scan above and seeing that the list has become shorter.

### Measuring how flat you are

Before designing anything, find out what is reachable. From a normal user subnet, try the ports that matter, and write down what answers. That test is also a good way to prove to management that the problem is real, because the result is a concrete list rather than an opinion. Repeat it from a second vantage point, such as the guest Wi-Fi or a printer's network port, because the answers differ and the least trusted place is the one an attacker will most easily reach.

### In practice

Run an authorised scan of your own network from a user subnet and see which server ports answer:

```bash
nmap -Pn -p 22,135,445,1433,3389 192.0.2.0/28
```

`nmap` is a port scanner. `-Pn` skips the initial "is the host up?" check and scans anyway, `-p` lists the ports to try (SSH, Windows RPC, SMB, SQL Server and Remote Desktop) and the address is the range to test. The addresses here are from a reserved documentation range; use your own. Only scan networks you own or have written permission to test.

On a Windows workstation, list what it is currently connected to:

```powershell
Get-NetTCPConnection -State Established |
  Select-Object LocalAddress, RemoteAddress, RemotePort, OwningProcess
```

This shows each live connection and which process id owns it. A laptop that is connected to many servers it has no reason to use is worth a look.

Write the findings as a simple flow table. Anything a user laptop can reach that it does not need is a candidate to block:

```text
Source           Destination       Port     Needed?
User laptops     File server       445      Yes
User laptops     Database server   1433     No
User laptops     Domain controller 3389     No
```

### Common mistakes

- Trusting the perimeter firewall to protect everything inside it.
- Scanning a network you do not own or have written permission to test.
- Treating segmentation as a one-off project instead of something that must be maintained.
- Forgetting printers, cameras and other devices that cannot run security agents. They need segments too.

### Key ideas

- On a flat network every device can reach every other, so one compromised laptop can attack every server.
- Lateral movement is how attackers go from the first foothold to valuable systems, usually over SMB, RDP and management ports.
- Perimeter firewalls see north-south traffic and miss east-west traffic.
- Segmentation shrinks the blast radius and makes unusual connections easier to see.
- Measure reachability first, then block what is not needed.

### Key terms

- **Flat network**: a network with no internal boundaries between devices.
- **Lateral movement**: an attacker moving between systems after the first compromise.
- **North-south traffic**: traffic crossing the edge between inside and outside.
- **East-west traffic**: traffic between systems inside a network.
- **Blast radius**: the amount of damage one compromise can cause.

## Lesson 2: VLANs, subnets and access control lists

Lakeside Accounting has decided to break up its flat network. The staff laptops should reach the file server but nothing else; the printers should be reachable from laptops but never reach out; the camera should talk to nobody except its recorder. Three building blocks make that possible: a VLAN separates devices at the switch, a subnet gives each group its own addresses, and an access control list or firewall decides what may cross between groups. By the end of this lesson you should be able to explain how the three fit together, read a simple ACL and say why a VLAN alone does not protect anything.

### VLANs: separate networks on shared hardware

A **VLAN**, a virtual local area network, splits one physical switch into several separate broadcast domains using the IEEE 802.1Q standard. Devices in different VLANs cannot talk directly to each other at layer 2, the level at which switches forward frames by hardware address. Two laptops plugged into the same switch can be in different VLANs and be unable to see each other, just as if they were on different switches.

Switch ports come in two kinds. An **access port** belongs to one VLAN and connects an end device such as a laptop or printer. A **trunk port** carries several VLANs at once, with each frame tagged with its VLAN number, and connects switches to each other or to a router. A trunk should carry only the VLANs it needs, because every extra VLAN is extra reach.

### Subnets: a separate address range per VLAN

Each VLAN is normally given its own **subnet**, a range of IP addresses. In our example the laptops could be VLAN 10 using 192.0.2.0/24 and the servers VLAN 20 using 198.51.100.0/24. The `/24` means the first 24 bits of the address identify the network, leaving room for 254 devices. A device in one subnet cannot reach a device in another by itself. Traffic between subnets must go through a router, a layer 3 switch or a firewall, and that is the point where you can apply rules.

### Access control lists decide what crosses

An **ACL**, an access control list, is an ordered list of permit and deny entries that a router, layer 3 switch or firewall checks against each packet. Three properties govern how it behaves. Entries are read from top to bottom and the **first match wins**, so order matters. Most ACL systems end with an **implicit deny**, which blocks anything no entry allowed. And a basic ACL is stateless: it judges each packet alone, so it must allow return traffic as well as outgoing traffic, unless the device tracks connections the way a stateful firewall does.

This is why a VLAN on its own is not a security control. If you create VLAN 10 and VLAN 20 but configure the router to route everything, any laptop can still reach any server. VLANs create the separation, and the ACL or firewall between them creates the protection.

### A typical set of zones

A sensible starting design has a zone for each kind of device with different needs: users, servers, management, guests, voice and IoT or operational devices such as cameras and building systems. Management interfaces, such as switch, firewall and hypervisor consoles, deserve their own tightly restricted zone, since whoever reaches them controls the network. Guests get a zone that reaches only the internet. Voice phones get a zone of their own so that call traffic can be prioritised and kept apart from computers. IoT and operational devices go in a zone where nothing can start a connection into the rest of the network, so that an insecure camera has nowhere to go. The number of zones matters less than the discipline that each has a clear purpose and a written rule for what crosses its edge.

### Protecting the switch itself

Attackers also try to escape their VLAN. **VLAN hopping** abuses a switch port that is willing to negotiate a trunk, so the attacker's computer pretends to be a switch and receives traffic from every VLAN. The defence is configuration, not a product: set every end-device port explicitly to access mode, turn off trunk negotiation, disable ports nobody uses, and do not use VLAN 1, the default, for user traffic. A second form of the attack, double tagging, relies on traffic in the trunk's native VLAN, so keep that VLAN unused as well. None of this needs special equipment, only a checklist applied to every switch and re-checked after changes, which is why configuration audits belong in the routine of a network team.

### In practice

Here is a Cisco IOS access port and an extended ACL that lets the laptops reach the file server on SMB only (addresses come from the documentation ranges):

```text
interface GigabitEthernet0/5
 switchport mode access
 switchport access vlan 10
 switchport nonegotiate
!
ip access-list extended USERS-TO-SERVERS
 permit tcp 192.0.2.0 0.0.0.255 host 198.51.100.10 eq 445
 permit udp 192.0.2.0 0.0.0.255 host 198.51.100.53 eq 53
 deny   ip any 198.51.100.0 0.0.0.255 log
 permit ip any any
!
interface Vlan10
 ip access-group USERS-TO-SERVERS in
```

The first block fixes the port as an access port in VLAN 10 and stops it from negotiating a trunk. In the ACL, `0.0.0.255` is a wildcard mask, which is the reverse of a subnet mask: the zeros must match and the 255 means "any value", so this covers all of 192.0.2.0/24. The entries permit laptops to reach the file server on TCP 445 and the DNS server on UDP 53, deny everything else toward the server subnet, and then permit all other traffic so the laptops can still reach the internet. The last block applies the list to traffic arriving from VLAN 10. The `log` keyword on the deny sends blocked attempts to your logging system, which turns a block into a detection.

On Linux, `nftables` can enforce the same policy between interfaces on a routing host that already has a table named `filter` with a `forward` chain:

```bash
sudo nft add rule inet filter forward ip saddr 192.0.2.0/24 ip daddr 198.51.100.10 tcp dport 445 accept
sudo nft add rule inet filter forward ip saddr 192.0.2.0/24 ip daddr 198.51.100.0/24 log drop
```

Check the result by testing from a user machine in your own network that a blocked port really is blocked.

### Common mistakes

- Creating VLANs but never filtering traffic between them.
- Leaving unused switch ports enabled and in the default VLAN.
- Putting a `permit ip any any` above the specific deny entries, so the denies never match.
- Applying an ACL in the wrong direction or on the wrong interface and locking out management access. Keep a console path available when changing rules.

### Key ideas

- A VLAN separates devices at layer 2; a subnet gives them their own addresses; an ACL or firewall decides what crosses between them.
- Access ports serve one VLAN; trunks carry several and should carry only what they need.
- ACLs are read top to bottom, the first match wins and an implicit deny ends the list.
- VLANs without filtering between them provide separation but no protection.
- VLAN hopping is prevented by explicit port configuration, disabled unused ports and keeping user traffic off VLAN 1.

### Key terms

- **VLAN**: a logical layer 2 network created on switches.
- **Subnet**: a range of IP addresses that forms one IP network.
- **Trunk**: a link that carries several VLANs.
- **ACL**: an ordered permit/deny list that filters traffic.
- **Implicit deny**: the default block at the end of an ACL.

## Lesson 3: DMZs and hosting public services

Lakeside Accounting now wants customers to upload documents through a web portal. That means a server the whole internet can reach, and anything reachable from the internet is probed constantly by automated scanners. If that server sits on the internal network, a single flaw in the portal gives an attacker a machine inside the walls. A **DMZ** solves this by placing public-facing systems in a zone of their own, so that a compromised web server is a problem but not a disaster. By the end you should be able to explain the traffic rules of a DMZ, draw a typical layout and write the flow table the firewall rules come from.

### What a DMZ is

A **DMZ**, a demilitarised zone, also called a perimeter network or screened subnet, is a separate network zone for services exposed to the internet, such as web servers, mail gateways and reverse proxies. It sits between the internet and the internal network, and a firewall controls traffic in and out of it. The name comes from the military idea of a buffer zone that neither side controls fully. In the Lakeside example the customer portal's web server lives here, and so would a mail gateway that receives email from the internet before passing it on. The test for whether something belongs in the DMZ is simple: if it must accept connections that start on the internet, it goes there, and if it only makes outbound connections or serves staff, it stays inside.

### The rules of the zone

The traffic rules are simple to state. The internet may reach the DMZ only on specific ports, for example TCP 443 for a website. The DMZ may reach internal systems only on specific, narrow flows that the application needs. Internal systems and administrators may reach the DMZ, for example to manage servers. And the DMZ should never be able to start broad connections into the internal network. The reasoning is that a DMZ server is the most likely to be attacked and compromised first, so everything behind it must be protected from it rather than trusted by it.

### Common layouts

A DMZ can be built with one firewall that has three interfaces, one each for outside, DMZ and inside, or with two firewalls in series, one facing the internet and one facing the inside, with the DMZ between them. Both work on the same principle: a compromised DMZ host has to get through another control to go further. Two firewalls from different vendors add resilience if one has a flaw, at the cost of more to manage. A third pattern in smaller organisations is to put the DMZ servers in a cloud provider's network and keep nothing public on the office network at all, which removes the question of what an exposed server can reach in the office.

### Putting layers inside the DMZ

A **reverse proxy** is a server that receives requests from the internet and forwards them to servers behind it; a web application firewall does the same while also inspecting requests for attack patterns. Placed in the DMZ, it ends the internet connection and passes only valid requests to the application. The application server and database sit further back. The database in particular belongs in an inner zone, reachable by the application server on one port and never by the internet.

### Why the web server cannot simply talk to the database

The temptation with a DMZ is to open a wide path to the database "because the application needs it". Consider what that does. The web server is the machine most likely to be compromised, and a wide path means that compromise reaches the data directly. The narrow design has the proxy talk to the application server on one port, the application server talk to the database on one port, and each connection start only in the direction that is needed. The attacker who takes over the proxy then faces two more controls, each of which logs attempts. The extra work in the design is exactly the effort the attacker is denied.

### Treat DMZ hosts as exposed

Assume the DMZ will be compromised sometime, and prepare for it. Patch DMZ systems first, since they are the first to be attacked. Keep them minimal, with only the software they need. Log everything they do and send the logs elsewhere. Use separate administrator accounts, and avoid joining DMZ servers to the main Windows domain if you can, because a stolen domain credential on an exposed server is a path inside. In cloud environments the same idea appears as public and private subnets and security groups, with the load balancer in the public subnet and the application and database in private ones.

### In practice

Write a flow table for the web application. It is the document the firewall rules are written from, and the one you audit later:

```text
From           To              Port      Purpose
Internet       Reverse proxy   TCP 443   Public web traffic
Reverse proxy  App server      TCP 8443  Forward valid requests
App server     Database        TCP 5432  Application data
Admin subnet   DMZ hosts       TCP 22    Management over SSH
DMZ            Internal LAN    (deny)    No new connections (the database sits in its own inner zone, not on the LAN)
```

Each row is a permitted flow with a reason. Anything not in the table is denied. On a Linux firewall with a default drop policy in the forward chain, rules for the DMZ flows might look like this:

```bash
sudo nft add rule inet filter forward iifname "wan0" ip daddr 198.51.100.20 tcp dport 443 accept
sudo nft add rule inet filter forward iifname "dmz0" oifname "lan0" log drop
```

The first rule accepts internet traffic arriving on the outside interface only if it is for the proxy on port 443. The second drops and logs anything the DMZ tries to send toward the internal network. Verify from outside your own network, with permission, that only the intended ports answer, and review the firewall log for denied attempts from the DMZ toward the inside. A denied attempt from a DMZ host is a strong sign of compromise.

### Common mistakes

- Putting the public server on the internal network "just for now".
- Allowing the DMZ broad access to the internal network because an application is hard to configure.
- Letting DMZ servers use the same administrator accounts as internal servers.
- Not logging or monitoring the DMZ, so a compromise is found weeks later.

### Key ideas

- A DMZ is a separate zone for services exposed to the internet, so a compromise there does not give direct access to the inside.
- The internet reaches the DMZ on specific ports, the DMZ reaches the inside only on narrow flows, and the DMZ never starts broad connections inward.
- Layouts use one firewall with three interfaces or two firewalls in series, with a reverse proxy or web application firewall in front of applications.
- Databases belong in an inner zone behind the application server.
- DMZ hosts are patched first, kept minimal, logged heavily and given separate accounts.

### Key terms

- **DMZ**: a separate zone for services exposed to the internet.
- **Reverse proxy**: a server that receives client requests and forwards them to back-end systems.
- **Screened subnet**: another name for a DMZ built with firewalls on both sides.
- **Attack surface**: everything reachable by an attacker.

## Lesson 4: Zero trust principles

Segmentation answers "which zones may talk to each other?". It still leaves a question unanswered: once a device is allowed into a zone, why should it be trusted? A stolen laptop on the office network, or an attacker using a valid password from an unusual country, looks identical to the real employee when location is the only test. **Zero trust** is a way of designing access that answers this. It is not a product you can buy. By the end of this lesson you should be able to state the core idea, name the parts of a zero trust decision and explain how to move toward it in steps.

### The problem with trusting the network

The classic model draws a boundary and trusts everything inside it: if you are on the corporate network or its VPN, you are assumed to be a legitimate user. That assumption fails in three ways. Attackers who get inside, through phishing or a stolen password, inherit the trust. Staff now work from home, in cafes and on cloud services, so there is often no single inside. And devices are not equally healthy: an unpatched personal laptop and a managed one look the same to a network port.

### Never trust, always verify

The idea is often summed up as "never trust, always verify". That phrase is common shorthand and does not appear in NIST Special Publication 800-207, the zero trust architecture guide from the US standards body, which says the same thing in its own words: no user or device is trusted just because of where it sits on the network. Every request to a resource is authenticated and authorised, using signals such as the user's identity, the health of the device, the location and the sensitivity of the resource being asked for, and the check is made as close to the resource as possible.

Two principles support this. **Least privilege** means each identity gets only the access it needs, for only as long as it needs it. **Assume breach** means designing as though an attacker is already inside, so every control limits damage and produces logs. Segmentation is part of the answer to "assume breach", because it limits what a compromised account can reach.

### The decision and the enforcement

NIST describes two roles. (Its policy decision point is itself made of a policy engine that decides and a policy administrator that sets up or ends the connection; this lesson treats them as one.) A **policy decision point** looks at a request and the signals around it and decides yes or no. A **policy enforcement point** sits in the path of the connection and allows or blocks it according to that decision. Together they sit between the user and the resource, so that no one reaches an application except through them. The diagram shows this for a request from a user to an application: follow it from the user to the decision, then to the allowed or blocked connection.

{{visual:ztna-access-decision}}

### Building blocks

In practice, zero trust is assembled from familiar parts: strong multi-factor authentication, device compliance checks that confirm a laptop is patched and encrypted, conditional access rules that decide based on those signals, short-lived sessions that must be renewed, access to individual applications instead of the whole network, and continuous monitoring so that an unusual pattern can end a session mid-way. Each part alone is useful. Together they mean that stealing one password is no longer enough. Consider an employee signing in to the accounting application from an unknown laptop at an unusual hour. The password is correct, but the device is not enrolled and not encrypted, so the policy grants nothing, or grants a read-only view, and the attempt is logged for review.

### What zero trust is not

Because the term is used so loosely, it helps to say what it does not mean. It does not mean that nothing is trusted at all, since the whole system depends on trusted identity providers and trusted devices; it means trust is earned by evidence for each request and can be withdrawn. It does not mean getting rid of firewalls and segmentation; those remain, and they limit what a verified user can reach. And it is not finished by buying one product, since the work is in the policies, the inventory and the habit of checking.

### Adopting it in steps

Zero trust is adopted step by step. A company usually starts with identity, because MFA and conditional access give the biggest return, and with its most sensitive applications, rather than trying to convert everything at once. An inventory of users, devices and applications comes first, since you cannot protect what you cannot list. Then you tighten access, application by application, watching the logs to see what legitimate use looks like before you block. Progress is measured by what you can now say: that every sign-in uses MFA, that every managed device is checked before access, that no application is reachable merely by being on the network. Each statement is a milestone, and it keeps the programme honest about what is finished and what is still a plan.

### In practice

Replace "anyone on the VPN can reach the whole server network" with per-application access. Compare the two as rules:

```text
Before: VPN users         -> 198.51.100.0/24   any port
After:  Finance group on managed device, MFA -> accounting app 198.51.100.30 TCP 443
```

The first rule trusts a network position and opens everything. The second names a group, a device state, a login strength, one application and one port.

On a Windows host, check that a device actually meets a health requirement that a policy might use, such as a firewall being on and BitLocker protecting the system drive:

```powershell
Get-NetFirewallProfile | Select-Object Name, Enabled
manage-bde -status C:
```

`Get-NetFirewallProfile` shows whether Windows Firewall is enabled for each network profile, and `manage-bde -status` shows whether the drive is encrypted. A zero trust system collects signals like these and uses them in its decision.

Write each rule as who, what device state, which resource, which port and what logging. If you cannot fill in all five, the rule is too broad.

### Common mistakes

- Buying a "zero trust product" and believing the work is finished.
- Verifying identity once at login and trusting the session for the whole day.
- Applying strict controls to users but leaving service accounts with broad, permanent access.
- Skipping the inventory. You cannot protect devices and applications you do not know about.

### Key ideas

- Zero trust means no user or device is trusted for its network location; each request is verified.
- Decisions use identity, device health, location and resource sensitivity, made close to the resource.
- Least privilege and assume breach are its supporting principles.
- A policy decision point decides and a policy enforcement point allows or blocks.
- Adoption is gradual, beginning with an inventory, identity and the most sensitive applications.

### Key terms

- **Zero trust**: a design approach that trusts no request by default and verifies each one.
- **Least privilege**: giving only the access that is needed.
- **Policy decision point**: the component that decides whether a request is allowed.
- **Policy enforcement point**: the component that allows or blocks a connection.
- **Assume breach**: designing as if an attacker is already inside.

## Lesson 5: Microsegmentation and east-west controls

Lakeside Accounting's zones are working, but inside the server zone the web server, the application server, the database and the backup server still talk to each other freely. If an attacker takes over the web server, the database is one hop away on the same subnet, and no firewall sits between them to notice. **Microsegmentation** closes that gap by applying the segmentation idea to individual workloads. By the end of this lesson you should be able to explain what it controls, where its rules are enforced, how to introduce it safely, and read example rules on Windows, Linux and Kubernetes.

### Segmentation at the level of workloads

**Microsegmentation** controls traffic between individual workloads, meaning servers, virtual machines and containers, rather than only between large zones. Two servers in the same subnet cannot talk unless a rule says so. The rules follow how the application actually works: the web tier may talk to the application tier on one port, the application tier to the database on one port, and nothing else. Anything outside that is blocked and logged. For Lakeside, that means the web server can reach the application server on one port, and a connection from the web server to the backup server is not part of the application at all, so it is refused and shows up in the logs as a signal worth reading.

### Where the rules are enforced

A central firewall cannot do this, because the traffic between two servers in one subnet never leaves the subnet and never passes it. So microsegmentation is enforced closer to the workload: by **host-based firewalls** running on each server, by firewalls in the hypervisor or virtual network, by cloud security groups, or by network policies in a container platform. Each has a different strength, but all see the east-west traffic that a perimeter device misses. Host-based firewalls are the simplest to start with, since the operating systems already include them, but they must be managed centrally or each server drifts from the rest. Cloud security groups are the same idea applied at the virtual network card of each instance, and they are managed through the cloud provider's own tools. In a container platform, the equivalent is the network policy covered in the Kubernetes example below.

### Rules written against labels

In dynamic environments, servers are rebuilt, moved and scaled. A rule written against an IP address silently stops matching when a server gets a new one. It is better to write rules against **labels or groups**, such as "web" or "database", and let the platform work out which addresses currently have that label. The policy then survives change. A rule saying "the app tier may reach the database tier on port 5432" stays true when the app tier scales from two servers to ten, whereas a list of addresses must be edited each time and is quickly wrong. Labels also make the policy readable by the application owner, who knows what a web tier is but not which address it has today.

### Introducing it without breaking things

The biggest risk is blocking traffic nobody knew about. Start in **monitor mode**: record the real flows for a few weeks, review them with the application owners, build the allow list from traffic that is observed and approved, and only then switch to enforcement. Blocking first and asking later breaks production, and the damage to trust makes the next project harder.

East-west monitoring is as valuable as blocking. Flow logs, host firewall logs and intrusion detection sensors on internal links show scanning and unusual connections, even where you have not yet blocked anything. And segment the dangerous systems too: backup servers and hypervisor consoles can reach everything, so they are high-value targets and need the tightest rules of all.

### Reading flows to build the allow list

The allow list comes from evidence. Flow logs record, for each connection, the source, destination, port and volume, so a few weeks of them show which servers really talk to which. Review that list with the application owner and sort each flow into one of three groups: needed, which becomes an allow rule; not understood, which gets investigated before anything is blocked; and clearly unnecessary, such as a developer's laptop reaching the production database, which becomes a block. Sometimes the review turns up a connection nobody knew about, such as an old reporting job that still runs once a month. Finding it in monitor mode is cheap, and finding it after enforcement means a failed month-end run.

### In practice

Restrict inbound RDP and SMB to a server so only an administration subnet can reach them, using Windows Defender Firewall. An allow rule does not block anyone by itself: the built-in rules that accept these ports from any address must be disabled first, or the server still accepts them from everywhere.

```powershell
# Turn off the built-in rules that accept RDP and file sharing from any address
Disable-NetFirewallRule -DisplayGroup "Remote Desktop"
Disable-NetFirewallRule -DisplayGroup "File and Printer Sharing"

# Allow RDP (TCP 3389) and SMB (TCP 445) only from the admin subnet
New-NetFirewallRule -DisplayName "RDP from admin subnet only" `
  -Direction Inbound -Protocol TCP -LocalPort 3389 `
  -RemoteAddress 203.0.113.0/28 -Action Allow
New-NetFirewallRule -DisplayName "SMB from admin subnet only" `
  -Direction Inbound -Protocol TCP -LocalPort 445 `
  -RemoteAddress 203.0.113.0/28 -Action Allow

# Log dropped packets
Set-NetFirewallProfile -Profile Domain,Private,Public -LogBlocked True
```

Each `New-NetFirewallRule` creates an inbound allow rule for one TCP port from one address range. The "File and Printer Sharing" group also covers other things such as ping, so check what you are switching off. `Set-NetFirewallProfile -LogBlocked True` turns on logging of dropped packets for all three profiles.

On Linux, allow the application tier to reach the database and drop everything else inbound to the database port:

```bash
sudo nft add rule inet filter input ip saddr 198.51.100.40 tcp dport 5432 accept
sudo nft add rule inet filter input tcp dport 5432 log drop
```

The order matters: the allow rule is added first, so the drop rule only sees traffic that did not match it. Port 5432 is PostgreSQL's usual port.

In Kubernetes, a NetworkPolicy expresses the same idea with labels. This policy lets only pods labelled `app: web` reach the database pods on port 5432:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-from-web-only
spec:
  podSelector:
    matchLabels:
      app: db
  policyTypes: [Ingress]
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: web
      ports:
        - protocol: TCP
          port: 5432
```

`podSelector` chooses the pods the policy protects, the database pods. Once a pod is selected by an ingress policy, it accepts only what the policy lists, so everything else toward the database is denied. A NetworkPolicy only takes effect if the cluster's network plugin enforces it. Check that before relying on it.

### Common mistakes

- Turning on default deny everywhere on day one without observing the flows, and breaking production.
- Writing rules by IP address in dynamic environments, so they silently stop matching.
- Forgetting outbound rules. A compromised server that can reach the whole internet can still send data out.
- Leaving temporary "allow all" rules in place after troubleshooting.

### Key ideas

- Microsegmentation controls traffic between individual workloads, even inside one subnet.
- It is enforced by host firewalls, virtual network firewalls, cloud security groups or network policies, because a central device cannot see the traffic.
- Rules follow application flows and are best written against labels, not addresses.
- Observe flows in monitor mode first, then enforce from an approved allow list.
- Monitor east-west traffic, restrict outbound traffic and give backup and management systems the tightest rules.

### Key terms

- **Microsegmentation**: workload-level traffic control inside a zone.
- **Host-based firewall**: a firewall running on the server itself.
- **NetworkPolicy**: a Kubernetes object that controls pod-to-pod traffic.
- **Default deny**: blocking everything not explicitly allowed.

## Lesson 6: Identity-aware proxies and ZTNA replacing VPNs

Staff at Lakeside Accounting work from home two days a week, and they connect through a VPN. It works, but once connected, a laptop is effectively on the office network and can often reach far more than the person needs. If a stolen password or an infected home laptop connects, the attacker is inside. **Zero trust network access** (ZTNA) and identity-aware proxies replace this with access to one application at a time, granted after checking who the user is and the state of their device. By the end of this lesson you should be able to compare a VPN with ZTNA, describe how an identity-aware proxy decides, and plan a migration.

### What a VPN really gives

A **VPN**, a virtual private network, extends the corporate network to the user. After login, the remote device has an address on an internal segment and a route to many systems. That is convenient, but it means the VPN's security depends on the user's password and device, and a mistake in either hands over a broad path. It also means the whole internal network must be treated as reachable from outside, which brings back the flat-network problem from lesson 1.

### How ZTNA differs

**ZTNA** grants access to a specific application rather than a network. The user never receives a route to the rest of the network, and the application can be hidden from the internet entirely, so a scan of its public address finds nothing to attack. The access decision happens for each application, each time. The effect on an attacker is large. With a stolen password and a VPN, they land on the network and can scan it. With ZTNA, a stolen password alone does not satisfy the device check or the MFA step, and even a successful sign-in shows them only the applications that user is allowed, with no route to anything else to scan.

### How an identity-aware proxy decides

An **identity-aware proxy** sits in front of an application. For every request it checks who the user is and whether they passed multi-factor authentication, often also looks at the **device posture**, and forwards the request only if policy allows. Posture means the security state of the device: whether the disk is encrypted, the operating system is patched, a screen lock is set and the endpoint detection software is running and healthy. A managed, healthy laptop can be granted more than an unknown one.

Policy is set per application and per user or group. The finance application might need a managed device and a fresh MFA check, while the staff intranet page needs only a normal sign-in. That difference is the point: access is proportional to what is at stake.

### What about non-web applications?

Web applications fit a proxy naturally, since requests are HTTP. SSH, RDP and other protocols can often be published through the same service using a connector or agent, but not every product supports every protocol, and some behave differently from a plain VPN. Check what yours supports before you promise to retire the VPN. Some older applications, such as ones that open connections from the server back to the client, or that rely on broadcast discovery, do not fit a proxy model and may need a different approach, such as a restricted VPN for just that application until it is replaced. Identify them early, because they decide how long the migration takes.

### The new risks

A ZTNA service becomes a critical dependency and a new target. Protect its administrator accounts with strong MFA, log every access decision and every policy change, and plan what happens if it fails, because if everyone's access to every application depends on one service, an outage or a misconfigured policy locks everyone out at once. For that, keep a **break-glass account**: a tightly controlled emergency account, with its use alerted, that a small group can use when the identity provider or the proxy is unavailable.

### Migrating step by step

Replacing a VPN is gradual. Start by listing what VPN users actually use, grouped by application. Move the most used web applications first, since they are the easiest and give the most benefit. Review denied requests after each step, because a denial is either a policy mistake to fix or someone probing. Keep a restricted VPN for the last legacy applications until they have moved too. When the last application has moved, close the VPN rather than leaving it running unused, since a forgotten VPN is an unmonitored path in. Measure success by what can no longer happen: a user on an unmanaged device cannot reach finance applications, and a stolen password alone gets an attacker nothing.

### In practice

- List what your VPN users actually use, group them by application and move the most-used web applications first.
- Define a baseline policy: sign in with MFA, a managed device and a supported operating system. Add stricter rules for sensitive applications.
- Hide the application from the internet. Its servers accept connections only from the proxy or connector, which you can enforce with the host firewall or security group rules from lesson 5.
- Review the access logs after each migration. Look for denied requests, which show either a policy mistake or someone probing.
- Keep a break-glass plan: a documented way for a small group to reach critical systems if the identity provider or proxy fails, with the account protected and its use alerted.

### Common mistakes

- Replacing the VPN product but granting the same broad access, which keeps the old risk under a new name.
- Allowing access from any device because posture checks were hard to deploy.
- Leaving the original application reachable directly from the internet, so the proxy can be bypassed.
- Forgetting service accounts, scripts and non-web protocols when planning the move.
- No monitoring of the proxy's own administrators and policy changes.

### Key ideas

- A VPN puts the user's device on the network with broad reach; ZTNA grants access to one application at a time.
- An identity-aware proxy checks identity, MFA and often device posture on every request.
- Policy is per application and per user or group, so sensitive applications get stricter checks.
- The service is a critical dependency and target, so protect its administrators, log decisions and plan for outages.
- Migrate application by application, hide originals from the internet and keep a break-glass path.

### Key terms

- **VPN**: a virtual private network that extends the internal network to a remote device.
- **ZTNA**: zero trust network access; per-application access decided on identity and device state.
- **Identity-aware proxy**: a proxy that checks who is asking before forwarding a request to an application.
- **Device posture**: the security state of a device, used as an input to access decisions.
- **Break-glass account**: a tightly controlled emergency account used when normal sign-in is unavailable.
