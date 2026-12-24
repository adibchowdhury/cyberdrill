# Module 58: Active Directory Attack Paths and Tiering in Practice

Module 55 explained how Active Directory (AD) is attacked in general. This module goes deeper into the weaknesses that turn an ordinary user account into a domain administrator, and how a defender finds and removes them. Attackers rarely break in with one clever trick. They chain small permissions and misconfigurations together, so the defender's job is to find the chains first and cut them. You will learn to spot and reduce Kerberoasting and AS-REP roasting, delegation mistakes and certificate authority (AD CS) misconfigurations, to read an attack path graph, and to design the access model that keeps the most powerful accounts away from the most exposed machines. All examples are defensive, use invented names (the `corp.example` domain) and are for systems you are authorised to administer.

## Lesson 1: Kerberoasting and AS-REP roasting: detection and gMSA mitigation

Module 55 introduced Kerberoasting in a few lines. Here you will see exactly why it works, why it leaves almost no trace on the account being attacked, and how to make it pointless. Picture the Corp Example directory with an old account, `svc-sql`, that runs the finance database. It was created in 2013 with the password `Summer2013!`, it has never been changed, and nobody remembers who owns it. By the end of this lesson you should be able to find accounts like it, explain what an attacker does with them, detect the attack in logs, and replace the account with one that cannot be guessed.

### Why any user may ask for a ticket

Recall how Kerberos works: to reach a service, a client asks the domain controller (DC) for a service ticket, and the DC encrypts part of that ticket with a key derived from the password of the account that runs the service. The service identifies itself with a **service principal name (SPN)** such as `MSSQLSvc/sql01.corp.example`. The DC does not check whether the requester is allowed to use the service. It only checks that the requester is signed in. Authorisation is the service's own job, performed after it reads the ticket. That is a sensible design for normal work, and it is the root of the problem.

Because every signed-in user may request a ticket for any SPN, a person who has taken over one ordinary account can ask for tickets to every service account in the domain. The ticket arrives encrypted with a key derived from that service account's password. The attacker copies the ticket and tries guesses against it on their own computer, with no limit on speed and no lockout, because they are no longer talking to the domain. This is **Kerberoasting** (MITRE ATT&CK T1558.003). If `svc-sql` has the password `Summer2013!`, it falls in seconds, and if that account is a member of a privileged group, the attacker has just become an administrator without a single failed sign-in in the logs.

Computer accounts also own SPNs, but AD gives them long random passwords, so they are not a realistic target. The risk sits with **user accounts used as service accounts**, whose passwords a person chose and rarely changes.

### AS-REP roasting: the same idea with one setting

Normally, before the DC will reply to a request for a TGT, the client must prove it knows the password. This step is called **Kerberos preauthentication**, and it stops anyone from simply collecting data encrypted with someone else's key. An account can be set to **Do not require Kerberos preauthentication**, usually because an old application needed it. For that account the DC answers anyone who asks, and part of the reply is encrypted with the account's key. An attacker can take that reply and guess offline, as with Kerberoasting. This is **AS-REP roasting** (T1558.004). The difference is that it needs no sign-in at all, only the account name, and it only affects accounts with the setting turned on, so the fix is mostly to find and switch it off.

### Why encryption type and password strength decide everything

How fast the guessing goes depends on two things. One is the cipher. Tickets encrypted with the older **RC4** are far quicker to attack than those encrypted with **AES**. Modern Windows clients ask for AES by default, so a request for RC4 tickets, particularly in bulk, is a useful signal that something unusual is asking. The other is the password. A 25-character random password is out of reach however fast the cipher; a human-chosen password is not. So the real fix is not to hide the ticket, which is impossible, but to make the password impossible to guess.

### The best fix: group managed service accounts

A **group managed service account (gMSA)** is an account whose password AD generates and rotates itself. The password is long and random, and it is changed every 30 days by default (you can set a different interval, but only when you create the account), and the servers allowed to use the account retrieve it from the DCs automatically. Nobody ever knows it, types it or writes it in a script, so there is nothing to guess. A Kerberoasted ticket for a gMSA is a waste of an attacker's time.

