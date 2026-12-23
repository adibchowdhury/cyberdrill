# Module 6: Filesystem Management

## Lesson 1: NTFS, FAT32 and ReFS compared

A disk by itself is only a long row of numbered storage blocks. It has no idea what a file is, what a folder is, or who may open what. Something has to add those ideas, and that something is the **file system**. When you format a volume, you choose which file system goes on it, and that choice decides what the volume can do for years afterwards: whether you can set permissions on a folder, how large a single file may be, and how the volume survives a power cut. By the end of this lesson you will be able to name the main Windows file systems, explain what each is good for, and pick the right one for a drive.

### What a file system actually does

A **volume** is a storage area that has been formatted with a file system and usually has a drive letter, such as `D:`. A volume can be a whole disk or a part of one. The file system lays out a volume in a few parts. Space is handed out in fixed-size pieces called **clusters** (also called allocation units), so a file is really a list of clusters. A table records which clusters belong to which file. The file system also stores the **metadata** of each file: its name, size, dates, attributes and, on some file systems, its permissions.

Think of a library. The books are your data. The catalog that says which shelf holds which book, and who may borrow it, is the metadata. A library with no catalog still holds books, but nobody can find anything. Different file systems keep catalogs of very different quality, and that is what this lesson compares.

Our example runs through the whole module. A company has a file server called HQ-FS01. Its `D:` drive holds a `Finance` folder that the finance team uses every day, and the team wants an old-files archive on the same server. Choosing the file system for that `D:` volume is the first decision.

### NTFS: the default for Windows

**NTFS** (New Technology File System) is the file system Windows installs itself on and the one you will use for almost every internal drive. Its strength is that it records much more in its catalog than the older designs do.

NTFS stores a permission list, called an **access control list**, for every file and folder. That is what lets you say that only the Finance group may read `D:\Finance`. NTFS also supports encryption of individual files (the Encrypting File System, or EFS), compression, and disk quotas, which cap how much space a user may fill. Another feature is **journaling**. Before NTFS changes its catalog, it writes down what it is about to do. If the power fails halfway through, Windows reads that log at the next start and either completes or undoes the change, so the volume is not left half-updated and corrupt. Finally, NTFS handles very large files and volumes. How large depends on the cluster size you format with: with the default 4 KB clusters the largest volume or file is 16 TB, with 64 KB clusters it is 256 TB, and on Windows Server 2019 and later the largest cluster size allows up to 8 PB.

Windows itself is installed on an NTFS volume, and the official ReFS comparison lists booting as unavailable on ReFS. The `D:` drive on HQ-FS01 needs permissions and quotas as well, so NTFS is the right choice there.

### FAT32 and exFAT: simple and widely readable

**FAT32** comes from the days of MS-DOS and Windows 95. Its catalog is a simple table of clusters, with almost nothing besides names, sizes, dates and a few attributes. That simplicity is its one real advantage: nearly every device can read it, including cameras, TVs, game consoles, firmware and other operating systems. This is why the small **EFI System Partition** that a modern PC boots from is formatted as FAT32.

The costs are serious. FAT32 has no permissions, so anyone who can reach the drive can read everything on it. It has no journal, so a sudden unplug can corrupt it. And a single file can be at most 4 GB (precisely, one byte less than 4 GiB). Copy a 5 GB video onto a FAT32 stick and Windows refuses with a "file is too large" error, even though the stick has free space.

**exFAT** was designed for flash storage such as USB sticks and SD cards. It keeps the simple catalog and the wide compatibility, removes the 4 GB file limit, and works well with large flash drives. It still has no permissions and no journal. A practical rule: use exFAT for removable drives that move big files between computers, and FAT32 only when a device insists on it.

### ReFS: built to detect damage

**ReFS** (Resilient File System) was built for a different problem. On very large volumes, a disk can quietly return wrong data without reporting any error, a fault called silent corruption. ReFS stores checksums for its metadata and, if you choose, for file data. On every read it can compare the data to its checksum and notice that something has gone wrong. When the volume sits on a mirrored or parity Storage Spaces setup, ReFS can then fetch the good copy and repair the damage while the volume stays online. ReFS also has features aimed at virtual machines: block cloning makes copying a large virtual disk file almost instant, and a scheduled scrubber looks for damage before anyone reads the file.

