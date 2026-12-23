# Module 20: Filesystems and Mounting

A partition is only reserved space. To store files on it you create a filesystem, and to use it you mount it into the directory tree. This module covers the filesystems you will meet on Linux servers, how to create them with `mkfs`, how to mount and unmount them, how to make a mount survive a reboot with `/etc/fstab` and UUIDs, and how to check and repair a damaged filesystem.

## Lesson 1: What a filesystem is: ext4, XFS and Btrfs

Imagine you have just added a new disk to a server and created a partition on it, as you did in the previous module. The partition is a numbered range of blocks, nothing more. If you asked it to "save report.pdf", it would not know what that means. Something has to record where the file's bytes live, what the file is called, who owns it and which blocks are still free. That something is the filesystem. By the end of this lesson you should be able to explain what a filesystem does, name the ones you will meet on Linux servers, choose between them, and spot the difference between a full disk and a full inode table.

### The problem a filesystem solves

A disk exposes raw, numbered blocks and nothing else. A filesystem is a structure written onto those blocks that turns them into files and directories. It keeps four kinds of information. It keeps the file data itself. It keeps the metadata about each file: owner, group, permissions, size and timestamps. It keeps the directories that map names to files. And it keeps a record of which blocks are free, so a new file does not overwrite an old one.

Linux has a single directory tree that starts at `/`. There are no drive letters. A filesystem becomes visible by being attached to a directory somewhere in that tree, and that directory is called its **mount point**. The disk we will follow through this module is a second disk, `/dev/sdb`, with one partition `/dev/sdb1`, which we will turn into a filesystem for application data and attach at `/data`. Until you do that, the partition is invisible to ordinary programs.

### Inodes: where a file's details live

Most Linux filesystems store each file's metadata in a record called an **inode** (index node). The inode holds the owner, permissions, size, timestamps and the location of the file's data blocks. It does not hold the file's name. Names live in directories, and a directory is just a list that pairs each name with an inode number. That is why one file can have two names (a hard link): two directory entries point at the same inode.

The number of inodes is usually fixed when the filesystem is created. This matters because a disk can be "full" in two different ways. It can run out of blocks, or it can run out of inodes, which happens when millions of tiny files, such as session files or mail messages, use up the table while plenty of space is still free. Both produce the same error, "No space left on device", which is confusing until you know to check both.

### The journal: surviving a crash

Writing a file touches several structures: the data, the inode and the free-space record. If the power fails halfway through, those structures disagree. In the past the system had to scan the whole filesystem at the next boot to find and fix the damage, which took minutes or hours on a large disk. A **journal** removes that scan. Before changing the real structures, the filesystem writes a short note in the journal describing the change. After a crash it reads the journal and either finishes or discards each unfinished change. ext4 and XFS are both journaling filesystems, which is why a server that lost power usually boots straight back up.

### The filesystems you will meet

**ext4** is the default on Debian and Ubuntu and has been the standard Linux filesystem for years. It is mature, well understood and fast enough for nearly everything. It can be grown while mounted and shrunk only while unmounted.

**XFS** is the default on Red Hat Enterprise Linux and its relatives. It was designed for large files and large volumes and performs very well with many parallel writes. It can be grown while mounted, but in practice it cannot be shrunk: Red Hat's documentation says XFS has no utility to reduce a file system. If you need a smaller XFS volume, you create a new one and copy the data across.

**Btrfs** is a copy-on-write filesystem. Instead of overwriting blocks in place, it writes changed data to new blocks and then updates the pointers. This makes cheap snapshots and checksums of all data possible, and it has built-in volume management. SUSE uses it by default. Red Hat Enterprise Linux does not support it, so check what your distribution and vendor support before choosing it.

**vfat** (FAT32) and **exFAT** are simple formats used for the EFI System Partition and for USB sticks that must work with other operating systems. They store no Linux owner or permissions.

| Filesystem | Default on | Grow online | Shrink | Typical use |
| --- | --- | --- | --- | --- |
| ext4 | Debian, Ubuntu | Yes | Offline only | General purpose |
| XFS | RHEL and relatives | Yes | No tool | Large volumes, databases |
| Btrfs | SUSE | Yes | Yes | Snapshots, checksums |
| vfat / exFAT | Boot and removable media | Limited | Limited | Sharing with other systems |

A practical rule: use your distribution's default unless you have a specific reason not to. It is the best tested on that system, and it is what your colleagues and the vendor's documentation expect.

Not everything mounted on a Linux system lives on a disk. `/proc` and `/sys` are virtual filesystems that let you read kernel information as if it were files, and `tmpfs` keeps files in memory. They appear in `df` and `findmnt` next to the real ones, so do not be surprised by them.