Not every application supports a gMSA, particularly older ones. Where one cannot be used, set a long random password (25 or more characters) stored in a password vault, restrict the account to AES encryption, remove SPNs that are no longer needed, and never put it in a privileged group.

### In practice

- Find the exposed accounts before an attacker does. The first query lists user accounts with an SPN, the second lists accounts that do not require preauthentication:

```powershell
# User accounts that have an SPN (Kerberoastable)
Get-ADUser -Filter 'ServicePrincipalName -like "*"' `
  -Properties ServicePrincipalName, PasswordLastSet, 'msDS-SupportedEncryptionTypes' |
  Select-Object SamAccountName, PasswordLastSet, ServicePrincipalName

# Accounts that do not require preauthentication (AS-REP roastable)
Get-ADUser -Filter 'DoesNotRequirePreAuth -eq $true' | Select-Object SamAccountName
```

The backtick at the end of a line only continues the command on the next line. In the output, look for old `PasswordLastSet` dates and for SPNs belonging to accounts in privileged groups.
- Create a gMSA. A **KDS root key** must exist once per forest; it is the secret from which the DCs compute every gMSA password:

```powershell
Add-KdsRootKey -EffectiveImmediately   # lab use; in production allow time to replicate
New-ADServiceAccount -Name gmsa-web01 -DNSHostName gmsa-web01.corp.example `
  -PrincipalsAllowedToRetrieveManagedPassword 'WebServers'
Install-ADServiceAccount gmsa-web01    # run on the server that will use it
```

`New-ADServiceAccount` creates the account and names the group of servers that may fetch its password. `Install-ADServiceAccount` runs on the server itself so it can use it. Then change the service to run as `corp\gmsa-web01$` with no password.
- Detect the attacks in DC logs (module 31 covers Windows security logs). **Event 4769** (a service ticket was requested) with ticket encryption type `0x17`, which is RC4, for a user-account SPN, or one account requesting tickets for many different SPNs in a short time, is the classic sign. **Event 4768** (a TGT was requested) with preauthentication type `0` for an account that should require it indicates AS-REP roasting.
- Add a **honeypot service account**: a decoy user with an SPN, an attractive name such as `svc-backup-admin`, a long random password and no real use. Any ticket request for it is worth an alert, because no real service has a reason to ask.

### Common mistakes

- Putting service accounts in privileged groups such as Domain Admins, so that one cracked password gives the whole domain.
- Leaving `Do not require Kerberos preauthentication` set after the old application that needed it is gone.
- Relying on password age alone. A password changed last month can still be weak.
- Forcing AES without testing. Some old applications still need RC4; find them in the logs first, and check current Microsoft guidance on RC4 retirement for your Windows Server versions.

### Key ideas

- Any signed-in user can request a service ticket for any SPN, and the ticket is encrypted with a key from the service account's password.
- Kerberoasting cracks that ticket offline and leaves no failed sign-ins; AS-REP roasting does the same for accounts that skip preauthentication.
- RC4 tickets are much faster to crack than AES tickets, so bulk RC4 requests are a signal.
- A gMSA has a long random password that AD rotates automatically, which makes the attack useless.
- Where a gMSA is impossible, use a long random password, AES only, no privileged group membership and no unneeded SPNs.

### Key terms

- **SPN**: service principal name, the identity Kerberos uses for a service.
- **Kerberoasting**: requesting service tickets to crack the service account password offline.
- **AS-REP roasting**: the same idea against accounts that skip Kerberos preauthentication.
- **Preauthentication**: the step where a client proves it knows the password before the DC replies with a TGT.
- **gMSA**: an account whose long random password is managed and rotated by AD.
- **KDS root key**: the forest secret from which gMSA passwords are computed.

## Lesson 2: Delegation abuse and how to fix it