ReFS gives some things up. Microsoft's comparison lists these as unavailable on ReFS: disk quotas, removable media, shrinking a volume, and booting from the volume. So the Windows system drive cannot be ReFS. ReFS does keep permissions, BitLocker, hard links and junctions. Microsoft recommends it for specific uses, mainly Storage Spaces and Storage Spaces Direct holding virtual machines or backups, and still positions NTFS as the file system for general-purpose use.

### Choosing between them

| File system | Permissions | Largest file | Typical use |
| --- | --- | --- | --- |
| NTFS | Yes | Very large (16 TB with the default 4 KB clusters, up to 8 PB with the largest clusters) | System drives, file servers, almost every internal drive |
| FAT32 | No | 4 GB | EFI System Partition, devices that require it |
| exFAT | No | Very large | USB sticks and SD cards used across computers |
| ReFS | Yes | Extremely large (35 PB) | Data volumes on Storage Spaces: virtual machines, backups |

When in doubt, choose NTFS. Move to ReFS only when you have a storage design that benefits from it, and to exFAT or FAT32 only for portable drives. The wrong choice has a real penalty, and it is easy to miss until a drive is already in use. Changing a file system later means copying the data off, reformatting and copying it back. Files on FAT32 or exFAT lose their NTFS permissions the moment you copy them there, so a confidential folder copied to a USB stick becomes readable by anyone who plugs the stick in.

### In practice

Omar from Finance asks you to confirm that the department drive is safe for permissions. List the volumes and read the `FileSystemType` column:

```powershell
Get-Volume
```

```text
DriveLetter FriendlyName FileSystemType DriveType HealthStatus SizeRemaining      Size
----------- ------------ -------------- --------- ------------ -------------      ----
C           System       NTFS           Fixed     Healthy           41.2 GB   99.4 GB
D           Data         NTFS           Fixed     Healthy          312.8 GB    500 GB
E           USB          FAT32          Removable Healthy            1.9 GB     16 GB
```

`D:` is NTFS, so permissions will work. The USB stick is FAT32, which explains why it cannot take a large backup file. The same answer is in File Explorer under the drive's Properties, and `fsutil fsinfo volumeinfo D:` prints it as "File System Name".

To create a new data volume you format it:

```powershell
Format-Volume -DriveLetter E -FileSystem NTFS -NewFileSystemLabel Data
```

`-DriveLetter` picks the volume, `-FileSystem` picks NTFS, ReFS, exFAT or FAT32, and `-NewFileSystemLabel` sets the name shown in Explorer. Formatting erases everything on the volume, so check the drive letter twice before pressing Enter.

### Common mistakes

- Copying a 5 GB file to a FAT32 USB stick and getting "file too large". Reformat the stick as exFAT, or split the file.
- Assuming permissions travel with files. They stay behind on FAT32 and exFAT, so protected data copied there is open to anyone.
- Choosing ReFS for a server's system drive because it sounds newer. Windows cannot boot from it.
- Formatting the wrong drive letter. Format-Volume does not ask which disk you meant.

### Key ideas

- A file system turns raw storage into files and folders, with a catalog of names, sizes, dates and sometimes permissions.
- NTFS adds permissions, encryption, compression, quotas and journaling, and is the right choice for Windows system and data volumes.
- FAT32 is simple and readable almost everywhere, but has no permissions and a 4 GB file limit.
- exFAT removes the file size limit for flash drives but still has no permissions.
- ReFS detects and repairs corruption on large volumes, but cannot boot Windows and has no quotas.

### Key terms

- **File system**: the structure that organizes files and folders on a volume.
- **Volume**: a formatted storage area, usually with a drive letter.
- **Cluster (allocation unit)**: the fixed-size piece of space a file system hands out.
- **Metadata**: the information about a file, such as name, size, dates, attributes and permissions.
- **Journaling**: logging changes before making them so a volume recovers after a crash.
- **NTFS**: the standard Windows file system with permissions, encryption and compression.
- **FAT32**: an old, simple file system with a 4 GB file limit.
- **exFAT**: a flash-drive file system without the 4 GB limit.
- **ReFS**: a file system built for data integrity on very large volumes.

## Lesson 2: File attributes

