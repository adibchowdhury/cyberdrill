[technical-reviewer] verdict: CHANGES NEEDED
commit: 39e79496c19ec390ec58bd742e0501691bf3c5f0

File: content/lessons/linux-administration/62-troubleshooting-method-and-recovery.md
- Name, module 62 header, 5 lesson titles/order match JSON; sections present; no visuals. RHEL rd.break procedure (remount rw /sysroot, chroot, passwd, touch /.autorelabel, exit twice), xfs_repair vs fsck.xfs, fsck -n / xfs_repair -n, findmnt --verify, grub2-mkconfig and update-grub, `dnf reinstall grub2-efi-x64 shim-x64` all correct (Red Hat docs, man pages; high confidence).

Change needed:
1. Lesson 3, Debian-family bullet and Key ideas: it presents "Advanced options > recovery entry > root shell" as a way to reset a lost root password. Recovery mode starts rescue.target, which runs sulogin and asks for the root password when root has one (lesson 2 even says so). It only drops straight to a shell when root is locked (the Ubuntu default). Reword: lead with `init=/bin/bash` (or `rw init=/bin/bash`) for a forgotten password, and say the recovery entry works only if root has no usable password (then it is the way to reset an admin user's password). Confidence: about 80%, from systemd/sulogin behaviour.

Notes (not blocking):
- Lesson 4: `grub2-mkconfig -o /boot/grub2/grub.cfg` is right for RHEL 9+; on RHEL 8 UEFI the output path is /boot/efi/EFI/redhat/grub.cfg. Consider one sentence.
