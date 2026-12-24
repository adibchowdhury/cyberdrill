# Module 55: Directory and Active Directory Security

**Active Directory (AD)** is the directory service most organisations use to hold their users, computers and groups and to decide who may sign in to what. Whoever controls it controls almost everything else, so it is a favourite target and a priority to defend. This module covers why the directory matters, how Kerberos and NTLM authentication work, the common attack paths and the defences against them, tiered administration, how to audit and monitor AD, and how to protect it from ransomware operators. It teaches the defender's view: what the attacks look like in logs and which settings stop them. Examples use invented names (the domain `corp.example`) and the documentation address ranges.

## Lesson 1: Why the directory is the crown jewels

Imagine you work on the IT team of a company called Corp Example, with 600 staff. Every morning each person types a username and password, and then, without typing anything else, opens email, reaches the shared drives, prints, and connects to the finance application. One system makes that possible: the directory. By the end of this lesson you should be able to explain what Active Directory stores, why one compromised directory is a compromise of the whole organisation, and what the three parts of defending it are.

### What a directory service does

A **directory service** is a database of the things a network needs to know about: which users exist, which computers belong to the company, which groups people are in, and what each of them is allowed to do. It also answers questions in real time. When Priya from accounts signs in, a server checks her password against the directory. When she opens a file share, the file server asks the directory which groups she belongs to and compares them with the permissions on the folder.

Active Directory is Microsoft's directory service, and it runs on Windows Server machines called **domain controllers (DCs)**. A **domain** is a set of users and computers managed together, here `corp.example`. Every DC holds a copy of the domain's directory and keeps it in step with the others, so staff can still sign in if one DC is down. A **forest** is one or more domains that trust each other and share one directory design. Microsoft treats the forest, not the domain, as the real security boundary: an administrator who gains full control in one domain can usually reach the others in the same forest.

### Why one compromise becomes total

The DC stores a secret for every account: a **password hash**, which is a one-way scrambled form of the password that the system can compare against but that cannot simply be reversed. These live in a database file on each DC called `NTDS.dit`. Anyone who can copy that file, or who can persuade a DC to hand over its contents, holds the means to act as every user in the company, including the most powerful ones.

Power in AD comes from group membership. Members of **Domain Admins** can manage everything in their domain, and members of **Enterprise Admins** can manage the whole forest. An attacker who reaches either group no longer needs to break into machines one at a time. They can install software on every computer, read any file server, create new accounts and switch off security tools.

Now add what depends on the directory. File servers, email, the VPN, printers and many business applications trust AD to say who someone is. Companies that use Microsoft 365 often synchronise their accounts from AD into the cloud, so the same identities open cloud mail and documents. A weakness in the directory therefore reaches every system that trusts it. This is why ransomware groups, when they get a foothold on one laptop, usually work toward domain admin first and only then encrypt anything (module 2). Encrypting one laptop earns little; encrypting everything at once, with the backups already deleted, earns a lot.

### Why it is usually misconfiguration, not a software flaw

You might expect directory compromises to come from a clever bug in Windows. Occasionally they do, and patching domain controllers first matters. But far more often the attacker uses features working exactly as designed, in a directory that has drifted into a weak state over many years. A directory is old: it was created when the company was small, administrators came and went, applications were installed by people who gave their service accounts more rights than needed, and nobody went back to remove them.

Typical results are forty people in Domain Admins because it "fixes the permission error", service accounts with passwords nobody has changed in a decade, settings that let a server impersonate users to other servers (called delegation, covered in lesson 3), and old protocols left switched on for software that was retired years ago. None of this is a vulnerability to patch. Each is a decision to review, which is why auditing the directory is a core defensive job.

### The three parts of defending it

Defence follows a simple shape, and the rest of this module fills it in. First, **reduce** the attack surface: fewer privileged accounts, tidy service accounts and fewer old protocols, because each unnecessary privilege is a door an attacker may find. Second, **protect** the accounts and machines that matter most: domain controllers and administrator accounts get stricter rules than everything else (lesson 4). Third, **detect** misuse quickly: even a well-run directory gets attacked, and the difference between a small incident and a disaster is often how soon someone notices a strange group change or a burst of ticket requests (lesson 5, and the monitoring modules that came before this).

You can see a first useful fact about your directory in minutes. Counting who sits in the privileged groups is often the most revealing finding in an audit, because it is quick to do and the number is usually higher than anyone expected. The next lessons explain how an attacker uses those accounts and how you take the opportunity away.

### In practice

- Your manager asks, "How exposed is our directory?" Start by listing the privileged groups and their members. This command lists everyone, including members of nested groups, in Domain Admins:

```powershell
Get-ADGroupMember -Identity "Domain Admins" -Recursive |
  Select-Object Name, SamAccountName, ObjectClass
```

