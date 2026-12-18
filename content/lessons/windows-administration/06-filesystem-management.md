# Module 6: Filesystem Management

## Lesson 1: NTFS, FAT32 and ReFS compared

A **file system** decides how data is stored and organized on a volume. Windows supports several, and each has strengths. Choosing the right one affects security, file size limits and reliability.

### Key ideas
- **NTFS**: the standard for Windows system and data volumes. Supports permissions, encryption (EFS), compression, quotas, journaling for crash recovery, and very large files.
- **FAT32**: old and simple, readable by almost any device. No permissions, and a **4 GB maximum file size**. Used for EFI partitions and some USB drives.
- **exFAT**: designed for flash drives. Large files, broad compatibility, but no permissions.
- **ReFS** (Resilient File System): built for data integrity and very large volumes, common with Storage Spaces and Hyper-V. Not used for the Windows system drive, and it lacks some NTFS features.

### In practice
- Check a volume's file system: `Get-Volume` (FileSystemType column) or the drive's Properties in File Explorer.
- Data that needs permissions belongs on NTFS (or ReFS on servers designed for it).
- Format a volume: `Format-Volume -DriveLetter E -FileSystem NTFS -NewFileSystemLabel Data`. This erases it.

### Common mistakes
- Copying a 5 GB video to a FAT32 USB stick and getting "file too large".
- Expecting permissions to stay when files are copied to FAT32 or exFAT. They are lost.

### Key terms
- **File system**: the structure for storing files on a volume.
- **Journaling**: logging changes so the volume recovers after a crash.
- **Volume**: a formatted storage area with a file system.

## Lesson 2: File attributes

Every file and folder carries **attributes**, flags that change how Windows treats it. Admins work with them when cleaning up data, troubleshooting "missing" files and protecting files from changes.

### Key ideas
- **Read-only (R)**: prevents changes. Delete and edit attempts are blocked.
- **Hidden (H)**: hidden from normal listings.
- **System (S)**: marks operating system files. Combined with Hidden, they are hidden even more strictly (protected operating system files).
- **Archive (A)**: set when a file changes; backup tools use it to find changed files.
- Attributes are separate from permissions: a read-only flag is not security, because anyone with permission can clear it.

### In practice
- View hidden files: File Explorer > View > Show > Hidden items. Protected system files need Folder Options > View > uncheck "Hide protected operating system files".
- Command Prompt: `attrib file.txt` shows attributes; `attrib +r file.txt` sets read-only; `attrib -h -s folder` clears hidden and system.
- PowerShell: `Get-ChildItem -Force` includes hidden items; the Mode column shows `a`, `r`, `h`, `s`.

### Common mistakes
- Believing a hidden file is secure. Hiding only affects display.
- Clearing system attributes on OS files during cleanup.

### Key terms
- **Attribute**: a flag on a file or folder.
- **Protected operating system file**: a file marked hidden and system.

## Lesson 3: Paths, names and Windows naming rules

Windows has specific rules for file names and paths. Knowing them saves time when scripts fail, users cannot save files, or files from other systems cause trouble.

### Key ideas
- Paths can be **absolute** (`C:\Users\Dana\Documents\report.docx`) or **relative** (`..\Documents`, relative to the current folder).
- Names cannot contain `\ / : * ? " < > |`, and cannot use reserved device names like `CON`, `PRN`, `AUX`, `NUL`, `COM1` or `LPT1`, even with an extension.
- Names are **case-insensitive** (Report.txt and report.txt are the same file) but keep the case you type.
- Trailing spaces and dots are removed from names.
- Many applications still use the **260-character MAX_PATH** limit. Longer paths need the long paths setting enabled and applications that support it.
- **UNC paths** point to network shares: `\\HQ-FS01\Shared\Finance`.

### In practice
- When a user cannot open a deeply nested file, check the full path length.
- Quote paths that contain spaces in commands: `Set-Location "C:\Program Files"`.
- Use environment variables in scripts instead of hardcoded paths: `$env:USERPROFILE\Documents`.

### Common mistakes
- Building deep folder structures with long names that break backups and syncing later.
- Forgetting quotes around paths with spaces.

### Key terms
- **Absolute / relative path**: full location / location from the current folder.
- **UNC path**: a network path starting with `\\`.
- **MAX_PATH**: the classic 260-character path limit.

## Lesson 4: Junctions and symbolic links

NTFS supports **links**: entries that point to another file or folder. They let software find data in one location while it actually lives somewhere else.

{{visual:junction-hard-link}}

### Key ideas
- **Junction**: a link to a folder on the same computer. Commonly used by Windows itself, for example the hidden `C:\Documents and Settings` junction pointing to `C:\Users` for old software.
- **Symbolic link**: a link to a file or folder, which can be relative or point to a network path. Creating one normally needs administrator rights (or Developer Mode).
- **Hard link**: a second name for the same file on the same volume. The file's data is removed only when every name is deleted.
- Links can confuse backup and cleanup tools that follow them and process the same data twice.

### In practice
- Create links with `mklink` in an elevated Command Prompt: `mklink /J C:\AppData D:\AppData` (junction), `mklink /D C:\Logs \\HQ-FS01\Logs` (folder symbolic link), `mklink /H copy.txt original.txt` (hard link).
- In PowerShell: `New-Item -ItemType SymbolicLink -Path C:\Logs -Target D:\Logs`.
- `dir /AL` lists links in a folder.

### Common mistakes
- Deleting what you think is a copy and removing the real data behind a link.
- Using links to work around storage problems without documenting them.

### Key terms
- **Junction**: a local folder link.
- **Symbolic link**: a file or folder link that can point anywhere.
- **Hard link**: an extra name for the same file data.

## Lesson 5: Compression and file properties

NTFS can **compress** files to save space. A file's Properties dialog also shows details admins use constantly: the real size compared to the space it takes on disk, its dates, and its attributes.

### Key ideas
- **NTFS compression** shrinks files on the fly; reading them is transparent to users. It costs some CPU and suits rarely changed data such as old logs.
- **Size** is the file's actual data. **Size on disk** is the space it occupies, which depends on the volume's **cluster size** (allocation unit) and compression.
- Properties shows created, modified and accessed dates, which help when investigating changes.
- Compressed files and folders show a two-arrow icon in File Explorer.

### In practice
- Compress a folder: Properties > Advanced > "Compress contents to save disk space", or `compact /c /s:C:\OldLogs`.
- Check compression: `compact C:\OldLogs\*`.
- Find how much space a folder really uses: `(Get-ChildItem C:\Data -Recurse -File | Measure-Object Length -Sum).Sum / 1GB`.

### Common mistakes
- Compressing busy database or virtual machine files, which slows them down.
- Compressing the Windows system folders.

### Key terms
- **Cluster (allocation unit)**: the smallest unit of disk space a file can use.
- **Size on disk**: actual space a file occupies.
- **NTFS compression**: transparent file-level compression.
