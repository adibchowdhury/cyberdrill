# Module 25: Kernel Modules and Hardware

A new network card that does not appear is a classic ticket. This module follows one such ticket from start to finish on a server called app01: you learn how the kernel is versioned and updated, how drivers load as modules, how to list the hardware the system can see, how udev names devices, and how to read `dmesg` to find out why a device is not working.

## Lesson 1: Kernel versions and updates

The ticket reads: "app01 has a second network card for the backup network, but the system does not show it." Before you touch any hardware, you need to know what software sits between the card and the programs that want to use it. That software is the kernel, the core of the operating system. It is the one program that is allowed to talk to hardware directly, and every other program asks it to read a disk, send a packet or draw on a screen. Which kernel is running, and whether it matches the files installed on disk, is the first fact to establish in almost every hardware problem. By the end of this lesson you can find the running kernel, list the ones installed, update safely and explain why a reboot is part of the update.

### What a kernel version tells you

Run `uname -r` and the system prints the **kernel release**, for example `6.8.0-45-generic` on Ubuntu or `5.14.0-427.el9.x86_64` on RHEL 9. The first numbers are the upstream version, the kernel as the Linux kernel developers published it: major 6, minor 8, then a patch level. Whatever follows is added by the distribution. On Ubuntu `45` is a build number and `generic` is the flavour; on RHEL `427.el9.x86_64` is the build, the release of Enterprise Linux it belongs to and the processor architecture. `uname -a` prints the same release together with the hostname, the build date and the architecture.

Do not compare these numbers between distributions to judge how up to date a server is. A distribution takes the kernel it ships and copies selected security and bug fixes into it from newer versions, which is called **backporting**. RHEL 9 still reports `5.14` years after that version was current upstream, yet it contains fixes written for much newer kernels. So the version string tells you which build is running, not which fixes it has. To learn whether a particular fix is included, read the package changelog (`rpm -q --changelog kernel` on RHEL, `apt changelog linux-image-$(uname -r)` on Ubuntu) or the distribution's security notices.

### What is installed and where it lives

A kernel is not one file. Installing a kernel package puts several things on disk, all tied to its exact release string. The compressed kernel image is `/boot/vmlinuz-<release>`. Next to it sits an **initramfs**, a small temporary filesystem the boot loader loads together with the kernel. It holds just enough drivers and tools for the kernel to find the real root filesystem, and the boot lessons in this path return to it. Last, the kernel's modules, which you meet in the next lesson, live in their own directory, `/lib/modules/<release>/`.

Because everything is filed under the release string, several kernels can be installed side by side without overwriting each other. Run `ls /boot/vmlinuz-*` and you normally see two or three. The boot loader, GRUB, lists them in its menu, and the newest is the default. This is a safety feature, and it has a consequence you should keep in mind: when a new kernel package is installed, the machine keeps running the old kernel until the next reboot. `uname -r` still prints the old release, and the new one only takes over when the server restarts. Many "I updated but nothing changed" tickets are simply a server that was never rebooted.

### Updating a kernel safely

The package manager installs new kernels like any other package. On RHEL-family systems `sudo dnf upgrade kernel` fetches the newest build, and `rpm -q kernel` lists every installed one. On Debian and Ubuntu the package is named `linux-image-<flavour>`: `dpkg -l 'linux-image-*'` lists them, and `sudo apt install --only-upgrade linux-image-generic` upgrades the generic one. Both families keep a few old kernels and remove the oldest as new ones arrive, which is exactly what you want. On RHEL-family systems the limit is the `installonly_limit` setting in `/etc/dnf/dnf.conf`, which defaults to 3 and never removes the kernel that is running.

Plan the reboot, because it interrupts every service on the machine. On a production server, schedule it in a maintenance window and tell the people who use the server. After the reboot, run `uname -r` again and confirm that the release changed. If the new kernel does not boot, restart the machine, open the GRUB menu and choose the previous entry. That fallback only works if an old kernel is still installed, so never remove every old kernel to "clean up".

