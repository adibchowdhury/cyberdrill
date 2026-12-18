# Module 28: Group Policy Management

## Lesson 1: GPMC and GPOs

In a domain you do not walk to every computer to change a setting. You write the setting once, in a **Group Policy Object (GPO)**, and every computer and user it applies to picks it up. The **Group Policy Management Console (GPMC)** is the tool you use to create, link, back up and check GPOs.

### Key ideas
- A GPO is a named bundle of settings. It has two halves: **Computer Configuration** (applies to the computer, whoever signs in) and **User Configuration** (applies to the user, wherever they sign in).
- A GPO is stored in two places. The **Group Policy Container** lives in Active Directory and holds the GPO's name, GUID and status. The **Group Policy Template** lives in the `SYSVOL` share on domain controllers (`\\<domain>\SYSVOL\<domain>\Policies\{GUID}`) and holds the actual settings files. Both must replicate for a GPO to work.
- Settings come in two kinds. **Policies** (under Policies in the editor) are enforced: the setting is applied and the user usually cannot change it. **Preferences** (under Preferences) set a value, such as a mapped drive or a printer, but are easier to change and are not locked.
- Two GPOs exist in every new domain: **Default Domain Policy** (linked to the domain, holds the domain password, lockout and Kerberos policy) and **Default Domain Controllers Policy** (linked to the Domain Controllers OU).
- Administrative Templates are the large set of registry-based settings. Their definitions are `.admx` files. A **central store** in `SYSVOL` (the `PolicyDefinitions` folder) lets every administrator see the same templates.
- Without a domain, a computer still has a **local Group Policy** (`gpedit.msc` on editions that include it). Domain GPOs are applied after it and win on conflict.

### In practice
- Install the console on a management PC or server with RSAT, then open it:

```powershell
Install-WindowsFeature GPMC          # on a server
gpmc.msc                              # open the console
```

- In GPMC, expand your forest, then the domain. The **Group Policy Objects** container holds every GPO. The **Group Policy Modeling** and **Group Policy Results** nodes are the planning and troubleshooting tools.
- Look at a GPO without editing it: select it and read the Scope, Details, Settings and Delegation tabs. The Settings tab shows only what is configured.
- List GPOs from PowerShell:

```powershell
Get-GPO -All | Select-Object DisplayName, GpoStatus, ModificationTime
```

- Back up a GPO before you change it:

```powershell
Backup-GPO -Name "Workstation Baseline" -Path C:\GPOBackups
```

### Common mistakes
- Editing the Default Domain Policy for everything. Keep it for the domain account and Kerberos policies and make new, named GPOs for the rest.
- Giving GPOs vague names like "New GPO". Name them for their job, such as "Workstation Baseline".
- Confusing a policy with a preference and expecting a preference to stop users changing a setting.
- Forgetting that a GPO is both an AD object and a folder in `SYSVOL`. If replication is broken, GPOs behave strangely.

### Key terms
- **GPO**: a named collection of Group Policy settings.
- **GPMC**: the console for managing GPOs across the domain.
- **Group Policy Container and Template**: the AD half and the `SYSVOL` half of a GPO.
- **Administrative Templates**: registry-based settings defined by `.admx` files.

## Lesson 2: Create and link GPOs

A new GPO does nothing until it is **linked** to something. Linking is how you choose who receives it. Getting the link in the right place is most of the skill.

### Key ideas
- A GPO can be linked to a **site**, a **domain** or an **organizational unit (OU)**. You cannot link a GPO to a security group, or to the default `Users` and `Computers` containers. This is one reason to build OUs for your computers and users.
- The same GPO can be linked in several places, and one container can have several GPOs linked to it.
- A link has its own settings: **Link Enabled**, **Enforced** and, among several GPOs on one container, a **link order**. Turning a link off stops the GPO applying there but keeps the GPO.
- A GPO has a **GPO Status** too. If you only use one half, set the unused half to disabled, so Windows does not process an empty section.
- Policy refreshes by itself. Computers refresh policy at startup and then in the background about every 90 minutes, with a random offset of up to 30 minutes. Users get user policy at sign-in and on the same cycle. Domain controllers refresh every 5 minutes.
- Computer Configuration settings reach the computer from GPOs linked to the OU where the computer account is. User Configuration comes from GPOs linked to the OU where the user account is. Put the setting in the right half and link it to the OU that holds that kind of object.

