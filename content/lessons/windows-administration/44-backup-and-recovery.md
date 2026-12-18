# Module 44: Backup & Recovery

Every server fails eventually, and people delete files every week. A backup is the only thing that turns a bad day into a short one, but only if it can actually be restored. This module covers the backup types and the numbers that decide how much protection you need, **Windows Server Backup**, **Volume Shadow Copy**, third-party tools such as **Veeam**, restoring files and whole systems, and the habit that matters most: testing your restores.

## Lesson 1: Backup types

A **backup** is a separate copy of data that you can use to get it back after it is lost, deleted, damaged or encrypted by ransomware. Choosing the right type decides how long backups take, how much space they use and how long a restore takes.

{{visual:immutable-backup-ransomware}}

### Key ideas
- A **full backup** copies everything selected. It is the simplest to restore from and the slowest and largest to create.
- An **incremental backup** copies only what changed since the last backup of any kind. It is fast and small, but a restore needs the last full backup plus every incremental after it.
- A **differential backup** copies everything that changed since the last full backup. It grows each day, but a restore needs only the full backup and the latest differential.
- **File-level** backups copy files and folders. **Image-level** (block-level) backups copy whole volumes or the whole machine, so you can rebuild a server from nothing. A **system state** backup captures the parts Windows needs to run, including the registry and boot files, and on a domain controller the Active Directory database.
- Two numbers drive every backup plan. The **recovery point objective (RPO)** is how much data you can afford to lose, measured in time: an RPO of 24 hours means a daily backup is enough. The **recovery time objective (RTO)** is how long the restore may take before the business is hurt.
- The **3-2-1 rule** is a safe default: keep three copies of the data, on two different kinds of storage, with one copy off site or offline. A backup on the same disk as the data, or on a share that ransomware can reach with the same credentials, is not a safe copy.
- Backups hold sensitive data. Encrypt them and limit who can read or restore them.

### In practice
- Ask the data owner two questions before choosing anything: "How much can you afford to lose?" and "How long can you be without it?" Write the answers down as the RPO and RTO.
- A typical pattern for a file server: one full backup a week and incrementals or differentials on the other days, with a copy sent off site.
- Windows Server Backup hides the full, incremental detail from you. After the first full backup it copies only changed blocks, yet each backup is presented as a complete full backup for restoring.
- A quick way to see what a folder holds before you decide what to back up:

```powershell
Get-ChildItem D:\ -Directory | ForEach-Object {
    $size = (Get-ChildItem $_.FullName -Recurse -File -ErrorAction SilentlyContinue |
        Measure-Object Length -Sum).Sum
    [pscustomobject]@{ Folder = $_.Name; SizeGB = [math]::Round($size / 1GB, 2) }
}
```

### Common mistakes
- Never asking what the RPO and RTO are, then discovering after an incident that nobody agreed how much loss was acceptable.
- Keeping the only backup on the same server or the same storage as the data.
- Backing up the files but not the system state, so a rebuilt domain controller or server has nothing to restore from.
- Using a backup account that is a domain admin everywhere, so ransomware that steals it can delete the backups too.

### Key terms
- **Full, incremental, differential**: the three basic backup types.
- **RPO**: recovery point objective, the most data loss that is acceptable.
- **RTO**: recovery time objective, the longest acceptable restore time.
- **3-2-1 rule**: three copies, two media types, one copy off site.

## Lesson 2: Windows Server Backup

**Windows Server Backup** is the backup feature built into Windows Server. It needs no extra licence, supports volumes, system state and bare metal recovery, and is a good fit for small environments and lab practice.

### Key ideas
- It is an optional feature named `Windows-Server-Backup`. It adds the Windows Server Backup console (`wbadmin.msc`), the `wbadmin` command and the `WindowsServerBackup` PowerShell module.
- It backs up whole volumes or chosen folders, the **system state**, and a **bare metal recovery** set that includes everything needed to rebuild the server on new hardware.
- A **scheduled backup** runs once a day or several times a day. The target can be a dedicated disk, a volume, or a network share. A dedicated disk is formatted for backup and hidden from File Explorer, so it is used only for backups.
- A scheduled backup to a **network share** keeps only the latest backup, because each run replaces the one before it. If you need several restore points, back up to a local disk or volume.
- Windows Server Backup is not a full enterprise backup product. It has no central console for many servers, no deduplication across servers and no off-site feature. For a bigger estate, add a third-party tool (Lesson 4).
- Only a member of the **Administrators** or **Backup Operators** group can run backups and restores. Treat both groups as sensitive.

