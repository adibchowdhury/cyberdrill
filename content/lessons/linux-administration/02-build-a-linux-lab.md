# Module 2: Build a Linux Lab

You learn Linux by breaking things, and you should never do that on a machine anyone depends on. In this module you build a disposable Linux server on your own computer, install Ubuntu Server on it, make it safe to use, and take a snapshot so you can undo any mistake in seconds. Every later module assumes you have this lab.

## Lesson 1: Virtualisation basics: hypervisors and VMs

Imagine you want to practise Linux administration but you only own one laptop, and it runs Windows or macOS. You could wipe it and install Linux, but then your everyday work is gone, and a single bad command could leave you with a computer that will not start. Virtualisation solves this. It lets you run a second, complete computer inside a window on your existing one, and throw it away when you are done. By the end of this lesson you should be able to explain how that works, choose a sensible set-up for a lab, and check that your own computer can do it.

### The problem: one computer, many machines

A **virtual machine** (VM) is a complete computer simulated in software. It has a virtual processor, virtual memory, a virtual disk and a virtual network card, and it runs its own operating system exactly as a real computer would. The operating system inside cannot tell the difference. The program that creates and runs VMs is called a **hypervisor**.

Two words keep the picture clear. The real computer you sit at is the **host**. The operating system running inside the VM is the **guest**. If you run Ubuntu in a window on a Windows laptop, Windows is the host and Ubuntu is the guest. The virtual disk is usually just one large file on the host, which is why a VM is so easy to copy, back up or delete.

Follow the layers in the diagram: hardware at the bottom, the host and hypervisor above it, and one or more guests on top. Notice that each guest sees only the slice of CPU, memory and disk that the hypervisor gives it.

{{visual:linux-lab-layout}}

### Two kinds of hypervisor

A **type 1 hypervisor** runs directly on the physical hardware and has no ordinary operating system underneath it. VMware ESXi, Microsoft Hyper-V and KVM (which is built into the Linux kernel) work this way. Data centres use them because they are efficient and can run dozens of VMs on one server.

A **type 2 hypervisor** is an ordinary program that you install on a desktop operating system, in the same way as a web browser. Oracle VirtualBox and VMware Workstation are examples. There is an extra layer between the guest and the hardware, so it is a little slower, but you can install it in minutes. This is the usual choice for a personal lab, and the one this module assumes. The exact menus differ between products, but the ideas and the order of the steps are the same.

### What the CPU has to provide

Running a whole operating system inside another one would be painfully slow if the hypervisor had to imitate every processor instruction. Modern CPUs help: Intel calls its feature **VT-x** and AMD calls its feature **AMD-V**. With it, the guest's instructions run directly on the real processor, and the hypervisor only steps in when the guest tries something sensitive such as talking to hardware.

The feature must also be switched on in the computer's firmware (the BIOS or UEFI settings you reach when it starts). Many computers ship with it off. If it is off, the hypervisor either refuses to start a 64-bit VM or runs it so slowly that it is unusable. The error message usually mentions "VT-x" or "hardware virtualisation", and the fix is to restart into the firmware settings and enable it. On Windows, other features such as Hyper-V can also claim the hardware, so a message about VT-x being "in use" means checking for those.

### How much to give the VM

A VM only gets what you assign it, taken from the host. A sensible lab server uses 2 virtual CPUs, 2 GB of memory and a 25 GB disk. That is enough for everything in this path, and small enough that your host stays responsive. If you assign too much memory, the host itself runs short, starts swapping to disk, and everything slows down, including the VM.

The disk is normally **thin provisioned**. You tell the hypervisor the disk is 25 GB, but the file on the host starts tiny and grows only as the guest writes data. That is convenient, but remember the file will not shrink on its own when you delete things inside the guest, so a lab that has been used for months can take more host space than you expect.

### How the VM connects to a network

You also choose how the VM's virtual network card connects to the world. There are three common modes, and they trade convenience against isolation.

