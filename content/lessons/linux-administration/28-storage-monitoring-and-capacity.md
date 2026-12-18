# Module 28: Storage Monitoring and Capacity

"No space left on device" stops services, logins and databases. This module teaches you to read disk usage, find what filled a disk, understand inodes, limit users with quotas and plan for growth before the alarm goes off.

## Lesson 1: Disk usage with df and du

Two commands answer most space questions, and they measure different things.

### Key ideas
- `df` reports space **per filesystem**, as the filesystem sees it. `du` adds up the size of **files and directories**, as it walks them.
- `df -h` prints human-readable sizes. `df -hT` adds the filesystem type, and `df -h /var` shows the filesystem that holds `/var`.
- Read the columns: **Size**, **Used**, **Avail** and **Use%**. On ext4, about 5 percent of blocks are reserved for root by default, so `Used` plus `Avail` is less than `Size`.
- `df` ignoring some mounts: `tmpfs` and `devtmpfs` live in memory and are not disk space. Focus on real disks, such as `/dev/sda2` or `/dev/mapper/...`.
- `du -sh <dir>` gives one total for a directory. `du -h --max-depth=1 <dir>` shows each subdirectory.
- `df` and `du` can disagree. The usual cause is a **deleted file still held open** by a running process: the name is gone so `du` cannot see it, but the space is not freed until the process closes it.
- `findmnt` shows which filesystem a path lives on, which matters when `/var` or `/home` are separate.
- Set an alert threshold, such as warning at 80 percent and critical at 90 percent, so you act before the disk is full.

### In practice
- See all real filesystems and one directory:

```bash
df -hT -x tmpfs -x devtmpfs
du -sh /var/log
```

- Rank the top level of a filesystem. `-x` stays on one filesystem:

```bash
sudo du -xh --max-depth=1 / | sort -h | tail
```

- A quick check a script or monitor can use:

```bash
df --output=pcent,target | awk 'NR>1 && $1+0 > 85'
```

### Common mistakes
- Comparing `df` and `du` totals and assuming one is wrong.
- Running `du /` without `-x` and crossing into other mounts.
- Treating `tmpfs` entries as disk usage.
- Waiting for 100 percent before looking.

### Key terms
- **df**: reports used and free space per filesystem.
- **du**: reports space used by files and directories.
- **Use%**: the share of the filesystem in use.
- **Reserved blocks**: space kept for root on ext filesystems.
- **tmpfs**: a filesystem stored in memory.

## Lesson 2: Finding what fills a disk

Once `df` shows the problem, work down from the filesystem to the culprit.

### Key ideas
- Start at the full filesystem and go one level at a time with `du`, always following the biggest entry.
- `ncdu` is an interactive, `du`-based explorer you can navigate with the arrow keys. It may need to be installed first, and it scans the disk, which can take time on a busy system.
- `find` locates large files: `find / -xdev -type f -size +500M` lists files over 500 MB on the root filesystem only.
- Common culprits are `/var/log` with logs that are not rotated, `/var/cache`, old kernels and package caches, core dumps in `/var/lib/systemd/coredump`, container and VM images, and database or backup files.
- The journal can be trimmed safely with `journalctl --vacuum-size=500M` or `--vacuum-time=2weeks`.
- Package caches are cleared with `apt clean` on Debian and Ubuntu, or `dnf clean all` on RHEL family.
- For a file held open by a process, list it with `lsof +L1`. Restart the service to free the space. If you cannot restart, you can truncate an open log with `: > file` or `truncate -s 0 file` rather than deleting it.
- Do not delete files you do not understand. Confirm what a file is, who writes to it and whether it is needed, and then rotate, compress or move it.

### In practice
- Drill down from the root:

```bash
sudo du -xh --max-depth=1 / | sort -h | tail -5
sudo du -xh --max-depth=1 /var | sort -h | tail -5
```

- Find large files and open-but-deleted files:

```bash
sudo find /var -xdev -type f -size +200M -exec ls -lh {} +
sudo lsof +L1
```

- Free space safely:

```bash
sudo journalctl --vacuum-time=14d
sudo apt clean
```

### Common mistakes
- Deleting a large log with `rm` while a service still has it open, so no space is freed.
- Removing files in `/var/lib` or `/var/log` that a service needs.
- Running `du` on a huge filesystem at peak time without thinking about the load.
- Fixing the symptom and never finding why the files grew.

### Key terms
- **ncdu**: an interactive disk usage explorer.
- **find -size**: a filter for files of a given size.
- **lsof +L1**: lists open files that have been deleted.
- **Journal vacuum**: trimming the systemd journal to a size or age.
- **Log rotation**: archiving and removing old logs on a schedule.

## Lesson 3: Inodes and the 'no space left' mystery

A filesystem can be full even when `df -h` shows free space. The reason is often inodes.

### Key ideas
- An **inode** stores a file's metadata (owner, mode, size, timestamps and where its data blocks are). Each file and directory uses one. The file name lives in the directory entry, not the inode.
- Many filesystems, including ext4, create a **fixed number of inodes** when you format them. Running out stops you creating files even if blocks are free. XFS allocates inodes dynamically, but can still hit limits.
- `df -i` shows inode use. An `IUse%` of 100 with free blocks is this problem.
- The usual cause is millions of tiny files: session files, mail queues, cache directories or runaway scripts.
- Find the directory with the most files using a count per directory, then clean it up in a safe way.
- Deleting millions of files with `rm *` can fail with "argument list too long". Use `find <dir> -type f -delete` instead, after checking what is there.
- On ext4 the inode count is set at format time (`mkfs.ext4 -N` or `-i`). You cannot add inodes later without recreating the filesystem, so choose a suitable ratio for workloads with many small files.
- If the error persists with plenty of blocks and inodes, check for a quota, a read-only remount or a container storage limit.

