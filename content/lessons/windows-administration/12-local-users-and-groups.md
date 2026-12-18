# Module 12: Local Users & Groups

## Lesson 1: Local and built-in accounts

A **local account** lives in the Security Accounts Manager (SAM) database on one computer, and only that computer knows about it. Domain accounts live in Active Directory and work across many machines. Every Windows install also comes with built-in local accounts you need to recognise.

### Key ideas
- Every account has a **SID** (security identifier). Permissions are tied to the SID, not the name, so renaming an account does not break its access.
- The built-in **Administrator** account always has a SID ending in `-500`. It is disabled by default on Windows client editions. It cannot be deleted.
- **Guest** is built in and disabled by default. **DefaultAccount** and **WDAGUtilityAccount** are also built in and disabled; Windows uses them internally, and you should leave them alone.
- A **Microsoft account** can sign in to a Windows client PC, but it is still represented by a local profile. On shared and business machines, use separate named local or domain accounts so every action can be traced to one person.
- A **standard user** can run apps and change their own settings. An **administrator** can change the system, install software for everyone and take ownership of files.

### In practice
- Open **Computer Management** (`compmgmt.msc`) > Local Users and Groups. Note that this node is not available on Windows Home.
- List accounts in PowerShell:
  ```powershell
  Get-LocalUser
  Get-LocalUser -Name Administrator | Format-List *
  ```
- See who you are and what you belong to:
  ```cmd
  whoami
  whoami /groups
  ```
- The older tool still works: `net user` lists accounts, and `net user jlopez` shows details for one.

### Common mistakes
- Sharing one login between several people, which makes logs useless.
- Giving everyone an administrator account "to make things easier".
- Enabling Guest for convenience.

### Key terms
- **SAM**: the local database of accounts and password hashes.
- **SID**: the unique identifier of an account or group.
- **Standard user**: an account without administrative rights.

## Lesson 2: Built-in groups and their rights

Instead of giving rights to each person, Windows gives rights to **groups** and then puts people in those groups. Learning what the built-in groups allow lets you give people exactly the access they need.

### Key ideas
- **Administrators**: full control of the machine. Keep this group small.
- **Users**: the normal group for standard accounts. Members can run apps and use their own profile, but cannot change system-wide settings.
- **Guests**: very limited, temporary access.
- **Backup Operators**: can back up and restore files regardless of file permissions, which makes the group very powerful. Treat membership like admin access.
- **Remote Desktop Users**: allowed to sign in through Remote Desktop. Administrators can already do so.
- **Remote Management Users**: allowed to use WinRM and PowerShell remoting on supported systems.
- **Event Log Readers**, **Performance Monitor Users** and **Network Configuration Operators** give narrow rights, which are a good fit for the principle of **least privilege**.
- **Power Users** is a legacy group kept for compatibility with old applications. It has no special rights on modern Windows, so do not rely on it.
- Group membership is read when a user signs in. After changing a user's groups, they must sign out and back in before the change takes effect.

{{visual:group-membership-access}}

### In practice
- List groups and their members:
  ```powershell
  Get-LocalGroup
  Get-LocalGroupMember -Group 'Administrators'
  ```
- Add and remove members:
  ```powershell
  Add-LocalGroupMember -Group 'Remote Desktop Users' -Member 'jlopez'
  Remove-LocalGroupMember -Group 'Remote Desktop Users' -Member 'jlopez'
  ```
- Check what a group's members can do in **Local Security Policy** under Local Policies > User Rights Assignment.

### Common mistakes
- Putting someone in Administrators when a narrower group would do.
- Forgetting that changes need a fresh sign-in.
- Adding a user to a group by display name when two accounts have similar names. Check with `Get-LocalGroupMember` afterwards.

### Key terms
- **Group**: a collection of accounts that share permissions.
- **Least privilege**: giving only the access a task needs.
- **User right**: a system-wide permission, such as "Back up files and directories".

## Lesson 3: Create and manage users and groups

Creating accounts is a daily task. Do it in a way that is repeatable, so the third receptionist is set up exactly like the first.

### Key ideas
- A new user needs a name, a password and group membership. Accounts created in the GUI or with `net user /add` join **Users** automatically, but `New-LocalUser` does not add the account to any group, so add it to **Users** yourself with `Add-LocalGroupMember`.
- Never type a password into a script in plain text. Use a **SecureString** or let the user choose their own at first sign-in.
- Accounts can be **disabled** instead of deleted. This keeps the SID and profile, which is the safer choice when someone leaves and their files may still be needed.
- Deleting an account does not delete its profile folder under `C:\Users`. Remove that separately once the data is no longer needed.
- Use a clear naming standard, such as first initial plus surname (`jlopez`).

