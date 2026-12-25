# Module 71: Hybrid Identity

Most organisations that move to Microsoft 365 already have an on-premises Active Directory full of users, groups and passwords. Creating a second set of accounts in the cloud would mean two usernames, two passwords and twice the admin work. **Hybrid identity** connects the two, so each person has one identity that works on the office network and in the cloud. In this module you will compare the identity models, install Microsoft Entra Connect Sync, see how Cloud Sync differs, choose how passwords are checked, and fix the sync errors that every real deployment meets.

## Lesson 1: Hybrid identity models

Picture Contoso Ltd, a company of 400 people that has run Active Directory for fifteen years. Every employee has an account in the `contoso.local` domain, and the company is about to move email to Microsoft 365. Microsoft 365 does not read your Active Directory. It uses its own directory in the cloud, called **Microsoft Entra ID** (the service formerly known as Azure Active Directory), so Contoso has to decide how its people will exist in that second directory. This lesson explains the three possible answers, what each costs to run, and the one preparation step that most often goes wrong.

### Why a second directory exists at all

Active Directory runs on domain controllers inside your network and speaks protocols such as Kerberos and LDAP. Those protocols were built for an office network. Microsoft 365, and thousands of other cloud services, are reached over the internet and use web-based sign-in. They need an identity service that is also on the internet, which is what Entra ID is. Each company that uses Microsoft 365 gets its own private instance of Entra ID, called a **tenant**.

If you do nothing else, the two directories know nothing about each other. A new hire would need an Active Directory account to log on to the office laptop and a separate Entra ID account to read email, each with its own password. When the person leaves, someone has to remember to disable both. Hybrid identity is the set of choices that removes this double work.

### The three models

**Cloud-only identity** means the accounts are created in Entra ID and nothing exists on-premises. A new company with no servers does this, and so does a department that never joined the domain. It is the simplest model, because there is only one directory to manage. It is not an option for Contoso, because Contoso's 400 accounts already exist in Active Directory and the office applications depend on them.

**Synchronized identity** keeps Active Directory as the master copy. A tool copies each account to Entra ID on a schedule, and from then on the two are linked. Administrators keep creating, changing and disabling users in Active Directory, using the tools they already know, and the changes follow into the cloud. Active Directory is called the **source of authority** for these accounts, meaning the place where the truth is kept and edited. How the password is checked when someone signs in to the cloud is a separate choice, which lesson 4 covers.

**Federated identity** goes one step further. The cloud does not store the means of checking a password at all. When a user signs in to Microsoft 365, Entra ID redirects them to a **federation server** in the company's network, usually running **Active Directory Federation Services (AD FS)**. That server checks the user against Active Directory and sends back a signed token that says "this person is who they claim to be". It allows very flexible sign-in rules, but it adds servers, certificates and a public-facing web service that must be patched and kept available. If the federation servers are down, nobody can sign in to the cloud. Many organisations that adopted it years ago are now moving to simpler methods.

The sensible rule is to choose the simplest model that meets a real need. For most companies, including Contoso, that is synchronized identity.

### How the two copies stay matched

When a tool copies a user into the cloud, it needs a way to recognise that cloud account later, so that a change to Jordan Lee in Active Directory updates the same cloud object instead of creating a second Jordan Lee. The link is a value called the **sourceAnchor**, also called the **immutable ID** in the cloud. It is a unique identifier taken from an attribute of the on-premises user. Older versions of Entra Connect used the object's `objectGUID`, a value that Active Directory generates once and never changes, even when the user is renamed or moved to another OU. Current versions (1.1.524 and later) use the `ms-DS-ConsistencyGuid` attribute for users instead: Connect copies the `objectGUID` into it the first time it sees the user, so the value is the same, but it is stored in an attribute you are allowed to edit, which helps when you move users between forests. The word immutable is the point: once an account is synchronized, its anchor must never change, because a different value would look like a different person.

You can use this knowledge when something goes wrong. If a cloud user and an on-premises user are supposed to be the same person but do not link, comparing the immutable ID in the cloud with the identifier on-premises is the first check.

