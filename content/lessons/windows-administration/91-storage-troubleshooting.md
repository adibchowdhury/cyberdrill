# Module 91: Storage Troubleshooting

Storage problems are among the most serious a Windows administrator meets, because the data on the disk is often the one thing that cannot be rebuilt. A failing drive, a full volume, a corrupted file system or a slow disk each look different and need different handling. This module teaches you to recognize disk failures early, deal with capacity problems, repair a damaged file system with chkdsk, find the cause of slow storage, and recover data without making a bad situation worse.

## Lesson 1: Disk failures

Every disk in your servers will eventually fail. Hard drives wear out mechanically, and solid-state drives (SSDs) wear out their flash memory cells with every write. What decides whether a failure is a ten-minute task or a bad week is whether you notice it early, and whether a good backup exists when you do. This lesson teaches you how disks fail, what Windows tells you before and when it happens, how redundancy such as mirroring keeps a server running, and how to replace a failed drive without losing the data it protected. We follow one example: a file server called FS01 whose data volume D: sits on a Storage Spaces mirror built from four disks.

### How disks fail and what you see first

A **hard disk drive** stores data on spinning platters read by a moving head. Bearings wear, heads touch down, and areas of the surface stop holding data reliably. An **SSD** has no moving parts, but each flash cell survives a limited number of writes, so a busy drive slowly runs out of spare cells. Both kinds usually give warnings before they die, and the warnings are small: a file that takes a few seconds longer to open, a server that pauses for a moment, a backup that finishes later each night.

Windows records the more serious warnings in the System event log. The source called **disk** writes the events that matter most for this lesson. Event 7 means the disk has a bad block, a spot it cannot read. Event 11 means the driver saw a controller error, so the communication between Windows and the disk failed. Event 51 reports an error during a paging operation, which is Windows reading from or writing to its swap file. Event 153 means an I/O request failed and was retried. One of these on a single day proves little, because cables and power can glitch. The same event repeating over several days, or on the same disk each time, is a failing component and deserves action.

Drives also report their own condition through **SMART**, short for Self-Monitoring, Analysis and Reporting Technology. The drive keeps counters such as reallocated sectors (blocks it has given up on and replaced from its spare area) and, on an SSD, how much of its rated lifetime has been used. A rising count is a clear warning. The opposite is not a guarantee: plenty of drives fail suddenly with a clean SMART record, so a healthy report means "no known problem", not "safe".

### What redundancy does, and what it does not

Because disks fail, servers rarely store important data on a single one. **Redundancy** means keeping enough extra information that the data survives a failure. In a **mirror**, every block is written to two or more disks, so either copy can serve the data. In a **parity** layout, such as RAID 5 or a parity space, the disks hold data plus calculated check information from which one lost disk's contents can be rebuilt. **Storage Spaces** is the Windows Server feature that pools physical disks and builds these layouts, called resiliency settings, on top of the pool. A **hardware RAID** controller does the same job in a separate card, and reports through its own management tool, so Windows may simply see one healthy volume.

When a disk in a redundant set fails, the volume does not stop. It becomes **degraded**: all data is still available, but with less protection than before. On FS01, a mirror with one dead disk still serves every file, yet the next failure in the same mirror could destroy data. The danger of redundancy is that it hides the problem. Users notice nothing, so nobody replaces the disk, and months later a second disk fails. Every degraded volume is therefore an urgent task, not a reassurance. It also means you must watch the health status, since users never will.

### Telling a failing disk from a failing path

Not every disk error means the disk is bad. Between Windows and the platters sit a cable, a backplane, a controller and a driver, and any of them can cause the same events. A useful rule is to count the victims. If one disk reports errors and the rest are quiet, the disk is the likely cause. If several disks on the same controller or backplane report errors at about the same time, suspect the shared part, and replacing disks one by one will only waste money. Check whether the errors started after a change, such as a firmware or driver update.

Before you touch anything, confirm that a good backup exists and that you have tested a restore from it. Replacing a drive in a redundant array is normally safe, but if something goes wrong during the rebuild, the backup is all you have.

### Replacing a failed disk in Storage Spaces

The replacement follows a fixed order, which keeps the data protected as long as possible. First identify the failed disk by its status. Then add the new disk to the pool so the pool has room. Next tell Windows to retire the old disk, which marks it as no longer to be used for new data. Then start a repair, in which Windows copies the data that lived on the old disk onto healthy disks, restoring full redundancy. Watch the storage jobs until they finish. Only then remove the old disk from the pool and pull it from the server. Removing it too early, before the repair completes, throws away your only protection. Microsoft documents the commands `Add-PhysicalDisk`, `Set-PhysicalDisk` with `-Usage Retired`, `Repair-VirtualDisk` and `Remove-PhysicalDisk` for this procedure.

