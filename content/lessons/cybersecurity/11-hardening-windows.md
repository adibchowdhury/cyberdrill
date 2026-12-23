# Module 11: Hardening Windows

A fresh Windows install is built to be easy to use, not locked down. Hardening is the work of reducing what an attacker can use: fewer admin rights, fewer open doors, stronger defaults and logs that show what happened. This module explains what hardening and baselines are, how to control accounts and UAC, how security and audit policy work, how to set up BitLocker, the firewall and Defender, and how to check a machine against a baseline and record the result. Every command here is for machines you own or administer, ideally a lab VM first.

## Lesson 1: What hardening means and why baselines help

Imagine you are the new security technician at a small accounting firm, Northwind Accounting, with 40 Windows laptops. A colleague set up each laptop by hand over three years. One has the Guest account switched on, one has no disk encryption, one has file sharing enabled "for a project in 2022", and nobody can say which is which. If one laptop is stolen or infected, you cannot tell how bad the damage is likely to be. Hardening, and the baselines that make it repeatable, are the answer to that mess. By the end of this lesson you should be able to explain what hardening is, why a baseline beats doing it from memory, and where baselines come from.

### What hardening is

Hardening means changing a system's configuration so that an attacker has less to work with and a mistake does less harm. The phrase for "what an attacker has to work with" is the **attack surface**: every way into the machine. It includes open network ports, programs that listen for connections, installed software, enabled accounts, features nobody uses and settings that are weaker than they need to be.

A new Windows installation is tuned for convenience. It ships with features a finance workstation never needs, and the defaults aim to make things work rather than to make things safe. Hardening starts from a simple question: what does this machine have to do? A finance workstation has to run the accounting software, the office suite, a browser and email. Anything beyond that is a candidate for removal or tightening. A feature that is switched off cannot be attacked, and an account that does not exist cannot have its password guessed.

Hardening works in layers, which later lessons in this module cover one by one: who can sign in and with what rights, what the system records, whether the disk is encrypted, what traffic is allowed in, and what stops malware. No single setting makes a machine safe, but every one removes an option from an attacker.

### Why doing it by hand fails

Back at Northwind, the technician's first instinct is to walk to each laptop and fix what looks wrong. Two problems appear quickly. First, people forget steps, so laptop 7 and laptop 23 end up different even though the same person hardened them. Second, there is no definition of "done". Is a laptop with BitLocker on but the Guest account enabled hardened? Without an agreed answer, every technician decides for themselves.

A **security baseline** solves both. It is a documented, agreed set of settings for one type of machine, for example "Northwind finance laptop". It turns the vague wish to be secure into a checklist with exact values: Guest disabled, Windows Firewall on for all profiles, BitLocker on the system drive, no more than one named local administrator. Because it is written down, you can apply it the same way every time, and you can test a machine against it and get a clear pass or fail on each line.

### Where baselines come from

You rarely write a baseline from nothing. Several organizations publish them, and you start from one.

| Source | What it is | Typical use |
| --- | --- | --- |
| CIS Benchmarks | Consensus guidance from the Center for Internet Security, written by volunteers from industry and government | Businesses of any size |
| Microsoft security baselines | Settings Microsoft recommends, shipped in the Microsoft Security Compliance Toolkit | Windows environments, especially with Group Policy or Intune |
| DISA STIGs | Security Technical Implementation Guides from the US Defense Information Systems Agency | US government and contractors |

The CIS Benchmarks come in two profiles. **Level 1** contains settings that are broadly safe and unlikely to break things. **Level 2** adds stricter settings with a higher chance of affecting how software behaves, meant for machines handling more sensitive data. For Northwind, Level 1 is the sensible place to start.

A published baseline is a starting point, not an order. Different jobs need different settings, and a strict setting can stop an application working. So the process is: choose a baseline that matches the role, apply it to a small **pilot group** of machines first, watch for breakage, and only then roll it out. Where a setting cannot be applied, you record an **exception**: the setting, the reason, the person who owns the risk, and ideally a review date. An exception that is written down is a decision. One that is not written down is just an unexplained gap.

