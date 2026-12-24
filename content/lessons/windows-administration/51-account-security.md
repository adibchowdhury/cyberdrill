# Module 51: Account Security

Module 50 showed how Windows checks who you are. This module makes sure the accounts being checked are hard to guess, hard to abuse and easy to manage. A stolen or guessed password is one of the most common ways attackers get in. You will set password and lockout rules, separate powerful accounts from everyday ones, replace shared service account passwords with group managed service accounts, and give admins stricter rules than everyone else. The example throughout is Fabrikam Logistics, whose Active Directory domain is `corp.example.com` in the commands below. The names are examples.

## Lesson 1: Password policies

Fabrikam's help desk resets passwords all week, and an audit has just found accounts whose passwords are `Summer2026!` and `Welcome1`. Both pass the old rule, which asked for eight characters with a capital letter and a digit. Both are among the first things an attacker tries. A **password policy** is the set of rules every password in a domain must meet, and the audit shows why the rules need to be chosen with thought, not left at their defaults. This lesson explains each setting, what modern guidance says about them, and where a policy applies and where it does not.

### Where the policy lives

In an Active Directory domain there is one domain-wide password policy for domain user accounts. It is part of a Group Policy Object linked to the domain, normally the **Default Domain Policy**. In the Group Policy editor you find it under **Computer Configuration > Policies > Windows Settings > Security Settings > Account Policies > Password Policy**. Lockout rules sit beside it (Lesson 2).

A detail that surprises many administrators: the domain password policy is read from the domain level only. If you link a password policy to an organisational unit (OU), it does not change the passwords of domain users. It changes only the passwords of the **local accounts** on the computers in that OU. If you want different rules for a group of domain users, you need a fine-grained password policy, covered in Lesson 5.

### The settings

There are six settings. **Enforce password history** sets how many old passwords Windows remembers, so users cannot reuse them. **Maximum password age** is how many days a password lasts before the user must change it. **Minimum password age** is how many days must pass before the user may change it again. **Minimum password length** is the shortest allowed password. **Password must meet complexity requirements** makes Windows reject passwords that contain the user's account name or parts of their display name, and require characters from at least three of five categories (uppercase letters, lowercase letters, digits, symbols, and other Unicode letters). **Store passwords using reversible encryption** should stay disabled, because it stores passwords in a form that can be turned back into the real password.

The minimum password age matters more than it looks. Without it, a user told to pick a new password can change it 24 times in a minute to cycle through the history and set the old password again. Setting the minimum age to one day closes that loophole.

### What good passwords look like

Length does more for you than symbols. A password of three or four unrelated words is far harder to guess than a short password dressed with a capital letter and an exclamation mark, and it is easier to remember. Many organisations choose a minimum of 14 characters. Note that 14 is the highest value Microsoft documents for the classic Minimum password length setting. Complexity rules often backfire: faced with them, users make a predictable change such as capitalising the first letter and adding `1` at the end.

Current guidance from standards bodies has moved away from forcing frequent changes. NIST's digital identity guidelines (SP 800-63B, revision 4) say organisations must not require users to change passwords periodically, but must require a change when there is evidence the password has been compromised. They also say not to impose composition rules such as mandatory character mixes, to require at least 15 characters when a password is the only sign-in factor (8 when it is used only alongside another factor), and to compare new passwords against a blocklist of common or compromised passwords. Windows' built-in policy has no breached-password list, so many organisations add one with a separate tool or move to sign-in methods that do not rely on passwords. The built-in policy remains the floor that applies to everyone.

### What a policy cannot do

A policy checks a password at the moment it is set. It does not search the passwords already in your domain. Fabrikam's `Welcome1` passwords were created before anyone wrote the rule, and tightening the rule does not touch them until each user next changes their password. The new rules apply when that happens, and they do not force a change on their own. So a rule change is usually followed by an audit and, for the worst accounts, a planned reset.

You should also tell users before you change the rules. A user who sets a password at 7:55 on Monday and is told it is too short has a bad morning, and the help desk gets the call. A short notice that says what is changing, when, and what a good new password looks like, with an example of a passphrase, prevents most of those calls.

### In practice

- Read the current domain policy. `Get-ADDefaultDomainPasswordPolicy` returns the settings in force for the domain:

```powershell
Get-ADDefaultDomainPasswordPolicy
```

