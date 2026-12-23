# Module 15: Driver Management

## Lesson 1: Device Manager

A computer is a collection of hardware: a network card, a disk controller, a display adapter, a keyboard, a printer. Windows cannot operate any of these directly, because each maker builds its hardware differently. A small piece of software called a **driver** sits between Windows and each device and translates between them. When a driver is missing or broken, the device stops working, and the ticket arrives as "the Wi-Fi has gone" or "the second monitor is black". This lesson introduces **Device Manager**, the console where you see every device, read its status and find out why it is failing. The example for the whole module is a workstation named ACCT-PC07, in the accounts department, whose network adapter stopped working after a round of updates.

### What a driver does

Windows asks a driver for things in a standard way, such as "send this data" or "report your status". The driver turns those requests into the exact signals that one model of hardware understands. Without the right driver, Windows can see that something is plugged in but cannot use it. Drivers also run with very high privileges, because they talk to hardware directly, so a faulty driver can crash the computer with a blue screen. Choosing and handling them carefully, which is the subject of this module, is a core administrator job.

Windows identifies hardware by **hardware IDs**: text strings supplied by the device that name its maker and model, such as `PCI\VEN_8086&DEV_15F3`. Here `VEN_8086` names the vendor (Intel) and `DEV_15F3` the particular device. Windows compares these IDs with the drivers it has available and loads the best match. This is also why a hardware ID is the most useful clue when a device is a mystery: searching the ID tells you what it is.

### Reading Device Manager

Open Device Manager by running `devmgmt.msc`, or right-click the Start button and choose Device Manager. The window shows a tree of devices grouped by type: Network adapters, Display adapters, Disk drives, Sound devices and so on. Expand a group to see its devices.

Small icons on a device tell you its state. A **yellow triangle with an exclamation mark** means the device has a problem. A **down arrow** means the device is **disabled**: switched off on purpose or by accident. This is not a driver fault, and the fix is to right-click it and choose Enable device. A device under a group named **Other devices**, often with the label "Unknown device", means Windows found hardware but has no working driver for it at all.

On ACCT-PC07, Device Manager shows the adapter under Network adapters with a yellow triangle. That tells you the hardware is detected and the driver is the likely cause, which is more useful than a vague "no network".

### Error codes: what the problem is

Double-click a device to open its **Properties**. On the General tab, the **Device status** box gives a message and a numbered **problem code**. The code tells you what kind of failure it is, which helps you choose a fix instead of guessing. The ones you will see most often are:

| Code | Meaning | Usual next step |
| --- | --- | --- |
| 10 | The device cannot start | Update or reinstall the driver |
| 28 | The drivers for the device are not installed | Install a driver for it |
| 43 | Windows stopped the device because it reported a problem | Roll back or update the driver, and check the hardware |
| 52 | Windows cannot verify the digital signature of the driver | Install a properly signed driver |

Read the code before you do anything drastic. A Code 28 asks you to supply a driver, and a Code 43 after an update points at the update. A code is a starting point and not a verdict, because the same number can have more than one cause, but it narrows the search from "anything" to a short list.

### The Driver tab and the Events tab

The **Driver** tab of the Properties window shows who provided the driver, its date and its version, and gives you the buttons you will use through this module: **Update Driver**, **Roll Back Driver**, **Disable Device** and **Uninstall Device**. The date and version are the first facts to write down in your ticket.

The **Events** tab lists what has happened to the device, with times: when it was first installed, when its driver was installed and when it started. That tells you when the driver changed. If it was replaced at 03:10 and the user's complaint began after that, you have your cause.

### Showing devices that are not connected

Windows remembers devices that were attached once and are not there now, such as an old USB drive. By default, Device Manager hides them. On the View menu, choose **Show hidden devices** to see them. Old entries can explain odd behaviour after a hardware change, for example a previous network adapter still holding a setting that the new one needs. Hidden entries also pile up on machines that have been used for years, such as every USB stick ever plugged in, so ignore the grey ghosts unless a fault points at one. If you decide to clean one up, uninstall the hidden entry only after you have noted its hardware ID, and never remove anything from the System devices group unless you know exactly what it is.

