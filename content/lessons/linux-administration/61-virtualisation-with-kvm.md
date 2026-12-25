# Module 61: Virtualisation with KVM

Virtual machines let one physical server run many isolated systems, each with its own kernel. On Linux the built-in answer is KVM, managed through libvirt. This module covers how KVM works and how to check a host for it, creating VMs with `virt-install`, managing them with `virsh`, giving them disks and networks, and taking snapshots and clones.

## Lesson 1: Hypervisors and KVM

Your team needs a place to test a web application on three different Linux releases before Friday's change window. Buying three servers makes no sense, and installing three operating systems on one machine at once is impossible, because an operating system expects to own the hardware. Virtualisation solves this: software sits between the hardware and several operating systems and lets each of them believe it has a whole computer to itself. By the end of this lesson you will know what that software is on Linux, what it needs from the hardware, how its pieces fit together, and how to check whether a server can run virtual machines at all.

### The problem a hypervisor solves

An operating system's kernel assumes it is in charge. It talks directly to the processor, decides which memory belongs to whom, and sends commands straight to disks and network cards. If you start a second kernel on the same machine, the two fight over the same memory and devices, and both crash.

A **hypervisor** is the software that prevents this fight. It divides the **host**, the physical machine, into several **virtual machines** (VMs). Each VM, also called a **guest**, gets a share of the CPU time, a slice of the memory, its own virtual disk and its own virtual network card. The guest runs a complete operating system with its own kernel and never learns that the hardware is shared. In our example, the host is a server called `kvm01`, and the three guests are test machines running three Linux releases.

That separate kernel is what makes a VM different from a container. A container shares the host's kernel and only separates what a program can see. A VM has its own kernel, so a crash or a compromise inside the guest has to get through the hypervisor before it can touch the host. Choose a VM when you need a different operating system, a different kernel version, or a stronger boundary. Choose a container when you want lightweight packaging of one application.

### How KVM, QEMU and libvirt fit together

On Linux, virtualisation is built from three layers, and administrators often use their names as if they were one product. They are not.

**KVM** (Kernel-based Virtual Machine) is a part of the Linux kernel itself. It turns the kernel into a hypervisor by using features that modern processors provide for exactly this job. On Intel processors the feature is called VT-x and shows up as the `vmx` flag. On AMD processors it is AMD-V and shows up as the `svm` flag. With these features, the guest's instructions run directly on the real CPU, and the processor hands control back to the kernel only when the guest does something that needs supervision, such as touching a device. That is why guests run at close to native speed. KVM appears to programs as the device file `/dev/kvm`.

KVM only handles the processor and memory. A guest also expects a disk controller, a network card and a display. **QEMU** is the program that provides those. Each running VM is one QEMU process on the host, and QEMU presents the virtual hardware to the guest. Without KVM, QEMU can still run a guest by emulating the processor in software, but that is many times slower. With KVM underneath, QEMU only emulates devices.

Starting a QEMU process by hand means typing a very long command line of devices and options. **libvirt** is the management layer that removes that burden. It stores each VM's definition as an XML file, starts and stops the QEMU processes, and offers one programming interface that several tools share. You will use two of them in this module: `virt-install` creates VMs and `virsh` manages them. A graphical tool, `virt-manager`, uses the same interface. The libvirt service runs as `libvirtd`, or, on newer releases, as a set of smaller daemons such as `virtqemud` that start on demand. Enabling `libvirtd` still works on the releases covered here, but check your distribution's documentation if the unit is missing.

So the chain is: you run `virsh`, libvirt starts QEMU, and QEMU uses KVM to run the guest on the CPU.

### Checking that a host can run VMs

Before you install anything, confirm that the processor offers the feature and that firmware has not switched it off. Many servers ship with virtualisation disabled in the BIOS or UEFI settings, and no software setting can override that.

The first test counts the processor flags. A result of zero means no support, or support that is switched off:

```bash
grep -E -c '(vmx|svm)' /proc/cpuinfo
```

The count is the number of logical CPUs that show the flag, so on `kvm01` with 16 logical CPUs you expect `16`. Next, check that the kernel loaded the KVM modules and created the device file:

```bash
lsmod | grep kvm
ls -l /dev/kvm
```

You should see `kvm` together with `kvm_intel` or `kvm_amd`, and a device file `/dev/kvm` owned by `root` with group `kvm`. If the flags exist but `/dev/kvm` does not, virtualisation is most likely turned off in firmware. libvirt also ships a one-command check, `virt-host-validate qemu`, which prints PASS or FAIL lines for the processor, the device file and related kernel features, and says what to fix when one fails.