There is one more link in the chain, and it explains the most common surprise after an update. Modules are built for one exact kernel release. If a driver for the running kernel is missing from `/lib/modules/$(uname -r)/`, that driver cannot load. This happens when a kernel is removed while it is still running, or when a third-party driver was built for the old kernel and not rebuilt for the new one. When "the driver disappeared after the update", compare `uname -r` with the directories in `/lib/modules` first.

### Back to app01

For the ticket, the first commands cost nothing and rule out a lot. `uname -r` tells you the running kernel, `ls /boot/vmlinuz-*` tells you whether a newer one is waiting for a reboot, and `ls /lib/modules` confirms that modules exist for the release you are running. If those agree, the kernel is not the problem, and you move on to the drivers themselves in the next lesson. Write the running release in the ticket as well, because whoever picks it up later needs to know which kernel the symptom was seen on.

### In practice

- You are asked whether app01 is running the kernel that was patched last week. Compare the running release with the installed ones:

```bash
uname -r
ls /boot/vmlinuz-*
```

If the newest file in `/boot` has a higher release than `uname -r` prints, the update is installed but the server has not been rebooted.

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

- After the reboot, confirm the new release with `uname -r`, and check that `/lib/modules/$(uname -r)` exists.

### Common mistakes

- Assuming the new kernel is running because the package installed.
- Removing every old kernel, leaving nothing to fall back to.
- Comparing kernel version numbers between distributions to judge patch level.
- Updating the kernel on a production server with no maintenance window.

### Key ideas

- `uname -r` prints the running kernel release. Distributions add their own build information to the upstream version and backport fixes, so use the changelog to learn which fixes you have.
- Each kernel has its image and initramfs in `/boot` and its modules in `/lib/modules/<release>/`, so several can be installed at once.
- A new kernel is not used until you reboot. Keep at least one older kernel as a fallback.
- Modules match one kernel release exactly, so a mismatch is a common cause of a missing driver.

### Key terms

- **Kernel release**: the version string reported by `uname -r`.
- **vmlinuz**: the compressed kernel image in `/boot`.
- **initramfs**: the early filesystem loaded with the kernel.
- **Backport**: a fix copied from a newer kernel into an older one.
- **/lib/modules**: where each kernel's modules are stored.

## Lesson 2: Loading and blacklisting modules

On app01 the kernel is fine, but the second network card still has no interface. A card needs a driver, a piece of kernel code that knows how to talk to that particular chip. If every driver for every card, disk controller and USB device ever made were built into the kernel, it would be huge and slow to start. Linux instead keeps most drivers as separate files called **kernel modules** and loads each one only when the hardware calls for it. By the end of this lesson you can see which modules are loaded, load and remove one by hand, make a setting survive a reboot, and stop an unwanted module from loading.

### What a module is and how to inspect one

A kernel module is a file ending in `.ko`, often compressed to `.ko.xz` or `.ko.zst`, stored under `/lib/modules/<release>/`. When loaded, it becomes part of the running kernel and runs with full privileges, which is why only root can load one. The drivers for most network cards, disk controllers, file systems and USB devices are modules.

`lsmod` lists what is loaded now. It has three columns: the module name, its size, and `Used by`, a count followed by the names of modules or users that depend on it. The count matters, because a module that is in use cannot be removed.

`modinfo <name>` describes a module without loading it. It prints the file path, a description, the licence, any **parameters** (settings the module accepts when it loads), and a list of `alias` lines. Those aliases encode the hardware the module supports, such as `pci:v00008086d000015B8...` for an Intel network card. They are how the system matches a device to a driver, as the next lesson shows.

```bash
lsmod | grep e1000e
modinfo e1000e | head
modinfo -p e1000e
```

The last form, `-p`, prints only the parameters, which is the quickest way to learn which options a module accepts.

### Loading and removing with modprobe

To load a module by hand you use `modprobe`. Run as root, `sudo modprobe e1000e` finds the module for the running kernel, loads any modules it depends on first, then loads it. The dependency data comes from a file generated by `depmod`, which package installs run for you. `sudo modprobe -r e1000e` removes the module, and it refuses if something still uses it.

