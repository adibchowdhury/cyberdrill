# Module 40: Network Security Fundamentals

Every network you build or run will be probed, misused or broken by someone or something, whether that is an outside attacker, a careless insider or a plain hardware failure. Network security is the work of making that harder and less costly. This module gives you the vocabulary and the thinking you need before the tools in the next modules (access control lists, firewalls, VPNs and more). You will learn the three goals security protects, the threats you will meet most, why layered defences beat any single control, how to shrink what an attacker can reach, and how written policy ties it together. Examples use invented companies and private or documentation addresses.

## Lesson 1: Confidentiality, integrity and availability

Security can feel like an endless list of tools and attacks. A small set of ideas organises all of it, and the most basic is the **CIA triad**: confidentiality, integrity and availability. Almost every security control exists to support one of the three, and almost every incident can be described as one of them failing. By the end of this lesson you should be able to take any asset, such as a file server or a Wi-Fi network, and say what protecting it actually means. The running example is a small dental office with a file server of patient records, a few PCs, a guest Wi-Fi network and one internet router.

### Confidentiality: only the right people can read it

**Confidentiality** means information can be read only by the people and systems allowed to read it. If a stranger can open the patient records, confidentiality has failed, whether they got in through a stolen password, an open file share or a capture of unencrypted traffic.

Three kinds of control support it. Access control decides who may open what, for example only the dentists and reception staff may open the records folder. Encryption makes data unreadable to anyone without the key, both when it is stored and when it travels across the network. Separation keeps people who have no need to see the data on a different network, which is why the dental office puts guest Wi-Fi on its own VLAN where the file server cannot be reached. You can see the value of encryption by comparing two packet captures of the same web request: a capture of plain HTTP shows the page text and any form data, while a capture of HTTPS shows only the destination and a stream of unreadable bytes.

### Integrity: nobody changes it without permission

**Integrity** means data and systems stay correct. They change only through authorised actions, and you can tell when something else changed them. If someone alters a patient's allergy record, or a tampered firmware image is loaded onto a router, or an attacker edits a DNS record so that the bank's name points to a fake site, integrity has failed. The harm can be worse than a leak, because wrong data looks like real data and people act on it.

Controls here include file permissions that limit who may write, logs that record who changed what, **hashes** (a short fingerprint calculated from data, which changes completely if even one byte changes) and **digital signatures**, which let you check that a file came from its claimed author and was not altered. Change control belongs here too: a written record of who changed a device and why makes unauthorised changes stand out.

### Availability: it works when people need it

**Availability** means the network and its services are usable when needed. Imagine the dental office's router dies on a Monday morning. Nothing has been stolen or altered, yet nobody can open an appointment, so availability has failed. A **denial-of-service** attack is the deliberate version, flooding a link or server so that real users cannot get through.

Availability is protected by redundancy (a second link or spare device), capacity planning (enough bandwidth and memory for busy times), maintenance, and backups. A backup only protects availability if restoring from it has been tested. One that has never been restored is a hope, not a control.

The three goals also help you describe an incident precisely, which matters when you report it. "The server was hacked" says little. "An attacker read the customer table, so confidentiality failed, and also deleted two files, so integrity and availability failed" tells the team what to restore, what to tell customers and which controls were missing.

### Balancing the three

The three goals can pull against each other. Locking a system down tightly helps confidentiality, but if staff cannot log in during a busy day, availability has suffered and people will find unsafe workarounds. Good design chooses the right balance for each system. A hospital's patient records need confidentiality and integrity above all. A factory's control network often puts availability first, because stopping the line costs money every minute. The question is not "how secure can we make it" but "what does failure cost here, and which of the three matters most?"

### The people questions: AAA

Three related ideas answer questions about people and devices. **Authentication** proves who or what is asking, for example a password plus a code. **Authorisation** decides what that identity may do once proven. **Accounting** records what it did. Together they are called **AAA**. Keep authentication and authorisation apart in your head: signing in successfully does not mean you may open everything. Accounting is what makes the other two checkable later. If the records folder is opened at 3 a.m. by an account that never works nights, the log lets you ask why. In the dental office, reception staff authenticate with a password and a code, authorisation lets them open appointments but not accounting files, and the server log records each file they open. Remove any one of the three and a gap appears: without authentication you do not know who it was, without authorisation everyone can do everything, and without accounting you cannot investigate afterwards.

