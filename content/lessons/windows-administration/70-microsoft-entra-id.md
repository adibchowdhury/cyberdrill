# Module 70: Microsoft Entra ID

**Microsoft Entra ID** (formerly Azure Active Directory) is Microsoft's cloud identity service. It signs staff in to Microsoft 365, Azure and thousands of other cloud apps. It is not "Active Directory in the cloud": there are no domain controllers, no organizational units and no Group Policy. It works over the web with sign-in tokens, and it is organised around **tenants**, users, groups, roles and apps. In this module you will create users and groups, hand out admin roles safely, give the right people access to a cloud app, let staff reset their own passwords, and read the sign-in logs when something goes wrong.

## Lesson 1: Users and groups

Your organisation's Entra ID instance is called a **tenant**. It holds every identity that can sign in to your cloud services.

### Key ideas
- A **user** has a **user principal name (UPN)** such as `jlee@example.com`, which is the sign-in name. The domain part must be a domain the tenant owns (a **verified domain**) or the default `*.onmicrosoft.com` one.
- Users can be **members** (your staff) or **guests** (people from other organisations invited with their own email). Guests get fewer rights by default.
- A **group** gives access to many people at once. A **Security** group controls access to resources. A **Microsoft 365** group also gets a shared mailbox, calendar and Teams space.
- Membership can be **assigned** (you add people by hand) or **dynamic** (a rule such as `user.department -eq "Finance"` adds and removes people automatically; this needs an Entra ID P1 licence).
- Give access to **groups**, not to individuals. When someone changes department you change their group, not twenty permissions.
- Some features need a **licence** assigned to the user. A user without a licence can sign in but cannot use, for example, Exchange Online.
- Entra ID has no OUs. Use groups and, for delegated management, **administrative units**.

### In practice
- In the Entra admin center choose **Identity**, then **Users**, then **New user**. Or use Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "User.ReadWrite.All","Group.ReadWrite.All"
$pw = @{ Password = "Use-A-Long-Temporary-Passphrase-1!"; ForceChangePasswordNextSignIn = $true }
New-MgUser -DisplayName "Jamie Lee" -UserPrincipalName "jlee@example.com" `
    -MailNickname "jlee" -AccountEnabled -PasswordProfile $pw -Department "Finance"
New-MgGroup -DisplayName "Finance" -MailNickname "finance" -MailEnabled:$false -SecurityEnabled
```

- Add a member to the group:

```powershell
$u = Get-MgUser -UserId "jlee@example.com"
$g = Get-MgGroup -Filter "displayName eq 'Finance'"
New-MgGroupMember -GroupId $g.Id -DirectoryObjectId $u.Id
```

### Common mistakes
- Assigning app access to individual users, which no one can audit later.
- Giving every new account a permanent password that never has to change.
- Forgetting to assign a licence, then wondering why a mailbox does not exist.
- Inviting guests without anyone owning the review of who still needs access.

### Key terms
**Tenant**, **UPN**, **guest user**, **security group**, **dynamic group**, **licence**.

## Lesson 2: Admin roles

In Entra ID, admin power comes from **roles**. A role is a named set of permissions, and the more of them someone holds, the more damage a stolen account can do.

### Key ideas
- Entra has dozens of built-in roles. **Global Administrator** can do everything in the tenant and should be held by as few people as practical (Microsoft suggests keeping the number small and having more than one so you cannot be locked out).
- Narrow roles exist for narrow jobs: **Password Administrator** (reset passwords for non-admin users), **User Administrator** (manage users and groups), **Helpdesk Administrator**, **Security Reader** (view only) and many more.
- Follow **least privilege**: give the smallest role that does the job. A help desk technician who resets passwords needs Password Administrator, not Global Administrator.
- Use separate **admin accounts** for administration, with no mailbox and no daily web browsing. Do not make a person's everyday account an administrator.
- **Privileged Identity Management (PIM)**, part of Entra ID P2, makes roles **eligible**: the person activates the role for a limited time with approval and multifactor authentication, and loses it automatically.
- Create at least one **emergency access (break-glass) account** that is excluded from normal policies, has a very long password kept offline, and is monitored by an alert whenever it signs in.
- Role assignments are logged in the **audit logs**.

### In practice
- Assign the Password Administrator role to the help desk group in the admin center: **Roles & admins**, pick the role, **Add assignments**.
- List who holds Global Administrator at any time:

```powershell
$role = Get-MgDirectoryRole -Filter "displayName eq 'Global Administrator'"
Get-MgDirectoryRoleMember -DirectoryRoleId $role.Id |
    ForEach-Object { $_.AdditionalProperties.userPrincipalName }
```

- Review the list each quarter and remove anyone who no longer needs it.

### Common mistakes
- Making the whole IT team Global Administrators because it is quicker.
- Using one shared admin account that no one can be held accountable for.
- Forgetting to protect admin accounts with multifactor authentication.
- Creating no emergency account, then losing access when multifactor authentication fails.