You will also see `insmod` and `rmmod`. They load and remove a single module file and know nothing about dependencies, so `insmod` fails with an "unknown symbol" error if a required module is not already present. Treat them as low-level tools and use `modprobe` in your own work.

A module you load with `modprobe` stays loaded only until the next reboot. That is useful for testing: you load the driver, see whether the card appears, and if it does, make the change permanent in the next step.

### Making it permanent: boot-time loading and options

Most of the time you do not need to do anything, because the kernel loads a driver automatically when it detects a device whose id matches one of the module's aliases. For the exceptions, systemd reads files in `/etc/modules-load.d/` at boot, each ending in `.conf` and containing one module name per line. Putting `e1000e` in `/etc/modules-load.d/e1000e.conf` loads it every boot. The `systemd-modules-load` documentation itself notes that relying on automatic loading is usually better than a static list, so use this for modules that are not triggered by hardware, such as `br_netfilter` or a storage module you always need.

Options go in `/etc/modprobe.d/`, in files ending in `.conf`. A line such as `options e1000e InterruptThrottleRate=3000` makes modprobe pass that parameter whenever it loads the module. Check the name with `modinfo -p` first. A misspelt parameter makes the load fail or be ignored.

### Stopping a module from loading

Sometimes two drivers claim the same hardware, or a driver is known to be faulty, and you want one never to load. The tool is the `blacklist` line in a file under `/etc/modprobe.d/`, for example `blacklist nouveau` to keep the open-source graphics driver away from a GPU that needs the proprietary one.

Read exactly what it promises. The modprobe.d manual states that a blacklist makes the system ignore the module's own aliases, which are the hardware matches. So hardware detection no longer loads it. It does not stop the module loading when it is requested by name, for example by an administrator or as a dependency of another module. To block it completely, add a line `install nouveau /bin/false`, which replaces the load with a command that fails. The manual calls this older form discouraged and describes a newer `mask nouveau` line that blocks loading directly or through any alias. Whether your system's modprobe understands `mask` depends on its version, while `install ... /bin/false` is still widespread and works on older systems too.

Finally, a module needed during early boot is loaded from the initramfs, not from the disk. If you blacklist or add options for such a module, the initramfs still contains the old settings until you rebuild it: `sudo update-initramfs -u` on Debian and Ubuntu, `sudo dracut -f` on RHEL-family systems. Skipping this is the classic reason a blacklist "does nothing" at boot but works after the system is up.

### Back to app01

In the ticket, you try the obvious step. The card is an Intel adapter that uses `e1000e`, `lsmod | grep e1000e` shows nothing, and `sudo modprobe e1000e` loads it silently, which means no error. You then check whether an interface appeared with `ip link`. In the next lessons you learn to tell whether the card is even visible to the system, which is the better first check, but loading the module is how you test a driver quickly. Note that a silent success from `modprobe` only means the module loaded; it does not prove the module found any hardware to control.

### In practice

- Find, inspect and load a driver:

```bash
lsmod | grep e1000e
modinfo e1000e | head
sudo modprobe e1000e
```

- Load it at every boot and set an option (the option name is an example; confirm real ones with `modinfo -p`):

```bash
echo e1000e | sudo tee /etc/modules-load.d/e1000e.conf
echo 'options e1000e debug=1' | sudo tee /etc/modprobe.d/e1000e.conf
```

- Block a conflicting driver and rebuild the initramfs on Ubuntu:

```bash
echo 'blacklist nouveau' | sudo tee /etc/modprobe.d/blacklist-nouveau.conf
sudo update-initramfs -u
```

### Common mistakes

- Using `insmod` with a path and missing the dependencies.
- Loading a module with `modprobe` and forgetting it will not survive a reboot.
- Blacklisting a module but not rebuilding the initramfs, so it still loads early.
- Typing an option the module does not have. Check with `modinfo -p <name>`.

### Key ideas