### In practice

Ask the three questions about each asset and write the answers down:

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

Then connect each answer to a control: a separate VLAN for guests, file permissions for the records, nightly backups with a restore test, and a second internet link only if one hour of downtime is too long. The answers decide how much to spend, which is the point of asking.

### Common mistakes

- Treating security as only confidentiality and forgetting that downtime and silent data changes are also security failures.
- Applying the same controls everywhere instead of matching them to what each system needs.
- Confusing authentication (who are you?) with authorisation (what may you do?).
- Assuming a backup protects availability without ever testing a restore.
- Thinking an internal network needs no confidentiality controls because "everyone inside is trusted".

### Key ideas

- Confidentiality, integrity and availability describe what security protects, and any incident breaks at least one.
- Confidentiality uses access control, encryption and separation; integrity uses permissions, hashes, signatures and logs; availability uses redundancy, capacity and tested backups.
- The goals conflict, and the balance depends on what failure costs for each system.
- AAA covers who you are, what you may do, and a record of what you did.

### Key terms

- **CIA triad**: confidentiality, integrity and availability, the three goals of information security.
- **Confidentiality**: keeping data readable only by those allowed to see it.
- **Integrity**: keeping data and systems unchanged except by authorised actions, and detecting changes.
- **Availability**: keeping systems and data usable when needed.
- **Hash**: a fingerprint of data that changes if the data changes.
- **AAA**: authentication, authorisation and accounting.

## Lesson 2: Common network threats

Lesson 1 said what we protect. This lesson covers what we protect it from. Knowing the usual threats tells you where to spend limited time and money, because most real incidents use well-known methods, not exotic ones. You will learn the difference between a threat, a vulnerability and a risk, then follow the typical stages of an attack and the common techniques, always tied back to which goal each one breaks.

### Threat, vulnerability and risk

These three words are often mixed up. A **threat** is something that could do harm: an attacker, a piece of malware, a flood of traffic, a careless employee. A **vulnerability** is a weakness the threat could use, such as an unpatched router or a default password. **Risk** is the chance that the threat uses the vulnerability, combined with how costly that would be. A weak password on an internet-facing router is high risk because both the chance and the cost are high. The same weak password on a lab device with no data on it is low risk.

This matters because you cannot remove every threat, but you can remove vulnerabilities and you can rank risks. The practical question is always: which weakness is most likely to be used, and what would it cost us?

### Who the attackers are

Threat actors differ in motive. Criminals want money, through stolen data, fraud or ransom. Insiders misuse the access they already have, sometimes on purpose and often by mistake. Some groups act for political or state aims. Most attacks you will meet are not aimed at you personally. They are automated: software that scans huge ranges of internet addresses for any device with a known weakness. A small company is scanned just as a large one is, which is why "we are too small to be a target" is not a defence.

### How an attack usually unfolds

An attack often starts with **reconnaissance**: the attacker finds out what exists by scanning address ranges and ports to learn which hosts are alive and which services they run. A scan does no damage by itself, but it shows what an attacker is learning, and constant background scanning of internet-facing devices is normal. The attacker then looks for a way in, such as a vulnerable service, a guessed password or a person who can be tricked. After getting in, they try to spread to other systems and reach what they came for, and the damage appears at that stage: data stolen, files encrypted, services stopped.

### The techniques you will meet most

**Malware** is software built to do harm. A virus attaches itself to files, a **worm** spreads on its own across a network, a **trojan** pretends to be useful software, and **ransomware** encrypts files and demands payment to unlock them. On a flat network, where every device can reach every other, one infected PC can reach everything, which is why design matters as much as antivirus.