| Mode | The VM can reach the internet | Other machines can reach the VM | Typical use |
| --- | --- | --- | --- |
| NAT | Yes | No, unless you add port forwarding | The safe default for a lab |
| Bridged | Yes | Yes, it gets its own address on your network | Making the VM look like a real server on your network |
| Host-only | No | Only the host | A private network between you and the VM |

With **NAT** (network address translation), the VM sits behind the host as if it were behind a home router. It can download updates, but nothing outside can start a connection to it. **Bridged** networking puts the VM directly on your network, where your router hands it its own address. **Host-only** connects the VM to the host and nothing else, which is useful for experiments you want kept off the internet. A later lesson shows how to reach a NAT-ed VM with port forwarding.

### In practice

- On a Linux host, check that the CPU offers hardware virtualisation. The command counts lines in the CPU information that mention the Intel (`vmx`) or AMD (`svm`) flag. A number above 0 means yes:

```bash
grep -E -c '(vmx|svm)' /proc/cpuinfo
```

- Inside any Linux machine, find out whether it is a VM and which kind. The command prints a name such as `oracle`, `kvm` or `vmware`, or `none` on real hardware:

```bash
systemd-detect-virt
```

- For a first lab, pick one hypervisor and stay with it. VirtualBox runs on Windows, macOS (Intel and Apple silicon) and Linux and is free. On an Apple silicon Mac a VM can only run ARM guests, so you must download the ARM (arm64) build of Ubuntu Server instead of the amd64 one.

### Common mistakes

- Giving the VM too much memory. If the host runs out, everything slows down, including the VM.
- Leaving virtualisation switched off in the firmware, then wondering why the hypervisor reports an error.
- Choosing bridged networking on a public or shared network where you are not allowed to add devices.

### Key ideas

- The host is the real computer and the guest is the operating system inside the VM, which believes it has real hardware.
- A type 1 hypervisor runs on the hardware and is used in data centres. A type 2 hypervisor is a normal program and is the usual choice for a personal lab.
- Hardware virtualisation (Intel VT-x, AMD-V) must be switched on in the firmware.
- A lab server needs about 2 virtual CPUs, 2 GB of memory and a thin-provisioned 25 GB disk.
- NAT, bridged and host-only networking decide who can reach the VM.

### Key terms

- **Hypervisor**: software that creates and runs virtual machines.
- **Host and guest**: the physical computer and the operating system running inside the VM.
- **Thin provisioning**: a virtual disk that uses real space only as data is written.
- **NAT, bridged, host-only**: the three common ways to connect a VM to a network.

## Lesson 2: Download and verify an installation image

Before you can install an operating system you need its installer, and an installer is the most trusted program you will ever run: it writes to your disk with full control of the machine. If a download is damaged or has been replaced by someone else's version, you want to find out before you run it, not after. This lesson shows where to get the Ubuntu Server installer and how to prove that the file is intact and genuine. Administrators do this every time, and the same two checks apply to almost any software you download.

### What an ISO image is

You install an operating system from an **ISO image**: a single file that holds the exact contents of an installation disc. In the days of physical media you would burn it to a DVD. In a VM you do not need a disc at all, because the hypervisor can present the file to the guest as if it were a virtual disc in a virtual drive.

Ubuntu Server is published by Canonical. You want the **live server** ISO for your CPU type, which has a name such as `ubuntu-24.04.x-live-server-amd64.iso`, where the `x` is the point release. The `amd64` part means 64-bit PCs, including Intel ones. Choose an **LTS** release (long-term support). LTS releases come out every two years, receive security updates for five years on the standard support, and are what servers in production run, so a lab built on one stays useful for a long time. Download over HTTPS from the official Ubuntu site, never from a forum link or a mirror you cannot identify.

### Why a download can be wrong

Two different things can go wrong, and the checks are aimed at each. First, the file can simply be damaged. A dropped connection or a flaky disk can leave you with a file that is a few kilobytes short or has a flipped bit. A damaged installer often fails halfway through the installation with an error that does not say why, which wastes an hour.

