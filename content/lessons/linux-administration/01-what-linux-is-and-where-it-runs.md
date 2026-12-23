# Module 1: What Linux Is and Where It Runs

Before you type a single command, you need to know what you are actually running. "Linux" can mean a kernel, a whole operating system, or a family of related products from different vendors. This module gives you the vocabulary and the map, so that when an employer says "we run RHEL" or "our servers are Ubuntu LTS", you know exactly what that means and what it will ask of you.

## Lesson 1: What an operating system and a kernel do

A computer is a pile of hardware: a processor that runs instructions, memory that holds what is running right now, disks that keep data when the power is off, and network cards that talk to other machines. On its own that hardware does nothing useful. An **operating system** (OS) is the software that manages it and gives every other program a safe, shared way to use it. By the end of this lesson you should be able to explain what the kernel is, how a program gets work done through it, and how to ask a Linux machine which kernel it runs.

### The problem an operating system solves

Imagine a server that runs a web server program and a database program at the same time. Both need processor time, both need memory, and both read and write files on the same disk. If there were no operating system, each program would have to contain its own code for talking to the disk controller and the network card. Worse, nothing would stop the web server from overwriting the memory the database was using, so one bug in one program could corrupt another or crash the whole machine.

The operating system removes both problems. It talks to the hardware once, in one place, and it decides who may use what. Programs are written against the operating system's rules instead of against thousands of different disk and network models, which is why the same program runs on many different computers.

### The kernel at the centre

The part of the operating system that does this core work is the **kernel**. It is the one piece of software that runs with full access to the hardware. It has three main jobs. It decides which program gets the processor and for how long, so that dozens of programs appear to run at once. It divides memory between programs and keeps each one inside its own area. And it moves data to and from disks and network cards.

Notice that "Linux" in the strict sense is only this kernel. When people say they run Linux, they usually mean the kernel plus everything around it, and the next lessons explain that difference. For now, keep one picture in mind: the kernel is the core, and everything you use sits around it.

The kernel talks to specific hardware through **drivers**, pieces of code that know the details of one kind of device, such as a particular network card. In Linux most drivers are built into the kernel or loaded as **modules**, which are drivers added while the system is running, so a newly attached device can start working without a reboot.

### How programs ask the kernel for things

Programs do not touch the hardware themselves. Suppose a text editor wants to save a file. It does not write to the disk. It sends a request to the kernel, such as "create this file and store these bytes in it". Such a request is called a **system call**. The kernel checks that the program is allowed to do this, performs the work on the disk, and reports back whether it succeeded. If the program asks for something it is not allowed to do, such as reading another user's private file, the kernel refuses and the program receives an error.

This works because memory is split into two regions. **Kernel space** is reserved for the kernel, and only the kernel can use it. **User space** is where ordinary programs run, with no direct access to the hardware. If a program in user space crashes, the kernel removes it and carries on, so the web server dying does not take the whole machine down. A fault inside the kernel is far more serious, which is one reason the kernel is kept as small and carefully reviewed as possible.

Follow the layers in the diagram from the top down. Your application sits at the top, asks the kernel through a system call, and the kernel passes the work on to a driver and then to the hardware at the bottom.

{{visual:linux-kernel-stack}}

### Everything around the kernel

A bare kernel is not something you can work with, because it has no way for a person to give it instructions. Around it sits the rest of the system: the **shell**, which is the program where you type commands; system tools such as those for copying files or listing processes; shared libraries of code that many programs use; background services such as a web server; and finally your own applications. You will learn the shell in module 3. For now, the useful point is that when something goes wrong, you can ask which layer is to blame: the application, a service, or the kernel and its drivers.

### In practice

You are logged in to a server for the first time and a vendor asks which kernel it runs. The command `uname` prints information about the system, and its `-r` option prints the kernel release:

```bash
uname -r
```

On an Ubuntu 24.04 server this prints something like `6.8.0-45-generic`. The leading `6.8.0` is the kernel version, and the rest is the distribution's own build tag. With `-a` (all) you get one line with the kernel name, the hostname, the release, the build date and the processor architecture:

```bash
uname -a
```

The kernel version is not the distribution version. Ubuntu 24.04 is the release of the distribution, while 6.8 is the version of its kernel, and the two numbers are unrelated. Vendors ask for the kernel version when they diagnose hardware or driver problems, and you will give the distribution version when you ask which operating system a server runs.

A related question is whether the machine is real hardware or a virtual machine, a computer simulated by software. The command `systemd-detect-virt` answers it:

```bash
systemd-detect-virt
```

It prints a word such as `kvm` or `microsoft` on a virtual machine, `docker` inside a container, and `none` on physical hardware. Lesson 4 explains what those environments are.

### Common mistakes

- Saying "Linux" when you mean "Ubuntu" or "RHEL". The kernel is one component; the product you install is a distribution, covered in lesson 3.
- Thinking a reboot is needed for every update. Many updates replace programs in user space, but a new kernel only takes effect after a reboot unless live patching is used.
- Mixing up the kernel version and the distribution version, then giving a vendor the wrong one.

### Key ideas

- The kernel is the core of the operating system. It runs with full access to the hardware and shares the processor, memory, disks and network between programs.
- Programs never touch hardware directly. They send system calls and the kernel checks and performs the work.
- Kernel space belongs to the kernel and user space to ordinary programs, so a crashing program does not bring down the machine.
- Drivers let the kernel talk to hardware, and in Linux many are loadable modules.
- `uname -r` shows the kernel release and `uname -a` shows more detail.

### Key terms

- **Operating system**: software that manages hardware and runs programs.
- **Kernel**: the core of the operating system, with full hardware access.
- **System call**: a request from a program to the kernel.
- **User space**: where ordinary programs run, without direct hardware access.
- **Driver**: kernel code that knows how to use one kind of hardware.
- **Module**: a driver or other kernel code loaded while the system is running.

## Lesson 2: Linux, GNU and open source licences

If you ask who owns Linux, the honest answer is that nobody owns it in the way a company owns a product, and yet companies earn a great deal of money from it. This lesson explains why: where Linux came from, what open source means, and what the licence lets you do. By the end you should be able to explain to a manager why a free operating system still has support contracts, and what you may and may not do with its code.

### Where Linux came from

In 1983 Richard Stallman announced the **GNU Project** (work began in 1984) with the goal of building a complete, free, Unix-like operating system. "Free" here meant freedom: anyone could run the software, study it, change it and share it. By the early 1990s the GNU Project had produced many of the essential tools, such as a compiler, a shell and the commands for copying and listing files, but it still lacked a finished kernel.

In 1991 a Finnish student, Linus Torvalds, began writing a kernel as a hobby and published it for others to use and improve. A kernel without tools cannot be used, and tools without a kernel cannot run, so the two were combined: the GNU tools on top of the new Linux kernel. That combination is why you will sometimes see the full name "GNU/Linux". In everyday speech, "Linux" covers the whole thing.

Because the source was open, others joined in. Today thousands of developers, many of them paid by companies that depend on Linux, contribute to the kernel. A new kernel version appears roughly every nine to ten weeks, and a few are designated **long-term support (LTS)** kernels, which receive fixes for years instead of weeks.

### What open source means

**Open source** means the source code, the human-readable instructions a program is built from, is published, and the licence lets you read it, change it and share it. Compare that with a typical commercial program, where you receive only the compiled result and the licence forbids taking it apart.

This matters for administrators in practical ways. A security researcher or a distribution's security team can read the code and find flaws, and a fix can be written by anyone. You are not locked to a single vendor: if one company stops supporting a product, the code still exists. And you can inspect what you run, which some regulated businesses require.

### Licences: copyleft and permissive

Open source does not mean "no rules". Every project is released under a licence that sets conditions. There are two broad kinds.