### In practice

Your first question on any server is usually "what is mounted, and how full is it?" Three commands answer it from different angles.

```bash
df -hT
lsblk -f
findmnt
```

`df -hT` shows each mounted filesystem with its type (`-T`) and sizes in human-readable units (`-h`). `lsblk -f` shows block devices as a tree with the filesystem type, label and UUID of each, including ones that are not mounted. `findmnt` shows the mount tree.

When an application reports "No space left on device" and `df -h` shows free space, check inodes:

```bash
df -i /
```

If `IUse%` is at or near 100%, you have run out of inodes, not space. The fix is to delete the many small files, not to add capacity. To see which filesystem types the running kernel can use:

```bash
cat /proc/filesystems
```

### Common mistakes

- Choosing a filesystem for its name rather than the need, then finding that XFS cannot shrink.
- Confusing the partition with the filesystem. A new partition has no filesystem until you create one.
- Ignoring `df -i` when a disk with free space reports "No space left on device".
- Expecting Linux permissions to work on a vfat or exFAT volume.

### Key ideas

- A filesystem turns raw blocks into named files and directories and tracks which blocks are free.
- Linux has one tree starting at `/`; a filesystem appears when it is mounted on a directory.
- An inode holds a file's metadata but not its name, and a disk can run out of inodes before it runs out of space.
- A journal lets ext4 and XFS recover quickly after a crash.
- ext4 and XFS are the common server choices; XFS cannot shrink, and distribution defaults are the safe choice.

### Key terms

- **Filesystem**: the on-disk structure that organises files and free space.
- **Mount point**: a directory where a filesystem is attached to the tree.
- **Journal**: a log that lets a filesystem recover quickly after a crash.
- **Inode**: a filesystem record holding a file's metadata and block locations.
- **Copy-on-write**: writing changes to new blocks instead of overwriting old ones.

## Lesson 2: Creating filesystems with mkfs

Your new partition `/dev/sdb1` has no filesystem yet, so nothing can be stored on it. Creating one is called formatting, and on Linux the command family is `mkfs` ("make filesystem"). Formatting is one of the few routine tasks that can destroy data in a single command, so this lesson spends as much time on checking the target as on the command itself. By the end you will be able to create ext4 and XFS filesystems, label them, and confirm the result.

### What formatting does

`mkfs` writes the filesystem's starting structures onto the partition: the table of inodes, the free-space record, the journal and an empty root directory. It also generates a **UUID**, a long unique identifier such as `3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c90`, and stores it in the filesystem. You will use that UUID in the next lessons, because it identifies the filesystem no matter what device name it gets.

Because the new structures replace whatever was there, the old files become unreachable. Treat formatting as deletion. Specialised recovery tools can sometimes find fragments afterwards, but you should never plan on that, and on a disk that holds anything valuable you should assume the data is gone the moment the command finishes. This is why the habit in the next section matters more than any option.

### Choosing the tool

`mkfs` is a front end, and its manual page marks it deprecated in favour of the type-specific tools. `mkfs -t ext4 /dev/sdb1` runs the real tool for that type, and you can call the tools directly: `mkfs.ext4` (the same program as `mke2fs -t ext4`), `mkfs.xfs`, `mkfs.btrfs` and `mkfs.vfat`. Calling `mkfs.ext4` or `mkfs.xfs` directly is the usual habit because each has its own options and its own manual page. When a command is not found, the tool for that type is probably not installed. XFS tools come in the `xfsprogs` package, and the ext4 tools come in `e2fsprogs`, which most distributions install by default. Reading `man mkfs.xfs` before you use unfamiliar options costs a minute and is far cheaper than reformatting.

### Check before you format

The most dangerous mistake is formatting the wrong device. On a server with several disks, `/dev/sdb` and `/dev/sdc` look alike, and names can differ from one boot to the next. Always look first:

```bash
lsblk -f
```

You want to see your target partition with an empty `FSTYPE` column and no mount point. If it already shows a filesystem or a mount point, stop and find out whose data it is. Format the partition (`/dev/sdb1`), not the whole disk (`/dev/sdb`), unless you really want a disk with no partition table.

The tools help a little. They refuse to format a mounted filesystem, and `mkfs.ext4` asks you to confirm if it finds an existing filesystem. `mkfs.xfs` stops if it suspects a filesystem or partition table is already there and only carries on if you add `-f`. Read that refusal as a warning to check the device again, not as an obstacle to silence.

