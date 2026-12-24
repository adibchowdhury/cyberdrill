# Module 16: Hybrid Identity and Directory Sync

Most companies did not start in the cloud. They have an on-premises Active Directory with years of users, groups and passwords, and they cannot throw it away on the day they adopt Microsoft 365 or Azure. Hybrid identity connects the two, so a person has one account that works in both places. This module covers why hybrid identity exists, how Microsoft Entra Connect and Entra Cloud Sync copy accounts to the cloud, the three ways a password can be checked, how seamless sign-in works, how to troubleshoot a sync that has stopped working, and how modern designs remove the heaviest parts of the old ones. Examples use Microsoft Entra ID, and the same ideas apply wherever a cloud directory is fed from an on-premises one.

## Lesson 1: Why hybrid identity exists

Imagine Contoso, a company with 800 employees. For fifteen years their accounts, groups and passwords have lived in an Active Directory on servers in the office. Now Contoso buys Microsoft 365. Every employee needs a cloud account, and nobody wants to type 800 accounts into a portal, nor to make staff remember two passwords. Hybrid identity is the answer: one set of accounts that serves both worlds. This lesson explains what is being connected, which side is in charge of each account, and how the two sides recognise the same person.

### Two directories with one job

**Active Directory Domain Services (AD DS)** is the on-premises directory. It holds the users, groups and computers of a company, and its domain controllers answer the question "who is this, and is the password right?" for Windows machines on the network. **Microsoft Entra ID** is the cloud directory that sits behind Microsoft 365 and Azure and answers the same question for cloud services. They are separate products on separate servers, and neither can see inside the other.

If you did nothing, a person would need two accounts, and the problems would follow a pattern you will recognise from any help desk. People forget one of the two passwords. A new joiner is created in one place and the other is forgotten. Worst of all, when someone leaves, their on-premises account is disabled but the cloud account still works, so a former employee can read company email from a phone. Having one identity that exists in both places, managed in one of them, removes those gaps.

### Directory synchronization

**Directory synchronization** is the mechanism that connects them. A sync tool reads the objects and chosen attributes from AD DS, such as the name, department, manager and group memberships, and creates or updates matching objects in Entra ID. The two directories stay separate, and the tool keeps them matched. You will meet the two Microsoft tools in lesson 2.

The direction matters. For a synced user, the **source of authority** is on-premises. That means the department, the manager and the group memberships are edited in Active Directory and flow up to the cloud, and the cloud copy of those attributes is read-only. If an administrator changes the department in the Entra admin center for a synced user, the change is refused or is overwritten the next time the sync runs. This surprises many new administrators, and it is the first thing to check whenever a cloud edit "does not stick". A few features go the other way and are called **writeback**, for example password writeback, which lets a cloud password reset update Active Directory. Writeback is a separate setting you turn on deliberately.

An account that exists only in Entra ID is a **cloud-only** user. A tenant usually holds both kinds. Contoso's employees are synced, while a pair of emergency "break-glass" administrator accounts are deliberately cloud-only, so that they still work if the sync or the office network is broken.

### How the two sides recognise the same person

When the sync tool sees an object in Active Directory, it must know whether a cloud object for it already exists. A name is not enough, because people are renamed. Instead each synced object carries a **source anchor**, a value that never changes for the life of the object. Usually this is the unique ID that Active Directory assigns when it creates the account, either its `objectGUID` or the `ms-DS-ConsistencyGuid` attribute that the sync tool can fill with it. The sync tool stores the value, encoded as text, in Entra ID on the cloud object as the **ImmutableId**. On every run it matches by that value, so the two objects stay linked even after the person marries, moves department or gets a new email address.

The consequence is important. If the anchor were ever to change, for example because someone deleted and recreated the on-premises account, the cloud would see a brand new person. It would create a second account and eventually delete the first, and the user's mailbox and files would go with it. Lesson 5 comes back to this.

### The sign-in name must be routable

A user signs in with a **user principal name (UPN)**, which looks like an email address, for example `chris@contoso.com`. The part after the `@` must be a domain that your organisation has proven it owns and added to the tenant, called a **verified domain**. Older Active Directory forests often use an internal suffix such as `contoso.local`, which can never be verified because it does not exist on the public internet. If you sync users with such a suffix, Entra ID gives them a fallback name ending in `.onmicrosoft.com`, which is not what anyone expects to type. The usual fix is to add the real public domain as a UPN suffix in Active Directory and change users to it before the first sync.

### In practice

- Contoso syncs its 800 accounts instead of typing them. Everyone signs in to Microsoft 365 with the account they already have.
- Check whether a person's cloud account is synced or cloud-only with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "User.Read.All"
Get-MgUser -UserId chris@contoso.com `
    -Property DisplayName,Department,OnPremisesSyncEnabled,OnPremisesImmutableId,OnPremisesLastSyncDateTime |
    Select-Object DisplayName, Department, OnPremisesSyncEnabled, OnPremisesImmutableId, OnPremisesLastSyncDateTime
```

