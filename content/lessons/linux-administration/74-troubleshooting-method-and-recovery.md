# Module 74: Troubleshooting Method and Recovery

Sooner or later a server will not boot, a disk will fill, or nobody will know the root password. Good administrators do not guess. They work through a method, change one thing at a time, and write down what they did. This module covers a repeatable troubleshooting method, rescue mode and live media, resetting a lost root password, repairing filesystems and bootloaders, and writing the notes that turn one incident into lasting knowledge. Boot-time steps differ between RHEL-family and Debian-family systems, and the differences are called out where they matter.

## Lesson 1: A repeatable method

Panic makes things worse. A method gives you the next step when you do not know the answer yet.

### Key ideas
- Start by **defining the problem**: what exactly is failing, for whom, since when, and what changed just before. "The site is down" is a symptom; "port 443 refuses connections since last night's update" is a lead.
- **Reproduce and observe** before changing anything. Read logs, check service state and compare with a working machine if you have one.
- Form a **hypothesis**, then run the cheapest test that could prove it wrong. Work from the bottom of the stack up (power, disk, network, service, application) or from the application down, but be consistent.
- **Change one thing at a time** and record it. If a change does not help, undo it before trying the next one.
- Know your **way back**. Before a risky step, take a copy of the file you will edit or a snapshot of the volume.
- Know when to **escalate**. If the fix is outside your access or your experience, hand over with your notes instead of guessing on a production system.

### In practice
- Quick first look at a Linux server that is misbehaving:

```bash
uptime
systemctl --failed
journalctl -p err -b --no-pager | tail -n 30
df -h
free -h
```

- Look at the previous boot after a crash or reboot, if the journal is persistent:

```bash
journalctl -b -1 -e
```

- Find out what changed recently: `rpm -qa --last | head` on RHEL-family systems, `grep ' install ' /var/log/dpkg.log | tail` on Debian-family systems, and `last -x | head` for reboots and logins.

### Common mistakes
- Changing several things at once, so nobody knows which one fixed or broke the system.
- Skipping the logs and going straight to a fix found online.
- Rebooting first. A reboot can clear the evidence you needed.
- Editing a configuration file with no backup and no record of the change.

### Key terms
- **Symptom**: what you can see failing, as opposed to the cause.
- **Hypothesis**: a testable guess about the cause.
- **Root cause**: the underlying reason, not just the first thing that broke.
- **Escalation**: handing a problem to someone with more access or experience, with notes.

## Lesson 2: Rescue mode and live media

When the system will not boot normally, you need another way in. There are two: a reduced boot of the installed system, and a boot from separate media.