A **denial-of-service (DoS)** attack overloads a link, device or server so real users cannot get in. A *distributed* attack (DDoS) uses many sources at once, so you cannot simply block one address. **Spoofing and man-in-the-middle** attacks pretend to be a trusted device or sit between two parties and read or change what they send. On a local network, examples are ARP spoofing, fake DHCP servers and rogue access points.

**Credential attacks** target logins: guessing passwords (brute force, or password spraying, which tries one common password against many accounts), reusing passwords leaked from another site, and stealing them through phishing. Default or weak passwords on network devices are especially common. **Social engineering** targets people instead of equipment: a convincing phone call or email can get a password or a door held open, and no firewall stops it.

Seeing the techniques as stages helps you decide where to look. If you see scanning in the firewall logs, you are at the first stage, and the useful question is whether anything the scanner found is actually vulnerable. If a PC suddenly contacts many other PCs on port 445, the attack may be spreading. If users cannot reach a service at all, you may be seeing the damage stage. Naming the stage tells you which control to check next and how urgent the response is.

### Mistakes and neglect

A large share of incidents come from plain neglect, not clever attacks: firmware never updated, management ports open to the internet, forgotten test devices, and rules added "temporarily" and never removed. None of these needs a skilled attacker. An automated scanner finds the open management port, tries the default password printed in the vendor's manual, and is inside within minutes. The fix is usually dull and cheap: an inventory, a patching schedule and a regular review of firewall rules. This is why risk ranking matters, because dull fixes applied everywhere beat clever defences applied to one device. Physical and insider threats count as well. Someone with a USB drive, or a rogue device plugged into a wall socket in an empty meeting room, bypasses the perimeter completely.

### In practice

A basic way to see what an outsider sees is to scan your own equipment, with permission. `nmap` is a port scanner, and the `-sV` option also asks each open port which program and version is answering. This example scans one address in a documentation range:

```bash
nmap -sV 192.0.2.10
```

The output lists open ports and the service on each:

```text
PORT    STATE SERVICE VERSION
22/tcp  open  ssh     OpenSSH 9.6
80/tcp  open  http    nginx 1.24
23/tcp  open  telnet
```

Telnet on port 23 is a finding: it sends passwords in clear text, so replace it with SSH. Only scan networks you own or are authorised in writing to test; scanning others can be illegal and will be logged.

On a Cisco switch you can see signs of one local threat. A MAC address that keeps moving between ports, called a flap, may mean spoofing or a loop:

```text
show mac address-table address aaaa.bbbb.cccc
show logging | include MACFLAP
```

The first command shows which port currently holds that address, and the second searches the log for flap messages. Later modules cover the controls that stop these attacks. For now, practise naming the threat, the vulnerability it uses and the goal it breaks.

### Common mistakes

- Focusing only on outside attackers and ignoring insiders, mistakes and lost devices.
- Treating every scan in the logs as an emergency. Constant background scanning is normal; act on what succeeds.
- Leaving default usernames and passwords on routers, switches, cameras and printers.
- Scanning systems without written permission.
- Assuming that a small organisation is not a target. Automated attacks do not choose by size.

### Key ideas

- A threat uses a vulnerability, and risk is the likelihood times the cost; you reduce risk mostly by removing vulnerabilities.
- Most attacks are automated and opportunistic, so size does not protect you.
- Attacks follow stages: reconnaissance, entry, spreading, damage.
- Common techniques are malware, denial of service, spoofing and interception, credential attacks and social engineering.
- Neglect and misconfiguration cause as many incidents as skilled attackers.

### Key terms

- **Threat**: something that could cause harm to a system or its data.
- **Vulnerability**: a weakness a threat can use.
- **Risk**: the likelihood of harm and its cost.
- **Malware**: software built to damage, spy on or take control of systems.
- **Denial of service (DoS)**: an attack that makes a service unavailable by overloading it.
- **Man-in-the-middle**: an attack where someone secretly sits between two parties and reads or alters their traffic.
- **Social engineering**: tricking people into giving access or information.

## Lesson 3: Defense in depth

