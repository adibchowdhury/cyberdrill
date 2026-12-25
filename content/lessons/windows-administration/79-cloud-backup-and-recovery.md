# Module 79: Cloud Backup & Recovery

Backups are only worth what you can restore from them. Azure gives Windows administrators two related services: **Azure Backup**, which keeps copies of data so you can get it back, and **Azure Site Recovery**, which keeps a copy of a running workload ready to start in another place if the first one fails. This module covers how each works, where backups are stored, how to protect virtual machines and files, and how to prove a recovery plan works before you need it. The example throughout is Fabrikam, a company with a file server, an application server called `vm-app01` and a database, all running as virtual machines in the Azure region East US.

## Lesson 1: Azure Backup

On Monday morning a Fabrikam accountant deletes a folder of client spreadsheets by mistake and does not notice until Wednesday. Nothing is broken, the server is healthy, and the disks are fine. The only way to get the folder back is a copy made before the mistake. That is the job of a backup, and this lesson explains how Azure Backup does it, what you decide before turning it on, and why a backup is a different thing from a second live copy of your data.

### What Azure Backup is

**Azure Backup** is Microsoft's cloud backup service. It copies data from Azure virtual machines, on-premises servers, file shares, databases and other sources into Azure storage, keeps the copies for as long as you tell it to, and lets you restore from them. You do not buy or manage backup hardware. The copies live in a **vault**, an Azure resource that holds backup data, and Azure replicates the data for durability. The next lesson covers vaults in detail.

Each time a backup runs it produces a **recovery point**, which is a saved version of the data at one moment that you can restore from. If Fabrikam backs up its file server every night, then on Wednesday the vault holds recovery points for Tuesday, Monday, Sunday and so on. The accountant's folder exists in Sunday's recovery point, so you restore from that one. Backups after the first copy only the data that changed since the previous run, so they are quicker and smaller than the first, and they still let you restore a whole machine as it was on any retained day.

### What Azure Backup can protect

The service covers several kinds of data. It protects Azure VMs, Azure Files shares, SQL Server and SAP HANA databases running inside VMs, Azure managed disks and blobs. It also protects on-premises Windows machines, either with the **Microsoft Azure Recovery Services (MARS) agent** installed on the machine, or through Microsoft Azure Backup Server (MABS), a server that collects backups from several on-premises machines. Which tool you use depends on what you are protecting, which is why the later lessons separate VMs from files.

### Policies: when, and for how long

A **backup policy** is the set of rules for a protected item: when backups run and how long each recovery point is kept. A policy might say "back up daily at 22:30, keep daily points for 30 days, keep one weekly point for 12 weeks and one monthly point for 12 months". Keeping older points costs storage, so you balance cost against how far back you might need to go. Do not choose the numbers by habit. Ask what the business needs and what the law requires. Some records must be kept for years, while for others a month is plenty.

Cost follows these choices. Azure Backup is billed on the size of the instances you protect and on the backup storage they use. A longer retention period or a larger protected machine costs more. Billing for a VM starts after its first successful backup and continues as long as any backup data for it remains in the vault, even if you stop protecting it.

### RPO and RTO: the two questions to ask first

Before choosing any policy, ask two questions about each workload, because they decide everything else. The first is how much data you can afford to lose, measured in time. This is the **recovery point objective (RPO)**. If Fabrikam's file server can lose one day of changes without serious harm, a nightly backup meets an RPO of 24 hours. If the database may lose at most 15 minutes of orders, you need far more frequent backups, using the database-aware backup that Azure Backup provides for SQL Server and SAP HANA. The second question is how long the business can be without the service. This is the **recovery time objective (RTO)**. Backup frequency decides RPO, but the RTO depends on the restore method: restoring a few files takes minutes, while rebuilding a large machine from the vault can take hours. If the RTO is shorter than a restore can deliver, backup alone is not enough, and Lesson 4 introduces the service that fills the gap.

### Backup is not replication

