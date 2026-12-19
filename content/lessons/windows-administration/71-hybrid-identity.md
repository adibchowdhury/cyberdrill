# Module 71: Hybrid Identity

Most organisations that move to Microsoft 365 already have an on-premises Active Directory full of users, groups and passwords. Creating a second set of accounts in the cloud would mean two usernames, two passwords and twice the admin work. **Hybrid identity** connects the two, so each person has one identity that works on the office network and in the cloud. In this module you will compare the identity models, install Microsoft Entra Connect Sync, see how Cloud Sync differs, choose how passwords are checked, and fix the sync errors that every real deployment meets.

## Lesson 1: Hybrid identity models

There are three ways to arrange identity between on-premises Active Directory and Microsoft Entra ID. Which one fits depends on where your accounts already live.

### Key ideas
- **Cloud-only identity.** Accounts are created in Entra ID and nothing exists on-premises. This suits new organisations with no domain controllers.
- **Synchronized identity.** Accounts are created in on-premises Active Directory and a sync tool **copies** them to Entra ID. The on-premises directory is the **source of authority**: you change users there, and the changes flow to the cloud. Passwords are checked in one of the ways described in lesson 4.
- **Federated identity.** The cloud sends the sign-in to an on-premises federation server (such as **AD FS**), which checks the user and returns a token. It is the most complex and has the most to maintain. Many organisations are moving off it.
- The identity is matched using a **sourceAnchor** (also called the immutable ID), which is the attribute that links the on-premises user to its cloud copy. Once chosen, it should never change.
- A UPN suffix such as `.local` cannot be verified as an internet domain. Add and verify a routable UPN suffix (for example `example.com`) in the on-premises forest before syncing.
- The synchronized users and groups in Entra ID should be managed **on-premises**. Editing a synced object in the cloud is blocked for most attributes, because the next sync would overwrite it.
- Choose the simplest model that meets the need. For most organisations that is synchronized identity.

### In practice
- Check which UPN suffixes the forest has, and which users use each:

```powershell
Get-ADForest | Select-Object -ExpandProperty UPNSuffixes
Get-ADUser -Filter * | Group-Object { $_.UserPrincipalName.Split('@')[1] } |
    Select-Object Name, Count
```

- Check that the domain you want is verified in the Entra admin center (**Settings**, **Domain names**).
- Decide on paper: which accounts will sync, which model, which sign-in method, who owns the server.

### Common mistakes
- Syncing with a non-routable UPN suffix, so users sign in as `jlee@tenant.onmicrosoft.com` instead of their real address.
- Editing synced users in the cloud and being surprised when changes revert.
- Choosing federation because it sounds more "enterprise", then running AD FS servers for years.
- Syncing every account, including service accounts and old test users, without cleaning up first.

### Key terms
**Synchronized identity**, **federation**, **AD FS**, **source of authority**, **sourceAnchor**, **UPN suffix**.

## Lesson 2: Entra Connect Sync

**Microsoft Entra Connect Sync** is software you install on a Windows Server in your own network. On a schedule, it reads the on-premises directory and writes users, groups and devices to Entra ID.

{{visual:entra-connect-sync-cycle}}

### Key ideas
- Install it on a **domain-joined member server** (for example `HQ-SYNC01`), not on a domain controller where possible. Check Microsoft's current requirements for the supported Windows Server version, a SQL Server database (a bundled LocalDB is used for smaller deployments) and the .NET version.
- Setup needs two accounts: an **on-premises account** that can read the directory (the installer can create it) and a **cloud account** with the Hybrid Identity Administrator role (or Global Administrator for older versions) to write to Entra ID.
- **Express settings** suit one forest with default options. **Custom** settings let you choose sign-in method, filtering and optional features.
- **Filtering** decides what is synced. The common choice is **OU filtering**: only chosen organizational units (for example `OU=Staff`) are included. Domain controllers, service accounts and privileged accounts usually do not need to be in the cloud.
- A **sync cycle** runs about every 30 minutes by default. The first run is a **full** import; later runs are **delta** syncs of changes only.
- The server holds sensitive credentials and a copy of identity data. Protect it like a domain controller: restrict who can log on, patch it, and monitor it.
- A **staging mode** server receives the same data but exports nothing, so it can take over if the active one fails.

### In practice
- Run the installer, choose **Customize**, sign in to the cloud, add the forest, and on the **Domain and OU filtering** page tick only `OU=Staff`.
- Use the built-in module after install:

```powershell
Import-Module ADSync
Get-ADSyncScheduler
Start-ADSyncSyncCycle -PolicyType Delta
```

- Confirm a test user appears in the Entra admin center with **On-premises sync enabled: Yes**.

### Common mistakes
- Installing Connect on a domain controller or on a server also used for other roles.
- Syncing the whole domain, including privileged and service accounts.
- Forcing a full sync during working hours on a large directory instead of a delta.
- Never planning a backup or a staging server.

### Key terms
**Entra Connect Sync**, **OU filtering**, **sync cycle**, **delta sync**, **staging mode**.

## Lesson 3: Cloud Sync

**Microsoft Entra Cloud Sync** does the same job with a lighter design. The heavy work happens in the cloud, and a small **provisioning agent** on-premises does only the reading.

