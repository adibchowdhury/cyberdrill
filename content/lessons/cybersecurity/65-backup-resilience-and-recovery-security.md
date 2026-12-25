# Module 65: Backup, Resilience and Recovery Security

Prevention and detection will sometimes fail. When they do, a clean, tested backup decides whether an incident is a bad day or the end of the business. Attackers know this: ransomware operators look for backups first and try to destroy or encrypt them before they reveal themselves. This module is for defenders: what backups are for, the 3-2-1 rule and immutable storage, how to turn business needs into recovery targets, how to protect the backup system itself, and how to prove a restore works. Examples use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and only systems you are authorised to manage.

## Lesson 1: Why backups are the last line of defence

Every security control you have met so far tries to stop or spot an attack. Backups are different: they assume the attack has already worked and ask what you can still get back. By the end of this lesson you should be able to say what a backup must do to be worth having, why a copy is not automatically a backup, and why attackers go after backups before anything else.

The running example for this module is Redwood Dental Group, an invented company with six clinics. Its patient records live in a database on a server called `db01`, its documents sit on a file server called `fs01`, and a backup server called `bak01` at 192.0.2.50 copies both every night. Redwood is small enough that nobody is watching the network around the clock, which makes it a realistic target.

### What a backup is for

Data is lost in many ways, and most of them are not attacks. A staff member deletes a folder by mistake. A disk fails. A software update corrupts a database. A burst pipe floods the server room. Ransomware, the attack in which criminals encrypt your files and demand payment for the key, is only the most dramatic cause. In every case the question is the same: can you put the data back the way it was, and how recently?

In security terms, backups protect **availability**, the part of the CIA triad (confidentiality, integrity, availability) from module 1 that says authorised people can use systems and data when they need them. Most security controls protect confidentiality or integrity. Backups are the main control for availability once something has gone wrong.

### Why a copy is not always a backup

Suppose Redwood keeps a second copy of the file server on another disk that is kept in step with the first. That is **replication**: every change made to the original is copied across within seconds or minutes. Replication is excellent for keeping a service running when one disk dies, but it copies mistakes just as faithfully. If someone deletes a folder, the copy deletes it too. If ransomware encrypts every file on `fs01`, the replica receives the encrypted files and the good ones are gone from both places.

A **backup** is a separate copy that keeps **versions**: Monday's data, Tuesday's data, last week's data. Versions are the point. When something goes wrong you can go back to a moment before the damage. A synchronised cloud folder, a RAID array (several disks that share the work so one can fail safely) and a mirrored server can all be useful, but none of them is a backup unless they let you step back in time.

### How attackers treat backups

Modern ransomware operators rarely encrypt on the first day. After getting in, often with a stolen password, they spend days or weeks exploring. They map the network, find the domain administrator accounts, and look specifically for the backup server, its console, the agents installed on each machine and the account credentials stored in them. Only when they can reach the backups do they start encrypting, and by then they usually delete or encrypt the backups first so that paying becomes the victim's only option.

MITRE ATT&CK, the public catalogue of attacker behaviour, describes this as technique T1490, Inhibit System Recovery, in its Impact tactic. The behaviours it lists include deleting Windows volume shadow copies (the snapshots Windows keeps for "previous versions") with tools such as `vssadmin` and `diskshadow`, deleting the Windows backup catalog with `wbadmin`, switching off boot recovery with `bcdedit`, deleting virtual machine snapshots on VMware ESXi hosts, and deleting cloud backups, snapshots and earlier object versions. When your detection tools see commands like these on a server, treat them as a strong sign that encryption is minutes away.

For Redwood, this means `bak01` is not a convenience. It is the one system that decides whether the clinics reopen on Tuesday or whether the owner is negotiating with criminals.

### What a useful backup must have

A backup earns its place only if it passes four tests. It must be **complete**: it covers the database, the file shares, the identity system and the configuration of firewalls and switches needed to rebuild, and also the backup system's own settings. It must be **recent** enough for the business, which is the subject of lesson 3. It must be **uncorrupted**, so that what you restore is what you saved. And it must be **reachable by you but not by the attacker**, which is the subject of lessons 2 and 4.

The fourth test is the one most often failed. A backup server that is joined to the same Windows domain as everything else, reachable from every workstation and managed with the same administrator account, is reachable by anyone who steals that account.

Backups also hold a copy of everything, including patient records, so they are a **confidentiality** target as well. An attacker who cannot encrypt your backups may still steal them. They need the same protection as the live data, and module 60 covered how to encrypt it.

