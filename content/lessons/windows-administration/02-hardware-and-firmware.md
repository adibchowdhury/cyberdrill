# Module 2: Hardware & Firmware

## Lesson 1: Identify CPU, RAM and storage

Before you install Windows, upgrade a machine or decide whether it can run a new version of Windows, you have to know what is inside it. Three components decide most of those questions: the processor, the memory and the storage. This lesson explains what each one does, how to read its specification, and how to find out what a particular PC contains without opening the case. By the end you should be able to look at a PC and say whether it is fast enough, has enough memory, and what kind of drive it boots from.

Follow one example through the lesson. A small office has a PC named FRONT-DESK-03 that is about six years old. The manager asks whether it can move to Windows 11 and, if not, whether a cheap upgrade would fix it. To answer, you need facts about its CPU, RAM and drive.

### What the processor does and how to read its specification

The **CPU** (central processing unit) is the part of the computer that runs program instructions. Everything you do, from opening a file to loading a web page, ends up as instructions the CPU carries out one after another, very quickly. A modern CPU is a single chip that contains several **cores**. A core is an independent processing unit, so a four-core CPU can run four streams of instructions truly at the same time. Many cores can also run two **threads** each, a feature Intel calls Hyper-Threading and AMD calls simultaneous multithreading. A thread is one stream of instructions that the operating system can schedule onto a core. Two threads share one core's resources, so they give a smaller boost than a second real core, but Windows treats each one as a **logical processor**.

Three details in a CPU's specification matter to an administrator. The first is the model name, such as "Intel Core i5-8500". The name tells you the maker, the product family and, in the number, the generation. Windows 11 supports only a published list of processors, which in practice means roughly Intel 8th generation and newer, AMD Ryzen 2000 series and newer, and Qualcomm Snapdragon chips. The second is the core count and clock speed in gigahertz. Windows 11 needs at least two cores and 1 GHz. The third is the **architecture**, which is the instruction set the CPU understands. Almost all PCs are **x64** (also written x86-64 or AMD64), and a growing number of laptops use **ARM64**. Software built for one architecture does not simply run on the other. Windows on ARM can translate many x64 applications, but a driver written for x64 will not work on an ARM64 machine.

FRONT-DESK-03 has an Intel Core i5-8500, which is 8th generation, with six cores and six threads. That model is on the Windows 11 list, so the processor does not block the upgrade.

### Memory: what RAM is and what to match

**RAM** (random access memory) is the computer's short-term working space. When you open a program, Windows copies it from the drive into RAM, because RAM is far faster than any drive. Whatever is open at the moment lives there. RAM is **volatile**, which means it forgets everything when the power goes off. This is why unsaved work is lost in a power cut and why a restart clears a lot of odd problems.

When a computer runs out of RAM, Windows moves less-used data to a file on the drive called the **page file**, which is much slower. A machine that is short of memory therefore feels slow even if its CPU is idle. Windows 11 needs at least 4 GB, and a PC used for office work is more comfortable with 8 GB or more.

RAM comes on small boards called **modules** (laptops use a smaller form called SO-DIMM). Three properties must match what the motherboard supports. The first is the **type**: DDR4 and DDR5 are different generations that use differently shaped connectors, so a DDR5 module physically does not fit a DDR4 slot. The second is the **speed**, measured in megatransfers per second or loosely in MHz, such as DDR4-3200. If you mix modules of different speeds, they all run at the speed of the slowest. The third is the **capacity** per slot and in total, which the motherboard maker publishes. Ordering by size alone is how people end up with modules that will not fit or not work.

FRONT-DESK-03 has one 8 GB DDR4 module and one free slot. A second matching module would raise it to 16 GB cheaply, but it is not needed for Windows 11.

### Storage: three kinds of drive

**Storage** keeps your files and the operating system permanently, even when the power is off. Three kinds of drive are common, and you should be able to tell them apart because they differ greatly in speed.

A **hard disk drive (HDD)** stores data magnetically on spinning platters. It is cheap per gigabyte, but it has moving parts, and finding data takes milliseconds, which makes Windows slow to start. A **solid-state drive (SSD)** has no moving parts and stores data in flash memory chips. A **SATA SSD** connects through the same SATA interface as a hard disk, which limits it to roughly 550 MB/s. An **NVMe SSD** connects through the PCIe bus, the same fast connection graphics cards use, and can be several times faster. NVMe drives usually come in the small **M.2** form, a flat stick that screws onto the motherboard.

