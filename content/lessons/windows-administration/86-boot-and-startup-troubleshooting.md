# Module 86: Boot & Startup Troubleshooting

A server that will not start is one of the most stressful problems in IT, because nothing else can be fixed until it is back. The good news is that Windows starts in a fixed order, and each stage fails in its own recognisable way. If you know the stages, the error message tells you where to look. This module covers the boot process, the Windows Recovery Environment, the BCD store, Safe Mode and Startup Repair. One server, HQ-FS02, a file server that shows a boot error after a night of maintenance, runs through all five lessons.

## Lesson 1: The Windows boot process

When you press the power button on HQ-FS02, a long chain of programs runs before anyone can sign in. Each program has one job: find the next program, load it and hand over control. If one link in the chain is missing or damaged, the chain stops there, and the message on screen (or the lack of one) tells you which link broke. By the end of this lesson you should be able to name the stages of a Windows start, say which files and settings each stage depends on, and use the symptom in front of you to decide which stage to investigate first.

### The firmware stage: finding something to start

The first program to run is not part of Windows. It is the **firmware**, software stored on a chip on the motherboard. On modern computers the firmware is **UEFI** (Unified Extensible Firmware Interface); older machines use **BIOS**, and virtual machines offer either, for example Hyper-V generation 1 (BIOS) and generation 2 (UEFI). The firmware runs a power-on self-test, wakes up the memory, the keyboard and the disk controllers, and then has to answer one question: what do I start next?

On a UEFI machine the answer comes from settings the firmware keeps in its own non-volatile memory, called NVRAM. These settings hold a list of boot entries, and the Windows entry points to a file on a small disk partition called the **EFI System Partition**, or **ESP**. The ESP is formatted as FAT32 and sits on a disk that uses the **GPT** partition style. It is a place where boot programs live, kept apart from the Windows volume so the firmware, which understands only simple file systems, can read it. On an older BIOS machine the firmware instead reads the first sector of the disk and runs the small boot code it finds there.

If the firmware cannot find a disk or a boot entry, nothing from Windows has run yet. The screen shows messages such as "No boot device found" or "Operating system not found", or it drops into the firmware menu. That tells you to look at hardware, cabling, virtual disk attachments, the boot order and the firmware settings, not at Windows files.

### The boot manager: choosing what to start

The ESP contains the **Windows Boot Manager**, a program called `bootmgfw.efi` on UEFI systems (`bootmgr` on BIOS). Its job is to read the **Boot Configuration Data** store, shortened to **BCD**. The BCD is a small database that lists every operating system the computer can start and says where each one is and how to start it. If it lists more than one entry, the boot manager shows a menu and waits a few seconds; if there is only one, it starts it straight away.

This is why a damaged BCD or a damaged ESP produces a distinctive error: a blue-grey or black screen from the boot manager itself saying that the Boot Configuration Data file is missing or has no valid operating system entries, often with an error code such as `0xc000000f` or `0xc0000225`. Windows is still sitting untouched on its volume, but the boot manager has no usable instruction for finding it. Lesson 3 covers repairing this.

### The Windows loader and the kernel

The entry the boot manager picks points to the **Windows loader**, `winload.efi`, in `C:\Windows\System32`. The loader prepares the core of the operating system. It loads the **kernel**, `ntoskrnl.exe`, which is the central program of Windows; the **hardware abstraction layer** (HAL), which hides differences between types of hardware from the kernel; the `SYSTEM` **registry hive**, the file holding the configuration that Windows needs very early; and the **boot-start drivers**, the small set of drivers needed to read the disk itself. Without the disk driver, the kernel could not load anything else.

When the loader has finished, it passes control to the kernel. The Windows logo and the spinning dots appear around this time. The kernel then starts the rest of the drivers and the system, and launches the **Session Manager** (`smss.exe`), the first user-mode process. A problem here usually shows as a blue screen with a stop code, such as `INACCESSIBLE_BOOT_DEVICE` (the disk driver or disk cannot be used), or as a message that a file such as `\Windows\System32\config\SYSTEM` is missing or corrupt. The loader's own failures are often reported as "Windows failed to start", with a status code and the name of the file at fault.

### Sign-in: services and startup items

