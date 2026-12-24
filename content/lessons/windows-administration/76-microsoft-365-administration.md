# Module 76: Microsoft 365 Administration

Microsoft 365 is a bundle of cloud services: Exchange Online for mail, SharePoint and OneDrive for files, Teams for chat and meetings, and the Office apps, all tied together by Microsoft Entra ID for sign-in. As an administrator you do not run servers for any of this. Your job is to decide who gets what, who may change what, and to notice when something is wrong. This module covers the tenant and its licences, users and groups, admin roles, service health, and the routine tasks that fill most of a help desk or sysadmin week. Throughout, the example organisation is Contoso, a company of about 200 people that has just started using Microsoft 365.

## Lesson 1: Tenants and licensing

On your first day as the administrator at Contoso, two questions come up straight away. Where do all these accounts and settings actually live? And why can one new colleague open Teams while another gets a message saying they have no licence? Both answers sit in the tenant and its licences. By the end of this lesson you should be able to explain what a tenant is, how a custom domain attaches to it, how licences are bought and assigned, and how to read the licence numbers in the admin center.

### What a tenant is

When an organisation signs up for Microsoft cloud services, Microsoft creates a **tenant** for it. A tenant is your organisation's own, separate space in Microsoft's cloud. It holds your users, your groups, your licences and your settings, and nothing in it is visible to other organisations unless you choose to share it. Behind the tenant sits a single **Microsoft Entra ID** directory, the cloud directory of accounts that every Microsoft cloud service uses to decide who someone is. That is why one sign-in works for mail, files and Teams alike: all of them ask the same directory. The same directory also sits behind Azure and other Microsoft cloud services you might buy later.

Every tenant has a **tenant ID**, which is a long identifier you will paste into scripts and support requests, and a **default domain** ending in `.onmicrosoft.com`. When Contoso signed up, it chose `contoso`, so its default domain is `contoso.onmicrosoft.com`. Microsoft creates this domain so that the tenant works on day one, but nobody wants to give customers an address like `akhan@contoso.onmicrosoft.com`.

### Adding your own domain

To let people sign in and receive mail as `akhan@contoso.com`, you add the company's real domain to the tenant. Microsoft must be sure you own the domain, or anyone could claim `bank.com`. So the admin center gives you a value to publish in the domain's DNS, usually a TXT record. DNS is the internet's address book, and only the owner of a domain can change its records. When Microsoft finds the record, the domain is **verified** and you can use it for user names and email addresses. The `onmicrosoft.com` name does not go away, and it remains useful as a fallback. But it is not the name your users should type, and mixing the two up is a common source of confusing sign-in problems.

### Licences, SKUs and service plans

Having a tenant does not let anyone use Exchange or Teams. Each user needs a **licence**, which is the right to use a set of services. You buy licences as a **subscription**, for example 200 seats of Microsoft 365 Business Premium. A **seat** is one licence for one person, so 200 seats can be assigned to at most 200 users at a time.

What you buy is called a **SKU**, short for stock-keeping unit: a named product such as Microsoft 365 E3 or Microsoft 365 Business Premium. A SKU is really a bundle. Inside it are several **service plans**, each switching on one service: Exchange Online, SharePoint, Teams and so on. Think of the SKU as a meal deal and the service plans as the items on the tray. Inside a licence you can switch individual service plans off. If Contoso decides that the finance team should not use a particular service, you turn that one plan off for them without changing the rest of the bundle.

Tools use a short technical name for each SKU, called the **SkuPartNumber**. Office 365 E3 shows up as `ENTERPRISEPACK`, for instance, while Microsoft 365 E3 has a different part number, so do not assume the names match. The friendly name in the admin center and the part number in PowerShell are the same product, so learn to translate between them.

### Assigning a licence

