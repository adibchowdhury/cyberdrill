# Module 45: Backup and Recovery in the Cloud

Cloud providers keep their data centres running, but they do not know which of your files matter or how far back you need to go. Backup is your job. This module covers what to back up, how vaults and policies work in Azure Backup and AWS Backup, how to protect VMs and databases, how to restore a single file or a whole machine, and how to prove it works. One example runs through it: Brightside Outfitters, a small online shop whose order application runs on an Azure VM named `vm-app01`, with its backups in a vault named `rsv-prod`.

## Lesson 1: What to back up in the cloud

On Monday morning an employee at Brightside Outfitters deletes the folder that holds last quarter's customer orders. By lunchtime the whole team knows, and the question on everyone's lips is "can we get it back?". The honest answer depends entirely on a decision someone made months earlier: whether that folder was backed up, how often, and for how long the copies were kept. This lesson is about making that decision on purpose. You will learn why redundancy is not a backup, how to decide what needs protecting, and how to turn "how much loss can the business stand" into numbers you can design with.

### Redundancy is not a backup

Earlier modules showed how cloud storage keeps several copies of your data (module 4 and module 43). That is **redundancy**, and it protects you from hardware failing: if a disk or a data centre is lost, another copy takes over. But redundancy copies every change to every copy. If an employee deletes the orders folder, the deletion is applied everywhere within moments. If ransomware encrypts the files, every copy is encrypted. Redundancy keeps you running, and it has no memory of how things were yesterday.

A **backup** is different in one way that matters: it is a separate copy taken at a point in time and kept for a period you choose, so you can go back to how things were on a given date. Both are needed. Redundancy answers "the hardware died", and backup answers "something changed that should not have".

### What has to be protected

Walk through everything the shop depends on. The VMs and their disks, because they hold the application and its settings. Databases, which hold orders and customers. File shares and object storage holding business records such as invoices. And configuration: deployment templates and scripts, which belong in source control so that every change has a history.

Some services protect themselves. Managed databases such as Azure SQL Database and Amazon RDS take automatic backups (module 44 covers them), and blob storage has soft delete and versioning (module 43). Virtual machines and file shares generally do not back themselves up: for those you must turn on a backup service. The skill is knowing, for each item, which of these applies, because the dangerous gap is the system everyone assumed was covered.

It also helps to list the causes of data loss you want to survive: accidental deletion, a bad change, corruption, ransomware, a malicious insider and a compromised account. Different protections cover different causes, which is the reason the later lessons spend time on keeping backups out of an attacker's reach.

### The two numbers that drive the design

Two figures decide how often you back up and how fast you must restore. The **recovery point objective (RPO)** is how much data you can afford to lose, measured as a period of time. If the shop can lose at most one day of orders, the RPO is 24 hours, and a nightly backup meets it. If it can lose at most an hour, you need backups or log copies at least hourly. The **recovery time objective (RTO)** is how long you can afford to be down. An RTO of four hours means that from the moment of failure to a working application, four hours is the limit, and you must have the people, permissions and process to restore within it.

These two numbers come from the business, not from the administrator. The Operations Director knows what an hour without the order system costs, and the administrator turns the answer into schedules and tools. Write the numbers down, per system, with an owner who signed them. A tighter RPO or RTO means more frequent backups and faster restore methods, which cost more, so agreeing on realistic numbers saves money as well as risk.

### How many copies, and how long to keep them

A well-known guideline is the **3-2-1 rule**: keep three copies of the data, on two different kinds of storage, with one copy kept somewhere else. In the cloud, "somewhere else" usually means another region or, better, another account with different administrators. The last part matters because of a point lesson 6 returns to: if the backups live in the same account and under the same permissions as the data, one stolen administrator login can destroy both.

**Retention** is how long each backup is kept, and it is a trade-off. Backups cost money for storage and for each protected instance, so keeping everything forever is wasteful. Keeping too little fails the first time someone discovers a problem two months after it started. Legal and regulatory rules can set a minimum, so ask the business and the legal team and record the answer. A typical pattern is to keep daily copies for a month, weekly copies for a few months and monthly copies for a year or more.

### In practice

