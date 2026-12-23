# Module 10: Microsoft Entra ID: Users, Groups and Tenants

Every cloud job starts with people: new starters who need accounts, contractors who need limited access and leavers whose access must stop. Microsoft Entra ID is where those identities live for Azure and Microsoft 365. This module covers what a tenant is, how to create and manage users and groups, how to invite outside people, and how licenses and custom domains fit in. It builds on module 9, which explained authentication, authorization and the idea of an identity. Here you meet Microsoft's service that stores those identities.

## Lesson 1: What Microsoft Entra ID is

On a new employee's first day, three things have to be true before they can do anything useful. The company must have a record that says this person exists. The person must be able to prove they are that person. And the systems they will use, from email to the Azure portal, must be able to check both. In a small office with one server, that record could live on the server. In a company that uses cloud services from many vendors, the record has to live somewhere every service can reach. Microsoft Entra ID is that place for Azure, Microsoft 365 and thousands of other applications. By the end of this lesson you should be able to explain what Entra ID stores, what a tenant is, how Entra ID differs from the Windows Active Directory you may know, and why its roles are separate from Azure's.

### An identity service in the cloud

**Microsoft Entra ID** is Microsoft's cloud identity and access management service. It was called Azure Active Directory, often shortened to Azure AD, until Microsoft renamed it in 2023. The product is the same, but older articles, videos and screenshots still use the old name, so you will see both in the real world.

Entra ID keeps a **directory**: a database of identities and the facts about them. The main kinds of object are users (people), groups (collections of identities), devices that have been registered or joined, and applications that sign in on their own. When someone opens the Azure portal, Outlook or a third-party application that trusts Entra ID, that service does not hold the person's password. It sends them to Entra ID, which checks who they are and tells the service the result. This is why one account can open many different services, and why disabling one account in one place cuts off access everywhere.

### Tenants: one organization, one directory

A **tenant** is one dedicated instance of Entra ID that belongs to one organization. You can think of it as the company's own private directory inside Microsoft's service. Nothing in one tenant is visible to another unless the owners deliberately connect them.

Every tenant has a **tenant ID**, a long identifier called a GUID, for example `3f1c2d4e-0a7b-4c5d-9e8f-1a2b3c4d5e6f`. It also has an initial domain that ends in `.onmicrosoft.com`, such as `contoso.onmicrosoft.com`, which Microsoft creates when the tenant is born. Later you can add your own company domain, which lesson 5 covers.

Most organizations never create a tenant on purpose. A tenant appears when a company first signs up for Microsoft 365 or Azure. If that company later adds an Azure subscription, the subscription trusts the existing tenant, so one set of people and groups serves everything. Module 3 showed that each subscription belongs to exactly one tenant. This lesson adds the other half: the tenant is where the people are, and the subscription is where the resources are.

### How Entra ID differs from Windows Active Directory

If you have worked in Windows administration, the name suggests that Entra ID is Active Directory running in the cloud. It is not. Active Directory Domain Services uses domain controllers, which are servers you run, and uses protocols such as Kerberos and LDAP, with Group Policy to configure computers. Entra ID has none of those. There are no domain controllers to patch and no Group Policy. It is a web service and speaks web protocols: OpenID Connect and OAuth 2.0 for modern applications and SAML for older ones. You manage it through a portal, the command line and an API, not through Active Directory Users and Computers.

Many companies run both, with accounts copied from one to the other. Module 16 covers that hybrid arrangement. For now the point is not to expect domain-join behavior from Entra ID, because it is a different tool built for different protocols.

### Two kinds of roles that are easy to confuse

Entra ID is separate from Azure role-based access control, which module 11 covers in detail. Each has its own roles, and they control different things.

| | Entra roles | Azure roles |
| --- | --- | --- |
| Controls | The directory: users, groups, domains | Azure resources: VMs, storage, networks |
| Example | User Administrator | Contributor |
| Managed in | Entra admin center | Azure portal, at a scope |