M.2 describes the connector, not the speed. An M.2 slot may accept NVMe drives, SATA drives or both, depending on the motherboard. Reading the manual before buying is the safe way. Windows 11 needs at least 64 GB of storage, and in practice you want an SSD of some kind, because Windows on a hard disk is slow to boot and to update.

FRONT-DESK-03 boots from a 500 GB SATA SSD. That is fine. Taken together, its CPU, memory and storage all meet the Windows 11 requirements, although the checks in the next lessons, firmware mode, Secure Boot and TPM, still have to pass.

### Finding the facts on a real PC

You do not need to open the case. Windows reports almost everything. In **Task Manager**, the Performance tab shows the CPU model, cores and logical processors, the installed RAM and its speed, and each drive with its type. The **System Information** tool, started by typing `msinfo32` in the Start menu, lists the processor, the installed memory and also the BIOS mode, which the next lesson uses.

For many machines at once, or for a report, use PowerShell, which prints the same facts as text you can copy or save. The cmdlet `Get-CimInstance` reads hardware information that Windows keeps in a database called WMI, and each class name selects one kind of hardware.

The three commands in the "In practice" section below read the processor, the memory modules and the physical disks. `Win32_Processor` returns one object per CPU, `Win32_PhysicalMemory` returns one object per RAM module, and `Get-PhysicalDisk` returns one object per drive, with a `MediaType` of HDD or SSD and a `BusType` that distinguishes SATA from NVMe.

### In practice

- Task Manager > Performance shows CPU model, cores, RAM amount and speed, and disk types.
- Read the processor name, cores and logical processors, which tells you whether the CPU is on the Windows 11 list and how many threads it has:

```powershell
Get-CimInstance Win32_Processor | Select-Object Name, NumberOfCores, NumberOfLogicalProcessors
```

- List each RAM module. `Capacity` is in bytes, so divide by 1GB to read it in gigabytes, and `Speed` is in MHz:

```powershell
Get-CimInstance Win32_PhysicalMemory | Select-Object BankLabel, @{n='GB';e={$_.Capacity/1GB}}, Speed
```

- List the drives and their type. `MediaType` shows HDD or SSD, `BusType` shows SATA or NVMe, and `Size` is in bytes:

```powershell
Get-PhysicalDisk | Select-Object FriendlyName, MediaType, BusType, Size
```

- If a PC reports one 4 GB module and an HDD, you can recommend a RAM upgrade and an SSD before it gets Windows 11.

### Common mistakes

- Ordering RAM by size only, without checking the type (DDR4 or DDR5), the speed and the board's maximum.
- Assuming every M.2 slot supports NVMe. Some only support SATA M.2 drives, and some boards disable a SATA port when an M.2 slot is used.
- Reading the number of threads as the number of cores. A "4 core, 8 thread" CPU has four real cores.
- Judging a CPU only by its clock speed. Generation and core count often matter more, and Windows 11 checks the model against its list.

### Key ideas

- The CPU model, core count and architecture decide what Windows version and workloads a machine can run.
- RAM is fast, volatile working memory. Match its type, speed and capacity to what the motherboard supports.
- Storage ranges from slow HDDs to SATA SSDs to the fastest NVMe drives, usually in the M.2 form.
- Task Manager, `msinfo32` and PowerShell show every one of these facts without opening the PC.

### Key terms

- **CPU**: the chip that runs program instructions.
- **Core**: an independent processing unit inside a CPU.
- **Thread**: one stream of instructions that can be scheduled onto a core. Windows counts each one as a logical processor.
- **x64 / ARM64**: the two instruction sets Windows runs on, which are not interchangeable.
- **RAM**: fast, volatile working memory.
- **HDD / SSD**: a drive with spinning platters, or a drive built from flash memory.
- **NVMe**: a fast storage protocol that runs over the PCIe bus.
- **M.2**: a small connector used by many SSDs. It does not say which protocol the drive uses.

## Lesson 2: BIOS vs UEFI

When you press the power button, no operating system is running yet, and the CPU has no idea what is on the drive. Something has to wake the hardware, check that it works and find Windows. That something is **firmware**, a small program stored on a chip on the motherboard. This lesson explains what firmware does at startup, how the two kinds of firmware, legacy BIOS and UEFI, differ, why the difference decides how a disk must be laid out, and how to check which one a PC is using. This matters because Windows 11 refuses to install in the older mode.

