# Module 2: Hardware & Firmware

Windows runs on top of hardware, and many support jobs begin with a question about that hardware: can this PC take a newer version of Windows, why will it not start from a USB stick, why is a device not working? This module teaches you to read what is inside a machine, to understand the firmware that starts it, to use the two security features Windows 11 insists on (the TPM and Secure Boot), to change firmware settings safely, and to install and repair device drivers. Throughout, one scenario carries the examples: the six office PCs of a small company, which an IT manager wants to check for Windows 11.

## Lesson 1: Identify CPU, RAM and storage

Before you install, upgrade or repair a PC, you have to know what it is made of, because every decision after that depends on it. A PC that is too old cannot run a new operating system, and a PC with too little memory runs it badly. This lesson explains what the processor, the memory and the storage each do, how they differ from one another, and how to read their details from Windows itself. By the end you should be able to look at an unfamiliar PC and say whether it meets a set of requirements, such as those for Windows 11.

### The three components and what each one does

Think of a PC as a person working at a desk. The **processor**, also called the **CPU** (central processing unit), is the person doing the work: it carries out the instructions of every program. The **memory**, called **RAM** (random access memory), is the desk surface: the space where the program and the data it is working on are laid out so the processor can reach them instantly. The **storage** is the filing cabinet: it keeps everything for the long term, including Windows itself, your programs and your files.

The difference between RAM and storage is the one beginners most often mix up. RAM is much faster than storage but it forgets everything when the power goes off, and there is usually far less of it. Storage is slower, but it keeps its contents with the power off, and there is much more of it. When Windows starts, it copies what it needs from storage into RAM. If RAM fills up, Windows has to push some of that data back out to storage and fetch it again later, which makes the whole PC feel slow.

### Reading a processor

Three facts about a CPU matter in daily support work. The first is its **model**, for example "Intel Core i5-8500" or "AMD Ryzen 5 3600". The model tells you roughly how old and how fast it is, and Microsoft publishes lists of the processor models that Windows 11 supports. The second is the number of **cores**. A core is a complete processing unit, so a CPU with four cores can work on four tasks at the same moment. Many CPUs also offer **threads**: each core can present itself to Windows as two logical processors, so a 4-core CPU may show 8 threads. Threads help, but they are not worth as much as extra cores.

The third fact is the **architecture**, the instruction set the processor understands. Most PCs use **x64** (also written x86-64) processors from Intel and AMD, while some laptops use **ARM64** processors. A program built for one architecture does not run natively on the other, so the architecture decides which version of Windows and which software you can install. The speed in gigahertz (GHz) is the last number you will see on the label. It is far less useful for comparing two different CPUs than the model or the core count, because a newer CPU does much more work per tick of its clock.

### Reading memory

Memory is described by its capacity in gigabytes (GB), its **type** and its **speed**. The type is the generation of the technology, such as **DDR4** or **DDR5**. The generations use different physical connectors, so DDR4 sticks cannot be fitted into a DDR5 slot. This is why you must check the type before you buy more memory. The speed, written in MT/s or in older notation as MHz (for example 3200), only matters a little in office work. If you mix two sticks of different speeds, they usually all run at the speed of the slowest one, which is slower but not harmful.

For capacity, the practical rule is this. Windows 11 needs at least 4 GB, but 8 GB is a sensible minimum for an office PC that runs a browser with several tabs, email and Office programs at once, and 16 GB suits heavier work. A motherboard also has a limit on how much memory it supports in total and a fixed number of slots, so you cannot add memory without limit.

### Reading storage

Storage comes in three kinds that you will meet constantly. A **hard disk drive (HDD)** stores data on spinning magnetic platters. It is cheap per gigabyte and slow, because the drive has to wait for the right part of the platter to move under its head. A **solid-state drive (SSD)** has no moving parts and stores data in flash chips, which is much faster. A SATA SSD uses the same cable and connector as an older hard disk, so it is limited by that connection. An **NVMe** SSD uses the faster **PCIe** connection that sits closer to the processor. NVMe drives are usually small cards that plug into an **M.2** slot on the motherboard.

