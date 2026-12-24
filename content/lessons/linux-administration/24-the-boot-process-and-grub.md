# Module 24: The Boot Process and GRUB

When a server will not start, you need to know which stage failed. This module follows a Linux machine from power on to login, then covers UEFI and GRUB, the kernel and initramfs, systemd targets, and how to edit kernel parameters and use rescue mode to recover a broken system.

## Lesson 1: From power on to login

It is Monday morning and a server that was rebooted over the weekend does not answer. Someone connects a console and sees a blinking cursor, or a screen of text that stops, or a prompt that says "emergency mode". These are three very different problems, and they need three different fixes. Booting is not one event but a chain of stages, each of which loads the next. If you know the stages and what each one is responsible for, the place where the screen stops tells you where to look. By the end of this lesson you should be able to name each stage, say what it does, and match a symptom to the stage that failed.

### The chain, stage by stage

Follow the diagram from left to right as you read. Each box is handed control by the one before it, and a problem anywhere stops everything to its right.

{{visual:linux-boot-stages}}

**Firmware.** When you press the power button, the first code to run is stored on the motherboard and is called the firmware. It comes in two forms: the older **BIOS** and the modern **UEFI**. The firmware tests the hardware, then looks for a device to boot from and starts the boot code it finds there. If it finds nothing it can use, you get a message such as "No bootable device", and the problem is at this stage or with the disk itself.

**Bootloader.** The firmware does not understand Linux. It starts a small program called a **bootloader**, whose only job is to find the kernel and start it. On most Linux servers the bootloader is **GRUB 2**. It can show a menu of kernels, and it can pass the kernel options. If the bootloader is damaged you may see a `grub>` or `grub rescue>` prompt instead of the system.

**Kernel and initramfs.** The bootloader loads two files into memory: the **kernel**, the core of the operating system, and an **initramfs** (initial RAM filesystem), a small temporary filesystem. The kernel starts, discovers the hardware and then has to find the real root filesystem, the disk that holds `/`. It can only do that if it has the right driver. The initramfs carries those early drivers and the scripts that find and mount root. If this stage fails, you see a **kernel panic** or a minimal shell with a prompt that mentions initramfs.

**PID 1 and systemd.** When the root filesystem is mounted, the kernel starts the first ordinary program, which has process ID 1. On modern distributions that program is **systemd**. It mounts the remaining filesystems, starts the services, and works towards a **target**, a named goal such as `multi-user.target`, which means a running text-mode server. If a required filesystem will not mount, systemd drops to **emergency mode**, a minimal shell. If a service fails, boot usually continues but that service is missing.

**Login.** Finally a login prompt appears, or the graphical login on a desktop. When you can see it, boot has worked. A login that fails after that is an account or network problem, not a boot problem.

### Reading the symptom

| What you see | Stage that probably failed |
| --- | --- |
| Firmware screen, "no bootable device" | Firmware, boot order or the disk |
| `grub>` or `grub rescue>` prompt | Bootloader or its configuration |
| Kernel panic, "Unable to mount root fs" | Kernel or initramfs, or the root device |
| Emergency shell asking for the root password | systemd, often a failed mount or a bad filesystem |
| Login prompt appears but a service is down | The service, not the boot |

Treat the table as a starting point. It narrows the search from "the server is broken" to one stage and one set of tools. The reason this works is that every stage can only do its own job. The firmware cannot read a Linux filesystem, so if it fails the cause is about devices and boot order. GRUB cannot start services, so if you see its prompt, no kernel has run yet and nothing in `/var/log` can help you. The initramfs cannot start your applications, so a panic there says nothing about them. Matching the screen to the stage stops you wasting an hour reading application logs on a machine that never got that far.

A second habit is to read the messages before you press anything. The text that scrolled past before the failure usually names the device or file at fault, and a photo of the console is often more useful to a colleague than a description of it.

### Seeing what happened

Once a machine is running, the system keeps a record of its boot. The command `systemd-analyze` reports how long the firmware, bootloader, kernel and user space each took, and `systemd-analyze blame` lists the slowest services. The journal holds the messages. `journalctl -b` prints those from the current boot, and `-p err` limits them to errors. If the machine crashed and rebooted, the failure is in the previous boot, which you read with `journalctl -b -1`, provided the journal is stored persistently, as module 17 explained.

### In practice