On a system using hardware RAID, the controller vendor's tool performs the same steps: identify the failed drive, swap it, and let the controller rebuild. Rebuilding is heavy work for the remaining disks, so rebuild on drives that are healthy and not already near the end of their life.

### In practice

On FS01, check the health of the physical disks, the pool and the virtual disks that hold the data. `HealthStatus` is Healthy, Warning or Unhealthy, and `OperationalStatus` gives detail, such as Degraded or Lost Communication:

```powershell
Get-PhysicalDisk | Format-Table FriendlyName, MediaType, HealthStatus, OperationalStatus, Size
Get-StoragePool | Format-Table FriendlyName, HealthStatus, OperationalStatus
Get-VirtualDisk | Format-Table FriendlyName, ResiliencySettingName, HealthStatus, OperationalStatus
```

If `PhysicalDisk3` shows Unhealthy and the virtual disk shows Degraded, read its wear and error counters. Many drives report temperature, wear and read errors:

```powershell
Get-PhysicalDisk | Get-StorageReliabilityCounter |
    Select-Object DeviceId, Temperature, Wear, ReadErrorsTotal, ReadLatencyMax
```

Look for the pattern in the System log. `Level=2,3` selects errors and warnings:

```powershell
Get-WinEvent -FilterHashtable @{ LogName='System'; ProviderName='disk'; Level=2,3 } -MaxEvents 20
```

Then replace the disk. After physically adding the new drive, add it to the pool, retire the old one, repair, and watch the jobs. Remove the old disk only when the jobs have finished and the virtual disk is Healthy:

```powershell
$new = Get-PhysicalDisk -CanPool $true
Add-PhysicalDisk -StoragePoolFriendlyName "Pool1" -PhysicalDisks $new
Set-PhysicalDisk -FriendlyName "PhysicalDisk3" -Usage Retired
Repair-VirtualDisk -FriendlyName "Data"
Get-StorageJob
Remove-PhysicalDisk -StoragePoolFriendlyName "Pool1" -PhysicalDisks (Get-PhysicalDisk -FriendlyName "PhysicalDisk3")
```

Add a monitor that alerts when any disk or virtual disk is not Healthy, as module 84 describes, so the next failure is found in minutes and not months.

### Common mistakes

- Ignoring a degraded volume because everything still works.
- Replacing a drive without checking that the backup is good.
- Rebuilding onto old, worn drives that are about to fail as well.
- Treating a clean SMART report as proof that a drive is healthy.
- Replacing disks one at a time when the real fault is a shared cable or controller.

### Key ideas

- Disks fail by wear, and the first signs are slow reads, hangs and repeated disk events 7, 11, 51 and 153.
- SMART data helps, but a drive can fail without warning.
- Mirrors and parity keep data available after one failure, leaving the volume degraded and exposed to a second.
- If several disks show errors together, suspect the cable, backplane or controller.
- Replace a Storage Spaces disk by adding the new one, retiring the old one, repairing, waiting for the jobs, and only then removing the old disk.

### Key terms

- **SMART**: health data a drive reports about itself.
- **Degraded**: a redundant volume running with a failed member.
- **Mirror**: a layout that stores the same data on two or more disks.
- **Parity**: a layout that stores calculated check data so a lost disk can be rebuilt.
- **Storage Spaces**: the Windows feature that pools disks and builds resilient volumes.
- **Hot spare**: an unused drive that takes over automatically when another fails.

## Lesson 2: Capacity issues

A full volume is one of the few storage problems you can see coming for months, and it still causes more outages than most hardware failures. When free space reaches zero, databases cannot write, mail queues stop, the event log cannot record what is happening and Windows Update fails halfway through installing. This lesson teaches how to find out what is using the space, how to free it safely, how to predict when a volume will fill up, and how to grow a volume the right way round. Our example is the system drive C: of a server called APP01 that has dropped to 3 GB free, and its data volume D:, which is growing steadily.

### Why free space matters to Windows itself

An operating system needs free space for its own work, apart from the data you store. Windows writes temporary files, updates, crash dumps and a page file, which it uses as overflow for memory. On a system drive that is nearly full, updates cannot unpack, the page file cannot grow and applications fail with confusing errors that do not mention disk space at all. A useful habit is to treat 15 to 20 percent free on the system drive as a minimum, and to alert well before it. A drive at 100 percent is not an inconvenience: it is an outage already in progress.

