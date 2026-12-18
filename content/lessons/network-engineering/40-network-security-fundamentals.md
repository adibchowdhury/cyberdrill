# Module 40: Network Security Fundamentals

Every network you build or run will be probed, misused or broken by someone or something, whether that is an outside attacker, a careless insider or a plain hardware failure. Network security is the work of making that harder and less costly. This module gives you the vocabulary and the thinking you need before the tools in the next modules (access control lists, firewalls, VPNs and more). You will learn the three goals security protects, the threats you will meet most, why layered defences beat any single control, how to shrink what an attacker can reach, and how written policy ties it together. Examples use invented companies and private or documentation addresses.

## Lesson 1: Confidentiality, integrity and availability

Security people describe what they protect with three words, often called the CIA triad. Nearly every security control, and nearly every incident, can be described by which of the three it supports or breaks.

### Key ideas
- **Confidentiality** means only authorised people and systems can read the data. Encryption, access control and separating networks all support it. A leaked customer list is a confidentiality failure.
- **Integrity** means data and systems are not changed without authorisation, and you can tell if they were. Hashes, digital signatures and change control support it. A tampered firmware image or an altered DNS record is an integrity failure.
- **Availability** means the network and its services work when people need them. Redundant links, spare hardware, capacity planning and protection against floods of traffic support it. A switch that fails with no backup, or a denial-of-service attack, is an availability failure.
- **The three can pull against each other.** Locking a system down tightly helps confidentiality but can hurt availability if staff cannot do their jobs. Good design chooses the right balance for each system.
- **Priorities differ by system.** A hospital's patient records need confidentiality and integrity. A factory control network may put availability first, because stopping the line costs money every minute.
- **Related ideas build on the triad.** *Authentication* proves who or what is asking. *Authorisation* decides what they may do. *Accounting* (logging) records what they did. Together these are often called AAA.
- **Network examples of each goal.** Using HTTPS instead of HTTP protects confidentiality in transit. Verifying a signed configuration backup protects integrity. Two uplinks to two different switches protect availability.

### In practice
Take a small dental office with a file server, a few PCs, a Wi-Fi network and one internet router. Ask the three questions for each asset:

```text
Asset: patient records on the file server
  Confidentiality: who may read them? (reception, dentists, not guests on Wi-Fi)
  Integrity: who may change them? Are changes logged? Are backups tested?
  Availability: how long can the office work without them? (about 1 hour)

Asset: guest Wi-Fi
  Confidentiality: guests must not reach the file server
  Integrity: guests must not be able to alter office equipment
  Availability: low priority, can be turned off during an incident
```

Then connect each answer to a control: a separate VLAN for guests, file permissions for the records, nightly backups with a restore test, and a second internet link only if one hour of downtime is too long.

You can see a confidentiality control at work by comparing two capture views of the same web request. A packet capture of plain HTTP shows the page text and any form data. A capture of HTTPS shows only the destination and encrypted bytes.

### Common mistakes
- Treating security as only confidentiality and forgetting that downtime and silent data changes are also security failures.
- Applying the same controls everywhere instead of matching them to what each system needs.
- Confusing authentication (who are you?) with authorisation (what may you do?).
- Assuming a backup protects availability without ever testing a restore.
- Thinking an internal network needs no confidentiality controls because "everyone inside is trusted".

### Key terms
- **CIA triad**: confidentiality, integrity and availability, the three goals of information security.
- **Confidentiality**: keeping data readable only by those allowed to see it.
- **Integrity**: keeping data and systems unchanged except by authorised actions, and detecting changes.
- **Availability**: keeping systems and data usable when needed.
- **AAA**: authentication, authorisation and accounting.

## Lesson 2: Common network threats

A threat is something that could cause harm. Knowing the usual threats tells you where to spend limited time and money. Most real incidents use well-known methods, not exotic ones.

