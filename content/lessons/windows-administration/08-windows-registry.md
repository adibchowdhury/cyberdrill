# Module 8: Windows Registry

## Lesson 1: Hives, keys and values

Sometimes the setting you need is not in any options screen. A business application behaves one way by default, its vendor tells you to "set ExportMode to 2", and the only place that setting exists is the registry. The **registry** is the central configuration database of Windows. The operating system, drivers, services and applications all keep their settings in it, and a large share of administration and troubleshooting comes down to reading or changing one registry value. This lesson explains how the registry is organised so that, given a path from a vendor or a ticket, you know exactly what you are looking at and what a change to it will affect. We will follow one example through the module: the accounting team's ledger application, whose setting lives at `HKLM\Software\Harborline\LedgerApp`.

### Why the registry exists

Early Windows programs kept settings in scattered text files. That made it hard to find them, protect them or apply the same setting to many programs. The registry replaced this with one structured store with a single set of rules: every setting has a place, a name, a type and permissions that decide who may change it. Windows itself reads it constantly. When a service starts, the Service Control Manager looks up how to start it in the registry. When you sign in, your desktop preferences are loaded from it.

### Keys and values

The registry is organised like a file system, with different words. A **key** is a container, like a folder. It can hold **subkeys**, which are keys inside it, and **values**. A **value** is one named setting, and it holds data of a particular type. So the path `HKLM\Software\Harborline\LedgerApp` is a key called LedgerApp, inside a key called Harborline, inside a key called Software. The application's settings would be values inside LedgerApp, such as a value named ExportMode with the number 2 as its data. Every key also has an unnamed **(Default)** value, which is often empty.

Each value has a **type** that says what kind of data it holds. Writing the wrong type is a classic mistake, because a program that expects a number may ignore or reject text.

| Type | Holds | Typical use |
| --- | --- | --- |
| REG_SZ | A text string | Names, paths, descriptions |
| REG_DWORD | A 32-bit number | Switches and options such as 0 or 1, counts, modes |
| REG_QWORD | A 64-bit number | Very large numbers |
| REG_MULTI_SZ | A list of strings | Lists such as dependencies |
| REG_EXPAND_SZ | Text containing variables such as `%SystemRoot%` | Paths that depend on the machine |
| REG_BINARY | Raw bytes | Data that is not text or a number |

A setting of "on or off" is nearly always a DWORD where 1 means on and 0 means off. The vendor's instruction for our example says "DWORD ExportMode = 2", so it must be a REG_DWORD with the data 2.

### The five root keys

The top of the registry is divided into **root keys**, which behave like drive letters. Their names start with HKEY and are usually abbreviated.

| Root | Abbreviation | What it holds |
| --- | --- | --- |
| HKEY_LOCAL_MACHINE | HKLM | Settings for the whole computer, whoever is signed in |
| HKEY_CURRENT_USER | HKCU | Settings for the user who is signed in now |
| HKEY_USERS | HKU | Settings for every loaded user profile |
| HKEY_CLASSES_ROOT | HKCR | File type associations and COM registrations |
| HKEY_CURRENT_CONFIG | HKCC | The hardware profile currently in use |

Two of these are the ones you will use most, and the difference between them matters. HKLM applies to the computer, so a change there affects every user and needs administrator rights. HKCU applies to one person. In fact HKCU is only a shortcut to that person's own section inside HKU, which is named after their security identifier. HKCR is a merged view of two places, HKLM\Software\Classes and HKCU\Software\Classes. HKCC is a link to a small part of HKLM. So there are really two main trees, HKLM and HKU, and the others are views into them.

Inside HKLM the keys you meet most often are SOFTWARE (settings for installed programs and Windows features), SYSTEM (boot, drivers and services) and SAM and SECURITY (accounts and security policy, which you cannot browse as an ordinary user). The service settings sit under `HKLM\SYSTEM\CurrentControlSet\Services`, with one subkey per service. `CurrentControlSet` is a link to the set of configuration the computer started with, normally named ControlSet001.

### Hives: where the registry lives on disk

The registry looks like one tree, but it is stored in several files called **hives**. The machine hives are in `C:\Windows\System32\config`, named SYSTEM, SOFTWARE, SAM, SECURITY and DEFAULT. Each user's own settings are in a file named `NTUSER.DAT` in the root of their profile folder. Windows loads these files at startup or sign-in and presents them as one tree. You rarely touch the files directly, but the idea explains useful facts. A user's HKCU is not available when they are not signed in, because their hive is not loaded. A backup of the registry means a backup of these files. And damage to one hive, such as SYSTEM, can stop Windows from starting while leaving the others intact.