### In practice

- List every device that has a problem, with its code, from PowerShell:

```powershell
Get-CimInstance Win32_PnPEntity |
  Where-Object ConfigManagerErrorCode -ne 0 |
  Select-Object Name, ConfigManagerErrorCode, DeviceID
```

`Get-CimInstance Win32_PnPEntity` returns every Plug and Play device. `ConfigManagerErrorCode` is the same problem code you see in Device Manager, where 0 means no problem, so the filter keeps only devices that are in trouble. This is quicker than clicking through a tree, and you can run it on many computers. On ACCT-PC07 the output might show the network adapter with code 43.

- Open the device's Properties and then the Events tab to see when its driver changed, and compare that time with when the user's problem started.
- Before you uninstall anything, copy the hardware ID from Properties, Details, Hardware Ids, so that you can look it up if the device does not come back.

### Common mistakes

- Uninstalling a device without reading its problem code first.
- Ignoring Other devices because the computer "seems fine". The missing driver may be for a chipset or sensor that you will need later.
- Mistaking a disabled device for a driver fault. The down arrow means it is switched off. Right-click it and choose Enable device.
- Downloading a driver from a random website instead of the hardware maker or the PC maker.

### Key ideas

- A driver lets Windows control a hardware device, and a faulty one can stop the device or crash the computer.
- Windows matches hardware IDs to drivers.
- Device Manager shows a yellow triangle for a problem, a down arrow for a disabled device, and Other devices for hardware with no driver.
- The problem code, for example 10, 28, 43 or 52, tells you the kind of failure.
- The Driver and Events tabs show the version, the date and when the driver changed.

### Key terms

- **Driver**: software that lets Windows control a hardware device.
- **Device Manager**: the console that lists devices, their drivers and their problems.
- **Hardware ID**: a string that identifies a device model, used to match a driver.
- **Problem code**: the number that explains why a device is not working.
- **Disabled device**: a device that has been switched off and is not working.

## Lesson 2: Install and update drivers

Most of the time, drivers arrive without anyone doing anything. Windows includes a large set, and Windows Update supplies more. But an administrator sometimes has to install one by hand: a chipset or storage driver on a new server, a network driver after a rebuild, or a newer driver than the one Windows chose because a bug has been fixed. This lesson explains what is inside a driver package, how Windows picks a driver for a device, where drivers should come from and how to install one without causing an outage. On ACCT-PC07 you will install a vendor's network driver by hand.

### What is in a driver package

A **driver package** is a folder of files that are installed together. It normally holds three kinds of file.

The **INF file** is a text file that tells Windows how to install the driver: which hardware IDs it supports, which files to copy and which settings to write. The **catalog file**, with the extension `.cat`, carries a digital signature that proves who published the package and that its files have not been changed since. The **driver files** themselves, usually `.sys` and `.dll` files, do the actual work.

Windows reads the INF to decide whether the package suits a device. If you rename or remove the INF, Windows cannot use the package.

### How Windows picks a driver

When a device appears, Windows compares its hardware IDs with the IDs listed in the INF files it can see. A driver that lists the device's exact hardware ID is the best match. A driver that lists only a more general **compatible ID** is a weaker match, because it supports a whole family of devices. Windows includes generic drivers for common classes, so a device usually works at a basic level even without the maker's driver. The maker's driver typically adds speed, power management or extra features.

Drivers can come from three places: the set built into Windows, Windows Update, and packages from the PC maker or the hardware maker. For business PCs and servers, prefer the maker's current package, because it has been tested with that hardware, and read its release notes, which list the fixes and any known problems.

### Updating through Device Manager

To update a driver in Device Manager, right-click the device, choose **Update driver** and pick one of two options. **Search automatically for drivers** asks Windows to look in its own set and in Windows Update. **Browse my computer for drivers** lets you point to a folder that you downloaded from the maker. Pointing to a specific folder installs a specific version, which is what you want when the automatic search offers the wrong one. Within that option, **Let me pick from a list** shows all the compatible drivers on the machine, including older ones, which is how you go back to an earlier version.