M.2 describes only the shape of the connector. An M.2 slot may support NVMe drives, SATA drives or both, and a drive that fits physically may not work in a slot that does not support its protocol. Check the motherboard manual before ordering. Because Windows 11 asks for at least 64 GB of storage, a very small old drive can also be the reason a PC fails the upgrade check.

### Finding the details in Windows

You do not need to open the case to learn any of this. **Task Manager** (press Ctrl+Shift+Esc) has a Performance tab. Select CPU to see the model, the number of cores and logical processors, and the speed. Select Memory to see the total, the speed and how many slots are used. Each disk is listed too, with its type (HDD, SSD or NVMe) and its capacity. **System Information** shows the same facts in one report: run `msinfo32` and read Processor, Installed Physical Memory and, further up, BIOS Mode, which Lesson 2 explains.

For many machines, or for a report, use PowerShell. Each of these three commands asks Windows for one component and picks the useful columns:

```powershell
Get-CimInstance Win32_Processor | Select-Object Name, NumberOfCores, NumberOfLogicalProcessors
Get-CimInstance Win32_PhysicalMemory | Select-Object Capacity, Speed
Get-PhysicalDisk | Select-Object FriendlyName, MediaType, BusType, Size
```

`Get-CimInstance` reads hardware information that Windows keeps in its management database. `Win32_Processor` and `Win32_PhysicalMemory` name the kind of information you want, and `Select-Object` keeps only the columns you list. The memory capacity appears in bytes, so a stick of 8 GB shows as 8589934592, and the command prints one line for each stick. For `Get-PhysicalDisk`, `MediaType` shows HDD or SSD, and `BusType` shows NVMe when the drive is an NVMe drive.

### In practice

- Dev Patel, the IT manager in our scenario, wants to know which of six PCs can run Windows 11. For each PC you record the CPU model and core count, the memory total and the size and type of the system drive. A PC with a two-core processor, 4 GB of memory and a hard disk may technically meet the minimum, but it will be unpleasant to use, so you note it as a candidate for a memory and SSD upgrade or for replacement.
- Windows 11 asks for a compatible 64-bit processor of 1 GHz or faster with two or more cores, 4 GB of memory and 64 GB of storage. A PC that has less than this cannot be upgraded without changing parts, and a processor that is not on Microsoft's supported list cannot be upgraded at all, whatever its speed.
- Before buying memory, run the memory command above, then read the motherboard or laptop model's manual to see the supported type, the free slots and the maximum capacity.

### Common mistakes

- Ordering memory by size only. The type (DDR4 or DDR5), the slot form and the maximum the board supports all have to match.
- Assuming that every M.2 slot accepts an NVMe drive. Some accept only SATA M.2 drives.
- Judging a CPU by its clock speed alone. Compare the model and the core count, and check the model against Microsoft's supported list.
- Reading "Size" in PowerShell as if it were gigabytes. It is in bytes.

### Key ideas

- The CPU runs instructions, RAM holds what is in use right now and loses it at power-off, and storage keeps data permanently.
- The CPU model, core count and architecture decide what a PC can run. The memory type and the storage connector decide what you can add.
- HDDs are slow and cheap, SATA SSDs are fast, and NVMe SSDs on M.2 are fastest.
- Task Manager, `msinfo32` and three PowerShell commands show every one of these facts without opening the case.

### Key terms

- **CPU**: the processor that carries out the instructions of programs.
- **Core and thread**: a core is a physical processing unit. A thread is a logical processor that Windows can schedule work on, and a core can offer two.
- **RAM**: fast, temporary memory that holds what programs are using right now.
- **x64 and ARM64**: the two processor architectures Windows runs on.
- **SSD and NVMe**: flash storage with no moving parts, and the fast protocol used by SSDs on the PCIe connection.
- **M.2**: a small connector shape used by many SSDs.

## Lesson 2: BIOS vs UEFI

When you press the power button, the processor has nothing to run: the operating system lives on the disk, and the processor does not yet know how to read the disk. Something has to start the machine first. That something is the **firmware**, a small program stored on a chip on the motherboard. This lesson explains what firmware does, the two kinds in use (legacy BIOS and UEFI), how each finds Windows, and why the difference decides whether a PC can run Windows 11.

### What firmware does at power-on