### How baselines are applied and kept

A baseline only helps if every machine ends up matching it and stays that way. This is a **configuration management** task. Rather than clicking through settings on each laptop, you apply them centrally through Group Policy (a Windows feature that pushes settings from a domain controller to many computers), through Microsoft Intune (a cloud service that manages devices), or through a script that you can run again.

Central application matters for the second problem too. Settings **drift**: a technician changes something to fix a printer, an installer alters a setting, a user finds a workaround. Months later the machine no longer matches the baseline and nobody noticed. If the settings are applied by policy, Windows reapplies them regularly and corrects most drift on its own. For anything policy does not cover, you re-check on a schedule.

Hardening also includes removing things. Uninstall software nobody uses. Turn off optional Windows features and server roles the machine does not need. Delete accounts that were shared or belong to people who left. Stop services that start automatically but serve no purpose. Each removal shrinks the attack surface directly, and it makes the machine easier to understand.

### In practice

Northwind's technician starts by writing down what the baseline says and what each laptop actually has. A hardening record has one row per setting, so anyone can see the gap at a glance:

```text
Setting                     Baseline   Current   Reason
Local admins                1 named    4         Limit privilege
Disk encryption (C:)        On         Off       Protect lost laptops
Windows Firewall (Public)   On         On        Block inbound by default
```

Read it left to right. Local admins shows a real problem: the baseline allows one named administrator, but this laptop has four, so three need to be justified or removed. Disk encryption is off, which matters because a lost laptop could be read by anyone. The firewall row already matches, so no action is needed. Each mismatch becomes a task with an owner, and the "Reason" column explains why the setting exists, which stops someone loosening it later without understanding the effect.

### Common mistakes

- Applying a baseline to production without a pilot and breaking a line-of-business application.
- Hardening once and never rechecking, so settings drift back.
- Changing settings with no record of why, so nobody can defend or reverse them later.

### Key ideas

- Hardening reduces the attack surface: open ports, running services, installed software, enabled accounts and weak settings.
- A baseline is a documented, testable set of settings for one machine type, which makes hardening repeatable and checkable.
- CIS Benchmarks (Level 1 and Level 2), Microsoft security baselines and DISA STIGs are common starting points.
- Pilot first, record exceptions with an owner and a reason, and treat a baseline as a starting point.
- Apply settings centrally through Group Policy, Intune or a script so drift can be corrected.

### Key terms

- **Hardening**: reducing attack surface through configuration.
- **Attack surface**: every way an attacker could get into or act on a system.
- **Baseline**: an agreed, testable set of settings for a machine type.
- **CIS Benchmark**: a published, consensus hardening guide with levels.
- **Drift**: a machine moving away from its baseline over time.
- **Exception**: a documented, accepted deviation from the baseline.

## Lesson 2: Windows accounts, UAC and local admin control

At Northwind, a bookkeeper named Priya opens an email attachment that turns out to be malicious. What happens next depends mostly on one thing: what rights Priya's account has. If she is a standard user, the malware can damage her own files but struggles to change the system or reach other machines. If she is a local administrator, the same attachment can install software, switch off protection and steal saved credentials. Most serious Windows compromises become serious at the moment the attacker gains administrator rights, so controlling who is an administrator is one of the most valuable hardening steps. This lesson covers the principle, the accounts Windows creates, the prompt that guards elevation, and a tool that stops one stolen password working everywhere.

### Least privilege

The guiding rule is **least privilege**: every account gets only the rights its task needs, and no more. For most people that means working as a **standard user**, who can run programs and change their own files and settings but cannot install drivers, change system settings or modify other users' data.

