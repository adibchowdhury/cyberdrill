# Module 60: Active Directory Security

Active Directory (AD) holds every account, group and computer in a domain, and the people who control it control everything else. Attackers know this. Once they have one powerful account, they can reach every server and every user. This module is about limiting that power. You will give people only the permissions their job needs, separate administration into tiers so one stolen password cannot unlock everything, protect the most valuable accounts, look for risky settings, and give administrators a safe place to work from.

## Lesson 1: Privilege delegation

Picture a company called Contoso with 800 staff and a help desk of six people. Every day someone forgets a password or locks their account. The quick fix is to make the help desk technicians Domain Admins, the most powerful group in the domain, so they can do anything. It works, and it is dangerous: now six more accounts can change Group Policy, read every file, create other administrators and delete the domain. If any one of those six is phished, the attacker owns the company. In this lesson you will learn how to give the help desk exactly the two abilities it needs and nothing else, and how to check that it worked.

### The idea of delegation

**Delegation** means giving a person or group specific permissions over a specific part of Active Directory. It is the practical form of the **principle of least privilege**: everyone gets the access their job needs and no more. Resetting passwords is a good example. It is a narrow permission, and it needs to apply only to ordinary staff accounts, not to the accounts of the people who run the domain.

To delegate, you have to understand where permissions live. Every object in AD, whether a user, a group or a container, has an **access control list (ACL)**, a list of entries that say who may do what to it. The container that groups objects is an **organizational unit (OU)**. Permissions on an OU are **inherited** by the objects inside it unless told otherwise, so a permission set once on the OU `Staff` applies to every user account in `Staff`, including ones created later. That is why the directory's layout matters. If staff accounts, workstations and servers are all mixed in one container, you cannot delegate on "the staff" without also covering everything else. A tidy structure, with one OU for staff, one for workstations and one for servers, makes delegation precise. Contoso's help desk then gets rights on `OU=Staff` only, and the server team gets rights on `OU=Servers` only, so each team can do its work and neither can touch the other's objects.

### Delegate to groups, at the smallest scope

Two habits make delegation maintainable. First, delegate to a **group**, never to individuals. Make a group called `HelpDesk`, give it the permissions, and add and remove people as they join and leave the team. If you gave permissions to six named users, you would have to find and remove them one by one when someone changes job, and months later nobody would remember who has what.

Second, delegate at the smallest scope that works. Letting `HelpDesk` reset passwords in `OU=Staff` is far safer than letting it do so across the whole domain, because the permission then cannot reach the OUs that hold administrators or servers.

### How to delegate

The **Delegation of Control Wizard** is the simple way. In Active Directory Users and Computers, right-click the OU, choose **Delegate Control**, pick the group, and choose a common task such as **Reset user passwords and force password change at next logon**. The wizard does nothing magical: it writes entries into the OU's ACL. You can write the same entries yourself with the command-line tool `dsacls`, which is useful when you want to repeat the delegation exactly or record it in a script.

One safeguard protects the powerful accounts. A delegated permission does not apply to members of the privileged groups, such as Domain Admins. A background process resets their permissions to a locked-down template (Lesson 3 explains how). This is deliberate. Without it, a help desk group that could reset passwords could also reset a Domain Admin's password and then sign in as that administrator, which would turn a limited permission into complete control.

### Reviewing delegation

Delegations accumulate. A permission given for a project three years ago still sits on the OU long after everyone has forgotten it. Make a habit of reading the ACLs on your key OUs and asking of each entry: who is this, why do they have it, and is it still needed? Anything without an answer is a candidate for removal. Run `dsacls` on the OU, or open its Security tab in Advanced mode, and look especially for entries that name individual users, entries for groups that no longer exist (they appear as bare security identifiers), and entries that grant more than the job needs. Write down what you removed, so that if something stops working you can put the entry back.

### In practice

- Create the group and add the technicians:

```powershell
New-ADGroup -Name "HelpDesk" -GroupScope Global -GroupCategory Security `
    -Path "OU=Groups,DC=corp,DC=example,DC=com"
