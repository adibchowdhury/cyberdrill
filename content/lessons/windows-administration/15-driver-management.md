# Module 15: Driver Management

## Lesson 1: Device Manager

A **driver** is the software that lets Windows talk to a piece of hardware such as a network card, a disk controller or a printer. When a driver is missing or broken, the hardware stops working, and the first place to look is **Device Manager**.

### Key ideas
- Device Manager lists every device Windows knows about, grouped by type: Network adapters, Display adapters, Disk drives, and so on.
- A **yellow triangle** means the device has a problem. A **down arrow** means the device is disabled. A device under **Other devices** has no working driver at all.
- Each problem has a numbered **error code** in the device's Properties. Code 10 means the device cannot start, Code 28 means no driver is installed and Code 43 means Windows stopped the device after it reported a problem. Code 52 means Windows cannot verify the driver's digital signature.
- Windows identifies hardware by **hardware IDs** such as `PCI\VEN_8086&DEV_15F3`. It matches those IDs to a driver. Searching a hardware ID is the fastest way to find out what an unknown device is.
- The **Driver** tab of a device shows the provider, date and version, and has the buttons Update Driver, Roll Back Driver, Disable Device and Uninstall Device.

### In practice
- Open it with `devmgmt.msc`, or right-click Start and choose **Device Manager**.
- Use **View > Show hidden devices** to see devices that are not currently connected. Old entries can explain strange behaviour after a hardware change.
- List devices with a problem from PowerShell:
  ```powershell
  Get-CimInstance Win32_PnPEntity |
    Where-Object ConfigManagerErrorCode -ne 0 |
    Select-Object Name, ConfigManagerErrorCode, DeviceID
  ```
- Open a device's **Properties > Events** tab to see when its driver was installed or changed. This often points straight at the update that broke it.

### Common mistakes
- Uninstalling a device with a warning before reading its error code.
- Ignoring **Other devices** because the computer "seems fine".
- Forgetting that a disabled device (down arrow) is not a driver fault. Right-click it and choose Enable device.
- Downloading a driver from a random website instead of the hardware maker or the PC maker.

### Key terms
- **Driver**: software that lets Windows control a hardware device.
- **Device Manager**: the console that lists devices and their drivers and problems.
- **Hardware ID**: a string that identifies a device model so Windows can match a driver.
- **Problem code**: the number Windows gives to explain why a device is not working.

## Lesson 2: Install and update drivers

Most drivers arrive without you doing anything: Windows includes many, and Windows Update supplies more. Sometimes you must install one yourself, for example a chipset or storage driver on a new server, or a vendor driver newer than the one Windows chose.

### Key ideas
- A driver package is a folder with an **INF file** (the instructions), a **catalog (.cat) file** (the digital signature) and the driver files themselves.
- Windows picks the best match for a device by comparing its hardware IDs with the INF files it can see. A match on the exact hardware ID beats a match on a generic **compatible ID**.
- Sources of drivers: the Windows built-in set, Windows Update, and packages from the PC or hardware maker. For servers and business PCs, use the maker's current package and read its release notes.
- **Update Driver** in Device Manager can search automatically or **Browse my computer** for a folder you point to. Pointing it to a folder installs a specific version.
- A newer driver is not always a better one. Test updates on one machine before rolling them out, and keep a note of the version that was working.

### In practice
- Update a driver from a downloaded folder: right-click the device in Device Manager > **Update driver** > **Browse my computer for drivers** > choose the folder.
- Install a package from its INF file from an elevated prompt:
  ```cmd
  pnputil /add-driver "C:\Drivers\NIC\netadapter.inf" /install
  ```
- Check the installed version and date of every driver, which is the first step before and after any change:
  ```powershell
  Get-CimInstance Win32_PnPSignedDriver |
    Where-Object DeviceClass -eq 'NET' |
    Select-Object DeviceName, DriverVersion, DriverDate, Manufacturer
  ```