A **copyleft** licence says that if you distribute a modified version, you must also offer your changes as source under the same licence. The Linux kernel uses the **GNU General Public License version 2 (GPLv2)**, which is copyleft. In practice, if a company builds a router around a modified Linux kernel and sells it, it must make its kernel changes available to the people who receive the device. This keeps improvements flowing back to everyone.

A **permissive** licence, such as MIT or BSD, asks for very little. You may use the code in your own product, including a closed one, and mostly you must keep a copyright notice. These licences suit libraries that authors want used as widely as possible.

Two clarifications prevent common confusion. First, copyleft rules apply when you distribute software to others. Running a modified copy inside your own company, on your own servers, does not oblige you to publish anything. Second, "free software" in the GNU sense is about freedom, not price.

### Reading a licence without a law degree

You do not need to be a lawyer to handle licences at work, but you should know what to look for. Ask three questions of any package. Are you only running it, or will you give copies to customers or other companies? Have you changed its code? And does the licence name conditions, such as publishing changes or keeping a notice? If you only run unmodified software inside your own organisation, almost every open source licence lets you do so freely. The questions start to matter when software leaves the building, for example when your company ships an appliance or a product that includes open source parts.

### How the money works

If the software costs nothing, why do companies such as Red Hat, SUSE and Canonical earn revenue? Because organisations pay for things that are not the code: **support subscriptions** that give access to engineers and fast fixes, security updates maintained for many years, certification that a vendor's hardware or database software is tested on that exact release, and a phone number to call when the server stops at 3 a.m. Linux itself costs nothing; reliability and accountability are what are sold. Some distributions, such as Debian and the Red Hat rebuilds Rocky Linux and AlmaLinux, are free, and teams that can support themselves often choose them.

### In practice

Your finance team asks why the new database servers need a paid line item if "Linux is free". You explain that the operating system carries no licence fee, and that the subscription buys vendor support, long-term security updates and the certification the database vendor requires.

A developer wants to include an open source library in a product the company will sell. Before approving it, you check its licence, because a copyleft licence may require the company to publish changes. Most distributions record the licence of each installed package in the documentation folder, so you can look in `/usr/share/doc` for the package's `copyright` file. On a Debian or Ubuntu system the command is:

```bash
less /usr/share/doc/bash/copyright
```

Here `less` opens the file so you can page through it, and `bash` is the package whose licence you are reading. Press `q` to quit. When in doubt, a licence question goes to whoever handles legal matters, not to a guess.

### Common mistakes

- Assuming "free" means "unsupported". Enterprise distributions come with paid support contracts that many companies require.
- Assuming open source means nobody is responsible for security. Reported vulnerabilities in widely used packages are fixed and published by distribution security teams.
- Believing copyleft forces you to publish your private changes. It applies when you distribute software, not when you run it internally.

### Key ideas

- Linux combines the kernel Linus Torvalds began in 1991 with tools from the GNU Project, begun in 1983.
- Open source means the code is published and the licence lets you read, change and share it.
- The kernel's licence is GPLv2, a copyleft licence: distributed modifications must be offered as source under the same licence.
- Permissive licences such as MIT and BSD allow reuse with very few conditions.
- Vendors sell support, long-term updates and certification, not the software itself.

### Key terms

- **GNU**: a project that produced many of the core tools used with Linux.
- **Open source**: software whose source code is published under a licence that allows reading, changing and sharing it.
- **GPL**: a copyleft licence that requires distributed modifications to share their source.
- **Copyleft / permissive**: licences that require sharing changes, or place very few conditions on reuse.
- **Long-term support (LTS)**: a release maintained with fixes for an extended period.
- **Support subscription**: a paid service for updates, fixes and help from a vendor.

## Lesson 3: Distributions and package families: Debian, Red Hat, SUSE

The kernel alone cannot be installed and used. Someone has to choose the tools, build them, test them together, decide how software is installed and updated, and keep fixing them for years. That work is done by a **distribution**, usually shortened to distro, and it is the thing you actually install. This lesson explains what a distribution contains, the three families you will meet at work, and how to find out which one a server runs, because the commands you type depend on it.

