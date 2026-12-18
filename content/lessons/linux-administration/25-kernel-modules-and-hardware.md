# Module 25: Kernel Modules and Hardware

A new network card that does not appear is a classic ticket. This module shows how the kernel is versioned and updated, how drivers load as modules, how to list the hardware the system can see, how udev names devices, and how to read `dmesg` to find out why a device is not working.

## Lesson 1: Kernel versions and updates

The kernel is the part of the system that talks to hardware. Knowing which one is running is the first step in almost every hardware problem.

### Key ideas
- `uname -r` prints the running kernel release, such as `6.8.0-45-generic` or `5.14.0-427.el9.x86_64`. `uname -a` adds the hostname and architecture.
- Distributions ship their own kernel builds and backport fixes, so the version number alone does not tell you which fixes you have. Use the package changelog for that.
- Several kernels can be installed at once. Each has its own files in `/boot` (the kernel image and its initramfs) and its own modules in `/lib/modules/<release>/`. GRUB lists them at boot.
- A new kernel is installed by the package manager. It is **not used until you reboot**. Until then, `uname -r` still shows the old one.
- Keep at least one older kernel installed. If the new one fails to boot, pick the old one from the GRUB menu.
- Because modules are built for one exact kernel release, a mismatch between the running kernel and the installed modules is a common cause of "the driver is missing" after an update.

### In practice
- See the running kernel and the installed ones:

```bash
uname -r
ls /boot/vmlinuz-*
```

- On RHEL-family systems, list and update kernels with the package manager:

```bash
rpm -q kernel
sudo dnf upgrade kernel
```

- On Debian and Ubuntu:

```bash
dpkg -l 'linux-image-*' | grep ^ii
sudo apt update && sudo apt install --only-upgrade linux-image-generic
```

- After the reboot, confirm the new release with `uname -r`.

### Common mistakes
- Assuming the new kernel is running because the package installed.
- Removing every old kernel, leaving nothing to fall back to.
- Comparing kernel version numbers between distributions to judge patch level.
- Updating the kernel on a production server with no maintenance window.

### Key terms
- **Kernel release**: the version string reported by `uname -r`.
- **vmlinuz**: the compressed kernel image in `/boot`.
- **initramfs**: the early filesystem loaded with the kernel.
- **Backport**: a fix copied from a newer kernel into an older one.
- **/lib/modules**: where each kernel's modules are stored.

## Lesson 2: Loading and blacklisting modules

Most drivers are not built into the kernel. They are modules that load when needed, and you can control that.

### Key ideas
- A **kernel module** is a file ending in `.ko` (often compressed) that adds a driver or feature to the running kernel.
- `lsmod` lists loaded modules. `modinfo <name>` shows a module's description, parameters and the hardware ids it supports.
- `modprobe <name>` loads a module and the modules it depends on. `modprobe -r <name>` removes it. Prefer `modprobe` over the lower level `insmod` and `rmmod`, which do not resolve dependencies.
- A module loaded with `modprobe` lasts until reboot. To load one at every boot, list its name in a file under `/etc/modules-load.d/`, such as `/etc/modules-load.d/e1000e.conf`.
- Module options go in `/etc/modprobe.d/*.conf` with the `options` keyword, for example `options e1000e InterruptThrottleRate=3000`.
- To stop a module loading automatically, add `blacklist <name>` in `/etc/modprobe.d/`. A blacklist stops automatic loading by alias, but you can still load the module by hand. Use `install <name> /bin/false` to block it harder.
- After changing blacklists or options for a module that is used in early boot, rebuild the initramfs (`dracut -f` on RHEL-family, `update-initramfs -u` on Debian and Ubuntu).
- A module cannot be removed while something uses it. `lsmod` shows a use count in the `Used by` column.

### In practice
- Find, inspect and load a driver:

```bash
lsmod | grep e1000e
modinfo e1000e | head
sudo modprobe e1000e
```

- Load it at every boot and set an option:

```bash
echo e1000e | sudo tee /etc/modules-load.d/e1000e.conf
echo 'options e1000e debug=1' | sudo tee /etc/modprobe.d/e1000e.conf
```

- Block a conflicting driver and rebuild the initramfs:

```bash
echo 'blacklist nouveau' | sudo tee /etc/modprobe.d/blacklist-nouveau.conf
sudo update-initramfs -u
```

### Common mistakes
- Using `insmod` with a path and missing the dependencies.
- Loading a module with `modprobe` and forgetting it will not survive a reboot.
- Blacklisting a module but not rebuilding the initramfs, so it still loads early.
- Typing an option the module does not have. Check with `modinfo -p <name>`.

### Key terms
- **Module**: a loadable piece of kernel code, usually a driver.
- **modprobe**: the tool that loads and removes modules with their dependencies.
- **Blacklist**: a rule that stops a module loading automatically.
- **modules-load.d**: the directory of files listing modules to load at boot.
- **modprobe.d**: the directory of module options and blacklists.

## Lesson 3: Listing hardware: lspci, lsusb, lscpu

Before you fix a device you must confirm the system can see it. A few commands answer that.

### Key ideas
- `lspci` lists devices on the PCI bus: network cards, storage controllers, graphics and more. Most onboard devices appear here too.
- `lspci -nn` adds the numeric vendor and device ids, such as `[8086:15b8]`. Those ids are what you search for when you look up a driver.
- `lspci -k` shows, for each device, the **kernel driver in use** and the modules that could handle it. A device with no "Kernel driver in use" line has no driver bound.
- `lsusb` lists USB devices. `lsusb -t` shows them as a tree.
- `lscpu` summarizes the processor: model, sockets, cores, threads and virtualization support. `lsblk` lists disks and `ip link` lists network interfaces.
- `lshw` gives a fuller inventory and may need `sudo` for complete output. `dmidecode` reads firmware tables for serial numbers and memory slots, and needs root.
- If a card is not in `lspci`, the problem is below the operating system: seating, power, slot or BIOS settings. If it is listed without a driver, the problem is software.

