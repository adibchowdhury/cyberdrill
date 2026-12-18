# Module 24: The Boot Process and GRUB

When a server will not start, you need to know which stage failed. This module follows a Linux machine from power on to login, then covers UEFI and GRUB, the kernel and initramfs, systemd targets, and how to edit kernel parameters and use rescue mode to recover a broken system.

## Lesson 1: From power on to login

Booting is a chain. Each stage loads the next, and a failure shows up at the stage where the chain breaks.

{{visual:linux-boot-stages}}

### Key ideas
- **Firmware** (BIOS or UEFI) runs first. It tests the hardware and finds a boot device.
- The firmware starts a **bootloader**. On most Linux servers this is **GRUB 2**.
- The bootloader loads the **kernel** and an **initramfs** (initial RAM filesystem) into memory and starts the kernel.
- The kernel starts, detects hardware and uses the initramfs to load the drivers it needs to reach the real root filesystem. It then mounts the root filesystem.
- The kernel starts **PID 1**, which on modern distributions is **systemd**. It mounts the other filesystems, starts services and reaches a **target** such as `multi-user.target`.
- A **login prompt** or the display manager appears at the end.
- Where it stops tells you what broke: no boot device means firmware or bootloader, a kernel panic means kernel or initramfs, an emergency shell usually means a mount or filesystem problem, and a missing service means systemd.

### In practice
- See how long each stage took and what was slowest:

```bash
systemd-analyze
systemd-analyze blame | head
```

- Read the messages from the current boot:

```bash
journalctl -b
journalctl -b -p err
```

- Read the previous boot after a crash (needs persistent journals, see Module 17):

```bash
journalctl -b -1
```

### Common mistakes
- Guessing instead of working out which stage failed.
- Looking only at the current boot's log when the failing boot was the previous one.
- Assuming a login failure is a boot failure. If the login prompt appears, boot worked.

### Key terms
- **Firmware**: the code on the motherboard (BIOS or UEFI) that starts the machine.
- **Bootloader**: the program that loads the kernel.
- **Kernel**: the core of the operating system.
- **initramfs**: a small filesystem in memory used early in boot.
- **PID 1**: the first user-space process, which starts everything else.

## Lesson 2: UEFI, GRUB and the boot menu

Firmware finds the bootloader, and the bootloader presents the choices.

### Key ideas
- **BIOS** is the older firmware. It reads the first sector of the disk (the MBR) for boot code. **UEFI** is the modern firmware. It reads boot entries and loads a bootloader file from the **EFI System Partition** (ESP), a small FAT partition usually mounted at `/boot/efi`.
- UEFI keeps a list of boot entries in NVRAM. `efibootmgr` shows and edits them on a running system.
- **Secure Boot** makes UEFI run only signed bootloaders and kernels. Distributions ship signed loaders called shim and GRUB.
- **GRUB 2** reads its configuration, shows a menu (it may be hidden on some systems unless you hold Shift or press Esc), and loads the kernel you choose.
- The generated config is `/boot/grub/grub.cfg` on Debian and Ubuntu and `/boot/grub2/grub.cfg` on RHEL-family systems. Do not edit it by hand. Edit `/etc/default/grub` and the scripts in `/etc/grub.d/`, then regenerate.
- Regenerate with `update-grub` on Debian and Ubuntu, or `grub2-mkconfig -o /boot/grub2/grub.cfg` on RHEL-family systems (the output path differs on UEFI systems in some releases, so check the documentation for your version).
- `grub-install` (or `grub2-install`) writes GRUB to the disk. On UEFI systems it is rarely needed, because packages manage the files on the ESP.
- GRUB keeps older kernels as menu entries, so you can boot a previous kernel if a new one fails.

### In practice
- Check how the system booted and list the UEFI entries:

```bash
[ -d /sys/firmware/efi ] && echo UEFI || echo BIOS
sudo efibootmgr -v
```