A customer opens the company's intranet site, signs in as themselves, and the site shows their own documents from a file server behind it. How did the web server read the file server as that customer? Through **delegation**: letting a service act as a user toward another service. Used well it is essential; set up carelessly, it lets one compromised server act as anyone. By the end of this lesson you should be able to describe the three kinds of Kerberos delegation, say which is dangerous and why, find the risky settings in your own domain and fix them in a sensible order.

### The problem delegation solves

Kerberos tickets are issued to a user for one service. When the user reaches the web server `web01`, the ticket is good for `web01` only. If `web01` must then fetch the user's files from `files01`, it has no ticket for that. Either it uses its own identity, which loses the user's permissions, or it needs a way to ask for a ticket as the user. Delegation is that way, and there are three forms. They are not equally risky. The question to ask of any application is the narrowest one: which exact services must this server reach on the user's behalf? If the web server only ever opens files on `files01`, then it should be allowed that and nothing else, and if it needs nothing beyond its own database with its own identity, it needs no delegation at all. Many delegation settings exist because someone enabled the broadest option while testing and the application worked.

### Unconstrained delegation

With **unconstrained delegation** (the `TrustedForDelegation` flag), the DC includes a copy of each user's TGT inside the service ticket when the user connects to that server. The server keeps the TGT in memory and can use it to ask for a ticket to any service as that user, anywhere in the domain. It is called unconstrained because nothing limits where.

The danger follows directly. An attacker who controls such a server can read every TGT that arrives. If they can also get a privileged account to authenticate to it, for instance by luring an administrator to connect or by triggering a connection from a DC, they receive that account's TGT and become that account. Only domain controllers legitimately need this flag; any other server that has it is a finding that needs a justification. It helps to see the attack as a timeline from the defender's side. At 10:00 an administrator opens a share on the server, and the server quietly stores their TGT. At 10:05 anyone with control of that server can use that TGT until it expires, which is ten hours by default, and every connection they make looks like the administrator's own. Nothing was cracked and no password was guessed, so password policies are no defence. The only defences are to stop the server holding TGTs and to stop administrators connecting to it.

### Constrained and resource-based delegation

**Constrained delegation** limits a server to a list of named services in the `msDS-AllowedToDelegateTo` attribute, so `web01` can act for users only toward `cifs/files01.corp.example`. It is much safer, but an administrator has to review the list, because a long list of powerful targets is still a lot of power.

**Resource-based constrained delegation (RBCD)** turns the decision around. The target resource says who may act on its behalf, in its own attribute `msDS-AllowedToActOnBehalfOfOtherIdentity`. This is convenient because the resource owner controls it. It also means that anyone who can write that attribute on a computer object can often take over that computer, so write access to computer objects is itself a sensitive permission.

### Machine accounts and protecting accounts from delegation

Delegation chains need an account that can own an SPN, and a computer account is the usual choice. By default, any authenticated user may join up to 10 computers to the domain, controlled by the attribute `ms-DS-MachineAccountQuota`. That means an ordinary user can create a machine account they control and use it as a stepping stone. Setting the quota to 0 and giving the join permission to a named group, such as the help desk, removes that free ticket.

You can also protect accounts from being the target of delegation. Ticking **Account is sensitive and cannot be delegated** on a user stops any server from receiving or using that user's credentials, and membership in the **Protected Users** group has the same effect, among other things. Both belong on administrator accounts, as lesson 4 of module 55 explained.

### In practice

- Audit the settings. The first two commands list computers and users trusted for unconstrained delegation (domain controllers are expected to appear). The third lists accounts with constrained delegation and their target services. The fourth reads the machine account quota:

```powershell
Get-ADComputer -Filter 'TrustedForDelegation -eq $true' | Select-Object Name
Get-ADUser -Filter 'TrustedForDelegation -eq $true' | Select-Object SamAccountName
Get-ADObject -Filter 'msDS-AllowedToDelegateTo -like "*"' -Properties msDS-AllowedToDelegateTo
Get-ADObject -Identity (Get-ADDomain).DistinguishedName -Properties 'ms-DS-MachineAccountQuota'
```

