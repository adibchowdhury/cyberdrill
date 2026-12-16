# Module 10: Physical Security

If someone can walk up to a server, plug into a network port or take a laptop, software controls can be bypassed. Physical security protects people, buildings, equipment and the data inside them. This module explains why it belongs to cybersecurity, how perimeters, doors, badges and visitor management work, how to handle tailgating, shoulder surfing and clean desks, how to dispose of media and protect equipment, and how environmental controls and server room security keep systems running. As elsewhere, the aim is defence: how to build, review and run these controls.

## Lesson 1: Why physical security is part of cybersecurity

Physical and digital security overlap. A stolen unencrypted laptop is a data breach. An open network port in a waiting room is a way onto the internal network. A server room with a broken lock undermines every other control.

{{visual:layered-physical-access}}

### Key ideas
- **Physical security** is the set of controls that stop unauthorised people from reaching places, devices and information, and that protect them from damage such as fire and water.
- It supports the CIA triad: confidentiality (no one reads what they should not), integrity (no one tampers with devices), and availability (equipment stays powered and cool).
- **Defence in depth** applies to buildings too: layers such as a site boundary, a building entrance, a floor or office door, a locked room, and a locked rack. An attacker has to beat every layer.
- Controls fall into types: **deterrent** (signs, visible cameras), **preventive** (locks, badge readers, barriers), **detective** (alarms, CCTV, door-open sensors, logs) and **corrective or recovery** (guard response, backups, alternate site).
- **Administrative** controls (policies, visitor rules, checks on staff) and **technical** controls (badge systems, cameras) work with **physical** ones (doors, fences). The ISO/IEC 27001 Annex A and NIST SP 800-53 (the PE family) both include physical controls.
- A typical threat list: theft, unauthorised entry, tampering (for example a device planted in a network port), shoulder surfing, loss of a device in transit, and environmental damage.

### In practice
- When reviewing a site, walk it as a visitor would: how far can you get without a badge? Note every door that is propped open, every unlocked cupboard with network equipment, and every unused network port that is still live.
- Record each finding with its location, the risk and a proposed fix, so it can become a ticket.

### Common mistakes
- Treating the building as "facilities' problem" and not testing it as part of security.
- Spending on the front door while a rear loading door stays open.
- Leaving live network ports in public areas such as meeting rooms and lobbies.

### Key terms
- **Physical security**: controls protecting places, people and equipment.
- **Defence in depth**: layers of controls so one failure is not enough.
- **Preventive / detective / deterrent**: controls that stop, notice or discourage an event.

## Lesson 2: Perimeter, doors, badges and visitor management

Access control decides who can go where and when, and records the result.

### Key ideas
- The **perimeter** is the outer boundary: fences, gates, lighting, bollards, and entrances. Good lighting and clear lines of sight help guards and cameras.
- **Door controls** run from a simple key lock, to a keypad code, to a badge reader with a database of who may enter, which is easier to revoke and records every attempt.
- A **badge** (proximity card, smart card or phone credential) is something you have. High-security areas add something you know (a PIN) or something you are (biometrics), which is multi-factor authentication for doors.
- Old low-frequency 125 kHz proximity cards can often be copied with cheap tools, since they send a fixed ID without encryption. Modern smart cards (for example, ones using mutual authentication and encryption) are far harder to clone.
- An **access control vestibule** (older term: **mantrap**) is a small space with two doors that cannot both be open at once, so only one person can pass at a time. It is used where tailgating must be prevented.
- **Visitor management**: sign in at reception, check photo ID against the expected visit, issue a visibly different **visitor badge**, require an **escort** at all times, record time in and out, and collect the badge on leaving.
- **Least privilege** applies to doors: staff get access only to areas they need, and access is removed when they leave or change role.
- **Logs and reviews**: badge systems keep a log. Review it regularly for access at odd hours, repeated failures and badges used in two places at once. Report lost badges immediately so they can be disabled.
- **CCTV** is detective and deterrent. Place cameras at entrances, and retain footage as policy and privacy law allow.

### In practice
- A quick gap review for one door: Who can open it? Does it close and latch by itself? Is a propped-open door alarmed? Is use logged? Who can see the log?
- Build a simple controls table for a ticket:

```text
Control            In place?  Gap
Badge reader main  Yes        Door held open by wedge
Visitor sign-in    Paper      No ID check, no escort rule
Rear fire door     Alarm      Alarm silenced, no CCTV
Server cupboard    Key lock   Key kept in reception drawer
```

### Common mistakes
- Visitor badges that look like staff badges, or visitors who wander unescorted.
- Keys and codes that never change, even after staff leave.
- Collecting logs and never reading them.

### Key terms
- **Access control vestibule (mantrap)**: a two-door space that admits one person at a time.
- **Escort**: a staff member who stays with a visitor.
- **Proximity card**: a contactless badge. Security depends on the card technology.
- **CCTV**: closed-circuit television cameras.

## Lesson 3: Tailgating, shoulder surfing and clean desks

Many physical breaches need no tools. They rely on politeness, distraction and things left in view.

### Key ideas
- **Tailgating** (or **piggybacking**) is following an authorised person through a controlled door without presenting your own credential. Strictly, tailgating is without the person's knowledge, and piggybacking is with their consent, but the terms are often used interchangeably.
- Attackers use pretexts such as carrying boxes, wearing a hi-vis jacket, or pretending to have forgotten a badge. Most people hold the door because it feels rude not to.
- Defences against tailgating: a clear policy that everyone badges in, **turnstiles** or an **access control vestibule** at key entrances, **anti-passback** (a badge cannot enter twice without exiting), door-held-open alarms, cameras, and staff who are trained and **supported** to politely challenge: "Can I see your badge?" or "I'll take you to reception."
- **Shoulder surfing** is watching someone enter a password, PIN or read a screen. It happens in offices, cafés, trains and airports. Defences: **privacy screen filters**, angling screens away from walkways and windows, locking the screen when leaving, and not entering credentials in public view.
- **Clean desk policy**: when away from a desk, lock the screen, and at the end of the day put away papers, removable media, notes with passwords, and badges. Lock sensitive documents in drawers and shred them when finished.
- **Dumpster diving** is searching rubbish for useful documents. Shredding and locked disposal bins reduce this.
- **Rogue devices**: unknown USB drives, chargers, or small devices plugged into network ports or computers. Defences include disabling unused ports, 802.1X port authentication, USB device control and regular walkthroughs.

### In practice
- Lock a Windows screen with `Win+L`. Set an automatic screen lock timeout by policy, for example 5 to 15 minutes, with a password required on wake.
- Check which USB storage devices have been connected to a Windows computer in the registry history, as part of an investigation:

```powershell
Get-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Enum\USBSTOR\*\*' |
  Select-Object FriendlyName
```

- On a managed network, find out which MAC addresses are plugged into a switch port that should be empty, and shut the port. On a Cisco switch:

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

### Key terms
- **Tailgating / piggybacking**: entering a secure area by following an authorised person.
- **Shoulder surfing**: watching someone's screen or keypad to learn information.
- **Anti-passback**: a rule that stops a badge being used to enter twice in a row.
- **Clean desk policy**: a rule to secure papers, media and screens when away.

## Lesson 4: Secure media disposal and equipment protection

Data outlives the device that held it. A laptop or drive that is sold, recycled or thrown away can leak everything on it if it was not sanitised.

### Key ideas
- **Media sanitisation** is making data on storage unrecoverable. NIST SP 800-88, *Guidelines for Media Sanitization*, describes three levels: **Clear** (overwrite with standard tools, protecting against simple recovery), **Purge** (stronger methods, such as cryptographic erase or firmware-based secure erase, protecting against laboratory recovery) and **Destroy** (physical destruction, such as shredding or disintegration).
- Choose the level by the data's sensitivity and whether the media will be reused. Highly sensitive data or failed drives often go to Destroy.
- Deleting files or doing a quick format is **not** sanitisation. The data can often be recovered.
- **SSDs and phones** need care. Overwriting a solid-state drive does not reliably reach every cell because of wear levelling, so use the drive's secure erase or sanitise command, **cryptographic erase** (destroying the encryption key of an encrypted drive), or physical destruction.
- **Full-disk encryption** (BitLocker, FileVault, LUKS) is both a loss defence and a disposal aid. A lost encrypted laptop is far less likely to be a breach, and destroying the key makes the data unreadable.
- Keep a **chain of custody** and an **asset register**: who held the device, when it left, who sanitised it, and a **certificate of destruction** from a vendor if used.
- **Paper** goes in locked bins and is cross-cut shredded. Also consider printed labels, whiteboards and old backup tapes.
- **Equipment protection**: cable locks for laptops and desktops in open areas, locked cabinets for network equipment, tamper-evident seals, a tidy asset inventory, and a procedure for reporting lost or stolen devices so they can be remotely locked or wiped.
- **Third-party disposal** firms need a contract, proof of process and, for sensitive data, supervised destruction.

