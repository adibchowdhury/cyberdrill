# Module 44: Backup & Recovery

Every server fails eventually, and people delete files every week. A backup is the only thing that turns a bad day into a short one, but only if it can actually be restored. This module covers the backup types and the numbers that decide how much protection you need, **Windows Server Backup**, **Volume Shadow Copy**, third-party tools such as **Veeam**, restoring files and whole systems, and the habit that matters most: testing your restores.


## Lesson 1: Backup types

On a Monday morning, someone in Northwind's finance team drags the folder `D:\Finance\Budgets` to the wrong place and deletes it. A few weeks later a disk in the file server HQ-FS01 fails. Both events happen to every organisation sooner or later, and the thing that decides whether they cost an hour or a week is the **backup**: a separate copy of data that you can use to get it back after it is lost, deleted, damaged or encrypted by ransomware. This lesson explains the kinds of backup, the two numbers that tell you how much protection a system needs, and a simple rule for where the copies should live. After it you should be able to choose a backup design for a server and defend the choice.

### Full, incremental and differential

A **full backup** copies everything you selected, every time. It is the easiest to understand and the easiest to restore from, because everything you need is in one place. Its drawback is cost: it takes the longest and uses the most space. If HQ-FS01 holds 2 TB, a nightly full backup copies 2 TB nightly, even if only a few files changed.

Two cheaper types copy only what has changed, and they differ in what "changed" means. An **incremental backup** copies what changed since the last backup of any kind. On Wednesday night it copies Wednesday's changes only. Incrementals are small and quick. The price is paid at restore time: to recover Thursday morning you need the last full backup, plus Monday's, Tuesday's and Wednesday's incrementals, applied in order. If any one is missing or damaged, the chain is broken.

A **differential backup** copies everything that changed since the last **full** backup. On Wednesday it copies Monday's, Tuesday's and Wednesday's changes together. Each differential is bigger than the day before, until the next full backup resets it. A restore needs only two pieces: the full backup and the latest differential. So the choice is a trade. Incrementals are the smallest and fastest to take, differentials are quicker and safer to restore, and fulls are the simplest of all.

A common plan for a file server is one full backup a week, with incrementals or differentials on the other days. Some products make this easier for you. Windows Server Backup, covered in the next lesson, copies only changed blocks after the first full backup, but it presents every backup as a complete one when you restore.

### What gets backed up

The second choice is the level at which you copy. A **file-level** backup copies files and folders. It is good for protecting documents, and it lets you restore one file easily. An **image-level** backup copies whole volumes, or the whole machine, block by block. It is bigger, but it lets you rebuild a server from nothing, because the operating system and its settings come back with the data.

Windows adds one more item you must know, the **system state**. This is the set of things Windows needs in order to run, such as the registry, boot files and system files. On a domain controller it also includes the Active Directory database. A server that is rebuilt without its system state is a fresh server with the data on it. On a domain controller that is not good enough.

### Deciding how much protection: RPO and RTO

How often should HQ-FS01 be backed up, and how fast must it come back? The answers come from the business and not from the technology, and two terms record them. The **recovery point objective (RPO)** is how much data you can afford to lose, measured in time. If finance says that losing a day of work is acceptable, the RPO is 24 hours and a nightly backup is enough. If losing an hour hurts, the RPO is one hour and you need backups, or snapshots, every hour. The **recovery time objective (RTO)** is how long the restore may take before the business is hurt. An RTO of four hours rules out a design where rebuilding the server takes two days.

Ask both questions of the data owner before choosing anything, and write the answers down. Without them, nobody has agreed what a successful recovery means, and the first argument about it will happen during an outage.

### Where the copies live

Where a copy sits matters as much as how it is made. Follow the diagram below: a nightly backup goes from the production server to a backup share, and a second copy goes to an immutable offsite store, one that cannot be changed once written. Ransomware from an infected laptop then encrypts the production server and the backup share, because both were reachable from the same network with the same credentials. Only the offsite copy survives, and the server is restored from it.

{{visual:immutable-backup-ransomware}}

The **3-2-1 rule** captures the lesson: keep **three** copies of the data, on **two** different kinds of storage, with **one** copy off site or offline. A backup on the same disk as the data is lost with the disk. A copy on a share that ransomware can reach with the same account is lost with the data. Lesson 7 returns to this in detail. Finally, backups hold everything people wanted to keep, including the sensitive parts, so encrypt them and limit who may read or restore them.

### In practice

- Before choosing anything, ask: "How much can you afford to lose?" and "How long can you be without it?" Record the answers as the RPO and RTO for each system.
- For HQ-FS01, with an RPO of 24 hours and an RTO of four hours, a weekly full backup with nightly incrementals, plus a copy sent off site, fits.
- To decide what to back up and how big the job is, list how much each top-level folder on a volume holds:

```powershell
Get-ChildItem D:\ -Directory | ForEach-Object {
    $size = (Get-ChildItem $_.FullName -Recurse -File -ErrorAction SilentlyContinue |
        Measure-Object Length -Sum).Sum
    [pscustomobject]@{ Folder = $_.Name; SizeGB = [math]::Round($size / 1GB, 2) }
}
```

The command lists each folder in `D:\`, adds up the size of every file inside it, and shows the total in gigabytes. Large, fast-changing folders need the most attention.

### Common mistakes

- Never asking what the RPO and RTO are, then discovering after an incident that nobody agreed how much loss was acceptable.
- Keeping the only backup on the same server or the same storage as the data.
- Backing up the files but not the system state, so a rebuilt domain controller or server has nothing to restore from.
- Using a backup account that is a domain admin everywhere, so ransomware that steals it can delete the backups too.

### Key ideas

- Full backups are simple, incrementals are small, and differentials restore with only two pieces.
- File-level backups protect files; image-level backups can rebuild a whole server; system state carries Windows itself.
- The RPO and RTO come from the business and decide the design.
- The 3-2-1 rule: three copies, two kinds of storage, one off site or offline.

### Key terms

- **Full, incremental, differential**: the three basic backup types.
- **RPO**: recovery point objective, the most data loss that is acceptable.
- **RTO**: recovery time objective, the longest acceptable restore time.
- **System state**: the data Windows needs to run, backed up as a set.
- **3-2-1 rule**: three copies, two media types, one copy off site.

## Lesson 2: Windows Server Backup

Northwind has decided how often HQ-FS01 should be backed up. Now someone has to do it, and the budget for backup software this quarter is zero. **Windows Server Backup** is the feature built into Windows Server for exactly this case. It needs no extra licence, it can back up volumes, the system state and a whole server, and it is a good fit for small environments and for lab practice. This lesson shows what it can and cannot do, how to set up a one-time and a scheduled backup, and how to check that the backup is working. You should finish able to protect a single server with it and know when it stops being enough.

### What the feature gives you

Windows Server Backup is an optional feature, named `Windows-Server-Backup`. Installing it adds three tools that do the same work in different ways: the Windows Server Backup console (`wbadmin.msc`), the `wbadmin` command-line tool, and the `WindowsServerBackup` PowerShell module, whose cmdlets start with `WB`, such as `New-WBPolicy`. Pick the one that suits the job. The console is best for learning, and PowerShell and `wbadmin` are best for scripts and repeatable setups.

It can back up whole volumes or chosen folders, the **system state**, and a **bare metal recovery** set. Bare metal recovery means everything needed to rebuild the server onto new or empty hardware: all critical volumes plus the system state. Only members of the **Administrators** or **Backup Operators** groups may run backups and restores, so treat both groups as sensitive, because anyone who can restore can also read everything that was backed up.

### Where the backup goes

The target you pick changes how the backup behaves. A **dedicated disk** is the most common choice for scheduled backups. Windows formats it for backups only and hides it from File Explorer, so nobody saves files on it by accident. A **volume** on another disk is also possible. A **network share** is possible too, but with a catch: a scheduled backup to a share keeps only the latest backup, because each run replaces the one before. If you want several restore points, such as last night, the night before and last week, back up to a local disk or volume.

The target must also be bigger than the data. Windows keeps as many restore points as fit and deletes the oldest ones first when space runs out. A disk that is too small gives you a short history without telling you.

### What it does not do

Windows Server Backup works one server at a time. It has no central console for many servers, no deduplication across servers and no off-site or immutable copy feature. Those gaps are fine for one file server in a small office. They are a problem for fifty servers, which is when a third-party product earns its cost (Lesson 4). It also makes no decisions on your behalf, so a backup that fails raises no alarm unless you look for one. Think of it as a dependable tool for a small job, with the watching left to you.

### Setting it up

There are two ways to run a backup. A **one-time backup** runs now, for example before a risky change. A **scheduled backup** runs on a timer, and it is the one that protects you day to day. For a scheduled backup in PowerShell you build a **policy**, an object that collects what to back up, where to put it and when to run, and then you apply it. The policy is only stored when the last command, `Set-WBPolicy`, runs.

The system state needs special thought. Back it up before major changes, and always on a domain controller. On a domain controller the system state includes the Active Directory database, which is why a backup that has only files is not a backup of that server.

### Checking the result

After the first run, check it. `Get-WBSummary` shows when the last backup ran and whether it worked, and `Get-WBBackupSet` lists the restore points that exist. Set a reminder to look, or collect the results centrally, because Windows Server Backup raises no alert of its own. A useful habit is to check two things each morning: that the last success time is from last night, and that the number of restore points is what you expect. A restore-point count that stops growing, or a disk that fills sooner than planned, shows a problem long before a restore fails. The Windows event log also records each backup, which Lesson 6 uses to read errors.

### In practice

Install the feature:

```powershell
Install-WindowsFeature -Name Windows-Server-Backup
```

Run a one-time backup of volume `D:` to volume `E:`, without asking questions:

```powershell
wbadmin start backup -backupTarget:E: -include:D: -quiet
```

Back up the system state, which a server needs before major changes:

```powershell
wbadmin start systemstatebackup -backupTarget:E: -quiet
```

Set up a daily backup of `D:` at 9 PM with PowerShell. The first line creates an empty policy, the next two add the volume to it, the next two add the target, then the schedule is set and the policy is saved:

```powershell
$policy = New-WBPolicy
$spec = New-WBFileSpec -FileSpec "D:\"
Add-WBFileSpec -Policy $policy -FileSpec $spec
$target = New-WBBackupTarget -VolumePath "E:"
Add-WBBackupTarget -Policy $policy -Target $target
Set-WBSchedule -Policy $policy -Schedule ([datetime]"21:00")
Set-WBPolicy -Policy $policy
```

Check the result and the list of restore points:

```powershell
Get-WBSummary
Get-WBBackupSet
```

The console does the same job through **Backup Schedule**, a wizard that asks what to back up, when, and where.

### Common mistakes

- Pointing a scheduled backup at a share and assuming it keeps a week of history. It keeps one copy.
- Choosing a backup disk that is too small, so the oldest restore points are removed sooner than expected.
- Setting up the backup and never looking at it again. A backup that has failed for a month is worse than none, because everyone believes it works.
- Forgetting the system state on a domain controller.

### Key ideas

- The feature is free and works through a console, `wbadmin` and the `WB` cmdlets.
- It can back up volumes, folders, the system state and a bare metal recovery set.
- A scheduled backup to a share keeps only the latest copy; a local disk keeps several.
- It manages one server at a time and offers no off-site or immutable copy.
- Always check the results yourself.

### Key terms

- **Windows Server Backup**: the built-in Windows Server backup feature.
- **`wbadmin`**: the command-line tool for Windows Server Backup.
- **Backup policy**: the saved set of what to back up, where and when.
- **Bare metal recovery**: restoring a whole server onto new or empty hardware.

## Lesson 3: Volume Shadow Copy

A backup of HQ-FS01 runs at 9 PM, but at that moment someone still has `Budget2027.xlsx` open and a database is in the middle of writing. If the backup program simply copied the files one by one, it would skip the open file or capture a database that was half written. The **Volume Shadow Copy Service (VSS)** solves this. It takes a **snapshot** of a volume, a view of it frozen at one moment, while the volume stays in use. Backup programs read from the snapshot instead of from the live files. The same technology also lets users get back their own deleted files, through a feature called Previous Versions. After this lesson you should be able to explain how a snapshot is made, set up shadow copies for a file share and say clearly why they are not a backup.

### How a snapshot works

The volume does not stop and nothing is copied up front. When a snapshot is taken, Windows notes the state of the volume at that instant. From then on, whenever a block of data on the volume is about to be changed, the old version is first saved to an area called **shadow storage**. The snapshot is therefore the live volume, with the saved old blocks put back where they belong. A snapshot costs space only for what changes after it is made, so it is cheap to create, and it can be made in seconds on a busy server. Take HQ-FS01 at 21:00. The snapshot starts empty. When someone edits `Budget2027.xlsx` at 21:05, the blocks being replaced are first copied into shadow storage. The backup program, reading the snapshot, still sees the file exactly as it was at 21:00, whatever people do to the live file afterwards.

Three parts take part, and it helps to know their names because they appear in error messages. The **requester** is the program that asks for the snapshot, usually a backup program. A **writer** belongs to an application, such as SQL Server or Active Directory. When a snapshot is requested, the writer briefly makes sure its data is in a clean state, finishing writes and flushing what is in memory. A **provider** creates the snapshot, and Windows has a built-in one.

The result depends on the writers. A snapshot made with the cooperation of the writers is **application consistent**: the database in it can be opened as if it had been shut down properly. A snapshot made without them is only **crash consistent**, like the disk after a sudden power cut. Many databases can recover from that, but it is a weaker guarantee. A writer in a failed state is a very common cause of backup errors.

### Shadow copies for users

VSS can also keep snapshots of a file server's volumes on a schedule, a feature called **Shadow Copies of Shared Folders**. Users then see **Previous Versions** in the Properties of any file or folder on the share. If someone deletes or overwrites a file on Monday, they can open Previous Versions on Tuesday, choose Monday's version and restore it without calling the help desk.

By default, the schedule takes a shadow copy twice on weekdays, at 7 AM and at noon. Windows keeps at most 64 shadow copies per volume. When that limit is reached, or the storage limit you set is full, the oldest copies are deleted. On a busy volume with a small limit, the whole history can be gone within a day, so choose the limit deliberately. A good approach is to look at how much data the volume changes in a typical day, multiply by the number of days of history you want, and set the limit above that. The command `vssadmin list shadowstorage`, shown below, tells you how much space is in use now, so you can adjust with real numbers.

### Why shadow copies are not a backup

Shadow storage sits on a volume of the same server, usually the same disk as the data. If the disk fails, the data and its snapshots are lost together. If the volume is deleted or damaged, so are they. Ransomware that gets administrator rights can delete all shadow copies with one command, and commonly does. For this reason shadow copies are a convenience for quick, everyday recovery of a file, and the real protection against a disaster comes from backups kept somewhere else.

### In practice

To turn on shadow copies, open the volume's **Properties**, go to the **Shadow Copies** tab, select the volume and choose **Enable**. Use **Settings** to set the storage limit and the schedule.

List the existing snapshots, the storage they use, and the state of the writers:

```powershell
vssadmin list shadows
vssadmin list shadowstorage
vssadmin list writers
```

Read the last output for any writer whose state is not stable. If one is stuck, restarting the service of the application it belongs to often clears it.

Raise the storage limit for `D:` to 20 percent of the volume:

```powershell
vssadmin resize shadowstorage /for=D: /on=D: /maxsize=20%
```

Take a snapshot now. This uses the older WMI cmdlet, which exists in Windows PowerShell 5.1 but not in PowerShell 7:

```powershell
(Get-WmiObject -List Win32_ShadowCopy).Create("D:\", "ClientAccessible")
```

To restore a user's file, right-click the folder, choose **Properties**, then **Previous Versions**, pick the date and select **Restore**, or **Copy** to put it somewhere else first, which is safer.

### Common mistakes

- Treating shadow copies as the backup. They share the disk with the data.
- Leaving the storage limit too small on a busy volume, so the snapshots are deleted within hours.
- Putting the shadow storage for a volume on the same limited disk as a nearly full volume, then watching it run out of space.
- Ignoring writer errors in backup logs because the backup "mostly" works.

### Key ideas

- A snapshot is a frozen view of a volume, kept by saving the blocks that change into shadow storage.
- The requester asks, writers make applications consistent, and a provider makes the snapshot.
- Previous Versions lets users restore their own files from scheduled shadow copies.
- Shadow copies live with the data, so they never replace backups.

### Key terms

- **VSS**: Volume Shadow Copy Service, the Windows snapshot service.
- **Shadow storage**: the space where a volume keeps the old blocks for its snapshots.
- **Requester, writer, provider**: the three parts of a VSS snapshot.
- **Application consistent**: a snapshot taken with the application's cooperation.
- **Previous Versions**: the Explorer tab that restores earlier versions of files from shadow copies.

## Lesson 4: Third-party backup tools

Northwind started with one file server and Windows Server Backup. A year later it has thirty servers, a Hyper-V cluster, a SQL Server database and some workloads in the cloud. Logging on to each server to check a backup is no longer practical, and nobody can say at a glance which machines were protected last night. This is the point at which companies buy a backup product built for the job. Veeam Backup & Replication is a widely used example, and others include Azure Backup, Acronis and Commvault. This lesson explains what such a product adds, how its parts fit together using Veeam as the example, and how to choose without overspending. It teaches the ideas that apply to every product, not the click path of one version, because the screens change from release to release.

### What a backup product adds

Windows Server Backup works well for one server. A backup product adds the things that appear only at scale. A **central console** shows every protected machine and the result of every job. **Policies** apply the same settings to groups of machines, so a new server gets protected by joining a group instead of being set up by hand. Reports and **alerts** tell you when a job fails, so you do not have to go and look. **Deduplication** and compression store repeated data once, which cuts the space needed. And support for virtual machines, databases and cloud services means these are backed up in their own consistent ways.

### How the pieces fit: the Veeam example

Most products have the same four ideas under different names. In Veeam, a **backup server** runs the console and schedules the work. A **backup job** is a saved definition of what to protect, when to run and where to put the result. A **repository** is the storage that holds the backups, which might be a disk array, a file server or cloud storage. And the machines being protected are reached in one of two ways. For virtual machines, the product works at the hypervisor level, so nothing needs installing inside each VM. For physical servers and workstations, a small **agent** program is installed on each one.

Because applications such as SQL Server and Active Directory must be backed up in a clean state, products use **application-aware processing**, which calls VSS (Lesson 3) so that the snapshot is application consistent. It is an option that must be turned on and given the right credentials. If it is left off, the job still shows green and the backup is only crash consistent.

### Off-site, replication and immutability

A backup product also helps with the part of the 3-2-1 rule that is hardest by hand. Most can **copy** backups to another repository or to cloud storage, which gives you the off-site copy. Many can **replicate** a virtual machine to a second site so that it can be started there. And many can store backups as **immutable** copies that nobody can change or delete during a set period, not even an administrator. Veeam describes a **3-2-1-1-0** rule, which adds one copy that is offline or immutable, and zero errors after the backups are verified by testing. Lesson 7 looks at immutability in detail.

### Choosing a tool

Start from the requirements, not from the product list. How many machines are there, and of what kinds? What RPO and RTO does the business need? Which applications must be backed up consistently? What is the budget, and who will run the product every day? The cheapest tool that meets the RPO and RTO, and that your team can operate reliably, is the right one. A tool with a hundred features that nobody understands protects less than a simple one that is checked every morning.

### Protecting the backup system itself

A backup server holds a copy of everything, which makes it a target, and attackers know it. An attacker who controls the domain will go looking for it. Give the backup account only the rights it needs, a unique long password, and multifactor authentication on the console. Keep the backup server and its repositories out of the production domain, or tightly restricted, so that stealing a domain administrator's password does not open the backups too. Treat the backup server like a domain controller: patch it promptly, log who signs in, and do not use it for anything else.

### In practice

Compare options in a table before you decide:

| Question | Windows Server Backup | Enterprise tool (for example Veeam) |
| --- | --- | --- |
| Servers it can manage | One at a time | Many, from one console |
| Cost | Included with Windows Server | Licensed |
| Off-site and immutable copies | Manual | Built in or by add-on |
| Virtual machine and application support | Limited | Broad |

Then check three things in any product you inherit: that application-aware processing is on for database servers, that the backup account is not a domain administrator, and that the console is reachable only from an admin network. Use the vendor's documentation for each product's current setup steps, because interfaces and licences change between versions.

### Common mistakes

- Buying a product for features nobody needs while the basics (testing, off-site copy) are still missing.
- Joining the backup repository to the production domain with the same admin credentials.
- Leaving the backup console open to the whole network.
- Assuming the tool protects the applications consistently without turning on application-aware processing.

### Key ideas

- Backup products add central management, policies, alerts, deduplication and wide platform support.
- The parts are a backup server, jobs, repositories and either agents or hypervisor-level access.
- Application-aware processing uses VSS to make database and directory backups consistent.
- Choose by RPO, RTO, applications, budget and who will run it.
- The backup system needs its own separate, tightly controlled access.

### Key terms

- **Repository**: the storage where a backup tool keeps its backups.
- **Backup job**: a saved definition of what to back up, when and where.
- **Agent**: a small program on a physical server that lets the backup tool protect it.
- **Immutable backup**: a backup that cannot be changed or deleted until a set date.
- **Application-aware processing**: backing up an application in a consistent state.

## Lesson 5: Restore files and systems

A backup exists to be restored, and a restore is not one job but several, depending on what was lost. Back at Northwind, the finance team's deleted `D:\Finance\Budgets` is a single folder. A failed disk in HQ-FS01 means a volume. A domain controller that will not start means the system state, and a destroyed server means a bare metal recovery. Each uses a different method, and each has ways to make things worse. This lesson walks through them from smallest to largest, with the care each one needs. After it you should be able to choose the right kind of restore for a problem and carry it out without overwriting good data.

### Before you restore anything

Three questions come first: **what was lost, when was it last good, and where should it come back to?** The second one matters more than it seems. If a file was encrypted by ransomware on Tuesday, last night's backup contains the encrypted file, and you need the one from before Tuesday. Check the date the damage began, then pick the newest backup from before it.

The third question protects you from your own restore. If you restore over the original location, any file that changed since the backup is overwritten, and you cannot undo it. When you are unsure, restore to an **alternate location** first, look at the result, and then copy what you need back. Also check that there is enough free space, who is affected, and whether users should stop writing to the data while you work.

### Restoring files and folders

This is the most common restore. In the Windows Server Backup console you choose **Recover**, pick the server, the date and time of the backup, the type (**Files and folders**) and the items. On the options page you decide whether to restore to the original location or another, what to do when a file already exists, and whether to restore the **access control list (ACL) permissions** with the files.

Keep the permissions on, which is the default with `wbadmin` and `Start-WBFileRecovery` (both have a switch to turn it off) and a choice in the console. An ACL (Module 13) says who may open a file. If you leave it out, the restored files take the permissions of the folder they land in, and the people who had access may not be able to open them. For a finance folder, restoring the data without its permissions can even expose it to people who should not see it.

When a file with the same name exists, you choose between keeping both copies, skipping the existing one or overwriting it. Keeping both is the safe default when you are unsure.

### Restoring volumes and applications

A **volume** recovery brings back a whole volume, which you do after a disk failure when the entire volume was lost. An **application** recovery brings back an application's data, such as a SQL database, through the application's own VSS writer, so the application comes back consistent. Both overwrite what is there, so decide beforehand that the current state is not worth keeping. Where possible, recover to a different server or a new volume first, check the result, and only then switch users over. That way a mistake in the restore does not destroy whatever was still readable on the failed volume.

### System state and Active Directory

A **system state** restore brings back the registry, boot files and system files and, on a domain controller, the Active Directory database. A domain controller is restored in **Directory Services Restore Mode (DSRM)**, a special start mode in which Active Directory is not running, so that its database can be replaced.

There are two kinds of restore, and the difference matters. A **non-authoritative** restore is the default. The domain controller comes back with old data, then asks its partner domain controllers for everything that changed since, and catches up. Use it to repair a broken server. An **authoritative** restore marks chosen restored objects as the ones to keep, so they spread to the other controllers and replace newer deletions. Use it when something was deleted by mistake from the whole directory, such as an organisational unit. It is risky, so plan it with the Active Directory modules and never improvise it during an outage.

### Bare metal recovery

When a server is gone, **bare metal recovery** rebuilds it from its backup onto new or empty hardware. Start the machine from the Windows Server installation media, choose **Repair your computer**, then **Troubleshoot**, then **System Image Recovery**, and point it at the backup. It takes a long time, and it fails in unfamiliar ways the first time. Typical surprises are storage drivers that the recovery environment does not have, new hardware with different disks, and a backup disk that must be attached before the wizard starts. That is why you should practise it in a lab and never meet it for the first time in a real outage.

### After the restore

Check the result. Open some files, check the permissions, make sure users can reach the data, and look at the folder in the way the users do. Then record what you did, which backup you used and what was restored. Tell the person who asked what came back and, just as important, what did not: changes made after the backup are gone, and the owner needs to know to redo them. A restore that is finished but not explained leaves people hunting for work that no longer exists.

### In practice

List the backups that exist, with their version identifiers:

```powershell
wbadmin get versions
```

Restore the deleted folder to an alternate location, with its subfolders and permissions. The `-version` value comes from the list above:

```powershell
wbadmin start recovery -version:12/16/2026-21:00 -itemType:File -items:D:\Finance\Budgets -recoveryTarget:D:\Restore -recursive -quiet
```

`wbadmin` restores the original ACLs along with the files by default. Adding `-notRestoreAcl` would turn that off, so the files would inherit permissions from the destination folder, which you rarely want. `Start-WBFileRecovery` also restores ACLs by default and has the matching switch `-NoRestoreAcl` to turn that off, so the next command leaves it out. Use `-overwrite:CreateCopy` to keep both copies when a name clashes, or `-overwrite:Skip` to leave existing files alone.

The same job in PowerShell takes the newest backup set and starts a file recovery:

```powershell
$set = Get-WBBackupSet | Sort-Object BackupTime | Select-Object -Last 1
Start-WBFileRecovery -BackupSet $set -SourcePath "D:\Finance\Budgets" -TargetPath "D:\Restore" -Recursive -Option CreateCopyIfExists
```

Check the restored folder, then copy it to its original location or tell the owner where it is.

### Common mistakes

- Restoring over the original location without checking, and overwriting work done since the backup.
- Leaving permissions out of the restore, so users cannot open the restored files.
- Picking the newest backup without checking whether the data was already damaged, deleted or encrypted when it ran.
- Practising a bare metal recovery for the first time during a real outage.

### Key ideas

- Work out what was lost, when it was last good and where it should come back to.
- Restore to an alternate location first when unsure, and keep permissions with the files.
- Volumes and applications come back through their own recovery types.
- System state on a domain controller needs DSRM; non-authoritative is the default and authoritative is a planned exception.
- Bare metal recovery rebuilds a whole server, and needs practice.

### Key terms

- **Alternate location**: a different folder or server to restore into, away from live data.
- **ACL**: the list that says who may open a file or folder.
- **Non-authoritative restore**: a restore that lets replication bring the data up to date.
- **Authoritative restore**: a restore that marks restored Active Directory objects as the ones to keep.
- **Directory Services Restore Mode (DSRM)**: the special start mode used to restore Active Directory.

## Lesson 6: Test restores

Northwind's backup job for HQ-FS01 has shown "Success" every morning for two years. Then a disk fails, and the restore reveals that the backup target was full for the last eleven months and the job had been writing empty sets. Every status page was green, and none of it meant the data could be recovered. A job result tells you that the program ran. Only a **test restore** tells you that the data can come back. This lesson explains how to test, how often, what to check and how to keep records, so that on the day you need the backup you already know that it works and how long it takes. By the end you should be able to design a simple restore-testing routine for a server.

### Why a green status is not proof

A backup can report success and still be useless. The files might be copied but corrupted. The job might have backed up the wrong folders after someone moved the data. The encryption key might be lost. A database might have been copied while it was mid-write. The backup might be complete but take eighteen hours to restore when the business can wait four. None of these shows up in a job log, but all of them show up in a restore. So the rule for every backup is the same: it counts as working only after you have restored from it.

### What to test and how often

Test on a **schedule** instead of when you remember, and put the dates in the team's calendar. Monthly is reasonable for important systems, and less often for the rest. Also test after any large change to the servers, the backup software or the storage, because a change is the usual way a working backup breaks.

Test each **kind** of restore you may need, not just the easy one. A single file proves little. Include a whole folder with its permissions, a database, the system state, and now and then a full server rebuilt on an isolated lab network, where it cannot clash with the live one. Rotate through them so that each is tested at least a few times a year. For HQ-FS01 that could mean a folder restore with permissions every month, the system state twice a year, and a full rebuild in the lab once a year. Choose files for the test at random, because a hand-picked file that you know is fine proves very little.

### Measuring and verifying

Time every test. The restore time is a real measurement to compare with the **RTO** you agreed (Lesson 1). If the numbers do not match, change the design, for example faster storage, a different backup type or a closer copy, and do not simply change the target to match.

Then check that what came back is right. Open some files. Compare the number of files and their sizes. Where the original still exists, compare **hashes**, which are fingerprints of a file's contents that differ if even one byte differs. Matching hashes mean the restored copy is identical to the original.

### Watching every day

Testing is monthly, but watching is daily. Look at the backup results each morning, or send them to somewhere that raises an alert. Know when the last good backup ran, how big it was, and what failed. A sudden drop in backup size is often the first sign that something is no longer being backed up. A job that suddenly takes much longer, or much less time, is worth a look too. Make the check someone's named duty, because a task that belongs to everyone is done by no one. If your tool can mail or message a summary, use that, and make sure a missing summary also counts as a warning.

### Keeping records and the means to restore

Write down each test: the date, what was restored, from which backup, how long it took, who checked it and what went wrong. The record shows how the plan is performing, and it is useful in audits. It also shows what to improve.

Finally, protect the restore itself. If the backup is encrypted, the key must be stored somewhere that does not depend on the server you are recovering. The same goes for the recovery media, the backup passwords and the instructions. A perfect backup without its key is a locked box. Print or store the keys separately, and test that the person on call can actually find them without the help of the lost server.

### In practice

Check the state of Windows Server Backup:

```powershell
Get-WBSummary
```

Look at `LastSuccessfulBackupTime`, `LastBackupResultHR` (0 means success) and `NextBackupTime`. An old last-success time is the first thing to chase.

Read the backup log for errors:

```powershell
Get-WinEvent -LogName Microsoft-Windows-Backup -MaxEvents 20 |
    Select-Object TimeCreated, Id, LevelDisplayName, Message
```

After a test restore of `Finance\Budgets` into `D:\Restore`, compare it with the live copy by hash:

```powershell
$a = Get-ChildItem D:\Restore\Budgets -Recurse -File | Get-FileHash
$b = Get-ChildItem D:\Finance\Budgets -Recurse -File | Get-FileHash
Compare-Object $a $b -Property Hash
```

No output means the two sets match. If files changed since the backup, differences are expected and you judge them by hand.

Write a short test record, like this:

| Date | What | From backup | Time taken | Result | Checked by |
| --- | --- | --- | --- | --- | --- |
| 2026-12-17 | Finance\Budgets with permissions | 2026-12-16 21:00 | 14 minutes | Files and ACLs correct | A. Admin |

### Common mistakes

- Trusting a green status and never restoring anything.
- Testing only one easy file and never a full folder, a database or a server.
- Testing once, years ago, and never again after the system changed.
- Keeping the backup encryption key only on the server that was lost.
- Not writing down the result, so no one knows whether the plan works.

### Key ideas

- A job result shows that the backup ran; only a restore shows it can be recovered.
- Test on a schedule and after changes, and cover each kind of restore.
- Measure the restore time against the RTO and verify contents, with hashes where possible.
- Watch results daily and keep a written record of each test.
- Keep keys, media and instructions where the lost server cannot take them down.

### Key terms

- **Test restore**: restoring data on purpose to prove the backup works.
- **Hash**: a fixed-length fingerprint of a file, used to check that two copies match.
- **Restore time**: how long a recovery really takes, to compare with the RTO.
- **Backup verification**: checking that a backup is complete and readable.

## Lesson 7: Immutable and air-gapped backups

Modern ransomware does not stop at your files. Before it encrypts them it looks for your backups: it deletes shadow copies, wipes backup catalogs and encrypts backup shares, so that you have nothing to restore from and paying the ransom looks like the only way out. This lesson explains why an ordinary backup is exposed, and the two defences that put a copy beyond the attacker's reach: **immutable** backups, which cannot be changed or deleted for a set time even by an administrator, and **air-gapped** backups, which have no live network path to the systems they protect. You should finish able to explain how each works and check that a backup really has the protection people say it has.

### Why backups are a target

An attacker who gains domain administrator rights can usually reach whatever the domain can reach: the backup server, the backup shares, the console, and any disk that is always attached. A backup that shares the production domain and the same credentials is only as safe as production. This is the situation in the diagram in Lesson 1: the nightly backup share was encrypted along with the server. The only copy that survived was the one the attacker's account could not change.

The defence is to make at least one copy that does not depend on the attacker's mistakes or on any account they could steal.

### Immutability

**Immutability** means data is written once and then locked for a **retention period**. This is also called **WORM**, write once, read many. Until the period ends, nobody can change or delete the data, so a stolen administrator password is no help to an attacker. When the period ends, the data can be deleted as normal.

There are three common ways to get it. **Object storage with object lock** is a cloud feature: Amazon S3 Object Lock and Azure immutable blob storage both let you set a retention period on stored objects, or a legal hold that keeps them until someone removes it. A **hardened repository** is a backup server, often Linux, set up so that the backup software makes its files immutable for a number of days, and the server is deliberately kept out of your domain. **WORM tape** and some storage appliances give the same effect with a retention lock built into the hardware.

The lock comes in strengths. In a **compliance** mode nobody can shorten or remove the lock, not even the owner of the cloud account. In a **governance** mode a privileged account can remove it. Governance is more convenient, and it is also less safe, because an attacker who takes that privileged account can remove it too. Choose on purpose, and know which one you set.

### Air gaps

An **air gap** means the copy is disconnected: tapes taken out of the library and stored elsewhere, disks that are rotated and kept away, or a copy that is reachable only at certain moments through a separate, tightly controlled path. The important word is *no live path*. A copy that is always online, even if it is hard to find, is not air-gapped. An attacker who is patient will find it.

Air-gapped copies are slower to use and need people to handle them, but they protect against things immutability alone does not, such as an attack through the backup software itself.

### The 3-2-1-1-0 rule and separate credentials

These two ideas extend the 3-2-1 rule from Lesson 1 to **3-2-1-1-0**: **three** copies, on **two** kinds of media, **one** off site, **one** offline or immutable, and **zero** errors after restore tests. The last number is the one people forget.

Separate the credentials too. Backup accounts should not be domain administrators. The backup server should not depend on the domain it protects. And every login to a backup console needs multifactor authentication. A locked copy protects against deletion, but it does not help if the attacker can instead quietly alter the backup settings so that nothing new gets saved.

### What immutability does not do

Immutable and air-gapped copies protect against deletion, not against a bad backup. If you back up data that is already encrypted or infected, you lock that bad data away. So back up clean data, scan it where you can, and still run test restores (Lesson 6). Immutability also has a cost: you pay to store the data for the whole retention period, and you cannot free the space early. Work out the retention and the storage size before you turn it on. Windows Server Backup by itself makes nothing immutable. It writes to a disk or share like any other files, so you need one of the other layers.

### In practice

Check who can write to the backup share. Ordinary users and the file servers themselves should not have change rights:

```powershell
Get-SmbShareAccess -Name "Backups"
```

See which local restore points exist and how much room they take. Shadow copies are on the same volume as the data, so treat them as a convenience, not protection:

```powershell
vssadmin list shadows
vssadmin list shadowstorage
```

In your backup tool, set an offsite copy with a retention lock, then check in the tool or the cloud portal that the lock period is shown on the newest restore point and that an attempt to delete it is refused.

Write down where the offline copy is, who can fetch it, how long it takes to bring back and what keys or passwords it needs. Keep those instructions where they can be read if the domain is gone. Add one line to each test restore record from Lesson 6, saying which copy it came from (local, offsite immutable or offline), and restore from the immutable or offline copy at least once a year, because it is the copy you will need on the worst day.

### Common mistakes

- Calling a backup "offsite" when it is a disk always connected to the backup server with the same credentials.
- Joining the backup repository to the same domain as production.
- Using one account that is both a domain administrator and a backup administrator, with no multi-factor authentication.
- Setting a retention lock shorter than the time you need to notice an attack. Attackers often wait weeks before encrypting.
- Locking data in a way that can be removed by a compromised cloud administrator, when you meant it to be permanent.
- Never testing a restore from the immutable or offline copy.

### Key ideas

- Ransomware attacks backups first, so at least one copy must be out of reach of stolen admin rights.
- Immutability locks data for a retention period; compliance mode cannot be shortened, governance mode can.
- An air gap means no live network path to the copy.
- 3-2-1-1-0 adds an offline or immutable copy and zero errors after testing.
- Locked copies still need clean data, separate credentials and test restores.

### Key terms

- **Immutable backup**: a copy that cannot be changed or deleted until its retention period ends.
- **WORM**: write once, read many; data is written and then locked.
- **Air gap**: no live network connection between the copy and the systems it protects.
- **Object lock**: a cloud storage feature that prevents objects from being deleted or overwritten for a set time.
- **Hardened repository**: a backup storage server set up so backup files are immutable.
- **3-2-1-1-0 rule**: three copies, two media types, one offsite, one offline or immutable, zero errors after testing.
