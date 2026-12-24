# Module 28: Storage Monitoring and Capacity

"No space left on device" stops services, logins and databases, and it usually arrives at the worst moment. This module teaches you to read disk usage, find what filled a disk, understand why a filesystem can be full with free space showing, limit users with quotas, plan for growth before the alarm goes off, and read a drive's own health data to replace it before it fails. It uses the filesystem, mounting and LVM ideas from Modules 19 to 22, and the logging ideas from Module 17.

## Lesson 1: Disk usage with df and du

Every administrator is eventually asked "how full is the disk?", and the honest answer takes two different commands. Suppose a server called `files01` has a root filesystem that monitoring says is at 96 percent. By the end of this lesson you will know how to read that number, how to see where the space went, and why the two main tools sometimes give different answers.

### Two questions, two commands

`df` (disk free) and `du` (disk usage) sound alike, but they measure different things. `df` asks each **filesystem** how much space it has, how much is used and how much is left. The filesystem knows this because it keeps its own bookkeeping. `du` does not ask the filesystem for a total at all. It walks through a directory, looks at every file, and adds up their sizes. So `df` answers "how full is this disk?" and `du` answers "how big is this directory?".

That difference explains most of the confusion. `df` counts everything the filesystem has allocated, including the file system's own structures and files that no longer have a name. `du` counts only what it can reach by name. They usually agree closely, and when they do not, the gap is a clue.

### Reading df

By default `df` prints sizes in 1 KB blocks, which nobody enjoys reading. Add `-h` for human-readable sizes such as `38G`, and `-T` to show the filesystem type. You can also name a path, and `df` shows the filesystem that holds that path: `df -h /var` reports on whichever disk `/var` lives on, which is useful because on many servers `/var`, `/home` and `/` are separate filesystems (Module 22 explained why).

The columns are **Size**, **Used**, **Avail** and **Use%**. You may notice that Used plus Avail is less than Size. On ext4, about 5 percent of the blocks are **reserved** for the root user by default, so that a full disk cannot stop root from logging in and fixing things. Ordinary users see the filesystem as full when only the unreserved part is gone, which is why `Use%` can reach 100 while root can still write.

The listing also contains lines for `tmpfs` and `devtmpfs`. These are filesystems that live in memory, not on a disk, so they are not disk space. Concentrate on the real devices, such as `/dev/sda2` or `/dev/mapper/vg0-root`.

### Reading du

`du -sh /var/log` prints a single total for a directory: `-s` means summarise and `-h` means human-readable. To see where that total comes from, `du -h --max-depth=1 /var/log` prints a line for each subdirectory one level down. Piping the output through `sort -h` orders the lines by size, so the biggest are at the bottom, and `tail` shows only those. Add `-x` to make `du` stay on one filesystem. Without it, running `du /` also walks into every other mounted disk and into `/proc`, and gives you a misleading answer.

### When df and du disagree

Sometimes `df` says 38 GB used and `du` can find only 20 GB. The usual cause is a **deleted file that a running program still has open**. When you delete a file, you remove its name. The data stays on the disk for as long as any process holds the file open, and the space is freed only when the last one lets go. So a large log deleted with `rm` while the service was still writing to it vanishes from `du` but keeps filling `df`. The next lesson shows how to find these files. The other common cause is a mount hiding data: if files were written into `/data` before a disk was mounted over it, they are still on the root filesystem but invisible under the mount.

### Alerting before it is full

A disk is easier to deal with at 80 percent than at 100. Most teams set a warning at around 80 percent and a critical alert at around 90, so that someone has time to act. The thresholds belong to the workload: a disk that grows by a gigabyte a month can sit at 90 percent for a year, while a database volume that grows by a gigabyte an hour cannot. Percentages also mislead on very large disks: 10 percent free on a 20 TB volume is still 2 TB, while 10 percent free on a 20 GB root filesystem is a single bad afternoon of logging. Alert on free space in absolute terms as well as on `Use%` when you can.

