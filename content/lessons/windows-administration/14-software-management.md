# Module 14: Software Management

## Lesson 1: MSI vs EXE installers

Almost every business application reaches a Windows PC as a single file that you run to install it. Behind the file name, though, there are two very different kinds of installer, and which one you hold decides how you install quietly, how you remove it later and how you roll it out to twenty PCs. This lesson teaches you to tell them apart, explains what each one does while it installs, and shows you where to look when an installer gives you no instructions.

### The problem: installing is more than copying files

Imagine the finance team at a small firm needs a program called ExpenseTrack, version 3.2. Copying its files into a folder would not be enough. The program also needs a shortcut on the Start menu, settings in the registry (the database where Windows and programs keep their configuration), perhaps a service that starts with the machine, and an entry in the list of installed apps so you can remove it later. Someone has to do all of that in the right order, and undo it cleanly if the user wants the program gone. An installer is the program that does this work.

### How Windows Installer and MSI files work

Microsoft solved this once, centrally, with a component called **Windows Installer**. A software vendor does not write installation code. Instead it describes its product in a package file with the extension `.msi`. An MSI file is really a small database. It has tables that list every file to copy, every registry entry to create, every shortcut to add, and the order of the steps. Windows Installer, run by the program `msiexec.exe`, reads that database and carries out the steps.

Because every MSI is read by the same engine, every MSI understands the same command-line options. You can learn them once and use them for any MSI-based product. The engine also does things a hand-written installer rarely bothers with. It makes the installation **transactional**: if step nine of twelve fails, it rolls back steps one to eight, so you are not left with half a program. It records everything it installed, so it can **repair** the product if a file goes missing and remove it completely later.

Each MSI product is identified by a **product code**, a GUID, which is a long unique identifier written like `{12345678-90AB-CDEF-1234-567890ABCDEF}`. The product code is what Windows Installer stores when the product is installed, and it is how you point at exactly one application when you want to remove or repair it. Display names can be similar or change between versions. The product code does not leave room for doubt.

An MSI can also be customised without anyone editing it. A package defines **public properties**, which are named settings such as `INSTALLDIR`, the folder to install into. You set one on the command line as `NAME=value`. For larger sets of changes, an administrator can build a **transform**, a file ending in `.mst`, that stores a prepared set of modifications. You apply it with `TRANSFORMS=ExpenseTrack-Finance.mst`. The vendor's package stays untouched, and each department can get its own variant.

### What an EXE installer is

An `.exe` installer is just a program whose job happens to be installing something. That tells you almost nothing about how it behaves, because the author can build it however they like. Some EXE installers are thin wrappers that unpack an MSI and run it, and for those the MSI rules apply underneath. Many use a packaging tool with its own engine. Common ones are Inno Setup, NSIS and WiX Burn, a bootstrapper that can chain several installers together, for example a runtime library first and then the application.

The practical consequence is that an EXE has no standard set of options. The switch that makes one installer silent is meaningless to another. You must find out what each one supports. That is why administrators prefer to receive an MSI when the vendor offers both, and why the next lesson teaches you to check what is installed before you deal with either kind.

### Telling them apart and learning what an installer supports

Start with the extension: `.msi` means Windows Installer. For a `.exe`, ask it for help from a command prompt:

```cmd
setup.exe /?
```

Some installers print a window listing their switches. Others ignore the request, in which case the vendor's deployment guide is the next place to look. Never guess switches on a production machine.

You can also learn who made the file. In File Explorer, right-click the file and choose **Properties**. The **Details** tab shows the product name, version and publisher. The **Digital Signatures** tab shows who signed it. A signature does not prove the software is safe, but it shows that the file has not been altered since the publisher signed it, and an unsigned installer from an unknown source is a reason to stop.

Two more facts matter before you roll anything out. Installers are built for 32-bit or 64-bit Windows. On 64-bit Windows, a 32-bit program installs into `C:\Program Files (x86)` and keeps its registry entries in a separate area, which affects where you look for it later. And Microsoft's newer **MSIX** format, used by the Microsoft Store and many modern apps, exists alongside these two. You will meet it, but MSI and EXE are still what most business software uses.