Lesson 2 showed that attackers have many ways in and that people make mistakes. The answer is not one perfect control, because no such thing exists. It is **defence in depth**: several independent layers, so that an attacker who gets past one still faces others. Think of a house with a fence, a locked door, an alarm and a safe. Each can be beaten, but beating all of them takes much longer and is much more likely to be noticed. Here the example is the dental office again, protecting its patient files.

### Layers in different places

A network has several places to put a control. Physical controls come first: a locked comms cabinet, a door that needs a badge. The perimeter is the edge between the internet and your network, where a firewall blocks unsolicited inbound traffic. Inside, network controls such as VLANs and filtering divide the network into zones. Host controls protect each device: patches, a local firewall, endpoint protection. Application controls are about the software itself: sign-in checks and input validation. Data controls protect the information directly: encryption and backups.

Following the path to the patient files shows how they stack up. A request from the internet meets the edge firewall. If it passes, the server VLAN allows only the staff network to reach the file server. The server's own firewall filters again, and file permissions let only the Finance group open the share. The backups sit separately, so even if everything above fails, data can be recovered. Each layer is simple. Together they are strong.

### Independence matters

Layers help only if they fail for different reasons. If two controls both depend on one shared administrator password, an attacker who learns it beats both, so they count as one layer, not two. When you design layers, ask "what single event would defeat both of these?" If there is one, add something that does not share it. A common example is a firewall and a server that both authenticate against the same directory. If an attacker takes over a directory administrator account, both fall together. Another is two internet links that run through the same building entrance, where one digging accident cuts both. Independence is also why a backup should be kept somewhere the production accounts cannot delete. Ransomware that runs with an administrator's rights will encrypt a backup share it can reach just as it encrypts everything else.

### Three kinds of control

Controls also differ in what they do. **Preventive** controls stop an attack from succeeding, like a firewall rule or a locked door. **Detective** controls notice an attack, like logs, alerts and an intrusion detection system. **Corrective** controls help you recover, like a backup, or rebuilding a device from a known good image. You need all three kinds. A network with only prevention has no way to know it has been breached, and one with only detection watches the damage happen.

### Least privilege and segmentation

**Least privilege** means each user, device and service gets only the access it needs. A printer should not be able to reach the finance server, and a help-desk account should not be a domain administrator. The benefit shows when something goes wrong: a stolen low-privilege account can do little.

**Segmentation** applies the same idea to the network. Dividing it into zones (staff, servers, guests, management) limits the blast radius, the area an attack can reach after a compromise. Traffic between zones passes through a point where it can be filtered and logged. Without segmentation, a single infected laptop can reach every server. In the dental office, putting the reception PCs, the server and the guest Wi-Fi in separate zones means an infected visitor phone never even sees the file server's address.

### Failing safely and staying alive

Decide in advance what happens when a control breaks. A firewall that **fails closed** blocks traffic when it fails, protecting the network at the cost of availability. One that **fails open** lets traffic through. The right choice depends on the system: a door to a data room should fail closed, while the door of a building on fire should fail open. Finally, security is a process, not a product. Patching, reviewing firewall rules, testing backups and reading logs must happen regularly, or controls decay. A strong edge with a flat and open inside falls entirely to one stolen laptop, which is why modern designs also protect traffic inside the network, the theme of the later module on zero trust.

### In practice

The layers on the path to the file server, written as a diagram:

```text
Internet
  -> Edge firewall            (blocks unsolicited inbound traffic)
  -> Server VLAN firewall rule (only staff VLAN may reach file server, port 445)
  -> File server host firewall (second filter on the server itself)
  -> File permissions         (only the Finance group can open the share)
  -> Encrypted backup         (recover if everything above fails)
```

An attacker who phishes a staff password still has to pass the file permissions and, if they try to destroy data, face a backup they cannot reach.

Segmentation appears as configuration. On a Cisco switch, two VLANs keep staff and guests apart at layer 2. `vlan 10` creates the VLAN and `name` labels it, and `switchport access vlan 30` places port 5 in the guest VLAN:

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

The guest VLAN then has no route to the staff VLAN unless a router or firewall allows it, which is where the filtering rules of the next modules apply.