Second, the file can be deliberately altered. If an attacker could place a modified installer where you download it, it could contain a hidden back door that you would then install on every machine you build. This is rare for official sites, but it is the reason administrators do not simply trust a file because it arrived.

### Checking the file with a checksum

A **checksum**, also called a hash, is a fixed-length fingerprint calculated from the contents of a file. Calculating it is quick and one-way: you cannot rebuild the file from the fingerprint, but if even a single bit of the file changes, the fingerprint changes completely. Ubuntu uses the **SHA-256** algorithm and publishes the correct fingerprint of every ISO in a file called `SHA256SUMS` in the same release folder as the ISO.

So the check is simple: calculate the fingerprint of the file you downloaded and compare it with the published one. If they match, the download is complete and identical to what Ubuntu published. If they differ, delete the file and download it again. You should compare the whole string, not the first few characters. On Linux and macOS the tool `sha256sum` does the comparison for you, reading the list in `SHA256SUMS` and reporting `OK` or `FAILED` for each file it finds.

### Checking that the checksum itself is genuine

There is a gap in that logic. If an attacker can replace the ISO, they might be able to replace `SHA256SUMS` too, and then the two would match perfectly. The checksum only helps if you know it really came from Canonical.

That is what the **digital signature** is for. Ubuntu publishes `SHA256SUMS.gpg`, a signature on the checksum file made with Canonical's private key. You verify it with GnuPG (`gpg`), using the matching public key, which you can import from the Ubuntu key server. If the signature is valid, the checksum file has not been changed since Canonical signed it, and therefore the ISO that matches it is genuine. Ubuntu's own tutorial, "How to verify your Ubuntu download", lists the key to import and the exact steps, and it is worth following the first time. For a throwaway lab many people stop at the checksum, but practising the full check builds a habit you will need for real servers.

What you do when the check fails matters as much as the check. A mismatch means the file you hold is not the file Ubuntu published, so do not try the installer "just to see". Delete the file, download it again, and compare once more. If it fails a second time on a different network, stop and look at where you are downloading from. Also make sure the checksum you compare against belongs to the same release: the folder for 24.04 and the folder for 22.04 each have their own `SHA256SUMS`, and comparing against the wrong one produces a mismatch for a perfectly good download.

### In practice

- Put the ISO, `SHA256SUMS` and `SHA256SUMS.gpg` in one folder. On Linux, check the ISO against the list. `--ignore-missing` stops it complaining about the other Ubuntu files named in the list that you did not download. On macOS use `shasum -a 256 -c` instead:

```bash
sha256sum -c SHA256SUMS --ignore-missing
```

- A good result prints the ISO file name followed by `OK`. Anything else means download it again.
- On Windows, print the hash in PowerShell and compare it by eye with the value in `SHA256SUMS`:

```powershell
Get-FileHash .\ubuntu-24.04.x-live-server-amd64.iso -Algorithm SHA256
```

- Verify the signature on the checksum file once you have imported Canonical's public key as the tutorial describes. `--keyid-format long` shows the full key ID so you can compare it with the published one. A line saying "Good signature" is what you want:

```bash
gpg --keyid-format long --verify SHA256SUMS.gpg SHA256SUMS
```

### Common mistakes

- Skipping the check because the download "looks fine". A truncated ISO often fails halfway through installation, and the error will not say why.
- Comparing only the first few characters of the hash. Compare the whole string, or let `sha256sum -c` do it.
- Trusting a checksum shown on the same untrusted page as the download. The checksum has to come from the vendor.

### Key ideas

- An ISO image is one file holding the contents of an installation disc, and a VM can use it as a virtual disc.
- Downloads can be damaged by accident or altered on purpose, and both are caught before you run the installer.
- A SHA-256 checksum proves the file is complete. A matching value means the file is identical to the one published.
- A signature on the checksum file proves the checksum really came from the vendor.

### Key terms

- **ISO image**: a file containing the contents of an installation disc.
- **Checksum / hash**: a fingerprint of a file that changes if the file changes.
- **SHA-256**: the hash algorithm Ubuntu uses for its published checksums.
- **Digital signature**: proof that a file was published by the holder of a particular key.

