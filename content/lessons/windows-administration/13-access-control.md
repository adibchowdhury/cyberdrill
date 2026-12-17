# Module 13: Access Control

## Lesson 1: NTFS permissions

**NTFS permissions** decide who can do what to a file or folder on an NTFS volume. They apply whether the user is signed in at the console, connected over Remote Desktop or reaching the folder across the network. Getting them right is one of the most common jobs on a help desk and in server administration.

### Key ideas
- The standard permission levels, from most to least powerful, are **Full control**, **Modify**, **Read & execute**, **List folder contents** (folders only), **Read** and **Write**.
- **Full control** includes changing permissions and taking ownership. **Modify** lets a user read, change, create and delete, but not change permissions. Most staff who work in a folder need Modify or Read, not Full control.
- Each level is a bundle of finer **special permissions**, such as *Delete subfolders and files* or *Read attributes*. Use special permissions only when a standard level does not fit.
- A permission can be **Allow** or **Deny**. Deny wins over Allow, so use it sparingly. Removing an Allow is almost always cleaner than adding a Deny.
- Permissions are given to **users or groups**. Best practice is to put people in groups and give the groups access. When someone changes job, you change their group, not dozens of folders.
- A folder shared over the network has **share permissions** as well as NTFS permissions. For a network connection, the more restrictive of the two wins. A common approach is to give the share broad access to authenticated users and control the detail with NTFS.

### In practice
- In File Explorer, right-click a folder > **Properties** > **Security** tab. Select a name to see its Allow and Deny boxes.
- Click **Edit** to change them, or **Advanced** to see every entry and where it comes from.
- View the permissions from a command prompt:
  ```cmd
  icacls D:\Finance
  ```
- Rights in `icacls` output are short codes: `F` full control, `M` modify, `RX` read and execute, `R` read, `W` write.

### Common mistakes
- Giving **Everyone** or **Users** Full control "to stop the tickets".
- Giving permissions to individual users instead of groups.
- Using Deny to hide a folder from one person, then locking out a group they belong to.
- Changing only the share permissions and wondering why NTFS still blocks access.

### Key terms
- **NTFS permissions**: access rules stored with each file and folder on an NTFS volume.
- **Special permissions**: the detailed rights that standard levels are built from.
- **Share permissions**: access rules for a folder shared over the network, applied on top of NTFS.

## Lesson 2: ACLs and access control entries

Every file and folder has a security descriptor. Inside it, the list of who may do what is the **access control list (ACL)**, and each line in that list is an **access control entry (ACE)**. The Security tab is a friendly view of this list.

### Key ideas
- The **DACL** (discretionary access control list) decides who gets access. The **SACL** (system access control list) decides what is written to the Security event log when access is audited.
- An **ACE** holds the **trustee** (the user or group, stored as a SID), whether it is Allow or Deny, the permissions, and how it applies to child items.
- Windows reads the ACEs in order and stops as soon as the request is decided. Explicit Deny entries come first, then explicit Allow entries, then inherited Deny, then inherited Allow. The built-in tools keep the list in this order for you.
- A folder with **no ACEs at all** (an empty DACL) gives access to nobody. Do not confuse that with a folder where permissions have simply not been set.
- When a user opens a file, Windows compares the SIDs in the user's **access token** (the user and all their groups) with the ACEs.

### In practice
- Read the ACL in PowerShell:
  ```powershell
  Get-Acl D:\Finance | Format-List
  (Get-Acl D:\Finance).Access | Format-Table IdentityReference, FileSystemRights, AccessControlType, IsInherited
  ```
- The `Access` entries show who has access, what type of rule it is and whether it was inherited from a parent.
- `icacls D:\Finance` shows the same list in short form. A `(DENY)` marker shows a Deny entry, and `(I)` marks an inherited one.
- Back up an ACL before a big change:
  ```cmd
  icacls D:\Finance /save C:\Temp\finance-acl.txt /t
  ```
  Restore with `icacls D:\ /restore C:\Temp\finance-acl.txt`.

### Common mistakes
- Reading only the basic Security tab, which shows standard levels. Check **Advanced** or `icacls` for special permissions and where each entry comes from.
- Deleting entries without saving the ACL first.
- Ignoring unresolved SIDs (long `S-1-5-21-...` values), which usually mean an account was deleted.

### Key terms
- **ACL**: the list of permission entries on an object.
- **ACE**: one entry in an ACL, for one trustee.
- **DACL and SACL**: the lists for access and for auditing.
- **Access token**: the list of SIDs created when a user signs in.

## Lesson 3: Inheritance