Add-ADGroupMember -Identity "HelpDesk" -Members "tbrown","akhan"
```

`New-ADGroup` creates a global security group in the `Groups` OU. `Add-ADGroupMember` puts two technicians in it.

- Delegate password reset and account unlock on `OU=Staff` with `dsacls`:

```powershell
dsacls "OU=Staff,DC=corp,DC=example,DC=com" /I:S /G "CORP\HelpDesk:CA;Reset Password;user"
dsacls "OU=Staff,DC=corp,DC=example,DC=com" /I:S /G "CORP\HelpDesk:WP;lockoutTime;user"
```

`/G` grants a permission to the named group. `CA;Reset Password;user` grants the control-access right "Reset Password" on user objects, and `WP;lockoutTime;user` grants write access to the `lockoutTime` attribute, which is what unlocking an account changes. `/I:S` applies the entry to the objects below the OU rather than to the OU itself.

- Review what is delegated on the OU:

```powershell
dsacls "OU=Staff,DC=corp,DC=example,DC=com"
```

- Test as a help desk user: resetting a Staff user's password should work, and resetting a Domain Admin's password should be refused.

### Common mistakes

- Putting help desk staff in **Domain Admins** because it is the quick fix for "permission denied".
- Delegating to individual user accounts, so permissions are scattered and hard to audit.
- Delegating at the domain root instead of the OU the team actually manages.
- Never reviewing delegations, so permissions given for a past project stay forever.

### Key ideas

- Delegation gives a group narrow permissions on part of the directory, following least privilege.
- Permissions sit in ACLs and inherit down from OUs, so a clean OU layout makes precise delegation possible.
- Delegate to groups and to the smallest OU that works; use the wizard or `dsacls`.
- Privileged accounts are shielded from delegated permissions on purpose.
- Review delegations on a schedule.

### Key terms

- **Delegation**: granting limited AD permissions to a group over part of the directory.
- **Principle of least privilege**: giving only the access needed for the job.
- **OU (organizational unit)**: a container used to organise objects and apply delegation and policy.
- **ACL**: the list of permissions on an object.

## Lesson 2: Administrative tiering

Suppose Priya, an administrator at Contoso, signs in to her ordinary office PC with her Domain Admin account to check something quickly. Her PC is the kind of computer that opens email attachments and visits websites, so it is also the kind that gets infected. This lesson explains why that single sign-in is enough to give an attacker the whole domain, and how separating administration into tiers prevents it.

### Why signing in leaves something behind

When you sign in to Windows, the computer needs to prove who you are again and again, for example when you open a network share, without asking for your password each time. To do this it keeps something in memory: a hash of your password, a Kerberos ticket, or both. A **hash** is a fixed-length fingerprint computed from the password. The point is that the secret does not vanish when you stop using it. It stays in the memory of that computer until you sign out or restart, and sometimes longer.

An attacker who gets administrator rights on Priya's PC, perhaps through a malicious attachment opened by a colleague, can run a tool that reads those secrets out of memory. If Priya's Domain Admin credentials are there, the attacker simply uses them, and the domain is lost. This is **credential theft**, and this is the reason it matters which computers an administrator signs in to. The less trusted the computer, the more likely it is already compromised. A tool such as Mimikatz is the best-known example; defenders study it because they need to understand what an attacker with local administrator rights on a PC can read, and the answer is: anything that any signed-in user left in memory.

### The three tiers

**Administrative tiering** sorts systems and accounts by how much damage their compromise would cause, then forbids sign-ins from a higher level to a lower one. The classic model has three tiers.

**Tier 0** is everything that controls identity: domain controllers, the AD database, accounts such as Domain Admins and Enterprise Admins, and anything that can change them, such as certificate authorities and identity synchronisation servers. **Tier 1** is servers and applications: file servers, database servers, application servers and the administrators who manage them. **Tier 2** is user workstations and devices, and the support staff who work on them.

The rule runs in one direction. An account may sign in only to systems of its own tier, never to a lower tier. A Tier 0 account never signs in to a Tier 1 server or a Tier 2 PC, and a Tier 1 account never signs in to a workstation, because those machines are less protected and could leave its credentials where an attacker can read them. Look at the diagram and follow the allowed directions: control flows down from the more protected tiers, while sign-in credentials must never travel down.

{{visual:ad-tier-model}}

### Separate accounts for separate jobs

For the rule to work, no one can use a single account for everything. Each administrator has several accounts: a normal one for email and browsing, and a separate administrative account for each tier they work in. Priya might have `psharma` for daily work, `psharma-t1` for server work and `psharma-t0` for domain controllers. When she needs to fix a file server she signs in to it with `psharma-t1`. If her office PC is compromised, the attacker finds only `psharma`, which has no administrative power.

### Enforcing the tiers

Writing the rule in a document does not enforce it. You enforce it with Group Policy **User Rights Assignment**. On the computers of a lower tier you apply the settings **Deny log on locally**, **Deny log on through Remote Desktop Services** and **Deny access to this computer from the network** to the groups of the higher tiers. For example, the workstation OU gets a GPO that denies `Tier0-Admins` and `Tier1-Admins` from signing in, so even if Priya tries to use `psharma-t0` on a workstation, Windows refuses.

Microsoft now describes the same idea in the **enterprise access model**, which extends the tiers to cloud and Microsoft Entra ID. Tier 0 widens into the **control plane**, which covers all identity and access control, and what was Tier 1 and Tier 2 splits into management, workload, user access and application access pathways. The core principle is unchanged: keep control of the identity system separate from day-to-day work, and never let a higher-trust credential touch a lower-trust computer.

### In practice

- Create groups to hold the tier admin accounts:

```powershell
New-ADGroup -Name "Tier0-Admins" -GroupScope Global -GroupCategory Security `
    -Path "OU=Admin,DC=corp,DC=example,DC=com"
New-ADGroup -Name "Tier1-Admins" -GroupScope Global -GroupCategory Security `
    -Path "OU=Admin,DC=corp,DC=example,DC=com"
