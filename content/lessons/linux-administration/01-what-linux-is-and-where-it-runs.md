# Module 1: What Linux Is and Where It Runs

Before you type a single command, you need to know what you are actually running. "Linux" can mean a kernel, a whole operating system, or a family of related products from different vendors. This module gives you the vocabulary and the map, so that when an employer says "we run RHEL" or "our servers are Ubuntu LTS", you know exactly what that means and what it will ask of you.

## Lesson 1: What an operating system and a kernel do

An **operating system** (OS) manages the hardware of a computer and gives programs a safe, shared way to use it. Without one, every program would have to talk to the disk, the network card and the memory directly, and two programs would constantly interfere with each other.

{{visual:linux-kernel-stack}}

### Key ideas
- The **kernel** is the core of the operating system. It runs with full access to the hardware and decides which program gets the CPU, how memory is divided, and how data reaches disks and network cards.
- **Programs never touch hardware directly.** They ask the kernel through **system calls**, such as "open this file" or "send these bytes". The kernel checks the request and does the work.
- Memory is split into **kernel space**, which only the kernel can use, and **user space**, where ordinary programs run. A crashing program in user space does not take the whole machine down.
- **Drivers** let the kernel talk to specific hardware. In Linux most drivers are built into the kernel or loaded as **modules** while the system runs.
- Around the kernel sits everything else you actually use: the **shell**, system tools, libraries, services and your applications.

### In practice
- Show which kernel version a machine is running:

```bash
uname -r
```

- Show more detail: kernel name, hostname, kernel version and architecture:

```bash
uname -a
```

- The kernel version is not the same as the distribution version. A server running Ubuntu 24.04 reports a kernel version such as `6.8.x`, which is a different number.

### Common mistakes
- Saying "Linux" when you mean "Ubuntu" or "RHEL". The kernel is one component; the product you install is a distribution.
- Thinking a reboot is needed for every update. Many updates replace user-space programs, but a new kernel only takes effect after a reboot (unless live patching is used).

### Key terms
- **Operating system**: software that manages hardware and runs programs.
- **Kernel**: the core of the OS, with full hardware access.
- **System call**: a request from a program to the kernel.
- **User space**: where ordinary programs run, without direct hardware access.

## Lesson 2: Linux, GNU and open source licences

The Linux kernel was started in 1991 by Linus Torvalds as a hobby project. On its own a kernel is not usable, so it was combined with tools from the **GNU Project**, which Richard Stallman launched in 1983 to build a free Unix-like system. That combination is why you will sometimes see the full name "GNU/Linux".

### Key ideas
- **Open source** means the source code is published and you are allowed to read, change and share it, under the terms of a licence.
- The Linux kernel is released under the **GNU General Public License version 2 (GPLv2)**. This is a **copyleft** licence: if you distribute a modified version, you must offer the source under the same licence.
- **Permissive** licences, such as MIT and BSD, allow reuse with very few conditions, including in closed products.
- **Free software** in the GNU sense is about freedom, not price. Linux itself costs nothing, but companies such as Red Hat, SUSE and Canonical sell **support subscriptions**, certified hardware and long-term updates.
- Thousands of developers and companies contribute to the kernel. New releases arrive roughly every nine to ten weeks, and a few are chosen as **long-term support (LTS)** kernels that get fixes for years.

### In practice
- Your employer rarely pays for Linux itself. It pays for support, security updates, certifications and someone to call at 3 a.m.
- When you install a package, check what licence it uses if your company has rules about it. Most distributions record this in package metadata and documentation under `/usr/share/doc`.

### Common mistakes
- Assuming "free" means "unsupported". Enterprise distributions come with paid support contracts that many companies require.
- Assuming open source means no security process. Reported vulnerabilities in widely used packages are fixed and published by distribution security teams.

### Key terms
- **GNU**: a project that produced many of the core tools used with Linux.
- **GPL**: a copyleft licence that requires modified distributions to share their source.
- **Copyleft / permissive**: licences that require sharing changes, or do not.
- **Long-term support (LTS)**: a release maintained with fixes for an extended period.

## Lesson 3: Distributions and package families: Debian, Red Hat, SUSE

A **distribution** (or distro) is a complete, ready-to-install system: a Linux kernel, system tools, a package manager, a software repository, default settings and a release schedule. Hundreds exist, but nearly every server you will meet belongs to one of three families.

### Key ideas
- **Debian family**: Debian, Ubuntu and Linux Mint. Packages are `.deb` files, handled by `dpkg` at the low level and `apt` for everyday work.
- **Red Hat family**: Red Hat Enterprise Linux (RHEL), Rocky Linux, AlmaLinux, Oracle Linux, CentOS Stream and Fedora. Packages are `.rpm` files, handled by `rpm` and, day to day, `dnf`.
- **SUSE family**: SUSE Linux Enterprise Server (SLES) and openSUSE. Also `.rpm` packages, but managed with `zypper`.
- **Upstream and downstream**: Fedora feeds ideas into RHEL, and Debian is the base for Ubuntu. Rocky Linux and AlmaLinux are rebuilds compatible with RHEL, so skills transfer directly.
- A **repository** is a server of packages the distribution signs and maintains. The package manager downloads from it and checks the signature.

