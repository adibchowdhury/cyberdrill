# Module 76: Microsoft 365 Administration

Microsoft 365 is a bundle of cloud services: Exchange Online for mail, SharePoint and OneDrive for files, Teams for chat and meetings, and the Office apps, all tied together by Microsoft Entra ID for sign-in. As an administrator you do not run servers for any of this. Your job is to decide who gets what, who may change what, and to notice when something is wrong. This module covers the tenant and its licences, users and groups, admin roles, service health, and the routine tasks that fill most of a help desk or sysadmin week.

## Lesson 1: Tenants and licensing

A **tenant** is your organisation's dedicated instance of Microsoft cloud services. It holds your users, groups, licences and settings, and it is identified by a tenant ID and a default domain such as `contoso.onmicrosoft.com`.

### Key ideas
- One tenant is one Microsoft Entra ID directory. The same directory sits behind Microsoft 365, Azure and other Microsoft cloud services you buy.
- You add your own domain (for example `contoso.com`) and prove you own it with a DNS record. Users then sign in with `name@contoso.com`.
- A **licence** (also called a **SKU**, for example Microsoft 365 Business Premium or Microsoft 365 E3) is a bundle of **service plans** such as Exchange Online, Teams and SharePoint. You can switch individual service plans off inside a licence.
- You buy a number of licences (**seats**) in a **subscription**. Each user needs a licence assigned before they can use the services in it.
- A user must have a **usage location** (a country) set before a licence can be assigned, because services and legal terms differ by country.
- Licences can be assigned directly to a user or through a **group** (group-based licensing). Group-based licensing needs an Entra ID plan that supports it, such as Entra ID P1, which is included in plans like Microsoft 365 Business Premium and E3.
- The **Microsoft 365 admin center** (`admin.microsoft.com`) is where you manage billing, licences and users. The **Billing** area shows subscriptions, seats bought and seats assigned.

### In practice
- In the admin center, open **Billing > Licenses** to see each product with how many licences are available and assigned.
- With the Microsoft Graph PowerShell SDK, list the SKUs in the tenant and how many seats are used:

```powershell
Install-Module Microsoft.Graph -Scope CurrentUser
Connect-MgGraph -Scopes "Organization.Read.All"
Get-MgSubscribedSku | Select-Object SkuPartNumber, ConsumedUnits, @{n="Purchased";e={$_.PrepaidUnits.Enabled}}
```

- To see which service plans a SKU contains:

```powershell
(Get-MgSubscribedSku | Where-Object SkuPartNumber -eq "ENTERPRISEPACK").ServicePlans |
    Select-Object ServicePlanName, ProvisioningStatus
```

- Before assigning a licence, set the usage location: `Update-MgUser -UserId akhan@contoso.com -UsageLocation "US"`.

### Common mistakes
- Trying to assign a licence and getting an error because the usage location is empty.
- Buying seats and never assigning them, or leaving licences on accounts of people who left, and paying for both.
- Assigning a licence directly to a user who also receives one through a group, which causes confusion about where it comes from and which one to remove.
- Confusing the `onmicrosoft.com` default domain with the custom domain users should sign in with.

### Key terms
- **Tenant**: your organisation's instance of Microsoft cloud services and its Entra ID directory.
- **SKU**: a purchasable licence product, such as Microsoft 365 E3.
- **Service plan**: one service (for example Exchange Online) inside a SKU.
- **Usage location**: the country set on a user that must exist before a licence is assigned.

## Lesson 2: Users and groups

Users and groups live in Microsoft Entra ID, and the Microsoft 365 admin center is one of several places you manage them. Getting this right means the right people have the right access without you touching each service by hand.

### Key ideas
- A **cloud-only user** is created in Entra ID. A **synced user** comes from on-premises Active Directory through Microsoft Entra Connect or cloud sync. For a synced user, change the account details in on-premises AD, because the on-premises directory is the source of authority and your cloud change would be overwritten or blocked.
- A user has a **user principal name (UPN)**, a display name, a mailbox (once licensed) and an authentication method such as a password plus multifactor authentication.
- Deleted users go to a **deleted users** list and can be restored for **30 days**. After that they are permanently removed.
- Group types you will meet:
  - **Microsoft 365 group**: gives members a shared mailbox, calendar, SharePoint site and often a Teams team.
  - **Security group**: used to grant access to resources and to assign licences.
  - **Distribution list**: only sends email to a set of people.
  - **Mail-enabled security group**: both a security group and an email address.