### In practice
- Install the feature:

```powershell
Install-WindowsFeature -Name Windows-Server-Backup
```

- Run a one-time backup of volume `D:` to the volume `E:`:

```powershell
wbadmin start backup -backupTarget:E: -include:D: -quiet
```

- Back up the system state, which a server needs before major changes:

```powershell
wbadmin start systemstatebackup -backupTarget:E: -quiet
```

- Set up a daily backup of `D:` at 9 PM with PowerShell:

```powershell
$policy = New-WBPolicy
$spec = New-WBFileSpec -FileSpec "D:\"
Add-WBFileSpec -Policy $policy -FileSpec $spec
$target = New-WBBackupTarget -VolumePath "E:"
Add-WBBackupTarget -Policy $policy -Target $target
Set-WBSchedule -Policy $policy -Schedule ([datetime]"21:00")
Set-WBPolicy -Policy $policy
```

- Check the result and the next run:

```powershell
Get-WBSummary
Get-WBBackupSet
```

- Use the console (`wbadmin.msc`) for the same job: **Backup Schedule** starts a wizard that asks what to back up, when, and where.

### Common mistakes
- Pointing a scheduled backup at a share and assuming it keeps a week of history. It keeps one copy.
- Choosing a backup disk that is too small, so the oldest restore points are removed sooner than expected.
- Setting up the backup and never looking at it again. A backup that has failed for a month is worse than none, because everyone believes it works.
- Forgetting the system state on a domain controller.

### Key terms
- **Windows Server Backup**: the built-in Windows Server backup feature.
- **`wbadmin`**: the command-line tool for Windows Server Backup.
- **System state**: the data Windows needs to run, backed up as a set.
- **Bare metal recovery**: restoring a whole server onto new or empty hardware.

## Lesson 3: Volume Shadow Copy

The **Volume Shadow Copy Service (VSS)** takes a point-in-time snapshot of a volume while it is in use. Backup tools use it to copy files that are open, and it also powers **Previous Versions**, which lets users recover their own files.

### Key ideas
- A snapshot is a consistent view of the volume at one moment. The volume keeps working, and changed blocks are saved to a **shadow storage** area, so the snapshot costs space only for what changes.
- VSS has three parts. The **requester** (the backup program) asks for a snapshot. A **writer** (one for each application, such as SQL Server or Active Directory) briefly quiesces its data so the snapshot is consistent. A **provider** creates the snapshot, and the built-in one is the system provider.
- A snapshot that includes writers is **application consistent**. Without them it is only **crash consistent**, meaning like the state after a power cut, which many databases need to recover from.
- **Shadow Copies of Shared Folders** use VSS to keep earlier versions of files on a volume. Users see them on the **Previous Versions** tab of a file or folder, and can restore a deleted or overwritten file without calling the help desk.
- By default, shadow copies are taken twice a day, at 7 AM and 12 noon on weekdays. Windows keeps at most 64 per volume, and the oldest are deleted when that limit or the storage limit is reached.
- **Shadow copies are not a backup.** They live on the same disk as the data, so a failed disk, a deleted volume or ransomware that clears them takes both. Use them for quick everyday recovery, and use real backups for disasters.

### In practice
- Enable shadow copies: open the volume's **Properties**, go to the **Shadow Copies** tab, select the volume and choose **Enable**. Then use **Settings** to set the storage limit and schedule.
- List the existing snapshots, the storage in use, and the writers:

```powershell
vssadmin list shadows
vssadmin list shadowstorage
vssadmin list writers
```

- A writer in a failed state is a common reason for backup errors. If one is stuck, restarting its service often clears it.
- Raise the storage limit for `D:` to 20 percent of the volume:

```powershell
vssadmin resize shadowstorage /for=D: /on=D: /maxsize=20%
```

- Take a snapshot now:

```powershell
(Get-WmiObject -List Win32_ShadowCopy).Create("D:\", "ClientAccessible")
```

- Restore a user's file: right-click the folder, choose **Properties**, then **Previous Versions**, pick the date and select **Restore** or **Copy** (copy it elsewhere to be safe).