- Change the menu timeout, then regenerate (Debian and Ubuntu shown):

```bash
sudo nano /etc/default/grub      # set GRUB_TIMEOUT=10
sudo update-grub
```

- Look at the ESP:

```bash
findmnt /boot/efi
lsblk -f
```

### Common mistakes
- Editing `grub.cfg` directly. The next kernel update overwrites it.
- Forgetting to regenerate after changing `/etc/default/grub`.
- Deleting the ESP or leaving it out of `/etc/fstab`.
- Using the BIOS command on a UEFI system, or the other way round.

### Key terms
- **UEFI**: the modern firmware standard that boots from files on the ESP.
- **ESP**: the EFI System Partition holding bootloaders.
- **GRUB 2**: the common Linux bootloader.
- **Secure Boot**: a UEFI feature that only runs signed boot software.
- **efibootmgr**: the tool for UEFI boot entries.

## Lesson 3: Kernel and initramfs

The bootloader loads two files into memory. The kernel runs, and the initramfs helps it reach the real disk.

### Key ideas
- Kernel files live in `/boot`, named like `vmlinuz-6.1.0-...`. The matching initramfs is `initrd.img-...` on Debian and Ubuntu or `initramfs-...img` on RHEL-family systems.
- The kernel cannot read the root filesystem until it has the right driver, and the driver may be a module stored on that same filesystem. The **initramfs** breaks the loop by carrying the early drivers and the scripts that find and mount root (for example assemble RAID or unlock an encrypted disk).
- When the initramfs cannot find the root device, you land in an initramfs emergency shell or see a **kernel panic** such as "VFS: Unable to mount root fs".
- Regenerate the initramfs after changes that affect early boot: new storage drivers, RAID or LVM configuration, crypttab changes. Use `update-initramfs -u` on Debian and Ubuntu and `dracut -f` on RHEL-family systems.
- `uname -r` prints the running kernel. `dmesg` and `journalctl -k` show kernel messages.
- Keep at least one older working kernel installed. Package managers keep a few by default.

### In practice
- Show the running kernel and what is in `/boot`:

```bash
uname -r
ls -lh /boot
```

- Rebuild the initramfs for the running kernel:

```bash
sudo update-initramfs -u        # Debian, Ubuntu
sudo dracut -f                  # RHEL, Rocky, Alma, Fedora
```

- See what an initramfs contains (Debian and Ubuntu):

```bash
lsinitramfs /boot/initrd.img-$(uname -r) | head
```

- Read the kernel messages from this boot:

```bash
sudo dmesg | less
journalctl -k -b
```

### Common mistakes
- Changing the root, RAID or LVM setup and not rebuilding the initramfs.
- Removing old kernels and being left with only the new, broken one.
- Filling `/boot` so that a kernel or initramfs is only partly written.
- Reading a panic message only at the end instead of from the first error.

### Key terms
- **vmlinuz**: the compressed kernel image.
- **initramfs**: the early-boot filesystem loaded with the kernel.
- **Kernel panic**: a fatal kernel error that stops the system.
- **dracut**: the tool that builds initramfs images on RHEL-family systems.
- **dmesg**: shows the kernel ring buffer.

## Lesson 4: systemd targets and boot order

systemd decides what runs and in which order, and targets are the goals it reaches.

### Key ideas
- A **target** groups units and represents a state of the system. `multi-user.target` is a full text-mode server, `graphical.target` adds a desktop, `rescue.target` is single-user with the basic system and `emergency.target` is a minimal shell with the root filesystem mounted read-only.
- The **default target** is what the system boots to. Servers normally use `multi-user.target`.
- Units declare order and needs with `After=`, `Before=`, `Requires=` and `Wants=`. systemd starts what it can in parallel.
- A mount in `/etc/fstab` becomes a `.mount` unit. If a required mount fails, systemd cannot reach `local-fs.target` and drops to the emergency shell. Adding `nofail` to a non-essential mount lets boot continue.
- `systemctl --failed` lists units that failed. `systemctl list-dependencies multi-user.target` shows what the target pulls in.
- Change the default with `systemctl set-default`. Switch the running system with `systemctl isolate`.
- `systemd-analyze critical-chain` shows the chain of units that delayed boot.

