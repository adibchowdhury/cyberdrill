# Module 73: Hybrid Identity Design and Authentication

Once Entra Connect is syncing your users, the next question is how those users actually sign in, and how their devices and passwords fit in. The answers decide whether a sign-in survives an office power cut, whether a laptop signs in to the file server without a password prompt, and whether you can switch off a server you have been patching for years. In this module you will choose a sign-in method, add single sign-on, plan passwordless sign-in with Windows Hello for Business, understand the device join types, and decide which side owns each object.

The module follows Contoso, a company with an on-premises Active Directory domain called `corp.example.com`, two domain controllers (DC01 and DC02), a server called AADC01 that runs Microsoft Entra Connect, and about 400 staff such as Jamie Lee in Finance. "Hybrid" means that Jamie's identity lives in two places at once: the domain on-premises and Microsoft Entra ID in the cloud, kept in step by synchronisation. Each lesson answers one design question about that arrangement.

## Lesson 1: Choosing between hash sync, pass-through and federation

When Jamie opens Outlook on the web, Entra ID has to decide whether the password typed is correct. The password was set in Active Directory, on-premises, so the question is where that check happens. Contoso has to choose, once per domain, between three designs. They all let Jamie use one password, but they differ in what each depends on, and that decides what breaks when something else fails. In this lesson you will learn how each method works, what it needs to stay running, and how to choose.

### Password hash synchronization: the cloud checks the password

With **password hash synchronization (PHS)**, Entra Connect copies a derived form of each user's password hash from Active Directory to Entra ID, and Entra ID verifies sign-ins itself. A hash is a one-way fingerprint of a password: you can compute it from the password, but you cannot recover the password from it. Active Directory already stores a hash of each password. Microsoft's documentation explains that Entra Connect takes that stored hash, combines it with a random per-user salt, runs it through a further hashing function (PBKDF2 with HMAC-SHA256) and sends only the result, over TLS. So Entra ID holds a hash of a hash. The cleartext password and the original hash never leave your network.

The consequence is the main selling point of PHS. Once the data is in the cloud, Entra ID can approve or refuse a sign-in without contacting Contoso at all. If DC01 and DC02 are both switched off after a power cut, Jamie can still sign in to cloud apps. Having the hashes in the cloud also allows leaked-credential detection, where Microsoft compares them with credentials found in breaches. This is the simplest design to run, and Microsoft's guidance for hybrid organisations favours cloud authentication with PHS unless you have a specific reason not to.

### Pass-through authentication: the domain controllers check it

With **pass-through authentication (PTA)**, no password data is stored in the cloud. When Jamie signs in, Entra ID holds the encrypted password request and hands it to a small program called an **authentication agent** running on a Contoso server. The agent decrypts it, checks it against Active Directory, and tells Entra ID yes or no. Because the check happens on-premises each time, on-premises rules apply immediately: if an administrator disables Jamie's account or the account is outside its allowed logon hours, the very next sign-in fails.

The agents make only **outbound** connections to Microsoft, so no inbound firewall rule is needed. The trade is availability. If no agent can reach a domain controller, nobody can sign in to the cloud. That is why Microsoft recommends a minimum of three agents in production, and Contoso would run them on separate servers so patching one never stops sign-in. Some advanced features, such as leaked-credential detection, also need the password hashes in the cloud, so Microsoft's guidance is to turn on PHS alongside PTA as well.

### Federation: your own sign-in service

With **federation**, Entra ID does not check the password at all. It redirects Jamie's browser to a sign-in service that Contoso runs, typically **Active Directory Federation Services (AD FS)**. That service checks the credentials and returns a signed token that Entra ID trusts. You operate and patch the AD FS servers and the web application proxies that face the internet, manage their certificates, and keep them highly available, since a farm outage is a sign-in outage for the whole company.

Federation is mainly kept for requirements the other two cannot meet, such as a third-party multifactor product that works only with AD FS. Many organisations are moving off it to remove the servers. Always check Microsoft's current guidance before choosing it for a new design.

### Comparing the three

| | PHS | PTA | Federation |
| --- | --- | --- | --- |
| Where the password is checked | Entra ID | On-premises, through agents | Your AD FS farm |
| Works if all domain controllers are down | Yes | No | No |
| What you must run | Entra Connect only | Entra Connect plus agents | AD FS farm and proxies |
| Account changes apply | After the next sync | At once | At once |

