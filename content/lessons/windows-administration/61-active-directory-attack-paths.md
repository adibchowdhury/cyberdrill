# Module 61: Active Directory Attack Paths

Attackers rarely break into a domain controller directly. They start with one ordinary account or one forgotten server and follow a chain of small weaknesses until they reach an account that controls everything. That chain is an **attack path**. This module is written from the defender's side: you will learn how common Active Directory (AD) attack techniques work at a conceptual level, which settings make them possible, how to find those settings in your own domain, how to detect the techniques in logs, and how to fix the worst findings first. Only test the techniques described here in systems you own or are authorised to assess.

## Lesson 1: Kerberoasting and AS-REP roasting

Both attacks target how Kerberos handles passwords for accounts, and both let an attacker guess passwords **offline**, with no failed sign-ins in your logs. The defence is the same idea twice: make the passwords impossible to guess, and make the tickets harder to use.

In the diagram, an ordinary user requests a service ticket and the ticket is copied out of the network. The weak service-account password is guessed offline; the gMSA's long random password is not.

{{visual:kerberoast-gmsa}}

### Key ideas
- **Kerberoasting** targets accounts that have a **service principal name (SPN)**. Any authenticated domain user can ask a domain controller for a service ticket for any SPN. Part of that ticket is encrypted with a key derived from the service account's password.
- The attacker takes the ticket away and tries passwords against it offline. A weak password falls quickly. A long random password does not.
- User accounts that run services (for example a SQL service account) are the usual targets, because people choose their passwords and rarely change them. Computer accounts and **group managed service accounts (gMSAs)** have long random passwords and are not practical targets.
- **AS-REP roasting** targets accounts with the setting **Do not require Kerberos preauthentication**. For these accounts the domain controller returns data encrypted with the account's key to anyone who asks, so it can be guessed offline in the same way.
- Tickets encrypted with the older **RC4** cipher are faster to attack than **AES**. Enforcing AES makes each guess more expensive, but it does not rescue a weak password.
- Detection: ticket requests are logged as event **4769** on domain controllers (look for the ticket encryption type `0x17`, which means RC4, and for one account requesting many different SPNs in a short time). AS-REQ requests are event **4768**, and a preauthentication type of `0` marks an account without preauthentication.

### In practice
- Find user accounts that have an SPN, and their password age:

```powershell
Get-ADUser -Filter 'ServicePrincipalName -like "*"' -Properties ServicePrincipalName, PasswordLastSet, msDS-SupportedEncryptionTypes |
    Select-Object SamAccountName, PasswordLastSet, ServicePrincipalName
```

- Find accounts with preauthentication turned off:

```powershell
Get-ADUser -Filter 'DoesNotRequirePreAuth -eq $true' |
    Select-Object SamAccountName, Enabled
```

- For each finding, ask: is the account still used? Does it have a long random password? Is it a member of a privileged group? A privileged account with an SPN is the worst case.
- Turn preauthentication back on for every account that has no reason to be without it:

```powershell
Set-ADAccountControl -Identity "oldapp" -DoesNotRequirePreAuth $false
```

### Common mistakes
- Using a person's account, or an account in **Domain Admins**, as a service account.
- Setting a service account password once and never changing it.
- Assuming that no failed logons means nobody is guessing. Offline guessing leaves no failed sign-ins.
- Leaving "Do not require Kerberos preauthentication" on after a test or an old application needed it.

### Key terms
- **SPN (service principal name)**: the name that identifies a service running under an account, such as `MSSQLSvc/sql01.corp.example.com:1433`.
- **Kerberoasting**: requesting service tickets to guess a service account's password offline.
- **AS-REP roasting**: the same idea against accounts without Kerberos preauthentication.
- **gMSA (group managed service account)**: a service account whose long random password is managed and rotated by AD.
- **Preauthentication**: a check that proves a user knows the password before the domain controller returns encrypted data.

## Lesson 2: Delegation abuse

**Delegation** lets a service act on a user's behalf, for example a web front end that reads files on a file server as the signed-in user. It is useful, and it is dangerous when it is too broad. A server with the wrong kind of delegation can be turned into a stepping stone to higher privilege.

