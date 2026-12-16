# Module 34: Windows Deployment

This module is about installing Windows on many computers without touching each one: network boot with WDS, captured and sysprepped images, servicing images offline with DISM, and unattended setup.

## Lesson 1: WDS and PXE boot

Installing Windows from a USB stick works for one laptop. For twenty, you want the laptops to fetch the installer over the network. **Windows Deployment Services (WDS)** is the Windows Server role that serves boot and install images to computers that start with **PXE** (Preboot Execution Environment): a network card's built-in ability to ask the network for something to boot.

### Key ideas
- A PXE client with no operating system sends a broadcast. A **DHCP** server gives it an IP address, and the **WDS** server answers with a boot file. The client downloads it and starts **Windows PE**, a small temporary Windows.
- Two kinds of image live on a WDS server. A **boot image** (`boot.wim`) is the Windows PE that starts the client and runs Setup. An **install image** (`install.wim`) is the Windows that gets installed.
- WDS needs an **image store** folder (the `RemoteInstall` folder) on an NTFS volume that is not the system drive.
- WDS can run alongside DHCP on the same server or on a different one. PXE uses UDP port 67 and 68 for DHCP, UDP 69 for TFTP, and UDP 4011 for the WDS conversation.
- The client and server must be on the same network, or the router must forward the PXE requests. A common fix is an IP helper address on the router that points at both the DHCP and WDS servers.
- Microsoft has announced that WDS is deprecated and points newer deployments toward other tools such as Microsoft Configuration Manager and Windows Autopilot. WDS still teaches how network deployment works and is still common in existing environments.

### In practice
- Install the role and its tools:
  ```powershell
  Install-WindowsFeature WDS -IncludeManagementTools
  ```
- Initialize the server and choose the image store:
  ```cmd
  wdsutil /Initialize-Server /RemInst:"D:\RemoteInstall"
  ```
- Add a boot image and an install image from the Windows installation media (drive `E:` here):
  ```powershell
  Import-WdsBootImage -Path "E:\sources\boot.wim"
  Import-WdsInstallImage -Path "E:\sources\install.wim" -ImageGroup "Windows 11"
  ```
- Start the service and check it:
  ```powershell
  Start-Service WDSServer
  Get-WdsBootImage
  ```
- On the laptop, start it and press the key shown for network boot (often F12), then pick the boot image.

### Common mistakes
- Putting the image store on the `C:` drive, which WDS warns against.
- Forgetting that PXE does not cross a router without an IP helper or DHCP options.
- Adding an install image but no boot image, so the client has nothing to start from.
- Testing on a laptop whose firmware boots from USB or disk first.

### Key terms
- **PXE**: network boot, built into the network card's firmware.
- **WDS**: the Windows Server role that serves images over the network.
- **Windows PE**: a minimal Windows used to run Setup or capture tools.
- **Boot image / install image**: the starter system and the operating system to install.

## Lesson 2: Capture and customize images

A **standard image** is a Windows installation set up the way your company wants every laptop: the right apps, updates and settings. You build it once on a **reference computer**, capture it into a `.wim` file, and apply that file to every new machine.

### Key ideas
- A **WIM** (Windows Imaging Format) file stores a file-based image of a disk. One WIM can hold several images, each with an **index** number.
- A **reference computer** is a clean machine (often a virtual machine) where you install Windows, the standard apps and all updates.
- Keep the reference image **small and generic**. Install what everyone needs. Do not add personal files, user data or software only one department uses.
- A **thin image** has Windows and few extras, with apps installed afterwards. A **thick image** has everything baked in. Thick images deploy fast but go out of date sooner.
- **Audit mode** lets you customize Windows without creating a user profile. Press Ctrl+Shift+F3 at the first setup screen (the region screen) to enter it.
- Capture from outside the running system, using Windows PE, so no files are in use. WDS can also create a **capture image** that does this for you.
- An **answer file** (`unattend.xml`) supplies the answers to Setup's questions, so installs need no one at the keyboard. You build one with the Windows System Image Manager from the Windows ADK.

### In practice
- Look inside a WIM file:
  ```cmd
  dism /Get-ImageInfo /ImageFile:D:\Images\standard.wim
  ```
- From Windows PE, with the reference disk as `C:`, capture it:
  ```cmd
  dism /Capture-Image /ImageFile:D:\Images\standard.wim /CaptureDir:C:\ /Name:"HQ Standard" /Compress:max
  ```