Servers that are themselves virtual machines, such as a cloud instance or a lab VM, will not have `/dev/kvm` unless the outer hypervisor passes the processor feature through. This is called **nested virtualisation**, and it has to be switched on at the outer layer. Lab environments often need this setting before the exercises in this module work.

### Installing and starting the stack

Install the packages from your distribution. On Ubuntu and Debian:

```bash
sudo apt install qemu-kvm libvirt-daemon-system libvirt-clients virtinst
```

On RHEL and its relatives:

```bash
sudo dnf install qemu-kvm libvirt virt-install
```

Then enable and start the service, and confirm that it answers:

```bash
sudo systemctl enable --now libvirtd
sudo virsh list --all
```

An empty table with the headings `Id`, `Name` and `State` is a good result: the service works and there are no VMs yet. Everything libvirt manages for the whole host lives behind the connection called `qemu:///system`. Run as root, or through `sudo`, `virsh` uses it. A normal user who runs `virsh` without `sudo` connects to a separate per-user connection, `qemu:///session`, which has its own empty list of VMs. This is the cause of the classic "my VM vanished" confusion, and Lesson 3 returns to it. To manage system VMs without typing `sudo`, add your account to the `libvirt` group (on some Ubuntu releases the group is called `libvirtd`) and sign in again. Group membership only grants permission to use the system connection. It does not always make it the default, so if `virsh list --all` is still empty, name the connection with `virsh -c qemu:///system` or set the `LIBVIRT_DEFAULT_URI` environment variable to `qemu:///system`.

### In practice

- You are asked whether a spare server can host test VMs. Run `grep -E -c '(vmx|svm)' /proc/cpuinfo`, then `ls -l /dev/kvm`. A count above zero but no device file points to firmware settings, so you ask whoever has console access to enable VT-x or AMD-V rather than reinstalling anything.
- A colleague says KVM "does not work" in their lab VM. `virt-host-validate qemu` reports that hardware virtualisation is unavailable. The fix is on the outer hypervisor, where nested virtualisation has to be enabled.
- After installing the packages, `sudo virsh list --all` prints an empty table. That confirms the daemon is running and ready for the first VM.

### Common mistakes

- Not enabling virtualisation in the BIOS or UEFI, so `/dev/kvm` does not exist.
- Expecting KVM to work inside another VM without nested virtualisation turned on.
- Confusing the user connection (`qemu:///session`) with the system connection (`qemu:///system`), then not seeing the VMs created in the other one.
- Giving every guest more memory than the host can spare, leaving too little for the host itself.

### Key ideas

- A hypervisor divides a host's CPU, memory, storage and network among guests, and every guest runs its own kernel.
- KVM is the kernel's hypervisor feature and needs Intel VT-x (`vmx`) or AMD-V (`svm`) enabled in firmware. QEMU emulates the devices, and libvirt manages the VMs.
- `virsh` and `virt-install` talk to libvirt, which starts QEMU, which uses KVM to run the guest at close to native speed.
- Check support with `/proc/cpuinfo`, `lsmod`, `/dev/kvm` and `virt-host-validate qemu`.

### Key terms

- **Hypervisor**: software that runs virtual machines.
- **Host**: the physical machine that runs the hypervisor.
- **Guest**: a virtual machine running on a host.
- **KVM**: the Linux kernel's hypervisor feature.
- **QEMU**: the program that emulates a VM's hardware.
- **libvirt**: the management layer and programming interface for VMs.
- **Nested virtualisation**: running a hypervisor inside a virtual machine.

## Lesson 2: Creating VMs with virt-install

A new VM is like a new physical server with nothing on it yet: it needs a size, a disk, a network connection and something to install the operating system from. On a physical server you would choose each of these by buying hardware and plugging in a USB stick. With KVM you state the same choices in one `virt-install` command and libvirt builds the machine. After this lesson you will be able to create a VM from an installer ISO, create a headless one for a server, understand every option in the command, and know when to skip the installer and use a cloud image.

### What a VM needs

Think about what a physical machine needs before it can start installing. It needs processor cores, memory, a disk to write to, a network connection, and a boot source such as an installer. A VM needs exactly the same list, and `virt-install` has an option for each item.

Continue with the host `kvm01` from Lesson 1. You are building a Debian 12 test machine named `test-base`, with 2 GiB of memory, 2 virtual CPUs and a 20 GiB disk, installed from an ISO file you have already downloaded to `/var/lib/libvirt/images/`:

```bash
sudo virt-install \
  --name test-base \
  --memory 2048 --vcpus 2 \
  --disk size=20 \
  --cdrom /var/lib/libvirt/images/debian-12-netinst.iso \
  --os-variant debian12 \
  --network network=default
```

The backslashes at the end of lines only continue one command across several lines. The options mean:

| Option | What it does |
| --- | --- |
| `--name test-base` | The name libvirt uses for the VM. It is not the hostname inside the guest. |
| `--memory 2048` | Memory in MiB. The guest sees 2 GiB. |
| `--vcpus 2` | Number of virtual CPUs the guest sees. |
| `--disk size=20` | Creates a new disk image of 20 GiB in the default storage location, named after the VM. |
| `--cdrom ...` | Attaches the ISO as a virtual CD drive and boots from it. |
| `--os-variant debian12` | Tells libvirt which operating system the guest is. |
| `--network network=default` | Connects the VM to libvirt's `default` virtual network, which Lesson 4 explains. |

### Why the OS variant matters

`--os-variant` decides how well the VM performs. libvirt keeps a database of operating systems that records which virtual hardware each one handles best. When it knows the guest is Debian 12, it gives the guest fast **paravirtualised** devices, called virtio, which are designed to be driven efficiently by a guest that knows it is virtual. Without that knowledge a guest would need slower emulation of real hardware that every operating system understands. For ISO and URL installs, `virt-install` first tries to recognise the operating system from the install media, and since 2022 it stops with an error in the common case where it can neither detect nor be told the variant, instead of quietly building a slow VM. Pass `--os-variant` whenever you know it. Recent versions of `virt-install` also accept the same value under the name `--osinfo`, which is the preferred name, and `virt-install --osinfo list` prints the accepted values.

List the names the database knows with `osinfo-query os`, and filter it, for example `osinfo-query os | grep -i debian`. The short ID in the first column is what you pass. If your release is newer than your database, pick the closest older version, or update the `osinfo-db` package.

### Installing, and what happens next

When the command runs, `virt-install` creates the disk image, defines the VM in libvirt, starts it, and opens a graphical console if your session has a display. The guest boots the ISO and shows the installer, which you walk through as you would on a physical server. When the installer finishes and the machine reboots, the VM boots from its new disk. A VM that is still sitting at the installer screen is not finished, even though `virsh list` shows it running.

The disk image is stored in libvirt's default storage location, `/var/lib/libvirt/images/`. The image is a file, so make sure that filesystem has room for it. A good habit is to check with `df -h /var/lib/libvirt/images` before creating several machines.

### Servers with no desktop

Most servers have no graphical session, so there is nothing to open a graphical console on. For these, give the installer a text console over the VM's virtual serial port. This needs `--location`, which points at an installation tree such as a distribution mirror, instead of `--cdrom`. The `virt-install` manual says an ISO file can also be given to `--location`, but that works for some install media and not others, so if the installer does not start, point `--location` at a mirror URL instead. With `--location`, `virt-install` can pass kernel arguments, and the installer needs one to know it should use the serial console:

```bash
sudo virt-install \
  --name test-text --memory 2048 --vcpus 2 --disk size=20 \
  --location /var/lib/libvirt/images/debian-12-netinst.iso \
  --os-variant debian12 --graphics none \
  --extra-args 'console=ttyS0'
```

`--graphics none` removes the virtual display, and `--extra-args 'console=ttyS0'` tells the installer's kernel to talk over serial port 0. The installer then appears in your terminal. Installers differ in how well they support this, so read the distribution's documentation for the exact kernel arguments if the screen stays blank. Later, you can reconnect to the same text console with `sudo virsh console test-text`, and leave it with `Ctrl+]`.

### Skipping the installer with cloud images

Walking through an installer for every VM is slow. Most major distributions publish ready-made **cloud images**: a disk image of an installed, minimal system. Instead of installing, you copy the image, boot it, and let **cloud-init** configure it on first boot. cloud-init reads a small block of settings that you supply, such as a user name, an SSH public key and a hostname, and applies them the first time the machine starts. The disk is imported with `--import` and `--disk path=<image>` in place of `--cdrom`. Newer versions of `virt-install` also have a `--cloud-init` option to supply those settings, and older ones need a small seed ISO that you build yourself. Because the details depend on the version, read `man virt-install` on your host before building a cloud-image workflow.

For many similar machines, this is the better way. You build or download one good image, and each new VM is ready in seconds with its own name and keys.

### In practice