### The UPN suffix problem

A user's **user principal name**, or UPN, looks like an email address: `jlee@contoso.local`. The part after the `@` is the **UPN suffix**. People sign in to Microsoft 365 with their UPN, so the suffix must be a real internet domain that the company owns and has proved it owns, which Microsoft calls a *verified domain*.

Here is the trap. Many older domains were named with suffixes like `.local` or `.corp`, which are not real internet domains and cannot be verified. If Contoso synchronizes users with `jlee@contoso.local`, Entra ID cannot use that name, and it replaces the suffix with the tenant's default `contoso.onmicrosoft.com`. People would then sign in to Microsoft 365 as `jlee@contoso.onmicrosoft.com`, which is not the address they expect and is hard to explain. The fix is done before synchronizing: add the real domain, `contoso.com`, as an alternative UPN suffix in the on-premises forest, change the users' UPNs to use it, and verify `contoso.com` in the Entra admin center.

### Who edits synchronized users

Once synchronized, an account has two copies, but only one of them is where you make changes. For accounts synchronized from Active Directory, most attributes are read-only in the cloud. If you change a department or a phone number in Entra ID, the next sync writes the on-premises value back over it, or the portal refuses the edit. The rule is simple: change synchronized users in Active Directory and wait for the sync. The reverse also holds for new accounts: a user created directly in Entra ID is a cloud-only account, and the sync will not touch it. That is useful for guests and contractors who never need an office logon, but it means those accounts must be managed, and removed, in a separate place.

### Preparing Contoso

Before installing anything, Contoso's administrator decides four things on paper. Which accounts go to the cloud: staff, but probably not domain admins, service accounts or old test users. Which model: synchronized. Which sign-in method: the next lessons help decide. And who owns the sync server, because it will hold the keys to the cloud directory and needs looking after. A clean directory is a far better starting point than a large one, so removing stale accounts first saves effort later.

### In practice

Check which UPN suffixes the forest has, and how many users use each:

```powershell
Get-ADForest | Select-Object -ExpandProperty UPNSuffixes
Get-ADUser -Filter * | Group-Object { $_.UserPrincipalName.Split('@')[1] } |
    Select-Object Name, Count
```

The first line lists alternative suffixes already added to the forest. The second groups every user by the part of their UPN after the `@`, so a count of 400 under `contoso.local` tells you those users need a new suffix before they sync.

Add a routable suffix, then move one pilot user to it:

```powershell
Get-ADForest | Set-ADForest -UPNSuffixes @{Add = "contoso.com"}
Set-ADUser -Identity jlee -UserPrincipalName "jlee@contoso.com"
```

Check that the domain is verified in the Entra admin center under **Settings**, **Domain names**. Then record the plan: which accounts will sync, which model, which sign-in method and who owns the server.

### Common mistakes

- Syncing with a non-routable UPN suffix, so users sign in as `jlee@contoso.onmicrosoft.com` instead of their real address.
- Editing synced users in the cloud and being surprised when changes revert.
- Choosing federation because it sounds more "enterprise", then running AD FS servers for years.
- Syncing every account, including service accounts and old test users, without cleaning up first.

### Key ideas

- Microsoft 365 uses Entra ID, a separate cloud directory, so an on-premises company must decide how its people exist there.
- Cloud-only, synchronized and federated are the three models, and synchronized is the right choice for most companies with an existing Active Directory.
- A sourceAnchor links each on-premises user to its cloud copy and must never change.
- The UPN suffix must be a verified internet domain, and synchronized users are edited on-premises.

### Key terms

- **Entra ID**: Microsoft's cloud directory service, which Microsoft 365 uses for sign-in.
- **Synchronized identity**: accounts created on-premises and copied to the cloud.
- **Federation**: a model where an on-premises server checks the user and returns a token.
- **AD FS**: Active Directory Federation Services, the Windows Server role that provides federation.
- **Source of authority**: the directory where an account is edited and where the truth is kept.
- **sourceAnchor**: the unchanging value that links an on-premises user to its cloud copy.
- **UPN suffix**: the part of a user principal name after the `@`.

