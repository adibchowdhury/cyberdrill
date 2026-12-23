# Module 3: Operating System Security Basics

Every application, file and user account sits on top of an operating system, so the operating system's security settings decide how much damage a mistake or an attacker can do. This module covers how an operating system enforces security, how accounts and privileges work, how file permissions work on Windows and Linux, how services and processes create an attack surface, and why updates matter. Commands are shown for checking and hardening systems you administer. Run them only on machines you own or are authorised to manage, and preferably in your lab.

## Lesson 1: How operating systems enforce security

Picture a laptop at an accounting firm called Northwind Finance. At nine in the morning Priya, a payroll clerk, has a payroll spreadsheet open, a web browser with six tabs, a chat application and a PDF reader. Several of those programs were written by strangers, and one browser tab may be running a page built by an attacker. Something has to make sure that a misbehaving tab cannot read Priya's payroll file, copy her saved passwords or switch off the antivirus. That something is the operating system (OS). In this lesson you will learn how an OS separates programs from each other and from the hardware, how it knows who is acting, and which extra protections sit on top of that. By the end you should be able to explain why almost every other control in this module depends on the OS doing this job correctly.

### Why the operating system is the security boundary

A computer has a limited number of physical resources: one processor, one pool of memory, one disk, one network card. Dozens of programs want them all at once. The operating system is the program that shares them out. It decides which program runs when, where each program's data lives in memory, and who may open which file. Because every request for a resource passes through it, the OS is the natural place to enforce rules. If the OS gets this wrong, no application running on top can fix it.

Think back to the confidentiality, integrity and availability properties from the first module. The OS protects all three at the lowest level. Confidentiality means one user's files cannot be read by another user who has no right to them. Integrity means a program cannot quietly rewrite system files. Availability means a single runaway program cannot take every resource and freeze the machine. The rest of this module builds on that foundation: accounts, permissions, services and patches are all settings that tell the OS what to enforce.

### Kernel mode, user mode and system calls

The central idea is a split between two levels of power. The **kernel** is the core of the operating system. It runs in a privileged processor mode, usually called **kernel mode**, where code can talk directly to the hardware, change any part of memory and control every process. Everything else, including your browser, your spreadsheet program and most of the operating system's own tools, runs in **user mode**. The processor itself enforces the difference: code in user mode is physically unable to execute the instructions that touch hardware or other programs' memory directly.

A user-mode program that needs something done, such as opening a file, sending data over the network or starting another program, cannot do it alone. It makes a **system call**, which is a formal request to the kernel. The kernel receives the request, checks it against its rules, and either carries it out or refuses. When Priya's spreadsheet program opens `payroll.xlsx`, the program does not read the disk itself. It asks the kernel to open the file for it, and the kernel decides whether Priya is allowed to.

This design explains why attackers value kernel-level access so highly. A normal program that is compromised can do only what the OS lets that user do. Code that reaches kernel mode can hide itself, disable security tools and ignore the rules, because it is now the thing that enforces them. That is why vendors work hard to protect the kernel, and why drivers, which run with kernel privileges, are carefully controlled.

### Process isolation

A **process** is a running program, together with the memory and resources the OS has given it. When Priya starts the browser, the OS creates a process for it. Each process receives its own **virtual address space**: its own private view of memory. The OS maps those private addresses onto real memory behind the scenes, so address 5000 in the browser and address 5000 in the spreadsheet program point to completely different places. A process has no way to name another process's memory, so it cannot read or change it by accident or on purpose.

This **process isolation** is what keeps the six browser tabs from reading the payroll spreadsheet's contents out of memory. Programs that need to cooperate use controlled channels that the kernel sets up, such as the clipboard or pipes. Isolation is not perfect. Flaws in the kernel or in a processor can sometimes let one process read another's memory, and these flaws are fixed through updates, which is why the last lesson of this module is about patching. But isolation is the reason a bug in a chat application normally does not hand an attacker the whole machine.

### Identity: how the OS knows who is acting

Isolating programs is only half the job. The OS also has to decide what each program may do, and it does that by tying every process to an identity. When Priya signs in, the OS verifies her credentials. That check is **authentication**: proving who you are. It then starts her programs with her identity attached. From then on, every request those programs make is judged against that identity. Deciding what an identity may do is **authorisation**.

Windows and Linux record identity in different forms. Windows gives every user, group and computer account a **security identifier (SID)**, a long unique value such as `S-1-5-21-3623811015-3361044348-30300820-1013`. At sign-in Windows builds an **access token** and attaches it to the user's processes. The token lists the user's SID, the SIDs of every group the user belongs to, and the **privileges** the user holds, which are rights over the whole system such as shutting it down or loading drivers. Linux uses simple numbers: a **user ID (UID)** and one or more **group IDs (GIDs)**. The account `root` always has UID 0, and the kernel treats UID 0 as allowed to do nearly anything.

Follow one request to see how it all fits together. Priya double-clicks `payroll.xlsx`. The spreadsheet program, running with Priya's token, makes a system call to open the file. The kernel looks at the file's permissions, which list who may do what, and compares them to the SIDs in the token. Priya's group `Payroll-Team` is on the list with read and write access, so the kernel opens the file. If an attacker's script running as a different user made the same request, the SIDs would not match, and the kernel would answer "access denied". The next lessons explain what the accounts and permissions in that comparison look like.