New administrators often say "the disk is mirrored, so it is backed up". It is not. **Replication** copies changes to another place continuously, which is excellent for keeping a service running if hardware fails. But replication copies mistakes as well. If the accountant deletes the folder, the delete is replicated within seconds, and the second copy is empty too. If ransomware encrypts the files, the copy is encrypted. A backup differs because it keeps older versions you can go back to. You need to be able to do that, so replication never replaces backup.

### In practice

- Decide the RPO and RTO for each workload first, then choose a policy that fits. A file server that can lose a day of changes needs a daily backup. A database that can lose 15 minutes needs more frequent log backups.
- In the Azure portal, search for **Business Continuity Center** (the successor to Backup center) to see what is protected across your subscriptions and what is not.
- Check the state of backups from PowerShell with the Az module. The first line signs you in, the second finds the vault, and the third lists the backup jobs from the last day with their status:

```powershell
Connect-AzAccount
$vault = Get-AzRecoveryServicesVault -Name "rsv-prod-eastus" -ResourceGroupName "rg-backup"
Get-AzRecoveryServicesBackupJob -VaultId $vault.ID -From (Get-Date).AddDays(-1).ToUniversalTime()
```

### Common mistakes

- Assuming a replicated or mirrored disk is a backup. It copies mistakes as well.
- Choosing a retention period without asking what the business or the law needs.
- Never checking that backup jobs succeeded. A failed job produces no recovery point.
- Protecting the servers but forgetting the data that sits in file shares, SaaS apps or databases.

### Key ideas

- A backup produces recovery points, which are versions of data you can restore from.
- A policy sets the schedule and retention; RPO and RTO decide what the policy must achieve.
- RPO is how much data you can lose; RTO is how long you can be down.
- Replication keeps a live copy and also copies mistakes, so it does not replace backup.

### Key terms

- **Recovery point**: a saved version of data you can restore.
- **Backup policy**: the schedule and retention rules for backups.
- **RPO**: how much data loss is acceptable, measured in time.
- **RTO**: how long a service may stay unavailable.
- **MARS agent**: the agent that backs up files and folders from Windows machines to Azure.

## Lesson 2: Recovery Services vaults

Backups raise a security question that is easy to miss. If the backups sit where an administrator, or an attacker who has stolen an administrator's account, can delete them, then they protect you only until that person has a bad day. Fabrikam wants its copies stored somewhere separate from the machines they protect, hard to delete, and visible only to the right people. The Azure resource that does this is the vault. This lesson explains what a Recovery Services vault is, the choices you make when you create one, and the protections that keep backups safe from mistakes and from ransomware.

### What a vault is

A **Recovery Services vault** is the Azure resource that stores backup data and recovery points. It also holds the backup policies and the security settings that apply to the data. It is a normal Azure resource, so it belongs to one subscription and one resource group, and it has a region. The region matters: a vault protects items in its own region, so a VM in East US must be backed up to a vault in East US. A common first-day error is creating the vault in a different region and then finding that the VM does not appear in the list of machines to protect.

Azure has two vault types. A Recovery Services vault is used for Azure VMs, SQL Server in VMs, Azure Files and on-premises machines. A newer **Backup vault** is used for some other workloads, such as Azure Disks, Blobs and PostgreSQL databases. When you plan, check which type your workload needs.

### Choosing storage redundancy

The vault stores your data in Azure storage, and you choose how many copies Azure keeps and where. **Locally redundant storage (LRS)** keeps copies within one data centre. **Zone-redundant storage (ZRS)** spreads them across availability zones, which are separate buildings in one region, so the loss of a building does not lose the data. **Geo-redundant storage (GRS)** keeps a further copy in the paired region, a second region Microsoft pairs with the first, hundreds of miles away. A geo-redundant vault can also support **cross-region restore**, which lets you restore into the paired region if the primary region is unavailable.

