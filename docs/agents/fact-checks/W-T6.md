# Fact check: W-T6 Windows Administration module 6 (Filesystem Management)

Date: 2026-12-23. Checked by sim-engineer.

## Pages opened

- Lesson 1: Microsoft Learn, "Resilient File System (ReFS) overview" (feature comparison with NTFS), "NTFS overview" (volume sizes by cluster size), "File System Functionality Comparison" (NTFS, exFAT, FAT32 limits, journaling, compression), "Configure UEFI/GPT-based hard drive partitions" (EFI System Partition is FAT32), "fsutil fsinfo" (volumeinfo), and the `Format-Volume` and `Get-Volume` cmdlet pages (FileSystem values).
- Lesson 2: "attrib" (parameters, the rule about clearing System and Hidden first, `/s`, `/d`), "File Attribute Constants", and the `Get-ChildItem` page (Mode column, `-Force`).
- Lesson 3: "Naming Files, Paths, and Namespaces" (reserved characters, characters 1 to 31, device names, trailing space or period), "Maximum Path Length Limitation" (MAX_PATH, Windows 10 version 1607, `LongPathsEnabled`, `longPathAware`, the Group Policy path), "Per-directory case sensitivity" (`fsutil file setCaseSensitiveInfo`).
- Lesson 4: "mklink" (`/d`, `/h`, `/j`, link before target), "Hard Links and Junctions" (same volume, directories, no mapped network volumes), "Creating Symbolic Links" (UNC targets, relative links), "dir" (`/a:l` reparse points), "Create symbolic links" security policy (the user right).
- Lesson 5: "compact" (`/c`, `/u`, `/s:dir`, `/CompactOs`, FAT and FAT32 cannot be compressed), "File Systems Functionality Comparison" (only NTFS has built-in compression), "File Attribute Constants" and "File encryption" (compressed files cannot be encrypted).

## Corrections

| Lesson | It said | It says now |
| --- | --- | --- |
| 1 | The official comparison lists 256 TB as the maximum for both NTFS and ReFS | NTFS limits depend on cluster size: 16 TB at the default 4 KB, 256 TB at 64 KB, up to 8 PB with the largest clusters on Windows Server 2019 and later. ReFS is 35 PB |
| 1 | Table: NTFS volume limit 256 TB; ReFS "Extremely large" | NTFS 16 TB at 4 KB clusters up to 8 PB; ReFS 35 PB |
| 3 | Control characters with codes 1 to 31 are banned | Also the null character (value zero) |
| 4 | A hidden junction `C:\Documents and Settings` points to `C:\Users` | Removed. No page opened this run confirms it; the sentence now says only that Windows relies on links for old programs |
| 4 | Developer Mode lets ordinary users create symbolic links; server editions need administrators | Reworded to the Create symbolic links user right, which administrators hold. Developer Mode could not be confirmed on a page about symbolic links |
| 5 | NTFS compression works only on volumes with clusters of 4 KB or smaller | Removed. No page opened this run states it. Mistake list and key idea reworded to the confirmed rule that a file is compressed or encrypted, never both |

## Confirmed without change

ReFS has no disk quotas, no removable media, no shrinking, is not bootable, and keeps ACLs, BitLocker, hard links and junctions; ReFS checksums, scrubber, block cloning and Storage Spaces repair; FAT32 maximum file 4 GiB; exFAT has no 4 GB file limit, no journal and no permissions; EFI System Partition is FAT32; NTFS journaling (metadata only), quotas and EFS; `Format-Volume` `-FileSystem` accepts NTFS, ReFS, exFAT and FAT32; `fsutil fsinfo volumeinfo`; `attrib` switches `+r -r +a +s +h /s /d`, and the rule to clear System and Hidden first; reserved names COM1 to COM9, LPT1 to LPT9, CON, PRN, AUX, NUL, also with an extension; no trailing space or period; MAX_PATH 260 and the two conditions for long paths (registry value and manifest), Group Policy "Enable Win32 long paths"; per-folder case sensitivity; `mklink` switches and argument order; junctions cannot reference files or mapped network volumes; hard links stay on one volume and cannot reference folders; symbolic links can use UNC targets; `dir /a:l`; `compact` `/c`, `/u`, `/s:`, and that it cannot compress FAT or FAT32.

## Could not confirm

- The "Hide protected operating system files" Explorer option and the Hidden plus System rule.
- The `Mode` column letters beyond what the Get-ChildItem page links to, and the `<JUNCTION>` and `<SYMLINKD>` tags in `dir /AL` output (the `dir` page lists `l` for reparse points but shows no output).
- `Set-ItemProperty ... IsReadOnly`, `New-Item -ItemType Junction`, and `Get-ChildItem | Select-Object LinkType, Target` (cmdlet pages not opened).
- The size-versus-size-on-disk explanation, the statement that Accessed dates are not always accurate, the Properties dialog details, and the compress and decompress behaviour of reading from the middle of a file.
- The summary line of `compact` output and the "2.1 to 1" example format.

## Second pass (2026-12-26, lesson-writer)

### Pages opened

- Microsoft Learn, "Get-ChildItem": the `Mode` letters are `l` (link), `d` (directory), `a` (archive), `r` (read-only), `h` (hidden), `s` (system).
- Microsoft Learn, "dir": the `/a` switch takes `l` for reparse points, so `dir /AL` lists links.
- Microsoft Learn, "New-Item": `-ItemType` accepts `File`, `Directory`, `SymbolicLink`, `Junction` and `HardLink`; creating a symbolic link needs elevation unless Developer Mode is on (Windows 10 build 14972 or newer).
- Microsoft Learn, "Hard links and junctions": a junction links directories, can cross local volumes on the same computer and is built on reparse points; a hard link works only for files on the same volume.
- Microsoft Learn, "attrib": a file with the Hidden attribute must have it cleared before other attributes can be changed.
- Microsoft Learn, "compact": `/c` compresses, `/s[:dir]` works on subfolders, and without a switch the command reports.
- Microsoft Learn, "fsutil behavior": `disablelastaccess` can turn off Last Access Time updates, which supports the lesson's remark that Accessed dates are not always kept accurate.

### Confirmed, no change needed

- Lesson 3: the Mode letters and the clear-Hidden-first behaviour.
- Lesson 4: `mklink` and `New-Item` junction and link types, junctions crossing local volumes, `dir /AL` for reparse points.
- Lesson 5: `compact` reports by default and `/c /s:` compresses.

### Still could not confirm

- The "Hide protected operating system files" Explorer option and the Hidden plus System rule: no Learn page states it in text.
- The `<JUNCTION>` and `<SYMLINKD>` tags in the sample `dir /AL` output: the `dir` page shows no output sample.
- `Set-ItemProperty ... IsReadOnly` and `Select-Object LinkType, Target`: the cmdlet pages were not opened.
- The size versus size on disk explanation, the Properties dialog wording, the compact summary line and its "2.1 to 1" ratio format.