When `Use%` jumps, the first thing to find out is whether it climbed slowly or all at once. A slow climb points to growth such as logs and caches. A sudden jump points to a single event, such as a runaway process, a large copy or a restore. The next lesson shows how to chase either one down.

### In practice

See the real filesystems on `files01`, leaving out the memory ones, and check one directory:

```bash
df -hT -x tmpfs -x devtmpfs
du -sh /var/log
```

`-x tmpfs -x devtmpfs` excludes those two filesystem types. Rank the top level of the root filesystem by size. The command may take a while on a large disk and needs `sudo` to read every directory:

```bash
sudo du -xh --max-depth=1 / | sort -h | tail
```

Here is a one-line check a script or monitoring tool can use. It prints any filesystem above 85 percent, skipping the heading line:

```bash
df --output=pcent,target | awk 'NR>1 && $1+0 > 85'
```

`findmnt -T /var/log` tells you which filesystem a path belongs to when you are not sure.

### Common mistakes

- Comparing the `df` and `du` totals and assuming one of them is wrong.
- Running `du /` without `-x` and crossing into other mounts.
- Treating `tmpfs` entries as disk usage.
- Waiting for 100 percent before looking.

### Key ideas

- `df` reports per filesystem as the filesystem sees it; `du` adds up the files it can reach.
- Use `-h` for readable sizes and `-T` for the type; name a path to see the filesystem that holds it.
- Used plus Avail is less than Size because ext4 reserves space for root.
- `tmpfs` lives in memory and is not disk space.
- A deleted file still held open by a process makes `df` larger than `du`.

### Key terms

- **df**: reports used and free space per filesystem.
- **du**: reports space used by files and directories.
- **Use%**: the share of the filesystem in use.
- **Reserved blocks**: space kept for root on ext filesystems.
- **tmpfs**: a filesystem stored in memory.

## Lesson 2: Finding what fills a disk

Knowing the disk is 96 percent full is not the same as knowing why. The job now is to find the files responsible, free the space safely, and make sure it does not fill again. This lesson walks through that for `files01`, whose root filesystem keeps filling up.

### Drilling down

The method is simple, and it works every time: start at the top of the full filesystem, find which directory is biggest, go into it, and repeat. With `du --max-depth=1` you list the sizes of everything one level down. If `/var` is the biggest entry, run it again on `/var`. If `/var/log` is the biggest there, run it on `/var/log`. After three or four steps you are looking at the actual files. Always follow the biggest entry, and always use `-x` so you stay on the filesystem you are investigating.

If you would rather browse than type, `ncdu` is an interactive explorer built on the same idea. It scans a directory, then lets you move through the results with the arrow keys and see sizes sorted. It may need installing, and it scans the whole tree, so on a busy production disk the scan itself creates load. For one huge file, `find` is more direct: `find /var -xdev -type f -size +500M` lists every file over 500 MB on that filesystem.

### What usually fills disks

You will see the same culprits again and again. Logs under `/var/log` that were never rotated, so one file grows forever. The journal, which can be trimmed. Package caches that the package manager keeps after installing. Old kernels left behind by updates. Core dumps, in `/var/lib/systemd/coredump`. Container and virtual machine images. Database files and backups, often a backup job that writes a new copy each night and never removes the old ones.

Each has a safe way to free space. The systemd journal is trimmed with `journalctl --vacuum-size=500M` to keep at most 500 MB, or `journalctl --vacuum-time=2weeks` to keep two weeks. Package caches are cleared with `apt clean` on Debian and Ubuntu and `dnf clean all` on RHEL-family systems. Logs should be rotated and compressed by `logrotate` instead of deleted. The pattern is to understand what the file is, who writes it and whether it is needed, and only then rotate, compress, move or remove it. A file under `/var/lib` that a database uses is not a candidate for deletion just because it is large.

### Space that does not come back

Recall from the last lesson that deleting a file someone has open does not free the space. If `df` stays high after you removed a large log, ask the kernel which deleted files are still open: `lsof +L1` lists open files whose link count is below one, meaning they have no name any more. The output names the process that holds each one. Restarting that service closes the file and releases the space. If you cannot restart it, you can empty the file without removing it by truncating it, for example with `truncate -s 0 /var/log/app.log`. The program keeps writing to the same, now empty, file, and the space is returned at once. This is also the better habit for a live log in the first place: truncate it rather than delete it.