The firmware is the first code to run, and its work follows a fixed order. It first performs a **power-on self-test (POST)** to confirm that the processor, memory and other essential parts respond. It then starts the basic hardware, and it looks for a place to start an operating system from, usually the internal disk. When it finds one, it hands control to it and plays no further part until the next restart. The diagram shows the chain from the power button to the Windows desktop. Follow each step and see which one the firmware owns and which belongs to Windows.

{{visual:boot-chain}}

You will see the firmware's settings screen if you press a key at the right moment during start-up, and it is usually still called "the BIOS", whichever kind it really is. Learn to be careful with that word, because it is used for two different things.

### Legacy BIOS

**BIOS** stands for Basic Input/Output System. It is the original PC firmware, designed in the early 1980s, and for decades it was the only kind. To find an operating system, a legacy BIOS reads the very first sector of the chosen disk, which holds the **Master Boot Record (MBR)**. The MBR contains a tiny piece of boot code and a table of up to four partitions. The firmware runs the boot code, which finds the active partition and continues from there.

This design has hard limits. The MBR stores partition sizes in a way that limits a disk to 2 TB, so a larger disk cannot be used completely as a boot disk. It allows only four primary partitions. The firmware runs in an old 16-bit mode, its menus work only with the keyboard, and it has no way to check whether the boot code is genuine, so malware that replaces the boot code goes unnoticed.

### UEFI

**UEFI** (Unified Extensible Firmware Interface) is the modern replacement, and it is what every current PC uses. It is a small operating environment in itself, with a graphical setup screen that can work with a mouse, quick start-up and the ability to read file systems. Instead of the MBR it looks for a dedicated partition, the **EFI System Partition (ESP)**, and it runs a boot file stored there. For Windows, that file is the Windows Boot Manager. The ESP is formatted as FAT32, and Microsoft sets its minimum size at 200 MB on drives with 512-byte sectors.

UEFI requires the disk to use a newer partition layout, the **GUID Partition Table (GPT)**. GPT supports disks of enormous size (each partition can be up to 18 exabytes) and, in Windows, up to 128 partitions on one disk. It also keeps a backup copy of the partition table at the end of the disk, so damage to the start of the disk is survivable. Most important for security, UEFI supports **Secure Boot**, which Lesson 3 covers, and that depends on UEFI being in use.

| | Legacy BIOS | UEFI |
| --- | --- | --- |
| Boot information | Master Boot Record | EFI System Partition |
| Disk layout | MBR | GPT |
| Largest boot disk | 2 TB | Far beyond any disk made today |
| Secure Boot | Not possible | Supported |
| Setup screen | Keyboard menus | Often graphical, mouse supported |
| Windows 11 | Not supported | Required |

### Compatibility mode and why it matters

Many UEFI machines include a **Compatibility Support Module (CSM)**, a switch that makes the UEFI firmware behave like a legacy BIOS so older operating systems and tools still start. The danger is that a PC in CSM mode starts Windows from an MBR disk in legacy fashion, and Windows 11 needs the machine to run in real UEFI mode with Secure Boot capable. So the question "is this PC in UEFI mode?" has to be answered for every machine, because a PC with modern hardware may still be running in legacy mode through CSM.

The firmware mode and the disk layout must agree. A PC booting in UEFI mode needs its Windows disk to be GPT, and a PC booting in legacy mode needs MBR. If you change the firmware setting on a PC whose disk does not fit, Windows will not start, because the firmware looks for the ESP and finds none. The usual cause of "operating system not found" after someone changed the boot mode is exactly this mismatch.

### Checking the mode and converting a disk

Run `msinfo32` and read the **BIOS Mode** line. It shows UEFI or Legacy. To see the disk layout, open an elevated PowerShell window and run:

```powershell
Get-Disk | Select-Object Number, FriendlyName, PartitionStyle
```

`PartitionStyle` shows GPT or MBR. If a PC runs in legacy mode on an MBR disk but its hardware supports UEFI, Windows includes the tool `mbr2gpt` to convert the disk without erasing it. You first test whether the conversion is possible, then convert:

```powershell
mbr2gpt /validate /allowFullOS
mbr2gpt /convert /allowFullOS
```

`/validate` only checks that the disk layout can be converted and changes nothing. `/convert` rewrites the partition layout, and `/allowFullOS` lets you run the tool from inside Windows instead of from the recovery environment. After the conversion you must go into the firmware settings and switch the mode to UEFI. The order matters: convert first, then switch the firmware, and keep a backup before you begin.