### What a distribution is

A distribution is a complete, ready-to-install system. It bundles a Linux kernel, the GNU and other system tools, a **package manager**, a **repository** of software, sensible default settings and a release schedule. A **package** is a file that holds a program together with a description of it: its version and the other packages it needs. The package manager is the tool that installs packages, works out the other packages they need, and removes or updates them. A **repository** is a server, run and signed by the distribution, that holds thousands of packages. When you ask for a program, the package manager downloads it from the repository and checks the signature, so you know it is genuine.

This is very different from downloading installers from random websites. Everything comes from one trusted source, and one command updates the whole system. Two different distributions can run the same kernel and still feel quite different, because they choose different tools, defaults and package formats. The distribution also promises to keep its packages updated: when a security flaw is found in a program, the distribution's team builds a fixed package and publishes it to the repository, and your next update delivers it. That promise, and how long it lasts, is the real product you are choosing, which lesson 5 returns to.

### The three families

Hundreds of distributions exist, but almost every server falls into one of three families, each defined by its package format and tools.

| Family | Examples | Package file | Everyday tool |
| --- | --- | --- | --- |
| Debian | Debian, Ubuntu, Linux Mint | `.deb` | `apt` |
| Red Hat | RHEL, Rocky Linux, AlmaLinux, Oracle Linux, CentOS Stream, Fedora | `.rpm` | `dnf` |
| SUSE | SUSE Linux Enterprise Server (SLES), openSUSE | `.rpm` | `zypper` |

Each family also has a lower-level tool that handles a single package file: `dpkg` for Debian packages and `rpm` for RPM packages. The higher-level tools (`apt`, `dnf`, `zypper`) are the ones you use daily, because they fetch packages from repositories and deal with dependencies for you.

Within a family the distributions are related. **Upstream** and **downstream** describe the direction in which changes flow. Debian is upstream of Ubuntu, which means Ubuntu starts from Debian's work and adds its own. Fedora is the fast-moving community distribution from which Red Hat Enterprise Linux (RHEL) is built. Rocky Linux and AlmaLinux rebuild RHEL's source code to produce a system compatible with it, so what you learn on one transfers directly to the others.

### One task, three commands

The families differ most visibly when you install software. Suppose you must install the Apache web server. The package has a different name and a different command in each family:

```bash
sudo apt install apache2      # Debian, Ubuntu
sudo dnf install httpd        # RHEL, Rocky, AlmaLinux
sudo zypper install apache2   # SLES, openSUSE
```

`sudo` runs the command with administrator rights, which installing software requires; module 12 covers it properly. After the command runs, the package manager reads the repository's list of packages, finds `apache2` or `httpd`, works out which other packages it needs, downloads them all, checks their signatures and installs them. Notice that the Debian and SUSE package is called `apache2` while the Red Hat one is `httpd`. Package names are chosen by each distribution, so you cannot assume they match.

### Releases, versions and why they matter

Every distribution numbers its releases, and the numbers tell you something about how it is run. Ubuntu names releases by year and month, so 24.04 appeared in April 2024. Red Hat and its rebuilds number major and minor versions, such as 9.4, where the major number sets the long-term life cycle. When someone says "we run RHEL 9", they are naming a family, a package manager and a support horizon in one phrase. Learning to read these names quickly is part of the job, because a command or tutorial written for one release may behave differently on another.

### Finding out which family you are on

On an unfamiliar server, the first question is which distribution it is, because that decides which commands will work. Almost every modern distribution has a file named `/etc/os-release` that describes itself:

```bash
cat /etc/os-release
```

The `cat` command prints the file. Two lines matter most. `ID` names the distribution, and `ID_LIKE` names the family it is related to. An Ubuntu server shows `ID=ubuntu` and `ID_LIKE=debian`, which tells you to use `apt`. A Rocky Linux server shows `ID="rocky"` and `ID_LIKE="rhel centos fedora"`, which tells you to use `dnf`. The `VERSION_ID` line gives the release number, such as `24.04` or `9.4`.

