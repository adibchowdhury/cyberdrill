# Module 3: Operating System Security Basics

Every application, file and user account sits on top of an operating system, so the operating system's security settings decide how much damage a mistake or an attacker can do. This module covers how an operating system enforces security, how accounts and privileges work, how file permissions work on Windows and Linux, how services and processes create an attack surface, and why updates matter. Commands are shown for checking and hardening systems you administer. Run them only on machines you own or are authorised to manage, and preferably in your lab.

## Lesson 1: How operating systems enforce security

An operating system (OS) sits between programs and the hardware. It decides which program may use which resource, and which user may open which file.

### Key ideas
- The **kernel** is the core of the OS. It runs with the highest privilege and controls memory, devices and processes. Ordinary programs run in **user mode** and ask the kernel for access through system calls.
- **Process isolation** gives each process its own memory, so one program cannot read or change another's data directly.
- Every action is checked against the **identity** of whoever is acting. The OS needs to know who you are (**authentication**) and then what you may do (**authorisation**).
- Windows tracks identities with **security identifiers (SIDs)** and uses **access tokens** that list a user's SID, group memberships and privileges. Linux uses numeric **user IDs (UIDs)** and **group IDs (GIDs)**.
- **Auditing** records security-relevant events, such as logons and permission changes, so defenders can investigate later.
- Built-in protections differ by system, but you will meet ideas such as a host firewall, disk encryption (BitLocker on Windows, LUKS on Linux), secure boot and mandatory access control tools (SELinux or AppArmor on Linux).

### In practice
- See who you are and which groups you belong to. On Windows:

```powershell
whoami /groups
whoami /priv
```

- On Linux:

```bash
id
```

- These commands show the identity the OS uses when it decides what you may do.

### Common mistakes
- Believing the OS is secure by default and needs no review. Defaults are a starting point and are often tuned for convenience.
- Treating antivirus as the only protection. It is one layer among several.

### Key terms
- **Kernel**: the core of the OS, which controls hardware and processes.
- **Process**: a running program.
- **Authentication**: proving who you are.
- **Authorisation**: deciding what an identity may do.
- **Access token**: on Windows, the record of a user's identity, groups and privileges.

## Lesson 2: Accounts, privileges and least privilege

Accounts are how people and programs get access. The privileges attached to each account decide how much harm a compromise of that account can cause.

### Key ideas
- **Standard (unprivileged) accounts** can do everyday work. **Administrator accounts** on Windows and the **root** account on Linux can change almost anything, including security settings.
- **Least privilege** means giving each account only the access it needs to do its job, and no more. If a least-privilege account is compromised, the damage is limited.
- **Service accounts** run applications and scheduled tasks. They often have broad access and rarely have their passwords changed, which makes them valuable targets, so give them minimal rights.
- Administrators should use separate accounts for administration and for daily work such as email and browsing.
- On Windows, **User Account Control (UAC)** asks for confirmation before a program runs with administrator rights. On Linux, **sudo** lets an authorised user run one command with elevated rights and records it in the log.
- Remove or disable accounts that are no longer needed, and review who is in privileged groups regularly.
- Shared accounts hide who did what. Use one account per person where possible.

{{visual:least-privilege}}

### In practice
- List local administrators on Windows:

```powershell
Get-LocalGroupMember -Group "Administrators"
```

- Disable an account that should no longer be used:

```powershell
Disable-LocalUser -Name "olduser"
```

- On Linux, see who may use sudo (the group is `sudo` on Debian and Ubuntu, `wheel` on Red Hat family systems) and review recent logins:

```bash
getent group sudo
last -n 10
```

### Common mistakes
- Working as an administrator all day because it is more convenient.
- Leaving default or unused accounts enabled.
- Giving an application domain or root rights when it only needs access to one folder.

### Key terms
- **Least privilege**: giving only the access needed.
- **Privilege escalation**: gaining more rights than were intended.
- **Service account**: an account used by software rather than a person.
- **UAC**: Windows User Account Control, a prompt before elevation.
- **sudo**: a Linux command that runs another command with elevated rights.

## Lesson 3: File permissions on Windows and Linux

Permissions decide who can read, change or run each file. Wrong permissions are a common cause of data exposure.

### Key ideas
- **Windows (NTFS)** uses **access control lists (ACLs)**. Each entry (ACE) grants or denies rights such as Read, Write, Modify or Full Control to a user or group. Permissions are normally inherited from the parent folder. An explicit **Deny** overrides an Allow.
- **Linux** uses an owner, a group and everyone else, each with **read (r)**, **write (w)** and **execute (x)** rights. Numeric form uses 4 for read, 2 for write and 1 for execute, so `640` means the owner can read and write, the group can read and others have no access.
- Assign permissions to **groups** rather than individual users, so access follows roles and is easier to review.
- Apply least privilege to files too. Most files need no more than read access for most people.
- Special Linux bits such as **setuid** make a program run with its owner's rights, which is why unexpected setuid files deserve review.
- Sensitive files, such as configuration files with passwords or private keys, should be readable only by the account that needs them.