## Lesson 2: Entra Connect Sync

Contoso has decided to synchronize. Now something has to read Active Directory, decide which objects to send, and write them to Entra ID, then keep doing it every time an account changes. That job belongs to **Microsoft Entra Connect Sync**, software you install on a Windows Server in your own network. This lesson explains how it works, how to install it safely, how to limit what it copies, and how to run and check it.

### What the sync engine does

Entra Connect Sync is built around a small database called the **metadata store**, and a cycle with three steps. First it **imports**: it reads the objects from Active Directory and from Entra ID into holding areas, called connector spaces, without changing either directory. Next it **synchronizes**: it applies rules that decide which objects match, which attributes are copied and how they are transformed, producing a merged picture of every identity. Finally it **exports**: it writes the resulting changes back out, mostly new and changed users going up to Entra ID.

Follow the diagram to see the order. Active Directory changes are read first, the rules produce the combined result, and only the export step changes anything in the cloud.

{{visual:entra-connect-sync-cycle}}

Separating the steps is useful when something goes wrong, because you can look at what the engine intends to send before it sends it.

### How often it runs

A built-in scheduler starts a sync cycle every 30 minutes by default. The very first run is a **full** import and synchronization of everything in scope, which can take a long time in a large directory. After that, each scheduled run is a **delta** sync: it processes only what has changed since the last one, so it finishes quickly. A new employee created in Active Directory therefore reaches the cloud within about half an hour, and you can run a delta sync by hand when you cannot wait. Microsoft notes that a delta sync must happen at least once within seven days, so a server that is switched off for weeks needs a full sync when it returns.

### Where to install it

Install the software on a **domain-joined member server**, for example `HQ-SYNC01`, and preferably not on a domain controller. The sync server is a sensitive machine: it holds an account that can read your directory, and credentials that can write to the cloud. Anyone who can log on to it with enough rights could reach both. Treat it like a domain controller. Restrict who can sign in, patch it, back it up and monitor it. Before installing, read Microsoft's current requirements for the supported Windows Server version, the .NET version and the database. Small deployments use a bundled SQL Server Express LocalDB, and large ones can use a full SQL Server.

### The accounts it needs

Setup asks for two sets of credentials. An **on-premises account** must be allowed to read the directory; the installer can create it for you. A **cloud account** must be allowed to write to Entra ID. In current versions the **Hybrid Identity Administrator** role is enough; older guidance used Global Administrator. Because this cloud account is used only during setup, use a dedicated account for the task, and keep strong multifactor authentication on it. The on-premises account deserves the same care. To copy password hashes it needs the right to ask domain controllers for replicated data, which makes it a valuable target, so never reuse it for anything else and never give it more rights than the installer grants.

### Express or custom setup

The wizard offers two paths. **Express settings** suit the simplest case: one forest, all users, password hash synchronization. **Custom** settings let you choose the sign-in method, filter what is synchronized, and turn on optional features. For a real company, choose Custom, because you almost certainly want to filter. Express settings select the whole domain, which means every built-in container, service account and administrator would be sent to the cloud, and removing them afterwards means deleting objects that were already synchronized. Custom also lets you pick the attribute that becomes the sourceAnchor, and decide on the sign-in method, which lesson 4 compares, before the first sync rather than after it.

### Deciding what to synchronize

By default Connect would send everything it finds. **Filtering** limits that. The most common form is **OU filtering**: you tick only the organizational units that hold real employees, such as `OU=Staff,DC=contoso,DC=com`. Domain admins, service accounts and built-in groups then stay out of the cloud, which is good for security. If an attacker takes over a cloud account, you do not want it to be a synchronized copy of a domain administrator. Filtering can also be done on attributes, but OU filtering is easier to understand and to troubleshoot.

Changing the filter later has a catch: objects that were synchronized and then fall out of scope are deleted from the cloud. Lesson 5 returns to this.