### In practice
- A vendor sends ExpenseTrack as `ExpenseTrack-3.2.msi`. Because it is an MSI, you already know it supports `/i`, `/x`, `/qn` and logging, which the next lessons use.
- A second tool arrives as `viewer-setup.exe`. Run `viewer-setup.exe /?` on a test machine. If a window of options appears, note the silent switch. If nothing happens, search the vendor's deployment documentation for the word "silent" or "unattended".
- Before you approve any installer, open its **Properties**, check the publisher and the **Digital Signatures** tab, and download only from the vendor's own website.
- Test every installer on a spare PC or a virtual machine first. The first real install should never be the one on the finance director's laptop.

### Common mistakes
- Assuming `/S` or `/quiet` works on every EXE. Each engine has its own switches.
- Running an installer from an email attachment or an unknown website.
- Mixing up the 32-bit and 64-bit versions and then wondering why a plug-in will not load.
- Skipping the test machine.

### Key ideas
- An MSI is a database that Windows Installer (`msiexec.exe`) reads, so all MSIs accept the same options.
- MSI installs are transactional, repairable and cleanly removable, and each product has a product code.
- Public properties and `.mst` transforms customise an MSI without editing it.
- An EXE installer follows whatever rules its author chose, so you must discover its switches.
- Check the extension, ask `/?`, read the properties and signature, and test first.

### Key terms
- **MSI**: a Windows Installer package, installed by `msiexec.exe`.
- **EXE installer**: a program that installs software using its own rules and switches.
- **Product code**: the GUID that uniquely identifies an installed MSI product.
- **Public property**: an MSI setting you can set on the command line as `NAME=value`.
- **Transform (.mst)**: a file that changes an MSI's settings at install time.

## Lesson 2: Install and uninstall software

Installing a program is the easy half of the job. A good administrator also knows exactly what is installed on a machine, can find the right way to remove it, and understands what removal leaves behind. This matters when a vendor releases a version that cannot sit beside the old one, when a security team asks for a list of every copy of a vulnerable program, and when a user complains that a removed program is still listed.

### Where Windows keeps track of installed software

When a program installs properly, it registers itself so Windows can list and remove it. The record is a registry key with the program's details, stored under an **Uninstall** key. Which one depends on who the program is installed for and what kind of program it is:

| Kind of program | Registry location |
| --- | --- |
| 64-bit, for all users | `HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall` |
| 32-bit, for all users | `HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall` |
| Any program installed for one user | `HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall` |

`HKLM` holds settings for the whole machine and `HKCU` holds settings for the signed-in user. The `WOW6432Node` part is where Windows keeps the 32-bit view of the registry on a 64-bit system. Each program has one subkey. Inside are values such as `DisplayName`, `DisplayVersion` and `Publisher`, plus `UninstallString`, the command Windows runs when you click Uninstall. Some programs also set `QuietUninstallString`, which removes the program without any prompts and is the one to use in a script. For an MSI product the subkey is named after the product code from lesson 1, which gives you the GUID you need for a precise removal.

The **Installed apps** list in Settings is built from these keys. That explains two situations that confuse beginners. If you delete a program's folder by hand, its registry entry remains and it still appears as installed. And if a program installed for one user, only that user's `HKCU` key has the entry, so it can be missing when you browse as someone else.

### Installing for everyone or for one user

Most business software installs **for all users**. It puts its files in `C:\Program Files` or `C:\Program Files (x86)`, which ordinary users cannot change, so the installer needs administrator rights. Some programs, including many browser-based tools and updaters, install **per user** into the user's own profile and need no elevation. That is convenient for the user and awkward for you: the program is invisible to a machine-wide inventory and has to be removed for each person separately. When you deploy on behalf of many people, choose the all-users installation.

### Removing software and what is left behind

An uninstall deletes the program's files and registry entries, but it normally leaves **user data** alone: settings in the user's profile and the documents they created. That is deliberate. If the user reinstalls tomorrow, their work is still there. If you want those settings gone as well, that is a separate, explicit step that you should agree with the user first.

Order matters when versions collide. Many installers upgrade in place when you run the newer one. Others, especially when the vendor changed the product code between versions, install the new version next to the old one, leaving two entries and sometimes two services. The vendor's release notes say which applies. When they say the old version must be removed first, do that and then install the new one.