The running example is the PC FRONT-DESK-03 from the last lesson. Its owner says it was set up years ago and nobody remembers how. You will find out which firmware mode it uses.

### What happens between the power button and Windows

Follow the startup in the diagram, which shows each stage handing over to the next.

{{visual:boot-chain}}

First the firmware runs a **power-on self-test**, usually called POST. It checks that the CPU and memory respond and that a keyboard and display are present. If something is badly wrong, it stops and signals the fault with beeps or an error message. Next the firmware initializes the hardware it needs, such as the storage controller. Finally it looks for a **boot loader**, a small program whose only job is to load an operating system, and hands control to it. Windows then takes over, loads its kernel and drivers, and shows the sign-in screen.

So the firmware has two jobs that matter to you: it prepares the hardware, and it finds the boot loader. The two firmware types differ mainly in how they do the second job.

### Legacy BIOS and the Master Boot Record

**BIOS** stands for Basic Input/Output System. It dates from the early 1980s, and the design kept working for decades. A BIOS PC finds its boot loader in a fixed place. The first sector of the drive, which is 512 bytes, holds a **Master Boot Record (MBR)**. The MBR contains a tiny piece of boot code and a table that lists up to four **partitions**, which are sections of the disk. The firmware loads that code, and the code finds the active partition and starts the boot loader there.

The MBR design has limits that matter today. Its table stores sizes in 32 bits, so it cannot describe a disk larger than about 2 TB (2 TiB with 512-byte sectors). It allows only four primary partitions. And it keeps its single copy of the table at the start of the disk, so damage there can make the whole disk unreadable. The BIOS itself is also slow and runs in a very restricted old processor mode, so it cannot offer a mouse-driven setup screen or modern security features.

### UEFI and the GUID Partition Table

**UEFI** (Unified Extensible Firmware Interface) is the replacement. It is more like a small operating system than a fixed routine. It starts faster, runs in the CPU's normal modern mode, can read a file system, and offers graphical setup menus, network access and security features such as Secure Boot, which lesson 3 covers.

UEFI does not look for code in a disk's first sector. It reads a list of **boot entries** stored in the motherboard's memory, such as "Windows Boot Manager", and each entry points at a file on a special partition called the **EFI System Partition (ESP)**. The ESP is a small partition, formatted FAT32 so that any firmware can read it, and it holds the boot loader files. On Windows the file is `bootmgfw.efi`, which is the Windows Boot Manager.

UEFI expects the disk to use the **GUID Partition Table (GPT)**, which replaces the MBR. GPT uses 64-bit values, so it handles disks of many terabytes, and Windows allows up to 128 partitions. It also stores a backup copy of its table at the end of the disk. This pairing is the central rule of the lesson: **UEFI boots from a GPT disk, and legacy BIOS boots from an MBR disk.** The firmware mode and the partition style go together.

| | Legacy BIOS | UEFI |
| --- | --- | --- |
| Boots from | MBR on the first sector | Boot entry pointing to the EFI System Partition |
| Partition style | MBR | GPT |
| Largest boot disk | About 2 TB | Much larger than any current disk |
| Secure Boot | Not supported | Supported |
| Windows 11 | Not supported | Required |

### The compatibility mode and the Windows 11 rule

Because so many older tools and operating systems expect a BIOS, most UEFI firmware offers a **Compatibility Support Module (CSM)**. When it is on, the firmware can behave like a legacy BIOS and boot an MBR disk. It is a convenience for older systems, but it has a cost: Secure Boot cannot work while it is on. Windows 11 requires UEFI with Secure Boot capability, so for Windows 11 the CSM should be off and the disk should be GPT.

If FRONT-DESK-03 turns out to boot in legacy mode, the answer is not necessarily that the PC is too old. Many PCs that run in legacy mode have UEFI firmware that was simply never switched on. Windows includes a tool, `mbr2gpt`, that converts an MBR system disk to GPT without erasing it, after which you can change the firmware to UEFI mode. This is a firmware change you must plan, because switching the mode before converting leaves Windows unable to boot.

### How to check which mode a PC is using

Windows tells you the mode without restarting. In `msinfo32`, the field **BIOS Mode** reads either UEFI or Legacy. You can double-check the disk too. In PowerShell, the `Get-Disk` cmdlet shows each disk's **PartitionStyle**, which will be GPT or MBR. A UEFI PC with an MBR disk, or a legacy PC with a GPT disk, is the sign of a conversion in progress or a mistake. For FRONT-DESK-03, `msinfo32` says BIOS Mode: Legacy and `Get-Disk` shows MBR. The hardware is fine, but the disk must be converted and the firmware switched before Windows 11 can be installed. You will do exactly this kind of check in the module's project.