### Creating ext4 and XFS filesystems

A label is a human-readable name stored in the filesystem. It makes `lsblk -f` output understandable and gives you another way to refer to the volume. Add one with `-L`. For XFS the label can be at most 12 characters.

```bash
sudo mkfs.ext4 -L appdata /dev/sdb1
```

`mkfs.ext4` prints the block size, the inode count and the UUID, then writes the structures and the journal. The XFS version is almost identical:

```bash
sudo mkfs.xfs -L appdata /dev/sdb1
```

You choose either one for a given partition, not both. Pick ext4 on Ubuntu unless you have a reason, and XFS on Red Hat family systems.

For most work the defaults are right. One option is worth knowing: ext4 reserves 5 percent of its blocks for the root user by default, so system processes can still work when ordinary users fill the disk. On a 4 TB data volume that is 200 GB of unusable space. For a data-only disk you can lower it with `-m 1` when creating, or later with `tune2fs -m 1 /dev/sdb1`. Do not do this on the root filesystem.

### Confirming and inspecting the result

After formatting, check that the system sees what you expect:

```bash
lsblk -f /dev/sdb1
sudo blkid /dev/sdb1
```

Both should show the type, the label `appdata` and the UUID. Copy the UUID somewhere safe, because you will need it for `/etc/fstab`. To see the settings the filesystem was created with:

```bash
sudo tune2fs -l /dev/sdb1
sudo xfs_info /mnt/appdata
```

`tune2fs -l` works on ext2, ext3 and ext4 and lists the block size, inode count and features. `xfs_info` prints the geometry of an XFS filesystem; you give it the mount point of a mounted filesystem, or the block device or an image file that holds one. The block size and inode settings matter mostly to databases and other applications with unusual storage needs; for ordinary use you read these reports to confirm what you created, not to tune it.

Swap space is disk the kernel uses as overflow for memory. It is not a normal filesystem, but you prepare it similarly: `mkswap /dev/sdb2` writes the swap signature and `swapon` turns it on. You will do this in the RAID and swap module.

### In practice

You have been asked to prepare the new 200 GB disk for the application team, and the server's disk list looks like this:

```text
NAME   FSTYPE LABEL UUID                                 MOUNTPOINTS
sda
├─sda1 vfat         1A2B-3C4D                            /boot/efi
└─sda2 ext4         7f3b9c10-5d2e-4e8a-a1b4-0c6d9e2f8a31 /
sdb
└─sdb1
```

`sda` holds the running system, with mount points. `sdb1` has no type and no mount point, so it is safe to format.

```bash
sudo mkfs.ext4 -L appdata /dev/sdb1
lsblk -f /dev/sdb1
```

Afterwards the `FSTYPE` column reads `ext4` and the `LABEL` column `appdata`. If the output had shown a type for `sdb1`, you would stop and ask the team whether the data on it still matters.

### Common mistakes

- Formatting the wrong device. Always read `lsblk -f` first.
- Forcing `-f` on XFS to silence a warning without understanding it.
- Running `mkfs` on the disk (`/dev/sdb`) when partitions already exist on it.
- Forgetting to record the label and UUID.

### Key ideas

- Formatting writes a new filesystem and makes the old contents unreachable.
- Check the target with `lsblk -f`: no filesystem and no mount point means it is safe.
- `mkfs.ext4` and `mkfs.xfs` create the filesystem; `-L` adds a label.
- Every filesystem gets a UUID at creation, which you use later for stable mounts.
- Confirm the result with `lsblk -f` or `blkid`.

### Key terms

- **mkfs**: the command family that creates filesystems.
- **Label**: a human-readable name stored in the filesystem.
- **UUID**: a unique identifier generated when the filesystem is created.
- **tune2fs**: a tool to view and change ext2, ext3 and ext4 settings.
- **Swap**: disk space the kernel uses as overflow for memory.

## Lesson 3: Mounting and unmounting

After `mkfs`, the filesystem on `/dev/sdb1` exists but you still cannot save a file on it. Linux programs only see directories in the single tree, so the filesystem has to be attached to one. That attachment is called mounting. In this lesson you will mount the new disk at `/data`, put files on it, understand what happens to a directory that something is mounted over, detach it again, and deal with the common "target is busy" error.

### What mounting does

When you mount a filesystem on a directory, the kernel makes that directory show the filesystem's contents. The directory is the mount point. Everything under it now lives on the new disk. When you unmount, the directory goes back to showing whatever it contained before.

