# Module 74: Troubleshooting Method and Recovery

Sooner or later a server will not boot, a disk will fill, or nobody will know the root password. Good administrators do not guess. They work through a method, change one thing at a time, and write down what they did. This module covers a repeatable troubleshooting method, rescue mode and live media, resetting a lost root password, repairing filesystems and bootloaders, and writing the notes that turn one incident into lasting knowledge. Boot-time steps differ between RHEL-family and Debian-family systems, and the differences are called out where they matter.

## Lesson 1: A repeatable method

It is nine in the morning and a colleague tells you that "the website is broken". You can feel the pull to start typing commands, restart a service or search for an error message you half remember. Resist it. Under pressure, guessing feels productive, but each random change can hide the original problem or add a second one. This lesson gives you a method that tells you the next step when you do not yet know the answer, so you can work calmly on servers you have never seen before.

### Define the problem before you touch anything

"The site is down" is a symptom, not a diagnosis. A **symptom** is what someone can see failing. Before you can find the cause you need a precise description, and you get it by asking four questions. What exactly is failing: the whole site, one page, one user? For whom: everyone, or only people on the office network? Since when: a specific minute usually points at an event. And what changed just before: an update, a configuration edit, a new firewall rule, a disk filling up?

Compare "the site is down" with "port 443 on web01 refuses connections for everyone since last night's update". The second sentence already rules out DNS, the network path and the application code, and points at the web server and the update. Most of troubleshooting is turning the first kind of sentence into the second kind.

### Observe and reproduce

Next, look before you change. Check that you can see the failure yourself. Read the logs, check the state of the services and look at resources such as disk space and memory. If a second server does the same job and works, compare the two: the difference between a working and a broken machine is often the answer. Observation costs nothing and changes nothing, so do as much of it as you can before any action that alters the system.

It also helps to avoid rebooting as a first move. A reboot can clear memory, logs held in memory and running processes, which are exactly the evidence you needed. Reboot when you have a reason, not out of habit.

### Hypothesis and the cheapest test

Now form a **hypothesis**, a guess about the cause that you can test. "The web server is not running" is testable: ask `systemctl` whether it is. "The certificate expired" is testable: look at its dates. For each hypothesis, run the cheapest test that could prove it *wrong*. Looking for what disproves an idea is faster than looking for what supports it, because supporting evidence is easy to find for almost anything.

Work through the system in a consistent order. One way is from the bottom up: power and hardware, disk, network, operating system, service, application. The other is from the application down. Either works; what matters is that you stick with one so you do not skip layers or test the same thing twice. A server that will not answer on port 443 might fail at any layer, and the order keeps you from jumping between them.

### One change at a time, and a way back

When a test points to a fix, change **one thing**, then check whether the symptom changed. If you alter three settings at once and the problem disappears, you do not know which setting mattered, and if it gets worse you do not know which one to undo. If a change does not help, undo it before trying the next one, so the system does not accumulate half-fixes.

Before any risky step, make sure you can go back. Copy the file you are about to edit, for example `sudo cp -a /etc/nginx/nginx.conf /etc/nginx/nginx.conf.bak`, or take a snapshot of the volume if the platform offers it. Note what you changed and when. These notes are what let you, or the person who takes over, understand the system an hour later.

### Root cause and escalation

When the symptom is gone, ask why it happened. The **root cause** is the underlying reason, not the first thing that broke. A service that stopped because the disk was full has a symptom (the service) and a cause (the disk) but the *root* cause may be a log file that grew without rotation. If you only restart the service, it will fail again next week.

Know when to **escalate**, which means handing the problem to someone with more access or experience. If the fix needs permissions you do not have, or a part of the system you do not understand, stop. Give them your notes, the timeline and what you already ruled out. Guessing on a production system after you have run out of knowledge is how small outages become large ones.

### In practice

A quick first look at a Linux server that is misbehaving takes less than a minute and answers many questions at once:

```bash
uptime
systemctl --failed
journalctl -p err -b --no-pager | tail -n 30
df -h
free -h
```

`uptime` shows how long the machine has been running (a very short time suggests an unexpected reboot) and the load averages. `systemctl --failed` lists services that failed to start. `journalctl -p err -b` shows messages of priority "error" or worse since the current boot, and `tail` keeps the last thirty. `df -h` shows free disk space in readable units, and `free -h` shows memory. A full disk or a failed service often explains the problem immediately.