### Keeping a spare

A **staging mode** server is a second Connect server that runs the import and synchronization steps but does not export. It always holds a current picture and can be promoted to the active server in a failure or a planned move: you turn staging mode off in the wizard, and the server starts exporting and enabling password sync. Only one server should export for a forest at a time, because two active servers would write conflicting changes to the same objects. When you replace the sync server, the usual order is to install the new one in staging mode, compare what it plans to export with what the old one exports, and only then switch them over. It is also a safe place to test a configuration change before applying it to production.

### In practice

Run the installer, choose **Customize**, sign in with the cloud account, add the forest, and on the **Domain and OU filtering** page tick only `OU=Staff`. After installation, use the built-in module on the sync server:

```powershell
Import-Module ADSync
Get-ADSyncScheduler
Start-ADSyncSyncCycle -PolicyType Delta
```

`Get-ADSyncScheduler` shows whether the scheduler is enabled, the interval (`AllowedSyncCycleInterval` and `CurrentlyEffectiveSyncCycleInterval`) and whether a cycle is in progress. `Start-ADSyncSyncCycle -PolicyType Delta` starts an immediate delta sync. Use `Initial` for a full sync, and only when needed.

Confirm a test user now appears in the Entra admin center, with **On-premises sync enabled** set to **Yes**.

### Common mistakes

- Installing Connect on a domain controller or on a server also used for other roles.
- Syncing the whole domain, including privileged and service accounts.
- Forcing a full sync during working hours on a large directory instead of a delta.
- Never planning a backup or a staging server.

### Key ideas

- Connect Sync imports, synchronizes and exports, and only the export changes the cloud.
- A cycle runs every 30 minutes by default, full the first time and delta afterwards.
- Install it on a protected member server and filter by OU so privileged accounts stay out of the cloud.
- A staging mode server is a spare that does not export.

### Key terms

- **Entra Connect Sync**: the Windows Server software that copies identities from Active Directory to Entra ID.
- **OU filtering**: choosing which organizational units to synchronize.
- **Sync cycle**: one import, synchronize and export pass.
- **Delta sync**: a cycle that processes only the changes since the last one.
- **Staging mode**: a Connect server that does everything except export.

## Lesson 3: Cloud Sync

A year after Contoso's rollout, the company buys Fabrikam, which has its own separate Active Directory forest and no trust with Contoso's. Both sets of users must reach the same Microsoft 365 tenant. Connect Sync can handle this, but it means building another heavy server. **Microsoft Entra Cloud Sync** is the lighter alternative, and this lesson shows how it is built, when it fits, and where it falls short.

### A different design

Connect Sync does all the work on a server you run, including the rules engine and a database. Cloud Sync moves that work into the cloud. What stays on-premises is a small **provisioning agent**, a service that only reads Active Directory on request and passes the data to Microsoft. The rules, scope and schedule live in the cloud service, where you configure them in the Entra admin center.

The agent makes only outbound connections, over HTTPS, to Microsoft. You do not open any inbound ports on the company firewall. That is a security advantage over software that expects connections in, and it makes the agent easy to place in a restricted network.

### Why this suits an acquisition

Because the agent is lightweight, you can install one in each forest. Cloud Sync supports several forests, including disconnected ones that have no trust between them, all feeding one Entra ID tenant. With Connect Sync this is possible, but it takes more careful design. The Fabrikam users then appear in the same tenant as Contoso's, and the two forests are managed from one place in the portal. For Fabrikam, a new agent on a Fabrikam server, a new configuration in the portal, and a test user is much faster than building a second full sync server.

### How a change travels with Cloud Sync

Follow one change to see the difference. Priya is created in Active Directory at 9:00. The provisioning agent on the Contoso server polls the cloud service over its outbound connection, and the service asks it for the changes in the configured scope. The agent reads them from Active Directory and sends them up. The cloud service applies the attribute mappings, which are the rules saying that `sAMAccountName` goes to one cloud property and `mail` to another, and creates or updates the user in Entra ID. The server on your network never evaluates rules; it only reads. This is why a Cloud Sync agent needs so little: no database of its own and no rules engine to maintain.

