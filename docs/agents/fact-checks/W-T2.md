# Fact check: W-T2 Windows Administration module 2 (Hardware & Firmware)

Date: 2026-12-24. Checked by lesson-writer.

## Pages opened

- Lesson 1: Microsoft Learn, "Windows 11 requirements" (1 GHz or faster with two or more cores on a compatible 64-bit processor or SoC, 4 GB memory, 64 GB storage); "Get-CimInstance" and "Get-PhysicalDisk" (cmdlet pages, opened for the commands used).
- Lesson 2: Microsoft Learn, "UEFI/GPT-based hard drive partitions" (EFI system partition minimum 200 MB on 512-byte sector drives and 300 MB on 4K native, up to 128 partitions on GPT, 18 exabytes per partition); "MBR2GPT.exe" (syntax, `/validate`, `/convert`, `/allowFullOS` overrides the block on running in full Windows, switch the firmware to UEFI mode after converting).
- Lesson 3: Microsoft Learn, "Trusted Platform Module technology overview" (TPM 2.0 required for Windows 11, measurements of the boot process, key creation and storage, TPM 2.0 needs UEFI firmware); "Secure boot" (firmware checks signatures of boot software); "Get-Tpm" (TpmPresent, TpmReady); "Confirm-SecureBootUEFI" ("Cmdlet not supported on this platform" on a BIOS computer, administrator mode needed); "BitLocker recovery overview" (48-digit recovery password); "Troubleshoot the TPM" (clearing the TPM, BitLocker recovery after TPM changes).
- Lesson 4: Microsoft Learn, "Hyper-V requirements" (virtualization support turned on in the BIOS or UEFI).
- Lesson 5: Microsoft Learn, "PnPUtil command syntax" (`/add-driver` with `/subdirs` and `/install`, `/enum-drivers`, `/enum-devices /problem`, `/delete-driver` with `/uninstall`); "Device Manager error messages" (codes 10 and 28 exist); "Kernel-mode code signing requirements" (64-bit Windows requires signed kernel-mode drivers); "Get-PnpDevice".

## Corrections and additions

None. Every command, option and number the lesson gives that I could find on these pages matched.

## Second pass (2026-12-26, lesson-writer)

Pages opened in this pass:

- Microsoft Learn, "Convert a disk to GPT or MBR" (Windows Server storage): MBR "supports up to four primary partitions per disk" and "is limited to disks of 2 TB or smaller". This confirms the 2 TB and four primary partition statements in lesson 2.
- Microsoft Learn, "UEFI/GPT-based hard drive partitions": ESP minimums of 200 MB (512-byte and 512e sectors) and 300 MB (4K native), FAT32, 128 partitions on GPT, again confirmed.
- Microsoft Learn, "Device Manager Error Messages" and the pages for code 28 (CM_PROB_FAILED_INSTALL, drivers not installed) and code 43 (CM_PROB_FAILED_POST_START, a driver reported a device failure); code 10 is CM_PROB_FAILED_START. The lesson's one-line meanings match.
- Microsoft Learn archive blog "how to check in windows if you are using uefi": open `msinfo32` and read the boot mode entry (UEFI or Legacy). It does not name the `BIOS Mode` line itself, and the Secure Boot State line is not documented there.

Correction: the lesson said mixed-speed memory "all run at the speed of the slowest one". No official page was found for it, so it now says "usually".

## Could not confirm

- Task Manager and Settings > Recovery > Advanced startup click paths: no Learn page that lists them was opened.
- `msinfo32` exact line names (BIOS Mode, Secure Boot State): only the UEFI or Legacy check is documented.
- M.2 slot behaviour and DDR4 versus DDR5 connector differences (vendor and JEDEC material, not Microsoft documentation).
- Vendor firmware keys and setting names (F2, Del, F12, SVM Mode), and that Windows ranks matching drivers by match quality and date.
