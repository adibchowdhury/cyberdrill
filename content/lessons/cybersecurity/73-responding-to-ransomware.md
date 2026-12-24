# Module 73: Responding to Ransomware

**Ransomware** is malware that encrypts files, and often steals them first, so the attacker can demand payment. It is one of the most disruptive incidents a junior analyst can face, and the first hour decides how bad it gets. This module covers what the first hour looks like, how to contain the spread, who to tell and when, how to recover from backups, and how to review and prevent a repeat. It follows the incident response lifecycle from module 66 and the containment and recovery steps from module 67. Examples use invented names and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only.

## Lesson 1: How a ransomware incident looks in the first hour

Picture Brightwater Logistics, a made-up freight company. At 08:40 on a Monday a clerk tells the help desk that she cannot open the shared spreadsheet she used on Friday. Ten minutes later three more people say the same. A ransom note will soon follow, but by then the damage is well under way. This lesson teaches you what ransomware does before and during encryption, which signs appear early, and what to check in the first minutes. By the end you should be able to tell a ransomware incident from an ordinary file problem and know which questions to answer first.

### What ransomware does, in order

Encryption is the last step of an attack, not the first. The attackers usually get in first through a phishing email, a remote access service exposed to the internet such as Remote Desktop, or stolen credentials. They then spend hours or days exploring. They find out which accounts are powerful, which servers hold the valuable data and where the backups are kept. MITRE ATT&CK, a public catalogue of attacker behaviour that you met earlier in this path, lists each of these steps as a **technique** with an ID, so analysts can describe them in the same words.

Before they encrypt, many groups copy the victim's data to a server they control. This is **exfiltration**, and it enables **double extortion**: even if the victim restores from backup, the attacker threatens to publish the stolen files. Attackers also try to remove the victim's ability to recover. ATT&CK calls this **Inhibit System Recovery** (T1490), and it includes deleting backups and Windows shadow copies. They often switch off security tools too, which ATT&CK calls **Impair Defenses** (T1562). Only then do they run the encryption program, listed as **Data Encrypted for Impact** (T1486).

The order matters to you because every earlier step leaves a trace. A ransomware incident noticed at the encryption stage is already late, but the traces tell you how far the attacker got, and that decides what you contain and how you recover.

### The signs you can see

During encryption the signs are visible to users and to monitoring. Many files are renamed within minutes and gain the same new extension, such as `.locked`. A text or HTML file with payment instructions, the **ransom note**, appears in every folder. A file server shows very high disk activity and its CPU is busy. Users report files that will not open or open as unreadable data. The antivirus or endpoint detection and response (EDR) console may show alerts, or may suddenly show that an agent has stopped reporting.

One sign is worth singling out because it comes before the encryption itself. Windows keeps **shadow copies**, which are snapshots of a disk that let users restore earlier versions of files. Ransomware operators delete them so the victim cannot roll back. The tool they most often use is the built-in `vssadmin` command. Microsoft documents `vssadmin delete shadows` as taking a volume with `/for=`, a choice of which copies to remove such as `/all`, and a `/quiet` switch that suppresses messages. A command like `vssadmin delete shadows /for=c: /all /quiet` run by a person or program that is not a backup tool is rarely legitimate, and attackers also run shorter forms without `/for`. Treat it as a strong alert.

### The first questions

In the first minutes you do not need the whole story. You need answers to three questions: what is affected, is it still spreading, and which account or machine is the source. The user's report gives you a first file server, say `FS01` at 192.0.2.20. The EDR console or the file server's logs show which account was writing the renamed files. Suppose it is `jsmith`, working from the workstation `WS-114` at 198.51.100.14. That account and that workstation are your first suspects, but not necessarily the only ones: the attacker may hold several accounts, and the machine encrypting the share may not be the machine where they first got in.

Time pressure shapes the decision. Encryption can run across a large file share in minutes, so waiting for certainty can cost the whole share. A first responder acts on strong evidence, such as a ransom note plus mass renames, and follows the runbook that names who may isolate a system.

If the picture is still unclear, the cost of a wrong guess helps you decide. Isolating a machine that turns out to be fine costs a short outage that can be reversed. Waiting while a real encryption run continues costs files that may never come back.

### In practice

You can check for the shadow copy signal on a Windows host if process creation auditing with command lines is enabled. Event ID 4688 is a process creation event in the Security log, and Sysmon's event ID 1 holds the same information:

```powershell
# Search the Security log for a recent shadow copy deletion command line
# (needs process creation auditing with command line logging enabled)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4688; StartTime=(Get-Date).AddHours(-2)} |
  Where-Object { $_.Message -match 'vssadmin.*delete.*shadows' } |
  Select-Object TimeCreated, Message
```

`Get-WinEvent` reads the log, the filter keeps only 4688 events from the last two hours, and `Where-Object` keeps those whose command line matches. A hit shows the time and the process that ran it. No hit does not prove it did not happen, because the auditing may be off.

On a Linux file server you can list what changed recently under the share, to see whether files are still being rewritten:

```bash
# Linux file server: list files changed in the last 10 minutes under /srv/shares
find /srv/shares -type f -mmin -10 | head -n 20
```

`-mmin -10` means modified less than ten minutes ago, and `head` limits the output to twenty lines. A long list of unexpected names with the same new extension means encryption is still running.

Do not open links in a ransom note or run any attachment. Photograph or copy the note and one encrypted file to a safe location as evidence.

### Common mistakes

- Waiting for a manager's approval while files are still being encrypted. Your runbook should already say who may isolate a system.
- Assuming one affected machine is the whole incident. File shares and backup servers are often hit too.
- Rebooting or "cleaning up" the first host before collecting evidence (module 69).

### Key ideas

- Encryption is the last stage. Attackers usually gain access, explore, steal data and damage backups first, and many use double extortion.
- ATT&CK names the main behaviours: Data Encrypted for Impact (T1486), Inhibit System Recovery (T1490) and Impair Defenses (T1562).
- Early signs include mass renames, ransom notes in every folder, heavy file server activity, security tools switched off, and shadow copy deletion.
- Answer three questions first: what is affected, is it spreading, and which account or host is the source.
- Act on strong evidence quickly, because encryption can finish in minutes.

### Key terms

- **Ransomware**: malware that locks files or systems until a payment is made.
- **Double extortion**: encrypting files and threatening to publish stolen data.
- **Shadow copies**: Windows volume snapshots that attackers often delete.
- **Indicator of compromise (IOC)**: a hash, address or behaviour that suggests an attack.

## Lesson 2: Immediate containment

Containment stops the spread. At Brightwater, `FS01` is still encrypting shares and `jsmith`'s account is the source. Every minute you wait, more files are lost, but a careless action can destroy evidence or knock the whole business offline. This lesson teaches you how to isolate machines, cut the attacker's access, protect what is not yet hit, and keep a record, so you can contain quickly without making things worse.

### The goal and the trade-off

The aim of containment is to stop more damage while preserving what you need to investigate and recover. The choice you will face most often is between **isolating** a machine, which means cutting its network connections while leaving it powered on, and **powering it off**. Isolation keeps the contents of memory, where encryption keys, running processes and attacker tools may still be visible, and memory is lost when power goes. That is why isolation is the first choice. The CISA #StopRansomware Guide says to power devices down only if you cannot disconnect them from the network, so a machine you cannot isolate should be shut down to stop the encryption.

Every containment step also has a business cost. Isolating `FS01` stops the encryption and also stops 200 people reaching their files. This is why the decision-maker is named in advance and why you tell them clearly what you are doing and why (lesson 3).

### Isolating machines, fastest method first

Use the quickest method your organisation has. With **EDR network containment**, one click in the console blocks the host's network traffic except its connection to the EDR console, so you can still run commands on it. If you have no EDR, an administrator can shut the host's switch port, which takes a few seconds. If neither is possible, unplug the network cable or turn off Wi-Fi. When many machines are affected, CISA's guide advises taking the affected part of the network offline at the switch level rather than chasing machines one by one.

For cloud machines, the equivalent is to change the security group or firewall rule so nothing can reach the machine, and to take a snapshot of its disk to keep evidence before changing anything else.

Isolation has a limit you should know about. A machine in isolation can still be running the encryption program against files it already holds, such as a local disk or a share mounted earlier, and it can still be reached from the console. So isolation stops the spread to other machines but does not by itself end the damage on the machine. Once it is isolated and you have recorded what you need, the EDR can stop the offending process or you can power the machine down, depending on whether the evidence in memory is still worth keeping.

### Cutting the attacker's access

Isolating a machine does not remove the attacker; they may hold other accounts and other machines. Disable the compromised account in Active Directory so it cannot sign in again, and end its open sessions. Block the attacker's known addresses at the firewall. Close remote access paths such as the VPN for the affected user, and consider forcing a password reset for accounts that signed in to the affected machine, because the attacker may have captured their credentials.