### Finding where the space went

When a volume fills up, resist the urge to delete things at once. First measure. The common consumers on a Windows server are well known. Log files grow without limit when nothing rotates them. The **WinSxS** folder is the component store, where Windows keeps the files it needs to install, update and repair itself, and it looks huge because it holds several versions. Windows Update leaves downloaded packages behind. User profiles collect downloads and caches. **Volume Shadow Copy** snapshots, the feature behind Previous Versions, reserve space for changed blocks. Memory dump files from crashes can be as large as the server's RAM. Backups kept on the same disk as the data they protect, and database transaction logs that are never truncated, are also frequent culprits.

To find the culprit, list free space per volume, then drill down folder by folder from the root, looking for the biggest. The goal is a short answer: "the SQL log folder is 140 GB because log backups stopped last month". That answer tells you both what to delete and what to fix.

### Cleaning up safely

Deleting files by hand is how servers get broken. The golden rule concerns WinSxS: never delete files inside it yourself. Many of those files are hard links shared with other places on the disk, and removing them can leave Windows unable to repair or update itself. Instead ask Windows to clean its own store with the Deployment Image Servicing and Management tool, DISM, using its component cleanup option. For shadow copies, check how much space they use and, if it is too much, reduce the storage limit rather than deleting files from the System Volume Information folder. For logs, compress or archive the old ones and then fix the cause by setting up rotation, since cleaning up a log that grows forever only buys you time.

Before deleting anything that belongs to a person or an application, find out who owns it. A folder called Old stuff on the file server is somebody's work until proven otherwise. Moving data to cheaper storage and telling the owner is safer than deleting it.

### Predicting capacity

Free space is a rate, not just a number. A volume at 85 percent full looks safe until you learn it grows by 2 percent a week, which leaves about seven weeks. The remaining 15 percent divided by 2 percent a week gives roughly 7.5 weeks. Record the used space regularly, and divide the free space by the average growth to estimate the date it runs out. This is **capacity planning**, and its purpose is that nobody is ever surprised.

Also be careful with space that is promised and not real. **Thin provisioning** gives a virtual disk or share a large apparent size while allocating physical storage only as data is written. Several thin disks can add up to more than the storage behind them. Everything looks fine until the underlying pool runs out and all of them fail together. Monitor the real space behind the thin disks as well as the apparent space. **Quotas** are the opposite tool: they cap what a user or folder can store, which protects shared volumes from one person's large downloads.

### Saving space and growing a volume

Windows Server can save space on suitable data. **Data deduplication** stores identical blocks once, which works well on file shares and libraries of virtual hard disks, where many files are nearly the same. Compression suits data that is not already compressed. Neither helps with data that is already compressed or encrypted, such as video or archives.

When saving is not enough, grow the volume. The order matters. First increase the size of the disk underneath, for example by extending a virtual disk in the hypervisor or by growing a LUN on the storage array. Then tell Windows to rescan, and extend the partition into the new space. The file system on it grows with the partition. Doing it the other way round does nothing, because there is no space yet to extend into. Note that **fragmentation**, files scattered in pieces, is a performance topic, not a space topic. Defragmenting a full volume does not free any space.

### In practice

List every volume with its size and free space in gigabytes:

```powershell
Get-Volume | Where-Object DriveLetter |
    Select-Object DriveLetter, FileSystemLabel,
        @{n='SizeGB';e={[math]::Round($_.Size/1GB,1)}},
        @{n='FreeGB';e={[math]::Round($_.SizeRemaining/1GB,1)}}
```

The folders at the top of C: that use the most space can be found by adding up the files under each one. This can take a few minutes on a large disk, so run it outside busy hours:

```powershell
Get-ChildItem C:\ -Directory -Force -ErrorAction SilentlyContinue | ForEach-Object {
    $size = (Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue |
        Measure-Object Length -Sum).Sum
    [pscustomobject]@{ Folder = $_.FullName; GB = [math]::Round($size/1GB,2) }
} | Sort-Object GB -Descending | Select-Object -First 10
```

Clean up the component store the supported way, and see how much space shadow copies use on each volume:

```powershell
DISM /Online /Cleanup-Image /StartComponentCleanup
vssadmin list shadowstorage
```

