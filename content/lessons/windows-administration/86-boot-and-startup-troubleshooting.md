# Module 86: Boot & Startup Troubleshooting

A server that will not start is one of the most stressful problems in IT, because nothing else can be fixed until it is back. The good news is that Windows starts in a fixed order, and each stage fails in its own recognisable way. If you know the stages, the error message tells you where to look. This module covers the boot process, the Windows Recovery Environment, the BCD store, Safe Mode and Startup Repair.

## Lesson 1: The Windows boot process

Troubleshooting a boot failure starts with knowing how far the computer got. The stages run in order, and the last one that worked points to the one that failed.

{{visual:boot-bcd-recovery}}

### Key ideas
- **Firmware stage.** On a modern computer, **UEFI** firmware runs a power-on self-test, initialises hardware and reads its boot settings from NVRAM. Older systems use BIOS. UEFI looks for the boot loader on the **EFI System Partition (ESP)**, a small FAT32 partition on a **GPT** disk.
- **Boot manager.** The UEFI firmware starts the Windows Boot Manager (`bootmgfw.efi`). It reads the **Boot Configuration Data (BCD)** store, shows a menu if there is more than one entry, and picks an operating system to start.
- **Windows loader.** The loader (`winload.efi`) loads the kernel (`ntoskrnl.exe`), the **hardware abstraction layer (HAL)**, the `SYSTEM` registry hive and the **boot-start drivers** that are needed to reach the disk.
- **Kernel initialisation.** The kernel starts, loads drivers and services marked for system start and launches the **Session Manager (`smss.exe`)**.
- **Logon.** Session Manager starts `wininit.exe` and `winlogon.exe`. The service control manager starts services, and the sign-in screen appears. After sign-in, the user's startup items run.
- A failure at each stage looks different. **No boot device found** or a blank screen points to firmware or the disk. A **Boot Manager error** points to the BCD or the ESP. A stop at the **spinning dots** or a blue screen after the logo points to the loader, a driver or the registry. A slow or black screen **after sign-in** points to services or startup items.
- **Secure Boot** checks that the boot loader is signed by a trusted key. It can block a boot loader that has been changed or an unsigned operating system.
- **BitLocker** can ask for a recovery key if the boot configuration changes, such as after a firmware update or a disk move.

### In practice
- Ask first: how far did it get? Did the manufacturer logo appear? Did the Windows logo appear? Did a blue screen show a stop code? Did it reach the sign-in screen?
- Record the exact message or stop code. A photo of the screen helps.
- Check what changed recently: an update, a driver, a disk, a firmware change, or a power loss.
- On a virtual machine, check the virtual disk, the firmware type (generation 1 or generation 2 in Hyper-V) and the console output.

### Common mistakes
- Starting repairs without knowing which stage failed.
- Reinstalling Windows when a small repair would have worked.
- Ignoring the BitLocker recovery key until the machine needs it. Store keys in Active Directory or Microsoft Entra ID beforehand.
- Changing several things at once, so you cannot tell which one fixed the problem.

### Key terms
- **UEFI**: the firmware interface that starts a modern computer and finds the boot loader.
- **ESP**: the EFI System Partition that holds boot files.
- **Boot manager**: the program that reads the BCD and starts the chosen operating system.
- **Winload**: the Windows loader that loads the kernel and boot drivers.
- **Secure Boot**: a firmware feature that allows only trusted, signed boot software.

## Lesson 2: Windows Recovery Environment

The **Windows Recovery Environment (WinRE)** is a small Windows installation designed for repair. It starts when Windows cannot, and gives you tools without needing the normal operating system.

### Key ideas
- WinRE is stored on the disk in a **recovery partition** as an image called `winre.wim`. On a UEFI system the partition usually follows the main Windows partition.
- Windows starts WinRE **automatically** after repeated failed starts. You can also start it from installation media, by choosing **Repair your computer**, or from a running system with **Shift + Restart**.
- The main menu offers **Troubleshoot**, then **Startup Repair**, **Uninstall Updates**, **System Restore**, **System Image Recovery**, **Command Prompt**, **UEFI Firmware Settings** and **Startup Settings**.
- **Command Prompt** is the most flexible option. It gives you `diskpart`, `bcdedit`, `bootrec`, `chkdsk`, `sfc`, `dism` and file tools. Note that drive letters in WinRE can differ from the running system: the Windows volume is often `D:` instead of `C:`.
- If the system disk is encrypted with **BitLocker**, WinRE asks for the recovery key before it can reach the volume.
- `reagentc` manages WinRE settings on a running system. It shows whether WinRE is enabled and where its image lives.
- If the recovery partition is missing or damaged, you can still boot **installation media** or a recovery drive and reach the same tools.

### In practice
Check the state of WinRE on a running machine:

```cmd
reagentc /info
reagentc /enable
```

Inside the WinRE command prompt, find the Windows drive before running repair commands:

```cmd
diskpart
list volume
exit
dir D:\Windows
```

- Keep a bootable USB or an ISO attached to the Hyper-V or VMware console for servers, so you have a way in when the disk cannot boot.
- Use **Uninstall Updates** when a recent quality or feature update caused the failure, and **System Restore** if restore points were enabled.
- Servers often have System Restore off. Rely on backups and system state backups instead.

### Common mistakes
- Running commands against the wrong drive letter because WinRE assigned different letters.
- Disabling WinRE to "save space" and then having no recovery option.
- Not having the BitLocker recovery key available.
- Treating WinRE as a last resort when it is the first tool to try.

### Key terms
- **WinRE**: the Windows Recovery Environment, used to repair a system that will not start.
- **winre.wim**: the image file that contains WinRE.
- **reagentc**: the command that configures and checks WinRE.
- **Recovery partition**: the disk partition that stores the WinRE image.
- **Installation media**: a USB drive or ISO that can start Setup or recovery tools.

## Lesson 3: The BCD store

The **Boot Configuration Data (BCD)** store is a small database that tells the boot manager which operating systems exist, where they are and how to start them. If it is damaged or points to the wrong place, Windows will not start even though the files are fine.

### Key ideas
- On UEFI systems, the BCD is a file on the ESP, usually `\EFI\Microsoft\Boot\BCD`. On BIOS systems it is in a `\Boot\BCD` folder on the system partition.
- It replaced the older `boot.ini`. It is a registry-format file and should not be edited by hand. Use `bcdedit` or `bootrec`.
- The BCD contains a **Windows Boot Manager** entry and one or more **Windows Boot Loader** entries. Each entry has an **identifier**, a **device** and **osdevice** (where Windows is), a **path** to the loader, and options.
- **`bcdedit`** displays and changes entries. Running it with no options lists them. Always **export** the store before changing it.
- **`bootrec`** repairs boot structures. The main switches are `/fixmbr`, `/fixboot`, `/scanos` and `/rebuildbcd`. `/scanos` looks for installed Windows copies that are not in the store, and `/rebuildbcd` can add them back.
- On UEFI systems, **`bcdboot`** recreates the boot files and BCD from the Windows folder. It is often the cleanest repair when the ESP is damaged: it copies fresh boot files onto the ESP.
- Typical symptoms of a BCD problem are the messages `The Boot Configuration Data file is missing required information` or `Windows failed to start` with a status such as `0xc000000f` and a note about `\Boot\BCD`.

### In practice
Back up the store, then look at it, from WinRE or a running system:

```cmd
bcdedit /export C:\bcd-backup
bcdedit /enum all
```

To rebuild boot files for the Windows installation on `D:` (shown in WinRE):

```cmd
bcdboot D:\Windows /s S: /f UEFI
```

Here `S:` is the mounted ESP. Mount it first with `diskpart` by selecting the ESP and assigning a letter. On BIOS systems with an MBR disk, the older steps are:

```cmd
bootrec /fixmbr
bootrec /fixboot
bootrec /scanos
bootrec /rebuildbcd
```

Note that `bootrec /fixboot` can return **Access is denied** on a UEFI system. In that case, use `bcdboot` instead.

### Common mistakes
- Editing the BCD without a backup.
- Using BIOS-style `bootrec` steps on a UEFI system and getting access errors.
- Not mounting the ESP with a drive letter before running `bcdboot`.
- Pointing `bcdboot` at the wrong Windows folder because of drive letters.
- Forgetting that a dual-boot configuration needs both entries.

### Key terms
- **BCD**: the Boot Configuration Data store that lists boot entries.
- **bcdedit**: the tool that views and edits the BCD.
- **bootrec**: the tool that repairs the boot record and BCD.
- **bcdboot**: the tool that copies boot files and creates a BCD from a Windows folder.
- **ESP**: the partition that holds the boot files on UEFI systems.

## Lesson 4: Safe Mode

**Safe Mode** starts Windows with only the files and drivers it needs. If a computer starts in Safe Mode but not normally, the problem is a driver, a service or a startup item that you can remove.

### Key ideas
- Safe Mode loads a **minimal set of drivers and services**, uses a basic display driver and does not run most startup programs. Network drivers are loaded only in the **Safe Mode with Networking** option.
- There are three options: **Safe Mode** (minimal), **Safe Mode with Networking** (adds network drivers) and **Safe Mode with Command Prompt** (opens a command prompt instead of the desktop).
- The test is simple: if the problem **disappears** in Safe Mode, the cause is something Safe Mode does not load, such as a third-party driver, service or startup program. If the problem **remains**, the cause is in the core operating system, hardware or disk.
- You can enter Safe Mode from **WinRE** (Troubleshoot > Advanced options > Startup Settings > Restart, then press 4, 5 or 6), from `msconfig` on a running system, or with `bcdedit`.
- The setting stays on until you turn it off. A computer set with `msconfig` or `bcdedit` keeps starting in Safe Mode, so you must **undo** the setting afterwards.
- A server joined to a domain can sign in to Safe Mode with domain accounts that have cached credentials, but Active Directory services are not available on a domain controller. A domain controller uses **Directory Services Restore Mode (DSRM)**, a special Safe Mode for AD repair, and needs the DSRM password.
- In Safe Mode, use **Device Manager** to roll back or remove a driver, **Programs and Features** to remove software, and **Event Viewer** to read the errors from the failed boots.