- `Connect-MgGraph` signs you in with only the read permission you ask for. `Get-MgUser` fetches the user, and `-Property` lists the fields to return, because some are not included by default. If `OnPremisesSyncEnabled` is `True`, the account is managed from Active Directory. Make changes there, not in the Entra admin center. `OnPremisesLastSyncDateTime` shows when the cloud copy was last updated.
- Before the first sync, check that every UPN suffix is a verified domain. The IdFix tool from Microsoft scans Active Directory for attribute problems, such as duplicates and invalid characters, that would block objects from syncing.
- This lesson's first project step is to check the on-premises account. In practice that means looking at the user in Active Directory first, because the source of authority is there, before you look at the cloud.

### Common mistakes

- Editing a synced user's department in the cloud and wondering why the change is refused or later overwritten.
- Syncing with a non-routable UPN suffix such as `.local`, so users get a `.onmicrosoft.com` sign-in name they do not expect.
- Creating a cloud account by hand for a person who already has an on-premises account, which leads to two identities for one person.
- Forgetting that a cleanup in Active Directory, such as deleting a user, flows to the cloud on the next sync.

### Key ideas

- AD DS is the on-premises directory and Entra ID is the cloud directory, and hybrid identity connects them so a person has one account.
- Directory synchronization copies objects and selected attributes, mostly from on-premises to the cloud.
- For synced users the source of authority is on-premises, so edits are made in Active Directory.
- The source anchor, stored as ImmutableId, links the two copies of an object and must never change.
- The UPN suffix must be a verified, routable domain.

### Key terms

- **Hybrid identity**: one user identity that works for both on-premises and cloud resources.
- **Directory synchronization**: copying objects and attributes from one directory to another on a schedule.
- **Source of authority**: the directory where an attribute is edited, and whose value wins.
- **Source anchor (ImmutableId)**: the unchanging value that links an on-premises object to its cloud object.
- **Cloud-only user**: an account that exists only in Entra ID.

## Lesson 2: Syncing with Entra Connect and Cloud Sync

Knowing that accounts should be copied is one thing; something must do the copying, on a timetable, safely, and for only the accounts you chose. Microsoft provides two tools for this. Both read from Active Directory and write to Entra ID, but they are built differently and suit different companies. This lesson explains how each works, what a sync cycle is, how to decide which accounts are copied, and how to start a sync when you cannot wait. Contoso's 800 accounts are the running example.

### Two tools, two designs

**Microsoft Entra Connect Sync**, formerly called Azure AD Connect, is a full synchronization engine. You install it on a Windows Server that you own and manage. It keeps its own database of what it has read from each directory, applies rules to decide what goes to the cloud, and exports the result. Because it is a complete engine it supports complex setups: several Active Directory forests, device writeback, and customised rules.

**Microsoft Entra Cloud Sync** takes a lighter approach. You install a small **provisioning agent** on a server in the office. The agent makes only outbound connections to Microsoft and does very little itself. The configuration and the sync rules live in the Entra admin center, in the cloud. You can install several agents so that sync survives a server failure, and you can attach Active Directory forests that are not connected to each other.

Microsoft describes Cloud Sync as the recommended path forward for most organisations, and keeps Connect Sync for scenarios Cloud Sync does not support yet. At the time this lesson was checked, Microsoft's comparison listed limits for Cloud Sync, such as up to 150,000 objects per domain and groups of up to 50,000 members, and no support for the advanced sync rule engine that Connect Sync has. Features change, so check the current comparison on Microsoft Learn before you choose, and do not treat this lesson as the last word on which one supports what.

{{visual:cloud-entra-connect-sync}}

### The sync cycle

Look at the diagram and follow one change: a change in Active Directory is read in, matched to its cloud object, and the difference is exported. Connect Sync does this in repeating **sync cycles**. A **delta sync** processes only what has changed since the last run, and by default Connect Sync starts one every 30 minutes. A **full sync** re-evaluates every object in scope, and is needed after you change the sync rules, because old objects must be checked against the new rules. It is much heavier, so on a large directory you run it deliberately, not by habit. Cloud Sync runs a short cycle of about two minutes, which is why a change often appears sooner with it.

This timetable is the reason for a common help desk situation. A person is changed in Active Directory at 09:05, the cycle ran at 09:00, and the cloud will not show the change until 09:30. Nothing is broken. You can wait, or you can start a cycle by hand.

### Choosing what to sync

Syncing everything is rarely right. Service accounts, test accounts and old users do not need a cloud presence. You choose the scope by **organizational unit (OU)**, which is a folder in Active Directory, or by membership of a group. An object outside the chosen scope never leaves Active Directory.

Scope has a sharp edge. If you move a user from a synced OU to an unsynced one, the tool concludes the user has left the scope, and removes the cloud account on the next cycle. Mailbox and files are deleted too, although deleted users can be restored for a limited time. So moving objects between OUs is a change to the cloud, not just a tidy-up of the directory.

### Protecting and testing the sync server