That last point catches people out. If `/data` already held a few files on the root disk and you mount something over it, those files are hidden, not deleted. They reappear when you unmount. If you see an empty directory after mounting, or files vanish and return, this is why. Always mount on an empty directory you created for the purpose.

### Mounting a filesystem

First create the mount point, then mount the device on it:

```bash
sudo mkdir -p /data
sudo mount /dev/sdb1 /data
```

`mount` takes the device first and the directory second. It works out the filesystem type by reading it. Check that it worked:

```bash
findmnt /data
df -h /data
```

`findmnt /data` shows the source device, the type and the options in effect. `df -h /data` shows the size and free space of the new filesystem rather than the root disk. If `df` still reports the root filesystem, the mount did not happen.

Use `/mnt` for a quick temporary mount and a directory you name yourself, such as `/data` or `/srv/app`, for something that stays.

### Ownership after mounting

A new ext4 or XFS filesystem has a root directory owned by root, so an ordinary application account cannot write to it. If the application runs as `appuser`, fix that once after the first mount:

```bash
sudo chown appuser:appuser /data
```

The change is stored in the filesystem itself, not in the mount, so it stays when you mount the disk again, at the same place or anywhere else. This is one of the most common reasons a new volume appears to "not work": the mount is fine, but the application gets "Permission denied".

### Mount options

You can pass options after `-o`, separated by commas with no spaces. The ones to know first:

| Option | Effect |
| --- | --- |
| `ro` | Read-only. Nothing can be changed. |
| `rw` | Read-write. This is the default. |
| `noexec` | Programs on this filesystem cannot be run directly. |
| `nosuid` | Setuid and setgid bits are ignored. |
| `nodev` | Device files on the filesystem are not interpreted. |

For example, `sudo mount -o ro,noexec /dev/sdb1 /mnt` mounts read-only and refuses to run programs from it. That is a sensible way to inspect a disk from an unknown source.

To change options on something that is already mounted, use `remount`:

```bash
sudo mount -o remount,ro /data
```

This is the quickest safe way to stop all writes, for instance when you suspect corruption. `mount -o remount,rw /data` reverses it.

### Unmounting

Detach with `umount`. The spelling has no "n". You may give either the mount point or the device:

```bash
sudo umount /data
```

A filesystem cannot be unmounted while it is busy, meaning some process has a file open on it or has its working directory inside it. The command then fails with "target is busy". Two mistakes cause this most often: running `umount /data` while your own shell is sitting in `/data`, and a service still writing to it. First `cd` away from it. If the error continues, find the cause:

```bash
sudo lsof +f -- /data
sudo fuser -vm /data
```

Both list the processes using the filesystem. Stop or close those properly, then unmount. The options `umount -f` (force) and `umount -l` (lazy, which detaches now and cleans up later) exist, but using them on a local disk leaves programs with broken files. Treat them as a last resort.

A mount you make by hand disappears at the next reboot. The next lesson makes it permanent. Until then, remember that a manually mounted disk is a temporary arrangement. If you build a service that depends on `/data` and test it only against a hand-made mount, it will work today and fail the first time the server restarts, so treat a successful manual mount as the first half of the job.

It also helps to know what mount does when you give it very little. Run on its own with no arguments, `mount` prints every mounted filesystem, including many virtual ones, which makes the output long and hard to read. `findmnt` presents the same facts as a tree that follows the directory layout, so a filesystem mounted below another appears indented under it. Use `findmnt` when you want to understand the layout and `df -h` when you want to know how full each filesystem is.

### In practice

The application team asks you to bring the new volume online. You mount it, hand it to their account, and verify:

```bash
sudo mkdir -p /data
sudo mount /dev/sdb1 /data
sudo chown appuser:appuser /data
findmnt /data
df -h /data
```

Later, you need to unmount it for maintenance and get the busy error. `fuser -vm /data` shows that `appuser`'s process `python3` has it open. You stop that service, run `umount` again and it succeeds.

### Common mistakes

- Mounting over a directory that has files in it, and thinking they were deleted.
- Running `umount` from inside the mount point.
- Forcing an unmount (`-f` or `-l`) on a busy filesystem and leaving processes with broken files.
- Forgetting the ownership change, so the application cannot write to the new volume.

### Key ideas

- Mounting attaches a filesystem to a directory; unmounting detaches it.
- A mount hides what the directory held before; unmounting brings it back.
- `findmnt` and `df -h` confirm what is mounted and how full it is.
- A busy filesystem cannot be unmounted until you find and stop what uses it, with `lsof` or `fuser`.
- A manual mount does not survive a reboot.

### Key terms

