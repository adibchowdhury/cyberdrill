# Module 91: Storage Troubleshooting

Storage problems are among the most serious a Windows administrator meets, because the data on the disk is often the one thing that cannot be rebuilt. A failing drive, a full volume, a corrupted file system or a slow disk each look different and need different handling. This module teaches you to recognize disk failures early, deal with capacity problems, repair a damaged file system with chkdsk, find the cause of slow storage, and recover data without making a bad situation worse.

## Lesson 1: Disk failures

Disks fail. Hard drives wear mechanically and SSDs wear out their flash cells. Redundancy such as RAID or Storage Spaces keeps a server running through one failure, but only if you notice it.

### Key ideas
- Warning signs: Windows events from the **disk** and **storage** sources, slow reads, files that will not open, the system hanging briefly, and **SMART** warnings from the drive.
- **SMART** (Self-Monitoring, Analysis and Reporting Technology) is health data kept by the drive. It can warn of reallocated sectors or wear, but a drive can fail with no SMART warning at all.
- Event **7** (bad block), **11** (controller error), **51** (paging error) and **153** (I/O retried) from the Disk source are common clues. Treat repeated ones as serious.
- In a **mirror**, **parity** array or Storage Spaces pool, one failed drive leaves the data available but **degraded**. A second failure can mean data loss, so replace the first quickly.
- A **hardware RAID** controller reports through its own tool. Windows may only see a single healthy volume.
- A failing **cable, backplane or controller** can look like a failing disk. Check whether more than one disk reports errors.
- A drive that is failing should be replaced, not repaired. Check that a good, tested **backup** exists first.

### In practice
- See the health of physical disks and storage pools:

```powershell
Get-PhysicalDisk | Format-Table FriendlyName, MediaType, HealthStatus, OperationalStatus, Size
Get-StoragePool | Format-Table FriendlyName, HealthStatus, OperationalStatus
Get-VirtualDisk | Format-Table FriendlyName, ResiliencySettingName, HealthStatus
```

- Read reliability counters, which include temperature, wear and read errors on many drives:

```powershell
Get-PhysicalDisk | Get-StorageReliabilityCounter |
    Select-Object DeviceId, Temperature, Wear, ReadErrorsTotal, ReadLatencyMax
```

- Search the System log for disk errors:

```powershell
Get-WinEvent -FilterHashtable @{ LogName='System'; ProviderName='disk'; Level=2,3 } -MaxEvents 20
```

- To replace a drive in a Storage Spaces pool, add the new disk, retire the failed one, then check the repair job:

```powershell
Set-PhysicalDisk -FriendlyName "PhysicalDisk3" -Usage Retired
Get-StorageJob
```

### Common mistakes
- Ignoring a degraded array because "everything still works".
- Replacing a drive without checking that the backup is good.
- Rebuilding a RAID set on an old, worn drive that is about to fail too.
- Trusting SMART as proof of health.

### Key terms
- **SMART**: health data a drive reports about itself.
- **Degraded**: a redundant volume running with a failed member.
- **RAID**: combining disks for speed, protection or both.
- **Storage Spaces**: the Windows feature that pools disks and builds resilient volumes.
- **Hot spare**: an unused drive that takes over automatically when another fails.

## Lesson 2: Capacity issues

A full volume stops databases, mail, logging and updates. Capacity problems are predictable, so they should never be a surprise.

### Key ideas
- Windows needs free space to work. A system drive that is nearly full cannot install updates or write page files and temp files.
- Common space users: **logs**, the **WinSxS** component store, old **Windows Update** files, user profiles, **shadow copies**, **memory dumps**, **backups** kept on the same disk, and database or **transaction log** files.
- **Quotas** and **thin provisioning** can make a share or virtual disk look larger than the real space behind it. Running out of the underlying space is a failure that surprises people.
- Growth is a **trend**. A volume at 85 percent and growing 2 percent a week has about seven weeks left. Use the rate, not only the current number.
- **Deduplication** and **compression** save space on suitable data, such as file shares and VHDX libraries.
- Expanding a volume is simple on virtual disks and SANs. Check the order: grow the underlying disk, then extend the partition.
- **Fragmentation** is rarely the cause of a space problem. Do not confuse the two.

### In practice
- Check free space on every volume:

```powershell
Get-Volume | Where-Object DriveLetter |
    Select-Object DriveLetter, FileSystemLabel,
        @{n='SizeGB';e={[math]::Round($_.Size/1GB,1)}},
        @{n='FreeGB';e={[math]::Round($_.SizeRemaining/1GB,1)}}
```

