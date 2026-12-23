# Module 69: Digital Forensics Basics

When an incident may end in a disciplinary hearing, a regulator's question or a court case, how you collect evidence matters as much as what you find. **Digital forensics** is the careful, documented collection and examination of digital evidence so that others can trust it and check your work. This module covers what forensics is for, the order in which evidence disappears, chain of custody, copying disks and memory, proving a copy matches the original, and choosing between a quick collection and a full image. Examples use invented names, the example.com domain and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only. Only collect evidence from devices you are authorised to examine, and involve HR, legal counsel or law enforcement where your policy says to.

## Lesson 1: What digital forensics is for

Imagine a manager at a company called Example Corp tells you that a sales director's laptop may have been used to copy customer lists to a personal cloud account before the director resigned. Someone will have to decide whether to start a disciplinary or legal process, and that decision will rest on what you can show. Digital forensics is the discipline that lets you answer "what happened, when, how, and who or what was involved" in a way other people can rely on. By the end of this lesson you should be able to say what forensics is, how it differs from fast incident response, and what you must settle before you touch a device.

### From "something happened" to "we can prove it"

Most security work is about stopping harm quickly. When ransomware appears on a file server, the priority is to isolate the machine and keep the business running. Forensics asks a different question. It is not "how do we stop this?" but "what can we establish, and will it still be believed when someone challenges it?" The challenger might be the employee's lawyer, a regulator, an insurer or a judge, and each of them will look for a reason to doubt your evidence.

That is why forensics is built around a process rather than a toolset. NIST, the United States standards body, describes the process in its guide SP 800-86 as four phases. **Collection** is identifying and gathering the data while keeping it intact. **Examination** is processing the collected data so that the relevant parts can be found, for example by recovering deleted files or filtering out the thousands of standard system files. **Analysis** is drawing conclusions from what the examination turned up, such as building a timeline of who did what. **Reporting** is explaining the conclusions, the method and the limits in a way a non-technical reader can follow. This module spends most of its time on the first phase, because mistakes there cannot be undone: once evidence is damaged, no later skill brings it back.

### Where forensics is used

Forensic work supports several kinds of case. In a security incident, the question is usually how an attacker got in, what they touched and whether they are still there. In an insider case, such as the suspected data leak at Example Corp, the question is what one person did with their access. In employment and HR matters, the same techniques establish whether a policy was broken. And in legal proceedings the work may be reviewed by an opposing expert who repeats your steps. The same four principles serve all of these. **Minimise changes** to the original, because every action on a device alters something. **Document** every action, so that nothing you did is a mystery. **Keep a verifiable copy** of what you collected, so you can prove it has not changed. And make the work **repeatable**, so that another competent examiner who follows your notes reaches the same result.

### Triage and forensics are not the same job

Responders often do both jobs on the same incident, and the order matters. **Triage** is the fast first assessment: is this real, how bad is it, what must be stopped now? Forensics follows, or runs alongside. The danger is that containment destroys evidence. If an eager administrator wipes and reinstalls an infected laptop to get the user working again, the trail of how the machine was compromised is gone. Module 67 covered containment; the lesson to carry forward is that you decide early whether evidence needs preserving, and you contain in a way that keeps it, for example by disconnecting the network rather than reformatting the disk.

### Authority and limits come first

Before touching anything, settle who is asking and under what authority. Employees have privacy rights even on company devices, and rules differ between countries and between organisations. An examination that is not authorised by policy or by the right person can leave the evidence unusable and expose you personally to legal problems. So write down, before you start, who requested the work, what they want to find out, and which devices and accounts are in scope. If the matter might reach HR, legal counsel or the police, say so early and treat everything as though it will.

Also be honest about your own skill. A junior analyst is rarely expected to run a full investigation. The valuable thing you can do is preserve the scene, record what you found and hand it over cleanly to someone trained. That is a real contribution, and the rest of this module teaches how to do it well.

### In practice

