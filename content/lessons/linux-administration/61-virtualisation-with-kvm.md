# Module 61: Virtualisation with KVM

Virtual machines let one physical server run many isolated systems, each with its own kernel. On Linux the built-in answer is KVM, managed through libvirt. This module covers how KVM works and how to check a host for it, creating VMs with `virt-install`, managing them with `virsh`, giving them disks and networks, and taking snapshots and clones.

## Lesson 1: Hypervisors and KVM

A hypervisor is the software that lets several operating systems share one set of hardware. KVM turns the Linux kernel itself into one.

### Key ideas
- A **hypervisor** divides a host's CPU, memory, storage and network among **guests**, which are virtual machines (VMs). Each guest runs its own kernel.
- **KVM** (Kernel-based Virtual Machine) is part of the Linux kernel. It uses the CPU's virtualisation extensions: Intel VT-x (`vmx` flag) or AMD-V (`svm` flag). Without them, or with them switched off in firmware, KVM cannot run.
- **QEMU** emulates the virtual hardware (disk controllers, network cards, display). With KVM, guest code runs directly on the CPU, so it is close to native speed.
- **libvirt** is the management layer. It runs the `libvirtd` service (or modular daemons on newer releases), stores VM definitions as XML, and gives one API to many tools: `virsh`, `virt-install` and `virt-manager`.
- A VM is a heavier but stronger boundary than a container, because the guest has its own kernel. Use VMs when you need another operating system or stronger isolation.

### In practice
- Check for CPU support and the kernel modules:

```bash
grep -E -c '(vmx|svm)' /proc/cpuinfo
lsmod | grep kvm
ls -l /dev/kvm
```

- Install the packages. On Ubuntu and Debian: `sudo apt install qemu-kvm libvirt-daemon-system libvirt-clients virtinst`. On RHEL family: `sudo dnf install qemu-kvm libvirt virt-install`.
- Start the service and confirm it works. Add your user to the `libvirt` group to manage system VMs without `sudo` (the group is also called `libvirtd` on some Ubuntu releases):

```bash
sudo systemctl enable --now libvirtd
sudo virsh list --all
```

### Common mistakes
- Not enabling virtualisation in the BIOS or UEFI, so `/dev/kvm` does not exist.
- Expecting KVM to work inside another VM without nested virtualisation turned on.
- Confusing a user session (`qemu:///session`) with the system connection (`qemu:///system`), then not seeing the VMs created in the other one.
- Giving every guest more memory than the host has left for itself.

### Key terms
- **Hypervisor**: software that runs virtual machines.
- **KVM**: the Linux kernel's hypervisor feature.
- **QEMU**: the program that emulates a VM's hardware.
- **libvirt**: the management layer and API for VMs.

## Lesson 2: Creating VMs with virt-install

`virt-install` builds a new VM from a single command: its size, its disk, its network and the installation source.

### Key ideas
- A VM needs a name, memory, virtual CPUs, a disk, a network and something to boot from, such as an installer ISO.
- `--os-variant` tells libvirt which guest operating system this is, so it picks suitable virtual hardware. List the valid names with `osinfo-query os`.
- `--disk size=20` creates a new disk image of 20 GiB. `--cdrom` attaches an ISO, and `--location` points to an installation tree that lets you pass kernel arguments for an unattended install.
- `--graphics none` with `--extra-args 'console=ttyS0'` and `--location` gives a text-only install over the serial console, which suits servers with no desktop.
- Disk images for system VMs live in `/var/lib/libvirt/images/` by default.
- Many distributions publish ready-made cloud images. These boot in seconds and are configured with cloud-init, instead of running an installer.

### In practice
- Create a VM from an ISO:

```bash
sudo virt-install \
  --name test-base \
  --memory 2048 --vcpus 2 \
  --disk size=20 \
  --cdrom /var/lib/libvirt/images/debian-12-netinst.iso \
  --os-variant debian12 \
  --network network=default
```

- Check what variants your tools know about: `osinfo-query os | grep -i debian`.
- If the guest is a headless server, add `--graphics none` and connect with `virsh console test-base`. To leave the console, press `Ctrl+]`.

### Common mistakes
- Choosing a wrong or missing `--os-variant`, so the guest gets slow, emulated hardware.
- Giving a VM no free disk space on the filesystem holding `/var/lib/libvirt/images`.
- Forgetting that the installer must reach the end and shut down or reboot; a VM that is still at the installer is not finished.
- Creating several VMs by hand with the installer, instead of building one and cloning it.

### Key terms
- **Guest**: a virtual machine running on a host.
- **virt-install**: the command that creates a VM.
- **OS variant**: the guest OS profile that selects suitable virtual hardware.
- **cloud-init**: the tool that configures a cloud image on first boot.

## Lesson 3: Managing with virsh

`virsh` is the command-line client for libvirt. Once VMs exist, it starts, stops, inspects and removes them.

### Key ideas
- `virsh list` shows running VMs, and `virsh list --all` includes stopped ones. libvirt calls a VM a **domain**.
- `virsh start`, `virsh shutdown` (a clean shutdown, like pressing the power button), `virsh reboot` and `virsh destroy` (an immediate power-off, not a deletion) control the power state.
- `virsh autostart <name>` starts a VM when the host boots, and `virsh autostart --disable <name>` turns that off.
- `virsh dominfo`, `virsh domstats` and `virsh domifaddr` show settings, usage and IP addresses.
- A VM's definition is XML. `virsh dumpxml <name>` shows it, and `virsh edit <name>` changes it. A change to a running VM takes effect after it is shut down and started again.
- `virsh undefine <name>` removes the definition. It does not delete the disk image unless you add `--remove-all-storage`.

