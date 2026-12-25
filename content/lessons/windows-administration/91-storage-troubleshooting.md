# Module 91: Storage Troubleshooting

Storage problems are among the most serious a Windows administrator meets, because the data on the disk is often the one thing that cannot be rebuilt. A failing drive, a full volume, a corrupted file system or a slow disk each look different and need different handling. This module teaches you to recognise disk failures early, deal with capacity problems, repair a damaged file system with chkdsk, find the cause of slow storage, and recover data without making a bad situation worse. One server runs through the whole module: FS02, a Windows Server 2025 file server whose `D:` volume holds the departmental shares, is nearly full, and has started to log disk errors.

## Lesson 1: Disk failures

On Monday morning a user tells you that opening files from `\\fs02\finance` sometimes takes half a minute, and that one spreadsheet would not open at all. Nothing is down. This is how disk failure often begins: quietly, with a few slow reads and an odd error. By the end of this lesson you should be able to explain how disks fail, find the warning signs in Windows, tell whether a drive or something around it is at fault, and replace a failed drive in a pooled volume without losing data.

### How disks fail and what warns you

A hard drive is a mechanical device. Its platters spin and its heads move, and these parts wear, so sectors (the small blocks a disk stores data in) can become unreadable. A solid-state drive (SSD) has no moving parts, but each flash cell survives only a limited number of writes, so it wears out in a different way. Either kind can also fail suddenly.

Drives keep health data about themselves, called **SMART** (Self-Monitoring, Analysis and Reporting Technology). It records things like how many sectors have been remapped because they went bad, and how worn an SSD is. SMART is a useful early warning, but it is not proof of health. A drive can fail with no SMART warning at all, so a clean SMART report does not excuse you from noticing other signs.

Windows reports trouble in the System event log, from sources named **disk** and **storage**. Four event IDs from the disk source are worth learning. Event 7 means a bad block was found. Event 11 means the driver detected a controller error. Event 51 means an error occurred during a paging operation, which is Windows reading or writing virtual memory on the disk. Event 153 means an input or output request had to be retried. A single one of these can be a blip; repeated ones are a pattern, and you should treat them as serious. Other signs are files that will not open, brief hangs and slow reads.

### What redundancy does and does not do

Servers rarely store important data on one drive. **RAID** (a way of combining several disks for speed, protection or both) and **Storage Spaces** (the Windows feature that pools disks and builds resilient volumes from them) keep copies or parity data, so one failed drive does not lose anything. In a **mirror**, every block is stored twice on different drives. In a **parity** layout, the array stores extra calculated data from which a lost drive's contents can be rebuilt.

When a drive in such a layout fails, the volume stays available but runs **degraded**: it has lost its protection. This is the dangerous time. If a second drive fails before the first is replaced and rebuilt, data can be lost. A degraded array that "still works" is therefore an emergency in slow motion. It is also easy to miss, because users notice nothing. That is why you check health deliberately and set up alerts, instead of waiting for complaints.

Hardware RAID adds one complication. The controller manages the drives itself, and Windows may see only a single healthy volume, so you must use the controller's own tool to see the state of the physical drives.

### Drive, cable or controller

A drive is not always the culprit. A loose cable, a faulty backplane (the board drives plug into) or a failing controller can produce the same errors. The useful question is how many disks report problems. If one disk reports errors and the others are clean, the drive is the likely cause. If several disks on the same controller or backplane report errors at once, suspect the shared part. Replacing a good drive because of a bad cable wastes time and leaves the real fault in place.

Once you decide a drive is failing, replace it. Do not try to repair it. Before you touch anything, confirm that a recent, tested **backup** exists, because a rebuild reads every other drive heavily and that is exactly when a second weak drive may fail.

### Replacing a drive in a pool

On a Storage Spaces pool the sequence is: add the replacement drive to the pool, mark the failed drive as retired so Storage Spaces stops using it, repair the virtual disk so the data is copied onto healthy drives, wait for the repair to finish, and then remove the old drive from the pool. Retiring first matters. It tells Storage Spaces to move data away from that drive instead of leaving a gap in the layout. While the repair runs, the pool is busy copying data, so expect slower file access on the volume, and avoid starting other heavy work such as a large backup until it finishes.

### In practice

On FS02, start with the health of the physical drives, the pool and the virtual disks:

```powershell
Get-PhysicalDisk | Format-Table FriendlyName, MediaType, HealthStatus, OperationalStatus, Size
Get-StoragePool | Format-Table FriendlyName, HealthStatus, OperationalStatus
Get-VirtualDisk | Format-Table FriendlyName, ResiliencySettingName, HealthStatus
```

Each line lists one level of the stack: drives, then the pool built from them, then the volumes built from the pool. `HealthStatus` is Healthy, Warning or Unhealthy, and `OperationalStatus` gives detail such as Degraded or Lost Communication. A drive showing Warning and a virtual disk showing Degraded tell you the mirror has lost a member.

Read the reliability counters, which on many drives include temperature, wear and read errors:

```powershell
Get-PhysicalDisk | Get-StorageReliabilityCounter |
    Select-Object DeviceId, Temperature, Wear, ReadErrorsTotal, ReadLatencyMax
```

A drive with a growing `ReadErrorsTotal` or a very high `ReadLatencyMax` is struggling. Not every drive reports every counter, so empty values are normal.

Search the System log for disk errors from the last entries:

```powershell
Get-WinEvent -FilterHashtable @{ LogName='System'; ProviderName='disk'; Level=2,3 } -MaxEvents 20
```

Replace a failed drive in the pool, once the new disk has been added to it:

```powershell
Set-PhysicalDisk -FriendlyName "PhysicalDisk3" -Usage Retired
Repair-VirtualDisk -FriendlyName "FS02-Data"
Get-StorageJob
Remove-PhysicalDisk -StoragePoolFriendlyName "FS02-Pool" -PhysicalDisks (Get-PhysicalDisk -FriendlyName "PhysicalDisk3")
```

`Get-StorageJob` shows the repair's progress. Remove the old drive only after the job has finished.

### Common mistakes

- Ignoring a degraded array because "everything still works".
- Replacing a drive without checking that the backup is good.
- Rebuilding a RAID set on an old, worn drive that is about to fail too.
- Trusting SMART as proof of health.

### Key ideas

- Drives wear out mechanically or through flash wear, and SMART and the System log give early warning, though neither is complete.
- Disk events 7, 11, 51 and 153 are clues, and repeated ones are serious.
- Redundancy keeps data available through one failure, but a degraded volume has lost its protection and must be repaired quickly.
- If several disks show errors together, suspect the cable, backplane or controller.
- Check the backup first, then retire the failed drive, repair the virtual disk and remove the old drive when the repair finishes.

### Key terms

- **SMART**: health data a drive reports about itself.
- **Degraded**: a redundant volume running with a failed member.
- **RAID**: combining disks for speed, protection or both.
- **Storage Spaces**: the Windows feature that pools disks and builds resilient volumes.
- **Hot spare**: an unused drive that takes over automatically when another fails.

## Lesson 2: Capacity issues

While you look at FS02's drives, you notice something else: `D:` has 3 percent free. A full volume is a failure in its own right. Databases stop, mail queues back up, logs cannot be written and updates fail to install. The good news is that capacity problems are predictable, so they should never be a surprise. This lesson shows you how to find what is using the space, why a volume can run out sooner than the numbers suggest, how to project growth, and how to free or add space safely.

### Why free space matters

Windows needs room to work. A system drive that is nearly full cannot install updates, write temporary files or grow its page file, and the symptoms look like unrelated faults: an update fails, a program crashes, a service will not start. Data volumes behave similarly. NTFS needs free space for its own bookkeeping, and applications often write a temporary copy before replacing a file, so a volume that is exactly full can break an operation that looks small.

Free space is also the one measure that always trends in one direction. Disks fill up. So the useful question is not "how full is it?" but "how fast is it filling, and when will it be full?". A volume at 85 percent that grows by 2 percent a week has about seven weeks left. A volume at 70 percent that grew 10 percent last week has less. Always use the rate as well as the current number. Record the free space regularly, for example once a day, and the trend line will tell you the date to act, with weeks of warning instead of a failed backup on a Friday night.

### What fills a disk

A handful of things account for most of the space. Application and system **logs** grow until someone stops them, especially when rotation is not configured. The **WinSxS** folder is the component store, where Windows keeps the versions of system files that updates and repairs use. Old **Windows Update** files accumulate. **User profiles** and downloads grow. **Shadow copies** (the point-in-time snapshots behind Previous Versions) reserve space on the volume. **Memory dumps** written after a crash can be as large as the server's memory. **Backups** kept on the same disk as the data they protect waste space and protect little. Database and **transaction log** files can grow without limit if the log is never backed up or truncated.