Make this choice before you protect anything. Once items are protected in the vault, the setting cannot be changed without extra steps. Many teams discover after the first backup has run that they wanted geo-redundancy, so decide up front. Higher redundancy costs more, so the answer depends on the workload: a test server might be fine on LRS, while Fabrikam's database deserves GRS.

### Protection against deletion

Three features protect backups from being removed. **Soft delete** keeps deleted backup data for a retention period, which is 14 days by default and can be extended up to 180 days, so that an accidental or malicious delete can be reversed. In Azure's public regions Microsoft now enforces soft delete and it cannot be switched off, but you should know it exists, since older documents and habits describe turning it off. The first 14 days cost nothing extra, and a longer period is charged as normal backup storage.

**Immutable vaults** go further. Once immutability is enabled, recovery points cannot be deleted before they expire, and on a Recovery Services vault the policy retention cannot be reduced below the immutability period. If you lock the setting, it can never be turned off, so read the options carefully before you lock it. That is the control that defeats a ransomware attacker who gets control of an administrator account and tries to delete the backups before encrypting the servers. **Multi-user authorisation (MUA)** adds a second person: risky vault operations require approval from a separate security owner, using an Azure resource called a Resource Guard. Each layer assumes the one before might be bypassed.

### Who can do what

Access to a vault is controlled by Azure role-based access control (RBAC), which gives people roles over resources. Three built-in roles matter here: **Backup Reader** can view backups, **Backup Operator** can run backups and restores, and **Backup Contributor** can also manage policies and protection. Give people the lowest role that does their work. A help desk technician who restores files for users needs Backup Operator, not Contributor on the whole vault.

Vaults can also use **private endpoints**, which let backup traffic travel over your private network instead of the public internet, and **encryption** with keys that Microsoft manages or that you manage yourself.

One vault for everything is simple but means one set of permissions and one redundancy setting. Fabrikam instead uses a vault per environment, such as production and test, so permissions and retention can differ and an accident in test cannot touch production backups.

### In practice

- Create a vault and set its redundancy before protecting anything. The first command creates it, and the last sets geo-redundant storage:

```powershell
New-AzRecoveryServicesVault -Name "rsv-prod-eastus" -ResourceGroupName "rg-backup" -Location "eastus"
$vault = Get-AzRecoveryServicesVault -Name "rsv-prod-eastus"
Set-AzRecoveryServicesBackupProperty -Vault $vault -BackupStorageRedundancy GeoRedundant
```

- Open the vault in the portal and check **Properties** for **Soft Delete** and **Immutability**. Turn on immutability, and confirm **Cross Region Restore** if you need it.
- Use one vault for each environment or compliance boundary, such as production and test, rather than one vault for everything.

### Common mistakes

- Creating the vault in a different region from the machines it should protect.
- Leaving the default redundancy without deciding, then discovering you need geo-redundancy after the first backup has run.
- Giving a wide Contributor role on the vault to everyone who does backups.
- Assuming soft delete alone stops a determined attacker; use immutability and multi-user authorisation for important data.

### Key ideas

- A Recovery Services vault stores backup data, policies and security settings, in one region.
- Choose LRS, ZRS or GRS before protecting anything, because changing it later is hard.
- Soft delete, immutability and multi-user authorisation protect backups from deletion by mistake or attack.
- RBAC roles (Reader, Operator, Contributor) control who can view, restore or manage.

### Key terms

- **Recovery Services vault**: the Azure resource that stores backup data and policies.
- **Soft delete**: a safety period during which deleted backups can be restored.
- **Immutable vault**: a vault whose recovery points cannot be removed or shortened early.
- **GRS**: geo-redundant storage, which keeps a copy in the paired region.
- **Cross-region restore**: restoring from the paired region when the primary region is unavailable.

## Lesson 3: Back up VMs and files

Fabrikam has two things to protect. The application server `vm-app01` is an Azure virtual machine, and the file server holds the accounting team's documents. The first is best protected as a whole machine, the second as files and folders. They use different tools but the same vault and the same policy ideas. This lesson walks through both, explains what "consistent" means for a backup, and shows how to get back a single file without restoring everything.

