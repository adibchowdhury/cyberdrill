# Module 3: Windows Installation

Sooner or later every administrator has to put Windows on a machine: a new PC out of its box, a server in a rack, or a laptop that has been wiped after a malware infection. This module follows one job from start to finish. A new PC for Lena in Accounting has arrived with a blank drive, and you must install Windows 11 Pro, partition the disk correctly, finish setup, and give the PC its proper name, ACC-PC07. You will learn how to make the installation media, what the installer does to the disk, when to wipe a machine and when to upgrade it in place, what happens on the first start, and how to automate the whole job for many machines.

## Lesson 1: Create installation media from an ISO

A computer with an empty drive has no operating system to start, so the installer has to come from somewhere else. This lesson explains what you download, how to turn it into something a computer can start from, and how to be sure it is genuine. By the end you should be able to prepare a bootable USB drive for a new PC and attach the same file to a virtual machine.

### What an ISO is

Microsoft distributes Windows as an **ISO file**: a single file that is an exact copy of the contents of an installation DVD. The name comes from the standard format used on optical discs. Inside it are the setup program, the boot files and a very large file called `install.wim`, which holds the Windows image itself, one image per edition. Modern PCs have no DVD drive, but the format lives on because it is a convenient way to move a whole disc around as one download.

An ISO can be used in two ways. On a virtual machine you simply attach the file to the virtual DVD drive, and the virtual machine starts from it as if you had inserted a disc. On a physical PC you need to write the contents onto a USB drive in a way that makes the drive **bootable**, meaning the computer's firmware can start a program from it. You learned in the hardware module that the firmware looks for a boot program on the devices in its boot order. A USB drive made correctly gives it one.

### Getting the right file

Always download Windows from Microsoft, or from your organisation's volume licensing portal. Windows 11 ISOs are on Microsoft's Windows 11 download page. Windows Server ISOs come from the Microsoft Evaluation Center, the Visual Studio subscriber portal, or the Microsoft 365 admin centre or Volume Licensing Service Center if the organisation has licences. An ISO from a file-sharing site may contain anything, including software that is installed before Windows itself can protect the machine, and you cannot tell by looking at it.

Pick the newest build available. An ISO is a snapshot. A build from a year ago installs fine, but then spends an hour downloading a year of updates, and sometimes needs several restarts to catch up. A recent ISO is quicker and has fewer problems.

### Checking that the download is intact

A file of several gigabytes can be damaged in transit, and a tampered file looks the same as a good one. To check, you compute a **hash**: a fixed-length fingerprint calculated from every byte of the file. Change one byte and the fingerprint changes completely. If Microsoft publishes the expected SHA-256 hash for the file, you compare it with your own.

In PowerShell, `Get-FileHash` does the calculation. SHA256 is its default algorithm, and you pass the path of the file:

```powershell
Get-FileHash .\Win11_English_x64.iso -Algorithm SHA256
```

The output is a table with the algorithm, a long hexadecimal string and the path. Compare the string with the published one. If they differ, even in one character, download the file again. Matching proves the file was not damaged or changed after the hash was calculated, so it is only as trustworthy as the place you got the hash from. It must come from Microsoft's page, not from the same site that supplied the ISO.

### Making a bootable USB drive

The simplest way to prepare Windows 11 media is the **Media Creation Tool**, a small program from Microsoft. You run it on any working Windows PC, choose to create installation media for another PC, pick the language and edition, and choose the USB flash drive option. It downloads the files and writes the drive for you. You need a drive of at least 8 GB, and it will be erased, so check that nothing on it is needed.

Servers and custom images need a different route, because the tool is built for Windows 11. Tools such as Rufus write an ISO to a USB drive, and you can also do it by hand. For the manual way, the drive is prepared with `diskpart`, a text-mode disk tool. The steps are: list the disks and select the USB drive, wipe it, create one partition, format it, and copy the ISO's contents onto it. `diskpart` does exactly what you say, so choosing the wrong disk number erases the wrong disk. Check the size shown in `list disk` against the size of your USB drive before you type `clean`:

```powershell
diskpart
list disk
select disk 1
clean
create partition primary
format fs=fat32 quick
assign
exit
```

Then mount the ISO in Windows (right-click it and choose Mount, or use `Mount-DiskImage -ImagePath .\file.iso`) and copy everything from the new virtual drive to the USB drive.

### Why FAT32 causes trouble