The Connect Sync server can create, change and delete identities in the cloud, including administrators. Treat it as a **Tier 0** asset, the highest-trust class of system, protected like a domain controller. Do not install it on a shared or poorly secured server. The installer creates the accounts it needs, one in Active Directory and one connector account in Entra ID. Leave them alone, because changing or reusing them by hand breaks sync in ways that are hard to trace.

A **staging mode** server is a second Connect Sync server that reads and calculates but does not export. It serves as a warm standby that can be promoted if the active server fails, and as a safe place to preview the effect of a rule change before it touches the cloud.

### In practice

- Manage Connect Sync from PowerShell on the sync server with the `ADSync` module:

```powershell
# Show the schedule: interval, whether sync is enabled, and the next run
Get-ADSyncScheduler

# Start a delta sync now
Start-ADSyncSyncCycle -PolicyType Delta

# Start a full sync, for example after changing rules
Start-ADSyncSyncCycle -PolicyType Initial
```

- `Get-ADSyncScheduler` shows settings such as `AllowedSyncCycleInterval` and `SyncCycleEnabled`. If `SyncCycleEnabled` is `False`, nothing syncs until it is turned back on, which is a common cause of a stale directory. The `Delta` policy runs only changes, and `Initial` runs a full cycle.
- Do not start a cycle while one is already running. `Get-ADSyncConnectorRunStatus` returns nothing when the sync engine is idle and the name of the connector when one is running, so check it first and wait if it is busy.
- For Cloud Sync, open the Entra admin center, go to Entra Connect, then Cloud Sync, and check the agent status and the configuration's provisioning logs.
- To confirm the cloud copy has just updated, compare the time with `OnPremisesLastSyncDateTime` on the user (see lesson 1) or on the tenant:

```powershell
Get-MgOrganization | Select-Object DisplayName, OnPremisesSyncEnabled, OnPremisesLastSyncDateTime
```

- This lesson maps to the project step "check the sync status": confirm that sync is enabled and when it last ran before you assume a change was lost.

### Common mistakes

- Moving a user to an OU that is outside the sync scope, so the cloud account is deleted on the next sync.
- Installing Connect Sync on a domain controller or a poorly protected server.
- Waiting for the 30-minute cycle during an urgent change instead of starting a delta sync.
- Running `Start-ADSyncSyncCycle` on the staging server and expecting it to export.
- Changing sync rules in the console without testing them in staging mode first.

### Key ideas

- Connect Sync is a full engine on a server you manage, and Cloud Sync is a light agent with the rules held in the cloud.
- A delta sync copies changes only, every 30 minutes by default for Connect Sync, and a full sync re-checks everything.
- Scope by OU or group decides which objects are copied, and moving an object out of scope deletes its cloud account.
- The Connect Sync server is Tier 0 and deserves domain controller protection.
- A staging mode server previews changes and stands by for failure.

### Key terms

- **Entra Connect Sync**: the full sync engine that runs on a server you manage.
- **Entra Cloud Sync**: the agent-based sync, configured from the cloud.
- **Provisioning agent**: the small on-premises service that Cloud Sync uses.
- **Delta sync**: a sync that processes only changes since the last run.
- **Full sync**: a sync that re-evaluates every object in scope.
- **Staging mode**: a Connect Sync server that imports and calculates but does not export.

## Lesson 3: Password hash sync, pass-through authentication and federation

Copying the account to the cloud does not decide where the password is checked. When Chris types a password into a Microsoft 365 sign-in page, something has to say yes or no, and there are three possible answers to where that happens. Each is a trade-off between simplicity, control and what breaks when something fails. This lesson explains how each works, step by step, so that you can recommend one and explain why. Contoso is still the example.

### Method one: password hash synchronization

A **password hash** is a one-way scramble of a password: you can compute it from the password, but you cannot recover the password from it. With **password hash synchronization (PHS)**, the sync tool reads a hash of each user's password from Active Directory, scrambles it a further time with extra random data, and uploads the result to Entra ID. When Chris signs in, Entra ID hashes what he typed in the same way and compares. The cloud makes the decision itself.

Two facts answer the usual worry. The cloud never holds the plain-text password. And it does not even hold the original on-premises hash, only a further salted hash of it, so a leak of the cloud copy cannot be turned into a working on-premises password. A password change on-premises syncs within minutes.

PHS is the simplest method. It needs no extra servers at sign-in time, and sign-in keeps working even if the office network or the domain controllers are down, because the cloud has what it needs. Microsoft's guidance is to turn it on whichever method you choose, both as a fallback and because some features, such as the leaked-credentials report in Microsoft Entra ID Protection, need it. Its limit is that the cloud decides, so an on-premises state such as an account's allowed logon hours is not applied the instant it changes.

### Method two: pass-through authentication

With **pass-through authentication (PTA)**, the cloud holds no password hash at all. When Chris signs in, Entra ID puts the request, with the password in encrypted form, in a queue. **Authentication agents** installed on-premises collect it, check the password against Active Directory, and return yes or no. The password is only ever verified by your own domain controllers.