- Make an inventory table of each system, its owner, its RPO and RTO, and how long to keep backups. The Operations Director signs off the numbers, not the administrator.
- Check which services already protect themselves. Azure SQL and RDS back up automatically (module 44). Blob storage has soft delete and versioning (module 43). VMs and file shares usually need a backup service.
- List what a vault already protects, then compare it with your inventory:

```bash
az backup item list --resource-group rg-prod --vault-name rsv-prod --output table
```

This lists every item protected by the vault `rsv-prod`, with its protection status. Anything in the inventory that is not in the list has no backup.

### Common mistakes

- Believing the provider backs up your data by default. For VMs, it does not.
- Treating replication or zone redundancy as a backup.
- Keeping backups in the same account and the same permissions as the data, so one compromised admin can delete both.
- Choosing retention without asking the business or the legal team.

### Key ideas

- Redundancy keeps services running through hardware failure. A backup is a separate point-in-time copy that lets you go back.
- Inventory every system and decide whether it protects itself (managed databases, blob soft delete) or needs a backup service (VMs, file shares).
- RPO is the data loss you accept; RTO is the downtime you accept. The business sets them.
- The 3-2-1 rule means three copies, two kinds of storage, one copy elsewhere, ideally under different permissions.
- Retention is a trade between cost and how far back you may need to go.

### Key terms

- **Backup**: a separate point-in-time copy used to recover data.
- **RPO**: the maximum data loss, measured in time.
- **RTO**: the maximum acceptable time to restore service.
- **Retention**: how long a backup is kept before it is deleted.
- **3-2-1 rule**: three copies, two media, one offsite.

## Lesson 2: Recovery vaults and policies

Brightside Outfitters now knows it needs to back up `vm-app01`. Two questions follow before anything is switched on: where do the backups go, and what are the rules for making and keeping them? Azure Backup answers the first with a **vault** and the second with a **policy**. AWS Backup uses a vault and a **plan**. This lesson explains both, so you can set up the container and the schedule correctly, because a few choices made at this stage cannot be changed later.

### The vault: a protected container for backups

A **vault** is a storage container that Azure manages for backup data, separate from the resources it protects, with its own access controls. Azure has two kinds. A **Recovery Services vault** is the long-standing kind and holds backups of VMs, SQL Server and SAP HANA running in VMs, and Azure Files shares. A **Backup vault** is the newer kind and holds backups of newer workloads such as Azure Blobs, managed disks and Azure Database for PostgreSQL. You pick the kind that supports the workload you are protecting, and the portal's backup wizard does this for you.

Create the vault in the same region as the resources it protects, so a VM in UK South needs a vault in UK South. If you create it in the wrong region, you will find the VM is not offered the vault.

The vault also has a **storage redundancy** setting: locally redundant, zone-redundant or geo-redundant (the same options as lesson 5 of module 43, applied to backup data). Geo-redundant is the default, and it is the setting that makes **cross-region restore** possible, which lesson 4 covers. Decide before you protect anything: once items are protected in the vault, the setting is locked.

### The policy: schedule and retention

A **backup policy** is the rulebook attached to protected items. It has two parts. The **schedule** says how often and at what time a backup is taken, daily or weekly. The **retention** says how long to keep the resulting recovery points, and you can set different periods for daily, weekly, monthly and yearly points, for example "keep dailies for 30 days, weeklies for 12 weeks, monthlies for 12 months". Each stored backup is called a **recovery point**. The built-in default policy backs up a VM once a day.

Choose the schedule from the RPO you wrote down in lesson 1, and the retention from the business and legal rules. Schedule the backup outside business hours so it does not compete with the users. For the shop, a nightly 02:00 backup keeping 30 daily points and 12 monthly ones is a sensible start, which gives a worst-case loss of one day.

One policy can protect many VMs, which is convenient and also a thing to remember: when you edit the policy, the change applies to every item that uses it. If you shorten the retention from 30 days to 7, the older recovery points of every attached VM become eligible for deletion. For that reason, give different kinds of workload their own policy (for example one for production servers and one for test machines) instead of one policy for everything, and change a policy only after checking which items use it. Azure also offers an Enhanced policy type for VMs, with more frequent backups within a day and longer retention of local snapshots; use it when a once-a-day RPO is not enough for the system.

### AWS Backup: vaults, plans and assignments

