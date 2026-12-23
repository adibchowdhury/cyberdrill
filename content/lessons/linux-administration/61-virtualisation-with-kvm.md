# Module 61: Virtualisation with KVM

Virtual machines let one physical server run many isolated systems, each with its own kernel. On Linux the built-in answer is KVM, managed through libvirt. This module covers how KVM works and how to check a host for it, creating VMs with `virt-install`, managing them with `virsh`, giving them disks and networks, and taking snapshots and clones. One example runs through all five lessons: a server called `kvm01` that your team uses to build and test machines before they go into production.

## Lesson 1: Hypervisors and KVM

Your team needs somewhere to try things. A new Debian release, a risky upgrade, a clean machine for testing an installer: each of these wants a whole separate computer, and buying hardware for every experiment is not realistic. The answer is virtualisation, where one physical server, called the **host**, runs several **virtual machines (VMs)**, called **guests**, each behaving like a complete computer. This lesson explains how Linux does it with KVM and libvirt, and how to check that a host is ready. By the end you can say what each layer of the stack is for and confirm that a server can run guests.

### What a hypervisor does

A **hypervisor** is the software that shares one machine's CPU, memory, disk and network among guests and keeps them apart. Each guest believes it has its own hardware and runs its own operating system with its own kernel. A Debian guest and a Windows guest can sit side by side on the same host, and a crash in one does not touch the other.

The hard part is running a guest's instructions safely. A guest operating system expects to control the CPU, but the host must stay in charge. Modern processors solve this with built-in support for virtualisation: Intel calls it VT-x and AMD calls it AMD-V. With that support, the CPU can run guest code directly at full speed and hand control back to the host whenever the guest does something that needs supervision, such as touching a device. Without it, a hypervisor would have to translate every guest instruction in software, which is far slower.

### The three layers: KVM, QEMU and libvirt

Linux splits the job between three pieces that you will see named together. **KVM**, the Kernel-based Virtual Machine, is a part of the Linux kernel. It uses the CPU's virtualisation support, which appears in `/proc/cpuinfo` as the flag `vmx` on Intel and `svm` on AMD. Loading KVM turns the ordinary Linux kernel into a hypervisor, and it makes each guest look like a process the kernel schedules.

KVM handles the CPU and memory, but a guest also needs disks, network cards and a display. **QEMU** is a program that provides this virtual hardware. When a VM runs on a KVM host, one QEMU process exists per guest, using KVM for the fast part and emulating the devices. Where possible it uses **virtio** devices, a family of virtual disk and network cards designed to be fast in a guest rather than copy real hardware. The guest needs a virtio driver to use them, which Linux guests have built in.

You rarely start QEMU by hand, because its command lines are long. **libvirt** is the management layer on top. It runs as a service, stores each VM's definition as an XML file, starts and stops QEMU processes, and offers one programming interface to several tools: `virsh` on the command line, `virt-install` for creating machines and `virt-manager` as a desktop program. The newer libvirt releases may run this as several small daemons instead of one called `libvirtd`, but the commands you type are the same.

### VMs and containers

You have met containers in modules 58 and 59. The difference is the kernel. A container shares the host's kernel and only gets its own view of files, processes and network, so it starts in a second and uses little memory, but a flaw in the shared kernel affects every container. A VM has its own kernel, so it can run a different operating system and has a stronger boundary, at the cost of more memory and a slower start. Use a VM when you need another operating system, a specific kernel, or isolation between parties that do not trust each other. Use a container when you want to run many copies of the same kind of application cheaply.

### Checking that a host is ready

Three things must be true on `kvm01`. The CPU must support virtualisation. It must be switched on in the firmware setup (BIOS or UEFI), where it is sometimes called Intel Virtualization Technology or SVM Mode. And the kernel modules must be loaded, `kvm_intel` or `kvm_amd`, which create the device file `/dev/kvm` that QEMU opens. If that file is missing, no guest can use hardware acceleration. libvirt also ships a checker, `virt-host-validate`, that runs these tests and more and prints a pass or fail for each.

If the "host" is itself a virtual machine, as in many cloud servers, KVM works only when the outer hypervisor offers **nested virtualisation**. Many do not, and on those machines you will find no `vmx` or `svm` flag.