- Fix the findings in this order, because each step removes more risk than the one after it:
1. Remove unconstrained delegation from everything except DCs. Prefer constrained delegation or RBCD, or redesign the application.
2. Mark every Tier 0 and highly privileged account **sensitive and cannot be delegated**, and add them to **Protected Users** (test first: Protected Users disables NTLM and RC4 for the member).
3. Set `ms-DS-MachineAccountQuota` to 0 and give the join permission to a named group.
4. Turn on **Directory Service Changes** auditing and alert on **event 5136** when the changed attribute is `msDS-AllowedToActOnBehalfOfOtherIdentity` or `msDS-AllowedToDelegateTo`.
- Before removing a delegation setting, ask the application owner. The web server may really depend on it, and switching it off at 09:00 on a Monday will appear as "the intranet cannot open files".

### Common mistakes

- Treating the DC entry in the unconstrained list as a finding. DCs need it; every other server on the list needs justification.
- Fixing the delegation setting but leaving broad write access to the computer object, which lets someone set it up again.
- Adding admins to Protected Users without testing, then finding that a legacy application stops authenticating.

### Key ideas

- Delegation lets a service act as a user toward another service, for example a web front end reading files as the visitor.
- Unconstrained delegation hands every visitor's TGT to the server, so one takeover can mean domain takeover.
- Constrained delegation names the allowed targets; RBCD lets the target name who may act for it, so write access to computer objects matters.
- Machine account quota, sensitive-account flags and Protected Users reduce the material an attacker can use.
- Fix in order: unconstrained, sensitive accounts, machine account quota, then audit the changes.

### Key terms

- **Delegation**: letting a service act on behalf of a user.
- **Unconstrained delegation**: a server receives users' TGTs and can use them anywhere.
- **Constrained delegation**: delegation limited to a named list of services.
- **RBCD**: delegation controlled by the target computer's own attribute.
- **Machine account quota**: how many computers an ordinary user may join to the domain.
- **Protected Users**: a security group that applies extra credential protections to its members.

## Lesson 3: AD CS misconfigurations and how to audit them

A company's directory may also run its own certificate authority, and many administrators forget it is there. Active Directory Certificate Services (AD CS) issues the certificates that prove identity, and a badly configured template can let an ordinary user obtain a certificate that proves they are an administrator. By the end of this lesson you should be able to explain what a certificate template is, recognise the main dangerous patterns, audit a CA with built-in commands and a defender's tool, and say what to watch for in its logs.

### What AD CS does and why a certificate is as good as a password

A **certificate authority (CA)** signs certificates, which are digital documents that bind a name to a key. Inside a company, certificates secure websites and Wi-Fi, but they can also be used to **log on**: Kerberos supports certificate-based authentication, called **PKINIT**, in which a client proves who it is with a certificate instead of a password. So a certificate that names a privileged user can be used as that user's credential.

Two details make this serious. A certificate stays valid until it expires or is revoked, so resetting the user's password does not stop it working. And the CA decides what goes into a certificate according to a **certificate template**: a set of settings that says what the certificate may be used for, who may request one, and where its name comes from. If a template lets the requester decide the name, the requester can choose any name they like.

### The dangerous patterns

Researchers at SpecterOps published a study called "Certified Pre-Owned" that catalogued AD CS weaknesses and numbered them **ESC1**, **ESC2** and so on. You do not need to memorise every number, but you should learn the patterns.

The best known, ESC1, has four ingredients. The template lets the **requester supply the subject alternative name (SAN)**, which is the identity written into the certificate. It allows client authentication, so the certificate works for sign-in. Low-privileged users, such as all of Domain Users, are allowed to enrol. And no manager approval is needed. Together, a normal user can ask for a certificate that names a Domain Admin and receive it at once.