Assigning a licence to a user creates what the user needs: a mailbox, a OneDrive, access to Teams. One rule catches nearly everyone once. A user must have a **usage location**, a country, before you can assign a licence. Some services and legal terms differ by country and are not offered everywhere, so Microsoft wants to know which set applies. If you try to assign a licence directly to a user whose usage location is empty, the assignment fails. With group-based licensing, a user without a location inherits the tenant's location instead, which can hide the gap or put the wrong country on a user, so set the location first, as part of creating the user.

There are two ways to assign. **Direct assignment** gives a licence to one user. **Group-based licensing** gives a licence to a group, and everyone who is a member receives it automatically. When someone joins the group they gain the licence, and when they leave they lose it. For a company with a "Sales" group, this is far less work than assigning 40 licences by hand. Group-based licensing needs a paid Microsoft Entra ID plan, so check what your own plan includes. It also has limits: you can assign licences to at most 20 groups at a time in the admin center, and it does not support nested groups, so only users in the first-level group receive the licence.

Group assignment is processed in the background, and failures do not appear at once. Instead, the error is recorded against the user and shown later on the product's **Errors & issues** page in the admin center. The common causes are not enough licences left, a service plan that conflicts with one the user already has (for example Office 365 E1 assigned directly and Office 365 E3 through a group), and a missing or unsupported usage location. After you fix the cause you select **Reprocess**, which handles up to 20 users at a time, to try again. Giving a user the same licence both directly and through a group makes it harder to see where the licence comes from, so pick one method per licence.

### Reading the numbers

The **Microsoft 365 admin center** at `admin.microsoft.com` is where you manage billing, licences and users. Under **Billing > Licenses** each product shows how many licences you bought and how many are assigned. Compare the two regularly. Seats bought but never assigned are money wasted, and seats still assigned to people who left are wasted too. If you try to assign a licence and none are left, you must buy more or free one from someone who no longer needs it.

### In practice

- In the admin center, open **Billing > Licenses** to see each product with how many licences are available and assigned.
- With the Microsoft Graph PowerShell SDK, list the SKUs in the tenant. `Connect-MgGraph` signs you in and asks for only the permission named in `-Scopes`. `Get-MgSubscribedSku` returns the products, `ConsumedUnits` is how many seats are assigned and `PrepaidUnits.Enabled` is how many you bought:

```powershell
Install-Module Microsoft.Graph -Scope CurrentUser
Connect-MgGraph -Scopes "Organization.Read.All"
Get-MgSubscribedSku | Select-Object SkuPartNumber, ConsumedUnits, @{n="Purchased";e={$_.PrepaidUnits.Enabled}}
```

- To see which service plans a SKU contains, pick it by part number and list its `ServicePlans`:

```powershell
(Get-MgSubscribedSku | Where-Object SkuPartNumber -eq "ENTERPRISEPACK").ServicePlans |
    Select-Object ServicePlanName, ProvisioningStatus
```

- Before assigning a licence, set the usage location: `Update-MgUser -UserId akhan@contoso.com -UsageLocation "US"`. This needs the `User.ReadWrite.All` permission.

### Common mistakes

- Trying to assign a licence and getting an error because the usage location is empty.
- Buying seats and never assigning them, or leaving licences on accounts of people who left, and paying for both.
- Assigning a licence directly to a user who also receives one through a group, which causes confusion about where it comes from and which one to remove.
- Confusing the `onmicrosoft.com` default domain with the custom domain users should sign in with.

### Key ideas

- A tenant is your organisation's own space in Microsoft's cloud, backed by one Entra ID directory.
- You add and verify your own domain with a DNS record, and users then sign in with `name@contoso.com`.
- A licence is a SKU, which bundles service plans; you buy seats and each user needs one assigned.
- A usage location must be set on the user before a licence can be assigned.
- Licences can be assigned directly or through a group, and group assignment errors appear later on the Errors & issues page.

### Key terms

- **Tenant**: your organisation's instance of Microsoft cloud services and its Entra ID directory.
- **SKU**: a purchasable licence product, such as Microsoft 365 E3.
- **Service plan**: one service (for example Exchange Online) inside a SKU.
- **Seat**: one licence for one person within a subscription.
- **Usage location**: the country set on a user that must exist before a licence is assigned.
- **Group-based licensing**: assigning a licence to a group so every member receives it.