### How an Azure VM is backed up

You can enable backup for an Azure VM from the VM's page or from the vault, choosing a policy. The first time a backup runs on a running VM, Azure Backup installs a small extension inside it. On Windows this is the VMSnapshot extension, so you do not set up an agent by hand. At each scheduled run the service takes a **snapshot**, a point-in-time image of the VM's disks, and then copies the data in the snapshot to the vault. The snapshot is quick and does not interrupt the machine, and the copy to the vault happens afterwards. The first backup copies everything, and later ones copy only the blocks that changed, so the daily run is much smaller. Backup of a VM's disks happens in parallel, and a daily backup normally finishes within 24 hours.

### What "consistent" means

A snapshot can capture a disk at an awkward moment. Imagine the database on the VM is halfway through writing a transaction when the snapshot is taken. Restored later, the database could find half a transaction on disk. Azure Backup describes three levels of consistency. An **application-consistent** backup asks Windows to prepare first. On Windows, Azure Backup uses the Volume Shadow Copy Service (VSS), which tells VSS-aware applications to finish writing and flush what they hold in memory to disk before the snapshot is taken. The restored machine starts cleanly with the applications in a good state. This is the default and what you want for databases and anything that writes constantly.

If some VSS writers fail, the result is **file-system consistent**: all files are captured at the same moment, but applications may need to repair themselves on start. A **crash-consistent** backup captures only what was already on disk, like the state after a sudden power loss. It is used when the VM was stopped at backup time, when the other methods fail, or when you choose agentless backups. The machine then boots and runs a disk check. Most modern applications recover from this, but it is the weakest guarantee. In the job details, check which kind of recovery point you got.

### Ways to restore a VM

Restoring offers several choices, and which one you pick depends on what went wrong. **Create a new VM** builds a fresh machine from a recovery point, which is safe because it leaves the original alone. **Restore disks** puts the disks in a storage account so you can build a machine from them yourself. **Replace existing disks** swaps the damaged machine's disks for the restored ones, which is useful when the VM itself is fine but its data is wrong. **File recovery** mounts the recovery point on a machine so you can copy out single files, without restoring the whole VM.

### Files and folders on a Windows server

For files and folders on a Windows machine, on-premises or in a VM, you use the **MARS agent**. You install it, register the machine with the vault using vault credentials, and choose the folders and the schedule. The agent copies the changes to the vault, and you can restore individual files later. When you set it up you choose an encryption **passphrase**, which encrypts the backup before it leaves the machine. **Keep the passphrase somewhere safe, and not on the server it protects**, such as in Azure Key Vault or a company password manager. If the server is lost and the passphrase is lost with it, the backup data cannot be decrypted, and Microsoft cannot recover it for you. You can regenerate a passphrase only while the machine is still registered with the vault. Azure Files shares are protected differently: Azure Backup manages share snapshots from the vault, with no agent.

MARS has controls for bandwidth and time windows, so that backups do not crowd out daytime traffic on a small office link.

Azure charges by the size of the data protected. A VM's temporary disk is not included in backup, but large data disks full of scratch files are. Exclude folders nobody needs, and give databases a database-aware backup in addition to the VM backup, because a VM backup cannot offer point-in-time recovery of a database from its transaction log.

### In practice

- Enable backup for an Azure VM with a policy. The first two lines find the vault and the policy, and the last turns protection on for `vm-app01`:

```powershell
$vault = Get-AzRecoveryServicesVault -Name "rsv-prod-eastus"
$policy = Get-AzRecoveryServicesBackupProtectionPolicy -Name "DefaultPolicy" -VaultId $vault.ID
Enable-AzRecoveryServicesBackupProtection -ResourceGroupName "rg-app" -Name "vm-app01" `
    -Policy $policy -VaultId $vault.ID