### Protections built around the kernel

A working identity and permission system is the core of OS security, but modern systems add several layers around it, in the spirit of the defence in depth you met in the first module. **Auditing** records security events such as sign-ins, failed sign-ins and permission changes, so defenders can investigate later. Windows writes them to the Security event log, and Linux writes to files such as `/var/log/auth.log` on Debian and Ubuntu or `/var/log/secure` on Red Hat family systems, and to the systemd journal. A **host firewall**, such as Windows Defender Firewall or `ufw` and `firewalld` on Linux, decides which network connections may reach the machine.

**Disk encryption** protects data if the laptop is lost: BitLocker on Windows and LUKS on Linux scramble the disk so that it is unreadable without the key. **Secure Boot** is a firmware feature that checks the digital signature of the boot software, so a tampered boot loader is refused before the OS starts. Finally, **mandatory access control** adds rules that even the owner of a file cannot override. SELinux, which Red Hat family systems use, and AppArmor, which Ubuntu uses, confine each program to the few files and actions it needs. Windows has a related feature called **integrity levels**, which stops a low-trust process such as a browser tab from writing to higher-trust files.

None of these is switched on or configured perfectly by default on every system. They are what a security reviewer checks, and they are why the same laptop can be a hard target in one company and an easy one in another.

### In practice

You start any review of a machine by asking what identity the OS sees. On Windows, `whoami /groups` lists the groups in your token, and `whoami /priv` lists your privileges. Typical output is trimmed here:

```powershell
PS C:\> whoami
northwind\priya
PS C:\> whoami /groups
GROUP INFORMATION
Group Name                           Type             SID
==================================== ================ ==============================================
Everyone                             Well-known group S-1-1-0
BUILTIN\Users                        Alias            S-1-5-32-545
NORTHWIND\Payroll-Team               Group            S-1-5-21-3623811015-3361044348-30300820-1120
Mandatory Label\Medium Mandatory Level Label          S-1-16-8192
```

The last line is the integrity level. `Medium` is normal for a standard user, and a process that shows `High` is running elevated. On Linux, `id` prints the numeric identity:

```bash
$ id
uid=1000(priya) gid=1000(priya) groups=1000(priya),100(users)
```

If a standard employee's output shows membership of `Administrators` on Windows, or of `sudo` or `wheel` on Linux, you have found something to question. To see the audit trail, Windows records a successful sign-in as event ID 4624 and a failed one as 4625, which you can search in Event Viewer or with `Get-WinEvent`. On Linux, `sudo journalctl -u ssh --since today` shows today's SSH sign-in activity, and the service is named `sshd` on Red Hat family systems.

### Common mistakes

- Believing the OS is secure by default and needs no review. Defaults favour convenience, and a firewall, disk encryption or Secure Boot may be off or misconfigured on a new machine.
- Treating antivirus as the only protection. It is one layer. If the identity and permission settings are wrong, antivirus cannot make up for them.
- Confusing authentication with authorisation. Signing in proves who you are. It does not mean you may open every file.
- Assuming a program cannot harm the system because it is "just a user program". It can do everything its user can, which on an administrator account is almost everything.

### Key ideas

- The kernel runs in privileged kernel mode and controls hardware, memory and processes. Everything else runs in user mode and asks the kernel through system calls.
- Process isolation gives each process a private address space, so one program cannot read or change another's memory.
- Every request is judged against an identity. Authentication proves who you are, and authorisation decides what you may do.
- Windows records identity as SIDs in an access token that also lists groups and privileges. Linux uses UIDs and GIDs, with UID 0 for root.
- Auditing, host firewalls, disk encryption, Secure Boot and mandatory access control add layers around the kernel's checks.

### Key terms

- **Kernel**: the core of the OS, which controls hardware, memory and processes.
- **User mode**: the restricted processor mode in which ordinary programs run.
- **System call**: a request from a program to the kernel to do something on its behalf.
- **Process**: a running program with its own memory.
- **Authentication**: proving who you are.
- **Authorisation**: deciding what an identity may do.
- **SID**: a Windows security identifier, the unique value for a user or group.
- **Access token**: on Windows, the record of a user's SID, groups and privileges attached to their processes.
- **UID and GID**: the numbers Linux uses for users and groups.
- **Mandatory access control**: rules enforced by the OS that a file's owner cannot override, such as SELinux or AppArmor.

## Lesson 2: Accounts, privileges and least privilege

Suppose Priya at Northwind Finance opens an email attachment that turns out to be malware. What happens next depends less on the malware than on the account Priya is signed in with. If she is a standard user, the malware can touch her own files and little else. If she is a local administrator, it can switch off the antivirus, install itself permanently and read every user's data on the machine. The account is the thing the attacker inherits. This lesson explains the kinds of accounts an operating system has, how privileges are raised and lowered, and the principle that decides how accounts should be set up: least privilege. By the end you should be able to look at a list of accounts on a laptop and say which ones carry more power than they should.

### The kinds of accounts on a system