This suits organisations that need on-premises rules to apply immediately, such as logon hours or a disabled account, or that must keep password material inside their own network. The agents make only outbound connections, so you do not open inbound firewall ports. The cost is dependency: if no agent can reach Active Directory, nobody can sign in with a password. Microsoft recommends three agents on different servers, so that one can be down for maintenance while another fails and sign-in still works.

### Method three: federation

With **federation**, the cloud does not check the password at all. It redirects the user's browser to a federation server on your side, usually running **Active Directory Federation Services (AD FS)**. That server signs the user in, in whatever way you configure, and sends back a signed token that says who the user is. The cloud trusts the token.

Federation can do things the other two cannot, such as sign-in with smart cards or third-party multi-factor authentication products. But it is the most work to run. You operate several servers, renew their certificates, patch them, and expose a public endpoint to the internet. Every cloud sign-in depends on those servers, so if AD FS is down, nobody signs in.

### Comparing the three

| Method | Who checks the password | If the office is offline | What you run |
| --- | --- | --- | --- |
| Password hash sync | Entra ID | Sign-in still works | The sync tool |
| Pass-through authentication | Your domain controllers, via agents | Sign-in fails | Sync tool and agents |
| Federation | Your federation server | Sign-in fails | Sync tool, AD FS servers, certificates |

Many organisations turn on PHS as a **backup** alongside PTA or federation. It adds nothing to normal sign-in, but if the agents or AD FS fail, an administrator can switch the domain over to PHS and users can sign in again.

Whichever method you pick, the cloud still applies **Conditional Access** and multi-factor authentication (module 13) to a sign-in. The exception to plan for is federation, where the federation server may perform the multi-factor step. The tool matters too: Connect Sync lets you choose any of the three in its installer, while Cloud Sync handles password hash sync only. Pass-through authentication and AD FS are set up separately from Cloud Sync, and they keep working if you move the sync itself to Cloud Sync.

### Choosing, with a failure in mind

A useful way to choose is to ask what happens on the worst day. Suppose the office loses power on a Monday while half the staff work from home. With PHS those staff keep signing in, because Entra ID needs nothing from the office. With PTA they are locked out until a domain controller and an agent are back, because the password check has nowhere to go. With federation they are locked out until the AD FS servers are reachable from the internet, which depends on the office network as well. Run the same thought experiment for a compromised domain controller, an expired AD FS certificate and a planned maintenance window, and the cost of the more complex methods becomes visible. Pick the extra complexity only when a real requirement demands it, and write that requirement down, so the next administrator understands why the company runs servers it could have avoided.

### In practice

- A small company with no special needs turns on PHS. Sign-in is quick, no extra servers run, and a failure of the office network does not stop remote work.
- A bank's policy requires that passwords never leave the building. It chooses PTA with three agents on separate servers.
- A university whose students sign in with smart cards keeps AD FS, and enables PHS as a fallback.
- See which method each domain uses with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "Domain.Read.All"
Get-MgDomain | Select-Object Id, AuthenticationType, IsDefault
```

- `AuthenticationType` is `Managed` for PHS or PTA and `Federated` when the domain is federated. To tell PHS from PTA, look at the Entra Connect settings in the Entra admin center.
- In the project, this lesson helps you reason about a sync that has not delivered a change: password methods do not affect whether a department change appears, but they do affect whether a user can sign in at all, so keep the two questions separate.

### Common mistakes

- Choosing federation because it sounds the most enterprise, then having to run and patch AD FS for years.
- Running a single PTA agent, so one server reboot blocks all sign-ins.
- Believing PHS exposes users' passwords. It stores a salted hash of a hash, not the password.

### Key ideas

- Syncing the account and checking the password are separate decisions.
- PHS lets the cloud validate a salted hash of a hash, is the simplest, and survives an on-premises outage.
- PTA asks your own domain controllers through outbound-only agents, so you need several agents.
- Federation hands sign-in to your own servers, which adds capability and also cost and risk.
- PHS as a backup lets you recover quickly if PTA or federation fails.
- Conditional Access and multi-factor authentication still apply in the cloud.

### Key terms

- **Password hash synchronization**: the cloud validates passwords from a synced hash of the hash.
- **Pass-through authentication**: the cloud asks an on-premises agent to validate the password.
- **Federation**: sign-in is handled by another identity provider, such as AD FS.
- **AD FS**: Active Directory Federation Services, the Windows Server role for federation.
- **Managed domain**: a domain whose passwords are validated by Entra ID or by PTA, not by federation.

## Lesson 4: Seamless sign-in

Chris arrives at the office, opens his laptop and a browser, and goes to Outlook on the web. If he is asked for his password again, it feels like a step backwards, because he already signed in to Windows. Hybrid setups have several features that make sign-in feel like one login. This lesson explains each one, what it needs, and where it stops working, because the "it works at the office but not at home" tickets come from the limits.

### Seamless single sign-on

**Seamless single sign-on (Seamless SSO)** signs users in automatically when they use a domain-joined computer on the corporate network. It works with password hash sync and pass-through authentication, not with federation, which has its own sign-in experience.

It is built on **Kerberos**, the ticket-based protocol Active Directory uses to prove identity. When Seamless SSO is turned on, the setup creates a computer account called `AZUREADSSOACC` in Active Directory. When Chris browses to a Microsoft sign-in page, the page asks the browser for a Kerberos ticket for that account. Chris's computer already holds a ticket-granting ticket from signing in to Windows, so it gets the ticket and sends it. Entra ID can decrypt the ticket with a key it shares with the account, so it knows who Chris is without asking for a password. Microsoft advises rolling that key over at least every 30 days, with the `Update-AzureADSSOForest` cmdlet run once per forest, and protecting the account strongly: only Domain Admins should manage it, and Kerberos delegation on it must be off. The browser must also be told to send the ticket. An administrator adds the address `https://autologon.microsoftazuread-sso.com` to the browsers' intranet zone, usually with Group Policy, because browsers do not send Kerberos tickets to an internet address by default.