- A laptop is flagged. Before anything else, write down who asked for the examination, what they want to know and under what authority. A few lines in your notes at the start are worth more than any tool.
- Decide early whether this may go to HR, legal or the police. If it might, treat every step as if it will be reviewed.
- Photograph the device where it sits, then leave it as found until a trained examiner or your lead says what to do.

### Common mistakes

- Browsing the suspect's files "just to have a look". Every action on the original changes timestamps and weakens the evidence.
- Starting without authority. Evidence collected without permission may be unusable and can create legal problems for you.
- Drawing conclusions too early and then looking only for proof of them.

### Key ideas

- **Digital forensics** is the process of identifying, preserving, collecting, examining and reporting on digital evidence. NIST SP 800-86 describes the flow as collection, examination, analysis and reporting.
- It supports security incidents, insider issues, HR matters and legal proceedings.
- Triage asks whether something is bad and how to stop it. Forensics asks what can be proved. Containment must not destroy evidence.
- Four principles: minimise changes, document every action, keep a verifiable copy, and make the work repeatable.
- Authority and scope come first, and a junior analyst's job is usually to preserve and hand over.

### Key terms

- **Digital forensics**: the documented collection and examination of digital evidence.
- **Evidence integrity**: confidence that evidence is unchanged since collection.
- **Triage**: a fast first assessment of an incident.
- **Admissible**: acceptable as evidence in a formal process, as decided by that process.

## Lesson 2: Order of volatility and evidence handling

A laptop that is switched on holds evidence that a laptop that is switched off does not: the programs that are running, the network connections they have open and sometimes the keys that unlock an encrypted disk. Some of it is gone the moment the power is cut, and some of it is gone seconds later even if you do nothing. This lesson explains why you collect evidence in a particular order, what that means for a running laptop, and how to handle a device so it stays as you found it.

### Why some evidence disappears first

Computers store data in layers that last for very different lengths of time. The processor's registers and cache change many millions of times a second. Memory, or **RAM**, holds whatever the system and its programs are using right now and is emptied when power is lost. A disk keeps its contents after shutdown, although a running system keeps changing it. Logs on a remote server may sit there for weeks, until a schedule rotates them out. Data that is lost when power is removed is called **volatile data**.

RFC 3227, the guidelines for evidence collection, tells you to collect from the most volatile to the least volatile. It lists, in order: processor registers and cache; the routing table, ARP cache, process table and kernel statistics, and then memory; temporary file systems; the disk; remote logging and monitoring data; physical configuration and network topology; and archival media. Collecting in this **order of volatility** means the data most likely to vanish is secured while it still exists.

Follow the diagram from left to right. It shows what a running laptop gives up, from the most short-lived item, RAM, through network state and processes, to the disk and finally the remote logs held elsewhere.

{{visual:order-of-volatility}}

### What this means for one laptop

For a practical laptop case you can simplify the list into four steps. First comes **RAM**: the running programs, open network connections, and sometimes encryption keys that exist nowhere on the disk. Second is the **running state**: which processes are active, who is logged on, and which connections are open. Third is the **disk**, with its files, logs and the remains of deleted data. Fourth are **cloud and remote logs**, such as mail, VPN, identity and cloud audit logs. These last longest, but they are not permanent. Many services keep logs for only a fixed number of days, so a request to preserve them should go out early even though they are collected last.

This produces the central trade-off of live forensics. If you shut the machine down, RAM is lost. If you leave it running, it keeps changing and a remote person could still delete or alter files. Capturing volatile data first is only appropriate if you are trained, equipped and authorised to do it. If you are not, the safer course is to leave the device as found and call someone who is.

### Handling the device

A device that is on and unlocked is valuable, so do not lock it, close it or shut it down. A device that is off should stay off: switching it on to see what is there starts programs, changes timestamps and may trigger remote wipe commands or automatic clean-up tasks.