## Lesson 2: Users and groups

Contoso hires ten people next month. Someone must create their accounts, give them mail and files, and put them in the right teams, and when one of them changes department the access must follow. If you do this one user and one service at a time, you will spend your career clicking. Users and groups are how you avoid that. This lesson explains what a user account is made of, where its details come from, the different kinds of group and when to use each, and how to let membership manage itself.

### What a user account is

A user account in Microsoft 365 is an object in the Entra ID directory. It has a **user principal name** (UPN), which looks like an email address, such as `akhan@contoso.com`, and is what the person types to sign in. It has a display name, and a sign-in method such as a password plus multifactor authentication, which means proving who you are with a second thing like a phone prompt. Once you assign a licence, it also gains a mailbox and a OneDrive.

Where the account was created matters. A **cloud-only user** is created directly in Entra ID, and Entra ID is its source of truth. A **synced user** was created in an on-premises Active Directory, the older server-based directory many companies still run, and copied to the cloud by Microsoft Entra Connect or cloud sync. For a synced user the on-premises directory is the source of authority. If you try to change the account in the cloud, the change is either blocked or overwritten the next time sync runs. So the first question when a user needs an edit is: is this account cloud-only or synced? If synced, make the change in on-premises Active Directory and let it flow up.

You create users in the admin center under **Users > Active users > Add a user**, one at a time, or in bulk from a file. The same wizard can assign the licence, which saves a step. When you create an account you give it a temporary password and require the user to change it at first sign-in. Never invent a memorable password for people and never put a real one in a ticket.

### What happens when you delete a user

Deleting a user does not destroy everything immediately. Deleted users go to a **deleted users** list, and you can restore them for **30 days**. After that the account is permanently removed. This is a safety net for the day a manager says "that person's files were important" two weeks after you deleted them. It is not a reason to delete early, though. Hand over the mailbox and files before deleting, as Lesson 5 explains. After a restore, check that the user can still reach what they need and that a licence is assigned.

### Groups, and why there are four kinds

A **group** is a named collection of users that you manage as one unit, so that access and licences can be given to the group instead of to each person. Microsoft 365 has several group types, and choosing the right one matters because they cannot all do the same things.

| Group type | What it gives you | Use it for |
| --- | --- | --- |
| Microsoft 365 group | A shared mailbox, calendar, SharePoint site and often a Teams team | A team that works together and shares files and conversations |
| Security group | A list of members used to grant access or assign licences | Controlling who can reach a resource or receive a licence |
| Distribution list | An email address that forwards to its members | Sending one message to many people, nothing more |
| Mail-enabled security group | Both an email address and the ability to grant access | A set of people who need to be emailed and also given access |

Suppose the Sales team wants a shared calendar, a place for documents and a chat. A distribution list will not do, because it only delivers email. A Microsoft 365 group provides all three. If instead you only need to give 40 people access to a file share and a licence, a security group is the simplest tool. The common error is picking a distribution list and then discovering a week later that it cannot do what the team needs.

### Assigned and dynamic membership

Membership can be **assigned**, meaning you or the group's owner add and remove people by hand, or **dynamic**, meaning a rule decides. A rule such as `user.department -eq "Sales"` adds everyone whose department attribute is Sales and removes anyone whose department changes. Dynamic groups remove the need to remember to update the group when people move, and because the group can carry a licence, a newly hired salesperson receives the right access and licence just by having the right department filled in. Dynamic groups need Entra ID P1. They depend on the data being correct, so a typo in the department field puts someone in the wrong group.

Every group should have **owners**. An owner is someone, ideally a team lead rather than IT, who can manage the membership. Letting owners add and remove their own people takes routine requests off your plate.

### In practice