Seamless SSO is a convenience only where the computer can reach a domain controller, which means the office network or a VPN. A user at home without a VPN, on a personal device, or in a browser that does not support it simply sees a normal sign-in prompt. The multi-factor authentication your policies require still applies.

### One sign-in, step by step

Follow Chris through a morning at the office to see what each part does. He powers on his laptop and signs in to Windows with his password, and a domain controller gives the laptop a Kerberos ticket-granting ticket. He opens Outlook on the web, and the page sends him to the Microsoft sign-in service, which asks his browser to prove who he is. The browser requests a Kerberos ticket for `AZUREADSSOACC`, which the laptop can get because it holds the ticket-granting ticket. Entra ID decrypts that ticket, recognises Chris, and signs him in with no prompt. Now take the same laptop home. The laptop cannot reach a domain controller, so it cannot get a ticket for `AZUREADSSOACC`, and the sign-in page asks for a password. Nothing is broken; the feature needs the corporate network. This is the first question to ask when a user says "it only asks me for a password at home".

### Devices have identities too

Sign-in is not only about people. A laptop can also be registered in Entra ID, which lets Conditional Access ask questions about the device. There are two ways. **Microsoft Entra hybrid join** registers a Windows computer that is already joined to Active Directory in Entra ID as well, so it has both identities and a person signed in to it gets single sign-on to cloud apps. **Microsoft Entra join** is for computers that belong only to the cloud, for example laptops set up through Intune with no domain at all. It suits a cloud-first company.

A signed-in device holds a **Primary Refresh Token (PRT)**, a long-lived token tied to the device and the user. When an app needs a token, Windows uses the PRT to get one without asking for the password again. That is how single sign-on works from a joined device even away from the office network. Hybrid join and Entra join are also what let Conditional Access (module 13) require a joined or compliant device.

### Resetting passwords from the cloud

Hybrid users still need passwords reset. **Self-service password reset (SSPR)** lets users do it themselves after proving their identity. In a hybrid setup the new password must reach Active Directory, because that is still where the account is authoritative. **Password writeback** does this: the reset happens in the cloud, and the new password is written back to Active Directory. It needs the right licence, the writeback option turned on in the sync tool, and permission for the sync account to reset passwords in Active Directory. The on-premises password policy still applies, so a cloud reset that does not meet it is refused. Without writeback, a synced user cannot reset their own password in the cloud at all, because the cloud has no way to change the account that is authoritative. Tell users about the policy rules before you turn the feature on, so a refused reset is not mistaken for a fault.

### In practice

- Check a Windows device's join and sign-on state from the device itself:

```cmd
dsregcmd /status
```

- The output is long. In the device state section, `AzureAdJoined : YES` with `DomainJoined : YES` means the device is hybrid joined. In the SSO state section, `AzureAdPrt : YES` means the signed-in user holds a PRT. `NO` there is where to start when single sign-on fails.
- Check that the Seamless SSO computer account exists on a domain controller:

```powershell
Get-ADComputer -Identity AZUREADSSOACC
```

- Rolling over its key is done with `Update-AzureADSSOForest` on the server that runs Entra Connect, with domain administrator and Hybrid Identity Administrator credentials. Run it only once per forest, because running it again straight away stops the feature until users' Kerberos tickets are reissued. Follow the current Microsoft Learn steps and do it in a maintenance window.
- When a user says "I keep being asked for my password", ask where they are, what device they use, and whether it is joined, before looking at any setting.

### Common mistakes

- Expecting Seamless SSO to work from a home network, a browser without Kerberos support or a non-domain device.
- Deleting or moving `AZUREADSSOACC`, then seeing every user prompted for a password.
- Mixing up hybrid join and Entra join when a device appears twice in the cloud.
- Turning on password writeback without telling users, then discovering that on-premises password policy rejects some cloud resets.

### Key ideas