You can also find optional driver updates in Settings, under Windows Update, Advanced options, **Optional updates**. Windows does not install these by itself. They are worth a look when a device has a known problem.

### Installing a package from the command line

For servers and for scripts, the graphical steps are too slow. `pnputil` can add and install a package from its INF file in one command, from an elevated Command Prompt, as the next lesson explains. It makes the process repeatable across many computers. On a server you cannot click through windows on every machine, and over a remote session the graphical installer may need someone at the screen. A command that you have tested once on ACCT-PC07 can be run by a script on the whole department's PCs overnight, and it either succeeds or prints an error you can read, instead of waiting on a dialog box that nobody sees.

### Update carefully

A newer driver is not always a better one. Some updates fix a fault and some introduce one. A network or storage driver is a special risk: during the update the connection can drop, or the machine may restart. Treat driver changes as changes to the system, and follow a routine. The reason is practical: a driver is code that Windows trusts completely, and a mistake in it cannot be fixed from inside Windows if it stops the machine from starting. The routine below keeps each change small and reversible. Following it also gives you a record that explains the machine later, which is valuable when someone asks in six months why the adapter's version differs from the other PCs. Do not skip the first step. Many administrators find that the version they would have rolled back to was never written down anywhere.

1. Record the current driver version and date.
2. Download the new package from the hardware or PC maker, and check that it matches the Windows edition and processor type.
3. Test it on one machine before you roll it out.
4. Install it outside business hours, with a way to get back, such as a saved copy of the old package.
5. Check that the device works afterwards and record the new version.

### In practice

- Update from a downloaded folder: right-click the device in Device Manager, choose **Update driver**, then **Browse my computer for drivers**, and select the folder holding the INF file.
- Install a package from its INF file, from an elevated Command Prompt:

```cmd
pnputil /add-driver "C:\Drivers\NIC\netadapter.inf" /install
```

`/add-driver` copies the package into Windows' store of drivers. `/install` also installs it on any matching device. The quotes matter if the path contains spaces.

- Read the installed driver version and date for all network adapters, which is the first thing to do before and after a change:

```powershell
Get-CimInstance Win32_PnPSignedDriver |
  Where-Object DeviceClass -eq 'NET' |
  Select-Object DeviceName, DriverVersion, DriverDate, Manufacturer
```

`Win32_PnPSignedDriver` lists installed drivers with their versions. The `DeviceClass` of `NET` selects network adapters. Save the output in the ticket for ACCT-PC07 before you install anything.

### Common mistakes

- Running a driver installer on a production server in business hours, when a network or storage driver can drop the connection or restart the machine.
- Installing a driver built for a different Windows edition or processor type.
- Updating every driver because an "update tool" says it is out of date. Update the ones that fix a problem you have.
- Not recording the old version, so that there is nothing to go back to.

### Key ideas

- A driver package has an INF file, a catalog file and driver files.
- Windows prefers an exact hardware ID match over a compatible ID.
- Use the maker's package for servers and business PCs and read the release notes.
- Browse my computer installs a specific version, and Let me pick from a list shows older ones.
- A newer driver is not always better: record, test on one machine, install out of hours.

### Key terms

- **Driver package**: the INF, catalog and driver files installed together.
- **INF file**: the text file that tells Windows how to install a driver.
- **Catalog file**: a signed file that proves the driver files have not been changed.
- **Compatible ID**: a general ID that lets Windows use a generic driver when no exact match exists.
- **Optional update**: a driver update that Windows offers but does not install on its own.

## Lesson 3: PnPUtil and the driver store

When you install a driver, Windows does not run it from the folder you downloaded. It first copies the whole package into a protected place called the **driver store**, and installs the device from there. This is why Windows can reinstall a device later without the original disk or download, and why a driver you remove from a device may still sit on the computer. **PnPUtil** is the built-in command line tool for working with the driver store. It is how administrators add, list, export and remove driver packages, and how scripts do the same on many computers.