Look at the previous boot after a crash or reboot, if the journal is persistent. The `-b -1` means "the boot before this one" and `-e` jumps to the end:

```bash
journalctl -b -1 -e
```

Find out what changed recently. On RHEL-family systems `rpm -qa --last | head` lists the most recently installed packages. On Debian-family systems `grep ' install ' /var/log/dpkg.log | tail` shows recent installs. On either, `last -x | head` shows recent logins and reboots, so you can see whether someone restarted the machine.

### Common mistakes

- Changing several things at once, so nobody knows which one fixed or broke the system.
- Skipping the logs and going straight to a fix found online, which may not match your problem.
- Rebooting first. A reboot can clear the evidence you needed.
- Editing a configuration file with no backup and no record of the change.

### Key ideas

- Define the problem precisely: what, for whom, since when and what changed.
- Observe and compare before changing anything.
- Form a hypothesis and run the cheapest test that could disprove it.
- Change one thing at a time, record it, and undo changes that do not help.
- Have a way back before any risky step.
- Find the root cause, and escalate with notes when the fix is beyond your access or experience.

### Key terms

- **Symptom**: what you can see failing, as opposed to the cause.
- **Hypothesis**: a testable guess about the cause.
- **Root cause**: the underlying reason, not just the first thing that broke.
- **Escalation**: handing a problem to someone with more access or experience, with notes.

## Lesson 2: Rescue mode and live media

Some failures stop you from logging in at all. The disk is damaged, a bad entry in a configuration file stops boot, or the boot loader has been overwritten. The normal tools, run from a normal login, cannot help because there is no normal login. This lesson shows the two ways back in: a reduced boot of the installed system, and a boot from separate media that leaves your damaged disks alone so you can repair them. It also explains `chroot`, the command that makes repairs from outside feel like repairs from inside.

### Boot targets: how far should the system start?

Modern distributions use **systemd**, which starts the system by reaching a **target**, a named group of services. The normal target brings up everything: networking, logins, your applications. Two smaller targets exist for repairs. `rescue.target` starts the basic system and gives you a root shell, with local filesystems mounted but few services running. `emergency.target` is smaller still: it starts no services and mounts nothing beyond what boot has already done, and gives you a shell. The root filesystem may be read-only or read-write depending on how the system was booted, so check with `findmnt /` and remount it read-write with `mount -o remount,rw /` before you edit files. Use emergency mode when even rescue mode fails, for example because a bad line in `/etc/fstab` stops the other filesystems from mounting.

You choose a target at the boot menu. When the **GRUB** menu appears (GRUB is the boot loader, the small program that loads the kernel), highlight the entry you normally boot and press `e` to edit it. Find the line that starts with `linux` and add `systemd.unit=rescue.target` or `systemd.unit=emergency.target` at its end, then press Ctrl+X to boot. The change applies to this one boot only. Next time the menu shows the entry as it was.

### The root password question

Both rescue and emergency modes normally ask for the root password before giving you a shell, as a safety measure. If the root account has no usable password (the default on Ubuntu, where administrators use `sudo`), or nobody knows it, you cannot use them directly. The next lesson shows how to reset the password. For damage that stops the system from even reaching the boot menu, such as an overwritten boot loader or a filesystem too damaged to mount, these targets cannot help at all, because they depend on the installed system being mostly intact. For those cases you need the second approach, booting from separate media.

### Live media: repairing from outside

A **live ISO** is a complete operating system that boots from a USB stick or a virtual CD and runs in memory. Because your own disks are not in use, you can inspect, mount and repair them without any risk of changing files that are running. Most distributions offer one, and installers usually have a rescue option too.

Choose live media from the same distribution and, ideally, the same major version as the installed system, so that tools such as the filesystem checkers and the boot loader installer match what the machine uses. Booting live media gets you a working system, but it is *not* your system. Your files are on a disk that the live system has not mounted. So the procedure has three parts: find the disks, mount the broken system's filesystems, and then use `chroot` to work inside them.

### chroot: pretending you booted the broken system