`Get-ADGroupMember` reads a group's members, `-Recursive` also expands groups placed inside the group, and `Select-Object` keeps three columns. Each row you cannot explain is a question for the account's owner. The cmdlet comes from the ActiveDirectory PowerShell module, installed with the Remote Server Administration Tools.
- Treat domain controllers as the most sensitive servers you own: few people log on to them, they are patched first, and they sit in a restricted network zone (module 20).
- Keep a current diagram of the forest, the domains, the trusts between them and where the DCs are. In an incident you will not have time to discover it.

### Common mistakes

- Treating AD as "just the user list" and giving it the same care as an ordinary file server.
- Letting Domain Admins grow because adding a person to it is the quick way to clear a permission error.
- Forgetting that cloud services synchronised from AD inherit its weaknesses.

### Key ideas

- A directory service stores identities and answers who may sign in and what each identity may reach. In AD, domain controllers hold and serve the directory, and the forest is the security boundary.
- Domain controllers hold a password hash for every account, so control of the directory means the ability to act as anyone.
- Many systems trust AD, so a weakness in it spreads to file servers, email, VPN and cloud sign-in.
- Most AD weaknesses are misconfigurations that build up over time, not software flaws.
- Defence has three parts: reduce the attack surface, protect the key accounts and servers, and detect misuse quickly.

### Key terms

- **Active Directory (AD)**: Microsoft's directory service for identities and access in a Windows network.
- **Domain controller (DC)**: a server that holds a copy of the directory and authenticates users.
- **Domain**: a set of users and computers managed together and kept in step by its domain controllers.
- **Forest**: one or more trusting domains that share a directory design; the real security boundary.
- **Password hash**: a one-way scrambled form of a password, stored instead of the password itself.
- **Domain Admins**: the group with full control of a domain.

## Lesson 2: How Kerberos and NTLM authentication work

Before you can spot abuse of authentication, you need to know what a normal sign-in looks like. When Priya signs in at 08:55 and opens the finance application at 09:00, a lot happens without her seeing any of it. By the end of this lesson you should be able to describe the Kerberos steps in order, say what a ticket is and what it is encrypted with, explain when Windows falls back to the older NTLM protocol, and say why both are worth monitoring.

### The problem Kerberos solves

A network has users, services (such as a file server or a database) and a lot of hostile wire between them. The simple way to sign in to a service is to send it the password, but then every service sees every password, and anyone listening on the network could capture it. Kerberos solves this with a trusted middleman. The user proves who they are to the middleman once. The middleman then vouches for them to each service, using **tickets**, so the password never crosses the network and no service has to store it.

In an AD domain the middleman is the **Key Distribution Center (KDC)**, a service that runs on every domain controller. Kerberos is the default authentication protocol in AD. Its three parties are the client, the service and the KDC.

### The three steps, in order

Follow Priya's sign-in. First, her computer asks the KDC for proof of identity, the **authentication service exchange**: it sends her name and a value that only her password can unlock. The KDC replies with a **Ticket Granting Ticket (TGT)**, which says "this is Priya" and is sealed with a key only the KDC knows. Her computer keeps the TGT in memory. By default it is valid for ten hours and can be renewed for up to seven days.

Second, she opens the finance application, which runs on `sql01.corp.example`. Her computer shows the TGT to the KDC and asks for a ticket for that service, the **ticket granting service exchange**. The KDC returns a **service ticket**. This ticket is encrypted with a key derived from the **password of the account the service runs under**, so only that service can read it.

Third, her computer hands the service ticket to the SQL server. The server decrypts it with its own key, which proves the KDC issued it, reads who Priya is and what groups she is in, and lets her in. The server never asked a domain controller anything at that moment, and the password was never sent. Next time Priya reaches a different service, only steps two and three repeat; the TGT is reused until it expires.

In the diagram, follow one normal sign-in and service ticket, then watch one account request several service tickets in a row with RC4 encryption. Each request is logged on the DC as event 4769 and reaches the SIEM, and that burst is the pattern lesson 3 explains.

{{visual:kerberoasting-4769}}

### Service names, time and DNS

The KDC needs to know which account runs each service, so a service is registered under a **service principal name (SPN)**, written like `MSSQLSvc/sql01.corp.example`. When a client asks for a ticket to that SPN, the KDC looks up the account that owns it and encrypts the ticket with that account's key. This fact matters later: a weak password on the account that owns an SPN means a weakly protected ticket.

Kerberos has two dependencies that cause many ordinary faults. The first is **time**. Tickets carry timestamps to stop an attacker replaying an old one, so the client's clock and the DC's clock must agree within five minutes by default. The second is **DNS**, because clients find the KDC and build SPN names from DNS names. A user who suddenly cannot reach a file server after a laptop's clock drifted, or after a DNS record changed, is a common help desk ticket that looks like a security problem but is not. Check the time and the name resolution first.

### NTLM: the older fallback