### In practice

Start with an inventory. List what the business cannot run without and check each item against the backup system.

- Redwood's list: the `db01` database, the `fs01` shares, the two domain controllers, the firewall configuration, and the `bak01` configuration itself.
- For each item, write where it is backed up, how often, and **who can delete or change that backup**. That last column is the one that exposes weaknesses.
- Check what "success" means. A backup job that reports green may only mean the job started. Open a job report and confirm that it shows bytes written and files processed, and look for warnings such as "files skipped, in use".

### Common mistakes

- Treating file sync, RAID or a replicated disk as a backup.
- Backing up user documents but not the servers, identity system or configuration needed to rebuild.
- Assuming "the job says green" means the data is recoverable.

### Key ideas
- Backups protect availability: they are how you recover from deletion, failure, disaster and attacks such as ransomware.
- Replication copies mistakes and encryption within minutes. A backup keeps older versions you can go back to.
- Ransomware operators look for backups first and delete or encrypt them (ATT&CK T1490, Inhibit System Recovery).
- A useful backup is complete, recent, uncorrupted and reachable by you but not by the attacker.
- Backups hold all your data, so they are also a confidentiality target.

### Key terms
- **Backup**: a separate, versioned copy of data that can be restored.
- **Replication**: copying changes to another location as they happen, including bad changes.
- **Version**: a point-in-time copy kept so you can go back before damage occurred.
- **Inhibit System Recovery**: the ATT&CK technique for attackers who delete backups or recovery features.

## Lesson 2: The 3-2-1 rule and immutable backups

Lesson 1 said a backup must be unreachable by the attacker. This lesson shows how to design for that. You will learn a simple rule for how many copies to keep and where, and a technique called immutability that stops even a stolen administrator account from deleting a backup. By the end you should be able to look at a backup design and say which single event could destroy every copy.

### Why one copy in one place is not enough

Redwood's first design is common. `bak01` writes each night's backup to a disk shelf in the same server room, using a service account that is a domain administrator. Count the single events that destroy everything. A fire or flood in the room takes the servers and the backups together. A stolen domain administrator password lets an attacker delete the backups from `bak01`. A fault in the disk shelf corrupts the backups and nobody notices until a restore is needed.

Good backup design is the habit of asking "what one thing takes out both the data and its copy?" and then separating them until the answer is "nothing realistic".

### The 3-2-1 rule

The **3-2-1 rule** is the standard shorthand for that separation. Keep **three** copies of your data: the live data plus two backups. Keep them on **two** different kinds of storage, such as disk in the data centre and tape or cloud object storage, so one type of failure cannot hit both. Keep **one** copy **offsite**, in another building or with a cloud provider, so a local disaster cannot reach it.

A common extension, popularised by backup vendors rather than set by a standards body, is **3-2-1-1-0**. The extra 1 is one copy that is **offline or immutable**, and the 0 means zero errors when you verify the backups by reading them back. This extension exists because of ransomware: the classic rule covers fire and hardware failure, but an attacker with administrator rights can delete every online copy.

For Redwood, a fitting design is: live data on `db01` and `fs01`, a nightly backup on `bak01` for fast restores, and a second copy sent each night to cloud object storage with immutability switched on. That is three copies, two kinds of storage, one offsite, and one that cannot be deleted.

### What immutable means

An **immutable** backup cannot be changed or deleted until its retention period ends. No password, including the administrator's, can shorten that period. This is sometimes called **WORM** storage, for write once, read many: you can add data and read it back, but not edit or remove it during the lock.

There are several ways to get immutability, and they are not equally strong. Amazon S3 Object Lock works only on buckets with versioning turned on and has two modes. In **governance mode**, most users cannot delete or change a locked version, but a user who holds the `s3:BypassGovernanceRetention` permission can, if they ask explicitly. In **compliance mode**, no user, including the account's root user, can overwrite or delete a locked version or shorten its retention period, so an attacker who steals root credentials still cannot remove it. AWS documents that the only way to delete compliance-locked data early is to delete the whole AWS account. Azure Blob Storage has similar **immutable storage**: a time-based retention policy starts unlocked so you can test it, and once you **lock** the policy its retention period can be extended but not shortened. Microsoft recommends locking it soon after testing, because only a locked policy gives the compliant, write-and-delete-protected state.

Hardened repositories from backup vendors, which run on Linux and refuse deletion until a timer expires, give the same effect on your own premises. **Tape** that is ejected and stored away gives it too, because a tape on a shelf cannot be reached over a network.

