# Module 69: Digital Forensics Basics

When an incident may end in a disciplinary hearing, a regulator's question or a court case, how you collect evidence matters as much as what you find. **Digital forensics** is the careful, documented collection and examination of digital evidence so that others can trust it and check your work. This module covers what forensics is for, the order in which evidence disappears, chain of custody, copying disks and memory, and proving a copy matches the original. Examples use invented names, the example.com domain and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only. Only collect evidence from devices you are authorised to examine, and involve HR, legal counsel or law enforcement where your policy says to.

## Lesson 1: What digital forensics is for

Forensics answers questions after the fact: what happened, when, how, and who or what was involved.

### Key ideas
- **Digital forensics** is the process of identifying, preserving, collecting, examining and reporting on digital evidence. NIST SP 800-86 describes the same flow: collection, examination, analysis and reporting.
- It supports several kinds of case: security incidents (how did the attacker get in?), insider issues such as a suspected data leak, HR and employment matters, and legal proceedings.
- Forensics is different from quick incident triage. Triage asks "is it bad and how do we stop it?" Forensics asks "what can we prove, and will it stand up if challenged?" Often you do both, in that order, and containment (module 67) must not destroy evidence.
- Good practice rests on four principles: **minimise changes** to the original, **document** every action, **keep a verifiable copy**, and make the work **repeatable** so another examiner reaches the same result.
- Scope and authority come first. Check that the organisation's policy and the law allow you to examine the device and its data. Personal data and privacy rules still apply to employees' devices.
- Stay within your skill. A junior analyst's job is usually to preserve the scene and hand over cleanly, not to run a full investigation.

### In practice
- When a laptop is flagged, your first questions are: who asked for this, under what authority, and what are we trying to establish? Write the answers down before touching the device.
- Decide early whether this may go to HR, legal or the police. If it might, treat everything as if it will.

### Common mistakes
- Browsing the suspect's files "just to have a look". Every action on the original changes timestamps and weakens the evidence.
- Starting without authority. Evidence collected without permission may be unusable and can create legal problems for you.
- Drawing conclusions too early and then looking only for proof of them.

### Key terms
- **Digital forensics**: the documented collection and examination of digital evidence.
- **Evidence integrity**: confidence that evidence is unchanged since collection.
- **Triage**: a fast first assessment of an incident.
- **Admissible**: acceptable as evidence in a formal process, as decided by that process.

## Lesson 2: Order of volatility and evidence handling

Some evidence vanishes in seconds. You collect in the order it would disappear.

In the diagram, a running laptop gives up its evidence to the examiner from the most short-lived to the most lasting: RAM, then network state and processes, then disk, then remote logs.

{{visual:order-of-volatility}}

### Key ideas
- The **order of volatility** ranks data from most to least short-lived. RFC 3227 (guidelines for evidence collection) lists, roughly: CPU registers and cache, then memory (RAM), network state and running processes, then disk, then remote logs and monitoring data, then physical configuration, then archival media.
- A practical version for a laptop: **RAM** (running programs, network connections, encryption keys), then **running state** (processes, open connections, logged-on users), then the **disk** (files, logs, deleted data), then **cloud and remote logs** (which are often kept elsewhere and last longer).
- Powering a machine off loses RAM. Leaving it on lets it keep changing. This is the central trade-off: capture the volatile data first if you are trained and authorised to, otherwise leave the device as found and call someone who is.
- A device that is on and unlocked is valuable. A device that is off should stay off. Do not power on a suspect machine to see what is there.
- Handle evidence so that it stays as it was: photograph the scene and screen, note the time, prevent remote wiping by disconnecting the network (not powering off), and put the device in a labelled, sealed evidence bag or box.
- Work on **copies**. The original is the master and is touched as little as possible.

### In practice
- Write down the state as you find it: on or off, screen contents, what is connected (power, USB, network), and the date and time shown on the device compared with a trusted clock.
- If a laptop is on and you must preserve it, disconnect Wi-Fi and Ethernet to stop remote changes, leave it powered, and call the forensic lead.
- Order a list of items from most to least volatile when planning, for example: memory, network connections, running processes, disk image, cloud audit logs.

### Common mistakes
- Closing the lid, shutting down or "restarting to fix it". This destroys memory evidence.
- Plugging in your own USB drive to copy files. It changes the device and may carry malware to or from it.
- Forgetting remote evidence. The company's mail, VPN, identity and cloud logs may hold more than the laptop itself, and they rotate out on a schedule.

### Key terms
- **Order of volatility**: collecting data from the most short-lived to the most persistent.
- **Volatile data**: data lost when power is removed, such as RAM.
- **Live acquisition**: collecting data from a running system.
- **Original and working copy**: the untouched evidence and the duplicate you examine.

## Lesson 3: Chain of custody and documentation

Evidence is only as good as your record of who had it and what they did with it.