Read the table as a list of trade-offs, not a ranking. PHS wins on resilience and simplicity, because the thing that checks the password lives in Microsoft's service and has no Contoso servers in its path. PTA wins when policy must take effect the second it is changed, for example when a security team demands that a disabled account stops working immediately. Federation wins only when a requirement forces it. A useful test question for any design is "what stops working if this server is switched off for patching tonight?", and the honest answer for each method is different.

The method is set per verified domain, which is either **managed** (PHS or PTA) or **federated**. You can also enable PHS alongside PTA or federation as a standby, so that if the on-premises side fails you can switch the domain to cloud authentication quickly.

### In practice

You review how Contoso's domains sign in. From any machine with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "Domain.Read.All"
Get-MgDomain | Select-Object Id, AuthenticationType, IsDefault
```

`AuthenticationType` shows `Managed` or `Federated` for each domain. A domain that still says `Federated` when you expected it to be managed is a leftover that needs a decision. On the server running Entra Connect, check that password hash sync is configured for the connector:

```powershell
Import-Module ADSync
Get-ADSyncAADPasswordSyncConfiguration -SourceConnector "corp.example.com"
```

If you use PTA, confirm on each agent server that the agent service is running:

```powershell
Get-Service AzureADConnectAuthenticationAgentService
```

Finish by writing a one-page decision: which method Contoso uses, what happens to cloud sign-in when both domain controllers are down, and who is on call for the servers that method needs.

### Common mistakes

- Installing a single PTA agent, so patching that server stops cloud sign-in for everyone.
- Choosing federation by default and inheriting a farm, certificates and an internet-facing proxy to maintain.
- Forgetting that the method is per domain, and leaving a second domain on federation by accident.
- Believing PHS sends passwords to the cloud. It sends a salted hash of the existing hash.

### Key ideas

- The choice is where the password is checked: in Entra ID (PHS), on-premises through agents (PTA) or in your own farm (federation).
- PHS needs nothing on-premises at sign-in time, so it survives a domain controller outage.
- PTA applies account changes at once but needs agents, and Microsoft recommends at least three.
- Federation costs the most to run and is kept for special requirements.
- The method is set per domain, and PHS can be kept as a backup.

### Key terms

- **Password hash synchronization**: copying a derived password hash to Entra ID so it can check sign-ins itself.
- **Pass-through authentication**: sending each sign-in to on-premises agents to be checked against Active Directory.
- **Authentication agent**: the program on an on-premises server that answers pass-through sign-ins.
- **Federation**: redirecting sign-in to a service you run, such as AD FS.
- **Managed domain**: a domain that uses PHS or PTA instead of federation.

## Lesson 2: Seamless SSO and Entra Kerberos

Jamie's PC is joined to the domain. In the morning Jamie signs in to Windows, which means Active Directory has already checked the password. Then Jamie opens the browser to reach a cloud app and Entra ID asks for the password again. That second prompt is the problem: it is annoying, and it teaches people to type their password into any page that asks. **Seamless single sign-on (SSO)** lets the first sign-in carry through, so the cloud trusts what the domain already knows. A related feature, Microsoft Entra Kerberos, works in the opposite direction: it lets Entra ID prove identity to on-premises resources. In this lesson you will see how both work and what they need.

### What Kerberos is

Both features rest on **Kerberos**, the ticket-based protocol Active Directory uses inside the domain. When Jamie signs in, a domain controller gives Jamie's PC a ticket-granting ticket. Later, when Jamie wants to use a service such as a file share, the PC presents that ticket and receives a smaller ticket for just that service, encrypted with a key that only that service and the domain controller know. The service decrypts the ticket and learns who is calling, without Jamie typing a password. If you follow the idea of "a ticket proves a recent sign-in", you can follow everything in this lesson.

### How Seamless SSO works

Seamless SSO treats Entra ID as one more service Jamie might use. When Entra Connect enables the feature, it creates a computer account in each synchronised forest named `AZUREADSSOACC`. That account is not a real computer. It exists only to hold a Kerberos key, and Entra ID is given a copy. Now when Jamie browses to a cloud app, the sign-in page asks the browser for a Kerberos ticket for that account. The browser, which holds Jamie's domain credentials, gets the ticket from a domain controller and sends it to Entra ID, which decrypts it with its copy of the key. If that works, Entra ID knows Jamie is Jamie and finishes the sign-in with no prompt.

The conditions follow from the mechanism. The feature works with PHS or PTA, and not with federation, because with federation the AD FS service does that job. It only helps **domain-joined devices that can reach a domain controller**, normally on the corporate network. Anything else falls back to a normal sign-in prompt. And the browser must be told to trust the Entra sign-in addresses by placing them in the **Intranet zone**, usually through Group Policy. Without that policy the browser does not offer the ticket, which is the most common reason people say "Seamless SSO does not work".

### Looking after the key

The key held by `AZUREADSSOACC` does not change on its own. Microsoft strongly recommends rolling it over at least every 30 days, using the `Update-AzureADSSOForest` cmdlet on the Entra Connect server, once per forest. Running it twice for one forest breaks the feature until tickets expire and are reissued. The account itself deserves the protection of any credential: keep it in its organisational unit, do not delete or move it, and allow only domain administrators to manage it. Microsoft also advises that Kerberos delegation is disabled on the account and that no other account has delegation permissions over it, because anyone who could use the account's key could impersonate users to the cloud.

### When Seamless SSO is not enough

Seamless SSO covers one situation: a domain-joined PC on the corporate network. Contoso's staff also work from home, on tablets, and on laptops that are not joined to the domain. For those people the first prompt for a password still appears, and no setting of Seamless SSO changes that. The better long-term answer is the one the next lessons build: devices that are joined to Entra ID and sign in with Windows Hello, where the device's primary refresh token provides single sign-on wherever the user is. Seamless SSO is the bridge that removes prompts on the existing domain-joined estate while that transition happens.

### Entra Kerberos: the other direction

Seamless SSO takes a domain sign-in to the cloud. **Microsoft Entra Kerberos** lets Entra ID itself issue Kerberos tickets that on-premises resources understand. A user who signed in with a cloud credential, for example a passkey or Windows Hello, can then open an on-premises file share without a password prompt, because the ticket looks right to the domain. For this, Entra ID needs a presence in your domain. Setup creates a **Microsoft Entra Kerberos server** object, which appears in the domain as a read-only domain controller object named `AzureADKerberos`. It does not create a real domain controller you must host or patch. It simply gives the domain a name to trust for these tickets. This is the foundation for **cloud Kerberos trust** in the next lesson.

### In practice

Check the Seamless SSO account and how old its key is, from a machine with the Active Directory PowerShell module:

```powershell
Get-ADComputer AZUREADSSOACC -Properties PasswordLastSet |
    Select-Object Name, Enabled, PasswordLastSet