### What the driver store is

The driver store is a protected folder, `C:\Windows\System32\DriverStore\FileRepository`, that holds one copy of every driver package Windows can install. Each package sits in its own subfolder. Do not add or delete files there by hand, because Windows keeps records that must match what is in the folder. Use PnPUtil.

Having a package in the store is not the same as using it. A driver can be in the store with no device using it, for example after you replaced a network card. The store can also hold several versions of one driver side by side, and Windows chooses the best match when a device needs one. That is useful for rolling back, because the older version may still be there, and it is a reason to clean the store occasionally. On a long-lived computer, the store can collect many old versions that waste disk space.

### Published names

When a package enters the store, Windows renames its INF to a **published name** of the form `oem42.inf`, where the number is the next free one. The original name is kept inside, but the published name is how you refer to the package afterwards, for example when you remove it. Look at the `/enum-drivers` output to match a published name to its original file name, provider and version. Two different packages never share a published name, even if they have the same original file name, because the number is handed out in order. That is why a computer can hold several `netadapter.inf` packages as `oem12.inf`, `oem31.inf` and `oem42.inf`, and why you must read the version and date beside each one before you remove any of them.

### The commands you will use

PnPUtil needs an **elevated** Command Prompt or PowerShell, which means one opened with Run as administrator. Without it, you get an access-denied message that people sometimes mistake for a driver fault. PnPUtil has been included in Windows since Windows Vista. The modern options, beginning with a slash such as `/add-driver`, are available starting in Windows 10, version 1607. The older single-letter options, such as `-i -a`, are still supported but are described as legacy, so write new scripts with the slash versions.

The commands fall into a few groups. `/enum-drivers` lists the packages in the store. `/add-driver` puts a package in the store, and with `/install` also installs it on matching devices. Even with `/install`, PnPUtil does not force a package onto a device when Windows ranks another matching driver higher, so a successful add does not always change the driver in use. `/delete-driver` removes a package from the store. `/export-driver` copies packages out to a folder. `/enum-devices` lists devices, and with `/problem` only those with a problem. `/scan-devices` asks Windows to look for hardware again.

### Removing a package safely

`/delete-driver oem42.inf` removes the package from the store, but does not by itself remove it from a device that is using it. Adding `/uninstall` removes the driver from any device using it as well, and the device then reverts to a generic driver or none. Adding `/force` deletes the package even while devices use it. That can leave a device with no driver, so use it only when you know why. A careful routine is to export first, delete without force, and check that the device still works.

### Backing up before you change anything

`/export-driver` copies packages from the store to a folder, with all their files. Run it before a rebuild or a risky change, and the folder becomes your insurance. If a new driver breaks the network adapter on ACCT-PC07, you will have no internet to download the old one, so the saved copy matters. It is also the quickest way to make a pair of identical computers: export the drivers from the one that works and add them to the other. Keep the export folder with the machine's documentation, named after the computer and the date, and replace it after each approved driver change so that it always matches what is running.

### In practice

- List every package in the store, with its published name, provider, version and date:

```cmd
pnputil /enum-drivers
```

- Add a package and install it on matching devices:

```cmd
pnputil /add-driver "C:\Drivers\NIC\netadapter.inf" /install
```

- List only the devices that currently have a problem, to see what needs attention:

```cmd
pnputil /enum-devices /problem
```

- Back up all the third-party drivers into a folder. The asterisk means every package, and the folder must exist:

```cmd
pnputil /export-driver * C:\DriverBackup
```

- Remove an old package, and uninstall it from any device that uses it:

```cmd
pnputil /delete-driver oem42.inf /uninstall
```

- Ask Windows to scan for hardware again, which is useful after you connect or enable something:

```cmd
pnputil /scan-devices
```

### Common mistakes

- Deleting a package with `/force` while a device depends on it, which leaves the device with no driver.
- Forgetting to run as administrator and reading "access denied" as a driver fault.
- Using the old `-i -a` syntax copied from an old guide, which may confuse readers of your scripts.
- Never exporting the working drivers, and then hunting for them after a rebuild.

