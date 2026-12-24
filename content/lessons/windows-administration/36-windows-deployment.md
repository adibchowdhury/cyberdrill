# Module 36: Windows Deployment

This module is about installing Windows on many computers without touching each one: network boot with WDS, captured and sysprepped images, servicing images offline with DISM, and unattended setup.

## Lesson 1: WDS and PXE boot

Installing Windows from a USB stick works for one laptop. It stops working when twenty new laptops arrive on Monday and each one needs the same installation. This lesson follows one such job: Harbor Accounting, a small firm, has a server called DEPLOY01 and twenty identical laptops that have empty disks. You will learn how a laptop with nothing installed can ask the network for an installer, what the server must provide to answer it, and how to set that server up. By the end you should be able to explain every step of a network boot and build a working Windows Deployment Services server for a lab.

### The problem: a computer with no operating system

A new laptop has no operating system, so it cannot ask for one the way a normal computer asks for a web page. Whatever it uses to ask must already be built into the hardware. Almost every network card contains exactly that: a small piece of firmware called **PXE**, short for Preboot Execution Environment. PXE gives a computer just enough ability to get an IP address, find a server on the network and download one small file to start from. You switch it on in the firmware setup screen, and most laptops let you pick "network boot" from a one-time boot menu, often by pressing F12 or a similar key at power-on.

PXE only knows how to download a starter file. It cannot install Windows itself. So the real work is done by what the server sends back, and that is the job of **Windows Deployment Services (WDS)**, a Windows Server role that answers PXE requests and serves the files needed to install Windows over the network.

### What happens when a laptop boots from the network

Follow the steps in the diagram, with one of Harbor's laptops and DEPLOY01.

{{visual:wds-pxe-boot}}

First, the laptop's PXE firmware broadcasts a request to the local network: "I am a computer with no operating system, who can help me?" It has no IP address yet, so it relies on **DHCP**, the service that hands out IP addresses automatically. The DHCP server gives the laptop an address, for example 192.168.10.57. WDS then answers with the name of a boot file and where to fetch it. The file is downloaded using **TFTP**, a very simple file transfer protocol that fits inside PXE's limited abilities.

That boot file starts a **boot image**. A boot image is a small, temporary copy of Windows called **Windows PE** (Preinstallation Environment). Windows PE runs entirely in memory, has a basic command line and network and disk drivers, and exists to run tools such as Windows Setup. It is the stage between "empty laptop" and "installer running". Once Windows PE is running, it connects to DEPLOY01, shows the technician a menu of operating systems, and starts Setup for the one chosen.

The operating system offered in that menu is the **install image**. It is a large file named `install.wim` that holds a complete Windows installation. So the server holds two kinds of image: the boot image starts the installation, and the install image is the Windows that ends up on the disk. Mixing these up is the most common beginner confusion. A server with install images but no boot image has nothing to give a laptop that is trying to start.

### What the network has to provide

PXE only works if the laptop can reach both a DHCP server and the WDS server. On a small network they sit on the same segment, so the broadcast simply reaches them. Broadcasts do not cross routers, however. If the laptops are on a different network from DEPLOY01, the router must forward the request. The usual fix is an **IP helper address** (also called a DHCP relay): a router setting that sends DHCP broadcasts on to named servers. The helper must point at the DHCP server and at the WDS server, because the laptop needs an answer from both.

Firewalls matter too, because several protocols are involved. DHCP uses UDP ports 67 and 68, TFTP uses UDP port 69, and the WDS conversation uses UDP port 4011. The server also needs the files themselves to be reachable, so it keeps them in a folder called the **image store**, named `RemoteInstall` by convention. WDS requires this folder to be on an NTFS volume, and Microsoft recommends it is not on the same volume as the operating system, so a large file copy cannot fill the system drive. If DHCP and WDS run on the same server, you must tell WDS not to compete for DHCP's ports and to add the PXE marker to DHCP replies. The WDS properties have a DHCP tab with the two options for this. A WDS server can also join Active Directory, which lets it create computer accounts and is the mode Microsoft recommends for most uses.

### The state of WDS today

Before you build one, you should know where WDS stands, because many guides are out of date. Microsoft has deprecated it. The WDS role, its tools and its PXE function are listed as deprecated beginning with Windows Server 2028, and Microsoft tells administrators to plan a move to other tools such as Microsoft Configuration Manager. Deprecated means it still works today but is on its way out.

There is also a change that affects what you can deploy. Workflows that boot from the `boot.wim` file on Windows 11 or recent Windows Server installation media are blocked, so you cannot import that file and deploy Windows 11 as older guides show. PXE booting itself still works, and you can still use a custom boot image, which is how Configuration Manager does it. Separately, from the April 2026 update, WDS does not support hands-free deployment by default, which is the mode where a client installs without anyone choosing from the menu. Microsoft published hardening guidance for this, so read it before turning that mode back on. WDS is still worth learning because it shows clearly how network deployment works and because many existing networks still run it, but treat it as the way to understand the process, not as the thing to build a new company standard on.

