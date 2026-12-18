# Module 60: Active Directory Security

Active Directory (AD) holds every account, group and computer in a domain, and the people who control it control everything else. Attackers know this. Once they have one powerful account, they can reach every server and every user. This module is about limiting that power. You will give people only the permissions their job needs, separate administration into tiers so one stolen password cannot unlock everything, protect the most valuable accounts, look for risky settings, and give administrators a safe place to work from.

## Lesson 1: Privilege delegation

Many IT staff do not need to be domain administrators. A help desk technician resets passwords and unlocks accounts. They do not need to change Group Policy or add servers. **Delegation** gives a person or group specific permissions on specific parts of Active Directory, and nothing more. It applies the **principle of least privilege**.

### Key ideas
- Permissions in AD are set on objects such as an **organizational unit (OU)**. Because permissions inherit down, delegating on an OU covers every object inside it.
- Delegate to a **group**, not to individuals. Add and remove people from the group as jobs change.
- The **Delegation of Control Wizard** is the simple way: right-click the OU, choose **Delegate Control**, pick the group, then choose a common task such as **Reset user passwords and force password change at next logon**. Behind it, the wizard writes entries to the OU's access control list.
- Organise the directory so delegation is easy. Put staff accounts in one OU, workstations in another, servers in another. Delegating on a flat directory forces broad permissions.
- Delegation does not work on accounts that belong to privileged groups (see Lesson 3). That is deliberate: a help desk group that can reset passwords must not be able to reset a Domain Admin's password.
- Delegate to the smallest scope that works. Resetting passwords in `OU=Staff` is much safer than doing so across the whole domain.

### In practice
- Create a group for the role and add the technicians:

```powershell
New-ADGroup -Name "HelpDesk" -GroupScope Global -GroupCategory Security `
    -Path "OU=Groups,DC=corp,DC=example,DC=com"
Add-ADGroupMember -Identity "HelpDesk" -Members "tbrown","akhan"
```

- Delegate password reset and account unlock on `OU=Staff` with `dsacls`:

```powershell
dsacls "OU=Staff,DC=corp,DC=example,DC=com" /I:S /G "CORP\HelpDesk:CA;Reset Password;user"
dsacls "OU=Staff,DC=corp,DC=example,DC=com" /I:S /G "CORP\HelpDesk:WP;lockoutTime;user"
```

- Review what is currently delegated on the OU:

```powershell
dsacls "OU=Staff,DC=corp,DC=example,DC=com"
```

- Test as a help desk user: resetting a Staff user's password should work, and resetting a Domain Admin's password should be refused.

### Common mistakes
- Putting help desk staff in **Domain Admins** because it is the quick fix for "permission denied".
- Delegating to individual user accounts, so permissions are scattered and hard to audit.
- Delegating at the domain root instead of the OU the team actually manages.
- Never reviewing delegations, so permissions given for a past project stay forever.

### Key terms
- **Delegation**: granting limited AD permissions to a group over part of the directory.
- **Principle of least privilege**: giving only the access needed for the job.
- **OU (organizational unit)**: a container used to organise objects and apply delegation and policy.
- **ACL**: the list of permissions on an object.

## Lesson 2: Administrative tiering

If an administrator signs in to an ordinary workstation with a Domain Admin account, the password hash or Kerberos ticket can be left in that computer's memory. Malware or an attacker on that workstation can steal it and become Domain Admin. **Administrative tiering** prevents this by keeping powerful accounts away from less trusted computers.

{{visual:ad-tier-model}}

### Key ideas
- The classic model has three tiers:
  - **Tier 0**: the identity systems that control everything: domain controllers, the AD database, accounts such as Domain Admins, and anything that can change them (for example certificate authorities and identity sync servers).
  - **Tier 1**: servers and applications: file servers, database servers, application servers.
  - **Tier 2**: user workstations and devices, and the support staff who work on them.
- The rule is one direction: **an account may sign in only to systems of its own tier, never to a lower-trust tier**. A Tier 1 account does not sign in to Tier 2 PCs, and a Tier 0 account does not sign in to Tier 1 or Tier 2 machines, because those machines are less protected and could expose its credentials.
- Each administrator uses **separate accounts**: a normal account for email and browsing, and a separate admin account for each tier they work in, for example `jsmith`, `jsmith-t1` and `jsmith-t0`.
- You enforce tiers with Group Policy **User Rights Assignment**: apply **Deny log on locally**, **Deny log on through Remote Desktop Services** and **Deny access to this computer from the network** to the tier groups on computers where they do not belong.
- Microsoft now describes this idea in the broader **enterprise access model**, which also covers cloud and Microsoft Entra ID. The core point is the same: separate control of the identity system from day-to-day work.

### In practice
- Create groups to hold the tier admin accounts:

```powershell
New-ADGroup -Name "Tier0-Admins" -GroupScope Global -GroupCategory Security `
    -Path "OU=Admin,DC=corp,DC=example,DC=com"
New-ADGroup -Name "Tier1-Admins" -GroupScope Global -GroupCategory Security `
    -Path "OU=Admin,DC=corp,DC=example,DC=com"