- **Mount**: attach a filesystem to a directory.
- **Unmount** (`umount`): detach a filesystem.
- **Busy**: in use by a process, so it cannot be unmounted.
- **findmnt**: lists mounted filesystems as a tree.
- **Mount option**: a setting such as `ro` or `noexec` that controls how a filesystem is used.

## Lesson 4: Persistent mounts with /etc/fstab and UUIDs

Reboot the server from the last lesson and `/data` is empty again, because the manual mount was forgotten. To have a filesystem mounted every time the system starts, you describe it in a file called `/etc/fstab` (the "filesystem table"). That file is read during boot, so a mistake in it can leave a server unable to start normally. This lesson teaches the file's format, why you identify disks by UUID, and a safe routine for editing it.

### What one line of fstab says

Each non-comment line describes one filesystem, in six fields separated by spaces or tabs:

```text
UUID=3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c90  /data  ext4  defaults,nofail  0  2
```

1. **Device.** What to mount. Here it is a UUID.
2. **Mount point.** The directory to mount it on. It must already exist.
3. **Type.** The filesystem type, `ext4` here.
4. **Options.** A comma-separated list. `defaults` means `rw,suid,dev,exec,auto,nouser,async`, and anything you add changes it.
5. **dump.** Used by an old backup tool. Almost always `0`.
6. **pass.** The order in which `fsck` checks the filesystem at boot: `1` for the root filesystem, `2` for others, `0` for no check.

Read the example line from left to right as one sentence: mount the filesystem with this UUID on `/data`, treat it as ext4, use the default options plus `nofail`, never back it up with `dump`, and check it second at boot. The fields are separated by any run of spaces or tabs, so you can line them up in columns to keep the file readable. Lines that begin with `#` are comments, and it is good practice to add one above each entry saying what the disk is for, so that the next administrator does not have to guess.

The file is also read by `mount` itself. Once `/data` has an entry, you can type `sudo mount /data` and the system looks up the device and options for you. That is a useful check as well: if `mount /data` works with only the directory, your line is parsed correctly.

### Why a UUID and not /dev/sdb1

Device names are assigned in the order the kernel finds disks. Add another disk, change a cable, or boot with a USB stick in, and `/dev/sdb` can become `/dev/sdc`. A line that says `/dev/sdb1` may then mount the wrong disk, or none. The UUID is written inside the filesystem, so it follows the data. You read it with `blkid`:

```bash
sudo blkid /dev/sdb1
```

Copy the `UUID=` value. A label (`LABEL=appdata`) also works, but a UUID is unique, while two disks could share a label.

### The options worth adding

`nofail` tells the system not to treat a missing device as a fatal boot error. Without it, a data disk that is detached or has failed drops the whole server into emergency mode, where it waits for someone at the console. For a non-essential data disk, add `nofail`. Never add it to `/` or to a filesystem the system cannot run without, because it would hide a real failure.

`noatime` stops the kernel recording the last-access time on every read. The kernel default (`relatime`) already limits that cost, so `noatime` is a small gain rather than a requirement.

For the pass field, use `2` for an ext4 data disk. XFS does not run `fsck` at boot, so use `0` for XFS.

### A safe editing routine

Because the file is read at boot, test every change while you are still logged in, using this order:

1. Back it up: `sudo cp /etc/fstab /etc/fstab.bak`.
2. Get the UUID with `blkid`, and make sure the mount point exists.
3. Edit the file with `sudo nano /etc/fstab` and add the line.
4. Check the syntax with `sudo findmnt --verify`.
5. Reload systemd's view of the file: `sudo systemctl daemon-reload`. systemd turns every fstab line into a mount unit when it reads the file, so it must reread after an edit.
6. Run `sudo mount -a`. It mounts everything in fstab that is not mounted yet, and any error appears now, not at boot.
7. Confirm with `findmnt /data`.
8. If you can, reboot once and check again.

If step 6 fails, fix the line before you do anything else. If you cannot, restore the backup.

The order is deliberate. The backup comes first so that you can always return to a known good file. `findmnt --verify` catches mistakes that are visible in the text itself, such as a missing field, an unknown option name or a mount point that does not exist, before anything is mounted. `mount -a` then proves that the line really mounts, which is the same operation the boot performs. Only after both pass is a reboot safe. The point of the routine is to move the moment of discovery from "the server is down and I am at the console" to "I am logged in and can fix a typo".

### When a bad line stops the boot