### The 32-bit view on a 64-bit system

Windows Server 2025 is 64-bit, but it can still run older 32-bit programs. Those programs get their own view of part of HKLM\Software, which is stored under `HKLM\Software\WOW6432Node`. If a 32-bit application's setting seems to be missing from `HKLM\Software\Harborline`, check `HKLM\Software\WOW6432Node\Harborline` before concluding the vendor's path is wrong. Windows keeps the two views apart on purpose, so that a 32-bit and a 64-bit version of the same program cannot overwrite each other's settings. Registry Editor shows both in one tree, and `reg.exe` can choose a view with `/reg:32` or `/reg:64`. When a vendor's change seems to have no effect, one cause is that you wrote to the 64-bit view of a key that a 32-bit program reads from the other one.

### Reading a path from a ticket

Given the instruction "set DWORD ExportMode to 2 at HKLM\Software\Harborline\LedgerApp", work through it in order. HKLM tells you the setting is machine-wide, so you need administrator rights and the change affects every user of that PC. `Software\Harborline\LedgerApp` is the key. ExportMode is the value name, DWORD is the type and 2 is the data. If the instruction does not say which root key to use, do not guess: settings in HKCU affect only the account that is signed in, so changing HKCU while signed in as an administrator will not change what another user sees.

### In practice

- Windows services are configured under `HKLM\SYSTEM\CurrentControlSet\Services`. The Print Spooler's startup type is the Start value of the Spooler subkey.
- Remote Desktop is controlled by the `fDenyTSConnections` value under `HKLM\SYSTEM\CurrentControlSet\Control\Terminal Server`. 0 means connections are allowed.
- A per-user preference, such as a program's window layout, lives under HKCU, so changing it from an administrator account changes only the administrator's copy.

### Common mistakes

- Changing HKCU while signed in as an admin to fix another user's setting. It changes your own settings, not theirs.
- Editing a value without knowing its type, for example writing text into what must be a DWORD.
- Looking only in `HKLM\Software` for a 32-bit program's settings and missing `WOW6432Node`.
- Treating the registry as a safe place to explore. It has no undo, which the next lessons deal with.

### Key ideas

- The registry is a tree of keys (containers) holding values (named, typed settings).
- Root keys: HKLM for the computer, HKCU for the signed-in user, HKU for all loaded profiles, HKCR for file types and COM, HKCC for the current hardware profile.
- Common value types are REG_SZ, REG_DWORD, REG_QWORD, REG_MULTI_SZ, REG_EXPAND_SZ and REG_BINARY.
- Hives are the files behind the tree: the machine hives in `C:\Windows\System32\config` and a user's `NTUSER.DAT`.
- 32-bit programs on 64-bit Windows may use `WOW6432Node`.

### Key terms

- **Key**: a folder-like container in the registry.
- **Value**: a named, typed setting inside a key.
- **Hive**: a registry file on disk that backs part of the tree.
- **HKLM**: the root key for machine-wide settings.
- **HKCU**: the root key for the signed-in user's settings.
- **REG_DWORD**: a 32-bit number value.

## Lesson 2: Navigate with Registry Editor

You now know how the registry is organised. The next step is to look at it. **Registry Editor** is the graphical tool for browsing and editing it, and it is what you will use to find the LedgerApp key, check what is there before you change anything and, when needed, make a quick edit. It is also an unforgiving tool. Changes take effect immediately, there is no Save button and no undo, so this lesson teaches how to move around confidently and the habits that keep a mistake from becoming an outage.

### Opening Registry Editor

Press Windows key + R, type `regedit` and press Enter, or type `regedit` at a command prompt or in PowerShell. Windows asks for permission through User Account Control, because only an administrator can change machine-wide keys. If you open it without elevation, you can still read most keys, but writes to HKLM fail. On a server, work from an administrator account and keep the window open only as long as you need it. If you prefer to stay in a console, PowerShell can reach the same keys, which is the subject of lesson 3, but Registry Editor remains the best tool for looking around when you do not yet know where a setting is.

### The layout of the window