The weakest option is a file flag. On Linux, `chattr +i` makes a file immutable, which protects against accidents, but anyone with root can clear the flag with `chattr -i`. An attacker who has root is exactly the case you are defending against, so do not count it as immutability.

### Air gaps and their cost

An **air gap** means a copy has no network path to the production network while an attacker could be working. Tape in a safe is air-gapped. Immutable cloud storage is not, because it is reachable over the internet, but it is still safe if deletion is blocked, which is the property that matters. Air gaps have a cost in speed and effort: tape must be moved and loaded, and restores from it are slower. Many organisations use both, with fast online backups for everyday mistakes and an immutable or offline copy for the worst day.

### Retention: how far back to keep

**Retention** is how long you keep backup versions. Too short and it fails you in the way that matters most. Attackers are often inside for weeks before encrypting, so if you keep only seven daily backups and the intruder arrived ten days ago, you may have no version that predates them, and every version you do have contains the attacker's changes. Keep enough history to go back before the attacker arrived, plus a margin. Keeping data forever is also not free: it costs money and may create legal obligations, such as having to produce old patient records. Agree retention with the business and legal owners.

### In practice

The diagram shows the situation the design is built for: ransomware encrypts the file shares and tries to delete the backups, but the offsite immutable copy refuses the delete, so the restore comes back clean. Follow which copies the attacker can reach and which they cannot.

{{visual:ransomware-immutable-backup}}

To confirm a bucket really has a lock configured, on an account you are authorised to use, run this read-only check:

```bash
aws s3api get-object-lock-configuration --bucket example-backups
```

In the output, look for `ObjectLockEnabled` set to `Enabled`, and under the default retention rule check that `Mode` is `COMPLIANCE` (or `GOVERNANCE` if that is the choice you made on purpose) and that the period is long enough. If the command returns an error saying no configuration exists, the bucket is not locked at all.

### Common mistakes

- Keeping all copies on the same network, domain or storage array.
- Using "governance" or soft-delete settings that an administrator can switch off, and calling it immutable.
- Setting retention to a few days, so every version is already encrypted by the time the attack is noticed.

### Key ideas
- 3-2-1 means three copies, on two kinds of storage, with one offsite. 3-2-1-1-0 adds one offline or immutable copy and zero verification errors.
- An immutable backup cannot be altered or deleted until its retention period ends, even by an administrator.
- S3 Object Lock compliance mode and a locked Azure retention policy give true immutability. Governance mode and flags such as `chattr +i` can be undone by a privileged user.
- An air gap removes the network path. Immutable storage keeps the path but blocks deletion.
- Retention must reach back before the attacker arrived, and be agreed with the business.

### Key terms
- **3-2-1 rule**: three copies, two media types, one offsite.
- **Immutable backup**: a copy that cannot be altered or deleted during its retention period.
- **Air gap**: no network connection between a copy and production systems.
- **Retention**: how long backup versions are kept.

## Lesson 3: RTO, RPO and what the business needs

Knowing how to copy data safely is half of the job. The other half is deciding how often to copy it and how fast you must be able to restore it, and those answers come from the business, not from the backup tool. This lesson teaches the two numbers that capture them, shows how to gather them, and explains how to check that your backup design delivers them.

### Two questions about time

Imagine `db01` is destroyed at 15:00 on a Wednesday and the most recent backup was taken at 02:00 that morning. When you restore it, everything entered between 02:00 and 15:00 is gone, and the clinics must re-enter thirteen hours of appointments and treatment notes from paper. That is the first question: how much recent data can the business afford to lose?

The second question is about waiting. Suppose the restore takes nine hours. For those nine hours no clinic can open its patient records. How long can the business tolerate that?

These two questions have standard names, and you will see them in every recovery plan.

### RPO and RTO

The **recovery point objective (RPO)** is the maximum amount of data, measured as time, that the business accepts losing. An RPO of four hours means the most recent usable copy must never be older than four hours, so backups or replication must run at least that often. The word "point" refers to the point in time you recover to.

The **recovery time objective (RTO)** is the maximum time a system may be unavailable after a failure. An RTO of eight hours means service must be restored within eight hours of the failure. "Time" here is the length of the outage.

People often swap the two. A simple way to keep them apart: RPO looks backwards at data lost, RTO looks forwards at downtime. A system can have a very short RPO and a long RTO, such as a ledger that must lose nothing but can be offline for a day, or the reverse, such as a public website that can lose a few hours of comments but must be back in minutes.