When a running device must be preserved, record the scene before you act. Photograph the room, the screen and anything plugged into the device. Write down the time, and compare the time the device shows with a trusted clock, because later you will need to translate its timestamps into real time. To stop anyone changing or wiping the machine from outside, disconnect it from the network by turning off Wi-Fi or unplugging the Ethernet cable. Do not power it off to achieve this. Then place the device in a labelled, sealed evidence bag or box so nobody can use it without leaving a sign. An unplugged, bagged laptop on battery has a short life, so tell your forensic lead straight away that a live device is waiting.

### Work on copies, not the original

Everything above protects one idea: the original is the master, and it is touched as little as possible. Later lessons show how to make a verified copy and examine that instead. If you examine the original directly, every opened file changes a last-accessed time somewhere, and a challenger can argue that you altered the very thing you are claiming to describe. Each careless action on the original is a point where your case can be questioned.

Finally, think beyond the laptop. In the Example Corp case, the director's mail account, the VPN logs and the cloud storage audit log may show more than the laptop does, and they are outside your hands. Name them in your notes and ask the people who control them to preserve them before they rotate out.

### In practice

- Write down the state as you find it: on or off, screen contents, what is connected (power, USB, network), and the date and time shown compared with a trusted clock.
- If a laptop is on and you must preserve it, disconnect Wi-Fi and Ethernet to stop remote changes, leave it powered, and call the forensic lead.
- Order a list of items from most to least volatile when planning, for example: memory, network connections, running processes, disk image, cloud audit logs.

### Common mistakes

- Closing the lid, shutting down or "restarting to fix it". This destroys memory evidence.
- Plugging in your own USB drive to copy files. It changes the device and may carry malware to or from it.
- Forgetting remote evidence. The company's mail, VPN, identity and cloud logs may hold more than the laptop itself, and they rotate out on a schedule.

### Key ideas

- The **order of volatility** ranks data from most to least short-lived, and you collect in that order.
- RFC 3227 lists registers and cache, then routing and process tables and memory, then temporary file systems, disk, remote logs, physical configuration and archives.
- For a laptop: RAM, running state, disk, then cloud and remote logs.
- Powering off loses RAM, and leaving on lets the machine keep changing. Capture volatile data only if trained and authorised, otherwise leave it as found and call someone.
- Disconnect the network rather than powering off, photograph and note the scene, and seal the device.
- The original is the master. Work on copies.

### Key terms

- **Order of volatility**: collecting data from the most short-lived to the most persistent.
- **Volatile data**: data lost when power is removed, such as RAM.
- **Live acquisition**: collecting data from a running system.
- **Original and working copy**: the untouched evidence and the duplicate you examine.

## Lesson 3: Chain of custody and documentation

Suppose your examination of the Example Corp laptop reaches an HR hearing, and the director's lawyer asks a simple question: who had this laptop between the day it was taken and the day it was imaged, and how do you know nobody altered it? If you cannot answer from a written record, the content of the laptop barely matters. Evidence is only as good as the record of who held it and what they did. This lesson teaches the paperwork that makes that record.

### What chain of custody is

**Chain of custody** is the written record of every person who handled an item of evidence, when, why, and where the item was kept in between. It reads like a diary of the item's life from the moment it was found. Each link in the chain is a person, and each handover is an entry. A gap anywhere, such as a day when the laptop was "somewhere in the office", gives a challenger room to claim that someone could have tampered with it. You cannot prove that nobody did, so the aim is to leave no unexplained time.

### Identifying each item

Start by giving every item of evidence a unique identifier, for example `EV-2026-0042`, and describing it so that nobody could mistake it for another. A good description holds the make and model, the serial number, the asset tag, its condition, and exactly where and when it was found. Photographs support the description. Take pictures of the device from several angles, its ports and its serial label before it is moved, and note the photo file names in your log. If the item has accessories, such as a charger, a docking station or a USB token that was plugged in, give each its own identifier or list it clearly under the main item, because a missing charger or key can later look like a missing piece of evidence.

### The custody form and the seal