- A kernel module is a loadable driver or feature. `lsmod` lists loaded ones and `modinfo` describes a module, including its parameters.
- `modprobe` loads a module with its dependencies and `modprobe -r` removes it. Prefer it to `insmod` and `rmmod`. A manual load lasts until reboot.
- Files in `/etc/modules-load.d/` load modules at boot, and `/etc/modprobe.d/` holds options and blacklists.
- `blacklist` blocks loading by hardware alias only. Use `install <name> /bin/false` to block loading by name too, and rebuild the initramfs for early-boot modules.

### Key terms

- **Module**: a loadable piece of kernel code, usually a driver.
- **modprobe**: the tool that loads and removes modules with their dependencies.
- **Parameter**: a setting a module accepts when it loads.
- **Blacklist**: a rule that stops a module loading automatically.
- **modules-load.d**: the directory of files listing modules to load at boot.
- **modprobe.d**: the directory of module options and blacklists.

## Lesson 3: Listing hardware: lspci, lsusb, lscpu

The module loaded without an error on app01, yet `ip link` still shows only one network interface. Now you must answer the question that decides the whole ticket: does the operating system see the card at all? There are two very different situations. In one the card is invisible, which means the fault is below Linux, in the slot, the power or the firmware settings. In the other the card is visible but no driver is attached, which is a software problem you can fix. A few listing commands tell the two apart in seconds. By the end of this lesson you can list the devices on the PCI and USB buses, read vendor and device ids, check which driver controls a device, and get the processor and firmware details.

### How devices are connected

Most internal devices on a server, such as network cards, storage controllers, graphics adapters and many onboard chips, hang off a bus called **PCI** (PCI Express in current machines). Each device on the bus announces itself with two numbers: a **vendor id** that identifies the manufacturer and a **device id** that identifies the model. Intel's vendor id is `8086`, so a device shown as `8086:15b8` is one specific Intel model. The kernel reads these ids and uses them to pick the right module, using the alias lines you saw in the last lesson.

External devices and many internal ones such as keyboards, storage sticks and serial adapters use **USB**, which has its own bus and its own pair of vendor and product ids.

### Listing PCI devices

`lspci` prints one line per PCI device, with its bus address first. On app01 you might see:

```
02:00.0 Ethernet controller: Intel Corporation Ethernet Connection I219-V
03:00.0 Ethernet controller: Intel Corporation I210 Gigabit Network Connection
```

The leading `02:00.0` is the device's address on the bus. Add `-nn` and each line also shows the ids in square brackets, such as `[8086:15b8]`. Use these numbers when you search for a driver or a bug report: the marketing name can vary between sellers, but the ids are exact.

The option that answers the key question is `-k`. For every device it adds `Kernel driver in use:`, the module currently controlling the device, and `Kernel modules:`, the modules that could drive it. For example:

```
03:00.0 Ethernet controller: Intel Corporation I210 Gigabit Network Connection
        Kernel driver in use: igb
        Kernel modules: igb
```

A device that has no `Kernel driver in use` line has no driver attached. That tells you the card is visible and the fault is software: the right module is not loaded, is blacklisted, or does not exist for this kernel. Here the `Kernel modules` line even names the one to try. The `-k` output also protects you from guessing: without it you might spend an hour loading a driver that is already attached and working. And if the card is absent from `lspci` entirely, no module will help. Check that it is seated in the slot, that the server has power to that slot, and that the slot is enabled in the firmware settings.

### USB, processors and the rest

`lsusb` lists USB devices with their ids and `lsusb -t` draws them as a tree of hubs and devices, which helps when a device only fails behind a particular hub. `lscpu` summarises the processor: model name, architecture, the number of sockets, cores and threads, and whether virtualisation extensions are available. For disks, `lsblk` is the right tool, and for network interfaces it is `ip link`, which lists what the operating system has created from the devices it found.

For a broader inventory, `sudo lshw -short` prints a one-line-per-device summary of the whole machine, and without root some of its output is incomplete. `sudo dmidecode` reads the firmware's own tables and shows what the manufacturer recorded: system serial number, BIOS version and which memory slots hold modules. It needs root because it reads protected memory. These two are what you quote when you open a case with a hardware vendor.

### Back to app01