### Key terms
**Role**, **Global Administrator**, **least privilege**, **PIM**, **break-glass account**.

## Lesson 3: Enterprise applications

An **enterprise application** is a cloud app registered in your tenant so Entra ID can sign people in to it. This is single sign-on: one identity for many apps.

### Key ideas
- Many apps come from the **Entra application gallery**, which has pre-built integrations. You add the app, set up **single sign-on** (usually SAML or OpenID Connect), and the app trusts Entra ID to say who the user is.
- Behind each enterprise application is a **service principal**, the app's identity inside your tenant. An **app registration** is the matching definition used by developers for apps they build themselves.
- Access is controlled by **assignment**: with **User assignment required** turned on, only users and groups you assign can sign in. With it off, anyone in the tenant can reach the app.
- Assign **groups**, so a new Finance hire gets the expense app as soon as they join the Finance group (group-based assignment of apps needs a suitable licence in some cases).
- Apps ask for **permissions** (consent). Review them: an app that can read all mail needs a very good reason. You can restrict who is allowed to grant **user consent**, and require admin approval instead.
- **Conditional Access** policies (Entra ID P1) can require multifactor authentication or a compliant device for chosen apps.

### In practice
- In the admin center go to **Enterprise applications**, then **New application**, add the app, open **Users and groups** and assign the `Finance` group. Set **Properties**, **Assignment required** to Yes.
- List the apps in your tenant and the ones that need assignment:

```powershell
Get-MgServicePrincipal -All |
    Where-Object { $_.Tags -contains "WindowsAzureActiveDirectoryIntegratedApp" } |
    Select-Object DisplayName, AppRoleAssignmentRequired
```

- Test by signing in as a Finance user and as someone outside the group. The second sign-in should be refused.

### Common mistakes
- Leaving assignment off, so the whole company can open an app meant for one department.
- Approving permission requests without reading them.
- Never reviewing old apps, leaving unused ones with access to company data.
- Testing only with an administrator account, which can hide access problems.

### Key terms
**Enterprise application**, **single sign-on**, **service principal**, **user assignment**, **consent**, **Conditional Access**.

## Lesson 4: Self-service password reset

Password resets are among the most common help desk tickets. **Self-service password reset (SSPR)** lets users fix their own, anywhere, at any hour.

### Key ideas
- SSPR proves who the user is with **authentication methods** other than the password: the Microsoft Authenticator app, a phone number, an email address or a security key. Users register these once, ahead of time.
- You choose **who** can use SSPR (everyone, or a pilot group), **how many methods** must be satisfied (one or two) and which methods are allowed. Two methods is the safer choice.
- Many accounts can reset their own password this way, but administrator accounts are held to stronger rules by default.
- Entra's **combined registration** collects the SSPR and multifactor authentication methods in a single sign-up, so users register once.
- **Password writeback** sends the new password back to on-premises Active Directory in hybrid setups (see the next module). Without it, a cloud reset does not change the on-premises password.
- Turn on **password protection** to block common and banned passwords.
- Phone and email methods are weaker than the Authenticator app, because text messages can be intercepted and email accounts can be compromised.

### In practice
- In the admin center open **Protection**, then **Password reset**, choose **Selected** and pick a pilot group, then widen it after testing.
- Users register at `https://aka.ms/ssprsetup` and reset at `https://aka.ms/sspr`.
- Check who has registered a method:

```powershell
Connect-MgGraph -Scopes "UserAuthenticationMethod.Read.All"
Get-MgUserAuthenticationMethod -UserId "jlee@example.com"
```

- Tell staff to register before they need it. Reset only works if they signed up earlier.

### Common mistakes
- Turning SSPR on for everyone without telling staff to register.
- Allowing only one weak method such as email.
- Forgetting writeback in a hybrid setup, so the reset appears to work but the laptop still wants the old password.
- Asking the help desk to read a temporary password aloud over the phone without verifying who is calling.

### Key terms
**SSPR**, **authentication method**, **combined registration**, **password writeback**, **password protection**.

## Lesson 5: Sign-in logs

When a user says "I can't get in", the **sign-in logs** tell you what Entra ID saw and why it said no.

### Key ideas
- Entra ID keeps **sign-in logs** (every sign-in attempt) and **audit logs** (changes to users, groups, roles and apps). Retention is limited (days to weeks, depending on licence), so export anything you need to keep longer to a **Log Analytics workspace** or storage.
- A sign-in record shows the user, the app, the time, the IP address and location, the device, whether it succeeded, and the **Conditional Access** result.
- Failures come with an **error code** and a reason. Common ones: wrong password, account disabled, multifactor authentication not completed, blocked by Conditional Access, user not assigned to the app.
- There are different views: **interactive** sign-ins (a person typing a password), **non-interactive** (apps renewing tokens), and **service principal** sign-ins.
- Patterns matter more than single events: many failures for many accounts from one address looks like **password spraying**; success from two countries minutes apart is **impossible travel**.
- Entra ID Protection (P2) flags **risky sign-ins** and **risky users** automatically.