For each transfer, the **custody form** records the date and time, who handed the item over, who received it, the reason, and both signatures. Between transfers, the item sits in locked, access-controlled storage, and the store keeps its own log of who opened it.

A **tamper-evident bag or seal** adds physical proof. The bag is closed with a numbered seal that cannot be removed without visible damage, and you write the seal number on the form. When the next person receives the item, they check that the seal is intact and the number matches. If an examiner has to open the bag, they record it, then reseal with a new numbered seal and write that number down too. In this way the paper record and the physical object agree.

### Notes written at the time

Alongside the custody form, you keep **contemporaneous notes**: notes written at the time of the events, in order, with times, in plain factual language. They record what you saw and what you did, not what you guess. For example, "10:05 laptop found on desk 4B, lid open, screen locked, Wi-Fi connected" is evidence. "The director probably did this" is opinion and does not belong there. The test is whether another examiner could repeat your steps from the notes alone. That is what makes the work repeatable, which was the fourth principle in the first lesson.

Notes written a week later from memory have gaps and mistakes, and a reviewer can usually tell. If you spot an error in an entry, never erase it. Strike a single line through it, initial and date the strike-through, and write the correction next to it. A correction you can see is honest. A neat, rubbed-out page makes a reader wonder what was removed.

### Limiting who touches the evidence

The longer the chain, the more places it can be attacked, so restrict access to the smallest group that needs it. A manager who asks to "borrow" the laptop for an hour has just become a link, and if the loan is not on the form the chain is broken. Confidentiality also matters here. Evidence can hold personal data, medical details or commercial secrets, so share it only on a **need-to-know** basis, and keep storage access to named people. Chain of custody also continues after the examination. When the case closes, the record should say what happened to the item: returned to its owner, kept for a set retention period, or securely destroyed. That final entry stops the story ending mid-sentence, and your organisation's retention policy or its legal counsel decides which of these applies.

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

- Read the log as a story: found at 10:05, sealed at 10:22, stored, then handed to the examiner the next morning. Every hour of the laptop's life is accounted for, and each handover has two signatures.
- Take photos of the device, its ports and its serial label before moving it, and note the photo filenames in your log.
- Do not alter old entries. If you make a mistake, strike it through, initial it and write the correction beside it.

### Common mistakes

- Reconstructing notes from memory a week later. They will have gaps and mistakes, and a reviewer will notice.
- Leaving evidence on a desk or in an unlocked drawer "just for an hour".
- Letting a manager "borrow" the device. Any handover not on the form breaks the chain.

### Key ideas

- **Chain of custody** records every person who handled evidence, when, why and where it was kept. A gap lets anyone doubt it.
- Each item has a unique identifier and a description with serial number, asset tag, condition and location.
- The custody form records each transfer with both signatures, and numbered tamper-evident seals back it up physically.
- Contemporaneous notes record facts, in order, with times, detailed enough for someone else to repeat your steps.
- Fewer hands make a shorter chain, and need-to-know protects sensitive content.

### Key terms

- **Chain of custody**: the record of who held evidence, and when and why.
- **Evidence tag or seal**: a label or tamper-evident closure identifying an item.
- **Contemporaneous notes**: notes written at the time of the events.
- **Need to know**: restricting information to people who must have it.

## Lesson 4: Disk and memory acquisition

The sealed laptop from the last lesson now has to be examined, but the examiner must not use the original. So the next step is to make a faithful copy of the disk, and, if the machine was running, of its memory. This process is called **acquisition**. It is the point where careless work does the most damage, because a single mistyped command can overwrite the evidence it was meant to copy. This lesson explains what a forensic image is, how to protect the original while you copy it, and how memory capture differs from disk imaging.

### What a forensic image is

When you copy files in a file manager you only copy what the operating system shows you. A **forensic image** is different: it is a bit-for-bit copy of the whole drive, reproducing every sector, including free space, deleted data that has not been overwritten and the hidden structures that describe the disk. That extra detail is exactly what an examiner needs to recover a file the director deleted before resigning. An ordinary file copy cannot do that, so it is not a forensic image.

