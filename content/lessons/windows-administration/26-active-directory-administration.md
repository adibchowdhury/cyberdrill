# Module 26: Active Directory Administration

## Lesson 1: ADUC and ADAC

Once a domain exists, most of an administrator's day is spent changing what is in it: creating accounts for new staff, resetting passwords, moving computers and closing the accounts of people who leave. Microsoft provides two graphical consoles for this work, and PowerShell does the same jobs from the command line. This lesson explains what the directory holds, what each tool is good at, where the tools should run, and how to find your way around them. Throughout the module you will serve a fictional company, Harborline, whose domain is `harborline.local`. By the end of this lesson you will know which tool to open for a given request and why you should not use a domain controller as your desk.

### What you are actually editing

Active Directory is a database kept on servers called **domain controllers** (DCs). Every user, group, computer and printer in the domain is an **object** in that database, and each object has **attributes**: a user has a name, a department, a password hash, a list of groups and dozens more. When you create a user in a console, you are adding an object to that database and filling in its attributes. Objects live in **containers**, and the containers you create yourself are called organizational units, the subject of lesson 2.

A domain normally has more than one domain controller, each holding a copy of the database. You make a change on one of them, and the others learn about it through **replication**. Inside one site, replication is quick, usually seconds, but it is not instant. If you create a user on one DC and look for that user straight away on another, you may not find it yet. That does not mean the change failed. Give it a short time, or point your tool at the same DC you used.

### Active Directory Users and Computers

**Active Directory Users and Computers (ADUC)** is the classic console, and the one most administrators learn first. You open it by running `dsa.msc`. It shows the domain as a tree. Under the domain you see containers and OUs, and selecting one lists the users, groups and computers inside. Right-click an object to reset a password, disable an account, move it or open its properties. Properties windows have tabs for the common attributes such as the General, Address, Account and Member Of tabs.

ADUC hides some things by default. If you cannot find a tab or a container that a guide mentions, open the **View** menu and tick **Advanced Features**. That adds the **Attribute Editor** tab, which shows every attribute of an object, and the **Security** tab, which shows who has permissions on it. It also reveals system containers such as `LostAndFound`. Turn it on when you need it, and be careful what you edit there, because the Attribute Editor lets you change attributes that the normal tabs protect you from.

### Active Directory Administrative Center

The **Active Directory Administrative Center (ADAC)** is the newer console, opened with `dsac.exe`. Its layout is built around tasks rather than a tree. A **Global Search** pane finds an object by name anywhere in the domain, and you can save a query, such as "all disabled accounts", and run it again whenever you like. ADAC is also where some features are managed that ADUC cannot reach: the **Recycle Bin** that restores deleted objects (lesson 7), and **fine-grained password policies**, which give different password rules to different groups.

ADAC is built on PowerShell. Every action you take in it runs a PowerShell command, and the **Windows PowerShell History** pane at the bottom of the window shows that command. That makes ADAC a learning tool: do a task once by clicking, read the command it ran, and copy it into a script. Lesson 6 is about turning such commands into bulk changes.

### Choosing the tool

Neither console is better in every case, so choose by the task. For one-off edits, such as resetting a password or moving a user, ADUC is familiar and fast. For finding an object when you do not know where it lives, ADAC's search is easier, and for the Recycle Bin and fine-grained policies you must use ADAC or PowerShell. For anything that you will do more than a few times, or on many objects, use PowerShell, because a command can be reviewed, repeated and logged, and a series of clicks cannot.

### Where to run the tools

Both consoles are part of the **Remote Server Administration Tools (RSAT)**. RSAT lets you manage a domain from a Windows 11 workstation or a member server without signing in to a domain controller. Doing it that way is better practice. A domain controller is one of the most sensitive machines in the company, so as few people as possible should sign in to it, and no one should browse the web or open email there. Install the tools on an administrative workstation instead, and sign in with an account that has only the rights the work needs.

The tools talk to a domain controller over the network, which they locate automatically. You can see which one you are connected to in the console's title or by right-clicking the domain and choosing **Change Domain Controller**. Knowing this helps when a change seems to be missing: you may be looking at a different DC from the one you edited.

### In practice

- On Windows Server, install the consoles and PowerShell module, and confirm the Active Directory module is available:

```powershell
Install-WindowsFeature RSAT-AD-AdminCenter, RSAT-ADDS-Tools
Get-Module -ListAvailable ActiveDirectory
```

- On Windows 11, RSAT is added as an optional Windows feature. List the capabilities and add the Active Directory tools:

```powershell
Get-WindowsCapability -Online -Name "Rsat.ActiveDirectory*"
Add-WindowsCapability -Online -Name "Rsat.ActiveDirectory.DS-LDS.Tools~~~~0.0.1.0"
```

- In ADAC, use the **Global Search** pane to find an object by name across the domain. In ADUC, right-click the domain and choose **Find**.
- After you create an object in ADAC, read the **Windows PowerShell History** pane. Copy the command as a starting point for a script.

### Common mistakes

- Looking for an attribute in ADUC without turning on Advanced Features.
- Installing the management tools on a domain controller and administering everything from there. Use a workstation or a management server.
- Expecting a change to show up instantly on every DC, then assuming it failed.
- Editing attributes in the Attribute Editor when a normal tab would do the job safely.