**chroot** runs a command with a different directory as its root. If you mount your installed system at `/mnt` and run `chroot /mnt`, then inside that shell `/etc` means the installed system's `/etc`, and `apt` or `dnf` act on the installed system's packages. This is how you reinstall a boot loader or reset a password for a machine that cannot boot.

For this to work properly, the chroot needs the kernel's special filesystems. Directories `/dev`, `/proc` and `/sys` expose devices and kernel information, and tools such as `grub-install` look in them. The usual answer is to **bind mount** them into the chroot, which makes the live system's copies visible inside it. If the installed system has a separate `/boot`, or a separate EFI system partition at `/boot/efi`, mount those too, or repairs will land on the wrong place.

### Repairing a cloud server

On a cloud instance there is no keyboard at the boot menu, so you cannot press `e`. The provider usually offers a **serial console**, a text connection to the machine's console that works even when networking is broken. If that is not enough, stop the instance, detach its disk and attach it to a second, working instance as an extra disk. You then mount it, repair it as you would from live media, and move it back. The procedure is the same; only the way you reach the disk differs.

### In practice

Boot the live media, then find and mount the installed system. The device names here are examples; check yours first. `lsblk -f` lists disks, partitions, filesystem types and labels, so you can tell which partition is the root and which is `/boot`:

```bash
lsblk -f
sudo mount /dev/sda2 /mnt
sudo mount /dev/sda1 /mnt/boot
for d in dev proc sys; do sudo mount --rbind /$d /mnt/$d; done
sudo chroot /mnt /bin/bash
```

Read the commands in order. The first mounts the root partition at `/mnt`. The second mounts the boot partition inside it. The loop bind-mounts the three special directories (`--rbind` also brings along anything mounted below them). The last starts a shell inside the installed system. Your prompt now acts as if you had booted the broken machine.

If `/boot/efi` is a separate EFI partition, mount it under `/mnt/boot/efi` as well. If the system uses LVM (logical volumes), activate them first with `vgchange -ay` so the volumes appear under `/dev`.

When you finish, leave the chroot and unmount cleanly so nothing is left half-written. `umount -R` unmounts everything below `/mnt`:

```bash
exit
sudo umount -R /mnt
```

### Common mistakes

- Mounting the wrong partition, or forgetting `/boot`, so repairs go to the wrong place.
- Skipping the bind mounts of `/dev`, `/proc` and `/sys`, then wondering why `grub-install` fails inside the chroot.
- Editing the GRUB entry and expecting the change to be permanent. The `e` edit is for one boot only.
- Skipping `vgchange -ay` on an LVM system and concluding the disk is empty.

### Key ideas

- systemd targets control how far boot goes; `rescue.target` gives basic services and a root shell, `emergency.target` only a shell with no services and no extra mounts.
- Press `e` at GRUB and add `systemd.unit=...` to the `linux` line to choose a target for one boot.
- Rescue and emergency modes usually ask for the root password.
- A live ISO boots a separate system so you can repair your own disks while they are not in use.
- Mount the broken system, bind-mount `/dev`, `/proc` and `/sys`, and `chroot` into it to run repairs as if you had booted it.
- In the cloud, use the serial console or attach the disk to a second instance.

### Key terms

- **Rescue target**: a systemd state with basic services and a root shell.
- **Emergency target**: the minimal state: a shell, with no services and no extra mounts started.
- **Live ISO**: media that boots a full system without touching the installed disks.
- **chroot**: runs a command with a different directory as its root.
- **Bind mount**: makes a directory visible at a second location, used here to share `/dev`, `/proc` and `/sys` with the chroot.

## Lesson 3: Reset a lost root password

The last administrator has left, the password manager does not have the entry, and you need to change something on a server that nobody can log in to as root. This happens often enough that every administrator should know the recovery, and it is worth understanding for a second reason: the same steps show why physical and console access must be protected. This lesson explains why the recovery works, how it differs on RHEL-family and Debian-family systems, and what to do afterwards. Only follow it on systems you are authorised to administer; get written approval from the owner first.

### Why a password does not protect against console access

A password protects the *login*. It stops people who connect over the network or sit at a login prompt. It does not control how the machine boots. Whoever is at the console when the machine starts can ask the boot loader to start the system differently, in a way that skips the login and hands them a shell with full privileges. From there, changing the password is a single command. Recovery works precisely because the person at the console controls the boot.