AWS Backup has the same ideas with different names. A **backup vault** is the container. A **backup plan** contains one or more **rules**, and each rule sets the schedule, the lifecycle (when to delete, and optionally when to move to cold storage) and the target vault. A plan does nothing until you give it resources, which you do with an **assignment**, selecting resources by ID or, much more usefully, by tag. If the plan covers everything tagged `backup=daily`, any new resource that carries that tag is protected automatically. That is a strong reason to keep a consistent tagging scheme (module 7).

### Keeping the vault itself safe

Backups are only useful if an attacker or a mistake cannot remove them. Azure Backup includes **soft delete**: if backup data is deleted, it is kept for 14 days by default (configurable up to 180) and can be recovered. The first 14 days cost nothing extra, and a longer period is charged. For stronger protection there are **immutable vaults** and **multi-user authorization** with a **Resource Guard**, and AWS has **Backup Vault Lock**; lesson 6 covers them in depth. Also use role-based access control (module 11) so that the people who run backups are not also the people who can delete them.

### In practice

- Create a vault and list the policies:

```bash
az backup vault create --resource-group rg-prod --name rsv-prod --location uksouth
az backup policy list --resource-group rg-prod --vault-name rsv-prod --output table
```

The first command creates a Recovery Services vault named `rsv-prod` in UK South. The second prints the policies it contains, including the built-in default.

- Create an AWS Backup vault and a plan that backs up daily at 05:00 UTC and keeps data for 30 days:

```bash
aws backup create-backup-vault --backup-vault-name main-vault
aws backup create-backup-plan --backup-plan '{
  "BackupPlanName": "daily-30",
  "Rules": [{
    "RuleName": "daily",
    "TargetBackupVaultName": "main-vault",
    "ScheduleExpression": "cron(0 5 * * ? *)",
    "Lifecycle": { "DeleteAfterDays": 30 }
  }]
}'
```

The `cron(0 5 * * ? *)` expression means "minute 0 of hour 5, every day", and `DeleteAfterDays` is the retention. The plan still needs an assignment to protect anything.

- Schedule backups outside business hours so they do not compete with users, and tag resources consistently (module 7) so plans find them.

### Common mistakes

- Creating the vault in the wrong region and finding the VM cannot use it.
- Setting redundancy after protecting items, when it can no longer change.
- Letting every administrator delete backups.
- Forgetting that retention and storage are billed, so a "keep forever" default grows the bill.

### Key ideas

- A vault is a protected container for backup data. Azure has Recovery Services vaults and Backup vaults, and the workload decides which one you need.
- Create the vault in the same region as the resources, and set its storage redundancy before protecting anything.
- A policy is a schedule plus retention. Take the schedule from the RPO and the retention from business and legal needs.
- AWS Backup uses a vault, a plan of rules and an assignment, often by tag.
- Soft delete (14 days by default in Azure) and role-based access protect the vault itself.

### Key terms

- **Recovery Services vault**: the Azure container for backup data.
- **Backup policy**: the schedule and retention rules.
- **Recovery point**: one stored backup that can be restored.
- **Backup plan**: the AWS Backup equivalent of a policy.
- **Assignment**: the AWS Backup link between a plan and the resources it protects.

## Lesson 3: Backing up VMs and databases

With a vault and a policy ready, Brightside Outfitters attaches `vm-app01` to them. A backup is only as good as it is consistent: a copy taken in the middle of a database write can look fine and still fail to start properly when you need it. This lesson explains what actually happens during a VM backup, what "consistent" means, why databases need special care, and how to keep an eye on it all, because a backup job that has been failing for a month is the same as no backup.

### What happens during an Azure VM backup

When a backup job starts on schedule, Azure Backup first takes a **snapshot** of the VM's disks: a read-only, point-in-time image. If you have chosen an application- or file-system-consistent backup, a **backup extension** is installed on the VM (the first time) to coordinate the snapshot; the VM agent must be able to run it. Azure Backup then copies the data from the snapshot to the vault. The first backup copies everything, and later ones copy only the blocks that have changed since the previous backup, which is why the daily jobs are fast and storage is modest. A daily policy's backup completes within 24 hours, though at peak times the transfer of a snapshot to the vault can take some hours.

The VM keeps running throughout, so users do not notice. The extension, not the people, is what makes this work: if it is missing or the agent is unhealthy, backups fail or fall back to a weaker kind of consistency.