- You need a clean Debian test machine. Run the first command from this lesson, finish the installer, then confirm the VM exists with `sudo virsh list --all`.
- The new VM runs slowly and shows an old-fashioned disk and network card. Run `sudo virsh dumpxml test-base | grep -i -E 'bus|model'`. If you see `ide` or `e1000` where you expect `virtio`, the VM was created with a wrong or missing OS variant. Recreate it with the right one, or edit the hardware.
- The disk image fails to create with "No space left on device". `df -h /var/lib/libvirt/images` shows the filesystem is full, so you free space or use another storage location.

### Common mistakes

- Choosing a wrong `--os-variant`, so the guest gets slow, emulated hardware, or omitting it and letting `virt-install` stop with an error.
- Creating a VM when the filesystem holding `/var/lib/libvirt/images` has no room for the disk.
- Assuming a VM is finished because it is running. If the installer has not completed, the VM is still a blank machine.
- Installing several VMs by hand one at a time, instead of building one and cloning it, which Lesson 5 covers.

### Key ideas

- A VM needs a name, memory, virtual CPUs, a disk, a network and a boot source, and `virt-install` has one option for each.
- `--os-variant` selects fast virtio hardware. List valid names with `osinfo-query os`.
- `--cdrom` boots an ISO, while `--location` also lets you pass kernel arguments, which makes headless text installs possible with `--graphics none` and `--extra-args 'console=ttyS0'`.
- Disk images live in `/var/lib/libvirt/images/` by default, so watch the free space there.
- Cloud images with cloud-init skip the installer and suit many similar machines.

### Key terms

- **virt-install**: the command that creates a VM.
- **OS variant**: the guest operating system profile that selects suitable virtual hardware.
- **virtio**: fast virtual devices designed for guests that know they are virtual.
- **cloud image**: a prebuilt disk image of an installed system.
- **cloud-init**: the tool that configures a cloud image the first time it boots.

## Lesson 3: Managing with virsh

A VM that exists still has to be started, watched, stopped and, one day, removed. Doing this on a physical server means walking to the rack. With KVM you use `virsh`, the command-line client for libvirt, and every power button and cable you would touch becomes a command. After this lesson you will be able to control a VM's power state safely, find its address, make it start with the host, change its hardware, and remove it without leaving files behind or deleting more than you meant to.

### Domains and connections

libvirt calls a virtual machine a **domain**, and you will see that word in command names such as `dominfo` and `domifaddr`. A domain is **persistent** when libvirt has stored its definition, so it survives a reboot of the host. The VMs you create with `virt-install` are persistent.

`virsh` works against a connection. As Lesson 1 explained, there are two: `qemu:///system` for the machine-wide VMs and `qemu:///session` for the ones belonging to a single user. When you run `virsh` as root or through `sudo`, it uses the system connection. When a normal user runs `virsh list --all` and gets an empty table, the user is almost always looking at the empty session connection. Use `sudo`, or name the connection explicitly with `virsh -c qemu:///system list --all`.

### Seeing and controlling a VM

`virsh list` shows the running domains. Add `--all` to include stopped ones, which is the form you will use most:

```bash
sudo virsh list --all
```

```
 Id   Name        State
------------------------------
 -    test-base   shut off
```

A shut-off VM has no ID because no QEMU process exists for it. Start it, and the table gets an ID:

```bash
sudo virsh start test-base
```

Stopping a VM has two very different commands, and mixing them up is the most common way to damage a guest. `virsh shutdown test-base` asks the guest to shut down cleanly. It sends the guest the same signal as a short press of a power button, and a normal operating system responds by stopping its services, flushing its disks and powering off. It is polite and it may take a while, or not work at all if the guest is hung or does not listen for the signal. `virsh destroy test-base` ends the VM's QEMU process immediately. The name is misleading: it does not delete anything, it is the equivalent of pulling the power cable. Data the guest had not yet written to disk can be lost and its filesystem may need repair. Use `shutdown` first, wait, and keep `destroy` for a guest that will not respond. `virsh reboot` asks for a clean restart in the same way as `shutdown`.

### Finding out about a VM

Several commands answer common questions. `virsh dominfo test-base` prints its state, memory, CPU count and whether autostart is on. `virsh domstats test-base` prints usage counters. `virsh domifaddr test-base` shows the IP addresses the guest has been given:

```bash
sudo virsh domifaddr test-base
```

```
 Name       MAC address          Protocol     Address
-------------------------------------------------------------------
 vnet0      52:54:00:3a:7c:11    ipv4         192.168.122.57/24
```