### In practice

Harbor's administrator builds DEPLOY01 in these steps. First, install the role and its management tools from an elevated PowerShell window. This adds the WDS feature and the console you use to manage it.

```powershell
Install-WindowsFeature WDS -IncludeManagementTools
```

Next, initialize the server. This creates the image store and prepares the service. `/RemInst` sets the folder, and it must be a local path.

```cmd
wdsutil /Initialize-Server /RemInst:"D:\RemoteInstall"
```

Then add a boot image and an install image. The paths below use drive `E:` for mounted installation media for a supported version, and the install image group is simply a folder name in the WDS console.

```powershell
Import-WdsBootImage -Path "E:\sources\boot.wim"
Import-WdsInstallImage -Path "E:\sources\install.wim" -ImageGroup "Windows Server"
```

Start the service and confirm it has the images:

```powershell
Start-Service WDSServer
Get-WdsBootImage
Get-WdsInstallImage
```

If `Get-WdsBootImage` prints the image name, the server is ready. On the laptop, press the network boot key, choose the boot image from the menu, and Setup starts. If the laptop shows "PXE-E53: No boot filename received" or just times out, the problem is almost always between the laptop and the server: no DHCP answer, no router forwarding, or WDS not listening. Check these in order: does the laptop get an IP address, does the helper address point at both servers, is the `WDSServer` service running.

### Common mistakes

- Putting the image store on the `C:` drive, which WDS warns against.
- Forgetting that PXE does not cross a router without an IP helper or DHCP options.
- Adding an install image but no boot image, so the client has nothing to start from.
- Importing the installation media's `boot.wim` for Windows 11, which Microsoft blocks, instead of using a custom boot image.
- Testing on a laptop whose firmware boots from USB or disk first.

### Key ideas

- A PXE client with no operating system broadcasts a request. DHCP gives it an address, WDS names a boot file, and the client downloads it with TFTP and starts Windows PE.
- A boot image (`boot.wim`) is the Windows PE that runs Setup. An install image (`install.wim`) is the Windows that gets installed. A server needs both.
- The image store is the `RemoteInstall` folder, on an NTFS volume that is not the system drive.
- PXE uses UDP 67 and 68 for DHCP, UDP 69 for TFTP and UDP 4011 for WDS. Across routers, an IP helper must point at both DHCP and WDS.
- WDS is deprecated, Windows 11 media `boot.wim` is blocked, and hands-free deployment is off by default since April 2026.

### Key terms

- **PXE**: network boot, built into the network card's firmware.
- **WDS**: the Windows Server role that serves images over the network.
- **Windows PE**: a minimal Windows, run from memory, used to start Setup or capture tools.
- **Boot image / install image**: the starter system and the operating system to install.
- **Image store**: the `RemoteInstall` folder where WDS keeps its images.
- **IP helper address**: a router setting that forwards DHCP broadcasts to chosen servers.

## Lesson 2: Capture and customize images

Once Harbor Accounting's laptops can boot from the network, the next question is what to install on them. Installing Windows from the plain installation media gives twenty laptops with no office software, no printer, no security settings and months of missing updates. Someone would then spend a day on each one. This lesson shows how to do all that work once, save the result as a file, and apply it to every laptop. You will learn what a Windows image file is, how to build a good reference computer, and how to capture and apply an image with DISM.

### What an image is

An **image** here means a file that holds a complete copy of a Windows installation, taken file by file. Windows uses the **WIM** format (Windows Imaging Format) for this. A WIM is not a disk copy, so it does not care how big the original disk was, and it stores each file once even if several images contain it. One WIM file can hold several images. Each has a number called its **index**, starting at 1, and a name. Windows installation media works like this: the `install.wim` on a Windows Server disc holds several editions, each at its own index.

The idea of a **standard image** follows from this. Instead of installing from media and configuring each machine, you configure one machine as you want every machine to be, capture it into a WIM, and apply that WIM to every new computer. Every laptop starts identical, and rebuilding one that goes wrong takes minutes.

### Building the reference computer

The machine you configure first is the **reference computer**. Harbor's administrator uses a virtual machine called REF01, which is better than a physical laptop because it has no hardware-specific drivers mixed in and can be rolled back with a checkpoint if something goes wrong. The process is to install Windows from the media, install all current updates, then add what everybody needs, such as the office suite, the PDF reader and the company's security agent.

Deciding what goes in is the main skill. A **thick image** has everything baked in. It deploys quickly, but any update to one application means rebuilding the image. A **thin image** has Windows, updates and little else, and applications are installed afterwards by other means. Thin images stay current longer and are easier to maintain, while thick images suit places with slow networks or no management system. Whichever you choose, keep the image generic. Do not put personal files, saved passwords, test accounts or software that only one department uses on the reference machine, because every laptop will inherit them.

### Customizing without creating a profile