A related figure, the **maximum tolerable downtime**, is the point at which an outage threatens the business itself. The RTO must be shorter than it, with room to spare. NIST SP 800-34, its guide to contingency planning, uses these terms.

### Getting the numbers from the business

Security staff do not choose RPO and RTO alone. System owners know what an outage costs, and a **business impact analysis (BIA)**, which module 75 covers in full, is the structured way to collect that. In practice you ask two plain questions of each owner: "If we restored to this morning's data, how much work would you need to redo?" and "How long could you operate without this system, and what would you do meanwhile?"

Expect first answers to be "nothing" and "no time". Push back with the cost, because targets drive design and money. A short RPO means backups every few minutes or continuous replication. A short RTO means fast restore media, spare hardware or cloud capacity, and a practised procedure. Setting everything to the strictest value is unaffordable, and setting nothing leaves you to discover the targets during the incident.

### Matching targets to the design

Once you have targets, compare them with what the backup schedule and restore tests actually deliver. For Redwood:

| System | RPO | RTO | Backup frequency | Measured restore |
| --- | --- | --- | --- | --- |
| Patient database (`db01`) | 1 hour | 4 hours | Hourly | 6 hours |
| File server (`fs01`) | 24 hours | 2 days | Daily | 9 hours |

The file server meets its targets with room to spare. The patient database does not: hourly backups meet the RPO, but the measured restore takes six hours against a four-hour RTO. That gap has several possible fixes, such as faster restore storage, restoring only recent data first, or a standby copy of the database. Or the owner may decide to accept the risk in writing with a revised RTO (module 78 covers risk acceptance). What is not acceptable is leaving the gap unrecorded.

Notice that the measured restore time is the number that counts. A vendor's data sheet saying "restores at 1 TB per hour" is a hope until someone has timed a restore in your environment.

### Restore order

Systems depend on each other, so recovery has an order. Redwood's database server cannot be used until the domain controllers are up to authenticate staff, and nothing resolves names until DNS (the service that turns names into addresses) is running. Identity and DNS usually come first, then the systems that depend on them, then the applications users see. Write down this **restore order** in advance with the people who will do it. Working it out during an outage, while the owner is asking every ten minutes when the database will be back, is a poor time.

### What the RTO really includes

A common error is to count only the transfer. Real recovery time includes declaring the incident and getting approval, finding the right backup, building or preparing the target system, copying the data across, starting services, checking that the data is intact, and letting users back in. If the attack was ransomware, add the time to confirm the intruder is gone (lesson 5). Measure the whole chain, from the moment of failure to the moment staff are working, because that is the downtime the business actually experiences and the number the RTO is judged against.

### In practice

Build a table like the one above for your top ten systems and review it with each owner every year, or whenever a system changes. Mark each row green when a timed restore met both targets and red when it did not. The reds become the work list.

### Common mistakes

- Setting every system to the strictest target, which is unaffordable, or setting none.
- Confusing RPO (data loss) with RTO (downtime).
- Counting only restore transfer time and forgetting rebuild, validation and approvals.

### Key ideas
- RPO is the most data, measured in time, the business can lose. It sets how often you back up.
- RTO is the longest outage the business can accept. It sets how fast you must be able to restore.
- The business impact analysis ranks systems so the tightest targets go to the most critical ones.
- Compare the targets with measured restore times, and record every gap as a fix or an accepted risk.
- Write down the restore order in advance: identity and DNS first, then the systems that depend on them.

### Key terms
- **RPO**: the maximum acceptable data loss, expressed as time.
- **RTO**: the maximum acceptable downtime.
- **BIA**: an analysis of how an outage affects the business.
- **Restore order**: the sequence in which systems are brought back.

## Lesson 4: Protecting backup systems and credentials

Lessons 2 and 3 covered where copies live and how fast you can get them back. This lesson covers the system that makes the copies. The backup server, its console and its stored credentials can reach nearly everything, which is why attackers target them. By the end you should be able to review a backup environment and name the changes that would stop a compromised administrator from destroying it.

### Why the backup system is a prize

To back up a machine, the backup software needs to read all of its data, often with high privileges. That means the backup server holds, or can use, credentials for the database, the file servers and the hypervisors that run virtual machines. It also holds a full copy of the organisation's data. Gaining control of it gives an attacker both a way to steal everything and a way to delete the only recovery path. Some backup products have had serious vulnerabilities that criminals exploited in real ransomware intrusions, so it is also software that needs prompt patching.

