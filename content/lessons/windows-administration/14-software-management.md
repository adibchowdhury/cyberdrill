# Module 14: Software Management

## Lesson 1: MSI vs EXE installers

Almost every Windows application arrives as one of two kinds of installer file. Knowing which kind you hold tells you how to install it quietly, how to remove it and how to roll it out to many PCs.

### Key ideas
- An **MSI** file is a package for **Windows Installer**. It is a database that lists the files, registry entries and shortcuts to create. Windows Installer (`msiexec.exe`) reads it, so every MSI accepts the same command-line options.
- An **EXE** installer is a program that installs something. It might wrap an MSI, or use its own engine such as Inno Setup, NSIS or WiX Burn. Each engine has its own switches, so an EXE has no standard set of options.
- MSI installs are **transactional**. If one step fails, Windows Installer rolls the whole install back. It also records the product so it can be repaired and removed cleanly.
- An MSI is identified by a **product code**, a GUID such as `{12345678-90AB-CDEF-1234-567890ABCDEF}`. The product code is how you target one exact application when you remove it.
- An MSI can be customized without editing it. **Public properties** (for example `INSTALLDIR`) set options on the command line, and a **transform** (`.mst`) file applies a saved set of changes.
- **MSIX** is the newer packaging format used by the Microsoft Store and many modern apps. You will see it, but MSI and EXE are still what most business software uses.
- Installers are either 32-bit or 64-bit. A 32-bit program on 64-bit Windows installs to `C:\Program Files (x86)`.

### In practice
- Check the file extension first. `.msi` is Windows Installer. `.exe` needs more investigation.
- For an EXE, ask the installer for help. Many show their switches:
  ```cmd
  setup.exe /?
  ```
  If that shows nothing, read the vendor's deployment guide. Do not guess switches on a production machine.
- Right-click the file > **Properties** > **Details** to read the product name, version and publisher. Right-click > **Properties** > **Digital Signatures** shows who signed it.
- Download installers only from the vendor's own site, and check the signature before you run one.
- Test every installer on a spare PC or a virtual machine before you use it on real ones.

### Common mistakes
- Assuming `/S` or `/quiet` works on every EXE. It does not.
- Running an installer from an email attachment or an unknown site.
- Mixing up the 32-bit and 64-bit versions and then wondering why the plug-in will not load.
- Not testing first, so the first real install is the one on the finance director's laptop.

### Key terms
- **MSI**: a Windows Installer package, installed by `msiexec.exe`.
- **EXE installer**: a program that installs software using its own rules and switches.
- **Product code**: the GUID that uniquely identifies an installed MSI product.
- **Transform (.mst)**: a file that changes an MSI's settings at install time.

## Lesson 2: Install and uninstall software

Installing is the easy half. A good administrator also knows exactly what is installed on a machine and can remove it cleanly, especially before upgrading to a new version.

### Key ideas
- Software is normally installed **for all users** into `C:\Program Files`, which needs administrator rights. Some apps install **per user** into the user's own profile and need no elevation.
- Installed programs register themselves under the **Uninstall** registry keys. These keys feed the Installed apps list in Settings.
  - 64-bit programs: `HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall`
  - 32-bit programs: `HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall`
  - Per-user programs: `HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall`
- Each entry holds a `DisplayName`, a `DisplayVersion`, and an `UninstallString`. Some also have a `QuietUninstallString`, which removes the program without prompts.
- Uninstalling removes the program's files and registry entries, but usually leaves **user data** (settings and documents) behind. That is on purpose, so a reinstall finds the user's work.
- Uninstalling the **old version first** matters when two versions cannot live together. Some installers upgrade in place, others leave two copies.

### In practice
- Through the interface: **Settings** > **Apps** > **Installed apps** (on Windows Server 2025, **Settings** > **Apps** > **Installed apps** as well), or run `appwiz.cpl` for the classic Programs and Features list.
- List installed software with PowerShell:
  ```powershell
  Get-Package | Sort-Object Name | Format-Table Name, Version, ProviderName
  ```
  `Get-Package` reads both Windows Installer products and programs from the Uninstall keys.
- Read the Uninstall keys directly for more detail:
  ```powershell
  $keys = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
          'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
  Get-ItemProperty $keys |
    Where-Object DisplayName -like 'ExpenseTrack*' |
    Select-Object DisplayName, DisplayVersion, PSChildName, UninstallString
  ```
  For an MSI product, `PSChildName` is the product code.
- Uninstall an MSI by its product code, silently, with a log:
  ```cmd
  msiexec /x {12345678-90AB-CDEF-1234-567890ABCDEF} /qn /norestart /l*v C:\Temp\remove.log
  ```