### Resilience and administration

An agent is a single service on a single server, so a reboot would stop synchronization for that forest. Microsoft's guidance is to install **two or more agents** per forest, on different servers. They share the work, and if one stops, another carries on. Agents also update themselves from the cloud.

Since the configuration is stored in the cloud, you can change the scope, such as adding an OU, from any browser without signing in to the server. The portal also holds logs and shows the status of each configuration.

### Moving from Connect Sync to Cloud Sync

Many organisations installed Connect Sync years ago and wonder if they should move. The reason to move is less to run: one fewer server with a database, and configuration that you can see in the portal. The reason to stay is a feature you use that Cloud Sync lacks. Microsoft publishes a decision guide and a guided migration tool for eligible installations, and the process moves objects between the tools in stages so that the same account is never owned by both at once. Do the comparison first, then pilot with a small OU, and only then move the rest. Cloud Sync can also synchronize computer objects so that devices can become hybrid joined, which older comparisons listed as missing, so use the current documentation rather than a table from a few years ago.

### What you give up

Cloud Sync is a newer tool with fewer options. Microsoft publishes a comparison of the features of the two products and extends Cloud Sync over time, so check the current table instead of relying on memory. Connect Sync is still the better choice when you need custom synchronization rules, advanced filtering by attribute, or features Cloud Sync does not yet offer. Cloud Sync suits straightforward scopes, small teams, acquisitions and companies building new hybrid setups.

One rule has no exceptions: do not run both tools against the same objects. Each would try to own the same accounts, and the two would fight. If you migrate from Connect Sync, follow Microsoft's migration guide, which describes how to move the scope step by step and avoid duplicate ownership.

### In practice

Open **Entra Connect**, then **Cloud sync**, then **New configuration**, download the agent and install it on a domain-joined server. Check that the agent's services are running:

```powershell
Get-Service -Name AzureADConnectAgent*, AzureADConnectAgentUpdater*
```

You should see the agent service and its updater in the **Running** state. If they are stopped, no synchronization happens for that forest.

Choose the scope, for example `OU=Staff,DC=fabrikam,DC=com`. Before enabling the configuration, run **Provision on demand** for one test user and read the result, which shows what attributes would be written and whether anything would fail. Only then switch the configuration on.

### Common mistakes

- Installing only one agent, so a single reboot stops sync.
- Assuming Cloud Sync has every feature of Connect Sync.
- Syncing the same accounts from both tools.
- Skipping the on-demand test for a single user.

### Key ideas

- Cloud Sync keeps the rules in the cloud and uses a small outbound-only agent on-premises.
- It handles several disconnected forests easily, which makes it good for acquisitions.
- Install at least two agents, and manage scope in the Entra admin center.
- Check the current feature comparison, and never sync the same objects from both tools.

### Key terms

- **Cloud Sync**: the lightweight Entra service that synchronizes identities using an on-premises agent.
- **Provisioning agent**: the small on-premises service that reads Active Directory for Cloud Sync.
- **Multi-forest**: synchronizing several Active Directory forests into one tenant.
- **Provision on demand**: a test that synchronizes a single chosen user and shows the result.

## Lesson 4: Password hash sync vs pass-through authentication

When Jordan Lee signs in to Microsoft 365 with the password she uses at the office, something has to decide whether that password is correct. There are three places this check can happen, and the choice changes how secure the system is and what happens when part of it fails. This lesson explains the three, how single sign-on fits alongside them, and how to choose.

### Where the password check can happen

The password lives in Active Directory, on the domain controllers, which are inside the company. The cloud has to either hold something that lets it check the password itself, or ask the company to check it. The three options differ only in this. Think of a nightclub door. Either the club keeps a copy of the guest list at the entrance (the cloud holds something to check against), or the doorman phones the office to ask whether a name is on the list (the cloud asks on-premises), or the doorman sends the guest to a different building to be vouched for (federation). The first keeps working when the phone line is cut; the others do not. Every difference in the rest of this lesson follows from where the check happens.

