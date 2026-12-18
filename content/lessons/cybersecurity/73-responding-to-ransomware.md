# Module 73: Responding to Ransomware

**Ransomware** is malware that encrypts files, and often steals them first, so the attacker can demand payment. It is one of the most disruptive incidents a junior analyst can face, and the first hour decides how bad it gets. This module covers what the first hour looks like, how to contain the spread, who to tell and when, how to recover from backups, and how to review and prevent a repeat. It follows the incident response lifecycle from module 66 and the containment and recovery steps from module 67. Examples use invented names and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only.

## Lesson 1: How a ransomware incident looks in the first hour

Most ransomware is noticed late, by a user who cannot open a file or by a ransom note. A good analyst spots the earlier signs.

### Key ideas
- Encryption is the last stage. Before it, attackers usually get in (a phishing email, an exposed remote access service, stolen credentials), move across the network, steal data and delete the victim's backups. Many groups use **double extortion**: they threaten to leak the stolen data as well as keep files locked.
- In MITRE ATT&CK, the main behaviours to know are **Data Encrypted for Impact** (T1486), **Inhibit System Recovery** (T1490) and **Impair Defenses** (T1562). Exfiltration (the TA0010 tactic) often comes before encryption.
- Typical signs: many files renamed with a new extension in a short time, new files such as a ransom note appearing in every folder, a file server with very high disk activity, users reporting files that will not open, security tools switched off, and backup or shadow copy deletion.
- Shadow copy deletion is a strong, early signal. A command line such as `vssadmin delete shadows /all /quiet` run by an unexpected user or process is rarely legitimate.
- Time matters. Encryption can run across a file share in minutes, so a first responder must act on strong evidence without waiting for certainty.

### In practice
- Ask three questions at once: what is affected, is it still spreading, and who is the account or host involved?
- Useful sources: EDR alerts, file server logs, SIEM alerts for mass file changes, and the user's report. On Windows, process creation events (4688, or Sysmon event ID 1) show who ran a command.

```powershell
# Search the Security log for a recent shadow copy deletion command line
# (needs process creation auditing with command line logging enabled)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4688; StartTime=(Get-Date).AddHours(-2)} |
  Where-Object { $_.Message -match 'vssadmin.*delete.*shadows' } |
  Select-Object TimeCreated, Message
```

```bash
# Linux file server: list files changed in the last 10 minutes under /srv/shares
find /srv/shares -type f -mmin -10 | head -n 20
```

- Do not open or run the note's links. Photograph or copy the ransom note and one encrypted file to a safe location as evidence.

### Common mistakes
- Waiting for a manager's approval while files are still being encrypted. Your runbook should already say who may isolate a system.
- Assuming one affected machine is the whole incident. File shares and backup servers are often hit too.
- Rebooting or "cleaning up" the first host before collecting evidence (module 69).

### Key terms
- **Ransomware**: malware that locks files or systems until a payment is made.
- **Double extortion**: encrypting files and threatening to publish stolen data.
- **Shadow copies**: Windows volume snapshots that attackers often delete.
- **Indicator of compromise (IOC)**: a hash, address or behaviour that suggests an attack.

## Lesson 2: Immediate containment

Containment stops the spread. You act quickly, and you act in a way that keeps evidence and keeps options open.

### Key ideas
- First priority: stop more files being encrypted. Isolate affected hosts from the network rather than switching them off if you can. A machine that is powered off loses memory contents, which can hold useful evidence. CISA's #StopRansomware guidance says that if you cannot disconnect a device from the network, power it down to stop the spread, so a running machine that cannot be isolated should be shut down.
- Use the fastest isolation you have: **EDR network containment** (the host keeps contact with the console only), a switch port shutdown, then unplugging the cable or turning off Wi-Fi.
- Cut the attacker's access, not only the infected machine: disable the compromised accounts, block the attacker's addresses at the firewall, and stop remote access paths such as VPN access for the affected account.
- Protect what is not yet hit. Isolate backup servers and management access to domain controllers, and take file shares offline if encryption is still going on them.
- Every action is a trade-off. Isolating a file server stops the spread but also stops the business working. That is why the decision-maker is named in advance (lesson 3).