Setting permissions on every folder by hand would be impossible. With **inheritance**, a folder passes its ACEs down to the subfolders and files created beneath it, so one change at the top reaches everything below.

### Key ideas
- By default, new items **inherit** permissions from their parent. Inherited entries show a parent path in the **Inherited from** column in Advanced security settings.
- Each ACE has an **applies to** setting, such as *This folder, subfolders and files*, *This folder only* or *Subfolders and files only*.
- Inherited entries cannot be edited on the child. Change the parent instead, or break inheritance on the child.
- When you **disable inheritance**, Windows asks you to either **Convert** the inherited entries into explicit ones (keeps access the same) or **Remove** them all (leaves only what you add afterwards).
- Breaking inheritance is the correct way to lock a sensitive folder such as Payroll inside a wider department folder. Do it as rarely as you can, because each break is one more place to check later.
- Explicit entries are checked before inherited ones, and a Deny is checked before an Allow at the same level. When access is unexpectedly refused, look for a Deny entry first, whether explicit or inherited.

### In practice
- GUI: **Properties** > **Security** > **Advanced** > **Disable inheritance** (or **Enable inheritance** to restore it).
- Disable inheritance and keep copies of the entries:
  ```cmd
  icacls D:\Finance\Payroll /inheritance:d
  ```
- Disable it and remove the inherited entries:
  ```cmd
  icacls D:\Finance\Payroll /inheritance:r
  ```
  Be careful: after `:r` the ACL can be left with no entries, so nobody has access except through ownership. Grant the right group straight afterwards.
- Turn inheritance back on with `/inheritance:e`, or throw away the explicit entries and reset to the parent's:
  ```cmd
  icacls D:\Finance\Payroll /reset /t
  ```
  `/reset` replaces ACLs with the default inherited ones, so use it only when you mean to.
- Inheritance flags in `icacls` are `(OI)` object inherit, `(CI)` container inherit, `(IO)` inherit only and `(NP)` no propagate.

### Common mistakes
- Removing inherited entries and locking out administrators and the system. Always keep **SYSTEM** and **Administrators** unless there is a deliberate reason.
- Breaking inheritance, then forgetting later that the folder no longer follows its parent.
- Setting permissions on a file when the whole folder should have been changed.

### Key terms
- **Inheritance**: passing ACEs from a parent folder to its children.
- **Explicit permission**: an entry set directly on the object.
- **Inherited permission**: an entry that comes from a parent.
- **Applies to**: the scope of an ACE: this folder, subfolders, files, or a mix.

## Lesson 4: Ownership

Every NTFS object has an **owner**. The owner is the one account that can always change the object's permissions, even if the ACL gives them no access at all. Ownership is how administrators recover a folder that nobody can open.

### Key ideas
- The owner is usually the account that created the item. Files created by someone in the **Administrators** group are typically owned by the Administrators group itself.
- Owners can change permissions on their own objects. This makes ownership a recovery tool as well as a way to see who created something.
- Ownership is **not** the same as access. Taking ownership of a folder does not let you read it. It lets you edit the ACL so you can then grant yourself access.
- A user with the **Take ownership of files or other objects** privilege can take ownership. By default only Administrators have it. Others can be *given* ownership by the current owner or by someone with the right permission.
- When an employee leaves, their files may still list their deleted account as owner (shown as a SID). Reassign ownership so the data is not stuck.
- Taking ownership changes the audit trail. Record why you did it in the ticket.

### In practice
- GUI: **Properties** > **Security** > **Advanced** > **Owner: Change**, then tick **Replace owner on subcontainers and objects**.
- Command line:
  ```cmd
  takeown /f D:\Finance\Payroll /r /d y
  icacls D:\Finance\Payroll /setowner "Administrators" /t
  ```
  `takeown` gives ownership to the account you run it as (to the Administrators group if you are in it), and `/d y` answers Yes when it hits folders you cannot list.
- Then grant yourself what you need:
  ```cmd
  icacls D:\Finance\Payroll /grant "Payroll-RW:(OI)(CI)M" /t
  ```
- Run these from an **elevated** prompt, or they fail.
- See the owner in PowerShell:
  ```powershell
  (Get-Acl D:\Finance\Payroll).Owner
  ```

### Common mistakes
- Taking ownership of whole drives or system folders such as `C:\Windows`. This can break protections that depend on the original owner, such as TrustedInstaller on system files.
- Forgetting to grant access afterwards.
- Using ownership changes as the first fix, when adding a group to the ACL would have worked.

### Key terms
- **Owner**: the account that can always edit an object's permissions.
- **Take ownership**: making yourself, or another account, the owner.
- **SeTakeOwnershipPrivilege**: the user right that allows taking ownership.

