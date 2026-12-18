# Module 55: Directory and Active Directory Security

**Active Directory (AD)** is the directory service most organisations use to hold their users, computers and groups and to decide who may sign in to what. Whoever controls it controls almost everything else, so it is a favourite target and a priority to defend. This module covers why the directory matters, how Kerberos and NTLM authentication work, the common attack paths and the defences against them, tiered administration, and how to audit and monitor AD. It teaches the defender's view: what the attacks look like in logs and which settings stop them. Examples use invented names (the domain `corp.example`) and the documentation address ranges.

## Lesson 1: Why the directory is the crown jewels

A single compromised directory can hand an attacker every account in the organisation.

### Key ideas
- A **directory service** stores identities and their attributes. In AD, a **domain** is an administrative and replication unit, and **domain controllers (DCs)** are the servers that hold a copy of the directory and answer sign-in requests. A **forest** is one or more domains that trust each other, and it is the real security boundary.
- DCs hold the password hashes for every account in the domain (in the `NTDS.dit` database). Anyone who can read that database, or who holds the powerful **Domain Admins** or **Enterprise Admins** groups, can act as any user.
- Because so many systems trust AD (file servers, email, VPN, cloud sign-in synced from it), a compromise of AD is a compromise of the organisation. Ransomware groups routinely aim for domain admin before encrypting anything (module 2).
- Most AD weaknesses are not software flaws. They are **misconfigurations that build up over time**: too many privileged accounts, old service accounts with weak passwords, unconstrained delegation, unmanaged groups and unpatched DCs.
- Defence has three parts: **reduce** the attack surface (fewer privileged accounts, fewer legacy protocols), **protect** the key accounts and DCs, and **detect** misuse quickly (module 30).

### In practice
- List the privileged groups and their members. Counting them is often the first useful finding of an audit.
```powershell
Get-ADGroupMember -Identity "Domain Admins" -Recursive |
  Select-Object Name, SamAccountName, ObjectClass
```
- Treat domain controllers as the most sensitive servers: few people log on to them, they are patched first, and they sit in a restricted network zone (module 20).
- Keep a current diagram of the forest, domains, trusts and where DCs live.

### Common mistakes
- Treating AD as "just the user list" and giving it the same care as an ordinary file server.
- Letting the Domain Admins group grow because "it fixes the permission error".
- Forgetting that cloud services synced from AD inherit its weaknesses.

### Key terms
- **Active Directory (AD)**: Microsoft's directory service for identities and access in a Windows network.
- **Domain controller (DC)**: a server that holds the directory and authenticates users.
- **Domain / forest**: an administrative unit / the security boundary: a set of trusting domains.
- **Domain Admins**: the group with full control of a domain.

## Lesson 2: How Kerberos and NTLM authentication work

To spot abuse you first need to know what normal sign-in looks like.

In the diagram, a normal sign-in and service ticket are followed by one account requesting several service tickets in a row with RC4 encryption. Each request is logged as event 4769 and reaches the SIEM.

{{visual:kerberoasting-4769}}

### Key ideas
- **Kerberos** is the default authentication protocol in an AD domain. A user proves who they are once to the DC's **Key Distribution Center (KDC)** and receives a **Ticket Granting Ticket (TGT)**. To reach a service, the user presents the TGT and receives a **service ticket** for that service. The password itself is not sent over the network.
- The steps in order: the user signs in (AS request and reply, which gives the TGT); the user asks for a ticket for a service (TGS request and reply); the user presents the service ticket to the service. Tickets expire (ten hours by default for a TGT) and can be renewed within limits.
- A service is identified by a **service principal name (SPN)**, such as `MSSQLSvc/sql01.corp.example`. The service ticket is encrypted with a key derived from the **service account's password**, so a weak service-account password is a weakness (lesson 3).
- Kerberos depends on **accurate time** (clocks within five minutes by default) and on DNS. Many "sign-in is broken" tickets are really clock or DNS faults.
- **NTLM** is the older challenge-and-response protocol. It is used when Kerberos cannot be (for example, connecting by IP address or to a non-domain machine). It is weaker: the NTLM hash can be reused without knowing the password, and the older version, **NTLMv1**, should be disabled.
- Microsoft has announced the phasing out of NTLM, so reducing and then removing it is sound planning.

### In practice
- Audit NTLM use before restricting it: the policies under **Network security: Restrict NTLM** (in Group Policy) can first be set to audit, and the logs show what still depends on it.
- Use `klist` on a Windows client to see its cached tickets while learning:
```cmd
klist
klist purge
```
- Check that domain-joined machines take time from the domain hierarchy, and that DCs have reliable time sources.