### Key ideas

- Windows copies a package into the driver store and installs the device from there.
- The store can hold several versions of a driver, and a package can be in it without being used.
- A package's published name, such as `oem42.inf`, is the name you use to remove it.
- PnPUtil needs an elevated prompt, and its slash options replace the older single-letter ones.
- Export before changing, and avoid `/force`.

### Key terms

- **Driver store**: the protected folder where Windows keeps every installed driver package.
- **PnPUtil**: the command line tool that adds, lists, exports and removes driver packages.
- **Published name**: the `oemNN.inf` name Windows gives a package in the store.
- **Plug and Play (PnP)**: the Windows feature that detects hardware and loads the matching driver.
- **Elevated prompt**: a command window that runs with administrator rights.

## Lesson 4: Roll back a bad driver

The nightly updates have run, and on Monday morning the user at ACCT-PC07 reports that the network is gone. Nothing else changed. Often a driver update is to blame: a device suddenly stops working, the machine blue-screens, or performance drops right after an update. Because Windows keeps the previous driver, you can usually go back. This lesson shows how to confirm that the driver is the cause, how to restore the working version in more than one way, and how to stop Windows from simply installing the bad one again.

### Confirm the timeline first

Before you change anything, work out when the problem started and what changed at that time. Open the device's Properties in Device Manager and read the **Events** tab, which shows when its driver was installed. Look at the Windows Update history in Settings for the same day. If the driver was replaced at 03:10 and the user's network died at 03:12, that is strong evidence. If the dates do not match, rolling back would only waste time while the real cause remains.

Write down the faulty driver's version and date. You will need them later to stop the same version coming back.

### Rolling back in Device Manager

Open Device Manager, right-click the device, choose **Properties** and go to the **Driver** tab. The **Roll Back Driver** button restores the driver that was installed before the last update. Windows asks for a reason and then switches. You may need to restart. Choose the reason that fits, such as that the previous version worked better. After the restart, open the Driver tab again and check that the version and date are the older ones.

Two limits apply. Note them before you promise the user a quick fix. The button is greyed out if Windows has no earlier version to go back to, for example when the driver was installed fresh and not updated. And it goes back one step only, to the immediately previous driver, not to something older.

The diagram shows what happens to the driver store during a rollback. Follow it from the old package, which stays in the store, to the new one, and then to the old one becoming the active driver again.

{{visual:driver-store-rollback}}

### When rollback is not available

If the button is greyed out, or the device has no driver at all, install a known good one yourself. That could be a package from the maker, or one you exported earlier with `pnputil /export-driver`. Install it with `pnputil /add-driver ... /install`, or in Device Manager use **Update driver**, **Browse my computer for drivers**, **Let me pick from a list** and choose the older version.

The hard case is when the device you need is the network adapter, because you cannot download anything. Prepare for this in advance: keep a backup folder of working drivers, or copy the maker's package to a USB drive. The same applies to storage drivers.

### When Windows will not start

Some bad drivers stop Windows from starting properly. Boot into **Safe Mode**, a minimal start that loads only basic drivers, and roll back or remove the faulty driver there. Another option is **System Restore**, which returns system files and drivers to a restore point made before the update, if restore points are enabled. System Restore is a wider step than a single rollback, because it also undoes other system changes since that point, so try the narrow fix first. If neither works and the machine cannot start at all, the last resort is to start from Windows installation media or the recovery environment, open a command prompt, and remove or replace the faulty driver from there. That is slow, which is a good reason to keep a rollback route ready before you change drivers on an important machine.

### Stopping it from coming back

Fixing the machine is not enough if Windows Update installs the same driver at the next cycle. You then have to deal with the source. For one computer you can pause updates while the maker investigates. In an organisation, the Group Policy setting **Do not include drivers with Windows Updates** (under Computer Configuration, Administrative Templates, Windows Components, Windows Update, Manage updates offered from Windows Update) stops Windows Update from supplying drivers. It stops all of them, not just the faulty one, so use it only with a plan to keep drivers updated another way, such as the maker's tools or your own deployment.