Another group of weaknesses is **weak permissions**. If ordinary users can edit a template, the CA's own object or its configuration, they can turn a safe template into an unsafe one. A third pattern, often called ESC8, concerns the CA's **web enrolment** page. If it accepts NTLM over HTTP, an attacker can relay another machine's authentication to it and obtain a certificate for that machine. The fix is to require HTTPS and **Extended Protection for Authentication**, or turn the page off if nobody needs it.

Microsoft has also tightened how a DC matches a certificate to an account (security update KB5014754), so that a certificate cannot be matched to the wrong account. Check the enforcement mode Microsoft currently documents for your DCs. Treat the CA itself as **Tier 0**: whoever controls it controls identity for the whole forest. That is why its backups, its private key and the servers it runs on are protected like a domain controller's.

### How to audit a CA

Start by listing what is published and what the CA's own settings are. One setting deserves a direct look: the flag `EDITF_ATTRIBUTESUBJECTALTNAME2` lets requesters add a SAN to any request, so it should not be set. Then review every published template against a short list: does the enrollee supply the subject, who may enrol, who has write access, and is approval required for templates that produce identity-bearing certificates? Any template nobody uses should be unpublished. Remember that a template exists in the directory even when no CA offers it, so look at the permissions on the template objects themselves, not only on the list the CA publishes. Also check who administers the CA: the CA manager and certificate manager roles can approve requests and revoke certificates, and they should be held by a handful of named PKI administrators on Tier 0 machines.

A defender also needs to know what "normal" looks like, because a CA issues many certificates every day for ordinary reasons. Record which templates are used, by whom and how often. A single request for a template that normally sees ten a year, with a subject that does not match the requester, stands out against that baseline in a way it never would in a raw list of issue events.

### In practice

- Audit your own environment. The first two commands run on the CA; the rest uses a community tool for defenders:

```powershell
certutil -catemplates
certutil -getreg policy\EditFlags      # EDITF_ATTRIBUTESUBJECTALTNAME2 should NOT be set

Install-Module -Name Locksmith -Scope CurrentUser
Invoke-Locksmith                       # default mode: report the findings on screen
```

`certutil -catemplates` lists the templates the CA offers. `certutil -getreg` reads a CA setting. `Invoke-Locksmith` (from the Locksmith module for AD CS) scans for the known patterns. Its other modes can write reports or apply fixes; read what a fix will change before using one on a production CA.
- Check every published template for four things: whether **Enrollee supplies subject** is off (unless the template is meant for web servers and enrolment is tightly restricted), who holds **Enroll** and who holds **Write** or **Full Control** (only PKI administrators should), whether **CA manager approval** is required for templates that allow identity-bearing certificates, and whether unused templates are unpublished.
- Watch for these events on the CA: **4886** and **4887** (a certificate request was received, and a certificate was issued) and **4898**, **4899** and **4900** (a template was loaded or changed). Alert when a certificate is issued whose SAN does not match the account that requested it.

### Common mistakes

- Leaving the default templates published "because they were already there".
- Auditing the templates but not the permissions on the CA and on the templates' directory objects.
- Resetting a compromised user's password but not revoking the certificates issued to that user.
- Running automatic fix modes on a production CA without reading what they will change.

### Key ideas

- A certificate can be used to sign in with PKINIT, and it outlives a password reset, so a certificate naming a privileged user is as good as that user's credential.
- A template defines who may request a certificate and where its name comes from.
- ESC1 is a template where low-privileged users may enrol and supply the SAN themselves; other patterns involve weak permissions and relayable web enrolment.
- The CA is a Tier 0 system, and its templates, permissions and settings need regular audits.
- Watch certificate issue and template-change events, and revoke certificates when you reset a compromised account.

### Key terms

- **Certificate authority (CA)**: the service that signs certificates.
- **Certificate template**: the settings that define what a certificate can be used for and who can request it.
- **SAN**: subject alternative name, the identity written into a certificate.
- **PKINIT**: logging on with a certificate instead of a password.
- **ESC1 to ESC8**: numbered AD CS weakness patterns from the "Certified Pre-Owned" research.