### In practice
- Disable a compromised account and close its sessions on a Windows file server:

```powershell
# Disable the account in Active Directory (account name is an example)
Disable-ADAccount -Identity "jsmith"

# Show current SMB sessions on the file server, then block the share for everyone
Get-SmbSession | Select-Object ClientComputerName, ClientUserName
Block-SmbShareAccess -Name "Finance" -AccountName "Everyone" -Force
```

- Take a Linux host off the network while keeping the machine running:

```bash
# Bring the interface down (interface name is an example)
sudo ip link set eth0 down
```

- Write down every action with the time, who did it and why. The log becomes your timeline for the review (lesson 5).
- Use a separate channel for the response team, such as a phone call or an out-of-band chat, because the company email or chat may be watched by the attacker.

### Common mistakes
- Powering off many machines at once without recording which were affected. You lose evidence and cannot tell the order of events.
- Disabling only the victim's account when the attacker holds several.
- Reconnecting a machine "to check it" before it has been cleared.

### Key terms
- **Containment**: limiting the spread and impact of an incident.
- **Network isolation**: cutting a host's network access while keeping it powered on.
- **Out-of-band communication**: using a channel the attacker does not control.
- **Blast radius**: everything an attacker or malware can reach from one foothold.

## Lesson 3: Deciding who to tell and when

A ransomware incident is a business crisis as well as a technical one. Decisions are made by people with authority, and the analyst's job is to give them clear facts.

### Key ideas
- An **incident commander** runs the response, with technical, legal, communications and management contacts already defined in the incident response plan (module 66). Decisions about shutting down systems, contacting regulators and law enforcement, and any ransom discussion belong to management and legal advisers, not to the analyst.
- Tell people in layers: the response team first, then senior management, then affected staff, then customers or partners if their data or service is affected.
- Legal duties depend on location and data. Under the EU and UK GDPR, a controller must report a personal data breach to the supervisory authority within 72 hours of becoming aware of it, unless it is unlikely to result in risk to people. Other laws, sector rules and contracts have their own deadlines. Cyber insurers usually need prompt notice too, and may have approved incident response firms.
- Report to law enforcement and national cyber agencies, for example the FBI or CISA in the US and the NCSC in the UK. They can give help, decryptor information and threat intelligence.
- Agencies advise against paying. Payment does not guarantee you get your data back, may encourage more attacks, and can break sanctions rules if the group is on a sanctions list. If management considers paying, it is a legal and business decision made with advisers and law enforcement, never an analyst's.
- Messages must be accurate. Say what is known, what is not yet known, and when you will update.

### In practice
- Keep a short facts sheet that is updated every 30 to 60 minutes: time of detection, systems affected, what has been contained, what data may be involved, and what is not known yet.
- Write holding statements for staff in plain words ("We are dealing with an IT incident; do not switch devices back on; use the phone for urgent matters").
- Record the time you became aware of the incident. Notification deadlines run from that point.

### Common mistakes
- Saying "no data was taken" before the facts are known.
- Using the compromised email system to coordinate the response.
- Staff talking to the attacker, the press or social media without approval.
- Making a ransom decision under pressure with no legal advice.

### Key terms
- **Incident commander**: the person who leads and coordinates the response.
- **Personal data breach**: a security incident that affects personal data.
- **Holding statement**: a short approved message used until more facts are known.
- **Regulator**: an authority that enforces a law or standard.

## Lesson 4: Recovery from backups

Recovery is a rebuild in a safe order, not a restore of everything at once. Backups are only useful if they are intact and the attacker is gone.

In the diagram, a clean backup is restored into an isolated network in priority order: identity, then the core application, then file shares, and staff reconnect last.

{{visual:restore-priority-order}}

The second diagram shows why the immutable copy matters: the attack reaches the shares but not the locked copy, and the data comes back to a clean server after a hash check.

{{visual:ransomware-spread-restore}}