### In practice
- Check the network cards and their drivers:

```bash
lspci -nn | grep -i ethernet
lspci -k | grep -A3 -i ethernet
```

- Check the processor and USB devices:

```bash
lscpu | head -15
lsusb
```

- Compare with what the OS has created:

```bash
ip link
```

### Common mistakes
- Looking for a driver problem when the device is not even listed on the bus.
- Reading only the device name and ignoring the numeric ids.
- Forgetting `-k`, so you never see whether a driver is bound.
- Running `dmidecode` without root and assuming the output is empty.

### Key terms
- **PCI**: the bus that most internal devices use.
- **Vendor and device id**: the pair of numbers that identify a device model.
- **Driver in use**: the module currently controlling a device.
- **lshw**: a tool that prints a hardware inventory.
- **DMI**: firmware tables with hardware details.

## Lesson 4: udev rules and device names

When a device appears or disappears, `udev` decides what to do about it and what to call it.

### Key ideas
- **udev** is the device manager, run by `systemd-udevd`. It receives events from the kernel, loads the right modules, and creates device nodes in `/dev`.
- Names such as `/dev/sda` depend on detection order and can change. For stable references use `/dev/disk/by-uuid/`, `/dev/disk/by-id/` and `/dev/disk/by-path/`.
- Network interfaces on current systemd systems use **predictable names** such as `enp3s0` (Ethernet, PCI bus 3, slot 0) or `wlp2s0`, rather than `eth0`.
- Rules are text files ending in `.rules`. Your own go in `/etc/udev/rules.d/`, which takes priority over the packaged rules in `/usr/lib/udev/rules.d/`. Files are processed in lexical order, so a `99-` prefix runs last.
- A rule has match keys (`==`) and assignment keys (`=`), for example matching a USB vendor id and setting a `SYMLINK` or a `MODE`.
- `udevadm info` shows the properties a rule can match on. `udevadm monitor` prints events live as you plug a device in.
- After editing rules, run `udevadm control --reload`. Apply them to existing devices with `udevadm trigger`.
- Test a rule without touching the device using `udevadm test`.

### In practice
- Watch events while you connect a device:

```bash
udevadm monitor --udev
```

- Read the properties of a device:

```bash
udevadm info --query=property --name=/dev/sdb
```

- A rule that gives a USB serial adapter a fixed name (the ids are examples):

```bash
echo 'SUBSYSTEM=="tty", ATTRS{idVendor}=="0403", ATTRS{idProduct}=="6001", SYMLINK+="ttyConsole"' | sudo tee /etc/udev/rules.d/99-console.rules
sudo udevadm control --reload
sudo udevadm trigger
```

### Common mistakes
- Using `/dev/sdb` in `fstab` or scripts and finding it is a different disk after a reboot.
- Putting custom rules in `/usr/lib/udev/rules.d/`, where package updates can replace them.
- Using `=` where a match needs `==`, which assigns instead of comparing.
- Forgetting to reload the rules after editing them.

### Key terms
- **udev**: the device manager that creates device nodes and names.
- **Device node**: a file in `/dev` that represents a device.
- **Predictable interface name**: a name built from the hardware location, such as `enp3s0`.
- **udev rule**: a line that matches an event and sets names or actions.
- **udevadm**: the tool for querying and controlling udev.

## Lesson 5: Reading dmesg for hardware problems

The kernel logs what it finds and what fails. `dmesg` is where a hardware ticket is usually solved.

### Key ideas
- `dmesg` prints the **kernel ring buffer**: messages from boot onward about drivers, devices and errors. The buffer has a fixed size, so old lines can be overwritten on a busy system.
- Reading it often needs root. Many distributions restrict it with `kernel.dmesg_restrict`, so use `sudo dmesg`.
- Useful options: `-T` for readable timestamps (these can be inaccurate on a machine that has suspended), `-H` for paging and colour, `--level=err,warn` to filter, and `-w` to follow new messages.
- `journalctl -k` shows kernel messages from the journal, and `journalctl -k -b -1` shows the previous boot, which `dmesg` cannot.
- Typical clues: a firmware file that could not be loaded (`firmware: failed to load`), a link that never comes up, a device that "failed to initialize", or a driver that reports no matching hardware.
- A missing firmware file is fixed by installing the firmware package, for example `linux-firmware`.
- Work in order: confirm the device on the bus, check the driver is bound, read `dmesg` for errors, fix, then make it persistent.

### In practice
- Find messages about a network card:

```bash
sudo dmesg -T | grep -i -E 'eth|enp|e1000|firmware'
sudo dmesg --level=err,warn
```

- Follow messages while you load the module and plug in the cable:

```bash
sudo dmesg -w
```

- Check the previous boot and the link state:

```bash
sudo journalctl -k -b -1 | tail -30
ip link show
```

### Common mistakes
- Reading `dmesg` without filtering and missing the one relevant line.
- Trusting `-T` timestamps after the machine has been suspended.
- Fixing a problem by hand and not making it persistent, so it returns after reboot.
- Skipping the physical check (cable, slot, power) when the card is not on the bus.

### Key terms
- **Ring buffer**: the fixed-size memory area where the kernel stores its messages.
- **dmesg**: the command that prints the kernel ring buffer.
- **Firmware**: code a device needs loaded before it works.
- **journalctl -k**: kernel messages read from the journal.
- **Link**: the connection state of a network interface.