## Lesson 5: Effective access

A user's real access is not any one entry. It is the combined result of every ACE that matches them, directly or through any group. **Effective access** is that final answer.

{{visual:effective-access}}

### Key ideas
- Allow permissions from the user and from all their groups **add together**. If one group gives Read and another gives Write, the user gets both.
- A matching **Deny** removes that permission, even if another group allows it.
- Windows builds the access token at sign-in. If you change someone's groups, they must **sign out and sign in** (or restart) before the new access works.
- For a network user, the final access is the **intersection** of share permissions and NTFS permissions, which means the smaller of the two.
- If the answer to "why can't they open it?" is not obvious, work through it in order: which groups is the user in, which ACEs match, any Deny, any share restriction.
- Use the effective access tools as a guide, not as proof. They calculate from the ACL and group membership, and do not cover every case, such as share permissions or items set by the application.

### In practice
- GUI: **Properties** > **Security** > **Advanced** > **Effective Access** > **Select a user** > **View effective access**. A red cross shows a permission the user lacks.
- Check which groups a signed-in user really has:
  ```cmd
  whoami /groups
  ```
- List members of the relevant group:
  ```powershell
  Get-LocalGroupMember -Group 'Finance-RW'
  ```
- The strongest proof is to test it. Sign in as a test account in each group, or use `runas`, and try to open, edit and delete a file. Write down what happened for the ticket.

### Common mistakes
- Fixing the folder when the problem is that the user has not signed in again since being added to a group.
- Forgetting that the user is in a second group that carries a Deny.
- Trusting the Effective Access tab over a real test.

### Key terms
- **Effective access**: the final permissions a user gets after all entries are combined.
- **Access token**: built at sign-in; it lists the user's SID and group SIDs.
- **Least privilege**: giving only the access a person needs.

## Lesson 6: Manage permissions with icacls and Get-Acl

The Security tab is fine for one folder. For many folders, scripts or repeatable fixes, use `icacls` and PowerShell. Both let you make the same change the same way every time.

### Key ideas
- `icacls` is the classic tool. It can view, grant, remove, reset, save and restore ACLs, and set owners.
- `Get-Acl` and `Set-Acl` are the PowerShell pair: read an ACL object, change it in memory, then write it back.
- Always use group names, and use the format `COMPUTER\Group` or `DOMAIN\Group` if the name could be ambiguous.
- Include `(OI)(CI)` when granting to a folder, so the entry applies to the folder, its subfolders and its files.
- `/t` makes `icacls` work on all items below the path. On a large tree, this changes thousands of ACLs, so test on one folder first.

### In practice
- Grant and remove with `icacls`:
  ```cmd
  icacls D:\Finance /grant "Finance-RW:(OI)(CI)M"
  icacls D:\Finance /grant "Finance-RO:(OI)(CI)RX"
  icacls D:\Finance /remove "jlopez"
  ```
  `/grant` adds to what is there. Use `/grant:r` to **replace** the entries for that group. `/remove` deletes all entries for that account.
- Restrict Payroll to one group:
  ```cmd
  icacls D:\Finance\Payroll /inheritance:d
  icacls D:\Finance\Payroll /remove "Finance-RW"
  icacls D:\Finance\Payroll /remove "Finance-RO"
  icacls D:\Finance\Payroll /grant "Payroll-RW:(OI)(CI)M"
  ```
- The same job with PowerShell:
  ```powershell
  $acl = Get-Acl D:\Finance\Payroll
  $acl.SetAccessRuleProtection($true, $true)
  $acl.Access | Where-Object { $_.IdentityReference -like '*Finance-R*' } |
      ForEach-Object { [void]$acl.RemoveAccessRule($_) }
  $rule = New-Object System.Security.AccessControl.FileSystemAccessRule(
      'Payroll-RW', 'Modify', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
  $acl.AddAccessRule($rule)
  Set-Acl -Path D:\Finance\Payroll -AclObject $acl
  ```
  `SetAccessRuleProtection($true, $true)` turns inheritance off and keeps copies of the inherited entries.
- Always check the result:
  ```cmd
  icacls D:\Finance\Payroll
  ```

### Common mistakes
- Running `icacls` against a drive root with `/t` by accident.
- Using `/grant` when `/grant:r` was needed, and leaving an old, wider entry in place.
- Forgetting `(OI)(CI)`, so new files in the folder do not get the permission.
- Not saving the original ACL with `/save` first.

### Key terms
- **icacls**: the command-line tool for viewing and editing ACLs.
- **Get-Acl / Set-Acl**: PowerShell cmdlets for reading and writing ACLs.
- **Access rule**: the PowerShell object that represents one ACE.