### In practice

- For Dev Patel's six PCs, run `msinfo32` on each and record the BIOS Mode. A PC that shows Legacy needs a closer look: either the hardware supports UEFI and the disk needs converting, or the machine is too old to support UEFI at all and must be replaced.
- A technician who needs the firmware settings can restart and press the vendor's key, which is often F2, Del or F10. From inside Windows, you can use Settings > System > Recovery > Advanced startup > Restart now, and then Troubleshoot > Advanced options > UEFI Firmware Settings. That route is useful on machines that start too fast to catch a key.

### Common mistakes

- Switching a working machine from Legacy to UEFI without converting its disk to GPT first. Windows will no longer start.
- Treating "BIOS" as proof that a machine is old. People call UEFI settings "the BIOS" too, so check the mode in `msinfo32`.
- Leaving CSM on and assuming the machine is ready for Windows 11.
- Running `mbr2gpt /convert` without a backup of the disk.

### Key ideas

- Firmware is the first code to run. It tests the hardware, finds an operating system and hands control to it.
- Legacy BIOS starts from the MBR and is limited to 2 TB disks and four primary partitions.
- UEFI starts from the EFI System Partition, needs a GPT disk, and supports Secure Boot.
- Windows 11 requires UEFI. The firmware mode and the disk layout must match.

### Key terms

- **Firmware**: low-level software stored on the motherboard that starts the PC.
- **POST**: the power-on self-test the firmware runs before it starts an operating system.
- **MBR and GPT**: the old and the modern layouts for partition information on a disk.
- **ESP**: the EFI System Partition, a small FAT32 partition that UEFI starts Windows from.
- **CSM**: Compatibility Support Module, the switch that makes UEFI firmware behave like legacy BIOS.

## Lesson 3: TPM and Secure Boot

Windows holds secrets that attackers want: the key that decrypts the disk, the sign-in details of a user, the proof that a PC is the PC it claims to be. Two firmware-level features protect those secrets, and Windows 11 refuses to install without them. The **Trusted Platform Module (TPM)** is a security chip that keeps keys where software cannot reach them. **Secure Boot** makes sure that only trusted code runs while the PC starts. This lesson explains what each does, how they work together, how to check them and what happens if you handle them carelessly.

### The problem: attacks that start before Windows

Most antivirus tools run inside Windows, so they can only protect what starts after Windows. An attacker who wants to avoid them can install malware that runs earlier than Windows itself, by replacing the boot loader or hiding in the start-up code. This kind of malware is called a **bootkit**. It is dangerous because it loads before any protection does, and it can hide itself from the tools that run later. Defending against it means checking the code before it runs, from the very first step. Secure Boot and the TPM do that job together.

### What the TPM is and what it does

A TPM is a small hardware component, a **secure crypto-processor**, that carries out cryptographic work and stores keys. It is built to resist tampering, and software running on the PC cannot read the keys out of it. A TPM comes in three forms. A **discrete** TPM is a separate chip on the motherboard. An **integrated** TPM is built into another chip, and a **firmware** TPM runs in a protected part of the processor. The firmware kind goes by vendor names: **Intel PTT** and **AMD fTPM**. From the point of view of Windows they all behave the same, and Windows 11 accepts any of them as long as they implement **version 2.0** of the TPM specification.

The TPM does three jobs that matter to an administrator. First, it creates and keeps keys that cannot be copied away. Windows can tie a key to the TPM so the key works only on that machine. Second, it takes **measurements** of the boot process. As the PC starts, each stage, from the firmware to the Windows loader, records a fingerprint of the next stage in the TPM. These records cannot be rewound. If the boot code was altered, the measurements differ from the usual ones. Third, it releases a key only when the measurements are right. This is how **BitLocker** works with a TPM: the disk-encryption key is released automatically when the PC boots normally, and held back when it does not, such as when someone moves the disk to another computer or tampers with the boot files. Windows Hello and device health checks use the TPM in a similar way.

### What Secure Boot does

