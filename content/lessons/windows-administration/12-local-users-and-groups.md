# Module 12: Local Users & Groups

## Lesson 1: Local and built-in accounts

Every action on a Windows computer is done by someone, or by something acting for someone. Opening a file, installing a program and changing a setting are all carried out under an **account**, and Windows decides what is allowed by checking the account. This lesson explains what a local account is, where it is stored, how Windows identifies it, which accounts exist before you create any, and what separates a standard user from an administrator. Our example for the whole module is a small clinic's front-desk PC called FRONTDESK-PC, which three receptionists share in shifts. By the end you will be able to list the accounts on a machine and explain what each one is for.

### What a local account is

A **local account** exists on one computer only. Its name, its password information and its settings are stored in a database on that computer called the **Security Accounts Manager**, or **SAM**. Windows keeps a protected form of each password in the SAM, not the password itself. Because the database is local, no other computer knows the account exists. If a receptionist has a local account on FRONTDESK-PC, she cannot sign in to the clinic's other PCs with it.

The alternative is a **domain account**, which is stored in Active Directory on a domain controller and is accepted by every computer joined to the domain. Large organisations use domain accounts almost everywhere. Local accounts matter because every computer still has some, because small offices and workgroup computers rely on them, and because a local administrator account is often what you use to rescue a machine that has lost contact with its domain.

### How Windows tells accounts apart: the SID

You see an account's name, but Windows does not use the name to decide anything. Each account and group has a **security identifier**, or **SID**: a long value such as `S-1-5-21-3623811015-3361044348-30300820-1013`. The last number, called the relative identifier or RID, is unique within the computer. The rest identifies the computer or domain that created the account.

Permissions are attached to SIDs. Suppose jlopez has been granted access to a folder, and you rename the account to jordan.lopez. The SID does not change, so the access still works. If instead you delete the account and create a new one with the same name, the new account gets a different SID and none of the old permissions apply. This is why deleting an account is a bigger step than it looks, and why disabling is often better, as the next lessons show.

### The accounts that come with Windows

A fresh installation already contains several accounts. You should recognise them and know that most are disabled.

| Account | Purpose | Normal state |
| --- | --- | --- |
| Administrator | The first, all-powerful local account. Its SID always ends in `-500`. It cannot be deleted. | Disabled on Windows client editions |
| Guest | Allows temporary use with very limited rights, without a password | Disabled |
| DefaultAccount | Used internally by Windows for system-managed purposes | Disabled |
| WDAGUtilityAccount | Used by Microsoft Defender Application Guard | Disabled |

Do not enable, delete or change DefaultAccount and WDAGUtilityAccount. They are for Windows itself. Enabling Guest is almost never right, because it lets anyone use the machine without being identified. The built-in Administrator account is worth special attention, because every attacker knows it exists, that its name is `Administrator` unless someone renamed it, and that it is a valuable thing to guess a password for. The last lesson in this module shows how to manage it safely.

### Standard users and administrators

Most accounts you create fall into one of two kinds, which differ in what they are allowed to do.

A **standard user** can run installed programs, create files in their own profile and change settings that affect only themselves. They cannot install software for everyone, change system-wide settings, add other accounts or read other people's files. An **administrator** can do all of those things, and can also take ownership of files and change the permissions on them.

Day-to-day work should be done as a standard user. If a receptionist's account is an administrator and she opens a malicious attachment, the malicious program runs with her administrator rights and can change the whole machine. Run as a standard user, the same program can usually damage only her own files. When she does need to install something, Windows asks for administrator credentials, and an administrator provides them. This approach is the principle of **least privilege**, and it comes up in every lesson of this module.

### Microsoft accounts and shared machines

On Windows client editions you can sign in with a **Microsoft account**, such as an Outlook address. Windows still creates a local profile for it on the machine. That is fine for a personal computer. On FRONTDESK-PC, though, the clinic wants each receptionist to have her own named account, local or domain, so that the logs show who did what. A single login shared by three people means nobody can say who deleted an appointment list, and it means you cannot remove one person's access when she leaves without changing the password for everybody.

### In practice

- Open **Computer Management** (run `compmgmt.msc`) and expand **Local Users and Groups** to see the accounts. This node is not available on Windows Home editions.
- List local accounts in PowerShell, and show every property of one:

```powershell
Get-LocalUser
Get-LocalUser -Name Administrator | Format-List *
```

`Get-LocalUser` lists the accounts with their Name, Enabled state and Description. Look at the `Enabled` column on FRONTDESK-PC. Guest, DefaultAccount and WDAGUtilityAccount should show `False`. The `Format-List *` form shows details including the SID and when the password was last set.

- Find out who you are signed in as and which groups you belong to:

```cmd
whoami
whoami /groups
```

`whoami` prints the account name in the form `COMPUTER\account`. `whoami /groups` lists the groups in your sign-in session, which tells you quickly whether you are running with administrator rights.

- The older command `net user` lists the local accounts, and `net user jlopez` shows the details of one. You will still see it in scripts and documentation.

### Common mistakes

- Sharing one login between several people, which makes the logs useless and leaves you unable to remove one person's access.
- Giving everyone an administrator account "to make things easier". Any mistake or infection then has full power over the machine.
- Enabling Guest for convenience.
- Deleting an account to make a problem go away, which also destroys the SID that its permissions were attached to.

### Key ideas

- A local account is stored in the SAM on one computer and is known only to that computer.
- Windows uses the SID, not the name, to decide what an account may do, so renaming does not break access.
- Built-in accounts exist from the start; Administrator has a SID ending in `-500`, and the others are disabled by default.
- Standard users cover normal work, and administrators change the system, so people should not use an administrator account for everyday tasks.
- Named, individual accounts make actions traceable.

### Key terms

- **Account**: the identity under which a person or program acts on a computer.
- **Local account**: an account stored on one computer only.
- **SAM**: the Security Accounts Manager, the local database of accounts and protected password information.
- **SID**: the security identifier, the unique value Windows uses to identify an account or group.
- **Standard user**: an account without administrative rights.
- **Administrator**: an account that can change the system and everyone's settings.
- **Least privilege**: giving an account only the access its task needs.

## Lesson 2: Built-in groups and their rights

On FRONTDESK-PC the clinic has four receptionists, a practice manager and a technician. Giving each of them the right access one by one would be slow and would go wrong. A better way exists: rights are given to **groups**, and people are placed in groups. A group is a named collection of accounts. When someone joins the clinic, you add her to the right group and she has what the group has. When she leaves, you remove her. This lesson covers the groups that Windows creates for you, what each one allows and how to choose between them.

### Why groups exist

Suppose the practice manager needs permission to read the performance data on FRONTDESK-PC. You could grant that permission to her account directly. The next manager would need the same, and the one after that. If you give the permission to a group instead, you grant it once and change membership as people come and go. The permission is also visible in one place, which makes later review simple.

Windows applies this to its own design. It ships with a set of **built-in groups**, each already holding certain rights, so that you can use them instead of inventing your own. Your job is to pick the group that has the access a person needs and nothing more. That is **least privilege**, and it limits the damage if an account is misused or its password is stolen.

The diagram shows how a person, a group and the access given to that group connect. Follow how the user gains access only through the group, so that changing the group's membership changes the access.

{{visual:group-membership-access}}

### The groups you will use most

The two groups that nearly every account belongs to are the most important.

**Administrators** have complete control of the computer. They can install software, change any setting, manage other accounts and read or change any file. Membership should be kept small and reviewed from time to time, because every member is a way to take over the machine.

**Users** is the group for ordinary accounts. Members can run programs, use their own profile and change settings that affect only themselves. They cannot change system-wide settings or install software for all users. When you create an account with `New-LocalUser` it belongs to no group until you add it, and the next lesson shows how.

**Guests** is for very limited, temporary access and is rarely used.

### Groups for particular jobs

Several built-in groups exist so that you can hand out one narrow ability without handing out full administrator rights. These are the ones to know.

| Group | What its members may do |
| --- | --- |
| Remote Desktop Users | Sign in to the computer through Remote Desktop. Administrators can already do this. |
| Remote Management Users | Use remote management such as WinRM and PowerShell remoting, where supported |
| Event Log Readers | Read the event logs, without any other rights |
| Performance Monitor Users | Read performance counters and monitor the machine |
| Network Configuration Operators | Change some network settings |
| Backup Operators | Back up and restore files whatever their permissions say |

**Backup Operators** deserves a warning. A backup program must be able to read every file, so members of this group can read files they would otherwise be denied, and can restore files over existing ones. Treat membership like administrator access, because in practice it can be a route to the same power.

There is also a group called **Power Users**. It is a leftover from older versions of Windows, kept so that old applications still work. On a modern Windows it carries no special rights, so putting someone in it does not give them anything useful. Do not rely on it.

### When a change takes effect

Windows reads a user's group membership when she signs in and builds her **access token**, a record of her account and groups that travels with everything she runs. The token is not updated while she is signed in. If you add a receptionist to Remote Desktop Users while she is working, nothing changes until she signs out and back in. This surprises people who test a change immediately and conclude it failed. The same rule applies when you remove someone from a group: a person who is already signed in keeps the old access until she signs out, so when you take rights away from someone for a good reason, ask her to sign out, or sign her out yourself, and do not assume the removal is already in force.