### Key ideas

- Active Directory is a database of objects and their attributes, held on domain controllers that copy changes to each other.
- ADUC (`dsa.msc`) is the classic tree-style console. ADAC (`dsac.exe`) adds global search, saved queries, the Recycle Bin and fine-grained password policies.
- ADAC shows the PowerShell command behind each action, which is a quick way to learn scripting.
- Run the tools from an administrative workstation with RSAT, not from a domain controller.
- Changes replicate between DCs, so another DC may take a short while to show them.

### Key terms

- **ADUC**: Active Directory Users and Computers, opened with `dsa.msc`.
- **ADAC**: Active Directory Administrative Center, opened with `dsac.exe`.
- **RSAT**: Remote Server Administration Tools, which let you manage servers from another machine.
- **Advanced Features**: the ADUC view option that shows hidden containers and tabs.
- **Replication**: the copying of changes between domain controllers.

## Lesson 2: Design an OU structure

Imagine Harborline has grown to 120 people and every account sits in one long list. The help desk needs to reset passwords for staff but must never touch the accounts of IT administrators. A security rule has to apply to laptops but not to servers. With one flat list you cannot say either of those things cleanly. **Organizational units (OUs)** exist to solve this. An OU is a container inside a domain that holds users, groups, computers and other OUs. In this lesson you will learn what OUs are for, what they are not for, how to plan a structure that survives company changes, and how to create one.

### Why OUs exist

An OU does two jobs. The first is organising: it keeps related objects together so you can find them. The second is more important: an OU is a place to attach decisions. You can **link a Group Policy Object (GPO)**, a bundle of settings, to an OU, and every user or computer inside it receives those settings. You can also **delegate** an OU, which means giving a group of people limited administrative rights over just that container, as lesson 5 shows. Both jobs follow the OU's position in the tree. Settings and permissions applied to a parent OU flow down to the OUs and objects inside it. This is called **inheritance**.

That is the key to a good design. You do not build OUs to mirror the company's organisation chart, because the chart changes whenever a department is renamed or a manager moves. You build OUs around how you **administer** things: which objects share the same policy, and which objects are managed by the same people.

### What an OU is not

An OU is not a group, and the difference confuses many beginners. A **security group** (lesson 4) is a list of members that you put on a permission list, so that everyone in the group gets access to a folder or printer. An OU does nothing like that. Placing a user in the Finance OU does not give them access to the Finance share. Use groups to control access, and use OUs to control management and policy. A user can be in many groups but sits in exactly one OU.

Notice too that the built-in `Users` and `Computers` containers look like OUs and are not. They are plain containers. You cannot link a GPO to them and you cannot delegate them cleanly, so new accounts that land in them are awkward to manage. Create your own OUs and put objects there. New objects still land in those default containers when someone creates them without choosing a location, for example when a computer joins the domain. The tools `redircmp` and `redirusr` change the default location for new computers and users, so that they arrive in an OU you manage and a policy applies to them from the first day.

### A structure that works

For a small or medium company, a simple tree is best. Create one top-level OU for the company, and beneath it, separate OUs for each kind of object and each way you manage it. For Harborline:

| OU | What goes in it | Why separate |
| --- | --- | --- |
| `OU=Staff` | Ordinary user accounts | The help desk is delegated here, and user policies link here |
| `OU=Computers` | Workstations and laptops | Computer policies such as update settings link here |
| `OU=Servers` | Member servers | Servers get stricter policies than workstations |
| `OU=Groups` | Security groups | Keeps groups out of the way of accounts |
| `OU=Disabled` | Accounts of people who have left | One place to find and later delete them |

All five sit beneath `OU=Harborline`, which is under the domain root. This is deliberately shallow. A few levels are enough, and deep trees are hard to understand and slow to troubleshoot when a policy does not apply, because you have to check every level above the object.

If the company later needs a department-level difference, such as extra restrictions for Finance, add a child OU under `Staff`, and not before there is a reason.

### Reading a distinguished name

Every object has a **distinguished name (DN)**, its full path in the directory. You must be able to read one, because PowerShell commands take them. Read it from left to right, from the object up to the root: `OU=Staff,OU=Harborline,DC=harborline,DC=local` is the Staff OU, inside the Harborline OU, in the domain `harborline.local`. `OU` stands for organisational unit and `DC` for domain component, one for each part of the domain name. A user's DN begins with `CN=`, meaning common name, as in `CN=Ana Ali,OU=Staff,OU=Harborline,DC=harborline,DC=local`.

### Protection from accidental deletion

Deleting an OU deletes everything inside it. To stop that happening by mistake, each OU has a setting called **Protect object from accidental deletion**. It is on by default when you create an OU in ADUC or with `New-ADOrganizationalUnit`, and while it is on, Windows refuses to delete the OU. If you really do need to delete or move one, clear the protection first, do the job, and check that the OUs you keep are still protected. The protection is a safety catch, not a security control: anyone with enough rights can clear it, so it prevents accidents rather than attacks.

### In practice

- Create the company OU and its children. The `-Path` is the distinguished name of the parent:

```powershell
New-ADOrganizationalUnit -Name "Harborline" -Path "DC=harborline,DC=local"
New-ADOrganizationalUnit -Name "Staff" -Path "OU=Harborline,DC=harborline,DC=local"
New-ADOrganizationalUnit -Name "Disabled" -Path "OU=Harborline,DC=harborline,DC=local"
```

- List the OUs to check your work:

```powershell
Get-ADOrganizationalUnit -Filter * | Select-Object Name, DistinguishedName
```

- To move or delete a protected OU, clear the protection first:

```powershell
Set-ADOrganizationalUnit -Identity "OU=Old,OU=Harborline,DC=harborline,DC=local" -ProtectedFromAccidentalDeletion $false
```

- Move an object into an OU in ADUC by dragging it, or with `Move-ADObject` as lesson 3 shows.

### Common mistakes

- Copying the company organisation chart into OUs, then reorganising the company and having to rebuild the tree.
- Leaving everything in the default `Users` and `Computers` containers.
- Using OUs where a group is needed, or the other way around.
- Turning off accidental-deletion protection and forgetting to turn it back on.

### Key ideas

- An OU is a container for organising objects and for attaching Group Policy and delegation. It is not a security group and gives no access.
- Settings and permissions on a parent OU are inherited by the OUs and objects inside it.
- Design OUs around how you administer objects, not around the organisation chart, and keep the tree shallow.
- The default `Users` and `Computers` containers are not OUs, so create your own.
- Protection from accidental deletion is on by default, and you clear it deliberately when you must delete or move an OU.

### Key terms

- **OU**: a container for organising and delegating AD objects.
- **Distinguished name (DN)**: the full path of an object, such as `CN=Ana Ali,OU=Staff,DC=harborline,DC=local`.
- **Container**: a built-in folder such as `Users` that is not an OU and cannot have a policy linked.
- **Inheritance**: the passing of settings and permissions from an OU down to what it contains.
- **Accidental-deletion protection**: a setting that blocks deleting an object until you clear it.

## Lesson 3: Manage users

A **user account** is how a person is known to the domain. It holds their sign-in name, their password, their department and the groups they belong to, and it is what every permission is eventually tied to. Administering users means creating an account for each new member of staff, changing it when their role changes and closing it when they leave. Each of those has a routine, and following the routine the same way every time is what keeps a directory clean and secure. In this lesson you will follow Harborline's day: three people start, Ana Ali in Finance, Ben Garcia in Marketing and Cai Wu in Shipping, and Tom Brooks from Shipping left yesterday.

### What a user account holds

Each account has two sign-in names. The **sAMAccountName** is the short, older style of name, such as `aali`, used when people type `HARBORLINE\aali`. The **userPrincipalName**, or UPN, looks like an email address, such as `aali@harborline.local`, and is what modern sign-in prompts expect. The two do not have to match, but a naming standard that makes them predictable, for example first initial plus surname, means the help desk can guess a colleague's name and nobody is surprised by duplicates. Pick a standard once and apply it to everyone.

Behind the name sits a unique **security identifier (SID)**, a long number such as `S-1-5-21-…`. Permissions on files and shares are tied to the SID, not the name. That has an important consequence: if you delete an account and create a new one with the same name, the new account has a different SID and none of the old permissions. This is why you disable accounts rather than delete them when people leave.

### Creating an account the right way

Create each new user in the OU where they will be managed, which for Harborline is `OU=Staff,OU=Harborline`. Never leave accounts in the default `Users` container. Fill in the attributes that others rely on: display name, department, job title and manager. The help desk and the company address book use these every day, and a blank department field makes later bulk changes impossible, as lesson 6 shows.

Give the account a **temporary password** and set it to **change password at next sign-in**, so only the person knows their real password. Never give everyone the same starting password: that is a secret known to every new hire, past and present. Your password policy, covered in the Group Policy modules, decides how long and complex the real one must be.

Finally, add the user to the groups that give them access, which lesson 4 covers. Access should come from groups matched to the job, not from copying another person's memberships, because a previous holder of the role may have accumulated access the new person should not have.

### Disabling, locking and deleting are different

Three words get mixed up in tickets, and each leads to a different action. A **disabled** account cannot sign in, but it still exists, with its SID, its group memberships and its attributes. A **locked-out** account is blocked temporarily because someone entered the wrong password too many times. The block clears by itself after a period, or an administrator can unlock it. A **deleted** account is gone, and with it the SID.

The practical rules follow. If a user says they cannot sign in and you know they typed the wrong password, check whether the account is locked out, and unlock it. Resetting the password is not required and may annoy the user. If someone leaves, disable the account, never delete it at once. Keeping it disabled for a retention period lets you recover their files, forward their mail and re-enable the account if the departure is reversed.

### The leaver routine

Tom Brooks left yesterday. The routine for a leaver has four steps. First, disable the account so nobody can sign in as him. Second, remove it from every group, so that if the account is re-enabled by mistake it does not still carry old access. Third, move it to the Disabled OU, so that finished accounts sit together and out of the way of active staff. Fourth, note the date and the ticket number, for example in the account's description. After your retention period, say 90 days, the account can be deleted. Lesson 7 covers the clean-up and how to recover from a mistaken deletion.

### Finding accounts that need attention