When you customize a normal Windows installation you end up signed in as a user, and that user's profile, with its desktop settings and history, becomes part of the machine. For an image you do not want that. **Audit mode** is a special state that lets you work as the built-in administrator before any user account exists. At the first setup screen after installation, the one where you choose your region, press Ctrl+Shift+F3. Windows restarts into audit mode, shows the System Preparation Tool window, and lets you install drivers, applications and settings. Each restart brings you back to audit mode until you finish.

Avoid installing or updating Microsoft Store apps in audit mode. Apps updated through the Store become tied to a user, and Microsoft documents that this makes the next step, Sysprep, fail. We cover Sysprep in the next lesson. For now, treat it as the step that removes the machine's identity so the image is safe to copy.

### Capturing and applying the image

Capturing means copying the contents of the reference machine's Windows partition into a WIM. You do this from outside the installed system, because a running Windows has files open and changing. The usual way is to boot the reference machine into Windows PE, the same small environment from the previous lesson, and run DISM from there. WDS can also create a **capture image**, a boot image that does this for you.

In Windows PE the disk letters may differ from what you saw in Windows, so check them with `diskpart` first. If the reference Windows partition is `C:` and a second disk or network share `D:` has space, this command captures it:

```cmd
dism /Capture-Image /ImageFile:D:\Images\standard.wim /CaptureDir:C:\ /Name:"HQ Standard" /Compress:max
```

`/ImageFile` is the WIM to create, `/CaptureDir` is the folder tree to copy, `/Name` is the label stored in the image, and `/Compress:max` trades capture time for a smaller file. Verify the result by listing what is inside:

```cmd
dism /Get-ImageInfo /ImageFile:D:\Images\standard.wim
```

To deploy, the target laptop boots into Windows PE, the disk is partitioned, and DISM applies the image to the new Windows partition. Applying copies the files, but the laptop still needs boot files so the firmware can find Windows. Microsoft's `bcdboot` tool writes them. A typical UEFI sequence after `diskpart` has created an EFI system partition `S:` and a Windows partition `W:` is:

```cmd
dism /Apply-Image /ImageFile:D:\Images\standard.wim /Index:1 /ApplyDir:W:\
bcdboot W:\Windows /s S: /f UEFI
```

Finally, to make the image available through WDS so laptops can pull it over the network, import it as an install image.

### Answering Setup's questions automatically

Even with an image, a laptop's first start asks questions: region, keyboard, computer name, account. An **answer file**, usually named `unattend.xml`, supplies these answers so nobody has to sit at the keyboard. You write one with **Windows System Image Manager**, a tool in the Windows Assessment and Deployment Kit (ADK) that reads the image and shows you only valid settings. The answer file is what turns "mostly automatic" into hands-off installs, and the same answer file can be passed to Sysprep.

### In practice

Harbor's administrator checks the finished file before relying on it. `/Get-ImageInfo` lists each index with its name and size, which tells you the capture contains what you expect. Then the image goes into WDS:

```powershell
Import-WdsInstallImage -Path "D:\Images\standard.wim" -ImageGroup "HQ Laptops"
```

The most useful habit is to write down what is in each image and when it was built, for example in a text file next to the WIM. In six months nobody remembers which version of the PDF reader is inside. Rebuild the image whenever a large batch of updates arrives, so new laptops do not begin months behind.

### Common mistakes

- Capturing an image without running Sysprep first (the next lesson), so every laptop shares one computer identity.
- Leaving personal files, saved passwords or test accounts on the reference machine.
- Updating Microsoft Store apps in audit mode, which makes Sysprep fail.
- Applying an image without writing the boot files with `bcdboot`, so the laptop cannot start.
- Not recording what is in the image and when it was built, or never rebuilding it.

### Key ideas

- A WIM is a file-based image that can hold several images, each with an index and a name.
- A reference computer, ideally a virtual machine, is built clean, updated and customized once.
- Thin images keep fewer applications in the image and stay current longer. Thick images deploy fast but age quickly.
- Audit mode (Ctrl+Shift+F3 at the first setup screen) lets you customize before a user profile exists.
- Capture from Windows PE with `dism /Capture-Image`, apply with `dism /Apply-Image`, then run `bcdboot`. An `unattend.xml` answers Setup's questions.

### Key terms

- **WIM**: a file-based disk image format that can hold several images.
- **Index**: the number that identifies one image inside a WIM.
- **Reference computer**: the machine you build the standard setup on.
- **Thick / thin image**: an image with many applications baked in, or with few.
- **Audit mode**: a setup mode for customizing Windows before a user account exists.
- **Answer file**: an XML file (`unattend.xml`) that answers Setup's questions automatically.

## Lesson 3: Sysprep

Suppose Harbor Accounting captures REF01 exactly as it is and applies the image to twenty laptops. They all start, and at first everything looks fine. Then the administrator tries to join them to the domain and some of them fail, because twenty computers claim to be the same computer. This lesson explains why that happens, what Sysprep removes to prevent it, and how to run it safely on a reference machine. By the end you should be able to generalize an installation, tell what each Sysprep option does, and read the logs when it refuses.

### Why a copied Windows is a problem