Kerberos cannot be used in every case. If a client connects to a server by IP address instead of its name, or to a machine that is not in the domain, there is no SPN for the KDC to look up, and Windows falls back to **NTLM**. NTLM works by challenge and response: the server sends a random challenge, the client scrambles it with the hash of the user's password, and the server (or a domain controller on its behalf) checks the answer.

NTLM is weaker in ways that matter to a defender. The password hash is all that is needed to answer a challenge, so a stolen hash can be used directly without ever cracking the password. A client does not verify who the server is, which makes some relay attacks possible. The old version, **NTLMv1**, uses a much weaker scheme than NTLMv2 and should be disabled everywhere. Microsoft has announced that NTLM is being phased out in favour of Kerberos-based methods, so measuring where it is still used today is sound planning, not only hardening.

### In practice

- A ticket says an application stops working when a user connects by IP address. That is the Kerberos-to-NTLM fallback in action. The fix is to connect by name, not to enable more NTLM.
- Before restricting NTLM, find out what still depends on it. The Group Policy settings under **Network security: Restrict NTLM** can be set to audit only, and the resulting logs list the applications and servers that would break. Restrict only after the list is empty or understood.
- Use `klist` on a Windows client to look at the tickets it holds while you are learning:

```cmd
klist
klist purge
```

`klist` lists the cached TGT and service tickets with their expiry times and encryption types. `klist purge` empties the cache, which forces new tickets at the next connection and is a common first step when a user's group change has not taken effect yet.
- Check that domain-joined machines take their time from the domain and that the DC holding the time role has a reliable source.

### Common mistakes

- Assuming Kerberos is "secure" and needs no monitoring. Its tickets can be requested and abused (lesson 3).
- Switching NTLM off everywhere at once without auditing, which breaks old applications and teaches the business to distrust security changes.
- Ignoring clock and DNS faults when sign-ins fail and chasing an attack that is not there.

### Key ideas

- Kerberos replaces sending the password with tickets issued by the KDC on the domain controllers.
- The steps are: obtain a TGT, use it to obtain a service ticket for a named service, then present that ticket to the service.
- A service ticket is encrypted with a key derived from the password of the account that owns the SPN.
- Kerberos relies on clocks within five minutes and on working DNS, and many sign-in faults are really one of those.
- NTLM is a weaker challenge-and-response fallback; NTLMv1 should be disabled, and NTLM use should be audited before it is restricted.

### Key terms

- **Kerberos**: the ticket-based authentication protocol used in AD.
- **KDC (Key Distribution Center)**: the service on a domain controller that issues tickets.
- **TGT (Ticket Granting Ticket)**: the first ticket a user receives, used to ask for service tickets.
- **Service ticket**: a ticket for one service, encrypted with that service account's key.
- **SPN (service principal name)**: the name that identifies a service to Kerberos.
- **NTLM**: an older challenge-and-response authentication protocol used when Kerberos cannot be.

## Lesson 3: Common AD attack paths and the defences against them

Attackers rarely break into a directory with one clever move. They chain small weaknesses: a phished laptop, a weak service password, an account with too much power. Defences therefore work best when they break the chain early. By the end of this lesson you should be able to describe the common paths through AD in plain terms, say what each one looks like in logs, and name the setting or habit that stops it. Everything here is explained so that you can recognise and prevent it; only test these paths on systems you own or are authorised in writing to assess.

### The usual shape of an intrusion

Most intrusions follow the same arc. The attacker gets a foothold on one ordinary workstation, for example through a phishing email (module 2). From there they **discover** the domain: who the administrators are, which servers matter. Then they get **credentials**, by guessing, stealing or tricking the directory into handing them over. Then they move sideways from machine to machine and aim at an account with domain-wide power. MITRE ATT&CK, the public catalogue of attacker behaviours (module 40), gives each step a technique number, which helps when you write detections and reports.

Seeing the arc as a chain is useful. Each of the attacks below is one link. If your defences remove a link, a stolen foothold stays a small incident.

### Guessing and cracking: spraying and Kerberoasting

**Password spraying** tries one or two very common passwords, such as a season and a year, against many accounts instead of many passwords against one. Most account lockout rules count failures per account, so the attacker stays under the limit while the sheer number of accounts finds a weak one. The defences are a banned-password list that rejects predictable choices, **multi-factor authentication (MFA)** (module 6), and alerts on many failed sign-ins (events 4625 and 4771) across different accounts from the same source.

**Kerberoasting** (MITRE T1558.003) abuses the design from lesson 2. Any domain user may request a service ticket for any SPN, and that ticket is encrypted with a key derived from the service account's password. So an attacker with an ordinary account requests tickets for accounts that own SPNs, copies them off the network and tries guesses against them offline, with no lockout and no further contact with the domain. If the service account has a short, human-chosen password, it falls. These accounts are attractive because they are often old and privileged.