### In practice
- Find out what you are on, which is the first thing to do on any unfamiliar server:

```bash
cat /etc/os-release
```

- Look at the `ID` and `ID_LIKE` lines. `ID=ubuntu` with `ID_LIKE=debian` tells you to use `apt`; `ID=rocky` with `ID_LIKE="rhel centos fedora"` tells you to use `dnf`.
- The same task has a different command per family. For example, installing the web server package:

```bash
sudo apt install apache2      # Debian, Ubuntu
sudo dnf install httpd        # RHEL, Rocky, AlmaLinux
sudo zypper install apache2   # SLES, openSUSE
```

### Common mistakes
- Using `apt` on a Red Hat system or `dnf` on Ubuntu. Check `/etc/os-release` first.
- Assuming package names are identical. The Apache web server package is `apache2` on Debian and Ubuntu, but `httpd` on RHEL-family systems.
- Mixing repositories from different releases or families, which can break a system's dependencies.

### Key terms
- **Distribution**: a complete Linux system with a package manager and repository.
- **Package**: a bundle of software and metadata installed by a package manager.
- **Repository**: a signed collection of packages.
- **Upstream / downstream**: where changes come from, and who builds on them.

## Lesson 4: Where Linux runs: servers, cloud, containers, embedded

Linux is the default operating system of much of modern computing, mostly in places a desktop user never sees. As an administrator, you will meet it in all of these.

### Key ideas
- **Servers**: web servers, databases, mail, file sharing, DNS and DHCP, in offices and data centers. This is the core of Linux administration work.
- **Cloud**: the major cloud providers offer Linux virtual machines, and their own services run on Linux. Most cloud images you launch are Linux.
- **Containers**: tools such as Docker and Podman run applications in isolated environments. Containers **share the host's kernel**, which is why a container is lighter than a virtual machine, and why a Linux host is needed to run Linux containers natively.
- **Supercomputers**: every system on the TOP500 list of the world's fastest computers runs Linux.
- **Embedded and mobile**: routers, firewalls, TVs, cars and storage appliances, and Android phones, use the Linux kernel.
- **Desktops and workstations**: smaller in market share, but common among developers and engineers.

### In practice
- A single company often runs several of these: a few Ubuntu LTS web servers in the cloud, RHEL database servers in a data center, and a router with Linux inside that you only ever reach through its web page.
- A Linux system has no mandatory graphical interface. Most servers have none, and you manage them through a text terminal over SSH.
- Check whether a Linux system is running inside a virtual machine or container:

```bash
systemd-detect-virt
```

It prints a type such as `kvm`, `microsoft` or `docker`, or `none` on physical hardware.

### Common mistakes
- Assuming a Linux server needs a screen and a mouse. Learn the terminal early, because it is the working environment.
- Thinking a container is a small virtual machine with its own kernel. It is a process on the host's kernel, with isolation around it.

### Key terms
- **Virtual machine (VM)**: a whole emulated computer with its own kernel.
- **Container**: an isolated process group that shares the host kernel.
- **Embedded system**: a device with a dedicated, built-in computer.
- **Headless**: running without a monitor or graphical desktop.

## Lesson 5: Choosing a distribution and release for a server

Choosing what to install is a real administration decision. The wrong choice means unsupported software, forced upgrades at bad times, or a team that has to learn a new toolset in a hurry.

### Key ideas
- **Support life** is the most important factor for servers. Choose a release that will get security updates for as long as you need the server to run.
- Typical examples: Ubuntu LTS releases come out every two years and get five years of standard security maintenance, and Debian stable releases are supported for several years. RHEL major releases are supported for about ten years, and Rocky Linux and AlmaLinux follow the same life cycle. Always confirm exact dates on the vendor's life cycle page before you commit.
- **Release types**: use a **long-term support** or **stable** release for servers. Interim or rolling releases change quickly and suit desktops, labs and developers.
- **Commercial support**: if the business needs a vendor to blame and call, pick a distribution with a support subscription (RHEL, SLES, Ubuntu Pro). If the team can support itself, a free rebuild is often enough.
- **Fit with existing skills and software**: vendor software is often certified only for certain distributions. The package manager and tooling the team already knows count too.
- **Licensing and cost**: some are free, some require a subscription for updates or support.

### In practice
- Compare candidates in a short table covering family, package manager, support end date, support subscription and licence. A recommendation with reasons is what a manager wants to read.
- Check a candidate's release and end-of-life dates on the vendor's life cycle page, not from memory or blog posts.
- After installing, record what you chose and why. The next administrator will be glad of it.

### Common mistakes
- Picking the newest release because it has new features. For a server, a stable, long-supported release is usually the right trade.
- Choosing a distribution with an end-of-life date only a year or two away, then having to migrate under pressure.
- Choosing by personal preference rather than what the business, its vendors and its team can support.

### Key terms
- **End of life (EOL)**: the date after which a release gets no more updates.
- **Support subscription**: a paid service for updates, fixes and help from the vendor.
- **Stable / LTS release**: a release meant to change little and be supported for years.
- **Rolling release**: a distribution that updates continuously instead of in numbered versions.