Images are stored in a few common formats. A **raw** image, often called a dd image after the Unix tool that makes it, is simply the bytes of the disk in one file. The **E01** format, also called Expert Witness format, adds compression and stores case details and hashes in the file itself. Tools that create images include FTK Imager, Guymager and the dd family of utilities, such as `dc3dd`, which is a version of dd built for forensic use.

### Protecting the original with a write blocker

Merely connecting a drive to a computer can change it. The operating system may mount the drive, update timestamps or write small housekeeping files. A **write blocker** prevents this. It is a hardware device, or sometimes trusted software, that sits between the evidence drive and the examiner's workstation and lets data be read but refuses every write. With it in place you can attach the drive and image it without altering a bit. Many examiners also record the write blocker's make and serial number in their notes, because it forms part of the evidence that nothing changed.

### Modern laptops and encryption

Old advice assumed you could take out a disk and attach it to an examination machine. Modern laptops often have storage soldered to the board and use fast NVMe drives, which are harder to remove. Many are also protected with **full-disk encryption** such as BitLocker. If an encrypted machine is shut down, the image you take contains only scrambled data, and without the key it is useless. This is the strongest reason to capture live data first when you are authorised to, because a running, unlocked machine has the key in memory. It is also why you check early whether the recovery key is held somewhere, for example in Microsoft Entra ID or Active Directory, and ask the right administrator for it. Do not guess or try to break it.

### Capturing memory

**Memory acquisition** captures the contents of RAM from a running system. A memory image can show running processes, network connections, and sometimes encryption keys and passwords that never reach the disk, and it vanishes when the power goes. Tools include WinPmem and DumpIt on Windows and LiME on Linux. Volatility is a well-known analysis framework that reads a memory image and lists the processes and connections that were present when it was taken.

There is an honest limitation. The capture tool must run on the machine, so it occupies a small part of the memory it is copying and changes it slightly. You cannot avoid this, so you manage it: run the tool from trusted media rather than installing it on the suspect's disk, write the output to a separate evidence drive, and record the tool, its version and the time in your notes. A reviewer can then see exactly what footprint you left.

### Good acquisition habits

Plan before you begin: the order (memory first, then disk), the tools, the destination drive, who is present and where the hashes will be written. Acquire to clean, separate storage that is large enough, because a disk image is as big as the drive. Image the original once, then make every working copy from the image, never from the original again. The next lesson shows how hashing proves the copy is faithful. Also check the time before you start: note the clock on the examination workstation against a trusted source, because the log files the tools write carry its timestamps. Finally, keep a second person involved when you can. A colleague who watches the capture and signs the notes turns "I say I did it correctly" into "two people saw it done correctly", which carries more weight.

### In practice

- Plan the capture first: the order, the tools, the output drive, who is present and where each hash will be recorded.
- Example of imaging a disk attached through a write blocker on a Linux examiner machine (the device name is an example; check it carefully, as writing to the wrong device destroys data):

```bash
lsblk -o NAME,SIZE,MODEL,SERIAL
sudo dc3dd if=/dev/sdb of=/cases/EV-2026-0042/disk.dd hash=sha256 log=/cases/EV-2026-0042/imaging.log
```

- `lsblk` lists the attached drives with size, model and serial number, so you can confirm that `/dev/sdb` really is the evidence drive and not your own. In `dc3dd`, `if=` is the input (the evidence drive) and `of=` is the output file, `hash=sha256` computes a SHA-256 hash while copying, and `log=` writes a record of the run.
- The log file records the source, the tool version and the hash. Keep it with the evidence.
- Record the acquisition in your notes with time, tool, version, source device serial number and the destination.

### Common mistakes

- Swapping `if=` and `of=` in a copy command and overwriting the evidence. Use a write blocker and double-check device names.
- Imaging to a drive that has other data on it, or that is too small.
- Capturing memory by installing a tool on the suspect's own disk, which overwrites data you may need.
- Ignoring encryption until the machine has been shut down.