The defences are strong passwords on service accounts (25 or more random characters), and better, **group managed service accounts (gMSAs)**, where AD itself creates and rotates a long random password so nobody ever types it. Prefer AES encryption over the older RC4, which is faster to attack. For detection, look for one account requesting many service tickets in a short time, especially with RC4 encryption, in event 4769.

### Stolen credentials and replication abuse

**Pass-the-hash** and related attacks use a credential that is sitting on a machine the attacker already controls. When an administrator signs in to a server, the credential or its hash is kept in that machine's memory. An attacker with control of the machine can read it and use it elsewhere without knowing the password. The defences are **Credential Guard**, which isolates those secrets from the rest of the operating system, never signing in to ordinary machines with admin accounts (lesson 4), and the **Protected Users** group for sensitive accounts.

**DCSync** targets the way DCs share data. Domain controllers copy changes to each other using a replication request, and an account that holds directory replication rights can ask a DC for any account's password data, as if it were another DC. Only DCs and a very small number of accounts should hold those rights. Detection is possible with event 4662, which shows a replication permission being used, and a request from something that is not a DC is a high-priority alert.

A **golden ticket** is a forged TGT made with the secret of the `krbtgt` account, the account the KDC uses to seal every TGT. With that secret an attacker can create tickets for any user, including ones that do not exist, and they stay valid after the real users change their passwords. The defences are to keep attackers away from the DCs in the first place and, after any suspected domain compromise, to reset the `krbtgt` password twice, waiting at least the maximum ticket lifetime (10 hours by default) between the two resets, so that old tickets are invalidated. The account keeps its two most recent passwords, so the second reset is what pushes the old one out.

### Weak permissions and delegation

Not every path involves stealing a password. **Access control lists (ACLs)** on directory objects say who may change them. A helpdesk group that can reset passwords for every account, including administrators, lets a low-privilege user take over an admin by resetting their password. Permissions like this accumulate quietly.

**Delegation** lets a service act as a user toward another service, for example a web front end that reads a database as the signed-in visitor. With **unconstrained delegation**, the server receives each user's ticket and can reuse it to impersonate that user anywhere, so anyone who takes over that server can impersonate everyone who visited it, including a domain admin. The fix is to remove unconstrained delegation and use constrained or resource-based delegation where delegation is really needed. Further paths include badly configured **Active Directory Certificate Services (AD CS)**, the Windows certificate authority, whose certificate templates can let an ordinary user request a certificate that identifies them as an administrator, and weak permissions on **Group Policy** objects or logon scripts, which let a user run code on many machines.

Because these paths are hard to see in a list, defenders map them. **BloodHound** is a tool that draws the relationships in a directory as a graph and shows the shortest route from an ordinary account to Domain Admins. Used on your own domain with permission, it shows what an attacker would see, so you can remove the first link.

### In practice

- Service accounts with an SPN and an old password are the Kerberoasting targets. This lists them with the date each password was last set:

```powershell
Get-ADUser -Filter 'ServicePrincipalName -like "*"' -Properties PasswordLastSet, ServicePrincipalName |
  Select-Object SamAccountName, PasswordLastSet
```

The filter keeps only accounts that own an SPN. A password last set in 2014 on an account that is also in a privileged group is the first finding to fix.
- Walk through the attack path on paper for your own domain: from an ordinary user, what is the shortest route to Domain Admins? Fix the first link, then ask again.
- Write down how you would recognise each attack in logs (events 4625, 4771, 4769 and 4662) so the monitoring plan in lesson 5 has something to start from.

### Common mistakes

- Fixing one technique and missing the chain: patching the DCs while forty people remain in Domain Admins.
- Giving a service account a "never expires" password and domain admin rights "so it just works".
- Running attack tools on a production domain without authorisation or a plan, which can lock out users or trigger real incident response.

### Key ideas

- Intrusions chain steps: foothold, discovery, credentials, sideways movement, domain admin. Breaking an early link limits the damage.
- Spraying is stopped by banned passwords, MFA and alerts on failed sign-ins across accounts.
- Kerberoasting is stopped by long random service passwords, gMSAs and AES; it shows as bursts of event 4769.
- Credential theft is limited by Credential Guard, tiering and Protected Users; DCSync by restricting replication rights and alerting on event 4662; a golden ticket by protecting DCs and resetting `krbtgt` twice after a compromise.
- Delegation, ACLs, AD CS and Group Policy permissions are paths that need reviewing; attack path graphs reveal them.

### Key terms

- **Password spraying**: trying a few common passwords across many accounts.
- **Kerberoasting**: requesting service tickets to crack a service account's password offline.
- **gMSA**: a group managed service account whose long password AD rotates automatically.
- **Credential Guard**: a Windows feature that isolates stored credentials from the rest of the operating system.
- **DCSync**: abusing replication rights to obtain password data from a DC.
- **Golden ticket**: a forged TGT made with the `krbtgt` account's secret.
- **Unconstrained delegation**: a setting that lets a server reuse any visitor's ticket to impersonate them.