- Change it without opening the console. The parameters are minimum length, complexity, how many old passwords to remember, and minimum age as days.hours:minutes:seconds:

```powershell
Set-ADDefaultDomainPasswordPolicy -Identity corp.example.com `
    -MinPasswordLength 14 -ComplexityEnabled $true `
    -PasswordHistoryCount 24 -MinPasswordAge 1.00:00:00
```

- Find accounts whose passwords never expire, a common audit finding. The filter picks those accounts and `Select-Object` shows the name and whether the account is enabled:

```powershell
Get-ADUser -Filter 'PasswordNeverExpires -eq $true' -Properties PasswordNeverExpires |
    Select-Object SamAccountName, Enabled
```

New rules apply the next time each user changes their password. They do not force a change by themselves.

### Common mistakes

- Setting a long minimum length but leaving "Password never expires" on service accounts that use old passwords.
- Editing a GPO linked to an OU and expecting domain users to be affected.
- Requiring symbols and rapid changes, so users add `1` to the end of the old password.
- Not telling users before a change, which fills the help desk queue.

### Key ideas

- The domain has one password policy for domain users, set in the Default Domain Policy. A policy linked to an OU affects only local accounts there.
- The settings cover history, maximum and minimum age, length, complexity, and reversible encryption (keep it off).
- Length beats complexity. Modern guidance favours long passphrases, checking against breached lists, and changing passwords when there is reason to, not on a fixed timetable.
- A minimum age of at least one day stops users cycling back to an old password.
- A policy checks passwords only when they are set, so audit the passwords that already exist.

### Key terms

- **Password policy**: the rules for passwords in a domain.
- **Complexity requirement**: a rule that a password mixes character types and avoids the user's name.
- **Password history**: the number of old passwords that cannot be reused.
- **Passphrase**: a long password made of several words.

## Lesson 2: Account lockout

An attacker who cannot guess a password in one try may try thousands. They may try one common password such as `Summer2026!` against every account in the company, or hammer one account with a list. A strong password policy makes each guess less likely to work, and an **account lockout policy** limits how many guesses are allowed. After too many wrong passwords, the account is locked for a while. This lesson explains the three lockout settings, how they work together, and how to track down the surprisingly common cause of lockouts: not an attacker, but a forgotten saved password on a phone or a service.

### The three settings

Lockout settings sit next to the password settings, under **Account Policies > Account Lockout Policy**. **Account lockout threshold** is the number of failed attempts that triggers a lockout. The default is 0, which means accounts are never locked, however many wrong passwords are tried. **Account lockout duration** is how long the account stays locked, from 1 to 99,999 minutes. A value of 0 means it stays locked until an administrator unlocks it. **Reset account lockout counter after** (the observation window) is how long Windows waits before it forgets earlier failed attempts and resets the count to zero. When the threshold is above 0, the duration must be greater than or equal to this reset time. Microsoft's security baselines suggest a threshold of 10 as a starting point and about 15 minutes for the duration.

Here is how they combine. Fabrikam sets a threshold of 10, a duration of 15 minutes and a reset time of 15 minutes. A user who types the wrong password nine times and then the right one is fine, and after 15 minutes the count clears. A user, or an attacker, who types ten wrong passwords within 15 minutes is locked out, and gets back in only after the 15 minutes have passed or an administrator unlocks the account.

### Choosing the numbers

The setting is a balance. If the threshold is too high, an attacker gets many guesses. If it is too low, it is easy to lock people out by accident, and an attacker can lock out real users on purpose just by trying wrong passwords on their accounts, which is a denial of service. A threshold between 5 and 10 with a duration of about 15 minutes is a common compromise. A lockout duration of 0 sounds safer, but it makes every lockout a call to the help desk, and an attacker who locks out a hundred people has made the help desk the target.

Whatever numbers you choose, tell the help desk, so that staff know what a locked account looks like and how long it will last. Lockout does not stop every guessing attack. An attacker who tries one password against many accounts, staying below the threshold on each, can avoid locking anyone. That is why lockout is paired with strong passwords and with monitoring.

### How lockouts are tracked

Domain controllers keep track of failed attempts. When a domain controller locks an account, it writes **event 4740** to its Security log. The event names the locked-out user and, importantly, the computer the bad passwords came from, in a field called **Caller Computer Name**. Because a domain has several domain controllers, it helps to know where to look first: the **PDC emulator**, the domain controller that receives urgent password and lockout information first, is the usual starting point, and you can search the others if the event is not there.