### Common mistakes
- Assuming Kerberos is "secure" and needs no monitoring. Its tickets can be abused (lesson 3).
- Switching NTLM off everywhere at once without auditing, and breaking old applications.
- Ignoring time and DNS when sign-ins fail.

### Key terms
- **Kerberos**: ticket-based authentication used in AD.
- **KDC / TGT**: the ticket-issuing service on a DC / the first ticket a user receives.
- **SPN**: the name that identifies a service for Kerberos.
- **NTLM**: an older challenge-and-response authentication protocol.

## Lesson 3: Common AD attack paths and the defences against them

Attackers chain small weaknesses, so defences work best when they break the chain early.

### Key ideas
- Most intrusions follow the same arc: gain a foothold on one workstation (module 2), find out about the domain, steal or guess credentials, move sideways and aim at a domain admin. MITRE ATT&CK describes these behaviours (module 40).
- **Kerberoasting** (T1558.003): any domain user can request a service ticket for an SPN, and the ticket is encrypted with the service account's password. An attacker can take it away and try to crack it offline. Defence: long random passwords (25+ characters) on service accounts, **group managed service accounts (gMSAs)** which rotate their own passwords, and AES rather than RC4 encryption. Detection: many service-ticket requests (event 4769) from one account, especially with RC4 encryption.
- **Password spraying**: one common password tried against many accounts to avoid lockout. Defence: banned-password lists, multi-factor authentication (module 6), and alerts on many failed sign-ins (4625, 4771) across accounts from one source.
- **Pass-the-hash and credential theft**: credentials left in memory on a machine an attacker controls can be stolen and reused. Defence: **Credential Guard**, never logging in to ordinary machines with admin accounts (lesson 4), and the **Protected Users** group for sensitive accounts.
- **Excessive permissions and delegation**: misconfigured ACLs, **unconstrained delegation** and over-trusted accounts let a low-privilege user climb. Defence: review delegation and ACLs with a tool such as BloodHound (used by defenders on their own domain to see the same paths an attacker would) and remove them.
- **Misconfigured certificate services (AD CS)** and weak **Group Policy** or logon-script permissions are further paths. Defence: audit templates and enrolment rights, and restrict who can edit GPOs.
- **DCSync and database theft**: an account with directory replication rights can ask a DC for password hashes. Only DCs and a very few accounts should hold those rights; alert on replication requests (event 4662) from non-DCs.
- A **golden ticket** is a forged TGT made with the `krbtgt` account's secret. The defence is to protect DCs and to reset `krbtgt` twice (with a gap between) after any suspected domain compromise.

### In practice
- Look for service accounts with old passwords and an SPN, since these are the Kerberoasting targets:
```powershell
Get-ADUser -Filter 'ServicePrincipalName -like "*"' -Properties PasswordLastSet, ServicePrincipalName |
  Select-Object SamAccountName, PasswordLastSet
```
- Walk through an attack path on paper for your own domain: from an ordinary user, what is the shortest route to Domain Admins? Fix the first link.
- Only test these paths on systems you own or are authorised in writing to assess.

### Common mistakes
- Fixing one technique and missing the chain: patching DCs while leaving 40 domain admins.
- Giving service accounts a "never expires" password and domain admin rights "so it just works".
- Running attack tools on a production domain without authorisation or a plan.

### Key terms
- **Kerberoasting**: requesting service tickets to crack a service account's password offline.
- **Password spraying**: trying a few common passwords across many accounts.
- **gMSA**: a managed service account whose password AD rotates automatically.
- **DCSync**: abusing replication rights to obtain password hashes from a DC.
- **Golden ticket**: a forged TGT made with the `krbtgt` secret.

## Lesson 4: Tiered administration and protecting admin accounts

Separating who can do what, and from where, stops one stolen password becoming a domain takeover.

{{visual:admin-tier-walls}}