### In practice
- See and change the default target:

```bash
systemctl get-default
sudo systemctl set-default multi-user.target
```

- Find what failed and why:

```bash
systemctl --failed
journalctl -b -u srv-data.mount
systemctl status srv-data.mount
```

- Inspect the slowest chain:

```bash
systemd-analyze critical-chain
```

- Test an fstab edit without rebooting:

```bash
sudo findmnt --verify
sudo mount -a
```

### Common mistakes
- Typing `systemctl isolate` to a target on a remote server without checking that SSH will still be running.
- Adding a new `/etc/fstab` line without testing it, then rebooting into emergency mode.
- Using `nofail` on a mount the application really needs, so services start with the data missing.
- Confusing `rescue.target` with `emergency.target`.

### Key terms
- **Target**: a systemd unit that groups units into a system state.
- **Default target**: the target reached at boot.
- **Unit**: a thing systemd manages, such as a service or a mount.
- **emergency.target**: a minimal shell with root mounted read-only.
- **nofail**: an fstab option that lets boot continue if the mount fails.

## Lesson 5: Editing kernel parameters and rescue mode

When a system will not boot normally, you can change how it boots for one time and repair it.

### Key ideas
- **Kernel parameters** are options passed on the kernel command line, such as `quiet`, `root=` or `systemd.unit=`. See the current ones in `/proc/cmdline`.
- To edit them once, highlight the entry in the GRUB menu, press `e`, change the line that begins with `linux`, and boot with Ctrl+X or F10. The change is not saved.
- To make a parameter permanent, edit `GRUB_CMDLINE_LINUX` in `/etc/default/grub` and regenerate the config.
- `systemd.unit=rescue.target` or `systemd.unit=emergency.target` boots straight into those targets. The older `single` and `1` also request rescue mode on systemd systems. Rescue and emergency modes ask for the root password on most distributions, and some locked-down systems have no root password, so check before you rely on it.
- In emergency mode the root filesystem is read-only. Remount it writable with `mount -o remount,rw /` before editing files.
- Typical repairs: fix a bad `/etc/fstab` line, run `fsck` on an unmounted filesystem, rebuild the initramfs, and reset a forgotten root password.
- `init=/bin/bash` starts a shell with no systemd. It is a last resort, and needs the filesystem remounted writable before you change anything.
- If the root filesystem cannot be reached at all, boot from a **live USB**, mount the system's disk, **chroot** into it and repair from there.
- GRUB can be password protected, and disk encryption blocks these shortcuts. Physical or console access to a machine is a serious security matter.

### In practice
- Fix a bad fstab entry from emergency mode:

```bash
mount -o remount,rw /
nano /etc/fstab
findmnt --verify
systemctl daemon-reload
systemctl default
```

- Repair from a live USB with chroot (device names are examples):

```bash
sudo mount /dev/sda2 /mnt
sudo mount /dev/sda1 /mnt/boot/efi
for d in dev proc sys; do sudo mount --rbind /$d /mnt/$d; done
sudo chroot /mnt
update-grub
```

- Write a note of the cause and the fix in your incident record before you close the ticket.

### Common mistakes
- Editing the kernel line in the GRUB menu and expecting it to be saved.
- Forgetting to remount the root filesystem read-write.
- Bypassing a broken mount with `nofail` or by commenting it out and never fixing the cause.
- Running `fsck` on a mounted filesystem.

### Key terms
- **Kernel parameter**: an option given to the kernel at boot.
- **/proc/cmdline**: the parameters the running kernel was started with.
- **Rescue mode**: a single-user system with the basics running.
- **Emergency mode**: a minimal shell with the root filesystem read-only.
- **chroot**: running commands with another directory as the root, used to repair an installed system from a live disk.