### Finding what keeps locking the account

Most lockouts are not attacks. A user changes their password and an old copy is still saved in a phone's email app, which keeps trying every few minutes. A mapped network drive reconnects with the old password. A scheduled task or a Windows service runs as the user and fails each time it starts. The caller computer name in event 4740 tells you where to look: if it is the user's own phone's Wi-Fi gateway or a server running a task, you know which device to fix. Unlocking the account again and again fixes nothing, because the source will lock it again.

If the caller is a computer you do not recognise, or the bad attempts are spread across many accounts, treat it as a possible attack: gather the source address, tell the security team, and consider blocking the source. Keep a note of what you found, because a pattern of lockouts from the same source over several weeks tells the security team something that a single event does not.

### In practice

- Set the domain lockout policy to 10 attempts, locked for 15 minutes, and reset the count after 15 minutes:

```powershell
Set-ADDefaultDomainPasswordPolicy -Identity corp.example.com `
    -LockoutThreshold 10 `
    -LockoutDuration 00:15:00 `
    -LockoutObservationWindow 00:15:00
```

- List locked accounts and unlock one. `Search-ADAccount -LockedOut` finds every locked account, and `Unlock-ADAccount` clears the lock on the named user:

```powershell
Search-ADAccount -LockedOut | Select-Object SamAccountName, LockedOut
Unlock-ADAccount -Identity jsmith
```

- Find the source of the lockouts. First find the PDC emulator, then read event 4740 in its Security log (Event Viewer, or `Get-WinEvent` with a filter on event ID 4740) and look at **Caller Computer Name**:

```powershell
Get-ADDomain | Select-Object PDCEmulator
```

### Common mistakes

- Unlocking an account again and again without finding the source, so it locks again.
- Leaving the threshold at 0 because lockouts "are annoying".
- Setting the lockout duration shorter than the observation window.
- Resetting a user's password in a panic when only an unlock was needed.

### Key ideas

- Lockout limits password guessing. The three settings are the threshold, the duration and the time after which the failed-attempt count resets.
- A threshold of 0 means no lockout at all. A duration of 0 means locked until an administrator unlocks.
- Too low a threshold lets attackers lock out real users deliberately, so balance the numbers.
- Lockouts are recorded as event 4740 on the domain controller that locked the account (start at the PDC emulator), with the name of the computer that sent the bad passwords.
- Most repeated lockouts come from a saved old password on a device, drive or service. Find it and fix it.

### Key terms

- **Lockout threshold**: failed attempts allowed before lockout.
- **Lockout duration**: how long the account is locked.
- **Observation window**: the time over which failed attempts are counted.
- **PDC emulator**: the domain controller that receives lockout and password change information first.

## Lesson 3: Privileged accounts

At Fabrikam, an administrator named Jo Smith reads email and browses the web using the same account she uses to manage the domain. One morning she opens an invoice attachment that turns out to be malware. The malware now runs with her rights, and her rights include Domain Admins. Within an hour, it can change any account and any server in the company. The problem was not the attachment alone. It was that her everyday account was also the most powerful account in the building. **Privileged accounts** are accounts with power beyond a normal user, such as the ability to change other accounts, groups, servers or policies. Attackers go straight for them, so they need the strongest protection and the least exposure. This lesson covers how to limit both.

### Which groups are powerful

Some built-in groups carry great power. **Enterprise Admins** can administer every domain in the forest. **Schema Admins** can change the definition of what Active Directory stores. **Domain Admins** can administer everything in a domain. **Administrators** is the group that holds those rights on domain controllers. Others, such as **Account Operators** and **Backup Operators**, grant strong rights that are easy to underestimate: a backup operator can read nearly every file, which means they can copy the directory database. List these groups in your audit, not just the famous ones. An attacker does not need Domain Admins if an ordinary-looking group lets them read the directory or reset any password. Ask of every group: what could someone do with this right, if they used it maliciously, and does everyone in it still need it?

### Two accounts for every administrator

The most effective habit is to give each administrator two accounts. The daily account, `jsmith`, is for email, browsing and ordinary work, and holds no administrative rights. A separate admin account, `adm-jsmith` for example, is used only for administration. If the daily account is phished, the attacker gets a normal user, not the domain.

Two accounts only help if the separation is kept. Never sign in to an ordinary user workstation with a Domain Admin account, because the credentials can be left in memory on that machine, where malware running there could steal them. Administer from a dedicated, well-protected administration computer, and use your admin account only there.

### Least privilege and keeping groups small

**Least privilege** means giving an account only the rights its job needs. Rather than adding the help desk to Domain Admins so they can reset passwords, you delegate that one task on the OU that holds the users. Keep the Domain Admins group very small, and review it on a regular schedule. A person added "temporarily" and never removed is how those groups grow. Where someone needs high rights for a single job, such as a one-off migration, give them the rights for the length of that job, record who approved it and the end date, and remove them afterwards. Delegation works well for routine tasks: the help desk can reset passwords and unlock accounts in the user OUs without being able to touch servers or administrators' accounts. Write down each delegation, so that a later audit can see why it exists.

### Extra protection: Protected Users and LAPS

Microsoft provides a built-in group called **Protected Users** for accounts that need stronger credential protection. According to Microsoft's documentation, members cannot authenticate with NTLM, cannot use the weaker DES or RC4 encryption in Kerberos, cannot be delegated, and cannot renew Kerberos ticket-granting tickets beyond their initial four-hour lifetime. Their credentials are also not cached on the computer, so they cannot sign in offline. Members can use only Kerberos with AES, so their accounts need AES keys, which a password change on a domain controller running Windows Server 2008 or later creates. These protections need hosts running Windows 10, Windows 11 or Windows Server 2012 R2 or later, and a domain functional level of Windows Server 2012 R2 or later.

Microsoft also gives two warnings. Never add service accounts or computer accounts to Protected Users, because their password or certificate is always available on the host, so membership gives them no local protection. And do not simply add all your Domain Admins and Enterprise Admins on day one. Test first, because the restrictions apply to them too and you can lock out your own administrators.

**Windows LAPS** (Local Administrator Password Solution) solves a different problem. If every computer has the same local administrator password, stealing it from one machine opens all of them. LAPS gives each computer a unique, regularly changed local administrator password and stores it in Active Directory, where only authorised people can read it. When a technician needs to repair a machine, they look up that machine's password, use it, and the next rotation replaces it, so a password seen once is not useful later. Windows LAPS can also manage the password of a dedicated local administrator account and the Directory Services Restore Mode (DSRM) password on domain controllers, and it can store the password encrypted in Active Directory. It is built into current supported versions of Windows and Windows Server. Without something like it, the local administrator password is often the same across hundreds of machines and known by too many people.

### In practice

- Review who holds the strongest roles. `Get-ADGroupMember` lists a group's members:

```powershell
Get-ADGroupMember -Identity "Domain Admins" | Select-Object Name, SamAccountName
Get-ADGroupMember -Identity "Enterprise Admins" | Select-Object Name
```

Anyone you cannot explain is something to investigate.
- Create a separate admin account and place it in Protected Users after testing:

```powershell
New-ADUser -Name "adm-jsmith" -SamAccountName adm-jsmith `
    -Path "OU=Admin Accounts,DC=corp,DC=example,DC=com" `
    -AccountPassword (Read-Host -AsSecureString "Password") -Enabled $true
