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

## Could not confirm

- The Task Manager, System Information (`msinfo32` line names such as BIOS Mode and Secure Boot State) and Settings > Recovery > Advanced startup click paths: no Microsoft Learn page that lists them was opened in this run.
- The wording of Device Manager codes 28 and 43 (the error table lists code 10 and 28 names, but the page does not describe what each means in plain words).
- General hardware statements: the 2 TB MBR limit and four primary partitions, M.2 slot behaviour, DDR4 and DDR5 slot differences, and that mixed-speed memory runs at the slowest speed.
- Vendor-specific firmware keys and setting names (F2, Del, F12, SVM Mode and so on), and that Windows ranks several matching drivers by match quality and date.