### In practice

You inherit two servers, `web01` and `db01`, with no documentation. On each one you run `cat /etc/os-release`. `web01` reports `ID=ubuntu`, so you know to patch it with `apt`. `db01` reports `ID="rocky"`, so it uses `dnf`. Your patching notes now name the right tool for each machine instead of assuming one.

To see which repositories a Red Hat family system uses, you can list them with:

```bash
dnf repolist
```

It prints the name of each enabled repository. If a repository you did not expect appears, find out who added it before you install anything from it.

### Common mistakes

- Using `apt` on a Red Hat system or `dnf` on Ubuntu. The command will fail with "command not found". Check `/etc/os-release` first.
- Assuming package names are identical across families, such as `apache2` and `httpd`.
- Mixing repositories from different releases or families, which can break a system's dependencies.
- Installing software from a downloaded file instead of the repository, so that it never receives updates.

### Key ideas

- A distribution is a kernel plus tools, a package manager, a repository and defaults, delivered as one installable system.
- The three server families are Debian (`.deb`, `apt`), Red Hat (`.rpm`, `dnf`) and SUSE (`.rpm`, `zypper`).
- Upstream distributions feed downstream ones: Debian feeds Ubuntu, and Fedora feeds RHEL, which Rocky and AlmaLinux rebuild.
- `/etc/os-release` tells you the distribution (`ID`) and its family (`ID_LIKE`).

### Key terms

- **Distribution**: a complete Linux system with a package manager and repository.
- **Package**: a bundle of software and metadata installed by a package manager.
- **Package manager**: the tool that installs, updates and removes packages and resolves what they need.
- **Repository**: a signed collection of packages.
- **Upstream / downstream**: where changes come from, and who builds on them.

## Lesson 4: Where Linux runs: servers, cloud, containers, embedded

Most people meet Linux nowhere they can see it. It runs the web server behind a shopping site, the virtual machine you rent from a cloud provider, the router in a cupboard and the phone in a pocket. This lesson maps those places, so you can tell which kinds of Linux work you will meet, and explains one idea that often confuses newcomers: the difference between a virtual machine and a container.

### Servers: the heart of the job

A **server** is a computer that provides a service to other computers, such as serving web pages, storing files, answering name lookups or holding a database. Linux is the most common operating system for these jobs, in office server rooms and in data centres alike. This is the core of Linux administration work, and it is what the rest of this path prepares you for.

A server usually has no screen or mouse attached and often no graphical desktop installed at all. Such a machine is called **headless**. You manage it by opening a text terminal on it from your own computer across the network, normally over SSH, which module 31 covers. This is why learning the command line early is not optional: it is the normal working environment.

### Linux in the cloud

Cloud providers rent out virtual machines. A **virtual machine** (VM) is a complete computer simulated by software: it has its own kernel, memory and disk, while sharing the real hardware beneath it with other VMs. When you launch a server in a cloud such as AWS, Azure or Google Cloud, the images offered include many Linux distributions, and Linux is the system most customers choose. The providers' own platform services also run largely on Linux. So skills you build on a local Linux machine carry directly to the cloud.

### Containers and the shared kernel

A **container** packages an application and the files it needs, then runs it isolated from other programs on the same machine. Tools such as Docker and Podman create and run them. People often describe a container as a "small VM", but that is misleading, and the difference is worth understanding.

A VM carries a whole operating system, including its own kernel, on top of virtual hardware. A container carries no kernel. It runs as an ordinary process, or a group of processes, on the **host's kernel**, and the kernel uses features built for the purpose to give it a separate view of files, processes and the network. Because there is no second operating system to boot, a container starts in seconds and uses far less memory. The price is a weaker boundary, because every container on a host shares one kernel. It also explains why Linux containers need a Linux kernel underneath: on a Windows or Mac laptop, the tooling quietly starts a small Linux VM to supply one.