Every operating system distinguishes between accounts that can change the system and accounts that can only use it. A **standard account**, also called an unprivileged account, can run programs and edit its own files, but it cannot install software for everyone, change system settings or read other people's private files. An **administrator account** on Windows, and the **root** account on Linux, can do almost anything, including changing security settings and viewing any file.

Windows sorts users into groups, and being in the local `Administrators` group is what makes someone an administrator. Windows also creates a built-in account called `Administrator` when it is installed. It is disabled by default on client versions of Windows, but on a badly built image someone may have enabled it and given it a weak password. On Linux, root is the account with user ID 0. Most distributions leave root's password locked and let named people act as root briefly through `sudo`, which you will see in a moment.

The third kind is the **service account**: an account that exists for a program rather than a person. Databases, backup software and scheduled tasks all need an identity to run under, and it is bad practice to run them as a person. Windows has built-in service identities such as `LocalSystem`, `LocalService` and `NetworkService`, and administrators can create their own. On Linux, services usually run as dedicated users such as `www-data` or `postgres`, whose shell is set to `/usr/sbin/nologin` so nobody can sign in as them. Service accounts matter to security because they often have broad access, are not tied to a person who would notice something odd, and have passwords that nobody changes for years. Attackers look for them for exactly those reasons.

### Why privilege decides the damage

A program runs with the permissions of the account that started it, as the previous lesson showed. So whatever an attacker does, they start with the privileges of the account they compromised. An attacker who runs malicious code on Priya's standard account gets her rights. To go further they need **privilege escalation**: a way to gain more rights than they were meant to have, for example by exploiting an unpatched flaw or by finding an administrator password in a script. Every extra step the attacker must take is a chance for a control to stop them, which is the idea behind the attack stages you studied in the second module.

This is why running as an administrator all day is a poor habit even for administrators. Administrators click links and open attachments like everyone else. If the account that reads email can also reconfigure the server, one mistake gives the attacker everything. The remedy is not to trust people more carefully but to give each account less power, so that a mistake on that account cannot do much.

### Least privilege

**Least privilege** means giving every account only the access it needs for its job, and no more, for no longer than it needs it. It is one of the most important ideas in security, and you will meet it again in almost every module. Look at the diagram and follow how the same compromised account causes small damage when its rights are narrow and large damage when they are wide.

{{visual:least-privilege}}

In practice, least privilege shows up as a handful of habits. Give people standard accounts for everyday work, and give administrators a separate account used only for administration, so the account that browses the web is never the account that can change the domain. Put users in groups that match their role, such as `Payroll-Team`, and grant access to groups instead of to people, which makes it easy to review. Give service accounts only the folders and rights their program needs, never "domain admin" because it was easier. Use one account per person. A shared account called `finance` hides who did what, so the audit log cannot tell you whether Priya or her colleague deleted a record.

The principle also applies over time. Accounts of people who have left, test accounts and accounts created for a one-off project should be disabled or removed. Group memberships collect over the years as people change roles, a problem called privilege creep, so privileged groups need a regular review where an owner confirms each member still needs access.

### Raising privileges safely: UAC and sudo

Even a standard user sometimes needs to do an administrative task, such as installing a printer driver. Operating systems handle this with controlled elevation, so a person works at low privilege and gains high privilege for one task.

On Windows this is **User Account Control (UAC)**. When a user who belongs to the Administrators group signs in, Windows gives them two tokens: a normal one with the administrator rights stripped out, and a full one. Programs start with the stripped-down token. When a program needs the full rights, Windows shows a prompt asking for confirmation, and only if the user agrees does that program run with the full token. A standard user sees a prompt asking for an administrator's name and password instead. The prompt is the control: it stops software from using administrator rights without anyone noticing, so UAC should not be turned down to "never notify".

On Linux the equivalent is **sudo**. A user types `sudo` before a command, the system checks the rules in `/etc/sudoers`, asks for the user's own password, and then runs only that command as root. Each use is logged, usually in `/var/log/auth.log` or `/var/log/secure`, so there is a record of who ran what. An administrator edits the sudoers file with `visudo`, which checks the syntax before saving, because a broken file can lock everyone out. Rules can be narrow: a rule can let a helpdesk group restart one service and nothing else.

### In practice

Reviewing a new laptop image starts with listing who holds administrator rights. On Windows, list the members of the local Administrators group:

```powershell
PS C:\> Get-LocalGroupMember -Group "Administrators"

ObjectClass Name                      PrincipalSource
----------- ----                      ---------------
User        LAPTOP-014\Administrator  Local
User        LAPTOP-014\imagebuild     Local
Group       NORTHWIND\Domain Admins   ActiveDirectory
```

The built-in `Administrator` is expected, and `Domain Admins` is normal on a domain-joined machine. A local account called `imagebuild` is suspicious: it looks like a leftover from building the image. Find out who uses it. If nobody does, disable it, which is reversible, before you consider deleting it:

```powershell
Disable-LocalUser -Name "imagebuild"
```

Next, check local accounts and whether they are enabled with `Get-LocalUser | Select-Object Name, Enabled, PasswordLastSet`. An enabled account whose password was never set or has not changed since the image was built is a finding.

On Linux, check who may use sudo and who has signed in recently. The group is `sudo` on Debian and Ubuntu and `wheel` on Red Hat family systems:

```bash
$ getent group sudo
sudo:x:27:priya,jmensah
$ last -n 5
```