### Common mistakes
- Treating shadow copies as the backup. They share the disk with the data.
- Leaving the storage limit too small on a busy volume, so the snapshots are deleted within hours.
- Putting the shadow storage for a volume on the same limited disk as a nearly full volume, then watching it run out of space.
- Ignoring writer errors in backup logs because the backup "mostly" works.

### Key terms
- **VSS**: Volume Shadow Copy Service, the Windows snapshot service.
- **Requester, writer, provider**: the three parts of a VSS snapshot.
- **Application consistent**: a snapshot taken with the application's cooperation.
- **Previous Versions**: the Explorer tab that restores earlier versions of files from shadow copies.

## Lesson 4: Third-party backup tools

Windows Server Backup works for one server. When you protect dozens of servers, virtual machines and cloud workloads, you need a product designed for it. Veeam is a common example, and others include Azure Backup, Acronis and Commvault.

### Key ideas
- A third-party tool adds what Windows Server Backup lacks: a **central console** for many machines, **policies** that apply to groups, reports and alerts, **deduplication** and compression, and support for virtual machines, databases and the cloud.
- **Veeam Backup & Replication** is built around a few parts. A **backup server** runs the console and the jobs. A **backup job** says what to protect, when, and where. A **repository** is the storage that holds the backups. **Agents** protect physical servers and workstations, while for virtual machines it works at the hypervisor level.
- For applications such as SQL Server and Active Directory, the tools use **application-aware processing**, which uses VSS so the backup is consistent.
- **Immutable backups** cannot be changed or deleted for a set period, even by an administrator. They are the best defence against ransomware that goes after backups.
- Veeam extends the 3-2-1 rule to **3-2-1-1-0**: add one copy that is offline or immutable, and zero errors after the backups are verified by testing.
- Most tools can **replicate** to a second site or **copy** to cloud storage, which gives you the off-site copy.
- Choose by the need: how many machines, what RPO and RTO, which applications, what budget, and who will run it. The cheapest tool that meets the RPO and RTO and that your team can run reliably is the right one.

### In practice
- Compare options in a simple table before choosing:

| Question | Windows Server Backup | Enterprise tool (for example Veeam) |
|---|---|---|
| Servers it can manage | One at a time | Many, from one console |
| Cost | Included with Windows Server | Licensed |
| Off-site and immutable copies | Manual | Built in or by add-on |
| Virtual machine and application support | Limited | Broad |

- Check the backup account in any tool. It should have only the rights it needs, a unique strong password, and multifactor authentication on the console.
- Keep the backup server and repositories out of the main domain, or tightly restricted, so an attacker who controls the domain cannot reach them.
- Use the vendor's documentation for each product's current setup steps, because interfaces and licences change between versions.

### Common mistakes
- Buying a product for features nobody needs while the basics (testing, off-site copy) are still missing.
- Joining the backup repository to the production domain with the same admin credentials.
- Leaving the backup console open to the whole network.
- Assuming the tool protects the applications consistently without turning on application-aware processing.

### Key terms
- **Repository**: the storage where a backup tool keeps its backups.
- **Backup job**: a saved definition of what to back up, when and where.
- **Immutable backup**: a backup that cannot be changed or deleted until a set date.
- **Application-aware processing**: backing up an application in a consistent state.

## Lesson 5: Restore files and systems

A restore is the reason for the whole exercise. The right restore depends on what was lost: one file, a folder, the system state, a volume or the whole server.

### Key ideas
- Start by working out **what was lost, when it was last good, and where it should come back to**. Restoring over the original location can overwrite newer work, so restore to an **alternate location** first if you are unsure.
- **File and folder recovery** is the most common restore. In Windows Server Backup, choose **Recover**, pick the server, the date and time, the type (Files and folders) and the items. On the options page, choose whether to restore to the original location or another, and whether to restore the **access control list (ACL) permissions** with the files. Keep the permissions on, so users keep the access they had.
- A **volume** or **application** recovery brings back a whole volume or an application's data, such as a SQL database.
- **System state recovery** restores the registry, boot files and, on a domain controller, Active Directory. Restoring Active Directory needs **Directory Services Restore Mode** and care: a normal restore is **non-authoritative**, so the domain controller catches up from its partners, while an **authoritative restore** marks the restored objects as the ones to keep and spread. Plan this with the Active Directory modules.
- **Bare metal recovery** rebuilds a whole server. Boot from the Windows Server installation media or recovery environment, choose **Repair your computer**, then **Troubleshoot**, then **System Image Recovery**, and point it at the backup.
- Before a restore, check the free space, the backup version you pick, who is affected, and whether users should stop writing to the data meanwhile.
- After a restore, check the result, the permissions and that users can reach the data. Then record what you did.