```

`PasswordLastSet` is the date of the last key rollover. If it is more than a month old, it is due. The rollover is done on the Entra Connect server, using the module installed with it. Confirm the exact path and steps for your version in Microsoft's current documentation before running them:

```powershell
Import-Module "$env:ProgramFiles\Microsoft Azure Active Directory Connect\AzureADSSO.psd1"
New-AzureADSSOAuthenticationContext
Update-AzureADSSOForest -OnPremCredentials (Get-Credential)
```

`New-AzureADSSOAuthenticationContext` asks you to sign in to the tenant, and `Update-AzureADSSOForest` performs the rollover with domain administrator credentials. Run it once for the forest. To see whether the Entra Kerberos server object exists, use the AzureADHybridAuthenticationManagement module:

```powershell
Get-AzureADKerberosServer -Domain "corp.example.com" -UserPrincipalName "admin@example.com" -DomainCredential (Get-Credential)
```

### Common mistakes

- Deploying Seamless SSO without the Intranet zone policy, then reporting that it does not work.
- Never rolling the `AZUREADSSOACC` key, so an old key stays valid for years.
- Expecting Seamless SSO on a laptop that is not domain-joined or is outside the office network.
- Treating the Entra Kerberos server object as a normal domain controller. It is a placeholder for Entra ID.

### Key ideas

- Kerberos tickets prove a recent sign-in without sending a password.
- Seamless SSO uses a ticket for `AZUREADSSOACC` so a domain sign-in carries to the cloud, with PHS or PTA, on domain-joined devices.
- The browser needs the Intranet zone policy, and the key should be rolled over about every 30 days.
- Entra Kerberos lets Entra ID issue tickets that on-premises resources accept.
- The Entra Kerberos server object is a placeholder, not a domain controller you run.

### Key terms

- **Seamless SSO**: automatic cloud sign-in for domain-joined devices using a Kerberos ticket.
- **AZUREADSSOACC**: the computer account that holds the key used by Seamless SSO.
- **Kerberos**: the ticket-based authentication protocol used inside Active Directory.
- **Intranet zone**: a browser security zone whose sites may receive automatic credentials.
- **Entra Kerberos server**: the object that lets Entra ID issue Kerberos tickets for your domain.

## Lesson 3: Windows Hello for Business with cloud Kerberos trust

Jamie's password has been typed into the wrong web page before. This time it was a convincing fake sign-in page, reached from an email, and Contoso had to reset it and review the logs. As long as the thing that proves identity is a secret Jamie can type, it can be typed somewhere it should not go. **Windows Hello for Business** removes that secret from the sign-in: the PC proves Jamie's identity with a cryptographic key that cannot be typed anywhere. In this lesson you will learn how that works, why it is safer, how it reaches on-premises resources in a hybrid company, and how to check it.

### Replacing the password with a key pair

The idea is **public-key cryptography**. A key pair is two mathematically linked keys: a private key that is kept secret and a public key that can be shared. Something signed with the private key can be verified with the public key, but nobody can work out the private key from the public one. When Jamie enrols in Windows Hello for Business, Windows creates a key pair on the PC, ideally inside the **TPM**, a security chip that keeps keys inside it. The public key is registered with Entra ID. The private key never leaves the device.

To sign in, Entra ID sends the PC a challenge, the device signs it with the private key, and Entra ID checks the signature with the public key it has on record. Nothing a phisher could capture and reuse is sent, because every challenge is different.

### What the PIN actually does

Jamie unlocks the private key with a **PIN** or a biometric such as a fingerprint or face scan. This confuses people, because a PIN sounds weaker than a password. The difference is that the PIN is **local to the device**. It does not travel across the network, and it is not stored in Entra ID or Active Directory. It only unlocks the key on that one PC. A stolen PIN is useless without the device it belongs to, and the TPM limits how many wrong attempts are allowed before it locks. The consequence that surprises users: Windows Hello is tied to one device. If Jamie has a desktop and a laptop, Jamie enrols a PIN on both, and they can differ.

### The hybrid problem and three trust models

Jamie also needs file shares and apps that still live on-premises, where Active Directory expects Kerberos or a certificate, not an Entra ID signature. Windows Hello for Business has three **trust models** for bridging this.

**Cloud Kerberos trust** uses the Entra Kerberos server from lesson 2. After Jamie signs in with Hello, Entra ID returns a partial Kerberos ticket, and a domain controller completes it into a real ticket. No certificate infrastructure is needed. Microsoft recommends it for hybrid deployments. **Key trust** and **certificate trust** are older. Key trust needs certificates on the domain controllers, and certificate trust needs those plus a certificate for each user, issued by a certificate authority you run. They still have uses, but building a PKI just for Hello is rarely worth it now. Cloud Kerberos trust follows the rules for read-only domain controllers, so members of privileged built-in groups, such as Domain Admins, cannot use it to reach on-premises resources. An important detail from Microsoft's documentation: if the certificate policy is enabled, certificate trust takes precedence over cloud Kerberos trust, so make sure it is not configured on machines meant to use cloud trust.

### Enrolment and rollout

Where does the first key come from? Enrolment happens at sign-in after the user proves identity with a password plus multifactor authentication, and the rollout policy should require that, so the first key is registered by a verified person. You enable Hello through Intune or Group Policy, switch on cloud Kerberos trust for on-premises authentication, and recommend a hardware security device so keys are stored in the TPM. Check Microsoft's current requirements for Windows versions and domain controller updates before a broad rollout, because they change.

### What goes wrong without it

Compare Jamie's day with and without Hello. Without it, every sign-in is a password that is typed, remembered, reused, and eventually shared with a fake page. Contoso's defence is training and a reset after each incident. With Hello, the password can still exist as a fallback, but Jamie signs in to the PC with a PIN or face scan, and the sign-in to cloud apps and to on-premises shares follows from that. The fake page has nothing to capture. This is also why Microsoft treats Hello as a step toward removing passwords entirely: once users rarely type them, you can stop accepting them for those users.

### In practice

First confirm the Kerberos server from lesson 2 exists, because cloud trust depends on it:

```powershell
Get-AzureADKerberosServer -Domain "corp.example.com" -UserPrincipalName "admin@example.com" -DomainCredential (Get-Credential)
```

Then set the policy, in Intune or Group Policy, to enable Windows Hello for Business and to **use cloud trust for on-premises authentication**. After Jamie has signed in with a PIN, check the state on the PC:

```powershell
dsregcmd /status
```

`dsregcmd` reports the device's join and sign-in state. In its User State section, `NgcSet : YES` means a Hello key has been created for the user. In the SSO State section, `CloudTgt : YES` means a cloud Kerberos ticket was issued, which is what lets Jamie reach on-premises shares. Then test it: lock the PC, sign in with the PIN, and open a file share on a domain server without a password prompt.

### Common mistakes

- Enabling Windows Hello without a TPM plan and getting software-key enrolments you did not intend.
- Deploying certificate trust because an old guide said to, then building a PKI for no benefit.
- Not telling users that the PIN is per device, which triggers help desk calls about "forgotten" PINs.
- Skipping the Entra Kerberos server and wondering why a Hello user is prompted for a password at a file share.

### Key ideas

- Hello replaces the typed password with a key pair, and the private key never leaves the device.
- The PIN is local and only unlocks the key, so it is not a weaker password.
- Cloud Kerberos trust connects Hello to on-premises resources without certificates.
- Key and certificate trust are older models needing more infrastructure.
- Check `dsregcmd /status` for `NgcSet` and `CloudTgt`.

### Key terms

- **Windows Hello for Business**: password-free sign-in using a device-bound key unlocked by a PIN or biometric.
- **TPM**: a chip that stores keys so they cannot be copied off the device.
- **Cloud Kerberos trust**: the Hello model that uses the Entra Kerberos server for on-premises access.
- **Key trust / certificate trust**: older models that need domain controller or user certificates.
- **NGC**: the name Windows uses for the stored Hello credentials.

## Lesson 4: Hybrid joined and Entra joined devices

Users are only half of the picture. Jamie signs in on a laptop, and a laptop is also an identity. It has to be known to the organisation so that policies can be applied to it, apps can ask whether it is trusted and Conditional Access can require "a company device". How a laptop is **joined** decides who manages it, what policies it receives, how users sign in to it, and whether it can reach the domain. In this lesson you will meet the three join states, learn when each is used, and learn to tell them apart on a device.

### Three ways a device can belong

A **Microsoft Entra registered** device is one that belongs to the user, such as a personal phone or laptop. Only a work account is added to it, and the user signs in to the device with a personal account. Registration gives the organisation limited control. A **Microsoft Entra joined** device belongs to the organisation and is joined to the cloud only: users sign in with their work account and Intune typically manages it. This is the usual choice for new devices. A **Microsoft Entra hybrid joined** device is joined to the **on-premises Active Directory** domain and also registered in Entra ID, so it is managed by Group Policy and can additionally be managed by Intune.

The difference shows in what you can do. A hybrid-joined laptop can run old applications that need domain membership, receive GPOs, and reach domain resources with a Kerberos ticket. An Entra-joined laptop has no domain to talk to, so on-premises resources are reached through the cloud Kerberos trust from lesson 3 or through a VPN.

### Why hybrid join exists, and why to leave it

Hybrid join exists because many organisations cannot move everything at once. If a finance application and a file server still require the domain, the laptops that use them must be members. Treat it as a **transitional state**, not a destination: it is the most complicated option, because each device has two identities that must stay in step, and a laptop can only sign in for the first time if it can reach a domain controller. For new devices where nothing depends on the domain, choose Entra join.

### What a hybrid join needs

Microsoft describes the requirements. Entra Connect must synchronise the device's computer account, so the OU holding the computers must be in the sync scope. A **service connection point (SCP)** object in Active Directory tells domain-joined computers which Entra tenant to register with, and the Entra Connect wizard can create it. And the device needs line of sight to a domain controller. If any piece is missing, devices show as "pending" and never complete. When you troubleshoot a device that will not hybrid join, work through those three in order, and read the registration events on the device itself before changing anything on the server side.

### How a first sign-in differs by join type

Follow Jamie's first morning on each kind of laptop. On a hybrid-joined laptop, Jamie types the domain password, and the PC contacts DC01 to authenticate against Active Directory. It must be able to reach the domain controller at that moment, on the office network or over a VPN, or the first sign-in fails. Behind the scenes it also registers with Entra ID and obtains its cloud token. On an Entra-joined laptop, Jamie types the work account, and the PC authenticates against Entra ID over the internet, so a first sign-in works from home, with no VPN, the day the laptop arrives in the post. This is the practical reason new remote hires are given Entra-joined devices, and it is why many organisations bring in hybrid join only for the machines that need the domain.

### The primary refresh token

When Jamie signs in on a joined device, the device obtains a **primary refresh token (PRT)** from Entra ID. The PRT is a long-lived credential for that user on that device, kept protected, and the device uses it to get new access tokens for apps without asking for a password again. That is the technical reason single sign-on works on joined devices, and it is why a device that has no PRT makes users complain about repeated sign-in prompts. Registered, joined and hybrid-joined devices all get one. If a user complains about sign-in prompts on one device only, check for the token first. A missing token usually points to a registration problem on that device, while a missing token everywhere points to the tenant or the sync.

### In practice

On the device, run `dsregcmd /status` and read the Device State section:

```powershell
dsregcmd /status
```

`AzureAdJoined : YES` with `DomainJoined : NO` means Entra joined. Both YES means hybrid joined. `AzureAdJoined : NO` with `DomainJoined : YES` means a domain-joined PC that has not registered. In the SSO State section, `AzureAdPrt : YES` means the token was issued. To list hybrid-joined devices across the tenant:

```powershell
Get-MgDevice -All -Filter "trustType eq 'ServerAd'" |
    Select-Object DisplayName, OperatingSystem, ApproximateLastSignInDateTime