### Key ideas
- **Threat, vulnerability and risk are different things.** A *threat* is what could do harm (an attacker, malware, a flood). A *vulnerability* is a weakness it could use (an unpatched router, a default password). *Risk* is the chance and cost of the threat using the vulnerability.
- **Threat actors vary.** They include criminals seeking money, insiders who misuse access (on purpose or by mistake), and groups with a political or state aim. Most attacks you will see are opportunistic: automated scans looking for any open weakness.
- **Reconnaissance** comes first. Attackers scan address ranges and ports to find live hosts and services. A port scan itself does no damage but shows what an attacker is learning.
- **Malware** is harmful software: viruses, worms that spread on their own across a network, ransomware that encrypts files and demands payment, and trojans that pretend to be useful software. A flat network lets one infected PC reach everything.
- **Denial of service (DoS)** attacks overload a link, device or server so real users cannot get in. A *distributed* attack (DDoS) uses many sources at once.
- **Spoofing and man-in-the-middle** attacks pretend to be a trusted device or sit between two parties. Examples are ARP spoofing on a local network, fake DHCP servers, and rogue access points.
- **Password and credential attacks** include guessing (brute force and password spraying), reusing passwords leaked elsewhere, and stealing credentials with phishing. Weak or default credentials on network devices are especially common.
- **Social engineering** targets people, not equipment. A convincing phone call or email can get a password or a door held open, and no firewall stops it.
- **Misconfiguration and neglect** cause many incidents: unpatched firmware, open management ports, forgotten test devices, and permissive rules added "temporarily".
- **Insider and physical threats** matter too. Someone with a USB drive, or a plugged-in rogue device in an empty meeting room, bypasses the perimeter completely.

### In practice
A basic way to see what an outsider sees is to scan your own equipment, with permission. This example scans one address in a documentation range with the Nmap tool:

```bash
nmap -sV 192.0.2.10
```

The output lists open ports and the service on each, for example:

```text
PORT    STATE SERVICE VERSION
22/tcp  open  ssh     OpenSSH 9.6
80/tcp  open  http    nginx 1.24
23/tcp  open  telnet
```

Telnet on port 23 is a finding: it sends passwords in clear text, so it should be replaced with SSH. Only scan networks you own or are authorised in writing to test; scanning others can be illegal and will be logged.

On a Cisco switch you can see signs of one local threat. Repeated changes to the MAC address on a port, or a server MAC that suddenly moves, may mean spoofing:

```text
show mac address-table address aaaa.bbbb.cccc
show logging | include MACFLAP
```

Later modules cover the controls that stop these attacks. For now, practise naming the threat, the vulnerability it uses and the goal (confidentiality, integrity or availability) it breaks.

### Common mistakes
- Focusing only on outside attackers and ignoring insiders, mistakes and lost devices.
- Treating every scan in the logs as an emergency. Constant background scanning is normal; act on what succeeds.
- Leaving default usernames and passwords on routers, switches, cameras and printers.
- Scanning systems without written permission.
- Assuming that a small organisation is not a target. Automated attacks do not choose by size.

### Key terms
- **Threat**: something that could cause harm to a system or its data.
- **Vulnerability**: a weakness a threat can use.
- **Risk**: the likelihood of harm and its cost.
- **Malware**: software built to damage, spy on or take control of systems.
- **Denial of service (DoS)**: an attack that makes a service unavailable by overloading it.
- **Man-in-the-middle**: an attack where someone secretly sits between two parties and reads or alters their traffic.
- **Social engineering**: tricking people into giving access or information.

## Lesson 3: Defense in depth

No single control stops everything, and every control can fail or be misconfigured. Defence in depth means using several independent layers, so that an attacker who gets past one still faces others.

### Key ideas
- **Layers cover different places.** Common layers are physical (locked rooms, cabinets), perimeter (a firewall between the internet and the network), network (segmentation with VLANs and internal filtering), host (patched systems, endpoint protection), application (secure software, input checks) and data (encryption, backups).
- **Layers should be independent.** If two controls fail for the same reason, such as one shared password, they are one layer, not two.
- **Different control types work together.** *Preventive* controls stop an attack (a firewall rule). *Detective* controls notice one (logs, alerts, an intrusion detection system). *Corrective* controls recover (backups, rebuilding a device from a known good image).
- **Least privilege** gives each user, device and service only the access it needs. A printer should not be able to reach the finance server, and a help-desk account should not have domain administrator rights.
- **Segmentation limits the blast radius.** Splitting the network into zones (staff, servers, guests, management) means a compromise in one zone does not automatically reach the others. Traffic between zones passes through a point where it can be filtered and logged.
- **Fail safely.** Decide what happens when a control breaks. A firewall that fails closed blocks traffic; one that fails open lets it through. The right choice depends on the system.
- **Security is a process, not a product.** Patching, reviewing rules, testing backups and checking logs must be done regularly. Controls that are never reviewed decay.
- **Do not trust the perimeter alone.** A network with a strong edge and a flat, open inside falls entirely to one stolen laptop. This is why modern designs also protect inside traffic, a theme of the later module on zero trust.

