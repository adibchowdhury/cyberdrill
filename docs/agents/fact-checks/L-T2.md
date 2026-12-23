# Fact check: Linux Administration module 2 (Build a Linux Lab)

Date: 2026-12-23. Checked by `linux-sim`.

## Pages opened

- Lesson 1 (virtualisation): Oracle VirtualBox User Manual (supported host and guest systems, hardware virtualisation), man7 `systemd-detect-virt(1)` (the names `oracle`, `kvm`, `vmware`, `none`).
- Lesson 2 (image check): Ubuntu tutorial "How to verify your Ubuntu download" (`SHA256SUMS`, `SHA256SUMS.gpg`, the `gpg --keyid-format long --verify` command, key server), Ubuntu release cycle page (LTS every two years, five years of standard security maintenance), releases.ubuntu.com listing.
- Lesson 3 (installation): Ubuntu Server documentation, basic installation tutorial (order of the installer screens, entire disk), Subiquity autoinstall reference (the `lvm` layout is the default and leaves room to grow and for snapshots).
- Lesson 4 (first boot, SSH): man7 `ssh-copy-id(1)` (appends to `authorized_keys`), man7 `usermod(8)` (`-a` with `-G`).
- Lesson 5 (snapshots, clones): VirtualBox manual for `VBoxManage snapshot` (`take`, `list`, `restore`) and `clonevm`, libvirt `virsh` manual (`snapshot-create-as`, `snapshot-list`, `snapshot-revert`), man7 `machine-id(5)`.

## Corrections

- Lesson 1, hypervisor advice: it said VirtualBox runs on "macOS (Intel)" only. The manual now lists macOS on Apple silicon as a host, running Arm64 guests only. The text now says that, and tells Apple silicon users to download the arm64 build of Ubuntu Server.
- Lesson 4, SSH keys: removed "thousands of guesses an hour", a figure no source gave; it now says bots keep trying guesses.
- Lesson 5, `VBoxManage snapshot restore`: it said the VM must be powered off. The manual does not say so; it says the current state is lost. The text now advises powering off first and gives the reason.
- Lesson 5, clones: the text warned that a clone shares the machine ID but gave no fix. Added the `/etc/machine-id` step, which follows `machine-id(5)` (an empty file is filled at the next boot).

## Confirmed without change

LTS cadence and five years of standard security maintenance; `SHA256SUMS` and `SHA256SUMS.gpg` names and the verify command; Ubuntu's installer order (language, keyboard, network, proxy, mirror, storage, profile, SSH) and the guided `lvm` default; `ssh-copy-id`, `usermod -aG`, `virsh snapshot-*` and `VBoxManage snapshot take/list/restore` syntax; `systemd-detect-virt` values.

## Could not confirm

- The Ubuntu documentation pages that list the installer's "minimised" option and the `dpkg-reconfigure openssh-server` host-key behaviour did not load, so those two statements stay on the strength of the existing text.
- The lesson uses Ubuntu 24.04 in its examples. releases.ubuntu.com now also lists 26.04, a newer LTS; whether every later module works unchanged on it was not checked.
- `/var/run/reboot-required` and the `ssh` service name on Ubuntu were not checked against a page in this run.
