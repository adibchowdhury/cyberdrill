# Module 10: Microsoft Entra ID: Users, Groups and Tenants

Every cloud job starts with people: new starters who need accounts, contractors who need limited access and leavers whose access must stop. Microsoft Entra ID is where those identities live for Azure and Microsoft 365. This module covers what a tenant is, how to create and manage users and groups, how to invite outside people, and how licenses and custom domains fit in.

## Lesson 1: What Microsoft Entra ID is

Microsoft Entra ID is Microsoft's cloud identity and access management service. It was called Azure Active Directory until Microsoft renamed it in 2023, so older articles and screenshots may use the old name.

### Key ideas
- **Entra ID** stores identities (users, groups, devices and applications) and signs them in to Azure, Microsoft 365 and thousands of other apps.
- A **tenant** is one dedicated instance of Entra ID, owned by one organization. It has a unique **tenant ID** (a GUID) and an initial domain ending in `.onmicrosoft.com`.
- Entra ID is not Windows Active Directory moved to the cloud. It has no domain controllers or Group Policy, and it uses web protocols such as OpenID Connect, OAuth 2.0 and SAML.
- Entra ID is separate from Azure RBAC. Entra roles (such as User Administrator) control the directory. Azure roles (such as Contributor) control Azure resources. They are managed in different places.
- The service comes in tiers: **Free**, **P1** and **P2**. Free covers the basics, P1 adds features such as Conditional Access and dynamic groups, and P2 adds identity protection and privileged access features.
- The **Microsoft Entra admin center** (`entra.microsoft.com`) is the main console. Entra ID also appears in the Azure portal.

### In practice
- A company signs up for Microsoft 365 and gets a tenant automatically. Later it adds an Azure subscription, which trusts that same tenant.
- Check which tenant and account the Azure CLI is signed in to:

```bash
az account show --query "{tenant:tenantId, user:user.name}" --output table
```

- Before creating or deleting identities, confirm you are in the right tenant. Administrators who work with several customers mix these up.

### Common mistakes
- Calling Entra ID "Active Directory" and expecting domain-join and Group Policy behavior.
- Confusing Entra roles with Azure RBAC roles, then wondering why a Global Administrator cannot see a subscription's resources.
- Working in the wrong tenant.
- Using old documentation under the Azure AD name without checking it still applies.

### Key terms
- **Microsoft Entra ID**: Microsoft's cloud identity service, formerly Azure Active Directory.
- **Tenant**: a dedicated Entra ID instance for one organization.
- **Tenant ID**: the GUID that uniquely identifies a tenant.
- **Entra role**: a permission to manage the directory, such as User Administrator.

## Lesson 2: Creating and managing users

A user account is how a person is known to the cloud. Creating, changing and removing accounts is the most common identity task you will do.

### Key ideas
- A user has a **user principal name (UPN)** that looks like an email address, such as `ana.silva@contoso.com`, and a unique **object ID**.
- Useful properties are display name, job title, department, manager and **usage location**. Usage location (a country) must be set before a license can be assigned.
- A new user gets a temporary password and must change it at first sign-in. Never send passwords by chat or plain email.
- Users in the cloud can be **cloud-only** or **synced** from an on-premises Active Directory. Synced users are managed on premises, and most changes made in the cloud are blocked.
- **Block sign-in** disables the account without deleting it. A deleted user goes to a **recycle bin** and can be restored for 30 days.
- Role assignments should follow the least privilege rule. Most staff should hold no Entra role at all.
- Turn on **MFA** for every user. Microsoft's security defaults, which are on for new tenants, require it.

### In practice
- Create a user from the Entra admin center under Users, then New user. The same job in the Azure CLI:

```bash
az ad user create --display-name "Ana Silva" --user-principal-name ana.silva@contoso.com --password "<temporary-password>" --force-change-password-next-sign-in true
```

- A leaver should be handled in order: block sign-in, revoke sessions, remove licenses and group membership, then delete after any retention period.
- Find a user by their UPN:

```bash
az ad user show --id ana.silva@contoso.com --query "{name:displayName, id:id}" --output table
```

- PowerShell with the Microsoft Graph module does the same thing and is common for bulk work:

```powershell
Connect-MgGraph -Scopes "User.ReadWrite.All"
Get-MgUser -Filter "department eq 'Finance'" | Select-Object DisplayName, UserPrincipalName
```

### Common mistakes
- Typing the UPN domain wrongly, so the new user cannot sign in.
- Forgetting usage location, which makes license assignment fail.
- Deleting a leaver's account at once instead of blocking sign-in first and keeping a record of what they had.
- Editing a synced user in the cloud and wondering why the change is refused.

### Key terms
- **UPN**: user principal name, the sign-in name in email format.
- **Object ID**: the unique identifier of a directory object.
- **Cloud-only user**: an account that exists only in Entra ID.
- **Synced user**: an account copied from on-premises Active Directory.
- **Usage location**: the country that decides which services a user may be licensed for.

## Lesson 3: Groups and dynamic membership

Assigning access person by person does not scale. Groups let you grant access once and then control it by moving people in and out.

### Key ideas
- A **group** is a collection of users, devices or other groups that you assign access to as one.
- Entra ID has two group types. **Security groups** control access to resources and apps. **Microsoft 365 groups** also give a shared mailbox, calendar and Teams space.
- Membership can be **assigned** (you add people yourself), **dynamic user** (a rule adds and removes people automatically) or **dynamic device**. Dynamic groups need an Entra ID P1 license.
- A dynamic rule uses user properties, for example `user.department -eq "Finance"`. When a person's department changes, their membership follows.
- A group has **owners**, who manage it, and **members**, who receive access. Set an owner so a group is not abandoned.
- Group-based assignment is the best practice. Assign a role or app to a group, and manage people through the group.
- Groups can be assigned Azure RBAC roles, so "Finance-Readers" can be given a role on a resource group once.