- Seamless SSO uses a Kerberos ticket for the `AZUREADSSOACC` account to sign in domain-joined devices on the corporate network.
- Hybrid join gives a device an identity in both directories, and Entra join gives a cloud-only device one in Entra ID.
- A PRT lets a joined device get tokens for apps without a new password prompt.
- Joined devices are what let Conditional Access require a trusted device.
- Password writeback carries a cloud reset back to Active Directory and is subject to the on-premises policy.

### Key terms

- **Seamless SSO**: automatic sign-in for domain-joined devices on the corporate network.
- **Kerberos**: the ticket-based protocol Active Directory uses to prove identity.
- **Hybrid join**: a device that is joined to both AD DS and Entra ID.
- **Entra join**: a device that is joined only to Entra ID.
- **Primary Refresh Token (PRT)**: the token that gives a device user single sign-on to cloud apps.
- **Password writeback**: copying a cloud password reset back to Active Directory.

## Lesson 5: Troubleshooting sync problems

On Wednesday, Grace in HR moves Chris to the Finance department in Active Directory. On Thursday Chris says he still cannot open the Finance apps in the cloud. This is the shape of most hybrid tickets: a change was made in one place and has not appeared in another. A good technician does not poke at the cloud settings. They follow the change on its journey from the source outwards and find the point where it stopped. This lesson teaches that order, the errors you will meet, and what to avoid.

### Follow the change from the source

The journey has five stops, and the first wrong one is your answer. First, is the change right in Active Directory? Second, is the object inside the sync scope? Third, did a sync cycle run since the change? Fourth, did that cycle export without errors? Fifth, did the cloud accept it, and does the thing the user needs, such as a group membership that grants app access, reflect it?

Start at the source because everything flows from there. If the department is wrong in Active Directory, it will be wrong in the cloud, and no cloud setting will fix it. Check also what the user needs in practice. Chris may need membership of a Finance group, and the group may not have changed even though his department has. Access to an app is usually granted by group, so a department update alone may not open any door.

### Scope and timing

Scope explains the disappearing and never-appearing objects. A user whose OU or group is not selected for sync never appears in the cloud, and a user moved out of scope vanishes (lesson 2). Look at the user's `DistinguishedName`, which shows the OU they sit in, and compare it with the sync filter.

Timing explains many tickets that turn out to be nothing. Connect Sync waits for its 30-minute cycle, so an attribute changed ten minutes ago may simply not have been picked up. Before you investigate anything deeper, check when the last cycle ran, and start a delta sync. If the change then appears, the cause was timing, and the note you write should say so.

### Health and error messages

If the last sync was hours ago, sync itself is unhealthy. **Microsoft Entra Connect Health** in the Entra admin center reports sync errors, stale syncs and agent problems, and can email alerts. On the Connect server, the **Synchronization Service Manager** shows each run on the Operations tab, with the result for each connector, and **Event Viewer** holds the details. Cloud Sync has its own provisioning logs in the Entra admin center.

Three kinds of export errors are common. A **duplicate attribute** means two objects have the same value in an attribute that must be unique, such as a UPN or an email address. **Invalid characters or format** means an attribute contains something the cloud does not allow, such as a space in a UPN. And a value can be **too long**. Entra ID has a feature called duplicate attribute resiliency for the two attributes that must be unique across the tenant, the UPN and the SMTP proxy addresses. When two objects conflict, Entra ID quarantines the conflicting value and carries on instead of failing the object or the batch. If the quarantined value is the UPN, the user is given a temporary one ending in `.onmicrosoft.com`, which is why a synced user can suddenly show an unexpected sign-in name. The conflict is reported once, in the tenant's synchronization error report, and the value is released automatically when the conflict is fixed. One bad record does not stop the company's sync, but you still have to find and fix it.

### Matching and when never to delete

When an object is first synced, the tool must decide whether a cloud account already exists for it. **Soft match** links them by the primary SMTP address or UPN. **Hard match** sets the cloud account's `ImmutableId` to the on-premises source anchor, which forces the link. A wrong or missing match is the reason a person ends up with two accounts, or why a sync error names an object that "already exists". Microsoft Entra ID protects privileged accounts here: it does not soft match an on-premises user to a cloud user who holds an admin role, and from July 2026 it can also block a hard match to a cloud account that has or is eligible for a privileged role. If a match for an admin is refused, that is the protection working, not a fault in the sync.

The other lesson is what never to do. Never delete and recreate a synced account to make a problem go away. A new on-premises object has a new anchor, so the cloud treats it as a new person, creates a new account, and the old account with the user's mailbox, files and app access is removed. A technician who "tries deleting the user to resync them" has often done the most damage in the whole ticket. Find the real cause instead.

### Closing the ticket properly

After the fix, tell the user what you changed and how long to wait. Then confirm it from the user's side, by checking that they can sign in and open the app, not only that an attribute updated. Write a short note on the cause, so the next technician does not repeat the investigation. A good note states what was wrong, where it stopped, what you did and when it took effect, in a few plain lines. If the cause was something that could happen again, such as a move into an unsynced OU, say so, and suggest a fix to the process, for example asking HR to tell IT before moving people between departments. A ticket closed with only "fixed" teaches nobody anything, and the same ticket comes back next month.