A web server was rebooted after a kernel update and reached its login prompt, but the website is down. Because the login prompt appeared, you know the firmware, bootloader, kernel and initramfs worked, and you can stop looking there. You log in and run:

```bash
systemd-analyze
systemd-analyze blame | head
journalctl -b -p err
systemctl --failed
```

`systemd-analyze` prints the time spent in each stage, `blame` shows the slowest units, and `journalctl -b -p err` shows the errors from this boot. You find that the web service failed because a data disk was not mounted. The question has moved from "why will the server not boot" to "why did one mount fail", which later lessons cover. You also try `journalctl -b -1` to compare with the last boot before the reboot, and the same service started cleanly then.

### Common mistakes

- Guessing instead of working out which stage failed.
- Looking only at the current boot's log when the failing boot was the previous one.
- Assuming a login failure is a boot failure. If the login prompt appears, boot worked.

### Key ideas

- Booting is a chain: firmware, bootloader, kernel with initramfs, then systemd, then login.
- Each stage loads the next, so where the chain stops tells you what to investigate.
- The initramfs carries the early drivers the kernel needs to reach the root filesystem.
- systemd is PID 1 and works toward a target such as `multi-user.target`.
- `systemd-analyze` and `journalctl -b` (and `-b -1`) show what happened.

### Key terms

- **Firmware**: the code on the motherboard (BIOS or UEFI) that starts the machine.
- **Bootloader**: the program that loads the kernel.
- **Kernel**: the core of the operating system.
- **initramfs**: a small filesystem in memory used early in boot.
- **PID 1**: the first user-space process, which starts everything else.

## Lesson 2: UEFI, GRUB and the boot menu

The firmware has tested the machine and now has to hand over to something that knows how to start Linux. How it finds that something differs between the two kinds of firmware, and the difference decides where the boot files live, which tools you use, and what breaks if someone reinstalls another operating system next to Linux. This lesson explains how BIOS and UEFI find the bootloader, what GRUB does with its configuration, and how to change the menu safely. We will use a UEFI server with Ubuntu as the example, and point out where Red Hat family systems differ.

### BIOS and UEFI

The older **BIOS** firmware reads the first sector of the boot disk, the **MBR** (master boot record), and runs the tiny piece of code stored there. That code is only 440 bytes or so, so it can do little more than load a larger piece of GRUB from elsewhere on the disk.

**UEFI** is more capable. It understands filesystems and reads a list of **boot entries** stored in the machine's NVRAM, each pointing at a bootloader file. The files live on a small FAT-formatted partition called the **EFI System Partition**, or **ESP**, usually mounted at `/boot/efi`. The firmware loads the file named by the first working entry, so Linux can sit next to other systems, each with its own entry. You can tell which mode you booted in by checking whether the directory `/sys/firmware/efi` exists.

On a running UEFI system, `efibootmgr` lists the entries and their order, and can change them. The tool talks to the firmware, so it works only on a machine booted in UEFI mode.

### Secure Boot in one paragraph

On UEFI machines **Secure Boot** can make the firmware run only boot code that is signed with a key it trusts. Distributions provide signed loaders for that, called shim and GRUB. The last lesson of this module explains the mechanism. For now, know that on such a machine you cannot replace the bootloader with an unsigned one, which protects against tampering and surprises people who try. If a custom bootloader or a freshly built kernel refuses to start on a server that worked yesterday, check whether Secure Boot is switched on in the firmware settings before you suspect anything else. The same applies to a machine that dual-boots with another system: installing the other system can change the boot order or the entries, which is why `efibootmgr` is the first tool to reach for.

### What GRUB does

**GRUB 2** is the bootloader on most Linux servers. When it starts it reads its configuration, shows a menu of the kernels it knows about, waits for a timeout and boots the default entry. On many systems the menu is hidden unless you hold Shift or press Esc as it starts (which key works depends on the firmware mode and the distribution; the GRUB manual lists Esc, F4 and Shift for a hidden menu). Because GRUB keeps older kernels as menu entries, you can boot a previous kernel if a new one fails, which is the quickest repair for a bad kernel update. On Ubuntu and Debian these appear under a submenu called "Advanced options". Choose an earlier version, boot, and then investigate the failing kernel at leisure, remembering that nothing about this choice is permanent: the default entry is still the newest kernel, so the next reboot tries it again until you remove it or change the default. If the machine is remote and has no console, an unreachable menu is useless, so a fallback kernel only helps when you can reach the console of the machine, physically or through a management interface.