### Choosing the group for a request

Work from the task, not the group name. If the technician needs to look at logs, Event Log Readers is enough, and administrator rights would be too much. If the practice manager needs to connect to FRONTDESK-PC from her office, add her to Remote Desktop Users. If someone needs to back up the machine, ask first whether a backup service account is better than a person. Each time you pick a narrower group than Administrators, you shrink what a stolen password could do.

User rights, such as "Back up files and directories" or "Allow log on through Remote Desktop Services", are the system-wide permissions that give these groups their abilities. You can view them in Local Security Policy under Local Policies and then User Rights Assignment, which helps when you want to understand why a group can do something.

### In practice

- List groups, and list the members of one:

```powershell
Get-LocalGroup
Get-LocalGroupMember -Group 'Administrators'
```

`Get-LocalGroup` shows each group's name and description. `Get-LocalGroupMember` lists who is in a group, and the output includes each member's account type and source, for example local or domain. Run it on FRONTDESK-PC and ask whether everyone listed should have full control.

- Add and remove a member:

```powershell
Add-LocalGroupMember -Group 'Remote Desktop Users' -Member 'jlopez'
Remove-LocalGroupMember -Group 'Remote Desktop Users' -Member 'jlopez'
```

Run these in an elevated PowerShell window. After adding, run `Get-LocalGroupMember` again to confirm that the right account was added. Then ask the person to sign out and back in.

- Open `secpol.msc` and go to Local Policies, then User Rights Assignment, to see which groups hold a right.

### Common mistakes

- Putting someone in Administrators when a narrower group would do.
- Forgetting that a change needs a fresh sign-in and deciding it did not work.
- Adding an account by a loosely typed name when two accounts have similar names. Confirm with `Get-LocalGroupMember` afterwards.
- Treating Backup Operators as harmless because it is not called Administrators.

### Key ideas

- Give rights to groups and put people in groups, so access can be changed in one place.
- Administrators have full control, Users cover ordinary work, and Guests is very limited.
- Narrow built-in groups such as Remote Desktop Users and Event Log Readers give a single ability without full administrator rights.
- Backup Operators is powerful and should be treated like administrator access.
- Power Users is a legacy group with no special rights on modern Windows.
- Group changes take effect at the next sign-in.

### Key terms

- **Group**: a named collection of accounts that share permissions.
- **Built-in group**: a group Windows creates during installation.
- **Least privilege**: giving only the access a task needs.
- **User right**: a system-wide permission, such as the right to back up files.
- **Access token**: the record of an account and its groups that Windows builds at sign-in.

## Lesson 3: Create and manage users and groups

Creating accounts is a routine job. On FRONTDESK-PC the clinic has hired a new receptionist, Jordan Lopez, and will hire more. If you click through dialogs each time, the third receptionist ends up set up slightly differently from the first, and nobody can say why. This lesson shows how to create, change, disable and remove accounts and groups with PowerShell, which lets you save the steps and repeat them exactly. You will also learn what to do when someone leaves, and why the safest option is usually not to delete.

### What a new account needs

Before you type anything, decide four things. The **name** the person signs in with: choose a naming standard and keep to it, such as first initial plus surname (`jlopez`), so names are predictable and do not clash. The **full name** shown to people. The **password**, which you should never put in a script as plain text. And the **groups** the account belongs to.

Group membership needs care. Accounts created in the graphical tools or with `net user /add` normally become members of Users, but `New-LocalUser` creates an account that belongs to no group at all. A receptionist account with no group is not much use, so add it to Users yourself, and then to any other group the job needs. After creating an account, check its membership instead of assuming.

### Why not just use the graphical tool?

Computer Management has a Local Users and Groups page where you can create an account with a few clicks, and for a single account that is fine. The reason to learn the commands is repetition. A command you have typed once can be pasted, put in a script and run on ten computers the same way, and it leaves a record of exactly what was done. A sequence of clicks leaves no record and is remembered differently by each person. When the clinic opens a second site with another front-desk PC, you will be glad to have the commands ready.

### Creating an account safely

A password typed into a command ends up in the command history and in any script that holds it. PowerShell avoids this with a **SecureString**, a value that holds text such as a password without showing it. `Read-Host -AsSecureString` prompts you to type the password, hides the characters and keeps the result in a variable. You pass that variable to `New-LocalUser`.

Another approach is to create the account with a temporary password and require the user to choose her own at first sign-in. That way you never know her real password, which is what you want: nothing she does can then be blamed on someone who knew her password.

Set whether the account expires. A permanent employee's account should not, and `-AccountNeverExpires` says so. A temporary worker's account should have an end date, set with `-AccountExpires`, so that it does not stay open long after the contract finishes.

