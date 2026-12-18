# Module 2: Build a Linux Lab

You learn Linux by breaking things, and you should never do that on a machine anyone depends on. In this module you build a disposable Linux server on your own computer, install Ubuntu Server on it, make it safe to use, and take a snapshot so you can undo any mistake in seconds. Every later module assumes you have this lab.

## Lesson 1: Virtualisation basics: hypervisors and VMs

A **virtual machine** (VM) is a complete computer simulated in software. It has its own virtual CPU, memory, disk and network card, and it runs its own operating system. The program that creates and runs VMs is called a **hypervisor**.

{{visual:linux-lab-layout}}

### Key ideas
- The computer you sit at is the **host**. The operating system inside the VM is the **guest**. The guest believes it has real hardware.
- A **type 1 hypervisor** runs directly on the hardware. Examples are VMware ESXi, Microsoft Hyper-V and KVM, which is built into the Linux kernel. Data centres use these.
- A **type 2 hypervisor** is an ordinary program that runs on a normal desktop operating system. Examples are Oracle VirtualBox and VMware Workstation. These are the usual choice for a personal lab.
- Modern CPUs help with virtualisation: **Intel VT-x** and **AMD-V**. It must be switched on in the firmware (BIOS/UEFI) of the host, or VMs will be slow or refuse to start.
- A VM gets a share of the host's resources. A sensible lab server uses 2 virtual CPUs, 2 GB of memory and 25 GB of disk. Disk space is usually **thin provisioned**: the file only grows as the guest writes data.
- Virtual **networking modes** decide who can reach the VM. **NAT** lets the VM reach the internet but hides it from your network. **Bridged** puts the VM on your network with its own address. **Host-only** connects the VM to the host and nothing else.

### In practice
- On a Linux host, check that the CPU offers hardware virtualisation (a number above 0 means yes):

```bash
grep -E -c '(vmx|svm)' /proc/cpuinfo
```

- Inside any Linux machine, find out whether it is a VM and which kind:

```bash
systemd-detect-virt
```

- For a first lab, pick one hypervisor and stay with it. VirtualBox runs on Windows, macOS (Intel) and Linux and is free. Apple silicon Macs need a hypervisor that supports that CPU, and the guest must be the ARM build of Ubuntu.

### Common mistakes
- Giving the VM too much memory. If the host runs out, everything slows down, including the VM.
- Leaving virtualisation switched off in the firmware, then wondering why the hypervisor reports an error.
- Choosing bridged networking on a public or shared network where you are not allowed to add devices.

### Key terms
- **Hypervisor**: software that creates and runs virtual machines.
- **Host and guest**: the physical computer and the operating system running inside the VM.
- **Thin provisioning**: a virtual disk that uses real space only as data is written.
- **NAT, bridged, host-only**: the three common ways to connect a VM to a network.

## Lesson 2: Download and verify an installation image

You install an operating system from an **ISO image**: a single file that holds the contents of an installation disc. Downloading it from the vendor's own site is the first step; proving that it arrived intact and unaltered is the second. Administrators do this every time, because a corrupted or tampered installer is a problem you want to catch before it runs.

### Key ideas
- Ubuntu Server is published by Canonical. Download the **live server** ISO for your CPU, for example `ubuntu-24.04.x-live-server-amd64.iso`, from the official Ubuntu release site. Use an **LTS** (long-term support) release for a lab you want to keep.
- A **checksum** (hash) is a fixed-length fingerprint of a file. If even one bit changes, the checksum changes. Ubuntu publishes SHA-256 checksums in a file called `SHA256SUMS` next to the ISO.
- A matching checksum proves the download is not corrupted. To prove the checksum file itself is genuine, Ubuntu also publishes `SHA256SUMS.gpg`, a **digital signature** you can check with GnuPG.
- Download over HTTPS from the official site, not from a forum link or a mirror you cannot identify.

### In practice
- Put the ISO, `SHA256SUMS` and `SHA256SUMS.gpg` in one folder and check the ISO on Linux or macOS (on macOS use `shasum -a 256 -c`):