```

The `trustType` value shows how the device is joined: `ServerAd` is hybrid joined, `AzureAd` is Entra joined and `Workplace` is registered. The last sign-in date helps you find stale device objects belonging to PCs that were retired a year ago.

### Common mistakes

- Choosing hybrid join for brand-new devices when nothing on the network needs the domain.
- Leaving stale device objects in Entra ID long after the PC was retired.
- Filtering out the OU that holds the computers, then asking why devices stay "pending".
- Giving personal devices full join when registration is all that is needed.

### Key ideas

- Registered is for personal devices, joined is for company cloud-managed devices, hybrid joined is for company devices that also need the domain.
- Hybrid join is transitional, and needs sync scope, the service connection point and a path to a domain controller.
- The primary refresh token gives single sign-on on joined devices.
- `dsregcmd /status` shows the join state and whether a token was issued.

### Key terms

- **Entra registered**: a personal device with a work account added.
- **Entra joined**: a company device joined to the cloud only.
- **Entra hybrid joined**: a company device joined to Active Directory and registered in Entra ID.
- **Primary refresh token**: the credential on a joined device that provides single sign-on.
- **Service connection point**: the Active Directory object that tells devices which tenant to join.
- **dsregcmd**: the command that reports device join and sign-in state.

## Lesson 5: Source of authority and group writeback

Jamie gets married and changes surname. Two administrators notice, and each fixes it in the place they know best: one edits the user in the Active Directory console, and the other edits it in the Entra admin center. A day later the cloud copy has reverted to the old surname, and nobody can say why. They are fighting over an object that two systems think they own. For every object in a hybrid setup exactly one system must be the **source of authority**: the place you edit it, with the other side receiving a copy. In this lesson you will learn how to tell where an object is owned, why the link between the two copies must never be broken, and how group writeback sends some cloud-owned objects the other way.

### One owner for each object

A user synced from Active Directory is owned **on-premises**. You change its name, department, manager and group memberships there, and the next synchronisation carries the change to Entra ID. Entra ID blocks editing most of those attributes on a synced user, and where it does not, the next sync overwrites the edit. This is the answer to the story above: the cloud change was reverted because the sync's job is to make the cloud copy match the source.

A user created directly in Entra ID is **cloud-only**. It is owned in the cloud, and Entra Connect never touches it. Both kinds are fine, and a company usually has both, for example synced staff and cloud-only guests, break-glass administrators and service accounts. What is not fine is not knowing which is which.

### The link between the two copies

Entra Connect has to know that the Active Directory user `jlee` and the Entra ID user `jlee@example.com` are the same person, and it does so with a value called the **sourceAnchor** (also called the immutable ID): an identifier that is set once and never changes. The recommended attribute is `ms-DS-ConsistencyGuid`, which Entra Connect fills from the account's object GUID. The word immutable is the rule. If you change the sourceAnchor on one side, the sync no longer recognises the pair and sees a new user, so it creates a duplicate in the cloud, leaves the old one orphaned and breaks Jamie's mailbox and app assignments in the process.

Some attributes have a different owner. In an Exchange hybrid setup, for example, certain mail attributes continue to be managed on-premises even though the mailbox is in the cloud. Before editing anything on a synced object, find out which side owns that attribute.

### Group writeback: sending groups back

Everything so far flows from Active Directory to the cloud. **Group writeback** flows the other way. Suppose Contoso's file servers still use Active Directory security groups in their access control lists, but the team that decides who is in a group now works in Entra ID. With writeback, a **cloud-created** security group is created in Active Directory as a group object, so on-premises resources can use it in permissions, and the cloud membership stays the master.

There is a catch you should plan for: the product has changed. Microsoft has deprecated the preview of group writeback v2 in Entra Connect Sync, and Entra Cloud Sync is now the tool that provisions cloud security groups to Active Directory. Microsoft 365 groups written back to Active Directory can still use group writeback v1. Check the current documentation for your sync tool before designing around it. Choose the direction per group, not per company. A group that controls access to cloud apps should be owned in Entra ID, and a group that controls an on-premises file share can be owned either place, as long as you pick one. Written-back groups usually go to a dedicated OU and are not managed by hand on-premises, since a manual change there is not carried back to the cloud. Note also that Microsoft's documentation warns that nested groups are not expanded: if you write back a group that contains another group, only the nested group object arrives, not its members, unless you bring them into scope too.

### Planning the direction of travel

The sensible long-term question is what Active Directory still has to own. As workloads move to the cloud, more objects can be cloud-only and fewer need an on-premises owner. A plan that says users and groups are owned on-premises today, devices are moving to Entra join, and these three applications are the reason we still keep Active Directory, is far more useful than an assumption that things will sort themselves out. It also tells you what you can switch off: when the last application that needs on-premises groups is retired, so can the write-back, and eventually the servers behind it.

### In practice

Find out who owns a user. This command reads two properties from the cloud copy:

```powershell
Get-MgUser -UserId "jlee@example.com" `
    -Property DisplayName, OnPremisesSyncEnabled, OnPremisesImmutableId |
    Select-Object DisplayName, OnPremisesSyncEnabled, OnPremisesImmutableId
```