### Creating and filling a group

When several people need the same access, create a group for them. The clinic has a group named FrontDesk. `New-LocalGroup` creates it, with a description so that the next administrator knows what it is for. You then add members with `Add-LocalGroupMember`, and give the group permissions on folders or printers instead of giving them to each receptionist. When a new receptionist joins, adding her to the group is the only step, and when one leaves, removing her from the group removes the access in one move. Without the group you would have to find every folder and printer on which her own account was listed, and it is easy to miss one. A good rule is that people get access through groups, and a person's own account is named in a permission list only in rare cases.

### Changing, disabling and removing accounts

An account's life continues after it is created. People change their names, go on long leave or leave the company.

You can **rename** an account. The SID stays the same, so the person keeps her access, her profile folder and her permissions. You can **disable** an account, which blocks every sign-in but keeps the SID, the profile and the permissions, and you can enable it again at any time. You can **remove** it, which deletes the account and its SID for good.

When a receptionist leaves, disable her account first. Her files in `C:\Users` may still be needed, someone may need to look at what she worked on, and a deleted account cannot be restored: creating a new account with the same name produces a different SID with none of the old permissions. Removing an account also leaves her profile folder in place, so delete the folder separately once the data is no longer required. Many organisations disable first and remove after a retention period.

### In practice

- Create Jordan Lopez's account on FRONTDESK-PC, asking for the password without showing it, and put her in the Users group. Run these in an elevated PowerShell window:

```powershell
$pw = Read-Host -AsSecureString -Prompt 'Password'
New-LocalUser -Name 'jlopez' -FullName 'Jordan Lopez' -Password $pw -AccountNeverExpires
Add-LocalGroupMember -Group 'Users' -Member 'jlopez'
```

The first line asks for the password and stores it as a SecureString. The second creates the account and states that it never expires. The third puts it in Users. Check the result with `Get-LocalUser jlopez` and `Get-LocalGroupMember -Group 'Users'`.

- Create the FrontDesk group and add her to it:

```powershell
New-LocalGroup -Name 'FrontDesk' -Description 'Front desk staff'
Add-LocalGroupMember -Group 'FrontDesk' -Member 'jlopez'
```

- Disable, enable, rename or remove the account:

```powershell
Disable-LocalUser -Name 'jlopez'
Enable-LocalUser -Name 'jlopez'
Rename-LocalUser -Name 'jlopez' -NewName 'jordan.lopez'
Remove-LocalUser -Name 'jlopez'
```

When she leaves, run the first. Run the last only when you are sure you will never need the account again.

- The Command Prompt equivalents are `net user jlopez * /add`, which prompts for the password, `net localgroup Administrators gkim /add` to add an account to a group, and `net user jlopez /active:no` to disable an account.

### Common mistakes

- Running the commands in a window that is not elevated and getting "Access is denied". Open PowerShell with Run as administrator.
- Assuming `New-LocalUser` adds the account to Users, and then wondering why the account has no access.
- Putting a password in a script as plain text.
- Setting "password never expires" on every account without thinking.
- Deleting an account when disabling it would have been enough.

### Key ideas

- Decide the name, full name, password and groups before creating an account, and use a naming standard.
- `New-LocalUser` creates an account in no group, so add it to Users yourself.
- Use a SecureString or a first-sign-in change instead of putting passwords in scripts.
- Create groups for shared access and give permissions to the group.
- Disable rather than delete when someone leaves, because deleting destroys the SID and its permissions, and the profile folder stays behind.
- Account commands need an elevated window.

### Key terms

- **SecureString**: a PowerShell type that holds text such as a password without showing it.
- **Disable**: block sign-in while keeping the account, its SID and its profile.
- **Remove**: delete the account and its SID permanently.
- **Elevation**: running with administrator rights.
- **Profile folder**: the folder under `C:\Users` that holds a person's settings and files.
- **Naming standard**: an agreed pattern for account names.

## Lesson 4: Local account policies

A strong password policy and a sensible lockout rule decide how hard it is for an attacker to get into an account by guessing. A weak policy lets a short password like `Clinic1` stand for years, and a careless one lets anybody lock the whole front desk out by typing wrong passwords on purpose. **Account policies** are the settings that control these rules on a computer. This lesson explains what they contain, what good values look like and how to read and change them on a single PC, using FRONTDESK-PC as the example.

### Where the rules come from

On a computer in a domain, **Group Policy** sets the account policies for domain accounts, and the domain's policy wins. A domain-joined PC ignores its own local policy when a domain account signs in. Local policy controls only the **local accounts** on that machine. On a stand-alone PC such as FRONTDESK-PC, it is the only policy there is.