The Session Manager starts `wininit.exe`, which in turn starts the **service control manager** and the services set to start automatically, and `winlogon.exe`, which shows the sign-in screen. Once somebody signs in, the programs in their startup list run as well. A computer can get to the sign-in screen and still be unusable: it may be very slow because a service is waiting for a network resource that is not there, or it may show a black screen after sign-in because a startup program is failing. These problems are the easiest to handle, because Windows is running and you have its tools, the event logs and Safe Mode (lesson 4) to hand.

Follow the sequence in the diagram, from the firmware at the top to the sign-in screen at the bottom, and match each box to the symptom that would appear if that stage failed.

{{visual:boot-bcd-recovery}}

### Two protections that can interrupt the boot

Two features commonly get in the way of a repair. **Secure Boot** is a UEFI feature that checks the digital signature on each boot program before running it, and refuses programs that are not signed by a trusted key. It stops malware from hiding in the boot chain, but it also stops an old or modified boot loader or an unsigned recovery disk from starting. **BitLocker** encrypts the disk; during the boot it releases its key only if the boot configuration looks the same as when it was set up. If the firmware, the boot files or the BCD change, or the disk is moved to another machine, BitLocker stops and asks for the 48-digit **recovery key**. Make sure the recovery key is stored somewhere other than the server it protects, such as Active Directory or Microsoft Entra ID, long before you need it.

### In practice

The most useful troubleshooting habit is to ask how far the computer got before looking at anything. For HQ-FS02, ask the person at the console, or look at the virtual machine's console, and work down this list:

1. Does the manufacturer logo or the firmware screen appear? If not, the problem is hardware, power or the virtual machine's setup.
2. Does a message appear before the Windows logo, such as "No boot device" or a boot manager error? That points to the disk, the ESP or the BCD.
3. Does the Windows logo with spinning dots appear, then a blue screen or a restart loop? That points to the loader, a driver or the registry.
4. Does it reach the sign-in screen but behave badly afterwards? That points to services or startup items.

Write down the exact message and stop code; a photo of the screen is enough. Then ask what changed: an update, a driver, a firmware setting, a disk change or a power loss. Last night's maintenance on HQ-FS02 is the first suspect. On a virtual machine, also check that the virtual disk is attached and that the generation (1 or 2) still matches how the disk was partitioned.

### Common mistakes

- Starting repairs without knowing which stage failed. A BCD repair does nothing for a failed disk.
- Reinstalling Windows when a small repair would have worked, and losing the configuration with it.
- Changing several things at once, so that you cannot tell which one fixed the problem or caused a new one.
- Not storing the BitLocker recovery key anywhere except on the machine it protects.

### Key ideas

- The start is a chain: firmware, boot manager, Windows loader, kernel, Session Manager, services and sign-in.
- The last stage that worked tells you where to look.
- Boot errors before the logo point to firmware, disk, ESP or BCD; errors during the spinning dots point to drivers or the registry; problems after sign-in point to services and startup items.
- Secure Boot and BitLocker can stop a start, and a BitLocker recovery key must be kept elsewhere.

### Key terms

- **UEFI**: the firmware interface that starts a modern computer and finds the boot loader.
- **ESP**: the EFI System Partition, a small FAT32 partition that holds boot files.
- **Boot manager**: the program that reads the BCD and starts the chosen operating system.
- **Winload**: the Windows loader that loads the kernel and boot drivers.
- **Secure Boot**: a firmware feature that allows only trusted, signed boot software.
- **BitLocker recovery key**: the 48-digit key that unlocks an encrypted disk when its boot configuration changes.

## Lesson 2: Windows Recovery Environment

When HQ-FS02 will not start, you cannot use the tools inside the installed Windows, because they are what is broken. You need a second, separate copy of a small Windows that carries repair tools and does not depend on the damaged one. That is the **Windows Recovery Environment**, or **WinRE**. By the end of this lesson you should know where WinRE lives, the several ways to reach it, what each menu choice does, and how to avoid the classic trap of running a repair command against the wrong drive.

### What WinRE is and where it lives

WinRE is a minimal version of Windows built on Windows PE, the same small operating system that Windows Setup uses. It holds no user data and no applications. Its contents are packed into one image file called `winre.wim`, kept in a **recovery partition** on the system disk, usually just after the main Windows partition, or in a hidden folder on the Windows volume on some installations. Because the image sits on the same disk but is a separate system, WinRE can start even when the real Windows cannot, as long as the disk and the recovery partition are readable.