### Consistency: how good is the copy?

A snapshot taken while applications are writing can capture a moment when files are half-updated. Azure Backup describes three levels.

An **application-consistent** backup captures pending writes and memory contents so applications start cleanly after a restore. On Windows, Azure Backup uses the **Volume Shadow Copy Service (VSS)**, which asks applications to flush their data to disk before the snapshot is taken. On Linux, an application-consistent backup needs pre- and post-scripts you write yourself to quiesce the application, and you are then responsible for their correctness.

A **file-system-consistent** backup captures all files at the same moment, so the VM boots without corruption, but applications must repair their own in-flight work. Linux backups are file-system consistent by default when no scripts are configured.

A **crash-consistent** backup is what you would have if you pulled the power cord. The disk contents are intact but anything still in memory or in the middle of being written is gone. A database can usually recover from this by replaying its transaction log, but you should not assume it. Azure Backup falls back to crash-consistent when a VM is shut down or other methods fail, and offers an agentless crash-consistent option in the policy.

### Databases need their own approach

Backing up a whole VM that happens to run SQL Server copies disks, but it cannot give you point-in-time recovery for a single database, such as "the data as of 10:42". For that, Azure Backup offers workload-aware backup for SQL Server and SAP HANA running in VMs, with log backups and a recovery point objective as short as 15 minutes. Managed databases such as Azure SQL Database and Amazon RDS handle this themselves (module 44), so you check their retention settings rather than install anything.

When a database sits on a VM, back up its data disks as well as the OS disk, and think about what else the application depends on. A restored order application is useless if its database is not restored to the same point.

### Backup in AWS

AWS Backup protects many services through one plan: Amazon EC2 instances, EBS volumes, EFS and FSx file systems, RDS, DynamoDB, S3 and more. You write the plan once and assign resources by tag. The concepts are the same: scheduled recovery points kept in a vault for a set period. The tag-based design has one trap that mirrors the unprotected VM from lesson 1: a resource that does not carry the tag is silently left out of the plan. Check the list of protected resources against your inventory instead of assuming the tag was applied.

### Watching the results

The most common backup failure is silence. A job fails because of a full disk, a stopped agent or a changed permission, nobody looks, and a month later there is nothing to restore. Check the job list regularly and set up alerts for failures. Azure has a central view in Azure Business Continuity Center, which replaces the older Backup center, and vault alerts, and AWS Backup sends notifications for job events. Treat a failed backup as an incident to fix the same day. Encryption matters too: if a VM's disks are encrypted with keys you manage, make sure those keys are available at restore time. Azure Backup also backs up the keys and secrets of VMs encrypted with Azure Disk Encryption, so permitted users can restore them. Microsoft has announced that Azure Disk Encryption is scheduled for retirement in September 2028 and recommends encryption at host for new designs, so check the current guidance when you plan.

### In practice

- Enable backup for an Azure VM and start the first one now:

```bash
az backup protection enable-for-vm --resource-group rg-prod \
  --vault-name rsv-prod --vm vm-app01 --policy-name DefaultPolicy

az backup protection backup-now --resource-group rg-prod --vault-name rsv-prod \
  --container-name vm-app01 --item-name vm-app01 \
  --backup-management-type AzureIaasVM --workload-type VM --retain-until 18-01-2027
```

The first command attaches the VM to the vault under a policy. The second starts an immediate, on-demand backup and keeps it until the given date, so you do not wait for the schedule to learn that it works.

- Check the jobs and set an alert for failed backups:

```bash
az backup job list --resource-group rg-prod --vault-name rsv-prod --output table
```

- In AWS Backup, assign resources by tag, then list the jobs with `aws backup list-backup-jobs`.

### Common mistakes

- Enabling backup and never looking at the job results.
- Assuming a crash-consistent copy is fine for a database. Test it.
- Backing up a VM but not the data disks or databases it depends on.
- Leaving a VM's encryption keys out of the recovery plan, so a restored disk cannot be read.

### Key ideas

- A VM backup takes a snapshot, then copies the data to the vault. The first is full and later ones copy only changed blocks.
- Application-consistent is best (VSS on Windows, scripts on Linux), file-system-consistent is the Linux default, and crash-consistent is like a power cut.
- Databases in VMs can use workload-aware backup with log backups for point-in-time recovery; managed databases back up themselves.
- AWS Backup covers many services with one plan.
- A job that fails unnoticed is the same as no backup, so monitor and alert.