Then protect what is not yet hit. Backup servers and management access to domain controllers (the servers that hold the company's accounts) are the attacker's next targets, so cut network access to them first. If a file share is being encrypted, take the share offline for everyone.

### Communicating without the attacker listening

Attackers who have been inside for days may read company email and chat. If they learn they have been detected, they may speed up encryption or destroy more. CISA advises coordinating isolation over out-of-band channels, meaning phone calls or a chat system the attacker cannot see. Agree a channel before you need it.

This also applies to credentials. If the attacker has an administrator account, a password reset announced by email may be read as it is sent. Keep the response team small at first, share details with people who need them, and avoid logging in to systems from machines that might be compromised, because you could hand the attacker another password.

One more habit protects the evidence. Before you change a machine, note its name, its address, the time and what you saw on screen. If you disable an account, record which one and when. These notes seem slow in the moment, but the investigation, the insurer and any regulator will all ask for a timeline, and nobody remembers the order of events afterwards.

### In practice

This sequence disables the account, lists who is connected to the file server and blocks the share. The account name is an example:

```powershell
# Disable the account in Active Directory (account name is an example)
Disable-ADAccount -Identity "jsmith"

# Show current SMB sessions on the file server, then block the share for everyone
Get-SmbSession | Select-Object ClientComputerName, ClientUserName
Block-SmbShareAccess -Name "Finance" -AccountName "Everyone" -Force
```

`Disable-ADAccount` stops new sign-ins, though existing sessions can continue until they end, which is why you also look at sessions. `Get-SmbSession` lists the computers and users connected to the server's shares. `Block-SmbShareAccess` adds a deny rule to the share so that no one can reach it until you remove the rule with `Unblock-SmbShareAccess`.

To take a Linux host off the network while keeping the machine running:

```bash
# Bring the interface down (interface name is an example)
sudo ip link set eth0 down
```

`ip link set eth0 down` switches off the network interface. Do this from the console and not over SSH, because it will end your own session.

Write down every action with the time, who did it and why. That log becomes the timeline for the review in lesson 5.

### Common mistakes

- Powering off many machines at once without recording which were affected. You lose evidence and cannot tell the order of events.
- Disabling only the victim's account when the attacker holds several.
- Reconnecting a machine "to check it" before it has been cleared.

### Key ideas

- Containment limits damage while preserving evidence. Isolate first, and power off only when you cannot isolate.
- Use the fastest method available: EDR containment, a switch port, then the cable.
- Cut the attacker's access as well: accounts, sessions, addresses and remote access.
- Protect backups and domain controllers before they are reached.
- Coordinate over a channel the attacker cannot read, and log every action.

### Key terms

- **Containment**: limiting the spread and impact of an incident.
- **Network isolation**: cutting a host's network access while keeping it powered on.
- **Out-of-band communication**: using a channel the attacker does not control.
- **Blast radius**: everything an attacker or malware can reach from one foothold.

## Lesson 3: Deciding who to tell and when

By mid-morning Brightwater's file server is isolated, and the questions change from "how do we stop it" to "who needs to know, and what do we say". A ransomware incident is a business crisis as well as a technical one, and decisions about shutting down systems, regulators, law enforcement and any ransom belong to people with authority. This lesson teaches you who those people are, in what order they are told, which legal clocks may be running, and how an analyst supports the decisions with clear facts.

### Who decides

The incident response plan from module 66 should name an **incident commander**, the person who leads the response and makes or relays decisions. Around them are contacts for IT, legal advice, communications, management and, where relevant, the cyber insurer. The analyst does not decide whether to contact regulators, speak to the press or discuss payment. The analyst's job is to give those people accurate, current facts so they can decide.

Tell people in layers. The response team hears first, so that everyone works from the same picture. Senior management hears next, because they approve business-affecting decisions. Affected staff are told what to do and not do. Customers and partners are told if their data or service is affected, usually after legal and communications staff have agreed the wording.

### Legal and reporting duties

Several clocks may start when you become aware of an incident, which is why you record that time carefully. Under the EU and UK GDPR, an organisation that is responsible for personal data must report a personal data breach to the supervisory authority within 72 hours of becoming aware of it, unless the breach is unlikely to result in a risk to people. Other laws, sector rules and customer contracts have their own deadlines, and your legal adviser decides which apply. Cyber insurance policies usually require prompt notice and may require you to use their approved response firms, and late notice can affect cover.

Reporting to law enforcement and national cyber agencies is also normally management's decision, and it is worth making. In the US, CISA and the FBI accept reports and can advise whether a decryptor exists for the strain. In the UK the National Cyber Security Centre fills a similar role. They may also hold threat intelligence about the group involved.

### The question of payment

Someone will ask whether the company should pay. Law enforcement agencies such as the FBI discourage paying. Payment does not guarantee that the data returns or that stolen data is deleted, it can encourage further attacks, and it can break sanctions law if the group or its payment route is on a sanctions list. Whether to pay is a legal and business decision made by management with legal advisers and law enforcement. It is never an analyst's, and the analyst should not contact the attacker. Your useful contribution is facts: what is encrypted, what the backups cover, how long recovery would take, and whether data was stolen.

It helps to understand why the question is hard. A group that stole data before encrypting it can demand payment twice: once for a decryption key and once for a promise to delete the stolen files. A promise from a criminal cannot be checked. If backups are sound, the argument for paying to get files back weakens, though the threat to leak data remains and has to be handled through legal and communications work.

### Saying things accurately

Early in an incident, little is known and pressure to reassure is high. Resist saying "no data was taken" until you can prove it. Good messages say what is known, what is not yet known, and when the next update will come. Staff need short, plain instructions, such as not switching devices back on and using the phone for urgent matters. They also need to be told not to talk to the attacker, the press or social media.

The analyst's facts sheet is what makes this possible. When the commander is asked by a lawyer whether personal data was involved, the honest answer may be that the file server holds customer records, that the logs show the attacker's account opened the folder but do not yet show a download, and that the check will finish tomorrow. That answer is more useful than a guess either way, because the lawyer can decide what to do about notification while the investigation continues.

### In practice

- Keep a short facts sheet and update it every 30 to 60 minutes: time of detection, systems affected, what has been contained, what data may be involved, and what is still unknown. When someone senior asks "where are we", you hand them this.
- Write the **holding statement** early. For example: "We are dealing with an IT incident affecting our file systems. Please do not switch devices back on. Use the phone for urgent matters. We will update you at 14:00."
- Record the exact time the organisation became aware of the incident. Notification deadlines run from that point.

### Common mistakes

- Saying "no data was taken" before the facts are known.
- Using the compromised email system to coordinate the response.
- Staff talking to the attacker, the press or social media without approval.
- Making a ransom decision under pressure with no legal advice.

### Key ideas

- An incident commander leads, and management and legal advisers decide on regulators, law enforcement and payment.
- Tell people in layers: response team, management, staff, then customers and partners.
- Legal clocks start when you become aware. Under the GDPR the limit is 72 hours for reportable breaches.
- Law enforcement discourages paying, and the decision is never the analyst's.
- Messages state what is known, what is not, and when the next update is.

### Key terms

- **Incident commander**: the person who leads and coordinates the response.
- **Personal data breach**: a security incident that affects personal data.
- **Holding statement**: a short approved message used until more facts are known.
- **Regulator**: an authority that enforces a law or standard.

## Lesson 4: Recovery from backups

Brightwater is contained and the right people know. Now the company wants its files back. Recovery is a rebuild in a safe order, not a restore of everything at once, and it only works if the backups are intact and the attacker is gone. This lesson teaches you how to check backups, pick a restore point, rebuild systems, restore in priority order and prove that recovery worked.

### Do not restore until the attacker is out

The most common recovery failure is restoring into an environment where the attacker still has access. They still hold stolen credentials or a hidden way back in, and the restored data is encrypted again within days. So eradication comes first, as module 67 describes: reset the credentials the attacker could have taken, remove the persistence they set up, and close the entry point, whether that was an unpatched server, a remote access service without multi-factor authentication or a phished account. If you do not yet know how they got in, say so, and keep the restored network under close watch.

### Check the backups, then pick a restore point

Attackers know backups are the victim's way out, so they hunt for them. CISA's ransomware guide recommends keeping offline, encrypted backups of critical data, because ransomware often targets backups it can reach. Test restores regularly too, as the next paragraphs explain. A good backup is **offline** (disconnected), **offsite** (in another location) or **immutable** (it cannot be changed or deleted for a set period, even by an administrator). The 3-2-1 rule from module 65 gives three copies on two kinds of media, with one offsite. Start by finding out which backups survived, and confirm they are readable.

Next, choose a restore point from before the attacker was present. If your investigation (module 69) shows they were inside from 3 December, last night's backup may already hold their tools, and restoring it brings them back. The earliest evidence of the attacker sets the line, and you restore data from before it, accepting that some recent work will be lost. How much loss is acceptable is the **recovery point objective (RPO)**: the amount of data, measured as time, a business can afford to lose. The **recovery time objective (RTO)** is how long a system may be down. Both come from the business impact work in module 65, and you must tell management honestly if the real recovery will miss them.

### Rebuild, do not clean

For servers and workstations that were encrypted or controlled by the attacker, the safer choice is a **clean rebuild**: install the operating system from a trusted image on a clean network segment, apply patches and security configuration, and then restore only the data. Trying to clean an infected operating system risks leaving something behind. Data is different: restore it, but scan it with up-to-date antimalware before it goes back into use, because the files may contain a dropper (a small program that installs more malware). CISA's guide also advises looking for droppers before rebuilding from backups.

### Restore in business order

Restoring everything at once is slow and risky. Instead, follow the priority order in your recovery plan. The diagram shows the usual one: a clean backup is restored into an isolated network, with identity systems and networking first because nothing else works without them, then the core business application, then file shares, and staff reconnect last. Follow how each stage waits for the one before it to be verified.

{{visual:restore-priority-order}}

Recovering a domain controller is its own problem. If the attacker had domain administrator rights, restoring an old copy of the directory can bring their accounts back. Plan identity recovery with care, and reset the passwords of all privileged accounts and service accounts after it.

Check for a free decryptor before assuming the data is gone. The No More Ransom project lists decryption tools for some ransomware families, and its identification service helps work out which family hit you from a ransom note or a sample file. Many strains have no decryptor, so this is a bonus and never the plan.

After the restore, treat the first days as a watch period. Monitor the rebuilt systems more closely than normal, looking for the signs of the attacker's return that you listed during the investigation: sign-ins from unusual places, connections to the attacker's addresses, and the same tools reappearing. Only when that period passes quietly, and the business owners confirm their data and applications work, should you declare recovery complete. Record what was restored, from which backup, and when, because that record answers later questions from auditors, insurers and regulators.

### In practice

For each system, follow a checklist:

1. Rebuild from a clean image on a clean network segment.
2. Apply patches and security configuration.
3. Restore data from a verified backup point.
4. Scan the restored data with up-to-date antimalware.
5. Reset all passwords and keys that touched the system.
6. Reconnect with extra monitoring and confirm with the business owner that it works.

To check that a backup archive is intact, compare it with the checksum recorded when the backup was made:

```bash
# Verify a restored archive against the checksum recorded at backup time
sha256sum -c backup-2026-12-10.tar.gz.sha256
```

`sha256sum -c` reads the file that holds the recorded hash and file name, recomputes the hash and prints `OK` if they match. A mismatch means the file changed since the backup was made, so do not trust it. A hash proves the file is unchanged but not that it is clean, so you still scan it, and a test restore of a sample file proves the backup can actually be read.

### Common mistakes

- Restoring before eradication is finished.
- Trusting backups that were never tested. Many organisations learn during an incident that restores fail or take days.
- Restoring a domain controller from a compromised point without a plan for identity recovery.
- Declaring recovery complete without monitoring for the attacker's return.

### Key ideas

- Eradicate first. Restoring into an environment the attacker still controls repeats the incident.
- Check which backups survived and whether they are offline, offsite or immutable.
- Restore from a point before the attacker arrived, and compare the cost against the RPO and RTO.
- Rebuild affected systems from clean images and restore only scanned data.
- Restore in priority order: identity and network, core applications, file shares, then users.

### Key terms

- **Immutable backup**: a copy that cannot be altered or deleted for a set period.
- **RTO**: how long a system may be down.
- **RPO**: how much data loss, measured in time, is acceptable.
- **Clean rebuild**: reinstalling from a trusted image instead of cleaning an infected system.

## Lesson 5: Review and prevention

Weeks later, Brightwater is back to normal and the temptation is to close the ticket. The most valuable part of the incident is still ahead: working out why it happened and making sure it is harder next time. This lesson teaches you how to run a blameless review, find the root cause, turn findings into owned actions, and know which controls reduce ransomware risk the most.

### The review

A **lessons learned** meeting is held within a few weeks of closing the incident, as module 66 describes. It is **blameless**, meaning it asks what failed in the process and the systems, not who to blame, because people who fear blame hide the facts you need. Start from the log you kept during containment and build a timeline: first access, first signs, detection, containment, communication and recovery. Look at the gaps between them. Each gap is a measure of how well one part of your defence worked: the gap before detection shows how good your monitoring is, and the gap after it shows how well the team can act. Compare the numbers with those from your next incident or exercise, so you can tell whether the changes helped. If the attacker was inside for nine days before anyone noticed, that gap is a finding about detection. If detection to containment took three hours because nobody could decide who might isolate the server, that gap is a finding about authority and the runbook.

### Finding the root cause

The **root cause** is the underlying reason the incident was possible. Ask "why" until you reach something you can fix. The ransomware ran because an account had too much access. Why did it? Because that account was reused as an administrator. Why was that allowed? Because no one reviewed privileges. The answer is often one of a short list: an unpatched system facing the internet, a remote access service without multi-factor authentication, a phishing email that reached the inbox, or a flat network in which one machine could reach everything.

Fixing only the symptom, such as rebuilding the one machine that ran the encryptor, leaves the entry point open. Findings must change something real.

Take a concrete case. Suppose the review shows the attacker entered through a remote desktop service that was open to the internet, using a password reused from another breached website. The symptom is the encryption. The immediate cause is the exposed service. The deeper causes are that no multi-factor authentication was required and that nobody was responsible for checking what was exposed. A good action list therefore removes the exposure, requires multi-factor authentication for all remote access, and gives a named person a monthly check of what the company exposes to the internet.

### Turning findings into controls

Each finding becomes an action with an **owner**, who is responsible for it, and a **date**. A report with no owners changes nothing. Compare what the review found with the controls below, which are the ones that most reduce ransomware risk and are covered across this path. Any that were missing or weak at the time of the incident go on the action list, in order of how much risk they remove for the effort they need: patching, authentication, privilege, segmentation, filtering and backups all appear, so the list below is a checklist for the review.

- Patching internet-facing systems quickly (module 47).
- Multi-factor authentication, especially on remote access and administrators (module 6).
- Least privilege and privileged access management (module 57).
- Network segmentation, so one foothold cannot reach everything (module 22).
- Email filtering and phishing awareness, and EDR on endpoints.
- Application control, which blocks programs that are not approved from running.
- Tested offline or immutable backups (module 65).

### Practising before the next one

A plan that has never been tried usually has gaps. A **tabletop exercise** walks the response team through a ransomware scenario in a meeting room: someone reads out what happens, and the team says what it would do and who it would call. It is cheap, and it exposes questions such as "who may isolate the file server" while nothing is on fire. Repeat it after changes to the plan or the team.

A good tabletop has a facilitator who adds surprises as the scenario unfolds. For example, halfway through, the facilitator announces that the backup server is also encrypted, or that a journalist has phoned asking about a leak. The point is not to pass or fail. It is to find out, safely, which decisions the team could not make because the plan was silent, who was missing from the call list, and which tools nobody knew how to use. Write those gaps down and treat them like findings from a real incident, with owners and dates. Two good references for planning are the CISA #StopRansomware Guide and NIST SP 800-61 on handling incidents.

### In practice

- Turn what you saw into detections. Add alerts for mass file renames, shadow copy deletion and security tool tampering, the same signals from lesson 1, and test that they fire.
- Share indicators such as hashes, addresses and domains with your security monitoring tools and, where appropriate, an information-sharing group.
- Write a one-page summary for management: what happened, the impact and cost, what has changed, and what is still open.

### Common mistakes

- Closing the ticket when systems are back, without a review.
- Fixing only the symptom, such as the one infected machine, and not the entry point.
- Leaving recommendations without an owner or a date.
- Never testing the plan until the next real incident.

### Key ideas

- A blameless review builds a timeline and looks at the gaps between its stages.
- The root cause is found by asking why until you reach something fixable.
- Every finding needs an owner and a date.
- Patching, multi-factor authentication, least privilege, segmentation, filtering, EDR, application control and tested backups reduce risk the most.
- Tabletop exercises find gaps in the plan before a real attacker does.

### Key terms

- **Root cause**: the underlying reason the incident was possible.
- **Lessons learned**: a structured review after an incident.
- **Tabletop exercise**: a discussion-based rehearsal of an incident.
- **Blameless review**: a review focused on process and systems, not individuals.