The first command prints the group's members, which here are Priya and a colleague called jmensah. Ask whether a payroll clerk really needs sudo. If not, remove the membership. `sudo -l` shows what the current user may run through sudo.

### Common mistakes

- Working as an administrator all day because it is more convenient, or disabling UAC to stop the prompts.
- Leaving default, test or departed users' accounts enabled, especially accounts with passwords nobody has changed.
- Giving an application domain or root rights when it only needs one folder.
- Sharing one account between several people, which makes the audit log useless.
- Running a review once and never again, so privilege creep slowly rebuilds the problem.

### Key ideas

- A program runs with the rights of the account that started it, so a compromised account hands the attacker exactly that account's power.
- Standard accounts can use the system. Administrator and root accounts can change it, so they should be rare and used only when needed.
- Service accounts run software, not people. Give them minimal rights and review them.
- Least privilege means giving the minimum access needed, through groups and separate administrator accounts, and reviewing it regularly.
- UAC on Windows and sudo on Linux raise privileges for one task and leave a record.

### Key terms

- **Standard account**: an account that can use the system but not change it for everyone.
- **Administrator and root**: the accounts with full control on Windows and Linux.
- **Service account**: an account used by software rather than a person.
- **Least privilege**: giving only the access needed.
- **Privilege escalation**: gaining more rights than were intended.
- **Privilege creep**: access that builds up as people change roles and nobody removes it.
- **UAC**: Windows User Account Control, a prompt before elevation.
- **sudo**: a Linux command that runs another command with elevated rights and logs it.

## Lesson 3: File permissions on Windows and Linux

Northwind Finance keeps payroll files in a shared folder called `Payroll` on a file server, and a copy of this year's reports on each payroll clerk's laptop. The firm has three kinds of people: the payroll team who must edit these files, managers who may read the reports, and everybody else, who must not see them at all. Permissions are the mechanism that turns that sentence into something the operating system enforces. Wrong permissions are one of the most common causes of data exposure, usually because someone made access too wide to get past an error. This lesson teaches how Windows and Linux each describe who may do what to a file, how to read what you find, and how to set permissions that follow least privilege. By the end you should be able to review a shared folder and say who can change it and who should not be able to.

### What a permission is

Every permission answers one question: may this identity perform this action on this object? The identity is a user or group, the object is a file or folder, and the action is something like reading or changing. The operating system keeps that information with the object itself, so when a program asks to open a file the kernel can look up the answer. You saw the first half of this in the first lesson, where the kernel compared the SIDs in Priya's token to the file's permissions. Now you will see what is on the file's side of that comparison.

Windows and Linux store the information differently. Windows attaches a list of rules to each file called an **access control list (ACL)**, and each rule in it is an **access control entry (ACE)**. Linux stores a fixed owner, a fixed group, and three sets of rights on the file. Windows is more flexible, and Linux is simpler to read.

### Permissions on Windows with NTFS

On an NTFS disk, each file and folder has an ACL. One ACE might say that the group `Payroll-Team` is allowed Modify, and another that `Managers` is allowed Read. The common rights are Full Control, Modify (read, change and delete), Read & Execute, List Folder Contents, Read and Write. You should give people the smallest of these that does the job. Full Control also lets someone change the permissions themselves, so very few people should have it.

An ACE can also be a **Deny**. Windows checks explicit Deny entries before explicit Allow entries, so a Deny wins over an Allow for the same person. That makes Deny powerful and dangerous. If you deny the group `Everyone` you lock out administrators too. In most cases it is clearer to simply not grant the access at all.

Most ACEs are not written on each file by hand. They are **inherited**: a new file takes its ACL from the folder that holds it. If the `Payroll` folder grants `Payroll-Team` Modify and passes it down, every file created inside gets that permission automatically. This saves work, but it also means a careless change to a top-level folder spreads to everything below it. You can break inheritance on a subfolder when its content needs different rules.

Shared folders add a second layer. A folder shared over the network has **share permissions** as well as NTFS permissions, and a person gets the more restrictive of the two. A common practice is to keep the share permissions wide, for example Change for `Authenticated Users`, and to control real access with strict NTFS permissions, so there is one place to review. Do not rely on share permissions alone, because they do not apply to someone using the computer directly.

### Permissions on Linux

Linux gives every file one **owner**, one **group**, and three sets of rights: for the owner, for the group, and for everyone else. Each set can include **read (r)**, **write (w)** and **execute (x)**. Run `ls -l` and you see all of this in one line:

```
-rw-r----- 1 priya finance 2048 Dec 21 09:14 report.txt
```

Read the first column in four parts. The first character is the type: `-` for a file and `d` for a directory. The next three, `rw-`, are the owner's rights: Priya can read and write. The next three, `r--`, are the group's rights: members of `finance` can read. The last three, `---`, are everyone else's rights: none. The following columns give the owner, group, size and date.

The same rights can be written as numbers. Read is 4, write is 2 and execute is 1, and you add them for each set. So `rw-` is 4 + 2 = 6, `r--` is 4 and `---` is 0, which gives `640`. When you run `chmod 640 report.txt` you set exactly that. You can also use letters: `chmod g-w report.txt` takes write away from the group. `chown priya:finance report.txt` changes the owner and group, and changing an owner needs root.

