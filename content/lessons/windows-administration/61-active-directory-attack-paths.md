# Module 61: Active Directory Attack Paths

Attackers rarely break into a domain controller directly. They start with one ordinary account or one forgotten server and follow a chain of small weaknesses until they reach an account that controls everything. That chain is an **attack path**. This module is written from the defender's side: you will learn how common Active Directory (AD) attack techniques work at a conceptual level, which settings make them possible, how to find those settings in your own domain, how to detect the techniques in logs, and how to fix the worst findings first. Only test the techniques described here in systems you own or are authorised to assess.

## Lesson 1: Kerberoasting and AS-REP roasting

Suppose the finance department's reporting tool runs on a SQL Server under an account called `svc-sql`. Someone set its password to something memorable in 2019 and nobody has touched it since. This lesson shows why that single account can be the first step toward taking over a domain, even though no one ever types a wrong password against it. By the end you should be able to explain how Kerberoasting and AS-REP roasting work, find the accounts in your own domain that are exposed, and describe the two fixes: strong passwords and tighter ticket settings.

### How Kerberos hands out tickets

Kerberos is the sign-in protocol Active Directory uses. When you sign in, the **domain controller** (the server that holds the directory and checks passwords) gives you a **ticket-granting ticket**, or TGT: proof that you signed in. When you later want to use a service, such as a database or a file share, you show your TGT to the domain controller and ask for a **service ticket** for that service. You then present the service ticket to the service itself.

The domain controller must know which account runs which service. That link is the **service principal name**, or SPN, a name such as `MSSQLSvc/sql01.corp.example.com:1433` stored on the account that runs the service. When the domain controller builds a service ticket, it encrypts part of it with a key derived from the password of the account that owns the SPN. The service can then decrypt the ticket because it runs under that account and knows the key.

### Kerberoasting: guessing a service password offline

Here is the weakness. The domain controller does not check whether you are allowed to use a service before it issues a ticket for it. Any signed-in domain user can ask for a service ticket for any SPN. The ticket contains data encrypted with the service account's password-derived key, so an attacker who holds one ordinary account can request tickets for every account with an SPN, copy them off the network, and try passwords against them on their own computer. That is **Kerberoasting**.

Two details make it dangerous. First, the guessing is **offline**: the attacker tests passwords against a copy, so there are no failed sign-ins on your domain controllers and no lockouts. Second, only the password protects the ticket. A long random password means billions of years of guessing. A password a person chose, such as a season and a year, can fall in minutes on a fast computer.

The accounts at risk are therefore **user accounts that run services**, because humans picked their passwords and rarely change them. Computer accounts and **group managed service accounts (gMSAs)** have long random passwords that Active Directory generates and rotates, so they are not practical targets. The diagram below shows the flow: follow the ticket from the request to the offline guessing, and compare the weak service account with the gMSA.

{{visual:kerberoast-gmsa}}

The worst case is a privileged account with an SPN, for example a service account that is a member of Domain Admins. Guessing one password then hands over the whole domain.

### AS-REP roasting: the same idea at sign-in

Normally, when you ask for a TGT, you must first prove you know your password. This step is **Kerberos preauthentication**: your computer encrypts the current time with your key, and the domain controller checks it before replying. Without it, the domain controller would hand encrypted data to anyone who asks.

An account with the setting **Do not require Kerberos preauthentication** skips that step. The domain controller returns a response (the AS-REP) encrypted with the account's key to anyone who asks for it by name, so an attacker can take it away and guess the password offline just as with Kerberoasting. This setting is rare and usually left over from an old application or a test. Few accounts should have it, and no privileged account should.

### Making each guess harder

Kerberos can encrypt tickets with different ciphers. The old **RC4** cipher is much faster to attack than **AES**, the modern one. If you set an account to support only AES128 and AES256, each guess costs the attacker more. This does not rescue a weak password, but it helps a good one hold up for longer, and it removes the RC4 tickets that are easy to spot in logs. The setting is stored on the account in the attribute `msDS-SupportedEncryptionTypes`. Check that the service and the computers that use it support AES before you change it, or connections to the service will fail.