### Key ideas
- **Unconstrained delegation**: the server receives a copy of each connecting user's ticket-granting ticket (TGT) and can use it to act as that user anywhere. If an attacker controls that server and a privileged user connects to it, the attacker can reuse that user's identity. Domain controllers have this setting by design. No other server should.
- **Constrained delegation**: the server can act for users only toward a listed set of services. This is far safer, but the list still needs review.
- **Resource-based constrained delegation (RBCD)**: the target resource lists which accounts may delegate to it, in the attribute `msDS-AllowedToActOnBehalfOfOtherIdentity`. Someone who can write that attribute on a computer object can grant themselves access to that computer. That makes write permissions on computer objects an attack path.
- Accounts can be protected from delegation: tick **Account is sensitive and cannot be delegated**, or put the account in the **Protected Users** group. Do this for every administrator.
- Another path is the ability to join computers to the domain. By default, any authenticated user can add up to ten computers (`ms-DS-MachineAccountQuota` is 10). Setting it to `0` and joining machines through a controlled process removes an easy first step.
- Detection: review which accounts and computers have delegation set, and watch for changes to `msDS-AllowedToActOnBehalfOfOtherIdentity` and `TrustedForDelegation` in directory change auditing.

### In practice
- List computers and users trusted for unconstrained delegation. Domain controllers are expected. Anything else needs a reason or a fix:

```powershell
Get-ADComputer -Filter 'TrustedForDelegation -eq $true' | Select-Object Name
Get-ADUser -Filter 'TrustedForDelegation -eq $true' | Select-Object SamAccountName
```

- List accounts that are allowed constrained delegation and to what:

```powershell
Get-ADObject -Filter 'msDS-AllowedToDelegateTo -like "*"' -Properties msDS-AllowedToDelegateTo |
    Select-Object Name, msDS-AllowedToDelegateTo
```

- Check the machine account quota and, if your process allows it, set it to zero:

```powershell
Get-ADObject (Get-ADDomain).DistinguishedName -Properties 'ms-DS-MachineAccountQuota' |
    Select-Object 'ms-DS-MachineAccountQuota'
Set-ADDomain -Identity corp.example.com -Replace @{'ms-DS-MachineAccountQuota'='0'}
```

- Mark an administrator account as not delegable:

```powershell
Set-ADUser -Identity "adm-jsmith" -AccountNotDelegated $true
```

### Common mistakes
- Turning on unconstrained delegation for an application server because a vendor said so, without checking what a safer option is.
- Letting many people hold write permission over computer objects.
- Never listing which accounts have delegation, so old entries stay for years.
- Forgetting to protect administrator accounts from delegation.

### Key terms
- **Delegation**: letting a service act on behalf of a user.
- **Unconstrained delegation**: the server may reuse the user's TGT toward any service.
- **Constrained delegation**: the server may act only toward listed services.
- **RBCD**: the target resource decides who may delegate to it.
- **Protected Users**: a built-in group that applies extra protections to its members' credentials.

## Lesson 3: DCSync, Golden and Silver Tickets

The strongest attacks do not guess passwords. They copy secrets, then use them. Understanding what is copied tells you what to protect and how to recover.

### Key ideas
- **DCSync** abuses the directory replication protocol. Domain controllers copy password data to each other, and any account with the replication permissions (**Replicating Directory Changes** and **Replicating Directory Changes All**) can ask for the same data. A domain controller is not needed for the attack: an account with those rights, used from any computer that can reach a domain controller, is enough.
- By default, only Domain Admins, Enterprise Admins, Administrators and domain controllers hold those rights. Any other account that has them (for example an old backup or sync account) is a high-value target and a finding.
- The **krbtgt** account is the key behind every TGT. A **Golden Ticket** is a forged TGT made with the krbtgt key, so it can claim any identity and lasts as long as the attacker chooses until the key changes.
- A **Silver Ticket** is a forged service ticket made with one service account's key. It is narrower than a Golden Ticket, because it works only for that service, and it never touches the domain controller, which makes it harder to see. Using gMSAs and computer accounts with long random keys limits the damage.
- Detection of DCSync: with **Audit Directory Service Access** on, domain controllers log event **4662** when someone reads an object with the replication permission. A 4662 from an account that is not a domain controller is suspicious. The two permissions appear in the log as the GUIDs `1131f6aa-9c07-11d1-f79f-00c04fc2dcd2` and `1131f6ad-9c07-11d1-f79f-00c04fc2dcd2`.
- Recovery from a possible krbtgt theft: reset the krbtgt password **twice**, with enough time between the resets (at least the maximum ticket lifetime, ten hours by default) for replication and for existing tickets to age out. Resetting once leaves the previous key valid. Use Microsoft's published krbtgt reset script and plan this with the team, because resetting it too quickly breaks sign-in for users who hold valid tickets.

