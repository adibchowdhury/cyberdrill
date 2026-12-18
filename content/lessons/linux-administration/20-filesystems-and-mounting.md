# Module 20: Filesystems and Mounting

A partition is only reserved space. To store files on it you create a filesystem, and to use it you mount it into the directory tree. This module covers the filesystems you will meet on Linux servers, how to create them with `mkfs`, how to mount and unmount them, how to make a mount survive a reboot with `/etc/fstab` and UUIDs, and how to check and repair a damaged filesystem.

## Lesson 1: What a filesystem is: ext4, XFS and Btrfs

A filesystem is the structure that turns a block of raw space into named files and directories.

### Key ideas
- A **filesystem** stores file data, names, ownership, permissions and timestamps, and keeps track of which blocks are free. Linux has one directory tree starting at `/`. Each filesystem is attached to it at a **mount point**.
- **ext4** is the long-standing default on Debian and Ubuntu. It is mature, fast enough for most work and can be grown online and shrunk offline.
- **XFS** is the default on Red Hat Enterprise Linux and its relatives. It handles large files and large volumes well and can be grown online, but it cannot be shrunk.
- **Btrfs** is a copy-on-write filesystem with built-in snapshots, checksums and volume management. SUSE uses it by default. Support in Red Hat Enterprise Linux was removed, so check your distribution before choosing it.
- **vfat** (FAT32) and **exFAT** are used for the EFI System Partition and removable media. They have no Linux permissions or ownership.
- A **journal** is a log of pending changes. After a crash, the filesystem replays the journal instead of scanning everything, so recovery is fast. ext4 and XFS are journaling filesystems.
- Every file is described by an **inode**, which holds metadata but not the name. A filesystem can run out of inodes even with free space.
- Pick the distribution's default unless you have a reason to change. It is the best tested and the one your colleagues and the vendor's documentation expect.
- `/proc`, `/sys` and `tmpfs` are virtual filesystems. They live in memory and do not use a disk.

### In practice
- See which filesystem types are in use and how full they are:

```bash
df -hT
lsblk -f
findmnt
```

- Check the inode usage on a filesystem:

```bash
df -i /
```

- See which filesystem types the kernel supports right now:

```bash
cat /proc/filesystems
```

### Common mistakes
- Choosing a filesystem for its name rather than the need, then finding that XFS cannot shrink.
- Confusing the partition with the filesystem. A partition has none until you create one.
- Ignoring `df -i` when a disk with free space reports "No space left on device".
- Expecting Linux permissions to work on a vfat or exFAT volume.

### Key terms
- **Filesystem**: the on-disk structure that organises files and free space.
- **Mount point**: a directory where a filesystem is attached to the tree.
- **Journal**: a log that lets a filesystem recover quickly after a crash.
- **Inode**: a filesystem record holding a file's metadata and block locations.
- **Copy-on-write**: writing changes to new blocks instead of overwriting old ones.

## Lesson 2: Creating filesystems with mkfs

Creating a filesystem is called formatting. It writes the structure to the partition and erases whatever was there.

### Key ideas
- `mkfs` is a front end. `mkfs.ext4` (also `mke2fs -t ext4`) creates ext4, `mkfs.xfs` creates XFS, `mkfs.vfat` creates FAT, and `mkfs.btrfs` creates Btrfs. `mkfs -t <type>` calls the matching tool.
- Run `mkfs` on the **partition** (`/dev/sdb1`), not the whole disk, unless you really want an unpartitioned disk.
- Formatting destroys access to existing data. Check the device with `lsblk -f` first. If it shows a filesystem or a mount point, stop and ask.
- The tool refuses to format a mounted filesystem, and `mkfs.ext4` asks before overwriting an existing filesystem. `mkfs.xfs` refuses unless you add `-f`. Treat that refusal as a warning to check the device, not as an obstacle.
- Give the filesystem a **label** with `-L` so people can recognise it. The tool also creates a **UUID**, which you will use in `/etc/fstab`.
- ext4 reserves 5 percent of blocks for root by default. On a large data volume you can reduce that with `-m 1` or later with `tune2fs -m`.
- Defaults are fine for most jobs. Choose options only for a reason, such as a specific inode count or block size for an application.
- `mkswap` and `swapon` set up swap space, which is not a normal filesystem but is created in a similar way.
- Confirm the result with `lsblk -f` or `blkid`: it should show the type, label and UUID.