### Fix the cause, not only the symptom

Freeing 20 GB buys you time and no more. Ask why the files grew. Was a debug option left on? Did a job start failing and retrying, filling the log with errors? Did a backup stop being pruned? Record the cause, because the ticket requester will want to know, and set up the control that prevents a repeat: rotation, a smaller retention period, or an alert at 80 percent.

It also pays to look at timestamps. `ls -lh --time=mtime` or `find -newermt` on the large files shows when they were last written and, with the creation pattern, when the growth began. If a log started growing fast on the day of a deployment, you have found your lead, and you can hand the application owner something concrete: which file, how fast and since when. Sorting by size shows what is big; sorting by time shows what changed, and the cause is often the thing that changed. Keep a short note of every file you remove or truncate and how much space it freed, so that the incident report matches what actually happened.

### In practice

Drill down from the root on `files01`:

```bash
sudo du -xh --max-depth=1 / | sort -h | tail -5
sudo du -xh --max-depth=1 /var | sort -h | tail -5
```

Suppose `/var/log` is the winner. Find large files in it and look for deleted files that are still open:

```bash
sudo find /var -xdev -type f -size +200M -exec ls -lh {} +
sudo lsof +L1
```

`-exec ls -lh {} +` runs `ls -lh` on the matching files so you see their sizes and dates. In the `lsof` output the first column is the program and the `PID` column identifies it. Now free space in ways that do no harm:

```bash
sudo journalctl --vacuum-time=14d
sudo apt clean
```

Finally, check `df -h /` again to confirm the number moved.

### Common mistakes

- Deleting a large log with `rm` while a service still has it open, so no space is freed.
- Removing files in `/var/lib` or `/var/log` that a service needs.
- Running `du` on a huge filesystem at peak time without thinking about the load.
- Fixing the symptom and never finding why the files grew.

### Key ideas

- Work down from the full filesystem, one level at a time, always following the biggest entry, with `du -x`.
- `ncdu` browses interactively; `find -size` locates single large files.
- Typical culprits are unrotated logs, the journal, package caches, old kernels, core dumps, images and backups.
- `lsof +L1` finds deleted files that are still open; restart the service or truncate instead of deleting.
- Find why usage grew, and add rotation or an alert so it does not happen again.

### Key terms

- **ncdu**: an interactive disk usage explorer.
- **find -size**: a filter for files of a given size.
- **lsof +L1**: lists open files that have been deleted.
- **Journal vacuum**: trimming the systemd journal to a size or age.
- **Log rotation**: archiving and removing old logs on a schedule.

## Lesson 3: Inodes and the 'no space left' mystery

Here is one of the most confusing faults in Linux. A service fails with `No space left on device`. You run `df -h` and it shows 40 percent free. Nothing makes sense, and it is easy to waste an hour. The explanation is that a filesystem has more than one kind of space, and you have run out of the one `df -h` does not show.

### What an inode is

A file is stored in two parts. The contents go into data blocks. Everything else about the file, such as who owns it, its permissions, its size, its timestamps and which blocks hold its data, goes into a small record called an **inode**. The file's name is not in the inode. The name lives in a directory entry that points at the inode, which is why one file can have several names.

Every file and every directory uses exactly one inode, however small it is. A zero-byte file uses an inode and no data blocks. A 10 GB file also uses one inode.

### Why you can run out

On ext4, the number of inodes is decided when the filesystem is formatted, and it cannot be changed afterwards. By default `mkfs.ext4` creates roughly one inode for every 16 KB of space, which is plenty for ordinary use. But a program that creates millions of tiny files, such as a mail queue, a PHP session directory, a cache or a script gone wrong, can use every inode while the data blocks are nearly empty. When the last inode is taken, the kernel cannot create a new file, and it reports the same error as a full disk. XFS allocates inodes as needed and is much less likely to hit the problem, though it has limits of its own.