### In practice

- You are told `kvm01` is ready, but a colleague cannot start VMs. Check the CPU flag count, the modules and the device:

```bash
grep -E -c '(vmx|svm)' /proc/cpuinfo
lsmod | grep kvm
ls -l /dev/kvm
```

A count of zero means no support or support turned off in firmware. A count above zero with no `/dev/kvm` means the modules are not loaded, so run `sudo modprobe kvm_intel` or `kvm_amd`. A missing `kvm` line after that points back to the firmware.

- Install the packages. On Ubuntu and Debian: `sudo apt install qemu-kvm libvirt-daemon-system libvirt-clients virtinst`. On RHEL family: `sudo dnf install qemu-kvm libvirt virt-install`.
- Start the service, run the libvirt checker and list VMs. Add your user to the `libvirt` group to manage system VMs without `sudo` (on some Ubuntu releases it is `libvirtd`):

```bash
sudo systemctl enable --now libvirtd
sudo virt-host-validate qemu
sudo virsh list --all
```

An empty list with the headers `Id Name State` is correct on a new host.

### Common mistakes

- Not enabling virtualisation in the BIOS or UEFI, so `/dev/kvm` does not exist.
- Expecting KVM to work inside another VM without nested virtualisation turned on.
- Confusing a user session (`qemu:///session`) with the system connection (`qemu:///system`), then not seeing the VMs created in the other one.
- Giving every guest more memory than the host has left for itself.

### Key ideas

- A hypervisor shares one host's hardware among guests, each with its own kernel.
- KVM is the kernel part and uses Intel VT-x or AMD-V. QEMU provides the virtual devices. libvirt manages both and offers `virsh`, `virt-install` and `virt-manager`.
- A VM is heavier but better isolated than a container, because the guest has its own kernel.
- A ready host has the CPU flag, virtualisation enabled in firmware, the `kvm` modules loaded and `/dev/kvm` present. `virt-host-validate` checks all of it.

### Key terms

- **Hypervisor**: software that runs virtual machines.
- **KVM**: the Linux kernel's hypervisor feature.
- **QEMU**: the program that emulates a VM's hardware.
- **libvirt**: the management layer and API for VMs.
- **virtio**: fast virtual devices designed for use inside guests.

## Lesson 2: Creating VMs with virt-install

With `kvm01` ready, you need the first guest: a clean Debian 12 machine that you will use as a template. Installing an operating system on a physical computer means choosing hardware, plugging in a disk and booting from install media. A VM is the same list, except each item is a setting in a command. `virt-install` takes those settings, creates the disk, writes the VM definition to libvirt and starts the installer. By the end of this lesson you can read a `virt-install` command, choose sensible sizes, and create a guest with a screen or a text console.

### What a VM needs

Think of the checklist you would use for buying a computer. A VM needs a **name**, an amount of **memory**, a number of **virtual CPUs**, a **disk**, a **network** connection and something to **boot from**. libvirt stores all of that in the VM's definition. The number of virtual CPUs can exceed the host's cores, because guests rarely use all their CPUs at once, but a guest with more virtual CPUs than it needs simply wastes scheduling effort. Choose sizes from the workload, not from the host's maximum: a small web test might want 2 GiB of memory and 2 virtual CPUs, and a disk of 20 GiB. Memory given to a guest is taken from the host while the guest runs, so the sum for all running guests plus what the host itself needs must fit in physical memory, or the host starts swapping and every guest slows down.

### Telling libvirt what the guest is

Virtual hardware works best when it matches the guest operating system. The option `--os-variant`, written `--osinfo` in newer versions of `virt-install`, names the guest, for example `debian12` or `ubuntu24.04`. libvirt looks the name up in a database of operating systems and picks settings for it, including whether virtio devices are supported. If you leave it out or choose the wrong value, the guest may get slow emulated disk and network cards. List the names your tools know with `osinfo-query os`, and filter with `grep`. Windows guests are the usual special case: they have no virtio drivers built in, so the installer needs a driver disk.

### Where the installer comes from