You can enter the firmware setup in two ways. At power-on, press the key your maker uses, often F2, Del or F10, before Windows starts. Or, from Windows, hold Shift while selecting Restart, then choose Troubleshoot, Advanced options and UEFI Firmware Settings. The second route works even on machines that start too quickly to press a key.

### In practice

- Check the firmware mode: run `msinfo32` and read **BIOS Mode**. It shows UEFI or Legacy.
- Check the partition style of each disk. `PartitionStyle` shows GPT or MBR:

```powershell
Get-Disk | Select-Object Number, FriendlyName, PartitionStyle
```

- Test whether the MBR disk can be converted. This only checks, and it changes nothing. `/allowFullOS` lets you run it from the running Windows:

```cmd
mbr2gpt /validate /disk:0 /allowFullOS
```

- If validation passes, `mbr2gpt /convert /disk:0 /allowFullOS` converts the disk. Back up the data first, then enter firmware setup and switch the mode to UEFI.
- Open the firmware setup from Windows: Settings > System > Recovery > Advanced startup > Restart now > Troubleshoot > Advanced options > UEFI Firmware Settings.

### Common mistakes

- Switching a working machine from Legacy to UEFI without converting the disk to GPT first. Windows will not boot, and the fix is to switch back.
- Using "BIOS" to mean any firmware. Most modern PCs say "BIOS" on their setup screens but are UEFI, so check the mode instead of the name.
- Leaving CSM on and wondering why Secure Boot cannot be turned on.
- Converting a disk with `mbr2gpt` without a backup.

### Key ideas

- Firmware tests the hardware at power-on and then finds and starts the boot loader.
- Legacy BIOS boots from the MBR, which is limited to about 2 TB and four primary partitions.
- UEFI boots from the EFI System Partition on a GPT disk and supports Secure Boot.
- The firmware mode and the partition style must agree. Windows 11 needs UEFI, so legacy PCs often need a conversion rather than replacement.

### Key terms

- **Firmware**: low-level software stored on the motherboard.
- **POST**: the power-on self-test of the hardware.
- **MBR**: the Master Boot Record, the old boot sector and partition table.
- **GPT**: the GUID Partition Table, the modern partition layout.
- **UEFI**: the modern firmware standard that replaced BIOS.
- **EFI System Partition (ESP)**: the small FAT32 partition that holds the boot loader files.
- **CSM**: Compatibility Support Module, a UEFI feature that emulates legacy BIOS.

## Lesson 3: TPM and Secure Boot

A laptop can be stolen, and a stolen laptop's drive can be read by plugging it into another computer. A machine can also be infected by malware that starts before Windows and hides from antivirus programs. Two firmware features answer those two problems: the **Trusted Platform Module (TPM)** and **Secure Boot**. Windows 11 requires both, so every PC that you prepare for it needs them checked. This lesson explains what each does and why, how to tell whether a PC has them and has them turned on, and how to avoid the mistakes that lock people out of their own drives.

We keep using the office PC FRONT-DESK-03. Its owner wants to turn on drive encryption and is asking why the setup says "TPM not found".

### What a TPM is and what it protects

A **TPM** is a small security processor, either a separate chip on the motherboard or a function built into the main CPU's firmware. Intel calls the built-in version Platform Trust Technology (PTT), and AMD calls it fTPM. Its job is to hold secrets that software cannot read out. A password in a file can be copied. A key inside a TPM never leaves it: the TPM carries out the cryptographic operations itself and hands back only the result.

Two uses matter to an administrator. The first is **key storage**. **BitLocker**, Windows' drive encryption, encrypts the whole drive so that a stolen disk is unreadable. The key that unlocks it needs a safe home, and the TPM provides one. The second use is **measurement**. As the PC boots, the firmware and the boot loader each calculate a fingerprint, called a hash, of the next stage and record it in the TPM's registers. If something in the boot chain is altered, the recorded values change, and the TPM will not release the BitLocker key. The effect is that the drive unlocks by itself on a healthy, untouched PC, and does not unlock when the drive is moved to another machine or the boot code has been tampered with. Windows Hello, the sign-in feature that uses a PIN or face, also keeps its keys in the TPM, as does the device health reporting some management tools use.