```

- Put the OUs for each tier in the structure (for example `OU=Tier 1 Servers`, `OU=Workstations`), so a GPO can target each tier.
- In a GPO linked to the workstation OU, add `Tier0-Admins` and `Tier1-Admins` to **Deny log on locally** and **Deny log on through Remote Desktop Services**. Run `gpupdate /force` on a test workstation and confirm the sign-in is refused.
- Check whether a Tier 0 account has recently signed in anywhere it should not. Look at event 4624 in the Security logs of servers and workstations (Module 59).

### Common mistakes
- Using one account for everything, including email, "just this once".
- Making a **Tier 1** admin a member of **Domain Admins** so they can fix a problem quickly.
- Writing the tier rules down but never enforcing them with deny policies.
- Forgetting that things which run as Tier 0, such as backup or monitoring software, also expose credentials on the servers they touch.

### Key terms
- **Administrative tier**: a level of trust used to separate admin accounts and systems.
- **Tier 0**: the systems and accounts that control the identity platform.
- **Credential exposure**: leaving a usable password hash or ticket where an attacker could take it.
- **Deny log on**: a user right that stops a group from signing in to a computer.

## Lesson 3: Protected accounts and groups

Some accounts are so powerful that AD protects them specially. Others you can protect yourself, to make stealing their credentials harder.

### Key ideas
- Built-in privileged groups include **Domain Admins**, **Enterprise Admins**, **Schema Admins**, **Administrators**, **Account Operators**, **Backup Operators**, **Server Operators** and **Print Operators**. Keep their membership small, and empty where possible. Enterprise Admins and Schema Admins should normally have no members until needed.
- A background process called **SDProp** runs about every 60 minutes. It copies the permissions of a special object, **AdminSDHolder**, onto members of the protected groups and sets their `adminCount` attribute to `1`. This is why delegated permissions stop working on those accounts and why you cannot simply "fix" their permissions.
- If an account is removed from a privileged group, `adminCount` stays at `1` and its permission inheritance may stay switched off. These **orphaned** accounts need cleaning up.
- The **Protected Users** security group gives its members extra defences: they cannot sign in with NTLM, Kerberos tickets last a shorter time (the ticket-granting ticket is limited to four hours), credentials are not cached for offline sign-in, and delegation is blocked. The full set of protections needs the Windows Server 2012 R2 domain functional level or later.
- Do not put service accounts or computer accounts in Protected Users. The restrictions will break services that rely on NTLM or delegation.
- Add admin accounts to **Protected Users** and test sign-in before rolling out widely. A very small number of older applications cannot work with these limits.

### In practice
- List members of the most privileged groups, including nested members:

```powershell
"Domain Admins","Enterprise Admins","Schema Admins" | ForEach-Object {
    Write-Output "== $_"
    Get-ADGroupMember -Identity $_ -Recursive | Select-Object SamAccountName, objectClass
}
```

- Remove an everyday account from Domain Admins:

```powershell
Remove-ADGroupMember -Identity "Domain Admins" -Members "tbrown" -Confirm:$false
```

- Add dedicated admin accounts to Protected Users:

```powershell
Add-ADGroupMember -Identity "Protected Users" -Members "jsmith-t0"
```

- Find accounts flagged as protected, to catch orphans:

```powershell
Get-ADUser -Filter 'adminCount -eq 1' -Properties adminCount, MemberOf |
    Select-Object SamAccountName, Enabled, MemberOf