You edit it in **Local Security Policy**. Run `secpol.msc` and open **Account Policies**. It is not available in Home editions. The policy has two parts, Password Policy and Account Lockout Policy.

### Password policy

The **Password Policy** controls what a password has to look like and how long it may live. The settings you will meet are:

- **Minimum password length**: how many characters a password needs at least. A longer password is much harder to guess.
- **Password must meet complexity requirements**: forces a mix of character types and bars passwords that contain the account name.
- **Maximum password age**: the number of days after which a password must be changed. Setting it to 0 means it never expires.
- **Minimum password age**: the number of days that must pass before the password can be changed again, which stops someone cycling through changes to get back to an old favourite.
- **Enforce password history**: how many previous passwords Windows remembers and refuses to accept again.

Opinions on these have changed. Guidance from bodies such as NIST now favours **length** over complexity rules: a passphrase of several ordinary words is easier to remember and harder to crack than `P@ssw0rd!`. NIST also advises against forcing people to change passwords on a fixed schedule with no sign of a problem, because it leads to predictable changes such as `Spring2026!` becoming `Summer2026!`. Passwords should be changed when there is evidence of exposure. Your own organisation may have rules that differ, and those rules win.

### Account lockout policy

The **Account Lockout Policy** is the defence against someone guessing passwords again and again. It has three settings that work together. The **lockout threshold** is the number of failed attempts allowed before the account is locked, and a value of 0 means accounts never lock. The **lockout duration** is how long the account stays locked. The **reset counter** (the "reset account lockout counter after" setting) is the time after which the count of failed attempts returns to zero.

The settings are a trade-off. With a threshold of three and a long duration, an attacker can lock any account just by typing wrong passwords for it. That is a denial of service, and the receptionists cannot work. With a threshold of 0, there is no limit to guessing. Values such as ten attempts, a lockout of 15 minutes and a counter reset after 15 minutes stop automated guessing while forgiving honest typing mistakes. Pick values with the organisation's rules in mind.

### Choosing values for FRONTDESK-PC

Take the clinic's PC as a worked case. It is a shared machine at a reception desk, with patient information on screen, in a room that visitors can walk into. That makes guessing at the keyboard a realistic threat, so a lockout threshold is needed. The accounts are used by a few trusted people every day, so a harsh lockout would cost more than it protects. A minimum length of twelve characters, a lockout after ten failed attempts for fifteen minutes, and a history of a few passwords is a reasonable starting point. Then add one rule outside Windows: tell receptionists to use a short sentence they can remember, such as three unrelated words, which is easy to type and hard to guess. If the clinic has its own security rules, follow those and use this only as a comparison.

Policy does not protect a password that has already been exposed. A rule about length does nothing for a password that a receptionist told a colleague. Policy sets the minimum, and habits decide the rest, which is why short guidance for staff belongs next to the settings.

### Reading and changing policy from the command line

Besides `secpol.msc`, the command **`net accounts`** shows and sets the basic policy. Run on its own, it prints the current values: the minimum and maximum password age, the minimum password length, how many passwords are remembered, and the lockout threshold, duration and window. With options such as `/minpwlen:12` or `/lockoutthreshold:10` it changes them. It affects the local computer, from an elevated window.

Individual accounts can override the policy. For instance `net user jlopez /logonpasswordchg:yes` forces that user to choose a new password at the next sign-in, which is how you hand over a temporary password safely.

### In practice

- Look at the current policy on FRONTDESK-PC:

```cmd
net accounts
```

The output lists the minimum password length, maximum password age, the lockout threshold and so on. If the minimum length is 0 and the lockout threshold says `Never`, anyone can sit at the desk and guess passwords without limit.

- Raise the minimum password length to 12 and set a lockout threshold of 10, from an elevated Command Prompt:

```cmd
net accounts /minpwlen:12
net accounts /lockoutthreshold:10
```

Then run `net accounts` again, or look in `secpol.msc`, to confirm the change took effect. Existing passwords are not re-checked; the new length applies the next time someone sets a password.

- Make a user choose a new password at her next sign-in:

```powershell
net user jlopez /logonpasswordchg:yes
```

- A user reports "the account has been locked out". Look at the lockout settings, and wait for the duration to pass, or ask an administrator to unlock the account in Local Users and Groups.

### Common mistakes

- Assuming the local policy applies to domain users. On a domain, the domain's policy applies to them.
- Setting a very low lockout threshold, so that mistyped passwords and deliberate attacks both lock accounts constantly.
- Making rules so strict that people write passwords on sticky notes beside the monitor.
- Leaving the lockout threshold at 0 on a computer that anyone can reach.