UEFI firmware is only required to read the **FAT32** file system, so a USB drive that must boot on any UEFI machine is normally formatted as FAT32. FAT32 cannot hold a single file larger than 4 GB, and on many Windows ISOs `install.wim` is bigger than that. There are two common answers. One is to split the image into several smaller `.swm` files, which Setup knows how to read. The `dism` tool does this with its `/Split-Image` option. The other is to use a tool that adds a small boot partition and keeps the files on an NTFS partition. This is why simply copying files by hand sometimes fails with a "file is too large" error while the Media Creation Tool never does: it has already handled the problem.

### In practice

- You have an ISO and a spare 16 GB drive for Lena's new PC. Run the Media Creation Tool, choose USB, and label the finished drive with the Windows version and the date, such as "Win11 Pro 2026-12". A drive with no label is a drive nobody trusts.
- Before writing it, run `Get-FileHash` on the ISO and compare the result with Microsoft's published value.
- To build a test machine you do not need a USB drive. In your virtualisation software, open the settings of the virtual machine and attach the ISO to its DVD drive, then start the machine.
- To boot the new PC from the drive, press the boot menu key at power-on (often F12, F9 or Esc, depending on the maker) and pick the USB drive. If it does not appear, check the boot order in the firmware settings.

### Common mistakes

- Dragging the ISO file onto a USB drive and expecting it to boot. The file is a disc image, not the disc's contents. The drive must be written as bootable media.
- Formatting the wrong disk with `diskpart`. Always read the size column in `list disk`.
- Keeping an old USB drive for years. The build on it ages, and every new machine then spends time on updates.
- Downloading an ISO from an unofficial site because it was easier to find.

### Key ideas

- Windows is distributed as an ISO, a single disc image holding the setup files and the Windows image.
- A physical PC needs the ISO written to a bootable USB drive; a virtual machine can attach the ISO directly.
- Download from Microsoft or the licensing portal, and verify the file's SHA-256 hash with `Get-FileHash`.
- The Media Creation Tool prepares Windows 11 drives; `diskpart` or a tool such as Rufus handles other cases.
- FAT32 boots on every UEFI machine but cannot hold files over 4 GB, so a large `install.wim` must be split or kept on another layout.

### Key terms

- **ISO**: a single file that is a copy of a disc, used to distribute installers.
- **Bootable media**: a drive the firmware can start a program from.
- **Hash**: a fingerprint calculated from a file, used to detect damage or tampering.
- **install.wim**: the file inside the ISO that holds the Windows image to be installed.
- **FAT32**: a simple file system that every UEFI firmware can read, limited to 4 GB per file.

## Lesson 2: Partition styles and installation partitions

When the installer asks "Where do you want to install Windows?", it shows a list of disks and partitions, and one wrong click can erase a machine's data. This lesson explains what a partition is, the two ways a disk can be described, and the particular partitions Windows creates, so that you can read that screen with confidence and fix the errors it sometimes shows.

### Why disks are divided into partitions

A new drive is just a long run of numbered storage space. An operating system cannot use it until the space is divided into regions, called **partitions**, and each region is given a **file system**, which is the structure that records which files live where. The disk also needs a small table at the start that records where each partition begins and ends. The format of that table is the disk's **partition style**.

Think of a filing room. The partition table is the floor plan on the door, the partitions are the rooms, and the file system is the labelling inside each room. Without the plan, nothing can find anything.

### The two partition styles

There are two styles, and the firmware mode you saw in Module 2 decides which one a Windows machine uses.

**MBR** (Master Boot Record) is the older style, from the days of legacy BIOS. It stores a table of only four partition entries (more partitions need a nested structure called an extended partition), and with the usual 512-byte sectors it cannot address more than 2 TB of a disk. A larger disk can still be used, but anything past 2 TB is wasted.

**GPT** (GUID Partition Table) is the modern style, used with UEFI. It supports disks far larger than any available today, and many more partitions, 128 in Windows. It also keeps a second copy of its table at the end of the disk and checks it with a checksum, so damage to the first copy can be detected and repaired.

| | MBR | GPT |
| --- | --- | --- |
| Firmware | Legacy BIOS | UEFI |
| Largest usable disk | 2 TB | Far beyond today's disks |
| Partitions | 4 table entries | 128 in Windows |
| Backup of the table | No | Yes, at the end of the disk |