`Search-ADAccount` finds accounts by state: locked out, expired, disabled or inactive. Inactive accounts, meaning those with no sign-in for a long time, deserve a regular review, because an account nobody uses is an account nobody would notice being misused. The same cmdlet has switches for `-LockedOut`, `-AccountDisabled` and `-AccountExpired`, so one command answers most questions about the state of accounts. Accounts for contractors and temporary staff can also be given an **expiry date**, set in the account's properties or with `Set-ADAccountExpiration`, after which they stop working without anyone remembering to disable them. Expiry is a good habit for anyone who is only meant to be there for a fixed period.

### In practice

- Create Ana Ali's account in the Staff OU. `Read-Host -AsSecureString` asks for the password without showing it on screen, so it never appears in your script:

```powershell
New-ADUser -Name "Ana Ali" -GivenName "Ana" -Surname "Ali" `
  -SamAccountName "aali" -UserPrincipalName "aali@harborline.local" `
  -Department "Finance" -Path "OU=Staff,OU=Harborline,DC=harborline,DC=local" `
  -AccountPassword (Read-Host -AsSecureString "Temporary password") `
  -ChangePasswordAtLogon $true -Enabled $true
```

  The backtick at the end of a line tells PowerShell the command continues on the next line.

- Find, inspect and change users:

```powershell
Get-ADUser aali -Properties Department, Enabled, LastLogonDate
Set-ADUser aali -Title "Accountant"
Set-ADAccountPassword aali -Reset
Unlock-ADAccount aali
```

  `Get-ADUser` returns only some attributes by default, so name the others with `-Properties`.

- Process Tom's departure, disabling the account and moving it:

```powershell
Disable-ADAccount tbrooks
Move-ADObject (Get-ADUser tbrooks).DistinguishedName -TargetPath "OU=Disabled,OU=Harborline,DC=harborline,DC=local"
```

- Find accounts that have not signed in for 90 days:

```powershell
Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly
```

### Common mistakes

- Deleting a leaver's account at once. Disable first, then delete after the retention period.
- Putting the password in a script in plain text.
- Resetting a password when the real problem was a locked-out account.
- Creating accounts by copying an old user's groups without checking whether they still fit the new role.

### Key ideas

- Each user has a sAMAccountName and a UPN, and a unique SID that permissions are tied to.
- Create accounts in the right OU, with a temporary password and a forced change at first sign-in.
- Disabled, locked out and deleted are different states. Disable leavers, unlock locked accounts and delete only after a retention period.
- The leaver routine is disable, remove from groups, move to the Disabled OU, and note the date.

### Key terms

- **sAMAccountName**: the short, pre-Windows-2000 sign-in name.
- **UPN**: userPrincipalName, the `user@domain` sign-in name.
- **SID**: the unique security identifier of an account.
- **Disabled account**: one that cannot sign in but still exists.
- **Lockout**: a temporary block after repeated wrong passwords.

## Lesson 4: Manage groups

Imagine giving the Finance team access to their shared folder by adding each person's name to the folder's permissions. Next month a Finance colleague leaves and another joins, and every folder, printer and application that mentioned the old name has to be found and edited. **Groups** solve this. You put people in a group, give the group permission once, and from then on adding or removing a member changes their access everywhere the group is used. Good group management is the main way to keep permissions understandable. This lesson explains the types and scopes of groups, the pattern most companies use, and the daily work of managing membership.

### Security and distribution groups

Every group has a **type**. A **security group** can be placed on permission lists, so it can be used for access to files, printers and applications. A **distribution group** is only an email list. It cannot be given permissions at all. If someone tells you "I added the group to the share but the members cannot get in", check that it is a security group. For access control you want security groups nearly every time. A security group can also be used as an email list when the mail system supports it, so there is rarely a reason to make a distribution group for something that people might later need to give permissions to. You can convert a group from one type to the other later, but it is easier to choose correctly when you create it.

### Scope: where a group can be used

Every group also has a **scope**, which decides who can be a member and where the group can be used.

| Scope | Who can be members | Where it can be used |
| --- | --- | --- |
| Domain local | Accounts, global groups and universal groups from any domain in the forest (or a trusted domain), and domain local groups from its own domain | Only on resources in its own domain |
| Global | Accounts and global groups from its own domain | In any domain in the forest, and in trusting domains |
| Universal | Accounts, global groups and universal groups from any domain in the forest (not domain local groups) | In any domain in the forest |

A **forest** is the whole collection of domains that share one directory, and Harborline has just one domain, so you can treat scope as a tidy-up rule. The reason it matters is that in larger companies it decides what can go where. Global groups are the natural container for people, because a department's staff are all in one domain. Domain local groups are the natural container for permissions, because a share lives in one domain. Universal groups are for the rare case that a group must span domains, and they are used sparingly because their membership is held in the global catalogue, replicated to every domain.

### The AGDLP pattern

The classic approach joins the two. Put **A**ccounts in **G**lobal groups by role, such as `GG-Finance`. Put those global groups into **D**omain **L**ocal groups that describe a permission on a resource, such as `DL-Finance-Share-RW`, meaning read and write on the finance share. Then give the domain local group the **P**ermission on the share. Reading it as a sentence: accounts go in global groups, global groups go in domain local groups, and domain local groups get permissions.

