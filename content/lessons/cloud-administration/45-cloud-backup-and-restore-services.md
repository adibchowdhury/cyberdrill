# Module 45: Backup and Recovery in the Cloud

Cloud providers keep their data centres running, but they do not know which of your files matter or how far back you need to go. Backup is your job. This module covers what to back up, how vaults and policies work in Azure Backup and AWS Backup, how to protect VMs and databases, how to restore a single file or a whole machine, and how to prove it works.

## Lesson 1: What to back up in the cloud

Redundancy keeps a service running when hardware fails. A backup lets you go back in time. They solve different problems, and you need both.

### Key ideas
- **Redundancy** (module 4 and module 40) copies every write to other disks or zones. If you delete a file or ransomware encrypts it, every copy changes too. A **backup** is a separate, point-in-time copy.
- Things that need backup: VMs and their disks, databases, file shares, object storage that holds business records, and configuration such as templates and scripts (keep these in source control).
- Think of the causes of data loss: accidental deletion, bad changes, corruption, ransomware, a malicious insider and an account compromise.
- Two numbers drive the design. **RPO** (recovery point objective) is how much data you can afford to lose, measured in time. **RTO** (recovery time objective) is how long you can afford to be down.
- A common rule is **3-2-1**: three copies, on two kinds of storage, with one copy offsite. In the cloud, "offsite" often means another region or another account.
- Backups cost money for storage and for the protected instances. A **retention** period that is too long wastes money, and one that is too short fails the business.

### In practice
- Make an inventory table of each system, its owner, its RPO and RTO, and how long to keep backups. The Operations Director signs off on the numbers, not the administrator.
- Check which services already protect themselves. Azure SQL and RDS back up automatically (module 44). Blob storage has soft delete and versioning (module 43). VMs and file shares usually need a backup service.
- List what a vault already protects, then compare it with your inventory:

```bash
az backup item list --resource-group rg-prod --vault-name rsv-prod --output table
```

- Anything in the inventory that is not in the list has no backup.

### Common mistakes
- Believing the provider backs up your data by default. For VMs, it does not.
- Treating replication or zone redundancy as a backup.
- Keeping backups in the same account and the same permissions as the data, so one compromised admin can delete both.
- Choosing retention without asking the business or the legal team.

### Key terms
- **Backup**: a separate point-in-time copy used to recover data.
- **RPO**: the maximum data loss, measured in time.
- **RTO**: the maximum acceptable time to restore service.
- **3-2-1 rule**: three copies, two media, one offsite.

## Lesson 2: Recovery vaults and policies

A vault is the secured container that holds backups. A policy says how often to back up and how long to keep each copy.

### Key ideas
- Azure Backup stores data in a **Recovery Services vault** (VMs, SQL in VMs, Azure Files) or a **Backup vault** (newer workloads such as managed disks, blobs and PostgreSQL). Create the vault in the **same region** as the resources it protects.
- A **backup policy** has a **schedule** (daily or weekly, and time) and **retention** (how long to keep daily, weekly, monthly and yearly points). The built-in `DefaultPolicy` backs up a VM daily and keeps points for 30 days.
- Vault **storage redundancy** is locally redundant, zone-redundant or geo-redundant. Geo-redundant storage (the default) is needed for **cross-region restore**. Change it before you protect anything, because it is locked once items are protected.
- **AWS Backup** uses a **backup vault** and a **backup plan** made of rules (schedule, lifecycle, target vault). Resources join the plan through an **assignment** by resource ID or tag, so a tag such as `backup=daily` can protect new resources automatically.
- Protect the vault: Azure **soft delete** keeps deleted backup data for 14 days by default, and **immutable vaults** and **Resource Guard** (a second approval) stop a stolen admin account from wiping backups. AWS offers **Backup Vault Lock** for write-once retention.
- Use role-based access (module 11) so the people who run backups cannot also delete them.

### In practice
- Create a vault and list the policies:

```bash
az backup vault create --resource-group rg-prod --name rsv-prod --location uksouth
az backup policy list --resource-group rg-prod --vault-name rsv-prod --output table
```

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

- Schedule backups outside business hours so they do not compete with users, and tag resources consistently (module 7) so plans find them.

### Common mistakes
- Creating the vault in the wrong region and finding the VM cannot use it.
- Setting redundancy after protecting items, when it can no longer change.
- Letting every administrator delete backups.
- Forgetting that retention and storage are billed, so a "keep forever" default grows the bill.

