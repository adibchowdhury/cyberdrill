# Module 26: Kernel Crash and Boot Debugging

A server that hangs or reboots after a kernel update is a high-pressure ticket, and the vendor will want evidence. This module teaches you to read kernel panics and oopses, capture a crash dump with kdump, rebuild a broken initramfs, reach a shell through a serial console or emergency target, and change kernel parameters safely.

## Lesson 1: Reading a kernel panic, oops and soft lockup

When the kernel itself misbehaves, it prints a report. Learning to read the first few lines tells you whether you have a bad driver, bad hardware or a missing root filesystem.

### Key ideas
- A **kernel oops** means the kernel hit a fault in its own code, such as a bad pointer. It kills the offending task and may keep running, but the system is no longer trustworthy. The kernel marks itself **tainted**.
- A **kernel panic** means the kernel cannot continue and halts, printing `Kernel panic - not syncing:` followed by a reason. A panic can follow an oops, or happen at once, for example `VFS: Unable to mount root fs on unknown-block(0,0)` when the root filesystem cannot be found.
- A **soft lockup** is a CPU stuck in kernel code for too long without scheduling. The watchdog reports `BUG: soft lockup - CPU#2 stuck for 22s! [process:1234]`. A **hung task** report reads `INFO: task name:pid blocked for more than 120 seconds`, and usually points at storage that is not answering.
- Read the report from the top. The first line says what happened. The `Call Trace:` lists the functions that were running, newest first, and names the module in square brackets if a loadable driver is involved. The `RIP:` line shows the instruction that failed. The `Comm:` field shows the process.
- `/proc/sys/kernel/tainted` is a bit mask of taint reasons. A non-zero value means, for example, that a proprietary or out-of-tree module was loaded, which matters to vendors. `cat /proc/sys/kernel/tainted` shows it, and the kernel documentation lists the bits.
- Two settings control the reaction: `kernel.panic` is the number of seconds before an automatic reboot after a panic (0 means wait forever), and `kernel.panic_on_oops` makes every oops a panic, which is what you want when kdump must capture it.

### In practice
- Find the kernel messages from the boot that failed. Persistent journals are needed for earlier boots (see Module 17):

```bash
journalctl -k -b -1 | tail -n 80
journalctl -k -b -1 -p err
```

- Search the current kernel ring buffer for the key words:

```bash
sudo dmesg --level=err,crit,alert,emerg
sudo dmesg | grep -iE 'oops|panic|lockup|blocked for more than'
```

- Check the taint state, and which kernel was running:

```bash
cat /proc/sys/kernel/tainted
uname -r
```

- Make the system reboot 30 seconds after a panic and turn oopses into panics (runtime only, add to `/etc/sysctl.d/` to keep):

```bash
sudo sysctl -w kernel.panic=30
sudo sysctl -w kernel.panic_on_oops=1
```

### Common mistakes
- Reading only the last line of the screen. The cause is usually above the stack trace.
- Looking at the current boot after the machine rebooted, when the evidence is in the previous boot's journal, or lost because the journal is not persistent.
- Treating an oops as harmless because the machine kept running.
- Photographing a partial screen instead of capturing a console log or a crash dump.

### Key terms
- **Oops**: a kernel fault that the kernel survives, possibly in a damaged state.
- **Panic**: a fatal kernel error that stops the system.
- **Soft lockup**: a CPU that stays in kernel code too long without letting other tasks run.
- **Call trace**: the list of kernel functions active when the error occurred.
- **Taint**: a flag recording that the kernel is in a state vendors may not support.

## Lesson 2: Configuring kdump and crash basics

A screen full of text is not enough for a vendor. **kdump** saves the whole memory image at the moment of the crash so it can be analysed later.

### Key ideas
- kdump reserves a slice of memory at boot for a small second kernel, the **capture kernel**. When the first kernel panics, the system jumps into the capture kernel with `kexec`, which writes the old kernel's memory to disk as a **vmcore** file and then reboots.
- The memory reservation is set with the kernel parameter `crashkernel=`, for example `crashkernel=256M`. It takes effect only after a reboot. Too little reserved memory means the capture kernel fails to start.
- On RHEL-family systems, install `kexec-tools`, configure `/etc/kdump.conf` (for example `path /var/crash`) and run the `kdump` service. `kdumpctl status` reports whether it is ready. The default collector, `makedumpfile`, filters out pages that are not useful and can compress the file.
- On Ubuntu, install `linux-crashdump` (it pulls in `kdump-tools`). Dumps go under `/var/crash/` and settings live in `/etc/default/kdump-tools`. `kdump-config show` prints the current state.
- The dump directory needs enough free space, often as much as the amount of RAM in the worst case, or less with filtering. A full `/var` means no dump.
- The **crash** utility opens a vmcore together with the matching kernel debug symbols (`vmlinux`, from the kernel debuginfo package or the `-dbgsym` package). Inside it, `log` shows the kernel messages, `bt` shows the backtrace of the failing task, `ps` lists processes and `mod` lists modules.
- The sysrq trigger can crash a machine deliberately to test kdump. Use it only on a test machine or in an approved window.