Two things make WinRE so useful. It runs entirely from memory, so it does not lock any file on the Windows volume, and you can repair, replace or delete files that the normal system would be holding open. And it carries the repair tools, `diskpart`, `bcdedit`, `bootrec`, `chkdsk`, `sfc` and `dism`, which you will use in the rest of this module.

### Three ways to get into WinRE

Windows starts WinRE for you when startup fails repeatedly. If Windows fails to start twice in a row, the next start goes to the recovery environment and shows a "Preparing Automatic Repair" screen, followed by a blue menu. This is the route you will take when a server is already broken.

If the server still runs, you can choose it. Hold the Shift key while selecting **Restart** from the sign-in screen or the Start menu, or run `shutdown /r /o /t 0`, which restarts into the advanced options menu. This is how you reach Safe Mode and the Startup Settings in lesson 4.

If the recovery partition is missing or damaged, you can start from outside. Boot from Windows Server installation media, a USB drive or an ISO attached to a virtual machine, choose your language and keyboard, and then select **Repair your computer** instead of installing. The environment you reach is essentially the same. On servers, keeping an ISO or USB ready is wise, because it works even when the disk has no recovery partition at all.

### The menu and what each choice does

The first screen, **Choose an option**, leads to **Troubleshoot**, and under it **Advanced options** holds the choices:

- **Startup Repair** runs the automatic checks covered in lesson 5.
- **Uninstall Updates** removes the latest quality update or feature update. It is the right choice when the failure began right after patching.
- **System Restore** returns system files and the registry to an earlier restore point, if restore points exist. Servers often have System Restore turned off, so rely on backups there.
- **System Image Recovery** restores a full system image backup.
- **Command Prompt** opens a console with the repair tools. It is the most flexible choice, and you will use it most.
- **UEFI Firmware Settings** restarts into the firmware menu to check the boot order or Secure Boot.
- **Startup Settings** offers one-time start options, including Safe Mode, covered in lesson 4.

In practice you will pick between three of these most often: Startup Repair to try the automatic fix, Uninstall Updates when patching is the suspect, and Command Prompt when you already know what to repair. The choices that change files, such as the command prompt, first ask you to sign in with an administrator account, or to enter the BitLocker recovery key if the system drive is encrypted. Have the key ready, as discussed in lesson 1.

### Drive letters are not what you expect

This is the most common way to make things worse. Windows assigns drive letters when it starts, and WinRE assigns its own. In the running system the Windows volume is `C:`. Inside WinRE, the letters are given out in whatever order it finds the volumes, so the same volume is often `D:`, and `C:` may be the small recovery partition or the system reserved partition.

Never assume. Before any repair command, find the Windows volume. Start `diskpart`, run `list volume`, and note which volume has the right size and label. Then confirm with `dir D:\Windows`: if you see the `System32` folder, you have the right volume. Every offline command that names a drive, such as `sfc`, `dism` and `bcdboot`, must use that letter.

### Checking and enabling WinRE on a running server

`reagentc` is the tool that manages WinRE on a running Windows system. It does not repair anything; it shows and changes how Windows finds the recovery image. `reagentc /info` shows whether WinRE is enabled, the location of `winre.wim` and the BCD entry that points to it. `reagentc /enable` turns it on and `reagentc /disable` turns it off. If the information shows "Windows RE status: Disabled" or an empty location, the automatic route into WinRE will not work, so fix that when the server is healthy, not when it is down.

### In practice

On a healthy server, check that recovery is available:

```cmd
reagentc /info
reagentc /enable
```

In the output, look for `Windows RE status: Enabled` and a `Windows RE location` that names a harddisk and partition. If it says `Disabled`, `/enable` re-registers the image.

On HQ-FS02, after reaching **Command Prompt** from the Advanced options menu, find the Windows drive before doing anything else:

```cmd
diskpart
list volume
exit
dir D:\Windows
```

`diskpart` is the disk partitioning tool; `list volume` shows each volume with its letter, label, file system and size; `exit` leaves `diskpart`. If `D:\Windows` shows the usual folders, use `D:` for the rest of the repair.

Other habits worth building:

- Keep a bootable ISO attached to the Hyper-V or VMware console, or a recovery USB for physical servers.
- Use **Uninstall Updates** when the failure follows patching, and rely on system state or image backups when System Restore is off.
- Write down each command you run in WinRE. You have no history to read afterwards.