### Key ideas

- A forensic image is a bit-for-bit copy of a drive, including free space and deleted data. A normal file copy is not one.
- A write blocker lets you read a drive without any chance of writing to it.
- Raw (dd) and E01 are the common image formats. E01 adds compression and stores case details and hashes.
- With full-disk encryption, a powered-off machine may be unreadable. Capture live data when authorised, and find out where the recovery key is held.
- Memory acquisition captures running processes, connections and sometimes keys, and the tool itself changes memory slightly, so you document it.
- Image the original once and work from copies.

### Key terms

- **Forensic image**: a bit-for-bit copy of a storage device.
- **Write blocker**: a device or tool that prevents writes to evidence media.
- **Memory acquisition**: capturing the contents of RAM.
- **E01 and raw (dd)**: common forensic image formats.

## Lesson 5: Hashing and verifying evidence

You have made an image of the director's disk. How do you show, months later, that the file you are examining is exactly what came off that drive, and that it has not changed by one bit since? Reading it carefully proves nothing, because a single altered byte in a multi-gigabyte file is invisible to the eye. The tool for this is the hash. This lesson explains what a hash is, why it works as a fingerprint for evidence, how to use it at each step, and what it cannot prove.

### What a hash does

A **hash function** takes any amount of data, whether a short note or a whole disk, and produces a fixed-length value called a hash or digest. Two properties make this useful. The same input always produces the same hash, and changing even a single bit of the input produces a completely different hash. A 500 GB image and a one-line text file both reduce to a short string of letters and digits, and you can compare these strings instead of comparing the data.

Think of it as a fingerprint. If you record the fingerprint of the original drive and the fingerprint of your image and the two match, the image is a faithful copy. If they differ by even one character, something is different, and you must find out why before you trust the copy.

### Which algorithm to use

Hash functions differ in strength. **SHA-256** is widely used and strong, and you should use it, or something stronger, for new work. **MD5** and **SHA-1** have known weaknesses: researchers have shown how to build two different inputs that produce the same hash, which is called a **collision**. You will still see MD5 and SHA-1 in older tools and reports, often listed next to SHA-256, but you should not rely on them alone, because a deliberately crafted pair of files could fool them. Always write down which algorithm produced each value, since a hash is meaningless without it.

### Where to hash, and when

The principle is to hash at every point where the data could change. Hash the source drive when you acquire it, and hash the image once it is written. Tools like `dc3dd` do the first step for you while copying. If the two values match, record both in your notes and the custody record. After that, check again whenever the evidence is copied, moved to another storage, or opened for examination, and once more at the end of the case. Each matching check shows that nothing changed since the last one, so the hash values become a trail of integrity from the moment of collection to the report.

Keep the recorded hashes somewhere separate from the evidence, such as in the case notes and the final report. If a hash were stored only inside the file it describes, anyone who altered the file could alter the hash with it. A copy held elsewhere cannot be changed by the same edit.

### What a hash cannot prove

A hash proves **integrity**, not **authenticity**. A matching hash shows that your copy is identical to what you collected. It does not show that the original data was genuine, who created it, or that a person did anything. If a file on the laptop was planted, its hash will still match perfectly. Careless reports say things like "the hash proves the director sent this file", which a challenger can easily pull apart. State only what the hash supports: the data is unchanged since collection.

### Using hash sets to save time

Hashes are also used to speed up the examination. A **hash set** is a list of hashes of known files. The NSRL, the National Software Reference Library kept by NIST, publishes hashes of standard operating system and application files. An examiner can compare every file in an image against that list and set aside the files that are known and expected, leaving a much smaller set of unusual files to inspect. Other sets list known malicious tools, which lets the examiner flag them at once.

### When hashes do not match

If the source and image hashes differ, stop. Do not carry on working with that copy and hope the difference is minor. Record the mismatch, keep both items, and tell the forensic lead. Causes include a read error on a failing drive, a faulty cable or a write that reached the image. Whatever the cause, the copy can no longer be called faithful until the difference is explained, and it may need to be redone. This is why the original must still exist unchanged when you verify: if you had already wiped or returned the source drive, you could neither explain the mismatch nor make a new image, and the evidence would be lost.