- Uninstall an app with a `QuietUninstallString` by running that string. Run it in a way that waits for it to finish before you continue.
- Prefer the registry keys to `Get-CimInstance Win32_Product`. That class lists only MSI products, is slow, and querying it makes Windows Installer check every product, which can trigger repairs.

### Common mistakes
- Using `Win32_Product` in a script and wondering why the server gets slow.
- Deleting the program's folder by hand. The registry entries stay behind, and the app still shows as installed.
- Uninstalling by display name when two products have similar names.
- Forgetting the 32-bit key, then concluding an app "is not installed".
- Removing software a user still needs, without asking.

### Key terms
- **Uninstall key**: the registry entry that records an installed program and how to remove it.
- **UninstallString**: the command stored in the registry that removes a program.
- **Per-user install**: software installed into one user's profile only.
- **Get-Package**: a PowerShell cmdlet that lists installed software.

## Lesson 3: Silent installs and switches

A **silent install** runs with no windows and no questions. It is the basis of every deployment: you cannot walk to 20 desks and click Next.

### Key ideas
- For an MSI, `msiexec` controls how much the user sees:
  - `/qn`: no interface at all.
  - `/qb`: a basic progress bar with no prompts.
  - `/passive`: progress only, no input.
- `/i` installs, `/x` uninstalls, and `/norestart` stops the installer rebooting the machine without warning. `/l*v <file>` writes a verbose log.
- Public properties go after the package name, as `NAME=value`. Vendors list the ones their package supports.
- **Exit codes** tell you what happened. `0` means success. `3010` means success, but a restart is needed. `1603` is a fatal error. `1618` means another install is already running. Check the exit code in every script.
- For an EXE, the silent switch depends on the engine:
  - Inno Setup: `/VERYSILENT /SUPPRESSMSGBOXES /NORESTART`
  - NSIS: `/S`
  - Many Microsoft and WiX Burn installers: `/quiet /norestart`
  - Check the vendor's documentation, because custom installers differ.
- A silent install runs as whoever launches it, usually an administrator or the SYSTEM account. A silent install that needs a user to answer a prompt will hang with no window to show it.

### In practice
- Silent MSI install with a log, waiting for it to finish and capturing the exit code:
  ```powershell
  $p = Start-Process msiexec.exe -Wait -PassThru -ArgumentList @(
    '/i', 'C:\Installers\ExpenseTrack-3.2.msi',
    '/qn', '/norestart',
    '/l*v', 'C:\Temp\expensetrack-install.log',
    'INSTALLDIR="C:\Program Files\ExpenseTrack"'
  )
  $p.ExitCode
  ```
  `-Wait` makes PowerShell pause until the install ends. `-PassThru` returns the process so you can read `ExitCode`.
- Silent EXE install:
  ```powershell
  Start-Process 'C:\Installers\viewer-setup.exe' -ArgumentList '/S' -Wait
  ```
- If an install fails, open the log and search for `Return value 3`. The lines just above it say which action failed.
- Treat `3010` as a success that needs a planned restart, not a failure.
- Write the exact command you used in a text file next to the installer. The next person, or you in six months, will need it.

### Common mistakes
- Forgetting `-Wait`, so the script moves on while the installer is still running.
- Not logging, so a failure gives you nothing to read.
- Not quoting a path with spaces in a property.
- Treating `3010` as an error and installing twice.
- Running a silent install on a PC where the user is working, with `/norestart` left off.

### Key terms
- **Silent install**: an installation with no user interface or prompts.
- **Switch**: a command-line option that changes how an installer behaves.
- **Exit code**: the number a program returns when it ends; `0` normally means success.
- **Public property**: an MSI setting you can set on the command line.

## Lesson 4: Install software with WinGet

**WinGet** is the Windows Package Manager. It installs, updates and removes software from a command line using a catalog, in the same way Linux uses `apt`. It saves you hunting for installers and keeps the right silent switches in the package definition.

### Key ideas
- WinGet gets packages from **sources**. The built-in `winget` source is a community catalog of apps with their installer URLs and hashes, and the `msstore` source is the Microsoft Store.
- Every package has a unique **ID**, such as `Publisher.Name`. Use the ID, not the display name, in scripts.
- WinGet downloads the vendor's own installer, checks its **hash**, and runs it silently with the switches in the package manifest.
- It can also **upgrade** what is installed, and **export** and **import** a list of apps so a new PC can be set up the same way as an existing one.
- WinGet is included with current Windows 11 and Windows Server 2025. On older systems it comes with the App Installer package from Microsoft.
- WinGet works best in the context of a signed-in user. Running it as the SYSTEM account, from a deployment tool for example, has limits, and some packages do not install that way.
- A company may restrict WinGet, or use its own private source, so the public catalog may not be reachable.