### In practice
- Create a user, prompting for the password:
  ```powershell
  $pw = Read-Host -AsSecureString -Prompt 'Password'
  New-LocalUser -Name 'jlopez' -FullName 'Jordan Lopez' -Password $pw -AccountNeverExpires
  Add-LocalGroupMember -Group 'Users' -Member 'jlopez'
  ```
- Create a group:
  ```powershell
  New-LocalGroup -Name 'FrontDesk' -Description 'Front desk staff'
  Add-LocalGroupMember -Group 'FrontDesk' -Member 'jlopez'
  ```
- Disable, enable, rename or remove:
  ```powershell
  Disable-LocalUser -Name 'jlopez'
  Enable-LocalUser -Name 'jlopez'
  Rename-LocalUser -Name 'jlopez' -NewName 'jordan.lopez'
  Remove-LocalUser -Name 'jlopez'
  ```
- The cmd equivalents are `net user jlopez * /add` (prompts for the password), `net localgroup Administrators gkim /add` and `net user jlopez /active:no`.
- Run these from an elevated (administrator) window.

### Common mistakes
- Running the commands in a non-elevated window and getting "Access is denied".
- Setting "password never expires" on everything.
- Deleting an account when disabling it would have been enough.

### Key terms
- **SecureString**: a PowerShell type that holds a password without showing it.
- **Disable**: block sign-in while keeping the account.
- **Elevation**: running with administrator rights.

## Lesson 4: Local account policies

**Account policies** set the rules for passwords and for lockouts on a computer. On a domain, Group Policy normally sets them. On a stand-alone PC, you set them in Local Security Policy.

### Key ideas
- Open **Local Security Policy** with `secpol.msc` and go to Account Policies. It is not available on Home editions.
- **Password Policy** includes minimum password length, complexity requirements, maximum and minimum password age, and password history (how many old passwords cannot be reused).
- **Account Lockout Policy** includes the lockout threshold (failed attempts before lockout), lockout duration and the reset counter. A threshold of 0 means accounts never lock out.
- Length matters more than complexity rules. Current guidance from bodies such as NIST favours longer passwords or passphrases and discourages forced frequent changes without a reason.
- Lockout settings are a trade-off. Too strict lets an attacker lock out real users on purpose, and too loose allows endless guessing.
- Domain accounts on a domain-joined PC follow the domain's policy, not the local one.

### In practice
- Show the current settings:
  ```cmd
  net accounts
  ```
- Set a minimum length of 12 and a lockout threshold from an elevated cmd window:
  ```cmd
  net accounts /minpwlen:12
  net accounts /lockoutthreshold:10
  ```
- Check the change in `secpol.msc`.
- Force a user to choose a new password at next sign-in:
  ```powershell
  net user jlopez /logonpasswordchg:yes
  ```

### Common mistakes
- Assuming the local policy applies to domain users.
- Setting a very low lockout threshold and causing constant lockouts.
- Making rules so strict that users write passwords on sticky notes.

### Key terms
- **Password policy**: rules for creating passwords.
- **Lockout threshold**: failed attempts before an account locks.
- **Password history**: remembered old passwords that cannot be reused.

## Lesson 5: Manage local admin passwords with LAPS

If every computer has the same local administrator password, stealing it from one machine opens all of them. **Windows LAPS** (Local Administrator Password Solution) fixes this. It sets a unique, random password for a local admin account on each computer and stores it securely.

### Key ideas
- Windows LAPS is built in to current Windows 11 and Windows Server releases, once the April 2023 or later updates are installed. It is separate from the older downloadable "Microsoft LAPS".
- It manages one local account per computer. That can be the built-in Administrator or a custom account you create for the purpose.
- Passwords are backed up to **Active Directory** or to **Microsoft Entra ID**. It needs one of these, so a PC that is not joined to either cannot use it.
- You turn it on with policy, through Group Policy or a device-management tool like Intune. Settings include the account name, password length, password age (days) and where to back up the password.
- Staff with the right permission can read the password when they need it. Since it changes on a schedule, and can be reset after use, a leaked password soon becomes useless.
- A strong approach for any machine: use named accounts for people, keep the built-in admin disabled or managed by LAPS, and use the LAPS account only for emergencies.

### In practice
- Check a computer's LAPS policy was applied, and read a password for a domain-joined computer:
  ```powershell
  Invoke-LapsPolicyProcessing
  Get-LapsADPassword -Identity 'FRONTDESK-PC' -AsPlainText
  ```
- Force a rotation on the computer itself:
  ```powershell
  Reset-LapsPassword
  ```
