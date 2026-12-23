# Module 10: Physical Security

If someone can walk up to a server, plug into a network port or take a laptop, software controls can be bypassed. Physical security protects people, buildings, equipment and the data inside them. This module explains why it belongs to cybersecurity, how perimeters, doors, badges and visitor management work, how to handle tailgating, shoulder surfing and clean desks, how to dispose of media and protect equipment, and how environmental controls and server room security keep systems running. As elsewhere, the aim is defence: how to build, review and run these controls.

## Lesson 1: Why physical security is part of cybersecurity

Redwood Accounting is an office of 30 people on the first floor of a shared building. It has strong passwords, multi-factor authentication and an up-to-date firewall. One Friday evening a man in a courier jacket walks in behind a departing employee, finds an empty meeting room, plugs a small device into the wall network socket and leaves. None of Redwood's software controls noticed, because the person was inside the network before any of them applied. This lesson explains why doors, locks and sockets belong in a cybersecurity programme. By the end you should be able to describe how physical and digital security overlap, explain defence in depth for a building, and name the types of control you will meet.

### Where physical and digital meet

Digital controls assume that the hardware is in the hands of the right people. If that assumption breaks, many of them stop working. A stolen laptop with an unencrypted disk is a data breach, whatever the password says, because the thief can remove the disk and read it elsewhere. An open network port in a waiting room is a way onto the internal network that skips the firewall entirely. A server cupboard with a broken lock lets anyone reset a machine, attach a keyboard or take a backup drive. Equally, a flood or a power cut can take down systems with no attacker involved.

**Physical security** is the set of controls that stop unauthorised people from reaching places, devices and information, and that protect them from damage such as fire and water. It is often owned by the facilities team, but its failures show up as security incidents, so the security team has to understand it and test it.

### The three goals, again

Physical controls serve the same goals as any other part of security, the CIA triad you met earlier. **Confidentiality** means nobody reads what they should not, which covers a visitor glancing at a screen or reading papers left on a desk. **Integrity** means nobody tampers with equipment, for example by planting a device in a network port or swapping a card reader. **Availability** means equipment stays powered, cooled and working, so the building's power, air conditioning and fire protection are part of security too. When you review a physical control, asking which of the three it protects tells you whether it fits the risk.

### Defence in depth for a building

No single lock should be the only thing between an attacker and the data. **Defence in depth** means placing several layers, so beating one does not give access to everything. The diagram shows the layers from the street inwards. Follow a visitor from the outside boundary through the building entrance, the office door, the locked room and finally the locked rack, and notice that each layer has its own check and its own record.

{{visual:layered-physical-access}}

For Redwood, the layers could be a front door with a badge reader, an office floor with a staffed reception, a locked server cupboard, and a locked rack inside it. The man in the courier jacket got past the first layer by following someone, found no second layer between the front door and the meeting-room socket, and so reached the network. Adding a layer, such as disabling sockets in meeting rooms until a person requests them, would have made the attack harder, and an alarm on an unusual device would have made it visible.

### Types of control

Controls can be sorted by what they do, and it is useful to have a mix so that one failure is noticed by another.

| Type | What it does | Examples |
| --- | --- | --- |
| Deterrent | Discourages an attempt | Warning signs, visible cameras, good lighting |
| Preventive | Stops it happening | Locks, badge readers, barriers, locked racks |
| Detective | Notices it after the start | Alarms, CCTV, door-open sensors, access logs |
| Corrective or recovery | Limits harm and restores | Guard response, backups, an alternate site |

Controls can also be sorted by how they are delivered. **Physical** controls are things you can touch, such as doors and fences. **Technical** controls are systems, such as badge software and cameras. **Administrative** controls are rules and people, such as visitor policies and background checks on staff. A good design uses all three. A locked door is no use if the rule says staff may prop it open, and a policy is no use if there is no door.

Frameworks include these ideas. ISO/IEC 27001 Annex A has a group of physical controls, and NIST SP 800-53 has a physical and environmental protection family, identified as PE.