Suppose Omar tells you that a spreadsheet has "disappeared" from the Finance folder, or that nobody can save changes to a template. The file is usually fine. Something about how Windows treats it has changed, and the cause is often a small flag called an attribute. Attributes are among the first things to check when files behave oddly, and you will also use them to prepare folders for backup and cleanup. This lesson explains what each attribute means, what it does not do, and how to read and change them.

### What an attribute is

Every file and folder on NTFS, FAT32 and exFAT carries a handful of on/off flags stored next to its name and dates. Each flag is an **attribute**. An attribute is either set (on) or cleared (off), and it tells Windows or a program to treat the item in a particular way. The attributes are separate from the contents of the file and separate from permissions, which say who may do what. Attributes apply to everyone.

Keeping those two ideas apart avoids most confusion. Permissions are the lock on the door. Attributes are more like a sticky note on the file saying "handle with care" or "don't list this". A sticky note can be peeled off by anyone allowed to touch the file.

### The four attributes you will meet most

The **Read-only** attribute (R) tells programs not to change or delete the file. If a user opens a read-only template and presses Save, the program refuses or offers "Save as". Read-only on a folder behaves differently: for folders Windows uses it mainly to mark special folders, and it does not stop you from adding files. Many people expect otherwise, so do not rely on it to protect a directory.

The **Hidden** attribute (H) removes the item from ordinary listings. File Explorer does not show it, and `dir` skips it, unless you ask to see hidden items. The file is still there, still readable and still deletable by anyone who knows its name.

The **System** attribute (S) marks files the operating system itself depends on, such as the page file or boot files. By convention, an item that has both Hidden and System set is a **protected operating system file**, and Explorer hides these even when you choose "Show hidden files", unless you also turn off "Hide protected operating system files". The warning on that option is real: deleting such files can stop Windows from starting.

The **Archive** attribute (A) is a bookkeeping flag. Windows sets it on a file whenever the file is created or changed. A backup tool that looks at this flag can copy only the files that changed and then clear the flag, so the next backup knows what is new. Some tools use the flag; modern backup products usually track changes in other ways, so you will mostly see A on every recently modified file and can ignore it.

Other attributes exist (for example Offline, Not Content Indexed and Pinned for cloud sync), but these four are the ones you will change by hand.

### Reading and changing attributes

In Command Prompt, `attrib` displays and changes attributes. With only a file name it shows the flags in front of the path:

```text
C:\> attrib D:\Finance\budget.xlsx
A    R       D:\Finance\budget.xlsx
```

Here the file has Archive and Read-only set. To set or clear a flag, put `+` or `-` before its letter:

```text
attrib +r D:\Finance\template.xlsx
attrib -h -s D:\Finance\old-report.xlsx
attrib -r D:\Finance\*.* /s
```

The first line makes a template read-only. The second clears Hidden and System from one file. The third clears Read-only from every file in `D:\Finance` and, because of `/s`, from every subfolder as well. Microsoft's reference adds a point that matters: if a file has System or Hidden set, you must clear those first, in a command of their own, before `attrib` will change its other attributes. Add `/d` when you want folders themselves to be processed, not just the files in them.

PowerShell shows the same information in the `Mode` column of `Get-ChildItem`. Each letter position stands for one attribute, and a dash means "not set":

```powershell
Get-ChildItem D:\Finance -Force
```

```text
Mode    LastWriteTime     Length Name
----    -------------     ------ ----
d-----  3/04/2025 9:12 AM        Reports
-a----  5/11/2025 4:40 PM  18432 budget.xlsx
-ar---  1/06/2025 2:15 PM  22016 template.xlsx
-a-h--  9/02/2025 8:03 AM    164 .scratch.tmp
```

`d` is a directory, `a` is Archive, `r` is Read-only, `h` is Hidden and `s` is System. Without `-Force`, PowerShell leaves the hidden `.scratch.tmp` out of the list. You can also change a flag in code, for example `Set-ItemProperty -Path D:\Finance\template.xlsx -Name IsReadOnly -Value $false`.

### Why attributes are not security