### Key ideas
- **Tiered administration** (the "enterprise access model" in current Microsoft guidance) separates accounts and machines by sensitivity. A common simplification: **Tier 0** is the identity systems (DCs, AD CS, admin accounts); **Tier 1** is servers and applications; **Tier 2** is workstations and users. An account for one tier never signs in to a lower one.
- The rule that matters most: **a Tier 0 credential must never be typed on a Tier 1 or 2 machine.** If it is, the credential can be stolen from that machine's memory.
- Give every administrator **two accounts**: a normal one for email and browsing, and a separate admin account used only for admin tasks. Admin accounts have no email and no internet access.
- Use **privileged access workstations (PAWs)**: hardened, dedicated machines for admin work (module 11).
- Apply least privilege (module 3): use **delegation** of specific tasks (for example, reset passwords for one department's organisational unit) instead of adding people to Domain Admins. Use **just-in-time** access where tools allow it (module 57).
- Protect the accounts: long unique passwords, MFA, membership of **Protected Users**, and the setting "Account is sensitive and cannot be delegated" for admin accounts. Deny interactive logon for admin accounts on lower tiers with Group Policy.
- Keep **service accounts** tidy: an owner for each, the least privilege that works, gMSAs where possible, and removal when unused.
- Keep **break-glass** emergency accounts, with a very long password stored securely and sign-in alerts, for when normal access fails.

### In practice
- Cut the privileged groups to what is needed. Review members of Domain Admins, Enterprise Admins, Schema Admins and Administrators, and record the reason for each. Remove anyone without one.
```powershell
Add-ADGroupMember -Identity "Protected Users" -Members "adm-jsmith"
Remove-ADGroupMember -Identity "Domain Admins" -Members "jsmith" -Confirm:$true
```
- Find stale accounts and passwords that never expire:
```powershell
Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly
Search-ADAccount -PasswordNeverExpires -UsersOnly
```
- Take the change through change management (module 16) and keep a rollback: removing a group member can break an application that quietly depended on it.

### Common mistakes
- One account used for both email and domain administration.
- Adding users to Domain Admins for a single task and never removing them.
- Cutting group memberships on a Friday afternoon without checking what depends on them.

### Key terms
- **Tiered administration**: separating accounts and machines by sensitivity so credentials stay in their tier.
- **Tier 0**: the systems that control identity, such as domain controllers.
- **PAW**: a hardened machine used only for administration.
- **Protected Users**: a group that applies extra credential protections to its members.
- **Break-glass account**: an emergency admin account, tightly controlled and monitored.

## Lesson 5: Auditing and monitoring Active Directory

You cannot respond to what you cannot see, and AD does not log everything by default.

### Key ideas
- **Audit policy** controls what the DCs and servers record. Turn on **Advanced Audit Policy** categories for account logon, account management, directory service access and changes, and logon events, then send the logs to a central SIEM (modules 30 to 34). DC logs need a long retention period because intrusions are often found late.
- Key Windows events to watch (module 31), checked against Microsoft's documentation for your Windows Server version:

| Event ID | Meaning |
|---|---|
| 4624 / 4625 | Successful / failed sign-in |
| 4720, 4722, 4726 | User account created, enabled, deleted |
| 4728, 4732, 4756 | Member added to a security group (global, local, universal) |
| 4768, 4769, 4771 | Kerberos TGT request, service ticket request, pre-authentication failure |
| 4662 | An operation on a directory object (used to spot replication abuse) |
| 4740 | Account locked out |
| 1102 | Audit log cleared |

- The highest-value alerts: **any change to Domain Admins or other privileged groups**, a new account added to them outside change windows, sign-in by an admin account to a lower-tier machine, spikes of failed sign-ins across many accounts, service-ticket bursts, a non-DC asking for replication, and the audit log being cleared.
- Use **baselines**: know how many Domain Admins you have and who they are, so a change stands out.
- **Group Policy security** matters too: GPOs run with high privilege on many machines, so restrict who can create or edit them, review changes, and treat a GPO edit as a change to be approved (module 11).
- Run regular **health and exposure checks**: unconstrained delegation, stale privileged accounts, passwords that never expire, unpatched DCs, and legacy protocols. Dedicated AD assessment tools (such as PingCastle or Purple Knight) can help when used on your own domain.
- Practise the response: for a suspected domain compromise, the plan includes isolating affected hosts, resetting privileged credentials, resetting `krbtgt` twice, and rebuilding where needed (module 66).

### In practice
- Write the monitoring list for a ticket: the events, the threshold, who is alerted and what the first check is.
- Check a single event on a DC while learning:
```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4728,4732,4756} -MaxEvents 20 |
  Select-Object TimeCreated, Id, Message
```
- Test an alert by making an approved change in a lab and confirming the SIEM raised it.

### Common mistakes
- Collecting logs but writing no alerts, so nobody sees the group change.
- Alerting on every failed sign-in, which buries the real signal in noise.
- Keeping only a few days of DC logs.

### Key terms
- **Advanced Audit Policy**: the detailed Windows settings that choose which events are logged.
- **Baseline**: a record of normal, used to spot change.
- **Event ID**: the number that identifies the type of Windows event.
- **GPO**: a Group Policy Object, a bundle of settings applied to computers or users.

## Lesson 6: Protecting AD from ransomware operators

Most ransomware attacks on companies do not end with one infected laptop. They end with the attacker controlling the directory and using it to reach every machine at once.

### Key ideas
- A typical **human-operated ransomware** intrusion follows the same path: initial access (a phished user, an exposed remote service or a stolen password), discovery of the domain, theft of credentials, movement to a domain admin account, destruction or encryption of backups, and finally mass encryption. The directory is the stage where the attack is won or lost.
- Domain admin rights let an attacker push software to every domain-joined computer. Operators commonly do it with **Group Policy** (a startup script or scheduled task in a new or edited GPO) or with a remote administration tool that runs on many hosts in a short time. If a GPO can reach everything, so can the malware.
- **Break the path to domain admin.** The tiering and admin account rules from lesson 4 are the main defence: admin accounts that never sign in to workstations leave no domain admin credentials for an attacker to steal. Keep Domain Admins small, use **Protected Users** for privileged accounts and remove old accounts and unconstrained delegation (lesson 3).
- **Stop one stolen local password from working everywhere.** If every computer shares the same local administrator password, one compromised machine opens all of them. **Windows LAPS** (Local Administrator Password Solution, built into current Windows versions) sets a unique, regularly changed local administrator password per computer and stores it in the directory.
- **Limit what a compromised account can change.** Restrict who can create, link and edit GPOs, and limit who can write to the `SYSVOL` share. Treat a new GPO or a changed GPO link at the domain root or on a computer container as a high-priority alert.
- **Protect the backups the attacker will look for.** Operators try to delete backups, snapshots and the backup software itself before encrypting. Keep at least one copy **offline or immutable**, keep backup servers off the normal domain admin path, use separate accounts with multi-factor authentication for the backup system, and protect the backup console as Tier 0 (module 65).
- **Plan for losing the directory.** Back up domain controllers regularly (a system state backup of at least two domain controllers, including one holding the FSMO roles), store backups where the domain cannot reach them and **test a restore**. Recovering a whole forest is a documented, long procedure (Microsoft publishes an Active Directory forest recovery guide), and part of it is resetting the `krbtgt` account password twice. Practise it before you need it (modules 66 and 73).
- **Detect the early and late steps.** Early signs: a burst of directory queries from a workstation, new admin group members, a service ticket spike, a non-DC asking for replication. Late signs, when you still have minutes: shadow copies being deleted, security tools being stopped on many hosts, a new scheduled task or script pushed by Group Policy, and a sudden rush of file renames or SMB connections to many servers.
- **Reduce the blast radius.** Patch domain controllers first, disable legacy protocols such as SMBv1 and NTLM where you can, keep the domain controllers' own firewall rules tight and segment the network (module 22) so one infected host cannot reach every server.

### In practice
- Check how many accounts are in the groups that matter and compare with your baseline:
```powershell
'Domain Admins','Enterprise Admins','Schema Admins','Administrators' | ForEach-Object {
  Get-ADGroupMember -Identity $_ -Recursive | Select-Object @{n='Group';e={$using:_}}, SamAccountName
}
```
- Check which computers have a LAPS password stored (the `msLAPS-Password` and `msLAPS-EncryptedPassword` attributes for Windows LAPS, `ms-Mcs-AdmPwd` for legacy LAPS), and find those that do not, so you can enrol them. Confirm the attribute names for your schema version in Microsoft's documentation.
- Alert on directory changes that ransomware prepares. Event ID 5137 (a directory object was created) and 5136 (an object was modified) can show a GPO being created or edited when Directory Service Changes auditing is on; event 4728 and 4756 show a member added to a security group.
- Run a tabletop exercise (module 77): "Our domain controllers are encrypted at 02:00 on Saturday. Who can restore them, from which backup, and how long will it take?" Write down the gaps.

### Common mistakes
- Keeping domain controller backups on a share or server that domain admin can reach, so one stolen admin account deletes both the directory and its backups.
- Taking backups but never testing an Active Directory restore.
- Treating a GPO change as ordinary admin work and not alerting on it.
- Joining backup servers to the production domain and managing them with everyday domain admin accounts.
- Restoring a domain controller from a backup taken after the attacker was already inside, which brings the attacker back.

### Key terms
- **Human-operated ransomware**: an attack where people break in, explore the network and prepare before releasing the encryption.
- **Windows LAPS**: the Windows feature that gives each computer its own regularly changed local administrator password.
- **Protected Users**: a security group whose members get stronger protections, such as no NTLM and no cached credentials.
- **Immutable backup**: a copy that cannot be changed or deleted for a set time, even by an administrator.
- **System state backup**: a backup of a domain controller that includes the directory database and `SYSVOL`.
- **Forest recovery**: rebuilding Active Directory after every domain controller is lost or untrusted.