The TPM comes in two specification versions. **TPM 1.2** is old, and **TPM 2.0** is the version Windows 11 requires. Many PCs from around 2016 onward have TPM 2.0, but it is often switched off by default in firmware, which is why a perfectly capable PC may report that it has none.

### What Secure Boot protects

TPM measures the boot process and reports on it. **Secure Boot** goes one step further and blocks. It is a UEFI feature that checks the **digital signature** of each piece of code that starts early, before it runs: the boot loader and the early drivers. A digital signature is a proof, made with a secret key, that a file came from a particular publisher and has not been changed.

The firmware keeps databases of trusted and revoked signers. In simple terms, the **db** lists the certificates or hashes that are allowed to start, and the **dbx** lists those that are forbidden because they are known to be bad. Higher-level keys control who can update those lists. The PC maker installs a set of default keys, which include Microsoft's, so that the Windows boot loader is trusted. If the code fails the check, the firmware refuses to run it and shows an error.

This stops a class of malware called a **bootkit**, which installs itself in the boot chain so that it starts before Windows and before antivirus software, and can therefore hide itself. Secure Boot does not protect a running system from ordinary malware, and it is not antivirus. It protects the starting sequence only.

Secure Boot works only in UEFI mode. A PC in legacy mode, or in UEFI with the CSM enabled, cannot use it. That is why the order of this module matters: first confirm UEFI and GPT (lesson 2), then enable Secure Boot.

### Checking both on a real PC

You check the TPM with `tpm.msc`, a console that opens a window titled "TPM Management on Local Computer". If it says "Compatible TPM cannot be found", the TPM is either missing or turned off in firmware. If it finds one, the window shows its status and **Specification Version**, which must read 2.0. In PowerShell, run `Get-Tpm` as an administrator. The field `TpmPresent` says whether a TPM exists, and `TpmReady` says whether Windows can use it.

For Secure Boot, `msinfo32` shows **Secure Boot State**, which reads On, Off or Unsupported. In an elevated PowerShell, `Confirm-SecureBootUEFI` prints True when Secure Boot is on and False when it is off. On a legacy-mode PC it fails with a message that the cmdlet is not supported on this platform, which itself is an answer: the PC is not in UEFI mode.

FRONT-DESK-03 is in UEFI mode after the conversion in lesson 2, but `tpm.msc` reports no compatible TPM. The CPU supports Intel PTT, so the fix is in firmware setup: find the setting named TPM, PTT or "Security Device Support", enable it, save, and restart. Afterwards `Get-Tpm` shows `TpmPresent : True`. Secure Boot is turned on in the firmware's Boot or Security menu in the same way. If the option is greyed out, the CSM is probably still on, or the Secure Boot keys are missing. Many firmwares offer a "restore factory keys" or "install default Secure Boot keys" choice that fixes the second case.

### What can go wrong with the TPM

BitLocker ties its key to the measured boot state. If you change something it watches, such as clearing the TPM, updating firmware or changing the Secure Boot setting, the next start will not release the key, and the drive asks for its 48-digit **recovery key**. If nobody saved that key, the data is lost. So before you clear a TPM, update firmware or change related firmware settings on an encrypted PC, you suspend BitLocker for one restart. Suspending keeps the drive encrypted but lets Windows start without checking the measurements once, and Windows then re-seals the key automatically. The command `Suspend-BitLocker -MountPoint "C:" -RebootCount 1` does it.

### In practice

- Open `tpm.msc` and read the status and the Specification Version. 2.0 is required for Windows 11.
- Check the TPM from an elevated PowerShell. You want `TpmPresent` and `TpmReady` both True:

```powershell
Get-Tpm
```

- Check Secure Boot. True means it is on:

```powershell
Confirm-SecureBootUEFI
```

- If the TPM is missing in Windows, look in firmware setup for TPM, PTT or fTPM and enable it.
- Before clearing a TPM or changing firmware settings on a BitLocker PC, suspend protection for one restart:

```powershell
Suspend-BitLocker -MountPoint "C:" -RebootCount 1
```

### Common mistakes

- Clearing the TPM without suspending BitLocker first. The drive will ask for its recovery key, and without that key the data cannot be read.
- Concluding that a PC has no TPM because Windows does not show one. It is often present and disabled in firmware.
- Disabling Secure Boot to make an old tool or operating system work, and never turning it back on.
- Trying to enable Secure Boot while the CSM is still on, or while the disk is MBR.