On a directory the letters mean something slightly different. Read lets you list the names inside, write lets you create and delete files inside, and execute, which is also called search, lets you open the directory and reach things inside it. Without `x` on a directory, nobody in that set can reach the files within, even if the files themselves are readable. Newly created files get default permissions from the **umask**. The common default of 022 produces files with 644 and directories with 755, which lets everyone on the system read them, so it is worth knowing before you save something private.

### Special permissions you should recognise

Linux has a few extra bits that deserve extra attention. **Setuid** on a program makes it run with its owner's rights instead of the user's. The `passwd` command needs it, because an ordinary user must be able to update the protected password file. You can spot it as an `s` in the owner's execute position, for example `-rwsr-xr-x`. This is useful and dangerous, because if a setuid program owned by root has a flaw, a normal user can use it to become root. Review the list of setuid programs on a system and ask about any you do not recognise.

The **sticky bit** on a shared directory such as `/tmp` lets everyone write there, but only the owner of a file can delete or rename it. You will see it as a `t` at the end, as in `drwxrwxrwt`. It is the correct way to have a world-writable directory.

### Applying least privilege to files

Put the two systems together with the Payroll folder. The rule is the same on both. Create groups that match roles, put people in the groups, and grant permissions to the groups, never to individual users. The payroll team group gets read and write. The managers group gets read only. Nobody else gets anything. When Priya moves to another department, you move her out of the group, and every file follows. This is far easier to review than hundreds of individual entries, and it matches the least privilege idea from the previous lesson.

Pay special attention to secrets. Configuration files holding passwords, API keys and private keys should be readable only by the account that needs them. A private SSH key with permissions that are too open will make the SSH client refuse to use it, which is a rare example of a tool enforcing the rule for you.

### In practice

On Windows, `icacls` shows and changes ACLs. Here is the review of a folder:

```powershell
PS C:\> icacls C:\Data\Payroll
C:\Data\Payroll BUILTIN\Administrators:(OI)(CI)(F)
                NT AUTHORITY\SYSTEM:(OI)(CI)(F)
                NORTHWIND\Payroll-Team:(OI)(CI)(M)
                Everyone:(OI)(CI)(R)
```

Read each line as identity and rights. `(F)` is Full Control, `(M)` is Modify and `(R)` is Read. `(OI)` and `(CI)` mean the entry is inherited by files and subfolders inside. The last line is the finding: `Everyone` can read the payroll folder. Remove that entry, then check the result:

```powershell
icacls C:\Data\Payroll /remove Everyone
```

On Linux, check sensitive files first. On Ubuntu `/etc/shadow`, which stores password hashes, should not be readable by ordinary users:

```bash
$ ls -l /etc/shadow
-rw-r----- 1 root shadow 1432 Dec 18 10:02 /etc/shadow
```

Only root and the `shadow` group can read it. Next, look for files that anyone can write, which are often a sign of a quick fix gone wrong, and list setuid programs to compare against what you expect:

```bash
find /srv/data -type f -perm -o+w
find / -xdev -type f -perm -4000 2>/dev/null
```

The first command finds regular files under `/srv/data` with the write bit set for others. The second searches the root filesystem for setuid files, and `2>/dev/null` hides permission errors.

### Common mistakes

- Running `chmod 777` to cure a "permission denied" error. It lets everyone read, write and run the file. Find which user or group needs access and grant exactly that.
- Granting `Everyone` or `Authenticated Users` access in the NTFS permissions of a sensitive folder, which includes every account in the domain.
- Setting permissions on individual files and users instead of on folders and groups, which nobody can review.
- Using Deny entries freely, which makes it hard to see why someone cannot reach a file.
- Forgetting that share permissions and NTFS permissions both apply.

### Key ideas

- A permission says which identity may perform which action on which object.
- Windows uses ACLs of ACEs with rights such as Read, Modify and Full Control, inherited from parent folders. An explicit Deny overrides an Allow, and share and NTFS permissions both apply.
- Linux gives each file an owner, a group and rights r, w and x for owner, group and others, written as numbers such as 640.
- Setuid and the sticky bit are special bits that need extra attention.
- Grant access to groups, give only what each role needs, and keep secrets readable only by the account that needs them.

### Key terms

- **ACL**: a list of who may do what to an object.
- **ACE**: a single entry in an ACL.
- **Inheritance**: permissions passed from a folder to the items inside it.
- **Owner**: the account that controls a file's permissions.
- **chmod and chown**: Linux commands that change permissions and ownership.
- **umask**: the default permissions mask for new files on Linux.
- **setuid**: a Linux bit that runs a program with its owner's rights.
- **Sticky bit**: a bit on a directory that stops people deleting each other's files.

## Lesson 4: Services, processes and the attack surface

When IT builds the new Northwind Finance laptop image, the installer adds far more than Priya will ever use: a print service, a remote desktop service, a file-sharing service, sample software from the laptop maker and a few tools a technician added during testing. Each one is a program that is running, or ready to run, and each is a possible way in. Security people call the total of all those ways in the **attack surface**: every point where an attacker could reach a system or send it something to process. This lesson explains what services and processes are, how to see which ones are running and listening, and how to shrink the attack surface in a safe, controlled way. By the end you should be able to list what is running on a laptop and decide, with reasons, which items should be switched off.