The same principle applies to every one: find the owner and the reason before deleting anything. A file that looks like clutter may be someone's only copy.

### When the numbers lie

Two features can make space look larger than it is. A **quota** limits how much a user or folder may store, and it is separate from the free space on the disk. **Thin provisioning** allocates more storage on paper than physically exists, on the assumption that not everyone will use all of theirs. Thin-provisioned virtual disks and thin pools are efficient, but if the real space behind them runs out, every volume built on it can fail at once, often with confusing errors. So monitor the space at the bottom, in the pool or on the storage array, as well as the free space inside each volume.

**Deduplication** and **compression** can save real space on suitable data, such as file shares full of similar documents or libraries of virtual disk files. They do not help with data that is already compressed or unique, such as video.

### Freeing and adding space

Free space in a way that does not cause new problems. Do not delete from `C:\Windows\WinSxS` by hand, because Windows tracks what is in it and manual deletion can break servicing. Use DISM's component cleanup, which removes only what is no longer needed. Review shadow copy usage before you shrink or delete it. Move or archive old data with the data owner's agreement. Fix the cause too: a log with no rotation will fill the space again next month. On FS02, for instance, the largest folder turns out to be a scanner's output share that nobody has cleared since the spring. Deleting its contents once would only buy a few weeks, so the lasting fix is a retention rule that removes files older than ninety days, agreed with the people who use the scanner.

If the volume is on a virtual disk or a storage array, adding space is often simple, but the order matters. First grow the underlying disk in the hypervisor or storage system. Then make Windows notice, and extend the partition into the new space, and the file system grows with it.

### In practice

Check free space on every volume of FS02:

```powershell
Get-Volume | Where-Object DriveLetter |
    Select-Object DriveLetter, FileSystemLabel,
        @{n='SizeGB';e={[math]::Round($_.Size/1GB,1)}},
        @{n='FreeGB';e={[math]::Round($_.SizeRemaining/1GB,1)}}
```

`Get-Volume` lists volumes; the two calculated columns convert bytes into gigabytes so the figures are readable.

Find the biggest folders under a path, which is slow on a large volume, so run it outside busy hours:

```powershell
Get-ChildItem C:\ -Directory -Force -ErrorAction SilentlyContinue | ForEach-Object {
    $size = (Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue |
        Measure-Object Length -Sum).Sum
    [pscustomobject]@{ Folder = $_.FullName; GB = [math]::Round($size/1GB,2) }
} | Sort-Object GB -Descending | Select-Object -First 10
```

This adds up the size of every file in each top-level folder and lists the ten largest. Change the path to examine `D:` or a subfolder.

Clean up the component store safely, and review the space used by shadow copies:

```powershell
DISM /Online /Cleanup-Image /StartComponentCleanup
vssadmin list shadowstorage
```

The first command removes superseded versions of components. The second shows how much space shadow copies use and how much they may use at most.

Extend a volume after growing its disk:

```powershell
Update-HostStorageCache
$max = (Get-PartitionSupportedSize -DriveLetter D).SizeMax
Resize-Partition -DriveLetter D -Size $max
```

`Update-HostStorageCache` makes Windows rescan so it sees the larger disk. `Get-PartitionSupportedSize` reports the largest size the partition can now take, and `Resize-Partition` grows it to that.

Add a disk-space alert at 80 and 90 percent, as module 84 describes, so there is time to act.

### Common mistakes

- Deleting files from `C:\Windows\WinSxS` by hand. Use DISM, because manual deletion can break servicing.
- Deleting data without checking who owns it.
- Fixing a full disk but not the cause, such as a log with no rotation.
- Alerting only at 95 percent, when there is no time to react.

### Key ideas

- A nearly full volume breaks updates, services and applications, often with unrelated-looking errors.
- Growth is a trend: use the rate of change to estimate when the space will run out.
- Logs, the component store, update files, profiles, shadow copies, dumps, local backups and transaction logs are the usual space users.
- Thin provisioning and quotas can hide the real free space, so watch the space at the bottom of the stack.
- Free space with DISM and with the owner's agreement, fix the cause, and when growing a disk, grow the disk first and then the partition.

### Key terms

