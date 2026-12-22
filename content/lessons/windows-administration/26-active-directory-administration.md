# Module 26: Active Directory Administration

## Lesson 1: ADUC and ADAC

Once a domain exists, most of an administrator's day is spent changing objects in it: creating users, resetting passwords, moving computers. Two graphical tools do this, and PowerShell does the same jobs from the command line. Knowing what each tool is good at lets you pick the fast one for the task.

### Key ideas
- **Active Directory Users and Computers (ADUC)** is the classic console. Open it by running `dsa.msc`. It shows the domain as a tree of containers and organizational units (OUs) and lets you create, move, edit and delete objects.
- **Active Directory Administrative Center (ADAC)** is the newer console, opened with `dsac.exe`. It is built on PowerShell, so it can show the PowerShell commands behind your clicks. It also offers global search, saved queries and management of features such as the Recycle Bin and fine-grained password policies.
- ADUC hides some attributes unless you turn on **Advanced Features** from the View menu. That adds containers such as `LostAndFound` and extra tabs such as **Attribute Editor** and **Security**.
- Both tools are part of the **Remote Server Administration Tools (RSAT)**. You can install them on a Windows client or member server and manage the domain without signing in to a domain controller.
- Both tools talk to a domain controller. A change made on one DC replicates to the others, so it can take a short time to appear everywhere.
- Run these tools from an administrative workstation under an account that has the rights it needs, not from a shared server session.

### In practice
- Install the tools on Windows Server, then confirm the Active Directory module for PowerShell is available:

```powershell
Install-WindowsFeature RSAT-AD-AdminCenter, RSAT-ADDS-Tools
Get-Module -ListAvailable ActiveDirectory
```

- On Windows 11, add RSAT as a Windows feature:

```powershell
Get-WindowsCapability -Online -Name "Rsat.ActiveDirectory*"
Add-WindowsCapability -Online -Name "Rsat.ActiveDirectory.DS-LDS.Tools~~~~0.0.1.0"
```

- In ADAC, use the **Global Search** pane to find an object by name across the domain. In ADUC, right-click the domain and choose **Find**.
- When you create an object in ADAC, the **Windows PowerShell History** pane at the bottom shows the command it ran. Copy it as a starting point for a script.

### Common mistakes
- Looking for an attribute in ADUC without turning on Advanced Features.
- Installing the management tools on a domain controller and administering everything from there. Use a workstation or a management server.
- Expecting a change to show up instantly on every DC, then assuming it failed.

### Key terms
- **ADUC**: Active Directory Users and Computers, opened with `dsa.msc`.
- **ADAC**: Active Directory Administrative Center, opened with `dsac.exe`.
- **RSAT**: Remote Server Administration Tools, which let you manage servers from another machine.
- **Advanced Features**: the ADUC view option that shows hidden containers and tabs.

## Lesson 2: Design an OU structure

An **organizational unit (OU)** is a container inside a domain that holds users, groups, computers and other OUs. OUs exist for two reasons: to organize objects, and to be the place where you link Group Policy and delegate administration. A good OU structure follows how you administer the domain, not how the company's org chart looks.

### Key ideas
- An OU is **not** a security group. You cannot give permissions to an OU's members by putting them in an OU. Use groups for access and OUs for management.
- Group Policy Objects link to OUs, and objects inherit policy from their parent OUs. Design the tree so that objects that need the same policy sit together.
- You delegate administration at the OU level. If the help desk should reset passwords for staff but not for administrators, staff and administrators need to be in different OUs.
- Keep the structure simple and fairly shallow. A few levels is plenty. Deep trees are hard to understand and slow to troubleshoot.
- A common pattern is a top-level OU for the organization, then separate OUs for users, computers, groups, servers and disabled accounts. For example: `OU=Harborline`, with `OU=Staff`, `OU=Computers`, `OU=Servers`, `OU=Groups` and `OU=Disabled` below it.
- The default containers `Users` and `Computers` are plain containers, not OUs. You cannot link a Group Policy Object to them, so move your objects into OUs you create.
- Every OU has a **Protect object from accidental deletion** setting. It is on by default when you create an OU in ADUC or with `New-ADOrganizationalUnit`.

### In practice
- Create the top-level OU and its children with PowerShell. The `-Path` is the distinguished name of the parent:

```powershell
New-ADOrganizationalUnit -Name "Harborline" -Path "DC=harborline,DC=local"
New-ADOrganizationalUnit -Name "Staff" -Path "OU=Harborline,DC=harborline,DC=local"
New-ADOrganizationalUnit -Name "Disabled" -Path "OU=Harborline,DC=harborline,DC=local"
```

- List the OUs to check your work:

```powershell
Get-ADOrganizationalUnit -Filter * | Select-Object Name, DistinguishedName
```

- To move or delete a protected OU, first clear the protection:

```powershell
Set-ADOrganizationalUnit -Identity "OU=Old,OU=Harborline,DC=harborline,DC=local" -ProtectedFromAccidentalDeletion $false
```

- Read a **distinguished name (DN)** from right to left: `OU=Staff,OU=Harborline,DC=harborline,DC=local` is the Staff OU inside the Harborline OU in the `harborline.local` domain.

### Common mistakes
- Copying the company org chart into OUs, then reorganizing the company and having to rebuild the tree.
- Leaving everything in the default `Users` and `Computers` containers.
- Using OUs where a group is needed, or the other way around.
- Turning off accidental-deletion protection and forgetting to turn it back on.

### Key terms
- **OU**: a container for organizing and delegating AD objects.
- **Distinguished name (DN)**: the full path of an object, such as `CN=Ana Ali,OU=Staff,DC=harborline,DC=local`.
- **Container**: a built-in folder such as `Users` that is not an OU and cannot have a policy linked.
- **Accidental-deletion protection**: a setting that blocks deleting an object until you clear it.

## Lesson 3: Manage users

A **user account** is how a person is known to the domain. Administering users means creating accounts for new staff, changing them when roles change, and closing them when someone leaves. Each of these has a routine, and following the routine every time is what keeps the directory clean and secure.

### Key ideas
- Each user has a **sAMAccountName** (the short sign-in name, such as `aali`) and a **userPrincipalName** (UPN, such as `aali@harborline.local`). Pick a naming standard and use it for everyone.
- New accounts should get a **temporary password** and be set to **change password at next sign-in**. Never reuse the same starting password for everyone.
- Accounts are created in the OU where they will be managed, not in the default `Users` container.
- **Disabling** an account blocks sign-in but keeps the object, its group memberships and its security identifier (SID). **Deleting** removes it. When someone leaves, disable first, so you can restore access if needed.
- A **leaver** routine is: disable the account, remove it from groups, move it to a Disabled OU and note the date. Delete it later, after your retention period.
- An account can be **locked out** by too many wrong passwords. That is different from disabled. Unlock it without changing the password.
- Accounts you create should have the attributes help desk and managers rely on, such as display name, department and manager.

### In practice
- Create a user in the Staff OU. `Read-Host -AsSecureString` asks for the password without showing it:

```powershell
New-ADUser -Name "Ana Ali" -GivenName "Ana" -Surname "Ali" `
  -SamAccountName "aali" -UserPrincipalName "aali@harborline.local" `
  -Department "Finance" -Path "OU=Staff,OU=Harborline,DC=harborline,DC=local" `
  -AccountPassword (Read-Host -AsSecureString "Temporary password") `
  -ChangePasswordAtLogon $true -Enabled $true
```

- Find, inspect and change users:

```powershell
Get-ADUser aali -Properties Department, Enabled, LastLogonDate
Set-ADUser aali -Title "Accountant"
Set-ADAccountPassword aali -Reset
Unlock-ADAccount aali
```

- Process a leaver:

```powershell
Disable-ADAccount tbrooks
Move-ADObject (Get-ADUser tbrooks).DistinguishedName -TargetPath "OU=Disabled,OU=Harborline,DC=harborline,DC=local"
```

- Find accounts that were never used or have not signed in for months, so you can review them:

```powershell
Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly
```

### Common mistakes
- Deleting a leaver's account at once. Disable first, then delete after the retention period.
- Putting the password in a script in plain text.
- Resetting a password when the real problem was a locked-out account.
- Creating accounts by copying an old user's groups without checking whether they still fit the new role.