### In practice
- In the admin center open **Monitoring & health**, then **Sign-in logs**. Filter by user, application and **Status: Failure**.
- Query with PowerShell:

```powershell
Connect-MgGraph -Scopes "AuditLog.Read.All"
Get-MgAuditLogSignIn -Filter "userPrincipalName eq 'jlee@example.com'" -Top 10 |
    Select-Object CreatedDateTime, AppDisplayName, IPAddress, @{n="Error";e={$_.Status.ErrorCode}}
```

- Open a failed event, read the **Failure reason**, and check the Conditional Access tab before you reset anything.

### Common mistakes
- Resetting the password for every complaint without reading the log.
- Relying on logs that have already expired by the time an incident is found.
- Ignoring repeated failures from unfamiliar addresses.
- Reading a single event instead of the pattern around it.

### Key terms
**Sign-in log**, **audit log**, **error code**, **Conditional Access**, **password spray**, **Log Analytics**.

## Lesson 6: Break-glass accounts, administrative units and custom roles

Handing out roles safely is not only about who gets Global Administrator. It is also about keeping a way in when everything else fails, and about giving each administrator only the slice of the tenant they run.

### Key ideas
- A **break-glass (emergency access) account** is a highly privileged account used only when normal administrator sign-in is impossible, for example when a Conditional Access mistake locks everyone out or the multifactor service is unavailable. Microsoft recommends having **two** of them.
- Make them **cloud-only** and sign in with the `*.onmicrosoft.com` domain, so they do not depend on your on-premises Active Directory, a federation server or a custom domain. Give them the **Global Administrator** role as a permanent assignment, not an eligible one that needs PIM activation.
- Protect them with a **phishing-resistant method** such as a FIDO2 security key or a passkey, stored in a safe, not with a phone tied to one person. Microsoft now requires multifactor authentication for admin portals, so do not rely on excluding these accounts from it. Keep at least one of them out of any policy that could block it, and test that the exclusions work.
- Monitor them: send sign-in logs to **Log Analytics** and create an alert for **any** sign-in by these accounts. A break-glass sign-in should be rare and always explained.
- An **administrative unit (AU)** is a container for users, groups or devices, used to scope an admin role. Assign **User Administrator** or **Helpdesk Administrator** over the "Berlin office" AU, and that person can manage only those users, not the whole tenant.
- Entra ID has no OUs, so AUs are how you delegate by site or department. A **restricted management** AU goes further and stops tenant-wide admins from changing its members, which suits executives or sensitive accounts.
- **Custom roles** let you build a role from individual permissions when no built-in role fits, for example one that can only update the properties of app registrations. They need Entra ID **P1** licensing and can be scoped to the tenant, an AU or a single object. Prefer built-in roles first.

### In practice
- Create the break-glass account and give it Global Administrator (do this once, then store the credentials and key offline, and record who may open the safe):

```powershell
Connect-MgGraph -Scopes "User.ReadWrite.All","RoleManagement.ReadWrite.Directory"
$pw = @{ Password = "<long random value>"; ForceChangePasswordNextSignIn = $false }
New-MgUser -DisplayName "Emergency Access 1" `
    -UserPrincipalName "emergency1@contoso.onmicrosoft.com" `
    -MailNickname "emergency1" -AccountEnabled -PasswordProfile $pw
```

  Then assign the role in the admin center under **Roles & admins**, **Global Administrator**, **Add assignments**.
- Create an AU and put a user in it:

```powershell
Connect-MgGraph -Scopes "AdministrativeUnit.ReadWrite.All"
$au = New-MgDirectoryAdministrativeUnit -DisplayName "Berlin office"
$user = Get-MgUser -UserId "jlee@example.com"
New-MgDirectoryAdministrativeUnitMemberByRef -AdministrativeUnitId $au.Id `
    -BodyParameter @{ "@odata.id" = "https://graph.microsoft.com/v1.0/directoryObjects/$($user.Id)" }
```

- In the admin center open **Roles & admins**, pick **Helpdesk Administrator**, choose **Add assignments**, and select the AU as the scope. Then sign in as that helpdesk user and confirm they cannot reset a password outside Berlin.
- Review role use: run a test sign-in of the break-glass account on a schedule, confirm the alert fires, and rotate the password and keys after any real use.

### Common mistakes
- Having only one break-glass account, or none, and finding out during an outage.
- Tying the account to one person's phone, to on-premises Active Directory or to a custom domain that may be the thing that failed.
- Creating the account but never alerting on its sign-ins, so misuse goes unseen.
- Assigning tenant-wide Helpdesk Administrator to site staff instead of scoping the role to an administrative unit.
- Building a custom role when a built-in role already does the job, then forgetting what it allows.

### Key terms
**Break-glass account**, **emergency access**, **administrative unit**, **restricted management**, **custom role**, **scope**, **phishing-resistant MFA**.