Picture a Global Administrator, the most powerful Entra role. They can create and delete any user in the tenant, but a new Global Administrator does not automatically see the contents of any subscription. A person who is Contributor on a subscription can create virtual machines, but cannot create a user. Each side manages different things. Mixing them up is the cause of many "I am an administrator but I cannot do this" support calls.

### Tiers and where to manage it

Entra ID comes in tiers. The **Free** tier comes with every tenant and covers the basics: users, groups and sign-in. **Entra ID P1** adds features such as Conditional Access and dynamic groups. **P2** adds identity protection and privileged access features. Each paid tier is billed per user, which links back to the cost lessons in module 8. Check the current Microsoft page for exactly what each tier includes before you promise a feature to a manager.

The main console is the **Microsoft Entra admin center** at `entra.microsoft.com`. Entra ID also appears inside the Azure portal, and the same objects can be managed from the Azure CLI, Microsoft Graph PowerShell and the Microsoft Graph API.

### In practice

- A company signs up for Microsoft 365 and a tenant is created automatically. Two years later it creates an Azure subscription, which trusts the same tenant, so employees use the same sign-in for both.
- Before you create or delete anything, confirm which tenant and account the Azure CLI is signed in to:

```bash
az account show --query "{tenant:tenantId, user:user.name}" --output table
```

- This prints a short table with the tenant ID and the signed-in user. If you work for several customers, compare the tenant ID with the one you expect before you continue. Creating users in the wrong tenant is hard to notice and awkward to clean up.

### Common mistakes

- Calling Entra ID "Active Directory" and expecting domain-join and Group Policy behavior.
- Confusing Entra roles with Azure RBAC roles, then wondering why a Global Administrator cannot see a subscription's resources.
- Working in the wrong tenant.
- Using old documentation under the Azure AD name without checking it still applies.

### Key ideas

- Entra ID is Microsoft's cloud directory and sign-in service, formerly Azure Active Directory.
- A tenant is one organization's own instance of it, identified by a tenant ID and an `.onmicrosoft.com` domain.
- It is not Windows Active Directory in the cloud: no domain controllers, no Group Policy, and web protocols instead.
- Entra roles manage the directory and Azure roles manage resources. They are separate.
- The tiers are Free, P1 and P2.

### Key terms

- **Microsoft Entra ID**: Microsoft's cloud identity service, formerly Azure Active Directory.
- **Directory**: the database of users, groups, devices and applications in a tenant.
- **Tenant**: a dedicated Entra ID instance for one organization.
- **Tenant ID**: the GUID that uniquely identifies a tenant.
- **Entra role**: a permission to manage the directory, such as User Administrator.

## Lesson 2: Creating and managing users

Ana Silva joins the finance team on Monday. By Monday morning she needs to sign in, read her email and open the finance application, and on the day she leaves, all of that must stop within minutes. Creating, changing and removing user accounts is the most common identity task an administrator does, and the details decide whether a new starter is productive at nine o'clock or still waiting at lunchtime. This lesson follows Ana through her whole life in the directory, from creation to removal.

### What a user object holds

A **user** in Entra ID is a directory object with a set of properties. Two identifiers matter most. The **user principal name**, or **UPN**, is the sign-in name. It looks like an email address, for example `ana.silva@contoso.com`, but it is a separate field, and it can differ from her email address. The **object ID** is a GUID that Entra ID creates and never changes. Scripts and role assignments use the object ID, so a rename does not break them.

Other properties describe the person: display name, job title, department, manager and office. They are not decoration. Dynamic groups in lesson 3 read them to decide who belongs where, so a wrong department can silently give a person the wrong access. One property deserves special attention: **usage location**, a country. Microsoft restricts some services by country, so a license cannot be assigned until a usage location is set. Forgetting it is a common reason a direct license assignment fails.

### Cloud-only and synced users

Users come in two kinds, depending on where the account is mastered. A **cloud-only** user exists only in Entra ID, and you manage everything about it there. A **synced** user was created in an on-premises Active Directory and copied to the cloud by a sync tool, which module 16 covers. For synced users, the on-premises directory is the master. Most changes, such as renaming or changing the department, must be made on premises and flow up to the cloud, and the cloud portal refuses or reverts edits made directly. If a change in the portal "does not stick", check whether the user is synced before looking for a bug.