### Common mistakes

- Relying on one expensive device, usually the edge firewall, and leaving everything inside open.
- Counting two controls as two layers when they depend on the same thing.
- Adding layers nobody monitors. A control with no logs or alerts cannot tell you it was attacked.
- Giving broad permissions "to make it work" and never narrowing them afterwards.
- Never testing recovery. A backup that cannot be restored is not a corrective control.

### Key ideas

- Defence in depth uses several independent layers: physical, perimeter, network, host, application and data.
- Layers that fail for the same reason are one layer.
- Use preventive, detective and corrective controls together.
- Least privilege limits what a compromised account can do; segmentation limits where an attack can spread.
- Decide whether each control fails open or closed, and keep reviewing, patching and testing.

### Key terms

- **Defense in depth**: using several independent layers of security so one failure is not fatal.
- **Least privilege**: giving only the access needed to do the job.
- **Segmentation**: dividing a network into zones to limit how far an attack can spread.
- **Preventive, detective and corrective controls**: controls that stop, notice and recover from an attack.
- **Fail closed**: when a control fails, it blocks access rather than allowing it.
- **Blast radius**: how much a single compromise can affect.

## Lesson 4: Reducing the attack surface

Every open port, running service, exposed device and user account is a place an attacker could try to enter. Together they form the **attack surface**. Lesson 3 added layers around what you protect; this lesson takes the other approach and shrinks what there is to attack in the first place. A service that is switched off cannot be exploited, and a device that is not on the network cannot be scanned. The example is a small company with an office switch, a router, a file server and a few forgotten leftovers.

### Know what you have

You cannot protect what you do not know about, so the first step is an **inventory**: a current list of devices with their addresses, owners, software versions and roles. Once you have it, an unknown device on the network is a finding to investigate, not a curiosity. Forgotten test servers and old equipment are the usual leaks, because nobody patches what nobody remembers. Retire old equipment and stale accounts, and give every device an owner. Inventories decay unless someone owns them, so tie them to normal work: a new device is not connected until it is listed, and a retired one is removed from the list the same day. You can also check the list against reality. A scan of your own address ranges will show hosts nobody wrote down, and the switch's MAC address table shows which devices are on which ports. Any difference between the paper list and what the network shows is exactly the kind of unknown device an attacker would use.

### Turn off and close what is not needed

Most devices ship with more enabled than any one site needs. Disable unused services and protocols, such as Telnet, HTTP management and, where possible, SNMP versions 1 and 2c, which send a shared community string in clear text. Shut down unused switch ports, because an open wall socket is an invitation. On firewalls and hosts, open only the ports a business need requires and expose them only to those who need them. A rule opened "for testing" and left behind is one of the most common sources of exposure.

Consider the forgotten leftovers in our example company. A test server built two years ago still runs an old web application, and a camera in the car park still has its factory password. Neither is in anyone's inventory, so neither is patched, and both are reachable from the office network. Shrinking the surface means finding such items and either bringing them under management or switching them off. Make it routine with a regular review: list what is listening, list what is connected, compare to the inventory, and remove the difference.

### Keep software current and defaults changed

Known vulnerabilities in routers, switches, firewalls and servers are the easiest way in, because attackers' scanners look for exactly those versions. Track vendor security notices and install updates on a schedule, testing first where you can. Include network devices, printers and cameras: they are often forgotten because they are not "computers". Replace default usernames and passwords on everything and use unique credentials per device, stored in a password manager or vault, so one stolen password does not open the whole network.

### Separate management and control what the internet sees

Administration interfaces (SSH, web consoles, SNMP) are the most valuable targets on a network. Put them on a dedicated **management network** that only a few administrator systems can reach, and never publish them to the internet. On switches, use port security or similar features so an unknown device cannot simply plug in, and put unused ports into an unused VLAN, shut down.

For services that must be reachable from the internet, such as a web server, use a controlled point instead of exposing the internal network. A **DMZ** is a separate zone that holds public-facing servers. If one of them is compromised, the attacker lands in a zone with little access to the internal network. Reverse proxies serve a similar role for web services.