There are three common sources. `--cdrom` attaches an ISO image of an installer as a virtual CD, which is the closest equivalent of booting a real machine from media. `--location` points at an installation tree, which can be an ISO or a URL, and lets `virt-install` pass kernel arguments to the installer. That makes unattended installs and text-only installs possible. `--import` skips installation altogether and boots an existing disk image.

That last option leads to the way most real Linux VMs are made now. Distributions publish **cloud images**, which are ready-installed disks that boot in seconds. They are configured on first boot by **cloud-init**, a tool that reads a small configuration, from a file attached to the VM or a network service, and sets the user, SSH key and hostname. With a cloud image there is no installer to click through, so building ten machines is ten commands, not ten hours.

### Graphical and text-only VMs

By default `virt-install` gives the guest a virtual display, which you view with `virt-viewer` or `virt-manager`. A server rarely needs one, and on a remote host it is awkward to reach. For a headless server use `--graphics none` together with `--location` and `--extra-args 'console=ttyS0'`. That sends the installer to the VM's **serial console**, a text connection libvirt can attach to, so you complete the install in your terminal. Later you connect again with `virsh console`, and leave it with `Ctrl+]`.

### Where the disk goes

`--disk size=20` creates a new 20 GiB disk image. For system VMs it is stored in `/var/lib/libvirt/images/` by default, so the filesystem holding that directory must have the room. The image is a thin file that grows as the guest writes (lesson 4), so a new 20 GiB disk starts small, but it can grow to the full size. Only a few hundred megabytes are used right after creation, and the figure rises as the installer writes the system, which is why `ls -l` and `du` show different sizes for the same image. You can place the disk elsewhere by naming a path, as in `--disk path=/srv/vmdata/test-base.qcow2,size=20`, and the directory must be writable by libvirt's QEMU user. If the disk is on a slow or nearly full filesystem, the installer will be slow or fail halfway, so check free space with `df -h` before you begin.

### In practice

- Create the template VM from an ISO. Each line below answers one item of the checklist:

```bash
sudo virt-install \
  --name test-base \
  --memory 2048 --vcpus 2 \
  --disk size=20 \
  --cdrom /var/lib/libvirt/images/debian-12-netinst.iso \
  --os-variant debian12 \
  --network network=default
```

`--memory 2048` is in MiB. `--network network=default` connects the VM to libvirt's built-in NAT network (lesson 4).

- Check what variants your tools know about before you start: `osinfo-query os | grep -i debian`. If `debian12` is missing, your `osinfo-db` is older than the OS, so update it or choose the nearest listed variant.
- For a headless server, create the guest as text-only and then connect to its console:

```bash
sudo virsh console test-base
```

Press Enter if the screen is blank. Leave with `Ctrl+]`.

### Common mistakes

- Choosing a wrong or missing `--os-variant`, so the guest gets slow, emulated hardware.
- Giving a VM no free disk space on the filesystem holding `/var/lib/libvirt/images`.
- Forgetting that the installer must reach the end and shut down or reboot. A VM that is still at the installer is not finished.
- Creating several VMs by hand with the installer, instead of building one and cloning it.

### Key ideas

- A VM needs a name, memory, virtual CPUs, a disk, a network and a boot source.
- `--os-variant` (or `--osinfo`) tells libvirt what the guest is, so it chooses suitable virtual hardware. List names with `osinfo-query os`.
- `--cdrom` boots an ISO, `--location` lets you pass kernel arguments, and `--import` boots an existing disk.
- `--graphics none` with `console=ttyS0` gives a text-only install over the serial console.
- Cloud images with cloud-init replace the installer for most server VMs.

### Key terms

- **Guest**: a virtual machine running on a host.
- **virt-install**: the command that creates a VM.
- **OS variant**: the guest OS profile that selects suitable virtual hardware.
- **cloud-init**: the tool that configures a cloud image on first boot.
- **Serial console**: a text connection to a VM, used when it has no screen.

## Lesson 3: Managing with virsh

