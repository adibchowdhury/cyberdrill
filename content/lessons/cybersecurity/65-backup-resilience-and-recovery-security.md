# Module 65: Backup, Resilience and Recovery Security

Prevention and detection will sometimes fail. When they do, a clean, tested backup decides whether an incident is a bad day or the end of the business. Attackers know this: ransomware operators look for backups first and try to destroy or encrypt them before they reveal themselves. This module is for defenders: what backups are for, the 3-2-1 rule and immutable storage, how to turn business needs into recovery targets, how to protect the backup system itself, and how to prove a restore works. Examples use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and only systems you are authorised to manage.

## Lesson 1: Why backups are the last line of defence

A backup is a copy of data you can restore after something has gone wrong. A backup that cannot be restored is not a backup.

### Key ideas
- Backups protect **availability**, one part of the CIA triad (module 1). They cover accidental deletion, hardware failure, software bugs, disasters, and attacks such as ransomware (module 13).
- Ransomware operators often spend days inside a network before encrypting anything. During that time they look for backup servers, backup agents and stored backup credentials (MITRE ATT&CK technique T1490, Inhibit System Recovery, also covers deleting shadow copies and recovery options).
- **Replication is not backup.** A synchronised copy or a file share replicates deletions and encryption within minutes. A backup keeps older **versions** you can go back to.
- A backup is only useful if it is **complete** (it covers the data and the systems the business needs), **recent**, **uncorrupted**, and **reachable by you but not by the attacker**.
- Backups hold a copy of everything, so they are also a **confidentiality** target. They need the same protection as the live data (module 60).

### In practice
- List what the business cannot run without: databases, file shares, identity servers, configuration of network and security devices, and the backup system's own configuration.
- For each item, write down where it is backed up, how often, and who can delete or change that backup.
- Check that a backup job's "success" status means data was written, not just that the job started.

### Common mistakes
- Treating file sync, RAID or a replicated disk as a backup.
- Backing up user documents but not the servers, identity system or configuration needed to rebuild.
- Assuming "the job says green" means the data is recoverable.

### Key terms
- **Backup**: a separate, versioned copy of data that can be restored.
- **Replication**: copying changes to another location as they happen, including bad changes.
- **Version**: a point-in-time copy kept so you can go back before damage occurred.
- **Inhibit System Recovery**: the ATT&CK technique for attackers who delete backups or recovery features.

## Lesson 2: The 3-2-1 rule and immutable backups

A simple rule makes it unlikely that one event destroys every copy.

In the diagram, ransomware encrypts the file shares and tries to delete the backups, but the offsite immutable copy refuses, so the restore comes back clean.

{{visual:ransomware-immutable-backup}}

### Key ideas
- The **3-2-1 rule**: keep **3** copies of your data (the live data and two backups), on **2** different types of storage, with **1** copy **offsite** (another site or a cloud provider). A common extension, **3-2-1-1-0**, adds one copy that is **offline or immutable** and **zero** errors when the backups are verified.
- An **immutable** backup cannot be changed or deleted until a retention period ends, even by an administrator. This is what stops an attacker who has stolen admin credentials.
- Ways to get immutability: object storage with **object lock** (for example Amazon S3 Object Lock in compliance mode, or Azure immutable blob storage), a vendor "hardened repository", or **offline** media such as tape that is disconnected after the job. Tools like `chattr +i` on Linux help against accidents, but root can remove the flag, so they are not true immutability.
- An **air gap** means the copy has no network path to the production network at the moment an attacker is working. Immutable storage over a network is not air-gapped, but it can still be safe if deletion is blocked.
- **Retention** is a trade-off: keep enough history to go back before an attacker arrived (they may have been present for weeks), but not so long that old data creates legal or storage burdens.

### In practice
- Draw the backup paths and mark which copy is offsite and which is immutable.
- Confirm an object-lock bucket is configured as intended (read-only check, on an account you are authorised to use):

```bash
aws s3api get-object-lock-configuration --bucket example-backups
```

- Keep the retention period longer than the time an attacker might stay hidden, and agree it with the business.

### Common mistakes
- Keeping all copies on the same network, domain or storage array.
- Using "governance" or soft-delete settings that an administrator can switch off, and calling it immutable.
- Setting retention to a few days, so every version is already encrypted by the time the attack is noticed.

### Key terms
- **3-2-1 rule**: three copies, two media types, one offsite.
- **Immutable backup**: a copy that cannot be altered or deleted during its retention period.
- **Air gap**: no network connection between a copy and production systems.
- **Retention**: how long backup versions are kept.

## Lesson 3: RTO, RPO and what the business needs

How you back up depends on how much the business can lose and how long it can wait. Those are business decisions that security helps make concrete.

### Key ideas
- **Recovery point objective (RPO)**: the most data, measured in time, the business can afford to lose. An RPO of 4 hours means backups must happen at least every 4 hours.
- **Recovery time objective (RTO)**: the longest the business can be without a system. An RTO of 8 hours means the restore must be finished within 8 hours of the failure.
- A **business impact analysis (BIA)** (module 75) ranks systems by how costly an outage is, so the tightest targets go to the most critical systems.
- Targets drive design and cost. Short RPO means frequent backups or replication. Short RTO means fast restore media, spare capacity and a practised process. Restoring many terabytes over a slow link can take days.
- Order matters: identity and DNS usually come back first, then the systems that depend on them. Write down the **restore order**.
- Targets must be realistic. If nobody has measured a restore, the stated RTO is a hope.