### Password hash synchronization

A **hash** is the result of running a password through a one-way function. You can compute it from the password, but you cannot work back from the hash to the password. Active Directory stores hashes, not passwords. With **password hash synchronization (PHS)**, Connect Sync takes the hash that Active Directory holds, runs it through a further salted hash, and sends that result to Entra ID. The cloud never receives the password, nor the original Active Directory hash. When Jordan signs in, Entra ID hashes what she typed in the same way and compares.

Because the check happens in the cloud, sign-in works even if the office network, the domain controllers or the sync server are down. PHS also allows Microsoft to compare synchronized hashes with lists of credentials found in public leaks (leaked credential detection, available with Entra ID Protection licences). Microsoft's comparison guide calls it the simplest way to enable sign-in, because it needs no extra infrastructure, and its resilience follows from the check happening in the cloud. Entra ID Protection needs password hash synchronization for its leaked credentials report even when you sign in with another method.

### Pass-through authentication

With **pass-through authentication (PTA)**, no password material goes to the cloud. When Jordan signs in, Entra ID puts her request, encrypted, in a queue. **Authentication agents** installed on servers in the company pick the request up over an outbound connection, check the password against a domain controller, and report success or failure. Some organisations choose it because of a policy that says no form of password data may leave the building.

The cost is dependence. If no agent can reach a domain controller, nobody can sign in to the cloud. Microsoft therefore recommends several agents (its comparison guide suggests three) on different servers. PTA also needs those servers and the network between them to be reliable.

### Federation

The third option, **federation**, hands the whole check to an AD FS farm, as lesson 1 described. It supports unusual sign-in requirements, but it has the most servers, certificates and failure points. Choose it only for a requirement that PHS or PTA cannot meet, such as a sign-in rule that depends on information only your own servers hold. Each farm needs patching, certificate renewal and a way to be reached from the internet, and an outage there stops every cloud sign-in. Many companies that run AD FS today are migrating to PHS or PTA to remove that burden, and you should expect to be asked how to do the same.

### Choosing

| Method | Password check happens | Works if office is offline | Extra servers |
| --- | --- | --- | --- |
| Password hash sync | In the cloud | Yes | None beyond Connect |
| Pass-through authentication | On-premises, via agents | No | Agents, ideally three |
| Federation | On-premises, via AD FS | No | AD FS and proxy servers |

The table shows why PHS is the usual starting point. You can also turn on PHS in addition to PTA or federation as a standby. The hashes are then kept up to date in the cloud even while PTA is in use, and if the on-premises path fails, you can switch the tenant to PHS and users can sign in again once the switch is made. Without the standby, you would be enabling and populating hash synchronization in the middle of the outage, when the sync path itself may be affected.

### What an outage looks like with each method

Suppose the Contoso internet link fails at 8:30 on a Monday, while staff are working from home. With PHS, Jordan signs in to Microsoft 365 from her kitchen as usual, because her hash is already in the cloud; only new password changes wait for the link to return. With PTA, her sign-in request waits for an agent that cannot be reached, and she sees an error even though her password is right. With federation, Entra ID cannot reach the AD FS farm and fails in the same way. The difference is not a matter of opinion: it follows directly from where the check happens, and it is the usual reason an organisation moves to PHS after its first bad morning.

### Single sign-on

Whichever method you choose, users hate typing the same password repeatedly. **Seamless single sign-on** lets a user on a domain-joined computer inside the corporate network open cloud apps without entering the password again, because the computer's Kerberos ticket is used. It works with PHS or PTA. Microsoft's current guidance prefers devices that are **Microsoft Entra joined** or **hybrid joined**, which give single sign-on through a primary refresh token, and **Windows Hello for Business**, which replaces the password with a PIN or biometric. Seamless SSO is recommended mainly for devices that cannot be joined. Check the current guidance when planning.

Whichever method you choose, add **multifactor authentication**. Neither PHS nor PTA protects against someone who guesses or steals a valid password, and MFA is what stops that.