### In practice
- In GPMC, right-click the OU and choose **Create a GPO in this domain, and Link it here**. Name it, then right-click it and choose **Edit** to open the Group Policy Management Editor.
- The PowerShell version:

```powershell
New-GPO -Name "Workstation Baseline" |
    New-GPLink -Target "OU=Workstations,DC=harborline,DC=local"
```

- Set a registry-based policy from PowerShell as well:

```powershell
Set-GPRegistryValue -Name "Workstation Baseline" `
    -Key "HKLM\Software\Policies\Contoso" -ValueName "Example" -Type DWord -Value 1
```

- Force a refresh on a client without waiting, then check it landed:

```powershell
gpupdate /force
Invoke-GPUpdate -Computer ACC-PC07 -Force      # run from an admin PC
```

- Some settings only take effect at sign-in or restart. `gpupdate` tells you when one is needed. Mapped drives and printers set through preferences can appear one sign-in late on a fast-logon machine.

### Common mistakes
- Creating a GPO but never linking it, then wondering why nothing changes.
- Linking a user-only GPO to an OU that holds only computers. Without loopback (Lesson 5) it does not apply there.
- Placing computer accounts in the default `Computers` container, which no GPO can be linked to directly.
- Testing on the whole domain. Link to a small test OU first.

### Key terms
- **Link**: the connection between a GPO and a site, domain or OU.
- **Link order**: the position of a GPO in the list on one container.
- **Enforced**: a link setting that stops the GPO being overridden (Lesson 3).
- **Background refresh**: the periodic policy update that runs without a restart or sign-in.

## Lesson 3: Inheritance and precedence

Several GPOs often apply to one computer or user, and they sometimes disagree. Windows needs a fixed rule for which one wins, and so do you, or you cannot predict what a user will get.

{{visual:gpo-precedence}}

### Key ideas
- GPOs are processed in this order: **local**, **site**, **domain**, **OU** (often written **LSDOU**). Where two settings conflict, the one applied **last wins**. So an OU GPO beats a domain GPO.
- Child OUs inherit policy from parent OUs. The GPO closest to the object, linked at the deepest OU, is processed last. Settings that do not conflict are **combined**.
- On a single container with several GPOs, the **link order** decides. Link order **1** is applied last and has the highest precedence.
- **Block Inheritance**, set on a domain or OU, stops GPOs from higher containers applying below it.
- **Enforced** on a link does the opposite. An enforced GPO still applies below a Block Inheritance, and an enforced GPO from a higher level wins over a lower one that disagrees.
- Settings that are **Not Configured** do not override anything. Only a real value, Enabled or Disabled, is a conflict.
- A few things are exceptions to LSDOU. Domain password, account lockout and Kerberos policy for domain accounts only take effect from a GPO linked at the domain level. Settings in a GPO that is linked at an OU do not change them for domain users.

### In practice
- Click an OU in GPMC and open the **Group Policy Inheritance** tab. It lists every GPO that reaches that OU and its precedence.
- Do the same from PowerShell:

```powershell
Get-GPInheritance -Target "OU=Workstations,DC=harborline,DC=local"
```

- Change precedence by moving the link up or down in the list, or from the shell:

```powershell
Set-GPLink -Name "Workstation Baseline" `
    -Target "OU=Workstations,DC=harborline,DC=local" -Order 1
Set-GPLink -Name "Workstation Baseline" `
    -Target "OU=Workstations,DC=harborline,DC=local" -Enforced Yes