Administrators still exist, because machines need maintenance. The safer arrangement is separate accounts. The person who works as `priya` all day also has an admin account, say `priya-adm`, that she uses only for administrative tasks. If malware runs while she reads email as `priya`, it does not inherit admin rights. Putting her everyday account into the Administrators group "to save time" removes that protection, and it is one of the most common hardening failures.

### The accounts Windows creates

Every Windows machine has some accounts you did not create. The built-in **Administrator** account has full rights and a well-known name, which makes it a target. Microsoft's guidance is that it can be renamed or disabled when it is not needed, which makes it harder to attack, so keep it disabled unless a documented process needs it. The **Guest** account is meant for anonymous temporary access and should stay disabled, because an account that needs no password is an easy way in.

The deeper problem is passwords shared across machines. If every Northwind laptop has the same local administrator password, an attacker who steals it from one laptop can sign in to all forty. This kind of spreading, where one stolen credential unlocks many systems, is called lateral movement.

**Windows LAPS** (Local Administrator Password Solution) is the built-in fix in current Windows versions. It gives each machine a different, random password for its local admin account, changes it on a schedule, and stores it in Active Directory or Microsoft Entra ID, where only authorized staff can read it. A stolen password now works on one machine, for a limited time. Windows LAPS is a different product from the older, separately installed Microsoft LAPS (now called legacy LAPS), so check which one your environment uses before following a guide.

Finally, accounts accumulate. People leave, projects end, and service accounts outlive the software they were made for. Every enabled account nobody owns is an unlocked door, so review them regularly and disable or remove those that are no longer needed.

### How User Account Control works

Even an account that is an administrator does not need to use its power all the time. **User Account Control (UAC)** is the Windows feature that separates the two. When an administrator signs in, Windows gives them two **access tokens**, which are records of what a logged-in session may do. Programs normally start with the standard token, which has limited rights. When a program needs administrator rights, for example an installer, Windows shows an **elevation prompt**, and the program runs with the full token only if the administrator approves.

The benefit is that malware cannot quietly use administrator rights. It has to cause a prompt that the user sees and must accept. UAC has levels. The default for administrators asks for consent when a program outside Windows itself wants elevation. By default the consent and credential prompts appear on the **secure desktop**, a dimmed screen that only Windows processes can reach, so other programs cannot draw on it or click through it. That makes it harder for malware to fake or auto-approve the prompt. Stricter settings also ask administrators to type a password. Keep UAC on, keep the secure desktop setting enabled and use a strict setting. If prompts annoy people, fix the software that needs elevation to start, instead of turning UAC down.

### Auditing who is an administrator

Rights creep. Someone is added to the Administrators group for a one-off task and never removed. So you check the group on a schedule, and any member you cannot explain is a finding to investigate, not something to quietly delete. Before removing anyone, find out why they were added. A service might run under that account, or a support tool might depend on it, and removing it would stop that service. The safe order is to ask, confirm, remove, and then watch for complaints for a day or two, with a note of the change so that it can be put back.

### In practice

On Priya's laptop, you open PowerShell as administrator and look at who has admin rights:

```powershell
Get-LocalGroupMember -Group "Administrators"
```

`Get-LocalGroupMember` lists the members of a local group. Suppose the output shows `NORTHWIND\Domain Admins`, `LAPTOP07\Administrator` and `NORTHWIND\jsmith`. The first is expected. The third is a person, John Smith, who left the firm. After checking with the help desk ticket that no service uses the account, you remove him:

```powershell
Remove-LocalGroupMember -Group "Administrators" -Member "NORTHWIND\jsmith"
```

To see every local account and whether it is enabled, and to turn off Guest:

```powershell
Get-LocalUser | Select-Object Name, Enabled, LastLogon
Disable-LocalUser -Name "Guest"
```

`Select-Object` picks which columns to show. An enabled account with a `LastLogon` of two years ago is a good candidate to disable. From a plain command prompt, `net localgroup Administrators` shows the same group. Record what you changed and why, so the change can be reversed if something breaks.

### Common mistakes