### Finding what is installed with PowerShell

PowerShell can list installed software by reading the Uninstall keys directly. This is the method to rely on, because the keys are where Windows records installed programs. Reading both `HKLM` locations covers 64-bit and 32-bit programs:

```powershell
$keys = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
        'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
Get-ItemProperty $keys |
  Where-Object DisplayName -like 'ExpenseTrack*' |
  Select-Object DisplayName, DisplayVersion, PSChildName, UninstallString
```

`PSChildName` is the name of the subkey, which for an MSI product is its product code. You may also meet `Get-Package`, a cmdlet that lists software installed through PowerShell's PackageManagement system. Microsoft documents it for packages that PackageManagement installed, not as a full list of every program on the machine, so do not use it to prove that a program is absent. You will also see tutorials that use `Get-CimInstance Win32_Product` for the same job. Avoid it: it lists only MSI products, it is slow, and Microsoft documents that querying it makes Windows Installer verify every product, which can trigger repairs on a production server.

### Uninstalling quietly

For an MSI product, remove it by product code with `/x`, which means uninstall:

```cmd
msiexec /x {12345678-90AB-CDEF-1234-567890ABCDEF} /qn /norestart /l*v C:\Temp\remove.log
```

`/qn` hides the interface, `/norestart` stops an unexpected reboot, and `/l*v` writes a detailed log you can read if something goes wrong. Note that the `UninstallString` stored for an MSI product often reads `MsiExec.exe /I{...}`. That `/I` opens the product's maintenance screen rather than removing it, so build your own command with `/x`. For a program that has a `QuietUninstallString`, run that string, and run it in a way that waits for it to finish so your script does not continue too early. Lesson 3 shows how.

### In practice
- The finance team reports that old ExpenseTrack 3.1 still appears next to 3.2. Use the registry query above on their PC. If two entries come back, note each `PSChildName` and `DisplayVersion`, then remove the old one by its product code.
- A security notice names a vulnerable version. Run the same query on each server with `Invoke-Command` and compare `DisplayVersion` against the fixed one.
- You are asked to remove a program for one person. Check first whether it is a per-user install: if it is not in `HKLM`, look in that user's `HKCU` key.
- Before any removal, record the product name, version and who needs it. Then remove it, check the list again, and confirm the program no longer starts.

### Common mistakes
- Using `Win32_Product` in a script and making the server slow.
- Deleting the program's folder by hand and leaving the registry entry behind.
- Choosing by display name when two products have similar names. Use the product code.
- Looking only in the 64-bit key and deciding a 32-bit program "is not installed".
- Removing software a user still needs, without asking.

### Key ideas
- Installed programs register under Uninstall keys, and Settings builds the app list from them.
- The 64-bit, 32-bit and per-user keys are in different places, so check all three.
- For an MSI product the subkey name is the product code, which `msiexec /x` needs.
- Uninstalling keeps user data on purpose. Some upgrades need the old version removed first.
- Read the Uninstall registry keys rather than `Win32_Product`.

### Key terms
- **Uninstall key**: the registry entry that records an installed program and how to remove it.
- **UninstallString**: the command stored in the registry that removes a program.
- **QuietUninstallString**: a stored command that removes a program with no prompts.
- **Per-user install**: software installed into one user's profile only.
- **Get-Package**: a PowerShell cmdlet that lists software installed through PackageManagement. It is not a complete list of programs.

## Lesson 3: Silent installs and switches

A **silent install** runs with no windows and no questions. It is the basis of every deployment, because you cannot walk to twenty desks and click Next on each one. It is also the point where the difference between MSI and EXE installers from lesson 1 becomes practical: an MSI always has the same switches, while an EXE has whatever its author chose.

### What goes wrong without a silent install

Suppose you start an installer from a script and it opens a licence dialog. On your desktop you would click Accept. But if the script runs remotely, or as the SYSTEM account, no user sees that window. The installer waits for an answer that never arrives, and your script waits for the installer. A silent install avoids this by taking every answer from the command line and showing nothing. It must therefore be told everything a user would normally choose, such as the installation folder.

### Silent installs with msiexec