### Key ideas

- A TPM stores keys that software cannot extract and records measurements of the boot process. BitLocker and Windows Hello rely on it.
- Windows 11 requires TPM 2.0, which is often present but switched off in firmware.
- Secure Boot checks the signature of boot code and blocks unsigned or tampered code, which stops bootkits. It needs UEFI mode.
- Always suspend BitLocker before changing the TPM or firmware settings, and keep recovery keys safe.

### Key terms

- **TPM**: a security chip or firmware function that stores keys and measures the boot process.
- **BitLocker**: Windows drive encryption.
- **Secure Boot**: a UEFI feature that runs only signed, trusted boot code.
- **Digital signature**: proof that a file came from a publisher and was not changed.
- **Bootkit**: malware that loads before the operating system.
- **Recovery key**: the 48-digit code that unlocks a BitLocker drive when the TPM will not.

## Lesson 4: Firmware settings and boot order

Most of the time you never see firmware setup, but it is where an administrator makes some of the most important decisions about a machine: which device it starts from, which hardware is enabled, and which protections are on. You will visit it when you install Windows from a USB drive, when you prepare a PC for Windows 11, when you enable virtualization for Hyper-V and when you lock a shared PC down. This lesson explains the settings you will meet, why each exists and what a wrong choice does.

The example is a new technician, Sam, who has to install Windows on a bare office PC from a USB stick, then make sure the machine will always boot from its own drive and cannot be tampered with afterwards.

### Boot order and the boot menu

A computer can start from several places: its internal drive, a USB stick, an optical drive or another computer over the network. The firmware keeps a **boot order**, a ranked list of those devices. At startup it tries the first, and if there is nothing bootable there, tries the next. On a UEFI machine the list holds boot entries, such as "Windows Boot Manager" for the internal drive and an entry for each USB device found.

Changing the saved order is a permanent decision, and for installing Windows you rarely want it. Almost every machine offers a **one-time boot menu** instead, opened with a key pressed at power-on, commonly F12, F11, F10 or Esc. The menu lists the available devices and boots from the one you choose, this once, without touching the saved order. Sam plugs in the USB stick, restarts, presses F12 and picks the USB entry. After the installation Windows restarts, and, because the saved order never changed, it boots from the internal drive.

One detail catches many people. On a UEFI machine the same USB stick can appear twice, once as "UEFI: <name>" and once simply by name. The one with UEFI in front starts the installer in UEFI mode, and the plain one starts it in legacy mode. Windows installs to match the mode it was started in, so choosing the wrong entry installs a legacy-mode Windows on a machine that could have been UEFI. If the installer then reports that it cannot install to a GPT disk, the cause is usually this.

Network boot works the same way. **PXE** (Preboot Execution Environment) lets a PC load a small installer from a server on the network, which is how companies install Windows on many PCs without carrying USB sticks. It also appears as a boot entry. If it is first in the order, a PC with a network cable plugged in waits for a server before it tries its own disk, which looks like a slow start.

### Settings that matter besides boot order

Beyond boot order, a few settings are worth knowing.

**Virtualization support.** Intel calls it VT-x and AMD calls it AMD-V. These are CPU features that let a hypervisor such as Hyper-V run virtual machines efficiently. They are often off by default. If Hyper-V will not start a virtual machine, or Windows Sandbox and WSL 2 complain that virtualization is not available, turn this on in firmware. Afterwards, Task Manager on the Performance tab, under CPU, shows "Virtualization: Enabled".

**SATA mode.** The firmware presents SATA drives to the operating system either in **AHCI** mode, the standard mode that Windows supports out of the box, or in a RAID mode, which belongs to a vendor's storage driver (such as Intel's) and may not be in the Windows installer. Windows needs the right driver at start. If you change the mode on a PC with Windows already installed, the existing installation does not have the driver loaded for the new mode, and it fails at boot with the stop code INACCESSIBLE_BOOT_DEVICE. Decide this setting before installing, and leave it alone afterwards.

**TPM and Secure Boot.** Lesson 3 covers both. They live in the same setup program, often on a Security or Boot tab.

**Firmware passwords.** Many firmwares can set an **administrator** (also called supervisor) password, which is needed to enter setup, and a **power-on** or user password, which is needed to start the machine. The administrator password is the one that matters on shared machines. Without it, anyone with a few minutes at the keyboard can change the boot order, boot a USB drive of their own and read the disk, or turn Secure Boot off. A firmware password does not encrypt anything, so it complements BitLocker and does not replace it. And if the password is lost, you may need the manufacturer to reset the machine, so record it in your password manager.