### Key terms
- **Recovery Services vault**: the Azure container for backup data.
- **Backup policy**: the schedule and retention rules.
- **Backup plan**: the AWS Backup equivalent of a policy.
- **Immutable vault**: a vault whose recovery points cannot be deleted before retention ends.

## Lesson 3: Backing up VMs and databases

Once a vault and policy exist, you attach resources to them. VMs and databases need different handling to give a consistent copy.

### Key ideas
- Azure VM backup installs a **backup extension** and takes a **snapshot** of the VM's disks, then copies the data to the vault. The first backup is full, and later ones copy only the changes.
- Consistency matters. On Windows, Azure Backup uses VSS for an **application-consistent** backup. On Linux, the default is **file-system consistent** unless you add pre- and post-scripts. A **crash-consistent** copy is like pulling the power cord: the disk is intact but in-flight writes are lost.
- Recent snapshots stay on the VM's disks for a short **instant restore** period (1 to 5 days) for fast recovery.
- Databases inside a VM, such as SQL Server, can use a workload-aware backup with log backups for point-in-time recovery. Managed databases (module 44) back up on their own.
- AWS Backup protects EC2 instances, EBS volumes, EFS and FSx file systems, RDS, DynamoDB, S3 and more with the same plan.
- A first backup can be slow and a protected VM must be running or able to snapshot. Check the backup status regularly: a job that failed silently for a month is the same as no backup.

### In practice
- Enable backup for an Azure VM and start the first one now:

```bash
az backup protection enable-for-vm --resource-group rg-prod \
  --vault-name rsv-prod --vm vm-app01 --policy-name DefaultPolicy

az backup protection backup-now --resource-group rg-prod --vault-name rsv-prod \
  --container-name vm-app01 --item-name vm-app01 \
  --backup-management-type AzureIaasVM --workload-type VM --retain-until 18-01-2027
```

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

### Key terms
- **Snapshot**: a point-in-time image of a disk.
- **Application-consistent**: a backup that captured the application's in-memory state.
- **Crash-consistent**: a backup equal to the disk's state after a sudden power loss.
- **Backup job**: one run of a backup, with a success or failure status.

## Lesson 4: Restoring files and whole VMs

Different incidents need different restores. The skill is to choose the smallest restore that fixes the problem.

{{visual:backup-restore-gap}}

### Key ideas
- Azure Backup gives several restore options for a VM: **create a new VM**, **restore disks** (you then build the VM yourself, or attach the disks to another machine), **replace existing** (swap the disks of the current VM) and **file recovery**.
- **File recovery** mounts a recovery point as a drive through a script, so you can copy one file out. You do not need to restore the whole VM.
- AWS Backup restores create a **new** resource, such as a new EBS volume, EC2 instance or RDS database. You rename or swap it in afterwards.
- Restoring a whole VM takes longer than restoring one file, and it may change the IP address and the VM's identity. Plan the cut-over, including DNS and load balancers.
- **Cross-region restore** (Azure, with geo-redundant vaults) and AWS **cross-region copy** let you recover in another region if the first is unavailable.
- Restoring over production without checking first is risky. Restore to a new name or a test network, check, and then switch.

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

- For a single deleted file, use **File recovery** in the portal, download the script and run it on a machine you trust. It mounts the recovery point and you copy the file out, then unmount.
- In AWS, start a restore job with `aws backup start-restore-job`, passing the recovery point ARN and the restore metadata for the resource type.

### Common mistakes
- Restoring a whole VM when one folder would do.
- Restoring over the live server before checking the data.
- Forgetting what else must change afterwards: IP address, DNS, load balancer and monitoring.
- Running the file recovery script on an untrusted machine.

### Key terms
- **Recovery point**: one stored backup you can restore from.
- **File recovery**: mounting a recovery point to copy out individual files.
- **Restore disks**: recovering the disks only, to build or attach a VM.
- **Cross-region restore**: restoring into a secondary region from a geo-redundant vault.

## Lesson 5: Testing restores

A backup you have never restored is a hope, not a plan. Testing proves the data comes back and tells you the real recovery time.

### Key ideas
- A **restore test** takes a recent backup, restores it somewhere safe and checks that the system works. Record the time it took, who did it and what went wrong.
- Measure **actual RTO** from the start of the request to a working service, and **actual RPO** from the age of the recovery point you restored. Compare them with what the business asked for.
- Test on a schedule (for example quarterly), after major changes and for the systems that matter most. Rotate which system you test.
- Restore into an isolated network or resource group so the copy cannot clash with production names, IP addresses or users.
- Test the people too: who has permission, where is the runbook, and does it work when the usual administrator is away?
- Monitor backups all the time. Use **Backup center** or vault alerts in Azure and **AWS Backup** notifications and Audit Manager reports for failures and missed jobs.
- Write the result down. A short report with the date, system, recovery point, time taken, check performed and follow-up actions is what an auditor or manager wants to see.