### In practice
- RHEL-family setup:

```bash
sudo dnf install kexec-tools
sudo grubby --update-kernel=ALL --args="crashkernel=256M"
sudo systemctl enable kdump
sudo reboot
# after reboot
cat /proc/cmdline
kdumpctl status
```

- Ubuntu setup and check:

```bash
sudo apt install linux-crashdump
sudo reboot
kdump-config show
```

- Prove it works on a test server. This crashes the machine immediately:

```bash
echo 1 | sudo tee /proc/sys/kernel/sysrq
echo c | sudo tee /proc/sysrq-trigger
```

After the reboot a new directory with a `vmcore` file appears under `/var/crash/`.

- Open the dump (the debug package must match the running kernel exactly):

```bash
sudo crash /usr/lib/debug/lib/modules/$(uname -r)/vmlinux /var/crash/<dir>/vmcore
crash> log
crash> bt
crash> quit
```

### Common mistakes
- Installing kdump but never rebooting, so no memory is reserved.
- Reserving too little memory on a server with a lot of RAM or many devices.
- Pointing the dump at a small or network location that is not available in the capture kernel.
- Having no debuginfo package matching the exact kernel, which makes `crash` refuse the vmcore.
- Never testing it, and finding out at the real crash that it does not work.
- Sending a customer's multi-gigabyte vmcore to a vendor without checking what data it contains. A dump holds everything that was in memory, including secrets.

### Key terms
- **kdump**: the mechanism that saves a memory image when the kernel crashes.
- **kexec**: starts another kernel directly, without going through the firmware.
- **crashkernel**: the kernel parameter that reserves memory for the capture kernel.
- **vmcore**: the saved memory image of the crashed kernel.
- **crash**: the utility that analyses a vmcore.

## Lesson 3: Rebuilding the initramfs and fixing missing-driver boots

The initramfs is a small filesystem the kernel unpacks in memory so it can load the drivers needed to find the real root filesystem. If the driver for the disk controller, a RAID or LVM stack, or the filesystem is not inside it, the boot stops.

### Key ideas
- Each installed kernel has its own initramfs in `/boot`, for example `/boot/initramfs-5.14.0-427.el9.x86_64.img` on RHEL-family systems and `/boot/initrd.img-6.8.0-45-generic` on Ubuntu.
- Typical symptoms of a bad one: the system drops to an emergency shell with messages such as `Cannot find root device` or `Warning: /dev/mapper/... does not exist` (dracut on RHEL), `ALERT! /dev/... does not exist. Dropping to a shell!` (initramfs-tools on Ubuntu), or a panic reporting `Unable to mount root fs`.
- RHEL-family systems build it with **dracut**, and Ubuntu and Debian use **initramfs-tools**. Both gather the modules and scripts needed for the root device and write a compressed archive.
- It is rebuilt automatically when a kernel is installed. A failed or interrupted update, a full `/boot`, or a change of storage hardware or driver can leave a broken or missing image.
- You can list what is inside an image: `lsinitrd` on RHEL, `lsinitramfs` on Ubuntu. Check that the needed driver (for example `megaraid_sas`, `virtio_blk`, `nvme` or `dm-mod`) is there.
- A quick workaround is to boot an older kernel from the GRUB menu, because older kernels keep their own initramfs files. Then fix the broken one from a working system.
- If no kernel boots, boot rescue media, mount the installed system, use `chroot`, and rebuild from inside it.

### In practice
- Check free space on `/boot` first, then see what is installed:

```bash
df -h /boot
ls -l /boot | grep -E 'initramfs|initrd'
```

- Rebuild on RHEL-family (this overwrites the image for the named kernel), adding a driver if needed:

```bash
sudo dracut --force /boot/initramfs-$(uname -r).img $(uname -r)
sudo dracut --force --add-drivers "virtio_blk virtio_scsi" /boot/initramfs-$(uname -r).img $(uname -r)
sudo lsinitrd /boot/initramfs-$(uname -r).img | grep -i virtio
```

- Rebuild on Ubuntu, adding a module through the config file:

```bash
echo virtio_blk | sudo tee -a /etc/initramfs-tools/modules
sudo update-initramfs -u -k $(uname -r)
lsinitramfs /boot/initrd.img-$(uname -r) | grep -i virtio
```

- Repair from rescue media (device names vary, check with `lsblk`):

```bash
sudo mount /dev/mapper/vg0-root /mnt
sudo mount /dev/sda1 /mnt/boot
for d in dev proc sys; do sudo mount --bind /$d /mnt/$d; done
sudo chroot /mnt
# inside the chroot, rebuild as above, then:
exit
```

### Common mistakes
- Rebuilding the initramfs for the running kernel when the broken one belongs to the newly installed kernel. Name the kernel version explicitly.
- Forgetting that `--force` overwrites a possibly working image. Copy the old one aside first.
- Rebuilding on a full `/boot`, which produces a truncated file.
- Skipping the bind mounts for `/dev`, `/proc` and `/sys` before `chroot`, so tools fail.
- Removing old kernels so no fallback exists.

### Key terms
- **initramfs**: the in-memory filesystem used early in boot to reach the real root.
- **dracut**: the initramfs builder on RHEL-family systems.
- **initramfs-tools**: the initramfs builder on Debian and Ubuntu.
- **Emergency shell**: a minimal shell the initramfs offers when it cannot continue.
- **chroot**: runs a shell with a mounted system treated as the root.

## Lesson 4: Serial console and emergency targets

A headless server, a virtual machine or a remote data centre box has no screen you can look at. A serial console and the systemd emergency targets let you see boot messages and get a shell when the network is down.