After the disk beneath D: has been grown, extend the partition into all the new space. `Get-PartitionSupportedSize` reports the largest size the partition can reach:

```powershell
Update-HostStorageCache
$max = (Get-PartitionSupportedSize -DriveLetter D).SizeMax
Resize-Partition -DriveLetter D -Size $max
```

Finally, set disk-space alerts at 80 and 90 percent, as in module 84, so that the next warning arrives with weeks to act and not minutes.

### Common mistakes

- Deleting files from `C:\Windows\WinSxS` by hand instead of using DISM.
- Deleting data without finding out who owns it.
- Freeing space but leaving the cause, such as a log with no rotation, in place.
- Alerting only at 95 percent, when no time is left to react.
- Extending a partition before the disk underneath has been enlarged.

### Key ideas

- Windows needs free space for updates, dumps and the page file, so a nearly full system drive is already a problem.
- Measure first: logs, WinSxS, update files, profiles, shadow copies, dumps and backups kept on the same disk are the usual users of space.
- Clean the component store with DISM and manage shadow copies through their storage limit. Fix the cause, not only the symptom.
- Capacity is a trend: free space divided by weekly growth tells you how long you have.
- Grow the underlying disk first and then extend the partition. Defragmentation does not free space.

### Key terms

- **Capacity planning**: predicting future space needs from growth trends.
- **Quota**: a limit on how much a user or folder can store.
- **Thin provisioning**: allocating more storage on paper than physically exists.
- **Deduplication**: storing identical data blocks once to save space.
- **WinSxS**: the Windows component store, managed through DISM.
- **Shadow copy**: a point-in-time snapshot of a volume that uses reserved space.

## Lesson 3: Filesystem corruption and chkdsk

A file system is a set of records that say which blocks on the disk belong to which file, what the folders contain and which space is free. If those records disagree with each other, Windows has a corrupt file system, even when the disk hardware is fine. A power cut, a crash or a failing disk can cause it. This lesson explains what corruption is and how NTFS protects itself, how to recognise the signs, how to scan and repair a volume with the tools Windows provides in a safe order, and why corruption that keeps returning means a different problem is hiding underneath. Our example is the data volume E: of a server called FS02 that lost power during a busy afternoon.

### What corruption is and how NTFS limits it

NTFS, the standard Windows file system, keeps its records in special files called metadata. The master file table lists every file and where its data lives. Directory indexes list what is in each folder. A bitmap marks which clusters are free. Writing a file means updating several of these records, and a power cut can stop in the middle, leaving the records inconsistent.

To make this rare, NTFS keeps a **journal**. Before it changes metadata, it writes down what it is about to do. After a crash, Windows reads the journal and either completes or undoes unfinished changes, and the volume is consistent again within seconds. You never notice this working. Corruption becomes visible only when the damage is beyond what the journal can repair, for example because the disk wrote bad data, or a bad sector sits under a critical record.

The signs are fairly recognisable. Files or folders vanish or cannot be opened. Explorer or an application reports that the file or directory is corrupted and unreadable. A volume that used to work shows as **RAW**, meaning Windows cannot recognise any file system on it, and asks to format it. Windows may also mark the volume **dirty**, a flag set when a volume was not shut down cleanly, so that a check runs at the next opportunity.

### What chkdsk does

**chkdsk** is the tool that checks a volume and can repair it. Run with only a drive letter, it reads the volume and reports, and it changes nothing. With `/f` it fixes file system errors. With `/r` it does everything `/f` does and also scans the whole surface for bad sectors, marking them so they are no longer used and recovering readable data from them. Because `/r` reads every sector, it takes hours on a large volume.

To repair, chkdsk needs exclusive access, which Microsoft's documentation describes as the disk being locked. If programs have files open on the volume, chkdsk cannot lock it, so it offers to run at the next restart. On a server, this can mean an unplanned long outage when it reboots, so plan it. Option `/x` forces the volume to dismount first, which invalidates every open handle, so use it only when you can afford to cut those users off.

Modern Windows reduces how often you need downtime. NTFS has online **self-healing**: it repairs many problems in the background while the volume stays mounted. And chkdsk has scan modes that run online: `chkdsk /scan` checks a mounted volume, and queued problems can be fixed with a short offline `chkdsk /spotfix`. The PowerShell command `Repair-Volume` offers the same ideas as parameters: `-Scan` does the online scan, `-SpotFix` fixes what the scan found with a brief offline pass, and `-OfflineScanAndFix` is the full repair equivalent to `chkdsk /f`. Prefer the online scan first, because it tells you whether there is a problem without any outage.