### In practice
- A simple test plan: pick a VM, restore it to a test resource group, sign in, confirm that the application starts and that a known file from yesterday is present, note the times, delete the test copy.
- Delete the restored resources afterwards so the test does not keep costing money.
- A minimal report:

```text
System: vm-app01        Recovery point: 2026-12-16 02:00 UTC
Started: 09:10   Service working: 09:52   Actual RTO: 42 min   Actual RPO: ~7 h
Result: passed. Follow-up: move backup to 23:00 to cut the RPO.
```

### Common mistakes
- Never testing, then learning during an outage that the backup was empty or unusable.
- Testing only a single file and never a whole system.
- Leaving test restores running and paying for them.
- Not updating the runbook after a test showed a missing step.

### Key terms
- **Restore test**: a planned restore used to prove backups work.
- **Actual RTO / RPO**: the times measured in a test, as opposed to the targets.
- **Runbook**: written step-by-step instructions for an operational task.
- **Backup center**: the Azure view for monitoring backups across vaults.

## Lesson 6: Immutable vaults and protecting backups from ransomware

Attackers know that backups are the way back, so they try to delete or encrypt them first. Protecting the backups themselves is part of the design.

### Key ideas
- A **ransomware** attack often uses a stolen administrator account. If that account can delete the backups, the backups are as exposed as the servers.
- Follow the **3-2-1 rule**: three copies of the data, on two kinds of storage, with one copy kept apart (another region, account or tenant). In the cloud, "apart" also means a separate set of permissions.
- **Soft delete** keeps deleted backup data recoverable for a set time. In Azure Backup, deleted backup items are kept for 14 days at no extra cost, and the period can be extended. Soft delete is on by default, and should stay on.
- **Immutable vaults** in Azure Backup stop operations that would lose recovery points, such as deleting backups early or shortening retention. A vault can be **enabled** (immutability can still be turned off) or **locked** (it cannot be undone). Lock it only after testing, because a locked vault cannot be changed back.
- **Multi-user authorization (MUA)** protects sensitive operations with a **Resource Guard**, kept in a different subscription or tenant under different owners. A second person must approve the request, so one stolen account is not enough.
- **AWS Backup Vault Lock** does the same in AWS. In **governance mode**, only users with special permissions can change or remove the lock. In **compliance mode**, once the cooling-off period (at least three days) ends, no one, including the root user and AWS, can delete the backups or shorten retention.
- A **logically air-gapped vault** in AWS Backup keeps copies in a vault with separate access, which can be shared for recovery if the main account is lost.
- Apply **least privilege**: only a few people can manage backup policies, and day-to-day administrators cannot delete recovery points. Turn on alerts for failed jobs, stopped protection and deleted items (lesson 5).
- Practise the worst case: a restore with the main account unavailable, using the isolated copy, and record the time taken.

### In practice
- In AWS, set a governance-mode lock on a vault (keeping recovery points between 35 days and a year):

```bash
aws backup put-backup-vault-lock-configuration \
  --backup-vault-name shop-vault --min-retention-days 35 --max-retention-days 365
```

Adding `--changeable-for-days 3` starts compliance mode, which becomes permanent when the three days pass.

- In Azure, open the Recovery Services vault, then **Properties**, and check **Soft delete**, **Immutable vault** and **Multi-user authorization**. Set immutability to enabled first; lock it only after the team has agreed the retention periods in writing.
- Record in the runbook who can approve a Resource Guard request, and test that approval path with a harmless change.

### Common mistakes
- Locking a vault before checking that retention and costs are right, then being stuck with them.
- Keeping the Resource Guard in the same subscription, controlled by the same administrators.
- Backing up everything but never storing a copy outside the production account.
- Treating soft delete as a substitute for immutability. It helps with accidents, but a determined attacker with enough permissions can often shorten or bypass it.
- Skipping the restore test from the protected copy.

### Key terms
- **Immutable backup**: a backup that cannot be changed or deleted before its retention ends.
- **Soft delete**: a safety period during which deleted backups can be recovered.
- **Resource Guard**: an Azure resource, held separately, that requires approval for protected backup operations.
- **Vault Lock**: the AWS Backup setting that enforces retention rules on a vault.
- **Air gap**: separation that keeps a copy out of reach of the main environment's credentials.
