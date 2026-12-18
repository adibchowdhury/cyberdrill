# Module 16: Hybrid Identity and Directory Sync

Most companies did not start in the cloud. They have an on-premises Active Directory with years of users, groups and passwords, and they cannot throw it away on the day they adopt Microsoft 365 or Azure. Hybrid identity connects the two, so a person has one account that works in both places. This module covers why hybrid identity exists, how Microsoft Entra Connect and Entra Cloud Sync copy accounts to the cloud, the three ways a password can be checked, how seamless sign-in works, and how to troubleshoot a sync that has stopped working. Examples use Microsoft Entra ID, and the same ideas apply wherever a cloud directory is fed from an on-premises one.

## Lesson 1: Why hybrid identity exists

The cloud needs to know who your users are, and your users already exist in Active Directory. Hybrid identity lets one set of accounts serve both.

### Key ideas
- **Active Directory Domain Services (AD DS)** is the on-premises directory that holds users, groups and computers. **Microsoft Entra ID** is the cloud directory behind Microsoft 365 and Azure.
- Without hybrid identity a person needs two accounts with two passwords. Staff forget one, joiners are created twice, and leavers are disabled in one place and forgotten in the other.
- **Directory synchronization** copies objects and selected attributes from on-premises AD DS into Entra ID. The two directories stay separate, and a sync tool keeps them matched.
- For a synced user, the **source of authority** is on-premises. You change the name, department, manager or group membership in Active Directory and the change flows up to the cloud. Most of those attributes are read-only in the cloud for a synced account.
- Each synced object is matched by a **source anchor**, a value that never changes for the object. It is stored in the cloud as the user's `ImmutableId`. If the anchor changes, the cloud treats the account as a different object.
- Accounts that exist only in Entra ID are **cloud-only** users. A tenant can hold both kinds at once, for example synced employees and cloud-only break-glass accounts.
- Sync is mostly **one way**, from on-premises to the cloud. Some features write back, such as password writeback for self-service password reset, but they are separate settings that you turn on deliberately.
- The user's **user principal name (UPN)** is their sign-in name, such as `chris@contoso.com`. The domain part must be a domain that has been verified in the tenant. A suffix like `contoso.local` cannot be verified.

### In practice
- A company with 800 users on-premises buys Microsoft 365. Rather than typing 800 accounts into the cloud, the admin syncs them, and everyone signs in with the account they already have.
- Check whether a user in the cloud is synced or cloud-only with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "User.Read.All"
Get-MgUser -UserId chris@contoso.com `
    -Property DisplayName,Department,OnPremisesSyncEnabled,OnPremisesImmutableId,OnPremisesLastSyncDateTime |
    Select-Object DisplayName, Department, OnPremisesSyncEnabled, OnPremisesImmutableId, OnPremisesLastSyncDateTime
```

- If `OnPremisesSyncEnabled` is `True`, the account is managed from on-premises. Go to Active Directory to change it, not the Entra admin center.
- Before the first sync, check that every UPN suffix is a verified domain. The **IdFix** tool from Microsoft finds attribute problems in AD DS, such as duplicates and invalid characters, before they block objects.

### Common mistakes
- Editing a synced user's department in the cloud and wondering why the change is refused or later overwritten.
- Syncing with a non-routable UPN suffix such as `.local`, so users get a `.onmicrosoft.com` sign-in name they do not expect.
- Creating a cloud account by hand for a person who already has an on-premises account, which leads to two identities for one person.
- Forgetting that a cleanup in Active Directory, such as deleting a user, flows to the cloud on the next sync.

### Key terms
- **Hybrid identity**: one user identity that works for both on-premises and cloud resources.
- **Directory synchronization**: copying objects and attributes from one directory to another on a schedule.
- **Source of authority**: the directory where an attribute is edited, and whose value wins.
- **Source anchor (ImmutableId)**: the unchanging value that links an on-premises object to its cloud object.
- **Cloud-only user**: an account that exists only in Entra ID.

## Lesson 2: Syncing with Entra Connect and Cloud Sync

Two Microsoft tools do the copying. Both read from Active Directory and write to Entra ID, but they are built differently.

