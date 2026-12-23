# Fact check: W-T8 Windows Administration module 8 (Windows Registry)

Date: 2026-12-23. Checked by lesson-writer.

## Pages opened

- Lesson 1: Microsoft Learn, "Registry hives" (hive files in `%SystemRoot%\System32\Config`: Sam, Security, Software, System, Default; `Ntuser.dat` for the current user), "Predefined keys" (HKCR, HKCC, HKCU descriptions), "Registry value types" and "Windows registry for advanced users" (HKCR as a merged view of `HKLM\Software\Classes` and `HKCU\Software\Classes`; REG_DWORD is a 32-bit integer; binary shown in hexadecimal), "Shared registry keys" (Wow6432Node is the redirected location for x86 processes on 64-bit Windows).
- Lesson 3: Microsoft Learn, "New-ItemProperty" (PropertyType values String, ExpandString, Binary, DWord, MultiString, QWord), "Set-ItemProperty" (`-Type` parameter for the registry provider), "Get-ItemPropertyValue", "reg add", "reg query" (`/reg:32`, `/reg:64`), "reg load".
- Lesson 4: Microsoft Learn, "reg export" (`/y`), "reg import".
- Lesson 5: Microsoft Learn, "Checkpoint-Computer" (client operating systems only, one restore point a day, the 24-hour error), and "The system registry is no longer backed up to the RegBack folder starting in Windows 10 version 1803" (0 KB files, `EnablePeriodicBackup`, restore points recommended).

## Corrections

| Lesson | It said | It says now |
| --- | --- | --- |
| 5 | The `RegBack` folder "is empty or holds old files" | The hive files are still listed but are 0 KB; Microsoft recommends a restore point and documents `EnablePeriodicBackup` |
| 5 | A second `Checkpoint-Computer` the same day "may be skipped" | It fails with an error that a restore point was already created in the past 24 hours |
| 5 | `Checkpoint-Computer` "runs in Windows PowerShell 5.1" | Removed: the documentation only says it is supported on client operating systems |

## Could not confirm

- The Remote Registry service being disabled or stopped by default on current Windows, the "Requested registry access is not allowed" wording, and the icons and hexadecimal/decimal display in Registry Editor: no documentation page loaded for them.
- That System Restore must be enabled on the drive for `Checkpoint-Computer` to work.
- Windows Server Backup's system state backup and the WinRE steps (`reg load`, `reg unload`, Troubleshoot > Advanced options): the Windows Server Backup page did not load, and the `reg load` page was opened for syntax only.
- That `CurrentControlSet` links to `ControlSet001`, and that HKCC links to a part of HKLM (the Predefined keys page says HKCC holds only the differences from the standard configuration).