When Windows installs, it gives the computer an identity. Part of that identity is a **security identifier (SID)**, a long unique number that Windows uses to recognize this particular computer and its accounts inside permission lists. There is also the computer name, the list of hardware devices Setup configured, and various unique values stored in the registry. These are fine on the machine where Windows was installed. If you copy that installation to twenty other machines, all twenty share the same identity. Domain joins, update services and anything else that depends on telling computers apart can then misbehave.

Microsoft's own documentation is direct about this: before you deploy a Windows image to new PCs, you have to generalize it, even when the target hardware is identical to the original. Skipping it is not safe because the shared identity is the problem, not the hardware.

### What Sysprep does

**Sysprep**, the System Preparation Tool, is the program that fixes this. It lives in `C:\Windows\System32\Sysprep\sysprep.exe`. Running it with the generalize option **generalizes** the installation: it removes the computer-specific information, including the computer SID, the configured devices and the machine's unique names, so the next start behaves like a first start on new hardware. Note that Sysprep removes the configured devices but not the driver packages themselves, so drivers you added stay in the image.

Think of it as the last step of building the reference image. You install, update and customize in audit mode, then run Sysprep, which shuts the machine down in a clean, identity-free state. That shut-down disk is what you capture. The key rule follows from this: do not let the machine start Windows again before you capture it. If it boots normally, it creates a fresh identity and you are back to an image that needs generalizing.

### The options that matter

You will use a few options constantly. `/generalize` strips the unique data. `/oobe` makes the next start go to **OOBE**, the Out-of-Box Experience, which is the series of first-run setup screens where the user picks region, name and account. `/shutdown` powers the machine off when Sysprep finishes, so you can capture it without it booting. A common combination is all three. The option `/unattend:<file>` hands Sysprep an answer file, so the OOBE screens are answered automatically. If you generalize a virtual hard disk that will be deployed as a VHD on the same hypervisor, Microsoft documents a `/mode:vm` option for that case.

After a generalized image is deployed, the new computer goes through two stages before the user sees a desktop. The **specialize** stage gives it its own identity: a new SID and computer name, drivers for the actual hardware. Then OOBE collects or applies the remaining answers. If you supplied an answer file, none of this needs a person.

### Limits, and why Sysprep fails

Sysprep is strict, and its most frequent failure is the Microsoft Store app problem mentioned in the last lesson. Sysprep requires that every app is provisioned for all users, but updating an app from the Store ties it to the signed-in user. The log then contains a message that a package was installed for a user, but not provisioned for all users. The fix is to avoid updating Store apps on the reference machine and to remove or properly provision the offending package.

There is also a limit on how often you can use it. Microsoft documents that you can run Sysprep up to 1001 times on one Windows image. In practice this matters when people keep sysprepping and re-customizing the same machine for years, so keep a clean build process rather than an ever-older machine.

When Sysprep stops, it tells you little on screen. The details are in its log files in `C:\Windows\System32\Sysprep\Panther`. The file `setuperr.log` holds the errors and `setupact.log` the full activity, so start at the end of `setuperr.log`.

### When not to run it

Sysprep is for reference machines. Do not run it on your own working computer, a production server or any machine that people use, because it removes the identity the machine depends on. A related rule is to join machines to the domain after deployment, not on the reference machine. Sysprep is not a reliable way to undo a domain join, and a joined reference machine would drag the wrong computer account into every copy. Let the deployed laptops join with their own names.

### In practice

On REF01 in audit mode, once everything is installed and updated, Harbor's administrator opens an elevated command prompt and runs:

```cmd
C:\Windows\System32\Sysprep\sysprep.exe /generalize /oobe /shutdown
```

The machine generalizes and shuts down. To skip the OOBE questions on each laptop, use an answer file made earlier:

```cmd
C:\Windows\System32\Sysprep\sysprep.exe /generalize /oobe /shutdown /unattend:C:\unattend.xml
```

Do not turn REF01 back on. Boot it from Windows PE and capture it with DISM as in the previous lesson. If Sysprep stops with an error, read the end of the error log first:

```powershell
Get-Content C:\Windows\System32\Sysprep\Panther\setuperr.log -Tail 20
```

A typical entry names the offending package. Remove it with `Remove-AppxPackage -AllUsers -Package <full name>` from an elevated prompt, then run Sysprep again. On a virtual machine, take a checkpoint before each attempt and revert to it after a failure, because a failed Sysprep can leave a machine half generalized.

### Common mistakes

- Capturing the image without generalizing it, then wondering why machines clash on the domain.
- Letting the reference machine start Windows again after Sysprep and then capturing it anyway.
- Joining the reference machine to the domain before capture. Join machines after deployment.
- Updating Store apps on the reference machine, and getting a Sysprep failure that names a package.
- Running Sysprep on a machine that people actually use.

### Key ideas

- Every Windows installation has a unique identity, including a SID. Copies must be generalized or they share it.
- Sysprep `/generalize` removes that identity. `/oobe` returns to first-run setup and `/shutdown` powers off so you can capture safely.
- Deployed machines run the specialize stage and then OOBE. An answer file can make this unattended.
- Sysprep logs are in `C:\Windows\System32\Sysprep\Panther`, mainly `setuperr.log`.
- A Windows image can be sysprepped up to 1001 times. It is meant for reference machines only.