- **Capacity planning**: predicting future space needs from growth trends.
- **Quota**: a limit on how much a user or folder can store.
- **Thin provisioning**: allocating more storage on paper than physically exists.
- **Deduplication**: storing identical data blocks once to save space.
- **WinSxS**: the Windows component store, managed through DISM.

## Lesson 3: Filesystem corruption and chkdsk

After a power dip last night, FS02 restarted, and this morning two folders on `D:` list as empty and one file reports that it is corrupt. The disks report healthy, so the damage is not in the hardware. The file system, the structure that records where every file lives, is inconsistent. This lesson explains what corruption is, how NTFS protects itself, how to scan before you repair, what chkdsk and its switches do, and why corruption that keeps coming back points somewhere else.

### What corruption is

A file system is more than the files. It keeps **metadata**: tables that say which space belongs to which file, indexes of folder contents, and security information. NTFS, the standard Windows file system, protects this metadata with a **journal**, a log in which it records an update before it applies it. After a crash or a power cut, NTFS reads the journal and finishes or undoes the interrupted updates, so most crashes leave nothing to repair.

Corruption appears when the metadata is damaged beyond what the journal can fix: a failing disk wrote bad data, a driver or controller misbehaved, or the power failed in a way that lost writes the hardware had promised were safe. The signs are files or folders that vanish or cannot be opened, errors about a corrupt or unreadable file system, and a volume shown as **RAW**, which means Windows cannot recognise its file system at all. Windows also keeps a **dirty bit**, a flag set when a volume was not shut down cleanly, and chkdsk can use it to decide whether to check at startup.

### What chkdsk does

**chkdsk** checks the file system and its metadata and, with the right switches, repairs them. Run without switches it only reports status and changes nothing. `chkdsk /f` fixes file system errors. `chkdsk /r` does everything `/f` does and also searches for bad sectors and tries to recover readable data from them, so it must read the whole disk and takes far longer, often hours on a large volume.

A chkdsk run has phases, and the output walks through them: it examines the basic file system structure, then the links between file names and the files they point to, then security descriptors, and finally it reports the totals of space used and any errors found and fixed. You do not need to memorise the stages, but reading the end of the report matters, because that is where it says whether errors were found and whether they were corrected.

To fix errors, chkdsk must be able to lock the volume. If files are open, it cannot, and it offers to run at the next restart. On a boot volume it runs during startup and restarts the computer when finished. Do not interrupt a chkdsk that is running at startup. Microsoft notes that interrupting it should not make the volume worse and that running it again finishes the job, but restarting a server partway through is still a poor habit.

### Scan first, then repair

Prefer to look before you change anything. Windows Server can scan an NTFS volume online, with the volume still in use, and `Repair-Volume -Scan` does this. It records anything it finds, and a second step, `-SpotFix`, takes the volume offline briefly to fix just those items. This is much shorter downtime than a full offline check. When the scan finds real problems, first make sure a backup exists, then repair.

Why back up first? chkdsk repairs structure, not content. To restore consistency it may delete damaged entries or move orphaned data into folders named `found.000`, where files appear with names like `file0001.chk`. The volume ends up consistent, but some data may be lost or hard to identify. If the data matters, copy it off first. After a repair, open the files people care about and compare against the last backup; a volume that reports clean can still have lost a few files the user will only miss on Tuesday.

### A special case: ReFS and a warning about failing disks

ReFS, the Resilient File System, works differently. It keeps checksums of its metadata, so it detects corruption itself, and on a mirrored Storage Spaces volume it can repair from the healthy copy without taking anything offline. The offline style of repair that chkdsk performs on NTFS does not apply to it in the same way.

The bigger warning is this: corruption is a symptom. If it keeps returning, the cause is below the file system, in the disk, the controller, the driver or the power supply. Running chkdsk again and again hides the problem. And be careful with `chkdsk /r` on a drive you suspect is failing: reading every sector puts heavy load on a weak disk and can push it over. Copy the data off first.

### In practice

Read-only scan first, so nothing changes:

```powershell
Repair-Volume -DriveLetter D -Scan
chkdsk D:
```

`Repair-Volume -Scan` scans without repairing and is the PowerShell equivalent of `chkdsk /scan`. Plain `chkdsk D:` reports status only and changes nothing. Microsoft warns that when a volume cannot be locked, for example while Shadow Copies for Shared Folders is enabled on it, a read-only check can report errors that are not real, so treat a surprising result from a volume in use as a reason to scan again, not as proof of damage.