Because attributes are only flags, they give no protection against someone determined or simply curious. Anyone who can write to a file can clear its Read-only flag. Anyone can type a hidden file's name or switch on "Hidden items" in Explorer. A manager who "hides" payroll data by setting the Hidden attribute has protected nothing: permissions on the folder do that job. Use attributes to prevent accidents and to keep clutter out of sight, and use NTFS permissions for anything confidential.

### In practice

Omar reports that files in a project folder are missing. First look with hidden items shown:

```powershell
Get-ChildItem D:\Finance\Projects -Force
```

If the files appear with an `h` in the Mode column, a cleanup script or an old tool hid them. Make them visible again with:

```text
attrib -h -s D:\Finance\Projects\*.* /s
```

If the complaint is "I can't save my changes", run `attrib` on the file. An `R` in the output explains it, and `attrib -r` fixes it, assuming the file really should be editable. If you are not sure why a file was marked read-only, ask first: someone may have set it on purpose to guard a master copy.

### Common mistakes

- Believing hidden means secure. The file is only left out of listings.
- Clearing the System attribute on real operating system files during a cleanup. Windows may then show them where users can delete them.
- Running `attrib -r` on a whole tree to fix one file, which also unlocks master copies that were protected on purpose.
- Trying to clear `-r` on a file that is also Hidden and System and not understanding why nothing changes. Clear Hidden and System first.

### Key ideas

- An attribute is an on/off flag on a file or folder that changes how Windows or programs treat it.
- Read-only blocks changes, Hidden leaves the item out of listings, System marks operating system files, and Archive marks files changed since the last backup.
- Hidden plus System makes a protected operating system file, which Explorer hides more strictly.
- `attrib` shows and sets attributes in Command Prompt, and the `Mode` column of `Get-ChildItem` shows them in PowerShell.
- Attributes are not permissions, so they never protect confidential data.

### Key terms

- **Attribute**: a flag on a file or folder, such as Read-only or Hidden.
- **Read-only**: an attribute that tells programs not to modify or delete the file.
- **Hidden**: an attribute that leaves an item out of normal listings.
- **System**: an attribute that marks files the operating system uses.
- **Archive**: an attribute set when a file changes, used by some backup tools.
- **Protected operating system file**: a file that is both hidden and system.

## Lesson 3: Paths, names and Windows naming rules

Every script you write, every shortcut you build and every backup job you set up depends on telling Windows where a file is. That location is the file's **path**, and the file's name must follow rules that Windows enforces in the same way everywhere. When a script fails with "path not found", when a file refuses to save, or when a backup skips files from a developer's machine, the cause is very often a path or a name. This lesson teaches how paths are built, which names Windows will not accept, and what limits you can hit.

### How a path is built

A **path** describes the route from the top of a storage location down to a file. Each step is a **component** (a folder name, and finally the file name), and a backslash separates the components. Look at this one:

```text
D:\Finance\Reports\2025\q3-summary.xlsx
```