The rule that matters is this: Windows boots from GPT only when the machine started in UEFI mode, and from MBR only when it started in legacy BIOS mode. Windows 11 requires UEFI, so a Windows 11 install is always on a GPT disk.

### The partitions Windows creates

When you point Setup at unallocated space on a UEFI machine, it builds the layout by itself. Follow the diagram and notice that each partition has one job.

{{visual:install-partitions}}

The **EFI System Partition (ESP)** is a small FAT32 partition that holds the boot loader. Microsoft's guidance sets a minimum of 200 MB on drives with 512-byte sectors and 300 MB on drives with 4K sectors, and the size Setup picks differs between versions. This is the partition the UEFI firmware reads to find Windows. The **Microsoft Reserved Partition (MSR)** is 16 MB and holds nothing you will ever see. Windows keeps it free for internal use, and it does not appear in File Explorer or in Disk Management. The **Windows partition**, which becomes drive C:, holds the operating system, apps and user files. The **recovery partition** holds the Windows Recovery Environment, the repair tools you reach when a PC fails to start. Its place on the disk varies between versions: on current builds it sits after the Windows partition, which lets Windows enlarge it later when a feature update needs more room.

You may see fewer partitions on a virtual machine or a machine installed by a particular tool, and the sizes differ between versions. What matters is the roles. Take away the ESP and the machine cannot start. Take away recovery and you lose the repair tools.

### Reading the disk before you touch it

PowerShell shows what Windows sees. `Get-Disk` lists the disks and their style, and `Get-Partition` lists the partitions:

```powershell
Get-Disk | Select-Object Number, PartitionStyle, Size
Get-Partition -DiskNumber 0 | Select-Object PartitionNumber, Type, Size
```

On a healthy Windows 11 machine, the first command reports `GPT` for the system disk, and the second lists types such as `System` (the ESP), `Reserved` (the MSR), `Basic` (the Windows partition) and `Recovery`. A disk with `RAW` as its style is new and has not been initialised. Disk Management (`diskmgmt.msc`) shows the same disks graphically, and the pop-up when you right-click a disk lets you see its style under Properties > Volumes.

### When Setup refuses a disk

On the disk selection screen Setup sometimes says that Windows cannot be installed to a disk because of its partition style. The message names the style that does not match the firmware mode: GPT while the machine started in legacy mode, or MBR while it started in UEFI mode. The fix depends on whether the disk holds anything you need.

If the disk is empty, or you intend to wipe it, the simplest fix is to boot the installer in the right mode. If you are certain the machine should be UEFI, open the boot menu and choose the entry for the USB drive that is marked UEFI. If the data does not matter, you can also delete all partitions in Setup, and Setup recreates the correct kind. If the disk holds data and has to stay, Windows includes a tool called `mbr2gpt` that converts a disk from MBR to GPT without erasing it, and you run it before changing the firmware to UEFI:

```powershell
mbr2gpt /validate /allowFullOS
mbr2gpt /convert /allowFullOS
```

The first command only checks whether the conversion is possible. Run it first, and run the second only if it passes. After converting, switch the firmware to UEFI, or Windows will not start.

### In practice

- On the new PC for Lena, the drive is blank. Boot the USB drive in UEFI mode, choose Custom install, select the unallocated space and click Next. Setup creates the four partitions for you.
- On a used disk, delete every partition shown (after confirming that its data is not needed) until one block of unallocated space remains, and install there. Then the layout is a clean one.
- After installing, confirm the result with `Get-Disk` and `Get-Partition` and check for the `GPT` style and four partitions.
- To find which firmware mode a machine is in, run `msinfo32` and read the BIOS Mode line.

### Common mistakes

- Deleting the small EFI or recovery partitions to "free up space". The few hundred megabytes gained are not worth a machine that cannot start or repair itself.
- Starting the installer in legacy mode by accident, which forces an MBR layout on a machine meant for Windows 11.
- Running `diskpart` `clean` on the wrong disk number.
- Converting a disk to GPT and forgetting to change the firmware mode, leaving the machine unbootable.

### Key ideas

- A disk is divided into partitions, and its partition style (MBR or GPT) is the table that records them.
- MBR belongs to legacy BIOS and is limited to 2 TB and four partition table entries; GPT belongs to UEFI and supports far more.
- A standard UEFI install creates an EFI System Partition, a Microsoft Reserved Partition, the Windows partition and a recovery partition.
- The firmware mode and the partition style must agree, or Setup refuses the disk.
- `Get-Disk` and `Get-Partition` show the layout; `mbr2gpt` converts without erasing data.