## Lesson 4: Attack path graphs for defenders

A list of permissions looks harmless. "The help desk may reset passwords for the sales team." "The backup account is a local administrator on one application server." "A domain admin signed in to that same server last Tuesday." Each line is reasonable alone. Put them together and they form a route from a help desk user to Domain Admins. By the end of this lesson you should be able to explain what an attack path is, how a graph of the directory shows paths a list hides, how to run the analysis safely with permission, and how to decide which fix closes the most paths.

### Paths, nodes and edges

An **attack path** is a chain of steps in which each account, computer or group gives access to the next, ending at a valuable target such as the Domain Admins group. Each step can be small: "can reset this user's password", "is a local administrator on that server", "has a session on that server", "is a member of this group". Nobody designed the chain; it formed because permissions and group memberships accumulated over years.

To see chains you draw a **graph**. Each object, such as a user, computer or group, is a **node**, and each relationship between two objects is an **edge**. Questions that are impossible to answer by reading lists become easy on a graph, such as "what is the shortest path from this user, or from all of Domain Users, to Domain Admins?" Graph databases answer that quickly even for a directory with hundreds of thousands of objects.

### The tools

**BloodHound Community Edition** from SpecterOps is the best-known tool. A collector (SharpHound) gathers data from the directory and from computers, and BloodHound loads it into a graph database and offers built-in questions. Other defender tools include **PingCastle**, which scores a domain, and Microsoft Defender for Identity, whose lateral movement paths feature draws similar routes. Attackers use the same kinds of data, which is why defenders look first: running a collection yourself shows what an attacker would see.

Two cautions apply. Collection is noisy. It sends many LDAP queries to the DCs and connects to many computers to ask who has sessions and local admin rights, and a good monitoring team will see it. Schedule and announce it. And the result is a map of every weakness in your domain, so the data set must be protected as Tier 0 data and never kept on a personal machine. Only collect with written permission.

One kind of data in the graph deserves its own explanation: **sessions**. When an administrator signs in to a server, their credential stays in that server's memory for a while. The collector asks computers who is signed in, and the graph draws an edge from the computer to the user. This is why a path can appear on Tuesday and vanish by Thursday. It is also why the fix "administrators do not sign in to application servers" removes a whole class of edges instead of a single one.

### Reading the graph: Tier 0 and choke points

Begin by marking the **Tier 0** objects, such as Domain Admins, the DCs and the CA, as high value. A path is dangerous when it reaches them from an object that is not itself Tier 0. Ask for paths from broad groups, such as Domain Users, because any single user in them is a possible starting point.

You will find far more paths than you can fix one by one, and this is where **choke points** matter. A choke point is a single edge that many paths cross. Imagine a forgotten group, `AppSupport`, that is a local administrator on 80 servers. Removing that one edge, or the group's local admin rights, may close hundreds of paths at once, while fixing the most dramatic-looking path would close only one. Rank findings by how many paths an edge supports, not by how frightening it sounds.

### A worked path on a made-up network

Help desk user `jlee` can reset the password of `svc-backup` (a permission on the user object). The account `svc-backup` is a local administrator on `app01`. A Domain Admin has a session on `app01`, so their credential sits in the server's memory. Anyone who controls `app01` can steal it and reach Domain Admin in three steps.

The answer is not to monitor harder. Remove the reset right the help desk does not need, take `svc-backup` out of the local Administrators group on `app01`, and stop Domain Admins signing in to application servers, which is the tier rule from module 55. Each fix is small and each breaks the chain at a different point, so the path stays closed even if one control later fails.

### In practice