`D:` is the drive, the volume the data lives on. `Finance`, `Reports` and `2025` are folders, each inside the one before. `q3-summary.xlsx` is the file, made of a base name and an extension (`.xlsx`) separated by a period. The leading `D:\` marks the path as **absolute**, also called fully qualified: it says exactly where the file is, whatever you were doing before.

A **relative** path starts somewhere else and depends on the current folder, the place your shell is "standing". If you are in `D:\Finance`, then `Reports\2025` means `D:\Finance\Reports\2025`. A single period (`.`) means the current folder and two periods (`..`) mean its parent, so from `D:\Finance\Reports`, the path `..\Budget` points to `D:\Finance\Budget`. Relative paths are shorter, but they break when a script runs from a different folder than you expected. Scripts that run on a schedule should use absolute paths.

Paths to other computers use the **UNC** (Universal Naming Convention) form, which begins with two backslashes, then the server name, then the shared folder: `\\HQ-FS01\Finance\Reports`. It needs no drive letter, so it works the same on every computer that can reach the share.

### What a name may contain

Windows refuses some names outright. The following characters are reserved because they have special jobs in paths or commands, and a file or folder name cannot contain any of them:

```text
\  /  :  *  ?  "  <  >  |
```

The backslash and colon divide a path, the asterisk and question mark are wildcards, and the others redirect command output. Control characters with codes 1 to 31 are also banned in ordinary names, and so is the null character. An email attachment called `Q3: results?.xlsx` or a file copied from another system may therefore fail to save, copy or sync until you rename it.

Windows also reserves a short list of **device names** that date from MS-DOS days, when `CON` was the console and `PRN` the printer: `CON`, `PRN`, `AUX`, `NUL`, `COM1` to `COM9` and `LPT1` to `LPT9`. You cannot give a file one of these names, and adding an extension does not help, because `NUL.txt` is treated exactly like `NUL`. A folder of exported data named `CON` or `AUX` is a classic cause of baffling copy errors.

Finally, a name must not end with a space or a period. A leading period (`.config`) is fine. Windows tools may silently remove a trailing space or dot while saving, so the name you typed is not always the name you get.

### Case: Windows keeps it but ignores it

Windows treats `Report.txt`, `REPORT.TXT` and `report.txt` as the same file. NTFS is **case-insensitive but case-preserving**: it stores the capitalization you typed and shows it back, but it does not use it to tell files apart, so you cannot have both `Report.txt` and `report.txt` in one folder. This matters when you move data between systems. Linux treats those as two files, so a Linux archive extracted on Windows can lose or overwrite one. Windows does let an administrator turn on case sensitivity for a single folder, but that is not the default and most programs are not built for it.

### The 260-character limit

Windows has historically allowed a full path of at most 260 characters, including the drive, backslashes and a hidden terminating character. This limit is called **MAX_PATH**. Start deep enough and a file simply cannot be opened by a program that obeys it. Folders like `D:\Finance\Reports\2025\Quarterly Review Documents\Final Approved Versions\...` grow quickly, and the sign is an error such as "The specified path, file name, or both are too long".

Starting with Windows 10 version 1607, Windows can lift the limit, but only for programs that opt in. An administrator sets the registry value `LongPathsEnabled` to 1 under `HKLM\SYSTEM\CurrentControlSet\Control\FileSystem` (or turns on the Group Policy "Enable Win32 long paths"), and the program's own manifest must declare that it supports long paths. Both parts are needed, so enabling the setting does not rescue an old application. Even then, a single name inside a path is limited to about 255 characters. Prevention is better than a cure: keep folder names short and the tree shallow.

### In practice

A script run by Task Scheduler copies Finance files and fails on some of them. Check the longest paths first:

```powershell
Get-ChildItem D:\Finance -Recurse -File |
    Where-Object { $_.FullName.Length -gt 240 } |
    Select-Object FullName
```

This lists files whose full path is over 240 characters, which are close to the limit, so you can shorten the folder names above them.

When a path contains a space, quote it, otherwise the command sees two separate arguments:

```powershell
Set-Location "C:\Program Files"
```

In scripts, avoid hard-coding a user's profile. Environment variables hold locations that differ between computers, and `$env:USERPROFILE` expands to the current user's folder, as in `$env:USERPROFILE\Documents`.

### Common mistakes

- Building very deep folder trees with long descriptive names, which later break backups, sync clients and older programs.
- Leaving quotes off a path with spaces, so the command receives half of it.
- Relying on relative paths in scheduled scripts that start in a different folder.
- Importing files from Linux or macOS with names that contain `:` or `?`, or two names that differ only in case.
- Naming a folder `CON`, `AUX` or `NUL` and then being unable to delete it.

### Key ideas

- A path is a list of components separated by backslashes. Absolute paths start at a drive or UNC server, and relative paths start at the current folder.
- Names cannot contain `\ / : * ? " < > |`, cannot be a device name such as CON or NUL (with or without an extension), and cannot end with a space or period.
- NTFS keeps the capitalization you type but treats names that differ only in case as the same.
- The classic MAX_PATH limit is 260 characters. Long paths need both a Windows setting and an application that supports them.
- UNC paths such as `\\HQ-FS01\Finance` reach shared folders without a drive letter.

### Key terms

- **Path**: the route to a file, written as components separated by backslashes.
- **Absolute (fully qualified) path**: a path that starts at a drive or server and does not depend on the current folder.
- **Relative path**: a path measured from the current folder.
- **UNC path**: a network path starting with two backslashes, such as `\\server\share`.
- **MAX_PATH**: the classic 260-character path length limit.
- **Reserved name**: a device name such as CON or NUL that cannot be used for a file.

## Lesson 4: Junctions and symbolic links