### In practice
- View and change permissions on Windows:

```powershell
Get-Acl C:\Data\Payroll | Format-List
icacls C:\Data\Payroll
```

- View and change permissions on Linux:

```bash
ls -l /etc/shadow
chmod 640 report.txt
chown alice:finance report.txt
```

- Find world-writable files in a directory you manage, which are often worth a closer look:

```bash
find /srv/data -type f -perm -o+w
```

### Common mistakes
- Running `chmod 777`, which lets everyone read, write and run a file, to fix a "permission denied" error. Find the correct owner and group instead.
- Granting Everyone or Authenticated Users access on Windows shares.
- Setting permissions on individual files rather than folders and groups.

### Key terms
- **ACL**: a list of who may do what to an object.
- **Inheritance**: permissions passed from a folder to its contents.
- **Owner**: the account that controls a file's permissions.
- **setuid**: a Linux bit that runs a program with its owner's rights.

## Lesson 4: Services, processes and the attack surface

The **attack surface** is every way an attacker could reach a system. Each running service, open port and installed program adds to it.

### Key ideas
- A **service** (Windows) or **daemon** (Linux) is a program that runs in the background, often starting at boot and often listening on a network port.
- Every extra service is more code that can contain flaws, and more configuration that can be wrong. Removing what is not needed is called **reducing the attack surface**.
- **Hardening** means configuring a system more securely: disable unused services, remove unneeded software, close unnecessary ports, change default settings and apply a recognised baseline such as the **CIS Benchmarks**.
- A service's **account** matters. A service that runs as SYSTEM or root has far more power than one running as a limited account.
- Know what normal looks like for a system. You can only spot an unexpected process, service or listening port if you know what should be there.
- Features that start automatically at boot or logon are also places where malicious software can hide, so review them.

### In practice
- List running services and listening ports on Windows:

```powershell
Get-Service | Where-Object Status -eq 'Running'
Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess
```

- Stop and disable a service you have confirmed is not needed:

```powershell
Stop-Service -Name Spooler
Set-Service -Name Spooler -StartupType Disabled
```

- On Linux with systemd:

```bash
systemctl list-units --type=service --state=running
ss -tulpn
sudo systemctl disable --now cups
```

- Test changes on a lab or non-production system first, because disabling a service another application needs causes an outage.

### Common mistakes
- Disabling services without understanding what depends on them.
- Leaving test or demonstration software installed on production servers.
- Ignoring listening ports because "nothing uses them". Find out what opened each one.

### Key terms
- **Attack surface**: all the ways a system can be reached or abused.
- **Service / daemon**: a background program.
- **Hardening**: reducing risk by configuring and trimming a system.
- **Baseline**: a documented secure configuration to compare against.
- **CIS Benchmark**: consensus hardening guidance published by the Center for Internet Security.

## Lesson 5: Updates and patching basics

A **patch** is a software update that fixes a flaw, including security vulnerabilities. Unpatched systems are one of the most common ways attackers get in, because the flaw and often an exploit are public.

### Key ideas
- Vendors publish fixes on a schedule and sometimes urgently. Microsoft releases security updates monthly (commonly called Patch Tuesday, the second Tuesday of the month). Linux distributions publish updates through their package repositories as they are ready.
- Vulnerabilities are catalogued with **CVE** identifiers, and severity is scored with the **CVSS** score. Severity is a guide. Also consider whether the flaw is being actively exploited and how exposed the system is.
- A patching process has steps: keep an **inventory** of systems and software, learn about new updates, **test** on a small group, **deploy** in stages, **verify** and keep a way to roll back.
- Patch the operating system, applications, browsers, firmware and network devices. Software no longer supported by its vendor gets no fixes and needs replacing or isolating.
- Patching sometimes requires a reboot to take effect, and a pending reboot means the system may still be vulnerable.
- Automatic updates suit workstations well. Servers usually need scheduled maintenance windows and testing.

### In practice
- Check recently installed updates on Windows, and the OS version:

```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 10
Get-ComputerInfo | Select-Object OsName, OsVersion
```

- Update a Debian or Ubuntu system and review what is pending:

```bash
sudo apt update
apt list --upgradable
sudo apt upgrade
```

- On Red Hat family systems use `sudo dnf check-update` and `sudo dnf upgrade`.
- For the module project, record the build's patch level and note any missing updates with the date you checked.

### Common mistakes
- Delaying updates indefinitely because "it works". Unpatched systems stay vulnerable.
- Patching without testing or a rollback plan.
- Forgetting systems that are not on the usual list, such as old servers, printers and appliances.

### Key terms
- **Patch**: an update that fixes a flaw.
- **CVE**: a public identifier for a specific vulnerability.
- **CVSS**: a scoring system for the severity of vulnerabilities.
- **Patch management**: the process of finding, testing and installing updates.
- **End of life**: when a vendor stops providing updates for a product.