### Key terms
- **sAMAccountName**: the short, pre-Windows-2000 sign-in name.
- **UPN**: userPrincipalName, the `user@domain` sign-in name.
- **SID**: the unique security identifier of an account.
- **Disabled account**: one that cannot sign in but still exists.
- **Lockout**: a temporary block after repeated wrong passwords.

## Lesson 4: Manage groups

Groups are how you give people access without touching each user. You put users in a group, give the group permission to a folder or printer, and from then on adding or removing a member changes their access. Good group management is the main way to keep permissions understandable.

### Key ideas
- A group has a **type**. **Security** groups can be given permissions. **Distribution** groups are only for email lists and cannot be used for permissions.
- A group has a **scope**: **Domain local** groups are used to assign permissions on resources in their domain, **Global** groups hold users from their own domain, and **Universal** groups can hold members from any domain in the forest.
- A common pattern is **AGDLP**: put **A**ccounts in **G**lobal groups by role, put those global groups in **D**omain **L**ocal groups, and give the domain local groups the **P**ermissions. In a single-domain network a simpler pattern of role groups plus resource groups still works.
- A group can contain other groups (**nesting**), which makes a change in one place reach many people, and also makes mistakes reach many people.
- A user's group memberships are read when they sign in. After you change membership, the user signs out and in again to get the new access.
- Name groups so their purpose is clear, for example `GG-Finance` for a department group and `DL-Finance-Share-RW` for a read-write permission on the finance share.
- Removing a user from all groups when they leave matters. Otherwise a disabled account that is re-enabled by mistake still has all its old access.

### In practice
- Create a group and manage its members:

```powershell
New-ADGroup -Name "GG-Finance" -GroupScope Global -GroupCategory Security `
  -Path "OU=Groups,OU=Harborline,DC=harborline,DC=local"
Add-ADGroupMember -Identity "GG-Finance" -Members aali
Remove-ADGroupMember -Identity "GG-Finance" -Members aali -Confirm:$false
Get-ADGroupMember -Identity "GG-Finance" | Select-Object Name, SamAccountName
```

- See what groups a user belongs to:

```powershell
Get-ADPrincipalGroupMembership tbrooks | Select-Object Name
```

- Remove a leaver from every group except their primary group (`Domain Users`):

```powershell
$user = Get-ADUser tbrooks -Properties MemberOf
foreach ($group in $user.MemberOf) {
    Remove-ADGroupMember -Identity $group -Members $user -Confirm:$false
}
```

### Common mistakes
- Giving permissions straight to individual users instead of groups.
- Using a distribution group for permissions. It does not work.
- Making someone a member of a powerful group such as `Domain Admins` for a quick fix and never removing them.
- Forgetting that the user must sign in again for a group change to apply.

### Key terms
- **Security group**: a group that can receive permissions.
- **Distribution group**: a group used only for email.
- **Scope**: where a group can be used and who it can contain (domain local, global, universal).
- **Nesting**: putting one group inside another.
- **AGDLP**: Accounts, Global, Domain Local, Permissions.

## Lesson 5: Delegate control

In a domain of any size, the administrator cannot do every password reset. **Delegation** lets you give a person or group a narrow set of rights over part of the directory, such as resetting passwords in one OU, without making them a domain administrator. It follows the principle of **least privilege**: give only what the job needs.

{{visual:ad-delegated-reset}}

### Key ideas
- Delegation is done on an OU (or the domain) by changing its **access control list (ACL)**, the list of who may do what to the objects inside.
- The **Delegation of Control Wizard** in ADUC (right-click the OU, choose **Delegate Control**) offers common tasks, such as **Reset user passwords and force password change at next logon**, **Create, delete and manage user accounts** and **Modify the membership of a group**.
- Delegate to a **group**, never to a person. Then adding or removing a help desk member is a group change, not a permissions change.
- Because delegation follows the OU, the OU design decides what you can delegate cleanly. Help desk resets for staff only works if staff users are in their own OU.
- Delegated permissions are inherited by child OUs unless inheritance is blocked.
- Do not make help desk staff members of `Domain Admins`, `Account Operators` or other built-in privileged groups. Those groups hold far more rights than a password reset needs.
- Review who has delegated rights from time to time. Old delegations are a common way for excess access to build up.

### In practice
- Run the wizard: in ADUC right-click `OU=Staff`, choose **Delegate Control**, add the `GG-HelpDesk` group, select **Reset user passwords and force password change at next logon**, and finish.
- Inspect the result from PowerShell, where the AD drive exposes ACLs (this lists them; read the output and look for your group):

```powershell
(Get-Acl "AD:OU=Staff,OU=Harborline,DC=harborline,DC=local").Access |
  Where-Object IdentityReference -like "*GG-HelpDesk" |
  Select-Object IdentityReference, ActiveDirectoryRights, ObjectType