### Creating a user safely

When you create Ana's account, Entra ID needs a UPN, a display name and an initial password. The password is temporary, and the account is set so that she must choose her own at first sign-in. Never send an initial password through chat or ordinary email. Hand it over through a secure channel, or use a method that generates a one-time pass for first sign-in.

The domain part of the UPN must be a verified domain in the tenant. If you type `contoso.co` instead of `contoso.com`, the account either fails to create or is created with a name nobody expects, and Ana cannot sign in with what you told her.

New tenants have **security defaults** turned on. This Microsoft setting requires users to register for multifactor authentication, which asks for a second proof of identity beyond the password. Module 13 teaches it in full. For now, treat MFA as expected for every account. Do not give users any Entra role they do not need. Most staff should hold no administrative role at all, which follows the least privilege idea from module 9.

### The leaver: block first, delete later

Removing access is more delicate than granting it. When Ana leaves, the first step is to **block sign-in**. This disables the account without deleting anything, so her mailbox, files and group memberships remain for the manager to review. Block sign-in does not end sessions that are already open, so you also revoke her sign-in sessions, which forces every app to ask her to sign in again. After that, remove her licenses and group memberships, and hand over her files according to company policy.

Only after any retention period do you delete the account. A deleted user goes to a **recycle bin** and can be restored for 30 days with all properties. After that, it is permanently removed. Deleting first is a common mistake: the manager asks for Ana's files a week later, and the account is no longer a convenient source of them.

### Agreeing on a naming pattern

Before you create the hundredth account, decide how UPNs and display names are built, for example first name, a dot and surname, with a number added when two people share a name. A consistent pattern lets anyone guess a colleague's sign-in name, makes searches reliable, and makes mistakes such as a mistyped name stand out. Write the rule down, because the person who creates accounts next year will not remember why you chose it, and a mix of two patterns is much harder to search than either one on its own.

### In practice

- Create a user in the Entra admin center by choosing Users, then New user. The same job with the Azure CLI:

```bash
az ad user create --display-name "Ana Silva" \
  --user-principal-name ana.silva@contoso.com \
  --password "<temporary-password>" \
  --force-change-password-next-sign-in true
```

- This creates the account with a temporary password and requires a change at first sign-in. Replace the placeholder with a strong random value, and never write the real one in a script you keep.
- Find the user afterwards by UPN, and read back the object ID you will need for group changes:

```bash
az ad user show --id ana.silva@contoso.com --query "{name:displayName, id:id}" --output table
```

