# Module 79: Cloud Backup & Recovery

Backups are only worth what you can restore from them. Azure gives Windows administrators two related services: **Azure Backup**, which keeps copies of data so you can get it back, and **Azure Site Recovery**, which keeps a copy of a running workload ready to start in another place if the first one fails. This module covers how each works, where backups are stored, how to protect virtual machines and files, and how to prove a recovery plan works before you need it.

## Lesson 1: Azure Backup

**Azure Backup** is Microsoft's cloud backup service. It copies data from Azure virtual machines, on-premises servers, file shares, databases and more into Azure storage, and lets you restore it later.

### Key ideas
- A **backup** is a point-in-time copy of data. A **recovery point** is one such copy that you can restore from.
- Azure Backup can protect Azure VMs, Azure Files shares, SQL Server and SAP HANA running in VMs, Azure Disks and Blobs, and on-premises Windows machines through the **Microsoft Azure Recovery Services (MARS) agent** or Microsoft Azure Backup Server (MABS).
- You do not manage backup storage hardware. Data is stored in a vault and replicated for durability.
- A **backup policy** sets when backups run and how long recovery points are kept (for example daily for 30 days, weekly for 12 weeks, monthly for 12 months).
- **RPO** (recovery point objective) is how much data you can afford to lose, which backup frequency must meet. **RTO** (recovery time objective) is how long you can be down, which the restore method must meet.
- Backup is not the same as replication. Replication copies changes continuously to another place, so it also copies a deletion or ransomware encryption. A backup keeps older versions you can go back to.
- Costs depend on the size of protected instances and the amount of backup storage used.

### In practice
- Decide the RPO and RTO for each workload first, then choose a policy that fits. A file server that can lose a day of changes needs a daily backup. A database that can lose 15 minutes needs more frequent log backups.
- In the Azure portal, search for **Backup center** (or Business Continuity Center) to see what is protected across your subscriptions and what is not.
- Check the state of backups on a machine from PowerShell with the Az module:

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

### Key terms
- **Recovery point**: a saved version of data you can restore.
- **Backup policy**: the schedule and retention rules for backups.
- **RPO**: how much data loss is acceptable, measured in time.
- **RTO**: how long a service may stay unavailable.

## Lesson 2: Recovery Services vaults

A **Recovery Services vault** is the Azure resource that stores backup data and recovery points, and that holds the backup policies and security settings that apply to them.

### Key ideas
- A vault belongs to one subscription, resource group and region. A vault protects items in its own region; for a VM, the vault must be in the same region as the VM.
- **Backup Vault** is a newer, separate vault type used for some workloads (for example Azure Disks, Blobs and PostgreSQL). Recovery Services vaults are used for Azure VMs, SQL in VMs, Azure Files and on-premises machines.
- **Storage redundancy** is chosen before you protect anything and cannot be changed once items are protected without extra steps. Options are **locally redundant (LRS)**, **zone-redundant (ZRS)** and **geo-redundant (GRS)**. GRS also keeps a copy in the paired region and can support **cross-region restore**.
- **Soft delete** keeps deleted backup data for a period (14 days by default, and extendable) so an accidental or malicious delete can be reversed. Keep it on.
- **Immutable vaults** stop anyone from reducing retention or removing recovery points early, even a global admin. This protects against ransomware that targets backups.
- **Multi-user authorisation (MUA)** adds a second approver for risky operations on the vault, using Azure Resource Guard.
- Access to a vault is controlled by Azure RBAC. Built-in roles include **Backup Contributor**, **Backup Operator** and **Backup Reader**. Use the lowest one that works.
- Vaults support **private endpoints** so backup traffic stays on your private network, and **encryption** with Microsoft-managed or customer-managed keys.

### In practice
- Create a vault and set its redundancy before protecting anything:

```powershell
New-AzRecoveryServicesVault -Name "rsv-prod-eastus" -ResourceGroupName "rg-backup" -Location "eastus"
$vault = Get-AzRecoveryServicesVault -Name "rsv-prod-eastus"
Set-AzRecoveryServicesBackupProperty -Vault $vault -BackupStorageRedundancy GeoRedundant
```

- Open the vault in the portal and check **Properties** for **Soft Delete** and **Immutability**. Turn on both, and confirm **Cross Region Restore** if you need it.
- Use one vault for each environment or compliance boundary, such as production and test, rather than one vault for everything, so permissions and retention can differ.

### Common mistakes
- Creating the vault in a different region from the machines it should protect.
- Leaving the default redundancy without deciding, then discovering you need geo-redundancy after the first backup has run.
- Giving a wide Contributor role on the vault to everyone who does backups.
- Turning off soft delete to save a little storage, then losing backups to a mistaken delete.

### Key terms
- **Recovery Services vault**: the Azure resource that stores backup data and policies.
- **Soft delete**: a safety period during which deleted backups can be restored.
- **Immutable vault**: a vault whose recovery points cannot be removed or shortened early.
- **GRS**: geo-redundant storage, which keeps a copy in the paired region.

## Lesson 3: Back up VMs and files

Two common jobs are protecting whole Azure virtual machines and protecting files and folders on Windows servers. They use different tools but the same vault and policy ideas.

### Key ideas
- For an **Azure VM**, you enable backup from the VM or the vault. Azure Backup installs a small extension and takes a **snapshot**; it then moves the data to the vault. No agent needs to be set up by hand.
- A VM backup is **application-consistent** on Windows when the VSS service can quiesce applications, and **crash-consistent** when it cannot. Application-consistent is what you want for databases.
- Restore options for a VM include **create a new VM**, **restore disks** (then build a VM from them), **replace existing disks**, and **file recovery** that mounts the recovery point so you can copy out single files.
- For **files and folders on a Windows machine** (on-premises or in a VM), install the **MARS agent**, register the machine with the vault, then choose what to back up and the schedule. Data is encrypted with a passphrase you set.
- **Save the passphrase safely.** Without it, you cannot restore MARS data, and Microsoft cannot recover it for you.
- **Azure Files** shares are protected by share snapshots, managed by Azure Backup from the vault.
- The initial backup copies everything; later backups copy only changes, so they are faster and smaller.
- Bandwidth, time windows and throttling settings in the MARS agent keep backups from crowding out daily traffic.

### In practice
- Enable backup for an Azure VM with a policy:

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
- Losing the MARS passphrase.
- Enabling backup on a machine with a huge temporary disk, paying to protect data nobody needs. Exclude temporary and scratch disks where you can.
- Leaving databases on a VM with only a VM-level backup when the database team needs point-in-time restore. Use a database-aware backup as well.

### Key terms
- **Snapshot**: a point-in-time image taken by the platform before data is moved to the vault.
- **Application-consistent**: a backup that captured applications in a clean, recoverable state.
- **MARS agent**: the Azure Recovery Services agent that backs up files and folders from Windows machines.
- **File recovery**: restoring single files from a VM recovery point without restoring the whole VM.

## Lesson 4: Azure Site Recovery

**Azure Site Recovery (ASR)** is a disaster recovery service. It replicates running machines to a second location and lets you start them there when the first location is down. It is different from backup: it aims for a fast restart, not a long history.

### Key ideas
- ASR can replicate **Azure VMs to another Azure region**, **VMware and Hyper-V machines and physical servers to Azure**, and so on.
- Replication is continuous, so the copy is seconds to minutes behind, giving a low RPO. Recovery is fast, giving a low RTO.
- ASR keeps **recovery points** for a short time (a few days) to let you roll back to before a problem. It does not replace long-term backup.
- During replication, the target machine is **not running** and you pay mainly for storage. The VMs are created when you fail over.
- A **recovery plan** groups machines and orders their start-up, for example database first, then application servers, then web servers. It can run scripts and pause for manual steps.
- **Failover** switches workloads to the recovery site. **Failback** (reprotect, then fail over again) returns them to the original site when it is healthy.
- Planning must include **networking**: the target needs a virtual network, subnets, IP address plans, DNS changes and load balancer or gateway settings that suit the recovery site.
- ASR also needs the correct **vault** (in the target region), permissions, and the **Mobility service** on non-Azure machines.