Add-ADGroupMember -Identity "Protected Users" -Members adm-jsmith
```

`-Path` puts the account in an OU you set aside for admin accounts, and `Read-Host -AsSecureString` asks for the password without showing it. Add the account to whatever admin group its job needs separately.
- Use a Group Policy setting to deny admin accounts the right to sign in to workstations: **Deny log on locally** under **User Rights Assignment**.

### Common mistakes

- Using one account for email and domain administration.
- Adding someone to Domain Admins "temporarily" and never removing them.
- Leaving shared admin accounts that nobody owns.
- Adding service accounts to Domain Admins because it is the quickest fix for a permission error.
- Adding every administrator to Protected Users at once without testing.

### Key ideas

- Privileged accounts are the attacker's main target, so protect them most and expose them least.
- Give each administrator a daily account and a separate admin account, and use the admin account only from a protected administration computer.
- Least privilege means narrow, delegated rights. Keep powerful groups small and review them.
- Protected Users blocks NTLM, weak Kerberos encryption, delegation and long ticket lifetimes. Test it first, and keep service and computer accounts out.
- Windows LAPS gives each computer its own local administrator password.

### Key terms

- **Privileged account**: an account with administrative power.
- **Least privilege**: only the rights needed for the job.
- **Protected Users**: a group that applies stronger credential protection.
- **LAPS**: a tool that manages unique local administrator passwords.

## Lesson 4: Group managed service accounts

A **service account** is an account that an application or service runs as, instead of a person. Fabrikam's backup software runs as `svc-backup` on five servers. Its password was set four years ago, and nobody dares change it, because it is typed into five services and three scheduled tasks, and changing it in four places and forgetting the fifth would stop the backups. This is the standard weakness of service accounts: passwords that never change, that many people have seen, and that attackers love, because the account often has wide rights. A **group managed service account (gMSA)** fixes this by taking the password out of human hands entirely.

### How a gMSA works

With a gMSA, Active Directory creates and changes the password itself. You never see it and never type it. Microsoft's Key Distribution Service on the domain controllers computes the password from a secret, and the computers that are allowed to use the account ask a domain controller for the current value when they need it. By default the password changes every 30 days, and the servers pick up the new value on their own. The password is long and random, so it cannot be guessed. The interval can only be set when the account is created.

You decide which computers may fetch the password, by naming a computer or a group of computers when you create the account. Only those computers can use the account. The word "group" in the name refers to this: the same account can be used by several servers at once, which is what a server farm or a set of load-balanced servers needs, as they must all use the same identity. When you add a new server to the farm, you add it to the group and restart it, and it can use the account straight away, with no password to copy to it. When you retire a server, you remove it from the group and it loses the ability to fetch the password. Microsoft's documentation notes that failover clusters do not support gMSAs directly, though services running on a cluster can use one if they are Windows services, application pools or scheduled tasks.

### What you need before you start

A gMSA needs a **KDS root key** in the domain. It is the master secret that the domain controllers use to generate passwords, and you create it once with `Add-KdsRootKey -EffectiveImmediately`. After creating it, you must let it replicate to all the domain controllers: Microsoft says the domain controllers wait up to 10 hours, so in production wait that long before creating gMSAs. In a single-server test lab you can back-date the key so it is usable at once, which you should never do in production, because a domain controller that does not yet have the key cannot produce the password.

The servers that use the account need Windows Server 2012 or later, because gMSAs are not available on earlier systems, and Microsoft asks for domain and forest functional levels of Windows Server 2012 or later. Not every application supports them. They suit Windows services, scheduled tasks, IIS application pools and several server products, but an older application that insists on a typed password cannot use one. Before you plan a migration, list the applications that run under shared accounts and check each vendor's documentation for gMSA support. Where there is none, keep the account but give it a very long password, restrict where it can sign in, and put it on a list that is reviewed regularly.

### Using the account

A gMSA's name ends in a dollar sign, like a computer account. When you set a service to run as it, type the name as `CORP\gmsa-backup$` and leave the password boxes empty. Windows fetches the password itself.

Each service gets its own gMSA. This is a real improvement over the shared `svc-backup` account, because when the backup software and the monitoring software each have their own account, you can see exactly what each one does, grant it only what it needs, and disable one without touching the other. Because the account is not a person, nobody can sign in with it interactively and nobody knows a password to steal.

### Moving a service over

To replace an old service account, create the gMSA, give it the same rights, change the service to run as the gMSA, test, and then disable the old account. Do the move one service at a time, and keep the old account enabled only until the service has run correctly under the gMSA through a full cycle, such as a week of backups. Do not leave the old account enabled with its old password. Its existence is a standing risk, and it defeats the purpose.

### In practice

- Create the KDS root key once if none exists (`Get-KdsRootKey` shows existing keys). In production use `Add-KdsRootKey -EffectiveImmediately`, then wait up to 10 hours for replication. In a lab with one domain controller only, back-date it so it works at once:

```powershell
Add-KdsRootKey -EffectiveTime (Get-Date).AddHours(-10)
```

- Create a group for the servers that may use the account, then the gMSA. `-DNSHostName` is the account's DNS name, and `-PrincipalsAllowedToRetrieveManagedPassword` names who may fetch the password. Microsoft says to always configure AES for managed service accounts:

```powershell
New-ADGroup -Name "BackupServers" -GroupScope Global -GroupCategory Security
New-ADServiceAccount -Name gmsa-backup -DNSHostName gmsa-backup.corp.example.com `
    -PrincipalsAllowedToRetrieveManagedPassword "BackupServers" `
    -KerberosEncryptionType AES256