- When Ana leaves, block sign-in and revoke her sessions. With Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "User.ReadWrite.All"
Update-MgUser -UserId ana.silva@contoso.com -AccountEnabled:$false
Revoke-MgUserSignInSession -UserId ana.silva@contoso.com
```

- `AccountEnabled:$false` is the same as ticking Block sign-in in the portal. The module is the standard tool for bulk work, because the same command can run over a list of users.
- Find everyone in a department to check before a change:

```powershell
Get-MgUser -Filter "department eq 'Finance'" | Select-Object DisplayName, UserPrincipalName
```

### Common mistakes

- Typing the UPN domain wrongly, so the new user cannot sign in.
- Forgetting usage location, which makes license assignment fail.
- Deleting a leaver's account at once instead of blocking sign-in first and keeping a record of what they had.
- Blocking sign-in but leaving existing sessions open.
- Editing a synced user in the cloud and wondering why the change is refused.

### Key ideas

- A user has a UPN for signing in and an object ID that never changes.
- Properties such as department and usage location have effects: dynamic groups and licensing read them.
- Cloud-only users are managed in Entra ID. Synced users are managed on premises.
- New users get a temporary password, are forced to change it, and should be covered by MFA.
- A leaver is blocked first, sessions are revoked, and deletion comes after any retention period. Deleted users can be restored for 30 days.

### Key terms

- **UPN**: user principal name, the sign-in name in email format.
- **Object ID**: the unique identifier of a directory object.
- **Cloud-only user**: an account that exists only in Entra ID.
- **Synced user**: an account copied from on-premises Active Directory.
- **Usage location**: the country that decides which services a user may be licensed for.
- **Block sign-in**: disabling an account without deleting it.

## Lesson 3: Groups and dynamic membership

A company with 400 employees has one finance application. If the administrator grants access to each finance employee one at a time, the work is repetitive, and it never ends: people join, change teams and leave every week. Worse, nobody can answer the question "who can open this?" without checking 400 accounts. Groups solve both problems. This lesson explains what groups are, which type to pick, how membership can be automatic, and why assigning access to groups is the habit that keeps a directory manageable.

### A group is a single point of control

A **group** is a collection of users, devices or other groups that you treat as one. Instead of giving 40 people access to the finance application, you give the group `SG-Finance-Users` access once. From then on, access is managed by who is in the group. Adding Ana to the group gives her access. Removing her takes it away. To audit access, you read one list.

Entra ID has two group types, and the choice matters. A **security group** exists only to grant access to resources and apps. A **Microsoft 365 group** also provides collaboration features such as a shared mailbox, a shared calendar and a SharePoint site, and can have a Teams team. If you only want to control access, a security group is the plain choice. If a team needs a shared mailbox and files, a Microsoft 365 group provides them, and it can be used for access as well.

### Assigned and dynamic membership

Membership can be managed in three ways. With **assigned** membership, you or the group's owner add and remove people by hand. This is right for small, stable groups, such as the three people who administer a system.

With **dynamic user** membership, a rule decides who belongs, and Entra ID adds and removes people as their properties change. A rule for the finance team looks like this:

```
user.department -eq "Finance"
```

When a new starter's department is set to Finance, they join the group within a short time and receive every permission the group carries, with no extra work. When they move to Marketing, they leave. This removes a whole class of mistakes: people who keep old access after changing role. **Dynamic device** groups work the same way for devices. Dynamic membership needs an Entra ID P1 license for the users it covers, and the group evaluates in the background, so changes take a short while to appear and are not instant.

Dynamic rules are only as good as the data they read. If the department field is blank for a new user, the rule has nothing to match, and the person is silently left out. Teams that depend on dynamic groups need a process that fills in the property when the account is created.

### Owners, members and roles

A group has **members**, who receive the access the group has, and **owners**, who are allowed to manage the group's membership. Always set at least one owner who is not a single person who might leave. A group whose owner has left cannot be maintained by the people who know it best, and tends to grow stale and over-permissioned.

Groups can also carry roles. Assign a group an Azure role on a resource group, and every member has that role there, which module 11 explains. For Entra roles, such as User Administrator, the group has to be created as role-assignable, and that choice cannot be added afterwards. Role-assignable groups need an Entra ID P1 license, must have assigned membership (a dynamic rule is not allowed, because automatic membership could add an unwanted account to an administrator role), and are created by someone with at least the Privileged Role Administrator role. Do not make a group role-assignable casually, since membership then grants administrative power.

### Finding out why someone is or is not in a group

Administrators spend a surprising amount of time on one question: why does this person have, or lack, access? For an assigned group, open the group's Members page and look. For a dynamic group, open the person's account, compare the property the rule reads, such as department, against the rule text, and remember the rule is evaluated in the background, so a change made minutes ago may not have applied yet. A typo such as `Finnance` is the most common cause of a person who never joins. Also remember that a rule such as the department rule only matches people whose property is set, and guest accounts often have no department at all.

### The best practice: assign to groups, not people

Combine the ideas. Create groups for jobs, such as `SG-Finance-Users` and `SG-Finance-Admins`, name them so their purpose is obvious, and grant access to the group. Manage people through membership, preferably by dynamic rule or by a request process. When someone asks "why does Ana have access to this?", the answer is a group and a reason. When Ana leaves a team, one membership change removes everything the team's groups gave her. Granting to individuals does the opposite: access accumulates, nobody remembers why, and a leaver keeps bits of it.

### In practice

- Create a security group and add the new user to it. The first command makes the group, and the second needs the user's object ID from lesson 2:

```bash
az ad group create --display-name "Finance-Users" --mail-nickname "finance-users"
az ad group member add --group "Finance-Users" --member-id <user-object-id>
```

- Check who is in the group:

```bash
az ad group member list --group "Finance-Users" --query "[].displayName" --output table
```

- For the finance team, create a dynamic group in the Entra admin center and set the rule to `user.department -eq "Finance"`. A new Finance starter gets access on the first day, once the department is filled in on their account.
- Name groups by a pattern such as `SG-Finance-Users`, so a list of groups reads like an index.

### Common mistakes

- Granting permissions directly to users instead of groups.
- Dynamic rules that depend on a blank property, so people silently fall out of the group.
- Leaving a group with no owner, or an owner who has left.
- Putting everyone in a powerful group "just in case".
- Expecting dynamic membership to update instantly.

### Key ideas

- A group lets you grant access once and manage it by membership.
- Security groups control access. Microsoft 365 groups add a shared mailbox, calendar, files and Teams.
- Membership is assigned by hand or by a dynamic rule on properties, which needs Entra ID P1.
- Every group needs an owner, and role-assignable groups must be created that way.
- Assign access to groups, not to individual users.

### Key terms

- **Security group**: a group used to grant access to resources.
- **Microsoft 365 group**: a group that also provides a shared mailbox, calendar and Teams.
- **Dynamic membership**: membership managed by a rule on user or device properties.
- **Group owner**: a user allowed to manage a group.
- **Role-assignable group**: a group that can be given an Entra role, set when the group is created.

## Lesson 4: Guest users and external collaboration

The finance team at Contoso is working with an outside auditor, Sam, from a firm called Fabrikam, for one month. Sam needs to read a few documents and join a Teams channel. Creating a full Contoso account for Sam would mean another password for Sam to manage, a license, and a permanent record that someone must remember to delete. There is a better way: invite Sam as a guest, so Sam signs in with the account Fabrikam already gave them. This lesson explains how guests work, what they can do by default, and how to keep external access from becoming permanent.

### What a guest is and how the invitation works

A **guest user**, also called a **B2B guest** because the feature is called business-to-business collaboration, is an external person who has been invited into your tenant. The guest appears in your directory with the user type **Guest**, instead of Member, but does not get a password from you. Sam signs in using their own organization's account, or another supported identity such as a Microsoft account, or a one-time passcode sent to their email address if nothing else fits. You never hold or reset Sam's credentials, and when Fabrikam disables Sam's work account, Sam loses the ability to sign in.

The process has three steps. An administrator, or a person the settings allow, sends an invitation. Entra ID emails the invitation. The guest must accept it, called redeeming the invitation, before they can use anything. Until they accept, the guest object exists but cannot be used.

In the directory, a guest is easy to spot. Their UPN contains `#EXT#`, which marks the account as external, for example `sam_fabrikam.example#EXT#@contoso.onmicrosoft.com`.