The menu delay is a trade-off. A long timeout gives a person at the console time to choose, and costs that many seconds on every automatic reboot. Many cloud images set it to zero or a few seconds, and rely on the provider's serial console to reach the menu when needed. Know which your servers use before an emergency, not during one.

### Where the configuration lives, and how to change it

The file GRUB actually reads is generated: `/boot/grub/grub.cfg` on Debian and Ubuntu, and `/boot/grub2/grub.cfg` on Red Hat family systems. Do not edit it by hand. Every time a kernel is installed or removed, the system regenerates it from templates, and your edit vanishes. The settings you are meant to edit are in `/etc/default/grub`, for example `GRUB_TIMEOUT` for the menu delay, and in the scripts under `/etc/grub.d/`. After a change you regenerate the configuration:

```bash
sudo nano /etc/default/grub      # for example set GRUB_TIMEOUT=10
sudo update-grub                  # Debian, Ubuntu
sudo grub2-mkconfig -o /boot/grub2/grub.cfg   # RHEL family
```

`update-grub` is a short wrapper for `grub-mkconfig -o /boot/grub/grub.cfg`. On RHEL 9 the same `/boot/grub2/grub.cfg` path is used for both BIOS and UEFI machines. Older releases kept the UEFI file elsewhere, so check the documentation for the version you run.

A related command, `grub-install` (`grub2-install` on Red Hat family systems), writes GRUB's boot code to the disk. You need it to repair a damaged bootloader or to install it on a new disk. On UEFI systems it is rarely needed, because the distribution's packages manage the files on the ESP.

### In practice

You inherit a server and want to know how it boots and make the menu wait longer for a console user.

```bash
[ -d /sys/firmware/efi ] && echo UEFI || echo BIOS
sudo efibootmgr -v
findmnt /boot/efi
```

The first line prints UEFI or BIOS. `efibootmgr -v` lists the boot entries with the file each one starts, and `findmnt /boot/efi` confirms the ESP is mounted. Then you edit `GRUB_TIMEOUT` in `/etc/default/grub`, run `sudo update-grub` and reboot to check. Finally you confirm that `/boot/efi` has a line in `/etc/fstab` so that a later kernel update can write to the ESP.

### Common mistakes

- Editing `grub.cfg` directly. The next kernel update overwrites it.
- Forgetting to regenerate after changing `/etc/default/grub`.
- Deleting the ESP or leaving it out of `/etc/fstab`.
- Using the BIOS command on a UEFI system, or the other way round.

### Key ideas

- BIOS boots from the MBR; UEFI boots a file from the ESP chosen by an NVRAM boot entry.
- `/sys/firmware/efi` exists only when the system booted in UEFI mode.
- GRUB shows a menu of kernels and keeps old ones, so a failed update can be bypassed.
- Edit `/etc/default/grub` and regenerate the config; never edit `grub.cfg`.
- `grub-install` repairs the boot code and is rarely needed on UEFI.

### Key terms

- **UEFI**: the modern firmware standard that boots from files on the ESP.
- **ESP**: the EFI System Partition holding bootloaders.
- **GRUB 2**: the common Linux bootloader.
- **Secure Boot**: a UEFI feature that only runs signed boot software.
- **efibootmgr**: the tool for UEFI boot entries.

## Lesson 3: Kernel and initramfs

The bootloader's job ends when it has put two files into memory and started the first of them. The kernel is the program that then runs the machine. But the kernel has a puzzle to solve at this point: it needs a driver to read the disk that holds the root filesystem, and that driver may itself be a file stored on that disk. This lesson explains how the initramfs solves the puzzle, what the files in `/boot` are, and how to rebuild the initramfs when you change something that affects early boot.

### The files in /boot

Look in `/boot` on any Linux server. You will find the kernel, a file named like `vmlinuz-6.1.0-18-amd64`, where `vmlinuz` is the compressed kernel image and the rest is the version. Beside each kernel is its initramfs: `initrd.img-6.1.0-18-amd64` on Debian and Ubuntu, `initramfs-5.14.0-362.el9.x86_64.img` on Red Hat family systems. Each kernel has its own, matched to it, plus other files used by GRUB. A server usually keeps a few versions side by side, so that an older kernel is available if a new one misbehaves.

### The chicken-and-egg problem