### Processes and services

You already know that a process is a running program. Many are started by a person, like the browser. Others run in the background without anyone signed in. On Windows these are **services**, and on Linux they are **daemons**, often also just called services. A service starts when the computer boots, or when something asks for it, and waits for work. Examples are a print spooler, a web server, a database, the Windows Update service and the SSH server that lets administrators connect remotely.

Each service has a **start type**. On Windows it is Automatic (starts at boot), Manual (starts when needed) or Disabled (cannot start). On Linux, systemd manages services and each is either enabled (starts at boot) or disabled. Each service also runs under an account, which the previous lesson called a service account. A service running as `LocalSystem` on Windows or as `root` on Linux has the full power of the machine. If an attacker finds a flaw in that service, they get that power. The same flaw in a service running as a limited account gives them far less, so always ask which identity a service uses.

### Why every service adds risk

A running service is code, and all code contains mistakes. When a service listens for connections from the network, anyone who can reach it can send it input, and a mistake in how it handles unusual input may become a vulnerability. The more services a machine runs, the more code there is to get wrong, the more settings there are to configure incorrectly and the more patches there are to keep up with. A service you do not use gives you no benefit and all the risk.

A real example is the Windows Print Spooler service. In 2021 a flaw nicknamed PrintNightmare, tracked as CVE-2021-34527, let attackers run code through the spooler. Many servers had the spooler running even though they never printed anything, so disabling it removed the exposure entirely. This is the heart of reducing the attack surface: if the system does not need a feature, turn it off, because a feature that is off cannot be attacked.

### Ports: where services listen

A network service waits for connections on a **port**, a number from 1 to 65535 that identifies which program on the machine should receive the traffic, much like an apartment number in a building. SSH usually listens on port 22, a web server on 80 and 443, and Windows file sharing on 445. A service is "listening" when it is waiting for incoming connections on its port. The listening address matters too. If a service listens on `127.0.0.1`, only the machine itself can reach it. If it listens on `0.0.0.0` or `::`, which mean all addresses, anyone who can route to the machine can try to connect, unless a firewall stops them.

This is why a list of listening ports is one of the most useful things to read in a security review. Each line shows a place where the machine accepts input, which program owns it, and whether the network can reach it. A port you cannot explain is a question to answer before the image is released.

### Hardening: reducing risk step by step

**Hardening** means changing a system's configuration to make it harder to attack. A hardening pass usually removes or disables what is not needed, such as unused services, unneeded software and sample accounts. It closes ports the machine does not need, changes insecure defaults and applies a documented secure setup. That documented setup is called a **baseline**. Rather than invent one, organisations adopt a recognised baseline such as the **CIS Benchmarks** from the Center for Internet Security, or Microsoft's own security baselines, and then adjust it for their needs. A baseline gives you a checklist and a reason for every item, which also makes the work repeatable across 200 laptops.

Hardening needs care, because services depend on each other. Disabling a service another application needs causes an outage, and the person who gets the blame is the one who disabled it. A safe approach has four steps. First, identify the service and what it does. Second, find out whether anything depends on it: Windows shows dependencies on the Dependencies tab of the service's properties, or with `Get-Service -Name Spooler -DependentServices`, and on Linux `systemctl list-dependencies --reverse` does the same job. Third, test the change on a lab or pilot machine. Fourth, apply it, note what you changed and keep a way to undo it. Disabling is easier to undo than uninstalling, so start there.

### Knowing what normal looks like

You can only spot something unexpected if you know what is expected. A server that runs a web application should have a web server, a database and the management tools, and nothing else. Writing down the expected services and ports for each kind of machine gives you a reference. When a scan later shows a new listening port or an unfamiliar process, you can compare it with that record and notice immediately.

Attackers also hide where programs start automatically, because anything that runs at boot or sign-in survives a restart. On Windows that includes services, scheduled tasks, startup folders and registry Run keys. On Linux it includes systemd units, cron jobs and shell start-up files. A review of a new image should look at those places too, not only at running services. Microsoft's free Autoruns tool lists most Windows autostart locations in one view.

### In practice

On the laptop image, start with what is running and what is listening. On Windows:

```powershell
PS C:\> Get-NetTCPConnection -State Listen |
>>   Select-Object LocalAddress, LocalPort, OwningProcess |
>>   Sort-Object LocalPort

LocalAddress LocalPort OwningProcess
------------ --------- -------------
::                 135           1048
0.0.0.0            445              4
0.0.0.0           3389           1288
127.0.0.1         6942           5512
```

Port 135 is the RPC endpoint mapper and 445 is Windows file sharing, both normal. Port 3389 is Remote Desktop, and it is listening on all addresses. A standard staff laptop has no need for it, so that is a finding. To find the program behind a process ID, use `Get-Process -Id 1288`, and to find the service use `Get-CimInstance Win32_Service | Where-Object ProcessId -eq 1288`. If Remote Desktop is not needed, disable the service and the firewall rule that allows it, and note it in your report. A stop and disable of the print spooler on a machine that does not print looks like this:

```powershell
Stop-Service -Name Spooler
Set-Service -Name Spooler -StartupType Disabled
```