### A safe way to change firmware settings

A few habits keep firmware work from causing outages. Change one setting at a time and note the old value, so you can put it back. Save and exit, and let the machine restart before judging the result. Check that settings which depend on one another are done in the right order: UEFI mode and GPT first, then Secure Boot. On an encrypted PC, suspend BitLocker beforehand, as lesson 3 explained. And do not update firmware on a laptop that is running only on its battery, because a power loss halfway through an update can leave the machine unable to start.

At the end of the job Sam checks the saved boot order: Windows Boot Manager is first, USB entries are lower, and PXE is disabled because the office does not use it. He sets an administrator password and writes it in the company password manager.

### In practice

- To install from USB, plug in the drive, restart and open the one-time boot menu, and choose the entry that starts with UEFI. Do not change the saved boot order.
- To prepare for Hyper-V, enable virtualization in firmware, then confirm in Task Manager > Performance > CPU. It should say "Virtualization: Enabled".
- To see which firmware mode the installer started in, press Shift+F10 in the installer and run:

```cmd
wpeutil UpdateBootInfo
reg query HKLM\System\CurrentControlSet\Control /v PEFirmwareType
```

A value of 0x2 means UEFI and 0x1 means legacy BIOS.

- Set an administrator password on shared or public machines so boot settings cannot be changed.

### Common mistakes

- Picking the non-UEFI entry for a USB drive. Windows then installs in legacy mode and cannot use Secure Boot.
- Leaving USB first in the boot order permanently, so a forgotten USB stick blocks the next restart or lets anyone boot their own system.
- Changing the SATA mode from AHCI to RAID, or the reverse, on a PC that already has Windows installed.
- Setting a firmware password and not recording it anywhere.

### Key ideas

- The boot order is the firmware's ranked list of devices to start from. A one-time boot menu lets you boot from USB once without changing it.
- Choose the UEFI entry of a USB drive to install Windows in UEFI mode.
- Firmware also controls virtualization (VT-x, AMD-V), SATA mode, TPM, Secure Boot and passwords.
- Change settings one at a time, and not the SATA mode after Windows is installed.

### Key terms

- **Boot order**: the ranked list of devices the firmware tries to start from.
- **One-time boot menu**: a key-activated menu that boots a chosen device once.
- **PXE**: booting a PC over the network from a server.
- **VT-x / AMD-V**: CPU features that let virtual machines run efficiently.
- **AHCI**: the standard SATA mode that Windows supports without extra drivers.
- **Administrator password**: the firmware password that must be entered to change settings.

## Lesson 5: Install and update device drivers

The hardware in a PC cannot be used by Windows until Windows knows how to talk to it. A network adapter, a graphics chip, a printer or a storage controller all speak their own particular language of commands. The program that translates between Windows and a device is its **driver**. Most drivers install on their own, which is why you rarely think about them. When they do not, the result is a network adapter that is missing, a screen stuck at the wrong resolution or a device that fails with an error. This lesson explains what a driver is, where Windows gets them, how to check a device's state, and how to install, update and undo a driver safely.

The example is a newly delivered desktop, DESK-NEW-07. After installation, it shows no wireless adapter, and a yellow warning mark beside one device in Device Manager. You will find out why and fix it.

### What a driver is and where drivers come from

Windows wants to ask every device for the same things, such as "read this block" or "send this packet". Each device wants to hear them in its own way. A **driver** is the translator. When an application asks to save a file, Windows passes the request to the storage driver, and the driver turns it into instructions for the specific controller. Because most drivers run in kernel mode (module 1), a driver bug can do more than break one device, and can crash the whole system. That is the reason for being careful with where drivers come from.

Windows gets drivers from three places. It includes a large set of **inbox drivers** for common hardware, which is why a fresh install usually has a working network card and display. **Windows Update** supplies more, including newer versions, and administrators can find them under Settings > Windows Update > Advanced options > Optional updates > Driver updates. Finally, the hardware maker publishes its own, which you download from the manufacturer's support page for your exact model. The maker's driver is usually the right choice for network, storage and graphics hardware that Windows Update does not have or has an old version of.

Windows keeps each installed driver package in a protected place called the **driver store**, found under `C:\Windows\System32\DriverStore`. When a device appears, Windows looks in the store, matches the device's hardware ID to a driver and installs it from there. A driver package consists of an **.inf** file, which is a text file that lists the hardware it supports and what to install, the driver binaries (`.sys` files), and a catalog (`.cat`) file with the digital signature.