- Create a user in the admin center under **Users > Active users > Add a user**, and assign the licence in the same wizard.
- With Graph PowerShell, create a user and add them to a group. `ForceChangePasswordNextSignIn` makes the person choose their own password when they first sign in, and `New-MgGroupMember` adds the new account to the group whose object ID you pass:

```powershell
Connect-MgGraph -Scopes "User.ReadWrite.All","Group.ReadWrite.All"
$pw = @{ Password = "Use-A-Generated-Value-1!"; ForceChangePasswordNextSignIn = $true }
$user = New-MgUser -DisplayName "Ali Khan" -UserPrincipalName "akhan@contoso.com" `
    -MailNickname "akhan" -AccountEnabled -PasswordProfile $pw
New-MgGroupMember -GroupId "<group-object-id>" -DirectoryObjectId $user.Id
```

- Restore an accidentally deleted user from **Users > Deleted users** in the admin center, within the 30 days.
- Block sign-in for a leaver straight away, then handle licences and data afterwards: **Users > Active users > the user > Block sign-in**.

### Common mistakes

- Editing a synced user in the cloud and wondering why the change does not stick or is blocked.
- Creating a distribution list when the team needed a shared calendar and files, which needs a Microsoft 365 group.
- Putting a real password in a script or a ticket. Use a generated temporary password and force a change at first sign-in.
- Deleting a user the same day a manager asks for their mailbox and files, without first handing the data to someone.

### Key ideas

- A user is a directory object with a UPN, a sign-in method and, once licensed, a mailbox.
- Cloud-only users are managed in Entra ID; synced users are changed in on-premises Active Directory.
- Deleted users can be restored for 30 days.
- Pick the group type by what the team needs: Microsoft 365 group for collaboration, security group for access and licences, distribution list for email only.
- Dynamic groups follow a rule and need Entra ID P1; owners manage membership day to day.

### Key terms

- **Cloud-only user**: an account that exists only in Entra ID.
- **Synced user**: an account created on-premises and copied to the cloud.
- **UPN**: user principal name, the sign-in name that looks like an email address.
- **Microsoft 365 group**: a group with a shared mailbox, calendar, files and optionally a Teams team.
- **Dynamic group**: a group whose membership follows a rule.
- **Owner**: a person allowed to manage a group's membership.

## Lesson 3: Admin roles

Imagine that every member of Contoso's IT team can do everything in the tenant. A help desk technician who only needs to reset passwords can also delete the whole company's mailboxes, and if their account is phished, so can the attacker. Admin roles solve this by giving each person only the permissions their job needs. That idea is called **least privilege**, and it is the main way a cloud tenant stays safe. This lesson explains what roles are, which ones you will use, how to protect the most powerful ones, and how to avoid locking yourself out.

### Roles as sets of permissions

A **role** is a named set of permissions, such as Helpdesk Administrator or Billing Administrator. You assign roles to users, and in some cases to groups, in the Entra admin center under **Roles & admins**, or in the Microsoft 365 admin center. A person with no admin role is an ordinary user. A person with a role can do whatever that role allows, and nothing more. Entra ID has dozens of built-in roles, so for almost any task there is a role narrower than the most powerful one.

**Global Administrator** is the most powerful role. It can do almost everything in the tenant, including assigning roles to others. Because of that, a stolen Global Administrator account is a disaster, and Microsoft recommends giving the role to fewer than five people. Most daily jobs do not need it:

- **User Administrator**: creates and manages users and groups and resets most passwords.
- **Helpdesk Administrator**: resets passwords for non-administrators and handles some support tasks.
- **Billing Administrator**: manages purchases and subscriptions.
- **License Administrator**: assigns and removes licences.
- **Exchange, SharePoint and Teams Administrator**: manage one service each.
- **Global Reader**: sees all settings but cannot change them, which suits auditors.

So at Contoso the help desk gets Helpdesk Administrator, the finance assistant who buys licences gets Billing Administrator, and only a couple of senior people hold Global Administrator. When someone asks for "admin rights", ask what they need to do, then find the narrowest role that covers it.

### Scope: roles are not the whole story

A role normally applies to the whole tenant, so a Helpdesk Administrator can reset passwords for every non-administrator in the company. Sometimes that is too wide. A company with offices in several countries may want the Paris help desk to manage only Paris users. Entra ID supports this with **administrative units**, which are containers holding a chosen set of users, groups or devices, and a role can be assigned over just one unit. You do not need them on day one at a company the size of Contoso, but it is useful to know that the answer to "too much access" is not always a different role. It can be the same role over a smaller scope.

### Protecting powerful accounts

A few habits protect the accounts that matter most. First, keep admin accounts **separate from daily accounts**. An administrator reads email and browses the web with a normal account, and signs in with a dedicated admin account only to administer. If the daily mailbox is phished, the attacker still has no admin rights.

Second, require **multifactor authentication** on every admin account, ideally a phishing-resistant method such as a FIDO2 security key, a small hardware device that proves you are present and cannot be tricked into working on a fake website.

Third, avoid permanent power. **Privileged Identity Management (PIM)**, which requires Entra ID P2 or Governance, lets a person be **eligible** for a role rather than holding it all the time. When they need it, they **activate** it for a limited period, and the system can demand multifactor authentication or an approval first. When the time runs out the role disappears. An attacker who steals the account on a quiet afternoon finds nothing to abuse.

### Break-glass accounts

Everything above uses security controls such as Conditional Access policies, which are rules that decide when a sign-in is allowed. A badly written policy, or an outage of the multifactor service, could block every administrator at once, including you. To survive that day, create **break-glass accounts**, also called emergency access accounts. Microsoft recommends at least two. They are cloud-only accounts on the `onmicrosoft.com` domain, so that they do not depend on on-premises systems, and they are permanently assigned the Global Administrator role (active, not eligible). Microsoft now recommends passwordless, phishing-resistant sign-in for them, preferably a FIDO2 passkey on a security key, using a method different from your normal administrators, with the keys stored in separate secure places. Because they must work when the normal controls fail, they are excluded from Conditional Access policies that block or restrict sign-in; a report-only policy needs no exclusion. In exchange, you monitor them closely and raise an alert on any sign-in at all, since nobody should use them in normal times, and you test that they still work at least every 90 days. Follow Microsoft's published emergency access guidance when setting them up, because the details of excluding them safely matter.

### Review regularly

Roles pile up. People change teams, take temporary projects and leave, and each change can leave a role behind. Review who holds what at least every quarter. Remove anyone who no longer needs a role, and wherever possible replace permanent Global Administrator access with a narrower role. A review is also the moment to ask why a person holds a role at all. Often the answer is a project that ended months ago, and the cheapest security improvement you will ever make is removing access that nobody uses. Microsoft recommends doing this on a schedule, using access reviews in Entra ID where your plan includes them, so that it does not depend on someone remembering.

### In practice

- In the Microsoft 365 admin center, open **Roles > Role assignments**, or in the Entra admin center **Roles & admins**, to see who holds which role.
- List the Global Administrators with Graph PowerShell. The first command finds the role object, and the second lists its members and prints each sign-in name:

```powershell
Connect-MgGraph -Scopes "RoleManagement.Read.Directory","Directory.Read.All"
$role = Get-MgDirectoryRole -Filter "displayName eq 'Global Administrator'"
Get-MgDirectoryRoleMember -DirectoryRoleId $role.Id |
    ForEach-Object { $_.AdditionalProperties.userPrincipalName }
