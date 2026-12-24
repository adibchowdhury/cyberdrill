# Module 26: Kernel Crash and Boot Debugging

A server that hangs or reboots after a kernel update is a high-pressure ticket, and the vendor will want evidence, not a description. This module teaches you to read what the kernel prints when it fails, capture a memory image of a crash with kdump, rebuild a broken initramfs, reach a shell on a machine with no screen, and change kernel parameters without locking yourself out. It builds on Module 24, where you followed a boot from firmware to login, and on Module 17, where you read logs with `journalctl`.

## Lesson 1: Reading a kernel panic, oops and soft lockup

The kernel is the one program that every other program depends on. When ordinary programs fail, the kernel cleans up and carries on. When the kernel itself fails, there is nothing underneath to catch it, so it prints a report and, depending on how bad the fault is, either limps on or stops. After this lesson you will be able to tell those cases apart, find the report after a reboot, and pick out the lines a vendor or a colleague needs.

### Three kinds of kernel failure

Picture a server called `app01` that froze at 02:14 and was power-cycled by the night operator. The ticket says only "app01 crashed". Before you can say anything useful, you need to know which kind of failure it was, because each points at a different cause.

A **kernel oops** is the kernel noticing a fault in its own code, such as following a pointer that leads nowhere. The kernel kills the task that triggered the fault and often keeps running. That sounds reassuring, but the kernel's own data may now be damaged, so an oops means the machine can no longer be trusted. The kernel marks itself **tainted**, a flag we return to below.

A **kernel panic** is the kernel deciding it cannot safely continue. It prints a line beginning `Kernel panic - not syncing:` followed by the reason, and stops. A panic can follow an oops, or happen on its own. A common one at boot is `VFS: Unable to mount root fs on unknown-block(0,0)`. It means the kernel could not find or read the disk that holds the root filesystem, which usually points at a missing driver or a wrong `root=` setting rather than at failing hardware.

A **soft lockup** is different again. Here the kernel is still running, but one CPU has been stuck inside kernel code for too long without letting other tasks run. A watchdog inside the kernel notices and logs something like `BUG: soft lockup - CPU#2 stuck for 22s! [kworker/2:1:1234]`. Its close relative, the **hung task** report, reads `INFO: task mysqld:2210 blocked for more than 120 seconds`. That one means a program has been waiting for the kernel to finish something, usually a read or write to storage that is not answering. When you see hung tasks on many programs at once, suspect the disk, the storage network or a virtual machine host before you suspect the programs.

### How to read the report

A kernel report looks like a wall of text, but you only need a few parts, and you read it from the top. The first lines say what happened: the oops or panic message, and often a code. The `Comm:` field names the process that was running when the fault hit, and `RIP:` (or `PC:` on ARM) shows the instruction that failed, written as a function name and an offset such as `ext4_find_entry+0x1a/0x90`.

Then comes the `Call Trace:`, a list of the kernel functions that were active, with the most recent call at the top. Read it as a story told backwards: the first entry is where the fault happened, and each line below it is the function that called the one above. If a loadable driver was involved, its name appears in square brackets after the function, for example `nvidia_modeset` or `e1000e`. A module named in the first few lines of the trace is your leading suspect.

The report also lists the kernel version and a line starting `Tainted:`. Together with the hardware name, these are the first things a vendor asks for, so copy them into the ticket.

The reason people so often photograph the screen and send it to a vendor is that a panic usually scrolls past in a second. The top of the report, which is the part that matters, is often the part that scrolled off. This is why the rest of the module teaches you to capture the evidence properly instead.

### Taint: why vendors ask about it

`/proc/sys/kernel/tainted` holds a number that is a bit mask, meaning each bit stands for one reason. A value of `0` means a clean kernel. A non-zero value says, for example, that a proprietary driver, a module built outside the kernel's own source tree, or a module that was forced to load is present, or that an oops has already happened. A vendor will often decline to investigate a tainted kernel until the cause is removed, since they cannot be sure the fault is in their code. The kernel documentation lists the meaning of each bit, and `cat /proc/sys/kernel/tainted` is enough to show whether there is something to explain.

### What the kernel does next

Two settings decide how the kernel reacts. `kernel.panic` is the number of seconds to wait after a panic before rebooting automatically, and the default `0` means wait forever. A remote server stuck at a panic screen is a server nobody can reach, so most production machines set a delay such as 30. `kernel.panic_on_oops` set to `1` turns every oops into a panic. That is the setting you want when you are capturing crash dumps, which the next lesson covers, because a dump is taken at a panic and an oops that is merely survived would produce nothing to analyse.