### Spotting it

`df -i` shows inode use in the same layout as `df`. The column `IUse%` is the share of inodes taken. If `df -h` shows free space and `df -i` shows `IUse%` at 100, you have found it. This is why a good first reaction to "no space left on device" with free blocks is always to run both commands.

The inode figure matters beyond one server: a monitoring check that watches only block usage will never warn you about this failure, so add inode usage to your alerts as well.

Then you need to know where the files are. Counting files per directory, rather than their size, points at the guilty directory. Typically it is something obvious, such as one cache directory with millions of entries.

### Cleaning up safely

Removing millions of files is slow, and the obvious command fails. Typing `rm /var/spool/example/*` makes the shell expand the wildcard into millions of names, which exceeds a built-in limit and gives `Argument list too long`. Use `find` instead, which walks the directory itself: `find /var/spool/example -type f -mtime +7 -delete` removes files older than seven days. Always run the same command without `-delete` first, to see what it would touch. Deleting the wrong directory of small files is as harmful as deleting the wrong large one.

Because ext4 inodes are fixed, you cannot add more to an existing filesystem. If a workload really needs many small files, the fix is to create the filesystem with a better ratio. `mkfs.ext4 -i 8192` allocates one inode per 8 KB, and `-N` sets the exact count. Or put the workload on XFS. Both choices are made before any data is stored. If the filesystem already exists and cannot be reformatted, the practical options are to delete or archive the small files, or to bundle them: a directory of a million session files can be packed into one archive with `tar`, which uses a single inode, and the originals removed. Then change whatever creates the files so that it cleans up after itself, for example by giving its cache a maximum age.

One more detail explains why deleting is slow: for each file, the filesystem must update the directory, free the inode and release its blocks, and with millions of files this is thousands of small writes. Expect it to take minutes, and run it with `nice` or `ionice` on a busy server so that the application sharing the disk does not suffer. Do not interrupt it half way and start again with a different command; `find -delete` can simply be run a second time and carries on where the first stopped.

If the error persists when both blocks and inodes are free, look further: the filesystem may have been remounted read-only after errors, the user may have hit a quota (the next lesson), or a container may have its own storage limit.

### In practice

Check both kinds of space on `/var`:

```bash
df -h /var
df -i /var
```

Find which directories hold the most files. This command lists every file under `/var`, keeps the first four path components, counts duplicates and shows the busiest:

```bash
sudo find /var -xdev -type f | cut -d/ -f1-4 | sort | uniq -c | sort -n | tail
```

After you have confirmed that an application cache is safe to prune, preview it, then remove files over seven days old:

```bash
sudo find /var/spool/example -type f -mtime +7 | head
sudo find /var/spool/example -type f -mtime +7 -delete
```

### Common mistakes

- Looking only at `df -h` and concluding that the error makes no sense.
- Deleting with a wildcard and hitting the argument limit.
- Running `-delete` before listing what matches.
- Believing you can add inodes to an ext4 filesystem in place.

### Key ideas

- An inode holds a file's metadata and the location of its data; every file and directory uses one.
- ext4 fixes the inode count at format time; running out looks exactly like a full disk.
- `df -i` shows inode use; 100 percent `IUse%` with free blocks is the diagnosis.
- Millions of small files are the usual cause; find the directory and clear it with `find ... -delete`, after previewing.
- Prevent a repeat with a different inode ratio or filesystem when the filesystem is created.

### Key terms

- **Inode**: the record that holds a file's metadata and data locations.
- **IUse%**: the share of inodes in use, shown by `df -i`.
- **Directory entry**: the name that points at an inode.
- **mkfs -N**: sets the number of inodes at format time.
- **Argument list too long**: the error when a wildcard expands to too many names.

## Lesson 4: Disk quotas

Sometimes the cause of a full disk is not a fault but a person. On a file server, one user saves a 200 GB project archive in their home directory and everyone else's work stops. A **quota** is the control for this: a limit on how much a user or group may store, enforced by the filesystem itself. After this lesson you will be able to set one up, set limits and report on usage.

### What a quota limits