### In practice
- List who holds replication permission on the domain root (review the output; do not change it unless you know why it is there):

```powershell
$dn = (Get-ADDomain).DistinguishedName
(Get-Acl "AD:$dn").Access |
    Where-Object { $_.ObjectType -in '1131f6aa-9c07-11d1-f79f-00c04fc2dcd2','1131f6ad-9c07-11d1-f79f-00c04fc2dcd2' } |
    Select-Object IdentityReference, ObjectType
```

- Check when the krbtgt password was last set:

```powershell
Get-ADUser krbtgt -Properties PasswordLastSet | Select-Object PasswordLastSet
```

- Turn on auditing so the evidence exists: enable **DS Access > Audit Directory Service Access** (success) in the Default Domain Controllers Policy, and forward domain controller security logs to your central log (Module 85).

### Common mistakes
- Giving a backup or sync service account the replication permissions "so it works" and forgetting it.
- Not auditing directory service access, so DCSync would leave no evidence.
- Having not reset the krbtgt password in years, which means any past theft is still usable.
- Resetting krbtgt twice in quick succession without planning, causing sign-in failures.

### Key terms
- **DCSync**: asking a domain controller to replicate password data, using replication permissions.
- **krbtgt**: the account whose key signs every TGT.
- **Golden Ticket**: a forged TGT made with the krbtgt key.
- **Silver Ticket**: a forged service ticket made with a service account's key.
- **Replicating Directory Changes**: the permissions that allow replication requests.

## Lesson 4: Mapping attack paths and health checks

Fixing one weakness at a time does not tell you which one matters most. An **attack path** connects them: a user who can reset a helper's password, who is local admin on a server, where a Domain Admin has an open session. Tools let defenders draw these paths, then break the shortest ones.

### Key ideas
- Attack path tools build a graph of users, groups, computers and the permissions or sessions between them, then show the shortest path to a target such as **Domain Admins**. BloodHound is a widely used example. Use it only in domains you are authorised to assess.
- Health-check tools score a domain against known weaknesses. **PingCastle** and **Purple Knight** are examples. They report things such as stale privileged accounts, accounts with old passwords, risky delegation, weak Kerberos settings and dangerous permissions on AD objects.
- Collection tools read data from the directory with normal user rights, so they are cheap to run. That also means an attacker can run them too. Anything you can see, an attacker with any domain account can see.
- The goal is not a perfect score. It is to remove the **shortest and cheapest paths** to Tier 0 (Module 60), then repeat.
- Treat each finding as a path step, not a separate bug. A forgotten admin session is only dangerous if an attacker can reach that server, so fix the access to that server too.
- Run the assessment on a schedule, such as monthly, and keep the results. A trend that gets better is the evidence a manager or auditor asks for.

### In practice
- Agree scope and time with the owner of the domain before you collect anything, and store the output as sensitive: it is a map of how to attack your own network.
- After a run, sort the findings by what they reach. Start with: paths to Domain Admin, privileged accounts with SPNs, unconstrained delegation, and unexpected replication rights.
- Write each path in plain words in the ticket: "Any user can read the password of the svc-backup account in the Staff OU description. svc-backup is local admin on HQ-FS01, where Domain Admin sessions are common."
- Re-run the tool after each fix and record that the path is gone.