```

- The command-line tool `dsacls` can also show and grant OU permissions. Use the wizard until you are comfortable with the rights involved.
- Test as a help desk member: sign in as that person and reset the password of a user in the Staff OU, then try one outside it. The second attempt should be denied.

### Common mistakes
- Delegating to a single user instead of a group.
- Granting **Full Control** because it is easier than finding the right task.
- Delegating at the domain root when one OU was enough.
- Never testing the delegation as the delegated user.

### Key terms
- **Delegation**: giving a limited set of directory rights to a group.
- **ACL**: the access control list on an object, defining who may do what.
- **Least privilege**: giving only the rights a task needs.
- **Inheritance**: the passing of permissions from an OU to the objects and OUs under it.

## Lesson 6: Bulk changes with PowerShell

Clicking through one account at a time works for one new hire. For twenty hires, a department move or a quarterly clean-up, you want a script. PowerShell's Active Directory module can create, change and report on many objects with a few lines, and the same lines run the same way every time.

### Key ideas
- **Import-Csv** reads a spreadsheet saved as CSV into objects, one per row. Pair it with `ForEach-Object` to run a command for each row.
- Use **Get-ADUser -Filter** to select objects, and **-SearchBase** to limit the search to one OU. A filter on the server is faster than fetching everything and filtering in PowerShell.
- Only properties that are returned by default are in the object. Ask for others with `-Properties`.
- **-WhatIf** shows what a command would do without doing it. **-Confirm** asks before each change. Use `-WhatIf` first on any bulk change.
- Pipe `Get-ADUser` into `Set-ADUser`, `Disable-ADAccount` or `Move-ADObject` to change many users at once.
- Export results with **Export-Csv** for reports or for an audit record of what you changed.
- Test a script on one row or in a test OU before running it on the whole directory.

### In practice
- A file `newhires.csv` with the columns `First,Last,Sam,Dept`:

```
First,Last,Sam,Dept
Ana,Ali,aali,Finance
Ben,Garcia,bgarcia,Marketing
Cai,Wu,cwu,Shipping
```

- Create all of them and add each to their department group. The passwords are random and shown nowhere here; hand out temporary passwords through your approved process:

```powershell
$ou = "OU=Staff,OU=Harborline,DC=harborline,DC=local"
Import-Csv .\newhires.csv | ForEach-Object {
    $pw = Read-Host -AsSecureString "Temporary password for $($_.Sam)"
    New-ADUser -Name "$($_.First) $($_.Last)" -GivenName $_.First -Surname $_.Last `
      -SamAccountName $_.Sam -UserPrincipalName "$($_.Sam)@harborline.local" `
      -Department $_.Dept -Path $ou -AccountPassword $pw `
      -ChangePasswordAtLogon $true -Enabled $true
    Add-ADGroupMember -Identity "GG-$($_.Dept)" -Members $_.Sam
}
```

- Preview a bulk change before running it, then run it:

```powershell
Get-ADUser -Filter 'Department -eq "Shipping"' -SearchBase $ou |
  Set-ADUser -Office "Warehouse" -WhatIf
```

- Report on stale accounts for a review:

```powershell
Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly |
  Select-Object Name, SamAccountName, LastLogonDate |
  Export-Csv .\inactive-users.csv -NoTypeInformation
```

### Common mistakes
- Running a bulk change without `-WhatIf` first.
- A filter that is too broad, such as `-Filter *` without a `-SearchBase`.
- Storing passwords in the CSV file.
- Not exporting a record of what was changed, so there is nothing to undo from.

### Key terms
- **Import-Csv**: reads a CSV file into objects.
- **-Filter**: a server-side selection of objects.
- **-SearchBase**: the OU where a search starts.
- **-WhatIf**: shows what a command would do without doing it.
- **Export-Csv**: writes objects out as a CSV file.

## Lesson 7: Stale object hygiene and Recycle Bin restores

Directories grow dirty. People leave, laptops are replaced and test accounts are forgotten. Stale accounts are a security risk because nobody notices if one is misused. Cleaning them is routine work, and every clean-up needs a way back, because sooner or later something is deleted that should not have been.

### Key ideas
- A **stale object** is a user or computer account that has not been used for a long time. Define "long" in policy, such as 90 days for users and computers, and apply it the same way every time.
- **LastLogonDate** comes from the `lastLogonTimestamp` attribute, which is replicated and updated only about every 14 days. It is good for finding accounts unused for months, but not for knowing exactly when someone last signed in.
- Clean up in stages: **report, disable, move, then delete**. Disable the account first, move it to a quarantine OU, and delete it only after a retention period, so a mistake shows up as a complaint rather than a loss.
- Record what you did: export the list, write the date and the reason into the account's `Description`, and keep the report.
- The **Active Directory Recycle Bin** keeps deleted objects with all their attributes and group memberships, so they can be restored intact. Without it, a deleted object is a **tombstone** with most attributes stripped, and restoring it loses its group memberships.
- The Recycle Bin is a forest-wide feature. Enabling it is **permanent**: it cannot be turned off. It needs the forest functional level of Windows Server 2008 R2 or later, and it protects only objects deleted after it was enabled.
- A deleted object stays restorable for the **deleted object lifetime**, which defaults to 180 days, and is then recycled and can no longer be restored. Restore parents before children: an object cannot come back into an OU that is itself still deleted.
- Turn on **Protect object from accidental deletion** for OUs. It is on by default for OUs made in the GUI, but not always for ones made with a script.

### In practice
- Find users and computers that have not signed in for 90 days:
  ```powershell
  Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly |
    Select-Object Name, SamAccountName, LastLogonDate, Enabled
  Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -ComputersOnly |
    Select-Object Name, LastLogonDate, Enabled
  ```
- Preview, then disable and move the stale users to a quarantine OU, with a note in the description:
  ```powershell
  $quarantine = "OU=Quarantine,OU=Harborline,DC=harborline,DC=local"
  $stale = Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly |
    Where-Object Enabled
  $stale | Export-Csv .\disabled-$(Get-Date -Format yyyyMMdd).csv -NoTypeInformation
  $stale | Disable-ADAccount -WhatIf
  $stale | ForEach-Object {
    Set-ADUser $_ -Description "Disabled $(Get-Date -Format yyyy-MM-dd): inactive 90 days"
    Disable-ADAccount $_
    Move-ADObject $_.DistinguishedName -TargetPath $quarantine
  }
  ```
- Enable the Recycle Bin once for the forest (permanent, so do it deliberately):
  ```powershell
  Enable-ADOptionalFeature 'Recycle Bin Feature' `
    -Scope ForestOrConfigurationSet -Target 'harborline.local'
  ```
- Find a deleted user and restore it:
  ```powershell
  Get-ADObject -Filter 'isDeleted -eq $true -and objectClass -eq "user"' `
    -IncludeDeletedObjects -Properties LastKnownParent |
    Select-Object Name, LastKnownParent, ObjectGUID
  Restore-ADObject -Identity '<ObjectGUID>'
  ```
  Use the `ObjectGUID` from the list, because deleted objects can share a name.
- Check the restored account, then re-enable it if it was disabled, and ask the owner to confirm access before closing the ticket.

### Common mistakes
- Deleting stale accounts straight away, with no disabled stage and no export.
- Treating `LastLogonDate` as exact and disabling an account that signed in 3 days ago.
- Cleaning up service accounts and shared mailbox accounts that rarely sign in interactively but are still in use.
- Enabling the Recycle Bin on a production forest without understanding that it cannot be undone.
- Waiting until after a deletion to enable the Recycle Bin, when it can only help with later ones.

### Key terms
- **Stale object**: an account that has not been used within the policy period.
- **lastLogonTimestamp**: the replicated sign-in time that `LastLogonDate` reads, accurate to about 14 days.
- **Tombstone**: a deleted object with most of its attributes removed.
- **Active Directory Recycle Bin**: the forest feature that keeps deleted objects fully restorable.
- **Deleted object lifetime**: how long a deleted object can be restored, 180 days by default.