A quota limits one of two things for a user or group on one filesystem: the amount of space in blocks, or the number of files in inodes. This links back to the last lesson, because a quota on the number of files stops one user from using every inode too.

Each limit comes in two strengths. A **soft limit** is a warning level that may be exceeded for a limited time called the **grace period**, such as seven days. A **hard limit** can never be exceeded: the write simply fails. If the user is still above the soft limit when the grace period ends, the soft limit starts to act as a hard one until they delete enough files. So a user with a soft limit of 5 GB and a hard limit of 6 GB can go to 5.5 GB for a week but never above 6 GB, and must come back under 5 GB to reset the clock.

Quotas apply to a single filesystem. A user's limit on `/home` has no effect on `/var`, and a quota on `/home` does nothing if `/home` is not a separate filesystem and the quota system is not enabled for it.

### Turning quotas on

The steps differ by filesystem. On ext4, you first install the `quota` package. Then you add the mount option `usrquota` (for users) or `grpquota` (for groups), or both, to the filesystem's line in `/etc/fstab`, and remount it. Next, `quotacheck` scans the filesystem and builds the quota files that hold the accounting, and `quotaon` starts enforcement. Forgetting `quotaon` is the usual reason a configured quota does nothing.

XFS does quotas its own way. You enable them with the mount options `uquota`, `gquota` or `pquota` (project quotas, which limit a directory tree regardless of owner) and manage them with `xfs_quota`. The options can only be set when the filesystem is first mounted, so changing them means unmounting and mounting again, not a remount.

### Choosing sensible limits

A limit should come from what people need, not from what happens to be free. Look at current usage with `repquota -s` before you set anything, and set the soft limit a little above what typical users hold, so that only unusual use is caught. Give heavy users, such as someone who edits video or keeps large datasets, a higher limit, or a separate volume. Group quotas suit shared project directories: with `grpquota`, all files owned by the group `finance` count towards one limit, however many people write to them. It is also sensible to leave root and service accounts without quotas, since a database that hits a hard limit mid-write is a worse outcome than a full home directory.

### Setting and checking limits

`edquota <user>` opens an editor on a user's limits. For scripts, `setquota` sets limits in one command. `quota -u <user>` shows a user's usage and limits, and `repquota -a` reports on all users on all filesystems with quotas, which is the way to see who is close to the line. Block limits in these tools are in 1 KB units unless the tool says otherwise, so 5 GB is about 5,000,000.

A quota counts the blocks owned by a user's files, whichever directory they are in. If a user's files are scattered across the filesystem, the quota still counts all of them, because ownership is what is tracked, not location. This also means that a user who is over quota can delete files to get under it, but a user cannot hide data from a quota by moving it to a shared directory while still owning it.

Quotas protect a filesystem from one user, and nothing more. They tell you nothing about why usage grew, and they will not rescue a server whose problem is a runaway log. Use them together with the monitoring from the first lesson.

One more point is about people. A user who suddenly finds their work failing with "Disk quota exceeded" will phone the help desk. Announce a new quota, set the soft limit first, and use the grace period to give users time to clean up before the hard limit starts blocking them.

### In practice

On `files01`, add user quotas to the `/home` line in `/etc/fstab`. The device is an example:

```bash
/dev/vg0/home  /home  ext4  defaults,usrquota  0  2
```

Remount so the option applies, build the quota files and switch quotas on:

```bash
sudo mount -o remount /home
sudo quotacheck -cum /home
sudo quotaon /home
```

`-c` creates new quota files, `-u` is for users and `-m` skips remounting read-only during the scan. Set about 5 GB soft and 6 GB hard for the user `hana`. The first two numbers are block limits in KB and the last two are inode limits, where `0` means none:

```bash
sudo setquota -u hana 5000000 6000000 0 0 /home
sudo repquota -s /home
```

`repquota -s` prints sizes in readable units.

### Common mistakes

- Forgetting to run `quotaon` after setting mount options.
- Setting a hard limit with no warning to users.
- Using ext4 steps on an XFS filesystem.
- Confusing a quota with the filesystem's total size.