This is a feature when you are locked out and a risk when someone else is at the console. Hence the defences you will see at the end of this lesson.

### The RHEL-family method: rd.break

On Red Hat family systems, add `rd.break` to the end of the `linux` line in the GRUB entry, and press Ctrl+X to boot. The kernel starts, loads the **initramfs** (a small temporary system that prepares the real root filesystem) and then stops there, before handing over to the real system. The real root filesystem is mounted at `/sysroot`, read-only.

From that shell you remount it read-write, use `chroot` to step into it (as in lesson 2), and run `passwd root`. The password file is now updated, but there is one more problem, covered next.

### The Debian-family method: init=/bin/bash

On Debian and Ubuntu, one way is to add `init=/bin/bash` to the `linux` line. Normally the kernel starts the program `init` (systemd), which brings up the whole system. This option tells the kernel to run a shell instead. You get a root prompt with almost nothing running. The root filesystem is usually mounted read-only at this point, so you remount it read-write before running `passwd`.

The "Advanced options" recovery entry in the GRUB menu starts `rescue.target`. If the root account has a password this entry asks for it, which does not help you when it is forgotten. If root is locked, which is the Ubuntu default, the recovery entry gives a root shell without a password, and that is the clean way to reset an *administrator user's* password with `passwd username`.

### SELinux and the relabel

**SELinux** adds a second layer of access control: every file carries a security label, and the rules say which labels each program may touch. When you edit the password file from the initramfs, the new file is created without the correct label. At the next normal boot, SELinux then refuses to let the login program read it, and you cannot log in even with the right password.

The fix is to create an empty file named `/.autorelabel` before rebooting. At the next boot, SELinux notices it, relabels every file on the disk and reboots once more. On a large disk this can take a long time, so warn users that the server will be away longer than a normal reboot. Debian-family systems usually use AppArmor, not SELinux, and need no relabel.

### Protecting the machine from the same trick

If anyone with console access can do this, how do you stop strangers? The answers are layers. Set a **GRUB password**, so the boot loader asks for credentials before it allows entries to be edited. Encrypt the disk with LUKS: if the disk is encrypted, an attacker who gets a shell still cannot read or change the data without the disk passphrase, and you cannot reset it either, which is by design. Keep servers in locked rooms or use the cloud provider's access controls on the console.

The best solution is to remove the need for the recovery. Keep a named administrator account with `sudo`, and disable direct root login over SSH, so a lost root password is an inconvenience and not an emergency. Keep emergency credentials, called break-glass credentials, in a secured password manager.

### In practice

RHEL-family, after adding `rd.break` at GRUB and pressing Ctrl+X. `mount -o remount,rw /sysroot` makes the real root writable, `chroot /sysroot` steps into it, `passwd root` asks for the new password twice, and `touch /.autorelabel` requests the relabel. The two `exit` commands leave the chroot and then the initramfs shell, letting boot continue:

```bash
mount -o remount,rw /sysroot
chroot /sysroot
passwd root
touch /.autorelabel
exit
exit
```

The system continues to boot, relabels the filesystem (this can take a while on large disks) and reboots once more. Then test the new password.

Debian-family, from the `init=/bin/bash` shell, or the recovery root shell when root is locked (use `passwd username` for an administrator user). `remount,rw /` makes the root filesystem writable, `sync` flushes data to disk, and `exec /sbin/reboot -f` restarts the machine without going through the normal shutdown, which does not exist in this shell:

```bash
mount -o remount,rw /
passwd root
sync
exec /sbin/reboot -f
```

After regaining access, confirm normal security. `getenforce` should still say `Enforcing` on SELinux systems, `passwd -S root` shows the state of the account, and `last` shows who has logged in. Rotate any other credentials the previous administrator may have known, such as service accounts, and review the keys in `~/.ssh/authorized_keys`.

### Common mistakes

- Forgetting `touch /.autorelabel` on an SELinux system, then being unable to log in.
- Running `passwd` while the filesystem is still read-only. It fails with an error about the shadow file.
- Setting SELinux to permissive "just to get in" and never setting it back.
- Doing this on a system you are not authorised to administer.

### Key ideas

