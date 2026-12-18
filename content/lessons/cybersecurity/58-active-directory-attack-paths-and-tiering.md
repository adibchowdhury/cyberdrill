# Module 58: Active Directory Attack Paths and Tiering in Practice

Module 55 explained how Active Directory (AD) is attacked in general. This module goes deeper into the weaknesses that turn an ordinary user account into a domain administrator, and how a defender finds and removes them. Attackers rarely break in with one clever trick. They chain small permissions and misconfigurations together, so the defender's job is to find the chains first and cut them. You will learn to spot and reduce Kerberoasting and AS-REP roasting, delegation mistakes and certificate authority (AD CS) misconfigurations, to read an attack path graph, and to design the access model that keeps the most powerful accounts away from the most exposed machines. All examples are defensive, use invented names (the `corp.example` domain) and are for systems you are authorised to administer.

## Lesson 1: Kerberoasting and AS-REP roasting: detection and gMSA mitigation

Both attacks ask Kerberos for something any domain user is allowed to ask for, then try to crack it offline where nobody is watching.

### Key ideas
- **Kerberoasting** (MITRE ATT&CK T1558.003) targets accounts that have a **service principal name (SPN)**, which is how Kerberos identifies a service. Any authenticated domain user can request a service ticket for any SPN. Part of that ticket is encrypted with a key derived from the service account's password, so an attacker can take it away and guess passwords offline. No failed logons are generated.
- The risk is highest for **user accounts used as service accounts** with human-chosen, rarely changed passwords. Computer accounts have long random passwords and are not a realistic target.
- **AS-REP roasting** (T1558.004) targets accounts with the setting **Do not require Kerberos preauthentication**. For these accounts the domain controller (DC) returns data encrypted with the account's key to anyone who asks, again without a password check.
- Service tickets encrypted with the older **RC4** cipher are much faster to crack than **AES** tickets. Modern clients ask for AES by default, so a burst of RC4 requests is a useful signal.
- The best fix is to make the password impossible to guess. A **group managed service account (gMSA)** has a 240-character random password that AD generates and rotates automatically (every 30 days by default). Nobody ever knows or types it.
- Where a gMSA cannot be used, set a long random password (25 or more characters), allow only AES for the account, and remove SPNs that are no longer needed.

### In practice
Find the exposed accounts before an attacker does:

```powershell
# User accounts that have an SPN (Kerberoastable)
Get-ADUser -Filter 'ServicePrincipalName -like "*"' `
  -Properties ServicePrincipalName, PasswordLastSet, 'msDS-SupportedEncryptionTypes' |
  Select-Object SamAccountName, PasswordLastSet, ServicePrincipalName

# Accounts that do not require preauthentication (AS-REP roastable)
Get-ADUser -Filter 'DoesNotRequirePreAuth -eq $true' | Select-Object SamAccountName
```

Create and use a gMSA (a KDS root key must exist first, once per forest):

```powershell
Add-KdsRootKey -EffectiveImmediately   # lab use; in production allow time to replicate
New-ADServiceAccount -Name gmsa-web01 -DNSHostName gmsa-web01.corp.example `
  -PrincipalsAllowedToRetrieveManagedPassword 'WebServers'
Install-ADServiceAccount gmsa-web01    # run on the server that will use it
```

Detect the attacks in DC logs (module 31 covers Windows security logs):
- **Event 4769** (a service ticket was requested) with ticket encryption type `0x17` (RC4) for a user-account SPN, or one account requesting tickets for many different SPNs in a short time.
- **Event 4768** (a TGT was requested) with preauthentication type `0` for an account that should require it.
- A **honeypot service account**: a decoy user with an SPN, an attractive name and a long random password that no real service uses. Any ticket request for it is worth an alert.

### Common mistakes
- Putting service accounts in privileged groups such as Domain Admins. Cracking one password then gives the whole domain.
- Leaving `Do not require Kerberos preauthentication` set after an old application needed it.
- Relying on password age alone. A password that was changed last month can still be weak.
- Forcing AES without testing. Some old applications still need RC4; find them in the logs first. Check current Microsoft guidance on RC4 retirement for your Windows Server versions.

