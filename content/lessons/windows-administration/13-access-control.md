# Module 13: Access Control

## Lesson 1: NTFS permissions

Sooner or later every administrator gets the same two calls. One says, "I cannot open the folder I need." The other says, "I can see a folder I should not be able to see." Both are about permissions, which are the rules that decide who may do what to a file or folder. This lesson teaches the permissions Windows uses on its standard file system, NTFS: what each level lets a person do, how they are given to people, and how Allow and Deny interact. By the end you will be able to read the Security tab of a folder, choose the right level for a job, and explain why giving permissions to groups beats giving them to people.

We will follow one example through the module. The finance team at a small company keeps its files in `D:\Finance` on a file server called HQ-FS01. Inside is a subfolder, `D:\Finance\Payroll`, that only a few people should see. Over the years people have been given access one by one, and now some staff get "Access is denied" while an intern can open Payroll. Our job is to work out why and put it right.

### What NTFS permissions are

**NTFS** is the file system Windows uses on its drives. Besides storing data, it stores, with every file and folder, a list of the accounts that may use it and in what way. These are the **NTFS permissions**. They are enforced by Windows itself, so they apply however the person arrives: signed in at the server console, connected through Remote Desktop, or opening the folder across the network from a laptop. That is the main difference from a lock on a door: there is no side entrance.

A permission always has three parts: who it is for (a user or group), what it allows or refuses, and what it applies to. The who is called the **trustee**.

### The standard permission levels

Windows groups the many small things you can do to a file into a few standard levels, which you see on the Security tab:

| Level | What the person can do |
| --- | --- |
| Full control | Everything below, plus change permissions and take ownership |
| Modify | Read, change, create and delete files and folders |
| Read & execute | Open and read files, and run programs |
| List folder contents | See the names of files and folders inside (folders only) |
| Read | Open and read files and see their attributes |
| Write | Create new files and folders and change existing files |

Each level includes the ones below it in the usual sense: Modify includes Read & execute and Write, for example. The most important difference to remember is between **Modify** and **Full control**. A person with Modify can work with the contents all day, but cannot change who else has access. Full control adds the power to change permissions, which is a power most staff should not have, because it lets them hand out access you did not approve.

Behind each standard level are finer **special permissions**, such as *Delete subfolders and files* or *Read attributes*. Use them only when a standard level does not fit; most real jobs are covered by Read, Modify and, rarely, Full control.

### Allow and Deny

A permission entry is either **Allow** or **Deny**. If a user matches both an Allow and a Deny for the same permission, the Deny wins. That makes Deny powerful and dangerous. Suppose you deny Read on Payroll to a group called Interns, and one intern is also a member of a group called Finance-RW that should see it: the intern is locked out, because Deny beats Allow. The usual rule is to avoid Deny, and to control access by simply not granting it. If someone has no Allow entry at all, they have no access. Removing an Allow is nearly always cleaner than adding a Deny.

### Users, groups and why groups win

Permissions can be given to a single person, but you should almost always give them to a **group**. Create a group such as `Finance-RW` (people who can change finance files), put the right people in it, and give the group Modify. When Dana joins the team, you add her to the group. When she moves to another department, you remove her from the group. No folder is touched.

Compare the alternative: Dana has been given entries individually on forty folders. When she leaves the team, someone must find all forty. They will miss one, and a year later she still has access to something she should not. This is exactly how our example got into its mess, and why the project asks you to remove individual user entries.

### NTFS permissions and share permissions

A folder shared over the network, such as `\\HQ-FS01\Finance`, has two layers: **share permissions**, which apply only to people who come in through the network share, and NTFS permissions, which apply always. For a person using the share, the **more restrictive** of the two decides. A common design is to give the share generous permissions (for example Full control to Authenticated Users) and let NTFS carry the detail, because NTFS also protects the folder from people who log on to the server directly. The next lessons are about NTFS, because that is where you will do most of your thinking.

### In practice
- In File Explorer, right-click `D:\Finance`, choose **Properties** and open the **Security** tab. Click a name in the upper box to see its Allow and Deny ticks below. **Edit** changes them, and **Advanced** shows every entry and where it came from.
- From a command prompt, `icacls D:\Finance` prints the same list in short form:

```text
D:\Finance NT AUTHORITY\SYSTEM:(OI)(CI)(F)
           BUILTIN\Administrators:(OI)(CI)(F)
           HQ\jlopez:(OI)(CI)(M)
           HQ\tnguyen:(OI)(CI)(RX)
```