### Key ideas
- Before restoring, make sure the attacker no longer has access. Restoring into an environment where they still hold credentials just gets you encrypted again. Eradication steps from module 67 come first: reset credentials, remove persistence, and close the entry point.
- Check the backups first. Many attackers target backups. A good backup is **offline, offsite or immutable** (it cannot be changed or deleted for a set period). The 3-2-1 rule from module 65 gives three copies, on two kinds of media, with one offsite.
- Choose a restore point from before the attacker was present. If they were in the network for two weeks, last night's backup may already hold their tools. Your investigation (module 69) tells you the earliest date.
- Prefer **rebuilding** affected servers from a known good image and restoring only data, rather than trying to clean an infected operating system.
- Restore in business priority order, from your recovery plan: identity systems and networking first, then critical applications, then file shares and desktops. Test restores in an isolated network and scan restored data before reconnecting.
- Check whether a free decryptor exists. The No More Ransom project (nomoreransom.org) lists tools for some families, and ID Ransomware helps identify the family from a sample and ransom note.

### In practice
- A restore checklist for each system:
  1. Rebuild from a clean image on a clean network segment.
  2. Apply patches and security configuration.
  3. Restore data from a verified backup point.
  4. Scan the restored data with up-to-date antimalware.
  5. Reset all passwords and keys that touched the system.
  6. Reconnect with extra monitoring and confirm with the business owner.
- Confirm the backup's integrity by comparing it against its recorded hash or running a test restore of a sample file.

```bash
# Verify a restored archive against the checksum recorded at backup time
sha256sum -c backup-2026-12-10.tar.gz.sha256
```

- Measure against your **recovery time objective (RTO)** and **recovery point objective (RPO)** from module 65, and tell management honestly if you will miss them.

### Common mistakes
- Restoring before eradication is finished.
- Trusting backups never tested. Many organisations learn during an incident that restores fail or take days.
- Restoring a domain controller from a compromised point without a plan for identity recovery.
- Declaring recovery complete without monitoring for the attacker's return.

### Key terms
- **Immutable backup**: a copy that cannot be altered or deleted for a set period.
- **RTO**: how long a system may be down.
- **RPO**: how much data loss, measured in time, is acceptable.
- **Clean rebuild**: reinstalling from a trusted image instead of cleaning an infected system.

## Lesson 5: Review and prevention

After the incident, you learn why it happened and make it harder to happen again. The review is blameless: it asks what failed, not who to blame.

### Key ideas
- Hold a **lessons learned** meeting within a few weeks of closing the incident, as in module 66. Build a timeline from your log: first access, detection, containment, communication and recovery. Look for the gaps between them.
- Identify the **root cause**: how did the attacker get in and why did the controls not stop them? Typical answers are an unpatched internet-facing system, no multi-factor authentication on remote access, a phishing email that was not filtered, or an over-privileged account.
- Turn findings into owned actions with dates. A report no one acts on changes nothing.
- The prevention controls that most reduce ransomware risk are covered across this path: patching internet-facing systems quickly (module 47), multi-factor authentication (module 6), least privilege and privileged access management (module 57), network segmentation (module 22), email filtering and phishing training, endpoint detection and response, application control, and tested offline or immutable backups (module 65).
- Practise. A **tabletop exercise** that walks the team through a ransomware scenario shows gaps in the plan before a real attacker does.
- Official guides worth reading are the CISA and partner **#StopRansomware Guide** and NIST SP 800-61 on incident handling.

### In practice
- Update your detection: add alerts for mass file renames, shadow copy deletion, and security tool tampering that you found during the incident.
- Share indicators (hashes, addresses, domains) with your SOC tooling and, if appropriate, a sharing group.
- Write a one-page summary for management: what happened, impact, cost, what has changed, and what is still open.

### Common mistakes
- Closing the ticket when systems are back, without a review.
- Fixing only the symptom, such as the one infected machine, and not the entry point.
- Leaving recommendations without an owner or a date.
- Never testing the plan until the next real incident.

### Key terms
- **Root cause**: the underlying reason the incident was possible.
- **Lessons learned**: a structured review after an incident.
- **Tabletop exercise**: a discussion-based rehearsal of an incident.
- **Blameless review**: a review focused on process and systems, not individuals.