### Common mistakes

- Running commands against the wrong drive letter because WinRE assigned different letters.
- Disabling WinRE to save disk space, and then having no recovery option on the server.
- Not having the BitLocker recovery key available when WinRE asks for it.
- Treating WinRE as a last resort when it is the first tool to try.

### Key ideas

- WinRE is a separate small Windows with repair tools, stored as `winre.wim` in a recovery partition.
- You reach it automatically after failed starts, with Shift and Restart, or from installation media.
- Drive letters inside WinRE can differ from the normal system, so identify the Windows volume with `diskpart` and `dir` first.
- `reagentc /info` shows whether WinRE is enabled; check it while the server is healthy.

### Key terms

- **WinRE**: the Windows Recovery Environment, used to repair a system that will not start.
- **winre.wim**: the image file that contains WinRE.
- **reagentc**: the command that configures and checks WinRE.
- **Recovery partition**: the disk partition that stores the WinRE image.
- **Installation media**: a USB drive or ISO that can start Setup or recovery tools.

## Lesson 3: The BCD store

HQ-FS02's boot error appeared right after maintenance, and the Windows files are all still on the disk. What changed is the small database that tells the boot manager where those files are. This is the **Boot Configuration Data** store, the **BCD**. By the end of this lesson you should be able to explain what it contains, read it with `bcdedit`, and choose between `bootrec` and `bcdboot` to repair it on a BIOS or UEFI system.

### What the BCD holds and where it is

Early versions of Windows kept a text file called `boot.ini` that listed the operating systems. Since Windows Vista, that list has been the BCD, a binary database in the same format as a registry hive. It is not meant to be edited as a file. On a UEFI system it is the file `\EFI\Microsoft\Boot\BCD` on the ESP; on a BIOS system it is `\Boot\BCD` in the system partition. Because it lives outside the Windows volume, deleting or damaging it leaves Windows itself untouched but unreachable.

The store contains **entries**. A **Windows Boot Manager** entry describes the boot manager itself: where its files are, the default operating system and the time-out for the menu. Each installed operating system has a **Windows Boot Loader** entry. The fields that matter in a boot loader entry are:

- **identifier**: a name for the entry, such as `{current}` for the running system or a long GUID.
- **device** and **osdevice**: the partition that holds the Windows files, which the loader reads from. These are the fields that go wrong when a disk is changed or partitions are altered.
- **path**: the location of the loader file, for example `\Windows\system32\winload.efi`.
- **systemroot**: the Windows folder, normally `\Windows`.
- Options such as `safeboot`, which you will use in lesson 4, and `recoveryenabled`.

If `device` points to a partition that no longer exists, the boot manager cannot find `winload.efi`, and Windows fails to start even though every file is present.

### How a BCD problem looks

A BCD fault stops the start at the boot manager, before the Windows logo. The typical screen is a plain one with the heading "Recovery" or "Windows failed to start", an explanation such as "The Boot Configuration Data file is missing required information" or "does not contain valid information for an operating system", and a status code, most often `0xc000000f` (a required file could not be found) or `0xc0000225`. Compare this with a failure after the logo, which usually involves a blue screen: the boot manager worked, and the problem is somewhere later in the chain from lesson 1.

### Reading and backing up the store with bcdedit

`bcdedit` is the command to view and change the store. Run on its own, it lists the boot manager entry and the boot loader entries. `bcdedit /enum all` shows everything, including entries that are hidden by default. Read the `device`, `osdevice` and `path` lines and check them against the real disk layout you found with `diskpart`.

Before you change anything, export a copy: `bcdedit /export C:\bcd-backup` writes the store to a file, and `bcdedit /import C:\bcd-backup` brings it back. Keep that habit, because a change to the BCD that goes wrong can leave you with a machine that cannot start and no record of what it used to say. In WinRE, if the system's BCD is damaged, `bcdedit` may complain that it cannot open the store. Name the store with `/store`, for example `bcdedit /store S:\EFI\Microsoft\Boot\BCD /enum all`, where `S:` is the ESP after you give it a letter.

### Repairing with bootrec

`bootrec` is a WinRE tool for repairing the boot structures on an MBR disk. Its switches are:

- `bootrec /scanos` searches all disks for Windows installations and lists those that are not in the BCD.
- `bootrec /rebuildbcd` does the same scan and then offers to add each installation found to the store. It asks for each one, and you answer `Y`.
- `bootrec /fixmbr` writes a standard master boot record to the disk without changing its partitions.
- `bootrec /fixboot` writes a new boot sector to the system partition.

Each switch changes something different, so use only the ones the symptom calls for. If the message says the BCD is missing but the disk boots otherwise, `/rebuildbcd` is the relevant step; `/fixmbr` and `/fixboot` matter only if the boot code itself is damaged, for instance after another operating system or a disk tool overwrote it. A common sequence on an old BIOS machine is `/fixmbr`, `/fixboot`, `/scanos`, then `/rebuildbcd`. On a UEFI system, `bootrec /fixboot` often fails with "Access is denied", because the ESP is not mounted as an ordinary volume in WinRE. Rather than fight that error, use `bcdboot` instead.

### Repairing with bcdboot

`bcdboot` builds a working set of boot files from a Windows folder. Given the path of an existing Windows installation, it copies fresh boot files to the system partition and creates a new BCD pointing at that installation. Because it starts from the Windows files themselves, it is the cleanest repair when the ESP is damaged, wiped by a partitioning tool or the BCD is missing.