1. Get written approval, then run the collector from a managed administrator workstation during a quiet period and tell the SOC.
2. Import the data, mark the Tier 0 assets as high value and run the built-in analysis for paths from all users and from Domain Users to those assets.
3. Rank by how many paths each edge supports and take the top choke point to its owner. Explain the change in business terms: "this group no longer has admin on 80 servers".
4. Make the fix, collect again and compare the counts. Record the path count before and after so that you can show progress.
5. Repeat on a schedule, because every new group nesting, service and administrator session changes the graph.

### Common mistakes

- Reading the graph once and treating the result as permanent.
- Fixing the longest or most dramatic path instead of the choke point shared by the most paths.
- Collecting data without authorisation, or storing the result on an ordinary machine. The data set describes every weakness in the domain.
- Forgetting that stale sessions and nested groups create paths nobody intended.

### Key ideas

- An attack path is a chain of small permissions, group memberships and sessions that ends at a high-value target.
- A graph draws objects as nodes and relationships as edges, so shortest-path questions become easy to ask.
- BloodHound, PingCastle and Defender for Identity show defenders what attackers would see; collection needs permission and creates noticeable traffic.
- Mark Tier 0 as high value and look for paths from non-Tier 0 objects.
- Fix choke points first, measure before and after, and repeat regularly.

### Key terms

- **Attack path**: a chain of permissions or sessions that leads to a high-value target.
- **Node and edge**: an object in the graph and a relationship between two objects.
- **Choke point**: an edge shared by many paths; fixing it removes many at once.
- **High-value target**: an object whose compromise means control of the domain.
- **Collector**: the tool that gathers directory and computer data for the graph.

## Lesson 5: The enterprise access model, tier 0 and PAWs

Cutting attack paths one at a time is slow work, and the paths come back if people can sign in anywhere. This lesson shows the design that stops them coming back, which is to organise administration so that powerful accounts and exposed machines are kept apart by rules. By the end of this lesson you should be able to describe the older tier model and Microsoft's enterprise access model, say what a privileged access workstation (PAW) is, and list the technical controls and the steps to apply the design in a real directory.

### From tiers to the enterprise access model

Module 55 introduced three tiers: Tier 0 for identity systems, Tier 1 for servers and Tier 2 for workstations and users. The rule was that a higher-tier credential never signs in to a lower-tier computer, because a lower-tier machine can be compromised and its memory read. That rule still holds, but the tier picture was built for a company whose systems all sat in one on-premises domain.

Microsoft's **enterprise access model** extends it to cloud and software-as-a-service. It describes three planes. The **control plane** is everything that decides identity and access: AD, Entra ID (the cloud identity service), PKI and synchronisation servers. The **management plane** is the tools and people that administer systems. The **data and workload plane** holds the applications and data that create business value. Around them, the model names the pathways people and software use to reach them: user access, application access and privileged access. The aim is unchanged: stop trust flowing from a weaker plane into a stronger one, so that taking over a workstation, or a cloud management tool, does not hand over the control plane.

### What belongs in Tier 0

Tier 0, or the control plane, is wider than people expect. It includes domain controllers, AD CS, Entra Connect, AD FS, the hypervisors and backups that hold those systems, and anything that can change the groups, GPOs or permissions that control them. A backup server that can restore a DC is Tier 0, because whoever controls it can read the directory. A monitoring agent that runs as SYSTEM on every DC is Tier 0 too. The first job in applying the model is therefore an inventory of what really controls identity and who administers it.

### PAWs and separate accounts

A **privileged access workstation (PAW)** is a hardened, dedicated computer that is used only for administration. It does not browse the internet or read email, which closes the usual ways malware arrives. Administrators do everyday work on a normal workstation with an ordinary account, and administration on the PAW with a separate admin account. A PAW built from a clean, managed image with application allow-listing (module 14) and a host firewall that blocks inbound connections makes the admin credential very hard to steal.

### Controls that enforce the rules