### In practice
- In the portal, open a VM's **Disaster recovery** blade, choose the target region, and review the replication settings before enabling.
- Use PowerShell to see replicated items and their health:

```powershell
Get-AzRecoveryServicesAsrReplicationProtectedItem -ProtectionContainer $container |
    Select-Object FriendlyName, ProtectionState, ReplicationHealth
```

- Decide which workloads need ASR and which need only backup. Tier them: critical systems get ASR plus backup; less critical systems get backup only.
- Write recovery plans for each application, not one for every VM.

### Common mistakes
- Treating ASR as a replacement for backup. A deletion or ransomware encryption also replicates.
- Replicating VMs but never planning the target network, so the failed-over VMs start with no way to reach each other or users.
- Forgetting DNS and IP changes in the recovery plan.
- Leaving replication health in a warning state for weeks.

### Key terms
- **Azure Site Recovery**: the service that replicates machines for disaster recovery.
- **Recovery plan**: an ordered group of machines and steps for a failover.
- **Failover**: switching workloads to the recovery site.
- **Failback**: returning workloads to the original site afterwards.

## Lesson 5: Test a failover

A disaster recovery plan that has never been tested is only a hope. A **test failover** starts the replicated machines in an isolated network so you can prove they work, without affecting production.

### Key ideas
- A **test failover** creates VMs from a recovery point in a separate, isolated virtual network. Replication to the recovery site continues, and production stays untouched.
- The test network must be **isolated** from production so duplicate machines do not conflict with the live ones, for example on IP addresses or by talking to the production database.
- After the test, you run **cleanup test failover**, which deletes the test VMs and records notes about the test.
- A test checks that machines **boot**, services start, and the application works for a user. A VM that merely powers on is not a pass.
- Test regularly: after major changes, and at least once or twice a year for critical systems. Record the actual recovery time and compare it with the RTO.
- A **planned failover** (used for known events) shuts down the source and replicates the last changes before starting the target. An **unplanned failover** starts from the latest available recovery point when the source is already gone.
- After a real failover, **commit** the failover, and **reprotect** the VMs so they replicate back to the original region, ready for failback.
- Keep a runbook: who decides to fail over, who runs it, and who tells users.

### In practice
- Run a test failover for a recovery plan in the portal (**Recovery plan > Test failover**), pick the isolated network and the recovery point, then watch the jobs.
- Check the application from a test client: sign in, open a record, save a change.
- Run the cleanup, then write down the results.

```powershell
# Start a test failover for one replicated item into an isolated network
$item = Get-AzRecoveryServicesAsrReplicationProtectedItem -ProtectionContainer $container -Name "vm-app01"
Start-AzRecoveryServicesAsrTestFailoverJob -ReplicationProtectedItem $item `
    -Direction PrimaryToRecovery -AzureVMNetworkId $testVnetId
```

- Review the results with the application owner and list fixes (missing DNS records, services that did not start) before the next test.

### Common mistakes
- Running the test failover into the production network, which can disrupt live systems.
- Forgetting to clean up the test, leaving VMs running and costing money.
- Treating a successful boot as a successful test without checking the application.
- Never recording how long the failover took, so the RTO is a guess.

### Key terms
- **Test failover**: a rehearsal that starts replicated machines in an isolated network.
- **Cleanup test failover**: deleting the test machines after a test.
- **Commit**: confirming a real failover so the chosen recovery point is final.
- **Reprotect**: reversing replication so the recovery site protects the machines and failback is possible.