### In practice

- Roll back in the console: Device Manager, right-click the device, **Properties**, **Driver** tab, **Roll Back Driver**, give a reason, and restart if asked.
- Check the version and date before and after, to prove that the change happened:

```powershell
Get-CimInstance Win32_PnPSignedDriver |
  Where-Object DeviceName -like '*Ethernet*' |
  Select-Object DeviceName, DriverVersion, DriverDate, InfName
```

The `-like '*Ethernet*'` filter matches any device whose name contains Ethernet. `InfName` shows the published name, such as `oem12.inf`, which you need if you want to remove the bad package later.

- If the rollback button is greyed out, install the older package from your backup, then choose it from the list in Device Manager:

```cmd
pnputil /add-driver "C:\DriverBackup\oem12.inf" /install
```

- Confirm that the network works again with `ipconfig /all`, which shows the adapter's addresses, and a ping to the default gateway. Then record the bad version in the ticket so that nobody installs it again.

### Common mistakes

- Rolling back without noting which version was faulty, and then installing it again a week later.
- Fixing the machine and leaving Windows Update free to reinstall the same driver at the next cycle.
- Uninstalling the device instead of rolling back. Windows may then pick the newest driver again.
- Not testing afterwards. Always check the device status and that the service, such as the network, works.

### Key ideas

- Establish the timeline from the Events tab and the update history before you act.
- Roll Back Driver restores the previous version, goes back one step only, and is greyed out when there is no earlier version.
- Without it, install a known good package yourself with PnPUtil or Let me pick from a list.
- Safe Mode and System Restore are options when Windows will not start.
- Prevent the bad driver coming back, by pausing updates or with Group Policy, and keep the driver backups.

### Key terms

- **Roll Back Driver**: the Device Manager button that restores the previous driver version.
- **Safe Mode**: a minimal Windows start that loads only basic drivers, used to repair a machine.
- **System Restore**: a feature that returns system files and drivers to an earlier restore point.
- **Known good version**: a driver version you have tested and confirmed works.
- **Restore point**: a saved snapshot of system files and settings that System Restore can return to.

## Lesson 5: Driver signing

A driver runs with very high privileges, so a faulty or malicious one can crash a computer or take it over completely. An attacker who can get a bad driver loaded has a powerful foothold, because most security software cannot stop code that runs at that level. Windows therefore checks, before it loads a driver, who published it and whether it has been changed. That check is **driver signing**. This lesson explains how it works, what you see when it fails and how to check signing on the drivers of a machine such as ACCT-PC07, without turning the protection off.

### What a signature proves

A **digital signature** is made with a certificate that belongs to the publisher. The publisher calculates a fingerprint of the driver's files, called a hash, and signs it. The signed fingerprints for a driver package are stored in its catalog file. When Windows loads the driver, it recalculates the fingerprints and compares them, and it checks that the certificate comes from a publisher it trusts. If a single byte has changed, the check fails.

This proves two things: who published the package, and that the files are unchanged since it was signed. It does not prove that the driver is free from bugs or that the publisher is trustworthy in general. A signed driver can still crash a machine, and a signed driver from a vendor you did not expect should still be questioned.

### What Windows requires

On 64-bit versions of Windows, **kernel-mode drivers**, the ones that run with full system privileges, must be signed. Starting with Windows 10, version 1607, Windows will not load new kernel-mode drivers that Microsoft has not signed through its Hardware Dev Center, either by hardware certification or by attestation. In practice, drivers come to you already signed, from Windows Update or from the hardware maker, so you rarely do the signing. Your task is to notice when something is not signed and to resist the pressure to bypass it.

When a driver fails the check, Windows refuses to load it, and the device shows **Code 52**, "Windows cannot verify the digital signature for the drivers required for this device". The usual causes are an old, unsigned driver, a package that was changed or corrupted in the download, or a driver intended for another system.