### People are part of the surface

Staff who can be tricked by a phishing email are as much an entry point as an open port. A phishing email can place malware on one workstation. Whether that becomes a disaster depends on the rest of the surface: whether the workstation can reach servers it has no need to reach, and whether the account it ran under had administrator rights. Short training on spotting suspicious messages, and an easy way to report them, reduces risk that technology alone cannot. This also covers physical surface: who can walk into the comms room, and what happens to old drives.

### In practice

On a Cisco IOS switch, shut down unused ports and move them to a dead-end VLAN. `interface range` applies the same settings to several ports, and `shutdown` turns them off:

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

Disable insecure management and allow only SSH, only from the management network. `no ip http server` turns off the plain HTTP management page, `ip ssh version 2` requires SSH version 2, `transport input ssh` on the virtual terminal lines refuses Telnet, and `access-class` limits who may connect:

```text
no ip http server
ip ssh version 2
line vty 0 4
 transport input ssh
 access-class MGMT-ONLY in
```

`MGMT-ONLY` is an access list you define to permit only administrator addresses; access lists are covered in the next module.

To list what a Linux server is listening on, and decide whether each service is needed:

```bash
ss -tulpn
```

`ss` shows sockets. The options choose TCP (`-t`), UDP (`-u`), listening sockets only (`-l`), the program name (`-p`) and numeric ports (`-n`). Each line shows a protocol, a local address and port, and the program using it. A database listening on `0.0.0.0:3306` is reachable from any network the server is on; binding it to `127.0.0.1` or a private address shrinks the surface.

### Common mistakes

- Leaving default credentials in place on "internal-only" equipment.
- Exposing management interfaces to the internet for convenience.
- Opening a firewall port for testing and never closing it.
- Patching servers but forgetting network devices, printers and cameras.
- Keeping no inventory, so rogue and forgotten devices go unnoticed.

### Key ideas

- The attack surface is everything an attacker could reach; smaller is easier to defend.
- Start with an inventory, then remove unused services, ports, accounts and equipment.
- Patch everything including network devices, and replace default credentials.
- Keep management on its own network and publish internet services through a DMZ or proxy.
- People and physical access belong to the surface too.

### Key terms

- **Attack surface**: all the points where an attacker could try to enter or abuse a system.
- **Hardening**: configuring a system to remove unneeded features and reduce weaknesses.
- **Patching**: installing vendor updates that fix security flaws.
- **DMZ**: a separate network zone that holds public-facing servers, isolated from the internal network.
- **Management network**: a dedicated network used only to administer devices.
- **Inventory**: a current list of devices, owners, versions and roles.

## Lesson 5: Security policies for networks

Technology alone does not keep a network safe. Suppose the dental office has a firewall and good passwords, but nobody has said who may get VPN access, what happens when a new employee leaves, or who to call when ransomware appears. The controls cannot answer those questions, so people need written rules that say what is allowed, who decides, and what to do when something goes wrong. These rules are **security policies**. This lesson explains what a policy is, the kinds a network needs, and how an engineer turns policy into configuration and checks.

### Policy, standard, procedure and guideline

These four terms form a ladder, from intent to detail. A **policy** is a short, approved document that states what must or must not happen, for example "all remote access must use multi-factor authentication". It says what and why, never the exact commands, so it can last for years. A **standard** gives a specific requirement that supports the policy, such as a minimum password length or an approved encryption setting. A **procedure** is step-by-step instructions, such as how to add a new switch to the network. A **guideline** is advice that is not mandatory. Keeping them separate lets you change a setting in a standard without rewriting a policy that management approved.

### The policies a network needs

Most organisations end up with a set like the following, each covering a part of running the network.