### Threats worth listing

When you assess a site, start from a short list of what can go wrong: theft of equipment, unauthorised entry, tampering with equipment such as a device planted in a network port, shoulder surfing (watching someone's screen), loss of a device in transit, and environmental damage from fire, water or heat. Each item on the list becomes a question for the walk-through below: who could steal this, how would they get in, would we notice, and how quickly could we recover? Writing those four questions next to each asset turns a vague worry into a concrete finding.

### In practice

- When reviewing a site, walk it as a visitor would. How far can you get without a badge? Note each door that is propped open, each unlocked cupboard with network equipment, and each unused network port that is still live.
- Record each finding with its location, the risk and a proposed fix, so it can become a ticket that someone owns. "Meeting room 2, wall socket live, plug in a device and it gets an address: disable the port or move it to a guest network."

### Common mistakes

- Treating the building as "facilities' problem" and not testing it as part of security.
- Spending on the front door while a rear loading door stays open.
- Leaving live network ports in public areas such as meeting rooms and lobbies.

### Key ideas

- Many digital controls assume the hardware is safe, so physical security is part of cybersecurity.
- Physical controls protect confidentiality, integrity and availability.
- **Defence in depth** uses layers: boundary, building, floor or office, room and rack.
- Controls are deterrent, preventive, detective or corrective, and physical, technical or administrative.
- Assess a site by walking it as a visitor and turning findings into tickets.

### Key terms

- **Physical security**: controls protecting places, people and equipment.
- **Defence in depth**: layers of controls so one failure is not enough.
- **Preventive / detective / deterrent**: controls that stop, notice or discourage an event.

## Lesson 2: Perimeter, doors, badges and visitor management

After the incident, Redwood's office manager asks what a proper entrance should look like. Access control is the discipline of deciding who can go where and when, and recording the result. It works from the outer boundary of the property inwards, and it covers staff, visitors and contractors. By the end of this lesson you should be able to describe how perimeter and door controls work, compare key, code and badge systems, explain how a visitor process should run, and review a door for gaps.

### The perimeter

The **perimeter** is the outer boundary of a site: fences, gates, lighting, bollards that stop vehicles, and the entrances themselves. Its job is to make unauthorised approach difficult and visible. Good lighting and clear lines of sight matter more than they seem, because they let guards and cameras see someone before they reach the door, and because an attacker avoids places where they can be watched. For an office on one floor of a shared building, Redwood does not control the outer boundary, which is a reason to put more weight on its own front door and reception. It is worth asking the building manager what the landlord provides, such as cameras in the lobby and out-of-hours locking, so that you know which layers exist and which are yours to add.

### Doors, keys, codes and badges

A door is the place where the decision is made. There are three main ways to control it, and each has a weakness.

A **key lock** is simple and cheap, but keys are copied, lost and handed on, and nothing records who used them. A **keypad code** removes the key, but codes are shared, written on sticky notes and rarely changed. A **badge reader** checks a card or phone against a database of who may enter. This is far better, because access can be cancelled in one place when someone leaves, and every attempt, successful or not, is logged.

A badge is something you **have**. For rooms that hold high-value equipment, add something you **know**, such as a PIN, or something you **are**, such as a fingerprint. Combining two or more makes it **multi-factor authentication for doors**, the same idea as for sign-in.

Not all badges are equal. Older low-frequency 125 kHz proximity cards send a fixed ID number with no encryption, so cheap devices can copy them. Modern smart cards use encrypted communication and mutual authentication, which makes cloning far harder. If a site still uses old proximity cards, replacing them is a worthwhile upgrade, particularly for the server room.

### Stopping two people entering on one badge

A common weakness is that one badge opens the door and several people walk through. An **access control vestibule**, older name **mantrap**, is a small space with two doors that cannot both be open at the same time. A person enters the first door, it closes, and only then does the second unlock after a valid credential is presented. Only one person can pass at a time. It is used where tailgating must be prevented, such as data centres. For a small office a vestibule is too expensive, so Redwood would rely on reception, a clear rule, and a badge reader on the inner door.

### Visitors

Visitors and contractors have a legitimate reason to be on site, which makes them an easy way for an attacker to enter. A good process has these steps:

1. The visitor signs in at reception and states who they are visiting.
2. Reception checks photo ID against an expected visit, and confirms with the host.
3. The visitor receives a **visitor badge** that looks clearly different from a staff badge.
4. A staff member acts as an **escort** and stays with the visitor at all times.
5. Time in and out are recorded, and the badge is collected when they leave.

The man in the courier jacket would have been stopped at step 2, because there was no host expecting him. Contractors need the same process even when they come every week. A cleaner or an engineer who is "always here" is exactly the person an attacker will pretend to be, so check badges against a list the office manager keeps current, and agree in advance which areas contractors may enter and at what times.

### Least privilege for doors, and reading the logs

**Least privilege** applies to doors as well as accounts: each person gets access only to the areas they need, and access is removed when they leave or change role. Without that, badge permissions accumulate until everyone can open everything. Do a review of who holds access to the most sensitive rooms every few months.

Badge systems keep a **log**. It is only useful if someone reads it. Look for entries at odd hours, repeated failed attempts, and the same badge used in two places at the same time, which suggests a copy. Report a lost badge at once, so that it can be disabled. **CCTV** (closed-circuit television) is both a deterrent and a detective control, so place cameras at entrances and keep the recordings for the period your policy and privacy law allow.

### In practice

- A quick review of one door: Who can open it? Does it close and latch by itself? If it is propped open, does an alarm sound? Is each use logged, and who can see the log?
- Summarise findings in a table that can be turned into a ticket:

```text
Control            In place?  Gap
Badge reader main  Yes        Door held open by wedge
Visitor sign-in    Paper      No ID check, no escort rule
Rear fire door     Alarm      Alarm silenced, no CCTV
Server cupboard    Key lock   Key kept in reception drawer
```

Each row names a control, says what exists and states what is missing. The last row shows a typical weakness: a good lock is pointless when the key is in an open drawer.

### Common mistakes

- Visitor badges that look like staff badges, or visitors who wander unescorted.
- Keys and codes that never change, even after staff leave.
- Collecting logs and never reading them.

### Key ideas

- The **perimeter** makes approach difficult and visible, and lighting and sight lines help guards and cameras.
- Badge readers beat keys and codes because access can be revoked centrally and every attempt is logged. Sensitive rooms add a PIN or biometric.
- Old 125 kHz proximity cards can be copied, and modern smart cards are much harder to clone.
- An **access control vestibule** admits one person at a time. A visitor process needs ID check, a distinct badge, an escort and a record.
- Apply least privilege to doors, and review badge logs and lost badges.

### Key terms

- **Access control vestibule (mantrap)**: a two-door space that admits one person at a time.
- **Escort**: a staff member who stays with a visitor.
- **Proximity card**: a contactless badge. Security depends on the card technology.
- **CCTV**: closed-circuit television cameras.

## Lesson 3: Tailgating, shoulder surfing and clean desks

Back at Redwood, the investigation shows that the intruder never used a tool or broke a lock. He relied on politeness: an employee held the door because he was carrying a box and looked as if he belonged. Many physical breaches need nothing more than courtesy, distraction and information left in view. By the end of this lesson you should be able to describe tailgating, shoulder surfing and dumpster diving, explain the defences against each, and describe how to find rogue devices.

### Tailgating and why it works

**Tailgating**, also called **piggybacking**, is following an authorised person through a controlled door without showing your own credential. Strictly, tailgating happens without the person's knowledge, and piggybacking happens with their consent, such as when they hold the door, but most people use the words interchangeably.

It works because of ordinary manners. Attackers use pretexts: carrying boxes, wearing a hi-vis jacket or courier uniform, talking on the phone, or saying they have forgotten their badge. Most people hold the door because refusing feels rude, and nobody wants to be the person who challenged a colleague's visitor. Attackers know this, and they pick moments when people are arriving or leaving together, such as the morning rush or the lunchtime exit, when a crowd makes one extra person unremarkable. Some wait outside a smoking area, where staff pass back and forth and often hold a door open. The physical attack is a form of **social engineering**, the same manipulation you met in the module on social engineering, applied at a door instead of on the phone or by email. That is why training and a supportive culture matter as much as locks.

### Defences against tailgating

No single measure is enough, because each has a gap that another covers. A policy without technology relies on everyone being brave every time, and technology without a policy is easily worked around, for example when someone props a turnstile gate open for a delivery. So combine measures and check regularly that they are being used.

- A clear policy that everyone badges in individually, including senior staff.
- **Turnstiles** or an **access control vestibule** at key entrances, so the technology enforces one person per credential.
- **Anti-passback**, a rule that a badge cannot be used to enter twice in a row without an exit between. This catches a badge that was passed back to a second person.
- Door-held-open alarms, and cameras that let someone review what happened.
- Staff who are trained, and **supported**, to politely challenge: "Can I see your badge?" or "I'll take you to reception." Managers must make clear that challenging is expected and that nobody will be criticised for it. If leaders sigh when a visitor is stopped, nobody will do it again.

It helps to give staff the words and a route to follow. A polite challenge needs no confrontation: "Hello, can I help you? I'll walk you to reception." If the person refuses, or the employee feels uneasy, the next step is simply to report it to security or the office manager, who can check the cameras and the badge log. Staff are asked to notice and report, not to stop anyone physically. Reports should be thanked even when the visitor turns out to be legitimate, since a stream of harmless reports is what a working culture looks like, and the occasional real one is the one that matters. Review each incident for the layer that failed, such as a door that does not close by itself, rather than for someone to blame.

### Shoulder surfing

**Shoulder surfing** is watching someone enter a password or PIN, or read a screen, from behind or across a room. It happens in offices, cafés, trains and airports. It needs no skill, only a good view, and a phone camera can make it worse.

Defences are simple. **Privacy screen filters** narrow the viewing angle so a screen is readable only from directly in front. Position screens away from windows and walkways. Lock the screen whenever you leave a desk. Do not type passwords where others can see, and cover the keypad when entering a PIN. These habits cost almost nothing compared with a stolen credential.

### The clean desk policy

A **clean desk policy** says that when you are away from your desk the screen is locked, and at the end of the day papers, removable media, notes with passwords and badges are put away. Sensitive documents go in locked drawers, and are shredded when finished with. It sounds fussy, but a printed client list left on a desk is a data breach waiting for a passing cleaner or visitor. Redwood's staff print tax returns and bank statements, so the rule matters there. Practical help makes it work: lockable drawers for each desk, a shredding bin near the printer, and a "print and collect" option so that documents are not left in the output tray. The policy only works if it is explained, so people understand what they are protecting, and if someone checks it occasionally and kindly.

**Dumpster diving** is searching rubbish for useful documents, such as old org charts, invoices or printed emails. Locked disposal bins and cross-cut shredding reduce the risk.

### Rogue devices

A **rogue device** is any unknown hardware connected to your systems: a USB drive left on a desk, a charger that carries hidden electronics, or a small box plugged into a network socket, as in the Redwood break-in. Defences work at three levels. Remove the opportunity: disable unused network ports, and cover or lock the ones in public areas. Control the connection: **802.1X port authentication** lets a switch accept a device only after it proves who it is, and **USB device control** can block unapproved storage. Look regularly: walk the premises, check under desks and behind equipment, and compare what is plugged in with the asset inventory.

### In practice

- Lock a Windows screen at once with `Win+L`. Set an automatic lock by policy, for example after 5 to 15 minutes, with a password required on wake, so a forgotten screen does not stay open.
- During an investigation, check which USB storage devices have been connected to a Windows computer. This command reads the registry history of USB storage devices and shows their friendly names:

```powershell
Get-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Enum\USBSTOR\*\*' |
  Select-Object FriendlyName
```

- On a managed network, find out which device is plugged into a switch port that should be empty, and then shut the port. On a Cisco switch, the first line shows which MAC addresses the switch has learned on the port, and the rest turn the port off:

```text
show mac address-table interface GigabitEthernet0/12
configure terminal
 interface GigabitEthernet0/12
  shutdown
```

### Common mistakes

- Treating a challenge as rude. Staff need leaders to say that challenging is the expected behaviour.
- Policies with "I know them" exceptions.
- A clean desk policy that is never checked or explained.

### Key ideas

- **Tailgating** works because people are polite, and attackers use pretexts such as boxes, uniforms and forgotten badges.
- Defences combine policy, turnstiles or vestibules, anti-passback, alarms, cameras and supported staff who challenge politely.
- **Shoulder surfing** is prevented with privacy filters, screen placement and locking screens.
- A **clean desk policy** and shredding protect against papers left in view and **dumpster diving**.
- Rogue devices are countered by disabling ports, 802.1X, USB control and regular walkthroughs.

### Key terms

- **Tailgating / piggybacking**: entering a secure area by following an authorised person.
- **Shoulder surfing**: watching someone's screen or keypad to learn information.
- **Anti-passback**: a rule that stops a badge being used to enter twice in a row.
- **Clean desk policy**: a rule to secure papers, media and screens when away.

## Lesson 4: Secure media disposal and equipment protection

Redwood is replacing its old office laptops and a failed backup drive. The office manager proposes to delete everything and give the laptops to a local school. Is that safe? Data outlives the device that held it. A laptop or drive that is sold, recycled or thrown away can leak everything on it if it was not sanitised properly, and "deleted" rarely means gone. By the end of this lesson you should be able to explain the three levels of sanitisation, choose a method for different kinds of media, record disposal properly, and describe how to protect equipment while it is still in use.

### Why deleting is not enough

When you delete a file or quick-format a drive, the operating system usually marks the space as free but leaves the data in place until something overwrites it. Free recovery tools can often bring it back. So deletion and quick formatting are **not** sanitisation. Emptying the recycle bin does not help either, since it only removes the pointer to the data, and a factory reset on a laptop or phone may leave data in place unless it also erases the storage securely. **Media sanitisation** means making the data on storage unrecoverable, to a standard that fits the sensitivity of the data.

### The three levels of sanitisation

NIST SP 800-88, *Guidelines for Media Sanitization* (Revision 2, published in September 2025), is the standard reference, and it describes three levels.

**Clear** uses the device's normal read and write commands, for example by overwriting every user-addressable location or resetting it to the factory state, which protects against simple, non-invasive recovery attempts, such as someone using ordinary software. **Purge** uses stronger methods that protect against recovery in a laboratory, for example **cryptographic erase** or a firmware-based secure erase command. **Destroy** is physical destruction of the media, by shredding, disintegrating or similar methods, so it cannot be used again.

Choose the level by the sensitivity of the data and by whether the media will be reused. Laptops going to a school after holding only low-sensitivity data may suit Clear or Purge. A failed drive that held client financial records, or any drive you cannot wipe, is normally Destroyed.

### Solid-state drives, phones and encryption

Solid-state drives (SSDs) and phones need extra care. An SSD spreads writes across its cells to make them last (called wear levelling), so overwriting the visible space does not reliably reach every cell. For SSDs use the drive's own secure erase or sanitise command, cryptographic erase, or destruction.

**Cryptographic erase** works with encryption. If a drive has always been encrypted, destroying the encryption key makes the data unreadable, even though the encrypted bytes remain. This is why **full-disk encryption**, such as BitLocker on Windows, FileVault on macOS or LUKS on Linux, helps twice. A lost or stolen encrypted laptop is far less likely to become a breach, and at disposal time, removing the key sanitises the drive quickly. For Redwood, turning on encryption now makes the next disposal easier, and the old laptops can go through a manufacturer-supported secure erase before being donated.

### Records and third parties

Disposal should leave a trail. Keep an **asset register** listing each device with its serial number and data classification, and for each disposal record who held it, when it left, which method was used, who did it and what evidence exists. A **chain of custody** is the record of who held an item and when, and it matters most when media leaves your building. If a vendor destroys media for you, they should provide a **certificate of destruction**. Third-party disposal companies need a contract, proof of their process, and for sensitive data, supervised destruction.

Paper needs the same attention. Use locked bins and cross-cut shredding. Remember less obvious data carriers: printed labels, whiteboards, old backup tapes, and the storage inside printers, copiers and phones.

### Protecting equipment while it is in use

Equipment can be stolen or tampered with long before disposal. In open areas use cable locks on laptops and desktops. Keep network equipment in locked cabinets. Use tamper-evident seals, which show if a case has been opened. Maintain a tidy asset inventory so a missing item is noticed. And have a procedure for reporting lost or stolen devices at once, so they can be remotely locked or wiped and any access they had can be cancelled. Make the report easy: a phone number or a ticket form that works at any hour, and a rule that nobody is punished for reporting a loss quickly. The cost of a laptop is small compared with the cost of data that stays exposed for days because the owner was embarrassed to say anything. Also change any passwords and sessions that the device held, because remote wipe works only when the device is switched on and connected.

### In practice

- Before disposing of a laptop, confirm what it holds and whether it is encrypted. On Windows, the first command reports BitLocker status for the C: drive, and the second shows each physical disk's type and size:

```powershell
manage-bde -status C:
Get-PhysicalDisk | Select-Object FriendlyName, MediaType, Size
```

- On Linux, list drives and whether each is rotational, so you choose a suitable method. A `ROTA` value of 1 is a spinning hard disk, and 0 is usually an SSD:

```bash
lsblk -o NAME,SIZE,TYPE,ROTA,MODEL
```

- Record the outcome in the asset register: device, serial number, data classification, method used (Clear, Purge or Destroy), date, person and evidence.

### Common mistakes

- Assuming a factory reset or format is enough.
- Using overwrite tools on an SSD and believing it is clean.
- Sending drives to recycling without a record of who took them.
- Forgetting printers, copiers and phones, which also store data.

### Key ideas

- Deleting and quick formatting are not sanitisation, because the data can often be recovered.
- NIST SP 800-88 defines **Clear**, **Purge** and **Destroy**. Choose by sensitivity and by whether the media will be reused.
- SSDs and phones need secure erase, **cryptographic erase** or destruction, since overwriting is unreliable.
- Full-disk encryption protects lost devices and makes disposal quick.
- Keep an asset register, a chain of custody and certificates, and protect equipment in use with locks and seals.

### Key terms

- **Sanitisation**: making data on media unrecoverable.
- **Clear / Purge / Destroy**: the three NIST SP 800-88 levels.
- **Cryptographic erase**: destroying the key of an encrypted drive.
- **Chain of custody**: a record of who held an item and when.

## Lesson 5: Environmental controls and server room security

A month later Redwood's server cupboard, which also holds cleaning supplies and spare boxes, overheats on a hot weekend. The server shuts down, and nobody notices until Monday. No attacker was involved, yet availability failed. Equipment needs power, cooling and protection from fire and water, and the room that houses it needs access control as strict as any other sensitive area. By the end of this lesson you should be able to explain how power, cooling, humidity, fire and water are controlled, describe a secure server room, and run a monthly check.

### Power

Computers need steady electricity. An **uninterruptible power supply (UPS)** is a battery unit that keeps equipment running through a short outage and gives servers time to shut down cleanly instead of crashing and risking data corruption. A **generator** covers longer outages, starting after the UPS has bridged the gap. Surge protection guards against spikes. Larger sites add **redundant power feeds**, often labelled A and B, so that one failed feed does not stop service. Batteries wear out, so record their age and test them. A UPS that has never been tested may fail the first time it is needed.

### Cooling and humidity

Servers turn almost all the electricity they use into heat. If the room cannot remove it, equipment slows down, then shuts off, as at Redwood. ASHRAE, the engineering body for heating and cooling, recommends an air intake temperature of about 18 to 27 °C (64 to 81 °F) for most data centre equipment. In larger rooms, **hot and cold aisle** layouts face the fronts of racks towards one aisle that supplies cool air and the backs towards another that collects hot air, so the two do not mix. Keep airflow clear of boxes and cables, and install **sensors** that send alerts when temperature or humidity leave the agreed range.

Humidity matters too. Air that is too dry increases static electricity, which can damage components. Air that is too damp risks condensation and corrosion. Monitor both, and treat an alert as a prompt to act.

### Fire and water

Fire needs detection and suppression that does not destroy the equipment it protects. Smoke detectors give early warning. For server rooms, common suppression systems are **clean-agent gas** systems, which put out a fire without leaving residue, and **pre-action sprinklers**, where the pipes hold no water until a detector confirms a fire, which avoids leaks from accidental damage. Ordinary wet sprinklers directly over racks are not the modern choice, and halon, an older gas, is banned in most places for environmental reasons. Staff must know the evacuation routes, and must know that gas systems can be dangerous in a closed room, so alarms and rules about leaving at once matter.

Water causes damage too. Put leak sensors under raised floors and near air-conditioning units, and avoid running water pipes above racks.

### Securing the room itself

The server room holds the most valuable equipment, so it deserves the strongest access controls in the building. Use a locked room with badge access, adding a second factor for sensitive rooms. Log every entry. Avoid windows, or cover them. Install CCTV inside and at the door. Put equipment in **locked racks** with individually controlled keys, and require that visitors and contractors are escorted. Keep the room free of storage boxes and other combustible items, which is exactly what Redwood got wrong.

Tidy cabling is a security matter. Label cables, use locked patch panels, and avoid leaving live ports in public areas, which connects back to the rogue device problem in Lesson 3.

### Resilience and testing

Physical controls cannot prevent every failure, so link them to your **business impact analysis** and continuity plan: how long can each system be down, and what do you do if the building is unusable? Backups and a recovery site cover what physical controls cannot. Finally, test. Run UPS tests, fire drills, generator runs and restore tests on a schedule, and record the results. An untested control is an assumption. A fire drill that shows the exit is blocked by boxes, or a UPS test that shows the battery lasts four minutes instead of fifteen, is a success, because you found the problem before a real event did. Keep the test records, since auditors ask for them, and assign each failed test to someone with a date.

### In practice

- Use a checklist for a monthly check of a server room:

```text
[ ] Door closes and latches; badge log reviewed
[ ] Temperature and humidity within agreed range
[ ] UPS self-test passed; battery age recorded
[ ] No leaks, no boxes or combustibles stored
[ ] Racks locked; keys signed out
[ ] Fire suppression pressure/status normal
[ ] Visitor log matches CCTV and escorts
```

- Connect environmental sensors to your normal monitoring system, so that a rising temperature raises an alert before servers shut themselves down.

### Common mistakes

- A server "room" that is also a storeroom.
- Never testing the UPS or generator until a real outage.
- Giving broad key access to the server room so that it is no longer controlled.
- Ignoring temperature alerts because "it is only a warning."

### Key ideas

- A **UPS** bridges short outages, a generator covers longer ones, and redundant feeds avoid single points of failure.
- Cooling keeps equipment in the recommended range (about 18 to 27 °C). Hot and cold aisles and sensors help, and humidity must be monitored.
- Server rooms use clean-agent gas or pre-action sprinklers, leak sensors, and no halon.
- The room needs badge access, logs, CCTV, locked racks, escorts and no clutter.
- Tie these controls to your continuity plan, and test them on a schedule.

### Key terms

- **UPS**: uninterruptible power supply, a battery that bridges power loss.
- **Hot/cold aisle**: a rack layout that separates intake and exhaust air.
- **Pre-action sprinkler**: a sprinkler system that fills with water only after a detector triggers.
- **Clean-agent suppression**: a gas fire suppressant that leaves no residue.