- Making a person's everyday account an administrator "to save time".
- Reusing the same local admin password on every machine.
- Turning UAC down because the prompts are annoying, instead of fixing the software that needs it.
- Removing an account without checking what depends on it.

### Key ideas

- Least privilege: daily work as a standard user, with a separate admin account for admin tasks.
- Keep the built-in Administrator and Guest accounts disabled unless there is a documented need.
- Windows LAPS gives each machine a unique, regularly changed local admin password.
- UAC gives administrators a standard token by default and asks before elevating; keep it on and strict.
- Review the Administrators group and old accounts on a schedule, and check dependencies before removing anything.

### Key terms

- **Least privilege**: giving only the rights a task needs.
- **Standard user**: an account without administrator rights.
- **UAC**: the prompt that separates standard and elevated use.
- **LAPS**: automatic, unique local admin passwords per machine.
- **Elevation**: temporarily running with administrator rights.
- **Lateral movement**: using one stolen credential to reach other systems.

## Lesson 3: Security policy, audit policy and Group Policy for security

Two weeks after hardening Northwind's laptops, someone reports that a file server was accessed at 2 a.m. You open the Security event log to find out who, and it is nearly empty. Windows only records what its audit settings tell it to record, and nobody turned most of them on. This lesson covers the settings that govern passwords, lockouts and logging, and how Group Policy applies them to many machines at once. Policy decides what is allowed, and audit policy decides what leaves evidence, so you need both.

### Where security settings live

On a single computer, the **Local Security Policy** console (`secpol.msc`) holds the security settings. Three groups matter most. **Account policies** cover password rules and lockout rules. **Local policies** include the audit policy, user rights assignments (which accounts may do things like sign in remotely) and security options, a long list of individual switches. The console also reaches the firewall settings.

On a network with a domain, you do not walk to each machine. **Group Policy** stores the same settings in a **Group Policy Object (GPO)**, which you link to a group of computers or users. Windows applies the GPO at startup and sign-in and refreshes it in the background every 90 minutes by default, plus a random delay of up to 30 minutes. Settings from a GPO win over local settings. That is why changing something in `secpol.msc` on a domain machine often seems to "revert itself": the next refresh restored the GPO's value. Make the change in the GPO instead.

### Passwords and lockout

A **password policy** sets rules such as minimum length. For years the standard advice was complexity rules and forced changes every 90 days. Research showed this pushes people toward predictable patterns like `Summer2026!` followed by `Autumn2026!`. Current guidance in NIST Special Publication 800-63B recommends something different: a longer minimum length (15 characters when the password is the only factor, and at least 8 when it is only one part of multi-factor sign-in), checking new passwords against lists of passwords known to have been breached or commonly used, and no forced periodic change unless there is evidence of compromise. Multi-factor authentication helps more than any password rule, since a stolen password alone is no longer enough.

An **account lockout policy** slows guessing attacks over the network. It has three values: the **threshold** (how many failed attempts trigger a lockout), the **duration** (how long the account stays locked) and the **reset window** (how long before the failure count returns to zero). Choose them as a balance. A threshold of three means an attacker can deliberately lock any employee out, which is a denial-of-service. A threshold of 100 barely slows an attacker. Microsoft's security baselines treat a threshold of 10 as an acceptable starting point. If the threshold is above zero, the lockout duration must be at least as long as the reset window.

### What audit policy records

Audit policy decides which events Windows writes to the Security log. The modern approach is **Advanced Audit Policy Configuration**, which splits auditing into dozens of **subcategories**, such as Logon, Account Lockout, Process Creation, Security Group Management and File Share. For each, you choose to audit **success**, **failure**, both or neither. Your baseline names the ones to enable; turning on every subcategory floods the log with noise.

A few events are worth knowing by their numbers, because you will search for them constantly:

| Event ID | Meaning |
| --- | --- |
| 4624 | An account successfully logged on |
| 4625 | An account failed to log on |
| 4688 | A new process was created |
| 4732 | A member was added to a security-enabled local group |
| 4728 | A member was added to a security-enabled global group (domain groups only) |

Event 4625 tells you about guessing attempts. Event 4688, from the Process Creation subcategory, shows programs starting, which is how investigators reconstruct what malware did. It becomes far more useful once you also enable the policy **Include command line in process creation events**, because then each event shows the exact command typed, not just the program name.

### Other security options

The **Security Options** section holds many switches that close old weaknesses. A well-known example is **SMBv1**, an ancient version of the file-sharing protocol that is no longer needed on modern networks and was abused by major worms in 2017. Windows 11 and Windows Server 2019 to 2025 do not install it, and Windows 10 does not install it by default except in Home and Pro editions. Older machines and some upgrades may still have it, so a baseline checks it. Other options restrict anonymous enumeration of accounts and shares, and require stronger network authentication.

Audit settings also need somewhere to put the data. The Security log has a maximum size, and when it fills, older events are overwritten. If a busy server fills a default log in a few hours, an incident from last week is gone. Increase the size, and forward important events to a central log collector so a copy exists even if an attacker clears the local log. Later modules on logging cover this.

### In practice

At Northwind, check the current audit settings and enable logon auditing:

```powershell
auditpol /get /category:*
auditpol /set /subcategory:"Logon" /success:enable /failure:enable
```

`auditpol` is the command-line tool for audit policy. The first line shows every subcategory and whether success or failure is audited. The second turns on both for Logon. Next, see the password and lockout settings and check what policy has actually been applied:

```powershell
net accounts
gpupdate /force
gpresult /r
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol
```

`net accounts` shows the minimum password length and lockout threshold in force. `gpupdate /force` refreshes Group Policy now. `gpresult /r` lists which GPOs applied to this computer and user, which is how you find out whether a GPO is overwriting a local change. The last command prints `False` when SMBv1 is off, which is what you want. Before changing anything, save a copy of the current settings so you can compare afterwards:

```powershell
secedit /export /cfg C:\Temp\before.inf
```

### Common mistakes

- Setting complex rotation rules that push users toward predictable passwords.
- Enabling auditing everywhere with tiny logs, so the evidence is overwritten.
- Editing local policy on a domain machine, where a GPO silently overwrites it at the next refresh.
- Setting an account lockout threshold so low that an attacker can lock out any user on purpose.

### Key ideas

- Local Security Policy holds settings for one machine; Group Policy applies them to many, and a GPO overrides local settings.
- Current NIST guidance favours long passwords, breached-password checks and MFA over complexity rules and forced rotation.
- Lockout needs a threshold, duration and reset window that slow attackers without letting them lock out everyone.
- Advanced audit policy has subcategories with success and failure options; enable the ones the baseline names, and include the command line for process creation.
- Logs need enough size and a central copy, or the evidence disappears.

### Key terms

- **GPO**: a set of policy settings applied to computers or users.
- **Audit policy**: which events are written to the Security log.
- **Account lockout**: temporary block after repeated failed logons.
- **Event ID 4625**: a failed logon.
- **Event ID 4688**: a process was created.
- **SMBv1**: an obsolete file-sharing protocol that should be disabled.

## Lesson 4: BitLocker, Windows Firewall and Defender settings

Priya leaves her work laptop on a train. Three different risks are now in play. Whoever finds it can pull out the disk and read the files. Next time it is used, it will sit on public networks, where strangers can send it traffic. And at some point someone will download something malicious onto it. Windows has a built-in control for each: BitLocker for the lost device, Windows Defender Firewall for unwanted network traffic, and Microsoft Defender Antivirus for malware. This lesson explains what each does, how it fails, and how to check it.

### BitLocker: protecting data on a lost device

Without encryption, anyone with a stolen laptop can remove its drive, plug it into another computer and read every file, regardless of how strong the Windows password was. The password only protects Windows when Windows is running. **BitLocker** encrypts the entire volume, so the data on the disk is unreadable without the key.