Using it on UEFI takes one extra step: the ESP has no drive letter in WinRE, so you assign one. In `diskpart`, run `list disk`, `select disk 0`, `list partition`, select the partition whose type is System (FAT32, usually a few hundred megabytes; Microsoft's minimum for new deployments is 200 MB), then `assign letter=S`. Then run `bcdboot D:\Windows /s S: /f UEFI`. The first argument is the Windows folder you found in lesson 2, `/s` names the target system partition and `/f UEFI` selects UEFI-style boot files. Restart, and the boot manager should find its entry.

### In practice

For HQ-FS02, a working order of steps from the WinRE command prompt is:

```cmd
diskpart
list disk
select disk 0
list volume
select volume 2
assign letter=S
exit
dir D:\Windows
bcdedit /store S:\EFI\Microsoft\Boot\BCD /enum all
bcdedit /export D:\bcd-backup
bcdboot D:\Windows /s S: /f UEFI
```

Here volume 2 stands for the FAT32 System volume on this example; in your own case, pick the one `list volume` shows with the Info column labelled System. Read the `bcdedit /enum all` output first: if its `osdevice` names a partition that is not the one holding `D:\Windows`, you have found the cause of the error. The last line rewrites the files and the BCD. Afterwards run `bcdedit /store S:\EFI\Microsoft\Boot\BCD /enum` again and check that the entry now points to the right partition.

On a BIOS machine with an MBR disk, the older sequence applies:

```cmd
bootrec /fixmbr
bootrec /fixboot
bootrec /scanos
bootrec /rebuildbcd
```

### Common mistakes

- Editing the BCD without exporting a backup first.
- Running BIOS-style `bootrec` steps on a UEFI system and getting "Access is denied".
- Forgetting to give the ESP a drive letter before running `bcdboot`.
- Pointing `bcdboot` at the wrong Windows folder because the drive letters in WinRE differ.
- Rebuilding a dual-boot machine and losing the second entry.

### Key ideas

- The BCD is a database on the boot partition that lists the operating systems and where they are; a damaged BCD stops the start at the boot manager while Windows stays intact.
- `bcdedit` shows and edits entries, and `bcdedit /export` makes a backup.
- On BIOS and MBR disks, `bootrec` repairs the boot record and rebuilds the BCD.
- On UEFI systems, mount the ESP and run `bcdboot D:\Windows /s S: /f UEFI` to rebuild the boot files and the BCD.

### Key terms

- **BCD**: the Boot Configuration Data store that lists boot entries.
- **bcdedit**: the tool that views and edits the BCD.
- **bootrec**: the tool that repairs the boot record and BCD.
- **bcdboot**: the tool that copies boot files and creates a BCD from a Windows folder.
- **osdevice**: the BCD setting that names the partition holding Windows.

## Lesson 4: Safe Mode

Suppose the boot-time repair on HQ-FS02 worked far enough that Windows now shows the logo, and then it restarts or shows a blue screen after the spinning dots. The boot chain is fine, so the cause is likely something Windows loads late: a driver, a service or a startup program. **Safe Mode** is the tool for exactly this case. It starts Windows with only the files and drivers it cannot do without, so you can reach the desktop, or a prompt, and remove whatever stops the normal start. By the end of this lesson you should be able to explain what Safe Mode loads, use it to narrow down a cause, enter and leave it correctly, and know why a domain controller uses a different mode.

### What Safe Mode loads, and what it leaves out

In a normal start the kernel loads every driver and service marked to start automatically, including drivers from other manufacturers, and then runs the startup programs of whoever signs in. In Safe Mode, Windows loads only a small, fixed set of drivers and services. It uses a basic display driver, which is why the screen looks coarse and the resolution is low, and it skips most third-party drivers, most services and the startup programs. It also does not start the network unless you ask for it.

There are three variants:

- **Safe Mode** (minimal): the smallest set, with the normal desktop.
- **Safe Mode with Networking**: adds the network drivers and services, so you can reach a file share or download a driver.
- **Safe Mode with Command Prompt**: starts a command prompt window instead of the desktop, which is useful on a server when the graphical shell itself is the problem.

### Safe Mode as a test

The main value of Safe Mode is not the mode itself but the question it answers. Start the machine in Safe Mode and watch.

If the problem disappears, for example the blue screen no longer appears, then the cause is something Safe Mode does not load: a third-party driver, a service or a startup program. You have narrowed the search from all of Windows to a short list of things that are not essential.

If the problem remains, the cause is in the part Safe Mode does load: the core of Windows, the hardware or the disk. Look at disk errors, memory, firmware or damaged system files, with the tools in lesson 5.

Safe Mode does not fix anything on its own. It gives you a quiet system in which to look for the cause and make a change.

### Ways into Safe Mode

How you get in depends on whether Windows starts.

If Windows will not start normally, go through WinRE (lesson 2): **Troubleshoot**, **Advanced options**, **Startup Settings**, **Restart**. After the restart a numbered list appears. Press `4` (or `F4`) for Safe Mode, `5` for Safe Mode with Networking or `6` for Safe Mode with Command Prompt. The same menu offers one-time options for a single start: `7` disables driver signature enforcement, `8` disables early launch anti-malware protection and `9` disables automatic restart after a failure, which stops a blue screen from flashing past before you can read the stop code. These options apply to that one start only.

If Windows runs and you want to start in Safe Mode, either use `msconfig` (the **Boot** tab, tick **Safe boot**) or set the option in the BCD with `bcdedit`. Both of these make the setting permanent: the machine goes on starting in Safe Mode until you remove it. That is the most common surprise with Safe Mode. After fixing the problem, undo the setting, or the server will start in Safe Mode every time.

### Fixing things from Safe Mode

Once you are in, treat it as a normal but restricted administration session. Use **Event Viewer** to read the errors that were logged during the failed starts; look at the System log around the time of the failure for the name of the driver or service. Use **Device Manager** to roll back a driver to its previous version, or to uninstall it. Use **Programs and Features**, or **Settings** then **Apps**, to remove software installed just before the failure. If a service crashes at startup, change its start type so it cannot start, using `sc.exe config <name> start= disabled` (note the space after `start=`, which the command requires), and note its previous start type so you can restore it later.

### Safe Mode on a domain controller

A **domain controller** is a server that runs Active Directory and holds the database of domain accounts. When it starts in plain Safe Mode, the Active Directory service does not run, so the domain database is not available, and ordinary domain accounts cannot sign in. For repairs involving the directory itself, Windows provides a special mode, **Directory Services Restore Mode (DSRM)**. You sign in with the **DSRM password**, a local administrator password that was set when the server was promoted, and the Active Directory database stays offline so you can repair or restore it. A DC repair therefore needs the DSRM password to be known and stored securely. You enter it with `bcdedit /set safeboot dsrepair` on the running system.

### In practice

On HQ-FS02, once Windows can start, set Safe Mode for the next start, then clear it afterwards. First tell the BCD to boot into minimal Safe Mode:

```cmd
bcdedit /set {current} safeboot minimal
shutdown /r /t 0
```

`{current}` names the entry for the running system, and `safeboot minimal` is the option that Windows reads at boot. After the restart, uninstall or roll back the faulty driver, and then remove the setting:

```cmd
bcdedit /deletevalue {current} safeboot
shutdown /r /t 0
```

For Safe Mode with Networking, use `safeboot network`. For Safe Mode with Command Prompt, set `safeboot minimal` and then `bcdedit /set {current} safebootalternateshell yes`.

When you are working offline from WinRE, name the store as in lesson 3, `bcdedit /store S:\EFI\Microsoft\Boot\BCD /set {default} safeboot minimal`, using the identifier shown by `bcdedit /store ... /enum` for the right entry.

Two situations come up often. A blue screen began after a driver install: go to Safe Mode, uninstall or roll back the driver, then restart normally. A service crashes or hangs at boot: in Safe Mode, disable it, restart, and examine its logs while the server is otherwise working.

### Common mistakes

- Leaving the machine set to start in Safe Mode, then wondering why the display is poor and the network is missing.
- Deciding the problem is fixed because the server works in Safe Mode. Safe Mode only narrows the cause.
- Disabling a service without writing down its name and previous start type.
- Using Safe Mode on a domain controller when DSRM is needed, or not having the DSRM password.

### Key ideas

- Safe Mode starts Windows with a minimal set of drivers and services, so a problem that vanishes there comes from something non-essential.
- It has three forms: minimal, with networking and with command prompt.
- Reach it from Startup Settings in WinRE, from `msconfig` or with `bcdedit /set {current} safeboot minimal`; the last two stay on until you remove them with `bcdedit /deletevalue {current} safeboot`.
- A domain controller uses DSRM for directory repairs, which needs the DSRM password.

### Key terms

- **Safe Mode**: a minimal start of Windows that loads only essential drivers and services.
- **Safe Mode with Networking**: Safe Mode plus network drivers.
- **DSRM**: Directory Services Restore Mode, used to repair a domain controller.
- **Startup Settings**: the WinRE menu that offers one-time boot options.
- **safeboot**: the BCD option that makes Windows start in Safe Mode.

## Lesson 5: Startup Repair

You now have the pieces: the stages of the boot, the recovery environment, the BCD and Safe Mode. **Startup Repair** is the tool that tries them for you. It is an automatic repair routine inside WinRE, and on HQ-FS02 it is the sensible first thing to run. By the end of this lesson you should know what it checks, how to read the log it writes, why it so often says it could not repair the PC, and what to do by hand when it fails.

### What Startup Repair does

Startup Repair runs a series of diagnostic tests against the offline Windows installation and applies the fixes it knows. It looks at the things that most often stop a start: missing or damaged boot files, a damaged or missing BCD, disk errors in the system volume, a damaged registry hive, a driver that is incompatible with the system and a recent update that left the system in a half-installed state. For each test it records whether the check passed and, when a check fails, tries a repair, such as rebuilding the BCD. When it finishes it restarts the computer and tells you whether the start now works.

You reach it in two ways. Windows launches it automatically after a couple of failed starts, which you see as "Preparing Automatic Repair" and then "Diagnosing your PC". Or you choose it yourself in WinRE under **Troubleshoot**, **Advanced options**, **Startup Repair**, after selecting an account and typing its password. The tool needs an administrator account to proceed.

### Why it fails, and what it cannot fix

On a server with a real fault, Startup Repair often ends with "Startup Repair couldn't repair your PC". That does not mean the tool is useless. It is designed to deal with a short list of common faults, and it stops when the cause is outside that list. It cannot repair failing hardware, a missing or disconnected boot disk, a Windows volume so damaged that its file system cannot be read, or a disk that BitLocker has locked. It also often does not solve a faulty driver that loads after the logo, because that is a software problem it cannot always identify.

Running it a second or third time rarely helps, because it will repeat the same tests and reach the same result. Instead of repeating it, read what it found.

### Reading the log

Startup Repair writes a report, `SrtTrail.txt`, to `Windows\System32\Logfiles\Srt\` on the Windows volume. In WinRE the volume may have another letter, so the path is for example `D:\Windows\System32\Logfiles\Srt\SrtTrail.txt`. When the failure screen appears, it also offers a link to this log. Open it from the command prompt with `type`, or with `notepad`.

The file lists each test, for example "Check for updates", "Disk metadata test" or "Boot status test", with a result such as "Test Result: Completed successfully, error code = 0x0". At the end it states a root cause, such as "Bad Registry Config" or "Boot critical file D:\Windows\System32\drivers\xyz.sys is corrupt", with an error code. That final line is the most valuable clue you have. Searching for the file name or the code tells you whether the cause is a file, a driver, the registry or the disk, and with that you pick the manual repair.

### The manual order of attack

When Startup Repair fails, work through the checks from the cheapest and safest to the most invasive. Do not run them all blindly: each step answers a different question, and the answer decides what to try next. The tools below are listed in the order that wastes the least time and risks the least damage, so a result from an early step often saves you the later ones. Keep notes as you go, because several of these commands change the disk and you want to know exactly which one you ran last.

1. **Check the disk.** `chkdsk D: /f` checks the file system on the Windows volume and fixes errors. It tells you whether the file system itself is the problem. If the disk shows signs of physical failure, such as many bad sectors or very slow reads, stop and copy the data first. `chkdsk /r` reads every sector and puts extra strain on a dying disk.
2. **Check system files.** `sfc /scannow /offbootdir=D:\ /offwindir=D:\Windows` runs the System File Checker against an offline installation. The two options tell it where the boot volume and the Windows folder are, since it cannot assume `C:` in WinRE.
3. **Repair the component store.** `dism /image:D:\ /cleanup-image /restorehealth` repairs the Windows component store, the collection of system files that `sfc` uses as its source. Offline, it may need a source with good files, for example `/source:wim:E:\sources\install.wim:1` from installation media.
4. **Rebuild the boot files and BCD** as in lesson 3.
5. **Uninstall the recent update or driver**, using **Uninstall Updates** in WinRE, or Safe Mode as in lesson 4, if the failure began after a change.

### When the registry is the problem

A message such as `\Windows\System32\config\SYSTEM is missing or corrupt` means a registry hive, the file that holds the configuration data Windows needs very early, cannot be read. In older versions, Windows kept a periodic copy in `\Windows\System32\config\RegBack`. Current versions do not fill that folder by default, so you cannot rely on it. Check whether it has files; if it does, they may be usable, but the safer sources are a **System Restore** point, a **system image** or a system state backup. This is a case where a good backup saves hours.

### Knowing when to stop

There is a point where repairing is the wrong choice. For a server with a tested backup and its roles documented, restoring from the backup, or building a replacement and restoring the data and roles, is often faster and more certain than hours of repair. Set yourself a time limit when the incident begins, for example 60 minutes for HQ-FS02, and if you have not found the cause by then, switch to restoring while someone keeps investigating the failed disk. Whatever route you take, record the cause and the steps afterwards; the next person who sees this error should not start from nothing.

### In practice

Here is a pass through HQ-FS02 from the WinRE command prompt, assuming lesson 2 showed that Windows is on `D:`:

```cmd
diskpart
list volume
exit
chkdsk D: /f
sfc /scannow /offbootdir=D:\ /offwindir=D:\Windows
dism /image:D:\ /cleanup-image /restorehealth
type D:\Windows\System32\Logfiles\Srt\SrtTrail.txt
```

`chkdsk` and `sfc` report whether they found and fixed problems; `dism` ends with "The restore operation completed successfully" when it can repair the store. Then read the trail file's root cause. If it names a corrupt driver file, that file is the reason for the blue screen, and replacing or removing it is the fix.

For the project in this module, write your findings as a short incident note: the symptom (a boot error after maintenance), the stage that failed (boot manager and BCD), what you tried and in what order, which step fixed it, and the cause. Keep it factual, so that it is useful to someone who was not there.

### Common mistakes

- Running Startup Repair again and again after it has failed with the same result.
- Not reading `SrtTrail.txt`, which usually names the cause.
- Running `chkdsk /r` on a failing disk, which stresses it further, instead of copying the data first.
- Repairing for hours when a tested backup is available.
- Fixing the problem and not recording what caused it.

### Key ideas

- Startup Repair is an automatic set of boot checks in WinRE; it solves common faults and fails when the cause is outside its list.
- Its log, `SrtTrail.txt`, states which tests ran and a root cause, so read it before anything else.
- After a failure, work by hand from cheap to invasive: `chkdsk`, `sfc`, `dism`, BCD rebuild, then removing the recent update or driver.
- A good backup and a time limit decide when to stop repairing and restore.

### Key terms

- **Startup Repair**: the automatic repair tool in WinRE.
- **SrtTrail.txt**: the log file that records Startup Repair's checks and results.
- **chkdsk**: a tool that checks and repairs file system errors.
- **Offline repair**: running repair tools against a Windows installation that is not currently running.
- **System image**: a full backup of the system volumes that can restore a machine.