### Key terms

- **Snapshot**: a point-in-time image of a disk.
- **Application-consistent**: a backup that captured the application's in-memory state.
- **File-system-consistent**: a backup that captured all files at the same moment.
- **Crash-consistent**: a backup equal to the disk's state after a sudden power loss.
- **Backup job**: one run of a backup, with a success or failure status.

## Lesson 4: Restoring files and whole VMs

At Brightside Outfitters the orders folder from Monday has been deleted, and `vm-app01` has recovery points from every night. Restoring is the moment the backup is judged. The mistake to avoid is reaching for the biggest hammer: restoring a whole VM to recover one folder takes longer, risks the live server and changes more than necessary. This lesson teaches the restore options in Azure and AWS, how to choose the smallest one that fixes the problem, and what to plan around a full restore.

{{visual:backup-restore-gap}}

Follow the diagram from the moment of failure to the working service. The gap between the last recovery point and the failure is the data you lose (your RPO in practice), and the time from the request to a working system is your RTO in practice.

### Recovery points and where they live

Each backup produces a **recovery point**. For Azure VMs, recovery points can sit in two places. The **snapshot tier** keeps recent snapshots next to the VM's disks, for 2 days by default under the Standard policy (configurable from 1 to 5 days), and a restore from there is fast because nothing has to be copied back from the vault first. This is called **instant restore**. The **vault tier** holds the copies in the vault for the full retention period, and restoring from it takes longer because the data must be transferred. So a mistake noticed this morning restores quickly, and one found two months later takes more time.

### Restoring one file or folder

For the deleted orders folder, restoring the whole VM would be excessive. Azure Backup's **file recovery** lets you choose a recovery point, then download a small script (an executable for Windows, a Python script for Linux). When you run it on a machine you trust, it mounts the recovery point's disks as drives, so you can browse them and copy out the files you need. When you are finished you unmount it. The feature is meant for small recoveries: Microsoft advises it when the total is around 10 GB or less, at about 1 GB per hour, and it does not work for encrypted VM backups. Run the script only on a trusted machine, because it gives access to a copy of production data.

### Choosing the right restore

A quick way to choose is to ask what is broken. If a few files or a folder are gone and the VM is healthy, use file recovery. If the VM is running but its data or configuration is damaged across the disk, restoring the disks and attaching them, or replacing the existing disks, is the middle option. If the VM no longer exists or cannot start, create a new VM from the recovery point. For the shop's deleted folder, the answer is file recovery from last night's point, which takes minutes and leaves the live server alone.

### Restoring a whole VM or its disks

When the VM itself is lost or corrupt, Azure offers three options. **Create a new VM** builds a fresh VM from a recovery point in the same region, with a name, resource group and network you choose, and is also the right way to run a restore drill. **Restore disks** recovers only the disks and creates a template, and you then attach the disks to an existing VM or deploy a new VM from them, which is useful when you need special settings such as an availability set. **Replace existing** swaps the disks of the current VM for the ones in the recovery point, but only if the VM still exists; Azure takes a snapshot of the current state first as a safety net.

AWS Backup works differently: a restore normally creates a **new** resource, such as a new EBS volume, EC2 instance or RDS database, and you then rename it or swap it in. For nearly every resource type it never overwrites the original. Two exceptions are documented: Amazon Redshift Serverless and SAP HANA on Amazon EC2 restores overwrite existing data, so read the restore notes for those before you start.

### What to plan around a full restore

A restored VM is a new machine in practice: it may get a new IP address and a new identity. Anything that points at the old one, such as DNS records, load balancers, firewall rules and monitoring, must be updated. Plan the cut-over before you need it. The safest habit is to restore to a new name or into an isolated test network, check that the application works and the data is right, and only then switch users over, instead of restoring over production.

### Restoring when a region is unavailable

If the vault uses geo-redundant storage, Azure Backup supports **cross-region restore**: you can restore a VM into the paired secondary region, either during an outage or as a drill. It restores from the vault tier only, because snapshots are not replicated. AWS offers **cross-region copy** of recovery points for the same purpose. Both need preparation before the disaster: the Azure vault must already be geo-redundant, with cross-region restore switched on, and the AWS copy must be part of the plan so that a recovery point already exists in the other region. Rehearse it once, because the first time you restore into a different region you will meet differences in networks, names and quotas that you want to find on a calm day.