You run `lspci -nn | grep -i ethernet` on app01 and see two controllers, so the second card is physically fine. Then `lspci -k` shows the I210 line with no `Kernel driver in use`. The card is there and the driver, `igb`, is the module that could handle it. So the problem is software, and the next step is to find out why `igb` is not attached. That is the job of the last lesson in this module, where `dmesg` explains what the kernel tried and why it failed.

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

- Compare with what the operating system has created from the devices:

```bash
ip link
```

### Common mistakes

- Looking for a driver problem when the device is not even listed on the bus.
- Reading only the device name and ignoring the numeric ids.
- Forgetting `-k`, so you never see whether a driver is bound.
- Running `dmidecode` without root and assuming the output is empty.

### Key ideas

- `lspci` lists PCI devices. `-nn` adds the vendor and device ids and `-k` shows the kernel driver in use.
- A device with no `Kernel driver in use` line is visible but has no driver. A device missing from `lspci` is a hardware, power or firmware problem.
- `lsusb` lists USB devices, `lscpu` summarises the processor, and `lsblk` and `ip link` show disks and interfaces.
- `lshw` and `dmidecode` give an inventory and firmware details, and need root for complete output.

### Key terms

- **PCI**: the bus that most internal devices use.
- **Vendor and device id**: the pair of numbers that identify a device model.
- **Driver in use**: the module currently controlling a device.
- **lshw**: a tool that prints a hardware inventory.
- **DMI**: firmware tables with hardware details.

## Lesson 4: udev rules and device names

The `igb` driver is now attached to app01's second card, but when the technician asks which interface is the backup network, the answer is neither `eth1` nor anything obvious. Meanwhile a different server's USB disk was `/dev/sdb` yesterday and `/dev/sdc` today. Both puzzles come from the same component. Every device the kernel finds becomes an event, and a service called **udev** listens for those events, loads modules, creates the files you use to reach the device and decides what to call it. By the end of this lesson you can explain how devices get their names, use stable names in configuration, and write a simple rule of your own.

### How a device becomes a file

Linux presents most hardware as files under `/dev`, called **device nodes**: a disk is `/dev/sda`, a terminal is `/dev/tty1`, and so on. Programs open the node and the kernel connects them to the hardware. Something has to create those nodes when a device appears and remove them when it goes away. That is udev, running as `systemd-udevd`. The kernel sends it an event, such as "a USB disk was plugged in". udev reads the device's properties, checks its rule files for matches, loads any module the device needs, creates the node in `/dev`, and can add extra names, set permissions and run commands.

### Why you cannot trust /dev/sdb

A name such as `/dev/sdb` is handed out in detection order: the first disk found is `sda`, the next `sdb`. Add a disk, change a cable or boot with a USB stick plugged in, and the order changes. A line in `/etc/fstab` or a script that says `/dev/sdb1` may then point at a different disk, and the next command formats or mounts the wrong one.

udev solves this by also creating stable links under `/dev/disk/`. `/dev/disk/by-uuid/` names a filesystem by its UUID, an identifier stored in the filesystem itself, so it follows the data. `/dev/disk/by-id/` uses the device's model and serial number, and `/dev/disk/by-path/` uses the physical slot it is plugged into. Use a stable name in `fstab`, scripts and monitoring. `lsblk -f` shows each filesystem's UUID, and `ls -l /dev/disk/by-uuid` shows which device each one points to.

Network interfaces had the same problem. The old names `eth0` and `eth1` were assigned in detection order, so two cards could swap names after a reboot. Current systemd-based distributions use **predictable names** built from the hardware location: `enp3s0` means Ethernet, PCI bus 3, slot 0, and `wlp2s0` is a wireless card. The name stays the same as long as the card stays in the same slot. So on app01 the backup card is `enp3s0`, a name that tells you where it is.

### Writing a rule

udev rules are plain text files ending in `.rules`. Packages install theirs in `/usr/lib/udev/rules.d/` and administrators add their own to `/etc/udev/rules.d/`. A file in `/etc` takes precedence over a file of the same name in `/usr/lib`, which is why your changes belong in `/etc` and not in the packaged directory, where an update can replace them. Files are processed in order of their names, so a number prefix sets the order, and `99-` runs last.