### Detecting it

Ticket requests are logged on domain controllers as event **4769**. Two things stand out: a ticket encryption type of `0x17`, which means RC4, and one account requesting tickets for many different SPNs within a short time, which no normal user does. Requests for a TGT are event **4768**, and a preauthentication type of `0` marks an account that does not require it. Because the guessing is offline, these logs show the theft of tickets, not the cracking. If you see a burst of requests, do not wait for proof of cracking: change the passwords of the accounts whose tickets were requested, starting with the privileged ones.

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

### Key ideas

- Any authenticated user can request a service ticket for any SPN. Part of the ticket is encrypted with a key from the service account's password.
- Kerberoasting guesses that password offline, so it causes no failed sign-ins. Weak passwords fall quickly, long random ones do not.
- User accounts running services are the targets. Computer accounts and gMSAs have long random passwords.
- AS-REP roasting does the same against accounts without Kerberos preauthentication.
- Enforcing AES makes guesses more expensive but does not replace a strong password.
- Event 4769 (encryption type `0x17`, many SPNs from one account) and event 4768 help detection.

### Key terms
- **SPN (service principal name)**: the name that identifies a service running under an account, such as `MSSQLSvc/sql01.corp.example.com:1433`.
- **Kerberoasting**: requesting service tickets to guess a service account's password offline.
- **AS-REP roasting**: the same idea against accounts without Kerberos preauthentication.
- **gMSA (group managed service account)**: a service account whose long random password is managed and rotated by AD.
- **Preauthentication**: a check that proves a user knows the password before the domain controller returns encrypted data.

## Lesson 2: Delegation abuse

A company's intranet site runs on a web server called HQ-WEB01. When Priya opens the site, it reads her documents from a file server, and it must read them as Priya, not as a general account, so that she sees only what she is allowed to see. The web server needs to act on Priya's behalf toward another server. This is **delegation**, and this lesson explains how it works, why too-broad delegation turns a server into a way to higher privilege, and how to find and tighten it.

### Why services need to act as the user

Kerberos tickets prove who you are to one service. Normally the web server receives Priya's ticket for itself and cannot use it anywhere else. If it needs to call the file server for Priya, the domain controller has to allow the web server to ask for tickets in her name. Without delegation, you would have to give the web server its own powerful account and let it see everything, which is worse. Delegation lets the web server see only what Priya may see. The risk is that the permission to act as a user is also the permission to impersonate one, and a defender needs to know which servers hold it.

### Unconstrained delegation

With **unconstrained delegation**, any user who connects to the server hands over a copy of their ticket-granting ticket, the TGT from lesson 1. The server keeps it in memory and can use it to ask for tickets to any service in the domain, as that user. Nothing limits where.

The danger follows directly. If an attacker takes over a server with unconstrained delegation and then persuades a privileged user, such as a Domain Admin, to connect to it (perhaps by raising a support ticket that sends an administrator to look), the attacker now holds that administrator's TGT and can act as them everywhere. Domain controllers have this setting by design, because they must. No other server should, and every one you find is either a leftover or a finding.

### Constrained delegation

**Constrained delegation** fixes the main problem: the server is allowed to act for users only toward a listed set of services, for example only the file service on HQ-FS01. If HQ-WEB01 is compromised, the attacker can use delegation only toward that list. This is safer, but the list still deserves a review, because a service that sits on the list inherits the risk. If the list contains the file server and that server also has sensitive data, so does the path.

### Resource-based constrained delegation

In the older model an administrator edits the front-end server's account to say where it may delegate. In **resource-based constrained delegation (RBCD)** the decision moves to the target. The file server lists which accounts may delegate to it, in its attribute `msDS-AllowedToActOnBehalfOfOtherIdentity`.