The key needs to be stored somewhere. Most modern laptops have a **TPM** (Trusted Platform Module), a small chip that can hold keys and measure the boot process. BitLocker with a TPM releases the key only if the boot files are unchanged, so removing the disk, or tampering with the startup code, leaves the data locked. The user simply signs in and notices nothing. For higher assurance you add a **startup PIN** that must be typed before Windows loads, which defends against someone who steals a laptop that is switched off.

Every BitLocker setup also needs a **recovery key**, a 48-digit number that unlocks the volume if the normal route fails. That happens after a motherboard replacement, a firmware change or a forgotten PIN. If the recovery key is not stored anywhere safe, the data is gone for good. Store it in Active Directory or Microsoft Entra ID, where administrators can retrieve it, before you rely on BitLocker. Windows 11 encrypts with XTS-AES 128-bit by default; XTS-AES 256-bit is available by policy, and the method must be chosen before encryption begins.

One limit: BitLocker protects **data at rest**. Once a machine is on and unlocked, its data is readable by whatever runs on it. It does nothing against malware on a running system.

### Windows Defender Firewall: controlling network traffic

A **firewall** filters network traffic according to rules. Windows Defender Firewall works in two directions: **inbound** traffic arriving at your machine and **outbound** traffic leaving it. By default it blocks inbound connections that no rule allows, and allows outbound.

It keeps three **profiles**, and Windows picks one according to the network the machine is on: **Domain** (the company network), **Private** (a trusted home network) and **Public** (cafés, airports, trains). Each profile has its own settings. Public should be the strictest, since you know least about who else is on that network. Keep all three profiles turned on with inbound blocked by default, and open only what a specific program needs.

When something does not work, there is a temptation to turn the firewall off "to test". That removes protection for every program, and it often gets forgotten. The correct fix is a narrow allow rule: one program or one port, in the profiles that need it.

### Microsoft Defender Antivirus

**Microsoft Defender Antivirus** is the malware protection built into Windows. Its key features are **real-time protection**, which scans files and processes as they are used; **cloud-delivered protection**, which checks unknown files against Microsoft's up-to-date analysis; and **tamper protection**. Tamper protection stops anything, including malware and a user with local admin rights, from turning off those settings. Many attacks begin by disabling antivirus, so tamper protection closes a favourite step.

Defender also offers **attack surface reduction (ASR) rules**, which block specific risky behaviours rather than specific files, such as Office applications launching child processes or scripts downloading and running executables. Because a rule can block legitimate behaviour, run each one in **audit mode** first, which only logs what would be blocked, then switch it to block after reviewing the log.

**Exclusions** tell Defender not to scan something. Sometimes they are necessary, but a broad exclusion, such as a whole drive or the Downloads folder, hands attackers a place to put malware that is never scanned. Keep exclusions as narrow as possible and review them. If a non-Microsoft antivirus product is the main one, Defender Antivirus on a Windows client normally turns itself off, and it can switch itself back on if the other product stops protecting. **Passive mode**, where Defender stays installed but does not act as the main antivirus, is available mainly on devices onboarded to Microsoft Defender for Endpoint, and on Windows Server you set it yourself. Either way its settings still exist, so you should know and record what they are.

### In practice

Start by reading state before changing anything. For BitLocker on Priya's laptop:

```powershell
manage-bde -status C:
Get-BitLockerVolume
```

Both show whether the volume is encrypted, the method used, and the protectors. If the status says `Fully Decrypted`, enable BitLocker with a TPM protector and then add a recovery password:

```powershell
Enable-BitLocker -MountPoint "C:" -EncryptionMethod XtsAes256 -TpmProtector
Add-BitLockerKeyProtector -MountPoint "C:" -RecoveryPasswordProtector
```