- Find the biggest folders under a path:

```powershell
Get-ChildItem C:\ -Directory -Force -ErrorAction SilentlyContinue | ForEach-Object {
    $size = (Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue |
        Measure-Object Length -Sum).Sum
    [pscustomobject]@{ Folder = $_.FullName; GB = [math]::Round($size/1GB,2) }
} | Sort-Object GB -Descending | Select-Object -First 10
```

- Clean up the component store safely and review shadow copy usage:

```powershell
DISM /Online /Cleanup-Image /StartComponentCleanup
vssadmin list shadowstorage
```

- Extend a volume after growing its disk:

```powershell
$max = (Get-PartitionSupportedSize -DriveLetter D).SizeMax
Resize-Partition -DriveLetter D -Size $max
```

- Add a disk-space alert (see module 84) at 80 and 90 percent so there is time to act.

### Common mistakes
- Deleting files from `C:\Windows\WinSxS` by hand. Use DISM, because manual deletion can break servicing.
- Deleting data without checking who owns it.
- Fixing a full disk but not the cause, such as a log with no rotation.
- Alerting only at 95 percent, when there is no time to react.

### Key terms
- **Capacity planning**: predicting future space needs from growth trends.
- **Quota**: a limit on how much a user or folder can store.
- **Thin provisioning**: allocating more storage on paper than physically exists.
- **Deduplication**: storing identical data blocks once to save space.
- **WinSxS**: the Windows component store, managed through DISM.

## Lesson 3: Filesystem corruption and chkdsk

A power cut, a crash or a failing disk can leave NTFS in an inconsistent state. Windows has tools to find and repair the damage.

### Key ideas
- NTFS keeps a **journal** so most crashes recover on their own. Corruption appears when metadata, such as the file table or directory index, is damaged beyond what the journal can fix.
- Signs: files or folders that vanish or cannot be opened, **RAW** volumes that Windows will not read, errors about a corrupt file system, and a volume marked **dirty**.
- **chkdsk** scans a volume and, with the right switches, repairs it. `chkdsk /f` fixes file system errors. `chkdsk /r` also searches for bad sectors and recovers readable data, which takes much longer.
- A volume in use cannot be repaired offline. chkdsk offers to run at the next restart, or on a server, it dismounts the volume.
- Windows Server also has **online self-healing** NTFS, and `Repair-Volume` can scan online and fix many problems without taking the volume offline.
- **ReFS** volumes use checksums and repair from a mirror copy automatically where redundancy exists, and are not checked with chkdsk the same way.
- **Corruption is a symptom.** If it keeps coming back, suspect the disk, the controller, the driver or the power supply.
- chkdsk repairs structure, not content. It can **delete or move** damaged files into `found.000` folders.

### In practice
- Read-only scan first, so nothing changes:

```powershell
Repair-Volume -DriveLetter D -Scan
chkdsk D:
```

- If the scan finds problems, make sure a backup exists, then repair:

```powershell
Repair-Volume -DriveLetter D -OfflineScanAndFix
chkdsk D: /f
```

- Check whether Windows has marked a volume dirty:

```powershell
fsutil dirty query D:
```

- Check the system file integrity after crashes, in this order:

```powershell
sfc /scannow
DISM /Online /Cleanup-Image /RestoreHealth
```

- Read the chkdsk result in the Application log (source Wininit or Chkdsk) after a restart, and look for bad sectors or repeated corruption.

### Common mistakes
- Running `chkdsk /r` on a failing disk. The heavy read load can finish it off. Copy the data first.
- Running a repair before backing up, when the repair might remove files.
- Rebooting a server in the middle of a chkdsk at startup.
- Treating a clean chkdsk result as a clean bill of health for the disk itself.

### Key terms
- **NTFS journal**: the log that helps NTFS recover from crashes.
- **chkdsk**: the tool that checks and repairs a volume's file system.
- **Dirty bit**: a flag showing the volume was not shut down cleanly.
- **RAW**: a volume whose file system Windows cannot recognize.
- **ReFS**: the Resilient File System, which uses checksums to detect corruption.

## Lesson 4: Storage performance

A server can have plenty of free space and healthy disks and still feel slow. Storage performance is mostly about **latency**, how long each request takes.