### Key ideas
- **systemd targets** control how far boot goes. `rescue.target` starts basic services and a root shell. `emergency.target` is smaller still: only the root filesystem, mounted read-only, and a shell.
- You can ask for a target at the GRUB menu by pressing `e` to edit the boot entry and adding `systemd.unit=rescue.target` or `systemd.unit=emergency.target` to the line that starts with `linux`. The change lasts for that one boot.
- Rescue and emergency modes ask for the root password on most systems. If the root account has no usable password, you need the method in lesson 3 or live media.
- A **live ISO** (or the distribution's installer in rescue mode) boots a complete system from USB or a virtual CD. Your own disks are not in use, so you can repair them freely.
- From live media you mount the broken system's filesystems and use `chroot` to run commands as if you had booted it.
- In a cloud instance there is no keyboard at GRUB. Use the provider's serial console, or attach the broken disk to a second instance and repair it there.

### In practice
- Boot the live media, then find and mount the installed system. The device names here are examples; check yours with `lsblk -f`:

```bash
lsblk -f
sudo mount /dev/sda2 /mnt
sudo mount /dev/sda1 /mnt/boot
for d in dev proc sys; do sudo mount --rbind /$d /mnt/$d; done
sudo chroot /mnt /bin/bash
```

- If `/boot/efi` is a separate EFI partition, mount it under `/mnt/boot/efi` as well. If the system uses LVM, activate it first with `vgchange -ay`.
- When you finish, leave the chroot and unmount cleanly:

```bash
exit
sudo umount -R /mnt
```

### Common mistakes
- Mounting the wrong partition, or forgetting `/boot`, so repairs go to the wrong place.
- Skipping the bind mounts of `/dev`, `/proc` and `/sys`, then wondering why `grub-install` fails inside the chroot.
- Editing the GRUB entry and expecting it to be permanent. The `e` edit is for one boot only.

### Key terms
- **Rescue target**: a systemd state with basic services and a root shell.
- **Emergency target**: the minimal state, with the root filesystem read-only.
- **Live ISO**: media that boots a full system without touching the installed disks.
- **chroot**: runs a command with a different directory as its root.

## Lesson 3: Reset a lost root password

If you have physical or console access and are authorised to be there, a lost root password is recoverable. That is also why console access and the boot loader must be protected.

### Key ideas
- Recovery works because the person at the console controls the boot. The password stops people who log in over the network; it does not stop someone who can change how the machine boots.
- On **RHEL-family** systems, add `rd.break` to the `linux` line at GRUB, then press Ctrl+X. The system stops in the initramfs, before the real root is switched in. The real root is mounted read-only at `/sysroot`.
- On **Debian-family** systems, for a forgotten root password add `init=/bin/bash` (or `rw init=/bin/bash`) to the `linux` line, which starts a shell instead of init. The root filesystem is usually mounted read-only and must be remounted read-write. The Advanced options recovery entry starts `rescue.target`, which asks for the root password when root has one, so it helps here only when root is locked (the Ubuntu default). In that case it is the way to reset an administrator user's password.
- **SELinux** labels files. A password file written in the initramfs gets the wrong label, so on SELinux systems you must also request a relabel at the next boot. Without it, logins can fail even with the right password.
- A secure setup sets a **GRUB password** and an encrypted disk. On a LUKS-encrypted disk you cannot reset the password without the disk passphrase, which is by design.
- Prefer to remove the need. Keep a named administrator account with `sudo` and disable direct root login over SSH, so a lost root password is an inconvenience.

### In practice
- RHEL-family, after adding `rd.break` and pressing Ctrl+X:

```bash
mount -o remount,rw /sysroot
chroot /sysroot
passwd root
touch /.autorelabel
exit
exit
```

- The system continues to boot, relabels the filesystem (this can take a while on large disks) and reboots once more. Then test the new password.
- Debian-family, from the `init=/bin/bash` shell (or the recovery root shell when root is locked; use `passwd <username>` for an administrator user):

```bash
mount -o remount,rw /
passwd root
sync
exec /sbin/reboot -f
```

- After regaining access, confirm normal security: `getenforce` should still say `Enforcing` on SELinux systems, `passwd -S root` shows the account state, and `last` shows who has logged in. Rotate any other credentials the previous administrator may have known, such as service accounts and SSH keys in `~/.ssh/authorized_keys`.

### Common mistakes
- Forgetting `touch /.autorelabel` on an SELinux system, then being unable to log in.
- Running `passwd` while the filesystem is still read-only. It fails with an error about the shadow file.
- Setting SELinux to permissive "just to get in" and never setting it back.
- Doing this on a system you are not authorised to administer. Get written approval from the owner first.

### Key terms
- **rd.break**: a kernel option that stops boot in the initramfs, before switching to the real root.
- **/sysroot**: where the real root filesystem is mounted while in the initramfs.
- **Autorelabel**: a flag file that makes SELinux relabel every file at the next boot.
- **GRUB password**: a password the boot loader asks for before it lets you edit boot entries.

## Lesson 4: Repair filesystems and bootloaders

Two common causes of a machine that will not boot are a damaged filesystem and a broken boot loader.

### Key ideas
- Run a filesystem checker only on an **unmounted** filesystem (or the root filesystem from rescue or live media). Checking a mounted filesystem can cause damage.
- `fsck` is a front end. For ext4 it runs `e2fsck`. For XFS, the RHEL default, use `xfs_repair`, because `fsck.xfs` does nothing. Dry runs: `fsck -n` and `xfs_repair -n` report problems without changing anything.
- Frequent filesystem errors often point to a failing disk. Check `dmesg` and `smartctl -a /dev/sda` (from the `smartmontools` package), and back up before repairing.
- A bad line in `/etc/fstab` can drop boot into emergency mode. Look for a wrong UUID, a missing device, or a typo, and add `nofail` to mounts that should not stop boot.
- The **bootloader** is GRUB, installed to the disk (BIOS) or the EFI system partition (UEFI). Its configuration is generated, not edited by hand: `update-grub` on Debian-family systems, `grub2-mkconfig` on RHEL-family systems.
- If a kernel update fails, GRUB's menu lets you pick an older kernel. Keep at least two installed.

### In practice
- Check and repair a filesystem from live media (device names are examples):

```bash
sudo umount /dev/sda2
sudo fsck -n /dev/sda2
sudo fsck -y /dev/sda2
sudo xfs_repair /dev/sda3
```

- Run `fsck -n` first and read the output. Use `-y` only after you have a backup or know the risk.
- Rebuild the boot loader from a chroot, as in lesson 2.
  - Debian-family, BIOS: `grub-install /dev/sda` then `update-grub`.
  - Debian-family, UEFI: `grub-install --target=x86_64-efi` then `update-grub`.
  - RHEL-family: reinstall the packages with `dnf reinstall grub2-efi-x64 shim-x64` for UEFI, or run `grub2-install /dev/sda` for BIOS. Then `grub2-mkconfig -o /boot/grub2/grub.cfg` (RHEL 9 and later; on RHEL 8 UEFI systems the output file is `/boot/efi/EFI/redhat/grub.cfg`).
- Check `/etc/fstab` against what is really there:

```bash
blkid
findmnt --verify
```

### Common mistakes
- Running `fsck` on a mounted filesystem.
- Using `fsck -y` on a failing disk with no backup.
- Installing GRUB to a partition (`/dev/sda1`) instead of the disk (`/dev/sda`) on a BIOS system.
- Editing `grub.cfg` directly. It is overwritten the next time the config is generated.

### Key terms
- **fsck**: the filesystem consistency checker.
- **xfs_repair**: the repair tool for XFS filesystems.
- **GRUB**: the boot loader that loads the kernel.
- **fstab**: the file listing filesystems to mount at boot.

## Lesson 5: Writing post-incident notes

A fix that nobody records will be rediscovered, slowly, at 3 a.m. Notes are part of the repair.

### Key ideas
- Keep a **timeline while you work**: time, what you saw, what you did. Copy command output into the ticket instead of describing it from memory.
- A good post-incident note answers five questions: what happened, what the impact was, how it was found and fixed, why it happened (root cause), and what will stop it happening again.
- Write **blameless**. Describe what the system and process allowed, not who made the mistake.
- Separate **fact from guess**. Mark anything unverified as such.
- Turn lessons into **actions** with an owner and a date: a new alert, a documented procedure, a changed setting.
- For a credential or security event, also record what was reset, who was told, and which logs were checked.

### In practice
- A simple template for the ticket or wiki:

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

- Save the commands you ran with `history | tail -n 40` or `script -a recovery.log` at the start of the session, and attach them to the ticket.

### Common mistakes
- Writing the note days later from memory.
- Stopping at "fixed" with no root cause and no follow-up.
- Naming and blaming a person, so people stop reporting problems.
- Leaving passwords or keys in the ticket text. Record that a credential was reset, never the credential itself.

### Key terms
- **Timeline**: the ordered record of events and actions.
- **Root cause**: the underlying reason an incident happened.
- **Blameless review**: a review focused on process and systems, not individuals.
- **Break-glass account**: a tightly controlled emergency login kept for situations like this.
