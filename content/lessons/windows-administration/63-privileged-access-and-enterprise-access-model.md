# Module 63: Privileged Access and the Enterprise Access Model

A privileged account is the most valuable thing an attacker can steal, so the way administrators sign in matters as much as which rights they hold. Older guidance split the environment into three tiers. Microsoft's newer Enterprise Access Model covers cloud services and every kind of access, not just Active Directory. This module shows how the model fits together and how to put it into practice: dedicated workstations for administration, admin rights that exist only when needed, special protection for the most sensitive accounts, and credential theft protection built into Windows.

## Lesson 1: From tiering to the Enterprise Access Model

Imagine a company called Contoso with an Active Directory domain, `corp.contoso.com`. An administrator, Priya Khan, uses one account for everything. She reads email, browses the web, and in the afternoon signs in to a domain controller to reset a password. One morning she opens an attachment on her desktop, and malware starts running as her. Because her account is a Domain Admin, the malware now has the keys to every computer in the company. Nothing about the attack was clever. The problem was that a powerful account touched a weak computer. This lesson explains the rules Microsoft recommends for stopping that, and how those rules grew from a simple three-tier idea into the Enterprise Access Model. By the end you should be able to explain what a "plane" is, what the clean source principle says, and how to review who holds power in your own environment.

### Why signing in is the risk

When you sign in to a Windows computer, the computer keeps proof of who you are in memory so that you do not have to type your password for every file share you open. That proof can be a password hash or a Kerberos ticket. Anyone who controls that computer, with enough rights, can read the proof and use it elsewhere. So an administrator who signs in to a compromised computer hands the attacker their identity. Defenders call this **credential theft**, and it is how a breach of one ordinary laptop turns into a breach of the whole domain.

The defence is not only a stronger password. It is controlling where powerful accounts are allowed to sign in. A powerful account should only ever be typed into computers that are at least as well protected as the account itself.

### The classic tier model

The first widely used answer was the **tier model**, which sorted everything in an Active Directory environment into three levels of importance.

| Tier | What is in it | Example at Contoso |
| --- | --- | --- |
| Tier 0 | Anything that controls the whole directory | Domain controllers, the Domain Admins group |
| Tier 1 | Servers and the applications on them | File servers, database servers |
| Tier 2 | Ordinary user devices | Staff laptops and desktops |

The one rule was that an account may never sign in "downwards" to a lower tier. A Tier 0 admin must not sign in to a Tier 1 server, because if that server is compromised the attacker would capture a Tier 0 credential. So Priya would need three separate accounts: one for the domain controllers, one for servers, and one for her everyday laptop work. This worked well for on-premises Active Directory. It did not describe cloud services, software-as-a-service apps, or partners and customers who sign in from outside, and that is where most organisations now keep important data.

### The Enterprise Access Model

Microsoft replaced the tier model with the **Enterprise Access Model**, a wider frame that covers on-premises, cloud and hybrid systems. Instead of three tiers it describes **planes**, which are groups of systems with a similar level of power. Each plane depends on the ones above it: whoever controls the control plane can reach everything below.