The window has two panes. The left pane is a tree of keys, starting with the five root keys. Click the arrow beside a key to expand it. The right pane shows what is inside the key you selected, as three columns: the **Name** of each value, its **Type** and its **Data**. A new key shows at least the **(Default)** value, which has no data until someone sets it. The status bar shows the full path of the selected key, which is useful when you need to copy it into a ticket.

Look at the icons in the Type column. Values with REG_SZ, REG_EXPAND_SZ and REG_MULTI_SZ show a red "ab" icon for text. REG_DWORD and REG_QWORD show a blue binary icon, and the data is displayed with the hexadecimal number first and the decimal one in brackets, for example `0x00000002 (2)`. Reading the type from the column is how you confirm that a value is what the vendor said it should be.

### Getting to the right key quickly

You could click down the tree, but the **address bar** under the menu is faster. Paste a full path and press Enter, and the editor jumps there:

```
Computer\HKEY_LOCAL_MACHINE\SOFTWARE\Harborline\LedgerApp
```

Spell the root out in full, as in the example, because that form always works. Paths are not case sensitive. When you do not know the location, **Edit > Find** (Ctrl+F) searches key names, value names and data, and F3 jumps to the next match. Searching the whole registry is slow and returns many results, so only use it when you cannot get the path any other way. Tell it exactly what to search (keys, values or data) to reduce the noise. Use **Favorites** to bookmark the keys you visit often.

### Viewing, adding and changing values

To see a value's data, double-click it. A box opens with the Value name, and the Value data. For a DWORD it also asks whether to show the number in **Hexadecimal** or **Decimal**. Be careful here: the number 10 in decimal is 0xA in hexadecimal, and typing 10 while the box is set to Hexadecimal sets the value to 16. For small numbers like 0, 1 and 2 the two are the same, which is why mistakes happen when the number gets larger.

To create a value, select the key, then use **Edit > New** (or right-click in the right pane) and pick the correct type, such as **DWORD (32-bit) Value**. A new value appears with the name highlighted, so type the name exactly as the vendor wrote it. Then double-click it to enter the data. The same menu creates new keys. To delete, select and press Delete, and Windows asks you to confirm.

The choice between DWORD (32-bit) and QWORD (64-bit) is easy to get wrong because both are offered on 64-bit Windows. A DWORD is the right choice unless the documentation says otherwise, and the vendor's request for "DWORD ExportMode" leaves no doubt.

### Permissions on keys

Registry keys have security settings, like files. Right-click a key and choose **Permissions** to see which users and groups can read or change it. Most of HKLM allows only administrators to write, and some keys are further restricted so that even an administrator cannot edit them without taking ownership first. If you get "Cannot edit" or "Error writing" for a key you believe you should be able to change, permissions are the first thing to check. Do not change permissions on system keys just to get around an error, as the restriction is usually deliberate.

### Looking at another computer

**File > Connect Network Registry** opens the registry of another computer, which can be useful when checking the same setting on the three accounting PCs. It needs the **Remote Registry** service to be running on the target, and an account that has access. On modern Windows that service is normally disabled or stopped, for good security reasons, so for repeated changes across several PCs a script run with PowerShell remoting is a better tool, as the next lesson explains. In the accounting office, the simplest approach is to sign in to each PC in turn, or to run the change by script, and then check each one with the same steps rather than assume the change has been applied everywhere.

### A safe routine for every edit

Make the same sequence of moves each time. Navigate to the key and read what is there, noting the current data. Export the key (right-click the key, choose **Export**, and save a `.reg` file) before you change anything. Make one change. Check the result in the editor and test that the application behaves as expected. Write the old and new values in the ticket. Lesson 4 explains the export in detail. The routine is deliberately boring. Each step makes the next one safer, and following it every time, even for a change that looks trivial, is what stops a rushed afternoon from turning into a restore.

### In practice

- Create the ledger setting: go to `HKEY_LOCAL_MACHINE\SOFTWARE\Harborline\LedgerApp`, choose Edit > New > DWORD (32-bit) Value, name it `ExportMode`, double-click it and enter 2.
- Bookmark the key: with it selected, choose Favorites > Add to Favorites, so you can return to it with one click.
- Before editing, right-click the key and choose Export to save a backup `.reg` file.

### Common mistakes

- Using Find across the whole registry when you already know the path. Paste the path into the address bar instead.
- Creating a QWORD when the setting expects a DWORD.
- Typing a decimal number while the box is set to Hexadecimal, or the other way round.
- Editing the registry without exporting the key first.
- Misspelling the value name. A value called `ExportMod` is a different value, and the application ignores it without any error.