### Key ideas
- **Microsoft Entra Connect Sync** (formerly Azure AD Connect) is a full sync engine installed on a Windows Server that you manage. It supports complex setups, including multiple forests, device writeback and custom rules.
- **Microsoft Entra Cloud Sync** uses a lightweight **provisioning agent** installed on-premises. The agent talks outbound to the cloud, and the sync rules and configuration are managed in the Entra admin center. You can install several agents for resilience and connect disconnected forests.
- Microsoft recommends Cloud Sync for new deployments where it covers your needs, and keeps Connect Sync for scenarios Cloud Sync does not support yet. Check the current feature comparison on Microsoft Learn before you choose.
- Connect Sync runs a **delta sync** (only changes) on a schedule, every 30 minutes by default. It can also run a **full sync** (the whole directory) after you change sync rules. Cloud Sync runs a short cycle of about two minutes.
- You choose **what to sync**. Filtering by **organizational unit (OU)** or by group decides which objects leave Active Directory. An object outside the chosen scope never reaches the cloud.
- The Connect Sync server should be treated as a **Tier 0** asset. It holds the power to change identities in the cloud, so protect it like a domain controller.
- A **staging mode** server is a second Connect Sync server that reads and calculates but does not export. It is a warm standby and a safe place to test configuration changes.
- The sync account in Active Directory and the connector account in Entra ID are created by the installer. Do not reuse or change them by hand.

{{visual:entra-connect-sync-cycle}}

### In practice
- Manage Connect Sync from PowerShell on the sync server using the `ADSync` module:

```powershell
# Show the schedule: interval, whether sync is enabled, and the next run
Get-ADSyncScheduler

# Start a delta sync now
Start-ADSyncSyncCycle -PolicyType Delta

# Start a full sync, for example after changing rules
Start-ADSyncSyncCycle -PolicyType Initial
```

- Only one sync cycle can run at a time. If you start one while another is running, the command reports that a sync is already in progress.
- For Cloud Sync, open the Entra admin center, then Entra Connect, then Cloud Sync, and check the agent status and the configuration's provisioning logs.
- To confirm the cloud copy of a user has just updated, compare the time with `OnPremisesLastSyncDateTime` on the user (see lesson 1) or on the tenant:

```powershell
Get-MgOrganization | Select-Object DisplayName, OnPremisesSyncEnabled, OnPremisesLastSyncDateTime
```

### Common mistakes
- Moving a user to an OU that is outside the sync scope, so the cloud account is deleted on the next sync.
- Installing Connect Sync on a domain controller or a poorly protected server.
- Waiting for the 30-minute cycle during an urgent change instead of starting a delta sync.
- Running `Start-ADSyncSyncCycle` on the staging server and expecting it to export.
- Changing sync rules in the console without testing them in staging mode first.

### Key terms
- **Entra Connect Sync**: the full sync engine that runs on a server you manage.
- **Entra Cloud Sync**: the agent-based sync, configured from the cloud.
- **Provisioning agent**: the small on-premises service that Cloud Sync uses.
- **Delta sync**: a sync that processes only changes since the last run.
- **Full sync**: a sync that re-evaluates every object in scope.
- **Staging mode**: a Connect Sync server that imports and calculates but does not export.

## Lesson 3: Password hash sync, pass-through authentication and federation

Syncing the account does not decide where the password is checked. There are three sign-in methods, and each is a trade-off.

### Key ideas
- **Password hash synchronization (PHS)**: the sync tool copies a hash of the user's password hash to Entra ID, and the cloud checks the password itself. It is the simplest method, and sign-in keeps working even when the on-premises network is down. Microsoft recommends it as the default choice.
- With PHS the cloud never holds the plain-text password and never receives the original on-premises hash. It receives a further, salted hash of it. Changes sync within minutes.
- **Pass-through authentication (PTA)**: the cloud does not hold a password hash. The sign-in request goes to **authentication agents** installed on-premises, which check the password against Active Directory and return the answer. Passwords stay on-premises, so it suits organizations that must apply on-premises logon hours or account state immediately.
- PTA agents make only **outbound** connections. Install more than one for availability. If every agent is offline, nobody can sign in with a password.
- **Federation** (usually with **Active Directory Federation Services, AD FS**): the cloud redirects the user to an on-premises federation server that signs them in and issues a token. It supports complex scenarios such as smart cards or third-party MFA, but it is the most work to run: servers, certificates and a public endpoint. If AD FS is down, sign-in fails.
- Many organizations turn on **PHS as a backup** next to PTA or federation, so they can switch to it during an outage.
- On Entra Connect Sync you pick the method in the installer. Cloud Sync supports password hash sync.
- Whichever method is used, **Conditional Access and MFA** are still applied in the cloud (see Module 13). Federation is the exception to plan for, because its MFA may be done by the federation server.