### Why this matters for your daily work

The place Linux runs changes how you approach a task. On a physical server you may worry about disks and hardware faults. On a cloud VM you rarely touch hardware, but you must watch cost and network rules. Inside a container you do not patch the operating system at all: you replace the container with a freshly built image. Recognising which of these you are standing in, before you change anything, saves you from fixing the wrong thing. It also tells you whom to ask: the cloud provider's documentation, the team that builds the container images, or the hardware vendor.

### Everywhere else

Linux also runs the world's fastest supercomputers, and every system on the TOP500 list runs it. It runs the firmware inside routers, firewalls, smart TVs, cars and storage appliances, which are called **embedded systems** because the computer is built into a device with one purpose. Android phones use the Linux kernel too. On desktops and laptops its market share is smaller, but it is common among developers and engineers.

One company often uses several of these at once: Ubuntu web servers in the cloud, Red Hat family database servers in its own data centre, a Linux-based firewall that it only ever reaches through a web page, and developers on Linux laptops. A Linux administrator is the person who understands them all well enough to keep them running, and the commands you learn in this path work, with small differences, in every one of those places.

### In practice

You log in to a server and need to know whether it is a physical machine, a VM or a container, because that changes how you troubleshoot. On a system that uses systemd, the command is:

```bash
systemd-detect-virt
```

It prints a short word describing the environment. You might see `kvm` or `microsoft` when you are inside a VM, `docker` or `podman` inside a container, and `none` on physical hardware. Compare this with `uname -r` from lesson 1: inside a container, `uname -r` shows the host's kernel, not a kernel of the container's own.

Suppose a colleague says "the container has an old kernel, so we must patch it". Now you can explain that the container has no kernel of its own; the host's kernel must be updated, and that affects every container on the host.

### Common mistakes

- Assuming a Linux server needs a screen and a mouse. Learn the terminal early.
- Thinking a container is a small virtual machine with its own kernel. It is a process on the host kernel, with isolation around it.
- Assuming that anything running in a container is automatically secure. Containers share the host kernel, so a kernel flaw affects them all.

### Key ideas

- Linux powers servers, cloud virtual machines, containers, supercomputers, embedded devices and phones.
- Most servers are headless and managed through a text terminal over the network.
- A VM has its own kernel on virtual hardware; a container shares the host's kernel and is isolated by it.
- `systemd-detect-virt` reports whether you are on physical hardware, in a VM or in a container.

### Key terms

- **Server**: a computer that provides a service to other computers.
- **Virtual machine (VM)**: a whole emulated computer with its own kernel.
- **Container**: an isolated process group that shares the host kernel.
- **Embedded system**: a device with a dedicated, built-in computer.
- **Headless**: running without a monitor or graphical desktop.

## Lesson 5: Choosing a distribution and release for a server

Choosing what to install is a real administration decision, and it is hard to undo. The wrong choice leaves you with software that no longer receives security fixes, a forced upgrade at a bad moment, or a team that has to learn a new toolset in a hurry. This lesson gives you a method for choosing, using one running example: a small office that wants a web and file server that will run reliably for at least five years. By the end you should be able to compare options and write a recommendation with reasons.

### Start with how long it will be supported

For a server, the most important question is how long the release will keep receiving security updates. Every release has an **end of life** (EOL) date, after which the vendor stops fixing it. A server running past that date still works, but each newly discovered flaw stays open, which is a serious risk for anything reachable from a network.

For the small office, the requirement is five years without paying. Different families behave differently. Ubuntu publishes a long-term support (LTS) release every two years, and each receives five years of standard security maintenance for the main software packages. Debian stable releases are supported for several years. Red Hat Enterprise Linux major releases have a life cycle of about ten years, and Rocky Linux and AlmaLinux follow the same schedule as the RHEL release they rebuild. Fedora, by contrast, is supported for only about a year, which makes it a poor fit for a server the office wants to forget about for five years.