The rules need settings to enforce them. Use separate admin accounts per tier, such as `adm-t0-jlee` for Tier 0 and `adm-t1-jlee` for Tier 1, so that a Tier 1 mistake cannot expose a Tier 0 credential. On lower-tier computers, use the "Deny log on locally" and "Deny log on through Remote Desktop Services" user rights to refuse the higher-tier accounts. **Authentication policies and authentication policy silos** let you say where an account may obtain a TGT at all, so a Tier 0 account's ticket can only be requested from Tier 0 machines. Add Protected Users for the accounts themselves, and **Windows LAPS** so that no two computers share a local administrator password.

Tiering fails by exception. One Domain Admin session on one file server restores the path that the graph in lesson 4 showed you, so the model only works if the exceptions are rare, recorded and reviewed.

Introducing the model is as much a people problem as a technical one. Administrators now carry two or three accounts, switch machines and wait for the stricter sign-in checks, so the first reaction is usually irritation. Make it workable by listing the tasks they actually do, such as resetting passwords, restarting a service or applying a patch, and by giving each task a supported route that does not break the rules, for example a delegated right on one organisational unit, or a jump server in Tier 1 for server work. Roll the change out to one team first and fix the friction it reveals before you extend it. A model that people work around is worse than none, because it gives the organisation false comfort.

### In practice

- Create an authentication policy and silo for Tier 0 admins. Without the `-Enforce` switch they run in audit mode, so you can see what would be blocked before anything is:

```powershell
New-ADAuthenticationPolicy -Name 'T0-Admins' -UserTGTLifetimeMins 240
New-ADAuthenticationPolicySilo -Name 'T0-Silo' -UserAuthenticationPolicy 'T0-Admins'
Grant-ADAuthenticationPolicySiloAccess -Identity 'T0-Silo' -Account 'adm-t0-jlee'
Set-ADAccountAuthenticationPolicySilo -Identity 'adm-t0-jlee' -AuthenticationPolicySilo 'T0-Silo'
```

The first command creates a policy that limits the TGT lifetime to four hours. The second creates the silo and attaches the policy. The third permits the account to join the silo and the fourth places the account in it. The condition that limits where the account may sign in from is set on the policy, most easily in Active Directory Administrative Center. Review the audit events, then enforce, and always keep a documented break-glass account.
- Apply the model in order: inventory the Tier 0 assets and their administrators and remove everything that does not need to be there; create the separate admin accounts with no mailbox and no internet access; build the PAW; apply the logon-deny settings to Tier 1 and Tier 2 computers; and monitor.
- Monitor with two alerts: **event 4624** (a successful sign-in) for a Tier 0 account on any machine that is not Tier 0, and membership changes to Tier 0 groups (**4728**, **4732**, **4756**).
- Run the attack path graph from lesson 4 again to prove that the paths are gone.

### Common mistakes

- Creating the admin accounts but allowing them to sign in everywhere.
- Using the PAW for email "just this once".
- Forgetting the services around Tier 0: backup software, monitoring agents and virtualisation platforms that have control of DCs.
- Making the model so strict that administrators work around it. Design with their real tasks in mind and give them tools that work.

### Key ideas

- The tier rule: a higher-tier credential never signs in to a lower-tier computer. The enterprise access model carries the idea to cloud and SaaS through control, management and data and workload planes.
- Tier 0 includes everything that can change identity: DCs, AD CS, sync servers, hypervisors and their backups.
- A PAW is a clean dedicated machine used only for administration, with separate admin accounts per tier.
- Enforce with logon-deny rights, authentication policies and silos, Protected Users and LAPS; run in audit mode first.
- Alert on Tier 0 sign-ins on lower tiers and on Tier 0 group changes, and prove the result with a new graph.

### Key terms

- **Tier 0**: systems and accounts that control identity for the whole environment.
- **Enterprise access model**: Microsoft's layered design that extends tiering to cloud and SaaS.
- **Control plane**: the identity and access systems that decide who can reach everything else.
- **PAW**: a hardened workstation used only for administration.
- **Authentication policy silo**: a container and policy that restricts where an account may authenticate from.
- **Windows LAPS**: built-in rotation of unique local administrator passwords.