## Lesson 3: Install Ubuntu Server step by step

With a verified ISO and a hypervisor, you can build the server. This lesson walks through creating the VM and answering the installer's questions in order, explaining what each answer means, so that you end up with a machine you understand rather than one where you pressed Enter through every screen. Ubuntu Server has no desktop: the installer is text based, and the finished system is a text login prompt. That is deliberate, because real servers are managed from the command line.

### Creating the virtual machine

Start by creating a new VM in your hypervisor. Give it a name such as `ubuntu-lab`, set the type to **Linux** and the version to **Ubuntu (64-bit)**, and assign 2 CPUs, 2 GB of memory and a 25 GB virtual disk, as in the first lesson. Then attach the ISO file as the VM's virtual optical drive and start the machine. It boots from the ISO, just as a physical server would boot from a disc, and the installer appears.

The installer is driven with the keyboard. You move between options with the arrow keys and Tab, select with Space where there is a tick box, and confirm with Enter. If you are unsure of any screen, the defaults are safe for a lab.

### The questions the installer asks

The installer asks its questions in a fixed order. It helps to know what each one is for.

First come the language and the keyboard layout. Choose the layout of the keyboard you are actually using, because it affects which characters you get when you type your password. Next is the type of install: choose the standard **Ubuntu Server**, not the minimised version, which leaves out tools you will want.

Then comes the network. If the VM uses NAT or bridged networking, the installer normally gets an address automatically from **DHCP**, the service that hands out IP addresses to machines when they join a network. Make a note of the address it shows. After that the installer asks about a proxy and a mirror (the server it downloads packages from). Leave both at their defaults unless your network requires otherwise.

### Storage and the profile

The storage screen decides how the virtual disk is divided. The guided option uses the whole disk and, by default, sets up **LVM**, the Logical Volume Manager, which lets you resize volumes later without reinstalling. You will study LVM in the storage phase of this path, so for now accept the defaults. The installer shows a summary and asks you to confirm before it writes anything. Since this is a virtual disk, you cannot lose anything real.

The profile screen creates your first account. You choose your name, the server's **hostname** (the name the machine calls itself on the network, such as `lab-01`), a username and a password. This account becomes your administrator account, with permission to use `sudo`, which the next lesson explains. Pick a proper password even though it is only a lab, because the habit follows you into production.

Last, the installer offers to install the **OpenSSH server**. Tick it. SSH, the Secure Shell, lets you log in to the server remotely over the network, and it is how nearly all Linux servers are managed in real life. With it, you can work from a normal terminal window on your host instead of the cramped VM console. Skip the optional extra software list for now.

### Finishing and the first login

The installer then copies the system onto the disk, which takes a few minutes, and downloads available updates. When it finishes, choose **Reboot Now**. At that point it may ask you to remove the installation medium. In the hypervisor, eject the ISO from the VM's virtual drive first. If you leave it attached, the VM boots the installer again and you will think the install failed.

After the reboot you see a text login prompt. Type the username and press Enter, then type the password. Do not worry that nothing appears while you type the password: Linux deliberately shows no characters at all, not even stars, so that nobody looking over your shoulder can count them. When you log in successfully you land at a prompt in your home directory.

It helps to know what the storage step actually builds, because you will meet the result again. On a virtual disk the guided option creates a small partition for the boot loader, a separate partition for `/boot` where the kernel files live, and one large partition handed to LVM. Inside LVM it creates a volume group and a logical volume for the root file system, `/`. By default the installer does not use all of the volume group, so there is free space left to grow the root volume later. That detail is deliberate, and it is the reason LVM can enlarge a file system while the server runs. For the lab you do not need to change any of this, but looking at the summary screen before you confirm teaches you what a normal Linux disk layout looks like.

### In practice

- Check what you installed. `/etc/os-release` holds the name and version of the operating system, and `hostnamectl` summarises the hostname, the version and whether it is virtual:

```bash
cat /etc/os-release
hostnamectl
```

- Find the server's IP address in brief form. `-br` makes `ip` print one short line per network interface. Look for the line whose state is `UP` and note its address, for example `192.0.2.10/24`:

```bash
ip -br address
```

- Write the hostname, username and IP address in a notes file. A build note is part of the job, and you will need that address to connect over SSH.

### Common mistakes

- Forgetting to tick the OpenSSH server option. You can install it later with `sudo apt install openssh-server`, but it is easier to get right now.
- Picking a weak password because "it is only a lab". Habits formed here follow you to production.
- Leaving the ISO attached and ending up back in the installer.

### Key ideas

- Create the VM as Linux, Ubuntu 64-bit, with 2 CPUs, 2 GB memory and 25 GB disk, and boot it from the ISO.
- The installer asks about language, keyboard, install type, network, proxy, mirror, storage and profile, in that order.
- DHCP normally supplies the address, and the default guided storage with LVM is fine for a lab.
- Your first account becomes the administrator, and OpenSSH server should be ticked so you can log in remotely.
- Eject the ISO when the installer finishes, then log in and check the system.

### Key terms

- **Hostname**: the name a machine calls itself on the network.
- **DHCP**: the service that hands out IP addresses automatically.
- **LVM**: Logical Volume Manager, a flexible way to divide disks.
- **OpenSSH server**: the service that accepts remote SSH logins.

## Lesson 4: First boot, updates and a non-root account

A freshly installed server is already out of date, because the installer was built weeks or months ago, and it has only the one account you created. Before you do anything else you should bring it up to date, understand how administrator rights work, and set up a safer way to log in than a typed password. This lesson covers all three, and they are habits you will repeat on every server you ever build.

### Why you do not work as root

Every Linux system has a **root** account, the superuser, which can do anything: read every file, delete the whole system, change any setting. That power is the problem. If you work as root and mistype a command, there is no safety net, and malware that runs as root can take over the whole machine.

So on Ubuntu, you do not log in as root at all. Its password is locked. Instead your administrator account uses **`sudo`** (short for "superuser do"), which runs a single command with root's rights and then returns you to being an ordinary user. You type `sudo` in front of the command that needs it, enter your own password, and every use is recorded in the system log. That gives you two benefits: you only hold root power for the moment you need it, and there is a record of who did what. Members of the **`sudo` group** may use it on Ubuntu. On Red Hat family systems the equivalent group is called `wheel`.

### Updating the system

Updating is two separate steps, and beginners often confuse them. Ubuntu installs software from **packages**, which are fetched from online repositories. Your server keeps a local index of what packages are available, called the **package list**. The command `apt update` only refreshes that index. It installs nothing. The command `apt full-upgrade` then compares the installed packages with the index and installs the newer versions. If you skip `apt update`, the upgrade works from an old list and may miss or fetch the wrong versions.

Some updates, such as a new kernel or a core library, do not take effect until the machine restarts, because the old version is still loaded in memory. Ubuntu creates the file `/var/run/reboot-required` when this applies. If `ls` finds that file, reboot. On a production server you would schedule the reboot out of hours, but in the lab you can do it straight away.

### Adding another administrator

Sometimes a teammate needs their own account. Create it with `adduser`, which asks for a password and a few optional details, and then add it to the `sudo` group with `usermod`. The `-aG` options mean "append to this group": without `-a`, `usermod -G` would replace all of the user's existing groups, which is a classic way to lock someone out. Both commands change the system's accounts, so they themselves need `sudo`.

Putting a key on the server is only half of the improvement. As long as password logins are still allowed, a bot can keep guessing passwords whether or not you use a key. Once your key login works, administrators normally turn password logins off by setting `PasswordAuthentication no` in the SSH server's configuration and reloading the service. Do this only after you have tested the key from a second terminal and left your first session open, because if the key does not work, you will have locked yourself out of the server. In a lab this is recoverable with the VM console, but practising the careful order of test first, disable second is worth it.

### Logging in with SSH keys