With that address, you reach the guest from the host as you would any server: `ssh admin@192.168.122.57`. If the table is empty, the guest has not obtained an address yet, because it is still booting or its network is down. Wait a few seconds and ask again. If it stays empty, open the guest's console with `virsh console` and check its network settings from the inside. Note that `domifaddr` asks libvirt's own DHCP server by default, so a guest on a bridged network may need the `--source arp` or `--source agent` option to show its address.

### Autostart

If `kvm01` reboots after a power cut, its VMs stay off unless you say otherwise. `virsh autostart test-base` marks the domain to start automatically when the host boots, and `virsh autostart --disable test-base` clears the mark. Use it for VMs that provide a service. Leave it off for disposable test machines, which would otherwise start every time the host boots and use memory nobody planned for. Use `virsh dominfo` to see the current setting: the line `Autostart` reads `enable` or `disable`. The setting belongs to the host, so it is lost if you undefine the VM and create it again.

### Changing a VM's hardware

A VM's definition is an XML document. `virsh dumpxml test-base` prints it, and it is the place to look for the exact disk, network and CPU settings the guest has. To change it, run `virsh edit test-base`, which opens the XML in your editor and validates it when you save. This is safer than editing the file under `/etc/libvirt/qemu/` directly, where libvirt will not notice your changes and an invalid file will break the definition.

If the VM is running, a change you make with `virsh edit` applies only the next time the guest is started. Shut down and start again. A reboot from inside the guest is not enough, because it does not create a new QEMU process.

### Removing a VM

`virsh undefine test-base` removes the definition from libvirt. It does not touch the disk image, so the file stays in `/var/lib/libvirt/images/` and keeps using space. To delete the image as well, add a flag. (A VM that boots with UEFI also has a small variable store file, and `virsh undefine` refuses it unless you add `--nvram` to remove that file or `--keep-nvram` to keep it.)

```bash
sudo virsh undefine test-base --remove-all-storage
```

`--remove-all-storage` removes every disk volume the domain uses that libvirt manages in a storage pool. A VM that has snapshot metadata refuses to be undefined until you either delete its snapshots or add `--snapshots-metadata`. Read the VM's disks with `virsh domblklist test-base` before you delete anything, because a disk image that two VMs share would disappear from both.

### In practice

- Before a maintenance window you ask the guest to stop cleanly: `sudo virsh shutdown web-test`. After a minute, `sudo virsh list --all` should show `shut off`. If it still shows `running`, the guest is ignoring the request, and you check its console before reaching for `destroy`.
- A developer asks for the address of their test VM. `sudo virsh domifaddr dev-vm` prints it, and you give them the `ssh` command to use.
- A colleague says the VM they created has gone. You run `virsh list --all` as them, and an empty list tells you they created it in the session connection. `virsh -c qemu:///session list --all` finds it.
- You clean up an old test machine with `sudo virsh domblklist old-test` to see its disk, then `sudo virsh undefine old-test --remove-all-storage`.

### Common mistakes

- Thinking `virsh destroy` deletes the VM. It only powers it off, like pulling the plug.
- Using `virsh destroy` instead of `shutdown`, which can corrupt the guest's filesystem.
- Editing the XML file in `/etc/libvirt/qemu/` by hand. Use `virsh edit`, which validates it.
- Running `virsh` as a normal user and seeing an empty list because it connected to the user session. Use `sudo`, or `virsh -c qemu:///system`.
- Running `undefine` and expecting the disk to be gone. Without `--remove-all-storage` it stays and keeps using space.

### Key ideas

- libvirt calls a VM a domain. `virsh list --all` shows every domain, running or not.
- `shutdown` and `reboot` ask the guest politely. `destroy` cuts the power immediately and deletes nothing.
- `domifaddr` finds a guest's address, and `autostart` starts a VM with the host.
- `virsh edit` changes the XML definition safely, and a change to a running VM applies after it is shut down and started again.
- `undefine` removes the definition only. Add `--remove-all-storage` to delete its disks.

### Key terms

- **Domain**: libvirt's name for a virtual machine.
- **virsh**: the command-line interface to libvirt.
- **Persistent domain**: a VM whose definition libvirt keeps across host reboots.
- **Autostart**: starting a VM when the host boots.
- **Domain XML**: the file describing a VM's hardware.

## Lesson 4: Disks and networks