### Doing it in a safe order

Repairs change data, so the order is important. First, **scan without fixing** and read the result. If the scan is clean, stop: the symptom has another cause. If it finds errors, make sure there is a recent backup before repairing, since chkdsk repairs the structure, not the content. When it cannot rebuild a damaged record, it may delete the entry or move recovered fragments into folders named `found.000`, with files such as `file0001.chk`. Those fragments are often unusable, and the files they came from are gone from their original place. The backup is what makes that acceptable.

One exception reverses the order. If the disk itself is failing, with the hardware errors from lesson 1, do not run `chkdsk /r`. It reads every sector repeatedly, and that load can finish off a dying drive. Copy the data off first, using the method in lesson 5, then repair or replace the disk.

ReFS, the Resilient File System, takes a different approach. It uses checksums to detect corruption, and where it has a redundant copy, for example on a mirrored Storage Space, it repairs bad data automatically and online. It does not rely on the chkdsk offline repair that NTFS does.

### Corruption as a symptom

The most important idea in this lesson is that a repaired file system does not mean a solved problem. Corruption has causes: a failing disk, a faulty controller or cable, a driver bug, a storage array fault, an unclean shutdown from unreliable power, or a virtual disk that lost writes during a host failure. If chkdsk finds errors once after a known power cut, repair it and move on. If the same volume is corrupt again next month, the repair treated the symptom. Go back to lesson 1 and look at the disk events, SMART data and controller logs, and check the power.

Separate from the file system are the Windows system files themselves. If Windows is unstable after a crash, two tools check them. The System File Checker, `sfc /scannow`, compares protected system files with known-good copies and replaces damaged ones. Those good copies come from the component store, so if the store is damaged `sfc` cannot repair. In that case DISM with `/RestoreHealth` repairs the component store from Windows Update or a source you point it at. Microsoft's current guidance is to run DISM first, then SFC, so that SFC has a healthy store to draw on. You can run SFC first as a quick check, and if it reports damage it cannot fix, run DISM and SFC again.

### In practice

On FS02, scan E: online first. Nothing changes, and users keep working:

```powershell
Repair-Volume -DriveLetter E -Scan
chkdsk E: /scan
```

If the result says errors were found, check that last night's backup completed. Then repair. A short outage for `-OfflineScanAndFix` is the planned, supported way:

```powershell
Repair-Volume -DriveLetter E -OfflineScanAndFix
```

Read the result of a repair that ran at startup. After a restart, look in the Application log for events from the sources Wininit and Chkdsk, which hold the chkdsk output, including counts of bad sectors:

```powershell
Get-WinEvent -FilterHashtable @{ LogName='Application'; ProviderName='Wininit','Chkdsk' } -MaxEvents 5 |
    Format-List TimeCreated, ProviderName, Message
```

Check whether Windows has marked the volume dirty. A dirty volume gets checked at the next startup:

```cmd
fsutil dirty query E:
```

For damaged Windows system files, use DISM first, then SFC, and restart afterwards:

```cmd
DISM /Online /Cleanup-Image /RestoreHealth
sfc /scannow
```

### Common mistakes

- Running `chkdsk /r` on a disk that is already failing, which can finish it off. Copy the data first.
- Repairing before a backup exists, when the repair may delete damaged files.
- Rebooting a server while chkdsk is running at startup.
- Treating a clean chkdsk result as proof that the disk is healthy. It checks the file system, not the hardware.
- Fixing the same corruption repeatedly without looking for the cause.

### Key ideas

- NTFS keeps a journal, so most crashes recover on their own. Visible corruption means damage beyond the journal.
- Signs are missing or unreadable files, RAW volumes and a dirty flag.
- chkdsk without options only reports. `/f` repairs the file system, `/r` adds a surface scan for bad sectors, and a repair needs the volume locked.
- Scan online first with `Repair-Volume -Scan` or `chkdsk /scan`, back up, and then repair.
- Repeated corruption is a symptom of a failing disk, controller, driver or power supply.
- For system files, run DISM `/RestoreHealth` first, then `sfc /scannow`.

### Key terms

- **NTFS journal**: the log that lets NTFS recover from crashes.
- **chkdsk**: the tool that checks and repairs a volume's file system.
- **Dirty bit**: a flag showing the volume was not shut down cleanly.
- **RAW**: a volume whose file system Windows cannot recognise.
- **ReFS**: the Resilient File System, which uses checksums to detect corruption.
- **Metadata**: the records a file system keeps about files, folders and free space.