A rule is a comma-separated list of keys. Match keys use `==` and decide whether the rule applies. Assignment keys use `=` or `+=` and say what to do. For example:

```
SUBSYSTEM=="tty", ATTRS{idVendor}=="0403", ATTRS{idProduct}=="6001", SYMLINK+="ttyConsole"
```

This reads: for a device in the `tty` subsystem whose USB vendor id is `0403` and product id is `6001`, add a symbolic link named `/dev/ttyConsole`. A single `=` where you meant `==` assigns instead of comparing, and the rule then misbehaves or breaks, so check every key.

To write a rule you need the properties to match. `udevadm info --attribute-walk --name=/dev/ttyUSB0` lists attributes of the device and its parents, and `udevadm info --query=property --name=/dev/sdb` lists its environment properties. `udevadm monitor --udev` prints events live while you plug the device in, which shows what udev sees.

### Applying and testing

udev reads rules at start and when told to reload. After editing, run `sudo udevadm control --reload` to make it re-read the files. A reload does not touch devices that already exist; `sudo udevadm trigger` replays events for them so the new rule applies. To check a rule without changing anything on the device, `sudo udevadm test /sys/class/tty/ttyUSB0` shows what udev would do for that device and which rule files it used. Run it first when a rule seems to be ignored, because its output names the files it read and the keys that failed to match, which is usually enough to find a typo.

### Back to app01

For app01 you now know the card is `enp3s0` and you write that in the backup job's configuration. For the USB console adapter on a rack server, you use the rule above so the monitoring script always opens `/dev/ttyConsole`, whatever order the adapters were plugged in. The ids in the rule are examples, so read your own device's values with `udevadm info`. After the reload and trigger, `ls -l /dev/ttyConsole` should show a link pointing at the real device node, and if it does not, the match keys do not fit that device.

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

### Key ideas

- udev, run by `systemd-udevd`, receives kernel events, loads modules, creates device nodes in `/dev` and names them.
- `/dev/sdX` names depend on detection order. Use `/dev/disk/by-uuid/`, `by-id/` or `by-path/` for stable references.
- Network interfaces have predictable names such as `enp3s0` that come from the hardware location.
- Your own rules go in `/etc/udev/rules.d/`. Match keys use `==`, assignments use `=`, and you reload with `udevadm control --reload` and apply with `udevadm trigger`.

### Key terms

- **udev**: the device manager that creates device nodes and names.
- **Device node**: a file in `/dev` that represents a device.
- **Predictable interface name**: a name built from the hardware location, such as `enp3s0`.
- **udev rule**: a line that matches an event and sets names or actions.
- **udevadm**: the tool for querying and controlling udev.

## Lesson 5: Reading dmesg for hardware problems

Back on app01 the card is on the bus, the right module exists, and still the interface does not come up. Something went wrong between the kernel and the device, and the kernel wrote down what it was. The place it writes is a memory area called the **kernel ring buffer**, and the command that prints it is `dmesg`. This lesson shows how to read it efficiently, what the typical hardware messages mean, and how to turn a one-off fix into a lasting one. By the end you can find the lines that matter and follow a fixed order of checks.

### What dmesg shows

From the first moment of boot, the kernel logs what it finds and what fails: each device detected, each driver that attached, each error. These messages are kept in the ring buffer, a block of memory of fixed size. When it fills up, new messages overwrite the oldest, so on a busy, long-running machine the boot messages may already be gone. The journal, which you read with `journalctl`, keeps kernel messages on disk as well, covered below.

Many systems restrict `dmesg` to root through the setting `kernel.dmesg_restrict`, so if you get "Operation not permitted", use `sudo dmesg`. Each line starts with a timestamp in seconds since boot, such as `[ 12.345678]`. Add `-T` for readable dates. The manual warns that these can be inaccurate on a machine that has been suspended and resumed, because the clock the log uses is not updated across suspend.

### Filtering the output