### Finding the report after a reboot

After a reboot, the report lives in the journal of the previous boot, not the current one. That is only true if the journal is persistent, which Module 17 explained: without a `/var/log/journal` directory, the journal is kept in memory and a reboot erases it, and with it your evidence. The same applies to the ring buffer that `dmesg` reads: it is a fixed-size area of memory, so on a busy machine old messages are pushed out, and after a reboot it holds only the new boot. When you are called to a server that has already restarted, your first act should be to preserve what exists. Copy the previous boot's kernel messages into a file with `journalctl -k -b -1 > /tmp/app01-prev-boot.txt` before anyone reboots it again, because a second reboot moves that boot one step further back. Note the time of the crash too, taken from the monitoring system or the person who reported it, so you can find the right moment in a long log.

### In practice

You arrive on `app01` after the reboot. First, read the kernel messages from the previous boot, and filter to errors:

```bash
journalctl -k -b -1 | tail -n 80
journalctl -k -b -1 -p err
```

`-k` limits output to kernel messages, `-b -1` means "the boot before this one" and `-p err` keeps only error priority and worse. If this prints nothing or says there is no such boot, the journal is not persistent, so fix that (`sudo mkdir -p /var/log/journal`) so that next time the evidence survives.

On a machine that has not rebooted, search the live kernel ring buffer, which `dmesg` prints:

```bash
sudo dmesg --level=err,crit,alert,emerg
sudo dmesg | grep -iE 'oops|panic|lockup|blocked for more than'
```

Record the taint value and the kernel version for the ticket:

```bash
cat /proc/sys/kernel/tainted
uname -r
```

Finally, make the machine recover by itself next time and make oopses count as panics. These commands change the running kernel only; put the lines `kernel.panic = 30` and `kernel.panic_on_oops = 1` in a file under `/etc/sysctl.d/` to keep them across reboots:

```bash
sudo sysctl -w kernel.panic=30
sudo sysctl -w kernel.panic_on_oops=1
```

### Common mistakes

- Reading only the last line on the screen. The cause is above the trace, not below it.
- Looking at the current boot after the machine rebooted, when the evidence is in the previous boot's journal, or gone because the journal is not persistent.
- Treating an oops as harmless because the machine kept running.
- Sending the vendor a photograph of part of the screen instead of a console log or a crash dump.

### Key ideas

- An oops is a survivable kernel fault that leaves the system untrustworthy; a panic is a fatal one; a soft lockup is a CPU stuck in kernel code; a hung task is a program waiting too long on the kernel.
- Read the report from the top: message, `Comm:`, `RIP:`, then the `Call Trace:` newest first, with module names in square brackets.
- A non-zero value in `/proc/sys/kernel/tainted` can make a vendor decline support.
- `kernel.panic` sets the automatic reboot delay and `kernel.panic_on_oops` turns oopses into panics.
- Earlier boots are read with `journalctl -k -b -1`, and only if the journal is persistent.

### Key terms

- **Oops**: a kernel fault that the kernel survives, possibly in a damaged state.
- **Panic**: a fatal kernel error that stops the system.
- **Soft lockup**: a CPU that stays in kernel code too long without letting other tasks run.
- **Hung task**: a program blocked in the kernel for longer than the watchdog allows.
- **Call trace**: the list of kernel functions active when the error occurred.
- **Taint**: a flag recording that the kernel is in a state vendors may not support.

## Lesson 2: Configuring kdump and crash basics

A report on the screen tells you what the kernel was doing at the moment of failure. A vendor often wants more: the whole contents of memory, so they can inspect every data structure. Memory is wiped when the machine restarts, so something has to save it while the dead kernel is still in RAM. That is the job of kdump. After this lesson you will be able to set it up, prove it works, and open the result.

### The problem kdump solves

A crashed kernel cannot be trusted to save its own memory, because the code that writes to disk is part of the thing that just broke. kdump gets around this with a trick: it keeps a second, tiny kernel waiting in a reserved slice of memory. When the main kernel panics, the system jumps straight into that second kernel, called the **capture kernel**, without going through the firmware or a normal boot. The mechanism that does this jump is called **kexec**. Because the capture kernel starts from clean, untouched memory, it can safely read the memory of the dead kernel and write it to a file called a **vmcore**. When it has finished writing, it reboots the machine into a normal boot.