On Linux with systemd:

```bash
$ systemctl list-units --type=service --state=running
$ sudo ss -tulpn
Netid State  Local Address:Port Process
tcp   LISTEN 0.0.0.0:22        users:(("sshd",pid=812,fd=3))
tcp   LISTEN 0.0.0.0:631       users:(("cupsd",pid=701,fd=7))
tcp   LISTEN 127.0.0.1:5432    users:(("postgres",pid=944,fd=5))
```

The output above is trimmed to the useful columns. In `ss -tulpn`, `t` and `u` show TCP and UDP, `l` shows listening sockets only, `p` shows the owning process, and `n` keeps numbers instead of names. The `cupsd` line is the printing service, listening on all addresses. If this machine never prints, disable it. PostgreSQL on `127.0.0.1` is reachable only from the machine itself, which is the correct setting for a local database.

```bash
sudo systemctl disable --now cups
```

The `--now` option stops the service immediately as well as stopping it from starting at boot. After any change, run the listing again and confirm that the port has gone and that the applications people use still work.

### Common mistakes

- Disabling services without checking what depends on them, then causing an outage.
- Leaving test or demonstration software on production machines.
- Ignoring a listening port because "nothing uses it". Find out which program opened it and why.
- Hardening one machine by hand and forgetting to apply the same baseline to the others.
- Checking only running services and forgetting scheduled tasks, cron jobs and other autostart places.

### Key ideas

- The attack surface is every way an attacker could reach or send input to a system. Each running service, open port and installed program adds to it.
- Services and daemons run in the background, often as powerful accounts, and often listen on network ports.
- A service listening on all addresses can be reached from the network. One listening on 127.0.0.1 can only be reached locally.
- Hardening removes what is not needed and applies a baseline such as a CIS Benchmark. Check dependencies and test first, so disabling a service does not cause an outage.
- Know what is normal for each type of machine so you can notice what is not, including programs that start automatically.

### Key terms

- **Attack surface**: all the ways a system can be reached or abused.
- **Service and daemon**: a background program, called a service on Windows and a daemon on Linux.
- **Port**: a number identifying which program receives network traffic on a machine.
- **Listening**: waiting for incoming connections on a port.
- **Hardening**: reducing risk by configuring and trimming a system.
- **Baseline**: a documented secure configuration to compare against.
- **CIS Benchmark**: consensus hardening guidance published by the Center for Internet Security.
- **Autostart**: any place where a program is set to start by itself at boot or sign-in.

## Lesson 5: Updates and patching basics

Every program has mistakes in it, and some of those mistakes are security flaws. When a flaw is found, the vendor writes a fix and releases it as a **patch**, which is an update that corrects a specific problem. The trouble for Northwind Finance is the time between the fix being published and the fix being installed on all 200 laptops. During that time the flaw is public knowledge, and attackers read the same announcements defenders do. Unpatched systems remain one of the most common ways attackers get in, which is why this lesson closes the module. You will learn how a vulnerability becomes an attack, how to judge which patches matter most, how a careful patching process works, and how to check a machine's patch state with commands. By the end you should be able to report on the update status of a laptop and explain what should happen next.

### Why a known flaw is dangerous

Consider the timeline of one flaw. A researcher or an attacker discovers it. The vendor investigates and publishes a fix, along with a description of the flaw so that customers know how urgent it is. From the moment that description appears, an attacker can compare the fixed software with the old version to learn exactly what changed, and then write code that abuses the flaw. Such code is called an **exploit**. Within days, sometimes hours, exploits for serious flaws appear in attacker tools. Any machine that has not yet applied the patch is now open to an attack that anybody can copy.

This is the first module's idea of a vulnerability meeting a threat. The vulnerability is the unpatched flaw, and patching removes it. Patching is therefore one of the cheapest and most effective controls there is. It is also easy to neglect, because it is routine work, it can break things and nobody notices when it succeeds.

### Learning about updates and judging urgency

Vendors publish fixes in two ways. Microsoft releases security updates for Windows on a monthly rhythm, on the second Tuesday of the month, commonly called Patch Tuesday, and issues out-of-band fixes when something cannot wait. Linux distributions publish updates through their **package repositories**, which are servers that hold the software, and a system downloads updates when you ask or on a schedule. Applications, browsers and firmware have their own update channels as well.

Vulnerabilities are given public identifiers so everyone can talk about the same flaw. A **CVE** (Common Vulnerabilities and Exposures) identifier looks like `CVE-2021-34527`: the year it was assigned and a number. Each vulnerability also gets a **CVSS** score from 0 to 10 that describes how serious it is. Scores of 9.0 to 10.0 are Critical, 7.0 to 8.9 High, 4.0 to 6.9 Medium and 0.1 to 3.9 Low; a score of 0.0 means no impact.

A score is a guide, not the whole answer. Two more questions help you decide what to patch first. Is the flaw being used in real attacks? The US agency CISA publishes the Known Exploited Vulnerabilities (KEV) catalogue, a list of flaws that attackers are actively using, and anything on it deserves fast action. And how exposed is the affected machine? A flaw in a service that listens to the internet is more urgent than the same flaw on a machine that is not reachable from outside. Combine severity, evidence of exploitation and exposure, and you can put a patch queue in a sensible order.