### Key terms

- **Sysprep**: the tool that prepares a Windows installation to be imaged.
- **Generalize**: strip the machine-specific identity from an installation.
- **SID**: the security identifier that identifies a computer or account.
- **OOBE**: the Out-of-Box Experience, the first-run setup screens.
- **Specialize**: the stage where a deployed computer gets its own identity and drivers.

## Lesson 4: Service images with DISM

Three months after building the standard image, Harbor Accounting buys ten laptops of a newer model. The image has no driver for the new network card, so the laptops boot into Windows PE and then cannot reach the server. Rebuilding the image from scratch would take most of a day. This lesson shows how to open the image file itself, add the driver, and close it again in a few minutes. You will learn what DISM is, how mounting works, and how to add drivers, updates and features to an image, as well as how DISM repairs a running Windows.

### What DISM is and the two ways it works

**DISM** stands for Deployment Image Servicing and Management. It is a command-line tool, `dism.exe`, included in Windows and in the Windows ADK, that works on Windows images. You have already used it to capture and apply. Its other job is **servicing**: changing the contents of an image without installing it.

DISM works in two modes. In **offline** mode it works on an image file, such as `standard.wim`, that is not running. In **online** mode it works on the Windows that is currently running on the machine. Offline servicing is how you keep images current, and online servicing is how you repair or change a live machine.

### Mount, change, unmount

You cannot edit a file inside a WIM directly, so you **mount** it. Mounting makes the contents of one image in the WIM appear as ordinary folders in an empty directory you choose, for example `C:\Mount`. You then run servicing commands against that folder, and finally **unmount** the image. When you unmount, you choose what happens to your changes: `/Commit` saves them into the WIM, and `/Discard` throws them away. Forgetting the choice is the most common way to lose work, because unmount requires one of the two and Discard is a valid answer to the question.

Because the mount folder looks like a normal Windows folder, it is tempting to open files in it. Avoid keeping Explorer windows or other programs open on the mount folder when you unmount, because open handles make the unmount fail. If a mount is left in a bad state, for example after a crash or restart, `dism /Cleanup-Mountpoints` deletes the leftovers of a corrupted mount. For a mount that has only become inaccessible, `dism /Remount-Image /MountDir:C:\Mount` makes it usable again.

### What you can add to an image

The mounted image accepts a few kinds of change. **Drivers** are the files that let Windows use a piece of hardware, and `/Add-Driver` takes a folder and, with `/Recurse`, everything under it. **Update packages** are the monthly Windows updates, which arrive as `.msu` or `.cab` files; `/Add-Package` installs them. **Features** are optional parts of Windows, such as the .NET Framework 3.5. `/Enable-Feature` turns one on. Some features keep their files outside the image. .NET 3.5 is one, so you point DISM at the `sources\sxs` folder of the installation media with `/Source`, and add `/LimitAccess` so DISM does not try to download the files from Windows Update.

An update must match the image. A package built for another version of Windows, or one that needs an earlier update first, is rejected. Add the packages in the order Microsoft lists them, and check the result with `/Get-Packages`.

### The PowerShell equivalents

The Windows PowerShell DISM module does the same work with cmdlets. `Mount-WindowsImage` mounts, `Add-WindowsDriver` adds drivers, `Add-WindowsPackage` adds updates, and `Dismount-WindowsImage -Save` commits while `-Discard` throws away. The parameters have different names, so `/MountDir` becomes `-Path` and `/ImageFile` becomes `-ImagePath`, but the logic is identical: mount, change, then save or discard. Choose whichever you prefer. The cmdlets are easier inside scripts because they return objects, while the `dism` commands are what you will find in most documentation and in Windows PE, where PowerShell is not always present.

### Checking and slimming the result

After servicing, confirm that the change landed before you capture a new generation of laptops. While the image is still mounted, `dism /Image:C:\Mount /Get-Drivers` lists the third-party drivers in it and `dism /Image:C:\Mount /Get-Packages` lists installed updates, so you can check that the new network driver and the latest update are really there. Each commit also leaves the WIM a little larger and less tidy, because replaced files are kept inside it. Exporting the image into a new file with `dism /Export-Image` copies only what is still in use, which shrinks the file and is a sensible last step before you publish the image to your deployment server.

### Repairing the running Windows

The same tool repairs a live system. `dism /Online /Cleanup-Image /RestoreHealth` scans the component store, the place where Windows keeps the original versions of its system files, and replaces damaged ones. By default it fetches replacements from Windows Update. If the machine cannot reach Windows Update, you supply a source with `/Source` and add `/LimitAccess`. Running `sfc /scannow` afterwards then repairs system files from the repaired store. The two tools work together: DISM fixes the store, and SFC fixes the files from it.

### In practice