That moves the risk. Anyone who can write that attribute on a computer object can name an account they control as allowed to act for any user toward that computer. In other words, write permission on a computer object becomes a way to gain access to the computer. Check who can modify computer objects: it is an attack path of its own.

A related weakness is who may add computers to the domain. By default every authenticated user can join up to ten computers, controlled by the value `ms-DS-MachineAccountQuota` (default 10). An attacker with one ordinary account can create a new computer account they fully control and use it as the account in a delegation attack. Administrators and anyone with delegated permission to create computer accounts are not limited by it. Setting the quota to `0` and joining machines through a controlled process, such as a dedicated group that is allowed to join them, removes an easy first step.

### Protecting the accounts that matter

You can protect individual accounts from delegation. Tick **Account is sensitive and cannot be delegated** on the account, or place it in the **Protected Users** group, which also stops its credentials from being cached in weaker forms. Do this for every administrator account: even if an attacker controls a delegating server, an administrator who cannot be delegated cannot be impersonated through it. Protected Users also blocks the older NTLM sign-in method and the weaker RC4 cipher for its members, stops them being delegated at all, and limits their TGT to four hours without renewal, so test an account's applications before you add it. The group needs a domain functional level of Windows Server 2012 R2 or later, and its device protections apply only when the member signs in from Windows 10, Windows 11 or Windows Server 2012 R2 or later.

### How to notice trouble

Review which accounts and computers have delegation configured on a regular schedule, because old entries stay for years. In directory change auditing, watch for modifications to `msDS-AllowedToActOnBehalfOfOtherIdentity` and to the `TrustedForDelegation` flag. A change to either is rare and worth a look. Keep a short written list of every account and computer that is allowed to delegate, with the reason and an owner. When the audit shows a change that is not on the list, you can tell at once whether it is a mistake or an attack, and you can retire the entries whose application no longer exists.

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

### Key ideas

- Delegation lets a service act for a user. It is useful and dangerous when too broad.
- Unconstrained delegation stores each connecting user's TGT on the server. Only domain controllers should have it.
- Constrained delegation limits where the server can act, but the list needs review.
- With RBCD the target decides, so write permission on computer objects is an attack path.
- `ms-DS-MachineAccountQuota` of 10 lets any user add computers. Setting it to 0 removes an easy first step.
- Mark administrators as sensitive and not delegable, or put them in Protected Users, and audit delegation changes.

### Key terms
- **Delegation**: letting a service act on behalf of a user.
- **Unconstrained delegation**: the server may reuse the user's TGT toward any service.
- **Constrained delegation**: the server may act only toward listed services.
- **RBCD**: the target resource decides who may delegate to it.
- **Protected Users**: a built-in group that applies extra protections to its members' credentials.

## Lesson 3: DCSync, Golden and Silver Tickets

The strongest attacks in this module do not guess anything. Once an attacker has enough rights, they copy the secrets that Active Directory itself uses, then use them to look like anyone they like. This lesson explains what is copied, why that gives so much power, how to see it happening, and how you recover. You will learn the permissions to check on your own domain, the one account whose key matters most, and why a krbtgt reset is done twice.

### How domain controllers share password data

A domain usually has several domain controllers, and they must all agree on every password. So they continuously **replicate**: each one asks others for changes to the directory, including the password hashes of accounts. A **hash** is a one-way scrambled form of a password that the system stores instead of the password itself. It cannot be reversed directly, but holding the hash can be enough to sign in, because the protocol uses the hash, not the text.

Replication is controlled by permissions on the domain object. The two that matter are **Replicating Directory Changes** and **Replicating Directory Changes All**. An account that holds both can ask a domain controller for password data, and the controller treats it as a fellow domain controller.

### DCSync

**DCSync** is an attack that uses exactly this. The attacker does not need to be on a domain controller or to run anything on it. Any account that holds the two replication permissions, used from any computer that can reach a domain controller, can send a replication request and receive the password hashes of any account, including the most privileged ones.