### In practice

Check what is configured on the sync server:

```powershell
Import-Module ADSync
Get-ADSyncAADCompanyFeature
Get-ADSyncAADPasswordSyncConfiguration -SourceConnector "contoso.local"
```

`Get-ADSyncAADCompanyFeature` shows whether password hash synchronization is enabled for the tenant. `Get-ADSyncAADPasswordSyncConfiguration` shows the password sync settings of a given Active Directory connector, which you name with `-SourceConnector`. List the connector names with `Get-ADSyncConnector`.

In the Connect wizard's **User sign-in** page, choose **Password Hash Synchronization** and tick **Enable single sign-on**. Then test: change a test user's password on-premises, wait for a sync, and sign in to the Microsoft 365 portal with the new password.

### Common mistakes

- Choosing PTA with a single agent, so one outage blocks every cloud sign-in.
- Rejecting PHS because "passwords are copied to the cloud", when what is sent is a salted hash of a hash.
- Enabling Seamless SSO and not testing it on a domain-joined machine.
- Forgetting that cloud accounts without MFA remain exposed whichever method you pick.

### Key ideas

- The three methods differ in where the password is checked: in the cloud, through on-premises agents, or by a federation server.
- PHS needs the least infrastructure and works when the office is offline, and Microsoft describes it as the simplest way to enable sign-in.
- PTA keeps hashes on-premises but depends on several reachable agents.
- Single sign-on and multifactor authentication sit alongside whichever method you pick.

### Key terms

- **Hash**: a one-way fingerprint of a password that cannot be reversed.
- **Password hash synchronization**: sending a further hash of the on-premises password hash to Entra ID.
- **Pass-through authentication**: checking each cloud sign-in against Active Directory through on-premises agents.
- **Authentication agent**: the on-premises service that answers pass-through requests.
- **Seamless SSO**: signing in to cloud apps from a domain-joined device without retyping the password.

## Lesson 5: Troubleshoot sync errors

A week after the rollout, Contoso's help desk reports that Priya, a new starter, has an Active Directory account but no email. In the cloud, nothing exists for her. This is typical: sync rarely works perfectly for every object, and the skill is in finding what failed, understanding why, and fixing it in the right place. This lesson walks through where errors show up, the usual causes, and the rules that stop a fix from making things worse.

### Where to look

Errors appear in several places, and you can use whichever is closest. The **Microsoft Entra Connect Health** sync errors view in the Entra admin center lists failing objects with their error type. On the sync server, the **Synchronization Service Manager** shows each run and its result for every connector, and you can click into an error to see the object. The Windows **Application** event log on the server records events from the source `Directory Synchronization`. Start with the admin center to learn which objects fail, then use the server tools for detail.

### The common errors

Most errors come from two causes. A **duplicate attribute** error means two objects claim a value that must be unique, such as a `UserPrincipalName` or an entry in `proxyAddresses`, the list of email addresses of a mailbox. For Priya, the address `priya@contoso.com` was already on a departed colleague's account, so Entra ID refused to give it to a second object. An **invalid attribute** error means a value is not acceptable, for example a character the cloud does not allow, or an empty `mailNickname` where one is required.

A third group is data mismatch errors, where a sync tries to link an on-premises object to a cloud object that already exists and the two do not agree. Understanding matching explains these.

### How matching works

When an on-premises user arrives in Entra ID and an account with the same identity already exists in the cloud, Entra has to decide whether they are the same person. There are two ways. A **soft match** links them when the on-premises user's primary email address or UPN matches the cloud object. It needs no editing and works well when people had cloud accounts before synchronization began. A **hard match** is explicit: you set the cloud object's **ImmutableId** to equal the on-premises sourceAnchor, and Entra links them without checking names. Use it when names differ.

Hard match is a powerful operation, so Microsoft has restricted it. According to Microsoft's documentation, from July 1, 2026 Entra ID blocks a hard match automatically when the cloud account is assigned or eligible for a privileged Entra role, or is already linked to an on-premises object. The blocked sync reports an `InvalidHardMatch` error. If you see it, do not try to force the match. Find out why that cloud account is privileged or already linked, and handle it deliberately.