### In practice
From a running machine, set Safe Mode for the next start, then clear it:

```cmd
bcdedit /set {current} safeboot minimal
shutdown /r /t 0
```

After fixing the problem:

```cmd
bcdedit /deletevalue {current} safeboot
shutdown /r /t 0
```

From WinRE, the same setting can be applied to the offline installation by naming its identifier. You can also use `Disable driver signature enforcement` and `Disable early launch anti-malware protection` from Startup Settings for one boot, when you need to test a driver problem.

- A blue screen after a driver install: boot to Safe Mode, uninstall or roll back the driver, then restart normally.
- A service that crashes at boot: set its start type to Disabled with `sc.exe config <name> start= disabled` from Safe Mode, then investigate.

### Common mistakes
- Leaving the machine set to boot into Safe Mode, then wondering why the display looks wrong.
- Concluding that the problem is fixed because it works in Safe Mode. Safe Mode only narrows down the cause.
- Disabling a service without noting its name and the previous setting.
- Trying Safe Mode on a domain controller when DSRM is needed.

### Key terms
- **Safe Mode**: a minimal start of Windows that loads only essential drivers and services.
- **Safe Mode with Networking**: Safe Mode plus network drivers.
- **DSRM**: Directory Services Restore Mode, used to repair a domain controller.
- **Startup Settings**: the WinRE menu that offers one-time boot options.
- **safeboot**: the BCD option that makes Windows start in Safe Mode.

## Lesson 5: Startup Repair

**Startup Repair** is the automatic tool in WinRE. It runs a set of checks for common boot problems and tries to fix them. It is a good first step, but you must know what it cannot do.

### Key ideas
- Startup Repair checks for **missing or damaged boot files**, a **damaged BCD**, **disk errors**, **bad registry hives**, **incompatible drivers** and **recent updates**. It tries each fix and restarts.
- It runs **automatically** after Windows fails to start a couple of times, or you can run it from **Troubleshoot > Advanced options > Startup Repair**.
- It writes a log at `C:\Windows\System32\Logfiles\Srt\SrtTrail.txt` (on the offline Windows volume, which may have another drive letter in WinRE). That log says what it tested and why it failed. Read it before trying other fixes.
- It cannot fix **hardware failure**, a **missing boot disk**, a **corrupted but unreadable Windows volume**, a **BitLocker** lock or a **bad driver that loads after the logo** in every case. When it fails, the message "Startup Repair couldn't repair your PC" is a cue to go manual.
- A manual order of attack: check the disk (`chkdsk`), check system files (`sfc /scannow /offbootdir=D:\ /offwindir=D:\Windows`), repair the component store (`dism /image:D:\ /cleanup-image /restorehealth`), rebuild the BCD, then uninstall recent updates or drivers.
- When the registry hive is damaged, the system may boot with an error such as `\Windows\System32\config\SYSTEM is missing or corrupt`. Restore from a backup, from the `RegBack` folder if one exists (it is not populated by default on current Windows versions), or from a system image or System Restore point.
- If nothing works, **restore from backup** or **rebuild** the server and restore its data and roles. Know when to stop repairing: for a server with a good backup, a restore is often faster and more certain than hours of repair.

### In practice
From the WinRE command prompt:

```cmd
diskpart
list volume
exit
chkdsk D: /f
sfc /scannow /offbootdir=D:\ /offwindir=D:\Windows
dism /image:D:\ /cleanup-image /restorehealth
type D:\Windows\System32\Logfiles\Srt\SrtTrail.txt
```

Document the cause and the fix: the symptom, the stage that failed, what you tried and what worked. For the project in this module, record the boot failure on the test server, the repair path you followed and the final result.

### Common mistakes
- Running Startup Repair repeatedly when it has already failed once with the same result.
- Not reading `SrtTrail.txt`.
- Running `chkdsk /r` on a failing disk, which puts more stress on it, instead of copying the data first.
- Continuing to repair a server for hours when a tested backup is available.
- Fixing the problem and not recording what caused it.

### Key terms
- **Startup Repair**: the automatic repair tool in WinRE.
- **SrtTrail.txt**: the log file that records Startup Repair's checks and results.
- **chkdsk**: a tool that checks and repairs file system errors.
- **Offline repair**: running repair tools against a Windows installation that is not currently running.
- **System image**: a full backup of the system volumes that can restore a machine.