### Key ideas
- The **provisioning agent** installs on a domain-joined server. It makes outbound HTTPS connections to Microsoft, so no inbound ports need opening. Install **two or more** agents for resilience.
- Configuration lives in the Entra admin center, not in a local wizard, so you can change scope without logging on to the server.
- Cloud Sync supports **multiple disconnected forests** that sync into one tenant, which is difficult with Entra Connect Sync.
- It has fewer features. Compare against Microsoft's current feature table before choosing, because some options (such as certain device sync, pass-through authentication and large-scale custom rules) are limited or missing.
- Entra Connect Sync still suits complex needs. Cloud Sync suits simple scopes, acquisitions and small teams.
- Do not run Cloud Sync and Connect Sync for the **same objects** at the same time.

### In practice
- Open **Entra Connect**, then **Cloud sync**, then **New configuration**, download the agent and install it on the server.
- Check the agent's service on the server:

```powershell
Get-Service -Name AzureADConnectAgent*, AzureADConnectAgentUpdater*
```

- Pick the scope (for example `OU=Staff,DC=example,DC=com`), run **Provision on demand** for one test user, and view the result before turning the configuration on.

### Common mistakes
- Installing only one agent, so a single reboot stops sync.
- Assuming Cloud Sync has every feature of Connect Sync.
- Syncing the same accounts from both tools.
- Skipping the on-demand test for a single user.

### Key terms
**Cloud Sync**, **provisioning agent**, **multi-forest**, **on-demand provisioning**.

## Lesson 4: Password hash sync vs pass-through authentication

When a synced user signs in to the cloud, **something has to check the password**. Entra ID supports three ways, and the choice affects security and resilience.

### Key ideas
- **Password hash synchronization (PHS).** Entra Connect sends a **hash of the password hash** (not the password itself) to Entra ID. Cloud sign-in is checked in the cloud, so sign-in still works if the office is offline. It also enables **leaked-credential detection**. It is Microsoft's recommended default.
- **Pass-through authentication (PTA).** The cloud passes each sign-in to **authentication agents** on-premises, which check the password against Active Directory. The password hash never leaves the building, but sign-in depends on those agents being reachable. Install several.
- **Federation (AD FS).** A federation server checks the user. This has the most servers to run and fail.
- **Seamless single sign-on** (Seamless SSO) lets users on domain-joined devices on the corporate network reach cloud apps without typing the password again. It can be combined with PHS or PTA.
- You can enable **PHS as a backup** when using PTA or federation, so sign-in can be switched over in an outage.
- Modern devices can also sign in with **Windows Hello for Business** or **hybrid Microsoft Entra join**, which give single sign-on without passwords. Check current Microsoft guidance for the recommended way to do SSO.

### In practice
- Check which settings are in use on the sync server:

```powershell
Import-Module ADSync
Get-ADSyncAADCompanyFeature
Get-ADSyncAADPasswordSyncConfiguration -SourceConnector "example.com"
```

- In the Connect wizard's **User sign-in** page, choose **Password Hash Synchronization** and tick **Enable single sign-on**.
- Test: change a test user's password on-premises, wait for a sync, then sign in to the Microsoft 365 portal with the new password.

### Common mistakes
- Choosing PTA with a single agent, so one outage blocks every cloud sign-in.
- Rejecting PHS because "passwords are copied to the cloud", when what is sent is a salted hash of a hash.
- Enabling Seamless SSO and not testing it on a domain-joined machine.
- Forgetting that cloud accounts without MFA remain exposed whichever method you pick.

### Key terms
**Password hash synchronization**, **pass-through authentication**, **Seamless SSO**, **authentication agent**, **federation**.

## Lesson 5: Troubleshoot sync errors

Sync is rarely perfect on day one. Some objects fail to sync because of duplicate values, invalid characters or conflicts. You must find them and fix them at the source.

### Key ideas
- The most common errors are **duplicate attribute** errors (`ProxyAddresses` or `UserPrincipalName` already used by another object) and **invalid attribute** errors (for example illegal characters or an empty `mailNickname`).
- Error details appear in the **Entra Connect Health** sync errors view, in the admin center under the **Entra Connect** page, in the **Synchronization Service Manager** on the sync server, and in the **Application** event log (source `Directory Synchronization`).
- **Fix at the source.** For synced objects, correct the attribute in Active Directory and let the next sync carry it across. Changing it in the cloud will not stick.
- A **soft match** links an existing cloud user to an on-premises user by matching **email or UPN**. A **hard match** sets the **ImmutableId** on the cloud object to match the on-premises sourceAnchor.
- **Attribute-based filtering** lets you exclude objects causing problems, but excluded objects that were synced before are **deleted from the cloud** after the next sync, so be careful.
- If more than **500** objects would be deleted, the **export deletion threshold** pauses sync until you confirm. This is a safety net and not a bug.

### In practice
- Find the failing objects, then look for duplicates in Active Directory:

```powershell
Get-ADUser -Filter * -Properties ProxyAddresses |
    Where-Object { $_.ProxyAddresses -contains "smtp:jlee@example.com" } |
    Select-Object SamAccountName, ProxyAddresses
```

- Correct the duplicate value on the wrong account, then run a delta sync and wait for it to finish:

```powershell
Start-ADSyncSyncCycle -PolicyType Delta
Get-ADSyncScheduler
```

- Confirm the error has cleared in the sync errors view, and check the object now shows as synced.

### Common mistakes
- Fixing the object in the cloud and being puzzled when it breaks again.
- Running full syncs repeatedly instead of reading the actual error text.
- Excluding troublesome accounts without understanding that this deletes their cloud copy.
- Ignoring the Connect Health alerts until staff report problems.

### Key terms
**Sync error**, **duplicate attribute**, **soft match**, **hard match**, **ImmutableId**, **deletion threshold**.