- On the settings side, optional driver updates appear under **Settings > Windows Update > Advanced options > Optional updates**.

### Common mistakes
- Running a driver installer on a production server in business hours. A network or storage driver can drop the connection or reboot the machine.
- Installing a driver built for a different edition or processor architecture.
- Updating every driver just because an updater tool says it is "out of date".
- Not recording the old version before updating, so there is nothing to go back to.

### Key terms
- **INF file**: the text file that tells Windows how to install a driver.
- **Catalog file**: a signed file that proves the driver files have not been changed.
- **Compatible ID**: a less specific ID that lets Windows use a generic driver when no exact match exists.
- **Driver package**: the INF, catalog and driver files installed together.

## Lesson 3: PnPUtil and the driver store

When you install a driver, Windows copies the whole package into the **driver store**, then installs the device from there. The driver store is why Windows can reinstall a device later without the original disk. **PnPUtil** is the built-in command line tool for managing it.

### Key ideas
- The driver store lives in `C:\Windows\System32\DriverStore\FileRepository`. Do not edit it by hand; use PnPUtil.
- Each package in the store gets a **published name** such as `oem42.inf`. The original file name is kept, but the `oemNN.inf` name is what you use to remove it.
- A driver can be in the store without being used by any device. Several versions of the same driver can sit in the store side by side, and Windows picks the best match.
- PnPUtil needs an **elevated** prompt. Its modern options start with a slash, such as `/enum-drivers`. The older single-letter options (`-i -a`) are deprecated.
- Removing a package from the store does not remove it from a device that is using it, unless you add `/uninstall`. Take care with `/force`.

### In practice
- List every package in the store:
  ```cmd
  pnputil /enum-drivers
  ```
- Add a package to the store and install it on matching devices:
  ```cmd
  pnputil /add-driver "C:\Drivers\NIC\netadapter.inf" /install
  ```
- Show devices that currently have a problem:
  ```cmd
  pnputil /enum-devices /problem
  ```
- Back up all third-party drivers to a folder, useful before a rebuild or a risky change:
  ```cmd
  pnputil /export-driver * C:\DriverBackup
  ```
- Remove an old package from the store:
  ```cmd
  pnputil /delete-driver oem42.inf /uninstall
  ```
- Ask Windows to re-scan for hardware:
  ```cmd
  pnputil /scan-devices
  ```

### Common mistakes
- Deleting a driver package with `/force` while a device still depends on it, which leaves the device with no driver.
- Forgetting to run the prompt as administrator and reading the access-denied message as a driver fault.
- Using the old `-i -a` syntax copied from an old guide.
- Never exporting the working drivers, then having to hunt for them after a rebuild.

### Key terms
- **Driver store**: the protected folder where Windows keeps every installed driver package.
- **PnPUtil**: the command line tool that adds, lists, exports and removes driver packages.
- **Published name**: the `oemNN.inf` name Windows gives a package in the store.
- **Plug and Play (PnP)**: the Windows feature that detects hardware and loads the matching driver.

## Lesson 4: Roll back a bad driver

A driver update can go wrong. Typical signs are a device that suddenly stops working, a blue screen, or slow performance right after an update. Windows keeps the previous driver so you can go back.

{{visual:driver-store-rollback}}

### Key ideas
- **Roll Back Driver** on a device's Driver tab restores the version that was installed before the last update. It is greyed out if there is no earlier version to go back to, and it goes back one step only.
- Establish the timeline before changing anything: when did the problem start, and what changed that day? The device's Events tab and the Windows Update history both help.
- If the device you need is the network card, you may have no internet to download anything. Keep driver backups (`pnputil /export-driver`) or a copy on a USB drive.
- Other ways back: install a known good package from the driver store or from the maker with PnPUtil, use **System Restore** to return to a restore point from before the update, or boot into **Safe Mode** if the bad driver stops Windows from starting.
- To stop Windows Update from putting the bad driver straight back, pause the update, or use the Group Policy setting **Do not include drivers with Windows Updates** (Computer Configuration > Administrative Templates > Windows Components > Windows Update > Manage updates offered from Windows Update). Note this blocks all drivers from Windows Update, so use it with a plan to patch drivers another way.

