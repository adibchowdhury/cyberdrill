---
title: How to set folder permissions in Windows and fix "access denied"
description: A step-by-step guide to giving the right people access to a Windows folder, locking others out, and checking your work, with the Security tab and the icacls command.
date: 2027-01-02
topic: How-to
image: /blog/folder-permissions-groups.webp
imageAlt: Diagram with invented names. Omar and Priya are in a group called Finance-RW and Dan is in Finance-RO. Both groups point to a D:\Finance folder. A separate Payroll-RW group points to D:\Payroll. Sam is in none of the groups.
---

The reliable way to set folder permissions in Windows is to give access to **groups**, not to individual people, and to set it once on the folder at the top. Everything inside inherits it. Microsoft's own guidance says [owners generally grant permissions to security groups rather than to individual users](https://learn.microsoft.com/en-us/windows/security/identity-protection/access-control/access-control), and that a folder's contents inherit its settings. Follow that and most "access denied" tickets turn into a two-minute fix.

This guide walks through a typical request: one team can't open their folder, and someone who shouldn't see the Payroll folder can. You'll see the problem, fix it, and check the result. You can use the Security tab or the `icacls` command. Both are shown.

## What you need first

- A Windows PC or server with an **NTFS** drive. NTFS is the file system that stores [permissions on files and folders](https://learn.microsoft.com/en-us/windows-server/storage/file-server/ntfs-overview).
- An account that can change permissions. In practice that means an administrator, or the **owner** of the folder: Microsoft says [the owner of an object can always change its permissions](https://learn.microsoft.com/en-us/windows/security/identity-protection/access-control/access-control), whatever else is set.
- A practice folder if you are learning. Don't experiment on a live file share.

A word on **share permissions**. Windows has a second, separate set that you set on a folder's Sharing tab. They apply when people connect over the network. This guide is about NTFS permissions, the ones on the Security tab. If someone can reach a folder over the network but still gets "access denied", the answer can be in either place, so [check both](https://learn.microsoft.com/en-us/windows/security/identity-protection/access-control/access-control).

## Step 1: Look before you change anything

Right-click the folder, choose **Properties**, then the **Security** tab. You see a list of names and tick boxes. To see where each entry came from, click **Advanced**.

From a command line the same list is one command:

```
icacls D:\Payroll
```

Here is the output from a practice server. Each line is a name, then what that name may do:

```
D:\Payroll omar:(OI)(CI)(M)
           priya:(OI)(CI)(R)
           NT AUTHORITY\SYSTEM:(I)(OI)(CI)(F)
           BUILTIN\Administrators:(I)(OI)(CI)(F)
           BUILTIN\Users:(I)(OI)(CI)(RX)
```

Read it like this:

| Piece | Meaning |
|---|---|
| `F`, `M`, `RX`, `R`, `W`, `D` | Full, Modify, Read and execute, Read-only, Write-only, Delete, as [Microsoft's icacls reference](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/icacls) lists them |
| `(OI)` | Object inherit: files in the folder get this entry |
| `(CI)` | Container inherit: subfolders get this entry |
| `(I)` | This entry was inherited from the parent folder, not set here |

Two things are wrong already. Omar and Priya are named directly instead of through a group. And `BUILTIN\Users` has `(I)`, so it was inherited from a folder above, which means every ordinary user on this machine can read Payroll. That is the intern who can see what they shouldn't.

## Step 2: Make groups

If a person changes job, you don't want to hunt through every folder removing their name. You want to move them out of one group. So create a group for each kind of access.

On a single PC or server, PowerShell can do this. Microsoft documents both commands: [create a group](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.localaccounts/new-localgroup) and [add a member](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.localaccounts/add-localgroupmember).

```powershell
New-LocalGroup -Name "Payroll-RW" -Description "Can change files in Payroll"
Add-LocalGroupMember -Group "Payroll-RW" -Member "omar"
```

On a company network, the groups usually live in Active Directory instead, but the idea is identical. Name groups for the access they give, such as `Finance-RW` for read and write and `Finance-RO` for read-only, so the name explains itself months later.

## Step 3: Cut off what shouldn't be there

Payroll is inheriting an entry from above, so it has to stop inheriting.

**In the Security tab:** click **Advanced**, then **Disable inheritance**. Windows asks what to do with the inherited entries. Choose to **convert them into explicit permissions**. Nothing changes at that moment, which makes it safe. Now you can delete the entries that shouldn't be there.

`icacls` has a switch for the same job. Spellings of it differ between guides and Microsoft's reference page, so run `icacls /?` on your own machine and use the one it prints. The practice server accepts this form:

```
icacls D:\Payroll /inheritance:d
```

Then remove what doesn't belong, one name per command:

```
icacls D:\Payroll /remove "BUILTIN\Users"
icacls D:\Payroll /remove omar
icacls D:\Payroll /remove priya
```

Be careful here. Keep the `SYSTEM` and `Administrators` entries. Remove them and you can lock out the very people who need to repair the folder.

## Step 4: Grant access to the group

```
icacls D:\Payroll /grant "Payroll-RW:(OI)(CI)M"
```

This gives `Payroll-RW` **Modify** on the folder, and `(OI)(CI)` makes it apply to files and subfolders too. One detail from Microsoft's reference worth knowing: with `/grant`, new permissions are [added to those already set, and `/grant:r` replaces them](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/icacls). If you meant to replace, use `:r`.

Check the result:

```
icacls D:\Payroll
```

The practice screen below shows the whole fix, from the first listing to the last:

![A PowerShell window in a simulated Windows Server. icacls first lists D:\Payroll with omar, priya and an inherited Users entry. The commands then disable inheritance, remove those three entries and grant Payroll-RW Modify. The last listing shows only SYSTEM, Administrators and Payroll-RW.](/blog/payroll-icacls-fix.webp "The same fix in the HackLynx simulator. The accounts are invented.")

## Step 5: Do the same for the shared team folder

For a folder like Finance, where one group edits and another only reads, the commands look like this:

```
icacls D:\Finance /grant "Finance-RW:(OI)(CI)M"
icacls D:\Finance /grant "Finance-RO:(OI)(CI)R"
```

Then remove any entries that name individuals, as in step 3. This is where mistakes hide: an old entry for one person can quietly give them more than their group does.

If you get "access denied" on a *subfolder* afterwards, look for a folder that has its own entries and stopped inheriting. Run `icacls` on it and see.

## Step 6: Check that it works

Don't trust the list. Test the people.

1. In the Security tab, click **Advanced**, then the **Effective Access** tab, choose a user or group, and view their access. It's an estimate built from the permissions on the folder, so treat it as a first check.
2. Then ask a real member of each group to open a file, and ask someone *outside* the groups to try. Only this tells you for certain.
3. Write down what you changed and who you tested. That is what a good ticket note looks like.

## Mistakes that cause most of the trouble

- **Granting access to a person.** It works today and becomes a mystery in a year.
- **Using Deny to shut someone out.** `icacls` [puts explicit denials ahead of grants](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/icacls), so one careless Deny can override a group entry and cause hours of confusion. Prefer simply not granting access.
- **Removing Administrators or SYSTEM.** Keep them.
- **Changing a file at a time.** Set it on the top folder and let it flow down. If you must apply a change to everything already inside, `icacls` has a `/T` switch for that. Test on a copy first.
- **Forgetting a copy of the old state.** `icacls` can [save permissions to a file with `/save` and put them back with `/restore`](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/icacls). Do that before a big change:

```
icacls D:\Payroll /save C:\Temp\payroll-acl.txt /t
```

## Practise it without touching a real server

The scenario in this article is a ticket on HackLynx called "Fix the Department Folder Permissions". It runs in the browser on a simulated Windows Server, with a Finance and a Payroll folder to put right and checks that tell you when each part is done. It needs a free account. You can [find it with the other projects](/projects), and it is a practice environment, not a real server.

When you've done it once, do it again from memory on a lab machine of your own. That is the point where the commands stop being something you read and become something you can do.