```bash
sha256sum -c SHA256SUMS --ignore-missing
```

- A good result prints the ISO file name followed by `OK`.
- On Windows, print the hash in PowerShell and compare it with the published value:

```powershell
Get-FileHash .\ubuntu-24.04.x-live-server-amd64.iso -Algorithm SHA256
```

- Verify the signature on the checksum file. Ubuntu's own tutorial, "How to verify your Ubuntu download", lists the key to import and the exact steps:

```bash
gpg --keyid-format long --verify SHA256SUMS.gpg SHA256SUMS
```

### Common mistakes
- Skipping the check because the download "looks fine". A truncated ISO often fails halfway through installation, and the error will not say why.
- Comparing only the first few characters of the hash. Compare the whole string, or let `sha256sum -c` do it.
- Trusting a checksum shown on the same untrusted page as the download. The checksum has to come from the vendor.

### Key terms
- **ISO image**: a file containing the contents of an installation disc.
- **Checksum / hash**: a fingerprint of a file that changes if the file changes.
- **SHA-256**: the hash algorithm Ubuntu uses for its published checksums.
- **Digital signature**: proof that a file was published by the holder of a particular key.

## Lesson 3: Install Ubuntu Server step by step

Create a new VM, attach the ISO as its virtual optical drive, and start it. Ubuntu Server's installer is text based: you move with the arrow keys and Tab, and confirm with Enter. There is no desktop.

### Key ideas
- Create the VM with the type **Linux** and version **Ubuntu (64-bit)**, 2 CPUs, 2 GB memory and a 25 GB virtual disk. Boot it from the ISO.
- The installer asks, in order: language, keyboard layout, the type of install (choose the standard **Ubuntu Server**), network configuration, proxy, mirror, storage, and your profile.
- **Network:** with NAT or bridged networking the installer normally gets an address automatically from **DHCP**. Note it.
- **Storage:** the guided option uses the whole virtual disk. It sets up **LVM** by default, which you will study in the storage phase. Accept the defaults for the lab.
- **Profile:** you choose your name, the server's **hostname**, a username and a password. This account becomes your administrator account.
- **SSH:** tick **Install OpenSSH server**. This lets you log in remotely, which is how servers are managed in real life.
- When the installer finishes, choose **Reboot Now**. If it asks you to remove the installation medium, eject the ISO from the VM's virtual drive first, otherwise it boots the installer again.

### In practice
- After the reboot you see a text login prompt. Log in with the username you created. The password does not echo as you type; this is normal.
- Check what you installed:

```bash
cat /etc/os-release
hostnamectl
```

- Find the server's IP address in brief form:

```bash
ip -br address
```

- Write the hostname, username and IP address in a notes file. A build note is part of the job.

### Common mistakes
- Forgetting to tick the OpenSSH server option. You can install it later with `sudo apt install openssh-server`, but it is easier to get right now.
- Picking a weak password because "it is only a lab". Habits formed here follow you to production.
- Leaving the ISO attached and ending up back in the installer.

### Key terms
- **Hostname**: the name a machine calls itself on the network.
- **DHCP**: the service that hands out IP addresses automatically.
- **LVM**: Logical Volume Manager, a flexible way to divide disks.
- **OpenSSH server**: the service that accepts remote SSH logins.

## Lesson 4: First boot, updates and a non-root account

A freshly installed server is already out of date, and it has only the one account you made during installation. Before you do anything else, update it, make sure you work as a normal user rather than as `root`, and set up key-based SSH login.

### Key ideas
- **`root`** is the all-powerful account. On Ubuntu its password is locked by default, so you do not log in as root. Instead your administrator account uses **`sudo`** to run single commands with root rights, and every use is logged.
- On Ubuntu, members of the **`sudo` group** may use `sudo`. On Red Hat family systems the equivalent group is `wheel`.
- **`apt update`** refreshes the list of available packages. **`apt full-upgrade`** installs the updates. They are separate steps.
- A new kernel or core library only takes effect after a reboot. Ubuntu creates the file `/var/run/reboot-required` when one is needed.
- **SSH keys** replace passwords. You keep a private key on your own machine and place the matching public key on the server. The private key never leaves your machine.