### In practice

- The ticket is Chris, moved to Finance, who cannot reach the Finance apps. A sensible order of checks:

```powershell
# 1. On-premises: is the department and group membership right?
Get-ADUser chris -Properties Department,MemberOf,DistinguishedName |
    Select-Object Department,DistinguishedName
Get-ADPrincipalGroupMembership chris | Select-Object Name

# 2. On the sync server: when did sync last run, is it enabled?
Get-ADSyncScheduler

# 3. Force a delta sync
Start-ADSyncSyncCycle -PolicyType Delta
```

```powershell
# 4. In the cloud: has the user's data updated, and when was the last sync?
Get-MgUser -UserId chris@contoso.com -Property Department,OnPremisesLastSyncDateTime |
    Select-Object Department,OnPremisesLastSyncDateTime
```

- Step 1 reads the source and shows the department, the OU in the `DistinguishedName`, and the groups. Step 2 shows whether sync is enabled and when it is next due. Step 3 starts a cycle. Step 4 shows the cloud copy and the time of its last update. Compare the two sides to find where the change stopped.
- If the department is still old after a delta sync, open the Synchronization Service Manager and check the last export for errors, then Entra Connect Health for the same account.
- If the `DistinguishedName` shows an OU outside the sync scope, add that OU to the filter, or move the user back to a synced OU, and run a delta sync again.
- Write the resolution note: cause (for example, the user was moved to an unsynced OU, or sync was waiting for its cycle), the fix, the time it took effect, and the confirmation that Chris can now open the Finance apps.

### Common mistakes

- Fixing the symptom in the cloud for a synced user, and then having the next sync overwrite it.
- Forcing a full sync when a delta sync would do, on a large directory in business hours.
- Ignoring Entra Connect Health warnings until the sync has been stale for days.
- Deleting the user "to resync them", and losing their mailbox and data.
- Closing the ticket before checking that the user can actually sign in and open the app.

### Key ideas

- Follow the change from Active Directory, through scope, timing, export and the cloud result.
- Check scope and timing first, since they explain most tickets.
- Entra Connect Health, the Synchronization Service Manager and Event Viewer show where a sync fails.
- Duplicate, invalid and over-long attributes are the usual export errors, and one bad object does not stop the others.
- Soft and hard match link an existing cloud account to an on-premises one.
- Never delete and recreate a synced account, and confirm from the user's side before closing.

### Key terms

- **Sync scope**: the set of OUs, groups or attributes selected for sync.
- **Entra Connect Health**: the monitoring service for sync, agents and AD FS.
- **Synchronization Service Manager**: the Connect Sync console that shows each run's results.
- **Duplicate attribute resiliency**: Entra ID's handling that isolates a conflicting value instead of blocking all sync.
- **Soft match / hard match**: ways of linking an existing cloud account to an on-premises one.

## Lesson 6: Cloud Kerberos trust and moving off AD FS

Two things keep older hybrid designs heavy. The first is federation, where every cloud sign-in depends on your own AD FS servers staying up, patched and reachable. The second is passwordless sign-in with Windows Hello for Business, which in older models needed its own certificate infrastructure on top of Active Directory. Modern designs remove both burdens. This lesson explains how, and how to plan the move without breaking sign-in for the company.

### The problem with passwordless in a hybrid world

**Windows Hello for Business** lets a person sign in to Windows with a PIN or a face or fingerprint instead of a password, and the credential is tied to the device. In a cloud-only company that is simple. In a hybrid company there is a catch: when Chris signs in with Hello, he has no password to type, but a file server in the office still wants Kerberos, which is the ticket system from lesson 4, and a Kerberos ticket normally comes from a domain controller in exchange for a password. Older deployment models solved this with extra infrastructure, namely domain controller certificates or a certificate registration authority, which meant a public key infrastructure (PKI) to build and maintain.

### How cloud Kerberos trust solves it

**Cloud Kerberos trust** is a Hello for Business deployment model that needs none of that. Entra ID acts as a Kerberos source for the on-premises domain. When a user signs in with Hello on a hybrid-joined or Entra-joined PC, Entra ID issues a partial Kerberos ticket-granting ticket. The partial ticket contains only the user's security identifier (SID) and is signed by Entra ID. The PC takes it to a real domain controller, which checks it and exchanges it for a full ticket, and from then on file shares and apps that need Kerberos work with no password typed. The first Hello sign-in on a hybrid-joined PC needs a connection to a domain controller, and members of privileged built-in groups, such as Domain Admins, cannot use cloud Kerberos trust under the default rules.

This works through an **Entra Kerberos server object** in Active Directory. It looks like a read-only domain controller object, but it holds no user passwords and is not a real domain controller. It simply holds the key Entra ID uses to sign those partial tickets. Because the setup is a few commands and a policy, not a PKI project, Microsoft calls cloud Kerberos trust the preferred Hello deployment model unless you need certificate authentication scenarios. It requires a supported Windows 10 or Windows 11 version with current updates, and enough patched, writable domain controllers in each Active Directory site to handle the sign-ins, so check the current requirements page before a rollout.