### In practice
- List the backups available:

```powershell
wbadmin get versions
```

- Restore a deleted folder to an alternate location, including subfolders:

```powershell
wbadmin start recovery -version:12/16/2026-21:00 -itemType:File -items:D:\Finance\Budgets -recoveryTarget:D:\Restore -recursive -restoreAllPermissions -quiet
```

- `-restoreAllPermissions` (`-RestoreAllPermissions` in PowerShell) restores the original permissions (ACLs) along with the files. Without it, restored files take the permissions of the folder they are restored into, and users may not be able to open them.
- Use `-overwrite:CreateCopy` to keep both copies when a file with the same name exists, or `-overwrite:Skip` to leave existing files alone.
- Restore from PowerShell by listing the backup sets and starting a file recovery:

```powershell
$set = Get-WBBackupSet | Sort-Object BackupTime | Select-Object -Last 1
Start-WBFileRecovery -BackupSet $set -SourcePath "D:\Finance\Budgets" -TargetPath "D:\Restore" -Recursive -RestoreAllPermissions -Option CreateCopyIfExists
```

- Restore into a different place, check the result, then copy it to the original location or tell the owner where to find it.

### Common mistakes
- Restoring over the original location without checking, and overwriting work done since the backup.
- Leaving permissions out of the restore, so users cannot open the restored files.
- Picking the newest backup without checking whether the data was already damaged, deleted or encrypted when it ran.
- Practising a bare metal recovery for the first time during a real outage.

### Key terms
- **Alternate location**: a different folder or server to restore into, away from live data.
- **Non-authoritative restore**: a restore that lets replication bring the data up to date.
- **Authoritative restore**: a restore that marks restored Active Directory objects as the ones to keep.
- **Directory Services Restore Mode (DSRM)**: the special start mode used to restore Active Directory.

## Lesson 6: Test restores

A backup you have never restored is a hope, not a backup. Test restores prove that the data is there, readable and complete, and that you can recover it within the RTO.

### Key ideas
- Backup jobs report that they **ran**, not that the data can be **recovered**. Only a restore proves it.
- Test on a **schedule** (for example monthly for important systems), and after any big change to the servers, the backup tool or the storage.
- Test **each kind of restore** you may need: a single file, a folder with permissions, a database, the system state, and now and then a full server in an isolated lab network.
- **Measure** the restore time and compare it with the RTO. If it is too slow, change the design, not the target.
- **Verify** the contents: open files, compare file counts and sizes, and compare hashes against the original where it still exists.
- Watch the backup logs and alerts every day, not just at test time. Know when the last good backup was, how much data it holds and what failed.
- **Document** each test: date, what was restored, from which backup, how long it took, who checked it and what went wrong. The record also helps in audits.
- Protect the restore process as well: keep the recovery media, the backup passwords and encryption keys somewhere safe that does not depend on the servers you are recovering.

### In practice
- Check the state of Windows Server Backup:

```powershell
Get-WBSummary
```

Look at `LastSuccessfulBackupTime`, `LastBackupResultHR` (0 means success) and `NextBackupTime`.

- Read the backup log for errors:

```powershell
Get-WinEvent -LogName Microsoft-Windows-Backup -MaxEvents 20 |
    Select-Object TimeCreated, Id, LevelDisplayName, Message
```

- After a test restore of `Finance\Budgets` to `D:\Restore`, compare it with the live copy by hash:

```powershell
$a = Get-ChildItem D:\Restore\Budgets -Recurse -File | Get-FileHash
$b = Get-ChildItem D:\Finance\Budgets -Recurse -File | Get-FileHash
Compare-Object $a $b -Property Hash
```

No output means the two sets match.

- Write a short test record, like this:

| Date | What | From backup | Time taken | Result | Checked by |
|---|---|---|---|---|---|
| 2026-12-17 | Finance\Budgets with permissions | 2026-12-16 21:00 | 14 minutes | Files and ACLs correct | A. Admin |

### Common mistakes
- Trusting a green status and never restoring anything.
- Testing only one easy file and never a full folder, a database or a server.
- Testing once, years ago, and never again after the system changed.
- Keeping the backup encryption key only on the server that was lost.
- Not writing down the result, so no one knows whether the plan works.