A full `dmesg` runs to hundreds of lines, and the interesting one is easy to miss, so narrow it down before you read. The option `--level=err,warn` keeps only errors and warnings, and `--level=err+` keeps errors and anything more severe. Piping through `grep -i -E 'enp|igb|firmware'` keeps the lines about your device, its driver and firmware problems. While you are reproducing a problem, `dmesg -w` follows the buffer and prints new messages as they arrive, which is ideal while you load a module or plug a cable in. Finally, `dmesg -H` switches on human-readable output, which at a terminal means a pager, colour and easier-to-read times.

The ring buffer only covers the current boot. To see an earlier one, use the journal: `journalctl -k` shows kernel messages for the current boot, and `journalctl -k -b -1` shows the previous boot. The earlier boot is only available when the system keeps a persistent journal, so on a machine that crashed, check this early.

### What the messages mean

You do not need to understand every line. Look for a few typical patterns around the name of your driver or device. The first and most common is a message such as `firmware: failed to load` or `Direct firmware load for ... failed with error -2`. Many devices need a small program, called **firmware**, loaded into them before they work. The kernel looks for it in `/lib/firmware`, and if the file is missing the device does not start. The fix is to install the distribution's firmware package, usually `linux-firmware`, then reload the module or reboot.

A second pattern is `probe of ... failed with error -...`. It means the driver found the device but could not set it up, and the lines just before it usually say why. A third is the pair of messages `Link is Down` and `NIC Link is Up 1000 Mbps` that network drivers print. They report the state of the physical connection, so a link that never comes up points to the cable, the switch port or the speed settings rather than to software. If there is nothing at all about your device, the kernel never reached it, and you should go back to `lspci` and check that the card is listed and a module is bound.

### A fixed order of checks

Hardware tickets go faster when you work in the same order every time, because each step rules out a whole class of causes. First confirm with `lspci` or `lsusb` that the device is on the bus. If it is not, the cause is hardware, power or firmware settings, and nothing you do in Linux will help. Second, check with `lspci -k` that a driver is attached, and if not, find the right module with `modinfo` or from the ids and load it with `modprobe`.

Third, read `dmesg` for errors from that driver and fix what it reports, such as missing firmware. Fourth, confirm the result with the tool that matches the device: `ip link` for a network card, `lsblk` for a disk. Fifth, make the fix persistent: modules go in `/etc/modules-load.d/`, options in `/etc/modprobe.d/`, and the initramfs is rebuilt when the module is needed during boot. A fix that is not persistent is one reboot away from coming back as a new ticket.

### Back to app01

On app01, `sudo dmesg -T | grep -i igb` shows `igb 0000:03:00.0: Direct firmware load for ... failed`. The card is fine and the driver is right, but a firmware file is missing. (This is a teaching scenario: the `igb` driver normally needs no firmware file, but many other network and storage drivers do, and the steps are the same for them.) You install `linux-firmware` (or the distribution's equivalent), run `sudo modprobe -r igb && sudo modprobe igb`, watch `dmesg -w` report the link coming up, and see `enp3s0` in `ip link`. Then you add a line to the ticket explaining what was missing and that a reboot test passed.

### In practice

- Find messages about a network card:

```bash
sudo dmesg -T | grep -i -E 'eth|enp|igb|e1000|firmware'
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

### Key ideas

- `dmesg` prints the kernel ring buffer, which has a fixed size, so old lines can be overwritten. Use `sudo dmesg` when access is restricted.
- Filter with `--level`, `grep` and `-T`, follow with `-w`, and read earlier boots with `journalctl -k -b -1`.
- Typical clues are missing firmware, a failed probe, and a link that stays down. Missing firmware is fixed by installing the firmware package.
- Check in order: device on the bus, driver bound, `dmesg` errors, result confirmed, then make the fix persistent.

### Key terms

- **Ring buffer**: the fixed-size memory area where the kernel stores its messages.
- **dmesg**: the command that prints the kernel ring buffer.
- **Firmware**: code a device needs loaded before it works.
- **journalctl -k**: kernel messages read from the journal.
- **Link**: the connection state of a network interface.