### Key terms
- **SPN**: service principal name, the identity Kerberos uses for a service.
- **Kerberoasting**: requesting service tickets to crack the service account password offline.
- **AS-REP roasting**: the same idea against accounts that skip Kerberos preauthentication.
- **gMSA**: an account whose long random password is managed and rotated by AD.

## Lesson 2: Delegation abuse and how to fix it

Delegation lets a service act as a user on another service. Set up carelessly, it lets one compromised server act as anyone.

### Key ideas
- **Kerberos delegation** exists because a web front end often must reach a database or file share as the signed-in user. There are three forms, and they are not equally risky.
- **Unconstrained delegation** (the `TrustedForDelegation` flag) tells the DC to include a copy of the user's TGT when the user connects to that server. The server can then use it to impersonate the user anywhere. An attacker who controls the server, and who can get a privileged account to authenticate to it, gains that account.
- **Constrained delegation** limits the server to a list of named services (the `msDS-AllowedToDelegateTo` attribute). It is safer, but the list still has to be reviewed.
- **Resource-based constrained delegation (RBCD)** moves the decision to the target resource, in the `msDS-AllowedToActOnBehalfOfOtherIdentity` attribute. Anyone who can write that attribute on a computer object can often take over that computer.
- Related setting: by default any authenticated user can join up to 10 computers to the domain (`ms-DS-MachineAccountQuota`). Attackers use such accounts as the "service" in delegation chains.
- Accounts can be protected from being delegated at all: the **Account is sensitive and cannot be delegated** flag, or membership of the **Protected Users** group.

### In practice
```powershell
# Servers and users trusted for unconstrained delegation (domain controllers are expected)
Get-ADComputer -Filter 'TrustedForDelegation -eq $true' | Select-Object Name
Get-ADUser -Filter 'TrustedForDelegation -eq $true' | Select-Object SamAccountName

# Constrained delegation targets
Get-ADObject -Filter 'msDS-AllowedToDelegateTo -like "*"' -Properties msDS-AllowedToDelegateTo

# Who can the machine account quota let create computers?
Get-ADObject -Identity (Get-ADDomain).DistinguishedName -Properties 'ms-DS-MachineAccountQuota'
```

Fix the findings in this order:
1. Remove unconstrained delegation from everything except DCs. Prefer constrained delegation or RBCD, or redesign the application.
2. Mark every Tier 0 and highly privileged account **sensitive and cannot be delegated**, and add them to **Protected Users** (test first: Protected Users disables NTLM and RC4 for the member).
3. Set `ms-DS-MachineAccountQuota` to 0 and give the join permission to a named group instead.
4. Turn on **Directory Service Changes** auditing and alert on **event 5136** where the changed attribute is `msDS-AllowedToActOnBehalfOfOtherIdentity` or `msDS-AllowedToDelegateTo`.

### Common mistakes
- Treating the DC entry in the unconstrained list as a finding. DCs need it; every other server on the list needs justification.
- Fixing the delegation setting but leaving write access to the computer object with a broad group, which lets someone re-create it.
- Adding admins to Protected Users without testing, then finding that a legacy application stops authenticating.

### Key terms
- **Delegation**: letting a service act on behalf of a user.
- **Unconstrained delegation**: a server receives users' TGTs and can use them anywhere.
- **RBCD**: delegation controlled by the target computer's own attribute.
- **Protected Users**: a security group that applies extra credential protections to its members.

## Lesson 3: AD CS misconfigurations and how to audit them

Active Directory Certificate Services (AD CS) issues the certificates that prove identity. A badly configured template can let an ordinary user obtain a certificate that proves they are an administrator.

### Key ideas
- A certificate can be used to **log on** (certificate-based Kerberos authentication, called PKINIT). So a certificate that names a privileged user is as good as that user's password, and it stays valid until it expires or is revoked, even if the password is changed.
- AD CS weaknesses were catalogued by SpecterOps in the research paper "Certified Pre-Owned" and numbered **ESC1 to ESC8** and later. You do not need to memorise every number; learn the patterns.
- **Dangerous template pattern (ESC1):** the template lets the **requester supply the subject alternative name (SAN)**, allows client authentication, can be enrolled by low-privileged users and needs no manager approval. A normal user can then request a certificate that names a Domain Admin.
- **Weak permissions:** if ordinary users can edit a template, the CA object or the CA's configuration, they can make a safe template unsafe.
- **Web enrollment relay (ESC8):** the CA's HTTP enrollment endpoint can accept NTLM authentication that was relayed from another machine. Require HTTPS and **Extended Protection for Authentication**, or turn the endpoint off.
- Certificate-to-account mapping has been tightened on DCs (Microsoft security update KB5014754). Make sure your DCs are in the enforcement mode Microsoft currently documents, so certificates cannot be matched to the wrong account.
- The CA is a **Tier 0** system. Whoever controls it controls identity for the whole forest.