By default only Domain Admins, Enterprise Admins, Administrators and domain controllers hold these rights. The trouble comes from accounts that were given them for convenience: an old backup product, a directory sync tool, a migration account. Each is a high-value target, because compromising it is as good as compromising a domain admin. Finding an unexpected account with replication rights is a serious finding.

Detection depends on auditing. With **Audit Directory Service Access** turned on, domain controllers log event **4662** when an object is accessed with a replication permission. The permissions appear in the log as the GUIDs `1131f6aa-9c07-11d1-f79f-00c04fc2dcd2` and `1131f6ad-9c07-11d1-f79f-00c04fc2dcd2`. A 4662 with those GUIDs from an account that is not a domain controller is suspicious. Without the audit setting, DCSync leaves no useful trace.

### The krbtgt account and Golden Tickets

Every TGT in the domain is signed with the key of one account, **krbtgt**. It exists in every domain, is disabled for sign-in, and its only job is to hold that key. If an attacker obtains its hash, for example through DCSync, they can build their own TGT, called a **Golden Ticket**. The forged ticket can name any user, including accounts that do not exist, with any group memberships, and claim any lifetime. The domain controllers accept it because it is signed with the right key. The ticket works until the krbtgt key changes, even if the attacker's original access is long gone.

### Silver Tickets

A **Silver Ticket** is the same idea at smaller scale. The attacker holds the key of one service account, perhaps from the Kerberoasting in lesson 1, and forges service tickets for that one service. It is narrower than a Golden Ticket, because it works only against that service. It is also quieter, because the forged ticket goes straight to the service and never touches a domain controller, so there is no ticket request to log. Services using gMSAs or computer accounts have long random keys that cannot be guessed, which limits this risk.

### Recovery: resetting krbtgt twice

If you suspect that the krbtgt key was stolen, the fix is to change it. The account keeps the current password and the previous one, so that tickets issued just before a change stay valid. That is why the password must be reset **twice**: one reset leaves the stolen key as the "previous" one and still valid. Wait at least ten hours between the two resets, the default maximum lifetime of a user or service ticket (wait longer if your domain policy sets a longer lifetime), so that replication completes and legitimate tickets age out. Resetting twice in quick succession invalidates every existing ticket at once, which breaks sign-in for users and services until they request new tickets. Plan it with the team, and use Microsoft's published krbtgt reset script rather than doing it by hand. Even if there was no incident, resetting on a schedule limits the useful life of any past theft.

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

### Key ideas

- DCSync asks a domain controller to replicate password data, using the Replicating Directory Changes and Replicating Directory Changes All permissions. It works from any computer that can reach a domain controller.
- Only Domain Admins, Enterprise Admins, Administrators and domain controllers should hold them. Any other account is a finding.
- The krbtgt key signs every TGT. A Golden Ticket forged with it can claim any identity until the key changes.
- A Silver Ticket is forged for one service with that service account's key and never touches a domain controller.
- Detect DCSync with Audit Directory Service Access and event 4662.
- Recover by resetting krbtgt twice, with at least the maximum ticket lifetime between resets.

### Key terms
- **DCSync**: asking a domain controller to replicate password data, using replication permissions.
- **krbtgt**: the account whose key signs every TGT.
- **Golden Ticket**: a forged TGT made with the krbtgt key.
- **Silver Ticket**: a forged service ticket made with a service account's key.
- **Replicating Directory Changes**: the permissions that allow replication requests.

## Lesson 4: Mapping attack paths and health checks

By now you have a list of weaknesses: service accounts with weak passwords, a server with unconstrained delegation, an old account with replication rights. Which do you fix first? The answer depends on how they connect, and that is what an attack path shows. This lesson explains how defenders map those connections with tools, how to run an assessment safely, and how to turn a long report into a short list of jobs.

### Why single findings mislead

Think of a real chain. Any staff member can read a note in a directory description that happens to hold a password for `svc-backup`. That account is a local administrator on HQ-FS01. A Domain Admin often has a session open on HQ-FS01. Each step is small and, taken alone, looks like low risk. Together they lead from any staff account to the whole domain. That chain is an **attack path**: a series of permissions, sessions and weaknesses that leads to a more privileged account.