### In practice

- List recovery points and restore a VM's disks to a storage account:

```bash
az backup recoverypoint list --resource-group rg-prod --vault-name rsv-prod \
  --container-name vm-app01 --item-name vm-app01 \
  --backup-management-type AzureIaasVM --workload-type VM --output table

az backup restore restore-disks --resource-group rg-prod --vault-name rsv-prod \
  --container-name vm-app01 --item-name vm-app01 --rp-name <recovery-point-name> \
  --storage-account stbackuprestore01
```

The first command shows the dates and names of recovery points. The second restores the disks from the one you name into the storage account, and you build or attach a VM from them afterwards.

- For a single deleted file, use **File recovery** in the portal, download the script and run it on a machine you trust. It mounts the recovery point and you copy the file out, then unmount.
- In AWS, start a restore job with `aws backup start-restore-job`, passing the recovery point ARN and the restore metadata for the resource type.

### Common mistakes

- Restoring a whole VM when one folder would do.
- Restoring over the live server before checking the data.
- Forgetting what else must change afterwards: IP address, DNS, load balancer and monitoring.
- Running the file recovery script on an untrusted machine.

### Key ideas

- Choose the smallest restore that fixes the problem: a file, then disks, then a whole VM.
- Recent recovery points sit in the snapshot tier and restore fast (instant restore). Older ones restore from the vault.
- Azure offers create new VM, restore disks, replace existing and file recovery. AWS restores create a new resource for almost every resource type.
- A restored VM may have a new IP and identity, so plan DNS, load balancers and monitoring.
- Cross-region restore (Azure) and cross-region copy (AWS) cover a regional outage.

### Key terms

- **Recovery point**: one stored backup you can restore from.
- **Instant restore**: a fast restore from a snapshot kept near the disks.
- **File recovery**: mounting a recovery point to copy out individual files.
- **Restore disks**: recovering the disks only, to build or attach a VM.
- **Cross-region restore**: restoring into a secondary region from a geo-redundant vault.

## Lesson 5: Testing restores

Brightside Outfitters has had a backup running for six months. Then a failed disk forces a real restore, and the team discovers that the backup is a week out of date because one job type had been failing since the last permission change. Nobody was lying; nobody had looked. A backup you have never restored is a hope, not a plan. This lesson shows how to turn that hope into evidence: how to run a restore test, what to measure, how to keep watching between tests, and what to write down.

### What a restore test proves

A **restore test** takes a recent backup, restores it somewhere safe and checks that the system works. It proves three things that no backup status screen can: that the data is complete and readable, that the people on duty have the permissions and the instructions to do it, and how long it really takes. The last one is the most valuable, because the RTO you wrote in lesson 1 was a target and the test gives you the actual figure. If the business asked for four hours and the test took nine, you have learned that now, not in an outage.

### Running a test

Pick a system and a recent recovery point. Restore it into an isolated resource group or network, so that the copy cannot clash with production names, IP addresses or users, and cannot send real emails or take real orders. Then check the result as a user would: sign in, confirm that the application starts, and confirm that a known file or record from the day before is present. Record the time at each step. When you finish, delete the restored resources, because a forgotten test environment keeps costing money.

Measure two things. The **actual RTO** runs from the moment you asked for the restore to the moment the service works. The **actual RPO** is the age of the recovery point you restored at the moment of the pretend failure. Compare both with the targets, and if they miss, decide whether to change the design (more frequent backups, faster restore method) or the target.

### How often, and what to include

Test on a schedule, for example quarterly, and also after major changes such as a new application version, a migration or a policy change. Rotate which system you test so that every important one gets covered over a year, with the most critical ones tested most often. Do not only restore one file; at least occasionally restore a whole system, because that is what a real disaster needs.

Test the people as well as the data. Who is allowed to start a restore? Where is the written procedure, called a **runbook**? Does it work when the usual administrator is on holiday? A runbook that only its author can follow is a risk. After each test, update the runbook with every step that turned out to be missing.

### What tests usually find