- A password protects the login, not the boot; whoever controls the boot can reset it.
- On RHEL-family systems, `rd.break` stops boot in the initramfs, with the real root at `/sysroot`.
- On Debian-family systems, `init=/bin/bash` starts a shell instead of init, and the root filesystem needs remounting read-write.
- SELinux systems need `/.autorelabel`, or logins can fail afterwards.
- A GRUB password, disk encryption and controlled console access defend against the same method.
- Keep named sudo administrators and break-glass credentials so a lost root password is not an emergency.

### Key terms

- **rd.break**: a kernel option that stops boot in the initramfs, before switching to the real root.
- **/sysroot**: where the real root filesystem is mounted while in the initramfs.
- **Autorelabel**: a flag file that makes SELinux relabel every file at the next boot.
- **GRUB password**: a password the boot loader asks for before it lets you edit boot entries.

## Lesson 4: Repair filesystems and bootloaders

Two of the most common reasons a Linux machine will not boot are a damaged filesystem and a broken boot loader. The first happens after a power cut or a failing disk, the second after a bad update or when another operating system overwrites the boot code. This lesson explains how each works, how to check and repair them safely, and how to avoid the mistakes that turn a repairable machine into a lost one.

### What a filesystem checker does

A **filesystem** is the structure on a partition that records which blocks belong to which files, which are free and where each directory is. If power fails in the middle of a write, that bookkeeping can be left inconsistent: a file may point at blocks that are also marked free, or a directory entry may point at nothing. A **filesystem checker** reads the structure, finds such inconsistencies and fixes them, often by moving orphaned data into a `lost+found` directory.

The most important rule is to run the checker only on an **unmounted** filesystem. A mounted filesystem is being changed by the running system, so a checker working at the same time will see a moving target and may "repair" things that were not broken, causing real damage. For the root filesystem this means running the check from rescue mode or from live media (lesson 2).

### fsck, e2fsck and xfs_repair

The command `fsck` is a front end that starts the right tool for the filesystem type. For ext4, the Linux default on many systems, it runs `e2fsck`. For XFS, which RHEL-family systems use by default, `fsck` does nothing useful, because `fsck.xfs` is only a placeholder. Use `xfs_repair` instead.

Both have a safe, read-only mode. `fsck -n` and `xfs_repair -n` report the problems they find without changing anything. Always start there and read the output. The `-y` option answers "yes" to every question, which is convenient but means every fix is applied without you reading it, so use it only after you have a backup or accept the risk.

### When errors point to the disk

Repeated filesystem errors are often not a filesystem problem but a **failing disk**. Check `dmesg` for I/O errors, and use `smartctl -a /dev/sda` (from the `smartmontools` package) to read the drive's own health report. If the disk is failing, back up what you can *before* repairing, because a repair that reads and rewrites a dying disk can make things worse. A tool such as `ddrescue` can copy as much as possible from a damaged disk to a healthy one, so that you repair the copy instead of the original. If the machine is a virtual machine, a snapshot taken before the repair is an equally good safety net, and rolling back is far faster than restoring.

### fstab and boot into emergency mode

The file `/etc/fstab` lists the filesystems the system mounts at boot. If a line refers to a device that does not exist, uses a wrong UUID (the unique identifier of a filesystem), or has a typo, boot may stop and drop into emergency mode. You can see the UUIDs that really exist with `blkid` and compare them with the file. `findmnt --verify` checks `fstab` for mistakes. For a mount that is not essential, such as an external drive, add the `nofail` option so a missing device does not stop boot.

### The boot loader

The **boot loader** is the first software that runs after the firmware. It finds the kernel, loads it and starts it. On Linux it is almost always **GRUB**. On older BIOS machines it lives in the first sectors of the disk. On UEFI machines it lives as a file on the **EFI system partition**, a small FAT partition usually mounted at `/boot/efi`.

GRUB has two parts you must not confuse. The installed boot code on the disk, and the configuration file that lists the kernels to offer. The configuration is *generated*, not written by hand: run `update-grub` on Debian-family systems, or `grub2-mkconfig` on RHEL-family systems. If you edit the generated `grub.cfg` directly, your edits vanish the next time a kernel update regenerates it. Change the inputs in `/etc/default/grub` instead, and regenerate.

### Falling back to an older kernel