`test-base` exists. Now you must live with it: start it, see whether it is running, find its address, shut it down before maintenance, and delete the ones you no longer need. `virsh` is the command-line client for libvirt and does all of this. After this lesson you can run the daily life of a VM from a terminal and avoid the two mistakes that cause the most damage, powering off a guest the wrong way and deleting the wrong thing.

### Domains and connections

libvirt calls a VM a **domain**, so you will see that word in command names such as `dominfo` and `domifaddr`. A domain can be **defined**, meaning libvirt knows its XML description, and separately **running**. A defined VM that is off still appears in `virsh list --all`, but plain `virsh list` shows only running domains.

`virsh` also has to know which libvirt instance to talk to, called the **connection**. There are two kinds. The system connection, `qemu:///system`, manages VMs owned by the system and is what you want on a server. The user session, `qemu:///session`, manages VMs belonging to one user and is invisible to the other. Running `sudo virsh` or `virsh -c qemu:///system` uses the system connection. Running `virsh` as an ordinary user who is not in the right group may connect to the session instead, and show an empty list although VMs exist.

### Power control

Four commands change the power state, and the difference between two of them matters. `virsh start <name>` boots a defined domain. `virsh shutdown <name>` asks the guest to shut down cleanly, like a short press of the power button. The guest's operating system receives the request, stops its services and powers off, which takes seconds to minutes. `virsh reboot <name>` does the same for a restart. `virsh destroy <name>` is different: it cuts power immediately, like pulling the plug. The name is unfortunate, because nothing is deleted. A guest killed this way can leave its filesystem in an inconsistent state, so use it only when `shutdown` has failed, for example on a hung guest.

If `shutdown` appears to do nothing, the guest may not be listening for the request. A guest needs ACPI support enabled, or the QEMU guest agent installed, to receive it. Check inside the guest, wait a minute, and only then use `destroy`.

### Looking at a domain

`virsh dominfo <name>` shows the state, memory, CPU count and whether autostart is set. `virsh domstats` reports live usage, such as CPU time and disk I/O. `virsh domifaddr <name>` lists the IP addresses of a running VM, which you need to reach it over SSH. It works for VMs on the default NAT network because libvirt hands out the addresses itself. On a bridged network libvirt does not control DHCP, so add `--source agent` if the guest agent is installed, or `--source arp`.

`virsh autostart <name>` starts the VM when the host boots, which you want for services and not for test machines. `virsh autostart --disable <name>` turns it off.

### The definition lives in XML

Everything about a VM is a single XML document. `virsh dumpxml <name>` prints it, and `virsh edit <name>` opens it in an editor and checks it when you save. Do not edit the file under `/etc/libvirt/qemu/` directly. libvirt will not reload it, and your edit can be overwritten. A change made to a running VM's definition is stored, but takes effect only after the guest is shut down and started again. So if you raise the memory of `test-base` from 2 GiB to 4 GiB while it runs, `virsh dominfo` will still show the old figure until you do a full `shutdown` and `start`. A `reboot` from inside the guest is not enough, because the QEMU process must be created again to pick up the new hardware.

### Removing a VM

`virsh undefine <name>` deletes the definition but leaves the disk image, which is a safe default and a common surprise: a host full of orphaned disks. Add `--remove-all-storage` to remove the disks as well. Check what a VM owns before you do, with `virsh domblklist <name>`, because a disk can be shared with another VM or be a template you still need. A disk that sits on a clone's backing file, described in lesson 5, is a case where deleting the base destroys other machines. Snapshots also count: `undefine` refuses to proceed while a VM has snapshot metadata, and you must delete the snapshots first or tell it to remove them with the metadata option.

### In practice

- A typical session with the template: look, start, find the address, make it start at boot, then stop it cleanly:

```bash
sudo virsh list --all
sudo virsh start test-base
sudo virsh domifaddr test-base
sudo virsh autostart test-base
sudo virsh shutdown test-base
```

`domifaddr` prints a table with the interface, the MAC address, the protocol and the address, for example `192.168.122.57/24`.

- Reach a VM from the host with `ssh user@<address>`, using the address from `domifaddr`.
- Remove a test VM and its disks, after looking at what it uses:

```bash
sudo virsh domblklist test-base
sudo virsh undefine test-base --remove-all-storage
```

### Common mistakes