The first test of a system almost always finds something, and that is its value. Typical findings are a restore that works but takes far longer than the target because the data had to come back from the vault, a restored VM that starts but cannot decrypt its disks because the keys were not available, an application that needs a second system (a database, a licence server, a DNS entry) that was not part of the backup, or an engineer who lacks the permission to start a restore. A Marketplace VM whose licence has lapsed may not be restorable as a new VM. Each of these is cheap to fix before an outage and expensive during one.

### Monitoring between tests

A quarterly test cannot catch a failure in week two. Monitoring fills the gap. In Azure, **Azure Business Continuity Center** (the successor to Backup center) and vault alerts show failed and missed jobs across vaults, and AWS Backup sends notifications and can produce audit reports for compliance. Send failures to a person or a team that will act, and review the job list regularly even when no alert has fired. Look for patterns as well as single failures: a VM whose backups succeed but take longer every week may be heading for the 24-hour limit, and a protected item that disappears from the list has had its protection stopped by someone.

### Writing the result down

A short record of each test is what a manager or auditor wants to see: the date, the system, the recovery point used, the time taken, the checks performed, the result and follow-up actions. It turns "we think backups work" into "here is when we last proved it". The follow-up actions are the most important line, because a test that finds a problem and leads to no change has only measured the risk. Keep the records together with the runbook so the next person to run a test starts from what the last one learned.

### In practice

- A simple test plan: pick a VM, restore it to a test resource group, sign in, confirm that the application starts and that a known file from yesterday is present, note the times, delete the test copy.
- Delete the restored resources afterwards so the test does not keep costing money.
- A minimal report:

```text
System: vm-app01        Recovery point: 2026-12-16 02:00 UTC
Started: 09:10   Service working: 09:52   Actual RTO: 42 min   Actual RPO: ~7 h
Result: passed. Follow-up: move backup to 23:00 to cut the RPO.
```

Here the recovery point is from 02:00 and the pretend failure at 09:00, which gives the actual RPO of about seven hours. The RTO is the 42 minutes between 09:10 and 09:52.

### Common mistakes

- Never testing, then learning during an outage that the backup was empty or unusable.
- Testing only a single file and never a whole system.
- Leaving test restores running and paying for them.
- Not updating the runbook after a test showed a missing step.

### Key ideas

- A restore test proves that the data comes back, that people can do it and how long it takes.
- Measure the actual RTO and RPO and compare them with the targets the business set.
- Restore into an isolated network or resource group, check as a user would, then delete the copy.
- Test on a schedule and after major changes, rotate systems, and include a full-system restore.
- Monitor backups continuously, and write each test down.

### Key terms

- **Restore test**: a planned restore used to prove backups work.
- **Actual RTO / RPO**: the times measured in a test, as opposed to the targets.
- **Runbook**: written step-by-step instructions for an operational task.
- **Azure Business Continuity Center**: the Azure view for monitoring backups across vaults.

## Lesson 6: Immutable vaults and protecting backups from ransomware

Imagine an attacker who has stolen an administrator's password at Brightside Outfitters. They do not encrypt the servers first. They go to the backups, delete the recovery points and shorten the retention, and only then lock the servers, so that paying the ransom looks like the only way back. Attackers know backups are the way out, so they go after them first. Protecting the backups themselves is part of the design, and this lesson covers the controls in Azure and AWS that make that harder: soft delete, immutable vaults, a second approver, and separation of copies.

### Why backups are a target

A backup that the same administrator account can delete is only as safe as that account. Ransomware operators and malicious insiders therefore try to get administrator rights, remove or corrupt the backups, and then attack production. The defence has two ideas. First, make deletion slow or impossible for any single account. Second, keep at least one copy out of reach of the production environment's credentials, which is the "one copy elsewhere" part of the 3-2-1 rule. Think of it as designing for the day you cannot trust your own administrator account, and ask of every backup control: could someone with a stolen administrator login undo this?

### Soft delete and immutable vaults

**Soft delete** in Azure Backup keeps deleted backup data recoverable. By default it is kept for 14 days at no extra cost, and you can extend the period up to 180 days. It protects against accidents and against a quick, careless attacker, and it should always stay on. But on its own it only delays deletion; it is not a lock.