### In practice
- Create an ext4 filesystem with a label, then check it:

```bash
sudo mkfs.ext4 -L appdata /dev/sdb1
lsblk -f /dev/sdb1
```

- The XFS equivalent:

```bash
sudo mkfs.xfs -L appdata /dev/sdb1
sudo blkid /dev/sdb1
```

- Look at the filesystem's settings:

```bash
sudo tune2fs -l /dev/sdb1
sudo xfs_info /mnt/appdata
```

`tune2fs` works on ext2, ext3 and ext4. `xfs_info` takes a mounted XFS filesystem.

### Common mistakes
- Formatting the wrong device. Always read `lsblk -f` first.
- Forcing `-f` on XFS to silence a warning without understanding it.
- Running `mkfs` on the disk (`/dev/sdb`) when partitions already exist on it.
- Forgetting to record the label and UUID.

### Key terms
- **mkfs**: the command family that creates filesystems.
- **Label**: a human-readable name stored in the filesystem.
- **UUID**: a unique identifier generated when the filesystem is created.
- **tune2fs**: a tool to view and change ext2, ext3 and ext4 settings.
- **Swap**: disk space the kernel uses as overflow for memory.

## Lesson 3: Mounting and unmounting

A filesystem is not visible until it is mounted. Mounting attaches it to a directory.

### Key ideas
- `mount <device> <directory>` attaches a filesystem. The directory must exist, and it is called the **mount point**.
- Anything already in the mount point directory is hidden while something is mounted on it, and appears again after you unmount.
- `umount <directory>` detaches it. The spelling has no "n". You can give the device or the mount point.
- A filesystem cannot be unmounted while it is busy, which means a process has a file open or its working directory inside it. `umount` says "target is busy". Find the cause with `lsof` or `fuser`.
- `mount` with no arguments lists everything mounted. `findmnt` shows the same as a tree and is easier to read. `df -h` shows space.
- Common options go after `-o`: `ro` read-only, `rw` read-write, `noexec` forbids running programs, `nosuid` ignores setuid bits, `nodev` ignores device files. For example `-o ro,noexec`.
- Mounted ownership: a new ext4 or XFS filesystem's top directory is owned by root. Change the owner with `chown` after mounting.
- A manual mount does not survive a reboot. The next lesson makes it permanent.
- Use `/mnt` for a temporary mount and a directory such as `/data` or `/srv/app` for a permanent one.

### In practice
- Create the mount point, mount, use and check it:

```bash
sudo mkdir -p /data
sudo mount /dev/sdb1 /data
findmnt /data
df -h /data
```

- Make the top directory writable by the application account (here `appuser`):

```bash
sudo chown appuser:appuser /data
```

- Unmount, and find what is keeping a filesystem busy:

```bash
sudo umount /data
sudo lsof +f -- /data
sudo fuser -vm /data
```

- Remount with different options without unmounting:

```bash
sudo mount -o remount,ro /data
```

### Common mistakes
- Mounting over a directory that has files in it, and thinking they were deleted.
- Running `umount` from inside the mount point.
- Forcing an unmount (`-f` or `-l`) on a busy filesystem and leaving processes with broken files.
- Forgetting the ownership change, so the application cannot write to the new volume.

### Key terms
- **Mount**: attach a filesystem to a directory.
- **Unmount** (`umount`): detach a filesystem.
- **Busy**: in use by a process, so it cannot be unmounted.
- **findmnt**: lists mounted filesystems as a tree.
- **Mount option**: a setting such as `ro` or `noexec` that controls how a filesystem is used.

## Lesson 4: Persistent mounts with /etc/fstab and UUIDs

`/etc/fstab` lists the filesystems the system mounts at boot. A wrong line can stop a server from booting, so the method matters.