## Lesson 4: Tiered administration and protecting admin accounts

Suppose a help desk technician signs in to a user's laptop with a domain admin account to fix a printer. Malware on that laptop can now read the admin credential from memory, and ten minutes later the attacker is the domain administrator. Nothing was hacked in the usual sense: an administrator simply used a powerful account in a risky place. Tiered administration is the set of rules that prevents this. By the end of this lesson you should be able to explain the tiers, state the one rule that matters most, and list the habits that protect administrator accounts.

### Why credentials leak where they are used

When someone signs in to a Windows machine, the machine keeps proof of that sign-in in memory so the person need not retype the password for every file share. That is convenient, and it also means any attacker who controls the machine can try to take those proofs. A laptop used for email and web browsing is far more likely to be compromised than a domain controller. So the danger is not the privileged account itself but the combination of a powerful credential with a weak machine.

The remedy is separation. Divide your environment by how much damage a compromise would do, and make sure credentials for a more sensitive level are never used at a less sensitive level.

### The tiers

A common simplification has three tiers. **Tier 0** is everything that controls identity: domain controllers, the certificate authority, the accounts that administer them and any system that can change them. **Tier 1** is servers and business applications. **Tier 2** is workstations, laptops and ordinary users. Microsoft's current guidance calls the wider idea the **enterprise access model**, which adds the control of access to cloud services, but the tier idea still captures the heart of it.

The rule that matters most is this: **a credential from a higher tier must never be used on a lower tier**. A Tier 0 admin never types their password on a server or a laptop, and a Tier 1 server admin never signs in to a workstation. The direction matters because a lower tier is easier to compromise; if it never holds a higher-tier credential, a compromise there cannot climb. In the diagram, follow the walls between the tiers and see which sign-ins each wall allows and which it blocks.

{{visual:admin-tier-walls}}

You enforce the rule with settings, not only with policy documents. Group Policy can deny interactive and remote sign-in for higher-tier accounts on lower-tier machines, so a careless sign-in simply fails instead of leaking a credential.

### Two accounts and special workstations

The rule leads to some practical habits. First, every administrator has **two accounts**: a normal one for email, browsing and daily work, and a separate admin account used only for administration. The admin account has no mailbox and no internet access, so there is nothing to phish and nothing to download. Name them so they are easy to tell apart, for example `jsmith` and `adm-jsmith`.

Second, admin work is done from a **privileged access workstation (PAW)**: a dedicated, hardened machine that is used only for administration and is not used for email or browsing (module 11). A PAW makes it hard for malware to be present where the admin credential is typed.

Third, use **least privilege** (module 3) with delegation of specific tasks instead of broad group membership. If the help desk only needs to reset passwords for one department, give them that right on that organisational unit (OU), not membership of Domain Admins. Where tools allow it, give rights **just in time**, for a limited period and only when needed (module 57).

### Protecting the accounts themselves

Admin accounts also need stricter settings than ordinary ones. Give them long, unique passwords and require MFA. Place them in the **Protected Users** group, which applies extra protections: its members cannot sign in with NTLM, Kerberos does not use the weaker DES or RC4 encryption for them, their tickets cannot be renewed beyond four hours, and they cannot be used for delegation. Microsoft warns that these settings cannot be overridden, so test with a pilot account first; the group is also not meant for service or computer accounts. For accounts that should never be impersonated by a service, tick **Account is sensitive and cannot be delegated**.

**Service accounts** need their own tidiness: an owner for each, the least privilege that works, a gMSA where the software supports it, and removal when the service is retired. A service account that is in Domain Admins "because the application needed it" is a standing invitation (lesson 3).

Finally, plan for failure with a **break-glass account**: an emergency administrator account with a very long password kept in a sealed or vaulted place, excluded from ordinary controls that could lock it out, and monitored so that any use triggers an alert. It exists for the day when normal access is broken, and it should never be used otherwise.

### In practice

- The audit says there are forty domain admins. Cut the privileged groups down to what is needed: list the members of Domain Admins, Enterprise Admins, Schema Admins and Administrators, record the reason each person is there, and remove anyone without one. These commands add a pilot account to Protected Users and remove a person from Domain Admins:

```powershell
Add-ADGroupMember -Identity "Protected Users" -Members "adm-jsmith"
Remove-ADGroupMember -Identity "Domain Admins" -Members "jsmith" -Confirm:$true
```

`Add-ADGroupMember` and `Remove-ADGroupMember` change group membership, and `-Confirm:$true` asks before it acts. Removing someone can break an application that quietly depended on that membership, so keep a rollback.
- Find stale accounts and accounts whose passwords never expire; both are common findings:

```powershell
Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly
Search-ADAccount -PasswordNeverExpires -UsersOnly
```

The first lists user accounts with no sign-in for 90 days, the second lists accounts exempt from password expiry.
- Take the change through change management (module 16): announce it, make it in a quiet window and watch the help desk for a few days.