Sometimes software expects data in one place while you want it stored in another. An old accounting program may insist on `C:\Finance`, but the system drive is nearly full and the real data sits on `D:`. Moving the folder breaks the program, and editing the program is not possible. NTFS offers a way out: an entry that looks like a folder or file in one place but actually points to another. This lesson explains the three kinds of link NTFS has, what each one can and cannot point to, and how to create and remove them safely.

### The idea: a name that points elsewhere

Normally a name in a folder leads straight to data. A **link** is a name whose job is to lead somewhere else. When a program opens the link, Windows follows it to the target, and the program usually cannot tell the difference. Windows itself relies on links so that programs written for older Windows versions can still find folders in their old locations.

NTFS has three kinds of link, and the diagram shows how each differs from a plain copy. Follow where each arrow ends and what happens to the data if you delete the link.

{{visual:junction-hard-link}}

### Junctions

A **junction** (also called a directory junction) makes one folder appear inside another place. If `C:\Finance` is a junction to `D:\Finance`, then opening `C:\Finance\budget.xlsx` really opens `D:\Finance\budget.xlsx`. A junction can point only to a folder, and the folder must be on the same computer. The target may be on a different local volume, which is exactly what makes junctions useful for moving data off a full drive. A junction cannot point to a network share. Programs that open files through the junction need no changes at all, because Windows resolves the redirect before the program sees any data. Windows lists the junction in a folder as a folder, so users browsing `C:\` see `Finance` and cannot tell it is a pointer unless they look at its icon or the `dir /AL` output.

### Symbolic links

A **symbolic link**, or symlink, is more flexible. It can point to a file or a folder, to a local path or to a network path, and the path can be absolute or relative. Windows treats a symlink to a folder as a **directory symbolic link** and a symlink to a file as a **file symbolic link**, and you must pick the correct kind. Creating symbolic links is controlled by a user right called Create symbolic links, which administrators hold, so you normally create them from an elevated (administrator) session.

If the target is deleted or moved, a symbolic link or junction is left pointing at nothing. This is a **broken link**, and opening it gives an error. This is the usual state of the "broken shortcut folder" in the project at the end of this module.

### Hard links

A **hard link** is a second name for the same file, not a pointer to a path. Both names lead to the same data on the same volume. Edit the file through one name and the change shows up through the other, because there is only one file. The data is released only when every name has been deleted. Hard links work for files only (not folders) and only within one volume. Because a hard link is not a pointer that can break, it cannot be left dangling the way a symlink can.

| Link | Points to | Can cross volumes | Can use a network path |
| --- | --- | --- | --- |
| Hard link | A file | No | No |
| Junction | A folder | Yes, local volumes | No |
| Symbolic link | A file or a folder | Yes | Yes |

### Creating and finding links

The classic tool is `mklink`, which must run in an elevated Command Prompt. Its switches are `/J` for a junction, `/D` for a directory symbolic link and `/H` for a hard link. With no switch it makes a file symbolic link. The link comes first and the target second:

```text
mklink /J C:\Finance D:\Finance
mklink /D C:\Logs \\HQ-FS01\Logs
mklink /H D:\Finance\copy.txt D:\Finance\original.txt
mklink C:\Tools\notes.txt D:\Docs\notes.txt
```

The first line creates the junction from the example, the second a folder symlink to a network share, the third a second name for a file, and the fourth a file symlink. The link name must not already exist: Windows creates it and refuses if something is already there, so remove or rename the old folder first.

PowerShell does the same with `New-Item`, and the `-ItemType` can be `Junction`, `SymbolicLink` or `HardLink`:

```powershell
New-Item -ItemType Junction -Path C:\Finance -Target D:\Finance
New-Item -ItemType SymbolicLink -Path C:\Logs -Target D:\Logs
```

To see links in a folder, run `dir /AL` in Command Prompt, which lists items that are reparse points. The output marks them:

```text
 Directory of C:\