| Policy | What it settles |
| --- | --- |
| Acceptable use | What staff may do on the network and with company devices |
| Access control | Who gets access to what, and how access is requested, approved and removed |
| Password and authentication | Length, multi-factor rules and how device credentials are stored |
| Remote access | Who may connect from outside, and how |
| Change management | How changes are requested, tested, approved and recorded |
| Patch management | How quickly updates are applied, ranked by risk |
| Logging and monitoring | What is recorded, for how long, and who reviews it |
| Incident response | How to report, contain, investigate and recover, and who to call |
| Backup and recovery | What is backed up, how often, and how restores are tested |

An engineer does not need to write all of these, but should know where each applies. The change management policy, for example, is what stops someone editing a firewall at noon on a Friday without telling anyone.

The table is a checklist, not a command. A very small office may fold several into one short page. What matters is that each question has an answer: who approves a firewall change, how fast critical patches are applied, who is called when something goes wrong. A network with no incident response policy tends to discover its policy in the middle of an incident, with people guessing who may disconnect the server, who talks to customers and who tells management.

### What makes a policy work

A policy works only if it can be followed and checked. "Be careful with passwords" cannot be audited. "Device passwords are at least 14 characters and stored in the password vault" can be checked by looking. Good policies also have an owner and a review date, usually at least yearly and after major incidents or changes, because outdated policy gets ignored.

Rules sometimes cannot be met, so a policy needs an **exception** process. Someone with authority approves the exception, records the reason, and sets an end date. Without that, exceptions pile up unnoticed and become the weakest part of the network.

### Law, standards and people

Some rules come from outside. Regulations and industry standards, such as PCI DSS for card payments or HIPAA for US health data, set requirements that your policy must meet. The network engineer's job is to follow the organisation's own rules and to raise gaps, not to interpret the law alone; ask the compliance or legal owner. If the dental office takes card payments, for example, the payment card standard may dictate how the payment terminal's network must be separated from the rest, and that requirement flows down into VLANs and firewall rules you will configure. Finally, a policy nobody has read protects nothing, so training and easy access to the documents matter as much as the wording.

### From policy to the network

A network engineer turns each policy into controls and checks. A remote access rule becomes a VPN configuration that enforces a second factor, an access list that limits what VPN users can reach, and a monthly check that compares VPN accounts to the staff list. The policy says what is required, the configuration enforces it, and the check proves it. If any of the three is missing, the policy is only a wish: with no configuration nothing enforces it, and with no check nobody knows whether it still holds. Write the check down, say who runs it and how often, and keep the evidence, such as a dated export of the VPN user list, because an auditor or a manager investigating an incident will ask for it. When you assess a network, as in this module's project, compare what exists against what policy says should exist, list the gaps and rank them by risk so the most serious are fixed first.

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

Each line can be checked, owned and dated. A basic change record supports the change management policy:

```text
Change: block inbound Telnet on edge firewall
Reason: Telnet found open in scan on 192.0.2.10
Risk: low (no staff use Telnet; SSH available)
Rollback: remove rule 45
Approved by: IT manager
Date/time: after hours, Saturday
```

The record says why, how risky it is, how to undo it and who agreed. If the change goes wrong, the rollback line saves time.

### Common mistakes

- Writing policies that are never read, reviewed or enforced.
- Copying a template without adjusting it to the real network.
- Writing vague rules that cannot be checked.
- Allowing exceptions with no owner, reason or expiry date.
- Having no incident response plan until an incident happens.

### Key ideas

- A policy states intent; standards, procedures and guidelines supply detail.
- A network needs policies for use, access, passwords, remote access, change, patching, logging, incident response and backup.
- Good policy is checkable, owned and reviewed, with recorded and expiring exceptions.
- Laws and standards may shape policy; raise gaps instead of interpreting the law alone.
- The engineer turns policy into configuration, then checks that it holds.

### Key terms

- **Security policy**: an approved document that sets the rules for protecting an organisation's information and systems.
- **Standard**: a specific, mandatory requirement that supports a policy.
- **Procedure**: step-by-step instructions for carrying out a task.
- **Acceptable use policy**: rules for how staff may use the network and devices.
- **Incident response**: the planned process for handling a security incident.
- **Risk assessment**: a review that identifies threats and weaknesses and ranks them by likelihood and impact.