### In practice
- Check blocks and inodes together:

```bash
df -h /var
df -i /var
```

- Find directories holding the most files:

```bash
sudo find /var -xdev -type f | cut -d/ -f1-4 | sort | uniq -c | sort -n | tail
```

- Delete old files from a known cache directory (check the path first):

```bash
sudo find /var/spool/example -type f -mtime +7 -delete
```

### Common mistakes
- Looking only at `df -h` and concluding that the error makes no sense.
- Deleting with a wildcard and hitting the argument limit.
- Running `-delete` before listing what matches.
- Believing you can add inodes to ext4 in place.

### Key terms
- **Inode**: the record that holds a file's metadata and data locations.
- **IUse%**: the share of inodes in use, shown by `df -i`.
- **Directory entry**: the name that points at an inode.
- **mkfs -N**: sets the number of inodes at format time.
- **Argument list too long**: the error when a wildcard expands to too many names.

## Lesson 4: Disk quotas

Quotas stop one user or group from filling a shared filesystem.

### Key ideas
- A **quota** limits the space (blocks) or the number of files (inodes) a user or group may use on a filesystem.
- A **soft limit** can be exceeded for a **grace period**, such as seven days. A **hard limit** can never be exceeded. After the grace period, the soft limit acts as a hard one.
- On ext4, enable quotas with the `usrquota` and `grpquota` mount options, then run `quotacheck` to build the data files and `quotaon` to start enforcing. The `quota` package must be installed.
- XFS handles quotas differently: enable them at mount time with `uquota`, `gquota` or `pquota`, and manage them with `xfs_quota`. Changing these options needs an unmount and mount, not a remount.
- `edquota <user>` edits a user's limits, `setquota` sets them from a script, `quota -u <user>` shows a user's usage and `repquota -a` reports on all users.
- Quotas apply per filesystem. A user's limit on `/home` does not affect `/var`.
- Quotas protect the filesystem but do not tell you why usage grew. Combine them with monitoring.
- Always tell users about a new quota before you enforce it. A sudden hard limit can break running work.

### In practice
- Enable user quotas on `/home` in `/etc/fstab` (the device is an example):

```bash
/dev/vg0/home  /home  ext4  defaults,usrquota  0  2
```

- Remount, build the quota files, switch quotas on:

```bash
sudo mount -o remount /home
sudo quotacheck -cum /home
sudo quotaon /home
```

- Set limits of about 5 GB soft and 6 GB hard (values are in 1 KB blocks) and report:

```bash
sudo setquota -u hana 5000000 6000000 0 0 /home
sudo repquota -s /home
```

### Common mistakes
- Forgetting to run `quotaon` after setting mount options.
- Setting a hard limit with no warning to users.
- Using ext4 steps on an XFS filesystem.
- Confusing a quota with the filesystem's total size.

### Key terms
- **Quota**: a limit on a user's or group's space or files.
- **Soft and hard limit**: a limit that can be briefly exceeded, and one that cannot.
- **Grace period**: how long the soft limit may be exceeded.
- **edquota and setquota**: tools to set quotas by editor or by command.
- **repquota**: a report of quota use for a filesystem.

## Lesson 5: Capacity planning basics

Good capacity planning means you buy or extend storage before it runs out, not after.

### Key ideas
- Measure first. Record usage at regular intervals so you have a **trend**. A single reading tells you where you are, not where you are going.
- **Growth rate** is the average increase per day or month. Divide the free space by the growth rate to estimate the **time to full**.
- Plan for peaks, not averages. Month-end jobs, backups and log bursts can use far more than a typical day.
- Add a safety margin. Many teams aim to extend storage before a filesystem reaches 80 percent.
- Watch **performance** as well as space. `iostat -x 5` (from the `sysstat` package) shows device utilisation and wait times. A disk that is always near 100 percent utilised is a bottleneck even when it is half empty.
- Use the tools you already have for growth: LVM lets you extend a logical volume and filesystem online, and moving logs or data to a separate volume stops one workload filling the root.
- Automate the measurement. A cron job that writes `df` output to a log, or a monitoring system with alerts, gives you the data. Alerts must reach someone who will act.
- Document the plan: current usage, growth rate, threshold, and the exact steps to add space.

### In practice
- Record daily usage to a file:

```bash
echo "$(date +%F) $(df --output=used / | tail -1)" >> /var/log/root-usage.log
```

- Estimate days to full from two readings (numbers in 1 KB blocks, example values):

```bash
echo $(( (50000000 - 40000000) / ((40000000 - 38000000) / 30) ))
```

- Check disk performance for a minute:

```bash
iostat -x 5 12
```

### Common mistakes
- Planning from one reading with no trend.
- Ignoring the peaks, then filling up at month end.
- Alerting at 95 percent, when there is no time left to act.
- Watching space but not disk wait times.

### Key terms
- **Capacity planning**: predicting storage needs before they happen.
- **Growth rate**: how fast usage increases.
- **Time to full**: the estimated days until space runs out.
- **Utilisation**: the share of time a disk is busy.
- **iostat**: a tool that reports device input and output statistics.