Secure Boot is a UEFI feature that works like a guest list. The firmware keeps a database of the signers, and of specific file fingerprints, that it trusts (called **db**) and a database of those it has revoked (**dbx**). Both are protected by keys, so only properly signed updates can change them. When the PC starts, the firmware checks the digital signature of every piece of boot software it is about to run, including the Windows Boot Manager. If a signature is valid and trusted, the code runs. If it is not, or it is on the revoked list, the firmware refuses to run it.

Secure Boot therefore stops a bootkit from replacing the boot loader, because the replacement would not carry a trusted signature. It does not scan for malware, and it does not protect Windows after it has started. It guarantees only that the start-up chain is made of trusted parts. It needs UEFI, so a PC in legacy mode cannot use it, which is why Lesson 2 came first.

### How the two work together

Secure Boot decides whether to start each piece, and the TPM records what did start. A device health check can then ask the TPM for the record and judge whether the PC started in a healthy state. Together they give the chain of trust that Windows 11 wants to rely on, which is why Microsoft makes both of them requirements for the upgrade. Neither is enough alone. Secure Boot without a TPM stops untrusted code but leaves no record of what ran, and a TPM without Secure Boot records an untrusted start without preventing it. For you as an administrator, the practical result is that the two features are checked together on every PC, and a PC missing either one is not ready for Windows 11.

### Checking and enabling them

Check the TPM in Windows with the `tpm.msc` console, which shows the manufacturer, the status and the specification version (it should say 2.0). In an elevated PowerShell window you can run:

```powershell
Get-Tpm
Confirm-SecureBootUEFI
```

`Get-Tpm` returns, among other fields, `TpmPresent` (is there a TPM) and `TpmReady` (can Windows use it). `Confirm-SecureBootUEFI` returns `True` when Secure Boot is on and `False` when it is off. On a PC running in legacy BIOS mode it reports an error saying the cmdlet is not supported, which itself tells you the machine is not in UEFI mode. `msinfo32` also shows **Secure Boot State** as On or Off.

If Windows reports no TPM, the chip is often present but switched off in firmware, because many vendors ship PCs with it disabled. Restart into the firmware settings and look for an option called TPM, Security Device, Intel PTT or AMD fTPM, and enable it. Secure Boot is turned on in the firmware's boot or security section, and it is available only when the machine is in UEFI mode with CSM disabled.

### In practice

- In the scenario, three of Dev's six PCs report `TpmPresent : False` while their processors are new enough. You restart them into firmware, enable Intel PTT or AMD fTPM, and run `Get-Tpm` again to confirm. One older PC has no TPM option in its firmware at all, so it goes on the replacement list with the reason "no TPM 2.0".
- Before you clear a TPM, for example when you give a PC to another user, suspend BitLocker protection or make sure you have the recovery key. Clearing the TPM removes the keys it holds.

### Common mistakes

- Clearing the TPM on a BitLocker-protected PC without suspending BitLocker. The next start asks for the 48-digit recovery key.
- Turning Secure Boot off to make an old tool or a live USB work, and never turning it back on.
- Thinking that "TPM present" is enough. Check that it is version 2.0 and that it is enabled and ready.
- Expecting Secure Boot to be available on a PC booting in legacy mode.

### Key ideas

- Bootkits run before Windows, so protection has to start in the firmware.
- The TPM stores keys safely, records measurements of the boot, and releases keys only if the boot was normal.
- Secure Boot checks the signature of every boot component against trusted and revoked lists.
- Windows 11 requires TPM 2.0 and a Secure Boot capable UEFI. `Get-Tpm`, `tpm.msc`, `Confirm-SecureBootUEFI` and `msinfo32` check them.

### Key terms

- **TPM**: a tamper-resistant chip that stores keys and boot measurements.
- **Intel PTT and AMD fTPM**: TPMs implemented in the processor's firmware.
- **Secure Boot**: a UEFI feature that runs only signed, trusted boot code.
- **db and dbx**: the lists of trusted and revoked signers that Secure Boot checks.
- **Bootkit**: malware that loads before the operating system.
- **BitLocker**: Windows disk encryption, which can keep its key in the TPM.

## Lesson 4: Firmware settings and boot order