```

- Block inheritance on an OU:

```powershell
Set-GPInheritance -Target "OU=Kiosks,DC=harborline,DC=local" -IsBlocked Yes
```

- A worked example: the domain GPO sets a 15-minute screen lock. The Workstations OU GPO sets 10 minutes. A workstation gets 10 minutes, because the OU GPO is processed after the domain one. If the domain link is **Enforced**, the workstation gets 15.

### Common mistakes
- Assuming the first GPO in the list wins. The one **processed last** wins, which is the one with link order 1.
- Overusing Block Inheritance and Enforced. They make the result hard to read, so use them rarely.
- Setting a value to Disabled when you meant Not Configured. Disabled is a real value and overrides.
- Expecting an OU GPO to change the domain password policy.

### Key terms
- **LSDOU**: the order GPOs are processed in: local, site, domain, OU.
- **Precedence**: which GPO wins when they conflict. The last applied wins.
- **Block Inheritance**: stops higher-level GPOs applying to an OU.
- **Enforced**: makes a GPO's settings win and survive Block Inheritance.

## Lesson 4: Security filtering

A linked GPO applies to every user and computer in that container. Sometimes you want only some of them. **Security filtering** narrows a GPO to specific groups, users or computers without moving accounts between OUs.

### Key ideas
- Whether a GPO applies to an object depends on permissions on the GPO. The object needs both **Read** and **Apply group policy** on it.
- By default the **Authenticated Users** group has both, so everyone in scope gets the GPO. Authenticated Users includes computer accounts.
- To filter, remove **Apply group policy** from Authenticated Users and give a chosen group Read and Apply. Only that group's members get the GPO.
- Since a security update in 2016 (MS16-072), user policy is retrieved using the **computer's** security context. So Authenticated Users, or the computer accounts, must still keep **Read** on the GPO. In practice, remove only Apply from Authenticated Users and leave Read.
- Filter to a **security group** and not to individual users. Add and remove people from the group as things change.
- **Deny** on Apply group policy overrides a grant. It works as an exception, but it can confuse the next administrator. Use it only when you need it.
- **WMI filters** apply a GPO only when a query about the computer is true, for example only on a certain Windows version. They are more costly to process than security filtering.
- Filtering decides **whether a GPO applies**. It does not change which GPO wins when there is a conflict.

### In practice
- In GPMC, select the GPO and open the **Scope** tab. Under **Security Filtering**, add the group, then open the **Delegation** tab, choose **Advanced**, and for Authenticated Users untick Apply group policy but leave Read.
- From PowerShell:

```powershell
Set-GPPermission -Name "Workstation Baseline" -TargetName "Accounting-Staff" `
    -TargetType Group -PermissionLevel GpoApply
Set-GPPermission -Name "Workstation Baseline" -TargetName "Authenticated Users" `
    -TargetType Group -PermissionLevel GpoRead -Replace