The benefit shows when something changes. A new Finance hire goes into `GG-Finance`, and the access they need arrives through every domain local group that includes it. If the Finance share must be read-only for a new intern group, you change one domain local group. You never edit the share's permissions again. In a single-domain network a simpler form of the same idea works: groups by role, and groups by resource permission.

### Nesting and its dangers

A group can contain other groups, which is **nesting**. It lets one change reach many people. It also lets one mistake reach many people: if you add `GG-Interns` to a group that has write access to the payroll folder, every intern can write to payroll. Keep nesting shallow, write down what each group is for and avoid circular designs where it is hard to say who ends up with access. To find out what someone really has, ask the directory instead of working it out by hand: `Get-ADPrincipalGroupMembership` lists a user's groups, and `Get-ADGroupMember -Recursive` lists everyone who ends up in a group through nesting.

### When changes take effect

A user's group memberships are copied into their **access token** at sign-in. That token is what Windows checks when they open a file. Add someone to a group and their existing token does not know yet. They must sign out and sign in again, or restart, before the new access works. This is the usual answer to "I added them but it still says access denied". The reverse is true too: removing a user from a group does not end the sessions they already have open until they sign in again.

### Names that explain themselves

Because access is so group-driven, group names must say what they do. A common convention is a prefix for the kind of group followed by what it holds or grants, such as `GG-Finance` for a global department group and `DL-Finance-Share-RW` for read-write on a share. When you look at a permission list months later, the name should tell you the answer without opening the group. Put a short note in the group's description saying who owns it and what it is for. When a group has no owner, nobody dares to remove it, and the directory slowly fills with groups whose purpose no one remembers.

### Leavers and powerful groups

When someone leaves, remove them from all their groups as part of the leaver routine. A disabled account that is re-enabled by mistake would otherwise get back all its old access. Treat membership of powerful groups, such as `Domain Admins`, with extra care. They give unrestricted control over the domain, so membership should be rare, deliberate and reviewed. Adding someone for a quick fix and forgetting them is one of the most common ways excess privilege builds up. A useful habit is to review the membership of the privileged groups every few months, and to ask of every name in them whether the person still needs that power.

### In practice

- Create a group, add and remove a member, and list members. The `-Confirm:$false` stops PowerShell asking before the change:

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

- Remove a leaver from every group except their primary group, which is `Domain Users` and is not listed in `MemberOf`:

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

### Key ideas

- Security groups carry permissions and distribution groups are only for email.
- Scope (domain local, global, universal) decides who can be a member and where the group can be used.
- AGDLP puts accounts in global groups, those in domain local groups, and gives the domain local groups the permissions.
- Group membership is read at sign-in, so a user signs out and in again to see a change.
- Remove leavers from groups, and keep membership of powerful groups rare and reviewed.

### Key terms

- **Security group**: a group that can receive permissions.
- **Distribution group**: a group used only for email.
- **Scope**: where a group can be used and who it can contain (domain local, global, universal).
- **Nesting**: putting one group inside another.
- **AGDLP**: Accounts, Global, Domain Local, Permissions.

## Lesson 5: Delegate control

Harborline's help desk resets forgotten passwords all day. If you make every help desk technician a domain administrator, one of them can also delete accounts, change Group Policy or add themselves to any group. If you do every reset yourself, you spend your day on passwords. **Delegation** is the middle way: you give a person or group a narrow set of rights over one part of the directory, such as resetting passwords for the staff OU, without making them an administrator. It follows the principle of **least privilege**: give only what the job needs. This lesson shows how delegation works, how to do it safely and how to check that it did what you meant.

### How permissions on directory objects work

Every object in Active Directory, OUs included, has an **access control list (ACL)**: a list of entries saying who may do what to it. Each entry names a person or group and a right, such as "reset password" or "read all properties" or "create user objects". Delegation is simply adding entries to the ACL of an OU for a group. Because child objects **inherit** their parent's ACL, an entry on `OU=Staff` applies to every user in that OU and to any OU beneath it.

This is why the OU design from lesson 2 matters so much. You can only delegate what you can point at. If the Harborline help desk should reset passwords for staff but not for IT administrators, staff and administrators must be in different OUs. Put them together and any right you give covers both. Following the same logic, a delegation placed at the domain root covers everything, which is usually far more than the job needs.

The following diagram shows the whole path of one delegated reset. Follow it from the help desk member to the permission that allows the change on the Staff OU, and notice what the same member cannot do outside that OU.

{{visual:ad-delegated-reset}}

### The Delegation of Control Wizard

You do not need to build ACL entries by hand. The **Delegation of Control Wizard** in ADUC does it from a list. Right-click the OU, choose **Delegate Control**, and the wizard asks for the group to delegate to and which tasks. Common tasks include **Reset user passwords and force password change at next logon**, **Create, delete and manage user accounts**, **Modify the membership of a group** and **Read all user information**. Behind each is a group of specific rights that the wizard writes into the ACL for you.

Always delegate to a **group**, never to an individual. If the help desk delegation names `GG-HelpDesk`, a new technician joining the team is added to that group and has the rights at once, and when they leave, removing them from the group removes the rights. If you delegate to a person, someone must remember to find and edit the ACL when the person moves on, and sooner or later nobody does.

### Choosing the narrowest task