### Common mistakes

- One account used for both email and domain administration.
- Adding someone to Domain Admins for a single task and never removing them.
- Cutting group memberships on a Friday afternoon without checking what depends on them.
- Putting every Domain Admin into Protected Users on the same day without testing, and locking them out.

### Key ideas

- A credential used on a machine can be stolen from that machine, so a powerful credential must not meet a weak machine.
- Tier 0 holds identity systems, Tier 1 servers and applications, Tier 2 workstations and users.
- The key rule: a higher-tier credential is never used on a lower tier, enforced with Group Policy sign-in restrictions.
- Administrators have separate admin accounts, work from PAWs, and are given delegated or just-in-time rights instead of Domain Admins.
- Admin accounts get strong protections, service accounts get owners and least privilege, and a monitored break-glass account covers emergencies.

### Key terms

- **Tiered administration**: separating accounts and machines by sensitivity so credentials stay in their tier.
- **Tier 0**: the systems that control identity, such as domain controllers.
- **PAW (privileged access workstation)**: a hardened machine used only for administration.
- **Protected Users**: a group that applies extra credential protections to its members.
- **Delegation of control**: giving a group one specific right on part of the directory instead of broad membership.
- **Break-glass account**: an emergency admin account, tightly controlled and monitored.

## Lesson 5: Auditing and monitoring Active Directory

You cannot respond to what you cannot see, and AD does not log everything by default. Picture arriving on Monday to learn that someone added an account to Domain Admins on Saturday night. If no log recorded the change, or if the log was recorded and nobody looked, the attacker had two days. By the end of this lesson you should be able to turn on the right auditing, name the events that matter, choose alerts that are worth waking someone for, and keep checking the directory's health.

### What gets logged, and where it goes

Windows records events in the **Security log** according to its **audit policy**. The **Advanced Audit Policy** settings, found in Group Policy, let you choose categories such as account logon, account management, directory service access and changes, and logon events, and whether to record successes, failures or both. Several of these are off or partial by default, so a freshly built DC may not record the change that matters. Turn the useful categories on for domain controllers, check against Microsoft's documentation for your Windows Server version, and send the logs to a central **SIEM** (modules 30 to 34), because logs left on a DC can be wiped by the attacker.

Retention matters as much as collection. Intrusions are often found weeks or months late, so a few days of DC logs may mean the evidence is already gone when you look. Keep months, within what your storage and policy allow.

### The events worth knowing

Every Windows event type has a number. These are the ones an AD defender reads most; confirm them in Microsoft's documentation for your version. Reading one event is a skill in itself: each carries the time, the account that did something (the subject), the account it was done to (the target) and the machine involved. Event 4728, for example, tells you who added whom to which group, which is exactly the story you need when a stranger turns up in Domain Admins.

| Event ID | Meaning |
| --- | --- |
| 4624 and 4625 | A successful and a failed sign-in |
| 4720, 4722, 4726 | A user account was created, enabled or deleted |
| 4728, 4732, 4756 | A member was added to a security group (global, local, universal) |
| 4768, 4769, 4771 | A Kerberos TGT request, a service ticket request and a pre-authentication failure |
| 4662 | An operation was performed on a directory object; used to spot replication abuse |
| 4740 | An account was locked out |
| 5136 and 5137 | A directory object was modified or created, when Directory Service Changes auditing is on |
| 1102 | The audit log was cleared |

The numbers fall into families. Group 47xx covers account and group management, which answers who changed the directory's people and permissions. Group 476x to 477x covers Kerberos, which answers who asked for which ticket. Events 4624 and 4625 answer who signed in or failed to, from where and by what method, and the logon type in them tells you whether it was a person at a keyboard, a network connection or a remote desktop session. The last row is special: someone clearing the audit log is almost always trying to hide something, so it deserves a response even when nothing else has fired.

### Alerts that earn their place

A SIEM can alert on everything, and that is the problem: alerts nobody trusts are ignored. Choose a short list of events that are rare in normal work and meaningful when they happen. The highest-value alerts are any change to Domain Admins or other privileged groups (events 4728, 4732, 4756), a new account added to them outside a change window, an administrator account signing in to a lower-tier machine (the tier rule from lesson 4), many failed sign-ins across many accounts from one source (spraying), a burst of service ticket requests from one account (Kerberoasting), a non-DC asking for replication, and the audit log being cleared.

An alert needs a **baseline**: a record of what normal is. If you know there are seven Domain Admins and exactly who they are, an eighth is obvious. If nobody knows, the same event is noise. Writing the baseline is also how you find the problems already present. Thresholds work the same way. Three failed sign-ins for one account is a forgotten password; three hundred failures across two hundred accounts in ten minutes from one address is a spray. Write the number you chose and why, so that whoever tunes the alert next year knows what it was meant to catch.