```

- Run a backup now instead of waiting for the schedule, then watch its job: use **Backup now** on the VM's backup page, or `Backup-AzRecoveryServicesBackupItem`.
- Restore a single file: in the portal, open the VM's **Backup > File Recovery**, pick a recovery point, download the script and run it on the machine to mount the volumes, copy the file, then unmount.
- On a file server, install the MARS agent, choose **Schedule Backup**, select the folders and set a retention. Store the encryption passphrase in a secrets manager or a safe.

### Common mistakes

- Backing up a VM and never doing a test restore, so you do not know it works.
- Losing the MARS passphrase, or keeping it only on the server being protected.
- Enabling backup on a machine with large scratch disks, paying to protect data nobody needs.
- Leaving databases on a VM with only a VM-level backup when the database team needs point-in-time restore. Use a database-aware backup as well.

### Key ideas

- VM backup takes a snapshot using an extension, then copies changed data to the vault.
- Application-consistent backups are the best; file-system and crash-consistent are fallbacks.
- You can restore a new VM, restore disks, replace disks or recover single files.
- The MARS agent protects files and folders and needs a passphrase that you must store safely.

### Key terms

- **Snapshot**: a point-in-time image taken by the platform before data is moved to the vault.
- **Application-consistent**: a backup that captured applications in a clean, recoverable state.
- **Crash-consistent**: a backup of only what was on disk, like the state after a power cut.
- **MARS agent**: the Azure Recovery Services agent that backs up files and folders from Windows machines.
- **File recovery**: restoring single files from a VM recovery point without restoring the whole VM.
- **Passphrase**: the secret that encrypts MARS backup data and is needed to restore it.

## Lesson 4: Azure Site Recovery

Suppose the whole East US region has an outage at 9:00 on a Tuesday. Fabrikam's backups are safe in the vault, but restoring a dozen machines from them takes hours, and the business wanted to be running within one. Backups answer "can I get my data back", not "can I be running again quickly". **Azure Site Recovery (ASR)** answers the second question. It replicates running machines to another location and lets you start them there when the first location is down. This lesson explains how it works, what it costs, and what you must plan beyond the replication itself.

### How ASR differs from backup

Backup keeps a long history of recovery points and is slow to restore. ASR keeps a continuously updated copy of the running machine and starts quickly, but keeps only a short history. They solve different problems, which is why critical systems usually have both: backup to go back to yesterday's version, ASR to be running again within the hour. ASR can replicate Azure VMs from one Azure region to another, and it can also replicate on-premises VMware and Hyper-V machines and physical servers into Azure.

### How replication works

When you enable replication for an Azure VM, ASR installs the Mobility service extension on it and registers the VM. From then on, disk writes are copied continuously: first into a cache storage account in the source region, so that production is barely affected, and then on to replica managed disks in the target region. The target machine does **not** exist as a running VM during this time. Only the replica disks exist, so you pay mainly for storage, not for a second set of servers. The VMs are created from those disks when you fail over.

ASR takes snapshots and builds **recovery points** from them. By default it creates a crash-consistent recovery point every five minutes. You can also ask for application-consistent points at a chosen frequency, which are more thorough but take longer and put more load on the VM. By default recovery points are kept for one day, and you can lengthen that, at extra storage cost. So ASR gives a low RPO, with the copy only minutes behind, and a low RTO, because there is nothing to copy back before starting. Do not confuse these short-lived points with backup history, since a deletion or ransomware encryption also replicates.

### Recovery plans

Machines rarely start in any order. Fabrikam's web server needs the application server, and the application server needs the database. A **recovery plan** groups machines and orders their start-up, for example the database first, then the application servers, then the web servers. It can also run scripts and pause for a manual step, such as a person confirming the database is healthy before the next group starts. Write one plan per application, not one per VM, so that a failover brings up a working system and not a pile of machines.

### Failover and failback

**Failover** is the act of starting the machines at the recovery site, from a chosen recovery point. After a real failover you **commit** it, confirming the chosen point, and later you **reprotect** the VMs so replication runs in the opposite direction. When the original region recovers, a **failback** returns the workload to it, and replication is reversed again so the original region is protected once more. Until you reprotect, the workload running in the recovery region has no second copy anywhere, so do not leave that step for next month.

### What replication does not do for you

Replicating disks is the easy half. A machine that starts in the recovery region still needs a **network** there: a virtual network, subnets, IP address plans, DNS changes, and load balancer or gateway settings. If the plan does not cover them, the VMs boot into a network where they cannot reach each other or the users. ASR can create default target resources, but you should design them, not accept defaults you have never looked at. Decide how users will find the application in its new location, which usually means DNS records that change as part of the plan.

You also need a **vault** in the target region for ASR, permissions to create resources there, enough quota for the VM sizes you need, and healthy replication. Check replication health regularly, since a warning left for weeks means your recovery points are stale.

ASR costs money for every replicated machine, so tier your workloads. Critical systems get ASR and backup. Less critical systems get backup only, accepting a longer restore. Fabrikam puts its database and application server in ASR and the file server in backup alone.

### In practice

- In the portal, open a VM's **Disaster recovery** page, choose the target region, and review the replication settings before enabling.
- Use PowerShell to see replicated items and their health. This lists each replicated machine with its protection state and replication health:

```powershell
Get-AzRecoveryServicesAsrReplicationProtectedItem -ProtectionContainer $container |
    Select-Object FriendlyName, ProtectionState, ReplicationHealth