### Key ideas

- Registry Editor (`regedit`) shows keys on the left and each key's values (name, type, data) on the right.
- The address bar jumps straight to a pasted path. Find is slow and a last resort.
- Choose the correct value type when creating a value, and check whether the number base is hexadecimal or decimal.
- Keys have permissions, and network access to another computer's registry needs the Remote Registry service.
- Changes apply immediately with no undo, so read first and export before you edit.

### Key terms

- **regedit**: the Registry Editor program.
- **Favorites**: bookmarked registry paths in Registry Editor.
- **(Default)**: the unnamed value that every key has.
- **Remote Registry**: the service that allows another computer to read the registry over the network.
- **Permissions**: the access rules on a registry key.

## Lesson 3: Read and change values with PowerShell

Registry Editor is fine for one change on one computer. The accounting team has three PCs, though, and Priya's ticket asks you to prove what you changed. Clicking through a window leaves no record and is easy to get wrong on the third machine. PowerShell treats the registry like a drive, so the commands you already know for files work on keys and values, and a change can be typed, pasted into the ticket and repeated exactly. This lesson shows how to read, create, change and remove registry values from the command line, and why the type of a value deserves attention each time.

### The registry as drives

PowerShell uses **providers** to present different stores as if they were drives. The FileSystem provider gives you `C:` and `D:`. The Registry provider gives you two drives that appear alongside them: `HKLM:` for HKEY_LOCAL_MACHINE and `HKCU:` for HKEY_CURRENT_USER. Other roots, such as HKEY_USERS, are not mapped by default, though you can reach them with `Registry::HKEY_USERS\...`. You can move into the registry like a folder:

```powershell
Set-Location HKLM:\SOFTWARE
Get-ChildItem
```

`Get-ChildItem` lists the **subkeys** of the current key, not values. This is the first place where the file system comparison needs care: in the registry, keys are the "folders" and values are **properties** of a key. Because of that, the commands that deal with values have "ItemProperty" in their name. Commands with only "Item" (`Get-Item`, `New-Item`, `Remove-Item`) deal with keys.

### Reading a value

`Get-ItemProperty` reads the values of a key. Give it the path and, if you only want one value, its name:

```powershell
Get-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server' -Name fDenyTSConnections
```

```
fDenyTSConnections : 0
PSPath             : Microsoft.PowerShell.Core\Registry::HKEY_LOCAL_MACHINE\SYSTEM\...
PSChildName        : Terminal Server
```

The extra PS-prefixed lines describe where the value was found and can be ignored. The result is an object, as everything in PowerShell is, so `(Get-ItemProperty -Path '...' -Name fDenyTSConnections).fDenyTSConnections` gives you the number alone. A shorter way is `Get-ItemPropertyValue -Path '...' -Name fDenyTSConnections`, which returns just the data. Quote the path with single quotes when it contains spaces, as the path above does ("Terminal Server").

To see every value in a key at once, run `Get-ItemProperty` with only the path. To see the **type** of a value, which these commands do not show, use `(Get-Item -Path 'HKLM:\...').GetValueKind('ExportMode')`, which prints DWord, String and so on, or use `reg query` as described below.

### Creating a value with its type

`New-ItemProperty` creates a value, and its `-PropertyType` parameter sets the type. The names differ slightly from the registry's own: String is REG_SZ, ExpandString is REG_EXPAND_SZ, MultiString is REG_MULTI_SZ, DWord is REG_DWORD, QWord is REG_QWORD and Binary is REG_BINARY.

```powershell
New-ItemProperty -Path 'HKLM:\SOFTWARE\Harborline\LedgerApp' -Name ExportMode -Value 2 -PropertyType DWord
```

If the key itself does not exist yet, create it first with `New-Item`:

```powershell
New-Item -Path 'HKLM:\SOFTWARE\Harborline\LedgerApp' -Force
```

`-Force` creates every missing key in the path in one step. Use `Test-Path 'HKLM:\SOFTWARE\Harborline\LedgerApp'` beforehand to find out whether it exists, which prints True or False. A script that creates a value when it is already present gets an error, so a careful script tests first.

### Changing an existing value

`Set-ItemProperty` changes the data of a value that is already there:

```powershell
Set-ItemProperty -Path 'HKLM:\SOFTWARE\Harborline\LedgerApp' -Name ExportMode -Value 2
```