Fixing weaknesses at random leaves the chain intact if you miss the one link that matters. Mapping the paths tells you which single fix cuts the most routes.

### Graph tools

Attack path tools collect data from the directory and from computers, building a graph in which users, groups and computers are points and permissions, group memberships and open sessions are the lines between them. You then ask the tool for the **shortest path** from a starting point, such as any user, to a target such as **Domain Admins**. The path with the fewest and easiest steps is the one an attacker would take. **BloodHound** is a widely used example. Only run such a tool in a domain you are authorised to assess.

The collection reads data with ordinary user rights, so it is cheap and quiet. The same applies to attackers: anything you can see this way, an attacker with a single domain account can see too. That is the argument for running it yourself first.

### Reading a path as a defender

Take the chain above and read it backwards, because that is how you break it. The Domain Admin session on HQ-FS01 exists because administrators use that server for routine work, so the fix is a rule that Tier 0 accounts never sign in to member servers. The local administrator rights of `svc-backup` exist because the backup product asked for them, so ask whether it needs them or whether a narrower right would do. The password in the description field exists because someone wanted a reminder, so remove it and change the password. Each of the three fixes breaks the path alone, but the first also breaks every other path through that server, which makes it the best value.

### Health-check tools

A second kind of tool scores the domain against a long list of known weaknesses. **PingCastle** and **Purple Knight** are examples. They report things such as privileged accounts that have not signed in for a year, passwords that have not changed in a decade, risky delegation, weak Kerberos settings, and dangerous permissions on directory objects. The output is a score and a list, which is easy to hand to a manager and to repeat each month.

A good score does not mean the domain is secure. The tool checks only what it knows about, and it cannot see a mistake that nobody has written a check for.

### Working the results

The goal is not a perfect score but to remove the **shortest and cheapest paths** to **Tier 0**, the accounts and systems that control identity, from module 60. Sort the findings by what they reach. Start with paths to Domain Admin, privileged accounts with SPNs, unexpected delegation and unexpected replication rights, then move to the long list of low-risk items.

Treat each finding as a step on a path, not a separate bug. A forgotten administrator session is dangerous only if an attacker can reach that server, so the fix may be to restrict who can sign in to that server, or to stop administrators using it. Write each path in plain words in the ticket so the person who owns the fix understands why it matters.

### Keeping the record

Run the assessment on a schedule, for example monthly, and keep the results. A trend that improves is the evidence a manager or auditor asks for. Treat the raw output as sensitive: it is a map of how to attack your own network, so keep it where only the security team can read it. When you report to managers, give them the paths in plain words and the count of paths remaining, not the raw files. Delete collection files once the report is written and the fixes are tracked in tickets.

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

### Key ideas

- An attack path chains small weaknesses into a route to a privileged account. Single findings hide the chain.
- Graph tools such as BloodHound show the shortest path to a target like Domain Admins. Run them only where you are authorised.
- Health-check tools such as PingCastle and Purple Knight score a domain against known weaknesses. A good score is not proof of security.
- Anyone with a domain account can run the same collection, so run it first.
- Remove the shortest, cheapest paths to Tier 0 first, then repeat on a schedule and keep the results safe.

### Key terms
- **Attack path**: a chain of permissions, sessions and weaknesses that leads to a more privileged account.
- **BloodHound**: a tool that graphs AD relationships to show paths to privileged accounts.
- **PingCastle / Purple Knight**: health-check tools that score a domain against known weaknesses.
- **Tier 0**: the accounts and systems that control identity, such as domain controllers.
- **Shortest path**: the path to a target with the fewest and easiest steps.

## Lesson 5: Fix the top findings

A long report is not a fix. The ticket for this module says: three user-based service accounts have SPNs and weak passwords. Move them to gMSAs and enforce AES. This lesson puts the whole module together. You will decide what to fix first, change it without breaking the service it runs, and prove that the path is closed.