The firmware setup screen is where you tell a PC how to start and which hardware and security features to use. You open it when you install Windows from a USB drive, when a PC will not start, when you enable the TPM or virtualization, and when you harden a machine. This lesson explains the settings you will actually change, the difference between changing the saved boot order and using a one-time boot menu, and the changes that can stop a working PC from starting.

### Opening the firmware setup

You reach the setup screen in one of two ways. The first is a key pressed during the first seconds after power-on. The key depends on the maker: F2 and Del are the most common, and F10, F12 and Esc also appear. A brief message on the start-up logo screen usually names it. On modern PCs, which start in a few seconds, the window is short, so the second way is often easier: from Windows, hold Shift while selecting Restart, or use Settings > System > Recovery > Advanced startup > Restart now, then Troubleshoot > Advanced options > UEFI Firmware Settings.

Firmware screens differ between makers, but the content is similar and sorted into a few areas: boot, security, advanced hardware settings, and a save and exit page. Changes only take effect when you save and exit. If you leave without saving, they are lost.

### Boot order and the one-time boot menu

The **boot order** is a ranked list of devices. The firmware tries the first, and if there is nothing bootable on it, the second, and so on. A typical list reads: Windows Boot Manager (the internal disk), then a USB drive, then the network. On a UEFI PC, each entry points to a boot file in an ESP, which is why Windows shows up as "Windows Boot Manager" and not as the disk's brand name.

When you only want to boot from a USB drive once, for example to install Windows, do not change the saved order. Use the **one-time boot menu**, a key pressed at power-on (often F12, F11 or Esc) that lists the devices and starts the one you choose, only for this start. The saved boot order stays as it was. If you do change the order permanently and leave the USB drive first, then a forgotten stick in a port will be tried before the disk at every start. At best that delays the start, and at worst it starts an old installer.

Many UEFI PCs list the same USB drive twice: once with a "UEFI" prefix and once without. Choose the UEFI entry. If you choose the other one, the drive starts in legacy mode, and Windows Setup then installs in legacy mode, which leaves the PC unable to use Secure Boot or to meet the Windows 11 requirements. The **PXE** entry starts the PC from the network, which is how deployment servers install Windows on many PCs without anybody visiting them.

### The settings you will meet

Firmware menus are long, and most of the entries are hardware details you will never touch. A handful matter for support work, and each of them either turns a feature on or decides how Windows sees the hardware. Learn what they do before you change them, because the names vary between makers (the same setting may be called "Intel Virtualization Technology" on one PC and "SVM Mode" on another) and a wrong change can leave the PC unable to start. The list below names the ones you will meet most often.

- **TPM or Security Device** (Intel PTT, AMD fTPM): turns the TPM on. Lesson 3 covered it.
- **Secure Boot**: turns the signature checks on. It may need CSM off, and some firmware also asks you to load the default keys before the switch can be turned on.
- **Virtualization** (Intel VT-x, AMD-V): lets the processor run virtual machines efficiently. Hyper-V, Windows Sandbox and the Windows Subsystem for Linux need it, and it is often off by default.
- **SATA mode** (AHCI or RAID/Intel RST): sets how the firmware presents the disk controller. Windows is installed with the driver for one mode. If you change it afterwards, Windows may be unable to find its disk and fail to start. Change it only when you know why, and check the Windows 11 and storage driver guidance first.
- **Firmware password** (supervisor or administrator password): stops anyone without it from changing settings. On shared or public computers it prevents users from changing the boot order or turning off Secure Boot.
- **Boot mode** (UEFI, Legacy or CSM): the setting from Lesson 2.

### Keeping the firmware itself up to date

The firmware is software too, and makers publish updates that fix bugs, add support for new processors and close security holes. Many makers deliver them through Windows Update or through their own update tool, and some PCs update firmware automatically. Before a large Windows 11 rollout, check each PC's firmware version in `msinfo32` (the BIOS Version/Date line) against the maker's current release, because a Secure Boot or TPM fault is sometimes fixed by an update.

A firmware update is different from a driver update in one important way: it rewrites the chip that starts the PC, so an interruption can leave the machine unable to start at all. Plug a laptop into mains power, close other programs, never switch the machine off while an update runs, and read the maker's notes first, because some updates cannot be undone. Update one PC, test it, and only then do the others.

### Saving, and getting back out of trouble