### A guest's timeline

It helps to follow Sam through the month. On the first day an administrator invites `sam@fabrikam.example`, and Sam gets an email. Until Sam clicks the link and signs in, the guest object shows as pending. Some invitations fail at this point: the email lands in spam, Sam opens it on a device already signed in to a different account, or the address is mistyped. When that happens, send a fresh invitation to the correct address rather than creating a second guest object. After acceptance, Sam appears as an ordinary guest, you add Sam to the audit group, and Sam can open exactly what the group allows. At the end of the month you remove Sam from the group, then delete the guest, and the trail of what happened is in the audit and sign-in logs.

### What a guest can do

Being in the directory does not mean having access. By default, guests have **limited permissions** inside the directory: they cannot browse everyone's profile or list the whole tenant the way a member can. And a guest has no access to any app or resource until you grant it. You grant access exactly as you do for a member: add the guest to a group, or assign an app or an Azure role. The sensible way is to put Sam in a group that holds only the audit documents and the one Teams channel, and nowhere else.

### Controlling who may invite

The tenant's **external collaboration settings** control how open the door is. You choose who may invite guests: anyone, including guests themselves, or members and administrators, or only a few administrators. You can also allow invitations only to listed domains, or block specific domains. And you can set how much of the directory a guest may see. A tenant where every member can invite anyone, with no restrictions, ends up with guests nobody approved. A common starting choice is to let administrators, and members in a named role, send invitations.