### In practice
Picture a small company's path from the internet to its file server and the layers on it:

```text
Internet
  -> Edge firewall            (blocks unsolicited inbound traffic)
  -> Server VLAN firewall rule (only staff VLAN may reach file server, ports 445)
  -> File server host firewall (second filter on the server itself)
  -> File permissions         (only the Finance group can open the share)
  -> Encrypted backup         (recover if everything above fails)
```

An attacker who phishes a staff password still has to pass the VLAN rule, the file permissions and, if they try to destroy data, face a backup they cannot reach. Each layer is simple; together they are strong.

You can see segmentation as configuration. On a Cisco switch, two VLANs keep staff and guests apart at layer 2:

```text
vlan 10
 name STAFF
vlan 30
 name GUEST
!
interface GigabitEthernet1/0/5
 switchport mode access
 switchport access vlan 30
```

The guest VLAN then has no route to the staff VLAN unless a router or firewall allows it, which is where filtering rules are applied in the next modules.

### Common mistakes
- Relying on one expensive device, usually the edge firewall, and leaving everything inside open.
- Counting two controls as two layers when they depend on the same thing.
- Adding layers nobody monitors. A control with no logs or alerts cannot tell you it was attacked.
- Giving broad permissions "to make it work" and never narrowing them afterwards.
- Never testing recovery. A backup that cannot be restored is not a corrective control.

### Key terms
- **Defense in depth**: using several independent layers of security so one failure is not fatal.
- **Least privilege**: giving only the access needed to do the job.
- **Segmentation**: dividing a network into zones to limit how far an attack can spread.
- **Preventive, detective and corrective controls**: controls that stop, notice and recover from an attack.
- **Fail closed**: when a control fails, it blocks access rather than allowing it.

## Lesson 4: Reducing the attack surface

The attack surface is everything an attacker could try to reach or abuse: open ports, running services, exposed devices, user accounts and people. A smaller surface means fewer ways in and less to defend.

### Key ideas
- **Inventory first.** You cannot protect what you do not know about. Keep a current list of devices, their addresses, owners, software versions and roles. Unknown devices on a network are a finding.
- **Turn off what you do not use.** Disable unused services and protocols on devices (old Telnet, HTTP management, SNMP versions 1 and 2c where possible), and shut down unused switch ports.
- **Close unneeded ports.** Every open port on a host or firewall is something to maintain. Expose only what a business need requires, and only to those who need it.
- **Patch and update.** Known vulnerabilities in routers, switches, firewalls and servers are the easiest route in. Track vendor security notices and apply updates on a schedule, testing first.
- **Change defaults.** Replace default passwords and remove default accounts. Use unique credentials per device and keep them in a password manager or vault.
- **Separate management traffic.** Put device management (SSH, web interfaces, SNMP) on a dedicated management network, reachable only from a few admin systems, never from the internet.
- **Harden switch ports.** Use port security or similar features so an unknown device cannot simply plug in, and put unused ports in an unused VLAN, shut down.
- **Limit what the internet sees.** Publish services through a controlled point, such as a reverse proxy or a DMZ (a separate zone for public-facing servers), not directly from the internal network.
- **Remove old and unowned things.** Retire old equipment, stale accounts and forgotten test servers, because nobody patches what nobody remembers.
- **People are part of the surface.** Training users to spot phishing and report problems reduces risk that technology alone cannot.

### In practice
On a Cisco IOS switch, shut down unused ports and move them to a dead-end VLAN:

```text
vlan 999
 name UNUSED
!
interface range GigabitEthernet1/0/20 - 24
 description UNUSED
 switchport mode access
 switchport access vlan 999
 shutdown
```

Disable insecure management on a router or switch and allow only SSH from the management network:

```text
no ip http server
ip ssh version 2
line vty 0 4
 transport input ssh
 access-class MGMT-ONLY in
```

Here `MGMT-ONLY` is an access list you define to permit only admin addresses; access lists are covered in the next module.

To list what a Linux server is listening on, and decide whether each service is needed:

```bash
ss -tulpn
```

Each line shows a protocol, a local address and port, and the program using it. A database listening on `0.0.0.0:3306` is reachable from any network the server is on; binding it to `127.0.0.1` or a private address shrinks the surface.