```

- Organise OUs by tier (for example `OU=Tier 1 Servers` and `OU=Workstations`), so a GPO can target each tier.
- In a GPO linked to the workstation OU, add `Tier0-Admins` and `Tier1-Admins` to **Deny log on locally** and **Deny log on through Remote Desktop Services**. Run `gpupdate /force` on a test workstation and confirm the sign-in is refused.
- Check whether a Tier 0 account has signed in anywhere it should not. Look at sign-in event 4624 in the Security logs of servers and workstations (module 59).

### Common mistakes

- Using one account for everything, including email, "just this once".
- Making a **Tier 1** admin a member of **Domain Admins** so they can fix a problem quickly.
- Writing the tier rules down but never enforcing them with deny policies.
- Forgetting that things which run as Tier 0, such as backup or monitoring software, also expose credentials on the servers they touch.

### Key ideas

- Sign-in leaves credentials in memory, so an administrator who signs in to a compromised PC gives away their account.
- Tier 0 is identity, Tier 1 is servers and applications, Tier 2 is workstations; accounts sign in only to their own tier.
- Each administrator has a separate account for each tier plus a normal account.
- Deny log on rights in Group Policy enforce the tiers; the enterprise access model carries the same idea to the cloud.

### Key terms

- **Administrative tier**: a level of trust used to separate admin accounts and systems.
- **Tier 0**: the systems and accounts that control the identity platform.
- **Credential exposure**: leaving a usable password hash or ticket where an attacker could take it.
- **Deny log on**: a user right that stops a group from signing in to a computer.
- **Enterprise access model**: Microsoft's broader successor to the tier model, covering cloud and identity planes.

## Lesson 3: Protected accounts and groups

Some accounts are so powerful that their compromise ends the game: the members of Domain Admins can do anything in the domain. Active Directory therefore guards them with a built-in mechanism that runs without anyone asking, and it also offers a group, Protected Users, that you can use to make credential theft harder. This lesson explains how the built-in protection works and why it sometimes surprises administrators, then shows how to use the optional protection safely.

### The groups AD protects automatically

Microsoft's documentation lists the accounts and groups that AD treats as protected. They include Account Operators, Administrator, Administrators, Backup Operators, Domain Admins, Domain Controllers, Enterprise Admins, Enterprise Key Admins, Key Admins, Krbtgt, Print Operators, Read-only Domain Controllers, Replicator, Schema Admins and Server Operators. The common thread is that membership gives control over the domain, the directory or its backups. Keep their membership as small as you can. Enterprise Admins and Schema Admins in particular should normally be empty until someone has a specific, temporary need.

### AdminSDHolder and SDProp

Remember that ordinary objects inherit permissions from the container they live in. If that were true for Domain Admins members, anyone with write access to the container could grant themselves control over those accounts, for instance by giving themselves the right to change a domain administrator's password. Protected objects are therefore handled differently.

AD keeps a template object called **AdminSDHolder** in the System container of every domain. It holds the permissions that protected accounts and groups should have. A process called **SDProp** runs by default every 60 minutes on the domain controller that holds the PDC Emulator role. It compares each protected account's permissions with AdminSDHolder's, overwrites any difference, switches off permission inheritance on the account, and sets the account's **adminCount** attribute to 1.

This explains a puzzle that confuses many administrators. You delegate password reset on an OU, and it works for every user except the administrators. You then edit the administrator's permissions by hand, and an hour later they snap back. Nothing is broken. SDProp is doing exactly what it is designed to do. If you really need a change on protected accounts, change AdminSDHolder, and understand that the change then applies to every protected account.

### Orphaned protected accounts

There is a side effect. When an account is removed from a protected group, SDProp stops managing it, but the `adminCount` attribute stays at 1 and the account's inheritance stays switched off. Such accounts are called **orphaned**. They no longer belong to a privileged group yet still behave oddly: delegations do not apply to them and their permissions are not what the OU says. Finding accounts with `adminCount` equal to 1 that are no longer in a protected group, and cleaning them up, is a routine hygiene task.

### Protected Users

**Protected Users** is a different kind of protection: a group you add accounts to, which then receive protections that cannot be switched off. Microsoft documents them in two parts. On the device where the member signs in, Windows does not cache the user's plain-text credentials or NTLM hash, Kerberos does not keep long-term keys after getting the initial ticket, and no cached verifier is created, so the account cannot sign in offline. On the domain controller, members cannot authenticate with NTLM, cannot use DES or RC4 in Kerberos (AES only), cannot use delegation, and cannot renew a ticket-granting ticket beyond its initial four-hour lifetime.

These protections need hosts running Windows 10, Windows 11 or Windows Server 2012 R2 or later with current updates, and a domain functional level of Windows Server 2012 R2 or later.

Because Protected Users removes escape hatches, you must test it. Microsoft gives two explicit warnings. Never add service accounts or computer accounts to the group: their passwords and certificates are always on the host, so there is no protection to gain, and the restrictions may break the service. And do not add members of Domain Admins or Enterprise Admins until you have tested that doing so will not lock them out, because the restrictions apply to them just as to anyone else. An account that has no AES keys, for example one whose password was last set long ago, will be unable to sign in, so reset the password first. Enable the **Authentication** event logs under Applications and Services Logs > Microsoft > Windows to see what fails and why.

### In practice

- List members of the most privileged groups, including nested ones:

```powershell
"Domain Admins","Enterprise Admins","Schema Admins" | ForEach-Object {
    Write-Output "== $_"
    Get-ADGroupMember -Identity $_ -Recursive | Select-Object SamAccountName, objectClass
}
```

`-Recursive` expands groups inside groups, so a hidden nested group does not escape you.

- Remove an everyday account from Domain Admins:

```powershell
Remove-ADGroupMember -Identity "Domain Admins" -Members "tbrown" -Confirm:$false
```

- Add a dedicated admin account to Protected Users, test its sign-in on a pilot, and then continue with others:

```powershell
Add-ADGroupMember -Identity "Protected Users" -Members "jsmith-t0"
```

- Find accounts flagged as protected, to catch orphans:

```powershell
Get-ADUser -Filter 'adminCount -eq 1' -Properties adminCount, MemberOf |
    Select-Object SamAccountName, Enabled, MemberOf