```

- Decide which workloads need ASR and which need only backup, and write recovery plans for each application, not one for every VM.

### Common mistakes

- Treating ASR as a replacement for backup. A deletion or ransomware encryption also replicates.
- Replicating VMs but never planning the target network, so the failed-over VMs start with no way to reach each other or users.
- Forgetting DNS and IP changes in the recovery plan.
- Leaving replication health in a warning state for weeks.

### Key ideas

- ASR replicates running machines continuously to another region and starts them there on failover.
- During replication only disks exist in the target, so cost is mostly storage.
- Recovery points are short-lived; ASR does not replace long-term backup.
- Recovery plans order the start-up; failover, commit, reprotect and failback form the life cycle.
- The target network, DNS and permissions must be planned in advance.

### Key terms

- **Azure Site Recovery**: the service that replicates machines for disaster recovery.
- **Recovery plan**: an ordered group of machines and steps for a failover.
- **Failover**: switching workloads to the recovery site.
- **Failback**: returning workloads to the original site afterwards.
- **Mobility service**: the component that captures disk writes for replication.

## Lesson 5: Test a failover

A disaster recovery plan that has never been run is only a hope. Fabrikam's plan might fail for a boring reason: a DNS record nobody wrote down, a service that does not start on its own, a network rule that blocks the database. You want to find those problems on a quiet Thursday, not during the real outage. A **test failover** starts the replicated machines in an isolated network so you can prove they work, while production carries on untouched. This lesson explains how to run one, what counts as passing, and how a real failover differs.

### What a test failover does

A test failover creates VMs in the recovery region from a recovery point you choose, and places them in a virtual network you specify. Replication from the source continues throughout, and the production machines are neither stopped nor changed. You then check the test machines, and afterwards clean them up. Think of it as a fire drill that does not close the building.

You pick the recovery point. **Latest processed** uses the most recent point that Site Recovery has already processed, so it starts fastest. **Latest** processes all the data received first, so it loses the least data but takes longer. **Latest app-consistent** uses the newest application-consistent point. For a test, any of these is fine, and trying different ones shows you the trade-off between RPO and RTO.

### Why the network must be isolated

Put the test machines in a separate network, not production. The copies have the same names, addresses and settings as the live machines. If the test copy of the application server can reach the live database, it could write test data to it, send duplicate emails, or conflict over IP addresses. Microsoft recommends choosing a non-production network for the drill. In the test network you can still add a small client machine to try the application, which is how you check it properly.

### What a pass looks like

A machine that merely powers on has not passed. Work through the application the way a user would. Do the VMs boot and show healthy? Do services start without help? Can a test user sign in, open a record and save a change? Are DNS names resolving to the test machines? Is the data recent enough for your RPO? Write down each problem you find: a missing DNS record, a service set to manual start, a firewall rule that existed only in the source region.

Measure the time as well. From the moment someone decides to fail over to the moment the application works for a user, how long did it take? That figure is your real RTO, and it is often longer than the number everyone assumed. Compare it with the business's target and note the gap.

After the test, run **Cleanup test failover**. This deletes the test VMs and lets you save notes about what you observed. Skipping it leaves the machines running and costing money, and it blocks the next test. Recording the notes at this point means the lessons are captured before anyone forgets them.

Skipping tests is how plans rot. Test after significant changes to the application or network, and at least once or twice a year for critical systems. An untouched plan goes out of date as servers are added and addresses change. A new VM that nobody added to replication, or a new subnet that the recovery network does not have, will only show up when you rehearse. Put the test in the calendar as a recurring event with an owner, and treat a failed test as useful: it found a problem while there was still time to fix it.

### How a real failover differs

A **planned failover** is used when you know in advance that you will move, for example before expected storms. It shuts down the source machines first and synchronises the last changes, so no data is lost. Microsoft documents a separate planned failover option for on-premises Hyper-V machines. For Azure VMs replicated between regions, you get the same effect by ticking **Shut down machine before beginning failover** and choosing the **Latest** recovery point, which processes all data received before it starts. An **unplanned failover** is for when the source is already gone: you start from the latest available recovery point and accept losing whatever had not yet replicated. After a real failover you **commit** it, and then **reprotect** the VMs so that they replicate back toward the original region, ready for failback.

Finally, keep a short **runbook**. It says who decides to fail over, who runs the recovery plan, who tells the users, and where the credentials are kept. In a real outage, people should not have to work out who is in charge.

### In practice

- Run a test failover in the portal: open the replicated item or the recovery plan, select **Test failover**, choose the recovery point and the isolated network, and watch the jobs.
- Check the application from a test client: sign in, open a record, save a change. Note the elapsed time.
- Run **Cleanup test failover**, record your notes, and list the fixes before the next test.

```powershell
# Start a test failover for one replicated item into an isolated network
$item = Get-AzRecoveryServicesAsrReplicationProtectedItem -ProtectionContainer $container -Name "vm-app01"
Start-AzRecoveryServicesAsrTestFailoverJob -ReplicationProtectedItem $item `
    -Direction PrimaryToRecovery -AzureVMNetworkId $testVnetId
```

The `-Direction PrimaryToRecovery` option says you are testing a failover from the source to the recovery region, and `-AzureVMNetworkId` is the ID of the isolated network the test machines will join.

### Common mistakes

- Running the test failover into the production network, which can disrupt live systems.
- Forgetting to clean up the test, leaving VMs running and costing money.
- Treating a successful boot as a successful test without checking the application.
- Never recording how long the failover took, so the RTO is a guess.

### Key ideas

- A test failover starts copies in an isolated network without touching production.
- Pass means the application works for a user, not just that the VM booted.
- Record the elapsed time; it is your real RTO.
- Always run the cleanup, and write notes while the test is fresh.
- Real failovers are planned or unplanned, then committed, reprotected and failed back.

### Key terms

- **Test failover**: a rehearsal that starts replicated machines in an isolated network.
- **Cleanup test failover**: deleting the test machines after a test.
- **Planned failover**: a failover where the source is shut down cleanly first and the last changes are synchronised, losing no data.
- **Commit**: confirming a real failover so the chosen recovery point is final.
- **Reprotect**: reversing replication so the recovery site protects the machines and failback is possible.
- **Runbook**: the written steps and responsibilities for a failover.