Each line is one entry. The letters in the final brackets are the rights: `F` is Full control, `M` Modify, `RX` Read & execute, `R` Read and `W` Write. The `(OI)(CI)` markers say the entry also flows to files and subfolders, which Lesson 3 explains. In this output two named people, `jlopez` and `tnguyen`, have been given access directly. That is the pattern the project asks you to fix.
- A user says they can read a report but cannot save changes. They have Read where they need Modify. The fix is to add them to the group that holds Modify, not to give them Full control.

### Common mistakes
- Giving **Everyone** or **Users** Full control "to stop the tickets". It stops the tickets by removing the protection.
- Giving permissions to individual people instead of groups.
- Using Deny to hide a folder from one person and locking out a whole group by accident.
- Changing the share permissions and wondering why NTFS still blocks access. For a network user, both layers must allow it.

### Key ideas
- NTFS permissions are stored with each file and folder and apply however the person reaches it.
- The standard levels are Full control, Modify, Read & execute, List folder contents, Read and Write; most staff need only Read or Modify.
- Deny beats Allow, so prefer simply not granting access.
- Give permissions to groups, and manage people by changing their group membership.
- On a network share, the more restrictive of share and NTFS permissions wins.

### Key terms
- **NTFS permissions**: access rules stored with each file and folder on an NTFS volume.
- **Trustee**: the user or group an entry applies to.
- **Special permissions**: the detailed rights that the standard levels are built from.
- **Share permissions**: access rules for a folder shared over the network, applied on top of NTFS.
- **Modify**: the permission level that reads, changes, creates and deletes but cannot change permissions.

## Lesson 2: ACLs and access control entries

The Security tab is a friendly picture of something more precise that Windows stores with every file and folder. When a user opens a file, Windows does not check a simple "allowed" flag. It reads a list of rules, called an access control list, and compares it with who the user is. If you understand that list, you can explain nearly every permission puzzle. This lesson explains what is stored, how Windows reads it, and how to look at it directly with PowerShell and `icacls`. Afterwards you will be able to read an ACL line by line and say who has access and why.

### The security descriptor and the ACL

Every file and folder has a **security descriptor**, a small record of security information. It has an **owner** (the next lesson but one covers this), and two lists. The **DACL**, the discretionary access control list, says who may do what. It is the list people mean when they say "the ACL" or "the permissions". The **SACL**, the system access control list, says which accesses should be recorded in the Security event log when auditing is on. In this module we work with the DACL.

Each line in the list is an **access control entry**, or **ACE**. An ACE contains four things: the trustee, stored as a security identifier; whether the entry is Allow or Deny; the permissions; and how it applies to items inside the folder. A security identifier, or **SID**, is the long internal number such as `S-1-5-21-...` that Windows uses for each account. You see names on screen because Windows translates SIDs for you.

### How Windows decides

When a user signs in, Windows builds an **access token** for them. The token lists the user's own SID and the SIDs of every group they belong to. It travels with everything the user runs. When the user tries to open `D:\Finance\budget.xlsx`, Windows takes the permission requested, such as "read data", and walks down the file's DACL comparing each ACE with the SIDs in the token.

The order matters. The built-in tools keep ACEs in a standard order: explicit Deny entries first, then explicit Allow entries, then inherited Deny entries, then inherited Allow entries. Windows works down the list collecting the rights that Allow entries grant. If it meets a Deny that matches a right being asked for, the request fails immediately. If, by the end, all the requested rights have been granted, access is allowed. If the list ends and some rights were never granted, access is refused. So no matching Allow means no access, which is why a user absent from the list gets "Access is denied" without any Deny being present.

An empty DACL, with no entries at all, therefore gives access to no one. This is different from an object with no DACL at all, which Windows treats as open to everybody. You are very unlikely to create the second, but the first is easy to cause by removing entries carelessly, as Lesson 3 warns.

### Reading an ACL in PowerShell

`Get-Acl` reads the security descriptor of a path:

```powershell
(Get-Acl D:\Finance).Access |
    Format-Table IdentityReference, FileSystemRights, AccessControlType, IsInherited
```

```text
IdentityReference         FileSystemRights AccessControlType IsInherited
-----------------         ---------------- ----------------- -----------
NT AUTHORITY\SYSTEM            FullControl             Allow       False
BUILTIN\Administrators         FullControl             Allow       False
HQ\jlopez                           Modify             Allow       False
HQ\tnguyen                  ReadAndExecute             Allow       False
```