This needs a TPM or a policy that allows other protectors, and may need a restart. Make sure the recovery password is backed up, for example to Entra ID, before you consider the job done. For the firewall and Defender:

```powershell
Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction
Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled True
Get-MpComputerStatus | Select-Object AMServiceEnabled, RealTimeProtectionEnabled, IsTamperProtected
```

The first command shows each profile, whether it is on, and what inbound traffic does by default; you expect `Block`. The second turns all profiles on. The last shows whether the antivirus service, real-time protection and tamper protection are enabled; every value should read `True`. Test all of this on a lab VM first.

### Common mistakes

- Turning on BitLocker without backing up the recovery key.
- Disabling the firewall to "fix" a connection problem instead of adding a specific allow rule.
- Adding broad Defender exclusions (whole folders or drives), which attackers then use.
- Assuming disk encryption protects a machine that is switched on and unlocked. It protects data at rest only.

### Key ideas

- BitLocker encrypts a volume; with a TPM the key is released only on an unchanged boot, and a PIN adds assurance.
- Save the recovery key before relying on BitLocker.
- Windows Defender Firewall has Domain, Private and Public profiles; keep all on, inbound blocked, with narrow allow rules.
- Defender Antivirus gives real-time protection, cloud protection and tamper protection; test ASR rules in audit mode first and keep exclusions narrow.
- Check state with the `Get-` commands before and after every change.

### Key terms

- **BitLocker**: Windows full-volume encryption.
- **TPM**: a chip that stores keys and checks boot integrity.
- **Recovery key**: the backup way to unlock an encrypted volume.
- **Firewall profile**: Domain, Private or Public rule set chosen by network type.
- **Tamper protection**: stops security settings being turned off.
- **ASR rule**: a Defender rule that blocks a risky behavior.

## Lesson 5: Checking a machine against a baseline

A month after the Northwind project, the owner asks a fair question: "Are the laptops actually secure now?" A reply of "I applied the policy" is not an answer. Policies get linked to the wrong group, settings fail to apply, and users or installers change things afterwards. Hardening is only finished when you have measured what each machine really looks like and written the result down. This lesson shows how to check a machine against a baseline, how to judge the differences you find, and how to record them so someone else can trust the result.

### Compare, do not trust

The core rule is to read the real value from the machine. The policy you believe you applied is a claim; the setting actually in force is a fact. Suppose the baseline says Guest must be disabled. You do not conclude it is disabled because a GPO says so. You run a command that reports whether Guest is enabled, on that machine, today. Sometimes the two disagree, because the GPO is not linked to that group, the machine has not refreshed, or a local change was made.

### Tools for the check

A few tools cover most of the checks, and each reads a different area of settings. Built-in commands answer one question at a time and are good for a single laptop. The toolkit programs and scanners compare many settings at once and are better when you have dozens of machines. Use whichever fits the size of the job.

| Tool | What it shows |
| --- | --- |
| `auditpol /get /category:*` | The audit policy actually in force |
| `secedit /export /cfg file.inf` | Local security settings written to a text file |
| `gpresult /r` | Which GPOs applied |
| `Get-` cmdlets such as `Get-LocalUser`, `Get-BitLockerVolume`, `Get-NetFirewallProfile`, `Get-MpComputerStatus` | The state of accounts, encryption, firewall and Defender |
| Policy Analyzer (Microsoft Security Compliance Toolkit) | Compares baseline files with local or GPO settings, side by side |
| LGPO.exe (Microsoft Security Compliance Toolkit) | Exports and applies local policy from the command line |
| CIS-CAT and similar scanners | Check a machine against a benchmark and report a score |

Scanners are fast across many machines, but their output still needs reading. A score of 87 percent says little until you know which 13 percent failed and what each failure could let an attacker do.

### Planning the check