### Common mistakes
- Running a tool and filing the report without fixing anything.
- Starting with the long list of low-risk findings and never reaching the short paths to Domain Admin.
- Storing the raw output on a shared drive that many people can read.
- Treating a high score as proof of security. The tool only checks what it knows about.

### Key terms
- **Attack path**: a chain of permissions, sessions and weaknesses that leads to a more privileged account.
- **BloodHound**: a tool that graphs AD relationships to show paths to privileged accounts.
- **PingCastle / Purple Knight**: health-check tools that score a domain against known weaknesses.
- **Tier 0**: the accounts and systems that control identity, such as domain controllers.
- **Shortest path**: the path to a target with the fewest and easiest steps.

## Lesson 5: Fix the top findings

A long report is not a fix. Pick the highest-risk findings, change them safely, and prove that the path is closed. This lesson puts the module together using the scenario: three user-based service accounts have SPNs and weak passwords. Move them to gMSAs and enforce AES.

### Key ideas
- Prioritise by what an attacker gains and how easy the step is. A privileged account with an SPN and a weak password goes before an unused account with a strange setting.
- **Replace the account type where you can.** A gMSA has a long random password that AD generates and rotates for you, so the Kerberoasting risk drops sharply. Not every application supports gMSAs, so check first.
- Where an account must stay a normal user account, give it a long random password (25 characters or more), store it in a secrets vault, rotate it on a schedule, and remove it from privileged groups.
- **Enforce AES**: set the supported encryption types on service accounts to AES128 and AES256, then confirm that the services still work. Disabling RC4 domain-wide is a bigger change that needs testing of older systems first.
- Make changes in a pilot or a maintenance window. Have a rollback ready: the old account stays disabled but not deleted until the service has run cleanly for a while.
- Prove the result. Re-run the SPN query and look for event 4769 with ticket encryption type `0x17` for those services. They should disappear.

### In practice
- Make sure a KDS root key exists (needed once per forest for gMSAs). In a lab you can make it usable immediately. In production, create it and wait for replication (about ten hours) before use:

```powershell
Get-KdsRootKey
# Lab only: Add-KdsRootKey -EffectiveTime ((Get-Date).AddHours(-10))
```

- Create the gMSA, allow the servers that run the service to retrieve its password, and install it on each server:

```powershell
New-ADServiceAccount -Name "gmsa-sql" -DNSHostName "gmsa-sql.corp.example.com" `
    -PrincipalsAllowedToRetrieveManagedPassword "SqlServers" `
    -KerberosEncryptionType AES128,AES256
# On each SQL server:
Install-ADServiceAccount -Identity "gmsa-sql"
Test-ADServiceAccount -Identity "gmsa-sql"
```

- Change the service to run as `CORP\gmsa-sql$` (the trailing `$` is part of the name) with a blank password, then restart the service and test the application.
- For an account that must remain a user account, enforce AES and review the setting:

```powershell
Set-ADUser -Identity "svc-legacy" -KerberosEncryptionType AES128,AES256
Get-ADUser -Identity "svc-legacy" -Properties msDS-SupportedEncryptionTypes |
    Select-Object SamAccountName, msDS-SupportedEncryptionTypes
```

- Disable the old account, then delete it after the agreed waiting period. Record each change in the ticket with the date and who approved it.
- Finish by re-running the health check and keep the before and after results.

### Common mistakes
- Switching a service to a gMSA in production without testing the application first.
- Forgetting to give each server permission to retrieve the gMSA password, so the service fails to start.
- Enforcing AES on an account without checking that the service and its clients support it.
- Deleting the old account straight away, with no way back.
- Closing the ticket without re-running the check that found the problem.

### Key terms
- **gMSA**: a service account with an AD-managed, automatically rotated password.
- **KDS root key**: the key that the Key Distribution Service uses to generate gMSA passwords.
- **Supported encryption types**: the Kerberos ciphers an account allows, such as AES128 and AES256.
- **Rollback**: a planned way to return to the previous state if a change fails.
- **Residual risk**: the risk that remains after a fix, which you record and review.