If you do skip the checks and a required mount fails, systemd waits for the device for a while, then gives up and starts emergency mode, a minimal shell that asks for the root password. From there you remount the root filesystem read-write with `mount -o remount,rw /`, edit `/etc/fstab` to correct or comment out the bad line, and reboot. This is a recovery you should know exists, but the routine above means you should seldom need it. Cloud and virtual servers may offer no console at all, in which case a bad fstab line can mean a rebuild, which is a further reason to test first.

When a mount fails at boot, the reason is in the journal. This shows errors from the current boot:

```bash
journalctl -b -p err
```

Look for a line naming the device or mount unit that timed out or failed.

### In practice

You are making `/data` permanent for the application disk:

```bash
sudo cp /etc/fstab /etc/fstab.bak
sudo blkid /dev/sdb1
```

You append this line, using the UUID that `blkid` printed:

```text
UUID=3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c90  /data  ext4  defaults,nofail  0  2
```

```bash
sudo findmnt --verify
sudo systemctl daemon-reload
sudo mount -a
findmnt /data
```

If a character in the UUID is wrong, `mount -a` prints "can't find UUID=..." immediately and you correct it. Had you rebooted first, that same typo with no `nofail` would have left the server in emergency mode.

### Common mistakes

- Using `/dev/sdb1` instead of a UUID and finding the wrong disk mounted after a reboot.
- Skipping `mount -a` and discovering a typo only when the server fails to boot.
- Using the PARTUUID or the label where the UUID was expected, or the wrong type for the filesystem.
- Forgetting `nofail` on a data disk that may be detached.

### Key ideas

- `/etc/fstab` lists the filesystems mounted at boot, one per line, in six fields.
- Identify devices by UUID, because device names can change.
- `nofail` keeps a missing data disk from blocking the boot; do not use it for the root filesystem.
- Test with `findmnt --verify`, `daemon-reload` and `mount -a` before any reboot.
- Keep a backup of the file before editing.

### Key terms

- **/etc/fstab**: the file listing filesystems to mount at boot.
- **UUID**: the filesystem's unique ID, used for stable references.
- **nofail**: an option that lets boot continue if the device is missing.
- **mount -a**: mounts every fstab entry that is not yet mounted.
- **Emergency mode**: a minimal boot state reached when a needed mount fails.

## Lesson 5: Checking and repairing: fsck and xfs_repair

A server loses power during a write. When it comes back, `/data` fails to mount, or the application reports strange file errors. Filesystems can be damaged by power loss, failing hardware or software bugs, and each type has its own checking tool. This lesson teaches the one rule that applies to all of them, then how to use the ext4 and XFS tools, and how to decide whether the filesystem or the disk is at fault.

### The one rule: never repair a mounted filesystem

A checker reads the filesystem's structures and changes them to make them consistent. If the filesystem is mounted read-write, the kernel is changing the same structures at the same moment, and the two will disagree. You can turn a small problem into a destroyed filesystem. The `e2fsck` documentation says plainly that it is not safe to run on a mounted filesystem. So the routine is always: stop the users of the filesystem, unmount it, then check it. For the root filesystem, boot into rescue mode or from installation media, so it is not mounted while you check.

### Journals do most of the work for you

Remember that ext4 and XFS keep a journal. After an ordinary crash the kernel replays it when the filesystem is mounted, and that usually fixes everything without your help. You need a manual check when the mount fails, when the journal itself is damaged, or when you see errors in the log that point at the filesystem. A journal protects the structure of the filesystem, which means it stays consistent, but it does not promise that every byte you wrote just before the crash was saved. An application that was halfway through writing a file may still have a damaged file even though the filesystem itself is healthy, which is why databases keep their own logs on top of the filesystem's.

### The tools

`fsck` is a front end, like `mkfs`. It calls the checker for the type. For ext2, ext3 and ext4 that is `e2fsck`, and for XFS it is `xfs_repair`.

For ext4, begin with a read-only look. `e2fsck -n` opens the filesystem read-only and answers "no" to every question, so it changes nothing:

```bash
sudo umount /data
sudo e2fsck -n /dev/sdb1
```

The report lists inconsistencies it would fix. If it is clean, a normal mount may work. A clean-looking filesystem is skipped by a default check, so `-f` forces a full check:

```bash
sudo e2fsck -f /dev/sdb1
```

Without `-y`, it asks permission for each repair, which gives you control. `-y` answers "yes" to everything, and `-p` ("preen") repairs only what it considers safe without a person deciding. Use `-y` only when you accept every change it will make, ideally with a backup.

For XFS, the check tool is `xfs_repair`. `xfs_repair -n` makes a no-modify check, and without `-n` it repairs:

```bash
sudo umount /data
sudo xfs_repair -n /dev/sdb1
sudo xfs_repair /dev/sdb1
```