### Deciding what to fix first

Rank each finding by two questions: what does an attacker gain, and how easy is the step? A privileged account with an SPN and a weak password sits at the top, since one guess ends the game. An unused account with an odd setting sits near the bottom. Findings that appear on the shortest paths from lesson 4 come before findings that do not. Write the reason beside each so that someone else can follow your order. In this scenario the three service accounts all have SPNs and weak passwords, so look at which of them is in a privileged group, which runs the most important application, and which one the shortest-path tool already shows on a route to Domain Admins. Fix those in that order.

### Replace the account type where you can

For a service account that is an ordinary user account, the strongest fix is a **group managed service account (gMSA)**. Active Directory generates its password, makes it long and random, and rotates it automatically, and the servers that run the service fetch it from a domain controller. No human ever knows or types it, so there is nothing to guess and the Kerberoasting risk drops sharply. Not every application supports gMSAs, since the service must be able to run under one, so check before you plan the change. Microsoft recommends configuring AES for these accounts.

Before the first gMSA can exist, the domain needs a **KDS root key**, which the Key Distribution Service uses to calculate the passwords. It is created once per forest, and in production you wait for it to replicate (about ten hours) before use.

### When the account has to stay a user account

If a gMSA is not possible, reduce the risk another way. Give the account a long random password of 25 characters or more, store it in a secrets vault, rotate it on a schedule, and remove it from privileged groups. A service that needs Domain Admin rights is a design problem to raise with its owner. Ask the vendor what rights the service really needs. Most need far less, such as the right to log on as a service and access to its own data folder. Until the account is fixed, a long random password and the removal of group memberships are still a large improvement over what you started with.

### Enforce AES

Set the supported encryption types for the service accounts to AES128 and AES256, then confirm the services still work. Make this change per account first. Disabling RC4 for the whole domain is a bigger change that needs testing of older systems, because an old client or device that supports only RC4 will stop connecting. Check the 4769 events first: if the same service still receives RC4 requests from some client, find out which client and whether it can be updated, and fix it before you remove RC4 for that service. This way the change breaks nothing that you did not already know about.

### Make the change safely

These changes affect services people use. Do them in a pilot or a maintenance window, with a rollback ready: disable the old account instead of deleting it, and keep it until the service has run cleanly for an agreed time. Typical failures are forgetting to give the servers permission to fetch the gMSA password, so the service cannot start, and changing the service logon without restarting it. Tell the application owner before the window, check the application afterwards with a real task such as running a report, and keep the old account's password in the vault until you close the change.

### Prove the result

A fix you did not check is only a hope. Re-run the query that found the accounts, and look in the logs for event 4769 with ticket encryption type `0x17` for those services: after the change, they should be gone. Run the health check again and keep the before and after results in the ticket. Record any risk that remains, such as an account that had to stay a user account, with its owner and a review date. This remaining risk is called **residual risk**, and writing it down is what separates a managed risk from a forgotten one. Close the ticket only when the checks show the change worked.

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

### Key ideas

- Prioritise by what an attacker gains and how easy the step is. A privileged account with an SPN and a weak password comes first.
- A gMSA has a long random password that AD rotates, so Kerberoasting drops sharply. Check that the application supports it.
- Where an account must stay a user account, use a long random password in a vault, rotate it and remove it from privileged groups.
- Enforce AES per account and test before touching RC4 domain-wide.
- Use a pilot or window with a rollback. Prove the result by re-running the query and checking event 4769.

### Key terms
- **gMSA**: a service account with an AD-managed, automatically rotated password.
- **KDS root key**: the key that the Key Distribution Service uses to generate gMSA passwords.
- **Supported encryption types**: the Kerberos ciphers an account allows, such as AES128 and AES256.
- **Rollback**: a planned way to return to the previous state if a change fails.
- **Residual risk**: the risk that remains after a fix, which you record and review.