The temptation is to tick **Full Control**, because it always works. Resist it. Full Control on an OU lets the group delete users, change their group memberships and rewrite permissions, which is a long way beyond a password reset. If the ticket says "help desk can reset passwords", choose the one task that does that. If a task you need is not in the list, the wizard has a **custom task** option, which lets you choose exact rights on exact object types, and it is worth learning when you meet that case.

### Limits and surprises

Delegation cannot give the help desk power over protected accounts. Windows deliberately resets the permissions on members of the most privileged groups, such as `Domain Admins`. A background process called SDProp, which runs every 60 minutes by default, copies a fixed set of permissions from an object named AdminSDHolder onto them, so a delegated right on an OU will not let anyone reset a domain administrator's password. That is a safety feature. It also reminds you not to make help desk staff members of built-in privileged groups such as `Domain Admins` or `Account Operators` just to get a job done. Those groups hold far more rights than a password reset requires.

Delegations are inherited by child OUs unless inheritance is blocked on the child. Review who has delegated rights from time to time, because old delegations are a common way for excess access to build up quietly.

### Testing the result

A delegation is not finished until you have tested it as the delegated person. Sign in as a help desk member, reset a password in the Staff OU, which should work, and then try the same on an account outside that OU, which should be denied. A test as yourself proves nothing, because you are an administrator and succeed regardless. The test should also include a check that the help desk member can see only what they need. If they can also change group memberships or delete accounts in the OU, the wizard granted more than you intended, and you must find the entries and remove them before the delegation is used for real.

### In practice

- Run the wizard: in ADUC right-click `OU=Staff`, choose **Delegate Control**, add `GG-HelpDesk`, select **Reset user passwords and force password change at next logon**, and finish.
- Inspect the result from PowerShell. The `AD:` drive exposes ACLs, so this lists the entries that mention the group:

```powershell
(Get-Acl "AD:OU=Staff,OU=Harborline,DC=harborline,DC=local").Access |
  Where-Object IdentityReference -like "*GG-HelpDesk" |
  Select-Object IdentityReference, ActiveDirectoryRights, ObjectType
```

  Read the output and look for your group and the rights the wizard granted.

- The command-line tool `dsacls` can also show and grant OU permissions. Use the wizard until you are comfortable with the rights involved.
- Test as a help desk member: sign in as that person, reset the password of a user in the Staff OU, then try one outside it. The second attempt should be denied.

### Common mistakes

- Delegating to a single user instead of a group.
- Granting **Full Control** because it is easier than finding the right task.
- Delegating at the domain root when one OU was enough.
- Never testing the delegation as the delegated user.

### Key ideas

- Delegation adds entries to an OU's access control list so a group can do one limited job there.
- Rights flow down the OU tree by inheritance, so OU design decides what you can delegate cleanly.
- Delegate to groups, choose the narrowest task, and avoid Full Control and built-in privileged groups.
- Protected accounts, such as domain administrators, are not covered by delegation on an OU.
- Test the delegation as the delegated user, both inside and outside the OU.

### Key terms

- **Delegation**: giving a limited set of directory rights to a group.
- **ACL**: the access control list on an object, defining who may do what.
- **Least privilege**: giving only the rights a task needs.
- **Inheritance**: the passing of permissions from an OU to the objects and OUs under it.

## Lesson 6: Bulk changes with PowerShell

Clicking through one account at a time is fine for one new hire. For twenty hires, a department move or a quarterly clean-up, it is slow and error-prone: by the tenth account you are tired, and the eleventh gets the wrong department. PowerShell's Active Directory module lets you create, change and report on many objects with a few lines, and the same lines do the same thing every time. This lesson teaches the pattern that nearly every bulk job follows: read a list, select the objects, preview, act and record. The running example is Harborline's three new hires, whose details arrive in a spreadsheet.

### The shape of a bulk job

Every bulk change has the same four parts. First, a **source of truth**: the list of people or objects the change applies to, often a spreadsheet saved as a CSV file, or a query against the directory itself. Second, a **selection**, so the command touches only the right objects. Third, an **action**, such as creating, modifying, disabling or moving. Fourth, a **record** of what happened. Skipping the record is the usual regret: if something goes wrong, there is nothing to undo from.

PowerShell connects these parts with the **pipeline**, written `|`. A pipeline passes the objects one command produces into the next command. `Get-ADUser … | Set-ADUser …` means "find these users, then change each of them". Because the objects are passed whole, not as text, the second command knows exactly which account each one is.

### Reading a list with Import-Csv

A CSV file is plain text with one row per record and the first row naming the columns. `Import-Csv` reads it and produces one object for each row, with a property for each column. Then `ForEach-Object` runs a block of commands once per object, and inside the block the variable `$_` stands for the current row, so `$_.Sam` is the Sam column of that row. A line such as `Ana,Ali,aali,Finance` becomes an object whose First is Ana, Last is Ali, Sam is aali and Dept is Finance.

### Selecting objects with Get-ADUser

To change users who already exist, you select them first. `Get-ADUser -Filter` takes a condition, for example `-Filter 'Department -eq "Shipping"'`. The filter is sent to the domain controller, which returns only the matches. That is much faster than fetching every user and filtering afterwards in PowerShell. Add `-SearchBase` to start the search in one OU instead of the whole domain.