### In practice
- Create a security group and add a member:

```bash
az ad group create --display-name "Finance-Users" --mail-nickname "finance-users"
az ad group member add --group "Finance-Users" --member-id <user-object-id>
```

- Check who is in the group:

```bash
az ad group member list --group "Finance-Users" --query "[].displayName" --output table
```

- A dynamic rule for everyone in Finance would be `user.department -eq "Finance"`. A new Finance starter gets access on their first day with no extra steps, once their department is filled in.
- Name groups so their purpose is obvious, such as `SG-Finance-Users`.

### Common mistakes
- Granting permissions directly to users instead of groups.
- Dynamic rules that depend on a blank property, so people silently fall out of the group.
- Making a group an owner-less orphan when the owner leaves.
- Putting everyone in a powerful group "just in case".

### Key terms
- **Security group**: a group used to grant access to resources.
- **Microsoft 365 group**: a group that also provides a shared mailbox, calendar and Teams.
- **Dynamic membership**: membership managed by a rule on user or device properties.
- **Group owner**: a user allowed to manage a group.

## Lesson 4: Guest users and external collaboration

Not everyone who needs access works for you. Contractors, auditors and partners can be invited into your tenant as guests, without you creating a full account for them.

### Key ideas
- A **guest user** (B2B guest) is an external person invited to your tenant. They sign in with their own organization's account, or another supported identity such as a Microsoft account, and appear in your directory with user type **Guest**.
- Entra ID sends the invitation by email. The guest must accept before they can use anything.
- Guests have **limited default permissions** in the directory. They cannot browse everything a member can.
- A guest has no access until you grant it. Add them to a group or assign an app or role, the same as members.
- **External collaboration settings** control who may invite guests and which outside domains are allowed or blocked.
- **Access reviews** (a P2 feature) ask owners to confirm that guests still need access, and can remove those who do not.
- Guest access should end. Set an expiry or review date for contractors.

### In practice
- A contractor joins for one month. Invite them, add them to the project group only, and note their end date.
- Invite a guest with PowerShell and Microsoft Graph:

```powershell
Connect-MgGraph -Scopes "User.Invite.All"
New-MgInvitation -InvitedUserEmailAddress "sam@fabrikam.example" -InviteRedirectUrl "https://myapps.microsoft.com" -SendInvitationMessage
```

- List all guests so you can review them:

```powershell
Get-MgUser -Filter "userType eq 'Guest'" -ConsistencyLevel eventual | Select-Object DisplayName, Mail, CreatedDateTime
```

- Guests appear in your directory with a UPN containing `#EXT#`, which marks them as external.

### Common mistakes
- Inviting guests and then forgetting them, leaving accounts that last for years.
- Letting every member invite anyone, without any policy.
- Giving a guest access to a whole group of apps instead of just what the project needs.
- Treating a guest's organization as trusted for MFA without checking cross-tenant settings.

### Key terms
- **Guest user**: an external person invited into your tenant.
- **B2B collaboration**: Entra's feature for inviting external users to use your apps.
- **Invitation**: the email a guest must accept to gain access.
- **Access review**: a periodic check that confirms people still need their access.

## Lesson 5: Licenses and custom domains

Creating an account does not give a person any apps. Licenses unlock paid services, and a custom domain makes sign-in names look like your company rather than a Microsoft default.

### Key ideas
- A **license** is a right to use a paid service, such as Microsoft 365 or Entra ID P1. A user needs one assigned to use that service.
- Licenses are bought as **subscriptions** with a number of seats. Each assigned user uses one seat, so watch the unassigned count.
- **Group-based licensing** assigns a license to a group, and every member receives it. It needs an Entra ID P1 license and saves manual work.
- A user needs a **usage location** set before a license can be assigned.
- Removing a person from the licensed group removes the license and frees the seat.
- A **custom domain** (such as `contoso.com`) replaces the default `contoso.onmicrosoft.com` in user sign-in names. You add it to the tenant and prove you own it by adding a DNS record.
- Verification uses a **TXT** record (or an MX record) at your DNS provider. Entra ID shows the exact name and value to enter.
- One domain can belong to only one tenant. You can set one domain as the **primary** domain.

### In practice
- Assign licenses by adding people to a licensed group, then check for errors in the group's licensing page, such as a missing usage location or no free seats.
- Add and verify a custom domain: in the Entra admin center choose Custom domain names, add `contoso.com`, create the TXT record at your DNS host, then select Verify.
- After DNS changes, wait for them to spread before verifying. This can take from minutes to hours.
- Check the domains in the tenant:

```powershell
Connect-MgGraph -Scopes "Domain.Read.All"
Get-MgDomain | Select-Object Id, IsVerified, IsDefault
```

- Only change a user's UPN to the new domain once the domain is verified and the user has been told of the new sign-in name.

### Common mistakes
- Creating users and finding they cannot use Microsoft 365 because nobody assigned a license.
- Running out of license seats and finding out when the next new starter cannot work.
- Leaving a license on a leaver's account, so you keep paying for it.
- Deleting the DNS verification record, which can break the domain's verified status.

### Key terms
- **License**: the right for a user to use a paid service.
- **Group-based licensing**: assigning a license to a group so members receive it automatically.
- **Custom domain**: your own domain name used in sign-in names and email.
- **TXT record**: a DNS record used to prove ownership of a domain.