### In practice
Audit with defender-oriented tools and built-in commands, only in your own environment:

```powershell
# List templates published on a CA and the CA's own settings
certutil -catemplates
certutil -getreg policy\EditFlags      # EDITF_ATTRIBUTESUBJECTALTNAME2 should NOT be set

# Community audit tool for defenders (Trimarc's Locksmith module)
Install-Module -Name Locksmith -Scope CurrentUser
Invoke-Locksmith -Mode 1               # report findings; Mode 4 can fix, review first
```

For every published template, check:
1. **Enrollee supplies subject** is off unless the template is meant for web servers and enrolment is tightly restricted.
2. Who has **Enroll** and who has **Write/Full Control** (only PKI admins should have the latter).
3. **CA manager approval** or an authorised-signature requirement on templates that allow identity-bearing certificates.
4. Templates nobody uses are unpublished.

Watch for these events on the CA: **4886/4887** (a certificate request was received and issued), **4898/4899/4900** (template loaded and updated). Alert when a certificate is issued whose SAN does not match the requesting account.

### Common mistakes
- Leaving the default templates published "because they were already there".
- Auditing the templates but not the permissions on the CA and on the templates' directory objects.
- Resetting a compromised user's password but not revoking the certificates issued to that user.
- Running automatic fix modes in production without reading what they will change.

### Key terms
- **Certificate template**: the settings that define what a certificate can be used for and who can request it.
- **SAN**: subject alternative name, the identity written into a certificate.
- **PKINIT**: logging on with a certificate instead of a password.
- **ESC1 to ESC8**: numbered AD CS weakness patterns from the "Certified Pre-Owned" research.

## Lesson 4: Attack path graphs for defenders

A list of permissions looks harmless. A graph shows where they connect.

### Key ideas
- An **attack path** is a chain of steps in which each account, computer or group gives access to the next, ending at a high-value target such as the Domain Admins group. Each step might be small: "can reset this user's password", "is a local admin on that server", "has a session on that server".
- A **graph** draws objects as **nodes** and relationships as **edges**. **BloodHound Community Edition** (from SpecterOps) collects AD data with a collector (SharpHound) and stores it in a graph database so you can ask "what is the shortest path from this user to Domain Admin?". Other defender tools include **PingCastle** and Microsoft Defender for Identity's lateral movement paths.
- Attackers use the same data. Running the collection yourself, with written permission, shows what they would see.
- Mark the **Tier 0** objects as high value. A path is dangerous if it reaches them from an account that is not Tier 0 itself.
- **Choke points** are single edges that many paths cross. Removing one edge, such as a group nobody needs that has admin rights on many servers, can close hundreds of paths at once.
- Collection is noisy: it makes many LDAP queries and many connections to computers for session and local-admin data. Detecting that traffic is a useful alert, and it means collection should be scheduled and announced.

### In practice
1. Get written approval, then run the collector from a managed admin workstation during a quiet period.
2. Import the data, mark Tier 0 assets as high value and run the built-in analysis for paths from all users, and from domain-wide groups such as Domain Users, to those assets.
3. Rank findings by how many paths each edge supports, not by how scary the edge sounds.
4. Fix the top choke point, collect again and compare. Record the path count before and after.
5. Repeat on a schedule, because every new group nesting, service and admin session changes the graph.

A typical four-step path on a made-up network: helpdesk user `jlee` can reset the password of `svc-backup` (permission on the user object), `svc-backup` is a local administrator on `app01`, a Domain Admin has a session on `app01`, so anyone who controls `app01` can reach Domain Admin. The fix is not to monitor harder. Remove the unneeded reset right, take `svc-backup` out of the local Administrators group on `app01`, and stop Domain Admins logging on to application servers.

