# Module 63: Privileged Access and the Enterprise Access Model

A privileged account is the most valuable thing an attacker can steal, so the way administrators sign in matters as much as which rights they hold. Older guidance split the environment into three tiers. Microsoft's newer Enterprise Access Model covers cloud services and every kind of access, not just Active Directory. This module shows how the model fits together and how to put it into practice: dedicated workstations for administration, admin rights that exist only when needed, special protection for the most sensitive accounts, and credential theft protection built into Windows.

## Lesson 1: From tiering to the Enterprise Access Model

The classic **tier model** put domain controllers in Tier 0, servers in Tier 1 and workstations in Tier 2, with one rule: a higher-tier account never signs in to a lower-tier computer. It worked for on-premises Active Directory. It did not describe cloud services, software-as-a-service apps or partners, so Microsoft replaced it with the **Enterprise Access Model**.

### Key ideas
- The Enterprise Access Model groups access into **planes**. The **control plane** is everything that controls identity and access: domain controllers, Entra ID, and anything that can change them. The **management plane** is IT administration of services and devices. The **data and workload plane** is the apps and data the business runs on. **User access** and **app access** are how people and services reach those planes.
- The control plane maps to the old Tier 0, and the management plane covers most of Tier 1 and 2 administration. The big change is that the model includes cloud, hybrid and external access.
- The core rule is the **clean source principle**: anything that controls a resource must be at least as trusted as that resource. If a stolen laptop password can reset a Domain Admin, the laptop is effectively Tier 0.
- Privileged access is **segmented**: an account used in one plane is not used in another. A person who administers servers and also administers the directory has two separate admin accounts.
- Treat privileged access as a **path** from a trusted device, through an authenticated session, to the resource. Weakness anywhere on the path breaks it.

### In practice
- List who can act in the control plane. Start with the members of the powerful groups:

```powershell
Get-ADGroupMember -Identity "Domain Admins" -Recursive | Select-Object Name, SamAccountName
Get-ADGroupMember -Identity "Enterprise Admins" -Recursive | Select-Object Name
```

- For each admin, check that a separate, named admin account exists (for example `adm-akhan`), and that the everyday account has no admin rights.
- Write down which devices those accounts sign in to. Any ordinary desktop on the list is a risk to fix.
- Create a security group per plane, such as `T0-Admins`, so membership and policy can be reviewed on their own.

### Common mistakes
- Believing the old three tiers were wrong or obsolete. They are still a useful starting point inside the control plane; the new model is a wider frame.
- Giving one account rights in several planes because it is convenient.
- Protecting the domain controllers but not the identity sync server, certificate authority or backup server that can change them.
- Treating the model as a purchase instead of a set of rules that must be enforced.

### Key terms
- **Enterprise Access Model**: Microsoft's framework for securing privileged access across on-premises, cloud and hybrid systems.
- **Control plane**: the systems that control identity and access to everything else.
- **Clean source principle**: a controlling system must be as trusted as what it controls.
- **Segmentation**: using separate accounts and devices for separate planes.

## Lesson 2: Privileged Access Workstations

A **Privileged Access Workstation (PAW)** is a hardened computer used only for administration. An admin who reads email and browses the web on the same machine they use to manage domain controllers has put the domain's security in the hands of any web page they open. A PAW applies the clean source principle to the device itself.

### Key ideas
- A PAW is dedicated: no everyday email, no general web browsing, no chat or office apps. It reaches only the management tools and the targets it administers.
- Harden it: **Secure Boot**, **BitLocker**, current patches, **Credential Guard**, and an application allow list with **App Control for Business** (formerly Windows Defender Application Control) or AppLocker.
- Only the right people sign in. Use a Group Policy or Intune policy to limit sign-in to the PAW's named admin group, and give regular users no rights on it.
- A PAW can be physical or a locked-down virtual machine on a trusted host. The key rule is that the admin session is isolated from the everyday one. Never reverse it, with the secure environment hosted inside a less trusted one.
- Use an **intermediary** for a remote target, such as a jump server or Remote Desktop Gateway, so the PAW does not connect straight to every server.
- Where possible, build PAWs from a clean, managed image, for example with Windows Autopilot, so a rebuild is quick.

### In practice
- Put PAW computer accounts in their own OU with their own Group Policy Object (GPO), and link it nowhere else.
- Deny everyone but admins sign-in by using the **Allow log on locally** user right on the PAW GPO (Computer Configuration > Windows Settings > Security Settings > Local Policies > User Rights Assignment).
- Block internet use with Windows Firewall rules or a proxy that allows only the Microsoft management endpoints and the intranet.
- Confirm the hardening on a test PAW:

```powershell
Confirm-SecureBootUEFI
Get-BitLockerVolume -MountPoint C: | Select-Object VolumeStatus, ProtectionStatus
```

### Common mistakes
- Making a "PAW" by adding an admin shortcut to a normal laptop.
- Letting admins read email on the PAW "just for alerts".
- Hosting the PAW inside a virtual machine on a less trusted workstation.
- Having one PAW for all planes. A device used for Tier 0 must not manage ordinary workstations.

### Key terms
- **PAW**: a hardened device used only for privileged administration.
- **Jump server**: an intermediary host used to reach protected systems.
- **App Control for Business**: Windows feature that allows only approved code to run.
- **Autopilot**: Microsoft's service for deploying clean, managed Windows devices.

## Lesson 3: Just-in-time administration

Standing admin rights are the problem: a Domain Admin account is a target 24 hours a day, even when its owner is asleep. **Just-in-time (JIT)** administration gives rights only for the time needed, so an attacker who steals a credential finds an account with no power.

### Key ideas
- In **Microsoft Entra Privileged Identity Management (PIM)**, a person is **eligible** for a role and must **activate** it, often with a reason, multifactor authentication and approval. The role expires after a set time. PIM needs Entra ID P2 or Entra ID Governance licensing.
- On-premises, Windows Server 2016 and later has the **Privileged Access Management (PAM) feature** in Active Directory. It adds **time-bound group membership**: a user is a member of a group for a limited time, and AD removes the membership automatically. It needs the forest functional level to be Windows Server 2016 or higher, and the feature cannot be turned off once enabled.
- Time-bound membership shortens the Kerberos ticket lifetime to match, so access ends when the membership does.
- **Just enough administration (JEA)** limits what an admin can do in a PowerShell session to a short list of approved commands. It pairs well with JIT.
- Log every activation. A JIT request should be linked to a ticket or reason.

### In practice
- Enable the AD feature once, then give someone time-limited membership:

```powershell
Enable-ADOptionalFeature "Privileged Access Management Feature" `
    -Scope ForestOrConfigurationSet -Target "corp.example.com"

Add-ADGroupMember -Identity "Server-Admins" -Members "adm-akhan" `
    -MemberTimeToLive (New-TimeSpan -Hours 2)
```

- Check the remaining time:

```powershell
Get-ADGroup "Server-Admins" -Properties Member -ShowMemberTimeToLive |
    Select-Object -ExpandProperty Member
```

- In the Entra admin center, open Privileged Identity Management > Microsoft Entra roles and make roles **eligible** rather than **active**. Set a maximum activation time of a few hours and require MFA.
- Keep one or two **emergency access accounts**, excluded from PIM and monitored, so you are never locked out.

### Common mistakes
- Making everyone eligible but leaving the old permanent assignment in place.
- Setting activation times of days, which is standing access in disguise.
- Not requiring a reason, so the log cannot show why a role was used.
- Enabling the AD PAM feature without testing, because it cannot be removed afterwards.

### Key terms
- **JIT access**: rights granted only for a limited period.
- **PIM**: Microsoft Entra Privileged Identity Management.
- **Eligible and active**: a role you can request versus one you hold now.
- **JEA**: PowerShell sessions limited to approved commands.

## Lesson 4: Protected Users, authentication policies and silos

Some accounts are so valuable that normal sign-in behaviour is too risky. Windows has two controls that tighten how those accounts authenticate: the **Protected Users** group and **authentication policies and silos**. They remove weak, cacheable ways of signing in.

### Key ideas
- Members of **Protected Users** get automatic protections on up-to-date Windows clients and servers. Their credentials are not cached for **NTLM**, **CredSSP** or **Digest**, so there is little to steal from memory. Kerberos uses AES instead of **DES** or **RC4**. The ticket-granting ticket lasts four hours and cannot be renewed past that, and Kerberos delegation is not allowed. A member cannot use NTLM to sign in at all.
- Because of those limits, do not add computer accounts or service accounts to Protected Users. Test with a few admins first. Members also cannot sign in with cached credentials, so an offline laptop will not let them in.
- An **authentication policy** sets conditions for an account type, such as a custom Kerberos ticket lifetime and which computers the account may sign in to. An **authentication policy silo** groups users, computers and managed service accounts, so those accounts can only be used on each other. Both need a domain functional level of Windows Server 2012 R2 or higher.
- Silos fit the control plane: Tier 0 admin accounts can sign in only to a silo of domain controllers and PAWs.
- Kerberos **armoring** (Flexible Authentication Secure Tunneling, FAST) protects the exchange and is needed for the policy features.