### Key ideas

- Local policy governs only the local accounts of a computer; a domain's policy governs domain accounts.
- Open `secpol.msc` and go to Account Policies; it is not in Home editions.
- Password Policy covers length, complexity, age and history; Account Lockout Policy covers threshold, duration and the reset counter.
- Current guidance favours length and avoids forced frequent changes without a reason.
- Lockout is a trade-off between stopping guessing and letting attackers lock users out.
- `net accounts` shows and changes the basic settings from the command line.

### Key terms

- **Account policy**: the rules for passwords and for locking accounts.
- **Password policy**: rules for creating and ageing passwords.
- **Lockout threshold**: the number of failed attempts before an account locks.
- **Lockout duration**: how long a locked account stays locked.
- **Password history**: the old passwords Windows remembers and refuses to reuse.
- **Local Security Policy**: the tool (`secpol.msc`) that edits security settings on one computer.

## Lesson 5: Manage local admin passwords with LAPS

Picture a company of 400 computers built from the same image, with the same local Administrator password on every one, chosen years ago. An attacker who steals that password from one computer, for instance from a help-desk laptop, can sign in to every other computer. This pattern is how a single stolen password becomes a whole-network breach. **Windows LAPS**, the Local Administrator Password Solution, removes the problem: each computer gets its own random administrator password, changed on a schedule and stored where only authorised staff can read it. This lesson explains what LAPS does and how it works, and how to keep from locking yourself out when you protect the built-in administrator.

### Why a shared local password is dangerous

Every Windows computer has a local administrator that works even when the network is down, even when the computer cannot reach a domain controller and even when nobody else can sign in. That account is vital for repairs. But a password that is the same everywhere, known to many technicians and almost never changed, makes the account both powerful and easy to steal.

The attack that makes it so dangerous is a **lateral movement** one. An attacker who gains administrator rights on one machine can often extract the password or its hash and try it on all the others. If it matches, they have the same control over each. Making every password unique stops this, because what is found on one computer opens only that computer.

### What Windows LAPS does

Windows LAPS is a feature built into Windows. On a managed computer it does three things: it generates a long random password for one chosen local administrator account, sets that password on the account, and stores it in a secure place, replacing it at a regular interval. Staff who need it, such as the help desk, are allowed to read it from the store. Nobody has to remember or share it.

It manages one account on each computer. That can be the built-in Administrator or a separate account you create for the purpose. Because the password changes on a schedule, a copy that leaked months ago is worthless. It can also be changed straight after use, which the next lesson covers. The default password age is 30 days, but you can set another value in the policy, and the password length and complexity are also settings you choose.

Windows LAPS is part of current Windows 11 and Windows Server releases once the April 2023 or later updates are installed. It is different from **Microsoft LAPS**, the older program you downloaded and installed separately. That older version is called legacy LAPS and is the subject of the next lesson.

### Where the passwords are kept

A password you cannot find is no use, so LAPS stores each one in a directory. The two choices are **Active Directory**, for computers joined to an on-premises domain, and **Microsoft Entra ID**, Microsoft's cloud identity service, for cloud-joined computers. A stand-alone PC that is joined to neither has nowhere to back up the password, so it cannot use Windows LAPS in the normal way. This is a frequent surprise in small offices with a handful of unmanaged PCs. If the clinic's FRONTDESK-PC is not joined to anything, the realistic choices are to join it to a directory, or to keep its single administrator password long, unique and stored in a password manager that the practice manager controls.

### Turning it on and controlling who can read passwords

LAPS is switched on by **policy**. For computers in a domain you use Group Policy, and for cloud-managed ones a device-management tool such as Microsoft Intune. The policy chooses the account name, the password length and complexity, the password age in days and where to back it up.

Turning LAPS on is only half the job. You must also decide who may **read** the passwords. If the permission is given too widely, the protection is lost, because everyone with the right can reach every computer's administrator. Give it to a small, named group, such as the technicians who actually do the repairs.

### Protecting the built-in Administrator safely

Because the built-in Administrator is a known target, a good pattern for any computer is: ordinary people use their own named accounts, the built-in Administrator is either disabled or managed by LAPS, and the LAPS account is used only in an emergency. Before you disable or rename the built-in account, make sure another working administrator exists. If you disable the only administrator, nobody can make administrative changes and you may need to repair the machine from outside. Renaming the account only hides it from casual guessing, because its SID still ends in `-500` and attackers know to look for that.

### In practice

- On FRONTDESK-PC, ask Windows to process the LAPS policy straight away, and then, on a domain controller or a management PC, read the password that was stored:

```powershell
Invoke-LapsPolicyProcessing
Get-LapsADPassword -Identity 'FRONTDESK-PC' -AsPlainText
```