Redwood's `bak01` is joined to the company's Windows domain, can be reached from every workstation, and its service account is a member of Domain Admins. One phished password on the right account gives an intruder control of every backup in a few clicks.

### Separate the identity

The first fix is to break the link between the production identity system and the backup system. If `bak01` is joined to the domain, then anyone who controls the domain, including an attacker with a stolen domain administrator password, can usually log into it. Prefer a **separate trust domain**: either do not join the backup servers to the production domain, or join them to a small separate one. Administration of `bak01` should use accounts that exist only for backup work, protected with multi-factor authentication (MFA), and domain administrators should not be able to manage it. Module 57, on privileged access management, shows how to build and watch such accounts.

### Least privilege for the backup account

The account that writes backups should be able to add data but not delete old versions. This is least privilege: giving an account only the rights its job needs. In practice, split roles. One account, used by the job, writes new backup data. A different account, held by a small number of people, can change retention or delete, ideally needing a second person to approve the action. With immutable storage the delete right is meaningless until the lock expires, which is why immutability and least privilege work well together.

Treat the **service accounts** the software uses to log into other machines with the same care. A service account is an account used by software rather than a person, and these are often given broad rights and a password that never changes. Give each its own strong, unique password stored in a vault or password manager, and never reuse a password used elsewhere.

### Segment, harden and patch

Place the backup servers on their own network segment, as module 22 described for segmenting networks. A firewall rule set should allow only the traffic backups require, for example the backup agent port from `bak01` at 192.0.2.50 to each server, and block remote administration such as RDP or SSH to `bak01` from ordinary workstations. Administrators should reach it only from a dedicated management host.

Harden the backup server like any important server (module 49 covered vulnerability management): remove software it does not need, keep the operating system and the backup product patched, and disable unused features. Check the vendor's security advisories regularly, because a vulnerable backup console that is reachable from the network is an attractive way in.

### Encrypt backups and guard the keys

Encrypt backup data in transit and at rest, using the practices from module 60. Encryption protects against theft of the backup media or cloud storage. But encryption creates a new dependency: if you lose the key, the backup is unreadable, and if the key is only stored on the server you are trying to restore, you have locked yourself out. Keep a protected copy of the keys, a practice called **key escrow**, in a place that does not depend on the systems being recovered, such as a sealed envelope in a safe or a vault held by a different team.

### Watch the backup system itself

An attacker preparing to destroy backups leaves traces, and few organisations look for them. Alert on events that weaken protection: a retention period shortened, a backup repository removed, a new administrator account created, an unusual burst of delete requests, backup jobs that suddenly stop or shrink sharply, or a login to the console from an unfamiliar address. Module 30 covers building alerts like these. A job that suddenly backs up one tenth of its normal size may mean the data is already being encrypted or removed.

### In practice

Review `bak01` as an auditor would. Ask who can log in to the console and who can delete a backup, then remove anyone who does not need it. Confirm that the account that writes backups cannot delete. Check that retention or repository changes raise an alert. Finally, check that the documents someone needs to begin a restore (contact lists, the restore order, the credentials and keys) are kept somewhere reachable when the network is down, such as an offline copy in a safe. Module 66 returns to this when it covers recovery planning.

### Common mistakes

- Putting the backup server in the same domain, VLAN and admin group as everything else.
- Storing backup encryption keys only on the server that is being restored.
- Ignoring backup-system alerts as noise, so a mass deletion goes unnoticed.

### Key ideas
- The backup system holds credentials and all your data, so protect it like a domain controller.
- Keep its identity separate from production, with MFA and no domain administrator access.
- The account that writes backups should not be able to delete them.
- Segment, harden and patch the backup servers, and encrypt the data.
- Escrow the keys somewhere that does not depend on the system being restored, and alert on changes that weaken protection.

### Key terms
- **Least privilege**: giving an account only the rights its job needs.
- **Service account**: an account used by software, not a person.
- **Separate trust domain**: administration of the backup system kept apart from production identities.
- **Key escrow**: keeping a protected copy of encryption keys for recovery.

## Lesson 5: Testing restores

Everything so far is design. You only know the design works when you restore from it. This lesson explains why backups fail without anyone noticing, how to run restore tests at the right depth, and how to restore safely after ransomware. By the end you should be able to plan a test, run one with real commands, and record evidence that recovery works.

### Why backups fail quietly