### Key terms
- **Test restore**: restoring data on purpose to prove the backup works.
- **Hash**: a fixed-length fingerprint of a file, used to check that two copies match.
- **Restore time**: how long a recovery really takes, to compare with the RTO.
- **Backup verification**: checking that a backup is complete and readable.

## Lesson 7: Immutable and air-gapped backups

Modern ransomware does not stop at your files. It looks for your backups, deletes shadow copies, wipes backup catalogs and encrypts backup shares, so that you have nothing to restore from. An **immutable** backup cannot be changed or deleted for a set time, even by an administrator. An **air-gapped** backup has no live network path to the systems it protects. Either one gives you a copy the attacker cannot reach.

### Key ideas
- An attacker with domain administrator rights can usually reach anything the domain can reach: backup servers, backup shares, the backup console and any disk that is always attached. A backup on the same domain and the same credentials as production is only as safe as production.
- **Immutability** means data is written once and locked for a **retention period** (WORM: write once, read many). Until it expires, no one can change or delete it, and a stolen administrator password does not help.
- Where immutability comes from:
  - **Object storage with object lock**, such as Amazon S3 Object Lock or Azure immutable blob storage (time-based retention or legal hold).
  - A **hardened repository**, for example a Linux backup repository that makes backup files immutable for a set number of days. The backup software runs the lock, and the repository is not joined to your domain.
  - **WORM tape** or a storage appliance with a retention lock.
- **Compliance** modes cannot be shortened by anyone, including the cloud account owner. **Governance** modes let a privileged account remove the lock, which is more convenient and also less safe. Choose on purpose.
- **Air gap** means disconnected: tapes taken out of the library, disks rotated and stored away, or a copy that is reachable only at certain moments through a separate, tightly controlled path. A copy that is always online on the network is not air-gapped, even if it is hard to find.
- The **3-2-1-1-0 rule** extends 3-2-1: **3** copies of the data, on **2** kinds of media, **1** offsite, **1** offline or immutable, and **0** errors after restore tests.
- Separate the **credentials**: backup accounts should not be domain administrators, the backup server should not rely on the domain it protects, and every backup console login needs multi-factor authentication.
- Immutable and air-gapped copies protect against deletion, not against a bad backup. Back up clean data, scan it where you can and still run test restores.
- Immutability has costs: you pay to store data for the whole retention period, and you cannot free space early. Plan the retention and storage size first.
- Windows Server Backup by itself does not make anything immutable. It writes to a disk or share like any other files, so you need the other layers.

### In practice
- Check who can write to the backup share. Ordinary users and the file servers themselves should not have change rights:

```powershell
Get-SmbShareAccess -Name "Backups"
```

- See whether an attacker could remove local restore points, and what exists now:

```powershell
vssadmin list shadows
vssadmin list shadowstorage
```

Shadow copies are on the same volume as the data, so treat them as a convenience, not as protection.

- Set an offsite copy with a retention lock in your backup tool, then verify in the tool or the cloud portal that the lock period is shown on the newest restore point and that deleting it is refused.
- Write down where the offline copy is, who can fetch it, how long it takes to bring back and what keys or passwords it needs, and keep those instructions where they are readable if the domain is gone.
- Add one line to each test restore record (from Lesson 6): which copy it came from (local, offsite immutable or offline). Restore from the immutable or offline copy at least once a year, because it is the copy you will need on the worst day.

### Common mistakes
- Calling a backup "offsite" when it is a disk always connected to the backup server with the same credentials.
- Joining the backup repository to the same domain as production.
- Using one account that is both a domain administrator and a backup administrator, with no multi-factor authentication.
- Setting a retention lock shorter than the time you need to notice an attack. Attackers often wait weeks before encrypting.
- Locking data in a way that can be removed by a compromised cloud administrator, when you meant it to be permanent.
- Never testing a restore from the immutable or offline copy.

### Key terms
- **Immutable backup**: a copy that cannot be changed or deleted until its retention period ends.
- **WORM**: write once, read many; data is written and then locked.
- **Air gap**: no live network connection between the copy and the systems it protects.
- **Object lock**: a cloud storage feature that prevents objects from being deleted or overwritten for a set time.
- **Hardened repository**: a backup storage server set up so backup files are immutable.
- **3-2-1-1-0 rule**: three copies, two media types, one offsite, one offline or immutable, zero errors after testing.