A VM is only as useful as the disks it can store data on and the network it can talk through. On a physical server you install drives and plug in cables. In KVM a disk is a file or volume on the host, and the network is a virtual switch inside the host, and libvirt manages both. This lesson explains the disk formats and what each is good for, how libvirt organises storage, how the default network works and why outside machines cannot reach guests on it, and how to put a VM on the real network instead.

### Disk images and their formats

A guest sees a disk, but on the host it is an ordinary file, called a disk image. The format of that file decides what it can do. The two formats you will meet are raw and qcow2.

A **raw** image is a plain byte-for-byte copy of a disk. It is simple and a little faster, but a 20 GiB raw image takes the whole 20 GiB. In practice, filesystems that support sparse files can save empty space, but you cannot rely on that.

**qcow2** is QEMU's own format and the usual choice. A 20 GiB qcow2 image starts out only a few hundred kilobytes in size and grows as the guest writes data. This is **thin provisioning**. qcow2 also supports snapshots and backing files, which Lesson 5 uses.

The `qemu-img` tool creates and inspects images. Make a 20 GiB image, then look at it:

```bash
qemu-img create -f qcow2 /var/lib/libvirt/images/data.qcow2 20G
qemu-img info /var/lib/libvirt/images/data.qcow2
```

The `info` output includes two sizes that you must tell apart: `virtual size` is the disk size the guest believes it has, and `disk size` is how much space the file actually uses on the host right now. Thin provisioning means the sum of all virtual sizes can be far more than the host really has, which is a risk we return to below.

To grow an image, shut the VM down and run `qemu-img resize`:

```bash
qemu-img resize /var/lib/libvirt/images/data.qcow2 +10G
```

This enlarges only the disk. The guest's partition table and filesystem are untouched, so inside the guest you still have to extend the partition and the filesystem, with the tools from the storage modules, such as `growpart` and `resize2fs` or `xfs_growfs`. Shrinking needs an extra `--shrink` flag and destroys data if the guest has not shrunk its filesystem first, so avoid it.

### Storage pools

libvirt does not want you to scatter image files anywhere. It groups them into **storage pools**: named locations that hold **volumes**, where each volume is one disk image. The `default` pool is the directory `/var/lib/libvirt/images`. List the pools and the volumes in one with:

```bash
sudo virsh pool-list --all
sudo virsh vol-list default
```

This is what `virt-install --disk size=20` uses behind the scenes. Pools can also be LVM volume groups, network storage or other backends, so a busy host can keep VM disks on a separate, larger device than the root filesystem.

### The default network

When you installed libvirt, it defined a virtual network named `default`. Check it with:

```bash
sudo virsh net-list --all
```

If it shows `inactive`, start it and make it come up at boot with `sudo virsh net-start default` and `sudo virsh net-autostart default`.

The `default` network is built from a software switch on the host called a **bridge**, named `virbr0`. Every VM attached to it gets a virtual network cable plugged into that switch. libvirt also runs a small DHCP and DNS service on the bridge, so guests receive addresses from the range `192.168.122.0/24`, and the host itself is at `192.168.122.1`. Traffic leaving the network is translated by **NAT** (network address translation), the same trick a home router uses. Guests can reach the internet and the host, and the host can reach guests, but machines elsewhere on your LAN cannot start a connection to a guest, because nothing on that network is announced to the outside.

That design is perfect for test machines. It is wrong for a server that colleagues must reach.

### Putting a VM on the real network

To give a VM an address on your real LAN, attach it to a bridge that includes the host's physical network interface. The VM then appears to the rest of the network as its own machine, with its own address from your DHCP server. You first create the bridge on the host (Module 34 covers bridges) and then tell the VM to use it:

```bash
sudo virt-install ... --network bridge=br0
```

Two cautions apply. Wi-Fi interfaces usually cannot be bridged this way, so bridging is for wired servers. And moving the host's address from the physical interface onto a bridge briefly interrupts its connection, so never do it over the only SSH session you have to that host; use the console, or schedule it for when a lost connection is not a crisis.

An alternative that keeps the NAT network is to forward a single port from the host to a guest with firewall rules. That is fine for one service on one VM, but bridging is cleaner when a guest needs to be a first-class machine.

### Adding a disk to a running VM

You can add a disk to a VM without rebuilding it. Create the image, then attach it:

```bash
sudo qemu-img create -f qcow2 /var/lib/libvirt/images/data.qcow2 10G
sudo virsh attach-disk test-base /var/lib/libvirt/images/data.qcow2 vdb \
  --driver qemu --subdriver qcow2 --persistent
```