```

- Check who the GPO applies to:

```powershell
Get-GPPermission -Name "Workstation Baseline" -All
```

- To target computers, put the computer accounts in a security group and filter on that group.

### Common mistakes
- Removing Authenticated Users completely, so the GPO silently stops applying to anyone. This is the classic post-2016 failure.
- Filtering by user group on a computer-configuration GPO. Computer settings need the computer account, not the user, to be in the group.
- Reaching for Deny first. It overrides everything, including membership in other allowed groups.
- Using security filtering when the real fix is to put objects in a better OU.

### Key terms
- **Security filtering**: limiting a GPO to chosen groups by using permissions.
- **Apply group policy**: the permission an object needs, with Read, for a GPO to apply to it.
- **Authenticated Users**: the default group that receives a new GPO.
- **WMI filter**: a query that must be true on a computer for a GPO to apply.

## Lesson 5: Loopback processing

Normally user settings follow the **user** and computer settings follow the **computer**. Sometimes you want user settings to follow the **computer** instead, so that everyone using it gets the same experience. That is **loopback processing**.

### Key ideas
- Without loopback, User Configuration comes from GPOs linked along the **user's** OU path. Where a user signs in does not matter.
- With loopback, the computer tells Windows to take User Configuration from GPOs that apply to the **computer's** OU path as well.
- Loopback has two modes. **Replace**: the user's own GPO user settings are ignored and only the computer's GPOs supply user settings. **Merge**: the user's GPOs are applied first, then the computer's, so computer-based settings win a conflict.
- You turn it on in the computer half of a GPO: Computer Configuration, Administrative Templates, System, Group Policy, **Configure user Group Policy loopback processing mode**. Link that GPO to the OU with the computers.
- Typical uses are shared or locked-down machines: kiosks, classroom or lab PCs, reception displays, and Remote Desktop session hosts. Everyone who signs in there gets the same restricted desktop, whoever they are.
- The GPO that carries the **user settings** must also be linked to the computers' OU, and security filtering must still let the user receive it.
- Loopback is easy to misread later. Document why it is on.

### In practice
- Plan: put the kiosk computers in an OU, create a GPO with loopback set to **Replace**, add the User Configuration settings (hide drives, set the wallpaper, disable Control Panel) to that GPO, and link it to the kiosk OU.
- After a sign-in, check which GPOs supplied the user settings. The HTML report from `gpresult` lists the user's applied GPOs and where each came from:

```cmd
gpresult /h C:\Temp\gp.html /f
```

- Use **Group Policy Modeling** in GPMC to try a user and computer pair before you deploy, and to see the effect of loopback.
- Choose the mode with care. Replace gives the most predictable result. Merge keeps normal user settings such as mapped drives and adds the machine's rules on top.

### Common mistakes
- Turning loopback on in a GPO linked to a **user** OU. It must apply to the computer.
- Putting the user settings in a GPO that is linked only to the user OU, then expecting kiosk behavior.
- Using Replace and being surprised that the user's drive maps vanish.
- Leaving loopback enabled after a machine changes role.

### Key terms
- **Loopback processing**: applying user settings based on the computer's GPOs.
- **Replace mode**: only the computer's GPOs supply user settings.
- **Merge mode**: user GPOs first, then the computer's GPOs on top.
- **Kiosk**: a shared machine locked to a fixed experience.

## Lesson 6: Verify with gpresult

You are not finished when you link a GPO. You are finished when you have **seen** the result on a real machine. `gpresult` reports the policy that actually applied, and why a GPO did not.

### Key ideas
- The **Resultant Set of Policy (RSoP)** is the final, combined result after all GPOs, precedence, filtering and loopback.
- `gpresult` shows RSoP for the current computer and user. You run it on the client that has the problem.
- The report lists **Applied Group Policy Objects** and **The following GPOs were not applied because they were filtered out**, with a reason such as Denied (Security), Empty, Disabled (GPO or link), or Not Applied (WMI Filter).
- It also shows the **security groups** the user and computer are members of, the site, and the last time policy ran. Group membership is read when you sign in, so a user added to a group needs to sign out and in again.
- Computer settings need an elevated prompt. Without one, `gpresult` shows only the user half.
- If settings are missing, work through a short order: is the machine reaching a domain controller and DNS, does `gpupdate /force` complete, is the GPO linked and enabled, is the object in the right OU, does filtering include it, and is `SYSVOL` replicating.

### In practice
- Quick summary:

```cmd
gpresult /r
gpresult /r /scope computer
gpresult /r /scope user
```

- Full report as a web page that you can open and search, or send to a colleague:

```cmd
gpresult /h C:\Temp\gp.html /f
```

- Run the same report from GPMC without visiting the PC: **Group Policy Results**, then right-click and run the wizard for a computer and user. This needs the remote computer to be reachable. From PowerShell:

```powershell
Get-GPResultantSetOfPolicy -Computer ACC-PC07 -User HARBORLINE\jdoe `
    -ReportType Html -Path C:\Temp\rsop.html
```

- For the project, sign in to a workstation as a normal user, run `gpresult /r`, and confirm that **Workstation Baseline** is listed as applied. Then check the result itself: the `S:` drive is mapped, the printer `OFFICE-PRN01` is present, and the screen lock timeout is in effect.
- Group Policy errors are logged in Event Viewer under Applications and Services Logs, Microsoft, Windows, GroupPolicy, Operational.

### Common mistakes
- Running `gpresult` on the admin PC instead of the affected computer.
- Reading the user section after changing group membership and not signing in again.
- Forgetting an elevated prompt, then thinking the computer policy is missing.
- Assuming "applied" means the setting is visible. A setting can apply and still be overridden by a GPO with higher precedence.

### Key terms
- **Resultant Set of Policy (RSoP)**: the final combined policy after everything is processed.
- **gpresult**: the command that reports the policy actually applied to a computer and user.
- **gpupdate**: the command that refreshes policy now.
- **Group Policy Results**: the GPMC tool that gathers RSoP from a remote computer.