### Key ideas
- Each `/etc/fstab` line has six fields separated by spaces or tabs: the device, the mount point, the type, the options, `dump` and `pass`.
- Identify the device by **UUID**, as in `UUID=<uuid>`, or by label. Device names such as `/dev/sdb1` can change between boots.
- Options: `defaults` is `rw,suid,dev,exec,auto,nouser,async`. Add `nofail` for a non-essential disk so a missing disk does not drop the system into emergency mode. `noatime` avoids writing access times.
- `dump` is almost always `0`. `pass` sets the order of filesystem checks at boot: `1` for the root filesystem, `2` for others, `0` for none. XFS does not use `fsck` at boot, so give it `0`.
- Test before rebooting. `sudo mount -a` mounts everything in fstab that is not mounted yet. Any error appears at once, while you are still logged in.
- On a systemd system, run `sudo systemctl daemon-reload` after editing fstab so systemd rereads it.
- Make a backup copy of `/etc/fstab` before you edit. It is the file you are most likely to need to restore.
- Reboot to prove it. If the server comes back and `findmnt /data` shows the mount, the job is done.
- Edit with care: a typo in the UUID or an unknown option can fail a mount that the boot depends on.

### In practice
- Get the UUID and add the line:

```bash
sudo cp /etc/fstab /etc/fstab.bak
sudo blkid /dev/sdb1
```

```text
UUID=3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c90  /data  ext4  defaults,nofail  0  2
```

- Test it without rebooting:

```bash
sudo systemctl daemon-reload
sudo mount -a
findmnt /data
df -h /data
```

- Check the file's syntax and look for problems in the boot messages:

```bash
sudo findmnt --verify
journalctl -b -p err
```

### Common mistakes
- Using `/dev/sdb1` instead of a UUID and finding the wrong disk mounted after a reboot.
- Skipping `mount -a` and discovering a typo only when the server fails to boot.
- Using the PARTUUID or the label where the UUID was expected, or the wrong type for the filesystem.
- Forgetting `nofail` on a data disk that may be detached.

### Key terms
- **/etc/fstab**: the file listing filesystems to mount at boot.
- **UUID**: the filesystem's unique ID, used for stable references.
- **nofail**: an option that lets boot continue if the device is missing.
- **mount -a**: mounts every fstab entry that is not yet mounted.
- **Emergency mode**: a minimal boot state reached when a needed mount fails.

## Lesson 5: Checking and repairing: fsck and xfs_repair

Filesystems can be damaged by power loss, hardware faults or bugs. Each type has its own checking tool, and the rule is always the same: check an unmounted filesystem.

### Key ideas
- `fsck` is a front end for the checker of each type. `e2fsck` checks ext2, ext3 and ext4. `xfs_repair` checks and repairs XFS.
- Never repair a filesystem that is mounted read-write. The checker and the kernel would both change it, and you can destroy data. Unmount it first, or boot into rescue mode for the root filesystem.
- `e2fsck -n` makes a read-only check and answers "no" to every question, so it changes nothing. `xfs_repair -n` is the XFS equivalent.
- Use `fsck -f` to force a full check even when the filesystem looks clean.
- `fsck -y` answers "yes" to every repair question. It is fast but gives you no control, so use it only when you accept that.
- Journaled filesystems replay their journal when mounted, so a normal crash usually needs no manual repair.
- XFS does not run a check at boot. If the log is damaged, `xfs_repair -L` clears it, which can lose recent changes. Use it only when a normal repair has failed.
- Repaired files may appear in a `lost+found` directory at the top of the filesystem, named by inode number.
- Frequent errors point to failing hardware. Check the disk's health and the kernel log, and restore from backup if the disk is dying.
- Take a backup or a snapshot before a serious repair.

### In practice
- Check an unmounted ext4 filesystem, first read-only:

```bash
sudo umount /data
sudo e2fsck -n /dev/sdb1
sudo e2fsck -f /dev/sdb1
```

- Check an XFS filesystem:

```bash
sudo umount /data
sudo xfs_repair -n /dev/sdb1
sudo xfs_repair /dev/sdb1
```

- Look for disk or filesystem errors in the kernel log:

```bash
sudo dmesg | grep -i -E 'error|ext4|xfs|i/o'
```

- Mount again and check `lost+found`:

```bash
sudo mount -a
ls /data/lost+found
```

### Common mistakes
- Running `fsck` on a mounted, writable filesystem.
- Running `xfs_repair -L` first, before trying a normal mount and repair.
- Using `fsck -y` on important data without a backup.
- Treating repeated errors as a filesystem problem when the disk is failing.