### Key ideas
- The kernel can send its messages to several consoles. The kernel parameter `console=ttyS0,115200n8` adds the first serial port at 115200 baud. When several `console=` options are given, the last one is where `/dev/console` and the interactive login prompt of early boot go. Typical: `console=tty0 console=ttyS0,115200n8`. Virtual machine hosts and out-of-band tools (a BMC with serial-over-LAN, or the virtual machine's serial port) connect to it.
- To see GRUB's own menu over serial, set `GRUB_TERMINAL="console serial"` and `GRUB_SERIAL_COMMAND="serial --speed=115200 --unit=0 --word=8 --parity=no --stop=1"` in `/etc/default/grub`, then regenerate the config.
- Once systemd is running, a login prompt on the port needs `serial-getty@ttyS0.service`. systemd normally starts it automatically when it sees the console parameter.
- systemd has two special targets for recovery. **rescue.target** boots to a single-user shell with the basic system and local filesystems mounted. **emergency.target** is even smaller: it mounts only the root filesystem, read-only, and starts almost nothing. Both ask for the root password unless it is locked.
- Pick them from GRUB by adding `systemd.unit=rescue.target` or `systemd.unit=emergency.target` to the kernel line. On a running machine, `systemctl rescue` and `systemctl emergency` switch to them.
- If a mount in `/etc/fstab` fails, systemd drops to emergency mode. Fix the line, or add `nofail`.
- `systemd.debug_shell` starts a root shell on virtual terminal 9 (Ctrl+Alt+F9) early in boot, useful when the boot hangs. It needs no password, so turn it off when you finish.
- With dracut-based systems, `rd.break` stops inside the initramfs before the root filesystem is switched, which is how the root password reset procedure works. Nothing is mounted writable yet, so remount with `mount -o remount,rw /sysroot` and `chroot /sysroot`.

### In practice
- Enable a serial console on RHEL-family (survives kernel updates) and check it:

```bash
sudo grubby --update-kernel=ALL --args="console=tty0 console=ttyS0,115200n8"
sudo grubby --info=DEFAULT
```

- On Ubuntu, edit `/etc/default/grub`, then regenerate:

```bash
sudo nano /etc/default/grub
# GRUB_CMDLINE_LINUX="console=tty0 console=ttyS0,115200n8"
sudo update-grub
```

- Make sure a login prompt runs on the serial port:

```bash
sudo systemctl enable --now serial-getty@ttyS0.service
```

- Find out why systemd chose emergency mode:

```bash
journalctl -xb -p err
systemctl --failed
findmnt --verify
```

- In the emergency shell the root filesystem is read-only. Remount it before editing:

```bash
mount -o remount,rw /
vi /etc/fstab
systemctl daemon-reload
systemctl default
```

### Common mistakes
- Editing the kernel line on the GRUB screen and forgetting that the change is lost at the next boot. It is a test, not a fix.
- Not remounting read-write before editing `/etc/fstab`, then wondering why the save fails.
- Getting the serial speed wrong, so the console shows garbage. Match the baud rate on both ends.
- Leaving `systemd.debug_shell` or `rd.break` in the kernel line afterwards.
- Locking the root account on a server with no way to reach emergency mode. Know your recovery path before you need it.

### Key terms
- **Serial console**: a text console over a serial port or serial-over-LAN.
- **rescue.target**: single-user mode with local filesystems mounted.
- **emergency.target**: the minimal target, with only a read-only root filesystem.
- **Debug shell**: an unauthenticated root shell on tty9 for diagnosing boot.
- **Out-of-band management**: a separate management path, such as a BMC, that works when the OS does not.

## Lesson 5: Kernel parameters and /proc/cmdline

Kernel parameters are the options passed to the kernel at boot. They enable features, reserve memory, pick consoles and let you work around a faulty driver.

### Key ideas
- `/proc/cmdline` shows the parameters the running kernel was actually booted with. This is the truth, whatever the config files say.
- Parameters are space-separated words, either flags (`quiet`, `nomodeset`) or `name=value` pairs (`crashkernel=256M`, `root=/dev/mapper/vg0-root`). Some are for the kernel, and some belong to systemd or dracut (`systemd.unit=`, `rd.break`). Words the kernel does not know are passed to user space.
- On Debian and Ubuntu, edit `GRUB_CMDLINE_LINUX` (applies to every entry) or `GRUB_CMDLINE_LINUX_DEFAULT` (normal entries only) in `/etc/default/grub` and run `sudo update-grub`.
- On RHEL-family systems, use `grubby`, which edits the boot entries directly: `grubby --update-kernel=ALL --args="..."` and `--remove-args="..."`. Alternatively, edit `GRUB_CMDLINE_LINUX` and run `grub2-mkconfig -o /boot/grub2/grub.cfg`.
- A one-time change: at the GRUB menu press `e`, edit the line that begins with `linux`, and boot with Ctrl+X or F10. Nothing is saved. This is the safe way to test.
- Useful parameters for troubleshooting:
  - `nomodeset`: do not load video drivers that set the display mode, for a black screen after boot.
  - `systemd.unit=rescue.target`, `emergency.target`: boot to a recovery target.
  - `rd.break`, `systemd.debug_shell`: stop early for a shell.
  - `panic=30`: reboot 30 seconds after a panic.
  - `crashkernel=256M`: reserve memory for kdump.
  - `module_blacklist=<name>`, or `rd.driver.blacklist=<name>` for the initramfs: stop a faulty driver from loading.
  - `systemd.log_level=debug`, and removing `quiet` and `rhgb`: show more boot detail.
- Many settings can be changed without a reboot through `/proc/sys` and `sysctl`. Use boot parameters only for things that must be set before user space exists.

### In practice
- Show the current line and the kernel version:

```bash
cat /proc/cmdline
uname -r
```

- RHEL-family: add and remove arguments, then verify the entry:

```bash
sudo grubby --update-kernel=ALL --args="panic=30"
sudo grubby --update-kernel=ALL --remove-args="rhgb quiet"
sudo grubby --info=ALL | grep -E 'kernel|args'
```

- Ubuntu: change the file, regenerate, check:

```bash
sudo sed -i 's/^GRUB_CMDLINE_LINUX_DEFAULT=.*/GRUB_CMDLINE_LINUX_DEFAULT=""/' /etc/default/grub
sudo update-grub
grep -c linux /boot/grub/grub.cfg
```

- After reboot, confirm it took effect:

```bash
cat /proc/cmdline
```

- Find what a parameter means: the kernel's `kernel-parameters` documentation and `man kernel-command-line` and `man dracut.cmdline` are the references.

### Common mistakes
- Editing `/boot/grub/grub.cfg` or `/boot/grub2/grub.cfg` by hand. The next kernel update regenerates it and removes your change.
- Editing `/etc/default/grub` and forgetting to regenerate the config.
- A typo in a persistent parameter such as `root=` that makes every boot fail. Test with a one-time edit first, and keep an older kernel entry.
- Checking `grub.cfg` or the config file instead of `/proc/cmdline`, so a change that did not apply goes unnoticed.
- Pasting parameters from a forum without understanding them, for example `init=/bin/bash`.

### Key terms
- **Kernel parameter**: an option passed to the kernel at boot.
- **/proc/cmdline**: the file that shows the parameters of the running kernel.
- **grubby**: the RHEL-family tool that edits boot entries.
- **GRUB_CMDLINE_LINUX**: the setting in `/etc/default/grub` that holds the extra kernel parameters.
- **One-time edit**: a change typed at the GRUB menu that is not saved.