```

An account that appears here with no privileged group in `MemberOf` is a candidate orphan. Once you have confirmed it is not privileged, reset `adminCount` to 0 and re-enable inheritance on it.

### Common mistakes

- Leaving former admins in privileged groups, or the group filled by "temporary" membership that never ended.
- Adding a service account to Protected Users and breaking the service.
- Editing permissions on a protected account by hand and being surprised when they are reset within the hour.
- Ignoring `adminCount = 1` on accounts that no longer belong to a privileged group.

### Key ideas

- AD protects a fixed list of powerful groups and accounts automatically.
- SDProp copies AdminSDHolder's permissions onto them roughly hourly, sets `adminCount` to 1, and turns off inheritance, which is why delegations and manual edits do not stick.
- Orphaned accounts keep `adminCount` 1 after leaving a protected group and need cleaning up.
- Protected Users adds fixed credential protections, but needs testing and must never hold service or computer accounts.

### Key terms

- **AdminSDHolder**: the object whose permissions are applied to protected accounts.
- **SDProp**: the process that applies those permissions, roughly hourly.
- **Protected Users**: a group that applies stronger credential protections to its members.
- **adminCount**: an attribute set to 1 on accounts that SDProp has protected.
- **Orphaned account**: an account that left a protected group but still carries its protected settings.

## Lesson 4: Find risky AD configurations

Most Active Directory compromises do not use clever new exploits. They use ordinary settings that have been wrong for years: too many administrators, a forgotten service account with a weak password, an old account that nobody uses. A short, regular review finds a great deal. This lesson teaches the six checks that find the most, what makes each one risky, and how to turn each into a PowerShell query you can run in a few minutes.

### Too many privileged accounts and stale accounts

The first check is the simplest: count the members of Domain Admins. In a small company the right number is often two or three, plus a break-glass account. If it is twenty, ask why each is there. Every one is an account whose theft ends in the loss of the domain, so every unnecessary one is risk with no benefit.

The second is **stale accounts**: users who left, disabled accounts that were never deleted, and enabled accounts that have not signed in for months. An attacker likes them because nobody is watching them, and no real owner will notice odd activity. Use the `LastLogonDate` attribute as a guide, but treat it as rough, since it is replicated between domain controllers only approximately.

### Weak password settings

Two account flags show up in reviews. **PasswordNeverExpires** means the password never has to change, so a stolen password is useful for ever. **PasswordNotRequired** means the account may have an empty password. Some service accounts legitimately have the first, but each one should be a known, documented exception with a strong password, ideally replaced by a group managed service account (module 51), which gets a long random password that AD changes for you. Review both flags with the same question: who owns this account, what does it run, and when was the password last changed? An answer of "nobody knows" means the account should be investigated before anything else.

### Roasting attacks

The next two checks catch accounts that can be attacked offline by any user in the domain. Both rely on the fact that Kerberos, by design, gives encrypted material to anyone who asks, and an attacker can try to guess the password offline without causing a single failed sign-in or alert.

**Kerberoasting** targets accounts with a **service principal name (SPN)**, the name that identifies a service to Kerberos. Any domain user can request a service ticket for any SPN, and the ticket is encrypted with a key derived from the service account's password. An attacker requests tickets, takes them away and tries passwords until one decrypts. A weak password on a service account, especially one with high privileges, is a serious risk. The defence is long random passwords, group managed service accounts and AES encryption (module 57).

**AS-REP roasting** is the same idea for accounts where Kerberos pre-authentication is turned off (the `DoesNotRequirePreAuth` flag). Pre-authentication makes a client prove it knows the password before the domain controller replies. Without it, an attacker can ask for the reply for any such account and attack it offline. Turning pre-authentication back on is the fix, after you test that the old system depending on it can cope.

### Delegation and tools

**Unconstrained delegation** is a setting that lets a computer or account keep a copy of the ticket of every user who connects to it, so it can act as them anywhere. If that computer is compromised, the attacker collects the tickets of everyone who has connected, perhaps including an administrator. Domain controllers have it by design. Nothing else should.

Free community tools such as **PingCastle** and **Purple Knight** scan a domain for these and many other issues and produce a scored report. They are useful as a second opinion, and they are for domains you are authorised to assess. Running an assessment tool against someone else's domain without permission is an attack, not an audit.

### Turning findings into fixes

A finding list with no owners and no dates does not get fixed. For each item, record who owns it, what the fix is, how you will test it and when it will be done. Do the work in order of risk: first the findings an attacker could use today, such as a privileged service account with an SPN and an old password, then the housekeeping. Also decide in advance what you will do when a fix might break something, such as disabling an account that a scheduled task secretly uses: check first, disable rather than delete, and keep a way back.

### In practice

- Count the members of Domain Admins:

```powershell
(Get-ADGroupMember -Identity "Domain Admins" -Recursive).Count
```

- Find enabled accounts that have not signed in for 90 days:

```powershell
$cutoff = (Get-Date).AddDays(-90)
Get-ADUser -Filter 'Enabled -eq $true' -Properties LastLogonDate |
    Where-Object { $_.LastLogonDate -lt $cutoff } |
    Select-Object SamAccountName, LastLogonDate