### Common mistakes
- Leaving default credentials in place on "internal-only" equipment.
- Exposing management interfaces to the internet for convenience.
- Opening a firewall port for testing and never closing it.
- Patching servers but forgetting network devices, printers and cameras.
- Keeping no inventory, so rogue and forgotten devices go unnoticed.

### Key terms
- **Attack surface**: all the points where an attacker could try to enter or abuse a system.
- **Hardening**: configuring a system to remove unneeded features and reduce weaknesses.
- **Patching**: installing vendor updates that fix security flaws.
- **DMZ**: a separate network zone that holds public-facing servers, isolated from the internal network.
- **Management network**: a dedicated network used only to administer devices.

## Lesson 5: Security policies for networks

Technology alone does not keep a network safe. People need written rules that say what is allowed, who decides, and what to do when something goes wrong. These written rules are security policies.

### Key ideas
- **A policy states intent.** It is a short, approved document that says what must or must not happen, for example "all remote access must use multi-factor authentication". It says what, not the exact commands.
- **Standards, procedures and guidelines sit beneath it.** A *standard* sets a specific requirement (a minimum password length, an approved encryption setting). A *procedure* gives step-by-step instructions (how to onboard a new switch). A *guideline* is advice that is not mandatory.
- **Common network policies include:**
  - **Acceptable use**: what staff may do on the network and with company devices.
  - **Access control**: who gets access to what, how it is requested, approved and removed.
  - **Password and authentication**: length, multi-factor rules and how device credentials are stored.
  - **Remote access**: who may connect from outside and how.
  - **Change management**: how changes are requested, tested, approved and recorded.
  - **Patch management**: how quickly updates are applied, by risk.
  - **Logging and monitoring**: what is recorded, for how long, and who reviews it.
  - **Incident response**: how to report, contain, investigate and recover from an incident, and who to call.
  - **Backup and recovery**: what is backed up, how often and how restores are tested.
- **Policies need an owner and a review date.** Out-of-date policy is ignored. Review at least yearly and after major incidents or changes.
- **Policy must be enforceable and measurable.** A rule nobody can check ("be careful with passwords") fails. A rule such as "device passwords are at least 14 characters and stored in the vault" can be audited.
- **Exceptions are recorded.** When a rule cannot be met, someone with authority approves the exception, with a reason and an end date.
- **Compliance and law can shape policy.** Regulations and standards, such as PCI DSS for card payments or HIPAA for US health data, set requirements the policy must meet. Your job is to follow the organisation's rules and raise gaps, not to interpret the law alone.
- **Policies are only useful if people know them.** Training and easy access to the documents matter as much as the wording.

### In practice
A short remote access policy for the dental office might read:

```text
Remote Access Policy (v1.2, owner: IT manager, review: June each year)
1. Staff may connect remotely only through the company VPN.
2. VPN sign-in requires a password and a second factor.
3. Remote access is granted by the IT manager and removed on the day a person leaves.
4. Personal devices must meet the device standard before connecting.
5. Exceptions need written approval from the practice owner and expire after 90 days.
```

Then the network engineer turns it into controls and checks: the VPN configuration enforces the second factor, an access list limits what VPN users can reach, and a monthly review compares VPN accounts to the staff list.

A basic change record, which supports the change management policy:

```text
Change: block inbound Telnet on edge firewall
Reason: Telnet found open in scan on 192.0.2.10
Risk: low (no staff use Telnet; SSH available)
Rollback: remove rule 45
Approved by: IT manager
Date/time: after hours, Saturday
```

When you assess a network (the project for this module), compare what exists against what policy says should exist, list the gaps, and rank them by risk so the most serious are fixed first.

### Common mistakes
- Writing policies that are never read, reviewed or enforced.
- Copying a template without adjusting it to the real network.
- Writing vague rules that cannot be checked.
- Allowing exceptions with no owner, reason or expiry date.
- Having no incident response plan until an incident happens.

### Key terms
- **Security policy**: an approved document that sets the rules for protecting an organisation's information and systems.
- **Standard**: a specific, mandatory requirement that supports a policy.
- **Procedure**: step-by-step instructions for carrying out a task.
- **Acceptable use policy**: rules for how staff may use the network and devices.
- **Incident response**: the planned process for handling a security incident.
- **Risk assessment**: a review that identifies threats and weaknesses and ranks them by likelihood and impact.
