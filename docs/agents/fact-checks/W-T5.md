# Fact check: W-T5 Windows Administration module 5 (PowerShell Fundamentals)

Date: 2026-12-23. Checked by accounts-ux.

## Pages opened

- Lesson 1: Microsoft Learn, "Windows PowerShell overview" (5.1 is the latest Windows PowerShell and no longer gets new features), "Update-Help" (needs Run as administrator for modules in `$PSHOME`, downloads from the internet), "Differences between Windows PowerShell 5.1 and PowerShell 7.x".
- Lesson 2: "Get-HotFix" (properties and output columns), Windows Server release information (Windows Server 2025 is OS build 26100).
- Lesson 3: "about_Comparison_Operators", "about_Numeric_Literals" (KB, MB, GB, TB and PB multiply by powers of 1,024).
- Lesson 4: "about_Quoting_Rules", "about_Numeric_Literals".
- Lesson 5: "Export-Csv" (`-NoTypeInformation` removes the `#TYPE` header and is not required in PowerShell 6 and later), "Out-File", "about_Character_Encoding" (Windows PowerShell defaults to UTF-16LE with a byte order mark; PowerShell 6 and later default to UTF-8 without one).
- Lesson 6: "about_Modules" (auto-loading), "Install-Module" (`-Scope CurrentUser`), "Package management for PowerShell" and the PowerShell Gallery overview (PSResourceGet ships in PowerShell 7.4.0).

## Corrections

| Lesson | It said | It says now |
| --- | --- | --- |
| 1 | `curl` and `wget` are aliases for `Invoke-WebRequest` in 5.1 but not in 7 | Removed: no page I could open states it |
| 5 | 5.1 writes `Out-File` and `>` in UTF-16 | Adds "little-endian, with a byte order mark", as the documentation states |

## Could not confirm

- That Windows Server 2025 ships Windows PowerShell 5.1 (the install pages returned nothing useful). Windows PowerShell 5.1 being the latest Windows PowerShell is confirmed.
- The `curl`/`wget` alias behaviour (removed from the lesson for that reason).
- `Get-Volume`'s `DriveType` value `Fixed` and `Get-Help` syntax-reading rules: Learn pages did not state them in the text I could read.
- The sample update number KB5044284 and the 2026 date are illustrative output; they were not matched to a real Windows Server 2025 update.
- `Get-Alias -Definition`, `Get-Verb` output and the `-WhatIf` behaviour were not looked up individually.

## Second pass (2026-12-26, lesson-writer)

### Pages opened

- Microsoft Learn, "MSFT_Volume class": `DriveType` values are Unknown (0), Invalid Root Path (1), Removable (2), Fixed (3), Remote (4), CD-ROM (5), RAM Disk (6). `Get-Volume` returns this class, so `DriveType -eq 'Fixed'` is the right filter.
- Microsoft Learn, "about_Character_Encoding": in Windows PowerShell, `Out-File` and the redirection operators `>` and `>>` write UTF-16LE with a byte order mark; from 5.1 the redirection operators call `Out-File`.
- Microsoft Learn, "Export-Csv": `-NoTypeInformation` removes the `#TYPE` header and is not required in PowerShell 6 and later.
- Microsoft Learn, "Installing Windows PowerShell" and "PowerShell support lifecycle": Windows PowerShell 5.1 is the latest Windows PowerShell and gets no new features; it ships with Windows Server 2016.

### Confirmed, no change needed

- Lesson 4 and 5: `DriveType` filter on `Fixed`; the `#TYPE` line, `-NoTypeInformation` and the UTF-16 default of `Out-File` and `>` in Windows PowerShell 5.1.
- Lesson 1: Windows PowerShell 5.1 is the last Windows PowerShell version and gets no new features.

### Still could not confirm

- That Windows Server 2025 ships Windows PowerShell 5.1: no Microsoft Learn page found that states it for 2025 in text.
- `Get-Help` syntax-reading rules, `Get-Alias -Definition`, `Get-Verb` output and `-WhatIf` were not opened individually.
- The `curl` and `wget` alias behaviour (not in the lesson).
- The update number KB5044284 and its date in sample output are illustrative, not a real Windows Server 2025 update.