If the scan finds problems, make sure a backup exists, then repair:

```powershell
Repair-Volume -DriveLetter D -OfflineScanAndFix
chkdsk D: /f
```

The first command takes the volume offline, scans it fully and fixes errors, and is equivalent to `chkdsk /f`. Use either one, not both.

Check whether Windows has marked a volume dirty:

```powershell
fsutil dirty query D:
```

The answer is either that the volume is dirty or that it is not. A dirty volume will be checked at the next restart.

After crashes, check system file integrity as well, in this order, as module 87 describes:

```powershell
sfc /scannow
DISM /Online /Cleanup-Image /RestoreHealth
```

Run `sfc` first. If it reports files it cannot repair, run DISM to repair the component store, and then run `sfc` again.

Read the result of a chkdsk that ran at startup in the Application log, from the source `Wininit`, and note any bad sectors or repeated corruption:

```powershell
Get-WinEvent -FilterHashtable @{ LogName='Application'; ProviderName='Wininit' } -MaxEvents 5 | Format-List TimeCreated, Message
```

### Common mistakes

- Running `chkdsk /r` on a failing disk. The heavy read load can finish it off. Copy the data first.
- Running a repair before backing up, when the repair might remove files.
- Rebooting a server in the middle of a chkdsk at startup.
- Treating a clean chkdsk result as a clean bill of health for the disk itself.

### Key ideas

- NTFS journals its metadata updates, so most crashes repair themselves; corruption means damage beyond the journal.
- `chkdsk` alone only reports; `/f` repairs the file system and `/r` also checks for bad sectors and takes much longer.
- Scan online with `Repair-Volume -Scan` first, back up, then repair.
- chkdsk restores consistency, not content, and may remove or relocate damaged files.
- Repeated corruption points to the disk, controller, driver or power, so find the cause instead of repeating the repair.

### Key terms

- **NTFS journal**: the log that helps NTFS recover from crashes.
- **chkdsk**: the tool that checks and repairs a volume's file system.
- **Dirty bit**: a flag showing the volume was not shut down cleanly.
- **RAW**: a volume whose file system Windows cannot recognise.
- **ReFS**: the Resilient File System, which uses checksums to detect corruption.

## Lesson 4: Storage performance

With FS02 repaired and `D:` freed up, users still say Monday morning is slow. Free space is fine and the disks report healthy, yet opening a folder takes seconds. Storage performance is a separate problem from capacity and health, and it is mostly about **latency**: how long each individual request takes. This lesson teaches you to measure the three storage numbers, read them correctly, find what is generating the load, and avoid the usual wrong turns.

### Three numbers, and why latency matters most

Storage speed is described by three measurements. **IOPS** is the number of input and output operations per second, how many separate requests the disk completes. **Throughput** is how much data moves per second, measured in megabytes per second. **Latency** is how long a single request takes, in milliseconds. A disk can move a lot of data per second and still feel slow, because each small request waits in line. Users feel latency, since opening a file or a folder is a series of small requests. That is why a benchmark that reports only throughput can look excellent for a disk that people complain about.

The three are linked. A disk handles only so many operations at once, and as the work approaches that limit, requests start to queue, and latency climbs sharply. **Queue length** is the number of requests waiting for the disk. A short queue that comes and goes is normal. A queue that stays long for minutes means the disk cannot keep up.

### What counts as slow

Numbers need a reference. A common rule of thumb is that read and write latency below about 10 milliseconds is good for a spinning drive, that 10 to 20 milliseconds is a warning, and that sustained values far above that cause visible slowness. SSDs should be much lower, usually a millisecond or less. Treat these as starting points, not laws. The most useful reference is your own baseline: what the same server showed when it was working well. If `D:` normally reads at 8 ms and now reads at 40 ms, that is the signal, whatever any rule of thumb says. Module 82 shows how to capture a baseline.

The workload matters as well. Many small **random** requests, as in a database or a busy file share, suit SSDs. Long **sequential** transfers, as in a backup, suit spinning disks well. Putting the wrong workload on the wrong media gives poor results with no fault at all.

### Reading the counters together

One counter alone misleads. High throughput with low latency and a short queue is a healthy, busy disk doing large transfers. Low throughput with high latency and a long queue is a disk that is struggling, often because many small random requests are arriving or because it is retrying a bad sector. Read latency and write latency can differ too: slow writes with fast reads may point at a controller whose write cache has been disabled, for example because its battery failed, while slow reads on one drive in an array point at that drive.