### In practice
- Find a package and read its details:
  ```powershell
  winget search "pdf viewer"
  winget show --id SumatraPDF.SumatraPDF
  ```
- Install it without prompts:
  ```powershell
  winget install --id SumatraPDF.SumatraPDF --exact --silent `
    --accept-package-agreements --accept-source-agreements
  ```
  `--exact` matches the ID exactly. The two `--accept` options stop WinGet waiting for a yes.
- See what is installed and what has updates:
  ```powershell
  winget list
  winget upgrade
  ```
- Update one app, or all of them:
  ```powershell
  winget upgrade --id SumatraPDF.SumatraPDF
  winget upgrade --all
  ```
- Remove an app:
  ```powershell
  winget uninstall --id SumatraPDF.SumatraPDF
  ```
- Capture and recreate a set of apps:
  ```powershell
  winget export -o C:\Temp\apps.json
  winget import -i C:\Temp\apps.json
  ```
- Run `winget --info` and `winget source list` to check the version and which sources are in use.

### Common mistakes
- Installing by name, so a similar package gets installed.
- Running `winget upgrade --all` on a production server without testing.
- Using WinGet for a private, in-house app that is not in the catalog. Use the MSI.
- Assuming a package is approved just because it is in the catalog. Check the publisher.
- Forgetting the agreement switches in a script, so it hangs on a prompt.

### Key terms
- **WinGet**: the Windows Package Manager command-line tool.
- **Source**: a catalog of packages that WinGet reads.
- **Package ID**: the unique name used to refer to a package.
- **Manifest**: the file that describes a package, its installer and its silent switches.

## Lesson 5: Deploy software to many machines

When the same install has to happen on 20 PCs, you stop doing it by hand. The goal is the same command, run the same way on each machine, with the result checked afterward.

{{visual:deploy-in-waves}}

### Key ideas
- The basic pattern is: **stage** the installer on the machine, **run** the silent install, **check** the exit code, and **verify** the installed version.
- **PowerShell remoting** runs a command on other computers from your desk. `Invoke-Command` sends a script block to one or many machines at once. It must be enabled on the targets, and you need administrator rights on them. Remote administration is covered in its own module.
- Staging matters. A remote session cannot always reach a network share as you, because your credentials do not pass on to the second hop. Copying the installer to the target first avoids this.
- Larger organizations use managed tools: **Group Policy software installation** (assigns an MSI to computers), **Microsoft Intune** and **Microsoft Configuration Manager**. They add scheduling, reporting and retry that a script does not have.
- Group Policy software installation takes MSI packages only. It installs at startup, before a user signs in. Group Policy is covered in a later module.
- Roll out in **waves**: one pilot PC, then a small group, then everyone. A bad package then hurts three machines, not three hundred.
- Keep a record. For each machine, note the version before, the result and the time.

### In practice
- Run an install on several PCs and report each result:
  ```powershell
  $pcs = 'FIN-PC01', 'FIN-PC02', 'FIN-PC03'
  foreach ($pc in $pcs) {
    $session = New-PSSession -ComputerName $pc
    Invoke-Command -Session $session -ScriptBlock { New-Item -ItemType Directory -Path C:\Temp -Force | Out-Null }
    Copy-Item 'C:\Installers\ExpenseTrack-3.2.msi' -Destination C:\Temp -ToSession $session
    $code = Invoke-Command -Session $session -ScriptBlock {
      $p = Start-Process msiexec.exe -Wait -PassThru -ArgumentList '/i C:\Temp\ExpenseTrack-3.2.msi /qn /norestart'
      $p.ExitCode
    }
    [pscustomobject]@{ Computer = $pc; ExitCode = $code }
    Remove-PSSession $session
  }
  ```
- Verify the version afterward on every machine:
  ```powershell
  Invoke-Command -ComputerName $pcs -ScriptBlock {
    Get-Package -Name 'ExpenseTrack*' | Select-Object Name, Version
  }
  ```
  The output includes the computer name for each result, so you can build your confirmation list from it.
- Save the installer, the commands and the results together as the deployment record.
- For one extra check, ask a user on a pilot machine to open the app. A correct version number does not prove the app starts.

### Common mistakes
- Pushing to every PC at once with no pilot.
- Never checking the result, so failed installs stay hidden until a user complains.
- Pointing a remote session at a file share and hitting the second-hop problem.
- Installing during working hours without telling users.
- Leaving the old version in place and assuming the new one replaced it.

### Key terms
- **Staging**: copying an installer to the target machine before running it.
- **PowerShell remoting**: running PowerShell commands on other computers over the network.
- **Pilot group**: a small set of machines that get a change first.
- **Group Policy software installation**: assigning MSI packages to computers through Group Policy.