For an MSI, `msiexec` controls how much the user sees:

| Switch | Effect |
| --- | --- |
| `/qn` | No interface at all |
| `/qb` | A basic progress bar, no prompts |
| `/passive` | Progress only, no input |

Alongside it you choose the action and the safety options. `/i` installs, `/x` uninstalls, `/norestart` stops the installer from rebooting the machine without warning, and `/l*v` followed by a file name writes a verbose log. Properties go after the package name as `NAME=value`, and the vendor's documentation lists which ones the package supports. A value with spaces needs quotes, for example `INSTALLDIR="C:\Program Files\ExpenseTrack"`. If the finance department needs a customised build, add `TRANSFORMS=ExpenseTrack-Finance.mst` in the same way. Choose `/qn` for deployments nobody should see, and `/qb` or `/passive` when a user is at the keyboard and should see that something is happening.

### Silent switches for EXE installers

An EXE needs the switch that its engine defines. Three common ones are:

| Engine | Typical silent switches |
| --- | --- |
| Inno Setup | `/VERYSILENT /SUPPRESSMSGBOXES /NORESTART` |
| NSIS | `/S` |
| WiX Burn and many Microsoft installers | `/quiet /norestart` |

These are patterns, not promises. A vendor can rename or disable any of them, so confirm in the vendor's documentation or with `/?` on a test machine. A reliable way to prove a switch works is to run it on a spare machine, wait for the process to end, and then check that the program appears in the installed list from lesson 2 and starts. If a window still appears, the switch was wrong. Whether a silent install requires no user interaction at all is also up to the package: if it needs a licence key, you must pass it as a property or switch, or it cannot finish.

### Who runs the install matters

A silent install runs as whoever launches it. From your own administrator session that is you. From a deployment tool it is usually the SYSTEM account, which has full rights on the machine but no desktop and no access to a user's mapped drives or personal settings. An installer that expects a signed-in user, for example one that writes to the user's profile or shows a prompt, can fail or hang under SYSTEM. This is why you test the exact command in the same way it will run in production, not only by double-clicking the file on your own desktop.

### Waiting for the installer and reading the result

Running `msiexec` from a script has a trap. By default PowerShell starts the process and carries on without waiting, so the next line runs while the install is still in progress. `Start-Process` solves it with `-Wait`, which pauses the script until the process ends, and `-PassThru`, which gives you the process object so you can read its `ExitCode`.

An **exit code** is the number a program returns when it finishes. `0` means success. These are the ones you will see most with Windows Installer:

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `3010` | Success, but a restart is needed to finish |
| `1641` | Success, and the installer started a restart |
| `1603` | Fatal error during installation |
| `1618` | Another installation is already in progress |
| `1605` | The product you asked to remove is not installed |

Treat `3010` as a success that needs a planned restart, not a failure. Re-running the install because you read it as an error only adds a second install.

### Reading the log when it fails

A log is only useful if you keep it somewhere you can find it. Write each machine's log to a predictable path such as `C:\Temp` with the program name in the file name, so that when twenty installs run you can tell which log belongs to which.


A silent install gives you no error window, so the log is your only evidence. Open the file written by `/l*v` and search for `Return value 3`. That phrase marks the action that failed, and the lines just above it describe why: a missing prerequisite, a locked file, a path that does not exist. Without a log, a `1603` tells you that something failed and nothing more. A `1618` needs no log at all: another installation, often Windows Update, is running, so wait for it to finish and run yours again.

### In practice
- Install ExpenseTrack silently, waiting for it and capturing the result:

```powershell
$p = Start-Process msiexec.exe -Wait -PassThru -ArgumentList @(
  '/i', 'C:\Installers\ExpenseTrack-3.2.msi',
  '/qn', '/norestart',
  '/l*v', 'C:\Temp\expensetrack-install.log',
  'INSTALLDIR="C:\Program Files\ExpenseTrack"'
)
$p.ExitCode
```

- Install an EXE whose silent switch is `/S`:

```powershell
Start-Process 'C:\Installers\viewer-setup.exe' -ArgumentList '/S' -Wait
```

