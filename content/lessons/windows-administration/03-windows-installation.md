# Module 3: Windows Installation

## Lesson 1: Create installation media from an ISO

Windows is distributed as an **ISO**, a single file containing the installation files. To install on a physical machine, you write it to a bootable USB drive. On virtual machines, you attach the ISO directly.

### Key ideas
- Get Windows media from Microsoft's official download pages or your organization's volume licensing portal. Never use unofficial ISOs: you cannot verify what is in them.
- The **Media Creation Tool** builds a bootable USB for Windows 11 automatically. For server editions or custom ISOs, admins often use a USB-writing tool or build the drive by hand.
- A USB drive of at least 8 GB is needed, and creating media erases it.
- UEFI boots from FAT32 drives. Some ISOs contain an install.wim file larger than FAT32's 4 GB file limit, which tools handle by splitting the file or using a different layout.

### In practice
- Verify a downloaded ISO's integrity against the published hash: `Get-FileHash .\Win11.iso -Algorithm SHA256`.
- For a virtual machine, attach the ISO to the VM's virtual DVD drive instead of making a USB drive.
- Label your USB drives with the version and date so nobody installs an outdated build.

### Common mistakes
- Copying the ISO file onto a USB drive and expecting it to boot. It must be written as bootable media.
- Using old media, then spending hours installing updates that a newer ISO already includes.

### Key terms
- **ISO**: a disk image file.
- **Bootable media**: a drive the firmware can start from.
- **Hash**: a fingerprint used to verify a file is unchanged.

## Lesson 2: Partition styles and installation partitions

During installation, Windows creates partitions on the disk. Knowing what each one is for helps you install correctly, recover machines and avoid deleting something critical.

{{visual:install-partitions}}

### Key ideas
- **GPT** (GUID Partition Table) is the modern partition style, required to boot Windows in UEFI mode. It supports very large disks and many partitions.
- **MBR** (Master Boot Record) is the legacy style, limited to 2 TB and four primary partitions.
- A standard UEFI/GPT Windows install creates:
  - **EFI System Partition (ESP)**: a small FAT32 partition with the boot files.
  - **Microsoft Reserved Partition (MSR)**: a small hidden partition used by Windows.
  - **Windows partition (C:)**: the operating system and data.
  - **Recovery partition**: the Windows Recovery Environment.
- Setup creates these automatically when you install to unallocated space.

### In practice
- View partitions in Disk Management (`diskmgmt.msc`) or with `Get-Partition` in PowerShell.
- Check a disk's style: `Get-Disk | Select-Object Number, PartitionStyle, Size`.
- For a clean install on a used disk, delete the old partitions in setup and install to the unallocated space.

### Common mistakes
- Deleting the EFI or recovery partition to "free up space". The machine may not boot or recover.
- Installing in legacy mode by accident, which forces an MBR disk.

### Key terms
- **GPT / MBR**: modern / legacy partition styles.
- **ESP**: EFI System Partition with boot files.
- **Unallocated space**: disk space with no partition.

## Lesson 3: Clean install vs in-place upgrade

There are two main ways to put a new Windows version on a machine. A **clean install** starts fresh. An **in-place upgrade** installs the new version over the old one and keeps apps, settings and files.

### Key ideas
- **Clean install**: wipes the system partition. Most reliable, removes old problems and leftover software, but you must reinstall apps and restore data.
- **In-place upgrade**: run setup from inside the current Windows. Keeps apps and data, faster for the user, but carries over existing problems.
- In-place upgrades only work along supported paths (for example, Windows 10 to Windows 11 on compatible hardware). Server upgrades have their own supported paths.
- Either way, back up data first.

### In practice
- Clean install: boot from the installation media, choose Custom install, delete or format the old partitions, install.
- In-place upgrade: mount the ISO in Windows (double-click it), run setup.exe, choose to keep personal files and apps.
- Check readiness first: hardware requirements, free disk space, and application compatibility.

### Common mistakes
- Choosing an in-place upgrade on a machine with known corruption or malware. A clean install fixes the root cause.
- Skipping the backup because "the upgrade keeps files". Upgrades can fail.

### Key terms
- **Clean install**: fresh installation that removes the old system.
- **In-place upgrade**: upgrade that keeps apps and data.
- **Upgrade path**: a supported old-to-new version route.

## Lesson 4: Complete out-of-box setup

After installation, Windows runs the **Out-of-Box Experience (OOBE)**: the first-run setup that configures region, keyboard, network and the first account. On servers, setup asks for the Administrator password instead.

### Key ideas
- OOBE sets the region, keyboard layout, network connection, device name (on some editions), the first user account, and privacy options.
- Business machines are usually joined to a work account or domain rather than set up with a personal account.
- On Windows Server, setup asks for the built-in Administrator password, then signs you in. Server Manager opens automatically.
- Privacy and telemetry settings chosen here should follow your organization's policy.

### In practice
- Choose the correct region and keyboard: a wrong layout makes passwords fail later.
- After first sign-in, rename the computer to your naming standard, run Windows Update, and confirm the edition and activation (Settings > System > Activation).
- Set a strong, unique local Administrator password and record it in your password vault.

### Common mistakes
- Accepting a random default computer name and leaving it. Naming standards matter for management and troubleshooting.
- Signing in with a personal account on a company machine.

### Key terms
- **OOBE**: Windows first-run setup.
- **Activation**: confirming the Windows license.
- **Naming standard**: an agreed pattern for device names.

## Lesson 5: Automate installs with an answer file

Installing Windows by hand on one machine is fine. On twenty, it is slow and inconsistent. An **answer file** (autounattend.xml) answers setup's questions automatically, so every machine is installed the same way.

### Key ideas
- An answer file is an XML file with settings for each stage of setup: disk partitioning, edition and product key, region, accounts and first-logon commands.
- It is created with **Windows System Image Manager**, part of the Windows Assessment and Deployment Kit (ADK).
- Named **autounattend.xml** and placed at the root of the installation USB drive, it is picked up automatically.
- Answer files often contain passwords. Treat them as sensitive files.

### In practice
- Typical automated choices: wipe and partition disk 0, install a specific edition, set the time zone, create an admin account, skip privacy screens, and run a script at first logon.
- Test the answer file on a virtual machine before using it on real hardware: a wrong disk setting can wipe the wrong drive.
- Larger organizations go further with deployment tools (Module 36) and cloud provisioning (Module 75).

### Common mistakes
- Leaving an answer file with a plain-text admin password on a shared USB drive.
- Hardcoding disk 0 on machines with several drives, then installing over a data disk.

### Key terms
- **Answer file**: XML that automates setup.
- **ADK**: Windows Assessment and Deployment Kit.
- **Unattended installation**: setup that runs without user input.