An **immutable vault** is a stronger control. When immutability is switched on, Azure Backup blocks operations that would lose recovery points, such as deleting backups before their retention ends, or reducing retention in a policy. It has two states. **Enabled** means it is on but you can still turn it off. **Locked** means it can never be turned off, which is what protects you from an attacker who has an administrator's rights. Lock it only after you have tested the settings and agreed the retention periods in writing, because a locked vault cannot be changed back and the backups keep costing money until they expire.

### A second approver: multi-user authorization

**Multi-user authorization (MUA)** adds a second person. Critical operations on a vault, such as disabling soft delete, stopping protection and deleting data, or reducing retention, need approval from a separate Azure resource called a **Resource Guard**. For this to protect you, the Resource Guard must be owned by a different person from the vault administrator, and best placed in a different subscription or tenant under different owners. Then a stolen vault-administrator account is not enough to wipe the backups, because the attacker also needs permission on the Resource Guard.

### The AWS equivalents

**AWS Backup Vault Lock** enforces retention rules on a vault. In **governance mode**, users with sufficient permissions can still change or remove the lock. In **compliance mode**, after a cooling-off period called grace time (at least 3 days), nobody can change or delete the lock or the backups until their retention ends, not even the root user or AWS. A **logically air-gapped vault** goes further: it is built with compliance mode, stores backups in an AWS-owned account, and can be shared with other accounts so you can restore even if your main account is compromised or closed.

### Layering the controls

No single control covers every case, so use them in layers. Soft delete handles the mistake made today. Role-based access limits who can touch the vault at all. An immutable vault stops a stolen account from removing recovery points, and a Resource Guard stops it from switching those protections off. A copy in a separate account or an air-gapped vault survives even the loss of the production environment. Each layer costs something, in money or in convenience, so apply the strongest ones to the systems whose loss would hurt most, such as the order database, and a lighter set to test machines.

### Least privilege and practising the worst case

Few people should be able to change backup policies, and day-to-day administrators should not be able to delete recovery points. Azure has built-in backup roles that separate these duties (module 11). Alert on failed jobs, stopped protection and deleted items (lesson 5). Finally, practise the worst case: restore from the protected, separate copy while pretending the main account is unavailable, and record how long it takes. A control you have never used under pressure is untested. Include the approval path: if a restore or a policy change needs a second person, test that both people can be reached out of hours and know what to do.

### In practice

- In AWS, set a governance-mode lock on a vault (keeping recovery points between 35 days and a year):

```bash
aws backup put-backup-vault-lock-configuration \
  --backup-vault-name shop-vault --min-retention-days 35 --max-retention-days 365
```

Without `--changeable-for-days`, this is governance mode. Adding `--changeable-for-days 3` starts compliance mode, which becomes permanent when the three days pass.

- In Azure, open the Recovery Services vault, then **Properties**, and check **Soft delete**, **Immutable vault** and **Multi-user authorization**. Set immutability to enabled first; lock it only after the team has agreed the retention periods in writing.
- Record in the runbook who can approve a Resource Guard request, and test that approval path with a harmless change.

### Common mistakes

- Locking a vault before checking that retention and costs are right, then being stuck with them.
- Keeping the Resource Guard in the same subscription, controlled by the same administrators.
- Backing up everything but never storing a copy outside the production account.
- Treating soft delete as a substitute for immutability. It helps with accidents, but a determined attacker with enough permissions can often shorten or bypass it.
- Skipping the restore test from the protected copy.

### Key ideas

- Attackers delete backups first, so a backup that one stolen account can delete is not safe.
- Soft delete keeps deleted backups recoverable (14 days by default in Azure) and should stay on.
- Immutable vaults block deletion and retention reduction; locking is permanent, so test first.
- MUA with a separately owned Resource Guard requires a second approver for critical operations.
- AWS Backup Vault Lock (governance and compliance modes) and logically air-gapped vaults do the same job in AWS.
- Use least privilege, alerts and a practised restore from the separate copy.

### Key terms

- **Immutable backup**: a backup that cannot be changed or deleted before its retention ends.
- **Soft delete**: a safety period during which deleted backups can be recovered.
- **Resource Guard**: an Azure resource, held separately, that requires approval for protected backup operations.
- **Vault Lock**: the AWS Backup setting that enforces retention rules on a vault.
- **Air gap**: separation that keeps a copy out of reach of the main environment's credentials.