## Lesson 7: Managing GPOs as code

Clicking through GPMC works for one change. It does not give you a record of what changed, a safe way to test it, or a fast way back when a change goes wrong. **Managing GPOs as code** means using PowerShell to create, back up, compare and restore GPOs, so changes are repeatable and reviewable.

### Key ideas
- The **GroupPolicy PowerShell module** is installed with the Group Policy Management feature (GPMC). It has cmdlets for creating, linking, backing up, restoring, copying and reporting on GPOs.
- A **GPO backup** is a folder of files holding the GPO's settings. Back up before every change, so you can restore the last known good version.
- A backup holds the settings and security filtering. It does not hold the **links**, and WMI filters are handled separately, so record or script the links as well.
- `Restore-GPO` puts a GPO back to a backed-up state. `Import-GPO` copies settings from a backup into another GPO, which is how you promote a tested GPO from a lab to production.
- `Copy-GPO` copies a GPO inside the domain. A **test GPO** copied from production lets you try a change on a test OU first.
- `Get-GPOReport` writes a GPO's settings to HTML or XML. Reports can be saved before and after a change and compared, to prove exactly what changed.
- `Set-GPRegistryValue` sets registry-based policy values in a GPO. It does not cover every kind of setting, such as most security settings and Group Policy Preferences, so some changes still need GPMC.
- A script is a record: keep it, with the backup and the report, in version control or a change folder next to the ticket.
- Change a GPO with the same care as any production system: test, back up, change, verify with `gpresult`, and keep the way back.

### In practice
- Back up every GPO in the domain to a protected folder, with a description:
  ```powershell
  Backup-GPO -All -Path D:\GpoBackups\2026-12-18 -Comment "Before screen lock change"
  ```
- Make a test copy of the production GPO and link it to a test OU:
  ```powershell
  Copy-GPO -SourceName "Workstation Baseline" -TargetName "Workstation Baseline TEST"
  New-GPLink -Name "Workstation Baseline TEST" -Target "OU=Test,OU=Workstations,DC=harborline,DC=local"
  ```
- Set a registry-based policy value in the test GPO, here the interactive logon inactivity limit in seconds (10 minutes):
  ```powershell
  Set-GPRegistryValue -Name "Workstation Baseline TEST" `
      -Key "HKLM\Software\Microsoft\Windows\CurrentVersion\Policies\System" `
      -ValueName InactivityTimeoutSecs -Type DWord -Value 600
  ```
- Save a report of the GPO to attach to the ticket:
  ```powershell
  Get-GPOReport -Name "Workstation Baseline TEST" -ReportType Html -Path D:\Reports\baseline-test.html
  ```
- Promote the tested settings into production, and roll back if something breaks:
  ```powershell
  Import-GPO -BackupGpoName "Workstation Baseline TEST" -TargetName "Workstation Baseline" -Path D:\GpoBackups\2026-12-18
  Restore-GPO -Name "Workstation Baseline" -Path D:\GpoBackups\2026-12-18
  ```
- List GPOs that are not linked anywhere, as a starting point for clean-up (review each before removing):
  ```powershell
  Get-GPO -All | Where-Object { ([xml](Get-GPOReport -Guid $_.Id -ReportType Xml)).GPO.LinksTo -eq $null } |
      Select-Object DisplayName
  ```

### Common mistakes
- Changing a production GPO with no backup, so there is nothing to restore.
- Assuming a backup restores the links.
- Testing on production users instead of on a copy linked to a test OU.
- Importing the test GPO over the production GPO before checking what is in the backup folder.
- Deleting "unused" GPOs without checking links, filtering and backups first.
- Keeping backups on the same server or share that could be lost with the domain.

### Key terms
- **GPO backup**: a saved copy of a GPO's settings that `Restore-GPO` or `Import-GPO` can use.
- **Restore-GPO**: the cmdlet that returns a GPO to a backed-up state.
- **Import-GPO**: the cmdlet that copies settings from a backup into a chosen GPO.
- **Test GPO**: a copy of a production GPO used to try a change safely.
- **GPO report**: an HTML or XML description of a GPO's settings, made with `Get-GPOReport`.