### In practice
- Ask system owners two questions: "How much recent work could you redo?" (RPO) and "How long could you operate without it?" (RTO).
- Put the answers in a table and compare them with what the backup schedule and restore tests actually deliver:

| System | RPO | RTO | Backup frequency | Measured restore |
|---|---|---|---|---|
| Finance database | 1 hour | 4 hours | Hourly | 6 hours |
| File server | 24 hours | 2 days | Daily | 9 hours |

- The finance database above does not meet its RTO. Raise it with the owner as a gap to fix or a risk to accept (module 78).

### Common mistakes
- Setting every system to the strictest target, which is unaffordable, or setting none.
- Confusing RPO (data loss) with RTO (downtime).
- Counting only restore transfer time and forgetting rebuild, validation and approvals.

### Key terms
- **RPO**: the maximum acceptable data loss, expressed as time.
- **RTO**: the maximum acceptable downtime.
- **BIA**: an analysis of how an outage affects the business.
- **Restore order**: the sequence in which systems are brought back.

## Lesson 4: Protecting backup systems and credentials

If the backup system is easy to reach, it is the attacker's first target. Treat it like a domain controller: a high-value system with its own rules.

### Key ideas
- **Separate identity.** Do not join the backup servers to the main domain, or if you must, do not let domain admins manage them. A compromised domain admin should not be able to delete backups (module 57).
- Use **unique, strong credentials** stored in a password manager or vault, and **MFA** for the backup console. Never reuse the service account password used elsewhere.
- **Least privilege for the backup account.** The account that writes backups should be able to add data but not delete old versions. Where a restore tool needs delete rights, keep them on a different, tightly controlled account.
- **Segment** the backup network (module 22). Allow only the traffic backups need, and block inbound remote administration from ordinary workstations.
- **Harden and patch** the backup software and its host. Backup products have been targeted by attackers using known vulnerabilities (module 49).
- **Encrypt** backups in transit and at rest, and protect the keys separately from the data (module 60). Keep a copy of the keys somewhere that does not depend on the systems being restored.
- **Monitor** the backup system (module 30): failed jobs, jobs that suddenly shrink, retention changes, new admin accounts and deletion requests should all raise alerts.

### In practice
- Review who can log in to the backup console and who can delete a backup, and remove anyone who does not need it.
- Alert on changes that weaken protection, such as a retention period reduced or a repository removed.
- Keep the recovery documents, contact lists and credentials needed to start a restore in a place that is available when the network is down (module 66).

### Common mistakes
- Putting the backup server in the same domain, VLAN and admin group as everything else.
- Storing backup encryption keys only on the server that is being restored.
- Ignoring backup-system alerts as noise, so a mass deletion goes unnoticed.

### Key terms
- **Least privilege**: giving an account only the rights its job needs.
- **Service account**: an account used by software, not a person.
- **Separate trust domain**: administration of the backup system kept apart from production identities.
- **Key escrow**: keeping a protected copy of encryption keys for recovery.

## Lesson 5: Testing restores

You only know a backup works when you have restored from it. Testing turns assumptions into evidence.

### Key ideas
- Backups fail quietly: a job that skips locked files, a database copied in an inconsistent state, a missing encryption key, a retention rule that expired the data, or media that has degraded.
- A **restore test** takes real backup data and recovers it to a separate, isolated place, then **checks** the result: the system starts, the data opens, and the numbers look right.
- Test at several levels: **single files** (often, easy), **a whole server** (regularly), and a **full recovery exercise** of a critical service (at least yearly, as part of business continuity, module 75).
- Measure the **actual time** and compare it with the RTO, and check the age of the data against the RPO.
- Test the **hard case**: the primary site is gone, the domain is down, and the people who know the process are unavailable. A tabletop exercise (module 77) helps rehearse this.
- Before you restore after a ransomware attack, make sure the backup is **clean** and the intruder's access is removed, or the same attack will happen again (module 73).
- Record every test: date, what was restored, who did it, how long it took, and what failed.

### In practice
- With a tool such as restic, list the snapshots, check the repository's integrity, then restore a sample into an isolated folder and compare it with the source:

```bash
restic -r /srv/example-backups snapshots
restic -r /srv/example-backups check
restic -r /srv/example-backups restore latest --target /tmp/restore-test --include /etc/example-app
diff -r /etc/example-app /tmp/restore-test/etc/example-app
```

- Restore into an isolated network so a recovered system carrying malware cannot contact production.
- Write down fixes after each test, such as missing documentation or a too-slow link, and track them to completion.

### Common mistakes
- Never testing, or testing only a single easy file.
- Restoring a test onto production systems, or restoring the same infected system back onto the network.
- Not recording results, so nobody can show the auditor or the board that recovery works.

### Key terms
- **Restore test**: recovering backup data to check it is complete and usable.
- **Integrity check**: verifying that stored backup data has not been corrupted.
- **Recovery exercise**: a planned rehearsal of restoring a service.
- **Isolated restore**: recovery into a network with no path to production.