Kernels are built with the minimum of features, and many drivers are loadable **modules** stored as files under `/lib/modules` on the root filesystem. Suppose the root filesystem is on a RAID array, an LVM volume or an encrypted disk. To read `/lib/modules`, the kernel needs the RAID, LVM or encryption support. To load that support, it needs to read `/lib/modules`. It is stuck.

The **initramfs** breaks the loop. It is a small archive, unpacked into memory at boot, that contains the early drivers and a few scripts. The scripts assemble the RAID array, activate the volume group or ask for the disk passphrase, find the real root filesystem and mount it. Once root is mounted, the kernel moves on and the initramfs is discarded. Think of it as a small toolbox the kernel carries with it to get through the front door.

### When the initramfs cannot do its job

If the initramfs cannot find the root device, you do not reach systemd. You get either a **kernel panic**, an unrecoverable kernel error that halts the machine, with a message such as "VFS: Unable to mount root fs", or you land in a minimal initramfs shell that reports it could not find the root device. The common causes are a changed disk name, a missing driver in the initramfs, a changed RAID or LVM setup that the initramfs does not know about, or a damaged disk. Read the messages from the first error, not only the last line, because later messages are often a consequence.

### Rebuilding the initramfs

Whenever you change something the early boot depends on, the initramfs must be rebuilt so that it includes the change. Examples are a new storage driver, a new RAID or LVM configuration, or a change to the encrypted-disk configuration in `/etc/crypttab`. The commands are:

```bash
sudo update-initramfs -u        # Debian, Ubuntu
sudo dracut -f                  # RHEL, Rocky, Alma, Fedora
```

`-u` updates the initramfs for the running kernel, and `dracut -f` forces a rebuild. Forgetting this step is a classic cause of a server that runs perfectly until its next reboot. You can look inside a Debian or Ubuntu initramfs with `lsinitramfs`, and on Red Hat family systems with `lsinitrd`.

### Why the kernel and initramfs come in pairs

The initramfs is built for one particular kernel, because the drivers inside it must match that kernel's version exactly. That is why every kernel in `/boot` has its own, and why removing a kernel package removes its initramfs too. If you copy an initramfs between kernels, or the file is truncated by a full disk, the kernel starts but cannot load the drivers it needs. The version number in the file names is how you check the pairs line up: `uname -r` tells you which kernel is running, and a file with that exact string should be in `/boot`.

### Keeping the system able to boot

Two habits protect you. First, keep at least one older working kernel installed, which package managers do by default, so GRUB always has something to fall back to. Second, keep `/boot` from filling up. If it fills during an update, a kernel or an initramfs can be written only partly, and the next boot fails. `df -h /boot` is a cheap check before an upgrade. Old kernels that were never removed are the usual reason it fills, and on Debian and Ubuntu `sudo apt autoremove` clears kernel packages the system no longer needs, and `sudo apt autoremove --dry-run` shows what it would remove first. On a server with a small separate `/boot` partition this routine is not optional, because a failed kernel installation leaves you with a system that boots the old kernel at best.

### In practice

`uname -r` prints the kernel that is running now, and `ls -lh /boot` shows what is installed.

```bash
uname -r
ls -lh /boot
sudo update-initramfs -u
lsinitramfs /boot/initrd.img-$(uname -r) | head
journalctl -k -b
```

Suppose you have just moved the root filesystem onto a RAID 1 mirror. You update the RAID configuration file, run `sudo update-initramfs -u` so that the early boot knows how to assemble the array, and check with `lsinitramfs` that RAID support is included. `journalctl -k -b` then shows the kernel messages from this boot, which is where you would look for the first sign of a problem. After the reboot you confirm the system came up with `findmnt /`.

### Common mistakes

- Changing the root, RAID or LVM setup and not rebuilding the initramfs.
- Removing old kernels and being left with only the new, broken one.
- Filling `/boot` so that a kernel or initramfs is only partly written.
- Reading a panic message only at the end instead of from the first error.

### Key ideas

- The bootloader loads the kernel (`vmlinuz`) and a matching initramfs into memory.
- The initramfs carries the early drivers and scripts that find and mount the root filesystem.
- A kernel panic or initramfs shell usually means the root device could not be found.
- Rebuild the initramfs after changes to storage, RAID, LVM or encryption settings.
- Keep an older kernel installed and keep `/boot` from filling up.

### Key terms