### Group Policy and regular health checks

**Group Policy** deserves particular attention because a GPO is code that runs with high privilege on many machines at once. Restrict who can create, edit and link GPOs, review changes, and treat a GPO edit as a change that needs approval (module 11). Creating or changing a GPO on the domain root is one of the clearest early signs of a ransomware rollout (lesson 6).

Beyond alerts, run regular **health and exposure checks**: unconstrained delegation, stale privileged accounts, passwords that never expire, unpatched DCs and legacy protocols. Assessment tools such as PingCastle or Purple Knight produce a scored list of these findings when run on your own domain with permission. Fix the findings in order of how much of an attacker's path they remove.

Finally, rehearse the response. For a suspected domain compromise the plan includes isolating affected machines, resetting privileged credentials, resetting `krbtgt` twice, with the gap between resets described in lesson 3, and rebuilding where needed (module 66). A plan that has never been practised will be slow when it matters.

### In practice

- Write the monitoring list as a short table for the ticket: the event, the threshold, who is alerted and what the first check is. For example, "Event 4728 or 4756 for Domain Admins at any time: page the on-call analyst; first check: was there an approved change?"
- Look at a single event type on a DC while learning:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4728,4732,4756} -MaxEvents 20 |
  Select-Object TimeCreated, Id, Message
