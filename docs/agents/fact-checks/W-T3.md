# Fact check: W-T3 Windows Administration module 3 (Windows Installation)

Date: 2026-12-23. Checked by lesson-writer.

## Pages opened

- Lesson 1: Microsoft Learn, "Get-FileHash" (SHA256 is the default algorithm); Microsoft's "Download Windows 11" page (Media Creation Tool, USB drive of at least 8 GB, multi-edition ISO); Microsoft Learn, "DISM image management command-line options" (`/Split-Image`, `.swm` files).
- Lesson 2: Microsoft Learn, "UEFI/GPT-based hard drive partitions" (ESP minimum size, MSR 16 MB, up to 128 partitions in Windows, Windows RE partition placed after the Windows partition); "Windows and GPT FAQ" (MBR has four partition table entries); "MBR2GPT.exe" (`/validate`, `/convert`, `/allowFullOS`).
- Lesson 3: Windows 11 system requirements (1 GHz two-core 64-bit processor, 4 GB memory, 64 GB storage, UEFI and Secure Boot capable, TPM 2.0); Microsoft Support, "Delete your previous version of Windows" (previous version removed ten days after the upgrade).
- Lesson 4: Microsoft Learn, "Naming conventions in Active Directory" (15 character limit); "Rename-Computer"; "Slmgr.vbs options" (`/dli`).
- Lesson 5: Microsoft Learn, "Windows Setup automation overview" (`Autounattend.xml` at the root of a USB drive, `/unattend:<file>`, search order); "Windows Setup configuration passes" (`windowsPE`, `specialize`, `oobeSystem`).

## Corrections

| Lesson | It said | It says now |
| --- | --- | --- |
| 2 | The ESP is "roughly 100 MB by default" | Microsoft's guidance gives a minimum of 200 MB (300 MB on 4K-sector drives) and the size Setup picks varies |
| 2 | MBR holds "at most four primary partitions"; table row "4 primary" | MBR has four partition table entries; more need an extended partition |
| 3 | `Windows.old` is removed "after a number of days" | Removed ten days after the upgrade |
| 3 | Windows 11 needs "UEFI with Secure Boot" | UEFI firmware that is Secure Boot capable |
| 5 | Sample answer file creates a 100 MB EFI partition | 200 MB, the documented minimum |

## Second pass (2026-12-26, lesson-writer)

- Microsoft Learn, "Convert a disk to GPT or MBR": MBR supports up to four primary partitions and is limited to disks of 2 TB or smaller; GPT supports more partitions and larger disks. This confirms the MBR figures in lesson 3 (the lesson's 512-byte sector wording explains where 2 TB comes from).
- Microsoft Learn, "UEFI/GPT-based hard drive partitions": the ESP minimum is 200 MB (512-byte sectors) and 300 MB (4K native), FAT32. The lesson does not claim a default size.

No lesson text changed.

## Could not confirm

- The exact Windows 11 in-place upgrade choices ("keep personal files and apps", "keep personal files only", "keep nothing"), the PC Health Check app, and the OOBE screen order: no documentation page loaded for them.
- Whether Windows 11 Pro still offers a local account route in OOBE on current builds; the lesson already says this changes between builds.
- The default ESP size Setup creates on current builds (only the minimums are documented).