```

- Add each server's computer account to the group, then restart that server so it picks up its new group membership. Then install and test the account on the server:

```powershell
Install-ADServiceAccount -Identity gmsa-backup
Test-ADServiceAccount -Identity gmsa-backup
```

`Test-ADServiceAccount` should return `True`. Then set the service or task to run as `CORP\gmsa-backup$`.

### Common mistakes

- Forgetting to create the KDS root key, or using the account before it has replicated.
- Not restarting a server after adding it to the group, so retrieval fails.
- Granting the gMSA more rights than the service needs because it is easy to manage.
- Leaving the old shared account enabled after moving the service over.

### Key ideas

- A gMSA is a service account whose long random password is created and rotated by Active Directory, every 30 days by default.
- Only the computers you name can retrieve the password, so several servers can share one identity.
- A KDS root key is needed once, and it must replicate (up to 10 hours) before use in production.
- The account name ends in `$`. Set the service to run as `DOMAIN\name$` and leave the password blank.
- Use one gMSA per service, and disable the old account after the move.

### Key terms

- **gMSA**: a service account whose password AD manages.
- **KDS root key**: the key from which gMSA passwords are generated.
- **Service account**: an account an application runs as.
- **Managed password**: a password AD creates and rotates automatically.

## Lesson 5: Fine-grained password policies

Fabrikam's domain policy asks for 14 characters, which is right for the warehouse staff. But the domain administrators hold the keys to everything, and the shared scanner accounts in the warehouse are used on a shared device where long passwords are a daily struggle. One rule for everyone suits nobody. A **fine-grained password policy (FGPP)** lets you apply different password and lockout rules to chosen users or groups inside one domain. The policy itself is stored as an object called a **Password Settings Object (PSO)**. This lesson shows what a PSO contains, who it can apply to, and how Windows decides which one wins.

### What a PSO contains and replaces

A PSO holds the same settings as the domain policy: minimum length, complexity, history, minimum and maximum age, reversible encryption, and the three lockout settings. When a PSO applies to an account, it **replaces** the domain policy for that account. It does not add to it. That means a PSO must set every value you care about. If you create a PSO that sets only the length of 20 and leave the rest at defaults, the account loses its domain history and lockout rules, which may be weaker than the domain's.

### Who a PSO can apply to

A PSO applies to **users** or **global security groups**, and never to computer objects. It cannot be linked to an OU, which is a common surprise, since Group Policy works at the OU level. If you want to target the users in an OU, create a global security group that contains those users, and apply the PSO to the group. Many organisations keep such a group, often called a shadow group, in step with the OU, using a scheduled script or an automation tool so that new users in the OU are added to the group without someone remembering. If the group falls out of step, a new user silently gets the weaker domain policy, and nobody notices until an audit.

Creating and applying PSOs needs Domain Admins rights, and the domain must be at the Windows Server 2008 functional level or higher.

### What happens when several policies apply

An account can be affected by more than one PSO: one applied directly, others through groups it belongs to. Windows picks one using the **precedence** number. Each PSO has a unique precedence value, and the lowest number wins. A PSO applied directly to a user beats any applied through a group. If no PSO applies, the account follows the domain policy. If two PSOs applied directly to one user have the same precedence, the one with the smallest GUID wins, which is an arbitrary choice you did not make, so give each its own number. Use gaps (10, 20, 30) so you can insert another later.

### Typical uses

The common case is stricter rules for people with more power. Fabrikam might create an `AdminPSO` for the Domain Admins group with a minimum of 20 characters and a short lockout duration. A second PSO for service accounts might require very long passwords and never expire them in a controlled way, with a monitored list. A looser PSO can suit kiosk or shared-device accounts where you accept the trade-off, on the understanding that those accounts have little access. Think about what each PSO is protecting against. Stricter rules suit accounts whose compromise would be costly. Looser rules are acceptable only where the account's access is small, where something else limits the damage (for example the device is locked in a room), and where you have decided so in writing.

### Checking what applies

You should never assume a user is covered by the policy you intended. `Get-ADUserResultantPasswordPolicy` shows the policy in effect for a user, and Active Directory Administrative Center has a **View resultant password settings** command on a user. Run it after creating a PSO to confirm that it reaches the accounts you meant it to, and to catch an account where a different PSO wins on precedence. A user's next password change is when new rules start to apply, so warn administrators before their passwords next need 20 characters. Test a new PSO with one or two accounts before applying it to a whole group. It is also worth checking that the PSO's lockout settings are compatible with the domain's: a PSO with a threshold of 3 on administrators can make it easy for an attacker to lock the very accounts you rely on during an incident, so decide deliberately and include an emergency way in, such as a break-glass account kept under strict control.

### In practice

- Create a PSO for administrators with a 20-character minimum and apply it to a group. The `New-ADFineGrainedPasswordPolicy` command defines the PSO, and `Add-ADFineGrainedPasswordPolicySubject` attaches it to the group:

```powershell
New-ADFineGrainedPasswordPolicy -Name "AdminPSO" -Precedence 10 `
    -MinPasswordLength 20 -ComplexityEnabled $true `
    -PasswordHistoryCount 24 -MinPasswordAge 1.00:00:00 -MaxPasswordAge 365.00:00:00 `
    -LockoutThreshold 10 -LockoutDuration 00:15:00 -LockoutObservationWindow 00:15:00 `
    -ReversibleEncryptionEnabled $false