The third argument, `vdb`, is the name the disk will have inside the guest: `vd` means a virtio disk, and the letter follows the order of disks, so the first disk is `vda` and this one is `vdb`. `--driver qemu --subdriver qcow2` tell libvirt the image format, and `--persistent` writes the change into the VM's definition, so it survives a restart. Without it, the disk disappears at the next shutdown. Inside the guest the new disk shows up as `/dev/vdb`, empty and unpartitioned, ready for you to partition, format and mount as in Modules 19 and 20. A network card is added in the same way with `virsh attach-interface`.

### In practice

- A guest runs out of space. You shut it down, run `qemu-img resize` on its image, boot it, and inside the guest extend the partition and filesystem. Checking `lsblk` in the guest shows the larger disk, and `df -h` shows the larger filesystem only after the last step.
- The host's disk fills up although every guest shows plenty of free space. `qemu-img info` on each image shows `disk size` growing toward `virtual size`. Thin images were promised more space in total than the host has, so you move images to a larger pool or delete unused ones.
- A VM on the NAT network cannot be reached from a colleague's laptop. That is the NAT design. You either forward a port or move the VM to a bridge.

### Common mistakes

- Using the NAT network for a server that others must reach, without forwarding ports or switching to a bridge.
- Overcommitting storage: thin qcow2 files can fill the host's disk long before the guests look full.
- Resizing the image and forgetting to grow the partition and filesystem inside the guest.
- Bridging a host's only network interface over SSH and losing the connection while doing it.
- Attaching a disk without `--persistent` and wondering why it vanished after a restart.

### Key ideas

- A guest's disk is an image file. qcow2 grows as data is written and supports snapshots. raw takes its full size.
- `qemu-img create`, `info` and `resize` manage images. Growing an image does not grow the filesystem inside the guest.
- libvirt keeps volumes in storage pools, and the `default` pool is `/var/lib/libvirt/images`.
- The `default` network is a NAT bridge, `virbr0`, with DHCP on `192.168.122.0/24`. Guests reach out, but outside machines cannot reach in.
- For a VM that must appear on the LAN, attach it to a bridge that includes the host's physical interface.

### Key terms

- **qcow2**: QEMU's growing disk image format.
- **Thin provisioning**: allocating disk space only as data is written.
- **Storage pool**: a location where libvirt keeps disk volumes.
- **NAT network**: a private virtual network that reaches out through the host.
- **Bridge**: a virtual switch joining VMs to a physical network.

## Lesson 5: Snapshots and cloning

Before upgrading a database server you want a way back if the upgrade goes wrong. And when your team asks for five identical test machines, you do not want to run the installer five times. Both needs are solved by copying a VM at different moments: a snapshot copies it in place, to return to later, and a clone copies it into a new, independent machine. After this lesson you will be able to take and revert snapshots, know why a snapshot is not a backup, make clones, and prepare a template so every clone is unique.

### Snapshots: a way back

A **snapshot** records the state of a VM at one moment so that you can return to it. For a qcow2 disk, libvirt can store the snapshot inside the image file, as an internal snapshot, and when the VM is running it can include the contents of memory too, so reverting brings back a running machine exactly as it was.

Create one before a risky change, list them, and go back if needed:

```bash
sudo virsh snapshot-create-as test-base before-upgrade
sudo virsh snapshot-list test-base
sudo virsh snapshot-revert test-base before-upgrade
```

The first command names the snapshot `before-upgrade`. `snapshot-list` shows it with its creation time and the state of the VM when it was taken. The revert command discards everything that changed after the snapshot and returns the VM to that moment. Nothing you did in between survives, so revert only when you mean to throw that work away. A snapshot that saves only the disk of a running VM is only crash-consistent, like the disk after a sudden power cut, so a database may need to recover when it boots again. A snapshot taken while the VM is shut off is clean. `virsh snapshot-delete test-base before-upgrade` removes a snapshot you no longer need. Some snapshot types and options differ depending on disk formats and libvirt versions, so read `virsh` documentation for your host before relying on options other than the simple form above.

### A snapshot is not a backup

It is tempting to use snapshots as backups, because they feel like one. They are not. An internal snapshot lives inside the same image file as the disk it protects, and an external one depends on the original file. If the disk file is lost, corrupted or deleted, the snapshots go with it. A snapshot also gives no protection against a failure of the host's storage.

Long chains of snapshots cause a second problem. Each one adds bookkeeping, and the VM slows down while the image grows. Keep a snapshot only as long as you need it: take it, make the change, and delete it once you are happy. Real backups, as in Module 27 and Module 75, copy data to somewhere else.