- Thinking `virsh destroy` deletes the VM. It only powers it off, like pulling the plug.
- Using `virsh destroy` instead of `shutdown`, which can corrupt the guest's filesystem.
- Editing the XML file in `/etc/libvirt/qemu/` by hand. Use `virsh edit`, which validates it.
- Running `virsh` as a normal user and seeing an empty list because it connected to the user session. Use `sudo`, or `virsh -c qemu:///system`.

### Key ideas

- libvirt calls a VM a domain. `virsh list` shows running domains, and `virsh list --all` includes stopped ones.
- `shutdown` is a clean, requested shutdown. `destroy` is an immediate power cut and does not delete anything.
- `virsh domifaddr` finds a guest's address. `virsh autostart` starts it at boot.
- The VM's hardware is XML. Change it with `virsh edit`, and expect the change to apply after a restart.
- `virsh undefine` removes the definition and keeps disks unless you add `--remove-all-storage`.

### Key terms

- **Domain**: libvirt's name for a virtual machine.
- **virsh**: the command-line interface to libvirt.
- **Autostart**: starting a VM when the host boots.
- **Domain XML**: the file describing a VM's hardware.
- **Connection**: the libvirt instance `virsh` talks to, system or user session.

## Lesson 4: Disks and networks

A VM is only as useful as its storage and network. If the disk fills up, the guest stops working. If the network is the wrong type, the machines your colleagues need to reach are invisible to them. In this lesson you learn how libvirt stores guest disks, how to grow one, and how the two common network types differ. You finish able to choose the right network for a guest and to enlarge a disk without damaging it.

### Disk images and formats

To the host, a guest's disk is a file. The format of that file matters. **raw** is the plain bytes of the disk, so a 20 GiB raw disk takes 20 GiB on the host at once, and it is simple and slightly faster. **qcow2**, QEMU's own format, is **thin provisioned**: the file starts small and grows as the guest writes data, so a 20 GiB disk holding 3 GiB of data uses about 3 GiB of host space. It also supports snapshots and backing files, which lesson 5 uses. Most VMs use qcow2.

`qemu-img` is the tool for these files. `qemu-img create -f qcow2 disk.qcow2 20G` makes one, and `qemu-img info disk.qcow2` shows its **virtual size**, which is what the guest sees, and its **disk size**, which is what it uses on the host. The difference is the thin provisioning at work, and it is also its danger: you can promise guests more disk than the host has, and a host can fill up while every guest still believes it has room.

### Growing a disk

To grow a disk, resize the image, then tell the guest. The first part is `qemu-img resize disk.qcow2 +10G` with the VM shut down, or `virsh blockresize` on a running one. But a bigger disk does not make the guest's files bigger. Inside the guest the partition table still ends where it did and the filesystem fills only the old partition. You must then extend the partition, for example with `growpart`, and the filesystem, with `resize2fs` for ext4 or `xfs_growfs` for XFS. Forgetting the second half is the usual reason a resize seems to have done nothing.

### Storage pools

libvirt organises disks in **storage pools**, which are places it can create **volumes**. The pool called `default` is the directory `/var/lib/libvirt/images`. Pools can also be other directories, LVM volume groups or network storage. `virsh pool-list` shows the pools and `virsh vol-list default` shows the volumes in one. For a server that will hold many guests, put a pool on a separate, large filesystem so guests cannot fill the root filesystem. On `kvm01` that might be a pool called `vmdata` on a dedicated disk mounted at `/srv/vmdata`, created with `virsh pool-define-as` and started and set to autostart. New VMs can then name that pool in `--disk pool=vmdata,size=20`, and the system's own files stay safe if the guests grow.

### Two kinds of network

libvirt ships with a network called `default`. It is a **NAT network**: a virtual switch, shown on the host as the interface `virbr0`, with libvirt running a DHCP and DNS service for it. Guests get addresses from a private range, usually `192.168.122.0/24`, and can reach the outside world through the host, which rewrites their addresses as it forwards. Nothing outside can start a connection to them. This suits test machines and desktops, and it needs no setup.