These figures change, so never rely on memory or a blog post. Read the vendor's life cycle page and write down the date. Your recommendation should quote the actual end of life.

### Pick a release type that suits a server

Distributions publish different kinds of releases. A **stable** or **long-term support** release is built to change little: it receives security fixes and bug fixes but few new features, so what you tested last month still behaves the same today. An interim release, or a **rolling release**, which updates continuously instead of in numbered versions, delivers new features quickly and suits desktops, labs and developers.

For a server, predictability usually beats novelty. A new feature is also new risk, and nobody wants a web server that behaves differently after Tuesday's update. So the office should choose an LTS or stable release, not the newest interim one.

### Test before you commit

Reading a life cycle page is only half of the evidence. Before recommending a release, install it on a test machine and do the real job: install the web server, start it, and check that the tools your team uses exist. This is cheap, takes an hour, and exposes surprises such as a missing package, a different configuration layout or a command that behaves differently from what your team expects. Do it on every candidate, with the same steps, so the comparison is fair.

### Weigh support, skills and software

Beyond dates, three practical questions decide the choice.

**Who will support it?** If the business wants a vendor to call when something fails, pick a distribution with a **support subscription**, such as RHEL, SLES or Ubuntu with Ubuntu Pro. If the team can support itself, a free rebuild such as Rocky Linux or AlmaLinux gives the Red Hat approach without a fee.

**What do people already know?** The family decides the package manager and many habits. A team that knows `apt` will work faster on Ubuntu than on a Red Hat family system, and the cost of retraining is real.

**What does the software need?** Vendors often certify their products on specific distributions only. If a line-of-business application is supported on RHEL but not on Ubuntu, that settles it.

Also consider licensing and cost. Some options need a paid subscription to receive updates at all, others are free.

### Writing the recommendation

The result of this work is a short recommendation a manager can read in a minute. A table is the clearest form:

| Candidate | Family | Package manager | Supported until | Support subscription |
| --- | --- | --- | --- | --- |
| Ubuntu Server LTS | Debian | `apt` | five years from release | optional (Ubuntu Pro) |
| Rocky Linux | Red Hat | `dnf` | about ten years from the major release | none; community |
| Fedora | Red Hat | `dnf` | about one year | none |

Below it, write a sentence or two of reasoning, for example: "Rocky Linux meets the five-year requirement with the longest life cycle and no fee, but the team knows `apt`, so Ubuntu LTS needs less training." A recommendation that states its trade-offs is more useful than one that only names a winner. Keep it honest: if you could not confirm a date, say so, and name the page you intend to check. A manager who reads your recommendation should be able to see what you verified, what you assumed and what could change the answer.

### In practice

Having installed a candidate, record what you found. The lesson 3 command `cat /etc/os-release` shows the exact release that is installed, and the vendor's life cycle page gives its end of life date. Put both into the recommendation file, along with the package manager the team must learn. After installation, keep a note of what was chosen and why; the next administrator, possibly you in three years, will want to know.

Revisit the decision whenever the date approaches. Put the end of life date in the team calendar well ahead of time, so that migration is a planned project and not an emergency.

### Common mistakes

- Picking the newest release because it has new features. For a server, a stable, long-supported release is usually the right trade.
- Choosing a release whose end of life is only a year or two away, then migrating under pressure.
- Choosing by personal preference instead of what the business, its vendors and its team can support.
- Trusting remembered support dates instead of reading the vendor's page.

### Key ideas

- Support life comes first: the release must receive security updates for as long as the server will run.
- Servers should run stable or LTS releases, not interim or rolling ones.
- Weigh vendor support, the team's existing skills and what the application vendor certifies.
- Check dates on the vendor's life cycle page, and write the recommendation with reasons and trade-offs.

### Key terms

- **End of life (EOL)**: the date after which a release gets no more updates.
- **Support subscription**: a paid service for updates, fixes and help from the vendor.
- **Stable / LTS release**: a release meant to change little and be supported for years.
- **Rolling release**: a distribution that updates continuously instead of in numbered versions.