### In practice
- Add admin accounts to Protected Users and confirm:

```powershell
Add-ADGroupMember -Identity "Protected Users" -Members "adm-akhan"
Get-ADGroupMember -Identity "Protected Users" | Select-Object SamAccountName
```

- Create an authentication policy with a short ticket lifetime and a silo using it:

```powershell
New-ADAuthenticationPolicy -Name "T0-Policy" -UserTGTLifetimeMins 120 -Enforce
New-ADAuthenticationPolicySilo -Name "T0-Silo" -UserAuthenticationPolicy "T0-Policy" -Enforce
Grant-ADAuthenticationPolicySiloAccess -Identity "T0-Silo" -Account "adm-akhan"
Set-ADUser -Identity "adm-akhan" -AuthenticationPolicySilo "T0-Silo"
```

- To test safely, create the policy without `-Enforce` first (audit mode) and read the events in the Authentication Policy Failures log before enforcing.

### Common mistakes
- Adding every service account to Protected Users, which breaks the services that need NTLM or delegation.
- Locking out the only admin account by enforcing a silo before testing.
- Forgetting that Protected Users does not stop an attacker who already controls the machine from using a live session.
- Not checking that all domain controllers meet the version requirements.

### Key terms
- **Protected Users**: a built-in group whose members get stronger, restricted authentication.
- **Authentication policy**: rules for how and where an account authenticates.
- **Silo**: a group of accounts and computers that are tied together by policy.
- **FAST (Kerberos armoring)**: a protected channel for Kerberos exchanges.

## Lesson 5: Credential Guard and Remote Credential Guard

Even a well-managed admin leaves secrets in memory during a session. Attack tools read **LSASS** (the Local Security Authority Subsystem Service) to steal NTLM hashes and Kerberos tickets. **Credential Guard** moves those secrets out of reach. **Remote Credential Guard** stops them travelling to a remote computer.

### Key ideas
- Credential Guard uses **virtualization-based security (VBS)**. NTLM hashes, Kerberos TGTs and stored domain credentials are kept in an isolated process, **LSAIso**, that the normal operating system, even with admin rights, cannot read.
- Requirements: 64-bit CPU with virtualization extensions, **UEFI** with **Secure Boot**, and a supported Windows edition (Enterprise or Education for clients, and Windows Server). On Windows 11 22H2 and later and Windows Server 2025, it is enabled by default on devices that meet the requirements and are not domain controllers. Verify this for your build.
- Credential Guard is not supported on domain controllers. Local accounts and Microsoft accounts are not protected. It does not stop keyloggers or use of a session that is already live.
- It blocks NTLMv1, unconstrained Kerberos delegation, and weak ciphers such as DES for the protected credentials, so test applications.
- **Remote Credential Guard** redirects Kerberos requests back to the client during Remote Desktop, so no reusable credential is stored on the remote server. **Restricted Admin mode** sends no credential at all but uses the server's network identity for onward connections.

### In practice
- Enable Credential Guard with Group Policy: Computer Configuration > Administrative Templates > System > Device Guard > **Turn On Virtualization Based Security**, then set **Credential Guard Configuration** to **Enabled with UEFI lock** or **Enabled without lock**.
- Check it is running:

```powershell
Get-CimInstance -ClassName Win32_DeviceGuard -Namespace root\Microsoft\Windows\DeviceGuard |
    Select-Object SecurityServicesRunning
```

A value of `1` in the list means Credential Guard is running.

- Connect to a server with Remote Credential Guard:

```cmd
mstsc /v:server01 /remoteGuard
```

- Use `mstsc /restrictedAdmin` only when you need that mode, and read what it does first.

### Common mistakes
- Assuming Credential Guard stops all credential theft. It protects stored secrets, not a compromised live session.
- Turning it on with UEFI lock before testing, because removing a locked setting needs a firmware visit.
- Expecting it to work on a domain controller or in an unsupported virtual machine setup.
- Using Remote Credential Guard to connect to a server that is not in the same forest or trust, where Kerberos is not possible.

### Key terms
- **Credential Guard**: VBS-based isolation of credentials in memory.
- **VBS**: virtualization-based security, which uses the hypervisor to isolate secrets.
- **LSASS**: the Windows process that handles sign-in and holds credentials.
- **Remote Credential Guard**: Remote Desktop feature that keeps credentials on the client.