It is quick, but it does not make you declare the type, and that is the trap. If the value does not exist, `Set-ItemProperty` creates it and decides the type from the data you pass. Whether that is the type the application wants should never be assumed. The safe habit is to read the value back afterwards and confirm both data and type. The command also accepts `-Type DWord` for the registry, which states your intent. For a setting that has to be a particular type, `New-ItemProperty` with `-PropertyType` is the clearest choice when creating, and `Set-ItemProperty` is for changing something already there.

### Removing values and keys

`Remove-ItemProperty` deletes one value and leaves the key alone, while `Remove-Item` deletes a key and, with `-Recurse`, everything under it:

```powershell
Remove-ItemProperty -Path 'HKLM:\SOFTWARE\Harborline\LedgerApp' -Name ExportMode
```

Deleting is permanent. Add `-WhatIf` to see what would be removed without removing it, and export the key first, as the next lesson explains. Take care with the difference between the two commands. `Remove-ItemProperty` with the wrong value name does little harm, because the key and its other values survive. `Remove-Item -Recurse` on the wrong key can delete a whole branch that a program or Windows depends on, and the registry has no recycle bin. Check the path with `Get-ItemProperty` first and read it back to yourself before pressing Enter.

### The older tool: reg.exe

`reg.exe` is a command-line program that has been part of Windows for many years and works in any command prompt, in scripts and in recovery environments where PowerShell may not be available. You will see it in vendor instructions, so recognise its forms:

```
reg query "HKLM\SOFTWARE\Harborline\LedgerApp"
reg add "HKLM\SOFTWARE\Harborline\LedgerApp" /v ExportMode /t REG_DWORD /d 2 /f
reg delete "HKLM\SOFTWARE\Harborline\LedgerApp" /v ExportMode /f
```

`/v` names the value, `/t` gives the type, `/d` gives the data and `/f` skips the confirmation prompt. `reg query` shows the type next to each value, which makes it a handy way to check one. Note that `reg.exe` uses full key names such as `HKLM\...` with no colon, while PowerShell uses `HKLM:\...` with one.

### Running as administrator

Writing to HKLM needs elevation. If PowerShell is not running as administrator, the commands above fail with "Requested registry access is not allowed". Open PowerShell with **Run as administrator**. Writing to HKCU does not need elevation, but it changes only the account you are signed in as. You can tell that a window is elevated because its title bar begins with Administrator. If you are unsure, close it and start again from the Start menu with Run as administrator, rather than testing by trying a change. The error appears only when you write, so reading a key from a normal window works and can mislead you into thinking everything is fine.

### Doing it for three PCs, and recording it

Once the commands work on one machine, the same lines can be pasted in each PC's administrator PowerShell, or sent to all three with remoting (`Invoke-Command -ComputerName ...`, which later modules cover). Either way, record the evidence: read the value before and after, and paste both outputs in the ticket. A reviewer who reads the ticket later should be able to see the value before, the command you ran and the value after, without having to ask you anything. Doing the read and write together in one pasted block also makes a mistake on the third PC less likely, because you copy exactly what worked on the first.

```powershell
Get-ItemProperty -Path 'HKLM:\SOFTWARE\Harborline\LedgerApp' -ErrorAction SilentlyContinue
Set-ItemProperty -Path 'HKLM:\SOFTWARE\Harborline\LedgerApp' -Name ExportMode -Value 2
Get-ItemProperty -Path 'HKLM:\SOFTWARE\Harborline\LedgerApp'
```

### In practice

- Before the change: read the current data and note it in the ticket as the old value. After the change: read it again as the new value.
- Check that a key exists before writing into it with `Test-Path`.
- Quote any path containing spaces, using single quotes.

### Common mistakes

- Using `Set-ItemProperty` on a value that does not exist and not checking the type that was created.
- Forgetting to run PowerShell as administrator when writing to HKLM.
- Using `Get-ChildItem` expecting to see values. It lists subkeys. Use `Get-ItemProperty` for values.
- Mixing up the two path styles: `HKLM:\...` in PowerShell, `HKLM\...` in `reg.exe`.

### Key ideas

- PowerShell exposes `HKLM:` and `HKCU:` as drives. Keys are items, and values are item properties.
- `Get-ItemProperty` reads, `New-ItemProperty` creates with `-PropertyType`, `Set-ItemProperty` changes, `Remove-ItemProperty` deletes a value.
- `New-Item` creates a key, and `Test-Path` checks whether a key exists.
- `reg query`, `reg add` and `reg delete` do the same work from any command prompt.
- Record the value before and after every change.