Always read the exit screen before you confirm, because the choices look alike. "Save changes and exit" keeps your settings. "Discard changes and exit" throws them away. "Load defaults" resets everything to the maker's settings, which is a quick way to recover from a mistake, though it may switch off the TPM or virtualization again and put SATA mode back to the default. If you have set a firmware password and forgotten it, you cannot recover it by yourself. Maker support is needed, so record it in your password manager at the time.

### In practice

- To install Windows from USB: plug in the drive, power on, press the one-time boot menu key, and pick the entry that starts with UEFI and names the drive. When Setup finishes copying files and restarts, remove the drive.
- To prepare a PC for Hyper-V: enter firmware, enable Intel VT-x or AMD-V (the names vary: "Intel Virtualization Technology", "SVM Mode"), save, and then confirm in Windows. Task Manager > Performance > CPU shows "Virtualization: Enabled", and `systeminfo` lists the Hyper-V requirements.
- In the scenario, Dev wants all six PCs to start only from their internal disk, so you set the boot order to put Windows Boot Manager first, disable USB boot where the firmware allows it, and set a firmware password so the users cannot undo that. You record the password in the team's password manager.

### Common mistakes

- Choosing the non-UEFI entry for a USB drive, so Windows installs in legacy mode.
- Leaving USB first in the permanent boot order.
- Changing SATA mode on a PC with Windows already installed.
- Setting a firmware password and not recording it.
- Making several changes at once. Change one setting, save, test, and then change the next, so you know which change caused a problem.

### Key ideas

- The setup screen is opened by a key at power-on or from Windows' Advanced startup. Changes apply only after you save and exit.
- The boot order is the saved ranking of devices. The one-time boot menu starts something else once without changing it.
- Pick the UEFI entry for a USB drive, so Windows installs in UEFI mode.
- Key settings are TPM, Secure Boot, virtualization, SATA mode, boot mode and the firmware password. Some of them can stop Windows starting if you change them afterwards.

### Key terms

- **Boot order**: the ranked list of devices the firmware tries to start from.
- **One-time boot menu**: a power-on menu that starts from a chosen device just once.
- **PXE**: starting a PC over the network.
- **VT-x and AMD-V**: the processor features that allow efficient virtual machines.
- **AHCI**: the standard mode in which the firmware presents SATA disks to Windows.
- **Firmware password**: a password that protects the setup screen from changes.

## Lesson 5: Install and update device drivers

Windows does not know how to talk to every piece of hardware by itself. It talks to a device through a small program called a **driver**, written for that device, which translates Windows' general requests into the commands the hardware understands. Without the right driver a network card does not connect, a graphics card is slow and a printer does not print. This lesson explains how Windows finds and installs drivers, how to see which devices have problems, how to update or roll back one safely and how to manage drivers from the command line.

### What a driver is and where Windows gets one

A driver is a package of files, normally a `.sys` file that does the work and an **`.inf` file**, a text file that describes the package: which hardware it supports, which files to copy and which settings to write. When you connect a device, Windows reads its hardware ID, a code that identifies the model, and searches for a driver package that lists that ID. Windows keeps the packages it can use in the **driver store**, a protected folder. If none matches, it looks in **Windows Update**, where manufacturers publish drivers. A vendor's own installer, a download from the maker's website, or a driver package a company has prepared are other sources.

Windows can find several packages that fit the same device, and it ranks them: a closer match to the hardware ID and a newer date or version win. That is why a driver you installed may not be the one in use, and why checking the version afterwards is part of the job.

### Signed drivers and why they matter

A driver runs very close to the heart of Windows, with much more power than an ordinary program, so a faulty or malicious driver can crash the PC or take it over. To reduce that risk, Windows requires drivers to be **digitally signed**: the package carries a signature that shows who published it and that it has not been changed since. A 64-bit Windows refuses to load an unsigned kernel-mode driver by default. This is a good reason to download drivers only from the hardware maker or from Windows Update, and never from a site that bundles "free driver packs".

### Finding problems in Device Manager

**Device Manager** lists all the hardware Windows knows about, grouped by kind (display adapters, network adapters, and so on). Open it with `devmgmt.msc` or by right-clicking Start. A yellow triangle with an exclamation mark beside a device means that Windows found the device but it is not working properly. Double-click it and read the status and the error code on the General tab. Common ones are code 28 (no driver installed), code 10 (the device cannot start) and code 43 (Windows stopped the device because it reported a problem). A device listed under "Other devices" as "Unknown device" has no driver at all.