```

### Common mistakes
- Leaving former admins in privileged groups, or the group filled by "temporary" membership that never ended.
- Adding a service account to Protected Users and breaking the service.
- Editing permissions on a protected account by hand and being surprised when they are reset within the hour.
- Ignoring `adminCount = 1` on accounts that no longer belong to a privileged group.

### Key terms
- **AdminSDHolder**: the object whose permissions are applied to protected accounts.
- **SDProp**: the process that applies those permissions, roughly hourly.
- **Protected Users**: a group that applies stronger credential protections to its members.
- **adminCount**: an attribute set to 1 on accounts that SDProp has protected.

## Lesson 4: Find risky AD configurations

Most AD compromises use ordinary misconfigurations that have been in place for years. Reviewing the directory for them regularly is cheap and finds a great deal.

### Key ideas
- **Too many privileged accounts.** A long Domain Admins list is the first thing to check.
- **Stale accounts.** Disabled-but-not-deleted accounts, users who left, and accounts that have not signed in for months give attackers quiet routes in. Use `LastLogonDate` as a guide. Note that it is replicated approximately, so treat it as a rough measure.
- **Passwords that never expire** or are **not required** (the `PasswordNeverExpires` and `PasswordNotRequired` flags).
- **Service accounts with an SPN and high privileges.** Any domain user can request a Kerberos ticket for an account that has a **service principal name (SPN)** and try to crack it offline, an attack called **Kerberoasting**. A weak password on a privileged service account is a serious risk. Use **group managed service accounts** (Module 51) where you can.
- **Kerberos pre-authentication disabled** (`DoesNotRequirePreAuth`). An attacker can request data for such accounts without a password and crack it offline. This is **AS-REP roasting**.
- **Unconstrained delegation.** A computer or account trusted for unconstrained delegation holds the tickets of every user who connects to it. Domain controllers have this by design. Nothing else should.
- Free community tools, such as **PingCastle** and **Purple Knight**, scan a domain for these and many other issues and produce a report. Run them only on domains you are authorised to assess.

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

- Record what you find with an owner and a date for each fix. A finding list without owners does not get fixed.

### Common mistakes
- Treating one scan as a finish line. New problems appear every week.
- Disabling a stale account without checking whether a service or scheduled task uses it.
- Fixing a finding with no plan to test, such as turning on pre-authentication for an account an old system depends on.
- Running assessment tools against a domain you do not have permission to test.

### Key terms
- **SPN (service principal name)**: the name that identifies a service for Kerberos.
- **Kerberoasting**: requesting tickets for service accounts to crack their passwords offline.
- **AS-REP roasting**: the same idea for accounts without pre-authentication.
- **Unconstrained delegation**: a setting that lets a server keep the tickets of the users who connect to it.

## Lesson 5: Secure admin workstations

All the controls so far can be undone if an administrator manages the domain from a computer that is also used for email and web browsing. A **privileged access workstation (PAW)**, or **secure admin workstation**, is a locked-down computer used only for administration.

### Key ideas
- A PAW is for admin tasks only. No email, no general web browsing, no personal apps. Those are the usual way malware arrives.
- Tier 0 accounts sign in only to Tier 0 PAWs (or to the domain controllers themselves). Tier 1 admins use their own, separate PAWs or a controlled jump server.
- Harden the PAW: a current supported Windows version, **BitLocker** (Module 54), **Microsoft Defender** (Module 53), **application control** (Module 55) allowing only approved software, a host firewall (Module 52), and **Credential Guard** where the hardware supports it.
- Use a **jump server** or **bastion host**: admins connect to it from a PAW, and it is the only machine allowed to reach the sensitive servers. Allow administrative access to servers only from those sources, using firewall rules.
- Use **Remote Credential Guard** or **Restricted Admin** mode for Remote Desktop connections, so the admin's credentials are not left on the server they connect to.
- Give each local administrator account a unique, rotating password with **Windows LAPS** (Local Administrator Password Solution), so one stolen local password cannot open every computer.
- Audit all of it (Module 59): sign-ins to PAWs and domain controllers, changes to privileged groups, and changes to Group Policy.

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

- Read a computer's LAPS password when you are allowed to (permission is granted by delegation):

```powershell
Get-LapsADPassword -Identity "SRV-FILE01" -AsPlainText
```

- Write down the PAW rules in one page, for example: what software is allowed, who may use them, and how to request an exception.

### Common mistakes
- Using the PAW "just quickly" for email or a web search.
- Building a PAW from the same image as everyday PCs, with the same software and local admin password.
- Leaving old RDP firewall rules open to the whole network.
- Treating PAWs as a one-time project instead of a standing practice that is monitored and updated.

### Key terms
- **PAW (privileged access workstation)**: a hardened computer used only for administration.
- **Jump server**: a controlled server through which admins reach sensitive systems.
- **Credential Guard**: a Windows feature that isolates credentials so malware cannot easily read them.
- **Windows LAPS**: a feature that manages unique local administrator passwords for each computer.
