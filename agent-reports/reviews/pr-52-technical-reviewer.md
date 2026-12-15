[technical-reviewer] verdict: PASS
commit: 25c7a514e7c3a049a4fa85b6a55fadd24b76eef8

- content/lessons/windows-administration/14-software-management.md: file name and all 5 lesson titles match the JSON; sections complete; no visuals. Forward references (Remote Administration, module 19; Group Policy, module 26) exist in the curriculum.
- Accuracy checked on Microsoft Learn: msiexec /i /x /qn /qb /passive /norestart /l*v, exit codes 0/3010/1603/1618, Uninstall key paths (HKLM, WOW6432Node, HKCU), QuietUninstallString, Get-Package, Win32_Product consistency-check problem, Inno/NSIS/WiX Burn silent switches, WinGet commands and flags, WinGet included in Windows Server 2025, SYSTEM-context limits, second-hop problem and Copy-Item -ToSession, GPSI installing MSI at startup.
- Optional nits: Group Policy software installation also accepts .zap for user publishing, so 'MSI packages only' is true for the computer-assigned case described; the parenthetical about Server 2025 in Lesson 2 repeats the same path.