`Invoke-LapsPolicyProcessing` makes the computer apply its LAPS policy now instead of waiting for the next cycle. `Get-LapsADPassword` reads the stored password for the computer from Active Directory, and `-AsPlainText` shows it as text. Only people you have authorised can run it successfully, and it is used when a technician needs to sign in to that computer as the administrator.

- Force a new password on the computer itself, for example after you have used the old one:

```powershell
Reset-LapsPassword
```

- A domain administrator prepares Active Directory once, using the `Update-LapsADSchema` and `Set-LapsADComputerSelfPermission` cmdlets, so that computers are allowed to store their own passwords.
- Before you disable the built-in Administrator on FRONTDESK-PC, confirm that another administrator account works, then run:

```powershell
Rename-LocalUser -Name 'Administrator' -NewName 'localadm'
Disable-LocalUser -Name 'localadm'
```

The rename hides the obvious name, and the disable stops sign-in. Together with LAPS on a different, managed account, this leaves one deliberate emergency route.

### Common mistakes

- Disabling the only administrator account and locking everyone out of administrative tasks.
- Switching LAPS on but never deciding who may read the passwords, or allowing everyone to.
- Expecting LAPS to work on a stand-alone PC that has no directory to store passwords in.
- Treating a renamed Administrator as secure. Its SID still ends in `-500`.

### Key ideas

- A shared local administrator password lets one stolen password open every computer.
- Windows LAPS gives each computer its own random password, changed on a schedule.
- Passwords are stored in Active Directory or Microsoft Entra ID, so a computer in neither cannot use it.
- You enable it with policy, and you must also limit who may read the passwords.
- Use named accounts for people, keep the built-in Administrator disabled or managed, and use the LAPS account only in emergencies.

### Key terms

- **LAPS**: the Local Administrator Password Solution, which manages a unique local administrator password on each computer.
- **Password rotation**: changing a password on a schedule or after use.
- **Lateral movement**: an attacker using access to one computer to reach others.
- **Microsoft Entra ID**: Microsoft's cloud identity service, formerly Azure AD.
- **Policy**: settings applied to computers through Group Policy or a device-management tool.

## Lesson 6: Windows LAPS and migrating from legacy LAPS

Many networks still use the older, downloadable **Microsoft LAPS**, known as legacy LAPS, and they are now moving to Windows LAPS, the version built into the operating system. You will meet both. A careless move can leave computers with an administrator password nobody manages, or two systems fighting over the same account. This lesson explains how the two differ and then walks through the migration in the order that keeps every computer managed throughout. The example is the clinic's network of workstations in an organizational unit (OU) called Workstations, in a domain called contoso.com.

### How the two versions differ

Legacy LAPS needs a program, a client-side extension called `AdmPwd.dll`, installed on every computer. It writes the password into an attribute of the computer's Active Directory object called `ms-Mcs-AdmPwd`, as readable text, protected only by permissions on that attribute. Anyone who is granted read access can read the password with no further barrier.

Windows LAPS is part of the operating system, so nothing has to be installed. It uses different attributes, such as `msLAPS-Password` and `msLAPS-EncryptedPassword`, so the two versions do not overwrite each other's data. It adds important features.

| Feature | Legacy LAPS | Windows LAPS |
| --- | --- | --- |
| Installed as | A separate program | Part of Windows |
| Password in Active Directory | Clear text in `ms-Mcs-AdmPwd` | Can be encrypted |
| Password history | No | Yes |
| Back up to Microsoft Entra ID | No | Yes |
| Action after the account is used | No | Yes, such as reset and sign-out |
| Domain controller recovery password | No | Yes, for Active Directory backup |

**Encryption** matters because a password that is only protected by permissions is exposed if the permissions are too broad. With Windows LAPS you can store it encrypted, and you choose which group may decrypt it. Encryption needs a domain functional level of Windows Server 2016 or later. **Password history** lets you retrieve a previous password, which helps when a computer was restored from a backup. Windows LAPS can also manage the **DSRM password**, the recovery password of a domain controller.

### Post-authentication actions

Rotation on a schedule is good, but a password that was just used to sign in is the most exposed one. A **post-authentication action** tells Windows LAPS what to do after the managed account has been used. It can reset the password, and also sign out the account, after a grace period. A technician who reads the password, repairs the computer and signs out leaves behind a password that has already been replaced, so a copy in a ticket or on a notepad is useless.

### Where the settings live, and how the two versions coexist

Windows LAPS settings are in Group Policy under **Computer Configuration, Administrative Templates, System, LAPS**. The legacy LAPS settings are in a different folder, so the two policies are separate.

