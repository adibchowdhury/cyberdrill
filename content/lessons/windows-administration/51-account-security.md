# Module 51: Account Security

Module 50 showed how Windows checks who you are. This module makes sure the accounts being checked are hard to guess, hard to abuse and easy to manage. A stolen or guessed password is one of the most common ways attackers get in. You will set password and lockout rules, separate powerful accounts from everyday ones, replace shared service account passwords with group managed service accounts, and give admins stricter rules than everyone else.

## Lesson 1: Password policies

A **password policy** is the set of rules every password in the domain must meet. In an Active Directory domain there is one domain-wide password policy, set in a Group Policy Object linked to the domain, normally the **Default Domain Policy**. It is under **Computer Configuration > Policies > Windows Settings > Security Settings > Account Policies > Password Policy**.

### Key ideas
- The settings are: **Enforce password history**, **Maximum password age**, **Minimum password age**, **Minimum password length**, **Password must meet complexity requirements**, and **Store passwords using reversible encryption** (leave this disabled).
- **Length matters more than complexity.** A long passphrase is harder to guess than a short password with symbols. Current Microsoft and NIST guidance favours longer minimums (many organisations choose 14 or more characters), blocking known-breached and common passwords, and not forcing frequent changes without a reason to suspect a breach.
- A **minimum password age** of at least 1 day stops a user cycling through the history to get back to an old password.
- The domain policy applies to **domain user accounts**. Linking a password policy to an organisational unit (OU) does not change domain users. It changes only the **local accounts** on computers in that OU.
- Policies stop weak passwords at the time they are set. They do not find weak passwords that already exist, so audit those too.

### In practice
- Read the current domain policy:

```powershell
Get-ADDefaultDomainPasswordPolicy
```

- Change it without opening the console:

```powershell
Set-ADDefaultDomainPasswordPolicy -Identity corp.example.com `
    -MinPasswordLength 14 -ComplexityEnabled $true `
    -PasswordHistoryCount 24 -MinPasswordAge 1.00:00:00
```

- Find accounts whose passwords never expire, a common audit finding:

```powershell
Get-ADUser -Filter 'PasswordNeverExpires -eq $true' -Properties PasswordNeverExpires |
    Select-Object SamAccountName, Enabled
```

New rules apply the next time each user changes their password. They do not force a change by themselves.

### Common mistakes
- Setting a long minimum length but leaving "Never expires" on service accounts that use old passwords.
- Editing a GPO linked to an OU and expecting domain users to be affected.
- Requiring symbols and rapid changes, so users add `1` to the end of the old password.
- Not telling users before a change, which fills the help desk queue.

### Key terms
- **Password policy**: the rules for passwords in a domain.
- **Complexity requirement**: a rule that a password mixes character types and avoids the user's name.
- **Password history**: the number of old passwords that cannot be reused.
- **Passphrase**: a long password made of several words.

## Lesson 2: Account lockout

An **account lockout policy** locks an account after too many wrong passwords. It slows down password guessing. The settings sit next to the password settings, under **Account Policies > Account Lockout Policy**.

### Key ideas
- **Account lockout threshold**: the number of failed attempts that triggers a lockout. The default is `0`, which means accounts never lock.
- **Account lockout duration**: how long the account stays locked. `0` means it stays locked until an administrator unlocks it.
- **Reset account lockout counter after**: how long before the count of failed attempts returns to zero. It must be less than or equal to the duration.
- A very low threshold lets an attacker or a faulty program lock out real users on purpose (a denial of service). A threshold of 5 to 10 with a 15-minute duration is a common balance.
- Failed attempts are tracked by the domain controllers. A lockout is passed to the **PDC emulator**, so check its Security log for event **4740** (an account was locked out). The event names the computer the bad passwords came from.
- The usual sources of repeated bad passwords are a phone with an old saved password, a mapped drive, a scheduled task, or a service running as that user.

### In practice
- Set the domain lockout policy to 10 attempts, locked for 15 minutes:

```powershell
Set-ADDefaultDomainPasswordPolicy -Identity corp.example.com `
    -LockoutThreshold 10 `
    -LockoutDuration 00:15:00 `
    -LockoutObservationWindow 00:15:00