The **control plane** is everything that controls identity and access: domain controllers, Microsoft Entra ID (Microsoft's cloud directory), and anything able to change them, such as the server that synchronises accounts between the two. It corresponds closely to the old Tier 0. The **management plane** is the IT administration of services and devices, which covers most of what Tier 1 and Tier 2 administration used to mean. The **data and workload plane** holds the apps and data the business runs on. Two further parts describe how people reach all of this: **user access** is how staff and partners use the apps, and **app access** is how one application or service calls another. The big change from the tiers is that the model includes cloud administration and external access, and treats them as part of the same picture.

### The clean source principle

One rule drives the whole model, and it is called the **clean source principle**: anything that controls something must be at least as trusted as the thing it controls. Think of a bank vault. It does not matter how thick the door is if the person who holds the key leaves it on a café table. In the same way, if a password typed on an ordinary laptop can reset a Domain Admin account, then that laptop effectively belongs to the control plane, whatever the asset list says. Security of the controlled resource can never be higher than the security of its weakest controller.

This is why the model talks about a **privileged access path**: a trusted device, then an authenticated session, then the resource. A weakness anywhere on the path, such as an unpatched admin laptop or a shared admin password, breaks the chain. It is also why Microsoft recommends **segmentation**. An account used in one plane is never used in another, so Priya ends up with an everyday account and separate named admin accounts for separate planes.

### Applying it at Contoso

Start by finding out who currently has control plane power, then separate those people's accounts from their daily work. The old tiers are still a handy starting point inside the control plane, because "domain controllers only" is a simple rule to enforce. The rest of this module gives you the tools: dedicated workstations, time-limited rights, protected authentication, and credential isolation. Treat each as an enforcement of the clean source principle, not as a product to buy and forget.

A useful test for any change is to ask a plain question: if this computer were taken over tonight, what could the attacker reach from it? If the answer includes the domain controllers, the computer belongs in the control plane and must be protected like one. Asking the question about the backup server, the certificate authority and the sync server usually produces the most surprising answers.

### In practice

- List who can act in the control plane. Start with the members of the most powerful groups:

```powershell
Get-ADGroupMember -Identity "Domain Admins" -Recursive | Select-Object Name, SamAccountName
Get-ADGroupMember -Identity "Enterprise Admins" -Recursive | Select-Object Name
```

`Get-ADGroupMember` lists a group's members and `-Recursive` also lists members of groups nested inside it. The output is a short table of names, which should be shorter than you expect. A long list is the first finding.

- For each person, check that a separate, named admin account exists (for example `adm-pkhan`) and that the everyday account has no admin rights.
- Write down which devices those admin accounts sign in to. Any ordinary desktop on the list is a risk to fix.
- Create a security group per plane, such as `T0-Admins`, so membership and policy can be reviewed on their own.

### Common mistakes

- Believing the old three tiers were wrong or obsolete. They remain a useful start inside the control plane; the new model is a wider frame.
- Giving one account rights in several planes because it is convenient.
- Protecting the domain controllers but not the identity sync server, certificate authority or backup server that can change them.
- Treating the model as something you purchase instead of rules that must be enforced.

### Key ideas

- Powerful accounts must only sign in to computers at least as trusted as the account.
- The Enterprise Access Model groups access into planes: control, management, and data and workload, plus user access and app access.
- The clean source principle says a controller must be as trusted as what it controls.
- Segmentation means separate accounts and devices for separate planes.
- Treat privileged access as a path from device to session to resource; weakness anywhere breaks it.

### Key terms

- **Enterprise Access Model**: Microsoft's framework for securing privileged access across on-premises, cloud and hybrid systems.
- **Control plane**: the systems that control identity and access to everything else.
- **Clean source principle**: a controlling system must be as trusted as what it controls.
- **Segmentation**: using separate accounts and devices for separate planes.
- **Credential theft**: stealing the proof of identity a computer keeps in memory.

## Lesson 2: Privileged Access Workstations

Priya now has a separate admin account, but she still types it into the same laptop where she reads email and visits websites. That laptop is the weak point: if a web page or attachment compromises it, her admin account is exposed the moment she signs in. A **Privileged Access Workstation (PAW)** fixes this by giving administration its own hardened computer. By the end of this lesson you should be able to explain what makes a PAW different from a normal laptop, how to restrict who can sign in to it, and how it reaches the servers it manages.

### What a PAW is and is not

A PAW is a computer used only for privileged administration. It has no everyday email, no general web browsing, no chat clients and no office suite. It can reach the management tools and the systems it administers, and little else. A PAW applies the clean source principle to the device: the computer that holds the keys must be at least as well protected as the vault.

A PAW is not an ordinary laptop with an "Admin" shortcut on the desktop. What makes it a PAW is that the risky activities are removed from it. If Priya needs to read email, she does that on her normal computer.

### Hardening the device

Several Windows features turn a clean machine into a PAW. **Secure Boot** checks that only trusted software starts during boot, so malware cannot hide before Windows loads. **BitLocker** encrypts the drive, so a stolen PAW reveals nothing. Regular patching closes known holes. **Credential Guard**, covered in lesson 5, protects sign-in secrets in memory. An **application allow list** lets only approved programs run, using **App Control for Business** (previously called Windows Defender Application Control) or AppLocker. With an allow list, malware that lands on the PAW simply cannot start, because it is not on the approved list.

Where possible, build PAWs from a clean, managed image, for example with **Windows Autopilot**, Microsoft's service for deploying new devices pre-configured. A PAW that can be rebuilt in an hour is much easier to keep trustworthy than one nobody dares reinstall.

### Controlling who signs in and where it connects

Only the right people should sign in to a PAW. In Group Policy you set this with the **Allow log on locally** user right: list only the named admin group, so ordinary users cannot sign in even if they have physical access. Place the PAW computer accounts in their own organisational unit (OU) with their own Group Policy Object (GPO) linked nowhere else, so these settings cannot leak to other machines.

Next, limit where the PAW can go. Use Windows Firewall rules or a proxy that allows only the management endpoints and the intranet, so a PAW cannot browse the web even by accident. When an admin has to reach many servers, the PAW connects through an **intermediary**, such as a **jump server** or a Remote Desktop Gateway, rather than straight to every machine. That keeps one controlled entry point to audit instead of hundreds.

### Physical or virtual

A PAW can be a physical laptop or a locked-down virtual machine. The rule that matters is the direction of trust. The secure environment may run on a trusted host, but you must never host it inside a less trusted one. A PAW that is a virtual machine on Priya's everyday laptop is only as safe as that laptop, because the laptop's operating system can watch and control everything inside the virtual machine. The safe direction is the reverse: an everyday virtual machine, for email and browsing, running on top of the hardened PAW. If that virtual machine is compromised, the damage stays inside it and the PAW underneath is untouched.

### One PAW per plane

Finally, a device used for control plane work should not also manage ordinary workstations. If it did, a compromised workstation could reach back through the same device to a domain controller. Keep separate PAWs, or at least separate hardened sessions, for separate planes.

At Contoso this might mean one small group of PAWs for the two people who administer the domain controllers and Entra ID, and a second group for the team that looks after file and database servers. The cost is a few more laptops. The benefit is that a mistake or compromise on the server side can never reach the credentials of the directory administrators. Remember that a PAW is a policy as much as a device: the written rule that it is used only for administration, and the regular check that it still is, matter as much as the hardening.

### In practice

- Put PAW computer accounts in their own OU with a dedicated GPO linked only there.
- In that GPO, set Allow log on locally (Computer Configuration > Windows Settings > Security Settings > Local Policies > User Rights Assignment) to the admin group only.
- Block internet access with Windows Firewall rules or a proxy that allows only Microsoft management endpoints and the intranet.
- Confirm hardening on a test PAW:

```powershell
Confirm-SecureBootUEFI
Get-BitLockerVolume -MountPoint C: | Select-Object VolumeStatus, ProtectionStatus
```

`Confirm-SecureBootUEFI` prints `True` when Secure Boot is on (it errors on a non-UEFI machine). The second command should show `FullyEncrypted` and `On`.

### Common mistakes

- Making a "PAW" by adding an admin shortcut to a normal laptop.
- Letting admins read email on the PAW "just for alerts".
- Hosting the PAW inside a virtual machine on a less trusted workstation.
- Having one PAW for all planes. A device used for control plane work must not manage ordinary workstations.

### Key ideas

- A PAW is a dedicated, hardened device used only for administration.
- Harden it with Secure Boot, BitLocker, patches, Credential Guard and an application allow list.
- Restrict sign-in to the named admin group and limit its network reach.
- Reach servers through an intermediary such as a jump server.
- Never host the secure environment inside a less trusted one.

### Key terms

- **PAW**: a hardened device used only for privileged administration.
- **Jump server**: an intermediary host used to reach protected systems.
- **App Control for Business**: Windows feature that allows only approved code to run.
- **Autopilot**: Microsoft's service for deploying clean, managed Windows devices.
- **Allow log on locally**: the user right that decides who may sign in at a computer's own console.

## Lesson 3: Just-in-time administration

Priya's admin account is now used only on a PAW, yet it is still a Domain Admin around the clock. At 3 a.m., when she is asleep, that account is just as powerful and just as valuable to an attacker as at 3 p.m. **Standing privilege**, meaning rights that are always on, is the problem. **Just-in-time (JIT)** administration removes it: an admin holds no special rights until they need them, receives them for a short, fixed time, and loses them automatically. An attacker who steals the credential during the quiet hours finds an account with no power. This lesson covers the cloud and on-premises tools that do this and the limits of each.

### Eligible versus active

The central idea is the difference between being **eligible** for a role and having it **active**. Eligible means you are allowed to ask for the role. Active means you hold it right now. A person with a permanent assignment is always active, which is exactly the standing privilege to avoid. With JIT, Priya is eligible for the Server Administrators role, and only becomes active when she requests it, gives a reason, and passes whatever checks the organisation requires. The difference matters most for an attacker. A stolen eligible account cannot do harm on its own, because activation needs multifactor authentication that the attacker does not have. A stolen active account can do everything until the clock runs out, which is why the activation period should be as short as the work allows.

### Microsoft Entra Privileged Identity Management

For cloud roles, Microsoft provides **Privileged Identity Management (PIM)**, part of Microsoft Entra ID. In PIM you mark roles as eligible instead of active. When Priya needs the role, she **activates** it. Depending on how it is configured, she must provide a reason, pass multifactor authentication, link a ticket number or wait for a manager's approval. The role then expires after a maximum time you set, usually a few hours. PIM also records every activation, which gives you a log of who held which power and why. PIM requires Microsoft Entra ID P2 or Microsoft Entra ID Governance licensing.

### Time-bound membership in Active Directory

For on-premises Active Directory, Windows Server 2016 introduced the **Privileged Access Management feature**, an optional feature you switch on once for the forest. It adds **time-bound group membership**: you can add a user to a group with a **time to live**. When the time is up, Active Directory removes the membership itself. The feature also shortens the user's Kerberos tickets to match the remaining membership time, so access ends when the membership ends rather than lingering until a ticket expires.

There are conditions. The forest functional level must be Windows Server 2016 or higher, and once enabled the feature cannot be turned off, so test in a lab first. Microsoft's separate Microsoft Identity Manager PAM product builds a whole approval workflow and a clean "bastion" forest on top of this, and Microsoft describes it as intended for isolated environments; for internet-connected organisations the guidance points to PIM and the other measures in this module.

### Limiting what an admin can do

JIT answers "when", and **Just Enough Administration (JEA)** answers "what". JEA is a PowerShell feature that lets a user connect to a restricted session in which only a short list of approved commands is available. A help desk member can restart a print spooler through JEA without being a local administrator at all. Combined, JEA and JIT mean an admin has few rights, for a short time, with a record. To set it up, you write a role capability file that lists the permitted commands, create a session configuration that maps a group to that role, and register it on the server. The user then connects with `Enter-PSSession -ComputerName server01 -ConfigurationName PrintHelp` and sees only what the role allows.

### Keeping a way back in

Make sure you cannot lock yourself out. Keep one or two **emergency access accounts** (sometimes called break-glass accounts): permanent administrator accounts with long, secret passwords stored offline, excluded from policies that might fail, and monitored so any use raises an alert. If PIM or multifactor authentication fails, these are the way back in. Using one is an event, not a routine: write down who may use it, and test it twice a year so that you know it still works before you need it. Keep the number small, because every extra permanent administrator account is the standing privilege you are trying to remove.

### In practice

- Enable the Active Directory feature once, then give someone time-limited membership:

```powershell
Enable-ADOptionalFeature "Privileged Access Management Feature" `
    -Scope ForestOrConfigurationSet -Target "corp.contoso.com"

Add-ADGroupMember -Identity "Server-Admins" -Members "adm-pkhan" `
    -MemberTimeToLive (New-TimeSpan -Hours 2)
```

The first command turns on the feature for the whole forest. The second adds `adm-pkhan` to `Server-Admins` for two hours.

- Check the time remaining:

```powershell
Get-ADGroup "Server-Admins" -Properties Member -ShowMemberTimeToLive |
    Select-Object -ExpandProperty Member
```

Members with a limit show a `<TTL=...>` value in seconds in the distinguished name.

- In the Entra admin center, open Privileged Identity Management, then Microsoft Entra roles, and change roles from active to **eligible**. Set a maximum activation time of a few hours and require MFA.

### Common mistakes

- Making everyone eligible but leaving the old permanent assignment in place.
- Setting activation times of days, which is standing access in disguise.
- Not requiring a reason, so the log cannot show why a role was used.
- Enabling the Active Directory feature without testing, because it cannot be removed afterwards.

### Key ideas

- Standing privilege is the risk; JIT gives rights only for a limited time.
- Eligible means allowed to request; active means held now.
- Entra PIM handles cloud roles with activation, MFA, reasons and expiry.
- Active Directory time-bound membership removes a user from a group automatically and shortens Kerberos tickets to match.
- JEA limits what commands an admin can run; emergency accounts keep you from being locked out.

### Key terms

- **JIT access**: rights granted only for a limited period.
- **PIM**: Microsoft Entra Privileged Identity Management.
- **Eligible and active**: a role you can request versus one you hold now.
- **JEA**: PowerShell sessions limited to approved commands.
- **Time to live**: how long a group membership lasts before Active Directory removes it.

## Lesson 4: Protected Users, authentication policies and silos

Some accounts are valuable enough that ordinary sign-in behaviour is too risky. Normal Windows sign-in is built for convenience: it caches credentials so you can work offline, supports old protocols for old software, and lets services act on your behalf. Each of those conveniences is something an attacker can use. This lesson covers two controls that remove them for the accounts that matter most: the **Protected Users** group, and **authentication policies and silos**. By the end you should know what each does, what it breaks, and how to introduce it without locking out your own administrators.

### The Protected Users group

**Protected Users** is a built-in global security group. Adding an account to it turns on a fixed set of protections that you cannot configure or relax for that user. On the computer where the member signs in, Windows no longer keeps reusable credentials: no NTLM hash, no CredSSP or Digest credentials and no Kerberos long-term keys beyond the first ticket. It also creates no cached verifier, so the user cannot sign in offline. An attacker who dumps memory on that computer finds almost nothing worth stealing.

At the domain controller, further limits apply. The member cannot authenticate with **NTLM**, the older challenge-response protocol. Kerberos must use **AES** encryption, so DES and RC4 are refused. This is why a very old account that has never had its password changed since a domain upgrade can fail: it has no AES keys yet, and the fix is simply to reset its password once before adding it to the group. The **ticket-granting ticket (TGT)**, the Kerberos ticket that proves you signed in, lasts four hours (240 minutes) and cannot be renewed beyond that. Kerberos delegation, which lets a service act as the user elsewhere, is not allowed. The requirements are Windows 10 or 11, or Windows Server 2012 R2 or later with current security updates, and a domain functional level of Windows Server 2012 R2 or later.

### Using it without causing damage

Because the settings cannot be changed, Protected Users is easy to misuse. Never add service accounts or computer accounts: their passwords and certificates are always available on the host, so the group gives no protection and can break the service. Microsoft also warns against adding existing members of Domain Admins or Enterprise Admins until you have tested that the restrictions do not lock them out. Test with one or two accounts first. Accounts need AES keys, which are created when the password is changed on a domain running Windows Server 2008 or later, so reset passwords of migrated or very old accounts before adding them.

When something fails, the group has two optional event logs under Applications and Services Logs, Microsoft, Windows, Authentication. They are disabled by default; enable them while testing.

### Authentication policies and silos

Protected Users is the same for everyone. **Authentication policies** let you set your own conditions for an account type: for instance a shorter Kerberos TGT lifetime, or a rule about which computers the account may sign in to. An **authentication policy silo** goes one step further. It groups users, computers and managed service accounts, and ties them together so that accounts in the silo can only be used on computers in the silo. Both need a domain functional level of Windows Server 2012 R2 or higher, and they rely on Kerberos armoring, also called **FAST (Flexible Authentication Secure Tunneling)**, which protects the sign-in exchange itself.

A silo expresses the clean source principle directly. Contoso can create a control plane silo that holds the admin accounts, the domain controllers and the PAWs. Priya's admin account then works only on those computers, even if she tries to use it on a file server. The same idea can limit a service account to the servers that run its service.

### Audit before you enforce

Policies and silos have an audit mode: you create them without enforcement, and Windows records in the Authentication Policy Failures log what would have been blocked. Read that log for a week, fix the surprises, then enforce. Skipping this step is how organisations lock out their only administrator. Audit mode is also the safest way to learn what really authenticates in your domain. You may find an old scheduled task or a script that signs in with an admin account from a server you had forgotten, and it is far better to find it in a log than through a call at midnight.

### In practice

- Add an admin account to Protected Users and confirm:

```powershell
Add-ADGroupMember -Identity "Protected Users" -Members "adm-pkhan"
Get-ADGroupMember -Identity "Protected Users" | Select-Object SamAccountName
```

- Create an authentication policy with a short TGT lifetime and a silo that uses it:

```powershell
New-ADAuthenticationPolicy -Name "T0-Policy" -UserTGTLifetimeMins 120 -Enforce
New-ADAuthenticationPolicySilo -Name "T0-Silo" -UserAuthenticationPolicy "T0-Policy" -Enforce
Grant-ADAuthenticationPolicySiloAccess -Identity "T0-Silo" -Account "adm-pkhan"
Set-ADUser -Identity "adm-pkhan" -AuthenticationPolicySilo "T0-Silo"
```

The first command creates a policy with a two-hour TGT lifetime. The second creates the silo and attaches the policy. The last two give the account access to the silo and assign it. In a real rollout, leave out `-Enforce` first (audit mode).

### Common mistakes

- Adding every service account to Protected Users, which breaks services that need NTLM or delegation.
- Locking out the only admin account by enforcing a silo before testing.
- Forgetting that Protected Users does not stop an attacker who already controls the machine from using a live session.
- Not checking that all domain controllers meet the version requirements.

### Key ideas

- Protected Users applies fixed, non-optional protections: no cached credentials, no NTLM, AES-only Kerberos, four-hour TGT, no delegation.
- Never add service or computer accounts, and test before adding Domain Admins.
- Authentication policies set custom rules; silos tie accounts to specific computers.
- Always audit before you enforce.

### Key terms

- **Protected Users**: a built-in group whose members get stronger, restricted authentication.
- **Authentication policy**: rules for how and where an account authenticates.
- **Silo**: a group of accounts and computers that are tied together by policy.
- **FAST (Kerberos armoring)**: a protected channel for Kerberos exchanges.
- **TGT**: the Kerberos ticket that proves you have signed in.

## Lesson 5: Credential Guard and Remote Credential Guard

Even a carefully managed admin leaves secrets in memory during a session. Windows keeps hashes and Kerberos tickets inside a process called **LSASS** (the Local Security Authority Subsystem Service), which handles sign-in. Attack tools read LSASS memory to copy those secrets and then replay them on other computers. These are the **pass-the-hash** and **pass-the-ticket** attacks. **Credential Guard** moves the secrets somewhere LSASS-reading tools cannot reach, and **Remote Credential Guard** stops them travelling to a server during a Remote Desktop session. By the end of this lesson you should understand how each works, what each does not do, and how to check it is running.

### How Credential Guard isolates secrets

Credential Guard uses **virtualization-based security (VBS)**. VBS uses the processor's virtualization features and the Windows hypervisor to create a small protected area of memory that the normal operating system cannot read, even when running as administrator. Inside that area runs an isolated copy of the sign-in service, **LSAIso**. NTLM hashes, Kerberos TGTs and credentials stored by applications as domain credentials live there. When Windows needs to prove who you are, the normal LSASS asks LSAIso over a narrow channel and gets an answer, never the secret itself. A tool that dumps LSASS now finds only empty handles.

### Requirements and defaults

Credential Guard needs VBS and Secure Boot, and works best with a TPM and UEFI lock. It is supported on Windows Enterprise and Education, not Pro, with the matching licences. In virtual machines it requires Hyper-V generation 2. On Windows 11 22H2 and later, and Windows Server 2025, it is turned on by default on domain-joined computers that are not domain controllers and meet the requirements, without UEFI lock. A device where it was explicitly disabled earlier keeps it disabled. Check the behaviour on your build rather than assuming.

### What it blocks and what it does not

Credential Guard is a strong measure, but it has a defined scope. It does not protect the Active Directory database or the local SAM account store, local accounts, or Microsoft accounts. It does not stop a keylogger, and it does not stop an attacker who already controls a live session from using the session. Microsoft does not recommend enabling it on domain controllers because it adds no security there and can cause compatibility problems.

It also breaks things that depended on weak authentication. Applications that need Kerberos DES, unconstrained delegation, TGT extraction or NTLMv1 stop working. Applications that use Digest, CredSSP, MS-CHAPv2 or credential delegation prompt for credentials and expose them. Test applications before rolling it out widely. Ordinary Kerberos services such as file shares and Remote Desktop work normally.

A sensible rollout follows the clean source principle. Turn Credential Guard on first for the PAWs and the computers that administrators use, because those hold the most valuable secrets, and test with a pilot group before widening it. If you set it without UEFI lock at first, you can disable it remotely if an application turns out to depend on one of the blocked features. Once you are sure, UEFI lock stops an attacker with administrator rights from switching it off through a registry change. When something does fail, the symptom is usually an application that suddenly prompts for a password or cannot sign in, so ask users to report that early.

### Remote Credential Guard and Restricted Admin

Connecting to a server by Remote Desktop normally sends your credentials to that server, where an attacker who controls it can capture them and use them after you disconnect. Two modes avoid this.

**Remote Credential Guard** redirects Kerberos requests back to the client. When the server needs a ticket on your behalf, it asks your computer, which holds the secrets. No credential is sent to the server, and you still get single sign-on to other resources from inside the session. An attacker on the server can only act as you while the session is open. It requires Kerberos, so it does not work with NTLM fallback, and it works for direct connections to domain-joined hosts, not through Remote Desktop Gateway or Connection Broker.

**Restricted Admin mode** also sends no credential, but the session connects to other resources as the server's own identity, not yours. It prevents the attacker from acting as you at all, but you lose single sign-on from the session. Microsoft recommends Restricted Admin for help desk work where the remote host may already be compromised. On the server, the policy "Remote host allows delegation of nonexportable credentials" must be enabled for either mode.

### In practice

- Enable Credential Guard with Group Policy: Computer Configuration > Administrative Templates > System > Device Guard > **Turn On Virtualization Based Security**, then set **Credential Guard Configuration** to **Enabled with UEFI lock** or **Enabled without lock**. Start without lock.
- Check it is running:

```powershell
Get-CimInstance -ClassName Win32_DeviceGuard -Namespace root\Microsoft\Windows\DeviceGuard |
    Select-Object SecurityServicesRunning
```

A `1` in the list means Credential Guard is running. The `msinfo32` tool shows the same under System Summary.

- Connect to a server with Remote Credential Guard:

```cmd
mstsc /v:server01 /remoteGuard
```

`/v:` names the server and `/remoteGuard` asks for the mode. Use `mstsc /restrictedAdmin` for Restricted Admin mode.

### Common mistakes

- Assuming Credential Guard stops all credential theft. It protects stored secrets, not a compromised live session.
- Turning it on with UEFI lock before testing, because removing a locked setting needs a firmware visit.
- Expecting it to work on a domain controller or in an unsupported virtual machine setup.
- Using Remote Credential Guard to a server that cannot use Kerberos, such as one outside the forest or reached through a gateway.

### Key ideas

- Credential Guard keeps NTLM hashes and Kerberos TGTs in an isolated VBS process, out of reach of LSASS dumping.
- It is on by default in Windows 11 22H2 and Windows Server 2025 on eligible non-DC systems.
- It does not cover the AD database, SAM, local accounts or live sessions, and it breaks apps needing weak authentication.
- Remote Credential Guard keeps credentials on the client; Restricted Admin sends none and uses the server's identity.

### Key terms

- **Credential Guard**: VBS-based isolation of credentials in memory.
- **VBS**: virtualization-based security, which uses the hypervisor to isolate secrets.
- **LSASS**: the Windows process that handles sign-in and holds credentials.
- **Remote Credential Guard**: Remote Desktop feature that keeps credentials on the client.
- **Restricted Admin mode**: Remote Desktop mode that sends no credentials and uses the server's identity.