### Guest access has to end

A guest is meant to be temporary, but nothing removes them automatically. A tenant that invites contractors and never reviews them accumulates accounts that outlive the projects, and each one is a way into your data. Have an end date for every contractor, written down when the invitation is sent. **Access reviews** are a feature of Entra ID P2 and Entra ID Governance. They ask the owner of a group to confirm on a schedule that each guest still needs access, and they can remove guests automatically if nobody answers. Without that feature, you need your own routine: list the guests regularly and remove those with no reason to stay.

Also check the settings that apply to another organization's staff. Whether your Conditional Access and MFA requirements accept the guest's home organization's multifactor sign-in, or insist on a second check in your tenant, is controlled by cross-tenant access settings. Do not assume a partner's security matches yours.

### In practice

- A contractor joins for one month. You invite them, add them only to the project group, and write the end date in the group description or your ticket. When the month ends, you remove them from the group and delete the guest account.
- Invite a guest with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "User.Invite.All"
New-MgInvitation -InvitedUserEmailAddress "sam@fabrikam.example" -InviteRedirectUrl "https://myapps.microsoft.com" -SendInvitationMessage
```

- `InvitedUserEmailAddress` is where the invitation goes. `InviteRedirectUrl` is where the guest lands after accepting. `SendInvitationMessage` makes Entra ID send the email itself.
- List all guests in the tenant so you can review them:

```powershell
Get-MgUser -Filter "userType eq 'Guest'" -ConsistencyLevel eventual | Select-Object DisplayName, Mail, CreatedDateTime
```

- The creation date shows how long each guest has been there, which is the first thing to check in a review.

### Common mistakes

- Inviting guests and then forgetting them, leaving accounts that last for years.
- Letting every member invite anyone, without any policy.
- Giving a guest access to a whole group of apps instead of just what the project needs.
- Treating a guest's organization as trusted for MFA without checking cross-tenant settings.

### Key ideas

- A guest signs in with their own organization's identity and appears in your directory as type Guest.
- The guest must accept an emailed invitation before using anything.
- A guest has limited directory permissions and no access until you grant it, usually through a group.
- External collaboration settings decide who can invite and which domains are allowed.
- Guest access must have an end, through access reviews or your own routine.

### Key terms

- **Guest user**: an external person invited into your tenant.
- **B2B collaboration**: Entra's feature for inviting external users to use your apps.
- **Invitation**: the email a guest must accept to gain access.
- **External collaboration settings**: tenant settings for who can invite guests and which domains are allowed.
- **Access review**: a periodic check that confirms people still need their access.

## Lesson 5: Licenses and custom domains

Ana's account exists, her password works, and she signs in on Monday morning to find that she has no mailbox and cannot open Teams. Nothing is broken. Creating an account gives a person an identity, not any services. Licenses switch services on. And her sign-in name ends in `contoso.onmicrosoft.com`, the default domain, instead of the `contoso.com` she expects on her business card. This lesson covers both: how licenses are bought and assigned without wasting money, and how to add your company's domain name so sign-in names and email look right.

### What a license is and how seats work

A **license** is the right for one user to use a paid Microsoft service, such as Microsoft 365 or Entra ID P1. You buy licenses as **subscriptions** with a number of **seats**, for example 100 seats of a Microsoft 365 plan. Each user you assign a license to uses one seat. If you have 100 seats and 100 users assigned, the 101st person cannot be given one until you buy more or free one up. That is why administrators watch the count of unassigned seats, and why a leaver who keeps a license is wasted money that recurs every month.

To assign a license to a user, the user must have a **usage location**, which lesson 2 introduced. Microsoft needs it to know which services may legally be offered in that country, and a direct assignment with no usage location fails with an error. Group-based licensing, covered below, falls back to the tenant's location for users who have none.

### Group-based licensing

Assigning licenses one user at a time repeats the problem lesson 3 described. **Group-based licensing** assigns a license to a group, and every member receives it. Add Ana to the group `SG-M365-Standard` and the license appears. Remove her and it is taken back, freeing the seat. Combined with a dynamic group, this means a new Finance starter can receive both access and software with no manual step. Group-based licensing needs an Entra ID P1 license, or a Microsoft 365 plan that includes it.

It also gives you something to check. The group's Licenses page shows members for whom assignment failed and why. The usual causes are a missing usage location, no free seats, and a conflict between two licenses that include the same service. When a new starter reports that they have no mailbox, this is the first place to look.

### Why license errors happen and how to read them

When a license does not apply, Entra ID does not leave you guessing. A group's Licenses page lists every member for whom the assignment failed, with a reason. Three reasons cover most cases. The first is a usage location that is not allowed, either missing or set to a country where the service is not offered, fixed by editing the user. The second is not enough seats: you either buy more or remove a license from someone who no longer needs it, and after the change you select Reprocess on the failed users or group to apply the license again. The third is a conflict, where two assigned licenses both contain the same service and cannot be held together, so you have to change which licenses the group carries. Read the message before changing anything, because each cause has a different fix.

### Custom domains

Every tenant starts with a default domain, `contoso.onmicrosoft.com`. It works, but nobody wants to give it to customers. A **custom domain** is your own domain name, such as `contoso.com`, added to the tenant so that sign-in names and email addresses use it.

Before Entra ID allows it, you must prove you own the domain, otherwise anyone could claim anyone else's name. The proof is a DNS record. You add the domain in the Entra admin center under Custom domain names, and Entra ID shows a name and a value. You create a **TXT record** with exactly that value at the company that hosts your DNS, which is a record that holds text and does not change how the domain behaves. Entra ID accepts either a TXT record or an MX record, and the initial `.onmicrosoft.com` domain can never be changed or deleted. Then you select Verify, and Entra ID looks for the record. DNS changes take time to spread, so if verification fails immediately, wait and try again before assuming a mistake.

A verified domain can be used in only one tenant, and you can mark one verified domain as the tenant's **primary** domain, the default for new users. Be careful with existing users. Changing someone's UPN to the new domain changes the name they sign in with, so tell them first, and only do it after the domain is verified.

### In practice

- A new starter has no mailbox. Open the licensed group's Licenses page and read the error beside their name. It says either that the usage location is missing or that no seats are left. Fix the cause and the license applies by itself.
- Add and verify a custom domain: in the Entra admin center choose Custom domain names, add `contoso.com`, create the TXT record at your DNS host with the name and value shown, wait a few minutes, then select Verify.
- Check the domains in the tenant:

```powershell
Connect-MgGraph -Scopes "Domain.Read.All"
Get-MgDomain | Select-Object Id, IsVerified, IsDefault
```

- Each row is one domain. `IsVerified` shows `True` once the proof has been accepted. `IsDefault` shows which domain new users get.
- Leave the verification record in DNS afterwards unless your documentation says otherwise.

### Common mistakes

- Creating users and finding they cannot use Microsoft 365 because nobody assigned a license.
- Running out of license seats and finding out when the next new starter cannot work.
- Leaving a license on a leaver's account, so you keep paying for it.
- Deleting the DNS verification record before you are sure the domain is verified.

### Key ideas

- An account is an identity. A license is what gives it services.
- Licenses are bought as seats, and an unused or leaver's license still costs money.
- Group-based licensing assigns and removes licenses by membership, and shows errors on the group.
- A user needs a usage location before any license can be assigned.
- A custom domain is proved with a DNS TXT record, and it can belong to only one tenant.

### Key terms

- **License**: the right for a user to use a paid service.
- **Seat**: one assignable unit of a license subscription.
- **Group-based licensing**: assigning a license to a group so members receive it automatically.
- **Custom domain**: your own domain name used in sign-in names and email.
- **TXT record**: a DNS record used to prove ownership of a domain.