```

- List locked accounts and unlock one:

```powershell
Search-ADAccount -LockedOut | Select-Object SamAccountName, LockedOut
Unlock-ADAccount -Identity jsmith
```

- Find the source of the lockouts: read event 4740 on the PDC emulator (`Get-ADDomain | Select-Object PDCEmulator`) and look at **Caller Computer Name**.

### Common mistakes
- Unlocking an account again and again without finding the source, so it locks again.
- Leaving the threshold at 0 because lockouts "are annoying".
- Setting the lockout duration shorter than the observation window.
- Resetting a user's password in a panic when only an unlock was needed.

### Key terms
- **Lockout threshold**: failed attempts allowed before lockout.
- **Lockout duration**: how long the account is locked.
- **Observation window**: the time over which failed attempts are counted.
- **PDC emulator**: the domain controller that receives lockout and password change information first.

## Lesson 3: Privileged accounts

A **privileged account** has power beyond a normal user: it can change other accounts, groups, servers or policies. Attackers go straight for these accounts, so they need the strongest protection and the least exposure.

### Key ideas
- The most powerful groups are **Enterprise Admins**, **Schema Admins**, **Domain Admins** and **Administrators**. Others, such as **Account Operators** and **Backup Operators**, give strong rights too.
- Give each administrator **two accounts**: one for email, browsing and daily work, and a separate **admin account** (for example `adm-jsmith`) used only for administration. If a daily account is phished, it holds no admin rights.
- Never sign in to a user workstation with a Domain Admin account. A stolen credential on that workstation could take over the domain.
- Follow **least privilege**: give the narrowest role that does the job, delegate tasks on an OU where possible, and keep the Domain Admins group very small.
- **Protected Users** is a built-in group. Its members cannot use NTLM, cannot have their credentials cached, and get shorter TGTs. Put admin accounts in it after testing.
- **Windows LAPS** (Local Administrator Password Solution) gives each computer a unique, regularly changed local administrator password stored in AD, so one stolen local password does not open every machine.

### In practice
- Review who holds the strongest roles:

```powershell
Get-ADGroupMember -Identity "Domain Admins" | Select-Object Name, SamAccountName
Get-ADGroupMember -Identity "Enterprise Admins" | Select-Object Name
```

- Create a separate admin account and place it in Protected Users:

```powershell
New-ADUser -Name "adm-jsmith" -SamAccountName adm-jsmith `
    -Path "OU=Admin Accounts,DC=corp,DC=example,DC=com" `
    -AccountPassword (Read-Host -AsSecureString "Password") -Enabled $true
Add-ADGroupMember -Identity "Protected Users" -Members adm-jsmith
```

- Use a Group Policy setting to deny admin accounts the right to log on to workstations (**Deny log on locally** under **User Rights Assignment**).

### Common mistakes
- Using one account for email and domain administration.
- Adding someone to Domain Admins "temporarily" and never removing them.
- Leaving shared admin accounts that nobody owns.
- Adding service accounts to Domain Admins because it is the quickest fix for a permission error.

### Key terms
- **Privileged account**: an account with administrative power.
- **Least privilege**: only the rights needed for the job.
- **Protected Users**: a group that applies stronger credential protection.
- **LAPS**: a tool that manages unique local administrator passwords.

## Lesson 4: Group managed service accounts

A service account is an account an application or service runs as. Often it has a password that nobody dares to change, because changing it breaks the service. A **group managed service account (gMSA)** fixes this: Active Directory creates a long random password and changes it automatically, and several servers can use the same account.

### Key ideas
- A gMSA's password is 240 characters, generated by AD, and changed every 30 days by default. Nobody knows it and nobody types it.
- You choose which computers (or a group of computers) may retrieve the password. Only those can use the account.
- A gMSA needs a **KDS root key** in the domain, created once. Domain controllers use it to generate the passwords.
- The account name ends in `$`, like a computer account. When you set a service to run as it, enter the name as `CORP\gmsa-backup$` and leave the password blank.
- gMSAs fit services, scheduled tasks, IIS application pools and SQL Server. Not every old application supports them.
- A gMSA replaces a **shared service account**. Each service gets its own gMSA, so you can see and limit what each one does.

### In practice
- Create the KDS root key once per forest. In production, wait 10 hours for it to replicate before using it. In a lab only, back-date it:

```powershell
Add-KdsRootKey -EffectiveTime (Get-Date).AddHours(-10)
```

- Create a group for the servers that may use the account, then the gMSA:

```powershell
New-ADGroup -Name "BackupServers" -GroupScope Global -GroupCategory Security
New-ADServiceAccount -Name gmsa-backup -DNSHostName gmsa-backup.corp.example.com `
    -PrincipalsAllowedToRetrieveManagedPassword "BackupServers"
```

- On each server (added to the group, then restarted so it picks up its new group membership), install and test it:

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

### Key terms
- **gMSA**: a service account whose password AD manages.
- **KDS root key**: the key from which gMSA passwords are generated.
- **Service account**: an account an application runs as.
- **Managed password**: a password AD creates and rotates automatically.