### Signed drivers and why they matter

On 64-bit Windows, kernel-mode drivers must be **digitally signed**, and Windows will not load one that is not. The signature shows who published the driver and that nobody has changed it since. This protects you from an attacker who offers a "driver" that is really malware running in kernel mode. Under Secure Boot, the same idea carries through the early boot. If a driver for an old device is unsigned, the right answer is a signed one from the maker, or replacing the device, and not disabling signature checks.

### Finding out what is wrong

**Device Manager** lists every device grouped by type. You open it with `devmgmt.msc` or by right-clicking Start. Two signs matter. A yellow triangle means Windows found the device but it has a problem, and the device's Properties > General tab shows an **error code** and a message. For example, code 28 means that no driver is installed, and code 10 means the device cannot start. An entry under "Other devices" called "Unknown device" or with only a model number means Windows has no driver for it at all.

On DESK-NEW-07, the missing wireless adapter appears under Other devices as "Network Controller" with a yellow triangle and code 28. Windows had no inbox driver for that chipset, which is common in new hardware. In PowerShell, `Get-PnpDevice` lists the same devices, and filtering on status shows only the problem ones.

### Installing, updating and rolling back a driver

There are two routes. For one machine, the Device Manager route works well: right-click the device, choose Update driver, then Browse my computer for drivers, and point to the folder where you extracted the maker's download. That folder must contain the `.inf` file. For many machines, or for a script, the `pnputil` tool installs a driver package into the store and onto matching devices from the command line.

Before you update a working driver, remember that newer is not always better. A vendor's update can fix a bug or add support, and it can also introduce a new problem. Device Manager helps: on the Driver tab of a device's properties, **Roll Back Driver** restores the previous version. It is greyed out if there is no earlier version to return to, so for something critical, such as a storage controller, take a restore point or a backup before you update. The Driver tab also shows the driver version, date and publisher, which you need when a support person asks.

To fix DESK-NEW-07, you use a second machine that has internet access to download the wireless driver for that model from the manufacturer, copy it to a USB stick and extract it. Then you point Device Manager at it, and the adapter appears in Network Connections. Because the machine could not reach the internet by itself, this is the usual order for network drivers: download elsewhere, carry it over.

### In practice

- Open Device Manager with `devmgmt.msc`. Look for yellow triangles and the Other devices group.
- List devices that are not working. `Status` shows Error or Unknown for problem devices:

```powershell
Get-PnpDevice -PresentOnly | Where-Object Status -ne 'OK'
```

- List the installed driver packages with their published names, versions and providers:

```cmd
pnputil /enum-drivers
```

- Install a downloaded driver package from its `.inf` file. `/install` also installs it on devices that match:

```cmd
pnputil /add-driver C:\Drivers\wifi\netwtw.inf /install
```

- See the version of the driver each device uses:

```powershell
Get-CimInstance Win32_PnPSignedDriver | Select-Object DeviceName, DriverVersion, DriverDate, DriverProviderName
```

- If a new driver causes trouble, open the device properties > Driver > Roll Back Driver.

### Common mistakes

- Running a "driver updater" utility that installs everything it finds. Install only what you need, from the maker or Windows Update.
- Updating a storage or graphics driver just before an important deadline, without a way to go back.
- Downloading a driver for a similar model. Match the exact model and the Windows version and architecture (x64 or ARM64).
- Turning off driver signature enforcement to install an unsigned driver and leaving it off.

### Key ideas

- A driver lets Windows and a device understand each other. Most run in kernel mode, so a faulty one can crash the system.
- Drivers come from the inbox set, Windows Update or the hardware maker, and are kept in the driver store.
- Device Manager shows problems with yellow triangles and error codes. "Unknown device" means no driver was found.
- Install from a package with an `.inf` file, using Device Manager or `pnputil`, and use Roll Back Driver if an update goes wrong.

### Key terms

- **Driver**: software that lets Windows control a specific device.
- **Driver store**: Windows' protected folder of installed driver packages.
- **.inf file**: the text file that describes what a driver package installs and which hardware it supports.
- **Signed driver**: a driver whose publisher and integrity are verified by a digital signature.
- **Device Manager**: the console that lists devices and their driver status.
- **Roll Back Driver**: restores the driver version that was installed before the last update.