Typed passwords can be guessed, and automated bots keep trying guesses against any server that is reachable from the internet. **SSH keys** are the standard replacement. You generate a **key pair**: a private key that stays on your own computer and a public key that you copy to the server. When you connect, the server challenges your computer to prove it holds the private key, and your computer answers without ever sending the key itself. Someone who steals the public key learns nothing useful, which is why it is safe to put on any number of servers. The private key must never leave your machine.

The key type `ed25519` is a modern, short and strong choice. `ssh-keygen` creates the pair and asks you for an optional passphrase that protects the private key on disk. `ssh-copy-id` then appends your public key to the file `~/.ssh/authorized_keys` on the server, which is the list of keys allowed to log in as that user.

If the VM uses NAT, your host cannot reach the guest's address directly, because NAT hides it. The hypervisor can **port forward**: you add a rule that sends connections arriving at one port on the host to port 22 (the SSH port) on the guest. For example, host port 2222 to guest port 22, after which you connect to `127.0.0.1` on port 2222.

### In practice

- Update the server, then reboot if the reboot-required file exists:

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

- Make sure the SSH service is running. On Ubuntu its name is `ssh`. The status line should say `active (running)`:

```bash
systemctl status ssh
```

- From your host computer, generate a key and copy it to the server (replace the address with the one you noted). After `ssh-copy-id`, the final command logs in without asking for the account password:

```bash
ssh-keygen -t ed25519
ssh-copy-id student@192.0.2.10
ssh student@192.0.2.10
```

- With NAT and the port forward described above, connect with `-p` to name the port:

```bash
ssh -p 2222 student@127.0.0.1
```

### Common mistakes

- Running `sudo apt upgrade` without `apt update` first, and installing from an old package list.
- Logging in or working as `root` "to save typing sudo". One typo then has no safety net.
- Losing the private key, or copying it to the server. Only the public key (`.pub`) goes on the server.
- Using `adduser` and `usermod` as someone without `sudo`. They need root rights.

### Key ideas

- Root can do anything, so you work as a normal user and use `sudo` for single commands, which are logged.
- `apt update` refreshes the package list and `apt full-upgrade` installs the updates. Reboot if `/var/run/reboot-required` exists.
- Add an administrator by creating the user and appending it to the `sudo` group with `usermod -aG`.
- SSH keys replace passwords. The private key stays with you and the public key goes on the server.
- NAT needs a port forward before the host can reach the guest.

### Key terms

- **root**: the superuser account with unrestricted access.
- **sudo**: runs one command with another user's rights, normally root's.
- **Package list**: the index of software the system can install; refreshed by `apt update`.
- **SSH key pair**: a private key you keep and a public key you share.

## Lesson 5: Snapshots, clones and rebuilding your lab

A lab is only useful if you can wreck it and get it back. The whole point of building one is that you can try the dangerous commands: delete system files, break the network, lock yourself out. This lesson covers the two hypervisor features that make that safe, snapshots and clones, and the discipline of using them before every risky change. It also explains why rebuilding quickly is itself a valuable administrator skill.

### Snapshots: a save point for a VM

A **snapshot** records the state of a VM at one moment: its disk, and optionally its memory. Think of it as a save point in a game. You carry on working, and if you ruin the machine, you **revert** to the snapshot and everything done since is undone, in seconds, as if it never happened.

The best routine is to build the machine, update it, set up SSH, shut the VM down, and take a snapshot named **clean-install**, with a short note of what it contains. Taking it while the VM is powered off avoids saving half-written data. Then, before every new experiment, take another snapshot with a descriptive name such as `before-firewall-test`. When you finish a module, you can go back to `clean-install` and start the next one fresh.

### Why a snapshot is not a backup

It is tempting to think of snapshots as backups, and that is a mistake with real consequences. Most hypervisors implement a snapshot by freezing the original disk file and sending all new writes to a separate file. The snapshot therefore depends on the original file. It lives on the same storage as the VM, so if that disk fails, you lose the machine and every snapshot together.