### Key terms

- **Provider**: the part of PowerShell that exposes a store, such as the registry, as a drive.
- **Registry drive**: `HKLM:` or `HKCU:` in PowerShell.
- **PropertyType**: the registry value type given when creating a value.
- **reg.exe**: the command-line registry tool.
- **Elevation**: running a program with administrator rights.

## Lesson 4: Export and import keys

Before you change a registry value you should be able to say how you will put it back. The accounting PCs' ledger application depends on one key, and if the new setting breaks the export feature, Priya needs the old state restored in minutes, not rebuilt from memory. Exporting a key saves its contents to a text file, and importing that file writes the contents back. This lesson explains what an export contains, how to make and restore one, and the important limit of an import, which is that it does not undo everything.

### What a .reg file is

A **.reg file** is a plain-text snapshot of a registry key, its values and its subkeys. You can open one in Notepad. This is what an export of the ledger key looks like:

```
Windows Registry Editor Version 5.00

[HKEY_LOCAL_MACHINE\SOFTWARE\Harborline\LedgerApp]
"ExportMode"=dword:00000001
"CompanyName"="Harborline Ltd"
```

The first line identifies the file format. A line in square brackets is a key. Each line below it is a value: the name in quotes, an equals sign, and the data. The type is shown in the data: `dword:` for a DWORD written in eight hexadecimal digits, plain quoted text for a string, and `hex:` for binary data and the other types. Because it is text, you can read it, compare two of them, store it with the ticket and review it before you use it. That last point matters, because a `.reg` file can contain any registry change at all.

### Making an export

In Registry Editor, right-click the key and choose **Export**, pick a folder, and give the file a name that says what it is and when it was made, such as `LedgerApp-before-2026-12-23.reg`. In the save box check that **Selected branch** is chosen, which saves only the key you clicked and everything under it. If **All** is chosen, you export the whole registry, a huge file that is rarely what you meant.

The command line does the same with `reg export`:

```
reg export "HKLM\SOFTWARE\Harborline\LedgerApp" C:\Backup\LedgerApp-before.reg
```

Add `/y` to overwrite an existing file without a prompt. PowerShell can run this command directly. Create the destination folder first (`New-Item -ItemType Directory C:\Backup`), because `reg export` will not create it.

### Importing: putting it back

To restore, use **File > Import** in Registry Editor, double-click the `.reg` file, or run:

```
reg import C:\Backup\LedgerApp-before.reg
```

Double-clicking asks whether you are sure, because the file is about to change the registry. Importing is also called merging, and the word is accurate: the file's contents are **merged** into what is already there. For every value in the file, Windows writes the file's data, creating the value if it is missing and overwriting it if it exists. Both actions need administrator rights for HKLM.

### What an import does not do

This is the part that catches people. An import only adds and overwrites. It never removes anything that is not mentioned in the file. Suppose you exported the ledger key when it had two values, and afterwards the change created a third value, `ExportMode`. Importing the old file restores the first two values, but the new `ExportMode` value stays where it is. The key does not return to its earlier state; it ends up with the old values plus whatever you added.

For the rollback to be complete, you need to remove what the change created, and the `.reg` format can do this. Putting a minus sign in front of a key name deletes the whole key, and putting `-` as the data of a value deletes that value:

```
Windows Registry Editor Version 5.00

[HKEY_LOCAL_MACHINE\SOFTWARE\Harborline\LedgerApp]
"ExportMode"=-
```

Importing this file removes the `ExportMode` value and touches nothing else. So the rollback for a change that adds a value is a small `.reg` file that deletes it, and the rollback for a change that overwrites a value is the export you took beforehand. For a change that does both, you can have both in one file.

### The rollback routine

The diagram shows the safe routine. Follow the arrows: export first, then change, then test. If the test fails, import the export (and remove anything new) to return to where you started.

{{visual:registry-export-rollback}}

In practice the rollback is rarely needed, but when it is needed it is needed quickly, by someone under pressure. That is why each step below is written for the ticket: the person undoing the change at the end of a long day should not have to remember what you did. Keep the export, any cleanup file and your notes together in one folder named after the ticket.

Write it down as steps for the ticket:

1. Read the key and note the current values.
2. Export the key to `C:\Backup` with a dated name.
3. Make one change and test the application.
4. If it fails, import the export and delete any value the change added.
5. If it works, keep the export with the ticket, because it is your record of the old state.

### Copying settings between machines

The same files move settings from one computer to another. Export the key from a PC where the application is set up correctly, copy the `.reg` file to the others and import it there. This is a quick way to give the three accounting PCs the same setting. Check the contents first: a key under HKCU in the file would apply to the account that imports it, not to every user, and some values contain machine-specific data such as paths and identifiers.

### Why you review a .reg file before opening it

Double-clicking a `.reg` file attached to an email or downloaded from a website is a real risk. One can disable security features, change what programs open or delete keys that Windows needs. Open the file in Notepad first and read it. If you did not write it and do not understand every line, do not import it.

The same care applies to files you export yourself and then copy around. A `.reg` file from your own backup folder is safe because you know where it came from, but one that has been edited by someone else, or that sat on a shared drive that others can write to, deserves the same reading before you merge it.

### In practice

- Before changing the ledger key: `reg export "HKLM\SOFTWARE\Harborline\LedgerApp" C:\Backup\LedgerApp-before.reg`. After a successful change, keep the file and attach it to the ticket.
- If the change must be undone: run `reg import C:\Backup\LedgerApp-before.reg`, then remove the value the change added with `Remove-ItemProperty`.
- Open a `.reg` file in Notepad before importing it, especially one you did not write.

### Common mistakes

- Assuming an import fully restores a key. Values created after the export remain.
- Double-clicking `.reg` files from emails or downloads without reading them.
- Exporting "All" instead of "Selected branch" and ending up with a file that is hundreds of megabytes.
- Saving the export on the same machine only. If the machine will not start, the backup is out of reach, so copy it elsewhere too.
- Giving exports names like `backup.reg`, so nobody can tell which change they belong to.

### Key ideas

- A `.reg` file is a text export of keys and values that can be read, stored and imported.
- Export in Registry Editor or with `reg export`. Import with `reg import`, File > Import or by double-clicking.
- An import adds and overwrites values but does not delete anything that is not in the file.
- To delete in a `.reg` file, use a minus sign before a key name or `"Name"=-` for a value.
- Always export before a change, and read any `.reg` file you did not write before importing it.

### Key terms

- **.reg file**: a text export of registry keys and values.
- **Merge**: applying a `.reg` file by adding and overwriting values.
- **Rollback**: the steps that return a system to its state before a change.
- **Selected branch**: the export option that saves only the chosen key and its subkeys.

## Lesson 5: Back up and recover the registry

A single exported key protects you against one planned change. But the registry can also be damaged in ways nobody planned: a faulty installer, a bad script that touched the wrong path, a disk problem or an administrator mistake in a key that Windows needs to start. When that happens, the question is how far back you can go and how quickly. This lesson covers the layers of protection, from the narrow and fast to the broad and slow, and what to do when Windows will no longer start. It finishes the ledger task by showing what to record so that the change can be defended and reversed later.

### Layer one: export the key before you change it

The first and best protection is the one from the previous lesson. An export of the exact key you are about to change is small, fast and specific, and restoring it touches nothing else. It cannot help if the damage is somewhere you did not export, so it is no substitute for the layers below, but for planned changes it is the one you will use every time. It also costs almost nothing. A key such as the ledger application's is a few lines of text, so there is never a reason to skip it on the grounds of time. Keep the export next to the ticket rather than only on the PC you are changing, so that it is still there if that PC is the thing that breaks.

### Layer two: System Restore

**System Restore** takes snapshots called restore points of important system files and the registry, and can return the computer to one. It is a feature of Windows client editions such as Windows 11, where restore points are created before installing drivers and some updates. On a client PC you can make one yourself before a risky change:

```powershell
Checkpoint-Computer -Description "Before LedgerApp registry change" -RestorePointType MODIFY_SETTINGS
```

`Checkpoint-Computer` needs administrator rights and requires System Restore to be turned on for the drive. It cannot create more than one restore point in 24 hours: a second attempt the same day fails with an error saying that a restore point was already created within the past 24 hours. Windows Server does not include System Restore, so on a server this layer is not available and you rely on the next one. The accounting PCs are client computers, so for them a restore point is a sensible extra safety net.

System Restore does not restore your documents, and it does not roll back every part of an application's data. It is designed for the case where a change makes Windows behave badly.