Each row is one ACE. `IdentityReference` is the trustee, `FileSystemRights` the permission, `AccessControlType` is Allow or Deny, and `IsInherited` tells you whether the entry came from a parent folder. That last column is how you know whether you can edit an entry here or must go up a level.

The same list from `icacls D:\Finance` marks inherited entries with `(I)` and Deny entries with `(DENY)`. In both, look for unusual entries first: individual users instead of groups, `Everyone`, and any Deny.

Sometimes an entry shows a number such as `S-1-5-21-3623811015-3361044348-30300820-1013` instead of a name. That means Windows cannot translate the SID, almost always because the account was deleted. The entry grants nothing to anyone real, but it clutters the list and can mislead. Remove it once you are sure the account is gone, and if you are not sure, ask who owned the account before deleting anything.

### Saving an ACL before you change it

The ACL is the only record of who had access. Before a big change, save it:

```cmd
icacls D:\Finance /save C:\Temp\finance-acl.txt /t
```

`/save` writes the ACLs to a text file, and `/t` includes everything below the folder. If your change goes wrong, put it back with:

```cmd
icacls D:\ /restore C:\Temp\finance-acl.txt
```

For `/restore`, you give the folder that contains the saved items, which is why this example restores from `D:\` and not `D:\Finance`. Make this a habit. It costs seconds and turns a frightening change into a reversible one. Keep the saved file with the ticket, so that anyone reviewing the work later can see what the permissions were before you started.

### In practice
- A user says they cannot open a file. Before changing anything, run `Get-Acl` or `icacls` on it. Find whether any entry names the user or one of their groups. If none does, the fix is to add them to the right group. If an entry does, check whether it is a Deny.
- The Payroll folder shows an entry for `HQ\intern01`, inherited from `D:\Finance`. The `(I)` or `IsInherited = True` tells you not to remove it on Payroll, because it will come back. The entry has to be dealt with on the parent, or inheritance has to be broken.
- Before the project's changes, run the `/save` command above and keep the file with the ticket.

### Common mistakes
- Reading only the basic Security tab, which hides special permissions and where each entry came from. Use **Advanced** or `icacls`.
- Deleting entries without saving the ACL first.
- Ignoring unresolved SIDs and unexplained Deny entries.
- Assuming the folder's ACL describes only the folder. It also describes what flows down to its contents, which the next lesson explains.

### Key ideas
- Every file and folder stores a security descriptor with an owner, a DACL (who may do what) and a SACL (what to audit).
- A DACL is a list of ACEs, each naming a trustee by SID, with Allow or Deny, the permissions and how they apply.
- At sign-in Windows builds an access token with the user's SID and group SIDs, and compares it with the ACEs in order.
- No matching Allow means no access, and an empty DACL means nobody has access.
- `Get-Acl` and `icacls` show the list; `icacls /save` and `/restore` keep a copy you can return to.

### Key terms
- **ACL**: the list of permission entries on an object.
- **ACE**: one entry in an ACL, for one trustee.
- **DACL**: the list that decides who may access the object.
- **SACL**: the list that decides which accesses are audited.
- **SID**: the unique internal identifier of a user or group.
- **Access token**: the record built at sign-in that lists a user's SID and group SIDs.

## Lesson 3: Inheritance

If every file and folder had to be given its own permissions by hand, nobody could manage a file server. Windows solves this with **inheritance**: a folder passes its entries down to everything created inside it, so one change at the top reaches thousands of items below. Inheritance explains most of what you see on a file server, including the surprising cases where a permission you did not set is working anyway. This lesson shows how inheritance works, what "applies to" means, how to stop inheriting when you need a restricted folder like Payroll, and how to avoid the classic mistake of locking out administrators. Afterwards you will be able to isolate a sensitive folder safely.

### How inheritance works

By default, a new file or folder takes its permissions from the folder that contains it. If `D:\Finance` gives the group Finance-RW the Modify permission and flows it downward, then the new folder `D:\Finance\Q3` gets that same entry automatically, and so does every file created inside it. The entry on `Q3` is marked **inherited**, and in Advanced security settings the **Inherited from** column names the folder it came from, such as `D:\Finance\`.

Inherited entries cannot be edited on the child. The Allow and Deny boxes are greyed out. To change them you either change the parent, which changes everything below at once, or you break inheritance on the child, which this lesson covers. Entries you set directly on an object are **explicit**.

### The "applies to" setting

Whether an entry flows down is set on the entry itself. When you add a permission in the Advanced dialog, an **Applies to** drop-down chooses its reach:

- *This folder, subfolders and files*: the normal choice for a department folder.
- *This folder only*: affects the folder itself and nothing inside.
- *Subfolders and files only*: skips the folder itself and covers its contents.

In `icacls` the same settings appear as flags. `(OI)` is *object inherit*: files inside get the entry. `(CI)` is *container inherit*: subfolders get it. `(OI)(CI)` together means files and subfolders, which is the usual choice. `(IO)` means *inherit only*, so the entry does not apply to this folder, and `(NP)` means *no propagate*, so the entry reaches one level and stops. If you forget `(OI)(CI)` when granting access to a folder, the entry applies to the folder only, and new files in it will not receive the permission.

Our Payroll folder sits inside `D:\Finance`. By default it inherits everything from Finance, including Finance-RW and Finance-RO, so all of the finance team can see salaries. We want only a group called Payroll-RW to have access. We cannot achieve that by adding an entry on Payroll, because the inherited entries are still there and still grant access. We must stop Payroll from inheriting.

### Breaking inheritance safely

In the GUI, open **Properties**, then **Security**, then **Advanced**, and choose **Disable inheritance**. Windows asks what to do with the entries that were inherited:

- **Convert inherited permissions into explicit permissions on this object** keeps every entry that was there, but they now belong to Payroll and can be edited. Access does not change.
- **Remove all inherited permissions from this object** deletes them all, leaving an empty list, so you must then add what you want.

Converting is the safe choice, because nothing changes at the moment you do it, and then you remove what should not be there. With `icacls` the same choices are `/inheritance:d` (disable, and keep copies) and `/inheritance:r` (disable and remove):

```cmd
icacls D:\Finance\Payroll /inheritance:d
```

After disabling, you can remove the Finance groups from Payroll and grant Payroll-RW, which Lesson 6 does step by step. To undo it and follow the parent again, run `icacls D:\Finance\Payroll /inheritance:e`.

The danger is `/inheritance:r`, or choosing Remove in the dialog, followed by doing nothing. That leaves an empty list, and with an empty DACL nobody has access except by taking ownership. Always keep `SYSTEM` and `Administrators`, which the operating system and backup software need, unless you have a firm reason. If you do remove everything, grant the right group immediately, in the same command sequence.

When several entries match a user, explicit entries are checked before inherited ones, and Deny entries are checked before Allow entries at the same level. So an explicit Allow on a child folder is read before an inherited Deny from the parent. In practice, when access is refused unexpectedly, look for a Deny first, whether explicit or inherited, and then look at where each entry came from.

Each time you break inheritance, you create a folder that no longer follows its parent. When the Finance folder's permissions change next year, Payroll silently does not, and someone has to remember why. Break inheritance only where the access really is different, and note it in the ticket or a document so the next administrator knows. A good habit is to list every folder with broken inheritance in your documentation for the server. A short list such as "Payroll: restricted to Payroll-RW, set up under ticket INC-2013" saves a great deal of confusion later.

### In practice
- Check where an entry comes from: run `icacls D:\Finance\Payroll` and look for `(I)` on each line, or use the **Inherited from** column in Advanced.
- To isolate Payroll, run `icacls D:\Finance\Payroll /inheritance:d`, then remove the Finance groups and add Payroll-RW. Check the result with `icacls` afterwards.
- If Payroll has become a mess, `icacls D:\Finance\Payroll /reset /t` replaces its ACLs, and those below it, with the default inherited ones. Use it only when you really mean to discard the explicit entries, because it also removes the ones you wanted.

### Common mistakes
- Removing inherited entries and locking out `SYSTEM` and `Administrators`, which breaks backups.
- Breaking inheritance and forgetting that the folder no longer follows its parent.
- Trying to edit a greyed-out inherited entry instead of changing the parent.
- Granting on a folder without `(OI)(CI)`, so new files do not get the permission.

### Key ideas
- New items inherit their parent's entries, and inherited entries are changed at the parent.
- The Applies to setting, written `(OI)`, `(CI)`, `(IO)` and `(NP)` in `icacls`, controls how far an entry flows.
- To restrict a subfolder, disable inheritance on it; convert first so nothing changes, then remove what should go.
- Never leave a folder with no entries, and keep `SYSTEM` and `Administrators`.
- Explicit entries are read before inherited ones, and Deny before Allow.

### Key terms
- **Inheritance**: passing ACEs from a parent folder to the items inside it.
- **Explicit permission**: an entry set directly on the object.
- **Inherited permission**: an entry that comes from a parent folder.
- **Applies to**: the setting that decides where an entry takes effect.
- **Disable inheritance**: stop an object following its parent's permissions.

## Lesson 4: Ownership

Sooner or later you will meet a folder that nobody can open: an employee left, their account was deleted, and the permissions on their files only named them. Everyone, including the administrator, gets "Access is denied". Windows has a way out, and it is called ownership. This lesson explains what an owner is, why it is different from having access, and how an administrator takes ownership to regain control of a folder, and how to do it without causing damage. When you finish you will be able to recover an inaccessible folder and explain what you did in a ticket.

### What the owner can do

Every file and folder has an **owner** recorded in its security descriptor. The owner is normally the account that created the item. When a member of the Administrators group creates something, the owner is usually recorded as the Administrators group as a whole.

The owner has one special power: the owner can always change the permissions on the object, even if the ACL grants them nothing at all. This is the safety net for a mistake. If someone removes every entry from a folder, so nobody has access, the owner can still open the permissions and put some back.

### Ownership is not access

It is easy to confuse the two. Becoming the owner does not let you read the files. It lets you edit the ACL. The recovery recipe is therefore always two steps: take ownership, then grant yourself, or better, the right group, the access that is needed. Skipping the second step is a very common reason that "taking ownership didn't work". The reverse also holds: a person who has Full control on a folder but is not its owner can still change its permissions, because Full control includes that right, so the owner's special power matters most when the ACL has locked everyone out.

### Who can take ownership

Normally, only the current owner can hand ownership to someone else, but Windows also has a user right called **Take ownership of files or other objects**, which allows an account to make itself the owner of any object whatever the ACL says. By default, only members of the Administrators group hold it. That is how an administrator rescues an orphaned folder. It also means the right is powerful and should not be given to ordinary users. If you find the right assigned to a group of regular staff in Local Security Policy, treat it as a finding to report, because it lets them take over files that belong to others.

### Recovering an inaccessible folder

Suppose `D:\Finance\Payroll` was created by a payroll clerk whose account has been deleted. The owner shows as an unresolved SID, and the ACL names only that account. Open an **elevated** prompt or PowerShell window (run as administrator), because without elevation these commands fail.

First, take ownership:

```cmd
takeown /f D:\Finance\Payroll /a /r /d y
```

`takeown` is the command-line tool for this. `/f` names the folder, `/a` gives ownership to the Administrators group, `/r` includes everything inside it, and `/d y` answers Yes automatically when it meets a folder the current account cannot list. Be aware of what that Yes does: for such a folder, `takeown` replaces its permissions with an entry that gives only your account Full control, so the old entries on that folder are gone. Without `/a`, `takeown` makes the account you are signed in as the owner. On a shared server the group is usually the better owner, because ownership then does not depend on one person's account.

Second, set the owner properly and give the right group access. `icacls` can set the owner to a specific account:

```cmd
icacls D:\Finance\Payroll /setowner "Administrators" /t
icacls D:\Finance\Payroll /grant "Payroll-RW:(OI)(CI)M" /t
```

The first line makes the Administrators group the owner of the folder and, with `/t`, everything inside. The second gives Payroll-RW the Modify permission, flowing to subfolders and files. In the GUI, the same is **Properties**, **Security**, **Advanced**, **Owner: Change**, then ticking **Replace owner on subcontainers and objects**.

You can see who owns something with PowerShell:

```powershell
(Get-Acl D:\Finance\Payroll).Owner
```

### Reassigning ownership for leavers

When an employee leaves and their account is deleted, files they created may still show them as the owner, as an unresolved SID. The data is not lost, but it is awkward: nobody but an administrator can manage permissions on it. As part of the leaver process, set the owner of their files to Administrators or to a department group, so the data stays manageable. Do the same for their home folders and any department shares they created, and check the result with `Get-Acl` so you know no unresolved owner remains.

### Take care with system folders

Never take ownership of a whole drive or of system folders such as `C:\Windows`. Windows protects its own files by making a special account, TrustedInstaller, their owner and the only one that can change them. If you replace that owner across the system folders, you can break update and repair features that rely on it. Use ownership for data folders like our Payroll example, and stop there. If a system file really does need different permissions, find the vendor's documented procedure first, because it nearly always restores the original owner afterwards.

### Record why you did it

Taking ownership changes the audit trail of who controls the object. In a workplace with audit rules, an unexplained ownership change looks like someone accessing files they should not. Write in the ticket which folder you took, why, who asked, and what access you then granted. Another administrator, or an auditor, will thank you. If auditing is enabled for the folder, the change will also appear in the Security log, and your ticket note is what explains it to whoever reads the log.

### In practice
- A manager asks for the contents of a former employee's folder. You run `(Get-Acl <path>).Owner`, see an unresolved SID, then take ownership, grant the manager's group Read, and note it in the ticket. You do not give the manager Full control.
- The Payroll folder in our example shows only an old clerk's SID. After `takeown` and `icacls /grant "Payroll-RW:(OI)(CI)M" /t`, the right group can work, and the inheritance clean-up from the previous lesson can finish.
- A script fails with "Access is denied" on `takeown`. You forgot to open the prompt as administrator.

### Common mistakes
- Taking ownership of whole drives or Windows folders.
- Forgetting the second step: granting access after taking ownership.
- Taking ownership as the first fix when adding the right group to the ACL would have been enough.
- Not recording the change in the ticket.

### Key ideas
- Every object has an owner, who can always change its permissions.
- Ownership is not access: take ownership first, then grant the permissions that are needed.
- Administrators hold the right to take ownership; ordinary users do not.
- `takeown` and `icacls /setowner` change the owner; run them elevated.
- Reassign leavers' files, leave system folders alone, and record the reason.

### Key terms
- **Owner**: the account that can always edit an object's permissions.
- **Take ownership**: make yourself, or another account, the owner.
- **Take ownership of files or other objects**: the user right that allows it, held by administrators by default.
- **takeown**: the command-line tool that takes ownership.
- **TrustedInstaller**: the account that owns and protects Windows system files.

## Lesson 5: Effective access

You now know that an ACL contains many entries and that a user may belong to many groups. So when someone asks, "Can Priya edit this file?", the answer is not in any single line. It comes from combining every entry that matches Priya, directly or through her groups. That combined result is the user's **effective access**. This lesson explains how the entries are combined, why a user sometimes does not get access that was granted until they sign in again, how share permissions fit in, and how to prove the answer with real tests. By the end you will be able to answer "who can do what here?" with evidence.

### How entries combine

Take the Finance folder. Priya is a member of two groups: `Finance-RO`, which has Read, and `Project-Team`, which has Write on the same folder. Windows adds the Allow permissions of every matching entry together, so Priya gets Read and Write. Groups never cancel each other's Allow permissions. This is why, when you cannot work out where a person's access comes from, you must look at all of their groups, not just the one you expected.

A Deny works differently. A matching Deny removes that permission, however many Allow entries grant it. If `Interns` has a Deny on Write, an intern who also belongs to Finance-RW cannot write. This is why effective access has to be worked out from every entry, not by picking out the most helpful one. Because of this, a Deny is a very blunt tool, and it is the reason experienced administrators grant access to groups and leave out the Deny.

{{visual:effective-access}}

Follow the user in the diagram through each group they belong to, watch the permissions accumulate, and notice what happens when a Deny entry matches.

### The access token and stale membership

Effective access depends on the **access token**, which Windows builds when a user signs in. It holds the group memberships at that moment. If you add Priya to Finance-RW at 10:00 while she has been signed in since 9:00, her token still has the old list, so she still gets "Access is denied". Nothing is wrong with the folder. She needs to **sign out and sign in again**, or restart, so a new token is built. For a service, restart the service.

This single point explains many "I was added to the group but it still doesn't work" calls. It is the first thing to check after fixing a group.

### Share permissions and NTFS together

For someone opening the folder through a network share, there are two sets of rules to combine. Windows works out the access under the share permissions, works it out again under the NTFS permissions, and gives the person the **lower** of the two. Suppose the share gives Everyone Read, but NTFS gives Finance-RW Modify: a user in Finance-RW connecting through the share can only read. The same user sitting at the server console gets Modify, because share permissions do not apply locally. When people say "it works for me at the server but not from my desk", this is a prime suspect.

### Working out why access fails

Follow a fixed order, and the problem usually appears. Guessing wastes time, and changing the folder before you know the cause can make things worse, so check these four things before you touch anything. The order is deliberate: the first two are the cheapest to check and the most likely to be the cause, and the last two catch the less obvious cases that waste an hour if you do not think of them, and each step either finds the cause or rules out one more possibility.

1. Which groups is the user really in? Compare the group list with what you expect. Has the user signed in again since any change?
2. Which ACL entries match the user or those groups? Read the ACL, including inherited entries.
3. Is there a Deny among them, explicit or inherited?
4. If the user comes in over the network, what do the share permissions say?

### The Effective Access tool and its limits

Windows can calculate the answer for you. In File Explorer, open **Properties**, **Security**, **Advanced**, choose the **Effective Access** tab, select a user or group and click **View effective access**. A tick means the permission is granted and a cross means it is not. It is a useful guide, but it only evaluates the ACL and group membership. It does not account for share permissions, for entries that depend on how the user signed in, or for restrictions set by the application. Treat it as a hint, not as proof. It is still a fast way to see which of a person's groups is responsible for a permission, which helps you decide whether to change a group or an entry.

### Proving it with a real test

The strongest evidence is to try. Sign in as a test account in each relevant group, or use `runas`, and open, edit, create and delete a file. Write down what happened. A statement such as "Finance-RO test user: could open and read budget.xlsx, could not save or delete" is evidence that a manager can trust. The project asks you to prove effective access for two users for exactly this reason. Test the failures as well as the successes: confirming that the intern cannot open Payroll is as important as confirming that the payroll clerk can.

### In practice
- To see the groups in the token of the signed-in user, run `whoami /groups`. If the group you added them to is missing, they need to sign in again.
- To list who belongs to a group on this machine: `Get-LocalGroupMember -Group 'Finance-RW'`. For a domain group, use `Get-ADGroupMember` where the Active Directory module is installed.
- After fixing Finance, test two users: a member of Finance-RW (should be able to edit) and a member of Finance-RO (should open but not save). Record the results for the ticket.

### Common mistakes
- Changing the folder when the real problem is that the user has not signed in since being added to a group.
- Forgetting that the user belongs to another group carrying a Deny.
- Ignoring the share permissions when the person is on the network.
- Trusting the Effective Access tab over a real test.

### Key ideas
- Effective access is the combination of every ACE that matches the user or their groups.
- Allow permissions from different groups add together; a matching Deny removes the permission.
- The access token is built at sign-in, so membership changes need a new sign-in.
- Over the network, the lower of share and NTFS permissions applies.
- Check groups, then ACEs, then Deny, then the share, and finish with a real test.

### Key terms
- **Effective access**: the final permissions a user gets after all entries are combined.
- **Access token**: built at sign-in; it lists the user's SID and group SIDs.
- **Least privilege**: giving only the access a person needs.
- **whoami /groups**: the command that lists the groups in the current token.

## Lesson 6: Manage permissions with icacls and Get-Acl

The Security tab is fine for one folder. It does not help when you must change fifty folders, repeat a fix on a second server, or leave a record of exactly what you did. For that, administrators use commands. They make the same change the same way every time and can be saved in a script. This lesson teaches the two tools: `icacls`, the classic command-line tool, and `Get-Acl` with `Set-Acl`, the PowerShell approach. You will apply them to the example from this module and finish by restricting Payroll and giving the finance groups exactly what they need. Afterwards you will be able to make and check a permission change from the command line.

### icacls in detail

`icacls` views and changes ACLs. Its main options are:

| Option | What it does |
| --- | --- |
| `/grant "Group:(OI)(CI)M"` | Adds an Allow entry |
| `/grant:r "Group:(OI)(CI)M"` | Replaces existing entries for that group with this one |
| `/remove "Group"` | Deletes the entries for that account |
| `/inheritance:d`, `:r`, `:e` | Disable and keep, disable and remove, or enable inheritance |
| `/reset` | Replace the ACL with the default inherited one |
| `/save` and `/restore` | Back up and restore ACLs |
| `/setowner` | Change the owner |
| `/t` | Apply to everything below the path |

Two details matter. First, `/grant` adds to what is already there, so if the group already has a wider entry, it keeps it. Use `/grant:r` when you mean "this and nothing else for that group". Second, the rights go in the final brackets: `F` for full control, `M` modify, `RX` read and execute, `R` read, `W` write, and the inheritance flags `(OI)(CI)` come first so the entry reaches files and subfolders. Write names in the form `DOMAIN\Group` or `COMPUTER\Group` when they might be ambiguous.

### Fixing the Finance folder

The project asks for Finance-RW to have Modify, Finance-RO to have Read, individual user entries removed, and Payroll limited to Payroll-RW. Start by saving the current state, then work in a sensible order:

```cmd
icacls D:\Finance /save C:\Temp\finance-acl.txt /t
icacls D:\Finance /grant "Finance-RW:(OI)(CI)M"
icacls D:\Finance /grant "Finance-RO:(OI)(CI)RX"
icacls D:\Finance /remove "jlopez"
icacls D:\Finance /remove "tnguyen"
```

`RX` is Read & execute, which includes reading the contents and is the usual level for read-only access. `/remove` deletes every entry for those individual accounts, which is the clean-up the ticket wants; because those people are now in the groups, their access continues.

Now isolate Payroll. Order matters, because you must grant the new group before you remove the old ones so you never leave the folder open to nobody:

```cmd
icacls D:\Finance\Payroll /inheritance:d
icacls D:\Finance\Payroll /grant "Payroll-RW:(OI)(CI)M"
icacls D:\Finance\Payroll /remove "Finance-RW"
icacls D:\Finance\Payroll /remove "Finance-RO"
icacls D:\Finance\Payroll
```

The first line stops Payroll following Finance and keeps copies of the entries. The second adds the Payroll group. The third removes the two finance groups, which are now explicit entries, and the last line shows the result so you can check it. Make sure `SYSTEM` and `Administrators` are still there.

### The PowerShell way: Get-Acl and Set-Acl

PowerShell treats an ACL as an object. The pattern is always three steps: read it, change it in memory, write it back.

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

Taking it a line at a time: `Get-Acl` reads the ACL into `$acl`. `SetAccessRuleProtection($true, $true)` turns inheritance off (the first `$true`) and keeps copies of the inherited entries (the second). The `Where-Object` pipeline finds the entries for the Finance groups and removes them. `FileSystemAccessRule` builds a new entry: who, which right, how it is inherited, whether it propagates, and Allow or Deny. `AddAccessRule` adds it to the object, and nothing has changed on disk until `Set-Acl` writes it back. That last point is a feature: you can build and examine the change before applying it.

A script also has a second benefit: you can run the same code on HQ-FS02 next week and know the permissions match, which no amount of clicking can promise. Use `icacls` for quick, one-off fixes and for backup and restore. Use PowerShell when the change depends on logic, such as "every folder that has an entry for this old group", where you would otherwise open each folder by hand and risk missing one. Remember that the PowerShell version asks for the full name of each right, such as `Modify` or `ReadAndExecute`, where `icacls` uses short codes such as `M` and `RX`; both name the same permissions.

### Test small, then check

`/t` makes `icacls` work on every item below the path, which can mean thousands of files, and a mistake is repeated thousands of times. Try the change on one folder, check it with `icacls`, then widen it. If something is wrong, you have changed one folder and not the whole tree, and the saved copy from `/save` lets you go back. Never run `/t` against a drive root by accident.

After the change, run `icacls D:\Finance\Payroll` and read every line. Then do what Lesson 5 taught: test with accounts in Finance-RW, Finance-RO and Payroll-RW, and record that Payroll refuses everyone else, including the intern. A permission change is not finished until it has been tested.

### In practice
- A manager asks that a new project folder be writable by one group and readable by another. Create both entries with `icacls /grant`, and check with `icacls`. It takes two commands and leaves a record you can paste into the ticket.
- An old entry for a retired group keeps appearing. Search with PowerShell for folders that carry it, remove the entry from each, and save the ACL first.
- You applied `/grant` for a group that already had Full control from an earlier entry, and the user can still delete files. Run `icacls` again, see the old entry, and replace it with `/grant:r`.

### Common mistakes
- Running `icacls ... /t` against a drive root by accident.
- Using `/grant` when `/grant:r` was needed, leaving an older, wider entry in place.
- Forgetting `(OI)(CI)` so that new files do not get the permission.
- Not saving the original ACL with `/save` before changing it.
- Removing the old group before adding the new one and leaving the folder with no access.

### Key ideas
- `icacls` can view, grant, remove, reset, save, restore and set owners from the command line.
- `/grant` adds, `/grant:r` replaces, and `/remove` deletes all entries for an account.
- Always include `(OI)(CI)` for folders, and test on one folder before using `/t`.
- `Get-Acl` and `Set-Acl` read an ACL object, let you change it in memory, and write it back.
- Save the ACL first, change it in a safe order, check the result and test with real accounts.

### Key terms
- **icacls**: the command-line tool for viewing and editing ACLs.
- **Get-Acl / Set-Acl**: PowerShell cmdlets for reading and writing ACLs.
- **Access rule**: the PowerShell object that represents one ACE.
- **/grant:r**: the `icacls` option that replaces existing entries for the account.