Snapshots also have a cost. Each one adds another layer that the hypervisor has to look through when it reads, so long chains of them slow the VM down, and the extra files keep growing and take up host disk space. Delete snapshots you no longer need. Keep real backups of anything you cannot afford to lose, copied to a different disk.

### Clones: a second machine from the first

A **clone** is an independent copy of a VM. A **full clone** copies the whole disk and shares nothing with the original, so it takes more space but is safe to move or delete the original. A **linked clone** shares a base disk with its parent and stores only the differences. It is much quicker and smaller, but it depends on the parent, so you must not delete the parent.

Clones are how you build a small network of servers for later modules: install once, then clone as many times as you need. But a clone begins as an exact duplicate, which includes things that must be unique. It has the same hostname, the same **SSH host keys** (the keys that identify a server to SSH clients), and the same machine ID. Two machines on one network sharing an identity cause confusing problems: your SSH client may warn that the server's key has changed, and tools that identify machines by hostname or machine ID may treat the two as one.

### Rebuilding as a skill

If you have broken the machine beyond repair, it is often faster to revert to a snapshot or rebuild than to work out what went wrong. Experienced administrators do exactly this with test machines. A fast rebuild, from a known-good snapshot or a documented install, is a skill that matters in real work, because servers in production are increasingly treated as replaceable rather than repaired by hand. Writing down what you did the first time is what makes the second build take ten minutes.

Here is how this looks over one afternoon with a lab server called `lab-01`. You finish the install and updates, then shut down and take `clean-install`. You start the next exercise, which edits the firewall rules, and first take `before-firewall`. Halfway through you lock yourself out of the VM over SSH. Instead of puzzling over the rules, you revert to `before-firewall`, and you are back at the working state in seconds, with only your notes about what failed. When the exercise is complete and you are happy with it, you delete `before-firewall` because it has done its job. The `clean-install` snapshot stays as the starting point for the next module.

One detail is worth knowing: a snapshot taken while the VM is running can include its memory, so reverting resumes the machine exactly where it was, with programs still open. That is convenient for short experiments. A snapshot of a powered-off VM contains only the disk, and the machine boots normally when you revert. For a long-lived starting point such as `clean-install`, the powered-off kind is the cleaner choice.

### In practice

- In VirtualBox, take, list and restore a snapshot from the command line. Power the VM off before you restore, because restoring throws away its current state:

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

- After cloning an Ubuntu VM, give the clone its own hostname, then delete its copied SSH host keys and generate new ones. The first command sets a new name, the second removes the old keys and the third creates fresh ones:

```bash
sudo hostnamectl set-hostname lab-02
sudo rm /etc/ssh/ssh_host_*
sudo dpkg-reconfigure openssh-server
```

- The clone also copies the machine ID, stored in `/etc/machine-id`. systemd treats an empty file as a request to create a new ID at the next boot, so empty the file on the clone and restart it, then print the file to see the new value:

```bash
sudo truncate -s 0 /etc/machine-id
sudo reboot
cat /etc/machine-id
```

- Most graphical hypervisors offer the same functions in their snapshot and clone menus, if you prefer them.

### Common mistakes

- Taking a snapshot of an unpatched, half-configured machine and then calling it "clean".
- Treating snapshots as backups, then losing the disk file and with it every snapshot.
- Booting a clone next to the original without changing the hostname or SSH host keys.
- Never deleting old snapshots, until the disk is full.

### Key ideas

- A snapshot saves a VM's state so you can revert, and you should take one before every risky change.
- A snapshot is not a backup: it depends on the original disk and sits on the same storage.
- A full clone is independent. A linked clone is smaller but depends on its parent.
- A clone starts with the same hostname and SSH host keys, so give it its own identity.
- Rebuilding quickly from a known-good state is a real administration skill.

### Key terms

- **Snapshot**: a saved point-in-time state of a VM that you can revert to.
- **Revert / restore**: return a VM to a snapshot.
- **Clone**: an independent copy of a VM; full or linked.
- **SSH host key**: the key that identifies a server to SSH clients.