### Key ideas
- Measure three things: **IOPS** (operations per second), **throughput** (megabytes per second) and **latency** (milliseconds per operation). Users feel latency most.
- Rough guidance for latency on a disk counter: under about 10 ms is good for spinning disks, and SSDs should be far lower. Compare with your own baseline from module 82.
- **Queue length** shows requests waiting. A sustained long queue means the disk is the bottleneck.
- Common causes: too many workloads on one disk, a **failing disk** retrying reads, an **antivirus scan**, a backup running during business hours, a **degraded** array rebuilding, and a virtual machine sharing a saturated datastore.
- **Random** small reads suit SSDs. **Sequential** large transfers suit spinning disks. Using the wrong type for a workload gives poor results.
- In a virtual machine, the slowness may be on the host or the storage array, not in the guest. Look at both sides.
- Cache, tiering and write settings help, but only after you have found where the time goes.

### In practice
- Sample the key counters for a minute:

```powershell
Get-Counter -Counter @(
    '\PhysicalDisk(*)\Avg. Disk sec/Read',
    '\PhysicalDisk(*)\Avg. Disk sec/Write',
    '\PhysicalDisk(*)\Current Disk Queue Length',
    '\PhysicalDisk(*)\Disk Bytes/sec'
) -SampleInterval 5 -MaxSamples 12
```

Values for `Avg. Disk sec/Read` are in seconds, so 0.015 means 15 ms.

- Find which process is doing the I/O with Resource Monitor (Disk tab) or Process Explorer, and check the Sysinternals tool Process Monitor for the files involved.
- Test a disk's capability with the Microsoft **DiskSpd** tool on a test volume, never on a busy production disk at peak time.
- Compare against the baseline: when did it get slow, and what changed that day? Look at backups, updates, new software and added virtual machines.
- Check the health of the disk too. A drive with many retries is slow before it fails.

### Common mistakes
- Judging a disk by throughput alone and ignoring latency.
- Adding faster hardware before finding the cause, such as a runaway scan.
- Running a synthetic benchmark on a production volume during the working day.
- Checking only the guest operating system when the problem is in the shared storage.

### Key terms
- **IOPS**: input/output operations per second.
- **Latency**: the time one storage request takes.
- **Throughput**: the amount of data moved per second.
- **Queue length**: the number of requests waiting for the disk.
- **DiskSpd**: a Microsoft command-line tool for generating storage load.

## Lesson 5: Recover data safely

When data is missing or a disk is failing, what you do in the first minutes decides whether it can be recovered. The first rule is the doctor's: do no harm.

### Key ideas
- **Stop writing** to the affected disk. New writes can overwrite the very data you want back.
- Work from **copies**. For a failing disk, make a sector-level image to another drive and recover from the image, rather than stressing the original.
- Look at the **easy sources first**: the Recycle Bin, **Previous Versions** (volume shadow copies), the file server's snapshots, **backups**, OneDrive or SharePoint version history, and replicas such as DFS targets.
- For deleted files with no backup, undelete tools can sometimes find data that has not been overwritten. Results are never guaranteed, and SSDs with **TRIM** often erase deleted data quickly.
- **Encrypted** volumes (BitLocker) need the recovery key. Without it, the data is gone. Keep keys in AD or Entra ID, not on the same disk.
- A physically damaged drive, such as one that clicks or is not detected, goes to a **specialist recovery service**. Do not try heroic fixes yourself.
- Decide who owns the data and who is allowed to see it. Recovery can expose sensitive files, so follow policy and keep a record of who handled what.
- After recovery, **verify** the data opens and is complete, then work out why it was lost.

### In practice
- Restore a previous version of a file from a share or volume snapshot:

```powershell
vssadmin list shadows /for=D:
```

Then use Previous Versions in Explorer, or copy from the shadow copy path, to a different location than the original.

- Copy data from a damaged volume to a healthy disk, keeping going on errors and logging what failed:

```powershell
robocopy D:\Data E:\Rescue /E /R:1 /W:1 /COPY:DAT /LOG:E:\Rescue\copy.log
```

A low retry count and short wait stop a failing disk from stalling for hours on each bad file.

- Check the recovery keys for a BitLocker volume before you need them:

```powershell
manage-bde -protectors -get D:
```

- Write a short record: what was lost, what was done, in what order, and the result.

### Common mistakes
- Installing recovery software onto the disk you are trying to recover.
- Running chkdsk or a repair first, which may change the data.
- Trying to repair a clicking drive yourself.
- Declaring success without opening the recovered files.

### Key terms
- **Disk image**: a sector-by-sector copy of a disk.
- **Previous Versions**: older copies of files kept by shadow copies.
- **Volume Shadow Copy Service (VSS)**: the Windows feature that takes consistent point-in-time snapshots.
- **TRIM**: an SSD command that tells the drive which blocks are free to erase.
- **Recovery key**: the code that unlocks a BitLocker volume when normal unlock fails.