So a working kdump gives you, after every panic, an automatic reboot and a file on disk that holds a snapshot of the crash.

### Reserving memory for the capture kernel

The capture kernel needs memory that the main kernel promises never to touch. You set this aside at boot with the kernel parameter `crashkernel=`, for example `crashkernel=256M`. It reserves that amount of RAM for the capture kernel and nothing else uses it, so the reservation is a real cost on a small server. The reservation is made when the kernel starts, so changing the parameter has no effect until you reboot. This is the most common reason kdump silently does nothing: someone installed the package, never rebooted, and no memory was ever reserved.

How much to reserve depends on the machine. Servers with a lot of RAM, many disks or many network cards need more, because the capture kernel has to start drivers too. If the reservation is too small, the capture kernel fails to start, and you get a plain reboot with no dump. Distributions publish guidance for sizes. On RHEL 9 and later, `crashkernel=auto` is no longer supported: the installer sets a default value, `kdumpctl reset-crashkernel --kernel=ALL` restores it, and `kdumpctl estimate` suggests a size for the machine. You should still confirm by testing.

### Setting it up on each family

On RHEL-family systems (RHEL, Rocky, AlmaLinux), install `kexec-tools`, add the memory reservation, enable the `kdump` service and reboot. Settings live in `/etc/kdump.conf`, where the line `path /var/crash` says where dumps are written. The tool that actually writes the file, `makedumpfile`, can skip pages that are not useful for debugging, such as empty or cached pages, and can compress the rest, which makes dumps far smaller than the amount of RAM. `kdumpctl status` tells you whether kdump is ready.

On Ubuntu, install `linux-crashdump`, which pulls in `kdump-tools`. Dumps go under `/var/crash/`, settings are in `/etc/default/kdump-tools`, and `kdump-config show` prints the current state.

On both, the dump directory needs room. In the worst case a dump can be as large as the machine's RAM, so a server with 64 GB of memory and a nearly full `/var` will crash and produce nothing. Check free space before you rely on it. If you send dumps to a network location instead, remember that the capture kernel has to bring up that network by itself, which is one more thing that can go wrong.

### Testing it, and reading a dump

A crash dump setup that has never been tested is a hope, not a tool. You can force a panic on purpose using the **sysrq** interface, a debugging channel into the kernel. Writing `c` to `/proc/sysrq-trigger` crashes the kernel immediately, and the kernel documentation says that file accepts commands from an administrator whatever `/proc/sys/kernel/sysrq` is set to. Do this only on a test machine or in an approved maintenance window, because it is exactly as destructive as it sounds. If it works, the machine reboots by itself and a new directory containing a `vmcore` appears under `/var/crash/`.

To read the vmcore you use the **crash** utility, which needs two things: the vmcore, and the kernel's debugging symbols, a file named `vmlinux` that maps raw memory addresses to function and variable names. The symbols must match the exact kernel that crashed, down to the build, or crash refuses to open the file. On RHEL-family systems they come from the `kernel-debuginfo` package; on Ubuntu from the `-dbgsym` package. Inside crash, a few commands cover most first looks: `log` prints the kernel messages up to the crash, `bt` prints the backtrace of the task that failed, `ps` lists processes and `mod` lists loaded modules.

A dump holds everything that was in memory when the machine crashed, including passwords, keys and customer data. Before you send one to a vendor, find out what policy applies to it.

### In practice

Set up kdump on a RHEL-family server named `app01`. The `grubby` tool edits the boot entries for every installed kernel:

```bash
sudo dnf install kexec-tools
sudo grubby --update-kernel=ALL --args="crashkernel=256M"
sudo systemctl enable kdump
sudo reboot
# after the reboot
cat /proc/cmdline
kdumpctl status
```

`cat /proc/cmdline` should now show `crashkernel=256M`, and `kdumpctl status` should say kdump is operational. On Ubuntu the equivalent is:

```bash
sudo apt install linux-crashdump
sudo reboot
kdump-config show
```

Prove it on a test server. This command crashes the machine on the spot:

```bash
echo c | sudo tee /proc/sysrq-trigger
```