### Key ideas
- **Chain of custody** is the written record of every person who handled an item of evidence, when, why, and where it was kept. A gap in it gives anyone a reason to doubt the evidence.
- Each item gets a unique identifier, for example `EV-2026-0042`, and a description: make, model, serial number, asset tag, condition and where it was found.
- A **custody form** records, for each transfer: date and time, who handed it over, who received it, the reason, and signatures. Storage is in a locked, access-controlled place, with a log of entries.
- **Tamper-evident bags and seals** show whether an item was opened. Record the seal number on the form.
- Keep **contemporaneous notes**: written at the time, in order, with times, in plain factual language. Record what you saw and did, not what you guess. Notes should be enough for someone else to repeat your steps.
- Limit access. Fewer hands means a shorter, easier-to-defend chain.
- Confidentiality matters: evidence may contain personal or sensitive data. Share only on a need-to-know basis.

### In practice
A simple custody log in plain text or a table:

```text
Item:      EV-2026-0042  Laptop, Example Corp asset EC-LT-0317, serial 5CG0000000
Collected: 2026-12-17 10:05 UTC by A. Analyst, from desk 4B (powered on, locked)
Seal:      Bag 000812 applied 10:22 UTC

Date/time (UTC)   From          To             Reason              Signatures
2026-12-17 10:22  A. Analyst    Evidence safe  Secure storage      AA / RK
2026-12-18 09:00  Evidence safe F. Examiner    Disk imaging        RK / FE
```

- Take photos of the device, its ports and serial label before moving it, and note the photo filenames in your log.
- Do not alter old entries. If you make a mistake, strike it through, initial it and write the correction beside it.

### Common mistakes
- Reconstructing notes from memory a week later. They will have gaps and mistakes, and a reviewer will notice.
- Leaving evidence on a desk or in a bag in an unlocked drawer "just for an hour".
- Letting a manager "borrow" the device. Any handover not on the form breaks the chain.

### Key terms
- **Chain of custody**: the record of who held evidence, and when and why.
- **Evidence tag or seal**: a label or tamper-evident closure identifying an item.
- **Contemporaneous notes**: notes written at the time of the events.
- **Need to know**: restricting information to people who must have it.

## Lesson 4: Disk and memory acquisition

Acquisition means making a faithful copy so the original can stay untouched.

### Key ideas
- A **forensic image** is a bit-for-bit copy of a drive, including free space and deleted data, not just the files you can see. A normal file copy is not a forensic image.
- A **write blocker** is a hardware (or trusted software) device that lets an examiner read a drive but stops anything from being written to it. It protects the original from accidental changes when you connect it to an examiner workstation.
- Common image formats include **raw** (also called dd), and **E01** (Expert Witness format), which adds compression and stores case details and hashes. Tools include FTK Imager, Guymager and the `dd` family of utilities such as `dc3dd`.
- **Modern laptops** often have soldered storage, NVMe drives and **full-disk encryption** such as BitLocker. If the machine is encrypted and powered off, the image may be unreadable without the key. This is a main reason to capture live data first when authorised, and to check whether the recovery key is held in the directory (for example Microsoft Entra ID or Active Directory).
- **Memory acquisition** captures RAM from a running system. It can show running processes, network connections and sometimes encryption keys that never reach the disk. Tools include WinPmem and DumpIt on Windows, and LiME on Linux. The tool itself is loaded into memory and changes it a little, so you document which tool and version you used and run it from trusted, write-protected media.
- Analysis tools for memory images include Volatility, which lists processes and network connections from a captured image.
- Always acquire to separate, clean, sufficiently large storage, and image the original once, then work from copies.

### In practice
- Plan the capture before you start: the order (memory, then disk), the tools, the output drive, who is present and where each hash will be written.
- Example of imaging a disk attached through a write blocker on a Linux examiner machine (the device name is an example; check it carefully, as writing to the wrong device destroys data):

```bash
lsblk -o NAME,SIZE,MODEL,SERIAL
sudo dc3dd if=/dev/sdb of=/cases/EV-2026-0042/disk.dd hash=sha256 log=/cases/EV-2026-0042/imaging.log
```

- The log file records the source, the tool version and the hash. Keep it with the evidence.
- Record the acquisition in your notes with time, tool, version, source device serial number and the destination.

### Common mistakes
- Swapping `if=` and `of=` in a copy command and overwriting the evidence. Use a write blocker and double-check device names.
- Imaging to a drive that has other data on it, or that is too small.
- Capturing memory by installing a tool on the suspect's own disk, which overwrites data you may need.
- Ignoring encryption until the machine has been shut down.

### Key terms
- **Forensic image**: a bit-for-bit copy of a storage device.
- **Write blocker**: a device or tool that prevents writes to evidence media.
- **Memory acquisition**: capturing the contents of RAM.
- **E01 and raw (dd)**: common forensic image formats.

## Lesson 5: Hashing and verifying evidence

A hash is the fingerprint that lets anyone check a copy matches the original.