- Apply an image to a blank disk (prepared with `diskpart`) from Windows PE, with the new Windows partition as `W:`:
  ```cmd
  dism /Apply-Image /ImageFile:D:\Images\standard.wim /Index:1 /ApplyDir:W:\
  ```
- Add the captured file to the WDS server as an install image:
  ```powershell
  Import-WdsInstallImage -Path "D:\Images\standard.wim" -ImageGroup "HQ Laptops"
  ```

### Common mistakes
- Capturing an image without running Sysprep first (the next lesson), so every laptop shares one computer identity.
- Leaving personal files, saved passwords or test accounts on the reference machine.
- Not recording what is in the image and when it was built.
- Never rebuilding the image, so new laptops start months behind on updates.

### Key terms
- **WIM**: a file-based disk image format that can hold several images.
- **Reference computer**: the machine you build the standard setup on.
- **Audit mode**: a setup mode for customizing Windows before a user account exists.
- **Answer file**: an XML file that answers Setup's questions automatically.

## Lesson 3: Sysprep

Every Windows installation has a unique **security identifier (SID)** for the computer and other machine-specific details. If you copy one installed Windows to twenty laptops unchanged, they all share that identity, which breaks domain joins and updates. **Sysprep** (System Preparation Tool) removes the machine-specific data so the image can start fresh on each laptop.

### Key ideas
- Sysprep **generalizes** an installation: it strips the computer name, the computer SID, and other unique data, so each deployed machine builds its own on first start.
- Run it **before** you capture the image, never after. A generalized machine shuts down and must not boot into Windows again before capture, or it is no longer generalized.
- The main options are `/generalize` (strip unique data), `/oobe` (start at the first-run setup screens next time) and `/shutdown` (power off when done).
- After deployment the computer runs **specialize** and then **OOBE** (Out-of-Box Experience, the setup screens where the user picks a region, a name and an account).
- Sysprep has limits. It does not work on a machine that was upgraded from an older version of Windows, and some apps installed from the Microsoft Store for a single user can make it fail. Remove or fix them first.
- If Sysprep fails, the reason is in its log files in `C:\Windows\System32\Sysprep\Panther`, mainly `setuperr.log` and `setupact.log`.
- Do not Sysprep your own working computer or a domain-joined production server. It is for reference machines.

### In practice
- Open an elevated command prompt on the reference machine and run:
  ```cmd
  C:\Windows\System32\Sysprep\sysprep.exe /generalize /oobe /shutdown
  ```
- Use an answer file so OOBE runs without questions:
  ```cmd
  C:\Windows\System32\Sysprep\sysprep.exe /generalize /oobe /shutdown /unattend:C:\unattend.xml
  ```
- When the machine has shut down, boot it into Windows PE and capture it with DISM (the previous lesson).
- If Sysprep stops with an error, read the end of the error log:
  ```powershell
  Get-Content C:\Windows\System32\Sysprep\Panther\setuperr.log -Tail 20
  ```

### Common mistakes
- Capturing the image without generalizing it, then wondering why machines clash on the domain.
- Letting the reference machine start Windows again after Sysprep and then capturing it anyway.
- Joining the reference machine to the domain before capture. Join machines after deployment.
- Running Sysprep on a machine with pending updates or a failed install, and getting an error with no clear cause.

### Key terms
- **Sysprep**: the tool that prepares a Windows installation to be imaged.
- **Generalize**: strip the machine-specific identity from an installation.
- **SID**: the security identifier that identifies a computer or account.
- **OOBE**: the first-run setup screens on a new or generalized Windows.

## Lesson 4: Service images with DISM

An image goes stale. New updates, a new driver for a new laptop model, or a missing feature all mean the image needs changing. Rebuilding from scratch takes hours. **DISM** (Deployment Image Servicing and Management) lets you change an image file directly, without installing it.

### Key ideas
- DISM works on **offline images** (a `.wim` file you mount into a folder) and on the **online** running Windows.
- To change an offline image, you **mount** it to an empty folder, make changes, then **unmount** it and **commit** the changes. If you unmount without committing, your changes are thrown away.
- Typical servicing jobs are: adding **drivers**, adding **update packages** (`.msu` or `.cab` files), enabling or disabling **Windows features**, and listing what the image contains.
- A mounted image that was not unmounted cleanly (after a crash or reboot) can be left in a bad state. `dism /Cleanup-Wim` clears these.
- DISM can also repair the running Windows: `/Online /Cleanup-Image /RestoreHealth` replaces damaged system files using Windows Update or a source you give it.
- The Windows PowerShell module has matching cmdlets such as `Mount-WindowsImage` and `Add-WindowsDriver`. They do the same work as the DISM commands.