- Membership can be **assigned** (you choose members) or **dynamic** (a rule such as `user.department -eq "Sales"` adds and removes members automatically). Dynamic groups need Entra ID P1.
- Groups have **owners** who can manage membership. Giving owners control takes routine requests off your plate.

### In practice
- Create a user in the admin center under **Users > Active users > Add a user**, which can also assign the licence in the same wizard.
- With Graph PowerShell, create a user and put them in a group:

```powershell
Connect-MgGraph -Scopes "User.ReadWrite.All","Group.ReadWrite.All"
$pw = @{ Password = "Use-A-Generated-Value-1!"; ForceChangePasswordNextSignIn = $true }
$user = New-MgUser -DisplayName "Ali Khan" -UserPrincipalName "akhan@contoso.com" `
    -MailNickname "akhan" -AccountEnabled -PasswordProfile $pw
New-MgGroupMember -GroupId "<group-object-id>" -DirectoryObjectId $user.Id
```

- Restore an accidentally deleted user from **Users > Deleted users** in the admin center.
- Block sign-in for a leaver straight away, then handle licences and data afterwards: **Users > Active users > the user > Block sign-in**.

### Common mistakes
- Editing a synced user in the cloud and wondering why the change does not stick or is blocked.
- Creating a distribution list when the team needed a shared calendar and files, which needs a Microsoft 365 group.
- Putting a real password in a script or a ticket. Use a generated temporary password and force a change at first sign-in.
- Deleting a user the same day a manager asks for their mailbox and files, without first handing the data to someone.

### Key terms
- **Cloud-only user**: an account that exists only in Entra ID.
- **Synced user**: an account created on-premises and copied to the cloud.
- **Microsoft 365 group**: a group with a shared mailbox, calendar, files and optionally a Teams team.
- **Dynamic group**: a group whose membership follows a rule.

## Lesson 3: Admin roles

Not everyone who helps run Microsoft 365 should be able to do everything. **Admin roles** give a person only the permissions their job needs, which is the principle of least privilege applied to the cloud.

### Key ideas
- A **role** is a named set of permissions, such as Global Administrator or Helpdesk Administrator. You assign roles to users (or groups, where supported) in Entra ID or the admin center.
- **Global Administrator** can do almost everything in the tenant, including assigning other roles. Keep the number small: Microsoft guidance is fewer than five Global Administrators.
- Many tasks need a narrower role:
  - **User Administrator**: create and manage users and groups, reset most passwords.
  - **Helpdesk Administrator**: reset passwords for non-administrators and manage some support tasks.
  - **Billing Administrator**: manage purchases and subscriptions.
  - **License Administrator**: assign and remove licences.
  - **Exchange, SharePoint and Teams Administrator**: manage one service each.
  - **Global Reader**: read-only view of settings for auditors.
- **Break-glass accounts** (emergency access accounts) are two cloud-only Global Administrator accounts with long random passwords, excluded from Conditional Access policies that could lock everyone out, and monitored for any sign-in. They exist for the day normal admin access fails.
- **Privileged Identity Management (PIM)**, part of Entra ID P2 or Governance, lets a person be *eligible* for a role and activate it for a limited time with approval or multifactor authentication, instead of holding it permanently.
- Admin accounts should be **separate from daily accounts**. An administrator reads email and browses the web with a normal account and uses a dedicated account only to administer.
- All admin accounts should require multifactor authentication, ideally phishing-resistant methods such as FIDO2 security keys.

### In practice
- In the admin center, open **Roles > Role assignments**, or in the Entra admin center **Roles & admins**, to see who holds which role.
- List the Global Administrators with Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "RoleManagement.Read.Directory","Directory.Read.All"
$role = Get-MgDirectoryRole -Filter "displayName eq 'Global Administrator'"
Get-MgDirectoryRoleMember -DirectoryRoleId $role.Id |
    ForEach-Object { $_.AdditionalProperties.userPrincipalName }
```

- Review the list quarterly. Remove anyone who changed jobs, and replace standing Global Administrator access with a narrower role wherever you can.

### Common mistakes
- Making every IT person a Global Administrator because it is quicker than finding the right role.
- Using the same account for email and for administration, so one phished mailbox hands over the tenant.
- Having no break-glass account, or having one that is covered by a Conditional Access policy and so cannot sign in during an outage.
- Forgetting to remove admin roles when staff move teams or leave.