Be careful that a filter does not match more than you meant. `-Filter *` selects every user in the search base, which is rarely what you want for a change. Remember also that `Get-ADUser` returns only a basic set of properties. If your selection or your report uses another, such as Department or LastLogonDate, name it with `-Properties`.

### Preview before you act

Commands that change things, such as `Set-ADUser`, `Disable-ADAccount` and `Move-ADObject`, accept `-WhatIf`. It makes the command print what it would do and do nothing. Run every bulk change with `-WhatIf` first and read the list: is it the right number of objects, and the right ones? Then run it again without `-WhatIf`. The related `-Confirm` switch asks before each change, which is handy for a small, risky job. Test a new script on one row, or in a test OU, before you point it at the real directory. Also read the errors. If one row fails, for example because the username already exists, PowerShell reports the error and carries on with the next row, so a screen of green output can hide a red line in the middle. Check the count of accounts you expected against the count you got.

### Keeping a record

Export what you selected or changed with `Export-Csv`. A file named with the date, listing the accounts affected, is your audit trail and your undo list. For a bulk change, export the objects before the change with the values that you are about to overwrite, such as the old department or office, because the cmdlet itself keeps no history of what the value used to be. When a manager asks "which accounts did you disable in that clean-up?", the answer is a file, not a memory.

### Handling passwords

Never put passwords in the CSV file or the script. A CSV is easy to copy and email, and a password in it is exposed to everyone who sees it. The scripts below prompt for a temporary password with `Read-Host -AsSecureString`, which hides what is typed. Organisations with many hires usually generate temporary passwords in an approved tool and hand them over through a separate, controlled channel. Because the script asks for a password at each row, it is worth checking that the password meets your policy before you start. A password that is rejected makes the create command fail for that row, and the person is left without an account.

### In practice

- A file `newhires.csv` with the columns `First,Last,Sam,Dept`:

```text
First,Last,Sam,Dept
Ana,Ali,aali,Finance
Ben,Garcia,bgarcia,Marketing
Cai,Wu,cwu,Shipping
```

- Create all three and add each to their department group, `GG-Finance`, `GG-Marketing` and `GG-Shipping`. The script asks for a temporary password for each person:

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

- Preview a bulk change before running it. This lists what would be set on every Shipping user in the Staff OU:

```powershell
Get-ADUser -Filter 'Department -eq "Shipping"' -SearchBase $ou |
  Set-ADUser -Office "Warehouse" -WhatIf
```

- Report on inactive accounts and keep the list:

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

### Key ideas

- A bulk job has a list, a selection, an action and a record, joined by the pipeline.
- `Import-Csv` turns a spreadsheet into objects, and `ForEach-Object` runs commands for each one.
- Filter on the server with `-Filter` and `-SearchBase`, and name extra properties with `-Properties`.
- Preview with `-WhatIf`, test on a small set, and export a record of what you changed.
- Keep passwords out of files and scripts.

### Key terms

- **Import-Csv**: reads a CSV file into objects.
- **-Filter**: a server-side selection of objects.
- **-SearchBase**: the OU where a search starts.
- **-WhatIf**: shows what a command would do without doing it.
- **Export-Csv**: writes objects out as a CSV file.
- **Pipeline**: the `|` that passes the objects one command produces into the next.

## Lesson 7: Stale object hygiene and Recycle Bin restores

Directories grow untidy. People leave and nobody disables their account, laptops are replaced and the old computer objects stay behind, and test accounts are made and forgotten. These **stale objects** are a security risk because nobody is watching them, so a misused one goes unnoticed. Cleaning them up is routine work. But every clean-up needs a way back, because sooner or later something is deleted that should not have been. This lesson teaches how to find stale objects honestly, how to remove them in stages and how to restore a deleted object with the Active Directory Recycle Bin.

### What makes an object stale

A **stale object** is a user or computer account that has not been used for a long time. How long is a policy choice, not a technical fact. Many organisations choose 90 days for both users and computers, and apply the rule the same way each time so that nobody is surprised. Some accounts look stale and are not: a **service account** that runs a scheduled backup may never sign in interactively, and a seasonal worker's account may be unused for months before the busy season. Check with the account's owner, and record exceptions.

### How Windows records the last sign-in, and its limits

`LastLogonDate`, which PowerShell shows, comes from an attribute called `lastLogonTimestamp`. Domain controllers do not update this attribute at every sign-in. Updating and replicating it each time would cause a flood of traffic, so the value is refreshed only when it is more than about 14 days old. The consequence is that `LastLogonDate` can be up to about two weeks out of date. It is accurate enough to find accounts unused for months, which is its job, and not accurate enough to say when someone last signed in. Never disable an account because the date is "8 days ago".

### Clean up in stages

Cleaning in stages means a mistake appears as a complaint, not a loss. The sequence is **report, disable, move, then delete**.

1. **Report.** List the accounts that match your policy and save the list to a file.
2. **Disable.** Disable them, so any account that is in use shows up when its owner cannot sign in. Write the date and reason in the account's `Description`.
3. **Move.** Put the disabled accounts in a quarantine OU, so they are separate from active staff.
4. **Delete.** After the retention period, with no complaints, delete the accounts.