### Key terms

- **Partition**: a region of a disk set aside for one file system.
- **GPT**: GUID Partition Table, the modern partition style used with UEFI.
- **MBR**: Master Boot Record, the older partition style used with legacy BIOS.
- **ESP**: the EFI System Partition, a small FAT32 partition holding the boot loader.
- **MSR**: the Microsoft Reserved Partition, a hidden 16 MB partition kept for Windows.
- **Unallocated space**: disk space that belongs to no partition yet.

## Lesson 3: Clean install vs in-place upgrade

A machine already running Windows may need a newer version, or may be misbehaving so badly that the question is whether to repair or start again. There are two ways to put Windows on a machine that already has it, and choosing the wrong one costs either a day of reinstalling apps or a month of mysterious problems. This lesson explains how each works, what each keeps, and how to decide.

### The two approaches

A **clean install** removes the existing Windows and installs a new copy onto the disk. You boot from the installation media, and delete or format the partitions that held the old system. Nothing from the old system survives except what you saved elsewhere. Apps, settings and files are all gone, and you put back what you need.

An **in-place upgrade** runs Setup from inside the existing Windows, and it replaces the system files while keeping your data, installed apps and most settings. Behind the scenes Setup gathers the information it will need to restore, sets the old system aside, installs the new one, and then moves everything back. The user logs in and finds the same desktop, running the newer version.

Both end with a working Windows. They differ in what they carry forward, and carrying things forward is both the advantage and the danger.

### What each one is good for

The in-place upgrade is quick for the user, because they keep everything and may not need to reinstall a single app. It suits a healthy machine that simply needs the next version, such as Windows 10 to Windows 11 on a PC that meets the hardware requirements, or a feature update. It also suits a server whose installed roles and settings took hours to configure.

The clean install gives you a known state. Whatever was wrong with the old system, a corrupted file, leftover drivers, malware or years of experiments, is gone with it. It is the right choice for a machine being handed to a new person, for a machine with persistent faults, and for any machine you suspect of infection, since an upgrade could carry the infection into the new system. It also suits any case where you want every machine in a department to be the same, because they all start from the same image.

| | Clean install | In-place upgrade |
| --- | --- | --- |
| Keeps apps and data | No | Yes (if you choose) |
| Removes old problems | Yes | No |
| Time for the user | Long: apps and data to restore | Short |
| Risk | Data lost if not backed up | Failure part way; carries faults forward |
| Typical use | New owner, faulty or infected PC | Healthy PC moving to the next version |

### How to do an in-place upgrade

You start Setup from within the running Windows. Mount the ISO (double-click it in File Explorer) and run `setup.exe` from the virtual drive. Setup checks the machine, offers to download updates, and then asks what to keep. On Windows 11 the choices are to keep personal files and apps, to keep personal files only, or to keep nothing. Pick the first for a straight upgrade. Setup restarts the computer several times, and the screen may sit on one message for a long time. It is working, so do not turn the machine off.

After an upgrade, the old system is kept for a short period so the user can go back, in a folder called `Windows.old`. It takes many gigabytes, and Windows removes it by itself ten days after the upgrade, which is one reason to check free disk space before you begin.

### Checking readiness

Before either method, check three things. First, the hardware must meet the requirements of the new version. Windows 11 needs a compatible 64-bit processor, 4 GB of memory, 64 GB of storage, UEFI firmware that is Secure Boot capable, and TPM 2.0, the parts you met in Module 2. Microsoft's PC Health Check app reports whether a PC qualifies. Second, there must be enough free space on the system drive for Setup's working files. Third, the apps the user relies on must be known to work on the new version. For an upgrade, also confirm that the upgrade path is supported. Windows allows upgrades only between certain versions and editions, and Windows Server has its own list, which usually permits upgrading from a few releases back. Microsoft's documentation holds the current table, so look it up rather than relying on memory.

### Back up first, every time

Even a perfect upgrade can fail halfway, a power cut can interrupt it, and a clean install by definition destroys what was there. Before starting, copy the user's files to another place, such as a network share, OneDrive or an external drive, and confirm that you can open the copy. Note the installed apps and licence keys, too, because a clean install will need them again and an upgrade that goes wrong turns into one. "It keeps my files" is a statement about how Setup should behave, not a promise you want to rely on.

### In practice