```

This calculates the date 90 days ago, reads every enabled user with their last sign-in, keeps those older than the cutoff and shows them. Accounts that have never signed in show an empty date and are not caught by the comparison, so review those separately.

- Find user accounts with an SPN (Kerberoasting candidates):

```powershell
Get-ADUser -Filter 'ServicePrincipalName -like "*"' -Properties ServicePrincipalName, memberOf |
    Select-Object SamAccountName, ServicePrincipalName
```

- Find accounts without Kerberos pre-authentication, and computers trusted for delegation:

```powershell
Get-ADUser -Filter 'DoesNotRequirePreAuth -eq $true' | Select-Object SamAccountName
Get-ADComputer -Filter 'TrustedForDelegation -eq $true' | Select-Object Name
```

Expect domain controllers in the last list. Anything else needs a reason.

### Common mistakes

- Treating one scan as a finish line. New problems appear every week.
- Disabling a stale account without checking whether a service or scheduled task uses it.
- Fixing a finding with no plan to test, such as turning on pre-authentication for an account an old system depends on.
- Running assessment tools against a domain you do not have permission to test.

### Key ideas

- Check the size of privileged groups, stale accounts, passwords that never expire or are not required, SPN accounts, accounts without pre-authentication and unconstrained delegation.
- Kerberoasting and AS-REP roasting let any user attack passwords offline; strong random passwords, gMSAs and AES reduce the risk.
- Each finding needs an owner, a test plan and a date.
- Only assess domains you are authorised to test.

### Key terms

- **SPN (service principal name)**: the name that identifies a service for Kerberos.
- **Kerberoasting**: requesting tickets for service accounts to crack their passwords offline.
- **AS-REP roasting**: the same idea for accounts without pre-authentication.
- **Unconstrained delegation**: a setting that lets a server keep the tickets of the users who connect to it.
- **Stale account**: an account that is unused, abandoned or belongs to someone who has left.

## Lesson 5: Secure admin workstations

Everything in this module so far can be undone by one habit: an administrator who manages the domain from the same computer on which they read email and browse the web. Tiering, protected groups and delegation all assume that the administrator's own computer is trustworthy. A **privileged access workstation (PAW)**, also called a secure admin workstation, is how you make that assumption true. This lesson explains what a PAW is, how administrators connect from it to servers without leaving credentials behind, and how to stop local administrator passwords from becoming a backdoor.

### What a PAW is and what it is not

A PAW is a locked-down computer used only for administration. It does not open email, does not browse the general web and does not run personal apps, because those are the ways malware most often arrives. Treat the PAW's restrictions as part of the job, not as an inconvenience: administrators usually keep a second, ordinary computer on their desk for email and web work, and move between the two. The PAW belongs to a tier: Tier 0 administrators use Tier 0 PAWs, and Tier 1 administrators use their own separate PAWs or a controlled jump server. A PAW is a standing practice, not a one-time project. It has to be patched, monitored and kept to its purpose.

A PAW is hardened using controls from earlier modules: a current supported Windows version, **BitLocker** encryption (module 54), **Microsoft Defender** (module 53), **application control** that allows only approved software (module 55), the host firewall (module 52), and **Credential Guard**, a feature that uses virtualisation-based security to isolate credentials so that malware cannot read them from memory, where the hardware supports it.

### Jump servers and remote sessions

Administrators usually do not sit at the servers they manage. They connect over the network, and the way they connect decides whether credentials are left behind. A **jump server**, or **bastion host**, is a tightly controlled server that is the only machine allowed to reach the sensitive servers. Administrators connect to the jump server from their PAW, which gives the organisation one place to log, watch and record administrative sessions, and firewall rules on the sensitive servers allow administrative connections only from the jump server's address. An attacker who has compromised an ordinary workstation then cannot even reach the administration ports.

The connection itself matters too. A normal Remote Desktop session sends the administrator's credentials to the server, where they can be stolen if the server is compromised. **Remote Credential Guard** and **Restricted Admin** mode change this: the credentials stay on the administrator's PAW, and the server sees only what it needs. They work differently. Remote Credential Guard sends Kerberos requests back to the PAW, so you can still reach other systems as yourself from the session, but it needs Kerberos and a domain-joined target. Restricted Admin mode connects to other resources as the server's own identity, so you lose that single sign-on, and it is the option Microsoft recommends for help desk work. Both need the server to allow delegation of nonexportable credentials. Use one of them for administrative Remote Desktop connections.

### Local administrator passwords

Every Windows computer has a local administrator account. If every machine's local administrator has the same password, one stolen password opens every computer, and an attacker who takes over one workstation moves sideways to all the others. **Windows LAPS** (Local Administrator Password Solution) fixes this. It gives each computer its own random local administrator password, changes it on a schedule, and stores it in Active Directory or Microsoft Entra ID, where only authorised people can read it. Microsoft's documentation says Windows LAPS is built into Windows 11 and recent Windows Server versions and supported Windows 10, with updates from April 2023, and is free. It replaces the older, separate Microsoft LAPS product, which is deprecated on newer Windows versions.

An example shows the value. Suppose an attacker takes over a laptop in the sales department and reads its local administrator hash. Without LAPS, that same hash opens every other computer built from the same image, and the attacker can walk through the whole network in minutes. With LAPS, the hash opens only that one laptop, and the password changes again at the next rotation, so the stolen value soon stops working. Reading a LAPS password is a permission you delegate, as in lesson 1, to the few people who need it, and each read can be audited.

### Watching it all

None of these controls helps if no one notices when they are bypassed. A PAW that has quietly become a general-purpose computer, or a firewall rule that someone widened during an outage and never narrowed, is worse than no PAW, because everyone believes the protection exists. Audit sign-ins to PAWs and domain controllers, changes to privileged groups and changes to Group Policy (module 59), and alert on anything unusual, such as a Tier 0 account signing in to a non-Tier 0 machine.

### In practice

- Check whether Credential Guard is running on a workstation:

```powershell
Get-CimInstance -ClassName Win32_DeviceGuard -Namespace root\Microsoft\Windows\DeviceGuard |
    Select-Object SecurityServicesRunning