The Driver tab of a device's Properties shows the provider, the date, the version and whether it is signed, and holds the buttons you need: **Update Driver**, **Roll Back Driver**, **Disable Device** and **Uninstall Device**. To find every device with a problem on a PC, use PowerShell:

```powershell
Get-PnpDevice -PresentOnly | Where-Object Status -ne 'OK'
```

`Get-PnpDevice` lists the plug and play devices. `-PresentOnly` leaves out devices that are no longer connected, and the filter keeps only those whose status is not OK. An empty result means that Windows sees no problems.

### Updating a driver

Updating is sensible when a driver fixes a fault you have, adds support you need, or closes a security hole. It is not sensible simply because a newer version exists, because a new driver can introduce faults of its own. The usual process is as follows:

1. Download the driver from the hardware maker's website for the exact model, and extract it into a folder (the folder must contain an `.inf` file).
2. In Device Manager, right-click the device, choose Update driver, then "Browse my computer for drivers", and point to that folder.
3. Restart if asked, then open the Driver tab and confirm that the version is the one you installed.

If the new driver causes problems, **Roll Back Driver** on the same tab returns to the previous version, because Windows keeps it. The button is greyed out when there is no earlier version to go back to. Roll-back only helps if the PC still starts. If a faulty storage or graphics driver prevents Windows from starting, boot into Safe Mode or the Windows Recovery Environment and uninstall the driver there.

### Managing drivers with PnPUtil

For many PCs, or for a deployment, you use **PnPUtil**, a command-line tool in Windows. Run it in an elevated window:

```powershell
pnputil /enum-drivers
pnputil /add-driver C:\Drivers\Lan\*.inf /subdirs /install
pnputil /enum-devices /problem
pnputil /delete-driver oem12.inf /uninstall
```

`/enum-drivers` lists the third-party driver packages in the driver store, each with a published name such as `oem12.inf`. `/add-driver` puts the packages found in the folder into the driver store, `/subdirs` searches the folders below it and `/install` installs the driver on matching devices. `/enum-devices /problem` lists the devices that have a problem. `/delete-driver` removes a package from the store, and `/uninstall` also takes it off devices that use it. If a driver is not the best match for the device, PnPUtil does not force it on, which fits with the ranking described above.

### In practice

- One of Dev's six PCs has no network after a clean install. Device Manager shows "Ethernet Controller" under Other devices with a warning. On a different PC you download the maker's LAN driver, copy it on a USB drive, extract it and use Update driver to point at the folder. You then check the Driver tab to confirm the version and the date.
- After a graphics driver update, a PC shows a black screen at random. You open the Driver tab and use Roll Back Driver, then report the faulty version so that it is not rolled out to the other PCs.
- Before a Windows 11 upgrade, you run `Get-PnpDevice -PresentOnly | Where-Object Status -ne 'OK'` on every PC. Devices that already have problems are fixed first, so you do not blame the upgrade for them.

### Common mistakes

- Using a "driver updater" utility that installs everything it finds. Install what you need, from the maker or Windows Update.
- Updating a storage or graphics driver just before a deadline, with no way back.
- Downloading a driver for a similar model. The hardware ID must match.
- Forgetting to confirm the version after the update. The driver you installed may not be the best-ranked one.

### Key ideas

- A driver lets Windows talk to a device. Windows finds one by hardware ID in its driver store or Windows Update.
- Drivers must be digitally signed, and you should get them only from trusted sources.
- Device Manager and `Get-PnpDevice` show problem devices, and the Driver tab lets you update, roll back or uninstall.
- PnPUtil adds, lists and removes driver packages from the command line.

### Key terms

- **Driver**: software that lets Windows control a particular device.
- **.inf file**: the text file that describes a driver package.
- **Driver store**: the protected folder where Windows keeps driver packages.
- **Signed driver**: a driver whose signature proves its publisher and that it is unchanged.
- **Device Manager**: the Windows tool that lists devices and their drivers.
- **PnPUtil**: the command-line tool for managing driver packages.