## Lesson 6: Secure Boot, shim and signed kernel modules

On most modern servers the firmware will only run boot code it trusts. Secure Boot extends that trust from the firmware through the bootloader and kernel, and it affects what you can load into the kernel afterwards.

### Key ideas
- **Secure Boot** is a UEFI feature. The firmware holds a database of trusted keys and refuses to run boot code that is not signed by one of them. Its aim is to stop malicious code running before the operating system starts.
- Most Linux distributions use a small first-stage loader called **shim**, signed by a key that the firmware already trusts (commonly a Microsoft key). Shim then checks that GRUB and the kernel are signed by the distribution's key, or by a key the owner enrolled.
- The chain is: firmware, shim, GRUB, kernel, then kernel modules. Each stage checks the next.
- The **MOK** (Machine Owner Key) list is a set of extra keys that shim trusts. The owner can enrol their own key, which is how third-party and self-built modules are allowed.
- Enrolling a key needs someone present at the console. The `mokutil` command queues the request, and the next boot shows a blue **MokManager** screen where a one-time password you set is confirmed.
- With Secure Boot on, the kernel normally runs in **lockdown** mode. Lockdown blocks things that could alter the running kernel, such as loading unsigned modules, writing to `/dev/mem` and some debugging interfaces.
- A kernel module that is not signed with a trusted key will fail to load. This commonly affects out-of-tree drivers such as some GPU, storage or virtualization modules, built locally by DKMS.
- To use such a module you can sign it with your own key and enrol that key in the MOK list, or disable Secure Boot. Do not disable it casually: it removes a protection that your organisation or compliance rules may require.
- Secure Boot has a revocation list (`dbx`) for compromised boot code. Updating firmware and the `shim` and `grub2` packages keeps it current, and an old installation medium can stop booting after such an update.
- Secure Boot protects what boots. It does not encrypt the disk or protect running programs, so it is one layer next to disk encryption, patching and access control.

### In practice
- Check whether Secure Boot is on and whether lockdown is active:

```bash
mokutil --sb-state
cat /sys/kernel/security/lockdown
```

- List the keys already enrolled and read a module's signature details:

```bash
mokutil --list-enrolled
modinfo -F signer vboxdrv
modinfo -F sig_hashalgo vboxdrv
```

- Recognise a refused module in the kernel log:

```bash
sudo dmesg | grep -i -E 'module verification|key was rejected|lockdown'
```

- Enrol a signing key for a locally built module. This queues the key and asks you to set a one-time password; the key is accepted at the next boot on the console:

```bash
sudo mokutil --import /root/module-signing.der
sudo reboot
```

- Check the enrolment after reboot:

```bash
mokutil --test-key /root/module-signing.der
```

- On a server you can only reach over the network, plan this ahead. Enrolment needs the console, so use a virtual console, iLO or iDRAC style remote console, or a cloud serial console.

### Common mistakes
- Disabling Secure Boot to make one driver load, without considering the security or compliance cost.
- Starting a MOK enrolment on a remote server with no console access, so the request waits at an unreachable screen.
- Losing the private signing key, or leaving it on the server it protects. Keep it on a separate, protected system.
- Forgetting that a kernel update means the DKMS module must be rebuilt and signed again.
- Assuming a "key was rejected" error is a broken module when it is a missing signature.
- Treating Secure Boot as full protection against attackers who already have root.

### Key terms
- **Secure Boot**: a UEFI feature that only runs signed boot code.
- **shim**: a small signed first-stage bootloader that carries the distribution's trust.
- **MOK (Machine Owner Key)**: an extra key the owner enrols so shim trusts their own signed code.
- **Lockdown**: a kernel mode that blocks actions able to change the running kernel.
- **Signed module**: a kernel module with a signature that the kernel can verify.
- **dbx**: the firmware's list of revoked signatures and hashes.