## Lesson 5: Fine-grained password policies

The domain password policy treats every user the same. That does not suit a domain where administrators should have stricter rules than a receptionist. A **fine-grained password policy (FGPP)** lets you apply different password and lockout rules to chosen users or groups. The policy object itself is called a **Password Settings Object (PSO)**.

### Key ideas
- A PSO holds the same settings as the domain policy: length, complexity, history, ages and lockout.
- A PSO applies to **users or global security groups**. It cannot be linked to an OU. To target an OU, create a group that contains its users.
- If several PSOs apply, the one with the **lowest precedence number** wins. A PSO applied directly to a user beats one applied through a group.
- A PSO **replaces** the domain policy for its target. It does not add to it, so set every value.
- PSOs need a domain functional level of Windows Server 2008 or higher. Creating them needs Domain Admins rights.
- Typical uses: stricter rules for admins and service accounts, and looser rules for kiosk or shared-device accounts where you accept the trade-off.

### In practice
- Create a PSO for administrators with a 20-character minimum and apply it to a group:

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

### Common mistakes
- Applying a PSO to an OU, which does nothing because only users and global groups work.
- Creating two PSOs with the same precedence for one user.
- Setting only the length and leaving other values at defaults that are weaker than the domain policy.
- Not telling admins that the next password change will need 20 characters.

### Key terms
- **Fine-grained password policy**: a password policy for chosen users or groups.
- **Password Settings Object (PSO)**: the AD object that stores the policy.
- **Precedence**: the number that decides which PSO wins; lowest wins.
- **Resultant policy**: the policy that actually applies to a user.

## Lesson 6: Delegated managed service accounts

A gMSA removes the password problem, but it still has a weakness: its password can be fetched by any server in the allowed group, and an attacker who steals that password can use it from anywhere. Windows Server 2025 adds the **delegated managed service account (dMSA)**, which ties the account to a specific machine identity and is designed so that a service account can be migrated without touching the application.

### Key ideas
- A dMSA is a managed service account whose credentials are bound to the **machine identity** of the computer it runs on, rather than a secret that can be copied. The goal is that stolen credentials are useless on another machine.
- A dMSA needs a Windows Server 2025 domain controller. Servers that use it must be Windows Server 2025 too, and the benefit of the machine binding is strongest where Credential Guard is available.
- A dMSA can be created fresh, or it can **take over** an existing legacy service account. During migration the old account is linked to the dMSA, and the service keeps working under the dMSA without a new password being set in the application.
- After migration is complete, the old account is disabled for interactive use of its password, so the weak shared secret stops being usable.
- Use the right tool for each case. A gMSA is still the right choice when a service runs on several servers at once. A dMSA is aimed at moving old, password-based service accounts onto a managed account with less work.
- A new kind of account is also a new thing to audit. Review who has the right to create service accounts and to edit them in each OU, because broad rights over an OU can be abused to take over accounts.

### In practice
- Check the prerequisites first: domain functional level, and that the domain controllers and target server run Windows Server 2025.
- Create a dMSA with the same cmdlet used for gMSAs:

```powershell
New-ADServiceAccount -Name dmsa-backup -DNSHostName dmsa-backup.corp.example.com `
    -CreateDelegatedServiceAccount -KerberosEncryptionType AES256
```

- To migrate an existing service account, start the migration, let the service run, and then complete it once you have checked that everything works:

```powershell
Start-ADServiceAccountMigration -Identity dmsa-backup -SupersededAccount "CN=svc-backup,OU=Service Accounts,DC=corp,DC=example,DC=com"
Complete-ADServiceAccountMigration -Identity dmsa-backup -SupersededAccount "CN=svc-backup,OU=Service Accounts,DC=corp,DC=example,DC=com"
```

- Check the account and the machine it is tied to with `Get-ADServiceAccount -Identity dmsa-backup -Properties *`.
- Review permissions on service account OUs and write the result into your audit notes: who can create or change these accounts.

### Common mistakes
- Starting a migration before every domain controller is on Windows Server 2025.
- Completing the migration without testing the service while both accounts are linked.
- Treating a dMSA as a replacement for a gMSA on a service that runs on several servers.
- Leaving broad "create all child objects" rights on service account OUs.
- Leaving the old account enabled with its old password after the move.

### Key terms
- **dMSA**: delegated managed service account, new in Windows Server 2025.
- **Machine identity**: the identity a computer proves to the domain, used to bind the account.
- **Migration**: moving a service from a legacy account to a managed one in controlled steps.
- **Superseded account**: the old service account that a dMSA replaces.