### Layer three: backups that include the registry

The registry hives are files, and any backup that copies the system volume correctly includes them. On a server, the protection that matters is a **system state backup** or a full server backup. Windows Server Backup (a feature you install) can back up system state, which includes the registry among other critical items, and it can restore it. Many organisations use third-party or cloud backup products that do the same. Before you change a critical key on a server, check that a recent backup exists and that someone has tested a restore, because a backup nobody has restored is only a hope.

### What no longer helps: the RegBack folder

Older guides tell you to copy the files in `C:\Windows\System32\config\RegBack` over the damaged hives. Windows used to save copies there automatically. Since Windows 10 version 1803, Windows no longer makes those backups by default: the hive files still appear in the folder, but each one is 0 KB, so there is nothing to restore from. Microsoft says the change is by design and recommends a system restore point to recover from a corrupt hive. It documents a registry setting, `EnablePeriodicBackup`, that turns the old behaviour back on, but a deliberate backup of your own is better than relying on a default that is off.

### When Windows will not start

If a registry change stops Windows from booting, you can no longer reach Registry Editor or PowerShell on the machine. The **Windows Recovery Environment (WinRE)** is a small repair system that starts when Windows fails to boot repeatedly, or when you start from installation media and choose to repair the computer. From **Troubleshoot > Advanced options** you can open a **Command Prompt**, and on a client PC choose **System Restore**. In the command prompt you can use `reg load` to open a hive from the damaged installation, fix the value and `reg unload` it again. Note that in WinRE the drive letters can differ, so find the Windows volume first, usually with `dir` on each letter. This is delicate work, and the chance of needing it is the reason to export and to test before changing.

### Choosing the right layer

The layers are not alternatives so much as a ladder. Start with the smallest tool that fits the size of the change, and move up when the risk is higher or the thing you are changing is harder to rebuild. The table summarises the choice.

Two questions help you choose. How much would be lost if this change went wrong, and how long would it take to rebuild by hand? A single application setting on a PC costs minutes, so an export is enough. A change to how a server starts its services could cost a whole department its working day, so you want a tested backup behind it as well, and a second person who knows the plan.

| Situation | First choice |
| --- | --- |
| One planned change to one key | Export that key, then import it to roll back |
| Several changes on a client PC | Create a restore point as well |
| A critical key on a server | Confirm a recent system state or full backup exists |
| Windows will not start | Boot WinRE; restore from System Restore (client) or a backup, or repair the hive |

### Recording the change

A registry change that cannot be explained later is a risk of its own. For the ledger ticket, write down: the path (`HKLM\SOFTWARE\Harborline\LedgerApp`), the value name and type (`ExportMode`, DWORD), the old data (not set), the new data (2), the reason (the vendor's instruction for the export feature), who made the change and when, which computers it was applied to, and where the backup is (`C:\Backup\LedgerApp-before.reg`). With those details, anyone can later see what changed and put it back without guessing.

Make one change at a time and test after each. If you change five values together and the application stops working, you do not know which of the five was responsible, and rolling back all of them removes the others' benefit as well.

### In practice

- On a client PC, create a restore point before a risky change and confirm it exists by running `Get-ComputerRestorePoint`.
- On a server, check that the most recent backup includes system state before you edit a critical key.
- Write the path, old value, new value and reason into the ticket every time, and attach the export file.

### Common mistakes

- Making several registry changes at once, so it is unclear which one caused a problem.
- Assuming restore points exist on servers. Windows Server does not provide System Restore.
- Relying on the `RegBack` folder, which Windows no longer fills by default.
- Keeping the only backup on the machine you are changing.
- Never testing a restore until the day you need one.

### Key ideas

- Layer protection: an export of the key, then restore points on client PCs, then system state or full backups.
- System Restore and `Checkpoint-Computer` are for client Windows. Windows Server relies on backups.
- Since Windows 10 version 1803, the registry is not automatically backed up to `RegBack`.
- If Windows will not start, use the Windows Recovery Environment, then System Restore, a backup or a hive repair.
- Record path, old value, new value, reason and backup location for every change.

### Key terms

- **Restore point**: a saved snapshot that System Restore can return a client PC to.
- **System state backup**: a backup of the registry and other critical system data.
- **WinRE**: the Windows Recovery Environment, used to repair a computer that will not start.
- **Change record**: the written note of what was changed, from what, to what, and why.