```

A value of `1` in the list means Credential Guard is running.

- Allow Remote Desktop to a server only from the jump server's address, in Windows Firewall:

```powershell
New-NetFirewallRule -DisplayName "RDP from jump server only" -Direction Inbound `
    -Protocol TCP -LocalPort 3389 -RemoteAddress 192.0.2.10 -Action Allow
```

`192.0.2.10` is a documentation address standing in for your jump server. A rule like this only restricts access if broader RDP rules are removed or disabled.

- Read a computer's LAPS password when you are allowed to (permission is granted by delegation):

```powershell
Get-LapsADPassword -Identity "SRV-FILE01" -AsPlainText
```

- Write down the PAW rules in one page: what software is allowed, who may use them, and how to request an exception.

### Common mistakes

- Using the PAW "just quickly" for email or a web search.
- Building a PAW from the same image as everyday PCs, with the same software and local admin password.
- Leaving old RDP firewall rules open to the whole network.
- Treating PAWs as a one-time project instead of a standing practice that is monitored and updated.

### Key ideas

- A PAW is a hardened computer used only for administration, matched to a tier.
- Admins reach sensitive servers through a jump server, with firewall rules allowing only that source.
- Remote Credential Guard or Restricted Admin keeps credentials off the servers an admin connects to.
- Windows LAPS gives each computer a unique, rotating local administrator password.
- Audit PAW and domain controller sign-ins and privileged group changes.

### Key terms

- **PAW (privileged access workstation)**: a hardened computer used only for administration.
- **Jump server**: a controlled server through which admins reach sensitive systems.
- **Credential Guard**: a Windows feature that isolates credentials so malware cannot easily read them.
- **Windows LAPS**: a feature that manages unique local administrator passwords for each computer.
- **Remote Credential Guard**: a Remote Desktop mode that keeps the administrator's credentials on their own computer.