Also look at the pattern over time. A spike every night at 02:00 is a scheduled job, a steady climb through the day is user load, and a sudden step that stays high since Tuesday is something that changed on Tuesday. The time the problem started is often the quickest route to its cause.

### Finding the cause

Slowness usually has a cause you can name. Too many workloads share one disk. A failing disk is retrying reads, which makes everything wait. An antivirus scan is running over the file share. A backup started during business hours. A mirror or parity set is rebuilding after a drive replacement, which is a heavy load on the survivors. In a virtual machine, a neighbouring VM has saturated the shared datastore.

That last point deserves attention. Inside a virtual machine, the guest operating system sees only its own slow responses. The cause may be on the host or the storage array, where you cannot see it from the guest. Measure on both sides before deciding. Likewise, check the health of the disk itself: a drive with many retries is slow long before it fails, so slowness can be the first sign of the problems in the first lesson.

Only after you have found where the time goes should you change anything. Faster hardware does nothing if the real cause is a runaway scan. Caching, tiering and write settings help in the right place, but they are the end of the investigation, not the start.

### In practice

Sample the key counters on FS02 for a minute:

```powershell
Get-Counter -Counter @(
    '\PhysicalDisk(*)\Avg. Disk sec/Read',
    '\PhysicalDisk(*)\Avg. Disk sec/Write',
    '\PhysicalDisk(*)\Current Disk Queue Length',
    '\PhysicalDisk(*)\Disk Bytes/sec'
) -SampleInterval 5 -MaxSamples 12
```

This takes twelve samples, five seconds apart, of read latency, write latency, queue length and throughput for every physical disk. Values for `Avg. Disk sec/Read` are in seconds, so 0.015 means 15 ms. Read latency and queue length together are the most telling: a latency of 0.040 with a queue that stays above a few requests means the disk is the bottleneck.

- Find which process is doing the I/O with Resource Monitor (Disk tab) or Process Explorer, and use the Sysinternals tool Process Monitor to see the files involved.
- Test what a disk can do with the Microsoft **DiskSpd** tool, on a test volume, never on a busy production disk during working hours.
- Compare against the baseline. Ask when it got slow, and what changed that day: a backup job, an update, new software, an added virtual machine.
- Check the disk's health too, with the commands from the first lesson.

### Common mistakes

- Judging a disk by throughput alone and ignoring latency.
- Adding faster hardware before finding the cause, such as a runaway scan.
- Running a synthetic benchmark on a production volume during the working day.
- Checking only the guest operating system when the problem is in the shared storage.

### Key ideas

- IOPS, throughput and latency describe storage speed, and users feel latency most.
- A queue that stays long shows the disk cannot keep up.
- Rules of thumb give a starting point, but your own baseline is the best comparison.
- Common causes are overloaded disks, retries from a failing disk, scans, backups, rebuilds and shared storage in virtual environments.
- Find where the time goes before spending money or changing settings.

### Key terms

- **IOPS**: input/output operations per second.
- **Latency**: the time one storage request takes.
- **Throughput**: the amount of data moved per second.
- **Queue length**: the number of requests waiting for the disk.
- **DiskSpd**: a Microsoft command-line tool for generating storage load.

## Lesson 5: Recover data safely

Back on Monday morning, a manager reports that the folder `Projects\2024` on `D:` is empty. The folder was full on Friday. Someone may have deleted it, or the corruption from the power dip may have hidden it. Either way, what you do in the first few minutes decides whether the data can be recovered. The first rule is the doctor's: do no harm. This lesson teaches you to stop the damage from growing, to look for the easy sources of a copy first, to deal with a failing disk and encrypted volumes, and to confirm that a recovery really worked.

### Stop writing first

Deleted data is usually not erased. The file system marks its space as free, and the contents stay there until new data overwrites them. Every write to that disk, whether yours or a user's, makes recovery less likely. So the first action is to stop writing: take the share offline or stop the application, and do not install recovery software on the disk you are trying to recover from, because the installation itself writes. If you must run something, run it from another drive.

The same logic applies to a failing disk. Each attempt to read it stresses it. So make **one** careful copy, a **disk image** (a sector-by-sector copy of the whole disk) onto a healthy drive, then do all your recovery work on the image. If the original dies half-way through, you still have what you copied.

### The easy sources first