### Key terms
- **Admin role**: a named set of permissions assigned to a person.
- **Global Administrator**: the most powerful role in the tenant.
- **Break-glass account**: an emergency admin account kept out of normal policies and tightly monitored.
- **PIM**: Privileged Identity Management, which makes roles time-limited and activated on demand.

## Lesson 4: Service health

Cloud services have outages and changes that you do not control. **Service health** tells you whether a problem is yours or Microsoft's, so you do not spend an hour troubleshooting a local setting when the service itself is down.

### Key ideas
- The **Service health** page in the admin center (**Health > Service health**) shows the state of each service in your tenant, such as Exchange Online, Teams or SharePoint Online.
- Events come in two kinds: an **incident** is a significant problem affecting users (it has an ID that starts with letters such as `EX` or `TM` followed by numbers), and an **advisory** is a smaller issue, often with limited impact.
- Each event shows its status (for example investigating, service degradation or service restored), who is affected, any workaround, and a timeline of updates. A post-incident report is published for major incidents.
- The **Message center** lists planned changes: new features, retirements, and changes that need action from you. Message IDs begin with `MC`. It is the place to learn about a feature change before users ask about it.
- You can set up **email notifications** for service health and message center, and have Microsoft 365 admins notified of incidents for chosen services.
- Service health only shows what Microsoft knows about *your tenant*. If it is green and one user has a problem, troubleshoot locally.
- Microsoft also publishes the Microsoft 365 Status account on X for broad outages. Use it as a hint, not a source of truth for your tenant.

### In practice
- When users report that Teams meetings fail, check **Service health** first. If an incident lists Teams and matches the symptoms, tell users it is a known issue, note the incident ID in your ticket and stop troubleshooting.
- If nothing is listed, collect the facts: how many users, which service, when it started, one example error message. This turns a vague complaint into something you can test.
- Make a habit of reading **Message center** weekly. Tag changes that need your action, for example a retiring authentication method, and put them on a calendar with the date.
- Many tenants also forward notifications to a shared mailbox or Teams channel so the whole team sees them.

### Common mistakes
- Rebooting machines and resetting profiles before checking whether the service itself is degraded.
- Never reading Message center, then being surprised when a feature changes or is retired.
- Assuming "all green" means the problem is not Microsoft's: a regional or single-user issue may not appear.
- Telling users an incident is fixed before the status says the service is restored.

### Key terms
- **Service health**: the dashboard of current and recent issues with the services in your tenant.
- **Incident**: a significant service problem that affects users.
- **Advisory**: a lesser issue with limited impact.
- **Message center**: announcements of planned changes and retirements.

## Lesson 5: Common admin tasks

Most weeks in Microsoft 365 administration are made of the same dozen jobs. Knowing the quick, safe way to do each one is what makes an administrator fast.

### Key ideas
- **Onboarding** a new user: create the account, assign a usage location and licence (or add them to the licensing group), add them to groups, set up multifactor authentication, and hand over the temporary sign-in details securely.
- **Offboarding** a leaver: block sign-in, revoke active sessions, remove from groups, convert the mailbox to a shared mailbox or forward it as needed, move or share their OneDrive files with the manager, then remove the licence and later delete the account. Doing it in this order protects data and stops further access first.
- **Password resets**: use the admin center, or enable **self-service password reset (SSPR)** so users fix their own problem. SSPR needs registered authentication methods first.
- **Licence changes**: add or remove a licence, or move a user to a different licence group when their role changes.
- **Shared resources**: create a shared mailbox, a Teams team or a Microsoft 365 group when a team needs one.
- **Reports**: the admin center **Reports > Usage** shows who is using which service and finds licences that nobody uses.
- **Auditing**: the Microsoft Purview audit log records who did what, which is how you answer "who deleted that file?" or "who changed that setting?". Audit retention depends on the licence.
- Automate repeated jobs with PowerShell and the Graph SDK, and record every change in a ticket.

### In practice
- A leaver checklist in PowerShell:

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

### Key terms
- **Onboarding**: the steps that give a new user working access.
- **Offboarding**: the steps that safely remove a leaver's access and handle their data.
- **SSPR**: self-service password reset, which lets users recover their own account.
- **Audit log**: the record of administrator and user actions in the tenant.