- Preparing Active Directory is done once by a domain admin, using the `Update-LapsADSchema` and `Set-LapsADComputerSelfPermission` cmdlets.
- Before disabling or renaming the built-in Administrator, confirm that another working administrator account exists:
  ```powershell
  Rename-LocalUser -Name 'Administrator' -NewName 'localadm'
  Disable-LocalUser -Name 'localadm'
  ```
  Renaming only hides the account from casual guessing. The SID still ends in `-500`, so it is not a security control on its own.

### Common mistakes
- Disabling the only administrator account and locking everyone out of admin tasks.
- Turning on LAPS but never delegating who can read the passwords, or giving everyone that right.
- Expecting LAPS to work on a stand-alone PC with no directory.

### Key terms
- **LAPS**: automatic, unique local admin passwords for each computer.
- **Password rotation**: changing a password on a schedule or after use.
- **Entra ID**: Microsoft's cloud identity service, formerly Azure AD.

## Lesson 6: Windows LAPS and migrating from legacy LAPS

Many networks still run the older, downloadable **Microsoft LAPS** (also called legacy LAPS), which uses a client-side extension called `AdmPwd.dll`. Microsoft's replacement is **Windows LAPS**, built into the operating system. You will meet both, so you need to know how they differ and how to move from one to the other without leaving computers unmanaged.

### Key ideas
- Legacy LAPS stores the password in the computer object's `ms-Mcs-AdmPwd` attribute, in clear text, protected only by permissions. Windows LAPS uses different attributes (`msLAPS-Password`, `msLAPS-EncryptedPassword` and others), so the two do not overwrite each other.
- Windows LAPS can **encrypt** the password in Active Directory. Encryption needs a domain functional level of Windows Server 2016 or later. You choose which group may decrypt it.
- Windows LAPS also keeps a **password history**, can back up to Microsoft Entra ID, and can manage the Directory Services Restore Mode (DSRM) password on a domain controller (Active Directory backup only).
- It adds **post-authentication actions**. After the managed account is used, Windows LAPS can reset the password and sign out the account after a grace period, so a used password does not stay valid.
- The settings live in Group Policy under **Computer Configuration > Administrative Templates > System > LAPS**, not in the legacy LAPS policy folder.
- If the legacy LAPS client-side extension is still installed on a computer, Windows LAPS does not run its own management on that computer. Remove the legacy extension, or use Windows LAPS in **legacy emulation mode** when you want it to keep writing the old attributes during a transition. Emulation mode only works when the legacy extension is not installed.
- Migration steps: update the schema for Windows LAPS, grant computers permission to update their own passwords, create a new Group Policy Object for Windows LAPS, then uninstall legacy LAPS from the computers. Pilot on a few computers first.

### In practice
- Prepare Active Directory once, as a domain admin, and give computers in one organizational unit (OU) permission to store their passwords:
  ```powershell
  Update-LapsADSchema
  Set-LapsADComputerSelfPermission -Identity 'OU=Workstations,DC=contoso,DC=com'
  ```
- Allow a support group to read passwords in that OU, then check who currently has the right:
  ```powershell
  Set-LapsADReadPasswordPermission -Identity 'OU=Workstations,DC=contoso,DC=com' -AllowedPrincipals 'CONTOSO\Helpdesk-LAPS'
  Find-LapsADExtendedRights -Identity 'OU=Workstations,DC=contoso,DC=com'
  ```
- On a pilot computer, process the policy and then check what happened:
  ```powershell
  Invoke-LapsPolicyProcessing
  Get-LapsDiagnostics
  ```
  The **Applications and Services Logs > Microsoft > Windows > LAPS > Operational** event log shows whether the policy applied and whether the password was saved.
- Expire a password early so it rotates at the next policy check:
  ```powershell
  Set-LapsADPasswordExpirationTime -Identity 'FRONTDESK-PC'
  ```
- Confirm a computer now has a Windows LAPS password before you remove legacy LAPS from it:
  ```powershell
  Get-LapsADPassword -Identity 'FRONTDESK-PC' -AsPlainText
  ```

### Common mistakes
- Removing legacy LAPS from every computer before the Windows LAPS policy and permissions work, leaving machines with an old password nobody rotates.
- Leaving both policies pointing at the same account on the same computer, so two systems fight over its password.
- Giving the whole help desk the decrypt right instead of a small, named group.
- Forgetting the schema update on a domain with older tooling, then wondering why nothing is stored.

### Key terms
- **Legacy LAPS**: the older downloadable Microsoft LAPS, using `AdmPwd.dll` and the `ms-Mcs-AdmPwd` attribute.
- **Legacy emulation mode**: a Windows LAPS mode that keeps the old attributes updated during a migration.
- **Post-authentication action**: what Windows LAPS does after the managed account is used, such as reset the password and sign out.
- **DSRM password**: the recovery password of a domain controller, which Windows LAPS can also manage.