- **vmlinuz**: the compressed kernel image.
- **initramfs**: the early-boot filesystem loaded with the kernel.
- **Kernel panic**: a fatal kernel error that stops the system.
- **dracut**: the tool that builds initramfs images on RHEL-family systems.
- **dmesg**: shows the kernel ring buffer.

## Lesson 4: systemd targets and boot order

Once the kernel has mounted the root filesystem, systemd takes over and has to start dozens of things in a sensible order: mount the other disks, bring up the network, start the database before the program that needs it. It does this without a fixed script, by following the relationships between units. This lesson explains targets, which are the goals systemd works toward, how order and dependencies are declared, and why one bad mount can send a whole server into emergency mode. You will learn the commands that show what is slow and what failed.

### Units and targets

systemd manages **units**: services, mounts, timers and other things, each described in a file. A **target** is a unit that does no work itself. It groups other units and stands for a state of the system. Reaching a target means everything it needs has started.

The targets you will meet most are these:

| Target | Meaning |
| --- | --- |
| `multi-user.target` | A full text-mode, networked server. The usual default on servers. |
| `graphical.target` | The same, plus a graphical login. |
| `rescue.target` | A single-user system with the basic services, for repair. |
| `emergency.target` | The most minimal shell: no other services or mounts are started. |

The **default target** is the one systemd reaches at boot. You read it with `systemctl get-default` and change it with `systemctl set-default`. You can move a running system to another target with `systemctl isolate`, which stops everything the target does not include. Isolating `rescue.target` on a server is therefore a way to stop all services at once for maintenance, and it will also stop the SSH service on many systems, which cuts off your own connection. Use it from a console, or choose to boot into the rescue target instead and leave the running system alone. The default target is stored as a symbolic link, `/etc/systemd/system/default.target`, which is what `systemctl set-default` changes.

### How order and dependencies are declared

Each unit says what it needs and what must come first. `Requires=` and `Wants=` say that another unit should be started along with this one, and `Requires=` is strict while `Wants=` tolerates failure. `After=` and `Before=` set only the order. The two ideas are separate: a service that `Wants` the network but has no `After=` could start at the same time as the network. systemd reads all of these, then starts as many units as it can in parallel, which is why modern servers boot quickly.

### How a bad mount stops the boot

Every line in `/etc/fstab` becomes a mount unit, as module 20 showed. The units for local filesystems must succeed before systemd reaches `local-fs.target`, which most of the system depends on. If one of them fails, for example because a disk is missing or a UUID has a typo, systemd cannot continue and drops to the emergency shell. That is why a failed data disk can look like a failed server. For a mount that is not essential to boot, the `nofail` option tells systemd to carry on without it.

The setting that controls how long systemd waits is the device timeout, by default about 90 seconds, so a missing disk without `nofail` can also make the boot hang for a minute and a half before it drops to the emergency shell. If you see a boot that pauses with a message like "A start job is running for dev-disk-by-uuid", a mount unit is waiting for a device that is not there, and the answer is in the fstab line, not in the kernel.

`nofail` has a cost. If an application really needs that data and starts anyway, it may run with an empty directory, which can be worse than not starting. Use it for disks the system can live without, and make dependent services require the mount.

### Finding what failed and what was slow

When boot ends in the wrong place, ask systemd. `systemctl --failed` lists units that failed. `systemctl status` and `journalctl -u` give the reason for one of them. `systemctl list-dependencies multi-user.target` shows everything the target pulls in. For speed, `systemd-analyze critical-chain` prints the chain of units that determined how long boot took, with the time at which each started, so you can see which one everything was waiting for. The difference between `blame` and `critical-chain` is worth knowing: `blame` lists units by how long each took, but a slow unit that nothing waited for did not delay boot. The critical chain shows only the path that did. A server that spends a minute waiting for a network share that is not even needed is a typical finding, and the fix is to mark the share `nofail` or to start it later, not to tune the units that look slow.

If you need to see why a unit started when it did, `systemctl list-dependencies --reverse` on a unit shows what pulls it in, which helps when a service you thought was disabled keeps appearing.

### In practice

After a reboot the server is in emergency mode. You log in with the root password and look:

```bash
systemctl --failed
journalctl -b -u srv-data.mount
systemctl status srv-data.mount
```

The first command lists `srv-data.mount` as failed, and the journal says the device with a given UUID does not exist. The cause is a line added to `/etc/fstab` yesterday, with a typo in the UUID. After correcting it, you test before rebooting:

```bash
sudo findmnt --verify
sudo mount -a
systemctl default
```

`findmnt --verify` checks the file's syntax, `mount -a` tries every entry, and `systemctl default` continues to the default target without a reboot. For a slow, but successful, boot you would use `systemd-analyze critical-chain` instead.

### Common mistakes

- Typing `systemctl isolate` to a target on a remote server without checking that SSH will still be running.
- Adding a new `/etc/fstab` line without testing it, then rebooting into emergency mode.
- Using `nofail` on a mount the application really needs, so services start with the data missing.
- Confusing `rescue.target` with `emergency.target`.

### Key ideas

- A target groups units and stands for a state; servers normally boot to `multi-user.target`.
- `After=` and `Before=` set order, while `Requires=` and `Wants=` set needs; systemd starts the rest in parallel.
- A failed required mount stops boot at the emergency shell; `nofail` lets non-essential mounts fail.
- `systemctl --failed`, `journalctl -b` and `systemd-analyze critical-chain` show failures and delays.
- Test fstab changes with `findmnt --verify` and `mount -a` before rebooting.

### Key terms

- **Target**: a systemd unit that groups units into a system state.
- **Default target**: the target reached at boot.
- **Unit**: a thing systemd manages, such as a service or a mount.
- **emergency.target**: the most minimal shell, which starts no other services or mounts.
- **nofail**: an fstab option that lets boot continue if the mount fails.

## Lesson 5: Editing kernel parameters and rescue mode

Sooner or later a server will not boot normally: a bad fstab line, a broken configuration file, a forgotten root password. You do not have to reinstall. Linux offers a set of ways to boot in a reduced state, fix the fault, and boot again. This lesson shows how to change the boot options for a single boot, how rescue and emergency mode differ, how to make repairs from them, and what to do when even the root filesystem cannot be reached. It also explains why these shortcuts make physical access a security matter.

### Kernel parameters

The bootloader passes the kernel a line of text, the **kernel command line**, containing options such as `quiet`, `root=` to name the root device, or `systemd.unit=` to choose a target. Read the current line from `/proc/cmdline`.

To change it for one boot, start the machine and when the GRUB menu appears, highlight the entry and press `e`. You see the entry's commands. Find the line that begins with `linux`, edit the end of it, and boot with Ctrl+X or F10. Nothing is saved, so the next boot returns to normal, which makes this the safe way to try something. To make a parameter permanent, add it to `GRUB_CMDLINE_LINUX` in `/etc/default/grub` and regenerate the configuration as in lesson 2. On Red Hat family systems the boot entries of installed kernels are separate files under `/boot/loader/entries/`, so the supported way to add a parameter to them is `sudo grubby --update-kernel=ALL --args="parameter"`.

### Rescue and emergency mode

Adding `systemd.unit=rescue.target` to the line boots into **rescue mode**, a single-user system with the basic services and the local filesystems mounted. Adding `systemd.unit=emergency.target` boots into **emergency mode**, a minimal shell with almost nothing started: no other filesystems are mounted and no services run except the shell. The older words `single` and `1` also request rescue mode on systemd systems. Use rescue mode when the system is mostly healthy, and emergency mode when even the mounts are in doubt.

Both usually ask for the root password. Some locked-down systems have no root password, so check before you depend on it. In emergency mode the root filesystem is often mounted read-only, but systemd does not remount it specially, so it depends on how you got there. Check with `findmnt /`, and if it shows `ro`, remount it writable with `mount -o remount,rw /` or your edits will fail.

### Typical repairs

The usual jobs are: correct or remove a bad `/etc/fstab` line, run `fsck` on a filesystem that is not mounted, rebuild the initramfs or the GRUB configuration, and reset a forgotten root password. After the repair, `systemctl default` or a reboot continues to normal operation. Do not just comment out a failing mount and move on: find out why it failed, because the disk may be the real problem.

A last resort inside the running machine is `init=/bin/bash` on the kernel line. It starts a shell in place of systemd, with no services at all. The root filesystem is read-only at that point, so you remount it writable before changing anything, and you reboot with a forced restart afterwards because there is no init to shut down cleanly.

### When root cannot be reached: live USB and chroot