A server that others must reach should instead sit on a **bridge**. A bridge is a virtual switch that includes the host's physical network interface, so guests appear on the real LAN with addresses from the real DHCP server, as if they were separate computers on the same switch. You select it with `--network bridge=br0`. Two cautions apply. Wi-Fi interfaces generally cannot be bridged. And when you change the host's own network to create the bridge, do it from the console, not over SSH, because moving the host's address onto the bridge briefly drops the connection.

### Adding hardware later

You can attach hardware to an existing guest. `virsh attach-disk` and `virsh attach-interface` add a disk or network card, and the option `--persistent` writes the change to the definition so it survives a shutdown. Without it, the device disappears at the next power cycle. There are two ways a change can be applied. A **live** change affects the running guest at once, and a **config** change edits only the stored definition for the next boot. `--persistent` means both on a running guest. Hot-adding a disk is safe for a guest that understands it, which every modern Linux guest does, and the new device appears with no reboot. Removing one is riskier: detach a disk with `virsh detach-disk` only after you have unmounted it inside the guest.

### In practice

- Inspect the networks and check the template's disk. The first command lists the networks libvirt knows and whether each is active and starts automatically:

```bash
sudo virsh net-list --all
sudo virsh net-start default
sudo virsh net-autostart default
sudo qemu-img info /var/lib/libvirt/images/test-base.qcow2
```

If `net-list` shows `default` as inactive, guests started on it get no network, and `net-start` brings it up.

- Add a second 10 GiB data disk to a running VM, as `vdb`:

```bash
sudo qemu-img create -f qcow2 /var/lib/libvirt/images/data.qcow2 10G
sudo virsh attach-disk test-base /var/lib/libvirt/images/data.qcow2 vdb \
  --driver qemu --subdriver qcow2 --persistent
```

Inside the guest the new disk shows up as `/dev/vdb`, empty. It still needs a partition and filesystem like any new disk.

### Common mistakes

- Using the NAT network for a server others must reach, without forwarding ports or switching to a bridge.
- Overcommitting storage: thin qcow2 files can fill the host's disk long before the guests look full.
- Resizing the image and forgetting to grow the filesystem inside the guest.
- Bridging a host's only network interface over SSH and losing the connection while doing it.

### Key ideas

- A guest disk is a file. qcow2 grows as it is used and supports snapshots, and raw takes its full size at once.
- `qemu-img info` shows the virtual size and the real size, and `qemu-img resize` grows the image. The guest must then grow its partition and filesystem.
- A storage pool is where libvirt keeps volumes. The `default` pool is `/var/lib/libvirt/images`.
- The `default` NAT network lets guests reach out but not be reached. A bridge puts a guest on the real LAN.
- `--persistent` keeps hardware changes after a restart.

### Key terms

- **qcow2**: QEMU's growing disk image format.
- **Thin provisioning**: allocating disk space only as data is written.
- **Storage pool**: a location where libvirt keeps disk volumes.
- **NAT network**: a private virtual network that reaches out through the host.
- **Bridge**: a virtual switch joining VMs to a physical network.

## Lesson 5: Snapshots and cloning

The template `test-base` is built and works. Before you upgrade it, you want a way back if the upgrade breaks it. And when three colleagues each need their own test machine, you do not want to run the installer three times. Both needs have a tool: a snapshot records a moment in a VM's life so you can return to it, and a clone makes an independent copy. This lesson explains how each works, what each is not, and how to make clones that do not collide with each other.

### Snapshots

A **snapshot** records the state of a VM's disk, and optionally its memory, at one moment. After taking one, you can change anything in the guest, and if the change goes badly, **revert** and the VM returns to what it was. Snapshots are cheap with qcow2 disks: the snapshot keeps the old data, and later writes go to new space, so the snapshot takes seconds and little disk. Take one before an upgrade, a configuration change, or any experiment.

`virsh snapshot-create-as <name> <snapshot>` creates one, `snapshot-list` shows them, `snapshot-revert` returns to one and `snapshot-delete` removes it. Internal snapshots, the default, need qcow2 disks. A snapshot taken while the guest runs can include its memory, so reverting resumes exactly where it was.