- Lena's new PC is blank, so a clean install is the only option: boot the USB drive, choose Custom install, and install to the unallocated space.
- A colleague's laptop has been slow for months and the cause cannot be found. Back up the files and do a clean install. An upgrade would keep whatever is causing the slowness.
- A healthy PC in the office needs Windows 11. Run PC Health Check, free some disk space if needed, back up, then mount the ISO, run `setup.exe` and keep files and apps.

### Common mistakes

- Choosing an in-place upgrade for a machine with known corruption or malware, so that the fault travels to the new system.
- Skipping the backup because the upgrade "keeps files".
- Starting an upgrade without checking disk space, and watching Setup fail an hour in.
- Switching the machine off because the progress screen has not moved for ten minutes.

### Key ideas

- A clean install removes the old system and gives a known-good start; an in-place upgrade keeps apps, settings and data.
- Use an upgrade for a healthy machine moving to a newer version, and a clean install for a new owner, a faulty machine or a suspected infection.
- Check hardware requirements, free space, application compatibility and the supported upgrade path first.
- An upgrade leaves `Windows.old` so the user can go back for a limited time.
- Back up before either method.

### Key terms

- **Clean install**: installing Windows after removing the previous system.
- **In-place upgrade**: installing a newer version over the existing one while keeping data, apps and settings.
- **Upgrade path**: a supported route from an old version or edition to a new one.
- **Windows.old**: the folder where an upgrade keeps the previous system for a limited time.

## Lesson 4: Complete out-of-box setup

Installation copies Windows onto the disk, but the machine is not yet ready to hand over. The first start asks who the computer is for, where it is and how it connects. This lesson walks through that first-run process, called the Out-of-Box Experience, and the checks you make straight afterwards, so that every machine you deliver is named, up to date, activated and secure.

### What happens at the first start

After the installer copies files and restarts, Windows starts for the first time and runs the **Out-of-Box Experience**, or **OOBE**. It is a sequence of screens that finish the setup. Its job is to collect the settings that are specific to this machine and this person: the region, the keyboard layout, a network connection, the first account and the privacy choices.

The order and wording of the screens change between builds and editions, so treat the following as the usual shape of the process rather than a script. You pick the country or region, then the keyboard layout and, optionally, a second one. You connect to the network. On Windows 11 Pro you are asked whether the device is for personal use or for work or school. You sign in or create the first account. You then choose settings such as location and diagnostic data, and Windows prepares the desktop.

### Region and keyboard matter more than they look

The region sets the default time zone, date format and language settings. The keyboard layout decides which character each key produces. If you accept a US layout for a person who uses a UK keyboard, the symbol keys will print the wrong characters, and a password typed during setup that contains one will not match the password typed later. Choose both carefully, and confirm the choice against the user's physical keyboard. You can add or remove layouts later in Settings > Time & language, but a wrong layout at the moment you create the first password is the case that locks people out. A good habit is to type the new password once in a visible field if the screen offers that, or to choose a simple test phrase and check each character appears as expected. For Lena's PC the ticket asks for English (United States) and Central time.

### Accounts: personal, work and local

The first account created becomes an administrator, so the choice matters. Windows 11 normally wants a Microsoft account, which needs an internet connection. A business machine should not use a personal account of any kind, since the company then depends on something it does not control. Instead, a work machine is set up for a work or school account, which signs in against the organisation's directory, or it is joined to a domain. Both are covered in later modules on directory services; for now it is enough to know that a business PC normally belongs to the organisation's directory, not to a person's private account.

Ticket REQ-2003 asks for a local administrator account, one that exists only on this computer. Windows 11 Home insists on a Microsoft account, and the exact route to a local account on Pro has changed between builds, so look at the screens in front of you, and an answer file (the next lesson) is the dependable way to create one. Record the password in the organisation's password manager straight away. A local administrator password lost on the day of setup is a locked machine on the day it is needed.

On **Windows Server** the process is shorter. Setup asks you to set a password for the built-in Administrator account, then signs you in. **Server Manager** opens by itself, because that is the tool you use to configure a server. Note that the server installer also offers a choice of editions with and without "Desktop Experience". The version without it has no graphical desktop, which is called Server Core. The edition names and the difference between the two installation options were covered in Module 1.

### What to do straight after the first sign-in

A fresh install is not finished at the desktop. The machine is running, but it has a random name, it is missing months of updates, and nobody has confirmed that it is licensed. Doing the same short checklist on every machine is what makes your installs predictable, and it is far cheaper to do it now than after the user has started working. These are the steps, in the order that causes the fewest restarts.