XFS does not run a check at boot. If the repair says the log is dirty and needs replaying, mount and unmount the filesystem once, which replays the log, then repeat the repair. Only if that fails does `xfs_repair -L` come in. It zeroes the log, which discards recent changes, so it is a last resort.

### What a repair leaves behind

Fragments of files whose names or directories were destroyed are placed in `lost+found` at the top of the filesystem, named by inode number. You cannot tell what they are from the names, so use `file` and look at the contents. Not every repair produces any, and finding the directory empty is a good sign. When it does contain files, they are rarely worth the effort of sorting unless the data was important and no backup exists. Note also that the checker itself can only restore consistency; it cannot bring back data the disk no longer holds, which is why a backup is the real protection.

### Is it the filesystem or the disk?

One repair after a power cut is normal. Repeated errors, or errors on a filesystem that was shut down cleanly, suggest failing hardware. Look in the kernel log:

```bash
sudo dmesg | grep -i -E 'error|ext4|xfs|i/o'
```

Repeated "I/O error" lines for the device mean the disk, not the filesystem, is failing. Repairing will not fix that. Copy off what you can, replace the disk and restore from backup. On physical hardware the disk's own health data, read with `smartctl` from the `smartmontools` package, adds evidence, and on a virtual machine or cloud disk the platform's logs or alerts may show the problem. Do not keep running `fsck -y` in a loop: each pass may remove a little more data while the cause remains.

### In practice

After a power cut, `mount -a` reports an error for `/data`. You check:

```bash
sudo umount /data
sudo e2fsck -n /dev/sdb1
sudo e2fsck -f /dev/sdb1
sudo mount -a
ls /data/lost+found
```

The read-only pass shows a handful of orphaned inodes, the forced pass fixes them, and the mount then works. The kernel log shows no I/O errors, so the disk itself is fine. For an XFS volume you would use `xfs_repair -n` then `xfs_repair` in the same order.

### Common mistakes

- Running `fsck` on a mounted, writable filesystem.
- Running `xfs_repair -L` first, before trying a normal mount and repair.
- Using `fsck -y` on important data without a backup.
- Treating repeated errors as a filesystem problem when the disk is failing.

### Key ideas

- Never check or repair a filesystem that is mounted read-write.
- `e2fsck` handles ext4 and `xfs_repair` handles XFS; both have a no-change mode, `-n`.
- Journals fix most crash damage on their own when the filesystem mounts.
- `xfs_repair -L` discards the log and is a last resort.
- Repeated errors point to failing hardware: check `dmesg`, then replace and restore.

### Key terms

- **fsck**: the filesystem check command and front end.
- **e2fsck**: the ext2, ext3 and ext4 checker.
- **xfs_repair**: the XFS checker and repair tool.
- **lost+found**: a directory that holds recovered file fragments.
- **Journal replay**: applying a filesystem's log after a crash.

## Lesson 6: Mount options that matter and systemd mount units

You already mount with `defaults`. In real systems, though, a mount is more than "put this device here": its options decide what the filesystem allows, how it behaves when something fails, and how the boot treats it. Because systemd runs the boot, every mount is also a unit you can inspect. This lesson shows which options to choose for which job, and how fstab entries relate to systemd's mount units.

### Options as policy

Options go in the fourth field of `/etc/fstab`, or after `-o` on the command line, separated by commas with no spaces. `defaults` is the standard bundle (`rw,suid,dev,exec,auto,nouser,async`), and options you list after it override parts of it.

Three of them reduce what an attacker or a mistake can do on a filesystem. `noexec` stops programs on it being executed directly. `nosuid` ignores setuid and setgid bits, so a planted program cannot gain extra privileges that way. `nodev` ignores device files. Together, `noexec,nosuid,nodev` are common on `/tmp`, `/var/tmp` and shared data disks that should hold data, not programs. `noexec` is only one layer: it blocks direct execution but not every way of running code, so do not rely on it alone.

`ro` mounts read-only, which suits archive volumes and emergency work. `noatime` skips access-time updates; the default `relatime` already updates them only occasionally, so it is a modest gain.

How do you choose? Ask what the filesystem is for. A directory of temporary files, such as `/tmp`, should hold data and nothing that runs, so `noexec,nosuid,nodev` suit it, though some installers and build tools do run programs from `/tmp`, so test your applications before you apply this. A database volume needs speed and reliability, so you leave the defaults alone and avoid clever options. A backup volume that is only read during a restore might be mounted `ro` most of the time, and remounted `rw` for the nightly job. Matching the options to the purpose is the whole skill.