### Key ideas

- A quota limits blocks or inodes per user or group per filesystem.
- A soft limit can be exceeded for a grace period; a hard limit never can.
- ext4 needs `usrquota` or `grpquota`, then `quotacheck` and `quotaon`; XFS uses `uquota`, `gquota` or `pquota` at mount time and `xfs_quota`.
- Use `edquota`, `setquota`, `quota -u` and `repquota`.
- Warn users first; quotas limit use but do not explain growth.

### Key terms

- **Quota**: a limit on a user's or group's space or files.
- **Soft and hard limit**: a limit that can be briefly exceeded, and one that cannot.
- **Grace period**: how long the soft limit may be exceeded.
- **edquota and setquota**: tools to set quotas by editor or by command.
- **repquota**: a report of quota use for a filesystem.

## Lesson 5: Capacity planning basics

Everything so far was reactive: something filled, and you worked out why. Capacity planning is the discipline of not being surprised, by knowing in advance when you will run out and acting while there is still time. After this lesson you will be able to turn raw readings into a forecast and write a plan that someone else can follow.

### Why one reading is not enough

If you are told that a disk is 60 percent full, you cannot say whether that is fine. If it was 59 percent yesterday, you have months. If it was 20 percent last week, you have days. A single reading tells you where you are, never where you are going. What you need is a **trend**: measurements taken at regular intervals, kept so that you can compare them.

The easiest way to start is to record a reading yourself. A cron job (Module 18) that appends the date and the used space to a file once a day is enough. Monitoring systems do the same job with graphs and alerts, but the idea is identical.

### From trend to forecast

With two readings you can compute the **growth rate**: how much the usage increased divided by the days between them. The **time to full** is the free space divided by the growth rate. For `files01`, suppose the used space was 38 GB thirty days ago and is 40 GB now, and the disk is 50 GB. It grew 2 GB in 30 days, which is a little under 70 MB a day. There is 10 GB free, so it will be full in roughly 150 days. That is a useful number: it tells you there is no emergency, but the disk needs attention within five months, and to put it on a plan instead of discovering it at 03:00.

Averages hide spikes, though, so plan for peaks. A server that backs up on the last day of the month, or that logs heavily during a sales period, can use more in one night than in the previous three weeks. Look at the biggest recent jump as well as the average. Many teams also keep a safety margin, and aim to extend storage before a filesystem reaches 80 percent, since a disk that is 95 percent full leaves little room for a rebuild, a backup or a log burst.

### Space is not the only limit

A disk can be a problem long before it is full. `iostat -x 5` from the `sysstat` package prints, every five seconds, how busy each device is. The `%util` column shows the share of time the device was busy, and `await` shows how long requests wait. A disk that is near 100 percent utilised with long waits is a bottleneck even if it is half empty, and the application will feel slow without any error. The iostat manual page adds a caution: on a disk that handles requests one at a time, a value near 100 percent means saturation, but a RAID array or a modern solid-state drive can serve many requests in parallel, so `%util` alone does not show its limit and you should read `await` beside it. The first report that `iostat` prints covers the time since boot, so ignore it and read the lines after it. When you plan, you plan for speed as well as size.

### Having a way to grow

A forecast is only useful if you can act on it. With LVM (Module 21) you can add a disk to a volume group and extend the logical volume and its filesystem while the system runs. Separating workloads helps too: putting logs, databases or user data on their own volumes means that one runaway workload fills its own volume and not the root filesystem. Both are far easier to do while the disk has room than at 99 percent. On a virtual machine, growing the virtual disk in the hypervisor or cloud portal is often the first step, followed by extending the partition and the filesystem inside the guest, and that is a quick job when planned and a stressful one during an outage.

The forecast also tells you which route to take. If the answer is 150 days, you can order storage through the normal process and use a maintenance window. If it is three days, the plan is to free space now with the methods from the earlier lessons and then extend. Either way, check your forecast again after the change, because adding space resets the clock but not the growth rate.