### Key terms
- **fsck**: the filesystem check command and front end.
- **e2fsck**: the ext2, ext3 and ext4 checker.
- **xfs_repair**: the XFS checker and repair tool.
- **lost+found**: a directory that holds recovered file fragments.
- **Journal replay**: applying a filesystem's log after a crash.

## Lesson 6: Mount options that matter and systemd mount units

A mount is more than "put this device here". The options decide what the filesystem allows, how it behaves on errors and how fast it is. On a systemd system every mount is also a unit you can inspect and control.

### Key ideas
- Mount options go in the fourth field of `/etc/fstab` or after `-o` on the command line, separated by commas with no spaces.
- `defaults` means `rw,suid,dev,exec,auto,nouser,async`. Anything you add after it overrides one of those.
- `ro` mounts read-only. `noexec` stops programs on that filesystem from running. `nosuid` ignores setuid and setgid bits. `nodev` ignores device files. Together, `noexec,nosuid,nodev` are common hardening for `/tmp`, `/var/tmp` and shared data disks.
- `noatime` stops the kernel updating the last-access time on every read. The default `relatime` already updates it only occasionally, so `noatime` is a small gain, not a requirement.
- `nofail` lets the boot continue if the device is missing. Without it, a missing disk drops the server into emergency mode. Use it for data disks that are not needed to boot, never for `/`.
- `x-systemd.device-timeout=` changes how long systemd waits for the device. `_netdev` marks a network filesystem so it is mounted after the network is up.
- `mount -o remount,ro /data` changes the options of a filesystem that is already mounted, with no unmount. It is the safe way to stop writes quickly.
- `findmnt` shows the mounted tree with each option. `findmnt --verify` checks `/etc/fstab` for mistakes before you reboot.
- systemd turns every `/etc/fstab` line into a mount unit at boot. The unit name is the mount path with slashes replaced by dashes: `/data` becomes `data.mount`, and `/var/lib/app` becomes `var-lib-app.mount`.
- You can write a `.mount` unit by hand in `/etc/systemd/system/`. Its file name must match its `Where=` path. `/etc/fstab` is simpler for most servers, so hand-written units are for cases that need systemd features such as dependencies.
- An `.automount` unit mounts the filesystem on first access and can unmount it after an idle time. It suits rarely used network shares.

### In practice
- See the options of a mount:

```bash
findmnt /data
findmnt -o TARGET,SOURCE,FSTYPE,OPTIONS /data
```

- An `/etc/fstab` line for a data disk that must not block the boot, and cannot run programs:

```text
UUID=3f1c2d9e-0000-4a5b-8c7d-1234567890ab  /data  xfs  defaults,nofail,noexec,nosuid,nodev  0  2
```

- Test it before rebooting, then reload systemd so it re-reads the file:

```bash
sudo findmnt --verify
sudo mount -a
sudo systemctl daemon-reload
```

- Make a mounted filesystem read-only, then writable again:

```bash
sudo mount -o remount,ro /data
sudo mount -o remount,rw /data
```

- Inspect the mount unit systemd made from fstab:

```bash
systemctl status data.mount
systemctl list-units --type=mount
```

- A minimal hand-written unit, saved as `/etc/systemd/system/data.mount`:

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

### Common mistakes
- Leaving `nofail` off a non-essential data disk, so one missing disk stops the whole server booting.
- Adding `nofail` to the root filesystem or to `/var`, hiding a real failure.
- Putting spaces after the commas in the options field.
- Naming a `.mount` file something other than the escaped mount path, so systemd refuses it.
- Editing `/etc/fstab` and forgetting `systemctl daemon-reload`, so systemd keeps using its old generated units.
- Treating `noexec` as a complete security control. It blocks direct execution but does not stop every way of running code, so it is one layer among several.

### Key terms
- **Mount option**: a setting that changes how a filesystem is mounted, such as `ro` or `noexec`.
- **`defaults`**: the standard bundle of options used when you do not choose any.
- **`nofail`**: an option that lets boot continue when the device is missing.
- **`remount`**: changing the options of a filesystem that is already mounted.
- **Mount unit**: a systemd unit, named from the path, that mounts one filesystem.
- **Automount unit**: a unit that mounts a filesystem the first time something uses it.