### In practice
- A small company with no special requirements turns on PHS. Sign-in is cloud-fast, no extra servers run, and an outage of the office network does not stop remote work.
- A bank's policy requires that passwords never leave the building. It chooses PTA with three agents on separate servers.
- A university with smart-card sign-in keeps AD FS, and enables PHS as a fallback.
- See which method a domain uses with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "Domain.Read.All"
Get-MgDomain | Select-Object Id, AuthenticationType, IsDefault
```

- `AuthenticationType` is `Managed` for PHS or PTA and `Federated` when the domain is federated.

### Common mistakes
- Choosing federation because it sounds the most enterprise, then having to run and patch AD FS for years.
- Running a single PTA agent, so one server reboot blocks all sign-ins.
- Believing PHS exposes users' passwords. It stores a salted hash of a hash, not the password.

### Key terms
- **Password hash synchronization**: the cloud validates passwords from a synced hash of the hash.
- **Pass-through authentication**: the cloud asks an on-premises agent to validate the password.
- **Federation**: sign-in is handled by another identity provider, such as AD FS.
- **AD FS**: Active Directory Federation Services, the Windows Server role for federation.
- **Managed domain**: a domain whose passwords are validated by Entra ID or by PTA, not by federation.

## Lesson 4: Seamless sign-in

Users should not type their password again every time they open an app. Hybrid setups have a few features that make sign-in feel like one login.

### Key ideas
- **Seamless single sign-on (Seamless SSO)** signs in users automatically when they are on a domain-joined device on the corporate network. It works with PHS and PTA, not with federation.
- Seamless SSO uses **Kerberos**. The sync setup creates a computer account called `AZUREADSSOACC` in Active Directory, and the browser gets a Kerberos ticket for it to prove who the user is. Microsoft advises rolling over this account's decryption key periodically.
- **Microsoft Entra hybrid join** registers a domain-joined Windows device in Entra ID as well as in AD. The device has both identities, and the user gets single sign-on to cloud apps from it.
- **Microsoft Entra join** is for devices that belong only to the cloud, for example laptops set up with Intune and no domain. It suits a cloud-first company.
- A signed-in device holds a **Primary Refresh Token (PRT)**, which is used to obtain tokens for apps without asking for the password again.
- Hybrid join and Entra join are also how **Conditional Access** can require a compliant or joined device (see Module 13).
- Seamless SSO helps only on trusted networks. Users on a home network or on a personal device see a normal sign-in prompt, and MFA still applies as policy requires.
- **Self-service password reset (SSPR)** with **password writeback** lets users reset their password in the cloud and writes the new password back to Active Directory. It needs the right license and the writeback permission turned on.

### In practice
- Check a Windows device's join and SSO state from the device itself:

```cmd
dsregcmd /status
```

- In the output, look at `AzureAdJoined` and `DomainJoined` (both `YES` means hybrid joined) and `AzureAdPrt` (`YES` means the device holds a PRT).
- Check that the Seamless SSO computer account exists on a domain controller:

```powershell
Get-ADComputer -Identity AZUREADSSOACC
```

- Rolling over the key is done with a Microsoft Entra Connect PowerShell command on the sync server. Follow the current Microsoft Learn steps and do it in a maintenance window.

### Common mistakes
- Expecting Seamless SSO to work from a home network, a browser without Kerberos support or a non-domain device.
- Deleting or moving `AZUREADSSOACC`, then seeing every user prompted for a password.
- Mixing up hybrid join and Entra join when a device appears twice in the cloud.
- Turning on password writeback without telling users, then discovering that on-premises password policy rejects some cloud resets.

### Key terms
- **Seamless SSO**: automatic sign-in for domain-joined devices on the corporate network.
- **Kerberos**: the ticket-based protocol Active Directory uses to prove identity.
- **Hybrid join**: a device that is joined to both AD DS and Entra ID.
- **Entra join**: a device that is joined only to Entra ID.
- **Primary Refresh Token (PRT)**: the token that gives a device user single sign-on to cloud apps.
- **Password writeback**: copying a cloud password reset back to Active Directory.

## Lesson 5: Troubleshooting sync problems

When a change does not appear in the cloud, work from the source outwards: is it right on-premises, is it in scope, did the sync run, did it export without errors, and did the cloud accept it.

### Key ideas
- **Start at the source.** If the attribute is wrong in Active Directory, the cloud will be wrong too. Fix it there.
- **Check the scope.** A user in an OU or group that is not selected for sync never appears, and a user moved out of scope disappears. Group-based filtering behaves the same way.
- **Check the timing.** Connect Sync waits for the next 30-minute cycle, and an attribute you changed a few minutes ago may simply not have been picked up yet. Start a delta sync to find out.
- **Check the health.** Microsoft Entra Connect Health, in the Entra admin center, reports sync errors, stale syncs and agent problems. If the last sync is hours old, the scheduler or the service has stopped.
- **Read the errors.** The **Synchronization Service Manager** on the Connect server (Operations tab) shows each run's result per connector, and **Event Viewer** holds the detail. Cloud Sync shows its own provisioning logs.
- Common export errors are **duplicate attribute** (two objects with the same UPN or proxy address), **invalid characters or format** in an attribute, and an **attribute value that is too long**. Entra ID's duplicate attribute resiliency quarantines the duplicate and continues syncing others rather than failing the batch.
- **Soft match and hard match** are how an existing cloud account is linked to an on-premises one. Soft match uses the primary SMTP address or UPN. Hard match sets the cloud account's `ImmutableId` to the on-premises source anchor. A bad match is why one person ends up with two accounts.
- **Never delete and recreate** a synced account to fix a problem. A new object has a new anchor, and the user loses their mailbox, files and app access in the cloud.
- Synced users keep their old **group memberships** until the group sync catches up. A user may therefore sign in fine but still miss an app, because the security group that grants access has not updated.
- After a fix, **tell the user** what you changed and how long to wait, and note the cause for the team.

### In practice
- Ticket: Chris moved to Finance yesterday and cannot reach the Finance apps. A sensible order of checks:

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

- If the department is still old after a delta sync, open the Synchronization Service Manager and check the last export for errors, then Entra Connect Health for the same account.
- If the user's DistinguishedName shows an OU outside the sync scope, add that OU to the filter, or move the user back to a synced OU, and run a delta sync again.
- Write the resolution note: cause (moved to an unsynced OU, or sync waiting for its cycle), the fix, the time it took effect, and the confirmation that Chris can now open the Finance apps.

### Common mistakes
- Fixing the symptom in the cloud for a synced user, and then having the next sync overwrite it.
- Forcing a full sync when a delta sync would do, on a large directory in business hours.
- Ignoring Entra Connect Health warnings until the sync has been stale for days.
- Deleting the user "to resync them", and losing their mailbox and data.
- Closing the ticket before checking that the user can actually sign in and open the app.

### Key terms
- **Sync scope**: the set of OUs, groups or attributes selected for sync.
- **Entra Connect Health**: the monitoring service for sync, agents and AD FS.
- **Synchronization Service Manager**: the Connect Sync console that shows each run's results.
- **Duplicate attribute resiliency**: Entra ID's handling that isolates a conflicting value instead of blocking all sync.
- **Soft match / hard match**: ways of linking an existing cloud account to an on-premises one.

## Lesson 6: Cloud Kerberos trust and moving off AD FS

Two things keep old hybrid designs heavy: federation servers that must stay up for every sign-in, and passwordless sign-in that needed its own certificate infrastructure. Modern designs remove both.

### Key ideas
- **Cloud Kerberos trust** is a way to deploy Windows Hello for Business in a hybrid environment. Entra ID acts as a Kerberos source for the on-premises domain, so a user who signs in to a hybrid-joined or Entra-joined PC with Hello can still reach file shares and apps that need Kerberos.
- It needs no public key infrastructure of its own. The older key trust and certificate trust models need domain controller certificates or a certificate registration setup. Cloud Kerberos trust does not.
- It works through an **Entra Kerberos server object** in Active Directory. This is a read-only domain controller object that holds no user passwords. It lets Entra ID issue a partial Kerberos ticket-granting ticket that a real domain controller can exchange for a full one.
- It requires a supported Windows 10 or Windows 11 version with current updates, and domain controllers running a supported Windows Server version with recent updates. Check the current requirements page before a rollout.
- **AD FS** (federation) sends every cloud sign-in to your own servers. If they are down or unpatched, nobody signs in. Many organisations now move to password hash sync or pass-through authentication (Lesson 3), because they have fewer parts to run and patch.
- Moving off AD FS is a project, not a switch. List every **relying party** (each app that trusts AD FS), check which have an Entra equivalent, and move them first. Then change the domain from federated to managed, using **staged rollout** to test with a pilot group before the whole company.
- Keep a way back. Do not decommission AD FS until the sign-in logs show no traffic from it.

### In practice
- Create the Entra Kerberos server object on a domain-joined management server (Windows PowerShell, with an account that can sign in to Entra ID and create objects in the domain):

```powershell
Install-Module -Name AzureADHybridAuthenticationManagement -Scope CurrentUser
$cred = Get-Credential   # a domain admin account
Set-AzureADKerberosServer -Domain "contoso.com" -UserPrincipalName "admin@contoso.com" -DomainCredential $cred
```

- Check that it exists, and note its key version and last-updated date:

```powershell
Get-AzureADKerberosServer -Domain "contoso.com" -UserPrincipalName "admin@contoso.com" -DomainCredential $cred
```

- On a pilot PC, turn on the Windows Hello for Business cloud Kerberos trust policy through Intune or Group Policy, sign in with Hello, and run `klist cloud_debug` to see whether the PC holds a cloud TGT.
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

### Key terms
- **Cloud Kerberos trust**: the hybrid Windows Hello for Business model where Entra ID helps issue Kerberos tickets.
- **Entra Kerberos server object**: the read-only domain controller object in AD that makes this work.
- **Relying party**: an application that trusts AD FS for sign-in.
- **Staged rollout**: moving a group of users from federated to cloud authentication before the whole domain.
- **Managed domain**: a domain that signs in through Entra ID instead of a federation server.