### In practice
- Roll back in the console: Device Manager > right-click the device > **Properties** > **Driver** tab > **Roll Back Driver**, then give a reason and restart if asked.
- Check the version before and after:
  ```powershell
  Get-CimInstance Win32_PnPSignedDriver |
    Where-Object DeviceName -like '*Ethernet*' |
    Select-Object DeviceName, DriverVersion, DriverDate, InfName
  ```
- If rollback is greyed out, install the older package yourself:
  ```cmd
  pnputil /add-driver "C:\DriverBackup\oem12.inf" /install
  ```
  Then in Device Manager use **Update driver > Browse my computer > Let me pick from a list** and choose the older version.
- Confirm the fix with `ipconfig /all` and a ping to the default gateway, then write down the bad version so it is not reinstalled.

### Common mistakes
- Rolling back without noting which version was faulty, then installing it again a week later.
- Fixing the machine but leaving Windows Update free to reinstall the same driver at the next cycle.
- Deleting the device instead of rolling back. This can lose the working driver choice.
- Not testing the roll back. Always confirm the device status and that the service (for example, the network) works.

### Key terms
- **Roll Back Driver**: the Device Manager button that restores the previous driver version.
- **Safe Mode**: a minimal Windows start that loads only basic drivers, used to repair a machine.
- **System Restore**: a feature that returns system files and drivers to an earlier restore point.
- **Known good version**: a driver version you have tested and confirmed works.

## Lesson 5: Driver signing

A driver runs with very high privileges, so a malicious or faulty driver can crash or take over a computer. **Driver signing** is how Windows checks that a driver comes from a known publisher and has not been changed.

### Key ideas
- A signed driver package carries a **digital signature** in its catalog file. Windows checks it against trusted certificates before loading the driver.
- 64-bit Windows requires **kernel-mode drivers** to be signed through Microsoft's programme. Microsoft-signed drivers come through Windows Update or the hardware maker.
- An unsigned or tampered driver is refused, and the device may show **Code 52** ("Windows cannot verify the digital signature").
- **Secure Boot** and **memory integrity** (a core isolation setting) add protection. Memory integrity blocks drivers that are not compatible with it, which can be why an old driver will not load.
- Windows has a **test signing mode** for driver developers. It is not for normal use: it weakens protection and shows a watermark on the desktop.
- Signed does not mean bug-free. A signature proves who published it and that it was not altered, not that it works well.

### In practice
- Check the signing status of the installed drivers:
  ```cmd
  driverquery /si
  ```
- Check a package's signature:
  ```powershell
  Get-AuthenticodeSignature "C:\Drivers\NIC\netadapter.cat" | Format-List Status, SignerCertificate
  ```
  A `Status` of `Valid` means the signature checks out.
- Look at whether a device is signed in its inventory:
  ```powershell
  Get-CimInstance Win32_PnPSignedDriver |
    Where-Object { -not $_.IsSigned } |
    Select-Object DeviceName, DriverVersion, Manufacturer
  ```
- Download drivers only from the hardware maker or PC maker, and compare the published version with the one you installed.

### Common mistakes
- Turning off driver signature enforcement or enabling test signing to "make a driver install" on a production machine.
- Trusting a driver because it is signed without checking who the publisher is.
- Ignoring Code 52 and installing a different unsigned file from a forum.
- Turning off memory integrity to make an old driver work, instead of replacing the driver.

### Key terms
- **Driver signing**: attaching a digital signature that proves who published a driver and that it is unchanged.
- **Kernel-mode driver**: a driver that runs with full system privileges and must be signed on 64-bit Windows.
- **Test signing mode**: a developer option that lets unsigned drivers load, and should stay off.
- **Memory integrity**: a Windows security feature that blocks incompatible or unsafe drivers.