- If the exit code is `1603`, open `C:\Temp\expensetrack-install.log`, search for `Return value 3` and read the lines above it.
- Save the exact command in a text file beside the installer. The next person, or you in six months, will need it.

### Common mistakes
- Forgetting `-Wait`, so the script moves on while the installer still runs.
- Not logging, so a failure gives you nothing to read.
- Not quoting a path with spaces in a property.
- Treating `3010` as an error and installing twice.
- Running a silent install on a PC where the user is working, without `/norestart`.

### Key ideas
- `/qn`, `/qb` and `/passive` set how much of the interface an MSI shows. `/norestart` and `/l*v` make it safe and diagnosable.
- EXE silent switches depend on the engine and must be confirmed.
- Use `Start-Process -Wait -PassThru` to wait and read `ExitCode`.
- `0` and `3010` mean the install worked. `1603` and `1618` need investigation.
- The verbose log, searched for `Return value 3`, explains a failure.

### Key terms
- **Silent install**: an installation with no user interface or prompts.
- **Switch**: a command-line option that changes how an installer behaves.
- **Exit code**: the number a program returns when it ends; `0` normally means success.
- **Verbose log**: a detailed record of an installation, written with `/l*v`.

## Lesson 4: Install software with WinGet

Hunting for installers on vendor websites, then finding each one's silent switch, is slow and easy to get wrong. **WinGet**, the Windows Package Manager, works differently. You ask for a program by its ID from a command line, and WinGet fetches the vendor's installer from a catalog and runs it silently with the right switches. If you have used `apt` or `dnf` on Linux, the idea is the same.

### How WinGet finds and installs a package

WinGet reads **sources**, which are catalogs of packages. The default `winget` source is a community-maintained catalog. The `msstore` source is the Microsoft Store. A company can also add a private source. Each package in a source has a **manifest**, a small file that records the publisher, the version, the download address of the vendor's installer, a **hash** of that installer, and the silent switches to use.

When you run an install, WinGet looks up the manifest and downloads the vendor's own installer from the vendor's address. It then compares the downloaded file's hash with the one in the manifest and refuses to run it if they differ. Then it runs the installer with the manifest's silent switches. The first benefit is that you no longer research switches for each program. The second is that the check catches a corrupted or tampered download. The check is no guarantee that the software is good, because someone still approved the manifest.

Every package has a unique **ID** in the form `Publisher.Name`, for example `7zip.7zip`. Use the ID in scripts, not the display name, because a name can match several packages and an ID matches one.

WinGet is included with current Windows 11 and with Windows Server 2025. On older systems it arrives with the App Installer package from Microsoft. Run `winget --info` to see the version and `winget source list` to see which sources your machine uses.

### Searching, installing and updating

To find a package, search and then inspect it:

```powershell
winget search "archive"
winget show --id 7zip.7zip
```

`winget show` prints the publisher, version and description, so you can check you have the right one. To install, use the ID and ask for no prompts:

```powershell
winget install --id 7zip.7zip --exact --silent `
  --accept-package-agreements --accept-source-agreements