### Fix it at the source

The central rule is to fix the problem in Active Directory, never in the cloud. A synchronized object's value is set by the on-premises value at every cycle, so a cloud edit is overwritten, and the error comes back. For Priya's duplicate, the correct step is to remove the address from the old account in Active Directory, then let the next delta sync carry the change across. The same rule covers an invalid value: if a display name contains a character the cloud rejects, correct it in the directory and the next cycle sends the clean value. The exception is an object that no longer belongs in the cloud at all, which you fix by taking it out of scope on purpose, and with the deletion rules below in mind.

### Filtering and deletions

Excluding a problem object is possible with filtering, but understand what it does. If an object that was synchronized falls out of scope, for example because its OU is no longer ticked, the next export **deletes its cloud copy**. That removes a mailbox, with all that implies. A safety net called the **export deletion threshold** blocks any export that would delete more than 500 objects by default, and pauses sync until an administrator confirms. If you hit this, it is a protection and not a fault: read why so many deletions are staged, and only continue if they are intended.

### A method for troubleshooting

A fixed order saves time because the sync tools show the same problem from several angles, and it is easy to wander between them. Start from the object that is failing, work out what kind of error it is, and fix the cause at the source before you touch the sync tool. When you are done, confirm the result in the place where you first saw the error, so you know that the fix worked and not merely that a command ran. These are the steps:

1. Find which object fails and the exact error text, not just "sync failed".
2. Decide whether it is a duplicate, an invalid value or a match problem.
3. Correct it in Active Directory.
4. Run a delta sync and wait for it to finish.
5. Confirm in the error view that the error cleared, and that the object now shows as synchronized.

Running full syncs repeatedly does not help, because the error will simply return unless the cause has changed. Work through the numbered steps in order and resist the shortcut of editing the cloud object, because it appears to work for a moment and then the next cycle undoes it.

### In practice

Find who holds a duplicate address in Active Directory:

```powershell
Get-ADUser -Filter * -Properties ProxyAddresses |
    Where-Object { $_.ProxyAddresses -contains "smtp:priya@contoso.com" } |
    Select-Object SamAccountName, ProxyAddresses
```

The output lists every account that carries the address. Two results mean a duplicate. Remove the value from the account that should not have it:

```powershell
Set-ADUser -Identity oldaccount -Remove @{ProxyAddresses = "smtp:priya@contoso.com"}
```

Then run a delta sync and check the scheduler:

```powershell
Start-ADSyncSyncCycle -PolicyType Delta
Get-ADSyncScheduler
```

Confirm the error has cleared in the sync errors view, and check that Priya's object now shows as synced.

### Common mistakes

- Fixing the object in the cloud and being puzzled when it breaks again.
- Running full syncs repeatedly instead of reading the actual error text.
- Excluding troublesome accounts without understanding that this deletes their cloud copy.
- Ignoring the Connect Health alerts until staff report problems.
- Forcing a hard match to a privileged cloud account instead of finding out why it is blocked.

### Key ideas

- Most sync errors are duplicate or invalid attribute values, found in Connect Health, Synchronization Service Manager and the event log.
- Soft match uses the email address or UPN, and hard match sets the ImmutableId to the sourceAnchor.
- Fix errors in Active Directory, then run a delta sync.
- Filtering out a synchronized object deletes its cloud copy, and the 500-object deletion threshold is a safety net.

### Key terms

- **Sync error**: an object that failed to import, synchronize or export.
- **Duplicate attribute**: two objects claiming a value that must be unique.
- **Soft match**: linking a cloud user to an on-premises user by email address or UPN.
- **Hard match**: linking them by setting the cloud ImmutableId to the on-premises sourceAnchor.
- **ImmutableId**: the cloud copy of the sourceAnchor.
- **Deletion threshold**: the limit on deletions in one export before sync pauses.