### In practice

Compute and verify a hash on Linux and Windows:

```bash
sha256sum /cases/EV-2026-0042/disk.dd
sha256sum --check /cases/EV-2026-0042/disk.dd.sha256
```

```powershell
Get-FileHash -Algorithm SHA256 E:\EV-2026-0042\disk.E01
```

- `sha256sum` prints the SHA-256 hash of a file. With `--check` it reads a saved list of hashes and file names and reports `OK` or `FAILED` for each file, which is the quick way to re-verify a copy.
- `Get-FileHash` is the PowerShell command that does the same on Windows. Name the algorithm so there is no doubt which one was used.
- Write down the full hash, the algorithm, the date, the time and your initials.
- Compare hashes by pasting both into a text file or a comparison tool, not by eye across a long string.

### Common mistakes

- Hashing a file after opening it in an application that saved a change. Work only on a read-only copy.
- Recording a shortened or mistyped hash. Copy the full value from the tool output.
- Treating a matching MD5 as strong proof. Add SHA-256 and note the algorithm.
- Assuming a hash proves a person did something. It only proves the data is unchanged.

### Key ideas

- A hash function gives a fixed-length fingerprint. The same input always gives the same value, and any change gives a completely different one.
- Use SHA-256 or stronger. MD5 and SHA-1 have known collision weaknesses.
- Hash the source at acquisition, hash the image, and re-verify whenever evidence is copied, moved or examined.
- Store hash values separately from the evidence.
- A hash proves integrity, not authenticity.
- Hash sets such as the NSRL let examiners skip known files. A mismatch means stop and tell the forensic lead.

### Key terms

- **Hash (digest)**: a fixed-length fingerprint of data.
- **SHA-256**: a widely used, strong hash algorithm.
- **Integrity verification**: proving data is unchanged by comparing hashes.
- **Collision**: two different inputs producing the same hash, which makes a weak algorithm unreliable.

## Lesson 6: Triage collection versus full disk imaging

Now suppose the incident is bigger. Instead of one laptop, forty machines in three offices may have been touched, and the business wants answers by the afternoon. Imaging forty disks could take days and fill a storage array. At the same time, the one machine that may end in court deserves the most complete record you can make. A responder has to decide, quickly and for each machine, between collecting a small set of key data now and imaging the whole disk. This lesson explains the two options, how to choose, and how to record the choice.

### Two ways to collect

A **full disk image** is the bit-for-bit copy you met in lesson 4. It holds everything on the drive, including deleted data, **unallocated space** (areas not assigned to a current file, which may still hold remains of deleted files) and slack space. Because it is complete and verified by a hash, many examiners can work from the same copy over months, and a question nobody thought of on day one can still be answered later. The cost is time, storage, and often the need to take the machine offline.

A **triage collection** gathers only selected artefacts. Typical choices are the event logs, registry hives, browser history, scheduled tasks, prefetch files that show which programs ran, file system metadata and a list of running processes. It is fast and the output is small, often a few hundred megabytes, so you can run it across many machines in parallel. For most "which machines were affected, and what did the attacker do?" questions, it is enough.

### What triage gives up

Triage is a prioritised, partial method, and you should be clear about what that means. It can miss deleted files and anything it was not designed to collect. A triage result that finds nothing suspicious therefore does not prove the machine is clean; it proves that the collected artefacts looked clean. Reporting a machine as clean on the strength of a triage alone is one of the commonest forensic errors, and a later full image can contradict it. A safer sentence is "no signs of compromise were found in the artefacts collected", which says what was done and leaves the question open. Triage is excellent at finding what is there, and weak at proving that something is absent.

### How to choose

The choice depends on the question you are answering and the limits you are working under. Ask how many machines are involved, how much time you have, how sensitive the data is, whether legal or disciplinary action is likely, and whether the system can be taken offline.