Harbor's administrator mounts the standard image, adds the driver folder supplied by the laptop maker, and commits:

```cmd
mkdir C:\Mount
dism /Mount-Image /ImageFile:D:\Images\standard.wim /Index:1 /MountDir:C:\Mount
dism /Image:C:\Mount /Add-Driver /Driver:D:\Drivers /Recurse
dism /Unmount-Image /MountDir:C:\Mount /Commit
```

`/Index:1` selects the first image in the WIM, `/MountDir` is the empty folder to mount into, and `/Image:C:\Mount` tells later commands to act on the mounted image instead of the running system. To add a monthly update and .NET 3.5 before unmounting:

```cmd
dism /Image:C:\Mount /Add-Package /PackagePath:D:\Updates\update.msu
dism /Image:C:\Mount /Enable-Feature /FeatureName:NetFx3 /All /Source:E:\sources\sxs /LimitAccess
```

The same driver job in PowerShell:

```powershell
Mount-WindowsImage -ImagePath D:\Images\standard.wim -Index 1 -Path C:\Mount
Add-WindowsDriver -Path C:\Mount -Driver D:\Drivers -Recurse
Dismount-WindowsImage -Path C:\Mount -Save
```

Copy the `.wim` before you start. Servicing changes the only copy, and a failed unmount can leave it unusable. To repair a running laptop:

```cmd
dism /Online /Cleanup-Image /RestoreHealth
```

### Common mistakes

- Unmounting with `/Discard`, or forgetting `/Commit`, and losing the changes.
- Mounting into a folder that is not empty.
- Working on the only copy of the image. Keep a backup of the `.wim` first.
- Adding an update that does not match the image's Windows version, so DISM rejects it.
- Leaving programs open on the mount folder, so the unmount fails.

### Key ideas

- DISM works on offline images (a WIM) and on the online running system.
- To service an offline image you mount it to an empty folder, change it, then unmount it with `/Commit` to save or `/Discard` to throw the changes away.
- Typical jobs are adding drivers, update packages and features, and `dism /Cleanup-Mountpoints` clears the leftovers of a corrupted mount.
- PowerShell has matching cmdlets such as `Mount-WindowsImage` and `Add-WindowsDriver`.
- `dism /Online /Cleanup-Image /RestoreHealth` repairs the running Windows from Windows Update or a source you give.

### Key terms

- **DISM**: the tool that services Windows images, offline or online.
- **Mount**: attach a WIM image to a folder so you can change it.
- **Commit**: save the changes made to a mounted image when you unmount it.
- **Driver package**: files that let Windows work with a piece of hardware.
- **Component store**: the place where Windows keeps the original copies of its system files.

## Lesson 5: Provisioning packages

Not every deployment needs an image. Suppose a Harbor Accounting employee working from a branch office receives a new laptop straight from the manufacturer. Windows is already installed and works. All the company wants is to name the laptop, connect it to the office Wi-Fi, enroll it in management and install one application. Capturing, servicing and shipping an image for that would be far more work than the job needs. This lesson teaches the lighter tool for the job: the provisioning package. You will learn what it contains, how to build and apply one, and how to decide between a package, an image and the cloud-based approach.

### What a provisioning package is

A **provisioning package** is a single file with the extension `.ppkg` that holds a collection of configuration settings. You apply it to a computer that is already running Windows, and the settings are applied in a few minutes. Microsoft describes it as a way to configure devices without imaging, and says it suits small and medium businesses with deployments from tens to a few hundred computers.

The difference from an image is the key idea of this lesson. An image **replaces** the operating system with a copy of one you built. A package **configures** the operating system that is already there. The laptop keeps the Windows the manufacturer installed, and the package adds the changes on top. That means a package cannot remove or rebuild what is on the machine, and it cannot give you a standard operating system build, but it needs no deployment server, no network boot and no reference machine.

### What a package can configure

The Windows Configuration Designer wizards cover the common cases. For a desktop, a package can set the device name, change the Windows edition with a product key, connect to a Wi-Fi network, create a local administrator account, join the device to Active Directory or Microsoft Entra ID, include certificates and install applications. It can also enroll the device into mobile device management (MDM), the system that lets a company configure and control devices remotely. Microsoft's page lists several MDM services but notes that using a provisioning package for autoenrollment into Microsoft Intune is not supported, so check the current guidance before you plan an Intune enrollment this way. For more control, the advanced editor lets you set individual policies and add classic desktop applications and Universal Windows Platform apps.

A package does not need the laptop to be online when it is applied, which is useful for remote offices. It can be carried on a USB drive, attached to an email, downloaded from a network share or even embedded in an NFC tag or barcode.

### Building a package

You build packages with **Windows Configuration Designer**, a free Microsoft app. You install it from the Microsoft Store, and it is also part of the Windows ADK. You open it, choose a project type, such as provisioning a desktop device, and answer the wizard's questions: the device name, the Wi-Fi network, the accounts, any applications. At the end you export the project, and it writes the `.ppkg` file. A good device name uses a pattern, since Windows Configuration Designer can add a random or serial-number part so that twenty laptops do not all get the same name.