Before you try anything exotic, look in the places where a copy may already exist. The Recycle Bin holds files deleted from Explorer by users. **Previous Versions** are older copies kept by **Volume Shadow Copy Service (VSS)**, the Windows feature that takes consistent point-in-time snapshots; if shadow copies are enabled on `D:`, the missing folder may be there as it stood last night. The file server's own snapshots, the backup system, OneDrive or SharePoint version history, and replicas such as DFS targets are all candidates. A tested backup is the best answer, which is why backups are always the real recovery plan. Restore to a different location first, so that you can compare what comes back with what is still on the disk before you replace anything. If the missing folder turns up in last night's shadow copy, copy it to a scratch folder, open a few files, and only then move it back.

If none of these helps and the data is only deleted, undelete tools can sometimes find content that has not been overwritten. There are no guarantees. On SSDs, **TRIM** (a command that tells the drive which blocks are no longer in use, so it can erase them) often clears deleted data quickly, so recovery there is less likely than on a spinning disk.

### Encryption and physical damage

Encrypted volumes change the rules. A volume protected by BitLocker can only be read with its key, or with the **recovery key** if normal unlock fails. Without the key the data is gone, whatever else you do. Keep recovery keys somewhere other than the disk they protect, for example in Active Directory or Microsoft Entra ID, and check that they are there before you need them.

If a drive is physically damaged, for instance if it clicks, grinds or is not detected at all, stop. Do not power it on repeatedly and do not attempt home repairs. A **specialist recovery service** works in a clean environment and can sometimes recover data you would otherwise destroy by trying. Agree the cost against the value of the data first.

### Who may see the data, and proving it worked

Recovery can expose sensitive files. Know who owns the data and who is allowed to see it, follow your organisation's policy, and keep a record of who handled what. A short written record also helps you later: what was lost, what was done, in what order, and what the result was.

When the data is back, **verify** it. Open a sample of the recovered files and check that they are complete and not just present. A folder full of zero-byte or unreadable files is not a recovery. Tell the person who asked for the recovery what you restored and what, if anything, could not be recovered, so they can decide whether to re-create it. Then ask why the data was lost. If it was a deletion, was there a backup or snapshot that should have caught it? If corruption, what caused it? The answer is the fix that prevents the next incident.

### In practice

List the shadow copies available for the volume:

```powershell
vssadmin list shadows /for=D:
```

This shows each snapshot, with the date it was taken and a shadow copy volume path. Use Previous Versions in Explorer on the missing folder's parent, or copy from the shadow copy path, to a location other than the original, so the original is never overwritten.

Copy data from a damaged volume to a healthy disk, carrying on past errors and logging what failed:

```powershell
robocopy D:\Data E:\Rescue /E /R:1 /W:1 /COPY:DAT /LOG:E:\Rescue\copy.log
```

`/E` copies subfolders including empty ones. `/R:1 /W:1` tells robocopy to retry a failed file only once and wait one second, so a failing disk does not stall for hours on each bad file. `/COPY:DAT` copies the data, attributes and timestamps. The log lists every file that failed, which is your list of what to try again or recover another way.

Check the recovery keys for a BitLocker volume before you need them:

```powershell
manage-bde -protectors -get D:
```

The output lists the protectors on the volume, including the numerical recovery password and its identifier. Compare the identifier with the key stored in Active Directory.

Write a short record: what was lost, what was done, in what order, and the result.

### Common mistakes

- Installing recovery software onto the disk you are trying to recover.
- Running chkdsk or a repair first, which may change the data.
- Trying to repair a clicking drive yourself.
- Declaring success without opening the recovered files.

### Key ideas

- Deleted data usually survives until it is overwritten, so stop writing to the disk at once.
- For a failing disk, image it once and work from the image.
- Check the Recycle Bin, Previous Versions, snapshots, backups, version history and replicas before anything else.
- BitLocker data cannot be recovered without its key, and physically damaged drives go to a specialist.
- Keep a record, verify that recovered files open and are complete, and find out why the data was lost.

### Key terms

- **Disk image**: a sector-by-sector copy of a disk.
- **Previous Versions**: older copies of files kept by shadow copies.
- **Volume Shadow Copy Service (VSS)**: the Windows feature that takes consistent point-in-time snapshots.
- **TRIM**: an SSD command that tells the drive which blocks are free to erase.
- **Recovery key**: the code that unlocks a BitLocker volume when normal unlock fails.