| Situation | Usual choice |
| --- | --- |
| Many machines, need to scope an incident fast | Triage on all, then escalate a few |
| Possible court, regulator or disciplinary action | Full image of the key devices |
| System cannot be taken offline, time is short | Triage now, image as soon as allowed |
| Question is narrow, such as "did this program run?" | Triage may answer it |

Many cases start with triage across every host, then escalate the two or three most important machines to full imaging. If a case may reach a legal process, lean towards a full image of the key devices and involve legal counsel early. Whatever you decide, tell the case lead what the triage did not cover so nobody mistakes it for a complete examination.

### What stays the same either way

The method changes, but the discipline does not. Follow the order of volatility from lesson 2: if the machine is running and it is justified, collect memory first. Keep a chain of custody for the output, as lesson 3 described. Hash what you collect straight away, as lesson 5 taught, and write down every action. Collection tools change the system they run on, so note which tool, which version and which account you used.

There are also rules about where things go. Run an approved collection tool from external media and write its output to a separate evidence drive, not to the machine you are examining, which would overwrite data you may need.

### Starting small, finishing big

A collection can begin as triage and become a full image later, but only if the original device is preserved. This is the reason for a firm rule: do not wipe, reinstall or return a machine to its user until the imaging decision has been made and recorded. If time pressure forces triage first, keep the device powered and isolated as your policy allows, and plan the image for as soon as possible. Users and managers will often press to have the machine back, so agree the deadline for the imaging decision with the case lead in advance. A spare laptop for the user usually settles the argument, and it costs far less than losing the disk.

### Writing down the decision

The decision itself is part of the evidence trail, and it protects you as well as the case. Months later nobody will remember why one machine was imaged and another was not, and a missing explanation can look like carelessness or favouritism. Record the machine, the time, the method chosen, the reason and who approved it. If the plan changes, for example because triage turned up something serious and you escalate to a full image, add a new entry with the time and the reason instead of rewriting the old one. Then state the limits in the report in plain words, for example "Triage collection only; unallocated space was not examined." A reader can then judge the findings for what they are.

### In practice

- Write the decision in the case notes: the machine, the time, the method chosen, the reason and who approved it.
- For triage, use an approved tool run from external media, and save the output to a separate evidence drive. Record the output file names and hash them straight away.

```powershell
Get-FileHash -Algorithm SHA256 E:\EV-2026-0042\triage\collection.zip
```

- This command prints the SHA-256 hash of the triage archive, which goes into your notes beside the file name and the time.
- For a full image, use a write blocker where the drive is removed, or an approved acquisition method for a live system, then verify the image hash against the source (lesson 4 and lesson 5).
- State the limits in the report, for example "Triage collection only; unallocated space was not examined."

### Common mistakes

- Imaging everything by default, which delays response and fills storage, when a triage would answer the question.
- Triaging only, then reporting the machine as clean.
- Saving collected data onto the suspect machine and overwriting evidence.
- Not recording which tool and version made the collection.
- Reinstalling or wiping a device before the imaging decision is made and recorded.

### Key ideas

- A full disk image is complete, including deleted data and unallocated space, and many examiners can reuse it. It is slow and storage-heavy.
- A triage collection gathers selected artefacts quickly. It is partial and can miss deleted files, so a clean triage does not prove a machine is clean.
- Choose by the question, the number of machines, the time, the sensitivity, the legal risk and whether the system can go offline. Many cases triage widely and image a few.
- Order of volatility, custody, hashing and documentation apply either way.
- Preserve the original device until the imaging decision is made, and state the limits in the report.

### Key terms

- **Triage collection**: a fast, targeted gathering of key artefacts instead of the whole disk.
- **Full disk image**: a complete bit-for-bit copy of a drive.
- **Unallocated space**: disk areas not assigned to current files, which may hold deleted data.
- **Escalation**: moving from a quick collection to a fuller one when the case needs it.