Backup software is built to report success, and it can do so while writing something unusable. A database may be copied while it is changing, so the copy is internally inconsistent and will not start. Files that were open or locked may be skipped with only a warning. The job may be backing up a share that was renamed last month. The encryption key may be missing. A retention rule may have expired the data you need. Disks and tapes can degrade. Each of these looks like a normal green job until the day you try to restore.

The remedy is a **restore test**: take real backup data, recover it into a separate, isolated place, and check the result. "Check" means more than "files appeared". The system should start, the database should open, a person who knows the data should recognise it, and the record counts should look right.

### Test at three depths

Different tests answer different questions, so run all three on different schedules. A **single-file or single-item restore** is quick and easy, and should happen often, even weekly, because it confirms the everyday path. A **whole-system restore** brings back an entire server into a test environment. It proves the backup contains everything needed to rebuild, and should happen on a rotation so that every important system is tested at least once a year. A **full recovery exercise** rehearses bringing a critical service back from nothing, using the real documentation, the real order and the real people, and at least once a year. It forms part of business continuity planning (module 75).

Each test should also measure two things. Time the whole restore and compare it with the RTO. Check the age of the data you recovered against the RPO. Without those measurements the targets from lesson 3 remain guesses.

### Test the hard case

Easy tests hide problems. A real disaster means the primary site may be gone, the domain controllers may be down so nobody can log in, and the one person who understood the process may be on holiday. Run at least one test that assumes this: restore with the domain unavailable, from the documentation alone, performed by someone who did not write it. A tabletop exercise, a discussion-based rehearsal of an incident (module 77), is a low-cost way to find gaps such as "the instructions are on the file server we are restoring".

### Restoring after ransomware

Restoring after an attack has a trap. If the attacker still has access, or the backup you restore from already contains their malware or persistence, restoring puts you straight back where you were. Before restoring, confirm that the backup predates the intrusion, scan it for known indicators, and make sure the attacker's way in is closed (module 73 covers this recovery work). Restore into a clean, isolated network first, check it, and only then reconnect it. Rebuilding Active Directory and resetting every credential that could have been stolen usually has to happen before users return.

### Running a real test

Using the free tool restic as an example, the commands below are for a repository at `/srv/example-backups` that you own. First list the available snapshots, which are the saved versions of the data:

```bash
restic -r /srv/example-backups snapshots
```

This prints one line per snapshot with its ID, time, host and the paths it holds. Look at the times: if the newest is older than your RPO, the schedule is not working. Next verify the repository:

```bash
restic -r /srv/example-backups check
```

By default `check` confirms the repository structure is consistent, but it does not read every stored data file. Adding `--read-data` makes it read everything, which finds corruption in the data itself but takes time and bandwidth, so teams often check a portion on each run with `--read-data-subset=10%`. Then restore a sample to an isolated folder and compare it with the source:

```bash
restic -r /srv/example-backups restore latest --target /tmp/restore-test --include /etc/example-app
diff -r /etc/example-app /tmp/restore-test/etc/example-app
```

`restore latest` takes the newest snapshot, `--target` names the folder to restore into (never the live location), and `--include` limits the restore to one path. `diff -r` compares the two folders recursively. No output means the files are identical. Any output shows a difference to investigate, which may be a legitimate change since the backup or a sign of a problem.

### In practice

Redwood puts this into a routine. Each Monday someone restores three random files from `fs01`. Each quarter the database team restores `db01` into an isolated network at 198.51.100.0/24 with no route to production, starts it, runs a standard set of queries, and times the whole process. Isolation matters: a recovered system could contain malware that would try to contact other machines or the internet the moment it started. After each test they record the date, what was restored, who did it, how long it took, and what went wrong, then raise the fixes (a missing document, a slow link) as tracked tasks. This record is also the evidence an auditor or the board will ask for.

### Common mistakes

- Never testing, or testing only a single easy file.
- Restoring a test onto production systems, or restoring the same infected system back onto the network.
- Not recording results, so nobody can show the auditor or the board that recovery works.

### Key ideas
- Backups fail quietly, so only a restore proves a backup works.
- Test at three depths: single files often, whole systems on a rotation, and a full recovery exercise at least yearly.
- Measure actual restore time against the RTO and data age against the RPO.
- Test the hard case: site lost, domain down, unfamiliar staff.
- After ransomware, restore a clean backup into isolation and close the attacker's access first. Record every test.

### Key terms
- **Restore test**: recovering backup data to check it is complete and usable.
- **Integrity check**: verifying that stored backup data has not been corrupted.
- **Recovery exercise**: a planned rehearsal of restoring a service.
- **Isolated restore**: recovery into a network with no path to production.