### In practice
- A typical session:

```bash
sudo virsh list --all
sudo virsh start test-base
sudo virsh domifaddr test-base
sudo virsh autostart test-base
sudo virsh shutdown test-base
```

- Reach a VM from the host with `ssh user@<address>`, using the address from `domifaddr`.
- Remove a test VM and its disks: `sudo virsh undefine test-base --remove-all-storage`.

### Common mistakes
- Thinking `virsh destroy` deletes the VM. It only powers it off, like pulling the plug.
- Using `virsh destroy` instead of `shutdown`, which can corrupt the guest's filesystem.
- Editing the XML file in `/etc/libvirt/qemu/` by hand. Use `virsh edit`, which validates it.
- Running `virsh` as a normal user and seeing an empty list because it connected to the user session. Use `sudo`, or `virsh -c qemu:///system`.

### Key terms
- **Domain**: libvirt's name for a virtual machine.
- **virsh**: the command-line interface to libvirt.
- **Autostart**: starting a VM when the host boots.
- **Domain XML**: the file describing a VM's hardware.

## Lesson 4: Disks and networks

A VM's storage is a file or volume, and its network is a virtual switch on the host. Both are managed by libvirt.

### Key ideas
- The most common disk format is **qcow2**, QEMU's format. It grows as data is written (thin provisioning) and supports snapshots and backing files. **raw** is simpler and a little faster, but takes its full size.
- `qemu-img create -f qcow2 disk.qcow2 20G` makes an image, `qemu-img info` shows its real and virtual size, and `qemu-img resize` grows it. After growing a disk, the guest still has to extend its own partition and filesystem.
- A **storage pool** is a place libvirt keeps volumes. The `default` pool is the directory `/var/lib/libvirt/images`. `virsh pool-list` and `virsh vol-list default` show them.
- The `default` network is NAT: a bridge called `virbr0` with its own DHCP and DNS, so guests can reach out but outside machines cannot reach in. Its subnet is usually `192.168.122.0/24`.
- For a VM to appear on the real LAN with its own address, attach it to a **bridge** that includes the host's physical interface, for example `--network bridge=br0`. Wi-Fi interfaces usually cannot be bridged this way.
- `virsh attach-disk` and `virsh attach-interface` add hardware, and `--persistent` keeps the change after a restart.

### In practice
- Inspect the networks and disks:

```bash
sudo virsh net-list --all
sudo virsh net-start default
sudo virsh net-autostart default
sudo qemu-img info /var/lib/libvirt/images/test-base.qcow2
```

- Add a second disk to a running VM:

```bash
sudo qemu-img create -f qcow2 /var/lib/libvirt/images/data.qcow2 10G
sudo virsh attach-disk test-base /var/lib/libvirt/images/data.qcow2 vdb \
  --driver qemu --subdriver qcow2 --persistent
```

### Common mistakes
- Using the NAT network for a server others must reach, without forwarding ports or switching to a bridge.
- Overcommitting storage: thin qcow2 files can fill the host's disk long before the guests look full.
- Resizing the image and forgetting to grow the filesystem inside the guest.
- Bridging a host's only network interface over SSH and losing the connection while doing it.

### Key terms
- **qcow2**: QEMU's growing disk image format.
- **Storage pool**: a location where libvirt keeps disk volumes.
- **NAT network**: a private virtual network that reaches out through the host.
- **Bridge**: a virtual switch joining VMs to a physical network.

## Lesson 5: Snapshots and cloning

Once one VM is built well, copy it. Snapshots protect against bad changes, and clones create new machines.

### Key ideas
- A **snapshot** records a VM's disk state, and optionally its memory, at one moment. `virsh snapshot-create-as`, `snapshot-list`, `snapshot-revert` and `snapshot-delete` manage them. Internal snapshots need qcow2 disks.
- A snapshot is not a backup. It lives alongside the disk, and losing the disk loses the snapshot.
- A **clone** is an independent copy. `virt-clone --original test-base --name test-01 --auto-clone` copies the disks and gives the new VM a new name, UUID and MAC address. The original should be shut down first.
- A faster alternative is a **backing file**: a new qcow2 disk that stores only its differences from a read-only base image. It is quick and small, but it depends on the base never changing.
- A clone starts with the same hostname, SSH host keys and machine ID as the original. **`virt-sysprep`** (from `libguestfs-tools`) removes these so each clone is unique, and cloud-init does the same job for cloud images.
- A good workflow is to build a **template** VM, update and clean it, shut it down, then clone it for each request.

### In practice
- Snapshot before a risky change, then go back:

```bash
sudo virsh snapshot-create-as test-base before-upgrade
sudo virsh snapshot-list test-base
sudo virsh snapshot-revert test-base before-upgrade
```

- Make three test VMs from a prepared template:

```bash
sudo virsh shutdown test-base
sudo virt-sysprep -d test-base
for n in 01 02 03; do
  sudo virt-clone --original test-base --name test-$n --auto-clone
done
sudo virsh list --all
```

### Common mistakes
- Cloning a VM that is still running, which gives a copy with an inconsistent disk.
- Leaving the same hostname and SSH host keys on every clone.
- Keeping long chains of snapshots, which slow the VM and eat disk space.
- Treating a snapshot as a backup, or deleting a base image that other disks depend on.

### Key terms
- **Snapshot**: a saved VM state that can be reverted to.
- **Clone**: an independent copy of a VM.
- **Backing file**: a read-only base image that a qcow2 disk builds on.
- **Template**: a prepared VM used as the source for clones.