A kernel update can fail to boot on particular hardware. GRUB keeps the older kernels in its menu, so you can choose one at boot and start the system while you investigate. For that reason, keep at least two kernels installed. Package managers usually do this by default; avoid cleaning up the old ones aggressively. After booting the older kernel, look at the journal for the failed boot (`journalctl -b -1`) to find out why the new one failed, for example a missing driver or a storage module absent from the initramfs, and fix that before you remove the old kernel.

### In practice

Check and repair a filesystem from live media. The device names are examples. The first command unmounts the partition, the second does a dry run, the third repairs an ext4 filesystem, and the last repairs an XFS one:

```bash
sudo umount /dev/sda2
sudo fsck -n /dev/sda2
sudo fsck -y /dev/sda2
sudo xfs_repair /dev/sda3
```

Run `fsck -n` first and read the output. A short list of fixable errors is routine; hundreds of errors, or messages about unreadable sectors, suggest a failing disk, and you should stop and back up.

Rebuild the boot loader from a chroot, as in lesson 2. On Debian-family systems with BIOS, `grub-install /dev/sda` writes the boot code to the disk (the disk, not a partition), and `update-grub` regenerates the configuration. With UEFI, use `grub-install --target=x86_64-efi` followed by `update-grub`. On RHEL-family systems with UEFI the boot files come from packages, so `dnf reinstall grub2-efi-x64 shim-x64` restores them; with BIOS, run `grub2-install /dev/sda`. Then regenerate the configuration with `grub2-mkconfig -o /boot/grub2/grub.cfg` (RHEL 9 and later; on RHEL 8 UEFI systems the output file is `/boot/efi/EFI/redhat/grub.cfg`).

Check `/etc/fstab` against what is really there:

```bash
blkid
findmnt --verify
```

### Common mistakes

- Running `fsck` on a mounted filesystem.
- Using `fsck -y` on a failing disk with no backup.
- Installing GRUB to a partition (`/dev/sda1`) instead of the disk (`/dev/sda`) on a BIOS system.
- Editing `grub.cfg` directly. It is overwritten the next time the configuration is generated.

### Key ideas

- A filesystem checker repairs inconsistent bookkeeping and must run on an unmounted filesystem.
- Use `fsck` (running `e2fsck`) for ext4 and `xfs_repair` for XFS, and start with the `-n` dry run.
- Repeated errors often mean a failing disk; check `dmesg` and `smartctl` and back up first.
- A bad `/etc/fstab` line can drop boot into emergency mode; `blkid` and `findmnt --verify` help, and `nofail` protects non-essential mounts.
- GRUB's configuration is generated with `update-grub` or `grub2-mkconfig`, never edited by hand.
- Keep at least two kernels installed so you can boot an older one.

### Key terms

- **fsck**: the filesystem consistency checker.
- **xfs_repair**: the repair tool for XFS filesystems.
- **GRUB**: the boot loader that loads the kernel.
- **fstab**: the file listing filesystems to mount at boot.
- **EFI system partition**: the small partition where a UEFI machine keeps its boot loader files.

## Lesson 5: Writing post-incident notes

You have restored the server and everyone is relieved, so it is tempting to close the laptop. Do not stop yet. A fix that nobody records will be rediscovered, slowly, at three in the morning by whoever is on call next, and it may be you with no memory of it. Writing notes is part of the repair. This lesson shows how to keep a record while you work, what a good post-incident note contains, and how to write it so that people keep reporting problems instead of hiding them.

### Keep a timeline while you work

Memory is poor under stress and gets worse by the next day. So start a **timeline** as soon as the incident begins: a line for each event, with a time, what you saw and what you did. "09:20 Console access obtained. 09:30 Booted with rd.break." Copy command output into the ticket instead of describing it from memory, because exact error text is what lets someone else search for the cause. The timeline is also how you later work out how long each stage took, and which step caused the delay.

### The five questions a good note answers

A post-incident note does not need to be long. It needs to answer five questions.

1. What happened? A plain description.
2. What was the impact? Who or what was affected, and for how long?
3. How was it found and fixed? The sequence of what you did.
4. Why did it happen? The root cause, in the sense of lesson 1.
5. What will stop it happening again? Concrete follow-up changes.