`OnPremisesSyncEnabled` set to `True` means the object is synced, so it is owned on-premises. A blank value means cloud-only. `OnPremisesImmutableId` is the sourceAnchor in its cloud form. Now look at the on-premises side of the same link:

```powershell
Get-ADUser jlee -Properties 'ms-DS-ConsistencyGuid' |
    Select-Object Name, 'ms-DS-ConsistencyGuid'
```

Finish with a short table in the module's design document: for users, groups and devices, who owns each, and where an administrator should make a change. Put it where both teams will see it.

### Common mistakes

- Editing a synced user in the cloud and having the change quietly reverted.
- Changing a user's sourceAnchor to "fix" a duplicate, and creating a second account.
- Managing a written-back group by hand in Active Directory and expecting it to stick.
- Never deciding who owns an object type, so two teams edit it from two consoles.

### Key ideas

- Every object has exactly one source of authority, and the other side holds a copy.
- Synced objects are owned on-premises, and cloud-only objects are owned in the cloud.
- The sourceAnchor links the copies and must never change.
- Group writeback gives on-premises resources cloud-owned groups, but the tooling is changing, so check current guidance.
- Write the ownership down so two teams do not edit the same object from two places.

### Key terms

- **Source of authority**: the system where an object is edited and which the other side copies.
- **sourceAnchor**: the immutable identifier that links the on-premises and cloud copies of an object.
- **ms-DS-ConsistencyGuid**: the Active Directory attribute recommended for the sourceAnchor.
- **Cloud-only identity**: an object that exists only in Entra ID.
- **Group writeback**: creating cloud-owned groups in Active Directory.
