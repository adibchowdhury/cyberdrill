[technical-reviewer] verdict: PASS
commit: ba09b8aa708d6499b4f55818128986046d5f84c1

Linux module 2 (`02-build-a-linux-lab.md`): file name, five lesson numbers and titles match `linux-administration.json`; all sections present in every lesson; no visuals. Content is within the module's scope (VMs, ISO, install, snapshots, SSH).

Checked: hypervisor types and examples; `grep -E -c '(vmx|svm)' /proc/cpuinfo`; `systemd-detect-virt`; Ubuntu 24.04 installer order (language, keyboard, type, network, proxy, mirror, storage, profile, SSH), LVM guided default, "Install OpenSSH server"; SHA256SUMS / SHA256SUMS.gpg and the gpg verify command; root locked and `sudo` group on Ubuntu, `wheel` on Red Hat family; `apt update` vs `apt full-upgrade`; `/var/run/reboot-required`; `adduser`/`usermod -aG sudo`; `ssh-keygen`/`ssh-copy-id`; VBoxManage and virsh snapshot commands; host-key reset with `dpkg-reconfigure openssh-server`. Sources: Ubuntu Server install docs, Ubuntu "How to verify your Ubuntu download", VirtualBox and libvirt manuals.

"Unsure about" answered: the 24.04 wording and the `24.04.x` placeholder are fine; omitting the key ID is right. The clone cleanup is acceptable for a lab; mentioning machine-id (already stated in the lesson as shared) is enough.

Non-blocking suggestions (not required):
- Lesson 2: `shasum -a 256 -c` on macOS may not accept `--ignore-missing`; consider a plain `shasum -a 256 <iso>` and compare by eye.
- Lesson 4: Ubuntu 24.04 starts sshd through socket activation, so `systemctl status ssh` can show the service inactive until the first connection; `systemctl status ssh.socket` or `ss -tln` is a safer check.
- The module 2 project brief in `linux-administration.json` has task lesson numbers 1-4 for five lessons (for example "Verify the installation image" is lesson 1, but the lesson is 2). Not part of this pull request; for the Linux writer to fix separately.