1. **Rename the computer.** Windows invents a name such as DESKTOP-4F8K2LQ, which tells nobody who owns the machine. Organisations use a **naming standard**, such as department and number (ACC-PC07), so that a name in a list or an alert can be traced. Use Settings > System > About > Rename this PC, or PowerShell:

```powershell
Rename-Computer -NewName ACC-PC07 -Restart
```

The name can be at most 15 characters, because older networking features still use the NetBIOS name, and the restart is needed for it to apply. Choose the name from the standard before the machine joins any network or directory, because renaming later can break things that were registered under the old name.

2. **Run Windows Update** until it reports that the PC is up to date. Restarts are normal, and updates may reveal more updates.
3. **Check the edition and activation.** In Settings > System > Activation, Windows shows whether it is activated and by what. A PC bought with a licence usually activates itself when it connects. You can see the details from a command line with `slmgr /dli`.
4. **Confirm the basics**: the time zone, the network connection, and that disk encryption and the firewall are on if your organisation requires them.

### In practice

- On Lena's PC, finish OOBE with English (United States), create the local administrator, then rename it to ACC-PC07 and restart.
- Run `hostname` after the restart to confirm the name changed. `systeminfo` shows the OS name, version and install date, and is useful to attach to a ticket as proof of what you built.
- Store the administrator password in the vault and note the computer name beside it.
- On a server, set the Administrator password, wait for Server Manager, and set the name and time zone before anything else.

### Common mistakes

- Leaving the random default computer name, which makes inventory and troubleshooting harder for years.
- Setting up a company machine with a personal Microsoft account.
- Picking the wrong keyboard layout and then not being able to sign in.
- Handing over the PC before Windows Update has finished.
- Writing the administrator password in an email or leaving it on a sticky note.

### Key ideas

- OOBE is the first-run process that collects region, keyboard, network, account and privacy choices.
- The first account is an administrator, so create it deliberately: local or work accounts for business machines.
- On Windows Server, Setup asks for the Administrator password and opens Server Manager.
- After sign-in, rename the PC to the naming standard, update it, and check activation and the basic settings.
- Record the credentials you create in a password vault immediately.

### Key terms

- **OOBE**: the Out-of-Box Experience, Windows's first-run setup screens.
- **Local account**: an account that exists only on one computer.
- **Activation**: confirming that a copy of Windows is licensed.
- **Naming standard**: an agreed pattern for computer names.
- **Server Manager**: the Windows Server tool for configuring and monitoring the server.

## Lesson 5: Automate installs with an answer file

Installing one PC by hand is a pleasant half hour. Installing thirty is a day of repeated clicking, and each machine ends up slightly different because someone chose another option on the fifth screen. An answer file removes the clicking: it holds the answers to the questions Setup would ask, so that every machine is built the same way without anyone at the keyboard.

### What an answer file is

An **answer file** is an XML text file that Windows Setup reads and obeys. Every question Setup would ask can be given an answer in it: which disk to wipe, how to partition it, which edition to install, the language, the time zone, the computer name, the first account and even commands to run the first time somebody signs in. This is called an **unattended installation** because nobody needs to attend it.

The file is divided into **configuration passes**, which are the stages of installation. Three matter in everyday work. The `windowsPE` pass runs in the installer itself, before Windows is copied, and covers the disk layout, the edition and the product key. The `specialize` pass runs while Windows prepares itself on this particular computer, and sets things such as the computer name and time zone. The `oobeSystem` pass runs during the first-run screens, and creates accounts, skips screens and can run commands at the first logon. Inside each pass are **components**, such as `Microsoft-Windows-Setup` or `Microsoft-Windows-Shell-Setup`, each with its own settings.

### Making the file

Writing XML by hand is possible but easy to get wrong. Microsoft provides **Windows System Image Manager**, usually shortened to Windows SIM, which is part of the **Windows Assessment and Deployment Kit (ADK)**. You open the Windows image from the ISO, which Windows SIM reads to learn which settings exist, drag settings into passes, fill in values, and validate the file. It reports mistakes before you ever boot a machine. The result is a file with a name Setup recognises.

A small piece of the `windowsPE` pass shows the idea. It tells Setup to wipe disk 0 and create the layout:

```xml
<DiskConfiguration>
  <Disk wcm:action="add">
    <DiskID>0</DiskID>
    <WillWipeDisk>true</WillWipeDisk>
    <CreatePartitions>
      <CreatePartition wcm:action="add">
        <Order>1</Order><Type>EFI</Type><Size>200</Size>
      </CreatePartition>
      <CreatePartition wcm:action="add">
        <Order>2</Order><Type>MSR</Type><Size>16</Size>
      </CreatePartition>
      <CreatePartition wcm:action="add">
        <Order>3</Order><Type>Primary</Type><Extend>true</Extend>
      </CreatePartition>
    </CreatePartitions>
  </Disk>
</DiskConfiguration>
```

Read it as a sentence: on disk 0, erase everything, then create a 200 MB EFI partition (the smallest size Microsoft's guidance allows), a 16 MB reserved partition, and a Windows partition using all the rest. This sample does not create a recovery partition. Microsoft's documentation shows how to add one, and a file that defines its own layout has to include everything you want.

### Where Setup finds the file

If the file is called `autounattend.xml` and is placed in the root folder of the installation USB drive, Setup finds it by itself when it starts and uses it. No other action is needed. This is why the answer file is usually part of the media: prepare the drive once, and every PC it starts runs the same installation. Setup looks for the file on removable drives it can see, so the drive must still be plugged in when Setup starts. Remember too that the file runs without asking, which is the point and also the risk described below. You can also point Setup at a file explicitly with `setup.exe /unattend:<path>` when running it from Windows.

### Keeping the file safe

An answer file often holds an administrator password and a product key, which is why it needs more care than an ordinary configuration file. Windows SIM can store the password encoded, but encoding is not encryption. Anyone who finds the file can recover the password in moments. Treat the whole file as sensitive. Keep the master copy somewhere with restricted access, do not leave the USB drive in a drawer, and set the account so the password must be changed at first sign-in, or replace it with a longer-term credential by a script afterwards.

The other danger is the disk setting. A file that says to wipe disk 0 will do so on every machine it is used on, without asking. On a machine with two drives, disk 0 may be the data drive. Always test a new answer file on a virtual machine first, then on a spare physical machine whose disks hold nothing important.

### Beyond one USB drive

An answer file is the first step in a ladder. Larger organisations keep a customised Windows image and deploy it over the network with tools such as Microsoft Deployment Toolkit or Configuration Manager, which you will meet later in the path, and cloud-based provisioning in Module 75 lets a new PC configure itself from the cloud the first time it connects. They all rest on the same idea: describe the machine you want once, then let software build it. The skills from this lesson carry over directly, because those tools still use answer files or very similar settings underneath. Learning to read and write one by hand is how you understand what the larger tools are doing for you, and how you find the fault when a build goes wrong.

### In practice

- For the Accounting department, an answer file wipes disk 0, installs Windows 11 Pro, sets English (United States) and Central Standard Time, creates the local administrator, and runs a script at first logon that renames the computer to its serial-number-based name.
- You put `autounattend.xml` on the USB drive's root, boot a test virtual machine from the ISO and drive together, and check that it reaches the desktop with nobody touching the keys.
- You validate in Windows SIM and read every warning, then check the installed machine with `systeminfo` and `Get-Disk`.
- If Setup ignores the file, check the name (exactly `autounattend.xml`), the location (the root, not a folder) and that the file validates.

### Common mistakes

- Leaving a plain administrator password in a file on a shared USB drive.
- Hard-coding disk 0 on machines with several drives, and installing over a data disk.
- Not testing, and finding the mistake on the first real machine.
- Putting the file in a subfolder, where Setup does not look for it.

### Key ideas

- An answer file is XML that answers Setup's questions so installs run without a person.
- It is divided into passes: `windowsPE` for disks and edition, `specialize` for the machine's identity, `oobeSystem` for accounts and first-run screens.
- Windows SIM, from the ADK, builds and validates it.
- Named `autounattend.xml` in the root of the installation USB drive, it is used automatically.
- Treat the file as sensitive and test every disk setting in a virtual machine first.

### Key terms

- **Answer file**: an XML file that supplies the answers to Windows Setup's questions.
- **Unattended installation**: an installation that runs without anyone answering prompts.
- **Configuration pass**: a stage of installation in which a group of answer-file settings is applied.
- **Windows SIM**: Windows System Image Manager, the tool that creates and validates answer files.
- **ADK**: the Windows Assessment and Deployment Kit, which includes Windows SIM.