Write the plan down so the next person does not need you: the current usage, the growth rate, the threshold that triggers action, who is alerted, and the exact steps to add space. An alert that goes to a mailbox nobody reads is not a plan.

### In practice

Record the used space once a day. `df --output=used /` prints a heading and a number, and `tail -1` keeps just the number. Put this line in a daily cron job:

```bash
echo "$(date +%F) $(df --output=used / | tail -1)" >> /var/log/root-usage.log
```

Estimate the days to full from two readings in 1 KB blocks. These are example values: a 50 GB disk, 40 GB used now and 38 GB used 30 days ago. The calculation is free space divided by daily growth:

```bash
echo $(( (50000000 - 40000000) / ((40000000 - 38000000) / 30) ))
```

This prints 150, the number of days. Watch the disk's performance for one minute, taking 12 samples five seconds apart:

```bash
iostat -x 5 12
```

### Common mistakes

- Planning from one reading with no trend.
- Ignoring the peaks, then filling up at month end.
- Alerting at 95 percent, when there is no time left to act.
- Watching space but not disk wait times.

### Key ideas

- Measure at regular intervals; a trend tells you more than a single reading.
- Time to full is free space divided by the growth rate.
- Plan for peaks and keep a margin, for example extending before 80 percent.
- `iostat -x` shows utilisation and wait; a busy disk is a problem even when it is not full.
- Know how you will add space, and write the plan down.

### Key terms

- **Capacity planning**: predicting storage needs before they happen.
- **Growth rate**: how fast usage increases.
- **Time to full**: the estimated days until space runs out.
- **Utilisation**: the share of time a disk is busy.
- **iostat**: a tool that reports device input and output statistics.

## Lesson 6: SMART and NVMe health and predicting failure

Free space tells you how full a disk is. It says nothing about whether the disk is about to die. Drives wear out and sometimes warn you first. This lesson shows you how to read those warnings so that you replace a drive on your schedule, not after it has taken a database with it.

### What SMART is

**SMART**, short for Self-Monitoring, Analysis and Reporting Technology, is a feature built into SATA and SAS hard disks and solid-state drives. The drive keeps its own counters, such as how many sectors it has had to replace, and runs its own self-tests. NVMe drives, the fast solid-state drives that connect directly to the computer's PCIe bus, report similar information through a **health log** defined by their own standard.

You read all of this with `smartctl`, from the `smartmontools` package, which is called that on both Debian-family and RHEL-family systems. A companion service, `smartd`, watches the drives in the background and can send you an alert.

### Reading the result, and what to ignore

`smartctl -H /dev/sda` prints an overall verdict: `PASSED` or `FAILED`. Treat it as a blunt instrument. A drive that says `FAILED` really is failing, but many drives still say `PASSED` while their detailed numbers are already getting worse. The detail is in `smartctl -a`, and in particular the attribute table that `-A` shows.

On SATA drives, a few attributes matter most. `Reallocated_Sector_Ct` counts sectors that went bad and were swapped for spares. `Current_Pending_Sector` counts sectors the drive could not read and has not yet dealt with, and `Offline_Uncorrectable` counts sectors that could not be fixed. A few reallocated sectors that never change are tolerable. Counts that climb from week to week mean a surface that is degrading. `UDMA_CRC_Error_Count` is different. It usually points at a bad or loose cable or connector, not a dying disk, so reseat the cable before you replace the drive. The raw numbers are chosen by the manufacturer and are not directly comparable between models, so watch how a number changes rather than its absolute value.

On NVMe, read `critical_warning`, which should be zero, `percentage_used`, the share of the drive's rated write endurance that has been consumed, `available_spare`, the reserve of spare cells and `media_errors`. A solid-state drive at 90 percent of its endurance is not about to fail today, but it is time to order its replacement.

### Self-tests and background watching

A drive can test itself. `smartctl -t short /dev/sda` runs a quick test, which the smartctl manual page describes as usually under ten minutes on an ATA disk, and `-t long` runs a thorough one that takes much longer, up to hours on a large disk, and reads the whole surface. The test runs inside the drive, and you read the outcome with `smartctl -l selftest`. A long test causes extra load, so schedule it outside peak hours.

