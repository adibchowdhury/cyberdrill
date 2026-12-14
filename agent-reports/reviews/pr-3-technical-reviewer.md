[technical-reviewer] verdict: CHANGES NEEDED
commit: 79d9ae610cd9611e183ab821bf172f65040ebe10

Windows module 12 (Local Users & Groups). Curriculum fit and structure are fine: file name `12-local-users-and-groups.md`, all 5 lesson titles match the JSON in order, every lesson has intro, Key ideas, In practice, Common mistakes and Key terms, no visuals embedded, JSON untouched.

Findings
1. `content/lessons/windows-administration/12-local-users-and-groups.md`, Lesson 3, Key ideas, first bullet: "Standard users are in **Users** by default when created in the GUI and in PowerShell". This is wrong for PowerShell. `New-LocalUser` creates the account without adding it to any group; you must run `Add-LocalGroupMember -Group 'Users' ...` (the lesson's own In practice example does exactly that). Only the GUI and `net user /add` add the account to Users. Change to say that accounts created with `New-LocalUser` are not added to any group, so add them to Users explicitly. Source: Microsoft Learn, New-LocalUser and Add-LocalGroupMember (Microsoft.PowerShell.LocalAccounts).

Answers to "Unsure about" (checked from knowledge of Microsoft Learn LAPS docs; no network lookup done this run)
- Windows LAPS built in with the April 11 2023 and later updates for Windows 11 22H2/21H2, Windows 10 and Server 2019/2022; native in Server 2025: statement is correct. AD or Entra ID backup requirement: correct.
- Cmdlets `Invoke-LapsPolicyProcessing`, `Get-LapsADPassword -Identity -AsPlainText`, `Reset-LapsPassword`, `Update-LapsADSchema`, `Set-LapsADComputerSelfPermission`: all exist and are used correctly.
- `net accounts /minpwlen:12` and `/lockoutthreshold:10`: valid (net accounts allows minpwlen up to 14); these need an elevated prompt, which the lesson states. `net user jlopez /logonpasswordchg:yes`: valid.
- Length 1,700 words vs the 1,100-1,500 target is a style point, not a failure.

Everything else checked (SID -500, disabled Guest/DefaultAccount/WDAGUtilityAccount, Power Users legacy, Backup Operators, group membership read at sign-in, lockout threshold 0 = never) is accurate.