### In practice
- Update the server, then reboot if required:

```bash
sudo apt update
sudo apt full-upgrade
ls /var/run/reboot-required
sudo reboot
```

- If you need another administrator account, for example for a teammate, create it and give it `sudo`:

```bash
sudo adduser alex
sudo usermod -aG sudo alex
```

- Make sure the SSH service is running. On Ubuntu its name is `ssh`:

```bash
systemctl status ssh
```

- From your host computer, generate a key and copy it to the server (replace the address with the one you noted):

```bash
ssh-keygen -t ed25519
ssh-copy-id student@192.0.2.10
ssh student@192.0.2.10
```

- If the VM uses NAT, your host cannot reach the guest's address directly. Add a **port forwarding** rule in the hypervisor (for example host port 2222 to guest port 22) and connect with `ssh -p 2222 student@127.0.0.1`.

### Common mistakes
- Running `sudo apt upgrade` without `apt update` first, and installing from an old package list.
- Logging in or working as `root` "to save typing sudo". One typo then has no safety net.
- Losing the private key, or copying it to the server. Only the public key (`.pub`) goes on the server.
- Using `adduser` and `usermod` as someone without `sudo`. They need root rights.

### Key terms
- **root**: the superuser account with unrestricted access.
- **sudo**: runs one command with another user's rights, normally root's.
- **Package list**: the index of software the system can install; refreshed by `apt update`.
- **SSH key pair**: a private key you keep and a public key you share.

## Lesson 5: Snapshots, clones and rebuilding your lab

A lab is only useful if you can wreck it and get it back. Hypervisors give you two tools for this: snapshots and clones. Use them before every risky change.

### Key ideas
- A **snapshot** saves the state of a VM at one moment: its disk and, optionally, its memory. You can **revert** to it later and everything done since is undone.
- A snapshot is **not a backup**. It usually depends on the original disk file, lives on the same storage, and long chains of snapshots slow the VM down. Delete snapshots you no longer need.
- A **clone** is an independent copy of a VM. A **full clone** copies the whole disk. A **linked clone** shares a base disk and saves space but depends on it.
- A clone starts as an exact duplicate, so it has the same hostname, the same SSH host keys and the same machine ID. Two machines with the same identity on one network cause confusing problems.
- A good routine: finish the install, update, set up SSH, shut the VM down, take a snapshot named **clean-install**, and write down what it contains.
- If you have broken the machine beyond repair, it is often faster to revert or rebuild than to troubleshoot. Rebuilding quickly is a real administration skill.

### In practice
- In VirtualBox, take, list and restore a snapshot from the command line (the VM must be powered off to restore):

```bash
VBoxManage snapshot "ubuntu-lab" take clean-install
VBoxManage snapshot "ubuntu-lab" list
VBoxManage snapshot "ubuntu-lab" restore clean-install
```

- With KVM and libvirt the equivalent commands are:

```bash
virsh snapshot-create-as ubuntu-lab clean-install
virsh snapshot-list ubuntu-lab
virsh snapshot-revert ubuntu-lab clean-install
```

- After cloning an Ubuntu VM, give the clone its own hostname and fresh SSH host keys:

```bash
sudo hostnamectl set-hostname lab-02
sudo rm /etc/ssh/ssh_host_*
sudo dpkg-reconfigure openssh-server
```

- Most graphical hypervisors offer the same functions in their snapshot and clone menus, if you prefer them.

### Common mistakes
- Taking a snapshot of an unpatched, half-configured machine and then calling it "clean".
- Treating snapshots as backups, then losing the disk file and with it every snapshot.
- Booting a clone next to the original without changing the hostname or SSH host keys.
- Never deleting old snapshots, until the disk is full.

### Key terms
- **Snapshot**: a saved point-in-time state of a VM that you can revert to.
- **Revert / restore**: return a VM to a snapshot.
- **Clone**: an independent copy of a VM; full or linked.
- **SSH host key**: the key that identifies a server to SSH clients.