Before you run anything, decide what you are checking against and which machines are in scope. Take the baseline for the role, for example the Northwind finance laptop baseline, and turn it into a list of questions that each have one measurable answer. "Is the system drive encrypted" can be answered with a command. "Is the laptop secure" cannot. Then pick a small, representative sample for the first pass, such as one laptop from each department, so that a mistake in the baseline shows up early and cheaply.

Run the check as an administrator, because several commands show less, or nothing, to a standard user. Run it on the machine itself or through a management tool you trust, and note the date and the machine name on every result. When a command fails or returns nothing, write that down as a finding of its own. A setting you could not read is not a pass. It is an open question that someone must answer.

### Judging each difference

Every setting that differs from the baseline is a **deviation**. Treat each one as exactly one of three things.

First, it is a **mistake to fix**: the setting should match the baseline, so you change it and check again. Second, it is an **accepted exception**: there is a real reason the machine needs the different value, such as an old accounting application that cannot run with a stricter setting. You record the reason, who accepted the risk and when it should be reviewed. Third, the **baseline itself is wrong for this role**: if ten machines have the same exception, the baseline probably needs changing, so you raise it with whoever owns the baseline instead of collecting exceptions forever.

Without that judgment, checking is just collecting red marks. The three-way split turns the results into decisions. It also keeps the work honest: it is tempting to label every awkward result an exception to finish quickly, but an exception needs a reason and an owner, and if you cannot name them, the setting is a mistake to fix.

Take an example from Northwind. The check shows that the accounting laptops still have the Public firewall profile allowing a legacy file-sharing rule. You ask the finance lead, who confirms that nobody uses the rule any more. That is a mistake to fix, so you remove the rule and run the check again. If instead she said the rule is needed for a scanner on the office network, you would restrict it to the Domain profile and record the exception with her name and a review date.

### Evidence and repeatability

An auditor, a manager or a colleague who inherits your work cannot see inside your head, and "all laptops compliant" proves nothing. **Evidence** is a command output or screenshot, dated and tied to a machine, that shows a setting's real state. Save the output of `manage-bde -status` as it was before, and again after the fix. Evidence also protects you: if something breaks later, it shows what you changed and when.

A check is a snapshot. Windows updates, new software and feature upgrades can alter settings, and people make changes. Run the check again after patching and after major changes, and on a regular schedule such as quarterly, so that drift is found by you before an attacker finds it.

### In practice

Checking Priya's laptop against the Northwind baseline, you find BitLocker off. Write the finding so that someone who was not there can act on it:

```text
Setting:    BitLocker on C:
Baseline:   On, TPM + recovery key saved
Found:      Off
Action:     Enabled 15 Dec, recovery key saved to Entra ID
Evidence:   manage-bde -status output attached
```

Each line has a job. "Setting" and "Baseline" say what was expected, "Found" says what was true when you looked, "Action" says what was done and when, and "Evidence" points to proof. Repeat this for every deviation, then finish with a short summary for the owner: 40 settings checked, 36 passed, 3 fixed, 1 open exception with a named owner and a review date. That is a result the owner can act on. If you cannot attach evidence for a line, it is not yet a result.

### Common mistakes

- Marking a setting as passed because the policy was linked, without reading the real value.
- Fixing everything silently and keeping no before-and-after evidence.
- Treating a benchmark score as the goal instead of the risk each setting reduces.

### Key ideas

- Read each baseline setting's real value from the machine, not from the policy you think you applied.
- Tools include `auditpol`, `secedit`, `gpresult`, `Get-` cmdlets, Policy Analyzer, LGPO.exe and benchmark scanners such as CIS-CAT.
- Every deviation is a fix, a documented exception with an owner, or a sign the baseline needs changing.
- Evidence is dated output or a screenshot; a claim without it will not satisfy an auditor.
- Re-run checks after patching, major changes and on a schedule.

### Key terms

- **Compliance check**: comparing actual settings with a baseline.
- **Deviation**: a setting that differs from the baseline.
- **Exception**: an accepted, documented deviation.
- **Evidence**: dated proof of a setting's state.