```

`Get-WinEvent` reads the log, the filter keeps only group-membership events, `-MaxEvents 20` returns the newest twenty, and `Select-Object` shows the time, event number and text. Run it on a DC, or against one with `-ComputerName`, with an account allowed to read the Security log.
- Test an alert by making an approved change in a lab, such as adding a test user to a test privileged group, and confirm the SIEM raised it. An alert that has never been triggered on purpose may not work.

### Common mistakes

- Collecting logs but writing no alerts, so nobody sees the group change.
- Alerting on every failed sign-in, which buries the real signal in noise.
- Keeping only a few days of DC logs.
- Auditing only the DCs and forgetting that attackers move through the servers and workstations first.

### Key ideas

- Advanced Audit Policy decides what the DCs record; many useful categories need switching on.
- Logs go to a central SIEM with long retention, because intrusions are found late and local logs can be wiped.
- Know the event numbers for sign-ins, account and group changes, Kerberos requests, directory operations and log clearing.
- Alert on the few rare, meaningful events, measured against a baseline.
- Treat GPO edits as controlled changes, run regular health checks and practise the response plan.

### Key terms

- **Audit policy**: the settings that choose which events Windows records.
- **Advanced Audit Policy**: the detailed set of audit categories and subcategories in Group Policy.
- **Baseline**: a record of what is normal, used to spot change.
- **Event ID**: the number that identifies the type of Windows event.
- **GPO**: a Group Policy Object, a bundle of settings applied to computers or users.

## Lesson 6: Protecting AD from ransomware operators

Most ransomware attacks on companies do not end with one infected laptop. They end with the attacker controlling the directory and using it to reach every machine at once. At Corp Example, imagine the attack arriving on a Friday evening: by Saturday 02:00 every server shows a ransom note, and the backups are gone. By the end of this lesson you should be able to describe how such an attack uses the directory, name the controls that break each step, and explain how to prepare for losing the directory itself.

### How a human-operated attack uses AD

The attacks that hit companies are usually **human-operated**: people break in, explore, prepare and only then release the encryption. The path is familiar from lesson 3. The attacker gets in through a phished user, an exposed remote service or a stolen password, then discovers the domain, steals credentials, moves to a domain admin account and deletes or encrypts the backups. Only then do they encrypt everything.

The directory is where the attack is won or lost, because domain admin rights let the attacker push software to every domain-joined computer. Two methods are common. One is Group Policy: a new or edited GPO that runs a startup script or scheduled task on every machine. The other is a remote administration tool that runs a command on many hosts in a short time. If a GPO can reach everything, so can the malware.

### Breaking the path and limiting a stolen password

The best defence is to stop the attacker reaching domain admin at all, which is what lesson 4 was about. If administrators never sign in to workstations, there are no domain admin credentials for an attacker to steal from one. Keep Domain Admins small, use Protected Users for privileged accounts, and remove old accounts and unconstrained delegation (lesson 3).

The next problem is the **local administrator account** on each computer. If every machine was built from the same image with the same local administrator password, one compromised laptop gives the attacker a password that works on all of them. **Windows LAPS** (Local Administrator Password Solution, built into current Windows versions) fixes this. It sets a unique, long local administrator password on each computer, changes it on a schedule and stores it in the directory, where only authorised people can read it. A stolen local password then opens one machine, not six hundred.

### Limiting what a stolen account can change

An attacker with some privilege will try to use Group Policy and the shared files that belong to it. Restrict who can create, link and edit GPOs, and who can write to the `SYSVOL` share on the DCs, which is the shared folder where policy files and scripts live and which every domain computer reads. Treat a new GPO, or a changed GPO link at the domain root or on the computers' container, as a high-priority alert. A GPO change you did not plan, close to the end of the working week, deserves a phone call.

Reduce the blast radius too. Patch domain controllers first. Disable legacy protocols such as SMBv1 and NTLM where you can, keep the domain controllers' own firewall rules tight, and divide the network into segments (module 22) so that one infected host cannot reach every server.

### Protecting the backups

Operators know that a company with good backups will not pay, so they hunt for the backups before they encrypt. They try to delete backups, snapshots and the backup software itself. Your defence is to make that impossible with the accounts they hold. Keep at least one copy **offline or immutable**, meaning it cannot be changed or deleted for a set period even by an administrator. Keep backup servers off the normal domain admin path, use separate accounts protected by MFA for the backup system, and treat the backup console as Tier 0 (module 65).

An important mistake to avoid is keeping the backups in a place the domain can reach with a domain admin account. One stolen account then deletes both the directory and its backups.

### Planning for losing the directory

Plan for the day the DCs themselves are encrypted or can no longer be trusted. Back up domain controllers regularly: a **system state backup**, which includes the directory database and `SYSVOL`, of at least two DCs, including one that holds the FSMO roles (special single-holder duties in AD). Store those backups where the domain cannot reach them, and **test a restore** in a lab, because an untested backup is a hope, not a plan.

Recovering a whole forest is a long, documented procedure; Microsoft publishes an Active Directory forest recovery guide. Part of it is resetting the `krbtgt` password twice, as lesson 3 described, so that forged tickets stop working. Another warning from experience: if you restore a DC from a backup taken after the attacker was already inside, you bring the attacker back with it. Choose a backup from before the intrusion began, which is why you need to know when it began (module 66). Modules 66 and 73 return to recovery and testing.

### Seeing it early and seeing it late

Early signs are the lesson 5 alerts: a burst of directory queries from a workstation, new members in admin groups, a spike in service ticket requests, a non-DC asking for replication. Late signs, when you may have minutes, are shadow copies being deleted, security tools being stopped on many hosts at once, a scheduled task or script suddenly pushed by Group Policy, and a rush of file renames or SMB connections from one machine to many servers. A late sign is still worth acting on: isolating the affected machines from the network can save the servers that have not been touched yet.

### In practice

- Count the people in the groups that matter and compare with your baseline:

```powershell
'Domain Admins','Enterprise Admins','Schema Admins','Administrators' | ForEach-Object {
  $group = $_
  Get-ADGroupMember -Identity $group -Recursive |
    Select-Object @{n='Group';e={$group}}, SamAccountName
}
```

The loop takes each group name, expands its members, and adds a column naming the group. Any difference from last month's count needs an explanation.
- Check which computers have a LAPS password stored in the directory, and find those that do not so you can enrol them. Windows LAPS stores it in attributes such as `msLAPS-Password` and `msLAPS-EncryptedPassword`, and legacy LAPS in `ms-Mcs-AdmPwd`. Confirm the attribute names for your schema in Microsoft's documentation before you rely on them.
- Alert on the directory changes that ransomware prepares: events 5137 and 5136 when Directory Service Changes auditing is on show a GPO being created or edited, and 4728 and 4756 show a member added to a security group.
- Run a tabletop exercise (module 77) with the question: "Our domain controllers were encrypted at 02:00 on Saturday. Who can restore them, from which backup, and how long will it take?" Write down every gap you find.

### Common mistakes

- Keeping domain controller backups on a share or server that a domain admin can reach.
- Taking backups but never testing an Active Directory restore.
- Treating a GPO change as ordinary admin work and not alerting on it.
- Joining backup servers to the production domain and managing them with everyday domain admin accounts.
- Restoring a domain controller from a backup taken after the attacker was already inside.

### Key ideas

- Ransomware operators win by reaching domain admin, then use Group Policy or remote tools to push encryption to every machine.
- Breaking the path to domain admin (tiering, small privileged groups, Protected Users) is the main defence.
- Windows LAPS gives every computer a unique local administrator password, so one stolen password opens one machine.
- Control who can edit GPOs and `SYSVOL`, and alert on any GPO change at the root.
- Keep an offline or immutable backup, protect the backup system as Tier 0, back up DCs and test a forest recovery before you need one.

### Key terms

- **Human-operated ransomware**: an attack where people break in, explore the network and prepare before releasing the encryption.
- **Windows LAPS**: the Windows feature that gives each computer its own regularly changed local administrator password.
- **SYSVOL**: the shared folder on domain controllers that holds Group Policy files and logon scripts.
- **Immutable backup**: a copy that cannot be changed or deleted for a set time, even by an administrator.
- **System state backup**: a backup of a domain controller that includes the directory database and `SYSVOL`.
- **Forest recovery**: rebuilding Active Directory after every domain controller is lost or untrusted.