### In practice
- Mount an image, add a driver folder and a feature, then save:
  ```cmd
  mkdir C:\Mount
  dism /Mount-Image /ImageFile:D:\Images\standard.wim /Index:1 /MountDir:C:\Mount
  dism /Image:C:\Mount /Add-Driver /Driver:D:\Drivers /Recurse
  dism /Image:C:\Mount /Enable-Feature /FeatureName:NetFx3 /All /Source:E:\sources\sxs /LimitAccess
  dism /Unmount-Image /MountDir:C:\Mount /Commit
  ```
  The .NET Framework 3.5 files are not stored in the image, so the command points `/Source` at the `sources\sxs` folder of the installation media (drive E: here) and `/LimitAccess` stops DISM from trying Windows Update.
- Add an update package to a mounted image:
  ```cmd
  dism /Image:C:\Mount /Add-Package /PackagePath:D:\Updates\update.msu
  ```
- The same job in PowerShell:
  ```powershell
  Mount-WindowsImage -ImagePath D:\Images\standard.wim -Index 1 -Path C:\Mount
  Add-WindowsDriver -Path C:\Mount -Driver D:\Drivers -Recurse
  Dismount-WindowsImage -Path C:\Mount -Save
  ```
- Repair the running Windows:
  ```cmd
  dism /Online /Cleanup-Image /RestoreHealth
  ```

### Common mistakes
- Unmounting with `/Discard`, or forgetting `/Commit`, and losing the changes.
- Mounting into a folder that is not empty.
- Working on the only copy of the image. Keep a backup of the `.wim` first.
- Adding an update that does not match the image's Windows version, so DISM rejects it.

### Key terms
- **DISM**: the tool that services Windows images, offline or online.
- **Mount**: attach a WIM image to a folder so you can change it.
- **Commit**: save the changes made to a mounted image when you unmount it.
- **Driver package**: files that let Windows work with a piece of hardware.

## Lesson 5: Provisioning packages

Sometimes a full image is more than you need. A laptop arrives with Windows already on it, and you only want to name it, join it to the company, set up Wi-Fi and install a couple of apps. A **provisioning package** does that: a small file you apply to a device that is already running Windows.

### Key ideas
- A provisioning package has the extension `.ppkg`. It carries settings and can include apps, certificates, Wi-Fi profiles and a device name.
- You create one with **Windows Configuration Designer**, a free tool from Microsoft (available from the Microsoft Store and in the Windows ADK).
- Packages can be applied during **OOBE** by plugging in a USB drive holding the package, or later from the Settings app or PowerShell.
- A package **configures** a device. An image **replaces** the operating system. Use a package when the OS on the device is acceptable, and an image when you need a standard operating system build.
- Packages suit small and remote deployments, where you cannot run a deployment server. Larger organizations often move to cloud management such as Windows Autopilot with Microsoft Intune.
- A package can contain secrets, such as a Wi-Fi password or a join token. Protect the file, and set it to expire where the tool allows.

### In practice
- Apply a package from PowerShell on the device, in an elevated window:
  ```powershell
  Install-ProvisioningPackage -PackagePath "D:\HQ-Laptop.ppkg" -QuietInstall
  ```
- List the packages already applied:
  ```powershell
  Get-ProvisioningPackage
  ```
- Or in the Settings app, go to Accounts, then Access work or school, then Add or remove a provisioning package.
- During first-run setup, put the USB drive with the package in the laptop. Windows offers to apply it.

### Common mistakes
- Treating a package as an image and expecting it to remove or rebuild what is already on the machine.
- Leaving a package with a Wi-Fi password or join credentials on a shared drive.
- Building one package for every department instead of a base package plus small extras.
- Not testing the package on a clean machine before using it on twenty.

### Key terms
- **Provisioning package (.ppkg)**: a file of settings and apps applied to a running Windows device.
- **Windows Configuration Designer**: the tool that builds provisioning packages.
- **OOBE**: the first-run setup screens, where a package can be applied.
- **Autopilot**: Microsoft's cloud service for setting up new devices without imaging.