If one of these is missing the note is incomplete. A note that says "fixed" with no root cause is the most common failure: it records that something happened but teaches nothing. The impact answer deserves particular care, because it is what managers read. Say what users could and could not do and for how long, in numbers where you have them, instead of "there were some problems". The prevention answer is the one that gives the note its value, because it is the only part that changes what happens next time.

### Blameless writing

Write about what the system and the process allowed, not about who made the mistake. "The root password was known to only one person" describes a weakness in the process. "Alex forgot to share the password" makes a person the cause. People who expect blame stop reporting problems early, and early reports are what keep small problems small. A **blameless review** asks, "How did our setup make this easy to do and hard to notice?" This does not mean nobody is accountable. It means the first explanation is never "someone was careless", because people are careless in every organisation, and a system that depends on nobody ever being careless will fail again. The useful questions are which check, alert or second pair of eyes would have caught the problem, and why it was not there.

### Separate fact from guess

During an incident you form theories that turn out wrong. Mark clearly what you verified (the disk was full, shown by `df -h`) and what you only suspect (a log rotation job may have stopped). A reader should be able to tell the difference. If you do not know the root cause, write that, and list what you would check next. An honest "cause not confirmed" is far more useful than a confident explanation that turns out to be wrong, because the wrong explanation closes the investigation and the real cause stays in place. Wording helps: "the logs show" and "we verified" for facts, "we believe" and "possibly" for guesses. When a later reader finds a guess in your note, they should know to treat it as a lead and not a conclusion.

### Turn lessons into actions

A lesson without an action is a wish. For each thing that should change, write an action with an **owner** and a **date**: add a monitoring alert for disk usage above 85 percent, document the recovery procedure as a runbook, change a default setting. Then follow up. An action list that nobody revisits does not prevent the next incident. Keep actions small and specific enough to finish: "improve monitoring" will sit untouched for months, while "alert when /var is more than 85 percent full, owner Sam, by Friday" gets done or visibly slips. Review the open actions at the team's regular meeting until each one is closed or deliberately dropped with a reason.

### When to write a note

Write one for every incident that caused an outage, loss of data, a security concern or a night's sleep, however small it seems. Near misses are worth a short note too, such as the backup that failed for two days before anyone noticed. A short note written the same day beats a perfect one that never gets written, so keep the template light enough that people will use it. For a credential or security event, also record what was reset, who was told and which logs were checked. But never write the credential itself in the note. Say that the root password was reset and the new one stored in the password manager, not what it is.

### In practice

A simple template for the ticket or wiki, filled in for the lost password example from lesson 3:

```text
Title:       Lost root password on app01
Date/time:   2026-12-17 09:10 to 10:05 UTC
Impact:      No administrative access to app01; service ran normally
Timeline:    09:10 reported; 09:20 console access; 09:30 rd.break reset;
             09:50 relabel finished; 10:05 login verified
Root cause:  Only the departed admin knew the root password
Fix:         Reset with rd.break, relabelled, rotated service credentials
Actions:     Add sudo admin accounts (owner: Sam, due 2026-12-24)
             Store break-glass credentials in the password manager
```

Notice how short it is, and that every line is checkable. The "Root cause" names a gap in process, not a person, and each action has an owner and a date.

To save the commands you ran, start `script -a recovery.log` at the beginning of the session, which records everything typed and displayed to a file, and attach it to the ticket. If you forgot, `history | tail -n 40` shows your last forty commands.

### Common mistakes

- Writing the note days later from memory.
- Stopping at "fixed" with no root cause and no follow-up.
- Naming and blaming a person, so people stop reporting problems.
- Leaving passwords or keys in the ticket text. Record that a credential was reset, never the credential itself.

### Key ideas

- Keep a timeline while you work, and paste command output rather than describing it.
- A good note answers what happened, the impact, how it was found and fixed, the root cause and what prevents a repeat.
- Write blamelessly, about the system and process.
- Separate verified facts from guesses.
- Every lesson becomes an action with an owner and a date.
- Record that a credential was reset, never the credential.

### Key terms

- **Timeline**: the ordered record of events and actions.
- **Root cause**: the underlying reason an incident happened.
- **Blameless review**: a review focused on process and systems, not individuals.
- **Break-glass account**: a tightly controlled emergency login kept for situations like this.