### Retiring AD FS

Lesson 3 showed that federation means every sign-in goes through servers you run. Many organisations now move off it, for two reasons. There are fewer parts to run and secure, and the largest outage risk, AD FS going down, disappears. Their usual destination is password hash sync or pass-through authentication, with the sign-in rules (multi-factor authentication, device checks) handled by Conditional Access in the cloud.

This is a project and not a switch, and the order matters. First, list every **relying party**, meaning each application that trusts AD FS for sign-in, and find out which have an Entra ID equivalent. Move those applications to Entra ID first, since they would stop working the moment AD FS is gone. Then change the domain from federated to managed. Use **staged rollout** for this step: it moves a chosen group of users, such as the IT team, to cloud authentication while everyone else stays on AD FS, so that problems appear with ten people and not a thousand. When the pilot is healthy, widen the group, and finally convert the domain.

Keep a way back at every stage. Do not switch off or delete the AD FS servers until the sign-in logs show no traffic going through them for a sustained period, because a forgotten application can come back weeks later. Plan the date, write the rollback step down, and tell the help desk when each group moves.

### Why the order is cautious

Both topics in this lesson affect sign-in for everyone, and failures are noisy. A deleted Kerberos server object or a missing relying party does not give a polite error. Staff cannot open file shares or an app on a Monday morning. Careful sequencing, a pilot and a rollback plan are what make these changes boring.

A rollback plan is not a vague intention. For staged rollout, it means knowing which group you moved, and that moving the group back restores the previous behaviour within a short time. For the Kerberos object, it means keeping a note of its key version before you change anything, and knowing who can recreate it. Schedule the work outside peak hours, tell the help desk what to expect, and agree beforehand what result counts as success, such as the pilot group opening a file share and a cloud app without a password prompt. If the result is not met, you stop and roll back, because a calm retry next week costs less than a long outage.

### In practice

- Create the Entra Kerberos server object in an elevated Windows PowerShell on the Entra Connect server, or on another server that has the dependency the module needs. You need a Domain Admins and Enterprise Admins account for Active Directory and a Hybrid Identity Administrator in Entra ID:

```powershell
Install-Module -Name AzureADHybridAuthenticationManagement -AllowClobber
$cred = Get-Credential   # a domain admin account
Set-AzureADKerberosServer -Domain "contoso.com" -UserPrincipalName "admin@contoso.com" -DomainCredential $cred
```

- `Install-Module` fetches Microsoft's module. `Get-Credential` prompts for the domain admin account. `Set-AzureADKerberosServer` creates the object in Active Directory and publishes its key to Entra ID.
- Check that it exists, and note its key version and last-updated date:

```powershell
Get-AzureADKerberosServer -Domain "contoso.com" -UserPrincipalName "admin@contoso.com" -DomainCredential $cred
```

- Rotate the object's key only with the same module, using `Set-AzureADKerberosServer` with `-RotateServerKey`, because other tools would update Active Directory but not Entra ID.
- On a pilot PC, turn on the Windows Hello for Business policies (Use Windows Hello for Business and Use cloud Kerberos trust for on-premises authentication) through Intune or Group Policy, and make sure the older "Use certificate for on-premises authentication" policy is not configured, because it takes precedence. Sign in with Hello, run `dsregcmd /status` and look at the cloud Kerberos trust prerequisite check, then open a file share without a password prompt.
- Check which domains are still federated:

```powershell
Connect-MgGraph -Scopes "Domain.Read.All"
Get-MgDomain | Select-Object Id, AuthenticationType
```

- Plan the AD FS exit in a change ticket: the list of relying parties and their new home, the pilot group for staged rollout, the date AD FS stops being needed, and the rollback step.

### Common mistakes

- Treating the Entra Kerberos server object as an ordinary domain controller and deleting it as clutter.
- Leaving it out of domain monitoring so its keys are never reviewed.
- Moving the domain to managed sign-in before finding the apps that still trust AD FS, so they stop working.
- Skipping the pilot group and discovering the problems with all users.
- Switching AD FS off the same day as the cutover, leaving no way back.

### Key ideas

- Cloud Kerberos trust lets Windows Hello for Business sign-ins reach on-premises Kerberos resources with no PKI.
- The Entra Kerberos server object is a read-only domain controller object that holds no user passwords and enables partial tickets.
- Moving off AD FS reduces servers to run and a single point of failure.
- List relying parties first, move them, then use staged rollout to convert users and the domain.
- Keep AD FS available until logs show it is unused.

### Key terms

- **Cloud Kerberos trust**: the hybrid Windows Hello for Business model where Entra ID helps issue Kerberos tickets.
- **Entra Kerberos server object**: the read-only domain controller object in AD that makes this work.
- **Relying party**: an application that trusts AD FS for sign-in.
- **Staged rollout**: moving a group of users from federated to cloud authentication before the whole domain.
- **Managed domain**: a domain that signs in through Entra ID instead of a federation server.