A snapshot is not a backup, and this is the most important thing to know. It lives alongside the disk image. If the disk is lost, corrupted or the host fails, the snapshots go with it. It also has a cost: the more snapshots stack up, the more the VM must track, and long chains slow it down and use space. Keep few, delete them when the change is accepted, and use real backups, copies on other storage, for anything you cannot lose. A good habit is to give each snapshot a name that says why it exists, such as `before-upgrade`, and a date in the description.

### Clones

A **clone** is an independent copy of a VM: its own disk files and its own definition. `virt-clone --original test-base --name test-01 --auto-clone` copies the disks, picks new names for them, and gives the new VM a new name, a new UUID and a new MAC address, so it can run beside the original. The original should be shut down first, because copying the disk of a running guest produces a copy that was taken mid-write and may be inconsistent.

A faster method uses a **backing file**. You create a new qcow2 disk that points at the template's disk as a read-only base and stores only the differences. It is created instantly and uses almost no space. The catch is that the base must never change while clones depend on it, and deleting or modifying it breaks every clone. Treat the base as read-only.

### Making clones unique

A clone is a copy of everything, including things that are meant to be unique. It has the same hostname, so two machines on the network have the same name. It has the same SSH host keys, so SSH clients complain that the host identity changed, and anyone who steals one machine's key can impersonate all. And it has the same **machine ID**, in `/etc/machine-id`, which some services use as an identity. Fix this before cloning with `virt-sysprep`, from the `libguestfs-tools` package, which opens the shut-down guest's disk and removes host keys, the machine ID, logs, and other machine-specific data, so the next boot generates fresh ones. For cloud images, cloud-init does the same job at first boot.

### A template workflow

Put these pieces together as routine. Build one VM, install updates, remove what should not be copied, shut it down, and keep it as the **template** that you only change on purpose. Each time someone needs a machine, clone the template, and the clone gets its own identity. When the template needs updating, snapshot it, update, test, and clone again. Clones you already made keep the old contents, so decide how long old clones live, and delete them with `virsh undefine --remove-all-storage` when their job ends. Name them in a pattern, such as the person or ticket, so that three months later you can tell which machines are safe to remove. A tidy host is the result of a small habit applied each time, not of a clean-up day.

### In practice

- You are about to upgrade the template. Snapshot, upgrade, and if it breaks, return:

```bash
sudo virsh snapshot-create-as test-base before-upgrade
sudo virsh snapshot-list test-base
sudo virsh snapshot-revert test-base before-upgrade
```

`snapshot-list` shows each snapshot's name, creation time and state. Once the upgrade is accepted, remove the snapshot with `sudo virsh snapshot-delete test-base before-upgrade`.

- Make three test VMs from the template:

```bash
sudo virsh shutdown test-base
sudo virt-sysprep -d test-base
for n in 01 02 03; do
  sudo virt-clone --original test-base --name test-$n --auto-clone
done
sudo virsh list --all
```

The last command should now show `test-base` and `test-01`, `test-02` and `test-03`, all shut off.

### Common mistakes

- Cloning a VM that is still running, which gives a copy with an inconsistent disk.
- Leaving the same hostname and SSH host keys on every clone.
- Keeping long chains of snapshots, which slow the VM and eat disk space.
- Treating a snapshot as a backup, or deleting a base image that other disks depend on.

### Key ideas

- A snapshot saves a VM's state so you can revert after a bad change. It is stored with the disk, so it is not a backup.
- `virsh snapshot-create-as`, `snapshot-list`, `snapshot-revert` and `snapshot-delete` manage snapshots. Internal snapshots need qcow2.
- `virt-clone --auto-clone` makes an independent copy with a new name, UUID and MAC. Shut the original down first.
- A backing file makes clones fast and small, but the base must never change.
- `virt-sysprep` removes host keys and the machine ID, so each clone is unique.

### Key terms

- **Snapshot**: a saved VM state that can be reverted to.
- **Clone**: an independent copy of a VM.
- **Backing file**: a read-only base image that a qcow2 disk builds on.
- **Template**: a prepared VM used as the source for clones.
- **Machine ID**: the identifier in `/etc/machine-id` that should be unique per machine.