Plan the package like a small project. Keep one base package for settings that apply to every device and small extra packages for departments, because one giant package for everyone becomes hard to test and hard to change. Always test a new package on a clean machine first, because a package that fails halfway on twenty laptops costs more time than the package saved.

### Applying a package

There are three common ways to apply one. During first-run setup, you plug in a USB drive holding the package, and Windows offers to apply it when it detects the file. On a running machine, you open the Settings app, go to Accounts, then Access work or school, and choose Add or remove a provisioning package. Or an administrator runs a command in an elevated PowerShell window.

```powershell
Install-ProvisioningPackage -PackagePath "D:\HQ-Laptop.ppkg" -QuietInstall
```

`-PackagePath` names the file and `-QuietInstall` runs without prompts. Microsoft documents this cmdlet as supported on Windows 11 client only, so on other versions use Settings or the USB route. Afterwards `Get-ProvisioningPackage` lists the packages that have been applied. Packages change the real configuration of the device and not every change can be reversed, so test on a spare machine rather than a live one.

### Treat a package as a secret

A package can contain a Wi-Fi password, an account password or a token that lets a device join your organization. Anyone who gets the file can read what is inside or apply it to a device you did not intend. Keep packages off shared drives and out of email where you can, use short-lived tokens where the tool allows them, and delete old packages when they are no longer needed. This is the same care you would give a password list.

### Choosing between a package, an image and Autopilot

Choose by how much control you need and how many devices you have. A package suits a small number of devices that already have an acceptable Windows. An image suits a standard operating system build on many machines, as in the earlier lessons. **Windows Autopilot**, with a management service such as Microsoft Intune, suits a larger company that buys devices from the vendor: the device is registered to your organization before it arrives, and the user signs in and the device configures itself over the internet. Lesson 6 covers it. A package is also useful inside those larger setups, for example to get a device enrolled before the management service takes over.

### In practice

For the branch-office laptop, Harbor's administrator builds a package in Windows Configuration Designer with the name pattern, the Wi-Fi profile and the account settings, saves it as `HQ-Laptop.ppkg` and copies it to a USB drive. When the employee first turns on the laptop, the employee plugs in the USB drive and accepts the prompt. If the package must be applied to a laptop already in use, the commands above do the job. Afterwards, check it worked:

```powershell
Get-ProvisioningPackage
hostname
```

`Get-ProvisioningPackage` shows the package name and whether it applied. `hostname` prints the device's name, which should match the pattern the package set. If it did not apply, the Event Viewer under Applications and Services Logs, Microsoft, Windows, Provisioning-Diagnostics-Provider holds the details.

### Common mistakes

- Treating a package as an image and expecting it to remove or rebuild what is already on the machine.
- Leaving a package with a Wi-Fi password or join credentials on a shared drive.
- Building one package for every department instead of a base package plus small extras.
- Not testing the package on a clean machine before using it on twenty.

### Key ideas

- A provisioning package (`.ppkg`) is a file of settings, and sometimes applications, applied to Windows that is already installed.
- A package configures a device, while an image replaces its operating system.
- Windows Configuration Designer builds packages. They can be applied during first-run setup from USB, from Settings, or with `Install-ProvisioningPackage`.
- Packages suit tens to a few hundred devices and need no deployment server.
- A package can hold secrets, so protect the file. Larger organizations often use Autopilot with Intune instead.

### Key terms

- **Provisioning package (.ppkg)**: a file of settings and apps applied to a running Windows device.
- **Windows Configuration Designer**: the tool that builds provisioning packages.
- **MDM (mobile device management)**: a service that configures and controls devices remotely.
- **Autopilot**: Microsoft's cloud service for setting up new devices without imaging.

## Lesson 6: MDT status and its replacements

Harbor Accounting's administrator inherits a network from a predecessor, and in a file share named `DeploymentShare$` there is a deployment system nobody has touched for years. The notes say "run LiteTouch to build a laptop". This lesson explains what that system is, why you will meet it in older documentation and real networks, what its status is now, and what to move to. By the end you should be able to recognize a Microsoft Deployment Toolkit setup, read what it does, and plan a replacement.

### What MDT added to the tools you already know

You have now met the pieces of a Windows deployment: network boot, a captured image, Sysprep and DISM. Using them by hand for every laptop is tedious. The **Microsoft Deployment Toolkit (MDT)** was a free Microsoft toolkit that tied these pieces together so a technician could start one process and let it run. It did this with two ideas.

The first is a **deployment share**, a shared folder that holds the operating system images, drivers, applications and settings. The second is a **task sequence**, an ordered list of steps that runs during setup: partition the disk, apply the image, name the computer, join the domain, install the applications, add the drivers for that laptop model. The technician starts the boot image from MDT, picks a task sequence and the rest runs. This is called **lite touch** deployment, because a person starts it and answers a few questions. MDT could also work with Microsoft Configuration Manager for **zero touch** deployments that need no one at the laptop. For years this was the standard way to build and deploy a company image.