03/12/2025  09:10 AM    <JUNCTION>     Finance [D:\Finance]
03/12/2025  09:12 AM    <SYMLINKD>     Logs [\\HQ-FS01\Logs]
```

In PowerShell, `Get-ChildItem | Select-Object Name, LinkType, Target` shows the same, and an item with an empty `LinkType` is an ordinary file or folder.

### Removing links without losing data

Deleting a link must remove only the link. To remove a junction or directory symbolic link, use `rmdir C:\Finance` (without `/s`), or `del` for a file link. Never delete a link by emptying the target or by running a recursive delete through it: depending on the tool and version, the recursive command can follow the link and delete the real files. If in doubt, check with `dir /AL` that the item is a link first. Before you remove any link, also look at what it points to, so you know what the programs that use it will lose. Removing the link makes the old path stop working at once, though the data stays safe in its real location.

### In practice

Backups and cleanup tools are the main hazard. A tool that follows links can copy the same data twice, or loop forever if a link points back up its own tree. When you find a "copy" of a folder, check whether it is a link before deleting it: `dir /AL` will show a `<JUNCTION>` or `<SYMLINKD>` tag. In the project, the Finance share has a link that no longer works. Check where it points, then recreate it as a junction to the right folder:

```text
rmdir D:\Finance\Shortcuts
mklink /J D:\Finance\Shortcuts D:\Finance\Reports
```

Document each link you create. A year later nobody remembers why `C:\Finance` leads to `D:`, and the next administrator needs to know before moving the data.

### Common mistakes

- Deleting what looks like a copy and removing the original data behind a link. Check with `dir /AL` first.
- Using `/J` where a network target is needed. Junctions cannot point to a network share, so use `/D`.
- Using `mklink` with the arguments the wrong way round. The link comes first, the target second.
- Running `mklink` in a normal prompt and getting "You do not have sufficient privilege". Open an elevated one.
- Creating links to work around full disks and never writing them down.

### Key ideas

- A link is a name that leads to data stored somewhere else.
- A junction points to a folder on the same computer, and can cross local volumes.
- A symbolic link can point to a file or folder, a local or network path, absolute or relative.
- A hard link is another name for the same file on the same volume, and the data stays until every name is gone.
- `mklink /J`, `/D` and `/H` create them, `dir /AL` lists them, and `rmdir` removes folder links without touching the target.

### Key terms

- **Link**: a file system entry that leads to another file or folder.
- **Junction**: a link to a local folder, which may be on another local volume.
- **Symbolic link (symlink)**: a link to a file or folder that can use relative or network paths.
- **Hard link**: an additional name for the same file on one volume.
- **Broken link**: a link whose target no longer exists.
- **Reparse point**: the NTFS mechanism that junctions and symbolic links are built on.

## Lesson 5: Compression and file properties

A file server fills up. Finance has years of old reports that nobody opens but nobody may delete, and the volume has little room left. NTFS has a built-in answer: it can store files in compressed form and give them back unchanged whenever they are read. Before using it, you need to know what it costs and why a file's **size** and its **size on disk** are different numbers. This lesson covers how NTFS compression works, when to use it, and how to read the Properties dialog like an administrator.

### How the disk hands out space

Recall from the first lesson that a volume hands out space in clusters. On an NTFS volume, a cluster is 4 KB by default. A file always uses a whole number of clusters. A 1-byte file still takes a full 4 KB cluster, and a 5 KB file takes two clusters, or 8 KB. So there are two sizes for any file. **Size** is the actual length of its data. **Size on disk** is the space its clusters really take. Open Properties on a folder of many tiny files and you will often see the second number noticeably larger than the first. For thousands of small files, size on disk can be far bigger than size, and the difference is waste that comes from rounding up. Big files barely notice, because the rounding affects only their last cluster.

### What NTFS compression does

**NTFS compression** shrinks a file's data when Windows writes it and expands it when Windows reads it. It happens inside the file system, so every program sees the normal file. Users do not have to unzip anything, and permissions and sharing work the same way. This differs from a ZIP file, which is a separate file you must open to use.

Compression works well on data with repeated patterns: text files, logs, CSV exports, uncompressed documents. It barely helps files that are already compressed, such as JPEG photos, MP4 video, ZIP archives and most Office documents in the newer formats, so those mostly cost CPU time for no gain.

Compression works on one unit of data at a time, so reading a few bytes from the middle of a large compressed file means Windows decompresses the surrounding block first. That is why it feels invisible for documents and logs but hurts a database that jumps around inside one big file. The cost is CPU work on every read and write, and extra disk activity when a file that changes often is rewritten. A few more restrictions come with it. NTFS compression works only on NTFS volumes, and a file cannot be both compressed and encrypted with EFS. FAT32 and exFAT have no compression at all, and the `compact` tool states that it cannot compress FAT or FAT32 partitions.

### When to compress and when not to

Compress data that is old, large, rarely changed and made of compressible content. Old logs, finished project exports and archives that are read occasionally fit well. Do not compress busy databases, virtual machine disk files, or files that applications write all day, because each write has to recompress data and the files slow down. Do not compress the Windows system folders: Windows manages its own files, and compressing them by hand risks making the system slower or harder to service. If space on the system drive is the problem, the `compact /CompactOs` option exists for that, but ask whether a bigger disk is the better fix.

### Where compression shows

In File Explorer, a compressed file or folder shows a small pair of blue arrows on its icon. Open Properties, then Advanced, and you see the checkbox "Compress contents to save disk space". On the General tab, **Size** and **Size on disk** are shown side by side. For a compressed file, size on disk is smaller than size, because the stored data is smaller than the data you see.

The Properties dialog has other useful facts for an administrator. It lists three dates: **Created** (when this copy was made on this volume), **Modified** (when the contents last changed) and **Accessed** (when it was last opened, which Windows does not always keep accurate). The Modified date is what you use to decide whether a file is old. It also shows the attributes from lesson 2. Note that copying a file to a new volume creates a new Created date but keeps the Modified date, which is why a file can seem to be "created after it was modified".

### In practice

The project asks you to archive Finance files not touched in two years and compress the archive. First see how much space the old folder takes and how much room compression could free. The following adds up the real data size:

```powershell
(Get-ChildItem D:\Archive\Finance -Recurse -File | Measure-Object Length -Sum).Sum / 1GB
```

`Get-ChildItem -Recurse -File` lists every file, `Measure-Object Length -Sum` adds up their lengths in bytes, and dividing by `1GB` turns the total into gigabytes. This is size, not size on disk.

To find the files not modified for two years, compare the Modified date with a cutoff:

```powershell
Get-ChildItem D:\Finance -Recurse -File |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddYears(-2) }
```

Then compress the archive with `compact`. Without a switch it only reports. `/c` compresses, and `/s:` applies it to a folder and everything inside:

```text
compact /c /s:D:\Archive\Finance
compact /s:D:\Archive\Finance
```

The first command compresses. The second reports the state of each file and ends with a summary such as the number of files compressed and the compression ratio, for example "2.1 to 1". A ratio near 1 to 1 means that compression is not helping on that data. To undo it, use `compact /u /s:D:\Archive\Finance`. When you compress a folder, new files placed in it are compressed too, but files already in it are changed only if you ask for them. That is why the `/s:` form matters in the example: it carries the setting down through the existing contents. Compressing a large folder takes time and CPU, so run it outside working hours on a busy server.

### Common mistakes

- Compressing busy database or virtual machine files, which makes them slower.
- Compressing JPEG, video or ZIP files and expecting space savings. They are already compressed.
- Compressing Windows system folders by hand.
- Comparing Size and Size on disk and assuming the file is damaged when they differ. The gap comes from cluster rounding and compression.
- Trying to compress files that are encrypted with EFS. A file is either compressed or encrypted, never both.

### Key ideas

- A volume gives out space in whole clusters, so a file's size on disk is rounded up and can differ from its size.
- NTFS compression is transparent: programs and users read the file normally while Windows stores it smaller.
- It suits old, rarely changed, compressible data such as logs and archives, and it does not suit busy databases, virtual disks or already compressed files.
- It needs an NTFS volume, and it cannot be combined with EFS encryption on the same file.
- `compact /c /s:<folder>` compresses a folder tree, and plain `compact` reports the result. Properties shows size, size on disk and the dates.

### Key terms

- **Cluster (allocation unit)**: the smallest piece of disk space a file can use.
- **Size**: the actual length of a file's data.
- **Size on disk**: the space the file occupies on the volume, including rounding up and any compression.
- **NTFS compression**: transparent compression of files inside the NTFS file system.
- **Compression ratio**: how much smaller the stored data is than the original, shown by `compact`.
- **Modified date**: when a file's contents last changed.