### Clones: new machines from an old one

A **clone** is an independent copy of a VM: its own disk files, its own definition and its own identity. The tool for it is `virt-clone`:

```bash
sudo virsh shutdown test-base
sudo virt-clone --original test-base --name test-01 --auto-clone
```

`--auto-clone` copies each of the original's disks and gives the copy sensible new names. `virt-clone` also gives the new VM a new UUID and a new MAC address, so it will not clash with the original on the network. The original must be shut off, or paused, before cloning, because copying the disk of a running VM captures a half-written filesystem.

A faster and smaller alternative is a **backing file**. You create a new qcow2 disk that stores only what differs from a read-only base image:

```bash
qemu-img create -f qcow2 -F qcow2 -b /var/lib/libvirt/images/base.qcow2 \
  /var/lib/libvirt/images/test-02.qcow2
```

`-b` names the backing file and `-F` its format. The new image starts tiny and is created instantly, and each new VM only costs the space of its own changes. The price is a dependency: if the base image is changed, moved or deleted, every disk built on it breaks. Treat a base image as read-only forever.

### Why clones need cleaning

A clone is a copy, so it also inherits everything that should have been unique. It has the same hostname, the same **machine ID** (a unique identifier systemd keeps in `/etc/machine-id`, used by tools that tell machines apart) and the same SSH host keys. Two machines with identical SSH host keys make clients trust one as the other, and two with the same machine ID can confuse DHCP and monitoring.

`virt-sysprep`, from the `libguestfs-tools` package (called `guestfs-tools` on newer RHEL), prepares a VM disk for cloning. It runs against a VM that is shut off and removes or resets machine-specific data such as SSH host keys, the machine ID, logs and shell history, and the hostname. Run it on each clone before first boot, then set the hostname you want:

```bash
sudo virt-sysprep -d test-01 --hostname test-01
```

Cloud images avoid the problem differently: cloud-init generates new host keys and a new identity when it first runs on each copy.

### Building from a template

Put these pieces together as a routine. Build one VM carefully. Patch it, install the standard tools, remove anything temporary, and shut it down. This is your **template**. For every request, clone it, run `virt-sysprep` on the clone, start it and give it its role. Keep the template shut down and never use it as a working machine, so it stays clean. When the template needs updates, boot it, patch it, shut it down and use the new version for later clones. Existing clones are independent and are not changed.

```bash
for n in 01 02 03; do
  sudo virt-clone --original test-base --name test-$n --auto-clone
  sudo virt-sysprep -d test-$n --hostname test-$n
done
sudo virsh list --all
```

### In practice

- Before upgrading packages on a test VM you take a snapshot named `before-upgrade`. The upgrade breaks the application, so you run `snapshot-revert` and the machine is back in its earlier state in seconds. After a successful upgrade you delete the snapshot.
- A trainer needs ten identical lab machines. You build one template and use the loop above, changing the count. `virsh list --all` shows all of them shut off and ready to start.
- A snapshot-based "backup" of a database VM is lost along with its disk file when the host's disk fails. The lesson learned is to copy data off the host.
- `virt-clone` fails complaining about a running domain. You run `virsh shutdown` and wait until `virsh list --all` shows `shut off`, then run it again.

### Common mistakes

- Cloning a VM that is still running, which gives a copy with an inconsistent disk.
- Leaving the same hostname, machine ID and SSH host keys on every clone. Run `virt-sysprep`.
- Keeping long chains of snapshots, which slow the VM and use up disk space.
- Treating a snapshot as a backup, since it is lost with the disk.
- Deleting or changing a base image that other disks depend on.

### Key ideas

- A snapshot records a VM's state so you can revert to it. Internal snapshots need qcow2 disks.
- Reverting throws away everything done after the snapshot. A snapshot is not a backup.
- `virt-clone --auto-clone` makes an independent copy with a new name, UUID and MAC address, from a VM that is shut off.
- A backing file makes a clone instantly and cheaply, but depends on the base image never changing.
- `virt-sysprep` makes clones unique by clearing the machine ID, SSH host keys, hostname and logs.
- Build a clean template once, then clone it for each request.

### Key terms

- **Snapshot**: a saved VM state that can be reverted to.
- **Clone**: an independent copy of a VM.
- **Backing file**: a read-only base image that a qcow2 disk builds on.
- **Machine ID**: the unique identifier of a Linux installation, stored in `/etc/machine-id`.
- **virt-sysprep**: the tool that removes machine-specific data from a VM disk.
- **Template**: a prepared VM used as the source for clones.