## Lesson 4: Storage performance

A server can have plenty of free space and healthy disks and still feel slow. Users report that the file share crawls, the database times out or logging in takes a minute. Storage is often the cause, and finding out takes measurement, not guessing. This lesson teaches the three numbers that describe storage performance, how to read them with the counters built into Windows, the usual causes of slow storage, and how to work from "it feels slow" to "this is why". We follow a case: users of a server called SQL01 complain that reports take ten times longer than last week.

### The three measurements

Storage performance is described by three figures, and they are different things. **IOPS**, input/output operations per second, counts how many separate read and write requests the disk completes. **Throughput** is how much data moves per second, usually in megabytes. **Latency** is how long a single request takes from being issued until it is completed, in milliseconds.

An everyday comparison helps. Think of a warehouse. Throughput is how many boxes leave the building per hour, IOPS is how many separate orders are filled per hour and latency is how long one customer waits for one order. A warehouse can ship many boxes per hour (high throughput) and still keep each customer waiting (high latency) if the queue at the door is long. Users feel latency, because each program action waits for its requests to finish. A disk with good throughput and bad latency is a slow disk to everyone using it. That is why you measure latency first.

Many requests at once form a **queue**. The counter for queue length shows how many requests are waiting for the disk. A short queue for a moment is normal. A queue that stays long means the disk cannot keep up, and the disk is the bottleneck. Reading latency and queue length together tells the story: high latency with a long queue means overload, whereas high latency with a short queue means the disk is slow on each request, which points to a faulty drive or a slow back end.

### How to measure with Windows counters

Windows exposes performance counters through Performance Monitor and the PowerShell command `Get-Counter`. The physical disk counters that matter most are `Avg. Disk sec/Read` and `Avg. Disk sec/Write`, the average time per operation, measured in seconds so that 0.015 means 15 milliseconds. Alongside them go `Current Disk Queue Length`, `Disk Bytes/sec` for throughput and `Disk Transfers/sec` for IOPS.

How good is good? The usual rule of thumb is that read latency under about 10 ms is healthy for spinning disks, and an SSD should be far lower, often under 1 or 2 ms. These are guides, not laws. The more reliable comparison is your own **baseline**, the figures you recorded when the server was working well, as module 82 described. If latency used to be 4 ms and is now 40 ms, something has changed even if 40 ms looks acceptable in a table. Always take samples over time, because a single reading may be a peak or a quiet moment.

### The usual causes

When latency rises, the cause is almost always one of a handful. Too many workloads may share one disk, so they compete for it. A **failing disk** may be retrying reads, which makes each one slow, a pattern you can confirm in the event log from lesson 1. A **degraded** array that is rebuilding competes with normal work for the same disks. Background jobs such as an antivirus scan, a backup running during business hours, indexing or a defragmentation may be using the disk heavily. In a virtual machine, the guest operating system may look slow while the real cause sits in the host or in the shared storage array that many virtual machines use, so you must look on both sides, not only inside the guest.

The workload also matters. SSDs are excellent at many small random reads, as databases perform. Spinning disks are best at large sequential transfers, like backups, because the head does not have to jump around. A random database workload on slow spinning disks is a mismatch no tuning will fix. Features such as caching, tiering and write settings can help, but they should come after you know where the time is going, not before.

### From complaint to cause

A sensible order of work saves time. First, confirm the complaint is real and find when it began. Second, measure latency and queue length on the disks involved, and compare them with the baseline. If latency is normal, storage is not the problem, and you stop looking at it. Third, if it is high, find who is generating the load. Resource Monitor's Disk tab shows the processes doing the most I/O, and the Sysinternals tool Process Monitor shows which files they touch. Fourth, ask what changed that day: a new backup schedule, an update, new software, an extra virtual machine on the same datastore. Fifth, check the health of the disks and the array, because a drive that is retrying is slow long before it fails.

Only then think about hardware. Adding faster disks to a server whose slowness comes from a runaway scan only moves the problem and costs money. When you do need to know what the hardware can do, Microsoft's **DiskSpd** tool generates controlled storage load and reports IOPS, throughput and latency. Run it on a test volume or at a quiet time, never on a busy production disk during working hours, since the test itself creates the very load you are trying to avoid.

### In practice

On SQL01, sample the main counters every 5 seconds for a minute. The first two are in seconds, so multiply by 1,000 to read milliseconds:

```powershell
Get-Counter -Counter @(
    '\PhysicalDisk(*)\Avg. Disk sec/Read',
    '\PhysicalDisk(*)\Avg. Disk sec/Write',
    '\PhysicalDisk(*)\Current Disk Queue Length',
    '\PhysicalDisk(*)\Disk Bytes/sec'
) -SampleInterval 5 -MaxSamples 12
```

Suppose the D: disk shows 0.045 for reads and a queue length around 18 while it is normally 0.005 and under 2. That is 45 ms, nine times the baseline, with requests waiting. Open Resource Monitor on the Disk tab and sort by total bytes. If a backup agent is reading the database files during the day, move the backup window and the reports are fast again.

A controlled test on a spare volume, using DiskSpd, looks like this. It creates a 1 GB test file, runs for 30 seconds with 4 threads, random 8 KB I/O, 30 percent writes and 8 requests outstanding per thread, and prints latency statistics:

```cmd
diskspd.exe -c1G -d30 -t4 -o8 -b8K -r -w30 -L E:\testfile.dat
```

Delete the test file afterwards. Compare the result with the same test run when the system was healthy.

### Common mistakes

- Judging a disk by throughput alone and ignoring latency.
- Buying faster hardware before finding the cause, such as a scan or a badly timed backup.
- Running a synthetic benchmark on a production volume during working hours.
- Checking only the guest operating system when the shared storage is the bottleneck.
- Using a single sample instead of watching over time and against a baseline.

### Key ideas

- IOPS, throughput and latency are different measures, and users feel latency most.
- Read `Avg. Disk sec/Read` and `Avg. Disk sec/Write` in seconds, together with queue length, and compare them with your baseline.
- Typical causes: shared disks, a failing or rebuilding disk, background jobs, and a saturated host or array behind a virtual machine.
- Work from complaint to measurement to the process or file causing the load, then ask what changed.
- Use DiskSpd only on test volumes or at quiet times.

### Key terms

- **IOPS**: input/output operations per second.
- **Latency**: the time one storage request takes.
- **Throughput**: the amount of data moved per second.
- **Queue length**: the number of requests waiting for the disk.
- **Baseline**: recorded normal figures to compare against.
- **DiskSpd**: a Microsoft command-line tool for generating storage load.

## Lesson 5: Recover data safely

When data goes missing or a disk starts failing, the first few minutes decide whether the data can be recovered at all. Most permanent losses are caused less by the original failure than by what happened next: someone ran a repair tool, installed software onto the damaged disk, or kept the server running for hours while it overwrote what was left. The rule of the medical profession applies: first, do no harm. This lesson teaches the order in which to try recovery, how to copy data off a damaged disk without making it worse, what to do about encrypted volumes and physically damaged drives, and how to prove the recovery worked. Our example is a department share on FS03 where a manager reports that a project folder has disappeared, while the same server shows disk errors.

### Stop, then work from copies

The first action is to **stop writing** to the affected disk. A deleted file is not erased at once: the file system marks its space as free, and the data stays until something new is written there. Every write you cause, by installing a program, saving a log or letting users carry on working, may land on top of the data you want. If the volume is on a server in production, take the share offline or put the server into a state where nothing changes it, and tell users why.

The second principle is to work from copies, never from the original. If the disk is failing, every read of it risks the next failure. The professional approach is to make a **disk image**, a sector-by-sector copy of the whole disk onto healthy storage, and then do all the recovery work on the image. If something goes wrong, you can start again from the image, whereas a mistake on the original is permanent. When the volume is healthy and only files are missing, you need no image, but you still restore into a different location instead of over the original.

### Try the easy sources first

Before you reach for specialist tools, check the places where a copy probably already exists, because they are faster and far more reliable. Look in the Recycle Bin, though files deleted from a network share skip it. Check **Previous Versions**, which are shadow copies, point-in-time snapshots that the **Volume Shadow Copy Service (VSS)** takes of a volume on a schedule. Many file servers take them twice a day. Look in the backup, which should be the real answer to most losses, and in version history in OneDrive or SharePoint if the files were synchronised there. Check replicas such as another DFS folder target, and ask the user whether they emailed the file or kept a local copy.

Only when none of these has the data should you try recovering deleted files directly from the disk. Undelete tools scan free space for file signatures and can find files not yet overwritten, but they give no guarantee. They never recover names and folder structure reliably, and on an SSD the **TRIM** command, which tells the drive which blocks are free so it can erase them in the background, often destroys deleted data within minutes. That is another reason a backup is worth far more than a recovery tool.