If the kernel cannot even mount the root filesystem, boot the server from a **live USB** or an installation image. From there you mount the system's disk under `/mnt`, bind the virtual filesystems the system needs, and run `chroot /mnt`. A **chroot** runs commands with another directory as its root, so you work inside the installed system as if you had booted it, and can run `update-grub`, `update-initramfs` or `passwd`. The bind mounts of `/dev`, `/proc` and `/sys` are what make the tools work, because they need to see the hardware and the kernel's information. If the system uses UEFI, mount the ESP at `/mnt/boot/efi` too, or the bootloader tools cannot write to it. When you have finished, type `exit`, unmount everything and reboot without the USB.

### Why this matters for security

These techniques are powerful, so anyone with console access to a machine may be able to use them. For that reason GRUB can be password protected, and full-disk encryption makes a live USB useless without the passphrase. Treat physical or remote-console access to a server as seriously as administrator access. In practice this means three things. Keep servers in locked rooms or cages, because a person standing at the keyboard can reach all of the shortcuts above. Protect the remote consoles of servers and cloud instances with strong accounts, because they give the same access over the network. And encrypt the disks of any machine that could be stolen, such as a laptop or a server at a branch office, so that a live USB shows only unreadable data. None of these removes the need for the recovery methods; they decide who is allowed to use them.

### In practice

A server shows "You are in emergency mode" after a reboot. You enter the root password and repair a bad fstab entry:

```bash
mount -o remount,rw /
nano /etc/fstab
findmnt --verify
systemctl daemon-reload
systemctl default
```

If the system had not reached emergency mode at all and you needed a live USB, the repair looks like this (the device names are examples):

```bash
sudo mount /dev/sda2 /mnt
sudo mount /dev/sda1 /mnt/boot/efi
for d in dev proc sys; do sudo mount --rbind /$d /mnt/$d; done
sudo chroot /mnt
update-grub
```

Afterwards, write down the cause and the fix in the incident record before you close the ticket.

### Common mistakes

- Editing the kernel line in the GRUB menu and expecting it to be saved.
- Forgetting to check whether the root filesystem is read-only and remount it read-write.
- Bypassing a broken mount with `nofail` or by commenting it out and never fixing the cause.
- Running `fsck` on a mounted filesystem.

### Key ideas

- Press `e` in the GRUB menu to change kernel parameters for one boot; edit `/etc/default/grub` to make them permanent.
- `systemd.unit=rescue.target` and `emergency.target` boot into repair modes.
- In emergency mode, check whether root is read-only with `findmnt /` and remount it writable before editing files.
- A live USB with `chroot` repairs a system whose root cannot be reached.
- Console access is a security matter: protect GRUB and encrypt disks where needed.

### Key terms

- **Kernel parameter**: an option given to the kernel at boot.
- **/proc/cmdline**: the parameters the running kernel was started with.
- **Rescue mode**: a single-user system with the basics running.
- **Emergency mode**: the most minimal shell, with no services or extra mounts started.
- **chroot**: running commands with another directory as the root, used to repair an installed system from a live disk.

## Lesson 6: Secure Boot, shim and signed kernel modules

On most modern servers the firmware will only run boot code it trusts. That protects against malicious code that runs before the operating system and can hide from it, but it has a practical side effect: a driver you compile yourself may refuse to load. This lesson explains what Secure Boot checks, how the chain of trust runs from the firmware to kernel modules, what the Machine Owner Key is for, and how to deal with an unsigned module without simply switching the protection off.

### The problem Secure Boot solves

Code that runs before the operating system starts has complete control, and nothing running later can detect or remove it. An attacker who replaces the bootloader or kernel on disk can have their code run on every boot. **Secure Boot** is a UEFI feature that closes this. The firmware holds a database of trusted keys and refuses to run boot code that is not signed by one of them. A signature is a value calculated from the file and a private key, which anyone can check with the matching public key but nobody can forge without the private one. If the file is changed by even one byte, the check fails. This is what lets the firmware tell the distribution's real GRUB from a modified copy, and why a tampered bootloader is refused at the earliest possible point.

### The chain of trust

Linux distributions cannot get their own key into every machine's firmware, so they use a small first-stage loader called **shim**. Shim is signed by a key that the firmware already trusts, commonly a Microsoft key. Shim in turn checks that GRUB and the kernel are signed by the distribution's key, or by a key the machine's owner added. The chain is firmware, then shim, then GRUB, then the kernel, then the kernel modules. Each stage checks the signature of the next before handing over, so one unsigned link breaks the chain.