Coexistence needs care. If the legacy extension is still installed on a computer, Windows LAPS does not run its own management on that computer. You must either remove the legacy extension, or use Windows LAPS in **legacy emulation mode**, which keeps writing the old attribute during a transition. Emulation mode works only when the legacy extension has been removed. Use it when other tools or scripts, such as an old help-desk program, still read the legacy attribute and cannot be changed yet. It lets those tools carry on while you finish the move, and you turn it off when they have been updated. And two policies must never manage the same account on the same computer, or they will keep changing the password and invalidating each other.

### The migration, step by step

Follow this order, and try it on a few computers first. The aim is that at every moment each computer has exactly one working, managed administrator password. That is easy to say and easy to break, because two of the steps change who can read what, and one of them removes software. Doing them out of order is how a computer ends up with a password nobody can find. The steps are numbered because the order matters, and the checks between them are as important as the steps themselves.

1. Update the Active Directory schema once, so that it has the Windows LAPS attributes. A domain administrator does this.
2. Give computers permission to store their own passwords in the OU.
3. Give a small support group permission to read, and if you encrypt, to decrypt, the passwords.
4. Create a new Group Policy object for Windows LAPS and apply it to a pilot group.
5. Check on a pilot computer that the policy applied and the password was saved.
6. Only then remove legacy LAPS from the computers, and widen the policy to the rest.

The order protects you. If you remove legacy LAPS first, the computer has an old password that nobody changes and Windows LAPS may not yet be working. On the clinic's network, pick three computers in the Workstations OU, for example FRONTDESK-PC and two others, move them under the new policy, and look at the log and the stored password on each. If one has a problem, only three computers are affected and the rest are still managed by legacy LAPS. Widen the policy only after the pilot has run for at least one full password age, so that you have seen a scheduled rotation work and not just the first save.

### In practice

- Prepare Active Directory once, as a domain administrator, and let computers in the Workstations OU save their own passwords:

```powershell
Update-LapsADSchema
Set-LapsADComputerSelfPermission -Identity 'OU=Workstations,DC=contoso,DC=com'
```

`Update-LapsADSchema` adds the new attributes to the schema. `Set-LapsADComputerSelfPermission` lets the computers in that OU write their own passwords.

- Let a support group read passwords in that OU, then check who holds the rights:

```powershell
Set-LapsADReadPasswordPermission -Identity 'OU=Workstations,DC=contoso,DC=com' -AllowedPrincipals 'CONTOSO\Helpdesk-LAPS'
Find-LapsADExtendedRights -Identity 'OU=Workstations,DC=contoso,DC=com'
```

The second command lists everyone who can read passwords, so you can spot rights that are too broad.

- On a pilot computer, process the policy and look at the result:

```powershell
Invoke-LapsPolicyProcessing
Get-LapsDiagnostics
```

The event log under **Applications and Services Logs, Microsoft, Windows, LAPS, Operational** records whether the policy applied and whether the password was saved.

- Make a password expire early so that it rotates at the next policy check, and confirm a Windows LAPS password exists before removing legacy LAPS:

```powershell
Set-LapsADPasswordExpirationTime -Identity 'FRONTDESK-PC'
Get-LapsADPassword -Identity 'FRONTDESK-PC' -AsPlainText
```

### Common mistakes

- Removing legacy LAPS from every computer before the Windows LAPS policy and permissions work, so that machines are left with an old password nobody rotates.
- Leaving both policies pointed at the same account on the same computer.
- Giving the whole help desk the decrypt right instead of a small, named group.
- Forgetting the schema update, and then wondering why nothing is stored.

### Key ideas

- Legacy LAPS is a separate program that stores the password in clear text; Windows LAPS is built in and can encrypt it.
- Windows LAPS adds password history, Entra ID backup, DSRM management and post-authentication actions.
- Windows LAPS uses different attributes and a different policy location, so the two do not overwrite each other.
- It does not run on a computer that still has the legacy extension unless you handle emulation or removal.
- Migrate in order: schema, permissions, policy, pilot, verify, then remove legacy LAPS.

### Key terms

- **Legacy LAPS**: the older, downloadable Microsoft LAPS, which uses `AdmPwd.dll` and the `ms-Mcs-AdmPwd` attribute.
- **Legacy emulation mode**: a Windows LAPS mode that keeps the old attribute updated during a migration.
- **Post-authentication action**: what Windows LAPS does after the managed account is used, such as reset the password and sign out.
- **DSRM password**: the recovery password of a domain controller, which Windows LAPS can also manage.
- **Organizational unit (OU)**: a container in Active Directory that holds computers and accounts.
- **Schema**: the definition of the kinds of objects and attributes Active Directory can store.