### Common mistakes
- Reading the graph once and treating the result as permanent.
- Fixing the longest or most dramatic path instead of the choke point shared by the most paths.
- Collecting data from a personal machine or without authorisation. The data set describes every weakness in the domain and must be protected as Tier 0 data.
- Forgetting that stale sessions and nested groups create paths nobody intended.

### Key terms
- **Attack path**: a chain of permissions or sessions that leads to a high-value target.
- **Node and edge**: an object in the graph and a relationship between two objects.
- **Choke point**: an edge shared by many paths; fixing it removes many at once.
- **High value target**: an object whose compromise means control of the domain.

## Lesson 5: The enterprise access model, tier 0 and PAWs

The tiered model from module 55 has been extended into a design for the whole organisation. This lesson shows how to apply it.

### Key ideas
- The older **tier model** separated Tier 0 (identity systems), Tier 1 (servers) and Tier 2 (workstations and users). The rule: a higher-tier credential never signs in to a lower-tier computer, because a lower-tier machine can be compromised and its memory read.
- Microsoft's **enterprise access model** replaces it and also covers cloud and SaaS. Its planes are the **control plane** (identity and access: AD, Entra ID, PKI, sync servers), the **management plane**, the **data and workload plane**, and the **user and app access plane**. The security aim is the same: stop trust flowing from a weaker plane to a stronger one.
- **Tier 0 / control plane assets** include domain controllers, AD CS, Entra Connect, AD FS, the hypervisors and backups of those systems, and anything that can change the groups or GPOs that control them.
- A **privileged access workstation (PAW)** is a hardened, dedicated computer used only for administration. It does not browse the internet or read email. Administrators use a separate standard account on a normal workstation for everyday work.
- Technical controls that enforce the rule: separate admin accounts per tier, **Authentication Policies and Silos** (which limit where a Tier 0 account can obtain a TGT), "Deny log on locally" and "Deny log on through Remote Desktop Services" rights on lower-tier machines, Protected Users, and **Windows LAPS** so no two computers share a local administrator password.
- Tiering fails by exception. One Domain Admin session on one file server restores the attack path.

### In practice
```powershell
# Create the policy and silo in audit mode (no -Enforce) so you can see what would be blocked
New-ADAuthenticationPolicy -Name 'T0-Admins' -UserTGTLifetimeMins 240
New-ADAuthenticationPolicySilo -Name 'T0-Silo' -UserAuthenticationPolicy 'T0-Admins'
Grant-ADAuthenticationPolicySiloAccess -Identity 'T0-Silo' -Account 'adm-t0-jlee'
```

The rule that limits where the account may sign in from (the "allowed to authenticate from" condition) is set on the policy, most easily in Active Directory Administrative Center. Review the audit events, switch the policy to enforce, and always keep a documented break-glass account. Then:

1. Inventory Tier 0 assets and the accounts that administer them. Remove everything that does not need to be there.
2. Create separate admin accounts: `adm-t0-jlee`, `adm-t1-jlee`, with no mailbox and no internet access.
3. Build the PAW from a clean, managed image, with application allow-listing (module 14) and a host firewall that blocks inbound connections.
4. Apply the logon-deny GPOs to Tier 1 and Tier 2 computers.
5. Monitor: alert on **event 4624** with a Tier 0 account on any non-Tier 0 computer, and on membership changes to Tier 0 groups (**4728, 4732, 4756**).
6. Re-run the attack path graph from lesson 4 to prove the paths are gone.

### Common mistakes
- Creating the admin accounts but allowing them to sign in everywhere.
- Using the PAW for email "just this once".
- Forgetting the services around Tier 0: backup software, monitoring agents and virtualization platforms that have control of DCs.
- Making the model so strict that administrators work around it. Design with their real tasks in mind, and give them tools that work.

### Key terms
- **Tier 0**: systems and accounts that control identity for the whole environment.
- **Enterprise access model**: Microsoft's layered design that extends tiering to cloud and SaaS.
- **PAW**: a hardened workstation used only for administration.
- **Authentication silo**: a policy that restricts where an account may authenticate from.
- **Windows LAPS**: built-in rotation of unique local administrator passwords.
