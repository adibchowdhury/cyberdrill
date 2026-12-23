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