### Where MDT stands now

MDT is retired. Microsoft's current MDT documentation says MDT integration with Configuration Manager and standalone MDT are no longer supported, that the latest build is old, and that customers should move to modern provisioning such as Windows Autopilot, or to operating system deployment in Configuration Manager if they have it. The practical meaning is that MDT may keep working on the versions of Windows it supports, but it gets no fixes, and new releases of Windows and the ADK can break it. Do not start a new project on it, even if an old tutorial suggests so.

The tools underneath MDT are not retired. DISM, Windows PE and Sysprep are all still part of Windows and the ADK. What is going away is the MDT layer on top. WDS, covered in the first lesson, is also deprecated, and some of its workflows are blocked for Windows 11. If your network uses the pairing of MDT and WDS, both halves are on borrowed time.

### Choosing a replacement

The right replacement depends on how the company manages its devices. There are four realistic answers.

**Windows Autopilot with Microsoft Intune** is the usual choice for companies that manage devices from the cloud. The hardware vendor or the administrator registers each device to your organization before it ships. When the user turns on the laptop and connects to the internet, it recognizes that it belongs to your company, joins it, and applies policies and applications, without anyone building or storing an image. The laptop keeps the Windows the manufacturer installed.

**Microsoft Configuration Manager** includes operating system deployment, with task sequences, boot images and drivers managed in one place. It is the on-premises successor to MDT for larger organizations that already run it, and it has its own PXE responder that works without WDS. **Provisioning packages**, from the previous lesson, fit small or remote deployments. And a **plain image applied with DISM**, possibly from your own scripts, still suits a lab or a very small company.

### Why an unsupported tool is a risk

A retired tool is not only an inconvenience. MDT builds boot images and runs scripts with high privileges on every laptop it deploys, and nobody is going to patch it if a flaw is found. Its answer files and `CustomSettings.ini` often contain a domain account name and password used to join computers, so the deployment share is a place where credentials are kept, sometimes in plain text. Whoever can read that share can read those credentials. During a migration, find the account, check what rights it holds, and replace it, because the new process should not inherit an old secret.

### Moving to something with less to maintain

Notice the direction of all these options. Instead of maintaining a heavy custom image with everything baked in, current practice is to start from a clean Windows install and deliver policies, applications and settings after the first sign-in. A heavy image has to be rebuilt after every Windows release and every application update. A clean install plus policy has far fewer parts that can go stale, so the work per Windows release shrinks. When you migrate from MDT, do not copy the old image across unchanged. Ask of each item in it whether it really has to be there.

### In practice

You can recognize an MDT deployment share by its folders: `Applications`, `Operating Systems`, `Out-of-Box Drivers`, `Task Sequences` and `Control`. The `Control` folder holds `CustomSettings.ini` and `Bootstrap.ini`, which decide how machines are named and which questions the wizard skips. Before touching anything, write down what each task sequence does: which image, which drivers, which applications, how computers are named and where they join. That list becomes your migration plan.

Map each step to its replacement. Applications move to Intune or Configuration Manager. Drivers come from Windows Update or a driver package. Naming and domain join become an Autopilot profile or policy. Keep the old server running until the new method has set up real devices, and pilot with a few laptops first. If you must keep using the old boot image for a while, check which Windows PE version it holds, because an old one may not recognize new network or storage hardware:

```cmd
dism /Get-WimInfo /WimFile:"D:\DeploymentShare$\Boot\LiteTouchPE_x64.wim"
```

Adjust the path to your own share. The output lists the image name and version, and the version tells you whether the boot image is old enough to need replacing.

### Common mistakes

- Starting a brand new deployment project on MDT because a tutorial recommended it.
- Deleting the old deployment share before the replacement has been proven.
- Moving the image across unchanged, instead of questioning what really needs to be in it.
- Choosing Autopilot or Configuration Manager without checking the licensing and management tools the company already has.
- Never updating the boot image, so new laptops with new network and storage hardware fail to start it.

### Key ideas

- MDT added a deployment share and task sequences on top of WDS, DISM and Sysprep. Lite touch needs a person to start it, zero touch needs none.
- MDT is retired and unsupported. Existing builds may keep working but receive no fixes.
- DISM, Windows PE and Sysprep remain supported. WDS is deprecated.
- Replacements are Windows Autopilot with Intune, Configuration Manager operating system deployment, provisioning packages, or a plain image applied with DISM.
- The trend is a clean Windows install plus policy and applications after sign-in, instead of a heavy custom image.

### Key terms

- **MDT (Microsoft Deployment Toolkit)**: the retired toolkit that added task sequences and a deployment share to Windows deployment.
- **Task sequence**: an ordered list of deployment steps.
- **Deployment share**: the MDT folder holding images, drivers, applications and settings.
- **Lite touch / zero touch**: deployment that needs a little hands-on work or none.
- **Windows Autopilot**: Microsoft's cloud service for setting up new devices without a custom image.
- **Configuration Manager**: Microsoft's on-premises management product, which includes operating system deployment.