### In practice
- Before disposing of a laptop, confirm what it holds and whether it is encrypted. On Windows:

```powershell
manage-bde -status C:
Get-PhysicalDisk | Select-Object FriendlyName, MediaType, Size
```

- On Linux, list drives and whether each is rotational (`ROTA` of 1 is a hard disk, 0 is usually an SSD), so you choose a suitable method:

```bash
lsblk -o NAME,SIZE,TYPE,ROTA,MODEL
```

- Record the outcome in the asset register: device, serial number, data classification, method used (Clear, Purge or Destroy), date, person and evidence.

### Common mistakes
- Assuming a factory reset or format is enough.
- Using overwrite tools on an SSD and believing it is clean.
- Sending drives to recycling without a record of who took them.
- Forgetting printers, copiers and phones, which also store data.

### Key terms
- **Sanitisation**: making data on media unrecoverable.
- **Clear / Purge / Destroy**: the three NIST SP 800-88 levels.
- **Cryptographic erase**: destroying the key of an encrypted drive.
- **Chain of custody**: a record of who held an item and when.

## Lesson 5: Environmental controls and server room security

Equipment needs power, cooling and protection from fire and water. Without them, availability fails even if no one attacks.

### Key ideas
- **Power**: an **uninterruptible power supply (UPS)** bridges short outages and lets systems shut down cleanly. A **generator** covers longer ones. Use surge protection and, in larger sites, **redundant power feeds** (A and B) so one failure does not stop service.
- **Cooling**: servers produce heat. The ASHRAE recommended inlet temperature range for most data centre equipment is about 18 to 27 °C (64 to 81 °F). Use **hot and cold aisle** layouts, keep airflow clear, and monitor temperature and humidity with sensors that send alerts.
- **Humidity**: too dry increases static discharge, too damp risks condensation and corrosion. Monitor both.
- **Fire detection and suppression**: smoke detectors, and for server rooms, suppression that does not ruin equipment. **Clean-agent gas** systems and **pre-action sprinklers** (pipes fill with water only after detection) are common. Plain wet sprinklers over racks and old halon systems are not the modern choice. Halon is banned in most places for environmental reasons. Staff must know evacuation routes and that gas systems can be dangerous in closed rooms.
- **Water**: place leak sensors under raised floors and near air-conditioning units. Avoid water pipes above racks.
- **Server room security**: a locked room with badge access (and a second factor for sensitive rooms), a log of every entry, no windows or windows covered, CCTV inside and at the door, **locked racks** with individual keys, and a visitor escort rule. Keep it free of storage boxes and combustible items.
- **Cabling**: label cables, use locked patch panels, and do not leave live ports in public areas.
- **Resilience**: tie these controls to the business impact analysis from your continuity plan. Backups and a recovery site cover what physical controls cannot.
- **Test**: run UPS tests, fire drills, generator runs and restore tests on a schedule, and record them.

### In practice
- A server room checklist for a monthly check:

```text
[ ] Door closes and latches; badge log reviewed
[ ] Temperature and humidity within agreed range
[ ] UPS self-test passed; battery age recorded
[ ] No leaks, no boxes or combustibles stored
[ ] Racks locked; keys signed out
[ ] Fire suppression pressure/status normal
[ ] Visitor log matches CCTV and escorts
```

- Monitor environmental sensors with your normal monitoring system, so a rising temperature raises an alert before servers shut themselves down.

### Common mistakes
- A server "room" that is also a storeroom.
- Never testing the UPS or generator until a real outage.
- Giving broad key access to the server room so that it is no longer controlled.
- Ignoring temperature alerts because "it is only a warning."

### Key terms
- **UPS**: uninterruptible power supply, a battery that bridges power loss.
- **Hot/cold aisle**: a rack layout that separates intake and exhaust air.
- **Pre-action sprinkler**: a sprinkler system that fills with water only after a detector triggers.
- **Clean-agent suppression**: a gas fire suppressant that leaves no residue.