### The Machine Owner Key

Sometimes the owner needs to run code the distribution did not sign, such as a driver built locally for a graphics card, a storage controller or a virtualisation product. The **MOK** (Machine Owner Key) list is a set of extra keys that shim trusts. The owner creates a key, signs the module with it, and enrols the public key in the MOK list. Enrolment needs a person at the console on purpose: the `mokutil` command queues the request and asks you to set a one-time password, and at the next boot a blue screen, **MokManager**, asks you to confirm using that password. This prevents malware that has root from enrolling its own key unnoticed.

### Lockdown and unsigned modules

With Secure Boot on, the kernel normally also starts in **lockdown** mode, which blocks actions that could change the running kernel, such as writing to `/dev/mem` or loading unsigned modules. A module without a signature from a trusted key fails to load, and the kernel log says that the key was rejected or that module verification failed. This often catches out drivers built outside the kernel tree, especially ones compiled automatically by DKMS, a system that rebuilds modules each time the kernel is updated. After every kernel update the module must be rebuilt and signed again.

You have two choices when you hit this. You can sign the module with your own key and enrol that key in the MOK list, or you can disable Secure Boot. Do not disable it casually: it removes a protection that your organisation or a compliance rule may require.

### Keeping it current, and its limits

Secure Boot has a revocation list, `dbx`, of signatures for boot code known to be compromised. Updating the firmware and the `shim` and `grub2` packages keeps it current, and an old installation medium can stop booting after such an update. The reverse also happens: a very old firmware may not yet trust a newer signing key, which is one reason to keep firmware up to date. When you plan an upgrade of the bootloader packages on servers with Secure Boot, schedule a reboot you can watch, rather than leaving the first boot with new signed files to chance. If the machine fails to boot afterwards, the firmware's Secure Boot violation message is the clue, and the repair usually begins from a rescue medium that is itself current. Secure Boot also has limits. It protects what boots. It does not encrypt the disk, and it does not stop an attacker who already has root on the running system. Treat it as one layer next to disk encryption, patching and access control.

### In practice

A new driver will not load on a server with Secure Boot enabled. You start by checking the state:

```bash
mokutil --sb-state
cat /sys/kernel/security/lockdown
sudo dmesg | grep -i -E 'module verification|key was rejected|lockdown'
```

`mokutil --sb-state` says whether Secure Boot is on, and the lockdown file shows the active mode. The `dmesg` search finds the refusal. To see who signed a module you can run `modinfo -F signer vboxdrv`, and `mokutil --list-enrolled` lists the keys already trusted. If you sign with your own key, you queue it for enrolment:

```bash
sudo mokutil --import /root/module-signing.der
sudo reboot
```

You then confirm at the console during the next boot, and afterwards `mokutil --test-key /root/module-signing.der` reports whether the key is enrolled. Plan this before the day you need it, because enrolment needs console access: a virtual console, an iLO or iDRAC remote console, or a cloud serial console. The private signing key should be kept on a separate, protected system, not on the server it protects.

### Common mistakes

- Disabling Secure Boot to make one driver load, without considering the security or compliance cost.
- Starting a MOK enrolment on a remote server with no console access, so the request waits at an unreachable screen.
- Losing the private signing key, or leaving it on the server it protects. Keep it on a separate, protected system.
- Forgetting that a kernel update means the DKMS module must be rebuilt and signed again.
- Assuming a "key was rejected" error is a broken module when it is a missing signature.
- Treating Secure Boot as full protection against attackers who already have root.

### Key ideas

- Secure Boot makes the firmware run only boot code signed by a trusted key.
- Trust passes from firmware to shim to GRUB to the kernel to its modules.
- The MOK list holds extra keys the owner enrols at the console to trust their own signed modules.
- Lockdown mode blocks unsigned modules, so locally built drivers need signing.
- Secure Boot protects boot integrity only; combine it with encryption, patching and access control.

### Key terms

- **Secure Boot**: a UEFI feature that only runs signed boot code.
- **shim**: a small signed first-stage bootloader that carries the distribution's trust.
- **MOK (Machine Owner Key)**: an extra key the owner enrols so shim trusts their own signed code.
- **Lockdown**: a kernel mode that blocks actions able to change the running kernel.
- **Signed module**: a kernel module with a signature that the kernel can verify.
- **dbx**: the firmware's list of revoked signatures and hashes.