```

`--exact` makes WinGet match the ID exactly instead of searching loosely. `--silent` hides the installer. The two `--accept` options answer the licence and source agreements in advance. A script that leaves them out can stop at a question nobody sees.

To see what is installed and what is out of date, run `winget list` and `winget upgrade`. With no arguments, `winget upgrade` only reports available updates. To apply them, name one package or use `--all`. The `--all` option skips packages that you pinned with `winget pin` and packages whose installed version WinGet cannot determine, unless you add `--include-pinned` or `--include-unknown`:

```powershell
winget upgrade --id 7zip.7zip
winget upgrade --all
```

To remove a program: `winget uninstall --id 7zip.7zip`.

### Building a PC from a list

Two commands turn a set of installed apps into a repeatable build. `winget export` writes the apps installed on this machine to a JSON file, and `winget import` installs everything in that file on another machine. Export warns about any installed program it cannot match to a package in a source, and by default the file does not record versions, so import installs the latest ones. Add `--include-versions` to export to keep them. You can also edit the JSON to remove apps you do not want:

```powershell
winget export -o C:\Temp\apps.json
winget import -i C:\Temp\apps.json
```

That is a fast way to set up a replacement PC the same way as a reference one, as long as every package in the file is still in a source the new machine can reach. Two options give you more control over a single install. `--version 24.08` installs a specific version instead of the newest, which is useful when your testing covered only that one. `--scope machine` asks for an install for all users instead of only the signed-in one, matching the all-users choice from lesson 2, though not every package supports both. Check the result with `winget list` rather than assuming it worked.

### When WinGet is the wrong tool

WinGet is convenient enough that it is tempting to use it for everything, so it is worth knowing where it stops.


WinGet suits widely available software and individual machines. It has limits that matter at work. It runs best in the context of a signed-in user. Running it as the SYSTEM account, which is how many deployment tools run commands, has limits, and some packages will not install that way. Organisations may block the public catalog or use their own private source, so a command that works at home can fail at work. And an in-house program such as ExpenseTrack is not in a public catalog at all, so you deploy its MSI as in lesson 3. Finally, a package's presence in the catalog does not mean your company approves it, so check the publisher before you install.

### In practice
- A new technician needs a PDF viewer. Run `winget search "pdf viewer"`, then `winget show --id SumatraPDF.SumatraPDF`. If the publisher matches, install it with the full command above.
- Monday morning patching on a test machine: `winget upgrade` lists what has updates. Update the important ones by ID, then run `winget list` again to check the versions.
- A command works for you but fails in a deployment tool. Suspect the account it runs as, then the sources, then the agreements.

### Common mistakes
- Installing by display name, so a similar package gets installed.
- Running `winget upgrade --all` on a production server without testing.
- Using WinGet for a private, in-house app that is not in the catalog.
- Assuming a package is approved just because it is in the catalog.
- Leaving out the `--accept` options in a script, so it hangs on a prompt.

### Key ideas
- WinGet installs by package ID from sources, using manifests that hold the installer address, hash and silent switches.
- It verifies the installer's hash before running it.
- `search`, `show`, `install`, `list`, `upgrade` and `uninstall` cover daily use. `export` and `import` copy a set of apps.
- Use `--exact` and the `--accept` options in scripts.
- It has limits as SYSTEM and for in-house software.

### Key terms
- **WinGet**: the Windows Package Manager command-line tool.
- **Source**: a catalog of packages that WinGet reads.
- **Package ID**: the unique name used to refer to a package.
- **Manifest**: the file that describes a package, its installer, hash and silent switches.
- **Hash**: a fingerprint of a file used to detect that it has changed.

## Lesson 5: Deploy software to many machines

When the same install has to happen on twenty PCs, you stop doing it by hand. The goal is the same command, run the same way on each machine, with the result checked afterwards. This lesson combines the earlier ones: you know the installer, you know its silent command and exit codes, and now you send it out safely.

### The shape of every deployment

Whatever tool you use, a deployment has four steps. **Stage** the installer, which means getting the file onto the target machine. **Run** the silent install. **Check** the exit code. **Verify** the installed version with a separate query. Skipping the last two is how failed installs stay hidden until a user complains.

Follow the diagram to see why the rollout also goes in waves. One pilot PC gets the change first. If it works, a small group follows, and only then everyone. A faulty package then affects three machines, not three hundred.

{{visual:deploy-in-waves}}

### Running commands on other computers

**PowerShell remoting** lets you run commands on other computers from your own. `Invoke-Command` sends a script block to one or many machines at once and returns what they print, tagged with each computer's name. Remoting must be enabled on the targets and you need administrator rights on them. Setting it up belongs to the remote administration module, so here we assume it works.

For one machine at a time, `New-PSSession` opens a session you can reuse for several commands, and `Remove-PSSession` closes it when you finish.

### Why you stage the file first

It is tempting to leave the installer on a file share and tell each machine to run it from there. Through remoting this often fails. When you connect to FIN-PC01 and that computer then tries to open a share on a third server, your credentials do not travel the second hop, so the share refuses it. This is the **second-hop problem**. The clean fix is to avoid the second hop. Copy the installer into the session first with `Copy-Item -ToSession`, then run it from the local disk. Staging also protects you from a network share that disappears mid-install.

### Running the install and collecting results

This script puts the pieces together. For each PC it opens a session, creates a folder, copies the MSI, installs it silently and returns the exit code. It prints one result per computer:

```powershell
$pcs = 'FIN-PC01', 'FIN-PC02', 'FIN-PC03'
foreach ($pc in $pcs) {
  $session = New-PSSession -ComputerName $pc
  Invoke-Command -Session $session -ScriptBlock {
    New-Item -ItemType Directory -Path C:\Temp -Force | Out-Null
  }
  Copy-Item 'C:\Installers\ExpenseTrack-3.2.msi' -Destination C:\Temp -ToSession $session
  $code = Invoke-Command -Session $session -ScriptBlock {
    $p = Start-Process msiexec.exe -Wait -PassThru -ArgumentList '/i C:\Temp\ExpenseTrack-3.2.msi /qn /norestart'
    $p.ExitCode
  }
  [pscustomobject]@{ Computer = $pc; ExitCode = $code }
  Remove-PSSession $session
}
```

An exit code of `0` or `3010` is success. Anything else needs a look at that machine's log. Notice what the script does when something goes wrong: nothing dramatic. A failed machine simply returns a different code and the loop moves on, so one broken PC does not stop the other nineteen. That is the behaviour you want, as long as you read the list at the end. Machines that return `3010` have the program installed but need a restart before it is fully in place. Schedule that restart for a quiet time rather than forcing it, because a user may have unsaved work, and tell the team in advance which evening it will happen.

Then verify, because a clean exit code does not prove the right version is present:

```powershell
Invoke-Command -ComputerName $pcs -ScriptBlock {
  $keys = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
          'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
  Get-ItemProperty $keys |
    Where-Object DisplayName -like 'ExpenseTrack*' |
    Select-Object DisplayName, DisplayVersion
}
```

### When a script is not enough

For twenty machines you can reach, a script and a deployment record are a perfectly good answer. Move to a managed tool when the number grows, when machines are often offline, or when someone other than you needs to see the status without reading your output.


A script is fine for twenty machines you can reach. Bigger organisations use managed tools that add scheduling, reporting and automatic retries. **Group Policy software installation** assigns an MSI package to computers, and it installs the program at startup before anyone signs in. It accepts MSI packages only. **Microsoft Intune** and **Microsoft Configuration Manager** can deploy many package types and report which machines succeeded. Group Policy is covered in a later module. What you learned here still applies, because the same package, silent switches and exit codes sit underneath all of these tools. The managed tools also solve a problem scripts struggle with: PCs that are switched off or on a laptop at home when you deploy. They keep trying until the machine appears, and they use a **detection rule**, such as "this product code is installed", to decide whether the job is already done. Your script needs the same idea, and you can build it from the version query shown below. Before installing, check whether the right version is already present, so running it twice does no harm.

### In practice
- The finance team has twenty PCs and a Friday deadline. Pilot on one PC on Tuesday. Check the exit code, verify the version, and ask the user to open ExpenseTrack and run a report. Then roll out to five PCs, then the rest, outside working hours and after telling users.
- Keep a deployment record: the installer file, the exact command, and for each PC its version before, the exit code and the time.
- If a PC returns `1603`, copy its log back with `Copy-Item -FromSession`, search for `Return value 3`, fix the cause and rerun only that machine.

### Common mistakes
- Pushing to every PC at once with no pilot.
- Never checking the result.
- Pointing a remote session at a file share and hitting the second-hop problem.
- Installing during working hours without telling users.
- Leaving the old version in place and assuming the new one replaced it.

### Key ideas
- Every deployment is stage, run, check the exit code, verify the version.
- `Invoke-Command` and `New-PSSession` run commands remotely. Copy the installer into the session to avoid the second hop.
- Roll out in waves, starting with a pilot.
- Group Policy software installation (MSI only), Intune and Configuration Manager add scheduling and reporting.
- Keep a record of every deployment.

### Key terms
- **Staging**: copying an installer to the target machine before running it.
- **PowerShell remoting**: running PowerShell commands on other computers over the network.
- **Second-hop problem**: remote credentials not being passed on to a third resource, such as a file share.
- **Pilot group**: a small set of machines that get a change first.
- **Group Policy software installation**: assigning MSI packages to computers through Group Policy.