Add-ADFineGrainedPasswordPolicySubject -Identity "AdminPSO" -Subjects "Domain Admins"
```

- Check which policy applies to a user:

```powershell
Get-ADUserResultantPasswordPolicy -Identity adm-jsmith
```

If this returns nothing, the user falls back to the domain policy.
- List all PSOs and their precedence with `Get-ADFineGrainedPasswordPolicy -Filter *`, so you can spot a clash.

### Common mistakes

- Applying a PSO to an OU, which does nothing because only users and global groups work.
- Creating two PSOs with the same precedence for one user.
- Setting only the length and leaving other values at defaults that are weaker than the domain policy.
- Not telling admins that the next password change will need 20 characters.

### Key ideas

- A fine-grained password policy gives chosen users or groups their own password and lockout rules, stored in a Password Settings Object.
- A PSO replaces the domain policy for its target, so set every value.
- It applies to users and global security groups, never to an OU. Use a group that mirrors the OU if needed.
- The lowest precedence number wins, and a PSO applied directly to a user beats one applied through a group.
- Check the result with the resultant-policy command, because the policy you meant may not be the one that applies.

### Key terms

- **Fine-grained password policy**: a password policy for chosen users or groups.
- **Password Settings Object (PSO)**: the AD object that stores the policy.
- **Precedence**: the number that decides which PSO wins; lowest wins.
- **Resultant policy**: the policy that actually applies to a user.

## Lesson 6: Delegated managed service accounts

A gMSA removes the password problem, but it leaves a weakness. Its password is still a secret that any allowed server can fetch, and an attacker who gets onto one of those servers can fetch it too and take it away, using the account from somewhere else. Microsoft's documentation says that a gMSA's passwords are not bound to a machine and can be stolen. Windows Server 2025 adds the **delegated managed service account (dMSA)**, which ties an account to specific machine identities, and gives you a way to move an old password-based service account across without rewriting the application. This lesson explains what it adds, how migration works, and when you would choose a gMSA instead.

### What a dMSA is

A dMSA is a managed account whose authentication is linked to the identity of the device it runs on. Only machine identities that you have mapped to the account in Active Directory can use it. According to Microsoft, its secret is derived from the machine account credential and is held by the domain controller, and it cannot be retrieved from anywhere else, unlike a gMSA's password. You can strengthen this further with **Credential Guard**, a Windows feature that isolates secrets in a protected part of memory. The aim is that a stolen credential is useless on another machine, which also blunts **Kerberoasting**, an attack in which someone requests tickets for a service account and cracks them offline to learn a weak password.

Microsoft documents dMSA setup only for Windows Server 2025, and the domain controllers must support it. A dMSA is managed by an administrator and runs a service on a specific server, which is different from a gMSA, designed for services spread across several servers.

### Two ways to get one

You can create a dMSA from scratch for a new service. More interesting is the second way, where a dMSA **supersedes** an existing service account. Fabrikam's `svc-backup` account has a password that has not changed in four years. Instead of rewriting the application's settings, you create a dMSA and link it to `svc-backup`. While the migration is in progress, the dMSA learns which machines the old account is used on. When you complete the migration, the old account is disabled and its password can no longer be used. Authentication requests that name the old account are redirected to the dMSA, which can reach everything the old account could in Active Directory, so the application keeps working. This is why the migration is different from just creating another account: the existing application, its configuration and its permissions stay as they are, and only the identity underneath is replaced.

### Migration in two steps, with a wait

Migration has a start step and a complete step, and the time between them matters. Starting the migration links the accounts and lets the dMSA learn the machines. Microsoft recommends waiting at least two ticket lifetimes, which is 14 days, before completing, and suggests staying in the start state for four ticket lifetimes (28 days) where you can, so every machine has had time to sign in and be learned. Plan to delay it if domain controllers are not replicating properly.

There are limits. You cannot migrate from a managed service account or from a gMSA to a dMSA, only from an ordinary service account. All machines that use the account must support dMSA, because once the old account is disabled, a machine that does not support it fails to authenticate. If the old account used unconstrained delegation, that stops working after migration.

### dMSA or gMSA

They answer different needs. Use a gMSA when a service runs on several servers at once and needs the same identity, because it is built to be shared. Use a dMSA when a service runs on one specific server and you want its credentials bound to that machine, or when you need to retire an old password-based account with the least change to the application. A new kind of account is also a new thing to audit. Review who may create service accounts and edit them in each OU, because broad rights over an OU can be abused to take over accounts. Check permissions such as the right to create all child objects in the service account OU, since someone with that right could create a dMSA and link it to a more powerful account. Record the result of the review so the next one has something to compare against.

### In practice

- Check the prerequisites first: the domain controllers and the target server run Windows Server 2025, and every machine that uses the old account supports dMSA.
- Create a dMSA with the same cmdlet used for gMSAs, with a switch that makes it a delegated account. A standalone dMSA also needs the machine allowed to fetch its password, with `Set-ADServiceAccount -PrincipalsAllowedToRetrieveManagedPassword`, and Microsoft's setup page asks you to set the registry value `DelegatedMSAEnabled` to 1 under `HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System\Kerberos\Parameters` on the client device:

```powershell
New-ADServiceAccount -Name dmsa-backup -DNSHostName dmsa-backup.corp.example.com `
    -CreateDelegatedServiceAccount -KerberosEncryptionType AES256
```