### Damaged disks: copy what you can

If the volume mounts but the disk is unhealthy, copy the most valuable data first and do it gently. Robocopy, the robust file copy tool, is suited to this. Setting a low retry count and a short wait is essential, since the default, which is a million retries with 30-second waits, can leave a failing disk grinding on one unreadable file for days. Log what was copied and what failed, so you know exactly what is missing. Copy to a different, healthy disk, and prioritise: start with the folders the business needs most.

Do not run `chkdsk` or any repair tool first. As lesson 3 explained, repairs change structure and may delete the entries that lead to your files. Copy first, repair later, and only if you still need the original.

If the drive is not detected at all, clicks, grinds or has been in water or fire, stop. Powering it on repeatedly can destroy the platters. Physically damaged drives go to a **specialist data recovery service**, which works in a clean room. Choose one under a contract that covers confidentiality, because they will see everything on the disk.

### Encrypted volumes

A volume protected with BitLocker adds a rule: without the key, the data cannot be read by anyone, including a recovery service. When the normal unlock fails, for example after the disk moves to another machine or a firmware change, BitLocker asks for the **recovery key**, a 48-digit number. The key must be stored somewhere other than the encrypted disk itself: in Active Directory, in Microsoft Entra ID, or in a secure record. Check that the key exists before you need it, as the commands below show. Finding that no key was ever saved, after the disk has failed, means the data is gone for good.

### Privacy, records and proof

Recovery often exposes files the technician would not normally see, such as personal records or finance documents. Follow your organisation's policy: ask who owns the data and who may see it, use the least access that gets the job done, and keep a short record of who handled what and when. The record is also your protection if someone later questions what happened.

Finally, **verify**. A copy that finished with no errors is not a successful recovery until someone opens the files. Open a sample of the recovered documents, compare file counts and sizes with what you expected, and ask the owner to confirm that the project folder is complete. After that, work out why the data was lost and fix that: a missing backup, a share without Previous Versions, a failing disk nobody monitored.

### In practice

On FS03, the manager's folder is gone but the disk logs errors. First stop users writing to the share. Then list the shadow copies of the data volume, to see if a snapshot from before the deletion exists:

```powershell
vssadmin list shadows /for=D:
```

Each shadow copy shows a creation time. In Explorer, right-click the parent folder, choose Properties and then Previous Versions, pick a snapshot from before the loss and copy the folder out to a different location, not back over the original.

If there is no snapshot and the disk is unhealthy, copy what remains to a healthy disk. `/E` includes subfolders, `/R:1 /W:1` mean one retry and a one-second wait, `/COPY:DAT` copies data, attributes and timestamps, and `/LOG` records what happened:

```powershell
robocopy D:\Projects E:\Rescue /E /R:1 /W:1 /COPY:DAT /LOG:E:\Rescue\copy.log
```

Read the log for lines saying a file could not be copied: those are the files you still have to recover another way.

For a BitLocker volume, confirm the protectors, including the recovery password ID, so you can match it to the key stored in Active Directory or Entra ID:

```powershell
manage-bde -protectors -get D:
```

Write the record: what was lost, what you did and in what order, what was recovered, and what was not. Keep it with the ticket.

### Common mistakes

- Installing recovery software onto the disk you are trying to recover.
- Running chkdsk or another repair before copying the data.
- Trying to repair a clicking or undetected drive yourself.
- Restoring over the original instead of to a separate location.
- Declaring success without opening the recovered files and confirming with the owner.

### Key ideas

- Stop writing to the affected disk at once, because deleted data survives only until it is overwritten.
- Work from an image or a copy. Never experiment on the original.
- Check easy sources first: Recycle Bin, Previous Versions, backups, version history and replicas.
- Undelete tools offer no guarantee, and TRIM on SSDs makes recovery unlikely.
- Copy from damaged disks with low retries, log the failures, and send physically damaged drives to a specialist.
- Encrypted volumes need the recovery key, stored away from the disk. Verify the recovery and keep a record.

### Key terms

- **Disk image**: a sector-by-sector copy of a disk.
- **Previous Versions**: older copies of files kept by shadow copies.
- **Volume Shadow Copy Service (VSS)**: the Windows feature that takes consistent point-in-time snapshots.
- **TRIM**: an SSD command that tells the drive which blocks are free to erase.
- **Recovery key**: the code that unlocks a BitLocker volume when normal unlock fails.
- **Robocopy**: the Windows command-line tool for robust file copying.