### A patching process that does not break things

Installing a patch changes a working system, and a bad patch can cause an outage, so patching has a process. It has six stages, which you should be able to describe at an interview.

1. **Inventory.** You cannot patch what you do not know exists. Keep a list of every machine, operating system and important application, with an owner.
2. **Find out.** Watch vendor announcements for the software on your list.
3. **Test.** Install the update first on a small group of machines, or a test copy, and check that the business applications still work.
4. **Deploy.** Roll the update out in stages, starting with low-risk groups, so that a problem affects a few machines and not all of them.
5. **Verify.** Confirm that the update installed and that the machine rebooted if needed. A patch that was approved and never installed protects nobody.
6. **Roll back if needed.** Know how to remove an update or restore a snapshot before you start.

Different machines suit different approaches. Laptops and desktops generally take updates automatically, because delay costs more than the small risk of a faulty patch. Servers usually have a maintenance window, a time agreed with the business when a restart is acceptable. Something has to be responsible for each class, which is why the inventory matters most.

### How updates reach machines

On Windows, a single laptop can get updates straight from Microsoft through Windows Update. An organisation with hundreds of machines usually manages them centrally, using a product such as Windows Update for Business, Microsoft Intune or Windows Server Update Services (WSUS). Microsoft has deprecated WSUS, meaning it adds no new features, but still supports it and ships security updates for it, so you will meet it in many existing networks. These tools let administrators approve updates, put machines into test and production rings, and see which machines have not installed them.

On Linux the package manager does the work. On Debian and Ubuntu, `apt update` refreshes the list of what is available, and `apt upgrade` installs it. On Red Hat family systems, `dnf` does both jobs. Both families can install security updates automatically, using `unattended-upgrades` on Debian and Ubuntu, or `dnf-automatic` on Red Hat systems.

Some updates only take full effect after a restart, because the old version of a file is still in use until then. A machine with a pending restart is still vulnerable, and many "patched" machines are not. Always check for a pending reboot as part of verification.

### Software that no longer gets patches

Every product has a **lifecycle**, and at the end the vendor stops releasing fixes. This is called **end of life** or end of support. Windows 10, for example, reached the end of support on 14 October 2025. A system past that date still runs, but every new flaw stays open for ever. Options are to upgrade, to buy extended support where the vendor sells it, or, as a last resort, to isolate the system on a network where it cannot be reached from the machines that matter and document the risk. The same applies to firmware on routers, printers and other devices, which people often forget because they are not computers in the ordinary sense.

### In practice

For the laptop image review, start by recording the OS version and the recently installed updates:

```powershell
PS C:\> Get-ComputerInfo | Select-Object OsName, OsVersion
OsName                          OsVersion
------                          ---------
Microsoft Windows 11 Pro        10.0.26100

PS C:\> Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 3
Source    Description     HotFixID    InstalledBy      InstalledOn
------    -----------     --------    -----------      -----------
LAPTOP-014 Security Update KB5048667  NT AUTHORITY\SYSTEM 12/11/2026
```

Look at the date of the latest update. If it is months old, the image is missing patches. `Get-HotFix` lists only some kinds of update, so also open Settings, then Windows Update, to see whether anything is pending. Record what you checked and the date, because patch status changes daily.

On Debian and Ubuntu:

```bash
sudo apt update
apt list --upgradable
cat /var/run/reboot-required 2>/dev/null
```

The first command refreshes the package lists, the second shows installed packages with a newer version available, and the third prints a message if the system needs a restart. If the list is long, apply it with `sudo apt upgrade` in a test first. On Red Hat family systems, `sudo dnf check-update` lists what is available. It exits with code 100 when updates exist, which is normal, and `sudo dnf upgrade` installs them.

### Common mistakes

- Delaying updates indefinitely because "it works". The machine keeps working until someone exploits it.
- Patching without testing or a rollback plan, which turns a security task into an outage.
- Forgetting systems that are not on the usual list, such as old servers, printers, network equipment and laptops that are rarely on the network.
- Treating a patch as done when it is installed, and not checking for the restart it needs.
- Using the CVSS score as the only guide, and ignoring whether the flaw is already being exploited.

### Key ideas

- Once a fix is published, the flaw becomes public and attackers write exploits, so unpatched machines are at risk.
- CVE identifiers name vulnerabilities and CVSS scores their severity from 0 to 10. Also weigh whether the flaw is being exploited and how exposed the machine is.
- A patching process has inventory, finding out, testing, staged deployment, verification and a way to roll back.
- Windows machines update through Windows Update or a central tool. Linux uses the package manager and repositories.
- A pending restart means the machine may still be vulnerable, and software past end of life gets no fixes at all.

### Key terms

- **Patch**: an update that fixes a flaw.
- **Exploit**: code that takes advantage of a vulnerability.
- **CVE**: a public identifier for a specific vulnerability.
- **CVSS**: a scoring system for the severity of vulnerabilities, from 0 to 10.
- **Patch management**: the process of finding, testing and installing updates.
- **Patch Tuesday**: the second Tuesday of the month, when Microsoft releases security updates.
- **Package repository**: a server holding software that a Linux package manager installs.
- **End of life**: when a vendor stops providing updates for a product.