The quarantine period is the part that makes this safe, and it is worth choosing deliberately. Many companies keep disabled accounts for one or two billing or reporting cycles, long enough that anyone who needs an account will have noticed it is gone. At each stage the previous one acts as a safety net. If someone calls to say they cannot sign in, you re-enable and move the account back, and you have learned the account was not stale.

### What happens when you delete an object

Without help, a deleted object is not truly gone at once. Active Directory turns it into a **tombstone**: most of its attributes are stripped, and it is kept for a period so that every domain controller learns about the deletion. A tombstone can be brought back with `Restore-ADObject`, but the restored object has lost most of its attributes and its group memberships, so you would have to rebuild it by hand. This is the situation the Recycle Bin was designed to avoid. A computer account restored from a tombstone, for example, would also have lost the details that tie it to its machine, and the machine might need to be rejoined to the domain.

### The Active Directory Recycle Bin

The **Active Directory Recycle Bin** changes this. When it is on, a deleted object keeps all of its attributes and group memberships and sits in a **deleted objects** container for the **deleted object lifetime**, which by default matches the forest's tombstone lifetime. That is 180 days in any forest created with Windows Server 2003 SP1 or later, and 60 days in an older upgraded forest, and an administrator can change it. Within that time it can be restored exactly as it was, including its membership of groups. After the period it becomes a recycled object and can no longer be restored.

Four facts matter before you switch it on. It is **not enabled by default**. Enabling it is **permanent**: Microsoft's documentation states it cannot be disabled once on. It needs the forest functional level to be Windows Server 2008 R2 or higher, and you must be a member of Enterprise Admins to turn it on. And it only protects objects deleted **after** it was enabled, so it cannot help with something deleted yesterday if you turn it on today. For all these reasons, enable it deliberately, early, and before you need it.

### Restoring a deleted object

To restore, search for the object among the deleted ones and then restore it by its unique ID. The ID matters because two deleted objects can have the same name, for example a user who was deleted and re-created. Restore parent containers first: an object cannot come back into an OU that is itself still deleted. After a restore, check the object. If it was disabled when deleted, it comes back disabled, so re-enable it if appropriate, confirm its group memberships, and ask the owner to confirm that access works before you close the ticket. ADAC offers a **Deleted Objects** container with a restore command, if you prefer a graphical route.

### Protecting what you must not lose

Prevention is cheaper than recovery. **Protect object from accidental deletion** blocks deleting an object, and it is on by default for OUs created in ADUC or with `New-ADOrganizationalUnit`. It can be switched off, so check that it is still set on the OUs you need to protect. A policy that the quarantine stage exists, a Recycle Bin that is on, and a protected OU tree together make a deletion mistake an inconvenience. Also keep a regular backup of the directory, because the Recycle Bin covers deleted objects for a limited time, and a backup is the safety net for the cases it does not cover, such as a wrong value written into thousands of accounts.

### In practice

- Find users and computers that have not signed in for 90 days:

```powershell
Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly |
  Select-Object Name, SamAccountName, LastLogonDate, Enabled
Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -ComputersOnly |
  Select-Object Name, LastLogonDate, Enabled
```

- Export the list, preview, then disable and move the stale users to a quarantine OU with a note in the description:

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

- Enable the Recycle Bin once for the forest. This is permanent, so do it deliberately:

```powershell
Enable-ADOptionalFeature 'Recycle Bin Feature' `
  -Scope ForestOrConfigurationSet -Target 'harborline.local'
```

- Find a deleted user and restore it. Use the `ObjectGUID` from the list, because deleted objects can share a name:

```powershell
Get-ADObject -Filter 'isDeleted -eq $true -and objectClass -eq "user"' `
  -IncludeDeletedObjects -Properties LastKnownParent |
  Select-Object Name, LastKnownParent, ObjectGUID
Restore-ADObject -Identity '<ObjectGUID>'
```

- Check the restored account, re-enable it if needed, and ask the owner to confirm access before closing the ticket.

### Common mistakes

- Deleting stale accounts straight away, with no disabled stage and no export.
- Treating `LastLogonDate` as exact and disabling an account that signed in 3 days ago.
- Cleaning up service accounts and shared accounts that rarely sign in interactively but are still in use.
- Enabling the Recycle Bin on a production forest without understanding that it cannot be undone.
- Waiting until after a deletion to enable the Recycle Bin, when it can only help with later ones.

### Key ideas

- A stale object is one unused for longer than your policy allows, and the policy is a choice you write down.
- `LastLogonDate` can be about two weeks behind, so use it for months, not days.
- Clean in stages: report, disable, move, then delete after a retention period.
- The Recycle Bin keeps deleted objects restorable with their attributes and groups for the deleted object lifetime. It is permanent once enabled and protects only later deletions.
- Restore by ObjectGUID, parents before children, then check the restored account.

### Key terms

- **Stale object**: an account that has not been used within the policy period.
- **lastLogonTimestamp**: the replicated sign-in time that `LastLogonDate` reads, accurate to about 14 days.
- **Tombstone**: a deleted object with most of its attributes removed.
- **Active Directory Recycle Bin**: the forest feature that keeps deleted objects fully restorable.
- **Deleted object lifetime**: how long a deleted object can be restored. By default it equals the tombstone lifetime, 180 days in forests created with Windows Server 2003 SP1 or later.