After the reboot, look under `/var/crash/` for a new directory containing `vmcore`. Open it, with the debug symbols installed for the same kernel (the path shown is where the RHEL-family `kernel-debuginfo` package puts `vmlinux`; Ubuntu's `-dbgsym` package installs it elsewhere):

```bash
sudo crash /usr/lib/debug/lib/modules/$(uname -r)/vmlinux /var/crash/<dir>/vmcore
crash> log
crash> bt
crash> quit
```

On the test crash, `bt` should show a call trace that includes `sysrq_handle_crash`. That is how you know you are looking at your own deliberate crash.

### Common mistakes

- Installing kdump but never rebooting, so no memory is reserved.
- Reserving too little memory on a server with a lot of RAM or many devices.
- Pointing the dump at a small or network location that is not available inside the capture kernel.
- Having no debug symbols that match the exact kernel, so crash refuses the vmcore.
- Never testing it, and finding out at the real crash that it does not work.
- Sending a customer's vmcore to a vendor without checking what data it contains.

### Key ideas

- kdump keeps a capture kernel in reserved memory; at a panic, kexec jumps into it and it writes the old kernel's memory to a vmcore, then reboots.
- `crashkernel=` reserves the memory and only takes effect after a reboot.
- RHEL-family uses `kexec-tools`, `/etc/kdump.conf` and `kdumpctl`; Ubuntu uses `linux-crashdump`, `/etc/default/kdump-tools` and `kdump-config`.
- The dump directory needs free space of up to the size of RAM.
- The crash utility needs matching debug symbols; test the whole chain with a deliberate sysrq crash on a test machine.

### Key terms

- **kdump**: the mechanism that saves a memory image when the kernel crashes.
- **kexec**: starts another kernel directly, without going through the firmware.
- **Capture kernel**: the small second kernel that writes the dump.
- **crashkernel**: the kernel parameter that reserves memory for the capture kernel.
- **vmcore**: the saved memory image of the crashed kernel.
- **crash**: the utility that analyses a vmcore.

## Lesson 3: Rebuilding the initramfs and fixing missing-driver boots

Some of the most alarming boot failures come down to one missing file. The server has a healthy disk and a healthy kernel, but the kernel cannot see the disk. This lesson explains why that happens, how to recognise it, and how to repair it, including from rescue media when nothing boots at all.

### The chicken-and-egg problem

To run the system, the kernel must read the root filesystem. To read the root filesystem, it needs the driver for the disk controller, and if the disk sits on RAID, LVM or encryption, it needs those drivers too. But the drivers are files, and files live on the root filesystem, which the kernel cannot read yet.

Linux solves this with the **initramfs**, short for initial RAM filesystem. It is a small compressed archive, loaded into memory by the bootloader alongside the kernel. The kernel unpacks it into memory and runs the scripts inside, which load the needed drivers, find and unlock the real root device and mount it. Only then does boot move on to the real system. This is the stage between "GRUB loaded the kernel" and "systemd started" in the boot chain from Module 24.

Each installed kernel has its own initramfs in `/boot`: for example `/boot/initramfs-5.14.0-427.el9.x86_64.img` on RHEL-family systems and `/boot/initrd.img-6.8.0-45-generic` on Ubuntu. They differ because modules are built for one specific kernel version.

### How it breaks

The initramfs is generated by a tool, not edited by hand. RHEL-family systems use **dracut**, and Debian and Ubuntu use **initramfs-tools**. Both look at the machine, decide which modules and scripts the root device needs, and write the archive. It is rebuilt automatically whenever you install a kernel, so a bad one usually comes from something going wrong in that moment: an update interrupted by a power cut, a `/boot` partition with no free space that produced a truncated file, or a change in storage that happened after the image was built. The last case is classic after moving a virtual machine to another host. An image built for one virtual disk controller does not contain the driver for another.

The symptom is a boot that stops early and drops you into a small **emergency shell** that the initramfs provides. The messages depend on the tool. On dracut systems you see lines such as `Warning: /dev/mapper/vg0-root does not exist` and `Cannot find root device`. On initramfs-tools systems you see `ALERT! /dev/sda2 does not exist. Dropping to a shell!`. Or the kernel panics with `Unable to mount root fs`. All three say the same thing: the root device did not appear.

### Inspecting and rebuilding

You can look inside an image without unpacking it. `lsinitrd` does this on RHEL-family systems and `lsinitramfs` on Ubuntu. Searching the listing for the driver you expect, such as `virtio_blk` for a virtual disk, `nvme`, `megaraid_sas` for many RAID controllers, or `dm-mod` for LVM, tells you at once whether the image can reach the disk.

Rebuilding is a single command, but be careful with two details. Name the kernel version explicitly. The broken image usually belongs to the newly installed kernel, not the one you are running, and a command that defaults to the running kernel rebuilds the wrong file. And `--force` overwrites the existing image, so keep a copy of an image that might still be good.

A very useful quick workaround costs nothing: at the GRUB menu, choose an older kernel from the advanced options. Older kernels keep their own initramfs files, so one of them will often boot and give you a working system from which to repair the broken one. This is the reason not to delete old kernels in a hurry. A good habit is to keep at least two kernels installed on every server, and to confirm after each kernel update, before you reboot, that the new image exists in `/boot` and has a sensible size. An image that is a few kilobytes when its neighbours are tens of megabytes is the sign of a truncated file, and it is far cheaper to notice that before the reboot than during an outage.

When no kernel will boot, start from rescue media (an installer image or a live system). You mount the installed system under `/mnt`, mount its `/boot`, make the running system's device, process and system views available inside it with bind mounts, and use `chroot` to run a shell that treats `/mnt` as the root directory. Inside the chroot you run the same rebuild commands as on a live system, as if you were logged in to the broken machine.

### In practice

Suppose `app01` was moved to a new virtual machine host and now stops at `Cannot find root device`. Boot an older kernel from GRUB if one exists, then check space and see which images exist:

```bash
df -h /boot
ls -l /boot | grep -E 'initramfs|initrd'
```

If `/boot` is full, free space first or the rebuild will produce another truncated file. On a RHEL-family system, rebuild for the kernel you name, and add the virtual disk drivers explicitly if the image lacks them:

```bash
sudo dracut --force /boot/initramfs-$(uname -r).img $(uname -r)
sudo dracut --force --add-drivers "virtio_blk virtio_scsi" /boot/initramfs-$(uname -r).img $(uname -r)
sudo lsinitrd /boot/initramfs-$(uname -r).img | grep -i virtio
```

The first argument after `--force` is the file to write and the second is the kernel version it is built for. The last command confirms the drivers are now inside. On Ubuntu, list the extra module in the configuration file and rebuild:

```bash
echo virtio_blk | sudo tee -a /etc/initramfs-tools/modules
sudo update-initramfs -u -k $(uname -r)
lsinitramfs /boot/initrd.img-$(uname -r) | grep -i virtio
```

`-u` updates an existing image and `-k` names the kernel. If nothing boots, repair from rescue media. Check device names with `lsblk` first, because they vary:

```bash
sudo mount /dev/mapper/vg0-root /mnt
sudo mount /dev/sda1 /mnt/boot
for d in dev proc sys; do sudo mount --bind /$d /mnt/$d; done
sudo chroot /mnt
# inside the chroot, rebuild as above, then:
exit
```

If the root logical volume is not visible yet, activate it from rescue media first (Module 21).

### Common mistakes

- Rebuilding for the running kernel when the broken image belongs to the new one. Always give the version.
- Using `--force` without keeping a copy of an image that may have been fine.
- Rebuilding on a full `/boot`, which produces another truncated file.
- Skipping the bind mounts for `/dev`, `/proc` and `/sys` before `chroot`, so tools fail in confusing ways.
- Removing old kernels so no fallback boots.

### Key ideas

- The initramfs is an in-memory filesystem that holds the drivers and scripts the kernel needs to find and mount the real root filesystem.
- Each kernel has its own image; dracut builds them on RHEL-family systems and initramfs-tools on Debian and Ubuntu.
- A missing driver, an interrupted update or a full `/boot` leaves an image that cannot find the root device and ends in an emergency shell or a panic.
- `lsinitrd` and `lsinitramfs` list an image's contents so you can check for a driver.
- Boot an older kernel or rescue media, use `chroot`, and rebuild naming the kernel version.

### Key terms

- **initramfs**: the in-memory filesystem used early in boot to reach the real root.
- **dracut**: the initramfs builder on RHEL-family systems.
- **initramfs-tools**: the initramfs builder on Debian and Ubuntu.
- **Emergency shell**: a minimal shell the initramfs offers when it cannot continue.
- **chroot**: runs a shell with a mounted system treated as the root.
- **Bind mount**: makes an existing directory also appear at a second location.

## Lesson 4: Serial console and emergency targets

Everything so far assumed you could see the machine. A server in a data centre has no screen you can walk to, and a failed boot often happens before the network is up, so SSH is no help either. This lesson covers the two answers: a serial console, which sends boot messages and a login to a text channel you can reach remotely, and systemd's recovery targets, which give you a shell when normal startup fails.

### Seeing a headless machine boot

A **serial console** is a plain text connection. Originally it was a physical serial cable. Today it is usually emulated: a virtual machine host offers a virtual serial port, and server management controllers (a **BMC**, with a feature called serial-over-LAN) carry it over the network. Because it works from firmware onward, it is a form of **out-of-band management**: a path to the machine that does not depend on the machine's operating system or network settings being healthy.

To use it, tell the kernel to print its messages there with the parameter `console=ttyS0,115200n8`, which means the first serial port, 115200 bits per second, no parity, 8 data bits. You can name several consoles, for example `console=tty0 console=ttyS0,115200n8`. Kernel messages go to all of them, and the last one listed is where `/dev/console` points, which is where early boot prompts appear. The speed must match on both ends, otherwise you see garbage.

The kernel parameter does not cover GRUB's own menu. To make GRUB use the serial port too, set `GRUB_TERMINAL="console serial"` and `GRUB_SERIAL_COMMAND="serial --speed=115200 --unit=0 --word=8 --parity=no --stop=1"` in `/etc/default/grub`, then regenerate the configuration. Once the system is up, you also need a login prompt on the port. That is the job of `serial-getty@ttyS0.service`, which systemd normally starts by itself when it sees the console parameter.

### Why a console and not just SSH

SSH needs the network, the SSH service and a working login, and every one of those starts late in boot. A fault in the initramfs, the root filesystem or `/etc/fstab` happens before any of them exists, so from the outside the server just looks dead: it does not answer pings and nothing tells you why. The serial console fills exactly that gap. You attach to it, power-cycle the machine from the management controller if needed, and watch the messages scroll by, so you see the real error instead of guessing. It is also a recording you can keep, which makes it the right way to give a vendor the full output of a failed boot, including the top of a panic report that would scroll off a normal screen. Many cloud and virtual platforms offer a serial console for the same reason, usually under the name of a console or boot diagnostics. If you manage servers that nobody can walk up to, setting this up while the machine is healthy is one of the most valuable ten minutes you can spend.

### Recovery targets

From Module 24 you know that systemd boots to a **target**. Two special targets exist for recovery. **rescue.target** starts the basic system and mounts the local filesystems, then gives you a single-user root shell with no networking services. **emergency.target** is even smaller: it starts no other services or mounts, only a shell, and the root filesystem may be read-only or read-write depending on how you arrived there. Choose emergency when something as basic as a filesystem mount is broken and rescue itself will not start. Both ask for the root password, unless the root account is locked, in which case you cannot get in.

You reach them by adding `systemd.unit=rescue.target` or `systemd.unit=emergency.target` to the kernel line at the GRUB menu, or on a running machine with `systemctl rescue` and `systemctl emergency`. systemd also chooses emergency mode itself. If a filesystem listed in `/etc/fstab` cannot be mounted, boot stops there and you land in an emergency shell. The fix is usually correcting the broken line, or adding the `nofail` option for a disk that is allowed to be missing.

Two lower-level tools exist for earlier failures. `systemd.debug_shell` starts a root shell on virtual terminal 9 early in boot, which helps when boot hangs but the system is partly up. It needs no password, so it is a security hole: remove it as soon as you are done. On dracut systems, `rd.break` stops boot inside the initramfs, before control moves to the real root filesystem. Nothing is mounted for writing at that point, so you remount the real root, mounted at `/sysroot`, with `mount -o remount,rw /sysroot` and then run `chroot /sysroot`. This is the standard way to reset a lost root password.

### In practice

Enable a serial console on a RHEL-family server so that every kernel update keeps it, and confirm the entry:

```bash
sudo grubby --update-kernel=ALL --args="console=tty0 console=ttyS0,115200n8"
sudo grubby --info=DEFAULT
```

On Ubuntu, edit `/etc/default/grub` and regenerate:

```bash
sudo nano /etc/default/grub
# GRUB_CMDLINE_LINUX="console=tty0 console=ttyS0,115200n8"
sudo update-grub
```

Check that a login prompt will run on the port:

```bash
sudo systemctl enable --now serial-getty@ttyS0.service
```

Now the real case: `app01` boots into emergency mode after someone added a disk to `/etc/fstab` that is no longer attached. At the prompt, find out why systemd stopped:

```bash
journalctl -xb -p err
systemctl --failed
findmnt --verify
```

`findmnt --verify` checks `/etc/fstab` for mistakes. In emergency mode the root filesystem is often read-only, so check with `findmnt /` and remount it if it shows `ro` before you edit, then continue booting:

```bash
mount -o remount,rw /
vi /etc/fstab
systemctl daemon-reload
systemctl default
```

`systemctl daemon-reload` makes systemd re-read the changed file, and `systemctl default` carries on to the normal target.

### Common mistakes

- Editing the kernel line on the GRUB screen and forgetting the change is lost at the next boot. It is a test, not a fix.
- Not remounting read-write before editing `/etc/fstab`, then wondering why the save fails.
- Getting the serial speed wrong, so the console shows garbage.
- Leaving `systemd.debug_shell` or `rd.break` in the kernel line afterwards.
- Locking the root account on a server with no other route into emergency mode. Know your recovery path before you need it.

### Key ideas

- A serial console, often over a BMC or a virtual machine's serial port, shows boot output and gives a login on a machine with no screen; it works even when the network is down.
- `console=ttyS0,115200n8` sends kernel messages there; GRUB needs its own serial settings.
- rescue.target gives a single-user shell with local filesystems; emergency.target starts only a shell, and root may be read-only.
- A failed `/etc/fstab` mount drops systemd into emergency mode; fix the line or add `nofail`.
- `systemd.debug_shell` and `rd.break` are temporary diagnostic tools to remove afterwards.

### Key terms

- **Serial console**: a text console over a serial port or serial-over-LAN.
- **BMC**: a management controller on the server board that works independently of the operating system.
- **Out-of-band management**: a separate management path that works when the OS does not.
- **rescue.target**: single-user mode with local filesystems mounted.
- **emergency.target**: the minimal target: a shell with no other services or mounts, and root possibly read-only.
- **Debug shell**: an unauthenticated root shell on tty9 for diagnosing boot.

## Lesson 5: Kernel parameters and /proc/cmdline

You have now met several kernel parameters: `crashkernel=`, `console=`, `systemd.unit=` and more. This lesson steps back to explain what they are, where they are stored, how to change them for one boot or permanently, and how to check that a change really took effect. It also shows you how to work around a faulty driver, which is often the fastest way to get a failing server back.

### What a kernel parameter is

A **kernel parameter** is an option passed to the kernel on its command line when the bootloader starts it. It is a single line of space-separated words. Some words are flags that switch something on, such as `quiet` or `nomodeset`. Others are `name=value` pairs, such as `root=/dev/mapper/vg0-root` or `crashkernel=256M`. Not every word is for the kernel itself. Some belong to systemd (`systemd.unit=`) or to dracut (`rd.break`), and the kernel passes along words it does not recognise to user space.

The one reliable record of what the running kernel was started with is the file `/proc/cmdline`. Configuration files only show what you intended. `/proc/cmdline` shows what happened. After any change and reboot, check it, because a change that did not apply is otherwise invisible.

### Changing them once, and for good

There are two different jobs here, and mixing them up causes outages.

For a **one-time change**, which is the safe way to test, wait at the GRUB menu, press `e` to edit the selected entry, change the line that begins with `linux`, and boot with Ctrl+X or F10. Nothing is saved, so if it fails you reboot and are back where you were. Use this first, whenever you are unsure. It also shows you the exact syntax the entry already uses, such as how `root=` is written, which you can copy when you make the change permanent.

For a **permanent change**, use the tool your distribution expects. On Debian and Ubuntu, edit `GRUB_CMDLINE_LINUX` in `/etc/default/grub`, which applies to every entry, or `GRUB_CMDLINE_LINUX_DEFAULT`, which applies to normal entries but not recovery ones, then run `sudo update-grub`. On RHEL-family systems, use `grubby`, which edits boot entries directly: `--update-kernel=ALL --args="..."` adds words and `--remove-args="..."` removes them. You can also edit `GRUB_CMDLINE_LINUX` in `/etc/default/grub` and run `grub2-mkconfig -o /boot/grub2/grub.cfg`. Never edit `grub.cfg` itself, because it is generated, and the next kernel update will overwrite your work.

### Parameters worth knowing

You do not need to memorise hundreds. These are the ones that rescue servers:

| Parameter | Effect | When to use it |
| --- | --- | --- |
| `nomodeset` | Skips video drivers that set the display mode | Black or garbled screen after boot |
| `systemd.unit=rescue.target` or `emergency.target` | Boots to a recovery target | Normal boot fails |
| `rd.break` | Stops inside the initramfs | Reset a root password, inspect early boot |
| `systemd.debug_shell` | Root shell on tty9 | Boot hangs |
| `panic=30` | Reboot 30 seconds after a panic | Unattended servers |
| `crashkernel=256M` | Reserve memory for kdump | Crash dumps |
| `module_blacklist=name` | Do not load that module | A faulty driver crashes boot |
| `rd.driver.blacklist=name` | The same, inside the initramfs | Same, on dracut systems |

A parameter can also go wrong in ways that are hard to see, because the kernel ignores words it does not know instead of complaining. If you misspell `crashkernel` as `crashkernal`, boot succeeds and kdump quietly never works. This is another reason to read `/proc/cmdline` after the reboot and compare it word for word with what you meant to set. Write down the parameter line before you change it, so that you can restore it by hand from the GRUB menu if the new one fails.

Blacklisting deserves an example. Suppose a new kernel panics every time a certain network driver loads. Booting once with `module_blacklist=<driver>` lets the system start without it, so you can log in and investigate or roll back the update.

To see more of what boot is doing, remove `quiet` (and `rhgb` on RHEL, the graphical boot screen) and optionally add `systemd.log_level=debug`.

Many settings can also be changed on a running system with `sysctl`, which writes to `/proc/sys`. Use boot parameters only for things that must be set before user space exists. Everything else is easier and safer to change live.

There is one more habit that separates careful administrators from lucky ones. Before you make a permanent change on a remote server, make sure there is a way back that does not depend on that server booting: an older kernel entry that stays in the GRUB menu, a serial console or out-of-band access from the previous lesson, and ideally a snapshot if the machine is virtual. A kernel parameter change takes effect only at a reboot, so a mistake does not show up while you are still logged in and can fix it. It shows up at the next maintenance window or power cut, when you are least ready. Reboot soon after the change, while you are watching, rather than leaving it as a time bomb for someone else.

### In practice

Start by reading what you have:

```bash
cat /proc/cmdline
uname -r
```

On a RHEL-family server, add `panic=30` and remove the graphical boot words so you can see messages, then check the boot entries:

```bash
sudo grubby --update-kernel=ALL --args="panic=30"
sudo grubby --update-kernel=ALL --remove-args="rhgb quiet"
sudo grubby --info=ALL | grep -E 'kernel|args'
```

On Ubuntu, empty the default parameter list, regenerate, and check the result:

```bash
sudo sed -i 's/^GRUB_CMDLINE_LINUX_DEFAULT=.*/GRUB_CMDLINE_LINUX_DEFAULT=""/' /etc/default/grub
sudo update-grub
grep -c linux /boot/grub/grub.cfg
```

Reboot and confirm the change took effect:

```bash
cat /proc/cmdline
```

For the meaning of any parameter, the references are the kernel's `kernel-parameters` documentation, `man kernel-command-line` and `man dracut.cmdline`.

### Common mistakes

- Editing `/boot/grub/grub.cfg` or `/boot/grub2/grub.cfg` by hand, then losing the change at the next kernel update.
- Editing `/etc/default/grub` and forgetting to regenerate the configuration.
- A typo in a permanent parameter such as `root=` that makes every boot fail. Test with a one-time edit and keep an older kernel entry.
- Checking a config file instead of `/proc/cmdline`, so a change that did not apply goes unnoticed.
- Pasting parameters from a forum without understanding them, for example `init=/bin/bash`.

### Key ideas

- Kernel parameters are the words on the command line passed to the kernel at boot; some are for systemd or dracut.
- `/proc/cmdline` is the truth about the running kernel.
- Test with a one-time edit at the GRUB menu; make permanent changes with `/etc/default/grub` and `update-grub` on Ubuntu, or `grubby` on RHEL-family, never by editing `grub.cfg`.
- `nomodeset`, `systemd.unit=`, `rd.break`, `panic=`, `crashkernel=` and module blacklisting solve most boot trouble.
- Prefer `sysctl` for anything that can change after boot.

### Key terms

- **Kernel parameter**: an option passed to the kernel at boot.
- **/proc/cmdline**: the file that shows the parameters of the running kernel.
- **grubby**: the RHEL-family tool that edits boot entries.
- **GRUB_CMDLINE_LINUX**: the setting in `/etc/default/grub` that holds the extra kernel parameters.
- **One-time edit**: a change typed at the GRUB menu that is not saved.
- **Blacklisting**: telling the system not to load a particular kernel module.