```

- Review the list quarterly. If it has grown beyond a handful of names, find out why.

### Common mistakes

- Making every IT person a Global Administrator because it is quicker than finding the right role.
- Using the same account for email and for administration, so one phished mailbox hands over the tenant.
- Having no break-glass account, or having one that is covered by a Conditional Access policy and so cannot sign in during an outage.
- Forgetting to remove admin roles when staff move teams or leave.

### Key ideas

- A role is a named set of permissions; give people the narrowest role that does the job.
- Global Administrator is the most powerful role; keep it to fewer than five people.
- Use separate admin accounts, multifactor authentication and PIM to reduce the damage from a stolen account.
- Keep two monitored, cloud-only break-glass accounts for emergencies.
- Review role holders regularly and remove roles that are no longer needed.

### Key terms

- **Admin role**: a named set of permissions assigned to a person.
- **Least privilege**: giving only the permissions a job needs.
- **Global Administrator**: the most powerful role in the tenant.
- **Break-glass account**: an emergency admin account kept out of normal policies and tightly monitored.
- **PIM**: Privileged Identity Management, which makes roles time-limited and activated on demand.
- **Eligible**: allowed to activate a role when needed, but not holding it permanently.

## Lesson 4: Service health

At 9:15 on a Monday, five people at Contoso tell the help desk that Teams meetings will not start. You could spend the next hour checking their network settings, reinstalling the app and clearing caches. Or you could look at one page and find out that Microsoft is already aware of a Teams problem affecting your region. Cloud services have outages and changes that you do not control. Service health is how you tell whether a problem is yours or Microsoft's. This lesson explains where to look, how to read what you find, and how to hear about changes before your users do.

### Why your tenant needs its own view

When a cloud service breaks, you cannot log in to the server and look. Only the provider can see inside. So Microsoft publishes, for each tenant, what it knows about the services that tenant uses. That information lives in the admin center and answers a simple question: is something wrong on Microsoft's side that matches what my users are reporting? If yes, the right action is to inform users, note the reference in your ticket and wait. If no, the problem is probably local, and you start troubleshooting.

### The Service health page

In the admin center, open **Health > Service health**. It lists the services in your tenant, such as Exchange Online, Microsoft Teams and SharePoint Online, with their current status. Each problem is an event, and there are two kinds. An **incident** is a significant problem that affects users. It means a service or a major function of it is unavailable, for example nobody can send mail or sign in, and it has an ID you can quote in tickets. An **advisory** means some users are affected but the service is still available, and there is often a workaround. The page's **Issue history** tab shows what was resolved in the last 7 or 30 days.

Opening an event shows its status, which moves through stages such as investigating, service degradation, service interruption, restoring service and service restored. It also shows which services and users are affected, any workaround, and a timeline of updates. For major incidents Microsoft later publishes a post-incident report explaining what went wrong. When a user reports a symptom, compare it with the event text. If the symptoms match, tell the user it is a known issue, put the incident ID in the ticket, and stop troubleshooting it locally.

There is one limit worth remembering. Service health only shows what Microsoft has detected for your tenant. An all-green page does not prove the service is fine for one user or one site. If the page is green and a single user has a problem, carry on with local troubleshooting. Likewise, wait for the status to say the service is restored before you tell users it is fixed. Even then, some users may need to sign out and back in, or restart an app, before they see it working, so confirm with one affected person before you close the ticket.

### The Message center

Not every change is an outage. Microsoft adds features, changes defaults and retires old ones, and some of those changes need action from you, for example when an old sign-in method is switched off. The **Message center**, under **Health**, lists these planned changes, each with a message ID, and Microsoft tries to give at least 30 days' notice of a change that needs you to act. Planned maintenance appears there rather than in Service health. Reading it weekly means you learn about a change before users ask about it. When a message needs action, put the date and the task in your calendar or ticket system so it does not get lost.

Keep a short record of each incident you meet: the ID, when it started, what users saw and when it ended. After a few months the record shows which services cause you the most trouble, and it gives you facts to use if a manager asks whether the service is reliable enough.

### Getting told instead of looking

Nobody checks a web page all day. You can set up email notifications for service health and Message center, choosing which services to include. Each admin sets their own preferences, with up to two email addresses per admin, so many teams point one address at a shared mailbox or a Teams channel so that the whole team sees the notices and nothing depends on one person being at their desk. If you cannot even sign in to the admin center, Microsoft provides a separate service status page, and it posts about large outages on the Microsoft 365 Status account on X. Treat that as a hint to go and check your tenant, not as the authority for it.

### When there is no event

If the page shows nothing, turn the complaint into facts, which is what you need to test it. How many users are affected? Which service? When did it start? Is there an exact error message? Does it affect one site or everyone? Five people in the same office and none elsewhere suggests a local network problem. Everyone failing at the same minute after a policy change points to that change. This is slower than reading an incident, but it is the only way forward.

### In practice

- Users report that Teams meetings fail. Check **Service health** first. If an incident lists Teams and matches the symptoms, tell the users it is a known issue, add the incident ID to your ticket and stop troubleshooting.
- If nothing is listed, collect the facts: how many users, which service, when it started, one example error message.
- Read **Message center** weekly. Tag changes that need your action, such as a retiring authentication method, and put them in the calendar with the date.
- Forward notifications to a shared mailbox or Teams channel so the team sees them together.

### Common mistakes

- Rebooting machines and resetting profiles before checking whether the service itself is degraded.
- Never reading Message center, then being surprised when a feature changes or is retired.
- Assuming "all green" means the problem is not Microsoft's: a regional or single-user issue may not appear.
- Telling users an incident is fixed before the status says the service is restored.

### Key ideas

- Service health tells you whether a problem is Microsoft's or yours, so check it before local troubleshooting.
- Incidents mean a service or major function is unavailable; advisories affect some users while the service stays up.
- The Message center announces planned changes and retirements, each with a message ID.
- A green page does not rule out a local or single-user problem.
- Set up notifications so the team hears about events without watching a page.

### Key terms

- **Service health**: the dashboard of current and recent issues with the services in your tenant.
- **Incident**: a significant service problem that affects users.
- **Advisory**: a lesser issue with limited impact.
- **Message center**: announcements of planned changes and retirements.
- **Post-incident report**: Microsoft's explanation of a major incident after it ends.

## Lesson 5: Common admin tasks

Most weeks in Microsoft 365 administration are made of the same dozen jobs: a new starter, a leaver, a forgotten password, a licence swap, a shared mailbox. None is hard, but doing them in the wrong order loses data or leaves access open. This lesson walks through the main jobs in a sensible order, using Ali Khan, a salesperson who joins Contoso and later leaves, as the example. It also shows how to find out who did what afterwards.

### Onboarding a new user

When Ali joins, you do the following in order. Create the account with a temporary password that must be changed at first sign-in. Set the usage location, because without it the licence step fails. Assign the licence, directly or by adding Ali to the group that carries it. Add Ali to the groups the team uses, such as the Sales Microsoft 365 group, which in turn gives access to the shared calendar and the team's files. Make sure Ali registers multifactor authentication, then pass on the sign-in details securely, for example by telling the manager in person rather than writing the password in a chat. Finally, record the whole thing in a ticket: who asked, what you created, which licence and groups you gave. If someone later wonders why Ali can open a particular site, the ticket answers without anyone having to guess.

With dynamic groups from Lesson 2, most of this happens by itself once Ali's department is filled in. That is the goal: a checklist short enough that nothing is forgotten.

### Offboarding a leaver

Offboarding has a firm order because the first steps stop further access and the last steps destroy things you cannot easily get back. For Ali's last day:

1. Block sign-in, so nobody can use the account.
2. Revoke active sessions, because a device that is already signed in may otherwise keep working for a while.
3. Remove Ali from groups and licensing groups where appropriate.
4. Deal with the mailbox: convert it to a shared mailbox so the manager can read incoming mail, or set up forwarding, as the company decides.
5. Move or share Ali's OneDrive files with the manager.
6. Only then remove the licence, and later delete the account.

The common failure is doing step 6 first. Removing the licence can make the mailbox and OneDrive inaccessible before anybody has taken what they need. Another is skipping step 2. Blocking sign-in stops new sign-ins, but a phone or laptop that is already signed in holds a token, a small proof of sign-in, that can keep working for a while. Revoking sessions forces those devices to prove who they are again, and now they cannot. Many companies also keep the account blocked but undeleted for a set period, such as 30 days, in case a manager needs something, and delete it afterwards. Microsoft keeps a deleted account restorable for 30 days, but a restore needs a free licence and you set a new password.

### Password resets and self-service

Users forget passwords all the time. You can reset one in the admin center, which generates a temporary password. A better answer is **self-service password reset (SSPR)**, where users prove who they are with a registered method such as an authenticator app, and choose a new password themselves. It reduces help desk calls, but it only works once users have registered their methods, so roll it out with a registration campaign rather than switching it on and hoping. Until users have registered, a reset still needs you. It is also worth deciding which administrator roles may use it, since the account that can reset passwords for everyone is exactly what an attacker wants.

### Licence changes, shared resources and reports

When Ali moves from Sales to Finance, you move Ali to the licensing group that matches the new role. Add Ali to the new group first, check that the new licence has arrived on Ali's **Licenses** page, and only then remove Ali from the old group, because removing first leaves Ali unlicensed until processing finishes. When a team needs a **shared mailbox** such as `support@contoso.com`, a Teams team or a Microsoft 365 group, you create it rather than sharing one person's account. Shared mailboxes let several people read and send from a common address without a password.

Reports help you find waste. The admin center **Reports > Usage** shows who uses which service and highlights licences that nobody uses. Review them with managers before you remove anything, since a person on leave looks inactive.

### Auditing: who did what

Sooner or later someone asks who deleted a file or changed a setting. The **Microsoft Purview audit log** records actions by administrators and users across the tenant, so you can search by user, activity and date range. Audit (Standard) keeps records for 180 days, and Audit (Premium) keeps Entra ID, Exchange, OneDrive and SharePoint records for one year, with custom retention policies available. Check which one you have before you need it, because an event older than the retention period cannot be found. Pair the audit log with your own tickets: if every change has a ticket noting what was done and why, you can answer most questions without searching at all.

Finally, any job you do more than a few times is worth scripting with PowerShell and the Graph SDK, with a checklist so the order never varies.

### In practice

- A leaver checklist in PowerShell. `Update-MgUser ... -AccountEnabled:$false` blocks sign-in, `Revoke-MgUserSignInSession` ends existing sessions, and the last line shows which licence the user holds so you know what to remove later:

```powershell
Connect-MgGraph -Scopes "User.ReadWrite.All"
$upn = "akhan@contoso.com"
Update-MgUser -UserId $upn -AccountEnabled:$false      # block sign-in
Revoke-MgUserSignInSession -UserId $upn                 # end existing sessions
Get-MgUserLicenseDetail -UserId $upn | Select-Object SkuPartNumber
```

- Remove the licence only after the mailbox and files are handled, with `Set-MgUserLicense -UserId $upn -AddLicenses @() -RemoveLicenses @("<sku-id>")`.
- Run a monthly check of **Reports > Usage** and of the list of users with no sign-in in 90 days. Review them with their managers before removing anything.

### Common mistakes

- Removing a licence first and losing access to the mailbox or OneDrive before the data was moved.
- Offboarding without revoking sessions, so a stolen or logged-in device keeps working for a while.
- Doing the same task by hand every week instead of writing a short script and a checklist.
- Making changes with no ticket or note, so nobody can tell later who did what and why.

### Key ideas

- Onboard in order: account, usage location, licence, groups, multifactor authentication, secure handover.
- Offboard in order: block sign-in, revoke sessions, groups, mailbox, files, then licence and deletion.
- SSPR lets users reset their own passwords once they have registered methods.
- Reports find unused licences; check with managers before removing anything.
- The audit log records who did what, and tickets record why.

### Key terms

- **Onboarding**: the steps that give a new user working access.
- **Offboarding**: the steps that safely remove a leaver's access and handle their data.
- **SSPR**: self-service password reset, which lets users recover their own account.
- **Shared mailbox**: a mailbox several people use without a password of its own.
- **Audit log**: the record of administrator and user actions in the tenant.