- To migrate an existing service account, start the migration, let the service run for the recommended period, and complete it once you have checked that everything works:

```powershell
Start-ADServiceAccountMigration -Identity dmsa-backup -SupersededAccount "CN=svc-backup,OU=Service Accounts,DC=corp,DC=example,DC=com"
Complete-ADServiceAccountMigration -Identity dmsa-backup -SupersededAccount "CN=svc-backup,OU=Service Accounts,DC=corp,DC=example,DC=com"
```

Completing the migration disables the old account and moves its service principal names to the dMSA. Never delete the old account after migrating, in case you need to go back. `Undo-ADServiceAccountMigration` and `Reset-ADServiceAccountMigration` exist for a wrong or abandoned migration.
- Check the account with `Get-ADServiceAccount -Identity dmsa-backup -Properties *`.
- Review permissions on service account OUs and write the result into your audit notes: who can create or change these accounts.

### Common mistakes

- Starting a migration while domain controllers are not replicating properly, or finishing it before the recommended wait.
- Completing the migration without testing the service while both accounts are linked.
- Treating a dMSA as a replacement for a gMSA on a service that runs on several servers.
- Leaving broad "create all child objects" rights on service account OUs.
- Trying to migrate a gMSA into a dMSA, which is not supported.

### Key ideas

- A dMSA binds the account to specific machine identities, so a stolen credential is useless elsewhere. Credential Guard strengthens it.
- It can be created new or can supersede an old service account, which is then disabled.
- Migration has a start and a complete step, with a recommended wait of at least 14 days between them.
- Every machine that uses the old account must support dMSA, and gMSAs cannot be migrated.
- Choose a gMSA for services spread over several servers and a dMSA for a single machine or to retire an old password-based account.

### Key terms

- **dMSA**: delegated managed service account, new in Windows Server 2025.
- **Machine identity**: the identity a computer proves to the domain, used to bind the account.
- **Migration**: moving a service from a legacy account to a managed one in controlled steps.
- **Superseded account**: the old service account that a dMSA replaces.
- **Kerberoasting**: an attack that requests service tickets and cracks them offline to learn a service account's password.