For continuous watching, one line in `/etc/smartd.conf`, `DEVICESCAN -a -m root`, tells `smartd` to monitor every disk it finds and mail root when the checks that `-a` turns on (health status, failure reports, attribute tracking and error logs) find a problem. The service is named `smartd` or `smartmontools` depending on the distribution. Because a trend matters more than one reading, you can also record the attributes on a schedule, as you did for `df`.

### Which drives to watch first

Not every drive deserves the same attention. A single disk with no redundancy holding important data is the most urgent to monitor, because its failure means restoring from backup. A disk in a RAID array is also worth watching, since a second failure during a rebuild is how arrays are lost, and an old array often has several drives of the same age and wear. Write down the model and purchase date of each drive. Drives from one batch tend to wear similarly, which is a reason to replace them in stages instead of waiting for them all to fail within a few weeks of one another.

### What SMART cannot do

SMART predicts some failures. It does not predict all of them, and a drive can die suddenly with perfect numbers. So SMART never replaces backups or redundancy. When it does show a problem, check that a good backup exists, then replace the drive through your RAID or LVM process while the rest of the system is healthy. Also cross-check with the kernel log: repeated `I/O error` lines there, together with climbing SMART counters, are strong evidence.

One limitation to remember: a disk behind a hardware RAID controller usually shows the controller's virtual disk to the operating system, not the physical drives. `smartctl` needs a device type option, such as `-d megaraid,0`, to reach them, and the right option depends on the controller. If `smartctl` shows nothing useful, do not conclude that the disks are healthy.

### In practice

Install the tool and check a SATA drive on `files01`. Use the line for your family of distribution:

```bash
sudo apt install smartmontools
sudo dnf install smartmontools
sudo smartctl -H /dev/sda
sudo smartctl -a /dev/sda
```

Pick out only the attributes that matter, then start a short test and read its result a few minutes later:

```bash
sudo smartctl -A /dev/sda | grep -E 'Reallocated|Pending|Uncorrectable|CRC'
sudo smartctl -t short /dev/sda
sudo smartctl -l selftest /dev/sda
```

For an NVMe drive, read its health log with either tool (`nvme-cli` provides the second):

```bash
sudo smartctl -a /dev/nvme0
sudo nvme smart-log /dev/nvme0
```

Enable background monitoring, by adding this line to `/etc/smartd.conf`:

```bash
DEVICESCAN -a -m root
```

And look for matching errors in the kernel log:

```bash
sudo dmesg | grep -i -E 'I/O error|ata[0-9]+.*error|nvme.*error'
```

### Common mistakes

- Trusting `PASSED` and never reading the attributes.
- Treating one raw attribute value as meaningful without checking how it changes. Raw values are vendor-specific.
- Replacing a disk because of a CRC error count when a loose or faulty cable is the more likely cause.
- Running `smartctl` against a disk behind a RAID controller without the right device type and then assuming there is no data.
- Running a long self-test during peak load on a busy server.
- Assuming SMART will warn before every failure and skipping backups.

### Key ideas

- SMART is the drive's own health reporting; NVMe has an equivalent health log; `smartctl` reads it and `smartd` watches it.
- `PASSED` is a weak signal; read attributes such as reallocated, pending and uncorrectable sectors, and for NVMe `percentage_used`, `available_spare` and `media_errors`.
- Trends matter more than single raw values, and CRC errors often mean a cable fault.
- SMART predicts only some failures, so keep backups and redundancy.
- Behind a RAID controller you need the right device type to see the physical disks.

### Key terms

- **SMART**: a drive's built-in self-monitoring and reporting system.
- **smartctl**: the command that reads SMART data and runs self-tests.
- **smartd**: the daemon that watches SMART data and sends alerts.
- **Reallocated sector**: a bad sector the drive has replaced with a spare one.
- **Pending sector**: a sector the drive could not read and has not yet remapped.
- **percentage_used**: an NVMe field showing how much of the drive's rated endurance has been consumed.
- **Self-test**: a check the drive runs on itself, short or extended.