### Key ideas
- A **hash function** turns any data into a fixed-length value. If a single bit changes, the hash changes completely. The same input always gives the same hash.
- Use **SHA-256** (or stronger) for new work. MD5 and SHA-1 have known collision weaknesses; you may still see them listed alongside SHA-256 in older tools and reports, but do not rely on them alone.
- Hash the **source** drive at acquisition and the **image** afterwards. If the values match, the image is a faithful copy. Record both in your notes and the custody record.
- Re-verify the hash whenever the evidence is copied, moved or opened for examination, and at the end of the case. A matching hash shows nothing changed in between.
- Store the hash values separately from the evidence, for example in the case notes and the report, so a changed file cannot also carry a changed hash.
- Hashes prove integrity, not authenticity. They show the copy matches what you collected; they do not show the original was genuine or who created it.
- **Hash sets** of known files, such as the NSRL (National Software Reference Library), let examiners skip standard operating system files and focus on what is unusual.

### In practice
Compute and verify a hash on Linux and Windows:

```bash
sha256sum /cases/EV-2026-0042/disk.dd
sha256sum --check /cases/EV-2026-0042/disk.dd.sha256
```

```powershell
Get-FileHash -Algorithm SHA256 E:\EV-2026-0042\disk.E01
```

- Write down the full hash, the algorithm, the date, the time and your initials.
- Compare hashes by pasting both into a text file or a comparison tool, not by eye across a long string.
- If the hashes do not match, stop. Do not carry on with that copy. Record the mismatch, keep both items, and tell the forensic lead.

### Common mistakes
- Hashing a file after opening it in an application that saved a change. Work only on a read-only copy.
- Recording a shortened or mistyped hash. Copy the full value from the tool output.
- Treating a matching MD5 as strong proof. Add SHA-256 and note the algorithm.
- Assuming a hash proves a person did something. It only proves the data is unchanged.

### Key terms
- **Hash (digest)**: a fixed-length fingerprint of data.
- **SHA-256**: a widely used, strong hash algorithm.
- **Integrity verification**: proving data is unchanged by comparing hashes.
- **Collision**: two different inputs producing the same hash, which makes a weak algorithm unreliable.

## Lesson 6: Triage collection versus full disk imaging

A full forensic image is the most complete record of a drive, but it is not always the right first move. A responder often has to decide quickly between collecting a small set of key data now and imaging the whole disk. This lesson explains the trade-off and how to record the choice.

### Key ideas
- A **full disk image** is a bit-for-bit copy of the whole drive, including deleted data, unallocated space and slack space. It gives the most complete evidence and lets many examiners work from the same verified copy. It takes time, needs storage and may need the machine taken offline.
- A **triage collection** gathers only selected artefacts, such as event logs, registry hives, browser history, scheduled tasks, prefetch files, the file system metadata and a list of running processes. It is much faster and smaller, and often enough to decide what happened and how far it spread.
- Triage is a **prioritised, partial** method. It can miss deleted files and anything it did not target. A clean triage result does not prove a machine is clean.
- Choose by the question and the constraints: how many machines, how much time, how sensitive the data is, whether legal action is likely, and whether the system can be taken offline. Many cases start with triage across all hosts and escalate a few key machines to full imaging.
- If the evidence may be used in a legal or disciplinary case, lean towards a full image of the key devices, and involve legal counsel early. Tell the case lead what the triage did not cover.
- Whatever you choose, the basics stay the same: follow the order of volatility from lesson 2, collect memory first if the machine is running and it is justified, keep a chain of custody, hash what you collect (lesson 5) and write down every action. Collection tools change the system, so note which tool, version and account you used.
- A collection can start as triage and become an image later, but only if the original device is preserved. Do not wipe or reinstall a machine until the decision about imaging has been made.

### In practice
- Write the decision in the case notes: the machine, the time, the method chosen, the reason and who approved it.
- For triage, use an approved tool run from external media, and save the output to a separate evidence drive, not to the machine being examined. Record the output file names and hash them straight away.

```powershell
Get-FileHash -Algorithm SHA256 E:\EV-2026-0042\triage\collection.zip
```

- For a full image, use a write blocker where the drive is removed, or an approved acquisition method for a live system, then verify the image hash against the source (lesson 4 and lesson 5).
- If time pressure forces triage first, keep the device powered and isolated as your policy allows, and plan the image for as soon as possible.
- State the limits in the report, for example "Triage collection only; unallocated space was not examined."

### Common mistakes
- Imaging everything by default, which delays response and fills storage, when a triage would answer the question.
- Triaging only, then reporting the machine as clean.
- Saving collected data onto the suspect machine and overwriting evidence.
- Not recording which tool and version made the collection.
- Reinstalling or wiping a device before the imaging decision is made and recorded.

### Key terms
- **Triage collection**: a fast, targeted gathering of key artefacts instead of the whole disk.
- **Full disk image**: a complete bit-for-bit copy of a drive.
- **Unallocated space**: disk areas not assigned to current files, which may hold deleted data.
- **Escalation**: moving from a quick collection to a fuller one when the case needs it.