### Options that decide how the boot behaves

`nofail` lets the boot continue if the device is missing, so a lost data disk does not stop the server. Use it on data disks, not on `/`. Without it, a missing disk in fstab sends the server to emergency mode.

`x-systemd.device-timeout=` sets how long systemd waits for the device, for example `x-systemd.device-timeout=10s`. `_netdev` marks a filesystem that needs the network, such as an NFS share, so it is mounted only after the network is up. Without it, the system may try to mount a network share before the network exists, fail, and either hang the boot or leave the share unmounted. The timeout matters for the opposite reason: the default wait for a missing device can be a minute or more, and a shorter value stops one dead disk from delaying every boot, as long as you also use `nofail`.

### Changing options while mounted

`remount` changes the options of a filesystem that is already mounted, with no unmount:

```bash
sudo mount -o remount,ro /data
sudo mount -o remount,rw /data
```

It is the safe, fast way to stop writes when you suspect trouble. It is also the correct way to change `noexec` or `ro` on a live filesystem without taking the application down, since unmounting would require stopping everything that uses it. Remounting read-only can fail with "target is busy" if a process has a file open for writing, which tells you who is still writing.

### Mount units

At boot, systemd reads `/etc/fstab` and generates a **mount unit** for each line. The unit's name is the mount path with slashes turned into dashes: `/data` becomes `data.mount` and `/var/lib/app` becomes `var-lib-app.mount`. You can inspect them like any service:

```bash
systemctl status data.mount
systemctl list-units --type=mount
```

This is why you run `systemctl daemon-reload` after editing fstab: systemd regenerates the units from the file only when it rereads it.

You can also write a unit by hand, saved in `/etc/systemd/system/`, whose file name must match its `Where=` path:

```ini
[Unit]
Description=Application data disk

[Mount]
What=/dev/disk/by-uuid/3f1c2d9e-0000-4a5b-8c7d-1234567890ab
Where=/data
Type=xfs
Options=defaults,nofail

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now data.mount
```

For most servers `/etc/fstab` is simpler. Hand-written units earn their place when you need systemd features, such as ordering a mount after another service. An **automount** unit mounts the filesystem on first access and can release it after being idle, which suits rarely used network shares. In `/etc/fstab` you can ask for the same behaviour with the option `x-systemd.automount`, and systemd creates the automount unit for you. The practical benefit is that a share which is slow or unreachable does not hold up the boot, because nothing tries to mount it until a program first opens a file under that path. The cost is a short delay on that first access.

### In practice

A shared data disk should hold files only, and must not stop the server booting if it fails. The fstab line is:

```text
UUID=3f1c2d9e-0000-4a5b-8c7d-1234567890ab  /data  xfs  defaults,nofail,noexec,nosuid,nodev  0  0
```

The type is `xfs`, so the last field is `0`. Test and apply it:

```bash
sudo findmnt --verify
sudo mount -a
sudo systemctl daemon-reload
findmnt -o TARGET,SOURCE,FSTYPE,OPTIONS /data
```

The last command prints the options in effect, so you can confirm `noexec,nosuid,nodev` took hold. If the disk later disappears, `systemctl status data.mount` shows it as failed, but the server still boots.

### Common mistakes

- Leaving `nofail` off a non-essential data disk, so one missing disk stops the whole server booting.
- Adding `nofail` to the root filesystem or to `/var`, hiding a real failure.
- Putting spaces after the commas in the options field.
- Naming a `.mount` file something other than the escaped mount path, so systemd refuses it.
- Editing `/etc/fstab` and forgetting `systemctl daemon-reload`, so systemd keeps using its old generated units.
- Treating `noexec` as a complete security control.

### Key ideas

- Mount options set policy: `noexec`, `nosuid` and `nodev` harden data disks; `ro` stops writes.
- `nofail` keeps a missing data disk from blocking boot, and belongs only on non-essential disks.
- `remount` changes options without unmounting.
- systemd makes a mount unit from each fstab line, named from the path, and reads the file again on `daemon-reload`.
- Use fstab for ordinary mounts and hand-written units only when you need systemd features.

### Key terms

- **Mount option**: a setting that changes how a filesystem is mounted, such as `ro` or `noexec`.
- **`defaults`**: the standard bundle of options used when you do not choose any.
- **`nofail`**: an option that lets boot continue when the device is missing.
- **`remount`**: changing the options of a filesystem that is already mounted.
- **Mount unit**: a systemd unit, named from the path, that mounts one filesystem.
- **Automount unit**: a unit that mounts a filesystem the first time something uses it.