### Protections that work with signing

Two further features affect which drivers load. **Secure Boot** makes sure that only trusted software loads during start-up, which protects the early stages before Windows is running. **Memory integrity**, a setting under Core isolation in Windows Security, uses virtualisation to stop untrusted code from running in the most protected part of the system. It blocks drivers that are not compatible with it. This is the reason an old driver will not load on a modern PC: the driver may be signed, but it does things that memory integrity does not allow.

The right fix for a blocked old driver is to find an updated one from the maker, or to replace the hardware if the maker no longer supports it. Turning memory integrity off removes protection from the whole machine to make a single device work.

### Test signing mode and why to leave it off

Developers who write drivers need to try them before they are signed. For that, Windows has a **test signing mode**, which lets unsigned test drivers load. It lowers the machine's protection and shows a "Test Mode" watermark on the desktop. It is for development computers only. If you see that watermark on a production PC, someone has switched it on, and you should find out why. Do not just switch it off and move on: someone installed an unsigned driver, and you need to know which one and who approved it. An unexpected test-signing watermark is also a recognised sign of a machine that has been tampered with, so treat it with the same care as any other unexplained change to security settings.

### Checking signatures

Three checks cover most cases. `driverquery /si` lists installed drivers and whether each is signed. `Get-AuthenticodeSignature` examines a file, such as a catalog, and reports a `Status`. A status of `Valid` means that the signature checks out. And the `Win32_PnPSignedDriver` information shows whether each installed device driver is signed, so you can list the exceptions. Run the check as a routine after any driver change and when you take over a machine you did not build. A clean result tells you every driver was published by someone Windows trusts. An unsigned entry does not prove an attack, since old hardware drivers are often unsigned, but it tells you where to look first and which entry deserves a decision: replace it, remove the device or accept the risk and write down that you did.

### In practice

- Check the signing status of the installed drivers, from Command Prompt:

```cmd
driverquery /si
```

The output lists the installed drivers and whether each one is signed, so unsigned entries stand out. Add `/fo csv` if you want to save the list for a spreadsheet.

- Check the signature of a downloaded package before you install it:

```powershell
Get-AuthenticodeSignature "C:\Drivers\NIC\netadapter.cat" | Format-List Status, SignerCertificate
```

`Status` should be `Valid`. `SignerCertificate` shows who signed it, which you should compare with the maker's name.

- Find installed drivers that are not signed:

```powershell
Get-CimInstance Win32_PnPSignedDriver |
  Where-Object { -not $_.IsSigned } |
  Select-Object DeviceName, DriverVersion, Manufacturer
```

On ACCT-PC07, an unsigned entry for something unexpected is worth investigating before anything else.

- Download drivers only from the hardware maker or the PC maker, and compare the version published on the maker's page with the one you installed.

### Common mistakes

- Disabling driver signature enforcement or enabling test signing to "make a driver install" on a production machine.
- Trusting a driver because it is signed, without checking who the publisher is.
- Ignoring Code 52 and installing a different unsigned file from a forum.
- Turning off memory integrity to make an old driver work, instead of replacing the driver.

### Key ideas

- A signature shows who published a driver and that it has not been changed, and it is stored in the catalog file.
- 64-bit Windows requires kernel-mode drivers to be signed, and refuses others, with Code 52.
- Secure Boot and memory integrity add protection, and memory integrity can block an old driver.
- Test signing mode is for developers and lowers protection.
- A signed driver can still be faulty, so check the publisher.

### Key terms

- **Driver signing**: attaching a digital signature that proves who published a driver and that it is unchanged.
- **Kernel-mode driver**: a driver that runs with full system privileges and must be signed on 64-bit Windows.
- **Test signing mode**: a developer option that lets unsigned drivers load, and should stay off.
- **Memory integrity**: a Windows security feature that blocks incompatible or unsafe drivers.
- **Secure Boot**: a firmware feature that allows only trusted software to load at start-up.
- **Hash**: a fingerprint calculated from a file's contents.
